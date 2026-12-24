"""Swap this exercise: similar ones with the freshest muscles first, just today or from now on, ticked sets kept. English and Russian.
Usage: python3 test/swap.py"""
import asyncio, datetime
from kit import *
open_app = peek('swap'); P = U + '/planner'; NOW = datetime.datetime(2026, 12, 24, 17, 0)
PLAN = {'p1': {'n': 'Push', 'at': 1, 'ex': [{'x': 'bench', 'sets': 4, 'rest': 180}, {'x': 'ohp', 'sets': 3, 'rest': 120}, {'x': 'pushdown', 'sets': 3, 'rest': 60}]}}
def wk(day, h, ex): return {'n': 'Gym', 's': ms(2026, 12, day, h), 'e': ms(2026, 12, day, h + 1), 'v': 1, 'pr': 0, 'plan': None, 'ex': [{'x': x, 'sets': [{'w': w, 'r': 8}] * n} for x, w, n in ex]}
def seed(W=()): return {P: planner(), U + '/gym': {'plans': PLAN, 'custom': {}, 'live': None}, U + '/gym/months/2026-12': {'w': {f'w{i}': w for i, w in enumerate(W)}}}
rows = "[...document.querySelectorAll('.swr')].map(e => e.dataset.v)"; live = "S.glive.ex.map(e => [e.x, e.sets.length, e.sets.filter(z => z.ok).length])"
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); print('The bench is taken')
        p = await open_app(b, PHONE, seed([wk(18, 9, [('dbbench', 24, 3)]), wk(18, 11, [('fly', 15, 3)])]), NOW, native=True); await p.evaluate("gStart('p1')"); await tick(p); await layout(p, 'a workout, phone'); await shot(p, 'swap_live_p')
        await p.click('[data-act=swap][data-i="0"]'); await tick(p); R = await p.evaluate(rows); t = await p.inner_text('#sheet'); ok('presses come first, nothing already in the workout', R[0] in ('dbbench', 'chestpress') and 'ohp' not in R and 'bench' not in R and len(R) == 6, R); ok('it shows last time’s weight', '24 kg × 8' in t, t); ok('and that the muscles are ready', 'Ready' in t and 'Rest it' not in t)
        await shot(p, 'swap_p'); await layout(p, 'the sheet, phone'); await small(p, '#sheet .swr, #sheet .seg button', 'the choices', 36)
        await p.click('[data-act=swap-to][data-v=dbbench]'); await tick(p); ok('same place, same sets', await p.evaluate(live) == [['dbbench', 4, 0], ['ohp', 3, 0], ['pushdown', 3, 0]], await p.evaluate(live)); ok('the old weight isn’t carried over', await p.locator('#gw-0-0').get_attribute('placeholder') in ('24', '26', '25', '26.5'), await p.locator('#gw-0-0').get_attribute('placeholder')); ok('the saved workout is as it was', await p.evaluate("S.gym.plans.p1.ex.map(e => e.x)") == ['bench', 'ohp', 'pushdown'])
        await p.evaluate("document.querySelector('#toastUndo').click()"); await tick(p); ok('Undo', await p.evaluate(live) == [['bench', 4, 0], ['ohp', 3, 0], ['pushdown', 3, 0]])
        print('Half-way through, from now on'); await p.evaluate("(Object.assign(S.glive.ex[0].sets[0], { w: 60, r: 8 }), gSet(0, 0))"); await tick(p); await p.click('[data-act=swap][data-i="0"]'); await tick(p); ok('it says ticked sets stay', '1 set done stays with it' in await p.inner_text('#sheet')); await p.click('[data-act=swap-for][data-v="1"]'); await tick(p); ok('and that the saved workout changes', 'Also changes your saved workout “Push”' in await p.inner_text('#sheet'))
        await p.click('[data-act=swap-to][data-v=chestpress]'); await tick(p); ok('one ticked set stays, three move', await p.evaluate(live) == [['bench', 1, 1], ['chestpress', 3, 0], ['ohp', 3, 0], ['pushdown', 3, 0]], await p.evaluate(live)); ok('the plan is changed in place, sets kept', (await data(p))[U + '/gym']['plans']['p1']['ex'][0] == {'x': 'chestpress', 'sets': 4, 'rest': 90}, (await data(p))[U + '/gym']['plans']['p1']['ex'])
        await p.evaluate("document.querySelector('#toastUndo').click()"); await tick(p); ok('Undo puts both back', await p.evaluate(live) == [['bench', 4, 1], ['ohp', 3, 0], ['pushdown', 3, 0]] and (await data(p))[U + '/gym']['plans']['p1']['ex'][0]['x'] == 'bench')
        await p.click('[data-act=swap][data-i="2"]'); await tick(p); await p.click('[data-act=swap-find]'); await tick(p); ok('all exercises can be searched', 'Swap for' in await p.inner_text('#sheet')); await p.click('[data-act=ex-back]'); await tick(p); ok('Back goes back', await p.evaluate("S.sheet") == 'swap'); await p.click('[data-act=swap-find]'); await tick(p); await p.click('[data-act=ex-pick][data-x=curl]'); await tick(p); ok('and any of them picked', (await p.evaluate(live))[2] == ['curl', 3, 0], await p.evaluate(live))
        print('Sore shoulders'); p = await open_app(b, LAPTOP, seed([wk(24, 8, [('ohp', 40, 5), ('latraise', 8, 5)]), wk(17, 8, [('row', 60, 4)])]), NOW); await p.evaluate("gStart('p1')"); await tick(p); await p.click('[data-act=swap][data-i="1"]'); await tick(p); t = await p.inner_text('#sheet'); R = await p.evaluate(rows)
        ok('it offers something rested first, one you know', 'Rest it and train something fresh' in t and R[0] == 'row', [R, t]); ok('and says what’s tired', 'worked hard' in t); await shot(p, 'swap_sore_l'); await layout(p, 'the sheet, laptop')
        f = await p.evaluate("(() => { const { B } = bodyState(); return swapFit('bench', B).map(o => [o.e.id, +o.f.toFixed(2)]); })()"); ok('for the bench, the ones that lean on tired shoulders come later', f[-1][1] >= f[0][1], f)
        p = await open_app(b, PHONE, seed([wk(24, 8, [('ohp', 40, 5)])]), NOW, native=True, ru=True); await p.evaluate("gStart('p1')"); await tick(p); await layout(p, 'a workout, Russian'); await p.click('[data-act=swap][data-i="1"]'); await tick(p); await russian(p, '#sheet', 'the sheet'); await shot(p, 'swap_ru'); await layout(p, 'the sheet, Russian')
        await b.close()
    finish()
asyncio.run(main())
