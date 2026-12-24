"""Opens every prototype the way boss would and fails on anything that looks wrong.

    python3 docs/prototypes/src/build.py && python3 docs/prototypes/test/check.py

Each page, in English and Russian, at 360, 390, 1366 and 1920 wide: no console errors, no sideways scroll, no text on top of other text,
no text cut off by the edge, tap targets of 44px on phones, readable contrast on the concepts, then nothing left moving. After that, each page's own controls.
Nothing here goes online: the one weather call is answered by this file."""
import asyncio, json, pathlib, sys
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent; FEAT = ['day-dial-v2', 'night-sky-v2', 'gerald-den', 'money-river-v2']; CON = ['concept-a', 'concept-b', 'concept-c']
SIZES = [(360, 740), (390, 844), (1366, 768), (1920, 1080)]; bad, done = [], 0
def ok(c, what):
    global done; done += 1
    if not c: bad.append(what); print('  FAIL', what)
# text boxes that touch, are cut by the edge, or are covered by a panel that is not their own
TEXT = r"""() => {
  const out = [], T = [], W = innerWidth, w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = e => { for (let x = e; x && x !== document.body; x = x.parentElement) { const s = getComputedStyle(x); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < .05 || x.matches('.sr,script,style,#toast')) return false; } return true; };
  const fixed = e => { for (let x = e; x; x = x.parentElement) if (getComputedStyle(x).position === 'fixed') return true; return false; };
  while (w.nextNode()) { const n = w.currentNode; if (!n.nodeValue.trim() || !n.parentElement || n.parentElement.closest('script,style') || !seen(n.parentElement)) continue; const r = document.createRange(); r.selectNodeContents(n); const fx = fixed(n.parentElement); for (const b of r.getClientRects()) if (b.width > 1 && b.height > 1) { const k = b.height * .24; T.push({ n, t: n.nodeValue.trim().slice(0, 24), l: b.left + 1, r: b.right - 1, a: b.top + k, b: b.bottom - k, fx }); } }
  for (const x of T) if (x.l < -1 || x.r > W + 1) out.push('off the edge: ' + x.t);
  for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const p = T[i], q = T[j]; if (p.n === q.n || p.fx !== q.fx) continue; const w = Math.min(p.r, q.r) - Math.max(p.l, q.l), h = Math.min(p.b, q.b) - Math.max(p.a, q.a); if (w > 1.5 && h > 1.5 && !(p.n.parentElement.closest('svg') && p.t === q.t)) out.push(p.t + ' / ' + q.t); }
  return [...new Set(out)];
}"""
TAPS = "() => [...document.querySelectorAll('button,input,select')].filter(e => e.offsetParent !== null || getComputedStyle(e).position === 'fixed').map(e => [e.getAttribute('aria-label') || e.textContent.trim().slice(0, 20) || e.type || e.tagName, e.getBoundingClientRect(), e.type]).filter(([, r, t]) => r.width && r.height && (r.height < 43.5 || r.width < 40) && t !== 'range' && t !== 'checkbox').map(([n, r]) => `${n} ${Math.round(r.width)}x${Math.round(r.height)}`)"
NAMES = "() => [...document.querySelectorAll('button,input,select,iframe')].filter(e => !e.closest('[hidden]') && !(e.getAttribute('aria-label') || e.textContent.trim() || e.title || (e.labels && e.labels.length))).map(e => e.outerHTML.slice(0, 80))"
MOVING = "() => document.getAnimations({ subtree: true }).filter(a => a.playState === 'running').length"
# text colour against the colour actually painted behind it: hide the letters, photograph, compare
SPOTS = r"""() => { const o = []; for (const e of document.querySelectorAll('#app *')) { if (e.closest('svg') || ![...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim())) continue; const r = e.getBoundingClientRect(), s = getComputedStyle(e); if (!r.width || r.bottom > innerHeight || r.top < 0) continue; const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (at && !e.contains(at) && !at.contains(e)) continue; const n = [...e.childNodes].find(n => n.nodeType === 3 && n.nodeValue.trim()), g = document.createRange(); g.selectNodeContents(n); const b = g.getClientRects()[0]; o.push([e.textContent.trim().slice(0, 24), s.color, parseFloat(s.fontSize), +s.fontWeight, b.left, b.top, b.width, b.height]); } return o; }"""
def lum(c): return sum(k * ((v / 255 / 12.92) if v / 255 <= .04045 else ((v / 255 + .055) / 1.055) ** 2.4) for k, v in zip((.2126, .7152, .0722), c))
async def contrast(p, name):
    import io, re
    from PIL import Image
    S = await p.evaluate(SPOTS); await p.add_style_tag(content='#app *{color:transparent!important;text-shadow:none!important;transition:none!important}'); im = Image.open(io.BytesIO(await p.screenshot())).convert('RGB')
    for t, col, size, wt, x, y, w, h in S:
        c = [float(v) for v in re.findall(r'[\d.]+', col)][:3]
        if 'srgb' in col: c = [v * 255 for v in c]
        L = lum(c); px = [im.getpixel((min(im.width - 1, max(0, int(x + w * i / 8))), min(im.height - 1, max(0, int(y + h * j / 4))))) for i in range(1, 8) for j in range(1, 4)]
        r = sorted((max(L, lum(q)) + .05) / (min(L, lum(q)) + .05) for q in px)[2]; need = 3 if size >= 24 or (size >= 18.6 and wt >= 700) else 4.5; ok(r >= need, f'{name}: contrast {r:.1f} under {need} on "{t}"')
def tokens(): # the tables in the design system say what the mock-ups really use
    import re
    md = (ROOT.parent.parent / 'design-system' / 'MASTER.md').read_text()
    for x, part in zip(CON, re.split(r'\n## \d\. Look [ABC]:', md)[1:]):
        css = (ROOT / 'src' / f'{x}.html').read_text(); get = lambda sel: dict(re.findall(r'(--\w+):(#\w{6})', (re.search(re.escape(sel) + r'\{(.*?)\}', css) or [0, ''])[1])); base = get(':root'); per = [base, {**base, **get('[data-s=sleep]')}, {**base, **get('[data-s=money]')}]; n = 0
        for row in re.findall(r'^\| `(--\w+)` \|(.*)$', part.split('\n## ')[0], re.M):
            for i, v in enumerate(re.findall(r'`(#\w{6})`', row[1])): n += 1; ok(per[i].get(row[0]) == v, f'MASTER.md {x} {row[0]}: says {v}, page has {per[i].get(row[0])}')
        ok(n >= 9, f'MASTER.md {x}: only {n} colours found')
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        async def page(w, h, err, **k):
            c = await b.new_context(viewport={'width': w, 'height': h}, locale='en-US', **k); p = await c.new_page()
            p.on('console', lambda m: err.append(m.text) if m.type in ('error', 'warning') else None); p.on('pageerror', lambda e: err.append(str(e))); return p
        async def go(p, f, h): await p.goto('about:blank'); await p.goto(f'{(ROOT / f).as_uri()}.html#{h}'); await p.evaluate('document.fonts.ready')
        async def look(w, h, f):
            err = []; p = await page(w, h, err, has_touch=w < 900)
            for lang in ('en', 'ru'):
                for s in (('home-', 'sleep-', 'money-') if f in CON else ('',)):
                    n = f'{f} {s}{lang} {w}'; err.clear(); await go(p, f, s + lang); await p.wait_for_timeout(1400)
                    ok(not err, f'{n}: console {err[:2]}'); ok(await p.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'{n}: scrolls sideways')
                    o = await p.evaluate(TEXT); ok(not o, f'{n}: text {o[:4]}'); o = await p.evaluate(NAMES); ok(not o, f'{n}: no name {o[:2]}')
                    if w < 900: o = await p.evaluate(TAPS); ok(not o, f'{n}: small taps {o[:4]}')
                    if f in CON and w in (390, 1366) and lang == 'en': await contrast(p, n)
            await p.context.close()
        for w, h in SIZES: await asyncio.gather(*(look(w, h, f) for f in ['index'] + FEAT + CON)); print('size', w, 'done')
        # battery: once a page has settled nothing moves and the processor is idle; with reduced motion nothing ever moves
        P = {f: await page(390, 844, []) for f in FEAT + CON}
        for f, p in P.items(): await go(p, f, 'en')
        await asyncio.sleep(24)
        for f, p in P.items(): # one at a time, so one page cannot hide behind another
            await p.bring_to_front(); await p.wait_for_timeout(300); ok(await p.evaluate(MOVING) == 0, f'{f}: still moving')
            c = await p.context.new_cdp_session(p); await c.send('Performance.enable'); g = lambda r: {m['name']: m['value'] for m in r['metrics']}; a = g(await c.send('Performance.getMetrics')); await p.wait_for_timeout(3000); z = g(await c.send('Performance.getMetrics'))
            busy = (z['TaskDuration'] - a['TaskDuration']) / 3 * 100; ok(busy < 1, f'{f}: idle but using {busy:.1f}% of a processor'); print(f'  {f}: {busy:.2f}% busy when idle'); await p.context.close()
            p = await page(390, 844, [], reduced_motion='reduce'); await go(p, f, 'en'); await p.wait_for_timeout(300); ok(await p.evaluate(MOVING) == 0, f'{f}: moves with reduced motion on'); await p.context.close()
        tokens(); await uses(page, go); await b.close()
    print(f'\n{done - len(bad)} of {done} checks passed'); [print(' ', x) for x in bad]; sys.exit(bool(bad))
async def uses(page, go):
    err = []
    p = await page(390, 844, err); await go(p, 'index', 'en')
    for x in FEAT + CON: ok(await p.locator(f'[data-open="{x}"]').count() == 2, f'index: {x} cannot be opened')
    ok(await p.evaluate("Promise.all([...document.images].map(i => i.decode().then(() => 1, () => 0))).then(a => a.every(Boolean))"), 'index: a picture is missing')
    await p.click('.cmp [data-open=concept-c]'); f = p.frame_locator('#fr'); await f.locator('nav [data-nav=money]').click(); await p.click('#bar [data-open=concept-a]'); await f.locator('#app[data-s=money]').wait_for(); ok('Paper' in await f.locator('body').evaluate('() => document.title'), 'index: A opens on the screen you were on')
    await p.go_back(); ok(await p.locator('#view').is_hidden(), 'index: the back button closes the viewer')
    await p.click('[data-scr=sleep]'); await p.click('[data-wide=l]'); ok('concept-b-sleep-laptop' in await p.locator('.cmp img').nth(2).get_attribute('src'), 'index: pictures follow the buttons')
    await p.click('[data-lang=ru]'); ok(await p.locator('h1').inner_text() == 'Выбери новый вид', 'index: Russian'); await p.context.close()
    for x in CON:
        p = await page(390, 844, err); await go(p, x, 'home-en'); k = p.locator('[data-tick=read]').first; await k.click(); ok(await k.get_attribute('aria-pressed') == 'true', f'{x}: ticking off')
        await p.locator('nav [data-nav=cal]').click(); ok('only has' in await p.locator('#toast').inner_text(), f'{x}: says what is not in the mock-up'); await p.context.close()
    p = await page(390, 844, err); fail = [True]; hits = []
    async def weather(r):
        hits.append(r.request.url)
        if fail[0]: return await r.fulfill(status=503, body='')
        H = [f'2026-12-24T{i:02}:00' for i in range(24)]; await r.fulfill(json={'hourly': {'time': H, 'cloud_cover': [100] * 24, 'uv_index': [0.3] * 24, 'temperature_2m': [3] * 24}}, headers={'access-control-allow-origin': '*'})
    await p.route('https://api.open-meteo.com/**', weather); await go(p, 'day-dial-v2', 'en'); clk = p.locator('#clk')
    await p.evaluate("() => { const t = document.querySelector('#t'); t.value = 480; t.dispatchEvent(new Event('input', { bubbles: true })); }"); ok(await clk.inner_text() == '08:00', 'dial: the slider moves the clock')
    r = await p.locator('#fig').bounding_box(); await p.mouse.move(r['x'] + r['width'] / 2, r['y'] + 20); await p.mouse.down(); await p.mouse.move(r['x'] + r['width'] / 2 + 1, r['y'] + 22); await p.mouse.up(); ok((await clk.inner_text())[:2] in ('11', '12'), 'dial: dragging to the top is midday')
    ok(not hits, 'dial: goes online before being asked'); await p.click('#live'); await p.wait_for_timeout(400); ok(len(hits) == 1, 'dial: asks for the weather once'); a = await p.locator('#src').inner_text(); ok(a and err, 'dial: a failed answer falls back to the sample'); err.clear()
    fail[0] = False
    if await p.locator('#live').get_attribute('aria-pressed') == 'true': await p.click('#live')
    await p.click('#live'); await p.wait_for_timeout(400); ok(await p.locator('#src').inner_text() != a and not err, 'dial: shows live weather')
    await p.click('#bedb'); ok(await p.locator('#bed').is_visible(), 'dial: bedside opens'); await p.keyboard.press('Escape'); ok(await p.locator('#bed').is_hidden(), 'dial: bedside closes'); await p.context.close()
    p = await page(390, 844, err); await go(p, 'night-sky-v2', 'en'); ok(await p.locator('.star').count() == 28, 'sky: 28 nights'); await p.click('[data-f=we]'); we = await p.locator('.star:not(.off)').count(); await p.click('[data-f=wk]'); wk = await p.locator('.star:not(.off)').count(); ok(we == 8 and wk == 20, f'sky: {we} weekend and {wk} weekday nights')
    await p.click('[data-f=all]'); a = await p.locator('#card b').first.inner_text(); r = await p.locator('.star').nth(3).bounding_box(); await p.mouse.click(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2); ok(await p.locator('#card b').first.inner_text() != a, 'sky: tapping a star opens its card'); await p.context.close()
    p = await page(390, 844, err); await go(p, 'gerald-den', 'en'); C = set()
    for k in ('idle', 'focus', 'gym', 'sleep'): await p.click(f'#seg [data-s={k}]'); await p.wait_for_timeout(500); C.add(await p.locator('#c1').inner_text())
    ok(len(C) == 4, 'den: four different states'); await p.context.close()
    p = await page(390, 844, err); await go(p, 'money-river-v2', 'en'); pd = p.locator('#pd'); a = await pd.inner_text(); ok('13.77' in a, f'river: {a} a day')
    T = await p.evaluate("() => { const m = moneyNow(); return m.bank - m.bills - m.buys - m.shop === m.safe && m.inn - m.spent === m.bank; }"); ok(T, 'river: the parts add up to the penny')
    await p.click('#led .row[data-k=buys] button'); await p.locator('#led [data-id=buys0]').click(force=True); b = await pd.inner_text(); ok('16.73' in b, f'river: without trainers {b}'); await p.context.close()
    ok(not err, f'using the pages: console {err[:3]}')
asyncio.run(main())
