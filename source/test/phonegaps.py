"""What the phone build after 26 adds: steps sent while Dingus is closed, weather where you are, and choosing the icon's
shortcuts. A stand-in plays the phone; nothing here uses the internet. Usage: python3 test/phonegaps.py"""
import asyncio, datetime, json
from kit import *
NOW = datetime.datetime(2026, 12, 24, 17, 0)
P = U + '/planner'
HOST = "window.VASEK_HOST = { email: 'someone@example.com', syncText: 'Saved.', signin: () => ({ uid: 'u123', refresh: 'secret-token', key: 'k', project: 'p' }), signOut: () => { window.__out = (window.__pc || []).filter(c => c[0] === 'setClosed').length; } };"
FULL = {'steps': {'available': True, 'background': True, 'on': False, 'closed': False, 'sentAt': 0}, 'place': {'state': 'ok', 'lat': 53.48, 'lon': -2.24}, 'sc': {'picks': ['add', 'inbox', 'weather', 'alarm'], 'all': ['add', 'inbox', 'weather', 'spend', 'focus', 'alarm'], 'most': 4, 'ru': False}}
def phone(**k):
    x = json.loads(json.dumps(FULL))
    for a, v in k.items(): x[a].update(v)
    return HOST + 'window.__ph = ' + json.dumps(x) + """; window.__pc = []; (() => { const C = window.Capacitor, was = C.nativePromise.bind(C), H = (name, m) => ({ name, methods: m.split(' ').map(name => ({ name })) });
  C.PluginHeaders = [H('VasekAlarm', 'permissions setAlarms setReminders extras setExtra getShortcuts setShortcuts'), H('DingusSteps', 'status turnOn turnOff setClosed getSteps'), H('DingusPlace', 'here')];
  C.nativePromise = async (p, m, o) => { const X = window.__ph, c = x => JSON.parse(JSON.stringify(x));
    if (p === 'DingusSteps') { window.__pc.push([m, c(o || {})]); if (m === 'turnOn') X.steps.on = !X.no; if (m === 'turnOff') Object.assign(X.steps, { on: false, closed: false, sentAt: 0 }); if (m === 'setClosed') X.steps.closed = !!o.on && !X.no; return Object.assign(c(X.steps), m === 'getSteps' ? { days: [] } : {}); }
    if (p === 'DingusPlace') { window.__pc.push([m, c(o || {})]); await new Promise(r => setTimeout(r, 50)); return c(X.place); }
    if (m === 'getShortcuts') return c(X.sc); if (m === 'setShortcuts') { window.__pc.push([m, c(o)]); if (o.picks) X.sc.picks = X.sc.all.filter(k => o.picks.includes(k)); X.sc.ru = o.ru; return c(X.sc); }
    if (m === 'extras') return { focus: { on: false, allowed: true }, scroll: { on: false }, spotify: { on: false, installed: true } }; return was(p, m, o); }; })();"""
async def start(b, size=PHONE, ru=False, seed=None, **k):
    a = await open_app(b, size, {P: seed or planner(sleep={'town': 'Reading', 'wake': '07:30', 'need': 480})}, NOW, native=True, ru=ru, extra=phone(**k)); await tick(a, 900); return a
async def settings(a):
    await a.evaluate("openSheet('settings')"); await tick(a, 700); await a.evaluate("document.querySelector('#stp-on, #wx-loc, .ppx').closest('.fld').scrollIntoView({block: 'start'})"); await a.wait_for_timeout(120)
async def said(a, m): return [c[1] for c in await a.evaluate("window.__pc") if c[0] == m]
flip = lambda a, k: a.click(f'label.tog:has(#{k})')
wx_calls = lambda a: a.evaluate("window.__wxCalls || []")

async def steps(b):
    print('Steps'); a = await start(b); await settings(a)
    ok('off to begin with, and in Settings', await a.is_checked('#stp-on') is False and not await a.query_selector('#stp-cl')); ok('nothing was switched on by itself', not await said(a, 'turnOn') and not await said(a, 'setClosed'))
    await flip(a, 'stp-on'); await tick(a); ok('counting on: the second switch shows, still off', await a.is_checked('#stp-on') and await a.is_checked('#stp-cl') is False)
    t = await a.inner_text('.ppx'); ok('it says what it keeps', 'keeps your Dingus sign-in on this phone, encrypted' in t, t); await layout(a, 'steps switches'); await shot(a, 'gap_steps')
    await flip(a, 'stp-cl'); await tick(a); c = await said(a, 'setClosed'); ok('switching it on hands over the sign-in', c == [{'on': True, 'uid': 'u123', 'refresh': 'secret-token', 'key': 'k', 'project': 'p'}], c)
    ok('and says nothing has gone yet', 'Nothing sent yet' in await a.inner_text('.ppx')); ok('the sign-in isn’t written anywhere by the page', 'secret-token' not in json.dumps(await data(a)) + await a.evaluate("JSON.stringify(localStorage)"))
    await a.evaluate("__ph.steps.sentAt = Date.now() - 3600000"); await a.evaluate("stepsPull()"); await tick(a); ok('then when it last went', 'Last sent while closed: 16:0' in await a.inner_text('.ppx'), await a.inner_text('.ppx'))
    c = (await said(a, 'setClosed'))[-1]; ok('coming back refreshes the sign-in without asking for anything', c.get('quiet') is True and c['refresh'] == 'secret-token', c)
    await a.evaluate("openSheet('steps')"); await tick(a); ok('the same switches on the Steps page', await a.is_checked('#stp-cl')); await layout(a, 'steps page')
    n = len(await said(a, 'setClosed')); await a.evaluate("(openSheet('settings'), document.querySelector('[data-act=signout]').click())"); await tick(a); ok('signing out throws the sign-in away first', (await said(a, 'setClosed'))[-1] == {'on': False} and await a.evaluate("window.__out") == n + 1, await said(a, 'setClosed'))
    a = await start(b, steps={'on': True, 'closed': True}); await settings(a); await flip(a, 'stp-cl'); await tick(a); ok('off again', (await said(a, 'setClosed'))[-1] == {'on': False} and not await a.is_checked('#stp-cl'))
    await a.evaluate("__ph.no = true"); await flip(a, 'stp-cl'); await tick(a); ok('no permission: it stays off and says why', not await a.is_checked('#stp-cl') and 'background' in await a.inner_text('#toast'), await a.inner_text('#toast'))
    a = await start(b, steps={'on': True, 'background': False}); await settings(a); ok('a phone that can’t read in the background isn’t offered it', not await a.query_selector('#stp-cl'))
    a = await start(b, steps={'available': False}); await settings(a); ok('a phone without Health Connect can’t switch it on', await a.is_disabled('#stp-on') and 'Health Connect' in await a.inner_text('.ppx'))

async def place(b):
    print('Weather where you are'); a = await start(b); await settings(a); ok('off to begin with', await a.is_checked('#wx-loc') is False); ok('and the phone was never asked', not await said(a, 'here'))
    await a.evaluate("closeSheet()"); await tick(a, 900); ok('the Day Dial’s town', 'Reading' in await a.inner_text('.wxc')); await settings(a); await flip(a, 'wx-loc'); await tick(a, 900)
    ok('Android may ask only now', await said(a, 'here') == [{'ask': True}], await said(a, 'here')); ok('it’s on', await a.is_checked('#wx-loc')); await layout(a, 'weather switch')
    await a.evaluate("closeSheet()"); await tick(a, 900); u = (await wx_calls(a))[-1]; ok('the forecast is for there, rounded', 'latitude=53.48&longitude=-2.24&' in u, u); ok('and Home says so', 'Where I am' in await a.inner_text('.wxc'), await a.inner_text('.wxc')); ok('the place isn’t synced', '53.48' not in json.dumps(await data(a)))
    await a.clock.fast_forward(30 * 60000); await a.evaluate("render()"); await tick(a, 900); ok('30 minutes later: not asked again', len(await said(a, 'here')) == 1)
    await a.evaluate("__ph.place = { state: 'ok', lat: 51.45, lon: -0.97 }"); await a.clock.fast_forward(16 * 60000); await a.evaluate("render()"); await tick(a, 900); c = await said(a, 'here'); ok('after 45: once more, without any question', len(c) == 2 and c[1] == {'ask': False}, c); await tick(a, 900); ok('and the weather moves with you', 'latitude=51.45' in (await wx_calls(a))[-1])
    for state in ('off', 'none', 'denied'):
        await a.evaluate("s => { __ph.place = { state: s }; }", state); await a.clock.fast_forward(46 * 60000); await a.evaluate("render()"); await tick(a, 900); await a.evaluate("render()"); await tick(a, 900)
        t = await a.inner_text('.wxc'); ok(f'can’t find you ({state}): back to the Day Dial’s town', 'Reading' in t and 'Where I am' not in t, t); await a.evaluate("openSheet('wx')"); await tick(a); t = await a.inner_text('#sheet'); ok('and the page says so', 'this is for Reading' in t, t); await layout(a, 'weather, not found: ' + state); await a.evaluate("closeSheet()")
        n = len(await said(a, 'here')); await a.evaluate("render()"); await tick(a, 900); ok('it doesn’t keep trying', len(await said(a, 'here')) == n)
        await a.evaluate("__ph.place = { state: 'ok', lat: 53.48, lon: -2.24 }"); await a.clock.fast_forward(11 * 60000); await a.evaluate("render()"); await tick(a, 900); await a.evaluate("render()"); await tick(a, 500); ok('and finds you again later', 'Where I am' in await a.inner_text('.wxc'))
    ok('no question was ever asked without a tap', [x['ask'] for x in await said(a, 'here')].count(True) == 1)
    await settings(a); await flip(a, 'wx-loc'); await tick(a); ok('off: the place is forgotten', '53.48' not in await a.evaluate("JSON.stringify(JSON.parse(localStorage.getItem('vasek.wx')).here || '')") and not await a.is_checked('#wx-loc')); await a.evaluate("closeSheet()"); await tick(a, 900); ok('and it’s your town again', 'Reading' in await a.inner_text('.wxc'))
    a = await start(b, place={'state': 'denied'}); await settings(a); await flip(a, 'wx-loc'); await tick(a, 900); ok('“Don’t allow”: it stays off', not await a.is_checked('#wx-loc') and 'wasn’t allowed' in await a.inner_text('#toast'), await a.inner_text('#toast')); t = await a.inner_text('.ppx'); ok('and how to allow it later', 'Permissions' in t and 'Location' in t, t); await layout(a, 'location not allowed'); await shot(a, 'gap_denied')
    a = await start(b, place={'state': 'off'}); await a.evaluate("openSheet('wx')"); await tick(a); await a.click('[data-act=wx-here]'); await tick(a, 900); ok('Location is off on the phone', 'switched off on this phone' in await a.inner_text('#toast'), await a.inner_text('#toast')); ok('so nothing changes', await a.get_attribute('[data-act=wx-here]', 'aria-pressed') == 'false')

async def icons(b):
    print('The icon’s shortcuts'); a = await start(b); await settings(a); on = lambda: a.evaluate("[...document.querySelectorAll('.pkp [aria-pressed=true]')].map(x => x.dataset.v).join()")
    ok('the four there are now', await on() == 'add,inbox,weather,alarm', await on()); ok('nothing is sent until you change one', not await said(a, 'setShortcuts')); await a.evaluate("document.querySelector('.pkp').scrollIntoView({block: 'center'})"); await layout(a, 'icon shortcuts'); await small(a, '.pkp button', 'icon shortcuts'); await shot(a, 'gap_icons')
    await a.click('.pkp [data-v=focus]'); await tick(a); ok('a fifth isn’t taken, and it says what to do', await on() == 'add,inbox,weather,alarm' and 'four' in await a.inner_text('#toast') and not await said(a, 'setShortcuts'), await a.inner_text('#toast'))
    await a.click('.pkp [data-v=alarm]'); await tick(a); await a.click('.pkp [data-v=focus]'); await tick(a); ok('take one off, add another', await on() == 'add,inbox,weather,focus' and (await said(a, 'setShortcuts'))[-1] == {'picks': ['add', 'inbox', 'weather', 'focus'], 'ru': False}, await said(a, 'setShortcuts'))
    t = await a.inner_text('.pkp'); ok('the note about old icons', 'grey' in t and 'drag' in t, t)
    for u, want in (('add', None), ('inbox', '#dr-in'), ('weather', '.wxpls'), ('spend', '#m-amt'), ('focus', '[data-act=fo-start]'), ('newalarm', '#shTitle')):
        await a.evaluate("closeSheet()"); await a.evaluate("u => handleUrl('vasek://' + u)", u); await tick(a, 900); ok('it opens: ' + u, await a.is_visible(want) if want else await a.get_attribute('.tabs [data-act=plus]', 'aria-expanded') == 'true')
        if u == 'add': await a.click('.tabs [data-act=plus]'); await tick(a)
    r = await start(b, ru=True); await tick(r, 600); ok('names follow Dingus’s language', await said(r, 'setShortcuts') == [{'ru': True}], await said(r, 'setShortcuts'))

async def guards(b):
    print('Where none of this shows'); a = await open_app(b, LAPTOP, {P: planner()}, NOW); await a.evaluate("openSheet('settings')"); await tick(a); ok('the laptop', not await a.query_selector('#stp-on, #wx-loc, .pkp'))
    old = "Capacitor.PluginHeaders = [{name: 'VasekAlarm', methods: ['permissions', 'setAlarms', 'extras', 'setExtra'].map(name => ({name}))}]; { const w = Capacitor.nativePromise; Capacitor.nativePromise = (p, m, o) => m === 'extras' ? Promise.resolve({ focus: { on: false, allowed: true }, scroll: { on: false }, spotify: { on: false, installed: true } }) : w(p, m, o); }"
    a = await open_app(b, PHONE, {P: planner()}, NOW, native=True, extra=old); await a.evaluate("openSheet('settings')"); await tick(a, 700); ok('phone build 26', await a.query_selector('.ppx') and not await a.query_selector('#stp-on, #wx-loc, .pkp')); await a.evaluate("openSheet('wx')"); await tick(a); ok('nor “Where I am” there', not await a.query_selector('[data-act=wx-here]'))

async def looks(b, size, nm):
    print('How it looks, ' + nm)
    for ru in (False, True):
        k = nm + (', Russian' if ru else ''); f = nm.replace(' ', '_') + ('_ru' if ru else ''); a = await start(b, size, ru, steps={'on': True, 'closed': True, 'sentAt': ms(2026, 12, 24, 16, 5)}, place={'state': 'denied'}); await settings(a); await flip(a, 'wx-loc'); await tick(a, 900); await a.evaluate("document.querySelector('#toast').hidden = true")
        await a.evaluate("document.querySelector('#stp-on').closest('label').scrollIntoView({block: 'start'})"); await layout(a, 'switches, ' + k); await shot(a, 'gap_1_' + f); await a.evaluate("document.querySelector('.pkp').scrollIntoView({block: 'center'})"); await layout(a, 'icon shortcuts, ' + k); await shot(a, 'gap_2_' + f)
        if ru: await russian(a, '.ppx, .pkp', k)
        await a.evaluate("(__ph.place = { state: 'ok', lat: 53.48, lon: -2.24 }, openSheet('wx'))"); await tick(a); await a.click('[data-act=wx-here]'); await tick(a, 900); await a.evaluate("document.querySelector('.wxpls').scrollIntoView({block: 'start'})"); await layout(a, 'places, ' + k); await shot(a, 'gap_3_' + f)
        if ru: await russian(a, '.wxpls', 'places, ' + k)
async def main():
    global open_app; open_app = peek('phonegaps')
    async with async_playwright() as p:
        b = await p.chromium.launch(); await asyncio.gather(steps(b), place(b), icons(b), guards(b)); await asyncio.gather(looks(b, PHONE, 'phone'), looks(b, (320, 640), 'small phone'), looks(b, LAPTOP, 'laptop')); await b.close()
    finish()
asyncio.run(main())
