/* =====================================================================================================
   STEPS: today, the last 7 days and when they were last synced, on the laptop too
   Saved as one small document a day at data/users/<uid>/steps/days/<YYYY-MM-DD>: { date, count, source, updatedAt }.
   Only the phone can count them (Health Connect, see android-app/health/README.md). Everything else just listens to those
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
  return h + (stNat('status') ? `<label class="tog"><input type="checkbox" id="stp-on"${S.stepOn ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>${T2('Count my steps', 'Считать мои шаги')}</b><small>${T2('Android counts with the phone’s own low-power step sensor, so Dingus doesn’t need to stay running. You’re asked for permission to read steps and nothing else.', 'Android считает шаги экономным датчиком самого телефона, поэтому Dingus не нужно держать включённым. Разрешение нужно только на чтение шагов.')}</small></span></label>` : '');
}
const stepsSheet = k => k === 'steps' ? stepsHTML() : undefined;
function stepsAct(act) { if (act !== 'stp-open') return false; openSheet('steps'); stepsPull(); return true; }

/* ---------- the phone app, once it has the step counter (not in any build yet) ---------- */
const stNat = m => { if (!NATIVE) return false; const p = (Capacitor.PluginHeaders || []).find(h => h.name === 'DingusSteps'); return !!p && (p.methods || []).some(x => x.name === m); };
async function stepsPull() { // when Dingus opens or comes back: write the days that changed, the same document each time
  if (!stNat('getSteps') || !STP.days || STP.busy) return; STP.busy = true;
  try {
    const r = await Capacitor.nativePromise('DingusSteps', 'getSteps', { days: 7 }); S.stepOn = !!r.on;
    for (const x of Array.isArray(r.days) ? r.days : []) { const y = stepOk(x.date, { date: x.date, count: x.count, source: 'health-connect', updatedAt: num0(x.at) || Date.now() }); if (!y || (S.steps[y.date] && S.steps[y.date].count === y.count && y.date !== todayStr())) continue; S.steps[y.date] = y; queue('st' + y.date, () => STP.days.doc(y.date).set(y)); }
    if (S.sheet === 'steps') renderSheet(); if (S.view === 'home') scheduleRender();
  } catch (_) {}
  STP.busy = false;
}
function stepsChange(t) { if (t.id !== 'stp-on') return false; const on = t.checked; Capacitor.nativePromise('DingusSteps', on ? 'turnOn' : 'turnOff', {}).then(r => { S.stepOn = !!(r && r.on); if (on && !S.stepOn) toast(T2('Steps weren’t allowed, or this phone can’t count them', 'Нет разрешения, или этот телефон не умеет считать шаги')); renderSheet(); stepsPull(); }).catch(() => { S.stepOn = false; renderSheet(); }); return true; }
