import asyncio, json, pathlib, datetime, re, random
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri()
MOCK = (ROOT / 'test' / 'mock.js').read_text()
OUT = ROOT / 'shots'; OUT.mkdir(exist_ok=True)
CHECK = re.search(r'CHECK = r"""(.*?)"""', (ROOT / 'test' / 'audit.py').read_text(), re.S).group(1)
U = 'data/users/u123'
TODAY = datetime.date(2026, 12, 9)
ms = lambda d, h=12, m=0: int(datetime.datetime(d.year, d.month, d.day, h, m).timestamp() * 1000)
iso = lambda d: d.isoformat()
# a stand-in for the Android app's native side: records calls, answers like the real plugin
NATIVE = r'''
window.__calls = []; window.__events = []; window.__listeners = {};
window.Capacitor = {
  isNativePlatform: () => true, getPlatform: () => 'android',
  nativePromise: (p, m, o) => { window.__calls.push([p, m, JSON.parse(JSON.stringify(o || {}))]);
    if (p === 'VasekAlarm' && m === 'getEvents') return Promise.resolve({ events: window.__events.slice() });
    if (p === 'VasekAlarm' && m === 'clearEvents') { window.__events = window.__events.filter(e => e.at > o.upTo); return Promise.resolve({}); }
    if (p === 'VasekAlarm' && m === 'permissions') return Promise.resolve(window.__perm || { notifications: 'prompt', exact: true, fullScreen: false, battery: false });
    if (p === 'VasekAlarm' && m === 'pickSound') return Promise.resolve({ uri: 'content://media/alarm/7', name: 'Morning Glory' });
    if (p === 'App' && m === 'getLaunchUrl') return Promise.resolve({});
    return Promise.resolve({}); },
  addListener: (p, e, cb) => { (window.__listeners[p + '.' + e] = window.__listeners[p + '.' + e] || []).push(cb); return 'cb' + Math.random(); },
};
'''
def seed():
    random.seed(7)
    S = {U + '/planner': {'schema': 1, 'settings': {'comp': {'seen': 5}, 'habitsPrompted': iso(TODAY), 'reviewTime': '21:00', 'sleep': {'wake': '07:30', 'need': 480}}}}
    nights = {}
    for back in range(1, 11):
        d = TODAY - datetime.timedelta(days=back)
        bh, bm = random.choice([(23, 10), (23, 40), (0, 20), (23, 55), (1, 5)])
        bd = d - datetime.timedelta(days=1) if bh >= 12 else d
        nights[iso(d)] = {'bed': ms(bd, bh, bm), 'wake': ms(d, 7, random.choice([20, 30, 45, 55])), 'lat': random.choice([5, 20, 45, 80]), 'awn': random.choice([0, 1, 2]), 'awm': 22, 'q': random.choice([2, 3, 4]), 'chk': True, 'src': 'alarm', 'at': 1}
    S[U + '/sleep'] = {'alarms': {}, 'nights': nights, 'cur': None}
    S[U + '/planner/tasks/t1'] = {'title': 'Stats lecture', 'notes': '', 'date': iso(TODAY), 'week': None, 'start': '10:00', 'duration': 60, 'repeat': None, 'priority': 'medium', 'subtasks': [], 'done': False, 'doneAt': None, 'doneDates': {}, 'overrides': {}, 'createdAt': 1, 'updatedAt': 1}
    return S
errors = []
async def audit(page, name):
    bad = await page.evaluate(CHECK)
    print(('  OVERLAP ' + name + ' ' + json.dumps(bad[:4])) if bad else '  layout ok: ' + name)
async def shot(page, name):
    await page.wait_for_timeout(200); await page.screenshot(path=str(OUT / f'sleep_{name}.png'))
async def txt(page, sel): return (await page.inner_text(sel)).replace('\n', ' | ')
async def data(page): return await page.evaluate("Object.fromEntries(window.__data)")
async def calls(page, m): return await page.evaluate(f"window.__calls.filter(c => c[1] === '{m}')")
async def open_app(b, w, h, t, native=True, mobile=True):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=mobile, is_mobile=mobile)
    page = await ctx.new_page()
    page.on('pageerror', lambda e: errors.append(str(e))); page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    await page.clock.install(time=t)
    await page.add_init_script(('window.__VASEK_START="home";' + (NATIVE if native else '')) + 'window.__SEED=' + json.dumps(seed()) + ';' + MOCK)
    await page.goto(URL); await page.clock.run_for(4400); await page.wait_for_timeout(400)
    await page.evaluate("document.getAnimations().forEach(a => { try { if (a.timeline === document.timeline) a.finish(); } catch (e) {} })")  # CSS runs on real time, the page clock does not (scroll-driven ones are left alone)
    return page

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        page = await open_app(b, 390, 844, datetime.datetime(2026, 12, 9, 22, 50))
        print('native class:', await page.evaluate("document.documentElement.classList.contains('native')"))
        print('glance:', await txt(page, '.hgl'))
        print('evening sleep row:', [t for t in (await txt(page, '.hmode')).split(' | ') if 'Lights' in t or 'alarm' in t.lower()][:3])
        await page.click('.tabs [data-act=plus]'); print('+ types:', await page.locator('#qtypes .qt').all_inner_texts()); await shot(page, 'p0_plus')
        await page.click('#qtypes [data-v=alarm]'); await page.wait_for_timeout(300)
        print('alarm sheet:', (await txt(page, '#sheet'))[:200]); await shot(page, 'p1_alarm'); await audit(page, 'alarm editor')
        await page.fill('#al-time', '07:30'); await page.click('[data-act=st-own][data-v=chal]'); await page.click('[data-act=al-task][data-v=math]'); await page.click('[data-act=al-chk][data-v="5"]')
        await page.click('[data-act=al-sound]'); await page.wait_for_timeout(150); print('picked sound:', await txt(page, '[data-act=al-sound]'))
        await page.click('[data-act=al-save]'); await page.wait_for_timeout(400)
        print('toast:', await txt(page, '#toastMsg'))
        d = await data(page); print('cur bed logged:', bool((d[U + '/sleep'].get('cur') or {}).get('bed')))
        sa = await calls(page, 'setAlarms'); print('native setAlarms:', json.dumps(sa[-1][2]['alarms'])[:260] if sa else None)
        print('header:', await txt(page, '.ttl'))
        await shot(page, 'p2_sleep'); await audit(page, 'sleep screen')
        print('perm card:', await txt(page, '.permc') if await page.locator('.permc').count() else 'none')
        await page.click('.permc [data-v=notif]'); await page.wait_for_timeout(100); print('perm call:', [c[1] for c in (await page.evaluate('window.__calls')) if c[1] in ('requestNotifications', 'openSettings')])
        await page.evaluate("document.querySelector('#main .lv').scrollTop = 99999"); await shot(page, 'p3_sleep_bottom'); await audit(page, 'sleep bottom')
        await page.evaluate("document.querySelector('#main .lv').scrollTop = 0")
        # going to sleep
        await page.click('[data-act=sl-night]') if await page.locator('.slhero [data-act=sl-night]').count() else None
        await page.evaluate("__vasekT.S.night = false; __vasekT.go('home')"); await page.wait_for_timeout(200)
        await page.click('.hmode [data-act=gs-open]'); await page.wait_for_timeout(200)
        print('good night sheet:', (await txt(page, '#sheet'))[:220]); await shot(page, 'p4_goodnight'); await audit(page, 'good night')
        await page.fill('#gs-todo', 'email tutor about essay\nbuy printer paper')
        await page.click('.tog:has(#gs-sound) .tg'); await page.click('[data-act=gs-go]'); await page.wait_for_timeout(400)
        print('night screen:', await txt(page, '#night')); await shot(page, 'p5_night'); await audit(page, 'night screen')
        d = await data(page); print('tasks for tomorrow:', sorted(v['title'] for k, v in d.items() if '/tasks/' in k and v.get('date') == '2026-12-10'))
        print('keepAwake:', [c[2].get('on') for c in await calls(page, 'keepAwake')])
        await page.click('#night [data-act=cs-open]'); await page.wait_for_timeout(200); await page.clock.run_for(4 * 60000)
        print("can't sleep:", (await txt(page, '#sheet'))[:160]); await shot(page, 'p6_cantsleep'); await audit(page, 'cant sleep')
        await page.click('[data-act=cs-back]'); await page.wait_for_timeout(200)
        d = await data(page); print('awake period:', d[U + '/sleep']['cur'].get('aw'))
        # morning: the alarm was stopped on the phone at 07:31 after 1 snooze
        await page.clock.fast_forward(8 * 3600 * 1000 + 30 * 60000); await page.wait_for_timeout(200)
        at = await page.evaluate('Date.now()')
        await page.evaluate(f"window.__events.push({{type:'dismiss', id:'x', at:{at}, snoozes:1}})")
        await page.evaluate("(window.__listeners['App.appUrlOpen']||[]).forEach(f => f({url:'vasek://woke'}))"); await page.wait_for_timeout(600)
        print('after woke link, sheet:', (await txt(page, '#sheet'))[:200] if await page.locator('#sheet h2').count() else 'no sheet')
        await shot(page, 'p7_checkin'); await audit(page, 'check-in')
        await page.click('[data-act=ck-more]'); await page.click('[data-act=ck-lat][data-v="20"]'); await page.click('[data-act=ck-awn][data-v="1"]'); await page.click('[data-act=ck-awm][data-v="22"]'); await page.click('[data-act=ck-q][data-v="3"]')
        print('summary:', await txt(page, '.ck-sum')); await page.click('[data-act=ck-save]'); await page.wait_for_timeout(300)
        d = await data(page); n = d[U + '/sleep']['nights'].get('2026-12-10'); print('night saved:', {k: n.get(k) for k in ['lat', 'awn', 'awm', 'q', 'chk', 'snz', 'src']} if n else None, '| cur:', d[U + '/sleep'].get('cur'))
        print('clearEvents called:', bool(await calls(page, 'clearEvents')))
        # back button
        await page.evaluate("__vasekT.go('home')"); await page.click('[data-act=h-edit]') if False else None
        BK = "(window.__listeners['App.backButton']||[]).forEach(f => f())"
        await page.evaluate("tabGo('home'); __vasekT.go('week')"); await page.evaluate("go('day', '2026-12-10')"); await page.wait_for_timeout(100)
        await page.evaluate(BK); await page.wait_for_timeout(150)
        print('back from a day opened from the week ->', await page.evaluate('__vasekT.S.view'))
        await page.evaluate(BK); await page.wait_for_timeout(150)
        print('back from week ->', await page.evaluate('__vasekT.S.view'))
        await page.evaluate("lifeGo(null); lifeGo('sleep'); openAlarm(null)"); await page.wait_for_timeout(150)
        await page.evaluate(BK); await page.wait_for_timeout(150)
        print('back with a sheet open -> sheet closed:', await page.evaluate('__vasekT.S.sheet') is None, '| still on', await page.evaluate("__vasekT.S.view + '/' + __vasekT.S.life"))
        await page.evaluate(BK); await page.wait_for_timeout(150)
        print('back from Sleep ->', await page.evaluate("__vasekT.S.view + '/' + __vasekT.S.life"))
        await page.evaluate(BK); await page.wait_for_timeout(150)
        print('back from Life ->', await page.evaluate('__vasekT.S.view'))
        await page.evaluate(BK); await page.wait_for_timeout(100)
        print('first back on home: toast:', await page.evaluate("document.querySelector('#toastMsg').textContent"), '| minimised:', bool([c for c in await page.evaluate('window.__calls') if c[1] == 'minimizeApp']))
        await page.evaluate(BK); await page.wait_for_timeout(100)
        print('second back on home -> minimise:', bool([c for c in await page.evaluate('window.__calls') if c[1] == 'minimizeApp']))
        print('morning home:', (await txt(page, '.hgl')))
        print('reminders sent:', len((await calls(page, 'setReminders'))[-1][2]['items']) if await calls(page, 'setReminders') else 0)
        await page.evaluate("__vasekT.go('life')"); await page.click('.ht[data-v=sleep]'); await page.wait_for_timeout(200)
        await page.click('[data-act=sl-diary]'); await page.wait_for_timeout(200); await shot(page, 'p8_diary'); await audit(page, 'diary')
        # small phone
        page2 = await open_app(b, 360, 680, datetime.datetime(2026, 12, 9, 7, 40))
        await page2.evaluate("__vasekT.go('life')"); await page2.click('.ht[data-v=sleep]'); await page2.wait_for_timeout(300)
        await shot(page2, 's1_sleep'); await audit(page2, 'small sleep')
        await page2.click('[data-act=al-new]'); await shot(page2, 's2_alarm'); await audit(page2, 'small alarm editor')
        # laptop, in a browser (not the app)
        page3 = await open_app(b, 1600, 950, datetime.datetime(2026, 12, 9, 15, 0), native=False, mobile=False)
        await page3.evaluate("__vasekT.go('life')"); await page3.click('.ht[data-v=sleep]'); await page3.wait_for_timeout(300)
        await shot(page3, 'd1_sleep'); await audit(page3, 'laptop sleep')
        print('web alarm note:', await txt(page3, '.alc .note-s'))
        await page3.evaluate("__vasekT.go('year')"); await page3.wait_for_timeout(200)
        print('errors:', errors[:6] or 'none')
        await b.close()
asyncio.run(main())
