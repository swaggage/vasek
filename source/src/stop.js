/* =====================================================================================================
   HOW ALARMS STOP
   Four ways: tap, hold, swipe, or a challenge (maths, a sentence, memory, shaking). Your usual way is set once, for every
   alarm, with a different one at weekends if you like. Any alarm can have its own instead.
   Data: settings.sleep { stop, stopWe (weekends, or missing for the same), chal, chalLvl }; on an alarm: stop: 'usual',
   'tap', 'hold', 'swipe' or 'chal', next to the older task and lvl. An alarm from before 24/12/2026 has no "stop": one with
   a task keeps it as its own challenge, the rest follow your usual way.
   What rings gets the finished answer ("stop", "task", "lvl"), plus "we" when weekends differ. The phone picks by the day
   it rings, and looks again after a snooze, so changing an alarm to tap also counts for one that's already snoozed.
   ===================================================================================================== */
Object.assign(HP, { tap: 'M9 13.5V5.8a1.8 1.8 0 0 1 3.6 0V10.5l4.7 1a2 2 0 0 1 1.6 2.3l-.6 3.5a4.2 4.2 0 0 1-4.1 3.5h-1.3a5 5 0 0 1-3.9-1.9l-3.2-4a1.7 1.7 0 0 1 2.5-2.3z',
  hold: 'M12 3a9 9 0 1 1-8.5 6M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z', swipe: 'M4 6.5v11M8 12h12M15 7l5 5-5 5', chal: 'M5 8h6M8 5v6M14 8h5M6 15l4 4M10 15l-4 4M14 15.5h5M14 18.5h5' });
const STOPS = [['tap', 'Tap', 'Tap Stop once.'], ['hold', 'Hold', 'Hold the button for a second and a half. Hard to do half asleep by accident.'], ['swipe', 'Swipe', 'Slide the button across the screen.'], ['chal', 'Challenge', '']];
const CHALS = [['math', 'Maths', 'Solve 3 sums. Your brain has to wake up to do them.'], ['type', 'Type a sentence', 'Type a short sentence exactly.'], ['memory', 'Memory', 'Remember which squares light up, then tap them. 2 rounds.'], ['shake', 'Shake', 'Shake your phone 30 times.']];
const STOPRU = { tap: 'Касание', hold: 'Удержание', swipe: 'Свайп', chal: 'Задание' }; // not in ru.js: "Hold" means something else in the breathing exercises
const stopName = k => T2((STOPS.find(x => x[0] === k) || STOPS[0])[1], STOPRU[k]), chalName = k => (CHALS.find(x => x[0] === k) || CHALS[0])[1];
const isStop = v => STOPS.some(x => x[0] === v), isChal = v => CHALS.some(x => x[0] === v);
const ownStop = a => isStop(a.stop) ? a.stop : a.stop == null && isChal(a.task) ? 'chal' : null; // null: follows your usual way
function alarmStop(a, we) { // what stops this alarm, on a weekday or at the weekend
  const s = SLP(), own = ownStop(a), stop = own || (we && isStop(s.stopWe) ? s.stopWe : isStop(s.stop) ? s.stop : 'tap');
  return { stop, task: stop !== 'chal' ? 'none' : own && isChal(a.task) ? a.task : isChal(s.chal) ? s.chal : 'math', lvl: (own ? a.lvl : s.chalLvl) || 'normal' };
}
function stopForPhone(a) { // the part of an alarm the phone needs
  const wd = alarmStop(a, false), we = alarmStop(a, true), same = JSON.stringify(wd) === JSON.stringify(we);
  if (natHas('restAlert')) return same ? wd : Object.assign({ we }, wd);
  const at = nextRing(a); return at && V.weekday(V.ymd(new Date(at))) > 5 ? we : wd; // a phone app from before 24/12/2026 knows one answer: the next ring's
}
const usualText = () => { const s = SLP(), a = alarmStop({}, false), b = alarmStop({}, true), n = x => x.stop === 'chal' ? trS(chalName(x.task)) : stopName(x.stop); return n(a) + (s.stopWe && n(a) !== n(b) ? T2(', weekends ', ', в выходные ') + n(b).toLowerCase() : ''); };
const stopTiles = (act, cur, label) => `<div class="stp" role="group" aria-label="${label}">${STOPS.map(([k]) => `<button data-act="${act}" data-v="${k}" aria-pressed="${cur === k}">${hico(k)}<span>${stopName(k)}</span></button>`).join('')}</div>`;
const chalPick = (act, lact, kind, lvl) => `<div class="stc"><div class="seg sm" role="group" aria-label="${stopName('chal')}">${CHALS.map(([v, l]) => `<button data-act="${act}" data-v="${v}" aria-pressed="${kind === v}">${l}</button>`).join('')}</div>` +
  (kind === 'math' ? `<div class="seg sm" role="group" aria-label="How hard">${[['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']].map(([v, l]) => `<button data-act="${lact}" data-v="${v}" aria-pressed="${lvl === v}">${l}</button>`).join('')}</div>` : '') + `<p class="note-s">${(CHALS.find(x => x[0] === kind) || CHALS[0])[2]}</p></div>`;
const OLDAPP = () => NATIVE && !natHas('restAlert') ? `<p class="note-s stold">${T2('Hold and swipe need the newest phone app. Until you install it, they work like Tap.', 'Для удержания и свайпа нужна новая версия приложения. Пока её нет, они работают как касание.')} <button class="lnk" data-act="app-get">Get it</button></p>` : '';
function stopFieldHTML(A) { // in the alarm sheet, right under the time
  const own = ownStop(A), days = A.days || [], we = days.length ? days.every(d => d > 5) : (at => at && V.weekday(V.ymd(new Date(at))) > 5)(nextRing(A)), now = alarmStop(A, we);
  return `<div class="fld"><span class="lb">How it stops</span>${stopTiles('st-own', now.stop, 'How it stops')}` +
    (now.stop === 'chal' ? own ? chalPick('al-task', 'al-lvl', now.task, now.lvl) : '' : '') +
    `<p class="note-s">${own ? `${now.stop === 'chal' ? '' : STOPS.find(x => x[0] === now.stop)[2] + ' '}<span>Only this alarm.</span> <button class="lnk" data-act="st-own" data-v="usual">${T2('Use my usual: ', 'Как обычно: ')}${esc(usualText())}</button>`
      : `${T2('Your usual: ', 'Как обычно: ')}<b>${esc(usualText())}</b>. <span>Pick another for this alarm only.</span>`}</p>${OLDAPP()}</div>`;
}
const ownAlarms = () => alarmList().filter(a => ownStop(a));
function stopRow() { // in the Alarms card
  return `<button class="mrow strow" data-act="st-open" style="${tone(COLORS.lav)}"><span class="cap">${hico(alarmStop({}, false).stop)}</span><span class="rt"><b>How alarms stop</b><small>${esc(usualText())}${ownAlarms().length ? ' · ' + T2(plural(ownAlarms().length, 'alarm') + ' set separately', 'настроено отдельно: ' + ownAlarms().length) : ''}</small></span>${I.chev}</button>`;
}
function stopSetHTML() {
  const s = SLP(), a = alarmStop({}, false), split = isStop(s.stopWe), b = alarmStop({}, true), own = ownAlarms(), chal = a.stop === 'chal' || (split && b.stop === 'chal');
  const say = x => x.stop === 'chal' ? '' : `<p class="note-s">${STOPS.find(y => y[0] === x.stop)[2]}</p>`;
  return `<div class="sh-h"><h2 id="shTitle">How alarms stop</h2>${xBtn}</div><p class="sub">For every alarm, unless you pick another way inside one.</p>` +
    `<div class="fld"><span class="lb">${split ? 'Monday to Friday' : 'Every day'}</span>${stopTiles('st-all', a.stop, split ? 'Monday to Friday' : 'Every day')}${say(a)}</div>` +
    `<label class="tog"><input type="checkbox" id="st-split"${split ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Different at weekends</b><small>For alarms on Saturday and Sunday</small></span></label>` +
    (split ? `<div class="fld"><span class="lb">Saturday and Sunday</span>${stopTiles('st-we', b.stop, 'Saturday and Sunday')}${say(b)}</div>` : '') +
    (chal ? `<div class="fld"><span class="lb">The challenge</span>${chalPick('st-chal', 'st-lvl', isChal(s.chal) ? s.chal : 'math', s.chalLvl || 'normal')}</div>` : '') +
    (own.length ? `<div class="fld"><span class="lb">Alarms set separately</span>${own.map(x => { const w = alarmStop(x, false); return `<div class="cprow"><span><b class="num">${esc(x.t)}</b><small>${esc(trS(daysText(x)))} · ${esc(w.stop === 'chal' ? trS(chalName(w.task)) : stopName(w.stop))}</small></span><button class="btn sm" data-act="st-reset" data-v="${esc(x.id)}">Use my usual</button></div>`; }).join('')}</div>` : '') +
    OLDAPP() + '<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="close">Done</button></div>';
}
function setStop(part) { setSleep(part); alarmSync(); render(); renderSheet(); }
function stopAct(act, b) {
  const v = b && b.dataset ? b.dataset.v : undefined, A = S.aed;
  switch (act) {
    case 'st-open': openSheet('stopset'); break;
    case 'st-own': if (!A) break; A.stop = v; if (v === 'chal' && !isChal(A.task)) { A.task = isChal(SLP().chal) ? SLP().chal : 'math'; A.lvl = A.lvl || 'normal'; } if (v === 'usual') A.task = 'none'; renderSheet(); break;
    case 'st-all': setStop({ stop: v }); break;
    case 'st-we': setStop({ stopWe: v }); break;
    case 'st-chal': setStop({ chal: v }); break;
    case 'st-lvl': setStop({ chalLvl: v }); break;
    case 'st-reset': { const a = alarmList().find(x => x.id === v); if (!a) break; const old = clone(S.sleep.alarms[v]); saveSleep({ alarms: { [v]: Object.assign(clone(old), { stop: 'usual', task: 'none' }) } }); renderSheet(); toast(T2(a.t + ' now stops your usual way', a.t + ': теперь как обычно'), () => { saveSleep({ alarms: { [v]: Object.assign({ stop: null }, old) } }); if (S.sheet === 'stopset') renderSheet(); }); break; }
    case 'app-get': nat('openUrl', { url: 'https://github.com/swaggage/vasek/releases/latest/download/vasek.apk' }).catch(() => {}); break;
    default: return false;
  }
  return true;
}
function stopChange(e) {
  if (e.target.id !== 'st-split') return false;
  setStop({ stopWe: e.target.checked ? (alarmStop({}, false).stop === 'tap' ? 'hold' : 'tap') : '' }); return true;
}
const stopSheet = k => k === 'stopset' ? stopSetHTML() : undefined;
let STOPSIG = '';
function stopWatch() { // your usual way was changed on another device: tell the phone
  const s = SLP(), k = [s.stop, s.stopWe, s.chal, s.chalLvl].join('|'); if (k === STOPSIG) return; STOPSIG = k; alarmSync();
}
