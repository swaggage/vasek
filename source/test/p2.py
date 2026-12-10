import asyncio, json, pathlib, datetime
from playwright.async_api import async_playwright

async def ensureqa(page):
    if not await page.is_visible('#qain'): await page.evaluate("__vasekT.add()"); await page.wait_for_timeout(80)
async def fillqa(page, text):
    await ensureqa(page); await page.fill('#qain', text)
async def qaclick(page, sel):
    await ensureqa(page); await page.click(sel)

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri(); MOCK = (ROOT / 'test' / 'mock.js').read_text()
OUT = ROOT / 'shots'; errors = []
SEED = {'data/users/u123/planner/habits/hstretch': {'name': 'Stretch', 'order': 1, 'doneDates': {d: True for d in ['2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-06']}}}
async def make(b, w, h, t, seed, touch):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, device_scale_factor=2)
    page = await ctx.new_page()
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text)); page.on('pageerror', lambda e: errors.append(str(e)))
    await page.clock.install(time=t)
    await page.add_init_script('window.__SEED=' + json.dumps(seed) + ';' + MOCK)
    await page.goto(URL); await page.wait_for_timeout(700)
    return ctx, page
async def chips(page): return [x.strip().replace('\n', ' | ') for x in await page.locator('.hb').all_inner_texts()]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx, page = await make(b, 390, 780, datetime.datetime(2026, 12, 7, 10, 0), SEED, True)
        print('seeded habit:', await chips(page))
        await page.click('.hab [data-act=habits]'); await page.wait_for_timeout(200)
        for n in ['Drink water', 'Read 10 pages']:
            await page.fill('#h-new', n); await page.press('#h-new', 'Enter'); await page.wait_for_timeout(150)
        await page.screenshot(path=str(OUT / 'h1_sheet.png'))
        await page.click('.sh-f [data-act=close]'); await page.wait_for_timeout(200)
        await page.locator('.hb', has_text='Stretch').click(); await page.wait_for_timeout(200)
        await page.locator('.hb', has_text='Drink').click(); await page.wait_for_timeout(200)
        print('after ticks:', await chips(page))
        await fillqa(page, 'read chapter 3 today 10:30 30m'); await page.press('#qain', 'Enter'); await page.wait_for_timeout(300)
        await page.screenshot(path=str(OUT / 'h2_today.png'))
        # focus
        await page.locator('.blk', has_text='chapter').locator('.ti').click(); await page.wait_for_timeout(300)
        await page.click('[data-act=focus-open]'); await page.wait_for_timeout(300)
        await page.click('[data-act=fo-step][data-k=work][data-v="1"]'); await page.wait_for_timeout(100)
        print('after +:', await page.inner_text('.steps'))
        await page.click('[data-act=fo-step][data-k=work][data-v="-1"]'); await page.wait_for_timeout(100)
        await page.click('[data-act=fo-start]'); await page.wait_for_timeout(300)
        print('started:', await page.inner_text('#ftime'), await page.inner_text('#fmode'))
        await page.clock.fast_forward(10 * 60000); await page.wait_for_timeout(1200)
        print('after 10 min:', await page.inner_text('#ftime'))
        await page.screenshot(path=str(OUT / 'f1_running.png'))
        await page.click('#sheet [data-act=close]'); await page.wait_for_timeout(1200)
        print('bar:', (await page.inner_text('#fbar')).replace('\n', ' | '), '| visible', await page.is_visible('#fbar'))
        await page.screenshot(path=str(OUT / 'f2_bar.png'))
        await page.click('#fbar'); await page.wait_for_timeout(300)
        await page.click('[data-act=fo-pause]'); await page.wait_for_timeout(300)
        t1 = await page.inner_text('#ftime'); await page.clock.fast_forward(5 * 60000); await page.wait_for_timeout(1200)
        print('paused:', t1, '->', await page.inner_text('#ftime'), await page.inner_text('#fmode'))
        await page.click('[data-act=fo-resume]'); await page.wait_for_timeout(300)
        await page.clock.fast_forward(15 * 60000 + 5000); await page.wait_for_timeout(1500)
        print('after work ends:', await page.inner_text('#fmode'), await page.inner_text('#ftime'), '| toast:', await page.inner_text('#toastMsg'))
        d = await page.evaluate('window.__data.get("data/users/u123/focus")'); print('saved session:', d and {k: d[k] for k in ('title','work','brk')})
        await page.screenshot(path=str(OUT / 'f3_break.png'))
        await page.clock.fast_forward(5 * 60000 + 5000); await page.wait_for_timeout(1500)
        print('after break:', await page.inner_text('#fmode'), '| toast:', await page.inner_text('#toastMsg'))
        await page.click('[data-act=fo-done]'); await page.wait_for_timeout(300)
        await page.click('#sheet [data-act=close]'); await page.wait_for_timeout(500)
        dd = await page.evaluate('Object.fromEntries(window.__data)')
        print('task done:', [v['done'] for k, v in dd.items() if 'chapter' in str(v.get('title'))], '| session cleared:', 'data/users/u123/focus' not in dd, '| bar hidden:', not await page.is_visible('#fbar'))
        await page.evaluate("__vasekT.go('day')"); await page.click('[data-act=next]'); await page.wait_for_timeout(200)
        print('tomorrow chips disabled:', await page.locator('.hb[disabled]').count())
        data = await page.evaluate('Object.fromEntries(window.__data)')
        await ctx.close()
        ctx, page = await make(b, 1280, 800, datetime.datetime(2026, 12, 7, 10, 40), data, False)
        await page.screenshot(path=str(OUT / 'h3_laptop.png'))
        await page.locator('.blk', has_text='chapter').locator('.ti').click(); await page.wait_for_timeout(300)
        await page.click('[data-act=focus-open]'); await page.wait_for_timeout(300)
        await page.screenshot(path=str(OUT / 'f4_laptop_idle.png'))
        await ctx.close(); await b.close()
    print('ERRORS:', errors)
asyncio.run(main())
