/* =====================================================================================================
   THE LAPTOP: which apps were in front, from ActivityWatch, a free program that keeps that record on this computer.
   Off until it's switched on in Settings, "Music, hobbies and laptop", and never offered on the phone.
   - Dingus only asks, at localhost:5600, and shows the answer. It's held until this page closes: nothing from it is saved, sent to
     your account or put in a backup. The switch and the optional key stay in this browser (dingus.aw).
   - Chrome and Edge ask once whether a website may talk to programs on this computer. That question only ever comes after a
     click. After that Dingus asks by itself only while the answer is yes, and says nothing when ActivityWatch isn't running.
   ===================================================================================================== */
const AWU = 'http://localhost:5600/api/0/', AW = { c: {}, st: '', busy: false, at: 0, week: null, foc: null, late: null, lateAt: 0, done: null, P: null };
try { const c = JSON.parse(localStorage.getItem('dingus.aw') || '{}'); if (isObj(c)) AW.c = c; } catch (_) {}
const awHere = () => !NATIVE && !isTouch, awOn = () => awHere() && AW.c.on === true;
function awSave(p) { AW.c = Object.assign({}, AW.c, p); try { localStorage.setItem('dingus.aw', JSON.stringify(AW.c)); } catch (_) {} }
async function awMay() { // has the browser already said yes? Browsers without the question always answer
  if (!navigator.permissions) return true;
  for (const name of ['loopback-network', 'local-network-access']) try { return (await navigator.permissions.query({ name })).state === 'granted'; } catch (_) {}
  return true;
}
async function awGet(path, body) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 60000), headers = {}; if (AW.c.key) headers.Authorization = 'Bearer ' + AW.c.key; if (body) headers['Content-Type'] = 'application/json';
  try { const r = await fetch(AWU + path, { method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined, credentials: 'omit', cache: 'no-store', signal: ctl.signal, targetAddressSpace: 'loopback' }); if (!r.ok) throw hbErr(r.status === 401 || r.status === 403 ? 'key' : 'odd'); return await r.json(); }
  catch (e) { throw e.hb ? e : hbErr('net'); } finally { clearTimeout(t); }
}
async function awFind() { const i = await awGet('info'), P = HB.awPick(await awGet('buckets/'), isObj(i) && typeof i.hostname === 'string' ? i.hostname : ''); if (!P) throw hbErr('empty'); return AW.P = P; }
const awSpan = d => [atMin(d, 0), atMin(V.addDays(d, 1), 0)];
function awWork() { // this week's focus sessions, from their start and length, the newest 30
  const at = (S.flog && S.flog.at) || {}, D = (S.flog && S.flog.days) || {}, out = [], now = Date.now(); for (let d = V.mondayOf(todayStr()), i = 0; i < 7; i++, d = V.addDays(d, 1)) for (const id in D[d] || {}) if (+at[id] > 0 && D[d][id] > 0 && at[id] < now) out.push([+at[id], Math.min(now, +at[id] + D[d][id] * 60000)]); return out.sort((a, b) => a[0] - b[0]).slice(-30);
}
const awSum = L => { const m = {}; for (const x of L) for (const [n, s] of x.apps) m[n] = (m[n] || 0) + s; return { sec: L.reduce((a, x) => a + x.sec, 0), apps: Object.entries(m).sort((a, b) => b[1] - a[1]) }; };
async function awLook(asked) { // asked: after a click, so the browser may put its question
  if (!awOn() || AW.busy || (!asked && (document.hidden || Date.now() - AW.at < 5 * 60000))) return; AW.busy = true;
  try {
    if (!asked && !await awMay()) { AW.st = 'ask'; return; }
    AW.at = Date.now(); if (asked && S.sheet === 'hob') renderSheet();
    const P = await awFind(), td = todayStr(), mon = V.mondayOf(td), D = Array.from({ length: 7 }, (_, i) => V.addDays(mon, i)).filter(d => d <= td), F = awWork();
    const r = HB.awApps(await awGet('query/', HB.awAsk(P, D.map(awSpan).concat(F)))); if (!r || r.length !== D.length + F.length) throw hbErr('odd');
    AW.week = { D, days: r.slice(0, D.length), n: F.length }; AW.week.all = awSum(AW.week.days); AW.foc = awSum(r.slice(D.length));
    if (hbCfg().late === true && areaOn('sleep') && Date.now() - AW.lateAt > 6 * 36e5) { // the same five hours after lights out as the other comparisons
      const N = Array.from({ length: 60 }, (_, i) => V.addDays(td, -i)).filter(d => !P.since || d > P.since), W = N.map(d => hbCut(d).map(x => x * 1000)).filter(w => w[0] < Date.now());
      const q = W.length ? HB.awApps(await awGet('query/', HB.awAsk(P, W))) : []; if (q && q.length === W.length) { AW.late = { from: P.since ? V.addDays(P.since, 1) : N[N.length - 1] || td, spans: W.map((w, i) => [w[0] / 1000, w[0] / 1000 + q[i].sec]).filter(s => s[1] > s[0]) }; AW.lateAt = Date.now(); INC = null; }
    }
    AW.st = 'ok';
  } catch (e) { AW.st = e.hb || 'odd'; AW.week = AW.foc = null; if (!e.hb) console.warn('Dingus laptop', e); }
  finally { AW.busy = false; if (S.sheet === 'hob') renderSheet(); if (S.view === 'life') scheduleRender(); }
}
const awLate = () => awOn() ? AW.late : null;

/* ---------- Focus: what was really in front ---------- */
async function awFocus(f) { // called by hfDone (phoneplus.js) once the focus part is over
  if (!awOn() || !f || !f.end || (AW.done && AW.done.id === f.id)) return;
  const now = Date.now(), P = []; let s = f.began || f.startedAt; if (now - f.end > 7 * 864e5) return;
  for (const g of (f.gaps || []).slice().sort((a, b) => a.s - b.s)) { if (g.s > s) P.push([s, Math.min(g.s, f.end)]); s = Math.max(s, g.e); } if (f.end > s) P.push([s, f.end]);
  const sec = P.reduce((a, p) => a + (p[1] - p[0]) / 1000, 0); if (sec < 60) return; const h = AW.done = { id: f.id, mins: Math.round(sec / 60), r: null };
  try { if (!await awMay()) return; const r = HB.awApps(await awGet('query/', HB.awAsk(AW.P || await awFind(), P, AW.c.titles === true)), AW.c.titles === true); if (r && r.length === P.length) { h.r = awSum(r); h.t = r.flatMap(x => x.apps).filter(x => x[2]).sort((a, b) => b[1] - a[1]).slice(0, 3); } } catch (_) {}
  if (S.view === 'focus') scheduleRender();
}
const awRows = (L, n) => { const T = L.filter(x => x[1] >= 30), more = T.slice(n).reduce((a, x) => a + x[1], 0), row = (a, s) => `<li>${a}<span class="num">${hm(Math.max(1, Math.round(s / 60)))}</span></li>`; return T.length ? `<ul>${T.slice(0, n).map(([a, s]) => row(`<b translate="no">${esc(a)}</b>`, s)).join('')}${more >= 60 ? row(`<b>${T2('Others', 'Остальные')}</b>`, more) : ''}</ul>` : ''; };
function awFocusHTML() {
  const h = AW.done, st = fstate(S.focus); if (!awOn() || !h || !h.r || (st && st.phase === 'work')) return '';
  return `<div class="hfoc"><h2>${T2('On your laptop', 'На ноутбуке')}</h2><p>${h.r.sec >= 30 ? T2(`In front during your ${hm(h.mins)}:`, `На экране за ${hm(h.mins)} фокуса:`) : T2(`You didn’t touch the laptop during your ${hm(h.mins)}.`, `За ${hm(h.mins)} фокуса ноутбук не использовался.`)}</p>${awRows(h.r.apps, 4)}` +
    (h.t && h.t.length ? `<p>${T2('Longest windows:', 'Дольше всего открыто:')}</p><ul>${h.t.map(x => `<li><b translate="no" title="${esc(x[2])}">${esc(x[2])}</b><span class="num">${hm(Math.max(1, Math.round(x[1] / 60)))}</span></li>`).join('')}</ul>` : '') + '</div>';
}

/* ---------- Review ---------- */
function awCard() {
  if (!awOn()) return ''; setTimeout(awLook, 0); const W = AW.week; if (!W || W.all.sec < 60) return '';
  const mx = Math.max(1, ...W.days.map(x => x.sec)), D = Array.from({ length: 7 }, (_, i) => V.addDays(W.D[0], i)), m = i => Math.round(((W.days[i] || {}).sec || 0) / 60), say = i => V.DAY_LONG[V.weekday(D[i])] + ': ' + (i < W.D.length ? hm(m(i)) : ''), F = AW.foc;
  return `<section class="card awc"><h2 class="ch">${T2('On this laptop', 'На этом ноутбуке')}<span class="cn">${T2('This week', 'Эта неделя')}</span></h2><p class="stbig"><b class="num">${hm(Math.round(W.all.sec / 60))}</b> ${T2('active', 'активно')}</p>` +
    `<div class="stb awb" role="img" style="${tone(COLORS.peach)}" aria-label="${esc(W.D.map((_, i) => say(i)).join(', '))}">${D.map((d, i) => `<span class="${d === todayStr() ? 'td' : ''}" title="${esc(say(i))}"><i style="height:${m(i) ? Math.max(8, Math.round(W.days[i].sec / mx * 100)) : 0}%"></i></span>`).join('')}</div>` +
    `<div class="awl">${awRows(W.all.apps, 5)}</div>` + (F && W.n && F.sec >= 60 ? `<h3 class="sh-3">${T2('During focus sessions', 'Во время фокуса')}</h3><div class="awl">${awRows(F.apps, 4)}</div>` : '') +
    `<p class="note-s">${T2('From ActivityWatch, only while you were at the keyboard. It isn’t saved in Dingus.', 'Из <span translate="no">ActivityWatch</span>, только когда ты за клавиатурой. В Dingus это не сохраняется.')}</p></section>`;
}

/* ---------- Settings ---------- */
function awSetHTML() {
  if (!awHere()) return `<p class="note-s">${T2('Laptop time is switched on from Dingus on your laptop.', 'Время за ноутбуком включается в Dingus на ноутбуке.')}</p>`;
  const on = AW.c.on === true, ok = AW.st === 'ok', site = !/^http/.test(location.origin) ? 'https://swaggage.github.io' : location.origin, code = t => `<code translate="no">${t}</code>`;
  const say = AW.busy ? T2('Checking…', 'Проверяю…') : ({ ok: T2('Connected. Your week is in Review.', 'Подключено. Неделя видна в обзоре.'), ask: T2('Your browser hasn’t been asked yet. Press Check now and allow it.', 'Браузер ещё не спрашивал разрешения. Нажми «Проверить» и разреши.'), key: T2('ActivityWatch wants its key. Type it below.', '<span translate="no">ActivityWatch</span> просит ключ. Впиши его ниже.'), empty: T2('It’s running, but hasn’t recorded any windows yet. Give it a few minutes.', 'Он работает, но ещё ничего не записал. Подожди пару минут.'),
    net: T2('No answer. ActivityWatch isn’t running, hasn’t been told to allow Dingus (steps 2 to 4), or the browser said no.', 'Нет ответа. Он не запущен, не настроен (шаги 2–4) или браузер запретил доступ.'), odd: T2('It sent something Dingus doesn’t understand.', 'Пришёл непонятный ответ.') })[AW.st] || '';
  return hbTog('aw-on', on, T2('Laptop time from ActivityWatch', 'Время за ноутбуком из <span translate="no">ActivityWatch</span>'), T2('Which apps you really used, in Review and after focus sessions. Stays on this laptop.', 'Какие приложения были открыты: в обзоре и после фокуса. Остаётся на этом ноутбуке.')) + (!on ? '' : `<div class="ppb">` + (ok ? '' : hbOl([
    T2('Install ActivityWatch from ', 'Установи программу с ') + hbLink('https://activitywatch.net/', 'activitywatch.net') + T2(' and start it. It’s free.', ' и запусти её. Она бесплатная.'), T2(`Press the Windows key and R together, paste ${code('%LOCALAPPDATA%\\activitywatch')} and press Enter.`, `Нажми вместе клавишу <span translate="no">Windows</span> и <span translate="no">R</span>, вставь ${code('%LOCALAPPDATA%\\activitywatch')} и нажми <span translate="no">Enter</span>.`),
    T2(`Open the ${code('aw-server')} folder, then ${code('aw-server.toml')} with Notepad. Under ${code('[server]')} add this line and save:`, `Открой папку ${code('aw-server')}, в ней ${code('aw-server.toml')} в Блокноте. Под ${code('[server]')} добавь строку и сохрани:`) + `<br>${code(`cors_origins = "${esc(site)}"`)}`,
    T2('Right-click the ActivityWatch icon by the clock, quit it, and start it again.', 'Нажми правой кнопкой на значок программы у часов, закрой её и запусти снова.'), T2('Press Check now. When the browser asks about apps on this device, allow it.', 'Нажми «Проверить». Когда браузер спросит о доступе к приложениям на устройстве, разреши.')])) +
    `<button class="btn${ok ? '' : ' pri'}" data-act="aw-now"${AW.busy ? ' disabled' : ''}>${T2('Check now', 'Проверить')}</button>${say ? `<p class="note-s" role="status">${say}</p>` : ''}` + hbTog('aw-titles', AW.c.titles === true, T2('Show window titles after focus', 'Показывать названия окон после фокуса'), T2('Only on screen, and only for the session that just ended.', 'Только на экране и только для последнего сеанса.')) +
    `<label class="lb" for="aw-key">${T2('Key', 'Ключ')} <span class="muted">${T2('only if you set one', 'если ты его задавал(а)')}</span></label><input class="tin tsm" type="password" id="aw-key" autocomplete="off" maxlength="200" value="${esc(AW.c.key || '')}"></div>`);
}
function awAct(act) { if (act !== 'aw-now') return false; AW.lateAt = 0; awLook(true); return true; }
function awChange(t) {
  if (t.id === 'aw-on') { awSave({ on: t.checked }); if (!t.checked) Object.assign(AW, { st: '', week: null, foc: null, late: null, lateAt: 0, done: null, P: null, at: 0 }); INC = null; }
  else if (t.id === 'aw-titles') awSave({ titles: t.checked }); else if (t.id === 'aw-key') { awSave({ key: t.value.trim() }); return true; } else return false;
  renderSheet(); if (S.view === 'life') scheduleRender(); return true;
}
