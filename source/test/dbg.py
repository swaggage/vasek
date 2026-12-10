import asyncio, json, pathlib, datetime
from playwright.async_api import async_playwright

async def ensureqa(page):
    if not await page.is_visible('#qain'): await page.evaluate("__vasekT.add()"); await page.wait_for_timeout(80)
async def fillqa(page, text):
    await ensureqa(page); await page.fill('#qain', text)
async def qaclick(page, sel):
    await ensureqa(page); await page.click(sel)

ROOT = pathlib.Path('.').resolve()
URL = (ROOT / 'dist' / 'index.html').as_uri(); MOCK = (ROOT / 'test' / 'mock.js').read_text()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 390, 'height': 780}, has_touch=True, is_mobile=True)
        page = await ctx.new_page()
        page.on('console', lambda m: print('console:', m.text))
        await page.route('**/fonts.googleapis.com/**', lambda r: r.abort())
        await page.clock.install(time=datetime.datetime(2026, 12, 7, 10, 0))
        await page.add_init_script('window.__SEED={};' + MOCK)
        await page.goto(URL); await page.wait_for_timeout(600)
        await fillqa(page, 'buy jeans this week'); await page.press('#qain', 'Enter'); await page.wait_for_timeout(200)
        await page.evaluate('''() => { for (const t of ['touchstart','touchmove','touchend']) document.addEventListener(t, e => console.log(t, e.touches.length, e.target.className, e.cancelable), {capture:true}); }''')
        cdp = await ctx.new_cdp_session(page)
        row = page.locator('.uns .row', has_text='jeans'); rb = await row.bounding_box(); tl = await page.locator('#tlwrap').bounding_box()
        print('row', rb, 'tl', tl)
        sx, sy = rb['x'] + 120, rb['y'] + rb['height'] / 2
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': sx, 'y': sy}]})
        await page.wait_for_timeout(500)
        print('dragging?', await page.evaluate('document.body.className'))
        ty = tl['y'] + tl['height'] * 0.45
        for k in range(1, 5):
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': sx, 'y': sy + (ty - sy) * k / 4}]})
            await page.wait_for_timeout(30)
        print('ph', await page.evaluate('document.querySelector(".ph") && document.querySelector(".ph").outerHTML'))
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        await page.wait_for_timeout(300)
        print(await page.evaluate('JSON.stringify([...window.__data.values()].map(v=>[v.title,v.date,v.start]))'))
asyncio.run(main())
