import asyncio, json, pathlib, datetime
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri()
MOCK = (ROOT / 'test' / 'mock.js').read_text()
OUT = ROOT / 'shots'
src = (ROOT / 'test' / 'compact.py').read_text()
exec(src.split('errors = []')[0].split('OUT = ROOT')[1].split('\n', 1)[1])
U = 'data/users/u123/planner'
SEED[U + '/routines/r1'] = {'name': 'Morning routine', 'steps': [{'id': 'a', 'text': 'shower'}, {'id': 'b', 'text': 'creatine'}], 'start': '07:30', 'duration': 30, 'order': 1}
SEED['data/users/u123/focuslog'] = {'days': {'2026-12-05': {'s1': 25, 's2': 50}, '2026-12-06': {'s3': 12, 's4': 90, 's5': 25}, '2026-12-07': {'s6': 25}}}
SEED[U + '/tasks/a']['doneDates'] = {'2026-11-30': True}
for k in range(1, 40):
    d = (datetime.date(2026, 12, 7) - datetime.timedelta(days=k * 2)).isoformat()
    SEED[U + f'/tasks/z{k}'] = dict(SEED[U + '/tasks/f'], title=f'old {k}', date=d, done=True, doneAt=1)
errors = []
async def shots(b, tag, w, h, touch):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch)
    page = await ctx.new_page()
    page.on('pageerror', lambda e: errors.append(str(e))); page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    await page.clock.install(time=datetime.datetime(2026, 12, 7, 18, 26))
    await page.add_init_script('window.__SEED=' + json.dumps(SEED) + ';' + MOCK)
    await page.goto(URL); await page.wait_for_timeout(500)
    await page.evaluate("document.getElementById('boot') && document.getElementById('boot').remove()"); await page.wait_for_timeout(200)
    tabs = '.rail' if w >= 900 else '.tabs'
    for v in ['week', 'month', 'focus']:
        await page.evaluate(f"__vasekT.go('{v}')"); await page.wait_for_timeout(250)
        await page.screenshot(path=str(OUT / f'v_{tag}_{v}.png'))
    await page.evaluate("__vasekT.go('year')"); await page.wait_for_timeout(250)
    await page.screenshot(path=str(OUT / f'v_{tag}_year.png'))
    await page.evaluate("__vasekT.go('day')"); await page.wait_for_timeout(200)
    await page.click('[data-act=search]:visible'); await page.wait_for_timeout(150); await page.fill('#s-q', 'e'); await page.wait_for_timeout(200)
    await page.screenshot(path=str(OUT / f'v_{tag}_search.png'))
    await page.click('[data-act=close]'); await page.click('[data-act=settings]:visible'); await page.wait_for_timeout(200)
    await page.screenshot(path=str(OUT / f'v_{tag}_settings.png'))
    await page.click('[data-act=look][data-v=today]'); await page.wait_for_timeout(200)  # the five colours belong to the look before
    await page.click('[data-act=theme][data-v=grape]'); await page.wait_for_timeout(200); await page.click('[data-act=close]'); await page.wait_for_timeout(200)
    await page.screenshot(path=str(OUT / f'v_{tag}_grape.png'))
    await page.locator('.blk', has_text='spaghetti').locator('.bt').click(); await page.wait_for_timeout(200)
    await page.click('[data-act=f-dl][data-v=pick]'); await page.wait_for_timeout(100)
    await page.click('[data-act=f-dlpick][data-d="2026-12-11"]'); await page.wait_for_timeout(100)
    await page.locator('#sheet').evaluate('e => e.scrollTop = 250')
    await page.screenshot(path=str(OUT / f'v_{tag}_form.png'))
    await page.click('[data-act=f-save]'); await page.wait_for_timeout(300)
    d = await page.evaluate('Object.fromEntries(window.__data)')
    print(tag, 'spaghetti deadline:', d[U + '/tasks/d'].get('deadline'), '| theme saved:', d[U]['settings'].get('theme'))
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        await shots(b, 'phone', 390, 820, True)
        await shots(b, 'laptop', 1440, 860, False)
        await b.close()
    print('ERRORS', errors)
asyncio.run(main())
