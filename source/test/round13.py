"""Round 13 (December 2026): the melatonin window, swipe to replan, the companion's shop / seasonal items /
growing up, the cat as the loader and the weekly review build-up, spotted subscriptions, phone time, and Food."""
import asyncio, pathlib, datetime, json
src = pathlib.Path(__file__).with_name('sleep.py').read_text()
exec(src.split('async def main')[0].replace('__file__', repr(str(pathlib.Path(__file__).with_name('sleep.py')))))
# the phone's answers for this round
PHONE = r'''
(() => { const real = window.Capacitor.nativePromise;
  window.__ptAllowed = true;
  window.Capacitor.nativePromise = (p, m, o) => {
    if (p === 'VasekAlarm' && m === 'phoneTime') { real(p, m, o);
      if (!window.__ptAllowed) return Promise.resolve({ allowed: false });
      const day = (i, mins, pk) => ({ d: new Date(Date.now() - (6 - i) * 864e5).toISOString().slice(0, 10), ms: mins * 60000, pickups: pk });
      const h = Array.from({ length: 24 }, (_, i) => i < 8 ? 0 : i > new Date().getHours() ? 0 : (i * 7 % 23) * 60000);
      return Promise.resolve({ allowed: true, at: Date.now(), days: [day(0, 252, 80), day(1, 301, 95), day(2, 188, 60), day(3, 240, 77), day(4, 320, 101), day(5, 210, 66), day(6, 143, 48)],
        today: { ms: 143 * 60000, pickups: 48, first: Date.now() - 9 * 3600e3, longest: 97 * 60000, longFrom: Date.now() - 5 * 3600e3, longTo: Date.now() - 5 * 3600e3 + 97 * 60000, hours: h,
          apps: [{ pkg: 'com.instagram.android', n: 'Instagram', ms: 52 * 60000 }, { pkg: 'com.zhiliaoapp.musically', n: 'TikTok', ms: 41 * 60000 }, { pkg: 'com.whatsapp', n: 'WhatsApp', ms: 22 * 60000 }, { pkg: 'com.vasek.app', n: 'Dingus', ms: 9 * 60000 }] } });
    }
    if (p === 'VasekAlarm' && m === 'fetchText' && /openfoodfacts/.test(o.url)) { real(p, m, o);
      return Promise.resolve({ status: 200, text: JSON.stringify({ products: [
        { product_name: 'Greek Style Yogurt', brands: 'Tesco', serving_size: '125 g', serving_quantity: 125, nutriments: { 'energy-kcal_100g': 115, proteins_100g: 4.6, carbohydrates_100g: 5.2, fat_100g: 8.4 } },
        { product_name: 'Strawberry Yogurt', brands: ['xx:Müller'], nutriments: { energy_100g: 418, proteins_100g: 3.5, carbohydrates_100g: 14, fat_100g: 2.7 } },
        { product_name: '', nutriments: {} }] }) }); }
    return real(p, m, o); };
})();
'''
def seed13():
    S = seed()
    T = lambda i, **k: dict({'notes': '', 'week': None, 'duration': None, 'repeat': None, 'priority': 'medium', 'subtasks': [], 'done': False, 'doneAt': None, 'doneDates': {}, 'overrides': {}, 'createdAt': 2 + i, 'updatedAt': 1}, **k)
    S[U + '/planner/tasks/t2'] = T(2, title='Reply to landlord', date=iso(TODAY), start=None)
    S[U + '/planner/tasks/t3'] = T(3, title='Call the bank', date=iso(TODAY), start='16:00', duration=30)
    S[U + '/money'] = {'bal': {'p': 84000, 'd': iso(TODAY), 'at': 1}, 'pay': {'d': iso(TODAY + datetime.timedelta(days=30)), 'p': 0}, 'subs': {}}
    tx = lambda d, n, p: {'k': 'out', 'p': p, 'c': 'other', 'n': n, 'd': d, 'at': 1}
    S[U + '/money/months/2026-10'] = {'tx': {'a1': tx('2026-10-03', 'SPOTIFY P2F3A1', 1199), 'a2': tx('2026-10-14', 'Greggs', 345)}}
    S[U + '/money/months/2026-11'] = {'tx': {'b1': tx('2026-11-03', 'SPOTIFY P5K2Q9', 1199), 'b2': tx('2026-11-20', 'Netflix.com', 1099), 'b3': tx('2026-11-21', 'Tesco Stores', 2210)}}
    S[U + '/money/months/2026-12'] = {'tx': {'c1': tx('2026-12-03', 'SPOTIFY P7Z1W0', 1199), 'c2': tx('2026-12-05', 'Tesco Stores', 1890)}}
    return S
async def open13(b, w, h, t):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True)
    page = await ctx.new_page()
    page.on('pageerror', lambda e: errors.append(str(e))); page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    await page.clock.install(time=t)
    await page.add_init_script('window.__VASEK_START="home";' + NATIVE + PHONE + 'window.__SEED=' + json.dumps(seed13()) + ';' + MOCK)
    await page.goto(URL); await page.clock.run_for(4400); await page.wait_for_timeout(400)
    await page.evaluate("document.getAnimations().forEach(a => { try { if (a.timeline === document.timeline) a.finish(); } catch (e) {} })")
    return page
async def snap(page, name):
    await page.wait_for_timeout(250); await page.screenshot(path=str(OUT / f'r13_{name}.png'))
async def swipe(page, sel, dx):
    bx = await page.locator(sel).first.bounding_box(); cdp = await page.context.new_cdp_session(page)
    x0, y = bx['x'] + bx['width'] * 0.7, bx['y'] + bx['height'] / 2
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x0, 'y': y}]})
    for i in range(1, 15): await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x0 + dx * i / 14, 'y': y + i * 0.3}]}); await page.wait_for_timeout(16)
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await page.wait_for_timeout(350)

async def laptop(b):
    ctx = await b.new_context(viewport={'width': 1280, 'height': 860})
    page = await ctx.new_page(); page.on('pageerror', lambda e: errors.append(str(e)))
    await page.clock.install(time=datetime.datetime(2026, 12, 11, 9, 30))
    S = seed13(); base = datetime.date(2026, 12, 11); days = {}
    for i in range(1, 45):
        d = base - datetime.timedelta(days=i); m = 150 + (i * 37) % 160
        days.setdefault(d.isoformat()[:7], {})[d.isoformat()] = {'m': m, 'p': 40 + i % 30} if i > 3 else {'m': m, 'p': 55, 'f': '08:1' + str(i), 'b': 80, 'bf': '14:00', 'bt': '15:20', 'h': [0] * 8 + [10] * 16, 'a': [['Instagram', 60], ['TikTok', 40]], 'at': 1}
    days['2026-12']['2026-12-11'] = {'m': 95, 'p': 30, 'f': '08:02', 'b': 61, 'bf': '07:00', 'bt': '08:01', 'h': [0] * 8 + [12, 30, 20] + [0] * 13, 'a': [['Instagram', 40], ['WhatsApp', 20]], 'at': int(datetime.datetime(2026, 12, 11, 9, 20).timestamp() * 1000)}
    for ym, dd in days.items(): S[U + '/phone/months/' + ym] = {'d': dd}
    await page.add_init_script('window.__VASEK_START="home";window.__SEED=' + json.dumps(S) + ';' + MOCK)
    await page.goto(URL); await page.clock.run_for(4400); await page.wait_for_timeout(500)
    print('laptop home tile:', await page.evaluate("[...document.querySelectorAll('main .ht')].map(t => t.innerText.replace(/\\n/g,' ')).filter(t => /Phone/.test(t))"))
    await page.evaluate("lifeGo('phone')"); await page.wait_for_timeout(500)
    print('laptop phone page:', (await page.evaluate("document.querySelector('main').innerText.replace(/\\n+/g,' | ')"))[:700])
    await page.screenshot(path=str(OUT / 'r13_p_laptop_phone.png'), full_page=True)
    await page.evaluate("document.querySelector('[data-act=pt-day][aria-label=\"Day before\"]').click()"); await page.wait_for_timeout(300)
    print('day before:', (await page.evaluate("document.querySelector('.pthero').innerText.replace(/\\n+/g,' | ')")))
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        page = await open13(b, 412, 900, datetime.datetime(2026, 12, 9, 20, 41, 30))
        # --- 17: melatonin window
        print('melatonin band on the arc:', await page.evaluate("!!document.querySelector('main .harc .arc-mel')"), '| chip:', await page.evaluate("(document.querySelector('main .arc-melc')||{}).innerText"))
        await snap(page, 'a_home')
        await page.evaluate("document.querySelector('main .harc').click()"); await page.wait_for_timeout(300)
        print('energy sheet labels it:', await page.evaluate("[...document.querySelectorAll('#sheet .arc-lb')].map(e => e.textContent)"), '|', await page.evaluate("[...document.querySelectorAll('#sheet .eph li')].pop().innerText.replace(/\\n/g,' ')"))
        await page.evaluate('closeSheet()')
        # --- 14: swipe to replan
        await page.evaluate("tabGo('home')"); await page.wait_for_timeout(300)
        rows = await page.evaluate("[...document.querySelectorAll('main .row[data-id]')].map(r => r.dataset.id + ':' + r.innerText.split('\\n')[0])"); print('day rows:', rows)
        await page.evaluate("document.querySelector('main .row[data-id=t2]').scrollIntoView({block:'center'})"); await page.wait_for_timeout(200)
        await swipe(page, 'main .row[data-id=t2]', -190)
        print('swiped open:', await page.evaluate("!!document.querySelector('main .row.sw[data-id=t2]')"), '| buttons:', await page.evaluate("[...document.querySelectorAll('main .row.sw .swx button')].map(b => b.innerText)"))
        await snap(page, 'b_swipe')
        await page.evaluate("document.querySelector('main .row.sw .swx [data-v=tom]').click()"); await page.wait_for_timeout(300)
        print('Tomorrow ->', await page.evaluate("__vasekT.S.tasks.get('t2').date"), '| toast:', await page.evaluate("document.querySelector('#toastMsg').textContent"))
        await page.evaluate("document.querySelector('main .row[data-id=t3]').scrollIntoView({block:'center'})"); await page.wait_for_timeout(200)
        await swipe(page, 'main .row[data-id=t3]', -190)
        await page.evaluate("document.querySelector('main .row.sw .swx [data-v=later]').click()"); await page.wait_for_timeout(300)
        print('Later today (timed, 16:00) ->', await page.evaluate("__vasekT.S.tasks.get('t3').start"), '|', await page.evaluate("document.querySelector('#toastMsg').textContent"))
        await swipe(page, 'main .row[data-id=t1]', -40)
        print('a short swipe springs back:', not await page.evaluate("!!document.querySelector('main .row.sw')"))
        # --- 7, 10, 12: the companion
        await page.evaluate("lifeGo('pet')"); await page.wait_for_timeout(300)
        print('coins:', await page.evaluate("coins()"), '| seasonal:', await page.evaluate("(document.querySelector('.sea-h')||{}).innerText"))
        await page.evaluate("document.querySelector('.stile[data-v=santa]').click()"); await page.wait_for_timeout(300)
        print('bought santa hat:', await page.evaluate("JSON.stringify(__vasekT.S.settings.comp.own)"), '| wearing:', await page.evaluate("!!document.querySelector('main .pethero .pet.wh .w-santa')"), '| coins now', await page.evaluate('coins()'))
        await page.evaluate("document.querySelector('[data-act=shop-tab][data-v=bg]').click()"); await page.wait_for_timeout(200)
        await page.evaluate("document.querySelector('.stile[data-v=snow]').click()"); await page.wait_for_timeout(300)
        await page.evaluate("document.querySelector('[data-act=shop-tab][data-v=bed]').click()"); await page.wait_for_timeout(200)
        await page.evaluate("__vasekT.S.settings.comp.own.box = 1; __vasekT.S.settings.comp.wear.bed = 'box'; render()"); await page.wait_for_timeout(300)
        print('background and bed:', await page.evaluate("document.querySelector('main .pethero').className"), '|', await page.evaluate("!!document.querySelector('main .pethero .pbed')"))
        await page.evaluate("document.querySelector('main .lv').scrollTop = 0"); await snap(page, 'c_pet')
        await page.evaluate("document.querySelector('.card.shop').scrollIntoView()"); await snap(page, 'c_shop')
        await page.evaluate("document.querySelector('[data-act=shop-tab][data-v=hat]').click()"); await page.wait_for_timeout(200)
        print('too expensive:', await page.evaluate("__vasekT.S.settings.comp.own.crown ? 'bought?!' : (document.querySelector('.stile[data-v=crown]').click(), document.querySelector('#toastMsg').textContent)"))
        await page.evaluate("document.querySelector('.stile[data-v=santa]').click()"); await page.wait_for_timeout(200)
        print('tap owned to take off:', await page.evaluate("!!document.querySelector('main .pethero .w-santa')"))
        await page.evaluate("document.querySelector('.stile[data-v=santa]').click()")
        # growing up
        await page.evaluate("delete __vasekT.S.settings.comp.seen; petGrowCheck()"); await page.wait_for_timeout(300)
        print('first look only remembers the stage:', await page.evaluate("__vasekT.S.settings.comp.seen"), '| overlay:', await page.evaluate("!!document.querySelector('.grow')"))
        await page.evaluate("__vasekT.S.settings.comp.seen = -1; petGrowCheck()"); await page.wait_for_timeout(700)
        print('grew up moment:', await page.evaluate("(document.querySelector('.grow')||{}).innerText"))
        await snap(page, 'd_grow')
        await page.evaluate("(window.__listeners['App.backButton']||[]).forEach(f => f())"); await page.wait_for_timeout(400)
        print('Back closes it:', not await page.evaluate("!!document.querySelector('.grow')"), '| still on', await page.evaluate("__vasekT.S.view + '/' + __vasekT.S.life"))
        # --- 13: the cat as the loader, and the weekly review's build-up
        await page.evaluate("setStatus('loading')"); print('loader is the cat:', await page.evaluate("!!document.querySelector('#note .ldr.cat')")); await page.evaluate("setStatus('ok')")
        await page.evaluate("localStorage.removeItem('vasek.wrprep'); openWR()"); await page.wait_for_timeout(500)
        print('review build-up:', await page.evaluate("(document.querySelector('#sheet .wprep')||{}).innerText"))
        await snap(page, 'e_wrprep')
        await page.clock.run_for(2800); await page.wait_for_timeout(300)
        print('then the numbers:', await page.evaluate("!!document.querySelector('#sheet .wrs.wr-reveal')"))
        await page.evaluate("closeSheet(); openWR()"); await page.wait_for_timeout(200)
        print('second time straight in:', not await page.evaluate("!!document.querySelector('#sheet .wprep')"))
        await page.evaluate('closeSheet()')
        # --- 22: spotted subscriptions
        await page.evaluate("lifeGo('money')"); await page.wait_for_timeout(400)
        print('spotted:', await page.evaluate("[...document.querySelectorAll('.ssrow')].map(r => r.innerText.replace(/\\n/g, ' '))"))
        await page.evaluate("document.querySelector('.sspot').scrollIntoView({block:'center'})"); await snap(page, 'f_subs')
        await page.evaluate("document.querySelector('.ssrow [data-act=ss-add][data-v=spotify]').click()"); await page.wait_for_timeout(300)
        print('add opens the sheet filled in:', await page.evaluate("JSON.stringify(__vasekT.S.lsh)"))
        await page.evaluate("subSave()"); await page.wait_for_timeout(300)
        await page.evaluate("document.querySelector('.ssrow [data-act=ss-no]').click()"); await page.wait_for_timeout(300)
        print('after add + not one:', await page.evaluate("[...document.querySelectorAll('.ssrow')].length"), '| subNo', await page.evaluate("JSON.stringify(__vasekT.S.money.subNo)"))
        # --- 1: phone time
        await page.evaluate("tabGo('home')"); await page.wait_for_timeout(500)
        print('home tile:', await page.evaluate("[...document.querySelectorAll('main .ht')].map(t => t.innerText.replace(/\\n/g,' ')).filter(t => /Phone/.test(t))"))
        await page.evaluate("lifeGo('phone')"); await page.wait_for_timeout(400)
        print('phone page:', (await page.evaluate("document.querySelector('main .lv').innerText.replace(/\\n/g,' | ')"))[:420])
        await snap(page, 'g_phone')
        await page.evaluate("window.__ptAllowed = false; __vasekT.S.ptAt = 0; document.dispatchEvent(new Event('visibilitychange'))"); await page.wait_for_timeout(300)
        print('without access:', (await page.evaluate("document.querySelector('main .lv').innerText.replace(/\\n/g,' | ')"))[:200])
        await page.evaluate("document.querySelector('[data-act=pt-allow]').click()")
        print('opens settings:', [c[2] for c in await page.evaluate('window.__calls') if c[1] == 'openSettings'][-1:])
        await snap(page, 'g_phone_off')
        await page.evaluate("window.__ptAllowed = true; document.dispatchEvent(new Event('visibilitychange'))")

        # saved to the account, and the laptop shows it with a longer history
        await page.evaluate("tabGo('home')"); await page.wait_for_timeout(300); await page.evaluate("lifeGo('phone')"); await page.wait_for_timeout(600)
        saved = await page.evaluate("JSON.stringify(Object.keys(__vasekT.S.phist).sort().map(d => d + ':' + __vasekT.S.phist[d].m + (__vasekT.S.phist[d].a ? '+apps' : '')))")
        print('saved to account:', saved)
        print('database:', await page.evaluate("JSON.stringify([...window.__data].filter(([k]) => k.includes('/phone/')).map(([k, v]) => [k.split('/').pop(), Object.keys(v.d || {}).length + ' days', (v.d['2026-12-09'] || {}).m, ((v.d['2026-12-09'] || {}).a || []).length + ' apps']))"))
        # --- 27: Food
        await page.evaluate("lifeGo('food')"); await page.wait_for_timeout(400)
        print('food first look:', (await page.evaluate("document.querySelector('main .lv').innerText.replace(/\\n/g,' | ')"))[:260])
        await snap(page, 'h_food_empty')
        await page.evaluate("document.querySelector('[data-act=fg-open][data-v=calc]').click()"); await page.wait_for_timeout(300)
        await page.click('[data-act=fg-sex][data-v=f]'); await page.fill('#fg-age', '20'); await page.fill('#fg-h', '165'); await page.fill('#fg-w', '60')
        await page.click('[data-act=fg-act][data-v="1.375"]')
        print('worked out:', await page.evaluate("document.querySelector('#fg-res').innerText.replace(/\\n/g,' ')"))
        await snap(page, 'i_goal')
        await page.click('[data-act=fg-save]'); await page.wait_for_timeout(300)
        print('goal:', await page.evaluate("JSON.stringify(__vasekT.S.food.goal)"))
        # add: search, one-tap +, portions, quick add, online
        await page.evaluate("foodAdd('b')"); await page.wait_for_timeout(300)
        print('add sheet first look:', (await page.evaluate("document.querySelector('#fa-res').innerText.replace(/\\n/g,' | ')"))[:200])
        await page.fill('#fa-q', 'porr'); await page.wait_for_timeout(150)
        print('search porr:', await page.evaluate("[...document.querySelectorAll('#fa-res .fa-t b')].map(b => b.textContent)"))
        await snap(page, 'j_add')
        await page.evaluate("document.querySelector('#fa-res .fa-q').click()"); await page.wait_for_timeout(300)
        await page.evaluate("foodAdd('l')"); await page.fill('#fa-q', 'sandwich tuna'); await page.wait_for_timeout(150)
        await page.evaluate("document.querySelector('#fa-res .fa-t').click()"); await page.wait_for_timeout(200)
        await page.click('[data-act=fa-mult][data-v="1.5"]'); print('1½ portions:', await page.evaluate("document.querySelector('#fa-kc').textContent"))
        await snap(page, 'k_pick')
        await page.click('[data-act=fa-add]'); await page.wait_for_timeout(300)
        await page.evaluate("foodAdd('s')"); await page.click('[data-act=fa-quickform]'); await page.fill('#fq-n', 'birthday cake'); await page.fill('#fq-k', '350'); await page.click('[data-act=fq-save]'); await page.wait_for_timeout(300)
        await page.evaluate("foodAdd('s')"); await page.fill('#fa-q', 'yogurt'); await page.wait_for_timeout(100); await page.click('[data-act=fa-web]'); await page.wait_for_timeout(500)
        print('online:', await page.evaluate("[...document.querySelectorAll('#fa-res .fa-t')].map(b => b.innerText.replace(/\\n/g,' '))"))
        print('fetched with', [c[2].get('ua') for c in await page.evaluate('window.__calls') if c[1] == 'fetchText'][-1:])
        await snap(page, 'l_online')
        await page.evaluate("document.querySelector('#fa-res .fa-t').click()"); await page.wait_for_timeout(200)
        print('per 100 g -> serving:', await page.evaluate("document.querySelector('#fa-g').value + ' g = ' + document.querySelector('#fa-kc').textContent + ' kcal'"))
        await page.fill('#fa-g', '200'); print('200 g:', await page.evaluate("document.querySelector('#fa-kc').textContent"))
        await page.click('[data-act=fa-add]'); await page.wait_for_timeout(300)
        # water
        await page.evaluate("document.querySelector('[data-act=fw-plus]').click()"); await page.evaluate("document.querySelector('[data-act=fw-plus]').click()"); await page.wait_for_timeout(100)
        await page.evaluate("document.querySelector('.wgl[data-v=\"5\"]').click()"); await page.wait_for_timeout(200)
        print('water:', await page.evaluate("document.querySelector('.fwater .fw-h').innerText.replace(/\\n/g,' ')"))
        await page.evaluate("document.querySelector('main .lv').scrollTop = 0"); await snap(page, 'm_food')
        print('food page:', (await page.evaluate("document.querySelector('main .lv').innerText.replace(/\\n/g,' | ')"))[:600])
        await page.evaluate("document.querySelector('.fmeals').scrollIntoView()"); await snap(page, 'm_food2')
        # edit an entry
        await page.evaluate("document.querySelector('.frow').click()"); await page.wait_for_timeout(200)
        await page.fill('#fe-q', '2'); print('edit to 2:', await page.evaluate("document.querySelector('#fe-kc').textContent")); await page.click('[data-act=fe-save]'); await page.wait_for_timeout(200)
        print('saved data:', await page.evaluate("JSON.stringify(Object.values(__vasekT.S.fdays)[0]).slice(0, 300)"))
        # home tile and the + menu
        await page.evaluate("tabGo('home')"); await page.wait_for_timeout(300)
        print('home food tile:', await page.evaluate("[...document.querySelectorAll('main .ht')].map(t => t.innerText.replace(/\\n/g,' ')).filter(t => /Food/.test(t))"))
        await page.click('.tabs [data-act=plus]'); print('+ types:', await page.locator('#qtypes .qt').all_inner_texts())
        await page.click('#qtypes [data-v=food]'); await page.wait_for_timeout(300); print('+ Food opens:', await page.evaluate("__vasekT.S.sheet + ' on ' + __vasekT.S.life"))
        await page.evaluate('closeSheet()')
        await page.evaluate("tabGo('home')"); await page.wait_for_timeout(300); await page.evaluate("(document.querySelector('main .ht[data-v=food]') || document.querySelector('main .ht')).scrollIntoView({block:'center'})"); await snap(page, 'n_home_tiles')
        # Russian
        await page.evaluate("setLang('ru'); lifeGo('food')"); await page.wait_for_timeout(400)
        await snap(page, 'o_food_ru')
        await page.evaluate("foodAdd('d')"); await page.fill('#fa-q', 'банан'); await page.wait_for_timeout(300)
        print('Russian search:', await page.evaluate("[...document.querySelectorAll('#fa-res .fa-t b')].map(b => b.textContent).slice(0,3)"))
        await snap(page, 'o_add_ru')
        await page.evaluate("closeSheet(); lifeGo('phone')"); await page.wait_for_timeout(400); await snap(page, 'o_phone_ru')
        await page.evaluate("lifeGo('pet')"); await page.wait_for_timeout(400); await page.evaluate("document.querySelector('.card.shop').scrollIntoView()"); await snap(page, 'o_shop_ru')
        await laptop(b)
        print('errors:', errors[:5] or 'none')
asyncio.run(main())
