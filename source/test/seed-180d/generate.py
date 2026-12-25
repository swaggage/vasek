"""180 made-up days of Dingus, the same every time. Nothing in it is real: every name, amount and time comes from the lists below
and a seeded random generator, so the output can sit in a public repo.

  python3 test/seed-180d/generate.py                       prints what's in it
  python3 test/seed-180d/generate.py spring out.json       writes { path: document } (spring: 01/12/2026 to 29/05/2027)
  python3 test/seed-180d/generate.py autumn out.json       (autumn: 08/06/2027 to 04/12/2027)

One 180-day stretch can't hold both 2027 clock changes (28/03 and 31/10 are 217 days apart), so there are two. Each is built to
hold the untidy parts too: missing nights, a week with nothing at all, a night over the clock change, one very long day list,
very long English and Russian names, damaged-looking but valid values (null for deleted), and a huge shopping list.
Demo mode has a tidy version of this in demo_src/seed.js: a new kind of data goes into both (test/demo.test.js checks).
From a test:  sys.path.insert(0, …/seed-180d); from generate import build; docs, now = build('spring')"""
import datetime, json, random, sys
from zoneinfo import ZoneInfo

LON = ZoneInfo('Europe/London'); U = 'data/users/u123'; P = U + '/planner'; DAYS = 180
ENDS = {'spring': '2027-05-29', 'autumn': '2027-12-04'}; CLOCKS = {'spring': '2027-03-28', 'autumn': '2027-10-31'}
LONG_EN = 'Finish the quantitative microeconomics coursework, check every reference and send it before the portal closes'
LONG_RU = 'Подготовить презентацию по макроэкономическому регулированию и отправить преподавателю до пятницы'
WEB = 'https://moodle.example.ac.uk/mod/assign/view.php?id=2481937&action=editsubmission'
JOBS = ['Read chapter', 'Problem set', 'Email the tutor', 'Laundry', 'Tidy the desk', 'Book the dentist', 'Return the parcel', 'Revise lecture notes', 'Write the summary', 'Buy printer paper', 'Помыть посуду', 'Позвонить в банк', 'Собрать сумку', 'Повторить лекцию']
SHOPS = [('TESCO STORES 0000', 'food', 300, 4200), ('LIDL GB', 'food', 200, 3500), ('PRET A MANGER', 'eat', 250, 1100), ('GREGGS', 'eat', 180, 700), ('SUMUP *THE LONG NAMED ARTISAN COFFEE ROASTERY LONDON GB', 'eat', 280, 620), ('TRAINLINE', 'travel', 600, 6800), ('BOOTS', 'health', 200, 2400), ('Кофейня у парка', 'eat', 250, 800), ('CINEMA', 'fun', 700, 1800), ('J', 'other', 1, 400)]
FOODS = [('Porridge', 220, 8, 38, 4), ('Chicken wrap', 480, 32, 45, 18), ('Pasta', 640, 22, 98, 16), ('Greek yoghurt', 140, 15, 8, 5), ('Гречка с курицей', 520, 38, 60, 12), ('Slow-cooked beef lasagne al forno, family size', 790, 41, 62, 40), ('Banana', 105, 1, 27, 0)]
GROCERY = ['milk', 'eggs', 'bread', 'rice', 'apples', 'coffee', 'pasta', 'молоко', 'яблоки', 'Organic gluten-free wholemeal sourdough bread, thick sliced']
PLANS = {'p1': ('Push', [('bench', 60), ('ohp', 37.5), ('incdb', 22.5), ('latraise', 8), ('pushdown', 25)]), 'p2': ('Pull', [('deadlift', 90), ('row', 50), ('pullup', 0), ('facepull', 15), ('curl', 22.5)]), 'p3': ('Legs, including the long single-leg accessory block', [('squat', 75), ('rdl', 60), ('legpress', 110), ('calf', 40)])}
ARTISTS = ['The Paper Lions', 'Night Bus Orchestra', 'Полярная станция', 'Mx. Example & the Extremely Long Named Placeholder Ensemble', 'Otter']

def build(name='spring', seed=2027):
    R = random.Random(f'{name}-{seed}'); end = datetime.date.fromisoformat(ENDS[name]); start = end - datetime.timedelta(days=DAYS - 1); dst = datetime.date.fromisoformat(CLOCKS[name])
    days = [start + datetime.timedelta(days=i) for i in range(DAYS)]; empty = {start + datetime.timedelta(days=77 + i) for i in range(7)}  # a week with nothing in it
    now = datetime.datetime(end.year, end.month, end.day, 18, 26)
    def ms(d, h=0, m=0): return int(datetime.datetime(d.year, d.month, d.day, tzinfo=LON).replace(hour=h, minute=m).timestamp() * 1000)
    add = lambda d, n: d + datetime.timedelta(days=n); D = {}
    def month(path, d, key, i, x): D.setdefault(f'{U}/{path}/months/{str(d)[:7]}', {key: {}})[key][i] = x
    def task(title, d=None, **k):
        at = ms(d or start, 9)
        return {'title': title, 'notes': '', 'date': d and str(d), 'week': None, 'start': None, 'duration': None, 'repeat': None, 'priority': 'medium', 'subtasks': [], 'done': False, 'doneAt': None, 'doneDates': {}, 'overrides': {}, 'createdAt': at, 'updatedAt': at, **k}
    hm = lambda m: f'{m // 60:02d}:{m % 60:02d}'

    # settings: every optional part on, because that's the heaviest Dingus there is
    D[P] = {'schema': 1, 'settings': {'comp': {'seen': 5}, 'habitsPrompted': str(end), 'reviewTime': '21:00', 'sleep': {'wake': '07:30', 'need': 480, 'town': 'Reading'}, 'lab': {'exp': True, 'srs': True},
        'trips': {'prep': 45, 'm': {'c:u': 25}}, 'hob': {k: {'on': True, 'u': 'x' * 15} for k in ('sp', 'yt', 'cc', 'od', 'cf', 'lx')}}}

    # tasks: about four a day, repeating ones with months of ticks, a day with 150, and an exam with planned study
    n = 0
    for d in days:
        if d in empty: continue
        for _ in range(R.randint(2, 6)):
            n += 1; past = d < end; done = past and R.random() < .82; st = R.choice([None, None, hm(R.randrange(480, 1260, 15))])
            D[f'{P}/tasks/t{n:04d}'] = task(R.choice(JOBS) + f' {n}', d, start=st, duration=R.choice([15, 30, 45, 60, 90]) if st else None, priority=R.choice(['low', 'medium', 'medium', 'high']), done=done, doneAt=ms(d, 20) if done else None,
                subtasks=[{'id': f's{i}', 'text': f'Step {i + 1}', 'done': done} for i in range(R.choice([0, 0, 0, 3, 12]))])
    for i in range(150): D[f'{P}/tasks/big{i:03d}'] = task([LONG_EN, LONG_RU, WEB, 'Jo'][i % 4] + f' {i}', add(end, -1), done=i % 3 == 0, doneAt=ms(add(end, -1), 21) if i % 3 == 0 else None)
    for i in range(12): D[f'{P}/tasks/now{i:02d}'] = task([LONG_EN, LONG_RU, 'Jo'][i % 3], end, start=hm(540 + i * 50) if i < 9 else None, duration=45 if i < 9 else None, priority='high', deadline=str(end) if i % 4 == 0 else None)
    for i, (t, rep) in enumerate((('Take the bins out', {'type': 'weekly'}), ('Water the plants', {'type': 'weekdays', 'days': [1, 4]}), ('Вечерняя зарядка', {'type': 'daily'}), ('Pay the rent', {'type': 'monthly', 'day': 31}))):
        D[f'{P}/tasks/rep{i}'] = task(t, start, start='19:00', duration=20, repeat=rep, doneDates={str(d): True for d in days if d < end and R.random() < .7} if i == 2 else {})
    D[f'{P}/tasks/dst'] = task('Early on the clock-change Sunday', dst, start='01:30', duration=60)
    for i in range(24): D[f'{P}/tasks/rw{i:02d}'] = task('Study: Microeconomics final', add(end, i - 14), start='10:00', duration=90, rw='exam', done=i < 11, doneAt=ms(add(end, i - 14), 12) if i < 11 else None)

    for i, (t, wk) in enumerate((('Stretch', None), ('Read ten pages', None), ('Без телефона после одиннадцати вечера', None), ('Call home', 2), ('A habit with an extremely long name that never fits on one line', None), ('Vitamins', None))):
        D[f'{P}/habits/h{i}'] = {'name': t, 'order': i, 'doneDates': {str(d): True for d in days if d not in empty and R.random() < .35 + i * .1}, **({'wk': wk} if wk else {})}
    D[f'{P}/routines/r1'] = {'name': 'Morning routine', 'steps': [{'id': f'r{i}', 'text': t} for i, t in enumerate(('shower', 'завтрак', 'pack the bag'))], 'start': '07:45', 'duration': 30, 'order': 1}

    # sleep: missing nights, half-filled ones, one across the clock change, a 14-hour lie-in
    N = {}
    for d in days:
        if d in empty or (R.random() < .06 and d != dst): continue
        bed = ms(add(d, -1), 23) + R.randint(-30, 150) * 60000; hrs = R.gauss(7.3, .9)
        x = {'wake': bed + int(max(3.5, min(14, hrs)) * 36e5) // 60000 * 60000, 'bed': bed, 'q': R.randint(1, 5), 'chk': True, 'lat': R.choice([5, 10, 20, 45]), 'awn': R.choice([0, 0, 1, 3])}
        if R.random() < .08: x = {'wake': x['wake'], 'bed': None, 'chk': False, 'src': 'alarm'}  # the alarm went off, nothing else was answered
        elif R.random() < .15: x['snz'] = R.randint(1, 4)
        N[str(d)] = x
    N[str(dst)] = {'bed': ms(add(dst, -1), 23, 30), 'wake': ms(dst, 7, 30), 'q': 3, 'chk': True, 'lat': 10, 'awn': 0}; N[str(add(end, -9))] = {'bed': ms(add(end, -10), 22), 'wake': ms(add(end, -9), 12), 'q': 5, 'chk': True, 'lat': 0, 'awn': 0}; N[str(add(end, -20))] = None
    D[U + '/sleep'] = {'schema': 1, 'nights': N, 'alarms': {'a1': {'t': '07:30', 'on': True, 'days': [1, 2, 3, 4, 5], 'label': 'Up', 'at': 1}, 'a2': {'t': '09:15', 'on': False, 'days': [], 'label': LONG_RU[:60], 'at': 2}, 'a3': None}}
    ME = {}
    for d in days:
        if d in empty: continue
        ME[str(d)] = {'tg': {k: True for k in ('caf', 'alc', 'meal', 'ex', 'scr', 'str', 'nap') if R.random() < .2}, **({'plan': ms(d, 8)} if R.random() < .6 else {}), **({'close': ms(d, 22)} if R.random() < .5 else {})}
    xp = add(end, -10); W0 = add(start, -start.weekday())
    D[U + '/me'] = {'days': ME, 'weeks': {str(add(W0, 7 * i)): {'done': ms(add(W0, 7 * i + 6), 19), 'goals': [{'t': t, 'done': R.random() < .6} for t in ('Finish two problem sets', LONG_RU, 'Gym three times')]} for i in range(DAYS // 7)},
        'cd': {'exam': {'n': 'Microeconomics final examination, sports hall B', 'd': str(add(end, 12)), 'h': 2400, 'len': 90, 'max': 180, 'from': str(add(end, -14))}, 'trip': {'n': 'Поездка к морю', 'd': str(add(end, 40))}, **{f'old{i}': {'n': f'Exam {i}', 'd': str(add(start, 30 * i + 20))} for i in range(5)}, 'gone': None},
        'exp': {'e0': {'k': 'caf', 'from': str(add(start, 40)), 'len': 14, 't': '14:00', 'at': ms(add(start, 40), 9), 'ans': {str(add(start, 40 + i)): 1 if i % 4 else -1 for i in range(14)}}, 'e1': {'k': 'scr', 'from': str(xp), 'len': 14, 't': '23:00', 'at': ms(xp, 9), 'ans': {str(add(xp, i)): 1 if i % 3 else -1 for i in range(10)}}}}

    # focus: up to eight sessions a day
    F, tags, at = {}, {}, {}; n = 0
    for d in days:
        if d in empty or R.random() < .2: continue
        for i in range(R.randint(1, 8)):
            n += 1; t = ms(d, 9) + i * 65 * 60000; F.setdefault(str(d), {})[f's{n}'] = R.choice([12, 25, 25, 50, 90]); tags[f's{n}'] = R.choice(['Econ', 'Maths', 'Диплом', 'Reading'])
            if (end - d).days < 35: at[f's{n}'] = t
    D[U + '/focuslog'] = {'days': F, 'tags': tags, 'at': at}

    # money: pay every month, bills that repeat, one in dollars whose pounds wobble, one that went up, card payments, planned buys
    subs = {'rent': ('Rent for the shared student house', 62000, 1), 'phone': ('Phone', 1200, 5), 'music': ('Music', 1199, 9), 'cloud': ('Cloud storage', 789, 14), 'gym': ('Gym', 2499, 20), 'tv': ('Подписка на кино с очень длинным названием', 999, 25)}; NEXT = {}
    n = 0
    for d in days:
        if d.day == 28: month('money', d, 'tx', f'p{str(d).replace("-", "")}', {'k': 'in', 'p': 145000 + R.randint(0, 9999), 'c': 'in', 'n': 'Pay', 'd': str(d), 'at': ms(d, 6)})
        for k, (t, p, day) in subs.items():
            if d.day == day:
                q = 1499 if k == 'music' and (d - start).days > 120 else p + R.randint(-38, 38) if k == 'cloud' else p
                month('money', d, 'tx', f's{k}{str(d).replace("-", "")}', {'k': 'out', 'p': q, 'c': 'bills', 'n': t, 'd': str(d), 'at': ms(d, 7), 's': k}); NEXT[k] = d
        if d in empty: continue
        for _ in range(R.randint(0, 7) if d != add(end, -2) else 60):
            n += 1; t, c, lo, hi = R.choice(SHOPS); month('money', d, 'tx', f't{n:05d}', {'k': 'out', 'p': R.randint(lo, hi), 'c': c, 'n': t, 'd': str(d), 'at': ms(d, R.randint(8, 21), R.randrange(60)), **({'rv': f'demo{n}', 'im': 'i1'} if n % 5 == 0 else {})})
    def after(d): return str(datetime.date(d.year + d.month // 12, d.month % 12 + 1, d.day))
    D[U + '/money'] = {'bal': {'p': 48250, 'd': str(end), 'at': ms(end, 9)}, 'pay': {'d': str(add(end, 30 - end.day if end.day < 28 else 30)), 'p': 145000}, 'learn': {t: c for t, c, *_ in SHOPS[:6]},
        'subs': {**{k: {'n': t, 'p': p, 'cyc': 'm', 'day': day, 'next': after(NEXT[k]), 'c': 'bills', 'at': 1, **({'cur': 'USD', 'cp': 999} if k == 'cloud' else {})} for k, (t, p, day) in subs.items()}, 'gone': None},
        'goals': {'g1': {'n': 'Deposit for a flat', 't': 1500000, 'saved': 312000, 'by': str(add(end, 300)), 'at': 1}}, 'buys': {f'b{i}': {'n': t, 'p': p, 'd': str(add(end, 4 + i * 9)), 'at': i} for i, (t, p) in enumerate((('Running shoes', 8500), ('Очень тёплая зимняя куртка', 14000), ('Desk lamp', 2499)))}}
    D[U + '/shop'] = {'items': {f'i{i:03d}': {'n': GROCERY[i % 10] + (f' {i}' if i > 9 else ''), 'q': 1 + i % 4, 'c': ['dairy', 'bakery', 'other', 'fruit'][i % 4], 'p': 100 + i, 'at': i, 'done': i % 6 == 0} for i in range(120)}, 'hist': {f'g{i}': {'n': GROCERY[i % 10] + f' {i}', 'k': i, 't': ms(add(end, -i), 12), 'c': 'other'} for i in range(200)}, 'cards': {}, 'usual': ''}

    # gym: three plans, weights that climb (so there are records), a fortnight off, one 30-set workout
    best, n, pi = {}, 0, 0
    for d in days:
        i = (d - start).days
        if d in empty or 100 <= i < 114 or d.weekday() not in (0, 2, 4, 5) or R.random() < .12: continue
        pid = f'p{pi % 3 + 1}'; pi += 1; n += 1; ex, vol, pr = [], 0, 0
        for x, w0 in PLANS[pid][1]:
            w = round((w0 * (1 + i / 700) + R.choice([0, 0, 2.5])) / 2.5) * 2.5 if w0 else 0; sets = [{'w': w, 'r': R.randint(5, 12)} for _ in range(30 if n == 40 and x in ('bench', 'deadlift', 'squat') else 3)]
            top = max(w * (1 + s['r'] / 30) if w else s['r'] for s in sets); pr += top > best.get(x, 1e9); best[x] = max(top, best.get(x, 0)); vol += sum(s['w'] * s['r'] for s in sets); ex.append({'x': x, 'sets': sets})
        month('gym', d, 'w', f'w{n:03d}', {'n': PLANS[pid][0], 's': ms(d, 17), 'e': ms(d, 18, 5), 'v': round(vol), 'pr': pr, 'plan': pid, 'ex': ex})
    D[U + '/gym'] = {'plans': {k: {'n': t, 'at': i, 'ex': [{'x': x, 'sets': 3, 'rest': 120} for x, _ in L]} for i, (k, (t, L)) in enumerate(PLANS.items())}, 'custom': {'c1': {'n': 'Single-arm half-kneeling landmine press', 'g': 'Shoulders', 'k': 'w', 'rest': 90}}, 'live': None}

    # food, steps, phone time
    n = 0
    for d in days:
        i = (d - start).days
        if d not in empty and R.random() > .15:
            E = {}
            for m in 'bbldds':
                n += 1; t, k, p, c, f = R.choice(FOODS); q = R.choice([1, 1, .5, 2]); E[f'f{n}'] = {'m': m, 'n': t, 'por': '1 portion', 'q': q, 'kcal': round(k * q), 'p': p * q, 'c': c * q, 'f': f * q, 'at': ms(d, 8) + n % 9 * 36e5}
            month('food', d, 'd', str(d), {'w': 250 * R.randint(0, 11), 'e': E})
        if R.random() > .1: D[f'{U}/steps/days/{d}'] = {'date': str(d), 'count': 0 if d in empty else R.choice([R.randint(800, 14000), R.randint(3000, 9000)]) if i % 60 else 48213, 'source': 'health-connect', 'updatedAt': ms(d, 21)}
        if R.random() > .1: month('phone', d, 'd', str(d), {'m': R.randint(60, 420), 'p': R.randint(20, 140), 'f': '07:4' + str(i % 10), 'b': R.randint(0, 90), 'h': [0] * 8 + [R.randint(0, 40) for _ in range(16)], 'a': [[a, R.randint(3, 90)] for a in ('Video app', 'Messages', 'Browser', 'Приложение с длинным названием')], 'af': 1, 'at': ms(d, 22)})
    D[U + '/food'] = {'goal': {'kcal': 2300, 'p': 140, 'c': 260, 'f': 70}, 'recent': {f'r{i}': {'n': FOODS[i % 7][0] + f' {i}', 'por': '1 portion', 'kcal': 200 + i, 'p': 9, 'c': 20, 'f': 5, 'k': i, 't': ms(add(end, -i % 90), 9)} for i in range(150)}, 'codes': {}}

    # the draft inbox (100 is the most it shows), a calendar with four lectures a day, exam questions
    for i in range(45): D[f'{U}/inbox/items/d{i:02d}'] = {'t': [f'Seminar moved, room {i}', LONG_RU[:110], LONG_EN[:110]][i % 3] + f' {i}', 'x': 'Made-up text. ' * 12, 'f': 'office@example.ac.uk', 'u': 'https://example.com/' + 'a' * 120, 's': ['paste', 'outlook', 'gmail'][i % 3], 'd': str(add(end, i % 30 + 1)) if i % 5 else None, 'st': '11:00' if i % 2 else None, 'du': None, 'k': ['event', 'task'][i % 2], 'at': ms(end, 9) - i * 36e5}
    ev = [[ms(d, 9 + 2 * j), ms(d, 10 + 2 * j), ['Microeconomics lecture', 'Семинар по статистике', 'Quantitative methods workshop (group 14B)', 'Lab'][j], 'Building 58, room 1067', 0] for d in [add(start, i) for i in range(DAYS + 60)] if d.weekday() < 5 for j in range(4)]
    D[U + '/ext'] = {'cals': {'u': {'n': 'Uni timetable', 'on': True, 'at': ms(end, 12), 'u': ''}}}; D[U + '/ext/ev/u'] = {'at': ms(end, 12), 'ev': json.dumps(ev, ensure_ascii=False)}
    D[U + '/recall/decks/exam'] = {'cards': {f'q{i}': {'title': f'Question {i}: what does the model predict?', 'notes': 'A made-up answer. ' * 6, 'at': i, **({'s': 1 + i % 20, 'd': 5, 'last': str(add(end, -i % 20 - 1)), 'due': str(add(end, i % 9 - 3)), 'n': 4, 'miss': 1, 'first': str(add(end, -30))} if i % 3 else {})} for i in range(200)}}

    # hobbies: one packed text a month for each source, the way hobby-core.js writes it
    B = {}; sec = lambda d, h, m: ms(d, h, m) // 1000
    for d in days:
        b = B.setdefault(str(d)[:7], {k: [] for k in ('sp', 'yt', 'cc', 'od', 'cf', 'lx')})
        if d in empty: continue
        for i in range(R.randint(0, 70)): b['sp'].append([sec(d, 8, 0) + i * 700, R.randint(60, 320), R.randrange(5), R.randrange(40)])
        for i in range(R.randint(0, 25)): b['yt'].append(sec(d, 18, 0) + i * 610)
        for i in range(R.randint(0, 6)): b['cc'].append([sec(d, 20, 0) + i * 900, R.randrange(3), 1180 + (d - start).days + R.randint(-20, 20), 0])
        if R.random() < .3: b['od'].append([sec(d, 21, 0), 2400, R.randrange(2)])
        if R.random() < .3: b['cf'].append([sec(d, 15, 0), R.randrange(2), f'{1000 + (d - start).days}A'])
        if R.random() < .08: b['lx'].append([str(d), 'A Film With No Real Title', 2020, R.randint(1, 10), 0])
    dump = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
    for ym, b in B.items(): D[f'{U}/hobby/months/{ym}'] = {k: dump({'a': ARTISTS, 'n': [f'Song {i}' for i in range(40)], 'p': L} if k == 'sp' else L) for k, L in b.items() if L}
    D[U + '/hobby'] = {'s': {k: {'at': ms(end, 12), 'u': 'x' * 15, 'from': str(start), 'to': str(end)} for k in ('sp', 'yt', 'cc', 'od', 'cf', 'lx')}, 'life': dump({'n': 41234, 'sec': 8412345, 'from': '2015-01-02', 'to': str(end), 'y': [[str(y), 700000 + y] for y in range(2015, end.year + 1)], 'top': [[a, 90000 - i * 9000, 400 - i] for i, a in enumerate(ARTISTS)]})}
    return json.loads(json.dumps(D)), now

def about(D):
    size = lambda x: len(json.dumps(x, ensure_ascii=False).encode()); G = {}
    for k, v in D.items(): g = '/'.join(p for p in k[len(U) + 1:].split('/')[:2] if p not in ('u',)); c = G.setdefault(g, [0, 0, 0]); c[0] += 1; c[1] += size(v); c[2] = max(c[2], size(v))
    return G

if __name__ == '__main__':
    name = sys.argv[1] if len(sys.argv) > 1 else 'spring'; D, now = build(name)
    if len(sys.argv) > 2: open(sys.argv[2], 'w', encoding='utf-8').write(json.dumps(D, ensure_ascii=False)); print('written', sys.argv[2])
    print(f'{name}: {len(D)} documents, ends {now:%d/%m/%Y %H:%M}'); print(f'{"":26}{"documents":>10}{"kB":>9}{"largest kB":>12}')
    for g, (n, b, m) in about(D).items(): print(f'{g:26}{n:>10}{b / 1000:>9.1f}{m / 1000:>12.1f}')
