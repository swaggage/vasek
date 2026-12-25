/* =====================================================================================================
   LIVE BUSES AND TRAINS, ON SCREEN (the rules are in transit-core.js; off until switched on in Settings)
   You link a place you travel to with a stop or station. From 2½ hours before it starts, Home shows which bus or train to get and
   moves "leave by" with it. Any trouble (no key, no internet, a refusal, an old answer) falls back to the travel time you set, and
   says so. The evening before there's nothing live to show yet, so the evening check only says when it will start.
   - Your keys are kept in this browser only (localStorage "vasek.tp"): never in your account, a backup or this project.
   - It asks only while the card is on screen, once a minute at most, and less often after a refusal.
   - The rail service and the local bus one let a website ask. BODS doesn't, so it only works in the phone app, through the phone itself.
   - The local bus service answers a wrong key by sending you to its login page, so that counts as a refused key.
   Data: settings.lab.stops[key] = { src, stop, line, to, op, walk, ride }, key as in the evening check ('p:place' or 'c:calendar').
   ===================================================================================================== */
const TPS = { key: {}, c: {}, busy: {} }; // c[key] = { at, L, V, bad, n, next }
try { const j = JSON.parse(localStorage.getItem('vasek.tp') || '{}'); for (const k of ['rbus', 'rail', 'bods']) if (typeof j[k] === 'string') TPS.key[k] = j[k].slice(0, 300); } catch (_) {}
const tpKeep = () => { try { localStorage.setItem('vasek.tp', JSON.stringify(TPS.key)); } catch (_) {} };
const TPN = { rbus: () => T2('Local bus', 'Местный автобус'), rail: () => T2('Train', 'Поезд'), bods: () => T2('Other buses', 'Другие автобусы') };
const TPEARLY = 150; // minutes before
const tpStops = () => { const s = (S.settings.lab || {}).stops; return isObj(s) ? s : {}; };
const tpFor = f => { const s = tpStops(), c = s[tripKey(f)] || (f.cal ? s['c:' + f.cal] : null); const m = (v, d) => typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(180, Math.round(v))) : d;
  return isObj(c) && Object.hasOwn(TP.OK, c.src) && TP.OK[c.src](c) ? { src: c.src, stop: txtOr(c.stop, ''), line: txtOr(c.line, ''), to: txtOr(c.to, ''), op: txtOr(c.op, ''), walk: m(c.walk, 5), ride: m(c.ride, 20) } : null; };
function tpNext() { // the next thing today at a place that's linked
  if (!labOn('tp')) return null; const td = todayStr(), n = nowMin();
  for (const e of extOn(td)) { if (e.all || e.s <= n || e.s - n > TPEARLY) continue; const f = { s: e.s, n: e.t, l: e.l || '', cal: e.own ? '' : e.cal, cn: e.cn }, c = ONLINE.test(f.l + ' ' + f.n) ? null : tpFor(f); if (c) return { f, c }; }
  return null;
}

/* ---------- asking ---------- */
const tpId = c => [c.src, c.stop, c.to, c.op, c.src === 'bods' ? c.line : ''].join('|').toLowerCase();
async function tpGet(q, src) { // { status, text }
  if (inApp() && !Object.keys(q.headers).length && natHas('fetchText')) { const r = await nat('fetchText', { url: q.url, ua: 'Dingus/1.0 (personal planner app)' }); return { status: r.status, text: r.text || '' }; }
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 12000); try { const r = await fetch(q.url, { headers: q.headers, signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', redirect: src === 'rbus' ? 'manual' : 'follow' }); return { status: r.type === 'opaqueredirect' ? 401 : r.status, text: r.ok ? await r.text() : '' }; } finally { clearTimeout(t); }
}
async function tpLoad(c) {
  const id = tpId(c), was = TPS.c[id] || {}, now = Date.now(); if (TPS.busy[id] || document.hidden || navigator.onLine === false || now < (was.next || 0)) return;
  const q = TP.ask(c.src, c, TPS.key[c.src]); if (!q) return; TPS.busy[id] = true; let bad = null, L = null;
  try { const r = await tpGet(q, c.src); if (r.status < 200 || r.status >= 300) bad = TP.fault(r.status); else { const t = Date.now(); if (c.src === 'rail') { let j = null; try { j = JSON.parse(r.text); } catch (_) {} L = TP.rail(j, t); } else L = c.src === 'bods' ? TP.where(r.text, t, c.line) : TP.bus(r.text); if (!L) bad = c.src === 'rbus' && /^\s*<(!doctype )?html/i.test(r.text) ? 'key' : 'odd'; } }
  catch (_) { bad = 'net'; } // never the error itself: it could hold the address, and the address holds the key
  const n = bad ? (was.n || 0) + 1 : 0, at = Date.now(); TPS.c[id] = bad ? Object.assign({}, was, { bad, n, next: at + TP.wait(bad === 'net' || bad === 'odd' ? 'down' : bad === 'stop' ? 'key' : bad, n) }) : { at, L, bad: null, n: 0, next: at + TP.wait(null) };
  TPS.busy[id] = false; if (S.view === 'home') scheduleRender();
}
beat(() => { if (S.view === 'home' && S.settingsLoaded) { const x = tpNext(); if (x) tpLoad(x.c); } }, 15000);
addEventListener('online', () => { for (const k in TPS.c) if (TPS.c[k].bad === 'net') TPS.c[k].next = 0; });
const TPBAD = { key: () => T2('The service didn’t accept your key.', 'Сервис не принял твой ключ.'), busy: () => T2('Too many requests, so Dingus is waiting 10 minutes.', 'Слишком много запросов, Dingus подождёт 10 минут.'), stop: () => T2('The service doesn’t know that stop.', 'Сервис не знает такой остановки.'), down: () => T2('The service isn’t answering.', 'Сервис не отвечает.'), odd: () => T2('The answer made no sense.', 'Ответ не удалось прочитать.'),
  net: c => inApp() || c.src !== 'bods' ? T2('Couldn’t get through.', 'Не удалось связаться.') : T2('Couldn’t get through. This bus service only answers the phone app.', 'Не удалось связаться. Этот сервис отвечает только приложению на телефоне.') };

/* ---------- the card ---------- */
const tpAt = t => { const d = new Date(t); return V.pad(d.getHours()) + ':' + V.pad(d.getMinutes()); };
function tpBody(f, c, X, now, d) { // everything but the network, so the example uses it too
  const by = atMin(d, f.s), src = c.src, name = src === 'rail' ? T2('train', 'поезд') : T2('bus', 'автобус'), own = tripFor(f), usual = own ? by - own * 60000 : null, old = X && X.at ? TP.age(X.at, now) : 'gone', out = { leave: usual, rows: [], live: false };
  const plan = why => { out.big = usual != null ? T2('Leave by ', 'Выйти до ') + tpAt(usual) : T2('No live times', 'Живых данных нет'); out.sub = why + (usual != null ? ' ' + T2('This is from the travel time you set.', 'Это по заданному времени в пути.') : ''); return out; };
  if (!X || !X.L || old === 'gone') return plan(X && X.bad ? TPBAD[X.bad](c) : X && X.L ? T2('The last live times are too old to trust.', 'Последние живые данные слишком старые.') : navigator.onLine === false ? T2('No internet.', 'Нет интернета.') : !X && !TPS.key[src] ? T2('There’s no key for this on this device yet.', 'На этом устройстве ещё нет ключа.') : T2('Getting live times…', 'Загружаю…'));
  if (src === 'bods') { const n = X.L.length, l = esc(c.line); plan(n ? T2(`${n === 1 ? '1 bus' : n + ' buses'} on line ${l} seen moving in the last 10 minutes. This service shows where buses are, not when they come.`, `На маршруте ${l} за 10 минут замечено автобусов: ${n}. Этот сервис показывает, где автобусы, а не когда они придут.`) : T2(`No buses seen on line ${l} in the last 10 minutes.`, `На маршруте ${l} за 10 минут автобусов не видно.`)); return out; }
  const P = TP.pick(X.L, { now, walk: c.walk, ride: c.ride, by, line: c.line }), g = P.go; if (!g) return plan(T2(`No ${name} listed that you could still get.`, `В списке нет рейсов, на которые ещё можно успеть.`));
  const t = g.ex ?? g.at; out.leave = P.leave; out.live = g.st === 'live' && old === 'live'; out.big = T2('Leave by ', 'Выйти до ') + tpAt(P.leave);
  const dl = g.ex != null ? Math.round((g.ex - g.at) / 60000) : 0;
  out.sub = T2(`For the ${tpAt(g.at)} ${name}`, `${name.replace(/^./, x => x.toUpperCase())} в ${tpAt(g.at)}`) + (g.st === 'plan' ? T2(', from the timetable', ', по расписанию') : dl > 0 ? T2(`, now expected ${tpAt(t)}`, `, ожидается в ${tpAt(t)}`) : dl < 0 ? T2(`, running early at ${tpAt(t)}`, `, идёт раньше, в ${tpAt(t)}`) : T2(', on time', ', вовремя')) + '. ' + (P.late ? T2(`You’d be about ${hm(P.late)} late.`, `Опоздание примерно ${hm(P.late)}.`) : T2(`There by ${tpAt(t + c.ride * 60000)}.`, `На месте к ${tpAt(t + c.ride * 60000)}.`));
  out.late = P.late; out.off = P.off; const M = X.L.filter(x => TP.same(x.line, c.line) && (x.ex ?? x.at) >= now - 60000), nx = M.slice(Math.max(0, M.indexOf(g) - 1)).slice(0, 4);
  out.rows = nx.map(x => `<li class="${x === g ? 'on' : ''}${x.st === 'off' ? ' off' : ''}"><span class="num">${tpAt(x.at)}</span><span>${x.line ? `<b translate="no">${esc(x.line)}</b> ` : ''}<span translate="no">${esc(x.to)}</span>${x.plat ? `<small>${T2('platform ', 'платформа ')}${esc(x.plat)}</small>` : ''}</span><em>${x.st === 'off' ? T2('Cancelled', 'Отменён') : x.st === 'late' ? T2('Delayed', 'Задержан') : x.st === 'plan' ? T2('Timetable', 'Расписание') : x.ex !== x.at ? tpAt(x.ex) : T2('On time', 'Вовремя')}</em></li>`);
  if (old === 'old') out.note = T2(`Live times from ${tpAt(X.at)}.`, `Данные на ${tpAt(X.at)}.`); return out;
}
function tpHTML(f, c, X, now, d, demo) {
  const o = tpBody(f, c, X, now, d), k = o.leave == null ? null : Math.floor((o.leave - now) / 60000), lv = demo ? null : meDay(d).lv, lm = o.leave == null ? null : Math.round((o.leave - atMin(d, 0)) / 60000), set = lv && lv.n === f.n && lv.s === f.s, can = !demo && lm != null && k > 11;
  return `<section class="hc tpc${o.live ? ' live' : ''}" style="${tone(COLORS.sky)}"><p class="tp-f"><b translate="no">${esc(f.n)}</b><span>${V.fromMin(f.s)}${f.l ? ` · <span translate="no">${esc(f.l)}</span>` : ''}</span></p><div class="tp-b"><b>${o.big}</b>${k != null && k >= 0 && k < 180 ? `<span class="num">${k ? T2(`in ${hm(k)}`, `через ${hm(k)}`) : T2('now', 'сейчас')}</span>` : ''}</div><p class="tp-s">${o.sub}${o.note ? ' ' + o.note : ''}</p>` +
    (o.off && o.off.length ? `<p class="tp-s tp-x">${T2(`Cancelled: ${o.off.map(x => tpAt(x.at)).join(', ')}.`, `Отменено: ${o.off.map(x => tpAt(x.at)).join(', ')}.`)}${o.off[0].why ? ` <span translate="no">${esc(o.off[0].why)}</span>` : ''}</p>` : '') + (o.rows.length ? `<ul class="tp-l">${o.rows.join('')}</ul>` : '') +
    (demo ? '' : `<div class="row2">${can && (!set || Math.abs(lv.t - lm) > 1) ? `<button class="btn" data-act="tp-rem" data-v="${lm}">${set ? T2('Move my reminder to ', 'Перенести напоминание на ') + V.fromMin(lm - 10) : T2('Remind me at ', 'Напомнить в ') + V.fromMin(lm - 10)}</button>` : ''}<button class="btn" data-act="tp-edit">${T2('Change', 'Изменить')}</button></div>`) + '</section>';
}
function tpCard() { const x = tpNext(); if (!x) return ''; setTimeout(() => tpLoad(x.c), 0); return tpHTML(x.f, x.c, TPS.c[tpId(x.c)], Date.now(), todayStr()); }
const tpHint = f => { if (!labOn('tp') || !tpFor(f)) return ''; return T2(` Live times show on Home from ${V.fromMin(Math.max(0, f.s - TPEARLY))}.`, ` Живые данные появятся на Главной с ${V.fromMin(Math.max(0, f.s - TPEARLY))}.`); }; // the evening before

/* ---------- linking a stop, from the travel time sheet ---------- */
const tpLinkRow = f => !labOn('tp') || !(f.l || f.cal) ? '' : `<div class="fld"><span class="lb">${T2('Live times', 'Живые данные')}</span><button class="btn wide" data-act="tp-link">${lico('bus')}${tpFor(f) ? T2('Change the stop', 'Изменить остановку') : T2('Link a stop or station', 'Привязать остановку или станцию')}</button></div>`;
function tpOpen(f) { const c = tpFor(f), all = f.cal && !tpStops()[tripKey(f)]; S.tpl = Object.assign({ src: 'rbus', stop: '', line: '', to: '', op: '', walk: 5, ride: 20 }, c || {}, { f, all: !!all }); openSheet('tplink'); }
function tpLinkHTML() {
  const T = S.tpl; if (!T) return ''; const { f } = T, step = (k, v, L) => `<div class="tsteps"><button class="ib" data-act="tp-step" data-k="${k}" data-v="-1" aria-label="${T2('1 minute less', 'На минуту меньше')}"${v <= 0 ? ' disabled' : ''}>−</button><b class="num" aria-live="polite">${hm(v)}</b><button class="ib" data-act="tp-step" data-k="${k}" data-v="1" aria-label="${T2('1 minute more', 'На минуту больше')}">+</button></div><div class="tpick">${L.map(m => `<button class="pill" data-act="tp-put" data-k="${k}" data-v="${m}" aria-pressed="${m === v}">${hm(m)}</button>`).join('')}</div>`;
  const inp = (k, l, ph, max, hint) => `<div class="fld"><label for="tpl-${k}">${l}</label><input class="tin tsm" id="tpl-${k}" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="${max}" placeholder="${ph}" value="${esc(T[k] || '')}">${hint ? `<p class="note-s">${hint}</p>` : ''}</div>`;
  return `<div class="sh-h"><h2 id="shTitle">${T2('Live times', 'Живые данные')}</h2>${xBtn}</div><p class="sub"><span translate="no">${esc(f.l || f.n)}</span></p><div class="fld"><div class="seg sm" role="group">${Object.keys(TPN).map(k => `<button data-act="tp-src" data-v="${k}" aria-pressed="${T.src === k}">${TPN[k]()}</button>`).join('')}</div>${T.src === 'bods' ? `<p class="note-s">${T2('This one only shows whether buses are running. “Leave by” stays on your own travel time.', 'Здесь видно только, ходят ли автобусы. «Выйти до» останется по твоему времени в пути.')}</p>` : ''}</div>` +
    (T.src === 'rbus' ? inp('stop', T2('Stop code', 'Код остановки'), '0123…', 16, T2('The long number for your stop. Find the stop on <span translate="no">bustimes.org</span>: it’s the number at the end of the page’s address.', 'Длинный номер остановки. Найди её на <span translate="no">bustimes.org</span>: это число в конце адреса страницы.')) + inp('line', T2('Line, or empty for any', 'Маршрут, пусто — любой'), '21', 8)
      : T.src === 'rail' ? inp('stop', T2('Your station, 3 letters', 'Твоя станция, 3 буквы'), 'LDS', 3, T2('LDS is Leeds, KGX is London King’s Cross. The letters are on the National Rail page for each station.', '<span translate="no">LDS</span> — Лидс, <span translate="no">KGX</span> — Лондон Кингс-Кросс. Буквы есть на странице станции на сайте <span translate="no">National Rail</span>.')) + inp('to', T2('Going to, 3 letters, or empty', 'Куда, 3 буквы, или пусто'), 'KGX', 3) : inp('op', T2('Bus company code', 'Код автобусной компании'), 'ABUS', 8) + inp('line', T2('Line', 'Маршрут'), '21', 8)) +
    (T.src === 'bods' ? '' : `<div class="fld"><span class="lb">${T2('Walk to the stop', 'Пешком до остановки')}</span>${step('walk', T.walk, [3, 5, 10, 15])}</div><div class="fld"><span class="lb">${T2('From getting on to being there', 'От посадки до места')}</span>${step('ride', T.ride, [10, 20, 30, 45, 60])}</div>`) +
    (f.cal ? `<label class="tog"><input type="checkbox" id="tpl-all"${T.all ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>${T2('Use it for the whole calendar', 'Для всего календаря')}</b><small><span translate="no">${esc(f.cn)}</span></small></span></label>` : '') +
    `<div class="sh-f">${tpFor(f) ? `<button class="btn del" data-act="tp-unlink">${T2('Remove', 'Убрать')}</button>` : ''}<span class="sp"></span><button class="btn pri" data-act="tp-save">${T2('Save', 'Сохранить')}</button></div>`;
}

/* ---------- keys, and an example ---------- */
const TPGET = { rbus: ['r2p open data', 'https://reading-opendata.r2p.com/'], rail: ['Rail Data Marketplace', 'https://raildata.org.uk/'], bods: ['Bus Open Data Service', 'https://data.bus-data.dft.gov.uk/'] };
function tpKeysHTML() {
  return `<div class="sh-h"><h2 id="shTitle">${T2('Live buses and trains', 'Автобусы и поезда вживую')}</h2>${xBtn}</div><p class="sub">${T2('Each service gives you a free key when you sign up. You only need the ones you use.', 'Каждый сервис даёт бесплатный ключ после регистрации. Нужны только те, которыми пользуешься.')}</p>` +
    Object.keys(TPN).map(k => `<div class="fld"><label for="tpk-${k}">${TPN[k]()}: <a href="${TPGET[k][1]}" target="_blank" rel="noopener noreferrer" translate="no">${TPGET[k][0]}</a></label><input class="tin tsm" type="password" id="tpk-${k}" autocomplete="off" spellcheck="false" maxlength="300" placeholder="${T2('Paste your key', 'Вставь ключ')}" value="${esc(TPS.key[k] || '')}"></div>`).join('') +
    `<p class="note-s">${T2('Keys stay in this browser. They aren’t in your account or your backups, so paste them once on the phone and once on the laptop. Anyone using this device could read them.', 'Ключи остаются в этом браузере. Их нет ни в аккаунте, ни в копиях, поэтому вставь их один раз на телефоне и один раз на ноутбуке. Тот, кто пользуется этим устройством, может их прочитать.')}</p><p class="note-s">${T2('Next: open the travel time for a place in the evening check, and link a stop.', 'Дальше: открой время в пути до места в вечерней проверке и привяжи остановку.')}</p>` +
    `<label class="tog"><input type="checkbox" id="tp-demo"${S.tpDemo ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>${T2('Show an example', 'Показать пример')}</b><small>${T2('Made-up trains, to see how the card looks', 'Выдуманные поезда, чтобы увидеть карточку')}</small></span></label>${S.tpDemo ? tpDemo() : ''}<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="close">${T2('Done', 'Готово')}</button></div>`;
}
function tpDemo() { // the same card on made-up answers, always at 08:01
  const d = todayStr(), m = (h, i) => atMin(d, h * 60 + i), x = (at, ex, st, plat, why = '') => ({ line: '', to: 'London King’s Cross', at, ex, st, plat, why });
  return `<p class="xp-made">${T2('Made up, as if it were 08:01', 'Выдумано, как будто сейчас 08:01')}</p>` + tpHTML({ s: 540, n: T2('Lecture', 'Лекция'), l: 'Room 2', cal: '' }, { src: 'rail', stop: 'LDS', to: 'KGX', walk: 10, ride: 25, demo: true }, { at: m(8, 1), L: [x(m(8, 10), m(8, 10), 'live', '9'), x(m(8, 16), m(8, 24), 'live', '10'), x(m(8, 30), null, 'off', '9', 'This train has been cancelled because of a shortage of train crew')] }, m(8, 1), d, true);
}
const tpSheet = k => k === 'tplink' ? tpLinkHTML() : k === 'tpkeys' ? tpKeysHTML() : undefined;
function tpInput(t) {
  if (/^tpk-(rbus|rail|bods)$/.test(t.id)) { const k = t.id.slice(4); TPS.key[k] = t.value.trim(); if (!TPS.key[k]) delete TPS.key[k]; tpKeep(); for (const i in TPS.c) if (i.startsWith(k + '|')) delete TPS.c[i]; return true; }
  if (/^tpl-(stop|line|to|op)$/.test(t.id) && S.tpl) { S.tpl[t.id.slice(4)] = t.value.trim(); return true; } return false;
}
function tpChange(t) { if (t.id === 'tpl-all' && S.tpl) { S.tpl.all = t.checked; return true; } if (t.id === 'tp-demo') { S.tpDemo = t.checked; renderSheet(); return true; } return /^tp[kl]-/.test(t.id || '') && tpInput(t); }
function tpAct(act, b) {
  const v = b.dataset.v; if (!/^tp-/.test(act)) return false; const T = S.tpl, put = o => { labSave({ stops: o }); render(); };
  switch (act) {
    case 'tp-keys': openSheet('tpkeys'); break;
    case 'tp-link': if (S.trip) { const Y = S.trip, f = Y.f; if (Y.t !== (Y.was || 20) || Y.prep !== TRIPS().prep) eveningAct('trip-save', b); S.trip = null; tpOpen(f); } break; // a travel time you just changed is kept
    case 'tp-edit': { const x = tpNext(); if (x) tpOpen(x.f); break; }
    case 'tp-src': T.src = v; T.stop = ''; T.to = ''; renderSheet(); break;
    case 'tp-step': T[b.dataset.k] = Math.max(0, Math.min(180, T[b.dataset.k] + +v)); renderSheet(); break;
    case 'tp-put': T[b.dataset.k] = +v; renderSheet(); break;
    case 'tp-save': {
      const c = { src: T.src, walk: T.walk, ride: T.ride }; for (const k of T.src === 'rbus' ? ['stop', 'line'] : T.src === 'rail' ? ['stop', 'to'] : ['op', 'line']) c[k] = String(T[k] || '').slice(0, 16); if (T.src === 'rail') { c.stop = c.stop.toUpperCase(); c.to = c.to.toUpperCase(); }
      if (!TP.OK[c.src](c)) { toast(T.src === 'rail' ? T2('A station is 3 letters, like LDS', 'Станция — это 3 буквы, например LDS') : T.src === 'rbus' ? T2('Type the stop code', 'Введи код остановки') : T2('Type the company code and the line', 'Введи код компании и маршрут')); break; }
      const old = tpStops(), o = Object.assign({}, old); delete o[tripKey(T.f)]; o[T.all && T.f.cal ? 'c:' + T.f.cal : tripKey(T.f)] = c; S.tpl = null; closeSheet(); put(o); toast(TPS.key[c.src] ? T2('Stop linked', 'Остановка привязана') : T2('Stop linked. It needs a key: Settings, Try-outs.', 'Остановка привязана. Нужен ключ: Настройки, На пробу.'), () => put(old)); break; }
    case 'tp-unlink': { const old = tpStops(), o = Object.assign({}, old), k = tripKey(T.f); delete o[o[k] ? k : 'c:' + T.f.cal]; S.tpl = null; closeSheet(); put(o); toast(T2('Live times removed', 'Живые данные убраны'), () => put(old)); break; }
    case 'tp-rem': { const x = tpNext(), d = todayStr(), old = meDay(d).lv || null, redo = () => { remindSync(); render(); }; if (!x) break; saveMe({ days: { [d]: { lv: { n: x.f.n, s: x.f.s, t: +v } } } }); redo(); toast(T2('Your phone will remind you at ', 'Телефон напомнит в ') + V.fromMin(+v - 10), () => { saveMe({ days: { [d]: { lv: old } } }); redo(); }); break; }
    default: return false;
  }
  return true;
}
