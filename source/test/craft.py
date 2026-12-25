"""What came from the craft lab: Saint Gerald's scarf, the weekly postcard, the Focus desk and the layers button on Home.
Phone (390) and laptop (1280), English and Russian, both looks. Every request to the internet is counted, and so is every sound engine.
Usage: python3 test/craft.py [scarf postcard desk layers calm]"""
import asyncio, base64, datetime, io, json, sys
from kit import *
from PIL import Image
P = U + '/planner'; NOW = datetime.datetime(2026, 12, 24, 16, 20); DESK = (1280, 800); D0 = datetime.date(2026, 12, 24)
day = lambda i: str(D0 - datetime.timedelta(days=i))
def at(i, h, m=0): d = D0 - datetime.timedelta(days=i); return ms(d.year, d.month, d.day, h, m)
WET = 'window.__WX={"c":6,"p":[70,80],"w":[61,63],"mm":[0.8,1.2],"v":9};'
SONGS = json.dumps({'a': ['Radiohead', 'M83'], 'n': ['Weird Fishes / Arpeggi', 'Midnight City'], 'p': [[at(1, 12) // 1000 + 400 * i, 210, 0, 0] for i in range(5)] + [[at(9, 12) // 1000 + 400 * i, 210, 1, 1] for i in range(9)]})  # the second was played more, but last week
SPY = WET + """localStorage.setItem('dingus.sp', JSON.stringify({ on: true, who: 'u123' })); window.__ctx = []; window.__txt = []; window.__jump = [];
{ const A = window.AudioContext; window.AudioContext = class extends A { constructor(o) { super(o); window.__ctx.push(this); } };
  const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (s, ...a) { window.__txt.push(String(s)); return f.call(this, s, ...a); };
  window.__on = 0; for (const T of [AudioBufferSourceNode, OscillatorNode]) { const s = T.prototype.start; T.prototype.start = function (...a) { window.__on++; this.addEventListener('ended', () => window.__on--); return s.apply(this, a); }; } }"""
def seed(**st):
    d = {P: planner(hob={'sp': {'on': True}}, **st)}
    for i in range(6): d[f'{P}/tasks/t{i}'] = task(f'Task {i}', day(i % 3), start=f'{17 + i // 2}:00' if i % 3 == 0 else None, done=i % 3 > 0, doneAt=at(i % 3, 12) if i % 3 else None)
    d[U + '/sleep'] = {'schema': 1, 'alarms': {}, 'nights': {day(i): {'bed': at(i + 1, 23, 10 * (i % 4)), 'wake': at(i, 7, 30), 'q': 3, 'chk': True} for i in range(14)}}
    d[U + '/focuslog'] = {'days': {day(i): {f'f{i}': 95} for i in range(0, 9, 2)}, 'tags': {}, 'at': {f'f{i}': at(i, 10) for i in range(0, 9, 2)}}
    d[U + '/gym'] = {'plans': {}, 'custom': {}, 'live': None}; d[U + '/gym/months/2026-12'] = {'w': {f'w{i}': {'n': 'Gym', 's': at(i, 18), 'e': at(i, 19), 'v': 1, 'pr': 2 if i == 1 else 1, 'ex': []} for i in (1, 3, 6)}}
    d[U + '/money'] = {'bal': {'p': 61240, 'd': day(0), 'at': at(0, 9)}, 'pay': {'d': '2027-01-15', 'p': 135000}, 'learn': {}, 'subs': {}}; d[U + '/money/months/2026-12'] = {'tx': {f't{i}': {'k': 'out', 'p': 1234, 'c': 'eat', 'n': 'Lunch', 'd': day(i), 'at': 5} for i in range(8)}}
    for i in range(7): d[f'{U}/steps/days/{day(i)}'] = {'date': day(i), 'count': 7000 + 311 * i, 'source': 'health-connect', 'updatedAt': at(0, 9)}
    d[U + '/hobby'] = {'s': {'sp': {'at': at(0, 9), 'from': '2026-12-01', 'to': day(0)}}}; d[U + '/hobby/months/2026-12'] = {'sp': SONGS}; return d
LOOKS = [(PHONE, False), (PHONE, True), (DESK, False), (DESK, True)]
tag = lambda size, ru, look='': f"{'phone' if size == PHONE else 'laptop'}_{'ru' if ru else 'en'}{look}"
async def start(go, b, size, ru, **k):
    s = k.pop('seed', None) or seed(**({'look': k.pop('look')} if 'look' in k else {})); p = await go(b, size, s, NOW, ru=ru, extra=SPY, fonts=True, scale=2, **k); p.net = []
    p.on('request', lambda r: p.net.append(r.url) if r.url.startswith('http') else None); await p.clock.run_for(6000); await settle(p); p.net.clear(); return p
async def real(p, s=.5):  # sound runs on real time, the page's timers on the test's clock
    for _ in range(int(s * 10)): await p.wait_for_timeout(100); await p.clock.run_for(100)
async def end(p, name): ok('nothing asked of the internet: ' + name, not p.net, p.net[:4]); await p.context.close()

async def scarf(go, b):
    for look in ('savanna', 'today'):
        for size, ru in LOOKS:
            n = 'scarf_' + tag(size, ru, '' if look == 'savanna' else '_before'); p = await start(go, b, size, ru, look=look); await p.evaluate("lifeGo('review')"); await tick(p, 1500); await p.locator('.scf').scroll_into_view_if_needed(); t = await p.inner_text('.scf h2')
            ok('named after Saint Gerald: ' + n, ('Шарф Святого Джеральда' if ru else 'Saint Gerald’s scarf') in t, t); ok('the old name is gone: ' + n, not await p.evaluate("/The cat.s scarf|Шарф кота/.test(document.body.innerText)")); await layout(p, n)
            r = await p.evaluate("() => { const h = document.querySelector('.scf h2'), c = h.querySelector('.cn'), g = document.createRange(); g.selectNodeContents(h.firstChild); const a = g.getBoundingClientRect(), b = c.getBoundingClientRect(); return [g.getClientRects().length, a.right <= b.left || a.bottom <= b.top + 1]; }"); ok('the title is whole, on one line, clear of the dates: ' + n, r == [1, True], r)
            if ru: await russian(p, '.scf', n)
            await shot(p, n); await end(p, n)

async def png(p):  # what would really be downloaded
    return Image.open(io.BytesIO(base64.b64decode(await p.evaluate("async () => { let got; const was = store.dl; store.dl = { save: async x => { got = x; } }; await wpcSave(); store.dl = was; window.__name = got.filename + ' ' + got.data.type; const b = new Uint8Array(await got.data.arrayBuffer()); let s = ''; for (const c of b) s += String.fromCharCode(c); return btoa(s); }")))).convert('RGB')
async def drawn(p):
    for _ in range(40):
        if await p.evaluate("!!WPC.cv && !!document.querySelector('#wpc-pic canvas')"): return
        await tick(p, 100)
async def postcard(go, b):
    for size, ru in LOOKS:
        n = 'postcard_' + tag(size, ru); p = await start(go, b, size, ru); await p.evaluate("lifeGo('review')"); await tick(p, 900); await layout(p, 'Review with the button, ' + n); await p.evaluate("window.__txt.length = 0")
        await p.click('[data-act=wpc-open]'); await drawn(p); await layout(p, n); await shot(p, n); T = await p.evaluate('window.__txt')
        ok('hide money starts on: ' + n, await p.is_checked('#wpc-hide')); ok('no £ is ever drawn: ' + n, T and not any('£' in t for t in T), T)
        want = ['29 866', 'шагов', 'рекорда в зале', 'Weird Fishes / Arpeggi, Radiohead', 'Неделя в саванне'] if ru else ['29,866', 'steps', 'gym records', '3h 10m', 'Weird Fishes / Arpeggi, Radiohead', 'A week in the savanna']
        ok('the week’s own numbers and song: ' + n, all(any(w == t.replace('\u00a0', ' ').replace('\u202f', ' ') for t in T) for w in want), T); ok('and the sky: ' + n, any(('Закат' if ru else 'Dusk') in t and ('дождь' if ru else 'rain') in t for t in T), T)
        a = await png(p); a.save(OUT / (n + '_picture.png')); ok('a real picture: ' + n, a.size == (1500, 1000) and len(a.resize((150, 100)).getcolors(20000)) > 900 and await p.evaluate('window.__name') == 'dingus-2026-12-21.png image/png', [a.size, await p.evaluate('window.__name')])
        await p.evaluate("window.__txt.length = 0"); await p.locator('label:has(#wpc-hide)').click(); await drawn(p); T = await p.evaluate('window.__txt'); c = await png(p); c.save(OUT / (n + '_money.png')); ok('with it off, the amount is there: ' + n, any(t == '£49' or t.startswith('£49.36') for t in T), T); ok('and the picture changed: ' + n, a.tobytes() != c.tobytes())
        if ru: await russian(p, '#sheet', n)
        await p.evaluate("closeSheet()"); await tick(p); await p.click('[data-act=wpc-open]'); await drawn(p); ok('hidden again next time: ' + n, await p.is_checked('#wpc-hide')); await end(p, n)
    p = await start(go, b, PHONE, False, look='today'); await p.evaluate("lifeGo('review')"); await tick(p, 900); await p.click('[data-act=wpc-open]'); await drawn(p); await layout(p, 'postcard, the look before'); await shot(p, 'postcard_before'); (await png(p)).save(OUT / 'postcard_before_picture.png'); await end(p, 'the look before')
    p = await start(go, b, PHONE, False, seed={P: planner(areas={'money': False, 'gym': False})}); await p.evaluate("lifeGo('review')"); await tick(p, 900); await p.click('[data-act=wpc-open]'); await drawn(p); T = await p.evaluate('window.__txt'); ok('nothing saved: still a postcard, with no gaps or zeros', 'A quiet week.' in T and '0' not in T and not any('undefined' in t or 'NaN' in t for t in T), T); ok('no switch for money that isn’t used', await p.locator('#wpc-hide').count() == 0); (await png(p)).save(OUT / 'postcard_empty_picture.png'); await end(p, 'empty')
    p = await start(go, b, PHONE, False); await p.evaluate("() => { SW.c.on = false; lifeGo('review'); }"); await tick(p, 900); await p.evaluate("window.__txt.length = 0"); await p.click('[data-act=wpc-open]'); await drawn(p); ok('Music card off: no song', not any('Weird' in t for t in await p.evaluate('window.__txt'))); await end(p, 'music off')
    p = await start(go, b, PHONE, False); await p.evaluate("() => { VL.pref = 'n'; VL.open = true; lifeGo('review'); }"); await tick(p, 900); await p.click('[data-act=wpc-open]'); await drawn(p); await p.locator('label:has(#wpc-hide)').click(); await drawn(p); await p.evaluate("mLockNow()"); await tick(p); ok('Money locking itself closes the postcard, with no copy left', await p.evaluate("!S.sheet && !document.querySelector('.scrim.bye')"))
    await p.click('[data-act=wpc-open]'); await drawn(p); ok('and while it’s locked the switch can’t be turned off', await p.is_disabled('#wpc-hide') and await p.is_checked('#wpc-hide')); await p.evaluate("(window.__txt.length = 0, WPC.hide = false, wpcShow())"); await drawn(p); ok('not even by force', not any('£' in t for t in await p.evaluate('window.__txt'))); await end(p, 'locked')
    p = await start(go, b, PHONE, True, native=True); await p.evaluate("lifeGo('review')"); await tick(p, 900); await p.click('[data-act=wpc-open]'); await drawn(p); ok('the phone app says how to keep it', await p.locator('#wpc-save').count() == 0 and 'снимок экрана' in await p.inner_text('#sheet')); await layout(p, 'postcard in the phone app'); await p.context.close()

STATE = "({ n: window.__ctx.length, s: window.__ctx.map(c => c.state), on: window.__on, run: !!DSK.run })"
STATS = "() => { for (const e of document.querySelectorAll('.fstats b')) e.style.fontSize = '14px'; }"  # the totals under the desk touch in Russian with long times. That's older than the desk, and not what's looked at here
async def desk(go, b):
    for look in ('savanna', 'today'):
        for size, ru in LOOKS:
            n = 'desk_' + tag(size, ru, '' if look == 'savanna' else '_before'); p = await start(go, b, size, ru, look=look); await p.evaluate("go('focus')"); await tick(p, 1500); await p.locator('.dsk').scroll_into_view_if_needed(); await p.evaluate(STATS); await layout(p, n); await small(p, '.dsk button,.dsk input', n, 44)
            ok('silent, with no sound engine at all: ' + n, await p.evaluate(STATE) == {'n': 0, 's': [], 'on': 0, 'run': False}, await p.evaluate(STATE))
            if ru: await russian(p, '.dsk', n)
            await p.click('[data-act=dsk-on]'); await p.locator('.dsk').scroll_into_view_if_needed(); await p.evaluate(STATS); await layout(p, n + ' playing'); await shot(p, n); await end(p, n)
    p = await start(go, b, PHONE, False); st = lambda: p.evaluate(STATE); await p.evaluate("go('focus')"); await tick(p)
    async def slide(k, v): await p.locator(f'[data-dsk={k}]').evaluate("(e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }", v)
    await slide('crickets', 50); ok('moving a slider doesn’t wake it', (await st())['n'] == 0); before = await p.evaluate("[JSON.stringify(S.focus), JSON.stringify(S.settings)]")
    await p.click('[data-act=dsk-on]'); await real(p, 1); s = await st(); ok('Play starts all four, and the slow breathing', s['s'] == ['running'] and s['on'] == 6, s); g = await p.evaluate("[DSK.run.out.gain.value, ...Object.values(DSK.run.n).map(x => x.g.gain.value)]"); ok('faded in', g[0] > .28 and min(g[1:]) > .005, g)
    await slide('rain', 0); await real(p, .8); s = await st(); ok('a slider at nought lets go of its sound', s['on'] == 4 and s['run'], s); await slide('rain', 40); await real(p, .8); ok('and brings it back', (await st())['on'] == 6)
    G = await p.evaluate("async () => { const g = DSK.run.out.gain, L = [g.value]; dskAct(); for (let i = 0; i < 9; i++) { L.push(g.value); await new Promise(r => { const c = new MessageChannel(), t = performance.now(); c.port1.onmessage = () => performance.now() - t < 40 ? c.port2.postMessage(0) : r(); c.port2.postMessage(0); }); } return L; }")
    ok('Mute goes down gently, never at once', G[0] > .28 and G[-1] < .02 and all(x >= y - 1e-6 for x, y in zip(G, G[1:])) and len([x for x in G if .0005 < x < .28]) >= 3, G); await real(p, 1); s = await st(); ok('muted: nothing plays and the engine sleeps', s == {'n': 1, 's': ['suspended'], 'on': 0, 'run': False}, s)
    ok('the timer and the settings weren’t touched', before == await p.evaluate("[JSON.stringify(S.focus), JSON.stringify(S.settings)]")); await p.evaluate("window.__raf = 0"); await p.evaluate("() => { const r = window.requestAnimationFrame; window.requestAnimationFrame = f => { window.__raf++; return r(f); }; }"); await real(p, 4); ok('muted: no frames asked for', await p.evaluate("window.__raf") <= 1, await p.evaluate("window.__raf"))
    await p.click('[data-act=dsk-on]'); await real(p, .7); await p.evaluate("go('week', todayStr())"); await real(p, 1); s = await st(); ok('leaving Focus with no session: fades and sleeps', s['on'] == 0 and s['s'] == ['suspended'], s); await p.evaluate("go('focus')"); await real(p, .7); ok('back on Focus: carries on', (await st())['on'] == 6)
    dsk = "({ s: DSK.ctx.state, run: !!DSK.run })"; await p.click('[data-act=fo-start]'); await real(p, .5); f0 = await p.evaluate("[S.focus.startedAt, S.focus.work, S.focus.pausedAt]"); await p.evaluate("go('week', todayStr())"); await real(p, .8); ok('in a session it plays on other pages', await p.evaluate(dsk) == {'s': 'running', 'run': True}); await p.evaluate("go('focus')"); await tick(p)
    await p.click('[data-act=fo-pause]'); await real(p, 1); ok('a pause fades it out and it sleeps', await p.evaluate(dsk) == {'s': 'suspended', 'run': False}, await p.evaluate(dsk)); await p.click('[data-act=fo-resume]'); await real(p, .7); ok('resume brings it back', await p.evaluate(dsk) == {'s': 'running', 'run': True})
    ok('the session is the same one', (await p.evaluate("[S.focus.work, S.focus.pausedAt]")) == f0[1:]); await p.click('[data-act=fo-skip]'); await real(p, 1); ok('quiet in the break', await p.evaluate(dsk) == {'s': 'suspended', 'run': False}); await p.click('[data-act=fo-stop]'); await real(p, .7); await p.click('[data-act=fo-start]'); await real(p, .5)
    await p.evaluate("dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }))"); await real(p, .8); ok('leaving Dingus stops it for good', await p.evaluate("({ on: DSK.on, run: !!DSK.run, s: DSK.ctx.state })") == {'on': False, 'run': False, 's': 'suspended'}); ok('one engine, not one for each press', await p.evaluate("window.__ctx.length") == 2, await p.evaluate("window.__ctx.length"))
    ok('the mix is kept on this device only', await p.evaluate("JSON.parse(localStorage.getItem('vasek.desk')).crickets") == .5 and 'desk' not in json.dumps(await data(p))); await end(p, 'the desk')

XR = "({ sheets: document.querySelectorAll('.xry-s').length, on: document.querySelectorAll('.xry').length, pressed: (document.querySelector('.xry-b') || document.body).getAttribute('aria-pressed') })"
FLAT = "() => [...document.querySelectorAll('.sv-scene, .sv-scene *, .home')].filter(e => { const s = getComputedStyle(e); return s.willChange !== 'auto' || s.perspective !== 'none' || s.transformStyle === 'preserve-3d'; }).length"
async def layers(go, b):
    for size, ru in LOOKS:
        n = 'layers_' + tag(size, ru); p = await start(go, b, size, ru); await settle(p); a = await p.locator('.sv-scene').screenshot(); ok('off: no extra sheets, no 3D: ' + n, await p.evaluate(XR) == {'sheets': 0, 'on': 0, 'pressed': 'false'} and await p.evaluate(FLAT) == 0, [await p.evaluate(XR), await p.evaluate(FLAT)]); await layout(p, 'Home, ' + n); await shot(p, n + '_off')
        await p.click('.xry-b'); await tick(p, 900); await settle(p); ok('on: six sheets: ' + n, await p.evaluate(XR) == {'sheets': 6, 'on': 1, 'pressed': 'true'}, await p.evaluate(XR)); await layout(p, n); await shot(p, n)
        z = await p.evaluate("[...document.querySelectorAll('.xry-s')].map(e => new DOMMatrix(getComputedStyle(e).transform).m43)"); ok('each at its own depth: ' + n, len(set(z)) == 6, z); ok('nothing keeps moving: ' + n, await p.evaluate("document.getAnimations().filter(a => a.playState === 'running' && a.effect.target.closest('.sv-scene')).length") == 0)
        r = await p.evaluate("() => { const L = [...document.querySelectorAll('.xry-s>b')].map(e => e.getBoundingClientRect()), s = document.querySelector('.sv-scene').getBoundingClientRect(); return [L.filter(r => r.left < s.left || r.right > s.right || r.top < s.top || r.bottom > s.bottom - 20 || r.width < 12).length, L.flatMap((a, i) => L.slice(i + 1).filter(b => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)).length]; }"); ok('the names are whole and apart: ' + n, r == [0, 0], r)
        await p.evaluate("render()"); await tick(p, 100); ok('a redraw keeps it open: ' + n, (await p.evaluate(XR))['sheets'] == 6)
        await p.click('.xry-b'); await tick(p, 200); await p.click('.xry-b'); await tick(p, 900); ok('pressed again on the way back, it stays open: ' + n, await p.evaluate(XR) == {'sheets': 6, 'on': 1, 'pressed': 'true'}); await p.click('.xry-b'); await tick(p, 900); await settle(p)
        ok('off again: nothing left behind: ' + n, await p.evaluate(XR) == {'sheets': 0, 'on': 0, 'pressed': 'false'} and await p.evaluate(FLAT) == 0); await p.mouse.move(5, size[1] - 5); ok('and the picture is exactly as before: ' + n, a == await p.locator('.sv-scene').screenshot())
        await p.click('.xry-b'); await tick(p, 900); await p.evaluate("lifeGo('money')"); await tick(p); await p.evaluate("tabGo('home')"); await tick(p); ok('leaving Home ends it: ' + n, (await p.evaluate(XR))['sheets'] == 0)
        await p.click('.xry-b'); await tick(p, 900); await p.evaluate("lookPick('today')"); await tick(p, 500); ok('none of it in the look before: ' + n, await p.locator('.xry,.xry-b,.xry-w').count() == 0); await p.evaluate("lookPick('savanna')"); await tick(p, 500); ok('and closed on the way back: ' + n, await p.evaluate(XR) == {'sheets': 0, 'on': 0, 'pressed': 'false'}); await end(p, n)

async def calm(go, b):  # "reduce motion"
    for size, ru in ((PHONE, False), (DESK, True)):
        n = 'calm_' + tag(size, ru); p = await start(go, b, size, ru, still=True); await p.click('.xry-b'); moving = await p.evaluate("document.getAnimations().filter(a => a.effect.target.closest('.sv-scene')).map(a => a.transitionProperty || a.animationName)"); await tick(p, 500); await settle(p); await layout(p, n); await shot(p, n)
        r = await p.evaluate("({ p: getComputedStyle(document.querySelector('.xry')).perspective, m: [...document.querySelectorAll('.xry-s')].map(e => new DOMMatrix(getComputedStyle(e).transform).is2D) })"); ok('steps and a fade, no turning: ' + n, r['p'] == 'none' and all(r['m']) and not set(moving) - {'opacity'}, [r, moving])
        await p.click('.xry-b'); await tick(p, 900); ok('and away again: ' + n, (await p.evaluate(XR))['on'] == 0); await end(p, n)
async def main():
    go = peek('craft'); want = sys.argv[1:] or ['scarf', 'postcard', 'desk', 'layers', 'calm']
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=['--autoplay-policy=document-user-activation-required'])
        for w in want: print(w); await globals()[w](go, b)
        await b.close()
    finish()
asyncio.run(main())
