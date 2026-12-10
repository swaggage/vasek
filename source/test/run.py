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
OUT = ROOT / 'shots'; OUT.mkdir(exist_ok=True)
errors = []

async def make(browser, w, h, t, seed=None, touch=False):
    ctx = await browser.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, device_scale_factor=2)
    page = await ctx.new_page()
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    page.on('pageerror', lambda e: errors.append(str(e)))
    pass
    await page.clock.install(time=t)
    await page.add_init_script('window.__SEED=' + json.dumps(seed or {}) + ';' + MOCK)
    await page.goto(URL)
    await page.wait_for_timeout(600)
    return ctx, page

async def dump(page):
    return await page.evaluate('Object.fromEntries(window.__data)')

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # ---- phone, Monday 07/12 10:00 ----
        ctx, page = await make(b, 390, 780, datetime.datetime(2026, 12, 7, 10, 0), touch=True)
        for i, txt in enumerate(['gym upper mon 18:00 1h every week', 'make spaghetti for dinner today 19:00',
                                 'buy bootcut jeans and jacket this week', 'do some math tomorrow']):
            await fillqa(page, txt)
            await page.wait_for_timeout(100)
            if i == 0: await page.screenshot(path=str(OUT / 'p1_preview.png'))
            print('preview:', await page.inner_text('#pv'))
            await page.press('#qain', 'Enter')
            await page.wait_for_timeout(150)
        await page.wait_for_timeout(300)
        await page.screenshot(path=str(OUT / 'p2_today.png'))
        print('blocks:', await page.locator('.blk').count(), 'uns rows:', await page.locator('.uns .row').count())
        await page.evaluate("__vasekT.go('week')"); await page.wait_for_timeout(200)
        await page.screenshot(path=str(OUT / 'p3_week.png'))
        await page.evaluate("__vasekT.go('month')"); await page.wait_for_timeout(200)
        await page.screenshot(path=str(OUT / 'p4_month.png'))
        await page.click('.mc[data-d="2026-12-08"]'); await page.wait_for_timeout(200)
        print('h1 after tapping 08/12:', await page.inner_text('#h1'))
        await page.evaluate("__vasekT.go('day')"); await page.wait_for_timeout(200)
        # open the unscheduled bar (folded on phones), then tick the jeans task (tray row)
        await page.click('.uns-h'); await page.wait_for_timeout(200)
        await page.screenshot(path=str(OUT / 'p2c_uns_open.png'))
        await page.locator('.uns .row', has_text='jeans').locator('.tick').click(); await page.wait_for_timeout(200)
        # touch drag jeans... use the gym? drag unscheduled "jeans" onto timeline via CDP touch
        cdp = await ctx.new_cdp_session(page)
        row = page.locator('.uns .row', has_text='jeans')
        rb = await row.bounding_box(); tl = await page.locator('#tlwrap').bounding_box()
        sx, sy = rb['x'] + 120, rb['y'] + rb['height'] / 2
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': sx, 'y': sy}]})
        await page.wait_for_timeout(500)
        ty = tl['y'] + tl['height'] * 0.45
        for k in range(1, 13):
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': sx, 'y': sy + (ty - sy) * k / 12}]})
            await page.wait_for_timeout(30)
        await page.screenshot(path=str(OUT / 'p5_dragging.png'))
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        await page.wait_for_timeout(600)
        d = await dump(page)
        jeans = [v for k, v in d.items() if v.get('title', '').startswith('buy bootcut')][0]
        print('jeans after touch drag:', jeans['date'], jeans['start'], jeans['duration'], 'done', jeans['done'])
        # scroll check: a quick swipe on a row should NOT start a drag
        await page.locator('.blk', has_text='spaghetti').locator('.ti').click(); await page.wait_for_timeout(300)
        await page.screenshot(path=str(OUT / 'p6_form.png'), full_page=False)
        await page.locator('#sheet').evaluate('e => e.scrollTop = 9999'); await page.wait_for_timeout(100)
        await page.screenshot(path=str(OUT / 'p6b_form_bottom.png'))
        await page.click('[data-act=close]')
        data = await dump(page)
        await ctx.close()

        # ---- laptop, same data, Monday 14:00: mouse drags ----
        ctx, page = await make(b, 1280, 800, datetime.datetime(2026, 12, 7, 14, 0), seed=data)
        await page.screenshot(path=str(OUT / 'l1_today.png'))
        math = None
        # move to tomorrow, drag "do some math" onto timeline at ~11:00
        await page.click('[data-act=next]'); await page.wait_for_timeout(200)
        r = await page.locator('.uns .row', has_text='math').bounding_box(); tl = await page.locator('#tl').bounding_box()
        T = await page.evaluate('window.__vasekTL'); print('timeline range', T)
        await page.mouse.move(r['x'] + 60, r['y'] + 20); await page.mouse.down()
        target_y = tl['y'] + (11 * 60 + 15 - T['a']) * T['ppm'] + 2  # want 11:00 block start (we subtract 15)
        for k in range(1, 15):
            await page.mouse.move(r['x'] + 60 - (r['x'] - tl['x'] - 300) * k / 14, r['y'] + 20 + (target_y - r['y'] - 20) * k / 14)
            await page.wait_for_timeout(20)
        await page.mouse.up(); await page.wait_for_timeout(500)
        d = await dump(page); m = [v for v in d.values() if v.get('title') == 'do some math'][0]
        print('math after mouse drag:', m['date'], m['start'], m['duration'])
        # resize the math block to 1h
        rz = await page.locator('.blk', has_text='math').locator('.rz').bounding_box()
        await page.mouse.move(rz['x'] + rz['width'] / 2, rz['y'] + rz['height'] / 2); await page.mouse.down()
        T = await page.evaluate('window.__vasekTL')
        await page.mouse.move(rz['x'] + rz['width'] / 2, rz['y'] + rz['height'] / 2 + 30 * T['ppm'], steps=6); await page.mouse.up(); await page.wait_for_timeout(500)
        d = await dump(page); m = [v for v in d.values() if v.get('title') == 'do some math'][0]
        print('math after resize:', m['start'], m['duration'])
        # move gym (repeating) occurrence on Tue? gym is Mondays; go back to today and move gym by +30
        await page.click('#jump'); await page.wait_for_timeout(200)
        T = await page.evaluate('window.__vasekTL')
        g = await page.locator('.blk', has_text='gym').bounding_box()
        await page.mouse.move(g['x'] + 80, g['y'] + 8); await page.mouse.down()
        await page.mouse.move(g['x'] + 80, g['y'] + 8 + 30 * T['ppm'], steps=6); await page.mouse.up(); await page.wait_for_timeout(500)
        d = await dump(page); gy = [v for v in d.values() if v.get('title') == 'gym upper'][0]
        print('gym after move:', gy['start'], gy['overrides'])
        await page.screenshot(path=str(OUT / 'l2_today_after.png'))
        await page.evaluate("__vasekT.go('week')"); await page.wait_for_timeout(200)
        await page.screenshot(path=str(OUT / 'l3_week.png'))
        await page.evaluate("__vasekT.go('month')"); await page.wait_for_timeout(200)
        await page.screenshot(path=str(OUT / 'l4_month.png'))
        await qaclick(page, '[data-act=newform]'); await page.wait_for_timeout(200)
        await page.screenshot(path=str(OUT / 'l5_newform.png'))
        await page.keyboard.press('Escape')
        data = await dump(page)
        await ctx.close()

        # ---- phone, Monday 21:30: Home shows the evening card; "Choose for each" opens the list ----
        ctx, page = await make(b, 390, 780, datetime.datetime(2026, 12, 7, 21, 30), seed=data, touch=True)
        await page.wait_for_timeout(300)
        print('no pop-up:', not await page.locator('#sheet h2').count())
        await page.evaluate("__vasekT.go('home')"); await page.wait_for_timeout(200)
        print('evening card:', (await page.inner_text('.hmode')).replace('\n', ' | ')[:120])
        await page.click('[data-act=hm-sort]'); await page.wait_for_timeout(200)
        print('review open:', await page.locator('#sheet h2').count() and await page.inner_text('#sheet h2'))
        await page.screenshot(path=str(OUT / 'r1_review.png'))
        await page.locator('.rv', has_text='spaghetti').locator('[data-v=tomorrow]').click(); await page.wait_for_timeout(200)
        await page.screenshot(path=str(OUT / 'r2_review_after.png'))
        d = await dump(page); sp = [v for v in d.values() if 'spaghetti' in v.get('title', '')][0]
        print('spaghetti after review:', sp['date'], sp['start'])
        await ctx.close()
        await b.close()
    print('ERRORS:', errors)

asyncio.run(main())
