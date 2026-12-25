"""Shared by the newer tests (remind, stop, backup, bank, rest, dial): opens Dingus with a clock, saved data and, if wanted,
a stand-in for the phone app; and checks things with ok(), so a test ends with an error if anything is wrong."""
import json, pathlib, datetime, re, sys
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri()
MOCK = (ROOT / 'test' / 'mock.js').read_text()
OUT = ROOT / 'shots'; OUT.mkdir(exist_ok=True)
CHECK = re.search(r'CHECK = r"""(.*?)"""', (ROOT / 'test' / 'audit.py').read_text(), re.S).group(1)
NATIVE = re.search(r"NATIVE = r'''(.*?)'''", (ROOT / 'test' / 'sleep.py').read_text(), re.S).group(1)
U = 'data/users/u123'
PHONE, LAPTOP = (390, 844), (1366, 768)
errors, bad = [], []
def ok(name, cond, detail=''):
    print(('  ok   ' if cond else '  FAIL ') + name + ('' if cond else '  ' + str(detail)[:600]))
    if not cond: bad.append(name)
def ms(y, mo, d, h=0, m=0): return int(datetime.datetime(y, mo, d, h, m).timestamp() * 1000)
def planner(**settings):
    s = {'comp': {'seen': 5}, 'habitsPrompted': '2026-12-23', 'reviewTime': '21:00', 'sleep': {'wake': '07:30', 'need': 480}}; s.update(settings)
    return {'schema': 1, 'settings': s}
def task(title, date=None, **k):
    t = {'title': title, 'notes': '', 'date': date, 'week': None, 'start': None, 'duration': None, 'repeat': None, 'priority': 'medium', 'subtasks': [], 'done': False, 'doneAt': None, 'doneDates': {}, 'overrides': {}, 'createdAt': ms(2026, 12, 20), 'updatedAt': ms(2026, 12, 20)}
    t.update(k); return t
PERM_OK = {'notifications': 'granted', 'exact': True, 'fullScreen': True, 'battery': True, 'bank': True, 'usage': True}
def fonts_css():  # the real letters, from the copies kept with the prototypes, so what's measured is what boss sees
    import base64
    d = ROOT.parent / 'docs' / 'prototypes' / 'src' / 'fonts'; R = {'latin': 'U+0000-02FF,U+2000-20CF,U+2100-22FF', 'cyrillic': 'U+0301,U+0400-052F,U+2116'}
    return ''.join(f"@font-face{{font-family:'{n}';font-weight:400 1000;font-display:block;src:url(data:font/woff2;base64,{base64.b64encode((d / (f + '-' + k + '.woff2')).read_bytes()).decode()}) format('woff2');unicode-range:{r}}}" for n, f in (('Piazzolla', 'piazzolla'), ('Golos Text', 'golos-text'), ('Nunito', 'nunito'), ('Unbounded', 'unbounded')) for k, r in R.items())
async def open_app(b, size, seed, now, native=False, perm=None, ru=False, start='home', scale=1, extra='', tz='Europe/London', still=False, fonts=False):
    mobile = size[0] < 900
    ctx = await b.new_context(viewport={'width': size[0], 'height': size[1]}, has_touch=mobile, is_mobile=mobile, device_scale_factor=scale, timezone_id=tz, reduced_motion='reduce' if still else 'no-preference')
    page = await ctx.new_page(); page.set_default_timeout(5000)
    if fonts: await ctx.route('**/fonts.googleapis.com/**', lambda r: r.fulfill(content_type='text/css', body=fonts_css()))
    page.on('pageerror', lambda e: errors.append(str(e))); page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    await page.clock.install(time=now)
    if ru: seed = json.loads(json.dumps(seed)); seed.setdefault(U + '/planner', planner())['settings']['lang'] = 'ru'
    await page.add_init_script(f'window.__VASEK_START="{start}";' + (NATIVE + 'window.__perm = ' + json.dumps(perm or PERM_OK) + ';' if native else '') + extra + 'window.__SEED=' + json.dumps(seed) + ';' + MOCK)
    await page.goto(URL); await page.clock.run_for(4600); await page.wait_for_timeout(350)
    await settle(page)
    return page
def peek(name):  # the same page with a way to look inside: page.evaluate then sees the app's own functions
    global URL
    page_html = (ROOT / 'dist' / 'index.html').read_text(); at = page_html.rindex('}\n</script>'); f = ROOT / 'dist' / (name + '-test.html')
    f.write_text(page_html[:at] + 'window.__e = s => eval(s);\n' + page_html[at:]); URL = f.as_uri()
    async def go(*a, **k):
        page = await open_app(*a, **k); run = page.evaluate
        async def look(js, arg=None): return await run("([s, a]) => { const r = window.__e(s); return typeof r === 'function' ? r(a) : r; }", [js, arg])
        page.evaluate = look; return page
    return go
async def settle(page):
    await page.evaluate("document.getAnimations().forEach(a => { try { if (a.timeline === document.timeline) a.finish(); } catch (e) {} })")
async def tick(page, ms_=400):
    await page.clock.run_for(ms_); await page.wait_for_timeout(120)
async def data(page): return await page.evaluate("Object.fromEntries(window.__data)")
async def calls(page, m): return await page.evaluate(f"(window.__calls || []).filter(c => c[1] === '{m}').map(c => c[2])")
async def shot(page, name): await settle(page); await page.screenshot(path=str(OUT / (name + '.png')))
async def layout(page, name):
    r = [x for x in await page.evaluate(CHECK) if not (re.search(r'<>\s+(Calendar|Focus|Sleep|Life|Календарь|Фокус|Сон|Жизнь)$', x) and x.count('<>') == 1)]  # a card scrolled part-way under the bottom bar is fine
    ok('nothing overlaps: ' + name, not r, json.dumps(r[:4], ensure_ascii=False))
    w = await page.evaluate("document.documentElement.scrollWidth - innerWidth"); ok('fits the width: ' + name, w <= 0, w and [w] + await page.evaluate("[...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > innerWidth + .3).slice(0, 5).map(e => e.tagName + '.' + e.className + ' ' + e.getBoundingClientRect().right + ' ' + (e.innerText || '').slice(0, 30))"))
async def small(page, sel, name, least=40):
    r = await page.evaluate("([s, n]) => [...document.querySelectorAll(s)].filter(e => e.offsetParent).map(e => [e.innerText.slice(0, 20), Math.round(e.getBoundingClientRect().height)]).filter(x => x[1] < n)", [sel, least])
    ok('big enough to tap: ' + name, not r, r)
LATIN = r"""(sel) => { const out = new Set(), skip = '.ti,[translate=no],script,style,textarea,.num'; for (const r of document.querySelectorAll(sel)) { const w = document.createTreeWalker(r, 4); let n;
  while ((n = w.nextNode())) { const p = n.parentElement; if (!p || p.closest(skip) || !p.getClientRects().length) continue; if (/[A-Za-z]{3,}/.test(n.nodeValue.replace(/Dingus|Open Food Facts|Samsung|Google|Android|Revolut|Garnet|Tesco|English|PIN|Windows Hello|\.ics|RMIT|Outlook|Gmail|Spotify|TikTok|Instagram|Reels|YouTube|Shorts|NHS|Sleepio/g, ''))) out.add(n.nodeValue.trim()); } } return [...out]; }"""
async def russian(page, sel, name):
    r = await page.evaluate(LATIN, sel); ok('all in Russian: ' + name, not r, r)
def finish():
    ok('no errors in the page', not errors, errors[:5])
    print('\n' + ('ALL OK' if not bad else f'{len(bad)} FAILED: ' + '; '.join(bad)))
    sys.exit(1 if bad else 0)
