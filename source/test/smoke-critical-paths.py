"""The paths that must never break, start to finish by real taps, on a phone and a laptop: about half a minute. Run it before merging anything big.

  cd source && python3 build.py && python3 test/smoke-critical-paths.py [tasks|sleep|gym|money|drafts|russian|clocks]     no word runs all
  another copy, such as a draft's branch, without changing it:
    git worktree add --detach /tmp/other origin/BRANCH && (cd /tmp/other/source && python3 build.py)
    python3 test/smoke-critical-paths.py --source /tmp/other/source

It needs nothing from the look: buttons are found by what they do (data-act), and results are read from what was saved."""
import asyncio, datetime, json, pathlib, sys
from zoneinfo import ZoneInfo
import kit, letters
from kit import *
ARGS = sys.argv[1:]
if '--source' in ARGS: i = ARGS.index('--source'); kit.ROOT = pathlib.Path(ARGS[i + 1]).resolve(); del ARGS[i:i + 2]
open_plain = peek('smoke'); FONTS = letters.script()
async def open_app(*a, **k): p = await open_plain(*a, extra=FONTS, **k); await p.evaluate('document.fonts.ready.then(() => 1)'); await p.wait_for_timeout(150); return p
P, MO = U + '/planner', U + '/money'; NOW = datetime.datetime(2026, 12, 23, 21, 30); LON = ZoneInfo('Europe/London')
def lms(d, t): return int(datetime.datetime.fromisoformat(f'{d}T{t}').replace(tzinfo=LON).timestamp() * 1000)
async def until(p, js, n=80):  # encryption and file reading take real time, not the test clock's
    for _ in range(n):
        if await p.evaluate(js): return True
        await p.clock.run_for(120); await p.wait_for_timeout(50)
    return False
async def press(p, sel): await p.locator(sel).first.click(); await tick(p)
async def tasks(p): return {v['title']: v for k, v in (await data(p)).items() if k.startswith(P + '/tasks/')}
async def looks(p, name): await settle(p); await layout(p, name)

async def log_night(p): await press(p, '#main [data-act=ck-new]' if await p.locator('#main [data-act=ck-new]').count() else '#main [data-act=ck-open]')  # “Log a night”, or “Log last night” when there are none yet

async def flow_tasks(b, size, say):
    p = await open_app(b, size, {P: planner()}, NOW, native=size == PHONE)
    if not await p.is_visible('#qain'): await p.evaluate("__vasekT.add()"); await tick(p)
    await p.fill('#qain', 'Return the library book tomorrow 14:00 for 30 min'); await p.press('#qain', 'Enter'); await tick(p, 900); t = (await tasks(p)).get('Return the library book', {})
    ok(say('typed: a task with its day, time and length'), (t.get('date'), t.get('start'), t.get('duration')) == ('2026-12-24', '14:00', 30), t)
    await p.evaluate("closeSheet()"); await tick(p, 600); await p.evaluate("(S.dayList = true, go('day', '2026-12-24'))"); await tick(p); await p.get_by_text('Return the library book').first.click(); await tick(p)
    ok(say('a tap opens it, filled in'), await p.input_value('#f-title') == 'Return the library book'); await p.fill('#f-title', 'Return both library books'); await p.fill('#f-start', '15:30') if await p.locator('#f-start').count() else None; await looks(p, say('the task form')); await press(p, '[data-act=f-save]'); T = await tasks(p)
    ok(say('edited, and still one task'), list(T) == ['Return both library books'] and T['Return both library books']['duration'] == 30, T); await tick(p, 900)
    await press(p, '#main [data-act=tick]'); await tick(p, 900); ok(say('ticked off'), (await tasks(p))['Return both library books']['done'] is True); await looks(p, say('the day')); await p.context.close()

async def flow_sleep(b, size, say):
    N = {f'2026-12-{d:02d}': {'bed': ms(2026, 12, d - 1, 23, 30), 'wake': ms(2026, 12, d, 7, 30), 'q': 3, 'chk': True, 'lat': 10, 'awn': 0} for d in range(16, 23)}
    seed = {P: planner(trips={'prep': 45, 'm': {'c:u': 25}}), U + '/sleep': {'schema': 1, 'alarms': {'a1': {'t': '08:30', 'on': True, 'days': [1, 2, 3, 4, 5], 'label': 'Up', 'chk': 0}}, 'nights': N}, U + '/ext': {'cals': {'u': {'n': 'Uni', 'on': True, 'at': 1, 'u': ''}}, 'ev': {'u': [[ms(2026, 12, 24, 9), ms(2026, 12, 24, 10), 'Lecture', 'Hall 1', 0]]}}}
    p = await open_app(b, size, seed, NOW, native=size == PHONE); await p.evaluate("lifeGo('sleep')"); await tick(p, 900); await looks(p, say('Sleep')); await log_night(p)
    await p.fill('#ck-bed', '23:45'); await p.fill('#ck-wake', '07:15'); await press(p, '[data-act=ck-q][data-v="4"]'); await press(p, '[data-act=ck-save]'); n = (await data(p))[U + '/sleep']['nights'].get('2026-12-23') or {}
    ok(say('last night is saved'), (n.get('bed'), n.get('wake'), n.get('q'), n.get('chk')) == (ms(2026, 12, 22, 23, 45), ms(2026, 12, 23, 7, 15), 4, True), n); got = (await data(p))[U + '/sleep']['nights']; ok(say('the other nights are untouched'), all(got[k] == v for k, v in N.items()))
    t = await p.inner_text('.evc'); ok(say('the evening check knows tomorrow'), 'Lecture' in t and 'Leave by 08:35' in t and 'Alarm at 07:50 instead of 08:30' in t, t); await press(p, '[data-act=ev-al]'); A = await p.evaluate("alarmList().filter(a => a.on).map(a => [a.t, a.skip || ''])")
    ok(say('one tap: up at 07:50, just tomorrow'), A == [['07:50', ''], ['08:30', '2026-12-24']], A); ok(say('and that’s what rings next'), await p.evaluate("nextAlarm().at") == ms(2026, 12, 24, 7, 50)); await p.context.close()

async def flow_gym(b, size, say):
    seed = {P: planner(), U + '/gym': {'plans': {'p1': {'n': 'Push', 'at': 1, 'ex': [{'x': 'bench', 'sets': 3, 'rest': 120}, {'x': 'ohp', 'sets': 2, 'rest': 120}]}}, 'custom': {}, 'live': None}}
    p = await open_app(b, size, seed, NOW, native=size == PHONE); await p.evaluate("lifeGo('gym')"); await tick(p); await press(p, '#main [data-act=g-start][data-pid=p1]'); L = "S.glive.ex.map(e => [e.x, e.sets.length, e.sets.filter(z => z.ok).length])"
    await p.fill('#gw-0-0', '60'); await p.fill('#gr-0-0', '8'); await press(p, '#main [data-act=g-set]'); ok(say('a set is ticked'), await p.evaluate(L) == [['bench', 3, 1], ['ohp', 2, 0]], await p.evaluate(L)); await looks(p, say('a workout'))
    await press(p, '[data-act=swap][data-i="0"]'); await looks(p, say('the swap list')); x = await p.locator('[data-act=swap-to]').first.get_attribute('data-v'); await press(p, '[data-act=swap-to]'); ok(say('swapped: the ticked set stays, the rest move'), await p.evaluate(L) == [['bench', 1, 1], [x, 2, 0], ['ohp', 2, 0]], await p.evaluate(L))
    await press(p, '[data-act=g-finish]')
    if await p.locator('#sheet [data-act=gd-save]').count(): await press(p, '#sheet [data-act=gd-save]')
    await tick(p, 900); W = list((await data(p)).get(U + '/gym/months/2026-12', {}).get('w', {}).values()); ok(say('the workout is in the history'), len(W) == 1 and W[0]['ex'][0]['x'] == 'bench' and (W[0]['ex'][0]['sets'][0]['w'], W[0]['ex'][0]['sets'][0]['r']) == (60, 8), W); ok(say('and nothing is left running'), not (await data(p))[U + '/gym'].get('live')); await p.context.close()

FILE = "window.__saved ? window.__saved.data : ((window.__calls || []).filter(c => c[1] === 'saveFile').map(c => c[2].text).pop() || '')"
VIEW = "JSON.stringify([S.money, S.mtx], (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => x != null).sort()) : v)"; OPEN = "vlOn() && !!S.money && S.mtxLoaded && S.sheet !== 'mlock'"
def account(): return {P: planner(lang='en', remDay='08:30'), P + '/tasks/t1': task('Essay “draft” & notes', '2026-12-24', start='10:00', duration=60, subtasks=[{'id': 's1', 'text': 'План', 'done': True}]), P + '/habits/h1': {'name': 'Vitamins', 'order': 1, 'doneDates': {'2026-12-20': True}},
    U + '/me': {'cd': {'c1': {'n': 'Holiday', 'd': '2027-01-10', 'at': 3}}}, U + '/sleep': {'alarms': {}, 'nights': {'2026-12-22': {'bed': ms(2026, 12, 21, 23, 30), 'wake': ms(2026, 12, 22, 7, 30), 'q': 4, 'chk': True}}}, U + '/gym/months/2026-12': {'w': {'w1': {'n': 'Upper', 's': ms(2026, 12, 20, 17), 'e': ms(2026, 12, 20, 18), 'ex': [{'x': 'bench', 'sets': [{'w': 60, 'r': 5}]}], 'v': 300, 'pr': 1}}},
    MO: {'bal': {'p': 7654321, 'd': '2026-12-22', 'at': 1}, 'pay': {'d': '2027-01-15', 'p': 3456789}, 'subs': {'s1': {'n': 'Zorbo', 'p': 131711, 'cyc': 'm', 'day': 28, 'next': '2026-12-28', 'at': 1}}, 'goals': {'g1': {'n': 'Laptop', 't': 90000, 'saved': 12500, 'at': 2}}}, MO + '/months/2026-12': {'tx': {'x1': {'k': 'out', 'p': 252525, 'c': 'eat', 'n': 'Greggs', 'd': '2026-12-14', 'at': 1}}}}
async def flow_money(b, size, say):
    W = account(); p = await open_app(b, size, W, NOW, native=size == PHONE); same = await p.evaluate(VIEW); await p.evaluate("lifeGo('money')"); await tick(p); await looks(p, say('Money'))
    await press(p, '.lkc [data-act=lk-open]'); await press(p, '[data-act=lk-make]'); await until(p, "!!document.querySelector('.lkcode')"); code = ''.join((await p.inner_text('.lkcode')).split()); await p.click('[data-act=lk-saved]'); await until(p, "!!document.querySelector('[data-act=lk-type]')")
    await press(p, '[data-act=lk-type][data-v=one]'); await p.fill('#lk-in', code); await p.click('[data-act=lk-go]'); ok(say('Money is encrypted and still opens here'), await until(p, OPEN) and await p.evaluate(VIEW) == same, await p.evaluate(VIEW))
    kept_ = {k: v for k, v in (await data(p)).items() if k.startswith(MO)}; ok(say('nothing readable is saved'), not any(x in json.dumps(kept_) for x in ('7654321', '131711', '252525', 'Zorbo', 'Greggs', 'Laptop')), kept_)
    await p.evaluate("(closeSheet(), window.__saved = null, window.__calls = [], openSheet('settings'))"); await tick(p); await p.click('[data-act=export]'); await until(p, f'!!({FILE})'); f = await p.evaluate(FILE); ok(say('the backup file has every document'), {U + '/' + k for k in json.loads(f or '{"docs":{}}')['docs']} == set(W), f[:200]); await p.context.close()
    e = await open_app(b, size, {P: planner()}, NOW, native=size == PHONE); await e.evaluate("t => readBackup(t)", f); await tick(e); await looks(e, say('the import page')); await e.click('[data-act=imp-go]')
    ok(say('brought into an empty account, Money stays shut'), await until(e, "S.tasks.size === 1 && vlMiss()")); [await tick(e, 500) for _ in range(6)]; got = await data(e); no = lambda x: {i: v for i, v in (x or {}).items() if i != 'updatedAt'}; diff = [k for k in W if not k.startswith(MO) and k != P and no(got.get(k)) != no(W[k])]; ok(say('everything else is back exactly'), not diff, [(k, W[k], got.get(k)) for k in diff][:2]); ok(say('settings too'), got[P]['settings'].get('remDay') == '08:30')
    await e.evaluate("closeSheet(), lifeGo('money')"); await tick(e, 600); await press(e, '.mlk [data-act=lk-type]'); await e.fill('#lk-in', 'AAAABBBBCCCCDDDD'); await e.click('[data-act=lk-go]'); await until(e, "!!document.querySelector('.lk-bad, .err, #sheet .bad')", 25); ok(say('a wrong code doesn’t open it'), await e.evaluate('vlMiss()'))
    await e.fill('#lk-in', code); await e.click('[data-act=lk-go]'); ok(say('the right one opens every penny'), await until(e, OPEN) and await e.evaluate(VIEW) == same, await e.evaluate(VIEW)); await e.context.close()

async def flow_drafts(b, size, say):
    p = await open_app(b, size, {P: planner()}, NOW, native=size == PHONE); await p.evaluate("openSheet('drafts')"); await tick(p); await p.fill('#dr-in', 'Seminar moved to 03/02/2027 at 11:00\nYour verification code is 482913'); await press(p, '[data-act=dr-read]')
    if not await p.locator('.drc').count(): await p.fill('#dr-in', 'Seminar moved to 03/02/2027 at 11:00'); await press(p, '[data-act=dr-read]')
    ok(say('pasted text waits, the calendar is untouched'), await p.locator('.drc').count() == 1 and not await tasks(p)); ok(say('a code is never kept'), '482913' not in json.dumps(await data(p))); await looks(p, say('the inbox'))
    await press(p, '.drc [data-act=dr-yes]'); T = list((await tasks(p)).values()); ok(say('Add puts it in, British date'), len(T) == 1 and (T[0]['date'], T[0]['start'], T[0].get('kind')) == ('2027-02-03', '11:00', 'event'), T); ok(say('and out of the inbox'), not [k for k in await data(p) if '/inbox/items/' in k]); await p.context.close()

ENGLISH = """[...document.querySelectorAll('#main *')].filter(e => e.offsetParent && !e.closest('[translate=no],.num,svg') && [...e.childNodes].some(n => n.nodeType === 3 && /[a-z]{3,}/i.test(n.nodeValue) && !/[а-яё]/i.test(n.nodeValue) && !/^\\W*(Dingus|Open-Meteo\\.com|Weather data by|CC BY 4\\.0)/.test(n.nodeValue))).map(e => e.textContent.trim().slice(0, 60))"""  # words with no Russian at all; names like Netflix inside a Russian sentence are fine
async def flow_russian(b, size, say):
    p = await open_app(b, size, {P: planner(), P + '/tasks/a': task('Эссе', '2026-12-23')}, NOW, native=size == PHONE); await p.evaluate("openSheet('settings')"); await tick(p); await press(p, '[data-act=lang][data-v=ru]'); await tick(p, 900); ok(say('saved'), (await data(p))[P]['settings']['lang'] == 'ru')
    await p.evaluate("closeSheet()"); await tick(p, 600)
    for name, js in (('Home', "tabGo('home')"), ('Sleep', "lifeGo('sleep')"), ('Money', "lifeGo('money')")): await p.evaluate(js); await tick(p, 900); t = await p.evaluate(ENGLISH); ok(say(name + ' is in Russian'), not t, t); await looks(p, say(name + ', Russian'))
    await p.evaluate("openSheet('settings')"); await tick(p); await p.locator('[data-act=lang][data-v=en]').click(); await p.wait_for_timeout(900); await p.clock.run_for(4600); await p.wait_for_timeout(500); t = await p.inner_text('body'); ok(say('and back to English'), 'Главная' not in t and 'Настройки' not in t and ('Home' in t or 'Calendar' in t), t[:200]); await p.context.close()

async def flow_clocks(b, size, say):
    for d, eve, hours, left in (('2027-03-28', '2027-03-27', 7, 8.5), ('2027-10-31', '2027-10-30', 9, 10.5)):
        seed = {P: planner(), P + '/tasks/r': task('Daily', '2027-01-01', start='09:00', duration=30, repeat={'type': 'daily'}), U + '/sleep': {'schema': 1, 'alarms': {'a': {'t': '07:30', 'days': [1, 2, 3, 4, 5, 6, 7], 'on': True, 'label': '', 'at': 1}}, 'nights': {}}}; D = f'{d[8:]}/{d[5:7]}'
        p = await open_app(b, size, seed, datetime.datetime.fromisoformat(eve + 'T22:00').replace(tzinfo=LON), native=size == PHONE); a = await p.evaluate("nextAlarm().at"); ok(say(f'{D}: the 07:30 alarm rings at 07:30, {left} hours later'), a == lms(d, '07:30') and a - lms(eve, '22:00') == left * 36e5, a); await p.context.close()
        p = await open_app(b, size, seed, datetime.datetime.fromisoformat(d + 'T10:00').replace(tzinfo=LON), native=size == PHONE); await p.evaluate("lifeGo('sleep')"); await tick(p, 900); await log_night(p)
        await p.fill('#ck-bed', '23:30'); await p.fill('#ck-wake', '07:30'); await press(p, '[data-act=ck-q][data-v="3"]'); await press(p, '[data-act=ck-save]'); n = ((await data(p))[U + '/sleep']['nights'] or {}).get(d) or {}; ok(say(f'{D}: 23:30 to 07:30 is saved as {hours} hours'), n and n['wake'] - n['bed'] == hours * 36e5, n)
        await p.evaluate("d => (S.dayList = true, go('day', d))", d); await tick(p); await press(p, '#main [data-act=tick]'); await tick(p, 600); ok(say(f'{D}: a tick lands on that Sunday only'), (await tasks(p))['Daily']['doneDates'] == {d: True}, (await tasks(p))['Daily']['doneDates']); await looks(p, say(f'{D}: the day')); await p.context.close()

FLOWS = {k[5:]: f for k, f in list(globals().items()) if k.startswith('flow_')}
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); gate = asyncio.Semaphore(4)
        async def go(name, size):
            tag = f"{name}, {'phone' if size == PHONE else 'laptop'}: "
            async with gate:
                try: await FLOWS[name](b, size, lambda s: tag + s)
                except Exception as e: ok(tag + 'got to the end', False, str(e).split('Call log')[0].strip())
        await asyncio.gather(*(go(n, z) for n in (ARGS or FLOWS) for z in (PHONE, LAPTOP))); await b.close()
    finish()
asyncio.run(main())
