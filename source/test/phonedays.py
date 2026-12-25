"""Phone time: which apps took the time on days that are over. The phone names today's apps by itself; for the days before, Dingus asks
it (focusApps) while Honest focus is on, and keeps the answer. Usage: python3 test/phonedays.py [shots]"""
import asyncio, datetime, json, sys
from kit import *
open_app = peek('phonedays'); NOW = datetime.datetime(2026, 12, 25, 0, 7); SHOTS = 'shots' in sys.argv
MONTH = U + '/phone/months/2026-12'
MINS = [440, 322, 365, 382, 400, 344, 7]  # 19 to 25 December
APPS = [['com.instagram.android', 'Instagram', 96], ['com.zhiliaoapp.musically', 'TikTok', 81], ['com.google.android.youtube', 'YouTube', 64], ['com.whatsapp', 'WhatsApp', 38], ['com.reddit.frontpage', 'Reddit', 22], ['com.android.chrome', 'Chrome', 17], ['com.spotify.music', 'Spotify', 9], ['com.sec.android.app.clockpackage', 'Clock', 0.4]]
PIC = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
def phone(on=True, mins=MINS, start='2026-12-19', apps=APPS, forgot=(), build=27):  # a phone app that has Android's records
    d0 = datetime.date.fromisoformat(start); days = [{'d': str(d0 + datetime.timedelta(days=i)), 'ms': m * 60000, 'pickups': 60 + i} for i, m in enumerate(mins)]
    names = ['permissions', 'setAlarms', 'restAlert', 'phoneTime', 'openSettings'] + (['extras', 'setExtra', 'focusApps'] if build > 25 else [])
    return """window.__on = %s; window.__days = %s; window.__apps = %s; window.__forgot = %s; Capacitor.PluginHeaders = [{ name: 'VasekAlarm', methods: %s }];
{ const old = Capacitor.nativePromise; Capacitor.nativePromise = (p, m, o) => { const r = old(p, m, o), c = x => Promise.resolve(JSON.parse(JSON.stringify(x))), X = () => ({ focus: { on: __on, allowed: true }, scroll: { on: false }, spotify: { on: false } });
  if (m === 'phoneTime') return c({ allowed: true, at: Date.now(), days: __days, today: { ms: __days[6].ms, pickups: 3, first: 0, longest: 0, hours: Array(24).fill(0), apps: [{ pkg: 'com.instagram.android', n: 'Instagram', ms: 5 * 60000, icon: '%s' }] } });
  if (m === 'extras') return c(X());
  if (m === 'setExtra') { __on = o.on; return c(X()); }
  if (m === 'focusApps') { if (!__on) return Promise.reject(new Error('Honest focus is off')); if (o.to - o.from > 24 * 36e5) return Promise.reject(new Error('Not one focus session'));
    const d = new Date(o.from), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), f = __forgot.includes(k);
    return c({ allowed: true, apps: f ? [] : __apps.map(a => ({ pkg: a[0], n: a[1], ms: a[2] * 30000 })) }); }
  return r; }; }""" % (json.dumps(on), json.dumps(days), json.dumps(apps), json.dumps(list(forgot)), json.dumps([{'name': n} for n in names]), PIC)
def seed(**d): return {U + '/planner': planner(), **({MONTH: {'d': {k.replace('d', '2026-12-'): v for k, v in d.items()}}} if d else {})}
async def show(a, d=None):
    await a.evaluate("lifeGo('phone')"); await tick(a, 700)
    if d: await a.evaluate(f"(S.phDay = '{d}', render())"); await tick(a, 500)
async def rows(a): return await a.evaluate("[...document.querySelectorAll('.ptapps .ptapp')].map(e => e.querySelector('b').innerText + ' ' + e.querySelector('.num').innerText)")
async def card(a): return await a.evaluate("(document.querySelector('.ptapps') || { innerText: '' }).innerText")
async def saved(a, d, m=MONTH): return ((await data(a)).get(m) or {}).get('d', {}).get(d) or {}
LIST = ['Instagram 1h 36m', 'TikTok 1h 21m', 'YouTube 1h 4m', 'WhatsApp 38 min', 'Reddit 22 min', 'Chrome 17 min', 'Spotify 9 min']
async def on(b):
    print('With Honest focus on')
    a = await open_app(b, PHONE, seed(), NOW, native=True, extra=phone()); await show(a, '2026-12-24')
    ok('yesterday’s apps are listed', await rows(a) == LIST, await rows(a)); ok('under a minute is left out', 'Clock' not in await card(a))
    ok('it says Dingus isn’t counted', 'Time in Dingus itself' in await card(a), await card(a))
    ok('an app you also used today keeps its picture', await a.locator('.ptapps img').count() == 1)
    got = [(await saved(a, f'2026-12-{d}')).get('af') for d in range(19, 26)]; ok('all six days before are saved, today isn’t closed', got == [1] * 6 + [None], got)
    x = await saved(a, '2026-12-24'); ok('saved in a way the database takes: no list inside a list', (x.get('a') or [0])[0] == {'n': 'Instagram', 'm': 96}, x.get('a')); t = await saved(a, '2026-12-25'); ok('today’s apps too', t.get('a') == [{'n': 'Instagram', 'm': 5}], t); ok('the day keeps its total and pickups', x.get('m') == 344 and x.get('p') == 65, x)
    n = len(await calls(a, 'focusApps')); await a.evaluate("phoneSync(true)"); await tick(a, 800); ok('each day is asked for once', n == 12 and len(await calls(a, 'focusApps')) == n, n)
    await a.click('[data-act=pt-day][aria-label="Day before"]'); await tick(a, 400); ok('the arrow shows the day before', 'Most used' in await card(a) and len(await rows(a)) == 7)
    await layout(a, 'past day, phone'); await small(a, '.ptapps .btn', 'button'); await a.context.close()
async def off(b):
    print('With Honest focus off')
    a = await open_app(b, PHONE, seed(), NOW, native=True, extra=phone(on=False)); await show(a, '2026-12-24')
    ok('the phone isn’t asked', not await calls(a, 'focusApps')); ok('a button offers it and says what it switches on', 'Honest focus' in await card(a) and await a.locator('[data-act=pt-past]').count() == 1, await card(a))
    await layout(a, 'the offer, phone'); await small(a, '.ptapps .btn', 'the offer')
    if SHOTS: await shot(a, 'phonedays_offer')
    await a.click('[data-act=pt-past]'); await tick(a, 900); ok('one tap brings the apps', await rows(a) == LIST, await card(a))
    ok('and it switched on only that', await calls(a, 'setExtra') == [{'what': 'focus', 'on': True}]); await a.context.close()
    a = await open_app(b, PHONE, seed(), NOW, native=True, extra=phone(build=25)); await show(a, '2026-12-24')
    ok('phone build 25: says it needs the newest app, and is never asked', 'newest phone app' in await card(a) and not await calls(a, 'focusApps'), await card(a)); await a.context.close()
async def partly(b):
    print('Days Dingus was open for a while')
    early = {'m': 200, 'p': 30, 'f': '08:01', 'b': 60, 'h': [5] * 24, 'a': [['Instagram', 50], ['Dingus', 12], ['TikTok', 20]], 'at': ms(2026, 12, 24, 15, 4)}
    a = await open_app(b, PHONE, seed(d24=early), NOW, native=True, extra=phone(on=False)); await show(a, '2026-12-24')
    ok('an unfinished list says when it stops', 'Counted until 15:04' in await card(a) and len(await rows(a)) == 3, await card(a)); await a.click('[data-act=pt-past]'); await tick(a, 900)
    ok('then the whole day is there, with Dingus’s own time kept', 'Dingus 12 min' in await rows(a) and 'Instagram 1h 36m' in await rows(a) and 'Counted until' not in await card(a), await rows(a))
    x = await saved(a, '2026-12-24'); ok('the first pickup and the hours are kept', x.get('f') == '08:01' and len(x.get('h') or []) == 24, x); await a.context.close()
    a = await open_app(b, PHONE, seed(d24=early), NOW, native=True, extra=phone(forgot=['2026-12-24', '2026-12-23'])); await show(a, '2026-12-24')
    ok('if Android has forgotten the day, the saved list stays', len(await rows(a)) == 3 and not (await saved(a, '2026-12-24')).get('af'), await rows(a))
    await show(a, '2026-12-23'); ok('and a day with nothing says so', 'no longer has' in await card(a), await card(a)); await a.context.close()
async def clocks(b):
    print('The day the clocks go back (25 hours)')
    a = await open_app(b, PHONE, seed(), datetime.datetime(2026, 10, 27, 9, 0), native=True, extra=phone(start='2026-10-21')); await show(a, '2026-10-25')
    c = [x for x in await calls(a, 'focusApps') if ms(2026, 10, 25) - 36e5 <= x['from'] < ms(2026, 10, 26)]
    d = await a.evaluate("[atMin('2026-10-25', 0), atMin('2026-10-26', 0)]"); mine = sorted([x['from'], x['to']] for x in c if d[0] <= x['from'] < d[1])
    ok('the whole day is asked for, with no gap', mine[0][0] == d[0] and mine[-1][1] == d[1] and all(p[1] == q[0] for p, q in zip(mine, mine[1:])) and d[1] - d[0] == 25 * 36e5, mine)
    ok('and it’s saved', (await saved(a, '2026-10-25', U + '/phone/months/2026-10')).get('af') == 1); await a.context.close()
async def laptop(b):
    print('On the laptop, and in Russian')
    full = {'m': 344, 'p': 68, 'a': [['Instagram', 96], ['<img src=x onerror=alert(1)>', 81], ['Benachrichtigungseinstellungen und Sicherheitsüberpruefung', 64], ['Dingus', 9]], 'af': 1}
    for ru in (False, True):
        a = await open_app(b, LAPTOP, seed(d24=full, d23={'m': 400, 'p': 70}, d10={'m': 100, 'p': 9}), NOW, ru=ru); w = 'laptop' + (', Russian' if ru else '')
        await show(a, '2026-12-24'); ok(w + ': the saved apps show', len(await rows(a)) == 4); ok(w + ': a name stays text', not await a.locator('.ptapps img').count()); await layout(a, 'past day, ' + w)
        if ru: await russian(a, '.ptapps', 'past day')
        await show(a, '2026-12-23'); t = await card(a); ok(w + ': says how to get a missing day', ('на телефоне' if ru else 'on your phone') in t, t)
        if ru: await russian(a, '.ptapps', 'missing day')
        await show(a, '2026-12-10'); t = await card(a); ok(w + ': an old day is honest about it', ('около недели' if ru else 'about a week') in t, t); await a.context.close()
    for size, n in ((PHONE, 'phone'), ((320, 640), 'small phone')):
        a = await open_app(b, size, seed(), NOW, native=True, ru=True, extra=phone(on=False)); await show(a, '2026-12-24'); await russian(a, '.ptapps', 'the offer, ' + n); await layout(a, 'the offer in Russian, ' + n)
        await a.click('[data-act=pt-past]'); await tick(a, 900); await russian(a, '.ptapps', 'the list, ' + n); await layout(a, 'the list in Russian, ' + n); await a.context.close()
async def old(b):
    print('A backup with the old list shape')
    a = await open_app(b, LAPTOP, seed(), NOW); f = {'docs': {'phone/months/2026-12': {'d': {'2026-12-24': {'m': 344, 'p': 68, 'a': [['Instagram', 96], ['TikTok', 81]], 'af': 1}}}}}
    await a.evaluate("f => bkRestore(f)", f); await tick(a, 25000); x = await saved(a, '2026-12-24'); ok('it still goes in', x.get('a') == [{'n': 'Instagram', 'm': 96}, {'n': 'TikTok', 'm': 81}], x)
    await show(a, '2026-12-24'); ok('and shows', await rows(a) == ['Instagram 1h 36m', 'TikTok 1h 21m'], await rows(a)); await a.context.close()
async def shots(b):
    for size, n, ru in ((PHONE, 'phone', False), (PHONE, 'phone_ru', True)):
        a = await open_app(b, size, seed(), NOW, native=True, ru=ru, scale=2, extra=phone()); await show(a, '2026-12-24'); await settle(a); await a.screenshot(path=str(OUT / f'phonedays_{n}.png'), full_page=True); await a.context.close()
    a = await open_app(b, PHONE, seed(), NOW, native=True, scale=2, extra=phone(on=False)); await show(a, '2026-12-24'); await settle(a); await a.screenshot(path=str(OUT / 'phonedays_offer.png'), full_page=True); await a.context.close()
    a = await open_app(b, LAPTOP, seed(d24={'m': 344, 'p': 68, 'a': [[n, m] for _, n, m in APPS[:7]], 'af': 1}, **{f'd{i}': {'m': MINS[i - 19], 'p': 60} for i in range(19, 24)}), NOW, scale=2); await show(a, '2026-12-24'); await settle(a); await a.screenshot(path=str(OUT / 'phonedays_laptop.png'), full_page=True); await a.context.close()
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        for f in (on, off, partly, clocks, laptop, old): await f(b)
        if SHOTS: await shots(b)
        await b.close()
    finish()
if __name__ == '__main__': asyncio.run(main())
