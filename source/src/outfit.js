/* =====================================================================================================
   WEATHER, THE RULES (no page, no network, so test/outfit.test.js can run it on its own)
   What to ask Open-Meteo for, how to read its answer, how long to keep it, and what to wear.
   Names checked against https://open-meteo.com/en/docs and /en/docs/ukmo-api on 24/12/2026.
   We ask for hours, never "minutely_15": outside Central Europe and North America those are only hours filled in
   between, so they would look more exact about rain than they are.
   ===================================================================================================== */
const WX = (() => {
  const HOURLY = ['temperature_2m', 'apparent_temperature', 'precipitation_probability', 'precipitation', 'weather_code', 'wind_speed_10m', 'wind_gusts_10m', 'is_day']; // 8: more than 10 would count as two calls
  const FRESH = 45 * 60000, KEEP = 24 * 3600000, WAIT = 5 * 60000, BUSY = 3600000; // a forecast is good for 45 minutes, still shown for a day with no internet, a failed try waits 5 minutes, and "too many requests" an hour
  const round = n => Math.round(n * 100) / 100, key = p => round(p.lat) + ',' + round(p.lon); // about a kilometre: enough for weather, and not your address
  const inUK = p => p.lat > 49.8 && p.lat < 60.9 && p.lon > -8.7 && p.lon < 1.8 && !(p.lat < 51.1 && p.lon > 1.45) && !(p.lon < -5.45 && p.lat < 54 && p.lat > 51.2); // near enough: not Calais, not the Republic
  function url(p) {
    const uk = inUK(p), q = [`latitude=${round(p.lat)}`, `longitude=${round(p.lon)}`, `hourly=${HOURLY.join(',')}`, 'wind_speed_unit=mph', 'timeformat=unixtime', 'forecast_days=2', `timezone=${uk ? 'Europe%2FLondon' : 'auto'}`];
    if (uk) q.push('models=ukmo_seamless'); // the Met Office's own 2 km forecast, then its 10 km one
    return 'https://api.open-meteo.com/v1/forecast?' + q.join('&');
  }
  const num = v => typeof v === 'number' && isFinite(v) ? v : null;
  function shape(j) { // Open-Meteo's answer, cut down to what's kept, or null if it isn't one
    const h = j && j.hourly; if (!h || !Array.isArray(h.time) || !Array.isArray(h.temperature_2m)) return null;
    const g = (k, i) => Array.isArray(h[k]) ? num(h[k][i]) : null, L = [];
    h.time.slice(0, 72).forEach((t, i) => { const c = g('temperature_2m', i); if (num(t) == null || c == null) return; L.push({ t: t * 1000, c, f: g('apparent_temperature', i) ?? c, p: g('precipitation_probability', i), mm: g('precipitation', i) || 0, w: g('weather_code', i), v: g('wind_speed_10m', i) || 0, g: g('wind_gusts_10m', i) || 0, day: g('is_day', i) !== 0 }); if (g('precipitation_probability', i) == null && g('precipitation', i) == null) L[L.length - 1].nr = 1; }); // nr: nothing about rain in this hour, which isn't the same as dry
    let tz = 'Europe/London'; try { new Intl.DateTimeFormat('en-GB', { timeZone: j.timezone }); if (typeof j.timezone === 'string') tz = j.timezone; } catch (_) { }
    return L.length ? { tz, h: L } : null;
  }
  const state = (c, now) => !c || !c.w ? 'none' : now - c.at < FRESH && now >= c.at ? 'fresh' : now - c.at < KEEP && ahead(c.w, now, 1).length ? 'old' : 'none';
  const due = (c, now, failed, code) => state(c, now) !== 'fresh' && !(failed && now - failed < (code === 429 ? BUSY : WAIT) && now >= failed); // is it time to ask again? code: what the last answer said
  const ahead = (w, now, n = 12) => w.h.filter(x => x.t + 3600000 > now).slice(0, n); // this hour and the ones after it
  const kind = w => w == null ? 'cloud' : w >= 95 ? 'storm' : (w >= 71 && w <= 77) || w === 85 || w === 86 ? 'snow' : w === 56 || w === 57 || w === 66 || w === 67 ? 'ice' : w >= 51 ? 'rain' : w === 45 || w === 48 ? 'fog' : w === 3 ? 'cloud' : w === 2 ? 'part' : 'clear';
  const wetness = x => x.p != null ? x.p : x.nr ? (/rain|ice|snow|storm/.test(kind(x.w)) ? 80 : 0) : x.mm >= .5 ? 80 : x.mm >= .1 ? 45 : 0; // the Met Office part sometimes gives no chance, only an amount

  /* What to wear for these hours. top: heavy, warm, jacket, light, layer, tee. The words live in weather.js, in both languages. */
  function wear(L) {
    if (!L.length) return null;
    const lo = Math.min(...L.map(x => x.f)), hi = Math.max(...L.map(x => x.f)), wet = Math.max(...L.map(wetness)), mm = Math.max(...L.map(x => x.mm)), wind = Math.max(...L.map(x => x.v)), gust = Math.max(...L.map(x => x.g)), ks = L.map(x => kind(x.w));
    const top = lo < 0 ? 'heavy' : lo < 6 ? 'warm' : lo < 12 ? 'jacket' : lo < 17 ? 'light' : lo < 22 ? 'layer' : 'tee', snow = ks.includes('snow'), storm = ks.includes('storm'), ice = ks.includes('ice') || (lo < 1 && wet >= 50), rain = wet >= 50 || mm >= .5 ? 2 : wet >= 25 || mm >= .1 ? 1 : 0, windy = wind >= 20 || gust >= 35;
    const X = []; if (top === 'heavy') X.push('gloves'); if (top === 'heavy' || top === 'warm') X.push('scarf');
    if (snow || ice) X.push('boots'); if (rain === 2 && !snow) X.push('waterproof'); if (rain && !snow && !windy && !storm) X.push(rain === 2 ? 'umbrella' : 'packbrolly'); if (rain === 1 && (windy || storm) && !snow) X.push('hood');
    if (windy) X.push('windproof'); if (hi - lo >= 8) X.push('layers'); if (L.some((x, i) => x.day && (ks[i] === 'clear' || ks[i] === 'part')) && hi >= 17) X.push('shades');
    return { top, extra: X, lo, hi, wet, mm, wind, gust, rain, windy, snow, storm, ice };
  }
  /* When rain is likely: { now } if this hour is wet, otherwise the first wet hour, and when it eases. Whole hours, because that's what the forecast is. */
  function rain(L) {
    const wet = x => wetness(x) >= 50 || x.mm >= .3, a = L.findIndex(wet); if (a < 0) { const m = L.reduce((b, x) => wetness(x) > wetness(b) ? x : b, L[0]); return Object.assign({ from: null, to: null, max: m ? wetness(m) : 0, at: m ? m.t : null }, L.filter(x => x.nr).length * 4 > L.length ? { unknown: true } : {}); } // more than a quarter of the hours say nothing about rain
    let b = a; while (b < L.length && wet(L[b])) b++; return { from: L[a].t, to: b < L.length ? L[b].t : null, now: a === 0, max: Math.max(...L.slice(a, b).map(wetness)) };
  }
  /* The hours to dress for: the rest of today between 6 and 23, or from nine in the evening, tomorrow's 7 to 20. clock(t) gives { d, h } at the place itself. */
  function span(w, now, clock) {
    const L = ahead(w, now, 48); if (!L.length) return { L: [], day: 0 };
    const c = clock(now), next = L.map(x => clock(x.t).d).find(d => d !== c.d), late = c.h >= 21, L1 = late && next ? L.filter(x => { const k = clock(x.t); return k.d === next && k.h >= 7 && k.h <= 20; }) : L.filter(x => { const k = clock(x.t); return k.d === c.d && k.h >= (c.h < 6 ? 6 : 0) && k.h <= 22; });
    return L1.length ? { L: L1, day: late && next ? 1 : 0 } : { L: L.slice(0, 12), day: 0 };
  }
  return { span, HOURLY, FRESH, KEEP, WAIT, round, key, inUK, url, shape, state, due, ahead, kind, wetness, wear, rain };
})();
if (typeof module !== 'undefined') module.exports = WX;
