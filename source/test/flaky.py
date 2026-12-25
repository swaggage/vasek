"""Updates on a bad mobile connection: the new page arrives and one of its files doesn't, or never finishes, or is still yesterday's
copy on GitHub's side. Runs the built website from a throwaway copy behind a small server that misbehaves on purpose.
offline.py checks being offline and failed installs; this checks the moment in between, when versions can mix.

  cd source && python3 build_pwa.py && python3 test/flaky.py

"known" is a finding from docs/qa/sync-and-perf-audit.md that isn't fixed yet. It fails only when something that worked stops working."""
import asyncio, functools, http.server, pathlib, shutil, socketserver, sys, tempfile, threading, time
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent; FAKE = ROOT / 'test' / 'fakefb'; PWA = ROOT / 'pwa'
OLD = (PWA / 'sw.js').read_text().split("'vasek-")[1].split("'")[0]; NEW = '299901010000'; FILES = ('index.html', 'app.js', 'shell.js', 'sw.js'); bad, known = [], []
def ok(name, good, info='', mark=None):
    print('ok    ' if good else 'known ' if mark else 'FAIL  ', name, '' if good and not info else f'({info})', f'[{mark}]' if mark and not good else '')
    if not good: (known if mark else bad).append(name)
VER = """() => ({ page: getComputedStyle(document.documentElement).getPropertyValue('--build').replace(/["' ]/g, ''), shell: (window.VASEK_HOST || {}).version || null, app: window.__build || null, open: !!(document.querySelector('#main') && document.querySelector('#main').children.length), retry: !!document.querySelector('#gagain') })"""

class Case:  # its own site and its own browser profile, so the cases can't touch each other
    def __init__(self):
        self.site = pathlib.Path(tempfile.mkdtemp()) / 'site'; shutil.copytree(PWA, self.site); self.drop, self.hang, self.seen = set(), set(), []; me = self; self.put(OLD)
        class H(http.server.SimpleHTTPRequestHandler):
            def log_message(self, *a): pass
            def end_headers(self): self.send_header('Cache-Control', 'max-age=600'); super().end_headers()  # what GitHub Pages sends with everything
            def do_GET(self):
                f = self.path.split('?')[0].lstrip('/'); me.seen.append(self.path)
                if f in me.drop: self.connection.close(); return
                t = time.time()
                while f in me.hang and time.time() - t < 40: time.sleep(.1)
                try: super().do_GET()
                except (BrokenPipeError, ConnectionResetError): pass
        class S(socketserver.ThreadingTCPServer): daemon_threads = True; handle_error = lambda *a: None
        s = S(('127.0.0.1', 0), functools.partial(H, directory=str(self.site))); threading.Thread(target=s.serve_forever, daemon=True).start(); self.url = f'http://127.0.0.1:{s.server_address[1]}/'
    def put(self, v, files=FILES):  # publish a version; app.js also says which one it is
        for f in files: t = (PWA / f).read_text(); (self.site / f).write_text((f"window.__build = '{v}';\n" if f == 'app.js' else '') + t.replace(OLD, v))
    async def start(self, b):
        self.ctx = await b.new_context(viewport={'width': 390, 'height': 780})
        async def fb(r): await r.fulfill(content_type='application/javascript', headers={'Access-Control-Allow-Origin': '*'}, body=(FAKE / r.request.url.split('/')[-1]).read_text())
        await self.ctx.route('https://www.gstatic.com/firebasejs/**', fb); await self.ctx.route('**/fonts.*/**', lambda r: r.abort()); await self.ctx.route('https://api.open-meteo.com/**', lambda r: r.abort())
        self.page = await self.ctx.new_page(); await self.page.goto(self.url); await self.page.click('#gsign'); await self.page.wait_for_function("window.__build && document.querySelector('#main').children.length"); await self.page.evaluate('navigator.serviceWorker.ready.then(() => 1)'); await self.open(); return self
    async def open(self, wait=5):  # opens it again, and says what's running after a few seconds
        try: await self.page.goto(self.url, wait_until='commit', timeout=9000)
        except Exception as e: return {'page': None, 'shell': None, 'app': None, 'open': False, 'retry': False}
        t = time.time()
        while time.time() - t < wait:
            v = await self.page.evaluate(VER)
            if v['open'] and v['app'] or v['retry']: break
            await asyncio.sleep(.1)
        await asyncio.sleep(.8); v = await self.page.evaluate(VER); v['s'] = round(time.time() - t, 1); return v
say = lambda v: ', '.join(f"{k} {'old' if x == OLD else 'new' if x == NEW else x}" for k, x in v.items()); one = lambda v: v['open'] and v['page'] == v['shell'] == v['app']

async def good(b):
    c = await Case().start(b); ok('starts on the old version, all of it', one(await c.open())); c.put(NEW); v = await c.open(); ok('an update on a good connection: one version', one(v) and v['app'] == NEW, say(v))
    k = await c.page.evaluate("caches.keys().then(async ks => (await Promise.all(ks.map(async k => (await (await caches.open(k)).keys()).map(r => r.url)))).flat())"); ok('sw.js never saves itself', not [u for u in k if 'sw.js' in u], k)
    c.seen.clear(); await c.open(); again = [p for p in c.seen if 'app.js' in p or 'shell.js' in p]; ok('nothing is fetched twice for one opening', len(again) == len(set(again)), again); ok('every script address carries a version', all('?v=' in p or 'sw.js' in p for p in c.seen if p.endswith('.js') or '.js?' in p), [p for p in c.seen if p.endswith('.js')], 'C3')
async def app_drops(b):
    c = await Case().start(b); c.put(NEW); c.drop |= {'app.js', 'sw.js'}; v = await c.open(); ok('the new page arrives and app.js doesn’t: still one version', one(v), say(v), 'C1')
    c.drop |= set(FILES); v = await c.open(); ok('and offline straight after: still one version', one(v), say(v), 'C1')
    c.drop.clear(); await c.open(); v = await c.open(); ok('the next good connection mends it', one(v) and v['app'] == NEW, say(v))
async def shell_drops(b):
    c = await Case().start(b); c.put(NEW); c.drop |= {'shell.js', 'sw.js'}; v = await c.open(); ok('the new page arrives and shell.js doesn’t: still one version', one(v), say(v), 'C1')
async def app_hangs(b):
    c = await Case().start(b); c.put(NEW); c.hang |= {'app.js', 'sw.js'}; v = await c.open(15); ok('app.js starts and never finishes: open within 15 s, there’s a whole old copy', v['open'], say(v), 'C2'); c.hang.clear()
async def page_hangs(b):
    c = await Case().start(b); c.put(NEW); c.hang |= {'', 'index.html'}; t = time.time(); v = await c.open(9); ok('the page itself never answers: the saved one opens after 4 s', v['open'], f"{time.time() - t:.0f} s, {say(v)}"); c.hang.clear()
async def edge(b):  # GitHub's servers don't all change at the same moment, and they ignore what's after the ?
    c = await Case().start(b); c.put(NEW, ('index.html', 'shell.js', 'sw.js')); await c.open(); v = await c.open(); ok('app.js?v=new still answers with the old file: still one version', one(v), say(v), 'C1'); c.put(NEW); await c.open(); v = await c.open(); ok('and it mends itself once the file is there', one(v) and v['app'] == NEW, say(v))

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        async def go(f):
            try: await f(b)
            except Exception as e: ok(f.__name__ + ' got to the end', False, str(e).split('Call log')[0].strip())
        await asyncio.gather(*map(go, (good, app_drops, shell_drops, app_hangs, page_hangs, edge))); await b.close()
    print(f'\n{len(bad)} failed, {len(known)} known'); sys.exit(1 if bad else 0)
asyncio.run(main())
