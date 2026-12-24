"""The draft inbox, sharing into it, the weather card and steps. English and Russian, phone and laptop.
Usage: python3 test/drafts.py [inbox|looks|share|native|weather|days|steps]   (no name runs them all; the parts can run side by side)"""
import asyncio, datetime, sys, urllib.parse
import kit
from kit import *
part = sys.argv[1] if len(sys.argv) > 1 else ''
open_app = peek('drafts' + part); P = U + '/planner'; IN = U + '/inbox/items/'; NOW = datetime.datetime(2026, 12, 24, 16, 20)
def dr(t, d=None, **k): return {'t': t, 'x': '', 'f': '', 'u': '', 's': 'paste', 'd': d, 'st': None, 'du': None, 'k': 'event', 'at': ms(2026, 12, 24, 9), **k}
async def jump(p, mins): await p.clock.fast_forward(mins * 60000); await tick(p)
async def items(p): return {k[len(IN):]: v for k, v in (await data(p)).items() if k.startswith(IN)}
async def tasks(p): return [v for k, v in (await data(p)).items() if k.startswith(P + '/tasks/')]
XSS = '<img src=x onerror="window.__pwn=1"><script>window.__pwn=2</script>'

async def part_inbox(b):
    print('Paste, check, add')
    p = await open_app(b, PHONE, {P: planner()}, NOW); await p.evaluate("openSheet('drafts')"); await tick(p); await shot(p, 'drafts_empty_p'); await layout(p, 'an empty inbox, phone')
    await p.fill('#dr-in', "CS1CO Coursework 2 due 14/01/2027 23:59\nSeminar moved to 03/02/2027 at 11:00"); await p.click('[data-act=dr-read]'); await tick(p); t = await p.inner_text('#sheet')
    ok('two dates found, read the British way', 'Found 2 dates' in t and 'Due Thu 14/01/2027, 23:59' in t and 'Wed 03/02/2027, 11:00' in t, t); ok('nothing is in the calendar yet', await tasks(p) == [], await tasks(p)); ok('both are saved', len(await items(p)) == 2)
    await shot(p, 'drafts_p'); await layout(p, 'two drafts, phone'); await small(p, '#sheet button, #sheet a', 'draft buttons')
    await p.fill('#dr-in', "Seminar moved to 03/02/2027 at 11:00"); await p.click('[data-act=dr-read]'); await tick(p); ok('the same one again isn’t added twice', len(await items(p)) == 2 and 'already have' in await p.inner_text('.drm'), await p.inner_text('.drm'))
    href = await p.get_attribute('.drc:nth-child(2) [data-act=dr-gcal]', 'href'); q = dict(urllib.parse.parse_qsl(urllib.parse.urlparse(href).query)); ok('Google Calendar link is filled in', href.startswith('https://calendar.google.com/calendar/render?') and q['text'] == 'Seminar moved' and q['dates'] == '20270203T110000/20270203T120000' and q['ctz'] == 'Europe/London', q)
    await p.click('.drc:nth-child(2) [data-act=dr-ics]'); await tick(p); f = await p.evaluate("window.__saved"); ok('.ics file', 'DTSTART;TZID=Europe/London:20270203T110000' in f['data'] and 'SUMMARY:Seminar moved' in f['data'], f)
    await p.click('.drc:nth-child(2) [data-act=dr-yes]'); await tick(p); T = await tasks(p); ok('Add puts the event in', len(T) == 1 and T[0]['kind'] == 'event' and T[0]['date'] == '2027-02-03' and T[0]['start'] == '11:00' and T[0]['duration'] == 60, T); ok('and takes it out of the inbox', len(await items(p)) == 1)
    await p.click('#toastUndo'); await tick(p); ok('Undo swaps them back', await tasks(p) == [] and len(await items(p)) == 2)
    await p.click('.drc:nth-child(1) [data-act=dr-yes]'); await tick(p); T = await tasks(p); ok('a deadline becomes a task with a deadline', len(T) == 1 and 'kind' not in T[0] and T[0]['deadline'] == '2027-01-14' and 'Due at 23:59' in T[0]['notes'], T)
    await p.click('.drc [data-act=dr-edit]'); await tick(p); ok('Edit opens the usual form, filled in', await p.input_value('#f-title') == 'Seminar moved'); await shot(p, 'drafts_edit_p'); await p.fill('#f-title', 'Seminar, room 104'); await p.click('[data-act=f-save]'); await tick(p)
    ok('saving it adds it and empties the inbox', sorted(t['title'] for t in await tasks(p)) == ['CS1CO Coursework 2', 'Seminar, room 104'] and await items(p) == {}, [await tasks(p), await items(p)])
    await p.evaluate("openSheet('drafts')"); await p.fill('#dr-in', 'Read chapter four'); await p.click('[data-act=dr-read]'); await tick(p); ok('no date: it says so and asks for a day', 'No date in that' in await p.inner_text('.drm') and 'Pick a day' in await p.inner_text('.drc')); await layout(p, 'a draft with no date, phone')
    await p.click('.sheet [data-act=dr-no]'); await tick(p); ok('Dismiss', await items(p) == {} and len((await data(p))[U + '/inbox']['gone']) >= 1); await p.click('#toastUndo'); await tick(p); ok('and Undo', len(await items(p)) == 1)
    print('Codes and passwords'); await p.fill('#dr-in', 'Your verification code is 482913, valid until 14/01/2027'); await p.click('[data-act=dr-read]'); await tick(p); ok('refused, with a reason', 'didn’t keep it' in await p.inner_text('.drm') and '482913' not in json.dumps(await data(p)), await p.inner_text('.drm'))
    print('Delete all'); await p.click('.sheet [data-act=dr-purge]'); await tick(p); ok('one tap empties it', await items(p) == {}); await p.click('#toastUndo'); await tick(p); ok('Undo brings it back', len(await items(p)) == 1)

    print('Text nobody should trust'); bad = {IN + 'a': dr(XSS + ' party', '2027-01-12', x=XSS * 2, f=XSS, u='https://evil.example/' + XSS), IN + 'b': dr('Link', '2027-01-13', u='javascript:window.__pwn=3'), IN + '"><b id=pwn>': dr('Odd id', '2027-01-14'), IN + 'd': dr('Your OTP is 1234', '2027-01-15'), IN + 'e': {'t': {'x': 1}, 's': 'paste'}, IN + 'f': dr('Bad source', '2027-01-15', s='<b>')}
    p = await open_app(b, PHONE, {P: planner(), **bad}, NOW); await tick(p); ok('shown as words on Home', '<img src=x' in await p.inner_text('.hdr'), await p.inner_text('.hdr')); await shot(p, 'drafts_xss_home'); await layout(p, 'Home with odd drafts, phone')
    await p.evaluate("openSheet('drafts')"); await tick(p); t = await p.inner_text('#sheet'); ok('nothing in it runs', await p.evaluate("window.__pwn") is None and await p.locator('#sheet img, #sheet script, #pwn').count() == 0); ok('codes, odd shapes and odd sources never show', 'OTP' not in t and 'Bad source' not in t and await p.locator('.drc').count() == 3, t)
    ok('its links can’t be tapped', await p.evaluate("[...document.querySelectorAll('#sheet a')].every(a => a.href.startsWith('https://calendar.google.com/'))") and 'javascript:' not in await p.inner_html('#sheet')); await layout(p, 'odd drafts, phone')
    await p.locator('.drc', has_text='party').locator('[data-act=dr-yes]').click(); await tick(p); await p.evaluate("(closeSheet(), go('day', '2027-01-12'))"); await tick(p); ok('and still safe once added', await p.evaluate("window.__pwn") is None)
    await p.evaluate("openSheet('drafts')"); await p.click('.sheet [data-act=dr-purge]'); await tick(p); ok('Delete all also removes the ones it won’t show', await items(p) == {}, await items(p))

async def part_looks(b):
    print('Home, Settings, Life, laptop, Russian'); L = {IN + 'a': dr('CS1CO Coursework 2: a long title that keeps going past the end of the line', '2027-01-14', st='23:59', k='task', s='outlook', f='Blackboard Learn'), IN + 'b': dr('Dentist', '2027-01-15', st='09:30', du=30, s='share', x='See you at the surgery on the High Street', u='https://example.com/a/very/long/address/that/goes/on?and=on'), IN + 'c': dr('Careers fair', '2027-01-20', s='gmail', f='Careers')}
    for size, tag in ((PHONE, 'p'), (LAPTOP, 'l'), ((320, 640), 's')):
        for ru in (False, True):
            k = tag + ('_ru' if ru else ''); p = await open_app(b, size, {P: planner(), **L}, NOW, ru=ru); await layout(p, 'Home with drafts ' + k); await shot(p, 'drafts_home_' + k)
            await p.evaluate("openSheet('drafts')"); await tick(p); await layout(p, 'inbox ' + k); await shot(p, 'drafts_' + k)
            if ru: await russian(p, '#sheet, .hdr', 'inbox ' + k)
            await p.evaluate("(openSheet('settings'), document.querySelector('#inb-set').scrollIntoView())"); await tick(p); await layout(p, 'inbox settings ' + k); await shot(p, 'drafts_set_' + k)
            if ru: await russian(p, '#inb-set', 'inbox settings ' + k)
            await p.evaluate("(closeSheet(), lifeGo(null))"); await tick(p); await layout(p, 'Life ' + k)
            if ru: await russian(p, '.hubm .mrow:nth-child(n+3)', 'Life ' + k)
    await p.evaluate("openSheet('search')"); await p.fill('#s-q', 'inbox'); await tick(p); ok('search finds it', await p.locator('[data-act=sr-go][data-v=drafts]').count() == 1)

    print('The Gmail script'); R = {IN + 'r1': dr('Tutorial moved', x='It is now on 12/01/2027 at 10:00 in room 4', f='Dr Lee', s='script', raw=True), IN + 'r2': dr('Newsletter', x='Read our news', s='script', raw=True)}
    p = await open_app(b, LAPTOP, {P: planner(), **R}, NOW); await tick(p, 900); ok('switched off: what it sends is thrown away', await items(p) == {}, await items(p))
    p = await open_app(b, LAPTOP, {P: planner(inbox={'script': True}), **R}, NOW); await tick(p, 900); I = list((await items(p)).values()); ok('switched on: the date is read here, and emails with none are skipped', len(I) == 1 and I[0]['t'] == 'Tutorial moved' and I[0]['d'] == '2027-01-12' and I[0]['st'] == '10:00' and 'raw' not in I[0], I)

async def shared(b, q, size=PHONE, ru=False, tag=''):
    was = kit.URL; kit.URL = was + '?' + urllib.parse.urlencode(q); p = await open_app(b, size, {P: planner()}, NOW, ru=ru); kit.URL = was; await tick(p, 900); return p
async def part_share(b):
    print('Shared from another app')
    p = await shared(b, {'st': 'Workshop', 'sx': 'Join us 14/01/2027 15:00-17:00 https://uni.example/workshop?id=1', 'su': ''}); t = await p.inner_text('#sheet'); ok('the date is offered first, link found inside the text', 'Thu 14/01/2027, 15:00–17:00' in t and 'https://uni.example/workshop?id=1' in t, t); await shot(p, 'share_p'); await layout(p, 'shared, phone')
    ok('the shared text isn’t left in the address', '?' not in p.url, p.url); await p.click('[data-act=sh-draft]'); await tick(p); I = list((await items(p)).values()); ok('it’s a draft, not an event', len(I) == 1 and I[0]['s'] == 'share' and I[0]['u'] == 'https://uni.example/workshop?id=1' and I[0]['du'] == 120 and await tasks(p) == [], I); await shot(p, 'share_kept_p')
    p = await shared(b, {'sx': 'https://example.com/article'}); ok('only a link: a task comes first as before', await p.locator('[data-act=sh-task].pri').count() == 1 and await p.locator('[data-act=sh-draft]').count() == 1); await layout(p, 'shared link, phone')
    p = await shared(b, {'st': XSS, 'sx': XSS + ' 14/01/2027', 'su': 'javascript:alert(1)'}); ok('tags and bad links do nothing', await p.evaluate("window.__pwn") is None and 'javascript:' not in await p.inner_html('#sheet')); await p.click('[data-act=sh-draft]'); await tick(p); ok('nor in the inbox', await p.evaluate("window.__pwn") is None)
    p = await shared(b, {'sx': 'Your OTP is 1234, valid until 14/01/2027'}); ok('a code isn’t offered to the inbox', await p.locator('[data-act=sh-draft]').count() == 0 and 'didn’t keep it' in await p.inner_text('#sheet'))
    p = await shared(b, {'sx': 'Семинар 14.01.2027 в 15:00'}, ru=True); await russian(p, '#sheet', 'sharing'); await layout(p, 'shared, Russian'); await shot(p, 'share_ru')
    p = await shared(b, {'a': 'inbox'}); await tick(p, 900); ok('the icon’s shortcut opens the inbox', await p.locator('#dr-in').count() == 1); p = await shared(b, {'a': 'weather'}); await tick(p, 900); ok('and the weather', await p.locator('.wxhero').count() == 1)

PLUG = """(() => { const C = window.Capacitor, was = C.nativePromise.bind(C); C.PluginHeaders = (C.PluginHeaders || []).concat({ name: 'DingusDrafts', methods: ['setMail', 'getDrafts', 'clearDrafts', 'takeShare', 'addTile'].map(name => ({ name })) }, { name: 'DingusSteps', methods: ['status', 'getSteps', 'turnOn', 'turnOff'].map(name => ({ name })) });
  window.__dq = window.__dq || []; window.__sq = window.__sq || null; window.__dc = []; C.nativePromise = async (p, m, o) => { if (p === 'DingusSteps') { window.__dc.push([m, o]); return m === 'getSteps' ? { on: true, days: window.__sd || [] } : { on: true }; } if (p !== 'DingusDrafts') return was(p, m, o); window.__dc.push([m, o]);
    if (m === 'getDrafts') return { items: window.__dq }; if (m === 'clearDrafts') { window.__dq = o.all ? [] : window.__dq.filter(x => !o.keys.includes(x.key)); return {}; } if (m === 'takeShare') { const q = window.__sq; window.__sq = null; return q || {}; } return { ok: true }; }; })();"""
def note(key, title, text, pkg='com.microsoft.office.outlook'): return {'key': key, 'pkg': pkg, 'title': title, 'text': text, 'at': ms(2026, 12, 24, 15)}
async def part_native(b):
    print('The phone app hands over what it caught')
    Q = [note('1', 'Blackboard', 'CS1CO: Coursework 2\nThis is due on 14/01/2027 at 23:59'), note('2', 'Blackboard', 'CS1CO: Coursework 2\nThis is due on 14/01/2027 at 23:59'), note('3', 'Spotify', 'New music for you'), note('4', 'Bank', 'Your security code is 1234 until 14/01/2027'), note('5', 'Mum', 'Lunch\nSunday 27 December at 13:00', 'com.google.android.gm'), note('6', 'X', 'Party 14/01/2027', 'com.other.app')]
    p = await open_native(b, Q, {'outlook': True})
    I = list((await items(p)).values()); ok('one draft: no doubles, codes, undated ones, other apps or sources that are off', len(I) == 1 and I[0]['t'] == 'CS1CO: Coursework 2' and I[0]['d'] == '2027-01-14' and I[0]['k'] == 'task' and I[0]['f'] == 'Blackboard' and I[0]['s'] == 'outlook', I); C = await p.evaluate("window.__dc")
    ok('the phone is told which are on', ['setMail', {'outlook': True, 'gmail': False, 'undated': False}] in C, C); ok('and to forget what it handed over', await p.evaluate("window.__dq.length") == 0)
    await p.evaluate("(openSheet('settings'), document.querySelector('#inb-set').scrollIntoView())"); await tick(p); await shot(p, 'drafts_native_set'); await layout(p, 'inbox settings in the phone app'); await p.locator('[data-inb=gmail]').evaluate("e => e.click()"); await tick(p); ok('a switch reaches the phone', (await p.evaluate("window.__dc.filter(c => c[0] === 'setMail').pop()"))[1] == {'outlook': True, 'gmail': True, 'undated': False})
    k = list((await items(p)).keys())[0]; await p.evaluate(f"draftNo('{k}')"); await p.evaluate("closeSheet()"); await tick(p); await p.evaluate("(window.__dq = " + json.dumps(Q[:1]) + ", draftsPull())"); await tick(p); ok('a dismissed one doesn’t come back with the next notification', await items(p) == {})
    await p.evaluate("(window.__sq = { title: '', text: 'Tutorial 12/01/2027 10:00' }, draftsPull())"); await tick(p, 1500); ok('text shared to the app lands in the same place', 'Tue 12/01/2027, 10:00' in await p.inner_text('#sheet')); await p.evaluate("closeSheet()"); await tick(p)
    await p.evaluate("handleUrl('vasek://inbox')"); await tick(p); ok('the app’s shortcut', await p.locator('#dr-in').count() == 1); await p.evaluate("(closeSheet(), handleUrl('vasek://weather'))"); await tick(p); ok('no “Where I am” in the phone app', await p.locator('.wxhero').count() == 1 and await p.locator('[data-act=wx-here]').count() == 0)
    p = await open_app(b, PHONE, {P: planner(inbox={'outlook': True})}, NOW, native=True); await p.evaluate("(openSheet('settings'), document.querySelector('#inb-set').scrollIntoView())"); await tick(p); ok('today’s phone app: the switches say they need the next version', await p.locator('[data-inb=outlook]').is_disabled() and 'next version' in await p.inner_text('#inb-set'))
    print('Steps from the phone'); D = [{'date': '2026-12-23', 'count': 8000, 'at': ms(2026, 12, 24, 16)}, {'date': '2026-12-24', 'count': 5210, 'at': ms(2026, 12, 24, 16, 15)}]
    p = await open_native(b, [], {}, 'window.__sd=' + json.dumps(D) + ';'); K = {k[len(U) + 12:]: v for k, v in (await data(p)).items() if k.startswith(U + '/steps/')}; ok('one small document a day', K == {'2026-12-23': {'date': '2026-12-23', 'count': 8000, 'source': 'health-connect', 'updatedAt': ms(2026, 12, 24, 16)}, '2026-12-24': {'date': '2026-12-24', 'count': 5210, 'source': 'health-connect', 'updatedAt': ms(2026, 12, 24, 16, 15)}}, K)
    await p.evaluate("openSheet('steps')"); await tick(p); ok('its switch explains the sensor', 'low-power step sensor' in await p.inner_text('#sheet')); await layout(p, 'steps in the phone app'); await shot(p, 'steps_native')
async def open_native(b, Q, inbox, extra=''):  # the phone app as it will be after the next build
    was = kit.NATIVE; kit.NATIVE = was + PLUG.replace('window.__dq = window.__dq || []', 'window.__dq = ' + json.dumps(Q)) + extra
    p = await open_app(b, PHONE, {P: planner(inbox=inbox)}, NOW, native=True); kit.NATIVE = was; await tick(p, 900); return p

WET = {'c': 6, 'f': [5, 4, 3], 'p': [10, 20, 70, 80, 60, 20, 10], 'w': [3, 3, 61, 63, 61, 3], 'mm': [0, 0, .8, 1.2, .5, 0], 'v': 9}
def wx(x): return 'window.__WX=' + json.dumps(x) + ';'
async def part_weather(b):
    print('Weather and what to wear')
    p = await open_app(b, PHONE, {P: planner(sleep={'town': 'Reading', 'wake': '07:30', 'need': 480})}, NOW, extra=wx(WET)); await tick(p, 700); t = await p.inner_text('.wxc')
    ok('it says what to wear', 'Warm coat, umbrella and waterproof layer' in t, t); ok('and when rain is likely, to the hour', 'Rain likely from about 18:00, 80% chance.' in t, t); ok('uses the Day Dial’s town', 'Reading' in t); ok('credit, licence and an honest word about radar', 'Weather data by Open-Meteo.com' in t and 'CC BY 4.0' in t and 'not live radar' in t, t)
    C = await p.evaluate("window.__wxCalls"); ok('one question, rounded, UK time, Met Office, no fake 15 minutes', len(C) == 1 and 'latitude=51.45&longitude=-0.97&' in C[0].replace('-0.98', '-0.97') and 'timezone=Europe%2FLondon' in C[0] and 'models=ukmo_seamless' in C[0] and 'minutely' not in C[0], C); await shot(p, 'wx_p'); await layout(p, 'weather card, phone')
    await jump(p, 20); await p.evaluate("render()"); await tick(p, 500); ok('still the same forecast after 20 minutes', len(await p.evaluate("window.__wxCalls")) == 1); await jump(p, 26); await p.evaluate("render()"); await tick(p, 500); ok('a new one after 45', len(await p.evaluate("window.__wxCalls")) == 2, await p.evaluate("window.__wxCalls.length"))
    await p.evaluate("(go('focus'), 0)"); await jump(p, 180); ok('nothing is asked while the card isn’t on screen', len(await p.evaluate("window.__wxCalls")) == 2)
    await p.evaluate("(window.__wxDown = true, tabGo('home'))"); await tick(p, 900); t = await p.inner_text('.wxc'); ok('no internet: the saved forecast, with its time', 'Saved forecast from 17:0' in t and '°' in t, t); await layout(p, 'saved forecast, phone'); n = len(await p.evaluate("window.__wxCalls")); await p.evaluate("render()"); await jump(p, 1); ok('it doesn’t keep trying', len(await p.evaluate("window.__wxCalls")) == n); await p.evaluate("(window.__wxDown = false, 0)"); await jump(p, 6); await tick(p, 900); ok('and recovers by itself', 'Saved forecast' not in await p.inner_text('.wxc'))
    p = await open_app(b, PHONE, {P: planner()}, NOW, extra='window.__wxDown=true;'); await tick(p, 900); t = await p.inner_text('.wxc'); ok('nothing saved and no internet: it says so', 'didn’t load' in t, t); await layout(p, 'no forecast, phone'); await shot(p, 'wx_none')
    p = await open_app(b, PHONE, {P: planner()}, NOW, extra='window.__wxStatus=400;'); await tick(p, 900); ok('a refusal is handled too', 'didn’t load' in await p.inner_text('.wxc'))
    print('Places'); p = await open_app(b, LAPTOP, {P: planner()}, NOW, extra=wx(WET)); await p.evaluate("window.__geo = 0; navigator.geolocation.getCurrentPosition = (y, n) => { window.__geo++; setTimeout(() => window.__geoNo ? n({ code: 1 }) : y({ coords: { latitude: 53.480759, longitude: -2.242631 } }), 50); }; 0"); await p.evaluate("openSheet('wx')"); await tick(p)
    ok('your location isn’t asked for', await p.evaluate("window.__geo") == 0); await p.fill('#wx-q', 'edin'); await tick(p); await p.click('#wx-res [data-v=Edinburgh]'); await tick(p, 600); ok('a town is added and used', (await data(p))[P]['settings']['wx']['saved'] == ['Edinburgh'] and 'latitude=55.95' in (await p.evaluate("window.__wxCalls"))[-1], await p.evaluate("window.__wxCalls")); await p.fill('#wx-q', 'моск'); await tick(p); await p.click('#wx-res [data-v=Moscow]'); await tick(p, 600); u = (await p.evaluate("window.__wxCalls"))[-1]; ok('found in Russian too, on its own clock', 'timezone=auto' in u and 'ukmo' not in u, u); ok('times are Moscow’s', '19:00' in await p.inner_text('.wxl .wxrow:nth-child(2)'), await p.inner_text('.wxl .wxrow:nth-child(2)'))
    await p.click('[data-act=wx-here]'); await tick(p, 900); u = (await p.evaluate("window.__wxCalls"))[-1]; ok('“Where I am”, only on a tap, rounded', await p.evaluate("window.__geo") == 1 and 'latitude=53.48&longitude=-2.24&' in u, u); ok('and it isn’t synced', '53.48' not in json.dumps(await data(p)) and '53.480759' not in await p.evaluate("JSON.stringify(localStorage)")); await shot(p, 'wx_sheet_l'); await layout(p, 'weather page, laptop')
    await p.evaluate("(window.__geoNo = 1, WXS.pick = '', renderSheet())"); await p.click('[data-act=wx-here]'); await tick(p, 900); ok('saying no is fine', 'Location wasn’t allowed' in await p.inner_text('#toast'))
async def part_days(b):
    print('Every kind of day')
    for name, W, want in [('snow', {'c': -2, 'f': -6, 'p': 80, 'mm': 1, 'w': 73}, 'Heavy coat, boots with grip and gloves'), ('sun', {'c': 24, 'p': 0, 'w': 0}, 'T-shirt'), ('wind', {'c': 13, 'p': 70, 'mm': 1, 'w': 63, 'v': 28, 'g': 45}, 'windproof')]:
        p = await open_app(b, PHONE, {P: planner()}, NOW.replace(hour=11), extra=wx(W)); await tick(p, 700); t = await p.inner_text('.wxc'); ok(name, want in t and not (name == 'wind' and 'umbrella' in t), t); await shot(p, 'wx_' + name)
    p = await open_app(b, PHONE, {P: planner()}, NOW.replace(hour=22), extra=wx(WET)); await tick(p, 700); ok('late in the evening it’s about tomorrow', 'Tomorrow:' in await p.inner_text('.wxc'), await p.inner_text('.wxc'))
    for size, tag in ((PHONE, 'p'), (LAPTOP, 'l'), ((320, 640), 's')):
        for ru in (False, True):
            k = tag + ('_ru' if ru else ''); p = await open_app(b, size, {P: planner(wx={'saved': ['Edinburgh', 'Nizhny Novgorod']})}, NOW, ru=ru, extra=wx(WET)); await tick(p, 700); await layout(p, 'Home weather ' + k); await shot(p, 'wx_home_' + k)
            if ru: await russian(p, '.wxt, .wxold', 'weather card ' + k)
            await p.evaluate("openSheet('wx')"); await tick(p); await layout(p, 'weather page ' + k); await small(p, '#sheet button:not(.wxtop)', 'weather page ' + k); await shot(p, 'wx_page_' + k)
            if ru: await russian(p, '.wxhero, .wxl, .wxpls', 'weather page ' + k)

async def part_steps(b):
    print('Steps on the laptop'); S = {U + '/steps/days/' + d: {'date': d, 'count': n, 'source': 'health-connect', 'updatedAt': ms(2026, 12, 24, 15, 40)} for d, n in {'2026-12-24': 6432, '2026-12-23': 10250, '2026-12-22': 3100, '2026-12-20': 8020, '2026-12-19': 5000, '2026-12-18': 7900, '2026-12-16': 4000, '2026-12-14': 4200}.items()}
    S[U + '/steps/days/2026-12-21'] = {'date': '2026-12-21', 'count': '<b>9', 'source': 'x'}
    for size, tag in ((PHONE, 'p'), (LAPTOP, 'l'), ((320, 640), 's')):
        for ru in (False, True):
            k = tag + ('_ru' if ru else ''); p = await open_app(b, size, {P: planner(), **S}, NOW, ru=ru); t = await p.inner_text('[data-act=stp-open]')
            if not ru: ok('today, and when it was synced ' + k, '6,432' in t and 'Last synced 15:40' in t, t)
            await layout(p, 'Home with steps ' + k); await p.click('[data-act=stp-open]'); await tick(p); t = await p.inner_text('#sheet'); await layout(p, 'steps ' + k); await shot(p, 'steps_' + k)
            if ru: await russian(p, '#sheet, [data-act=stp-open]', 'steps ' + k)
            else: ok('the week’s trend ' + k, 'About 6,784 a day this week, 2,684 more than the week before.' in t, t)
    await p.evaluate("closeSheet()"); await p.evaluate("window.__data.set('" + U + "/steps/days/2026-12-24', {date:'2026-12-24',count:7000,source:'health-connect',updatedAt:Date.now()}); window.__notify()"); await tick(p); ok('a change shows without asking', '7' in await p.inner_text('[data-act=stp-open] .ht-n'))
    p = await open_app(b, PHONE, {P: planner()}, NOW); ok('no steps yet: no tile', await p.locator('[data-act=stp-open]').count() == 0); await p.evaluate("openSheet('steps')"); await tick(p); ok('and the page explains', 'No steps yet' in await p.inner_text('#sheet'))

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        for k, f in {'inbox': part_inbox, 'looks': part_looks, 'share': part_share, 'native': part_native, 'weather': part_weather, 'days': part_days, 'steps': part_steps}.items():
            if part in ('', k): await f(b)
        await b.close()
    finish()
asyncio.run(main())
