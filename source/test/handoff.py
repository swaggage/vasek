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
errors = []
async def fake(route):
    await route.fulfill(status=200, content_type='application/javascript', body=(FAKE / route.request.url.split('/')[-1]).read_text())
async def ctx_for(b, native=False):
    ctx = await b.new_context(viewport={'width': 390, 'height': 780}, device_scale_factor=2, has_touch=True, is_mobile=True)
    await ctx.route('https://www.gstatic.com/firebasejs/**', fake)
    await ctx.route('**/fonts.googleapis.com/**', lambda r: r.abort()); await ctx.route('**/fonts.gstatic.com/**', lambda r: r.abort())
    if native: await ctx.add_init_script(CAP)
    page = await ctx.new_page()
    page.on('pageerror', lambda e: errors.append(str(e))); page.on('console', lambda m: m.type == 'error' and 'ERR_FAILED' not in m.text and errors.append(m.text))
    return ctx, page
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # 1. In Chrome
        ctx, page = await ctx_for(b)
        await page.goto(URL + '?appsignin=1'); await page.wait_for_timeout(700)
        print('chrome, before:', (await page.inner_text('#auth')).replace('\n', ' | '))
        await page.click('#gsign'); await page.wait_for_timeout(500)
        href = await page.get_attribute('#auth a.gbtn', 'href')
        print('chrome, after:', (await page.inner_text('#auth')).replace('\n', ' | '))
        print('link ok:', href.startswith('vasek://signin#'), '| app not started:', await page.locator('#boot').count() == 1)
        await page.screenshot(path=str(OUT / 'handoff_chrome.png')); await ctx.close()
        # 2. In the phone app
        ctx, page = await ctx_for(b, native=True)
        await page.goto(URL); await page.wait_for_timeout(700)
        print('app, before:', (await page.inner_text('#auth')).replace('\n', ' | '))
        await page.screenshot(path=str(OUT / 'handoff_app.png'))
        await page.click('#gsign'); await page.wait_for_timeout(300)
        calls = await page.evaluate('__calls.filter(c=>c[1]==="openUrl").map(c=>c[2].url)')
        print('opened in Chrome:', calls, '| text now:', await page.inner_text('#auth .authp'))
        await page.evaluate('u => (__ls["AppappUrlOpen"]||[]).forEach(f => f({url: u}))', href)
        await page.wait_for_timeout(4000)
        print('app started:', await page.locator('#boot').count() == 0, '| title:', await page.inner_text('#h1'), '| user:', await page.evaluate("localStorage.getItem('fakeUser')"))
        print('native calls after start:', sorted(set(c[1] for c in await page.evaluate('__calls'))))
        await ctx.close(); await b.close()
    print('errors:', errors or 'none')
asyncio.run(main())
