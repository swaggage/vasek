import asyncio, pathlib, datetime
HERE = pathlib.Path(__file__).resolve().parent
_g = {'__file__': str(HERE / 'plus.py')}; exec((HERE / 'plus.py').read_text().split('\nasync def main')[0], _g)
open_app, errors, audit, OUT = _g['open_app'], _g['errors'], _g['audit'], _g['OUT']
async def main():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch()
        page = await open_app(b, 390, 844, datetime.datetime(2026, 12, 9, 8, 40))
        await page.evaluate("setLang('ru')"); await page.wait_for_timeout(300)
        for name, js in [('home', "tabGo('home')"), ('day', "go('day','2026-12-09')"), ('sleep', "lifeGo('sleep')"), ('sleepday', "lifeGo('sleep'); document.querySelector('.sday2').scrollIntoView()"),
                         ('money', "lifeGo('money')"), ('review', "lifeGo('review')"), ('gym', "lifeGo('gym')"), ('settings', "openSheet('settings')"), ('checkin', "closeSheet(); openCheckin('2026-12-09')"), ('alarm', "closeSheet(); openAlarm(null)"), ('shop', "closeSheet(); lifeGo('shop')"), ('focus', "go('focus')")]:
            await page.evaluate(f"(() => {{ {js} }})()"); await page.wait_for_timeout(250)
            await page.screenshot(path=str(OUT / f'ru_{name}.png')); await audit(page, 'ru ' + name)
        print('ERRORS', errors); await b.close()
asyncio.run(main())
