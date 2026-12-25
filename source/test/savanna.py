"""Paper savanna, the look: nothing overlaps, runs off the side, stays English in Russian or is too faint to read, on small and
normal phones and a laptop; the pictures stand still once drawn; reduced motion shows them at once; going back to the look
before and returning loses nothing and is saved; the pictures survive odd days; and safe to spend is the same number in both."""
import asyncio, io, statistics
from kit import *
from PIL import Image
P = U + '/planner'; NOW = datetime.datetime(2026, 12, 24, 16, 20)
night = lambda i, h: {'wake': ms(2026, 12, 24, 7, 30) - i * 864 * 10**5, 'bed': ms(2026, 12, 24, 7, 30) - i * 864 * 10**5 - int(h * 36e5), 'q': 3, 'chk': True}
RU = {'Mochi': 'Моти', 'Wrap presents': 'Подарки', 'Problem set': 'Задачи', 'Pack a bag': 'Сумка', 'Reply to the landlord about the boiler and the window': 'Ответить хозяину квартиры про котёл и окно', 'Oat milk': 'Молоко', 'Rent share': 'Аренда', 'Phone': 'Связь', 'Lunch': 'Обед', '"Read"': '"Чтение"'}
def inru(d):  # what's typed is never translated, so here it's typed in Russian
    t = json.dumps(d, ensure_ascii=False)
    for k, v in RU.items(): t = t.replace(k, v)
    return json.loads(t)
def seed(**st):
    d = {P: planner(comp={'seen': 5, 'name': 'Mochi'}, habitsPrompted='2026-12-24', **st)}
    for i, (n, s, k) in enumerate([('Wrap presents', '17:30', {}), ('Problem set', '14:00', {'done': True, 'doneAt': ms(2026, 12, 24, 15)}), ('Pack a bag', '20:00', {}), ('Reply to the landlord about the boiler and the window', None, {})]): d[f'{P}/tasks/t{i}'] = task(n, '2026-12-24', start=s, duration=45 if s else None, **k)
    d[P + '/habits/h1'] = {'name': 'Read', 'order': 1, 'doneDates': {'2026-12-24': True}}
    d[U + '/money'] = {'bal': {'p': 61240, 'd': '2026-12-24', 'at': ms(2026, 12, 24, 9)}, 'pay': {'d': '2027-01-15', 'p': 135000}, 'learn': {}, 'subs': {'a': {'n': 'Phone', 'p': 1200, 'cyc': 'm', 'next': '2026-12-28'}, 'b': {'n': 'Rent share', 'p': 18000, 'cyc': 'm', 'next': '2027-01-01'}}}
    d[U + '/money/months/2026-12'] = {'tx': {f't{i}': {'k': 'out', 'p': 600 + 90 * i, 'c': 'eat', 'n': 'Lunch', 'd': f'2026-12-{i:02d}', 'at': 5} for i in range(1, 25)}}
    d[U + '/shop'] = {'items': {'i0': {'n': 'Oat milk', 'q': 1, 'c': 'dairy', 'p': 190, 'at': 0}}, 'hist': {}, 'cards': {}, 'usual': ''}
    d[U + '/sleep'] = {'schema': 1, 'alarms': {'a1': {'t': '07:30', 'on': True, 'days': [1, 2, 3, 4, 5]}}, 'nights': {f'2026-12-{24 - i:02d}': night(i, h) for i, h in enumerate([7.4, 6.6, 7.9, 8.2, 6.1, 7.5, 7.8, 5.2, 6.9, 8])}}
    return d
PAGES = {'home': "go('home')", 'day': "go('day', todayStr())", 'week': "go('week', todayStr())", 'month': "go('month', todayStr())", 'year': "go('year', todayStr())", 'focus': "go('focus')", 'life': 'lifeGo(null)',
  **{k: f"lifeGo('{k}')" for k in ('sleep', 'money', 'shop', 'gym', 'food', 'review', 'pet', 'phone')}, 'money by kind': "S.rvKind = 'kind'; lifeGo('money')", 'weekend nights': "S.nsf = 'we'; lifeGo('sleep')"}
SHEETS = {'settings': "openSheet('settings')", 'task': "openForm(S.tasks.get('t0'))", 'spending': 'openSpend()', 'your day': "openSheet('energy')", 'edit Home': "openSheet('hedit')", 'alarm': "openAlarm({ id: 'a1', t: '07:30', on: true, days: [1, 2, 3, 4, 5] })", 'timer settings': "openSheet('focusopts')"}
TEXTS = """() => { const out = [], w = document.createTreeWalker(document.body, 4), H = innerHeight; let n; while (n = w.nextNode()) { const e = n.parentElement; if (!n.nodeValue.trim() || !e || !e.getClientRects().length || e.closest('svg,script,style,option,select,[aria-disabled=true],:disabled,.done,.fut,#boot')) continue;
  const g = document.createRange(); g.selectNodeContents(n); const r = g.getBoundingClientRect(); if (r.width < 6 || r.top < 0 || r.bottom > H || r.left < 0 || r.right > innerWidth) continue; const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!at || !(at === e || e.contains(at) || at.contains(e))) continue;
  let o = 1; if ((() => { for (let p = e; p; p = p.parentElement) if (p.getAnimations().some(a => a.timeline !== document.timeline)) return true; })()) continue; for (let p = e; p; p = p.parentElement) o *= +getComputedStyle(p).opacity; const c = getComputedStyle(e), size = parseFloat(c.fontSize); out.push([n.nodeValue.trim().slice(0, 30), [r.left, r.top, r.right, r.bottom], c.color, o, size >= 24 || (size >= 18.6 && +c.fontWeight >= 700)]); } return out; }"""
def lum(c): return sum(k * ((v / 255 / 12.92) if v / 255 <= .04045 else ((v / 255 + .055) / 1.055) ** 2.4) for k, v in zip((.2126, .7152, .0722), c))
async def contrast(page, name):  # the letters are taken off the picture, so what's behind them is measured, whatever it's made of
    await settle(page); L = await page.evaluate(TEXTS); await page.evaluate("() => { const s = document.createElement('style'); s.id = 'noink'; s.textContent = '*{-webkit-text-fill-color:transparent!important;text-shadow:none!important}'; document.head.append(s); }")
    im = Image.open(io.BytesIO(await page.screenshot())).convert('RGB'); await page.evaluate("() => document.querySelector('#noink').remove()"); low = []
    for t, (x0, y0, x1, y1), col, o, big in L:
        m = re.findall(r'[\d.]+', col); srgb = 'color(' in col; ink = [float(v) * (255 if srgb else 1) for v in m[:3]]; a = (float(m[3]) if len(m) > 3 else 1) * o
        px = list(im.crop((int(x0), int(y0), max(int(x0) + 1, int(x1)), max(int(y0) + 1, int(y1)))).resize((12, 4)).get_flattened_data()); bg = [statistics.median(p[i] for p in px) for i in range(3)]
        ink = [i * a + b * (1 - a) for i, b in zip(ink, bg)]; hi, lo = sorted((lum(ink), lum(bg)), reverse=True); r = (hi + .05) / (lo + .05)
        if r < (3 if big else 4.5) - .05: low.append((t, round(r, 2)))
    ok('easy to read: ' + name, not low, low)
STILL = "() => [...document.querySelectorAll('.sv-scene,.sv-den')].flatMap(s => s.getAnimations({ subtree: true })).filter(a => a.playState === 'running').length"
async def pages(go, b, size, ru, tag):
    page = await go(b, size, inru(seed()) if ru else seed(), NOW, ru=ru, fonts=True); ok('starts in Paper savanna ' + tag, await page.evaluate('svOn()'))
    for n, js in {**PAGES, **SHEETS}.items():
        await page.evaluate("() => { if (S.sheet) closeSheet(); " + js + " }"); await tick(page, 1500); await settle(page)
        await layout(page, f'{n} {tag}'); await contrast(page, f'{n} {tag}')
        if ru: await russian(page, '#app' if n in PAGES else '#sheet', f'{n} {tag}')
    await page.context.close()
async def motion(go, b):
    page = await go(b, PHONE, seed(), NOW)
    for n in ('home', 'sleep', 'money', 'pet'):
        await page.evaluate("() => { " + PAGES[n] + " }"); await tick(page, 4000); await settle(page); await page.evaluate("() => { window.__m = 0; const o = new MutationObserver(l => { window.__m += l.length; }); document.querySelectorAll('.sv-scene,.sv-den').forEach(e => o.observe(e, { subtree: true, childList: true, attributes: true })); }")
        await tick(page, 9000); ok(f'the {n} picture stands still', await page.evaluate(STILL) == 0 and await page.evaluate('window.__m') == 0, [await page.evaluate(STILL), await page.evaluate('window.__m')])
    await page.context.close()
    page = await go(b, PHONE, seed(), NOW, still=True)
    for n in ('home', 'sleep', 'money'):
        await page.evaluate("() => { " + PAGES[n] + " }"); r = await page.evaluate("() => [document.querySelector('.sv-scene').classList.contains('intro'), document.querySelector('.sv-scene').getAnimations({ subtree: true }).filter(a => a.effect.getTiming().duration > 5).length]"); ok(f'reduced motion: {n} is there at once', r == [False, 0], r)
    await page.context.close()
async def switch(go, b):
    page = await go(b, PHONE, seed(), NOW); st = lambda: page.evaluate("({ on: svOn(), scene: !!document.querySelector('.sv-scene'), ground: getComputedStyle(document.body).backgroundColor, kept: localStorage.getItem('vasek.look'), tasks: S.tasks.size, left: safe().left })")
    async def pick(v): await page.evaluate("() => { openSheet('settings') }"); await tick(page); await page.click(f'[data-act=look][data-v={v}]'); await tick(page, 700); await page.evaluate("() => { closeSheet(); go('home') }"); await tick(page, 700); return await st()
    a = await st(); t = await pick('today'); saved = (await data(page))[P]['settings'].get('look')
    ok('the look before: no pictures, its own colours, saved', not t['on'] and not t['scene'] and t['ground'] != a['ground'] and t['kept'] == 'today' and saved == 'today', [t, saved])
    await page.evaluate("() => { lifeGo('money') }"); await tick(page); ok('safe to spend is the same number in both', a['left'] == t['left'], [a, t])
    ok('its five colours are offered again', await page.evaluate("() => { openSheet('settings'); return document.querySelectorAll('[data-act=theme]').length }") == 5); await page.evaluate('() => { closeSheet() }')
    z = await pick('savanna'); ok('and back again, nothing lost', z['on'] and z['scene'] and z['tasks'] == a['tasks'] and z['left'] == a['left'], z); await page.context.close()
    page = await go(b, PHONE, seed(look='today'), NOW); ok('a choice made on the other device arrives here', not await page.evaluate('svOn()')); await page.context.close()
    page = await go(b, PHONE, seed(look='<img src=x>'), NOW); ok('a saved look that makes no sense falls back', await page.evaluate("document.documentElement.dataset.look") == 'savanna'); await page.context.close()
async def odd(go, b):  # days that aren't like the one above: the picture has to be there, with nothing across anything else
    full = seed(); [full.__setitem__(f'{P}/tasks/x{i}', task('Lecture', '2026-12-24', start=f'{7 + i // 2:02d}:{i % 2 * 30:02d}', duration=30, done=i % 3 == 0, doneAt=ms(2026, 12, 24, 9) if i % 3 == 0 else None)) for i in range(26)]
    for n, s, h, m in (('nothing saved', {P: planner()}, 11, 0), ('a full day', full, 12, 40), ('past lights out', seed(), 23, 50), ('the small hours', seed(), 2, 30), ('before getting up', seed(), 6, 10), ('midday', seed(), 12, 0)):
        for size in (PHONE, LAPTOP):
            page = await go(b, size, s, datetime.datetime(2026, 12, 24, h, m), fonts=True)
            for v in ('home', 'sleep', 'money'):
                await page.evaluate("() => { " + PAGES[v] + " }"); await tick(page, 1200); await settle(page); where = f'{n}, {v}, {size[0]}'
                ok('the picture is there: ' + where, await page.evaluate("!!document.querySelector('.sv-scene svg')")); await layout(page, where)
                r = await page.evaluate("() => { const F = [...document.querySelectorAll('.sv-flag:not(.sm) b')].map(e => e.getBoundingClientRect()), hit = []; F.forEach((a, i) => { if (a.left < -1 || a.right > innerWidth + 1) hit.push('off the side'); F.slice(i + 1).forEach(b => { if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) hit.push([a.left, b.left].map(Math.round)); }); }); return hit; }"); ok('no flag across another: ' + where, not r, r)
            await page.context.close()
async def main():
    go = peek('savanna')
    async with async_playwright() as p:
        b = await p.chromium.launch(); want = sys.argv[1:] or ['pages', 'motion', 'switch', 'odd']
        if 'pages' in want:
            for size, ru in ((PHONE, False), (PHONE, True), ((360, 740), True), (LAPTOP, False), (LAPTOP, True)): await pages(go, b, size, ru, f"{size[0]} {'ru' if ru else 'en'}")
        if 'motion' in want: await motion(go, b)
        if 'switch' in want: await switch(go, b)
        if 'odd' in want: await odd(go, b)
        await b.close()
    finish()
asyncio.run(main())
