"""Round 12 (December 2026): the Back button, times kept in step with the clock, petting the companion, the new
type (Unbounded headlines, Nunito text), and Done / Snooze on reminders."""
import asyncio, pathlib, datetime, json
src = pathlib.Path(__file__).with_name('sleep.py').read_text()
exec(src.split('async def main')[0].replace('__file__', repr(str(pathlib.Path(__file__).with_name('sleep.py')))))
BK = "(window.__listeners['App.backButton']||[]).forEach(f => f())"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        page = await open_app(b, 412, 900, datetime.datetime(2026, 12, 9, 9, 41, 30))
        # --- Back
        await page.evaluate("tabGo('home'); lifeGo(null); lifeGo('money')"); await page.wait_for_timeout(100)
        await page.evaluate(BK); await page.wait_for_timeout(100); print('back from Money ->', await page.evaluate("__vasekT.S.view + '/' + __vasekT.S.life"))
        await page.evaluate(BK); await page.wait_for_timeout(100); print('back from Life ->', await page.evaluate('__vasekT.S.view'))
        print('page asks dingusBack (phone build 12):', await page.evaluate("typeof window.dingusBack"), await page.evaluate("dingusBack()"), await page.evaluate("dingusBack()"))
        # --- time: Home redraws on the minute
        g = "document.querySelector('main .arc-h').innerText + ' / ' + [...document.querySelectorAll('main .hm-r')].map(e => e.innerText.replace(/\\n/g, ' ')).join(' / ')"
        t0 = await page.evaluate('__vasekT.S.drawnAt'); await page.clock.run_for(31000); t1 = await page.evaluate('__vasekT.S.drawnAt')
        print('home redrawn on the new minute:', t1 // 60000 > t0 // 60000, '| drawn at', datetime.datetime.fromtimestamp(t1 / 1000).strftime('%H:%M:%S'))
        # --- petting
        await page.evaluate("document.querySelector('.hc.hpet').scrollIntoView({block:'center'})"); await page.wait_for_timeout(200)
        bx = await page.locator('.hc.hpet .pet').bounding_box(); cdp = await page.context.new_cdp_session(page)
        x0, y = bx['x'] + 10, bx['y'] + bx['height'] * 0.4
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x0, 'y': y}]})
        for i in range(1, 12): await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x0 + i * 6, 'y': y}]}); await page.wait_for_timeout(16)
        print('stroke the companion: purrs', await page.evaluate("!!document.querySelector('main .pet.purr')"), '| hearts', await page.evaluate("document.querySelectorAll('.pheart').length > 0"), '| purr buzz', any(c[1] == 'haptic' and c[2].get('kind') == 'purr' for c in await page.evaluate('window.__calls')))
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await page.wait_for_timeout(150)
        print('a stroke does not open the page:', await page.evaluate('__vasekT.S.view'))
        # --- type
        print('fonts:', await page.evaluate("getComputedStyle(document.querySelector('.ttl h1')).fontFamily.split(',')[0] + ' / ' + getComputedStyle(document.body).fontFamily.split(',')[0]"))
        # --- Done / Snooze on reminders
        await page.evaluate("__vasekT.S.settings.remindLead = 10; const h = { id: 'hz1', name: 'Stretch', order: 1, rem: ['20:00'] }; __vasekT.S.habits.set('hz1', h); render(); remindSync()")
        await page.clock.run_for(2000); await page.wait_for_timeout(100)
        sr = [c for c in await page.evaluate('window.__calls') if c[1] == 'setReminders'][-1][2]
        task = next(x for x in sr['items'] if x['kind'] == 'task' and x['id'].startswith('t'))
        hab = next(x for x in sr['items'] if x['kind'] == 'habit')
        print('task reminder buttons:', [a[1] for a in task.get('acts', [])], '| ref', task.get('ref'))
        print('habit reminder buttons:', [a[1] for a in hab.get('acts', [])], '| ref', hab.get('ref'))
        print('still-to-do list sent:', len(sr.get('open', [])), [k for k in sr.get('open', []) if 'hz1' in k][:1])
        tid = task['ref']['id']
        await page.evaluate(f"window.__events.push({{type: 'rdone', id: 'x', at: Date.now(), k: 'task', ref: '{tid}', d: '{task['ref']['d']}'}}, {{type: 'rdone', id: 'y', at: Date.now(), k: 'habit', ref: 'hz1', d: '2026-12-09'}})")
        await page.evaluate("dingusEvents()"); await page.wait_for_timeout(600)
        print('Done from the notification -> task done:', await page.evaluate(f"!!__vasekT.S.tasks.get('{tid}').done"), '| habit ticked:', await page.evaluate("!!(__vasekT.S.habits.get('hz1').doneDates || {})['2026-12-09']"), '| events cleared:', await page.evaluate("window.__events.length"))
        await page.evaluate("dingusEvents()"); await page.wait_for_timeout(300)
        print('a second pass does not undo it:', await page.evaluate(f"!!__vasekT.S.tasks.get('{tid}').done"))
        # Russian labels
        await page.evaluate("setLang('ru')"); await page.evaluate("RMS = ''; remindSync()"); await page.clock.run_for(2000); await page.wait_for_timeout(100)
        sr = [c for c in await page.evaluate('window.__calls') if c[1] == 'setReminders'][-1][2]
        print('Russian buttons:', next((x['acts'] for x in sr['items'] if x.get('acts')), None))
        print('errors:', errors[:4] or 'none')
asyncio.run(main())
