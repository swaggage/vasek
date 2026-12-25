/* =====================================================================================================
   OTHER CALENDARS: Google Calendar and the uni timetable, shown read-only next to your tasks.
   Both give a private "iCal" (.ics) link. Browsers aren't allowed to read those links from another site, so the
   Dingus phone app downloads them (on start, when you come back to it, and every 3 hours), turns repeats into
   dates for the next 6 months and saves a copy, so the laptop shows the same events.
   Data: data/users/<uid>/ext { cals:{id:{n,u,c,on,at,err,tr,fn,cnt}} }: at = last time it worked, err/tr/fn = what went wrong, when, and how many times in a row.
   The events of each calendar are a document of their own, ext/ev/<id> { at, ev:"[[startMs,endMs,title,place,allDay], …]" }, because one
   document can't hold more than 1 MB. Until 24/12/2026 they were inside ext as ev:{id:"…"}: still read, and cleared at the next update.
   ===================================================================================================== */
const CALCOL = ['sky', 'peach', 'sage', 'rose', 'butter', 'mint', 'lav', 'peri'];
const calList = () => kept(S.ext && S.ext.cals).map(([id, c]) => Object.assign({ id }, c)).sort((a, b) => (a.at0 || 0) - (b.at0 || 0));
let EXI = null;
function extReset() { EXI = null; }
function extIndex() { // events by day, worked out again when the saved copy changes
  if (EXI) return EXI;
  EXI = {};
  const ev = (S.ext && S.ext.ev) || {};
  for (const c of calList()) {
    if (c.on === false) continue;
    let L = (S.extEv || {})[c.id] ?? ev[c.id]; if (typeof L === 'string') { try { L = JSON.parse(L); } catch (_) { L = []; } }
    for (const [s, e0, t, l, all] of (Array.isArray(L) ? L : []).filter(x => Array.isArray(x) && x[0] > 0 && x[1] > 0)) {
      let d = V.ymd(new Date(s)), k = 0; // a day is 23 or 25 hours long when the clocks change, so whole days are counted as days and times are read off the clock
      const e = all ? atMin(V.addDays(d, Math.max(1, Math.round((e0 - s) / 864e5))), 0) : Math.max(e0, s + 15 * 60000), wall = ms => { const x = new Date(ms); return x.getHours() * 60 + x.getMinutes(); };
      while (k++ < 40) {
        const ds = atMin(d, 0), de = atMin(V.addDays(d, 1), 0); if (ds >= e) break;
        const sm = s <= ds ? 0 : wall(s), em = e >= de ? 1440 : Math.max(wall(e), Math.min(1440, sm + 15));
        (EXI[d] || (EXI[d] = [])).push({ id: 'x' + c.id + s + k, cal: c.id, c: COLORS[c.c] ? c.c : 'sky', cn: c.n, t: String(t || 'Busy'), l: l || '', all: !!all || (sm === 0 && em === 1440 && e - s >= 864e5), s: sm, e: em, sm, d, at: s, end: e });
        d = V.addDays(d, 1); if (de >= e) break;
      }
    }
  }
  for (const d in EXI) EXI[d].sort((a, b) => (b.all - a.all) || a.s - b.s);
  return EXI;
}
const extOn = d => { const X = extIndex()[d] || [], own = ownEvs(d); return own.length ? X.concat(own).sort((a, b) => (b.all - a.all) || a.s - b.s) : X; }; // your own events (Add, then Event) come with them
const extAll = () => Object.values(extIndex()).flat().concat([...S.evs.values()].filter(t => t.date && !t.repeat).flatMap(t => ownEvs(t.date, t)));
function extTimed(d) { // as timeline blocks
  return extOn(d).filter(e => !e.all).map(e => ({ o: { ext: e, start: V.fromMin(e.s), dur: e.e - e.s, done: false, t: { id: e.id, title: e.t, color: e.c } }, s: e.s, e: Math.max(e.e, e.s + 15) }));
}
function extBlk(x, d) {
  const e = x.o.ext, ht = Math.max(MINH, (x.e - x.s) * TL.ppm), sz = ht < 31 ? ' xs' : ht < 52 ? ' sm' : '';
  return `<div class="blk ext${e.own ? ' own' : ''}${x.ncol > 1 ? ' cols' : ''}${x.ncol > 2 ? ' c3' : ''}${sz}" style="top:${Y(x.s)}px;height:${ht}px;--c:${x.col};--n:${x.ncol};${tone(COLORS[e.c])}" data-act="ext-open" data-v="${esc(e.id)}" data-date="${d}" role="button" tabindex="0">` +
    `<div class="bt"><span class="ti">${esc(e.t)}</span><span class="tm">${V.fromMin(e.s)}–${V.fromMin(Math.min(1439, e.e))}${e.l ? ' · ' + esc(e.l) : ''}</span></div></div>`;
}
const extRow = e => `<button class="row xrow" data-act="ext-open" data-v="${esc(e.id)}" data-date="${e.d}" style="${tone(COLORS[e.c])}"><span class="xr-t num">${e.all ? 'All day' : V.fromMin(e.s)}</span><span class="rt"><span class="ti">${esc(e.t)}</span>${e.l ? `<span class="meta"><span>${esc(e.l)}</span></span>` : ''}</span></button>`;
function extFind(id) { if (/^e~/.test(id || '')) { const t = S.evs.get(id.slice(2)); return t ? ownEvs(t.date, t)[0] || null : null; } for (const L of Object.values(extIndex())) { const e = L.find(x => x.id === id); if (e) return e; } return null; }
function extInfoHTML() {
  const e = extFind(S.pxe); if (!e) return `<div class="sh-h"><h2 id="shTitle">Event</h2>${xBtn}</div><p class="muted">This event is no longer in the calendar.</p>`;
  const sd = V.ymd(new Date(e.at)), ed = V.ymd(new Date(e.end - 1));
  return `<div class="sh-h"><h2 id="shTitle">${esc(e.t)}</h2>${xBtn}</div>` +
    `<p class="sub">${esc(V.fmtDay(sd))}${e.all ? (ed !== sd ? ' to ' + esc(V.fmtDay(ed)) : ', all day') : ', ' + hhmm(e.at) + '–' + hhmm(e.end)}${e.l ? '<br>' + esc(e.l) : ''}</p>` +
    `<p class="note-s">From your calendar “${esc(e.cn)}”. Change it there; Dingus shows a copy.</p>` +
    `<div class="sh-f"><button class="btn" data-act="ext-task">Add a task for it</button><button class="btn" data-act="ext-cd">Count down to it</button><span class="sp"></span><button class="btn pri" data-act="close">Close</button></div>`;
}

/* ---------- reading .ics files ---------- */
const WINTZ = { 'GMT Standard Time': 'Europe/London', 'Greenwich Standard Time': 'Europe/London', 'W. Europe Standard Time': 'Europe/Berlin', 'Romance Standard Time': 'Europe/Paris', 'Central Europe Standard Time': 'Europe/Budapest', 'Russian Standard Time': 'Europe/Moscow', 'Eastern Standard Time': 'America/New_York', 'Pacific Standard Time': 'America/Los_Angeles', 'UTC': 'UTC', 'Coordinated Universal Time': 'UTC' };
function tzOffset(ms, tz) { // minutes ahead of UTC in that zone at that moment
  const p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ms)).forEach(x => { p[x.type] = +x.value; });
  return (Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second) - ms) / 60000;
}
function icsDate(v, P) {
  const m = String(v).trim().match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?/); if (!m) return null;
  const [y, mo, d] = [+m[1], +m[2] - 1, +m[3]];
  if (!m[4] || (P && P.VALUE === 'DATE')) return { ms: new Date(y, mo, d).getTime(), all: true, w: [y, mo, d, 0, 0] };
  const h = +m[4], mi = +m[5], sc = +(m[6] || 0);
  if (m[7]) return { ms: Date.UTC(y, mo, d, h, mi, sc), all: false, w: null };
  let tz = P && P.TZID ? String(P.TZID).replace(/^\/+/, '') : null; tz = tz && (WINTZ[tz] || tz);
  if (tz && tz.toLowerCase() !== TZ.toLowerCase()) { // the zone this device is in needs no sums
    try { const g = Date.UTC(y, mo, d, h, mi, sc); let ms = g - tzOffset(g, tz) * 60000; ms = g - tzOffset(ms, tz) * 60000; return { ms, all: false, w: null, tz }; } catch (_) {}
  }
  return { ms: new Date(y, mo, d, h, mi, sc).getTime(), all: false, w: [y, mo, d, h, mi] };
}
const icsText = v => String(v).replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();
function icsDur(v) { const m = String(v).match(/^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?/); if (!m) return 0; return ((+m[2] || 0) * 7 * 1440 + (+m[3] || 0) * 1440 + (+m[4] || 0) * 60 + (+m[5] || 0) + (+m[6] || 0) / 60) * 60000; }
function icsParse(txt) {
  const lines = String(txt).replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/), out = [];
  let cur = null, depth = 0;
  for (const ln of lines) {
    if (/^BEGIN:VEVENT/i.test(ln)) { cur = { ex: [] }; depth = 0; continue; }
    if (/^END:VEVENT/i.test(ln)) { if (cur && cur.s) out.push(cur); cur = null; continue; }
    if (!cur) continue;
    if (/^BEGIN:/i.test(ln)) { depth++; continue; } if (/^END:/i.test(ln)) { depth--; continue; } if (depth > 0) continue; // skip alarms inside events
    const i = (ln.match(/^(?:[^:"]|"[^"]*")*(?=:)/) || [''])[0].length; if (!i) continue; // the first colon that isn't inside quotes
    const head = ln.slice(0, i), val = ln.slice(i + 1), parts = head.split(';'), name = parts[0].toUpperCase(), P = {};
    for (const p of parts.slice(1)) { const j = p.indexOf('='); if (j > 0) P[p.slice(0, j).toUpperCase()] = p.slice(j + 1).replace(/^"|"$/g, ''); }
    if (name === 'DTSTART') cur.s = icsDate(val, P);
    else if (name === 'DTEND') cur.e = icsDate(val, P);
    else if (name === 'DURATION') cur.dur = icsDur(val);
    else if (name === 'SUMMARY') cur.t = icsText(val);
    else if (name === 'LOCATION') cur.l = icsText(val);
    else if (name === 'RRULE') cur.rr = val;
    else if (name === 'EXDATE') for (const x of val.split(',')) { const z = icsDate(x, P); if (z) cur.ex.push(z.ms); }
    else if (name === 'RECURRENCE-ID') { const z = icsDate(val, P); if (z) cur.rid = z.ms; }
    else if (name === 'UID') cur.uid = val;
    else if (name === 'STATUS') cur.st = val.toUpperCase();
  }
  return out;
}
const ICSDOW = { MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6, SU: 7 };
function icsStarts(ev, from, to) { // every start time of one event between two moments
  const s0 = ev.s.ms, R = {}; String(ev.rr || '').split(';').forEach(p => { const [k, v] = p.split('='); if (k) R[k.toUpperCase()] = v || ''; });
  if (!ev.rr) return s0 < to ? [s0] : [];
  const iv = Math.max(1, +R.INTERVAL || 1), cnt = +R.COUNT || 0, U = R.UNTIL && icsDate(R.UNTIL, {}), until = !U ? Infinity : U.all ? new Date(U.w[0], U.w[1], U.w[2] + 1).getTime() - 1 : U.ms, // "until the 5th" includes the 5th
    freq = R.FREQ, tz = ev.s.tz;
  // the start's date and time where the event lives: on this phone (most), in UTC, or in another time zone
  const local = !!ev.s.w, off0 = tz ? tzOffset(s0, tz) : 0, b = local ? new Date(s0) : new Date(s0 + off0 * 60000);
  const y0 = local ? b.getFullYear() : b.getUTCFullYear(), m0 = local ? b.getMonth() : b.getUTCMonth(), d0 = local ? b.getDate() : b.getUTCDate();
  const H = local ? b.getHours() : 0, Mi = local ? b.getMinutes() : 0, Sc = local ? b.getSeconds() : 0;
  const at = (y, m, d) => {
    if (local) return new Date(y, m, d, H, Mi, Sc).getTime();
    const g = s0 + off0 * 60000 + Math.round((Date.UTC(y, m, d) - Date.UTC(y0, m0, d0)) / 864e5) * 864e5; // same wall-clock time, n days later
    if (!tz) return g;
    try { const ms = g - tzOffset(g, tz) * 60000; return g - tzOffset(ms, tz) * 60000; } catch (_) { return g; }
  };
  const wday = (y, m, d) => ((new Date(Date.UTC(y, m, d)).getUTCDay() + 6) % 7) + 1; // 1 = Monday
  const byday = R.BYDAY ? R.BYDAY.split(',').map(x => { const m = x.match(/^([+-]?\d+)?([A-Z]{2})$/); return m ? { n: +m[1] || 0, d: ICSDOW[m[2]] } : null; }).filter(Boolean) : [];
  const bymd = R.BYMONTHDAY ? R.BYMONTHDAY.split(',').map(Number) : [];
  const ex = new Set(ev.ex.map(x => Math.round(x / 60000))), out = []; let n = 0, guard = 0;
  const push = ms => { if (ms < s0) return true; if (ms > until || (cnt && n >= cnt)) return false; n++; if (ms >= from - 864e5 * 2 && ms < to && !ex.has(Math.round(ms / 60000))) out.push(ms); return ms < to; };
  if (freq === 'DAILY') { for (let k = 0; guard++ < 4000; k += iv) if (!push(at(y0, m0, d0 + k))) break; }
  else if (freq === 'WEEKLY') {
    const days = byday.length ? byday.map(x => x.d).sort((a, c) => a - c) : [wday(y0, m0, d0)], mon = d0 - wday(y0, m0, d0) + 1;
    outer: for (let w = 0; guard++ < 2000; w += iv) for (const wd of days) if (!push(at(y0, m0, mon + w * 7 + wd - 1))) break outer;
  } else if (freq === 'MONTHLY') {
    outer2: for (let k = 0; guard++ < 600; k += iv) {
      const y = y0 + Math.floor((m0 + k) / 12), m = (m0 + k) % 12, dim = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), L = [];
      if (bymd.length) for (const md of bymd) { const dd = md < 0 ? dim + md + 1 : md; if (dd >= 1 && dd <= dim) L.push(dd); }
      else if (byday.length) for (const x of byday) { const all = []; for (let dd = 1; dd <= dim; dd++) if (wday(y, m, dd) === x.d) all.push(dd); const pick = x.n > 0 ? [all[x.n - 1]] : x.n < 0 ? [all[all.length + x.n]] : all; for (const dd of pick) if (dd) L.push(dd); }
      else if (d0 <= dim) L.push(d0);
      for (const dd of L.sort((a, c) => a - c)) if (!push(at(y, m, dd))) break outer2;
    }
  } else if (freq === 'YEARLY') { for (let k = 0; guard++ < 60; k += iv) if (!push(at(y0 + k, m0, d0))) break; }
  else if (s0 < to) out.push(s0);
  return out;
}
function icsEvents(txt, from, to) {
  const cut = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s, E = icsParse(txt), over = {}, out = [];
  for (const e of E) if (e.rid != null && e.uid) (over[e.uid] || (over[e.uid] = {}))[Math.round(e.rid / 60000)] = e;
  for (const e of E) {
    if (e.rid != null) continue;
    const len = e.e ? e.e.ms - e.s.ms : e.dur || (e.s.all ? 864e5 : 0), O = (e.uid && over[e.uid]) || {};
    for (const s of icsStarts(e, from, to)) {
      const o = O[Math.round(s / 60000)];
      if (o) { if (o.st === 'CANCELLED') continue; const ol = o.e ? o.e.ms - o.s.ms : o.dur || len; if (o.s.ms < to && o.s.ms + ol > from) out.push([o.s.ms, o.s.ms + ol, cut(o.t || e.t || 'Busy', 160), cut(o.l || e.l || '', 120), o.s.all ? 1 : 0]); continue; }
      if (e.st === 'CANCELLED') continue;
      if (s + len > from) out.push([s, s + len, cut(e.t || 'Busy', 160), cut(e.l || '', 120), e.s.all ? 1 : 0]);
    }
  }
  return out.sort((a, b) => a[0] - b[0]).slice(0, 2500);
}

/* ---------- fetching (phone app only) ---------- */
let CALBUSY = false, CALT = 0;
const calWait = c => Math.min(180, 5 * 2 ** Math.min(6, (c.fn || 1) - 1)) * 60000; // after a failure: 5 minutes, then 10, 20, … up to 3 hours
const calDue = c => c.err ? Date.now() - (c.tr || 0) >= calWait(c) : !c.at || Date.now() - c.at > 3 * 3600e3;
async function calRefresh(force, only) {
  if (!NATIVE || !PX.ext || CALBUSY) return;
  const L = calList().filter(c => c.u && (!only || c.id === only) && (force || calDue(c)));
  if (!L.length) return;
  CALBUSY = true;
  for (const c of L) {
    try {
      const r = await nat('fetchText', { url: c.u.replace(/^webcal:/i, 'https:') });
      if (!r || !r.text || !/BEGIN:VCALENDAR/i.test(r.text)) throw new Error(r && r.status ? 'The link answered ' + r.status : 'That link isn’t a calendar file');
      const from = Date.now() - 21 * 864e5, to = Date.now() + 200 * 864e5, ev = icsEvents(r.text, from, to);
      if (!((S.ext || {}).cals || {})[c.id]) continue; // removed while it was downloading
      const at = Date.now(), json = JSON.stringify(ev), part = { cals: { [c.id]: { at, err: null, tr: null, fn: null, cnt: ev.length } }, ...(((S.ext || {}).ev || {})[c.id] != null ? { ev: { [c.id]: null } } : {}) };
      S.extEv = Object.assign({}, S.extEv, { [c.id]: json }); S.ext = deep(S.ext || {}, part); EXI = null;
      queue('ext', () => store.db.batch([[PX.ev.path + '/' + c.id, 'set', { at, ev: json }], [PX.ext.path, 'merge', part]]));
    } catch (e) {
      const part = { cals: { [c.id]: { tr: Date.now(), fn: (c.fn || 0) + 1, err: String(e && e.message || e).slice(0, 120) } } };
      clearTimeout(CALT); CALT = setTimeout(() => calRefresh(false), calWait({ fn: (c.fn || 0) + 1 }) + 1000);
      S.ext = deep(S.ext || {}, part); mergeTo(PX.ext, 'ext', part);
    }
  }
  CALBUSY = false; scheduleRender(); if (S.sheet === 'settings' || S.sheet === 'calimp') renderSheet();
}
function calSetHTML() {
  const L = calList();
  return `<div class="fld"><span class="lb">Other calendars</span>` + L.map(c => `<div class="calr" style="${tone(COLORS[c.c] || COLORS.sky)}"><span class="fdot"></span><span class="rt"><b>${esc(c.n)}</b><small>${c.err ? T2('Couldn’t update: ', 'Не удалось обновить: ') + esc(c.err) + (c.at && c.cnt ? T2('. Showing the copy from ', '. Показана копия: ') + esc(RUON ? agoText(c.at).replace('just now', 'только что').replace(/ min ago/, ' мин назад').replace(/h ago/, ' ч назад') : agoText(c.at)) : '') : c.at ? (c.cnt || 0) + ' events · updated ' + esc(agoText(c.at)) : NATIVE ? 'Updating…' : 'Updates when you open the Dingus app on your phone'}</small></span>` +
    `<label class="tog"><input type="checkbox" data-cal="${esc(c.id)}"${c.on !== false ? ' checked' : ''} aria-label="Show ${esc(c.n)}"><span class="tg"></span></label><button class="ib" data-act="cal-del" data-v="${esc(c.id)}" aria-label="Remove ${esc(c.n)}">${I.x}</button></div>`).join('') +
    `<div class="line"><button class="btn" data-act="cal-add">${lico('plus')}Add a calendar</button>${L.length && NATIVE ? '<button class="btn" data-act="cal-now">Update now</button>' : ''}</div>` +
    '<p class="note-s">Shows Google Calendar or your uni timetable on Today, Week and Month, read-only. Uses a private calendar link.</p></div>';
}
const agoText = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 2 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + 'h ago' : V.fmtDay(V.ymd(new Date(ms))); };
function calImpHTML() {
  const C = S.pcal;
  return `<div class="sh-h"><h2 id="shTitle">Add a calendar</h2>${xBtn}</div>` +
    `<div class="fld"><span class="lb">Which one</span><div class="seg">${[['g', 'Google Calendar'], ['uni', 'Uni timetable'], ['o', 'Other']].map(([k, l]) => `<button data-act="cal-kind" data-v="${k}" aria-pressed="${C.k === k}">${l}</button>`).join('')}</div></div>` +
    (C.k === 'g' ? '<ol class="steps"><li>On your laptop, open <b translate="no">calendar.google.com</b> and sign in.</li><li>On the left, point at your calendar, tap the <b translate="no">three dots</b>, then <b translate="no">Settings and sharing</b>.</li><li>Scroll down to <b translate="no">Integrate calendar</b> and copy <b translate="no">Secret address in iCal format</b> (it ends in .ics).</li><li>Paste it below. Keep it private: anyone with the link can see your calendar.</li></ol>'
      : C.k === 'uni' ? '<ol class="steps"><li>Your timetable is most likely in your uni <b translate="no">Outlook calendar</b>. Open <b translate="no">outlook.office.com</b> on your laptop and sign in with your uni account.</li><li>Tap the <b translate="no">cog</b> (Settings), then <b translate="no">Calendar</b>, then <b translate="no">Shared calendars</b>.</li><li>Under <b translate="no">Publish a calendar</b>, choose <b translate="no">Calendar</b> and <b translate="no">Can view all details</b>, then <b translate="no">Publish</b>.</li><li>Copy the <b translate="no">ICS</b> link and paste it below. If publishing is turned off for students, ask the IT Service Desk, or export the timetable from your university’s app.</li></ol>'
      : '<p class="sub">Paste any calendar link that ends in .ics (it may start with webcal://).</p>') +
    `<div class="fld"><label for="cal-n">Name</label><input id="cal-n" class="tin tsm" maxlength="30" value="${esc(C.n)}"></div>` +
    `<div class="fld"><label for="cal-u">Calendar link</label><input id="cal-u" class="tin tsm" inputmode="url" autocomplete="off" placeholder="https://… .ics" value="${esc(C.u)}"></div>` +
    `<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="cal-save">Add</button></div>`;
}
function calAct(act, b, v) {
  switch (act) {
    case 'cal-add': S.pcal = { k: 'g', n: 'Google Calendar', u: '' }; openSheet('calimp'); break;
    case 'cal-kind': S.pcal.k = v; if (!S.pcal.n || ['Google Calendar', 'Timetable', 'Calendar'].includes(S.pcal.n)) S.pcal.n = v === 'g' ? 'Google Calendar' : v === 'uni' ? 'Timetable' : 'Calendar'; renderSheet(); break;
    case 'cal-save': { const C = S.pcal, u = C.u.trim();
      if (!/^(https|webcal):\/\/\S+$/i.test(u)) { toast('Paste the full link, starting with https:// or webcal://'); break; }
      const id = newId(), used = calList().map(c => c.c), c = CALCOL.find(x => !used.includes(x)) || 'sky';
      const part = { cals: { [id]: { n: (C.n || 'Calendar').trim().slice(0, 30), u, c, on: true, at0: Date.now() } } };
      S.ext = deep(S.ext || {}, part); EXI = null; mergeTo(PX.ext, 'ext', part); closeSheet(); openSheet('settings');
      toast(NATIVE ? 'Added. Downloading it now…' : 'Added. It downloads next time you open the Dingus app on your phone.'); calRefresh(true, id); break; }
    case 'cal-del': { const id = v, c = S.ext && S.ext.cals && S.ext.cals[id]; if (!c) break; const part = { cals: { [id]: null }, ev: { [id]: null } };
      S.ext = deep(S.ext || {}, part); if (S.extEv) delete S.extEv[id]; EXI = null; queue('ext', () => store.db.batch([[PX.ev.path + '/' + id, 'delete'], [PX.ext.path, 'merge', part]])); renderSheet(); render(); toast('Calendar removed'); break; }
    case 'cal-now': calRefresh(true); toast('Updating…'); break;
    case 'ext-open': { const own = /^e~/.test(v) && S.evs.get(v.slice(2)); if (own) { openForm(own); break; } S.pxe = v; openSheet('extinfo'); break; }
    case 'ext-task': { const e = extFind(S.pxe); if (!e) break; closeSheet(); openForm({ title: e.t, date: e.d }); break; }
    case 'ext-cd': { const e = extFind(S.pxe); if (!e) break; closeSheet(); openCd(null); Object.assign(S.pcd, { n: e.t, d: e.d, t: e.all ? '' : V.fromMin(e.s) }); renderSheet(); break; }
    default: return false;
  }
  return true;
}
// "Next up" on Home also looks at calendar events
{ const g0 = GLANCE.next.get;
  GLANCE.next.get = function () {
    const r = g0(), n = nowMin(), e = extOn(todayStr()).find(x => !x.all && x.e > n);
    if (e && (r.v === 'Free' || V.toMin(r.v) > e.s)) return { v: e.s <= n ? 'Now' : V.fromMin(e.s), l: e.t, go: 'day', c: COLORS[e.c] };
    return r;
  }; }
