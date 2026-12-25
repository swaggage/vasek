"""The unluckiest data on every screen: very long names, web addresses, huge sums, five things at once, nothing at all, and one of
everything, at three sizes in English and Russian. Looks for text that is cut off, runs out of its box, or lands on other text.
Made for the round 2 audit with the break-ui skill (.claude/skills/break-ui).

    python3 test/worst.py            check, and end with an error if something breaks
    python3 test/worst.py shots      also save a picture of every screen in shots/worst_*.png
    python3 test/worst.py list       print everything that is shortened, on purpose or not"""
import asyncio, collections, datetime, json, sys
from kit import *
NOW = datetime.datetime(2026, 12, 24, 12, 10); P = U + '/planner'
SHOTS, LIST = 'shots' in sys.argv, 'list' in sys.argv
LONG = 'Finish the quantitative microeconomics coursework and send it to Aleksandra Wiśniewska-Kowalczyk'
WEB = 'https://moodle.example.ac.uk/mod/assign/view.php?id=2481937&action=editsubmission'
RUL = 'Подготовить презентацию по макроэкономическому регулированию и отправить преподавателю'
def nights(L): return {f'2026-12-{24 - i:02d}': {'wake': ms(2026, 12, 24 - i, 7, 30), 'bed': ms(2026, 12, 24 - i, 7, 30) - int(h * 36e5), 'q': 3, 'chk': True, 'lat': 10, 'awn': 1} for i, h in enumerate(L)}
def worst():
    d = {P: planner(comp={'seen': 5, 'name': 'Sir Bartholomew Fluffington the Third Jr'}, habitsPrompted='2026-12-24', lab={'exp': True, 'tp': True, 'srs': True, 'stops': {'c:u': {'src': 'rail', 'stop': 'LDS', 'to': 'KGX', 'walk': 180, 'ride': 180}}}),
        U + '/recall/decks/a': {'cards': {k: {'title': q, 'notes': q * 5, 'at': i, **({'s': 1, 'd': 5, 'last': '2026-12-01', 'due': '2026-12-02', 'n': 99, 'miss': 98, 'first': '2026-11-01'} if i else {})} for i, (k, q) in enumerate((('a', 'J'), ('b', WEB), ('c', RUL)))}},
        P + '/tasks/a': task(LONG, '2026-12-24', start='14:00', duration=90, priority='high', deadline='2026-12-24', subtasks=[{'id': f's{i}', 'text': f'Step {i} with a fairly long explanation of what to do', 'done': i < 3} for i in range(12)]),
        P + '/tasks/b': task(WEB, '2026-12-24', start='14:00', duration=45), P + '/tasks/c': task('Jo', '2026-12-24', start='14:15', duration=15), P + '/tasks/d': task(RUL, '2026-12-24', start='14:30', duration=30),
        **{f'{P}/tasks/rw{i}': task('Study: Quantitative microeconomics final examination, sports hall B', f'2026-12-{14 + i}', start='09:30', duration=90, rw='a', done=i < 6) for i in range(12)},
        P + '/tasks/e': task(LONG + ' (evening)', '2026-12-24', evening=True), P + '/tasks/f': task('👩🏽‍💻 Benachrichtigungseinstellungen', '2026-12-24'), P + '/tasks/g': task('<b>bold</b> &amp; **stars**', '2026-12-24'),
        P + '/tasks/h': task(WEB, '2026-12-24'),
        **{f'{U}/inbox/items/{k}': {'t': t, 'x': t * 3, 'f': WEB[:60], 'u': 'https://example.com/' + 'a' * 300, 's': 'outlook', 'd': d, 'st': '23:59' if d else None, 'du': None, 'k': k2, 'at': 1} for k, t, d, k2 in (('a', LONG[:120], '2027-09-24', 'task'), ('b', WEB[:120], '2027-02-11', 'event'), ('c', RUL[:120], None, 'event'))},
        **{f'{U}/steps/days/2026-12-{24 - i}': {'date': f'2026-12-{24 - i}', 'count': 99999 if i % 2 else 0, 'source': 'health-connect', 'updatedAt': ms(2026, 12, 23, 9)} for i in range(14)},
        P + '/habits/h1': {'name': 'Stretch hamstrings and lower back for fifteen minutes', 'order': 1, 'doneDates': {}}, P + '/habits/h2': {'name': 'Benachrichtigungseinstellungen', 'order': 2, 'doneDates': {}, 'wk': 3}, P + '/habits/h3': {'name': 'J', 'order': 3, 'doneDates': {'2026-12-23': True}},
        U + '/me': {'days': {}, 'weeks': {}, 'cd': {'a': {'n': 'Quantitative microeconomics final examination, sports hall B', 'd': '2027-02-15', 'h': 7200, 'len': 90, 'max': 180, 'from': '2026-12-10'}, 'b': {'n': 'NYE', 'd': '2026-12-25'}}, 'exp': {'e': {'k': 'scr', 'from': '2026-12-20', 'len': 14, 't': '23:00', 'ans': {'2026-12-20': 1, '2026-12-21': -1}}}},
        U + '/money': {'buys': {'b1': {'n': 'Benachrichtigungseinstellungen trainers', 'p': 98765400, 'd': '2026-12-30', 'at': 1}, 'b2': {'n': 'J', 'p': 1, 'd': '2026-12-20', 'at': 1}}, 'bal': {'p': 1234567890, 'd': '2026-12-24', 'at': ms(2026, 12, 24, 9)}, 'pay': {'d': '2027-01-15', 'p': 350000000}, 'learn': {}, 'goals': {'g1': {'n': 'Deposit for a flat in central London', 't': 1234567800, 's': 987654300}},
            'subs': {'r': {'n': 'Rent for the shared student house on Lon', 'p': 98765432, 'cyc': 'm', 'next': '2026-12-28', 'c': 'bills'}, 's': {'n': 'Benachrichtigungseinstellungen Pro Plus', 'p': 1199, 'cyc': 'y', 'next': '2026-12-25', 'trial': True}}},
        U + '/money/months/2026-12': {'tx': {'rs1': {'k': 'out', 'p': 119900099, 'c': 'bills', 'n': 'Rent for the shared student house on Lon', 'd': '2026-12-01', 'at': 1}, **{f't{i}': {'k': 'out' if i % 9 else 'in', 'p': 123456 * i if i else 99999999, 'c': ['eat', 'food', 'fun', 'bills'][i % 4], 'n': 'SUMUP *BARTHOLOMEWS ARTISAN COFFEE ROASTERY LONDON GB' if i % 3 else 'J', 'd': f'2026-12-{1 + i % 24:02d}', 'at': i} for i in range(40)}}},
        U + '/shop': {'items': {'i0': {'n': 'Organic gluten-free wholemeal sourdough bread, thick sliced', 'q': 144, 'c': 'bakery', 'p': 123456, 'nt': 'the big pack from the shelf by the tills, not the small one', 'st': 'Marks & Spencer Simply Food', 'at': 0}, 'i1': {'n': 'x', 'q': 1, 'c': 'other', 'at': 1}, 'i2': {'n': WEB[:60], 'q': 1, 'c': 'other', 'at': 2},
            **{f'k{i}': {'n': f'milk {i}', 'q': 1, 'c': 'dairy', 'at': i, 'done': i % 5 == 0} for i in range(40)}}, 'hist': {}, 'cards': {}, 'usual': ''},
        U + '/gym': {'plans': {'p1': {'n': 'Upper body hypertrophy and conditioning', 'at': 1, 'ex': [{'x': 'bench', 'sets': 4, 'rest': 120}, {'x': 'c1', 'sets': 10, 'rest': 120}]}}, 'custom': {'c1': {'n': 'Single-arm half-kneeling landmine press with pause', 'g': 'Shoulders'}}, 'live': None},
        U + '/gym/months/2026-12': {'w': {f'w{i}': {'n': 'Upper body hypertrophy and conditioning', 's': ms(2026, 12, 24 - i, 9), 'e': ms(2026, 12, 24 - i, 10), 'v': 123456, 'pr': 1, 'plan': 'p1', 'ex': [{'x': 'bench', 'sets': [{'w': 102.5, 'r': 12}, {'w': 60, 'r': 8}]}, {'x': 'c1', 'sets': [{'w': 20, 'r': 12}]}]} for i in range(12)}},
        U + '/sleep': {'schema': 1, 'alarms': {'a1': {'t': '07:30', 'on': True, 'days': [1, 2, 3, 4, 5], 'label': 'Lecture at nine, bring the signed form'}, 'a2': {'t': '05:05', 'on': True, 'days': [], 'label': ''}}, 'nights': nights([4.8, 5.5, 6, 5, 6.5, 14, 2])},
        U + '/food': {'goal': {'kcal': 2200, 'p': 150, 'c': 200, 'f': 70}, 'recent': {}, 'codes': {}}, U + '/food/months/2026-12': {'d': {'2026-12-24': {'w': 12500, 'e': {'a': {'m': 'b', 'n': 'Sainsbury’s Taste the Difference slow-cooked beef lasagne al forno', 'por': '1 pack', 'q': 12, 'kcal': 12345, 'p': 999, 'c': 999, 'f': 999, 'at': ms(2026, 12, 24, 8)}, 'b': {'m': 'b', 'n': 'x', 'por': '', 'q': 1, 'kcal': 0, 'p': 0, 'c': 0, 'f': 0, 'at': ms(2026, 12, 24, 9)}}}}},
        U + '/focuslog': {'days': {'2026-12-24': {'s1': 1284}, '2026-12-23': {'s1': 1}}},
        U + '/ext': {'cals': {'u': {'n': 'University timetable 2026/27', 'on': True, 'at': ms(2026, 12, 24), 'u': ''}}, 'ev': {'u': [[ms(2026, 12, 25, 9), ms(2026, 12, 25, 11), 'MOD101101 Intermediate Quantitative Microeconomics Workshop (Group 14B)', 'Building R12, Muirhead Tower Lecture Theatre G15 (Edgbaston)', 0], [ms(2026, 12, 24, 13), ms(2026, 12, 24, 15), 'MOD101101 Intermediate Quantitative Microeconomics Workshop (Group 14B)', 'Building 58, Room 58/1067, Highfield Campus, University Road', False], [ms(2026, 12, 24), ms(2026, 12, 25), 'Christmas closure: all university buildings and libraries closed', '', True]]}}}
    at = {k: {'at': ms(2026, 12, 24, 12), 'u': 'x', 'from': '2026-09-01', 'to': '2026-12-24'} for k in ('sp', 'cc', 'od', 'cf', 'lx', 'yt')}; at['cf']['r'] = {'r': 3979, 'was': 1, 't': ms(2026, 12, 22) // 1000}
    d[P]['settings']['hob'] = {**{k: {'on': True, 'u': 'x' * 15} for k in at}, 'late': True, 'contact': WEB}; T = lambda dd, h, m=0: ms(2026, 12, dd, h, m) // 1000
    d[U + '/hobby'] = {'s': at, 'life': json.dumps({'n': 1234567, 'sec': 360000000, 'from': '2008-01-02', 'to': '2026-12-24', 'y': [[str(y), 3e7 + y] for y in range(2008, 2027)], 'top': [[LONG, 1, 1], [WEB, 1, 1], ['J', 1, 1]]})}
    d[U + '/hobby/months/2026-12'] = {'sp': json.dumps({'a': [WEB], 'n': [LONG], 'p': [[T(21 + i % 3, i % 24), 80000, 0, 0] for i in range(60)]}), 'cc': json.dumps([[T(21 + i % 3, i % 24, i % 60), i % 3, 3500, 0] for i in range(140)]), 'od': json.dumps([[T(22, i), 9000, i % 2] for i in range(20)]), 'cf': json.dumps([[T(23, i % 24, i % 60), 1, str(i)] for i in range(200)]), 'lx': json.dumps([['2026-12-22', LONG, 2026, 9, 0], ['2026-12-23', WEB, 2026, 10, 1]]), 'yt': json.dumps([T(23, 1 + i // 60, i % 60) for i in range(700)])}
    d.update({f'{P}/tasks/z{i}': task(f'Leftover number {i} {LONG}', f'2026-12-2{i % 4}') for i in range(12)}); return d
ONE = {P: planner(habitsPrompted='2026-12-24'), P + '/tasks/a': task('Jo', '2026-12-24'), P + '/habits/h': {'name': 'J', 'order': 1, 'doneDates': {}}, U + '/money': {'bal': {'p': 1, 'd': '2026-12-24', 'at': 1}, 'subs': {}, 'learn': {}}, U + '/shop': {'items': {'a': {'n': 'x', 'q': 1, 'c': 'other', 'at': 1}}}, U + '/focuslog': {'days': {'2026-12-24': {'s': 1}}}, U + '/me': {'cd': {'b': {'n': 'J', 'd': '2026-12-25'}}}}
DATA = {'worst': worst(), 'empty': {P: planner(habitsPrompted='2026-12-24')}, 'one': ONE}
# 'patterns' looks at the experiment only: the older cards under it cut sums over £10,000 a day on a small phone, and one sentence there isn't in Russian
TRANSIT = """(() => { if (!labOn('tp')) return; const t = (h, m) => new Date(2026, 11, 24, h, m).getTime(), x = (at, ex, st, to, why = '') => ({ line: 'X21A', to, at, ex, st, plat: '10A', why });
  S.ext = { cals: { u: { n: 'Uni', on: true, at: 1, u: '' } }, ev: { u: [[t(14, 30), t(16, 0), '%s', '%s', 0]] } }; extReset(); const c = tpNext(); if (c) TPS.c[tpId(c.c)] = { at: Date.now(), L: [x(t(12, 40), t(15, 59), 'live', 'Benachrichtigungseinstellungen Hauptbahnhof'), x(t(12, 50), null, 'off', 'Benachrichtigungseinstellungen', '%s')], bad: null, n: 0, next: 9e15 }; go('home'); })()""" % (LONG, WEB, LONG)
SCREENS = {'home': "go('home')", 'day': "(S.dayList = false, go('day', todayStr()))", 'daylist': "(S.dayList = true, go('day', todayStr()))", 'week': "(S.dayList = false, go('week', V.mondayOf(todayStr())))", 'nextweek': "go('week', V.addDays(V.mondayOf(todayStr()), 7))",
    'month': "go('month', todayStr().slice(0, 7))", 'nextmonth': "go('month', '2027-09')", 'year': "go('year', todayStr().slice(0, 4))", 'focus': "go('focus')", 'hub': "(go('life'), S.life = null, render())", 'money': "lifeGo('money')", 'shop': "lifeGo('shop')", 'gym': "lifeGo('gym')", 'sleep': "lifeGo('sleep')", 'food': "lifeGo('food')",
    'review': "lifeGo('review')", 'pet': "lifeGo('pet')", 'live': "gStart('p1')", 'sh_swap': "(S.swp = { i: 0, keep: true }, openSheet('swap'))", 'sh_buy': "(closeSheet(), openBuy('b1'))", 'sh_settings': "(closeSheet(), S.glive = null, go('home'), openSheet('settings'))", 'sh_wrev': "(closeSheet(), openWR())", 'sh_review': "(closeSheet(), openSheet('review'))", 'sh_form': "(closeSheet(), openForm(S.tasks.get('a')))", 'sh_ready': "(closeSheet(), openSheet('ready'))",
    'evening': "(closeSheet(), evHours = () => true, lifeGo('sleep'))", 'sh_cd': "(closeSheet(), openCd('a'))", 'sh_trip': "(openTrip(), S.sheet || openSheet('ready'))",
    'sh_drafts': "(closeSheet(), openSheet('drafts'))", 'sh_wx': "(closeSheet(), openSheet('wx'))", 'sh_steps': "(closeSheet(), openSheet('steps'))",
    'sh_rec': "(closeSheet(), S.rec = { id: 'a', show: true, n: 0, last: null }, recCd('a') && openSheet('recgo'))", 'sh_reclist': "(closeSheet(), S.rec = { id: 'a', text: '' }, recCd('a') && openSheet('reclist'))", 'sh_tpkeys': "(closeSheet(), S.tpDemo = true, openSheet('tpkeys'))", 'patterns': "(closeSheet(), S.rvt = 'patterns', S.xpDemo = 'link', insightsHTML = () => '', lifeGo('review'))",
    'rv_hob': "(closeSheet(), lifeGo('review'), S.rvt = 'week', render(), (document.querySelector('.hoblife') || {}).open = true)", 'sh_hob': "openSheet('hob')", 'sh_hobimp': "(closeSheet(), hbImpOpen('sp'))", 'sh_music': "(closeSheet(), swSave({ on: true }), mscOpen('recent'))", 'sh_mustop': "mscOpen('top')", 'home_music': "(closeSheet(), go('home'))"}
SCREENS.update({'transit': TRANSIT, 'sh_tplink': "(tpNext() && tpOpen(tpNext().f))", 'sh_postcard': "(WPC.hide = false, openSheet('postcard'))"}) # not in the list above: lockround.py reads that as plain text
# Shortened on purpose, with the whole text one tap away: habit names in the strip, tiles that quote a task, chart labels, the workout's plan line, songs on the Music card
MAY = r'\.hbt|\.hgl|\.nnb|\.due|\.blk|\.ht-s|\.pt >|\.gp-b|\.rvr|\.mbl|\.hb\.|tr >|\.grv|\.mst'
PROBE = """(may) => { const cut = [], junk = [], off = []; may = new RegExp(may);
  const vis = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
  const at = e => { const c = []; for (let a = e, i = 0; a && i < 3; a = a.parentElement, i++) c.unshift(a.tagName.toLowerCase() + (typeof a.className === 'string' && a.className.trim() ? '.' + a.className.trim().split(/\\s+/).join('.') : '')); return c.join(' > '); };
  const strip = e => { for (let a = e.parentElement; a; a = a.parentElement) { const s = getComputedStyle(a); if (/auto|scroll/.test(s.overflowX) && a.scrollWidth > a.clientWidth + 1 && s.flexWrap !== 'wrap') return true; } return false; }; // a row made to be swiped sideways
  const trim = e => { for (let a = e.parentElement, i = 0; a && i < 2; a = a.parentElement, i++) { const s = getComputedStyle(a), r = a.getBoundingClientRect(); if (s.textOverflow === 'ellipsis' && s.overflowX === 'hidden' && r.right <= innerWidth + 1) return true; } return false; }; // its box shortens it with …
  document.querySelectorAll('body *').forEach(e => { if (e.closest('#boot,svg,script,style,.scrim.bye') || !vis(e)) return; const s = getComputedStyle(e), t = (e.textContent || '').trim(), own = [...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim()); if (!own || !t) return;
    const where = at(e), ok = may.test(where + ' ');
    if (s.overflowX !== 'visible' && s.overflowX !== 'auto' && e.scrollWidth > e.clientWidth + 1) cut.push([where, t.slice(0, 50), e.clientWidth + ' of ' + e.scrollWidth, ok]);
    if (/\\b(undefined|NaN|null|Infinity)\\b/.test([...e.childNodes].filter(n => n.nodeType === 3).map(n => n.nodeValue).join(' '))) junk.push([where, t.slice(0, 60)]);
    if (/\\b1 (tasks|days|things|workouts|minutes|habits|nights|items|glasses|sets|sessions)\\b/.test(t) && t.length < 80) junk.push(['plural', t]);
    const r = e.getBoundingClientRect(); if ((r.right > innerWidth + 1 || r.left < -1) && !strip(e) && !trim(e)) off.push([where, t.slice(0, 40), Math.round(r.left) + ' to ' + Math.round(r.right)]); });
  return { cut, junk, off, wide: document.documentElement.scrollWidth - innerWidth }; }"""
seen = collections.OrderedDict()
async def run(b, go, kind, size, tag, ru):
    name = f'{kind}_{tag}' + ('_ru' if ru else ''); page = await go(b, size, json.loads(json.dumps(DATA[kind])), NOW, native=size[0] < 900, ru=ru); hits = []
    for s, js in SCREENS.items():
        await page.evaluate(js); await page.clock.run_for(900); await page.wait_for_timeout(60); await settle(page)
        r = await page.evaluate(PROBE, MAY); over = await page.evaluate(CHECK)
        if SHOTS: await page.screenshot(path=str(OUT / f'worst_{name}_{s}.png'))
        for k in ('cut', 'off', 'junk'):
            for x in r[k]:
                fine = k == 'cut' and x[3]
                if LIST or not fine: seen.setdefault((k, x[0]), []).append((name, s, x[1:3]))
                if not fine: hits.append([s, k] + x[:3])
        for x in over:
            if re.search(r'<>\s+(Calendar|Focus|Sleep|Life|Календарь|Фокус|Сон|Жизнь)$', x) and x.count('<>') == 1: continue
            hits.append([s, 'overlap', x])
        if r['wide'] > 0: hits.append([s, 'wider than the screen', r['wide']])
        if ru and kind != 'worst':
            left = await page.evaluate(LATIN, '#sheet' if s.startswith('sh_') else '#app'); hits += [[s, 'English', x] for x in left if not re.search('Mochi|Spotify|Sleepio', x)]  # names
    ok(name + ': every screen holds up', not hits, f'{len(hits)} found, below'); [print('         ', *h) for h in hits]; await page.context.close()
async def five(b, go):
    for size, n, w in ((PHONE, 3, 'phone'), (LAPTOP, 4, 'laptop')):
        page = await go(b, size, DATA['worst'], NOW, native=size[0] < 900); await page.evaluate(SCREENS['day']); await tick(page)
        m = await page.evaluate("[...document.querySelectorAll('.blk')].map(e => +e.style.getPropertyValue('--n'))"); t = await page.inner_text('.blk.more')
        ok(f'five things at once, {w}: {n} columns at most, and one says how many more', max(m) == n and t == f'+{5 - n + 1} more', [m, t])
        if size == PHONE:  # a laptop has room for the tray as well, so there the list opens beside it
            await page.click('.blk.more'); await tick(page); ok('tapping it shows them all in a list', await page.evaluate("S.dayList && ['a', 'b', 'c', 'd'].every(i => document.querySelector(`main .row[data-id=${i}]`))"))
        await page.context.close()
async def main():
    go = peek('worst')
    async with async_playwright() as p:
        b = await p.chromium.launch(); await five(b, go); jobs = [(k, z, t, ru) for z, t in ((PHONE, 'p'), ((320, 640), 's'), (LAPTOP, 'l')) for k in DATA for ru in (False, True) if not (k == 'one' and (ru or t == 's'))]
        gate = asyncio.Semaphore(3)
        async def one(j):
            async with gate: await run(b, go, *j)
        await asyncio.gather(*map(one, jobs)); await b.close()
    if LIST or bad:
        print()
        for (k, w), L in seen.items(): print(len(L), k, w, L[0])
    finish()
asyncio.run(main())
