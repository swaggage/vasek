"""Leaving without saving: Back, Escape, the cross and pulling down offer a half-written task back, and so does the add box. Also: a switched
alarm sends only the switch, and a due bill or payday is asked about first (the real thing, on two devices, is sync-lab/two_devices.py)."""
import asyncio, datetime, sys
import kit
from kit import *
NOW = datetime.datetime(2026, 12, 23, 9, 30); GO = '#toastUndo'
said = lambda p: p.evaluate("$('#toast').hidden ? '' : $('#toastMsg').textContent + ' | ' + $('#toastUndo').textContent")
async def leave(page, how):
    if how == 'back': await page.evaluate("dingusBack()")
    elif how == 'escape': await page.keyboard.press('Escape')
    else: await page.locator('#sheet [data-act=close]').first.click()
    await tick(page, 300)
async def forms(b, size, ru, look):
    n = f"{'phone' if size == PHONE else 'laptop'}, {'Russian' if ru else 'English'}, {look}"
    page = await op(b, size, {U + '/planner': planner(look=look), U + '/planner/tasks/a': task('Essay', '2026-12-23', subtasks=[{'id': 's', 'text': 'Read', 'done': False}])}, NOW, native=size == PHONE, ru=ru, fonts=True)
    for how in ('back', 'escape', 'cross'):
        await page.evaluate("$('#toast').hidden = true; openForm(null)"); await tick(page); await page.fill('#f-title', 'Half-written'); await page.fill('#f-notes', 'an idea'); await leave(page, how)
        ok(f'{how} closes the form and offers it back ({n})', await page.evaluate("S.sheet === null && S.tasks.size === 1") and await said(page) == ('Закрыто без сохранения | Вернуться' if ru else 'Closed without saving | Go back'), await said(page))
        if how == 'back': ok('the message fits (' + n + ')', await page.evaluate("[...$('#toast').children].concat($('#toast')).every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && e.scrollWidth <= e.clientWidth + 1; })")); await shot(page, f"keep_{size[0]}_{'ru' if ru else 'en'}_{look}")
        await page.click(GO); await tick(page); ok(f'Go back brings all of it back ({how}, {n})', await page.evaluate("[S.sheet, $('#f-title').value, $('#f-notes').value]") == ['form', 'Half-written', 'an idea'])
        await page.evaluate("closeSheet()"); await tick(page)
    await page.evaluate("openForm(S.tasks.get('a'))"); await tick(page); await leave(page, 'back'); ok('nothing changed: it just closes (' + n + ')', await page.evaluate("S.sheet === null") and not await said(page), await said(page))
    await page.evaluate("openForm(S.tasks.get('a'))"); await tick(page); await page.fill('#f-sub', 'half a step'); await leave(page, 'back'); await page.click(GO); await tick(page)
    ok('a half-typed step comes back too (' + n + ')', await page.evaluate("$('#f-sub').value") == 'half a step'); await page.fill('#f-title', 'Essay 2'); await page.locator('#sheet [data-act=f-save]').first.click(); await tick(page)
    ok('and it still saves the same task (' + n + ')', await page.evaluate("[...S.tasks.values()].map(t => t.title).join()") == 'Essay 2', await page.evaluate("[...S.tasks.values()].map(t => t.title).join()"))
    await page.evaluate("$('#toast').hidden = true; openAdd('task')"); await tick(page); await page.fill('#qain', 'call mum tomorrow 18:00'); await leave(page, 'back' if size == PHONE else 'escape')
    ok('the add box: cleared, and offered back (' + n + ')', await page.evaluate("$('#qain').value") == '' and bool(await said(page)), await said(page)); await page.click(GO); await tick(page)
    ok('the add box: back as it was (' + n + ')', await page.evaluate("[$('#qain').value, S.qa.start, !$('#pv').hidden, S.adding]") == ['call mum tomorrow 18:00', '18:00', True, True], await page.evaluate("[$('#qain').value, S.qa && S.qa.start, !$('#pv').hidden, S.adding]"))
    await page.press('#qain', 'Enter'); await tick(page); ok('the add box: it can be added after that (' + n + ')', await page.evaluate("S.tasks.size") == 2); await page.context.close()
async def alarm(b):
    page = await op(b, PHONE, {U + '/planner': planner(), U + '/sleep': {'alarms': {'a1': {'t': '07:30', 'days': [1, 2, 3], 'on': True, 'at': 1, 'label': 'Up'}}, 'nights': {}}}, NOW, native=True)
    await page.evaluate("lifeGo('sleep')"); await tick(page); await page.evaluate("window.sent = []; const m = SL.doc.merge; SL.doc.merge = p => { window.sent.push(clone(p)); return m(p); }; 0")
    for on in ('false', 'true'): await page.evaluate(f"sleepChange({{ target: {{ dataset: {{ alarm: 'a1' }}, checked: {on} }} }})"); await tick(page)
    ok('the switch sends only the switch', await page.evaluate("window.sent") == [{'alarms': {'a1': {'on': False}}}, {'alarms': {'a1': {'on': True}}}], await page.evaluate("window.sent"))
    a = (await data(page))[U + '/sleep']['alarms']['a1']; ok('and the alarm is whole', a == {'t': '07:30', 'days': [1, 2, 3], 'on': True, 'at': 1, 'label': 'Up'}, a)
    await tick(page, 1000); L = (await calls(page, 'setAlarms'))[-1]['alarms']; ok('the phone gets it on, at 07:30', [(x['h'], x['m'], x['on']) for x in L] == [(7, 30, True)], L)
    ok('it says when it rings', 'Alarm set for 07:30' in await said(page), await said(page))
    await page.evaluate("saveSleep({ alarms: { a1: null } }); sleepChange({ target: { dataset: { alarm: 'a1' }, checked: true } })"); ok('one that is gone isn’t brought back', not await page.evaluate("alarmList().length")); await page.context.close()
async def money(b):
    seed = {U + '/planner': planner(), U + '/money': {'bal': {'p': 50000, 'd': '2026-12-01', 'at': 1}, 'pay': {'d': '2026-12-22', 'p': 300000}, 'subs': {'s': {'n': 'Film club', 'p': 1000, 'cyc': 'm', 'day': 22, 'next': '2026-12-22', 'c': 'subs', 'at': 1}}}, U + '/money/months/2026-12': {'tx': {}}}
    page = await op(b, PHONE, seed, NOW); D = await data(page); ok('a due bill and a payday that came are written down', len(D[U + '/money/months/2026-12']['tx']) == 2 and D[U + '/money']['pay'] is None, D[U + '/money']); ok('the balance has both', await page.evaluate("balanceNow()") == 349000); await page.context.close()
    page = await op(b, PHONE, dict(seed, **{U + '/money': dict(seed[U + '/money'], pay=None, subs={})}), NOW); await page.evaluate("window.asked = 0; const f = store.db.atomic; store.db.atomic = g => { window.asked++; return f(g); }; 0")
    await page.evaluate("moneyCatchUp()"); ok('nothing due: the database isn’t asked', await page.evaluate("window.asked") == 0)
    await page.evaluate("store.db.atomic = async g => g({ get: async () => ({ pay: { d: '2027-01-14', p: 1 } }) }); S.money = Object.assign({}, S.money, { pay: { d: '2026-12-22', p: 5 } }); moneyCatchUp()"); await tick(page)
    ok('the database has something newer: nothing is written', (await data(page))[U + '/money']['pay'] is None and not (await data(page))[U + '/money/months/2026-12']['tx'], (await data(page))[U + '/money']); await page.context.close()
async def part(name, go):
    try: await go
    except Exception as e: ok(name + ' got to the end', False, str(e).split('Call log')[0])
async def main():
    global op; op = kit.peek('keep'); F = lambda *a: part(f'forms {a[1]} {a[2:]}', forms(*a))
    async with async_playwright() as p:
        b = await p.chromium.launch(); await asyncio.gather(part('alarm', alarm(b)), part('money', money(b)))
        await asyncio.gather(F(b, PHONE, False, 'savanna'), F(b, PHONE, True, 'savanna'), F(b, LAPTOP, False, 'savanna')); await asyncio.gather(F(b, LAPTOP, True, 'savanna'), F(b, PHONE, True, 'today'), F(b, LAPTOP, False, 'today')); await b.close()
    finish()
asyncio.run(main())
