# December 2026, round two and three: hold-to-tick, rolling numbers, sounds setting, day list and pinch, colours and emoji, range charts
import asyncio, pathlib, datetime, json
HERE = pathlib.Path(__file__).resolve().parent
_g = {'__file__': str(HERE / 'plus.py')}; exec((HERE / 'plus.py').read_text().split('\nasync def main')[0], _g)
errors = _g['errors']
async def feel():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch()
        page = await _g['open_app'](b, 390, 844, datetime.datetime(2026, 12, 9, 10, 40))
        # hold a habit chip on Home
        await page.evaluate("tabGo('home'); document.querySelector('.hc.hhab').scrollIntoView({block:'center'})"); await page.wait_for_timeout(300)
        chip = page.locator('.hhab .hb[data-act=habit]').first
        bb = await chip.bounding_box(); x, y = bb['x'] + 30, bb['y'] + bb['height'] / 2
        await page.mouse.move(x, y); await page.mouse.down(); await page.wait_for_timeout(320)
        print('charging:', await page.evaluate("(() => { const b = document.querySelector('.hb.charging'); return b ? b.style.getPropertyValue('--ch') : null })()"))
        await page.screenshot(path='/tmp/hold1.png', clip={'x': 0, 'y': y - 80, 'width': 390, 'height': 160})
        await page.wait_for_timeout(450); await page.screenshot(path='/tmp/hold2.png', clip={'x': 0, 'y': y - 80, 'width': 390, 'height': 160})
        await page.mouse.up(); await page.wait_for_timeout(900)
        hb = await page.evaluate("[...__vasekT.S.habits.values()].map(x => Object.keys(x.doneDates || {}).sort().slice(-2))")
        print('habit done dates after hold+release (expect today once):', hb)
        # quick tap still works on another habit? only one habit in seed; untick via tap then tap again
        # rolling numbers: tick a task and watch the glance chip
        await page.evaluate("document.querySelector('#main .home').scrollTop = 0"); await page.wait_for_timeout(200)
        before = await page.evaluate("[...document.querySelectorAll('.gl>b.num')].map(e => e.textContent)")
        await page.evaluate("const o = itemsOn('2026-12-09').find(o => !o.done); toggleDone(o.t.id, '2026-12-09')"); await page.wait_for_timeout(120)
        mid = await page.evaluate("[...document.querySelectorAll('.gl>b.num')].map(e => e.innerHTML.includes('rd') ? 'ROLLING:' + e.textContent : e.textContent)")
        await page.screenshot(path='/tmp/roll.png', clip={'x': 0, 'y': 0, 'width': 390, 'height': 420})
        await page.wait_for_timeout(900)
        after = await page.evaluate("[...document.querySelectorAll('.gl>b.num')].map(e => e.innerHTML)")
        print('glance before', before, '\n mid', mid, '\n after', after)
        # focus timer roll
        await page.evaluate("go('focus')"); await page.click('[data-act=fo-start]'); await page.wait_for_timeout(1300)
        print('timer html:', (await page.evaluate("document.getElementById('ftime').innerHTML"))[:160])
        print('sound toggle present:', await page.evaluate("(openSheet('settings'), !!document.getElementById('s-sounds'))"))
        await page.evaluate("document.getElementById('s-sounds').click()"); await page.wait_for_timeout(200); print("sounds setting:", await page.evaluate("__vasekT.S.settings.sounds"))
        print('ERRORS', errors)
        await b.close()

async def d3():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch()
        page = await _g['open_app'](b, 390, 844, datetime.datetime(2026, 12, 9, 13, 40))
        fin = "document.getAnimations().forEach(a => { try { if (!a.timeline || a.timeline === document.timeline) a.finish(); } catch (e) {} })"
        await page.evaluate("go('day','2026-12-09')"); await page.wait_for_timeout(300); await page.screenshot(path='/tmp/d3_tl.png')
        await page.click('.dmode'); await page.wait_for_timeout(700); await page.evaluate(fin); await page.screenshot(path='/tmp/d3_list.png')
        print('list mode:', await page.evaluate("__vasekT.S.dayList"), await page.evaluate("[...document.querySelectorAll('.dl-p h3')].map(e => e.textContent)"))
        # pinch out with two touches via CDP
        cdp = await page.context.new_cdp_session(page)
        async def touch(t, pts): await cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts)]})
        await touch('touchStart', [(170, 400), (220, 420)]); await touch('touchMove', [(120, 380), (270, 440)]); await touch('touchMove', [(80, 360), (310, 460)]); await touch('touchEnd', [])
        await page.wait_for_timeout(700); print('after pinch out, list mode:', await page.evaluate("__vasekT.S.dayList"))
        await touch('touchStart', [(80, 360), (310, 460)]); await touch('touchMove', [(150, 400), (240, 420)]); await touch('touchMove', [(180, 405), (215, 412)]); await touch('touchEnd', [])
        await page.wait_for_timeout(700); print('after pinch in, list mode:', await page.evaluate("__vasekT.S.dayList"))
        await page.evaluate("dayMode(false)"); await page.wait_for_timeout(500)
        # task form colours and emoji
        await page.evaluate("openForm(null)"); await page.wait_for_timeout(300)
        await page.fill('#f-title', 'Pizza night'); await page.wait_for_timeout(100)
        await page.click('[data-act=f-colmore]'); await page.wait_for_timeout(200)
        await page.click('[data-act=f-emomore]'); await page.wait_for_timeout(200)
        await page.evaluate("document.querySelector('.pal [data-act=f-col]:nth-child(5)').click()"); await page.wait_for_timeout(150)
        await page.evaluate("document.querySelector('.emo-g [data-v=\"e:🍕\"]').click()"); await page.wait_for_timeout(150)
        await page.evaluate("document.querySelector('.emos').scrollIntoView({block:'center'})"); await page.wait_for_timeout(200)
        await page.screenshot(path='/tmp/d3_form.png')
        await page.evaluate("document.querySelector('[data-act=f-save]').click()"); await page.wait_for_timeout(400)
        t = await page.evaluate("[...__vasekT.S.tasks.values()].filter(t => t.title === 'Pizza night').map(t => [t.color, t.icon])")
        print('saved task colour/icon:', t)
        await page.evaluate("go('day','2026-12-09'); dayMode(true)"); await page.wait_for_timeout(600); await page.evaluate(fin)
        await page.evaluate("document.querySelector('.dlist').scrollTop = 9999"); await page.wait_for_timeout(200); await page.screenshot(path='/tmp/d3_list2.png')
        # charts
        for name, js, sel in [('sleep', "lifeGo('sleep')", '.pcw'), ('focus', "go('focus')", '.fpath'), ('gym', "lifeGo('gym')", '.pcw')]:
            await page.evaluate(js); await page.wait_for_timeout(300)
            n = await page.locator(sel).count(); print(name, 'chart:', n)
            if n:
                await page.evaluate(f"document.querySelector('{sel}').scrollIntoView({{block:'center'}})"); await page.wait_for_timeout(500)
                await page.locator(sel).first.screenshot(path=f'/tmp/d3_{name}.png')
        print('ERRORS', errors)
        await b.close()

asyncio.run(feel()); asyncio.run(d3())
