/* =====================================================================================================
   HOME: the first screen, and the parts that tie Dingus's areas together.
   Research behind the design (December 2026):
   - Home is a feed of cards you can hide and reorder, like Samsung Health's Home tab ("Edit home": add, remove and
     move trackers, with the edit button at the bottom). Phone: one column, with small area tiles side by side.
     Laptop: the cards spread over two or three columns.
   - Navigation: Day, Week, Month and Year become one Calendar place with a switch at the top, so the bottom bar keeps
     five places: Home, Calendar, +, Focus, Life. On a laptop the same places sit in a rail down the left edge with the
     + at the top (Material 3: a navigation rail holds 3 to 7 places plus an optional add button).
   - The + opens the add box with a row of types (Task, Spending, Shopping, Workout, Habit). Google Calendar moved its
     Event / Task choice out of a pop-up menu and into the add screen, so you can start typing straight away.
   - Morning and evening: Samsung's Now Brief gives a morning brief (sleep, schedule) and an evening one. Morning here:
     what's left over, today's plan, when you'll finish, tonight's lights out. Evening (from the time in Settings):
     what got done, moving what's left, tomorrow and wind-down, then "Done for the day" (a daily shutdown).
   - Weekly review: GTD's Get Clear / Get Current / Get Creative, made short: the week in numbers, what's left over,
     next week and up to three goals that then sit on Home. Offered on Sunday from 16:00 and on Monday.
   - Insights: Exist finds links between areas of life ("most tasks done on days you work out"). Here they're shown
     as patterns, never causes, from the last 8 weeks, and only once there's enough data. No mood tracking.
   - Companion: one creature for all of life that grows from energy you earn by looking after yourself (like Finch).
     It never gets sad, hungry or ill and never shrinks: energy only adds up.
   - Year in pixels: a square per day for everything, or for one area at a time.
   - Search: one box for everything, like Things' Quick Find: tasks, spending, subscriptions, shopping, workouts,
     habits, and the screens themselves, so typing "sleep" also offers to jump to Sleep.
   Data: data/users/<uid>/me { days:{date:{plan:ms, close:ms, br:count}}, weeks:{monday:{done:ms, goals:[{t,done}]}} }.
   Home's layout, glance chips, hidden areas and the companion's name live in settings (home, areas, comp).
   ===================================================================================================== */
Object.assign(S, { me: { days: {}, weeks: {} }, uid: null, adding: false, addCtx: null, wr: null, calv: 'day', ymet: 'all' });
try { S.calv = localStorage.getItem('vasek.calv') || 'day'; S.ymet = localStorage.getItem('vasek.ymet') || 'all'; } catch (_) {}
const HS = { me: null };
const CALV = ['day', 'week', 'month', 'year'];
const isCal = v => CALV.includes(v);
if (!isCal(S.calv)) S.calv = 'day';
function setCalv(v) { if (!isCal(v)) return; S.calv = v; try { localStorage.setItem('vasek.calv', v); } catch (_) {} }
const HP = {
  home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
  pix: 'M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4zM4 16h4v4H4zM10 16h4v4h-4z',
  review: 'M4 6h12M4 12h8M4 18h6M14 17l2.5 2.5L21 15',
  paw: 'M8 7.5a1.6 2 0 1 0 0 .1zM16 7.5a1.6 2 0 1 0 0 .1zM4.8 12a1.5 1.8 0 1 0 0 .1zM19.2 12a1.5 1.8 0 1 0 0 .1zM12 12c-3 0-5 3.4-5 5.4 0 1.6 1.4 2.1 2.6 1.7 1.1-.4 1.6-.6 2.4-.6s1.3.2 2.4.6c1.2.4 2.6-.1 2.6-1.7 0-2-2-5.4-5-5.4z',
  timer: 'M12 6a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15zM12 10v4l2.5 1.5M10 2.5h4',
  up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  go: 'M5 12h14M13 6l6 6-6 6',
  tray: 'M4 13l3-8h10l3 8v6H4zM4 13h5l1.5 2.500h3L15 13h5', shoe: 'M3 17h18v-2.500c0-1.600-1.200-2.400-3-2.900l-4-1.200L11 6 9 7.500 7 6 3 8zM3 14h7M12 10l-1.500 1.500M14 11.300l-1.500 1.500',
};
const hico = k => `<svg class="i" viewBox="0 0 24 24"><path d="${HP[k] || LP[k] || ICONS[k] || LP.dots}"/></svg>`;

/* ---------- connecting ---------- */
function homeConnect(db, uid) {
  S.uid = uid;
  try { HS.me = db.doc('data/users/' + uid + '/me'); } catch (_) { return; }
  listen(HS.me, s => {
    if (notHere(s)) return;
    const x = s.data() || {}, cd = {}; for (const [id, c] of kept(x.cd)) if (dayOr(c.d)) cd[id] = Object.assign({}, c, { n: txtOr(c.n, 'Countdown'), t: timeOr(c.t) || '' }); // one without a real date can't be counted down to
    S.me = { days: x.days || {}, weeks: x.weeks || {}, cd, exp: x.exp || {} }; S.meLoaded = true;
    if (S.view === 'home' || (S.view === 'life' && S.life === 'pet')) scheduleRender();
  });
}
function saveMe(part) { S.me = deep(S.me, part); mergeTo(HS.me, 'me', part); XPC = null; scheduleRender(); }
const meDay = (d = todayStr()) => (S.me.days || {})[d] || {};
function homeLog(k) { const td = todayStr(); saveMe({ days: { [td]: { [k]: (meDay(td)[k] || 0) + 1 } } }); }

/* ---------- areas and Home's layout (Settings: home, areas, comp) ---------- */
const AREAS = [['money', 'Money'], ['shop', 'Shopping'], ['gym', 'Gym'], ['sleep', 'Sleep'], ['food', 'Food'], ['phone', 'Phone time']];
const inApp = () => !!(window.Capacitor && typeof Capacitor.isNativePlatform === 'function' && Capacitor.isNativePlatform());
const areaHere = k => k !== 'phone' || inApp() || phoneHasData(); // phone time is read by the phone app; the laptop shows what it saved
const areaOn = k => areaHere(k) && (S.settings.areas || {})[k] !== false;
const HCARDS = [['arc', 'Day arc and energy'], ['wx', 'Weather and what to wear'], ['inbox', 'Draft inbox'], ['mode', 'Morning and evening'], ['glance', 'At a glance'], ['pet', 'Companion'], ['today', 'Today'], ['habits', 'Habits'], ['focus', 'Focus'],
  ['gym', 'Gym', 'gym'], ['money', 'Money', 'money'], ['shop', 'Shopping', 'shop'], ['sleep', 'Sleep', 'sleep'], ['food', 'Food', 'food'], ['phone', 'Phone time', 'phone'], ['steps', 'Steps'], ['music', 'Music'], ['week', 'This week'], ['insight', 'Insight']];
const DEFCHIPS = ['next', 'tasks', 'habits', 'focus', 'left', 'alarm'];
function homeCfg() {
  const h = S.settings.home || {}, all = HCARDS.map(c => c[0]), order = (Array.isArray(h.order) ? h.order : []).filter(k => all.includes(k));
  for (const k of all) if (!order.includes(k)) { const prev = all.slice(0, all.indexOf(k)).reverse().find(x => order.includes(x)); order.splice(prev ? order.indexOf(prev) + 1 : 0, 0, k); }
  return { order, hide: Object.assign({}, h.hide || {}), chips: Array.isArray(h.chips) ? h.chips.filter(k => GLANCE[k]) : DEFCHIPS.slice() };
}
const cardArea = k => { const c = HCARDS.find(x => x[0] === k); return c && c[2]; };
const cardOn = (k, C) => !C.hide[k] && !(cardArea(k) && !areaOn(cardArea(k)));
function setHome(part) { S.settings.home = Object.assign(homeCfg(), part); saveSettings(); render(); if (S.sheet === 'hedit') renderSheet(); }

/* ---------- navigation: tabs, Calendar's switch, the + ---------- */
function tabGo(v) {
  closeAdd();
  if (v === 'home') {
    const was = S.view === 'home'; S.view = 'home'; render();
    const h = $('#main .home'); if (was && h) h.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  if (v === 'cal') return go(isCal(S.view) ? S.view : S.calv, todayStr());
  if (v === 'focus') return go('focus');
  if (v === 'life') return lifeGo(S.view === 'life' || navTabs().includes(S.life) ? null : S.life);
  if (NAVP[v]) { const was = S.view === 'life' && S.life === v; lifeGo(v); if (was) { const lv = $('#main .lv'); if (lv) lv.scrollTo({ top: 0, behavior: 'smooth' }); } return; }
  go(v, v === 'day' ? todayStr() : focusDate());
}
function calGo(v) {
  const td = todayStr(); let d = td;
  if (S.view === 'day') d = S.day;
  else if (S.view === 'week') d = S.week <= td && td <= V.addDays(S.week, 6) ? td : S.week;
  else if (S.view === 'month') d = S.month === td.slice(0, 7) ? td : S.month + '-01';
  else if (S.view === 'year') d = S.year === +td.slice(0, 4) ? td : S.year + '-01-01';
  go(v, d);
}
const calSegHTML = () => [['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year']].map(([k, l]) => `<button data-act="calv" data-v="${k}" aria-pressed="${S.view === k}">${l}</button>`).join('');
function homeHead() {
  const n = nowMin(), td = todayStr();
  return { h1: n >= 300 && n < 720 ? 'Good morning' : n >= 720 && n < 1080 ? 'Good afternoon' : 'Good evening', sub: (isWide() ? V.DAY_LONG : V.DAY_SHORT)[V.weekday(td)] + ' ' + V.ddmm(td) + ' · Week ' + isoWeek(td) };
}
function isoWeek(d) {
  const t = V.toDate(d), day = (t.getDay() + 6) % 7; t.setDate(t.getDate() - day + 3);
  const first = new Date(t.getFullYear(), 0, 4);
  return 1 + Math.round(((t - first) / 864e5 - 3 + ((first.getDay() + 6) % 7)) / 7);
}

// The add box. Phone: hidden until + is tapped (or on Money and Shopping, where it adds there). Laptop: always shown.
const QT = [['task', 'Task', 'list', null], ['event', 'Event', 'cal', 'peri'], ['habit', 'Habit', 'check', 'sage'], ['money', 'Spend', 'pound', 'mint'], ['shop', 'Shop', 'cart', 'peach'], ['gym', 'Gym', 'gym', 'sky'], ['food', 'Food', 'food', 'sage'], ['alarm', 'Alarm', 'alarm', 'lav']];
const ctxScreen = () => S.view === 'life' && (S.life === 'money' || S.life === 'shop');
const qctx = () => S.addCtx === 'task' ? null : S.addCtx || (ctxScreen() ? S.life : null);
function qtypesHTML() {
  const cur = qctx() || 'task';
  return QT.filter(([k]) => !['money', 'shop', 'gym', 'food'].includes(k) && k !== 'alarm' || areaOn(k === 'alarm' ? 'sleep' : k)).map(([k, l, ic, c]) =>
    `<button type="button" class="qt" data-act="qt" data-v="${k}"${k === 'gym' || k === 'alarm' || k === 'food' ? '' : ` aria-pressed="${k === cur}"`} style="${c ? tone(COLORS[c]) : '--tc:var(--acc)'}">${k === 'habit' ? CHECK : k === 'task' ? I.list : k === 'event' ? I.cal : k === 'alarm' ? hico('alarm') : lico(ic)}<span>${l}</span></button>`).join('');
}
function homePlaceholder() {
  const c = S.addCtx;
  if (c === 'task') return isWide() ? 'Add a task… e.g. gym mon 18:00 1h every week' : 'Add a task…';
  if (c === 'money') return isWide() ? 'Log spending… e.g. £4.50 meal deal, or +£20 from mum' : 'e.g. 4.50 lunch';
  if (c === 'shop') return isWide() ? 'Add to the shopping list… e.g. milk, 2 bread, eggs' : 'Add milk, eggs…';
  if (c === 'habit') return isWide() ? 'New habit… e.g. drink water, or gym mon wed fri 18:00' : 'e.g. drink water, gym mon wed';
  if (c === 'event') return isWide() ? 'Add an event… e.g. dinner with Sam fri 19:00 to 21:00' : 'e.g. dinner fri 19:00 to 21:00';
  return null;
}
function qaSync() {
  const b = document.body, qt = $('#qtypes');
  b.classList.toggle('adding', !!S.adding); b.classList.toggle('qctx', ctxScreen());
  if (qt) { const h = S.adding ? qtypesHTML() : ''; qt.hidden = !S.adding; if (qt.innerHTML !== h) qt.innerHTML = h; }
  document.querySelectorAll('[data-act=plus]').forEach(x => { x.setAttribute('aria-expanded', S.adding ? 'true' : 'false'); x.setAttribute('aria-label', S.adding ? 'Close the add box' : 'Add'); });
  const qi = $('#qain'), ph = homePlaceholder() || lifePlaceholder() || (isWide() ? 'Add a task… e.g. gym mon 18:00 1h every week' : 'Add a task…');
  if (qi && qi.placeholder !== ph) qi.placeholder = ph;
}
const parseQA = v => billParse(v) || homeParse(v) || lifeParse(v) || V.parse(v, new Date());
function reparse() { const qi = $('#qain'), v = qi ? qi.value.trim() : ''; S.qa = v ? parseQA(v) : null; renderPreview(); }
function openAdd(ctx) {
  S.adding = true; S.addCtx = ctx || null; qaSync(); reparse();
  const qi = $('#qain'); if (qi && !qi.disabled) qi.focus();
}
function closeAdd() {
  if (!S.adding && !S.addCtx) return;
  S.adding = false; S.addCtx = null;
  const qi = $('#qain'), wide = isWide();
  if (qi && qi.value && !wide && !ctxScreen()) clearQA(); // the box hides on a phone, so don't leave half-typed text in it
  if (qi && document.activeElement === qi && !wide && !ctxScreen()) qi.blur();
  reparse(); qaSync();
}
function qaShut(clear) { // Back, Escape or the cross in the add box: what you'd typed can be brought back
  const qi = $('#qain'), v = qi ? qi.value : '', ctx = S.addCtx, open = S.adding;
  if (clear) clearQA(); else closeAdd();
  if (v.trim() && !qi.value) shBack(() => { if (open && !S.adding) openAdd(ctx); qi.value = v; reparse(); qi.focus(); });
}
function qtPick(v) {
  if (v === 'gym') { closeAdd(); if (S.glive || planList().length) lifeGo('gym'); else gStart(null); return; }
  if (v === 'alarm') { closeAdd(); lifeGo('sleep'); openAlarm(null); return; }
  if (v === 'food') { closeAdd(); lifeGo('food'); foodAdd(mealNow()); return; }
  S.addCtx = v; S.adding = true; S.qaTask = null; qaSync(); reparse();
  const qi = $('#qain'); if (qi) qi.focus();
}
function homeParse(v) { return S.addCtx === 'habit' ? habitParse(v) : S.addCtx === 'event' ? Object.assign(V.parse(v, new Date()), { event: true, deadline: null }) : null; }
function homePreview(q, pv) {
  $('#qaadd').disabled = !store.habits;
  pv.innerHTML = habitPreview(q);
  pv.hidden = false;
}
function homeSubmit(q) {
  if (!store.habits) return false;
  if (q.ask) { askHabit(q); return false; } // it has a date in it: ask first, never guess
  addHabitNamed(q.title, q); S.addCtx = null; qaSync(); // the next thing you type is a task again
  return true;
}
document.addEventListener('focusin', e => { if (e.target && e.target.id === 'qain' && !S.adding) { S.adding = true; qaSync(); } });
document.addEventListener('focusout', e => {
  if (!e.target || !e.target.closest || !e.target.closest('.qa')) return;
  setTimeout(() => {
    const qa = $('.qa'), qi = $('#qain'), ae = document.activeElement;
    if (!S.adding || S.sheet || (qa && qa.contains(ae)) || (qi && qi.value.trim())) return;
    S.adding = false; S.addCtx = null; reparse(); qaSync();
  }, 180);
});
document.addEventListener('mousedown', e => { if (e.target.closest && e.target.closest('#qtypes')) e.preventDefault(); }); // keep the keyboard up while switching type

/* ---------- the companion: one creature for all of life ---------- */
const XPR = [['t', 'Tick off a task', 10], ['h', 'Tick off a habit', 5], ['f', 'Each minute of focus', 1, 180], ['w', 'Finish a workout', 30, 2, 'gym'], ['pr', 'A new personal best', 10, 5, 'gym'],
  ['m', 'Log spending', 2, 5, 'money'], ['pl', 'Plan your day', 10, 1], ['cl', 'Close the day', 10, 1], ['sl', 'Log your night’s sleep', 10, 1, 'sleep'], ['br', 'Breathing or a sleep sound', 10, 2, 'sleep'], ['wr', 'Weekly review', 50]];
const xpOf = o => XPR.reduce((s, [k, , p, capN]) => s + Math.min(o[k] || 0, capN || Infinity) * p, 0);
let XPC = null, XPT = 0;
function homeFresh() { XPC = null; INC = null; } // called before each redraw, so numbers never lag behind a tick
function xpDays() { // energy earned on each day, worked out from what's already saved, so it can never go down
  if (XPC) return XPC; // worked out again on every redraw (see homeFresh)
  const X = {}, at = d => X[d] || (X[d] = { t: 0, h: 0, f: 0, w: 0, pr: 0, m: 0, pl: 0, cl: 0, sl: 0, br: 0, wr: 0, xp: 0 });
  for (const t of S.tasks.values()) {
    if (t.repeat) { for (const d of Object.keys(t.doneDates || {})) at(d).t++; }
    else if (t.done) { const d = t.doneAt ? V.ymd(new Date(t.doneAt)) : t.date; if (d) at(d).t++; }
  }
  for (const x of S.habits.values()) for (const d of Object.keys(x.doneDates || {})) at(d).h++;
  const F = (S.flog && S.flog.days) || {};
  for (const d in F) at(d).f += Object.values(F[d] || {}).reduce((a, b) => a + (+b || 0), 0);
  for (const w of workouts()) { const o = at(V.ymd(new Date(w.s))); o.w++; o.pr += w.pr || 0; }
  for (const t of allTx()) if (!t.s && !/^p\d{8}$/.test(t.id)) at(t.d).m++;
  const M = S.me.days || {};
  for (const d in M) { const x = M[d] || {}; if (!x.plan && !x.close && !x.br) continue; const o = at(d); if (x.plan) o.pl = 1; if (x.close) o.cl = 1; o.br += x.br || 0; }
  for (const k in S.me.weeks || {}) { const w = S.me.weeks[k]; if (w && w.done) at(V.ymd(new Date(w.done))).wr++; }
  for (const [d, n] of kept(S.sleep && S.sleep.nights)) if (n.chk) at(d).sl = 1;
  for (const d in X) X[d].xp = xpOf(X[d]);
  XPC = X; XPT = Date.now(); return X;
}
const STAGES = [[0, 'Baby'], [250, 'Little'], [1000, 'Kid'], [3000, 'Teen'], [7000, 'Grown-up'], [15000, 'Legend']];
function petInfo() {
  const X = xpDays(), td = todayStr(); let tot = 0;
  for (const d in X) tot += X[d].xp;
  let s = 0; while (s < STAGES.length - 1 && tot >= STAGES[s + 1][0]) s++;
  const next = STAGES[s + 1];
  return { tot, s, stage: STAGES[s][1], next: next ? next[1] : null, need: next ? next[0] - tot : 0,
    frac: next ? (tot - STAGES[s][0]) / (next[0] - STAGES[s][0]) : 1, today: (X[td] || {}).xp || 0, lvl: 1 + Math.floor(Math.sqrt(tot / 20)) };
}
const petBeast = () => beastOf('vasek-' + (S.uid || 'me'));
const petName = () => ((S.settings.comp || {}).name || '').trim() || petBeast().name;
const CROWN = '<svg class="crown" viewBox="0 0 40 24" aria-hidden="true"><path d="M4 21L2 6l10 7 8-11 8 11 10-7-2 15z" fill="#FFD25A"/><circle cx="20" cy="3.5" r="2.5" fill="#FF8FB0"/></svg>';
function petMood() {
  if (Date.now() < (S.purrUntil || 0)) return { k: 'purr' }; // being stroked
  const hop = Date.now() - (S.petHop || 0); if (hop < 800) return { k: 'hop', d: hop };
  const f = S.focus, st = f && fstate(f); if (st && st.phase === 'work' && !f.pausedAt) return { k: 'read' };
  if (areaOn('sleep') && S.settings.sleep && windState() !== 'day') return { k: 'sleepy' };
  return { k: '' };
}
// An open book for the companion to read while you focus (drawn in the creature's 120×124 space)
const PBOOK = '<svg class="pbook" viewBox="0 0 120 124" aria-hidden="true"><path d="M60 97c-9-4-19-5-28-3v19c9-2 19-1 28 3 9-4 19-5 28-3V94c-9-2-19-1-28 3z" fill="#5B6CF0"/>' +
  '<path d="M60 95c-8-4-17-5-25-3v16c8-2 17-1 25 3z" fill="#FFF6E6" stroke="#C9B48E" stroke-width=".8"/><path d="M60 95c8-4 17-5 25-3v16c-8-2-17-1-25 3z" fill="#F4E6CC" stroke="#C9B48E" stroke-width=".8"/>' +
  '<path d="M60 95v16" stroke="#C9B48E" stroke-width="1.2"/><path d="M40 97.5q8-1 16 1.5M40 101.5q8-1 16 1.5M64 99q8-2.5 16-1.5M64 103q8-2.5 16-1.5" stroke="#B9A47E" stroke-width="1"/>' +
  '<ellipse cx="36" cy="103" rx="6" ry="4.5" fill="var(--pb)"/><ellipse cx="84" cy="103" rx="6" ry="4.5" fill="var(--pb)"/></svg>';
const petSVG = (P, big, M = petMood()) => `<span class="pet s${P.s}${P.today >= 100 ? ' full' : ''}${big ? ' big' : ''}${M.k ? ' ' + M.k : ''}${petWorn('hat') ? ' wh' : ''}" aria-hidden="true"${M.k === 'hop' ? ` style="--hd:-${M.d}ms"` : ''}><span class="pw" style="--pb:${petBeast().fur[1]}">${petBed()}${petDress(beastSVG(petBeast()))}${PBOOK}</span>` + (M.k === 'sleepy' ? '<i class="zz">z<b>z</b></i>' : '') +
  (P.s >= 5 ? CROWN : '') + (P.today >= 100 ? '<i class="spk"></i><i class="spk"></i><i class="spk"></i>' : '') + '</span>';
const energyText = e => e >= 100 ? 'Full of energy. Anything else today is a bonus.' : e >= 50 ? 'Getting stronger.' : e > 0 ? 'Warming up.' : 'Ready when you are. Tick anything off to give it energy.';
// The companion on the start-up screen: drawn from your data when it's there, otherwise from the last saved look
function petKeep() {
  if (!S.uid || !S.settingsLoaded) return null;
  const d = { n: petName(), html: petSVG(petInfo(), false, { k: '' }) };
  try { localStorage.setItem('vasek.pet', JSON.stringify(d)); } catch (_) {}
  return d;
}
function bootCat() {
  const box = $('#bootCat'); if (!box) return false;
  let d = null; try { d = petKeep(); } catch (_) {}
  if (!d) try { d = JSON.parse(localStorage.getItem('vasek.pet') || 'null'); } catch (_) {}
  if (!d || !d.html) return false;
  box.querySelector('.bc-pet').innerHTML = d.html; box.querySelector('.bc-name').textContent = d.n; box.classList.add('on');
  return true;
}
function petCard() {
  const P = petInfo(); petKeep();
  return `<button class="hc hpet${petBgCls()}" data-act="life-go" data-v="pet">${svDen()}${petSVG(P)}<span class="pt"><b translate="no">${esc(petName())}</b><small>Level ${P.lvl} · ${P.stage}</small>` +
    `<span class="pbar" aria-hidden="true"><i style="width:${Math.min(100, P.today)}%"></i></span><small>${P.today >= 100 ? 'Full of energy today' : 'Energy today: ' + P.today + ' of 100'}</small></span></button>`;
}
function petHTML() {
  const P = petInfo(), X = xpDays(), td = todayStr(), o = X[td] || {}, rules = XPR.filter(r => !r[4] || areaOn(r[4]));
  let h = `<div class="card pethero${petBgCls()}${svOn() && !petWorn('bg') ? ' room' : ''}">${svDen(true)}${petSVG(P, true)}<div class="ph-t"><h2 translate="no" style="--wl:${Math.max(...petName().split(/\s+/).map(w => w.length))}">${esc(petName())}</h2><p class="muted">Level ${P.lvl} · ${P.stage}</p>` +
    `<span class="pbar" aria-hidden="true"><i style="width:${Math.min(100, P.today)}%"></i></span><p>${T2('Energy today:', 'Энергия сегодня:')} <b class="num">${P.today}</b> ${T2('of 100.', 'из 100.')} <span>${energyText(P.today)}</span></p><p class="note-s ph-hint">Stroke ${esc(petName())} or give them a tap to pet them.</p></div></div>`;
  h += petShopHTML();
  h += `<div class="card"><h2 class="ch">Growing up<span class="cn">${P.tot.toLocaleString('en-GB')} energy so far</span></h2><div class="pstages">${STAGES.map(([, l], i) => `<span class="${i < P.s ? 'dn' : i === P.s ? 'on' : ''}">${l}</span>`).join('')}</div>` +
    (P.next ? `<span class="pbar" aria-hidden="true"><i style="width:${Math.round(P.frac * 100)}%"></i></span><p class="muted">${P.need.toLocaleString('en-GB')} more energy until ${P.next}.</p>` : '<p class="muted">Fully grown. It keeps collecting energy with you.</p>') + '</div>';
  const got = rules.filter(([k]) => o[k]);
  h += '<div class="pcols"><div class="card"><h2 class="ch">Today</h2>' + (got.length ? got.map(([k, l, p, capN]) => `<p class="brow"><span>${k === 'f' ? 'Focus, ' + hm(o.f) : l + (o[k] > 1 ? ' × ' + o[k] : '')}</span><b class="num">+${Math.min(o[k], capN || Infinity) * p}</b></p>`).join('') : '<p class="muted">Nothing yet today. Tick off a task or a habit to start.</p>') + '</div>';
  const last = Array.from({ length: 7 }, (_, i) => V.addDays(td, i - 6)), mx = Math.max(100, ...last.map(d => (X[d] || {}).xp || 0));
  h += `<div class="card"><h2 class="ch">Last 7 days</h2><div class="iv-d" style="--tc:var(--acc)">${last.map(d => { const v = (X[d] || {}).xp || 0; return `<div class="ivd${d === td ? ' hi' : ''}"><em class="num">${v}</em><i style="height:${Math.max(3, Math.round(v / mx * 56))}px"></i><span>${V.DAY_SHORT[V.weekday(d)].slice(0, 1)}</span></div>`; }).join('')}</div></div></div>`;
  h += '<div class="card"><h2 class="ch">How it grows</h2>' + rules.map(([, l, p, capN, , ]) => `<p class="brow"><span>${l}${capN && capN > 1 ? ` <span class="muted">(up to ${capN}${l.startsWith('Each minute') ? ' minutes' : ''} a day)</span>` : ''}</span><b class="num">+${p}</b></p>`).join('') +
    '<p class="muted" style="margin-top:10px">Energy only ever goes up. Days off are fine: it just rests and waits for you.</p></div>';
  h += `<div class="card"><label class="lbt" for="pet-name" style="margin-top:0">Name</label><input class="tin tsm" id="pet-name" maxlength="40" placeholder="${esc(petBeast().name)}" value="${esc((S.settings.comp || {}).name || '')}"></div>`;
  return h;
}

/* ---------- morning and evening ---------- */
function leftovers() {
  const td = todayStr(), mon = V.mondayOf(td);
  return [...S.tasks.values()].filter(t => !t.repeat && !t.done && !t.rw && ((t.date && t.date < td) || (!t.date && t.week && t.week < mon)))
    .sort((a, b) => (a.date || a.week || '').localeCompare(b.date || b.week || ''));
}
function modeNow() {
  const D = meDay(), n = nowMin();
  if (afterReview()) return D.close ? null : 'eve';
  if (D.plan || n < 240) return null;
  const ln = areaOn('sleep') ? lastNight() : null;
  return n < 720 || leftovers().length || (ln && ln.d === todayStr() && !ln.chk) ? 'morn' : null;
}
function moveAll(list, d, msg) {
  const old = list.map(t => clone(t));
  putTasks(list.map(t => Object.assign(clone(t), { date: d, week: null })));
  toast(msg, () => putTasks(old));
}
const hrow = (ic, b, small, extra = '') => `<div class="hm-r">${ic}<div><b>${b}</b>${small ? `<small>${small}</small>` : ''}${extra}</div></div>`;
const names = L => esc(L.slice(0, 3).map(t => t.title).join(', ')) + (L.length > 3 ? '…' : '');
function mornHTML() {
  const td = todayStr(), L = leftovers(), open = itemsOn(td).filter(o => !o.done), n = nowMin(), e = eta();
  const first = open.find(o => o.start && V.toMin(o.start) + (o.dur || 30) > n);
  let h = `<div class="hc hmode" style="${tone(COLORS.butter)}"><div class="hm-h"><span class="cap">${hico('sun')}</span><div><h2>${n < 720 ? 'Plan your day' : 'Catch up'}</h2><p>${V.DAY_LONG[V.weekday(td)]} ${V.ddmm(td)}</p></div></div><div class="hm-l">`;
  h += homeSleepRow('morn');
  if (L.length) h += triHTML(L);
  h += hrow(I.list, open.length ? plural(open.length, 'task') + ' to do today' : 'Nothing planned for today',
    (first ? 'Next: ' + first.start + ' ' + esc(first.t.title) : open.length ? 'None at a set time' : 'Tap + to add something') + (e ? ' · finish around ' + (e.fin >= 1440 ? 'midnight' : V.fromMin(e.fin)) : ''));
  h += planWarnRow() + energyPlanRow();
  { const ev = extOn(td).filter(x => x.all || x.e > n); if (ev.length) h += hrow(I.cal, plural(ev.length, 'event') + ' today', esc(ev.slice(0, 3).map(x => (x.all ? '' : V.fromMin(x.s) + ' ') + x.t).join(', ') + (ev.length > 3 ? '…' : ''))); }
  if (areaOn('money') && !mHid()) { const s = safe(); if (s && s.pay) h += hrow(lico('pound'), gbp(Math.max(0, s.left), true) + ' to spend today', 'Until ' + shortDay(s.pay) + ', after bills'); }
  if (areaOn('sleep')) { const t = sleepTimes(); h += hrow(I.moon, 'Lights out ' + V.fromMin(t.lo) + ' tonight', 'For ' + hm(t.need) + ' of sleep before ' + V.fromMin(t.w)); }
  return h + `</div><div class="row2 hm-f"><button class="btn" data-act="hm-openday">Open today</button><button class="btn pri" data-act="hm-plan">${CHECK}Plan done</button></div></div>`;
}
function eveHTML() {
  const td = todayStr(), tm = V.addDays(td, 1), items = itemsOn(td), done = items.filter(o => o.done).length, H = habitsOn(td), hd = H.filter(x => hDone(x, td)).length;
  const st = [[done + '/' + items.length, 'tasks done']];
  if (H.length) st.push([hd + '/' + H.length, 'habits']);
  const fm = focusStats().mins; if (fm) st.push([hm(fm), 'focus']);
  if (areaOn('gym')) { const w = workouts().filter(w => V.ymd(new Date(w.s)) === td).length; if (w) st.push([w === 1 ? 'Done' : w + ' done', 'workout']); }
  if (areaOn('money') && !mHid()) st.push([gbp(allTx().filter(t => t.d === td && t.k === 'out').reduce((a, t) => a + t.p, 0), true), 'spent']);
  const L = reviewCandidates(), tom = itemsOn(tm).filter(o => !o.done), tf = tom.find(o => o.start);
  let h = `<div class="hc hmode eve" style="${tone(COLORS.lav)}"><div class="hm-h"><span class="cap">${I.moon}</span><div><h2>Close the day</h2><p>${done ? plural(done, 'task') + ' done today' : 'Here’s how today went'}</p></div></div>`;
  h += `<div class="hstats">${st.map(([v, l]) => `<div class="hst"><b class="num">${esc(v)}</b><small>${l}</small></div>`).join('')}</div><div class="hm-l">`;
  h += L.length ? hrow(hico('rep'), plural(L.length, 'task') + ' not finished', names(L), '<div class="row2"><button class="btn" data-act="hm-movetom">Move all to tomorrow</button><button class="btn" data-act="hm-sort">Choose for each</button></div>')
    : hrow(CHECK, 'Nothing left over', 'Everything for today is done or has a new date');
  h += hrow(I.cal, 'Tomorrow: ' + (tom.length ? plural(tom.length, 'task') : 'nothing planned yet'), tf ? 'First: ' + tf.start + ' ' + esc(tf.t.title) : tom.length ? 'None at a set time' : 'A free day so far', '<div class="row2"><button class="btn" data-act="hm-tomorrow">See tomorrow</button></div>');
  h += homeSleepRow('eve');
  return h + `</div><div class="row2 hm-f"><button class="btn pri" data-act="hm-close">${CHECK}Done for the day</button></div></div>`;
}

/* ---------- at a glance ---------- */
const mGl = () => ({ v: '£•••', l: 'money is locked', go: 'money', c: COLORS.mint });
const GLANCE = {
  next: { n: 'Next up', get() { const n = nowMin(), o = itemsOn(todayStr()).find(o => !o.done && o.start && V.toMin(o.start) + (o.dur || 30) > n); return o ? { v: o.start, l: o.t.title, go: 'day', c: look(o.t).c } : { v: 'Free', l: 'nothing else at a set time', go: 'day' }; } },
  tasks: { n: 'Tasks left today', get() { const L = itemsOn(todayStr()), k = L.filter(o => !o.done).length; return { v: k, l: !L.length ? 'tasks today' : k === 1 ? 'task left today' : k ? 'tasks left today' : 'all done today', go: 'day' }; } },
  habits: { n: 'Habits', get() { const td = todayStr(), H = habitsOn(td); return H.length ? { v: H.filter(x => hDone(x, td)).length + '/' + H.length, l: 'habits ticked', go: 'habits', c: COLORS.sage } : null; } },
  focus: { n: 'Focus today', get() { return { v: hm(focusStats().mins), l: 'focus today', go: 'focus', c: COLORS.rose }; } },
  left: { n: 'Money left today', area: 'money', get() { if (mHid()) return mGl(); const s = safe(); return s && s.pay ? { v: gbp(Math.abs(s.left), true), l: s.left >= 0 ? 'left to spend today' : T2('over today', 'сверх нормы сегодня'), go: 'money', c: COLORS.mint } : { v: gbp(weekSpent(), true), l: 'spent this week', go: 'money', c: COLORS.mint }; } },
  spent: { n: 'Spent today', area: 'money', get() { if (mHid()) return mGl(); const td = todayStr(); return { v: gbp(allTx().filter(t => t.d === td && t.k === 'out').reduce((a, t) => a + t.p, 0), true), l: 'spent today', go: 'money', c: COLORS.mint }; } },
  gym: { n: 'Workouts this week', area: 'gym', get() { const g = gymWeek(); return { v: g.n, l: g.n === 1 ? 'workout this week' : 'workouts this week', go: 'gym', c: COLORS.sky }; } },
  shop: { n: 'Shopping list', area: 'shop', get() { return { v: shopItems().filter(i => !i.done).length, l: 'to buy', go: 'shop', c: COLORS.peach }; } },
  bed: { n: 'Lights out', area: 'sleep', get() { return { v: V.fromMin(sleepTimes().lo), l: 'lights out', go: 'sleep', c: COLORS.lav }; } },
  streak: { n: 'Best habit streak', get() { const td = todayStr(); let b = 0; for (const x of habitList()) b = Math.max(b, streaks(x, td).cur); return b ? { v: days(b), l: 'best habit streak', go: 'habits', c: COLORS.sage } : null; } },
  week: { n: 'Done this week', get() { const X = xpDays(), mon = V.mondayOf(todayStr()); let n = 0; for (let i = 0; i < 7; i++) n += (X[V.addDays(mon, i)] || {}).t || 0; return { v: n, l: 'tasks done this week', go: 'week' }; } },
  energy: { n: 'Companion energy', get() { const p = petInfo(); return { v: Math.min(100, p.today) + '%', l: 'energy today', go: 'pet', c: COLORS.butter }; } },
  bill: { n: 'Next payment', area: 'money', get() { const s = subList()[0]; if (!s) return null; const n = dayDiff(todayStr(), s.next); return { v: n <= 0 ? 'Today' : n === 1 ? 'Tmrw' : n + ' days', l: s.n + (mHid() ? '' : ' · ' + gbp(s.p)), go: 'money', c: COLORS.peri }; } },
};
function glanceHTML() {
  const L = homeCfg().chips.map(k => GLANCE[k]).filter(g => g && (!g.area || areaOn(g.area))).map(g => { try { return g.get(); } catch (_) { return null; } }).filter(Boolean);
  if (!L.length) return '';
  return '<div class="hc hgl" role="group" aria-label="At a glance">' + L.map(x => `<button class="gl" data-act="gl" data-v="${x.go}" style="${x.c ? tone(x.c) : '--tc:var(--acc)'}"><b class="num">${esc(String(x.v))}</b><small>${esc(x.l)}</small></button>`).join('') + '</div>';
}
function glGo(v) {
  const td = todayStr();
  if (v === 'day') go('day', td); else if (v === 'week') go('week', td); else if (v === 'focus') go('focus');
  else if (v === 'habits') { if (habitList().length) openSheet('habits-today'); }
  else lifeGo(v);
}

/* ---------- the cards ---------- */
function todayCard() {
  const items = itemsOn(todayStr()), open = items.filter(o => !o.done), done = items.length - open.length;
  let h = `<div class="hc htoday"><div class="hc-h"><h2>Today</h2><span class="cn">${items.length ? done + ' of ' + items.length + ' done' : ''}</span><button class="lnk" data-act="hm-openday">Open</button></div>`;
  if (!items.length) h += '<p class="hc-e">Nothing planned. Tap + to add a task.</p>';
  else if (!open.length) h += '<p class="hc-e">All done for today.</p>';
  else { h += open.slice(0, 5).map(o => rowHTML(o)).join(''); if (open.length > 5) h += `<button class="lnk hmore" data-act="hm-openday">${open.length - 5} more</button>`; }
  return h + '</div>';
}
function focusTile() {
  const st = focusStats(), g = FSET().focusGoal || 120, run = !!S.focus;
  return `<button class="hc half ht" data-act="tab" data-v="focus" style="${tone(COLORS.rose)}"><span class="ht-h"><span class="cap">${hico('timer')}</span><b>Focus</b>${run ? '<i class="ht-live"></i>' : ''}</span>` +
    `<span class="ht-n num">${hm(st.mins)}</span><span class="ht-l">${run ? 'focusing now' : 'focus today'}</span><span class="ht-s">${Math.min(100, Math.round(st.mins / g * 100))}% of your ${hm(g)} goal · ${hm(st.week)} this week</span></button>`;
}
const revWeek = () => { const td = todayStr(); return V.weekday(td) === 1 ? V.addDays(V.mondayOf(td), -7) : V.mondayOf(td); };
function reviewDueW() { const td = todayStr(), wd = V.weekday(td); return !(S.me.weeks[revWeek()] || {}).done && ((wd === 7 && nowMin() >= 960) || wd === 1); }
function goalWeek() { const td = todayStr(), nx = V.addDays(V.mondayOf(td), 7); return V.weekday(td) === 7 && ((S.me.weeks[nx] || {}).goals || []).length ? nx : V.mondayOf(td); }
function weekCard() {
  const td = todayStr(), mon = V.mondayOf(td), X = xpDays(), D = Array.from({ length: 7 }, (_, i) => { const d = V.addDays(mon, i), o = X[d] || {}; return { d, n: (o.t || 0) + (o.h || 0), t: o.t || 0 }; });
  const mx = Math.max(1, ...D.map(x => x.n)), tot = D.reduce((a, x) => a + x.t, 0), G = goalWeek(), goals = (S.me.weeks[G] || {}).goals || [];
  let h = `<div class="hc hweek"><div class="hc-h"><h2>Week ${isoWeek(mon)}</h2><span class="cn">${plural(tot, 'task')} done</span><button class="lnk" data-act="hm-week">Open</button></div>`;
  h += '<div class="hwb" aria-label="Tasks and habits ticked each day">' + D.map(x => `<div class="hwd${x.d === td ? ' td' : ''}${x.d > td ? ' fut' : ''}" title="${V.fmtDay(x.d)}: ${x.n} ticked"><i style="height:${x.n ? Math.max(6, Math.round(x.n / mx * 52)) : 3}px"></i><span>${V.DAY_SHORT[V.weekday(x.d)].slice(0, 1)}</span></div>`).join('') + '</div>';
  if (goals.length) h += `<div class="hgo"><h3>${G === mon ? 'Goals this week' : 'Goals for next week'}</h3>` + goals.map((g, i) => `<button class="hg${g.done ? ' on' : ''}" data-act="hg-tick" data-i="${i}" data-w="${G}" aria-pressed="${!!g.done}"><span class="hgb">${g.done ? CHECK : ''}</span><span class="hgt">${esc(g.t)}</span></button>`).join('') + '</div>';
  if (reviewDueW()) h += `<div class="hrev"><div><b>Weekly review</b><small>Look back at week ${isoWeek(revWeek())}, sort what’s left and set goals. About 5 minutes.</small></div><button class="btn pri" data-act="wr-open">Start</button></div>`;
  else if (!goals.length) h += '<button class="lnk hlnk" data-act="wr-open">Do a weekly review and set goals</button>';
  return h + '</div>';
}
function insightCard() {
  const L = insights(), C = L.filter(x => x.cross), pool = C.length ? C : L;
  if (!pool.length) return '<div class="hc hins"><div class="hc-h"><h2>Insights</h2></div><p class="hc-e">After a couple of weeks, patterns between your tasks, habits, focus, gym, sleep and spending show up here.</p></div>';
  const x = pool[Math.floor(V.toDate(todayStr()) / 864e5) % pool.length];
  return `<div class="hc hins"><div class="hc-h"><h2>${esc(x.title)}</h2><button class="lnk" data-act="life-go" data-v="insights">All insights</button></div><p class="hi-t">${x.text}</p>${x.viz}</div>`;
}
function homeCard(k) {
  switch (k) {
    case 'arc': return arcCard();
    case 'wx': return wxCard();
    case 'inbox': return draftsCard();
    case 'steps': return stepsTile();
    case 'music': return mscCard('hc');
    case 'ready': return readyCard();
    case 'mode': { const m = modeNow(); return m === 'morn' ? mornHTML() : m === 'eve' ? eveHTML() + eveningCard() : ''; }
    case 'glance': return glanceHTML();
    case 'pet': return petCard();
    case 'today': return todayCard();
    case 'habits': return `<div class="hc hhab">${habitsBlock(todayStr())}</div>`;
    case 'focus': return focusTile();
    case 'gym': case 'money': case 'shop': case 'sleep': case 'food': case 'phone': return areaTile(k, 'hc half');
    case 'week': return weekCard();
    case 'insight': return insightCard();
    case 'count': return countCard();
  }
  return '';
}
const EST = { arc: 2, wx: 2.4, inbox: 1.6, steps: 2, music: 2.6, pet: 1.3, today: 2.6, habits: 1.4, focus: 2, gym: 2, money: 2, shop: 2, sleep: 2, food: 2, phone: 2, week: 2.4, insight: 2.2 };
function homeHTML() {
  const C = homeCfg(), parts = C.order.filter(k => cardOn(k, C)).map(k => [k, homeCard(k)]).filter(x => x[1]);
  const pic = svScene(svHome);
  let h = `<section class="home${pic ? ' has-sv' : ''}" data-keep>${pic}<div class="hx">` + (pic ? svFront(parts) : '') + remCheckHTML() + hfixCard() + labHome();
  if (!isWide()) {
    const half = k => ['focus', 'gym', 'money', 'shop', 'sleep', 'food', 'phone', 'steps'].includes(k);
    let run = 0;
    const out = parts.map(([k, html], i) => { run = half(k) ? run + 1 : 0; const lone = half(k) && run % 2 === 1 && !(parts[i + 1] && half(parts[i + 1][0])); return lone ? html.replace('class="hc half', 'class="hc half solo') : html; });
    h += '<div class="hgrid">' + out.join('') + '</div>';
  }
  else {
    const top = parts.filter(([k]) => k === 'arc' || k === 'mode' || k === 'glance'), rest = parts.filter(([k]) => k !== 'arc' && k !== 'mode' && k !== 'glance');
    const n = window.innerWidth >= 1400 ? 3 : 2, cols = Array.from({ length: n }, () => ({ h: 0, a: [] }));
    for (const [k, html] of rest) { const c = cols.reduce((a, b) => b.h < a.h - 0.3 ? b : a); c.a.push(html); c.h += EST[k] || 2; }
    h += top.map(x => x[1]).join('') + `<div class="hcols c${n}">` + cols.map(c => `<div class="hcol">${c.a.join('')}</div>`).join('') + '</div>';
  }
  return h + `<div class="hfoot"><button class="btn" data-act="h-edit">${hico('edit')}Edit Home</button></div></div></section>`;
}

/* ---------- Edit Home ---------- */
function heditHTML() {
  const C = homeCfg();
  let h = `<div class="sh-h"><h2 id="shTitle">Edit Home</h2>${xBtn}</div>`;
  h += '<div class="fld"><span class="lb">Areas</span><p class="note-s">Turn off what you don’t use. It disappears from Home, Life and the + button. Nothing is deleted, and you can turn it back on here.</p>' +
    '<div class="hel">' + AREAS.filter(([k]) => areaHere(k)).map(([k, n]) => `<label class="tog"><input type="checkbox" data-area="${k}"${areaOn(k) ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>${n}</b></span></label>`).join('') + '</div></div>';
  h += '<div class="fld"><span class="lb">Cards on Home</span><p class="note-s">Switch cards on or off, and use the arrows to change the order.</p><div class="hel">' + C.order.map((k, i) => {
    const c = HCARDS.find(x => x[0] === k), a = cardArea(k), off = a && !areaOn(a);
    return `<div class="her${off ? ' off' : ''}"><label class="tog"><input type="checkbox" data-hcard="${k}"${!C.hide[k] && !off ? ' checked' : ''}${off ? ' disabled' : ''}><span class="tg"></span><span class="tl"><b>${c[1]}</b>${off ? `<small>${AREAS.find(x => x[0] === a)[1]} is turned off above</small>` : ''}</span></label>` +
      `<button class="ib" data-act="he-mv" data-v="${k}" data-d="-1" aria-label="Move ${c[1]} up"${i ? '' : ' disabled'}>${hico('up')}</button><button class="ib" data-act="he-mv" data-v="${k}" data-d="1" aria-label="Move ${c[1]} down"${i < C.order.length - 1 ? '' : ' disabled'}>${hico('down')}</button></div>`;
  }).join('') + '</div></div>';
  h += `<div class="fld"><span class="lb">At a glance</span><p class="note-s">Choose up to 6 numbers for the row near the top. ${C.chips.length} chosen.</p><div class="chips hechips">` + Object.entries(GLANCE).filter(([, g]) => !g.area || areaOn(g.area))
    .map(([k, g]) => `<button class="chip" data-act="he-chip" data-v="${k}" aria-pressed="${C.chips.includes(k)}">${C.chips.includes(k) ? CHECK : ''}${g.n}</button>`).join('') + '</div></div>';
  h += `<div class="fld"><label class="lb" for="pet-name">Companion’s name</label><input class="tin tsm" id="pet-name" maxlength="40" placeholder="${esc(petBeast().name)}" value="${esc((S.settings.comp || {}).name || '')}"></div>`;
  return h + '<div class="sh-f"><button class="btn" data-act="he-reset">Reset layout</button><span class="sp"></span><button class="btn pri" data-act="close">Done</button></div>';
}

/* ---------- weekly review ---------- */
function habitStarts() {
  const out = {};
  for (const x of S.habits.values()) {
    const ks = Object.keys(x.doneDates || {}).sort(), ms = x.createdAt || (x.order > 1e12 ? x.order : 0), c = ms ? V.ymd(new Date(ms)) : null;
    const s = [c, ks[0]].filter(Boolean).sort()[0]; if (s) out[x.id] = s;
  }
  return out;
}
function weekStats(mon) {
  const td = todayStr(), end = V.addDays(mon, 6) < td ? V.addDays(mon, 6) : V.addDays(td, -1) < mon ? mon : td, X = xpDays(), H = habitList(), st = habitStarts();
  const r = { t: 0, f: 0, w: 0, pr: 0, m: 0, best: null, bestN: 0 }; let hd = 0, hn = 0;
  for (let d = mon; d <= end; d = V.addDays(d, 1)) {
    const o = X[d] || {}; r.t += o.t || 0; r.f += o.f || 0; r.w += o.w || 0; r.pr += o.pr || 0; hd += o.h || 0;
    for (const x of H) if (st[x.id] && st[x.id] <= d && hDue(x, d)) hn++;
    const n = (o.t || 0) + (o.h || 0); if (n > r.bestN) { r.bestN = n; r.best = d; }
  }
  for (const x of allTx()) if (x.k === 'out' && x.d >= mon && x.d <= end) r.m += x.p;
  r.hp = hn ? Math.round(hd / hn * 100) : null;
  return r;
}
function openWR() {
  const R = revWeek(), P = V.addDays(R, 7);
  S.wr = { step: 0, R, P, goals: ((S.me.weeks[P] || {}).goals || []).map(g => g.t).concat(['', '', '']).slice(0, 3), prep: wrPrepFirst(R) };
  S.rvPick = null; openSheet('wrev');
  if (S.wr.prep) { const W = S.wr; setTimeout(() => { if (S.wr === W && W.prep) { W.prep = 0; W.reveal = 1; if (S.sheet === 'wrev') renderSheet(); } }, reduceMo() ? 900 : 2700); }
}
function wrLeft() {
  const td = todayStr(), W = S.wr;
  return [...S.tasks.values()].filter(t => !t.repeat && !t.done && ((t.date && t.date < td) || (!t.date && t.week && t.week <= W.R)))
    .sort((a, b) => (a.date || a.week || '').localeCompare(b.date || b.week || ''));
}
const cmpN = (a, b, w) => a === b ? 'Same as the week before' : Math.abs(a - b) + ' ' + (a > b ? 'more' : w || 'fewer') + ' than the week before';
function wrHTML() {
  const W = S.wr; if (!W) return '';
  if (W.prep) return wrPrepHTML();
  const td = todayStr(), pl = W.P === V.mondayOf(td) ? 'This week' : 'Next week', steps = ['Your week', 'Leftovers', pl];
  let h = `<div class="sh-h">${W.step ? `<button class="ib" data-act="wr-back" aria-label="Back">${I.left}</button>` : ''}<h2 id="shTitle">Weekly review</h2>${xBtn}</div>` +
    `<div class="wr-st" aria-label="Step ${W.step + 1} of 3">${steps.map((s, i) => `<span class="${i === W.step ? 'on' : i < W.step ? 'dn' : ''}">${s}</span>`).join('')}</div>`;
  if (W.step === 0) {
    const a = weekStats(W.R), b = weekStats(V.addDays(W.R, -7)), cur = W.R === V.mondayOf(td);
    h += `<p class="sub">Week ${isoWeek(W.R)}: ${V.ddmm(W.R)} to ${V.ddmm(V.addDays(W.R, 6))}${cur ? ', so far' : ''}.</p><div class="wrs${W.reveal ? ' wr-reveal' : ''}">`; W.reveal = 0;
    h += `<div><b class="num">${a.t}</b><span>tasks done</span><small>${cmpN(a.t, b.t)}</small></div>`;
    h += `<div><b class="num">${hm(a.f)}</b><span>of focus</span><small>${a.f === b.f ? 'Same as the week before' : hm(Math.abs(a.f - b.f)) + (a.f > b.f ? ' more' : ' less') + ' than the week before'}</small></div>`;
    if (a.hp != null) h += `<div><b class="num">${a.hp}%</b><span>of habits ticked</span><small>${b.hp == null || a.hp === b.hp ? 'Same as the week before' : Math.abs(a.hp - b.hp) + ' points ' + (a.hp > b.hp ? 'higher' : 'lower') + ' than the week before'}</small></div>`;
    if (areaOn('gym')) h += `<div><b class="num">${a.w}</b><span>${a.w === 1 ? 'workout' : 'workouts'}</span><small>${cmpN(a.w, b.w)}</small></div>`;
    if (areaOn('money') && !mHid()) h += `<div><b class="num">${gbp(a.m, true)}</b><span>spent</span><small>${a.m === b.m ? 'Same as the week before' : gbp(Math.abs(a.m - b.m), true) + (a.m > b.m ? ' more' : ' less') + ' than the week before'}</small></div>`;
    h += '</div>';
    const hl = [];
    if (a.best) hl.push(`Best day: ${V.DAY_LONG[V.weekday(a.best)]}, with ${plural(a.bestN, 'thing')} ticked off.`);
    if (a.pr && areaOn('gym')) hl.push(`${plural(a.pr, 'new personal best')} in the gym.`);
    let bs = null; for (const x of habitList()) { const s = streaks(x, td).cur; if (s >= 3 && (!bs || s > bs.s)) bs = { x, s }; }
    if (bs) hl.push(`Longest habit streak: ${esc(bs.x.name)}, ${days(bs.s)}.`);
    h += `<div class="fld"><span class="lb">Highlights</span>${hl.length ? '<ul class="wr-hl">' + hl.map(x => `<li>${x}</li>`).join('') + '</ul>' : '<p class="muted">A quiet week. That’s fine: next week is a fresh start.</p>'}</div>`;
  } else if (W.step === 1) {
    const L = wrLeft();
    if (!L.length) h += '<div class="alldone"><b>Nothing left over</b>Every task up to now is done or has a date ahead.</div>';
    else {
      h += `<p class="sub">Unfinished tasks from this week and before. Choose where each one goes.</p><button class="btn wide" data-act="wr-allnext">Move all ${L.length} to ${pl.toLowerCase()}</button>`;
      h += L.map(t => { const Lk = look(t), from = t.date ? V.fmtDay(t.date) : whenLabel(null, t.week);
        return `<div class="rv" data-id="${esc(t.id)}"><div class="row" style="${tone(Lk.c)}"><span class="cap" aria-hidden="true">${ico(Lk.icon)}</span><div class="rt"><span class="ti">${esc(t.title)}</span><span class="meta"><span class="num">${esc(from)}</span></span></div>` +
          `<button class="tick" data-act="wr-done" aria-label="Mark done"><i>${I.check}</i></button></div><div class="seg">` +
          [['next', pl], ['pick', 'Pick a day'], ['none', 'No date'], ['del', 'Delete']].map(([v, l]) => `<button data-act="wr-mv" data-v="${v}"${v === 'del' ? ' class="d"' : ''} aria-pressed="${v === 'pick' && S.rvPick === t.id}">${l}</button>`).join('') +
          `</div>${S.rvPick === t.id ? calHTML(S.rvYm || W.P.slice(0, 7), null, 'wr-pick') : ''}</div>`; }).join('');
    }
  } else {
    const P = W.P, end = V.addDays(P, 7);
    h += `<p class="sub">Week ${isoWeek(P)}: ${V.ddmm(P)} to ${V.ddmm(V.addDays(P, 6))}.</p><div class="wr-days">`;
    for (let i = 0; i < 7; i++) {
      const d = V.addDays(P, i), L = itemsOn(d).filter(o => !o.done), f = L.find(o => o.start) || L[0];
      h += `<div class="wr-d"><b>${V.DAY_SHORT[V.weekday(d)]} ${V.ddmm(d)}</b><span>${L.length ? plural(L.length, 'task') + (f ? ' · ' + (f.start ? f.start + ' ' : '') + esc(f.t.title) : '') : '<span class="muted">Nothing yet</span>'}</span></div>`;
    }
    h += '</div>';
    const tray = trayFor(P).filter(o => !o.done).length; if (tray) h += `<p class="note-s">Plus ${plural(tray, 'task')} for the week with no day yet.</p>`;
    const dl = [...S.tasks.values()].filter(t => !t.done && t.deadline && t.deadline >= P && t.deadline < end);
    if (dl.length) h += `<div class="fld"><span class="lb">Deadlines</span>${dl.map(t => `<p class="brow"><span>${esc(t.title)}</span><b class="num">${V.DAY_SHORT[V.weekday(t.deadline)]} ${V.ddmm(t.deadline)}</b></p>`).join('')}</div>`;
    if (areaOn('money')) { const B = subsDue(P, end); if (B.length) h += `<div class="fld"><span class="lb">Payments</span>${B.map(x => `<p class="brow"><span>${esc(x.s.n)} · ${V.DAY_SHORT[V.weekday(x.d)]} ${V.ddmm(x.d)}</span><b class="num">${gbp(x.s.p)}</b></p>`).join('')}</div>`; }
    h += `<div class="fld"><span class="lb">Goals for ${pl.toLowerCase()}</span><p class="note-s">Up to three. They stay on Home all week so you can tick them off.</p>` +
      [0, 1, 2].map(i => `<input class="tin tsm wr-g" id="wr-g${i}" data-i="${i}" maxlength="80" aria-label="Goal ${i + 1}" placeholder="${['e.g. Finish the essay draft', 'e.g. Gym three times', 'e.g. Call grandma'][i]}" value="${esc(W.goals[i] || '')}">`).join('') + '</div>';
  }
  return h + `<div class="sh-f">${W.step ? '<button class="btn" data-act="wr-back">Back</button>' : ''}<span class="sp"></span>${W.step < 2 ? '<button class="btn pri" data-act="wr-next">Next</button>' : '<button class="btn pri" data-act="wr-finish">Finish review</button>'}</div>`;
}
function wrMove(id, v, date) {
  const t0 = S.tasks.get(id), W = S.wr; if (!t0 || !W) return;
  const t = clone(t0);
  if (v === 'del') { removeTask(id); toast('Deleted', () => putTask(clone(t0))); }
  else {
    if (v === 'next') Object.assign(t, { date: null, start: null, week: W.P });
    if (v === 'date') Object.assign(t, { date, week: null });
    if (v === 'none') Object.assign(t, { date: null, week: null, start: null });
    putTask(t);
  }
  S.rvPick = null; renderSheet();
}
function wrFinish() {
  const W = S.wr; if (!W) return;
  const old = (S.me.weeks[W.P] || {}).goals || [];
  const goals = W.goals.map(s => String(s || '').trim()).filter(Boolean).slice(0, 3).map(t => ({ t, done: !!(old.find(g => g.t === t) || {}).done }));
  saveMe({ weeks: { [W.R]: { done: Date.now() }, [W.P]: { goals } } });
  S.wr = null; closeSheet(); toast('Weekly review done · +50 energy');
}

/* ---------- insights: patterns between areas, never causes ---------- */
function dayRows(n = 56) {
  const td = todayStr(), X = xpDays(), H = habitList(), st = habitStarts(), sp = {};
  for (const t of allTx()) if (t.k === 'out') sp[t.d] = (sp[t.d] || 0) + t.p;
  const rows = [];
  for (let i = n; i >= 1; i--) {
    const d = V.addDays(td, -i), o = X[d] || {}; let hn = 0, h = 0;
    for (const x of H) if (!hWk(x) && st[x.id] && st[x.id] <= d && hDue(x, d)) { hn++; if ((x.doneDates || {})[d]) h++; }
    rows.push({ d, wd: V.weekday(d), t: o.t || 0, h, hn, f: o.f || 0, w: o.w || 0, m: sp[d] || 0, br: o.br || 0, any: !!X[d] || !!sp[d] });
  }
  const f = rows.findIndex(r => r.any); return f < 0 ? [] : rows.slice(f);
}
const WDS = ['', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'];
const one = x => (Math.round(x * 10) / 10).toString();
function vizCmp(rows, col) {
  const mx = Math.max(...rows.map(r => r[1]), 0) || 1;
  return `<div class="iv-c" style="${col ? tone(col) : '--tc:var(--acc)'}">` + rows.map(([l, v, t, c], i) => `<div class="ivc${i ? '' : ' a'}"${c ? ` style="${tone(c)}"` : ''}><span class="ivl">${esc(l)}</span><span class="ivb"><i style="width:${Math.max(2, Math.round(v / mx * 100))}%"></i></span><b class="num">${t}</b></div>`).join('') + '</div>';
}
function vizDays(vals, col, fmt) {
  const mx = Math.max(...vals) || 1, hi = vals.indexOf(Math.max(...vals));
  return `<div class="iv-d" style="${col ? tone(col) : '--tc:var(--acc)'}">` + vals.map((v, i) => `<div class="ivd${i === hi && v ? ' hi' : ''}"><em class="num">${fmt(v)}</em><i style="height:${Math.max(3, Math.round(v / mx * 56))}px"></i><span>${V.DAY_SHORT[i + 1].slice(0, 1)}</span></div>`).join('') + '</div>';
}
function vizWeeks(W, col, fmt) {
  const mx = Math.max(...W.map(w => w[1])) || 1;
  return `<div class="iv-d iv-w" style="${col ? tone(col) : '--tc:var(--acc)'}">` + W.map(([m, v], i) => `<div class="ivd${i === W.length - 1 ? ' hi' : ''}"><em class="num">${fmt(v)}</em><i style="height:${Math.max(3, Math.round(v / mx * 56))}px"></i><span>${i ? '' : 'Wk '}${isoWeek(m)}</span></div>`).join('') + '</div>';
}
let INC = null, INT = 0;
function insights() {
  if (INC) return INC;
  const R = dayRows(56), out = [], td = todayStr(), avg = (L, f) => L.length ? L.reduce((a, r) => a + f(r), 0) / L.length : 0;
  if (areaOn('gym')) {
    const A = R.filter(r => r.w), B = R.filter(r => !r.w);
    if (A.length >= 3 && B.length >= 3 && R.some(r => r.f)) {
      const a = Math.round(avg(A, r => r.f)), b = Math.round(avg(B, r => r.f)), d = a - b;
      out.push({ cross: true, title: 'Gym and focus', text: Math.abs(d) < 5 ? `You focus about the same on gym days and other days, around ${hm(Math.round((a + b) / 2))}.` : `On days you work out, you focus ${hm(Math.abs(d))} ${d > 0 ? 'more' : 'less'} on average: ${hm(a)}, against ${hm(b)} on other days.`,
        viz: vizCmp([['Gym days', a, hm(a)], ['Other days', b, hm(b)]], COLORS.sky) });
    }
  }
  { const L = R.filter(r => r.hn), A = L.filter(r => r.h >= r.hn), B = L.filter(r => r.h < r.hn);
    if (A.length >= 3 && B.length >= 3 && L.some(r => r.t)) {
      const a = avg(A, r => r.t), b = avg(B, r => r.t);
      out.push({ cross: true, title: 'Habits and tasks', text: Math.abs(a - b) < 0.3 ? `You finish about the same number of tasks whether or not every habit gets ticked, around ${one((a + b) / 2)} a day.` : `On days you tick off every habit, you finish ${one(a)} tasks on average, against ${one(b)} on other days.`,
        viz: vizCmp([['All habits done', a, one(a)], ['Other days', b, one(b)]], COLORS.sage) });
    } }
  if (areaOn('sleep')) {
    const A = [], B = []; for (let i = 0; i < R.length - 1; i++) (R[i].br ? A : B).push(R[i + 1]);
    if (A.length >= 3 && B.length >= 3 && R.some(r => r.t)) {
      const a = avg(A, r => r.t), b = avg(B, r => r.t);
      out.push({ cross: true, title: 'Winding down', text: Math.abs(a - b) < 0.3 ? `The day after you use a sleep sound or breathing, you finish about as many tasks as usual (around ${one((a + b) / 2)}).` : `The day after you use a sleep sound or breathing, you finish ${one(a)} tasks on average, against ${one(b)} after other days.`,
        viz: vizCmp([['After winding down', a, one(a)], ['Other days', b, one(b)]], COLORS.lav) });
    }
  }
  if (R.length >= 14 && R.reduce((a, r) => a + r.t, 0) >= 10) {
    const by = [1, 2, 3, 4, 5, 6, 7].map(w => avg(R.filter(r => r.wd === w), r => r.t)), hi = by.indexOf(Math.max(...by)), lo = by.indexOf(Math.min(...by));
    out.push({ title: 'Your busiest day', text: `You get the most done on ${WDS[hi + 1]}: ${one(by[hi])} tasks on average. ${WDS[lo + 1]} are the quietest (${one(by[lo])}).`, viz: vizDays(by, null, one) });
  }
  { const st = habitStarts(), from30 = V.addDays(td, -30);
    const L = habitList().map(x => { if (!st[x.id]) return null; const from = st[x.id] > from30 ? st[x.id] : from30; let n = 0, k = 0;
      for (let d = from; d < td; d = V.addDays(d, 1)) { if (!hDue(x, d)) continue; n++; if ((x.doneDates || {})[d]) k++; } return n >= 7 ? { x, p: k / n } : null; }).filter(Boolean).sort((a, b) => b.p - a.p);
    if (L.length) out.push({ title: 'Habit consistency', text: `Most steady over the last 30 days: ${esc(L[0].x.name)}, on ${Math.round(L[0].p * 100)}% of days.`,
      viz: vizCmp(L.slice(0, 6).map(o => [o.x.name, o.p, Math.round(o.p * 100) + '%', look({ title: o.x.name, color: o.x.color, icon: o.x.icon }).c]), COLORS.sage) }); }
  const weeks = f => { const mon = V.mondayOf(td), W = []; for (let i = 7; i >= 0; i--) { const m = V.addDays(mon, -7 * i); let s = 0; for (let j = 0; j < 7; j++) s += f(V.addDays(m, j)); W.push([m, s]); } return W; };
  const wavg = W => { const s = W.findIndex(w => w[1] > 0), done = s < 0 ? [] : W.slice(s, -1); return done.length ? done.reduce((a, w) => a + w[1], 0) / done.length : null; };
  { const F = (S.flog && S.flog.days) || {}, W = weeks(d => Object.values(F[d] || {}).reduce((a, b) => a + (+b || 0), 0));
    if (W.reduce((a, w) => a + w[1], 0) >= 60) { const av = wavg(W);
      out.push({ title: 'Focus each week', text: `This week so far: ${hm(W[7][1])}.` + (av != null ? ` Your weekly average before this: ${hm(Math.round(av))}.` : ''), viz: vizWeeks(W, COLORS.rose, v => v >= 60 ? Math.round(v / 60) + 'h' : v ? v + 'm' : '') }); } }
  if (areaOn('gym')) { const by = {}; for (const w of workouts()) { const d = V.ymd(new Date(w.s)); by[d] = (by[d] || 0) + 1; }
    const W = weeks(d => by[d] || 0); if (W.reduce((a, w) => a + w[1], 0) >= 2) { const av = wavg(W);
      out.push({ title: 'Workouts each week', text: `${plural(W[7][1], 'workout')} this week so far.` + (av != null ? ` Before this you averaged ${one(av)} a week.` : ''), viz: vizWeeks(W, COLORS.sky, v => v || '') }); } }
  if (areaOn('money') && !mHid()) {
    const T = allTx().filter(t => t.k === 'out'), first = T.length ? T[T.length - 1].d : null;
    const M = first ? R.filter(r => r.d >= first) : [];
    if (M.length >= 14 && new Set(T.map(t => t.d)).size >= 10) {
      const by = [1, 2, 3, 4, 5, 6, 7].map(w => avg(M.filter(r => r.wd === w), r => r.m)), hi = by.indexOf(Math.max(...by)), lo = by.indexOf(Math.min(...by));
      out.push({ title: 'Spending by day', text: `You spend the most on ${WDS[hi + 1]}: ${gbp(Math.round(by[hi]))} on average. ${WDS[lo + 1]} are the cheapest (${gbp(Math.round(by[lo]))}).`, viz: vizDays(by, COLORS.mint, p => gbp(Math.round(p), true)) });
    }
    const ym = td.slice(0, 7), pm = shiftMonth(ym, -1), day = td.slice(8), a = T.filter(t => t.d.startsWith(ym)), b = T.filter(t => t.d.startsWith(pm) && t.d.slice(8) <= day);
    if (a.length && T.some(t => t.d.startsWith(pm))) {
      const sa = a.reduce((s, t) => s + t.p, 0), sb = b.reduce((s, t) => s + t.p, 0), cats = {};
      for (const t of a) cats[t.c] = (cats[t.c] || 0) + t.p;
      const top = Object.entries(cats).sort((x, y) => y[1] - x[1])[0], mn = m => V.MONTH_LONG[+m.slice(5) - 1].slice(0, 3);
      out.push({ title: 'This month so far', text: `You’ve spent ${gbp(sa)} so far this month, ${sa === sb ? 'the same as' : gbp(Math.abs(sa - sb)) + (sa < sb ? ' less than' : ' more than')} by this point last month.` + (top ? ` Most of it went on ${mcat(top[0]).n.toLowerCase()} (${gbp(top[1])}).` : ''),
        viz: vizCmp([[mn(ym), sa, gbp(sa, true)], [mn(pm) + ' by now', sb, gbp(sb, true)]], COLORS.mint) });
    }
  }
  sleepInsights(out); hobbyInsights(out); INC = out; INT = Date.now(); return out;
}
function insightsHTML() {
  const L = insights();
  let h = '<p class="ins-n">Patterns from your last 8 weeks. They show what tends to go together, not what causes what.</p>';
  if (!L.length) h += '<div class="card empty-c"><h2 class="ch">Not enough yet</h2><p>Keep ticking tasks and habits, focusing and logging for a couple of weeks. Patterns between areas show up here as soon as there’s enough to compare.</p></div>';
  return h + '<div class="ins-g">' + L.map(x => `<div class="card ins"><h2 class="ch">${esc(x.title)}</h2><p>${x.text}</p>${x.viz}</div>`).join('') + '</div>';
}

/* ---------- Life hub: the extra places ---------- */
function hubMore() {
  const P = petInfo(), row = (v, ic, col, t, s) => `<button class="mrow" data-act="${v === 'wrev' ? 'wr-open' : v === 'year' ? 'h-year' : v === 'drafts' ? 'dr-open' : v === 'wx' ? 'wx-open' : 'life-go'}" data-v="${v}" style="${col}"><span class="cap">${ic}</span><span class="rt"><b>${t}</b><small>${s}</small></span>${I.chev}</button>`;
  return '<div class="card hubm">' +
    row('review', hico('review'), tone(COLORS.peri), 'Review', reviewDueW() ? 'Your weekly review is ready' : 'Your week, patterns between areas, and the year in squares') +
    row('pet', hico('paw'), tone(COLORS.butter), esc(petName()), `Your companion · Level ${P.lvl} · ${P.stage}`) +
    row('drafts', hico('tray'), tone(COLORS.peach), T2('Draft inbox', 'Черновики'), draftList().length ? T2(`${plural(draftList().length, 'draft')} waiting for you`, `Ждут тебя: ${draftList().length}`) : T2('Paste an email or a deadline to find its dates', 'Вставь письмо или дедлайн, чтобы найти даты')) +
    row('wx', hico('sun'), tone(COLORS.sky), T2('Weather and what to wear', 'Погода и что надеть'), T2('The next 24 hours, hour by hour', 'Следующие 24 часа по часам')) + '</div>';
}

/* ---------- year in pixels: everything, or one area ---------- */
const YMET = [['all', 'Everything', 'var(--acc)'], ['tasks', 'Tasks', 'var(--acc)'], ['habits', 'Habits', COLORS.sage], ['focus', 'Focus', COLORS.rose], ['gym', 'Gym', COLORS.sky, 'gym'], ['money', 'Spending', COLORS.mint, 'money']];
const ymetList = () => YMET.filter(m => !m[3] || (areaOn(m[3]) && !(m[3] === 'money' && mHid())));
const ymetSeg = k => `<div class="ymet" role="group" aria-label="What the squares show">${ymetList().map(([v, l]) => `<button class="chip" data-act="ymet" data-v="${v}" aria-pressed="${v === k}">${l}</button>`).join('')}</div>`;
function yearMetric(k0) {
  const k = ymetList().some(m => m[0] === k0) ? k0 : 'all', X = xpDays(), D = {}, col = YMET.find(m => m[0] === k)[2];
  const base = { k, col };
  if (k === 'tasks') { for (const d in X) if (X[d].t) D[d] = X[d].t; return Object.assign(base, { D, lvl: n => !n ? 0 : n < 2 ? 1 : n < 4 ? 2 : n < 7 ? 3 : 4, say: n => plural(n, 'task') + ' done', sum: (y, t, c, b) => t ? `<b class="num">${t}</b> tasks done in ${y}. Best day: ${V.fmtDay(b)}, with ${D[b]}.` : `No tasks ticked in ${y} yet.` }); }
  if (k === 'habits') { const H = habitList(), st = habitStarts();
    for (const d in X) if (X[d].h) { const n = H.filter(x => st[x.id] && st[x.id] <= d && hDue(x, d)).length; if (n) D[d] = Math.round(Math.min(1, X[d].h / n) * 100); }
    return Object.assign(base, { D, lvl: n => !n ? 0 : n < 34 ? 1 : n < 67 ? 2 : n < 100 ? 3 : 4, say: n => n + '% of habits', sum: (y, t, c) => c ? `<b class="num">${Object.values(D).filter(v => v >= 100).length}</b> days in ${y} with every habit ticked, out of ${days(c)} with at least one.` : `No habits ticked in ${y} yet.` }); }
  if (k === 'focus') { for (const d in X) if (X[d].f) D[d] = X[d].f; return Object.assign(base, { D, lvl: n => !n ? 0 : n < 30 ? 1 : n < 60 ? 2 : n < 120 ? 3 : 4, say: n => hm(n) + ' of focus', sum: (y, t, c, b) => t ? `<b class="num">${hm(t)}</b> of focus in ${y}. Longest day: ${V.fmtDay(b)}, ${hm(D[b])}.` : `No focus sessions in ${y} yet.` }); }
  if (k === 'gym') { for (const d in X) if (X[d].w) D[d] = X[d].w; return Object.assign(base, { D, lvl: n => n ? 4 : 0, say: n => n ? plural(n, 'workout') : 'no workout', sum: (y, t) => t ? `<b class="num">${t}</b> ${t === 1 ? 'workout' : 'workouts'} in ${y}.` : `No workouts logged in ${y} yet.` }); }
  if (k === 'money') { for (const t of allTx()) if (t.k === 'out') D[t.d] = (D[t.d] || 0) + t.p;
    const v = Object.values(D).sort((a, b) => a - b), q = p => v.length ? v[Math.min(v.length - 1, Math.floor(v.length * p))] : 0, q1 = q(.25), q2 = q(.5), q3 = q(.75);
    return Object.assign(base, { D, lvl: n => !n ? 0 : n <= q1 ? 1 : n <= q2 ? 2 : n <= q3 ? 3 : 4, say: n => gbp(n) + ' spent', sum: (y, t, c) => t ? `<b class="num">${gbp(t, true)}</b> spent in ${y}, on ${days(c)}. Darker squares are bigger spending days.` : `No spending logged in ${y} yet.` }); }
  for (const d in X) if (X[d].xp) D[d] = X[d].xp;
  return Object.assign(base, { D, lvl: n => !n ? 0 : n < 30 ? 1 : n < 80 ? 2 : n < 150 ? 3 : 4, say: n => n + ' energy', sum: (y, t, c) => t ? `<b class="num">${t.toLocaleString('en-GB')}</b> energy earned in ${y}, across ${days(c)}. Each square mixes tasks, habits, focus, workouts and more.` : `Nothing yet in ${y}. Every task, habit, focus session or workout lights up its day here.` });
}

/* ---------- search everything ---------- */
const NAVS = [['home', 'Home', 'home dashboard start главная', 'home'], ['day', 'Today', 'today day timeline plan сегодня день', 'list'], ['week', 'This week', 'week неделя', 'cal'], ['month', 'Month', 'month calendar месяц календарь', 'cal'],
  ['year', 'Year in pixels', 'year pixels heatmap год', 'pix'], ['focus', 'Focus', 'focus timer pomodoro stopwatch study фокус таймер учеба', 'timer'], ['money', 'Money', 'money spending budget bank subscriptions bills деньги расходы траты бюджет подписки', 'pound', 'money'],
  ['shop', 'Shopping list', 'shopping shop groceries list покупки продукты список магазин', 'cart', 'shop'], ['gym', 'Gym', 'gym workout exercise lift weights спортзал тренировка зал', 'gym', 'gym'], ['sleep', 'Sleep and alarms', 'sleep alarm alarms wake bed bedtime wind breathing sounds insomnia diary сон будильник будильники', 'rest', 'sleep'],
  ['insights', 'Insights', 'insights patterns stats статистика', 'bulb'], ['wrev', 'Weekly review', 'weekly review goals обзор итоги', 'review'], ['pet', 'Companion', 'companion pet creature energy level питомец', 'paw'],
  ['habits', 'Habits', 'habits habit streak привычки', 'check'], ['routines', 'Routines', 'routines routine распорядок', 'list'], ['settings', 'Settings', 'settings preferences theme colours colors export backup import настройки', 'dots'],
  ['drafts', 'Draft inbox', 'inbox drafts draft email paste deadline черновики письмо почта', 'tray'], ['wx', 'Weather', 'weather rain outfit wear umbrella погода дождь одежда зонт', 'sun'], ['steps', 'Steps', 'steps walk шаги', 'shoe'],
  ['hedit', 'Edit Home', 'edit home customise customize cards layout areas изменить главную', 'edit']];
function searchHint() { return '<p class="empty">Search tasks, notes, spending, subscriptions, shopping, workouts, exercises and habits. Type a screen’s name, like Sleep or Settings, to jump there.</p>'; }
function searchMore(raw) {
  const q = yo(raw), has = s => yo(s).includes(q), H = [];
  const nav = NAVS.filter(n => (!n[4] || areaOn(n[4])) && (yo(n[1]).includes(q) || (q.length >= 2 && n[2].split(' ').some(w => w.startsWith(q)))));
  const navH = nav.length ? '<div class="gonav">' + nav.map(n => `<button class="chip" data-act="sr-go" data-v="${n[0]}">${n[3] === 'check' ? CHECK : n[3] === 'cal' ? I.cal : n[3] === 'list' ? I.list : hico(n[3])}${n[1]}</button>`).join('') + '</div>' : '';
  const grp = (t, rows) => { if (rows.length) H.push(`<h3 class="sgh">${t} <span class="n">${rows.length}</span></h3>` + rows.slice(0, 25).join('')); };
  const row = (attrs, col, ic, t, s, amt) => `<button class="mrow" ${attrs} style="${col}"><span class="cap">${ic}</span><span class="rt"><b>${esc(t)}</b>${s ? `<small>${s}</small>` : ''}</span>${amt ? `<span class="amt num">${amt}</span>` : ''}</button>`;
  grp('Habits and routines', habitList().filter(x => has(x.name)).map(x => { const L = look({ title: x.name, color: x.color, icon: x.icon }), s = streaks(x, todayStr()); return row('data-act="habits"', tone(L.c), ico(L.icon), x.name, 'Daily habit' + (s.cur ? ' · ' + days(s.cur) + ' streak' : '')); })
    .concat(routineList().filter(r => has(r.name) || (r.steps || []).some(st => has(st.text))).map(r => { const L = look({ title: r.name, color: r.color, icon: r.icon }); return row(`data-act="sr-rt" data-rid="${esc(r.id)}"`, tone(L.c), ico(L.icon), r.name, 'Routine · ' + esc(routineMeta(r))); })));
  if (areaOn('money') && !mHid()) {
    const num = q.replace(/[£\s]/g, ''), isNum = /^\d+(\.\d{1,2})?$/.test(num);
    grp('Spending', allTx().filter(t => has(t.n) || has(mcat(t.k === 'in' ? 'in' : t.c).n) || (isNum && (t.p / 100).toFixed(2).startsWith(num))).map(t => { const c = mcat(t.k === 'in' ? 'in' : t.c);
      return row(`data-act="m-edit" data-tid="${esc(t.id)}"`, tone(COLORS[c.c]), lico(c.i), t.n || c.n, V.fmtDay(t.d) + (t.n ? ' · ' + c.n : ''), (t.k === 'in' ? '+' : '') + gbp(t.p)); }));
    grp('Subscriptions', subList().filter(s => has(s.n)).map(s => row(`data-act="sub-edit" data-sid="${esc(s.id)}"`, tone(COLORS.peri), lico('rep'), s.n, 'Next: ' + V.fmtDay(s.next), gbp(s.p))));
  }
  if (areaOn('shop')) {
    const on = shopItems().filter(i => has(i.n)), keys = new Set(shopItems().filter(i => !i.done).map(i => skey(i.n)));
    const past = kept(S.shop && S.shop.hist).map(([, x]) => x).filter(x => x.n && has(x.n) && !keys.has(skey(x.n))).sort((a, b) => (b.k || 0) - (a.k || 0));
    grp('Shopping', on.map(i => row('data-act="sr-go" data-v="shop"', tone(COLORS.peach), lico('cart'), i.n, i.done ? 'In the trolley' : 'On your list'))
      .concat(past.map(x => row(`data-act="sr-shopadd" data-n="${esc(x.n)}"`, tone(COLORS.peach), lico('plus'), x.n, 'Bought ' + plural(x.k || 1, 'time') + ' before · tap to add it to the list'))));
  }
  if (areaOn('gym')) {
    const W = workouts();
    const ex = allEx().filter(e => has(e.n)).map(e => { const h = exHistory(e.id); if (!h.length) return null; const B = exBest(e.id);
      return row(`data-act="g-view" data-wid="${esc(h[0].w.id)}" data-m="${esc(h[0].w.m)}"`, tone(COLORS.sky), lico('gym'), e.n, 'Last: ' + V.fmtDay(V.ymd(new Date(h[0].w.s))) + (B.set ? ' · best ' + esc(fmtSet(e.id, B.set)) : '')); }).filter(Boolean);
    grp('Gym', ex.concat(W.filter(w => has(w.n)).map(w => row(`data-act="g-view" data-wid="${esc(w.id)}" data-m="${esc(w.m)}"`, tone(COLORS.sky), lico('gym'), w.n || 'Workout', V.fmtDay(V.ymd(new Date(w.s))) + ' · ' + hm(Math.max(1, Math.round(((w.e || w.s) - w.s) / 60000))))))
      .concat(planList().filter(p => has(p.n)).map(p => row(`data-act="g-plan-edit" data-pid="${esc(p.id)}"`, tone(COLORS.sky), lico('gym'), p.n, 'Saved workout · ' + plural((p.ex || []).length, 'exercise')))));
  }
  return [navH, H.join('')];
}
function srGo(v) {
  closeSheet();
  if (v === 'home') return tabGo('home');
  if (isCal(v)) return go(v, todayStr());
  if (v === 'focus') return go('focus');
  if (v === 'wrev') return openWR();
  if (['habits', 'routines', 'settings', 'hedit', 'drafts', 'wx', 'steps', 'hob'].includes(v)) return openSheet(v);
  lifeGo(v);
}

/* ---------- clicks, typing, the clock ---------- */
function homeAct(act, b) {
  const v = b && b.dataset ? b.dataset.v : undefined, td = todayStr();
  switch (act) {
    case 'plus': if (S.adding) qaShut(); else openAdd(); break;
    case 'qt': qtPick(v); break;
    case 'calv': calGo(v); break;
    case 'gl': glGo(v); break;
    case 'hm-plan': saveMe({ days: { [td]: { plan: Date.now() } } }); toast('Day planned · +10 energy'); break;
    case 'hm-close': saveMe({ days: { [td]: { close: Date.now() } } }); toast('Done for the day · +10 energy. Sleep well.'); break;
    case 'hm-movetoday': { const L = leftovers(); if (L.length) moveAll(L, td, 'Moved ' + plural(L.length, 'task') + ' to today'); break; }
    case 'hm-movetom': { const L = reviewCandidates(); if (L.length) moveAll(L, V.addDays(td, 1), 'Moved ' + plural(L.length, 'task') + ' to tomorrow'); break; }
    case 'hm-sort': openSheet('review'); break;
    case 'hm-openday': go('day', td); break;
    case 'hm-tomorrow': go('day', V.addDays(td, 1)); break;
    case 'hm-wind': lifeGo('sleep'); break;
    case 'hm-week': go('week', td); break;
    case 'h-edit': openSheet('hedit'); break;
    case 'h-year': go('year', td); break;
    case 'he-mv': { const C = homeCfg(), i = C.order.indexOf(v), j = i + (+b.dataset.d); if (i < 0 || j < 0 || j >= C.order.length) break; [C.order[i], C.order[j]] = [C.order[j], C.order[i]]; setHome({ order: C.order }); break; }
    case 'he-chip': { const C = homeCfg(), on = C.chips.includes(v); if (!on && C.chips.length >= 6) { toast('Up to 6. Turn one off first.'); break; } setHome({ chips: on ? C.chips.filter(k => k !== v) : C.chips.concat(v) }); break; }
    case 'he-reset': S.settings.home = { order: HCARDS.map(c => c[0]), hide: {}, chips: DEFCHIPS.slice() }; saveSettings(); render(); renderSheet(); toast('Home layout reset'); break;
    case 'hg-tick': { const w = b.dataset.w, G = clone((S.me.weeks[w] || {}).goals || []), i = +b.dataset.i; if (!G[i]) break; G[i].done = !G[i].done; saveMe({ weeks: { [w]: { goals: G } } }); break; }
    case 'wr-open': openWR(); break;
    case 'wr-next': if (S.wr) { S.wr.step = Math.min(2, S.wr.step + 1); S.rvPick = null; $('#sheet').scrollTop = 0; renderSheet(); } break;
    case 'wr-back': if (S.wr) { S.wr.step = Math.max(0, S.wr.step - 1); S.rvPick = null; renderSheet(); } break;
    case 'wr-finish': wrFinish(); break;
    case 'wr-allnext': { const L = wrLeft(), W = S.wr, old = L.map(t => clone(t)); putTasks(L.map(t => Object.assign(clone(t), { date: null, start: null, week: W.P }))); toast('Moved ' + plural(L.length, 'task'), () => putTasks(old)); renderSheet(); break; }
    case 'wr-mv': { const id = b.closest('[data-id]').dataset.id; if (v === 'pick') { S.rvPick = S.rvPick === id ? null : id; S.rvYm = S.wr.P.slice(0, 7); renderSheet(); } else wrMove(id, v); break; }
    case 'wr-pick': wrMove(b.closest('[data-id]').dataset.id, 'date', b.dataset.d); break;
    case 'wr-done': toggleDone(b.closest('[data-id]').dataset.id, null); renderSheet(); break;
    case 'ymet': S.ymet = v; try { localStorage.setItem('vasek.ymet', v); } catch (_) {} render(); break;
    case 'sr-go': srGo(v); break;
    case 'sr-rt': { const r = S.routines.get(b.dataset.rid); if (r) openRoutine(r); break; }
    case 'sr-shopadd': { const n = shopAdd([{ n: b.dataset.n, q: 1 }]); toast(n ? 'Added ' + b.dataset.n + ' to the list' : 'Already on your list'); const r = $('#s-res'); if (r) r.innerHTML = searchResults(); break; }
    default: return false;
  }
  return true;
}
function homeInput(e) {
  const t = e.target;
  if (t.classList && t.classList.contains('wr-g') && S.wr) { S.wr.goals[+t.dataset.i] = t.value; return true; }
  return false;
}
function homeChange(e) {
  const t = e.target;
  if (t.dataset && t.dataset.area) { S.settings.areas = Object.assign({}, S.settings.areas, { [t.dataset.area]: t.checked }); if (t.checked) delete S.settings.areas[t.dataset.area]; saveSettings(); render(); renderSheet(); qaSync(); return true; }
  if (t.dataset && t.dataset.hcard) { const C = homeCfg(); if (t.checked) delete C.hide[t.dataset.hcard]; else C.hide[t.dataset.hcard] = true; setHome({ hide: C.hide }); return true; }
  if (t.id === 'pet-name') { S.settings.comp = Object.assign({}, S.settings.comp, { name: t.value.trim().slice(0, 40) }); saveSettings(); render(); return true; }
  return false;
}
