/* The weather rules without a page:  node test/outfit.test.js */
const WX = require('../src/outfit.js'); let bad = 0, n = 0;
const eq = (what, got, want) => { n++; const a = JSON.stringify(got), b = JSON.stringify(want); if (a !== b) { bad++; console.log('✗', what, '\n   got ', a, '\n   want', b); } };
const H = 3600000, T0 = Date.UTC(2026, 11, 24, 16), R = { lat: 53.8043, lon: -1.5481 }, hr = (o = {}, i = 0) => ({ t: T0 + i * H, c: 10, f: 10, p: 0, mm: 0, w: 3, v: 5, g: 8, day: true, ...o }), W = (...L) => WX.wear(L.map(hr));

// asking
const u = new URL(WX.url(R)), q = u.searchParams;
eq('host', u.host, 'api.open-meteo.com'); eq('rounded', [q.get('latitude'), q.get('longitude')], ['53.8', '-1.55']); eq('UK time zone', q.get('timezone'), 'Europe/London'); eq('Met Office', q.get('models'), 'ukmo_seamless');
eq('10 or fewer things', q.get('hourly').split(',').length <= 10, true); eq('no fake 15 minutes', u.href.includes('minutely'), false); eq('no key', /key|token/i.test(u.href), false); eq('wind name', q.get('hourly').includes('wind_speed_10m'), true);
const a = new URL(WX.url({ lat: 55.75, lon: 37.62 })).searchParams; eq('Moscow: its own time', [a.get('timezone'), a.get('models')], ['auto', null]);
eq('where the UK is', [[51.5, -.12], [57.1, -2.1], [54.6, -5.9], [60.15, -1.15], [53.35, -6.26], [50.95, 1.85], [48.85, 2.35]].map(([lat, lon]) => WX.inUK({ lat, lon })), [true, true, true, true, false, false, false]);

// reading the answer
const J = { timezone: 'Europe/London', hourly: { time: [T0 / 1000, T0 / 1000 + 3600], temperature_2m: [4.2, 3], apparent_temperature: [1, null], precipitation_probability: [null, 60], precipitation: [.6, 0], weather_code: [61, 0], wind_speed_10m: [12, 10], wind_gusts_10m: [20, 15], is_day: [0, 1] } };
const S = WX.shape(J); eq('shape', S.h[0], { t: T0, c: 4.2, f: 1, p: null, mm: .6, w: 61, v: 12, g: 20, day: false }); eq('no feels-like: use the real one', S.h[1].f, 3); eq('no chance given: use the amount', WX.wetness(S.h[0]), 80);
eq('not a forecast', [null, {}, { error: true, reason: 'x' }, { hourly: { time: [] } }, { hourly: { time: ['<b>'], temperature_2m: ['x'] } }].map(WX.shape), [null, null, null, null, null]); eq('odd time zone', WX.shape({ ...J, timezone: '<img>' }).tz, 'Europe/London');

// keeping it
const c = { at: T0, w: S }; eq('fresh at 44 min', WX.state(c, T0 + 44 * 60000), 'fresh'); eq('old at 46 min', WX.state(c, T0 + 46 * 60000), 'old'); eq('TTL is 30 to 60 min', WX.FRESH >= 30 * 60000 && WX.FRESH <= H, true);
eq('nothing left to show', WX.state(c, T0 + 3 * H), 'none'); eq('nothing kept', WX.state(null, T0), 'none'); eq('clock moved back', WX.state(c, T0 - H), 'old');
eq('fresh: don\'t ask', WX.due(c, T0 + 60000), false); eq('old: ask', WX.due(c, T0 + H), true); eq('just failed: wait', WX.due(c, T0 + H, T0 + H - 60000), false); eq('failed a while ago: ask', WX.due(c, T0 + H, T0 + H - 6 * 60000), true);
eq('one place for all of town', WX.key(R), WX.key({ lat: 53.8049, lon: -1.5479 }));
eq('from this hour', WX.ahead(S, T0 + 59 * 60000)[0].t, T0); eq('then the next', WX.ahead(S, T0 + H)[0].t, T0 + H);

// what to wear
const tops = f => W({ f }).top; eq('tops at the edges', [-.1, 0, 5.9, 6, 11.9, 12, 16.9, 17, 21.9, 22].map(tops), ['heavy', 'warm', 'warm', 'jacket', 'jacket', 'light', 'light', 'layer', 'layer', 'tee']);
eq('dressed for the coldest hour', W({ f: 14 }, { f: 4 }).top, 'warm'); eq('and layers for a big change', W({ f: 18 }, { f: 9 }).extra.includes('layers'), true); eq('freezing', W({ f: -3 }).extra, ['gloves', 'scarf']);
eq('dry', W({}).extra, []); eq('might rain', W({ p: 30 }).extra, ['packbrolly']); eq('will rain', W({ p: 70 }).extra, ['waterproof', 'umbrella']); eq('rain and wind: no umbrella', W({ p: 70, v: 25 }).extra, ['waterproof', 'windproof']); eq('might rain, windy', W({ p: 30, v: 22 }).extra, ['hood', 'windproof']);
eq('19 mph is not windy, 20 is', [W({ v: 19 }).windy, W({ v: 20 }).windy], [false, true]); eq('gusts count', W({ v: 12, g: 40 }).windy, true); eq('amount with no chance', W({ p: null, mm: .8 }).extra, ['waterproof', 'umbrella']);
eq('snow', W({ f: -2, w: 73, p: 80, mm: 1 }).extra, ['gloves', 'scarf', 'boots']); eq('storm: no umbrella', W({ w: 95, p: 90, f: 14 }).extra, ['waterproof']); eq('sun', W({ f: 23, w: 0 }).extra, ['shades']); eq('no shades at night', W({ f: 23, w: 0, day: false }).extra, []); eq('no hours', WX.wear([]), null);

// which hours count, on the place's own clock (UTC here)
const ck = t => ({ d: new Date(t).toISOString().slice(0, 10), h: new Date(t).getUTCHours() }), day2 = { h: Array.from({ length: 48 }, (_, i) => ({ t: Date.UTC(2026, 11, 24, i) })) };
const sp = h => { const r = WX.span(day2, Date.UTC(2026, 11, 24, h, 30), ck); return [r.day, ck(r.L[0].t).h, r.L.length]; };
eq('afternoon: the rest of today', sp(16), [0, 16, 7]); eq('evening: tomorrow', sp(21), [1, 7, 14]); eq('small hours: today from 6', sp(3), [0, 6, 17]); eq('nothing left', WX.span(day2, Date.UTC(2026, 11, 27), ck), { L: [], day: 0 });

// when it rains
const rn = P => { const r = WX.rain(P.map((p, i) => hr({ p }, i))), i = t => t == null ? null : (t - T0) / H; return [i(r.from), i(r.to), !!r.now, r.max]; };
eq('later', rn([0, 10, 60, 80, 20]), [2, 4, false, 80]); eq('now, easing', rn([70, 60, 10]), [0, 2, true, 70]); eq('all day', rn([70, 60, 90]), [0, null, true, 90]); eq('dry', rn([0, 20, 5]), [null, null, false, 20]);

console.log(bad ? `${bad} of ${n} failed` : `outfit: all ${n} passed`); process.exit(bad ? 1 : 0);
