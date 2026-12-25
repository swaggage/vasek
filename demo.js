/* =====================================================================================================
   DEMO MODE, 1 of 3: THE WALL. Runs before app.js, and only on the page opened with ?demo=
   The app itself is the real one, unchanged. What it can reach is not:
   - localStorage, sessionStorage   two empty lists in memory. The real ones are read once, for the look, colours and language.
   - indexedDB, caches              not there, so neither Money's keys, the safety copies nor Firebase's store can be opened.
   - the internet                   answered from made-up data or refused. A Content-Security-Policy makes the browser refuse too.
   - the phone app                  not there, so no alarm, reminder, widget, location or phone time call can be made.
   - the database                   a list in memory (demoDb). shell.js, which holds Firebase and the sign-in, is never loaded.
   Everything goes when the page closes. If any part can't be put in place, demoWall() throws and the demo doesn't start.
   ===================================================================================================== */
const demoReal = k => { try { return window.localStorage.getItem(k); } catch (_) { return null; } }; // asked before the wall goes up, never after
class DemoStore { // what localStorage can do, in memory
  constructor(seed, heard) { this.m = new Map(Object.entries(seed)); this.heard = heard; }
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(String(k)) ? this.m.get(String(k)) : null; }
  setItem(k, v) { this.m.set(String(k), String(v)); if (this.heard) this.heard(String(k), String(v)); }
  removeItem(k) { this.m.delete(String(k)); }
  clear() { this.m.clear(); }
}
function demoWall({ local, heard, answer, place, say }) {
  const put = (o, k, value) => { Object.defineProperty(o, k, { value, configurable: false, writable: false, enumerable: true }); if (o[k] !== value) throw new Error('demo wall: ' + k); };
  const no = () => Promise.reject(new TypeError('Not in the demo'));
  const csp = document.createElement('meta'); csp.httpEquiv = 'Content-Security-Policy'; // the browser's own lock, behind the ones below
  csp.content = "connect-src 'none'; img-src 'self' data: blob:; form-action 'none'; frame-src 'none'; worker-src 'none'; object-src 'none'"; document.head.appendChild(csp);
  put(window, 'localStorage', new DemoStore(local, heard)); put(window, 'sessionStorage', new DemoStore({}));
  for (const k of ['indexedDB', 'caches', 'BroadcastChannel', 'WebSocket', 'EventSource', 'XMLHttpRequest', 'Worker', 'SharedWorker', 'cookieStore']) if (k in window) put(window, k, undefined);
  put(window, 'fetch', async u => { const j = answer(String((u && u.url) || u)); if (!j) return no(); return new Response(JSON.stringify(j), { status: 200, headers: { 'Content-Type': 'application/json' } }); });
  put(window, 'open', () => { say(); return null; });
  // In the phone app this is the way to everything Android does. Its own messages still arrive (paused, resumed), so it has to answer to them.
  put(window, 'Capacitor', { isNativePlatform: () => false, getPlatform: () => 'web', PluginHeaders: [], Plugins: {}, nativePromise: no, nativeCallback: () => '', addListener: () => ({ remove() {} }), fromNative() {}, triggerEvent: () => false });
  put(window, 'Notification', class { static get permission() { return 'denied'; } static requestPermission() { return Promise.resolve('denied'); } close() {} });
  for (const k of ['serviceWorker', 'storage', 'credentials', 'locks', 'usb', 'bluetooth', 'contacts']) if (k in navigator) put(navigator, k, undefined);
  put(navigator, 'sendBeacon', () => false);
  put(navigator, 'geolocation', { getCurrentPosition: ok => setTimeout(() => ok({ coords: { latitude: place.la, longitude: place.lo } }), 200), watchPosition: () => 0, clearWatch() {} }); // “Where I am” is the made-up town
  addEventListener('click', e => { // links lead out of the demo, so they only say so. The app still hears the tap
    const a = e.target.closest && e.target.closest('a[href]'); if (!a || /^#/.test(a.getAttribute('href')) || a.closest('#demobar')) return;
    e.preventDefault(); say();
  }, true);
}

/* The database: what shell.js hands the app, over a list in memory. No Firebase, and nothing to send. */
function demoDb(docs) {
  const data = new Map(Object.entries(docs)), ears = new Set(), copy = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x)), isO = x => !!x && typeof x === 'object' && !Array.isArray(x), meta = { fromCache: false, hasPendingWrites: false };
  const snap = p => ({ id: p.split('/').pop(), exists: data.has(p), data: () => copy(data.get(p)), metadata: meta }), up = p => p.slice(0, p.lastIndexOf('/'));
  const tell = p => setTimeout(() => ears.forEach(e => (e.path === p || e.path === up(p)) && e.go()), 5);
  const join = (x, y) => { const o = Object.assign({}, x); for (const k in y) o[k] = isO(y[k]) && isO(o[k]) ? join(o[k], y[k]) : copy(y[k]); return o; };
  const at = (x, L) => { const o = copy(x) || {}; for (const [p, v] of L) { let a = o; for (const k of p.slice(0, -1)) a = isO(a[k]) ? a[k] : (a[k] = {}); const k = p[p.length - 1]; if (v === undefined) delete a[k]; else a[k] = copy(v); } return o; };
  const HOW = { set: (p, d) => data.set(p, copy(d)), merge: (p, d) => data.set(p, join(data.get(p) || {}, d)), put: (p, L) => data.set(p, at(data.get(p), L)), change: (p, L) => data.has(p) && data.set(p, at(data.get(p), L)), delete: p => data.delete(p) };
  const act = (how, p, d) => { HOW[how](p, d); tell(p); return Promise.resolve(); };
  const hear = (path, go) => { const e = { path, go }; ears.add(e); setTimeout(() => ears.has(e) && go(), 0); return () => ears.delete(e); };
  const doc = p => ({ id: p.split('/').pop(), path: p, get: async () => snap(p), set: d => act('set', p, d), merge: d => act('merge', p, d), put: L => act('put', p, L), change: L => act('change', p, L), delete: () => act('delete', p), onSnapshot: next => hear(p, () => next(snap(p))), collection: c => col(p + '/' + c) });
  const col = (p, w) => ({
    path: p, doc: id => doc(p + '/' + (id || Math.random().toString(36).slice(2))), since: (k, v) => col(p, x => x && x[k] >= v),
    onSnapshot: next => hear(p, () => { const L = [...data.keys()].filter(k => up(k) === p && (!w || w(data.get(k)))).sort().map(snap); next({ docs: L, size: L.length, empty: !L.length, metadata: meta, docChanges: () => [] }); }),
  });
  return {
    doc, collection: p => col(p), batch: async ops => { for (const [p, how, d] of ops) act(how, p, d); }, settled: async () => ({ ok: true }),
    atomic: async fn => { const W = [], r = await fn({ get: async p => data.has(p) ? copy(data.get(p)) : null, set: (p, d) => { W.push([p, copy(d)]); } }); for (const [p, d] of W) act('set', p, d); return r; },
  };
}

/* =====================================================================================================
   DEMO MODE, 2 of 3: THE MADE-UP LIFE. The browser's version of test/seed-180d/generate.py: the same documents and fields for
   180 days, but ending today, tidy instead of awkward, and in English or Russian. test/demo.test.js checks that the two still match.
   Nothing here is real or looked up. Every name, town, shop, bank, exam, artist and song is invented in the lists below; add only invented ones.
   demoSeed({ seed, now, ru }) gives { docs: { path: document }, place, music }. The same number on the same day gives the same life.
   The cat is Saint Gerald, the lion is Dingus.
   ===================================================================================================== */
const DEMO_UID = 'demo170', DEMO_DAYS = 180; // this id makes the companion a ginger cat, so it can be Saint Gerald
const DEMO_TOWNS = [['Maneford', 'Гривоград'], ['Whiskerton', 'Усатов-на-Холме'], ['Otterby', 'Выдрино Озеро'], ['Marmalade Hill', 'Мармеладная Горка'], ['Little Purring', 'Малое Мурчание']];
function demoSeed({ seed = 1, now = Date.now(), ru = false, zone = { la: 51.5, lo: -.6 } } = {}) {
  let a = (Math.imul(seed, 2654435761) ^ 0x9E3779B9) >>> 0;
  const rnd = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  for (let i = 0; i < 8; i++) rnd();
  const int = (x, y) => x + Math.floor(rnd() * (y - x + 1)), pick = L => L[Math.floor(rnd() * L.length)], odds = p => rnd() < p, few = (L, n) => { const c = [...L], o = []; while (o.length < n && c.length) o.push(c.splice(Math.floor(rnd() * c.length), 1)[0]); return o; };
  const T = (en, r) => ru ? r : en, W = x => ru ? x[1] : x[0]; // [English, Russian]
  const NOW = new Date(now), pad = n => String(n).padStart(2, '0'), ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const day = n => new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() + n), key = n => ymd(day(n)), at = (n, m) => { const d = day(n); d.setHours(0, m, 0, 0); return d.getTime(); }, wd = n => (day(n).getDay() + 6) % 7; // 0 is Monday
  const nowM = NOW.getHours() * 60 + NOW.getMinutes(), hm = m => pad(Math.floor(m / 60)) + ':' + pad(m % 60), first = 1 - DEMO_DAYS, U = 'data/users/' + DEMO_UID, P = U + '/planner', D = {};
  const month = (path, n, k, id, x) => { const p = `${U}/${path}/months/${key(n).slice(0, 7)}`; D[p] = D[p] || { [k]: {} }; D[p][k][id] = x; };
  const eachDay = f => { for (let n = first; n <= 0; n++) f(n); };

  /* ---------- who and where ---------- */
  const town = pick(DEMO_TOWNS), place = { n: town[0], ru: town[1], la: zone.la, lo: zone.lo };
  const pals = few([['Juniper', 'Рябинка'], ['Otto', 'Отто'], ['Wren', 'Чижик'], ['Pim', 'Пим'], ['Marigold', 'Ноготок'], ['Fable', 'Басня']], 3), [p1, p2] = pals.map(W);
  const cafe = pick([['Crust & Purr', 'Корочка и Мур'], ['Moonwhisker Coffee', 'Лунный ус'], ['The Toasted Otter', 'Поджаристая выдра']]), exam = pick([['Cloud Economics', 'Экономика облаков'], ['History of Naps', 'История дневного сна'], ['Dragon Finance', 'Драконьи финансы'], ['Applied Tea Leaves', 'Прикладные чаинки']]);
  const other = pick([['Map Making', 'Картография'], ['Lighthouse Studies', 'Маяковедение'], ['Statistics for Explorers', 'Статистика для путешественников']]), trip = pick([['Weekend in Puddlemouth', 'Выходные в Лужегорске'], ['Lantern Festival, Otterby', 'Фестиваль фонарей в Выдрино'], ['Boat trip to Teapot Island', 'Лодка на остров Чайник']]);
  const wear = pick(['scarf', 'scarf', 'bell', 'bowtie']), hat = pick(['beanie', 'cap', 'bow', '']);
  const set = {
    lang: ru ? 'ru' : 'en', reviewTime: '21:00', remDay: '09:00', hkeep: {}, habitsPrompted: key(0), msum: false, comp: { seen: 5, name: T('Saint Gerald', 'Святой Джеральд'), own: { [wear]: 1, ...(hat ? { [hat]: 1 } : {}) }, wear: { neck: wear, ...(hat ? { hat } : {}) } },
    sleep: { wake: '07:30', need: 480, town: town[0] }, lab: { exp: true, srs: true }, trips: { prep: 40, m: { 'c:u': 25 } }, hob: { sp: { on: true }, yt: { on: true } }, inbox: {},
  };
  D[P] = { schema: 1, settings: set };

  /* ---------- tasks, events, study ---------- */
  let nt = 0;
  const task = (title, n, k = {}) => { D[`${P}/tasks/t${pad(nt++).padStart(4, '0')}`] = { title, notes: '', date: n == null ? null : key(n), week: null, start: null, duration: null, repeat: null, priority: 'medium', subtasks: [], done: false, doneAt: null, doneDates: {}, overrides: {}, createdAt: at(Math.min(n ?? -3, 0) - 2, 600), updatedAt: at(Math.min(n ?? -3, 0) - 1, 600), ...k }; };
  const ticked = n => ({ done: true, doneAt: at(n, n ? 1140 : Math.max(480, nowM - 20)) });
  const JOBS = [['Read chapter ' + int(3, 9), 'Прочитать главу ' + int(3, 9)], ['Problem set ' + int(2, 8), 'Задачи, лист ' + int(2, 8)], ['Email the tutor', 'Написать преподавателю'], ['Laundry', 'Стирка'], ['Tidy the desk', 'Убрать на столе'], ['Return the library book', 'Вернуть книгу в библиотеку'], ['Post the parcel to ' + p2, 'Отправить посылку: ' + p2],
    ['Write up lecture notes', 'Переписать конспект'], ['Buy printer paper', 'Купить бумагу для принтера'], ['Call ' + p1, 'Позвонить: ' + p1], ['Change the bed', 'Сменить постель'], ['Fix the bike bell', 'Починить звонок на велосипеде'], ['Cook dinner for ' + p2, 'Приготовить ужин: ' + p2], ['Water the balcony jungle', 'Полить джунгли на балконе'], ['Sort the photos', 'Разобрать фотографии']];
  for (let n = first; n < 0; n++) for (const j of few(JOBS, wd(n) > 4 ? int(1, 3) : int(2, 4))) { const st = odds(.35) ? int(36, 40) * 30 : null; task(W(j), n, { start: st && hm(st), duration: st && pick([30, 45]), ...(n === -1 && j === JOBS[5] ? {} : ticked(n)) }); } // evenings: lectures, study and the gym have the rest
  const step = (L, k) => L.map((x, i) => ({ id: 's' + i, text: W(x), done: i < k }));
  const T0 = [['Breakfast by the window', 'Завтрак у окна', 480, 25], [`Lunch with ${p1} at ${cafe[0]}`, `Обед: ${p1}, «${cafe[1]}»`, 735, 40, { kind: 'event' }], ['Gym', 'Спортзал', 1050, 75], ['Cook something with too much garlic', 'Приготовить что-нибудь с чесноком', 1155, 40]];
  for (const [en, r, st, du, k] of T0) task(T(en, r), 0, { start: hm(st), duration: du, ...(k || {}), ...(!k && st + du < nowM ? ticked(0) : {}) });
  task(T(`Send the ${other[0]} coursework`, `Сдать работу: ${other[1]}`), 0, { priority: 'high', deadline: key(2), subtasks: step([['Check the sources', 'Проверить источники'], ['Redraw the diagram', 'Перерисовать схему'], ['Read it aloud', 'Прочитать вслух']], 2) });
  task(T('Return the library book', 'Вернуть книгу в библиотеку'), 0, nowM > 720 ? ticked(0) : {}); task(T('Buy oat milk and ink', 'Купить овсяное молоко и чернила'), 0); task(T('Pack the bag for tomorrow', 'Собрать сумку на завтра'), 0, { evening: true });
  const NEXT = [[1, ['Film night at the Velvet Lantern', 'Кино в «Бархатном фонаре»'], 1170, 120, 'event'], [2, ['Print the coursework', 'Распечатать работу'], 555, 20], [3, ['Dentist, Dr Molar', 'Стоматолог, доктор Кренделёва'], 540, 30, 'event'], [4, [`Climbing with ${pals[1][0]}`, `Скалодром: ${pals[1][1]}`], 1110, 90, 'event'], [5, ['Clean the kitchen', 'Убрать кухню'], 1140, 40], [6, ['Market and brunch', 'Рынок и поздний завтрак'], 660, 90, 'event'], [8, ['Choir practice', 'Репетиция хора'], 1140, 60, 'event'], [9, ['Pay the rowing club', 'Оплатить гребной клуб'], null, null]];
  for (const [n, x, st, du, kind] of NEXT) task(W(x), n, { start: st && hm(st), duration: du, ...(kind ? { kind } : {}) });
  task(T('Learn one card trick', 'Выучить один карточный фокус'), null); task(T('Find a good lamp', 'Найти хорошую лампу'), null, { week: key(-wd(0)) });
  for (const [x, st, rep] of [[['Take the bins out', 'Вынести мусор'], 1200, { type: 'weekly' }], [['Water the plants', 'Полить цветы'], 510, { type: 'weekdays', days: [2, 5] }]]) { const n0 = first + 3, dd = {}; for (let n = n0; n < 0; n++) if (rep.days ? rep.days.includes(wd(n) + 1) : wd(n) === wd(n0)) dd[key(n)] = true; task(W(x), n0, { start: hm(st), duration: 10, repeat: rep, doneDates: dd }); }
  const EXAM = int(9, 14), STUDY = []; for (let n = -12; n < EXAM; n++) if (n % 5 && wd(n) !== 6) STUDY.push(n); // the runway: study up to the exam, some done, the rest planned
  STUDY.forEach(n => task(T('Study: ', 'Подготовка: ') + W(exam), n, { rw: 'exam', icon: 'study', color: 'peri', start: hm(900), duration: 90, ...(n < 0 || (n === 0 && nowM > 990) ? ticked(n) : {}) }));
  [['Stretch', 'Растяжка', .8], ['Read ten pages', 'Десять страниц книги', .7], ['No phone in bed', 'Без телефона в кровати', .55], ['Two litres of water', 'Два литра воды', .75], ['Call home', 'Позвонить домой', .3, 2]].forEach(([en, r, p, wk], i) => {
    const dd = {}; for (let n = first; n < 0; n++) if (odds(p + (n > -12 ? .15 : 0))) dd[key(n)] = true; if (nowM > 540 + i * 170 && i < 4) dd[key(0)] = true;
    D[`${P}/habits/h${i}`] = { name: T(en, r), order: i, doneDates: dd, createdAt: at(first, 600), updatedAt: at(-1, 600), ...(wk ? { wk } : {}) };
  });
  D[`${P}/routines/r1`] = { name: T('Morning routine', 'Утренний распорядок'), steps: step([['Shower', 'Душ'], ['Breakfast', 'Завтрак'], ['Pack the bag', 'Собрать сумку']], 0).map(({ id, text }) => ({ id, text })), start: '07:45', duration: 30, order: 1 };

  /* ---------- a university calendar, and four emails waiting ---------- */
  const ev = []; for (let n = first; n < 60; n++) { const w = wd(n), hall = T('Fern Building, room ', 'Папоротниковый корпус, ауд. '); if (w < 5) ev.push([at(n, 600), at(n, 660), T(exam[0] + ' lecture', exam[1] + ', лекция'), hall + (12 + w), 0]); if (w < 4) ev.push([at(n, 780), at(n, 840), T(other[0] + (w % 2 ? ' workshop' : ' seminar'), other[1] + (w % 2 ? ', практикум' : ', семинар')), hall + (30 + w), 0]); }
  D[U + '/ext'] = { cals: { u: { n: T('University timetable', 'Расписание университета'), on: true, at: now - 36e5, u: '' } } }; D[U + '/ext/ev/u'] = { at: now - 36e5, ev: JSON.stringify(ev) };
  [[['Seminar moved to the Acorn Room', 'Семинар переносится в Желудёвый зал'], ['Hello all, the seminar is in the Acorn Room this week. Bring a pencil.', 'Всем привет! На этой неделе занимаемся в Желудёвом зале. Возьмите карандаш.'], 'office@fernhill.example', 'gmail', 3, 660, 60, 'event'],
    [['Your parcel arrives', 'Посылка в пути'], ['Snail & Sons will bring it between 9 and 12.', '«Улитка и сыновья» привезут её с 9 до 12.'], 'hello@snailandsons.example', 'outlook', 2, 540, null, 'event'],
    [['Reading list due back', 'Вернуть книги из списка'], ['Two books are due at the Fern Hill library.', 'Две книги пора вернуть в библиотеку Папоротникового холма.'], 'library@fernhill.example', 'gmail', 6, null, null, 'task'],
    [[`${pals[2][0]}’s birthday picnic`, `Пикник в честь дня рождения: ${pals[2][1]}`], ['Bring a hat and something with jam.', 'Нужна шляпа и что-нибудь с вареньем.'], '', 'paste', 9, 840, 120, 'event']]
    .forEach(([t, x, f, s, n, st, du, k], i) => { D[`${U}/inbox/items/d${i}`] = { t: W(t), x: W(x), f, u: '', s, d: key(n), st: st && hm(st), du, k, at: now - (i * 5 + 1) * 36e5 }; });

  /* ---------- nights, days, countdowns, an experiment that's over and one that's running ---------- */
  const N = {}, ME = {}, late = [18, 5, 0, 10, 28, 70, 60];
  eachDay(n => {
    if (n < 0 && n % 41 === 0) return; const w = wd(n), wake = 435 + (w > 4 ? int(40, 95) : int(0, 28)), bed = -60 + late[(w + 6) % 7] + int(-18, 34); if (n === 0 && nowM < wake + 10) return;
    N[key(n)] = { bed: at(n, bed), wake: at(n, wake), q: Math.max(1, Math.min(5, Math.round((wake - bed - 430) / 40) + int(3, 4))), chk: true, lat: pick([5, 10, 10, 15, 20]), awn: pick([0, 0, 0, 1, 1, 2]) };
  });
  eachDay(n => { ME[key(n)] = { tg: Object.fromEntries(['caf', 'alc', 'meal', 'ex', 'scr', 'str', 'nap'].filter(() => odds(.18)).map(k => [k, true])), ...(n || nowM > 480 ? { plan: at(n, 475) } : {}), ...(n && odds(.7) ? { close: at(n, 1310) } : {}) }; });
  D[U + '/sleep'] = { schema: 1, nights: N, alarms: { a1: { t: '07:30', on: true, days: [1, 2, 3, 4, 5], label: T('Up, says the lion', 'Подъём, говорит лев'), at: 1 }, a2: { t: '09:00', on: true, days: [6, 7], label: T('Slow morning', 'Медленное утро'), at: 2 }, a3: { t: '06:15', on: false, days: [], label: T('Early train', 'Ранний поезд'), at: 3 } } };
  const GOALS = [['Finish two problem sets', 'Решить два листа задач'], ['Gym three times', 'Три тренировки'], ['Phone away by eleven', 'Телефон убран к одиннадцати'], ['Cook twice', 'Готовить дважды'], ['Walk to the old mill', 'Дойти до старой мельницы']], weeks = {};
  for (let n = -wd(0) - 168; n <= 0; n += 7) weeks[key(n)] = { ...(n < -6 ? { done: at(n + 6, 1140) } : {}), goals: few(GOALS, 3).map((g, i) => ({ t: W(g), done: n < -6 ? odds(.75) : i === 0 })) };
  const ans = (n0, len) => Object.fromEntries(Array.from({ length: len }, (_, i) => [key(n0 + i), i % 5 === 3 ? -1 : 1]));
  D[U + '/me'] = { days: ME, weeks, cd: { exam: { n: T(exam[0] + ' exam', 'Экзамен: ' + exam[1]), d: key(EXAM), h: STUDY.length * 90, len: 90, max: 180, from: key(-12) }, trip: { n: W(trip), d: key(EXAM + int(8, 25)) } },
    exp: { e0: { k: 'caf', from: key(-45), len: 14, t: '14:00', at: at(-45, 540), ans: ans(-45, 14) }, e1: { k: 'scr', from: key(-8), len: 14, t: '23:00', at: at(-8, 540), ans: ans(-8, 8) } } };

  /* ---------- focus and the gym ---------- */
  const F = { days: {}, tags: {}, at: {} }, TAGS = [W(exam), W(other), T('Reading', 'Чтение')]; let nf = 0;
  eachDay(n => { for (const m of [680, 850, 1000, 1190]) { if (!odds(wd(n) > 4 ? .3 : .62) || (n === 0 && m + 30 > nowM)) continue; const id = 's' + nf++, d = key(n); (F.days[d] = F.days[d] || {})[id] = m === 1000 ? 25 : pick([25, 25, 30, 45]); F.tags[id] = pick(TAGS); if (n > -35) F.at[id] = at(n, m); } });
  if (nowM > 720 && !F.days[key(0)]) { F.days[key(0)] = { s: 25 }; F.tags.s = TAGS[0]; F.at.s = at(0, 680); }
  D[U + '/focuslog'] = F; D[U + '/focus'] = {};
  const PLANS = { p1: [T('Push', 'Жим'), [['bench', 60], ['ohp', 37.5], ['incdb', 22.5], ['latraise', 8], ['pushdown', 25]]], p2: [T('Pull', 'Тяга'), [['deadlift', 90], ['row', 50], ['pullup', 0], ['facepull', 15], ['curl', 22.5]]], p3: [T('Legs', 'Ноги'), [['squat', 75], ['rdl', 60], ['legpress', 110], ['calf', 40]]] }, best = {}; let ng = 0;
  eachDay(n => {
    if (![0, 1, 3, 5].includes(wd(n)) || (n < -3 && odds(.12)) || (n === 0 && nowM < 1130)) return; const pid = 'p' + (ng % 3 + 1), ex = []; let v = 0, pr = 0;
    for (const [x, w0] of PLANS[pid][1]) { const w = w0 && Math.round(w0 * (1 + (n - first) / 520 + (rnd() - .5) * .05) / 2.5) * 2.5, sets = Array.from({ length: 3 }, () => ({ w, r: int(6, 11) })), top = Math.max(...sets.map(s => w ? w * (1 + s.r / 30) : s.r)); if (best[x] && top > best[x]) pr++; best[x] = Math.max(best[x] || 0, top); v += sets.reduce((t, s) => t + s.w * s.r, 0); ex.push({ x, sets }); }
    month('gym', n, 'w', 'w' + ng++, { n: PLANS[pid][0], s: at(n, 1050), e: at(n, 1050 + int(52, 74)), v: Math.round(v), pr, plan: pid, ex });
  });
  D[U + '/gym'] = { plans: Object.fromEntries(Object.entries(PLANS).map(([k, [n, L]], i) => [k, { n, at: i, ex: L.map(([x]) => ({ x, sets: 3, rest: 120 })) }])), custom: { c1: { n: T('One-arm teapot lift', 'Подъём чайника одной рукой'), g: 'Shoulders', k: 'w', rest: 90 } }, live: null };

  /* ---------- money: paid once a month, six bills (one in dollars, one that went up), small spending every day ---------- */
  const PAYIN = int(11, 17), dom = n => Math.min(28, day(n).getDate()), RENT = int(46, 58) * 1000, WAGE = 98000 + int(0, 30) * 500;
  const BILLS = { rent: [['Rent, 12 Marmalade Lane', 'Аренда, Мармеладный пер., 12'], RENT, PAYIN + 2, 'bills'], phone: [['Burrow Mobile', 'Связь «Нора»'], 1200, 4, 'bills'], music: [['Hummingbox', '«Напевайка»'], 1149, 7, 'subs'], cloud: [['Nimbus Attic', 'Чердак «Нимбус»'], 789, 9, 'subs'], gym: [['Badger & Barbell gym', 'Зал «Барсук и штанга»'], 2499, -5 + 28, 'health'], tv: [['Lampshade TV', '«Абажур ТВ»'], 799, PAYIN + 6, 'subs']};
  const SHOPS = [[['Paw & Basket', 'Лапа и корзина'], 'groc', 380, 2600, 5], [['Little Acorn Market', 'Рынок «Жёлудь»'], 'groc', 240, 1500, 4], [cafe, 'eat', 290, 1150, 5], [['The Wobbly Ladle', '«Шаткий половник»'], 'eat', 550, 1250, 2], [['Tumbleweed Trains', 'Поезда «Перекати-поле»'], 'trans', 240, 1480, 3], [['Thistledown & Toad, chemist', 'Аптека «Жаба и чертополох»'], 'health', 300, 1400, 1], [['Velvet Lantern Cinema', 'Кино «Бархатный фонарь»'], 'fun', 650, 1300, 1], [['Dogeared & Daughters, books', 'Книги «Загнутый уголок»'], 'shop', 499, 1899, 1]], bag = SHOPS.flatMap(x => Array(x[4]).fill(x));
  const tx = (n, id, x) => month('money', n, 'tx', id, { d: key(n), ...x }); let nx = 0; const next = {};
  for (const [k, [n, p, off, c]] of Object.entries(BILLS)) { const o = off > 28 ? off - 28 : off, D0 = dom(o); let nd = o; while (day(nd).getDate() !== D0 && nd > 0) nd--; next[k] = [nd, D0, n, p, c]; eachDay(d => { if (day(d).getDate() !== D0 || d === 0) return; const q = k === 'music' && d > -34 ? 1399 : k === 'cloud' ? p + int(-24, 24) : p; tx(d, `b${k}${key(d).replace(/-/g, '')}`, { k: 'out', p: q, c, n: W(n), at: at(d, 420), s: k }); }); }
  const PD = dom(PAYIN); eachDay(d => { if (day(d).getDate() === PD && d) tx(d, 'p' + key(d).replace(/-/g, ''), { k: 'in', p: WAGE, c: 'in', n: T('Pay, Fern Hill Library', 'Зарплата, библиотека'), at: at(d, 360) }); });
  let today = 0; eachDay(d => { for (let i = d ? int(0, 3) : 2; i > 0; i--) { const [n, c, lo, hi] = d ? pick(bag) : SHOPS[i], m = d ? int(500, 1290) : 500 + i * 130; if (!d && m > nowM) continue; const p = d ? int(lo, hi) : int(250, 680); if (!d) today += p; tx(d, 't' + nx++, { k: 'out', p, c, n: W(n), at: at(d, m) }); } });
  const BUYS = few([[['Walking boots', 'Походные ботинки'], 6400], [['A lamp shaped like a moon', 'Лампа в виде луны'], 3450], [['Very warm coat', 'Очень тёплое пальто'], 8900], [['Rowing gloves', 'Перчатки для гребли'], 3100]], 2).map(([n, p], i) => ({ n: W(n), p, d: key(i ? PAYIN + 4 : int(3, 8)), at: i }));
  const before = Object.values(next).filter(x => x[0] > 0 && x[0] < PAYIN).reduce((t, x) => t + x[3], 0) + BUYS[0].p;
  D[U + '/money'] = { bal: { p: before + PAYIN * int(1350, 2100) - today, d: key(0), at: now }, pay: { d: key(PAYIN), p: WAGE }, learn: {}, subNo: {},
    subs: Object.fromEntries(Object.entries(next).map(([k, [nd, d0, n, p, c]]) => [k, { n: W(n), p, cyc: 'm', day: d0, next: key(nd), c, at: 1, ...(k === 'cloud' ? { cur: 'USD', cp: 999 } : {}) }])),
    goals: { g1: { n: T('A very small boat', 'Очень маленькая лодка'), target: 90000, saved: int(22, 61) * 1000, by: key(200), at: 1 }, g2: { n: T('Night train to the coast', 'Ночной поезд к морю'), target: 24000, saved: int(8, 20) * 1000, by: key(70), at: 2 } }, buys: Object.fromEntries(BUYS.map((b, i) => ['b' + i, b])) };

  /* ---------- shopping, food, steps, phone time ---------- */
  const ITEMS = [['oat milk', 'овсяное молоко', 'dairy', 1], ['eggs', 'яйца', 'dairy', 1], ['sourdough', 'хлеб на закваске', 'bakery', 1], ['tomatoes', 'помидоры', 'veg', 6], ['apples', 'яблоки', 'veg', 5], ['garlic', 'чеснок', 'veg', 2], ['pasta', 'паста', 'cupboard', 2], ['dark chocolate', 'тёмный шоколад', 'snacks', 1], ['washing powder', 'стиральный порошок', 'house', 1]];
  D[U + '/shop'] = { items: Object.fromEntries(few(ITEMS, 7).map(([en, r, c, q], i) => ['i' + i, { n: T(en, r), q, c, at: i, done: i > 4 }])), hist: Object.fromEntries(ITEMS.map(([en, r, c], i) => ['g' + i, { n: T(en, r), k: 3 + i, t: at(-i - 2, 720), c }])), cat: {}, cards: { l1: { n: T('Paw & Basket club', 'Клуб «Лапа и корзина»'), code: '9900112233445', at: 1 } }, usual: {} };
  const MEALS = { b: [['Porridge with honey', 'Овсянка с мёдом', 310, 10, 54, 6], ['Eggs on toast', 'Яйца на тосте', 380, 21, 32, 18], ['Yoghurt and berries', 'Йогурт с ягодами', 220, 17, 24, 5]], l: [['Lentil soup and bread', 'Чечевичный суп с хлебом', 430, 21, 62, 9], ['Chicken wrap', 'Ролл с курицей', 480, 32, 45, 18], ['Rice bowl with tofu', 'Рис с тофу', 540, 24, 72, 16]], d: [['Garlic pasta', 'Паста с чесноком', 640, 22, 98, 16], ['Baked salmon and potatoes', 'Лосось с картошкой', 610, 42, 48, 26], ['Mushroom stew', 'Грибное рагу', 520, 20, 58, 20]], s: [['Banana', 'Банан', 105, 1, 27, 0], ['Handful of nuts', 'Горсть орехов', 180, 6, 6, 16]] }, one = T('1 portion', '1 порция'), rec = {}; let ne = 0;
  eachDay(n => { if (n && odds(.12)) return; const e = {}; for (const [m, t] of [['b', 480], ['l', 755], ['s', 960], ['d', 1175]]) { if (n === 0 && t > nowM) continue; const [en, r, kcal, p, c, f] = pick(MEALS[m]), x = { n: T(en, r), por: one, kcal, p, c, f }; e['f' + ne++] = { m, q: 1, at: at(n, t), ...x }; if (n > -9) rec[en] = { ...x, k: 4, t: at(n, t) }; } month('food', n, 'd', key(n), { w: 250 * (n ? int(3, 9) : Math.min(7, Math.floor(nowM / 170))), e }); });
  D[U + '/food'] = { goal: { kcal: 2300, p: 130, c: 270, f: 75 }, recent: Object.fromEntries(Object.values(rec).map((x, i) => ['r' + i, x])), codes: {} };
  const APPS = [['Paw Post', 'Лаподзен'], ['Wobbleclip', 'Клипотряс'], ['Chatterpaw', 'Болтолап'], ['Map Muncher', 'Картоед'], ['Pocket Owl', 'Карманная сова']].map(W), part = Math.max(.04, Math.min(1, (nowM - 450) / 840));
  eachDay(n => {
    const share = n ? 1 : part, count = Math.round((wd(n) > 4 ? int(5200, 13800) : int(6200, 11400)) * share); if (n > -120 && (n || nowM > 440)) D[`${U}/steps/days/${key(n)}`] = { date: key(n), count, source: 'health-connect', updatedAt: n ? at(n, 1320) : now - 12 * 6e4 };
    if (n < -60 || (!n && nowM < 470)) return; const top = n ? 23 : Math.floor(nowM / 60), h = Array.from({ length: 24 }, (_, i) => i < 7 || i > top ? 0 : int(0, i > 18 ? 22 : 11)), m = Math.max(5, h.reduce((x, y) => x + y, 0)); let left = m; const L = few(APPS, 5).map((x, i) => { const y = i === 4 ? Math.max(1, Math.round(left * .6)) : Math.max(1, Math.round(left * (.3 + rnd() * .2))); left = Math.max(1, left - y); return { n: x, m: y }; }).sort((x, y) => y.m - x.m);
    month('phone', n, 'd', key(n), { m, p: Math.max(3, Math.round(int(32, 74) * share)), f: '07:' + int(31, 49), b: n || nowM > 860 ? int(58, 140) : 0, bf: '10:00', bt: '12:05', h, a: L, af: 1, at: n ? at(n, 1380) : now });
  });

  /* ---------- questions for the exam ---------- */
  const QA = [['Why do clouds never pay rent?', 'Почему облака не платят за аренду?', 'They only drift through.', 'Они только проплывают мимо.'], ['Name the three kinds of drift', 'Назови три вида дрейфа', 'Slow, slower and lunchtime.', 'Медленный, ещё медленнее и обеденный.'], ['What is a silver lining worth?', 'Сколько стоит серебряная подкладка?', 'About one umbrella, in dry weather.', 'Примерно один зонт, если сухо.'], ['Who wrote “On Puffiness”?', 'Кто написал «О пушистости»?', 'Professor Fennel Drizzleworth.', 'Профессор Укропия Моросейкина.'], ['Define a warm front', 'Что такое тёплый фронт?', 'Two cats on one radiator.', 'Два кота на одной батарее.'], ['What happened in the Great Fog?', 'Что случилось во время Великого тумана?', 'Nobody saw.', 'Никто не видел.'], ['When does a puddle become a lake?', 'Когда лужа становится озером?', 'When it gets a rowing club.', 'Когда у неё появляется гребной клуб.'], ['Draw the tea curve', 'Нарисуй чайную кривую', 'It rises until four o’clock.', 'Растёт до четырёх часов.']];
  D[U + '/recall/decks/exam'] = { cards: Object.fromEntries(QA.map(([q, qr, x, xr], i) => ['q' + i, { title: T(q, qr), notes: T(x, xr), at: i, ...(i < 6 ? { s: 2 + i * 1.7, d: 4 + i % 4, last: key(-3 - i % 3), due: key(i % 4 - 1), n: 2 + i % 3, miss: i % 2, first: key(-10) } : {}) }])) };

  /* ---------- music: the Music card's two lists, and the months behind Review ---------- */
  const ART = few([['Marmalade Telescope'], ['The Unread Postcards'], ['Velvet Otters'], ['Gravel & Honey'], ['Luna Teapot'], ['Soft Thunder Club'], ['Полярная выдра'], ['Night Bus to Nowhere Else']], 6).map(x => x[0]);
  const SONG = few(['Lion at the Laundrette', 'Saint Gerald’s Waltz', 'Slow Train to Maneford', 'Cardigan Weather', 'Tea at Half Past Never', 'Paper Moon Ferry', 'Left My Heart in the Biscuit Tin', 'Кот на подоконнике', 'Eleven Lamps', 'Rain on a Tin Umbrella', 'Goodnight, Lighthouse', 'Mild Peril'], 12).map((n, i) => ({ name: n, artists: [{ name: ART[i % ART.length] }], external_urls: { spotify: 'https://open.spotify.com/track/demo' + i } }));
  const music = { recent: { items: Array.from({ length: 24 }, (_, i) => ({ played_at: new Date(now - (i * 4.2 + 7) * 6e4).toISOString(), track: SONG[(i * 5 + i % 3) % 12] })) }, top: r => ({ items: SONG.map((_, i) => SONG[(i * (r === 'long_term' ? 7 : r === 'short_term' ? 5 : 1)) % 12]) }) };
  const B = {}; for (let n = -118; n <= 0; n++) { const b = B[key(n).slice(0, 7)] = B[key(n).slice(0, 7)] || { sp: [], yt: [] }, lim = now / 1000 - 600; let t = Math.round(at(n, 495) / 1000); for (let i = int(4, 26); i > 0; i--) { const s = int(150, 280); if (t < lim) b.sp.push([t, s, int(0, 5), int(0, 11)]); t += s + (odds(.12) ? int(3000, 9000) : 5); } t = Math.round(at(n, 1165) / 1000); for (let i = int(0, 7); i > 0; i--) { if (t < lim) b.yt.push(t); t += int(300, 900); } }
  for (const ym in B) D[`${U}/hobby/months/${ym}`] = { sp: JSON.stringify({ a: ART, n: SONG.map(s => s.name), p: B[ym].sp }), yt: JSON.stringify(B[ym].yt) };
  D[U + '/hobby'] = { s: { sp: { at: now - 864e5, from: key(-118), to: key(0) }, yt: { at: now - 864e5, from: key(-118), to: key(0) } }, life: JSON.stringify({ n: 18240, sec: 3830400, from: key(-900), to: key(0), y: [2, 1, 0].map(i => [String(NOW.getFullYear() - i), 1200000 + i * 40000]), top: ART.slice(0, 5).map((x, i) => [x, 96000 - i * 12000, 420 - i * 60]) }) };
  return { docs: D, place, music, sky: { seed: int(0, 1e6), kind: pick(['dry', 'dry', 'shower', 'rain']) } };
}

/* The weather for the made-up town, in Open-Meteo's own shape: right for the time of year, dry or wet by the number */
function demoSky(sky, place, now = Date.now()) {
  const d0 = new Date(now); d0.setHours(0, 0, 0, 0); const m = d0.getMonth(), south = place.la < 0, warm = 11 - 8 * Math.cos((m + (south ? 5.5 : -.5)) / 12 * 2 * Math.PI), h = new Date(now).getHours(), L = f => Array.from({ length: 48 }, (_, i) => f(i));
  const base = warm + (sky.seed % 7) - 3, from = h + 1 + sky.seed % 4, wet = i => sky.kind === 'rain' ? i >= from && i < from + 6 : sky.kind === 'shower' ? i >= from + 2 && i < from + 4 : false, c = i => Math.round((base + 3.5 * Math.sin((i % 24 - 9) / 24 * 2 * Math.PI)) * 10) / 10, freeze = base < 1;
  return { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, hourly: { time: L(i => d0.getTime() / 1000 + i * 3600), temperature_2m: L(c), apparent_temperature: L(i => c(i) - 2), precipitation_probability: L(i => wet(i) ? 78 : 8 + i % 5), precipitation: L(i => wet(i) ? .9 : 0), weather_code: L(i => wet(i) ? (freeze ? 73 : 61) : sky.seed % 3 ? 2 : 1), wind_speed_10m: L(i => 7 + i % 6), wind_gusts_10m: L(i => 13 + i % 8), is_day: L(i => +(i % 24 >= 7 && i % 24 < 19)) } };
}

/* =====================================================================================================
   DEMO MODE, 3 of 3: STARTING IT, AND THE BAR
   index.html loads demo.js instead of shell.js when the address has ?demo=<number>. That number makes the life (seed.js), so a
   refresh brings the same one back and Shuffle is only another number. The address also remembers what you chose inside the demo:
   lang, look, theme and at (the screen Shuffle was pressed on). Leaving the demo is opening the address without all that: the real
   app then starts as always, because nothing of its own was touched.
   ===================================================================================================== */
(() => {
  const V0 = '202612251408', Q = new URLSearchParams(location.search), HOME = location.pathname, root = document.documentElement, one = (v, L, or) => L.includes(v) ? v : or, word = v => /^[a-z]+(\.[a-z]+)?$/i.test(v || '') ? v : ''; // the address can hold anything
  const seed = Math.abs(parseInt(Q.get('demo'), 10)) % 1e6 || 1, fresh = () => { let n = seed; while (n === seed) n = 1 + Math.floor(Math.random() * 999998); return n; };
  const leave = () => location.replace(HOME + '#back'); // app.js takes the mark off again and opens without the start-up show
  const M = { lang: one(Q.get('lang') || demoReal('vasek.lang'), ['ru', 'en'], /^ru/i.test(navigator.language || '') ? 'ru' : 'en'), look: one(Q.get('look') || demoReal('vasek.look'), ['savanna', 'today'], 'savanna'), theme: word(Q.get('theme')) || word(demoReal('vasek.theme')) || 'garnet' };
  const ru = () => M.lang === 'ru', T = (en, r) => ru() ? r : en, asked = {}; for (const k of ['lang', 'look', 'theme']) if (Q.get(k)) asked[k] = M[k];
  const address = (n, more) => HOME + '?' + new URLSearchParams({ demo: n, ...asked, ...more });
  const say = m => window.toast && toast(m || T('That leads out of the demo, so it’s switched off here', 'Это ведёт из демо наружу, поэтому здесь отключено'));
  const heard = (k, v) => { // the app keeps these three in localStorage; here they go into the address, so a refresh keeps them too
    k = k.replace('vasek.', ''); if (!(k in M) || M[k] === v) return; const words = k === 'lang'; M[k] = asked[k] = v; history.replaceState(null, '', address(seed));
    if (words) setTimeout(() => location.reload(), 60); // the made-up life is written in one language
  };
  let made;
  try {
    const z = { la: 51.5, lo: -new Date(new Date().getFullYear(), 0, 1).getTimezoneOffset() / -4 }; // the sun should rise at a sensible time on this clock
    made = demoSeed({ seed, ru: ru(), zone: z }); const uid = DEMO_UID, now = Date.now(); Object.assign(made.docs['data/users/' + uid + '/planner'].settings, { look: M.look, theme: M.theme });
    demoWall({
      heard, say, place: made.place,
      local: { 'vasek.lang': M.lang, 'vasek.look': M.look, 'vasek.theme': M.theme, 'vasek.keepask': '1', 'vasek.swhint': '1', 'vasek.mlno': '1', 'vasek.copyAt': String(now), 'dingus.sp': JSON.stringify({ on: true, id: '', who: uid, re: 'demo', ac: 'demo', exp: now + 864e5, at: now - 9 * 864e5 }) },
      answer: u => { const s = u.match(/^https:\/\/api\.spotify\.com\/v1\/me\/(player\/recently-played|top\/tracks.*time_range=(\w+))/); return s ? s[2] ? made.music.top(s[2]) : made.music.recent : /^https:\/\/api\.open-meteo\.com\//.test(u) ? demoSky(made.sky, made.place) : null; },
    });
    const db = demoDb(made.docs), me = { id: async () => uid, isOwner: async () => true, canEdit: async () => true, can: async () => true };
    const files = { save: async () => { say(T('Nothing is saved from the demo', 'Из демо ничего не сохраняется')); throw { code: 'declined' }; } };
    window.claude = { use: async n => n === 'db' ? db : n === 'user' ? me : n === 'downloads' ? files : null };
    window.DINGUS_DEMO = { seed, town: made.place, say }; // app.js looks for this in demo.js (the town, Settings) and spotify.js (no sign-in)
  } catch (e) { console.warn('Dingus demo', e); leave(); return; }

  /* ---------- the bar ---------- */
  const css = document.createElement('style'); css.textContent = `
html{--demoh:46px;--demot:env(safe-area-inset-top,0px)}
html.demo body{height:calc(100% - var(--demoh) - var(--safe-area-inset-top,var(--demot)));margin-top:calc(var(--demoh) + var(--safe-area-inset-top,var(--demot)))}
html.demo #app{padding-top:4px}
html.demo :is(.scrim,.night,#boot,.grow){top:calc(var(--demoh) + var(--safe-area-inset-top,var(--demot)))}
#demobar{position:fixed;inset:0 0 auto;z-index:140;box-sizing:border-box;height:calc(var(--demoh) + var(--safe-area-inset-top,var(--demot)));padding:var(--safe-area-inset-top,var(--demot)) max(8px,var(--safe-area-inset-right,0px)) 0 max(14px,var(--safe-area-inset-left,0px));display:flex;align-items:center;gap:6px;background:#FFD27A;color:#2B1A0E;font:700 14px/1.15 var(--body,"Nunito"),system-ui,sans-serif}
#demobar::after{content:"";position:absolute;left:0;right:0;top:100%;height:6px;background:conic-gradient(from 135deg at 50% 0,#FFD27A 90deg,transparent 0) 0 0/12px 6px;pointer-events:none}
#demobar p{flex:1;min-width:0;margin:0;display:flex;align-items:center;gap:8px;white-space:nowrap}
#demobar p span{overflow:hidden;text-overflow:ellipsis}
#demobar svg{width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
#demobar button{flex:none;display:inline-flex;align-items:center;gap:6px;height:44px;padding:0 2px;background:none;border:0;color:inherit;font:inherit;font-weight:800;cursor:pointer}
#demobar button b{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 12px;border-radius:16px;background:rgba(43,26,14,.13);font-weight:800;transition:transform .16s ease-out}
#demobar button svg{width:17px;height:17px}
#demobar .demo-x b{background:#2B1A0E;color:#FFE9BF}
#demobar button:active b{transform:scale(.95)}
#demobar button:focus-visible{outline:none}#demobar button:focus-visible b{outline:3px solid #2B1A0E;outline-offset:2px}
@media (hover:hover) and (pointer:fine){#demobar button:hover b{background:rgba(43,26,14,.22)}#demobar .demo-x:hover b{background:#47301D}}
@media (max-width:460px){#demobar .more{display:none}}
@media (max-width:374px){#demobar .demo-s b{padding:0 9px}#demobar .demo-s span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}}
.msart{background:var(--dq,var(--s3))}
.msl li:nth-child(4n+1) .msart,.swl li:nth-child(3n+1) .msart{--dq:linear-gradient(135deg,#E2678F,#7A3B69)}.msl li:nth-child(4n+2) .msart,.swl li:nth-child(3n+2) .msart{--dq:linear-gradient(135deg,#5EC4FF,#2F5FA8)}
.msl li:nth-child(4n+3) .msart,.swl li:nth-child(3n) .msart{--dq:linear-gradient(135deg,#8EE5BE,#2F7D63)}.msl li:nth-child(4n) .msart,.msart.big{--dq:linear-gradient(135deg,#FFC94D,#C2611F)}`;
  document.head.appendChild(css); root.classList.add('demo');
  const bar = document.createElement('div'); bar.id = 'demobar'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', T('Demo', 'Демо')); bar.setAttribute('translate', 'no');
  bar.innerHTML = `<p><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 13.500c1-2 2.500-3 4-3s3 1 4 3c1.200 2.200 2 3 2 4.600a2.400 2.400 0 0 1-3.200 2.200c-1.900-.6-3.700-.6-5.600 0A2.400 2.400 0 0 1 6 18.100c0-1.600.8-2.400 2-4.600z"/><path d="M5 9.500v1M9.300 4.500v1.500M14.700 4.500v1.500M19 9.500v1"/></svg><span>${T('Demo<span class="more"> · everything here is made up</span>', 'Демо<span class="more"> · здесь всё выдумано</span>')}</span></p>` +
    `<button type="button" class="demo-s"><b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h3.500c5 0 6 10 11 10H21M3 17h3.500c1.700 0 2.900-1.200 3.900-2.700M13.600 9.700C14.600 8.200 15.800 7 17.500 7H21M18 4l3 3-3 3M18 14l3 3-3 3"/></svg><span>${T('Shuffle', 'Перемешать')}</span></b></button><button type="button" class="demo-x"><b>${T('Exit demo', 'Выйти')}</b></button>`;
  if (ru()) bar.querySelector(".demo-x").setAttribute('aria-label', 'Выйти из демо');
  const where = () => { const S = window.__vasekT && __vasekT.S; return S ? S.view === 'life' ? 'life' + (S.life ? '.' + S.life : '') : S.view : 'home'; }, shuffle = () => location.replace(address(fresh(), { at: where() }));
  bar.querySelector(".demo-s").onclick = shuffle; bar.querySelector(".demo-x").onclick = leave; document.body.prepend(bar);

  /* ---------- the app itself ---------- */
  const back = word(Q.get('at')), boot = document.getElementById('boot'); if (back && boot) boot.remove(); // only the first time, not after every Shuffle
  if (back) { asked.at = back; history.replaceState(null, '', address(seed)); delete asked.at; }
  const s = document.createElement('script'); s.src = 'app.js?v=' + V0; s.onerror = leave;
  s.onload = () => {
    window.VASEK_HOST = { version: V0, email: '', syncText: T('This is the demo. Nothing here is saved, and your own data isn’t touched.', 'Это демо. Здесь ничего не сохраняется, и твои данные не затронуты.'), demo: shuffle, leave }; // after app.js has run, so its check for half-finished updates doesn't start
    const [view, part] = String(back || '').split('.'); if (view === 'life') lifeGo(part || null, true); else if (['day', 'week', 'month', 'focus'].includes(view)) __vasekT.go(view);
  };
  document.body.appendChild(s);
})();
