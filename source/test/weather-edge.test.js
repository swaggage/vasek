/* Awkward weather answers: clocks changing, missing rain, refusals:  node test/weather-edge.test.js */
const WX = require('../src/outfit.js'), O = require('./fixtures/openmeteo.js'); let bad = 0, n = 0;
const eq = (what, got, want) => { n++; const a = JSON.stringify(got), b = JSON.stringify(want); if (a !== b) { bad++; console.log('✗', what, '\n   got ', a, '\n   want', b); } };
const H = 3600000, ck = O.clock, at = (d, h) => O.midnight(d) + h * H, hours = L => L.map(x => ck(x.t).t);

// the clocks go forward on 28/03/2027: 01:00 doesn't exist
const sp = WX.shape(O.ukmo('2027-03-28')); eq('spring: 47 hours', sp.h.length, 47); eq('spring: straight from 00:00 to 02:00', hours(sp.h.slice(0, 3)), ['00:00', '02:00', '03:00']);
let s = WX.span(sp, at('2027-03-28', 0) + 1800000, ck); eq('spring: dressed for 06:00 to 22:00 that day', [s.day, hours(s.L)[0], hours(s.L).pop(), s.L.length], [0, '06:00', '22:00', 17]);
s = WX.span(WX.shape(O.ukmo('2027-03-27')), Date.parse('2027-03-27T21:30:00Z'), ck); eq('the evening before: tomorrow 07:00 to 20:00, on the new time', [s.day, hours(s.L)[0], hours(s.L).pop(), s.L.length], [1, '07:00', '20:00', 14]);
// and back on 31/10/2027: 01:00 comes twice
const au = WX.shape(O.ukmo('2027-10-31')); eq('autumn: 49 hours', au.h.length, 49); eq('autumn: 01:00 twice, an hour apart', [hours(au.h.slice(0, 4)), (au.h[2].t - au.h[1].t) / H], [['00:00', '01:00', '01:00', '02:00'], 1]);
eq('in the second 01:00, the first is over', WX.ahead(au, au.h[2].t + 60000, 1)[0].t, au.h[2].t); s = WX.span(au, au.h[2].t, ck); eq('autumn: still 06:00 to 22:00', [hours(s.L)[0], s.L.length], ['06:00', 17]);
eq('rain that starts in the second 01:00', WX.rain(WX.shape(O.ukmo('2027-10-31', { precipitation_probability: i => i === 2 ? 80 : 0 })).h).from, au.h[2].t);
eq('a forecast kept over the change is still 45 minutes old, not 105', WX.state({ at: au.h[1].t + 30 * 60000, w: au }, au.h[2].t + 10 * 60000), 'fresh');

// rain that isn't in the answer: "no rain" would be a guess
const no = WX.shape(O.ukmo('2027-02-11', { precipitation: undefined, precipitation_probability: undefined })), nul = WX.shape(O.ukmo('2027-02-11', { precipitation: null, precipitation_probability: null })), day = w => w.h.slice(8, 20);
eq('no rain figures at all: says it doesn’t know', [WX.rain(day(no)).unknown, WX.rain(day(nul)).unknown], [true, true]); eq('and doesn’t pack an umbrella on a guess', WX.wear(day(no)).rain, 0); eq('but the weather code still counts', [WX.rain(day(WX.shape(O.ukmo('2027-02-11', { precipitation: null, precipitation_probability: null, weather_code: 63 })))).unknown, WX.wear(day(WX.shape(O.ukmo('2027-02-11', { precipitation: null, precipitation_probability: null, weather_code: 63 })))).rain], [undefined, 2]);
eq('only the chance missing: the amount is used', (r => [r.unknown, r.from != null])(WX.rain(day(WX.shape(O.ukmo('2027-02-11', { precipitation_probability: undefined, precipitation: .8 }))))), [undefined, true]); eq('only the amount missing: the chance is used', (r => [r.unknown, r.max])(WX.rain(day(WX.shape(O.ukmo('2027-02-11', { precipitation: undefined, precipitation_probability: 70 }))))), [undefined, 70]);
eq('the 2 km part ends and the 10 km part has no chance: both read', (r => [r.unknown, ck(r.from).t])(WX.rain(day(WX.shape(O.ukmo('2027-02-11', { precipitation_probability: i => i < 12 ? 5 : null, precipitation: i => i === 15 ? 1.2 : 0 }))))), [undefined, '15:00']);
eq('a dry day is still a dry day', (r => [r.unknown, r.from, r.max])(WX.rain(day(WX.shape(O.ukmo('2027-02-11'))))), [undefined, null, 10]);

// holes and nonsense
eq('hours with no temperature are left out', WX.shape(O.ukmo('2027-02-11', { temperature_2m: i => i % 2 ? null : 4 })).h.length, 24); eq('no temperature anywhere: not a forecast', WX.shape(O.ukmo('2027-02-11', { temperature_2m: null })), null); eq('no wind or daylight: still a forecast', WX.wear(day(WX.shape(O.ukmo('2027-02-11', { wind_speed_10m: undefined, wind_gusts_10m: undefined, is_day: undefined })))).windy, false);
eq('words where numbers go', WX.shape(O.ukmo('2027-02-11', { precipitation: '1.2', precipitation_probability: '<img src=x>', wind_speed_10m: 'NaN' })).h.every(x => typeof x.mm === 'number' && x.p === null && x.v === 0), true); eq('lists of different lengths', (() => { const j = O.ukmo('2027-02-11'); j.hourly.precipitation = [0, 0]; j.hourly.apparent_temperature = []; return WX.shape(j).h.length; })(), 48);
eq('error answers aren’t forecasts', [O.error('Minutely API request limit exceeded. Please try again in one minute.'), O.error('Daily API request limit exceeded. Please try again tomorrow.'), { hourly: null }, [], '']. map(WX.shape), [null, null, null, null, null]);

// being told no
const c = { at: 0, w: null }, T = Date.UTC(2027, 1, 11, 12), M = 60000; eq('429: left alone for an hour', [WX.due(null, T + 59 * M, T, 429), WX.due(null, T + 61 * M, T, 429)], [false, true]); eq('500 or no answer: 5 minutes', [500, 503, undefined].map(x => [WX.due(null, T + 4 * M, T, x), WX.due(null, T + 6 * M, T, x)]), Array(3).fill([false, true]));
eq('the last forecast stays up while it waits', WX.state({ at: T - 2 * H, w: WX.shape(O.ukmo('2027-02-11')) }, T), 'old');
console.log(bad ? `${bad} of ${n} failed` : `weather edges: all ${n} passed`); process.exit(bad ? 1 : 0);
