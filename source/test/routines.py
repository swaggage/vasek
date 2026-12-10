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
exec((ROOT / 'test' / 'compact.py').read_text().split('errors = []')[0].split('OUT = ROOT')[1].split('\n', 1)[1])  # SEED + task()
errors = []
async def make(b, w, h, touch, t, seed):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch)
    page = await ctx.new_page()
    page.on('pageerror', lambda e: errors.append(str(e))); page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    await page.clock.install(time=t)
    await page.add_init_script('window.__SEED=' + json.dumps(seed) + ';' + MOCK)
    await page.goto(URL); await page.wait_for_timeout(500)
    await page.evaluate("document.getElementById('boot') && document.getElementById('boot').remove()"); await page.wait_for_timeout(200)
    return ctx, page
def tasks(d): return {k: v for k, v in d.items() if '/tasks/' in k}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx, page = await make(b, 390, 820, True, datetime.datetime(2026, 12, 7, 18, 26), SEED)
        print('now chip:', await page.inner_text('.nn'))
        print('live block:', await page.locator('.blk.live').count(), await page.locator('.blk.live').get_attribute('style'))
        await page.clock.fast_forward(10 * 60000); await page.wait_for_timeout(600)
        print('after 10 min:', await page.inner_text('.nn'))
        await page.screenshot(path=str(OUT / 'r1_timeleft.png'))
        # make a routine
        await qaclick(page, '[data-act=routines]'); await page.wait_for_timeout(200)
        await page.screenshot(path=str(OUT / 'r2_empty.png'))
        await page.click('[data-act=r-new]'); await page.wait_for_timeout(200)
        await page.fill('#r-name', 'Morning routine')
        for st in ['shower', 'drink creatine', 'skincare']:
            await page.fill('#r-step', st); await page.press('#r-step', 'Enter'); await page.wait_for_timeout(80)
        await page.click('[data-act=r-timed][data-v="1"]'); await page.wait_for_timeout(100)
        await page.select_option('#r-h', '07'); await page.select_option('#r-m', '30'); await page.select_option('#r-dur', '30')
        await page.click('[data-act=r-up][data-i="2"]'); await page.wait_for_timeout(100)
        await page.screenshot(path=str(OUT / 'r3_editor.png'))
        await page.click('[data-act=r-save]'); await page.wait_for_timeout(300)
        print('routines sheet:', (await page.inner_text('#sheet')).replace('\n', ' | ')[:200])
        await page.screenshot(path=str(OUT / 'r4_list.png'))
        d = await page.evaluate('Object.fromEntries(window.__data)')
        print('stored routine:', [v for k, v in d.items() if '/routines/' in k])
        # go to tomorrow and add it from the sheet
        await page.click('[data-act=close]'); await page.click('[data-act=next]'); await page.wait_for_timeout(200)
        await qaclick(page, '[data-act=routines]'); await page.wait_for_timeout(200)
        print('add button label:', await page.inner_text('.rgo'))
        await page.click('.rgo'); await page.wait_for_timeout(400)
        d = await page.evaluate('Object.fromEntries(window.__data)')
        t = [v for v in tasks(d).values() if v['title'] == 'Morning routine']
        print('task made:', [(x['date'], x['start'], x['duration'], [s['text'] for s in x['subtasks']]) for x in t])
        await page.screenshot(path=str(OUT / 'r5_tomorrow.png'))
        # quick add by name
        await page.click('#jump'); await page.wait_for_timeout(200)
        await fillqa(page, 'morning routine fri'); await page.wait_for_timeout(150)
        print('preview:', (await page.inner_text('#pv')).replace('\n', ' | '))
        await page.screenshot(path=str(OUT / 'r6_preview.png'))
        await page.press('#qain', 'Enter'); await page.wait_for_timeout(300)
        d = await page.evaluate('Object.fromEntries(window.__data)')
        t = [v for v in tasks(d).values() if v['title'] == 'Morning routine']
        print('after quick add:', [(x['date'], x['start'], len(x['subtasks'])) for x in t])
        # tick a step on tomorrow's copy only
        await page.click('[data-act=next]'); await page.wait_for_timeout(200)
        await page.locator('.blk', has_text='Morning routine').locator('.bt').click(); await page.wait_for_timeout(200)
        await page.click('[data-act=f-subtick][data-i="0"]'); await page.wait_for_timeout(300)
        await page.click('[data-act=close]'); await page.wait_for_timeout(200)
        d = await page.evaluate('Object.fromEntries(window.__data)')
        t = [v for v in tasks(d).values() if v['title'] == 'Morning routine']
        print('steps ticked per copy:', [(x['date'], sum(s['done'] for s in x['subtasks'])) for x in t])
        print('block meta:', await page.locator('.blk', has_text='Morning routine').locator('.tm').inner_text())
        # save as routine from a task form
        await page.click('#jump'); await page.wait_for_timeout(200)
        await page.locator('.blk', has_text='gym').locator('.bt').click(); await page.wait_for_timeout(200)
        await page.fill('#f-sub', 'bench'); await page.press('#f-sub', 'Enter'); await page.fill('#f-sub', 'rows'); await page.press('#f-sub', 'Enter')
        await page.click('[data-act=f-routine]'); await page.wait_for_timeout(300)
        print('toast:', await page.inner_text('#toastMsg'), '| button now:', await page.inner_text('[data-act=f-routine]'))
        data = await page.evaluate('Object.fromEntries(window.__data)')
        await ctx.close()
        # laptop: side panel chips
        ctx, page = await make(b, 1440, 860, False, datetime.datetime(2026, 12, 7, 18, 40), data)
        await page.screenshot(path=str(OUT / 'r7_laptop.png'))
        print('laptop routine chips:', await page.locator('.rchip').all_inner_texts())
        await ctx.close(); await b.close()
    print('ERRORS:', errors)
asyncio.run(main())
