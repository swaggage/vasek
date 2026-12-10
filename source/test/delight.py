# December 2026 delight pass: Day Arc and energy, tick bursts, day complete, tab bar, tab slides, start-up flight
import asyncio, pathlib, datetime, json
HERE = pathlib.Path(__file__).resolve().parent
_g = {'__file__': str(HERE / 'plus.py')}; exec((HERE / 'plus.py').read_text().split('\nasync def main')[0], _g)
open_app, errors, audit, OUT, txt = _g['open_app'], _g['errors'], _g['audit'], _g['OUT'], _g['txt']

async def shot(page, name):
    await page.wait_for_timeout(150); await page.screenshot(path=str(OUT / f'dl_{name}.png'))

async def main():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for hh, mm in [(8, 40), (11, 30), (15, 30), (19, 10), (23, 10)]:
            page = await open_app(b, 390, 844, datetime.datetime(2026, 12, 9, hh, mm))
            print(f'{hh:02}:{mm:02}', await txt(page, '.harc .arc-h'), '|', await txt(page, '.harc .arc-tip'))
            await page.screenshot(path=str(OUT / f'dl_home_{hh:02}{mm:02}.png'), clip={'x': 0, 'y': 0, 'width': 390, 'height': 520})
            if (hh, mm) == (11, 30):
                await audit(page, 'home with arc')
                await page.click('.harc'); await page.wait_for_timeout(300); await shot(page, 'energy'); await audit(page, 'energy sheet')
                print('sheet:', (await txt(page, '#sheet'))[:400])
                await page.evaluate("closeSheet(); lifeGo('sleep')"); await page.wait_for_timeout(200)
                await page.evaluate("document.querySelector('.card.harc').scrollIntoView({block:'center'})"); await shot(page, 'sleep_arc'); await audit(page, 'sleep tab')
                await page.evaluate("setLang('ru'); tabGo('home')"); await page.wait_for_timeout(300)
                print('ru:', await txt(page, '.harc .arc-h'), '|', await txt(page, '.harc .arc-tip'))
                await page.screenshot(path=str(OUT / 'dl_home_ru.png'), clip={'x': 0, 'y': 0, 'width': 390, 'height': 520})
                await page.click('.harc'); await page.wait_for_timeout(300); await shot(page, 'energy_ru')
                await page.evaluate("closeSheet(); setLang('en')"); await page.wait_for_timeout(200)
            if (hh, mm) == (8, 40):
                print('morning card:', [x for x in (await txt(page, '.hmode')).split(' | ') if 'peak' in x.lower()][:2])
            await page.context.close()
        # ticks, day complete, the tab bar, slides
        page = await open_app(b, 390, 844, datetime.datetime(2026, 12, 9, 16, 0))
        await page.evaluate("go('day','2026-12-09')"); await page.wait_for_timeout(200)
        await page.evaluate("itemsOn('2026-12-09').filter(o => !o.done).slice(1).forEach(o => toggleDone(o.t.id, '2026-12-09'))"); await page.wait_for_timeout(200)
        t = page.locator('.row:not(.done) [data-act=tick]:visible, .blk:not(.done) [data-act=tick]:visible')
        print('open ticks left', await t.count())
        await t.first.click(); await page.wait_for_timeout(120); await shot(page, 'burst')
        print('burst nodes:', await page.evaluate("document.querySelectorAll('.burst i').length"))
        await page.clock.run_for(800)
        await page.wait_for_timeout(100); await page.clock.run_for(900); await shot(page, 'daydone')
        print('day done shown:', await page.locator('.ddone').count(), await txt(page, '.ddone') if await page.locator('.ddone').count() else '')
        await page.clock.run_for(4000); print('day done gone:', await page.locator('.ddone').count() == 0)
        await page.evaluate("tabGo('home')"); await page.wait_for_timeout(200)
        ind = await page.evaluate("(() => { const i = document.querySelector('.tind'), b = document.querySelector('.tabs [aria-current=page] svg.i'); if (!i || !b) return null; const r = i.getBoundingClientRect(), q = b.getBoundingClientRect(); return [Math.round(r.left - q.left), Math.round(r.top - q.top), Math.round(r.width - q.width)]; })()")
        print('indicator offset from icon (x,y,w):', ind)
        await page.screenshot(path=str(OUT / 'dl_tabs.png'), clip={'x': 0, 'y': 760, 'width': 390, 'height': 84})
        await page.click('.tabs [data-act=tab][data-v=focus]'); await page.wait_for_timeout(500)
        print('after slide view:', await page.evaluate('__vasekT.S.view'), 'vt attr cleared:', await page.evaluate("!document.documentElement.dataset.vt"))
        await page.screenshot(path=str(OUT / 'dl_tabs_focus.png'), clip={'x': 0, 'y': 760, 'width': 390, 'height': 84})
        await page.context.close()
        # habit reminders
        page = await open_app(b, 390, 844, datetime.datetime(2026, 12, 9, 7, 0))
        await page.evaluate("openSheet('habits')"); await page.wait_for_timeout(200)
        await page.click('[data-act=hrem-add]'); await page.wait_for_timeout(200)
        await page.click('[data-act=hrem-add]'); await page.wait_for_timeout(200)
        await page.fill('[data-hrem][data-i="1"]', '18:45'); await page.dispatch_event('[data-hrem][data-i="1"]', 'change'); await page.wait_for_timeout(200)
        await shot(page, 'habitrem'); await audit(page, 'habit reminders')
        hb = await page.evaluate("[...__vasekT.S.habits.values()].map(x => x.rem)"); print('saved rem:', hb)
        await page.evaluate("closeSheet()"); await page.clock.run_for(2500); await page.wait_for_timeout(100)
        calls = [c for c in await page.evaluate('window.__calls') if c[1] == 'setReminders']
        items = [x for x in (calls[-1][2]['items'] if calls else []) if x['kind'] == 'habit']
        print('habit reminders:', len(items), [(x['title'], x['text'], datetime.datetime.fromtimestamp(x['at'] / 1000).strftime('%d/%m %H:%M')) for x in items[:3]])
        await page.context.close()
        # the start-up flight: stop half way
        ctx_page = await open_app(b, 390, 844, datetime.datetime(2026, 12, 9, 11, 30))
        await ctx_page.context.close()
        print('ERRORS', errors); await b.close()
asyncio.run(main())
