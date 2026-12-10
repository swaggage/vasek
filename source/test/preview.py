"""Takes the install-preview screenshots (the pictures Chrome shows before you install Vasek) from the real app with
sample data: phone shots (narrow) and laptop shots (wide). Saves them into pwa_src as JPEGs."""
import asyncio, json, pathlib, datetime, random
from playwright.async_api import async_playwright
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parent.parent
src = (ROOT / 'test' / 'home.py').read_text(); exec(src[:src.index('\nerrors = []')])
URL = (ROOT / 'dist' / 'index.html').as_uri(); MOCK = (ROOT / 'test' / 'mock.js').read_text()
def seed2():
    S = seed(); random.seed(7); nights = {}
    for back in range(1, 15):
        d = TODAY - datetime.timedelta(days=back)
        bh, bm = random.choice([(23, 10), (23, 40), (0, 20), (23, 55), (0, 5)])
        bd = d - datetime.timedelta(days=1) if bh >= 12 else d
        nights[iso(d)] = {'bed': ms(bd, bh, bm), 'wake': ms(d, 7, random.choice([20, 30, 45])), 'lat': random.choice([10, 20, 30, 45]), 'awn': random.choice([0, 1]), 'awm': 15, 'q': random.choice([3, 4, 4]), 'chk': True, 'src': 'alarm'}
    S[U + '/sleep'] = {'alarms': {'a1': {'t': '07:30', 'days': [1, 2, 3, 4, 5], 'on': True, 'label': 'Lectures', 'task': 'math', 'snz': 10, 'snzMax': 2},
                                  'a2': {'t': '09:00', 'days': [6, 7], 'on': True, 'label': 'Weekend', 'task': 'none'}}, 'nights': nights, 'cur': None}
    return S
DEST = ROOT / 'pwa_src'; errors = []
async def grab(b, w, h, dsf, when, views, prefix):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dsf, has_touch=w < 900, is_mobile=w < 900)
    page = await ctx.new_page(); page.on('pageerror', lambda e: errors.append(str(e)))
    await page.clock.install(time=when)
    await page.add_init_script('window.__VASEK_START="home";window.__SEED=' + json.dumps(seed2()) + ';' + MOCK)
    await page.goto(URL); await page.clock.run_for(3500); await page.wait_for_timeout(600)
    out = []
    for i, (js, label) in enumerate(views, 1):
        await page.evaluate(js); await page.wait_for_timeout(500)
        png = ROOT / 'shots' / f'{prefix}{i}.png'; await page.screenshot(path=str(png))
        jpg = DEST / f'{prefix}{i}.jpg'; Image.open(png).convert('RGB').save(jpg, quality=82)
        out.append((jpg.name, Image.open(jpg).size, label))
    await ctx.close(); return out
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        n = await grab(b, 390, 780, 2, datetime.datetime(2026, 12, 9, 8, 30), [
            ("__vasekT.go('home')", 'Home: your day at a glance'),
            ("__vasekT.go('day')", 'Plan your day hour by hour'),
            ("__vasekT.go('life'); lifeGo('sleep')", 'Sleep: alarms that log when you wake up'),
            ("__vasekT.go('focus')", 'Focus timer with sounds'),
            ("__vasekT.go('life')", 'Money, shopping, gym and more')], 'ss-n')
        w = await grab(b, 1280, 800, 1.5, datetime.datetime(2026, 12, 9, 9, 0), [
            ("__vasekT.go('home')", 'Your day at a glance'),
            ("__vasekT.go('week')", 'Plan the week'),
            ("__vasekT.go('life'); lifeGo('sleep')", 'Sleep and alarms')], 'ss-w')
        await b.close()
    (ROOT / 'pwa_src' / 'screenshots.json').write_text(json.dumps(
        [{'src': f, 'sizes': f'{s[0]}x{s[1]}', 'type': 'image/jpeg', 'form_factor': 'narrow', 'label': l} for f, s, l in n] +
        [{'src': f, 'sizes': f'{s[0]}x{s[1]}', 'type': 'image/jpeg', 'form_factor': 'wide', 'label': l} for f, s, l in w], indent=1))
    for f, s, l in n + w: print(f, s, (DEST / f).stat().st_size // 1024, 'KB', l)
    print('errors:', errors or 'none')
asyncio.run(main())
