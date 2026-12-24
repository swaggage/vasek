"""Nothing runs when nobody uses Dingus: the screen is let go of, timers stop off screen, animations hold still.
Also left alone at 00:00, 06:00, 12:00, 18:00 and 22:00 on nine screens, with a full set of data: python3 test/quiet.py hours for just that.
Alarms are Android's own; sleep sounds, a running focus timer and a gym rest timer must carry on off screen."""
import asyncio, json, pathlib, re, datetime, sys
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri(); MOCK = (ROOT / 'test' / 'mock.js').read_text()
NATIVE = re.search(r"NATIVE = r'''(.*?)'''", (ROOT / 'test' / 'sleep.py').read_text(), re.S).group(1)
SPY = r'''
window.__held = 0; window.__iv = new Map(); window.__hid = false;
Object.defineProperty(document, 'hidden', { get: () => window.__hid }); Object.defineProperty(document, 'visibilityState', { get: () => window.__hid ? 'hidden' : 'visible' });
window.__locks = [];
Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { await new Promise(r => setTimeout(r, 15)); window.__held++; const L = [];
  const o = { released: false, addEventListener: (t, f) => L.push(f), release: async () => { if (o.released) return; o.released = true; window.__held--; L.forEach(f => f()); } }; window.__locks.push(o); return o; } } });
const si = window.setInterval, ci = window.clearInterval;
window.setInterval = (f, ms) => { const i = si(f, ms); window.__iv.set(i, ms); return i; }; window.clearInterval = i => { window.__iv.delete(i); ci(i); };
window.__hide = h => { window.__hid = h; if (h) window.__locks.forEach(l => l.release()); document.dispatchEvent(new Event('visibilitychange')); };
'''
errors, bad = [], []
import kit; from newscreens import EN, seed; kit.peek('quiet'); PEEK = kit.URL  # the page of the eight new screens, with a way to look inside
def check(name, got, want):
    print('ok  ' if got == want else 'FAIL', name, '' if got == want else f'got {got}, wanted {want}')
    if got != want: bad.append(name)
async def open_app(b, native, w, h, at=(15, 0)):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=native, is_mobile=native); page = await ctx.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    await page.clock.install(time=datetime.datetime(2026, 12, 9, *at))
    await page.add_init_script('window.__VASEK_START="home";window.__SEED={};' + SPY + (NATIVE if native else '') + MOCK)
    await page.goto(URL); await page.clock.run_for(8000)
    return page
async def run(b, native, w, h):
    who = 'phone app: ' if native else 'laptop: '
    page = await open_app(b, native, w, h)
    ev, go = page.evaluate, page.clock.run_for
    held = lambda: ev('window.__held'); timers = lambda: ev('window.__iv.size')
    idle = 0 if native else 1  # the laptop keeps its task reminders going
    async def hide(x): await ev(f'window.__hide({str(x).lower()})'); await go(100)
    full = await timers(); check(who + 'timers run on screen', full >= 5, True)
    await hide(True); check(who + 'unused and off screen: timers left', await timers(), idle)
    await hide(False); check(who + 'back on screen: timers run again', await timers(), full)
    # focus
    await ev("go('focus')"); await ev("focusAct('fo-start')"); await go(3000)
    check(who + 'focus: screen locks held', await held(), 0 if native else 1)
    await hide(True); check(who + 'focus off screen: timer carries on', await timers(), full)
    await hide(False); await go(1500); check(who + 'focus back on screen: locks', await held(), 0 if native else 1)
    await ev("focusAct('fo-stop')"); await go(2000); check(who + 'focus stopped: locks', await held(), 0)
    await ev("__vasekT.S.settings.focusAwake = true; saveSettings(); focusAct('fo-start')"); await go(3000); check(who + 'focus with "Keep the screen on": locks', await held(), 1)
    await ev("focusAct('fo-stop')"); await go(2000); check(who + 'stopped: locks', await held(), 0)
    # a session that ends while off screen
    await ev("focusAct('fo-start')"); await go(1500); await hide(True)
    await page.clock.run_for(25 * 60000 + 5000); check(who + 'break reached off screen', await ev('__vasekT.S.fphase'), 'break')
    await page.clock.run_for(5 * 60000); check(who + 'break over noticed off screen', await ev('__vasekT.S.fphase'), 'done')
    if native: check(who + 'notification says break over', await ev("window.__calls.filter(c => c[1] === 'keepAwake').pop()[2].title"), 'Break over')
    await page.clock.run_for(5 * 60000 + 3000); check(who + 'then everything stops', await timers(), idle)
    if native: check(who + 'and the notification goes', await ev("window.__calls.filter(c => c[1] === 'keepAwake').pop()[2].on"), False)
    await hide(False); await go(1500); await ev("focusAct('fo-stop')"); await go(1500)
    # sleep sounds
    await ev("lifeGo('sleep')"); await ev("__vasekT.S.ssnd = { kind: 'rain', end: Date.now() + 60000 }"); await hide(True)
    check(who + 'sleep sounds off screen carry on', await timers(), full)
    if native: await go(2000); check(who + 'with their notification', await ev("window.__calls.filter(c => c[1] === 'keepAwake').pop()[2].on"), True)
    await go(65000); check(who + 'sounds over: everything stops', await timers(), idle)
    if native: check(who + 'and their notification goes', await ev("window.__calls.filter(c => c[1] === 'keepAwake').pop()[2].on"), False)
    await hide(False)
    # gym
    await ev("lifeGo('gym'); __vasekT.S.glive = { s: Date.now(), ex: [], n: 'Test' }"); await go(2000); check(who + 'workout: locks', await held(), 1)
    await go(11 * 60000); check(who + 'forgotten workout: locks', await held(), 0)
    await ev("__vasekT.S.glive.re = Date.now() + 60000; __vasekT.S.glive.rt = 60"); await hide(True); check(who + 'rest timer off screen carries on', await timers(), full)
    await ev("__vasekT.S.glive = null"); await hide(False)
    # still pictures
    await ev("tabGo('home')"); await go(1000); await page.mouse.move(50, 300); await page.mouse.move(60, 310); await go(200)
    n = "document.getAnimations().filter(a => a.playState === 'running' && a.effect.getTiming().iterations === Infinity).length"
    check(who + 'animations play while you use it', await ev(n) > 0, True)
    await go(70000); check(who + 'after a minute untouched: still playing', await ev(n), 0)
    await page.mouse.move(80, 330); check(who + 'and they start again', await ev(n) > 0, True)
    await page.context.close()
async def sky(b, native, w, h):
    """The sky colour changes all evening. Fading it made the browser restyle the whole page about 60 times a second (fixed 24/12/2026)."""
    who = 'phone app: ' if native else 'laptop: '; page = await open_app(b, native, w, h, (18, 0)); ev = page.evaluate
    await page.clock.run_for(130000)  # nobody has touched it for two minutes
    a = await ev("skyNow()"); await page.clock.run_for(180000); check(who + 'evening: the sky colour is moving', await ev("skyNow()") != a, True)
    check(who + 'evening: nothing fades on the page itself', await ev("document.documentElement.getAnimations().length"), 0)
    cdp = await page.context.new_cdp_session(page); await cdp.send('Performance.enable')
    n = lambda m: next(x['value'] for x in m['metrics'] if x['name'] == 'RecalcStyleCount')
    x = n(await cdp.send('Performance.getMetrics')); await page.wait_for_timeout(1000); y = n(await cdp.send('Performance.getMetrics'))
    check(f'{who}evening, idle: the page is left alone (restyled {y - x:.0f} times in a second)', y - x < 10, True)
    await page.context.close()
HOURS = (0, 6, 12, 18, 22); PLACES = {'Home': "tabGo('home')", 'Day': "go('day', todayStr())", 'Focus': "go('focus')", 'Sleep': "lifeGo('sleep')", 'Money': "lifeGo('money')", 'Review': "lifeGo('review')", 'Pet': "lifeGo('pet')", 'Workout': "gStart('p1')", 'Countdown': "openCd('x')"}
COUNT = '''window.__raf = 0; window.__fired = 0; { const r = window.requestAnimationFrame, t = window.setTimeout, i = window.setInterval;
  window.requestAnimationFrame = f => r(x => { window.__raf++; f(x); }); window.setTimeout = (f, ...a) => t(() => { window.__fired++; if (typeof f === 'function') f(); }, ...a); window.setInterval = (f, ...a) => i(() => { window.__fired++; f(); }, ...a); }'''
MOVING = "document.getAnimations().filter(a => a.playState === 'running' && a.timeline === document.timeline).map(a => (a.animationName || a.transitionProperty) + ' on ' + (a.effect.target.className.baseVal ?? a.effect.target.className ?? a.effect.target.tagName))"
async def hour(b, native, w, h, H):
    """Left alone for over a minute at this time of day, on every screen with something on it: no animation, no drawing loop, no restyling,
    and only the clock's own once-a-second work. Prints the numbers, so a slow creep shows as well."""
    who = f"{'phone app' if native else 'laptop'} {H:02d}:00"; ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=native, is_mobile=native, timezone_id='Europe/London'); page = await ctx.new_page(); page.set_default_timeout(20000)
    page.on('pageerror', lambda e: errors.append(str(e))); await page.clock.install(time=datetime.datetime(2026, 12, 24, H, 0, 5)); await page.add_init_script('window.__VASEK_START="home";window.__SEED=' + json.dumps(seed(EN.get)) + ';' + SPY + COUNT + (NATIVE if native else '') + MOCK)
    await page.goto(PEEK); await page.clock.run_for(8000); cdp = await ctx.new_cdp_session(page); await cdp.send('Performance.enable'); ev = lambda js: page.evaluate('s => window.__e(s)', js); worst = []
    async def meter(): m = {x['name']: x['value'] for x in (await cdp.send('Performance.getMetrics'))['metrics']}; return [m['RecalcStyleCount'], m['LayoutCount'], m['TaskDuration'] * 1000]
    for name, js in PLACES.items():
        await ev('(closeSheet(), S.glive = null)'); await ev(js); await page.mouse.move(50, 300); await page.mouse.move(60, 310); await page.clock.run_for(80000); await page.wait_for_timeout(900)
        mv = await ev(MOVING); await ev('(window.__raf = window.__fired = 0)'); t0 = await meter(); await page.clock.run_for(10000); t1 = await meter(); raf, fired = await ev('[window.__raf, window.__fired]')
        await page.wait_for_timeout(120); x = await meter(); await page.wait_for_timeout(700); y = await meter(); st, la, cpu = [(q - p) / .7 for p, q in zip(x, y)]; worst.append((name, len(mv), raf / 10, fired / 10, st, la, cpu + (t1[2] - t0[2]) / 10))
        if mv or raf > 40 or fired > 60 or st > 8 or la > 8: check(f'{who}, {name}: at rest', [mv[:4], f'{raf / 10:.1f} frames, {fired / 10:.1f} timers a second', f'{st:.0f} restyles, {la:.0f} layouts a second'], 'nothing moving')
    print(f'     {who}: ' + ', '.join(f'{n} {f:.1f}/{t:.1f}/{s:.0f}/{c:.1f}ms' for n, _, f, t, s, _, c in worst)); await ev('(closeSheet(), S.glive = null)'); await ev("tabGo('home')"); await ev('window.__hide(true)'); await page.clock.run_for(5000); await ev('(window.__raf = window.__fired = 0)'); await page.clock.run_for(60000)
    raf, fired = await ev('[window.__raf, window.__fired]'); check(f'{who}, off screen for a minute: frames drawn', raf, 0); check(f'{who}, off screen: timers fired {fired} times', fired <= (2 if native else 6), True); await ctx.close()
async def hours(b):
    gate = asyncio.Semaphore(4)
    async def one(*a):
        async with gate: await hour(b, *a)
    print('     each screen: frames drawn a second / timers a second / restyles a second between them / all the work a second'); await asyncio.gather(*[one(n, w, h, H) for H in HOURS for n, w, h in ((True, 390, 844), (False, 1440, 900))])
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        if 'hours' not in sys.argv: await asyncio.gather(run(b, True, 390, 844), run(b, False, 1440, 900))
        for native, w, h in ((True, 390, 844), (False, 1440, 900)) * ('hours' not in sys.argv): await sky(b, native, w, h)
        await hours(b); await b.close()
    print('errors:', errors or 'none', '| failed:', bad or 'none')
    raise SystemExit(1 if errors or bad else 0)
asyncio.run(main())
