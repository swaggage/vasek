"""Opening without a connection, and updates that go wrong. Runs the built stand-alone app (python3 build_pwa.py first) from a
throwaway copy, behind a small server that can break on purpose."""
import asyncio, functools, http.server, pathlib, shutil, socketserver, sys, tempfile, threading
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent; FAKE = ROOT / 'test' / 'fakefb'
SITE = pathlib.Path(tempfile.mkdtemp()) / 'site'; shutil.copytree(ROOT / 'pwa', SITE)
FIRST = (SITE / 'sw.js').read_text().split("'vasek-")[1].split("'")[0]
broken, bad = set(), []

class Site(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        if self.path.split('?')[0].lstrip('/') in broken: return self.send_error(503)
        super().do_GET()
class Server(socketserver.ThreadingTCPServer): daemon_threads = True
srv = Server(('127.0.0.1', 0), functools.partial(Site, directory=str(SITE)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_address[1]}/'

def ok(name, good, info=''):
    print('ok  ' if good else 'FAIL', name, '' if good else info)
    if not good: bad.append(name)
def publish(new):  # what an update does: the same files with a new version number
    for f in ('index.html', 'app.js', 'shell.js', 'sw.js'):
        t = (ROOT / 'pwa' / f).read_text(); assert FIRST in t, f; (SITE / f).write_text(t.replace(FIRST, new))

CACHES = "caches.keys().then(async ks => Object.fromEntries(await Promise.all(ks.map(async k => [k, (await (await caches.open(k)).keys()).map(r => r.url)]))))"
UPDATE = """async () => { const r = await navigator.serviceWorker.getRegistration(); try { await r.update(); } catch (e) {}
  const w = r.installing || r.waiting; if (w) await new Promise(done => { const f = () => { if (w.state === 'activated' || w.state === 'redundant') done(); }; w.addEventListener('statechange', f); f(); setTimeout(done, 5000); }); }"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 390, 'height': 780}); net = {'up': True}
        async def firebase(route):
            if net['up']: await route.fulfill(status=200, content_type='application/javascript', headers={'Access-Control-Allow-Origin': '*'}, body=(FAKE / route.request.url.split('/')[-1]).read_text())
            else: await route.abort()
        await ctx.route('https://www.gstatic.com/firebasejs/**', firebase)
        await ctx.route('**/fonts.googleapis.com/**', lambda r: r.abort()); await ctx.route('**/fonts.gstatic.com/**', lambda r: r.abort())
        async def opens(tab):  # the sign-in button only appears once the page, shell.js and all three Firebase files have loaded
            try: await tab.goto(URL, wait_until='load'); await tab.wait_for_selector('#gsign', timeout=5000); return True
            except Exception: return False
        async def offline(on): net['up'] = not on; await ctx.set_offline(on)
        async def starts():  # and past sign-in, so app.js runs too
            tab = await ctx.new_page(); good = await opens(tab)
            if good:
                await tab.click('#gsign')
                try: await tab.wait_for_function("window.__vasekT && document.querySelector('#main').children.length", timeout=5000)
                except Exception: good = False
                await tab.wait_for_timeout(600)
                try: good = good and await tab.locator('#main').count() == 1
                except Exception: good = False
            await tab.close(); await page.evaluate("localStorage.removeItem('fakeUser')"); return good  # signed out again for the next start

        page = await ctx.new_page(); ok('opens online', await opens(page))
        await page.evaluate("navigator.serviceWorker.ready"); await page.wait_for_timeout(300)
        ok('opens again, now through the service worker', await opens(page)); await page.wait_for_timeout(300)
        c = await page.evaluate(CACHES); ok('one saved copy, with the Firebase files', list(c) == ['vasek-' + FIRST] and sum('firebasejs' in u for u in c['vasek-' + FIRST]) == 3, c)

        # an update that fails half way (one file won't download) must leave the working copy alone
        publish('209901010000'); broken.add('app.js'); await page.evaluate(UPDATE); await page.wait_for_timeout(200)
        c = await page.evaluate(CACHES); old = c.get('vasek-' + FIRST, [])
        ok('failed update: the old saved copy is still there', any('app.js?v=' + FIRST in u for u in old), list(c))
        await offline(True); ok('failed update: still starts offline', await starts()); await offline(False)

        # the same update, working: the Firebase files come along, so the next start can be offline
        broken.clear(); await page.evaluate(UPDATE); await page.wait_for_timeout(200)
        c = await page.evaluate(CACHES); now = c.get('vasek-209901010000', [])
        ok('good update: only the new copy is left', list(c) == ['vasek-209901010000'], list(c))
        ok('good update: has the new app', any('app.js?v=209901010000' in u for u in now), now)
        ok('good update: kept the Firebase files', sum('firebasejs' in u for u in now) == 3, now)
        await offline(True); ok('good update: starts offline straight away', await starts()); await offline(False)

        # page and code from different versions: starting afresh needs a connection, so offline the saved copy must stay
        await page.evaluate("""async () => { const c = await caches.open('vasek-209901010000'); for (const k of ['./', 'index.html']) { const r = await c.match(k); if (!r) continue;
          await c.put(k, new Response((await r.text()).replace('--build:"209901010000"', '--build:"1"'), { headers: { 'Content-Type': 'text/html' } })); } }""")
        await offline(True); ok('mixed versions offline: still starts', await starts())
        c = await page.evaluate(CACHES); ok('mixed versions offline: saved copy kept', 'vasek-209901010000' in c, list(c)); await offline(False)
        await b.close()
    shutil.rmtree(SITE.parent, ignore_errors=True)
    print('\n' + ('ALL OK' if not bad else f'{len(bad)} FAILED: ' + '; '.join(bad))); sys.exit(1 if bad else 0)
asyncio.run(main())
