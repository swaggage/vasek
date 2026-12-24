/* =====================================================================================================
   LIVE BUSES AND TRAINS, THE RULES (no page, no internet, so test/transit.test.js can run it on its own)
   Three services, each read into the same short list { line, to, at: the timetable, ex: expected or null, st, plat, why }:
     rbus  Reading Buses open data, one stop (SIRI-SM, XML or JSON): real predictions
     rail  Rail Data Marketplace, Live Departure Board, one station (JSON)
     bods  the Department for Transport's Bus Open Data Service (SIRI-VM). It says where buses ARE, not when they'll come,
           so it has its own list (where) and never changes a time.
   st: live = has an expected time, plan = timetable only, late = "Delayed" with no time, off = cancelled.
   Every answer is treated as untrusted: read as text, cut short, and refused if it isn't what was asked for.
   Addresses and names checked on 24/12/2026 from other people's working code, because the services themselves couldn't be
   reached from where this was written. Nothing here has been tried with a real key yet: docs/experiments-transit-fsrs.md.
   ===================================================================================================== */
const TP = (() => {
  const M = 60000, BIG = 2e6, MOST = 200, floor = t => Math.floor(t / M) * M;
  const text = (s, n = 80) => String(s ?? '').replace(/<[^>]{0,200}>/g, '').replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u206F\s]+/g, ' ').trim().slice(0, n);
  const plain = s => s.replace(/&(lt|gt|quot|apos|amp|#\d{1,6});/g, (m, k) => k[0] === '#' ? String.fromCodePoint(Math.min(0x10FFFF, +k.slice(1))) : { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }[k]);
  const when = s => { if (typeof s !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(s)) return null; const t = Date.parse(s); return isNaN(t) ? null : floor(t); };

  /* ---------- SIRI ---------- */
  const strip = s => s.replace(/<(\/?)[A-Za-z][\w.-]{0,40}:/g, '<$1'); // <siri:LineRef> is <LineRef>
  function parts(x, tag) { const out = [], a = '<' + tag + '>', z = '</' + tag + '>'; let i = 0; while (out.length < MOST && (i = x.indexOf(a, i)) >= 0) { const j = x.indexOf(z, i); if (j < 0) break; out.push(x.slice(i + a.length, j)); i = j + z.length; } return out; }
  const inXml = x => k => { const i = x.indexOf('<' + k + '>'), j = i < 0 ? -1 : x.indexOf('</' + k + '>', i); return j < 0 ? '' : plain(x.slice(i + k.length + 2, j)).trim(); };
  const flat = v => Array.isArray(v) ? flat(v[0]) : v && typeof v === 'object' ? flat(v.value) : v == null ? '' : String(v), list = v => Array.isArray(v) ? v : v ? [v] : [];
  function visits(s, box, item) { // a reader for each thing in the answer, or null when it isn't one
    if (typeof s !== 'string' || !s || s.length > BIG) return null; const t = s.trimStart();
    if (t[0] === '{') { try { const j = JSON.parse(t), d = ((j.Siri || j).ServiceDelivery || {})[box]; if (!d) return null; return list(d).flatMap(x => list(x[item])).slice(0, MOST).map(v => { const J = v.MonitoredVehicleJourney || {}, all = Object.assign({}, v, J, J.MonitoredCall, J.VehicleLocation); return k => flat(all[k]); }); } catch (_) { return null; } }
    const x = strip(t); return x.includes('<Siri') && x.includes('<' + box) ? parts(x, item).map(inXml) : null;
  }
  function bus(s) {
    const L = visits(s, 'StopMonitoringDelivery', 'MonitoredStopVisit'); if (!L) return null;
    return L.map(f => {
      const at = when(f('AimedDepartureTime')) ?? when(f('AimedArrivalTime')), ex = when(f('ExpectedDepartureTime')) ?? when(f('ExpectedArrivalTime')), off = /cancel/i.test(f('DepartureStatus') + f('ArrivalStatus')); if (at == null && ex == null) return null;
      return { line: clip(f('PublishedLineName') || f('LineRef'), 12), to: clip(f('DestinationName'), 60), at: at ?? ex, ex: off ? null : ex, st: off ? 'off' : ex != null ? 'live' : 'plan', plat: '', why: '' };
    }).filter(Boolean).sort((a, b) => (a.ex ?? a.at) - (b.ex ?? b.at));
  }
  const clip = (s, n) => String(s).replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u206F\s]+/g, ' ').trim().slice(0, n);
  function where(s, now, line) { // buses seen in the last 10 minutes
    const L = visits(s, 'VehicleMonitoringDelivery', 'VehicleActivity'); if (!L) return null;
    return L.map(f => ({ line: clip(f('PublishedLineName') || f('LineRef'), 12), to: clip(f('DestinationName'), 60), lat: parseFloat(f('Latitude')), lon: parseFloat(f('Longitude')), at: when(f('RecordedAtTime')) }))
      .filter(v => isFinite(v.lat) && isFinite(v.lon) && Math.abs(v.lat) + Math.abs(v.lon) > .01 && v.at != null && now - v.at < 10 * M && v.at - now < 2 * M && same(v.line, line));
  }
  function km(a, b, c, d) { const r = Math.PI / 180, h = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); }

  /* ---------- trains: the board only says "08:16", on the UK's clock ---------- */
  const UK = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  function clock(s, now) { const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(s || ''); if (!m) return null; const [h, i] = UK.format(now).split(':').map(Number); let g = m[1] * 60 + +m[2] - h * 60 - i; if (g < -720) g += 1440; if (g > 720) g -= 1440; return floor(now) + g * M; } // the nearest one, so 00:07 after 23:50 is tomorrow
  function rail(j, now) {
    if (!j || typeof j !== 'object' || Array.isArray(j) || !(j.crs || j.locationName)) return null;
    return list(j.trainServices).slice(0, MOST).map(x => {
      const at = clock(x && x.std, now); if (at == null) return null; const off = x.isCancelled === true || /^cancel/i.test(x.etd || ''), ex = off ? null : /^on time$/i.test(x.etd || '') ? at : clock(x.etd, now);
      return { line: '', to: text(((list(x.destination)[0]) || {}).locationName, 60), at, ex, st: off ? 'off' : ex != null ? 'live' : 'late', plat: text(x.platform, 5), why: text(off ? x.cancelReason || x.delayReason : x.delayReason, 160) };
    }).filter(Boolean).sort((a, b) => a.at - b.at);
  }

  /* ---------- which one to get ---------- */
  const same = (a, b) => !b || String(a).toLowerCase() === String(b).trim().toLowerCase();
  function pick(L, { now, walk, ride, by, line }) { // walk and ride in minutes, by: when you have to be there
    const mine = L.filter(x => same(x.line, line)), t = x => x.ex ?? x.at, can = mine.filter(x => (x.st === 'live' || x.st === 'plan') && t(x) - walk * M >= floor(now)).sort((a, b) => t(a) - t(b)), good = can.filter(x => t(x) + ride * M <= by), go = good[good.length - 1] || can[0] || null;
    return { go, leave: go ? t(go) - walk * M : null, late: go && !good.length ? Math.ceil((t(go) + ride * M - by) / M) : 0, off: mine.filter(x => x.st === 'off' && x.at >= now && x.at + ride * M <= by) };
  }

  /* ---------- asking ---------- */
  const OK = { rbus: c => /^[0-9A-Za-z]{6,16}$/.test(c.stop || ''), rail: c => /^[A-Za-z]{3}$/.test(c.stop || '') && (!c.to || /^[A-Za-z]{3}$/.test(c.to)), bods: c => /^[0-9A-Za-z]{2,8}$/.test(c.op || '') && /^[0-9A-Za-z-]{1,8}$/.test(c.line || '') };
  function ask(src, c, key) { // { url, headers } or null when something is missing or odd
    key = String(key || '').trim(); if (!key || !OK[src] || !OK[src](c)) return null; const k = encodeURIComponent(key);
    if (src === 'rbus') return { url: `https://reading-opendata.r2p.com/api/v1/siri-sm?location=${c.stop}&api_token=${k}`, headers: {} }; // both bus services only take the key in the address
    if (src === 'bods') return { url: `https://data.bus-data.dft.gov.uk/api/v1/datafeed/?operatorRef=${c.op.toUpperCase()}&lineRef=${c.line}&api_key=${k}`, headers: {} };
    return { url: `https://api1.raildata.org.uk/1010-live-departure-board-dep1_2/LDBWS/api/20220120/GetDepBoardWithDetails/${c.stop.toUpperCase()}?numRows=10&timeWindow=120${c.to ? `&filterCrs=${c.to.toUpperCase()}&filterType=to` : ''}`, headers: { 'x-apikey': key } };
  }
  const fault = s => s === 401 || s === 403 ? 'key' : s === 429 ? 'busy' : s === 400 || s === 404 ? 'stop' : 'down';
  const wait = (f, n = 1) => !f ? M : f === 'busy' ? 10 * M : f === 'down' ? Math.min(30, 2 ** n) * M : 60 * M; // how long to leave it before asking again
  const age = (at, now) => now < at - M || now - at > 10 * M ? 'gone' : now - at > 2 * M ? 'old' : 'live';
  return { bus, where, rail, km, pick, ask, fault, wait, age, OK };
})();
if (typeof module !== 'undefined') module.exports = TP;
