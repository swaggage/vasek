"""The recovery map: which muscles a workout changes and which it doesn't, how they recover, short nights, words beside every
colour, one muscle's sheet, and starting an exercise from it. English and Russian, phone and laptop.
Usage: python3 test/body.py"""
import asyncio, datetime
from kit import *
open_app = peek('body')
NOW = datetime.datetime(2026, 12, 24, 18, 0); P = U + '/planner'
def wo(hours_ago, *ex, n='Push'):
    e = int(NOW.timestamp() * 1000) - int(hours_ago * 36e5); return {'n': n, 's': e - 36e5, 'e': e, 'v': 0, 'pr': 0, 'plan': None, 'ex': [{'x': x, 'sets': [{'w': 60, 'r': 8}] * k} for x, k in ex]}
def seed(*W, sleep=8, custom=None, live=None, **s):
    wake = ms(2026, 12, 24, 7, 30); return {P: planner(**s), U + '/gym': {'plans': {}, 'custom': custom or {}, 'live': live}, U + '/gym/months/2026-12': {'w': {f'w{i}': w for i, w in enumerate(W)}},
        U + '/sleep': {'schema': 1, 'alarms': {}, 'nights': {'2026-12-24': {'wake': wake, 'bed': wake - int(sleep * 36e5), 'chk': True}}}}
ST = "Object.fromEntries(Object.entries(bodyState().B).map(([k, b]) => [k, b.st]))"
F = "m => bodyState().B[m].f"
async def gym(b, size, d, **k):
    p = await open_app(b, size, d, NOW, **k); await p.evaluate("lifeGo('gym')"); await tick(p); return p
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        print('What a workout changes')
        p = await gym(b, PHONE, seed(), native=True); ok('nothing logged, nothing lit, and it says how', set((await p.evaluate(ST)).values()) == {'none'} and 'light up here' in await p.inner_text('.gmap')); await shot(p, 'body_empty_p')
        ok('every exercise has its muscles, and every muscle an exercise', await p.evaluate("EXL.every(e => exMus(e.id)[0].length) && Object.values(EXM).flat(2).every(m => MUS[m]) && Object.keys(MUS).every(m => EXL.some(e => exMus(e.id)[0].includes(m)))"), await p.evaluate("[EXL.filter(e => !exMus(e.id)[0].length).map(e => e.id), Object.keys(MUS).filter(m => !EXL.some(e => exMus(e.id)[0].includes(m)))]"))
        ok('every muscle can be seen and tapped', await p.evaluate("Object.keys(MUS).filter(m => !document.querySelector(`.lb path[data-v=\"${m}\"]`))") == [])
        p = await gym(b, PHONE, seed(wo(1, ('bench', 4))), native=True); s = await p.evaluate(ST); ok('4 chest sets change the chest and its helpers only', {k for k, v in s.items() if v != 'none'} == {'chest', 'fdelt', 'triceps'}, s); ok('the chest more than the helpers', s['chest'] == 'hot' and s['triceps'] == 'mid' and s['fdelt'] == 'mid', s)
        fills = await p.evaluate("Object.fromEntries([...document.querySelectorAll('.lb path[data-v]')].map(x => [x.dataset.v, x.getAttribute('fill')]))"); ok('on the picture too', {k for k, v in fills.items() if v != 'var(--s3)'} == {'chest', 'fdelt', 'triceps'} and len({fills['chest'], fills['triceps'], fills['calves']}) == 3, fills)
        t = await p.inner_text('.gmap'); ok('each colour has words', all(x in t for x in ('Worked hard', 'Recovering', 'Not trained this week', 'Chest', 'Triceps')) and 'Not a medical reading' in t, t); await shot(p, 'body_p'); await layout(p, 'Gym, phone'); await small(p, '.gmap button, .gmap summary', 'the muscle buttons')
        print('Recovering')
        p = await gym(b, LAPTOP, seed(wo(3, ('squat', 5), ('rdl', 3), ('calf', 4), n='Legs'), wo(30, ('bench', 4), ('ohp', 3)), wo(60, ('pullup', 4), ('row', 4), ('curl', 3), n='Pull'))); s = await p.evaluate(ST); await p.evaluate("document.querySelector('.gmap').scrollIntoView()"); await shot(p, 'body_l'); await layout(p, 'Gym, laptop'); ok('today’s legs are worked, Wednesday’s chest is on its way, Tuesday’s back is ready', s['quads'] == 'hot' and s['chest'] == 'mid' and s['lats'] == 'ok' and s['abs'] in ('ok', 'mid'), s)
        vals = []
        for h, sl in ((1, 8), (24, 8), (24, 5), (48, 8), (24 * 6, 8), (24 * 8, 8)): q = await open_app(b, PHONE, seed(wo(h, ('bench', 4)), sleep=sl), NOW); vals.append([await q.evaluate(F, 'chest'), (await q.evaluate(ST))['chest']]); await q.close()
        ok('it wears off with time', vals[0][0] > vals[1][0] > vals[3][0] and [v[1] for v in vals] == ['hot', 'mid', 'mid', 'ok', 'ok', 'none'], vals); ok('slower after a short night', vals[2][0] > vals[1][0], vals)
        p = await gym(b, PHONE, seed(wo(2, ('bench', 4)), sleep=5)); ok('and it says so', 'Last night was short' in await p.inner_text('.gmap')); p = await gym(b, PHONE, seed(wo(2, ('bench', 4)), sleep=5, areas={'sleep': False})); ok('with Sleep off, sleep isn’t used or mentioned', 'night' not in await p.inner_text('.gmap') and await p.evaluate("bodyState().slow") == 1)
        p = await gym(b, PHONE, seed(wo(2, ('mine', 3)), custom={'mine': {'n': 'Landmine press', 'g': 'Chest', 'k': 'w', 'rest': 90}})); ok('your own exercise counts for its group', (await p.evaluate(ST))['chest'] == 'hot')
        print('One muscle')
        p = await gym(b, PHONE, seed(wo(3, ('bench', 4), ('fly', 3)), wo(26, ('ohp', 3))), native=True); await p.evaluate("document.querySelector('.lb path[data-v=chest]').scrollIntoView({ block: 'center' })"); await tick(p, 1200); await settle(p); box = await p.evaluate("(() => { const e = document.querySelector('.lb path[data-v=chest]'), r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()"); await p.touchscreen.tap(*box); await tick(p)
        t = await p.inner_text('#sheet'); ok('tapping the chest opens it, with this week’s sets', 'Chest' in t and '7\nsets for it this week' in t and 'Bench press' in t and '4 sets' in t and 'Should be ready' in t, t); ok('with exercises for it, yours first', t.index('Last time: 60 kg × 8') < t.index('Not done yet') and 'Squat' not in t, t); await shot(p, 'body_sheet_p'); await layout(p, 'one muscle, phone'); await small(p, '#sheet button', 'its buttons')
        await p.click('[data-act=gm-go][data-v=bench]'); await tick(p); ok('Start begins a workout with it', await p.evaluate("[S.sheet, S.glive.ex.map(e => [e.x, e.sets.length])]") == [None, [['bench', 3]]]); await p.evaluate("(S.gmm = 'triceps', openSheet('gmus'))"); await tick(p); await p.click('[data-act=gm-go][data-v=skull]'); await tick(p); ok('and Add puts it in the one you’re doing', await p.evaluate("S.glive.ex.map(e => e.x)") == ['bench', 'skull'])
        p = await gym(b, LAPTOP, seed(wo(3, ('bench', 4)))); await p.locator('.gm-c [data-v=triceps]').click(); await tick(p); ok('helpers are named as helpers', 'helping' in await p.inner_text('#sheet')); await shot(p, 'body_sheet_l'); await layout(p, 'one muscle, laptop')
        print('In Russian')
        p = await gym(b, PHONE, seed(wo(3, ('squat', 5), ('rdl', 3), n='Ноги'), wo(30, ('bench', 4), n='Грудь'), sleep=6), ru=True); await russian(p, '.gmap', 'the map'); await p.evaluate("document.querySelector('.gmap').scrollIntoView()"); await shot(p, 'body_ru'); await layout(p, 'the map, Russian'); await p.locator('.gm-c [data-v=quads]').click(); await tick(p); await russian(p, '#sheet', 'one muscle'); await shot(p, 'body_sheet_ru'); await layout(p, 'one muscle, Russian')
        await b.close()
    finish()
asyncio.run(main())
