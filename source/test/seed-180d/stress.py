"""Opens Dingus with 180 made-up days in it (generate.py) and measures what gets slow, heavy or too wide, at 390px and on a laptop.
It only reads the built test page, never the app's source, and nothing leaves this computer.

  cd source && python3 build.py
  python3 test/seed-180d/stress.py                                    measure this copy, spring data in English, then autumn in Russian
  python3 test/seed-180d/stress.py --save FILE.json                   and keep the numbers
  python3 test/seed-180d/stress.py --source /other/copy/source --against FILE.json   measure another copy and fail if it's clearly worse
More: --settings '{"look": "x"}' adds settings to the made-up account; --quick does spring only; --shots saves pictures to shots/stress_*.png

It ends with an error for anything that is wrong on any computer: an error in the page, a screen that didn't draw, something wider
than the screen, text cut off by a chart, or memory that keeps growing. Times depend on the computer, so they're only judged by
--against, and both runs should be on the same one. The phone runs with the processor slowed 4 times, to be nearer a mid-range phone."""
import argparse, asyncio, json, pathlib, re, statistics, sys
sys.path[:0] = [str(pathlib.Path(__file__).resolve().parent), str(pathlib.Path(__file__).resolve().parents[1])]
import letters
from generate import build, P
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]; SITE = 'http://localhost:8098/'  # nothing listens here: the page is answered from memory
A = argparse.ArgumentParser(); A.add_argument('--source', default=str(ROOT)); A.add_argument('--save'); A.add_argument('--against'); A.add_argument('--settings', default='{}'); A.add_argument('--quick', action='store_true'); A.add_argument('--shots', action='store_true')
ARG = A.parse_args(); MOCK = (ROOT / 'test' / 'mock.js').read_text(); bad = []
def ok(name, good, info=''):
    print(('  ok   ' if good else '  FAIL ') + name + ('' if good else '  ' + str(info)[:700]))
    if not good: bad.append(name)

html = (pathlib.Path(ARG.source) / 'dist' / 'index.html').read_text(); at = html.rindex('}\n</script>'); PAGE = html[:at] + 'window.__e = s => eval(s);\n' + html[at:]  # the app's own functions, for the test only
CLOCK = """(() => { const D = Date, off = %d - D.now(); window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } }; })();"""  # another date, but time still runs, so timings are real
SCREENS = {'home': "tabGo('home')", 'today': "(S.dayList = false, go('day', todayStr()))", 'day list': "(S.dayList = true, go('day', todayStr()))", '150-task day': "(S.dayList = true, go('day', V.addDays(todayStr(), -1)))", 'week': "(S.dayList = false, go('week', V.mondayOf(todayStr())))",
    'month': "go('month', todayStr().slice(0, 7))", 'year': "go('year', todayStr().slice(0, 4))", 'focus': "go('focus')", 'life': "(go('life'), S.life = null, render())", 'sleep': "lifeGo('sleep')", 'gym': "lifeGo('gym')", 'money': "lifeGo('money')", 'shopping': "lifeGo('shop')", 'food': "lifeGo('food')",
    'review week': "(S.rvt = 'week', lifeGo('review'))", 'review patterns': "(S.rvt = 'patterns', lifeGo('review'))", 'review year': "(S.rvt = 'year', lifeGo('review'))", 'companion': "lifeGo('pet')", 'drafts sheet': "(go('home'), openSheet('drafts'))", 'settings sheet': "openSheet('settings')"}
TABS = ["tabGo('home')", "go('week', V.mondayOf(todayStr()))", "go('focus')", "lifeGo('sleep')", "lifeGo('money')"]
WIDE = r"""() => { const out = [], W = innerWidth, seen = new Set(), add = (e, why) => { const k = e.tagName.toLowerCase() + '.' + String(e.getAttribute('class') || '').split(' ')[0] + ' ' + why; if (!seen.has(k)) { seen.add(k); out.push(k + ' “' + (e.textContent || '').trim().slice(0, 30) + '”'); } };
  if (document.documentElement.scrollWidth > W) out.push('the page is ' + document.documentElement.scrollWidth + ' wide');
  const swipes = e => { for (let a = e.parentElement; a; a = a.parentElement) { const s = getComputedStyle(a); if (/auto|scroll|hidden|clip/.test(s.overflowX)) return true; } return false; };
  for (const e of document.querySelectorAll('#main svg, #main canvas, #sheet svg, #main .card, #main .hc')) { const r = e.getBoundingClientRect(); if (!r.width || e.closest('.scrim.bye')) continue; if ((r.right > W + 1 || r.left < -1) && !swipes(e)) add(e, 'runs off the screen'); const p = e.parentElement.getBoundingClientRect(); if (e.matches('svg,canvas') && r.width > 60 && (r.right > p.right + 2 || r.left < p.left - 2) && !swipes(e)) add(e, 'is wider than its card'); }
  for (const t of document.querySelectorAll('#main svg text, #sheet svg text')) { const s = t.ownerSVGElement, r = t.getBoundingClientRect(), b = s.getBoundingClientRect(); if (r.width && getComputedStyle(s).overflow !== 'visible' && (r.right > b.right + 1 || r.left < b.left - 1 || r.bottom > b.bottom + 2 || r.top < b.top - 2)) add(t, 'label is cut off by its chart'); }
  return out; }"""
SCROLL = """() => new Promise(done => { const T = [], el = [...document.querySelectorAll('#main, #main *')].filter(e => /auto|scroll/.test(getComputedStyle(e).overflowY)).sort((a, b) => (b.scrollHeight - b.clientHeight) - (a.scrollHeight - a.clientHeight))[0] || document.scrollingElement, end = el.scrollHeight - el.clientHeight; el.scrollTop = 0; let last = performance.now(), y = 0, n = 0;
  const f = t => { T.push(t - last); last = t; y += 90; n++; el.scrollTop = y; if (y < end && n < 90) requestAnimationFrame(f); else { el.scrollTop = 0; T.splice(0, 1); done({ frames: T.length, slow: T.filter(x => x > 34).length, worst: Math.round(Math.max(0, ...T)) }); } }; requestAnimationFrame(t => { last = t; requestAnimationFrame(f); }); })"""
OPENED = """() => { const m = document.querySelector('#main'); return window.__e && m && m.children.length && !document.querySelector('.sk') && window.__e("S.tasksLoaded !== false && S.tasks.size >= %d && Object.keys(S.gwk || {}).length >= %d") }"""

async def open_page(b, size, docs, now, ru, slow):
    docs = json.loads(json.dumps(docs)); docs[P]['settings'].update({'lang': 'ru' if ru else 'en', **json.loads(ARG.settings)}); phone = size[0] < 900; log = []
    ctx = await b.new_context(viewport={'width': size[0], 'height': size[1]}, is_mobile=phone, has_touch=phone, timezone_id='Europe/London', locale='en-GB'); page = await ctx.new_page(); page.set_default_timeout(60000)
    page.on('pageerror', lambda e: log.append(str(e))); page.on('console', lambda m: m.type == 'error' and not re.search(r'Failed to load resource|ERR_', m.text) and log.append(m.text))
    async def serve(r): await (r.fulfill(body=PAGE, content_type='text/html') if r.request.url == SITE else r.abort())
    await ctx.route('**/*', serve); cdp = await ctx.new_cdp_session(page); await cdp.send('Performance.enable')
    await page.add_init_script(CLOCK % int(now.timestamp() * 1000) + "window.__laf = []; new PerformanceObserver(l => l.getEntries().forEach(e => window.__laf.push([e.duration, e.scripts.reduce((a, x) => a + x.forcedStyleAndLayoutDuration, 0)]))).observe({ type: 'long-animation-frame', buffered: true });" + letters.script() + f'window.__VASEK_START="home";window.__SEED={json.dumps(docs)};' + MOCK)
    if slow > 1: await cdp.send('Emulation.setCPUThrottlingRate', {'rate': slow})
    full = len([k for k in docs if '/tasks/' in k]) > 5; await page.goto(SITE, wait_until='commit')
    await page.wait_for_function(OPENED % ((500, 6) if full else (0, 0)), polling=20); ms = await page.evaluate("performance.now()"); await page.wait_for_timeout(1500)
    return page, cdp, log, {'open ms': round(ms), **await longs(page)}
async def longs(page):  # frames that took over 50 ms since last asked, and how much of that was layout forced by the code itself (it reads a size just after changing the page)
    L = await page.evaluate("window.__laf.splice(0)"); return {'long frames': len(L), 'longest ms': round(max((x[0] for x in L), default=0)), 'forced layout ms': round(sum(x[1] for x in L))}
run = lambda page, js: page.evaluate("s => { window.__e(s); }", js)
async def memory(page, cdp):
    for _ in range(3): await cdp.send('HeapProfiler.collectGarbage'); await page.wait_for_timeout(60)
    m = {x['name']: x['value'] for x in (await cdp.send('Performance.getMetrics'))['metrics']}; return {'MB': round(m['JSHeapUsedSize'] / 1e6, 2), 'MB reserved': round(m['JSHeapTotalSize'] / 1e6, 2), 'nodes': int(m['Nodes']), 'listeners': int(m['JSEventListeners']), 'layouts': int(m['LayoutCount']), 'script s': round(m['ScriptDuration'], 2), 'busy s': round(m['TaskDuration'], 2)}

async def one(b, which, ru, size, slow):
    name = f"{'phone 390' if size[0] < 900 else 'laptop 1366'}, {which}, {'Russian' if ru else 'English'}"; docs, now = build(which); out = {}
    page, cdp, log, out['open'] = await open_page(b, size, {P: docs[P]}, now, ru, slow); await page.context.close(); none = out['open']
    page, cdp, log, out['open'] = await open_page(b, size, docs, now, ru, slow); out['open']['with an empty account ms'] = none['open ms']; lines, wide, broke = [], {}, []; out['screens'] = {}
    for s, js in SCREENS.items():
        await longs(page); await run(page, js); await page.wait_for_timeout(450); opening = await longs(page)
        T = [await page.evaluate("s => { const t = performance.now(); window.__e(s); document.body.offsetHeight; return performance.now() - t; }", 'renderSheet()' if 'sheet' in s else 'render()') for _ in range(3)]
        await page.wait_for_timeout(150); x = {'draw ms': round(statistics.median(T)), 'opening': opening, 'parts': await page.evaluate("document.querySelectorAll('body *').length"), **({} if 'sheet' in s else await page.evaluate(SCROLL))}; out['screens'][s] = x
        w = await page.evaluate(WIDE); w and wide.update({s: w})
        if await page.evaluate("window.__e('!!S.broken') || !document.querySelector('#main').children.length"): broke.append(s)
        if ARG.shots: await page.screenshot(path=str(ROOT / 'shots' / f"stress_{size[0]}_{which}_{s.replace(' ', '_')}.png"))
        if s == 'settings sheet': await run(page, 'closeSheet()')
    for _ in range(2):  # the first rounds fill caches on purpose; growth is counted after them
        for t in TABS: await run(page, t); await page.wait_for_timeout(120)
    M = [await memory(page, cdp)]
    for _ in range(2):
        for i in range(20): await run(page, TABS[i % 5]); await page.wait_for_timeout(120)
        M.append(await memory(page, cdp))
    out['memory'] = M; await page.context.close()
    print(f"\n{name}{f' (processor slowed {slow}x)' if slow > 1 else ''}\n  " + ', '.join(f'{k} {v}' for k, v in out['open'].items())); print(f"  {'screen':18}{'draw ms':>8}{'parts':>7}{'opening: longest ms':>21}{'forced layout ms':>18}{'slow scroll frames':>20}{'worst ms':>10}")
    for s, x in out['screens'].items(): print(f"  {s:18}{x['draw ms']:>8}{x['parts']:>7}{x['opening']['longest ms']:>21}{x['opening']['forced layout ms']:>18}" + (f"{x['slow']:>13} of {x['frames']:<3}{x['worst']:>9}" if x.get('frames') else ''))
    for t, m, w in zip(('before', '20 tab switches', '40 tab switches'), M, (None, *M)): print(f"  {t:16} {m['MB']} MB used of {m['MB reserved']}, {m['nodes']} parts, {m['listeners']} listeners" + (f", {m['layouts'] - w['layouts']} layouts, script {m['script s'] - w['script s']:.2f} s, busy {m['busy s'] - w['busy s']:.2f} s" if w else ''))
    ok('no errors in the page', not log, log[:4]); ok('every screen drew', not broke, broke); ok('nothing is wider than the screen or cut off by its chart', not wide, wide)
    ok('memory settles', M[2]['MB'] - M[1]['MB'] < 2 and M[2]['listeners'] - M[1]['listeners'] < 20 and M[2]['nodes'] - M[1]['nodes'] < 500, M); return name, out

def compare(new, old):  # clearly worse: a third slower and noticeable, or a third more parts
    print('\nAgainst ' + ARG.against); worse = []
    for run_, x in new.items():
        o = old.get(run_)
        if not o: continue
        if x['open']['open ms'] > o['open']['open ms'] * 1.33 + 100: worse.append(f"{run_}: opens in {x['open']['open ms']} ms, was {o['open']['open ms']}")
        a, c = (m['memory'][1]['busy s'] - m['memory'][0]['busy s'] for m in (x, o))
        if a > c * 1.33 + .3: worse.append(f"{run_}: 20 tab switches keep it busy for {a:.1f} s, was {c:.1f}")
        for s, y in x['screens'].items():
            z = o['screens'].get(s, y)
            if y['draw ms'] > z['draw ms'] * 1.33 + 25: worse.append(f"{run_}, {s}: draws in {y['draw ms']} ms, was {z['draw ms']}")
            if y['parts'] > z['parts'] * 1.33 + 50: worse.append(f"{run_}, {s}: {y['parts']} parts, was {z['parts']}")
            if y['opening']['longest ms'] > max(50, z['opening']['longest ms']) * 1.33 + 50: worse.append(f"{run_}, {s}: opening freezes for {y['opening']['longest ms']} ms, was {z['opening']['longest ms']}")
            if y['opening']['forced layout ms'] > z['opening']['forced layout ms'] + 50: worse.append(f"{run_}, {s}: {y['opening']['forced layout ms']} ms of forced layout, was {z['opening']['forced layout ms']}")
            if y.get('slow', 0) > z.get('slow', 0) + 10: worse.append(f"{run_}, {s}: {y['slow']} slow frames, was {z['slow']}")
    ok('no screen is clearly slower or heavier', not worse, '\n    ' + '\n    '.join(worse))

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--enable-precise-memory-info']); R = {}
        for which, ru in (('spring', False),) if ARG.quick else (('spring', False), ('autumn', True)):
            for size, slow in (((390, 844), 4), ((1366, 768), 1)): k, v = await one(b, which, ru, size, slow); R[k] = v  # one at a time: they'd slow each other down
        await b.close()
    if ARG.save: pathlib.Path(ARG.save).write_text(json.dumps(R, indent=1) + '\n'); print('\nsaved ' + ARG.save)
    if ARG.against: compare(R, json.loads(pathlib.Path(ARG.against).read_text()))
    print('\n' + ('ALL OK' if not bad else f'{len(bad)} FAILED')); sys.exit(1 if bad else 0)
asyncio.run(main())
