import asyncio, json, pathlib, datetime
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
errors = []
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 390, 'height': 820}, has_touch=True, is_mobile=True)
        page = await ctx.new_page()
        page.on('pageerror', lambda e: errors.append(str(e))); page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
        await page.clock.install(time=datetime.datetime(2026, 12, 7, 14, 0))
        await page.add_init_script('window.__SEED={};' + MOCK)
        await page.goto(URL + '?a=focus'); await page.wait_for_timeout(600)
        print('launched into:', await page.inner_text('#h1'), '| url:', await page.evaluate('location.search'))
        await page.evaluate("document.getElementById('boot') && document.getElementById('boot').remove()")
        nxt = await page.inner_text('.bname b')
        await page.click('[data-act=fo-start]'); await page.wait_for_timeout(300)
        g0 = await page.evaluate("getComputedStyle(document.getElementById('bw')).getPropertyValue('--g')")
        await page.clock.fast_forward(15 * 60000); await page.wait_for_timeout(1300)
        g1 = await page.evaluate("document.getElementById('bw').style.getPropertyValue('--g')")
        cls1 = await page.get_attribute('#bw', 'class')
        await page.screenshot(path=str(OUT / 'c1_growing.png'))
        await page.clock.fast_forward(10 * 60000 + 2000); await page.wait_for_timeout(1500)
        print('creature promised:', nxt, '| grow', g0, '->', g1, cls1, '| toast:', await page.inner_text('#toastMsg'))
        print('den:', await page.locator('.dc').count(), await page.locator('.dc').first.get_attribute('aria-label'))
        await page.screenshot(path=str(OUT / 'c2_break.png'))
        await page.locator('.den').scroll_into_view_if_needed(); await page.screenshot(path=str(OUT / 'c3_den.png'))
        await page.evaluate("__vasekT.go('day')"); await page.wait_for_timeout(200)
        for txt in ['economics essay due fri', 'revise stats tonight 1h']:
            await fillqa(page, txt); await page.wait_for_timeout(120)
            print('preview:', (await page.inner_text('#pv')).replace('\n', ' | '))
            await page.press('#qain', 'Enter'); await page.wait_for_timeout(200)
        d = await page.evaluate('Object.fromEntries(window.__data)')
        print('saved:', [(v['title'], v['date'], v['deadline'], v['evening']) for k, v in d.items() if '/tasks/' in k])
        print('nn row:', (await page.inner_text('.nn')).replace('\n', ' '))
        print('header:', (await page.inner_text('.ttl p')).replace('\n', ' '))
        await page.click('.uns-h'); await page.wait_for_timeout(200)
        await page.screenshot(path=str(OUT / 'c4_today.png'))
        await ctx.close(); await b.close()
    print('ERRORS', errors)
asyncio.run(main())
