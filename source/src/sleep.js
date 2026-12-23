/* =====================================================================================================
   SLEEP & ALARMS
   Research behind the design (December 2026):
   - Alarms like Google Clock and Samsung Clock: several alarms, repeat days, a label, "rings in 7h 20m" when set.
   - Waking up (Alarmy, Sleep as Android): a gentle start that gets louder, a snooze limit, an optional task to stop the
     alarm (maths, typing a sentence, a memory game, shaking the phone), and Alarmy's "wake-up check": a few minutes
     after you stop it, it asks if you're up, and rings again if you don't answer.
   - Bedtime (Google Clock's Bedtime tab, Sleep as Android's bedtime notification): reminders to wind down and for
     lights out, sleep sounds, and a dark night screen that slowly brightens before the alarm (Sunrise Alarm).
   - Insomnia help, from CBT-I (the first-choice treatment; NICE recommends the Sleepio programme on the NHS):
     a sleep diary (Consensus Sleep Diary: into bed, how long to fall asleep, waking in the night, final wake-up),
     sleep efficiency (time asleep / time in bed, 85% is the usual target), a steady wake-up time, and stimulus control
     (NHS: if you're still awake after about 20 minutes, get up, do something calm, go back when sleepy).
   - Writing tomorrow's to-do list at bedtime helped people fall asleep faster than writing what they'd done
     (Scullin et al., 2018), so going to sleep offers a quick "write it down" box that becomes tomorrow's tasks.
   - In the phone app, alarms ring through Android's alarm clock (setAlarmClock) with a full-screen alarm screen, even
     when Dingus is closed. Stopping the alarm records when you woke; going to sleep or setting an alarm at night records
     when you went to bed.
   Data: data/users/<uid>/sleep { alarms:{id:{t,days,on,label,snd,sndName,vib,ramp,snz,snzMax,task,lvl,chk,skip,at}},
          nights:{wakeDate:{bed,wake,lat,awn,awm,q,snz,src,chk,at}}, cur:{bed,aw:[{s,e}]}|null }
   ===================================================================================================== */
Object.assign(S, { sleep: { alarms: {}, nights: {}, cur: null }, sleepLoaded: false, perm: null, aed: null, chk: null, gs: null, cs: null, chkDue: null });
const SL = { doc: null };
const NATIVE = !!(window.Capacitor && typeof Capacitor.isNativePlatform === 'function' && Capacitor.isNativePlatform());
// What this phone build can do. An older build never answers a question it doesn't know, so ask its own list first.
const natHas = m => { if (!NATIVE) return false; const p = (Capacitor.PluginHeaders || []).find(h => h.name === 'VasekAlarm'); return !p || (p.methods || []).some(x => x.name === m); };
const nat = (m, o = {}) => !NATIVE ? Promise.reject(new Error('Only in the phone app')) : !natHas(m) ? Promise.reject(new Error('Needs a newer phone app')) : Capacitor.nativePromise('VasekAlarm', m, o);
const natApp = (m, o = {}) => NATIVE ? Capacitor.nativePromise('App', m, o) : Promise.reject(new Error('Only in the phone app'));
const buzz = (ms = 8) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (_) {} };
if (NATIVE) document.documentElement.classList.add('native');
const ALARM_ICON = 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 1.5M5 3L2 6M19 3l3 3';
HP.alarm = ALARM_ICON;
HP.bed = 'M3 18v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6M3 15h18M7 10V7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v3M3 18v2M21 18v2';
HP.pen = 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4';

/* ---------- connecting ---------- */
function sleepConnect(db, uid) {
  try { SL.doc = db.doc('data/users/' + uid + '/sleep'); } catch (_) { return; }
  SL.doc.onSnapshot(s => {
    const x = s.data() || {};
    S.sleep = { alarms: x.alarms || {}, nights: x.nights || {}, cur: x.cur || null };
    if (!S.sleepLoaded) setTimeout(sleepFix12, 1500);
    S.sleepLoaded = true; XPC = null;
    alarmSync(); nativeEvents();
    if (S.view === 'home' || S.view === 'life') scheduleRender();
    if (S.sheet === 'slchk' || S.sheet === 'gosleep') renderSheet();
  }, () => {});
}
function saveSleep(part) { S.sleep = deep(S.sleep, part); mergeTo(SL.doc, 'sleep', part); XPC = null; alarmSync(); scheduleRender(); }

/* ---------- alarms ---------- */
const alarmList = () => kept(S.sleep.alarms).map(([id, a]) => Object.assign({}, a, { id })).filter(a => /^\d\d:\d\d$/.test(a.t || '')).sort((a, b) => a.t.localeCompare(b.t));
const hhmm = ms => { const d = new Date(ms); return V.pad(d.getHours()) + ':' + V.pad(d.getMinutes()); };
function nextRing(a, now = Date.now()) {
  const [h, m] = a.t.split(':').map(Number), days = a.days || [];
  for (let i = 0; i < 9; i++) {
    const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i); d.setHours(h, m, 0, 0);
    const ds = V.ymd(d);
    if (d.getTime() <= now) continue;
    if (days.length && !days.includes(V.weekday(ds))) continue;
    if (a.skip && a.skip === ds) continue;
    return d.getTime();
  }
  return null;
}
function nextAlarm(now = Date.now()) {
  let best = null;
  for (const a of alarmList()) if (a.on) { const at = nextRing(a, now); if (at && (!best || at < best.at)) best = { a, at }; }
  return best;
}
const untilText = at => { const m = Math.max(1, Math.round((at - Date.now()) / 60000)); return 'in ' + (m < 60 ? m + ' min' : Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '')); };
const DOW = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
if (RUON) DOW.splice(0, DOW.length, ...RU_DAYS.DAY_SHORT);
function daysText(a) {
  const d = (a.days || []).slice().sort();
  if (!d.length) { const at = nextRing(a); return at ? (V.ymd(new Date(at)) === todayStr() ? 'Today only' : 'Tomorrow only') : 'Once'; }
  if (d.length === 7) return 'Every day';
  if (d.join() === '1,2,3,4,5') return 'Weekdays';
  if (d.join() === '6,7') return 'Weekends';
  return d.map(x => DOW[x]).join(', ');
}
let ALT = 0;
function alarmSync() {
  if (!NATIVE || !S.sleepLoaded) return;
  clearTimeout(ALT);
  ALT = setTimeout(() => {
    const alarms = alarmList().map(a => ({ id: a.id, h: +a.t.slice(0, 2), m: +a.t.slice(3), days: a.days || [], on: !!a.on, label: a.label || '', snd: a.snd || '', vib: a.vib !== false,
      ramp: a.ramp !== false, snz: a.snz ?? 10, snzMax: a.snzMax ?? 3, task: a.task || 'none', lvl: a.lvl || 'normal', chk: a.chk || 0, skip: a.skip || '', ru: RUON ? 1 : 0 }));
    nat('setAlarms', { alarms }).catch(e => console.warn('Dingus alarms', e));
  }, 250);
}
const isNightTime = () => { const n = nowMin(); return n >= 18 * 60 || n < 4 * 60; };
const inBed = () => { const c = S.sleep.cur; return !!(c && c.bed && Date.now() - c.bed < 16 * 3600e3); };
function maybeBedFromAlarm(a) { // setting an alarm late in the evening counts as going to bed
  const at = nextRing(a); if (!a.on || !at || !isNightTime() || at - Date.now() > 16 * 3600e3 || inBed()) return false;
  const was = S.sleep.cur; saveSleep({ cur: { bed: Date.now(), aw: [] } });
  toast('Bedtime logged at ' + hhmm(Date.now()), () => saveSleep({ cur: was || null }));
  return true;
}
function saveAlarm(a, quiet) {
  const id = a.id || newId(), body = Object.assign({}, a); delete body.id; body.at = body.at || Date.now();
  saveSleep({ alarms: { [id]: body } }); buzz();
  if (NATIVE && body.on && S.perm && S.perm.notifications !== 'granted') setTimeout(() => { toast('Allow notifications, so your alarm can show its Stop screen'); nat('requestNotifications').then(refreshPerm).catch(() => {}); }, 600);
  if (!quiet) { const at = nextRing(Object.assign({ id }, body)); if (body.on && at && !maybeBedFromAlarm(Object.assign({ id }, body))) toast('Alarm set for ' + hhmm(at) + ', ' + untilText(at)); }
  return id;
}
function quickAlarm(t) { // one-off alarm at a time, reusing a matching one if it exists
  const ex = alarmList().find(a => a.t === t && !(a.days || []).length);
  if (ex) return saveAlarm(Object.assign({}, ex, { on: true }));
  return saveAlarm({ t, days: [], on: true, label: '', vib: true, ramp: true, snz: 10, snzMax: 3, task: 'none', lvl: 'normal', chk: 0 });
}
const blankAlarm = () => ({ t: SLP().wake, days: [1, 2, 3, 4, 5], on: true, label: '', snd: '', sndName: '', vib: true, ramp: true, snz: 10, snzMax: 3, task: 'none', lvl: 'normal', chk: 0, skip: null });
function openAlarm(a) { S.aed = Object.assign(blankAlarm(), a ? clone(a) : {}); openSheet('alarm'); }
const TASKS = [['none', 'None'], ['math', 'Maths'], ['type', 'Type a sentence'], ['memory', 'Memory'], ['shake', 'Shake']];
function alarmHTML() {
  const A = S.aed, seg = (act, v, l, on) => `<button data-act="${act}" data-v="${v}" aria-pressed="${on}">${l}</button>`, rep = (A.days || []).length;
  let h = `<div class="sh-h"><h2 id="shTitle">${A.id ? 'Edit alarm' : 'New alarm'}</h2>${xBtn}</div>`;
  if (NATIVE && alarmBlockers().length) h += alarmBlockers().map(([k, b, s]) => `<button class="mrow" data-act="perm-fix" data-v="${k}" style="${tone(COLORS.butter)}"><span class="cap">${hico('alarm')}</span><span class="rt"><b>${b}</b><small>${s}</small></span>${I.chev}</button>`).join('');
  const at = nextRing(A);
  h += `<div class="al-t"><input type="time" id="al-time" class="al-time num" value="${esc(A.t)}" aria-label="Alarm time"><p class="muted" id="al-when">${A.on && at ? 'Rings ' + (V.ymd(new Date(at)) === todayStr() ? 'today' : V.ymd(new Date(at)) === V.addDays(todayStr(), 1) ? 'tomorrow' : shortDay(V.ymd(new Date(at)))) + ', ' + untilText(at) : 'Turned off'}</p></div>`;
  h += `<div class="fld"><span class="lb">Repeat</span><div class="aldays" role="group" aria-label="Days">${[1, 2, 3, 4, 5, 6, 7].map(d => `<button data-act="al-day" data-v="${d}" aria-pressed="${(A.days || []).includes(d)}" aria-label="${V.DAY_LONG[d]}">${V.DAY_SHORT[d].slice(0, 1)}</button>`).join('')}</div>` +
    `<div class="seg sm">${seg('al-rep', 'once', 'Once', !rep)}${seg('al-rep', 'wk', 'Weekdays', (A.days || []).slice().sort().join() === '1,2,3,4,5')}${seg('al-rep', 'all', 'Every day', rep === 7)}</div></div>`;
  h += `<div class="fld"><label for="al-label">Label <span class="muted">Optional</span></label><input id="al-label" class="tin tsm" maxlength="40" placeholder="e.g. Lecture at 9" value="${esc(A.label || '')}"></div>`;
  h += `<div class="fld"><span class="lb">Sound</span><div class="line"><button class="btn" data-act="al-sound">${lico('play')}${esc(A.sndName || 'Morning melody')}</button>${A.snd ? '<button class="lnk" data-act="al-sound-reset">Use Morning melody</button>' : '<button class="lnk" data-act="al-hear">Hear it</button>'}</div>` +
    (A.snd ? '' : '<p class="note-s">A tune you can hum, in the key of C at 110 beats a minute. Studies at RMIT found melodic alarms like this leave people less groggy than beeping ones.</p>') +
    (NATIVE ? '' : '<p class="note-s">Pick from your phone’s alarm sounds in the Dingus app on your phone.</p>') +
    `<label class="tog"><input type="checkbox" id="al-ramp"${A.ramp !== false ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Start quietly</b><small>Gets louder over the first minute</small></span></label>` +
    `<label class="tog"><input type="checkbox" id="al-vib"${A.vib !== false ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Vibrate</b></span></label></div>`;
  h += `<div class="fld"><span class="lb">Snooze</span><div class="seg sm">${[[0, 'Off'], [5, '5 min'], [10, '10 min'], [15, '15 min']].map(([v, l]) => seg('al-snz', v, l, (A.snz ?? 10) === v)).join('')}</div>` +
    ((A.snz ?? 10) ? `<span class="lb lbt">Snoozes allowed</span><div class="seg sm">${[[1, '1'], [2, '2'], [3, '3'], [0, 'No limit']].map(([v, l]) => seg('al-snzmax', v, l, (A.snzMax ?? 3) === v)).join('')}</div>` : '') + '</div>';
  h += `<div class="fld"><span class="lb">To stop it</span><div class="seg sm">${TASKS.map(([v, l]) => seg('al-task', v, l, (A.task || 'none') === v)).join('')}</div>` +
    (A.task === 'math' ? `<span class="lb lbt">How hard</span><div class="seg sm">${[['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']].map(([v, l]) => seg('al-lvl', v, l, (A.lvl || 'normal') === v)).join('')}</div>` : '') +
    `<p class="note-s">${{ none: 'Tap Stop to turn it off.', math: 'Solve 3 sums to turn it off. Your brain has to wake up to do them.', type: 'Type a short sentence exactly to turn it off.', memory: 'Remember which squares light up, then tap them. 2 rounds.', shake: 'Shake your phone 30 times to turn it off.' }[A.task || 'none']}</p></div>`;
  h += `<div class="fld"><span class="lb">Wake-up check</span><div class="seg sm">${[[0, 'Off'], [3, 'After 3 min'], [5, 'After 5 min'], [10, 'After 10 min']].map(([v, l]) => seg('al-chk', v, l, (A.chk || 0) === v)).join('')}</div>` +
    '<p class="note-s">After you stop the alarm, Dingus asks if you’re up. If you don’t tap “I’m up” within 100 seconds, it rings again.</p></div>';
  if (rep && A.id) { const nx = nextRing(Object.assign({}, A, { skip: null })); if (nx) h += `<label class="tog"><input type="checkbox" id="al-skip"${A.skip ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Skip the next one</b><small>${esc(V.fmtDay(A.skip || V.ymd(new Date(nx))))} only, then it carries on as normal</small></span></label>`; }
  return h + `<div class="sh-f">${A.id ? '<button class="btn del" data-act="al-del">Delete</button>' : ''}${NATIVE ? '<button class="btn" data-act="al-test">Try it</button>' : ''}<span class="sp"></span><button class="btn pri" data-act="al-save">Save</button></div>`;
}

/* ---------- nights: the sleep diary ---------- */
const nightList = () => kept(S.sleep.nights).map(([d, n]) => Object.assign({}, n, { d })).filter(n => n.wake).sort((a, b) => b.d.localeCompare(a.d));
function nightCalc(n) {
  if (!n || !n.bed || !n.wake || n.wake <= n.bed) return null;
  const tib = Math.round((n.wake - n.bed) / 60000), lat = n.lat || 0, awm = n.awn ? (n.awm || 0) : 0, tst = Math.max(0, tib - lat - awm);
  return { tib, tst, se: tib ? Math.round(tst / tib * 100) : 0 };
}
const lastNight = () => { const L = nightList(), td = todayStr(); return L.find(n => n.d === td) || L.find(n => n.d === V.addDays(td, -1)) || null; };
function logWake(at, x = {}) {
  const d = V.ymd(new Date(at)), ex = S.sleep.nights[d];
  if (ex && ex.wake && Math.abs(ex.wake - at) < 3 * 3600e3 && x.src !== 'manual') return d;
  const cur = S.sleep.cur, bed = cur && cur.bed && at > cur.bed && at - cur.bed < 18 * 3600e3 ? cur.bed : (ex && ex.bed) || null;
  const aw = (cur && Array.isArray(cur.aw) ? cur.aw : []).filter(p => p && p.s);
  const night = Object.assign({}, ex || {}, { wake: at, bed, src: x.src || 'manual', snz: x.snz || 0, chk: !!(ex && ex.chk), at: Date.now() });
  if (aw.length) { night.awn = aw.length; night.awm = Math.round(aw.reduce((s, p) => s + ((p.e || at) - p.s), 0) / 60000); }
  saveSleep({ nights: { [d]: night }, cur: null });
  S.chkDue = d;
  return d;
}
async function nativeEvents() {
  if (!NATIVE || !S.sleepLoaded || S.evBusy) return;
  S.evBusy = true;
  try {
    const r = await nat('getEvents'), ev = (r && r.events) || [];
    let woke = null, last = 0, wait = false;
    for (const e of ev) {
      if ((e.type === 'rdone' || e.type === 'ract') && !(S.loaded && S.habitsLoaded)) { wait = true; S.evWait = true; continue; } // tasks not here yet: next time
      if (!wait) last = Math.max(last, e.at || 0);
      if (e.type === 'dismiss' && (!woke || e.at > woke.at)) woke = e;
      if (e.type === 'off' && S.sleep.alarms[e.id]) saveSleep({ alarms: { [e.id]: { on: false } } });
      if (e.type === 'rdone') doneFromNote(e);
      if (e.type === 'ract') triFromNote(e);
    }
    if (woke) { logWake(woke.at, { src: 'alarm', snz: woke.snoozes || 0 }); }
    if (last) await nat('clearEvents', { upTo: last });
  } catch (e) { console.warn('Dingus events', e); }
  S.evBusy = false;
}
// "Done" pressed on a reminder (in the notification, without opening Dingus): tick it off here, once
function doneFromNote(e) {
  const k = e.k, id = e.ref, d = e.d;
  if (!id || !d) return;
  if (k === 'task') { const t = S.tasks.get(id); if (t && !isDone(t, d)) { toggleDone(id, d); S.petHop = Date.now(); } }
  else if (k === 'habit') { const x = S.habits.get(id); if (x && !(x.doneDates || {})[d]) toggleHabit(id, d); }
}
window.dingusEvents = () => { nativeEvents(); }; // the phone app calls this when you press Done while Dingus is in the background
function openCheckin(d) {
  d = d || S.chkDue || (lastNight() || {}).d || todayStr();
  const n = S.sleep.nights[d] || {}, t = sleepTimes();
  S.chk = { d, more: !!n.chk && (n.lat != null || !!n.awn), bed: n.bed ? hhmm(n.bed) : V.fromMin(t.lo), wake: n.wake ? hhmm(n.wake) : (d === todayStr() ? hhmm(Date.now()) : SLP().wake), lat: n.lat ?? null, awn: n.awn ?? null, awm: n.awm ?? null, q: n.q ?? null };
  openSheet('slchk');
}
function chkTimes(C) {
  const wake = atMin(C.d, V.toMin(C.wake));
  let bed = atMin(C.d, V.toMin(C.bed));
  if (bed >= wake) bed = atMin(V.addDays(C.d, -1), V.toMin(C.bed)); // into bed the evening before
  return { bed, wake };
}
const LAT = [[5, 'Under 10 min'], [20, '10–30 min'], [45, '30–60 min'], [80, 'Over an hour']];
const AWM = [[10, 'Under 15 min'], [22, '15–30 min'], [45, '30–60 min'], [80, 'Over an hour']];
const RESTED = [[1, 'Very tired'], [2, 'Tired'], [3, 'OK'], [4, 'Rested'], [5, 'Very rested']];
function checkinHTML() {
  const C = S.chk, seg = (act, v, l, on) => `<button data-act="${act}" data-v="${v}" aria-pressed="${on}">${l}</button>`, T = chkTimes(C);
  const calc = nightCalc({ bed: T.bed, wake: T.wake, lat: C.lat, awn: C.awn, awm: C.awm });
  const U = usualTimes(), ex = S.sleep.nights[C.d];
  let h = `<div class="sh-h"><h2 id="shTitle">${C.d === todayStr() ? 'Last night' : 'Night before ' + esc(V.fmtDay(C.d))}</h2>${xBtn}</div><p class="sub">About 10 seconds. Best guesses are fine: this is for spotting patterns, not getting it perfect.</p>`;
  if (U && (U.bed !== C.bed || U.wake !== C.wake)) h += `<div class="chips"><button class="chip" data-act="ck-usual">Usual times: ${esc(U.bed)} to ${esc(U.wake)}</button></div>`;
  h += `<div class="ck-t"><label><span>Into bed</span><input type="time" id="ck-bed" class="tin tsm num" value="${esc(C.bed)}"></label><label><span>Woke up</span><input type="time" id="ck-wake" class="tin tsm num" value="${esc(C.wake)}"></label></div>`;
  h += `<div class="fld"><span class="lb">How rested do you feel?</span><div class="seg sm">${RESTED.map(([v, l]) => seg('ck-q', v, l, C.q === v)).join('')}</div></div>`;
  if (!C.more) h += `<button class="lnk hlnk" data-act="ck-more">More detail: falling asleep, waking in the night, the day before</button>`;
  else {
  h += `<div class="fld"><span class="lb">How long did it take to fall asleep?</span><div class="seg sm">${LAT.map(([v, l]) => seg('ck-lat', v, l, C.lat === v)).join('')}</div></div>`;
  h += `<div class="fld"><span class="lb">How many times did you wake up in the night?</span><div class="seg sm">${[[0, 'None'], [1, '1'], [2, '2'], [3, '3 or more']].map(([v, l]) => seg('ck-awn', v, l, C.awn === v)).join('')}</div>` +
    (C.awn ? `<span class="lb lbt">Awake in total</span><div class="seg sm">${AWM.map(([v, l]) => seg('ck-awm', v, l, C.awm === v)).join('')}</div>` : '') + '</div>';
  h += `<div class="fld"><span class="lb">The day before, did any of these happen? <span class="muted">Optional</span></span>${tagChips(V.addDays(C.d, -1))}</div>`;
  }
  if (calc) h += `<div class="ck-sum"><div><b class="num">${hm(calc.tib)}</b><small>in bed</small></div><div><b class="num">${hm(calc.tst)}</b><small>asleep, about</small></div><div><b class="num">${calc.se}%</b><small>of the time in bed asleep</small></div></div>`;
  return h + `<div class="sh-f">${ex ? '<button class="btn del" data-act="ck-del">Delete night</button>' : ''}<span class="sp"></span><button class="btn pri" data-act="ck-save">Save</button></div>`;
}
function saveCheckin() {
  const C = S.chk; if (!C) return;
  const T = chkTimes(C), ex = S.sleep.nights[C.d] || {};
  if (!(T.wake > T.bed)) return toast('Check the times');
  const n = Object.assign({}, ex, { bed: T.bed, wake: T.wake, lat: C.lat, awn: C.awn, awm: C.awn ? C.awm : 0, q: C.q, chk: true, src: ex.src || 'manual', at: Date.now() });
  saveSleep({ nights: { [C.d]: n } });
  const c = nightCalc(n); S.chk = null; S.chkDue = null; closeSheet(); buzz(12);
  toast('Night saved' + (c ? ' · about ' + hm(c.tst) + ' asleep' : '') + ' · +10 energy');
}

/* ---------- going to sleep, can't sleep, getting up ---------- */
function openGoSleep() { const s = SLP(); S.gs = { todo: '', sound: !!S.ssnd || !!s.nightSound, t: s.wake }; openSheet('gosleep'); setTimeout(() => { const el = $('#gs-todo'); if (el && !isTouch) el.focus(); }, 80); }
function goSleepHTML() {
  const G = S.gs, nx = nextAlarm(), s = SLP(), tm = V.addDays(todayStr(), nowMin() < 240 ? 0 : 1);
  let h = `<div class="sh-h"><h2 id="shTitle">Good night</h2>${xBtn}</div>`;
  h += `<div class="gs-a">${hico('alarm')}<div>` + (nx && nx.at - Date.now() < 20 * 3600e3
    ? `<b>Alarm ${hhmm(nx.at)}</b><small>${untilText(nx.at)}${nx.a.label ? ' · ' + esc(nx.a.label) : ''}</small></div><button class="lnk" data-act="al-edit" data-id="${esc(nx.a.id)}">Change</button>`
    : `<b>No alarm for ${tm === todayStr() ? 'this morning' : 'tomorrow'}</b><small>Get up at the same time each day, even after a bad night</small></div><button class="btn sm" data-act="gs-alarm">Set ${esc(s.wake)}</button>`) + '</div>';
  h += `<div class="fld"><label for="gs-todo">Anything on your mind for tomorrow?</label><textarea id="gs-todo" class="tin" rows="3" placeholder="One per line. They go on tomorrow’s list, so you can stop holding them in your head.">${esc(G.todo)}</textarea>` +
    '<p class="note-s">Writing tomorrow’s to-do list at bedtime helped people fall asleep faster in a sleep-lab study.</p></div>';
  h += `<label class="tog"><input type="checkbox" id="gs-sound"${G.sound ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Play ${esc(soundLabel(s.sound).toLowerCase())}</b><small>${s.timer ? 'Fades out after ' + hm(s.timer) : 'Until you stop it'}${NATIVE ? '' : ' · keep Dingus open'}</small></span></label>`;
  return h + `<div class="sh-f"><span class="sp"></span><button class="btn pri big" data-act="gs-go">${I.moon}Good night</button></div>`;
}
function goSleep() {
  const G = S.gs || {}, td = todayStr(), tm = V.addDays(td, nowMin() < 240 ? 0 : 1);
  const lines = String(G.todo || '').split(/\n+/).map(x => x.trim()).filter(Boolean).slice(0, 12);
  for (const l of lines) { const q = V.parse(l, new Date()); putTask(newTask(Object.assign(fromParse(q || { title: l }), q && (q.date || q.week) ? {} : { date: tm, week: null }))); }
  saveSleep({ cur: { bed: Date.now(), aw: [] } });
  if (G.sound && !S.ssnd) sleepPlay();
  setSleep({ nightSound: !!G.sound });
  S.gs = null; closeSheet(); S.night = true; S.view = 'life'; S.life = 'sleep'; render(); buzz(12);
  toast('Good night' + (lines.length ? ' · ' + plural(lines.length, 'task') + ' added for tomorrow' : ''));
}
function cantSleep() {
  const now = Date.now(), cur = S.sleep.cur && S.sleep.cur.bed ? clone(S.sleep.cur) : { bed: now, aw: [] };
  cur.aw = (cur.aw || []).filter(p => p && p.s); if (!cur.aw.length || cur.aw[cur.aw.length - 1].e) cur.aw.push({ s: now });
  saveSleep({ cur }); S.cs = { s: cur.aw[cur.aw.length - 1].s }; S.night = false; openSheet('cantsleep');
}
function backToBed() {
  const cur = S.sleep.cur ? clone(S.sleep.cur) : null;
  if (cur && cur.aw && cur.aw.length && !cur.aw[cur.aw.length - 1].e) { cur.aw[cur.aw.length - 1].e = Date.now(); saveSleep({ cur }); }
  S.cs = null; closeSheet(); S.night = true; render();
}
function cantSleepHTML() {
  const m = S.cs ? Math.floor((Date.now() - S.cs.s) / 60000) : 0;
  return `<div class="sh-h"><h2 id="shTitle">Can’t sleep</h2>${xBtn}</div>` +
    `<p class="cs-t">Awake for <b class="num" id="cs-min">${m} min</b></p>` +
    '<ol class="cs-steps"><li><b>It’s OK.</b> Everyone has nights like this, and one bad night won’t hurt you. Try not to check the time.</li>' +
    '<li><b>Still awake after about 20 minutes?</b> Get up and sit somewhere else in dim light. Do something calm: read, gentle stretching, quiet music.</li>' +
    '<li><b>Go back to bed when you feel sleepy</b>, not before. Your bed stays a place for sleeping, not lying awake.</li>' +
    '<li><b>Keep tomorrow’s alarm.</b> Getting up at your usual time, even after a bad night, helps you sleep better the next night.</li></ol>' +
    `<div class="cs-tools"><button class="brrow" data-act="br-start" data-v="four78"><span class="cap" style="${tone(COLORS.lav)}">${lico('wind')}</span><span class="rt"><b>Slow breathing</b><small>4-7-8, three minutes</small></span></button>` +
    `<button class="brrow" data-act="cs-write"><span class="cap" style="${tone(COLORS.peri)}">${hico('pen')}</span><span class="rt"><b>Write down what’s on your mind</b><small>It goes on tomorrow’s list</small></span></button></div>` +
    '<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="cs-back">Back to bed</button></div>';
}
function wakeNow() { const d = logWake(Date.now(), { src: 'manual' }); S.night = false; if (S.ssnd) sleepStop(); openCheckin(d); }

/* ---------- the Sleep screen ---------- */
// What stops an alarm from showing its screen: without notifications Android plays the sound but shows nothing at all
function alarmBlockers() {
  const P = S.perm; if (!NATIVE || !P) return [];
  const miss = [];
  if (P.notifications !== 'granted') miss.push(['notif', 'Allow notifications', 'Without this, alarms ring with nothing on screen to stop them']);
  if (P.fullScreen === false) miss.push(['fullscreen', 'Allow full-screen alarms', 'So the alarm screen shows over the lock screen']);
  if (P.exact === false) miss.push(['exact', 'Allow alarms and reminders', 'So alarms ring at the exact minute']);
  return miss;
}
function alarmWarnHTML(where) {
  if (!alarmList().some(a => a.on)) return '';
  const miss = alarmBlockers(); if (!miss.length) return '';
  return `<div class="${where === 'home' ? 'hc ' : 'card '}permc"><div class="hc-h"><h2>Your alarm can’t show its Stop screen</h2></div><p class="hc-e">Android plays the sound but shows nothing until you allow ${miss.length === 1 ? 'this' : 'these'}:</p>` +
    miss.map(([k, b, s]) => `<button class="mrow" data-act="perm-fix" data-v="${k}" style="${tone(COLORS.butter)}"><span class="cap">${hico('alarm')}</span><span class="rt"><b>${b}</b><small>${s}</small></span>${I.chev}</button>`).join('') + '</div>';
}
function permCard() {
  const P = S.perm; if (!NATIVE || !P) return '';
  const miss = [];
  if (P.notifications !== 'granted') miss.push(['notif', 'Allow notifications', 'Without this, alarms ring with nothing on screen to stop them']);
  if (P.fullScreen === false) miss.push(['fullscreen', 'Allow full-screen alarms', 'So the alarm shows over the lock screen']);
  if (P.exact === false) miss.push(['exact', 'Allow alarms and reminders', 'So alarms ring at the exact minute']);
  if (P.battery === false) miss.push(['battery', 'Let Dingus run in the background', 'Samsung can put apps to sleep. Choose “Unrestricted”.']);
  if (!miss.length) return '';
  return `<div class="card permc"><h2 class="ch">Make sure alarms ring</h2>${miss.map(([k, b, s]) => `<button class="mrow" data-act="perm-fix" data-v="${k}" style="${tone(COLORS.butter)}"><span class="cap">${hico('alarm')}</span><span class="rt"><b>${b}</b><small>${s}</small></span>${I.chev}</button>`).join('')}</div>`;
}
function refreshPerm() { if (!NATIVE) return; nat('permissions').then(p => { const was = JSON.stringify(S.perm); S.perm = p; if (JSON.stringify(p) !== was) { render(); if (S.sheet === 'alarm') renderSheet(); } }).catch(() => {}); }
function alarmsCard() {
  const L = alarmList();
  let h = `<div class="card alc"><h2 class="ch">Alarms<button class="lnk cn" data-act="al-new">+ Add</button></h2>`;
  if (!L.length) h += `<p class="muted">No alarms yet. Set one for your get-up time, ${esc(SLP().wake)}.</p><button class="btn wide" data-act="al-new">${hico('alarm')}Add an alarm</button>`;
  h += L.map(a => { const at = a.on ? nextRing(a) : null;
    return `<div class="alrow${a.on ? '' : ' off'}"><button class="alt" data-act="al-edit" data-id="${esc(a.id)}"><b class="num">${esc(a.t)}</b><small>${esc(daysText(a))}${a.label ? ' · ' + esc(a.label) : ''}${a.skip ? ' · skipping ' + esc(shortDay(a.skip)) : ''}${at ? ' · ' + untilText(at) : ''}</small></button>` +
      `<label class="tog"><input type="checkbox" data-alarm="${esc(a.id)}"${a.on ? ' checked' : ''} aria-label="Alarm ${esc(a.t)} on or off"><span class="tg"></span></label></div>`; }).join('');
  if (!NATIVE) h += '<p class="note-s">Alarms ring from the Dingus app on your phone. You can set them here and they sync.</p>';
  return h + '</div>';
}
function tonightCard() {
  const t = sleepTimes(), nx = nextAlarm(), s = SLP(), cur = S.sleep.cur, sleeping = inBed(), ln = lastNight(), morning = nowMin() >= 240 && nowMin() < 720;
  if (sleeping) {
    const aw = (cur.aw || []).length;
    return `<div class="card slhero on"><span class="mh-l">In bed since</span><b class="mh-n num">${hhmm(cur.bed)}</b><p>${nx ? 'Alarm ' + hhmm(nx.at) + ', ' + untilText(nx.at) + '.' : 'No alarm set.'}${aw ? ' Awake ' + plural(aw, 'time') + ' so far.' : ''}</p>` +
      `<div class="row2"><button class="btn" data-act="sl-night">${I.moon}Night screen</button><button class="btn" data-act="cs-open">Can’t sleep</button><button class="btn pri" data-act="sl-up">I’m up</button></div></div>`;
  }
  if (ln && ln.d === todayStr() && !ln.chk && morning) {
    return `<div class="card slhero"><span class="mh-l">Good morning</span><b class="mh-n num">${hhmm(ln.wake)}</b><p>You woke up at ${hhmm(ln.wake)}${ln.snz ? ' after ' + plural(ln.snz, 'snooze') : ''}. How did you sleep?</p><div class="row2"><button class="btn pri" data-act="ck-open" data-v="${ln.d}">Log last night</button></div></div>`;
  }
  return `<div class="card slhero${windState() !== 'day' ? ' on' : ''}"><span class="mh-l">Lights out</span><b class="mh-n num">${V.fromMin(t.lo)}</b>` +
    `<p>Up at <b>${esc(s.wake)}</b> for ${hm(t.need)} of sleep. ${esc(windText())}${nx ? ` Next alarm <b>${hhmm(nx.at)}</b>, ${untilText(nx.at)}.` : ''}</p>` +
    `<div class="row2"><button class="btn pri" data-act="gs-open">${I.moon}Going to sleep</button><button class="btn" data-act="sl-set">Change times</button></div>` +
    (morning && !(ln && ln.d === todayStr()) ? '<button class="lnk hlnk" data-act="sl-up">Just woke up? Log it</button>' : '') + '</div>';
}
function sleepChart(L) {
  // nights as bars on a 20:00 → 12:00 line, newest at the top
  const A = 20 * 60, span = 16 * 60, pos = ms => { const d = new Date(ms); let m = d.getHours() * 60 + d.getMinutes() - A; if (m < 0) m += 1440; return Math.max(0, Math.min(100, m / span * 100)); };
  let h = '<div class="sch">' + L.map(n => { const c = nightCalc(n); if (!c) return '';
    const a = pos(n.bed), b = pos(n.wake), lat = Math.min(b - a, (n.lat || 0) / span * 100);
    return `<div class="schr"><span class="schd">${esc(V.DAY_SHORT[V.weekday(n.d)])} ${esc(V.ddmm(n.d))}</span><span class="schb"><i style="left:${a.toFixed(1)}%;width:${Math.max(1, b - a).toFixed(1)}%"><em style="width:${(lat / Math.max(1, b - a) * 100).toFixed(0)}%"></em></i></span><span class="schv num">${hm(c.tst)}</span></div>`; }).join('');
  return h + '<div class="schx"><span></span><span class="schax">' + ['22', '00', '02', '04', '06', '08', '10'].map((x, i) => `<i style="left:${((i * 2 + 2) / 16 * 100).toFixed(1)}%">${x}</i>`).join('') + '</span><span></span></div></div>';
}
function sleepStats(n = 14) {
  const td = todayStr(), from = V.addDays(td, -n), L = nightList().filter(x => x.d > from).map(x => Object.assign(x, { c: nightCalc(x) })).filter(x => x.c);
  if (!L.length) return null;
  const avg = f => L.reduce((s, x) => s + f(x), 0) / L.length, wakeM = L.map(x => { const d = new Date(x.wake); return d.getHours() * 60 + d.getMinutes(); });
  const mw = wakeM.reduce((a, b) => a + b, 0) / wakeM.length, sd = Math.sqrt(wakeM.reduce((s, v) => s + (v - mw) ** 2, 0) / wakeM.length);
  const lat = L.filter(x => x.lat != null);
  return { n: L.length, L, tst: Math.round(avg(x => x.c.tst)), tib: Math.round(avg(x => x.c.tib)), se: Math.round(avg(x => x.c.se)), wsd: Math.round(sd), lat: lat.length ? Math.round(lat.reduce((s, x) => s + x.lat, 0) / lat.length) : null, need: SLP().need };
}
function diaryCard() {
  const st = sleepStats(14), ln = lastNight();
  let h = `<div class="card"><h2 class="ch">Your sleep<span class="cn">${st ? 'Last ' + plural(st.n, 'night') : ''}</span></h2>`;
  if (!st) return h + `<p class="muted">Each morning, Dingus asks how you slept. After a few nights you’ll see your patterns here.</p><button class="btn wide" data-act="ck-open">${hico('pen')}Log last night</button></div>`;
  h += `<div class="sstat"><div><b class="num">${hm(st.tst)}</b><small>asleep a night</small></div><div><b class="num">${st.se}%</b><small>of time in bed spent asleep (aim for 85%+)</small></div>` +
    `<div><b class="num">±${st.wsd} min</b><small>how much your wake-up time varies</small></div>${st.lat != null ? `<div><b class="num">${hm(st.lat)}</b><small>to fall asleep</small></div>` : ''}</div>`;
  const mo = sleepMore(st);
  if (mo) h += `<div class="sstat sm">${mo.debt != null ? `<div><b class="num">${mo.debt < 15 ? 'None' : hm(Math.round(mo.debt / 5) * 5)}</b><small>sleep debt over the last ${plural(mo.n7, 'night')}</small></div>` : ''}<div><b>${mo.reg}</b><small>your timing${mo.bsd != null ? ': bedtime ±' + mo.bsd + ' min' : ''}</small></div></div>`;
  h += sleepChart(st.L.slice(0, 7)) + sleepPathHTML();
  const gap = st.need - st.tst;
  h += `<p class="note-s">${Math.abs(gap) < 15 ? 'About the sleep you’re aiming for.' : gap > 0 ? 'About ' + hm(gap) + ' a night less than your ' + hm(st.need) + ' goal.' : 'About ' + hm(-gap) + ' a night more than your goal.'} ${st.se < 85 && st.n >= 5 ? 'You spend a fair bit of time in bed awake. Going to bed only when sleepy and getting up at the same time each day usually helps.' : ''}</p>`;
  if (mo && mo.debt >= 120) h += '<p class="note-s">To pay back sleep debt, go to bed a little earlier for a few nights rather than sleeping in: getting up at the same time keeps your body clock steady.</p>';
  return h + `<div class="row2">${ln && !ln.chk ? `<button class="btn pri" data-act="ck-open" data-v="${ln.d}">Log last night</button>` : `<button class="btn" data-act="ck-new">Log a night</button>`}<button class="btn" data-act="sl-diary">Sleep log</button></div></div>`;
}
function diaryHTML() {
  const L = nightList().slice(0, 60);
  return `<div class="sh-h"><h2 id="shTitle">Sleep diary</h2>${xBtn}</div>` + (L.length ? L.map(n => { const c = nightCalc(n);
    return `<button class="mrow" data-act="ck-open" data-v="${n.d}" style="${tone(COLORS.lav)}"><span class="cap">${I.moon}</span><span class="rt"><b>${esc(V.fmtDay(n.d))}</b><small>${n.bed ? hhmm(n.bed) + ' – ' : ''}${hhmm(n.wake)}${c ? ' · ' + c.se + '% asleep in bed' : ''}${n.chk ? '' : ' · not logged yet'}</small></span><span class="amt num">${c ? hm(c.tst) : '–'}</span></button>`; }).join('') : '<p class="muted">No nights yet.</p>') +
    `<div class="sh-f"><button class="btn" data-act="ck-new">Add a night</button><span class="sp"></span><button class="btn pri" data-act="close">Done</button></div>`;
}
function toolsCard() {
  return `<div class="card"><h2 class="ch">When you can’t sleep</h2>` +
    `<button class="brrow" data-act="cs-open"><span class="cap" style="${tone(COLORS.lav)}">${I.moon}</span><span class="rt"><b>Can’t sleep</b><small>What to do, and it notes the time you were awake</small></span></button>` +
    `<button class="brrow" data-act="cs-write"><span class="cap" style="${tone(COLORS.peri)}">${hico('pen')}</span><span class="rt"><b>Write tomorrow’s to-do list</b><small>Gets it out of your head</small></span></button>` +
    Object.entries(BREATH).map(([k, b]) => `<button class="brrow" data-act="br-start" data-v="${k}"><span class="cap" style="${tone(COLORS.lav)}">${lico('wind')}</span><span class="rt"><b>${b.n}</b><small>${b.why}</small></span><span class="num muted">${b.min} min</span></button>`).join('') + '</div>';
}
function soundsCard() {
  const s = SLP(), x = S.ssnd;
  return `<div class="card"><h2 class="ch">Sleep sounds</h2><div class="seg sm" role="group" aria-label="Sound">${SOUNDS.filter(o => o[0] !== 'off').map(([k, l]) => `<button data-act="sl-sound" data-v="${k}" aria-pressed="${s.sound === k}">${l}</button>`).join('')}</div>` +
    `<span class="lb lbt">Turn off after</span><div class="seg sm" role="group" aria-label="Timer">${[[15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 hour'], [90, '1½ hours'], [0, 'Never']].map(([v, l]) => `<button data-act="sl-timer" data-v="${v}" aria-pressed="${s.timer === v}">${l}</button>`).join('')}</div>` +
    `<label class="lb lbt" for="sl-vol">Volume</label><input type="range" id="sl-vol" min="0.02" max="1" step="0.02" value="${s.vol}">` +
    (x ? `<div class="slplay"><div class="slp-t"><span class="fdot" style="${tone(COLORS.lav)}"></span><span><b>${soundLabel(x.kind)}</b><small id="sl-left">${x.end ? 'Fades out in ' + Math.max(1, Math.ceil((x.end - Date.now()) / 60000)) + ' min' : 'Playing until you stop it'}</small></span></div><div class="row2"><button class="btn" data-act="sl-night">Night screen</button><button class="btn pri" data-act="sl-stop">${lico('stop')}Stop</button></div></div>`
      : `<button class="btn pri wide big" data-act="sl-play">${lico('play')}Play ${soundLabel(s.sound).toLowerCase()}</button>`) +
    `<p class="muted">${NATIVE ? 'Keeps playing with the screen off, then fades out gently.' : 'Fades out gently at the end. Leave Dingus open and turn your screen off.'}</p></div>`;
}
function scheduleCard() {
  const s = SLP(), t = sleepTimes(), caf = (t.lo - 360 + 1440) % 1440;
  return `<div class="card"><h2 class="ch">Your sleep times<button class="lnk cn" data-act="sl-set">Change</button></h2>` +
    `<div class="sday">${[[I.clock, 'Last coffee or tea', V.fromMin(caf)], [lico('wind'), 'Start winding down', V.fromMin(t.wd)], [I.moon, 'Lights out', V.fromMin(t.lo)], [hico('alarm'), 'Get up', s.wake]].map(([ic, l, v]) => `<div>${ic}<span>${l}</span><b class="num">${v}</b></div>`).join('')}</div>` +
    (NATIVE ? `<label class="tog"><input type="checkbox" id="sl-remw"${s.remWind !== false ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Wind-down reminder</b><small>A notification at ${V.fromMin(t.wd)}</small></span></label>` +
      `<label class="tog"><input type="checkbox" id="sl-reml"${s.remLights ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Lights-out reminder</b><small>A notification at ${V.fromMin(t.lo)}</small></span></label>` : '') + '</div>';
}
function tipsCard() {
  return '<div class="card"><h2 class="ch">What helps</h2><ul class="tips">' +
    '<li>Get up at the same time every day, weekends too, even after a bad night. It’s the strongest signal to your body clock.</li>' +
    '<li>Only go to bed when you feel sleepy. If you’re still awake after about 20 minutes, get up and do something calm until you are.</li>' +
    `<li>Last coffee or tea by ${cafTime()}. A 2023 review found coffee needs about 9 hours to stop affecting sleep, and pre-workout over 13.</li>` +
    '<li>An hour before lights out: dim lights, no work, phone away from the bed.</li>' +
    '<li>If sleep has been hard for a few months or is affecting your days, talk to a GP. Therapy for insomnia (CBT-I) works well, and the NHS offers a free online course called Sleepio in many areas.</li></ul></div>';
}
function sleepHome() {
  if (NATIVE && Date.now() - (S.permAt || 0) > 30000) { S.permAt = Date.now(); refreshPerm(); }
  let h = '<div class="slcols"><div>' + permCard() + tonightCard() + alarmsCard() + diaryCard() + '</div><div>' + arcCard('card harc sl') + dayPlanCard() + toolsCard() + soundsCard() + tipsCard() + '</div></div>';
  if (S.night) h += nightHTML();
  return h;
}
function nightHTML() {
  const x = S.ssnd, nx = nextAlarm();
  return `<div class="night" id="night"><button class="nt-x" data-act="sl-nightoff" aria-label="Close the night screen">${I.x}</button><b class="num" id="nt-clock">${V.fromMin(nowMin())}</b>` +
    `<span id="nt-alarm">${nx ? 'Alarm ' + hhmm(nx.at) + ' · ' + untilText(nx.at) : 'No alarm set'}</span>` + (x ? `<span id="nt-left">${x.end ? 'Sound fades out in ' + Math.max(1, Math.ceil((x.end - Date.now()) / 60000)) + ' min' : 'Sound playing'}</span>` : '<span id="nt-left"></span>') +
    `<div class="nt-b">${x ? '<button class="btn" data-act="sl-stop">Stop sound</button>' : ''}<button class="btn" data-act="cs-open">Can’t sleep</button>${inBed() ? '<button class="btn" data-act="sl-up">I’m up</button>' : ''}</div><small>The screen gets brighter in the last 15 minutes before your alarm.</small></div>`;
}
function nightTick() { // the night screen's clock, and a slow sunrise before the alarm (Google Clock's Sunrise Alarm)
  const m0 = $('#cs-min'); if (m0 && S.cs) m0.textContent = Math.floor((Date.now() - S.cs.s) / 60000) + ' min';
  const el = $('#night'); if (!el) return;
  const c = $('#nt-clock'); if (c) c.textContent = V.fromMin(nowMin());
  const nx = nextAlarm(), a = $('#nt-alarm'); if (a) a.textContent = nx ? 'Alarm ' + hhmm(nx.at) + ' · ' + untilText(nx.at) : 'No alarm set';
  const f = nx ? Math.max(0, Math.min(1, 1 - (nx.at - Date.now()) / 900000)) : 0;
  el.style.setProperty('--sun', f.toFixed(3));
  const m = $('#cs-min'); if (m && S.cs) m.textContent = Math.floor((Date.now() - S.cs.s) / 60000) + ' min';
}

/* ---------- on Home, in the glance row, in the Life tile ---------- */
function sleepTileData() {
  const nx = nextAlarm(), ln = lastNight(), c = ln && nightCalc(ln), t = sleepTimes();
  if (nx) return { big: hhmm(nx.at), label: 'alarm ' + untilText(nx.at), sub: c ? 'Last night ' + hm(c.tst) + ' asleep' : 'Lights out ' + V.fromMin(t.lo) };
  return { big: V.fromMin(t.lo), label: 'lights out', sub: c ? 'Last night ' + hm(c.tst) + ' asleep' : windText() };
}
GLANCE.alarm = { n: 'Next alarm', area: 'sleep', get() { const nx = nextAlarm(); return { v: nx ? hhmm(nx.at) : 'None', l: nx ? 'alarm ' + untilText(nx.at) : 'no alarm set', go: 'sleep', c: COLORS.lav }; } };
GLANCE.slept = { n: 'Sleep last night', area: 'sleep', get() { const ln = lastNight(), c = ln && nightCalc(ln); return c ? { v: hm(c.tst), l: 'asleep last night', go: 'sleep', c: COLORS.lav } : null; } };
function homeSleepRow(mode) { // a line for the morning and evening cards
  if (!areaOn('sleep')) return '';
  const ln = lastNight(), nx = nextAlarm();
  if (mode === 'morn') {
    if (ln && ln.d === todayStr() && !ln.chk) return hrow(I.moon, 'You woke up at ' + hhmm(ln.wake), 'How did you sleep? About 20 seconds', `<div class="row2"><button class="btn" data-act="ck-open" data-v="${ln.d}">Log last night</button></div>`);
    if (inBed()) return hrow(I.moon, 'Still in bed since ' + hhmm(S.sleep.cur.bed), 'Tap when you’re up, so Dingus knows when you woke', '<div class="row2"><button class="btn" data-act="sl-up">I’m up</button></div>');
    return '';
  }
  const t = sleepTimes();
  return hrow(I.moon, 'Lights out ' + V.fromMin(t.lo), (nx ? 'Alarm ' + hhmm(nx.at) + ', ' + untilText(nx.at) + '. ' : 'No alarm set yet. ') + esc(windText()),
    '<div class="row2"><button class="btn" data-act="gs-open">Going to sleep</button><button class="btn" data-act="hm-wind">Wind down</button></div>');
}

/* ---------- the phone app: back button, links, reminders, keeping sounds going ---------- */
let RMT = 0, RMS = '';
// The buttons on a task or habit reminder: they work straight from the notification, without opening Dingus
const NOTEACTS = [['done', 'Done'], ['snz:10', 'In 10 min'], ['snz:60', 'In 1 hour']]; // short: phones cut button labels at about 12 letters
function remindSync() {
  if (!NATIVE || !S.loaded) return;
  clearTimeout(RMT);
  RMT = setTimeout(() => {
    const items = [], now = Date.now(), s = SLP(), t = sleepTimes();
    for (let i = 0; i < 7; i++) {
      const d = V.addDays(todayStr(), i), base = atMin(d, 0);
      if (areaOn('sleep') && s.remWind !== false && S.settings.sleep) { const at = atMin(d, t.wd); if (at > now) items.push({ id: 'wd' + d, at, title: 'Time to wind down', text: 'Lights out at ' + V.fromMin(t.lo) + '. Dim the lights and put work away.', kind: 'sleep' }); }
      if (areaOn('sleep') && s.remLights) { const at = atMin(d, t.lo); if (at > now) items.push({ id: 'lo' + d, at, title: 'Lights out', text: 'Time for bed. Tap to set your alarm and say good night.', kind: 'sleep' }); }
      if (areaOn('sleep') && s.remCaf) { const at = atMin(d, V.toMin(cafTime())); if (at > now) items.push({ id: 'cf' + d, at, title: 'Last coffee or tea for today', text: 'After ' + cafTime() + ', caffeine is still in you at lights out (' + V.fromMin(t.lo) + ').', kind: 'sleep' }); }
    }
    items.push(...morningItems(now), ...billItems(now).filter(x => !inSleepHours(x.at)), ...habitRemItems(now));
    const mine = taskRems(now).concat(triageRems(now), S.remTest && S.remTest.at > now ? [S.remTest] : []);
    const open = []; // tasks and habits still to do today (and yesterday): a reminder snoozed for anything else is dropped
    for (const d of [V.addDays(todayStr(), -1), todayStr()]) {
      for (const o of itemsOn(d)) if (!o.done && o.t.repeat) open.push('task|' + o.t.id + '|' + d);
      for (const x of habitList()) if (!hDone(x, d)) open.push('habit|' + x.id + '|' + d);
    }
    open.push(...openTaskKeys());
    if (S.evWait) { S.evWait = false; nativeEvents(); } // a Done from a notification was waiting for your tasks to load
    const list = remTop(mine, items), sig = JSON.stringify([list, open]);
    if (sig === RMS) return; RMS = sig;
    nat('setReminders', { open, items: list.map(x => Object.assign({}, x, { title: x.kind === 'task' && !/^(ms|b)/.test(x.id) || x.kind === 'habit' ? x.title : trS(x.title), text: /^(ms|gd)/.test(x.id) ? x.text : trS(x.text) }, x.acts ? { acts: x.acts.map(([a, l]) => [a, trS(l)]) } : {})) }).catch(e => console.warn('Dingus reminders', e));
  }, 1500);
}
let KEEP = '';
function keepSync() { // a quiet notification keeps sleep sounds and the focus timer going with the screen off; for focus it counts down by itself
  if (!NATIVE) return;
  const f = focusLive() ? S.focus : null, st = f && fstate(f); // "Break over" stays for 5 minutes, then Dingus stops running
  let o = null;
  if (S.ssnd) o = { title: soundLabel(S.ssnd.kind) + ' playing', text: S.ssnd.end ? 'Fades out at ' + hhmm(S.ssnd.end) : 'Tap to open Dingus', url: 'vasek://sleep' };
  else if (st) {
    const t = S.tasks.get(f.taskId), name = (t && t.title) || f.label || '', end = st.flow || st.phase === 'done' ? 0 : Math.round((Date.now() + st.left) / 1000) * 1000;
    o = st.phase === 'break' ? { title: 'Break', text: 'Back to it at ' + hhmm(end), end, url: 'vasek://focus', promote: true }
      : st.phase === 'done' ? { title: 'Break over', text: 'Tap to start the next round', url: 'vasek://focus' }
      : { title: name ? 'Focus · ' + name : 'Focus session running', text: st.flow ? 'Flow mode: no timer, stop when you’re ready' : 'Break at ' + hhmm(end), end, since: st.flow ? f.startedAt : 0, url: 'vasek://focus', promote: true, own: !!name };
  }
  const sig = o ? JSON.stringify(Object.assign({}, o, { end: Math.round((o.end || 0) / 10000) })) : '';
  if (sig === KEEP) return; KEEP = sig;
  nat('keepAwake', o ? Object.assign({ on: true }, o, { title: o.own ? (RUON ? o.title.replace(/^Focus · /, 'Фокус · ') : o.title) : trS(o.title), text: trS(o.text) }) : { on: false }).catch(() => {});
}
/* ---------- the phone's Back button ----------
   Closes whatever is open first (a sheet, the add box, the night screen), then goes back to the page you came from,
   then to Home. On Home it asks for a second press before leaving, so one stray press doesn't close Dingus. */
var NAVH = [], NAVLAST = null, NAVBACK = false, BACKT = 0;
function navKey() { return S.view === 'life' ? 'life:' + (S.life || '') : S.view; }
function navNote() { // render calls this: remember the page you were on whenever the page changes
  const k = navKey();
  if (NAVLAST === null || k === NAVLAST) { NAVLAST = k; return; }
  if (k === 'home') NAVH = []; // Home is where Back ends up anyway
  else if (!NAVBACK) {
    const i = NAVH.indexOf(k); if (i >= 0) NAVH.length = i; // back on a page from earlier: forget the loop in between
    if (NAVLAST !== 'home') NAVH.push(NAVLAST);
    if (NAVH.length > 30) NAVH.shift();
  }
  NAVLAST = k;
}
function navTo(k) {
  NAVBACK = true;
  try {
    if (k === 'home') tabGo('home');
    else if (k.startsWith('life:')) lifeGo(k.slice(5) || null);
    else { if (isCal(k)) setCalv(k); S.view = k; render(); }
  } finally { NAVBACK = false; }
}
function dingusBack() { // returns 'exit' when there is nothing left to go back to (the app then goes to the background)
  if (document.querySelector('#boot:not(.gone)')) return 'ok'; // the start-up screen is still playing
  if (extraBack()) return 'ok'; // the growing-up moment, an open swipe, the food scanner
  if (S.sheet) { closeSheet(); return 'ok'; }
  if (S.night) { S.night = false; render(); return 'ok'; }
  if (S.adding || S.addCtx) { closeAdd(); return 'ok'; }
  if (S.zen) { S.zen = false; document.body.classList.remove('zen'); render(); return 'ok'; }
  if (S.hAdd) { S.hAdd = false; render(); return 'ok'; }
  while (NAVH.length) { const k = NAVH.pop(); if (k !== navKey()) { navTo(k); return 'ok'; } }
  if (S.view === 'life' && S.life) { navTo('life:'); return 'ok'; }
  if (S.view !== 'home') { navTo('home'); return 'ok'; }
  if (Date.now() - BACKT < 2500) { BACKT = 0; return 'exit'; }
  BACKT = Date.now(); toast('Press Back again to close Dingus'); return 'ok';
}
function backButton() { if (dingusBack() === 'exit') natApp('minimizeApp').catch(() => {}); } // phone apps from before build 12
window.dingusBack = dingusBack; // the phone app (build 12 on) asks this directly, so Back works even while the page is busy
let LURL = '', LURLT = 0;
function handleUrl(url) { // vasek://woke (after an alarm), vasek://sleepnow (lights-out reminder), vasek://alarm or vasek://sleep
  if (!url || !/^vasek:/i.test(url)) return;
  if (url === LURL && Date.now() - LURLT < 5000) return; // the same link can arrive twice when the app starts
  LURL = url; LURLT = Date.now();
  const what = url.replace(/^vasek:\/*/i, '').split(/[/?#]/)[0].toLowerCase();
  if (what === 'woke') { nativeEvents().then(() => { lifeGo('sleep'); openCheckin(S.chkDue || todayStr()); }); return; }
  if (what === 'sleepnow') { lifeGo('sleep'); openGoSleep(); return; }
  if (what === 'alarm' || what === 'sleep') lifeGo('sleep');
  if (what === 'money') { lifeGo('money'); bankSync(); }
  if (what === 'spend') { lifeGo('money'); setTimeout(() => openSpend(), 250); }
  if (what === 'focus') go('focus');
  if (what === 'newalarm') { lifeGo('sleep'); setTimeout(() => openAlarm(null), 250); }
  if (what === 'add') { tabGo('home'); setTimeout(() => { const b = document.querySelector('.tabs [data-act=plus]'); if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); }, 300); }
}
function sleepStart() { // called once when Dingus starts
  if (!NATIVE) return;
  try {
    Capacitor.addListener('App', 'backButton', () => backButton());
    Capacitor.addListener('App', 'appUrlOpen', e => handleUrl(e && e.url));
    Capacitor.addListener('App', 'resume', () => { nativeEvents(); alarmSync(); refreshPerm(); bankSync(); calRefresh(false); render(); });
    setTimeout(bankSync, 2500); setTimeout(refreshPerm, 600);
    natApp('getLaunchUrl').then(r => r && r.url && setTimeout(() => handleUrl(r.url), 1200)).catch(() => {});
  } catch (e) { console.warn('Dingus app hooks', e); }
}

/* ---------- clicks and typing ---------- */
function sleepAct(act, b) {
  const v = b && b.dataset ? b.dataset.v : undefined, A = S.aed, C = S.chk;
  switch (act) {
    case 'al-new': openAlarm(null); break;
    case 'al-edit': { const a = alarmList().find(x => x.id === b.dataset.id); if (a) openAlarm(a); break; }
    case 'al-day': { const d = +v, L = (A.days || []).slice(); A.days = L.includes(d) ? L.filter(x => x !== d) : L.concat(d).sort(); renderSheet(); break; }
    case 'al-rep': A.days = v === 'once' ? [] : v === 'wk' ? [1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6, 7]; renderSheet(); break;
    case 'al-snz': A.snz = +v; renderSheet(); break;
    case 'al-snzmax': A.snzMax = +v; renderSheet(); break;
    case 'al-task': A.task = v; renderSheet(); break;
    case 'al-lvl': A.lvl = v; renderSheet(); break;
    case 'al-chk': A.chk = +v; renderSheet(); break;
    case 'al-sound': if (!NATIVE) { toast('Choose a sound in the Dingus app on your phone'); break; }
      nat('pickSound', { uri: A.snd || '' }).then(r => { if (r && r.uri !== undefined && S.aed) { S.aed.snd = r.uri || ''; S.aed.sndName = r.uri ? r.name || 'Phone sound' : ''; renderSheet(); } }).catch(() => {}); break;
    case 'al-sound-reset': A.snd = ''; A.sndName = ''; renderSheet(); break;
    case 'al-save': { if (!/^\d\d:\d\d$/.test(A.t || '')) { toast('Pick a time'); break; } A.on = true; saveAlarm(A); S.aed = null; closeSheet(); break; }
    case 'al-del': { const id = A.id, old = S.sleep.alarms[id]; saveSleep({ alarms: { [id]: null } }); S.aed = null; closeSheet(); toast('Alarm deleted', () => saveSleep({ alarms: { [id]: old } })); break; }
    case 'al-test': { const a = Object.assign({}, A, { label: A.label || 'Test alarm' }); nat('testRing', { inSeconds: 8, alarm: { id: 'test', label: a.label, snd: a.snd || '', vib: a.vib !== false, ramp: false, snz: a.snz ?? 10, snzMax: a.snzMax ?? 3, task: a.task || 'none', lvl: a.lvl || 'normal', chk: 0, ru: RUON ? 1 : 0 } })
      .then(() => toast('Test alarm in 8 seconds. Lock your phone to see it properly.')).catch(e => toast('Couldn’t start a test: ' + (e && e.message || 'error'))); break; }
    case 'gs-open': openGoSleep(); break;
    case 'gs-alarm': quickAlarm(SLP().wake); renderSheet(); break;
    case 'gs-go': goSleep(); break;
    case 'cs-open': cantSleep(); break;
    case 'cs-back': backToBed(); break;
    case 'cs-write': S.gs = { todo: '', sound: false, write: true }; openSheet('brain'); setTimeout(() => { const el = $('#bd-todo'); if (el) el.focus(); }, 80); break;
    case 'bd-save': { const el = $('#bd-todo'), tm = V.addDays(todayStr(), nowMin() < 240 ? 0 : 1), L = String(el && el.value || '').split(/\n+/).map(x => x.trim()).filter(Boolean).slice(0, 12);
      for (const l of L) putTask(newTask(Object.assign(fromParse({ title: l, priority: 'medium' }), { date: tm, week: null })));
      closeSheet(); toast(L.length ? plural(L.length, 'task') + ' added for tomorrow. Done for tonight.' : 'Nothing written'); if (S.cs) openSheet('cantsleep'); break; }
    case 'sl-up': wakeNow(); break;
    case 'ck-open': openCheckin(v); break;
    case 'ck-new': { const d = V.addDays(todayStr(), -1); openCheckin(S.sleep.nights[todayStr()] ? d : todayStr()); break; }
    case 'ck-lat': C.lat = +v; renderSheet(); break;
    case 'ck-awn': C.awn = +v; if (!C.awn) C.awm = 0; renderSheet(); break;
    case 'ck-awm': C.awm = +v; renderSheet(); break;
    case 'ck-q': C.q = C.q === +v ? null : +v; renderSheet(); break;
    case 'ck-save': saveCheckin(); break;
    case 'ck-more': C.more = true; renderSheet(); break;
    case 'ck-usual': { const U = usualTimes(); if (U) { C.bed = U.bed; C.wake = U.wake; renderSheet(); } break; }
    case 'ck-del': { const d = C.d, old = S.sleep.nights[d]; saveSleep({ nights: { [d]: null } }); S.chk = null; closeSheet(); toast('Night deleted', () => saveSleep({ nights: { [d]: old } })); break; }
    case 'al-hear': melodyPlay(); break;
    case 'sl-diary': openSheet('sldiary'); break;
    case 'perm-fix': if (v === 'notif') nat('requestNotifications').then(refreshPerm).catch(() => {}); else nat('openSettings', { what: v }).catch(() => {}); setTimeout(refreshPerm, 4000); break;
    default: return false;
  }
  return true;
}
function sleepInput(e) {
  const t = e.target, id = t.id || '';
  if (id === 'al-time' && S.aed) { S.aed.t = t.value; const w = $('#al-when'), at = /^\d\d:\d\d$/.test(t.value) ? nextRing(S.aed) : null; if (w) w.textContent = at ? 'Rings ' + untilText(at) : ''; return true; }
  if (id === 'al-label' && S.aed) { S.aed.label = t.value; return true; }
  if (id === 'gs-todo' && S.gs) { S.gs.todo = t.value; return true; }
  if ((id === 'ck-bed' || id === 'ck-wake') && S.chk) { if (/^\d\d:\d\d$/.test(t.value)) { S.chk[id === 'ck-bed' ? 'bed' : 'wake'] = t.value; } return true; }
  return id === 'bd-todo';
}
function sleepChange(e) {
  const t = e.target, id = t.id || '';
  if (t.dataset && t.dataset.alarm) { const a = alarmList().find(x => x.id === t.dataset.alarm); if (a) { a.on = t.checked; saveAlarm(a, !t.checked); if (!t.checked) toast('Alarm ' + a.t + ' off'); } return true; }
  if (id === 'al-ramp' && S.aed) { S.aed.ramp = t.checked; return true; }
  if (id === 'al-vib' && S.aed) { S.aed.vib = t.checked; return true; }
  if (id === 'al-skip' && S.aed) { const nx = nextRing(Object.assign({}, S.aed, { skip: null })); S.aed.skip = t.checked && nx ? V.ymd(new Date(nx)) : null; renderSheet(); return true; }
  if (id === 'gs-sound' && S.gs) { S.gs.sound = t.checked; return true; }
  if ((id === 'ck-bed' || id === 'ck-wake') && S.chk) { if (/^\d\d:\d\d$/.test(t.value)) { S.chk[id === 'ck-bed' ? 'bed' : 'wake'] = t.value; renderSheet(); } return true; }
  if (id === 'sl-remw') { setSleep({ remWind: t.checked }); remindSync(); return true; }
  if (id === 'sl-reml') { setSleep({ remLights: t.checked }); remindSync(); return true; }
  if (id === 'sl-remc') { setSleep({ remCaf: t.checked }); remindSync(); return true; }
  return false;
}
function sleepSheet(k) {
  return k === 'alarm' ? alarmHTML() : k === 'slchk' ? checkinHTML() : k === 'gosleep' ? goSleepHTML() : k === 'cantsleep' ? cantSleepHTML() : k === 'sldiary' ? sleepLogHTML()
    : k === 'brain' ? `<div class="sh-h"><h2 id="shTitle">Tomorrow’s list</h2>${xBtn}</div><p class="sub">Write down whatever’s on your mind, one thing per line. It goes on tomorrow’s list, so you can let go of it for tonight.</p><textarea id="bd-todo" class="tin" rows="6" placeholder="e.g. email tutor about the essay"></textarea><div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="bd-save">Add to tomorrow</button></div>` : null;
}

startApp();
