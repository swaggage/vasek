"""Money locked and encrypted, there and back: every kind of entry sealed and opened again, files saved and put back in every
combination of locked and readable, files that were damaged or tampered with, and no amount left anywhere on screen while it's locked.
Setting it up, a new code and two devices at once are in lock.py.
Usage: python3 test/lockround.py [trips|damage|hidden]   (all three without a word; they run side by side)"""
import ast, asyncio, datetime, json, re, sys
from kit import *
open_app = peek('lockround'); NOW = datetime.datetime(2026, 12, 24, 19, 0); P, MO = U + '/planner', U + '/money'; M11, M12 = MO + '/months/2026-11', MO + '/months/2026-12'
SCREENS = ast.literal_eval(re.search(r"^SCREENS = (\{.*?\})$", (ROOT / 'test' / 'worst.py').read_text(), re.S | re.M).group(1))
def full():  # one of everything Money can hold, with the marks newer features leave on entries
    return {P: planner(), MO: {'bal': {'p': 7654321, 'd': '2026-12-22', 'at': ms(2026, 12, 22, 9)}, 'pay': {'d': '2027-01-15', 'p': 3456789}, 'learn': {'пятёрочка': 'groc', 'pret': 'eat'}, 'subNo': {'zorbo': 1},
        'subs': {'s1': {'n': 'Нетфликс “Премиум” 👩🏽‍💻', 'p': 131711, 'cyc': 'm', 'day': 31, 'next': '2026-12-31', 'warn': 7, 'np': 141811, 'at': 1}, 's2': {'n': 'Claude', 'p': 161616, 'cyc': 'y', 'day': 25, 'next': '2026-12-25', 'cur': 'USD', 'cp': 202020, 'trial': True, 'at': 2}},
        'goals': {'g1': {'n': 'New laptop', 'target': 919191, 'saved': 121212, 'at': 2}}, 'buys': {'b1': {'n': 'Slippers', 'p': 232323, 'd': '2026-12-30', 'at': 3}}},
        M11: {'tx': {'x1': {'k': 'out', 'p': 242424, 'c': 'groc', 'n': 'Tesco', 'd': '2026-11-21', 'at': ms(2026, 11, 21), 'rv': 'abc', 'im': 'i1'}}},
        M12: {'tx': {'x2': {'k': 'out', 'p': 252525, 'c': 'eat', 'n': '<i>Greggs</i> & "Co"', 'd': '2026-12-14', 'at': ms(2026, 12, 14), 'rv': 'def', 'rm': 'i1'}, 'x3': {'k': 'in', 'p': 262626, 'c': 'in', 'n': 'Refund', 'd': '2026-12-20', 'at': ms(2026, 12, 20)}, 'x4': {'k': 'out', 'p': 141414, 'c': 'subs', 'n': 'Claude', 'd': '2026-12-24', 'at': ms(2026, 12, 24, 9), 'pb': 1}}}}
AMTS = [7654321, 3456789, 131711, 141811, 161616, 202020, 919191, 121212, 232323, 242424, 252525, 262626, 141414]
VIEW = "JSON.stringify([S.money, S.mtx], (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => x != null).sort()) : v)"
view = lambda p: p.evaluate(VIEW)
def money(d): return {k: v for k, v in d.items() if k.startswith(MO)}
def spelt(t): return [a for a in AMTS for f in (str(a), f'{a / 100:.2f}', f'{a / 100:,.2f}', f'{round(a / 100):,}') if len(f) > 4 and re.search(r'(?<![\d.])' + re.escape(f) + r'(?!\d)', t)]
def leaks(d): t = json.dumps(d, ensure_ascii=False); return spelt(t) + [n for n in ('Нетфликс', 'Slippers', 'laptop', 'Greggs', 'Tesco', 'пятёрочка', 'zorbo') if n in t]
async def real(p, js, n=60):  # encryption runs in real time, not on the test's clock
    for _ in range(n):
        if await p.evaluate(js): return True
        await p.clock.run_for(120); await p.wait_for_timeout(60)
    return False
ON = "vlOn() && !!S.money && S.mtxLoaded && S.sheet !== 'mlock'"
async def seal(p):  # the whole set-up, by the buttons; gives the code back
    await p.evaluate("lifeGo('money')"); await tick(p); await p.click('.lkc [data-act=lk-open]'); await tick(p); await p.click('[data-act=lk-make]'); await real(p, "!!document.querySelector('.lkcode')"); code = ''.join((await p.inner_text('.lkcode')).split())
    await p.click('[data-act=lk-saved]'); await real(p, "!!document.querySelector('[data-act=lk-type]')"); await p.click('[data-act=lk-type][data-v=one]'); await tick(p, 200); await p.fill('#lk-in', code); await p.click('[data-act=lk-go]'); ok('sealed', await real(p, ON)); return code
FILE = "window.__saved ? window.__saved.data : ((window.__calls.filter(c => c[1] === 'saveFile').pop() || [])[2] || {}).text"
async def export(p):  # the phone app saves through Android, the website through the browser
    await p.evaluate("(closeSheet(), window.__saved = null, window.__calls = [], openSheet('settings'))"); await tick(p); await p.click('[data-act=export]'); await real(p, f'!!({FILE})'); t = await p.evaluate(FILE); await p.evaluate('closeSheet()'); return t
async def bring(p, text, code=None):
    await p.evaluate("t => readBackup(t)", text); await tick(p); s = await p.inner_text('#sheet')
    if code: await p.fill('#imp-code', code)
    await p.click('[data-act=imp-go]')
    for _ in range(16): await tick(p, 500)
    return s
async def unlock(p, code): await p.evaluate("lifeGo('money')"); await tick(p); await p.click('.mlk [data-act=lk-type]'); await tick(p); await p.fill('#lk-in', code); await p.click('[data-act=lk-go]'); return await real(p, ON)
rest = "VL.mine.size === 0"

async def trips(b):
    print('There and back'); a = await open_app(b, PHONE, full(), NOW, native=True); same = await view(a); plain = await export(a); code = await seal(a); ok('every field of every entry survives sealing', await view(a) == same, await view(a)); f = await export(a)
    ok('nothing readable in the file, or online', not leaks(json.loads(f)) and not leaks(money(await data(a))), leaks(json.loads(f)))
    e = await open_app(b, PHONE, {P: planner()}, NOW, native=True); await bring(e, f); ok('locked file into an empty account: closed until the code', await e.evaluate('vlMiss()') and not leaks(money(await data(e)))); ok('and the code opens all of it', await unlock(e, code) and await view(e) == same, await view(e))
    f2 = await export(e); ok('saved from there, it is the same file again', money(json.loads(f2)['docs']) == money(json.loads(f)['docs']) and json.loads(f2)['docs']['money'] == json.loads(f)['docs']['money'])
    await a.evaluate("(dropTx('x1', '2026-11'), saveMoney({ bal: { p: 5, d: '2026-12-24', at: 1 }, subs: { s1: { p: 1 } }, buys: { b1: null } }))"); await real(a, rest); await bring(a, f); ok('locked file over itself: what was changed or deleted is back', await real(a, "M().bal.p === 7654321 && !!(M().buys || {}).b1") and await view(a) == same, await view(a))
    for name, file in (('readable file into a locked Money', plain), ('and a second time', plain)): await bring(a, file); ok(f'{name}: the same, and still sealed', await real(a, rest) and await view(a) == same and not leaks(money(await data(a))), leaks(money(await data(a))))
    p = await open_app(b, LAPTOP, {P: planner()}, NOW); await bring(p, plain); ok('readable file into an empty account', await view(p) == same, await view(p)); s = await bring(p, f, code); ok('locked file on top of a readable Money, with its code', 'different code' in s and await view(p) == same, s); ok('Money here takes on that file’s lock, and nothing readable is left', await real(p, 'vlOn() && VL.mine.size === 0') and not leaks(money(await data(p))), leaks(money(await data(p))))
    p = await open_app(b, LAPTOP, full(), NOW); c2 = await seal(p); ok('two devices never get the same code', c2 != code); await p.evaluate("dropTx('x3', '2026-12')"); await real(p, rest); await bring(p, f, code); ok('locked with another code, into a locked Money', await real(p, "!!(S.mtx['2026-12'] || {}).x3") and await view(p) == same, await view(p)); ok('everything is under the code in use now', await p.evaluate("Object.values(window.__data.get('data/users/u123/money/months/2026-12').e).filter(Boolean).every(x => blobKid(x) === VL.L.kid)"))
    await a.evaluate("lkOpen('off')"); await tick(a); await a.click('[data-act=lk-off]'); await real(a, "!vlOn() && !!S.money && S.sheet !== 'mlock'"); ok('encryption off: every field is still there', await view(a) == same, await view(a)); d = json.loads(await export(a))['docs']; ok('and the file is readable again', d['money']['buys']['b1']['p'] == 232323 and d['money/months/2026-12']['tx']['x4']['pb'] == 1)

async def damage(b):
    print('Damaged and tampered files'); a = await open_app(b, PHONE, full(), NOW, native=True); same = await view(a); code = await seal(a); f = json.loads(await export(a)); K12, E = 'money/months/2026-12', lambda j: j['docs']['money/months/2026-12']['e']; cp = lambda: json.loads(json.dumps(f))
    flip = lambda s: s[:40] + ('A' if s[40] != 'A' else 'B') + s[41:]
    j = cp(); E(j)['x2'], E(j)['x4'] = E(j)['x4'], E(j)['x2']; e = await open_app(b, PHONE, {P: planner()}, NOW, native=True); await bring(e, json.dumps(j)); await unlock(e, code); v = json.loads(await view(e)); ok('two entries swapped round: neither opens, the rest does', set(v[1]['2026-12']) == {'x3'} and 'x1' in v[1]['2026-11'], v)
    j = cp(); E(j)['x2'] = flip(E(j)['x2']); await bring(a, json.dumps(j)); await real(a, rest); ok('a damaged line in the file doesn’t replace the good one here', await view(a) == same, await view(a)); ok('and it says something is missing', 'couldn’t be put back' in await a.inner_text('#toast'), await a.inner_text('#toast'))
    n = await open_app(b, LAPTOP, full() | {MO: {'bal': {'p': 100, 'd': '2026-12-24', 'at': 9}}}, NOW); await bring(n, json.dumps(j), code); ok('the same into a Money that isn’t locked', 'couldn’t be put back' in await n.inner_text('#toast') and await n.evaluate("S.mtx['2026-12'].x2.p === 252525"), await n.inner_text('#toast'))
    o = await open_app(b, LAPTOP, {P: planner()}, NOW); await o.evaluate("saveMoney({ bal: { p: 100, d: '2026-12-24', at: 9 } })"); await tick(o); await seal(o); await bring(o, json.dumps(j), code); ok('and into one locked with another code: all but that line, and it says so', await real(o, "!!(S.mtx['2026-12'] || {}).x3 && !S.mtx['2026-12'].x2") and 'couldn’t be put back' in await o.inner_text('#toast'), await o.inner_text('#toast'))
    for why, w in (('wrapped key damaged', lambda L: L.update(w=flip(L['w']))), ('wrapped key missing', lambda L: L.pop('w')), ('fewer rounds', lambda L: L.update(it=1)), ('another key’s name', lambda L: L.update(kid='ZZZZZZZZ'))):
        j = cp(); w(j['docs']['money']['lock']); ok(f'{why}: the right code is refused, nothing breaks', await a.evaluate("([l, c]) => lockTry(l, c).then(k => k === null)", [j['docs']['money']['lock'], code]))
    wrong = await a.evaluate("async ([l, c]) => { const out = []; for (const x of [c.slice(0, 15), c + 'A', c.slice(1) + c[0], '', ' ', '0000000000000000']) out.push(!!await lockTry(l, x)); return out; }", [f['docs']['money']['lock'], code]); ok('no other code opens it', not any(wrong), wrong)
    d = await a.evaluate("(async () => { const K = vlKey(), a = await vSeal(K, 'bal', { p: 1 }), b = await vSeal(K, 'bal', { p: 1 }); return [a !== b, await vOpen({ [K.kid]: K }, 'pay', a) === undefined, (await vOpen({ [K.kid]: K }, 'bal', a)).p]; })()"); ok('the same amount never looks the same twice, and opens only in its own place', d == [True, True, 1], d)
    before = await data(a); await a.evaluate("(window.__txFail = true, lkOpen('off'))"); await tick(a); await a.click('[data-act=lk-off]'); await a.wait_for_timeout(900); await tick(a); ok('turning it off with the internet gone changes nothing', money(await data(a)) == money(before) and await a.evaluate('vlOn()'))

OPEN = ('£1.20', '£4.50', '£20')  # the milk on the shopping list, and the examples in the empty box
async def hidden(b):
    print('Locked on this device: no amount on any screen')
    for ru in (False, True):
        for size, native in ((PHONE, True), (LAPTOP, False)):
            who = f"{'phone' if native else 'laptop'}{', Russian' if ru else ''}"; D = full(); D[M12]['tx']['r'] = {'k': 'out', 'p': 141811, 'c': 'subs', 'n': 'Нетфликс “Премиум”', 'd': '2026-12-01', 'at': 5}; D[P]['settings']['home'] = {'chips': ['left', 'spent', 'bill', 'tasks']}; D[U + '/shop'] = {'items': {'a': {'n': 'Milk', 'q': 1, 'c': 'dairy', 'p': 120, 'at': 1}}}; D[P + '/tasks/a'] = task('Essay', '2026-12-24'); D[U + '/me'] = {'cd': {'a': {'n': 'Exam', 'd': '2027-01-18', 'h': 600, 'len': 50, 'max': 240, 'from': '2026-12-20'}}}
            D[U + '/gym'] = {'plans': {'p1': {'n': 'Push', 'at': 1, 'ex': [{'x': 'bench', 'sets': 3, 'rest': 90}]}}}
            p = await open_app(b, size, D, NOW, native=native, ru=ru, extra="window.__unl = { ok: false };"); await p.evaluate("lifeGo('money')"); await tick(p); open_ = await p.content(); ok(f'{who}: open, the amounts are there (so this test can see them)', len(set(spelt(open_))) >= 4, spelt(open_)); await p.evaluate("(VL.open = true, mlSet(" + ("'n'" if native else "'w:AAAA'") + "), VL.L = VL.L || null)")
            if not native: await p.evaluate("closeSheet()"); await seal(p)
            await p.evaluate("(mLockNow(), S.home = null)"); await tick(p); ok(f'{who}: it is locked', await p.evaluate('mHid()')); found = {}
            for s, js in SCREENS.items():
                if s == 'sh_buy': continue  # behind the same question, below
                await p.evaluate(js); await tick(p, 500); h = await p.evaluate("[...document.body.children].filter(e => !/SCRIPT|STYLE/.test(e.tagName)).map(e => e.outerHTML).join('') + document.title"); x = spelt(h)
                x += [a for a in re.findall(r'(?:£|&pound;)\s?\d[\d,.]*', h) if a.rstrip('.,') not in OPEN]  # sums worked out from Money, such as what's left today
                if x: found[s] = x
            ok(f'{who}: none on {len(SCREENS) - 1} screens and sheets, not even for a screen reader', not found, found); await p.evaluate("(closeSheet(), S.glive = null, openSheet('search'))"); await tick(p); q = p.locator('#sheet input').first
            await q.fill('Greggs'); await tick(p); ok(f'{who}: search doesn’t give them away', not spelt(await p.inner_html('#sheet')), await p.inner_text('#sheet')); await p.evaluate("(closeSheet(), lifeGo('money'))"); await tick(p); ok(f'{who}: Money shows the lock', await p.locator('.mlk').count() == 1); await layout(p, f'{who}, locked')
            if ru: await russian(p, '.mlk', 'the lock page')
            await p.context.close()
async def main():
    want = sys.argv[1:] or ['trips', 'damage', 'hidden']
    async with async_playwright() as pw: b = await pw.chromium.launch(); await asyncio.gather(*(globals()[w](b) for w in want)); await b.close()
    finish()
asyncio.run(main())
