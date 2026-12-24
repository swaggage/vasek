/* =====================================================================================================
   THE EVENING CHECK: one card that looks at tomorrow, with up to three suggestions
     1. an alarm early enough for tomorrow's first thing (getting ready + travel worked back from its start)
     2. when to leave, from a travel time you set once for a place (or for a whole calendar, such as the uni timetable)
     3. an earlier lights out for a few nights, when the last 7 nights left you short of sleep
   Nothing changes until you tap yes, and a no is remembered. It shows on Home with "Close the day" and on the Sleep page from 18:00.
   Data: settings.trips { prep, m: { 'p:place' | 'c:calendar' | 't:title': minutes } }, sleep.pay { d, n, m } (first evening, how many
   nights, minutes earlier), me.days[day].ev { al, pay: -1 } for a no, me.days[day].lv { n, s, t } for a reminder to leave.
   ===================================================================================================== */
const evTonight = () => nowMin() < 240 ? V.addDays(todayStr(), -1) : todayStr(); // after midnight it's still last evening
const TRIPS = () => { const x = S.settings.trips || {}; return { prep: +x.prep >= 0 && x.prep != null ? +x.prep : 45, m: isObj(x.m) ? x.m : {} }; };
const tripName = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 80);
const ONLINE = /\b(online|zoom|teams|webinar|remote)\b|https?:|онлайн|дистанц/i;
const tripKey = f => f.l ? 'p:' + tripName(f.l) : 't:' + tripName(f.n);
function tripFor(f) { // minutes, 0 when there's nowhere to go, null when Dingus doesn't know yet
  if (ONLINE.test(f.l + ' ' + f.n)) return 0;
  const M = TRIPS().m, v = M[tripKey(f)] ?? (f.cal ? M['c:' + f.cal] : null) ?? null;
  return v == null && f.task ? 0 : v; // a task has no place, so it's never asked about
}
function evFirst(d) { // the first thing at a set time on that day
  const from = d === todayStr() ? nowMin() : 180, L = [];
  for (const e of extOn(d)) if (!e.all && e.s > from) L.push({ s: e.s, n: e.t, l: e.l || '', cal: e.own ? '' : e.cal, cn: e.cn });
  for (const o of itemsOn(d)) if (o.start && !o.done && V.toMin(o.start) > from) L.push({ s: V.toMin(o.start), n: o.t.title, l: '', cal: '', task: true });
  return L.sort((a, b) => a.s - b.s || (a.task ? 1 : 0) - (b.task ? 1 : 0))[0] || null;
}
function evAlarm(d) { // the first alarm that rings that morning
  return alarmList().filter(a => a.on && a.skip !== d && ((a.days || []).length ? a.days.includes(V.weekday(d)) : nextRing(a) && V.ymd(new Date(nextRing(a))) === d) && V.toMin(a.t) >= 180)[0] || null;
}
function evPlan() {
  const d = V.addDays(evTonight(), 1), f = evFirst(d); if (!f) return { d };
  const prep = TRIPS().prep, trip = tripFor(f), leave = f.s - (trip || 0), up = Math.floor((leave - prep) / 5) * 5, al = evAlarm(d), at = al ? V.toMin(al.t) : null, w = V.toMin(SLP().wake);
  let set = null; // the alarm it would set
  if (up >= 180 && !(d === todayStr() && up <= nowMin())) { if (al) { if (at > up + 4) set = up; } else if (f.s <= 14 * 60) set = Math.min(up, w); }
  return { d, f, prep, trip, leave, up, al, at, set };
}

/* ---------- paying back sleep: a few minutes earlier for a few nights ---------- */
function payNow() { // { m, i, n } tonight, or null
  const P = S.sleep && S.sleep.pay; if (!P || !P.d || !P.m) return null;
  const i = dayDiff(P.d, nowMin() < 720 ? V.addDays(todayStr(), -1) : todayStr()); return i >= 0 && i < P.n ? { m: P.m, i: i + 1, n: P.n } : null;
}
function payOffer() {
  if (payNow() || !areaOn('sleep')) return null;
  const e = evTonight(); for (let i = 0; i < 7; i++) if ((meDay(V.addDays(e, -i)).ev || {}).pay) return null; // a no lasts a week
  const mo = sleepMore(sleepStats(14)); if (!mo || mo.debt == null || mo.debt < 60) return null;
  const m = mo.debt <= 140 ? 20 : 30, n = Math.max(3, Math.min(10, Math.ceil(mo.debt / m))); return { debt: Math.round(mo.debt / 5) * 5, m, n, back: m * n, nights: mo.n7 };
}

/* ---------- the night the clocks change ---------- */
function clockShift() { const d = evTonight(), z = ms => new Date(ms).getTimezoneOffset(); return z(atMin(V.addDays(d, 1), 720)) - z(atMin(d, 1080)); } // -60 when they go forward tonight (a night an hour shorter), 60 when they go back
const clockNote = need => { const m = clockShift(); return !m ? '' : ' ' + (m < 0 ? T2(`The clocks go forward tonight, so that’s only ${hm(need + m)}. Go to bed an hour earlier if you can.`, `Сегодня ночью часы переводят вперёд, поэтому выйдет только ${hm(need + m)}. По возможности ложись на час раньше.`) : T2(`The clocks go back tonight, so that’s ${hm(need + m)}.`, `Сегодня ночью часы переводят назад, поэтому выйдет ${hm(need + m)}.`)); };

/* ---------- the card ---------- */
const PAW = '<svg viewBox="0 0 16 16" aria-hidden="true"><ellipse cx="8" cy="10.800" rx="3.400" ry="2.800"/><circle cx="3.600" cy="7.200" r="1.500"/><circle cx="6.300" cy="4.300" r="1.600"/><circle cx="9.700" cy="4.300" r="1.600"/><circle cx="12.400" cy="7.200" r="1.500"/></svg>';
function evStrip(P) { // the morning as a path: alarm, getting ready, the walk in paw prints, the start
  const { f, trip, leave, at } = P, go = trip > 0, a = at != null && at < leave ? at : null, seg = [];
  if (a != null) seg.push(['al', V.fromMin(a), T2('alarm', 'будильник'), leave - a]);
  if (go) seg.push(['go', V.fromMin(leave), T2('leave', 'выход'), trip]);
  return `<div class="evp" aria-hidden="true">${seg.map(([k, t, l, m]) => `<div class="evs ${k}" style="flex-grow:${Math.max(20, Math.min(120, m))}"><b class="num">${t}</b><i>${k === 'go' ? PAW.repeat(Math.max(2, Math.min(6, Math.round(m / 8)))) : ''}</i><small>${l}</small></div>`).join('')}<div class="evs st"><b class="num">${V.fromMin(f.s)}</b><i></i><small>${T2('start', 'начало')}</small></div></div>`;
}
function evRows() {
  const P = evPlan(), { d, f } = P, no = (meDay(evTonight()).ev) || {}, out = [], btn = (act, l, v) => `<button class="btn" data-act="${act}"${v ? ` data-v="${v}"` : ''}>${l}</button>`;
  if (f && P.set != null && !no.al) {
    const t = V.fromMin(P.set), lo = V.fromMin((P.set - SLP().need + clockShift() + 1440) % 1440), pre = Math.min(P.prep, P.leave - P.set);
    out.push(hrow(hico('alarm'), P.al ? T2(`Alarm at ${t} instead of ${P.al.t}`, `Будильник на ${t} вместо ${P.al.t}`) : T2(`No alarm yet. Set one for ${t}?`, `Будильника пока нет. Поставить на ${t}?`),
      (P.trip ? T2(`${hm(pre)} to get ready and ${hm(P.trip)} to get there. `, `${hm(pre)} на сборы и ${hm(P.trip)} на дорогу. `) : T2(`${hm(P.leave - P.set)} before it starts. `, `${hm(P.leave - P.set)} до начала. `)) + T2(`Lights out by ${lo} still gives you ${hm(SLP().need)}.`, `Отбой до ${lo}, и выйдет ${hm(SLP().need)} сна.`),
      `<div class="row2">${btn('ev-al', T2('Set ', 'Поставить ') + t)}${btn('ev-no', T2('Leave it', 'Не менять'), 'al')}</div>`));
  }
  if (f && P.trip == null) out.push(hrow(lico('bus'), T2('How long does it take to get there?', 'Сколько туда добираться?'), T2('Set it once and Dingus works out when to leave.', 'Укажи один раз, и Dingus посчитает, когда выходить.'), `<div class="row2">${btn('ev-trip', T2('Set travel time', 'Указать время в пути'))}</div>`));
  else if (f && P.trip > 0) {
    const on = lvOn(d, f), t = V.fromMin(P.leave);
    out.push(hrow(on ? CHECK : lico('bus'), T2('Leave by ', 'Выйти до ') + t, on ? T2(`Your phone reminds you 10 minutes before, at ${V.fromMin(P.leave - 10)}.`, `Телефон напомнит за 10 минут, в ${V.fromMin(P.leave - 10)}.`) : T2(`${hm(P.trip)} on the way.`, `${hm(P.trip)} в пути.`) + tpHint(f),
      `<div class="row2">${on ? btn('ev-lvoff', T2('Don’t remind me', 'Не напоминать')) : btn('ev-lv', T2('Remind me to leave', 'Напомнить о выходе'))}${btn('ev-trip', T2('Travel time', 'Время в пути'))}</div>`));
  }
  const pn = payNow(), po = pn ? null : payOffer();
  if (pn) out.push(hrow(I.moon, T2(`Night ${pn.i} of ${pn.n}: lights out ${V.fromMin(sleepTimes().lo)}`, `Ночь ${pn.i} из ${pn.n}: отбой в ${V.fromMin(sleepTimes().lo)}`), T2(`${pn.m} minutes earlier than usual, to catch up on sleep.`, `На ${pn.m} минут раньше обычного, чтобы отоспаться.`), `<button class="lnk hlnk" data-act="ev-paystop">${T2('Back to my usual time', 'Вернуть обычное время')}</button>`));
  else if (po) out.push(hrow(I.moon, T2(`${po.m} minutes earlier for ${po.n} nights`, `На ${po.m} минут раньше, ${po.n} ${ruN(po.n, 'ночь', 'ночи', 'ночей')} подряд`),
    T2(`You’re ${hm(po.debt)} short over the last ${plural(po.nights, 'night')}. ${po.back >= po.debt ? 'This pays it back' : 'This pays back ' + hm(po.back)} without a lie-in. Tonight that’s lights out at ${V.fromMin((sleepTimes().lo - po.m + 1440) % 1440)}.`,
      `За последние ${po.nights} ${ruN(po.nights, 'ночь', 'ночи', 'ночей')} не хватило ${hm(po.debt)} сна. ${po.back >= po.debt ? 'Так получится всё вернуть' : 'Так получится вернуть ' + hm(po.back)}, и не нужно спать до обеда. Сегодня отбой в ${V.fromMin((sleepTimes().lo - po.m + 1440) % 1440)}.`),
    `<div class="row2">${btn('ev-pay', T2('Do that', 'Давай так'))}${btn('ev-no', T2('No, thanks', 'Не надо'), 'pay')}</div>`));
  return { P, rows: out };
}
function evHours() { const n = nowMin(); return n >= 18 * 60 || n < 240; }
function eveningCard(cls = 'hc') {
  if (!areaOn('sleep') || !S.sleepLoaded || !evHours()) return '';
  const { P, rows } = evRows(), f = P.f; if (!f && !rows.length) return '';
  return `<section class="${cls} evc" style="${tone(COLORS.lav)}"><h2>${P.d === todayStr() ? T2('This morning', 'Сегодня утром') : T2('Tomorrow morning', 'Завтра утром')}</h2>` +
    (f ? `<p class="evc-f"><b translate="no">${esc(f.n)}</b>${f.l ? `<span translate="no">${esc(f.l)}</span>` : ''}</p>${evStrip(P)}` : `<p class="evc-f"><span>${T2('Nothing at a set time.', 'Ничего по времени.')}</span></p>`) +
    (rows.length ? `<div class="hm-l">${rows.join('')}</div>` : `<p class="note-s">${P.al ? T2('Your alarm leaves plenty of time.', 'По будильнику времени хватает.') : T2('Nothing to change.', 'Менять ничего не нужно.')}</p>`) + '</section>';
}

/* ---------- a reminder to leave, sent by the phone ---------- */
const lvOn = (d, f) => { const L = meDay(d).lv; return !!(L && L.n === f.n && L.s === f.s); };
function leaveRems(now) { // only while the thing is still there at the same time
  const out = [];
  for (const d of [todayStr(), V.addDays(todayStr(), 1)]) {
    const L = meDay(d).lv; if (!L || !L.n) continue;
    if (!extOn(d).some(e => e.t === L.n && e.s === L.s) && !itemsOn(d).some(o => !o.done && o.t.title === L.n && o.start && V.toMin(o.start) === L.s)) continue;
    const at = atMin(d, L.t - 10); if (at > now) out.push({ id: 'lv' + d, at, title: T2('Leave in 10 minutes', 'Выходить через 10 минут'), text: T2(`By ${V.fromMin(L.t)}, for ${L.n} at ${V.fromMin(L.s)}`, `До ${V.fromMin(L.t)}, ${L.n} в ${V.fromMin(L.s)}`), kind: 'task', timed: true });
  }
  return out;
}

/* ---------- travel time ---------- */
function openTrip() {
  const { f, trip, d } = evPlan(); if (!f) return;
  const M = TRIPS().m; S.trip = { f, d, was: trip, t: trip || 20, prep: TRIPS().prep, all: f.cal ? M[tripKey(f)] == null : false }; openSheet('trip');
}
function tripHTML() {
  const T = S.trip; if (!T) return ''; const { f } = T;
  const pick = (k, v, L) => `<div class="tsteps"><button class="ib" data-act="trip-step" data-k="${k}" data-v="-5" aria-label="${T2('5 minutes less', 'На 5 минут меньше')}"${v <= 0 ? ' disabled' : ''}>−</button><b class="num" aria-live="polite">${hm(v)}</b><button class="ib" data-act="trip-step" data-k="${k}" data-v="5" aria-label="${T2('5 minutes more', 'На 5 минут больше')}">+</button></div>` +
    `<div class="tpick">${L.map(m => `<button class="pill" data-act="trip-set" data-k="${k}" data-v="${m}" aria-pressed="${m === v}">${hm(m)}</button>`).join('')}</div>`;
  return `<div class="sh-h"><h2 id="shTitle">${T2('Travel time', 'Время в пути')}</h2>${xBtn}</div><p class="sub"><span translate="no">${esc(f.l || f.n)}</span></p>` +
    `<div class="fld"><span class="lb">${T2('Getting there, door to door', 'Дорога от двери до двери')}</span>${pick('t', T.t, [10, 20, 30, 45, 60])}</div>` +
    `<div class="fld"><span class="lb">${T2('Getting ready, from the alarm', 'Сборы после будильника')}</span>${pick('prep', T.prep, [20, 30, 45, 60, 90])}</div>` +
    (f.cal ? `<label class="tog"><input type="checkbox" id="trip-all"${T.all ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>${T2('Use it for the whole calendar', 'Для всего календаря')}</b><small><span translate="no">${esc(f.cn)}</span></small></span></label>` : '') + tpLinkRow(f) +
    `<p class="tsum">${T2(`Up at ${V.fromMin(Math.max(0, f.s - T.t - T.prep))}, leave by ${V.fromMin(Math.max(0, f.s - T.t))}, start at ${V.fromMin(f.s)}.`, `Подъём в ${V.fromMin(Math.max(0, f.s - T.t - T.prep))}, выход до ${V.fromMin(Math.max(0, f.s - T.t))}, начало в ${V.fromMin(f.s)}.`)}</p>` +
    `<div class="sh-f"><button class="btn" data-act="close">${T2('Cancel', 'Отмена')}</button><span class="sp"></span><button class="btn pri" data-act="trip-save">${T2('Save', 'Сохранить')}</button></div>`;
}
const eveningSheet = k => k === 'trip' ? tripHTML() : undefined;
function eveningAct(act, b) {
  const v = b.dataset.v, e = evTonight(), P = /^ev-/.test(act) ? evPlan() : null, redo = () => { XPC = null; remindSync(); render(); };
  switch (act) {
    case 'ev-no': saveMe({ days: { [e]: { ev: { [v]: -1 } } } }); render(); toast(T2('Nothing changes', 'Всё остаётся как есть'), () => { saveMe({ days: { [e]: { ev: { [v]: null } } } }); render(); }); break;
    case 'ev-al': {
      if (P.set == null) { render(); break; }
      const t = V.fromMin(P.set), a = P.al; let undo;
      if (a && !(a.days || []).length) { const old = clone(S.sleep.alarms[a.id]); saveAlarm(Object.assign({}, a, { t }), true); undo = () => saveSleep({ alarms: { [a.id]: old } }); }
      else { // a repeating alarm keeps its time: this one ring is skipped and a one-off takes its place
        if (a) saveSleep({ alarms: { [a.id]: { skip: P.d } } });
        const id = saveAlarm(Object.assign({}, a ? clone(a) : clone(blankAlarm()), { id: null, t, days: [], skip: null, on: true, at: Date.now(), label: a ? a.label || '' : '' }), true);
        undo = () => saveSleep({ alarms: Object.assign({ [id]: null }, a ? { [a.id]: { skip: a.skip || null } } : {}) });
      }
      render(); toast(a ? T2(`Alarm at ${t} tomorrow. ${a.t} is back after that.`, `Завтра будильник в ${t}, потом снова ${a.t}.`) : T2('Alarm set for ' + t, 'Будильник на ' + t), () => { undo(); render(); }); break;
    }
    case 'ev-lv': saveMe({ days: { [P.d]: { lv: { n: P.f.n, s: P.f.s, t: P.leave } } } }); redo(); toast(T2('Your phone will remind you at ', 'Телефон напомнит в ') + V.fromMin(P.leave - 10), () => { saveMe({ days: { [P.d]: { lv: null } } }); redo(); }); break;
    case 'ev-lvoff': saveMe({ days: { [P.d]: { lv: null } } }); redo(); break;
    case 'ev-pay': { const o = payOffer(); if (!o) { render(); break; } saveSleep({ pay: { d: e, n: o.n, m: o.m } }); redo(); toast(T2('Tonight: lights out at ', 'Сегодня отбой в ') + V.fromMin(sleepTimes().lo), () => { saveSleep({ pay: null }); redo(); }); break; }
    case 'ev-paystop': { const old = clone(S.sleep.pay); saveSleep({ pay: null }); saveMe({ days: { [e]: { ev: { pay: -1 } } } }); redo(); toast(T2('Back to lights out at ', 'Снова отбой в ') + V.fromMin(sleepTimes().lo), () => { saveSleep({ pay: old }); saveMe({ days: { [e]: { ev: { pay: null } } } }); redo(); }); break; }
    case 'ev-trip': openTrip(); break;
    case 'trip-step': S.trip[b.dataset.k] = Math.max(0, Math.min(240, S.trip[b.dataset.k] + +v)); renderSheet(); break;
    case 'trip-set': S.trip[b.dataset.k] = +v; renderSheet(); break;
    case 'trip-save': {
      const T = S.trip, M = Object.assign({}, TRIPS().m), k = tripKey(T.f), old = S.settings.trips || null;
      if (T.all) { delete M[k]; M['c:' + T.f.cal] = T.t; } else M[k] = T.t;
      S.settings.trips = { prep: T.prep, m: M }; saveSettings();
      if (lvOn(T.d, T.f)) saveMe({ days: { [T.d]: { lv: { t: T.f.s - T.t } } } });
      S.trip = null; closeSheet(); redo(); toast(T2('Travel time saved', 'Время в пути сохранено'), () => { S.settings.trips = old; saveSettings(); redo(); }); break;
    }
    default: return false;
  }
  return true;
}
function eveningChange(t) { if (t.id === 'trip-all' && S.trip) { S.trip.all = t.checked; return true; } return false; }
