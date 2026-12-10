import asyncio, json, pathlib, datetime, sys
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri()
MOCK = (ROOT / 'test' / 'mock.js').read_text()
OUT = ROOT / 'shots'
U = 'data/users/u123/planner'
def task(i, title, **k):
    t = {'title': title, 'notes': '', 'date': '2026-12-07', 'week': None, 'start': None, 'duration': None, 'repeat': None, 'priority': 'medium', 'subtasks': [], 'done': False, 'doneAt': None, 'doneDates': {}, 'overrides': {}, 'createdAt': 1, 'updatedAt': 1}
    t.update(k); return (U + '/tasks/' + i, t)
SEED = dict([
  (U, {'schema': 1, 'settings': {'reviewTime': '21:00', 'focusWork': 25, 'focusBreak': 5, 'habitsPrompted': '2026-12-07'}}),
  task('a', 'gym upper', start='18:00', duration=60, repeat={'type': 'weekly'}),
  task('b', 'lecture: economics', start='10:00', duration=120),
  task('c', 'lunch with Sam', start='13:00', duration=45),
  task('d', 'make spaghetti for dinner', start='19:30', duration=30),
  task('e', 'call home', start='21:00', duration=15),
  task('f', 'do some math', done=True),
  task('g', 'buy bootcut jeans and jacket', date=None, week='2026-12-07'),
  task('h', 'do programming', date='2026-12-09'),
  task('i', 'economics essay', date='2026-12-10', deadline='2026-12-10'),
  task('j', 'lab report', date='2026-12-08', deadline='2026-12-08', priority='high'),
  task('k', 'revise statistics', evening=True, duration=60),
  task('l', 'stats coursework', date=None, deadline='2026-12-18'),
  (U + '/habits/h1', {'name': 'drink creatine', 'order': 1, 'doneDates': {'2026-12-06': True, '2026-12-05': True}}),
  (U + '/habits/h2', {'name': 'skincare', 'order': 2, 'doneDates': {'2026-12-07': True}}),
  (U + '/habits/h3', {'name': 'read 10 pages', 'order': 3, 'doneDates': {}}),
])
errors = []
async def shot(b, name, w, h, touch, t=datetime.datetime(2026, 12, 7, 18, 26)):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, device_scale_factor=1)
    page = await ctx.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    await page.clock.install(time=t)
    await page.add_init_script('window.__SEED=' + json.dumps(SEED) + ';' + MOCK)
    await page.goto(URL); await page.wait_for_timeout(400)
    await page.evaluate("document.getElementById('boot') && document.getElementById('boot').remove()")
    await page.wait_for_timeout(300)
    await page.screenshot(path=str(OUT / name))
    m = await page.evaluate("(() => { const w = document.getElementById('tlwrap'); const u = document.querySelector('.uns'); return { tlScroll: w.scrollHeight - w.clientHeight, page: document.documentElement.scrollHeight - innerHeight, blocks: document.querySelectorAll('.blk').length, xs: document.querySelectorAll('.blk.xs').length, sm: document.querySelectorAll('.blk.sm').length, gaps: [...document.querySelectorAll('.gap')].map(g=>g.textContent), nn: (document.querySelector('.nn')||{}).textContent }; })()")
    print(name, m)
    return ctx, page
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for name, w, h, touch in [('cmp_laptop.png', 1440, 860, False), ('cmp_laptop_small.png', 1280, 680, False), ('cmp_phone.png', 384, 780, True), ('cmp_phone_small.png', 360, 640, True)]:
            ctx, page = await shot(b, name, w, h, touch)
            await ctx.close()
        await b.close()
    print('errors', errors)
asyncio.run(main())
