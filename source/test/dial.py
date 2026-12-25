"""The Day Dial and the bedside clock: real sunrise times, the marks sit at the right times, dragging and the arrow
keys change sleep times (never alarms) with Undo, nothing is fetched, nothing is drawn while hidden, and it holds still
with reduced motion. English and Russian, phone and laptop."""
import asyncio, math, re
from kit import *
# worked out separately with the Python package astral: town, place, zone, day, first light, sunrise, sunset, last light
SUNS = [('London', 51.51, -.13, 'Europe/London', '2026-12-23', '07:23:57', '08:05:04', '15:54:08', '16:35:14'), ('Midsummer', 51.51, -.13, 'Europe/London', '2027-06-21', '03:54:41', '04:43:24', '21:21:10', '22:09:53'),
  ('Clocks change', 51.51, -.13, 'Europe/London', '2027-03-28', '06:11:43', '06:45:57', '19:26:19', '20:00:41'), ('Edinburgh', 55.95, -3.19, 'Europe/London', '2026-12-23', '07:55:07', '08:43:24', '15:40:17', '16:28:34'),
  ('Moscow', 55.75, 37.62, 'Europe/Moscow', '2026-12-23', '08:10:53', '08:58:46', '15:58:20', '16:46:13'), ('Melbourne', -37.81, 144.96, 'Australia/Melbourne', '2026-12-23', '05:23:38', '05:55:37', '20:42:24', '21:14:23'),
  ('Auckland', -36.85, 174.76, 'Pacific/Auckland', '2027-07-01', '07:05:28', '07:34:54', '17:14:37', '17:44:04'), ('Los Angeles', 34.05, -118.24, 'America/Los_Angeles', '2027-09-22', '06:15:46', '06:41:14', '18:49:34', '19:14:59')]
secs = lambda t: sum(int(x) * k for x, k in zip(t.split(':'), (60, 1, 1 / 60)))
DAY, NIGHT = datetime.datetime(2026, 12, 23, 14, 40), datetime.datetime(2026, 12, 24, 2, 14)
P = U + '/planner'
def seed(**sleep):
    return {P: planner(sleep=dict({'wake': '07:30', 'need': 480}, **sleep)), P + '/tasks/t1': task('Gym', '2026-12-23', start='18:00', duration=60), P + '/tasks/t2': task('Call mum', '2026-12-23', start='12:30', done=True),
        U + '/sleep': {'schema': 1, 'alarms': {'a1': {'t': '07:30', 'on': True, 'days': [1, 2, 3, 4, 5]}, 'a2': {'t': '09:10', 'on': True, 'days': []}, 'a3': {'t': '05:00', 'on': False, 'days': []}},
        'nights': {'2026-12-23': {'bed': ms(2026, 12, 22, 23, 52), 'wake': ms(2026, 12, 23, 7, 24), 'q': 4, 'chk': True}}}}
def spot(m, r): a = (m / 1440 * 360 + 90) * math.pi / 180; return 160 + r * math.cos(a), 160 + r * math.sin(a)
near = lambda a, b, d=1.0: abs(a[0] - b[0]) <= d and abs(a[1] - b[1]) <= d
async def at(page, sel): return await page.evaluate("s => { const e = document.querySelector(s), f = e.closest('.dl-fig').getBoundingClientRect(), r = e.getBoundingClientRect(); return [(r.left + r.width / 2 - f.left) / f.width * 320, (r.top + r.height / 2 - f.top) / f.height * 320]; }", sel)
async def drag(page, root, k, mins, steps=8, up=True):
    f = await page.locator(root + ' .dl-fig').bounding_box(); h = await page.locator(f'{root} .dl-h.{k}').bounding_box()
    cx, cy = f['x'] + f['width'] / 2, f['y'] + f['height'] / 2; x, y = h['x'] + h['width'] / 2, h['y'] + h['height'] / 2; a, r = math.atan2(y - cy, x - cx), math.hypot(x - cx, y - cy)
    await page.mouse.move(x, y); await page.mouse.down()
    for i in range(1, steps + 1): b = a + mins / 1440 * 2 * math.pi * i / steps; await page.mouse.move(cx + r * math.cos(b), cy + r * math.sin(b))
    if up: await page.mouse.up(); await tick(page)
async def times(page): s = (await data(page))[P]['settings']['sleep']; return s['wake'], s['need']
toast = lambda page: page.inner_text('#toastMsg')
async def suns(b):
    for n, la, lo, tz, ds, *want in SUNS:
        ctx = await b.new_context(timezone_id=tz); page = await ctx.new_page(); await page.add_init_script('window.__SEED={};' + MOCK); await page.goto(URL)
        s = await page.evaluate('([d, a, b]) => sunTimes(d, a, b)', [ds, la, lo]); off = [abs(s[k] - secs(w)) for k, w in zip(('dawn', 'rise', 'set', 'dusk'), want)]
        ok(f'sun in {n} within a minute', max(off) < 1, off)
        if n == 'London':
            t = await page.evaluate("[sunTimes('2026-12-23', 69.65, 18.96), sunTimes('2026-06-21', 69.65, 18.96)]"); ok('Tromsø: no sunrise in December, no sunset in June', t[0]['down'] and not t[0]['up'] and t[1]['up'] and t[0]['rise'] is None, t)
            z = await page.evaluate("""TOWNS => { const bad = []; for (const k in TOWNS) { try { new Intl.DateTimeFormat('en', { timeZone: k }); } catch (_) { bad.push(k); }
              const h = -new Date('2026-12-23T12:00Z').getTime(); for (const x of TOWNS[k].split(';')) { const [n, r, a, o] = x.split('|'); if (!n || !/[А-я]/.test(r || '') || !(Math.abs(+a) < 70) || !(Math.abs(+o) < 180)) bad.push(x);
              const p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: k, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(-h).forEach(q => p[q.type] = +q.value); let off = p.hour + p.minute / 60 - 12; if (off <= -11) off += 24; if (Math.abs(off - o / 15) > 3.2) bad.push(n + ' ' + off); } } return bad; }""", await page.evaluate('(' + re.search(r'const TOWNS = (\{.*?\n\});', (ROOT / 'src' / 'dial.js').read_text(), re.S).group(1) + ')'))
            ok('every town is in its time zone and has a Russian name', not z, z)
        await ctx.close()
async def day(b, size, who, look='savanna'):
    s = seed(); s[P]['settings']['look'] = look
    page = await open_app(b, size, s, DAY); net = []; page.on('request', lambda r: net.append(r.url))
    home = '.harc.hc'
    ok(who + 'the middle says the time and what is next', (await page.inner_text(home + ' .dl-c')).split() == '14:40 Wind down in 7h 50m'.split(), await page.inner_text(home + ' .dl-c'))
    ok(who + 'the sun is where 14:40 is', near(await at(page, '#arcOrb'), spot(880, 148)) and not await page.locator('#arcOrb.moon').count())
    ok(who + 'the 07:30 alarm sits at 07:30', near(await at(page, home + ' .dl-bell circle'), spot(450, 148)), await at(page, home + ' .dl-bell circle'))
    ok(who + 'the 09:10 one is a dot, the one that is off is not there', await page.locator(home + ' .dl-bell2').count() == 1 and near(await at(page, home + ' .dl-bell2'), spot(550, 148)))
    ok(who + 'coffee at 14:00, two tasks', near(await at(page, home + ' .dl-caf circle'), spot(840, 121)) and await page.locator(home + ' :is(.dl-mk,.wf-mk)').count() == 2 and await page.locator(home + ' :is(.dl-mk,.wf-mk).dn').count() == 1)
    d = await page.evaluate("s => [...document.querySelectorAll(s)].map(e => { const n = e.getTotalLength(), a = e.getPointAtLength(0), b = e.getPointAtLength(n); return [[a.x, a.y], [b.x, b.y]]; })", home + ' :is(.dl-day,.wf-d), ' + home + ' .dl-last')
    ok(who + 'daylight runs from 08:05 to 15:54', near(d[0][0], spot(485, 148)) and near(d[0][1], spot(954, 148)), d[0]); ok(who + 'last night runs from 23:52 to 07:24', near(d[1][0], spot(1432, 106)) and near(d[1][1], spot(444, 106)), d[1])
    say = await page.get_attribute(home, 'aria-label'); ok(who + 'a screen reader hears it', 'sleep 23:30–07:30' in say and 'daylight 08:05–15:54' in say and 'next alarm 07:30' in say, say)
    await layout(page, who + 'Home'); await shot(page, 'dial_home_' + who[0])
    # a minute later, without redrawing the page
    await page.clock.run_for(60000 * 20); ok(who + 'twenty minutes later it has moved', near(await at(page, '#arcOrb'), spot(900, 148), 1.6) and '15:00' in await page.inner_text(home + ' .dl-c'), await page.inner_text(home + ' .dl-c'))
    # its sheet
    await page.click(home); await tick(page); await settle(page); ok(who + 'tapping it opens the big one', await page.locator('#sheet .dl-big').count() == 1)
    key = await page.inner_text('#sheet .dl-key'); ok(who + 'the key has every time', all(x in key for x in ('23:30–07:30', '23:52–07:24', '22:30–23:30', '08:05–15:54', '14:00', 'London')), key)
    await layout(page, who + 'dial sheet'); await shot(page, 'dial_sheet_' + who[0]); await small(page, '#sheet .dl-h', who + 'handles', 44)
    f = '#sheet'
    await drag(page, f, 'lo', -45, up=False); mid = (await page.inner_text(f + ' .dl-c')).split(); ok(who + 'while dragging it shows the new times', mid[:2] == ['8h', '45m'] and '22:45–07:30' in mid, mid); await shot(page, 'dial_drag_' + who[0]); ok(who + 'nothing is saved yet', await times(page) == ('07:30', 480))
    await page.mouse.up(); await tick(page); ok(who + 'the moon moves lights out only', await times(page) == ('07:30', 525), await times(page)); ok(who + 'it says so', 'Lights out 22:45, up 07:30.' in await toast(page), await toast(page))
    await page.click('#toastUndo'); await tick(page); ok(who + 'Undo puts it back', await times(page) == ('07:30', 480), await times(page))
    await drag(page, f, 'w', 30); ok(who + 'the sun moves getting up only', await times(page) == ('08:00', 510), await times(page)); ok(who + 'and says the alarm stays', 'Your alarm still rings at 07:30.' in await toast(page), await toast(page)); ok(who + 'alarms are untouched', (await data(page))[U + '/sleep']['alarms']['a1']['t'] == '07:30')
    await page.click('#toastUndo'); await tick(page); await drag(page, f, 'both', 60); ok(who + 'the grip moves both', await times(page) == ('08:30', 480), await times(page)); await page.click('#toastUndo'); await tick(page)
    await drag(page, f, 'lo', 600, 30); ok(who + 'never under 4 hours', await times(page) == ('07:30', 240), await times(page)); await page.click('#toastUndo'); await tick(page)
    await drag(page, f, 'both', 1500, 60); ok(who + 'right round and an hour more', await times(page) == ('08:30', 480), await times(page)); await page.click('#toastUndo'); await tick(page)
    # keyboard
    await page.focus(f + ' .dl-h.lo'); [await page.keyboard.press('ArrowLeft') for _ in range(3)]; v = await page.get_attribute(f + ' .dl-h.lo', 'aria-valuetext'); ok(who + 'arrow keys move it', v == '23:15', v)
    await tick(page, 1500); ok(who + 'and it saves when you stop', await times(page) == ('07:30', 495), await times(page)); ok(who + 'the handle keeps the focus', await page.evaluate("document.activeElement.matches('#sheet .dl-h.lo')"))
    await page.click('[data-act=sl-set]:visible'); await tick(page); ok(who + 'Sleep times shows the new length', await page.locator('#sheet [data-act=sl-need][aria-pressed=true]').inner_text() == '8h 15m'); await layout(page, who + 'Sleep times'); await page.evaluate('closeSheet()')
    # your town
    await page.evaluate("openSheet('energy')"); await tick(page); await page.click('#sheet [data-act=dl-town]'); await tick(page); await layout(page, who + 'towns'); await small(page, '.towns .chip', who + 'towns', 44); await shot(page, 'dial_town_' + who[0])
    await page.click('.towns [data-v=Edinburgh]'); await tick(page); await page.click('#sheet .btn.pri'); await tick(page); key = await page.inner_text('#sheet .dl-key'); ok(who + 'Edinburgh has its own sunrise', '08:43–15:41' in key and 'Edinburgh' in key, key)
    ok(who + 'only the name of the town is saved', (await data(page))[P]['settings']['sleep'].get('town') == 'Edinburgh'); await page.evaluate('closeSheet()')
    # the Sleep tab
    await page.evaluate("lifeGo('sleep'); document.querySelector('#toast').hidden = true"); await tick(page); await layout(page, who + 'Sleep'); await shot(page, 'dial_sleep_' + who[0])
    n = 2 if look == 'savanna' and size[0] < 900 else 1  # the landscape stands above it on a phone
    top = await page.evaluate(f"[...document.querySelectorAll('.slcols .card')].filter(c => c.getBoundingClientRect().top < innerHeight * {n}).map(c => c.className)"); ok(who + ('the dial is on the first screen of Sleep' if n == 1 else 'the dial is one flick down on Sleep'), any('harc' in c for c in top), top)
    await page.locator('main .dl-fig').scroll_into_view_if_needed(); await tick(page); await settle(page); await drag(page, 'main', 'lo', -30); ok(who + 'it drags on Sleep too', await times(page) == ('07:30', 525), await times(page))
    ok(who + 'only the handles stop the page scrolling', await page.evaluate("[getComputedStyle(document.querySelector('main .dl-fig')).touchAction, getComputedStyle(document.querySelector('main .dl-svg')).touchAction, getComputedStyle(document.querySelector('main .dl-h')).touchAction]") == ['auto', 'auto', 'none'])
    ok(who + 'nothing was fetched', not [u for u in net if u.startswith('http')], net[:3]); await page.context.close()
SPY = "window.__hid = false; Object.defineProperty(document, 'hidden', { get: () => window.__hid }); Object.defineProperty(document, 'visibilityState', { get: () => window.__hid ? 'hidden' : 'visible' }); window.__held = 0; Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { window.__held++; const L = []; return { addEventListener: (t, f) => L.push(f), release: async () => { window.__held--; L.forEach(f => f()); } }; } } }); window.__bat = { charging: true, level: .9 }; navigator.getBattery = async () => window.__bat;"
async def night(b, size, who):
    page = await open_app(b, size, seed(), NIGHT, extra=SPY); ev = page.evaluate
    ok(who + 'at night the lion and the cat sleep in the middle', await page.locator('.harc .nap').count() == 1 and '02:14' in await page.inner_text('.harc .dl-c') and 'Alarm in' in await page.inner_text('.harc .dl-c')); ok(who + 'and the moon is up', await page.locator('#arcOrb.moon').count() == 1)
    await layout(page, who + 'Home at night'); await shot(page, 'dial_nhome_' + who[0])
    await page.click('.harc'); await tick(page); await page.click('[data-act=dl-bed]'); await tick(page); await settle(page)
    ok(who + 'the bedside clock', await page.inner_text('#nt-clock') == '02:14' and '07:30' in await page.inner_text('#nt-alarm')); ok(who + 'nothing else is on screen', await ev("(() => { const e = document.elementFromPoint(innerWidth / 2, innerHeight - 30); return !!e.closest('#night'); })()"))
    await layout(page, who + 'bedside clock'); await shot(page, 'dial_night_' + who[0]); lum = await ev("""() => { const c = [...document.querySelectorAll('#night :is(b,span,small,button)')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim())).map(e => getComputedStyle(e).color.match(/\\d+/g).map(Number)); return Math.max(...c.map(x => Math.max(x[0], x[1], x[2]))); }"""); ok(who + 'the text stays dim', lum <= 170, lum)
    # the screen stays on only if asked
    await tick(page, 2000); ok(who + 'the screen may turn off', await ev('__held') == 0); await page.click('#night .tog'); await tick(page, 2500); ok(who + 'unless you ask', await ev('__held') == 1, await ev('__held'))
    await ev("__bat.charging = false; __bat.level = .1"); await tick(page, 2500); ok(who + 'and never on a low battery', await ev('__held') == 0, await ev('__held')); await ev("__bat.charging = true"); await tick(page, 2500)
    # one small change a minute, none while hidden
    await ev("window.__m = 0; new MutationObserver(r => window.__m += r.length).observe(document.querySelector('#night'), { subtree: true, childList: true, attributes: true, characterData: true })")
    await tick(page, 20000); a = await ev('__m'); ok(who + 'still between minutes', a <= 40, a)
    b0 = await ev("document.querySelector('#night').style.cssText"); await page.clock.run_for(180000); ok(who + 'the clock moves on', await page.inner_text('#nt-clock') == '02:17', await page.inner_text('#nt-clock')); ok(who + 'and shifts a little, against burn-in', await ev("document.querySelector('#night').style.cssText") != b0)
    ok(who + 'after a minute untouched nothing moves', await ev("document.getAnimations().filter(a => a.playState === 'running' && a.effect.getTiming().iterations === Infinity).length") == 0)
    await ev("window.__hid = true; document.dispatchEvent(new Event('visibilitychange'))"); await tick(page, 500); await ev("new Promise(r => { window.__m = 0; r(); })"); await page.clock.run_for(300000); ok(who + 'hidden: nothing is drawn', await ev('__m') == 0, await ev('__m'))
    await ev("window.__hid = false; document.dispatchEvent(new Event('visibilitychange'))"); await tick(page, 2500); ok(who + 'back: it catches up', await page.inner_text('#nt-clock') > '02:21', await page.inner_text('#nt-clock'))
    await page.click('.nt-x'); await tick(page, 2500); ok(who + 'closed: the screen may turn off again', await ev('__held') == 0 and await page.locator('#night').count() == 0)
    # the sunrise before the alarm
    page2 = await open_app(b, size, seed(), datetime.datetime(2026, 12, 24, 7, 22)); await page2.evaluate('bedsideOpen()'); await tick(page2, 1500); s = float(await page2.evaluate("document.querySelector('#night').style.getPropertyValue('--sun')")); ok(who + 'it is getting light 8 minutes before the alarm', .4 < s < .55, s); await shot(page2, 'dial_sunrise_' + who[0])
    await page2.context.close(); await page.context.close()
async def russian_(b, size, who):
    page = await open_app(b, size, seed(), DAY, ru=True); await russian(page, '.harc', who + 'Home'); await layout(page, who + 'Home, Russian'); await shot(page, 'dial_ru_home_' + who[0])
    await page.click('.harc'); await tick(page); await russian(page, '#sheet', who + 'dial sheet'); await layout(page, who + 'dial sheet, Russian'); await shot(page, 'dial_ru_sheet_' + who[0])
    await drag(page, '#sheet', 'w', 30); t = await toast(page); ok(who + 'the message is in Russian', 'Отбой 23:30, подъём 08:00.' in t and 'Будильник по-прежнему в 07:30.' in t, t); await page.click('#sheet [data-act=dl-town]'); await tick(page); await russian(page, '#sheet h2, #sheet .sub, #sheet .sh-f', who + 'town'); ok(who + 'towns are in Russian', 'Лондон' in await page.inner_text('.towns')); await layout(page, who + 'towns, Russian'); await page.evaluate('closeSheet()')
    await page.evaluate("lifeGo('sleep'); document.querySelector('#toast').hidden = true"); await tick(page); await russian(page, '.harc', who + 'Sleep'); await layout(page, who + 'Sleep, Russian'); await shot(page, 'dial_ru_sleep_' + who[0])
    page2 = await open_app(b, size, seed(), NIGHT, ru=True); await russian(page2, '.harc', who + 'Home at night'); await layout(page2, who + 'Home at night, Russian'); await shot(page2, 'dial_ru_nhome_' + who[0]); await page2.evaluate('bedsideOpen()'); await tick(page2); await russian(page2, '#night', who + 'bedside clock'); await layout(page2, who + 'bedside clock, Russian'); await shot(page2, 'dial_ru_night_' + who[0])
    await page.context.close(); await page2.context.close()
async def odd(b):
    page = await open_app(b, (360, 740), seed(), DAY); await layout(page, 'small phone, Home'); await page.evaluate("lifeGo('sleep')"); await tick(page); await layout(page, 'small phone, Sleep'); await page.evaluate('bedsideOpen()'); await tick(page); await layout(page, 'small phone, bedside clock'); await page.context.close()
    page = await open_app(b, (844, 390), seed(), NIGHT); await page.evaluate('bedsideOpen()'); await tick(page); await layout(page, 'phone on its side, bedside clock'); await shot(page, 'dial_side'); r = await page.evaluate("(() => { const n = document.querySelector('#night'); return n.scrollHeight - n.clientHeight; })()"); ok('it fits on its side', r <= 0, r); await page.context.close()
    page = await open_app(b, PHONE, seed(), DAY, still=True); await page.wait_for_timeout(200); ok('reduced motion: nothing moves', await page.evaluate("!document.querySelector('.drawin') && !document.getAnimations().filter(a => a.playState === 'running').length")); await page.context.close()
    page = await open_app(b, PHONE, seed(town='Leeds'), DAY, tz='Europe/Moscow'); await page.evaluate("openSheet('energy')"); await tick(page); key = await page.inner_text('#sheet .dl-key'); ok('in another time zone the town goes with it', 'Moscow' in key and '08:58–15:59' in key, key); await page.context.close()
    page = await open_app(b, PHONE, seed(), DAY, tz='Africa/Lagos'); await page.click('.harc'); await tick(page); key = await page.inner_text('#sheet .dl-key'); ok('a place without towns: no made-up daylight', await page.locator(':is(.dl-day,.wf-d)').count() == 0 and 'London' not in key, key); await page.context.close()
    late = seed(wake='15:00', need=450); late[U + '/sleep']['alarms'] = {}; late[U + '/sleep']['nights'] = {}
    page = await open_app(b, PHONE, late, datetime.datetime(2026, 12, 23, 9, 0)); c = await page.inner_text('.harc .dl-c'); ok('night shifts: asleep at 09:00, up at 15:00', 'Get up in' in c and '6h' in c, c); ok('no broken shapes', not await page.evaluate("/NaN|undefined|null/.test(document.querySelector('.harc').innerHTML)")); await shot(page, 'dial_shift'); await page.context.close()
    nap = seed(); nap[U + '/sleep']['nights']['2026-12-23'] = {'bed': ms(2026, 12, 23, 12, 0), 'wake': ms(2026, 12, 23, 20, 0)}
    page = await open_app(b, PHONE, nap, datetime.datetime(2026, 12, 23, 20, 30)); n = await page.evaluate("(() => { const e = document.querySelector('.harc .dl-energy'), n = e.getTotalLength(), a = e.getPointAtLength(0), b = e.getPointAtLength(n); return Math.hypot(a.x - b.x, a.y - b.y); })()"); ok('up at 20:00: the forecast stops before it meets itself', n > 15, n); await shot(page, 'dial_late'); await page.context.close()
    page = await open_app(b, PHONE, {}, DAY); ok('a brand new Dingus draws it too', await page.locator('.harc .dl-sleep').count() == 1 and not await page.evaluate("/NaN|undefined/.test(document.querySelector('.harc').innerHTML)")); await page.context.close()
PARTS = {'suns': lambda b: [suns(b)], 'day': lambda b: [day(b, PHONE, 'phone: '), day(b, LAPTOP, 'laptop: '), day(b, PHONE, 'the look before, phone: ', 'today'), day(b, LAPTOP, 'the look before, laptop: ', 'today')], 'night': lambda b: [night(b, PHONE, 'phone: '), night(b, LAPTOP, 'laptop: ')], 'ru': lambda b: [russian_(b, PHONE, 'phone: '), russian_(b, LAPTOP, 'laptop: ')], 'odd': lambda b: [odd(b)]}
async def main():
    want = sys.argv[1:] or list(PARTS)
    async with async_playwright() as p:
        b = await p.chromium.launch(); await asyncio.gather(*[x for w in want for x in PARTS[w](b)]); await b.close()
asyncio.run(main()); finish()
