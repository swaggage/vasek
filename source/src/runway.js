/* =====================================================================================================
   THE RUNWAY: study time for an exam or a deadline, spread over the days before it, and the lion's trail that shows it
   A countdown with hours on it gets study sessions: ordinary tasks at a set time, so they show in the calendar, remind you, open
   in Focus and can be dragged or ticked like anything else. They carry `rw`, the countdown's id.
   Where they go: evenly over the days, never on the day itself, in the time free of your calendar and tasks (10 minutes' air on
   each side), between an hour after getting up and an hour before lights out. Within a day the energy curve picks, so the morning
   peak goes first. A day never gets more study than the limit you set.
   Hours you missed aren't lost and aren't moved behind your back: the card offers to spread them over the days left, and says
   so as soon as they no longer fit.
   Data: me.cd[id] { n, d, t, h: minutes needed, len, max: minutes a day, from: the day you started }. The done and planned hours
   are always counted from the tasks.
   ===================================================================================================== */
const RW = { len: 50, max: 240, air: 10, most: 160 };
const rwList = () => cdList().filter(c => c.h > 0);
const rwTasks = id => [...S.tasks.values()].filter(t => t.rw === id && t.date);
const rwEnd = t => V.toMin(t.start || '00:00') + (t.duration || RW.len);
function rwClash(t) { // something in your calendar has landed on it since
  if (!t.start) return false; const a = V.toMin(t.start), b = rwEnd(t); return extOn(t.date).some(e => !e.all && e.s < b && e.e > a);
}
function rwState(c) {
  const td = todayStr(), T = rwTasks(c.id), done = T.filter(t => t.done), open = T.filter(t => !t.done), past = open.filter(t => t.date < td), next = open.filter(t => t.date >= td).sort((a, b) => a.date.localeCompare(b.date) || (a.start || '').localeCompare(b.start || ''));
  const clash = next.filter(rwClash), sum = L => L.reduce((a, t) => a + (t.duration || RW.len), 0), good = next.filter(t => !clash.includes(t));
  return { T, done: sum(done), past, pastM: sum(past), next, clash, good, left: Math.max(0, c.h - sum(done) - sum(good)) }; // left: still to find a place for
}

/* ---------- finding the time ---------- */
function rwFree(d, skip) { // free stretches on a day
  const w = V.toMin(SLP().wake), t = sleepTimes(); let b = t.lo - 60; if (b < w) b += 1440; b = Math.min(b, 1410);
  let a = w + 60; if (d === todayStr()) a = Math.max(a, nowMin() + 15); const busy = [];
  for (const o of itemsOn(d)) if (o.start && !o.done && !skip.has(o.t.id)) busy.push([V.toMin(o.start), V.toMin(o.start) + (o.dur || 30)]);
  for (const e of extOn(d)) if (!e.all) busy.push([e.s, e.e]);
  const out = []; for (const [s, e] of busy.map(([s, e]) => [s - RW.air, e + RW.air]).sort((x, y) => x[0] - y[0])) { if (s > a) out.push([a, Math.min(s, b)]); a = Math.max(a, e); } if (a < b) out.push([a, b]);
  return out.filter(([x, y]) => y > x);
}
function rwPlace(mins, c, skip = new Set()) { // { L: [{ date, start, duration }], over: minutes with no place }
  const td = todayStr(), len = c.len || RW.len, max = Math.max(c.max || RW.max, len), W = V.toMin(SLP().wake); let lo = sleepTimes().lo; if (lo <= W + 240) lo += 1440;
  const E = { W, LO: lo, f: 1 }, pk = m => m >= W + 150 && m <= W + 330, D = [], L = [];
  for (let d = td; d < c.d && D.length < 200; d = V.addDays(d, 1)) D.push({ d, free: rwFree(d, skip), used: [...S.tasks.values()].filter(t => t.rw && t.date === d && !skip.has(t.id)).reduce((a, t) => a + (t.duration || RW.len), 0) });
  const best = (x, n) => { let s = null, v = -1; if (x.used + n > max) return null; for (const [a, b] of x.free) for (let m = Math.ceil(a / 10) * 10; m + n <= b; m += 10) { const q = energyAt(E, m + n / 2) + (pk(m) && pk(m + n) ? .25 : 0) - m / 1e5; if (q > v) { v = q; s = m; } } return s; };
  const take = (x, s, n) => { x.used += n; x.free = x.free.flatMap(([a, b]) => s >= a && s < b ? [[a, s - RW.air], [s + n + RW.air, b]] : [[a, b]]).filter(([a, b]) => b > a); L.push({ date: x.d, start: V.fromMin(s), duration: n }); };
  let left = mins;
  while (left > 0 && L.length < RW.most) { // round by round: one session on every day with room, or evenly spaced when there are fewer sessions than days
    const n = left < 15 ? 15 : Math.min(len, left), low = Math.min(...D.map(x => x.used)), all = D.filter(x => best(x, n) != null); if (!all.length) break;
    const U = all.filter(x => x.used < low + len), P = U.length ? U : all, k = Math.min(P.length, Math.ceil(left / len));
    for (let i = 0; i < k && left > 0; i++) { const x = P[Math.floor((i + .5) * P.length / k)], m = left < 15 ? 15 : Math.min(len, left), s = best(x, m); if (s != null) { take(x, s, m); left -= m; } }
  }
  return { L: L.sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start)), over: Math.max(0, left) };
}
function rwSpread(id, c, all) { // moves what's missing (or everything still to come); returns an undo and what happened
  const s = rwState(Object.assign({ id }, c)), gone = all ? s.past.concat(s.next) : s.past.concat(s.clash), skip = new Set(gone.map(t => t.id)), old = gone.map(clone), made = [];
  let over = 0; const want = c.h > 0 ? all ? Math.max(0, c.h - s.done) : s.left : 0;
  if (want > 0) { const P = rwPlace(want, c, skip); over = P.over; for (const x of P.L) made.push(newTask(Object.assign({ title: T2('Study: ', 'Подготовка: ') + c.n, icon: 'study', color: 'peri', priority: 'medium', week: null, repeat: null, rw: id }, x))); }
  gone.forEach(t => removeTask(t.id)); made.forEach(putTask);
  return { n: made.length, over, undo: () => { made.forEach(t => removeTask(t.id)); old.forEach(putTask); } };
}

/* ---------- the lion's trail ---------- */
const RWLION = '<g class="tr-lion"><path d="M-11 -9q-9 1-8-8" fill="none" stroke="#E39A3F" stroke-width="2.400" stroke-linecap="round"/><circle cx="-19" cy="-18" r="2.600" fill="#B4602A"/><rect x="-12" y="-15" width="20" height="10" rx="5" fill="#F6B252"/><path d="M-9 -7V0M-4.500 -7V0M2 -7V0M6 -7V0" stroke="#E39A3F" stroke-width="3" stroke-linecap="round"/><circle cx="9" cy="-17" r="8.500" fill="#B4602A"/><circle cx="4" cy="-23.500" r="2.600" fill="#E39A3F"/><circle cx="13" cy="-24" r="2.600" fill="#E39A3F"/><circle cx="10" cy="-16.500" r="5.800" fill="#F6B252"/><circle cx="9.500" cy="-18" r="1" fill="#3A1E16"/><circle cx="13" cy="-18" r="1" fill="#3A1E16"/><path d="M10.500 -15.500h2.600l-1.300 1.500z" fill="#8A3B2E"/></g>';
function trailSVG(from, c, T, tap) { // hills = study planned that day; green = done; the lion stands on today
  const td = todayStr(), n = Math.max(2, dayDiff(from, c.d) + 1), W = 340, H = 104, x0 = 14, w = (W - 34) / (n - 1), X = i => x0 + i * w, base = 84, D = Array.from({ length: n }, (_, i) => ({ d: V.addDays(from, i), p: 0, ok: 0 }));
  for (const t of T) { const x = D[dayDiff(from, t.date)]; if (x) { x.p += t.duration || RW.len; if (t.done) x.ok += t.duration || RW.len; } }
  const mx = Math.max(60, ...D.map(x => x.p)), Yv = D.map(x => base - x.p / mx * 50), clip = 'tr' + (S.trN = (S.trN || 0) + 1);
  const q = w / 4, C = (x1, y1, x2, y2, x, y) => `C${[x1, y1, x2, y2, x, y].map(v => v.toFixed(1)).join(' ')}`; // up to each day's top and half-way down again before the next one
  const line = `M0 ${Yv[0].toFixed(1)}L${X(0)} ${Yv[0].toFixed(1)}` + Yv.slice(1).map((y, i) => { const p = Yv[i], x = X(i), m = x + w / 2, v = Math.max(p, y) + (base - Math.max(p, y)) * .55; return C(x + q, p, m - q, v, m, v) + C(m + q, v, x + w - q, y, x + w, y); }).join('') + `L${W} ${Yv[n - 1].toFixed(1)}`;
  const col = x => x.p && x.ok >= x.p ? 'ok' : x.d < td ? x.p ? 'miss' : 'past' : 'go', ti = Math.max(0, Math.min(n - 1, dayDiff(from, td))), lx = Math.max(24, Math.min(W - 44, X(ti)));
  const seg = D.map((x, i) => `<rect class="tr-${col(x)}" x="${(i ? X(i) - w / 2 : 0).toFixed(1)}" y="0" width="${(w + (i ? 0 : x0) + .6 + (i === n - 1 ? 30 : 0)).toFixed(1)}" height="${H}"/>`).join('');
  const half = D.map((x, i) => x.ok && x.ok < x.p ? `<rect class="tr-ok" x="${(X(i) - w / 2).toFixed(1)}" y="${(base - x.ok / mx * 50).toFixed(1)}" width="${w.toFixed(1)}" height="${H}"/>` : '').join('');
  let mon = ''; for (let i = 1; i < n - 1; i++) if (V.weekday(D[i].d) === 1) mon += `<path d="M${X(i).toFixed(1)} ${H - 7}V${H}" stroke="#fff" stroke-opacity=".35" stroke-width="1.500"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><clipPath id="${clip}"><path d="${line}V${H}H0Z"/></clipPath><linearGradient id="trg" x1="0" y1="0" x2="0" y2="1"><stop offset=".3" stop-color="#1B0A14" stop-opacity="0"/><stop offset="1" stop-color="#1B0A14" stop-opacity=".42"/></linearGradient></defs><g clip-path="url(#${clip})"><g shape-rendering="crispEdges">${seg}${half}</g>${mon}<rect width="${W}" height="${H}" fill="url(#trg)"/></g><path d="${line}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.600"/>` +
    `<g transform="translate(${X(n - 1).toFixed(1)} ${Yv[n - 1].toFixed(1)})"><path d="M0 0V-34" stroke="#FFF6E6" stroke-width="2.200" stroke-linecap="round"/><path d="M-1 -34L-20 -28L-1 -21Z" fill="#FF7DB2"/></g><g transform="translate(${lx.toFixed(1)} ${Yv[ti].toFixed(1)})">${RWLION}</g>` +
    (tap ? D.map((x, i) => i < n - 1 || x.p ? `<rect x="${(X(i) - w / 2).toFixed(1)}" y="0" width="${w.toFixed(1)}" height="${H}" fill="transparent" data-act="rw-day" data-v="${x.d}"/>` : '').join('') : '') + '</svg>';
}
function trailHTML(c, T, tap) {
  const td = todayStr(), first = T.reduce((a, t) => t.date < a ? t.date : a, c.from && c.from < td ? c.from : td), from = first < V.addDays(c.d, -120) ? td : first; // a very long run starts at today
  const say = T2(`Trail to ${V.ddmm(c.d)}: ${hm(T.filter(t => t.done).reduce((a, t) => a + (t.duration || RW.len), 0))} of ${hm(c.h)} done`, `Тропа до ${V.ddmm(c.d)}: готово ${hm(T.filter(t => t.done).reduce((a, t) => a + (t.duration || RW.len), 0))} из ${hm(c.h)}`);
  return `<div class="trl" role="img" aria-label="${esc(say)}">${trailSVG(from, c, T, tap)}<p class="trl-x num"><span>${from === td ? T2('Today', 'Сегодня') : V.ddmm(from)}</span><span>${V.ddmm(c.d)}</span></p></div>`;
}

/* ---------- on Home, under the countdown ---------- */
const rwAt = t => (t.date === todayStr() ? T2('today', 'сегодня') : t.date === V.addDays(todayStr(), 1) ? T2('tomorrow', 'завтра') : shortDay(t.date)) + (t.start ? ' ' + t.start : '');
function rwRow(c) {
  if (!(c.h > 0) || c.d <= todayStr() && !rwTasks(c.id).length) return '';
  const s = rwState(c), td = todayStr(), nx = s.next.find(t => t.date > td || rwEnd(t) > nowMin()) || null, P = s.left > 0 && c.d > td ? rwPlace(s.left, c, new Set(s.past.concat(s.clash).map(t => t.id))) : null, B = [], id = esc(c.id);
  const btn = (act, l, pri) => `<button class="btn${pri ? ' pri' : ''}" data-act="${act}" data-v="${id}">${l}</button>`; let say = '';
  const why = s.past.length ? T2(`${hm(s.pastM)} from earlier days isn’t ticked.`, `С прошлых дней не отмечено ${hm(s.pastM)}.`) : s.clash.length ? T2(`${plural(s.clash.length, 'session')} now clash${s.clash.length === 1 ? 'es' : ''} with your calendar.`, `Пересекается с календарём: ${s.clash.length}.`) : s.left ? T2(`${hm(s.left)} has no place yet.`, `Без места пока ${hm(s.left)}.`) : '';
  if (s.past.length) B.push(btn('rw-did', T2('I did it', 'Это сделано')));
  if (P && P.L.length) B.push(btn('rw-spread', P.L.length === 1 ? T2('Find it a place', 'Найти место') : T2('Spread it out', 'Распределить'), true));
  if (why) say = why + ' ' + (P && P.over >= 15 ? T2(`${hm(P.over)} of it no longer fits before ${rvDay(c.d)}. Longer days or fewer hours would help.`, `${hm(P.over)} уже не помещается до ${rvDay(c.d)}. Поможет больше часов в день или меньшая цель.`) : P && P.L.length ? T2(`It still fits before ${rvDay(c.d)}.`, `До ${rvDay(c.d)} ещё помещается.`) : '');
  if (P && P.over >= 15) B.push(`<button class="btn" data-act="cd-edit" data-v="${id}">${T2('Change the plan', 'Изменить план')}</button>`);
  const over = s.done >= c.h;
  return `<div class="rwy">${trailHTML(c, s.T.filter(t => !s.clash.includes(t) || t.done), true)}<p class="rwy-s"><b class="num">${T2(`${hm(s.done)} of ${hm(c.h)} done`, `${hm(s.done)} из ${hm(c.h)}`)}</b>${over ? '. ' + T2('That’s all of it. Rest well before the day.', 'Всё готово. Отдохни перед этим днём.') : nx ? `. ${T2('Next: ', 'Дальше: ')}<button class="lnk" data-act="rw-day" data-v="${nx.date}">${rwAt(nx)}</button>` : ''}</p>` +
    (say && !over ? `<div class="rwy-w"><p>${say}</p>${B.length ? `<div class="row2">${B.join('')}</div>` : ''}</div>` : '') + recRow(c) + '</div>';
}

/* ---------- in the countdown's sheet ---------- */
const rwDraft = () => { const C = S.pcd, h = Math.min(200, Math.max(0, +String(C.h || '').replace(',', '.') || 0)); return { n: C.n, d: C.d, h: Math.round(h * 60), len: C.len || RW.len, max: C.max || RW.max, from: C.from }; };
function rwPreview() {
  const C = S.pcd, c = rwDraft(); if (!c.h) return `<p class="af-s">${T2('Leave it empty for a plain countdown.', 'Оставь пустым, если нужен просто счётчик дней.')}</p>`;
  if (!/^\d{4}-\d\d-\d\d$/.test(c.d) || c.d <= todayStr()) return `<p class="af-s">${T2('Pick a date from tomorrow on to see the plan.', 'Выбери дату не раньше завтрашней, и появится план.')}</p>`;
  const s = C.id ? rwState(Object.assign({ id: C.id }, c)) : { done: 0, T: [], past: [], next: [] }, P = rwPlace(Math.max(0, c.h - s.done), c, new Set(s.past.concat(s.next).map(t => t.id))), by = {}; for (const x of P.L) by[x.date] = (by[x.date] || 0) + x.duration;
  const top = Math.max(0, ...Object.values(by)), f = P.L[0], fits = c.h - P.over;
  return `<p class="af-a">${P.over >= 15 ? T2(`Only ${hm(fits)} fits before ${rvDay(c.d)}`, `До ${rvDay(c.d)} помещается только ${hm(fits)}`) : s.done >= c.h ? T2('All done', 'Всё готово') : T2('It fits', 'Помещается')}</p>${trailHTML(c, s.T.filter(t => t.done).concat(P.L))}` +
    `<p class="af-s">${P.L.length ? T2(`${plural(P.L.length, 'session')}, at most ${hm(top)} in a day. The first is ${rwAt(f)}.`, `Занятий: ${P.L.length}, не больше ${hm(top)} в день. Первое ${rwAt(f)}.`) : ''}${P.over >= 15 ? ' ' + T2('Try more in a day or fewer hours. What fits can still be planned.', 'Попробуй больше в день или меньше часов. То, что помещается, можно запланировать.') : ''}</p>`;
}
function rwField() {
  const C = S.pcd, seg = (k, cur, L) => `<div class="seg sm" role="group">${L.map(([v, l]) => `<button data-act="rw-set" data-k="${k}" data-v="${v}" aria-pressed="${cur === v}">${l}</button>`).join('')}</div>`, c = rwDraft();
  return `<div class="fld"><label for="cd-h">${T2('Hours of study it needs', 'Сколько часов подготовки нужно')} <span class="muted">${T2('optional', 'необязательно')}</span></label><input id="cd-h" class="tin tsm num" inputmode="decimal" autocomplete="off" maxlength="5" placeholder="${T2('e.g. 20', 'напр. 20')}" value="${esc(C.h || '')}"></div>` +
    `<div id="rw-more"${c.h ? '' : ' hidden'}><div class="fld"><span class="lb">${T2('One session', 'Одно занятие')}</span>${seg('len', c.len, [25, 50, 90].map(m => [m, hm(m)]))}</div><div class="fld"><span class="lb">${T2('Most in a day', 'Не больше в день')}</span>${seg('max', c.max, [120, 180, 240, 360].map(m => [m, hm(m)]))}</div></div>` +
    `<div class="af rwp" id="rw-p" aria-live="polite">${rwPreview()}</div>`;
}
function runwayInput(t) { if (!S.pcd || !['cd-h', 'cd-d'].includes(t.id)) return false; S.pcd[t.id.slice(3)] = t.value; const p = $('#rw-p'), m = $('#rw-more'); if (p) p.innerHTML = rwPreview(); if (m) m.hidden = !rwDraft().h; return true; }
function rwSave(id, entry) { // called when a countdown is saved
  const c = rwDraft(), old = S.me.cd && S.me.cd[id] ? clone(S.me.cd[id]) : null, same = old && ['h', 'len', 'max'].every(k => (old[k] || 0) === (c.h ? c[k] : 0)) && old.d === c.d && old.n === entry.n;
  Object.assign(entry, c.h ? { h: c.h, len: c.len, max: c.max, from: (old && old.from) || todayStr() } : { h: 0, len: 0, max: 0, from: null }); saveMe({ cd: { [id]: entry } });
  if (!c.h && !(old && old.h) || same) return toast('Countdown saved');
  const r = rwSpread(id, entry, true); render();
  toast(r.n ? T2(`${plural(r.n, 'session')} planned`, `Запланировано занятий: ${r.n}`) : 'Countdown saved', () => { r.undo(); saveMe({ cd: { [id]: old } }); render(); });
}
function runwayAct(act, b) {
  const v = b.dataset.v;
  if (act === 'rw-day') { go('day', v); return true; }
  if (act === 'rw-set') { S.pcd[b.dataset.k] = +v; renderSheet(); return true; }
  if (act !== 'rw-spread' && act !== 'rw-did') return false;
  const c = S.me.cd && S.me.cd[v]; if (!c) return true;
  if (act === 'rw-did') { const L = rwState(Object.assign({ id: v }, c)).past.map(clone); for (const t of L) putTask(Object.assign(clone(t), { done: true, doneAt: atMin(t.date, Math.min(1439, rwEnd(t))) })); buzz(10); render(); toast(T2(`${hm(L.reduce((a, t) => a + (t.duration || RW.len), 0))} counted`, `Засчитано ${hm(L.reduce((a, t) => a + (t.duration || RW.len), 0))}`), () => { L.forEach(putTask); render(); }); return true; }
  const r = rwSpread(v, c, false); render(); toast(T2(`Spread over ${plural(r.n, 'session')}`, `Распределено, занятий: ${r.n}`), () => { r.undo(); render(); }); return true;
}
