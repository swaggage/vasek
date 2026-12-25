"""Demo mode (?demo=), on the built website with a stand-in for Firebase. Build first. What it proves:

  python3 test/demo.py real      Settings, Try demo, then changing everything, refresh, Shuffle and Exit: your data is the same to the letter
  python3 test/demo.py signin    the same from the sign-in screen, with no connection, and for a broken demo file
  python3 test/demo.py phone     every screen is full and nothing overlaps, at 360 and 390: English and Russian, both looks
  python3 test/demo.py laptop    the same on a laptop
  python3 test/demo.py shots     only the pictures, shots/demo_*.png
  python3 test/demo.py           all but the pictures

"Your data" is this browser's localStorage and IndexedDB, and the documents in the stand-in database, which lives in this script, so it
outlasts every page the way the real one does. Any write to it is counted, whatever it holds."""
import asyncio, functools, gzip, http.server, json, re, socketserver, sys, threading
from playwright.async_api import async_playwright
import kit
from kit import ok, finish, layout, settle, errors, planner, task, NATIVE, PHONE, LAPTOP, OUT, ROOT, U

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class Server(socketserver.ThreadingTCPServer): daemon_threads = True
srv = Server(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT / 'pwa'))); URL = f'http://127.0.0.1:{srv.server_address[1]}/'
threading.Thread(target=srv.serve_forever, daemon=True).start()
FAKE = ROOT / 'test' / 'fakefb'; WHAT = sys.argv[1:] or ['real', 'signin', 'phone', 'laptop']

# the owner of this browser: made up too, and with nothing in common with anything in the demo
MINE = {U + '/planner': planner(look='savanna'), U + '/planner/tasks/a1': task('Zebra dentist', '2026-12-28'), U + '/planner/habits/h1': {'name': 'Zebra stretch', 'order': 1, 'doneDates': {}},
    U + '/sleep': {'schema': 1, 'nights': {}, 'alarms': {'a1': {'t': '06:40', 'on': True, 'days': [1, 2, 3, 4, 5], 'label': 'Zebra up', 'at': 1}}}, U + '/money': {'bal': {'p': 4321, 'd': '2026-12-20', 'at': 1}}, U + '/shop': {'items': {'z': {'n': 'zebra snacks', 'q': 1, 'c': 'other', 'at': 1}}}}
KEPT = {'fakeUser': '{"uid":"u123","email":"me@example.com"}', 'vasek.look': 'savanna', 'vasek.theme': 'garnet', 'vasek.lang': 'en', 'vasek.keepask': '1', 'dingus.sp': '{"on":true,"id":"zebra","who":"u123","re":"zebra-re","ac":"zebra-ac","exp":9999999999999,"at":1}', 'dingus.sp.last': '{"zebra":1}', 'zebra': 'mine'}
CLOUD = """
;(() => { const D = window.__fsData; for (const [k, v] of %s) D.set(k, v); const set = D.set.bind(D), del = D.delete.bind(D);
  D.set = (k, v) => { set(k, v); window.__cloud(k, JSON.stringify(v)); return D; }; D.delete = k => { window.__cloud(k, null); return del(k); }; })();"""
DUMP = """async () => { const L = {}; for (let i = 0; i < localStorage.length; i++) L[localStorage.key(i)] = localStorage.getItem(localStorage.key(i)); const I = {};
  for (const { name, version } of await indexedDB.databases()) { const db = await new Promise((y, n) => { const r = indexedDB.open(name); r.onsuccess = () => y(r.result); r.onerror = n; }); I[name] = { version };
    for (const s of db.objectStoreNames) I[name][s] = await new Promise(y => { const out = [], r = db.transaction(s).objectStore(s).openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return y(out); out.push([String(c.key), c.value instanceof CryptoKey ? 'key' : JSON.stringify(c.value, (k, v) => v instanceof CryptoKey ? 'key' : v instanceof ArrayBuffer ? [...new Uint8Array(v)] : v)]); c.continue(); }; }); db.close(); }
  return JSON.stringify({ L, I, S: sessionStorage.length, C: await caches.keys() }, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v); }"""

class Browser:
    """One person's browser: its storage, the cloud it writes to, and everything it asked the network for."""
    def __init__(self): self.cloud = json.loads(json.dumps(MINE)); self.writes = []; self.asked = []; self.stop = False
    async def open(self, b, size, signed_in=True, native=True, scale=1, sw='block'):
        mobile = size[0] < 900; self.size = size
        self.c = await b.new_context(viewport={'width': size[0], 'height': size[1]}, is_mobile=mobile, has_touch=mobile, device_scale_factor=scale, timezone_id='Europe/London', locale='en-GB', service_workers=sw)
        async def firebase(r):
            n = r.request.url.split('/')[-1]; body = (FAKE / n).read_text()
            if 'firestore' in n: body += CLOUD % json.dumps(list(self.cloud.items()))
            await r.fulfill(content_type='application/javascript', body=body)
        def wrote(src, k, v): self.writes.append((src['page'].url, k)); self.cloud.pop(k, 0) if v is None else self.cloud.__setitem__(k, json.loads(v))
        await self.c.expose_binding('__cloud', wrote)
        await self.c.route('**/*', lambda r: r.abort() if URL not in r.request.url else r.fallback())
        await self.c.route('**/fonts.googleapis.com/**', lambda r: r.fulfill(content_type='text/css', body=kit.fonts_css())); await self.c.route('https://www.gstatic.com/firebasejs/**', firebase)
        self.c.on('request', lambda r: self.asked.append(r.url))
        self.eye = await self.c.new_page(); await self.eye.goto(URL + 'manifest.webmanifest')  # looks at the browser's real storage from outside the app
        await self.eye.evaluate('o => { for (const k in o) localStorage.setItem(k, o[k]); }', {k: v for k, v in KEPT.items() if signed_in or k != 'fakeUser'})
        self.p = await self.c.new_page(); self.p.set_default_timeout(8000); self.calls = []
        if native:  # a stand-in for the phone app: every call to it is counted here, by page
            await self.c.expose_binding('__phone', lambda src, m: self.calls.append((src['page'].url, m)))
            await self.p.add_init_script(NATIVE + 'window.__perm = ' + json.dumps(kit.PERM_OK) + "; { const L = window.__calls = window.__calls || [], push = L.push.bind(L); L.push = (...a) => { a.forEach(x => window.__phone(String(x[1]))); return push(...a); }; }")
        self.p.on('pageerror', lambda e: errors.append(self.p.url + ' ' + str(e))); self.p.on('console', lambda m: m.type == 'error' and 'ERR_FAILED' not in m.text and 'https://example.com/' not in m.text and errors.append(self.p.url + ' ' + m.text))
        return self
    async def data(self): return await self.eye.evaluate(DUMP), json.dumps(self.cloud, sort_keys=True)
    async def demo(self, path=''): await self.p.wait_for_selector('#demobar'); await self.p.wait_for_function('window.VASEK_HOST && window.__vasekT && __vasekT.S.loaded'); await self.p.wait_for_function("!document.getElementById('boot')"); await self.p.wait_for_timeout(300)
    async def home(self): await self.p.wait_for_function("!document.getElementById('demobar') && window.VASEK_HOST && window.__vasekT && __vasekT.S.loaded"); await self.p.wait_for_function("!document.getElementById('boot')")
    async def quiet(self):  # the app has things to save as it opens: wait until it's still
        last = None
        for _ in range(30):
            now = await self.data()
            if now == last: return now
            last = now; await self.p.wait_for_timeout(700)
        return last
def same(name, a, b):
    for what, x, y in (('localStorage and IndexedDB', a[0], b[0]), ('the database', a[1], b[1])):
        d = '' if x == y else next(((x[max(0, i - 80):i + 80], y[max(0, i - 80):i + 80]) for i in range(min(len(x), len(y))) if x[i] != y[i]), (len(x), len(y)))
        ok(f'{name}: {what} the same to the letter ({len(x):,} characters)', x == y, d)
settings = "[...document.querySelectorAll('[data-act=settings]')].find(e => e.offsetParent).click()"

async def meddle(p, ru=False):
    """Change something on every part of the demo, and try every way out of it."""
    await p.evaluate("__vasekT.go('home')"); await p.evaluate("__vasekT.add()"); await p.fill('#qain', 'demo zebra trap tomorrow 10:00'); await p.press('#qain', 'Enter'); await p.wait_for_timeout(500)
    ok('a task can be added in the demo', await p.evaluate("[...__vasekT.S.tasks.values()].some(t => /zebra/.test(t.title))"))
    r = await p.evaluate("""async () => { const out = {};
      const db = await claude.use('db'), uid = await (await claude.use('user')).id(); await db.doc('data/users/' + uid + '/shop').merge({ items: { trap: { n: 'trap' } } }); await db.doc('data/users/u123/planner').set({ trap: 1 }); // even aimed at the real address
      localStorage.setItem('zebra', 'trap'); localStorage.removeItem('fakeUser'); localStorage.clear(); sessionStorage.setItem('trap', '1');
      out.db = typeof indexedDB; out.caches = typeof caches; out.sw = !!navigator.serviceWorker; out.native = window.Capacitor && Capacitor.isNativePlatform();
      const tries = { fetch: () => fetch('https://firestore.googleapis.com/trap'), own: () => fetch('shell.js'), beacon: async () => { if (!navigator.sendBeacon('https://example.com/trap')) throw 0; }, img: () => new Promise((y, n) => { const i = new Image(); i.onload = y; i.onerror = n; i.src = 'https://example.com/trap.png'; }), frame: () => new Promise((y, n) => { const f = document.createElement('iframe'); f.src = 'https://example.com/trap'; document.body.append(f); setTimeout(n, 400); }) };
      out.through = []; for (const k in tries) try { await tries[k](); out.through.push(k); } catch (_) {} return out; }""")
    ok('no real storage, database or phone within reach', [r['db'], r['caches'], r['sw'], r['native']] == ['undefined', 'undefined', False, False], r); ok('nothing can be sent anywhere', not r['through'], r['through'])
    at = p.url; await p.evaluate("lifeGo('money')"); await p.wait_for_timeout(300)
    for s in ('home', 'focus'): await p.evaluate(f"__vasekT.go('{s}')"); await p.wait_for_timeout(200)
    await p.evaluate("swLeave('https://accounts.spotify.com/authorize?trap')"); await p.wait_for_timeout(300); ok('Spotify’s sign-in doesn’t open', p.url == at, p.url)
    await p.evaluate("lifeGo('sleep')"); await p.wait_for_timeout(400); await p.evaluate("[...document.querySelectorAll('.tgl,[role=switch]')].filter(e => e.offsetParent).slice(0, 3).forEach(e => e.click())"); await p.wait_for_timeout(300)
    await p.evaluate("__vasekT.go('home')"); await p.wait_for_timeout(200); await p.evaluate(settings); await p.wait_for_timeout(400)
    await p.evaluate("(() => { const e = document.querySelector('#sheet [data-act=export]'); if (e) e.click(); })()"); await p.wait_for_timeout(300)
    ok('no Sign out in the demo', not await p.locator('#sheet [data-act=signout]').count()); await p.keyboard.press('Escape')

async def real(b):
    B = await Browser().open(b, PHONE); p = B.p
    await p.goto(URL); await B.home(); ok('normal start never asks for the demo', not [u for u in B.asked if 'demo' in u], B.asked)
    await p.evaluate(settings); await p.wait_for_timeout(900); await p.locator('#demo-set [data-act=demo-go]').scroll_into_view_if_needed(); await p.wait_for_timeout(300); await layout(p, 'Settings with Demo mode'); await p.screenshot(path=str(OUT / 'demo_settings.png'))
    before = await B.quiet(); ok('it is really my data', 'Zebra dentist' in before[1] and 'zebra-re' in before[0]); ok('the stand-in phone hears the real app', any('setAlarms' == m for _, m in B.calls), B.calls[:9]); B.asked.clear(); B.writes.clear(); B.calls.clear()  # everything the open app does by itself is done by now
    await p.click('#demo-set [data-act=demo-go]'); await B.demo(); at = re.search(r'demo=(\d+)', p.url)
    ok('one tap opens the demo', at, p.url); n = len(B.asked)
    ok('none of my things are on the page', not await p.evaluate("/zebra/i.test(document.body.innerText + JSON.stringify([...__vasekT.S.tasks.values()]))"))
    same('in the demo', before, await B.data()); await meddle(p); same('after changing things in the demo', before, await B.data())
    for k, v in (('look', 'today'), ('look', 'savanna'), ('theme', 'ocean')): await p.evaluate(f"localStorage.setItem('vasek.{k}', '{v}')")
    ok('a look chosen in the demo is kept in the address', 'look=savanna' in p.url and 'theme=ocean' in p.url, p.url)
    cat = "JSON.stringify([...__vasekT.S.tasks.values()].map(t => t.title).sort())"; await p.reload(); await B.demo(); again = await p.evaluate(cat)
    ok('refresh: still the demo, the same life, without what I added', 'demo=' + at[1] in p.url and 'zebra' not in again and len(again) > 999, p.url); same('after a refresh', before, await B.data())
    await p.evaluate("lifeGo('sleep')"); await p.wait_for_timeout(300); await p.click('#demobar .demo-s'); await p.wait_for_function(f"!location.search.includes('demo={at[1]}&')"); await B.demo()
    ok('Shuffle: another life', again != await p.evaluate(cat)); ok('on the screen it was pressed on', await p.evaluate("__vasekT.S.life") == 'sleep'); same('after Shuffle', before, await B.data())
    seen = B.asked[n:]; ok('the demo asks the network for nothing but itself', not [u for u in seen if not re.search(r'/(\?demo=.*|demo\.js.*|app\.js.*|[\w-]+\.(png|svg|webmanifest))$|fonts\.g', u)], seen)
    ok('Firebase and the sign-in never load in the demo', not [u for u in seen if 'firebase' in u or 'shell.js' in u]); ok('nothing reached the phone: no alarms, no reminders, nothing', not B.calls, B.calls[:9]); ok('nothing written to the database', not B.writes, B.writes[:9])
    await p.click('#demobar .demo-x'); await B.home(); ok('Exit demo: the plain address', p.url == URL, p.url); ok('straight back, signed in, with my own things', await p.evaluate("[...__vasekT.S.tasks.values()].map(t => t.title).join() === 'Zebra dentist'"))
    same('back in the real app', before, await B.quiet()); await p.evaluate("__vasekT.go('home')"); ok('no demo bar left', not await p.locator('#demobar').count())
    await p.evaluate("__vasekT.add()"); await p.fill('#qain', 'zebra parade'); await p.press('#qain', 'Enter'); await p.wait_for_timeout(600); ok('and the real app saves again', 'zebra parade' in (await B.data())[1].lower() and B.writes); await B.c.close()

    B = await Browser().open(b, LAPTOP, native=False); p = B.p  # laptop, in Russian; a change made just before the tap must not be lost
    await B.eye.evaluate("localStorage.setItem('vasek.lang', 'ru')"); B.cloud[U + '/planner']['settings']['lang'] = 'ru'; await p.goto(URL); await B.home(); await B.quiet()
    await p.evaluate("__vasekT.add()"); await p.fill('#qain', 'зебра'); await p.press('#qain', 'Enter'); await p.evaluate(settings); await p.click('#demo-set [data-act=demo-go]'); await B.demo()
    before = await B.data(); ok('a task added just before the tap is saved', 'зебра' in json.dumps(json.loads(before[1]), ensure_ascii=False).lower()); ok('a Russian app opens a Russian demo', await p.evaluate("document.querySelector('#demobar').innerText.includes('Перемешать')"))
    await p.evaluate(settings); await p.wait_for_selector('#demo-set [data-act=demo-off]'); await p.click('#demo-set [data-act=demo-off]'); await B.home(); same('laptop, out through Settings', before, await B.quiet()); await B.c.close()

async def signin(b):
    B = await Browser().open(b, PHONE, signed_in=False, native=False, sw='allow'); p = B.p; await p.goto(URL); await p.wait_for_selector('#gdemo'); await p.wait_for_function('navigator.serviceWorker.controller'); await p.wait_for_timeout(900)  # with the offline part running
    ok('the sign-in screen doesn’t fetch the demo', not [u for u in B.asked if 'demo' in u]); await layout(p, 'sign-in with Try demo'); await p.screenshot(path=str(OUT / 'demo_signin.png')); before = await B.data()
    await B.c.set_offline(True); await p.click('#gdemo'); await p.wait_for_function("/connection/.test(document.getElementById('auth').innerText)"); ok('no connection: it says so and stays', p.url == URL and await p.locator('#gsign').count() and await p.locator('#gdemo').count()); await B.c.set_offline(False)
    errors[:] = [e for e in errors if 'ERR_INTERNET' not in e]
    await p.click('#gdemo'); await B.demo(); same('demo without signing in', before, await B.data()); ok('nothing written to the database', not B.writes)
    await p.click('#demobar .demo-x'); await p.wait_for_selector('#gsign'); ok('Exit demo goes back to signing in', p.url.split('#')[0] == URL, p.url); same('back on the sign-in screen', before, await B.data())
    await p.click('#gsign'); await B.home(); ok('signing in still works', await p.locator('#app').count())
    await B.c.route('**/demo.js*', lambda r: r.fulfill(status=404, body='')); await p.goto(URL + '?demo=5'); await B.home(); ok('a demo file that won’t load opens the real app instead', '?' not in p.url, p.url); errors[:] = [e for e in errors if '404' not in e]; await B.c.close()

SCREENS = {'home': ('.hgo', '#main'), 'day': None, 'week': None, 'month': None, 'focus': None, 'life': None, 'life.sleep': None, 'life.money': None, 'life.gym': None, 'life.food': None, 'life.shop': None, 'life.phone': None, 'life.pet': None, 'life.review': None}
FULL = """() => { const S = __vasekT.S, n = o => o ? (o instanceof Map ? o.size : Object.keys(o).length) : 0, t = document.body.innerText; return { tasks: n(S.tasks), habits: n(S.habits), text: t.length, bad: (t.match(/undefined|NaN|Invalid Date|\\[object/) || [''])[0] }; }"""
WANT = {'home': (r'\d°', r'Saint Gerald|Святой Джеральд', r'Music|Музыка', r'Steps|Шаги', r'calendar\?|календарь\?', r'exam|Экзамен', r'Phone time|Время в'), 'life.sleep': (r'Your night sky|Звёздное небо|ночное небо', r'Alarms|Будильники'), 'life.money': (r'Money river|Река денег', r'£[\d,]+\.\d\d', r'Subscriptions|Подписки'),
    'life.gym': (r'PR|рекорд', r'Recovery map|Карта восстановления'), 'focus': (r'25:00', r'Your den|Твоё логово'), 'life.phone': (r'pickups|разблокир',), 'life.review': (r'scarf|Шарф',), 'life.food': (r'kcal|ккал',)}
async def go(p, s): v, _, part = s.partition('.'); await p.evaluate("([v, p]) => v === 'life' ? lifeGo(p || null) : __vasekT.go(v)", [v, part]); await p.wait_for_timeout(450); await settle(p)
async def screens(b, sizes):
    async def one(size, lang, look, seed):
        B = await Browser().open(b, size, signed_in=False, native=False); p = B.p; tag = f'{size[0]} {lang} {look}'
        await p.goto(f'{URL}?demo={seed}&lang={lang}&look={look}'); await B.demo()
        for s in SCREENS:
            await go(p, s); await layout(p, f'{tag} {s}'); f = await p.evaluate(FULL); t = await p.evaluate("document.body.innerText"); gone = [w for w in WANT.get(s, ()) if not re.search(w, t, re.I)]
            ok(f'{tag} {s} is filled', f['tasks'] > 300 and f['text'] > 200 and not f['bad'] and not gone, (f, gone))
        box = await p.evaluate("(() => { const b = document.getElementById('demobar').getBoundingClientRect(), a = document.getElementById('app').getBoundingClientRect(), k = [...document.querySelectorAll('#demobar button')].map(e => e.getBoundingClientRect()); return [b.top, b.bottom, a.top, a.bottom, innerHeight, Math.min(...k.map(r => r.height)), Math.max(...k.map(r => r.right)), innerWidth]; })()")
        ok(f'{tag}: the bar is above the app, not over it', box[0] == 0 and box[2] >= box[1] - .5 and box[3] <= box[4] + .5 and box[5] >= 44 and box[6] <= box[7], box)
        await p.evaluate(settings); await p.wait_for_timeout(400); await settle(p); await layout(p, f'{tag} Settings'); ok(f'{tag}: the bar stays in reach over a sheet', await p.evaluate("!!document.elementFromPoint(innerWidth - 40, 23).closest('.demo-x')")); await B.c.close()
    J = [((360, 740), 'ru', 'savanna', 11), ((360, 740), 'en', 'today', 12), (PHONE, 'en', 'savanna', 13), (PHONE, 'ru', 'today', 14), (LAPTOP, 'en', 'savanna', 15), (LAPTOP, 'ru', 'savanna', 16), (LAPTOP, 'en', 'today', 17), (LAPTOP, 'ru', 'today', 18)]
    J = [x for x in J if x[0] in sizes]
    for i in range(0, len(J), 3): await asyncio.gather(*(one(*x) for x in J[i:i + 3]))
async def phone(b): await screens(b, ((360, 740), PHONE))
async def laptop(b): await screens(b, (LAPTOP,))
async def shots(b):
    for size, name, lang in ((PHONE, 'phone', 'en'), (LAPTOP, 'laptop', 'en'), (PHONE, 'phone_ru', 'ru')):
        B = await Browser().open(b, size, signed_in=False, native=False, scale=2); p = B.p; await p.goto(f'{URL}?demo=170&lang={lang}&look=savanna'); await B.demo()
        for s in ('home', 'life.sleep', 'life.money'): await go(p, s); await p.wait_for_timeout(500); await p.screenshot(path=str(OUT / f'demo_{name}_{s.split(".")[-1]}.png'))
        await B.c.close()

async def main():
    f = (ROOT / 'pwa' / 'demo.js').read_bytes(); z = len(gzip.compress(f)); print(f'demo.js: {len(f):,} bytes, {z:,} compressed'); ok('the demo is a small file', z < 30000, z)
    ok('and none of it is in the real app', b'demoSeed' not in (ROOT / 'pwa' / 'app.js').read_bytes() + (ROOT / 'pwa' / 'shell.js').read_bytes())
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        for w in WHAT: print('\n' + w); await globals()[w](b)
        await b.close()
    finish()
asyncio.run(main())
