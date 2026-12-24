
/* =====================================================================================================
   TASKS, EVENTS AND HABITS KEPT APART, AND REMINDERS FOR EVERYTHING WITH A DATE
   - A task has a date and gets ticked off. An event starts and ends by itself (kept in S.evs, shown with your calendar).
     A habit repeats: every day, some times a week, or on chosen days (habit.days).
   - Dates win: a habit with a date in it ("dentist fri 15:00") asks before it's saved, and Habit doesn't stay switched on.
   - Every dated thing gets a reminder. With a time: a few minutes before (Settings). With no time: at settings.remDay,
     09:00 at first. A deadline: the day before too. One that falls in your sleep hours asks what to do (task.nq).
   - What you didn't finish comes back the next morning with three answers: Finished it, Move to today, Drop it.
   ===================================================================================================== */
S.evs = new Map();
const taskById = id => S.tasks.get(id) || S.evs.get(id);
function ownEvs(d, only) { // your own events on a day, in the same shape as events from your calendars
  const out = [];
  for (const t of only ? [only] : S.evs.values()) {
    if (!V.occursOn(t, d)) continue;
    const o = occ(t, d), all = !o.start, s = all ? 0 : V.toMin(o.start), e = all ? 1440 : Math.min(1440, s + (o.dur || 60)), k = look(t).key;
    out.push({ id: 'e~' + t.id, own: t.id, cal: 'own', c: COLORS[k] ? k : 'peri', cn: 'Dingus', t: t.title, l: '', all, s, e, sm: s, d, at: atMin(d, s), end: atMin(d, e) });
  }
  return out;
}

/* ---------- habits on chosen days ---------- */
const hDays = x => { const L = Array.isArray(x && x.days) ? [...new Set(x.days.map(Number))].filter(n => n >= 1 && n <= 7).sort() : []; return L.length && L.length < 7 ? L : null; };
const hDue = (x, d) => { const L = hDays(x); return !L || L.includes(V.weekday(d)); };
function hPrev(x, d) { do d = V.addDays(d, -1); while (!hDue(x, d)); return d; }
function habitsOn(d) { return habitList().filter(x => hDue(x, d) || (x.doneDates || {})[d]); }
const hDaysText = L => { const s = L.join(''); return s === '12345' ? 'Weekdays' : s === '67' ? 'Weekends' : L.map(n => V.DAY_SHORT[n]).join(', '); };
const hDaysHTML = x => { const L = hDays(x); return L ? `<div class="aldays hdays" role="group" aria-label="Days">${[1, 2, 3, 4, 5, 6, 7].map(n => `<button data-act="hd-day" data-hid="${esc(x.id)}" data-v="${n}" aria-pressed="${L.includes(n)}" aria-label="${V.DAY_LONG[n]}">${V.DAY_SHORT[n].slice(0, RUON ? 2 : 1)}</button>`).join('')}</div>` : ''; };

/* ---------- adding a habit: dates win ---------- */
function habitParse(v) {
  v = v.trim();
  const out = { habit: true, title: cap(v).slice(0, 60), days: null, rem: null, ask: null };
  if (!v || WKRE.test(v)) return out; // "gym 3 times a week"
  // "gym mon wed fri": two or more days in a row means every one of them
  const w = v.split(/\s+/), isD = x => !!x && x.split(/[,/]+/).filter(Boolean).every(p => V.dayWord(p)) && !/^[,/]*$/.test(x), and = x => /^(and|и|&|,)$/i.test(x || '');
  for (let i = 0; i < w.length; i++) {
    if (!isD(w[i])) continue;
    let j = i, n = 0; while (j < w.length && (isD(w[j]) || (n && and(w[j]) && isD(w[j + 1])))) { if (isD(w[j])) n += w[j].split(/[,/]+/).filter(Boolean).length; j++; }
    if (n > 1 && !/^(every|each|кажд)/i.test(w[i - 1] || '')) { w.splice(i, 0, 'every'); v = w.join(' '); }
    break;
  }
  const q = V.parse(v, new Date()), name = cap(q.title || '').slice(0, 60);
  if (!name) return out;
  if (q.repeat && q.repeat.type !== 'monthly') {
    out.title = name; out.days = q.repeat.type === 'weekdays' ? q.repeat.days : q.repeat.type === 'weekly' ? [V.weekday(q.date)] : null;
  } else if (q.repeat || q.dated) { out.ask = q; out.title = name; out.raw = cap(v).slice(0, 60); }
  else if (q.start) out.title = name; // a time on its own is when to remind you
  if (q.start) out.rem = [q.start];
  return out;
}
const askWhen = q => q.deadline ? V.fmtDay(q.deadline) : q.date ? (q.date === todayStr() ? T2('today', 'сегодня') : V.fmtDay(q.date)) : T2(q.week === curWeek() ? 'this week' : 'the week of ' + V.ddmm(q.week), q.week === curWeek() ? 'эту неделю' : 'неделю с ' + V.ddmm(q.week));
const askText = q => q.repeat ? T2('Habits repeat daily or on chosen weekdays. Save this as a monthly task?', 'Привычки повторяются каждый день или по дням недели. Сохранить как ежемесячную задачу?') : T2('Is this just for ' + askWhen(q) + '?', 'Это только на ' + askWhen(q) + '?');
const askBtns = () => `<div class="row2 askb"><button type="button" class="btn pri" data-act="hq-task">Save as task</button><button type="button" class="btn" data-act="hq-habit">Make it a habit</button></div>`;
const habitWhen = q => { const m = (q.title || '').match(WKRE); return m ? '' : (q.days && q.days.length < 7 ? T2('Every ' + hDaysText(q.days), 'По дням: ' + hDaysText(q.days)).replace('Every Weekdays', 'Every weekday').replace('Every Weekends', 'Every weekend') : 'Every day') + (q.rem ? T2(', reminder at ', ', напоминание в ') + q.rem[0] : ''); };
function habitPreview(q) {
  return `<div class="pv-h"><span class="cap" style="${tone(COLORS.sage)}">${CHECK}</span><b>${esc(q.title)}</b></div>` +
    (q.ask ? `<p class="pv-ask" role="status">${esc(askText(q.ask))}</p>` + askBtns() : `<p>${habitWhen(q) ? `<b>${esc(trS(habitWhen(q)))}.</b> ` : ''}<span>Press Add, then tick it off on Home.</span></p>`);
}
// Asks in a sheet of its own (pressing Add with a date typed, or adding from the habits list)
function askHabit(p, back) { S.hask = { p, back: back || null }; openSheet('hask'); }
function addHabitText(v, back) {
  v = (v || '').trim(); if (!v) return false;
  const p = habitParse(v); if (p.ask) { askHabit(p, back); return false; }
  return addHabitNamed(p.title, p);
}
function haskHTML() {
  const p = S.hask && S.hask.p; if (!p) return '';
  const q = p.ask;
  return `<div class="sh-h"><h2 id="shTitle">${esc(askText(q))}</h2>${xBtn}</div><p class="sub">“${esc(p.title)}”${q.start ? ', ' + q.start : ''}. ${T2('A task is ticked off once. A habit comes back.', 'Задача отмечается один раз. Привычка повторяется.')}</p>` +
    `<div class="sh-f"><button class="btn" data-act="hq-habit">Make it a habit</button><span class="sp"></span><button class="btn pri" data-act="hq-task">Save as task</button></div>`;
}
function askDone(asTask) {
  const p = S.hask ? S.hask.p : S.qa, back = S.hask && S.hask.back; if (!p || !p.ask) return;
  const q = p.ask, fromQA = !!(S.qa && S.qa.habit);
  let t = null;
  if (asTask) { if (!store.tasks) return; t = newTask(fromParse(Object.assign({}, q, { title: p.title }))); putTask(t); }
  else addHabitNamed(q.dow || q.repeat ? p.title : p.raw || p.title, { days: q.dow ? [q.dow] : null, rem: q.start && q.dow ? [q.start] : null });
  S.hask = null; S.hAdd = false;
  if (S.sheet === 'hask') closeSheet();
  if (fromQA) clearQA();
  S.addCtx = null; qaSync();
  if (back && !t) openSheet(back);
  if (t && !nqAsk(t)) addedToast(t);
}

/* ---------- when a task or event reminds you ---------- */
const remDay = () => S.settings.remDay === 'off' ? null : /^\d\d:\d\d$/.test(S.settings.remDay || '') ? S.settings.remDay : '09:00';
const remLead = () => S.settings.remindLead ?? 10;
function wakeAfter(at) { const d = V.ymd(new Date(at)), w = sleepTimes().w, x = atMin(d, w); return x > at ? x : atMin(V.addDays(d, 1), w); }
// Inside your sleep hours: ring anyway, or wait until you get up. Never answered? Something that starts while you sleep still rings.
function quietMove(t, at, start) {
  if (!inSleepHours(at)) return { at };
  const wake = wakeAfter(at), q = t.nq || (start && start < wake ? 'ring' : 'wake');
  return { at: q === 'ring' ? at : wake, q };
}
function remAt(t, d) { // { at, start, q } for one day, or null when reminders of that kind are off
  const o = occ(t, d), touched = t.updatedAt || t.createdAt || 0;
  if (o.start) {
    const lead = remLead(); if (lead < 0) return null;
    const start = atMin(d, V.toMin(o.start)); let at = start - lead * 60000;
    if (touched > at && touched < start) at = start; // added in the last few minutes: remind you when it starts
    return Object.assign(quietMove(t, at, start), { start });
  }
  const rd = remDay(); if (!rd) return null;
  let at = atMin(d, t.evening ? Math.max(V.toMin(rd), 1080) : V.toMin(rd));
  if (d === todayStr() && touched > at && touched < atMin(d, 1080)) at = atMin(d, 1080); // added for today after that time: this evening at 18:00
  return quietMove(t, at, 0);
}
function remText(t, d, r) {
  if (r.start) { const hm0 = hhmm(r.start), n = Math.round((r.start - r.at) / 60000);
    return r.at > r.start ? T2('Was at ' + hm0, 'Было в ' + hm0) : r.at === r.start ? 'Starting now · ' + hm0 : r.q === 'wake' || n > 60 ? T2('Today at ' + hm0, 'Сегодня в ' + hm0) : 'In ' + n + ' min · ' + hm0; }
  const dl = !t.repeat && t.deadline;
  return dl === d ? 'Due today' : dl === V.addDays(d, 1) ? T2('For today, due tomorrow', 'На сегодня, срок завтра') : t.evening ? 'This evening' : 'For today';
}
// The line under a task in the add box and the form: when it will remind you, or why it won't
function remLine(t) {
  if (!t.date) return t.week ? T2('No reminder: it has no day yet', 'Без напоминания: день ещё не выбран') : T2('No reminder: it has no date', 'Без напоминания: нет даты');
  const now = Date.now(); let d = t.date;
  if (t.repeat) { d = V.occursOn(t, todayStr()) ? todayStr() : V.nextOccurrence(t, todayStr()) || t.date; const r0 = remAt(Object.assign({ updatedAt: now }, t), d); if (r0 && r0.at <= now) d = V.nextOccurrence(t, d) || d; }
  const r = remAt(Object.assign({}, t, { updatedAt: now }), d);
  if (!r) return T2('No reminder: they’re off in Settings', 'Без напоминания: выключено в настройках');
  if (r.at <= now) return T2('No reminder: that time has passed', 'Без напоминания: это время прошло');
  const day = V.ymd(new Date(r.at)), when = (day === todayStr() ? T2('today', 'сегодня') : day === V.addDays(todayStr(), 1) ? T2('tomorrow', 'завтра') : V.fmtDay(day)) + T2(' at ', ' в ') + hhmm(r.at);
  return T2('Reminder ' + when, 'Напоминание ' + when) + (r.q === 'ring' ? T2(', in your sleep hours', ', во время сна') : '') + (t.deadline && !t.repeat && t.deadline > day ? T2(', and before the deadline', ' и перед сроком') : '');
}
const remFormHTML = f => f.title || f.id ? `<p class="note-s remline">${BELL}<span>${esc(remLine(Object.assign(formTask(), { week: f.when === 'week' ? f.week : null, date: f.when === 'date' ? f.date : null, start: f.when === 'date' && f.timed ? f.start : null, evening: f.evening, deadline: f.deadline, nq: f.nq, createdAt: Date.now() })))}</span></p>` : '';

/* ---------- the list the phone gets ---------- */
const REMDAYS = 21, REMMOST = 300; // how far ahead the phone is told about, and the most it's given at once (Android stops at 500)
function taskRems(now = Date.now()) {
  const out = [], td = todayStr(), loose = {}, far = V.addDays(td, 60);
  const add = (t, d) => {
    const r = remAt(t, d); if (!r || r.at <= now) return;
    const x = { id: 't' + t.id + d, at: r.at, title: t.title, text: remText(t, d, r), kind: 'task' };
    if (t.kind !== 'event') Object.assign(x, { ref: { k: 'task', id: t.id, d }, acts: NOTEACTS });
    if (r.start) { x.timed = true; out.push(x); } else if (t.deadline === d) out.push(x); else (loose[r.at] || (loose[r.at] = [])).push(x);
  };
  for (const t of [...S.tasks.values(), ...S.evs.values()]) {
    if (t.repeat) { for (let i = 0; i < REMDAYS; i++) { const d = V.addDays(td, i); if (V.occursOn(t, d) && (t.kind === 'event' || !isDone(t, d))) add(t, d); } continue; }
    if (t.done) continue;
    if (t.date && t.date >= td && t.date <= far) add(t, t.date);
    const rd = remDay(), dl = t.deadline;
    if (rd && dl && dl >= td && dl <= far) for (const [d, text] of [[V.addDays(dl, -1), 'Due tomorrow'], [dl, 'Due today']]) {
      if (t.date === d && (!t.start || text === 'Due today')) continue; // that day's own reminder already says so
      const at = quietMove(t, atMin(d, V.toMin(rd)), 0).at;
      if (at > now) out.push({ id: 'du' + t.id + d, at, title: t.title, text, kind: 'task', ref: { k: 'task', id: t.id, d }, acts: NOTEACTS });
    }
  }
  for (const at in loose) { // a few come one by one, so each has its Done button; a lot come as one list
    const L = loose[at];
    if (L.length <= 3) { out.push(...L); continue; }
    out.push({ id: 'gd' + V.ymd(new Date(+at)) + hhmm(+at), at: +at, title: T2(L.length + ' things for today', 'На сегодня: ' + L.length), text: L.map(x => x.title).join(', '), kind: 'task' });
  }
  return out.sort((a, b) => a.at - b.at);
}
function remTop(mine, rest) { // your own tasks first, then the soonest of everything else
  const by = (a, b) => a.at - b.at, A = mine.sort(by).slice(0, REMMOST - 60), L = A.concat(rest.sort(by).slice(0, REMMOST - A.length)).sort(by);
  // The list runs out if Dingus isn't opened for weeks: the last thing it says is to open it
  const end = L.length < REMMOST ? atMin(V.addDays(todayStr(), REMDAYS - 1), 18 * 60) : L[L.length - 1].at, on = L.some(x => x.at > end - 7 * 864e5);
  if (on) L.push({ id: 'kp' + V.ymd(new Date(end)), at: end, title: T2('Open Dingus to keep your reminders coming', 'Открой Dingus, чтобы напоминания продолжались'), text: T2('It hasn’t been opened for a while, so this is the last one it has planned.', 'Приложение давно не открывали, это последнее запланированное напоминание.'), kind: 'task' });
  return L.sort(by);
}
function openTaskKeys() { // what's still to do, so a snoozed reminder for something you've since ticked off is dropped
  const td = todayStr(), tm = V.addDays(td, 1), out = [];
  for (const t of S.tasks.values()) if (!t.repeat && !t.done && ((t.date && t.date <= tm) || (t.deadline && t.deadline <= tm))) for (const d of [V.addDays(td, -1), td]) out.push('task|' + t.id + '|' + d);
  return out.slice(-300);
}

/* ---------- a reminder in your sleep hours: ask, once per task ---------- */
function nqNeeds(t) {
  if (!t || t.nq || !t.start || (!t.date && !t.repeat) || remLead() < 0) return false;
  const d = t.repeat ? V.occursOn(t, todayStr()) ? todayStr() : V.nextOccurrence(t, todayStr()) : t.date; if (!d) return false;
  const start = atMin(d, V.toMin(t.start)), at = start - remLead() * 60000;
  return start > Date.now() && inSleepHours(at) && start < wakeAfter(at);
}
function nqAsk(t) { if (!nqNeeds(t)) return false; S.nqt = t.id; openSheet('nqask'); return true; }
function nqHTML() {
  const t = taskById(S.nqt); if (!t) return '';
  const s = SLP();
  return `<div class="sh-h"><h2 id="shTitle">${T2(t.start + ' is in your sleep hours', t.start + ': это время сна')}</h2>${xBtn}</div><p class="sub">“${esc(t.title)}”. ${T2('You’re usually asleep until ' + s.wake + '. What should the reminder do?', 'Обычно ты спишь до ' + s.wake + '. Когда напомнить?')}</p>` +
    `<div class="sh-f"><button class="btn" data-act="nq-set" data-v="wake">${T2('Wait until ' + s.wake, 'Подождать до ' + s.wake)}</button><span class="sp"></span><button class="btn pri" data-act="nq-set" data-v="ring">Ring anyway</button></div>`;
}

/* ---------- what's left from before ---------- */
const leftAt = d => { const td = todayStr(); return d < td || d > V.addDays(td, 1) ? [] : [...S.tasks.values()].filter(t => !t.repeat && !t.done && !t.rw && t.date && t.date < d); };
function triageRems(now) { // the next morning, on the phone: "Did you finish this yesterday?"
  if (S.settings.msum === false) return [];
  const out = [], td = todayStr(), wake = V.toMin(SLP().wake);
  for (const d of [td, V.addDays(td, 1)]) {
    const at = atMin(d, wake + 16); if (at <= now) continue;
    leftAt(d).filter(t => t.date === V.addDays(d, -1)).sort((a, b) => (RANK[a.priority] ?? 1) - (RANK[b.priority] ?? 1)).slice(0, 3)
      .forEach((t, i) => out.push({ id: 'tr' + t.id + d, at: at + i * 1000, title: t.title, text: 'Did you finish this yesterday?', kind: 'task', ref: { k: 'task', id: t.id, d }, acts: [['done', 'Finished it'], ['today', 'Move to today'], ['drop', 'Drop it']] }));
  }
  return out;
}
function triDo(id, v) {
  const t0 = S.tasks.get(id); if (!t0) return;
  const old = clone(t0);
  if (v === 'done') { if (!t0.done) toggleDone(id, null); toast(T2('Finished: ' + t0.title, 'Готово: ' + t0.title), () => putTask(old)); }
  else if (v === 'today') { putTask(Object.assign(clone(t0), { date: todayStr(), week: null })); toast(T2('Moved to today: ' + t0.title, 'Перенесено на сегодня: ' + t0.title), () => putTask(old)); }
  else if (v === 'drop') { removeTask(id); toast(T2('Dropped: ' + t0.title, 'Убрано: ' + t0.title), () => putTask(old)); }
}
function triFromNote(e) { // a button on the morning notification, pressed without opening Dingus
  const t = S.tasks.get(e.ref); if (t && !t.done && !t.repeat) triDo(e.ref, e.a);
}
function triHTML(L) {
  const yd = V.addDays(todayStr(), -1), all = L.every(t => t.date === yd), n = 3;
  return `<div class="hm-r tri"><div><b>${all ? L.length === 1 ? 'Did you finish this yesterday?' : 'Did you finish these yesterday?' : plural(L.length, 'task') + ' left over from before'}</b>` +
    L.slice(0, n).map(t => `<div class="tri-i" data-id="${esc(t.id)}"><span class="tri-t"><span translate="no">${esc(t.title)}</span>${all ? '' : `<small class="num">${esc(t.date ? V.fmtDay(t.date) : whenLabel(null, t.week))}</small>`}</span>` +
      `<span class="tri-b"><button data-act="tri" data-v="done">Finished it</button><button data-act="tri" data-v="today">Move to today</button><button data-act="tri" data-v="drop">Drop it</button></span></div>`).join('') +
    (L.length > 1 ? `<div class="row2"><button class="btn" data-act="hm-movetoday">Move all to today</button><button class="btn" data-act="hm-sort">Choose for each</button></div>` : '') + '</div></div>';
}

/* ---------- one-time review: habits that look like one-off tasks ---------- */
function hfixList() {
  if (!S.habitsLoaded || !S.settingsLoaded) return [];
  const keep = S.settings.hkeep || {}, out = [];
  for (const x of habitList()) {
    if (keep[x.id] || hDays(x) || hWk(x)) continue;
    const made = x.createdAt || (x.order > 1e12 ? x.order : 0) || Date.now(), q = V.parse(x.name, new Date(made)), title = cap(q.title || '').slice(0, 60);
    if (!title || title === x.name || !(q.dated || q.repeat || q.start)) continue;
    const one = q.dated || (q.repeat && q.repeat.type === 'monthly');
    out.push({ x, q, title, to: one ? 'task' : 'habit', days: q.repeat && q.repeat.type === 'weekdays' ? q.repeat.days : q.repeat && q.repeat.type === 'weekly' ? [V.weekday(q.date)] : null });
  }
  return out;
}
function hfixCard() {
  const L = hfixList(); if (!L.length) return '';
  const one = L.filter(o => o.to === 'task').length;
  return `<div class="hc hfix"><div class="hc-h"><h2>${one ? T2(plural(L.length, 'habit') + (L.length === 1 ? ' has' : ' have') + ' a date or time in the name', 'Привычки с датой или временем в названии: ' + L.length) : T2(plural(L.length, 'habit') + (L.length === 1 ? ' has' : ' have') + ' a time in the name', 'Привычки со временем в названии: ' + L.length)}</h2></div>` +
    `<p class="hc-e">${L.length === 1 ? T2('It was probably meant as a task, so it never reminded you. Choose what happens to it.', 'Скорее всего, это задача, поэтому напоминаний не было. Выбери, что с ней сделать.')
      : T2('These were probably meant as tasks, so they never reminded you. Choose what happens to each one.', 'Скорее всего, это задачи, поэтому напоминаний не было. Выбери, что сделать с каждой.')}</p><div class="row2"><button class="btn" data-act="hfix-no">Leave them</button><button class="btn pri" data-act="hfix-open">Review them</button></div></div>`;
}
function hfixHTML() {
  const L = hfixList(), off = S.hfx || (S.hfx = {});
  const n = L.filter(o => !off[o.x.id]).length;
  return `<div class="sh-h"><h2 id="shTitle">Habits to sort out</h2>${xBtn}</div><p class="sub">Switch off any you want to keep exactly as they are. Dingus saves a full copy first, and you can undo it.</p>` +
    L.map(o => { const k = Object.keys(o.x.doneDates || {}).length, w = o.to === 'task' ? whenLabel(o.q.date, o.q.week) + (o.q.start ? ' ' + o.q.start : '') + (o.q.deadline ? ' · ' + dueText(o.q.deadline) : '') : habitWhen({ title: o.title, days: o.days, rem: o.q.start ? [o.q.start] : null });
      return `<label class="tog hfx"><input type="checkbox" data-hfx="${esc(o.x.id)}"${off[o.x.id] ? '' : ' checked'}><span class="tg"></span><span class="tl"><b translate="no">${esc(o.x.name)}</b><small>${o.to === 'task' ? T2('Becomes a task: ', 'Станет задачей: ') : T2('Stays a habit: ', 'Останется привычкой: ')}<span translate="no">${esc(o.title)}</span>${o.to === 'task' ? ', ' : '. '}${esc(trS(w))}${k ? T2(' · ticked ' + (k === 1 ? 'once' : k + ' times'), ' · отмечено: ' + k) : ''}</small></span></label>`; }).join('') +
    `<div class="sh-f"><button class="btn" data-act="close">Later</button><span class="sp"></span><button class="btn pri" data-act="hfix-go"${n ? '' : ' disabled'}>${T2('Change ' + n, 'Изменить: ' + n)}</button></div>`;
}
async function hfixGo() {
  const off = S.hfx || {}, all = hfixList(), L = all.filter(o => !off[o.x.id]); if (!L.length) return;
  if (!await copyKeep('before')) { toast('Couldn’t save a copy first, so nothing was changed'); return; }
  const habits = L.map(o => clone(o.x)), made = [], keep = {};
  for (const o of all) keep[o.x.id] = 1;
  for (const o of L) {
    if (o.to === 'habit') { putHabit(Object.assign(clone(o.x), { name: o.title, days: o.days, rem: hRem(o.x).length ? hRem(o.x) : o.q.start ? [o.q.start] : null })); continue; }
    const t = newTask(fromParse(Object.assign({}, o.q, { title: o.title }))), ticks = Object.keys(o.x.doneDates || {}).sort();
    if (ticks.length && !t.repeat) { t.done = true; t.doneAt = atMin(ticks[ticks.length - 1], 720); }
    Object.assign(t, { color: o.x.color || null, icon: o.x.icon || null, createdAt: o.x.createdAt || Date.now() });
    putTask(t); made.push(t.id); removeHabit(o.x.id);
  }
  const was = S.settings.hkeep || {}; S.settings.hkeep = Object.assign({}, was, keep); saveSettings();
  S.hfx = null; closeSheet();
  toast(T2(plural(L.length, 'habit') + ' sorted out', 'Изменено привычек: ' + L.length), () => { made.forEach(removeTask); habits.forEach(x => putHabit(x)); S.settings.hkeep = was; saveSettings(); });
}

/* ---------- reminder check: what would stop a reminder on this phone, and a button for each ---------- */
function remIssues() {
  const P = S.perm; if (!NATIVE || !P) return [];
  const out = [], al = areaOn('sleep') && alarmList().some(a => a.on);
  if (P.notifications !== 'granted') out.push(['notif', 'Allow notifications', al ? 'Without this, reminders never show, and alarms ring with nothing on screen to stop them' : 'Without this, reminders never show']);
  else if (P.reminders === false) out.push(['chan', 'Switch on “Task reminders”', 'They’re switched off for Dingus in your phone’s settings']);
  if (P.exact === false) out.push(['exact', 'Allow alarms and reminders', 'So they come at the exact minute, not late']);
  if (al && P.fullScreen === false) out.push(['fullscreen', 'Allow full-screen alarms', 'So the alarm screen shows over the lock screen']);
  if (P.battery === false) out.push(['battery', 'Let Dingus run in the background', 'Samsung can put apps to sleep. Choose “Unrestricted”.']);
  return out;
}
const remRow = ([k, b, s]) => `<button class="mrow" data-act="perm-fix" data-v="${k}" style="${tone(COLORS.butter)}"><span class="cap">${BELL}</span><span class="rt"><b>${b}</b><small>${s}</small></span><span class="fixb">Fix it</span></button>`;
function remCheckHTML() {
  let L = remIssues(); const hid = +lsGet('vasek.batHide') || 0;
  if (L.length === 1 && L[0][0] === 'battery' && Date.now() - hid < 30 * 864e5) L = [];
  if (!L.length) return '';
  const bad = L[0][0] === 'notif' || L[0][0] === 'chan';
  return `<div class="hc permc" role="status"><div class="hc-h"><h2>${bad ? 'Your phone is blocking reminders' : 'Your phone could make reminders late'}</h2>${L.length === 1 && L[0][0] === 'battery' ? '<button class="lnk" data-act="rem-later">Not now</button>' : ''}</div>${L.map(remRow).join('')}</div>`;
}
const lsGet = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
function remSetHTML() {
  const cur = S.settings.remDay === 'off' ? 'off' : remDay(), T = ['07:00', '07:30', '08:00', '08:30', '09:00', '09:30', '10:00', '11:00', '12:00', '14:00', '16:00', '18:00', '20:00'];
  if (cur !== 'off' && !T.includes(cur)) T.push(cur);
  let h = `<div class="fld"><label for="s-remday">Reminder for things with no time</label><select class="sel" id="s-remday"><option value="off"${cur === 'off' ? ' selected' : ''}>Off</option>${T.sort().map(t => `<option value="${t}"${t === cur ? ' selected' : ''}>${T2('At ', 'В ')}${t}</option>`).join('')}</select>` +
    '<p class="note-s">Tasks with a date but no time remind you then. Deadlines remind you the day before too.</p></div>';
  if (!NATIVE || !S.perm) return h;
  const bad = remIssues(), P = S.perm, ok = (k, on, l) => `<li class="${on ? 'ok' : 'no'}">${on ? CHECK : I.x}<span>${l}</span></li>`;
  return h + `<div class="fld"><span class="lb">Reminder check</span><ul class="remck">${ok('notif', P.notifications === 'granted', 'Notifications allowed')}${P.reminders === undefined ? '' : ok('chan', P.reminders !== false, 'Task reminders switched on')}${ok('exact', P.exact !== false, 'Exact times allowed')}${ok('battery', P.battery !== false, 'Runs in the background')}</ul>` +
    bad.map(remRow).join('') + `<button class="btn" data-act="rem-test">Send a test reminder</button><p class="note-s" id="rem-tn">${S.remTest && Date.now() - S.remTest.at < 6e4 ? 'If nothing came, check that Do Not Disturb is off and the volume is up.' : 'It comes in about 10 seconds. Lock your phone to see it properly.'}</p></div>`;
}

/* ---------- clicks ---------- */
function remAct(act, b) {
  const v = b && b.dataset ? b.dataset.v : undefined;
  switch (act) {
    case 'hq-task': askDone(true); break;
    case 'hq-habit': askDone(false); break;
    case 'hd-day': { const x = S.habits.get(b.dataset.hid), L = hDays(x) || [], d = +v; if (!x) break;
      if (L.includes(d) && L.length === 1) { toast('Pick at least one day'); break; } // a habit always has a day
      const n = L.includes(d) ? L.filter(k => k !== d) : L.concat(d).sort(); putHabit(Object.assign(clone(x), { days: n })); renderSheet(); break; }
    case 'nq-set': { const t = taskById(S.nqt); closeSheet(); if (t) { const t1 = Object.assign(clone(t), { nq: v }); putTask(t1); toast(remLine(t1)); } S.nqt = null; break; }
    case 'tri': triDo(b.closest('[data-id]').dataset.id, v); break;
    case 'hfix-open': S.hfx = {}; openSheet('hfix'); break;
    case 'hfix-go': hfixGo(); break;
    case 'hfix-no': { const was = S.settings.hkeep || {}, k = Object.assign({}, was); hfixList().forEach(o => { k[o.x.id] = 1; }); S.settings.hkeep = k; saveSettings(); render(); toast('Left as they are', () => { S.settings.hkeep = was; saveSettings(); render(); }); break; }
    case 'rem-later': try { localStorage.setItem('vasek.batHide', String(Date.now())); } catch (_) {} render(); break;
    case 'rem-test': { const at = Date.now() + 10000; S.remTest = { id: 'test' + at, at, title: T2('It works', 'Всё работает'), text: T2('This is what a Dingus reminder looks like.', 'Так выглядит напоминание Dingus.'), kind: 'task' }; RMS = ''; remindSync(); toast('Test reminder on its way. Lock your phone to see it.'); setTimeout(() => { if (S.sheet === 'settings') renderSheet(); }, 14000); break; }
    default: return copyAct(act, v);
  }
  return true;
}
function remChange(e) {
  const t = e.target;
  if (t.id === 's-remday') { S.settings.remDay = t.value; saveSettings(); remindSync(); return true; }
  if (t.dataset && t.dataset.hfx) { S.hfx = S.hfx || {}; if (t.checked) delete S.hfx[t.dataset.hfx]; else S.hfx[t.dataset.hfx] = 1; renderSheet(); return true; }
  return false;
}
const remSheet = k => k === 'hask' ? haskHTML() : k === 'nqask' ? nqHTML() : k === 'hfix' ? hfixHTML() : undefined;
