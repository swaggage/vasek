# The December 2026 additions: bottom bar, Review, tags, countdowns, calendars, planning, weekly habits, money, shopping, gym, sleep
import asyncio, json, pathlib, datetime, re, random, sys
_g = {'__file__': str(pathlib.Path(__file__).resolve().parent / 'sleep.py')}; exec((pathlib.Path(__file__).resolve().parent / 'sleep.py').read_text().split('async def main')[0], _g)
U, TODAY, ms, iso, audit, txt, data, calls, errors, OUT, base_seed = [_g[k] for k in ['U', 'TODAY', 'ms', 'iso', 'audit', 'txt', 'data', 'calls', 'errors', 'OUT', 'seed']]
async def shot(page, name):
    await page.wait_for_timeout(200); await page.screenshot(path=str(OUT / f'plus_{name}.png'))
ICS = r'''BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VTIMEZONE
TZID:GMT Standard Time
END:VTIMEZONE
BEGIN:VEVENT
UID:lec1
DTSTART;TZID=GMT Standard Time:20261124T090000
DTEND;TZID=GMT Standard Time:20261124T110000
RRULE:FREQ=WEEKLY;BYDAY=TU,TH;UNTIL=20270320T000000Z
EXDATE;TZID=GMT Standard Time:20261210T090000
SUMMARY:Statistics lecture
LOCATION:Palmer G10
END:VEVENT
BEGIN:VEVENT
UID:lec1
RECURRENCE-ID;TZID=GMT Standard Time:20261208T090000
DTSTART;TZID=GMT Standard Time:20261208T130000
DTEND;TZID=GMT Standard Time:20261208T150000
SUMMARY:Statistics lecture (moved)
END:VEVENT
BEGIN:VEVENT
UID:ex1
DTSTART:20270112T093000Z
DTEND:20270112T113000Z
SUMMARY:Statistics exam
BEGIN:VALARM
ACTION:DISPLAY
END:VALARM
END:VEVENT
BEGIN:VEVENT
UID:hol
DTSTART;VALUE=DATE:20261219
DTEND;VALUE=DATE:20261221
SUMMARY:Home for Christmas
END:VEVENT
BEGIN:VEVENT
UID:mon
DTSTART;TZID=Europe/London:20261201T180000
DURATION:PT1H
RRULE:FREQ=MONTHLY;BYDAY=2WE;COUNT=4
SUMMARY:Society meeting
END:VEVENT
END:VCALENDAR'''
def seed():
    S = base_seed()
    random.seed(3)
    S[U + '/planner']['settings'].update({'reviewTime': '21:00'})
    for i in range(1, 30):
        d = TODAY - datetime.timedelta(days=i)
        S[U + '/money/months/' + iso(d)[:7]] = S.get(U + '/money/months/' + iso(d)[:7], {'tx': {}})
        if i % 2: S[U + '/money/months/' + iso(d)[:7]]['tx'][f'tx{i}'] = {'k': 'out', 'p': 385, 'c': 'eat', 'n': 'Meal deal', 'd': iso(d), 'at': ms(d)}
        if i % 3 == 0: S[U + '/money/months/' + iso(d)[:7]]['tx'][f'ty{i}'] = {'k': 'out', 'p': 320, 'c': 'eat', 'n': 'Flat white', 'd': iso(d), 'at': ms(d)}
    S[U + '/money'] = {'bal': {'p': 120000, 'd': iso(TODAY - datetime.timedelta(days=30)), 'at': 1}, 'pay': None, 'subs': {}, 'learn': {}}
    S[U + '/me'] = {'days': {iso(TODAY - datetime.timedelta(days=k)): {'tg': {'caf': True}} for k in (2, 4, 6, 8)}, 'weeks': {}}
    w = {}
    for k, (wt, reps) in enumerate([(60, [8, 8, 8]), (60, [8, 8, 7])]):
        d = TODAY - datetime.timedelta(days=3 + k * 3)
        w[f'w{k}'] = {'n': 'Push', 's': ms(d, 18), 'e': ms(d, 19), 'ex': [{'x': 'bench', 'sets': [{'w': wt, 'r': r} for r in reps]}, {'x': 'latraise', 'sets': [{'w': 8, 'r': 12}, {'w': 8, 'r': 12}]}], 'v': 1, 'pr': 0}
    S[U + '/gym/months/2026-12'] = {'w': w}
    S[U + '/gym'] = {'plans': {'p1': {'n': 'Push', 'ex': [{'x': 'bench', 'sets': 3, 'rest': 180}, {'x': 'latraise', 'sets': 2, 'rest': 60}], 'at': 1}}, 'custom': {}}
    S[U + '/planner/habits/h1'] = {'name': 'Gym', 'wk': 3, 'order': 1, 'doneDates': {iso(TODAY - datetime.timedelta(days=1)): True}, 'createdAt': ms(TODAY - datetime.timedelta(days=20))}
    for i in range(6):
        S[U + f'/planner/tasks/p{i}'] = {'title': f'Essay part {i+1}', 'notes': '', 'date': iso(TODAY), 'week': None, 'start': None, 'duration': 90, 'repeat': None, 'priority': 'medium', 'subtasks': [], 'done': False, 'doneAt': None, 'createdAt': i}
    return S
_g['seed'] = seed; open_app = _g['open_app']

async def main():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch()
        page = await open_app(b, 390, 844, datetime.datetime(2026, 12, 9, 8, 40))
        print('tabs:', await page.locator('.tabs button').all_inner_texts())
        await shot(page, 'a_home'); await audit(page, 'home')
        print('plan warning:', [t for t in (await txt(page, '.hmode')).split(' | ') if 'planned' in t])
        print('habit chip:', await txt(page, '.hb[data-hid=h1]') if await page.locator('.hb[data-hid=h1]').count() else 'none')
        # sleep tab
        await page.click('.tabs [data-v=sleep]'); await page.wait_for_timeout(300)
        print('sleep current tab:', await page.get_attribute('.tabs [data-v=sleep]', 'aria-current'), '| back hidden:', not await page.is_visible('#back'))
        print('sleep day:', (await txt(page, '.sday2'))[:400])
        await shot(page, 'b_sleep'); await audit(page, 'sleep')
        await page.evaluate("document.querySelector('.sday2').scrollIntoView()"); await shot(page, 'b_sleep_day')
        print('diary:', (await txt(page, '.sstat.sm')) if await page.locator('.sstat.sm').count() else 'no extra stats')
        await page.click('[data-act=sl-set]'); await page.fill('#sl-caf', '13:30'); await page.click('[data-act=sl-save]'); await page.wait_for_timeout(200)
        print('caffeine row after change:', [t for t in (await txt(page, '.sday2')).split(' | ') if ':' in t][:4])
        await page.click('[data-act=sl-set]'); await page.fill('#sl-caf', '14:00'); await page.click('[data-act=sl-save]'); await page.wait_for_timeout(200)
        await page.click('[data-act=ck-new]'); await page.wait_for_timeout(200); print('checkin:', (await txt(page, '#sheet'))[:300]); await shot(page, 'c_checkin')
        if await page.locator('[data-act=ck-usual]').count(): await page.click('[data-act=ck-usual]')
        await page.click('[data-act=ck-q][data-v="4"]'); await page.click('[data-act=ck-more]'); await page.click('[data-act=tg][data-v=alc]'); await shot(page, 'c_checkin_more'); await audit(page, 'checkin')
        await page.click('[data-act=ck-save]'); await page.wait_for_timeout(200)
        d = await data(page); print('tag saved for yesterday:', d[U + '/me']['days'].get(iso(TODAY - datetime.timedelta(days=1)), {}).get('tg'))
        await page.click('[data-act=sl-diary]'); await page.wait_for_timeout(200); await shot(page, 'd_log'); await audit(page, 'sleep log')
        print('log:', (await txt(page, '#sheet'))[:300])
        await page.click('#sheet .slrow'); await page.wait_for_timeout(150); print('delete button:', await page.locator('[data-act=ck-del]').count()); await page.click('[data-act=close]')
        await page.click('[data-act=al-new]'); await page.wait_for_timeout(150); print('sound:', await txt(page, '[data-act=al-sound]'), '| hear:', await page.locator('[data-act=al-hear]').count())
        await page.click('[data-act=al-hear]'); await page.wait_for_timeout(300); await page.click('[data-act=close]')
        # review
        await page.click('.tabs [data-v=life]'); await page.click('.hubm [data-v=review]'); await page.wait_for_timeout(250)
        print('review week:', (await txt(page, '.lv'))[:300]); await shot(page, 'e_review_week'); await audit(page, 'review week')
        await page.click('[data-act=rv-t][data-v=patterns]'); await page.wait_for_timeout(250); await shot(page, 'e_review_patterns')
        print('patterns:', [t for t in await page.locator('.ins h2').all_inner_texts()][:8])
        await page.click('[data-act=rv-t][data-v=year]'); await page.wait_for_timeout(250); await shot(page, 'e_review_year'); await audit(page, 'review year')
        # calendars
        n = await page.evaluate("""(ics) => { const ev = icsEvents(ics, new Date(2026,10,1).getTime(), new Date(2027,2,1).getTime()); return ev.map(e => [new Date(e[0]).toString().slice(0,21), (e[1]-e[0])/60000, e[2], e[4]]); }""", ICS)
        print('ics:', len(n)); [print('  ', x) for x in n[:12]]
        await page.evaluate("""(ics) => { const ev = icsEvents(ics, Date.now() - 20*864e5, Date.now() + 200*864e5);
          window.__vasekT.S.ext = { cals: { c1: { n: 'Timetable', u: 'https://x/y.ics', c: 'sky', on: true, at: Date.now(), cnt: ev.length } }, ev: { c1: JSON.stringify(ev) } }; extReset(); render(); }""", ICS)
        await page.evaluate("__vasekT.go('day', '2026-12-10')"); await page.wait_for_timeout(300)
        await page.evaluate("__vasekT.go('day', '2026-12-08')"); await page.wait_for_timeout(300); print('day 08 blocks:', await page.locator('.blk.ext').all_inner_texts()); await shot(page, 'f_day_ext')
        await page.evaluate("__vasekT.go('week', '2026-12-07')"); await page.wait_for_timeout(300); print('week rows:', len(await page.locator('.xrow').all())); await shot(page, 'f_week_ext')
        await page.click('.tabs [data-v=home]'); await page.wait_for_timeout(200)
        # countdowns
        await page.click('[data-act=cd-new]'); await page.wait_for_timeout(200); print('cd suggestions:', await page.locator('[data-act=cd-sg]').all_inner_texts())
        await page.click('[data-act=cd-sg]'); await page.click('[data-act=cd-save]'); await page.wait_for_timeout(200); print('countdown card:', await txt(page, '.hcd')); await shot(page, 'g_home_cd')
        # settings
        await page.click('.top [data-act=settings]'); await page.wait_for_timeout(200); await shot(page, 'h_settings')
        await page.click('[data-act=tab-pick][data-v=life]'); await page.click('[data-act=tab-pick][data-v=money]'); await page.wait_for_timeout(200)
        print('tabs after pick:', await page.locator('.tabs button').all_inner_texts())
        await page.click('[data-act=tab-pick][data-v=money]'); await page.click('[data-act=tab-pick][data-v=life]'); await page.click('[data-act=close]')
        # weekly habit
        await page.evaluate("openSheet('habits')"); await page.wait_for_timeout(200); await shot(page, 'h_habits'); await audit(page, 'habits sheet')
        await page.select_option('.hfreq', '2'); await page.wait_for_timeout(200); d = await data(page); print('habit wk saved:', d[U + '/planner/habits/h1'].get('wk'))
        await page.click('[data-act=close]')
        print('plan load:', await page.evaluate('JSON.stringify(planLoad())'))
        # money
        await page.evaluate("lifeGo('money')"); await page.wait_for_timeout(200)
        await page.click('.mhero [data-act=m-new]') if await page.locator('.mhero [data-act=m-new]').count() else await page.evaluate("openSpend()")
        await page.wait_for_timeout(200); print('usual:', await page.locator('[data-act=m-usual]').all_inner_texts()); await shot(page, 'i_spend')
        await page.fill('#m-note', 'flat white'); await page.wait_for_timeout(100); print('hint:', await txt(page, '#m-hint'))
        await page.click('[data-act=m-fill]'); print('amount filled:', await page.input_value('#m-amt')); await page.click('[data-act=close]')
        await page.click('[data-act=gl-new]'); await page.fill('#gl-n', 'Summer trip'); await page.fill('#gl-t', '600'); await page.fill('#gl-by', '2027-06-01'); await page.click('[data-act=gl-save]'); await page.wait_for_timeout(200); print('goal toast:', await txt(page, '#toastMsg')); await shot(page, 'j_goal_saved')
        await page.click('.goal'); await page.click('[data-act=gl-add][data-v="2500"]'); await page.click('[data-act=close]'); print('goal:', await txt(page, '.goal')); await shot(page, 'j_money')
        # shopping
        await page.evaluate("lifeGo('shop')"); await page.wait_for_timeout(200)
        await page.fill('#qain', 'milk, 2 bread, eggs, pasta'); await page.press('#qain', 'Enter'); await page.wait_for_timeout(300)
        await page.click('.srow .st >> nth=0'); await page.fill('#it-p', '1.45'); await page.fill('#it-nt', 'semi-skimmed'); await page.click('[data-act=it-st][data-v=Tesco]'); await page.click('[data-act=it-save]'); await page.wait_for_timeout(200)
        print('shop:', (await txt(page, '.lv'))[:300])
        await page.click('[data-act=lc-new]'); await page.click('[data-act=lc-name][data-v="Tesco Clubcard"]'); await page.fill('#lc-num', '634004024018432612'); await page.click('[data-act=lc-save]'); await page.wait_for_timeout(200)
        await page.click('[data-act=lc-show]'); await page.wait_for_timeout(200); await shot(page, 'k_card'); await page.click('[data-act=close]')
        await page.click('[data-act=sp-usave]') if await page.locator('[data-act=sp-usave]').count() else None
        await shot(page, 'k_shop'); await audit(page, 'shop')
        # gym
        await page.evaluate("lifeGo('gym')"); await page.wait_for_timeout(200); print('progress:', await txt(page, '.prow') if await page.locator('.prow').count() else 'none'); await shot(page, 'l_gym')
        await page.click('[data-act=g-start][data-pid=p1]'); await page.wait_for_timeout(300); print('aim:', await page.locator('.gaim').all_inner_texts()); await shot(page, 'l_live'); await audit(page, 'live workout')
        print('placeholder bench set 1:', await page.get_attribute('#gw-0-0', 'placeholder'), await page.get_attribute('#gr-0-0', 'placeholder'))
        await page.click('[data-act=g-exm][data-i="0"]'); await page.wait_for_timeout(200); await shot(page, 'l_exm'); await page.click('[data-act=close]')
        # reminders on the phone
        sr = await calls(page, 'setReminders'); its = sr[-1][2]['items'] if sr else []
        print('reminders:', [(x['id'][:4], datetime.datetime.fromtimestamp(x['at'] / 1000).strftime('%d %H:%M'), x['title'][:40]) for x in its][:6])
        print('morning summary:', next((x['text'] for x in its if x['id'].startswith('ms')), None))
        await page.set_viewport_size({'width': 1440, 'height': 900}); await page.wait_for_timeout(300); await page.evaluate("lifeGo('sleep')"); await page.wait_for_timeout(300); await shot(page, 'm_pc_sleep'); await audit(page, 'pc sleep')
        await page.evaluate("lifeGo('review')"); await page.wait_for_timeout(200); await shot(page, 'm_pc_review')
        print('ERRORS:', errors)
        await b.close()
asyncio.run(main())
