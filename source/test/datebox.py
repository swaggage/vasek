"""Date and time boxes in a browser set to English (US), as on boss's laptop: DD/MM/YYYY, 24-hour, typed or picked. English and Russian.
Usage: python3 test/datebox.py"""
import asyncio, datetime
import kit
from kit import *
P = U + '/planner'; NOW = datetime.datetime(2026, 12, 24, 15, 40)
def seed(): return {P: planner(), P + '/habits/h1': {'name': 'Read', 'order': 1, 'wk': 0, 'days': None, 'rem': ['07:30'], 'log': {}, 'createdAt': ms(2026, 12, 1)}, U + '/money': {'schema': 1, 'bal': 50000, 'balAt': ms(2026, 12, 24), 'payd': '2027-01-08'}}
SHOW = "id => { const b = document.getElementById(id).closest('.dtb'); return [b.querySelector('.dtx').value, b.querySelector('.dtr').value, b.querySelector('.dtx').getAttribute('aria-invalid')]; }"
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); real = b.new_context
        async def us(**k): return await real(locale='en-US', **k)  # the kit opens every page through this
        b.new_context = us
        open_app = peek('datebox')
        for z, ru, n in ((LAPTOP, False, 'l'), (PHONE, False, 'p'), (PHONE, True, 'ru'), (LAPTOP, True, 'lru')):
            p = await open_app(b, z, seed(), NOW, native=z == PHONE, ru=ru); print(n); lap = z == LAPTOP
            async def sheet(js): await p.evaluate(js); await tick(p, 400)
            await sheet("(S.pcd = { id: null, n: 'exam programming', d: '2027-02-08', t: '18:30' }, openSheet('cd'))"); ok('8 February is 08/02/2027, half past six is 18:30', [await p.evaluate(SHOW, 'cd-d'), await p.evaluate(SHOW, 'cd-t')] == [['08/02/2027', '2027-02-08', None], ['18:30', '18:30', None]], [await p.evaluate(SHOW, 'cd-d'), await p.evaluate(SHOW, 'cd-t')])
            await layout(p, 'countdown ' + n); await shot(p, 'dt_cd_' + n)
            if ru: await russian(p, '#sheet', 'the countdown')
            if lap:
                x, t = p.locator('.dtb:has(#cd-d) .dtx'), p.locator('.dtb:has(#cd-t) .dtx')
                async def typed(box, s, then='Tab'): await box.click(); await p.keyboard.type(s); await p.keyboard.press(then); await tick(p, 150)
                await typed(x, '05022027'); ok('digits get their slashes', await p.evaluate(SHOW, 'cd-d') == ['05/02/2027', '2027-02-05', 'false'], await p.evaluate(SHOW, 'cd-d')); ok('and the plan has it', await p.evaluate("S.pcd.d") == '2027-02-05')
                await typed(x, '11/2'); ok('no year means the next one', await p.evaluate("S.pcd.d") == '2027-02-11', await p.evaluate("S.pcd.d"))
                for s, w in (('0915', '09:15'), ('7', '07:00'), ('6:30pm', '18:30'), ('23.45', '23:45')): await typed(t, s); ok(f'{s} is {w}', (await p.evaluate(SHOW, 'cd-t'))[:2] == [w, w] and await p.evaluate("S.pcd.t") == w, await p.evaluate(SHOW, 'cd-t'))
                await t.click(); await p.keyboard.press('Delete'); await p.keyboard.press('Tab'); ok('a time can be cleared', await p.evaluate("S.pcd.t") == '')
                await typed(x, '31/02/2027'); ok('31 February is refused', (await p.evaluate(SHOW, 'cd-d'))[2] == 'true'); await p.click('[data-act=cd-save]'); await tick(p); ok('and not saved', await p.evaluate("S.sheet") == 'cd'); await typed(x, '01/12/2026'); ok('nor a day that has gone', (await p.evaluate(SHOW, 'cd-d'))[2] == 'true')
                await p.click('.dtb:has(#cd-d) [data-dt=cal]'); await tick(p, 200); await shot(p, 'dt_pop_' + n); ok('the calendar starts on Monday', (await p.inner_text('.dt-pop .cal-g span:first-child')) in ('M', 'П'), await p.inner_text('.dt-pop .cal-g'))
                await p.click('.dt-pop [data-dt=nav] >> nth=1'); await p.keyboard.press('Escape'); ok('Escape shuts only the calendar', await p.locator('.dt-pop').count() == 0 and await p.evaluate("S.sheet") == 'cd')
                await p.click('.dtb:has(#cd-d) [data-dt=cal]'); await p.click('.dt-pop [data-d="2027-02-17"]'); await tick(p, 200); ok('a tap picks the day', (await p.evaluate(SHOW, 'cd-d')) == ['17/02/2027', '2027-02-17', None] and await p.evaluate("S.pcd.d") == '2027-02-17', await p.evaluate(SHOW, 'cd-d'))
                await x.click(); await p.keyboard.press('ArrowUp'); ok('the up arrow is the next day', await p.evaluate("S.pcd.d") == '2027-02-18'); await x.press('Control+a'); await p.keyboard.type('19/2'); await p.click('[data-act=cd-save]'); await tick(p, 400); ok('Save straight after typing keeps what was typed', '2027-02-19' in str(await data(p)), await p.evaluate("S.sheet"))
            else:
                ok('a tap reaches the phone’s own calendar and clock', await p.evaluate("""['cd-d', 'cd-t'].every(id => { const r = document.getElementById(id).getBoundingClientRect(); return [.1, .5, .95].every(f => document.elementFromPoint(r.left + r.width * f, r.top + r.height / 2).id === id); })"""))
                await p.fill('#cd-d', '2027-02-03'); await p.fill('#cd-t', '21:05'); ok('and what is picked shows the UK way', [(await p.evaluate(SHOW, 'cd-d'))[0], (await p.evaluate(SHOW, 'cd-t'))[0]] == ['03/02/2027', '21:05'])
            await sheet("openAlarm({ t: '19:05', on: true, days: [], label: '' })"); await layout(p, 'alarm ' + n); await shot(p, 'dt_al_' + n); ok('the alarm is 24-hour', (await p.evaluate(SHOW, 'al-time'))[0] == '19:05')
            await p.evaluate("closeSheet()"); await tick(p, 400); await sheet("lifeGo('money')"); await sheet("lifeAct ? document.querySelector('[data-act=m-add],[data-act=m-new]').click() : 0"); await layout(p, 'spend ' + n); await shot(p, 'dt_m_' + n); ok('spending says 24/12/2026', (await p.evaluate(SHOW, 'm-date'))[0] == '24/12/2026')
            await p.evaluate("closeSheet()"); await tick(p, 400); await sheet("openSheet('habits')"); await layout(p, 'habits ' + n); await shot(p, 'dt_h_' + n)
            await p.evaluate("closeSheet()"); await tick(p, 400)
        # nowhere is the browser left to draw a date by itself
        src = ''.join(f.read_text() for f in (ROOT / 'src').glob('*.js') if f.name != 'datebox.js'); ok('no date or time box made by hand', not re.search(r'type="(date|time|month|week|datetime-local)"', src))
        await b.close()
    finish()
asyncio.run(main())
