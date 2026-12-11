# Collects every piece of text Vasek shows, for translating
import asyncio, json, pathlib, datetime, sys
HERE = pathlib.Path(__file__).resolve().parent
_g = {'__file__': str(HERE / 'plus.py')}; exec((HERE / 'plus.py').read_text().split('\nasync def main')[0], _g)
open_app, errors = _g['open_app'], _g['errors']
JS = r"""() => { const out = new Set(), skip = n => n.closest && n.closest('script,style,textarea,.ti,[translate=no]');
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { const t = n.nodeValue.trim(); if (t && /[A-Za-z]/.test(t) && !skip(n.parentElement)) out.add(t); }
  document.querySelectorAll('[placeholder],[aria-label],[title]').forEach(e => ['placeholder', 'aria-label', 'title'].forEach(a => { const v = e.getAttribute(a); if (v && /[A-Za-z]/.test(v)) out.add(v.trim()); }));
  return [...out]; }"""
STEPS = ["tabGo('home')", "S.view='home'; render()", "go('day', '2026-12-09')", "go('week', '2026-12-09')", "go('month', '2026-12-09')", "go('year', '2026-12-09')", "go('focus')",
  "lifeGo(null)", "lifeGo('money')", "lifeGo('shop')", "lifeGo('gym')", "lifeGo('sleep')", "lifeGo('pet')", "lifeGo('food')", "closeSheet(); foodAdd('b')", "S.fadd.q='ban'; renderSheet()", "S.fadd.quick=true; renderSheet()", "closeSheet(); fgOpen('calc')", "S.fg.sex='f'; S.fg.age=20; S.fg.h=165; S.fg.w=60; renderSheet()", "fgOpen('manual')", "closeSheet(); lifeGo('phone')", "S.rvt='week'; lifeGo('review')", "S.rvt='patterns'; lifeGo('review')", "S.rvt='year'; lifeGo('review')",
  "openSheet('settings')", "openSheet('habits')", "openSheet('routines')", "openSheet('hedit')", "openSheet('search')", "openForm(null)", "openForm(S.tasks.get('t1'))", "openWR()",
  "openSpend()", "openSpend(null, 'in')", "openMoneySetup()", "openSub(null)", "openGoal(null)", "openCd(null)", "lifeAct('sl-set')", "openAlarm(null)", "openGoSleep()", "cantSleep()", "openCheckin('2026-12-09'); S.chk.more = true; renderSheet()",
  "openSheet('sldiary')", "S.pcal={k:'g',n:'Google Calendar',u:''}; openSheet('calimp')", "S.pcal.k='uni'; renderSheet()", "S.plc={n:'',num:''}; openSheet('lcard')", "brStart('box')",
  "lifeGo('gym'); gStart('p1')", "S.lsh={i:0}; openSheet('exm')", "S.lsh={saveAs:false,name:''}; openSheet('gdone')", "S.glive=null; lifeGo('gym'); openPlan(null)", "openPick('live')",
  "closeSheet(); S.lsh={amt:'',store:''}; openSheet('shopdone')", "S.pexh='bench'; openSheet('exh')", "closeSheet(); S.night=true; lifeGo('sleep'); S.night=true; render()", "S.night=false; openSheet('habits-today')", "closeSheet(); openAdd && openAdd()", ]
RU = len(sys.argv) > 1 and sys.argv[1] == 'ru'
async def main():
    from playwright.async_api import async_playwright
    found = {}
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for hour in (8, 21):
            page = await open_app(b, 390, 844, datetime.datetime(2026, 12, 9, hour, 40))
            await page.evaluate("window.S = window.__vasekT.S")
            if RU: await page.evaluate("setLang('ru')"); await page.wait_for_timeout(300)
            for st in STEPS:
                try: await page.evaluate(f"(() => {{ {st} }})()"); await page.wait_for_timeout(120)
                except Exception as e: print('step failed', st, str(e)[:120])
                for t in await page.evaluate(JS): found.setdefault(t, st)
            await page.close()
        await b.close()
    if RU:
        import re
        left = {t: st for t, st in found.items() if re.search(r'[A-Za-z]{3,}', t)}
        (HERE / 'strings_ru_left.json').write_text(json.dumps(left, ensure_ascii=False, indent=0)); print(len(left), 'left in English'); print('ERRORS', errors[:5])
    else: (HERE / 'strings.json').write_text(json.dumps(found, ensure_ascii=False, indent=0))
    print(len(found), 'strings')
asyncio.run(main())
