"""The Music card and its screen: off until switched on, Spotify's lists, the saved copy, signing in and renewing, and everything that
can go wrong (Premium ended, sign-in run out, too many questions, odd names). Spotify is made up here, so nothing real is asked.
Usage: python3 test/music.py [off normal words tokens trouble gone kept phone looks] [shots]"""
import asyncio, datetime, json, sys
from kit import *
SHOTS = 'shots' in sys.argv
NOW = datetime.datetime(2026, 12, 24, 12, 10)
UID = U.split('/')[-1]
NAMES = [('Roygbiv', 'Boards of Canada'), ('Weird Fishes / Arpeggi', 'Radiohead'), ('Группа крови', 'Кино'), ('Teardrop', 'Massive Attack, Elizabeth Fraser'), ('A Song With a Really Rather Long Name (Live at the Royal Albert Hall, 2019 Remaster)', 'An Orchestra With a Long Name'), ('Midnight City', 'M83')]
def song(i, **k):
    n, a = NAMES[i % len(NAMES)]
    return {**{'id': f'id{i}', 'name': n, 'artists': [{'name': x} for x in a.split(', ')], 'album': {'name': 'Al', 'images': [{'url': f'https://i.scdn.co/image/c{i % 6}x{w}', 'width': w, 'height': w} for w in (640, 300, 64)]}, 'external_urls': {'spotify': f'https://open.spotify.com/track/t{i}'}}, **k}
def played(n, now=NOW, step=47):  # played_at is in UTC, as Spotify sends it
    return {'items': [{'played_at': (now.astimezone(datetime.timezone.utc) - datetime.timedelta(minutes=12 + step * i)).strftime('%Y-%m-%dT%H:%M:%S.000Z'), 'track': song(i)} for i in range(n)]}
def top(n=50, name=''): return {'items': [song(i + 1, **({'name': f'{name} {i + 1}'} if name else {})) for i in range(n)]}
FINE = {'recent': played(50), 'short_term': top(50, 'Month song'), 'medium_term': top(), 'long_term': top(50, 'Year song')}
NET = """window.__net = []; window.__D = %s; window.__say = {}; window.__tok = { access_token: 'AAA', refresh_token: 'RRR', expires_in: 3600 }; { const real = window.fetch;
  const J = (x, status = 200, headers = {}) => new Response(typeof x === 'string' ? x : JSON.stringify(x), { status, headers });
  window.fetch = async (u, o = {}) => { u = String(u); if (!/spotify/.test(u)) return real(u, o);
    const k = /api\\/token/.test(u) ? 'token' : /recently-played/.test(u) ? 'recent' : (u.match(/time_range=(\\w+)/) || [])[1] || '?';
    window.__net.push({ k, u, at: Date.now(), auth: (o.headers || {}).Authorization || '', b: String(o.body || ''), cred: o.credentials }); await new Promise(r => setTimeout(r, 20));
    let m = window.__say[k] || (k !== 'token' && window.__say.api); if (Array.isArray(m) && Array.isArray(m[0])) m = m.length > 1 ? m.shift() : m[0];
    if (m === 'down') throw new TypeError('Failed to fetch'); if (m && m !== 'ok') return J(m[1], m[0], m[2] || {});
    return J(k === 'token' ? window.__tok : window.__D[k]); }; }
"""
ERR = lambda status, message, **k: {'error': {'status': status, 'message': message, **k}}
SIGNED = {'on': True, 'id': 'a' * 32, 'who': UID, 're': 'R0', 'ac': 'A0', 'exp': ms(2026, 12, 24, 13), 'at': ms(2026, 12, 1)}
def start(sp=SIGNED, say=None, d=None, last=None, more=''):
    return NET % json.dumps(FINE if d is None else {**FINE, **d}) + (f"window.__say = {json.dumps(say)};" if say else '') + (f"localStorage.setItem('dingus.sp', {json.dumps(json.dumps(sp))});" if sp else '') + (f"localStorage.setItem('dingus.sp.last', {json.dumps(json.dumps(last))});" if last else '') + more
def rows(n, t0=NOW, name='Kept song'): return [{'t': int(t0.timestamp()) - 600 * i, 'a': 'Queen', 'n': f'{name} {i}', 'u': f'https://open.spotify.com/track/k{i}', 'i': f'https://i.scdn.co/image/c{i % 6}x300'} for i in range(n)]
LAST = {'v': 1, 'who': UID, 'd': {'recent': {'at': ms(2026, 12, 23, 9), 'L': rows(9, NOW - datetime.timedelta(days=1))}, 'medium_term': {'at': ms(2026, 12, 23, 9), 'L': [{k: v for k, v in r.items() if k != 't'} for r in rows(9, name='Kept top')]}}}
seed = lambda **k: {U + '/planner': planner(**k)}
net = lambda p, k='': p.evaluate("k => window.__net.filter(x => !k || x.k === k)", k)
store = lambda p, k='dingus.sp': p.evaluate("k => JSON.parse(localStorage.getItem(k) || 'null')", k)
async def wait(p, s=3):
    for _ in range(s * 2): await p.clock.run_for(500); await p.wait_for_timeout(30)
BAD = []
def covers(b):  # made-up covers for every page, so nothing is asked of Spotify and the pictures show what they'd look like
    C, real = ['#d98e4a,#7a2f3b', '#4a90a4,#1c2b4a', '#c0392b,#2b0f0f', '#8e6bbf,#241a3f', '#7fae6b,#1f3a2d', '#e0a3c2,#5a2a6b'], b.new_context
    async def give(r):
        if BAD: return await r.abort()
        i = int(r.request.url.split('/c')[-1][0]); a, d = C[i].split(',')
        await r.fulfill(content_type='image/svg+xml', body=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30"><rect width="30" height="30" fill="{d}"/><circle cx="{8 + i * 3}" cy="12" r="9" fill="{a}"/><path d="M0 {22 - i}L30 {16 + i}V30H0z" fill="{a}" opacity=".55"/></svg>')
    async def ctx(**k): c = await real(**k); await c.route('**/*scdn.co/**', give); return c
    b.new_context = ctx
HOME = "(() => { swLeave = u => { window.__left = u; }; HB.spBack = () => ({ ok: true, uri: 'https://swaggage.github.io/vasek/' }); })()"  # as if this were the real website
async def openit(p, tab='recent'): await p.evaluate(f"mscOpen('{tab}')"); await wait(p, 2)
async def touch(p): await p.evaluate("USED = Date.now()")
ask = lambda L: [x['k'] for x in L]

async def off(b, go):
    print('Off until switched on')
    for nm, size, kw in (('laptop', LAPTOP, {}), ('phone', PHONE, {'native': True})):
        p = await go(b, size, seed(), NOW, extra=start(None), **kw); await wait(p); await p.evaluate("lifeGo('review')"); await wait(p, 1); await p.evaluate(HOME); ok(nm + ': no card and nothing asked', not await p.query_selector('.msc') and not await net(p)); ok(nm + ': nothing kept', await store(p) is None and await store(p, 'dingus.sp.last') is None)
        await p.evaluate("openSheet('hob')"); await tick(p, 400); ok(nm + ': the switch is off', await p.evaluate("!document.querySelector('#sw-on').checked")); await p.click('label.tog:has(#sw-on)'); await tick(p, 400); t = await p.inner_text('#sheet')
        if nm == 'phone': ok('phone: says its own lists need a browser', 'only show in a browser' in t and not await p.query_selector('#sw-id'), t[:900])
        else: ok('laptop: steps, dates and rules', all(x in t for x in ('Create app', 'Redirect URI', '07/01/2027', 'non-commercial', 'up to 5 people', '30 days')), t)
        await layout(p, nm + ' settings'); await p.evaluate("closeSheet(); tabGo('home')"); await wait(p, 1); ok(nm + ': the card says what to do next', await p.query_selector('.msc .msnote .btn')); ok(nm + ': still nothing asked', not await net(p)); await layout(p, nm + ' first card')
        await p.evaluate("openSheet('hob')"); await tick(p, 300); await p.click('label.tog:has(#sw-on)'); await tick(p, 300); await p.evaluate("closeSheet()"); await tick(p, 300); ok(nm + ': off again, and gone', not await p.query_selector('.msc')); await p.context.close()
async def normal(b, go):
    print('Everything working')
    for nm, size in (('phone', PHONE), ('laptop', LAPTOP)):
        p = await go(b, size, seed(), NOW, extra=start()); await wait(p); n = await net(p); ok(nm + ': two questions, once each', sorted(ask(n)) == ['medium_term', 'recent'], ask(n))
        ok(nm + ': the exact addresses, no cookies', {x['u'] for x in n} == {'https://api.spotify.com/v1/me/player/recently-played?limit=50', 'https://api.spotify.com/v1/me/top/tracks?limit=50&time_range=medium_term'} and all(x['cred'] == 'omit' for x in n), n)
        t = await p.inner_text('.msc'); ok(nm + ': last song, how long ago, three top tracks', 'Roygbiv' in t and 'Played 12 min ago' in t and 'Top tracks, 6 months' in t and await p.evaluate("document.querySelectorAll('.msc .swl li').length") == 3, t)
        ok(nm + ': everything on the card links to Spotify', await p.evaluate("[...document.querySelectorAll('.msc a')].length === 4 && [...document.querySelectorAll('.msc a')].every(a => a.href.startsWith('https://open.spotify.com/track/') && a.rel.includes('noopener') && a.target === '_blank')"))
        ok(nm + ': covers load late and quietly', await p.evaluate("[...document.querySelectorAll('.msart img')].every(i => i.loading === 'lazy' && i.referrerPolicy === 'no-referrer') && document.querySelectorAll('.msart img').length === 4")); await layout(p, nm + ' card'); await small(p, '.msc button, .msc a', nm + ' card'); await p.evaluate("document.querySelector('.msc').scrollIntoView({block:'center'})"); SHOTS and await shot(p, 'music_card_' + nm)
        await p.click('.msc h3'); await tick(p, 300); ok(nm + ': tapping anywhere on it opens the screen', await p.evaluate("S.sheet === 'music'")); await p.evaluate('closeSheet()'); await tick(p, 400); await p.evaluate("(() => { const a = document.querySelector('.msc a'); a.addEventListener('click', e => e.preventDefault(), { once: true }); a.click(); })()"); await tick(p, 300); ok(nm + ': a link opens only Spotify', await p.evaluate('!S.sheet')); await p.click('.msc .msb'); await wait(p, 1); t = await p.inner_text('#sheet'); ok(nm + ': tapping it opens Recent', await p.evaluate("S.sheet === 'music' && document.querySelectorAll('#sheet .swl li').length === 50") and 'Today' in t and 'Yesterday' in t and '11:58' in t, t[:500]); ok(nm + ': says what’s missing', 'only gives the last 50' in t and 'Podcasts aren’t included' in t); ok(nm + ': not asked again', len(await net(p)) == 2); await layout(p, nm + ' recent'); SHOTS and await shot(p, 'music_recent_' + nm)
        await p.click('[data-act=msc-tab][data-v=top]'); await wait(p, 1); ok(nm + ': six months first', await p.get_attribute('[data-act=msc-per][data-v=medium_term]', 'aria-pressed') == 'true' and await p.evaluate("document.querySelectorAll('#sheet .swl li').length") == 50); await small(p, '#sheet button, #sheet .swl a', nm + ' screen'); await layout(p, nm + ' top'); SHOTS and await shot(p, 'music_top_' + nm)
        for k, w, say in (('short_term', 'Month song 1', 'last 4 weeks'), ('long_term', 'Year song 1', 'about the last year')): await p.click(f'[data-act=msc-per][data-v={k}]'); await wait(p, 2); t = await p.inner_text('#sheet'); ok(f'{nm}: {k}', w in t and say in t and ask(await net(p)).count(k) == 1, t[:400])
        await p.click('[data-act=msc-per][data-v=short_term]'); await wait(p, 1); ok(nm + ': going back asks nothing', len(await net(p)) == 4); await p.click('[data-act=msc-now]'); await wait(p, 1); ok(nm + ': Refresh asks for just this list', ask(await net(p))[4:] == ['short_term'])
        await p.evaluate("closeSheet(); lifeGo('review')"); await wait(p, 1); ok(nm + ': also in Review', 'Roygbiv' in await p.inner_text('.msc')); await layout(p, nm + ' Review')
        s = json.dumps(await data(p)) + json.dumps(await p.evaluate('bkGather()')); ok(nm + ': never in the account or a backup, never counted', 'Roygbiv' not in s and 'R0' not in s and 'AAA' not in s and await p.evaluate('hbMusic().length === 0')); await p.context.close()
    p = await go(b, LAPTOP, seed(), NOW, extra=start()); await wait(p); n = len(await net(p)); await p.clock.run_for(20 * 60000); await wait(p, 2); ok('left alone for twenty minutes: not one more question', len(await net(p)) == n, ask(await net(p))); await p.evaluate("USED = Date.now(); render()"); await wait(p, 2); ok('touched again: recent songs only', ask(await net(p))[n:] == ['recent'], ask(await net(p))[n:]); await p.context.close()
    summer = datetime.datetime(2026, 7, 10, 12, 10); p = await go(b, PHONE, seed(), summer, extra=start({**SIGNED, 'exp': ms(2026, 7, 10, 13), 'at': ms(2026, 7, 1)}, d={'recent': {'items': [{'played_at': '2026-07-10T10:30:00.000Z', 'track': song(0)}, {'played_at': '2026-07-09T23:15:00Z', 'track': song(1)}]}})); await wait(p); await openit(p); t = await p.inner_text('#sheet'); ok('UTC becomes UK summer time, and the right day', '11:30' in t and '00:15' in t and 'Yesterday' not in t, t); ok('fewer than 50 is explained', 'everything Spotify gave: 2 songs' in t, t); await p.context.close()
async def words(b, go):
    print('Missing and nasty things')
    X = '<img src=x onerror="window.__x=1">'; bad_ = song(0, name=X, artists=[{'name': '"><script>window.__x=2</script>'}], external_urls={'spotify': 'javascript:window.__x=3'}, album={'images': [{'url': 'https://i.scdn.co/a" onerror="window.__x=4', 'width': 300}]})
    bare = {'name': 'Bare song'}; p = await go(b, PHONE, seed(), NOW, extra=start(d={'recent': {'items': [{'played_at': '2026-12-24T12:00:00Z', 'track': bad_}, {'played_at': '2026-12-24T11:00:00Z', 'track': bare}, {'played_at': 'junk', 'track': song(2)}, None]}, 'medium_term': {'items': [bad_, bare, song(3, external_urls={})]}})); await wait(p); t = await p.inner_text('.msc')
    ok('shown as text', X in t and 'Bare song' in t, t); await openit(p); ok('a song with no link is a row, not a link', await p.evaluate("document.querySelectorAll('#sheet .swl li').length === 2 && !document.querySelector('#sheet .swl a')")); await openit(p, 'top'); ok('nothing in a name runs', not await p.evaluate('window.__x') and not await p.query_selector('img[src=x], .msart img[onerror]')); await layout(p, 'nasty names'); await p.context.close()
    p = await go(b, PHONE, seed(), NOW, extra=start(d={k: {'items': []} for k in FINE})); await wait(p); t = await p.inner_text('.msc'); ok('no plays yet, on the card', 'Nothing played yet' in t, t); await openit(p); ok('and on the screen', 'Nothing here yet' in await p.inner_text('#sheet')); await layout(p, 'no plays'); SHOTS and await shot(p, 'music_empty'); await openit(p, 'top'); ok('no top tracks yet', 'listened for a while' in await p.inner_text('#sheet')); await p.context.close()
    BAD.append(1); p = await go(b, PHONE, seed(), NOW, extra=start()); await wait(p); BAD.clear(); ok('covers that don’t load leave a note, not a broken picture', await p.evaluate("!document.querySelector('.msc img') && !!document.querySelector('.msc .msart svg')")); errors[:] = [e for e in errors if 'Failed to load resource' not in e]; await p.context.close()
async def tokens(b, go):
    print('Signing in and staying signed in')
    p = await go(b, LAPTOP, seed(), NOW, extra=start(None)); await p.evaluate(HOME); await p.evaluate("swSave({ on: true }); openSheet('hob')"); await tick(p); ok('shows the exact address to register', 'https://swaggage.github.io/vasek/' in await p.inner_text('#sheet code'))
    await p.fill('#sw-id', 'A' * 32); await p.click('[data-act=sw-go]'); await tick(p, 500); u = await p.evaluate("Object.fromEntries(new URL(window.__left).searchParams)"); ok('PKCE, two permissions, no secret', u['code_challenge_method'] == 'S256' and u['response_type'] == 'code' and u['scope'] == 'user-read-recently-played user-top-read' and u['redirect_uri'] == 'https://swaggage.github.io/vasek/' and len(u['code_challenge']) == 43 and 'secret' not in json.dumps(u), u); await p.context.close()
    p = await go(b, LAPTOP, seed(), NOW, extra=start(None, more="localStorage.setItem('dingus.sp', '{\"on\":true}');")); await p.evaluate("(() => { HB.spBack = () => ({ ok: false, uri: 'http://127.0.0.1:8000/vasek/' }); openSheet('hob'); })()"); await tick(p); t = await p.inner_text('#sheet'); ok('“localhost” is caught before Spotify refuses it', 'refuses “localhost”' in t and 'http://127.0.0.1:8000/vasek/' in t and not await p.query_selector('[data-act=sw-go]'), t[:1500]); await p.context.close()
    old = {**SIGNED, 'ac': '', 'exp': 0}
    for nm, tok, want in (('a new one replaces the old', {'access_token': 'A1', 'refresh_token': 'R1', 'expires_in': 3600}, 'R1'), ('none sent keeps the old', {'access_token': 'A1', 'expires_in': 3600}, 'R0'), ('an empty one keeps the old', {'access_token': 'A1', 'refresh_token': '', 'expires_in': 3600}, 'R0')):
        p = await go(b, LAPTOP, seed(), NOW, extra=start(old, more=f'window.__tok = {json.dumps(tok)};')); await wait(p); c = await store(p); n = await net(p); ok('renewing: ' + nm, c['re'] == want and c['ac'] == 'A1' and ask(n).count('token') == 1 and n[1]['auth'] == 'Bearer A1', c); ok('and the day you signed in doesn’t move', c['at'] == SIGNED['at']); ok('no secret is sent', 'secret' not in n[0]['b'] and 'client_id=' in n[0]['b'], n[0]); await p.context.close()
    p = await go(b, LAPTOP, seed(), NOW, extra=start(say={'recent': [[401, ERR(401, 'The access token expired')], [200, played(3)]]})); await wait(p); ok('a pass that stopped early is renewed once', ask(await net(p))[:3] == ['recent', 'token', 'recent'] and 'Roygbiv' in await p.inner_text('.msc'), ask(await net(p))); await p.context.close()
    p = await go(b, LAPTOP, seed(), NOW, extra=start(old, say={'token': [400, {'error': 'invalid_grant', 'error_description': 'Refresh token expired'}]}, last=LAST)); await wait(p); c = await store(p); t = await p.inner_text('.msc'); ok('run out: thrown away and not tried again', not c['re'] and not c['ac'] and c['dead'] is True and ask(await net(p)) == ['token'], [c, ask(await net(p))]); ok('and it offers to reconnect, still showing songs', 'Reconnect Spotify' in t and 'Kept song 0' in t, t); await layout(p, 'run out')
    await p.evaluate('render()'); await wait(p); ok('no more questions', len(await net(p)) == 1); await p.evaluate(HOME); await p.click('.msc [data-act=sw-re]'); await tick(p, 500); ok('one tap goes to Spotify’s sign-in', 'accounts.spotify.com/authorize' in await p.evaluate('window.__left')); await p.context.close()
    p = await go(b, LAPTOP, seed(), NOW, extra=start(old, say={'token': [503, 'busy']}, last=LAST)); await wait(p); ok('trouble at Spotify doesn’t sign you out', (await store(p))['re'] == 'R0' and 'having trouble' in await p.inner_text('.msc')); await p.context.close()
    for days_, warn in ((160, False), (170, True)): p = await go(b, PHONE, seed(), NOW, extra=start({**SIGNED, 'at': ms(2026, 12, 24) - days_ * 86400000})); await wait(p); t = await p.inner_text('.msc'); ok(f'{days_} days in: ' + ('a gentle warning' if warn else 'no warning'), ('sign in again by 03/01/2027' in t) == warn, t); warn and await layout(p, 'the warning'); await p.context.close()
    p = await go(b, LAPTOP, seed(), NOW, extra=start({**SIGNED, 'who': 'someone-else'}, last={**LAST, 'who': 'someone-else'})); await wait(p); ok('another person’s Spotify never shows', not await p.query_selector('.msc') and not await net(p)); await p.context.close()
async def trouble(b, go):
    print('Too many questions')
    p = await go(b, LAPTOP, seed(), NOW, extra=start(say={'recent': [[429, ERR(429, 'Too many requests'), {'Retry-After': '2'}], [200, played(3)]]})); await wait(p, 6); n = [x['at'] for x in await net(p, 'recent')]; ok('a short wait is waited out', len(n) == 2 and n[1] - n[0] >= 2000 and 'Roygbiv' in await p.inner_text('.msc'), n); await p.context.close()
    p = await go(b, LAPTOP, seed(), NOW, extra=start(say={'api': [429, ERR(429, 'Too many requests'), {'Retry-After': '1'}]}, last=LAST)); await wait(p, 12); ok('three goes at most', len(await net(p)) == 3, ask(await net(p))); await p.context.close()
    for nm, body, head, say, until in (('a long wait', ERR(429, 'Too many requests'), {'Retry-After': '1800'}, 'asked Dingus to wait. It can try again after 12:40', 1800), ('no time given', ERR(429, 'Too many requests'), {}, 'after 13:10', 3600), ('limit reached', ERR(429, 'Too many requests', reason='QUOTA_EXCEEDED'), {'Retry-After': '5'}, 'reached Spotify’s limit', 5), ('limit reached, no time given', ERR(429, 'Too many requests', reason='QUOTA_EXCEEDED'), {}, 'reached Spotify’s limit for your app, so Dingus has stopped asking until 25/12 00:10', 43200)):
        p = await go(b, PHONE, seed(), NOW, extra=start(say={'api': [429, body, head]}, last=LAST)); await p.clock.run_for(200); await p.wait_for_timeout(80); t = await p.evaluate("(mscNote('recent', mscFrom('recent')) || {}).t || ''") if until == 5 else await p.inner_text('.msc'); ok(nm + ': asked once', len(await net(p)) == 1, ask(await net(p)))
        if until > 5:
            ok(nm + ': says so and keeps the songs', say in t and 'Kept song 0' in t, t); await openit(p); await p.click('[data-act=msc-now]'); await wait(p, 1); ok(nm + ': pressing Refresh doesn’t break the wait', len(await net(p)) == 1); await layout(p, nm); c = await store(p); ok(nm + ': remembered after closing', abs(c['until'] - ms(2026, 12, 24, 12, 10) - until * 1000) < 15000, c)
            await p.evaluate("closeSheet(); window.__say = {}"); await p.clock.fast_forward((until + 20) * 1000); await touch(p); await p.evaluate('render()'); await wait(p, 2); ok(nm + ': carries on afterwards', 'Roygbiv' in await p.inner_text('.msc'), ask(await net(p)))
        await p.context.close()
    p = await go(b, LAPTOP, seed(), NOW, extra=start(say={'api': 'down'}, last=LAST)); await wait(p); t = await p.inner_text('.msc'); ok('no answer: songs stay', 'Couldn’t reach Spotify' in t and 'Kept song 0' in t, t); await p.context.close()
    p = await go(b, LAPTOP, seed(), NOW, extra=start(say={'api': [200, '<html>']})); await wait(p); ok('nonsense is not a crash', 'doesn’t understand' in await p.inner_text('.msc')); await p.context.close()
    p = await go(b, LAPTOP, seed(), NOW, extra=start(say={'medium_term': [403, ERR(403, 'Insufficient client scope')]})); await wait(p); ok('signed in before top tracks existed: recent songs still work', 'Roygbiv' in await p.inner_text('.msc') and 'Premium' not in await p.inner_text('.msc')); await openit(p, 'top'); ok('and Top tracks says to sign in again', 'Sign in again to let Dingus see your top tracks' in await p.inner_text('#sheet')); await p.context.close()
async def gone(b, go):
    print('Premium ended')
    NO = {'api': [403, ERR(403, 'Active premium subscription required for the owner of the app.')]}
    for nm, size, ru in (('phone', PHONE, False), ('laptop', LAPTOP, False), ('phone ru', PHONE, True)):
        p = await go(b, size, seed(), NOW, extra=start(say=NO, last=LAST), ru=ru); await wait(p); t = await p.inner_text('.msc'); ok(nm + ': calm, and the songs stay', ('Нужен' in t or 'нужен' in t if ru else 'Spotify Premium required for live sync — showing saved tracks' in t) and 'Kept song 0' in t and 'Kept top 0' in t, t); ok(nm + ': asked once', len(await net(p)) == 1, ask(await net(p))); await layout(p, nm + ' card, Premium ended'); await p.evaluate("document.querySelector('.msc').scrollIntoView({block:'center'})"); SHOTS and await shot(p, 'music_gone_card_' + nm.replace(' ', '_'))
        await openit(p); t = await p.inner_text('#sheet'); ok(nm + ': nine saved songs', await p.evaluate("document.querySelectorAll('#sheet .swl li').length") == 9 and ('23/12 09:00' in t), t[:700]); ok(nm + ': the way to the history file', await p.query_selector('#sheet [data-act=msc-file]')); await layout(p, nm + ' screen, Premium ended'); ru and await russian(p, '#sheet', nm); SHOTS and await shot(p, 'music_gone_' + nm.replace(' ', '_'))
        await p.click('#sheet [data-act=msc-file]'); await tick(p, 500); ok(nm + ': opens the import', await p.evaluate("S.sheet === 'hobimp' && S.hbi.k === 'sp'")); await p.context.close()
    p = await go(b, LAPTOP, seed(), NOW, extra=start(say=NO)); await wait(p); t = await p.inner_text('.msc'); ok('no copy: still says why, never blank', 'Spotify Premium required for live sync' in t and 'showing saved' not in t, t); await openit(p, 'top'); ok('and its screen isn’t blank either', 'still work without it' in await p.inner_text('#sheet'))
    await p.evaluate("closeSheet()"); await p.clock.fast_forward(3600000); await touch(p); await p.evaluate('render()'); await wait(p, 1); ok('not asked again the same day', len(await net(p)) == 1); await p.evaluate('window.__say = {}'); await p.clock.fast_forward(24 * 3600000); await touch(p); await p.evaluate('render()'); await wait(p, 2); ok('asked the next day, and back to normal if Premium is', 'Roygbiv' in await p.inner_text('.msc') and not (await store(p))['hold'], await p.inner_text('.msc')); await p.context.close()
    own = {**seed(hob={'sp': {'on': True}}), U + '/hobby': {'s': {'sp': {'from': '2026-09-01', 'to': '2026-12-24'}}}, U + '/hobby/months/2026-12': {'sp': json.dumps({'a': ['Own artist'], 'n': ['Own song', 'Own other'], 'p': [[ms(2026, 12, 24, 9) // 1000 + 300 * i, 200, 0, i % 2 if i < 4 else 0] for i in range(8)]})}}
    p = await go(b, PHONE, own, NOW, extra=start(say=NO, last=LAST)); await wait(p, 6); await p.evaluate("hobbyWake(); render()"); await wait(p, 2); t = await p.inner_text('.msc'); ok('your own newer history takes over from the copy', 'Own song' in t and 'Your history' in t and 'Premium' in t, [t, await p.evaluate('hbMusic().length')]); await p.context.close()
async def kept(b, go):
    print('The saved copy')
    p = await go(b, LAPTOP, seed(), NOW, extra=start()); await wait(p); x = await store(p, 'dingus.sp.last'); ok('one copy, for this account only', x['who'] == UID and set(x['d']) == {'recent', 'medium_term'} and len(x['d']['recent']['L']) == 50); ok('only what’s shown is in it', set(x['d']['recent']['L'][0]) == {'t', 'a', 'n', 'u', 'i'})
    await p.evaluate("openSheet('hob')"); await tick(p); ok('says what the terms say', 'only short-lived copies' in await p.inner_text('#sheet')); await layout(p, 'settings, signed in'); SHOTS and await shot(p, 'music_settings'); await p.click('[data-act=sw-clear]'); await tick(p); ok('deleted with one tap', await store(p, 'dingus.sp.last') is None and (await store(p))['re'] == 'R0'); await p.click('label.tog:has(#sw-keep)'); await tick(p); await p.evaluate("closeSheet(); mscOpen()"); await wait(p, 1); await p.click('[data-act=msc-now]'); await wait(p, 2); ok('switched off: shown, not saved', len(await net(p)) == 3 and await store(p, 'dingus.sp.last') is None)
    await p.evaluate("openSheet('hob')"); await tick(p); await p.click('label.tog:has(#sw-keep)'); await tick(p); ok('switched on again: saved', await store(p, 'dingus.sp.last')); await p.click('[data-act=sw-off]'); await tick(p); c = await store(p); ok('Disconnect deletes the sign-in and the copy', 're' not in c and await store(p, 'dingus.sp.last') is None and await p.evaluate('Object.keys(SW.d).length === 0')); await p.context.close()
    evil = {'v': 1, 'who': UID, 'd': {'recent': {'at': ms(2026, 12, 23), 'L': [{'t': ms(2026, 12, 23) // 1000, 'n': '<img src=x onerror="window.__x=1">', 'a': {'x': 1}, 'u': 'javascript:1', 'i': 'https://i.scdn.co/"onerror="window.__x=1'}, 5]}, 'medium_term': 'x'}}
    p = await go(b, LAPTOP, seed(), NOW, extra=start(say={'api': 'down'}, last=evil)); await wait(p); await openit(p); ok('a damaged copy does no harm', not await p.evaluate('window.__x') and not await p.query_selector('img[src=x]') and '<img' in await p.inner_text('#sheet')); await p.context.close()
async def phone(b, go):
    print('In the phone app')
    P = "window.__pp = { focus: { on: false, allowed: true }, scroll: { on: false, allowed: true }, spotify: { on: true, installed: true, now: { track: 'Playing <b>now</b>', artist: 'Phone artist', playing: true } } }; { const old = Capacitor.nativePromise; Capacitor.nativePromise = async (p, m, o) => m === 'extras' ? window.__pp : old(p, m, o); }"
    for ru in (False, True):
        p = await go(b, PHONE, seed(), NOW, native=True, ru=ru, extra=start({'on': True}) + P); await wait(p); t = await p.inner_text('.msc'); ok('what’s playing on the phone' + ru * ' ru', 'Playing <b>now</b>' in t and ('Играет на телефоне' if ru else 'Playing on this phone') in t, t); ok('Spotify’s service isn’t asked', not await net(p)); await layout(p, 'phone app' + ru * ' ru'); await openit(p); await layout(p, 'phone app screen' + ru * ' ru'); ru and await russian(p, '#sheet', 'phone app'); await p.context.close()
async def looks(b, go):
    print('In Russian, small, and with motion reduced')
    for nm, size in (('phone', PHONE), ('small phone', (320, 640)), ('laptop', LAPTOP)):
        for ru in (True, False):
            p = await go(b, size, seed(), NOW, ru=ru, still=True, extra=start({**SIGNED, 'at': ms(2026, 12, 24) - 170 * 86400000})); await wait(p); tag = nm + ru * ' ru'; await layout(p, tag); ru and await russian(p, '.msc', tag); await p.evaluate("document.querySelector('.msc').scrollIntoView({block:'center'})"); SHOTS and await shot(p, 'music_' + tag.replace(' ', '_'))
            for t in ('recent', 'top'): await openit(p, t); await layout(p, f'{tag} {t}'); ru and await russian(p, '#sheet', f'{tag} {t}'); SHOTS and await shot(p, f"music_{tag.replace(' ', '_')}_{t}")
            await p.evaluate(HOME); await p.evaluate("openSheet('hob')"); await tick(p); ru and await russian(p, '#sheet', tag + ' settings'); await layout(p, tag + ' settings'); await p.context.close()
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); covers(b); go = peek('music'); only = [a for a in sys.argv[1:] if a != 'shots']
        for f in (off, normal, words, tokens, trouble, gone, kept, phone, looks):
            if not only or f.__name__ in only: await f(b, go)
        await b.close()
    finish()
asyncio.run(main())
