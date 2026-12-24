"""Takes the pictures for the switcher page and two comparison sheets (phone and laptop).

    python3 docs/prototypes/src/shots.py [folder for the sheets] [folder with pictures of the app today]

Needs Playwright and Pillow. The "today" pictures come from the live app and are only refreshed when a folder is given."""
import asyncio, io, pathlib, sys
from PIL import Image, ImageDraw, ImageFont
from playwright.async_api import async_playwright
OUT = pathlib.Path(__file__).resolve().parent.parent; SH = OUT / 'shots'; SH.mkdir(exist_ok=True)
sheets, today = (pathlib.Path(a) if a else None for a in (sys.argv[1:] + ['', ''])[:2])
SIZE = {'phone': (390, 844, 560), 'laptop': (1366, 768, 1100)}; SCR = ('home', 'sleep', 'money')
def save(im, name, w): im.convert('RGB').resize((w, round(im.height * w / im.width)), Image.LANCZOS).save(SH / f'{name}.webp', quality=82, method=6)
async def main():
    full = {}
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        for s, (w, h, tw) in SIZE.items():
            c = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2); p = await c.new_page()
            for n in [f'concept-{x}#{k}-en' for x in 'abc' for k in SCR] + ['day-dial-v2#en', 'night-sky-v2#en', 'gerald-den#en', 'money-river-v2#en']:
                f, k = n.split('#'); await p.goto('about:blank'); await p.goto(f'{(OUT / f).as_uri()}.html#{k}'); await p.wait_for_timeout(1600)
                im = Image.open(io.BytesIO(await p.screenshot())); k = f + ('-' + k[:-3] if '-en' in k else ''); save(im, f'{k}-{s}', tw); full[k, s] = im.convert('RGB')
        await b.close()
    if today:
        for s in SIZE:
            for k in SCR: im = Image.open(today / f'cur_{k}_{s[0]}.png').convert('RGB'); save(im, f'today-{k}-{s}', SIZE[s][2]); full[f'today-{k}', s] = im
    if sheets:
        sheets.mkdir(parents=True, exist_ok=True); f = ImageFont.load_default(44); NAME = {'today': 'Dingus today', 'concept-a': 'A. Paper savanna', 'concept-b': 'B. The watch', 'concept-c': 'C. Highlighter'}
        for s, (w, h, _) in SIZE.items():
            tw = 600 if s == 'phone' else 1000; th = round(tw * h / w); rows = [r for r in NAME if (f'{r}-home', s) in full]; g = 36; cell = th + 84
            W = Image.new('RGB', (g + 3 * (tw + g), len(rows) * (cell + g)), '#1C1216'); d = ImageDraw.Draw(W)
            for i, r in enumerate(rows):
                d.text((g, i * (cell + g) + 20), NAME[r], fill='#FFF1E8', font=f)
                for j, k in enumerate(SCR): W.paste(full[f'{r}-{k}', s].resize((tw, th), Image.LANCZOS), (g + j * (tw + g), i * (cell + g) + 84))
            W.save(sheets / f'looks-{s}.png')
asyncio.run(main())
