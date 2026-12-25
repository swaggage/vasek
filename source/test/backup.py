"""Full backup: export on one account, import into an empty one, and every document has to match. Also: importing twice,
importing over things you've added since, a file from an older Dingus, the weekly copy, and putting a copy back.
Usage: python3 test/backup.py"""
import asyncio, copy, datetime, json
from kit import *
NOW = datetime.datetime(2026, 12, 23, 19, 0)
def full():
    A = lambda **k: dict({'at': 5}, **k)
    return {
        U + '/planner': planner(lang='en', remDay='08:30', nav=['day', 'sleep', 'life']),
        U + '/planner/tasks/t1': task('Essay', '2026-12-24', start='10:00', duration=60, subtasks=[{'id': 's1', 'text': 'Plan', 'done': True}], deadline='2026-12-30', location='Library'),
        U + '/planner/tasks/t2': task('Bins', '2026-12-01', repeat={'type': 'weekly'}, doneDates={'2026-12-08': True}, overrides={'2026-12-15': {'start': '09:00'}}),
        U + '/planner/tasks/ev1': task('Concert', '2026-12-27', start='20:00', duration=120, kind='event'),
        U + '/planner/habits/h1': {'name': 'Vitamins', 'color': 'mint', 'icon': None, 'order': 1, 'createdAt': ms(2026, 12, 1), 'doneDates': {'2026-12-20': True, '2026-12-21': True}, 'days': [1, 3, 5], 'rem': ['08:00']},
        U + '/planner/routines/r1': {'name': 'Morning', 'icon': None, 'color': 'sky', 'steps': [{'id': 'a', 'text': 'Water', 'min': 1}], 'order': 1},
        U + '/focuslog': {'days': {'2026-12-20': 95, '2026-12-21': 40}, 'tags': {'2026-12-20': {'Essay': 95}}},
        U + '/me': {'cd': {'c1': {'n': 'Holiday', 'd': '2027-01-10', 'at': 3}}, 'rev': {'2026-12-20': {'w': ['Slept well'], 'at': 4}}},
        U + '/money': {'bal': {'p': 84000, 'd': '2026-12-22', 'at': 1}, 'pay': {'d': '2027-01-01', 'p': 60000}, 'subs': {'s1': {'n': 'Spotify', 'p': 1199, 'f': 'month', 'd': '2027-01-03', 'on': True, 'at': 1}}, 'goals': {'g1': {'n': 'New laptop', 't': 90000, 's': 12500, 'at': 2}}},
        U + '/money/months/2026-11': {'tx': {'x1': {'k': 'out', 'p': 2210, 'c': 'food', 'n': 'Tesco', 'd': '2026-11-21', 'at': 1}}},
        U + '/money/months/2026-12': {'tx': {'x2': {'k': 'out', 'p': 345, 'c': 'food', 'n': 'Greggs', 'd': '2026-12-14', 'at': 1}}},
        U + '/shop': {'items': {'i1': {'n': 'Milk', 'q': 2, 'on': True, 'at': 1}}, 'usual': {'Milk': 5}, 'cards': {'k1': {'n': 'Clubcard', 'at': 2}}},
        U + '/gym': {'plan': {'n': 'Upper / Lower', 'days': []}, 'best': {'bench': {'w': 60, 'r': 5}}, 'unit': 'kg'},
        U + '/gym/months/2026-12': {'w': {'w1': {'n': 'Upper', 's': ms(2026, 12, 20, 17), 'e': ms(2026, 12, 20, 18), 'ex': [{'x': 'bench', 'sets': [{'w': 60, 'r': 5}]}], 'v': 300, 'pr': 1}}},
        U + '/sleep': {'alarms': {'al1': {'t': '07:30', 'days': [1, 2, 3, 4, 5], 'on': True, 'label': 'Uni', 'vib': True, 'ramp': True, 'snz': 10, 'snzMax': 3, 'task': 'math', 'lvl': 'easy', 'chk': 0, 'skip': None, 'at': 1}}, 'nights': {'2026-12-22': {'bed': ms(2026, 12, 21, 23, 30), 'wake': ms(2026, 12, 22, 7, 30), 'lat': 15, 'awn': 0, 'awm': 0, 'q': 4, 'at': 1}}, 'cur': None},
        U + '/ext': {'cals': {'c1': {'n': 'Uni timetable', 'c': 'sky', 'u': '', 'on': True}}},
        U + '/food': {'goal': {'kcal': 2200}, 'mine': {'m1': {'n': 'Oats and milk', 'kcal': 320}}},
        U + '/food/months/2026-12': {'d': {'2026-12-22': {'e': {'e1': {'m': 'b', 'n': 'Oats', 'por': 1, 'q': 1, 'kcal': 320, 'at': 1}}, 'w': 750}}},
        U + '/phone/months/2026-12': {'d': {'2026-12-22': {'m': 143, 'p': 61, 'f': '07:41'}}},
    }
def same(a, b): return json.dumps(a, sort_keys=True) == json.dumps(b, sort_keys=True)
def bare(p, x): return {k: v for k, v in x.items() if k != 'updatedAt'} if '/planner/tasks/' in p else x # a task put back counts as changed now, so the other device asks for it again (light() in shell.js)
async def export(page):
    await page.evaluate("window.__saved = null; openSheet('settings')"); await tick(page); await page.click('[data-act=export]')
    for _ in range(12):
        await tick(page, 700)
        if await page.evaluate("!!window.__saved"): break
    return await page.evaluate("window.__saved && window.__saved.data")
async def bring_in(page, text):
    await page.evaluate("t => readBackup(t)", text); await tick(page); s = await page.inner_text('#sheet')
    await page.click('[data-act=imp-go]')
    for _ in range(14): await tick(page, 500)
    return s
def compare(name, want, got):
    miss = [p for p in want if p not in got]; ok(name + ': every document is there', not miss, miss)
    diff = [p for p in want if p in got and p != U + '/planner' and not same(bare(p, want[p]), bare(p, got[p]))]
    late = [p for p in want if '/planner/tasks/' in p and p in got and not got[p]['updatedAt'] > want[p]['updatedAt']]; ok(name + ': tasks put back count as changed now', not late, late)
    ok(name + ': every document matches', not diff, [(p, want[p], got[p]) for p in diff][:2])
    a, b = want[U + '/planner']['settings'], got[U + '/planner']['settings'] # Dingus fills in its usual settings around yours
    ok(name + ': your settings are back', all(same(a[k], b.get(k)) for k in a if k != 'habitsPrompted'), b)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); W = full()
        print('Export, then import into an empty account')
        a = await open_app(b, PHONE, W, NOW); text = await export(a)
        ok('a file was saved', bool(text)); d = json.loads(text)
        ok('the file has every document', set(U + '/' + k for k in d['docs']) == set(W), set(W) ^ set(U + '/' + k for k in d['docs']))
        ok('older versions can still read it', len(d['tasks']) == 3 and len(d['habits']) == 1 and 'life' in d and d['version'] == 2, d.keys())
        e = await open_app(b, PHONE, {}, NOW); s = await bring_in(e, text)
        ok('says what is inside', '3 tasks and 1 habit' in s and 'sleep' in s and 'food' in s and 'phone time' in s, s)
        got = await data(e); compare('empty account', W, got)
        ok('says it worked', 'Everything is back' in (await e.inner_text('#toast')), await e.inner_text('#toast'))

        print('Over an account with newer things')
        N = {U + '/planner': planner(theme='mint'), U + '/planner/tasks/new1': task('Added since', '2026-12-25'), U + '/shop': {'items': {'i9': {'n': 'Bread', 'on': True, 'at': 9}}, 'usual': {}}, U + '/money/months/2026-12': {'tx': {'x9': {'k': 'out', 'p': 500, 'c': 'food', 'n': 'Bakery', 'd': '2026-12-23', 'at': 9}}}}
        n = await open_app(b, LAPTOP, N, NOW); await bring_in(n, text); got = await data(n)
        ok('newer task still there', U + '/planner/tasks/new1' in got); ok('both shopping items there', set(got[U + '/shop']['items']) == {'i1', 'i9'}, got[U + '/shop'])
        ok('both payments there', set(got[U + '/money/months/2026-12']['tx']) == {'x2', 'x9'}, got[U + '/money/months/2026-12'])
        cp = await n.evaluate("(async () => { const db = await cpDB(), L = await cpReq(db, 'copy', 'readonly', s => s.getAll()); return L.map(x => [x.why, x.n, x.data.byteLength]); })()")
        ok('a copy was saved before importing', len(cp) == 1 and cp[0][0] == 'before' and cp[0][1] == 1, cp)
        before = copy.deepcopy(got); await bring_in(n, text); ok('importing twice changes nothing', same(*({p: bare(p, x) for p, x in d.items()} for d in (before, await data(n)))))
        print('A file from an older Dingus')
        old = {k: v for k, v in d.items() if k != 'docs'}; old['version'] = 1
        o = await open_app(b, PHONE, {}, NOW); await bring_in(o, json.dumps(old)); got = await data(o)
        ok('tasks and habits came back', {U + '/planner/tasks/t1', U + '/planner/tasks/t2', U + '/planner/habits/h1'} <= set(got), list(got))
        ok('savings goal, card and usual shop came back', 'g1' in got.get(U + '/money', {}).get('goals', {}) and 'k1' in got.get(U + '/shop', {}).get('cards', {}) and got.get(U + '/shop', {}).get('usual'), (got.get(U + '/money'), got.get(U + '/shop')))
        bad_ = await o.evaluate("readBackup('{\"app\":\"other\"}'), document.querySelector('#toast').innerText"); ok('a wrong file is refused', "isn't a Dingus backup" in bad_, bad_)
        n0 = len(await data(o)); await bring_in(o, json.dumps({'app': 'vasek', 'version': 2, 'docs': {'../../other/x': {'a': 1}, 'secrets': {'a': 1}, 'planner/tasks/a/b': {'title': 'x'}, 'planner/tasks/fine': task('Fine')}}))
        ok('paths that aren’t Dingus’s own are ignored', len(await data(o)) == n0 + 1, list(await data(o)))
        print('Copies on this device')
        await a.clock.run_for(21000); await a.wait_for_timeout(500); await tick(a, 1000)
        L = await a.evaluate("(async () => { const db = await cpDB(); return (await cpReq(db, 'copy', 'readonly', s => s.getAll())).map(x => ({ why: x.why })); })()")
        ok('a weekly copy was made by itself', len(L or []) == 1 and L[0]['why'] == 'week', L)
        raw = await a.evaluate("(async () => { const db = await cpDB(), x = (await cpReq(db, 'copy', 'readonly', s => s.getAll()))[0]; return new TextDecoder('latin1').decode(x.data); })()")
        ok('the copy is encrypted', 'Essay' not in raw and 'Spotify' not in raw)
        ok('its key can’t be read out', await a.evaluate("(async () => { const db = await cpDB(), k = await cpReq(db, 'key', 'readonly', s => s.get('k')); try { await crypto.subtle.exportKey('raw', k); return false; } catch (e) { return true; } })()"))
        await a.evaluate("removeTask('t1')"); await tick(a, 1500); ok('task deleted', U + '/planner/tasks/t1' not in await data(a))
        await a.evaluate("openSheet('settings')"); await tick(a, 500); await a.evaluate("document.querySelector('.copies').scrollIntoView({block: 'center'})"); await a.wait_for_timeout(150)
        await shot(a, 'copy_settings'); await layout(a, 'copies in Settings'); await small(a, '.copies button', 'copies')
        await a.click('[data-act=cp-open]'); await a.wait_for_timeout(300); await tick(a, 500); await shot(a, 'copy_import'); await a.click('[data-act=imp-go]')
        for _ in range(12): await tick(a, 500)
        compare('put back from the copy', W, await data(a))
        r = await open_app(b, PHONE, W, NOW, ru=True); await r.evaluate("openSheet('settings')"); await tick(r, 500); await r.click('[data-act=cp-now]'); await tick(r, 700); await r.wait_for_timeout(300); await tick(r, 500)
        await r.evaluate("document.querySelector('.copies').scrollIntoView({block: 'center'})"); await r.wait_for_timeout(150); await russian(r, '.copies', 'copies'); await layout(r, 'Russian copies'); await shot(r, 'copy_ru')
        await r.click('[data-act=cp-open]'); await r.wait_for_timeout(300); await tick(r, 500); await russian(r, '#sheet', 'import sheet'); await layout(r, 'Russian import')
        await b.close()
    finish()
asyncio.run(main())
