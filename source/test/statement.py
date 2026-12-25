"""Importing a bank statement: reading Excel and CSV files, what's left out, matching what's already logged, nothing twice, undo,
bank details kept out, and with Money encrypted or locked. The files are made here, so no real statement is in the repository.
Usage: python3 test/statement.py [read|flow|more]   (all three without a word; they can run side by side)"""
import asyncio, datetime, io, json, sys, zipfile
from xml.sax.saxutils import escape
import kit
from kit import *
part = sys.argv[1] if len(sys.argv) > 1 else ''
open_app = peek('stmt' + part)
NOW = datetime.datetime(2026, 12, 24, 12, 0)
HEAD = ['Type', 'Product', 'Started Date', 'Completed Date', 'Description', 'Amount', 'Fee', 'Currency', 'State', 'Balance']
IBAN = 'GB29 NWBK 6016 1331 9268 19'
def row(when, what, amt, bal, type='Card Payment', product='Current', fee=0, cur='GBP', state='COMPLETED', done=None):
    return [type, product, when, '' if state == 'PENDING' else (done or when[:10] + ' 23:10:00'), what, amt, fee, cur, state, '' if state == 'PENDING' else bal]
ROWS = [
    row('2026-12-01 09:00:00', 'Payment from STUDENT FINANCE', 1200, 1300, 'Topup'),
    row('2026-12-02 12:14:09', 'Tesco', -8.4, 1291.6), row('2026-12-03 12:20:44', 'Tesco', -3.15, 1288.45),
    row('2026-12-03 18:01:10', 'PRET A MANGER', -6.5, 1281.95),
    row('2026-12-04 08:00:00', 'Transport for London', -1.75, 1280.2), row('2026-12-04 08:00:00', 'Transport for London', -1.75, 1278.45),
    row('2026-12-05 10:00:00', 'Spotify', -11.99, 1266.46),
    row('2026-12-06 11:00:00', 'To Sam Green ' + IBAN + ' 60-16-13', -25, 1241.46, 'Transfer', fee=0.5),
    row('2026-12-07 11:00:00', 'To pocket GBP Holiday from GBP', -100, 1140.96, 'Transfer'),
    row('2026-12-08 11:00:00', 'Exchanged to EUR', -50, 1090.96, 'Exchange'),
    row('2026-12-09 19:30:00', 'Uniqlo', -29.9, 1061.06), row('2026-12-11 19:30:00', 'Uniqlo', 29.9, 1090.96, 'Card Refund'),
    row('2026-12-12 13:00:00', 'Greggs', -4.2, None, state='REVERTED'), row('2026-12-13 13:00:00', 'Boots', -7, 1083.96),
    row('2026-12-14 13:00:00', 'Interest', .12, 50.12, 'Interest', product='Savings'), row('2026-12-15 13:00:00', 'Zara', -20, 80, cur='EUR'),
    row('2026-12-23 20:00:00', 'Odeon Cinemas', -9, None, state='PENDING')]
def csv(rows, sep=',', head=HEAD):
    q = lambda x: '"' + str(x).replace('"', '""') + '"' if sep in str(x) or '"' in str(x) else '' if x is None else str(x)
    return ('\ufeff' + '\r\n'.join(sep.join(q(x) for x in r) for r in [head] + rows) + '\r\n').encode()
def xlsx(rows, head=HEAD, serial=True, shared=True):  # the smallest real .xlsx: zipped sheets, shared words, dates as day numbers
    S, out = [], io.BytesIO()
    def cell(c, r, v):
        ref = 'ABCDEFGHIJ'[c] + str(r)
        if v is None or v == '': return f'<c r="{ref}" s="1"/>' if c == 9 else ''
        if serial and c in (2, 3) and r > 1:
            d = datetime.datetime.strptime(v, '%Y-%m-%d %H:%M:%S') - datetime.datetime(1899, 12, 30); return f'<c r="{ref}" s="2"><v>{d.total_seconds() / 86400!r}</v></c>'
        if isinstance(v, (int, float)): return f'<c r="{ref}"><v>{v}</v></c>'
        if not shared: return f'<c r="{ref}" t="inlineStr"><is><t>{escape(v)}</t></is></c>'
        if v not in S: S.append(v)
        return f'<c r="{ref}" t="s"><v>{S.index(v)}</v></c>'
    ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
    body = ''.join(f'<row r="{i}">' + ''.join(cell(c, i, v) for c, v in enumerate(r)) + '</row>' for i, r in enumerate([head] + rows, 1))
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('[Content_Types].xml', '<Types/>'); z.writestr('xl/worksheets/sheet1.xml', f'<?xml version="1.0" encoding="UTF-8"?><worksheet {ns}><sheetData>{body}</sheetData></worksheet>')
        if shared: z.writestr('xl/sharedStrings.xml', f'<?xml version="1.0" encoding="UTF-8"?><sst {ns}>' + ''.join(f'<si><t xml:space="preserve">{escape(s)}</t></si>' for s in S) + '</sst>')
    return out.getvalue()
def seed(tx=None, bal=True, subs=None, **s):
    m = {'subs': subs or {}, 'learn': {}}
    if bal: m.update(bal={'p': 60000, 'd': '2026-12-22', 'at': ms(2026, 12, 22, 9)}, pay={'d': '2027-01-15', 'p': 350000})
    return {U + '/planner': planner(**s), U + '/money': m, U + '/money/months/2026-12': {'tx': tx or {}}}
async def give(p, data, name='account-statement.xlsx'):
    await p.set_input_files('#rx-file', {'name': name, 'mimeType': 'application/octet-stream', 'buffer': data})
    for _ in range(40):
        await tick(p, 100)
        if await p.evaluate("!S.stm || S.stm.step !== 'read'"): break
async def start(p): await p.evaluate("lifeGo('money')"); await tick(p); await p.locator('[data-act=rx-open]').first.click(); await tick(p, 300)
async def add(p):
    await p.click('[data-act=rx-add]')
    for _ in range(40):
        await tick(p, 100)
        if await p.evaluate("!S.stm"): break
TX = "allTx().map(t => [t.d, t.k, t.p, t.c, t.n]).reverse()"

async def part_read(b):
    print('Reading the file')
    p = await open_app(b, LAPTOP, seed(), NOW)
    R = lambda L: p.evaluate("L => { const r = stRead([L]); return { n: r.rows.map(x => [x.d, 0, x.k, x.p, x.c, x.n, x.own]), skip: r.skip, bal: r.bal, rv: r.rows.map(x => x.rv) }; }", L)
    r = await R([HEAD] + ROWS); n = {x[5]: x for x in r['n']}
    ok('thirteen finished payments in pounds', len(r['n']) == 13, r['n'])
    ok('left out: one waiting, one returned, one in euros, one in savings', r['skip'] == {'wait': 2, 'cur': {'EUR': 1}, 'pot': 1, 'bad': 0}, r['skip'])
    ok('categories are guessed', [n[k][4] for k in ('Tesco', 'Pret A Manger', 'Transport for London', 'Spotify', 'Boots', 'Uniqlo')] == ['groc', 'eat', 'trans', 'subs', 'health', 'in'], n)
    ok('a fee is part of the price', n['To Sam Green'][3] == 2550, n); ok('the account number and sort code are gone', not any('NWBK' in x[5] or '60-16' in x[5] or '9268' in x[5] for x in r['n']), n)
    ok('moves between your own accounts are marked', [x[5] for x in r['n'] if x[6]] == ['To pocket GBP Holiday from GBP', 'Exchanged to EUR'], r['n'])
    ok('two identical taps in the same second are two payments', len(set(r['rv'])) == 13); ok('the last balance is found', r['bal']['p'] == 108396 and r['bal']['d'] == '2026-12-13', r['bal'])
    safe = lambda s: p.evaluate("stSafe", s)
    for s, want in {'To Anna Petrova DE89 3704 0044 0532 0130 00': 'To Anna Petrova', 'Payment from J SMITH 12-34-56 12345678': 'Payment from J SMITH', 'TESCO STORES 6123': 'TESCO STORES 6123', 'Card *1234 Amazon': 'Card Amazon', '7-Eleven': '7-Eleven', 'Studio 54': 'Studio 54', 'GB29NWBK60161331926819': '', 'Payment ref 0012345678': 'Payment'}.items(): got = await safe(s); ok(f'“{s}” keeps “{want}”', got == want, got)
    P = lambda v: p.evaluate("stPence", v)
    ok('amounts in every shape', [await P(x) for x in (-12.5, '1,204.10', '1.204,10', '£8.40', '−3.15', '', 'abc')] == [-1250, 120410, 120410, 840, -315, None, None])
    W = lambda v: p.evaluate("stWhen", v)
    ok('dates in every shape', [(x or {}).get('d', '') + ' ' + (x or {}).get('t', '') for x in [await W(v) for v in ('2026-12-03 18:22:10', 46359.7653, '03/12/2026 18:22', 'yesterday')]] == ['2026-12-03 18:22', '2026-12-03 18:22', '2026-12-03 18:22', ' '], [await W(v) for v in ('2026-12-03 18:22:10', 46359.7653, '03/12/2026 18:22')])
    await start(p)
    want = r['rv']
    for name, data in {'Excel, dates as numbers': xlsx(ROWS), 'Excel, dates as words': xlsx(ROWS, serial=False), 'Excel, words inside the sheet': xlsx(ROWS, shared=False), 'CSV': csv(ROWS), 'CSV with semicolons': csv(ROWS, ';')}.items():
        await p.evaluate("stOpen()"); await give(p, data); ok(name + ' reads the same', await p.evaluate("S.stm.step === 'check' && S.stm.rows.map(r => r.rv)") == want, await p.evaluate("[S.stm.step, S.stm.err]"))
    await p.evaluate("stOpen()"); await give(p, csv(ROWS, head=['Тип', 'Продукт', 'Начало', 'Завершено', 'Описание', 'Сумма', 'Комиссия', 'Валюта', 'Состояние', 'Остаток'])); ok('headings in another language', await p.evaluate("S.stm.step === 'check' && S.stm.rows.map(r => r.rv)") == want, await p.evaluate("[S.stm.step, S.stm.err]"))
    for name, data, say in [('a PDF', b'%PDF-1.7 abc', 'choose Excel'), ('an old .xls', b'\xd0\xcf\x11\xe0abcd', 'older kind'), ('some other sheet', csv([['a', 'b']], head=['Name', 'Age']), 'doesn’t look like'), ('a photo', b'\x89PNG....' * 50, 'doesn’t look like'), ('a broken Excel file', b'PK\x03\x04' + b'x' * 200, 'couldn’t open'),
                            ('only euros', csv([ROWS[15]]), 'isn’t in pounds'), ('nothing finished', csv([ROWS[16]]), 'no finished payments'), ('an empty file', b'', 'doesn’t look like')]:
        await p.evaluate("stOpen()"); await give(p, data); t = await p.inner_text('#sheet'); ok(name + ' is explained', say in t, t[-400:])
    await shot(p, 'stmt_err_l'); await layout(p, 'a file it can’t read')

async def part_flow(b):
    print('Importing on the phone')
    tx = {'a1': {'k': 'out', 'p': 840, 'c': 'groc', 'n': 'Tesco', 'd': '2026-12-02', 'at': ms(2026, 12, 2, 12, 30)}, 'cp9': {'k': 'out', 'p': 650, 'c': 'eat', 'n': 'Pret', 'd': '2026-12-03', 'at': ms(2026, 12, 3, 18, 1)}, 'z1': {'k': 'out', 'p': 500, 'c': 'other', 'n': 'Cash', 'd': '2026-12-10', 'at': 5},
          'sn120261204': {'k': 'out', 'p': 1199, 'c': 'subs', 'n': 'Spotify', 'd': '2026-12-04', 'at': 6, 's': 'n1'}}
    p = await open_app(b, PHONE, seed(tx, subs={'n1': {'n': 'Spotify', 'p': 1199, 'cyc': 'm', 'next': '2027-01-04'}}), NOW, native=True)
    await start(p); t = await p.inner_text('#sheet'); ok('it says where to find it in the bank’s app', all(x in t for x in ('More (…)', 'Statement', 'Excel', 'Generate'))); await shot(p, 'stmt_pick_p'); await layout(p, 'where to find it, phone')
    ok('any file can be picked, so Samsung doesn’t grey it out', await p.get_attribute('#rx-file', 'accept') is None)
    await give(p, xlsx(ROWS)); t = await p.inner_text('#sheet'); await shot(p, 'stmt_check_p'); await layout(p, 'the check, phone'); await small(p, '#sheet button, #sheet select, #sheet label.tog, #sheet summary', 'the check')
    ok('three are already in Dingus', await p.evaluate("S.stm.rows.filter(r => r.st === 'had').map(r => r.n)") == ['Tesco', 'Pret A Manger', 'Spotify'], await p.evaluate("S.stm.rows.map(r => [r.n, r.st])"))
    ok('eight new ones, own moves off', '8 new payments' in t and 'Between your own accounts' in t and await p.evaluate("stGroups(S.stm).find(g => g.own).on") is False, t); ok('it says what was left out', 'Left out: 2 not finished yet, or returned, 1 in EUR, 1 in savings or pockets.' in t, t[-500:])
    ok('no account number on screen', 'NWBK' not in t); ok('nothing is saved yet', await p.evaluate("allTx().length") == 4)
    await p.evaluate("document.querySelector('#sheet').scrollTop = 1e4"); await shot(p, 'stmt_check2_p')
    await p.select_option('select[data-stc="out|to sam green"]', 'out'); before = await p.evaluate("balanceNow()"); await add(p); T = await p.evaluate(TX); await shot(p, 'stmt_done_p'); await layout(p, 'Money afterwards, phone')
    ok('eight were added', len(T) == 12 and '8 payments added' in await p.inner_text('.toast'), T); ok('in the category you picked', ['2026-12-06', 'out', 2550, 'out', 'To Sam Green'] in T, T); ok('older payments don’t change the balance you typed', await p.evaluate("balanceNow()") == before)
    ok('the refund came in as money', ['2026-12-11', 'in', 2990, 'in', 'Uniqlo'] in T, T); ok('the shape of the file isn’t kept', 'NWBK' not in json.dumps(await data(p)) and '9268' not in json.dumps(await data(p)))
    ok('a safety copy was saved first', await p.evaluate("cpList().then(L => L.some(c => c.why === 'before'))") if await p.evaluate("typeof cpList === 'function'") else True)
    await start(p); t = await p.inner_text('#sheet'); ok('the import is listed, with an undo', '8 payments' in t and 'Undo' in t, t); await shot(p, 'stmt_past_p'); await layout(p, 'earlier imports, phone')
    await give(p, csv(ROWS), 'same.csv'); t = await p.inner_text('#sheet'); ok('the same statement again adds nothing', 'Between your own accounts' in t and 'Nothing new here' in t and await p.evaluate("S.stm.rows.filter(r => r.st === 'new' && !r.own).length") == 0, t); await shot(p, 'stmt_again_p')
    more = ROWS[9:] + [row('2026-12-20 10:00:00', 'Lidl', -12, 1071.96)]; await p.evaluate("stOpen()"); await give(p, csv(more)); ok('a later statement that overlaps adds only what’s new', await p.evaluate("S.stm.rows.filter(r => r.st === 'new' && !r.own).map(r => r.n)") == ['Lidl']); await add(p)
    await p.evaluate("openSpend(allTx().find(t => t.n === 'Lidl'))"); await tick(p); await p.fill('#m-note', 'Lidl and sweets'); await p.evaluate("spendSave()"); await tick(p); await p.evaluate("stOpen()"); await give(p, csv(more)); ok('one you edited isn’t added again either', await p.evaluate("S.stm.rows.filter(r => r.st === 'new' && !r.own).length") == 0)
    await p.evaluate("stOpen()"); await tick(p); await p.locator('[data-act=rx-undo]').last.click(); await tick(p, 500); T = await p.evaluate(TX); ok('undoing the first import takes out just that one', sorted(x[4] for x in T) == ['Cash', 'Lidl and sweets', 'Pret', 'Spotify', 'Tesco'], T); ok('what you logged yourself is as it was', await p.evaluate("allTx().filter(t => t.rm || (t.rv && !t.im)).length") == 0)
    await give(p, csv(ROWS)); ok('and it can be imported again', await p.evaluate("S.stm.rows.filter(r => r.st === 'new' && !r.own).length") == 8)

async def part_more(b):
    print('First set-up, bills, captures, locked, Russian')
    p = await open_app(b, LAPTOP, seed(bal=False, subs={'r1': {'n': 'Rent', 'p': 65000, 'cyc': 'm', 'next': '2026-12-28'}}), NOW)
    rows = [row('2026-12-20 09:00:00', 'Tesco', -10, 900), row('2026-11-28 09:00:00', 'RENT', -650, 910), row('2026-12-24 09:00:00', 'Rent', -650, 250, 'Transfer', done='2026-12-24 09:00:05')]
    await p.evaluate("lifeGo('money')"); await tick(p); await shot(p, 'stmt_empty_l'); await start(p); await give(p, xlsx(rows)); t = await p.inner_text('#sheet'); await shot(p, 'stmt_check_l'); await layout(p, 'the check, laptop')
    ok('it offers the balance, on when you have none', 'Set my balance to £250' in t and await p.is_checked('#rx-bal'), t); ok('it knows your rent', 'subscription' in t); await add(p)
    ok('the balance is set, and what it includes isn’t taken off twice', await p.evaluate("balanceNow()") == 25000, await p.evaluate("[balanceNow(), M().bal]")); ok('the bill moved to next month', await p.evaluate("M().subs.r1.next") == '2027-01-28', await p.evaluate("M().subs.r1")); ok('last month’s rent stays last month’s', await p.evaluate("allTx().filter(t => t.s === 'r1').map(t => t.d)") == ['2026-12-24', '2026-11-28'])
    await p.click('#toastUndo'); await tick(p, 500); ok('one tap undoes all of it', await p.evaluate("[allTx().length, M().bal, M().subs.r1.next]") == [0, None, '2026-12-28'], await p.evaluate("[allTx().length, M().bal, M().subs.r1]"))
    # a balance you typed later wins over the import's
    await start(p); await give(p, xlsx(rows)); await add(p); await p.evaluate("openMoneySetup()"); await tick(p); await p.evaluate("(S.lsh.bal = '300', msetupSave())"); await tick(p); await p.evaluate("stUndo(stPast()[0].im)"); await tick(p); ok('undoing leaves a balance you typed afterwards', await p.evaluate("M().bal.p") == 30000, await p.evaluate("M().bal"))
    p = await open_app(b, PHONE, seed({}, bank=True), NOW, native=True); await p.evaluate("(S.caps = [{ id: 'c1', p: 1000, who: 'TESCO', at: new Date('2026-12-20T09:00:02').getTime() }, { id: 'c2', p: 333, who: 'Boots', at: Date.now() }], render())"); await tick(p)
    await start(p); await give(p, xlsx(rows[:1])); await add(p); ok('a payment waiting for “Log it” is ticked off by the statement', await p.evaluate("S.caps.map(c => c.id)") == ['c2'])
    await p.evaluate("(S.caps = [{ id: 'c3', p: 1000, who: 'TESCO', at: new Date('2026-12-20T09:00:02').getTime() }], capLog('c3'))"); await tick(p); ok('and can’t be logged a second time', await p.evaluate("allTx().length") == 1)
    p = await open_app(b, PHONE, seed({'q': {'k': 'out', 'p': 100, 'c': 'other', 'n': 'Tea', 'd': '2026-12-23', 'at': 5}}), NOW, native=True, ru=True); await start(p); await shot(p, 'stmt_pick_ru'); await russian(p, '#sheet', 'where to find it'); await layout(p, 'where to find it, Russian')
    await give(p, xlsx(ROWS)); await shot(p, 'stmt_check_ru'); await russian(p, '#sheet', 'the check'); await layout(p, 'the check, Russian'); await add(p); ok('done in Russian', 'Добавлено платежей: 11' in await p.inner_text('.toast'), await p.inner_text('.toast'))
    await start(p); await russian(p, '#sheet', 'earlier imports'); await layout(p, 'earlier imports, Russian')
    p = await open_app(b, (1366, 768), seed(), NOW); await start(p); await shot(p, 'stmt_pick_l'); await layout(p, 'where to find it, laptop'); big = [row(f'2026-{m:02d}-{d:02d} {h:02d}:00:00', f'Shop {chr(65 + (d * h) % 26)}{chr(65 + d % 26)}x', -1 - d / 100, 5) for m in range(1, 13) for d in range(1, 24) for h in range(8, 20)]
    await give(p, xlsx(big)); ok('a whole year reads fine', await p.evaluate("S.stm.rows.length") == len(big)); await add(p); ok('and is added', await p.evaluate("allTx().length") == len(big), await p.evaluate("allTx().length")); await p.click('#toastUndo'); await tick(p, 600); ok('and undone', await p.evaluate("allTx().length") == 0)

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        for k, f in {'read': part_read, 'flow': part_flow, 'more': part_more}.items():
            if part in ('', k): await f(b)
        await b.close()
    finish()
asyncio.run(main())
