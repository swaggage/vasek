"""Tasks, events and habits kept apart; reminders for everything with a date; the morning-after questions; the reminder check."""
import asyncio
from kit import *
NOW = datetime.datetime(2026, 12, 23, 14, 0)  # a Wednesday
async def typ(page, kind, text):
    if kind or not await page.is_visible('#qain'): await page.evaluate("__vasekT.add()"); await tick(page)
    if kind: await page.click(f'[data-act=qt][data-v={kind}]'); await tick(page, 100)
    await page.fill('#qain', text); await tick(page, 100)
    return (await page.inner_text('#pv')).replace('\n', ' | ') if await page.is_visible('#pv') else ''
async def enter(page): await page.press('#qain', 'Enter'); await tick(page)
async def docs(page, coll):
    d = await data(page); return [v for k, v in d.items() if k.startswith(U + '/planner/' + coll + '/')]
async def rems(page): await tick(page, 2500); c = await calls(page, 'setReminders'); return c[-1]['items'] if c else []
at = lambda x: datetime.datetime.fromtimestamp(x / 1000).strftime('%d/%m %H:%M')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        base = {U + '/planner': planner(), U + '/sleep': {'alarms': {}, 'nights': {}, 'cur': None}}
        print('Adding')
        page = await open_app(b, PHONE, base, NOW, native=True)
        pv = await typ(page, 'habit', 'Dentist fri 15:00')
        ok('a habit with a date asks', 'Is this just for Fri 25/12?' in pv and 'Save as task' in pv, pv)
        await shot(page, 'rem_ask'); await layout(page, 'habit question')
        await enter(page)
        ok('pressing Add asks again, saves nothing', await page.evaluate("__vasekT.S.sheet") == 'hask' and not await docs(page, 'habits') and not await docs(page, 'tasks'))
        await shot(page, 'rem_ask_sheet'); await layout(page, 'habit question sheet')
        await page.click('#sheet [data-act=hq-task]'); await tick(page)
        T = await docs(page, 'tasks'); ok('saved as a task on Friday at 15:00', len(T) == 1 and T[0]['date'] == '2026-12-25' and T[0]['start'] == '15:00' and T[0]['title'] == 'Dentist', T)
        ok('no habit was made', not await docs(page, 'habits'))
        pv = await typ(page, None, 'Essay due 28/12'); ok('the next thing is a task again', 'Due' in pv and 'habit' not in pv, pv); await enter(page)
        T = await docs(page, 'tasks'); ok('essay is a task with a deadline', any(t['deadline'] == '2026-12-28' for t in T), T)
        R = await rems(page); got = sorted((x['title'], at(x['at'])) for x in R if x['kind'] == 'task' and not x['id'].startswith('ms'))
        ok('the dentist reminds you at 14:50', ('Dentist', '25/12 14:50') in got, got)
        ok('the essay reminds you the day before and on the day', ('Essay', '27/12 09:00') in got and ('Essay', '28/12 09:00') in got, got)
        await typ(page, 'habit', 'Meditate 07:40'); pv = (await page.inner_text('#pv')); ok('a time alone is the reminder time', 'Every day, reminder at 07:40' in pv, pv); await enter(page)
        await typ(page, 'habit', 'gym mon wed fri 18:00'); await enter(page); await typ(page, 'habit', 'read sunday'); await enter(page); await page.click('#sheet [data-act=hq-habit]'); await tick(page)
        H = {h['name']: h for h in await docs(page, 'habits')}
        ok('habits saved with their days and times', H.get('Meditate', {}).get('rem') == ['07:40'] and H.get('Gym', {}).get('days') == [1, 3, 5] and H['Gym']['rem'] == ['18:00'] and H.get('Read', {}).get('days') == [7], H)
        ok('Sunday’s habit isn’t on today’s list', await page.evaluate("habitsOn('2026-12-23').map(x => x.name).sort().join()") == 'Gym,Meditate')
        ok('Habit doesn’t stay on', await page.evaluate("__vasekT.S.addCtx") is None)
        print('Untimed, evening, sleep hours')
        pv = await typ(page, 'task', 'Buy milk tomorrow'); ok('the add box says when it reminds you', 'Reminder tomorrow at 09:00' in pv, pv); await shot(page, 'rem_task'); await layout(page, 'task preview'); await enter(page)
        await typ(page, None, 'Post parcel today'); await enter(page)
        await typ(page, None, 'Taxi tomorrow 05:30'); await enter(page)
        ok('a 05:30 reminder asks first', await page.evaluate("__vasekT.S.sheet") == 'nqask'); await shot(page, 'rem_quiet'); await layout(page, 'sleep hours question')
        R = await rems(page); got = [(x['title'], at(x['at'])) for x in R]
        ok('before you answer, it still rings', ('Taxi', '24/12 05:20') in got, got)
        await page.click('#sheet [data-v=wake]'); await tick(page); R = await rems(page); got = [(x['title'], at(x['at'])) for x in R]
        ok('or it waits until you get up', ('Taxi', '24/12 07:30') in got, got)
        ok('milk at 09:00, the parcel at 18:00 as 09:00 had gone', ('Buy milk', '24/12 09:00') in got and ('Post parcel', '23/12 18:00') in got, got)
        print('Events')
        pv = await typ(page, 'event', 'Dinner with Sam fri 19:00 to 21:30'); ok('an event shows its start and end', '19:00–21:30' in pv, pv); await shot(page, 'rem_event'); await layout(page, 'event preview'); await enter(page)
        T = [t for t in await docs(page, 'tasks') if t.get('kind') == 'event']; ok('saved as an event', len(T) == 1 and T[0]['duration'] == 150, T)
        ok('an event is not in your tasks', await page.evaluate("[...__vasekT.S.tasks.values()].every(t => t.title !== 'Dinner with Sam') && ownEvs('2026-12-25').some(e => e.t === 'Dinner with Sam')"))
        R = await rems(page); e = [x for x in R if x['title'] == 'Dinner with Sam']; ok('it reminds you, with nothing to tick', len(e) == 1 and at(e[0]['at']) == '25/12 18:50' and 'acts' not in e[0], e)
        await page.evaluate("go('day', '2026-12-25')"); await tick(page); await shot(page, 'rem_day'); await layout(page, 'day with an event')
        await page.click('.blk.own'); await tick(page); ok('tapping it opens the event', 'Edit event' in await page.inner_text('#sheet')); await shot(page, 'rem_event_form'); await layout(page, 'event form')
        await page.evaluate("closeSheet()")
        print('Two weeks away, and a busy day')
        await page.evaluate("""['a','b','c','d','e'].forEach((x, i) => putTask(newTask({ title: 'Thing ' + x, date: '2026-12-29', priority: 'medium' }))); putTask(newTask({ title: 'Passport', date: '2027-01-20', priority: 'medium' })); putTask(newTask({ title: 'Exam fee', date: '2026-12-29', deadline: '2026-12-29', priority: 'medium' })); render()""")
        R = await rems(page); got = [(x['title'], at(x['at'])) for x in R]
        ok('something a month away has its reminder already', ('Passport', '20/01 09:00') in got, got)
        g = [x for x in R if x['id'].startswith('gd')]; ok('five untimed things come as one list', len(g) == 1 and g[0]['title'] == '5 things for today' and 'Thing c' in g[0]['text'], g)
        ok('a deadline still comes by itself', ('Exam fee', '29/12 09:00') in got)
        await page.evaluate("S0 = __vasekT.S; S0.settings.remDay = 'off'; render()") ; R = await rems(page); ok('switched off means off', not any(x['title'] == 'Buy milk' for x in R))
        await page.context.close()

        print('The morning after')
        seed = dict(base); seed.update({U + '/planner/tasks/a': task('Call the bank', '2026-12-22'), U + '/planner/tasks/b': task('Wash the car', '2026-12-22'), U + '/planner/tasks/c': task('Send the form', '2026-12-22'), U + '/planner/tasks/d': task('Bins out', '2026-12-23'),
            U + '/planner/tasks/ev': task('Old party', '2026-12-22', kind='event', start='20:00', duration=60)})
        page = await open_app(b, PHONE, seed, datetime.datetime(2026, 12, 23, 7, 0), native=True)
        R = await rems(page); tr = [x for x in R if x['id'].startswith('tr') and at(x['at']).startswith('23/12')]
        ok('the phone asks about each one after you get up', len(tr) == 3 and tr[0]['text'] == 'Did you finish this yesterday?' and [a[0] for a in tr[0]['acts']] == ['done', 'today', 'drop'] and at(tr[0]['at']) == '23/12 07:46', tr)
        m = next(x for x in R if x['id'] == 'ms2026-12-23'); ok('the morning summary counts them', '3 left over' in m['text'], m)
        await page.clock.run_for(65 * 60000); await page.evaluate("render()"); await tick(page)
        ok('Home asks the same', 'Did you finish these yesterday?' in await page.inner_text('.tri') and 'Old party' not in await page.inner_text('.tri')); await shot(page, 'rem_tri'); await layout(page, 'morning questions'); await small(page, '.tri-b button', 'the three answers')
        await page.click('.tri-i[data-id=a] [data-v=done]'); await tick(page); await page.click('.tri-i[data-id=b] [data-v=today]'); await tick(page); await page.click('.tri-i[data-id=c] [data-v=drop]'); await tick(page)
        d = await data(page); ok('finished, moved and dropped', d[U + '/planner/tasks/a']['done'] and d[U + '/planner/tasks/b']['date'] == '2026-12-23' and U + '/planner/tasks/c' not in d)
        await page.click('#toastUndo'); await tick(page); ok('Undo brings a dropped one back', U + '/planner/tasks/c' in await data(page))
        await page.evaluate("""window.__events = [{ type: 'ract', a: 'today', k: 'task', ref: 'c', d: '2026-12-23', at: Date.now(), id: 'x', snoozes: 0 }]; window.dingusEvents()"""); await tick(page, 800)
        ok('a button pressed on the notification does the same', (await data(page))[U + '/planner/tasks/c']['date'] == '2026-12-23')
        await page.context.close()

        print('Old habits that were really tasks')
        H = lambda name, **k: dict({'name': name, 'order': 1, 'doneDates': {}, 'createdAt': ms(2026, 12, 21, 12)}, **k)
        seed = dict(base); seed.update({U + '/planner/habits/h1': H('Dentist fri 15:00'), U + '/planner/habits/h2': H('Essay due 22/12', doneDates={'2026-12-22': True}), U + '/planner/habits/h3': H('Vitamins 08:00'), U + '/planner/habits/h4': H('Read 10 pages'), U + '/planner/habits/h5': H('Trip 3/1')})
        page = await open_app(b, PHONE, seed, NOW, native=True)
        ok('nothing changed by itself', len(await docs(page, 'habits')) == 5 and not await docs(page, 'tasks'))
        ok('Home points them out', '4 habits have a date or time in the name' in await page.inner_text('.hfix')); await shot(page, 'rem_hfix'); await layout(page, 'habits card')
        await page.click('[data-act=hfix-open]'); await tick(page); s = await page.inner_text('#sheet'); ok('it says what each becomes', 'Becomes a task: Dentist, Fri 25/12 15:00' in s and 'Stays a habit: Vitamins. Every day, reminder at 08:00' in s, s); await shot(page, 'rem_hfix_sheet'); await layout(page, 'habits to sort out')
        await page.evaluate("document.querySelector('[data-hfx=h5]').click()"); await tick(page); await page.click('[data-act=hfix-go]'); await tick(page); await page.wait_for_timeout(600); await tick(page)
        T = {t['title']: t for t in await docs(page, 'tasks')}; H2 = {h['name']: h for h in await docs(page, 'habits')}
        ok('the chosen ones became tasks', T.get('Dentist', {}).get('date') == '2026-12-25' and T.get('Essay', {}).get('done') and T['Essay']['deadline'] == '2026-12-22', T)
        ok('the rest stayed', set(H2) == {'Vitamins', 'Read 10 pages', 'Trip 3/1'} and H2['Vitamins']['rem'] == ['08:00'], H2)
        n = await page.evaluate("(async () => { const db = await cpDB(); const L = await cpReq(db, 'copy', 'readonly', s => s.getAll()); return L.map(x => x.why).join(); })()"); ok('a copy was saved first', n == 'before', n)
        ok('the card has gone', not await page.locator('.hfix').count())
        await page.click('#toastUndo'); await tick(page); ok('Undo puts all of it back', {h['name'] for h in await docs(page, 'habits')} == {'Dentist fri 15:00', 'Essay due 22/12', 'Vitamins 08:00', 'Read 10 pages', 'Trip 3/1'} and not await docs(page, 'tasks'))
        await page.context.close()

        print('Reminder check')
        for k, v, want in [('notifications', 'denied', 'Allow notifications'), ('reminders', False, 'Switch on “Task reminders”'), ('exact', False, 'Allow alarms and reminders'), ('battery', False, 'Let Dingus run in the background')]:
            page = await open_app(b, PHONE, base, NOW, native=True, perm=dict(PERM_OK, **{k: v})); t = await page.inner_text('.permc') if await page.locator('.permc').count() else ''
            ok('Home says it: ' + want, want in t and 'Fix it' in t, t)
            if k == 'notifications': await shot(page, 'rem_perm'); await layout(page, 'reminder check')
            await page.click('.permc .mrow'); await tick(page, 200); c = await page.evaluate("window.__calls.filter(c => /requestNotifications|openSettings/.test(c[1])).map(c => [c[1], c[2].what])"); ok('and the button goes there', len(c) == 1 and (k == 'notifications') == (c[0][0] == 'requestNotifications'), c)
            await page.context.close()
        page = await open_app(b, PHONE, base, NOW, native=True); ok('nothing to say when all is well', not await page.locator('.permc').count())
        await page.evaluate("openSheet('settings')"); await tick(page); await page.locator('[data-act=rem-test]').scroll_into_view_if_needed(); await shot(page, 'rem_settings'); await layout(page, 'settings')
        await page.click('[data-act=rem-test]'); R = await rems(page); t = [x for x in R if x['title'] == 'It works']; ok('a test reminder is on its way', len(t) == 1 and 0 < t[0]['at'] - ms(2026, 12, 23, 14, 0) < 60000, t)
        await page.context.close()

        print('Laptop, and Russian')
        seed = dict(base); seed.update({U + '/planner/tasks/a': task('Call the bank', '2026-12-22'), U + '/planner/habits/h1': {'name': 'Dentist fri 15:00', 'order': 1, 'doneDates': {}, 'createdAt': ms(2026, 12, 21)}, U + '/planner/habits/h2': {'name': 'Gym', 'order': 2, 'days': [1, 3, 5], 'doneDates': {'2026-12-21': True, '2026-12-18': True}, 'createdAt': ms(2026, 12, 1)}, U + '/planner/tasks/ev': task('Party', '2026-12-23', kind='event', start='20:00', duration=60)})
        page = await open_app(b, LAPTOP, seed, NOW); await shot(page, 'rem_laptop'); await layout(page, 'laptop Home')
        ok('a streak skips the days a habit isn’t due', await page.evaluate("streaks(__vasekT.S.habits.get('h2'), '2026-12-23').cur") == 2)
        await page.evaluate("openSheet('habits')"); await tick(page); await shot(page, 'rem_laptop_habits'); await layout(page, 'laptop habits'); await page.evaluate("closeSheet()")
        await page.evaluate("go('day', '2026-12-23')"); await tick(page); await shot(page, 'rem_laptop_day'); await layout(page, 'laptop day')
        await page.context.close()
        for size, nm in [(PHONE, 'phone'), (LAPTOP, 'laptop')]:
            page = await open_app(b, size, seed, NOW, native=size == PHONE, perm=dict(PERM_OK, notifications='denied', battery=False), ru=True)
            await russian(page, '.permc,.hfix,.tri', nm + ' Home'); await shot(page, 'rem_ru_' + nm); await layout(page, 'Russian ' + nm)
            pv = await typ(page, 'habit', 'стоматолог в пятницу в 15:00'); ok('asks in Russian', 'Это только на Пт 25/12?' in pv and 'Сохранить как задачу' in pv, pv); await layout(page, 'Russian question ' + nm)
            await enter(page); await russian(page, '#sheet', nm + ' question'); await page.click('#sheet [data-act=hq-task]'); await tick(page)
            await typ(page, 'event', 'ужин в субботу в 19:00'); await russian(page, '#pv', nm + ' event'); await layout(page, 'Russian event ' + nm); await page.press('#qain', 'Escape'); await tick(page)
            for sh in ['hfix', 'settings', 'habits']: await page.evaluate(f"openSheet('{sh}')"); await tick(page); await russian(page, '#sheet', nm + ' ' + sh); await layout(page, f'Russian {sh} {nm}')
            await page.evaluate("closeSheet(); openForm(__vasekT.S.evs.get('ev'))"); await tick(page); await russian(page, '#sheet', nm + ' event form'); await layout(page, 'Russian event form ' + nm)
            await page.context.close()
        await b.close()
    finish()
asyncio.run(main())
