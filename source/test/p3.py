import asyncio, json, pathlib, datetime, urllib.parse
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'dist' / 'index.html').as_uri(); MOCK = (ROOT / 'test' / 'mock.js').read_text()
OUT = ROOT / 'shots'; errors = []
P = 'data/users/u123/planner'
SEED = {P: {'schema': 1, 'settings': {'reviewTime': '21:00', 'focusWork': 25, 'focusBreak': 5, 'remindLead': 10, 'habitsPrompted': '2026-12-07'}},
  P + '/tasks/tgym': {'title': 'gym upper', 'date': '2026-12-07', 'start': '18:00', 'duration': 60, 'repeat': {'type': 'weekly'}, 'priority': 'medium', 'done': False, 'doneDates': {}, 'overrides': {}, 'subtasks': [], 'notes': 'upper body; bench, rows', 'createdAt': 1},
  P + '/tasks/tsp': {'title': 'make spaghetti for dinner', 'date': '2026-12-07', 'start': '19:00', 'duration': None, 'repeat': None, 'priority': 'medium', 'done': False, 'doneDates': {}, 'overrides': {}, 'subtasks': [], 'notes': '', 'createdAt': 2},
  P + '/habits/hw': {'name': 'drink creatine', 'order': 1, 'doneDates': {'2026-12-07': True}}}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 390, 'height': 780}, has_touch=True, is_mobile=True, device_scale_factor=2, timezone_id='Europe/London')
        page = await ctx.new_page(); page.on('pageerror', lambda e: errors.append(str(e))); page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
        await page.clock.install(time=datetime.datetime(2026, 12, 7, 17, 45))
        await page.add_init_script('window.__SEED=' + json.dumps(SEED) + ';' + MOCK)
        await page.goto(URL); await page.wait_for_timeout(2800)
        await page.locator('#tlwrap').evaluate('e => e.scrollTop = 17*72')
        await page.locator('.blk', has_text='gym').locator('.ti').click(); await page.wait_for_timeout(300)
        href = await page.get_attribute('a.gcal', 'href'); q = urllib.parse.parse_qs(urllib.parse.urlparse(href).query)
        print('gcal:', q['dates'], q.get('recur'), q['ctz'], q['text'])
        await page.locator('#sheet').evaluate('e => e.scrollTop = 9999'); await page.screenshot(path=str(OUT / 'c1_form.png'))
        await page.click('[data-act=ics]'); await page.wait_for_timeout(300)
        sv = await page.evaluate('window.__saved'); print('ics file:', sv['filename']); print('   ', [l for l in sv['data'].split('\r\n') if l.startswith(('DTSTART', 'DTEND', 'RRULE', 'TRIGGER', 'SUMMARY', 'DESCRIPTION'))])
        await page.click('#sheet [data-act=close]'); await page.wait_for_timeout(200)
        await page.clock.fast_forward(6 * 60000); await page.wait_for_timeout(16000)
        print('reminder 1:', await page.is_visible('#remind') and (await page.inner_text('#remind')).replace('\n', ' | '))
        await page.screenshot(path=str(OUT / 'c2_remind.png'))
        await page.click('[data-act=rm-ok]')
        await page.clock.fast_forward(9 * 60000); await page.wait_for_timeout(16000)
        print('reminder 2:', await page.is_visible('#remind') and (await page.inner_text('#remind')).replace('\n', ' | '))
        await page.click('[data-act=rm-ok]')
        # export
        await page.click('.top [data-act=settings]'); await page.wait_for_timeout(300)
        await page.locator('#sheet').evaluate('e => e.scrollTop = 9999'); await page.screenshot(path=str(OUT / 'c3_settings.png'))
        await page.click('[data-act=export]'); await page.wait_for_timeout(300)
        sv = await page.evaluate('window.__saved'); d = json.loads(sv['data'])
        print('export:', sv['filename'], len(d['tasks']), 'tasks', len(d['habits']), 'habits', 'settings' in d)
        # import (paste) with an extra task and a changed title
        d['tasks'].append({'id': 'tnew', 'title': 'restored task', 'date': '2026-12-09', 'start': None, 'priority': 'high'})
        await page.click('details.paste summary'); await page.fill('#imp-text', json.dumps(d)); await page.click('[data-act=imp-paste]'); await page.wait_for_timeout(300)
        print('import sheet:', (await page.inner_text('#sheet p.sub')))
        await page.click('[data-act=imp-go]'); await page.wait_for_timeout(1200)
        dd = await page.evaluate('Object.fromEntries(window.__data)')
        print('after import:', sorted(v['title'] for k, v in dd.items() if '/tasks/' in k), '| toast:', await page.inner_text('#toastMsg'))
        # bad file
        await page.click('.top [data-act=settings]'); await page.wait_for_timeout(300)
        await page.set_input_files('#imp-file', files=[{'name': 'x.json', 'mimeType': 'application/json', 'buffer': b'{"hello":1}'}]); await page.wait_for_timeout(300)
        print('bad file toast:', await page.inner_text('#toastMsg'))
        # good file via file picker
        await page.set_input_files('#imp-file', files=[{'name': 'b.json', 'mimeType': 'application/json', 'buffer': json.dumps(d).encode()}]); await page.wait_for_timeout(300)
        print('file import sheet open:', await page.inner_text('#sheet h2'))
        await page.click('#sheet [data-act=close]'); await page.wait_for_timeout(200)
        # app that can't save files -> copy fallback
        await page.evaluate("window.__dlFail = 'host_unavailable'")
        await page.click('.top [data-act=settings]'); await page.wait_for_timeout(300); await page.click('[data-act=export]'); await page.wait_for_timeout(300)
        print('fallback sheet:', await page.inner_text('#sheet h2'), '| has text:', len(await page.input_value('#t-out')) > 100)
        await page.screenshot(path=str(OUT / 'c4_fallback.png'))
        await b.close()
    print('ERRORS:', errors)
asyncio.run(main())
