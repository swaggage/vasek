"""The evening check (tomorrow's alarm, when to leave, a few earlier nights) and the night sky. English and Russian, phone and laptop.
Usage: python3 test/evening.py [check|sky]"""
import asyncio, datetime, sys
from kit import *
part = sys.argv[1] if len(sys.argv) > 1 else ''
open_app = peek('evening' + part); P = U + '/planner'
NOW = datetime.datetime(2026, 12, 23, 21, 30); D0 = datetime.date(2026, 12, 23)  # a Wednesday evening
def nights(L):  # (hours asleep, minutes later to bed than 23:30), last night first
    N = {}
    for i, x in enumerate(L):
        if x is None: continue
        d = D0 - datetime.timedelta(days=i); b = datetime.datetime.combine(d - datetime.timedelta(days=1), datetime.time(23, 30)) + datetime.timedelta(minutes=x[1])
        N[str(d)] = {'bed': int(b.timestamp() * 1000), 'wake': int(b.timestamp() * 1000) + int(x[0] * 36e5), 'q': 3, 'chk': True, 'lat': 0, 'awn': 0}
    return N
OKN = nights([(8, 0)] * 7); SHORT = nights([(7.7, 0)] * 6 + [(7.8, 0)])
def seed(ev=None, alarms=None, n=OKN, tasks=None, **s):
    d = {P: planner(**s), U + '/sleep': {'schema': 1, 'alarms': alarms or {}, 'nights': n}, U + '/ext': {'cals': {'u': {'n': 'Uni timetable', 'on': True, 'at': 1, 'u': ''}}, 'ev': {'u': [[ms(2026, 12, 24, h, m), ms(2026, 12, 24, h + 1, m), t, l, 0] for h, m, t, l in ev or []]}}}
    d.update({P + '/tasks/' + k: t for k, t in (tasks or {}).items()}); return d
LEC = [(9, 0, 'Microeconomics lecture', 'Arts Building, LT1')]; WK = {'a1': {'t': '08:30', 'on': True, 'days': [1, 2, 3, 4, 5], 'label': 'Up', 'chk': 0}}
TR = {'prep': 45, 'm': {'c:u': 25}}
async def part_check(b):
    print('An early lecture and a late alarm')
    p = await open_app(b, PHONE, seed(LEC, WK), NOW, native=True); t = await p.inner_text('.evc')
    ok('it names tomorrow’s first thing and asks for a travel time once', 'Microeconomics lecture' in t and 'How long does it take' in t, t); ok('without a travel time the alarm allows for getting ready', 'Alarm at 08:15 instead of 08:30' in t, t); await layout(p, 'Home in the evening, phone')
    await p.click('[data-act=ev-trip]'); await tick(p); await shot(p, 'evening_trip_p'); await layout(p, 'travel time, phone'); await small(p, '#sheet button', 'travel time buttons', 36); await p.click('[data-act=trip-set][data-k=t][data-v="20"]'); await p.click('[data-act=trip-step][data-k=t][data-v="5"]'); await tick(p)
    ok('it adds up as you change it', 'Up at 07:50, leave by 08:35, start at 09:00' in await p.inner_text('#sheet')); await p.click('[data-act=trip-save]'); await tick(p, 900); t = await p.inner_text('.evc')
    ok('leave by', 'Leave by 08:35' in t and '25 min on the way' in t, t); ok('and an earlier alarm', 'Alarm at 07:50 instead of 08:30' in t and 'Lights out by 23:50 still gives you 8h' in t, t); ok('kept for the whole calendar', (await data(p))[P]['settings']['trips'] == TR, (await data(p))[P]['settings'].get('trips')); await tick(p, 7000); await shot(p, 'evening_p'); await layout(p, 'the card, phone')
    ok('nothing has changed by itself', await p.evaluate("[alarmList().length, S.sleep.alarms.a1.t, !S.sleep.alarms.a1.skip]") == [1, '08:30', True])
    await p.click('[data-act=ev-al]'); await tick(p); A = await p.evaluate("alarmList().map(a => [a.t, (a.days || []).length, a.skip || '', a.on, a.label])"); ok('a one-off at 07:50, and 08:30 skips just tomorrow', A == [['07:50', 0, '', True, 'Up'], ['08:30', 5, '2026-12-24', True, 'Up']], A)
    ok('it doesn’t count as going to bed', not await p.evaluate("inBed()")); ok('the suggestion has gone', await p.locator('[data-act=ev-al]').count() == 0); await p.evaluate("document.querySelector('#toastUndo').click()"); await tick(p); ok('Undo puts both back', await p.evaluate("alarmList().map(a => [a.t, a.skip || ''])") == [['08:30', '']])
    await p.click('[data-act=ev-lv]'); await tick(p, 2500); R = [x for x in (await calls(p, 'setReminders'))[-1]['items'] if x['id'].startswith('lv')]; ok('the phone gets a reminder for 08:25', len(R) == 1 and R[0]['at'] == ms(2026, 12, 24, 8, 25) and 'Microeconomics lecture at 09:00' in R[0]['text'], R); await shot(p, 'evening_on_p')
    await p.evaluate("(S.ext.ev.u = [], extReset(), RMS = '', remindSync())"); await tick(p, 2500); ok('if the lecture goes, so does the reminder', not [x for x in (await calls(p, 'setReminders'))[-1]['items'] if x['id'].startswith('lv')])
    p = await open_app(b, PHONE, seed(LEC, WK, trips=TR), NOW, native=True); await p.click('[data-act=ev-no][data-v=al]'); await tick(p); ok('a no is remembered', await p.locator('[data-act=ev-al]').count() == 0 and (await data(p))[U + '/me']['days']['2026-12-23']['ev']['al'] == -1)
    one = {'a2': {'t': '09:15', 'on': True, 'days': [], 'label': '', 'chk': 0}}; p = await open_app(b, PHONE, seed(LEC, one, trips=TR), NOW, native=True); await p.click('[data-act=ev-al]'); await tick(p); ok('a one-off alarm is simply moved', await p.evaluate("alarmList().map(a => a.t)") == ['07:50'])
    p = await open_app(b, PHONE, seed(LEC, trips=TR), NOW, native=True); t = await p.inner_text('.evc'); ok('no alarm at all: it offers the usual time, which is early enough', 'No alarm yet. Set one for 07:30?' in t, t)
    p = await open_app(b, PHONE, seed(LEC, {'a1': dict(WK['a1'], t='07:00')}, trips=TR), NOW, native=True); ok('an early enough alarm is left alone', await p.locator('[data-act=ev-al]').count() == 0 and 'Leave by 08:35' in await p.inner_text('.evc'))
    p = await open_app(b, PHONE, seed([(9, 0, 'Seminar', 'Online, Teams')], {'a1': dict(WK['a1'], t='07:00')}), NOW); t = await p.inner_text('.evc'); ok('online: no travel, nothing to change', 'leaves plenty of time' in t and 'get there' not in t, t)
    p = await open_app(b, PHONE, seed(tasks={'t': task('Dentist', '2026-12-24', start='08:00', duration=30)}, alarms=WK), NOW); t = await p.inner_text('.evc'); ok('a task counts too, and isn’t asked about', 'Dentist' in t and 'Alarm at 07:15' in t and 'How long' not in t, t)
    p = await open_app(b, PHONE, seed(), NOW); ok('nothing tomorrow and enough sleep: no card', await p.locator('.evc').count() == 0)
    p = await open_app(b, PHONE, seed(LEC, WK), NOW.replace(hour=15)); await p.evaluate("lifeGo('sleep')"); await tick(p); ok('not in the afternoon', await p.locator('.evc').count() == 0)
    p = await open_app(b, PHONE, seed(LEC, WK, areas={'sleep': False}), NOW); ok('not with Sleep turned off', await p.locator('.evc').count() == 0)
    p = await open_app(b, PHONE, seed(LEC, WK, trips=TR), datetime.datetime(2026, 12, 24, 0, 40)); await p.evaluate("lifeGo('sleep')"); await tick(p); t = await p.inner_text('.evc'); ok('after midnight it still means the coming morning', 'This morning' in t and 'Alarm at 07:50' in t, t)
    print('Paying back sleep')
    p = await open_app(b, PHONE, seed(n=SHORT), NOW, native=True); t = await p.inner_text('.evc'); ok('20 minutes earlier for 6 nights', '20 minutes earlier for 6 nights' in t and '2h short' in t and 'lights out at 23:10' in t, t); await shot(p, 'evening_pay_p'); await p.click('[data-act=ev-pay]'); await tick(p, 2500)
    ok('lights out moves, the alarm and get-up time don’t', await p.evaluate("[V.fromMin(sleepTimes().lo), SLP().wake, SLP().need]") == ['23:10', '07:30', 480]); ok('it counts the nights', 'Night 1 of 6: lights out 23:10' in await p.inner_text('.evc')); again = await data(p)
    l = await open_app(b, LAPTOP, again, NOW + datetime.timedelta(days=5)); ok('night 6 on the laptop', (await l.evaluate("payNow()") or {}).get('i') == 6); l = await open_app(b, LAPTOP, again, NOW + datetime.timedelta(days=6)); ok('then it’s over by itself', await l.evaluate("[payNow(), V.fromMin(sleepTimes().lo)]") == [None, '23:30'])
    await p.click('[data-act=ev-paystop]'); await tick(p); ok('it can be stopped, and isn’t offered again at once', await p.evaluate("[payNow(), V.fromMin(sleepTimes().lo), payOffer()]") == [None, '23:30', None])
    big = await open_app(b, PHONE, seed(n=nights([(5, 120)] * 7)), NOW); t = await big.inner_text('.evc'); ok('a big debt: honest about how much comes back', '30 minutes earlier for 10 nights' in t and 'pays back 5h' in t and '21h short' in t, t)
    print('Laptop and Russian')
    p = await open_app(b, LAPTOP, seed(LEC, WK, SHORT, trips=TR), NOW); await shot(p, 'evening_l'); await layout(p, 'Home, laptop'); await p.evaluate("lifeGo('sleep')"); await tick(p); ok('it’s on the Sleep page', await p.locator('.card.evc').count() == 1); await shot(p, 'evening_sleep_l'); await layout(p, 'Sleep, laptop')
    for z, n in ((PHONE, 'phone'), (LAPTOP, 'laptop')):
        p = await open_app(b, z, seed([(9, 0, 'Лекция', 'Корпус 2')], WK, SHORT, trips=TR), NOW, native=z == PHONE, ru=True); await russian(p, '.evc', 'the card, ' + n); await layout(p, 'Russian, ' + n)
        if z == PHONE: await p.locator('.evc').scroll_into_view_if_needed(); await shot(p, 'evening_ru')
        await p.click('[data-act=ev-trip]'); await tick(p); await russian(p, '#sheet', 'travel time, ' + n); await layout(p, 'travel time, Russian, ' + n)
        if z == PHONE: await shot(p, 'evening_trip_ru')
async def part_sky(b):
    print('The night sky')
    L = [(7.8, 5), (6.5, 40), (8.2, -10), (7.4, 0), (5, 150), (6, 110), (8, 10), (7.6, 15), (8, -20), (7, 20), None, (8.4, 0), (4.6, 200), (7, 60), (8, 10), (7.7, 0), (7.9, 5), (8.1, -5), (6.8, 30), (7.5, 20), (7.8, 0), (8, 10), (9, -40), (7, 15), (7.6, 5), (8, 0)]
    for z, ru, n in ((PHONE, False, 'p'), (LAPTOP, False, 'l'), (PHONE, True, 'ru')):
        p = await open_app(b, z, seed(n=nights(L)), NOW, ru=ru); await p.evaluate("lifeGo('sleep')"); await tick(p, 1800); await p.locator('.nsk').scroll_into_view_if_needed(); await layout(p, 'Sleep ' + n); await shot(p, 'sky_' + n)
        if ru: await russian(p, '.nsk', 'the night sky'); continue
        ok('one star a night', await p.locator('.nss').count() == 25); t = await p.inner_text('.nsk'); ok('the last night is picked', 'Wed 23/12' in t and 'Bed 23:35, 7h 48m asleep' in t and 'Readiness' in t, t)
        y = await p.evaluate("[...document.querySelectorAll('.nss')].map(g => { const r = g.getBoundingClientRect(); return r.top + r.height / 2; })"); ok('later is lower', y[13] > y[14] and y[-5] > y[-4], y)
        await p.click('.ns-d .ib:first-child'); await tick(p); ok('the arrow goes back a night', 'Tue 22/12' in await p.inner_text('.ns-d')); r = await p.locator('.ns-w svg').bounding_box(); await p.mouse.click(r['x'] + r['width'] * .14, r['y'] + 40); await tick(p); ok('tapping the sky picks the nearest night', '28/11' in await p.inner_text('.ns-d') or '29/11' in await p.inner_text('.ns-d'), await p.inner_text('.ns-d'))
        await p.click('.ns-n'); await tick(p); ok('and its log opens from there', await p.evaluate("S.sheet") == 'slchk')
    p = await open_app(b, PHONE, seed(n=nights([(8, 0), (7, 0)])), NOW); await p.evaluate("lifeGo('sleep')"); await tick(p); ok('no sky until there are three nights', await p.locator('.nsk').count() == 0)
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        for k, f in {'check': part_check, 'sky': part_sky}.items():
            if part in ('', k): await f(b)
        await b.close()
    finish()
asyncio.run(main())
