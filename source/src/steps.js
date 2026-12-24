/* =====================================================================================================
   STEPS: today, the last 7 days and when they were last synced, on the laptop too
   Saved as one small document a day at data/users/<uid>/steps/days/<YYYY-MM-DD>: { date, count, source, updatedAt }.
   Only the phone can count them (Health Connect, see "Steps" in source/README.md). Everything else just listens to those
   documents, so nothing here asks again and again.
   ===================================================================================================== */
const STP = { days: null };
S.steps = {};
function stepsConnect(db, uid) {
  try { STP.days = db.doc('data/users/' + uid + '/steps').collection('days'); } catch (_) { return; }
  const from = V.addDays(todayStr(), -13), c = STP.days.since ? STP.days.since('date', from) : STP.days; // two weeks: this one and the one before, to compare
  listen(c, s => { if (notHere(s)) return; const m = {}; for (const d of s.docs) { const x = stepOk(d.id, d.data()); if (x) m[x.date] = x; } S.steps = m; if (S.view === 'home' || S.view === 'life') scheduleRender(); if (S.sheet === 'steps') renderSheet(); });
}
function stepOk(id, x) { return x && x.date === id && DR.check({ t: 'x', s: 'paste', d: id, at: 0 }).d && Number.isInteger(x.count) && x.count >= 0 && x.count <= 300000 ? { date: id, count: x.count, source: x.source === 'health-connect' ? x.source : 'other', updatedAt: num0(x.updatedAt) } : null; }
const stepWeek = (end = todayStr()) => Array.from({ length: 7 }, (_, i) => { const d = V.addDays(end, i - 6), x = S.steps[d]; return { d, n: x ? x.count : null }; });
const stepsHave = () => stepWeek().some(x => x.n != null);
const stepsLast = () => Math.max(0, ...Object.values(S.steps).map(x => x.updatedAt));
const nfmt = n => n.toLocaleString(RUON ? 'ru-RU' : 'en-GB');
const stepAvg = L => { const K = L.filter(x => x.n != null); return K.length ? Math.round(K.reduce((a, x) => a + x.n, 0) / K.length) : null; };
function stepsWhen() { const t = stepsLast(); return t ? T2('Last synced ', 'Обновлено ') + clockAt(t) : T2('Not synced yet', 'Ещё не обновлялось'); }
function stepBars(L, big) {
  const mx = Math.max(1000, ...L.map(x => x.n || 0));
  return `<span class="stb${big ? ' big' : ''}" aria-hidden="true">${L.map(x => `<span class="${x.d === todayStr() ? 'td' : ''}${x.n == null ? ' no' : ''}">${big ? `<em class="num">${x.n == null ? '' : x.n >= 1000 ? (x.n / 1000).toFixed(x.n >= 9950 ? 0 : 1).replace('.', RUON ? ',' : '.') + T2('k', ' т') : x.n}</em>` : ''}<i style="height:${x.n ? Math.max(5, Math.round(x.n / mx * 100)) : 0}%"></i>${big ? `<small>${V.DAY_SHORT[V.weekday(x.d)].slice(0, 2)}</small>` : ''}</span>`).join('')}</span>`;
}
function stepsTile() {
  if (!stepsHave()) return ''; const L = stepWeek(), t = L[6].n;
  return `<button class="hc half ht" data-act="stp-open" style="${tone(COLORS.sage)}"><span class="ht-h"><span class="cap">${hico('shoe')}</span><b>${T2('Steps', 'Шаги')}</b></span><span class="ht-n num">${t == null ? '–' : nfmt(t)}</span><span class="ht-l">${T2('steps today', 'шагов сегодня')}</span>${stepBars(L)}<span class="ht-s">${stepsWhen()}</span></button>`;
}
function stepsHTML() {
  const L = stepWeek(), a = stepAvg(L), b = stepAvg(stepWeek(V.addDays(todayStr(), -7))), t = L[6].n;
  let h = `<div class="sh-h"><h2 id="shTitle">${T2('Steps', 'Шаги')}</h2>${xBtn}</div>`;
  if (!stepsHave()) h += `<p class="sub">${T2('No steps yet. They come from your phone, once a version of the phone app with the step counter is installed and you switch it on.', 'Шагов пока нет. Они приходят с телефона, когда стоит версия приложения со счётчиком шагов и он включён.')}</p>`;
  else h += `<p class="stbig"><b class="num">${t == null ? '–' : nfmt(t)}</b><span>${T2('steps today', 'шагов сегодня')}</span></p><div role="img" aria-label="${L.map(x => V.DAY_LONG[V.weekday(x.d)] + ': ' + (x.n == null ? T2('no data', 'нет данных') : nfmt(x.n))).join(', ')}">${stepBars(L, true)}</div>` +
    `<p class="sttr">${T2(`About ${nfmt(a)} a day this week`, `Около ${nfmt(a)} в день за неделю`)}${b == null ? '.' : Math.abs(a - b) < Math.max(200, b * .05) ? T2(', the same as the week before.', ', как и неделей раньше.') : a > b ? T2(`, ${nfmt(a - b)} more than the week before.`, `, на ${nfmt(a - b)} больше, чем неделей раньше.`) : T2(`, ${nfmt(b - a)} fewer than the week before.`, `, на ${nfmt(b - a)} меньше, чем неделей раньше.`)}</p><p class="note-s">${stepsWhen()}.</p>`;
  return h + stepsTogs();
}
const stepsSheet = k => k === 'steps' ? stepsHTML() : undefined;
function stepsAct(act) { if (act !== 'stp-open') return false; openSheet('steps'); stepsPull(); return true; }

/* ---------- the phone app, from the build after 26 ----------
   Android only shares steps with the phone app. It hands the last 7 days over when Dingus opens or comes back, and they're
   saved from here. "Update while Dingus is closed" gives the phone app what it needs to save them itself once an hour
   (StepsWorker.kt): your sign-in, which it keeps encrypted until this is off or you sign out. Both are off until switched on. */
const stNat = m => { if (!NATIVE) return false; const p = (Capacitor.PluginHeaders || []).find(h => h.name === 'DingusSteps'); return !!p && (p.methods || []).some(x => x.name === m); };
const stAsk = (m, o) => Capacitor.nativePromise('DingusSteps', m, o || {});
const stHost = () => { const H = window.VASEK_HOST; return stNat('setClosed') && H && H.signin ? H.signin() : null; };
function stepsTake(r) { // what the phone says is switched on
  if (!r) return; const was = JSON.stringify(S.stp), n = { available: r.available !== false, background: !!r.background, on: !!r.on, closed: !!r.closed, sentAt: num0(r.sentAt) };
  S.stp = n; if (JSON.stringify(n) !== was && (S.sheet === 'steps' || S.sheet === 'settings')) renderSheet();
}
async function stepsRead() { if (stNat('status')) try { stepsTake(await stAsk('status')); } catch (_) {} }
async function stepsPull() { // when Dingus opens or comes back: write the days that changed, the same document each time
  if (!stNat('getSteps') || !STP.days || STP.busy) return; STP.busy = true;
  try {
    const r = await stAsk('getSteps', { days: 7 }), me = r.closed && stHost(); stepsTake(r);
    for (const x of Array.isArray(r.days) ? r.days : []) { const y = stepOk(x.date, { date: x.date, count: x.count, source: 'health-connect', updatedAt: num0(x.at) || Date.now() }); if (!y || (S.steps[y.date] && S.steps[y.date].count === y.count && y.date !== todayStr())) continue; S.steps[y.date] = y; queue('st' + y.date, () => STP.days.doc(y.date).set(y)); }
    if (me) stepsTake(await stAsk('setClosed', Object.assign({ on: true, quiet: true }, me))); // you may have signed in again since; quiet: never asks you anything
    if (S.sheet === 'steps') renderSheet(); if (S.view === 'home') scheduleRender();
  } catch (_) {}
  STP.busy = false;
}
/** Before signing out: the phone app forgets your sign-in too. Never holds the signing out up for long. */
const stepsForget = () => stNat('setClosed') ? Promise.race([stAsk('setClosed', { on: false }).catch(() => {}), new Promise(r => setTimeout(r, 1500))]) : Promise.resolve();
function stepsTogs() { // on the Steps page and in Settings
  if (!stNat('status')) return ''; const P = S.stp || {}, tog = (id, on, off, b, s) => `<label class="tog"><input type="checkbox" id="${id}"${on ? ' checked' : ''}${off ? ' disabled' : ''}><span class="tg"></span><span class="tl"><b>${b}</b><small>${s}</small></span></label>`;
  let h = tog('stp-on', P.on, P.available === false, T2('Count my steps', 'Считать мои шаги'), P.available === false ? T2('This phone has no Health Connect, or it needs an update from the Play Store.', 'На этом телефоне нет <span translate="no">Health Connect</span>, или его нужно обновить в Play Маркете.')
    : T2('Android counts with the phone’s own low-power step sensor, so Dingus doesn’t need to stay running. You’re asked for permission to read steps, also while Dingus is closed, and nothing else.', 'Android считает шаги экономным датчиком самого телефона, поэтому Dingus не нужно держать включённым. Разрешение нужно только на чтение шагов, в том числе когда Dingus закрыт.'));
  if (P.on && P.background && stHost()) h += tog('stp-cl', P.closed, false, T2('Update while Dingus is closed', 'Обновлять, когда Dingus закрыт'), T2('About once an hour, so your laptop is up to date without opening Dingus here. For that it keeps your Dingus sign-in on this phone, encrypted, until you switch this off or sign out.', 'Примерно раз в час, чтобы на ноутбуке были свежие шаги, даже если не открывать Dingus здесь. Для этого вход в Dingus хранится на этом телефоне в зашифрованном виде, пока ты не выключишь это или не выйдешь из аккаунта.') +
    (P.closed ? ' <b>' + (P.sentAt ? T2('Last sent while closed: ', 'Последняя отправка: ') + clockAt(P.sentAt) : T2('Nothing sent yet', 'Пока ничего не отправлено')) + '.</b>' : ''));
  return h;
}
function stepsChange(t) {
  const on = t.checked, back = () => { renderSheet(); toast(T2('Couldn’t change that. Try again.', 'Не получилось. Попробуй ещё раз.')); };
  if (t.id === 'stp-on') stAsk(on ? 'turnOn' : 'turnOff').then(r => { stepsTake(r); renderSheet(); if (on && !S.stp.on) toast(T2('Steps weren’t allowed, or this phone can’t count them', 'Нет разрешения, или этот телефон не умеет считать шаги')); else stepsPull(); }).catch(back);
  else if (t.id === 'stp-cl') stAsk('setClosed', Object.assign({ on }, on ? stHost() : {})).then(r => { stepsTake(r); renderSheet(); if (on && !S.stp.closed) toast(T2('It needs permission to read steps in the background', 'Нужно разрешение читать шаги в фоне')); }).catch(back);
  else return false;
  return true;
}
