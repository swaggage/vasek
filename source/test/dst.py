"""The clocks going forward and back (28/03/2027 and 31/10/2027, Europe/London): alarms, repeating tasks and their reminders, lectures
from a calendar link, bills, nights, and the exam runway. A day is 23 or 25 hours long then, so nothing may count in blocks of 24.
Usage: python3 test/dst.py"""
import asyncio, datetime
from zoneinfo import ZoneInfo
from kit import *
open_app = peek('dst'); P = U + '/planner'; LON = ZoneInfo('Europe/London'); UTC = datetime.timezone.utc
def at(d, t='00:00', fold=0): return datetime.datetime.fromisoformat(d + 'T' + t).replace(tzinfo=LON, fold=fold)
def lms(d, t='00:00', fold=0): return int(at(d, t, fold).timestamp() * 1000)
def say(x): return x and datetime.datetime.fromtimestamp(x / 1000, LON).strftime('%d/%m %H:%M %Z')
SPRING, AUTUMN = '2027-03-28', '2027-10-31'
def alarm(t, days=(), **k): return dict({'t': t, 'days': list(days), 'on': True, 'label': '', 'at': 1}, **k)
def ext(*ev): return {U + '/ext': {'cals': {'u': {'n': 'Uni', 'on': True, 'at': 1, 'u': ''}}, 'ev': {'u': [list(e) for e in ev]}}}
async def rings(p, a, now): return await p.evaluate("([a, n]) => nextRing(a, n)", [a, now])
async def rings_are(p, name, a, now, *want):  # each ring in turn, asked again at the moment the last one rang
    got = []
    for _ in want: now = await rings(p, a, now); got.append(now)
    ok(name, got == list(want), f'{[say(x) for x in got]}, wanted {[say(x) for x in want]}')

async def alarms(b):
    print('Alarms'); p = await open_app(b, PHONE, {P: planner()}, at('2027-03-27', '22:00'), native=True); every = list(range(1, 8)); sat = lms('2027-03-27', '22:00')
    await rings_are(p, 'spring: 07:30 stays 07:30, the night is an hour shorter', alarm('07:30', every), sat, lms(SPRING, '07:30'), lms('2027-03-29', '07:30')); ok('which is 8½ hours away, not 9½', lms(SPRING, '07:30') - sat == 8.5 * 36e5)
    ok('and the alarm says so', await p.evaluate("a => untilText(nextRing(a))", alarm('07:30', every)) == 'in 8h 30m')
    await rings_are(p, 'spring: 01:30 doesn’t exist that night, so it rings at 02:30 and is back at 01:30 the next', alarm('01:30', every), sat, lms(SPRING, '02:30'), lms('2027-03-29', '01:30'))
    await rings_are(p, 'spring: a weekday alarm goes over the weekend', alarm('07:30', [1, 2, 3, 4, 5]), sat, lms('2027-03-29', '07:30'), lms('2027-03-30', '07:30'))
    await rings_are(p, 'spring: a skipped Sunday stays skipped', alarm('07:30', every, skip=SPRING), sat, lms('2027-03-29', '07:30')); await rings_are(p, 'spring: a one-off at 00:15 is still tonight', alarm('00:15'), sat, lms(SPRING, '00:15'))
    oct_ = lms('2027-10-30', '22:00'); await rings_are(p, 'autumn: 07:30 stays 07:30, the night is an hour longer', alarm('07:30', every), oct_, lms(AUTUMN, '07:30'), lms('2027-11-01', '07:30')); ok('which is 10½ hours away', lms(AUTUMN, '07:30') - oct_ == 10.5 * 36e5)
    await rings_are(p, 'autumn: 01:30 comes twice and rings once', alarm('01:30', every), oct_, lms(AUTUMN, '01:30'), lms('2027-11-01', '01:30')); await rings_are(p, 'autumn: a Sunday-only alarm waits a whole week, not 7 × 24 hours', alarm('09:00', [7]), lms(AUTUMN, '09:00'), lms('2027-11-07', '09:00'))
    print('Evening check, the night before')
    for d, eve, h in ((SPRING, '2027-03-27', 7), (AUTUMN, '2027-10-30', 9)):
        p = await open_app(b, PHONE, {P: planner(trips={'prep': 45, 'm': {'p:hall': 30}}), **ext([lms(d, '10:00'), lms(d, '12:00'), 'Mock exam', 'Hall', 0]), U + '/sleep': {'alarms': {'a': alarm('09:30', every)}, 'nights': {}}}, at(eve, '20:00'), native=True)
        x = await p.evaluate("(() => { const x = evPlan(); return [x.d, x.f && x.f.s, x.leave, x.up, x.set]; })()"); ok(f'{d}: a 10:00 exam is at 10:00, leave 09:30, up 08:45', x == [d, 600, 570, 525, 525], x)
        await p.evaluate("lifeGo('sleep')"); await tick(p); (await p.locator('[data-act=ev-al]').count()) and await p.click('[data-act=ev-al]'); await tick(p); nx = await p.evaluate("nextAlarm().at"); ok(f'{d}: and that’s when it rings', nx == lms(d, '08:45'), say(nx))
        n = await p.evaluate("([b, w]) => nightCalc({ bed: b, wake: w }).tst", [lms(eve, '23:30'), lms(d, '07:30')]); ok(f'{d}: 23:30 to 07:30 is {h} hours asleep', n == h * 60, n); await p.context.close()

    print('Leaving before midnight'); p = await open_app(b, PHONE, {P: planner(trips={'prep': 45, 'm': {'p:airport': 240}}), **ext([lms('2027-01-15', '03:30'), lms('2027-01-15', '05:00'), 'Flight', 'Airport', 0])}, at('2027-01-14', '20:00'), native=True)
    await p.evaluate("lifeGo('sleep')"); await tick(p); t = await p.inner_text('.evc'); ok('a 03:30 flight four hours away: leave by 23:30', 'Leave by 23:30' in t, t); await p.click('[data-act=ev-lv]'); await tick(p); r = await p.evaluate("leaveRems(Date.now()).map(r => r.at)"); ok('and the reminder comes at 23:20 the evening before', r == [lms('2027-01-14', '23:20')], [say(x) for x in r]); await p.context.close()

async def repeats(b):
    print('Repeating tasks and their reminders')
    for d, eve, off in ((SPRING, '2027-03-27', (0, 1)), (AUTUMN, '2027-10-30', (1, 0))):
        T = {P + '/tasks/d': task('Daily', '2027-01-01', start='09:00', duration=30, repeat={'type': 'daily'}), P + '/tasks/w': task('Weekly', '2027-01-03', start='10:00', duration=30, repeat={'type': 'weekly'}), P + '/tasks/k': task('Mon and Sun', '2027-01-01', start='18:00', repeat={'type': 'weekdays', 'days': [1, 7]}),
             P + '/tasks/m': task('Monthly', '2027-01-31', repeat={'type': 'monthly', 'day': 31}), P + '/tasks/e': task('Early', d, start='07:45')}
        p = await open_app(b, PHONE, {P: planner(), **T}, at(eve, '06:00'), native=True); near = [str(datetime.date.fromisoformat(d) + datetime.timedelta(i)) for i in range(-1, 4)]
        got = await p.evaluate("L => L.map(d => ['d', 'w', 'k', 'm'].map(k => +V.occursOn(S.tasks.get(k), d)).join(''))", near); D = [datetime.date.fromisoformat(x) for x in near]; want = [f"1{+(x.weekday() == 6)}{+(x.weekday() in (0, 6))}{+(x.day == 31)}" for x in D]; ok(f'{d}: each lands on its own days', got == want, (got, want))
        R = await p.evaluate("taskRems().filter(r => /^t[de]/.test(r.id)).map(r => [r.id, r.at])"); w = sorted([['td' + x, lms(x, '08:50')] for x in near] + [['te' + d, lms(d, '07:35')]]); ok(f'{d}: reminders come 10 minutes before by the clock on the wall', [r for r in sorted(R) if r[0] in {x[0] for x in w}] == w, [(a, say(t)) for a, t in R])
        s = await p.evaluate("d => [V.addDays(d, 1), V.addDays(d, -1), dayDiff(V.addDays(d, -7), V.addDays(d, 7)), V.mondayOf(d)]", d); x = datetime.date.fromisoformat(d); ok(f'{d}: days are counted as days', s == [str(x + datetime.timedelta(1)), str(x - datetime.timedelta(1)), 14, str(x - datetime.timedelta(6))], s)
        print(f'  {d}: lectures from a calendar link')
        first = {SPRING: '20270110', AUTUMN: '20271003'}[d]; ics = lambda s, e, rr='RRULE:FREQ=WEEKLY;COUNT=20', more='': f'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:1\r\nSUMMARY:Lecture\r\nDTSTART{s}\r\nDTEND{e}\r\n{rr}\r\n{more}END:VEVENT\r\nEND:VCALENDAR'
        wall = lambda L: [datetime.datetime.fromtimestamp(x[0] / 1000, LON).strftime('%d/%m %H:%M') for x in L]; span = [lms(near[0]) - 8 * 864 * 10**5, lms(near[0]) + 9 * 864 * 10**5]; sundays = [str(x + datetime.timedelta(i)) for i in (-7, 0, 7)]; want = [f'{y[8:]}/{y[5:7]} 10:00' for y in sundays]
        for name, z in (('London', ';TZID=Europe/London:'), ('Outlook’s name for it', ';TZID=GMT Standard Time:'), ('no time zone', ':')): L = await p.evaluate("([t, a, b]) => icsEvents(t, a, b)", [ics(f'{z}{first}T100000', f'{z}{first}T120000'), *span]); ok(f'{d}: weekly at 10:00 stays at 10:00 ({name})', wall(L) == want, wall(L))
        L = await p.evaluate("([t, a, b]) => icsEvents(t, a, b)", [ics(f';TZID=Europe/London:{first}T100000', f';TZID=Europe/London:{first}T120000', more=f"EXDATE;TZID=Europe/London:{d.replace('-', '')}T100000\r\n"), *span]); ok(f'{d}: one cancelled on that Sunday is gone', wall(L) == [want[0], want[2]], wall(L))
        await p.context.close()
    print('A calendar on the day itself')
    for d, nxt in ((SPRING, '2027-03-29'), (AUTUMN, '2027-11-01')):
        E = ext([lms(d, '10:00'), lms(d, '12:00'), 'Ten o’clock', '', 0], [lms(d), lms(nxt), 'All day', '', 1], [lms(d, '22:00'), lms(nxt, '02:00'), 'Over midnight', '', 0], [lms(d, '00:30'), lms(d, '03:30'), 'Over the change', '', 0])
        p = await open_app(b, PHONE, {P: planner(), **E}, at(d, '08:00'), native=True); G = "d => extOn(d).map(e => [e.t, e.all, e.all ? 0 : e.s, e.all ? 0 : e.e]).sort((a, b) => a[0] < b[0] ? -1 : 1)"
        x = await p.evaluate(G, d); ok(f'{d}: every event shows at its own time', x == [['All day', True, 0, 0], ['Over midnight', False, 1320, 1440], ['Over the change', False, 30, 210], ['Ten o’clock', False, 600, 720]], x)
        y = await p.evaluate(G, nxt); ok(f'{d}: an all-day event doesn’t run into the next day', y == [['Over midnight', False, 0, 120]], y); await p.evaluate("d => go('day', d)", d); await tick(p); t = await p.inner_text('main'); ok(f'{d}: Today writes 10:00–12:00', '10:00–12:00' in t, t[:300]); await layout(p, d + ', Today'); await p.context.close()

async def runway(b):
    print('Exam runway across the change')
    CLASH = """(() => { const L = [...S.tasks.values()].filter(t => t.rw), bad = []; for (const t of L) { const a = V.toMin(t.start), b = a + t.duration; if (rwClash(t)) bad.push([t.date, t.start, 'calendar']); if (a < 510 || b > 1350) bad.push([t.date, t.start, 'late or early']);
      const s = atMin(t.date, a); if (extOn(t.date).some(e => !e.all && e.at < s + t.duration * 6e4 && e.end > s)) bad.push([t.date, t.start, 'on top of a real event']); } return bad; })()"""
    for d, start, exam in ((SPRING, '2027-03-20', '2027-04-05'), (AUTUMN, '2027-10-23', '2027-11-08')):
        E = ext([lms(d, '09:00'), lms(d, '13:00'), 'Open day', '', 0], [lms(d, '14:00'), lms(d, '16:00'), 'Rehearsal', '', 0]); days = (datetime.date.fromisoformat(exam) - datetime.date.fromisoformat(start)).days
        p = await open_app(b, PHONE, {P: planner(), **E}, at(start, '08:10'), native=True); await p.evaluate("openCd()"); await tick(p); await p.fill('#cd-n', 'Micro'); await p.fill('#cd-d', exam); await p.fill('#cd-h', '20'); await tick(p); await p.click('[data-act=cd-save]'); await tick(p, 900)
        L = await p.evaluate("[...S.tasks.values()].filter(t => t.rw).map(t => [t.date, t.start, t.duration]).sort()"); by = {}; [by.__setitem__(x[0], by.get(x[0], 0) + x[2]) for x in L]
        ok(f'{d}: 20 hours are 20 hours', sum(x[2] for x in L) == 1200, sum(x[2] for x in L)); ok(f'{d}: every day up to the exam has some, the change day too', len(by) == days and d in by and max(by) < exam, by); c = await p.evaluate(CLASH); ok(f'{d}: nothing lands on the calendar', c == [], c)
        n = await p.evaluate("(() => { const c = cdList()[0]; return [dayDiff(todayStr(), c.d), document.querySelectorAll('.trl svg [data-act=rw-day]').length]; })()"); ok(f'{d}: {days} days to go, one hill each', n[0] == days and n[1] == days, n); await layout(p, d + ', the trail')
        keep = await data(p); late = str(datetime.date.fromisoformat(d) + datetime.timedelta(1)); q = await open_app(b, PHONE, keep, at(late, '08:10'), native=True); s0 = await q.evaluate("(() => { const s = rwState(kept(S.me.cd).map(([id, c]) => Object.assign({ id }, c)).find(c => c.h > 0)); return [s.pastM, s.left]; })()"); miss = sum(v for k, v in by.items() if k < late); ok(f'{d}: the Monday after, what was missed adds up', s0 == [miss, miss], (s0, miss))
        await q.click('[data-act=rw-spread]'); await tick(q); L = await q.evaluate("[...S.tasks.values()].filter(t => t.rw).map(t => [t.date, t.duration])"); ok(f'{d}: spread out again, no minute lost', sum(x[1] for x in L) == 1200 and min(x[0] for x in L) >= late, L); c = await q.evaluate(CLASH); ok(f'{d}: and still clear of the calendar', c == [], c); await p.context.close(); await q.context.close()

async def money_and_pictures(b):
    print('Bills, the scarf and the night sky')
    for d, eve, nxt in ((SPRING, '2027-03-27', '2027-03-29'), (AUTUMN, '2027-10-30', '2027-11-01')):
        N = {d: {'bed': lms(eve, '23:30'), 'wake': lms(d, '07:30'), 'chk': True}, eve: {'bed': lms(str(datetime.date.fromisoformat(eve) - datetime.timedelta(1)), '23:30'), 'wake': lms(eve, '07:30'), 'chk': True}, nxt: {'bed': lms(d, '23:30'), 'wake': lms(nxt, '07:30'), 'chk': True}}
        S_ = {U + '/money': {'bal': {'p': 50000, 'd': nxt, 'at': 1}, 'learn': {}, 'subs': {'w': {'n': 'Gousto', 'p': 2000, 'cyc': 'w', 'next': str(datetime.date.fromisoformat(d) + datetime.timedelta(7)), 'c': 'subs'}}}}
        p = await open_app(b, PHONE, {P: planner(), U + '/sleep': {'alarms': {}, 'nights': N}, **S_, **ext([lms(d, '10:00'), lms(d, '12:00'), 'Ten', '', 0])}, at(nxt, '12:00'), native=True); w = await p.evaluate("subsDue(todayStr(), V.addDays(todayStr(), 21)).map(x => x.d)"); a = datetime.date.fromisoformat(d); ok(f'{d}: a weekly bill keeps its weekday', w == [str(a + datetime.timedelta(7 * i)) for i in (1, 2, 3)], w)
        r = await p.evaluate("d => { const r = scarfData().find(r => r.d === d); return [r.st.map((k, i) => k === 'cal' ? i : -1).filter(i => i >= 0), r.min.cal, r.st.length, r.st.slice(0, 16)]; }", d); ok(f'{d}: 10:00 to 12:00 is knitted at 10:00 to 12:00', r[0] == [20, 21, 22, 23] and r[1] == 120 and r[2] == 48, r); ok(f'{d}: asleep until 07:30, with no hole at the change', r[3][:15] == ['sleep'] * 15 and r[3][15] == '', r[3])
        k = await p.evaluate("skyNights().map(n => [n.d, n.b, n.tst])"); h = 420 if d == SPRING else 540; ok(f'{d}: three bedtimes on one line, and the right hours', k == [[eve, 1410, 480], [d, 1410, h], [nxt, 1410, 480]], k); await p.context.close()
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); await asyncio.gather(alarms(b), repeats(b), runway(b), money_and_pictures(b)); await b.close()
    finish()
asyncio.run(main())
