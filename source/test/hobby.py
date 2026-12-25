"""Music, hobbies and the laptop: off until switched on, what each service is asked and how often, history files, what's saved,
what happens when a service is down, the comparisons, ActivityWatch and Spotify's sign-in. Everything the internet would
answer is made up here, so nothing real is asked. Usage: python3 test/hobby.py [shots]"""
import asyncio, datetime, io, json, sys, zipfile
from kit import *
SHOTS = 'shots' in sys.argv
NOW = datetime.datetime(2026, 12, 24, 12, 10)
s_ = lambda *a: ms(*a) // 1000
LBL = [{'listened_at': s_(2026, 12, 24 - i, 23, 50) if i else s_(2026, 12, 24, 9), 'track_metadata': {'artist_name': ['Queen', '<img src=x onerror=window.__x=1>'][i % 2], 'track_name': f'Song {i}', 'additional_info': {'duration_ms': 1500000}}} for i in range(24)]
CC = lambda m: {'games': [{'end_time': s_(2026, m, d, 23, 40), 'time_class': 'blitz', 'white': {'username': 'KnightOwl', 'rating': 1180 + d, 'result': ['win', 'resigned', 'agreed'][d % 3]}, 'black': {'username': 'x', 'rating': 1200, 'result': 'win'}} for d in range(1, 24 if m == 12 else 28, 2)]}
OD = [{'match_id': i, 'player_slot': 0, 'radiant_win': i % 2 == 0, 'duration': 2400, 'start_time': s_(2026, 12, 21 + i, 20)} for i in range(3)]
CF = {'status': 'OK', 'result': [{'creationTimeSeconds': s_(2026, 12, 22, 18, i), 'verdict': ['OK', 'WRONG_ANSWER'][i % 2], 'problem': {'contestId': 1900 + i, 'index': 'A'}} for i in range(5)]}
CFR = {'status': 'OK', 'result': [{'oldRating': 1400, 'newRating': 1463, 'ratingUpdateTimeSeconds': s_(2026, 12, 22, 20)}]}
RSS = '<?xml version="1.0"?><rss version="2.0"><channel>' + ''.join(f'<item><title>x</title><letterboxd:watchedDate>2026-12-{d}</letterboxd:watchedDate><letterboxd:rewatch>No</letterboxd:rewatch><letterboxd:filmTitle>{n}</letterboxd:filmTitle><letterboxd:filmYear>2001</letterboxd:filmYear><letterboxd:memberRating>4.5</letterboxd:memberRating></item>' for d, n in ((22, 'Spirited Away'), (23, 'Paddington &amp; friends &lt;b&gt;'))) + '</channel></rss>'
AWB = {'aw-watcher-window_LAP': {'id': 'aw-watcher-window_LAP', 'type': 'currentwindow', 'hostname': 'LAP', 'created': '2026-10-01T10:00:00+00:00'}, 'aw-watcher-afk_LAP': {'id': 'aw-watcher-afk_LAP', 'type': 'afkstatus', 'hostname': 'LAP', 'created': '2026-10-01T10:00:00+00:00'}}
SPR = {'items': [{'played_at': f'2026-12-24T1{i}:00:00.000Z', 'track': {'name': f'Fresh song {i}', 'artists': [{'name': 'Queen'}], 'external_urls': {'spotify': 'https://open.spotify.com/track/abc' + str(i)}}} for i in range(3)]}
NET = """window.__net = []; window.__A = %s; window.__mode = {}; window.__live = 0; window.__most = 0; { const real = window.fetch;
  const J = (x, status = 200, headers = {}) => new Response(typeof x === 'string' ? x : JSON.stringify(x), { status, headers }), D = window.__A;
  window.fetch = async (u, o = {}) => { u = String(u); if (/open-meteo|^(file|blob|data):/.test(u)) return real(u, o);
    const k = /listenbrainz/.test(u) ? 'lb' : /chess\\.com/.test(u) ? 'cc' : /opendota/.test(u) ? 'od' : /codeforces/.test(u) ? 'cf' : /letterboxd/.test(u) ? 'lx' : /localhost:5600/.test(u) ? 'aw' : /spotify/.test(u) ? 'sp' : '?', m = window.__mode[k];
    window.__net.push({ k, u, at: Date.now(), h: Object.assign({}, o.headers), m: o.method || 'GET', b: String(o.body || ''), space: o.targetAddressSpace, cred: o.credentials });
    window.__live++; window.__most = Math.max(window.__most, window.__live); await new Promise(r => setTimeout(r, 20)); window.__live--;
    if (m === 'down') throw new TypeError('Failed to fetch'); if (m === 429) return J('slow down', 429, { 'Retry-After': '1800' }); if (m === 'junk') return J('<html>oops</html>'); if (typeof m === 'number') return J('{}', m);
    if (/playing-now/.test(u)) return J({ payload: { listens: [{ track_metadata: { artist_name: 'ABBA', track_name: 'Waterloo' } }] } });
    if (k === 'lb') return J({ payload: { listens: D.lb } }); if (k === 'cc') return /2026\\/12$/.test(u) ? J(D.cc) : /2026\\/11$/.test(u) ? J(D.cc11) : J('{}', 404);
    if (k === 'od') return J(D.od); if (/user\\.status/.test(u)) return J(D.cf); if (k === 'cf') return J(D.cfr); if (k === 'lx') return J(D.lx);
    if (k === 'aw') { if (window.__awKey && (o.headers || {}).Authorization !== 'Bearer ' + window.__awKey) return J('{}', 401); if (/info$/.test(u)) return J({ hostname: 'LAP' }); if (/buckets\\/$/.test(u)) return J(D.awb);
      const n = JSON.parse(o.body).timeperiods.length; return J(Array.from({ length: n }, (_, i) => [{ duration: 5400 + 600 * (i %% 5), data: { app: 'Code.exe', title: 'essay <b>draft</b>' } }, { duration: 1200, data: { app: 'chrome.exe', title: 'cats' } }, { duration: 9000, data: { app: 'LockApp.exe' } }])); }
    if (/api\\/token/.test(u)) return J({ access_token: 'AAA', refresh_token: 'RRR', expires_in: 3600 }); if (/recently-played/.test(u)) return J(D.spr); return J('{}', 500); };
  const perm = navigator.permissions.query.bind(navigator.permissions); window.__perm_lna = 'granted'; navigator.permissions.query = async d => d.name === 'loopback-network' ? { state: window.__perm_lna } : perm(d); }
""" % json.dumps({'lb': LBL, 'cc': CC(12), 'cc11': CC(11), 'od': OD, 'cf': CF, 'cfr': CFR, 'lx': RSS, 'awb': AWB, 'spr': SPR})
PHONEX = NET + "{ const old = Capacitor.nativePromise; window.__ua = []; Capacitor.nativePromise = async (p, m, o) => { if (m !== 'fetchText') return old(p, m, o); window.__ua.push(o); const r = await window.fetch(o.url); return { status: r.status, text: await r.text() }; }; }"
ALL = {'lb': {'on': True, 'u': 'night_owl'}, 'sp': {'on': True}, 'cc': {'on': True, 'u': 'knightowl'}, 'od': {'on': True, 'u': '12345'}, 'cf': {'on': True, 'u': 'owl.solver'}, 'lx': {'on': True, 'u': 'owlfilms'}, 'yt': {'on': True}, 'late': True}
nights = {f'2026-{(datetime.date(2026, 12, 24) - datetime.timedelta(i)).strftime("%m-%d")}': {'wake': int((datetime.datetime(2026, 12, 24, 7, 30) - datetime.timedelta(i)).timestamp() * 1000), 'bed': int((datetime.datetime(2026, 12, 24, 7, 30) - datetime.timedelta(i, hours=6 + (i % 2) * 2)).timestamp() * 1000), 'q': 2 + (i % 2) * 2, 'chk': True, 'lat': 10, 'awn': 1} for i in range(40)}
def seed(hob=None, **k): return {U + '/planner': planner(**({'hob': hob} if hob else {}), **k), U + '/sleep': {'schema': 1, 'alarms': {}, 'nights': nights}}
net = lambda p, k='': p.evaluate("k => window.__net.filter(x => !k || x.k === k)", k)
async def review(p, t='week'): await p.evaluate(f"S.sheet && closeSheet(); S.rvt = '{t}'; lifeGo('review')"); await tick(p, 900)
async def sheet(p): await p.evaluate("openSheet('hob')"); await tick(p, 700)
async def flip(p, id_): await p.click(f'label.tog:has(#{id_})'); await tick(p, 500)
async def wait(p, s=30):  # its own waiting times pass on the pretend clock
    for _ in range(s): await p.clock.run_for(1000); await p.wait_for_timeout(35)
def zipped(files):
    out = io.BytesIO()
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        for n, x in files.items(): z.writestr(n, x if isinstance(x, str) else json.dumps(x))
    return out.getvalue()
async def give(p, *files): await p.set_input_files('#hb-file', [{'name': n, 'mimeType': 'application/octet-stream', 'buffer': d if isinstance(d, bytes) else json.dumps(d).encode()} for n, d in files]); await tick(p, 900)
SP = lambda ts, n, ms_=200000, a='Queen', **k: dict({'ts': ts, 'ms_played': ms_, 'master_metadata_track_name': n, 'master_metadata_album_artist_name': a, 'ip_addr': '203.0.113.9', 'platform': 'secret-device', 'conn_country': 'GB'}, **k)

async def off(b, go):
    print('Off until switched on')
    for nm, size, kw in (('laptop', LAPTOP, {'extra': NET}), ('phone', PHONE, {'extra': PHONEX, 'native': True})):
        p = await go(b, size, seed(), NOW, **kw); await review(p); await review(p, 'patterns'); await wait(p, 15)
        ok(nm + ': nothing is asked', not await net(p), await net(p)); ok(nm + ': no cards', not await p.query_selector('.hob, .awc, .msc') and 'Late music' not in await p.inner_text('#app'))
        await p.evaluate("openSheet('settings')"); await tick(p, 500); ok(nm + ': one row in Settings', 'Music, hobbies and laptop' in await p.inner_text('#sheet'))
        await p.click('#sheet [data-act=hob-open]'); await tick(p, 500); ok(nm + ': every switch starts off', await p.evaluate("[...document.querySelectorAll('#sheet input[type=checkbox]')].every(x => !x.checked)")); await wait(p, 5); ok(nm + ': opening it asks nothing', not await net(p))
        d = await data(p); ok(nm + ': nothing is saved', not [k for k in d if '/hobby' in k]); await p.context.close()
async def names(b, go):
    print('Switching on, names and warnings')
    p = await go(b, PHONE, seed(), NOW, extra=NET); await sheet(p); await flip(p, 'hb-on-lb'); t = await p.inner_text('#sheet')
    ok('says plainly that it’s public', 'Your listening becomes public' in t and 'can’t be made private' in t); await wait(p, 3); ok('asks nothing without a name', not await net(p))
    await p.fill('#hb-u-lb', 'a/b?c'); await p.click('[data-act=hob-user][data-v=lb]'); await tick(p, 300); ok('refuses a name that can’t be one', await p.query_selector('.lkerr') and not await net(p))
    await p.fill('#hb-u-lb', 'https://listenbrainz.org/user/night_owl/'); await p.click('[data-act=hob-user][data-v=lb]'); await wait(p, 8); n = await net(p, 'lb')
    ok('takes the name out of a link and asks once', len([x for x in n if '/listens' in x['u']]) == 1 and n[0]['u'] == 'https://api.listenbrainz.org/1/user/night_owl/listens?count=1000', n); ok('sends no cookies', n[0]['cred'] == 'omit')
    ok('says when it was checked', 'Last checked' in await p.inner_text('#sheet')); d = await data(p); ok('saves the songs by month', 'Song 1' in d[U + '/hobby/months/2026-12']['lb'])
    await layout(p, 'names on the phone'); await review(p); await wait(p, 5); t = await p.inner_text('.hob'); ok('shows in Review', 'Music' in t and '4 songs' in t, t); ok('and what’s playing now', 'Waterloo' in t)
    ok('names from outside are only text', not await p.evaluate('window.__x') and not await p.query_selector('.hob img'))
    await sheet(p); await p.click('[data-act=hob-wipe][data-v=lb]'); await tick(p, 900); d = await data(p); ok('deleting clears the songs and switches it off', not d[U + '/hobby/months/2026-12'].get('lb') and d[U + '/planner']['settings']['hob']['lb']['on'] is False)
    await p.evaluate("document.querySelector('#toastUndo').click()"); await tick(p, 600); d = await data(p); ok('Undo brings both back', 'Song 1' in (d[U + '/hobby/months/2026-12'].get('lb') or '') and d[U + '/planner']['settings']['hob']['lb']['on'] is True)
    await p.context.close()
async def sync(b, go):
    print('Everything on')
    p = await go(b, LAPTOP, seed(ALL), NOW, extra=NET); await review(p); await wait(p, 40); n = await net(p); k = [x['k'] for x in n]
    ok('one question at a time', await p.evaluate('window.__most') == 1); ok('only the addresses it should', set(k) == {'lb', 'cc', 'od', 'cf'}, set(k)); ok('Letterboxd isn’t asked from a browser', 'lx' not in k)
    cf = [x['at'] for x in n if x['k'] == 'cf']; ok('Codeforces waits 2 seconds', len(cf) == 2 and cf[1] - cf[0] >= 2000, cf); t = await p.inner_text('.hob')
    ok('chess', 'Chess.com' in t and 'won' in t and '1203' in t, t); ok('Dota', '2 won' in t and '1 lost' in t, t); ok('Codeforces', '3 problems solved' in t and '1463 (+63)' in t, t)
    m = len(n); await wait(p, 20); ok('doesn’t ask again', len([x for x in await net(p) if 'playing-now' not in x['u']]) == len([x for x in n if 'playing-now' not in x['u']]), m)
    await p.evaluate("(() => { const d = window.__data.get('data/users/u123/hobby'); for (const k in d.s) d.s[k].at -= 7 * 36e5; window.__notify(); window.__net.length = 0; hobbySync(); })()"); await wait(p, 25); k = [x['k'] for x in await net(p)]; ok('7 hours later: not chess, which is slow to change', 'cc' not in k and {'lb', 'od', 'cf'} <= set(k), k)
    u = [x['u'] for x in await net(p, 'lb') if '/listens' in x['u']]; ok('ListenBrainz only from where it left off', len(u) == 1 and 'min_ts=' in u[0], u)
    await layout(p, 'Review on the laptop'); SHOTS and await shot(p, 'hobby_laptop')
    await review(p, 'patterns'); t = await p.inner_text('#app'); ok('late music against mornings', 'Late music' in t and 'it’s a hint, not proof' in t, t[-1500:]); ok('late games too', 'Late games' in t); await layout(p, 'Patterns'); SHOTS and await shot(p, 'hobby_patterns')
    g = await p.evaluate("bkGather()"); ok('it’s all in a backup', U.split('/')[-1] and 'hobby' in g['docs'] and 'hobby/months/2026-12' in g['docs'])
    old = json.loads(json.dumps(g['docs'])); old['hobby/months/2026-12'] = {'lb': await p.evaluate(f"HB.pack('lb', [{{ t: {s_(2026, 12, 2, 8)}, d: 100, a: 'Old', n: 'Older song' }}])")}
    await p.evaluate("d => { bkRestore({ docs: d }); }", {k: v for k, v in old.items() if k.startswith('hobby')}); await tick(p, 1500); x = (await data(p))[U + '/hobby/months/2026-12']['lb']; ok('putting back an older backup adds to what’s there', 'Older song' in x and 'Song 1' in x); await p.context.close()
async def broken(b, go):
    print('When a service is down')
    p = await go(b, LAPTOP, seed(ALL), NOW, extra=NET + "Object.assign(window.__mode, { lb: 429, cc: 'down', od: 'junk', cf: 404 });"); await review(p); await wait(p, 15); n = await net(p); ok('each asked once, then left alone', sorted(x['k'] for x in n if 'playing' not in x['u']) == ['cc', 'cc', 'cc', 'cf', 'lb', 'od'][1 + 1:] , [x['u'] for x in n])
    await wait(p, 20); ok('no trying again and again', len(await net(p)) == len(n)); await sheet(p); t = await p.inner_text('#sheet'); ok('says what went wrong', 'slow down' in t and 'couldn’t reach it' in t and 'nobody with that name' in t and 'doesn’t understand' in t, t)
    await p.evaluate("window.__mode = {}; window.__net.length = 0"); await p.click('[data-act=hob-now][data-v=lb]'); await wait(p, 4); ok('a service that asked for quiet gets it, even when Check now is pressed', not await net(p, 'lb')); await p.context.close()
    p = await go(b, LAPTOP, seed(ALL), NOW, extra=NET + "Object.defineProperty(navigator, 'onLine', { get: () => false });"); await review(p); await wait(p, 10); ok('offline: nothing is asked', not await net(p)); await p.context.close()
    p = await go(b, LAPTOP, seed(ALL), NOW, extra=NET); await p.evaluate("(() => { const d = store.db.doc; HBS.ref = new Proxy(HBS.ref, { get: (o, k) => k === 'get' ? async () => ({ exists: false, metadata: { fromCache: true } }) : o[k] }); })()"); await wait(p, 12); ok('nothing is added while the saved copy might be old', not await net(p) and not [k for k in await data(p) if '/hobby/' in k]); await p.context.close()
async def phone(b, go):
    print('On the phone')
    p = await go(b, PHONE, seed(ALL), NOW, extra=PHONEX, native=True); await review(p); await wait(p, 45); u = await p.evaluate('window.__ua'); ok('says it’s Dingus, and nothing about you', u and all(x['ua'] == 'Dingus/1.0 (personal app)' for x in u), u[:2]); ok('Letterboxd is asked here', any('letterboxd.com/owlfilms/rss' in x['url'] for x in u))
    t = await p.inner_text('.hob'); ok('films, read as text', 'Spirited Away' in t and 'Paddington & friends <b>' in t, t); await layout(p, 'Review on the phone'); SHOTS and await shot(p, 'hobby_phone')
    await sheet(p); ok('laptop time isn’t offered here', not await p.query_selector('#aw-on') and not await p.query_selector('#sw-id')); await p.fill('#hb-contact', 'me@example.com'); await p.press('#hb-contact', 'Tab'); await tick(p, 300); await p.evaluate("(() => { window.__ua.length = 0; const d = window.__data.get('data/users/u123/hobby'); for (const k in d.s) d.s[k].at = 1; window.__notify(); hobbySync(); })()"); await wait(p, 20)
    u = await p.evaluate('window.__ua'); ok('a contact only once you’ve typed one', u and u[0]['ua'] == 'Dingus/1.0 (me@example.com)', u[:1]); await layout(p, 'all switches on the phone'); await small(p, '#sheet .btn, #sheet label.tog, #sheet .tin', 'the sheet', 36); await p.context.close()
async def files(b, go):
    print('History files')
    p = await go(b, LAPTOP, seed({'sp': {'on': True}, 'yt': {'on': True}}), NOW, extra=NET); await sheet(p); await p.click('[data-act=hob-imp][data-v=sp]'); await tick(p, 400); ok('steps to ask Spotify for it', 'Extended streaming history' in await p.inner_text('#sheet')); await layout(p, 'choosing a file')
    A = [SP(f'2026-12-{d:02d}T23:50:00Z', f'Night song {d}', 1200000) for d in range(1, 24)] + [SP('2019-05-01T10:00:00Z', 'Old one', a='ABBA'), SP('2026-12-02T10:00:00Z', 'Skipped', 12000), SP('2019-05-01T10:00:00Z', 'Old one', a='ABBA'), SP('2026-12-03T10:00:00Z', None, 900000, episode_name='A chat', episode_show_name='Pod')]
    await give(p, ('my_spotify_data.zip', zipped({'Spotify Extended Streaming History/Streaming_History_Audio_2019-2026_0.json': A[:12], 'Spotify Extended Streaming History/Streaming_History_Audio_2026_1.json': A[12:], 'Spotify Extended Streaming History/ReadMe.pdf': 'x'}))); t = await p.inner_text('#sheet')
    ok('reads the .zip as it came', '24 songs played' in t and '1 skipped within 30 seconds' in t and '1 repeated' in t and '01/05/2019' in t, t); ok('nothing is saved before Add', not [k for k in await data(p) if '/hobby/' in k])
    await flip(p, 'hb-pods'); ok('podcasts can be counted too', '25 songs played' in await p.inner_text('#sheet')); await flip(p, 'hb-pods'); await layout(p, 'checking a file'); SHOTS and await shot(p, 'hobby_file'); await p.click('[data-act=hob-add]'); await tick(p, 1500); d = await data(p)
    ok('added by month', 'Old one' in d[U + '/hobby/months/2019-05']['sp'] and 'Night song 5' in d[U + '/hobby/months/2026-12']['sp']); s = json.dumps(d); ok('not the address, device or country', '203.0.113' not in s and 'secret-device' not in s); L = json.loads(d[U + '/hobby']['life']); ok('added up', L['n'] == 24 and L['top'][0][0] == 'Queen' and L['from'] == '2019-05-01', L)
    ok('nothing went to the internet', not await net(p)); await p.click('[data-act=hob-imp][data-v=sp]'); await tick(p, 300); await give(p, ('Streaming_History_Audio_2026_1.json', A)); await p.click('[data-act=hob-add]'); await tick(p, 900); ok('the same file again adds nothing', 'Nothing new' in await p.inner_text('body') and json.loads((await data(p))[U + '/hobby']['life'])['n'] == 24)
    for nm, f, say in (('the short download', ('StreamingHistory0.json', [{'endTime': '2026-01-01 10:00', 'artistName': 'a', 'trackName': 'b', 'msPlayed': 1}]), 'short download'), ('something else', ('x.json', {'a': 1}), 'no Spotify listening history'), ('a broken file', ('x.zip', b'PK\x03\x04zzzz'), 'couldn’t open')):
        await p.evaluate("hbImpOpen('sp')"); await tick(p, 200); await give(p, f); ok('says so: ' + nm, say in await p.inner_text('#sheet'), await p.inner_text('#sheet'))
    Y = [{'header': 'YouTube', 'title': 'Watched SECRET-TITLE', 'titleUrl': 'https://www.youtube.com/watch?v=abc', 'time': f'2026-12-{d:02d}T23:{10 + i * 6}:00.000Z', 'products': ['YouTube']} for d in range(9, 24, 2) for i in range(8)] + [{'header': 'YouTube', 'title': 'Ad', 'titleUrl': 'https://www.youtube.com/watch?v=q', 'time': '2026-12-20T10:00:00Z', 'details': [{'name': 'From Google Ads'}]}]
    await p.evaluate("hbImpOpen('yt')"); await tick(p, 200); t = await p.inner_text('#sheet'); ok('says there’s no watch time in it', 'doesn’t say how long you watched' in t); await give(p, ('takeout.zip', zipped({'Takeout/YouTube and YouTube Music/history/watch-history.html': '<html>'}))); ok('explains the web page version', 'from HTML to JSON' in await p.inner_text('#sheet'))
    await give(p, ('takeout.zip', zipped({'Takeout/YouTube and YouTube Music/history/watch-history.json': Y, 'Takeout/YouTube and YouTube Music/history/search-history.json': []}))); t = await p.inner_text('#sheet'); ok('reads Takeout', '64 videos opened' in t and '1 advert' in t, t); await p.click('[data-act=hob-add]'); await tick(p, 900)
    s = json.dumps(await data(p)); ok('titles and links are never kept', 'SECRET' not in s and 'watch?v' not in s); await review(p); t = await p.inner_text('.hob'); ok('late runs in Review', 'Longest run' in t, t); ok('all your music', 'since 2019' in t); await p.click('.hoblife summary'); await tick(p, 300); await layout(p, 'all your music'); SHOTS and await shot(p, 'hobby_life'); await p.context.close()
async def laptop(b, go):
    print('ActivityWatch')
    FL = {U + '/focuslog': {'days': {'2026-12-23': {'s1': 50}}, 'at': {'s1': ms(2026, 12, 23, 10)}, 'tags': {}}}
    p = await go(b, LAPTOP, {**seed(), **FL}, NOW, extra=NET + "window.__mode.aw = 'down'; window.__awKey = '';"); await sheet(p); await flip(p, 'aw-on'); t = await p.inner_text('#sheet'); ok('steps, with the line to paste', 'cors_origins' in t and '%LOCALAPPDATA%' in t); ok('asks nothing before Check now', not await net(p)); await layout(p, 'the laptop steps'); SHOTS and await shot(p, 'hobby_settings')
    await p.click('[data-act=aw-now]'); await wait(p, 2); ok('not running: said here', 'No answer' in await p.inner_text('#sheet')); await review(p); await tick(p, 500); ok('and silent in Review', not await p.query_selector('.awc'))
    await p.evaluate("window.__mode.aw = ''; window.__awKey = 'k1'"); await sheet(p); await p.click('[data-act=aw-now]'); await wait(p, 2); ok('asks for the key', 'wants its key' in await p.inner_text('#sheet')); await p.fill('#aw-key', 'k1'); await p.press('#aw-key', 'Tab'); await p.click('[data-act=aw-now]'); await wait(p, 2); n = (await net(p, 'aw'))[-1]
    ok('connects with the key', 'Connected' in await p.inner_text('#sheet') and n['h'].get('Authorization') == 'Bearer k1', await p.inner_text('#sheet')); ok('only this computer, and only questions', all(x['u'].startswith('http://localhost:5600/api/0/') and x['space'] == 'loopback' and (x['m'] == 'GET' or x['u'].endswith('/query/')) for x in await net(p, 'aw')))
    await review(p); await tick(p, 500); t = await p.inner_text('.awc'); ok('the week in Review', 'Code' in t and 'chrome' in t and 'LockApp' not in t and 'During focus sessions' in t, t); await layout(p, 'the laptop card'); SHOTS and await p.evaluate("document.querySelector('.awc').scrollIntoView({block: 'center'})"); SHOTS and await shot(p, 'hobby_awc')
    s = json.dumps(await data(p)) + json.dumps(await p.evaluate("bkGather()")); ok('never saved, and no key in a backup', 'chrome' not in s and '"k1"' not in s); await p.evaluate("(() => { awSave({ titles: true }); S.focus = null; const n = Date.now(); awFocus({ id: 'f9', began: n - 30 * 60000, startedAt: n - 25 * 60000, end: n - 1000, gaps: [{ s: n - 20 * 60000, e: n - 15 * 60000 }] }); go('focus'); })()"); await wait(p, 2)
    t = await p.inner_text('.hfoc'); ok('what was in front during focus', '25 min' in t and 'essay <b>draft</b>' in t, t); q = json.loads((await net(p, 'aw'))[-1]['b']); ok('pauses are left out', len(q['timeperiods']) == 2, q); await layout(p, 'after focus'); SHOTS and await shot(p, 'hobby_focus'); await p.context.close()
    p = await go(b, LAPTOP, seed(), NOW, extra=NET + "localStorage.setItem('dingus.aw', '{\"on\":true}'); window.__perm_lna = 'prompt';"); await p.evaluate("window.__perm_lna = 'prompt'"); await review(p); await wait(p, 5); ok('never makes the browser ask by itself', not await net(p)); await p.context.close()
async def spotify(b, go):
    print('Spotify’s web service')
    p = await go(b, LAPTOP, seed(), NOW, extra=NET); await p.evaluate("(() => { swLeave = u => { window.__left = u; }; HB.spBack = () => ({ ok: true, uri: 'https://swaggage.github.io/vasek/' }); })()"); await sheet(p); await flip(p, 'sw-on'); t = await p.inner_text('#sheet'); ok('steps', 'Create app' in t and 'Redirect URI' in t); await layout(p, 'the Spotify steps')
    await p.fill('#sw-id', 'nope'); await p.click('[data-act=sw-go]'); await tick(p, 200); ok('refuses a wrong Client ID', await p.query_selector('.lkerr')); await p.fill('#sw-id', 'a' * 32); await p.click('[data-act=sw-go]'); await tick(p, 500); u = await p.evaluate('window.__left'); ok('only asks to read recent songs and top tracks', u and 'scope=user-read-recently-played+user-top-read&' in u and 'code_challenge_method=S256' in u, u)
    ok('asks Spotify nothing yet', not await net(p)); await p.evaluate("swSave({ re: 'RRR0', ac: '', exp: 0, at: Date.now() })"); await review(p); await wait(p, 3); await tick(p, 300); t = await p.inner_text('.msc'); ok('the card', 'Fresh song 0' in t); ok('every song links back to Spotify', await p.evaluate("[...document.querySelectorAll('.swl a')].every(a => a.href.startsWith('https://open.spotify.com/'))")); await layout(p, 'recently played')
    ok('renews its pass, and keeps the new one', (await p.evaluate("JSON.parse(localStorage.getItem('dingus.sp'))"))['re'] == 'RRR'); s = json.dumps(await data(p)) + json.dumps(await p.evaluate("bkGather()")); ok('songs and sign-in are never saved', 'Fresh song' not in s and 'RRR' not in s and 'AAA' not in s); ok('and never counted', await p.evaluate("hbMusic().length === 0 && !document.querySelector('.hob')"))
    await sheet(p); ok('says when to sign in again', '22/06/2027' in await p.inner_text('#sheet'), await p.inner_text('#sheet')); await p.click('[data-act=sw-off]'); await tick(p, 300); ok('disconnecting deletes it at once', 'RRR' not in await p.evaluate("localStorage.getItem('dingus.sp')") and await p.evaluate('Object.keys(SW.d).length === 0') and await p.evaluate("localStorage.getItem('dingus.sp.last')") is None)
    await p.evaluate("swSave({ on: true, re: 'gone-token', ac: '', exp: 0, at: 1 }); window.__mode.sp = 'gone'; { const f = window.fetch; window.fetch = (u, o) => /api\\/token/.test(u) ? Promise.resolve(new Response('{\"error\":\"invalid_grant\"}', { status: 400 })) : f(u, o); }"); await review(p); await wait(p, 2); await sheet(p); ok('a sign-in that ran out is thrown away', 'has run out' in await p.inner_text('#sheet') and 'gone-token' not in await p.evaluate("localStorage.getItem('dingus.sp')")); await p.context.close()
async def crafted(b, go):
    print('A backup made to do harm')
    X = '<img src=x onerror="window.__x=1">'; T = s_(2026, 12, 23, 23, 45); sd = seed({**{k: {'on': True, 'u': X} for k in ALL if k != 'late'}, 'late': True, 'contact': X})
    sd[U + '/hobby'] = {'s': {k: {'at': X if k == 'cc' else ms(2026, 12, 24), 'from': X, 'to': X, 'u': X, 'r': {'r': X, 'was': X, 't': T}} for k in ALL if k != 'late'}, 'life': json.dumps({'n': X, 'sec': X, 'from': X, 'to': X, 'y': [[X, X]], 'top': [[X, X, X]]})}
    sd[U + '/hobby/months/2026-12'] = {'sp': json.dumps({'a': [X], 'n': [X], 'p': [[T, X, 0, 0], [T + 5, 100, 0, 0]]}), 'cc': json.dumps([[T, X, X, X]]), 'od': json.dumps([[T, X, X]]), 'cf': json.dumps([[T, 1, X]]), 'lx': json.dumps([['2026-12-23', X, X, X, X], ['2026-12-22', X, 2001, 9, 0]]), 'yt': json.dumps([X, T])}
    p = await go(b, LAPTOP, sd, NOW, extra=NET); await review(p); await wait(p, 5); await review(p, 'patterns'); await sheet(p); await p.wait_for_timeout(300); ok('nothing in it runs', not await p.evaluate('window.__x') and not await p.query_selector('img[src=x]')); n = await net(p); ok('a made-up name can’t change the address asked', all(x['u'].startswith('https://api.listenbrainz.org/1/user/') and not set('<>\" ') & set(x['u']) for x in n), n); await p.context.close()
async def russianly(b, go):
    print('In Russian, and small')
    M = {U + '/hobby': {'s': {k: {'at': ms(2026, 12, 24, 12), 'u': 'x', 'from': '2026-09-01', 'to': '2026-12-24'} for k in ('lb', 'cc', 'od', 'cf', 'lx', 'yt', 'sp')}, 'life': json.dumps({'n': 184000, 'sec': 36000000, 'from': '2015-01-02', 'to': '2026-12-20', 'y': [[str(y), 3e6 + y] for y in range(2015, 2027)], 'top': [['Queen', 1, 1], ['A Very Long Orchestra Name With The Philharmonia Of Somewhere', 1, 1]]})}}
    for nm, size, kw in (('phone', PHONE, {'native': True, 'extra': PHONEX}), ('laptop', LAPTOP, {'extra': NET + "localStorage.setItem('dingus.aw', '{\"on\":true}'); localStorage.setItem('dingus.sp', '{\"on\":true}');"}), ('small phone', (320, 640), {'native': True, 'extra': PHONEX})):
        for ru in (True, False):
            H = json.loads(json.dumps(ALL)); H['lb']['u'] = 'x'; sd = {**seed(H), **json.loads(json.dumps(M))}; tag = nm + (' ru' if ru else '')
            p = await go(b, size, sd, NOW, ru=ru, **kw); await p.evaluate("(() => { const d = window.__data.get('data/users/u123/hobby'); for (const k in d.s) d.s[k].at = 1; window.__notify(); hobbySync(); })()"); await review(p); await wait(p, 30)
            ru and await russian(p, '#app', 'Review, ' + tag); await layout(p, 'Review ' + tag); await p.evaluate("document.querySelector('.hob').scrollIntoView({block: 'start'})"); SHOTS and await shot(p, 'hobby_rv_' + tag.replace(' ', '_')); await p.click('.hoblife summary'); await tick(p, 200); await layout(p, 'all your music ' + tag)
            await review(p, 'patterns'); ru and await russian(p, '#app', 'Patterns, ' + tag); await layout(p, 'Patterns ' + tag); await sheet(p); ru and await russian(p, '#sheet', 'the switches, ' + tag); await layout(p, 'the switches ' + tag); SHOTS and await shot(p, 'hobby_set_' + tag.replace(' ', '_'))
            for k in ('sp', 'yt'): await p.evaluate(f"hbImpOpen('{k}')"); await tick(p, 400); ru and await russian(p, '#sheet', k + ' file, ' + tag); await layout(p, k + ' file ' + tag)
            await p.context.close()
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); go = peek('hobby'); only = [a for a in sys.argv[1:] if a != 'shots']
        for f in (off, names, sync, broken, phone, files, laptop, spotify, crafted, russianly):
            if not only or f.__name__ in only: await f(b, go)
        await b.close()
    finish()
asyncio.run(main())
