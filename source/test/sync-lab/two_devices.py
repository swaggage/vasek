"""Two devices, one account: what survives when both change things offline and then reconnect.

Runs the built website twice (a "laptop" and a "phone" browser) with the REAL Firebase 10.14.1 code against Google's
Firestore emulator on this computer, so merges, queues, refusals and offline copies behave as they do for real. The
stand-ins in mock.js and fakefb/ can't show this: they never refuse, never answer from an old copy, and merge {} differently.

It never touches the real database: the project name is swapped for "demo-dingus" and every address except this computer is blocked.
Read-only for the app: it serves source/pwa/ from memory with one extra line that lets the test look inside.

  cd source && python3 build.py && python3 build_pwa.py
  python3 test/sync-lab/two_devices.py [part of a name …]

Setting up once, outside this repo (needs Node and Java), and leaving the emulator running:
  mkdir -p /tmp/lab && cd /tmp/lab && npm init -y && npm i firebase@10.14.1 firebase-tools@13
  echo '{"firestore":{"rules":"r.rules"},"emulators":{"firestore":{"port":8085},"ui":{"enabled":false}}}' > firebase.json
  echo 'service cloud.firestore { match /databases/{d}/documents { match /{x=**} { allow read, write: if true; } } }' > r.rules
  npx firebase emulators:start --only firestore --project demo-dingus
Another place for the Firebase files: FIREBASE_JS=…/node_modules/firebase. Another address: FIRESTORE_EMULATOR_HOST=127.0.0.1:8085

"kept" is good. "LOST" on a line marked (known) is a finding from docs/qa/sync-and-perf-audit.md that hasn't been fixed yet: when it is,
the line turns to "kept" and the mark can go. The run fails only if something that used to survive is lost, or a check couldn't run."""
import asyncio, datetime, json, os, pathlib, sys, urllib.error, urllib.request
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
PWA = ROOT / 'pwa'; FAKE = ROOT / 'test' / 'fakefb'
FB = pathlib.Path(os.environ.get('FIREBASE_JS', '/tmp/lab/node_modules/firebase'))
EMU = os.environ.get('FIRESTORE_EMULATOR_HOST', '127.0.0.1:8085')
SITE = 'http://127.0.0.1:8099/'  # nothing listens here: every file is answered below
CDN = 'https://www.gstatic.com/firebasejs/10.14.1/'
TYPES = {'.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/json'}

def app_js():  # the app is one block; the extra line lets page.evaluate reach const and let too
    t = (PWA / 'app.js').read_text(); at = t.rindex('}')
    return t[:at] + 'window.__e = s => eval(s);\n' + t[at:]
APP = app_js()
CONFIG = 'export const firebaseConfig = { apiKey: "demo", authDomain: "demo.invalid", projectId: "demo-dingus", appId: "demo" };'
STORE = ("export * from './real-firestore.js'; import { initializeFirestore as go } from './real-firestore.js';"
         f"export const initializeFirestore = (app, o) => go(app, Object.assign({{}}, o, {{ host: '{EMU}', ssl: false }}));"
         "import { where as w0 } from './real-firestore.js'; export const where = (k, ...a) => { if (k === 'done' || k === 'updatedAt') window.__part = (window.__part || 0) + 1; return w0(k, ...a); };")  # counts the small listeners of light() in shell.js

async def serve(route):
    u = route.request.url; js = {'content_type': 'application/javascript', 'headers': {'Access-Control-Allow-Origin': '*'}}
    if u.startswith(f'http://{EMU}/'): return await route.continue_()
    if u.startswith(CDN):
        f = u[len(CDN):].split('?')[0]
        if f == 'firebase-firestore.js': return await route.fulfill(body=STORE, **js)
        if f == 'real-firestore.js': return await route.fulfill(body=(FB / 'firebase-firestore.js').read_text(), **js)
        if f == 'firebase-app.js': return await route.fulfill(body=(FB / f).read_text(), **js)
        if f == 'firebase-auth.js': return await route.fulfill(body=(FAKE / f).read_text(), **js)
    if u.startswith(SITE):
        f = u[len(SITE):].split('?')[0] or 'index.html'
        if f == 'app.js': return await route.fulfill(body=APP, **js)
        if f == 'firebase-config.js': return await route.fulfill(body=CONFIG, **js)
        p = PWA / f
        if p.is_file(): return await route.fulfill(body=p.read_bytes(), content_type=TYPES.get(p.suffix, 'text/plain'))
    await route.abort()

def plain(v):  # one Firestore REST value as an ordinary one
    k, x = next(iter(v.items()))
    return {n: plain(y) for n, y in x.get('fields', {}).items()} if k == 'mapValue' else [plain(y) for y in x.get('values', [])] if k == 'arrayValue' else int(x) if k == 'integerValue' else None if k == 'nullValue' else x
def server(uid, path):  # what the database itself holds now, past both devices: a document, or a list for a collection
    url = f'http://{EMU}/v1/projects/demo-dingus/databases/(default)/documents/data/users/{uid}/{path}?pageSize=300'
    try: r = json.loads(urllib.request.build_opener(urllib.request.ProxyHandler({})).open(urllib.request.Request(url, headers={'Authorization': 'Bearer owner'}), timeout=10).read())
    except urllib.error.HTTPError as e:
        if e.code == 404: return None
        raise
    one = lambda d: {k: plain(v) for k, v in d.get('fields', {}).items()}
    return one(r) if 'name' in r else {d['name'].split('/')[-1]: one(d) for d in r.get('documents', [])}

class Device:
    def __init__(s, name, ctx): s.name, s.ctx, s.page = name, ctx, None
    async def js(s, code, arg=None):  # code is the inside of an async function that sees everything in the app; A is arg
        return await s.page.evaluate("([c, a]) => { window.__a = a; return window.__e('(async A => {' + c + '})(window.__a)'); }", [code, arg])
    async def open(s, wait=True):
        s.page = await s.ctx.new_page(); s.page.set_default_timeout(20000); await s.page.goto(SITE)
        if wait: await s.ready()
    async def ready(s):
        await s.page.wait_for_function("window.__e && window.__e('S.confirmed && S.settingsLoaded && S.habitsLoaded && S.sleepLoaded && S.meLoaded && S.mtxLoaded && S.draftsLoaded && S.gym && S.shop && S.flogIn') === true")
    async def shut(s): await s.page.close(); s.page = None
    async def net(s, on): await s.ctx.set_offline(not on)
    async def sent(s):  # everything this device had waiting has been answered by the database
        await s.js("await Promise.all([...queues.values()]); for (let i = 0; i < 5; i++) if ((await store.db.settled(15000)).ok) return; throw new Error('still waiting')")

class Pair:
    def __init__(s, uid, a, b): s.uid, s.laptop, s.phone = uid, a, b
    async def seed(s, docs):  # { path: document }
        await s.laptop.js("for (const [p, d] of Object.entries(A)) await store.db.doc('data/users/' + store.uid + '/' + p).set(d);", docs); await s.laptop.sent()
    async def same(s, test):  # both devices have heard about it
        for d in (s.laptop, s.phone): await d.page.wait_for_function('c => window.__e(c)', arg='!!(' + test + ')')
    async def apart(s, on_laptop, on_phone):  # both offline, each makes a change, then the laptop comes back first and the phone second
        for d in (s.laptop, s.phone): await d.net(False)
        await s.laptop.js(on_laptop); await asyncio.sleep(.05); await s.phone.js(on_phone)
        for d in (s.laptop, s.phone): await d.net(True); await d.sent()
        await asyncio.sleep(.6)
    def db(s, path): return server(s.uid, path)

CASES = []
def case(name, known=None):
    def add(f): CASES.append((name, known, f)); return f
    return add
T = lambda t, **k: dict({'title': t, 'notes': '', 'date': None, 'week': None, 'start': None, 'duration': None, 'repeat': None, 'priority': 'medium', 'subtasks': [], 'done': False, 'doneAt': None, 'doneDates': {}, 'overrides': {}, 'createdAt': 1, 'updatedAt': 1}, **k)
STEPS = [{'id': 'a', 'text': 'One', 'done': False}, {'id': 'b', 'text': 'Two', 'done': False}]

# ---------- tasks and habits ----------
@case('task: different details changed on each device')
async def _(p):
    await p.seed({'planner/tasks/t1': T('Essay')}); await p.same("S.tasks.get('t1')")
    await p.apart("putTask(Object.assign(clone(S.tasks.get('t1')), { priority: 'high' }))", "putTask(Object.assign(clone(S.tasks.get('t1')), { notes: 'from phone' }))")
    t = p.db('planner/tasks/t1'); return t['priority'] == 'high' and t['notes'] == 'from phone', t
@case('task: a repeating task ticked on two different days')
async def _(p):
    await p.seed({'planner/tasks/t1': T('Read', date='2026-01-01', repeat={'type': 'daily'})}); await p.same("S.tasks.get('t1')")
    await p.apart("toggleDone('t1', '2026-01-02')", "toggleDone('t1', '2026-01-03')"); d = p.db('planner/tasks/t1')['doneDates']; return len(d) == 2, d
@case('task: a different step ticked on each device', 'S6')
async def _(p):
    await p.seed({'planner/tasks/t1': T('Pack', subtasks=STEPS)}); await p.same("S.tasks.get('t1')")
    tick = lambda i: f"const t = clone(S.tasks.get('t1')); t.subtasks.find(x => x.id === '{i}').done = true; putTask(t)"
    await p.apart(tick('a'), tick('b')); d = p.db('planner/tasks/t1')['subtasks']; return all(x['done'] for x in d), d
@case('task: the form is open on the laptop while the phone changes the task')
async def _(p):
    await p.seed({'planner/tasks/t1': T('Dentist', date='2027-02-08', start='10:00')}); await p.same("S.tasks.get('t1')")
    await p.laptop.js("openForm(S.tasks.get('t1'))"); await p.phone.js("putTask(Object.assign(clone(S.tasks.get('t1')), { start: '15:30' }))"); await p.phone.sent()
    await p.same("S.tasks.get('t1').start === '15:30'"); await p.laptop.js("F.priority = 'high'; saveForm()"); await p.laptop.sent()
    t = p.db('planner/tasks/t1'); return t['start'] == '15:30', {k: t[k] for k in ('start', 'priority')}
@case('task: deleted on the laptop, edited on the phone', 'S8')
async def _(p):
    await p.seed({'planner/tasks/t1': T('Old')}); await p.same("S.tasks.get('t1')"); await p.phone.js("window.__said = []; const o = toast; window.addEventListener('dingus-refused', e => window.__said.push(e.detail.code))")
    await p.apart("removeTask('t1')", "putTask(Object.assign(clone(S.tasks.get('t1')), { notes: 'an hour of notes' }))")
    said = await p.phone.js("return window.__said"); return p.db('planner/tasks/t1') is not None or bool(said), {'saved': p.db('planner/tasks/t1'), 'told': said}
@case('tasks: "Move all" on the phone while the laptop deletes one of them')
async def _(p):
    await p.seed({f'planner/tasks/t{i}': T(f'Task {i}', date='2026-01-05') for i in range(6)}); await p.same("S.tasks.size === 6")
    await p.apart("removeTask('t3')", "putTasks([...S.tasks.values()].map(t => Object.assign(clone(t), { date: '2027-02-01' })))")
    d = {k: v['date'] for k, v in p.db('planner/tasks').items()}; return all(v == '2027-02-01' for v in d.values()), d
@case('habit: ticked on two devices on different days, renamed on one')
async def _(p):
    await p.seed({'planner/habits/h1': {'name': 'Water', 'doneDates': {}, 'order': 1, 'createdAt': 1}}); await p.same("S.habits.get('h1')")
    await p.apart("toggleHabit('h1', '2026-01-02'); putHabit(Object.assign(clone(S.habits.get('h1')), { name: 'Drink water' }))", "toggleHabit('h1', '2026-01-03')")
    h = p.db('planner/habits/h1'); return h['name'] == 'Drink water' and len(h['doneDates']) == 2, h
@case('routine: a step added on each device', 'S6')
async def _(p):
    await p.seed({'planner/routines/r1': {'name': 'Morning', 'steps': [{'id': 'a', 'text': 'Shower'}], 'order': 1}}); await p.same("S.routines.get('r1')")
    add = lambda w: f"const r = clone(S.routines.get('r1')); r.steps.push({{ id: '{w}', text: '{w}' }}); putRoutine(r)"
    await p.apart(add('Coffee'), add('Creatine')); d = [x['text'] for x in p.db('planner/routines/r1')['steps']]; return len(d) == 3, d
@case('settings: a different one changed on each device')
async def _(p):
    await p.seed({'planner': {'schema': 1, 'settings': {'reviewTime': '21:00', 'sleep': {'wake': '07:30', 'need': 480}}}}); await p.same("(S.settings.sleep || {}).wake === '07:30'")
    await p.apart("S.settings.reviewTime = '20:00'; saveSettings()", "setSleep({ wake: '06:45' })"); s = p.db('planner')['settings']
    return s['reviewTime'] == '20:00' and s['sleep']['wake'] == '06:45', s

# ---------- Home, sleep, focus ----------
@case('weekly goals: a different goal ticked on each device', 'S6')
async def _(p):
    await p.seed({'me': {'weeks': {'2026-12-21': {'goals': [{'t': 'Essay', 'done': False}, {'t': 'Gym', 'done': False}]}}}}); await p.same("(S.me.weeks['2026-12-21'] || {}).goals")
    tick = lambda i: f"const G = clone(S.me.weeks['2026-12-21'].goals); G[{i}].done = true; saveMe({{ weeks: {{ '2026-12-21': {{ goals: G }} }} }})"
    await p.apart(tick(0), tick(1)); g = p.db('me')['weeks']['2026-12-21']['goals']; return all(x['done'] for x in g), g
@case('water: a glass added on each device', 'S7')
async def _(p):
    await p.same('S.fdLoaded'); add = "saveDay(todayStr(), { w: fWater(todayStr()) + 250 })"
    await p.apart(add, add); m = p.db('food/months'); w = [d['w'] for x in m.values() for d in x['d'].values()]; return w == [500], w
@case('alarm: new time on the laptop, switched off and on again on the phone')
async def _(p):
    await p.seed({'sleep': {'alarms': {'a1': {'t': '07:30', 'days': [1, 2, 3, 4, 5], 'on': True, 'at': 1}}, 'nights': {}}}); await p.same("S.sleep.alarms.a1")
    flip = lambda on: f"sleepChange({{ target: {{ dataset: {{ alarm: 'a1' }}, checked: {on} }} }});"  # the switch itself
    await p.apart("const a = alarmList()[0]; a.t = '05:45'; saveAlarm(a, true)", flip('false') + flip('true')); a = p.db('sleep')['alarms']['a1']; return a['t'] == '05:45', a
@case('night: check-in on the laptop, then the phone opens with an old copy and the alarm’s wake-up time')
async def _(p):
    await p.seed({'sleep': {'alarms': {}, 'nights': {'2026-01-01': {'bed': 1, 'wake': 2}}}}); await p.same("S.sleep.nights['2026-01-01']"); await p.phone.shut()
    await p.laptop.js("const w = atMin(todayStr(), 450); saveSleep({ nights: { [todayStr()]: { bed: w - 8 * 36e5, wake: w, q: 4, lat: 5, awn: 0, awm: 0, chk: true, src: 'manual', at: Date.now() } } })"); await p.laptop.sent()
    await p.phone.open(False); await p.phone.page.wait_for_function("window.__e && window.__e('S.sleepLoaded')"); await p.phone.js("logWake(atMin(todayStr(), 452), { src: 'alarm', snz: 0 })")  # what nativeEvents does as soon as S.sleepLoaded
    await p.phone.ready(); await p.phone.sent(); n = p.db('sleep')['nights']; n = n[max(n)]; return bool(n['bed'] and n['chk']), n
@case('focus: a session finished on each device')
async def _(p):
    go = lambda i, m: f"const at = Date.now() - {m} * 60000 - {i}; S.focus = null; logFocus({{ id: 'f{i}', startedAt: at, began: at, work: {m}, brk: 5, label: 'L{i}' }}, {m})"
    await p.apart(go(1, 25), go(2, 50)); d = [m for x in p.db('focuslog')['days'].values() for m in x.values()]; return sorted(d) == [25, 50], d
@case('focus: a session still running on each device', 'S9')
async def _(p):
    go = lambda i: f"S.focus = {{ id: 'f{i}', label: '', taskId: null, startedAt: Date.now() - 20 * 60000, began: Date.now() - 20 * 60000, pausedAt: null, work: 25, brk: 5, mode: 'timer', round: 1 }}; saveFocus()"
    await p.apart(go(1), go(2)); have = [await d.js("return S.focus && S.focus.id") for d in (p.laptop, p.phone)]; return set(have) == {'f1', 'f2'}, have

# ---------- gym ----------
LIVE = "S.glive = { id: 'w1', n: 'Push', plan: null, s: Date.now() - 6e5, ex: [{ x: 'bench', rest: 90, sets: [0, 1, 2].map(() => ({ w: '', r: '', ok: false, pr: false })) }], re: null, rt: 0 }; saveLive();"
@case('workout: one workout, sets ticked on both devices')
async def _(p):
    await p.laptop.js(LIVE); await p.laptop.sent(); await p.same("S.glive"); s = lambda i: f"Object.assign(S.glive.ex[0].sets[{i}], {{ w: 60, r: 8, ok: true }}); saveLive()"
    await p.apart(s(0), s(1)); await p.same('S.glive && S.glive.ex[0].sets[0].ok && S.glive.ex[0].sets[1].ok'); d = [await x.js('return S.glive && S.glive.ex[0].sets.map(z => z.ok)') for x in (p.laptop, p.phone)]
    await p.laptop.shut(); await p.laptop.open(); d.append(await p.laptop.js('return S.glive && S.glive.ex[0].sets.map(z => z.ok)')); return d == [[True, True, False]] * 3, d
@case('workout: forgotten on the laptop and discarded there, while the phone is doing it offline')
async def _(p):
    await p.laptop.js(LIVE); await p.laptop.sent(); await p.same("S.glive"); await p.phone.net(False)
    await p.phone.js("Object.assign(S.glive.ex[0].sets[0], { w: 60, r: 8, ok: true }); saveLive()"); await p.laptop.net(False); await p.laptop.js("lifeAct('g-discard', { dataset: {} })")
    await p.phone.net(True); await p.phone.sent(); await asyncio.sleep(4.2); await p.laptop.net(True); await p.laptop.sent(); await asyncio.sleep(.8)
    here, there = [await x.js("return S.glive && S.glive.ex[0].sets[0].ok") for x in (p.phone, p.laptop)]; return here and there, {'on the phone': here, 'on the laptop': there}
@case('workout: discarded on the laptop while the phone only has it open')
async def _(p):
    await p.laptop.js(LIVE); await p.laptop.sent(); await p.same("S.glive"); await asyncio.sleep(4.2)
    await p.laptop.js("lifeAct('g-discard', { dataset: {} })"); await p.laptop.sent(); await asyncio.sleep(.8); d = [await x.js("return S.glive") for x in (p.laptop, p.phone)]; return d == [None, None] and p.db('gym')['live'] is None, d
@case('workout: an exercise added on the laptop, a set ticked and one taken out on the phone')
async def _(p):
    await p.laptop.js(LIVE); await p.laptop.sent(); await p.same("S.glive")
    await p.apart("S.glive.ex.push({ x: 'squat', rest: 180, sets: [blankSet()] }); saveLive()", "Object.assign(S.glive.ex[0].sets[0], { w: 60, r: 8, ok: true }); saveLive()"); await p.same("S.glive.ex.length === 2 && S.glive.ex[0].sets[0].ok")
    await p.phone.js("S.glive.ex[0].sets.pop(); saveLive()"); await p.same("S.glive.ex[0].sets.length === 2"); await p.laptop.js("S.glive.ex[0].sets.push(blankSet()); saveLive()"); await p.same("S.glive.ex[0].sets.length === 3")
    d = [await x.js("return JSON.stringify(S.glive.ex.map(e => [e.x, e.sets.map(z => z.ok)]))") for x in (p.laptop, p.phone)]; return d[0] == d[1] == '[["bench",[true,false,false]],["squat",[false]]]', d
@case('spending, bill and alarm: a form is open on the laptop while the phone changes the same thing')
async def _(p):
    td = await p.laptop.js("return todayStr()"); a = {'t': '07:30', 'days': [1], 'on': True, 'at': 1}
    await p.seed({'money': {'bal': None, 'subs': {'s1': dict(SUB, next=V1(td, 9), day=int(V1(td, 9)[8:]))}}, 'money/months/' + td[:7]: {'tx': {'x1': {'k': 'out', 'p': 450, 'c': 'eat', 'n': 'Lunch', 'd': td, 'at': 1}}}, 'sleep': {'alarms': {'a1': a}, 'nights': {}}})
    await p.same("allTx().length && M().subs.s1 && S.sleep.alarms.a1")
    async def both(open_, elsewhere, seen, save): await p.laptop.js(open_); await p.phone.js(elsewhere); await p.phone.sent(); await p.laptop.page.wait_for_function('c => window.__e(c)', arg=seen); await p.laptop.js(save); await p.laptop.sent()
    await both("openSpend(allTx()[0])", "const t = clone(allTx()[0]); delete t.id; delete t.m; putTx('x1', { ...t, p: 990 })", "allTx()[0].p === 990", "S.lsh.note = 'Dinner'; spendSave()")
    await both("openSub(subList()[0])", "saveMoney({ subs: { s1: { p: 1300 } } })", "M().subs.s1.p === 1300", "S.lsh.n = 'Films'; subSave()")
    await both("openAlarm(alarmList()[0])", "const a = alarmList()[0]; a.t = '05:45'; saveAlarm(a, true)", "S.sleep.alarms.a1.t === '05:45'", "S.aed.label = 'Gym'; sleepAct('al-save', { dataset: {} })")
    x = p.db('money/months/' + td[:7])['tx']['x1']; s1 = p.db('money')['subs']['s1']; al = p.db('sleep')['alarms']['a1']
    return [x['p'], x['n'], s1['p'], s1['n'], al['t'], al['label'], al['days']] == [990, 'Dinner', 1300, 'Films', '05:45', 'Gym', [1]], [x, s1, al]
@case('tasks: two weeks of ordinary openings, each device hears about new, changed, ticked and deleted ones')
async def _(p):
    old = {f'planner/tasks/o{i}': T(f'Old {i}', done=True, doneAt=1, updatedAt=1) for i in range(40)}; await p.seed({**old, 'planner/tasks/a': T('A'), 'planner/tasks/b': T('B'), 'planner/tasks/c': T('C'), 'planner/tasks/d': T('D')}); await p.same("S.tasks.size === 44")
    await asyncio.sleep(.5); await p.phone.shut()
    await p.laptop.js("removeTask('a'); toggleDone('b', null); putTask(Object.assign(clone(S.tasks.get('c')), { title: 'C2' })); putTask(newTask({ id: 'n', title: 'New' })); putTask(Object.assign(clone(S.tasks.get('o1')), { title: 'Old, renamed' }))"); await p.laptop.sent()
    read = "return { n: S.tasks.size, a: !!S.tasks.get('a'), b: S.tasks.get('b').done, c: S.tasks.get('c').title, n2: !!S.tasks.get('n'), o1: S.tasks.get('o1').title, o39: !!S.tasks.get('o39'), full: Object.keys(localStorage).filter(k => k.startsWith('vasek.full')).length, asked: window.__part || 0 }"
    good = {'n': 44, 'a': False, 'b': True, 'c': 'C2', 'n2': True, 'o1': 'Old, renamed', 'o39': True, 'full': 1, 'asked': 2}
    await p.phone.open(); await asyncio.sleep(1); one = await p.phone.js(read); await p.laptop.js("removeTask('d'); removeTask('o2')"); await p.laptop.sent(); await asyncio.sleep(.5); two = await p.phone.js("return [S.tasks.size, !!S.tasks.get('d')]"); await p.phone.shut()
    await p.phone.ctx.add_init_script(LATER(8)); await p.phone.open(); await asyncio.sleep(1); three = await p.phone.js("return [S.tasks.size, !!S.tasks.get('o2'), S.confirmed]")  # eight days later the whole list is asked for again
    return one == good and two == [43, False] and three == [42, False, True], [one, two, three]
@case('workouts: a different one finished on each device')
async def _(p):
    w = lambda i: f"mergeTo(LS.gmonths.doc('2026-12'), 'gm2026-12', {{ w: {{ w{i}: {{ n: 'W{i}', s: {i}, e: {i + 9}, ex: [] }} }} }})"
    await p.apart(w(1), w(2)); d = p.db('gym/months/2026-12')['w']; return len(d) == 2, d

# ---------- money and shopping ----------
SUB = {'n': 'Netflix', 'p': 1000, 'cyc': 'm', 'day': 5, 'trial': False, 'c': 'subs', 'at': 1}
@case('money: a payment logged on each device')
async def _(p):
    t = lambda i: f"putTx('x{i}', {{ k: 'out', p: {i}00, c: 'eat', n: 'Lunch', d: todayStr(), at: Date.now() }})"
    await p.apart(t(1), t(2)); d = [x for m in p.db('money/months').values() for x in m['tx']]; return len(d) == 2, d
OLDER = {'money/months/2026-01': {'tx': {'x0': {'k': 'out', 'p': 450, 'c': 'eat', 'n': 'Lunch', 'd': '2026-01-03', 'at': 1}}}}  # an ordinary payment from before: without any, the phone waits for the database
async def quiet(p): await p.same("S.mtx['2026-01']")
@case('money: next payday typed on the laptop, then the phone opens with an old copy')
async def _(p):
    td, soon = await p.laptop.js("return [todayStr(), V.addDays(todayStr(), 20)]")
    await p.seed({**OLDER, 'money': {'bal': {'p': 50000, 'd': '2026-01-01', 'at': 1}, 'subs': {}, 'pay': {'d': V1(td, 1), 'p': 300000}}}); await p.same("S.money && S.money.pay"); await quiet(p); await p.phone.shut()
    await p.laptop.js("saveMoney({ pay: { d: A, p: 120000 } })", soon); await p.laptop.sent()
    await p.phone.ctx.add_init_script(LATER(2)); await p.phone.open(); await asyncio.sleep(1.5); await p.phone.sent()  # two days later
    d = p.db('money')['pay']; return bool(d) and d['d'] == soon, {'typed': soon, 'saved': d}
@case('money: a bill’s price put right on the laptop, then the phone opens with an old copy')
async def _(p):
    td = await p.laptop.js("return todayStr()"); due = V1(td, 1)
    await p.seed({**OLDER, 'money': {'bal': {'p': 50000, 'd': '2026-01-01', 'at': 1}, 'subs': {'s1': dict(SUB, next=due, day=int(due[8:]))}, 'pay': None}}); await p.same("S.money && S.money.subs.s1"); await quiet(p); await p.phone.shut()
    await p.laptop.js("saveMoney({ subs: { s1: { p: 1300, next: nextCycle(A, M().subs.s1) } } }); putTx('ss1' + A.replace(/-/g, ''), { k: 'out', p: 1300, c: 'subs', n: 'Netflix', d: A, at: Date.now(), s: 's1' })", due); await p.laptop.sent()  # the laptop logged it at the new price
    await p.phone.ctx.add_init_script(LATER(2)); await p.phone.open(); await asyncio.sleep(1.5); await p.phone.sent()
    t = [x for m in p.db('money/months').values() for x in m['tx'].values()]; t = [x for x in t if x.get('s')]; return [x['p'] for x in t] == [1300], t
@case('money: encrypted, a bill deleted on the laptop, then the phone opens with an old copy')
async def _(p):
    td = await p.laptop.js("return todayStr()"); due = V1(td, 1)
    await p.seed({**OLDER, 'money': {'bal': {'p': 50000, 'd': '2026-01-01', 'at': 1}, 'subs': {'s1': dict(SUB, next=due, day=int(due[8:]))}, 'pay': None}}); await p.same("S.money && S.money.subs.s1")
    code = await p.laptop.js("const { code, K, lock } = await lockMake(); await keyKeep(K); await LS.money.merge({ lock }); await store.db.settled(); await vlRewrite('on', K, lock); vlTake(VL.raw); return code")
    await p.same("vlOn()"); await p.phone.js("await keyKeep(await lockTry(VL.L, A)); vlTake(VL.raw)", code); await p.same("S.money && S.money.subs.s1"); await quiet(p); await p.phone.shut()
    await p.laptop.js("saveMoney({ subs: { s1: null } })"); await p.laptop.sent(); await p.phone.ctx.add_init_script(LATER(2)); await p.phone.open(); await asyncio.sleep(2); await p.phone.sent(); await asyncio.sleep(.5)
    s = await p.laptop.js("return S.money.subs"); return not [x for x in s.values() if x], s
@case('money: next payday typed on the laptop, then the phone comes back from two days in the background with its old copy')
async def _(p):
    td, soon = await p.laptop.js("return [todayStr(), V.addDays(todayStr(), 20)]")
    await p.seed({**OLDER, 'money': {'bal': {'p': 50000, 'd': '2026-01-01', 'at': 1}, 'subs': {}, 'pay': {'d': V1(td, 1), 'p': 300000}}}); await p.same("S.money && S.money.pay && !VL.kept"); await quiet(p)
    await p.phone.js("LS.money.onSnapshot = null; const t = vlTake; vlTake = () => {}")  # asleep: it hears nothing, and still believes its copy is the newest
    await p.laptop.js("saveMoney({ pay: { d: A, p: 120000 } })", soon); await p.laptop.sent(); await p.phone.js(LATER(2)); await p.phone.js("moneyCatchUp()"); await asyncio.sleep(1.5); await p.phone.sent()
    d = p.db('money')['pay']; return bool(d) and d['d'] == soon, {'typed': soon, 'saved': d}
@case('money: a bill due and a payday that has come are still written down')
async def _(p):
    td = await p.laptop.js("return todayStr()"); due = V1(td, 1)
    await p.seed({**OLDER, 'money': {'bal': {'p': 50000, 'd': '2026-01-01', 'at': 1}, 'subs': {'s1': dict(SUB, next=due, day=int(due[8:]))}, 'pay': {'d': due, 'p': 300000}}}); await p.same("S.money && S.money.pay"); await quiet(p); await p.phone.shut()
    await p.phone.ctx.add_init_script(LATER(2)); await p.phone.open(); await asyncio.sleep(1.5); await p.phone.sent()
    t = sorted(x['p'] for m in p.db('money/months').values() for x in m['tx'].values()); m = p.db('money'); return t == [450, 1000, 300000] and m['pay'] is None and m['subs']['s1']['next'] > due, [t, m]
@case('money: a bill due while offline comes off the balance at once, and is saved when the connection is back')
async def _(p):
    td = await p.laptop.js("return todayStr()"); due = V1(td, 1)
    await p.seed({**OLDER, 'money': {'bal': {'p': 50000, 'd': '2026-01-01', 'at': 1}, 'subs': {'s1': dict(SUB, next=due, day=int(due[8:]))}, 'pay': None}}); await p.same("S.money && S.money.subs.s1"); await quiet(p); had = await p.phone.js("return balanceNow()")
    await p.phone.net(False); await asyncio.sleep(1); await p.phone.js(LATER(2)); await p.phone.js("moneyCatchUp()"); left = await p.phone.js("return balanceNow()"); await p.phone.net(True); await asyncio.sleep(1)
    for _ in range(40):
        t = [x['p'] for m in p.db('money/months').values() for x in m['tx'].values()]
        if 1000 in t: break
        await asyncio.sleep(1)
    now = await p.phone.js("return balanceNow()"); return left == had - 1000 and now == left and 1000 in t, [had, left, now, t]
@case('money: the same card statement imported on both devices', 'S10')
async def _(p):
    imp = "S.stm = { step: 'check', on: {}, cat: {}, rows: [{ rv: 'r1', k: 'out', p: 450, n: 'Pret', c: 'eat', d: todayStr(), at: Date.now(), own: false }], skip: { cur: {} }, bal: null, setBal: false }; stMatch(S.stm.rows); await stSave()"
    await p.apart(imp, imp); d = [x for m in p.db('money/months').values() for x in m['tx'].values()]; return len(d) == 1, d
@case('shopping: ticked on the phone, price added on the laptop')
async def _(p):
    await p.seed({'shop': {'items': {'i1': {'n': 'Milk', 'q': 1, 'c': 'dairy', 'done': False, 'at': 1}}}}); await p.same("S.shop.items.i1")
    await p.apart("saveShop({ items: { i1: { p: 145 } } })", "saveShop({ items: { i1: { done: true } } })"); i = p.db('shop')['items']['i1']; return i.get('p') == 145 and i['done'], i

# ---------- drafts, backups ----------
@case('draft inbox: the same draft confirmed on both devices', 'S10')
async def _(p):
    await p.laptop.js("draftsFrom('Coursework 2 due 11/02/2027 23:59', { s: 'paste' })"); await p.laptop.sent(); await p.same("S.drafts.size === 1")
    yes = "draftYes([...S.drafts.keys()][0])"; await p.apart(yes, yes); d = [t['title'] for t in p.db('planner/tasks').values()]; return len(d) == 1, d
@case('backup: an old file with no bills in it is imported', 'S11')
async def _(p):
    await p.seed({'money': {'subs': {'s1': dict(SUB, next='2027-01-05')}, 'goals': {'g1': {'n': 'Trip', 'p': 50000}}}}); await p.same("S.money && S.money.subs.s1")
    await p.laptop.js("S.imp = plain({ app: 'vasek', version: 1, tasks: [], habits: [], life: { money: { bal: null, pay: null, subs: {}, learn: {}, goals: {} } } }); await importGo()"); await p.laptop.sent()
    m = p.db('money'); return bool(m.get('subs')) and bool(m.get('goals')), {k: m.get(k) for k in ('subs', 'goals')}
@case('backup: a full file with an empty list in it is put back', 'S11')
async def _(p):
    await p.seed({'me': {'cd': {'c1': {'n': 'Exam', 'd': '2027-05-20'}}, 'days': {'2026-12-01': {'plan': 1}}}}); await p.same("S.me.cd.c1")
    await p.laptop.js("S.imp = plain({ app: 'vasek', version: 2, docs: { me: { days: { '2026-11-01': { plan: 1 } }, cd: {}, weeks: {} } } }); await importGo()"); await p.laptop.sent()
    m = p.db('me'); return bool(m.get('cd')), m
@case('offline changes survive closing Dingus before the connection is back')
async def _(p):
    await p.phone.net(False); await p.phone.js("putTask(newTask({ title: 'Written on the train', date: todayStr() })); await Promise.all([...queues.values()]); await sleep(300)"); await p.phone.shut()
    await p.phone.net(True); await p.phone.open(); await p.phone.sent(); d = [t['title'] for t in p.db('planner/tasks').values()]; return d == ['Written on the train'], d

def V1(d, n): return str(datetime.date.fromisoformat(d) + datetime.timedelta(days=n))
def LATER(days): return "{ const D = Date, by = %d * 864e5; class L extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + by); } static now() { return D.now() + by; } } window.Date = L; }" % days

@case('phone time: today’s apps reach the account')
async def _(p):
    await p.phone.js("S.phLoaded = true; window.__toast = ''; phoneSave({ allowed: true, days: [], today: { ms: 36e5, pickups: 20, first: Date.now() - 36e5, longest: 9e5, longFrom: Date.now() - 36e5, longTo: Date.now() - 27e5, hours: Array(24).fill(0), apps: [{ n: 'Browser', pkg: 'b', ms: 18e5 }, { n: 'Video', pkg: 'v', ms: 9e5 }] } })"); await p.phone.sent()
    d = p.db('phone/months'); said = await p.phone.page.inner_text('#toastMsg'); return bool(d), {'saved': d, 'the screen says': said}
@case('settings: back to English, which reloads the page at once', 'S13, about every other time')
async def _(p):
    await p.laptop.js("setLang('ru')"); await p.laptop.sent(); await p.laptop.page.wait_for_timeout(300)
    try: await p.laptop.js("setLang('en')")
    except Exception: pass  # the page goes away while it answers
    await p.laptop.page.wait_for_timeout(500); await p.laptop.ready(); await p.laptop.sent(); d = p.db('planner')['settings'].get('lang'); return d == 'en', d

async def main():
    want = [a.lower() for a in sys.argv[1:]]; run = [c for c in CASES if not want or any(w in c[0].lower() for w in want)]; out = {}; gate = asyncio.Semaphore(3)
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=['--disable-features=LocalNetworkAccessChecks'])  # the page is made up, so the browser takes it for a public one and would refuse it the emulator
        async def one(i, name, known, f):
            async with gate:
                uid = f'lab{os.getpid()}x{i}'; D = []
                for n, size, touch in (('laptop', (1366, 768), False), ('phone', (390, 844), True)):
                    ctx = await b.new_context(viewport={'width': size[0], 'height': size[1]}, has_touch=touch, is_mobile=touch, timezone_id='Europe/London', service_workers='block')
                    await ctx.route('**/*', serve); await ctx.add_init_script("localStorage.setItem('fakeUser', JSON.stringify({ uid: '%s', email: 'lab@example.com' }))" % uid); D.append(Device(n, ctx))
                try: await asyncio.gather(*(d.open() for d in D)); out[i] = await asyncio.wait_for(f(Pair(uid, *D)), 60)
                except Exception as e: out[i] = (None, f'{type(e).__name__}: {str(e)[:300]}')
                for d in D: await d.ctx.close()
        await asyncio.gather(*(one(i, *c) for i, c in enumerate(run))); await b.close()
    bad = 0
    for i, (name, known, _f) in enumerate(run):
        good, info = out[i]; bad += good is None or (not good and not known)
        print('  %-5s %s%s' % ('kept' if good else 'ERROR' if good is None else 'LOST', name, '' if not known else f'  (known: {known})' if not good else f'  (was {known}: take the mark off)'))
        if not good: print('        ' + json.dumps(info, ensure_ascii=False, default=str)[:420])
    lost = sum(1 for i in range(len(run)) if out[i][0] is False)
    print(f'\n{len(run)} checks: {sum(1 for i in out if out[i][0])} kept, {lost} lost, {sum(1 for i in out if out[i][0] is None)} could not run'); sys.exit(1 if bad else 0)
if __name__ == '__main__': asyncio.run(main())
