"""The cat's scarf: 14 rows of 48 half-hours from the sleep log, the calendars, the focus log and workouts. English and Russian.
Usage: python3 test/scarf.py"""
import asyncio, datetime
from kit import *
open_app = peek('scarf'); P = U + '/planner'; NOW = datetime.datetime(2026, 12, 24, 15, 40); D0 = datetime.date(2026, 12, 24)
def at(i, h, m=0): d = D0 - datetime.timedelta(days=i); return ms(d.year, d.month, d.day, h, m)
LATE = [0, 0, 30, 0, 150, 180, 0, 0, 15, 0, 0, 120, 0, 0]
def seed():
    N = {str(D0 - datetime.timedelta(days=i)): {'bed': at(i + 1, 23, 0) + LATE[i] * 60000, 'wake': at(i, 7) + LATE[i] * 40000, 'q': 3, 'chk': True} for i in range(14)}
    ev = [[at(i, 10), at(i, 12), 'Lecture', '', 0] for i in range(14) if (D0 - datetime.timedelta(days=i)).weekday() < 4]
    F, A = {}, {}
    for i in (0, 1, 2, 5, 8): F[str(D0 - datetime.timedelta(days=i))] = {f's{i}': 50, f'o{i}': 25}; A[f's{i}'] = at(i, 14)
    F[str(D0 - datetime.timedelta(days=3))] = {'n': 60}; A['n'] = at(4, 23, 30)  # ran past midnight, logged on the next day
    W = {f'w{i}': {'n': 'Gym', 's': at(i, 18), 'e': at(i, 19), 'v': 1, 'pr': 0, 'ex': []} for i in (1, 3, 6, 10)}
    return {P: planner(), U + '/sleep': {'schema': 1, 'alarms': {}, 'nights': N}, U + '/ext': {'cals': {'u': {'n': 'Uni', 'on': True, 'at': 1, 'u': ''}}, 'ev': {'u': ev}}, U + '/focuslog': {'days': F, 'tags': {}, 'at': A}, U + '/gym': {'plans': {}, 'custom': {}, 'live': None}, U + '/gym/months/2026-12': {'w': W}}
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        for z, ru, n in ((PHONE, False, 'p'), (LAPTOP, False, 'l'), (PHONE, True, 'ru')):
            p = await open_app(b, z, seed(), NOW, native=z == PHONE, ru=ru); await p.evaluate("lifeGo('review')"); await tick(p); await p.locator('.scf').scroll_into_view_if_needed(); await layout(p, 'Review ' + n); await shot(p, 'scarf_' + n)
            if ru: await russian(p, '.scf', 'the scarf'); continue
            ok('14 rows', await p.locator('.scf-w button').count() == 14)
            if n == 'l': await p.keyboard.press('Tab'); continue
            R = await p.evaluate("scarfData()"); r0, r1 = R[0], R[1]; ok('sleep fills from midnight to getting up', r1['st'][:14] == ['sleep'] * 14 and r1['st'][14] == '', r1); ok('and starts again at 23:00', r1['st'][46:] == ['sleep'] * 2, r1)
            ok('lectures, focus and the gym at their times', r1['st'][20:24] == ['cal'] * 4 and r1['st'][28:30] == ['focus'] * 2 and r1['st'][36:38] == ['gym'] * 2, r1); ok('today is knitted only up to now', r0['now'] == 32 and not any(r0['st'][32:]), r0)
            ok('a late night shows as a late edge', R[4]['st'][:5] == ['', '', '', 'sleep', 'sleep'] or R[4]['st'][3] == 'sleep' and R[4]['st'][0] != 'sleep', R[4]); ok('focus past midnight lands on both days', R[4]['st'][47] == 'focus' and round(R[3]['min']['focus']) == 30, [R[3], R[4]])
            t = await p.inner_text('.scf-k'); ok('the key has the totals', all(x in t for x in ('Sleep', 'Calendar', 'Focus', 'Gym 4h')), t); a = await p.locator('.scf-w button').nth(1).get_attribute('aria-label'); ok('each row can be read out', 'Sleep 8h' in a and 'Calendar 2h' in a and 'Gym 1h' in a, a)
            await p.locator('.scf-w button').nth(3).click(); await tick(p); ok('tapping a row opens that day', await p.evaluate("[S.view, S.day]") == ['day', '2026-12-21'], await p.evaluate("[S.view, S.day]"))
        p = await open_app(b, PHONE, {P: planner()}, NOW, native=True); await p.evaluate("lifeGo('review')"); await tick(p); ok('nothing logged, no scarf', await p.locator('.scf').count() == 0)
        await p.evaluate("logFocus({ id: 'zz1', startedAt: Date.now() - 30 * 60000, label: '' }, 30)"); await tick(p); ok('a new focus session keeps when it started', (await data(p))[U + '/focuslog']['at']['zz1'] > 0); await p.evaluate("lifeGo('review')"); await tick(p); ok('and is knitted in', await p.locator('.scf').count() == 1)
        await b.close()
    finish()
asyncio.run(main())
