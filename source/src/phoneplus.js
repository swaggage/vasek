/* =====================================================================================================
   Extras on this phone: honest focus, the short-video counter, what's playing in Spotify, steps (steps.js) and weather
   where you are (weather.js). Then the shortcuts behind a long press on the icon. The extras are all off until
   switched on in Settings, and need phone build 26 or newer: natHas('extras') is false on anything older and on the
   laptop, and then none of this shows. The switches and the numbers live on the phone (Extras.java), not in the account.
   - Honest focus asks the phone which apps were in front between a session's start and end. Android already keeps that
     record, so nothing runs during the session. The answer is only held until Dingus closes.
   - S.focus.began and .end are when the focus part really started and ended, and .gaps its pauses: startedAt moves when you resume.
   ===================================================================================================== */
Object.assign(S, { pp: null, ppSig: '', hf: null, pk: null });
const PPAPPS = [['tiktok', 'TikTok'], ['reels', 'Reels'], ['shorts', 'Shorts']];
function ppTake(r) {
  const sig = JSON.stringify(r); if (!r || !r.focus || sig === S.ppSig) return;
  S.pp = r; S.ppSig = sig; phonePast(); // Phone time's past days wait for the Honest focus switch
  if (S.sheet === 'settings') renderSheet(); if (swOn()) mscDrawn(); // the song on the Music card
}
async function ppRead() {
  if (!natHas('extras')) return;
  stepsRead(); pkRead();
  try { ppTake(await nat('extras')); } catch (_) { return; }
  hfLook();
}
setTimeout(ppRead, 0); // after sleep.js, which knows whether this is the phone
setTimeout(pkRead, 3000); // your settings are here by then, so it knows the language
document.addEventListener('visibilitychange', () => { if (!document.hidden) ppRead(); });
beat(() => { if (S.sheet === 'settings') ppRead(); }, 5000); // back from Android's settings, or a new song

/* ---------- honest focus ---------- */
function hfGap(f, now) { if (f.pausedAt && !f.end) (f.gaps = f.gaps || []).push({ s: f.pausedAt, e: now }); }
function hfLook() { const f = S.focus, st = fstate(f); if (st && st.phase !== 'work') hfDone(f); } // it ended while Dingus was closed
async function hfDone(f) { // the focus part of a session is over
  if (!f.end) f.end = f.mode === 'flow' ? Date.now() : Math.min(Date.now(), f.startedAt + f.work * 60000); // kept, because pausing or skipping the break moves startedAt
  awFocus(f); // which apps were in front on the laptop (laptop.js)
  if (!S.pp || !S.pp.focus.on || (S.hf && S.hf.id === f.id) || Date.now() - f.end > 864e5) return; // Android forgets old records, and "no other apps" would be wrong
  const from = f.began || f.startedAt, to = f.end, pauses = f.gaps || [];
  const mins = Math.round((to - from - pauses.reduce((a, g) => a + g.e - g.s, 0)) / 60000);
  if (mins < 1) return;
  const h = S.hf = { id: f.id, mins, apps: null };
  try { const r = await nat('focusApps', { from, to, pauses }); if (r && r.allowed) h.apps = r.apps || []; } catch (_) {}
  if (S.view === 'focus') scheduleRender();
}
function hfHTML() {
  const h = S.hf, st = fstate(S.focus);
  if (!h || !h.apps || (st && st.phase === 'work')) return '';
  const L = h.apps.filter(a => a.ms >= 30000), more = L.slice(4);
  const row = (n, ms) => `<li><b translate="no">${esc(n)}</b><span class="num">${hm(ptMin(ms))}</span></li>`;
  return `<div class="hfoc"><h2>${T2('Honest focus', 'Честный фокус')}</h2><p>${L.length ? T2(`Other apps open during your ${hm(h.mins)}:`, `Другие приложения за ${hm(h.mins)} фокуса:`) : T2(`No other apps during your ${hm(h.mins)}.`, `За ${hm(h.mins)} фокуса других приложений не было.`)}</p>` +
    (L.length ? `<ul>${L.slice(0, 4).map(a => row(a.n, a.ms)).join('')}${more.length ? `<li><b>${T2('Others', 'Остальные')}</b><span class="num">${hm(ptMin(more.reduce((s, a) => s + a.ms, 0)))}</span></li>` : ''}</ul>` : '') + '</div>';
}

/* ---------- Settings ---------- */
const ppTog = (k, on, b, s) => `<label class="tog"><input type="checkbox" id="pp-${k}"${on ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>${b}</b><small>${s}</small></span></label>`;
const ppBtn = (v, t) => `<button class="btn" data-act="pp-open" data-v="${v}">${t}</button>`;
const ppSteps = L => `<ol class="ptsteps">${L.map(x => `<li>${x}</li>`).join('')}</ol>`;
const ppInfo = () => `<button class="btn" data-act="pt-info">${T2('Open Dingus app info', 'Открыть сведения о Dingus')}</button>`;
const ppBlocked = again => `<div class="ptrs"><b>${T2('Does Android say “Restricted setting”?', 'Android пишет «Ограниченная настройка»?')}</b>` +
  `<p>${T2('It does that for apps installed from a file, until you allow it once. Close that message, tap <b>Open Dingus app info</b>, tap <b>⋮</b> in the top right, choose <b>Allow restricted settings</b> and confirm.', 'Так бывает с приложениями, установленными из файла, пока ты один раз не разрешишь. Закрой это сообщение, нажми <b>Открыть сведения о Dingus</b>, затем <b>⋮</b> вверху справа, выбери <b>Разрешить доступ к настройкам</b> и подтверди.')} ${again}</p>${ppInfo()}` +
  `<p>${T2('No such choice under ⋮? It only appears after Android has shown that message once.', 'В меню ⋮ этого нет? Пункт появляется только после того, как Android один раз покажет это сообщение.')}</p></div>`;
function ppSetHTML() {
  const P = S.pp; if (!P || !natHas('extras')) return '';
  const F = P.focus, C = P.scroll, M = P.spotify;
  let h = `<div class="fld ppx"><span class="lb">${T2('Extras on this phone', 'Дополнительно на этом телефоне')}</span><p class="note-s">${stNat('status') || wxNat() ? T2('All off until you switch them on. What the first three notice stays on this phone.', 'Всё выключено, пока ты не включишь. То, что замечают первые три, остаётся на этом телефоне.') : T2('All off until you switch them on. What they notice stays on this phone.', 'Всё выключено, пока ты не включишь. То, что они замечают, остаётся на этом телефоне.')}</p>`;

  h += ppTog('focus', F.on, T2('Honest focus', 'Честный фокус'), T2('After a focus session, see which other apps you had open and for how long. It never blocks anything or pops up. It also lets Phone time show the apps for past days, which are saved with your phone time.', 'После сеанса фокуса видно, какие ещё приложения были открыты и сколько времени. Ничего не блокирует и не всплывает. А ещё «Время в телефоне» покажет приложения за прошлые дни: они сохраняются вместе с ним.'));
  if (F.on && !F.allowed) h += `<div class="ppb"><p class="note-s">${T2('It reads Android’s own record of open apps, which needs <b>Usage access</b>: tap the button, find <b>Dingus</b> and switch it on.', 'Он читает запись Android об открытых приложениях. Для этого нужен <b>доступ к истории использования</b>: нажми кнопку, найди <b>Dingus</b> и включи.')}</p>` +
    `<button class="btn" data-act="pt-allow">${T2('Open Usage access', 'Открыть доступ')}</button>${ppBlocked(T2('Then tap <b>Open Usage access</b> again.', 'Потом снова нажми <b>Открыть доступ</b>.'))}</div>`;

  h += ppTog('scroll', C.on, T2('Count short videos', 'Считать короткие видео'), T2('Counts your swipes in TikTok, Instagram Reels and YouTube Shorts. It can’t read your screen.', 'Считает, сколько раз ты листаешь видео в TikTok, Instagram Reels и YouTube Shorts. Читать экран он не может.'));
  if (C.on && !C.allowed) h += '<div class="ppb">' + ppSteps([
    T2('Tap <b>Open Accessibility</b>.', 'Нажми <b>Открыть спец. возможности</b>.'),
    T2('Tap <b>Installed apps</b>, then <b>Dingus short-video counter</b>.', 'Нажми <b>Установленные приложения</b>, затем <b>Счётчик коротких видео Dingus</b>.'),
    T2('Switch it on, confirm, and come back here.', 'Включи, подтверди и вернись сюда.')]) + ppBtn('access', T2('Open Accessibility', 'Открыть спец. возможности')) +
    ppBlocked(T2('Then start again from step 1.', 'Потом начни снова с шага 1.')) +
    `<p class="note-s">${T2('Android shows a strong warning for any app that asks for this, and it can sound like Dingus sees everything. Dingus only asks to be told that something scrolled in those three apps. Some banking apps refuse to open while a switch like this is on. If yours does, turn this off.', 'Android показывает строгое предупреждение для любого такого приложения, и может показаться, что Dingus видит всё. Dingus просит только сообщать, что в этих трёх приложениях что-то прокрутили. Некоторые банковские приложения не открываются, пока включён такой переключатель. Если это случится, выключи счётчик.')}</p></div>`;
  if (C.on && C.allowed) { const D = C.today || {}, seen = D.seen || {}, any = PPAPPS.some(([k]) => D[k] || seen[k]);
    h += `<div class="ppb"><div class="ptstats">${PPAPPS.map(([k, n]) => `<div><b class="num">${D[k] || 0}</b><span translate="no">${n}</span></div>`).join('')}</div>` +
      `<p class="note-s">${any ? T2('Swipes today. An estimate: Dingus leaves out anything it isn’t sure was a swipe to another video.', 'Сколько раз ты листал сегодня. Это оценка: если Dingus не уверен, что это было новое видео, он не считает.') : T2('Nothing yet today. Swipe through a few videos, then look here again.', 'Сегодня пока ничего. Полистай видео и загляни сюда снова.')}</p></div>`; }

  h += ppTog('spotify', M.on, T2('What’s playing in Spotify', 'Что играет в Spotify'), T2('Dingus picks up the song from the Spotify app on this phone. No sign-in.', 'Dingus узнаёт песню от приложения Spotify на этом телефоне. Входить в аккаунт не нужно.'));
  if (M.on) { const N = M.now;
    h += '<div class="ppb">' + (N && N.track ? `<div class="ppnow"><small>${N.playing ? T2('Playing', 'Играет') : N.playing === false ? T2('Paused', 'Пауза') : T2('Last heard', 'Последнее')}</small><b translate="no">${esc(N.track)}</b>${N.artist || N.album ? `<span translate="no">${esc(N.artist || N.album)}</span>` : ''}</div>`
      : !M.installed ? `<p class="note-s">${T2('Spotify isn’t on this phone.', 'На этом телефоне нет Spotify.')}</p>`
      : ppSteps([T2('Tap <b>Open Spotify</b>, then go to its <b>Settings</b>.', 'Нажми <b>Открыть Spotify</b> и зайди в его <b>настройки</b>.'),
        T2('Under <b>Playback</b>, switch on <b>Device Broadcast Status</b>.', 'В разделе <b>«Воспроизведение»</b> включи трансляцию статуса (<span translate="no">Device Broadcast Status</span>).'),
        T2('Play a song and come back here.', 'Включи песню и вернись сюда.')]) + ppBtn('spotify', T2('Open Spotify', 'Открыть Spotify'))) +
      `<p class="note-s">${T2('It only hears Spotify while Dingus is running, so a song may be missed when Dingus is fully closed. Nothing is saved.', 'Он слышит Spotify, только пока Dingus запущен, поэтому при закрытом Dingus песня может пропасть. Ничего не сохраняется.')}</p></div>`; }
  return h + wxSetHTML() + stepsTogs() + '</div>' + pkHTML();
}

/* ---------- the icon's shortcuts ---------- */
// The phone keeps which ones (IconShortcuts.java). Android shows four at most
const PKN = { add: ['Quick add', 'Добавить'], inbox: ['Inbox', 'Черновики'], weather: ['Weather', 'Погода'], spend: ['Log spending', 'Записать трату'], focus: ['Focus', 'Фокус'], alarm: ['New alarm', 'Будильник'] };
const pkHas = () => NATIVE && !!Capacitor.PluginHeaders && natHas('setShortcuts');
function pkTake(r) { if (!r || !Array.isArray(r.picks) || !Array.isArray(r.all)) return; const was = JSON.stringify(S.pk); S.pk = r; if (JSON.stringify(r) !== was && S.sheet === 'settings') renderSheet(); }
async function pkRead() {
  if (!pkHas()) return;
  try { pkTake(await nat('getShortcuts')); if (S.pk && S.settingsLoaded && !!S.pk.ru !== RUON) pkTake(await nat('setShortcuts', { ru: RUON })); } catch (_) {} // their names follow Dingus's language
}
function pkHTML() {
  const C = S.pk; if (!C || !pkHas()) return '';
  return `<div class="fld pkp"><span class="lb">${T2('Shortcuts on the Dingus icon', 'Быстрые действия на значке Dingus')}</span><p class="note-s">${T2(`Hold the icon on your home screen to see them. Choose up to ${C.most}.`, `Удерживай значок на главном экране, чтобы их увидеть. Можно выбрать до ${C.most}.`)}</p>` +
    `<div class="towns" role="group">${C.all.filter(k => PKN[k]).map(k => `<button class="chip" data-act="pk-pick" data-v="${k}" aria-pressed="${C.picks.includes(k)}">${T2(...PKN[k])}</button>`).join('')}</div>` +
    `<p class="note-s">${T2('Did you drag one onto your home screen with an older Dingus? That copy turns grey after this update. Remove it, then hold the Dingus icon and drag the new one out. Copies you make from now on keep working, even if you change your choice here.', 'Если действие было вынесено на главный экран в старой версии Dingus, после обновления эта копия станет серой. Удали её, затем удерживай значок Dingus и вынеси новую. Копии, сделанные теперь, будут работать, даже если поменять выбор здесь.')}</p></div>`;
}
function pkPick(k) {
  const C = S.pk; if (!C) return; const has = C.picks.includes(k);
  if (!has && C.picks.length >= C.most) { toast(T2('Android shows four at most. Tap one to take it off first', 'Android показывает не больше четырёх. Сначала убери одно')); return; }
  nat('setShortcuts', { picks: C.all.filter(x => x === k ? !has : C.picks.includes(x)), ru: RUON }).then(pkTake).catch(() => toast(T2('Couldn’t change that. Try again.', 'Не получилось. Попробуй ещё раз.')));
}
function ppChange(t) {
  if (!/^pp-(focus|scroll|spotify)$/.test(t.id || '') || !S.pp) return false;
  const what = t.id.slice(3), on = t.checked;
  nat('setExtra', { what, on }).then(r => { ppTake(r); if (!on && what === 'scroll') toast(T2('Turned off, and its counts are deleted', 'Выключено, числа удалены')); })
    .catch(() => { renderSheet(); toast(T2('Couldn’t change that. Try again.', 'Не получилось. Попробуй ещё раз.')); });
  return true;
}
function ppAct(act, v) {
  if (act === 'pk-pick') { pkPick(v); return true; }
  if (act !== 'pp-open') return false;
  nat('openSettings', { what: v }).catch(() => {});
  return true;
}
