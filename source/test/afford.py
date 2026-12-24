"""Can I afford it?: the answer, a planned buy taken off safe-to-spend, its dashed stream on the river, buying it, the shopping
list's fit, and Money locked. English and Russian, phone and laptop.
Usage: python3 test/afford.py"""
import asyncio, datetime
from kit import *
open_app = peek('afford'); P = U + '/planner'; NOW = datetime.datetime(2026, 12, 24, 12, 0)
def seed(bal=50000, pay=('2027-01-13', 90000), daily=1200, buys=None, extra=None, shop=None):  # 20 days: £500 - £100 of rent = £20 a day
    tx = {f't{i}': {'k': 'out', 'p': daily, 'c': 'eat', 'n': 'Food', 'd': f'2026-12-{i:02d}', 'at': 5} for i in range(1, 24)} if daily else {}; tx.update(extra or {})
    m = {'bal': {'p': bal, 'd': '2026-12-24', 'at': ms(2026, 12, 24, 9)}, 'subs': {'r': {'n': 'Rent', 'p': 10000, 'cyc': 'm', 'next': '2026-12-30', 'c': 'bills'}}, 'learn': {}, 'buys': buys or {}}
    if pay: m['pay'] = {'d': pay[0], 'p': pay[1]}
    return {P: planner(), U + '/money': m, U + '/money/months/2026-12': {'tx': tx}, U + '/shop': {'items': shop or {}, 'hist': {}, 'cards': {}}}
async def money(b, size, d, **k):
    p = await open_app(b, size, d, NOW, **k); await p.evaluate("lifeGo('money')"); await tick(p); return p
async def ask(p, price, day=None):
    await p.fill('#by-p', price)
    if day: await p.click(f'[data-act=buy-day][data-v="{day}"]')
    await tick(p); return await p.inner_text('#by-a')
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); print('Asking')
        p = await money(b, PHONE, seed(), native=True); ok('£20 a day to start with', await p.evaluate("safe().perDay") == 2000, await p.evaluate("safe()")); await p.click('.afc [data-act=buy-new]'); await tick(p); ok('no price, no answer', 'Type a price' in await p.inner_text('#by-a'))
        t = await ask(p, '80'); ok('£80 is fine: £16 a day, with an ordinary day marked', 'Yes\n' in t and '£16.00' in t and '£20.00' in t and 'about £12.00' in t, t); await p.fill('#by-n', 'Trainers'); await shot(p, 'afford_yes_p'); await layout(p, 'the sheet, phone'); await small(p, '#sheet button', 'the sheet’s buttons', 36)
        t = await ask(p, '240'); ok('£240 is tight', 'gets tight' in t and '£8.00' in t, t); await shot(p, 'afford_tight_p'); t = await ask(p, '450'); ok('£450 is too much, and by how much', 'Not before Wed 13/01' in t and '£50.00 short' in t, t); t = await ask(p, '450', '2027-01-13'); ok('after money comes in, today’s amount stays', 'waits for' in t and '£20.00 a day' in t, t)
        ok('looking changes nothing', await p.evaluate("[buyList().length, safe().perDay]") == [0, 2000])
        print('Planning it'); await p.fill('#by-p', '80'); await p.fill('#by-d', '2026-12-28'); await p.click('[data-act=buy-save]'); await tick(p); s = await p.evaluate("safe()"); ok('it comes off safe-to-spend at once', s['perDay'] == 1600 and s['buys'] == 8000, s); D = (await data(p))[U + '/money']['buys']; ok('and is saved', [(x['n'], x['p'], x['d']) for x in D.values()] == [('Trainers', 8000, '2026-12-28')], D)
        t = await p.inner_text('main'); ok('the money page says so', '£80.00 set aside for what you plan to buy' in t and 'By Mon' in t, t); ok('a dashed stream on its day', await p.locator('.rvr-out.buy').count() == 1 and await p.evaluate("riverData().L.map(x => [x.d, x.n, x.left])") == [['2026-12-28', 'Trainers', 42000], ['2026-12-30', 'Rent', 32000], ['2027-01-13', 'Money in', 122000]], await p.evaluate("riverData().L")); await tick(p, 7000); await layout(p, 'Money, phone'); await p.locator('.afc').scroll_into_view_if_needed(); await shot(p, 'afford_card_p'); await p.locator('.rvr-x').scroll_into_view_if_needed(); await shot(p, 'afford_river_p')
        await p.locator('.rvr-b', has_text='Trainers').click(); await tick(p); ok('tapping the stream opens it, and doesn’t count it twice', '£16.00' in await p.inner_text('#by-a') and '£20.00' in await p.inner_text('#by-a')); await p.evaluate("closeSheet()"); await tick(p)
        await p.click('[data-act=buy-done]'); await tick(p); s = await p.evaluate("safe()"); T = [t for t in await p.evaluate("allTx()") if t['d'] == '2026-12-24']; ok('bought: it’s in spending, and a day is still £16', s['perDay'] == 1600 and s['left'] == 1600 and s['bal'] == 42000 and [(t['n'], t['p'], t['c'], t['pb']) for t in T] == [('Trainers', 8000, 'shop', 1)], [s, T]); await p.evaluate("document.querySelector('#toastUndo').click()"); await tick(p); ok('Undo', await p.evaluate("[buyList().length, allTx().filter(t => t.d === '2026-12-24').length]") == [1, 0])
        print('A payment that looks like it'); B = {'b1': {'n': 'Trainers', 'p': 8000, 'd': '2026-12-23', 'at': ms(2026, 12, 21)}}; p = await money(b, PHONE, seed(buys=B, extra={'n1': {'k': 'out', 'p': 7999, 'c': 'shop', 'n': 'NIKE LONDON', 'd': '2026-12-23', 'at': 9}}), native=True); t = await p.inner_text('.afc'); ok('it asks', 'Was it this? NIKE LONDON, £79.99' in t and 'Not any more' in t, t)
        await p.click('[data-act=buy-done]'); await tick(p); ok('yes: nothing is added twice', await p.evaluate("[buyList().length, allTx().filter(t => t.p === 7999 || t.p === 8000).length, S.mtx['2026-12'].n1.pb]") == [0, 1, 1])
        print('The shopping list'); I = lambda v: {'a': {'n': 'Coffee', 'q': 2, 'p': v, 'c': 'other', 'at': 1}}
        for v, w in ((700, 'Fits today’s £20.00.'), (3000, 'More than today’s £20.00, but it fits: £17.00 a day until'), (25000, 'That’s more than you have until')):
            p = await open_app(b, PHONE, seed(shop=I(v)), NOW); await p.evaluate("lifeGo('shop')"); await tick(p); ok(w, w in await p.inner_text('main'), await p.inner_text('main')); await layout(p, 'Shopping')
        await shot(p, 'afford_shop_p')
        print('Without a payday, without a balance, locked'); p = await money(b, LAPTOP, seed(pay=None)); await p.click('.afc [data-act=buy-new]'); await tick(p); t = await ask(p, '80'); ok('no payday: what’s left after 30 days of payments', '£320.00 would be left' in t, t); d = seed(); d[U + '/money'].pop('bal'); p = await money(b, LAPTOP, d); await p.click('.afc [data-act=buy-new]'); await tick(p); ok('no balance: it asks for one', 'balance first' in await ask(p, '80'))
        p = await open_app(b, PHONE, seed(buys=B, shop=I(700)), NOW, native=True); await p.evaluate("(VL.pref = 'y', VL.open = false, VL.L = { on: true, kid: 'x' }, VL.KS = { x: 1 }, lifeGo('shop'))"); await tick(p); ok('locked: the shopping list says nothing about money', await p.evaluate("mHid()") and await p.locator('.shfit').count() == 0)
        print('Laptop and Russian'); p = await money(b, LAPTOP, seed(buys=dict(B, b2={'n': 'Coat', 'p': 12000, 'd': '2027-01-20', 'at': 1}))); await layout(p, 'Money, laptop'); await shot(p, 'afford_l'); await p.evaluate("openBuy()"); await tick(p); await ask(p, '80'); await shot(p, 'afford_sheet_l')
        p = await money(b, PHONE, seed(buys={'b1': {'n': 'Кроссовки', 'p': 8000, 'd': '2026-12-28', 'at': 1}}), native=True, ru=True); await russian(p, '.afc', 'the card'); await layout(p, 'Money, Russian'); await p.click('[data-act=buy-edit]'); await tick(p); await russian(p, '#sheet', 'the sheet'); await shot(p, 'afford_ru'); await layout(p, 'the sheet, Russian')
        await b.close()
    finish()
asyncio.run(main())
