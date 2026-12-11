import asyncio, json, pathlib, datetime, re, random
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri()
MOCK = (ROOT / 'test' / 'mock.js').read_text()
OUT = ROOT / 'shots'; OUT.mkdir(exist_ok=True)
CHECK = re.search(r'CHECK = r"""(.*?)"""', (ROOT / 'test' / 'audit.py').read_text(), re.S).group(1)
U = 'data/users/u123'
TODAY = datetime.date(2026, 12, 9)  # a Wednesday
ms = lambda d, h=12, m=0: int(datetime.datetime(d.year, d.month, d.day, h, m).timestamp() * 1000)
iso = lambda d: d.isoformat()

def seed():
    random.seed(4)
    S = {U + '/planner': {'schema': 1, 'settings': {'comp': {'seen': 5}, 'habitsPrompted': iso(TODAY), 'reviewTime': '21:00', 'sleep': {'wake': '07:30', 'need': 480}}}}
    task = lambda i, **k: S.__setitem__(U + '/planner/tasks/' + i, dict({'title': 'Task', 'notes': '', 'date': None, 'week': None, 'start': None, 'duration': None, 'repeat': None, 'priority': 'medium', 'subtasks': [], 'done': False, 'doneAt': None, 'doneDates': {}, 'overrides': {}, 'createdAt': 1, 'updatedAt': 1}, **k))
    hab = {'h1': ['Drink water', {}], 'h2': ['Read 10 pages', {}], 'h3': ['Creatine', {}]}
    flog, gymw, txs, me = {}, {}, {}, {}
    for back in range(1, 57):
        d = TODAY - datetime.timedelta(days=back); wd = d.isoweekday(); gymday = wd in (1, 3, 5)
        n = random.randint(1, 3) + (2 if wd == 2 else 0) + (1 if gymday else 0)
        for j in range(n): task(f'p{back}_{j}', title=random.choice(['essay notes', 'laundry', 'email tutor', 'revise stats', 'call mum', 'clean room']), date=iso(d), done=True, doneAt=ms(d, 10 + j))
        all_h = random.random() < 0.55
        for k in hab:
            if all_h or random.random() < 0.5: hab[k][1][iso(d)] = True
        mins = random.choice([25, 50, 75]) + (40 if gymday else 0)
        flog[iso(d)] = {f'f{back}a': mins}
        if gymday:
            gymw.setdefault(iso(d)[:7], {})[f'w{back}'] = {'n': 'Push day' if wd == 1 else 'Legs' if wd == 3 else 'Pull day', 's': ms(d, 18), 'e': ms(d, 19), 'ex': [{'x': 'bench', 'sets': [{'w': 60, 'r': 8}, {'w': 62.5, 'r': 6}]}], 'v': 855, 'pr': 1 if back < 10 else 0}
        if random.random() < 0.7:
            txs.setdefault(iso(d)[:7], {})[f't{back}'] = {'k': 'out', 'p': random.choice([350, 450, 899, 1250, 2300]) + (1500 if wd == 6 else 0), 'c': random.choice(['eat', 'groc', 'trans', 'out']), 'n': random.choice(['lunch', 'tesco', 'bus', 'coffee', 'pub']), 'd': iso(d), 'at': ms(d, 13)}
        if random.random() < 0.4: me[iso(d)] = {'br': 1}
    for k, (n, dd) in hab.items(): S[U + '/planner/habits/' + k] = {'name': n, 'color': None, 'icon': None, 'order': ms(TODAY - datetime.timedelta(days=60)), 'doneDates': dd, 'createdAt': ms(TODAY - datetime.timedelta(days=60)), 'updatedAt': 1}
    S[U + '/planner/habits/h1']['doneDates'][iso(TODAY)] = True
    flog[iso(TODAY)] = {'ftoday': 40}
    S[U + '/focuslog'] = {'days': flog, 'tags': {}}
    for m, w in gymw.items(): S[U + '/gym/months/' + m] = {'w': w}
    S[U + '/gym'] = {'plans': {'pl1': {'n': 'Push day', 'ex': [{'x': 'bench', 'sets': 3, 'rest': 180}], 'at': 1}}, 'custom': {}}
    txs.setdefault('2026-12', {})['ttoday'] = {'k': 'out', 'p': 450, 'c': 'eat', 'n': 'meal deal', 'd': iso(TODAY), 'at': ms(TODAY, 12)}
    for m, t in txs.items(): S[U + '/money/months/' + m] = {'tx': t}
    S[U + '/money'] = {'bal': {'p': 42000, 'd': iso(TODAY - datetime.timedelta(days=20)), 'at': ms(TODAY - datetime.timedelta(days=20))}, 'pay': {'d': '2027-01-12', 'p': 150000}, 'subs': {'sp': {'n': 'Spotify', 'p': 1199, 'cyc': 'm', 'day': 14, 'next': '2026-12-14', 'c': 'subs', 'at': 1}}, 'learn': {}}
    S[U + '/shop'] = {'items': {'i1': {'n': 'Milk', 'q': 1, 'c': 'dairy', 'done': False, 'at': 1}, 'i2': {'n': 'Bananas', 'q': 1, 'c': 'fruit', 'done': False, 'at': 2}}, 'hist': {'oatmilk': {'n': 'Oat milk', 'c': 'dairy', 'k': 4, 't': 1}}, 'cat': {}}
    S[U + '/me'] = {'days': me, 'weeks': {}}
    # today, leftovers, tomorrow
    task('t1', title='Stats lecture', date=iso(TODAY), start='10:00', duration=60)
    task('t2', title='Essay plan', date=iso(TODAY), start='14:00', duration=90)
    task('t3', title='Gym push', date=iso(TODAY), start='18:00', duration=60)
    task('t4', title='Wash up', date=iso(TODAY), done=True, doneAt=ms(TODAY, 8))
    task('l1', title='Reply to landlord', date=iso(TODAY - datetime.timedelta(days=1)))
    task('l2', title='Library books', date=iso(TODAY - datetime.timedelta(days=3)))
    task('m1', title='Seminar prep', date=iso(TODAY + datetime.timedelta(days=1)), start='09:00', duration=60)
    task('dl', title='Economics essay', date=iso(TODAY + datetime.timedelta(days=8)), deadline=iso(TODAY + datetime.timedelta(days=8)))
    return S

errors = []
async def audit(page, name):
    bad = await page.evaluate(CHECK)
    print(('  OVERLAP ' + name + ' ' + json.dumps(bad[:4])) if bad else '  layout ok: ' + name)
async def shot(page, name, full=False):
    await page.wait_for_timeout(200); await page.screenshot(path=str(OUT / f'home_{name}.png'), full_page=full)
async def txt(page, sel): return (await page.inner_text(sel)).replace('\n', ' | ')
async def data(page): return await page.evaluate("Object.fromEntries(window.__data)")

async def open_app(b, w, h, t, mobile=True):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=mobile, is_mobile=mobile)
    page = await ctx.new_page()
    page.on('pageerror', lambda e: errors.append(str(e))); page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    await page.clock.install(time=t)
    await page.add_init_script('window.__VASEK_START="home";window.__SEED=' + json.dumps(seed()) + ';' + MOCK)
    await page.goto(URL); await page.clock.run_for(3500); await page.wait_for_timeout(500)
    return page

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # ---------- phone, Wednesday morning ----------
        page = await open_app(b, 390, 844, datetime.datetime(2026, 12, 9, 8, 30))
        print('view:', await page.evaluate('__vasekT.S.view'), '| title:', await txt(page, '.ttl'))
        print('tabs:', await page.locator('.tabs button').all_inner_texts())
        print('add box hidden on phone:', not await page.is_visible('#qain'))
        print('morning card:', (await txt(page, '.hmode'))[:260])
        print('glance:', await txt(page, '.hgl'))
        print('pet:', await txt(page, '.hpet'))
        await shot(page, 'p1_morning'); await audit(page, 'phone home morning')
        await page.evaluate("document.querySelector('#main .home').scrollTop = 99999"); await shot(page, 'p2_bottom'); await audit(page, 'phone home bottom')
        await page.evaluate("document.querySelector('#main .home').scrollTop = 0")
        await page.click('[data-act=hm-movetoday]'); await page.wait_for_timeout(300)
        d = await data(page); print('leftovers moved:', d[U + '/planner/tasks/l1']['date'], d[U + '/planner/tasks/l2']['date'])
        await page.click('[data-act=hm-plan]'); await page.wait_for_timeout(300)
        d = await data(page); print('plan saved:', bool(d[U + '/me']['days'].get('2026-12-09', {}).get('plan')), '| morning card gone:', not await page.locator('.hmode').count())
        # + button: task, spending, habit, shopping, workout
        await page.click('.tabs [data-act=plus]'); await page.wait_for_timeout(200)
        print('after +: input visible', await page.is_visible('#qain'), '| focused', await page.evaluate("document.activeElement.id"), '| types:', await page.locator('#qtypes .qt').all_inner_texts())
        await shot(page, 'p3_plus')
        await page.fill('#qain', 'buy birthday card fri'); await page.wait_for_timeout(150); await shot(page, 'p4_typing'); await audit(page, 'phone adding')
        await page.press('#qain', 'Enter'); await page.wait_for_timeout(300)
        await page.click('#qtypes [data-v=money]'); await page.fill('#qain', '3.20 coffee'); await page.wait_for_timeout(150)
        print('spending preview:', await txt(page, '#pv')); await page.press('#qain', 'Enter'); await page.wait_for_timeout(300)
        await page.click('#qtypes [data-v=habit]'); await page.fill('#qain', 'stretch'); await page.wait_for_timeout(150)
        print('habit preview:', await txt(page, '#pv')); await page.press('#qain', 'Enter'); await page.wait_for_timeout(300)
        await page.click('#qtypes [data-v=shop]'); await page.fill('#qain', 'eggs, 2 bread'); await page.press('#qain', 'Enter'); await page.wait_for_timeout(300)
        d = await data(page)
        print('added: task', any(v.get('title') == 'Buy birthday card' or v.get('title') == 'buy birthday card' for k, v in d.items() if '/tasks/' in k),
              '| spend', any(t.get('n') == 'Coffee' for t in d[U + '/money/months/2026-12']['tx'].values() if t),
              '| habit', any(v.get('name') == 'Stretch' for k, v in d.items() if '/habits/' in k),
              '| shop', sorted(x['n'] for x in d[U + '/shop']['items'].values() if x and not x.get('done')))
        await page.click('.tabs [data-act=plus]'); await page.wait_for_timeout(200)
        print('closed: input hidden', not await page.is_visible('#qain'))
        await page.click('.tabs [data-act=plus]'); await page.click('#qtypes [data-v=gym]'); await page.wait_for_timeout(300)
        print('workout chip ->', await page.evaluate('__vasekT.S.view + "/" + __vasekT.S.life'))
        # Calendar
        await page.click('.tabs [data-v=cal]'); await page.wait_for_timeout(250)
        print('calendar:', await page.evaluate('__vasekT.S.view'), '| switch:', await txt(page, '#cseg'), '| tab current:', await page.get_attribute('.tabs [data-v=cal]', 'aria-current'))
        await shot(page, 'p5_day'); await audit(page, 'phone day')
        for v in ['week', 'month', 'year']:
            await page.click(f'#cseg [data-v={v}]'); await page.wait_for_timeout(250); await shot(page, 'p6_' + v); await audit(page, 'phone ' + v)
        for m in ['tasks', 'habits', 'focus', 'gym', 'money', 'all']:
            await page.click(f'.ymet [data-v={m}]'); await page.wait_for_timeout(120)
            print('  year', m, ':', (await txt(page, '.ysum'))[:110])
            if m == 'focus': await shot(page, 'p7_year_focus')
        await page.click('.top .logo-b'); await page.wait_for_timeout(150)
        await page.click('.tabs [data-v=cal]'); await page.wait_for_timeout(150)
        print('calendar remembers:', await page.evaluate('__vasekT.S.view'))
        # Search everything
        await page.click('.top [data-act=search]'); await page.fill('#s-q', 'coffee'); await page.wait_for_timeout(200)
        print('search coffee:', (await txt(page, '#s-res'))[:200]); await shot(page, 'p8_search')
        await page.fill('#s-q', 'sleep'); await page.wait_for_timeout(150); print('search sleep:', (await txt(page, '#s-res'))[:120])
        await page.fill('#s-q', 'bench'); await page.wait_for_timeout(150); print('search bench:', (await txt(page, '#s-res'))[:160])
        await page.fill('#s-q', 'oat'); await page.wait_for_timeout(150); print('search oat:', (await txt(page, '#s-res'))[:160])
        await page.click('[data-act=sr-shopadd]'); await page.wait_for_timeout(200)
        await page.fill('#s-q', 'water'); await page.wait_for_timeout(150); print('search water:', (await txt(page, '#s-res'))[:120])
        await page.keyboard.press('Escape')
        # Life: insights, companion, weekly review
        await page.click('.tabs [data-v=life]'); await page.wait_for_timeout(200)
        if await page.is_visible('#back'): await page.click('#back'); await page.wait_for_timeout(150)
        await shot(page, 'p9_life'); await audit(page, 'phone life hub')
        print('hub more:', await txt(page, '.hubm'))
        await page.click('.hubm [data-v=review]'); await page.click('[data-act=rv-t][data-v=patterns]'); await page.wait_for_timeout(250)
        print('insights:'); [print('  -', t[:170]) for t in await page.locator('.card.ins').all_inner_texts()]
        await shot(page, 'p10_insights', full=False); await audit(page, 'phone insights')
        await page.click('#back'); await page.click('.hubm [data-v=pet]'); await page.wait_for_timeout(250)
        print('pet page:', (await txt(page, '.lv'))[:300]); await shot(page, 'p11_pet'); await audit(page, 'phone pet')
        await page.click('#back'); await page.click('.hubm [data-v=review]'); await page.click('[data-act=rv-t][data-v=week]'); await page.click('.lv [data-act=wr-open]'); await page.wait_for_timeout(250)
        print('review 1:', (await txt(page, '#sheet'))[:400]); await shot(page, 'p12_review1')
        await page.click('[data-act=wr-next]'); await page.wait_for_timeout(200); print('review 2:', (await txt(page, '#sheet'))[:200]); await shot(page, 'p13_review2')
        await page.click('[data-act=wr-next]'); await page.wait_for_timeout(200)
        await page.fill('#wr-g0', 'Finish essay draft'); await page.fill('#wr-g1', 'Gym 3 times'); print('review 3:', (await txt(page, '#sheet'))[:300]); await shot(page, 'p14_review3')
        await page.click('[data-act=wr-finish]'); await page.wait_for_timeout(300)
        d = await data(page); print('review saved:', json.dumps(d[U + '/me']['weeks'])[:200])
        # Edit Home (from a sub-page there's a back arrow instead of the lion: back to Life, then the lion)
        await page.click('#back'); await page.wait_for_timeout(150); await page.click('.top .logo-b'); await page.wait_for_timeout(150)
        await page.evaluate("document.querySelector('#main .home').scrollTop = 99999"); await page.click('[data-act=h-edit]'); await page.wait_for_timeout(200)
        await shot(page, 'p15_edit'); await audit(page, 'phone edit home')
        await page.click('.tog:has([data-area=gym]) .tg'); await page.wait_for_timeout(150)
        await page.click('[data-act=he-mv][data-v=week][data-d="-1"]'); await page.click('[data-act=he-chip][data-v=streak]'); await page.wait_for_timeout(150)
        await page.click('[data-act=he-chip][data-v=energy]'); await page.wait_for_timeout(150)
        await page.fill('#pet-name', 'Biscuit'); await page.press('#pet-name', 'Tab'); await page.click('#sheet [data-act=close]'); await page.wait_for_timeout(200)
        d = await data(page); print('settings saved:', json.dumps({k: d[U + '/planner']['settings'].get(k) for k in ['areas', 'home', 'comp']})[:300])
        print('gym tile gone:', not await page.locator('.home .ht[data-v=gym]').count(), '| pet name:', await txt(page, '.hpet b'))
        await page.click('.tabs [data-act=plus]'); print('types without gym:', await page.locator('#qtypes .qt').all_inner_texts()); await page.click('.tabs [data-act=plus]')
        # Evening on the same day
        await page.clock.fast_forward(13 * 3600 * 1000); await page.wait_for_timeout(300)
        await page.click('.top .logo-b'); await page.wait_for_timeout(300)
        print('evening card:', (await txt(page, '.hmode'))[:300]); await shot(page, 'p16_evening'); await audit(page, 'phone evening')
        await page.click('[data-act=hm-sort]'); await page.wait_for_timeout(200); print('sort sheet:', (await txt(page, '#sheet h2')))
        await page.keyboard.press('Escape'); await page.click('[data-act=hm-close]'); await page.wait_for_timeout(300)
        print('closed day, card gone:', not await page.locator('.hmode').count())
        # ---------- small phone ----------
        page2 = await open_app(b, 360, 680, datetime.datetime(2026, 12, 13, 17, 0))  # a Sunday, review due
        await shot(page2, 's1_home'); await audit(page2, 'small phone home')
        print('sunday week card:', (await txt(page2, '.hweek'))[:200])
        await page2.click('.tabs [data-v=cal]'); await shot(page2, 's2_day'); await audit(page2, 'small phone day')
        await page2.click('.tabs [data-act=plus]'); await shot(page2, 's3_plus'); await audit(page2, 'small phone plus')
        # ---------- laptop ----------
        page3 = await open_app(b, 1600, 950, datetime.datetime(2026, 12, 9, 9, 0), mobile=False)
        print('rail:', await page3.locator('.rail').inner_text().__await__() if False else (await txt(page3, '.rail')))
        print('add box visible on laptop:', await page3.is_visible('#qain'))
        await shot(page3, 'd1_home'); await audit(page3, 'laptop home')
        await page3.click('#qain'); await page3.wait_for_timeout(150); await shot(page3, 'd2_focus_add'); await audit(page3, 'laptop add focused')
        await page3.click('.rail [data-v=cal]'); await page3.wait_for_timeout(250); await shot(page3, 'd3_day'); await audit(page3, 'laptop day')
        await page3.click('#cseg [data-v=week]'); await shot(page3, 'd4_week'); await audit(page3, 'laptop week')
        await page3.click('#cseg [data-v=year]'); await shot(page3, 'd5_year'); await audit(page3, 'laptop year')
        await page3.click('.rail [data-v=life]'); await page3.wait_for_timeout(200); await shot(page3, 'd6_life'); await audit(page3, 'laptop life')
        await page3.click('.hubm [data-v=review]'); await page3.click('[data-act=rv-t][data-v=patterns]'); await page3.wait_for_timeout(200); await shot(page3, 'd7_insights'); await audit(page3, 'laptop insights')
        await page3.click('#back'); await page3.click('.hubm [data-v=pet]'); await page3.wait_for_timeout(200); await shot(page3, 'd8_pet'); await audit(page3, 'laptop pet')
        await page3.click('.rail [data-v=focus]'); await page3.wait_for_timeout(200); await shot(page3, 'd9_focus'); await audit(page3, 'laptop focus')
        page4 = await open_app(b, 1100, 800, datetime.datetime(2026, 12, 9, 13, 0), mobile=False)
        await shot(page4, 'd10_home_mid'); await audit(page4, 'mid laptop home')
        print('errors:', errors[:6] or 'none')
        await b.close()
asyncio.run(main())
