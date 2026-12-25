"""How much the database is asked for: 180 made-up days, the real Firebase code and the emulator. Counts every write, and every time a
listener is called with how many documents it got, for a first opening, an ordinary opening, a minute of nothing, and one tap.
Same setting up as two_devices.py, in this folder.   python3 test/sync-lab/traffic.py [--slow]   --slow: processor slowed 4 times"""
import asyncio, os, pathlib, sys, time
sys.path[:0] = [str(pathlib.Path(__file__).resolve().parent), str(pathlib.Path(__file__).resolve().parents[1] / 'seed-180d')]
import two_devices as lab
from two_devices import *
from generate import build, U
lab.STORE += """import { onSnapshot as on0, setDoc as set0, updateDoc as up0, writeBatch as wb0 } from './real-firestore.js';
const C = window.__T = { n: {}, writes: [] }, name = r => (r.path || (r._query && r._query.path && r._query.path.toString()) || '?').split('/').slice(3).join('/') || '?';
export const onSnapshot = (r, o, next, bad) => on0(r, o, s => { const k = name(r) + (o.source === 'cache' ? ' (this device’s copy)' : r.path ? '' : ' (only some)'), c = C.n[k] = C.n[k] || { calls: 0, docs: 0, cache: 0, ms: 0 }, t = performance.now(); next(s); c.ms += performance.now() - t; c.calls++; c.docs += s.docs ? s.docs.length : 1; if (s.metadata.fromCache) c.cache++; }, bad);
export const setDoc = (r, ...a) => { C.writes.push('set ' + name(r)); return set0(r, ...a); };
export const updateDoc = (r, ...a) => { C.writes.push('update ' + name(r)); return up0(r, ...a); };
export const writeBatch = f => { const b = wb0(f), c = b.commit.bind(b); b.commit = () => { C.writes.push('batch'); return c(); }; return b; };"""
async def take(d):
    t = await d.page.evaluate("(() => { const x = JSON.parse(JSON.stringify(window.__T)); window.__T.n = {}; window.__T.writes.length = 0; for (const k in window.__T.n) delete window.__T.n[k]; return x; })()"); n = t['n']
    big = sorted(n.items(), key=lambda x: -x[1]['docs'])[:5]; return f"{sum(c['calls'] for c in n.values())} listener calls, {sum(c['docs'] for c in n.values())} documents handed over, {sum(c['ms'] for c in n.values()):.0f} ms in the app; writes: {t['writes'] or 'none'}\n        " + ', '.join(f"{k}: {c['calls']} × {c['docs'] // c['calls']} ({c['ms']:.0f} ms)" for k, c in big)
async def run():
    D, now = build('spring'); uid = f'traffic{os.getpid()}'; at = int(now.timestamp() * 1000)
    clock = "(() => { const D = Date, off = %d; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } }; })();" % (at - int(time.time() * 1000))  # it goes on from one opening to the next
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=['--disable-features=LocalNetworkAccessChecks']); L = []
        for size, m in (((1366, 768), False), ((390, 844), True)):
            c = await b.new_context(viewport={'width': size[0], 'height': size[1]}, is_mobile=m, has_touch=m, timezone_id='Europe/London', service_workers='block'); await c.route('**/*', serve); await c.add_init_script(clock + "localStorage.setItem('fakeUser', JSON.stringify({ uid: '%s', email: 'lab@example.com' }))" % uid); L.append(Device('x', c))
        a, p = L; await a.open(); docs = [[k[len(U) + 1:], v] for k, v in D.items()]
        for k, v in docs:  # the database refuses a list inside a list, which is how phone time packs its apps (finding S12), so those can't be put in
            if k.startswith('phone/'): [d.pop('a') for d in v['d'].values()]
        for i in range(0, len(docs), 200): await a.js("await store.db.batch(A.map(([p, d]) => ['data/users/' + store.uid + '/' + p, 'set', d]))", docs[i:i + 200])
        await a.sent(); await a.shut(); listened = [k for k, _ in docs if not k.startswith(('steps/', 'hobby/'))]; print(f'{len(docs)} documents saved; listeners cover about {len(listened) + 14 + 5}')
        async def opening(what):
            await p.open(False)
            if '--slow' in sys.argv: await (await p.ctx.new_cdp_session(p.page)).send('Emulation.setCPUThrottlingRate', {'rate': 4})
            await p.ready(); t = await p.page.evaluate('performance.now()'); await asyncio.sleep(3); print(f'\n{what} (ready after {t:.0f} ms)\n        {await take(p)}')
        await opening('first opening on a new device'); await p.shut(); await opening('opening again, everything is already on the device')
        await asyncio.sleep(30); print('\n30 seconds of nothing\n        ' + await take(p))
        for what, js in (('one task ticked', "toggleDone([...S.tasks.values()].find(t => !t.done && !t.repeat && t.date).id, null)"), ('one glass of water', "saveDay(todayStr(), { w: 500 })"), ('one habit ticked', "toggleHabit([...S.habits.keys()][0], todayStr())"), ('one night saved', "saveSleep({ nights: { [todayStr()]: { q: 5 } } })")):
            await p.js(js); await p.sent(); await asyncio.sleep(1.2); print(f'\n{what}\n        ' + await take(p))
        await b.close()
asyncio.run(run())
