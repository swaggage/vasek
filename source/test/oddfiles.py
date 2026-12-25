"""Bank files that aren't tidy: refunds, several currencies, the same payment twice, payments still waiting, and broken headings,
dates and quotes. The rule: a line is added once, or it's counted under "Left out", or the file is refused. Never quietly lost.
The ordinary route (Excel, undo, privacy) is in statement.py.
Usage: python3 test/oddfiles.py"""
import asyncio, datetime, json
from kit import *
open_app = peek('oddfiles'); NOW = datetime.datetime(2026, 12, 24, 12, 0); M12 = U + '/money/months/2026-12'
HEAD = ['Type', 'Product', 'Started Date', 'Completed Date', 'Description', 'Amount', 'Fee', 'Currency', 'State', 'Balance']
def row(when, what, amt, bal=100, type='Card Payment', product='Current', fee='0.00', cur='GBP', state='COMPLETED', done=None): return [type, product, when, ('' if state == 'PENDING' else when) if done is None else done, what, f'{amt:.2f}' if isinstance(amt, (int, float)) else amt, fee, cur, state, bal]
def csv(rows, head=HEAD, sep=',', nl='\r\n', top=()): q = lambda x: '"' + str(x).replace('"', '""') + '"' if sep in str(x) or '"' in str(x) or '\n' in str(x) else str(x); return nl.join([*top] + [sep.join(q(x) for x in r) for r in ([head] if head else []) + rows]) + nl
def seed(tx=None, subs=None, bal=True): m = {'subs': subs or {}, 'learn': {}}; bal and m.update(bal={'p': 60000, 'd': '2026-12-22', 'at': ms(2026, 12, 22, 9)}, pay={'d': '2027-01-15', 'p': 350000}); return {U + '/planner': planner(), U + '/money': m, M12: {'tx': tx or {}}}
READ = "t => { try { const r = stRead([csvRows(t)]); return { L: r.rows.map(x => [x.d, x.k, x.p, x.n, x.own]), skip: r.skip, bal: r.bal && r.bal.p, rv: r.rows.map(x => x.rv) }; } catch (e) { return { err: e.st || String(e) }; } }"
async def give(p, text, name='account-statement.csv'):
    await p.evaluate("lifeGo('money')"); await tick(p); await p.locator('[data-act=rx-open]').first.click(); await tick(p, 300); await p.set_input_files('#rx-file', {'name': name, 'mimeType': 'text/csv', 'buffer': text if isinstance(text, bytes) else text.encode()})
    for _ in range(40):
        await tick(p, 100)
        if await p.evaluate("!S.stm || S.stm.step !== 'read'"): break
    return await p.inner_text('#sheet')
async def add(p):
    await p.click('[data-act=rx-add]')
    for _ in range(40):
        await tick(p, 100)
        if await p.evaluate("!S.stm"): break
TX = "allTx().map(t => [t.d, t.k, t.p, t.n]).sort()"

async def reading(b):
    p = await open_app(b, LAPTOP, seed(), NOW); R = lambda t: p.evaluate(READ, t); names = lambda r: [x[3] for x in r.get('L', [])]
    print('Refunds'); r = await R(csv([row('2026-12-09 19:30:00', 'Uniqlo', -29.9), row('2026-12-11 10:00:00', 'Uniqlo', 29.9, type='Card Refund'), row('2026-12-12 10:00:00', 'Uniqlo', 10, type='Card Refund'), row('2026-12-13 10:00:00', 'Zara', -40, state='REVERTED'), row('2026-12-13 11:00:00', 'Zara', -5, state='DECLINED'), row('2026-12-14 09:00:00', 'Refund fee', 20, fee='0.50')]))
    ok('a refund is money in, a part refund too', [x[1:4] for x in r['L']] == [['out', 2990, 'Uniqlo'], ['in', 2990, 'Uniqlo'], ['in', 1000, 'Uniqlo'], ['in', 1950, 'Refund fee']], r); ok('returned and declined payments never count', r['skip']['wait'] == 2, r['skip'])
    print('Several currencies'); r = await R(csv([row('2026-12-01 09:00:00', 'Tesco', -8.4, 91.6), row('2026-12-02 09:00:00', 'Zara', -20, 480, cur='EUR'), row('2026-12-02 10:00:00', 'Uber', -9, 70, cur='usd '), row('2026-12-03 09:00:00', 'Lidl', -3, 88.6, cur=' gbp'), row('2026-12-04 09:00:00', 'Aldi', -2, 478, cur='EUR'), row('2026-12-04 10:00:00', 'Exchanged to EUR', -50, 38.6, type='Exchange')]))
    ok('only pounds are added, the rest are counted by currency', names(r) == ['Tesco', 'Lidl', 'Exchanged to EUR'] and r['skip']['cur'] == {'EUR': 2, 'USD': 1}, r); ok('the balance is the pounds one', r['bal'] == 3860, r['bal']); ok('changing money is marked as your own', r['L'][2][4] is True, r['L'])
    print('Still waiting'); r = await R(csv([row('2026-12-22 09:00:00', 'Odeon', -9, state='PENDING'), row('2026-12-22 10:00:00', 'Greggs', -2, done=''), row('2026-12-22 11:00:00', 'Boots', -7, 55)])); ok('pending, or without a finished date: left out and counted', names(r) == ['Boots'] and r['skip']['wait'] == 2 and r['bal'] == 5500, r)
    print('The same payment twice'); two = [row('2026-12-04 08:00:00', 'TfL', -1.75), row('2026-12-04 08:00:00', 'TfL', -1.75)]; r = await R(csv(two)); r2 = await R(csv([row('2026-12-03 08:00:00', 'Lidl', -4)] + two + [row('2026-12-05 08:00:00', 'Lidl', -4)])); ok('two taps in one minute are two payments, with the same marks in another file', len(set(r['rv'])) == 2 and set(r['rv']) <= set(r2['rv']) and len(set(r2['rv'])) == 4, (r, r2))
    print('Headings'); good = [row('2026-12-01 09:00:00', 'Tesco', -8.4), row('2026-12-02 09:00:00', 'Lidl', -3)]
    order = [9, 4, 5, 3, 2, 7, 8, 0, 1, 6]; mixed = csv([[r[i] for i in order] + ['x'] for r in good], [HEAD[i].upper() for i in order] + ['Notes'])
    for why, t in [('capitals, another order, one more column', mixed), ('semicolons', csv(good, sep=';')), ('tabs', csv(good, sep='\t')), ('a mark at the start (BOM)', '\ufeff' + csv(good)), ('spaces around them', csv(good, [' ' + h + ' ' for h in HEAD])), ('plain line ends', csv(good, nl='\n')), ('a title and an empty line first', csv(good, top=['Account statement', ''])),
                   ('another language', csv([[*r[:8], 'ВЫПОЛНЕНО', r[9]] for r in good], ['Тип', 'Продукт', 'Дата начала', 'Дата выполнения', 'Описание', 'Сумма', 'Комиссия', 'Валюта', 'Состояние', 'Остаток']))]: r = await R(t); ok('read with ' + why, names(r) == ['Tesco', 'Lidl'], r)
    for why, t in [('no headings', csv(good, None)), ('no amount', csv([r[:5] + r[6:] for r in good], HEAD[:5] + HEAD[6:])), ('misspelt headings', csv(good, ['Tipe', 'Prodct', 'Date', 'Date 2', 'Text', 'Amnt', 'F', 'C', 'S', 'B'])), ('nothing in it', ''), ('something else', 'Name,Age\nJo,20\n')]:
        r = await R(t); head_ok = r.get('err') == 'kind' if why not in ('no headings', 'misspelt headings') else names(r) == ['Tesco', 'Lidl']; ok(('refused, not guessed: ' if r.get('err') else 'every line is still read: ') + why, head_ok, r)
    r = await R(csv(good + [HEAD] + good[:1])); ok('two files stuck together: the second headings are counted as unreadable', len(r['L']) == 3 and r['skip']['bad'] == 1, r); r = await R(csv([])); ok('headings and nothing else: nothing to add', r.get('L') == [], r)
    print('Broken lines'); r = await R(csv([row('2026-13-45 09:00:00', 'Month 13', -1), row('31/02/2026 09:00', 'No such day', -1), row('2026-12-01 09:00:00', 'Words', 'abc'), row('', 'No date', -1, done=''), row('2026-12-01 09:00:00', 'Nothing', ''), good[1], ['Card Payment', 'Current', '2026-12-05 09:00:00']]))
    ok('impossible dates and amounts are counted, not added', names(r) == ['Lidl'] and r['skip']['bad'] == 6, r); odd = ','.join(map(str, row('2026-12-01 09:00:00', '12" Pizza Co', -8.4))); r = await R(csv([good[0]]) + odd + '\r\n' + csv(good[1:], None)); ok('a stray " in a name doesn’t swallow the lines after it', sorted(names(r)) == ['12" Pizza Co', 'Lidl', 'Tesco'], r)
    cut = csv(good) + 'Card Payment,Current,2026-12-05 09:00:00,2026-12-05 09:00:00,"Half a li\r\n' + csv([row('2026-12-06 09:00:00', 'Aldi', -2)], None); r = await R(cut); ok('a file cut off inside quotes is refused, not half read', r.get('err') == 'file', r); r = await R(csv([row('2026-12-01 09:00:00', 'Joe’s "Best", Café\nLondon', -8.4), good[1]])); ok('commas, quotes and line breaks inside a name are fine', len(r['L']) == 2 and r['L'][0][2] == 840, r); await p.context.close()

async def adding(b):
    print('Through the sheet'); L1 = [row('2026-12-01 09:00:00', 'Tesco', -8.4, 91.6), row('2026-12-04 08:00:00', 'TfL', -1.75, 89.85), row('2026-12-04 08:00:00', 'TfL', -1.75, 88.1), row('2026-12-09 19:30:00', 'Uniqlo', -29.9, 58.2), row('2026-12-11 19:30:00', 'Uniqlo', 29.9, 88.1, type='Card Refund'), row('2026-12-12 09:00:00', 'Zara', -20, 480, cur='EUR'), row('2026-12-23 20:00:00', 'Odeon', -9, state='PENDING')]
    p = await open_app(b, PHONE, seed({'hand': {'k': 'out', 'p': 175, 'c': 'trans', 'n': 'TfL', 'd': '2026-12-04', 'at': ms(2026, 12, 4, 8)}}), NOW, native=True); t = await give(p, csv(L1)); ok('says what is left out', 'Left out: 1 not finished yet, or returned, 1 in EUR' in t, t[-400:]); ok('one of two taps was already logged by hand: one is new', 'Already in Dingus' in t, t); await shot(p, 'oddfiles_p'); await layout(p, 'the import, phone'); await add(p); T = await p.evaluate(TX)
    want = sorted([['2026-12-01', 'out', 840, 'Tesco'], ['2026-12-04', 'out', 175, 'TfL'], ['2026-12-04', 'out', 175, 'TfL'], ['2026-12-09', 'out', 2990, 'Uniqlo'], ['2026-12-11', 'in', 2990, 'Uniqlo']]); ok('every finished pound payment is there once', T == want, T)
    L2 = L1[2:-1] + [row('2026-12-23 20:00:00', 'Odeon', -9, 79.1), row('2026-12-24 09:00:00', 'Greggs', -2.1, 77)]; t = await give(p, csv(L2, sep=';')); ok('a later, overlapping file: only the two new ones', '2 new payments' in t, t); await add(p); T = await p.evaluate(TX); ok('the one that was waiting is added once, when it’s finished', T == sorted(want + [['2026-12-23', 'out', 900, 'Odeon'], ['2026-12-24', 'out', 210, 'Greggs']]), T)
    before = await data(p)
    for n, L in (('first', L1), ('second', L2)): t = await give(p, csv(L)); ok(f'the {n} file again: nothing new', 'Nothing new here' in t, t); await p.evaluate("closeSheet()"); await tick(p)
    ok('and nothing was saved by looking', before == await data(p)); ok('months exist only for real dates', all(k[-7:] in ('2026-12',) for k in before if '/money/months/' in k), [k for k in before if '/months/' in k]); await p.context.close()
    p = await open_app(b, PHONE, seed(), NOW, native=True, ru=True); t = await give(p, csv([row('2026-12-12 09:00:00', 'Zara', -20, 480, cur='EUR')])); ok('only euros: it says to choose the pounds account', 'в фунтах' in t, t); await russian(p, '#sheet', 'the message'); await p.evaluate("closeSheet()"); await tick(p); t = await give(p, 'Name,Age\nJo,20\n'); await p.evaluate("closeSheet()"); await tick(p); ok('something else: says so', 'не похоже' in t, t); ok('nothing was added', await p.evaluate("allTx().length") == 0); await p.context.close()
async def main():
    async with async_playwright() as pw: b = await pw.chromium.launch(); await asyncio.gather(reading(b), adding(b)); await b.close()
    finish()
asyncio.run(main())
