/* Live buses and trains, without a page or the internet:  node test/transit.test.js */
const TP = require('../src/transit-core.js'), X = require('./fixtures/transit.json'); let bad = 0, n = 0;
const eq = (what, got, want) => { n++; const a = JSON.stringify(got), b = JSON.stringify(want); if (a !== b) { bad++; console.log('✗', what, '\n   got ', a, '\n   want', b); } };
const M = 60000, NOW = Date.parse('2027-02-11T08:01:00Z'), hm = t => t == null ? null : new Date(t).toISOString().slice(11, 16), row = x => [x.line, x.to, hm(x.at), hm(x.ex), x.st];

// the local bus service
const B = TP.bus(X.bus); eq('buses, soonest first', B.map(row), [['21', 'University & Hillside', '08:05', null, 'plan'], ['9', 'Town <b>centre</b>', '08:12', '08:11', 'live'], ['21', 'University & Hillside', '08:20', '08:27', 'live'], ['21', 'University', '08:35', null, 'off']]);
eq('not a bus answer', ['', null, '<html>Sign in</html>', '{"error":"x"}'].map(TP.bus), [null, null, null, null]); eq('a stop with nothing due is an empty list', TP.bus('<Siri><ServiceDelivery><StopMonitoringDelivery></StopMonitoringDelivery></ServiceDelivery></Siri>'), []);
eq('with a prefix on every tag', TP.bus(X.bus.replace(/<(\/?)(?=[A-Z])/g, '<$1siri:')).length, 4); eq('the same thing as JSON', TP.bus(JSON.stringify({ Siri: { ServiceDelivery: { StopMonitoringDelivery: { MonitoredStopVisit: [{ MonitoredVehicleJourney: { LineRef: '21', DestinationName: 'Uni', MonitoredCall: { AimedDepartureTime: '2027-02-11T08:20:00Z', ExpectedDepartureTime: '2027-02-11T08:27:10Z' } } }] } } } })).map(row), [['21', 'Uni', '08:20', '08:27', 'live']]);
eq('a huge answer is refused, not chewed on', TP.bus('<Siri><StopMonitoringDelivery>' + 'x'.repeat(3e6)), null); const t0 = Date.now(); TP.bus('<Siri><StopMonitoringDelivery>' + '<MonitoredStopVisit>'.repeat(20000)); eq('and broken ones don’t hang', Date.now() - t0 < 500, true);

// trains
const R = TP.rail(X.rail, NOW); eq('trains', R.map(row), [['', 'London King’s Cross', '08:10', '08:10', 'live'], ['', 'London King’s Cross', '08:16', '08:24', 'live'], ['', 'London King’s Cross', '08:22', null, 'late'], ['', 'London King’s Cross', '08:30', null, 'off'], ['', 'York', '08:41', '08:41', 'live']]);
eq('platform and reason, as plain text', [R[0].plat, R[1].why, R[3].why], ['9', 'This train has been delayed by a signal fault', 'This train has been cancelled because of a shortage of train crew']); eq('nothing running', [TP.rail({ locationName: 'Leeds', trainServices: null }, NOW), TP.rail({ locationName: 'Leeds' }, NOW)], [[], []]); eq('not a board', [null, {}, [], 'x', { Message: 'Forbidden' }].map(j => TP.rail(j, NOW)), [null, null, null, null, null]);
const one = (std, etd, now) => { const x = TP.rail({ crs: 'LDS', trainServices: [{ std, etd, destination: [] }] }, Date.parse(now))[0]; return x && [new Date(x.at).toISOString().slice(0, 16), x.ex && new Date(x.ex).toISOString().slice(0, 16)]; };
eq('over midnight', one('23:58', '00:07', '2027-02-11T23:50:00Z'), ['2027-02-11T23:58', '2027-02-12T00:07']); eq('already tomorrow', one('00:20', 'On time', '2027-02-11T23:50:00Z'), ['2027-02-12T00:20', '2027-02-12T00:20']); eq('summer time: the board shows the UK clock', one('09:10', '09:15', '2027-07-01T08:00:00Z'), ['2027-07-01T08:10', '2027-07-01T08:15']); eq('a bad time is left out', one('later', 'On time', '2027-02-11T08:00:00Z'), undefined);

// BODS says where buses are, not when they come
const V = TP.where(X.bods, NOW, '21'); eq('only fresh ones, on your line, that are somewhere', V.map(v => [v.line, v.lat, v.lon, hm(v.at)]), [['21', 53.7955, -1.5491, '08:00']]); eq('never offered as a time', 'ex' in V[0], false);

// which one to get, and when to leave
const at = s => Date.parse('2027-02-11T' + s + ':00Z'), P = (L, o) => { const r = TP.pick(L, { now: NOW, walk: 5, ride: 20, by: at('09:00'), ...o }); return [r.go && hm(r.go.ex ?? r.go.at), hm(r.leave), r.late, r.off.map(x => hm(x.at))]; };
eq('the last bus that still gets you there', P(B, { line: '21' }), ['08:27', '08:22', 0, ['08:35']]); eq('any line', P(B, { by: at('08:35') }), ['08:11', '08:06', 0, []]); eq('nothing gets you there in time: the first one, and how late', P(B, { line: '21', by: at('08:40') }), ['08:27', '08:22', 7, []]);
eq('trains: a delay with no time isn’t trusted', P(R, { by: at('08:50') }), ['08:24', '08:19', 0, ['08:30']]); eq('the one before a cancelled one', P(R, { ride: 10, by: at('08:41') }), ['08:24', '08:19', 0, ['08:30']]);
eq('one you can’t walk to in time is no use', P(B, { line: '21', walk: 25, by: at('08:55') }), ['08:27', '08:02', 0, ['08:35']]); eq('all gone', P(B, { line: '21', now: at('08:40') }), [null, null, 0, []]); eq('nothing at all', P([]), [null, null, 0, []]); eq('line names: 21 isn’t 210, and capitals don’t matter', [P([{ ...B[2], line: '210' }], { line: '21' })[0], P([{ ...B[2], line: 'X21a' }], { line: 'x21A' })[0]], [null, '08:27']);

// asking
const U = (s, c) => TP.ask(s, c, 'k&y=1'); const b = U('rbus', { stop: '012300000001' }), r = U('rail', { stop: 'lds', to: 'kgx' }), d = U('bods', { op: 'ABUS', line: '21' });
eq('the local bus service', b, { url: 'https://reading-opendata.r2p.com/api/v1/siri-sm?location=012300000001&api_token=k%26y%3D1', headers: {} }); eq('rail: the key goes in a header, not the address', [r.url.startsWith('https://api1.raildata.org.uk/'), r.url.includes('/GetDepBoardWithDetails/LDS?'), r.url.includes('filterCrs=KGX&filterType=to'), r.url.includes('k%26y'), r.headers], [true, true, true, false, { 'x-apikey': 'k&y=1' }]);
eq('BODS', d.url, 'https://data.bus-data.dft.gov.uk/api/v1/datafeed/?operatorRef=ABUS&lineRef=21&api_key=k%26y%3D1'); eq('a stop that could change the address is refused', ['../x', 'LDS?x=1', '', null, 'RD', 'LEEDS'].map(s => U('rail', { stop: s })), Array(6).fill(null)); eq('bus stop codes', ['012326950002', 'a&b', ''].map(s => !!U('rbus', { stop: s })), [true, false, false]); eq('no key, no asking', TP.ask('rbus', { stop: '012300000001' }, ' '), null);
eq('what went wrong', [401, 403, 429, 500, 503, 404].map(TP.fault), ['key', 'key', 'busy', 'down', 'down', 'stop']); eq('never more than once a minute, and longer after a no', [TP.wait(null, 1), TP.wait('key', 1), TP.wait('busy', 1), TP.wait('down', 1), TP.wait('down', 9)], [60000, 36e5, 6e5, 12e4, 18e5]);
eq('how old', [0, 119, 121, 599, 601].map(s => TP.age(NOW, NOW + s * 1000)), ['live', 'live', 'old', 'old', 'gone']); eq('a clock put back', TP.age(NOW, NOW - 5 * M), 'gone');
console.log(bad ? `${bad} of ${n} failed` : `transit: all ${n} passed`); process.exit(bad ? 1 : 0);
