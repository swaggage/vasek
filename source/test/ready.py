"""Morning readiness: the score and its three reasons, hidden without enough nights, and the three offers on a low day
(gym, focus, the hardest task), each with a yes, a no and an undo. English and Russian, phone and laptop.
Usage: python3 test/ready.py [score|offers]   (both without a word; they can run side by side)"""
import asyncio, datetime, sys
from kit import *
part = sys.argv[1] if len(sys.argv) > 1 else ''
open_app = peek('ready' + part)
D0 = datetime.date(2026, 12, 24); NOW = datetime.datetime(2026, 12, 24, 8, 40); P = U + '/planner'
def nights(L, wake=(7, 30)):  # hours asleep, last night first; None is a night that wasn't logged
    N = {}
    for i, h in enumerate(L):
        if h is None: continue
        h, off = h if isinstance(h, tuple) else (h, 0); w = datetime.datetime.combine(D0 - datetime.timedelta(days=i), datetime.time(*wake)) + datetime.timedelta(minutes=off)
        N[str(D0 - datetime.timedelta(days=i))] = {'wake': int(w.timestamp() * 1000), 'bed': int((w - datetime.timedelta(hours=h)).timestamp() * 1000), 'q': 3, 'chk': True, 'lat': 0, 'awn': 0}
    return N
GOOD, LOW = [8, 7.9, 8.1, 8, 7.8, 8, 8], [4.8, (5.5, 90), 6, (5, -60), 6.5, (5, 120), 6]
PLAN = {'p1': {'n': 'Push', 'at': 1, 'ex': [{'x': 'bench', 'sets': 4, 'rest': 120}, {'x': 'ohp', 'sets': 3, 'rest': 120}, {'x': 'pushdown', 'sets': 1, 'rest': 60}]}}
def seed(L, tasks=None, plans=PLAN, wake=(7, 30), **s):
    return {P: planner(**s), **{P + '/tasks/' + k: t for k, t in (tasks or {}).items()}, U + '/sleep': {'schema': 1, 'alarms': {}, 'nights': nights(L, wake)}, U + '/gym': {'plans': plans, 'live': None}}
TASKS = {'t1': task('Statistics essay', '2026-12-24', priority='high', duration=60), 't2': task('Laundry', '2026-12-24', duration=90), 't3': task('Seminar', '2026-12-24', start='10:00', duration=60)}

async def part_score(b):
    print('The score and its reasons')
    p = await open_app(b, PHONE, seed(GOOD, TASKS), NOW, native=True); t = await p.inner_text('.rdy'); r = await p.evaluate('readyFor()')
    ok('good nights score high', r['score'] == 100 and r['band'] == 'hi' and '100' in t and 'Ready for a big day' in t, r); ok('all three reasons are there, with their points', all(x in t for x in ('8h asleep', 'you aim for 8h', '45 of 45', 'No sleep debt', '30 of 30', 'Times vary by', '25 of 25')), t)
    ok('nothing is offered on a good day', await p.locator('[data-act=rd-yes]').count() == 0); await shot(p, 'ready_hi_p'); await layout(p, 'Home on a good day, phone')
    p = await open_app(b, PHONE, seed(LOW, TASKS), NOW, native=True); r = await p.evaluate('readyFor()'); debt = round(sum(8 - (h[0] if isinstance(h, tuple) else h) for h in LOW) * 60)
    ok('last night’s points', r['P']['len'] == round(45 * ((4.8 / 8 - .5) / .45)), r); ok('the debt’s points', r['debt'] == debt and r['P']['debt'] == max(0, round(30 * (1 - (debt - 60) / 540))), (debt, r)); ok('the points add up', r['score'] == sum(r['P'].values()) and r['band'] == 'low', r)
    t = await p.inner_text('.rdy'); ok('a low day is said gently', 'Go gently today' in t and 'hours' not in t and not re.search(r'bad|poor|fail|must|should', t, re.I), t); await layout(p, 'Home on a low day, phone'); await p.evaluate("document.querySelector('.rdy').scrollIntoView()"); await shot(p, 'ready_low_p'); await small(p, '.rdy button', 'the offers')
    n = await p.evaluate("[document.querySelectorAll('.mane .tf').length, S.sheet]"); big = await p.evaluate("[...document.querySelectorAll('.rdy svg')].map(s => s.getBoundingClientRect().width).filter(w => w > 130 || w < 12)"); ok('the lion is there and the pictures are the right size', await p.locator('.rdy .mane').is_visible() and not big, big); ok('the mane has a tuft for every 5 points', n[0] == sum(-(-v // 5) for v in r['P'].values()), (n, r['P']))
    await p.click('.rdy-t'); await tick(p); t = await p.inner_text('#sheet'); ok('its sheet explains the points and says it’s an estimate', 'Up to 45 points' in t and 'doesn’t measure your body' in t); await shot(p, 'ready_sheet_p'); await p.evaluate("document.querySelector('#sheet').scrollTop = 9999"); await shot(p, 'ready_sheet2_p'); await layout(p, 'how it’s worked out, phone')
    p = await open_app(b, LAPTOP, seed([6.4, 7, 7.2, (7.5, 50), 6.8, 7, 7], TASKS), NOW); r = await p.evaluate('readyFor()'); ok('an ordinary day in between', r['band'] == 'mid', r); await shot(p, 'ready_mid_l'); await layout(p, 'Home, laptop')
    await p.click('.rdy-t'); await tick(p); await shot(p, 'ready_sheet_l'); await layout(p, 'how it’s worked out, laptop'); await p.evaluate("(closeSheet(), lifeGo('sleep'))"); await tick(p); ok('it’s on the Sleep page', await p.locator('.card.rdy').count() == 1); await shot(p, 'ready_sleep_l'); await layout(p, 'Sleep, laptop')
    print('Hidden without enough to go on')
    for name, L, hint in [('two nights in the week', [7, 7], 'You have 2'), ('no last night', [None, 7, 7, 7, 7], 'Log last night to see'), ('nights from weeks ago', [7] + [None] * 7 + [7] * 5, 'You have 1')]:
        p = await open_app(b, PHONE, seed(L, TASKS), NOW); ok(name + ': no score on Home', await p.locator('.rdy').count() == 0 and await p.evaluate('readyFor()') is None); await p.evaluate("lifeGo('sleep')"); await tick(p); t = await p.inner_text('.lv, main'); ok(name + ': the Sleep page says what’s missing', await p.locator('.rdy').count() == 0 and hint in t, t[-600:])
    d = seed(LOW, TASKS); d[U + '/sleep']['nights']['2026-12-24'].pop('bed'); p = await open_app(b, PHONE, d, NOW); ok('no time in bed, no score', await p.locator('.rdy').count() == 0)
    p = await open_app(b, PHONE, seed(LOW, TASKS), NOW.replace(hour=14)); ok('by the afternoon it leaves Home', await p.locator('.rdy').count() == 0); await p.evaluate("lifeGo('sleep')"); await tick(p); ok('but stays on the Sleep page', await p.locator('.rdy').count() == 1)
    p = await open_app(b, PHONE, seed(LOW, TASKS, areas={'sleep': False}), NOW); ok('with Sleep turned off there’s nothing', await p.locator('.rdy').count() == 0 and not await p.evaluate("rdLow()"))
    p = await open_app(b, PHONE, seed(LOW, TASKS, home={'hide': {'ready': True}}), NOW); ok('it can be switched off in Edit Home', await p.locator('.rdy').count() == 0)

async def part_offers(b):
    print('The offers')
    p = await open_app(b, PHONE, seed(LOW, TASKS), NOW, native=True); t = await p.inner_text('.rdy-o'); ok('three offers', await p.locator('[data-act=rd-yes]').count() == 3, t)
    ok('the hard task goes to the first gap in the morning peak', 'Statistics essay' in t and 'Move it to 11:00' in t, t); ok('nothing has changed by itself', await p.evaluate("[S.tasks.get('t1').start, draft().work]") == [None, 25])
    await p.click('[data-act=rd-yes][data-v=task]'); await tick(p); ok('yes moves it', await p.evaluate("S.tasks.get('t1').start") == '11:00' and await p.locator('[data-v=task]').count() == 0); await p.click('#toastUndo'); await tick(p); ok('Undo puts it back and asks again', await p.evaluate("S.tasks.get('t1').start || null") is None and await p.locator('[data-act=rd-yes][data-v=task]').count() == 1)
    await p.click('[data-act=rd-no][data-v=task]'); await tick(p); ok('no makes it go away', await p.locator('[data-v=task]').count() == 0 and 'Nothing changes' in await p.inner_text('.toast'))
    await p.click('[data-act=rd-yes][data-v=focus]'); await tick(p); ok('focus is 15 minutes today', await p.evaluate("[draft().work, S.settings.focusWork]") == [15, 25]); ok('and says so, with a way back', 'Focus blocks are 15 minutes today' in await p.inner_text('.rdy') and await p.locator('[data-act=rd-undo][data-v=focus]').count() == 1)
    await p.click('[data-act=rd-yes][data-v=gym]'); await tick(p); big = await p.evaluate("[...document.querySelectorAll('.rdy svg')].map(s => s.getBoundingClientRect().width).filter(w => w > 130 || w < 12)"); ok('ticks are the right size', not big, big); await p.evaluate("document.querySelector('.rdy').scrollIntoView()"); await shot(p, 'ready_yes_p'); await p.evaluate("document.querySelector('#toast').hidden = true"); await layout(p, 'after saying yes, phone'); again = await data(p)
    await p.evaluate("go('focus')"); await tick(p); ok('the timer is set', '15:00' in await p.inner_text('main')); await shot(p, 'ready_focus_p'); await layout(p, 'Focus, phone'); await p.locator('[data-act=fo-step][data-k=work]').last.click(); await tick(p); ok('changing it today doesn’t change your usual length', await p.evaluate("[draft().work, S.settings.focusWork]") == [20, 25], await p.evaluate("[draft().work, S.settings.focusWork]"))
    await p.evaluate("lifeGo('gym')"); await tick(p, 9000); ok('Gym says one set fewer', 'One set fewer at the gym today' in await p.inner_text('main')); await shot(p, 'ready_gym_p'); await layout(p, 'Gym, phone'); await p.click('[data-act=g-start][data-pid=p1]'); await tick(p)
    ok('each exercise has one fewer, never none', await p.evaluate("S.glive.ex.map(e => e.sets.length)") == [3, 2, 1]); ok('the saved workout is the same', await p.evaluate("S.gym.plans.p1.ex.map(e => e.sets)") == [4, 3, 1])
    l = await open_app(b, LAPTOP, again, NOW); ok('the laptop knows the answers', await l.locator('[data-act=rd-yes]').count() == 0 and await l.locator('[data-act=rd-undo]').count() == 2 and await l.evaluate("draft().work") == 15); await shot(l, 'ready_yes_l'); await layout(l, 'after saying yes, laptop')
    await l.click('[data-act=rd-undo][data-v=focus]'); await tick(l); ok('back to normal works', await l.evaluate("draft().work") == 25)
    n = await open_app(b, PHONE, again, NOW + datetime.timedelta(days=1)); ok('tomorrow everything is as usual', await n.evaluate("[draft().work, rdYes('gym')]") == [25, False])
    p = await open_app(b, PHONE, seed(LOW, {'t1': task('Lab report', '2026-12-24', duration=120), 'r1': task('Revise', '2026-12-20', priority='high', repeat={'type': 'daily'})}, plans={}, focusWork=10), NOW); ok('only what applies is offered', await p.evaluate("[...document.querySelectorAll('[data-act=rd-yes]')].map(x => x.dataset.v)") == ['task']); ok('a repeating task is never moved', 'Lab report' in await p.inner_text('.rdy-o'))
    p = await open_app(b, PHONE, seed(LOW, {'t1': task('Lab report', '2026-12-24', start='10:30', duration=60)}), NOW); ok('a task already at a good time is left alone', await p.locator('[data-act=rd-yes][data-v=task]').count() == 0)
    print('In Russian')
    p = await open_app(b, PHONE, seed(LOW, {'t1': task('Эссе', '2026-12-24', priority='high', duration=60)}, plans={'p1': dict(PLAN['p1'], n='Жим')}), NOW, native=True, ru=True); await russian(p, '.rdy', 'the card'); await shot(p, 'ready_low_ru'); await layout(p, 'a low day, Russian')
    await p.click('.rdy-t'); await tick(p); await russian(p, '#sheet', 'the sheet'); await shot(p, 'ready_sheet_ru'); await layout(p, 'the sheet, Russian')

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        for k, f in {'score': part_score, 'offers': part_offers}.items():
            if part in ('', k): await f(b)
        await b.close()
    finish()
asyncio.run(main())
