"""Phone-app sign-in: the app sends you to Chrome, Chrome sends the account back through a vasek://signin link."""
import asyncio, pathlib, threading, http.server, functools, socketserver
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent; FAKE = ROOT / 'test' / 'fakefb'; OUT = ROOT / 'shots'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT / 'pwa'))); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{port}/'
CAP = """window.__calls=[];window.__ls={};
window.Capacitor={isNativePlatform:()=>true,nativePromise:(p,m,o)=>{__calls.push([p,m,o]);return Promise.resolve(m==='permissions'?{notifications:'granted',fullScreen:true,exact:true,battery:true}:{});},
addListener:(p,e,cb)=>{(__ls[p+e]=__ls[p+e]||[]).push(cb);return{remove(){}};}};"""
errors, bad = [], []
def ok(name, cond, detail=''):
    print(('  ok   ' if cond else '  FAIL ') + name, '' if cond else detail)
    if not cond: bad.append(name)
async def fake(route):
    await route.fulfill(status=200, content_type='application/javascript', body=(FAKE / route.request.url.split('/')[-1]).read_text())
async def ctx_for(b, native=False):
    ctx = await b.new_context(viewport={'width': 390, 'height': 780}, device_scale_factor=2, has_touch=True, is_mobile=True)
    await ctx.route('https://www.gstatic.com/firebasejs/**', fake)
    await ctx.route('**/fonts.googleapis.com/**', lambda r: r.abort()); await ctx.route('**/fonts.gstatic.com/**', lambda r: r.abort())
    await ctx.route('https://api.open-meteo.com/**', lambda r: r.fulfill(status=503, body=''))
    if native: await ctx.add_init_script(CAP)
    page = await ctx.new_page()
    page.on('pageerror', lambda e: errors.append(str(e))); page.on('console', lambda m: m.type == 'error' and not ('ERR_FAILED' in m.text or '503' in m.text) and errors.append(m.text))
    return ctx, page
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # 1. In Chrome
        ctx, page = await ctx_for(b)
        await page.goto(URL + '?appsignin=1&n=' + 'ab' * 16); await page.wait_for_timeout(700)
        print('chrome, before:', (await page.inner_text('#auth')).replace('\n', ' | '))
        await page.click('#gsign'); await page.wait_for_timeout(500)
        href = await page.get_attribute('#auth a.gbtn', 'href')
        print('chrome, after:', (await page.inner_text('#auth')).replace('\n', ' | '))
        print('link ok:', href.startswith('vasek://signin?n=' + 'ab' * 16 + '#'), '| app not started:', await page.locator('#boot').count() == 1)
        await page.screenshot(path=str(OUT / 'handoff_chrome.png')); await ctx.close()
        # 2. In the phone app
        ctx, page = await ctx_for(b, native=True)
        await page.goto(URL); await page.wait_for_timeout(700)
        print('app, before:', (await page.inner_text('#auth')).replace('\n', ' | '))
        await page.screenshot(path=str(OUT / 'handoff_app.png'))
        await page.click('#gsign'); await page.wait_for_timeout(300)
        calls = await page.evaluate('__calls.filter(c=>c[1]==="openUrl").map(c=>c[2].url)')
        print('opened in Chrome:', calls, '| text now:', await page.inner_text('#auth .authp'))
        send = 'u => (__ls["AppappUrlOpen"]||[]).forEach(f => f({url: u}))'
        for name, u in [('a link with a wrong number', href), ('a link with no number', 'vasek://signin#' + href.split('#')[1])]: # from some other app or page
            await page.evaluate(send, u); await page.wait_for_timeout(500)
            ok(name + ' is refused', await page.evaluate("!localStorage.getItem('fakeUser') && !Object.keys(localStorage).some(k => k.startsWith('firebase:authUser'))") and 'didn’t come through' in await page.inner_text('#auth .authp'))
        n = calls[0].split('&n=')[1]; ok('the app asks with a one-time number', len(n) == 32, calls)
        good = href.replace('ab' * 16, n); await page.evaluate(send, good); await page.wait_for_timeout(4000)
        ok('the right link signs in', 'gUID42' in (await page.evaluate("localStorage.getItem('fakeUser')") or '') and await page.inner_text('#h1') != '')
        await page.evaluate("localStorage.setItem('fakeUser', 'mine')"); await page.evaluate(send, good); await page.wait_for_timeout(500)
        ok('the same link does nothing the second time', await page.evaluate("localStorage.getItem('fakeUser')") == 'mine')
        print('app started:', await page.locator('#boot').count() == 0, '| title:', await page.inner_text('#h1'), '| user:', await page.evaluate("localStorage.getItem('fakeUser')"))
        print('native calls after start:', sorted(set(c[1] for c in await page.evaluate('__calls'))))
        await ctx.close(); await b.close()
    print('errors:', errors or 'none')
asyncio.run(main())
raise SystemExit(1 if bad or errors else 0)
