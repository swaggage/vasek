"""How alarms stop: your usual way, weekends, one alarm on its own, old alarms with maths, and what the phone is sent.
The alarm screen itself (ring.html) too: tap, hold, swipe and challenge. Usage: python3 test/stop.py"""
import asyncio, datetime, json
from kit import *
NOW = datetime.datetime(2026, 12, 23, 13, 0)  # a Wednesday
RING = (ROOT.parent / 'android-app' / 'www' / 'ring.html').as_uri()
AL = lambda t, **k: dict({'t': t, 'days': [1, 2, 3, 4, 5], 'on': True, 'label': '', 'snd': '', 'vib': True, 'ramp': True, 'snz': 10, 'snzMax': 3, 'task': 'none', 'lvl': 'normal', 'chk': 0, 'skip': None, 'at': 1}, **k)
def seed(**sl):
    return {U + '/planner': planner(sleep=dict({'wake': '07:30', 'need': 480}, **sl)), U + '/sleep': {'alarms': {'a1': AL('07:30'), 'a2': AL('08:00', task='math', lvl='easy'), 'a3': AL('09:30', days=[6, 7])}, 'nights': {}, 'cur': None}}
async def sent(page):
    await tick(page, 600); c = await calls(page, 'setAlarms'); return {a['id']: a for a in c[-1]['alarms']} if c else {}
async def ring(b, size, info, ru=False):
    ctx = await b.new_context(viewport={'width': size[0], 'height': size[1]}, has_touch=True, is_mobile=True); page = await ctx.new_page()
    page.on('pageerror', lambda e: errors.append('ring: ' + str(e)))
    await page.add_init_script('window.__did = []; window.VasekRing = {info: () => ' + json.dumps(json.dumps(dict({'label': 'Uni', 'snz': 10, 'canSnooze': True, 'snzLeft': 2, 'lvl': 'easy', 'ru': int(ru)}, **info))) + ', dismiss: () => __did.push("stop"), snooze: () => __did.push("snooze"), quiet: () => {}, buzz: () => __did.push("buzz")};')
    await page.goto(RING); await page.wait_for_timeout(120); return page
did = lambda page: page.evaluate("__did.filter(x => x !== 'buzz')")
async def fits(page, name):
    r = await page.evaluate("""() => { const B = [...document.querySelectorAll('.lbl,.clock,.date,.acts>*,.task:not([hidden])')].filter(e => e.offsetParent && !e.classList.contains('sun')).map(e => [e.className || e.id, e.getBoundingClientRect()]), out = [];
      for (const [n, r] of B) if (r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.left < -1 || r.top < -1) out.push(n + ' off screen'); for (let i = 1; i < B.length; i++) if (B[i][1].top < B[i - 1][1].bottom - 1 && B[i][1].bottom > B[i - 1][1].top + 1) out.push(B[i - 1][0] + ' over ' + B[i][0]); return out; }""")
    ok('fits: ' + name, not r, r)
async def app(b):
    print('What the phone is sent')
    p = await open_app(b, PHONE, seed(), NOW, native=True); s = await sent(p)
    ok('a plain alarm is a tap', s['a1']['stop'] == 'tap' and s['a1']['task'] == 'none', s['a1']); ok('an old alarm with maths keeps it', s['a2']['stop'] == 'chal' and s['a2']['task'] == 'math' and s['a2']['lvl'] == 'easy', s['a2'])
    ok('nothing extra when weekends are the same', 'we' not in s['a1'])
    print('Your usual way'); await p.evaluate("lifeGo('sleep')"); await tick(p); await p.click('[data-act=st-open]'); await tick(p)
    await shot(p, 'stop_set'); await layout(p, 'How alarms stop'); await small(p, '.stp button', 'stop tiles')
    await p.click('[data-act=st-all][data-v=hold]'); s = await sent(p); ok('hold for every alarm without its own', s['a1']['stop'] == 'hold' and s['a3']['stop'] == 'hold' and s['a2']['stop'] == 'chal', s)
    await p.click('label:has(#st-split)'); s = await sent(p); ok('weekends differ', s['a1']['stop'] == 'hold' and s['a1']['we'] == {'stop': 'tap', 'task': 'none', 'lvl': 'normal'} and 'we' not in s['a2'], s)
    await p.click('[data-act=st-all][data-v=chal]'); await tick(p); await p.click('[data-act=st-chal][data-v=shake]'); s = await sent(p); await shot(p, 'stop_set_we'); await layout(p, 'weekends and a challenge')
    ok('a challenge as the usual way', s['a1']['task'] == 'shake' and s['a1']['we']['task'] == 'none', s['a1'])
    await p.click('[data-act=st-reset]'); s = await sent(p); ok('maths off for the old alarm', s['a2']['task'] == 'shake', s['a2']); ok('its row is gone', not await p.is_visible('[data-act=st-reset]'))
    await p.click('#toastUndo, #toast button'); s = await sent(p); ok('undo brings it back', s['a2']['task'] == 'math' and s['a2']['lvl'] == 'easy', s['a2'])
    await p.click('[data-act=st-all][data-v=tap]'); await p.click('label:has(#st-split)'); s = await sent(p); ok('back to a tap', s['a1']['stop'] == 'tap' and 'we' not in s['a1'], s['a1'])
    await p.click('#sheet [data-act=close]'); await tick(p)
    print('One alarm on its own'); await p.click('[data-act=al-edit][data-id=a2]'); await tick(p); await shot(p, 'stop_alarm'); await layout(p, 'alarm')
    y = await p.evaluate("[document.querySelector('.stp').getBoundingClientRect().top, document.querySelector('.aldays').getBoundingClientRect().top]"); ok('near the top of the alarm', y[0] < y[1], y)
    await p.click('[data-act=st-own][data-v=tap]'); await p.click('[data-act=al-test]'); t = (await calls(p, 'testRing'))[-1]['alarm']; ok('Try it uses the new way', t['stop'] == 'tap' and t['task'] == 'none', t)
    await p.click('[data-act=al-save]'); s = await sent(p); ok('tapped alarm never has maths', s['a2']['stop'] == 'tap' and s['a2']['task'] == 'none', s['a2'])
    await p.click('[data-act=al-edit][data-id=a1]'); await tick(p); await p.click('[data-act=st-own][data-v=chal]'); await p.click('[data-act=al-task][data-v=memory]'); await tick(p); await shot(p, 'stop_alarm_chal'); await layout(p, 'alarm with a challenge')
    await p.click('[data-act=al-save]'); s = await sent(p); ok('its own challenge', s['a1']['task'] == 'memory' and s['a3']['stop'] == 'tap', s['a1'])
    await p.click('[data-act=al-edit][data-id=a1]'); await tick(p); await p.click('[data-act=st-own][data-v=usual]'); await p.click('[data-act=al-save]'); s = await sent(p); ok('back to the usual way', s['a1']['stop'] == 'tap' and s['a1']['task'] == 'none', s['a1'])
    await shot(p, 'stop_sleep'); await layout(p, 'Sleep')
    print('An older phone app'); old = "Object.defineProperty(window, '__old', {value: 1}); Capacitor.PluginHeaders = [{name: 'VasekAlarm', methods: [{name: 'setAlarms'}, {name: 'permissions'}, {name: 'getEvents'}, {name: 'openUrl'}]}];"
    o = await open_app(b, PHONE, seed(stop='chal', stopWe='hold', chal='type'), NOW, native=True, extra=old); s = await sent(o)
    ok('gets one answer: the next ring’s', 'we' not in s['a1'] and s['a1']['task'] == 'type' and s['a3']['task'] == 'none', s); await o.evaluate("lifeGo('sleep')"); await tick(o); await o.click('[data-act=st-open]'); await tick(o)
    ok('says it needs the newest phone app', await o.is_visible('.stold')); await shot(o, 'stop_old'); await o.click('[data-act=app-get]'); ok('and opens the download', 'vasek.apk' in str(await calls(o, 'openUrl')))
async def sizes(b):
    for size, n in ((PHONE, 'phone'), (LAPTOP, 'laptop')):
        r = await open_app(b, size, seed(stop='chal', stopWe='swipe'), NOW, ru=True, native=size is PHONE); await r.evaluate("lifeGo('sleep')"); await tick(r); await r.evaluate("document.querySelector('.alc').scrollIntoView({block: 'center'})"); await russian(r, '.alc', 'alarms card ' + n); await layout(r, 'Russian Sleep ' + n)
        await r.click('[data-act=st-open]'); await tick(r); await shot(r, 'stop_ru_' + n); await russian(r, '#sheet', 'How alarms stop ' + n); await layout(r, 'Russian How alarms stop ' + n); await r.click('#sheet [data-act=close]'); await tick(r)
        await r.click('[data-act=al-edit][data-id=a2]'); await tick(r); await shot(r, 'stop_ru_alarm_' + n); await russian(r, '#sheet', 'alarm ' + n); await layout(r, 'Russian alarm ' + n)
    l = await open_app(b, LAPTOP, seed(), NOW); await l.evaluate("lifeGo('sleep')"); await tick(l); await layout(l, 'Sleep laptop'); await l.click('[data-act=al-edit][data-id=a2]'); await tick(l); await shot(l, 'stop_laptop'); await layout(l, 'alarm laptop')
async def screen(b):
    print('The alarm screen')
    for size in (PHONE, (360, 720)):
        t = await ring(b, size, {'stop': 'tap', 'task': 'none'}); await fits(t, f'tap {size[0]}'); await t.click('#stop'); ok('tap stops it', await did(t) == ['stop'])
        h = await ring(b, size, {'stop': 'hold', 'task': 'none'}); await fits(h, f'hold {size[0]}'); await h.screenshot(path=str(OUT / f'ring_hold_{size[0]}.png'))
        bx = await h.locator('#stop').bounding_box(); x, y = bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2
        await h.mouse.move(x, y); await h.mouse.down(); await h.wait_for_timeout(500); await h.mouse.up(); await h.wait_for_timeout(1300); ok('a short press doesn’t stop it', await did(h) == [])
        await h.mouse.down(); await h.wait_for_timeout(900); await h.screenshot(path=str(OUT / f'ring_holding_{size[0]}.png')); ok('not before a second and a half', await did(h) == []); await h.wait_for_timeout(1000); ok('a long press stops it', await did(h) == ['stop'], await did(h)); await h.mouse.up()
        w = await ring(b, size, {'stop': 'swipe', 'task': 'none'}); await fits(w, f'swipe {size[0]}'); await w.screenshot(path=str(OUT / f'ring_swipe_{size[0]}.png'))
        k = await w.locator('#knob').bounding_box(); x, y = k['x'] + k['width'] / 2, k['y'] + k['height'] / 2
        await w.mouse.move(x, y); await w.mouse.down(); await w.mouse.move(x + 110, y, steps=6); await w.mouse.up(); await w.wait_for_timeout(350); ok('half-way slides back', await did(w) == [] and abs((await w.locator('#knob').bounding_box())['x'] - k['x']) < 2)
        await w.mouse.move(x, y); await w.mouse.down(); await w.mouse.move(x + size[0], y, steps=8); await w.mouse.up(); await w.wait_for_timeout(300); ok('all the way stops it', await did(w) == ['stop'], await did(w))
        c = await ring(b, size, {'stop': 'chal', 'task': 'math'}); await fits(c, f'maths {size[0]}'); await c.click('#stop'); await c.wait_for_timeout(100); ok('a challenge has to be done', await did(c) == [] and await c.is_visible('.pad')); await fits(c, f'maths open {size[0]}')
    a = await ring(b, PHONE, {'stop': 'hold', 'task': 'none'}); await a.evaluate("document.getElementById('stop').click()"); ok('screen readers can press Hold', await did(a) == ['stop'])
    a = await ring(b, PHONE, {'stop': 'swipe', 'task': 'none'}); await a.evaluate("document.getElementById('knob').click()"); ok('screen readers can press Swipe', await did(a) == ['stop'])
    a = await ring(b, PHONE, {'stop': 'hold', 'task': 'none'}); await a.focus('#stop'); await a.keyboard.down('Space'); await a.wait_for_timeout(1750); await a.keyboard.up('Space'); ok('a keyboard can hold it', await did(a) == ['stop'], await did(a))
    a = await ring(b, PHONE, {'stop': 'hold', 'task': 'none'}); await a.click('#snz'); ok('snooze still works', await did(a) == ['snooze'])
    for m in ('hold', 'swipe'): r = await ring(b, (360, 720), {'stop': m, 'task': 'none'}, ru=True); await fits(r, m + ' in Russian'); ok(m + ' in Russian', not await r.evaluate("/[A-Za-z]{3,}/.test(document.querySelector('.acts').innerText)")); await r.screenshot(path=str(OUT / f'ring_{m}_ru.png'))
    r = await ring(b, PHONE, {'stop': 'chal', 'task': 'type'}, ru=True); await r.click('#stop'); await r.fill('#typ', 'нет'); await r.click('#tok'); await r.wait_for_timeout(100); ok('the Russian sentence has to match', await did(r) == [])
    await r.fill('#typ', await r.inner_text('.phrase')); await r.wait_for_timeout(900); ok('and works when it does', await did(r) == ['stop'], await did(r))
    o = await ring(b, PHONE, {'task': 'none'}); await o.click('#stop'); ok('an alarm saved before the update still stops', await did(o) == ['stop'])
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); await asyncio.gather(app(b), sizes(b), screen(b)); await b.close()
    finish()
asyncio.run(main())
