# The stand-alone app (GitHub Pages build) with a fake Firebase: Life features save through merge writes,
# the manifest offers sharing and the new shortcuts, and a shared link opens the "Save to Vasek" sheet.
import asyncio, pathlib, threading, http.server, functools, socketserver
from playwright.async_api import async_playwright

async def ensureqa(page):
    if not await page.is_visible('#qain'): await page.evaluate("__vasekT.add()"); await page.wait_for_timeout(80)
async def fillqa(page, text):
    await ensureqa(page); await page.fill('#qain', text)
async def qaclick(page, sel):
    await ensureqa(page); await page.click(sel)

ROOT = pathlib.Path(__file__).resolve().parent.parent; FAKE = ROOT / 'test' / 'fakefb'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT / 'pwa'))); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{port}/'
errors = []
async def fake(route):
    await route.fulfill(status=200, content_type='application/javascript', body=(FAKE / route.request.url.split('/')[-1]).read_text())
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 390, 'height': 780}, has_touch=True, is_mobile=True)
        await ctx.route('https://www.gstatic.com/firebasejs/**', fake)
        await ctx.route('**/fonts.googleapis.com/**', lambda r: r.abort()); await ctx.route('**/fonts.gstatic.com/**', lambda r: r.abort())
        page = await ctx.new_page()
        page.on('pageerror', lambda e: errors.append(str(e))); page.on('console', lambda m: m.type == 'error' and 'ERR_FAILED' not in m.text and errors.append(m.text))
        await page.goto(URL + '?sx=milk%2C%20eggs%2C%20bread'); await page.wait_for_timeout(800)
        await page.click('#gsign'); await page.wait_for_timeout(3600)
        print('share sheet opened:', await page.is_visible('[data-act=sh-shop]'))
        await page.click('[data-act=sh-shop]'); await page.wait_for_timeout(300)
        await fillqa(page, 'cheese, 2 apples'); await page.press('#qain', 'Enter'); await page.wait_for_timeout(300)
        await page.evaluate("__vasekT.go('day')"); await fillqa(page, '£3.10 coffee'); await page.press('#qain', 'Enter'); await page.wait_for_timeout(300)
        d = await page.evaluate('Object.fromEntries(window.__fsData)')
        uid = [k for k in d if k.endswith('/shop')][0].split('/')[2]
        items = d['data/users/%s/shop' % uid]['items']
        print('shop items saved:', sorted(v['n'] for v in items.values() if v))
        tx = [v for k, v in d.items() if '/money/months/' in k for v in v['tx'].values()]
        print('spending saved:', [(t['n'], t['p'], t['c']) for t in tx])
        man = await page.evaluate("fetch('manifest.webmanifest').then(r=>r.json())")
        print('share target:', man.get('share_target')); print('shortcuts:', [s['name'] for s in man['shortcuts']])
        await b.close()
    print('ERRORS:', errors)
asyncio.run(main())
