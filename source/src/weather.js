/* =====================================================================================================
   WEATHER: what to wear, and when rain is likely (the rules are in outfit.js)
   - The forecast comes straight from Open-Meteo (open-meteo.com, free for personal use, no key, no account) to this device.
     It's told a place rounded to about a kilometre and nothing else. Their terms want the credit under the card kept.
   - Asked for only while the card or its page is on screen, at most every 45 minutes for each place. With no internet the
     last forecast stays for a day, marked with its time.
   - Starts with the town of the Day Dial. Other places come from the same offline list. "Where I am" is only ever asked for
     when you tap it, and the place is kept on this device only. In the phone app (from the build after 26) it's Android's rough
     location, looked up again when it's 45 minutes old and the weather is on screen. If that fails, it's the Day Dial's town.
   ===================================================================================================== */
const WXS = { c: {}, fail: {}, code: {}, busy: {}, here: null, pick: '' };
try { const j = JSON.parse(localStorage.getItem('vasek.wx') || '{}'); WXS.c = isObj(j.c) ? j.c : {}; WXS.pick = typeof j.pick === 'string' ? j.pick : ''; WXS.here = j.here && isFinite(j.here.lat) && isFinite(j.here.lon) ? { lat: +j.here.lat, lon: +j.here.lon, at: num0(j.here.at) } : null; } catch (_) {}
function wxKeep() { // the newest 6 places
  WXS.c = Object.fromEntries(Object.entries(WXS.c).filter(([, x]) => x && x.w && Array.isArray(x.w.h)).sort((a, b) => b[1].at - a[1].at).slice(0, 6));
  try { localStorage.setItem('vasek.wx', JSON.stringify({ c: WXS.c, pick: WXS.pick, here: WXS.here })); } catch (_) {}
}

/* ---------- places ---------- */
let WXT = null;
const wxTowns = () => WXT || (WXT = Object.values(TOWNS).flatMap(s => s.split(';').map(x => { const [n, ru, la, lo] = x.split('|'); return { n, ru, lat: +la, lon: +lo }; })));
const wxSaved = () => (Array.isArray((S.settings.wx || {}).saved) ? S.settings.wx.saved : []).map(n => wxTowns().find(x => x.n === n)).filter(Boolean);
const wxHome = () => { const t = town() || { n: 'London', ru: 'Лондон', la: 51.51, lo: -.13 }; return { n: t.n, ru: t.ru, lat: t.la, lon: t.lo }; };
function wxPlace() {
  if (WXS.pick === '@here' && WXS.here && wxKnown()) return { here: true, n: 'Where I am', ru: 'Где я', lat: WXS.here.lat, lon: WXS.here.lon };
  return wxSaved().find(x => x.n === WXS.pick) || wxHome();
}
const wxName = p => T2(p.n, p.ru);

/* ---------- where you are ---------- */
const WXN = { FRESH: 45 * 60000, OLD: 3 * 3600000, AGAIN: 10 * 60000 }; // in the phone app: look again, stop trusting it, wait after a failure
const wxNat = () => { if (!NATIVE) return false; const p = (Capacitor.PluginHeaders || []).find(h => h.name === 'DingusPlace'); return !!p && (p.methods || []).some(x => x.name === 'here'); };
const wxCan = () => NATIVE ? wxNat() : 'geolocation' in navigator;
const wxKnown = () => !NATIVE || (wxNat() && !WXS.lost && Date.now() - WXS.here.at < WXN.OLD); // a browser is only asked when you tap, so there it stays until you do
const wxFind = ask => NATIVE ? Capacitor.nativePromise('DingusPlace', 'here', { ask }) // ask: Android may show its question
  : new Promise(y => navigator.geolocation.getCurrentPosition(g => y({ state: 'ok', lat: g.coords.latitude, lon: g.coords.longitude }), e => y({ state: e && e.code === 1 ? 'denied' : 'none' }), { enableHighAccuracy: false, timeout: 10000, maximumAge: 1800000 }));
async function wxHere(ask) { // true once it's known. Rounded before it's kept or sent
  let r; try { r = await wxFind(ask); } catch (_) {}
  const good = !!r && r.state === 'ok' && isFinite(r.lat) && isFinite(r.lon); WXS.no = good ? '' : (r && r.state) || 'none';
  if (good) { WXS.here = { lat: WX.round(r.lat), lon: WX.round(r.lon), at: Date.now() }; WXS.lost = 0; } else if (!ask) WXS.lost = Date.now();
  return good;
}
async function wxFollow() { // the weather is on screen: is the place still right?
  if (WXS.pick !== '@here' || !wxNat() || WXS.asking || document.hidden) return;
  if (WXS.lost ? Date.now() - WXS.lost < WXN.AGAIN : WXS.here && Date.now() - WXS.here.at < WXN.FRESH) return;
  WXS.asking = true; await wxHere(false); WXS.asking = false; if (WXS.pick === '@here') { wxKeep(); wxDraw(); }
}
async function wxHereOn() { // you tapped it
  if (WXS.asking || !wxCan()) return; WXS.asking = true; renderSheet(); const good = await wxHere(true); WXS.asking = false;
  if (good) { WXS.pick = '@here'; wxKeep(); if (S.view === 'home') render(); }
  else toast(WXS.no === 'denied' ? T2('Location wasn’t allowed. Pick a town instead.', 'Доступ к месту не разрешён. Выбери город.') : WXS.no === 'off' ? T2('Location is switched off on this phone. Switch it on, then try again.', 'На телефоне выключена геолокация. Включи её и попробуй снова.') : T2('Couldn’t find where you are. Pick a town instead.', 'Не удалось определить место. Выбери город.'));
  if (S.sheet === 'wx' || S.sheet === 'settings') renderSheet();
}
function wxSetHTML() { // Settings, in the phone app
  if (!wxNat()) return ''; const on = WXS.pick === '@here';
  return `<label class="tog"><input type="checkbox" id="wx-loc"${on ? ' checked' : ''}${WXS.asking ? ' disabled' : ''}><span class="tg"></span><span class="tl"><b>${T2('Weather where I am', 'Погода там, где я')}</b><small>${T2('Uses the phone’s rough location, only while Dingus is open. Off, or if it can’t find you, it’s the town on your Day Dial.', 'По примерному местоположению телефона и только пока Dingus открыт. Если выключено или место не найдено, берётся город с циферблата дня.')}</small></span></label>` +
    (WXS.no === 'denied' ? `<div class="ppb"><p class="note-s">${T2('Android won’t ask again after two refusals. To allow it, tap the button, then <b>Permissions</b>, <b>Location</b>, <b>Allow only while using the app</b>.', 'После двух отказов Android больше не спрашивает. Чтобы разрешить, нажми кнопку, затем <b>Разрешения</b>, <b>Местоположение</b>, <b>Разрешить только во время использования</b>.')}</p>${ppInfo()}</div>` : '');
}
function weatherChange(t) {
  if (t.id !== 'wx-loc') return false;
  if (t.checked) wxHereOn(); else { WXS.pick = ''; WXS.here = null; WXS.lost = 0; WXS.no = ''; wxKeep(); renderSheet(); if (S.view === 'home') render(); }
  return true;
}
const wxLost = () => WXS.pick === '@here' && !wxPlace().here && wxNat() ? `<p class="wxold">${T2(`Couldn’t find where you are, so this is for ${esc(wxName(wxHome()))}. It tries again by itself.`, `Не удалось определить место, поэтому прогноз для города ${esc(wxName(wxHome()))}. Dingus попробует ещё раз сам.`)}</p>` : '';

/* ---------- asking ---------- */
async function wxLoad(p, force) {
  const k = WX.key(p), c = WXS.c[k]; if (WXS.busy[k] || document.hidden || !(force || WX.due(c, Date.now(), WXS.fail[k], WXS.code[k]))) return;
  if (navigator.onLine === false || !S.settingsLoaded) return; // your settings say which town
  WXS.busy[k] = true; let code = 0; const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await fetch(WX.url(p), { signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }), w = (code = r.status, r.ok) ? WX.shape(await r.json()) : null;
    if (!w) throw new Error('no forecast'); WXS.c[k] = { at: Date.now(), w }; delete WXS.fail[k]; wxKeep();
  } catch (_) { WXS.fail[k] = Date.now(); WXS.code[k] = code; }
  clearTimeout(t); WXS.busy[k] = false; wxDraw();
}
function wxDraw() { if (S.view === 'home') scheduleRender(); if (S.sheet === 'wx') renderSheet(); }
addEventListener('online', () => { for (const k in WXS.fail) if (WXS.code[k] !== 429) delete WXS.fail[k]; if (S.view === 'home' || S.sheet === 'wx') wxDraw(); });

/* ---------- words ---------- */
const deg = n => { const r = Math.round(n); return (r < 0 ? '−' + -r : r === 0 ? '0' : r) + '°'; };
const WXF = {}; // clocks for places, made once
function wxClock(tz) {
  const f = WXF[tz] || (WXF[tz] = new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }));
  return t => { const o = {}; for (const x of f.formatToParts(t)) o[x.type] = x.value; return { d: `${o.year}-${o.month}-${o.day}`, h: +o.hour, t: o.hour + ':' + o.minute }; };
}
const WXW = { // what to wear: [English, Russian], in the order it's said
  heavy: ['heavy coat', 'тёплая зимняя куртка'], warm: ['warm coat', 'тёплое пальто'], jacket: ['jacket and jumper', 'куртка и свитер'], light: ['light jacket', 'лёгкая куртка'], layer: ['T-shirt with a layer on top', 'футболка и что-нибудь сверху'], tee: ['T-shirt', 'футболка'],
  gloves: ['gloves', 'перчатки'], scarf: ['scarf', 'шарф'], boots: ['boots with grip', 'нескользкая обувь'], waterproof: ['waterproof layer', 'дождевик'], umbrella: ['umbrella', 'зонт'], packbrolly: ['umbrella in your bag', 'зонт в сумку'], hood: ['a hood', 'капюшон'], windproof: ['something windproof', 'что-нибудь от ветра'], layers: ['layers you can take off', 'слои, которые легко снять'], shades: ['sunglasses', 'солнечные очки'],
};
const WXK = { clear: ['Clear', 'Ясно'], part: ['Partly cloudy', 'Переменная облачность'], cloud: ['Cloudy', 'Облачно'], fog: ['Fog', 'Туман'], rain: ['Rain', 'Дождь'], ice: ['Freezing rain', 'Ледяной дождь'], snow: ['Snow', 'Снег'], storm: ['Thunder', 'Гроза'] };
const wxAnd = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + T2(' and ', ' и ') + L[L.length - 1];
const WXO = ['umbrella', 'waterproof', 'hood', 'packbrolly', 'boots', 'windproof', 'gloves', 'scarf', 'shades', 'layers']; // the ones you'd miss most come first, because the card only has room for two
function wxWear(o, n = 3) { const s = wxAnd([o.top, ...WXO.filter(k => o.extra.includes(k))].slice(0, n).map(k => T2(...WXW[k]))); return s.charAt(0).toUpperCase() + s.slice(1); }
function wxRain(L, clock, day) { // honest about what an hourly forecast knows
  const r = WX.rain(L), snow = L.some(x => WX.kind(x.w) === 'snow'), W = snow ? T2('Snow', 'Снег') : T2('Rain', 'Дождь'), pc = r.max + '%', h = t => clock(t).t;
  if (r.unknown) return T2('This forecast says nothing about rain, so check before you go.', 'В этом прогнозе нет данных о дожде, проверь перед выходом.');
  if (r.from == null) return r.max >= 25 ? T2(`Probably dry, ${pc} chance around ${h(r.at)}.`, `Скорее всего сухо, около ${h(r.at)} вероятность ${pc}.`) : T2('No rain expected.', 'Дождя не ожидается.');
  if (r.now && !day) return r.to ? T2(`${W} likely this hour, easing around ${h(r.to)}.`, `${W} вероятен в этот час, стихнет около ${h(r.to)}.`) : T2(`${W} likely on and off for the rest of the day.`, `${W} вероятен до конца дня.`);
  return T2(`${W} likely from about ${h(r.from)}, ${pc} chance.`, `${W} вероятен примерно с ${h(r.from)}, шанс ${pc}.`);
}

/* ---------- drawings ---------- */
const WXI = { clear: HP.sun, night: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z', cloud: 'M7 18h10a4 4 0 0 0 .6-7.9A6 6 0 0 0 6.2 11 3.6 3.6 0 0 0 7 18z', rain: 'M7 14h10a3.6 3.6 0 0 0 .5-7.2A5.5 5.5 0 0 0 7 7.4 3.3 3.3 0 0 0 7 14zM8.5 17l-1 3M12.5 17l-1 3M16.5 17l-1 3', snow: 'M7 14h10a3.6 3.6 0 0 0 .5-7.2A5.5 5.5 0 0 0 7 7.4 3.3 3.3 0 0 0 7 14zM8 18v.1M12 17.5v.1M16 18v.1M10 21v.1M14 21v.1', storm: 'M7 14h10a3.6 3.6 0 0 0 .5-7.2A5.5 5.5 0 0 0 7 7.4 3.3 3.3 0 0 0 7 14zM12.5 15l-2 3.5h3l-2 3.5', fog: 'M4 8h16M6 12h12M4 16h16M8 20h8' };
const wxi = x => { const k = WX.kind(x.w); return `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${WXI[(k === 'clear' || k === 'part') && !x.day ? 'night' : k === 'part' ? 'cloud' : k === 'ice' ? 'snow' : k]}"/></svg>`; };
const WXG = { // the companion's weather things, in its own 120×124 space
  brolly: '<svg class="wxb" viewBox="0 0 120 70" aria-hidden="true"><path d="M60 4v58c0 6 8 6 8 0" fill="none" stroke="#8A5A3C" stroke-width="3.4" stroke-linecap="round"/><path d="M8 36C12 14 34 6 60 6s48 8 52 30c-6-5-13-5-17.500-1-6-6-12-6-17.500-1-5-5-11-5-17-1-6-4-12-4-17 1-5.500-5-11.500-5-17.500 1C21 31 14 31 8 36z" fill="#FFC94D"/><path d="M43 34C45 18 52 9 60 6c8 3 15 12 17 28-5-5-11-5-17-1-6-4-12-4-17 1z" fill="#F2A93B"/><path d="M60 2v4" stroke="#8A5A3C" stroke-width="3" stroke-linecap="round"/></svg>',
};
function wxPet(o) { // your companion, dressed the way it suggests
  const cold = o.top === 'heavy' || o.top === 'warm', put = { hat: cold ? shopItem('beanie') : petWorn('hat'), neck: cold ? shopItem('scarf') : petWorn('neck'), face: o.extra.includes('shades') ? shopItem('shades') : petWorn('face') };
  const gear = ['neck', 'face', 'hat'].map(k => put[k]).filter(Boolean).map(x => `<g class="wear w-${x[1]}">${x[4]}</g>`).join(''), up = o.extra.includes('umbrella');
  const fall = o.snow ? 'snow' : o.rain === 2 ? 'rain' : '', bits = fall ? `<span class="wxfall ${fall}">${[8, 26, 46, 66, 84, 95].map((x, i) => `<i style="left:${x}%;top:${[8, 34, 2, 20, 48, 6][i]}%"></i>`).join('')}</span>` : '';
  return `<span class="wxpet${up ? ' up' : ''}" aria-hidden="true">${bits}${up ? WXG.brolly : ''}<span class="wxp" style="--pb:${petBeast().fur[1]}">${beastSVG(petBeast()).replace(/<\/g><\/svg>$/, gear + '</g></svg>')}</span></span>`;
}
function wxStrip(L, clock) { // twelve hours: how likely rain is, and how warm
  const say = L.map(x => clock(x.t).t + ' ' + deg(x.c) + (x.nr ? '' : ', ' + WX.wetness(x) + '%')).join('; ');
  return `<div class="wxs" role="img" aria-label="${T2('Hour by hour: temperature and chance of rain. ', 'По часам: температура и вероятность дождя. ')}${esc(say)}">` + L.map((x, i) => { const p = WX.wetness(x);
    return `<span class="wxh${p >= 50 ? ' wet' : ''}"><b class="num">${deg(x.c)}</b><i><u style="height:${Math.max(p ? 6 : 0, p)}%"></u></i><small class="num">${i % 3 ? '' : clock(x.t).t.slice(0, 2)}</small></span>`; }).join('') + '</div>';
}
const wxCredit = uk => `<p class="wxcr">${T2('Forecast by the hour, not live radar. ', 'Прогноз по часам, это не радар. ')}<a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">${T2('Weather data by Open-Meteo.com', 'Данные о погоде: <span translate="no">Open-Meteo.com</span>')}</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer" translate="no">CC BY 4.0</a>)` +
  (uk ? T2(', from the UK Met Office', ', из Метеослужбы Великобритании') + ' (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" translate="no">CC BY-SA 4.0</a>)' : '') + '.</p>';
function wxNow() { // everything the card and the page need, or why there's nothing
  const p = wxPlace(), c = WXS.c[WX.key(p)], now = Date.now(), st = WX.state(c, now); if (st === 'none') return { p, st };
  const clock = wxClock(c.w.tz), sp = WX.span(c.w, now, clock), next = WX.ahead(c.w, now, 24); return { p, st, at: c.at, w: c.w, clock, day: sp.day, L: sp.L, next, o: WX.wear(sp.L), uk: WX.inUK(p) };
}
function wxNone(p) {
  const off = navigator.onLine === false, bad = WXS.fail[WX.key(p)];
  return off ? T2('No internet, and no saved forecast for here yet.', 'Нет интернета, и сохранённого прогноза пока нет.') : bad && WXS.code[WX.key(p)] === 429 ? T2('The forecast service is busy. Dingus tries again in about an hour.', 'Сервис прогноза перегружен. Dingus попробует ещё раз примерно через час.') : bad ? T2('The forecast didn’t load. Dingus tries again in a few minutes.', 'Прогноз не загрузился. Dingus попробует ещё раз через несколько минут.') : T2('Getting the forecast…', 'Загружаю прогноз…');
}
const wxOld = N => N.st === 'old' ? `<p class="wxold">${T2(`Saved forecast from ${clockAt(N.at)}. It updates when you’re online.`, `Сохранённый прогноз от ${clockAt(N.at)}. Обновится, когда будет интернет.`)}</p>` : '';
const clockAt = t => { const d = new Date(t), day = V.ymd(d); return (day === todayStr() ? '' : V.ddmm(day) + ' ') + V.pad(d.getHours()) + ':' + V.pad(d.getMinutes()); };

/* ---------- the card on Home ---------- */
function wxCard() {
  const p = wxPlace(); setTimeout(() => { wxFollow(); wxLoad(wxPlace()); }, 0);
  const N = wxNow(); if (N.st === 'none' || !N.o) return `<section class="hc wxc"><button class="wxtop" data-act="wx-open"><span class="wxt"><small class="wxpl">${wxName(p)}</small><span class="wxn">${wxNone(p)}</span></span></button></section>`;
  const { o, next, clock } = N, a = next[0];
  return `<section class="hc wxc${o.rain === 2 || o.snow ? ' wet' : ''}"><button class="wxtop" data-act="wx-open" aria-label="${T2('Weather and what to wear', 'Погода и что надеть')}">${wxPet(o)}<span class="wxt"><small class="wxpl"><span translate="no">${esc(wxName(p))}</span><b class="num">${deg(a.c)}</b></small><b class="wxw">${N.day ? T2('Tomorrow: ', 'Завтра: ') + wxWear(o).replace(/^./, c => c.toLowerCase()).replace(/^t-shirt/, 'T-shirt') : wxWear(o)}</b><span class="wxr">${wxRain(N.L, clock, N.day)}</span></span></button>` +
    wxStrip(next.slice(0, 12), clock) + wxOld(N) + wxCredit(N.uk) + '</section>';
}

/* ---------- its page ---------- */
function wxWhy(o) {
  const L = [T2(`Feels like ${deg(o.lo)}${Math.round(o.lo) === Math.round(o.hi) ? '' : ' to ' + deg(o.hi)}.`, `Ощущается как ${deg(o.lo)}${Math.round(o.lo) === Math.round(o.hi) ? '' : '…' + deg(o.hi)}.`)];
  if (o.windy) L.push(T2(`Wind up to ${Math.round(o.wind)} mph${o.rain ? ', too strong for an umbrella' : ''}.`, `Ветер до ${Math.round(o.wind)} миль/ч${o.rain ? ', для зонта слишком сильный' : ''}.`)); if (o.ice) L.push(T2('It could be icy.', 'Может быть скользко.')); if (o.storm) L.push(T2('Thunder is possible, so leave the umbrella.', 'Возможна гроза, поэтому без зонта.'));
  return L.join(' ');
}
function wxHTML() {
  const p = wxPlace(); setTimeout(() => { wxFollow(); wxLoad(wxPlace()); }, 0);
  const N = wxNow(), home = wxHome(), chip = (id, l, on, x = '') => `<span class="wxchip"><button class="chip" data-act="wx-pick" data-v="${esc(id)}" aria-pressed="${on}" translate="no">${esc(l)}</button>${x}</span>`;
  let h = `<div class="sh-h"><h2 id="shTitle">${T2('Weather and what to wear', 'Погода и что надеть')}</h2>${xBtn}</div>` + wxLost();
  if (N.st === 'none' || !N.o) h += `<p class="sub">${wxNone(p)}</p>`;
  else {
    const { o, next, clock } = N;
    h += `<div class="wxhero${o.rain === 2 || o.snow ? ' wet' : ''}">${wxPet(o)}<div class="wxt"><small class="wxpl">${N.day ? T2('Tomorrow', 'Завтра') : T2('Today', 'Сегодня')}</small><b class="wxw">${wxWear(o, 9)}</b><span class="wxr">${wxRain(N.L, clock, N.day)} ${wxWhy(o)}</span></div></div>` + wxOld(N) +
      `<div class="wxl" role="table" aria-label="${T2('The next 24 hours', 'Следующие 24 часа')}"><div class="wxrow wxhd" role="row">${[T2('Hour', 'Час'), '', T2('Feels', 'Ощущ.'), T2('Rain', 'Дождь'), T2('Wind, mph', 'Ветер, миль/ч')].map(x => `<span role="columnheader">${x}</span>`).join('')}</div>` +
      next.map((x, i) => { const c = clock(x.t), nd = i && c.h === 0; return (nd ? `<div class="wxnd">${V.DAY_LONG[V.weekday(c.d)]}</div>` : '') + `<div class="wxrow" role="row"><span class="num" role="cell">${c.t}</span><span role="cell">${wxi(x)}<b class="num">${deg(x.c)}</b><em>${T2(...WXK[WX.kind(x.w)])}</em></span><span class="num" role="cell">${deg(x.f)}</span><span class="num${WX.wetness(x) >= 50 ? ' wet' : ''}" role="cell">${x.nr ? '–' : x.p == null ? x.mm.toFixed(1) + T2(' mm', ' мм') : x.p + '%'}</span><span class="num" role="cell">${Math.round(x.v)}</span></div>`; }).join('') + '</div>';
  }
  h += `<div class="fld wxpls"><span class="lb">${T2('Place', 'Место')}</span><div class="towns">${chip('', wxName(home), !p.here && p.n === home.n)}${wxSaved().filter(x => x.n !== home.n).map(x => chip(x.n, wxName(x), !p.here && p.n === x.n, `<button class="ib" data-act="wx-del" data-v="${esc(x.n)}" aria-label="${T2('Remove ', 'Убрать: ')}${esc(wxName(x))}">${I.x}</button>`)).join('')}` +
    (wxCan() ? `<button class="chip wxhere" data-act="wx-here" aria-pressed="${!!p.here}">${WXS.asking ? T2('Finding you…', 'Ищу тебя…') : T2('Where I am', 'Где я')}</button>` : '') + '</div>' +
    `<label class="lb" for="wx-q">${T2('Add a place', 'Добавить место')}</label><input class="tin tsm" id="wx-q" autocomplete="off" maxlength="40" placeholder="${T2('Type a town', 'Введи город')}" value="${esc(S.wxq || '')}"><div class="towns" id="wx-res">${wxFound()}</div>` +
    `<p class="note-s">${wxNat() ? T2('“Where I am” uses the phone’s rough location. Android asks you first, and only when you tap it. The place is rounded to about a kilometre, stays on this phone, and only the weather service is told it.', '«Где я» берёт примерное местоположение телефона. Android сначала спросит разрешение, и только по нажатию. Место округляется примерно до километра, хранится на этом телефоне, и узнаёт его только служба погоды.') : wxCan() ? T2('“Where I am” asks your browser once, and only when you tap it. The place is rounded to about a kilometre and stays on this device.', '«Где я» спрашивает браузер один раз и только по нажатию. Место округляется примерно до километра и остаётся на этом устройстве.') : T2('The first place is the town on your Day Dial.', 'Первое место в списке выбрано на циферблате дня.')}</p></div>`;
  return h + wxCredit(N.uk);
}
function wxFound() {
  const q = (S.wxq || '').trim().toLowerCase().replace(/ё/g, 'е'); if (q.length < 2) return '';
  const m = x => [x.n, x.ru].some(n => n.toLowerCase().replace(/ё/g, 'е').split(/[ -]/).some((_, i, a) => a.slice(i).join(' ').startsWith(q.replace(/-/g, ' ')))), L = wxTowns().filter(m).slice(0, 8);
  return L.length ? L.map(x => `<button class="chip" data-act="wx-add" data-v="${esc(x.n)}" translate="no">${esc(wxName(x))}</button>`).join('') : `<p class="note-s">${T2('Not on the list. Try the nearest bigger town.', 'Нет в списке. Попробуй ближайший город побольше.')}</p>`;
}
const wxSave = L => { S.settings.wx = Object.assign({}, S.settings.wx, { saved: L }); saveSettings(); };
const weatherSheet = k => k === 'wx' ? wxHTML() : undefined;
function weatherInput(t) { if (t.id !== 'wx-q') return false; S.wxq = t.value; const r = $('#wx-res'); if (r) r.innerHTML = wxFound(); return true; }
function weatherAct(act, b) {
  const v = b.dataset.v, pick = k => { WXS.pick = k; wxKeep(); renderSheet(); if (S.view === 'home') render(); };
  switch (act) {
    case 'wx-open': S.wxq = ''; openSheet('wx'); break;
    case 'wx-pick': pick(v); break;
    case 'wx-add': { const L = (S.settings.wx || {}).saved || []; if (!L.includes(v)) wxSave(L.concat(v).slice(-8)); S.wxq = ''; pick(v); break; }
    case 'wx-del': { const L = (S.settings.wx || {}).saved || []; wxSave(L.filter(x => x !== v)); if (WXS.pick === v) WXS.pick = ''; pick(WXS.pick); toast(T2('Place removed', 'Место убрано'), () => { wxSave(L); renderSheet(); }); break; }
    case 'wx-here': wxHereOn(); break;
    default: return false;
  }
  return true;
}
