"""Films the start-up screen: frames at set moments, at dawn and at night, phone and laptop sizes."""
import asyncio, json, pathlib, datetime, re
from playwright.async_api import async_playwright
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parent.parent
src = (ROOT / 'test' / 'home.py').read_text(); exec(src[:src.index('errors = []')])  # same sample data as the Home tests
URL = (ROOT / 'dist' / 'index.html').as_uri(); MOCK = (ROOT / 'test' / 'mock.js').read_text(); OUT = ROOT / 'shots'
def seed2():
    S = seed(); S[U + '/sleep'] = {'alarms': {'a1': {'t': '07:30', 'days': [1, 2, 3, 4, 5], 'on': True, 'label': 'Lecture', 'task': 'none'}}, 'nights': {}, 'cur': None}
    return S
errors = []
async def film(b, name, w, h, hour, moments, mobile=True):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=mobile, is_mobile=mobile, device_scale_factor=2 if mobile else 1)
    page = await ctx.new_page(); page.on('pageerror', lambda e: errors.append(str(e)))
    t0 = datetime.datetime(TODAY.year, TODAY.month, TODAY.day, hour, 5)
    await page.clock.install(time=t0); await page.clock.pause_at(t0)
    await page.add_init_script('window.__VASEK_START="home";window.__SEED=' + json.dumps(seed2()) + ';' + MOCK)
    await page.goto(URL); await page.evaluate('document.getAnimations().filter(a => a.timeline === document.timeline).forEach(a => a.pause())')
    frames, done = [], 0
    for t in moments:
        await page.clock.run_for(t - done); done = t
        await page.evaluate('t => document.getAnimations().filter(a => a.timeline === document.timeline).forEach(a => { a.pause(); a.currentTime = t; })', t)
        await page.wait_for_timeout(60)
        p = OUT / f'boot_{name}_{t}.png'; await page.screenshot(path=str(p)); frames.append(p)
    print(name, '| sky:', await page.get_attribute('#boot', 'data-sky') if await page.locator('#boot').count() else 'gone',
          '| line:', await page.inner_text('#bootTxt') if await page.locator('#boot').count() else '', '|', await page.inner_text('#bootSub') if await page.locator('#boot').count() else '')
    await ctx.close(); return frames
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        a = await film(b, 'dawn', 390, 780, 7, [250, 600, 1000, 1400, 2000])
        n = await film(b, 'night', 390, 780, 23, [1000, 2000])
        d = await film(b, 'laptop', 1280, 760, 14, [1000, 2000], mobile=False)
        await b.close()
    ims = [Image.open(f).resize((260, 520)) for f in a + n]
    sheet = Image.new('RGB', (260 * len(ims), 520)); [sheet.paste(im, (i * 260, 0)) for i, im in enumerate(ims)]; sheet.save(OUT / 'boot_sheet.png')
    Image.open(d[1]).resize((960, 570)).save(OUT / 'boot_laptop.png')
    print('errors:', errors or 'none')
asyncio.run(main())
