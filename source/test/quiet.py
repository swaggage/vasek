"""Nothing runs when nobody uses Dingus: the screen is let go of, timers stop off screen, animations hold still.
Alarms are Android's own; sleep sounds, a running focus timer and a gym rest timer must carry on off screen."""
import asyncio, json, pathlib, re, datetime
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
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        await asyncio.gather(run(b, True, 390, 844), run(b, False, 1440, 900))
        for native, w, h in ((True, 390, 844), (False, 1440, 900)): await sky(b, native, w, h)
        await b.close()
    print('errors:', errors or 'none', '| failed:', bad or 'none')
    raise SystemExit(1 if errors or bad else 0)
asyncio.run(main())
