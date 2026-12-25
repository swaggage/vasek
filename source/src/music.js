/* =====================================================================================================
   THE MUSIC CARD, on Home and in Review, and its screen: Recent and Top tracks. Off until it's switched on (spotify.js, swOn).
   Where the songs come from, best first:
     live   Spotify's web service, in a browser
     saved  its last answer, when it can't be asked just now. It's gone when the page closes or Premium ends, unless `keep` is on (spotify.js)
     own    your own history: Spotify's file or ListenBrainz (hobby.js). It works without Premium, and on the phone
     and in the phone app, what's playing now (phoneplus.js).
   The two kinds are never mixed in one list. Spotify's rules: say where it came from, link every song back to Spotify, show covers
   whole with nothing on top, and count nothing. Names come from outside, so they're only ever drawn as text.
   ===================================================================================================== */
S.msc = { tab: 'recent', p: 'medium_term' };
const MSCP = { short_term: ['4 weeks', '4 недели', 'the last 4 weeks or so', 'примерно за 4 недели'], medium_term: ['6 months', '6 месяцев', 'the last 6 months or so', 'примерно за полгода'], long_term: ['1 year', '1 год', 'about the last year', 'примерно за год'] };
const mscBad = new Set(); // covers that didn't load, so they aren't tried again on every redraw
document.addEventListener('error', e => { const t = e.target; if (t && t.tagName === 'IMG' && t.closest('.msart')) { mscBad.add(t.getAttribute('src')); t.remove(); } }, true);
const mscNow = () => { const M = NATIVE && S.pp && S.pp.spotify; return M && M.on && M.now && M.now.track ? M.now : null; };
const mscOwn = () => hbOn('lb') || hbOn('sp') ? hbMusic() : [];
function mscFrom(k) { // { L, src, at } for one list, or null when there's nothing to show
  const d = NATIVE ? null : swLists()[k], has = d && d.L.length; if (d && !swIssue()) return Object.assign({ src: 'live' }, d);
  if (k !== 'recent') { if (has) return Object.assign({ src: 'saved' }, d); const L = HB.songs(mscOwn(), 50); return L.length ? { L, src: 'own' } : null; }
  const L = mscOwn().slice(-50).reverse(); // newer than the saved copy, once Spotify has stopped answering? Then that's more useful
  return has && !(L.length && L[0].t > d.L[0].t) ? Object.assign({ src: 'saved' }, d) : L.length ? { L, src: 'own' } : null;
}
function mscAgo(t) {
  const m = Math.max(0, Math.floor(Date.now() / 60000 - t / 60)), d = hbDay(t), td = todayStr();
  return m < 1 ? T2('just now', 'только что') : m < 60 ? T2(`${m} min ago`, `${m} мин назад`) : m < 720 || d === td ? T2(`${Math.floor(m / 60)} h ago`, `${Math.floor(m / 60)} ч назад`) : d === V.addDays(td, -1) ? T2('yesterday', 'вчера') : SWDAY(t * 1000);
}
const mscArt = (x, big) => `<span class="msart${big ? ' big' : ''}" aria-hidden="true">${ico('music')}${x.i && !mscBad.has(x.i) ? `<img src="${esc(x.i)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ''}</span>`;
const mscName = x => `<b>${esc(x.n)}</b>${x.a ? `<small>${esc(x.a)}</small>` : ''}`;
const OUTI = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5h5v5M19 5l-8 8M10 6H7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-3"/></svg>';
const mscOut = x => x.u ? `<a class="ib" data-act="msc-out" href="${esc(x.u)}" target="_blank" rel="noopener noreferrer" aria-label="${T2('Open in Spotify: ', 'Открыть в Spotify: ')}${esc(x.n)}">${OUTI}</a>` : '';
const mscSrc = f => f.src === 'own' ? T2('Your history', 'Твоя история') : '<span translate="no">Spotify</span>';

/* ---------- what's in the way, and what still works ---------- */
const mscBtn = (act, t, pri, v) => `<button class="btn${pri ? ' pri' : ''}" data-act="${act}"${v ? ` data-v="${v}"` : ''}>${t}</button>`;
function mscWays() { // songs without Spotify's web service, each only while it isn't on yet
  const file = !hbMeta('sp').to || !hbOn('sp'), ext = natHas('extras'), now = ext && !(S.pp && S.pp.spotify && S.pp.spotify.on);
  return (file ? mscBtn('msc-file', T2('Add your Spotify history file', 'Добавить файл с историей')) : `<p class="note-s">${T2('Your history file is added.', 'Файл с историей добавлен.')}</p>`) +
    (now ? mscBtn('msc-phone', T2('Show what’s playing on this phone', 'Показывать, что играет на телефоне')) : ext ? `<p class="note-s">${T2('What’s playing on this phone is on.', 'Песня с этого телефона показывается.')}</p>` : '');
}
function mscNote(k, f) { // { t: one line, b: its button, more: the rest, on the screen only }
  const c = NATIVE ? '' : k !== 'recent' && !swIssue() && SW.top ? SW.top : swIssue(), saved = f && f.src === 'saved', re = mscBtn('sw-re', T2('Reconnect Spotify', 'Подключить <span translate="no">Spotify</span> снова'), true);
  if (c === 'prem') return { t: saved ? T2('Spotify Premium required for live sync — showing saved tracks', 'Для обновления нужен <span translate="no">Spotify Premium</span>. Показываю сохранённые песни') : swSay('prem'),
    more: `<p>${T2('Spotify only answers apps whose owner has Premium. These still work without it:', '<span translate="no">Spotify</span> отвечает только приложениям, у владельца которых есть <span translate="no">Premium</span>. Без него работает вот что:')}</p>${mscWays()}${natHas('extras') ? '' : `<p>${T2('In the phone app, the card can also show what’s playing on the phone.', 'В приложении на телефоне карточка может показывать и то, что на нём играет.')}</p>`}<p>${T2('Dingus looks again once a day. Have you still got Premium? Press Refresh, or check that your app in Spotify’s dashboard belongs to that account.', 'Dingus проверяет раз в день. <span translate="no">Premium</span> ещё есть? Нажми «Обновить» или проверь, что приложение в панели <span translate="no">Spotify</span> создано с этого аккаунта.')}</p>` };
  if (c === 'again' || c === 'scope') return { t: swSay(c), b: re };
  if (c === 'setup') return f ? null : { t: T2('Connect Spotify to see your songs here.', 'Подключи <span translate="no">Spotify</span>, чтобы увидеть здесь свои песни.'), b: mscBtn('hob-open', T2('Set it up', 'Настроить'), true) };
  if (c) return { t: swSay(c) + (saved ? ' ' + T2('Showing saved tracks.', 'Показываю сохранённые песни.') : ''), b: c === 'no' ? mscBtn('hob-open', T2('Check the settings', 'Проверить настройки')) : '' };
  if (swIn() && HB.spSoon(SW.c.at, Date.now())) return { t: T2(`Spotify will ask you to sign in again by ${SWDAY(HB.spEnds(SW.c.at))}. Doing it now takes a moment.`, `До ${SWDAY(HB.spEnds(SW.c.at))} нужно будет снова войти в <span translate="no">Spotify</span>. Это недолго.`), b: mscBtn('sw-re', T2('Sign in again', 'Войти ещё раз')) };
  if (swIn() && !f && navigator.onLine === false) return { t: T2('You’re offline. Your songs show up once you’re connected.', 'Нет интернета. Песни появятся, когда он будет.') };
  if (NATIVE && !f && !mscNow()) return { t: T2('Nothing to show on this phone yet.', 'На этом телефоне пока нечего показать.'), b: mscWays() };
  return null;
}

/* ---------- the card ---------- */
function mscCard(cls) {
  if (!swOn()) return ''; setTimeout(() => swLook(['recent', 'medium_term']), 0);
  const f = mscFrom('recent'), t = mscFrom('medium_term'), now = mscNow(), x = now ? { n: now.track, a: now.artist || now.album || '' } : f && f.L[0], N = mscNote('recent', f), T = t ? t.L.slice(0, 3) : [];
  const when = now ? (now.playing ? T2('Playing on this phone', 'Играет на телефоне') : now.playing === false ? T2('Paused on this phone', 'На паузе на телефоне') : T2('Last heard on this phone', 'Последнее на телефоне')) : x ? T2('Played ', 'Играло ') + mscAgo(x.t) : '';
  return `<section class="${cls} msc" data-act="msc-open"><div class="hc-h"><h2>${T2('Music', 'Музыка')}</h2><span class="cn">${f || t ? mscSrc(f || t) : ''}</span><button class="lnk" data-act="msc-open">${T2('Open', 'Открыть')}</button></div>` +
    (x ? `<div class="msh"><button class="msb" data-act="msc-open" data-v="recent">${mscArt(x, true)}<span class="mst"><em>${when}</em><span translate="no">${mscName(x)}</span></span></button>${mscOut(x)}</div>` : N ? '' : `<p class="hc-e">${SW.busy || !f ? T2('Asking Spotify for your songs…', 'Спрашиваю <span translate="no">Spotify</span> о твоих песнях…') : T2('Nothing played yet. Your songs show up here.', 'Пока ничего не играло. Песни появятся здесь.')}</p>`) +
    (T.length ? `<h3>${t.src === 'own' ? T2('Most played lately', 'Чаще всего в последнее время') : T2('Top tracks, 6 months', 'Любимые песни за полгода')}</h3><ol class="swl">${T.map((x, i) => `<li><button class="msb" data-act="msc-open" data-v="top"><span class="msn num">${i + 1}</span>${mscArt(x)}<span class="mst" translate="no">${mscName(x)}</span></button>${mscOut(x)}</li>`).join('')}</ol>` : '') +
    (N ? `<div class="msnote" role="status"><p>${N.t}</p>${N.b || ''}</div>` : '') + '</section>';
}
function mscDrawn() { if (S.view === 'home' || S.view === 'life') scheduleRender(); if (S.sheet === 'music') renderSheet(); }

/* ---------- its screen ---------- */
function mscOpen(tab) { if (tab === 'top' || tab === 'recent') S.msc.tab = tab; openSheet('music'); }
const mscKey = () => S.msc.tab === 'top' ? S.msc.p : 'recent';
function mscRow(x, i, top) {
  const own = x.k ? `<small class="num">${T2(x.k + '×', x.k + '×')}</small>` : '', body = (top ? `<span class="msn num">${i + 1}</span>` : '') + mscArt(x) + `<span class="mst" translate="no">${mscName(x)}</span>` + (top ? own : `<span class="num mstm">${hhmm(x.t * 1000)}</span>`);
  return `<li>${x.u ? `<a class="msb" href="${esc(x.u)}" target="_blank" rel="noopener noreferrer">${body}${OUTI}</a>` : `<span class="msb">${body}</span>`}</li>`;
}
function mscHTML() {
  setTimeout(() => swLook([mscKey()]), 0);
  const M = S.msc, top = M.tab === 'top', k = mscKey(), f = mscFrom(k), N = mscNote(k, f), now = !top && mscNow(), L = f ? f.L : [], seg = (act, v, l, on) => `<button data-act="${act}" data-v="${v}" aria-pressed="${on}">${l}</button>`;
  let h = `<div class="sh-h"><h2 id="shTitle">${T2('Music', 'Музыка')}</h2>${xBtn}</div><div class="seg mstab" role="group" aria-label="${T2('What to show', 'Что показать')}">${seg('msc-tab', 'recent', T2('Recent', 'Недавние'), !top)}${seg('msc-tab', 'top', T2('Top tracks', 'Любимые'), top)}</div>`;
  if (top && !(f && f.src === 'own') && !NATIVE) h += `<div class="seg msper" role="group" aria-label="${T2('Over how long', 'За какое время')}">${Object.keys(MSCP).map(p => seg('msc-per', p, T2(MSCP[p][0], MSCP[p][1]), p === M.p)).join('')}</div>`;
  if (N) h += `<div class="ptrs msnote" role="status"><b>${N.t}</b>${N.more || ''}${N.b || ''}</div>`;
  if (now) h += `<div class="ppnow"><small>${now.playing ? T2('Playing on this phone', 'Играет на телефоне') : now.playing === false ? T2('Paused on this phone', 'На паузе на телефоне') : T2('Last heard on this phone', 'Последнее на телефоне')}</small><b translate="no">${esc(now.track)}</b>${now.artist || now.album ? `<span translate="no">${esc(now.artist || now.album)}</span>` : ''}</div>`;
  const what = !f ? '' : f.src === 'own' ? (top ? T2('Your most played songs in the last four months, from your own history.', 'Самые частые песни за последние четыре месяца, из твоей истории.') : T2('From your own history.', 'Из твоей истории.'))
    : (top ? T2(`Spotify’s own list for ${MSCP[k][2]}.`, `Список самого <span translate="no">Spotify</span> ${MSCP[k][3]}.`) : T2('From Spotify.', 'Из <span translate="no">Spotify</span>.')) + ' ' + (f.src === 'saved' ? T2('Saved ', 'Сохранено ') : T2('Checked ', 'Проверено ')) + `<span class="num">${clockAt(f.at)}</span>.`;
  if (what || swIn()) h += `<div class="msbar"><p class="note-s">${what}</p>${swIn() ? `<button class="btn" data-act="msc-now"${SW.busy ? ' disabled' : ''}>${SW.busy ? T2('Asking…', 'Спрашиваю…') : T2('Refresh', 'Обновить')}</button>` : ''}</div>`;
  if (L.length && top) h += `<ol class="swl">${L.map((x, i) => mscRow(x, i, true)).join('')}</ol>`;
  else if (L.length) { let d = ''; const td = todayStr(); h += L.map((x, i) => { const y = hbDay(x.t), head = y === d ? '' : `${d ? '</ul>' : ''}<h3 class="sh-3">${y === td ? T2('Today', 'Сегодня') : y === V.addDays(td, -1) ? T2('Yesterday', 'Вчера') : V.DAY_LONG[V.weekday(y)] + ' <span class="num">' + SWDAY(x.t * 1000) + '</span>'}</h3><ul class="swl">`; d = y; return head + mscRow(x, i); }).join('') + '</ul>'; }
  else if (SW.busy) h += `<p class="muted ldrow">${LOADER}${T2('Asking Spotify…', 'Спрашиваю <span translate="no">Spotify</span>…')}</p>`;
  else if (NATIVE && !N) h += `<p class="note-s">${T2('With your own history here too, this becomes a list.', 'Добавь свою историю, и здесь появится список.')}</p>${hbMeta('sp').to && hbOn('sp') ? '' : `<div class="row2">${mscWays()}</div>`}`;
  else if (!N || f) h += `<div class="msnone"><span class="mscat" aria-hidden="true">${mscCat()}</span><b>${T2('Nothing here yet', 'Пока пусто')}</b><p>${top ? T2('Spotify makes this list once you’ve listened for a while.', '<span translate="no">Spotify</span> составит этот список, когда ты послушаешь побольше.') : T2('Play a song, then come back and press Refresh.', 'Включи песню, вернись и нажми «Обновить».')}</p></div>`;
  if (f && f.src !== 'own' && L.length) h += `<p class="note-s">${top ? T2('Tap a song to open it in Spotify.', 'Нажми на песню, чтобы открыть её в <span translate="no">Spotify</span>.') : (L.length < 50 ? T2(`That’s everything Spotify gave: ${plural(L.length, 'song')}. It never gives more than the last 50.`, `Это всё, что дал <span translate="no">Spotify</span>: ${ruN(L.length, ...HBWORD.song)}. Больше 50 последних он не показывает.`) : T2('Spotify only gives the last 50 songs.', '<span translate="no">Spotify</span> показывает только 50 последних песен.')) + ' ' + T2('Podcasts aren’t included.', 'Подкасты сюда не входят.')}</p>`;
  return h + `<div class="sh-f"><button class="btn" data-act="hob-open">${T2('Music settings', 'Настройки музыки')}</button></div>`;
}
const mscCat = () => beastSVG(petBeast()).replace(/<\/g><\/svg>$/, HBPHONES + '</g></svg>'); // wearing headphones, as in Review
function mscAct(act, v) {
  switch (act) {
    case 'msc-open': mscOpen(v); break;
    case 'msc-out': break; // a link on the card: it opens Spotify and nothing else
    case 'msc-tab': S.msc.tab = v === 'top' ? 'top' : 'recent'; renderSheet(); $('#sheet').scrollTop = 0; break;
    case 'msc-per': if (MSCP[v]) S.msc.p = v; renderSheet(); break;
    case 'msc-now': if (navigator.onLine === false) toast(T2('You need to be online for that', 'Для этого нужен интернет')); else if (SW.c.until > Date.now()) toast(T2('Spotify asked Dingus to wait until ', 'Spotify просит подождать до ') + clockAt(SW.c.until)); else swLook([mscKey()], true); break;
    case 'msc-file': if (!hbOn('sp')) hbSet('sp', { on: true }); hobbyWake(); hbImpOpen('sp'); break;
    case 'msc-phone': openSheet('settings'); setTimeout(() => { const e = $('#sheet .ppx'); if (e) e.scrollIntoView({ block: 'start' }); }, 80); break;
    default: return false;
  }
  return true;
}
