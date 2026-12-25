/* Open-Meteo answers in the shape ukmo_seamless gives, made here so no test asks the internet. Values are made up.
   ukmo('2027-03-28') is 48 hours from UK midnight that day; o changes or drops things. */
const LON = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const clock = t => { const o = {}; for (const x of LON.formatToParts(t)) o[x.type] = x.value; return { d: `${o.year}-${o.month}-${o.day}`, h: +o.hour, t: o.hour + ':' + o.minute }; };
function midnight(d) { let t = Date.parse(d + 'T00:00:00Z'); if (clock(t).h === 1) t -= 3600000; return t; }
function ukmo(d, o = {}) {
  const end = new Date(Date.parse(d + 'T00:00:00Z') + 2 * 864e5).toISOString().slice(0, 10), a = midnight(d), n = (midnight(end) - a) / 3600000, L = f => Array.from({ length: n }, (_, i) => typeof f === 'function' ? f(i) : f); // 47, 48 or 49 hours
  const hourly = { time: L(i => a / 1000 + i * 3600), temperature_2m: L(8), apparent_temperature: L(5), precipitation_probability: L(10), precipitation: L(0), weather_code: L(3), wind_speed_10m: L(9), wind_gusts_10m: L(18), is_day: L(i => +(i % 24 >= 7 && i % 24 < 18)) };
  for (const k in o) if (o[k] === undefined) delete hourly[k]; else hourly[k] = L(o[k]);
  return { latitude: 53.8, longitude: -1.55, generationtime_ms: .2, utc_offset_seconds: clock(a).h, timezone: 'Europe/London', timezone_abbreviation: 'GMT', hourly_units: { time: 'unixtime' }, hourly };
}
const error = reason => ({ error: true, reason });
module.exports = { ukmo, clock, midnight, error };
