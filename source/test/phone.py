"""Things the phone does with Dingus closed: "Log it" on a card payment (logged once, wiped when switched off) and the gym
rest alert (set when a rest starts, moved, cancelled). Usage: python3 test/phone.py"""
import asyncio, datetime, json
from kit import *
NOW = datetime.datetime(2026, 12, 23, 17, 0)
T0 = ms(2026, 12, 23, 16, 40)
EXTRA = """window.__log = %s; window.__caps = %s; window.__bankOn = true; { const old = Capacitor.nativePromise; Capacitor.nativePromise = (p, m, o) => { const r = old(p, m, o);
  if (m === 'getBankLog') return Promise.resolve({items: JSON.parse(JSON.stringify(__log))}); if (m === 'clearBankLog') { __log = __log.filter(x => !o.ids.includes(x.id)); return Promise.resolve({}); }
  if (m === 'getCaptures') return Promise.resolve({items: JSON.parse(JSON.stringify(__caps))}); if (m === 'dropCapture') { __caps = __caps.filter(x => x.id !== o.id); return Promise.resolve({}); }
  if (m === 'setBank' && !o.on) { __caps = []; __log = []; } return r; }; }"""
MONEY = {'bal': {'p': 84000, 'd': '2026-12-20', 'at': 1}, 'pay': {'d': '2027-01-10', 'p': 0}, 'subs': {}}
LIVE = {'id': 'g1', 'n': 'Push', 'plan': None, 's': ms(2026, 12, 23, 16, 50), 're': None, 'rt': 0, 'ex': [{'x': 'bench', 'rest': 60, 'sets': [{'w': 60, 'r': 5, 'ok': False, 'pr': False} for _ in range(3)]}]}
def seed(**s): return {U + '/planner': planner(**dict({'bank': True}, **s)), U + '/money': MONEY, U + '/gym': {'plans': {}, 'custom': {}, 'live': LIVE}}
cap = lambda i, p, who: {'id': i, 'p': p, 'who': who, 'at': T0, 'app': 'com.revolut.revolut'}
async def txs(page): return (await data(page)).get(U + '/money/months/2026-12', {}).get('tx', {})
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        print('Log it, from the notification')
        a = await open_app(b, PHONE, seed(), NOW, native=True, extra=EXTRA % (json.dumps([cap('aa', 450, 'Tesco Express')]), json.dumps([cap('bb', 1200, 'Pret A Manger')])))
        t = await txs(a); ok('it is in your spending', list(t) == ['cpaa'] and t['cpaa']['p'] == 450 and t['cpaa']['n'] == 'Tesco Express' and t['cpaa']['d'] == '2026-12-23', t)
        ok('says so', 'Logged £4.50' in await a.inner_text('#toast')); ok('the phone let go of it', await a.evaluate("__log.length") == 0)
        await a.evaluate("cap => { __log.push(cap); dingusEvents(); }", cap('aa', 450, 'Tesco Express')); await tick(a, 600); ok('sent twice, logged once', len(await txs(a)) == 1 and await a.evaluate("__log.length") == 0, await txs(a))
        await a.evaluate("cap => { __log.push(cap); dingusEvents(); }", cap('cc', 999, 'Netflix')); await tick(a, 600); ok('while Dingus is open in the background too', 'cpcc' in await txs(a), await txs(a))
        await a.evaluate("lifeGo('money')"); await tick(a); ok('the unanswered one waits in Money', 'Pret A Manger' in await a.inner_text('.capc')); await layout(a, 'Money')
        await a.click('[data-act=cap-log]'); await tick(a); ok('and can be logged there', (await txs(a)).get('cpbb', {}).get('p') == 1200)
        await a.evaluate("cap => { __caps.push(cap); }", cap('dd', 700, 'Boots')); await a.evaluate("openSheet('settings')"); await tick(a); await a.evaluate("document.querySelector('#s-bank').closest('.fld').scrollIntoView({block: 'start'})"); await a.wait_for_timeout(120)
        await shot(a, 'bank_set'); await layout(a, 'card payments in Settings'); await a.click('[data-act=cap-off]'); await tick(a, 600)
        ok('switched off', (await calls(a, 'setBank'))[-1] == {'on': False} and not (await data(a))[U + '/planner']['settings']['bank']); ok('captures deleted', await a.evaluate("__caps.length + __log.length") == 0 and not await a.evaluate("(__vasekT.S.caps || []).length"))
        old = await open_app(b, PHONE, seed(), NOW, native=True, extra="Capacitor.PluginHeaders = [{name: 'VasekAlarm', methods: [{name: 'setBank'}, {name: 'getCaptures'}, {name: 'permissions'}, {name: 'setAlarms'}]}];")
        await old.evaluate("openSheet('settings')"); await tick(old); ok('an older phone app is asked to update', await old.is_visible('.stold')); ok('and is never asked what it can’t do', not await calls(old, 'getBankLog') and not await calls(old, 'restAlert') and not await calls(old, 'saveFile'))
        print('Gym rest'); g = await open_app(b, PHONE, seed(), NOW, native=True); await g.evaluate("lifeGo('gym')"); await tick(g)
        await g.click('[data-act=g-set][data-j="0"]'); await tick(g); c = await calls(g, 'restAlert'); now = await g.evaluate("Date.now()")
        ok('the phone is told when the rest ends', len(c) == 1 and abs(c[-1]['at'] - now - 60000) < 1500, c); ok('and what comes next', c and c[-1]['title'] == 'Rest over' and 'set 2 of 3' in c[-1]['text'], c)
        await g.clock.run_for(20000); await g.click('[data-act=g-set][data-j="1"]'); await tick(g); c2 = await calls(g, 'restAlert'); ok('the next set starts it again', len(c2) == 2 and c2[-1]['at'] > c[-1]['at'] + 15000, c2)
        await g.clock.run_for(62000); await tick(g); ok('ending by itself doesn’t cancel the alert', len(await calls(g, 'restAlert')) == 2)
        await g.click('[data-act=g-set][data-j="2"]'); await tick(g); await g.evaluate("(() => { S = __vasekT.S; S.glive = null; saveLive(); })()"); await tick(g); c = await calls(g, 'restAlert'); ok('finishing the workout cancels it', c[-1] == {'at': 0}, c)
        for size, n in ((PHONE, 'phone'), (LAPTOP, 'laptop')):
            r = await open_app(b, size, seed(), NOW, native=n == 'phone', ru=True, extra=(EXTRA % ('[]', json.dumps([cap('bb', 1200, 'Boots')]))) if n == 'phone' else ''); await r.evaluate("openSheet('settings')"); await tick(r)
            if n == 'phone': await r.evaluate("document.querySelector('#s-bank').closest('.fld').scrollIntoView({block: 'start'})"); await r.wait_for_timeout(120); await shot(r, 'bank_ru'); await russian(r, '.fld:has(#s-bank)', 'card payments')
            else: ok('no card payments on a laptop', not await r.query_selector('#s-bank'))
            await layout(r, 'Russian settings ' + n)
        await b.close()
    finish()
asyncio.run(main())
