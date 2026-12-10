"""Russian typing: tasks with dates and times, shopping items into aisles, spending into categories, search."""
import asyncio, json, pathlib, datetime
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
src = (ROOT / 'test' / 'home.py').read_text(); exec(src[:src.index('\nerrors = []')])
errors = []
async def add(page, kind, text):
    if not await page.is_visible('#qain'): await page.evaluate("__vasekT.add()"); await page.wait_for_timeout(120)
    await page.click(f'[data-act=qt][data-v={kind}]'); await page.wait_for_timeout(80)
    await page.fill('#qain', text); await page.wait_for_timeout(150)
    pv = (await page.inner_text('#pv')).replace('\n', ' | ') if await page.is_visible('#pv') else ''
    await page.press('#qain', 'Enter'); await page.wait_for_timeout(250)
    return pv
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
        page = await ctx.new_page(); page.on('pageerror', lambda e: errors.append(str(e)))
        await page.clock.install(time=datetime.datetime(2026, 12, 10, 9, 30))
        await page.add_init_script('window.__VASEK_START="home";window.__SEED=' + json.dumps(seed()) + ';' + MOCK)
        await page.goto(URL); await page.clock.run_for(3500); await page.wait_for_timeout(400)
        print('task preview:', await add(page, 'task', 'напомни завтра в 18:00 позвонить маме'))
        await add(page, 'task', 'спортзал по понедельникам и четвергам в 7 вечера на час')
        tasks = await page.evaluate("[...__vasekT.S.tasks.values()].filter(t => /[а-я]/i.test(t.title)).map(t => [t.title, t.date, t.start, t.duration, t.repeat && t.repeat.type])")
        print('tasks:', tasks)
        print('shop preview:', await add(page, 'shop', 'картошка, 2 молока, хлеб и яйца 10 шт'))
        items = await page.evaluate("Object.values(__vasekT.S.shop.items).filter(x => x && /[а-я]/i.test(x.n)).map(x => [x.n, x.q, x.c])")
        print('shopping:', items)
        print('money preview:', await add(page, 'money', 'обед в кафе 6.20'))
        await page.keyboard.press('Escape'); await page.wait_for_timeout(200)
        await page.evaluate("__vasekT.go('day')"); await page.evaluate("__vasekT.go('week')"); await page.wait_for_timeout(300)
        await page.screenshot(path=str(OUT / 'ru_week.png'))
        await page.evaluate("__vasekT.go('life'); lifeGo('shop')"); await page.wait_for_timeout(300)
        await page.screenshot(path=str(OUT / 'ru_shop.png'))
        await page.click('.top [data-act=search]') if await page.locator('.top [data-act=search]').count() else None
        await page.wait_for_timeout(200)
        if await page.locator('#s-q').count():
            await page.fill('#s-q', 'сон'); await page.wait_for_timeout(200); print('search сон:', (await page.inner_text('#s-res')).replace('\n', ' | ')[:120])
            await page.fill('#s-q', 'карто'); await page.wait_for_timeout(200); print('search карто:', (await page.inner_text('#s-res')).replace('\n', ' | ')[:120])
            await page.fill('#s-q', 'маме'); await page.wait_for_timeout(200); print('search маме:', (await page.inner_text('#s-res')).replace('\n', ' | ')[:120])
        await b.close()
    print('errors:', errors or 'none')
asyncio.run(main())
