/* =====================================================================================================
   MUSIC AND HOBBIES: ListenBrainz, Chess.com, OpenDota, Codeforces, Letterboxd, and your own history files from Spotify and
   YouTube. The rules and the reading are in hobby-core.js, the laptop part in laptop.js, Spotify's web service in spotify.js.
   - Every one is off until it's switched on in Settings, "Music, hobbies and laptop". With all of them off nothing here asks
     the internet or the database for anything.
   - Questions go out one at a time, only while Dingus is on screen, with each service's own waiting times (HB.gate).
     The phone app asks through fetchText, so it can say who's asking (browsers don't let a page do that) and reach
     Letterboxd, which refuses web pages. What either device learns is saved, so both show it.
   - Saved under data/users/<uid>/hobby: `s` = { service: { at: last answer, from, to, u } }, `life` (all the music, added up), and
     hobby/months/<yyyy-mm> with one text for each service (HB.pack). settings.hob holds the switches and names.
   ===================================================================================================== */
const HBK = { // name, colour, hours between questions
  lb: ['ListenBrainz', 'rose', .5], sp: ['Spotify', 'mint'], cc: ['Chess.com', 'sage', 12], od: ['OpenDota', 'peach', 6], cf: ['Codeforces', 'sky', 6], lx: ['Letterboxd', 'butter', 12], yt: ['YouTube', 'lav'],
};
const HBNET = ['lb', 'cc', 'od', 'cf', 'lx'], HBS = { ref: null, subs: {}, C: {}, fail: {}, draft: {}, busy: '', lane: Promise.resolve(), gate: {}, now: null, nowAt: 0 };
S.hob = { m: {}, s: {}, life: null, meta: false };
try { const g = JSON.parse(localStorage.getItem('dingus.hob.gate') || '{}'); if (isObj(g)) HBS.gate = g; } catch (_) {}
const hbCfg = () => (isObj(S.settings.hob) ? S.settings.hob : {}), hbOf = k => (isObj(hbCfg()[k]) ? hbCfg()[k] : {});
const hbOn = k => hbOf(k).on === true, hbUser = k => HBNET.includes(k) ? HB.user(k, hbOf(k).u) : '';
const hbAny = () => Object.keys(HBK).some(hbOn);
const hbPhone = () => NATIVE && natHas('fetchText');
const hbDay = t => V.ymd(new Date(t * 1000)), hbMonth = (n = 0) => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n, 1)).toISOString().slice(0, 7); };
function hbSet(k, part) { S.settings.hob = Object.assign({}, hbCfg(), { [k]: Object.assign({}, hbOf(k), part) }); saveSettings(); }

/* ---------- what's saved ---------- */
function hobbyConnect(db, uid) { try { HBS.ref = db.doc('data/users/' + uid + '/hobby'); } catch (_) {} setTimeout(hobbyWake, 5000); }
function hobbyWake() { // listens to the last four months, once something is switched on
  if (!HBS.ref || !S.settingsLoaded || !hbAny() || HBS.awake) return; HBS.awake = true;
  const drawn = () => { HBS.C = {}; if (S.view === 'life' || S.view === 'home') scheduleRender(); if (S.sheet === 'hob') renderSheet(); };
  listen(HBS.ref, s => { const x = (s.exists && s.data()) || {}; S.hob.s = isObj(x.s) ? x.s : {}; S.hob.life = x.life ? HB.life(x.life) : null; S.hob.meta = true; drawn(); setTimeout(hobbySync, 1500); });
  for (let i = 0; i < 4; i++) { const ym = hbMonth(i); listen(HBS.ref.collection('months').doc(ym), s => { S.hob.m[ym] = (s.exists && s.data()) || {}; drawn(); }); }
}
const hbReady = () => S.hob.meta && [0, 1, 2, 3].every(i => S.hob.m[hbMonth(i)]);
function hbItems(k) { return HBS.C[k] || (HBS.C[k] = Object.keys(S.hob.m).sort().flatMap(ym => HB.unpack(k, S.hob.m[ym][k]))); }
const hbMusic = () => HBS.C.mix || (HBS.C.mix = HB.blend(hbOn('lb') ? hbItems('lb') : [], hbOn('sp') ? hbItems('sp') : [], hbDay));
const hbMeta = k => HB.meta(S.hob.s[k]);
function hbPut(ym, k, txt) { if (S.hob.m[ym]) { S.hob.m[ym] = Object.assign({}, S.hob.m[ym], { [k]: txt }); HBS.C = {}; } mergeTo(HBS.ref.collection('months').doc(ym), 'hob' + ym, { [k]: txt }); }
function hbNote(k, part) { S.hob.s = Object.assign({}, S.hob.s, { [k]: part && Object.assign({}, hbMeta(k), part) }); mergeTo(HBS.ref, 'hob', { s: { [k]: part } }); }
function hbMend(p, x, cur) { // putting a backup back: what's in both months is joined, never swapped for the older one
  if (!isObj(cur) || !p.startsWith('hobby')) return x; const y = Object.assign({}, x);
  if (p === 'hobby') { if (cur.life) delete y.life; return y; }
  for (const k in HBK) if (typeof x[k] === 'string' && typeof cur[k] === 'string') y[k] = HB.join(k, x[k], HB.unpack(k, cur[k])); return y;
}

/* ---------- asking ---------- */
const hbErr = code => Object.assign(new Error(code), { hb: code });
function hbAsk(k, url, opt = {}) { // one question at a time, whatever it's for. Gives back { status, text }
  const job = async () => {
    const w = HB.gate.wait(HBS.gate, k, Date.now()); if (w > 15000) throw hbErr('wait'); if (w) await sleep(w);
    let r, head = () => null;
    try {
      if (hbPhone()) r = await nat('fetchText', { url, ua: HB.ua(hbCfg().contact) });
      else {
        const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 20000);
        try { const a = await fetch(url, { signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); head = h => a.headers.get(h); r = { status: a.status, text: await a.text() }; } finally { clearTimeout(t); }
      }
    } catch (_) { HB.gate.done(HBS.gate, k, Date.now(), 0, head); throw hbErr('net'); }
    HB.gate.done(HBS.gate, k, Date.now(), r.status, head); try { localStorage.setItem('dingus.hob.gate', JSON.stringify(HBS.gate)); } catch (_) {}
    if (r.status === 429 || r.status === 503) throw hbErr('slow'); if (r.status === 404) throw hbErr('who'); if (r.status === 401 || r.status === 403) throw hbErr('no');
    if (r.status !== 200 && !(k === 'cf' && r.status === 400)) throw hbErr('odd'); // Codeforces explains itself with a 400
    if (opt.raw) return r.text || ''; try { return JSON.parse(r.text); } catch (_) { throw hbErr('odd'); }
  };
  const p = HBS.lane.then(job); HBS.lane = p.catch(() => {}); return p;
}
const HBPULL = {
  async lb(u, now) {
    const L = hbItems('lb'), got = []; let min = L.length ? L[L.length - 1].t - 2 * 86400 : 0; // two days back, for songs that were sent in late
    for (let i = 0; i < 3; i++) { const j = await hbAsk('lb', HB.url.lb(u, min)), G = HB.lb(j, now); got.push(...G); if (!min || j.payload.listens.length < 1000 || !G.length || G[G.length - 1].t <= min) break; min = G[G.length - 1].t; }
    return { L: got, from: got.length ? hbDay(got[0].t) : todayStr() };
  },
  async cc(u, now) {
    const last = hbMeta('cc').at, n = !last ? 2 : Math.min(2, Math.max(0, (new Date().getUTCFullYear() - new Date(last).getUTCFullYear()) * 12 + new Date().getUTCMonth() - new Date(last).getUTCMonth())), got = []; let ok = 0;
    for (let i = n; i >= 0; i--) try { got.push(...HB.cc(await hbAsk('cc', HB.url.cc(u, hbMonth(i))), u, now)); ok++; } catch (e) { if (e.hb !== 'who') throw e; } // a month before the account existed isn't there
    if (!ok) throw hbErr('who'); return { L: got, from: hbMonth(n) + '-01' };
  },
  async od(u, now) { return { L: HB.od(await hbAsk('od', HB.url.od(u)), now), from: V.addDays(todayStr(), -91) }; },
  async cf(u, now) { const L = HB.cf(await hbAsk('cf', HB.url.cf(u)), now), r = HB.cfr(await hbAsk('cf', HB.url.cfr(u))); return { L, from: L.length >= 500 ? hbDay(L[0][0]) : hbMonth(3) + '-01', x: { r: r || null } }; },
  async lx(u) { const L = HB.lx(await hbAsk('lx', HB.url.lx(u), { raw: true })); return { L, from: L.length ? L[0][0] : todayStr() }; },
};
async function hbSure(ref) { // what's saved, from the account itself. This device's own copy can be older or empty, and adding to that would lose songs
  let s; try { s = await ref.get(); } catch (_) { throw hbErr('net'); } if (s.metadata && s.metadata.fromCache) throw hbErr('net'); return (s.exists && s.data()) || {};
}
async function hbPull(k) {
  const u = hbUser(k), now = Date.now(); HBS.busy = k; if (S.sheet === 'hob') renderSheet();
  try {
    const r = await HBPULL[k](u, now); if (hbUser(k) !== u || !hbOn(k)) return; // changed or switched off while waiting
    const M = HB.byMonth(k, r.L), first = hbMonth(3);
    for (const ym in M) {
      if (ym < first && k !== 'lx' && hbMeta(k).at) continue; // already kept the first time
      const was = (await hbSure(HBS.ref.collection('months').doc(ym)))[k] || '', txt = HB.join(k, was, M[ym]); if (txt !== was) hbPut(ym, k, txt);
    }
    hbNote(k, Object.assign({ at: now, u, from: hbMeta(k).from && hbMeta(k).from < r.from ? hbMeta(k).from : r.from }, r.x)); delete HBS.fail[k];
  } catch (e) { HBS.fail[k] = { at: Date.now(), code: e.hb || 'odd' }; if (!e.hb) console.warn('Dingus hobby', k, e); }
  finally { HBS.busy = ''; if (S.sheet === 'hob') renderSheet(); if (S.view === 'life') scheduleRender(); }
}
const hbCan = k => hbOn(k) && !!hbUser(k) && (k !== 'lx' || hbPhone());
const hbDue = (k, now = Date.now()) => hbCan(k) && now - (hbMeta(k).at || 0) >= HBK[k][2] * 36e5 && now - ((HBS.fail[k] || {}).at || 0) >= 30 * 60000;
async function hobbySync(only) {
  if (!hbAny()) return; hobbyWake(); if (HBS.run || document.hidden || navigator.onLine === false || !hbReady()) return;
  const L = only ? [only].filter(hbCan) : HBNET.filter(k => hbDue(k)); if (!L.length) return; HBS.run = true;
  const go = async () => { const x = await hbSure(HBS.ref); S.hob.s = isObj(x.s) ? x.s : {}; for (const k of L) { if (document.hidden) break; if (only || hbDue(k)) await hbPull(k); } };
  try { if (navigator.locks) await navigator.locks.request('dingus-hobby', { ifAvailable: true }, l => l ? go() : null); else await go(); } catch (e) { if (!e.hb) console.warn('Dingus hobby', e); } // another open tab may already be asking
  HBS.run = false;
}
beat(() => hobbySync(), 10 * 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && hbAny()) setTimeout(hobbySync, 4000); });
async function hbNowPlaying() { // only while the card is being looked at, at most every two minutes
  if (!hbCan('lb') || !hbReady() || document.hidden || navigator.onLine === false || Date.now() - HBS.nowAt < 120000 || HBS.run) return; HBS.nowAt = Date.now();
  try { const n = HB.lbNow(await hbAsk('lb', HB.url.lbNow(hbUser('lb')))); if (JSON.stringify(n) !== JSON.stringify(HBS.now)) { HBS.now = n; if (S.view === 'life') scheduleRender(); } } catch (_) { HBS.now = null; }
}

/* ---------- Review: the strip ---------- */
const HBWORD = { game: ['партия', 'партии', 'партий'], match: ['матч', 'матча', 'матчей'], film: ['фильм', 'фильма', 'фильмов'], video: ['видео', 'видео', 'видео'], song: ['песня', 'песни', 'песен'], problem: ['задача', 'задачи', 'задач'] };
const hbN = (n, w) => RUON ? ruN(n, ...HBWORD[w]) : n === 1 ? w : w === 'match' ? 'matches' : w + 's';
const hbStars = r => r ? '★'.repeat(r >> 1) + (r & 1 ? '½' : '') : '';
const hbScore = L => { const c = [0, 0, 0]; for (const r of L) c[r]++; return c; };
function hbWDL(L, unknown) { const [l, w, d] = hbScore(L), say = [[w, 'won', 'побед'], [l, 'lost', 'поражений']].concat(unknown ? [] : [[d, 'drawn', 'ничьих']]).filter(x => x[0]); return say.map(([n, en, ru]) => T2(n + ' ' + en, ru + ': ' + n)).join(', '); }
const hbDelta = (a, b) => a && b && a !== b ? ` (${a > b ? '+' : '−'}${Math.abs(a - b)})` : '';
function hbWeek(k, D) { // one tile's numbers for the days D: { v, l, s: more lines (safe HTML), b: [a number a day] }
  const has = new Set(D), by = f => D.map(d => f(d));
  if (k === 'music') {
    const L = hbMusic().filter(x => has.has(hbDay(x.t))), m = L.reduce((a, x) => a + (x.d || 210), 0), about = L.some(x => !x.d), T = HB.top(L, 1)[0], now = hbOn('lb') && HBS.now;
    return { v: (about ? '~' : '') + hm(Math.round(m / 60)), l: T2('of music', 'музыки'), s: [L.length ? L.length + ' ' + hbN(L.length, 'song') : '', T ? T2('Mostly ', 'Чаще всего ') + `<span translate="no">${esc(T[0])}</span>` : '', now ? T2('Playing now: ', 'Сейчас играет: ') + `<span translate="no">${esc(now.n)} · ${esc(now.a)}</span>` : ''], b: by(d => Math.round(L.filter(x => hbDay(x.t) === d).reduce((a, x) => a + (x.d || 210), 0) / 60)), f: hm };
  }
  if (k === 'yt') {
    const L = hbItems('yt').filter(t => has.has(hbDay(t))), R = HB.runs(L).filter(r => r.n >= 5).sort((a, b) => b.n - a.n)[0];
    return { v: L.length, l: hbN(L.length, 'video') + T2(' opened', ''), s: [R ? T2('Longest run: ', 'Подряд: ') + `${R.n}, <span class="num">${hhmm(R.s * 1000)}–${hhmm(R.e * 1000)}</span>` : ''], b: by(d => L.filter(t => hbDay(t) === d).length), f: n => n + ' ' + hbN(n, 'video') };
  }
  if (k === 'lx') {
    const L = hbItems('lx').filter(x => has.has(x[0]));
    return { v: L.length, l: hbN(L.length, 'film'), s: L.slice(-2).reverse().map(x => `<span translate="no">${esc(x[1])}</span>${x[3] ? ` <span class="num" aria-label="${x[3] / 2} ${T2('stars', 'из 5')}">${hbStars(x[3])}</span>` : ''}`), b: by(d => L.filter(x => x[0] === d).length), f: n => n + ' ' + hbN(n, 'film') };
  }
  const L = hbItems(k).filter(x => has.has(hbDay(x[0]))), b = by(d => L.filter(x => hbDay(x[0]) === d).length);
  if (k === 'cc') { const all = hbItems('cc'), last = all[all.length - 1], prev = all.filter(x => hbDay(x[0]) < D[0]).pop(); return { v: L.length, l: hbN(L.length, 'game'), s: [hbWDL(L.map(x => x[1])), last && last[2] ? T2('Last rating ', 'Последний рейтинг ') + `<span class="num">${last[2]}</span>` : ''], b, f: n => n + ' ' + hbN(n, 'game') }; }
  if (k === 'od') { const m = L.reduce((a, x) => a + x[1], 0); return { v: L.length, l: hbN(L.length, 'match'), s: [hbWDL(L.map(x => x[2]), true), m ? hm(Math.round(m / 60)) + T2(' of play', ' игры') : ''], b, f: n => n + ' ' + hbN(n, 'match') }; }
  const ok = new Set(L.filter(x => x[1]).map(x => x[2])), r = hbMeta('cf').r, sv = d => new Set(L.filter(x => x[1] && hbDay(x[0]) === d).map(x => x[2])).size;
  return { v: ok.size, l: hbN(ok.size, 'problem') + T2(' solved', ' решено'), s: [L.length ? T2(plural(L.length, 'try').replace('trys', 'tries'), 'Попыток: ' + L.length) : '', r ? T2('Rating ', 'Рейтинг ') + `<span class="num">${r.r}${hbDelta(r.r, has.has(hbDay(r.t)) ? r.was : 0)}</span>` : ''], b: by(sv), f: n => n + ' ' + hbN(n, 'problem') };
}
const HBTILES = [['music', () => (hbOn('lb') || hbOn('sp')) && hbMusic().length], ['cc', () => hbOn('cc') && hbMeta('cc').at], ['od', () => hbOn('od') && hbMeta('od').at], ['cf', () => hbOn('cf') && hbMeta('cf').at], ['lx', () => hbOn('lx') && hbMeta('lx').at], ['yt', () => hbOn('yt') && hbItems('yt').length]];
function hbTile(k, D) {
  const x = hbWeek(k, D), mx = Math.max(1, ...x.b), td = todayStr(), name = k === 'music' ? T2('Music', 'Музыка') : `<span translate="no">${HBK[k][0]}</span>`, say = (d, i) => V.DAY_LONG[V.weekday(d)] + ': ' + (d > td ? '' : x.f(x.b[i]));
  return `<div class="hobt" style="${tone(COLORS[k === 'music' ? 'rose' : HBK[k][1]])}"><h3>${name}</h3><p><b class="num">${x.v}</b> <span>${x.l}</span></p>` +
    `<div class="stb" role="img" aria-label="${esc(D.filter(d => d <= td).map((d) => say(d, D.indexOf(d))).join(', '))}">${D.map((d, i) => `<span class="${d === td ? 'td' : ''}" title="${esc(say(d, i))}"><i style="height:${x.b[i] ? Math.max(12, Math.round(x.b[i] / mx * 100)) : 0}%"></i></span>`).join('')}</div>` + x.s.filter(Boolean).map(s => `<small>${s}</small>`).join('') + '</div>';
}
const HBPHONES = '<path d="M22 58C16 14 104 14 98 58" fill="none" stroke="#FF7DB2" stroke-width="7" stroke-linecap="round"/><rect x="11" y="50" width="17" height="27" rx="8" fill="#FF7DB2"/><rect x="92" y="50" width="17" height="27" rx="8" fill="#FF7DB2"/>';
function hbCard() { // in Review, This week
  if (!hbAny()) return ''; setTimeout(() => { hobbySync(); hbNowPlaying(); }, 0); if (!hbReady()) return '';
  const mon = V.mondayOf(todayStr()), D = Array.from({ length: 7 }, (_, i) => V.addDays(mon, i)), T = HBTILES.filter(x => x[1]()).map(x => x[0]);
  const wait = HBNET.filter(k => hbOn(k) && hbUser(k) && !hbMeta(k).at).map(k => HBK[k][0]), head = `<h2 class="ch">${T2('Music and hobbies', 'Музыка и увлечения')}<span class="cn">${T2('This week', 'Эта неделя')}</span></h2>`;
  if (!T.length && !wait.length) return '';
  return `<section class="card hob">${head}${T.includes('music') ? `<span class="hob-cat" aria-hidden="true">${beastSVG(petBeast()).replace(/<\/g><\/svg>$/, HBPHONES + '</g></svg>')}</span>` : ''}` + (T.length ? `<div class="hobg">${T.map(k => hbTile(k, D)).join('')}</div>` : '') +
    (wait.length ? `<p class="note-s">${T2('Waiting for the first answer from ', 'Жду первого ответа: ')}<span translate="no">${wait.join(', ')}</span>.</p>` : '') + hbLifeHTML() + '</section>';
}
function hbLifeHTML() { // everything in your Spotify file, added up when it was read
  const L = S.hob.life; if (!hbOn('sp') || !L) return ''; const Y = L.y.slice(-12), mx = Math.max(...Y.map(y => y[1])) || 1;
  return `<details class="nd hoblife"><summary>${I.chev}${T2('All your music since ', 'Вся музыка с ')}${esc(String(L.from).slice(0, 4))}</summary><p>${T2(`<b class="num">${Math.round(L.sec / 3600).toLocaleString('en-GB')}</b> hours and <b class="num">${L.n.toLocaleString('en-GB')}</b> plays, up to ${V.ddmm(L.to)}/${L.to.slice(0, 4)}.`, `<b class="num">${Math.round(L.sec / 3600).toLocaleString('ru-RU')}</b> ч, прослушиваний: <b class="num">${L.n.toLocaleString('ru-RU')}</b>, по ${V.ddmm(L.to)}/${L.to.slice(0, 4)}.`)}</p>` +
    `<div class="hoby" style="${tone(COLORS.rose)}">${Y.map(([y, s]) => `<div><span class="num">${esc(String(y))}</span><i><u style="width:${Math.max(1, Math.round(s / mx * 100))}%"></u></i><b class="num">${Math.round(s / 3600)} ${T2('h', 'ч')}</b></div>`).join('')}</div>` +
    `<p>${T2('Most played: ', 'Чаще всего: ')}<span translate="no">${L.top.map(x => esc(x[0])).join(', ')}</span></p></details>`;
}

/* ---------- Patterns: late evenings and the morning after ---------- */
function hbCut(d) { const lo = sleepTimes().lo, s = (lo >= 720 ? atMin(V.addDays(d, -1), lo) : atMin(d, lo)) / 1000; return [s, s + 5 * 3600]; } // from lights out, for five hours
function hbScores() { const N = S.sleep && S.sleep.nights, td = todayStr(); if (HBS.sc && HBS.sc.N === N && HBS.sc.td === td) return HBS.sc.m; const m = {}; for (let i = 0; i < 60; i++) { const d = V.addDays(td, -i), r = readyFor(d); if (r) m[d] = r.score; } HBS.sc = { N, td, m }; return m; }
function hbLate() { // [{ k, ...HB.late }]
  const td = todayStr(), score = hbScores(), out = [], at = V.fromMin(sleepTimes().lo), run = (k, o) => out.push(Object.assign({ k }, HB.late(Object.assign({ score, cut: hbCut, to: td, least: 5 }, o)))), max = L => L.sort().pop();
  const lb = hbOn('lb') && hbMeta('lb').from, sp = hbOn('sp') && hbMeta('sp').from ? hbMeta('sp') : null;
  if (lb || sp) run('music', { spans: hbMusic().map(x => [x.t, x.t + (x.d || 210)]), min: 10, from: lb && !(sp && sp.to >= lb) ? lb : lb && lb < sp.from ? lb : sp.from, to: lb ? td : sp.to });
  const G = ['cc', 'od'].filter(k => hbOn(k) && hbMeta(k).from); if (G.length) run('game', { spans: G.flatMap(k => hbItems(k).filter(x => k === 'od' || !x[3]).map(x => [x[0], x[0] + (k === 'od' ? x[1] : 0)])), from: max(G.map(k => hbMeta(k).from)) });
  if (hbOn('cf') && hbMeta('cf').from) run('code', { spans: hbItems('cf').map(x => [x[0], x[0]]), from: hbMeta('cf').from });
  if (hbOn('yt') && hbMeta('yt').from) run('tube', { spans: HB.runs(hbItems('yt')).filter(r => r.n >= 5).map(r => [r.s, r.e]), min: 30, from: hbMeta('yt').from, to: hbMeta('yt').to });
  if (hbOn('lx') && hbMeta('lx').from) out.push(Object.assign({ k: 'film' }, HB.lateDays({ score, days: new Set(hbItems('lx').map(x => x[0])), before: d => V.addDays(d, -1), from: hbMeta('lx').from, to: td, least: 5 })));
  const A = awLate(); if (A) run('laptop', { spans: A.spans, min: 15, from: A.from }); // laptop.js
  return out.map(x => Object.assign(x, { at }));
}
const HBL = { // title, "After nights with ...", colour
  music: ['Late music', 'Музыка поздно вечером', at => T2(`10 minutes or more of music after ${at}`, `музыкой после ${at} (от 10 минут)`), 'rose'], game: ['Late games', 'Игры поздно вечером', at => T2(`a game after ${at}`, `игрой после ${at}`), 'sage'],
  code: ['Late problem solving', 'Задачи поздно вечером', at => T2(`a Codeforces try after ${at}`, `<span translate="no">Codeforces</span> после ${at}`), 'sky'], tube: ['Late rabbit holes', 'Залипание на видео', at => T2(`half an hour of YouTube in a row after ${at}`, `получасом <span translate="no">YouTube</span> подряд после ${at}`), 'lav'],
  film: ['Film evenings', 'Вечера с фильмом', () => T2('a film', 'фильмом'), 'butter'], laptop: ['Late laptop', 'Ноутбук поздно вечером', at => T2(`15 minutes or more on this laptop after ${at}`, `ноутбуком после ${at} (от 15 минут)`), 'peach'],
};
function hobbyInsights(out) {
  if (hbCfg().late !== true || !areaOn('sleep') || !S.sleepLoaded || !(hbAny() || awOn()) || (hbAny() && !hbReady())) return;
  const L = hbLate(), few = L.filter(x => !x.ok), n = x => RUON ? ruN(x, 'ночь', 'ночи', 'ночей') : x === 1 ? 'night' : 'nights';
  for (const x of L) if (x.ok) {
    const [en, ru, what, c] = HBL[x.k], d = x.with - x.without, w = what(x.at);
    out.unshift({ cross: true, title: T2(en, ru), text: (Math.abs(d) < 4 ? T2(`After nights with ${w}, your morning readiness is about the same as after other nights.`, `После ночей с ${w} готовность к дню почти такая же, как после других.`)
      : T2(`After nights with ${w}, your morning readiness averages ${Math.abs(d)} points ${d < 0 ? 'lower' : 'higher'}.`, `После ночей с ${w} готовность к дню в среднем на ${Math.abs(d)} ${ruN(Math.abs(d), 'очко', 'очка', 'очков')} ${d < 0 ? 'ниже' : 'выше'}.`)) +
      ` ${T2(`That’s ${x.a} ${n(x.a)} against ${x.b}, so it’s a hint, not proof.`, `Это ${x.a} ${n(x.a)} против ${x.b}, так что это намёк, а не доказательство.`)}`,
    viz: vizCmp([[T2('After those nights', 'После таких ночей'), x.with, x.with], [T2('Other nights', 'Другие ночи'), x.without, x.without]], COLORS[c]) });
  }
  if (few.length) out.push({ cross: true, title: T2('Late evenings and your mornings', 'Поздние вечера и утро'), text: T2('Dingus compares once there are 5 nights with and 5 without, each with a morning readiness score. So far:', 'Dingus сравнит, когда наберётся 5 ночей «с» и 5 «без», и у каждой будет готовность к дню. Пока:'), viz: `<ul class="hobf">${few.map(x => `<li><span>${T2(HBL[x.k][0], HBL[x.k][1])}</span><b class="num">${T2(`${x.a} with, ${x.b} without`, `${x.a} с, ${x.b} без`)}</b></li>`).join('')}</ul>` });
}

/* ---------- Settings ---------- */
const hobbySetHTML = () => `<div class="fld"><span class="lb">${T2('Music, hobbies and laptop', 'Музыка, увлечения и ноутбук')}</span><button class="btn" data-act="hob-open">${hbAny() || awOn() || swOn() ? T2('Change what’s on', 'Изменить') : T2('Choose what to show', 'Выбрать, что показывать')}</button><p class="note-s">${T2('Music history, chess, Dota, Codeforces, films, YouTube and laptop time in Review. All off until you switch them on.', 'История музыки, шахматы, Dota, Codeforces, фильмы, YouTube и время за ноутбуком в обзоре. Всё выключено, пока ты не включишь.').replace(/Codeforces|YouTube|Dota/g, x => `<span translate="no">${x}</span>`)}</p></div>`;
const HBEN = { lb: ['your ListenBrainz name', 'имя в <span translate="no">ListenBrainz</span>'], cc: ['your Chess.com name', 'имя на <span translate="no">Chess.com</span>'], od: ['your player number', 'номер игрока'], cf: ['your Codeforces name', 'имя на <span translate="no">Codeforces</span>'], lx: ['your Letterboxd name', 'имя на <span translate="no">Letterboxd</span>'] };
const hbLink = (u, t) => `<a href="${u}" target="_blank" rel="noopener noreferrer" translate="no">${t}</a>`, hbOl = L => `<ol class="ptsteps">${L.map(x => `<li>${x}</li>`).join('')}</ol>`;
function hbSay(k) { // how it's going
  const m = hbMeta(k), f = HBS.fail[k], u = hbUser(k), old = m.at ? T2(` Showing what was saved on ${clockAt(m.at)}.`, ` Показано сохранённое: ${clockAt(m.at)}.`) : '';
  if (HBS.busy === k) return T2('Checking…', 'Проверяю…'); if (!u) return '';
  if (k === 'lx' && !hbPhone()) return m.at ? T2(`Last updated from your phone: ${clockAt(m.at)}.`, `Обновлено с телефона: ${clockAt(m.at)}.`) : T2('Letterboxd refuses web pages, so your phone does the asking. Open Dingus on your phone once, and the films show here too.', '<span translate="no">Letterboxd</span> не отвечает веб-страницам, поэтому спрашивает телефон. Открой Dingus на телефоне, и фильмы появятся и здесь.');
  if (f && f.at > (m.at || 0)) return (({ who: T2('There’s nobody with that name there. Check the spelling.', 'Там нет такого имени. Проверь написание.'), slow: T2('It’s asking Dingus to slow down. Dingus will try again later.', 'Сервис просит спрашивать реже. Dingus попробует позже.'), wait: T2('It’s asking Dingus to slow down. Dingus will try again later.', 'Сервис просит спрашивать реже. Dingus попробует позже.'), no: T2('It refused. The profile may be private.', 'Отказано. Возможно, профиль закрыт.'),
    net: NATIVE ? T2('Couldn’t reach it. Dingus will try again.', 'Нет ответа. Dingus попробует ещё раз.') : T2('This browser couldn’t reach it. Dingus will try again, and so will your phone.', 'Браузер не смог подключиться. Dingus попробует ещё раз, и телефон тоже.') })[f.code] || T2('It sent something Dingus doesn’t understand.', 'Пришёл непонятный ответ.')) + old;
  if (!m.at) return T2('Not checked yet.', 'Ещё не проверялось.');
  const none = !hbItems(k).length ? ({ od: T2(' No matches in 3 months. In Dota 2, open Settings, Options, and switch on Expose Public Match Data.', ' Матчей за 3 месяца нет. В <span translate="no">Dota 2</span> открой настройки и включи <span translate="no">Expose Public Match Data</span>.') })[k] || T2(' Nothing in the last few months.', ' За последние месяцы ничего нет.') : '';
  return T2(`Last checked ${clockAt(m.at)}.`, `Проверено: ${clockAt(m.at)}.`) + none;
}
const hbTog = (id, on, b, s) => `<label class="tog"><input type="checkbox" id="${id}"${on ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>${b}</b><small>${s}</small></span></label>`;
const hbKept = k => hbMeta(k).at || hbMeta(k).to ? `<button class="lnk" data-act="hob-wipe" data-v="${k}">${T2('Delete what’s saved', 'Удалить сохранённое')}</button>` : '';
function hbRow(k, title, sub, more = '') {
  const on = hbOn(k), v = k in HBS.draft ? HBS.draft[k] : hbOf(k).u || '', say = on ? hbSay(k) : '', same = !!hbUser(k) && v === hbOf(k).u;
  return hbTog('hb-on-' + k, on, title, sub) + (on ? `<div class="ppb">${more}<label class="lb" for="hb-u-${k}">${T2(...HBEN[k]).replace(/^./, c => c.toUpperCase())}</label><div class="hobu"><input class="tin tsm" id="hb-u-${k}" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="120" value="${esc(v)}"><button class="btn${same ? '' : ' pri'}" data-act="${same ? 'hob-now' : 'hob-user'}" data-v="${k}"${HBS.busy ? ' disabled' : ''}>${same ? T2('Check now', 'Проверить') : T2('Save', 'Сохранить')}</button></div>${HBS.bad === k ? `<p class="lkerr" role="alert">${T2('That can’t be a name there. Type it as it appears in your profile, or paste the link to your profile.', 'Такого имени быть не может. Введи его как в профиле или вставь ссылку на профиль.')}</p>` : ''}${say ? `<p class="note-s" role="status">${say}</p>` : ''}${hbKept(k)}</div>`
    : hbMeta(k).at ? `<div class="ppb">${hbKept(k)}</div>` : '');
}
function hbFileRow(k, title, sub) {
  const on = hbOn(k), m = hbMeta(k);
  return hbTog('hb-on-' + k, on, title, sub) + (on || m.to ? `<div class="ppb">${on ? `<button class="btn" data-act="hob-imp" data-v="${k}">${lico('imp')}${m.to ? T2('Add a newer file', 'Добавить файл поновее') : T2('Get and add the file', 'Получить и добавить файл')}</button>` : ''}${m.to ? `<p class="note-s">${T2('Saved: ', 'Сохранено: ')}<span class="num">${hbDates(m.from, m.to)}</span></p>` : ''}${hbKept(k)}</div>` : '');
}
const hbDates = (a, b) => HB.okD(a) && HB.okD(b) ? V.ddmm(a) + '/' + a.slice(0, 4) + '–' + V.ddmm(b) + '/' + b.slice(0, 4) : '';
function hobHTML() {
  hobbyWake(); const h3 = t => `<h3 class="sh-3">${t}</h3>`;
  return `<div class="sh-h"><h2 id="shTitle">${T2('Music, hobbies and laptop', 'Музыка, увлечения и ноутбук')}</h2>${xBtn}</div><p class="sub">${T2('All off until you switch them on. Dingus only reads. It never posts or changes anything there.', 'Всё выключено, пока ты не включишь. Dingus только читает и никогда ничего там не публикует и не меняет.')}</p><div class="hobs">` +
    h3(T2('Music', 'Музыка')) + hbFileRow('sp', T2('Your Spotify history file', 'Файл с историей <span translate="no">Spotify</span>'), T2('Everything you’ve ever played, from Spotify’s own download. Private.', 'Всё, что ты когда-либо слушал(а), из архива самого сервиса. Приватно.')) +
    hbRow('lb', '<span translate="no">ListenBrainz</span>', T2('Keeps adding new songs, even with Dingus closed. Free, but public.', 'Добавляет новые песни, даже когда Dingus закрыт. Бесплатно, но публично.'), `<div class="ptrs"><b>${T2('Your listening becomes public', 'Твоя музыка станет публичной')}</b><p>${T2('Anyone who knows your ListenBrainz name can see every song and when you played it. It can’t be made private. If you don’t want that, use the Spotify file above.', 'Любой, кто знает твоё имя в <span translate="no">ListenBrainz</span>, увидит каждую песню и время. Закрыть это нельзя. Если не хочешь, используй файл <span translate="no">Spotify</span> выше.')}</p></div>` +
      hbOl([T2('Make an account at ', 'Создай аккаунт на ') + hbLink('https://listenbrainz.org/', 'listenbrainz.org') + '.', T2('Open ', 'Открой ') + hbLink('https://listenbrainz.org/settings/music-services/details/', 'Connect services') + T2(' and let it record from Spotify.', ' и разреши запись из <span translate="no">Spotify</span>.'), T2('Type your name there below.', 'Впиши своё имя оттуда ниже.')])) + swSetHTML() +
    h3(T2('Laptop', 'Ноутбук')) + awSetHTML() +
    h3(T2('Hobbies', 'Увлечения')) + hbRow('cc', '<span translate="no">Chess.com</span>', T2('Games, results and rating. It updates about twice a day.', 'Партии, результаты и рейтинг. Обновляется примерно дважды в день.')) +
    hbRow('od', '<span translate="no">Dota 2</span>', T2('Matches from OpenDota.', 'Матчи с <span translate="no">OpenDota</span>.'), `<p class="note-s">${T2('Find yourself on ', 'Найди себя на ')}${hbLink('https://www.opendota.com/', 'opendota.com')}${T2(' and paste the address of your page.', ' и вставь адрес своей страницы.')}</p>`) +
    hbRow('cf', '<span translate="no">Codeforces</span>', T2('Problems solved and your rating.', 'Решённые задачи и рейтинг.')) + hbRow('lx', '<span translate="no">Letterboxd</span>', T2('Films from your diary. Your profile has to be public.', 'Фильмы из дневника. Профиль должен быть открытым.')) +
    hbFileRow('yt', T2('Your YouTube history file', 'Файл с историей <span translate="no">YouTube</span>'), T2('Spots long runs of videos late at night. Titles aren’t kept.', 'Замечает долгие просмотры поздно вечером. Названия не сохраняются.')) +
    h3(T2('Compare', 'Сравнение')) + hbTog('hb-late', hbCfg().late === true, T2('Late evenings and your mornings', 'Поздние вечера и утро'), T2('In Review, Patterns: your morning readiness after late music, games, films, videos or laptop time.', 'В обзоре, «Закономерности»: готовность к дню после поздней музыки, игр, фильмов, видео или ноутбука.')) +
    (HBNET.some(hbOn) ? `<div class="fld"><label for="hb-contact">${T2('How these services can reach you', 'Как сервисы могут с тобой связаться')} <span class="muted">${T2('optional', 'необязательно')}</span></label><input class="tin tsm" id="hb-contact" autocomplete="off" maxlength="100" placeholder="${T2('An email or web address', 'Почта или адрес сайта')}" value="${esc(hbCfg().contact || '')}"><p class="note-s">${T2('Some of them ask apps to say who to write to if something goes wrong. It’s sent to all the services above that you switch on, and only by the phone app, because browsers don’t allow it. Leave it empty and they just see “Dingus”.', 'Некоторые просят приложения указать, кому писать, если что-то пойдёт не так. Это увидят все включённые выше сервисы, и отправляет это только телефон: браузеры не разрешают. Если оставить пустым, они увидят просто «Dingus».')}</p></div>` : '') + '</div>';
}
async function hbWipe(k) {
  if (!store.db || !HBS.ref) return; let r; try { r = await bkCol('hobby/months'); } catch (_) { r = { part: true }; }
  if (r.part) return toast(T2('You need to be online for that', 'Для этого нужен интернет'));
  const was = r.docs.filter(([, x]) => x && x[k]).map(([ym, x]) => [ym, x[k]]), meta = hbMeta(k), life = S.hob.life, again = () => { for (const [ym, t] of was) hbPut(ym, k, t); hbNote(k, meta); if (k === 'sp') hbLifeSet(life); if (wasOn) hbSet(k, { on: true }); render(); if (S.sheet === 'hob') renderSheet(); };
  for (const [ym] of was) hbPut(ym, k, null); hbNote(k, null); if (k === 'sp') hbLifeSet(null); delete HBS.fail[k]; if (k === 'lb') HBS.now = null; const wasOn = HBNET.includes(k) && hbOn(k); if (wasOn) hbSet(k, { on: false }); // or it would come straight back
  render(); if (S.sheet === 'hob') renderSheet(); toast(HBNET.includes(k) ? T2('Deleted and switched off', 'Удалено и выключено') : T2('Deleted', 'Удалено'), again);
}
function hbLifeSet(L) { S.hob.life = L; mergeTo(HBS.ref, 'hob', { life: L ? JSON.stringify(L) : null }); }

/* ---------- history files: choose, check, add ---------- */
function hbImpOpen(k) { S.hbi = { k, step: 'pick', pods: false }; openSheet('hobimp'); }
async function hbFiles(list) { // the .json files, straight or from inside the .zip as it was downloaded
  const Z = S.hbi, F = [...(list || [])]; if (!Z || Z.step !== 'pick' || !F.length) return; Z.step = 'read'; Z.err = null; renderSheet();
  const want = Z.k === 'sp' ? /Streaming_?History_?(Audio|Video|music|podcast)?.*\.json$/i : /(youtube|watch-history).*\.json$/i, got = []; let html = false, read = 0;
  const parse = t => { try { return JSON.parse(t.replace(/^\uFEFF/, '')); } catch (_) { throw hbErr(/^\s*</.test(t) ? 'html' : 'kind'); } };
  try {
    for (const f of F) {
      if (f.size > 3e8) throw hbErr('big');
      const head = new Uint8Array(await f.slice(0, 4).arrayBuffer());
      if (head[0] === 0x50 && head[1] === 0x4B) {
        const b = new Uint8Array(await f.arrayBuffer()), names = []; await zipRead(b, n => { names.push(n); return false; });
        html = html || names.some(n => /watch-history\.html$|youtube.*\.html$/i.test(n));
        for (const n of names.filter(n => want.test(n))) { const t = (await zipRead(b, x => x === n))[n]; if ((read += t.length) > 4e8) throw hbErr('big'); try { got.push(parse(t)); } catch (e) { if (Z.k === 'sp') throw e; } await sleep(0); if (S.hbi !== Z) return; }
      } else { if (f.size > 1e8) throw hbErr('big'); got.push(parse(await f.text())); await sleep(0); if (S.hbi !== Z) return; }
    }
    if (!got.length) throw hbErr(html ? 'html' : 'kind');
    if (Z.k === 'sp') Z.r = HB.sp(got, Date.now());
    else { let best = null, err = null; for (const j of got) try { const r = HB.yt(j, Date.now()); if (!best || r.at.length > best.at.length) best = r; } catch (e) { err = e; } if (!best) throw html ? hbErr('html') : err; Z.r = best; } // the download also holds other lists
    Z.step = 'check';
  } catch (e) { if (S.hbi !== Z) return; Z.step = 'pick'; Z.err = e.hb || e.st || 'file'; if (!e.hb && !e.st) console.warn('Dingus history file', e); }
  renderSheet();
}
const hbPicked = Z => Z.k === 'yt' ? Z.r.at : Z.pods ? Z.r.plays.concat(Z.r.pods) : Z.r.plays;
async function hbAdd() {
  const Z = S.hbi; if (!Z || Z.step !== 'check' || Z.busy || !HBS.ref) return; const k = Z.k, L = hbPicked(Z); if (!L.length) return; Z.busy = true; renderSheet();
  let r; try { r = await bkCol('hobby/months'); } catch (_) { r = { part: true }; }
  if (r.part) { Z.busy = false; Z.err = 'off'; if (S.hbi === Z) renderSheet(); return; } // without the whole saved history, adding could lose some of it
  const cur = Object.fromEntries(r.docs), M = HB.byMonth(k, L), was = [], meta = hbMeta(k), life = S.hob.life, T0 = x => k === 'yt' ? x : x.t; let n = 0, all = [];
  for (const ym of Object.keys(M).sort()) { const old = (cur[ym] || {})[k] || '', txt = HB.join(k, old, M[ym]); if (txt === old) continue; n += HB.unpack(k, txt).length - HB.unpack(k, old).length; was.push([ym, old || null]); hbPut(ym, k, txt); cur[ym] = Object.assign({}, cur[ym], { [k]: txt }); await sleep(0); }
  const T = L.map(T0), a = hbDay(T.reduce((x, y) => Math.min(x, y))), b = hbDay(T.reduce((x, y) => Math.max(x, y)));
  hbNote(k, { from: meta.from && meta.from < a ? meta.from : a, to: meta.to && meta.to > b ? meta.to : b });
  if (k === 'sp') { for (const ym of Object.keys(cur).sort()) all = all.concat(HB.unpack('sp', cur[ym].sp)); const y = {}; for (const x of all) { const Y = hbDay(x.t).slice(0, 4); y[Y] = (y[Y] || 0) + x.d; } hbLifeSet({ n: all.length, sec: all.reduce((s, x) => s + x.d, 0), from: hbDay(all[0].t), to: hbDay(all[all.length - 1].t), y: Object.keys(y).sort().map(Y => [Y, y[Y]]), top: HB.top(all, 5) }); }
  if (S.hbi === Z) { S.hbi = null; openSheet('hob'); }
  toast(n ? T2(n.toLocaleString('en-GB') + ' added', 'Добавлено: ' + n.toLocaleString('ru-RU')) : T2('Nothing new in that file', 'Ничего нового в файле нет'), n ? () => { for (const [ym, t] of was) hbPut(ym, k, t); hbNote(k, meta.to ? meta : null); if (k === 'sp') hbLifeSet(life); render(); if (S.sheet === 'hob') renderSheet(); } : null);
}
const hbImpErr = (c, k) => ({
  short: T2('That’s Spotify’s short download, with one year in it. Ask for the one called Extended streaming history.', 'Это короткий архив за один год. Нужен тот, который называется <span translate="no">Extended streaming history</span>.'), html: T2('That’s the web page version. In Takeout, change History from HTML to JSON and export again.', 'Это версия в виде веб-страницы. В <span translate="no">Takeout</span> поменяй формат истории с <span translate="no">HTML</span> на <span translate="no">JSON</span> и выгрузи ещё раз.'),
  kind: k === 'sp' ? T2('There’s no Spotify listening history in that file.', 'В этом файле нет истории прослушиваний.') : T2('There’s no YouTube watch history in that file.', 'В этом файле нет истории просмотров.'), big: T2('That file is too big. Choose just the history files inside it.', 'Файл слишком большой. Выбери внутри него только файлы истории.'), off: T2('You need to be online to add it. Nothing was added.', 'Чтобы добавить, нужен интернет. Ничего не добавлено.') })[c] || T2('Dingus couldn’t open that file. Download it again and try once more.', 'Не удалось открыть файл. Скачай его ещё раз и попробуй снова.');
function hobImpHTML() {
  const Z = S.hbi; if (!Z) return ''; const sp = Z.k === 'sp', head = `<div class="sh-h"><h2 id="shTitle">${sp ? T2('Spotify history', 'История <span translate="no">Spotify</span>') : T2('YouTube history', 'История <span translate="no">YouTube</span>')}</h2>${xBtn}</div>`, err = Z.err ? `<p class="lkerr" role="alert">${hbImpErr(Z.err, Z.k)}</p>` : '', nm = n => n.toLocaleString(RUON ? 'ru-RU' : 'en-GB');
  if (Z.step === 'read') return head + `<p class="muted ldrow">${LOADER}${T2('Reading the file…', 'Читаю файл…')}</p>`;
  if (Z.step === 'pick') return head + (sp ? hbOl([T2('Open ', 'Открой ') + hbLink('https://www.spotify.com/account/privacy/', 'spotify.com/account/privacy') + T2(' and find <b>Download your data</b>.', ' и найди раздел <b translate="no">Download your data</b>.'), T2('Tick only <b>Extended streaming history</b> and ask for it.', 'Отметь только <b translate="no">Extended streaming history</b> и отправь запрос.'), T2('Press the button in the email they send to confirm.', 'Подтверди запрос кнопкой в письме.'), T2('When the download comes, which can take up to 30 days, choose the .zip here just as it is.', 'Когда придёт архив (это может занять до 30 дней), выбери <span translate="no">.zip</span> здесь, не распаковывая.')])
    : hbOl([T2('Open ', 'Открой ') + hbLink('https://takeout.google.com/', 'takeout.google.com') + T2(', press <b>Deselect all</b> and tick only <b>YouTube and YouTube Music</b>.', ', сними все отметки и отметь только <b translate="no">YouTube</b>.'), T2('Under it, press <b>All YouTube data included</b> and leave only <b>history</b>.', 'Под ним открой список данных и оставь только <b>историю</b>.'), T2('Press <b>Multiple formats</b> and change History to <b>JSON</b>.', 'Открой выбор форматов и поменяй формат истории на <b translate="no">JSON</b>.'), T2('Create the export, download the .zip and choose it here.', 'Создай экспорт, скачай <span translate="no">.zip</span> и выбери его здесь.')])) + err +
    `<label class="hobdrop" for="hb-file" id="hb-drop">${lico('imp')}<b>${T2('Choose the file', 'Выбрать файл')}</b><small>${isTouch ? T2('The .zip, or the .json files inside it', '<span translate="no">.zip</span> или файлы <span translate="no">.json</span> из него') : T2('or drop it here. The .zip, or the .json files inside it', 'или перетащи сюда. <span translate="no">.zip</span> или файлы <span translate="no">.json</span> из него')}</small><input type="file" id="hb-file" multiple hidden></label>` +
    `<p class="note-s">${sp ? T2('It’s read on this device. Dingus keeps the song, the artist, when it started and how long it played. Your location, devices and internet address in that file are ignored.', 'Файл читается на этом устройстве. Dingus сохраняет песню, исполнителя, время начала и длительность. Места, устройства и адреса из файла пропускаются.') : T2('It’s read on this device. Dingus keeps only the times you opened videos: no titles, channels or links. The file doesn’t say how long you watched, so Dingus can’t either.', 'Файл читается на этом устройстве. Dingus сохраняет только время открытия видео: без названий, каналов и ссылок. В файле нет времени просмотра, поэтому и Dingus его не знает.')}</p><div class="sh-f"><button class="btn" data-act="hob-open">${T2('Back', 'Назад')}</button></div>`;
  const R = Z.r, L = hbPicked(Z), t = L.map(x => sp ? x.t : x), days = L.length ? hbDates(hbDay(t.reduce((a, b) => Math.min(a, b))), hbDay(t.reduce((a, b) => Math.max(a, b)))) : '';
  const left = (sp ? [R.short && T2(`${nm(R.short)} skipped within 30 seconds`, `пропущены за 30 секунд: ${nm(R.short)}`), R.twice && T2(`${nm(R.twice)} repeated`, `повторы: ${nm(R.twice)}`)] : [R.ads && T2(`${nm(R.ads)} ${R.ads === 1 ? 'advert' : 'adverts'}`, `реклама: ${nm(R.ads)}`), R.music && T2(`${nm(R.music)} from YouTube Music`, `<span translate="no">YouTube Music</span>: ${nm(R.music)}`), R.twice && T2(`${nm(R.twice)} repeated`, `повторы: ${nm(R.twice)}`)]).concat(R.bad && T2(`${nm(R.bad)} that weren’t ${sp ? 'songs' : 'videos'}`, `не ${sp ? 'песни' : 'видео'}: ${nm(R.bad)}`)).filter(Boolean);
  return head + `<p class="rxsum"><b class="num">${nm(L.length)} ${hbN(L.length, sp ? 'song' : 'video')}${sp ? T2(' played', '') : T2(' opened', '')}</b><span class="num">${days}</span></p>` + (sp && L.length ? `<p class="sub">${T2('About ', 'Примерно ')}<b class="num">${nm(Math.round(L.reduce((a, x) => a + x.d, 0) / 3600))} ${T2('hours', 'ч')}</b>. ${T2('Most played: ', 'Чаще всего: ')}<span translate="no">${HB.top(L, 3).map(x => esc(x[0])).join(', ')}</span></p>` : '') +
    (sp && R.pods.length ? hbTog('hb-pods', Z.pods, T2('Count podcasts too', 'Считать и подкасты'), T2(`Episodes and audiobook chapters in the file: ${nm(R.pods.length)}`, `Выпусков и глав аудиокниг в файле: ${nm(R.pods.length)}`)) : '') + (left.length ? `<p class="note-s">${T2('Left out: ', 'Пропущено: ')}${left.join(', ')}.</p>` : '') + err +
    `<div class="sh-f"><button class="btn" data-act="hob-imp" data-v="${Z.k}">${T2('Another file', 'Другой файл')}</button><span class="sp"></span><button class="btn pri" data-act="hob-add"${Z.busy || !L.length ? ' disabled' : ''}>${Z.busy ? T2('Adding…', 'Добавляю…') : T2('Add', 'Добавить')}</button></div>`;
}
for (const ev of ['dragover', 'dragleave', 'drop']) document.addEventListener(ev, e => {
  if (S.sheet !== 'hobimp' || !e.dataTransfer || ![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); const z = $('#hb-drop'); if (z) z.classList.toggle('over', ev === 'dragover'); if (ev === 'drop') hbFiles(e.dataTransfer.files);
});

/* ---------- clicks and typing ---------- */
const hobbySheet = k => k === 'hob' ? hobHTML() : k === 'hobimp' ? hobImpHTML() : k === 'music' ? mscHTML() : undefined;
function hobbyAct(act, b) {
  const v = b && b.dataset ? b.dataset.v : undefined;
  switch (act) {
    case 'hob-open': HBS.draft = {}; HBS.bad = ''; S.hbi = null; openSheet('hob'); awLook(); break;
    case 'hob-user': { const el = $('#hb-u-' + v), u = HB.user(v, el ? el.value : ''), old = hbUser(v); HBS.bad = u ? '' : v; if (!u) { renderSheet(); break; } delete HBS.draft[v]; delete HBS.fail[v];
      const go = () => { hbSet(v, { u }); renderSheet(); hobbySync(v); }; if (old && old !== u && hbMeta(v).at) hbSwap(v).then(ok => ok ? go() : toast(T2('You need to be online for that', 'Для этого нужен интернет'))); else go(); break; }
    case 'hob-now': delete HBS.fail[v]; if (!hbReady() || navigator.onLine === false) toast(T2('You need to be online for that', 'Для этого нужен интернет')); else if (v === 'lx' && !hbPhone()) toast(T2('Your phone does this one', 'Это делает телефон')); else hobbySync(v); break;
    case 'hob-imp': hbImpOpen(v); break;
    case 'hob-add': hbAdd(); break;
    case 'hob-wipe': hbWipe(v); break;
    default: return awAct(act, v) || swAct(act, v) || mscAct(act, v);
  }
  return true;
}
async function hbSwap(k) { // another account: what the old one brought in goes
  let r; try { r = await bkCol('hobby/months'); } catch (_) { return false; } if (r.part) return false; for (const [ym, x] of r.docs) if (x && x[k]) hbPut(ym, k, null); hbNote(k, null); return true;
}
function hobbyInput(t) {
  const id = t.id || ''; if (!id.startsWith('hb-')) return false;
  if (id.startsWith('hb-u-')) { const k = id.slice(5); HBS.draft[k] = t.value; const b = t.parentNode.querySelector('button'); if (b && b.dataset.act === 'hob-now' && t.value !== hbOf(k).u) { b.dataset.act = 'hob-user'; b.textContent = T2('Save', 'Сохранить'); b.classList.add('pri'); } }
  return true;
}
function hobbyChange(t) {
  const id = t.id || ''; if (awChange(t) || swChange(t)) return true; if (!id.startsWith('hb-')) return false;
  if (id.startsWith('hb-on-')) { const k = id.slice(6); hbSet(k, { on: t.checked }); HBS.C = {}; hobbyWake(); renderSheet(); if (t.checked) hobbySync(); }
  else if (id === 'hb-late') { S.settings.hob = Object.assign({}, hbCfg(), { late: t.checked }); saveSettings(); }
  else if (id === 'hb-contact') { S.settings.hob = Object.assign({}, hbCfg(), { contact: t.value.trim().slice(0, 100) }); saveSettings(); }
  else if (id === 'hb-file') { const f = [...(t.files || [])]; t.value = ''; hbFiles(f); }
  else if (id === 'hb-pods' && S.hbi) { S.hbi.pods = t.checked; renderSheet(); }
  if (S.view === 'life') scheduleRender(); return true;
}
NAVS.push(['hob', 'Music, hobbies and laptop', 'music spotify listenbrainz chess dota codeforces letterboxd films youtube laptop activitywatch музыка шахматы фильмы ноутбук', 'review']);
