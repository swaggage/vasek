/* =====================================================================================================
   SPOTIFY'S WEB SERVICE: "Recently played", a private list to look at. Off until it's switched on, in a browser only.
   It needs Premium and a free Spotify developer app of your own (docs/integrations-wave2.md has the steps).
   - Spotify's rules don't let an app work anything out from what this service says, or keep it. So the songs are only held while
     this page is open, are never saved or mixed into the numbers, and always link back to Spotify. Your history file is the way
     to have statistics.
   - The sign-in stays in this browser (dingus.sp). It isn't in your account or in backups. It can only read recent songs.
   ===================================================================================================== */
const SW = { c: {}, L: null, at: 0, st: '', busy: false }, SPTOK = 'https://accounts.spotify.com/api/token';
function swRead() { try { const c = JSON.parse(localStorage.getItem('dingus.sp') || '{}'); SW.c = isObj(c) ? c : {}; } catch (_) { SW.c = {}; } return SW.c; } swRead();
function swSave(p) { SW.c = Object.assign({}, swRead(), p); try { localStorage.setItem('dingus.sp', JSON.stringify(SW.c)); } catch (_) {} }
const swOn = () => !NATIVE && SW.c.on === true, swIn = () => swOn() && !!SW.c.re, swBack = () => location.origin + location.pathname.replace(/index\.html$/, '');
const swB64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), swRand = () => swB64(crypto.getRandomValues(new Uint8Array(48)));
async function swGo(id) { // off to Spotify's own sign-in page, and back here with a code only this browser can use
  const v = swRand(), state = 'dsp.' + swRand(), chal = swB64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
  sessionStorage.setItem('dingus.spv', JSON.stringify({ v, state, id })); swLeave(HB.spAsk(id, swBack(), chal, state));
}
function swLeave(u) { location.assign(u); }
async function swToken(body) {
  let r, j; try { r = await fetch(SPTOK, { method: 'POST', body: new URLSearchParams(body), credentials: 'omit', referrerPolicy: 'no-referrer' }); j = await r.json(); } catch (_) { throw hbErr('net'); }
  if (!r.ok) throw hbErr(isObj(j) && j.error === 'invalid_grant' ? 'again' : r.status === 429 ? 'slow' : 'no'); if (!isObj(j) || typeof j.access_token !== 'string') throw hbErr('odd');
  return Object.assign({ ac: j.access_token, exp: Date.now() + (+j.expires_in || 3600) * 1000 - 60000 }, typeof j.refresh_token === 'string' ? { re: j.refresh_token } : {});
}
(async () => { // back from Spotify?
  const q = new URLSearchParams(location.search), state = q.get('state') || ''; if (!state.startsWith('dsp.')) return;
  let w = null; try { w = JSON.parse(sessionStorage.getItem('dingus.spv')); sessionStorage.removeItem('dingus.spv'); } catch (_) {} try { history.replaceState(null, '', location.pathname); } catch (_) {}
  if (!w || w.state !== state || !SW.c.on) return; const code = q.get('code');
  if (!code) SW.st = 'no'; else try { const t = await swToken({ grant_type: 'authorization_code', code, redirect_uri: swBack(), client_id: w.id, code_verifier: w.v }); swSave(Object.assign(t, { id: w.id, at: Date.now() })); SW.st = ''; } catch (e) { SW.st = e.hb || 'odd'; }
  setTimeout(() => openSheet('hob'), 1500);
})();
async function swKey() { // a working pass, renewed when it runs out. One tab at a time: each renewal can replace the one before
  const go = async () => {
    const c = swRead(); if (!c.re) throw hbErr('again'); if (c.ac && c.exp > Date.now()) return c.ac;
    try { const t = await swToken({ grant_type: 'refresh_token', refresh_token: c.re, client_id: c.id }); if (swRead().re !== c.re) throw hbErr('again'); swSave(t); return t.ac; } // disconnected while waiting
    catch (e) { if (e.hb === 'again') swSave({ ac: '', re: '' }); throw e; }
  };
  return navigator.locks ? navigator.locks.request('dingus-spotify', go) : go();
}
async function swLook() { // only while Review is open, at most every five minutes
  if (!swIn() || SW.busy || document.hidden || navigator.onLine === false || Date.now() - SW.at < Math.max(SW.wait || 0, 5 * 60000)) return; SW.busy = true; SW.at = Date.now();
  try {
    const ask = async () => { try { return await fetch('https://api.spotify.com/v1/me/player/recently-played?limit=50', { headers: { Authorization: 'Bearer ' + await swKey() }, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' }); } catch (e) { throw e.hb ? e : hbErr('net'); } };
    let r = await ask(); if (r.status === 401) { swSave({ exp: 0 }); r = await ask(); }
    SW.wait = 0; if (r.status === 429) { SW.wait = Math.min(864e5, Math.max(36e5, (+r.headers.get('Retry-After') || 0) * 1000)); throw hbErr('slow'); } if (!r.ok) throw hbErr(r.status === 403 ? 'no' : 'odd');
    const L = HB.spRecent(await r.json(), Date.now()); if (swIn()) { SW.L = L; SW.st = 'ok'; }
  } catch (e) { SW.st = e.hb || 'odd'; if (e.hb !== 'net') SW.L = null; }
  finally { SW.busy = false; if (S.view === 'life') scheduleRender(); if (S.sheet === 'hob') renderSheet(); }
}
function swCard() {
  if (!swIn()) return ''; setTimeout(swLook, 0); const L = SW.L; if (!L || !L.length) return '';
  return `<section class="card swc"><h2 class="ch">${T2('Recently played', 'Недавно играло')}<span class="cn" translate="no">Spotify</span></h2><ul class="swl">${L.slice(0, 8).map(x => { const t = `<b>${esc(x.n)}</b><small>${esc(x.a)}</small>`; return `<li translate="no">${x.u ? `<a href="${esc(x.u)}" target="_blank" rel="noopener noreferrer">${t}</a>` : `<span>${t}</span>`}<span class="num">${hbDay(x.t) === todayStr() ? '' : V.ddmm(hbDay(x.t)) + ' '}${hhmm(x.t * 1000)}</span></li>`; }).join('')}</ul>` +
    `<p class="note-s">${T2('Tap a song to open it in Spotify. This list isn’t saved.', 'Нажми на песню, чтобы открыть её в <span translate="no">Spotify</span>. Список не сохраняется.')}</p></section>`;
}
function swSetHTML() {
  if (NATIVE) return ''; const on = swOn(), id = SW.c.id || '', d = SW.c.at ? V.ymd(new Date(HB.spEnds(SW.c.at))) : '', back = swBack();
  const say = ({ no: T2('Spotify said no. Check that you pressed Agree, that the Client ID is right and that you have Premium.', '<span translate="no">Spotify</span> отказал. Проверь, что ты согласился(ась), что <span translate="no">Client ID</span> верный и что есть <span translate="no">Premium</span>.'), again: T2('That sign-in has run out. Sign in again.', 'Вход больше не действует. Войди ещё раз.'), slow: T2('Spotify is asking Dingus to slow down. It will try again later.', '<span translate="no">Spotify</span> просит спрашивать реже. Dingus попробует позже.'), net: T2('Couldn’t reach Spotify. Dingus will try again.', '<span translate="no">Spotify</span> не отвечает. Dingus попробует ещё раз.'), odd: T2('It sent something Dingus doesn’t understand.', 'Пришёл непонятный ответ.') })[SW.st] || '';
  return hbTog('sw-on', on, T2('Recently played, from Spotify', 'Недавно играло в <span translate="no">Spotify</span>'), T2('Your last songs, privately. Needs Premium and about 5 minutes to set up.', 'Последние песни, приватно. Нужен <span translate="no">Premium</span> и около 5 минут на настройку.')) + (!on ? '' : `<div class="ppb"><p class="note-s">${T2('Spotify’s rules only let Dingus show this list, not keep it or count it. For statistics, use your history file above.', 'Правила <span translate="no">Spotify</span> разрешают только показывать этот список, а не хранить и считать. Для статистики используй файл с историей выше.')}</p>` +
    (swIn() ? `<p class="note-s" role="status">${T2('Signed in. Spotify will ask you to sign in again by ', 'Вход выполнен. Войти снова нужно будет до ')}<span class="num">${V.ddmm(d)}/${d.slice(0, 4)}</span>.</p><button class="btn" data-act="sw-off">${T2('Disconnect and delete the sign-in', 'Отключить и удалить вход')}</button>`
      : hbOl([T2('Open ', 'Открой ') + hbLink('https://developer.spotify.com/dashboard', 'developer.spotify.com/dashboard') + T2(', sign in and press <b>Create app</b>. Any name will do.', ', войди и нажми <b translate="no">Create app</b>. Название любое.'), T2('For Redirect URI, paste exactly:', 'В поле <span translate="no">Redirect URI</span> вставь точно:') + `<br><code translate="no">${esc(back)}</code>`, T2('Tick <b>Web API</b> and save.', 'Отметь <b translate="no">Web API</b> и сохрани.'), T2('Copy the <b>Client ID</b> and paste it here. Leave the Client secret where it is: Dingus never needs it.', 'Скопируй <b translate="no">Client ID</b> и вставь сюда. <span translate="no">Client secret</span> никому не нужен, и Dingus тоже.')]) +
        `<label class="lb" for="sw-id" translate="no">Client ID</label><div class="hobu"><input class="tin tsm" id="sw-id" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="64" value="${esc(id)}"><button class="btn pri" data-act="sw-go">${T2('Sign in', 'Войти')}</button></div>${SW.bad ? `<p class="lkerr" role="alert">${T2('A Client ID is 32 letters and numbers. Copy it again.', '<span translate="no">Client ID</span> состоит из 32 букв и цифр. Скопируй его ещё раз.')}</p>` : ''}`) + (say ? `<p class="note-s" role="status">${say}</p>` : '') + '</div>');
}
function swAct(act) {
  if (act === 'sw-go') { const id = HB.spId(($('#sw-id') || {}).value); SW.bad = !id; if (!id) renderSheet(); else { swSave({ id }); swGo(id).catch(() => toast(T2('This browser can’t do that', 'Этот браузер так не умеет'))); } }
  else if (act === 'sw-off') { swForget(); renderSheet(); if (S.view === 'life') scheduleRender(); toast(T2('Disconnected and deleted from this browser', 'Отключено и удалено из браузера')); }
  else return false; return true;
}
function swForget() { const { on, id } = swRead(); SW.c = { on, id }; try { localStorage.setItem('dingus.sp', JSON.stringify(SW.c)); } catch (_) {} Object.assign(SW, { L: null, at: 0, wait: 0, st: '' }); }
function swChange(t) { if (t.id !== 'sw-on') return false; if (!t.checked) swForget(); swSave({ on: t.checked }); SW.bad = false; renderSheet(); if (S.view === 'life') scheduleRender(); return true; }
