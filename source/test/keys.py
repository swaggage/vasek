"""Dingus with a keyboard or a screen reader, and leaving a form by accident. On every pop-up: it has a name, every box and button in it has a
name, Tab stays inside, and closing goes back to where you were. A redraw keeps your place. Every form offers what you typed back.
On its own: python3 test/keys.py. The made-up account and the list of pop-ups come from worst.py."""
import asyncio, datetime, pathlib
import kit
from kit import *
W = {'__name__': 'worst', '__file__': str(pathlib.Path(__file__).with_name('worst.py'))}; exec(pathlib.Path(W['__file__']).read_text().rsplit('asyncio.run(main())', 1)[0], W); NOW = W['NOW']
MORE = {'form': 'openForm(null)', 'event': "openForm([...S.evs.values()][0] || { kind: 'event', date: todayStr() })", 'spend': "openSpend(null, 'out')", 'bill': 'openSub(null)', 'balance': 'openMoneySetup()', 'plan': 'openPlan(null)', 'pick': "openPick('plan')", 'goal': 'openGoal(Object.keys(M().goals || {})[0])', 'countdown': 'openCd(null)',
        'alarm': 'openAlarm(null)', 'search': "openSheet('search')", 'habits': "openSheet('habits')", 'routines': "openSheet('routines')", 'focusopts': "openSheet('focusopts')", 'checkin': 'openCheckin(todayStr())', 'brain': "openSheet('brain')", 'food': "foodAdd('l')", 'food goal': 'fgOpen()', 'swap': "(S.glive || gStart('p1'), S.swp = { i: 0, keep: true }, openSheet('swap'))", 'text': "(S.out = { name: 'a', data: 'b' }, openSheet('text'))", 'item': "lifeAct('sp-edit', document.querySelector('[data-act=sp-edit]'))"}
NAMES = """(() => { const sh = document.querySelector('#sheet'), out = [], txt = e => (e.textContent || '').trim();
  const name = e => (e.getAttribute('aria-label') || '').trim() || (e.getAttribute('aria-labelledby') || '').split(' ').map(i => { const x = document.getElementById(i); return x ? txt(x) : ''; }).join('') || [...(e.labels || [])].map(txt).join('') || (/^(BUTTON|A|SUMMARY)$/.test(e.tagName) ? txt(e) || e.title || [...e.querySelectorAll('img')].map(i => i.alt).join('') : '');
  if (!name(sh)) out.push('the pop-up itself'); for (const e of sh.querySelectorAll('button,a[href],input,select,textarea,summary,[role=slider]')) if (e.getClientRects().length && e.type !== 'hidden' && e.tabIndex >= 0 && !name(e)) out.push(e.tagName + '#' + e.id + '.' + e.className + ' ' + (e.placeholder || '') + ' ' + (e.dataset.act || ''));
  return out; })()"""
IN = "!!document.activeElement.closest('#sheet,#toast,#remind')"
async def sheets(b, size, ru):
    tag = f"{'phone' if size == PHONE else 'laptop'}, {'Russian' if ru else 'English'}"; page = await op(b, size, json.loads(json.dumps(W['DATA']['worst'])), NOW, native=size == PHONE, ru=ru); L = {**{k: v for k, v in W['SCREENS'].items() if k.startswith('sh_') and k != 'sh_swap'}, **MORE}; odd = []; n = 0
    for k, js in L.items():
        if k == 'item': await page.evaluate("(closeSheet(), lifeGo('shop'))"); await tick(page, 200)
        else: await page.evaluate("(S.sheet && closeSheet(), go('home'))"); await tick(page, 200)
        try: await page.evaluate(js)
        except Exception as e:
            if k in MORE: odd.append([k, 'could not open', str(e)[:120]])
            continue
        await tick(page, 300)
        if not await page.evaluate('S.sheet'): odd.append([k, 'not open']); continue
        n += 1; m = await page.evaluate(NAMES); m and odd.append([k, 'no name'] + m[:4])
        if not await page.evaluate(IN): odd.append([k, 'the keyboard is still on the page behind'])
        for key in ['Tab'] * 5 + ['Shift+Tab'] * 9:
            await page.keyboard.press(key)
            if not await page.evaluate(IN): odd.append([k, key + ' leaves it', await page.evaluate("document.activeElement.outerHTML.slice(0, 90)")]); break
    ok(f'{n} pop-ups: names, and the keyboard stays inside ({tag})', not odd, odd); [print('        ', *o) for o in odd]; await page.context.close()
ON = "(e => e && (e.id || e.dataset.act + ' ' + (e.dataset.v || e.dataset.id || '')))(document.activeElement)"
HID = "(e => { if (e.id === 'sheet' || !e.closest('#sheet,.lv')) return ''; const r = e.getBoundingClientRect(), x = r.left + r.width / 2; if (!r.width) return ''; const over = y => { const t = document.elementFromPoint(x, y); return t && !e.contains(t) && !t.contains(e) && t.closest('.sh-f,.glh,.grest,.sp-f') && !e.closest('.sh-f,.glh,.grest,.sp-f'); }; return over(r.top + 2) && over(r.bottom - 2) ? e.outerHTML.slice(0, 80) : ''; })(document.activeElement)"
async def hidden(b, size):
    tag = 'phone' if size == PHONE else 'laptop'; page = await op(b, size, json.loads(json.dumps(W['DATA']['worst'])), NOW)
    for n, js, first in (('the task form', 'openForm([...S.tasks.values()][0])', ''), ('a workout', "(closeSheet(), gStart('p1'), S.glive.re = Date.now() + 9e5, render())", "document.querySelector('.glh input').focus()")):
        await page.evaluate(js); await tick(page); first and await page.evaluate(first); odd = []
        for key in ['Tab'] * 45 + ['Shift+Tab'] * 45:
            await page.keyboard.press(key); h = await page.evaluate(HID); h and odd.append([key, h])
        ok(f'{n}: what you move to is never behind the buttons that stay put ({tag})', not odd, odd)
    await page.context.close()
async def place(b, size):
    tag = 'phone' if size == PHONE else 'laptop'; page = await op(b, size, {U + '/planner': planner(), **{U + f'/planner/tasks/{i}': task(f'Job {i}', '2026-12-23') for i in 'abc'}}, datetime.datetime(2026, 12, 23, 9, 30), start='day'); await page.evaluate("S.dayList = true, go('day', todayStr())"); await tick(page)
    await page.evaluate("document.querySelector('.row[data-id=b] button[data-act=edit]').focus()"); await page.keyboard.press('Enter'); await tick(page); ok(f'Enter opens the task ({tag})', await page.evaluate("S.sheet === 'form' && F.id") == 'b')
    await page.focus('#sheet [data-act=f-pr][data-v=high]'); await page.keyboard.press('Enter'); await tick(page); ok(f'picking a priority keeps your place ({tag})', await page.evaluate(ON) == 'f-pr high' and await page.evaluate('F.priority') == 'high', await page.evaluate(ON))
    await page.fill('#f-title', 'Job b, longer'); await page.evaluate("($('#f-title').setSelectionRange(3, 3), renderSheet())"); ok(f'a redraw keeps the place in a box ({tag})', await page.evaluate("[document.activeElement.id, document.activeElement.selectionStart, $('#f-title').value]") == ['f-title', 3, 'Job b, longer'])
    await page.focus('#sheet [data-act=f-save]'); await page.keyboard.press('Enter'); await tick(page, 900); ok(f'Save goes back to the task ({tag})', await page.evaluate("[S.sheet, document.activeElement.closest('.row') && document.activeElement.closest('.row').dataset.id]") == [None, 'b'], await page.evaluate(ON))
    await page.evaluate("document.querySelector('.row[data-id=b] [data-act=tick]').focus()"); await page.keyboard.press('Enter'); await tick(page, 900); r = await page.evaluate("[S.tasks.get('b').done, document.activeElement.closest('.row') && document.activeElement.closest('.row').dataset.id]"); ok(f'ticking keeps your place on the page ({tag})', r == [True, 'b'], r)
    await page.evaluate("openAdd('task')"); await tick(page); await page.fill('#qain', 'x'); await page.click('[data-act=newform]'); await tick(page); await page.evaluate('closeSheet()'); await tick(page); ok(f'closing never brings the phone’s keyboard up ({tag})', await page.evaluate("document.activeElement.id") != 'qain'); await page.context.close()
FORMS = [('spending', "openSpend(allTx()[0])", '#m-note', 'S.lsh.note'), ('new spending', "openSpend(null, 'out')", '#m-amt', 'S.lsh.amt'), ('bill', 'openSub(subList()[0])', '#sub-n', 'S.lsh.n'), ('balance', 'openMoneySetup()', '#ms-bal', 'S.lsh.bal'), ('workout', "openPlan(planList()[0])", '#pl-n', 'S.lplan.n'),
         ('savings goal', "openGoal('g')", '#gl-n', 'S.pgl.n'), ('countdown', "openCd('c')", '#cd-n', 'S.pcd.n'), ('alarm', 'openAlarm(alarmList()[0])', '#al-label', 'S.aed.label'), ('shopping item', "lifeAct('sp-edit', document.querySelector('[data-iid] [data-act=sp-edit], [data-iid][data-act=sp-edit]'))", '#it-n', 'S.lsh.n')]
SEED = {U + '/planner': planner(), U + '/money': {'bal': {'p': 50000, 'd': '2026-12-01', 'at': 1}, 'pay': None, 'subs': {'s': {'n': 'Film club', 'p': 1000, 'cyc': 'm', 'day': 28, 'next': '2026-12-28', 'c': 'subs', 'at': 1}}, 'goals': {'g': {'n': 'Trip', 'target': 50000, 'saved': 0, 'at': 1}}},
        U + '/money/months/2026-12': {'tx': {'x': {'k': 'out', 'p': 450, 'c': 'eat', 'n': 'Lunch', 'd': '2026-12-20', 'at': 1}}}, U + '/gym': {'plans': {'p': {'n': 'Push', 'ex': [{'x': 'bench', 'sets': 3, 'rest': 90}], 'at': 1}}, 'custom': {}}, U + '/me': {'days': {}, 'weeks': {}, 'cd': {'c': {'n': 'Holiday', 'd': '2027-02-20', 't': ''}}},
        U + '/sleep': {'alarms': {'a': {'t': '07:30', 'days': [1, 2], 'on': False, 'at': 1, 'label': 'Up'}}, 'nights': {}}, U + '/shop': {'items': {'i': {'n': 'Milk', 'q': 1, 'c': 'dairy', 'at': 1}}}}
SAID = "$('#toast').hidden ? '' : $('#toastMsg').textContent + ' | ' + $('#toastUndo').textContent"
async def back(b, size, ru):
    tag = f"{'phone' if size == PHONE else 'laptop'}, {'Russian' if ru else 'English'}"; page = await op(b, size, SEED, datetime.datetime(2026, 12, 23, 9, 30), native=size == PHONE, ru=ru); await page.evaluate("lifeGo('shop')"); await tick(page); odd = []
    for n, js, box, at in FORMS:
        await page.evaluate("$('#toast').hidden = true"); await page.evaluate(js); await tick(page); before = await page.evaluate(at); await page.evaluate('dingusBack()'); await tick(page)
        if await page.evaluate(SAID) or await page.evaluate('S.sheet'): odd.append([n, 'nothing changed, but it asked', await page.evaluate(SAID)])
        await page.evaluate(js); await tick(page); await page.fill(box, '77'); await page.keyboard.press('Escape'); await tick(page); s = await page.evaluate(SAID)
        if s != ('Закрыто без сохранения | Вернуться' if ru else 'Closed without saving | Go back'): odd.append([n, 'closed in silence', s]); continue
        await page.click('#toastUndo'); await tick(page); got = await page.evaluate(f"[$('{box}').value, {at}]")
        if got != ['77', '77']: odd.append([n, 'came back different', got])
        await page.evaluate("$('#toast').hidden = true; dingusBack()"); await tick(page)
        if not await page.evaluate(SAID): odd.append([n, 'the second time it is lost'])
    ok(f'{len(FORMS)} forms offer what you typed back, and say nothing when nothing changed ({tag})', not odd, odd); d = await data(page); ok(f'nothing was saved on the way ({tag})', d[U + '/money']['subs']['s']['n'] == 'Film club' and d[U + '/sleep']['alarms']['a']['label'] == 'Up' and d[U + '/shop']['items']['i']['n'] == 'Milk'); await page.context.close()
async def main():
    global op; op = kit.peek('keys')
    async def part(name, go):
        try: await go
        except Exception as e: ok(name + ' got to the end', False, str(e).split('Call log')[0])
    async with async_playwright() as p:
        b = await p.chromium.launch(); await asyncio.gather(*(part(f'sheets {s} {r}', sheets(b, s, r)) for s in (PHONE, LAPTOP) for r in (False, True)))
        await asyncio.gather(*(part(f'{f.__name__} {s}', f(b, s)) for s in (PHONE, LAPTOP) for f in (place, hidden)), *(part(f'back {s} {r}', back(b, s, r)) for s in (PHONE, LAPTOP) for r in (False, True))); await b.close()
    finish()
asyncio.run(main())
