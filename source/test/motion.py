"""How things move (December 2026 polish): sheets slide away and can be pulled down, buttons answer a press, messages fade in
and out, nothing is stuck in the 'hover' look on a phone, and 'reduce motion' keeps only fades."""
import asyncio, datetime
from kit import *
NOW = datetime.datetime(2026, 12, 24, 12, 10)
SEED = {U + '/planner': planner(), U + '/planner/tasks/a': task('Buy bread', '2026-12-24'), U + '/planner/tasks/b': task('Read chapter 4', '2026-12-24', start='14:00', duration=60),
        U + '/planner/habits/h': {'name': 'Stretch', 'order': 1, 'doneDates': {}}}
go = peek('motion')
BYE = "document.querySelectorAll('.scrim.bye').length"
async def pull(page, dy, ms=300, y0=None, cancel=False, sel='#shTitle', dx=0):
    """a real finger on the sheet, in small steps"""
    c = await page.context.new_cdp_session(page); r = await page.locator(sel).first.bounding_box(); x, y = r['x'] + 30, y0 or r['y'] + 8; n = 10
    send = lambda t, p: c.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': p})
    await send('touchStart', [{'x': x, 'y': y}])
    for i in range(1, n + 1): await send('touchMove', [{'x': x + dx * i / n, 'y': y + dy * i / n}]); await page.wait_for_timeout(ms / n)
    await send('touchCancel' if cancel else 'touchEnd', [])
async def phone(b):
    page = await go(b, PHONE, SEED, NOW, native=True); ev = page.evaluate; S = "S.sheet"
    print('Closing a sheet')
    await ev("openSheet('settings')"); await tick(page); await settle(page); await ev("closeSheet()")
    ok('the sheet itself is gone at once', await ev("[$('#scrim').hidden, $('#sheet').innerHTML, " + S + "]") == [True, '', None])
    ok('and a copy slides away', await ev(BYE) == 1)
    ok('the copy can’t be touched or read out, and repeats no ids', await ev("(() => { const e = document.querySelector('.scrim.bye'); return e.inert && e.getAttribute('aria-hidden') === 'true' && !e.querySelector('[id]') && getComputedStyle(e).pointerEvents === 'none' })()"))
    await page.wait_for_timeout(400); ok('then it’s gone too', await ev(BYE) == 0)
    await ev("openSheet('settings')"); await ev("closeSheet()"); await ev("openSheet('settings')"); ok('opening another straight away works', await ev(BYE) == 0 and await ev(S) == 'settings' and await page.locator('#sheet #shTitle').count() == 1)
    print('Pulling it down')
    await settle(page); await pull(page, 110, 60); await page.wait_for_timeout(50)
    ok('a quick flick closes it', await ev(S) is None)
    await page.wait_for_timeout(350); await ev("openSheet('settings')"); await settle(page)
    c = await page.context.new_cdp_session(page); r = await page.locator('#shTitle').bounding_box(); x, y = r['x'] + 30, r['y'] + 8
    send = lambda t, p: c.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': p})
    top0 = await ev("$('#sheet').getBoundingClientRect().top"); await send('touchStart', [{'x': x, 'y': y}])
    for d in (6, 14, 30, 50, 60): await send('touchMove', [{'x': x, 'y': y + d}]); await page.wait_for_timeout(20)
    mid = await ev("$('#sheet').getBoundingClientRect().top"); await page.wait_for_timeout(250)
    for d in (60, 60): await send('touchMove', [{'x': x, 'y': y + d}]); await page.wait_for_timeout(120)
    await send('touchEnd', []); await page.wait_for_timeout(400)
    ok('it follows the finger', 10 < mid - top0 <= 60, [top0, mid]); ok('and a small slow pull springs back', await ev(S) == 'settings' and await ev("$('#sheet').getBoundingClientRect().top") == top0 and await ev("$('#sheet').style.transform") == '')
    await ev("$('#sheet').scrollTop = 200"); await pull(page, 120, 150, y0=500, sel='#sheet'); await page.wait_for_timeout(100); ok('scrolling inside the sheet doesn’t close it', await ev(S) == 'settings')
    await ev("closeSheet()"); await page.wait_for_timeout(350)
    print('A task you’re changing')
    await ev("openForm(S.tasks.get('a'))"); await tick(page); await settle(page); await pull(page, 140, 60); await tick(page, 100); ok('unchanged: closes quietly', await ev(S) is None and await ev("$('#toast').hidden"))
    await page.wait_for_timeout(300); await ev("openForm(S.tasks.get('a'))"); await tick(page); await page.fill('#f-title', 'Buy bread and milk'); await settle(page); await pull(page, 140, 60); await tick(page, 100)
    ok('changed: it says so', 'Closed without saving' in await page.inner_text('#toast')); await page.click('#toastUndo'); await tick(page); ok('and Go back brings it back as it was', await page.input_value('#f-title') == 'Buy bread and milk')
    await ev("closeSheet()"); await tick(page, 3000); await page.wait_for_timeout(300)
    print('Messages, presses and ticks')
    await ev("toast('Saved')"); await page.wait_for_timeout(60); o = float(await ev("getComputedStyle($('#toast')).opacity")); await page.wait_for_timeout(500); ok('a message fades in', o < 1 and await ev("getComputedStyle($('#toast')).opacity") == '1', o)
    await tick(page, 3000); await page.wait_for_timeout(350); ok('and is gone afterwards', await ev("getComputedStyle($('#toast')).display") == 'none')
    bad_ = await ev("""[...document.styleSheets].flatMap(s => { const out = [], walk = (L, hov) => { for (const r of L) { if (r.cssRules && r.media) walk(r.cssRules, hov || /hover/.test(r.media.mediaText)); else if (r.selectorText && /:hover/.test(r.selectorText) && !hov) out.push(r.selectorText); } }; try { walk(s.cssRules, false); } catch (e) {} return out; })""")
    ok('every hover look needs a mouse', not bad_, bad_)
    await ev("go('day', todayStr())"); await tick(page); await ev("S.dayList = true; render()"); await tick(page)
    await page.locator('main .row[data-id=a] .tick').click(); ok('an everyday tick is one soft ring', await ev("[document.querySelectorAll('.burst').length, document.querySelectorAll('.burst i').length]") == [1, 0])
    r = await ev("""(() => { const L = []; for (const s of document.styleSheets) { let R; try { R = s.cssRules } catch (e) { continue } const walk = R => { for (const r of R) { if (r.cssRules && !r.selectorText) walk(r.cssRules); if (r.style && /ease-in(?!-out)/.test(r.style.cssText)) L.push(r.selectorText || r.keyText); } }; walk(R); } return L; })()""")
    ok('nothing starts slowly (ease-in)', not r, r)
    print('Scrolling')
    await ev("go('home')"); await tick(page); h0 = await ev("document.querySelector('.top').offsetHeight"); await ev("document.querySelector('.home').scrollTop = 300"); await page.wait_for_timeout(200)
    ok('the title shrinks without moving the page', await ev("document.querySelector('.top').offsetHeight") == h0 and await ev("$('#h1').getBoundingClientRect().height / $('#h1').offsetHeight") < 0.85); await page.screenshot(path=str(OUT / 'mo_scrolled_p.png'))
    await page.context.close()
async def still(b):
    print('Reduce motion'); page = await go(b, PHONE, SEED, NOW, native=True, still=True); ev = page.evaluate
    await ev("openSheet('settings')"); ok('a sheet only fades', await ev("$('#sheet').getAnimations().map(a => a.animationName)") == ['fadein'])
    p = await ev("getComputedStyle(document.querySelector('.tick, .btn')).transitionProperty"); ok('colours may fade, nothing moves', 'opacity' in p and 'transform' not in p and 'scale' not in p, p)
    await page.wait_for_timeout(200); await ev("closeSheet()"); await page.wait_for_timeout(300); ok('and closes', await ev(BYE) == 0); await page.context.close()
async def laptop(b):
    print('Laptop'); page = await go(b, LAPTOP, SEED, NOW); ev = page.evaluate
    await ev("openSheet('settings')"); ok('a window grows in gently', await ev("$('#sheet').getAnimations().map(a => a.animationName)") == ['popin']); await settle(page); await page.keyboard.press('Escape')
    ok('Escape closes it', await ev("S.sheet") is None); await page.wait_for_timeout(300); ok('with nothing left behind', await ev(BYE) == 0)
    await ev("go('home')"); await tick(page); await ev("document.querySelector('.home').scrollTop = 200"); await page.wait_for_timeout(200); await page.screenshot(path=str(OUT / 'mo_scrolled_l.png')); await page.context.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); await phone(b); await still(b); await laptop(b); await b.close()
    finish()
asyncio.run(main())
