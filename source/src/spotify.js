/* =====================================================================================================
   SPOTIFY'S WEB SERVICE: your last songs and your top tracks, as lists to look at (music.js draws them). Off until it's switched
   on, and in a browser only: its sign-in can't come back to the phone app. It needs Premium and a free Spotify developer app of
   your own (docs/integrations-wave2.md has the steps, and what Spotify's rules say).
   - Nothing is ever worked out from these lists, and they're never mixed into the numbers. Your history file is for that.
   - The sign-in (dingus.sp) stays in this browser. It isn't in your account or in backups, and can only read those two lists.
   - The lists are only held while the page is open. One copy of the last answer (dingus.sp.last) is kept only if `keep` is true. It's off
     unless the owner switches it on, because Spotify's terms allow only short-lived copies. Once Premium ends, your history file takes over.
   - Asks only when somebody is here: when a screen with music opens or is touched, and never on a timer.
   dingus.sp = { on, id, who: account, re, ac, exp, at: when you signed in, dead: the sign-in ran out, keep,
                 until + why: Spotify said to wait, hold: { why, at }: it said no, so it's asked once a day }
   ===================================================================================================== */
const SW = { c: {}, d: {}, who: null, tried: {}, st: '', top: '', busy: false, next: '', bad: false }, SPTOK = 'https://accounts.spotify.com/api/token', SPLAST = 'dingus.sp.last';
const SPGAP = { recent: 5 * 60000, top: 6 * 36e5 }; // top tracks change about once a day
function swRead() { try { const c = JSON.parse(localStorage.getItem('dingus.sp') || '{}'); SW.c = isObj(c) ? c : {}; } catch (_) { SW.c = {}; } return SW.c; } swRead();
function swSave(p) { SW.c = Object.assign({}, swRead(), p); try { localStorage.setItem('dingus.sp', JSON.stringify(SW.c)); } catch (_) {} }
const swMine = () => !SW.c.who || SW.c.who === store.uid; // someone else signed in to Dingus in this browser
const swOn = () => SW.c.on === true && swMine(), swIn = () => !NATIVE && swOn() && !!SW.c.re, swBack = () => HB.spBack(location);
const swB64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), swRand = () => swB64(crypto.getRandomValues(new Uint8Array(48)));

/* ---------- the lists, and the copy of them ---------- */
function swLists() { // { recent, short_term, medium_term, long_term }, each { at, L }
  if (SW.who !== store.uid) { SW.who = store.uid; let t = null; try { t = SW.c.keep === true ? localStorage.getItem(SPLAST) : null; } catch (_) {} SW.d = HB.spSnap(t, store.uid, Date.now()); }
  return SW.d;
}
const swKept = () => { try { return Object.keys(HB.spSnap(localStorage.getItem(SPLAST), store.uid, Date.now())).length > 0; } catch (_) { return false; } };
function swKeep() { if (SW.c.keep !== true || !store.uid) return; try { localStorage.setItem(SPLAST, JSON.stringify({ v: 1, who: store.uid, d: SW.d })); } catch (_) {} }
function swDrop() { try { localStorage.removeItem(SPLAST); } catch (_) {} }
function swForget() { // the sign-in and everything it brought in
  const { on, id, keep } = swRead(); SW.c = { on, id, keep }; try { localStorage.setItem('dingus.sp', JSON.stringify(SW.c)); } catch (_) {} swDrop(); Object.assign(SW, { d: {}, tried: {}, st: '', top: '', next: '' });
}

/* ---------- signing in: a code only this browser can use (PKCE), so there's no secret anywhere ---------- */
async function swGo(id) {
  const back = swBack(); if (!back.ok) { renderSheet(); return; }
  const v = swRand(), state = 'dsp.' + swRand(), chal = swB64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
  sessionStorage.setItem('dingus.spv', JSON.stringify({ v, state, id, who: store.uid })); swLeave(HB.spAsk(id, back.uri, chal, state));
}
function swLeave(u) { if (inDemo()) window.DINGUS_DEMO.say(); else location.assign(u); }
async function swToken(body) {
  let r, j = null; try { r = await fetch(SPTOK, { method: 'POST', body: new URLSearchParams(body), credentials: 'omit', referrerPolicy: 'no-referrer' }); } catch (_) { throw hbErr('net'); } try { j = await r.json(); } catch (_) {}
  if (!r.ok) throw hbErr(isObj(j) && j.error === 'invalid_grant' ? 'again' : r.status === 429 ? 'slow' : r.status >= 500 ? 'down' : 'no'); if (!isObj(j) || typeof j.access_token !== 'string') throw hbErr('odd');
  return Object.assign({ ac: j.access_token, exp: Date.now() + (+j.expires_in || 3600) * 1000 - 60000 }, typeof j.refresh_token === 'string' && j.refresh_token ? { re: j.refresh_token } : {}); // none sent: the old one goes on working
}
(async () => { // back from Spotify?
  const q = new URLSearchParams(location.search), state = q.get('state') || ''; if (!state.startsWith('dsp.')) return;
  let w = null; try { w = JSON.parse(sessionStorage.getItem('dingus.spv')); sessionStorage.removeItem('dingus.spv'); } catch (_) {} try { history.replaceState(null, '', location.pathname); } catch (_) {}
  if (!w || w.state !== state || !SW.c.on) return; const code = q.get('code'); let ok = false;
  if (!code) SW.st = 'no'; else try { // `at` is when you signed in: renewing the pass never moves it, and neither does Spotify's 180 days
    swSave(Object.assign({ dead: false, hold: null, until: 0 }, await swToken({ grant_type: 'authorization_code', code, redirect_uri: swBack().uri, client_id: w.id, code_verifier: w.v }), { id: w.id, who: w.who, at: Date.now() })); Object.assign(SW, { st: '', top: '', tried: {} }); ok = true;
  } catch (e) { SW.st = e.hb || 'odd'; }
  setTimeout(() => ok ? mscOpen() : openSheet('hob'), 1500);
})();
async function swKey() { // a working pass, renewed when it runs out. One tab at a time: each renewal can replace the one before
  const go = async () => {
    const c = swRead(); if (!c.re) throw hbErr('again'); if (c.ac && c.exp > Date.now()) return c.ac;
    try { const t = await swToken({ grant_type: 'refresh_token', refresh_token: c.re, client_id: c.id }); if (swRead().re !== c.re) throw hbErr('off'); swSave(t); return t.ac; } // disconnected while waiting
    catch (e) { if (e.hb === 'again') swSave({ ac: '', re: '', dead: true }); throw e; } // run out or taken back: trying again can't help
  };
  return navigator.locks ? navigator.locks.request('dingus-spotify', go) : go();
}

/* ---------- asking ---------- */
async function swAsk(path) {
  for (let slow = 0, fresh = false; ;) {
    const key = await swKey(); let r, j = null;
    try { r = await fetch('https://api.spotify.com/v1/me/' + path, { headers: { Authorization: 'Bearer ' + key }, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' }); } catch (_) { throw hbErr('net'); }
    try { j = await r.json(); } catch (_) {}
    if (r.ok) return j; if (r.status === 401 && !fresh) { fresh = true; swSave({ exp: 0 }); continue; }
    const why = HB.spWhy(r.status, j), left = Math.max(0, +r.headers.get('Retry-After') || 0);
    if (why === 'slow' && left > 0 && left <= 10 && slow++ < 2) { await sleep(left * 1000 + 250); if (!swIn() || document.hidden) throw hbErr('off'); continue; } // a short wait: three goes at most
    if (why === 'slow' || why === 'quota') swSave({ why, until: Date.now() + (left ? Math.min(left, 30 * 86400) : why === 'quota' ? 12 * 3600 : 3600) * 1000 }); // browsers may hide how long it asked for
    if (why === 'prem' || why === 'who') { swSave({ hold: { why, at: Date.now() } }); if (SW.c.keep !== true) SW.d = {}; } throw hbErr(why);
  }
}
function swIssue() { // what's in the way, or ''
  const c = SW.c; if (NATIVE) return ''; if (c.dead) return 'again'; if (!c.re) return SW.st || 'setup';
  return c.until > Date.now() ? (c.why === 'quota' ? 'quota' : 'slow') : isObj(c.hold) ? c.hold.why : SW.st;
}
async function swLook(which, force) { // which: the lists being looked at. force: somebody pressed Refresh
  if (!swIn() || document.hidden || navigator.onLine === false) return; if (SW.busy) { SW.next = which; return; }
  const c = swRead(), now = Date.now(), D = swLists(); if (!swIn() || c.until > now) return;
  if (!force && (now - USED > 60000 || (isObj(c.hold) && now - c.hold.at < 864e5))) return; // nobody has touched Dingus for a minute, or it said no today
  const L = which.filter(k => force || (now - ((D[k] || {}).at || 0) >= (k === 'recent' ? SPGAP.recent : SPGAP.top) && now - (SW.tried[k] || 0) >= SPGAP.recent && !(k !== 'recent' && SW.top))); if (!L.length) return;
  SW.busy = true; if (S.sheet === 'music') renderSheet();
  for (const k of L) try {
    SW.tried[k] = Date.now(); const j = await swAsk(k === 'recent' ? 'player/recently-played?limit=50' : 'top/tracks?limit=50&time_range=' + k), got = k === 'recent' ? HB.spRecent(j, Date.now()) : HB.spTop(j);
    if (!swIn()) break; SW.d = Object.assign({}, swLists(), { [k]: { at: Date.now(), L: got } }); swKeep(); if (SW.c.hold || SW.c.until) swSave({ hold: null, until: 0 }); SW.st = ''; if (k !== 'recent') SW.top = '';
  } catch (e) { if (!e.hb) console.warn('Dingus music', e); if (e.hb === 'scope' && k !== 'recent') SW.top = 'scope'; else { SW.st = e.hb === 'off' ? '' : e.hb || 'odd'; break; } }
  SW.busy = false; mscDrawn(); const n = SW.next; SW.next = ''; if (n) swLook(n);
}

/* ---------- Settings ---------- */
const SWDAY = t => { const d = V.ymd(new Date(t)); return V.ddmm(d) + '/' + d.slice(0, 4); };
function swSay(code) { // one plain sentence for each thing that can be in the way
  const t = SW.c.until ? clockAt(SW.c.until) : '';
  return ({ no: T2('Spotify said no. Check that you pressed Agree and that the Client ID and Redirect URI are right.', '<span translate="no">Spotify</span> отказал. Проверь, что доступ разрешён и что <span translate="no">Client ID</span> и <span translate="no">Redirect URI</span> верные.'),
    again: T2('Your Spotify sign-in has run out. They last six months.', 'Вход в <span translate="no">Spotify</span> больше не действует. Его хватает на полгода.'),
    slow: T2(`Spotify asked Dingus to wait. It can try again after ${t}.`, `<span translate="no">Spotify</span> просит подождать. Можно будет спросить снова после ${t}.`),
    quota: T2(`You’ve reached Spotify’s limit for your app, so Dingus has stopped asking until ${t}.`, `Лимит <span translate="no">Spotify</span> для твоего приложения исчерпан. Dingus не будет спрашивать до ${t}.`),
    who: T2('Spotify doesn’t have this account on your app’s list. In the developer dashboard, open your app, then User Management, and add it.', '<span translate="no">Spotify</span> не видит этот аккаунт в списке твоего приложения. Открой его в панели разработчика, затем <span translate="no">User Management</span>, и добавь.'),
    prem: T2('Spotify Premium required for live sync', 'Для обновления нужен <span translate="no">Spotify Premium</span>'),
    scope: T2('Sign in again to let Dingus see your top tracks.', 'Войди ещё раз, чтобы Dingus видел твои любимые песни.'),
    net: T2('Couldn’t reach Spotify.', '<span translate="no">Spotify</span> не отвечает.'), down: T2('Spotify is having trouble. Try again later.', 'У <span translate="no">Spotify</span> неполадки. Попробуй позже.'), odd: T2('Spotify sent something Dingus doesn’t understand.', '<span translate="no">Spotify</span> прислал непонятный ответ.') })[code] || '';
}
function swSetHTML() {
  const on = swOn(), tog = hbTog('sw-on', on, T2('Music card', 'Карточка с музыкой'), NATIVE ? T2('On Home and in Review: what’s playing on this phone, and songs from your own history.', 'На главной и в обзоре: что играет на этом телефоне и песни из твоей истории.') : T2('On Home and in Review: your last songs and top tracks from Spotify. Private. Needs Premium and about 5 minutes to set up.', 'На главной и в обзоре: последние и любимые песни из <span translate="no">Spotify</span>. Приватно. Нужен <span translate="no">Premium</span> и около 5 минут на настройку.'));
  if (!on) return tog;
  if (NATIVE) return tog + `<div class="ppb"><p class="note-s">${T2('Spotify’s sign-in can’t come back to the phone app yet, so its own lists only show in a browser. Here the card can show these:', 'Вход в <span translate="no">Spotify</span> пока не умеет возвращаться в приложение, поэтому списки самого сервиса видны только в браузере. Здесь карточка может показать это:')}</p>${mscWays()}</div>`;
  const id = SW.c.id || '', back = swBack(), say = swIssue() === 'setup' ? '' : swSay(swIssue());
  const keep = hbTog('sw-keep', SW.c.keep === true, T2('Keep a copy of the last lists', 'Хранить копию последних списков'), T2('Off is best: Spotify’s terms allow only short-lived copies. If you switch it on, one copy stays in this browser for when Spotify stops answering.', 'Лучше не включать: правила <span translate="no">Spotify</span> разрешают только недолгие копии. Если включить, одна копия останется в этом браузере на случай, если <span translate="no">Spotify</span> перестанет отвечать.')) + (swKept() ? `<button class="lnk" data-act="sw-clear">${T2('Delete the saved copy', 'Удалить копию')}</button>` : '');
  return tog + `<div class="ppb"><p class="note-s">${T2('Dingus shows these lists but never counts them, because Spotify’s rules don’t allow it. For statistics, use your history file above.', 'Dingus показывает эти списки, но не считает: правила <span translate="no">Spotify</span> это запрещают. Для статистики используй файл с историей выше.')}</p>` +
    (swIn() ? `<p class="note-s" role="status">${T2('Signed in. Spotify will ask you to sign in again by ', 'Вход выполнен. Войти снова нужно будет до ')}<span class="num">${SWDAY(HB.spEnds(SW.c.at))}</span>.</p>` + (say ? `<p class="note-s" role="status">${say}</p>` : '') + `<div class="row2"><button class="btn" data-act="sw-re">${T2('Sign in again', 'Войти ещё раз')}</button><button class="btn" data-act="sw-off">${T2('Disconnect and delete', 'Отключить и удалить')}</button></div>`
      : !back.ok ? `<div class="ptrs"><b>${T2('Spotify can’t send you back to this address', '<span translate="no">Spotify</span> не сможет вернуть тебя на этот адрес')}</b><p>${back.uri ? T2('It refuses “localhost”. Open Dingus here instead: ', 'Он не принимает <span translate="no">localhost</span>. Открой Dingus здесь: ') + hbLink(esc(back.uri), esc(back.uri)) : T2('Open Dingus here instead: ', 'Открой Dingus здесь: ') + hbLink('https://swaggage.github.io/vasek/', 'swaggage.github.io/vasek')}</p></div>`
      : (say ? `<p class="note-s" role="status">${say}</p>` : '') + hbOl([T2('Open ', 'Открой ') + hbLink('https://developer.spotify.com/dashboard', 'developer.spotify.com/dashboard') + T2(', sign in and press <b>Create app</b>. Any name will do.', ', войди и нажми <b translate="no">Create app</b>. Название любое.'), T2('For <b>Redirect URI</b>, paste exactly this, with the / at the end, and press Add:', 'В поле <b translate="no">Redirect URI</b> вставь точно это, с / на конце, и нажми <span translate="no">Add</span>:') + `<br><code translate="no">${esc(back.uri)}</code>`, T2('Tick <b>Web API</b> and save.', 'Отметь <b translate="no">Web API</b> и сохрани.'), T2('Copy the <b>Client ID</b> and paste it here. Leave the Client secret where it is: Dingus never needs it.', 'Скопируй <b translate="no">Client ID</b> и вставь сюда. <span translate="no">Client secret</span> никому не нужен, и Dingus тоже.')]) +
        `<label class="lb" for="sw-id" translate="no">Client ID</label><div class="hobu"><input class="tin tsm" id="sw-id" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="64" value="${esc(id)}"><button class="btn pri" data-act="sw-go">${T2('Sign in', 'Войти')}</button></div>${SW.bad ? `<p class="lkerr" role="alert">${T2('A Client ID is 32 letters and numbers. Copy it again.', '<span translate="no">Client ID</span> состоит из 32 букв и цифр. Скопируй его ещё раз.')}</p>` : ''}`) +
    keep + `<p class="note-s">${T2('When your Premium ends, Spotify stops answering. The card then says so and shows songs from your history file, which works without Premium. The file can take up to 30 days to arrive, so ask for it early.', 'Когда <span translate="no">Premium</span> закончится, <span translate="no">Spotify</span> перестанет отвечать. Карточка скажет об этом и покажет песни из файла с историей: он работает и без <span translate="no">Premium</span>. Файл может идти до 30 дней, поэтому запроси его заранее.')}</p>` +
    `<p class="note-s">${T2('Spotify’s “Personal” tier is for your own, non-commercial use: you and up to 5 people you add. Its new ', 'Уровень <span translate="no">Personal</span> только для личного, некоммерческого использования: ты и до 5 добавленных людей. Новые ')}${hbLink('https://developer.spotify.com/terms', T2('terms', 'условия'))}${T2(' and ', ' и ')}${hbLink('https://developer.spotify.com/policy', T2('policy', 'правила'))}${T2(' apply from 07/01/2027.', ' действуют с 07/01/2027.')}</p></div>`;
}
const swFail = () => toast(T2('This browser can’t do that', 'Этот браузер так не умеет'));
function swAct(act) {
  if (act === 'sw-go') { const id = HB.spId(($('#sw-id') || {}).value); SW.bad = !id; if (!id) renderSheet(); else { swSave({ id }); swGo(id).catch(swFail); } }
  else if (act === 'sw-re') { if (HB.spId(SW.c.id) && swBack().ok) swGo(SW.c.id).catch(swFail); else openSheet('hob'); }
  else if (act === 'sw-off') { swForget(); renderSheet(); mscDrawn(); toast(T2('Disconnected and deleted from this browser', 'Отключено и удалено из браузера')); }
  else if (act === 'sw-clear') { swDrop(); if (swIssue()) SW.d = {}; renderSheet(); mscDrawn(); toast(T2('Saved copy deleted', 'Копия удалена')); }
  else return false; return true;
}
function swChange(t) {
  if (t.id === 'sw-keep') { swSave({ keep: t.checked }); if (t.checked) { if (Object.keys(swLists()).length) swKeep(); } else swDrop(); renderSheet(); return true; }
  if (t.id !== 'sw-on') return false; if (!t.checked) swForget(); swSave({ on: t.checked, who: store.uid }); SW.bad = false; renderSheet(); mscDrawn(); return true;
}
