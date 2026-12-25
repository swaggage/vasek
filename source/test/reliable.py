"""The bugs from docs/qa/reliability-bugs.md, one check each: nothing lost when two devices, a bad connection, a refused save, a
damaged record or midnight get in the way. The first half uses the test page, the second half the website with a stand-in database.
Usage: python3 test/reliable.py [saving focus damaged phone bank cals gym small_ website]"""
import asyncio, datetime, functools, http.server, json, socketserver, threading
from kit import *
import kit
open_app = peek('reliable'); NOW = datetime.datetime(2026, 12, 24, 12, 0); P = U + '/planner'; M12 = U + '/money/months/2026-12'; M11 = U + '/money/months/2026-11'
SL = {'alarms': {}, 'nights': {}, 'cur': None}
PUT = "([p, d]) => { window.__data.set(p, d); window.__notify(); }"  # a change from the other device
async def put(p, path, d): await p.evaluate(PUT, [path, d]); await tick(p, 100)

async def saving(b):
    print('Only what changed is saved')
    p = await open_app(b, PHONE, {P: planner(remindLead=10, theme='dark'), P + '/habits/h1': {'name': 'Stretch', 'order': 1, 'doneDates': {'2026-12-22': True}}, P + '/tasks/t1': task('Essay', '2026-12-24', notes='old')}, NOW)
    r = await p.evaluate("(() => { window.__data.get('%s').settings.remindLead = 30; S.settings.focusWork = 50; saveSettings(); })" % P); await tick(p)
    s = (await data(p))[P]['settings']; ok('changing one setting leaves what the other device changed', s['focusWork'] == 50 and s['remindLead'] == 30 and s['theme'] == 'dark', s)
    await p.evaluate("() => { window.__data.get('%s/habits/h1').doneDates['2026-12-23'] = true; toggleHabit('h1', '2026-12-24'); }" % P); await tick(p, 600)
    d = (await data(p))[P + '/habits/h1']['doneDates']; ok('ticks from two devices both stay', set(d) == {'2026-12-22', '2026-12-23', '2026-12-24'}, d)
    await p.evaluate("() => { window.__data.get('%s/tasks/t1').notes = 'from the laptop'; toggleDone('t1'); }" % P); await tick(p)
    t = (await data(p))[P + '/tasks/t1']; ok('ticking a task keeps notes written on the laptop', t['done'] and t['notes'] == 'from the laptop', t)
    await p.evaluate("() => { const t = clone(S.tasks.get('t1')); window.__data.delete('%s/tasks/t1'); t.title = 'Essay 2'; putTask(t); }" % P); await tick(p)
    ok('a change to a task the laptop deleted doesn’t bring it back', P + '/tasks/t1' not in await data(p))
    await p.evaluate("() => { const el = document.createElement('i'); toggleHabit('h1', '2026-12-24'); toggleHabit('h1', '2026-12-21', el); S.habits.get('h1').name = 'Yoga'; }"); await tick(p, 500)
    h = (await data(p))[P + '/habits/h1']; ok('a tick on its way out uses the newest copy', h['doneDates'].get('2026-12-21') and '2026-12-24' not in h['doneDates'], h)
    await p.context.close()

    print('Moving several things at once')
    T = {P + '/tasks/m%d' % i: task('Job %d' % i, '2026-12-2%d' % i) for i in (1, 2, 3)}
    p = await open_app(b, PHONE, {P: planner(), **T}, NOW); n0 = await p.evaluate("window.__batches || 0")
    await p.evaluate("() => moveAll(leftovers(), '2026-12-24', 'Moved')"); await tick(p); D = await data(p)
    ok('Move all moves all of them', all(D[k]['date'] == '2026-12-24' for k in T) and await p.evaluate("window.__batches || 0") == n0, [D[k]['date'] for k in T])  # each by itself: in one save, a task deleted elsewhere would stop them all
    await p.click('#toast button'); await tick(p); D = await data(p); ok('and Undo puts them all back', [D[k]['date'] for k in sorted(T)] == ['2026-12-21', '2026-12-22', '2026-12-23'], [D[k]['date'] for k in T])
    await p.context.close()

    print('Money and shopping')
    p = await open_app(b, PHONE, {P: planner(), U + '/money': {'bal': {'p': 5000, 'd': '2026-12-01', 'at': 1}}, M12: {'tx': {'a': {'k': 'out', 'p': 450, 'c': 'eat', 'n': 'Lunch', 'd': '2026-12-02', 'at': 5}}},
        U + '/shop': {'items': {**{'x%d' % i: None for i in range(70)}, 'milk': {'n': 'Milk', 'q': 1, 'c': 'dairy', 'done': True, 'at': 1}}}}, NOW)
    n0 = await p.evaluate("window.__batches || 0"); await p.evaluate("() => { openSpend(allTx()[0]); S.lsh.d = '2026-11-30'; spendSave(); }"); await tick(p); D = await data(p)
    ok('moving a payment to another month is one save', D[M12]['tx']['a'] is None and D[M11]['tx']['a']['p'] == 450 and await p.evaluate("window.__batches") == n0 + 1, D.get(M11))
    await p.evaluate("() => { window.__data.get('%s/shop').items.eggs = { n: 'Eggs', q: 1, c: 'dairy', done: false, at: 2 }; clearTicked(); }" % U); await tick(p); it = (await data(p))[U + '/shop']['items']
    ok('tidying the list keeps what was just added on the laptop', it.get('eggs', {}).get('n') == 'Eggs' and len(it) < 5, list(it)[:8])
    await p.context.close()

async def focus(b):
    print('Focus'); f = {'id': 'f1', 'startedAt': ms(2026, 12, 23, 23, 40), 'work': 25, 'brk': 5, 'label': 'Essay'}
    p = await open_app(b, LAPTOP, {P: planner(), U + '/focus': f, U + '/focuslog': {'days': {'2026-12-20': {'z': 30}, '2020-01-01': {'old': 5}}, 'tags': {'old': 'x', 'z': 'y'}, 'at': {}}}, NOW)
    await tick(p, 1500); L = (await data(p))[U + '/focuslog']
    ok('a timer that ended while Dingus was closed is logged, on the day it started', L['days'].get('2026-12-23') == {'f1': 25} and '2026-12-24' not in L['days'], L)
    ok('and the days before are still there', L['days']['2026-12-20'] == {'z': 30} and L['tags']['f1'] == 'Essay', L); ok('labels go with the days that are cleared out', '2020-01-01' not in L['days'] and 'old' not in L['tags'], L)
    await p.evaluate("() => focusCatch()"); await tick(p); ok('and only once', (await data(p))[U + '/focuslog']['days'].get('2026-12-23') == {'f1': 25}); await p.context.close()

async def damaged(b):
    print('Damaged records'); bad = {P: planner(trips=None), P + '/tasks/a': {'title': 12, 'date': '2026-12-24', 'start': 9, 'priority': None}, P + '/tasks/b': {'title': None, 'date': 'soon', 'repeat': 'daily', 'subtasks': 5}, P + '/tasks/c': task('Fine', '2026-12-24'),
        P + '/habits/h': {'name': None, 'doneDates': None}, U + '/me': {'cd': {'x': {'n': 'Exam', 'd': 'someday'}, 'y': {'n': 'Trip', 'd': '2027-01-05'}}}, U + '/ext': {'cals': {'k': {'n': 'Uni', 'on': True, 'at': 1}}, 'ev': {'k': {'not': 'a list'}}}}
    p = await open_app(b, PHONE, bad, NOW); t = await p.inner_text('#main')
    ok('Home still draws', 'Good' in await p.inner_text('.top') and 'Trip' in t and await p.locator('.brk').count() == 0, t[:200])
    for v in ('day', 'week', 'month', 'year'): await p.evaluate("v => go(v, todayStr())", v); await tick(p)
    ok('the calendar still draws', await p.locator('.brk').count() == 0); kept_ = await data(p); ok('and nothing was changed by reading it', kept_[P + '/tasks/b']['date'] == 'soon')
    for size, ru in ((PHONE, False), (LAPTOP, True)):
        q = await open_app(b, size, {P: planner(), P + '/tasks/a': task('Fine', '2026-12-24')}, NOW, ru=ru); before = len(kit.errors)
        await q.evaluate("() => { S.oldItems = S.tasks; S.tasks = { get size() { return 1; }, values() { throw new Error('test'); }, get() {} }; render(); }"); await tick(q)
        ok('a page that can’t be drawn says so' + (' in Russian' if ru else ''), await q.locator('.brk').count() == 1 and ('Не удалось' if ru else 'couldn’t be shown') in await q.inner_text('.brk')); await layout(q, 'broken page ' + ('laptop' if size == LAPTOP else 'phone')); await shot(q, 'rel_broken_' + ('ru' if ru else 'en'))
        await q.evaluate("() => { S.tasks = S.oldItems; render(); }"); await tick(q); ok('and it comes back by itself', await q.locator('.brk').count() == 0); ok('the mistake is kept for an export', 'test' in await q.evaluate("localStorage.getItem('vasek.oops')")); await q.context.close()
    await p.context.close()
    p = await open_app(b, PHONE, {P: planner(focusVol='loud')}, NOW); s = await p.evaluate("(() => { try { soundPlay('rain'); soundPlay('rain'); soundStop(); return 'plays'; } catch (e) { return String(e); } })()")
    ok('a sound volume that is not a number does not stop the focus sound', s == 'plays', s); await p.context.close()

FAILS = "const np = Capacitor.nativePromise; window.__fail = {}; Capacitor.nativePromise = (p, m, o) => { if (window.__fail[m]) { window.__fail[m]--; window.__tries = (window.__tries || 0) + 1; return Promise.reject(new Error('busy')); } return np(p, m, o); };"
def full(**k): return {P: planner(), U + '/sleep': SL, U + '/ext': {}, U + '/me': {}, U + '/money': {'bal': {'p': 1, 'd': '2026-12-01', 'at': 1}}, **k}
async def phone(b):
    print('What the phone is told')
    p = await open_app(b, PHONE, full(**{P + '/tasks/r': task('Pills', '2026-12-01', start='09:00', repeat={'type': 'daily'}), P + '/tasks/x': task('Late call', '2026-12-25', start='00:05')}), NOW, native=True, extra=FAILS)
    await tick(p, 2500); c = await calls(p, 'setReminders'); ok('reminders are sent', len(c) == 1, len(c)); it = c[-1]['items']; days = {datetime.datetime.fromtimestamp(x['at'] / 1000).date() for x in it if x['id'].startswith('tr20')}
    ok('three weeks ahead', len(days) >= 20, len(days)); ok('within Android’s limit', len(it) <= 301, len(it)); ok('the last one says to open Dingus', any(x['id'].startswith('kp') and 'Open Dingus' in x['title'] for x in it[-4:]), it[-4:])
    m = [x for x in it if x['id'].startswith('ms')]; ok('a summary written for later says how old it is', 'as of' not in m[0]['text'] and m[-1]['text'].endswith('as of 24/12'), m[-1]['text'])
    await p.evaluate("() => { window.__fail.setReminders = 2; window.__tries = 0; putTask(newTask({ title: 'New one', date: '2026-12-26' })); }"); await tick(p, 2500); ok('when the phone doesn’t take them', await p.evaluate("window.__tries") == 1)
    await tick(p, 100000); c = await calls(p, 'setReminders'); ok('they’re sent again', len(c) == 2 and any(x['title'] == 'New one' for x in c[-1]['items']), len(c))
    for m_, go_ in (('setWidget', "putTask(newTask({ title: 'Second', date: '2026-12-24' }))"), ('setAlarms', "saveAlarm({ t: '08:00', days: [1], on: true }, true)")):
        n = len(await calls(p, m_)); await p.evaluate("([m]) => { window.__fail[m] = 1; }", [m_]); await p.evaluate('() => { ' + go_ + ' }'); await tick(p, 45000); ok(m_ + ' too', len(await calls(p, m_)) > n and await p.evaluate("m => window.__fail[m]", m_) == 0)
    await p.context.close()
    p = await open_app(b, PHONE, {P: planner(), P + '/tasks/a': task('Real', '2026-12-26')}, NOW, native=True, extra="window.__LATE = 1;"); await p.evaluate("() => { S.meLoaded = false; S.conAt = Date.now(); RMS = ''; window.__calls = []; remindSync(); }"); await tick(p, 5000)
    ok('nothing is sent while something hasn’t loaded', not await calls(p, 'setReminders')); await tick(p, 16000); ok('but it doesn’t wait for ever', len(await calls(p, 'setReminders')) == 1)
    await p.evaluate("() => { S.confirmed = false; S.tasks = new Map(); S.evs = new Map(); window.__calls = []; RMS = ''; remindSync(); }"); await tick(p, 25000); ok('no answer never means no tasks', not await calls(p, 'setReminders')); await p.context.close()
    print('Around midnight'); p = await open_app(b, LAPTOP, {P: planner(remindLead=30), P + '/tasks/x': task('Late call', '2026-12-25', start='00:05')}, datetime.datetime(2026, 12, 24, 23, 34)); await tick(p, 90000); t = await p.inner_text('#remind')
    ok('just after midnight is reminded just before', 'Late call' in t and '00:05' in t, t); await p.context.close()
    print('Woken by an alarm before the records are in'); p = await open_app(b, PHONE, full(), datetime.datetime(2026, 12, 24, 7, 31), native=True); await p.evaluate("() => { S.sleepLoaded = false; window.__events = [{ type: 'dismiss', at: Date.now() - 60000, id: 'a' }]; handleUrl('vasek://woke'); }"); await tick(p, 1500)
    ok('the morning questions wait for them', await p.locator('#sheet .ck-t').count() == 0); await p.evaluate("() => { S.sleepLoaded = true; }"); await tick(p, 1500); ok('then the time you got up is filled in', await p.evaluate("S.chk && S.chk.wake") == '07:30', await p.evaluate("S.chk")); await p.context.close()

BANK = "window.__log = [{ id: 'p1', p: 450, who: 'Tesco', at: %d }]; Capacitor.PluginHeaders = null; const np2 = Capacitor.nativePromise; Capacitor.nativePromise = (p, m, o) => { if (m === 'getBankLog') return Promise.resolve({ items: window.__log }); if (m === 'clearBankLog') { window.__log = window.__log.filter(x => !o.ids.includes(x.id)); } return np2(p, m, o); };" % ms(2026, 12, 24, 11)
async def bank(b):
    print('Payments logged from a notification')
    p = await open_app(b, PHONE, {**full(), P: planner(bank=True), M12: {'tx': {}}}, NOW, native=True, extra=BANK + "window.__noAnswer = true;"); await tick(p, 3000); tx = (await data(p))[M12]['tx']
    ok('it joins your spending', 'cpp1' in tx, tx); ok('the phone keeps it until it’s saved online', await p.evaluate("window.__log.length") == 1); await p.evaluate("() => { dropTx('cpp1', '2026-12'); }"); await tick(p); await p.evaluate("() => bankSync()"); await tick(p); ok('one you undid doesn’t come back', (await data(p))[M12]['tx']['cpp1'] is None)
    await p.evaluate("() => { window.__noAnswer = false; return bankSync(); }"); await tick(p); ok('then the phone lets go of it', await p.evaluate("window.__log.length") == 0); await p.context.close()
    print('Exporting while Money is locked'); lock = "try { localStorage.setItem('vasek.mlock', 'n'); } catch (e) {} const np3 = Capacitor.nativePromise; Capacitor.nativePromise = (p, m, o) => m === 'unlock' ? (window.__asked = (window.__asked || 0) + 1, Promise.resolve({ ok: !!window.__yes })) : np3(p, m, o);"
    p = await open_app(b, PHONE, {**full(), M12: {'tx': {}}}, NOW, native=True, extra=lock); await p.evaluate("() => { window.__calls = []; return exportAll(); }"); await tick(p); ok('it asks, and a no saves nothing', await p.evaluate("window.__asked") == 1 and not await calls(p, 'saveFile') and 'locked' in await p.inner_text('#toast'), await p.inner_text('#toast'))
    await p.evaluate("() => { window.__yes = true; exportAll(); }"); await tick(p, 1500); ok('a yes saves it', len(await calls(p, 'saveFile')) == 1); await p.context.close()

ICS = """BEGIN:VCALENDAR
BEGIN:VEVENT
UID:a
DTSTART;TZID=Europe/London:20261201T090000
DTEND;TZID=Europe/London:20261201T100000
RRULE:FREQ=DAILY;UNTIL=20261205
SUMMARY:Lab
END:VEVENT
END:VCALENDAR"""
async def cals(b):
    print('Calendars'); web = "const np4 = Capacitor.nativePromise; Capacitor.nativePromise = (p, m, o) => m === 'fetchText' ? (window.__fetch = (window.__fetch || 0) + 1, window.__down ? Promise.reject(new Error('no internet')) : Promise.resolve({ text: %s })) : np4(p, m, o);" % json.dumps(ICS.replace('\n', '\r\n'))
    ext = {'cals': {'k': {'n': 'Uni', 'u': 'https://x.test/a.ics', 'c': 'sky', 'on': True, 'at': ms(2026, 12, 24, 5), 'cnt': 1}}, 'ev': {'k': json.dumps([[ms(2026, 12, 24, 15), ms(2026, 12, 24, 16), 'Old copy', '', 0]])}}
    p = await open_app(b, PHONE, {P: planner(), U + '/ext': ext}, NOW, native=True, extra=web + 'window.__down = true;'); ok('events saved the old way still show', 'Old copy' in await p.evaluate("JSON.stringify(extOn('2026-12-24'))")); await tick(p, 2500); c = (await data(p))[U + '/ext']['cals']['k']
    ok('a failed update keeps the time of the last good one', c['at'] == ms(2026, 12, 24, 5) and c['err'] and c['fn'] == 1, c); n = await p.evaluate("window.__fetch"); await tick(p, 200000); ok('it doesn’t keep hammering', await p.evaluate("window.__fetch") == n); await p.evaluate("window.__down = false"); await tick(p, 120000); D = await data(p)
    ok('and tries again by itself after 5 minutes', D[U + '/ext']['cals']['k']['err'] is None, D[U + '/ext']['cals']); ok('each calendar has a document of its own', U + '/ext/ev/k' in D and D[U + '/ext']['ev']['k'] is None, list(D)); L = json.loads(D[U + '/ext/ev/k']['ev'])
    ok('“until the 5th” includes the 5th', L[-1][0] == ms(2026, 12, 5, 9), [datetime.datetime.fromtimestamp(x[0] / 1000).isoformat() for x in L]); await p.evaluate("() => calAct('cal-del', null, 'k')"); await tick(p); ok('removing a calendar removes its events', U + '/ext/ev/k' not in await data(p)); await p.context.close()
    p = await open_app(b, PHONE, {P: planner()}, NOW, tz='Europe/Moscow'); r = await p.evaluate("t => icsEvents(t, 0, 4e12).map(x => new Date(x[0]).toISOString())", ICS); ok('a London lecture is at London time when the phone is in Moscow', r[0] == '2026-12-01T09:00:00.000Z', r); await p.context.close()

async def gym(b):
    print('A workout on two devices'); live = {'id': 'w', 'n': 'Push', 's': ms(2026, 12, 24, 11), 'ex': [], 're': None, 'rt': 0, 'u': 5}
    p = await open_app(b, PHONE, {P: planner(), U + '/gym': {'plans': {}, 'live': live}}, NOW); await tick(p, 5000); await put(p, U + '/gym', {'plans': {}, 'live': {**live, 'n': 'Push day', 'u': 9}}); ok('the newer copy wins', await p.evaluate("S.glive.n") == 'Push day')
    await p.evaluate("() => { S.glive.n = 'Mine'; saveLive(true); }"); await put(p, U + '/gym', {'plans': {}, 'live': {**live, 'n': 'Push day', 'rt': 90, 'u': 12}}); ok('a name typed a moment ago stays when the other device saves something else', await p.evaluate("S.glive.n + S.glive.rt") == 'Mine90'); await tick(p, 1000); ok('and is saved', (await data(p))[U + '/gym']['live']['n'] == 'Mine'); await p.context.close()

async def small_(b):
    print('Small things noticed on the way')
    p = await open_app(b, PHONE, {P: planner(), P + '/tasks/a': task('Read "Dune" <3', '2026-12-24')}, NOW); r = await p.evaluate("() => plain({ title: 'a \"b\" <c>', d: '2026-12-24\"<b>', 'k<': 1, n: 5, L: [['<i>', 2]], hist: { '7\" pan': { n: '7\" pan' } } })")
    ok('names keep every character, dates and numbers lose brackets and quotes', r == {'title': 'a "b" <c>', 'd': '2026-12-24b', 'n': 5, 'L': [['i', 2]], 'hist': {'7" pan': {'n': '7" pan'}}}, r); ok('and a title still shows as typed', 'Read "Dune" <3' in await p.inner_text('#main'))
    r = await p.evaluate("t => icsEvents(t, 0, 4e12)[0][2]", 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART:20261201T090000Z\r\nSUMMARY:Watch the 27" screen: part 2\r\nEND:VEVENT\r\nEND:VCALENDAR'); ok('a calendar title with one quote mark is read', r == 'Watch the 27" screen: part 2', r)
    await p.evaluate("() => openForm(Object.assign(newTask({ title: 'Call', date: '2026-12-24', start: '15:00' })))"); await tick(p); c = await p.evaluate("(() => { const s = getComputedStyle(document.querySelector('a.gcal')); return [s.color, s.backgroundColor]; })()"); print('      calendar button:', c); L = [sum(x * w for x, w in zip([int(v) for v in re.findall(r'\d+', k)[:3]], (.21, .72, .07))) for k in c]; ok('the calendar button can be read', abs(L[0] - L[1]) > 100, c); await p.context.close()
    p = await open_app(b, PHONE, {P: planner(), P + '/tasks/a': task('One', '2027-03-27')}, datetime.datetime(2027, 3, 27, 20, 0)); ok('one task left', 'task left today' in await p.inner_text('#main') and '1\ntasks' not in await p.inner_text('#main')); await p.evaluate("() => lifeGo('sleep')"); await tick(p)
    t = await p.inner_text('.slhero'); ok('the night the clocks go forward is an hour shorter', 'only 7h' in t, t); await layout(p, 'sleep, clocks change'); await p.context.close()
    M = {'bal': {'p': 60000, 'd': '2026-12-01', 'at': 1}, 'pay': {'d': '2027-01-15', 'p': 1}, 'subs': {'s': {'n': 'Spotify', 'p': 1199, 'cyc': 'm', 'next': '2027-01-05', 'day': 5, 'c': 'subs'}}, 'buys': {'b': {'n': 'Pen', 'p': 100, 'd': '2026-12-30', 'at': ms(2026, 12, 20)}}}
    p = await open_app(b, PHONE, {P: planner(), U + '/money': M, M12: {'tx': {'a': {'k': 'out', 'p': 195, 'c': 'eat', 'n': 'Tea', 'd': '2026-12-23', 'at': ms(2026, 12, 23)}}}, U + '/me': {'cd': {'x': {'n': 'Экзамен', 'd': '2026-12-30'}}}}, NOW, ru=True)
    ok('a £1.95 payment isn’t taken for a £1 buy', await p.evaluate("buyMatch(buyList()[0])") is None); left = []
    for go_ in ("tabGo('home')", "lifeGo(null)", "lifeGo('money')"):
        await p.evaluate('() => ' + go_); await tick(p); left += await p.evaluate("() => [...document.querySelectorAll('#main *')].filter(e => !e.children.length && !e.closest('[translate=no]') && /\\b(days?|a month|until)\\b/.test(e.textContent)).map(e => e.textContent)")
    ok('nothing with a number in it is left in English', not left, left); await p.context.close()

# ---------- the website itself, with the stand-in database ----------
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
async def website(b):
    print('The website: refused saves and lost connections'); srv = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT / 'pwa'))); threading.Thread(target=srv.serve_forever, daemon=True).start(); url = f'http://127.0.0.1:{srv.server_address[1]}/'
    async def fake(r): await r.fulfill(status=200, content_type='application/javascript', body=(ROOT / 'test' / 'fakefb' / r.request.url.split('/')[-1]).read_text())
    for size, ru in ((PHONE, False), (LAPTOP, True)):
        ctx = await b.new_context(viewport={'width': size[0], 'height': size[1]}, service_workers='block'); await ctx.route('https://www.gstatic.com/firebasejs/**', fake); await ctx.route('**/fonts.*/**', lambda r: r.abort()); await ctx.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=503, body='{}'))
        async def peeky(r): s = (ROOT / 'pwa' / 'app.js').read_text(); at = s.rindex('}'); await r.fulfill(status=200, content_type='application/javascript', body=s[:at] + 'window.__e = s => eval(s);\n' + s[at:])
        await ctx.route('**/app.js*', peeky); p = await ctx.new_page(); p.on('pageerror', lambda e: errors.append(str(e))); await p.goto(url); await p.wait_for_timeout(700); await p.click('#gsign'); await p.wait_for_function("window.__e && window.__e('S.confirmed && S.settingsLoaded')"); await p.wait_for_timeout(1500)
        E = lambda s: p.evaluate("s => window.__e(s)", s)
        if ru: await E("S.settings.lang = 'ru', saveSettings()"); await p.wait_for_timeout(300); await p.reload(); await p.wait_for_function("window.__e && window.__e('S.confirmed')"); await p.wait_for_timeout(1500)
        await p.evaluate("window.__refuse = p => /tasks/.test(p)"); await E("putTask(newTask({ title: 'Refused', date: todayStr() }))"); await p.wait_for_timeout(400)
        t = await p.inner_text('#toast'); ok('a refused save is said out loud' + (' in Russian' if await E('RUON') else ''), 'wasn’t saved' in t or 'не сохранилось' in t, t); await p.evaluate("window.__refuse = null")
        path = await E("store.tasks.path"); n = await p.evaluate("p => window.__lose(p)", path); await p.wait_for_timeout(300); ok('a lost connection shows as not up to date', n >= 1 and await E("S.status") == 'stale', [n, await E("S.status")]); await shot(p, 'rel_stale_' + ('laptop' if ru else 'phone')); await layout(p, 'not up to date')
        await p.wait_for_timeout(5600); await E("putTask(newTask({ title: 'After', date: todayStr() }))"); await p.wait_for_timeout(300); ok('and it listens again by itself', await E("S.status") == 'ready' and await E("[...S.tasks.values()].some(t => t.title === 'After')"), await E("S.status"))
        if not ru:
            await p.evaluate("window.__refuse = p => /focuslog$/.test(p)"); await E("bkRestore({ docs: { 'focuslog': { days: { '2026-12-01': { a: 5 } } }, 'planner/tasks/zz': { title: 'Back' } } })"); await p.wait_for_timeout(600); t = await p.inner_text('#toast'); ok('an import says what the server refused', 'couldn’t be put back' in t, t)
        await ctx.close()
    srv.shutdown()

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        for f in [f for f in (saving, focus, damaged, phone, bank, cals, gym, small_, website) if len(sys.argv) < 2 or f.__name__ in sys.argv]:
            try: await f(b)
            except Exception as e: ok(f.__name__ + ' ran to the end', False, repr(e))
        await b.close()
    finish()
asyncio.run(main())
