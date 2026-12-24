"""The extras on the phone (honest focus, the short-video counter, what's playing in Spotify): off until switched on, hidden
where they can't work, the steps to switch them on, and what they show. Usage: python3 test/phoneplus.py"""
import asyncio, datetime, json
from kit import *
NOW = datetime.datetime(2026, 12, 23, 10, 0)
OFF = {'focus': {'on': False, 'allowed': True}, 'scroll': {'on': False, 'allowed': False}, 'spotify': {'on': False, 'installed': True}}
def st(**k):
    s = json.loads(json.dumps(OFF))
    for a, v in k.items(): s[a].update(v)
    return s
TODAY = {'tiktok': 212, 'reels': 0, 'shorts': 9, 'seen': {'tiktok': True, 'reels': True, 'shorts': True}}
SONG = {'track': 'Don’t Stop Me Now', 'artist': 'Queen', 'album': 'Jazz', 'playing': True, 'length': 209000, 'position': 60000, 'sent': 1}
APPS = [{'pkg': 'com.instagram.android', 'n': 'Instagram', 'ms': 372000}, {'pkg': 'com.whatsapp', 'n': 'WhatsApp', 'ms': 95000}, {'pkg': 'x', 'n': 'Clock', 'ms': 12000}]
def phone(s, apps=APPS, fail=False):  # a phone app that has the extras
    return """window.__x = %s; window.__apps = %s; window.__fail = %s; { const old = Capacitor.nativePromise; Capacitor.nativePromise = (p, m, o) => { const r = old(p, m, o), c = x => Promise.resolve(JSON.parse(JSON.stringify(x)));
  if (m === 'extras') return c(__x);
  if (m === 'setExtra') { if (__fail) return Promise.reject(new Error('no')); __x[o.what].on = o.on; if (o.what === 'scroll' && o.on) __x.scroll.today = { tiktok: 0, reels: 0, shorts: 0, seen: {} }; return c(__x); }
  if (m === 'focusApps') return c({ allowed: true, apps: __apps }); return r; }; }""" % (json.dumps(s), json.dumps(apps), json.dumps(fail))
def seed(): return {U + '/planner': planner()}
async def settings(a):
    await a.evaluate("openSheet('settings')"); await tick(a, 600)
    if await a.query_selector('.ppx'): await a.evaluate("document.querySelector('.ppx').scrollIntoView({block: 'start'})"); await a.wait_for_timeout(120)
text = lambda a: a.inner_text('.ppx')
async def later(a, ms_): await a.clock.fast_forward(ms_); await tick(a, 1200)  # a long wait, without playing every frame of it
flip = lambda a, k: a.click(f'label.tog:has(#pp-{k})')
async def switches(b):
    print('Where they show')
    lap = await open_app(b, LAPTOP, seed(), NOW); await settings(lap); ok('not on the laptop', not await lap.query_selector('.ppx'))
    old = await open_app(b, PHONE, seed(), NOW, native=True, extra="Capacitor.PluginHeaders = [{name: 'VasekAlarm', methods: [{name: 'permissions'}, {name: 'setAlarms'}, {name: 'restAlert'}]}];")
    await settings(old); ok('not with phone build 25', not await old.query_selector('.ppx')); ok('which is never asked', not await calls(old, 'extras') and not await calls(old, 'focusApps'))

    print('Switching them on')
    a = await open_app(b, PHONE, seed(), NOW, native=True, extra=phone(OFF)); await settings(a)
    ok('three switches, all off', await a.evaluate("[...document.querySelectorAll('.ppx input')].map(x => x.id + x.checked).join()") == 'pp-focusfalse,pp-scrollfalse,pp-spotifyfalse')
    ok('nothing was switched on by itself', not await calls(a, 'setExtra')); ok('no steps while they are off', not await a.query_selector('.ppx .ptsteps')); await shot(a, 'pp_off'); await layout(a, 'extras, all off')
    await flip(a, 'scroll'); await tick(a); ok('the phone is told', (await calls(a, 'setExtra')) == [{'what': 'scroll', 'on': True}])
    t = await text(a); ok('steps for Android’s settings', 'Installed apps' in t and 'Dingus short-video counter' in t, t); ok('and for the restricted setting', 'Allow restricted settings' in t and '⋮' in t, t); ok('what it can’t see', 'can’t read your screen' in t, t)
    await a.evaluate("window.__calls.length = 0"); await a.click('[data-act=pp-open][data-v=access]'); await a.click('.ppx [data-act=pt-info]'); ok('one tap opens each page', [c['what'] for c in await calls(a, 'openSettings')] == ['access', 'app'], await calls(a, 'openSettings'))
    await a.evaluate("document.querySelector('#pp-scroll').closest('label').scrollIntoView({block: 'start'})"); await shot(a, 'pp_scroll_steps'); await layout(a, 'counter steps'); await small(a, '.ppx .btn', 'extras')
    await a.evaluate("__x.scroll.allowed = true"); await tick(a, 5500); t = await text(a); ok('allowed in Android: the steps go by themselves', not await a.query_selector('.ppx .ptsteps') and 'TikTok' in t, t); ok('no signals yet says so', 'Nothing yet today' in t, t)
    await a.evaluate("x => { __x.scroll.today = x; }", TODAY); await tick(a, 5500); t = await text(a); ok('today’s numbers', '212' in t and 'Reels' in t and '9' in t, t); ok('called an estimate', 'estimate' in t, t)
    await a.evaluate("document.querySelector('#pp-scroll').closest('label').scrollIntoView({block: 'start'})"); await shot(a, 'pp_scroll_on'); await layout(a, 'counter on')
    await flip(a, 'scroll'); await tick(a); ok('off again', (await calls(a, 'setExtra'))[-1] == {'what': 'scroll', 'on': False} and '212' not in await text(a)); ok('says the counts are gone', 'deleted' in await a.inner_text('#toast'))
    await flip(a, 'spotify'); await tick(a); t = await text(a); ok('Spotify: which switch to turn on', 'Device Broadcast Status' in t, t)
    await a.click('[data-act=pp-open][data-v=spotify]'); ok('one tap opens Spotify', (await calls(a, 'openSettings'))[-1] == {'what': 'spotify'})
    await a.evaluate("document.querySelector('#pp-spotify').closest('label').scrollIntoView({block: 'start'})"); await shot(a, 'pp_spotify_steps'); await layout(a, 'Spotify steps')
    await a.evaluate("s => { __x.spotify.now = s; }", SONG); await tick(a, 5500); t = await text(a); ok('shows the song', 'Don’t Stop Me Now' in t and 'Queen' in t and 'Playing' in t, t); await shot(a, 'pp_spotify_on')
    await a.evaluate("s => { __x.spotify.now = s; }", dict(SONG, track='<img src=x onerror=alert(1)>', artist=None, playing=False)); await tick(a, 5500); ok('a strange song name is only text', '<img' in await text(a) and not await a.query_selector('.ppx img') and 'Paused' in await text(a))
    await a.evaluate("s => { __x.spotify.now = s; }", dict(SONG, track='Extraordinarilylongsongnamewithoutanyspaces' * 4, artist='A' * 90)); await tick(a, 5500); await layout(a, 'a very long song name')
    await a.evaluate("closeSheet()"); n = len(await calls(a, 'extras')); await tick(a, 20000); ok('the phone is left alone with Settings closed', len(await calls(a, 'extras')) == n)
    f = await open_app(b, PHONE, seed(), NOW, native=True, extra=phone(st(spotify={'installed': False}), fail=True)); await settings(f); await flip(f, 'focus'); await tick(f)
    ok('if the phone refuses, the switch goes back', not await f.is_checked('#pp-focus') and 'Couldn’t' in await f.inner_text('#toast'), await f.inner_text('#toast'))
    s = await open_app(b, PHONE, seed(), NOW, native=True, extra=phone(st(spotify={'installed': False, 'on': True}, focus={'on': True, 'allowed': False}))); await settings(s); t = await text(s); ok('Spotify isn’t installed', 'isn’t on this phone' in t and not await s.query_selector('[data-v=spotify]'), t); ok('honest focus asks for Usage access', await s.is_visible('.ppx [data-act=pt-allow]'))

async def focus(b):
    print('Honest focus')
    g = await open_app(b, PHONE, seed(), NOW, native=True, start='focus', extra=phone(st(focus={'on': True}))); t0 = await g.evaluate("Date.now()")
    await g.click('[data-act=fo-start]'); await later(g, 10 * 60000); await g.click('[data-act=fo-pause]'); await later(g, 4 * 60000); await g.click('[data-act=fo-resume]'); ok('nothing is read during the session', not await calls(g, 'focusApps') and not await g.query_selector('.hfoc'))
    await later(g, 15 * 60000 + 3000); await tick(g); c = await calls(g, 'focusApps')
    ok('asked once, when it ends', len(c) == 1, c); x = c[0]
    ok('from its real start to its real end', abs(x['from'] - t0) < 2500 and abs(x['to'] - x['from'] - 29 * 60000) < 5000, x); ok('with the pause taken out', len(x['pauses']) == 1 and abs(x['pauses'][0]['e'] - x['pauses'][0]['s'] - 4 * 60000) < 5000, x)
    t = await g.inner_text('.hfoc'); ok('which apps, and how long', 'Instagram' in t and '6 min' in t and 'WhatsApp' in t and '2 min' in t, t); ok('seconds are left out', 'Clock' not in t, t)
    await g.evaluate("document.querySelector('.hfoc').scrollIntoView({block: 'center'})"); await shot(g, 'pp_focus'); await layout(g, 'honest focus')
    ok('nothing about it is saved to the account', 'nstagram' not in json.dumps(await data(g)))
    await g.click('[data-act=fo-stop]'); await tick(g); ok('still there after Finish', await g.is_visible('.hfoc')); ok('and not asked again', len(await calls(g, 'focusApps')) == 1)
    await g.evaluate("window.__apps = []"); await g.click('[data-act=fo-start]'); await tick(g); ok('gone when the next one starts', not await g.query_selector('.hfoc'))
    await later(g, 6 * 60000); await g.click('[data-act=fo-pause]'); await later(g, 2 * 60000); await g.click('[data-act=fo-stop]'); await tick(g); c = await calls(g, 'focusApps'); ok('stopped early, while paused: the pause is taken out', len(c) == 2 and len(c[1]['pauses']) == 1 and abs(c[1]['to'] - c[1]['from'] - 8 * 60000) < 5000, c[1:])
    ok('no other apps', 'No other apps' in await g.inner_text('.hfoc'), await g.inner_text('.hfoc'))
    await g.click('[data-act=fo-start]'); await g.clock.run_for(20000); await g.click('[data-act=fo-stop]'); await tick(g); ok('under a minute isn’t looked at', len(await calls(g, 'focusApps')) == 2)
    w = await open_app(b, PHONE, seed(), NOW, native=True, start='focus', extra=phone(st(focus={'on': True}))); await w.click('[data-act=fo-mode][data-v=flow]'); await w.click('[data-act=fo-start]'); await later(w, 12 * 60000); await w.click('[data-act=fo-skip]'); await tick(w); c = await calls(w, 'focusApps'); ok('the stopwatch too', len(c) == 1 and abs(c[0]['to'] - c[0]['from'] - 12 * 60000) < 5000, c)
    # Dingus was closed and opened again in the break, after the break was paused too: still the session's own start and end
    k = await open_app(b, PHONE, seed(), NOW, native=True, start='focus', extra=phone(st(focus={'on': True}))); await k.click('[data-act=fo-start]'); await later(k, 25 * 60000 + 3000); await later(k, 60000)
    await k.click('[data-act=fo-pause]'); await later(k, 3 * 60000); await k.click('[data-act=fo-resume]'); await tick(k); saved = (await data(k))[U + '/focus']; was = (await calls(k, 'focusApps'))[0]; at = datetime.datetime.fromtimestamp((await k.evaluate("Date.now()")) / 1000)
    k2 = await open_app(b, PHONE, dict(seed(), **{U + '/focus': saved}), at, native=True, start='focus', extra=phone(st(focus={'on': True}))); c = await calls(k2, 'focusApps'); ok('after opening Dingus again: the same session, looked at once', c == [was], [c, was]); ok('and shown', await k2.is_visible('.hfoc'))
    o = await open_app(b, PHONE, seed(), NOW, native=True, start='focus', extra=phone(OFF)); await o.click('[data-act=fo-start]'); await later(o, 26 * 60000); await tick(o); ok('switched off: never asked', not await calls(o, 'focusApps') and not await o.query_selector('.hfoc'))

async def in_russian(b, size, nm):
    print('In Russian, on a ' + nm)
    full = st(focus={'on': True, 'allowed': False}, scroll={'on': True}, spotify={'on': True})
    r = await open_app(b, size, seed(), NOW, native=True, ru=True, extra=phone(full)); await settings(r); await russian(r, '.ppx', 'the steps, ' + nm); await layout(r, 'Russian steps ' + nm)
    await r.evaluate("([t, s]) => { __x.focus.allowed = true; __x.scroll.allowed = true; __x.scroll.today = t; __x.spotify.now = s; }", [TODAY, dict(SONG, track='Группа крови', artist='Кино')]); await tick(r, 5500); await russian(r, '.ppx', 'switched on, ' + nm); await layout(r, 'Russian, on, ' + nm); await shot(r, 'pp_ru_' + nm.replace(' ', '_'))
    await r.evaluate("closeSheet(); go('focus')"); await tick(r); await r.click('[data-act=fo-start]'); await later(r, 25 * 60000 + 3000); await tick(r); await russian(r, '.hfoc', 'honest focus, ' + nm); await shot(r, 'pp_ru_focus_' + nm.replace(' ', '_')); await r.evaluate("document.querySelector('.fstats').remove()")  # its two totals already touch at 320 px in Russian, with or without the extras
    await layout(r, 'Russian honest focus ' + nm)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        await asyncio.gather(switches(b), focus(b), in_russian(b, PHONE, 'phone'), in_russian(b, (320, 640), 'small phone'))
        await b.close()
    finish()
asyncio.run(main())
