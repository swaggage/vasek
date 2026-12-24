import asyncio, json, pathlib, datetime, sys
from playwright.async_api import async_playwright

async def ensureqa(page):
    if not await page.is_visible('#qain'): await page.evaluate("__vasekT.add()"); await page.wait_for_timeout(80)
async def fillqa(page, text):
    await ensureqa(page); await page.fill('#qain', text)
async def qaclick(page, sel):
    await ensureqa(page); await page.click(sel)

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri()
MOCK = (ROOT / 'test' / 'mock.js').read_text()
OUT = ROOT / 'shots'
U = 'data/users/u123/planner'
def task(i, title, **k):
    t = {'title': title, 'notes': '', 'date': '2026-12-07', 'week': None, 'start': None, 'duration': None, 'repeat': None, 'priority': 'medium', 'subtasks': [], 'done': False, 'doneAt': None, 'doneDates': {}, 'overrides': {}, 'createdAt': 1, 'updatedAt': 1}
    t.update(k); return (U + '/tasks/' + i, t)
REAL = dict([(U, {'schema': 1, 'settings': {'habitsPrompted': '2026-12-07'}}),
  task('a', 'gym upper', start='18:00', duration=60, repeat={'type': 'weekly'}), task('b', 'mom whatsapp', start='20:00'),
  task('c', 'go to the gym and shop', done=True), task('d', 'do some math', done=True), task('e', 'buy bootcut jeans and jacket', date=None, week='2026-12-07', done=True, doneAt=1796676000000),
  task('f', 'do programming', date='2026-12-09')])
FULL = dict(REAL)
FULL.update(dict([task('g', 'economics essay', date='2026-12-10', deadline='2026-12-10'), task('h', 'lab report write-up for chemistry module', date='2026-12-08', deadline='2026-12-08', priority='high'),
  task('i', 'revise statistics', evening=True, duration=60), task('j', 'lecture: microeconomics and public policy', start='10:00', duration=120), task('k', 'quick call', start='13:00', duration=15),
  task('l', 'lunch', start='13:00', duration=45)]))
FULL[U + '/habits/h1'] = {'name': 'drink creatine', 'order': 1, 'doneDates': {'2026-12-06': True}}
FULL[U + '/habits/h2'] = {'name': 'read 10 pages of a book', 'order': 2, 'doneDates': {'2026-12-07': True}}
FULL[U + '/routines/r1'] = {'name': 'Morning routine', 'steps': [{'id': 'a', 'text': 'shower'}], 'start': '07:30', 'duration': 30, 'order': 1}
FULL['data/users/u123/focuslog'] = {'days': {'2026-12-06': {'s1': 25, 's2': 50}}}
CHECK = r"""() => {
  const out = [], els = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) { const n = walk.currentNode; if (!n.textContent.trim()) continue; const el = n.parentElement;
    if (!el || el.closest('[hidden],.zz,#boot,.sdots,.scrim.bye,details:not([open]) > :not(summary)')) continue; const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    for (const b0 of r.getClientRects()) {
      let b = { left: b0.left, right: b0.right, top: b0.top, bottom: b0.bottom };
      for (let a = el; a && a !== document.body; a = a.parentElement) { const s = getComputedStyle(a); if (s.overflowX !== 'visible' || s.overflowY !== 'visible' || a === el) { const c = a.getBoundingClientRect(); b = { left: Math.max(b.left, c.left), right: Math.min(b.right, c.right), top: Math.max(b.top, c.top), bottom: Math.min(b.bottom, c.bottom) }; } }
      if (b.right - b.left < 2 || b.bottom - b.top < 2 || b.bottom < 0 || b.top > innerHeight) continue;
      const cx = (b.left + b.right) / 2, cy = (b.top + b.bottom) / 2, top = document.elementFromPoint(cx, cy);
      if (!top || !(el.contains(top) || top.contains(el))) continue; // covered by a panel or sheet: layering, not overlap
      els.push({ el, b, t: n.textContent.trim().slice(0, 30) });
    } }
  const sheetOpen = !document.getElementById('scrim').hidden;
  for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
    const A = els[i], B = els[j]; if (A.el === B.el) continue;
    if (sheetOpen && (!!A.el.closest('#sheet') !== !!B.el.closest('#sheet'))) continue;
    if (A.el.contains(B.el) || B.el.contains(A.el)) continue;
    const x = Math.min(A.b.right, B.b.right) - Math.max(A.b.left, B.b.left), y = Math.min(A.b.bottom, B.b.bottom) - Math.max(A.b.top, B.b.top);
    if (x > 2 && y > 3) out.push(A.t + '  <>  ' + B.t);
  }
  // text clipped by its own box (cut-off words) apart from deliberate ellipsis
  return out.slice(0, 20);
}"""
async def run(b, tag, w, h, touch, seed, t):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, device_scale_factor=1)
    page = await ctx.new_page(); errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    await page.clock.install(time=t)
    await page.add_init_script('window.__SEED=' + json.dumps(seed) + ';' + MOCK)
    await page.goto(URL); await page.wait_for_timeout(500)
    await page.evaluate("document.getElementById('boot') && document.getElementById('boot').remove()"); await page.wait_for_timeout(300)
    tabs = '.rail' if w >= 900 else '.tabs'
    async def snap(name):
        await page.wait_for_timeout(250); await page.screenshot(path=str(OUT / f'a_{tag}_{name}.png'))
        o = await page.evaluate(CHECK)
        print(f'{tag:8} {name:10}', 'OK' if not o else o)
    await snap('today')
    if not touch: pass
    else: await page.click('.uns-h'); await snap('uns')
    for v in ['week', 'month', 'focus']:
        await page.evaluate(f"__vasekT.go('{v}')"); await snap(v)
    await page.evaluate("__vasekT.go('year')"); await snap('year')
    await page.evaluate("__vasekT.go('day')")
    await page.locator('.blk').first.locator('.bt').click(); await snap('form')
    await page.locator('#sheet').evaluate('e => e.scrollTop = 600'); await snap('form2')
    await page.click('[data-act=close]'); await page.click('[data-act=settings]:visible'); await snap('settings')
    await page.click('[data-act=close]'); await qaclick(page, '[data-act=routines]'); await snap('routines')
    await page.click('[data-act=r-new]'); await snap('rnew')
    await page.click('[data-act=close]'); await page.click('[data-act=search]:visible'); await page.fill('#s-q', 'e'); await snap('search')
    await page.click('[data-act=close]'); await fillqa(page, 'economics essay due fri 2h p1'); await snap('preview')
    await fillqa(page, '')
    if errs: print('ERRORS', errs)
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        await run(b, 'phoneR', 385, 790, True, REAL, datetime.datetime(2026, 12, 7, 20, 28))
        await run(b, 'phoneF', 385, 790, True, FULL, datetime.datetime(2026, 12, 7, 13, 5))
        await run(b, 'small', 360, 680, True, FULL, datetime.datetime(2026, 12, 7, 13, 5))
        await run(b, 'pcR', 1600, 950, False, REAL, datetime.datetime(2026, 12, 7, 20, 49))
        await run(b, 'pcF', 1366, 768, False, FULL, datetime.datetime(2026, 12, 7, 13, 5))
        await b.close()
asyncio.run(main())
