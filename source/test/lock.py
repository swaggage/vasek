"""Money, encrypted and locked: the recovery code on two devices, what's saved online, strays, a new code, turning it off,
starting again, the fingerprint lock and what it hides, and backups with an encrypted Money.
Usage: python3 test/lock.py [code|lock|backup]   (all three without a word; they can run side by side)"""
import asyncio, datetime, json, re, sys
import kit
from kit import *
page_html = (ROOT / 'dist' / 'index.html').read_text(); at = page_html.rindex('}\n</script>')
TEST = ROOT / 'dist' / 'lock-test.html'; TEST.write_text(page_html[:at] + 'window.__e = s => eval(s);\n' + page_html[at:]); kit.URL = TEST.as_uri()  # the same page, with a way to look inside
async def open_app(*a, **k):
    page = await kit.open_app(*a, **k); run = page.evaluate
    async def look(js, arg=None): return await run("([s, a]) => { const r = window.__e(s); return typeof r === 'function' ? r(a) : r; }", [js, arg])
    page.evaluate = look; return page
NOW = datetime.datetime(2026, 12, 24, 12, 0)
SECRETS = ['842.17', '84217', 'Spotify', '1199', 'Tesco', '2210', 'Greggs', 'New laptop', '90000', '3500', '350000', 'pret', 'Zorbo']
def seed(**more):
    d = {U + '/planner': planner(home={'chips': ['left', 'spent', 'bill', 'tasks']}),
        U + '/money': {'bal': {'p': 84217, 'd': '2026-12-22', 'at': ms(2026, 12, 22, 9)}, 'pay': {'d': '2027-01-15', 'p': 350000}, 'learn': {'pret': 'eat'}, 'subNo': {'zorbo': 1},
            'subs': {'s1': {'n': 'Spotify', 'p': 1199, 'cyc': 'm', 'day': 25, 'next': '2026-12-25', 'at': 1}}, 'goals': {'g1': {'n': 'New laptop', 'target': 90000, 'saved': 12500, 'at': 2}}, 'buys': {'b1': {'n': 'Zebra slippers', 'p': 3300, 'd': '2027-03-01', 'at': 3}}},
        U + '/money/months/2026-11': {'tx': {'x1': {'k': 'out', 'p': 2210, 'c': 'groc', 'n': 'Tesco', 'd': '2026-11-21', 'at': ms(2026, 11, 21)}}},
        U + '/money/months/2026-12': {'tx': {'x2': {'k': 'out', 'p': 345, 'c': 'eat', 'n': 'Greggs', 'd': '2026-12-14', 'at': ms(2026, 12, 14)}, 'x3': {'k': 'out', 'p': 610, 'c': 'eat', 'n': 'Greggs', 'd': '2026-12-24', 'at': ms(2026, 12, 24, 9)}}}}
    d.update(more); return d
def money(d): return {k: v for k, v in d.items() if '/money' in k}
def leaks(d): t = json.dumps(money(d), ensure_ascii=False); return [s for s in SECRETS if s in t] + re.findall(r'"(?:bal|pay|tx|p|n)": ?[{\d"]', re.sub(r'"e": ?\{"bal": ?"[^"]+", "pay": ?"[^"]+"|"pay": ?"1\.[^"]*"|"bal": ?"1\.[^"]*"', '', t))
async def sync(a, b):  # what the server does: everything one device saved reaches the other
    await b.evaluate("d => { window.__data.clear(); for (const k in d) window.__data.set(k, d[k]); window.__notify(); }", await data(a)); await tick(b, 300); await b.wait_for_timeout(200); await tick(b, 300)
async def real(page, js, n=60):  # encryption runs in real time, not on the test's clock
    for _ in range(n):
        if await page.evaluate(js): return True
        await page.clock.run_for(120); await page.wait_for_timeout(80)
    return False
async def go(page): await page.evaluate("lifeGo('money')"); await tick(page, 300)
async def view(page): return await page.evaluate("JSON.stringify([S.money, S.mtx], (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v)")
async def turn_on(page):  # the whole set-up on one device; gives the code back
    await go(page); await page.click('.lkc [data-act=lk-open]'); await tick(page); await page.click('[data-act=lk-make]')
    ok('a code is shown', await real(page, "!!document.querySelector('.lkcode')")); code = ''.join((await page.inner_text('.lkcode')).split()).replace('-', '')
    code = '-'.join(code[i:i + 4] for i in range(0, 16, 4)); await page.click('[data-act=lk-saved]')
    ok('then it asks for a test', await real(page, "!!document.querySelector('[data-act=lk-type]')")); return code
async def type_code(page, code):
    await page.fill('#lk-in', code); await page.click('[data-act=lk-go]')
ON = "vlOn() && !!S.money && S.mtxLoaded && S.sheet !== 'mlock'"
async def one_device(page):
    code = await turn_on(page); await page.click('[data-act=lk-type][data-v=one]'); await tick(page, 200); await type_code(page, code); ok('encrypted on one device', await real(page, ON), await page.evaluate("JSON.stringify([S.lk, S.sheet])")); return code

async def part_code(b):
    print('Setting it up on the phone, then the laptop')
    a = await open_app(b, PHONE, seed(), NOW); await go(a); before = await view(a); plain = money(await data(a))
    await shot(a, 'lock_card_p'); await layout(a, 'Money with the offer, phone'); await a.click('.lkc [data-act=lk-open]'); await tick(a); await shot(a, 'lock_intro_p'); await layout(a, 'the explanation, phone')
    await a.evaluate('closeSheet()'); await tick(a); code = await turn_on(a); await shot(a, 'lock_try_p'); await layout(a, 'try the code, phone')
    ok('the code has 16 clear characters', re.fullmatch(r'[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}', code), code)
    d = await data(a); lk = d[U + '/money']['lock']; ok('nothing is encrypted yet', not lk['on'] and all(d[U + '/money'].get(k) == plain[U + '/money'][k] for k in ('bal', 'pay', 'subs', 'goals')) and 'e' not in d[U + '/money'])
    ok('the code itself is saved nowhere', code.replace('-', '') not in json.dumps(d).replace('-', '') and code.replace('-', '') not in await a.evaluate("JSON.stringify(localStorage) + JSON.stringify(S.lk)"))
    l = await open_app(b, LAPTOP, d, NOW); await go(l); await shot(l, 'lock_card_l'); await layout(l, 'the code card, laptop'); ok('the laptop asks for the code', 'Type the recovery code you made on your other device' in await l.inner_text('.lkc'))
    await l.click('.lkc [data-act=lk-type]'); await tick(l); await l.fill('#lk-in', 'ABCD'); await l.evaluate('window.__notify()'); await tick(l, 300); ok('a change arriving doesn’t interrupt typing', await l.evaluate("document.activeElement.id === 'lk-in' && document.activeElement.value === 'ABCD'")); await type_code(l, 'ABCD-EFGH'); await real(l, "!!document.querySelector('.lkerr')"); ok('a short code is explained', 'This has 8' in await l.inner_text('.lkerr'), await l.inner_text('.lkerr'))
    wrong = ('1' if code[0] != '1' else '2') + code[1:]; await type_code(l, wrong); await real(l, "document.querySelector('.lkerr') && /right code/.test(document.querySelector('.lkerr').innerText)")
    ok('a wrong code changes nothing', 'isn’t the right code' in await l.inner_text('.lkerr') and money(await data(l)) == money(d)); await shot(l, 'lock_type_l'); await layout(l, 'typing the code, laptop')
    await l.evaluate("window.__txFail = true"); await type_code(l, code); await real(l, "document.querySelector('.lkerr') && /internet/.test(document.querySelector('.lkerr').innerText)"); ok('no connection half-way changes nothing', money(await data(l)) == money(d) and not await l.evaluate('!!vlKey()')); await l.evaluate("window.__txFail = false")
    cyr = code.translate(str.maketrans('ABEKMHPCTYX', 'АВЕКМНРСТУХ')).replace('-', ' ').lower(); await type_code(l, cyr); ok('the right code encrypts it (typed small, with spaces, on a Russian keyboard)', await real(l, ON), await l.evaluate("JSON.stringify(S.lk)"))
    e = await data(l); ok('nothing readable is saved online', not leaks(e), leaks(e)); ok('the readable copy is gone', not any(k in e[U + '/money'] for k in ('bal', 'pay', 'subs', 'learn', 'goals', 'subNo', 'buys')) and not any('tx' in v for k, v in e.items() if '/months/' in k), e[U + '/money'].keys())
    sizes = {len(x) for k, v in e.items() if '/months/' in k for x in v['e'].values()}; ok('amounts can’t be told from the length', len(sizes) == 1, sizes)
    ok('the laptop shows the same as before', await view(l) == before, (before, await view(l))); cp = await l.evaluate("(async () => { const db = await cpDB(); return (await cpReq(db, 'copy', 'readonly', s => s.getAll())).map(x => x.why); })()"); ok('a safety copy was made first', cp and set(cp) == {'before'}, cp)
    await sync(l, a); await real(a, ON); ok('the phone opens it by itself', await view(a) == before, await view(a)); await a.evaluate('closeSheet()'); await go(a); await shot(a, 'lock_on_p'); ok('no more offers', not await a.query_selector('.lkc'))
    ok('the key can’t be read out', await a.evaluate("(async () => { const K = vlKey(); for (const k of [K.enc, K.mac]) try { await crypto.subtle.exportKey('raw', k); return false; } catch (e) {} return true; })()"))
    p2 = await a.context.new_page(); p2.on('pageerror', lambda x: errors.append(str(x))); await p2.clock.install(time=NOW); await p2.add_init_script('window.__VASEK_START="home"; window.__SEED=' + json.dumps(await data(a)) + ';' + MOCK); await p2.goto(kit.URL); await p2.clock.run_for(4600)
    ok('opened again tomorrow, it needs no code', await p2.wait_for_function("window.__e && __e('!!S.money && S.mtxLoaded && M().bal && M().bal.p === 84217')", polling=100) is not None); await p2.close()
    print('Using it')
    await a.evaluate("putTx('n1', { k: 'out', p: 777, c: 'groc', n: 'Zorbo', d: '2026-12-24', at: Date.now() }); saveMoney({ learn: { zorbo: 'groc' }, goals: { g1: { saved: 15000 } } })"); ok('a new entry shows at once', await a.evaluate("S.mtx['2026-12'].n1.p === 777"))
    await l.evaluate("putTx('n2', { k: 'out', p: 888, c: 'eat', n: 'Pret', d: '2026-12-24', at: Date.now() }); dropTx('x2', '2026-12')"); await real(a, "VL.mine.size === 0"); await real(l, "VL.mine.size === 0")
    da, dl = await data(a), await data(l); m = U + '/money/months/2026-12'; mix = json.loads(json.dumps(da)); mix[m]['e'].update({k: v for k, v in dl[m]['e'].items() if k in ('n2', 'x2')})  # both saved at the same time, and the server merged them
    for p in (a, l): await p.evaluate("d => { for (const k in d) window.__data.set(k, d[k]); window.__notify(); }", mix); await tick(p, 400); await real(p, "S.mtx['2026-12'] && S.mtx['2026-12'].n1 && S.mtx['2026-12'].n2")
    ok('both devices’ changes are kept', await view(a) == await view(l) and await a.evaluate("!S.mtx['2026-12'].x2 && M().goals.g1.saved === 15000 && M().goals.g1.n === 'New laptop' && M().learn.zorbo === 'groc' && M().buys.b1.n === 'Zebra slippers'"), await view(a))
    ok('still nothing readable', not leaks(await data(a)), leaks(await data(a)))
    print('Readable entries that turn up later')
    await a.evaluate("(() => { const k = 'data/users/u123/money/months/2026-12', x = window.__data.get(k); x.tx = { old1: { k: 'out', p: 1234, c: 'fun', n: 'Cinema', d: '2026-12-23', at: 5 }, n1: null }; const y = window.__data.get('data/users/u123/money'); y.subs = { s1: { next: '2027-01-25', trial: false } }; window.__notify(); })()")
    await real(a, "!!(S.mtx['2026-12'].old1)"); ok('it shows them', await a.evaluate("S.mtx['2026-12'].old1.p === 1234 && !S.mtx['2026-12'].n1 && M().subs.s1.n === 'Spotify' && M().subs.s1.next === '2027-01-25'"))
    ok('and seals them', await real(a, "!('tx' in window.__data.get('data/users/u123/money/months/2026-12')) && !('subs' in window.__data.get('data/users/u123/money'))") and not leaks(await data(a)) and 'old1' in (await data(a))[m]['e'], leaks(await data(a)))
    n = await a.evaluate('window.__writes || 0'); await tick(a, 60000); ok('then it rests', await a.evaluate('SWT') == 0)
    print('A new code, and the laptop needs it'); same = await view(a); await sync(a, l); await real(l, "!!(S.mtx['2026-12'].old1)")
    await go(a); await a.click('.lkl'); await tick(a); await shot(a, 'lock_home_p'); await layout(a, 'Privacy and lock, phone'); await a.click('[data-act=lk-make]'); await real(a, "!!document.querySelector('.lkcode')"); c2 = '-'.join(re.findall('.{4}', ''.join((await a.inner_text('.lkcode')).split()).replace('-', '')))
    await shot(a, 'lock_code_p'); await layout(a, 'the code, phone'); await a.click('[data-act=lk-saved]'); await tick(a); await type_code(a, code); await real(a, "!!document.querySelector('.lkerr')"); ok('the old code isn’t the new one', 'isn’t the right code' in await a.inner_text('.lkerr'))
    kid = (await data(a))[U + '/money']['lock']['kid']; await type_code(a, c2); await real(a, ON + f" && VL.L.kid !== '{kid}'"); ok('same Money under the new code', await view(a) == same and (await data(a))[U + '/money']['lock']['kid'] != kid and not leaks(await data(a)), await view(a))
    late = (await l.evaluate("(async () => vSeal(vlKey(), 'tx/2026-12/late', { k: 'out', p: 999, c: 'fun', n: 'Late', d: '2026-12-24', at: 9 }))()")); await sync(a, l); await go(l); ok('the laptop asks for the new code', 'encrypted' in await l.inner_text('.mlk')); await shot(l, 'lock_miss_l'); await layout(l, 'needs the code, laptop')
    n0 = money(await data(l)); await l.evaluate("putTx('zz', { k: 'out', p: 5, c: 'fun', n: 'x', d: '2026-12-24', at: 1 })"); await tick(l); ok('nothing is saved without it', money(await data(l)) == n0 and 'recovery code' in await l.inner_text('#toast'))
    for v in ('home', 'life', 'day'): await l.evaluate(f"go('{v}', todayStr())"); await tick(l, 300)
    await l.evaluate("openSheet('settings')"); await tick(l); await l.evaluate('closeSheet()'); await go(l); await l.click('[data-act=lk-type]'); await tick(l); await type_code(l, c2); await real(l, ON); ok('and opens with it', await view(l) == same, await view(l))
    await a.evaluate("b => { window.__data.get('data/users/u123/money/months/2026-12').e.late = b; window.__notify(); }", late); await real(a, "!!(S.mtx['2026-12'].late)"); ok('something saved late with the old key still opens, and is sealed again', await real(a, "blobKid(window.__data.get('data/users/u123/money/months/2026-12').e.late) === VL.L.kid"))
    print('Turning it off'); same = await view(a); await go(a); await a.click('.lkl'); await tick(a); await a.click('[data-act=lk-step][data-v=off]'); await tick(a); await shot(a, 'lock_off_p'); await layout(a, 'turning it off, phone'); await a.click('[data-act=lk-off]'); await real(a, "!vlOn() && S.sheet !== 'mlock' && !!S.money"); d = await data(a)
    ok('everything is back in the old layout', await view(a) == same and 'lock' not in d[U + '/money'] and 'e' not in d[U + '/money'] and not any('e' in v for k, v in d.items() if '/months/' in k) and d[U + '/money']['bal']['p'] == 84217, d[U + '/money'])
    await sync(a, l); ok('and on the laptop', await view(l) == same and not await l.evaluate('mHid()'))
    print('Lost everything'); x = await open_app(b, PHONE, e, NOW); await go(x); await x.click('[data-act=lk-step][data-v=lost]'); await tick(x); await shot(x, 'lock_lost_p'); await layout(x, 'lost the code, phone')
    await x.click('[data-act=lk-wipe]'); await tick(x); ok('one tap isn’t enough', leaks(await data(x)) == [] and 'e' in (await data(x))[U + '/money']); await x.click('[data-act=lk-wipe]'); await real(x, "!vlOn() && S.sheet !== 'mlock'")
    d = await data(x); ok('Money starts empty, everything else stays', not any(d[k] for k in money(d)) and U + '/planner' in d, money(d)); ok('a locked copy stays on the device', await x.evaluate("(async () => { const db = await cpDB(); return (await cpReq(db, 'copy', 'readonly', s => s.getAll())).length; })()") >= 1)
    await go(x); ok('and it can be used again', await x.is_visible('[data-act=m-setup]'))
    r = await open_app(b, PHONE, seed(), NOW, ru=True); await go(r); await russian(r, '.lkc, .lkl', 'the offer'); await r.click('.lkc [data-act=lk-open]'); await tick(r); await russian(r, '#sheet', 'the explanation'); await r.click('[data-act=lk-make]'); await real(r, "!!document.querySelector('.lkcode')"); await shot(r, 'lock_code_ru'); await layout(r, 'the code, Russian'); await russian(r, '#sheet', 'the code')
    rc = ''.join((await r.inner_text('.lkcode')).split()); await r.click('[data-act=lk-saved]'); await real(r, "!!document.querySelector('[data-act=lk-type]')"); await russian(r, '#sheet', 'the test'); await shot(r, 'lock_try_ru'); await layout(r, 'the test, Russian'); await r.click('[data-act=lk-type][data-v=one]'); await tick(r); await russian(r, '#sheet', 'typing it'); await type_code(r, rc); ok('works in Russian', await real(r, ON))
    await go(r); await r.click('.lkl'); await tick(r); await russian(r, '#sheet', 'Privacy and lock'); await shot(r, 'lock_home_ru'); await layout(r, 'Privacy and lock, Russian'); await r.evaluate("lkOpen('off')"); await tick(r); await russian(r, '#sheet', 'turning it off'); await r.evaluate("lkOpen('lost')"); await tick(r); await russian(r, '#sheet', 'lost code'); await layout(r, 'lost code, Russian')

UNLOCK = "window.__ok = true; { const f = Capacitor.nativePromise; Capacitor.nativePromise = (p, m, o) => m === 'unlock' ? (window.__calls.push([p, m, o]), Promise.resolve(window.__ok === 'none' ? { ok: false, why: 'none' } : { ok: window.__ok })) : f(p, m, o); }"
AMT = r'£\s?\d'
async def part_lock(b):
    print('Fingerprint on the phone'); a = await open_app(b, PHONE, seed(), NOW, native=True, extra=UNLOCK); await go(a); await a.click('.lkc [data-act=lk-open]'); await tick(a); await a.click('.lkt'); await tick(a, 500)
    ok('asks once to switch it on', len(await calls(a, 'unlock')) == 1 and await a.evaluate("localStorage.getItem('vasek.mlock')") == 'n'); ok('recent apps are blanked', (await calls(a, 'setPrivate'))[-1:] == [{'on': True}], await calls(a, 'setPrivate')); await shot(a, 'lock_tog_p'); await layout(a, 'the switch, phone'); await a.evaluate('closeSheet()'); await tick(a)
    async def away(page, s): await page.evaluate("Object.defineProperty(document, 'hidden', { get: () => window.__hid, configurable: true }); window.__hid = true; document.dispatchEvent(new Event('visibilitychange'))"); await page.clock.run_for(s * 1000); await page.evaluate("window.__hid = false; document.dispatchEvent(new Event('visibilitychange'))"); await tick(page, 400)
    await away(a, 30); ok('a quick look away keeps it open', not await a.evaluate('mHid()')); await a.evaluate('openMoneySetup()'); await away(a, 70); ok('a minute away locks it, and closes what showed your balance', await a.evaluate('mHid()') and not await a.evaluate('S.sheet'))
    await shot(a, 'lock_page_p'); await layout(a, 'locked, phone'); await small(a, '.mlk button', 'locked page', 36); ok('no amounts on the locked page', not re.search(AMT, await a.inner_text('#main')))
    for v, k in (('home', 'Home'), ('day', 'Today')):
        await a.evaluate(f"go('{v}', todayStr())"); await tick(a, 400); t = await a.inner_text('#main'); ok(k + ' shows no amounts', not re.search(AMT, t), re.findall('.{20}' + AMT + '.*', t)); await shot(a, f'lock_{v}_p'); await layout(a, k + ', locked')
    await a.evaluate("lifeGo(null)"); await tick(a, 300); await shot(a, 'lock_life_p'); await layout(a, 'Life, locked'); ok('Life shows no amounts', not re.search(AMT, await a.inner_text('#main')))
    for s in ('week', 'patterns', 'year'): await a.evaluate(f"S.rvt = '{s}'; lifeGo('review')"); await tick(a, 300); ok('Review shows no amounts: ' + s, not re.search(AMT, await a.inner_text('#main')))
    await a.evaluate("openSheet('search'); S.q = 'greggs'; renderSheet()"); await tick(a); ok('search finds no spending', 'Spending' not in await a.inner_text('#sheet') and '6.10' not in await a.inner_text('#sheet')); await a.evaluate("S.q = ''; closeSheet()")
    n = len(await calls(a, 'unlock')); await a.evaluate("window.__ok = false; lifeGo('money')"); await tick(a, 400); ok('opening Money asks straight away', len(await calls(a, 'unlock')) == n + 1); ok('saying no keeps it locked', await a.evaluate('mHid()'))
    await a.click('.mlk [data-act=m-new]'); await tick(a); ok('logging still works, without showing old ones', await a.is_visible('#m-amt') and 'Your usual' not in await a.inner_text('#sheet')); await a.fill('#m-amt', '3.20'); await a.fill('#m-note', 'Greggs'); await tick(a); ok('no hint with an old amount', '£' not in await a.inner_text('#m-hint')); await a.click('[data-act=m-save]'); await tick(a); ok('it says what was logged', '£3.20' in await a.inner_text('#toast')); ok('still locked', await a.evaluate('mHid()'))
    await a.evaluate("window.__ok = true; go('home')"); await tick(a, 400); await a.evaluate("(() => { const b = document.createElement('button'); b.dataset.act = 'sub-edit'; b.dataset.sid = 's1'; document.body.appendChild(b); b.click(); b.remove(); })()"); await tick(a, 500); ok('tapping a payment asks, then opens it', await a.evaluate("S.sheet === 'sub' && !mHid()")); await a.evaluate('closeSheet()')
    await go(a); t = await a.inner_text('#main'); ok('amounts are back', re.search(AMT, t)); await a.evaluate('remindSync()'); await tick(a, 3000); N = await a.evaluate("JSON.stringify(window.__calls.filter(c => JSON.stringify(c).includes('Spotify')).slice(-1))")
    ok('notifications have no amounts', 'Spotify' in await a.evaluate("JSON.stringify([billRems(Date.now() - 864e5), morningText('2026-12-25')])") and '£' not in await a.evaluate("JSON.stringify([billRems(Date.now() - 864e5), morningText('2026-12-25')])") and '£' not in N, N[:400])
    await a.evaluate('mLockNow()'); n = len(await calls(a, 'unlock')); await a.evaluate("handleUrl('vasek://spend')"); await tick(a, 600); ok('the Spend shortcut doesn’t ask', await a.is_visible('#m-amt') and len(await calls(a, 'unlock')) == n); await a.evaluate('closeSheet(); mUnlock()'); await tick(a)
    a2 = await open_app(b, PHONE, seed(), NOW, native=True, extra=UNLOCK + "localStorage.setItem('vasek.mlock', 'n');", start='life'); ok('locked from the start after a restart', await a2.evaluate('mHid()') and len(await calls(a2, 'unlock')) == 0); await a2.evaluate("window.__ok = 'none'; lifeGo('money')"); await tick(a2, 400); ok('no screen lock on the phone: open, and says so', not await a2.evaluate('mHid()') and 'no screen lock' in await a2.inner_text('#toast'))
    await a.evaluate("lkOpen('home')"); await tick(a); await a.click('.lkt'); await tick(a, 400); ok('can be switched off', not await a.evaluate("localStorage.getItem('vasek.mlock')") and (await calls(a, 'setPrivate'))[-1] == {'on': False})
    o = await open_app(b, PHONE, seed(), NOW, native=True, extra="Capacitor.PluginHeaders = [{ name: 'VasekAlarm', methods: [{ name: 'getEvents' }, { name: 'permissions' }] }];"); await o.evaluate("lkOpen('home')"); await tick(o); ok('an older phone app says it needs the new one', 'newest phone app' in await o.inner_text('#sheet') and await o.is_visible('[data-act=app-get]'))
    print('Windows Hello on the laptop')
    l = await open_app(b, LAPTOP, seed(), NOW, still=True); C = await l.context.new_cdp_session(l); hello = "helloOK = async () => true"
    code = await one_device(l); fake = "navigator.credentials.create = async () => ({ rawId: new Uint8Array([1, 2, 3]).buffer }); navigator.credentials.get = async o => { window.__asked = (window.__asked || 0) + 1; if (window.__no) throw new Error('no'); const u = new Uint8Array(37); u[32] = window.__noUV ? 1 : 5; return { response: { authenticatorData: u.buffer } }; }; VL.hello = true;"
    await l.evaluate(fake); await go(l); await l.click('.lkl'); await tick(l); await shot(l, 'lock_home_l'); await layout(l, 'Privacy and lock, laptop'); await l.click('.lkt'); await tick(l, 400); ok('switched on', (await l.evaluate("localStorage.getItem('vasek.mlock')")).startswith('w:')); await l.evaluate('closeSheet()'); await away(l, 90); ok('locks', await l.evaluate('mHid()')); await shot(l, 'lock_page_l'); await layout(l, 'locked, laptop')
    await l.evaluate('window.__noUV = true'); await l.click('[data-act=lk-unlock]'); await tick(l, 400); ok('a key without a check isn’t enough', await l.evaluate('mHid()')); await l.evaluate('window.__noUV = false'); await l.click('[data-act=lk-unlock]'); await tick(l, 400); ok('Windows Hello opens it', not await l.evaluate('mHid()'))
    await l.evaluate("go('home')"); await tick(l); await away(l, 90); await shot(l, 'lock_homescreen_l'); await layout(l, 'Home, locked, laptop'); ok('Home shows no amounts, laptop', not re.search(AMT, await l.inner_text('#main'))); await go(l); await l.click('[data-act=lk-type][data-v=open]'); await tick(l); await type_code(l, code); ok('the recovery code opens it too', await real(l, '!mHid()'))
    r = await open_app(b, PHONE, seed(), NOW, native=True, ru=True, extra=UNLOCK + "localStorage.setItem('vasek.mlock', 'n'); window.__ok = false;"); await go(r); await russian(r, '#main', 'locked'); await shot(r, 'lock_page_ru'); await layout(r, 'locked, Russian'); await r.evaluate("go('home')"); await tick(r); ok('the glance row says it’s locked, in Russian', 'деньги закрыты' in (await r.inner_text('.hgl')).lower(), await r.inner_text('.hgl')); await layout(r, 'Home locked, Russian'); await r.evaluate("lifeGo(null)"); await tick(r); await russian(r, '.hub', 'Life, locked'); await r.evaluate("window.__ok = true; mUnlock()"); await tick(r); await r.evaluate("lkOpen('home')"); await tick(r); await russian(r, '#sheet', 'the switch'); await layout(r, 'the switch, Russian')

async def export(page):
    await page.evaluate("window.__saved = null; openSheet('settings')"); await tick(page); await page.click('[data-act=export]'); await real(page, '!!window.__saved'); return await page.evaluate("window.__saved && window.__saved.data")
async def bring(page, text, code=None):
    await page.evaluate("t => readBackup(t)", text); await tick(page); s = await page.inner_text('#sheet')
    if code: await page.fill('#imp-code', code)
    await page.click('[data-act=imp-go]')
    for _ in range(16): await tick(page, 500)
    return s
async def part_backup(b):
    print('Backups'); a = await open_app(b, PHONE, seed(), NOW); await go(a); same = await view(a); old = await export(a); await a.evaluate('closeSheet()'); code = await one_device(a); f1 = await export(a); j = json.loads(f1)
    ok('Money stays encrypted in the file', not leaks({'x/money': j}) and not leaks({'x/money': j['docs']['money']}) and 'money' not in j['life'] and j['docs']['money']['lock']['on'], leaks({'x/money': j})); ok('Settings says so', 'stays encrypted' in await a.evaluate("document.querySelector('#sheet').innerText"))
    await a.evaluate("document.querySelector('[data-act=lk-open]').scrollIntoView({ block: 'center' })"); await shot(a, 'lock_settings_p'); await a.evaluate('closeSheet()')
    e = await open_app(b, PHONE, {U + '/planner': planner()}, NOW); s = await bring(e, f1); ok('an empty account: says it opens with the code', 'opens with your recovery code' in s, s); await go(e); ok('then asks for it', await e.is_visible('.mlk [data-act=lk-type]')); await e.click('.mlk [data-act=lk-type]'); await tick(e); await type_code(e, code); await real(e, ON); ok('and Money is all back', await view(e) == same, await view(e))
    await a.evaluate("dropTx('x3', '2026-12'); saveMoney({ bal: { p: 5, d: '2026-12-24', at: 1 } }); putTx('since', { k: 'out', p: 100, c: 'fun', n: 'Since', d: '2026-12-24', at: 3 })"); await real(a, 'VL.mine.size === 0'); await bring(a, f1); await real(a, "M().bal.p === 84217"); v = json.loads(await view(a)); ok('same code: put back, newer ones kept', v[0]['bal']['p'] == 84217 and 'x3' in v[1]['2026-12'] and 'since' in v[1]['2026-12'], v)
    await a.evaluate("dropTx('x1', '2026-11')"); await real(a, 'VL.mine.size === 0'); await bring(a, old); ok('a readable file from before goes in encrypted', await real(a, "!!(S.mtx['2026-11'] && S.mtx['2026-11'].x1)") and not leaks(await data(a)), leaks(await data(a)))
    v1 = {k: v for k, v in json.loads(old).items() if k != 'docs'}; await a.evaluate("dropTx('x1', '2026-11')"); await real(a, 'VL.mine.size === 0'); await bring(a, json.dumps(v1)); ok('so does a file from an older Dingus', await real(a, "!!(S.mtx['2026-11'] && S.mtx['2026-11'].x1)") and not leaks(await data(a)), leaks(await data(a)))
    z = await open_app(b, LAPTOP, seed(**{U + '/money': {'bal': {'p': 100, 'd': '2026-12-24', 'at': 9}}, U + '/money/months/2026-12': {'tx': {'here': {'k': 'out', 'p': 50, 'c': 'fun', 'n': 'Here', 'd': '2026-12-24', 'at': 9}}}, U + '/money/months/2026-11': {'tx': {}}}), NOW)
    c2 = await one_device(z); s = await bring(z, f1); ok('another code: asks for that file’s code', 'locked with a different code' in s, s); ok('left empty: everything but Money', 'except Money' in await z.inner_text('#toast') and not await z.evaluate("!!(S.mtx['2026-11'] || {}).x1"), await z.inner_text('#toast'))
    await z.evaluate("t => readBackup(t)", f1); await tick(z); await shot(z, 'lock_import_l'); await layout(z, 'import with a code, laptop'); await z.fill('#imp-code', c2); await z.click('[data-act=imp-go]'); await z.wait_for_timeout(1500); await tick(z); ok('a wrong code stays on the sheet', await z.evaluate("S.sheet === 'import'") and 'doesn’t open' in await z.inner_text('#toast')); await bring(z, f1, code); ok('the right one brings Money in, under your current code', await real(z, "!!(S.mtx['2026-11'] || {}).x1 && !!S.mtx['2026-12'].here") and await z.evaluate("Object.values(window.__data.get('data/users/u123/money/months/2026-11').e).filter(Boolean).every(x => blobKid(x) === VL.L.kid)") and not leaks(await data(z)))
    p = await open_app(b, PHONE, seed(), NOW); s = await bring(p, f1); ok('Money here isn’t encrypted: asks before touching it', 'locked with a different code' in s and not (await data(p))[U + '/money'].get('lock'))
    w = await open_app(b, PHONE, await data(a), NOW); s = await bring(w, old); ok('a device without the code leaves Money out, and says so', 'Money will be left out' in s and 'except Money' in await w.inner_text('#toast') and money(await data(w)) == money(await data(a)))
    n = await open_app(b, PHONE, seed(), NOW); await go(n); await n.evaluate("(async () => { const m = await lockMake(); await keyKeep(m.K); await LS.money.merge({ lock: m.lock }); })()"); await n.wait_for_timeout(300); await tick(n); half = await export(n); y = await open_app(b, PHONE, {U + '/planner': planner()}, NOW); await bring(y, half); ok('a half-finished set-up isn’t carried over', 'lock' not in (await data(y))[U + '/money'] and await view(y) == same, (await data(y))[U + '/money'])

async def main():
    want = sys.argv[1:] or ['code', 'lock', 'backup']
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for w in want: await globals()['part_' + w](b)
        await b.close()
    finish()
asyncio.run(main())
