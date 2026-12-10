import asyncio, pathlib, datetime, json, threading, http.server, functools, socketserver
from playwright.async_api import async_playwright

async def ensureqa(page):
    if not await page.is_visible('#qain'): await page.evaluate("__vasekT.add()"); await page.wait_for_timeout(80)
async def fillqa(page, text):
    await ensureqa(page); await page.fill('#qain', text)
async def qaclick(page, sel):
    await ensureqa(page); await page.click(sel)

ROOT = pathlib.Path(__file__).resolve().parent.parent; FAKE = ROOT / 'test' / 'fakefb'; OUT = ROOT / 'shots'
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT / 'pwa'))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT / 'pwa'))); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{port}/'
errors = []
async def fake(route):
    name = route.request.url.split('/')[-1]
    await route.fulfill(status=200, content_type='application/javascript', body=(FAKE / name).read_text())
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 390, 'height': 780}, device_scale_factor=2, has_touch=True, is_mobile=True, accept_downloads=True)
        await ctx.route('https://www.gstatic.com/firebasejs/**', fake)
        await ctx.route('**/fonts.googleapis.com/**', lambda r: r.abort()); await ctx.route('**/fonts.gstatic.com/**', lambda r: r.abort())
        page = await ctx.new_page()
        page.on('pageerror', lambda e: errors.append(str(e))); page.on('console', lambda m: m.type == 'error' and 'ERR_FAILED' not in m.text and errors.append(m.text))
        await page.goto(URL); await page.wait_for_timeout(800)
        print('sign-in shown:', await page.is_visible('#gsign'))
        await page.screenshot(path=str(OUT / 'w1_signin.png'))
        await page.click('#gsign'); await page.wait_for_timeout(3200)
        print('app started:', await page.inner_text('#h1'), '| boot gone:', await page.locator('#boot').count() == 0)
        for t in ['gym upper mon 18:00 1h every week', 'do some math tomorrow']:
            await fillqa(page, t); await page.press('#qain', 'Enter'); await page.wait_for_timeout(200)
        await page.click('[data-act=h-new]'); await page.wait_for_timeout(150)
        await page.fill('#h-inline', 'drink creatine'); await page.press('#h-inline', 'Enter'); await page.wait_for_timeout(300)
        keys = await page.evaluate('[...window.__fsData.keys()]'); print('firestore paths:', keys)
        await page.click('.top [data-act=settings]'); await page.wait_for_timeout(300)
        print('settings:', [l for l in (await page.inner_text('#sheet')).split('\n') if 'Signed in' in l or 'Firebase' in l])
        async with page.expect_download() as dl: await page.click('[data-act=export]')
        d = await dl.value; print('download:', d.suggested_filename)
        await page.screenshot(path=str(OUT / 'w2_settings.png'))
        sw = await page.evaluate('navigator.serviceWorker.getRegistration().then(r => !!r)'); print('service worker:', sw)
        man = await page.evaluate("fetch('manifest.webmanifest').then(r=>r.json())"); print('manifest:', man['name'], man['display'], [i['sizes'] for i in man['icons']])
        # reload: should go straight in (still signed in)
        await page.reload(); await page.wait_for_timeout(3300)
        print('after reload: tasks visible in Week ->'); await page.evaluate("__vasekT.go('week')"); await page.wait_for_timeout(300)
        print('   ', await page.locator('.wday .row').count(), 'rows (data persisted in fake store resets on reload, expected 0)')
        print('version in settings:', await page.evaluate("(() => { [...document.querySelectorAll('[data-act=settings]')].find(e => e.offsetParent).click(); return [...document.querySelectorAll('#sheet .note-s')].pop().textContent; })()"))
        await page.context.set_offline(True)
        try:
            await page.reload(); await page.wait_for_timeout(2500)
            print('offline reload works:', await page.locator('#app').count() == 1, '| boot or app shown')
        except Exception as e: print('offline reload failed:', e)
        await page.context.set_offline(False)
        await b.close()
    print('ERRORS:', errors)
asyncio.run(main())
