"""Bills that went up: found in logged, imported and captured payments, quiet about small changes, and updated without counting a
payment twice. English and Russian, phone and laptop.
Usage: python3 test/pricerise.py"""
import asyncio, datetime
from kit import *
open_app = peek('pricerise'); P = U + '/planner'; NOW = datetime.datetime(2026, 12, 24, 12, 0)
def sub(n, p, nxt='2027-01-20', **k): return dict({'n': n, 'p': p, 'cyc': 'm', 'next': nxt, 'day': int(nxt[8:]), 'c': 'subs'}, **k)
def pay(n, p, d='2026-12-21', **k): return dict({'k': 'out', 'p': p, 'c': 'subs', 'n': n, 'd': d, 'at': ms(2026, 12, 21)}, **k)
def seed(subs, tx): return {P: planner(), U + '/money': {'bal': {'p': 50000, 'd': '2026-12-24', 'at': 1}, 'subs': subs, 'learn': {}}, U + '/money/months/2026-12': {'tx': tx}}
async def money(b, size, d, **k):
    p = await open_app(b, size, d, NOW, **k); await p.evaluate("lifeGo('money')"); await tick(p); return p
rises = "priceRises().map(r => [r.s.n, r.s.p, r.p])"
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); print('A real rise')
        AUTO = {'k': 'out', 'p': 1199, 'c': 'subs', 'n': 'Spotify', 'd': '2026-12-20', 'at': 1, 's': 'sp'}
        p = await money(b, PHONE, seed({'sp': sub('Spotify', 1199)}, {'ssp20261220': AUTO, 'x1': pay('SPOTIFY UK LONDON', 1299)}), native=True); t = await p.inner_text('.rise'); ok('it says from what to what, and what a year costs', 'A price went up' in t and '£11.99 £12.99' in t and 'Paid 21/12. £12.00 more a year.' in t, t); await p.locator('.rise').scroll_into_view_if_needed(); await shot(p, 'rise_p'); await layout(p, 'Money, phone')
        await p.click('[data-act=rise-yes]'); await tick(p); D = await data(p); T = D[U + '/money/months/2026-12']['tx']; ok('the bill is updated', D[U + '/money']['subs']['sp']['p'] == 1299 and await p.locator('.rise').count() == 0); ok('the payment Dingus had added at the old price goes, the real one stays', not T.get('ssp20261220') and T['x1']['s'] == 'sp' and T['x1']['p'] == 1299, T)
        await p.evaluate("document.querySelector('#toastUndo').click()"); await tick(p); ok('Undo', await p.evaluate(rises) == [['Spotify', 1199, 1299]] and await p.evaluate("allTx().length") == 2)
        await p.click('[data-act=rise-no]'); await tick(p); ok('a no is remembered', await p.locator('.rise').count() == 0 and (await data(p))[U + '/money']['subs']['sp']['np'] == 1299)
        p = await money(b, PHONE, seed({'sp': sub('Spotify', 1199)}, {}), native=True); await p.evaluate("(S.caps = [{ id: 'c1', who: 'Spotify', p: 1299, at: Date.now() - 3 * 864e5 }], render())"); await tick(p); ok('a card payment still waiting to be logged counts', await p.evaluate(rises) == [['Spotify', 1199, 1299]]); await p.click('[data-act=rise-yes]'); await tick(p); ok('and updates the bill', await p.evaluate("M().subs.sp.p") == 1299)
        print('Quiet about the rest')
        for why, s, x in [('under 50p', sub('Tidal', 599), pay('Tidal', 645)), ('under 5%', sub('Vodafone', 2000), pay('VODAFONE', 2090)), ('cheaper', sub('Netflix', 1299), pay('NETFLIX.COM', 999)), ('the same', sub('Netflix', 1299), pay('NETFLIX.COM', 1299)), ('far more, so something else', sub('Xbox', 799), pay('XBOX STORE', 4999)),
                          ('not near a due date', sub('Spotify', 1199), pay('Spotify', 1299, '2026-12-06')), ('another shop', sub('Rent', 42000), pay('Tesco', 45000)), ('euros, within 10%', sub('Claude', 1600, cur='EUR', cp=1800), pay('CLAUDE.AI', 1730)), ('a free trial', sub('Audible', 100, trial=True), pay('Audible', 150))]:
            p = await money(b, PHONE, seed({'s': s}, {'x': x})); ok(why, await p.evaluate(rises) == [], await p.evaluate(rises)); await p.context.close()
        p = await money(b, PHONE, seed({'s': sub('Spotify', 1299)}, {'x': pay('Spotify', 1199, '2026-11-21'), 'y': pay('Spotify', 1299)})); ok('an older, cheaper payment doesn’t matter', await p.evaluate(rises) == [])
        print('Weekly, yearly, laptop, Russian'); d = seed({'w': sub('Gousto', 2000, '2026-12-28', cyc='w'), 'y': sub('Strava', 4799, '2027-12-19', cyc='y')}, {'a': pay('GOUSTO', 2400), 'b': pay('Strava', 5499, '2026-12-19')})
        p = await money(b, LAPTOP, d); t = await p.inner_text('.rise'); ok('both, with the right yearly cost', 'Prices went up' in t and '£208.00 more a year' in t and '£7.00 more a year' in t, t); await p.locator('.rise').scroll_into_view_if_needed(); await shot(p, 'rise_l'); await layout(p, 'Money, laptop')
        p = await money(b, PHONE, d, native=True, ru=True); await russian(p, '.rise', 'the card'); await p.locator('.rise').scroll_into_view_if_needed(); await shot(p, 'rise_ru'); await layout(p, 'Money, Russian')
        await b.close()
    finish()
asyncio.run(main())
