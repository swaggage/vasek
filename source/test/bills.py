"""Bills: one payment, shown in Calendar and in Money. What counts as a bill when you type it, the form, the calendar rows,
changing it from either side, tasks turned into bills, reminders, other currencies, and with Money locked.
Usage: python3 test/bills.py [words|flow|more]   (all three without a word; they can run side by side)"""
import asyncio, datetime, json, re, sys
import kit
from kit import *
open_app = peek('bills')
NOW = datetime.datetime(2026, 12, 24, 12, 0)  # a Thursday
def seed(tasks=None, subs=None, **s):
    return {U + '/planner': planner(**s), **{U + '/planner/tasks/' + k: t for k, t in (tasks or {}).items()}, U + '/money': {'bal': {'p': 60000, 'd': '2026-12-22', 'at': ms(2026, 12, 22, 9)}, 'pay': {'d': '2027-01-15', 'p': 350000}, 'subs': subs or {}},
            U + '/money/months/2026-12': {'tx': {'sn1': {'k': 'out', 'p': 1099, 'c': 'subs', 'n': 'Netflix', 'd': '2026-12-22', 'at': 1, 's': 'n1'}}}}
async def rates(page): await page.route('https://api.frankfurter.dev/**', lambda r: r.fulfill(json={'date': '2026-12-23', 'base': 'USD', 'quote': 'GBP', 'rate': 0.79}, headers={'Access-Control-Allow-Origin': '*'}))
async def type_(page, text):
    if await page.evaluate("innerWidth < 900 && !S.adding"): await page.evaluate("openAdd()"); await tick(page, 200)
    await page.fill('#qain', text); await tick(page, 200)
async def view(page, v, d=None): await page.evaluate("([v, d]) => go(v, d)", [v, d or '2026-12-28']); await tick(page, 300)
subs = "Object.values(S.money.subs).filter(Boolean)"

async def part_words(b):
    print('What you type')
    p = await open_app(b, LAPTOP, seed(), NOW)
    R = lambda t: p.evaluate("t => { const o = billRead(t); return [billLike(t), o.name, o.amt, o.cur, o.cyc, o.next, o.trial]; }", t)
    for text, want in {
        'Spotify subscription': [2, 'Spotify', '', 'GBP', None, '', False],
        'spotify subscription £11.99 monthly 28/12': [2, 'Spotify', '11.99', 'GBP', 'm', '2026-12-28', False],
        'rent £650 every month': [2, 'Rent', '650', 'GBP', 'm', None, False],
        'chatgpt $20 a month from 02/01': [2, 'ChatGPT', '20', 'USD', 'm', '2027-01-02', False],
        'Disney+ free trial 31/12': [2, 'Disney+', '', 'GBP', None, '2026-12-31', True],
        'amazon prime 95 pounds yearly': [2, 'Amazon Prime', '95', 'GBP', 'y', '', False],
        'gym membership €25,50 a month': [2, 'Gym membership', '25.50', 'EUR', 'm', '', False],
        'подписка на Spotify 11,99 £ в месяц': [2, 'Spotify', '11.99', 'GBP', 'm', '', False],
        'cancel Spotify subscription': [1], 'отменить подписку Netflix': [1], 'Netflix': [1], 'pay phone bill': [1], 'pay rent': [1],
        'essay due 18/12': [0], 'dentist fri 15:00': [0], 'ask claude about the lab report': [0], 'watch Netflix with Sam tonight': [0], 'buy milk £1.20': [0], 'call mum every week': [0], 'купить молоко': [0], 'read contract law ch 4': [0], 'phone mum': [0], 'phone contract £12 every month': [2, 'Phone contract', '12']}.items():
        got = await R(text); ok(f'“{text}”', all(w is None and i > 1 or got[i] == w for i, w in enumerate(want)), got)
    await type_(p, 'Spotify subscription £11.99 monthly 28/12'); await shot(p, 'bill_type_l'); await layout(p, 'typing a bill, laptop')
    ok('the add box says it’s a payment', 'A payment that comes back' in await p.inner_text('#pv') and '£11.99' in await p.inner_text('#pv'))
    await p.click('[data-act=bl-no]'); await tick(p); ok('“just log it” goes back to spending', 'log it in Money' in await p.inner_text('#pv'), await p.inner_text('#pv'))
    await type_(p, 'cancel Spotify subscription'); ok('cancelling one stays a task', await p.evaluate("!S.qa.bill && !S.qa.life && !document.querySelector('#pv [data-act=bl-qa]')")); await p.press('#qain', 'Enter'); await tick(p, 300)
    ok('and is saved as a task', await p.evaluate("[...S.tasks.values()].some(t => t.title === 'cancel Spotify subscription' || t.title === 'Cancel Spotify subscription')"))
    await type_(p, 'Netflix'); ok('a name alone is only offered', await p.locator('#pv [data-act=bl-qa]').count() == 1 and await p.evaluate("!S.qa.bill")); await p.click('#pv [data-act=bl-qa]'); await tick(p); ok('and opens the form', await p.input_value('#sub-n') == 'Netflix')
    await p.evaluate("closeSheet(), clearQA(), S.addCtx = 'habit', qaSync()"); await type_(p, 'Spotify subscription'); ok('in Habit mode too, it’s a bill and not a habit', await p.evaluate("!!S.qa.bill"))

async def part_flow(b):
    print('One save, one bill, everywhere')
    p = await open_app(b, PHONE, seed(), NOW, native=True)
    await type_(p, 'Spotify subscription'); await shot(p, 'bill_type_p'); await layout(p, 'typing a bill, phone'); await p.click('#qaadd'); await tick(p, 300)
    ok('it asks', await p.input_value('#sub-n') == 'Spotify' and await p.evaluate(subs + ".length") == 0); await shot(p, 'bill_form_p'); await layout(p, 'the form, phone'); await small(p, '#sheet button:not(.chip), #sheet select, #sheet input:not([type=checkbox])', 'the form')
    t = await p.inner_text('#sheet'); ok('price, currency, how often and warning are all there', all(x in t for x in ('Price', '£', '€', '$', 'How often', 'Next payment', 'Warn me')), t)
    await p.fill('#sub-p', '11.99'); await p.fill('#sub-next', '2026-12-28'); await p.select_option('#sub-warn', '2'); await p.click('[data-act=sub-save]'); await tick(p, 500)
    s = await p.evaluate(subs); ok('one save makes one bill and no task', len(s) == 1 and s[0]['p'] == 1199 and s[0]['warn'] == 2 and await p.evaluate("S.tasks.size") == 0, s); ok('the add box is empty again', await p.input_value('#qain') == '')
    await p.click('#toastUndo'); await tick(p, 500); ok('“Show” opens its day', await p.evaluate("S.view + S.day") == 'day2026-12-28'); await p.evaluate("S.unsOpen = true, render()"); await tick(p); ok('it’s on the day', 'Spotify' in await p.inner_text('#uns')); await shot(p, 'bill_day_p'); await layout(p, 'the day, phone')
    await view(p, 'week'); r = await p.inner_text('.blrow'); ok('it’s in Week', 'Spotify' in r and '£11.99' in r, r); await shot(p, 'bill_week_p'); await layout(p, 'Week, phone')
    await view(p, 'month', '2026-12-28'); ok('it’s in Month', await p.locator('.mc[data-d="2026-12-28"] .mbl').count() == 1 and '1 payment' in await p.get_attribute('.mc[data-d="2026-12-28"]', 'aria-label')); await shot(p, 'bill_month_p'); await layout(p, 'Month, phone')
    ok('and next month too', await p.locator('.mc[data-d="2026-12-28"] .mbl').count() == 1); await view(p, 'month', '2027-01-28'); ok('it repeats', await p.locator('.mc[data-d="2027-01-28"] .mbl').count() == 1)
    await view(p, 'week', '2026-12-22'); ok('one already taken shows as paid', 'Paid' in await p.inner_text('.wday:nth-child(2) .blrow') and 'Netflix' in await p.inner_text('.wday:nth-child(2) .blrow'), await p.inner_text('.week'))
    r = await p.evaluate("billRems(Date.now()).map(x => [x.title, x.text, new Date(x.at).toISOString()])"); ok('the phone warns two days before', r and r[0][0] == 'Spotify renews in 2 days' and r[0][2].startswith('2026-12-26T18:00'), r)
    await view(p, 'week', '2026-12-28'); await p.click('.blrow'); await tick(p, 300); await p.fill('#sub-p', '12.99'); await p.fill('#sub-next', '2026-12-30'); await p.click('[data-act=sub-save]'); await tick(p, 500)
    await p.evaluate("lifeGo('money')"); await tick(p, 300); m = await p.inner_text('.lv'); ok('changed in the calendar, changed in Money', '£12.99' in m and 'Renews Wed' in m, m)
    ok('and counted in what’s safe to spend', '£12.99 of payments' in m, m[:300])
    await p.click('[data-act=sub-edit]'); await tick(p, 300); await p.fill('#sub-next', '2026-12-29'); await p.click('[data-act=sub-save]'); await tick(p, 400); await view(p, 'week', '2026-12-28')
    ok('changed in Money, changed in the calendar', 'Spotify' in await p.inner_text('.wday:nth-child(2)') and 'Spotify' not in await p.inner_text('.wday:nth-child(3)'))
    await p.click('.blrow'); await tick(p, 300); await p.click('[data-act=sub-del]'); await tick(p, 400); ok('deleted from the calendar, gone from both', await p.evaluate(subs + ".length") == 0 and await p.locator('.blrow').count() == 0); await p.click('#toastUndo'); await tick(p, 400); ok('undo brings it back', await p.locator('.blrow').count() == 1)
    l = await open_app(b, LAPTOP, await data(p), NOW)
    for v in ('day', 'week', 'month'):
        await view(l, v, '2026-12-29'); await shot(l, f'bill_{v}_l'); await layout(l, v + ', laptop')
    await l.evaluate("lifeGo('money')"); await tick(l); await l.click('[data-act=sub-edit]'); await tick(l); await shot(l, 'bill_form_l'); await layout(l, 'the form, laptop')

async def part_more(b):
    print('Tasks that are bills')
    T = {'a': task('Spotify subscription'), 'b': task('cancel gym membership'), 'c': task('Essay', '2026-12-29'), 'd': task('Phone contract £12 every month', '2026-12-30')}
    p = await open_app(b, PHONE, seed(T), NOW); await p.evaluate("lifeGo('money')"); await tick(p, 300)
    c = p.locator('.sspot').first; t = await c.inner_text(); ok('Money points them out', 'Spotify subscription' in t and 'Phone contract' in t and 'cancel gym' not in t and 'Essay' not in t, t); await c.scroll_into_view_if_needed(); await shot(p, 'bill_tasks_p'); await layout(p, 'tasks that look like bills, phone')
    await p.click('[data-act=bl-task][data-v=d]'); await tick(p, 300); ok('filled in from the task', [await p.input_value('#sub-n'), await p.input_value('#sub-p'), await p.input_value('#sub-next')] == ['Phone contract', '12', '2026-12-30'], [await p.input_value('#sub-n'), await p.input_value('#sub-p'), await p.input_value('#sub-next')])
    await p.click('[data-act=sub-save]'); await tick(p, 400); ok('the task became a bill', await p.evaluate("!S.tasks.has('d')") and await p.evaluate(subs + ".length") == 1); await p.click('#toastUndo'); await tick(p, 400); ok('undo gives the task back', await p.evaluate("S.tasks.has('d') && " + subs + ".length === 0"))
    await p.click('[data-act=bl-keep][data-v=a]'); await tick(p, 300); ok('“keep as a task” is remembered', await p.locator('[data-act=bl-task][data-v=a]').count() == 0 and await p.evaluate("S.tasks.has('a')"))
    await p.evaluate("openForm(S.tasks.get('a'))"); await tick(p, 300); ok('the task’s own page offers it', await p.locator('[data-act=bl-form]').count() == 1); await shot(p, 'bill_taskform_p'); await layout(p, 'the task page, phone')
    await p.click('[data-act=bl-form]'); await tick(p, 300); print('Dollars'); await p.route('https://api.frankfurter.dev/**', lambda r: r.abort()); await p.click('[data-act=bl-cur][data-v=USD]'); await tick(p, 200); await p.fill('#sub-p', '20'); ok('it asks for pounds', await p.locator('#sub-g').count() == 1)
    await p.fill('#sub-next', '2026-12-28'); await p.click('[data-act=sub-save]'); await tick(p, 200); ok('and won’t save without them', await p.evaluate("S.sheet") == 'sub'); errors.clear(); await p.unroute('https://api.frankfurter.dev/**'); await rates(p); await p.click('[data-act=bl-cur][data-v=USD]'); await tick(p, 300); ok('worked out from the rate', await p.input_value('#sub-g') == '15.80'); await shot(p, 'bill_usd_p'); await layout(p, 'dollars, phone')
    await p.click('[data-act=sub-save]'); await tick(p, 400); s = (await p.evaluate(subs))[0]; ok('both prices are kept', [s['p'], s['cp'], s['cur']] == [1580, 2000, 'USD'], s); await view(p, 'week'); ok('the calendar shows dollars', '$20.00' in await p.inner_text('.blrow')); await p.evaluate("lifeGo('money')"); await tick(p); ok('Money shows both', '$20.00' in await p.inner_text('.lv') and '£15.80' in await p.inner_text('.lv'))
    print('Locked'); S1 = {'s1': {'n': 'Spotify', 'p': 1199, 'cyc': 'm', 'day': 28, 'next': '2026-12-28', 'at': 1}}
    q = await open_app(b, PHONE, seed(subs=S1), NOW, native=True, extra="try { localStorage.setItem('vasek.mlock', 'n'); } catch (e) {}"); await view(q, 'week'); r = await q.inner_text('.blrow'); ok('no amounts in the calendar while Money is locked', '11.99' not in r and '•••' in r, r)
    r = await q.evaluate("billRems(Date.now())"); ok('nor in the warning', r and '11.99' not in json.dumps(r, ensure_ascii=False), r)
    print('Money switched off'); q = await open_app(b, PHONE, seed(subs=S1, areas={'money': False}), NOW); await view(q, 'week'); ok('no bills in the calendar', await q.evaluate("areaOn('money')") or await q.locator('.blrow').count() == 0); await type_(q, 'Spotify subscription'); ok('and no questions', await q.evaluate("areaOn('money') || !S.qa.bill"))
    print('Russian')
    for size, n in ((PHONE, 'p'), (LAPTOP, 'l')):
        r = await open_app(b, size, seed({'a': task('Подписка на Spotify')}, S1), NOW, ru=True); await rates(r); await type_(r, 'подписка на Netflix 10,99 £ в месяц'); await shot(r, 'bill_type_ru_' + n); await russian(r, '#pv', 'typing'); await layout(r, 'typing, Russian ' + n); await r.press('#qain', 'Enter'); await tick(r, 300)
        ok('filled in', await r.input_value('#sub-n') == 'Netflix'); await r.click('[data-act=bl-cur][data-v=USD]'); await tick(r, 200); await shot(r, 'bill_form_ru_' + n); await russian(r, '#sheet', 'the form'); await layout(r, 'the form, Russian ' + n); await r.evaluate("closeSheet(), clearQA(), closeAdd()"); await view(r, 'week'); await russian(r, '.week', 'Week'); await layout(r, 'Week, Russian ' + n); await shot(r, 'bill_week_ru_' + n)
        await r.evaluate("lifeGo('money')"); await tick(r, 1500); await settle(r); await russian(r, '.sspot', 'tasks that are bills'); await layout(r, 'Money, Russian ' + n)

async def main():
    which = sys.argv[1:] or ['words', 'flow', 'more']
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        for w in which: await globals()['part_' + w](b)
        await b.close()
    finish()
asyncio.run(main())
