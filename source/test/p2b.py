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
SEED = {'data/users/u123/planner': {'schema': 1, 'settings': {'reviewTime': '21:00', 'focusWork': 25, 'focusBreak': 5}},
        'data/users/u123/planner/habits/hstretch': {'name': 'Stretch', 'order': 1, 'doneDates': {d: True for d in ['2026-12-03','2026-12-04','2026-12-05','2026-12-06']}}}
async def make(b, w, h, t, seed, touch):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, device_scale_factor=2)
    page = await ctx.new_page()
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text)); page.on('pageerror', lambda e: errors.append(str(e)))
    await page.clock.install(time=t)
    await page.add_init_script('window.__SEED=' + json.dumps(seed) + ';' + MOCK)
    await page.goto(URL); await page.wait_for_timeout(1200)
    return ctx, page
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx, page = await make(b, 390, 780, datetime.datetime(2026, 12, 7, 8, 0), SEED, True)
        print('popup:', await page.locator('#sheet h2').count() and await page.inner_text('#sheet h2'))
        await page.screenshot(path=str(OUT / 'k1_popup.png'))
        await page.locator('#sheet .hrow', has_text='Stretch').locator('.tick').click(); await page.wait_for_timeout(700)
        print('popup after tick:', (await page.inner_text('#sheet')).replace('\n', ' | ')[:80])
        await page.wait_for_timeout(1600); print('popup closed:', await page.is_hidden('#scrim'))
        print('habit chips:', (await page.inner_text('.hstrip')).replace('\n', ' | '))
        await page.click('[data-act=h-new]'); await page.wait_for_timeout(150)
        await page.fill('#h-inline', 'drink creatine'); await page.press('#h-inline', 'Enter'); await page.wait_for_timeout(300)
        print('after inline add:', [x.replace('\n', ' | ') for x in await page.locator('.hstrip .hb[data-hid]').all_inner_texts()], '| input still open:', await page.locator('#h-inline').count())
        await page.screenshot(path=str(OUT / 'k2_today.png'))
        await page.locator('.hstrip .hb[data-hid]', has_text='creatine').click(); await page.wait_for_timeout(700)
        print('after tick, open chips:', await page.locator('.hstrip .hb[data-hid]').count(), '| done chip:', await page.inner_text('.hstrip [data-act=hd]'))
        await page.click('.hstrip [data-act=hd]'); await page.wait_for_timeout(200)
        print('shown ticked:', [x.replace('\n', ' | ') for x in await page.locator('.hstrip .hb.on').all_inner_texts()])
        await page.click('.hstrip [data-act=hd]'); await page.wait_for_timeout(200)
        await fillqa(page, 'drink water every day'); await page.wait_for_timeout(150)
        print('habit chip offered:', await page.locator('[data-act=qa-habit]').count())
        await page.click('[data-act=qa-habit]'); await page.wait_for_timeout(300)
        print('habits now:', [v['name'] for k, v in (await page.evaluate('Object.fromEntries(window.__data)')).items() if '/habits/' in k])
        await page.screenshot(path=str(OUT / 'k3_today2.png'))
        # focus tab, no task
        await page.click('.tabs [data-v=focus]'); await page.wait_for_timeout(300)
        await page.fill('#fo-label', 'Revision'); await page.click('[data-act=fo-preset][data-w="50"]'); await page.wait_for_timeout(200)
        await page.screenshot(path=str(OUT / 'k4_focus_idle.png'))
        await page.click('[data-act=fo-start]'); await page.wait_for_timeout(300)
        print('focus started:', await page.inner_text('#ftime'), '| h1:', await page.inner_text('#h1'))
        await page.clock.fast_forward(50 * 60000 + 3000); await page.wait_for_timeout(1500)
        print('after 50 min:', await page.inner_text('#fmode'), '| stats:', (await page.inner_text('.fstats')).replace('\n', ' '), '| sub:', await page.inner_text('#sub'))
        await page.screenshot(path=str(OUT / 'k5_focus_break.png'))
        await page.evaluate("__vasekT.go('day')"); await page.wait_for_timeout(1200)
        print('bar on Today:', (await page.inner_text('#fbar')).replace('\n', ' | '))
        data = await page.evaluate('Object.fromEntries(window.__data)'); await ctx.close()
        ctx, page = await make(b, 390, 780, datetime.datetime(2026, 12, 7, 9, 0), data, True)
        print('reopen same day popup?:', await page.is_visible('#scrim'))
        await ctx.close()
        ctx, page = await make(b, 1280, 800, datetime.datetime(2026, 12, 7, 9, 0), data, False)
        await page.click('.rail [data-v=focus]'); await page.wait_for_timeout(400)
        await page.screenshot(path=str(OUT / 'k6_laptop_focus.png'))
        await ctx.close(); await b.close()
    print('ERRORS:', errors)
asyncio.run(main())
