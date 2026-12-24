"""The money river: each payment leaves on its real date, the widths are to scale, and the list, the totals and the picture agree
to the penny. Low water, running dry, money in, far paydays, with Money locked. English and Russian, phone and laptop.
Usage: python3 test/river.py"""
import asyncio, datetime
from kit import *
open_app = peek('river')
NOW = datetime.datetime(2026, 12, 24, 12, 0); P = U + '/planner'
SUBS = {'r': {'n': 'Rent', 'p': 42000, 'cyc': 'm', 'next': '2026-12-28', 'c': 'bills'}, 's': {'n': 'Spotify', 'p': 1199, 'cyc': 'm', 'next': '2026-12-28'}, 'g': {'n': 'Gym membership at the big place', 'p': 2495, 'cyc': 'm', 'next': '2027-01-02'}, 'b': {'n': 'Bus pass', 'p': 1700, 'cyc': 'w', 'next': '2026-12-30'}}
def seed(bal=60000, subs=SUBS, pay=('2027-01-15', 350000), daily=1200, **s):
    tx = {f't{i}': {'k': 'out', 'p': daily, 'c': 'eat', 'n': 'Food', 'd': f'2026-12-{i:02d}', 'at': 5} for i in range(1, 24)} if daily else {}
    m = {'bal': {'p': bal, 'd': '2026-12-24', 'at': ms(2026, 12, 24, 9)}, 'subs': subs, 'learn': {}}
    if pay: m['pay'] = {'d': pay[0], 'p': pay[1]}
    return {P: planner(**s), U + '/money': m, U + '/money/months/2026-12': {'tx': tx}}
pence = lambda s: int(re.sub(r'[^\d]', '', s) or 0) * (-1 if '−' in s else 1)
async def money(b, size, d, **k):
    p = await open_app(b, size, d, NOW, **k); await p.evaluate("lifeGo('money')"); await tick(p); return p
async def agree(p, name):
    r = await p.evaluate("""(() => { const R = riverData(), F = riverFig(R); return { R, k: F.k, rows: [...document.querySelectorAll('.rvr-t tbody tr')].map(x => [...x.cells].map(c => c.innerText.trim())), labels: [...document.querySelectorAll('.rvr-b')].map(x => [x.querySelector('b').textContent, x.querySelector('small').textContent]), foot: [...document.querySelectorAll('.rvr-e b')].map(x => x.textContent),
      wide: F.E.map(e => e.p) }; })()"""); R = r['R']; rows = r['rows']; left = pence(rows[0][3]); good = left == R['start']
    for x in rows[1:]: left += 0 if '£' not in x[2] else pence(x[2]) if '−' in x[2] else pence(x[2]); good = good and left == pence(x[3])
    ok(name + ': every line of the list adds up to the penny', good and len(rows) == len(R['L']) + 1, rows); ok(name + ': the picture has the same payments', [(a, b.split(' · ')[0]) for a, b in r['labels']] == [(x[1], x[2]) for x in rows[1:]], (r['labels'], rows))
    outs, ins = -sum(pence(x[2]) for x in rows[1:] if '−' in x[2]), sum(pence(x[2]) for x in rows[1:] if '+' in x[2]); ok(name + ': and the totals are the same', [pence(x) for x in r['foot']] == [outs] + ([ins] if ins else []) + [left] and left == R['start'] - outs + ins, (r['foot'], outs, ins, left)); return R
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        p = await money(b, PHONE, seed(), native=True); R = await agree(p, 'before a payday'); ok('payments are on their real dates', [(x['n'], x['d']) for x in R['L'][:5]] == [('Rent', '2026-12-28'), ('Spotify', '2026-12-28'), ('Bus pass', '2026-12-30'), ('Gym membership at the big place', '2027-01-02'), ('Bus pass', '2027-01-06')], R['L'])
        low = 60000 - 42000 - 1199 - 2495 - 1700 * 3; t = await p.inner_text('.rvr'); ok('it says the lowest point, and what it means', f'Lowest: £{low / 100:.2f}' in t and 'on Wed 13/01' in t and 'a day until money comes in on Fri 15/01' not in t, t[:500]); await p.evaluate("document.querySelector('.rvr').scrollIntoView()"); await shot(p, 'river_p'); await layout(p, 'Money, phone'); await p.evaluate("document.querySelector('.rvr-t').scrollIntoView()"); await shot(p, 'river_list_p'); await layout(p, 'the list, phone'); await small(p, '.rvr button', 'the list')
        w = await p.evaluate("""(() => { const R = riverData(), F = riverFig(R), n = d => [...d.matchAll(/(-?[\\d.]+) (-?[\\d.]+)/g)].map(m => [+m[1], +m[2]]); const pts = [...document.querySelectorAll('.rvr-ok,.rvr-low')].flatMap(e => n(e.getAttribute('d'))); const at = y => { const L = pts.filter(q => Math.abs(q[1] - y) < 1.6).map(q => q[0]); return Math.max(...L) - Math.min(...L); };
          return F.E.map((e, i) => [at(e.y - 3), i ? F.E[i - 1].left * F.k : R.start * F.k, e.d]).filter((x, i) => !i || F.E[i].y - F.E[i - 1].y > 18); })()"""); bed = await p.evaluate("riverFig(riverData()).bed"); ok('the river is as wide as the money left', len(w) > 3 and all(abs(a - min(bed, max(2.5, z))) < 6 for a, z, _ in w), (bed, w)); ok('when a payday is too big for the picture, it says so', 'wider than fits here' in t)
        await p.click('.rvr-b'); await tick(p); ok('tapping a stream opens the payment', await p.evaluate("S.sheet") == 'sub' and await p.input_value('#sub-n') == 'Rent'); await p.fill('#sub-p', '430'); await p.click('[data-act=sub-save]'); await tick(p, 500); await agree(p, 'after a change')
        p = await money(b, PHONE, seed(bal=52000), native=True); t = await p.inner_text('.rvr'); ok('a tight stretch is said in words and shown in yellow', 'less than a week of your usual spending, about £12.00 a day' in t and 'Low water: under £84.00' in t and await p.locator('.rvr-low').count() >= 1, t[:600]); await p.evaluate("document.querySelector('.rvr').scrollIntoView()"); await shot(p, 'river_low_p'); await layout(p, 'a tight week, phone')
        p = await money(b, PHONE, seed(bal=43000), native=True); t = await p.inner_text('.rvr'); await agree(p, 'when it runs out'); ok('running out is said plainly, without blame', 'Runs out on Mon 28/12' in t and 'Short by £77.94 before money comes in on Fri 15/01' in t and await p.locator('.rvr-dry').count() == 1, t[:400]); await p.evaluate("document.querySelector('.rvr').scrollIntoView()"); await shot(p, 'river_dry_p'); await layout(p, 'running out, phone')
        p = await money(b, LAPTOP, seed(bal=90000)); await agree(p, 'on the laptop'); await p.evaluate("document.querySelector('.rvr').scrollIntoView()"); await shot(p, 'river_l'); await layout(p, 'Money, laptop')
        p = await money(b, PHONE, seed(bal=150000, pay=('2027-04-12', 350000))); ok('a payday far away can be looked at too', 'Next 35 days' in await p.inner_text('.rvr')); await agree_long(p)
        p = await money(b, PHONE, seed(pay=('2027-01-15', None), daily=0)); t = await p.inner_text('.rvr'); ok('an amount you haven’t set isn’t made up', 'not set' in t and 'Low water' not in t and await p.evaluate("riverData().in") == 0, t[:500])
        for name, d in [('no balance', {**seed(), U + '/money': {'subs': SUBS, 'learn': {}}}), ('no payments', seed(subs={}, pay=None))]: p = await money(b, PHONE, d); ok(name + ': no river', await p.locator('.rvr').count() == 0)
        p = await money(b, PHONE, seed(bal=52000), ru=True); await russian(p, '.rvr', 'the river'); await p.evaluate("document.querySelector('.rvr').scrollIntoView()"); await shot(p, 'river_ru'); await layout(p, 'the river, Russian'); await agree(p, 'in Russian')
        await p.evaluate("(VL.pref = 'n', VL.open = false, render())"); await tick(p); ok('hidden while Money is locked', await p.locator('.rvr').count() == 0)
        await b.close()
    finish()
async def agree_long(p):
    if await p.locator('[data-act=rv-all]').count(): await p.click('[data-act=rv-all]'); await tick(p)
    await agree(p, 'five weeks'); await p.click('[data-act=rv-long][data-v="1"]'); await tick(p); ok('up to that payday', 'Next 114 days' in await p.inner_text('.rvr'), (await p.inner_text('.rvr'))[:100]); await p.click('[data-act=rv-all]'); await tick(p); await agree(p, 'until April'); await p.evaluate("document.querySelector('.rvr').scrollIntoView()"); await shot(p, 'river_long_p'); await layout(p, 'until April, phone')
asyncio.run(main())
