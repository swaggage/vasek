/* ---------- Dingus app ----------
   Data (private to the signed-in viewer, synced by the artifact's db):
   data/users/<uid>/planner            { schema:1, settings:{ reviewTime:"21:00" } }
   data/users/<uid>/planner/tasks/<id> { title, notes, date:"YYYY-MM-DD"|null, week:"YYYY-MM-DD"(Monday)|null,
       start:"HH:MM"|null, duration:minutes|null, repeat:null|{type:"daily"|"weekly"|"weekdays"|"monthly", days?:[1-7], day?:1-31},
       priority:"high"|"medium"|"low", subtasks:[{id,text,done}], done, doneAt, doneDates:{date:true}, overrides:{date:{start,duration}},
       deadline:"YYYY-MM-DD"|null (due date, separate from the planned day), evening:true|false (untimed, for this evening),
       createdAt, updatedAt }
   data/users/<uid>/planner/habits/<id>   { name, color, icon, order, doneDates:{date:true}, createdAt, updatedAt }
   data/users/<uid>/planner/routines/<id> { name, steps:[{id,text}], start:"HH:MM"|null, duration|null, color, icon, order, createdAt, updatedAt }
       A routine is a saved checklist (e.g. "Morning routine": shower, creatine, skincare). Adding it to a day makes one task with those steps. */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const todayStr = () => V.ymd(new Date());
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const newId = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const isTouch = window.matchMedia && matchMedia('(pointer: coarse)').matches;
const snap15 = m => Math.round(m / 15) * 15;
const MINH = 22; // smallest block height on the timeline (px)
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const I = {
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  rep: '<svg class="i" viewBox="0 0 24 24"><path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h16"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/></svg>',
  list: '<svg class="i" viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/></svg>',
  note: '<svg class="i" viewBox="0 0 24 24"><path d="M6 4h12v16H6zM9 9h6M9 13h6M9 17h3"/></svg>',
  cal: '<svg class="i" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  clock: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>',
  flag: '<svg class="i" viewBox="0 0 24 24"><path d="M6 21V4h11l-2 4 2 4H6"/></svg>',
  chev: '<svg class="i" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
  left: '<svg class="i" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  up: '<svg class="i" viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg>',
  x: '<svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  ok: '<svg class="i" viewBox="0 0 24 24" style="width:14px;height:14px"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  due: '<svg class="i" viewBox="0 0 24 24"><path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/></svg>',
  moon: '<svg class="i" viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg>',
  search: '<svg class="i" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
};

/* Task colours (bright enough to read as solid slabs on the dark ground) and icons, picked from the title unless chosen */
const COLORS = { peri: '#8FA3FF', sky: '#5EC4FF', mint: '#4FE0A8', sage: '#B9DD6A', butter: '#FFD35C', peach: '#FF8F5C', rose: '#FF7DB2', lav: '#B996FF' };
const ICONS = {
  gym: 'M6 7v10M18 7v10M3 9.5v5M21 9.5v5M6 12h12',
  move: 'M3 12h4l3 7 4-14 3 7h4',
  food: 'M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 21V3c-2.2 0-3.5 2.5-3.5 6S15 13 17 13',
  shop: 'M5 8h14l-1.2 12H6.2L5 8zM9 8V6.5a3 3 0 0 1 6 0V8',
  study: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5',
  work: 'M4 6h16v10H4zM2 19h20',
  social: 'M4 5h16v11H10l-6 4z',
  home: 'M4 11l8-7 8 7v9H4zM10 20v-5h4v5',
  rest: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  health: 'M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z',
  money: 'M3 7h18v10H3zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM6.5 12h.01M17.5 12h.01',
  travel: 'M3 12.5l18-8-6.5 16-2.8-6.2z',
  music: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3zM20 16a3 3 0 1 1-3-3 3 3 0 0 1 3 3z',
  spark: 'M12 3v5M12 16v5M3 12h5M16 12h5M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18',
};
const CAT = [
  ['gym', 'mint', 'gym workout lift lifting weights upper lower legs push pull chest arms back abs'],
  ['move', 'mint', 'run running jog walk swim cycle bike football sport yoga stretch tennis hike exercise climb'],
  ['food', 'peach', 'cook cooking dinner lunch breakfast eat meal spaghetti pasta food bake recipe snack brunch'],
  ['shop', 'butter', 'buy shop shopping groceries grocery order jeans clothes jacket return'],
  ['study', 'peri', 'study read reading math maths revise revision homework essay lecture class exam assignment learn seminar notes coursework'],
  ['work', 'sky', 'work code coding email emails project report cv apply application job shift'],
  ['social', 'lav', 'call meet friend friends party mum dad mom text date family birthday visit'],
  ['home', 'sage', 'clean tidy laundry wash chores hoover dishes bins cleaning room'],
  ['rest', 'lav', 'sleep nap bed rest relax meditate'],
  ['health', 'rose', 'doctor dentist gp pharmacy appointment medicine skincare shower physio water drink creatine vitamin vitamins supplement supplements protein'],
  ['money', 'butter', 'pay rent bill bills bank budget money invoice'],
  ['travel', 'sky', 'train bus travel flight trip drive uber station airport'],
  ['music', 'rose', 'music guitar piano practice sing band'],
].map(([i, c, w]) => [i, c, new Set(w.split(' '))]);
/* Russian words change their endings (картошка, картошки, картошку), so Russian keywords are stems: a Cyrillic word
   matches a stem it starts with (stems of 3 letters only match short words, so сыр doesn't catch сырники). */
const yo = s => String(s || '').toLowerCase().replace(/ё/g, 'е');
const cyr = w => /[а-я]/.test(w);
const ruSet = s => new Set(s.split(' ').filter(Boolean));
const ruHit = (set, w) => { for (const st of set) if (w === st || (w.startsWith(st) && (st.length >= 4 || w.length <= st.length + 2))) return true; return false; };
const RU_CAT = {
  gym: 'спортзал зал тренировк качалк жим присед штанг гантел пресс', move: 'бег пробежк прогулк гулять ходьб плаван бассейн велосипед футбол йог растяжк спорт теннис',
  food: 'приготов готовить обед ужин завтрак поесть еда рецепт испечь перекус', shop: 'купить купи магазин покупк заказ одежд вернуть',
  study: 'учеб учить читать чтение математ домашк эссе лекци пар семинар экзамен зачет курсов конспект занят повтор', work: 'работ код письм почт проект отчет резюме собеседован смен',
  social: 'позвонить звонок встреч встретит друг друз вечеринк мам пап маме папе семь день рожден свидани навестит', home: 'убрат уборк стирк стират помыть посуд пылесос мусор комнат',
  rest: 'спать сон отдых отдохнут медитац вздремн', health: 'врач стоматолог аптек лекарств таблетк душ вода воды витамин протеин креатин запис',
  money: 'оплатить заплатить аренд счет банк бюджет деньг', travel: 'поезд автобус поездк самолет рейс вокзал аэропорт такси', music: 'музык гитар пианино петь репетиц',
};
CAT.forEach(c => { c[3] = ruSet(RU_CAT[c[0]] || ''); });
const okCol = c => COLORS[c] ? c : /^#[0-9a-f]{6}$/i.test(c || '') ? c.toLowerCase() : null;
const okIco = k => ICONS[k] ? k : typeof k === 'string' && /^e:[^<>&"']{1,16}$/u.test(k) ? k : null;
function look(t) {
  let icon = okIco(t.icon), color = okCol(t.color);
  if (!icon || !color) {
    const words = yo(t.title).split(/[^a-zа-я]+/).filter(Boolean);
    const hit = CAT.find(c => words.some(w => c[2].has(w) || (cyr(w) && ruHit(c[3], w)))) || ['spark', 'peri'];
    icon = icon || hit[0]; color = color || hit[1];
  }
  return { icon, key: color, c: COLORS[color] || color };
}
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const tone = c => `--tc:${c};--tb:${rgba(c, .16)};--tl:${rgba(c, .55)}`;
const ico = k => typeof k === 'string' && k.startsWith('e:') ? `<span class="i emo" aria-hidden="true">${esc(k.slice(2))}</span>` : `<svg class="i" viewBox="0 0 24 24"><path d="${ICONS[k] || ICONS.spark}"/></svg>`;
/* Today's timeline fits the screen: it shows only the waking hours (07:00–23:00 by default, stretched to
   include any task and the current time) and scales them to the space available, so the whole day is
   visible without scrolling (Google Calendar's "hide morning and night", fit-to-screen scaling). */
const TL = { a: 420, b: 1380, ppm: 0.6 }; // visible range in minutes, pixels per minute
const MINPPM = 0.36; // below this (about 22px an hour) the timeline scrolls instead of shrinking further
const Y = m => (m - TL.a) * TL.ppm;
window.__vasekTL = TL; // read by the automated layout tests
window.__vasekT = { get S() { return S; }, get SND() { return SND; }, sound: (k, v) => soundPlay(k, v), stop: () => soundStop(true), useCtx: x => { ac = x; }, add: () => openAdd(), go: v => v === 'home' ? tabGo('home') : v === 'focus' ? go('focus') : v === 'life' ? lifeGo(null) : go(v, todayStr()) }; // and by the sound and layout tests

const S = {
  tasks: new Map(), habits: new Map(), focus: null, fphase: null, fdraft: null, flog: null, habitsLoaded: false, settingsLoaded: false, settings: { reviewTime: '21:00', focusWork: 25, focusBreak: 5, remindLead: 10, remDay: '09:00', dayStart: '07:00', dayEnd: '23:00' }, unsOpen: false, hAdd: false, hdOpen: false, routines: new Map(), year: new Date().getFullYear(), q: '',
  view: window.__VASEK_START || 'home', day: todayStr(), week: null, month: todayStr().slice(0, 7),
  status: 'loading', loaded: false, confirmed: false, dragging: false, noClick: 0,
  sheet: null, reviewDue: false, wasAfter: null, opened: false, hiddenAt: 0, rvPick: null, rvYm: null, qa: null, ndOpen: false, lastKey: null, lastToday: todayStr(),
};
let F = null; // form draft

/* ---------- storage ---------- */
const store = { tasks: null, planner: null, habits: null, routines: null, focus: null, flog: null, dl: null };
const NOTE = {
  loading: 'Loading your planner…',
  slow: 'Still connecting to your saved tasks…',
  stale: "Can't reach your saved tasks right now, so this may be out of date.",
  nodb: "Dingus can't reach your saved tasks here. Open it from claude.ai or the Claude app while signed in.",
  error: 'Lost the connection to your saved tasks. Close and reopen Dingus to reconnect.',
};
function setStatus(s) {
  if (s === 'ready' && LOST.size) s = 'stale';
  S.status = s;
  $('#note').innerHTML = (s === 'loading' || s === 'slow' ? LOADER : '') + esc(NOTE[s] || '');
  const off = s === 'nodb' || s === 'error';
  $('#qain').disabled = off;
  renderPreview();
}
/* Listening to what's saved. If the database stops answering for one of them, the page says so and that one tries again by itself
   (after 5 s, then less and less often). A mistake while reading one record never stops the listener. */
// Everything read from the database or a backup file goes through plain() first. Only names and notes may hold any character (the pages
// draw those with esc()); every other text, like a date, a time or an id, loses < > and ". The phone's own counts have no names in them.
const FREETXT = new Set(['title', 'notes', 'text', 'n', 'name', 'label', 'nt']), WORDKEYS = new Set(['hist', 'cat', 'learn', 'subNo', 'recent', 'm', 'stops']), ODD = /[<>"]/;
function plain(x, key, strict) {
  if (key === 'ev' && !strict) return x; // calendar events are kept as JSON text, and extIndex checks each one
  if (typeof x === 'string') return !ODD.test(x) || (!strict && FREETXT.has(key)) ? x : x.replace(/[<>"]/g, '');
  if (Array.isArray(x)) return x.map(v => plain(v, null, strict));
  if (!isObj(x)) return x;
  const o = {}; for (const k in x) { if (k === '__proto__' || (ODD.test(k) && !WORDKEYS.has(key))) continue; o[k] = plain(x[k], k, strict); }
  return o;
}
const plainSnap = (s, path) => { if (/\/(inbox|hobby)\b/.test(path)) return s; // these have checks of their own (DR.check, and HB.unpack, HB.life and HB.meta)
  const strict = /\/(phone|steps|sleep|focuslog)\b/.test(path), one = d => Object.assign({}, d, { data: () => plain(d.data(), null, strict) }); return s.docs ? Object.assign({}, s, { docs: s.docs.map(one) }) : one(s); };
const LOST = new Set(), RETRY = [5, 15, 60, 300];
function listen(ref, next) {
  let n = 0; const key = ref.path || newId();
  const go = () => {
    let dead = false;
    ref.onSnapshot(s => {
      if (dead) return;
      n = 0; if (LOST.delete(key) && !LOST.size && S.status === 'stale' && S.confirmed) setStatus('ready');
      try { next(plainSnap(s, key)); } catch (e) { oopsLog(e, 'reading ' + key.split('/').slice(3).join('/')); }
    }, e => {
      if (dead) return; dead = true; console.warn('Dingus listener', key, e && e.code);
      LOST.add(key); if (S.status !== 'nodb') setStatus('stale');
      setTimeout(go, RETRY[Math.min(n++, RETRY.length - 1)] * 1000);
    });
  };
  go();
}
const notHere = s => !!(s.metadata && s.metadata.fromCache) && (s.docs ? !s.docs.length : !s.exists); // offline with no copy on this device, which isn't the same as empty
/* The last few mistakes, kept on this device and put in an export, so a problem can be looked into afterwards */
function oopsLog(e, where) {
  console.warn('Dingus problem', where, e);
  try {
    const L = JSON.parse(localStorage.getItem('vasek.oops') || '[]').slice(-9);
    L.push({ at: new Date().toISOString(), where, what: String(e && e.message || e).slice(0, 200), line: String(e && e.stack || '').split('\n').slice(1, 3).map(x => x.trim().replace(/https?:\/\/\S*\//, '')).join(' < ').slice(0, 200) });
    localStorage.setItem('vasek.oops', JSON.stringify(L));
  } catch (_) {}
}
window.addEventListener('error', e => { if (e.error) oopsLog(e.error, 'page'); });
window.addEventListener('unhandledrejection', e => oopsLog(e.reason, 'promise'));
/* The website saves on this device first and online a moment later, so a refusal arrives after the change has shown (shell.js) */
let REFT = 0, REFN = 0; // when it was last said, and how many so far
window.addEventListener('dingus-refused', e => {
  REFN++;
  if (Date.now() - REFT < 10000) return; REFT = Date.now();
  const c = e.detail && e.detail.code;
  toast(c === 'resource_exhausted' ? T2('The free daily limit for saving online is used up. Try again tomorrow.', 'Дневной лимит бесплатного сохранения исчерпан. Попробуй завтра.') : T2('A change wasn’t saved online, so it was undone. Try it again.', 'Изменение не сохранилось в сети и отменено. Попробуй ещё раз.'));
});
/* One damaged record (from an old or broken backup) is put right as it's read, so it can't stop a page from drawing */
const txtOr = (v, or) => typeof v === 'string' && v.trim() ? v : typeof v === 'number' ? String(v) : or;
const dayOr = v => /^\d{4}-\d\d-\d\d$/.test(v || '') && !isNaN(Date.parse(v)) ? v : null;
const timeOr = v => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : null;
function tidyTask(x) {
  const r = x.repeat, rep = isObj(r) && ['daily', 'weekly', 'weekdays', 'monthly'].includes(r.type) && (r.type !== 'weekdays' || Array.isArray(r.days)) ? r : null;
  return Object.assign({}, x, { title: txtOr(x.title, 'Untitled'), notes: txtOr(x.notes, ''), date: dayOr(x.date), week: dayOr(x.week), deadline: dayOr(x.deadline), start: timeOr(x.start), duration: +x.duration > 0 ? +x.duration : null,
    repeat: rep, subtasks: (Array.isArray(x.subtasks) ? x.subtasks : []).filter(isObj).map(s => Object.assign({}, s, { text: txtOr(s.text, '') })), doneDates: isObj(x.doneDates) ? x.doneDates : {}, overrides: isObj(x.overrides) ? x.overrides : {} });
}
const tidyHabit = x => Object.assign({}, x, { name: txtOr(x.name, 'Habit'), doneDates: isObj(x.doneDates) ? x.doneDates : {} });
const tidyRoutine = x => Object.assign({}, x, { name: txtOr(x.name, 'Routine'), steps: (Array.isArray(x.steps) ? x.steps : []).filter(isObj), start: timeOr(x.start) });

const SDEF = { reviewTime: '21:00', focusWork: 25, focusBreak: 5, remindLead: 10, remDay: '09:00', dayStart: '07:00', dayEnd: '23:00' };
let SWAS = clone(SDEF); // the settings as they were last saved, so only what changed is written
async function connect() {
  const C = window.claude;
  if (!C || typeof C.use !== 'function') return setStatus('nodb');
  let db = null, user = null, uid = null;
  try { [db, user] = await Promise.all([C.use('db'), C.use('user')]); } catch (_) {}
  C.use('downloads').then(d => { store.dl = d; }, () => {}); // ready before a tap, so Export saves straight from the click
  if (!db || !user) return setStatus('nodb');
  try { uid = await user.id(); } catch (_) {}
  if (!uid) return setStatus('nodb');
  store.db = db; store.uid = uid;
  try {
    store.planner = db.doc('data/users/' + uid + '/planner'); store.tasks = store.planner.collection('tasks');
    store.habits = store.planner.collection('habits'); store.routines = store.planner.collection('routines'); store.focus = db.doc('data/users/' + uid + '/focus'); store.flog = db.doc('data/users/' + uid + '/focuslog');
  }
  catch (_) { return setStatus('nodb'); }
  renderPreview();
  const timer = setTimeout(() => { if (!S.confirmed) setStatus(S.loaded ? 'stale' : 'slow'); }, 10000);
  S.conAt = Date.now(); setTimeout(keepStorage, 6000);
  listen(store.tasks.light ? store.tasks.light() : store.tasks, snap => {
    const m = new Map();
    const ev = new Map(); // your own events live beside your tasks, but are kept apart here: they are never ticked or overdue
    for (const d of snap.docs) { const x = d.data(); if (x) (x.kind === 'event' ? ev : m).set(d.id, Object.assign(tidyTask(x), { id: d.id })); }
    S.tasks = m; S.evs = ev; S.loaded = true;
    if (!snap.metadata.fromCache) { S.confirmed = true; clearTimeout(timer); }
    if (S.confirmed || S.status === 'loading') setStatus(S.confirmed ? 'ready' : S.status);
    scheduleRender();
    if (!S.opened) { S.opened = true; S.wasAfter = afterReview(); maybeReview(true); setTimeout(maybeHabits, 400); setTimeout(checkReminders, 1500); } // "the next time I open the app"
  });
  listen(store.planner, snap => {
    const x = snap.data();
    if (x && isObj(x.settings)) { S.settings = Object.assign({}, SDEF, x.settings); SWAS = clone(S.settings); if (S.settings.theme) applyTheme(S.settings.theme); lookSync(); recListen(); }
    if (!snap.metadata.fromCache || x) { setTimeout(stopWatch, 0); if (!S.settingsLoaded) { S.settingsLoaded = true; setTimeout(maybeHabits, 400); } }
  });
  listen(store.habits, snap => {
    const m = new Map();
    for (const d of snap.docs) { const x = d.data(); if (x) m.set(d.id, Object.assign(tidyHabit(x), { id: d.id })); }
    S.habits = m; S.habitsLoaded = true; scheduleRender();
    if (S.opened) setTimeout(maybeHabits, 400);
  });
  listen(store.routines, snap => {
    const m = new Map();
    for (const d of snap.docs) { const x = d.data(); if (x) m.set(d.id, Object.assign(tidyRoutine(x), { id: d.id })); }
    S.routines = m; scheduleRender(); if (S.sheet === 'routines') renderSheet();
  });
  listen(store.flog, snap => { const x = snap.data(); if (notHere(snap)) return; S.flog = x && x.days ? { days: x.days, tags: x.tags || {}, at: x.at || {} } : S.flog; S.flogIn = true; focusCatch(); if (S.view === 'focus') scheduleRender(); });
  listen(store.focus, snap => { // a focus session started on one device shows on the other
    const x = snap.data();
    S.focus = x && x.startedAt ? Object.assign({}, x) : null;
    const st = fstate(S.focus); S.fphase = st ? st.phase : null;
    if (S.view === 'focus') scheduleRender();
    focusCatch(); fUpdate(); hfLook();
  });
  lifeConnect(db, uid); homeConnect(db, uid); sleepConnect(db, uid); plusConnect(db, uid); foodConnect(db, uid); phoneConnect(db, uid); draftsConnect(db, uid); stepsConnect(db, uid); labConnect(db, uid); hobbyConnect(db, uid);
}
function keepStorage() { // ask once for storage the browser won't clear by itself, so changes made offline are safe from the first day
  const s = navigator.storage; if (!s || !s.persist || lsGet('vasek.keepask')) return;
  s.persisted().then(on => on || s.persist()).then(() => { try { localStorage.setItem('vasek.keepask', '1'); } catch (_) {} }).catch(() => {});
}
const queues = new Map();
function queue(key, fn) {
  const p = (queues.get(key) || Promise.resolve()).then(async () => {
    try { await fn(); }
    catch (e) {
      if (e && e.code === 'unavailable') { await sleep(400 + Math.random() * 800); try { await fn(); return; } catch (e2) { e = e2; } }
      toast(e && e.code === 'quota_exceeded' ? 'Your storage is full. Delete some old tasks to add more.' : "Couldn't save that change. Check your connection and try again.");
    }
  });
  queues.set(key, p);
  return p;
}
function body(t) {
  return {
    title: t.title || 'Untitled', notes: t.notes || '', date: t.date || null, week: t.week || null,
    start: t.start || null, duration: t.duration || null, repeat: t.repeat || null, priority: t.priority || 'medium',
    subtasks: (t.subtasks || []).map(s => ({ id: s.id, text: s.text, done: !!s.done })),
    done: !!t.done, doneAt: t.doneAt || null, doneDates: t.doneDates || {}, overrides: t.overrides || {},
    color: okCol(t.color), icon: okIco(t.icon),
    deadline: /^\d{4}-\d{2}-\d{2}$/.test(t.deadline || '') ? t.deadline : null, evening: !!(t.evening && !t.start),
    createdAt: t.createdAt || Date.now(), updatedAt: Date.now(),
    ...(t.kind === 'event' ? { kind: 'event' } : {}), ...(t.nq === 'ring' || t.nq === 'wake' ? { nq: t.nq } : {}), ...(t.rw ? { rw: String(t.rw) } : {}), // nq: what a reminder in your sleep hours does
  };
}
const sameAs = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// What changed between two versions, as [path, value] pairs. In "ticks and moves by day" each day counts by itself, so two devices ticking the same habit on different days both win.
function changesIn(was, now) {
  const L = [];
  for (const k of new Set([...Object.keys(was), ...Object.keys(now)])) {
    if (k === 'id' || sameAs(was[k], now[k])) continue;
    if ((k === 'doneDates' || k === 'overrides') && isObj(was[k]) && isObj(now[k])) { for (const d of new Set([...Object.keys(was[k]), ...Object.keys(now[k])])) if (d && !sameAs(was[k][d], now[k][d])) L.push([[k, d], now[k][d]]); }
    else L.push([[k], now[k]]);
  }
  return L;
}
const saveDiff = (ref, was, b) => was ? ref.change(changesIn(was, b)) : ref.set(b); // something new is written whole, a change writes only itself
function putTask(t) {
  const b = body(t), ev = b.kind === 'event', was = S.tasks.get(t.id) || S.evs.get(t.id);
  (ev ? S.tasks : S.evs).delete(t.id);
  (ev ? S.evs : S.tasks).set(t.id, Object.assign({}, b, { id: t.id }));
  scheduleRender();
  if (store.tasks) queue(t.id, () => saveDiff(store.tasks.doc(t.id), was, b));
}
function queueAll(keys, fn) { // one save that waits its turn behind everything already on its way for these
  const before = Promise.all(keys.map(k => queues.get(k))), p = queue('all', async () => { await before; await fn(); });
  for (const k of keys) queues.set(k, p);
}
// Many tasks at once (Move all, study time). New and deleted ones are saved together or not at all. A change goes by itself: in one save, a single
// task that your other device has deleted would make the database refuse all of them
function putTasks(list, gone = []) {
  const ops = [], fresh = [], at = store.tasks && store.tasks.path + '/';
  for (const id of gone) { S.tasks.delete(id); S.evs.delete(id); ops.push([at + id, 'delete']); }
  for (const t of list) { const b = body(t), was = S.tasks.get(t.id); S.tasks.set(t.id, Object.assign({}, b, { id: t.id })); if (!was) { ops.push([at + t.id, 'set', b]); fresh.push(t.id); } else if (store.tasks) queue(t.id, () => saveDiff(store.tasks.doc(t.id), was, b)); }
  scheduleRender(); if (!store.tasks || !ops.length) return;
  queueAll([...gone, ...fresh], async () => { for (let i = 0; i < ops.length; i += 400) await store.db.batch(ops.slice(i, i + 400)); }); // the database takes at most 500 in one go
}
function removeTask(id) {
  S.tasks.delete(id); S.evs.delete(id);
  scheduleRender();
  if (store.tasks) queue(id, () => store.tasks.doc(id).delete());
}
// Every single value that changed, however deep, so one device never puts back what another has changed since
function leavesIn(was, now, at) {
  const L = [];
  for (const k of new Set([...Object.keys(was), ...Object.keys(now)])) {
    const a = was[k], b = now[k]; if (!k || sameAs(a, b)) continue;
    if (isObj(b) && (isObj(a) || (a === undefined && Object.keys(b).length))) L.push(...leavesIn(a || {}, b, at.concat(k))); else L.push([at.concat(k), b]);
  }
  return L;
}
function saveSettings() {
  const now = clone(S.settings), L = leavesIn(SWAS, now, ['settings']); if (!L.length || !store.planner) return;
  SWAS = now; queue('planner', () => store.planner.put([[['schema'], 1], ...L]));
}
function putHabit(x) {
  const was = S.habits.get(x.id), b = { name: x.name || 'Habit', color: okCol(x.color), icon: okIco(x.icon), wk: hWk(x) || null, rem: hRem(x).length ? hRem(x) : null, ...(hDays(x) ? { days: hDays(x) } : {}),
    order: x.order || Date.now(), doneDates: x.doneDates || {}, createdAt: x.createdAt || Date.now(), updatedAt: Date.now() };
  S.habits.set(x.id, Object.assign({}, b, { id: x.id }));
  scheduleRender();
  if (store.habits) queue('h' + x.id, () => saveDiff(store.habits.doc(x.id), was, b));
}
function removeHabit(id) {
  S.habits.delete(id); scheduleRender();
  if (store.habits) queue('h' + id, () => store.habits.doc(id).delete());
}
function putRoutine(x) {
  const b = { name: String(x.name || 'Routine').trim() || 'Routine', steps: (x.steps || []).filter(st => st && st.text).map(st => ({ id: st.id || newId(), text: String(st.text) })),
    start: x.start || null, duration: x.duration || null, color: okCol(x.color), icon: okIco(x.icon),
    order: x.order || Date.now(), createdAt: x.createdAt || Date.now(), updatedAt: Date.now() };
  S.routines.set(x.id, Object.assign({}, b, { id: x.id }));
  scheduleRender();
  if (store.routines) queue('r' + x.id, () => store.routines.doc(x.id).set(b));
}
function removeRoutine(id) {
  S.routines.delete(id); scheduleRender();
  if (store.routines) queue('r' + id, () => store.routines.doc(id).delete());
}
function saveFocus() {
  const f = S.focus ? clone(S.focus) : null;
  if (store.focus) queue('focus', () => f ? store.focus.set(f) : store.focus.delete());
}

/* ---------- task helpers ---------- */
const isDone = (t, d) => t.repeat ? !!(t.doneDates && t.doneDates[d]) : !!t.done;
function occ(t, d) {
  const ov = t.repeat && d && t.overrides && t.overrides[d];
  return { t, d, start: ov && ov.start !== undefined ? ov.start : t.start, dur: (ov && ov.duration) || t.duration, done: isDone(t, d) };
}
const RANK = { high: 0, medium: 1, low: 2 };
const byOrder = (a, b) => (a.start ? 0 : 1) - (b.start ? 0 : 1) || (a.start && b.start ? a.start.localeCompare(b.start) : 0) ||
  (a.done - b.done) || (RANK[a.t.priority] ?? 1) - (RANK[b.t.priority] ?? 1) || (a.t.createdAt || 0) - (b.t.createdAt || 0);
function itemsOn(d) {
  const out = [];
  for (const t of S.tasks.values()) if (V.occursOn(t, d)) out.push(occ(t, d));
  return out.sort(byOrder);
}
const doneToday = t => t.done && t.doneAt && V.ymd(new Date(t.doneAt)) === todayStr();
const loose = f => [...S.tasks.values()].filter(t => !t.date && !t.repeat && f(t) && (!t.done || doneToday(t))).map(t => occ(t, null)).sort(byOrder);
const trayFor = mon => loose(t => t.week === mon);
const noDate = () => loose(t => !t.week);
// "This week": Monday to Sunday, except that on a Sunday it means the week starting tomorrow
const curWeek = () => { const td = todayStr(); return V.weekday(td) === 7 ? V.addDays(td, 1) : V.mondayOf(td); };
const trayWeek = curWeek;
function whenLabel(date, week) {
  const td = todayStr();
  if (date) return date === td ? 'Today' : date === V.addDays(td, 1) ? 'Tomorrow' : V.fmtDay(date);
  if (week) return week === curWeek() ? 'This week' : 'Week of ' + V.ddmm(week);
  return 'No date';
}
/* ---------- deadlines ----------
   A deadline is when something is due; the planned day is when you'll do it (Things 3 / Todoist idea).
   Countdowns stay calm: a missed deadline just says "Was due Mon", never red. */
// A clock time on a day, as milliseconds (V.toDate gives noon, which is right for counting days but not for times)
function atMin(d, min) { const [y, m, dd] = d.split('-').map(Number); return new Date(y, m - 1, dd, 0, min).getTime(); } // by the clock on the wall; below 0 is the evening before
const dayDiff = (a, b) => Math.round((V.toDate(b) - V.toDate(a)) / 864e5);
const shortDay = d => { const n = dayDiff(todayStr(), d); return n >= 0 && n < 7 ? V.DAY_SHORT[V.weekday(d)] : V.DAY_SHORT[V.weekday(d)] + ' ' + V.ddmm(d); };
function dueText(dl) {
  const n = dayDiff(todayStr(), dl);
  return n < 0 ? 'Was due ' + shortDay(dl) : n === 0 ? 'Due today' : n === 1 ? 'Due tomorrow' : 'Due ' + shortDay(dl) + ', in ' + n + ' days';
}
function dueSoon() {
  const td = todayStr();
  return [...S.tasks.values()].filter(t => t.deadline && !t.repeat && !t.done && t.deadline >= V.addDays(td, -3) && t.deadline <= V.addDays(td, 30))
    .sort((a, b) => a.deadline.localeCompare(b.deadline) || (RANK[a.priority] ?? 1) - (RANK[b.priority] ?? 1));
}
function dueTile(t) {
  const n = dayDiff(todayStr(), t.deadline), L = look(t);
  const big = n < 0 ? '–' : n === 0 ? '!' : n, small = n < 0 ? 'Was due ' + shortDay(t.deadline) : n === 0 ? 'Due today' : n === 1 ? 'day left' : 'days left';
  return `<button class="due${n <= 1 ? ' hot' : ''}${n < 0 ? ' gone' : ''}" data-act="edit" data-id="${esc(t.id)}" style="${tone(L.c)}"><b class="num">${big}</b><span class="dt"><span class="dl">${small}</span><span class="dn">${esc(t.title)}</span></span></button>`;
}
function deadlinesBlock() {
  const L = dueSoon(); if (!L.length) return '';
  return `<div class="dues"><div class="hab-h"><h2>Deadlines <span class="n">${L.length}</span></h2></div><div class="due-l">${L.map(dueTile).join('')}</div></div>`;
}
// Rough finish time for today: timed tasks stay put, untimed tasks with a length fill the free gaps (Llama Life's "end time")
function eta() {
  const n = nowMin(), items = itemsOn(todayStr()).filter(o => !o.done);
  let left = 0, last = n, rem = 0; const busy = [];
  for (const o of items) {
    if (o.start) { const s = V.toMin(o.start), e = Math.min(1440, s + (o.dur || 30)); if (e > n) { left += e - Math.max(s, n); last = Math.max(last, e); busy.push([s, e]); } }
    else if (o.dur) rem += o.dur;
  }
  left += rem; if (!left) return null;
  let t = n, fin = last;
  for (const [s, e] of busy.sort((a, b) => a[0] - b[0])) { if (rem > 0 && s > t) { const use = Math.min(s - t, rem); rem -= use; if (!rem) fin = Math.max(fin, t + use); } t = Math.max(t, e); }
  if (rem > 0) fin = Math.max(fin, t) + rem;
  return { left, fin: Math.ceil(fin / 5) * 5 };
}
function toggleDone(id, d) {
  const t0 = S.tasks.get(id); if (!t0) return;
  const t = clone(t0);
  if (t.repeat) { t.doneDates = t.doneDates || {}; if (t.doneDates[d]) delete t.doneDates[d]; else t.doneDates[d] = true; }
  else { t.done = !t.done; t.doneAt = t.done ? Date.now() : null; }
  if (isDone(t, d)) { S.pop = id + '|' + (d || ''); clearTimeout(S.popT); S.popT = setTimeout(() => { S.pop = null; }, 700); }
  putTask(t);
}
function setTime(id, d, startMin, dur) {
  const t0 = S.tasks.get(id); if (!t0) return;
  const t = clone(t0), st = V.fromMin(startMin);
  if (t.repeat) { t.overrides = t.overrides || {}; t.overrides[d] = { start: st, duration: dur || null }; }
  else Object.assign(t, { date: d, week: null, start: st, duration: dur || null });
  putTask(t);
}

/* ---------- rows ---------- */
function rowHTML(o, opt = {}) {
  const t = o.t, bits = [];
  if (t.priority === 'high') bits.push('<span><i class="dot"></i>High</span>');
  if (o.start && opt.time !== false) bits.push(`<span class="num">${o.start}${o.dur ? '–' + V.fromMin(Math.min(1440, V.toMin(o.start) + o.dur)) : ''}</span>`);
  else if (o.dur) bits.push(`<span class="num">${V.fmtDur(o.dur)}</span>`);
  if (opt.tag) bits.push(`<span class="tag">${esc(opt.tag)}</span>`);
  if (t.evening && !o.start && !opt.noEve) bits.push(`<span>${I.moon}Evening</span>`);
  if (t.deadline && !o.done) bits.push(`<span class="dmeta">${I.due}${esc(dueText(t.deadline))}</span>`);
  if (t.repeat) bits.push(`<span>${I.rep}${esc(V.repeatLabel(t.repeat, t.date))}</span>`);
  if (t.subtasks && t.subtasks.length) bits.push(`<span class="num">${I.list}${t.subtasks.filter(s => s.done).length}/${t.subtasks.length}</span>`);
  if (t.notes) bits.push(`<span aria-label="Has notes">${I.note}</span>`);
  const L = look(t), pop = S.pop === t.id + '|' + (o.d || '') ? ' pop' : '';
  return `<div class="row${o.done ? ' done' : ''}${pop}" data-id="${esc(t.id)}" data-date="${o.d || ''}"${opt.drag ? ' data-drag="place"' : ''} style="${tone(L.c)}">` +
    `<span class="cap" data-act="edit" aria-hidden="true">${ico(L.icon)}</span>` +
    `<button class="rt" data-act="edit"><span class="ti">${esc(t.title)}</span>${bits.length ? `<span class="meta">${bits.join('')}</span>` : ''}</button>` +
    `<button class="tick" data-act="tick" aria-label="${o.done ? 'Mark not done' : 'Mark done'}"><i>${I.check}</i></button></div>`;
}

/* ---------- Today / day view ---------- */
// More things at once than fit side by side: the last column says "+2 more" and opens the day as a list
const COLMAX = () => isWide() ? 4 : 3;
function layout(L) {
  L.sort((a, b) => a.s - b.s || b.ve - a.ve);
  let group = [], end = -1;
  const flush = () => {
    const cols = [];
    for (const x of group) { let k = cols.findIndex(e => e <= x.s); if (k < 0) { k = cols.length; cols.push(0); } cols[k] = x.ve; x.col = k; }
    group.forEach(x => { x.ncol = cols.length; });
    if (cols.length > COLMAX()) {
      const keep = COLMAX() - 1, over = group.filter(x => x.col >= keep), n = COLMAX();
      group.forEach(x => { x.ncol = n; if (x.col >= keep) x.over = true; });
      over[0].more = { n: over.length, s: Math.min(...over.map(x => x.s)), e: Math.max(...over.map(x => x.ve)), t: over.map(x => x.o.t.title) };
    }
    group = [];
  };
  for (const x of L) { if (group.length && x.s >= end) flush(); group.push(x); end = Math.max(end, x.ve); }
  if (group.length) flush();
  return L;
}
const JCAL = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.500" rx="3.500"/><path d="M3.5 9.500h17M8 3v3.500M16 3v3.500"/><text x="12" y="17.600">${n}</text></svg>`;
const isWide = () => !!(window.matchMedia && matchMedia('(min-width: 900px)').matches);
function dayRange(d, timed) {
  let a = V.toMin(S.settings.dayStart || '07:00'), b = V.toMin(S.settings.dayEnd || '23:00');
  if (!(b > a)) { a = 420; b = 1380; }
  for (const x of timed) { a = Math.min(a, Math.floor(x.s / 60) * 60); b = Math.max(b, Math.ceil(x.e / 60) * 60); }
  if (d === todayStr()) { const n = nowMin(); a = Math.min(a, Math.floor(n / 60) * 60); b = Math.max(b, Math.ceil((n + 1) / 60) * 60); }
  return [Math.max(0, a), Math.min(1440, b)];
}
// Free stretches of an hour or more between timed tasks (from now on, for today), like Structured's "free time".
function freeGaps(d, timed) {
  const td = todayStr(); if (d < td) return [];
  let from = d === td ? Math.max(TL.a, Math.ceil(nowMin() / 5) * 5) : TL.a;
  const busy = timed.filter(x => !x.o.done || x.e > from).map(x => [x.s, x.e]).sort((p, q) => p[0] - q[0]), out = [];
  for (const [s, e] of busy) { if (s - from >= 60) out.push([from, s]); from = Math.max(from, e); }
  if (TL.b - from >= 60) out.push([from, TL.b]);
  return out;
}
// One line above the timeline: what's happening now and what's next (Tiimo's "right now").
function nowNext(d, timed) {
  if (d !== todayStr()) return '';
  const n = nowMin(), live = timed.filter(x => !x.o.done);
  const cur = live.find(x => x.s <= n && x.e > n), nxt = live.filter(x => x.s > n).sort((p, q) => p.s - q.s)[0];
  const bit = (lbl, x, rest, pct) => { const L = look(x.o.t); return `<button class="nnb${pct != null ? ' live' : ''}" data-act="${x.o.ext ? 'ext-open' : 'edit'}" data-v="${esc(x.o.t.id)}" data-id="${esc(x.o.t.id)}" data-date="${d}" style="${tone(L.c)}${pct != null ? ';--p:' + pct + '%' : ''}"><span class="nl">${lbl}</span>${ico(L.icon)}<b>${esc(x.o.t.title)}</b><span class="num">${rest}</span></button>`; };
  let h = '';
  if (cur) { const left = cur.e - n; h += bit('Now', cur, `<em>${left < 60 ? left + ' min' : V.fmtDur(left)} left</em>${isWide() ? ' · until ' + V.fromMin(cur.e) : ''}`, Math.round((n - cur.s) / Math.max(1, cur.e - cur.s) * 100)); }
  if (nxt && (!cur || isWide())) { const m = nxt.s - n; h += bit('Next', nxt, (isWide() ? V.fromMin(nxt.s) + ' · ' : '') + 'in ' + (m < 60 ? m + ' min' : V.fmtDur(Math.round(m / 5) * 5))); }
  if (!h) h = '<span class="nnb quiet"><span class="nl">Next</span>Nothing else with a time today</span>';
  if (!isWide()) h += dueSoon().slice(0, 4).map(dueTile).join('') + lifeTiles();
  return `<div class="nn">${h}</div>`;
}
function moreBlk(x) {
  const m = x.more, l = T2('+' + m.n + ' more', '+ ещё ' + m.n);
  return `<button class="blk more cols" data-act="daylist" style="top:${Y(m.s)}px;height:${Math.max(MINH, (m.e - m.s) * TL.ppm - 3)}px;--c:${x.ncol - 1};--n:${x.ncol}" aria-label="${esc(l + ': ' + m.t.join(', '))}"><b>${l}</b></button>`;
}
function dayHTML() {
  const d = S.day, td = todayStr(), items = itemsOn(d);
  const timed0 = items.filter(o => o.start).map(o => { const s = V.toMin(o.start), e = Math.min(1440, s + (o.dur || 30)); return { o, s, e }; }).concat(extTimed(d));
  [TL.a, TL.b] = dayRange(d, timed0);
  const timed = layout(timed0.map(x => Object.assign(x, { ve: Math.max(x.e, x.s + (MINH - 3) / TL.ppm) })));
  const untimed = items.filter(o => !o.start), tray = trayFor(V.mondayOf(d)), nd = noDate(), nm = nowMin();
  const hrPx = 60 * TL.ppm, every = hrPx < 30 ? 2 : 1;
  const wide = isWide();
  let h = '<section class="day">' + stripHTML() + (wide ? '' : `<div class="hstrip">${habitChips(d)}</div>`) + `<div class="tlcol">${nowNext(d, timed)}` +
    `<div class="tlwrap" id="tlwrap" data-keep><div class="tl${hrPx < 40 ? ' tight' : ''}" id="tl" style="height:${Math.round((TL.b - TL.a) * TL.ppm)}px">`;
  const near = m => d === td && Math.abs(Y(m) - Y(nm)) < 16; // the "now" badge sits there instead
  for (let m = TL.a; m <= TL.b; m += 60) h += `<div class="hr${(m / 60) % every || near(m) ? ' nol' : ''}${m === TL.b ? ' end' : ''}" style="top:${Y(m)}px"><span>${V.pad(m / 60 % 24)}:00</span></div>`;
  for (const [a, b] of freeGaps(d, timed)) if ((b - a) * TL.ppm >= 26) h += `<div class="gap" style="top:${Y(a)}px;height:${(b - a) * TL.ppm}px"><span>Free · ${V.fmtDur(b - a)}</span></div>`;
  for (const x of timed) {
    if (x.more) h += moreBlk(x);
    if (x.over) continue;
    if (x.o.ext) { h += extBlk(x, d); continue; }
    const o = x.o, t = o.t, L = look(t), ht = Math.max(MINH, (x.e - x.s) * TL.ppm);
    const tm = o.start + (o.dur ? '–' + V.fromMin(x.e) : '');
    const past = d < td || (d === td && x.e <= nm);
    const pop = S.pop === t.id + '|' + d ? ' pop' : '', sz = ht < 31 ? ' xs' : ht < 52 ? ' sm' : '';
    const live = d === td && !o.done && x.s <= nm && x.e > nm, pct = live ? Math.round((nm - x.s) / Math.max(1, x.e - x.s) * 100) : 0;
    const steps = t.subtasks && t.subtasks.length ? ` · ${t.subtasks.filter(z => z.done).length}/${t.subtasks.length}` : '';
    h += `<div class="blk${o.done ? ' done' : ''}${past ? ' past' : ''}${live ? ' live' : ''}${x.ncol > 1 ? ' cols' : ''}${x.ncol > 2 ? ' c3' : ''}${sz}${pop}" data-id="${esc(t.id)}" data-date="${d}" data-drag="move" data-s="${x.s}" data-dur="${o.dur || ''}" style="top:${Y(x.s)}px;height:${ht}px;--c:${x.col};--n:${x.ncol};${tone(L.c)}${live ? ';--p:' + pct + '%' : ''}" title="${esc(t.title)} · ${tm}">` +
      `<span class="cap" data-act="edit" aria-hidden="true">${ico(L.icon)}</span>` +
      `<div class="bt" data-act="edit" role="button" tabindex="0"><span class="ti">${esc(t.title)}</span><span class="tm">${tm}${steps}${t.priority === 'high' ? ' · High' : ''}${t.deadline && !o.done ? ' · ' + esc(dueText(t.deadline)) : ''}</span></div>` +
      `<button class="tick" data-act="tick" aria-label="${o.done ? 'Mark not done' : 'Mark done'}"><i>${I.check}</i></button>` +
      `<div class="rz" data-drag="resize" data-act="edit" title="Drag to change length"></div></div>`;
  }
  if (d === td) h += `<div class="now" id="nowl" style="top:${Y(nm)}px"><b>${V.fromMin(nm)}</b></div>`;
  h += '</div></div>' + dmodeBtn() + '</div>';
  if (S.dayList) { const k = h.indexOf('<div class="tlcol">'); h = h.slice(0, k) + '<div class="tlcol dlcol">' + dayListHTML(d, items, timed) + dmodeBtn() + '</div>'; if (!wide) return h + '</section>'; }
  const n = untimed.length + tray.length, left = untimed.concat(tray).filter(o => !o.done).length;
  h += `<aside class="uns${S.unsOpen ? ' open' : ''}" id="uns" data-keep>${wide ? deadlinesBlock() + lifeBlock() + habitsBlock(d) + routineChips(d) : ''}` +
    `<button class="uns-h" data-act="uns" aria-expanded="${S.unsOpen}"><h2>${d === td ? 'Unscheduled today' : 'Unscheduled'} <span class="n">${!n ? '' : left ? left : '<span class="alld">' + CHECK + 'all done</span>'}</span></h2>${I.chev}</button><div class="uns-b" data-keep>`;
  h += billRows(d) + extOn(d).filter(e => e.all).map(extRow).join('');
  if (!n && !billsOn(d).length) h += '<p class="empty">Nothing waiting. Tasks for this day without a time show up here.</p>';
  const eve = untimed.filter(o => o.t.evening), day = untimed.filter(o => !o.t.evening);
  h += day.map(o => rowHTML(o, { drag: true })).join('');
  if (eve.length) h += `<h3 class="eveh">${I.moon}This evening <span class="n">${eve.length}</span></h3>` + eve.map(o => rowHTML(o, { drag: true, noEve: true })).join('');
  h += tray.map(o => rowHTML(o, { drag: true, tag: whenLabel(null, o.t.week) })).join('');
  if (n) h += `<p class="hint">${isTouch ? 'Press and hold a task, then drag it onto the timeline.' : 'Drag a task onto the timeline to give it a time.'}</p>`;
  if (nd.length) h += `<details class="nd"${S.ndOpen ? ' open' : ''}><summary>${I.chev}No date <span class="n">${nd.length}</span></summary>${nd.map(o => rowHTML(o, { drag: true })).join('')}</details>`;
  return h + '</div></aside></section>';
}
// After drawing Today, measure the space and rescale so the visible hours fill it exactly.
function fitDay() {
  const w = $('#tlwrap'); if (!w || S.view !== 'day') return false;
  const want = Math.min(2.4, Math.max(MINPPM, (w.clientHeight - 22) / Math.max(60, TL.b - TL.a)));
  if (Math.abs(want - TL.ppm) < 0.004) return false;
  TL.ppm = want; return true;
}
/* ---------- habits ----------
   Daily habits sit at the top of Today until ticked, then tuck away. The first time Dingus opens each day,
   any habits not yet ticked pop up so they can be ticked straight away. */
function streaks(x, td) {
  const dd = x.doneDates || {};
  let cur = 0, d = dd[td] ? td : hPrev(x, td); // today not ticked yet doesn't break the streak; days it isn't due don't either
  while (dd[d]) { cur++; d = hPrev(x, d); }
  let best = 0, run = 0, prev = null;
  for (const k of Object.keys(dd).filter(k => dd[k] && k <= td && hDue(x, k)).sort()) { run = prev && hPrev(x, k) === prev ? run + 1 : 1; best = Math.max(best, run); prev = k; }
  return { cur, best };
}
const days = n => RUON ? n + ' ' + ruN(n, 'день', 'дня', 'дней') : n + ' day' + (n === 1 ? '' : 's');
function streakText(s) { return s.cur ? days(s.cur) + ' in a row · best ' + s.best : s.best ? 'Best ' + days(s.best) : 'New habit'; }
const habitList = () => [...S.habits.values()].sort((a, b) => (a.order || 0) - (b.order || 0));
const CHECK = '<svg class="i" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function habitRow(x, d, act) {
  const L = look({ title: x.name, color: x.color, icon: x.icon }), on = !!(x.doneDates || {})[d];
  return `<div class="row hrow${on ? ' done' : ''}" data-hid="${esc(x.id)}" style="${tone(L.c)}"><span class="cap">${ico(L.icon)}</span>` +
    `<span class="rt"><span class="ti">${esc(x.name)}</span><span class="meta"><span>${habitMeta(x)}</span></span></span>` +
    `<button class="tick" data-act="${act}" aria-label="${on ? 'Untick ' : 'Tick '}${esc(x.name)}"${d > todayStr() ? ' disabled' : ''}><i>${I.check}</i></button></div>`;
}
// Habits as one row of tap-to-tick chips (phone: under the week strip; laptop: top of the side panel).
function habitChips(d) {
  const list = habitsOn(d), open = list.filter(x => !hDone(x, d)), done = list.filter(x => hDone(x, d));
  const td = todayStr(), off = d > td ? ' disabled' : '';
  const chip = (x, on) => { const L = look({ title: x.name, color: x.color, icon: x.icon }), st = streaks(x, td);
    return `<button class="hb${on ? ' on' : ''}" data-act="habit" data-hid="${esc(x.id)}" style="${tone(L.c)}" aria-label="${on ? 'Untick ' : 'Tick '}${esc(x.name)}"${off}><span class="cap">${on ? CHECK : ico(L.icon)}</span><span class="hbt"><b translate="no">${esc(x.name)}</b><small>${hWk(x) ? esc(Math.min(7, wkCount(x, td)) + '/' + hWk(x) + ' this week') : st.cur ? '🔥 ' + days(st.cur) : st.best ? 'Best ' + days(st.best) : 'New'}</small></span></button>`; };
  let h = '<div class="hbs" role="group" aria-label="Habits">';
  h += open.map(x => chip(x, false)).join('');
  if (list.length && !open.length) h += `<span class="hdone">${CHECK}All habits done</span>`;
  if (done.length) h += S.hdOpen ? done.map(x => chip(x, true)).join('') + '<button class="hb mini" data-act="hd">Hide</button>' : `<button class="hb mini" data-act="hd" aria-label="Show ticked habits">${CHECK}${done.length}</button>`;
  h += S.hAdd ? '<span class="hadd"><input id="h-inline" placeholder="Daily habit, e.g. drink creatine" aria-label="Add a daily habit" enterkeyhint="done"><button class="pill" data-act="h-inline">Add</button></span>'
    : `<button class="hb mini hplus" data-act="h-new" aria-label="Add a daily habit">+${list.length ? '' : ' Daily habit'}</button>`;
  return h + '</div>';
}
function habitsBlock(d) {
  const list = habitsOn(d), done = list.filter(x => hDone(x, d)).length;
  return `<div class="hab"><div class="hab-h"><h2>Habits${list.length ? ` <span class="n">${done}/${list.length}</span>` : ''}</h2>${list.length ? '<button class="lnk" data-act="habits">Edit</button>' : ''}</div>${habitChips(d)}</div>`;
}
function toggleHabit(id, d, el) {
  const x0 = S.habits.get(id); if (!x0 || d > todayStr()) return;
  const x = clone(x0); x.doneDates = x.doneDates || {};
  const ticking = !x.doneDates[d];
  if (ticking) x.doneDates[d] = true; else delete x.doneDates[d];
  if (ticking && el) { el.classList.add('done', 'pop', 'leave'); setTimeout(() => { const y = clone(S.habits.get(id) || null); if (!y) return; y.doneDates = Object.assign({}, y.doneDates, { [d]: true }); putHabit(y); }, 200); } // tick, then slide away; from the newest copy, in case it changed meanwhile
  else putHabit(x);
}
function addHabitNamed(v, o = {}) { // o: { days:[1..7], rem:['07:00'] }
  v = (v || '').trim(); if (!v) return false;
  const m = v.match(WKRE), wk = m ? (m[1] ? +m[1] : m[2].toLowerCase() === 'once' ? 1 : 2) : 0; if (m && v.replace(WKRE, '').trim()) v = cap(v.replace(WKRE, '').trim());
  putHabit({ id: newId(), name: v, order: Date.now(), wk: wk > 0 && wk < 7 ? wk : 0, days: o.days || null, rem: o.rem || null });
  toast('Habit added: ' + v + ' · ' + (wk > 0 && wk < 7 ? (wk === 1 ? 'once' : wk + ' times') + ' a week' : o.days ? hDaysText(o.days) : 'every day'));
  return true;
}
function habitsSheetHTML() {
  let h = `<div class="sh-h"><h2 id="shTitle">Edit habits</h2>${xBtn}</div><p class="sub">Rename habits, choose how often, set reminders, or delete them. A habit “3 times a week” counts as done for the week once it’s ticked 3 times.</p>`;
  h += habitList().map(x => { const L = look({ title: x.name, color: x.color, icon: x.icon });
    return `<div class="row hrow" data-hid="${esc(x.id)}" style="${tone(L.c)}"><span class="cap">${ico(L.icon)}</span>` +
      `<input class="hin" data-hid="${esc(x.id)}" value="${esc(x.name)}" aria-label="Habit name">${habitFreqSel(x)}<button class="x" data-act="h-del" aria-label="Delete habit">${I.x}</button>${hDaysHTML(x)}${habitRemHTML(x)}</div>`; }).join('');
 h += '<div class="sub-in"><input id="h-new" placeholder="New habit, e.g. drink water, or gym 3 times a week" aria-label="New habit" enterkeyhint="done"><button class="btn" data-act="h-add">Add</button></div>';
  return h + '<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="close">Done</button></div>';
}
function addHabit() { const el = $('#h-new'); if (addHabitText(el && el.value, 'habits')) { renderSheet(); const n = $('#h-new'); if (n) n.focus(); } }
// The daily pop-up: today's unticked habits, once per day (remembered across devices)
function habitsTodayHTML() {
  const td = todayStr(), open = habitsOn(td).filter(x => !hDone(x, td));
  let h = `<div class="sh-h"><h2 id="shTitle">Today's habits</h2>${xBtn}</div>`;
  if (!open.length) return h + `<div class="alldone"><b>All done</b>Nice. See you tomorrow.</div><div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="close">Close</button></div>`;
  h += '<p class="sub">Tick what you’ve done. The rest stay on Today.</p>' + open.map(x => habitRow(x, td, 'habit')).join('');
  return h + '<div class="sh-f"><span class="sp"></span><button class="btn" data-act="close">Later</button></div>';
}
function maybeHabits() {
  const td = todayStr();
  if (S.habitsChecked || !S.loaded || !S.habitsLoaded || !S.settingsLoaded || S.sheet || S.dragging) return;
  S.habitsChecked = true; // only when the app opens (or a new day starts), not after adding a habit
  if (S.view === 'home') return; // Home already shows today's habits
  if (S.settings.habitsPrompted === td) return;
  if (!habitsOn(td).some(x => !hDone(x, td))) return;
  S.settings.habitsPrompted = td; saveSettings();
  openSheet('habits-today');
}

/* ---------- focus timer (its own tab; a task is optional) ----------
   A session is { id, label, taskId, work, brk (minutes), startedAt, pausedAt, mode:"timer"|"flow", round, long }.
   Where it is (focus, break, done) is worked out from the clock, so it stays right if the phone sleeps and shows the
   same on every device. Copied from the popular timers: long breaks every 4 sessions and auto-start (Pomofocus),
   a stopwatch with a break sized to the work (the Flowtime technique), ambient sounds and tags (Forest), a daily goal
   and per-subject totals (YPT and study timers), a full-screen clock, and a countdown in the window title. */
const PLAY = '<svg class="i" viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z"/></svg>';
let ac = null;
function audio() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (_) { ac = null; } return ac; }
function chime(kind) { // soft bell: three rising notes after focus, two falling after a break
  const c = audio();
  if (c) (kind === 'work' ? [659.3, 784, 1046.5] : [784, 523.3]).forEach((f, i) => {
    const t0 = c.currentTime + i * 0.3, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.16, t0 + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.6);
    o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + 1.7);
  });
  try { if (navigator.vibrate) navigator.vibrate([120, 80, 120]); } catch (_) {}
}
const LAP = 25 * 60000; // the stopwatch ring fills once every 25 minutes
const flowBreak = m => m <= 25 ? 5 : m <= 50 ? 8 : m <= 90 ? 10 : 15; // Flowtime: a break sized to the work
function fstate(f, now = Date.now()) {
  if (!f) return null;
  const t = (f.pausedAt || now) - f.startedAt, w = f.work * 60000, b = f.brk * 60000;
  if (f.mode === 'flow') return { phase: 'work', flow: true, left: t, total: LAP, done: t };
  if (t < w) return { phase: 'work', left: w - t, total: w, done: t };
  if (t < w + b) return { phase: 'break', left: w + b - t, total: b, done: w };
  return { phase: 'done', left: 0, total: b, done: w };
}
const mmss = ms => { const s = Math.ceil(ms / 1000); return V.pad(Math.floor(s / 60)) + ':' + V.pad(s % 60); };
const hm = m => RUON ? (m < 60 ? m + ' мин' : Math.floor(m / 60) + ' ч' + (m % 60 ? ' ' + (m % 60) + ' мин' : '')) : m < 60 ? m + ' min' : Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '');
const PRESETS = [[25, 5], [50, 10], [90, 20]];
const FSET = () => Object.assign({ focusLong: 15, focusEvery: 4, focusAuto: false, focusAwake: !NATIVE, /* on the phone the timer runs with the screen off */ focusNotify: false, focusGoal: 120, focusSound: 'off', focusVol: 0.4 }, S.settings);
function draft() {
  const easy = rdYes('focus') ? todayStr() : null; // shorter blocks, just for today (ready.js)
  if (S.fdraft && (S.fdraft.easy || null) !== easy) { S.fdraft.easy = easy; S.fdraft.work = rdWork(); }
  if (!S.fdraft) S.fdraft = { label: '', taskId: null, easy, work: rdWork(), brk: S.settings.focusBreak || 5, next: newId(), mode: S.settings.focusMode === 'flow' ? 'flow' : 'timer' };
  return S.fdraft;
}
function newSession(src, round) {
  const o = FSET(), every = Math.max(2, o.focusEvery || 4), long = src.mode !== 'flow' && round % every === 0;
  return { label: (src.label || '').trim(), taskId: src.taskId || null, work: src.work, brk: long ? o.focusLong : src.brk, mode: src.mode === 'flow' ? 'flow' : 'timer', round, long, startedAt: Date.now(), began: Date.now(), pausedAt: null };
}
// focus log: { days: { "YYYY-MM-DD": { sessionId: minutes } } }: one entry per session, on the day it started, so two devices can't count it twice
function logFocus(f, mins) {
  if (!f || mins < 1) return;
  hfDone(f); // which other apps were open (phoneplus.js)
  const old = flogNow(), now = clone(old), sid = focusId(f), day = focusDay(sid) || V.ymd(new Date(f.began || f.startedAt)), far = V.addDays(todayStr(), -1100);
  now.days[day] = Object.assign({}, now.days[day], { [sid]: Math.round(mins) });
  if (f.label) now.tags[sid] = f.label.slice(0, 60);
  now.at[sid] = f.startedAt; // when it started, for Saint Gerald's scarf (scarf.js)
  for (const k in now.days) if (k < far) { for (const id in now.days[k]) delete now.tags[id]; delete now.days[k]; } // about 3 years, and their labels with them
  for (const k in now.at) if (now.at[k] < Date.now() - 35 * 864e5) delete now.at[k];
  S.flog = now; const L = leavesIn(old, now, []); // only this session and what was cleared out: the rest may not have loaded yet
  if (store.flog && L.length) queue('flog', () => store.flog.put(L));
}
const flogNow = () => ({ days: (S.flog && S.flog.days) || {}, tags: (S.flog && S.flog.tags) || {}, at: (S.flog && S.flog.at) || {} });
const focusId = f => f.id || String(f.startedAt);
const focusDay = sid => { const D = flogNow().days; return Object.keys(D).find(d => D[d] && D[d][sid] != null) || null; };
function focusCatch() { // the focus part ended while Dingus was closed: log it now, once
  const f = S.focus, st = fstate(f); if (!S.flogIn || !st || st.phase === 'work' || f.cut || focusDay(focusId(f))) return;
  logFocus(f, f.work);
}
function focusStats() {
  const td = todayStr(), mon = V.mondayOf(td), D = (S.flog && S.flog.days) || {}, T = (S.flog && S.flog.tags) || {};
  const t = Object.values(D[td] || {}), w = Object.keys(D).filter(k => k >= mon && k <= td).flatMap(k => Object.values(D[k]));
  const days = Array.from({ length: 7 }, (_, i) => { const d = V.addDays(mon, i); return { d, m: Object.values(D[d] || {}).reduce((a, b) => a + b, 0) }; });
  const by = {};
  for (const d of Object.keys(D)) if (d >= mon && d <= td) for (const [id, m] of Object.entries(D[d])) { const k = T[id] || 'No label'; by[k] = (by[k] || 0) + m; }
  const recent = [...new Set(Object.entries(T).reverse().map(x => x[1]))].slice(0, 6);
  return { n: t.length, mins: t.reduce((a, b) => a + b, 0), week: w.reduce((a, b) => a + b, 0), days, by: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 5), recent };
}

/* ambient sounds, made live by the browser (no files): rain, waves, fire, brown noise */
const SOUNDS = [['off', 'Off'], ['rain', 'Rain'], ['waves', 'Waves'], ['fire', 'Fire'], ['brown', 'Brown noise']];
const SND = { kind: null, nodes: [], timers: [], master: null };
/* Each sound is a long, seamless loop (the end blended into the start, so there's no click when it repeats), made once
   and then played by the browser's audio engine with no timers, so it keeps sounding smooth when Dingus is in the background. */
const SBUF = {};
function loopBuf(c, key, secs, fill) {
  if (SBUF[key] && SBUF[key].sampleRate === c.sampleRate) return SBUF[key];
  const sr = c.sampleRate, n = Math.floor(sr * secs), x = Math.floor(sr * 0.75), buf = c.createBuffer(2, n - x, sr);
  for (let ch = 0; ch < 2; ch++) {
    const t = new Float32Array(n); fill(t, sr, ch);
    let rms = 0, pk = 0; for (let i = 0; i < n; i++) { rms += t[i] * t[i]; if (Math.abs(t[i]) > pk) pk = Math.abs(t[i]); } rms = Math.sqrt(rms / n) || 1;
    const out = buf.getChannelData(ch), k = Math.min(0.2 / rms, 0.45 / (pk || 1)); // same loudness for all, but sparse crackles never get blown up
    for (let i = 0; i < n - x; i++) out[i] = t[i] * k;
    for (let i = 0; i < x; i++) { const f = i / x; out[i] = (t[i] * Math.sqrt(f) + t[n - x + i] * Math.sqrt(1 - f)) * k; } // equal-power blend
  }
  return (SBUF[key] = buf);
}
const fillPink = t => { let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0; for (let i = 0; i < t.length; i++) { const w = Math.random() * 2 - 1;
  b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
  t[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926; } };
const fillBrown = t => { let v = 0; for (let i = 0; i < t.length; i++) { v = v * 0.998 + (Math.random() * 2 - 1) * 0.04; t[i] = v; } };
function fillDrops(t, sr) { // rain on a window: lots of tiny soft ticks plus the odd "plip"
  const n = t.length;
  for (let k = 0, cnt = Math.floor(n / sr * 150); k < cnt; k++) {
    const at = Math.floor(Math.random() * n), big = Math.random() < 0.05, len = Math.floor(sr * (big ? 0.018 : 0.005 + Math.random() * 0.007)), amp = (big ? 0.3 : 0.14) * (0.5 + Math.random() * 0.5);
    const fq = 1800 + Math.random() * 3500;
    for (let i = 0; i < len && at + i < n; i++) { const e = Math.exp(-i / (len * 0.25)); t[at + i] += amp * e * (big ? Math.sin(2 * Math.PI * fq * (1 - i / len * 0.3) * i / sr) : Math.random() * 2 - 1); }
  }
}
function fillCrackle(t, sr) { // wood fire: clusters of short pops, a few big ones
  const n = t.length; let at = 0;
  while (at < n) {
    at += Math.floor(sr * (0.05 + -Math.log(Math.random()) * 0.22));
    for (let j = 0, m = 1 + Math.floor(Math.random() * 4); j < m; j++) {
      const p = at + Math.floor(Math.random() * sr * 0.06), len = Math.floor(sr * (0.002 + Math.random() * 0.012)), amp = Math.pow(Math.random(), 2.5) * 0.9 + 0.05;
      for (let i = 0; i < len && p + i < n; i++) t[p + i] += amp * Math.exp(-i / (len * 0.2)) * (Math.random() * 2 - 1);
    }
  }
}
function soundStop(fast) {
  const old = SND; SND.kind = null;
  const kill = () => { for (const n of old.nodes || []) { try { n.stop && n.stop(); } catch (_) {} try { n.disconnect(); } catch (_) {} } };
  if (old.master && ac && !fast) { try { old.master.gain.setTargetAtTime(0, ac.currentTime, 0.15); } catch (_) {} const nodes = old.nodes; setTimeout(() => { for (const n of nodes) { try { n.stop && n.stop(); } catch (_) {} try { n.disconnect(); } catch (_) {} } }, 900); }
  else kill();
  SND.nodes = []; SND.master = null;
}
const volGain = v => { v = +v || 0.4; return 0.32 * v * v; }; // a damaged setting plays at the usual volume; the slider follows how loud it sounds, not raw power: the low end is really quiet
function soundPlay(kind, vol = FSET().focusVol) {
  if (SND.kind === kind) { if (SND.master && ac) SND.master.gain.setTargetAtTime(volGain(vol), ac.currentTime, 0.1); return; }
  soundStop(); if (!kind || kind === 'off') return;
  const c = audio(); if (!c) return;
  const master = c.createGain(), lim = c.createDynamicsCompressor(); master.gain.value = 0; // a limiter so a loud crackle can never distort
  lim.threshold.value = -18; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.002; lim.release.value = 0.15;
  master.connect(lim); lim.connect(c.destination);
  master.gain.setTargetAtTime(volGain(vol), c.currentTime, 0.6); // gentle fade in
  SND.master = master; SND.kind = kind; SND.nodes = [master, lim];
  const loop = (buf, ...chain) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.loopEnd = buf.duration; let n = s; for (const x of chain) { n.connect(x); n = x; } n.connect(master); s.start(0, Math.random() * buf.duration); SND.nodes.push(s, ...chain); return s; };
  const filt = (type, f, q = 0.7) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };
  const gain = v => { const g = c.createGain(); g.gain.value = v; return g; };
  const lfo = (hz, depth, param) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = hz; g.gain.value = depth; o.connect(g); g.connect(param); o.start(); SND.nodes.push(o, g); };
  if (kind === 'brown') loop(loopBuf(c, 'brown', 14, fillBrown), filt('lowpass', 420), filt('highpass', 30), gain(1));
  if (kind === 'rain') {
    loop(loopBuf(c, 'pink', 12, fillPink), filt('highpass', 300), filt('lowpass', 3200), gain(0.75)); // the steady wash
    loop(loopBuf(c, 'drops', 11, fillDrops), filt('highpass', 900), filt('lowpass', 6500), gain(0.85)); // the patter
  }
  if (kind === 'waves') {
    const lp = filt('lowpass', 650), g = gain(0.55);
    loop(loopBuf(c, 'pink', 12, fillPink), lp, g);
    lfo(1 / 11, 480, lp.frequency); lfo(1 / 11, 0.42, g.gain); // a wave rolls in and out about every 11 seconds
    loop(loopBuf(c, 'brown', 14, fillBrown), filt('lowpass', 250), gain(0.5)); // the deep sea underneath
  }
  if (kind === 'fire') {
    loop(loopBuf(c, 'brown', 14, fillBrown), filt('lowpass', 300), gain(0.7)); // low roar
    const hiss = gain(0.12); loop(loopBuf(c, 'pink', 12, fillPink), filt('bandpass', 1400, 0.6), hiss); lfo(0.23, 0.06, hiss.gain); // flicker
    loop(loopBuf(c, 'crackle', 13, fillCrackle), filt('highpass', 700), filt('lowpass', 5500), gain(0.5)); // the crackles
  }
}
function soundSync() { // plays during the focus part only, never during breaks or pauses
  dskSync(); // the Focus desk (mixer.js)
  const f = S.focus, st = fstate(f), want = f && st && st.phase === 'work' && !f.pausedAt ? FSET().focusSound : 'off';
  if (S.fpreview || S.ssnd) return;
  if ((want || 'off') !== (SND.kind || 'off')) soundPlay(want);
}
/* ---------- resting: nothing runs when nobody is using Dingus ----------
   beat() is setInterval that stops while Dingus is off screen, unless a running timer or a sound needs it
   (Android keeps the page alive in the background, so plain timers there would go on for hours). */
const BEATS = [];
let USED = Date.now(); // the last touch, click, scroll or key press
function beat(fn, ms, need) { // need(): true if this one must also run off screen
  const b = { fn, ms, need, id: 0 }; BEATS.push(b); if (!document.hidden) b.id = setInterval(fn, ms);
}
function focusLive() { // a focus session that is really going: not paused, not finished more than 5 minutes ago, not a stopwatch left on for over 4 hours
  const f = S.focus, st = fstate(f);
  if (!f || f.pausedAt) return false;
  return st.flow ? st.done < 4 * 3600e3 : Date.now() < f.startedAt + (f.work + f.brk + 5) * 60000;
}
const offScreenWork = () => !!(S.ssnd || focusLive() || (S.glive && S.glive.re)); // sleep sounds, the focus timer, a gym rest timer
function beatSync() {
  const busy = !document.hidden || offScreenWork();
  if (!busy && BEATS.some(b => b.id) && typeof keepSync === 'function') keepSync(); // take the "keeps running" notification down before stopping
  for (const b of BEATS) {
    const run = busy || !!(b.need && b.need());
    if (run && !b.id) b.id = setInterval(b.fn, b.ms); else if (!run && b.id) { clearInterval(b.id); b.id = 0; }
  }
}
// Left on screen but not touched for a minute, or another window is in front: the endless little animations hold still until you're back
function calmSync() { document.documentElement.classList.toggle('calm', Date.now() - USED > 60000 || (!NATIVE && !document.hasFocus())); }
['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchmove'].forEach(t => document.addEventListener(t, () => {
  USED = Date.now(); if (document.documentElement.classList.contains('calm')) calmSync();
}, { capture: true, passive: true }));
window.addEventListener('focus', () => { USED = Date.now(); calmSync(); });
window.addEventListener('blur', calmSync);
/* keep the screen on while a session or a workout runs (Wake Lock). One request at a time: two at once would leave
   one that nothing ever lets go of, and the screen would stay on for as long as Dingus is open. */
let wake = null, wakeBusy = false;
function wakeWant() {
  if (document.visibilityState !== 'visible') return false;
  const st = fstate(S.focus);
  return !!(FSET().focusAwake && st && st.phase !== 'done' && focusLive()) || lifeAwake() || bedAwake(); // a workout keeps the screen on too, and the bedside clock if you asked
}
async function wakeSync() {
  if (wakeBusy || !navigator.wakeLock || wakeWant() === !!wake) return;
  wakeBusy = true;
  try {
    if (wake) { const w = wake; wake = null; await w.release(); }
    else {
      const w = await navigator.wakeLock.request('screen');
      if (w.released) return;
      wake = w; w.addEventListener('release', () => { if (wake === w) wake = null; });
    }
  } catch (_) {} finally { wakeBusy = false; }
  if (wake && !wakeWant()) wakeSync(); // it ended while the phone was answering
}
document.addEventListener('visibilitychange', () => { wakeSync(); });
function notify(title, body) {
  if (!FSET().focusNotify || !('Notification' in window) || Notification.permission !== 'granted' || document.visibilityState === 'visible') return;
  const opts = { body: trS(body), icon: 'icon-192.png', badge: 'icon-192.png', tag: 'vasek-focus' }; title = trS(title);
  try { if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.ready.then(r => r.showNotification(title, opts)).catch(() => {}); else new Notification(title, opts); } catch (_) {}
}
/* ---------- focus creatures ----------
   Forest grows a tree while you focus; Dingus raises a creature instead: a chonky cat with something odd about it
   (a third eye, horns, tentacles, a lion's mane...). It grows during the focus part of a session and moves into
   your den once a session reaches 10 minutes. Nothing dies if you stop early, it just stays smaller.
   Each creature comes from its session id, so the same session always makes the same creature on every device. */
function hash32(str) { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = hash32(seed); return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const FUR = [['ginger', '#F59A4C', '#C2611F', '#FFE4C6', 4], ['cream', '#F2D6AA', '#C49B66', '#FFF5E3', 1], ['smoke', '#9DA9C9', '#5F6B94', '#E6EAF6', 1],
  ['cosmic', '#B79BFF', '#7652D6', '#EFE7FF', 1], ['midnight', '#3D3754', '#211D35', '#7D76A3', 1], ['slime', '#8EE5BE', '#3FA47C', '#E2FFF2', 1]];
const TRAITS = ['eye3', 'horns', 'antenna', 'wings', 'tentacles', 'mane', 'spots', 'hat', 'blep', 'eyes4', 'stalks', 'legs', 'fishtail', 'tache'];
const TAILS = ['tentacles', 'fishtail'], EYES = ['eye3', 'eyes4', 'stalks'];
const NAME1 = ['Sir', 'Lord', 'Big', 'Little', 'Professor', 'Captain', 'Baron', 'Duchess', 'Mega', 'Saint', 'Doctor', 'Auntie'];
const NAME2 = ['Chonk', 'Biscuit', 'Gerald', 'Noodle', 'Meatball', 'Waffle', 'Pudding', 'Gremlin', 'Loaf', 'Bean', 'Nugget', 'Dumpling', 'Kevin', 'Mochi', 'Crumpet', 'Brian'];
const NAME3 = ['the Yawning', 'of Nowhere', 'the Eternal', 'Jr.', 'the Unbothered', 'III', 'the Round', 'of the Void', 'the Sleepy', 'the Magnificent', 'the Damp', 'of Many Snacks'];
function beastOf(seed) {
  const r = rng(seed), pick = a => a[Math.floor(r() * a.length)];
  let x = r() * FUR.reduce((a, f) => a + f[4], 0), fur = FUR[0];
  for (const f of FUR) if ((x -= f[4]) < 0) { fur = f; break; }
  const traits = [pick(TRAITS)], clash = (a, b) => a === b || (TAILS.includes(a) && TAILS.includes(b)) || (EYES.includes(a) && EYES.includes(b));
  for (const chance of [0.8, 0.3]) if (r() < chance) { const t = pick(TRAITS); if (!traits.some(x => clash(x, t))) traits.push(t); }
  return { seed: String(seed), fur, traits, open: r() < 0.5, name: pick(NAME1) + ' ' + pick(NAME2) + ' ' + pick(NAME3) };
}
function beastSVG(b, cls = '') {
  const [kind, c, st, belly] = b.fur, has = t => b.traits.includes(t), dark = kind === 'midnight';
  const eye = dark ? '#FFD45C' : '#2A1714', ink = dark ? '#E9E4FF' : '#3A1E16', pink = '#F29AA6';
  let back = '', top = '', face = '';
  if (has('wings')) back += `<g class="tr"><path d="M26 72C6 56 2 38 9 30c3 11 8 14 12 10 0 11 4 15 9 17z" fill="${st}"/><path d="M94 72c20-16 24-34 17-42-3 11-8 14-12 10 0 11-4 15-9 17z" fill="${st}"/></g>`;
  if (has('mane')) { let m = ''; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; m += `<circle cx="${(60 + 37 * Math.cos(a)).toFixed(1)}" cy="${(70 + 33 * Math.sin(a)).toFixed(1)}" r="11" fill="${st}"/>`; } back += `<g class="tr">${m}</g>`; }
  back += has('tentacles')
    ? `<g class="tr" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round"><path d="M100 100c16 2 20-12 12-18"/><path d="M102 106c18 8 24-8 16-12"/><path d="M94 111c10 12 24 8 20 0"/></g>`
    : has('fishtail') ? `<g class="tr"><path d="M100 100c10-2 14-8 14-14" fill="none" stroke="${c}" stroke-width="8" stroke-linecap="round"/><path d="M112 88l8-14-2 13 2 13z" fill="${st}"/></g>`
    : `<path d="M97 101c21-1 22-27 7-31" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round"/><path d="M110 82l7-3M109 92l7 1" stroke="${st}" stroke-width="3" stroke-linecap="round"/>`;
  if (has('horns')) top += `<g class="tr" fill="#F4E3C3"><path d="M43 48c-7-10 0-20 4-22-1 8 2 14 6 18z"/><path d="M77 48c7-10 0-20-4-22 1 8-2 14-6 18z"/></g>`;
  if (has('antenna')) top += `<g class="tr"><path d="M60 47c-5-12 3-20 6-25" fill="none" stroke="${st}" stroke-width="2.5" stroke-linecap="round"/><circle class="glow" cx="66" cy="21" r="5.5" fill="#FFD25A"/></g>`;
  if (has('stalks')) top += `<g class="tr"><path d="M50 50c-6-12-10-20-12-30M70 50c6-12 10-20 12-30" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round"/><circle cx="38" cy="18" r="7" fill="#FFF8EE"/><circle cx="82" cy="18" r="7" fill="#FFF8EE"/><circle cx="39" cy="19" r="3" fill="${eye}"/><circle cx="81" cy="19" r="3" fill="${eye}"/></g>`;
  if (has('hat')) top += `<g class="tr thatt"><path d="M47 47L60 13l13 34z" fill="#FF6FA8"/><path d="M51 37h18M55 27h10" stroke="#FFD25A" stroke-width="2.5"/><circle cx="60" cy="13" r="4.5" fill="#FFD25A"/></g>`;
  const eyePair = b.open
    ? `<circle cx="47" cy="66" r="6" fill="#FFF8EE"/><circle cx="73" cy="66" r="6" fill="#FFF8EE"/><ellipse cx="47" cy="66.5" rx="2.2" ry="4.6" fill="${eye}"/><ellipse cx="73" cy="66.5" rx="2.2" ry="4.6" fill="${eye}"/>`
    : `<path d="M41 67q6-6 12 0M67 67q6-6 12 0" fill="none" stroke="${dark ? eye : ink}" stroke-width="3" stroke-linecap="round"/>`;
  face += '<g class="ey">' + eyePair + '</g>';
  if (has('eye3')) face += `<g class="tr"><circle cx="60" cy="57" r="5.5" fill="#FFF8EE"/><ellipse cx="60" cy="57.5" rx="2" ry="4" fill="${eye}"/></g>`;
  if (has('eyes4')) face += `<g class="tr"><circle cx="45" cy="56" r="3.6" fill="#FFF8EE"/><circle cx="75" cy="56" r="3.6" fill="#FFF8EE"/><circle cx="45" cy="56.4" r="1.7" fill="${eye}"/><circle cx="75" cy="56.4" r="1.7" fill="${eye}"/></g>`;
  const legs = has('legs') ? `<g class="tr" fill="${belly}"><ellipse cx="24" cy="110" rx="6" ry="4"/><ellipse cx="34" cy="114" rx="6" ry="4"/><ellipse cx="96" cy="110" rx="6" ry="4"/><ellipse cx="86" cy="114" rx="6" ry="4"/><ellipse cx="60" cy="116" rx="6" ry="4"/></g>` : '';
  const tache = has('tache') ? `<path class="tr" d="M60 76c-6-4-14-4-19 2 5-2 10-1 13 2 3 1 5 0 6-4 1 4 3 5 6 4 3-3 8-4 13-2-5-6-13-6-19-2z" fill="${dark ? '#E9E4FF' : '#3A1E16'}"/>` : '';
  const spots = has('spots') ? `<g class="tr" fill="${st}" opacity=".7"><circle cx="33" cy="90" r="4.5"/><circle cx="88" cy="96" r="3.5"/><circle cx="38" cy="78" r="2.8"/><circle cx="84" cy="82" r="4"/><circle cx="27" cy="99" r="2.5"/></g>` : '';
  return `<svg class="beast ${cls}" viewBox="0 0 120 124" aria-hidden="true"><g class="bd">${back}` +
    `<path d="M13 106C6 80 20 48 60 46c40 2 54 34 47 60-5 13-89 13-94 0z" fill="${c}"/>` +
    `<path d="M29 61l5-33 20 19zM91 61l-5-33-20 19z" fill="${c}"/><path d="M34 53l2-17 11 11zM86 53l-2-17-11 11z" fill="${pink}" opacity=".85"/>${top}` +
    `<path d="M54 50q2.5 5 0 9.5M60 48.5v10.5M66 50q-2.5 5 0 9.5M22 84q8 1 13-3M21 94q8 1 12-2M98 84q-8 1-13-3M99 94q-8 1-12-2" fill="none" stroke="${st}" stroke-width="3" stroke-linecap="round"/>` +
    `<ellipse cx="60" cy="96" rx="33" ry="18" fill="${belly}"/>${spots}${legs}<ellipse cx="42" cy="113" rx="9" ry="5" fill="${belly}"/><ellipse cx="78" cy="113" rx="9" ry="5" fill="${belly}"/>` +
    `<ellipse cx="60" cy="77" rx="14" ry="9" fill="${belly}"/>${face}<path d="M56.5 72h7l-3.5 4z" fill="${pink}"/>${tache}` +
    `<path class="mc" d="M54 78q3 3 6 0q3 3 6 0" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>` +
    `<g class="mo"><ellipse cx="60" cy="82" rx="6.5" ry="5.8" fill="#4A1424"/><ellipse cx="60" cy="85" rx="4" ry="2.3" fill="${pink}"/></g>` +
    (has('blep') ? `<path class="tr" d="M58.3 79q1.7 6 3.4 0z" fill="${pink}"/>` : '') +
    `<path d="M41 75l-19-4M41 79l-20 1M79 75l19-4M79 79l20 1" stroke="${dark ? '#9C95C2' : '#FFF4E6'}" stroke-width="1.3" stroke-linecap="round" opacity=".85"/></g></svg>`;
}
// The den: every session of 10+ minutes in the focus log (bigger sessions, bigger creatures)
function den() {
  const D = (S.flog && S.flog.days) || {}, out = [];
  for (const day of Object.keys(D).sort().reverse()) for (const [id, m] of Object.entries(D[day])) if (m >= 10) out.push({ id, m, day });
  return out;
}
function denHTML() {
  const L = den();
  let h = `<div class="den"><div class="den-h"><h2>Your den</h2>${L.length ? `<span class="n">${L.length} ${L.length === 1 ? 'creature' : 'creatures'}</span>` : ''}</div>`;
  if (!L.length) return h + '<p class="empty">Finish a focus session of 10 minutes or more and its creature moves in here.</p></div>';
  h += '<div class="den-g">' + L.slice(0, 48).map(x => { const b = beastOf(x.id);
    return `<button class="dc ${x.m >= 50 ? 'z3' : x.m >= 25 ? 'z2' : 'z1'}" data-act="beast" data-seed="${esc(x.id)}" data-m="${x.m}" data-d="${x.day}" aria-label="${esc(b.name)}" title="${esc(b.name)}">${beastSVG(b)}</button>`; }).join('');
  return h + `</div>${L.length > 48 ? `<p class="empty">And ${L.length - 48} more, the den is getting crowded.</p>` : ''}</div>`;
}

function focusViewHTML() {
  const f = S.focus, st = fstate(f), d = draft(), o = FSET();
  const t = S.tasks.get(f ? f.taskId : d.taskId), label = f ? f.label : d.label, flow = f ? f.mode === 'flow' : d.mode === 'flow';
  const L = look(t || { title: label || 'focus study' }), brk = st && st.phase !== 'work', col = brk ? (f.long ? COLORS.sky : COLORS.mint) : L.c;
  const running = f && st && st.phase !== 'done' && !f.pausedAt;
  let h = `<section class="focusv${brk ? ' brk' : ''}${S.zen ? ' zen' : ''}" data-keep style="${tone(col)}"><div class="fx">`;
  const ring = (frac, time, mode) => `<div class="ring${running ? ' run' : ''}"><svg viewBox="0 0 220 220" aria-hidden="true">` +
    `<circle cx="110" cy="110" r="92" fill="none" stroke="color-mix(in srgb,var(--tc) 18%,transparent)" stroke-width="12"/>` +
    `<path id="fring" class="wav${running ? ' go' : ''}" d="${wavePath(0, running ? WAVE.amp : 0)}" pathLength="100" fill="none" stroke="var(--tc)" stroke-width="10" stroke-linecap="round" stroke-dasharray="100 100" stroke-dashoffset="${(100 * (1 - frac)).toFixed(2)}"/></svg>` +
    `<div class="tt"><div class="bw${bstate(st)}" id="bw" style="--g:${bgrow(st).toFixed(3)};--k:${knitK(st).toFixed(3)}">${beastSVG(beastOf(f ? f.id : d.next))}${KNIT}${f ? '' : '<i class="zz">z<b>z</b></i>'}</div><span id="ftime" class="num">${time}</span><small id="fmode">${mode}</small></div></div>`;
  const stepper = (k, name, val) => `<div class="step"><span>${name}</span><div class="line"><button class="ib sb" data-act="fo-step" data-k="${k}" data-v="-1" aria-label="Less ${name.toLowerCase()} time"${val <= 1 ? ' disabled' : ''}>−</button><b class="num">${val} min</b><button class="ib sb" data-act="fo-step" data-k="${k}" data-v="1" aria-label="More ${name.toLowerCase()} time">+</button></div></div>`;
  const taskDone = t && isDone(t, t.repeat ? todayStr() : null);
  const doneBtn = t && !taskDone ? '<button class="btn" data-act="fo-done">Mark task done</button>' : '';
  const every = Math.max(2, o.focusEvery || 4);
  const dots = (round, doneNow) => { const k = ((round - 1) % every) + (doneNow ? 1 : 0); return `<div class="fdots" aria-label="Session ${((round - 1) % every) + 1} of ${every} before a long break">${Array.from({ length: every }, (_, i) => `<i class="${i < k ? 'on' : ''}${i === ((round - 1) % every) && !doneNow ? ' cur' : ''}"></i>`).join('')}</div>`; };
  const zenBtn = `<button class="ib zbtn" data-act="fo-zen" aria-label="${S.zen ? 'Leave full screen' : 'Full screen'}" title="${S.zen ? 'Leave full screen' : 'Full screen'}"><svg class="i" viewBox="0 0 24 24">${S.zen ? '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>' : '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'}</svg></button>`;
  if (!f) {
    h += `<div class="seg fmode" role="group" aria-label="Timer or stopwatch"><button data-act="fo-mode" data-v="timer" aria-pressed="${!flow}">Timer</button><button data-act="fo-mode" data-v="flow" aria-pressed="${flow}">Stopwatch</button></div>`;
    h += `<div class="flabel"><input id="fo-label" value="${esc(label)}" placeholder="What are you focusing on? (optional)" aria-label="What are you focusing on (optional)">${d.taskId || label ? `<button class="x" data-act="fo-unlink" aria-label="Clear">${I.x}</button>` : ''}</div>`;
    const rec = focusStats().recent.filter(x => x !== label);
    if (rec.length) h += `<div class="frec">${rec.map(x => `<button class="chip" data-act="fo-tag" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>`;
    if (!flow) h += '<div class="seg fpre">' + PRESETS.map(([w, b]) => `<button data-act="fo-preset" data-w="${w}" data-b="${b}" aria-pressed="${d.work === w && d.brk === b}">${w} / ${b}</button>`).join('') + '</div>';
    h += ring(flow ? 0 : 1, flow ? '00:00' : V.pad(d.work) + ':00', flow ? 'Counts up' : 'Ready');
    h += flow ? '<p class="fmsg">Work until your focus fades, then tap “Take a break”. The break is sized to how long you worked: 5 min after up to 25, up to 15 min after 90+.</p>'
      : '<div class="steps">' + stepper('work', 'Focus', d.work) + stepper('brk', 'Break', d.brk) + '</div>';
    h += `<div class="fbtns"><button class="btn pri big" data-act="fo-start">${PLAY}${flow ? 'Start stopwatch' : 'Start focus'}</button></div>`;
    if (!flow) h += rdBox('focus');
  } else {
    if (label) h += `<div class="ftask" style="${tone(L.c)}">${t ? `<span class="cap">${ico(L.icon)}</span>` : ''}<b>${esc(label)}</b></div>`;
    if (st.phase === 'done') {
      h += ring(1, 'Done', 'Session complete') + (f.mode !== 'flow' ? dots(f.round || 1, true) : '') + `<p class="fmsg">Nice work: ${hm(Math.round(f.work))} of focus.</p>`;
      h += `<div class="fbtns">${doneBtn}<button class="btn pri" data-act="fo-again">${PLAY}Start another</button><button class="btn" data-act="fo-stop">Finish</button></div>`;
    } else {
      const frac = st.flow ? (st.done % LAP) / LAP : st.left / st.total;
      const mode = st.flow ? 'Stopwatch' : brk ? (f.long ? 'Long break' : 'Break') : 'Focus';
      h += ring(frac, mmss(st.flow ? st.done : st.left), mode + (f.pausedAt ? ' · paused' : '')) + (f.mode !== 'flow' ? dots(f.round || 1, brk) : '');
      if (brk) h += `<p class="fmsg">${f.long ? 'Long break. Get away from the screen for a bit: a walk, a snack, some water.' : 'Focus done. Stand up, stretch, get some water.'}</p>`;
      h += '<div class="fbtns">' + (f.pausedAt ? `<button class="btn pri" data-act="fo-resume">${PLAY}Resume</button>` : '<button class="btn pri" data-act="fo-pause">Pause</button>') +
        (st.flow ? '<button class="btn" data-act="fo-skip">Take a break</button>' : `<button class="btn" data-act="fo-skip">${brk ? 'End break' : 'Skip to break'}</button>`) +
        (!brk && !st.flow ? '<button class="btn" data-act="fo-plus">+5 min</button>' : '') + `${brk ? doneBtn : ''}<button class="btn del" data-act="fo-stop">Stop</button></div>`;
    }
  }
  h += hfHTML() + awFocusHTML();
  // ambient sound
  h += `<div class="fsnd"><span class="lb">${ico('music')}Sound while focusing</span><div class="seg">${SOUNDS.map(([k, n]) => `<button data-act="fo-sound" data-v="${k}" aria-pressed="${(o.focusSound || 'off') === k}">${n}</button>`).join('')}</div>` +
    (o.focusSound && o.focusSound !== 'off' ? `<input type="range" id="fo-vol" min="0.02" max="1" step="0.02" value="${o.focusVol}" aria-label="Sound volume">` : '') + '</div>';
  h += dskHTML();
  const bn = beastOf(f ? f.id : d.next), short = !f && !flow && d.work < 10;
  h += `<p class="bname">${f ? (st.phase === 'work' ? 'Growing: ' : 'Raised: ') : 'Up next: '}<b translate="no">${esc(bn.name)}</b>${short ? '<br><span class="muted">Creatures only move into your den after 10+ minutes of focus.</span>' : ''}</p>`;
  const s = focusStats(), goal = o.focusGoal || 0, pct = goal ? Math.min(100, Math.round(s.mins / goal * 100)) : 0;
  h += `<div class="fstats"><div><b class="num">${s.n}</b><span>${s.n === 1 ? 'session' : 'sessions'} today</span></div><div><b class="num">${hm(s.mins)}</b><span>focused today</span></div><div><b class="num">${hm(s.week)}</b><span>this week</span></div></div>`;
  if (goal) h += `<div class="fgoal"><div class="fg-h"><span>Daily goal</span><b>${hm(s.mins)} of ${hm(goal)}${pct >= 100 ? ' ✓' : ''}</b></div><div class="fg-bar"><i style="transform:scaleX(${pct / 100})"></i></div></div>`;
  const mx = Math.max(30, ...s.days.map(x => x.m)), td = todayStr();
  h += `<div class="fweek"><div class="fw-b">${s.days.map(x => `<div class="fwd${x.d === td ? ' td' : ''}${x.d > td ? ' fut' : ''}" title="${V.fmtDay(x.d)}: ${hm(x.m)}"><i style="height:${Math.round(x.m / mx * 100)}%"></i><span>${V.DAY_SHORT[V.weekday(x.d)][0]}</span></div>`).join('')}</div>` +
    (s.by.length ? `<div class="fw-t">${s.by.map(([k, m]) => `<span><b>${esc(k)}</b> ${hm(m)}</span>`).join('')}</div>` : '') + '</div>';
  h += focusPathHTML() + `<div class="fopts"><button class="btn" data-act="fo-opts">Timer settings</button></div>`;
  return h + denHTML() + '</div>' + zenBtn + '</section>';
}
const NBLOCK = () => T2('Notifications are blocked. To allow them, click the icon just left of the web address, switch Notifications on, then reload.', 'Уведомления заблокированы. Нажми значок слева от адреса сайта, включи «Уведомления» и обнови страницу.');
function focusOptsHTML() {
  const o = FSET(), sw = (id, on, label, note) => `<label class="tog"><input type="checkbox" id="${id}"${on ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>${label}</b>${note ? `<small>${note}</small>` : ''}</span></label>`;
  const opt = (vals, cur, fmt) => vals.map(v => `<option value="${v}"${v === cur ? ' selected' : ''}>${fmt(v)}</option>`).join('');
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  return `<div class="sh-h"><h2 id="shTitle">Timer settings</h2>${xBtn}</div>` +
    `<div class="fld"><span class="lb">Long break</span><div class="line"><select class="sel" id="fs-long" aria-label="Long break length">${opt([10, 15, 20, 25, 30], o.focusLong, v => v + ' min')}</select><span style="color:var(--mut)">after every</span><select class="sel" id="fs-every" aria-label="Sessions before a long break">${opt([2, 3, 4, 5, 6], o.focusEvery, v => v + ' sessions')}</select></div>` +
    '<p class="note-s">The dots under the timer show where you are. Classic Pomodoro is a 15-minute break after 4 sessions.</p></div>' +
    `<div class="fld"><span class="lb">Daily focus goal</span><select class="sel" id="fs-goal" aria-label="Daily focus goal">${opt([0, 30, 60, 90, 120, 180, 240, 300], o.focusGoal, v => v ? hm(v) : 'No goal')}</select></div>` +
    '<div class="fld">' + sw('fs-auto', o.focusAuto, 'Start the next focus automatically', 'When a break ends, the next session begins by itself.') +
    sw('fs-awake', o.focusAwake, 'Keep the screen on', NATIVE ? 'The timer works with the screen off too. If this is on, phone time apps count the whole session as time on Dingus.' : 'While a session runs and Dingus is open.') +
    sw('fs-notify', o.focusNotify && perm === 'granted', 'Notify me when focus or a break ends', perm === 'denied' ? NBLOCK() : perm === 'unsupported' ? 'This browser can’t show notifications.' : 'Shows when Dingus is open but in the background, e.g. on the laptop.') + '</div>' +
    `<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="close">Done</button></div>`;
}
// how big the creature is: it starts as a sleepy bean and reaches full size when the focus part ends
function bgrow(st) { return !st ? 0.62 : st.phase === 'work' ? 0.55 + 0.45 * Math.min(1, st.done / (st.flow ? LAP : st.total)) : 1; }
function bstate(st) { const g = bgrow(st); return (g >= 0.78 ? ' grown' : '') + (st && st.phase !== 'work' ? ' yawn' : '') + (!st ? ' idle' : '') + (st && st.phase === 'work' ? ' knit' + (S.focus && S.focus.pausedAt ? ' held' : '') : ''); }
const knitK = st => !st ? 0 : st.phase !== 'work' ? 1 : Math.min(1, st.done / (st.flow ? LAP : st.total));
// Knitting, drawn over the creature (same 120×124 drawing space): two needles that click, a yarn ball that turns, a scarf that grows
const KNIT = '<svg class="knit" viewBox="0 0 120 124" aria-hidden="true"><path class="yarn" d="M93 106C84 100 74 99 63 96" fill="none" stroke="var(--tc)" stroke-width="1.6" stroke-linecap="round"/>' +
  '<g class="ball"><circle cx="100" cy="108" r="9" fill="var(--tc)"/><path d="M93 104q7 2 13 9M92 109q8-1 15 4M96 100q4 6 4 17" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="1.2"/></g>' +
  '<g class="scarf"><path d="M53 96h14v27H53z" fill="var(--tc)"/><path d="M53 101h14M53 107h14M53 113h14M53 119h14" stroke="rgba(255,255,255,.55)" stroke-width="2.2"/></g>' +
  '<g class="nd nd1"><path d="M37 79L71 102" stroke="#6B4226" stroke-width="3.2" stroke-linecap="round"/><circle cx="37" cy="79" r="3.2" fill="#FFD25A"/></g>' +
  '<g class="nd nd2"><path d="M83 79L49 102" stroke="#6B4226" stroke-width="3.2" stroke-linecap="round"/><circle cx="83" cy="79" r="3.2" fill="#FFD25A"/></g></svg>';
function fUpdate() {
  const f = S.focus, st = fstate(f), bar = $('#fbar'), onView = S.view === 'focus';
  if (st && S.fphase && st.phase !== S.fphase) { // the clock moved on: focus → break → done
    if (S.fphase === 'work') {
      chime('work'); logFocus(f, f.work);
      const msg = (f.work >= 10 ? beastOf(f.id).name + ' moved into your den. ' : 'Focus done. ') + 'Time for a ' + (f.long ? 'long ' : '') + f.brk + '-minute break.';
      toast(msg); notify('Focus done', msg);
      goalCheck();
    } else if (S.fphase === 'break') {
      chime('break'); notify('Break over', 'Ready for the next session?');
      if (FSET().focusAuto && st.phase === 'done' && Date.now() - (f.startedAt + (f.work + f.brk) * 60000) < 120000) { focusAct('fo-again'); return; }
      toast('Break over.');
    }
    S.fphase = st.phase;
    if (onView) render();
  }
  if (st && onView && st.phase !== 'done') {
    const tm = $('#ftime'), rg = $('#fring');
    if (tm) rollTo(tm, mmss(st.flow ? st.done : st.left), 300);
    if (rg) { rg.setAttribute('stroke-dashoffset', (100 * (1 - (st.flow ? (st.done % LAP) / LAP : st.left / st.total))).toFixed(2)); if (rg.classList.contains('go') === !!f.pausedAt) { rg.classList.toggle('go', !f.pausedAt); rg.setAttribute('d', wavePath(0, f.pausedAt ? 0 : WAVE.amp)); } }
    const bw = $('#bw'); if (bw) { bw.style.setProperty('--g', bgrow(st).toFixed(3)); bw.style.setProperty('--k', knitK(st).toFixed(3)); bw.className = 'bw' + bstate(st); }
  }
  // countdown in the window title (laptop taskbar), like most web timers
  const ttl = st && st.phase !== 'done' ? `${mmss(st.flow ? st.done : st.left)} ${st.flow ? 'Stopwatch' : st.phase === 'work' ? 'Focus' : 'Break'}${f.pausedAt ? ' (paused)' : ''} · Dingus` : 'Dingus';
  if (document.title !== ttl) document.title = ttl;
  soundSync(); wakeSync(); beatSync();
  if (!bar) return;
  if (!st || onView) { if (!lifeBar(bar)) bar.hidden = true; return; }
  bar.dataset.act = 'focus-show';
  const t = S.tasks.get(f.taskId), L = look(t || { title: f.label || 'study' }), col = st.phase === 'work' ? L.c : COLORS.mint;
  bar.hidden = false; bar.setAttribute('style', tone(col));
  bar.innerHTML = `<span class="fdot" aria-hidden="true"></span><b>${st.flow ? 'Stopwatch' : st.phase === 'work' ? 'Focus' : st.phase === 'break' ? 'Break' : 'Focus done'}</b><span class="ft">${esc(f.label || '')}</span>` +
    `<span class="num">${st.phase === 'done' ? '' : mmss(st.flow ? st.done : st.left) + (f.pausedAt ? ' · paused' : '')}</span>`;
}
function goalCheck() {
  const g = FSET().focusGoal, s = focusStats(), td = todayStr();
  if (g && s.mins >= g && S.settings.goalHit !== td) { S.settings.goalHit = td; saveSettings(); setTimeout(() => toast('Daily focus goal reached: ' + hm(s.mins) + ' today.'), 2500); }
}
beat(fUpdate, 1000);
function focusOpen(taskId) { // from a task: link it, unless a session is already running
  if (!S.focus) { const t = S.tasks.get(taskId), d = draft(); d.taskId = taskId; d.label = t ? t.title : ''; }
  go('focus');
}
function focusAct(a, b) {
  const f = S.focus, now = Date.now(), d = draft();
  if (a === 'fo-step') {
    const k = b.dataset.k, n = +b.dataset.v, v = d[k], step = n > 0 ? (v < 10 ? 1 : 5) : (v <= 10 ? 1 : 5);
    d[k] = k === 'work' ? Math.max(1, Math.min(180, v + step * n)) : Math.max(1, Math.min(60, v + step * n));
    if (v > 10 && d[k] < 10 && n < 0) d[k] = 10; // 15 → 10, then minute by minute
    if (k !== 'work' || !d.easy) { S.settings[k === 'work' ? 'focusWork' : 'focusBreak'] = d[k]; saveSettings(); } // on an easier day, the usual length stays as it was
  }
  if (a === 'fo-preset') { d.work = +b.dataset.w; d.brk = +b.dataset.b; if (!d.easy) S.settings.focusWork = d.work; S.settings.focusBreak = d.brk; saveSettings(); }
  if (a === 'fo-mode') { d.mode = b.dataset.v === 'flow' ? 'flow' : 'timer'; S.settings.focusMode = d.mode; saveSettings(); }
  if (a === 'fo-tag') { d.label = b.dataset.v; d.taskId = null; }
  if (a === 'fo-unlink') { d.taskId = null; d.label = ''; }
  if (a === 'fo-start' || a === 'fo-again') {
    audio(); // unlock sound on this tap so the chime can play later
    const src = a === 'fo-start' || !f ? d : { label: f.label, taskId: f.taskId, mode: f.flowed ? 'flow' : f.mode, work: f.origWork || d.work, brk: d.brk };
    S.focus = Object.assign(newSession(src, a === 'fo-again' && f ? (f.round || 1) + 1 : 1), { id: a === 'fo-start' ? d.next || newId() : newId() });
    S.focus.origWork = S.focus.work;
    d.next = newId();
    S.fphase = 'work'; saveFocus();
  }
  if (a === 'fo-pause' && f) { f.pausedAt = now; saveFocus(); }
  if (a === 'fo-resume' && f) { audio(); hfGap(f, now); f.startedAt += now - f.pausedAt; f.pausedAt = null; saveFocus(); }
  if (a === 'fo-plus' && f) { f.work += 5; saveFocus(); toast('5 more minutes'); }
  if (a === 'fo-skip' && f) {
    const st = fstate(f); hfGap(f, now);
    if (f.mode === 'flow') { // stopwatch → a break sized to the work (Flowtime)
      const mins = Math.max(1 / 60, st.done / 60000);
      f.mode = 'timer'; f.flowed = true; f.work = Math.round(mins * 100) / 100; f.brk = flowBreak(mins); f.startedAt = now - f.work * 60000; f.pausedAt = null;
      f.cut = 1; logFocus(f, mins); chime('work');
      toast((mins >= 10 ? beastOf(f.id).name + ' moved into your den. ' : '') + `You focused ${hm(Math.round(mins))}. Take ${f.brk} minutes.`); goalCheck();
    } else {
      if (st.phase === 'work') { f.cut = 1; logFocus(f, st.done / 60000); goalCheck(); } // cut short: what was done is logged here, so nothing is left to catch up on
      f.startedAt = now - (st.phase === 'work' ? f.work : f.work + f.brk) * 60000; f.pausedAt = null;
    }
    S.fphase = fstate(f).phase; saveFocus();
  }
  if (a === 'fo-stop' && f) {
    const st = fstate(f); hfGap(f, now); if (st.phase === 'work') logFocus(f, st.done / 60000);
    d.label = f.label; d.taskId = f.taskId; S.focus = null; S.fphase = null; S.zen = false; saveFocus();
  }
  if (a === 'fo-done' && f) { const t = S.tasks.get(f.taskId), td = t && t.repeat ? todayStr() : null; if (t && !isDone(t, td)) toggleDone(t.id, td); toast('Marked done'); }
  if (a === 'fo-sound') {
    audio(); S.settings.focusSound = b.dataset.v; saveSettings();
    const live = S.focus && fstate(S.focus).phase === 'work' && !S.focus.pausedAt;
    if (S.ssnd) lifeAct('sl-stop');
    if (!live && b.dataset.v !== 'off') { S.fpreview = true; soundPlay(b.dataset.v); clearTimeout(S.fpt); S.fpt = setTimeout(() => { S.fpreview = false; soundSync(); }, 4000); } // a 4-second taste
    else { S.fpreview = false; soundPlay(live ? b.dataset.v : 'off'); }
  }
  if (a === 'fo-zen') {
    S.zen = !S.zen; document.body.classList.toggle('zen', S.zen);
    try { if (S.zen && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); if (!S.zen && document.fullscreenElement) document.exitFullscreen(); } catch (_) {}
  }
  if (a === 'fo-opts') { openSheet('focusopts'); return; }
  render(); fUpdate();
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && S.zen) { S.zen = false; document.body.classList.remove('zen'); render(); } });

function initialScroll() {
  if (S.day === todayStr()) return Math.max(0, Y(nowMin() - 90));
  const f = itemsOn(S.day).find(o => o.start);
  return f ? Math.max(0, Y(V.toMin(f.start) - 45)) : 0;
}
function stripHTML() {
  const mon = V.mondayOf(S.day), td = todayStr();
  let h = '<div class="strip" role="group" aria-label="Days of this week">';
  for (let i = 0; i < 7; i++) {
    const d = V.addDays(mon, i), items = itemsOn(d);
    const dots = items.filter(o => !o.done).slice(0, 4).map(o => `<i style="background:${look(o.t).c}"></i>`).join('');
    h += `<button class="sd${d === S.day ? ' sel' : ''}${d === td ? ' td' : ''}" data-act="openday" data-d="${d}" aria-label="${V.DAY_LONG[i + 1]} ${V.ddmm(d)}, ${items.length} tasks"${d === S.day ? ' aria-current="date"' : ''}>` +
      `<span class="sdw">${V.DAY_SHORT[i + 1].slice(0, 1)}</span><span class="sdn">${+d.slice(8)}</span><span class="sdots">${dots}</span></button>`;
  }
  return h + '</div>';
}

/* ---------- Week ---------- */
function weekHTML() {
  const mon = S.week, td = todayStr(), tray = trayFor(mon), nd = noDate();
  let h = '<section class="week" data-keep>';
  if (tray.length) h += `<div class="sec"><h2>${T2('This week, no day yet', 'На неделе, день не выбран')} <span class="n">${tray.length}</span></h2>${tray.map(o => rowHTML(o)).join('')}</div>`;
  h += '<div class="wgrid">';
  for (let i = 0; i < 7; i++) {
    const d = V.addDays(mon, i), items = itemsOn(d);
    h += `<div class="wday${d === td ? ' today' : ''}"><button class="wd-h" data-act="openday" data-d="${d}" aria-label="Open ${V.DAY_LONG[i + 1]} ${V.ddmm(d)}"><b>${V.DAY_SHORT[i + 1]}</b><span>${V.ddmm(d)}</span><em>${I.chev}</em></button>`;
    const dues = [...S.tasks.values()].filter(t => t.deadline === d && !t.done && !t.repeat && !items.some(o => o.t.id === t.id));
    const xe = extOn(d), bl = billRows(d);
    h += items.length || dues.length || xe.length || bl ? bl + xe.map(extRow).join('') + items.map(o => rowHTML(o)).join('') + dues.map(t => rowHTML(occ(t, null), { tag: 'Deadline' })).join('') : '<p class="empty">Nothing planned</p>';
    h += '</div>';
  }
  h += '</div>';
  if (nd.length) h += `<details class="nd"${S.ndOpen ? ' open' : ''}><summary>${I.chev}No date <span class="n">${nd.length}</span></summary>${nd.map(o => rowHTML(o)).join('')}</details>`;
  return h + '</section>';
}

/* ---------- Month ---------- */
function monthHTML() {
  const [y, m] = S.month.split('-').map(Number), first = S.month + '-01', start = V.mondayOf(first), td = todayStr();
  const weeks = Math.ceil((V.weekday(first) - 1 + V.dim(y, m)) / 7);
  let h = '<section class="month" data-keep><div class="mgrid">' + [1, 2, 3, 4, 5, 6, 7].map(i => V.DAY_SHORT[i].slice(0, 1)).map(x => `<div class="mh">${x}</div>`).join('');
  for (let i = 0; i < weeks * 7; i++) {
    const d = V.addDays(start, i), items = itemsOn(d), open = items.filter(o => !o.done).length;
    const ct = !items.length ? '<span class="ct none"></span>' : open ? `<span class="ct">${open}</span>` : `<span class="ct all">${I.ok}</span>`;
    const md = '<span class="mdots">' + extOn(d).slice(0, 2).map(e => `<i class="xd" style="background:${COLORS[e.c]}"></i>`).join('') + items.filter(o => !o.done).slice(0, 4 - Math.min(2, extOn(d).length)).map(o => `<i style="background:${look(o.t).c}"></i>`).join('') + '</span>';
    const due = [...S.tasks.values()].some(t => t.deadline === d && !t.done && !t.repeat);
    const lbl = `${V.fmtDay(d)}: ${items.length ? open + ' to do, ' + (items.length - open) + ' done' : 'no tasks'}${due ? ', a deadline' : ''}${billLabel(d)}`;
    h += `<button class="mc${d.slice(0, 7) !== S.month ? ' out' : ''}${d === td ? ' today' : ''}${d < td ? ' past' : ''}" data-act="openday" data-d="${d}" aria-label="${lbl}"><span class="dn">${+d.slice(8)}</span>${ct}${md}${billMark(d)}${due ? `<span class="mdue">${I.due}</span>` : ''}</button>`;
  }
  return h + '</div></section>';
}

/* ---------- Year: a heatmap of what got done (TickTick's year view) ---------- */
function yearHTML() {
  const y = S.year, td = todayStr(), M = yearMetric(S.ymet), D = M.D;
  let total = 0, cnt = 0, best = null;
  for (const [d, n] of Object.entries(D)) if (d.startsWith(y + '-') && n > 0) { total += n; cnt++; if (!best || n > D[best]) best = d; }
  let h = `<section class="year" data-keep style="--yc:${M.col}">${ymetSeg(M.k)}<p class="ysum">${M.sum(y, total, cnt, best)}</p><div class="ygrid">`;
  for (let m = 1; m <= 12; m++) {
    const first = y + '-' + V.pad(m) + '-01', off = V.weekday(first) - 1, n = V.dim(y, m);
    h += `<div class="ym"><button class="ymh" data-act="ymonth" data-v="${y}-${V.pad(m)}">${V.MONTH_LONG[m - 1].slice(0, 3)}</button><div class="ymg">` + '<i></i>'.repeat(off);
    for (let d = 1; d <= n; d++) { const ds = y + '-' + V.pad(m) + '-' + V.pad(d), c = D[ds] || 0, lb = V.fmtDay(ds) + ': ' + (c ? M.say(c) : 'nothing');
      h += `<button class="yd l${M.lvl(c)}${ds === td ? ' td' : ''}${ds > td ? ' fut' : ''}" data-act="openday" data-d="${ds}" aria-label="${esc(lb)}" title="${esc(lb)}"></button>`; }
    h += '</div></div>';
  }
  return h + '</div><div class="ylegend"><span>Less</span><i class="yd l0"></i><i class="yd l1"></i><i class="yd l2"></i><i class="yd l3"></i><i class="yd l4"></i><span>More</span></div></section>';
}

/* ---------- search (TickTick's quick search) ---------- */
function searchHTML() {
  return `<div class="sh-h"><h2 id="shTitle">Search</h2>${xBtn}</div><div class="fld"><input class="tin" id="s-q" type="search" placeholder="Search everything" value="${esc(S.q || '')}" aria-label="Search everything" enterkeyhint="search"></div><div id="s-res">${searchResults()}</div>`;
}
function searchResults() {
  const raw = (S.q || '').trim(), q = raw.toLowerCase(), td = todayStr();
  if (!q) return searchHint();
  const hits = [...S.tasks.values()].filter(t => [t.title, t.notes, ...(t.subtasks || []).map(x => x.text)].join('\n').toLowerCase().includes(q)), [nav, more] = searchMore(raw);
  if (!hits.length) return nav || more ? nav + more : `<p class="empty">Nothing matches “${esc(raw)}”. Try a shorter word.</p>`;
  const when = t => t.repeat ? (V.occursOn(t, td) ? td : V.nextOccurrence(t, td)) : t.date;
  const up = [], none = [], past = [];
  for (const t of hits) { const d = when(t); if (!t.repeat && t.done) past.push(t); else if (d && d < td) past.push(t); else if (d || t.week) up.push(t); else none.push(t); }
  up.sort((a, b) => (when(a) || a.week).localeCompare(when(b) || b.week));
  past.sort((a, b) => (when(b) || '').localeCompare(when(a) || ''));
  const grp = (title, L) => L.length ? `<h3 class="sgh">${title} <span class="n">${L.length}</span></h3>` + L.slice(0, 40).map(t => rowHTML(occ(t, t.repeat ? when(t) : null), { tag: whenLabel(t.repeat ? when(t) : t.date, t.week) })).join('') : '';
  return nav + grp('Coming up', up) + grp('No date', none) + grp('Done or past', past) + more;
}

/* ---------- header + render ---------- */
function renderHeader() {
  const td = todayStr(); let h1, sub, here, jl;
  if (S.view === 'day') {
    const d = S.day, rel = d === td ? 'Today' : d === V.addDays(td, 1) ? 'Tomorrow' : d === V.addDays(td, -1) ? 'Yesterday' : null;
    h1 = rel || V.DAY_LONG[V.weekday(d)]; sub = rel ? (isWide() ? V.DAY_LONG : V.DAY_SHORT)[V.weekday(d)] + ' ' + V.ddmm(d) : V.ddmm(d) + '/' + d.slice(0, 4);
    here = d === td; jl = 'Today';
  } else if (S.view === 'week') {
    const cur = curWeek(), w = S.week;
    h1 = w === cur ? 'This week' : w === V.addDays(cur, 7) ? 'Next week' : w === V.addDays(cur, -7) && w !== V.mondayOf(td) ? 'Last week' : 'Week of ' + V.ddmm(w);
    sub = V.ddmm(w) + ' – ' + V.ddmm(V.addDays(w, 6)); here = w === cur; jl = 'This week';
  } else if (S.view === 'focus') {
    const st = focusStats(); h1 = 'Focus'; sub = st.n ? T2(`${st.n} session${st.n > 1 ? 's' : ''} · ${hm(st.mins)} today`, `${st.n} ${ruN(st.n, 'сеанс', 'сеанса', 'сеансов')} · ${hm(st.mins)} сегодня`) : 'No sessions yet today'; here = true; jl = '';
  } else if (S.view === 'life') {
    const L = lifeHead(); h1 = L.h1; sub = L.sub; here = true; jl = '';
  } else if (S.view === 'home') {
    const L = homeHead(); h1 = L.h1; sub = L.sub; here = true; jl = '';
  } else if (S.view === 'year') {
    h1 = String(S.year); sub = 'Every square is a day'; here = S.year === +td.slice(0, 4); jl = 'This year';
  } else {
    const [y, m] = S.month.split('-').map(Number);
    h1 = V.MONTH_LONG[m - 1]; sub = String(y); here = S.month === td.slice(0, 7); jl = 'This month';
  }
  $('#h1').textContent = h1; $('#sub').textContent = sub;
  document.querySelectorAll('.top [data-act=prev],.top [data-act=next]').forEach(b => { b.hidden = !isCal(S.view); });
  const cs = $('#cseg'); if (cs) { cs.hidden = !isCal(S.view); const ch = isCal(S.view) ? calSegHTML() : ''; if (cs.innerHTML !== ch) cs.innerHTML = ch; }
  const bk = $('#back'); if (bk) { bk.hidden = !(S.view === 'life' && S.life && !navTabs().includes(S.life)); $('.top').classList.toggle('subv', !bk.hidden); }
  const pg = $('#prog'); pg.innerHTML = '';
  if (S.view === 'day') {
    const items = itemsOn(S.day), n = items.length, k = items.filter(o => o.done).length;
    if (n) {
      const C = 2 * Math.PI * 6.5;
      pg.innerHTML = `<span class="pgi" title="${k} of ${n} done"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="none" stroke="var(--s3)" stroke-width="3"/><circle cx="8" cy="8" r="6.5" fill="none" stroke="var(--acc)" stroke-width="3" stroke-linecap="round" stroke-dasharray="${(C * k / n).toFixed(1)} ${C.toFixed(1)}"/></svg>${k}${isWide() ? ' of ' : '/'}${n}${isWide() ? ' done' : ''}</span>`;
    }
    const e = S.day === td && eta();
    if (e) pg.innerHTML += `<span class="eta" title="Time left on today's tasks, and roughly when you'll finish">${I.clock}${isWide() ? hm(e.left) + ' left, finish around ' : '~'}${e.fin >= 1440 ? 'after midnight' : V.fromMin(e.fin)}</span>`;
  }
  const j = $('#jump'), sm = !isWide(); j.hidden = here; j.classList.toggle('sq', sm); j.setAttribute('aria-label', jl || 'Today');
  const jh = sm ? JCAL(+td.slice(8)) : esc(jl); if (j.dataset.k !== jh) { j.dataset.k = jh; j.innerHTML = jh; } // on the phone: a small calendar with today's date, so the title has room
  navSync(); const ct = curTab();
  document.querySelectorAll('[data-act=tab]').forEach(b => {
    if (b.dataset.v === ct) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  tabInd();
  document.body.classList.toggle('noqa', S.view === 'life' && (S.life === 'gym' || S.life === 'sleep'));
  qaSync(); document.body.classList.toggle('nightmode', !!S.night);
}
/* If a page can't be drawn, it says so and the rest of Dingus carries on */
function brokenHTML(sheet) {
  return `<div class="card brk"><h2 class="ch">${T2('This page couldn’t be shown', 'Не удалось показать эту страницу')}</h2><p>${T2('Something saved here can’t be read. The other pages still work, and nothing has been deleted.', 'Что-то из сохранённого не читается. Остальные страницы работают, ничего не удалено.')}</p>` +
    `<div class="row2"><button class="btn pri" data-act="brk-load">${T2('Reload', 'Обновить')}</button><button class="btn" data-act="export-all">${T2('Export all', 'Сохранить копию')}</button>${sheet ? `<button class="btn" data-act="close">${T2('Close', 'Закрыть')}</button>` : ''}</div></div>`;
}
function render() {
  if (S.dragging) return;
  try { draw(); S.broken = false; }
  catch (e) {
    if (!S.broken) oopsLog(e, 'drawing ' + S.view + (S.life ? '/' + S.life : '')); S.broken = true;
    $('#main').innerHTML = `<section class="lv"><div class="lx">${brokenHTML()}</div></section>`;
    try { renderHeader(); } catch (_) { try { navSync(); } catch (_) {} }
  }
}
function draw() {
  homeFresh();
  renderHeader();
  const main = $('#main'), key = S.view + (S.view === 'day' ? S.day : S.view === 'week' ? S.week : S.view === 'focus' ? '' : S.view === 'life' ? (S.life || '') : S.view === 'home' ? '' : S.view === 'year' ? S.year + S.ymet : S.month);
  const keep = S.lastKey === key ? [...main.querySelectorAll('[data-keep]')].map(el => el.scrollTop) : null;
  const ae = document.activeElement, fid = ae && ae.id && main.contains(ae) && ae.tagName === 'INPUT' ? ae.id : null, fval = fid ? ae.value : '', fat = !fid && keep ? focusAt(main) : null; // keep focus across redraws
  main.innerHTML = S.view === 'home' ? homeHTML() : S.view === 'day' ? dayHTML() : S.view === 'week' ? weekHTML() : S.view === 'focus' ? focusViewHTML() : S.view === 'life' ? lifeHTML() : S.view === 'year' ? yearHTML() : monthHTML();
  svGround();
  if (S.view === 'day' && fitDay()) main.innerHTML = dayHTML(); // second pass at the measured scale (same frame, no flicker)
  S.drawnAt = Date.now();
  if (fid) { const n = document.getElementById(fid); if (n) { n.value = fval; n.focus(); } } else if (fat) focusTo(main, fat);
  const els = [...main.querySelectorAll('[data-keep]')];
  if (keep) els.forEach((el, i) => { if (keep[i] != null) el.scrollTop = keep[i]; });
  else if (S.view === 'day' && $('#tlwrap')) $('#tlwrap').scrollTop = initialScroll();
  S.lastKey = key;
  svDress(!keep); if (!keep) headFresh();
  const nd = main.querySelector('details.nd:not(.hd)');
  if (nd && !nd.classList.contains('hd')) nd.addEventListener('toggle', () => { S.ndOpen = nd.open; try { localStorage.setItem('vasek.nd', nd.open ? '1' : '0'); } catch (_) {} });
  const hd = main.querySelector('details.hd'); if (hd) hd.addEventListener('toggle', () => { S.hdOpen = hd.open; });
  fUpdate(); remindSync(); rollAfter(); requestAnimationFrame(fitText); navNote(); extraAfter(); // fit after the Russian translation has run
}
// The title shrinks as a page scrolls. On a page that can't scroll it used to stay as the last page left it, with the line under it gone
function headFresh() { // two frames without it, rather than measuring the page here, which would lay it out twice
  const L = document.querySelectorAll('.ttl h1,.ttl p'); for (const e of L) e.style.animation = 'none';
  requestAnimationFrame(() => requestAnimationFrame(() => { for (const e of L) e.style.animation = ''; }));
}
let rq = 0;
function scheduleRender() {
  if (rq) return;
  rq = requestAnimationFrame(() => { rq = 0; render(); if (S.sheet === 'review') renderSheet(); });
}

/* ---------- routines ----------
   Structured / Tiimo-style routines: a named set of steps saved once and dropped onto any day in one tap.
   Each use creates its own task (so ticking steps today doesn't tick them tomorrow). */
const routineList = () => [...S.routines.values()].sort((a, b) => (a.order || 0) - (b.order || 0));
const routineFor = title => { const k = String(title || '').trim().toLowerCase(); return k ? routineList().find(r => r.name.trim().toLowerCase() === k) || null : null; };
function routineMeta(r) {
  const bits = [plural((r.steps || []).length, 'step')];
  if (r.start) bits.push(r.start); if (r.duration) bits.push(V.fmtDur(r.duration));
  return bits.join(' · ');
}
function routineTask(r, d, over = {}) {
  return newTask({ title: r.name, date: d, week: null, start: over.start !== undefined ? over.start : r.start || null, duration: over.duration || r.duration || null,
    repeat: null, priority: over.priority || 'medium', color: r.color || null, icon: r.icon || null,
    subtasks: (r.steps || []).map(st => ({ id: 's' + Math.random().toString(36).slice(2, 8), text: st.text, done: false })) });
}
function useRoutine(id, d) {
  const r = S.routines.get(id); if (!r || !store.tasks) return;
  const t = routineTask(r, d); putTask(t); addedToast(t);
}
const routineDay = () => S.view === 'day' ? S.day : todayStr();
function routinesHTML() {
  const d = routineDay(), list = routineList(), lbl = d === todayStr() ? 'Today' : whenLabel(d, null);
  let h = `<div class="sh-h"><h2 id="shTitle">Routines</h2>${xBtn}</div><p class="sub">A routine is a set of steps you add to a day in one tap, like a morning routine. Each time you add it, you get a fresh checklist.</p>`;
  if (!list.length) h += '<div class="alldone"><b>No routines yet</b>Make one below, or open a task with steps and tap “Save as routine”.</div>';
  h += list.map(r => { const L = look({ title: r.name, color: r.color, icon: r.icon });
    return `<div class="row rrow" data-rid="${esc(r.id)}" style="${tone(L.c)}"><span class="cap">${ico(L.icon)}</span>` +
      `<button class="rt" data-act="r-edit"><span class="ti">${esc(r.name)}</span><span class="meta"><span>${esc(routineMeta(r))}</span></span></button>` +
      `<button class="pill rgo" data-act="r-use">+ ${esc(lbl)}</button></div>`; }).join('');
  return h + '<div class="sh-f"><button class="btn" data-act="r-new">New routine</button><span class="sp"></span><button class="btn pri" data-act="close">Done</button></div>';
}
let R = null; // routine being edited
function openRoutine(r) {
  r = r || {};
  R = { id: r.id || null, name: r.name || '', steps: clone(r.steps || []), timed: !!r.start, start: r.start || '07:30', duration: r.duration || null, color: r.color || null, icon: r.icon || null, order: r.order, createdAt: r.createdAt };
  openSheet('routine');
  if (!R.name) setTimeout(() => { const el = $('#r-name'); if (el) el.focus(); }, 60);
}
function routineHTML() {
  const f = R, seg = (act, v, l, on) => `<button data-act="${act}" data-v="${v}" aria-pressed="${on}">${esc(l)}</button>`;
  let h = `<div class="sh-h"><button class="ib" data-act="r-back" aria-label="Back to routines">${I.left}</button><h2 id="shTitle">${f.id ? 'Edit routine' : 'New routine'}</h2>${xBtn}</div>`;
  h += `<div class="fld"><input class="tin" id="r-name" placeholder="Name, e.g. Morning routine" value="${esc(f.name)}" aria-label="Routine name" enterkeyhint="next"></div>`;
  h += '<div class="fld subs"><span class="lb">Steps</span>' + f.steps.map((st, i) =>
    `<div class="row srow"><span class="stepn">${i + 1}</span><span class="rt"><span class="ti">${esc(st.text)}</span></span>` +
    (i ? `<button class="x" data-act="r-up" data-i="${i}" aria-label="Move step up">${I.up}</button>` : '') +
    `<button class="x" data-act="r-del" data-i="${i}" aria-label="Remove step">${I.x}</button></div>`).join('') +
    '<div class="sub-in"><input id="r-step" placeholder="Add a step, e.g. drink creatine" aria-label="New step" enterkeyhint="done"><button class="btn" data-act="r-add">Add</button></div></div>';
  const [hh, mm] = f.start.split(':');
  const hours = Array.from({ length: 24 }, (_, i) => V.pad(i)).map(x => `<option${x === hh ? ' selected' : ''}>${x}</option>`).join('');
  const mins = [...new Set(['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55', mm])].sort().map(x => `<option${x === mm ? ' selected' : ''}>${x}</option>`).join('');
  h += `<div class="fld"><span class="lb">Usual time</span><div class="line"><div class="seg">${seg('r-timed', '0', 'Any time', !f.timed)}${seg('r-timed', '1', 'At a time', f.timed)}</div>` +
    (f.timed ? `<span class="line"><select class="sel num" id="r-h" aria-label="Hour">${hours}</select><b>:</b><select class="sel num" id="r-m" aria-label="Minutes">${mins}</select></span>` : '') + '</div>';
  const durs = [5, 10, 15, 20, 30, 45, 60, 90, 120]; if (f.duration && !durs.includes(f.duration)) durs.push(f.duration), durs.sort((a, b) => a - b);
  h += `<div class="line" style="margin-top:10px"><label for="r-dur" style="color:var(--mut);font-size:14px;min-width:52px">Length</label><select class="sel" id="r-dur"><option value="">Not set</option>` +
    durs.map(n => `<option value="${n}"${n === f.duration ? ' selected' : ''}>${V.fmtDur(n)}</option>`).join('') + '</select></div>' +
    '<p class="note-s">You can still drag it to another time after adding it.</p></div>';
  h += `<div class="sh-f">${f.id ? '<button class="btn del" data-act="r-delete">Delete</button>' : ''}<span class="sp"></span><button class="btn" data-act="r-back">Cancel</button><button class="btn pri" data-act="r-save">Save</button></div>`;
  return h;
}
function addStep() {
  const el = $('#r-step'), v = el && el.value.trim(); if (!v) return;
  R.steps.push({ id: newId(), text: v }); renderSheet(); const n = $('#r-step'); if (n) n.focus();
}
function saveRoutine() {
  const el = $('#r-step'); if (el && el.value.trim()) R.steps.push({ id: newId(), text: el.value.trim() }); // a typed step that wasn't added yet
  const name = R.name.trim();
  if (!name) { const n = $('#r-name'); n.focus(); n.placeholder = 'Give the routine a name first'; return; }
  const id = R.id || newId();
  putRoutine({ id, name, steps: R.steps, start: R.timed ? R.start : null, duration: R.duration, color: R.color, icon: R.icon, order: R.order, createdAt: R.createdAt });
  R = null; openSheet('routines'); toast('Routine saved');
}
function routineFromForm() {
  const f = F, name = f.title.trim();
  if (!name || !f.subtasks.length) return;
  const ex = routineFor(name), id = ex ? ex.id : newId();
  putRoutine({ id, name, steps: f.subtasks.map(st => ({ id: newId(), text: st.text })), start: f.when === 'date' && f.timed ? f.start : null, duration: f.duration, color: f.color, icon: f.icon, order: ex && ex.order, createdAt: ex && ex.createdAt });
  toast(ex ? 'Routine updated: ' + name : 'Saved as a routine: ' + name);
}
function routineChips(d) {
  const list = routineList(); if (!list.length) return '';
  const lbl = d === todayStr() ? 'today' : whenLabel(d, null);
  return `<div class="rout"><div class="hab-h"><h2>Routines</h2><button class="lnk" data-act="routines">Edit</button></div><div class="hbs">` +
    list.map(r => { const L = look({ title: r.name, color: r.color, icon: r.icon });
      return `<button class="hb rchip" data-act="r-use" data-rid="${esc(r.id)}" style="${tone(L.c)}" aria-label="Add ${esc(r.name)} to ${esc(lbl)}"><span class="cap">${ico(L.icon)}</span><span class="hbt"><b>${esc(r.name)}</b><small>+ ${esc(routineMeta(r))}</small></span></button>`; }).join('') + '</div></div>';
}

/* ---------- quick add ---------- */
function renderPreview() {
  const pv = $('#pv'), q = S.qa;
  if (q && q.bill) return billPreview(q, pv);
  if (q && q.habit) return homePreview(q, pv);
  if (q && q.life) return lifePreview(q, pv);
  $('#qaadd').disabled = !q || !q.title || !store.tasks;
  if (!q) { pv.hidden = true; pv.innerHTML = ''; return; }
  const tm = q.start ? q.start + (q.duration ? ' · ' + V.fmtDur(q.duration) : '') : (q.evening ? 'This evening' + (q.duration ? ', ' + V.fmtDur(q.duration) : '') : q.duration ? V.fmtDur(q.duration) : 'No time');
  const chips = [
    [I.cal, whenLabel(q.date, q.week), !q.date && !q.week],
    [I.clock, tm, !q.start && !q.duration],
    [I.rep, q.repeat ? V.repeatLabel(q.repeat, q.date) : "Doesn't repeat", !q.repeat],
    [I.flag, cap(q.priority) + ' priority', !q.priorityGiven],
  ];
  if (q.deadline) chips.splice(1, 0, [I.due, dueText(q.deadline), false]);
  const r = !q.event && !q.repeat && routineFor(q.title), L = r ? look({ title: r.name, color: r.color, icon: r.icon }) : look({ title: q.title });
  if (r && !q.start && r.start && (q.date || !q.week)) chips[1] = [I.clock, r.start + (r.duration ? ' · ' + V.fmtDur(r.duration) : ''), false];
  if (r && !q.date && !q.week) chips[0] = [I.cal, 'Today', false];
  if (q.event) { chips.pop(); chips[1] = [I.clock, q.start ? q.start + '–' + V.fromMin(Math.min(1439, V.toMin(q.start) + (q.duration || 60))) : 'All day', !q.start]; }
  const bell = q.title ? remLine(newTask(fromParse(q))) : ''; // when it will remind you, before you press Add
  pv.innerHTML = (r ? `<p class="rnote">${I.list}Your routine · ${esc(plural(r.steps.length, 'step'))}: ${esc(r.steps.map(x => x.text).join(', '))}</p>` : '') + `<div class="pv-h"><span class="cap" style="${tone(L.c)}">${ico(L.icon)}</span><b class="${q.title ? '' : 'empty-t'}">${q.title ? esc(r ? r.name : q.title) : q.event ? 'Type a name for the event' : 'Type a name for the task'}</b></div><div class="chips">` +
    chips.map(([ic, l, dim]) => `<button type="button" class="chip${dim ? ' dim' : ''}" data-act="qaedit">${ic}<span>${esc(l)}</span></button>`).join('') +
    '</div>' + (q.repeat && q.repeat.type === 'daily' && !q.start && q.title ? '<button type="button" class="chip mkh" data-act="qa-habit">' + CHECK + 'Make it a daily habit instead</button>' : '') + (q.event ? '' : lifeTaskChip(q) + billChip(q)) + (bell ? `<p class="pv-rem">${BELL}<span>${bell}</span></p>` : '') + '<p>Tap a detail to change it, or press Add.</p>';
  pv.hidden = false;
}
function clearQA() { $('#qain').value = ''; S.qa = null; renderPreview(); }
function fromParse(q) {
  if (q.event) return { title: q.title, notes: '', date: q.date || todayStr(), week: null, start: q.start, duration: q.start ? q.duration || 60 : null, repeat: q.repeat, priority: 'medium', subtasks: [], deadline: null, evening: false, kind: 'event' };
  const r = routineFor(q.title);
  if (r && !q.repeat) { const t = routineTask(r, q.date || (q.week ? null : todayStr()), { start: q.start || undefined, duration: q.duration, priority: q.priority }); if (q.week) { t.date = null; t.week = q.week; t.start = null; } t.deadline = q.deadline || null; t.evening = !!q.evening && !t.start; return t; }
  return { title: q.title, notes: '', date: q.date, week: q.week, start: q.start, duration: q.duration, repeat: q.repeat, priority: q.priority, subtasks: [], deadline: q.deadline || null, evening: !!q.evening };
}
function newTask(fields) {
  return Object.assign({ id: newId(), createdAt: Date.now(), done: false, doneAt: null, doneDates: {}, overrides: {}, subtasks: [], notes: '' }, fields);
}

/* ---------- sheets ---------- */
function openSheet(kind) {
  sheetHi(); shEnter(kind); S.sheet = kind; $('#scrim').hidden = false; $('#sheet').scrollTop = 0; renderSheet(); fUpdate();
  if (kind === 'form' && F && !F.title) setTimeout(() => { const el = $('#f-title'); if (el) el.focus(); }, 60);
}
function closeSheet() {
  const was = S.sheet;
  S.sheet = null; F = null; R = null; S.rvPick = null; lifeClose(was);
  sheetBye(); $('#scrim').hidden = true; $('#sheet').innerHTML = ''; shLeave();
  fUpdate();
  if (was !== 'review') setTimeout(maybeReview, 300);
  setTimeout(maybeHabits, 350);
}
function renderSheet() {
  const sh = $('#sheet'), top = sh.scrollTop, at = focusAt(sh);
  try { homeFresh(); sh.innerHTML = sheetHTML(); }
  catch (e) { oopsLog(e, 'sheet ' + S.sheet); sh.innerHTML = brokenHTML(true); }
  const h = sh.querySelector('.sh-h h2'); if (h && !$('#shTitle')) h.id = 'shTitle'; // the sheet's name, for a screen reader
  sh.scrollTop = top; if (at && !focusTo(sh, at)) sh.focus({ preventScroll: true });
}
function sheetHTML() {
  if (S.sheet === 'postcard') return wpcHTML();
  return S.sheet === 'form' ? formHTML() : S.sheet === 'review' ? reviewHTML() : S.sheet === 'settings' ? settingsHTML()
    : S.sheet === 'habits' ? habitsSheetHTML() : S.sheet === 'habits-today' ? habitsTodayHTML()
    : S.sheet === 'routines' ? routinesHTML() : S.sheet === 'routine' ? routineHTML() : S.sheet === 'search' ? searchHTML() : S.sheet === 'focusopts' ? focusOptsHTML()
    : S.sheet === 'text' ? textHTML() : S.sheet === 'import' ? importHTML() : S.sheet === 'hedit' ? heditHTML() : S.sheet === 'wrev' ? wrHTML() : (labSheet(S.sheet) ?? draftsSheet(S.sheet) ?? weatherSheet(S.sheet) ?? stepsSheet(S.sheet) ?? hobbySheet(S.sheet) ?? lockSheet(S.sheet) ?? readySheet(S.sheet) ?? eveningSheet(S.sheet) ?? swapSheet(S.sheet) ?? affordSheet(S.sheet) ?? bodySheet(S.sheet) ?? remSheet(S.sheet) ?? stopSheet(S.sheet) ?? sleepSheet(S.sheet) ?? plusSheet(S.sheet) ?? lifeSheet(S.sheet));
}
const xBtn = '<button class="ib" data-act="close" aria-label="Close">' + I.x + '</button>';
function calHTML(ym, sel, act) {
  const [y, m] = ym.split('-').map(Number), first = ym + '-01', start = V.mondayOf(first), td = todayStr();
  const weeks = Math.ceil((V.weekday(first) - 1 + V.dim(y, m)) / 7);
  const prev = m === 1 ? (y - 1) + '-12' : y + '-' + V.pad(m - 1), next = m === 12 ? (y + 1) + '-01' : y + '-' + V.pad(m + 1);
  let h = `<div class="cal"><div class="cal-h"><button class="ib" data-act="calnav" data-ym="${prev}" aria-label="Previous month">${I.left}</button><span>${V.MONTH_LONG[m - 1]} ${y}</span>` +
    `<button class="ib" data-act="calnav" data-ym="${next}" aria-label="Next month">${I.chev}</button></div><div class="cal-g">` + [1, 2, 3, 4, 5, 6, 7].map(i => V.DAY_SHORT[i].slice(0, 1)).map(x => `<span>${x}</span>`).join('');
  for (let i = 0; i < weeks * 7; i++) {
    const d = V.addDays(start, i);
    h += `<button class="${d.slice(0, 7) !== ym ? 'out' : ''}${d === td ? ' td' : ''}" data-act="${act}" data-d="${d}" aria-pressed="${d === sel}" aria-label="${V.fmtDay(d)}">${+d.slice(8)}</button>`;
  }
  return h + '</div></div>';
}

/* ---------- task form ---------- */
function openForm(t, fromQA) {
  t = t || {};
  const base = S.view === 'day' ? S.day : todayStr();
  const nextHour = Math.min(23, new Date().getHours() + 1);
  F = {
    id: t.id || null, fromQA: !!fromQA, title: t.title || '',
    when: t.date ? 'date' : t.week ? 'week' : (t.id || fromQA) ? 'none' : 'date',
    date: t.date || base, week: t.week || (S.view === 'week' ? S.week : trayWeek()),
    timed: !!t.start, start: t.start || V.pad(nextHour) + ':00', duration: t.duration || null,
    repeat: t.repeat ? clone(t.repeat) : null, priority: t.priority || 'medium',
    subtasks: clone(t.subtasks || []), notes: t.notes || '', cal: false, calYm: (t.date || base).slice(0, 7),
    color: okCol(t.color), icon: okIco(t.icon),
    kind: t.kind === 'event' ? 'event' : null, nq: t.nq || null,
    deadline: t.deadline || null, evening: !!t.evening && !t.start, dlCal: false, dlYm: (t.deadline || base).slice(0, 7),
  };
  openSheet('form');
}
function formHTML() {
  const f = F, td = todayStr(), seg = (act, v, l, on) => `<button data-act="${act}" data-v="${v}" aria-pressed="${on}">${esc(l)}</button>`;
  const ev = f.kind === 'event';
  let h = `<div class="sh-h"><h2 id="shTitle">${ev ? f.id ? 'Edit event' : 'New event' : f.id ? 'Edit task' : 'New task'}</h2>${f.id && !ev ? `<button class="pill fbtn" data-act="focus-open">${PLAY}Focus</button>` : ''}${xBtn}</div>`;
  h += `<div class="fld"><input class="tin" id="f-title" placeholder="What do you want to do?" value="${esc(f.title)}" aria-label="Task name" enterkeyhint="done">${billFormBtn(f)}</div>`;
  h += `<div class="fld fkind"><div class="seg">${seg('f-kind', 'task', 'Task', !ev)}${seg('f-kind', 'event', 'Event', ev)}</div><p class="note-s">${ev ? 'An event starts and ends by itself. There’s nothing to tick, and it’s never overdue.' : 'A task gets ticked off. If you miss it, Dingus asks about it the next morning.'}</p></div>`;
  h += `<div class="fld"><span class="lb">When</span><div class="seg">${ev ? '' : seg('f-when', 'date', 'On a day', f.when === 'date') + seg('f-when', 'week', f.when === 'week' ? whenLabel(null, f.week) : whenLabel(null, trayWeek()), f.when === 'week') + seg('f-when', 'none', 'No date', f.when === 'none')}</div>`;
  if (f.when === 'date') {
    h += `<div class="line" style="margin-top:10px"><button class="datebtn" data-act="f-cal" aria-expanded="${f.cal}">${I.cal}<span>${esc(V.fmtDay(f.date))}</span></button>` +
      `<button class="pill" data-act="f-quick" data-d="${td}">Today</button><button class="pill" data-act="f-quick" data-d="${V.addDays(td, 1)}">Tomorrow</button></div>`;
    if (f.cal) h += calHTML(f.calYm, f.date, 'f-pick');
  }
  h += '</div>';
  // time + length
  h += '<div class="fld"><span class="lb">Time</span>';
  if (f.when === 'date') {
    const [hh, mm] = f.start.split(':');
    const hours = Array.from({ length: 24 }, (_, i) => V.pad(i)).map(x => `<option${x === hh ? ' selected' : ''}>${x}</option>`).join('');
    const mins = [...new Set(['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55', mm])].sort().map(x => `<option${x === mm ? ' selected' : ''}>${x}</option>`).join('');
    h += `<div class="line"><div class="seg">${seg('f-timed', '0', ev ? 'All day' : 'Any time', !f.timed && !f.evening)}${ev ? '' : seg('f-timed', 'e', 'This evening', !f.timed && f.evening)}${seg('f-timed', '1', 'At a time', f.timed)}</div>` +
      (f.timed ? `<span class="line"><select class="sel num" id="f-h" aria-label="Hour">${hours}</select><b>:</b><select class="sel num" id="f-m" aria-label="Minutes">${mins}</select></span>` : '') + '</div>';
  } else h += '<p class="note-s" style="margin:0 0 6px">Choose “On a day” to give it a time or make it repeat.</p>';
  const durs = [15, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300, 360, 480];
  if (f.duration && !durs.includes(f.duration)) durs.push(f.duration), durs.sort((a, b) => a - b);
  h += `<div class="line" style="margin-top:10px"><label for="f-dur" style="color:var(--mut);font-size:14px;min-width:52px">Length</label><select class="sel" id="f-dur"><option value="">Not set</option>` +
    durs.map(n => `<option value="${n}"${n === f.duration ? ' selected' : ''}>${V.fmtDur(n)}</option>`).join('') + '</select>' + (f.when === 'date' && f.timed && f.duration ? `<span class="muted num">Ends ${V.fromMin((V.toMin(f.start) + f.duration) % 1440)}</span>` : '') + '</div>' + remFormHTML(f) + '</div>';
  // deadline
  if (!ev) h += `<div class="fld"><span class="lb">Deadline</span><div class="line"><div class="seg">${seg('f-dl', 'none', 'None', !f.deadline)}</div>` +
    `<button class="datebtn${f.deadline ? ' on' : ''}" data-act="f-dl" data-v="pick" aria-expanded="${f.dlCal}">${I.due}<span>${f.deadline ? esc(V.fmtDay(f.deadline)) : 'Pick a date'}</span></button></div>`;
  if (!ev && f.dlCal) h += calHTML(f.dlYm, f.deadline, 'f-dlpick').replace(/data-act="calnav"/g, 'data-act="dlnav"');
  if (!ev) h += `<p class="note-s">${f.deadline ? esc(dueText(f.deadline)) + '. ' : ''}A deadline counts down on Today, separate from the day you plan to do it.</p></div>`;
  // repeat
  if (f.when === 'date') {
    const wd = V.weekday(f.date), dom = +f.date.slice(8), cur = f.repeat ? f.repeat.type : 'none';
    const opts = [['none', "Doesn't repeat"], ['daily', 'Every day'], ['weekly', 'Every week on ' + V.DAY_LONG[wd]], ['weekdays', 'On chosen weekdays'], ['monthly', 'Every month on the ' + V.ordinal(dom)]];
    h += `<div class="fld"><label for="f-rep">Repeat</label><select class="sel" id="f-rep">${opts.map(([v, l]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
    if (cur === 'weekdays') h += '<div class="wdays">' + [1, 2, 3, 4, 5, 6, 7].map(i => `<button data-act="f-wd" data-v="${i}" aria-pressed="${f.repeat.days.includes(i)}" aria-label="${V.DAY_LONG[i]}">${V.DAY_SHORT[i].slice(0, 1)}</button>`).join('') + '</div>';
    if (f.id && f.repeat) h += '<p class="note-s">Changes here apply to every repeat.</p>';
    h += '</div>';
  }
  h += colIcoHTML(f);
  if (f.when === 'date' && f.timed) {
    h += '<div class="fld"><span class="lb">Phone reminder</span><div class="line">' +
      `<a class="btn gcal" data-act="gcal" href="${esc(gcalUrl(formTask()))}" target="_blank" rel="noopener">${I.cal}Add to Google Calendar</a>` +
      '<button class="btn" data-act="ics">Calendar file (.ics)</button></div>' +
      `<p class="note-s">Google Calendar then reminds you on your phone, even when Dingus is closed.${f.repeat ? ' The repeat is added too.' : ''}</p></div>`;
  }
  if (!ev) h += `<div class="fld"><span class="lb">Priority</span><div class="seg pr">${['high', 'medium', 'low'].map(p => seg('f-pr', p, cap(p), f.priority === p)).join('')}</div></div>`;
  if (!ev) h += '<div class="fld subs"><span class="lb">Subtasks</span>' + f.subtasks.map((s, i) =>
    `<div class="row${s.done ? ' done' : ''}"><button class="tick sm" data-act="f-subtick" data-i="${i}" aria-label="${s.done ? 'Mark step not done' : 'Mark step done'}"><i>${I.check}</i></button>` +
    `<span class="rt"><span class="ti">${esc(s.text)}</span></span><button class="x" data-act="f-subdel" data-i="${i}" aria-label="Remove step">${I.x}</button></div>`).join('') +
    '<div class="sub-in"><input id="f-sub" placeholder="Add a step" aria-label="New subtask" enterkeyhint="done"><button class="btn" data-act="f-subadd">Add</button></div>' +
    (f.subtasks.length && f.title.trim() ? `<button class="pill mkr" data-act="f-routine">${I.list}${routineFor(f.title) ? 'Update routine “' + esc(f.title.trim()) + '”' : 'Save as routine'}</button>` : '') + '</div>';
  h += `<div class="fld"><label for="f-notes">Notes</label><textarea class="tin" id="f-notes" rows="3">${esc(f.notes)}</textarea></div>`;
  h += `<div class="sh-f">${f.id ? '<button class="btn del" data-act="f-del">Delete</button>' : ''}<span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="f-save">Save</button></div>`;
  return h;
}
function addSub() {
  const el = $('#f-sub'); const v = el && el.value.trim(); if (!v) return;
  F.subtasks.push({ id: 's' + Math.random().toString(36).slice(2, 8), text: v, done: false });
  renderSheet(); const n = $('#f-sub'); if (n) n.focus();
}
function saveForm() {
  const f = F, title = f.title.trim();
  if (!title) { const el = $('#f-title'); el.focus(); el.placeholder = 'Give the task a name first'; return; }
  const old = f.id && taskById(f.id);
  const t = old ? clone(old) : newTask({});
  if (f.id) t.id = f.id;
  const now = formBody(f), was = old && shWas();
  if (was) { const b = formBody(was); for (const g of FGROUPS) if (g.every(k => sameAs(b[k], now[k]))) for (const k of g) delete now[k]; } // only what you changed here: your other device may have changed the rest while this was open
  putTask(Object.assign(t, now)); if (f.draft) draftSaved(f.draft); // it came from the draft inbox
  const wasQA = f.fromQA;
  closeSheet();
  if (wasQA) clearQA();
  if (nqAsk(t)) return; // its reminder falls in your sleep hours: ask what to do
  if (old) toast('Saved'); else addedToast(t);
}
const FGROUPS = [['title'], ['notes'], ['priority'], ['subtasks'], ['kind'], ['nq'], ['date', 'week'], ['start', 'evening'], ['duration'], ['repeat'], ['color'], ['icon'], ['deadline']]; // what belongs together
function formBody(f) { // the form as a task
  const ev = f.kind === 'event';
  return {
    title: f.title.trim(), notes: f.notes.trim(), priority: f.priority, subtasks: f.subtasks, kind: ev ? 'event' : null, nq: f.nq || null,
    date: f.when === 'date' ? f.date : null, week: f.when === 'week' ? f.week : null,
    start: f.when === 'date' && f.timed ? f.start : null, duration: f.duration || (ev && f.timed ? 60 : null), repeat: formRepeat(f),
    color: f.color || null, icon: f.icon || null,
    deadline: ev ? null : f.deadline || null, evening: !!(!ev && f.evening && !f.timed && f.when === 'date'),
  };
}

function formRepeat(f) {
  if (f.when !== 'date' || !f.repeat) return null;
  return f.repeat.type === 'monthly' ? { type: 'monthly', day: +f.date.slice(8) }
    : f.repeat.type === 'weekdays' ? { type: 'weekdays', days: f.repeat.days.length ? [...f.repeat.days].sort() : [V.weekday(f.date)] }
    : { type: f.repeat.type };
}
const formTask = () => ({ id: F.id || 'new', title: F.title.trim() || 'Task', notes: F.notes, date: F.date, start: F.start, duration: F.duration, repeat: formRepeat(F) });

/* ---------- calendar: Google Calendar link (main) and .ics file (backup) ---------- */
const TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/London'; } catch (_) { return 'Europe/London'; } })();
const BYDAY = ['', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
function rrule(t) {
  const r = t.repeat; if (!r) return '';
  if (r.type === 'daily') return 'RRULE:FREQ=DAILY';
  if (r.type === 'weekly') return 'RRULE:FREQ=WEEKLY;BYDAY=' + BYDAY[V.weekday(t.date)];
  if (r.type === 'weekdays') return 'RRULE:FREQ=WEEKLY;BYDAY=' + (r.days || []).map(x => BYDAY[x]).join(',');
  if (r.type === 'monthly') return 'RRULE:FREQ=MONTHLY;BYMONTHDAY=' + (r.day || +t.date.slice(8));
  return '';
}
function calTimes(t) {
  const st = (d, m) => d.replace(/-/g, '') + 'T' + V.pad(Math.floor(m / 60)) + V.pad(m % 60) + '00';
  const s = V.toMin(t.start), e = s + (t.duration || 30);
  return { s: st(t.date, s), e: st(e >= 1440 ? V.addDays(t.date, 1) : t.date, e % 1440) };
}
function gcalUrl(t) {
  const c = calTimes(t), q = new URLSearchParams({ action: 'TEMPLATE', text: t.title, dates: c.s + '/' + c.e, ctz: TZ, details: (t.notes ? t.notes + '\n\n' : '') + 'From Dingus' });
  const rr = rrule(t); if (rr) q.set('recur', rr);
  return 'https://calendar.google.com/calendar/render?' + q.toString();
}
function icsFor(t) {
  const c = calTimes(t), e = x => String(x).replace(/\\/g, '\\\\').replace(/[;,]/g, m => '\\' + m).replace(/\r?\n/g, '\\n');
  const now = new Date(), utc = now.getUTCFullYear() + V.pad(now.getUTCMonth() + 1) + V.pad(now.getUTCDate()) + 'T' + V.pad(now.getUTCHours()) + V.pad(now.getUTCMinutes()) + '00Z';
  const lead = Math.max(5, S.settings.remindLead || 10), rr = rrule(t);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dingus//Planner//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', 'UID:' + t.id + '@vasek', 'DTSTAMP:' + utc,
    'DTSTART;TZID=' + TZ + ':' + c.s, 'DTEND;TZID=' + TZ + ':' + c.e, 'SUMMARY:' + e(t.title)].concat(t.notes ? ['DESCRIPTION:' + e(t.notes)] : [], rr ? [rr] : [],
    ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + e(t.title), 'TRIGGER:-PT' + lead + 'M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR']).join('\r\n') + '\r\n';
}
const fileName = s => (s || 'task').replace(/[^\p{L}\p{N} _.-]+/gu, '').trim().slice(0, 60) || 'task';
// Save a file through the artifact's downloads; if this app can't save files, show the text with a Copy button instead
async function saveFile(filename, data, label) {
  const dl = store.dl;
  if (NATIVE) { // in the phone app: into the phone's Downloads folder (phone apps from before 24/12/2026 show the text to copy instead)
    try { await nat('saveFile', { name: filename, text: data }); toast(T2('Saved in your phone’s Downloads folder', 'Сохранено в папке «Загрузки»')); return; } catch (_) {}
  } else if (dl) {
    try { await dl.save({ filename, data }); toast('Saved ' + filename); return; }
    catch (e) {
      const c = e && e.code;
      if (c === 'declined') return;
      if (c === 'rate_limited') { toast('One moment, then try again.'); return; }
    }
  }
  S.textOut = { label, filename, data }; openSheet('text');
}
function textHTML() {
  const o = S.textOut || {};
  return `<div class="sh-h"><h2 id="shTitle">${esc(o.label || 'Copy')}</h2>${xBtn}</div>` +
    `<p class="sub">This app can't save files here, so here's the content instead. Tap Copy, or open Dingus on your laptop to download ${esc(o.filename || 'it')}.</p>` +
    `<textarea class="tin mono" id="t-out" aria-label="${T2('Text to copy', 'Текст для копирования')}" rows="10" readonly>${esc(o.data || '')}</textarea>` +
    '<div class="sh-f"><span class="sp"></span><button class="btn" data-act="close">Close</button><button class="btn pri" data-act="t-copy">Copy</button></div>';
}

/* ---------- in-app reminders (while Dingus is open) ---------- */
S.notified = new Set();
function checkReminders() {
  const td = todayStr(), nm = nowMin(), lead = S.settings.remindLead;
  if (!S.loaded || lead === -1 || lead == null || NATIVE) return; // the phone app sends real notifications instead
  const tm = V.addDays(td, 1);
  for (const [d, o] of itemsOn(td).map(o => [td, o]).concat(lead > 0 && nm + lead >= 1440 ? itemsOn(tm).map(o => [tm, o]) : [])) { // near midnight, tomorrow's first things too
    if (!o.start || o.done) continue;
    const t0 = V.toMin(o.start) + (d === tm ? 1440 : 0), k = o.t.id + '|' + d + '|' + o.start;
    const pre = lead > 0 && nm >= t0 - lead && nm < t0, go = nm >= t0 && nm < t0 + 5;
    if (pre && !S.notified.has(k + 'p')) { S.notified.add(k + 'p'); remind(o, 'In ' + (t0 - nm) + ' min'); }
    else if (go && !S.notified.has(k + 'g')) { S.notified.add(k + 'g'); S.notified.add(k + 'p'); remind(o, 'Starting now'); }
  }
}
function remindLoose() { // on the laptop: things with a day but no time, once, at the time you chose
  if (NATIVE || !S.loaded || document.hidden) return;
  const now = Date.now(); if (!S.remSeen) { S.remSeen = now; return; }
  const L = taskRems(S.remSeen).filter(x => x.at <= now && !x.timed); S.remSeen = now;
  if (L.length) toast(L.length === 1 ? L[0].title + ' · ' + trS(L[0].text) : T2(plural(L.length, 'thing') + ' for today', 'На сегодня: ' + L.length), () => go('day', todayStr()), 'Show');
}
function remind(o, when) {
  const el = $('#remind'), L = look(o.t);
  el.setAttribute('style', tone(L.c)); el.dataset.id = o.t.id;
  el.innerHTML = `<span class="cap">${ico(L.icon)}</span><span class="rmt"><small>${esc(when)} · ${esc(o.start)}</small><b>${esc(o.t.title)}</b></span>` +
    '<button class="btn" data-act="rm-focus">Focus</button><button class="x" data-act="rm-ok" aria-label="Dismiss">' + I.x + '</button>';
  el.hidden = false;
  if (ac) chime('break');
  clearTimeout(S.remT); S.remT = setTimeout(() => { el.hidden = true; }, 3 * 60000);
}
beat(() => { checkReminders(); remindLoose(); }, 15000, () => !NATIVE); // on the laptop they still come while another window or tab is in front

/* ---------- backup: export all / import ---------- */
const plural = (n, w) => RUON && RUW[w] ? n + ' ' + ruN(n, ...RUW[w]) : n + ' ' + w + (n === 1 ? '' : 's');
const okId = id => typeof id === 'string' && /^[A-Za-z0-9_.~:@+-]{1,120}$/.test(id) ? id : newId();
function readBackup(text) {
  let d; try { d = JSON.parse(text); } catch (_) { return toast("That file isn't a Dingus backup."); }
  if (!d || d.app !== 'vasek' || !(Array.isArray(d.tasks) || isObj(d.docs))) return toast("That file isn't a Dingus backup.");
  S.imp = plain(d); S.impCode = ''; openSheet('import');
}
function importHTML() {
  const d = S.imp || {}, when = d.exportedAt ? new Date(d.exportedAt) : null;
  return `<div class="sh-h"><h2 id="shTitle">Import backup</h2>${xBtn}</div>` +
    `<p class="sub">Found ${plural(bkCount(d, 'tasks'), 'task')} and ${plural(bkCount(d, 'habits'), 'habit')}${when && !isNaN(when) ? ', saved on ' + esc(V.ddmm(V.ymd(when)) + '/' + V.ymd(when).slice(0, 4)) : ''}.</p>` +
    (bkAreas(d).length ? `<p class="sub">${T2('Also: ', 'Ещё: ')}${esc(bkAreas(d).join(', '))}.</p>` : '') +
    '<p class="note-s">Everything in the backup is put back. Tasks and habits in both places are replaced by the backup copy. Anything you added since stays, and nothing is deleted.</p>' + impLockHTML(d) +
    `<div class="sh-f"><span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="imp-go">Import</button></div>`;
}
async function importGo() {
  const d = S.imp; if (!d || !await impCodeOK(d)) return; closeSheet();
  if (isObj(d.docs) && store.db) return bkRestore(d); // a full backup (from 24/12/2026 on); older files carry on below
  const tasks = d.tasks.filter(t => t && typeof t === 'object'), habits = (d.habits || []).filter(x => x && typeof x === 'object');
  let n = 0;
  toast('Importing…');
  for (const t of tasks) {
    const id = okId(t.id), b = body(Object.assign({}, t, { title: String(t.title || 'Untitled') }));
    S.tasks.set(id, Object.assign({}, b, { id }));
    if (store.tasks) { try { await store.tasks.doc(id).set(b); } catch (_) { await sleep(800); try { await store.tasks.doc(id).set(b); } catch (e2) { continue; } } }
    if (++n % 20 === 0) toast('Importing… ' + n + ' of ' + tasks.length);
  }
  for (const x of habits) putHabit(Object.assign({}, x, { id: okId(x.id), name: String(x.name || 'Habit') }));
  for (const x of (Array.isArray(d.routines) ? d.routines : []).filter(x => x && typeof x === 'object')) putRoutine(Object.assign({}, x, { id: okId(x.id) }));
  if (d.settings) { if (d.settings.theme) applyTheme(d.settings.theme); if (d.settings.look) applyLook(d.settings.look); for (const k of ['reviewTime', 'focusWork', 'focusBreak', 'remindLead', 'dayStart', 'dayEnd', 'theme', 'look', 'focusLong', 'focusEvery', 'focusAuto', 'focusAwake', 'focusGoal', 'focusSound', 'focusVol', 'focusMode', 'sleep', 'home', 'areas', 'comp', 'remDay']) if (d.settings[k] != null) S.settings[k] = d.settings[k]; saveSettings(); }
  if (d.focusLog && typeof d.focusLog === 'object') { const days = Object.assign({}, d.focusLog, (S.flog && S.flog.days) || {}), tags = Object.assign({}, d.focusTags || {}, (S.flog && S.flog.tags) || {}); const at = (S.flog && S.flog.at) || {}; S.flog = { days, tags, at }; if (store.flog) mergeTo(store.flog, 'flog', { days, tags, at }); }
  lifeImport(d.life);
  if (d.me && typeof d.me === 'object') saveMe({ days: d.me.days || {}, weeks: d.me.weeks || {}, cd: d.me.cd || {} });
  S.imp = null; scheduleRender();
  toast('Imported ' + plural(n, 'task') + ' and ' + plural(habits.length, 'habit') + '.');
}

/* ---------- evening review ---------- */
function afterReview() { return nowMin() >= V.toMin(S.settings.reviewTime || '21:00'); }
function reviewCandidates() {
  const td = todayStr(), after = afterReview(), mon = V.mondayOf(td), sun = V.weekday(td) === 7;
  return [...S.tasks.values()].filter(t => !t.repeat && !t.done && !t.rw && ( // study sessions are looked after by their countdown (runway.js)
    (t.date && (t.date < td || (t.date === td && after))) ||
    (!t.date && t.week && (t.week < mon || (t.week === mon && sun && after)))
  )).sort((a, b) => (a.date || a.week || '').localeCompare(b.date || b.week || '') || (a.start || '').localeCompare(b.start || ''));
}
function reviewRepeats() {
  const td = todayStr(); if (!afterReview()) return [];
  return [...S.tasks.values()].filter(t => t.repeat && V.occursOn(t, td) && !isDone(t, td)).map(t => ({ t, next: V.nextOccurrence(t, td) }));
}
// Opens on app open and when the clock passes the review time; waits if another sheet is open.
function maybeReview(due) {
  if (due) S.reviewDue = true; // the evening card on Home replaces the pop-up; "Choose for each" opens the list
}
function reviewHTML() {
  const list = reviewCandidates(), reps = reviewRepeats(), td = todayStr();
  const wk = V.weekday(td) === 7 ? 'Next week' : 'Later this week';
  let h = `<div class="sh-h"><h2 id="shTitle">Left to do</h2>${xBtn}</div>`;
  if (list.length) {
    h += '<p class="sub">Choose where each unfinished task goes.</p>';
    h += list.map(t => {
      const from = t.date ? (t.date === td ? 'Today' : 'From ' + V.fmtDay(t.date)) : whenLabel(null, t.week);
      const L = look(t);
      return `<div class="rv" data-id="${esc(t.id)}"><div class="row" style="${tone(L.c)}"><span class="cap" aria-hidden="true">${ico(L.icon)}</span>` +
        `<div class="rt"><span class="ti">${esc(t.title)}</span><span class="meta"><span class="num">${esc(from)}${t.start ? ' · ' + t.start : ''}</span></span></div>` +
        `<button class="tick" data-act="rv-done" aria-label="Mark done"><i>${I.check}</i></button></div><div class="seg">` +
        [['tomorrow', 'Tomorrow'], ['week', wk], ['pick', 'Pick a date'], ['none', 'No date'], ['delete', 'Delete']].map(([v, l]) =>
          `<button data-act="rv" data-v="${v}"${v === 'delete' ? ' class="d"' : ''} aria-pressed="${v === 'pick' && S.rvPick === t.id}">${l}</button>`).join('') +
        `</div>${S.rvPick === t.id ? calHTML(S.rvYm, null, 'rv-pick') : ''}</div>`;
    }).join('');
  } else h += '<div class="alldone"><b>All wrapped up</b>Nothing left over from today.</div>';
  if (reps.length) h += '<div class="rv-rep">Repeating tasks move on by themselves: ' + reps.map(o => `<b>${esc(o.t.title)}</b> next on ${esc(o.next ? V.fmtDay(o.next) : '—')}`).join(', ') + '.</div>';
  h += `<div class="sh-f"><span class="sp"></span><button class="btn${list.length ? '' : ' pri'}" data-act="close">${list.length ? 'Later' : 'Done'}</button></div>`;
  return h;
}
function reviewApply(id, v, date) {
  const t0 = S.tasks.get(id); if (!t0) return;
  const t = clone(t0), td = todayStr();
  if (v === 'delete') { removeTask(id); toast('Deleted', () => putTask(clone(t0))); }
  else {
    if (v === 'tomorrow') Object.assign(t, { date: V.addDays(td, 1), week: null });
    if (v === 'week') Object.assign(t, { date: null, start: null, week: trayWeek() });
    if (v === 'date') Object.assign(t, { date, week: null });
    if (v === 'none') Object.assign(t, { date: null, week: null, start: null });
    putTask(t);
  }
  S.rvPick = null; renderSheet();
}

/* ---------- colour themes (personal style, per Google's Material 3 Expressive research) ---------- */
const THEMES = [['garnet', 'Garnet', '#2B111C', '#FFC23D'], ['ginger', 'Ginger', '#2A170D', '#FF8A3D'], ['arc', 'Arc', '#0D1A2E', '#5CE1FF'], ['grape', 'Grape', '#21143A', '#C8EB5A'], ['forest', 'Forest', '#0F2620', '#FFB48A']];
function applyTheme(t) {
  if (!THEMES.some(x => x[0] === t)) t = 'garnet';
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('vasek.theme', t); } catch (_) {}
  barTint();
}
// Two looks: Paper savanna (savanna.js, savanna.css) and the one before it. The five colours belong to the one before.
const LOOKS = ['savanna', 'today'];
function applyLook(l) {
  document.documentElement.dataset.look = l = LOOKS.includes(l) ? l : 'savanna';
  try { localStorage.setItem('vasek.look', l); } catch (_) {}
  barTint();
}
const svOn = () => document.documentElement.dataset.look === 'savanna';
function barTint() { // the phone's own bar at the top takes the colour of the page under it
  const m = document.querySelector('meta[name=theme-color]'), c = svOn() ? svTop() : (THEMES.find(x => x[0] === document.documentElement.dataset.theme) || THEMES[0])[2];
  if (m && m.getAttribute('content') !== c) m.setAttribute('content', c);
}
try { applyLook(localStorage.getItem('vasek.look')); } catch (_) { applyLook(); }
try { applyTheme(localStorage.getItem('vasek.theme') || 'garnet'); } catch (_) { applyTheme('garnet'); }

/* ---------- settings ---------- */
function settingsHTML() {
  const opts = []; for (let m = 16 * 60; m <= 23 * 60 + 30; m += 30) opts.push(V.fromMin(m));
  if (!opts.includes(S.settings.reviewTime)) opts.push(S.settings.reviewTime);
  const H = window.VASEK_HOST || {}; // set by the stand-alone app (Google sign-in); absent inside Claude
  const sync = S.status === 'ready' ? (H.syncText || 'Saved to your Claude account. Your phone and laptop show the same tasks.') : (NOTE[S.status] || '');
  const th = S.settings.theme || 'garnet';
  return `<div class="sh-h"><h2 id="shTitle">Settings</h2>${xBtn}</div>` +
    lookFld() + (svOn() ? '' : `<div class="fld"><span class="lb">Colours</span><div class="themes">${THEMES.map(([k, n, bg, ac]) => `<button class="thm" data-act="theme" data-v="${k}" aria-pressed="${th === k}" style="--tbg:${bg};--tac:${ac}"><i></i>${n}</button>`).join('')}</div></div>`) +
    `<div class="fld"><label for="s-rev">Evening starts at</label><select class="sel num" id="s-rev">${opts.map(o => `<option${o === S.settings.reviewTime ? ' selected' : ''}>${o}</option>`).join('')}</select>` +
    '<p class="note-s">From this time, Home switches to evening: what got done, moving what’s left, tomorrow and winding down. Anything you miss shows up the next morning.</p></div>' +
    '<div class="fld"><span class="lb">Home</span><button class="btn" data-act="h-edit">Edit Home</button><p class="note-s">Hide or reorder cards, choose the numbers at the top, turn off areas you don’t use, and name your companion.</p></div>' +
    `<div class="fld"><span class="lb">Today’s timeline shows</span><div class="line"><select class="sel num" id="s-ds" aria-label="Timeline starts at">${Array.from({ length: 13 }, (_, i) => V.pad(i) + ':00').map(o => `<option${o === (S.settings.dayStart || '07:00') ? ' selected' : ''}>${o}</option>`).join('')}</select>` +
    `<span style="color:var(--mut)">to</span><select class="sel num" id="s-de" aria-label="Timeline ends at">${Array.from({ length: 10 }, (_, i) => V.pad(15 + i) + ':00').map(o => `<option${o === (S.settings.dayEnd || '23:00') ? ' selected' : ''}>${o}</option>`).join('')}</select></div>` +
    '<p class="note-s">Hours outside this are hidden so your whole day fits on the screen. If a task is earlier or later, the timeline stretches to show it.</p></div>' +
    `<div class="fld"><span class="lb">Focus timer</span><div class="line"><label for="s-fw" style="font-size:var(--t1);color:var(--mut)">Focus</label><select class="sel num" id="s-fw">${[15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 90].map(n => `<option value="${n}"${n === (S.settings.focusWork || 25) ? ' selected' : ''}>${n} min</option>`).join('')}</select>` +
    `<label for="s-fb" style="font-size:var(--t1);color:var(--mut)">Break</label><select class="sel num" id="s-fb">${[1, 2, 3, 5, 10, 15, 20, 30].map(n => `<option value="${n}"${n === (S.settings.focusBreak || 5) ? ' selected' : ''}>${n} min</option>`).join('')}</select></div>` +
    '<p class="note-s">These are the starting lengths on the Focus tab. You can also start focus from a task: tap it, then Focus.</p></div>' +
    `<div class="fld"><label for="s-rem">${NATIVE ? 'Reminders for things with a time' : 'Reminder while Dingus is open'}</label><select class="sel" id="s-rem">${[[-1, 'Off'], [0, 'At the start time'], [5, '5 min before'], [10, '10 min before'], [15, '15 min before'], [30, '30 min before']].map(([v, l]) => `<option value="${v}"${v === (S.settings.remindLead ?? 10) ? ' selected' : ''}>${l}</option>`).join('')}</select>` +
    (NATIVE ? '<p class="note-s">Sent as phone notifications, even when Dingus is closed.</p></div>' : '<p class="note-s">For a reminder when Dingus is closed, use the Dingus app on your phone, or open a task with a time and tap Add to Google Calendar.</p></div>') +
    remSetHTML() + plusSetHTML() + labSetHTML() + `<div class="fld"><span class="lb">Your data</span><p style="margin:0 0 13px;font-size:15px">${esc(sync)}</p>` +
    (H.email ? `<div class="line" style="margin-bottom:13px"><span style="color:var(--mut);font-size:var(--t1)">Signed in as ${esc(H.email)}</span><button class="btn" data-act="signout">Sign out</button></div>` : '') +
    '<div class="line"><button class="btn" data-act="export">Export all</button><label class="btn filebtn" for="imp-file">Import<input type="file" id="imp-file" accept=".json,application/json" hidden></label></div>' +
    '<details class="paste"><summary>Paste backup text instead</summary><textarea class="tin mono" id="imp-text" rows="4" placeholder="Paste the text of a Dingus backup here" aria-label="' + T2('Backup text', 'Текст копии') + '"></textarea><button class="btn" data-act="imp-paste">Import pasted text</button></details>' +
    '<p class="note-s">Export saves everything (tasks, habits, focus, sleep, money, gym, food, shopping, settings) as one file. Anyone with the file can read it, so keep it somewhere private.' + (vlOn() ? T2(' Money stays encrypted in it, and opens with your recovery code.', ' «Деньги» в нём остаются зашифрованными и открываются твоим кодом восстановления.') : '') + '</p>' + copiesHTML() + '</div>' +
    (H.version ? `<p class="note-s" style="text-align:center">Dingus version ${esc(H.version.replace(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)$/, '$3/$2/$1 $4:$5'))}</p>` : '');
}

/* ---------- toast ---------- */
let toastT = 0;
function toast(msg, fn, label) {
  const el = $('#toast'), u = $('#toastUndo');
  $('#toastMsg').textContent = msg; u.hidden = !fn; u.textContent = label || 'Undo';
  u.onclick = fn ? () => { fn(); el.hidden = true; } : null;
  el.hidden = false; clearTimeout(toastT);
  toastT = setTimeout(() => { el.hidden = true; }, fn ? 6000 : 2600);
}
// After adding: if the new task lands outside what's on screen, offer to jump to it
function onScreen(t) {
  if (S.view === 'day') return t.date ? t.date === S.day : t.week ? t.week === V.mondayOf(S.day) : true;
  if (S.view === 'week') return t.date ? V.mondayOf(t.date) === S.week : t.week ? t.week === S.week : true;
  return t.date ? t.date.slice(0, 7) === S.month : false;
}
function addedToast(t) {
  const msg = 'Added · ' + whenLabel(t.date, t.week) + (t.start ? ' ' + t.start : '');
  if (onScreen(t)) return toast(msg);
  toast(msg, () => {
    if (t.date) go('day', t.date);
    else if (t.week) go('week', t.week);
    else { S.ndOpen = true; go('week', S.view === 'week' ? S.week : todayStr()); }
  }, 'Show');
}

/* ---------- clicks ---------- */
function focusDate() {
  const td = todayStr();
  return S.view === 'day' ? S.day : S.view === 'week' ? S.week : (S.month === td.slice(0, 7) ? td : S.month + '-01');
}
function go(view, d) {
  if (view === 'day') S.day = d;
  if (view === 'focus') d = todayStr();
  if (view === 'week') S.week = d === todayStr() ? curWeek() : V.mondayOf(d);
  if (view === 'month') S.month = d.slice(0, 7);
  if (view === 'year') S.year = +d.slice(0, 4);
  if (view === 'life') return lifeGo(d);
  if (isCal(view)) setCalv(view);
  S.view = view; render();
}
function shiftMonth(ym, n) { let [y, m] = ym.split('-').map(Number); m += n; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return y + '-' + V.pad(m); }
document.addEventListener('click', e => {
  if (Date.now() < S.noClick) { e.preventDefault(); e.stopPropagation(); return; }
  const b = e.target.closest('[data-act]');
  if (!b) { if (e.target.id === 'scrim' && S.sheet !== 'form') closeSheet(); return; }
  if (lockGate(b.dataset.act, b)) return;
  const act = b.dataset.act, host = b.closest('[data-id]'), id = host ? host.dataset.id : null, hd = host ? host.dataset.date || null : null, v = b.dataset.v;
  switch (act) {
    case 'tab': vtTab(v); break;
    case 'prev': case 'next': {
      const n = act === 'prev' ? -1 : 1;
      if (S.view === 'day') S.day = V.addDays(S.day, n); else if (S.view === 'week') S.week = V.addDays(S.week, 7 * n); else if (S.view === 'year') S.year += n; else S.month = shiftMonth(S.month, n);
      render(); break;
    }
    case 'jump': go(S.view, todayStr()); break;
    case 'xray': xryToggle(); break;
    case 'dsk-on': dskAct(); break;
    case 'wpc-open': case 'wpc-save': wpcAct(act); break;
    case 'openday': go('day', b.dataset.d); break;
    case 'ymonth': go('month', v + '-01'); break;
    case 'search': S.q = ''; openSheet('search'); setTimeout(() => { const q = $('#s-q'); if (q) q.focus(); }, 60); break;
    case 'look': lookPick(v); break;
    case 'sv-focus': focusOpen(v); break;
    case 'theme': S.settings.theme = v; applyTheme(v); saveSettings(); renderSheet(); break;
    case 'tick': if (id) toggleDone(id, hd); break;
    case 'edit': if (id && taskById(id)) openForm(taskById(id)); break;
    case 'settings': openSheet('settings'); break;
    case 'gcal': if (F) b.href = gcalUrl(formTask()); break; // keep the link up to date, then let it open
    case 'ics': if (F) { const t = formTask(); saveFile(fileName(t.title) + '.ics', icsFor(t), 'Calendar file'); } break;
    case 'export': exportAll(); break;
    case 'signout': if (window.VASEK_HOST && window.VASEK_HOST.signOut) stepsForget().then(() => window.VASEK_HOST.signOut()); break;
    case 'imp-paste': { const v = $('#imp-text').value.trim(); if (v) readBackup(v); break; }
    case 'imp-go': importGo(); break;
    case 't-copy': { const ta = $('#t-out'); try { navigator.clipboard.writeText(ta.value).then(() => toast('Copied'), () => { ta.select(); toast('Select all and copy'); }); } catch (_) { ta.select(); } break; }
    case 'rm-ok': $('#remind').hidden = true; break;
    case 'rm-focus': { const id2 = $('#remind').dataset.id; $('#remind').hidden = true; focusOpen(id2); break; }
    case 'habit': { const r = b.closest('[data-hid]'); toggleHabit(r.dataset.hid, S.sheet === 'habits-today' || S.view === 'home' ? todayStr() : S.day, r); if (S.sheet === 'habits-today') setTimeout(() => { renderSheet(); if (!habitList().some(x => !(x.doneDates || {})[todayStr()])) setTimeout(() => { if (S.sheet === 'habits-today') closeSheet(); }, 1300); }, 450); break; }
    case 'h-inline': { const el = $('#h-inline'); if (addHabitText(el && el.value)) { S.hAdd = false; render(); } break; }
    case 'qa-habit': if (S.qa && addHabitNamed(S.qa.title)) clearQA(); break;
    case 'habits': openSheet('habits'); break;
    case 'routines': openSheet('routines'); break;
    case 'beast': { const bn = beastOf(b.dataset.seed); toast(bn.name + ', raised ' + V.fmtDay(b.dataset.d) + ' in ' + hm(+b.dataset.m) + ' of focus'); break; }
    case 'r-new': openRoutine(null); break;
    case 'r-edit': { const r = S.routines.get(b.closest('[data-rid]').dataset.rid); if (r) openRoutine(r); break; }
    case 'r-use': { useRoutine(b.closest('[data-rid]').dataset.rid, routineDay()); if (S.sheet === 'routines') closeSheet(); break; }
    case 'r-back': R = null; openSheet('routines'); break;
    case 'r-save': saveRoutine(); break;
    case 'r-delete': { const r0 = R && R.id && S.routines.get(R.id); if (r0) { removeRoutine(r0.id); R = null; openSheet('routines'); toast('Routine deleted', () => putRoutine(clone(r0))); } break; }
    case 'r-add': addStep(); break;
    case 'r-del': R.steps.splice(+b.dataset.i, 1); renderSheet(); break;
    case 'r-up': { const i = +b.dataset.i; [R.steps[i - 1], R.steps[i]] = [R.steps[i], R.steps[i - 1]]; renderSheet(); break; }
    case 'r-timed': R.timed = b.dataset.v === '1'; renderSheet(); break;
    case 'f-routine': routineFromForm(); renderSheet(); break;
    case 'hd': S.hdOpen = !S.hdOpen; render(); break;
    case 'h-new': S.hAdd = true; render(); { const n = $('#h-inline'); if (n) n.focus(); } break;
    case 'uns': S.unsOpen = !S.unsOpen; try { localStorage.setItem('vasek.uns', S.unsOpen ? '1' : '0'); } catch (_) {} render(); break;
    case 'h-add': addHabit(); break;
    case 'h-del': { const hid = b.closest('[data-hid]').dataset.hid, x0 = S.habits.get(hid); removeHabit(hid); renderSheet(); if (x0) toast('Habit deleted', () => { putHabit(clone(x0)); if (S.sheet === 'habits') renderSheet(); }); break; }
    case 'focus-open': { const fid = F && F.id; closeSheet(); if (fid) focusOpen(fid); break; }
    case 'focus-show': go('focus'); break;
    case 'fo-step': case 'fo-start': case 'fo-again': case 'fo-pause': case 'fo-resume': case 'fo-skip': case 'fo-stop': case 'fo-done': case 'fo-preset': case 'fo-unlink':
    case 'fo-mode': case 'fo-tag': case 'fo-plus': case 'fo-sound': case 'fo-zen': case 'fo-opts': focusAct(act, b); break;
    case 'close': shClose(); break;
    case 'newform': openForm(null); break;
    case 'qaedit': if (S.qa) openForm(Object.assign(fromParse(S.qa), { id: null }), true); break;
    case 'calnav': if (S.sheet === 'form') F.calYm = b.dataset.ym; else S.rvYm = b.dataset.ym; renderSheet(); break;
    // form
    case 'f-kind': F.kind = v === 'event' ? 'event' : null; if (F.kind) { F.when = 'date'; F.evening = false; if (F.timed && !F.duration) F.duration = 60; } renderSheet(); break;
    case 'f-when': F.when = v; if (v !== 'date') F.repeat = null; renderSheet(); break;
    case 'f-cal': F.cal = !F.cal; F.calYm = F.date.slice(0, 7); renderSheet(); break;
    case 'f-quick': case 'f-pick': F.date = b.dataset.d; F.cal = false; renderSheet(); break;
    case 'f-timed': F.timed = v === '1'; F.evening = v === 'e'; renderSheet(); break;
    case 'f-dl': if (v === 'none') { F.deadline = null; F.dlCal = false; } else if (v === 'pick') { F.dlCal = !F.dlCal; F.dlYm = (F.deadline || F.date || todayStr()).slice(0, 7); } renderSheet(); break;
    case 'f-dlpick': F.deadline = b.dataset.d; F.dlCal = false; renderSheet(); break;
    case 'dlnav': F.dlYm = b.dataset.ym; renderSheet(); break;
    case 'f-wd': { const d = +v, ds = F.repeat.days; const k = ds.indexOf(d); if (k >= 0) { if (ds.length > 1) ds.splice(k, 1); } else ds.push(d); renderSheet(); break; }
    case 'f-pr': F.priority = v; renderSheet(); break;
    case 'f-col': F.color = v || null; renderSheet(); break;
    case 'f-ico': F.icon = v || null; renderSheet(); break;
    case 'f-subadd': addSub(); break;
    case 'f-subdel': F.subtasks.splice(+b.dataset.i, 1); renderSheet(); break;
    case 'f-subtick': {
      const s = F.subtasks[+b.dataset.i]; s.done = !s.done;
      const cur = F.id && S.tasks.get(F.id); // ticking a step saves straight away
      if (cur) { const t = clone(cur); t.subtasks = (t.subtasks || []).map(x => x.id === s.id ? Object.assign(x, { done: s.done }) : x); putTask(t); }
      renderSheet(); break;
    }
    case 'f-save': saveForm(); break;
    case 'f-del': { const t0 = taskById(F.id); const fid = F.id; closeSheet(); if (t0) { removeTask(fid); toast('Deleted', () => putTask(clone(t0))); } break; }
    // review
    case 'rv':
      if (v === 'pick') { S.rvPick = S.rvPick === id ? null : id; S.rvYm = V.addDays(todayStr(), 1).slice(0, 7); renderSheet(); }
      else reviewApply(id, v);
      break;
    case 'rv-pick': reviewApply(id, 'date', b.dataset.d); break;
    case 'rv-done': toggleDone(id, null); renderSheet(); break;
    default: if (!labAct(act, b) && !draftsAct(act, b) && !weatherAct(act, b) && !stepsAct(act) && !hobbyAct(act, b) && !lockAct(act, v) && !billAct(act, v) && !stAct(act, v) && !readyAct(act, v) && !eveningAct(act, b) && !swapAct(act, b) && !affordAct(act, b) && !runwayAct(act, b) && !riseAct(act, v) && !scarfAct(act, v) && !nightSkyAct(act, b) && !bodyAct(act, v) && !riverAct(act, v) && !remAct(act, b) && !stopAct(act, b) && !homeAct(act, b) && !sleepAct(act, b) && !plusAct(act, b)) lifeAct(act, b, e);
  }
});
document.addEventListener('keydown', e => {
  const t = e.target;
  if (e.key === 'Escape') { if (S.sheet) shClose(); else if (t.id === 'qain' && t.value) qaShut(true); else if (S.adding) qaShut(); return; }
  if (lockKeyDown(e) || lifeKey(e)) return;
  if (e.key === 'Enter' && t.id === 'f-sub') { e.preventDefault(); addSub(); return; }
  if (e.key === 'Enter' && t.id === 'r-step') { e.preventDefault(); addStep(); return; }
  if (e.key === 'Enter' && t.id === 'r-name') { e.preventDefault(); const n = $('#r-step'); if (n) n.focus(); return; }
  if (e.key === 'Enter' && t.id === 'h-new') { e.preventDefault(); addHabit(); return; }
  if (e.key === 'Enter' && t.id === 'h-inline') { e.preventDefault(); if (addHabitText(t.value)) { t.value = ''; render(); const n = $('#h-inline'); if (n) n.focus(); } return; }
  if (e.key === 'Enter' && t.classList && t.classList.contains('hin')) { e.preventDefault(); t.blur(); return; }
  if (e.key === 'Enter' && t.id === 'f-title') { e.preventDefault(); saveForm(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && t.getAttribute && t.getAttribute('role') === 'button') { e.preventDefault(); t.click(); }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'fo-label') { draft().label = t.value; return; }
  if (dskInput(t)) return;
  if (labInput(t) || draftsInput(t) || weatherInput(t) || hobbyInput(t) || lockInput(e) || affordInput(t) || runwayInput(t) || homeInput(e) || sleepInput(e) || plusInput(e) || lifeInput(e)) return;
  if (t.id === 'qain') { const v = t.value.trim(); S.qa = v ? parseQA(v) : null; renderPreview(); }
  if (t.id === 'r-name' && R) { R.name = t.value; return; }
  if (t.id === 'fo-vol') { S.settings.focusVol = +t.value; if (SND.master && ac && !S.ssnd) SND.master.gain.setTargetAtTime(volGain(S.settings.focusVol), ac.currentTime, 0.05); clearTimeout(S.volT); S.volT = setTimeout(saveSettings, 600); return; }
  if (t.id === 's-q') { S.q = t.value; const r = $('#s-res'); if (r) r.innerHTML = searchResults(); return; }
  if (!F) return;
  if (t.id === 'f-title') F.title = t.value;
  if (t.id === 'f-notes') F.notes = t.value;
});
document.addEventListener('change', e => {
  const t = e.target;
  if (wpcChange(t)) return;
  if (labChange(t) || draftsChange(t) || stepsChange(t) || weatherChange(t) || hobbyChange(t) || lockChange(e) || eveningChange(t) || affordChange(t) || runwayInput(t) || stChange(t) || remChange(e) || stopChange(e) || homeChange(e) || sleepChange(e) || plusChange(e) || lifeChange(e)) return;
  if (t.id === 's-rem') { S.settings.remindLead = +t.value; saveSettings(); remindSync(); return; }
  if (t.id === 's-ds' || t.id === 's-de') { S.settings[t.id === 's-ds' ? 'dayStart' : 'dayEnd'] = t.value; saveSettings(); render(); return; }
  if (t.id === 'imp-file') { const fl = t.files && t.files[0]; if (fl) { const rd = new FileReader(); rd.onload = () => readBackup(String(rd.result || '')); rd.readAsText(fl); } t.value = ''; return; }
  if (t.id === 's-fw' || t.id === 's-fb') { S.settings[t.id === 's-fw' ? 'focusWork' : 'focusBreak'] = +t.value; saveSettings(); return; }
  if (t.classList && t.classList.contains('hin')) { const x0 = S.habits.get(t.dataset.hid), v = t.value.trim(); if (x0 && v && v !== x0.name) putHabit(Object.assign(clone(x0), { name: v })); return; }
  if (t.id === 'fs-long' || t.id === 'fs-every' || t.id === 'fs-goal') { S.settings[{ 'fs-long': 'focusLong', 'fs-every': 'focusEvery', 'fs-goal': 'focusGoal' }[t.id]] = +t.value; saveSettings(); render(); return; }
  if (t.id === 'fs-auto' || t.id === 'fs-awake') { S.settings[t.id === 'fs-auto' ? 'focusAuto' : 'focusAwake'] = t.checked; saveSettings(); wakeSync(); return; }
  if (t.id === 'fs-notify') {
    if (t.checked && 'Notification' in window && Notification.permission !== 'granted') {
      Notification.requestPermission().then(p => { S.settings.focusNotify = p === 'granted'; saveSettings(); renderSheet(); if (p !== 'granted') toast(p === 'denied' ? NBLOCK() : 'Notifications weren’t allowed', p === 'denied' ? () => {} : null, 'OK'); });
    } else { S.settings.focusNotify = t.checked; saveSettings(); }
    return;
  }
  if ((t.id === 'r-h' || t.id === 'r-m') && R) { R.start = $('#r-h').value + ':' + $('#r-m').value; return; }
  if (t.id === 'r-dur' && R) { R.duration = t.value ? +t.value : null; return; }
  if (t.id === 's-rev') { S.settings.reviewTime = t.value; S.wasAfter = afterReview(); if (S.wasAfter) S.reviewDue = true; saveSettings(); return; }
  if (!F) return;
  if (t.id === 'f-h' || t.id === 'f-m') F.start = $('#f-h').value + ':' + $('#f-m').value;
  if (t.id === 'f-dur') F.duration = t.value ? +t.value : null;
  if (t.id === 'f-h' || t.id === 'f-m' || t.id === 'f-dur') renderSheet();
  if (t.id === 'f-rep') {
    const v = t.value;
    F.repeat = v === 'none' ? null : v === 'weekdays' ? { type: 'weekdays', days: [V.weekday(F.date)] } : { type: v };
    renderSheet();
  }
});
$('#qaform').addEventListener('submit', e => {
  e.preventDefault();
  const q = S.qa; if (q && q.bill) return billSubmit(q);
  if (q && q.habit) { if (homeSubmit(q)) clearQA(); return; }
  if (q && q.life) { if (lifeSubmit(q)) clearQA(); return; }
  if (!q || !q.title || !store.tasks) return;
  const t = newTask(fromParse(q));
  putTask(t); clearQA();
  if (q.event) { S.addCtx = null; qaSync(); } // the next thing you type is a task again
  if (!nqAsk(t)) addedToast(t);
});

/* ---------- dragging on the timeline ----------
   Mouse: press and move. Touch: press and hold ~0.35s, then drag (so normal scrolling still works). */
let P = null;
const minuteAt = y => TL.a + (y - $('#tl').getBoundingClientRect().top) / TL.ppm;
function pending(el, x, y, src) {
  const host = el.closest('[data-id]');
  if (!host || !$('#tl')) return null;
  return { kind: el.dataset.drag, host, id: host.dataset.id, date: host.dataset.date || null, sx: x, sy: y, x, y, src, active: false };
}
function begin() {
  const t = S.tasks.get(P.id), tl = $('#tl');
  if (!t || !tl) { P = null; return; }
  P.active = true; S.dragging = true; document.body.classList.add('dragging');
  if (P.kind === 'place') {
    const o = occ(t, P.date || S.day);
    P.dur = o.dur || 30;
    P.ghost = document.createElement('div'); P.ghost.className = 'ghost'; P.ghost.textContent = t.title; document.body.appendChild(P.ghost);
    P.ph = document.createElement('div'); P.ph.className = 'ph'; P.ph.hidden = true; tl.appendChild(P.ph);
    P.host.style.opacity = '.4'; P.s = null;
  } else {
    P.host.classList.add('drag');
    P.s0 = P.s = +P.host.dataset.s; P.orig = +P.host.dataset.dur || null; P.dur = P.orig;
    P.grab = minuteAt(P.sy) - P.s0; // from where the press started
  }
  try { if (navigator.vibrate) navigator.vibrate(8); } catch (_) {}
  apply(); P.raf = requestAnimationFrame(loop);
}
function label(s, d) { const tm = P.host.querySelector('.tm'); if (tm) tm.textContent = V.fromMin(s) + (d ? '–' + V.fromMin(Math.min(1440, s + d)) : ''); }
function apply() {
  const m = minuteAt(P.y);
  if (P.kind === 'move') {
    const len = P.dur || 30;
    P.s = Math.max(TL.a, Math.min(TL.b - len, snap15(m - P.grab)));
    P.host.style.top = Y(P.s) + 'px'; label(P.s, P.dur);
  } else if (P.kind === 'resize') {
    P.dur = Math.max(15, Math.min(TL.b - P.s0, snap15(m) - P.s0));
    P.host.style.height = Math.max(MINH, P.dur * TL.ppm) + 'px'; label(P.s0, P.dur);
  } else {
    P.ghost.style.transform = P.src === 'touch' ? `translate(${P.x - 40}px,${P.y - 64}px)` : `translate(${P.x + 14}px,${P.y + 10}px)`;
    const r = $('#tlwrap').getBoundingClientRect();
    const inside = P.x >= r.left && P.x <= r.right && P.y >= r.top && P.y <= r.bottom;
    if (inside) {
      if (!P.inAt) P.inAt = Date.now();
      P.s = Math.max(TL.a, Math.min(TL.b - P.dur, snap15(m - 15)));
      P.ph.hidden = false; P.ph.style.top = Y(P.s) + 'px'; P.ph.style.height = Math.max(MINH, P.dur * TL.ppm) + 'px';
      P.ph.textContent = V.fromMin(P.s) + '–' + V.fromMin(Math.min(1440, P.s + P.dur));
    } else { P.ph.hidden = true; P.s = null; P.inAt = 0; }
  }
}
function loop() {
  if (!P || !P.active) return;
  const w = $('#tlwrap');
  if (w) {
    const r = w.getBoundingClientRect(), edge = 56; let v = 0;
    const inX = P.x >= r.left && P.x <= r.right;
    if (inX && P.y < r.top + edge && P.y > r.top - 60) v = -(r.top + edge - P.y) / 5;
    else if (inX && P.y > r.bottom - edge && P.y < r.bottom + 10 && (P.kind !== 'place' || (P.inAt && Date.now() - P.inAt > 600))) v = (P.y - (r.bottom - edge)) / 5;
    if (v) { w.scrollTop += Math.max(-16, Math.min(16, v)); apply(); }
  }
  P.raf = requestAnimationFrame(loop);
}
function finish(cancel) {
  const p = P; P = null; if (!p) return;
  clearTimeout(p.timer);
  if (!p.active) return;
  cancelAnimationFrame(p.raf);
  document.body.classList.remove('dragging');
  if (p.ghost) p.ghost.remove(); if (p.ph) p.ph.remove(); p.host.style.opacity = ''; p.host.classList.remove('drag');
  S.dragging = false; S.noClick = Date.now() + 250;
  if (!cancel) {
    if (p.kind === 'move' && p.s !== p.s0) setTime(p.id, p.date, p.s, p.orig);
    else if (p.kind === 'resize' && p.dur !== p.orig) setTime(p.id, p.date, p.s0, p.dur);
    else if (p.kind === 'place' && p.s != null) setTime(p.id, S.day, p.s, p.dur);
  }
  render();
}
document.addEventListener('mousedown', e => {
  if (e.button !== 0 || S.sheet || e.target.closest('.tick')) return;
  const el = e.target.closest('[data-drag]'); if (!el) return;
  P = pending(el, e.clientX, e.clientY, 'mouse');
});
document.addEventListener('mousemove', e => {
  if (!P || P.src !== 'mouse') return;
  P.x = e.clientX; P.y = e.clientY;
  if (!P.active) { if (Math.hypot(P.x - P.sx, P.y - P.sy) > 5) begin(); return; }
  e.preventDefault(); apply();
});
document.addEventListener('mouseup', () => { if (P && P.src === 'mouse') finish(false); });
document.addEventListener('touchstart', e => {
  if (P) finish(true);
  if (e.touches.length !== 1 || S.sheet || e.target.closest('.tick')) return;
  const el = e.target.closest('[data-drag]'); if (!el) return;
  const t = e.touches[0];
  P = pending(el, t.clientX, t.clientY, 'touch'); if (!P) return;
  P.timer = setTimeout(() => { if (P && !P.active) begin(); }, 350);
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (!P || P.src !== 'touch') return;
  const t = e.touches[0]; P.x = t.clientX; P.y = t.clientY;
  if (!P.active) { if (Math.hypot(P.x - P.sx, P.y - P.sy) > 10) finish(true); return; }
  e.preventDefault(); apply();
}, { passive: false });
document.addEventListener('touchend', e => { if (P && P.src === 'touch') { if (P.active) e.preventDefault(); finish(false); } }, { passive: false });
document.addEventListener('touchcancel', () => { if (P) finish(true); });
document.addEventListener('contextmenu', e => { if (e.target.closest('[data-drag]')) e.preventDefault(); });

/* ---------- clock: now line, midnight, review time ----------
   Everything that shows the time (the now line, Now / Next, "in 40 min", the Day Arc's sun) redraws on the minute,
   the moment the phone's clock changes, and straight away when you come back to Dingus. It waits while you're
   typing, dragging, holding a tick or scrolling, and catches up a moment later. */
let TOUCHT = 0, BEATT = 0;
['pointerdown', 'scroll', 'wheel'].forEach(t => document.addEventListener(t, () => { TOUCHT = Date.now(); }, { capture: true, passive: true }));
function calmForRedraw() {
  if (S.dragging || S.sheet || S.adding || document.hidden || document.querySelector('#boot, .hb.charging, main .row.sw')) return false;
  const ae = document.activeElement;
  if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && ae.closest('main')) return false;
  return Date.now() - TOUCHT > 1500;
}
const TIMEVIEWS = ['home', 'day', 'week', 'life'];
function tick() {
  const td = todayStr();
  if (td !== S.lastToday) {
    if (S.view === 'day' && S.day === S.lastToday) S.day = td;
    S.lastToday = td; S.habitsChecked = false; render(); setTimeout(maybeHabits, 500);
  }
  const n = $('#nowl'); if (n) { n.style.top = Y(nowMin()) + 'px'; n.firstChild.textContent = V.fromMin(nowMin()); }
  // a new minute since the page was drawn: redraw it, so every time and countdown on it is right
  if (TIMEVIEWS.includes(S.view) && Math.floor(Date.now() / 60000) !== Math.floor((S.drawnAt || 0) / 60000) && calmForRedraw()) render();
  if (typeof arcTick === 'function') arcTick();
  lifeDaily();
  const after = afterReview();
  if (after && S.wasAfter === false) S.reviewDue = true; // just passed the review time
  S.wasAfter = after;
  maybeReview();
}
function clockBeat() { // runs just after each new minute starts
  clearTimeout(BEATT); if (document.hidden) return; // cameBack starts it again
  tick(); if (typeof skySync === 'function') skySync();
  BEATT = setTimeout(clockBeat, 60000 - Date.now() % 60000 + 40);
}
BEATT = setTimeout(clockBeat, 60000 - Date.now() % 60000 + 40);
beat(() => { tick(); calmSync(); }, 5000); // catches up soon after you stop scrolling or typing
function cameBack() { // Dingus is on screen again (unlocked the phone, switched back to it)
  const away = S.hiddenAt ? Date.now() - S.hiddenAt : 0;
  if (away > 30 * 60000) S.reviewDue = true; // back after a while counts as opening
  TOUCHT = 0; clockBeat(); fUpdate();
  if (away > 10 * 60000 && S.view === 'day' && S.day === todayStr()) { const w = $('#tlwrap'); if (w) w.scrollTo({ top: initialScroll(), behavior: 'smooth' }); } // show where you are now in the day
  S.hiddenAt = 0; copyWeekly();
}
document.addEventListener('visibilitychange', () => {
  beatSync();
  if (document.hidden) { S.hiddenAt = Date.now(); return; }
  USED = Date.now(); calmSync(); cameBack();
});
window.addEventListener('pageshow', e => { if (e.persisted) cameBack(); });

/* ---------- start-up screen: the lion, a sun or moon for the time of day, your line, and a look at today ---------- */
function bootLine() { // "Thursday 10/12, 3 things to do, alarm 07:30"
  const td = todayStr(), parts = [V.DAY_LONG[V.weekday(td)] + ' ' + V.ddmm(td)];
  if (S.loaded) { const L = itemsOn(td), k = L.filter(o => !o.done).length; parts.push(!L.length ? 'a clear day' : k ? RUON ? 'осталось ' + k + ' ' + ruN(k, 'дело', 'дела', 'дел') : plural(k, 'thing') + ' to do' : 'all done today'); }
  const nx = S.sleep && typeof nextAlarm === 'function' ? nextAlarm() : null;
  if (nx && nx.at - Date.now() < 18 * 3600e3) parts.push('alarm ' + hhmm(nx.at));
  return parts.join(', ');
}
function boot() {
  const el = $('#boot'), tx = $('#bootTxt'), sub = $('#bootSub'), line = 'Wake up, daddy\u2019s home.';
  if (!el) return;
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const h = new Date().getHours();
  el.dataset.sky = h >= 5 && h < 10 ? 'dawn' : h >= 10 && h < 17 ? 'day' : h >= 17 && h < 21 ? 'dusk' : 'night';
  let i = 0;
  const type = () => { tx.textContent = line.slice(0, ++i); if (i < line.length) setTimeout(type, reduce ? 0 : 40); };
  setTimeout(type, reduce ? 0 : 420);
  const glance = () => { if (!sub || !el.isConnected) return; try { sub.textContent = bootLine(); sub.classList.add('on'); } catch (_) {} };
  setTimeout(glance, reduce ? 0 : 950);
  setTimeout(glance, 1500); // again, in case your tasks arrived in between
  const end = () => { if (el.classList.contains('gone')) return; clearTimeout(endT); bootFly(el); el.classList.add('gone'); setTimeout(() => el.remove(), 500); };
  let endT = 0; const endAt = ms => { clearTimeout(endT); endT = setTimeout(end, ms); window.BOOTEND = Date.now() + ms; arcBootSync(); };
  endAt(reduce ? 1400 : 3000); // if the cat can't come (first ever start, still signed out), the screen ends as before
  // after "Wake up, daddy's home." your companion hops in: "Welcome home, Sir"
  const t0 = Date.now(), cat = () => { if (!el.isConnected || el.classList.contains('gone')) return; if (bootCat()) endAt(reduce ? 1600 : 2400); else if (Date.now() - t0 < 2800) setTimeout(cat, 200); };
  setTimeout(cat, reduce ? 0 : 1450);
  el.addEventListener('click', end);
}
boot();

/* ---------- stale copy check (stand-alone app only) ----------
   The page's look and this code are built together and share a build number. If a saved copy of the page is older
   than the code (an update only half arrived), clear the saved copies and reload once, so the update shows in full. */
(function freshen() {
  const want = '__BUILD__'; if (!window.VASEK_HOST || want.startsWith('__')) return;
  const have = getComputedStyle(document.documentElement).getPropertyValue('--build').replace(/["'\s]/g, '');
  if (have === want || navigator.onLine === false) return; // offline, the saved copies are all there is
  try { if (sessionStorage.getItem('vasek.fresh') === want) return; sessionStorage.setItem('vasek.fresh', want); } catch (_) { return; }
  const sw = navigator.serviceWorker ? navigator.serviceWorker.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister()))) : Promise.resolve();
  const cs = window.caches ? caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k)))) : Promise.resolve();
  Promise.all([sw, cs]).catch(() => {}).then(() => location.reload());
})();

/* ---------- start ---------- */
// Long-press the app icon on Android for these (manifest "shortcuts"): ?a=add, ?a=focus, ?a=week, ?a=spend, ?a=shop, ?a=inbox, ?a=weather
// Sharing a link or text to Dingus from another app arrives as ?st=title&sx=text&su=link (manifest "share_target")
const QS = (() => { try { return new URLSearchParams(location.search); } catch (_) { return new URLSearchParams(); } })();
const LAUNCH = QS.get('a'), SHARED = (QS.get('st') || QS.get('sx') || QS.get('su')) ? { title: QS.get('st') || '', text: QS.get('sx') || '', url: QS.get('su') || '' } : null;
if (LAUNCH || SHARED) { try { history.replaceState(null, '', location.pathname); } catch (_) {} }
S.week = curWeek();
try { S.ndOpen = localStorage.getItem('vasek.nd') === '1'; S.unsOpen = localStorage.getItem('vasek.uns') === '1'; } catch (_) {}
// refit Today when the window changes size (rotating the phone, resizing the laptop window)
let rzT = 0; window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { if (!S.dragging && !S.sheet) render(); }, 120); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!S.dragging) render(); });
document.addEventListener('focusout', e => { if (e.target.id === 'h-inline' && !e.target.value.trim()) setTimeout(() => { if (S.hAdd && !(document.activeElement && document.activeElement.id === 'h-inline')) { S.hAdd = false; render(); } }, 200); });
function startApp() { // called at the very end, once every part of Dingus is defined
  render();
  try { setStatus('loading'); } catch (e) { oopsLog(e, 'start'); }
  connect().catch(e => { oopsLog(e, 'connecting'); setStatus('error'); });
  const later = f => setTimeout(f, document.getElementById('boot') ? 2500 : 50);
  if (LAUNCH === 'focus') go('focus');
  else if (LAUNCH === 'week') go('week', todayStr());
  else if (LAUNCH === 'add') later(() => openAdd());
  else if (LAUNCH === 'spend') { lifeGo('money'); later(() => lifeAct('m-new')); }
  else if (LAUNCH === 'shop') { lifeGo('shop'); later(() => { const el = $('#qain'); if (el) el.focus(); }); }
  else if (LAUNCH === 'inbox') later(() => openSheet('drafts'));
  else if (LAUNCH === 'weather') later(() => openSheet('wx'));
  lifeShared(); sleepStart(); copyWeekly();
}
