"""The eight features of 24/12/2026 (pull requests 18 to 25) side by side: evening check, night sky, swap exercise, can I afford it,
price rises, exam runway, lion's trail and the cat's scarf. Each at phone and laptop size, in English and Russian, with an ordinary
day, the unluckiest names and sums, hostile text (HTML in every name) and nothing at all. Then every button on them is pressed.
Usage: python3 test/newscreens.py [shots]   ("shots" also saves a picture of each in shots/new_*.png)"""
import ast, asyncio, datetime, json, re, sys
from kit import *
open_app = peek('newscreens'); SHOTS = 'shots' in sys.argv; P = U + '/planner'; NOW = datetime.datetime(2026, 12, 24, 21, 30); D0 = datetime.date(2026, 12, 24)
W = (ROOT / 'test' / 'worst.py').read_text(); PROBE = re.search(r'^PROBE = """(.*?)"""$', W, re.S | re.M).group(1).replace('\\\\', '\\'); MAY = re.search(r"^MAY = r'(.*)'$", W, re.M).group(1)
def day(i): return str(D0 - datetime.timedelta(days=i))
def at(i, h, m=0): d = D0 - datetime.timedelta(days=i); return ms(d.year, d.month, d.day, h, m)
def seed(n, big=1, late=20):  # n(what) gives the name of a thing; big makes the sums huge
    N = {day(i): {'bed': at(i + 1, 23) + (i * 37 % 11) * late * 60000, 'wake': at(i, 7) + (i * 23 % 7) * late * 40000, 'q': 1 + i % 5, 'chk': True, 'lat': i, 'awn': i % 3} for i in range(28)}
    study = {f'{P}/tasks/r{i}': task('Study: ' + n('exam'), f'2026-12-{16 + i}', start='10:30', duration=50, rw='x', done=i < 5) for i in range(14)}
    return {P: planner(trips={'prep': 45, 'm': {'c:u': 25}}, home={'chips': ['left', 'bill', 'tasks']}), P + '/tasks/t': task(n('task'), '2026-12-25', start='08:00', duration=30), **study,
        U + '/sleep': {'schema': 1, 'alarms': {'a1': {'t': '08:30', 'on': True, 'days': [1, 2, 3, 4, 5], 'label': n('alarm'), 'chk': 0}}, 'nights': N},
        U + '/ext': {'cals': {'u': {'n': n('cal'), 'on': True, 'at': 1, 'u': ''}}, 'ev': {'u': [[at(-1, 9), at(-1, 11), n('lecture'), n('place'), 0]] + [[at(i, 10), at(i, 12), n('lecture'), '', 0] for i in range(10)]}},
        U + '/me': {'days': {}, 'weeks': {}, 'cd': {'x': {'n': n('exam'), 'd': '2027-01-08', 't': '09:00', 'h': 1200 * big, 'len': 50, 'max': 240, 'from': '2026-12-15'}}},
        U + '/money': {'bal': {'p': 50000 * big, 'd': '2026-12-24', 'at': 1}, 'pay': {'d': '2027-01-13', 'p': 90000 * big}, 'learn': {}, 'buys': {'b1': {'n': n('buy'), 'p': 8000 * big, 'd': '2026-12-28', 'at': 1}}, 'subs': {'s': {'n': n('sub'), 'p': 1199 * big, 'cyc': 'm', 'day': 20, 'next': '2027-01-20', 'c': 'subs', 'at': 1}, 'k': {'n': n('rent'), 'p': 10000 * big, 'cyc': 'm', 'day': 30, 'next': '2026-12-30', 'c': 'bills', 'at': 1}}},
        U + '/money/months/2026-12': {'tx': {'x1': {'k': 'out', 'p': 1399 * big, 'c': 'subs', 'n': n('sub'), 'd': '2026-12-20', 'at': 1}, **{f'd{i}': {'k': 'out', 'p': 900 * big, 'c': 'eat', 'n': n('shop'), 'd': f'2026-12-{i:02d}', 'at': i} for i in range(1, 24)}}},
        U + '/shop': {'items': {'i': {'n': n('item'), 'q': 1, 'c': 'other', 'p': 700 * big, 'at': 1}}, 'hist': {}, 'cards': {}, 'usual': ''}, U + '/focuslog': {'days': {day(i): {f's{i}': 50} for i in range(8)}, 'tags': {}, 'at': {f's{i}': at(i, 14) for i in range(8)}},
        U + '/gym': {'plans': {'p1': {'n': n('plan'), 'at': 1, 'ex': [{'x': 'bench', 'sets': 3, 'rest': 90}, {'x': 'c1', 'sets': 3, 'rest': 60}, {'x': 'ohp', 'sets': 3, 'rest': 60}]}}, 'custom': {'c1': {'n': n('exercise'), 'g': 'Chest'}, 'c2': {'n': n('exercise') + ' 2', 'g': 'Chest'}}, 'live': None},
        U + '/gym/months/2026-12': {'w': {f'w{i}': {'n': n('plan'), 's': at(i, 18), 'e': at(i, 19), 'v': 1, 'pr': 0, 'plan': 'p1', 'ex': [{'x': 'c2', 'sets': [{'w': 24, 'r': 8}] * 3}, {'x': 'fly', 'sets': [{'w': 12, 'r': 10}] * 3}]} for i in (2, 5, 9)}}}
EN = {'exam': 'Micro exam', 'task': 'Dentist', 'alarm': 'Up', 'cal': 'Uni timetable', 'lecture': 'Micro lecture', 'place': 'Arts Building, LT1', 'buy': 'Trainers', 'sub': 'Spotify', 'rent': 'Rent', 'shop': 'Coffee', 'item': 'Milk', 'plan': 'Push', 'exercise': 'Machine press'}
RU = {'exam': 'Экзамен', 'task': 'Стоматолог', 'alarm': 'Подъём', 'cal': 'Расписание', 'lecture': 'Лекция', 'place': 'Корпус 2', 'buy': 'Кроссовки', 'sub': 'Яндекс', 'rent': 'Аренда', 'shop': 'Кофе', 'item': 'Молоко', 'plan': 'Грудь', 'exercise': 'Жим в тренажёре'}
LONG = {'exam': 'Quantitative microeconomics final examination, sports hall B', 'lecture': 'MOD101101 Intermediate Quantitative Microeconomics Workshop (Group 14B)', 'place': 'https://moodle.example.ac.uk/mod/assign/view.php?id=2481937&action=editsubmission', 'buy': 'Benachrichtigungseinstellungen👩🏽‍💻trainers', 'sub': 'RINDFLEISCHETIKETTIERUNGSUEBERWACHUNG*PRO', 'exercise': 'Single-arm half-kneeling landmine press with a three second pause', 'task': 'اختبار الاقتصاد الجزئي النهائي في القاعة الرياضية الكبيرة', 'item': 'Organic gluten-free wholemeal sourdough bread, thick sliced'}
WALL = 'https://moodle.example.ac.uk/mod/assign/view.php?id=2481937&action=editsubmission'.replace('/', '_').replace('?', '_').replace('-', '_')  # nowhere to break it
EVIL = '<img src=x onerror="window.__xss=1">\'"&lt;b&gt;</button><svg onload=window.__xss=2>`${1}'
KINDS = {'day': lambda ru: seed((RU if ru else EN).get), 'worst': lambda ru: seed(lambda k: LONG.get(k, 'Benachrichtigungseinstellungen und Sicherheitsüberprüfung'), 9000, 55), 'wall': lambda ru: seed(lambda k: k + WALL), 'evil': lambda ru: seed(lambda k: k + EVIL), 'empty': lambda ru: {P: planner()}}
PAST = """(() => { const out = []; document.querySelectorAll('main .card, main .hc, #sheet').forEach(c => { if (!c.getClientRects().length) return; const s = getComputedStyle(c), R = c.getBoundingClientRect().right - parseFloat(s.paddingRight) / 2; const w = document.createTreeWalker(c, 4); let n;
  while ((n = w.nextNode())) { if (!n.nodeValue.trim() || n.parentElement.closest('svg,.sr')) continue; const r = document.createRange(); r.selectNodeContents(n); const x = r.getBoundingClientRect(); if (!x.width || x.right <= R + 1) continue; let cut = false; for (let a = n.parentElement; a && a !== c; a = a.parentElement) if (getComputedStyle(a).overflowX !== 'visible') { cut = true; break; } if (!cut) out.push([c.className, n.parentElement.className || n.parentElement.tagName, n.nodeValue.trim().slice(0, 30), Math.round(x.right - R)]); } }); return out; })()"""  # text past the padding of its card
HOME = "(closeSheet(), S.glive = null, S.home = null, go('home'))"; swap = "(closeSheet(), S.glive || gStart('p1'), S.swp = { i: 1, keep: true }, openSheet('swap'))"
# name: (how to get there, what must be on it, where it is allowed to be missing)
AT = {'evening_home': (HOME, '.evc'), 'evening_sleep': ("(closeSheet(), lifeGo('sleep'))", '.card.evc'), 'evening_trip': ("(closeSheet(), openTrip())", '#sheet [data-act=trip-set]'), 'sky': ("(closeSheet(), lifeGo('sleep'))", '.nsk'), 'swap': (swap, '#sheet .swr'),
    'afford_money': ("(closeSheet(), S.glive = null, lifeGo('money'))", '.afc'), 'afford_sheet': ("(closeSheet(), openBuy('b1'))", '#sheet #by-n'), 'afford_shop': ("(closeSheet(), lifeGo('shop'))", '.shfit'), 'rise': ("(closeSheet(), lifeGo('money'))", '.rise'),
    'runway_home': (HOME, '.rwy'), 'trail': (HOME, '.rwy svg'), 'runway_sheet': ("(closeSheet(), openCd('x'))", '#sheet #rw-p'), 'scarf': ("(closeSheet(), lifeGo('review'))", '.scf')}
async def look(p, name, kind, ru):  # every screen, once
    hits = []
    for s, (js, sel) in AT.items():
        if kind == 'empty' and s in ('swap', 'evening_trip'): continue  # nothing to swap, nowhere to go
        await p.evaluate(js); await tick(p, 700); await settle(p); n = await p.locator(sel).count()
        if (n == 0) != (kind == 'empty' and s not in ('afford_sheet', 'afford_money', 'runway_sheet')) and not (kind == 'empty' and s == 'afford_money'): hits.append([s, 'on the screen' if n else 'missing'])
        if n: await p.locator(sel).first.scroll_into_view_if_needed(); await settle(p)
        if SHOTS: await p.wait_for_timeout(250); await p.screenshot(path=str(OUT / f'new_{name}_{s}.png'))
        r = await p.evaluate(PROBE, MAY); hits += [[s, 'cut off'] + x[:3] for x in r['cut'] if not x[3]] + [[s, 'off the side'] + x for x in r['off']] + [[s, 'junk'] + x for x in r['junk']]
        hits += [[s, 'overlap', x] for x in await p.evaluate(CHECK) if not (re.search(r'<>\s+(Calendar|Focus|Sleep|Life|Календарь|Фокус|Сон|Жизнь)$', x) and x.count('<>') == 1)]
        hits += [[s, 'past its card'] + x for x in await p.evaluate(PAST)]
        if r['wide'] > 0: hits.append([s, 'wider than the screen', r['wide']])
        if ru and kind in ('day', 'empty'): hits += [[s, 'English', x] for x in await p.evaluate(LATIN, '#sheet' if '#sheet' in sel else sel)]
    return hits
JUNK = "(() => { const out = []; const f = (v, p) => { if (typeof v === 'number' && !isFinite(v)) out.push(p); else if (v === undefined) out.push(p); else if (v && typeof v === 'object') for (const k in v) { if (/undefined|NaN/.test(k)) out.push(p + '/' + k); f(v[k], p + '/' + k); } else if (typeof v === 'string' && /undefined|NaN/.test(v)) out.push(p + ' = ' + v.slice(0, 40)); }; for (const [k, v] of window.__data) f(v, k.slice(16)); return out; })()"
async def press(b, z, ru, kind):  # every button on every one of them, each from a clean start on that screen; nothing may break or save rubbish
    p = await open_app(b, z, KINDS[kind](ru), NOW, native=z == PHONE, ru=ru); done = 0; w = f"{kind}, {'phone' if z == PHONE else 'laptop'}{', Russian' if ru else ''}"; before = len(errors)
    for s, (js, sel) in AT.items():
        box = '#sheet' if '#sheet' in sel else sel.split(' ')[0]; await p.evaluate(js); await tick(p, 500); n = await p.evaluate(f"[...document.querySelectorAll('{box} [data-act]')].length")
        for i in range(min(n, 14)):
            await p.evaluate(js); await tick(p, 150)
            hit = await p.evaluate(f"(() => {{ const e = document.querySelectorAll('{box} [data-act]')[{i}]; if (!e || e.disabled) return ''; e.dispatchEvent(new MouseEvent('click', {{ bubbles: true, cancelable: true }})); return e.dataset.act; }})()"); await tick(p, 150); done += bool(hit)
            if len(errors) > before: ok(f'{w}: {s}, {hit}', False, errors[before:]); before = len(errors)
    ok(f'{w}: {done} buttons pressed, the app still answers', done > 40 and await p.evaluate("(closeSheet(), go('home'), !!document.querySelector('main'))"), done); r = await p.evaluate(JUNK); ok(f'{w}: nothing broken was saved', not r, r[:5]); await p.context.close()
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); gate = asyncio.Semaphore(3)
        async def one(kind, z, ru):
            async with gate:
                name = f"{kind}_{'p' if z == PHONE else 'l'}{'_ru' if ru else ''}"; p = await open_app(b, z, KINDS[kind](ru), NOW, native=z == PHONE, ru=ru); hits = await look(p, name, kind, ru)
                ok(f'{name}: all of them hold up', not hits, f'{len(hits)} found, below'); [print('         ', *h) for h in hits]
                if kind == 'evil': ok(name + ': HTML in a name stays text', await p.evaluate("!window.__xss && !document.querySelector('img[src=x], svg[onload]')"))
                await p.context.close()
        async def push(*a):
            async with gate: await press(b, *a)
        await asyncio.gather(*[one(k, z, ru) for k in KINDS for z in (PHONE, LAPTOP) for ru in (False, True)], push(PHONE, False, 'day'), push(LAPTOP, True, 'evil'), push(PHONE, True, 'worst')); await b.close()
    finish()
if __name__ == '__main__': asyncio.run(main())
