"""The exact edges of "a price went up": 50p, 5%, 10% for a bill in another currency, and half as much again at most. Every price is
tried one penny either side, and worked out here in exact fractions, so a rounding slip in the app can't hide.
The card itself is in pricerise.py.
Usage: python3 test/risebounds.py"""
import asyncio, datetime, math
from fractions import Fraction as F
from kit import *
open_app = peek('risebounds'); P = U + '/planner'; NOW = datetime.datetime(2026, 12, 24, 12, 0)
def want(p, x, fx): return x - p >= 50 and F(x - p, p) >= F(1, 10 if fx else 20) and F(x, p) <= F(3, 2)
ASK = """([L, k]) => { const was = [S.money, S.mtx, S.mtxLoaded]; S.mtxLoaded = true; const out = L.map(([p, x]) => { S.money = Object.assign({}, was[0], { subs: { s: Object.assign({ n: 'Netflix', p, cyc: 'm', next: '2027-01-20', day: 20, c: 'subs' }, k) } });
  S.mtx = { '2026-12': { x: { k: 'out', p: x, c: 'subs', n: 'NETFLIX.COM', d: '2026-12-21', at: 1 } } }; return priceRises().length; }); [S.money, S.mtx, S.mtxLoaded] = was; return out; }"""
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); p = await open_app(b, PHONE, {P: planner(), U + '/money': {'bal': {'p': 50000, 'd': '2026-12-24', 'at': 1}, 'subs': {}, 'learn': {}}}, NOW, native=True); ask = lambda L, **k: p.evaluate(ASK, [L, k])
        print('Said out loud')
        for why, a, x, k, yes in [('£5.99 to £6.48 is 49p', 599, 648, {}, 0), ('£5.99 to £6.49 is 50p', 599, 649, {}, 1), ('£10.00 to £10.49 is 49p', 1000, 1049, {}, 0), ('£10.00 to £10.50 is 50p and 5%', 1000, 1050, {}, 1), ('£11.00 to £11.54 is under 5%', 1100, 1154, {}, 0), ('£11.00 to £11.55 is exactly 5%', 1100, 1155, {}, 1), ('£20.00 to £20.99 is under 5%', 2000, 2099, {}, 0), ('£20.00 to £21.00 is exactly 5%', 2000, 2100, {}, 1),
                                  ('$: £11.00 to £12.09 is under 10%', 1100, 1209, {'cur': 'USD', 'cp': 1400}, 0), ('$: £11.00 to £12.10 is exactly 10%', 1100, 1210, {'cur': 'USD', 'cp': 1400}, 1), ('€: £4.00 to £4.49 is over 10% but only 49p', 400, 449, {'cur': 'EUR', 'cp': 460}, 0), ('£10.00 to £15.00 is half as much again', 1000, 1500, {}, 1), ('£10.00 to £15.01 is something else', 1000, 1501, {}, 0), ('the same price', 1000, 1000, {}, 0), ('cheaper', 1000, 900, {}, 0)]:
            r = await ask([[a, x]], **k); ok(why + (': shown' if yes else ': quiet'), r == [yes], r)
        print('Every price from £1 to £150, a penny either side of each edge')
        for name, fx, k in (('pounds', False, {}), ('dollars', True, {'cur': 'USD', 'cp': 999})):
            L = [[a, x] for a in range(100, 15001) for e in {a + 50, a + math.ceil(F(a, 10 if fx else 20)), a + a // 2} for x in (e - 1, e, e + 1)]
            r = await ask(L, **k); w = [[*x, got] for x, got in zip(L, r) if got != want(*x, fx)]; ok(f'{name}: {len(L)} tries', not w, f'{len(w)} wrong, such as {w[:6]}')
        print('A no'); q = lambda x, np: ask([[1000, x]], np=np); ok('stays a no for that price, and 49p around it', [await q(1100, 1100), await q(1149, 1100), await q(1051, 1100)] == [[0], [0], [0]]); ok('50p on top of it is asked again', await q(1150, 1100) == [1])
        await b.close()
    finish()
asyncio.run(main())
