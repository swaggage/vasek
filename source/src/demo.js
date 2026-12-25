/* =====================================================================================================
   DEMO MODE, the app's side of it. The demo itself is a file of its own, demo.js on the website, made from source/demo_src/ and
   only fetched after a tap on Try demo. It opens this same app on a page of its own (?demo=) with made-up data in memory.
   window.DINGUS_DEMO is only there on that page.
   ===================================================================================================== */
const inDemo = () => !!window.DINGUS_DEMO;
if (inDemo()) { // the made-up town takes the place of the real ones, at a place where the sun fits this clock
  const { n, ru, la, lo } = window.DINGUS_DEMO.town; let z = ''; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (_) {} z = TZOLD[z] || z;
  const near = String(TOWNS[z] || '').split(';')[0].split('|'); for (const k in TOWNS) delete TOWNS[k]; TOWNS[z] = [n, ru, near[2] || la, near[3] || lo].join('|');
}
if (location.hash === '#back') { // just left the demo: straight back in, without the start-up show
  try { history.replaceState(null, '', location.pathname); } catch (_) {}
  const t0 = Date.now(), t = setInterval(() => { const el = $('#boot'); if (el && S.loaded && S.settingsLoaded) el.click(); if (!el || S.loaded || Date.now() - t0 > 4000) clearInterval(t); }, 50);
}
function demoSetHTML() { // in Settings, on the website and in the phone app
  const H = window.VASEK_HOST; if (!H || !H.demo) return '';
  return `<div class="fld" id="demo-set"><span class="lb">${T2('Demo mode', 'Демо-режим')}</span>` + (inDemo()
    ? `<div class="line"><button class="btn" data-act="demo-go">${T2('Shuffle', 'Перемешать')}</button><button class="btn pri" data-act="demo-off">${T2('Exit demo', 'Выйти из демо')}</button></div><p class="note-s">${T2('Everything you see is made up. Change whatever you like: it all goes when you leave.', 'Всё, что ты видишь, выдумано. Меняй что угодно: при выходе всё исчезнет.')}</p>`
    : `<button class="btn" data-act="demo-go">${T2('Try demo', 'Открыть демо')}</button><p class="note-s">${T2('See every screen filled with a made-up life. You stay signed in, and your own data isn’t shown, changed or sent anywhere.', 'Все экраны, заполненные выдуманной жизнью. Ты остаёшься в аккаунте, а твои данные не показываются, не меняются и никуда не отправляются.')}</p>`) + '</div>';
}
function demoAct(act) {
  if (act === 'demo-off') window.VASEK_HOST.leave(); else if (act === 'demo-go') demoGo(); else return false; return true;
}
async function demoGo() {
  if (S.demoBusy) return; S.demoBusy = true;
  try {
    if (!inDemo()) await Promise.race([Promise.all(queues.values()), sleep(1500)]); // a change made a moment ago is on this device before the page goes
    await window.VASEK_HOST.demo();
  } catch (_) { toast(T2('The demo couldn’t be loaded. Check your connection and try again.', 'Не удалось загрузить демо. Проверь подключение и попробуй ещё раз.')); }
  S.demoBusy = false;
}
