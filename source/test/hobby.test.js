/* Music, hobbies and YouTube without a page or the internet:  node test/hobby.test.js
   Every answer below is made up, in the shape each service's own pages describe (docs/integrations-wave2.md has the links). */
const HB = require('../src/hobby-core.js'); let bad = 0, n = 0;
const eq = (what, got, want) => { n++; const a = JSON.stringify(got), b = JSON.stringify(want); if (a !== b) { bad++; console.log('✗', what, '\n   got ', a, '\n   want', b); } };
const no = (what, f, code) => { n++; let c = 'nothing thrown'; try { f(); } catch (e) { c = e.hb || String(e); } if (c !== code) { bad++; console.log('✗', what, '\n   got ', c, '\n   want', code); } };
const T = Date.UTC(2026, 11, 24, 18) / 1000, NOW = T * 1000, at = s => new Date(s).getTime() / 1000;

// ---------- names people type ----------
eq('plain names', [HB.user('cc', ' Tal-Fan_1 '), HB.user('cf', 'tourist'), HB.user('lx', 'film_fan'), HB.user('lb', 'Some Body')], ['tal-fan_1', 'tourist', 'film_fan', 'Some Body']);
eq('pasted links', [HB.user('cc', 'https://www.chess.com/member/TalFan'), HB.user('cf', 'https://codeforces.com/profile/tourist'), HB.user('lx', 'https://letterboxd.com/film_fan/films/'), HB.user('lb', 'https://listenbrainz.org/user/Some%20Body/'), HB.user('od', 'https://www.opendota.com/players/86745912')], ['talfan', 'tourist', 'film_fan', 'Some Body', '86745912']);
eq('a long Steam number becomes the short one', HB.user('od', '76561198047011640'), '86745912');
eq('refused', [HB.user('cc', '../x'), HB.user('cf', 'a;b'), HB.user('lx', 'a/b'), HB.user('lb', '..'), HB.user('lb', 'a/../b'), HB.user('od', 'dendi'), HB.user('od', '99999999999999999999'), HB.user('lb', ''), HB.user('cc', 'https://evil.example/member/x'), HB.user('lb', 'https://listenbrainz.org/user/%'), HB.user('nope', 'x')], Array(11).fill(''));

// ---------- addresses: https only, the right host, nothing private in them ----------
const U = { lb: HB.url.lb('Some Body', T - 60), now: HB.url.lbNow('Some Body'), cc: HB.url.cc('talfan', '2026-12'), od: HB.url.od('86745912'), cf: HB.url.cf('tourist'), cfr: HB.url.cfr('tourist'), lx: HB.url.lx('film_fan') };
eq('hosts', Object.values(U).map(u => new URL(u)).map(u => u.protocol + u.host), ['https:api.listenbrainz.org', 'https:api.listenbrainz.org', 'https:api.chess.com', 'https:api.opendota.com', 'https:codeforces.com', 'https:codeforces.com', 'https:letterboxd.com']);
eq('ListenBrainz: one of min_ts and max_ts, never both', [new URL(U.lb).search, new URL(HB.url.lb('a')).search, new URL(U.lb).pathname], ['?count=1000&min_ts=' + (T - 60), '?count=1000', '/1/user/Some%20Body/listens']);
eq('chess month', U.cc, 'https://api.chess.com/pub/player/talfan/games/2026/12');

// ---------- who's asking ----------
eq('name sent by the phone app', [HB.ua(''), HB.ua('me@example.com'), HB.ua('a\r\nX-Evil: 1 (b)'), HB.ua('почта')], ['Dingus/1.0 (personal app)', 'Dingus/1.0 (me@example.com)', 'Dingus/1.0 (a X-Evil: 1 b)', 'Dingus/1.0 (personal app)']);

// ---------- waiting between questions ----------
const H = o => k => { for (const x in o) if (x.toLowerCase() === k.toLowerCase()) return o[x]; return null; };
let g = {}; eq('first question: no wait', HB.gate.wait(g, 'cf', NOW), 0);
HB.gate.done(g, 'cf', NOW, 200, H({})); eq('Codeforces: 2 seconds', HB.gate.wait(g, 'cf', NOW) >= 2000, true); eq('and then free', HB.gate.wait(g, 'cf', NOW + 2200), 0);
HB.gate.done(g, 'lb', NOW, 200, H({})); eq('ListenBrainz: one a second', HB.gate.wait(g, 'lb', NOW), 1000);
HB.gate.done(g, 'lb', NOW, 200, H({ 'X-RateLimit-Remaining': '0', 'X-RateLimit-Reset-In': '7' })); eq('its own header wins', HB.gate.wait(g, 'lb', NOW), 7000);
HB.gate.done(g, 'lb', NOW, 200, H({ 'X-RateLimit-Remaining': '12', 'X-RateLimit-Reset-In': '7' })); eq('some left: carry on', HB.gate.wait(g, 'lb', NOW), 1000);
HB.gate.done(g, 'lb', NOW, 429, H({ 'X-RateLimit-Reset-In': '30' })); eq('429 with a time', HB.gate.wait(g, 'lb', NOW), 30000);
HB.gate.done(g, 'cc', NOW, 200, H({})); eq('Chess.com: one at a time, no gap', HB.gate.wait(g, 'cc', NOW), 0);
HB.gate.done(g, 'cc', NOW, 429, H({})); eq('429 with nothing said: 15 minutes', HB.gate.wait(g, 'cc', NOW), 900000);
HB.gate.done(g, 'cc', NOW, 429, H({ 'Retry-After': '5' })); eq('Retry-After', HB.gate.wait(g, 'cc', NOW), 5000);
HB.gate.done(g, 'cc', NOW, 429, H({ 'Retry-After': 'Thu, 24 Dec 2026 18:02:00 GMT' })); eq('Retry-After as a date', HB.gate.wait(g, 'cc', NOW), 120000);
HB.gate.done(g, 'cc', NOW, 429, H({ 'Retry-After': '99999999' })); eq('never longer than a day', HB.gate.wait(g, 'cc', NOW), 864e5);
HB.gate.done(g, 'od', NOW + 20000, 200, H({ 'X-Rate-Limit-Remaining-Minute': '0', 'X-Rate-Limit-Remaining-Day': '900' })); eq('OpenDota: minute used up, wait for the next', HB.gate.wait(g, 'od', NOW + 20000), 40000);
HB.gate.done(g, 'od', NOW, 200, H({ 'X-Rate-Limit-Remaining-Minute': '50', 'X-Rate-Limit-Remaining-Day': '0' })); eq('day used up: midnight UTC', HB.gate.wait(g, 'od', NOW), 6 * 36e5);
HB.gate.done(g, 'od', NOW, 200, H({ 'X-Rate-Limit-Remaining-Minute': '50', 'X-Rate-Limit-Remaining-Day': '2900' })); eq('plenty: a second', HB.gate.wait(g, 'od', NOW), 1000);
eq('clock put back: not stuck', HB.gate.wait({ lb: NOW + 9 * 864e5 }, 'lb', NOW), 0);

// ---------- ListenBrainz ----------
const lbL = (t, a, s, info) => ({ listened_at: t, track_metadata: { artist_name: a, track_name: s, additional_info: info } });
const LB = { payload: { count: 4, latest_listen_ts: T, listens: [lbL(T, 'Björk', 'Jóga', { duration_ms: 305000 }), lbL(T - 400, 'Burial', 'Archangel', { duration: 238 }), lbL(T - 900, '<img src=x>', 'x'), lbL(T - 900, '<img src=x>', 'x'), { listened_at: 'soon' }, null, lbL(T, '', 'no artist')] } };
eq('listens', HB.lb(LB, NOW), [{ t: T - 900, d: 0, a: '<img src=x>', n: 'x' }, { t: T - 400, d: 238, a: 'Burial', n: 'Archangel' }, { t: T, d: 305, a: 'Björk', n: 'Jóga' }]);
eq('playing now', [HB.lbNow({ payload: { listens: [{ playing_now: true, track_metadata: { artist_name: 'Burial', track_name: 'Untrue' } }] } }), HB.lbNow({ payload: { listens: [] } }), HB.lbNow(null)], [{ a: 'Burial', n: 'Untrue' }, null, null]);
no('not an answer', () => HB.lb({ error: 'x' }, NOW), 'odd');

// ---------- Spotify's own file ----------
const sp = (ts, ms, o = {}) => ({ ts, username: 'secret-name', platform: 'android', ms_played: ms, conn_country: 'GB', ip_addr_decrypted: '203.0.113.9', master_metadata_track_name: 'Roygbiv', master_metadata_album_artist_name: 'Boards of Canada', master_metadata_album_album_name: 'Music Has', spotify_track_uri: 'spotify:track:1', episode_name: null, episode_show_name: null, spotify_episode_uri: null, reason_end: 'trackdone', skipped: false, ...o });
const pod = { master_metadata_track_name: null, master_metadata_album_artist_name: null, spotify_track_uri: null, episode_name: 'Ep 1', episode_show_name: 'A Show', spotify_episode_uri: 'spotify:episode:1' };
const SP = HB.sp([[sp('2026-12-24T01:10:00Z', 150000), sp('2026-12-24T01:10:00Z', 150000), sp('2026-12-24T01:11:00Z', 29999), sp('2026-12-24T01:12:00Z', 30000, { master_metadata_track_name: 'Olson' }), sp('2026-12-23T20:00:00Z', 1800000, pod)], [sp('2026-12-24T01:10:00Z', 150000), sp('rubbish', 99999), sp('2026-12-24T03:00:00Z', 60000, { master_metadata_track_name: null })]], NOW);
eq('started = ended minus played', SP.plays[0], { t: at('2026-12-24T01:07:30Z'), d: 150, a: 'Boards of Canada', n: 'Roygbiv' });
eq('counts', [SP.plays.length, SP.pods.length, SP.short, SP.twice, SP.bad], [2, 1, 1, 2, 2]); eq('podcasts apart', SP.pods[0], { t: at('2026-12-23T19:30:00Z'), d: 1800, a: 'A Show', n: 'Ep 1' });
eq('only what\'s needed is kept', /secret-name|203\.0\.113|android|GB/.test(JSON.stringify(SP)), false);
eq('exactly 30 seconds counts, 29.999 doesn\'t', SP.plays.map(x => x.n), ['Roygbiv', 'Olson']);
no('the short version of the download', () => HB.sp([[{ endTime: '2026-12-01 10:12', artistName: 'a', trackName: 'b', msPlayed: 40000 }]], NOW), 'short');
no('some other file', () => HB.sp([[{ a: 1 }]], NOW), 'kind'); no('not a list', () => HB.sp([{}], NOW), 'kind'); no('empty', () => HB.sp([[]], NOW), 'kind');
eq('names that are also JavaScript words', HB.top([{ t: 1, d: 60, a: '__proto__', n: 'x' }, { t: 2, d: 120, a: 'constructor', n: 'x' }], 5), [['constructor', 120, 1], ['__proto__', 60, 1]]);

// ---------- YouTube's own file: only the times ----------
const yt = (time, o = {}) => ({ header: 'YouTube', title: 'Watched Something private', titleUrl: 'https://www.youtube.com/watch?v=abc', subtitles: [{ name: 'Ch', url: 'https://x' }], time, products: ['YouTube'], ...o });
const YT = HB.yt([yt('2026-12-24T00:10:00.123Z'), yt('2026-12-24T00:10:00.900Z'), yt('2026-12-24T00:20:00Z', { details: [{ name: 'From Google Ads' }] }), yt('2026-12-24T00:30:00Z', { header: 'YouTube Music' }), yt('2026-12-24T00:40:00Z', { titleUrl: 'https://www.youtube.com/post/xyz' }), yt('2026-12-23T23:59:00Z', { titleUrl: undefined }), yt('never')], NOW);
eq('times', YT.at, [at('2026-12-23T23:59:00Z'), at('2026-12-24T00:10:00Z')]); eq('left out', [YT.ads, YT.music, YT.twice, YT.bad], [1, 1, 1, 2]); eq('no titles, channels or links', /private|youtube|Ch/.test(JSON.stringify(YT)), false);
no('Takeout as a web page', () => HB.yt('<html>', NOW), 'html'); no('another list', () => HB.yt([{ time: 1 }], NOW), 'kind'); no('search history', () => HB.yt([{ header: 'YouTube', title: 'Searched for x', titleUrl: 'https://www.youtube.com/results?search_query=x', time: '2026-12-24T00:10:00Z' }], NOW), 'kind');
eq('rabbit holes', HB.runs([0, 600, 1200, 1800, 2400, 9000, 9600].map(x => T + x)), [{ s: T, e: T + 2400, n: 5 }, { s: T + 9000, e: T + 9600, n: 2 }]); eq('a gap of more than 30 minutes ends it', HB.runs([T, T + 1800, T + 3601]).map(r => r.n), [2, 1]);

// ---------- chess ----------
const cg = (end, w, b, o = {}) => ({ end_time: end, time_class: 'blitz', rules: 'chess', white: { username: 'TalFan', rating: 1204, result: w }, black: { username: 'Other', rating: 1190, result: b }, ...o });
eq('games', HB.cc({ games: [cg(T, 'win', 'resigned'), cg(T - 600, 'checkmated', 'win'), cg(T - 900, 'stalemate', 'stalemate'), cg(T - 1000, 'win', 'timeout', { time_class: 'daily' }), cg(T - 1100, 'win', 'timeout', { white: { username: 'Nobody' }, black: { username: 'X' } }), null, { end_time: 'x' }] }, 'talfan', NOW), [[T - 1000, 1, 1204, 1], [T - 900, 2, 1204, 0], [T - 600, 0, 1204, 0], [T, 1, 1204, 0]]);
no('not chess', () => HB.cc({ code: 0, message: 'gone' }, 'talfan', NOW), 'odd');
// ---------- Dota ----------
eq('matches', HB.od([{ start_time: T - 3000, duration: 2400, radiant_win: true, player_slot: 2 }, { start_time: T - 9000, duration: 1800, radiant_win: true, player_slot: 130 }, { start_time: T - 9999, duration: 1, radiant_win: null, player_slot: 1 }, { start_time: null }], NOW), [[T - 9999, 1, 2], [T - 9000, 1800, 0], [T - 3000, 2400, 1]]);
no('not matches', () => HB.od({ error: 'rate limit' }, NOW), 'odd');
// ---------- Codeforces ----------
const cs = (t, v, i, r) => ({ creationTimeSeconds: t, verdict: v, problem: { contestId: 1900, index: i, name: 'n', rating: r } });
eq('submissions', HB.cf({ status: 'OK', result: [cs(T, 'OK', 'B', 1300), cs(T - 60, 'WRONG_ANSWER', 'B', 1300), cs(T - 500, 'OK', 'A'), {}] }, NOW), [[T - 500, 1, '1900A'], [T - 60, 0, '1900B'], [T, 1, '1900B']]);
eq('rating', [HB.cfr({ status: 'OK', result: [{ newRating: 1400, oldRating: 1350, ratingUpdateTimeSeconds: T - 9 }, { newRating: 1450, oldRating: 1400, ratingUpdateTimeSeconds: T }] }), HB.cfr({ status: 'OK', result: [] })], [{ r: 1450, was: 1400, t: T }, null]);
no('too many questions', () => HB.cf({ status: 'FAILED', comment: 'Call limit exceeded' }, NOW), 'slow'); no('no such name', () => HB.cf({ status: 'FAILED', comment: 'handle: User with handle x not found' }, NOW), 'who');
// ---------- Letterboxd ----------
const li = (id, x) => `<item><title>x</title><guid isPermaLink="false">letterboxd-${id}</guid>${x}<description><![CDATA[<p><img src="x" onerror="1"/></p>]]></description></item>`, f = (d, t, y, r, w = 'No') => `<letterboxd:watchedDate>${d}</letterboxd:watchedDate><letterboxd:rewatch>${w}</letterboxd:rewatch><letterboxd:filmTitle>${t}</letterboxd:filmTitle><letterboxd:filmYear>${y}</letterboxd:filmYear>${r ? `<letterboxd:memberRating>${r}</letterboxd:memberRating>` : ''}`;
const RSS = x => `<?xml version='1.0' encoding='utf-8'?><rss version="2.0" xmlns:letterboxd="https://letterboxd.com"><channel><title>x</title>${x}</channel></rss>`;
eq('films', HB.lx(RSS(li('watch-2', f('2026-12-23', 'Tom &amp; Jerry &lt;b&gt; &#39;92', 1992, '4.5')) + li('review-1', f('2026-12-20', 'Paddington 2', 2017, '', 'Yes')) + li('review-9', f('2026-12-23', 'Tom &amp; Jerry &lt;b&gt; &#39;92', 1992, '4.5')) + li('list-3', '') + li('watch-4', f('soon', 'x', 1)))), [['2026-12-20', 'Paddington 2', 2017, 0, 1], ['2026-12-23', "Tom & Jerry <b> '92", 1992, 9, 0]]);
eq('no films yet', HB.lx(RSS('')), []); no('a web page instead', () => HB.lx('<!DOCTYPE html><html>'), 'odd');

// ---------- keeping it: one text for each service and month ----------
const P1 = SP.plays, M1 = HB.byMonth('sp', P1.concat({ t: at('2025-01-01T00:00:00Z'), d: 40, a: 'Q', n: 'z' }));
eq('months', Object.keys(M1).sort(), ['2025-01', '2026-12']); eq('there and back', HB.unpack('sp', HB.pack('sp', P1)), P1);
eq('nothing twice', HB.unpack('sp', HB.join('sp', HB.pack('sp', P1), P1.concat(P1[0]))), P1); eq('adding older ones keeps the order', HB.unpack('yt', HB.join('yt', HB.pack('yt', [5e8 + 9e8, 15e8]), [12e8])), [12e8, 14e8, 15e8]);
eq('a game that changed is replaced', HB.unpack('cc', HB.join('cc', HB.pack('cc', [[T, 2, 1200, 0]]), [[T, 1, 1208, 0]])), [[T, 1, 1208, 0]]);
eq('a film rated later', HB.unpack('lx', HB.join('lx', HB.pack('lx', [['2026-12-20', 'P', 2017, 0, 0]]), [['2026-12-20', 'P', 2017, 8, 0]])), [['2026-12-20', 'P', 2017, 8, 0]]);
eq('damaged text', ['', 'x', '{}', '[[1]]', null, 5, '{"a":["x"],"n":["y"],"p":[[1.6e9,3,9,0],["x"]]}'].map(s => HB.unpack('sp', s).length), [0, 0, 0, 0, 0, 0, 0]);
const big = HB.pack('sp', Array.from({ length: 9000 }, (_, i) => ({ t: T + i * 40, d: 31, a: 'A'.repeat(90) + i, n: 'N'.repeat(90) + i }))); eq('never too big for the database', big.length < 700000, true); eq('times survive when names don\'t fit', HB.unpack('sp', big).length, 9000);
eq('long and odd names are cut', HB.lb({ payload: { listens: [lbL(T, 'x'.repeat(500), 'a\u202Eb\nc')] } }, NOW).map(x => [x.a.length, x.n]), [[120, 'a b c']]);

// ---------- both music sources for one day ----------
const day = t => new Date(t * 1000).toISOString().slice(0, 10), pl = (t, a) => ({ t, d: 200, a, n: 'n' });
eq('the same day from both isn\'t counted twice', HB.blend([pl(T, 'x'), pl(T + 300, 'y')], [pl(T + 2, 'x'), pl(T - 864e2, 'w')], day).map(x => x.a), ['w', 'x', 'y']);

// ---------- late evenings and the morning after ----------
const D = i => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10), cut = d => { const s = Date.parse(d + 'T00:00:00Z') / 1000 - 1800; return [s, s + 5 * 3600]; }; // late = from 23:30 for 5 hours
const score = {}; for (let i = 0; i < 20; i++) score[D(i)] = i < 6 ? 50 : 80;
const spans = Array.from({ length: 6 }, (_, i) => { const s = cut(D(i))[0]; return [s + 600, s + 1800]; });
eq('compared', HB.late({ score, spans, cut, from: D(0), to: D(19), least: 5 }), { a: 6, b: 14, with: 50, without: 80, ok: true });
eq('days before it was connected aren\'t "no games"', HB.late({ score, spans, cut, from: D(3), to: D(10), least: 5 }), { a: 3, b: 5, with: 50, without: 80, ok: false });
eq('minutes needed', HB.late({ score, spans, cut, from: D(0), to: D(19), least: 5, min: 30 }).a, 0); eq('nothing to compare', HB.late({ score: {}, spans, cut, from: D(0), to: D(19), least: 5 }), { a: 0, b: 0, with: null, without: null, ok: false });
eq('an evening before lights out doesn\'t count', HB.late({ score, spans: [[cut(D(8))[0] - 7200, cut(D(8))[0] - 60]], cut, from: D(0), to: D(19), least: 5 }).a, 0);
eq('films go by day', HB.lateDays({ score, days: new Set([D(-1), D(0)]), before: d => D(Math.round((Date.parse(d) - Date.UTC(2026, 11, 1)) / 864e5) - 1), from: D(0), to: D(19), least: 5 }).a, 2);

// ---------- ActivityWatch ----------
const B = { 'aw-watcher-window_LAP': { type: 'currentwindow', hostname: 'LAP', created: '2026-11-01T10:00:00Z' }, 'aw-watcher-afk_LAP': { type: 'afkstatus', hostname: 'LAP' }, 'aw-watcher-window_OLD': { type: 'currentwindow', hostname: 'OLD' }, 'aw-watcher-web-chrome': { type: 'web.tab.current' } };
eq('this laptop\'s own records', HB.awPick(B, 'LAP'), { win: 'aw-watcher-window_LAP', afk: 'aw-watcher-afk_LAP', since: '2026-11-01' }); eq('nothing there', [HB.awPick({}, 'LAP'), HB.awPick(null, 'x'), HB.awPick({ 'aw-watcher-window_a"b': { type: 'currentwindow' }, 'aw-watcher-afk_a"b': { type: 'afkstatus' } }, 'a"b')], [null, null, null]);
const Q = HB.awAsk(HB.awPick(B, 'LAP'), [[NOW - 36e5, NOW]], false); eq('times with a zone', Q.timeperiods, ['2026-12-24T17:00:00.000Z/2026-12-24T18:00:00.000Z']); eq('titles aren\'t asked for', [Q.query.join(' ').includes('"title"'), HB.awAsk(HB.awPick(B, 'LAP'), [[1, 2]], true).query.join(' ').includes('"title"')], [false, true]); eq('it only reads', /insert|delete|create|heartbeat/i.test(Q.query.join(' ')), false);
eq('apps', HB.awApps([[{ duration: 1200.4, data: { app: 'Code.exe', title: 'secret.txt' } }, { duration: 300, data: { app: 'chrome.exe' } }, { duration: 60, data: { app: 'LockApp.exe' } }, { duration: 'x', data: {} }], []], false), [{ sec: 1500, apps: [['Code', 1200, ''], ['chrome', 300, '']] }, { sec: 0, apps: [] }]);
eq('with titles, if switched on', HB.awApps([[{ duration: 60, data: { app: 'Code.exe', title: 'notes' } }]], true)[0].apps, [['Code', 60, 'notes']]); eq('not an answer', HB.awApps({ message: 'x' }, false), null);

// ---------- Spotify's web service ----------
const ri = (id, t) => ({ played_at: t, track: { name: 'Song ' + id, artists: [{ name: 'A' }, { name: 'B' }], external_urls: { spotify: 'https://open.spotify.com/track/' + id } } });
eq('recent songs', HB.spRecent({ items: [ri('1', '2026-12-24T17:00:00.000Z'), ri('2', '2026-12-24T16:00:00Z'), { played_at: 'x' }, { ...ri('3', '2026-12-24T15:00:00Z'), track: { name: 'n', artists: [], external_urls: { spotify: 'javascript:alert(1)' } } }] }, NOW), [{ t: at('2026-12-24T17:00:00Z'), a: 'A, B', n: 'Song 1', u: 'https://open.spotify.com/track/1', i: '' }, { t: at('2026-12-24T16:00:00Z'), a: 'A, B', n: 'Song 2', u: 'https://open.spotify.com/track/2', i: '' }, { t: at('2026-12-24T15:00:00Z'), a: '', n: 'n', u: '', i: '' }]);
const au = new URL(HB.spAsk('abc', 'https://x.example/vasek/', 'chal', 'st')); eq('sign-in address', [au.origin + au.pathname, au.searchParams.get('scope'), au.searchParams.get('code_challenge_method'), au.searchParams.get('response_type'), au.searchParams.get('state')], ['https://accounts.spotify.com/authorize', 'user-read-recently-played user-top-read', 'S256', 'code', 'st']);
eq('client id', [HB.spId(' ' + 'a1'.repeat(16) + ' '), HB.spId('nope'), HB.spId('A1'.repeat(16))], ['a1'.repeat(16), '', 'a1'.repeat(16)]);
eq('180 days', new Date(HB.spEnds(Date.UTC(2026, 11, 24))).toISOString().slice(0, 10), '2027-06-22');
// a backup file somebody else made: only the right kinds of value get through, whatever the text says
const X = '<img src=x onerror=alert(1)>'; for (const [k, L] of Object.entries({ cc: [[T, X, 1200, 0], [T, 1, X, 0], [T, 1, 1200, X]], od: [[T, X, 1], [T, 60, X]], cf: [[T, X, 'a'], [T, 1, { a: 1 }]], lx: [['2026-12-20', 'P', X, 0, 0], ['2026-12-20', 'P', 2017, X, 0], ['2026-12-20', 'P', 2017, 1e9, 0], ['2026-12-20', 'P', 2017, 8, X]], yt: [X, [T]] })) eq('made-up values: ' + k, HB.unpack(k, JSON.stringify(L)), []);
eq('made-up total', [null, X, {}, { n: X, sec: 1, from: '2020-01-01', to: '2020-01-02', y: [], top: [] }, { n: 1, sec: 1, from: X, to: '2020-01-02', y: [], top: [] }].map(x => HB.life(JSON.stringify(x))), [null, null, null, null, null]);
eq('its lists too', HB.life(JSON.stringify({ n: 2, sec: 9, from: '2020-01-01', to: '2020-01-02', y: [['2020', 9], [X, 1], ['2021', X], 5], top: [['A', 1, 1], [5, 1, 1], X] })), { n: 2, sec: 9, from: '2020-01-01', to: '2020-01-02', y: [['2020', 9]], top: [['A', 1, 1]] });
eq('damaged total', HB.life('{'), null);
eq('what was last heard', HB.meta({ at: X, from: X, to: '2026-12-20', u: 5, r: { r: X, was: 3, t: T } }), { at: 0, from: '', to: '2026-12-20', u: '', r: null }); eq('a good one', HB.meta({ at: 5, from: '2026-01-01', u: 'x', r: { r: 1400, was: 1300, t: T } }), { at: 5, from: '2026-01-01', to: '', u: 'x', r: { r: 1400, was: 1300, t: T } });
// ---------- the Music card (music.js) ----------
const img = (w, host = 'i.scdn.co') => ({ url: `https://${host}/image/ab${w}`, width: w, height: w }), tt = (n, o = {}) => ({ name: n, artists: [{ name: 'A' }], album: { name: 'Al', images: [img(640), img(300), img(64)] }, external_urls: { spotify: 'https://open.spotify.com/track/' + n }, ...o });
eq('top songs, in their order, with a middle-sized cover', HB.spTop({ items: [tt('x'), tt('y')] }), [{ a: 'A', n: 'x', u: 'https://open.spotify.com/track/x', i: 'https://i.scdn.co/image/ab300' }, { a: 'A', n: 'y', u: 'https://open.spotify.com/track/y', i: 'https://i.scdn.co/image/ab300' }]);
eq('no link, no cover, no artist: still a song', HB.spTop({ items: [{ name: 'z' }, tt('q', { external_urls: {}, album: null, artists: null }), { name: '' }, null, 7] }), [{ a: '', n: 'z', u: '', i: '' }, { a: '', n: 'q', u: '', i: '' }]);
eq('links and covers only from Spotify', HB.spTop({ items: [tt('x', { external_urls: { spotify: 'https://open.spotify.com.evil.example/track/1' }, album: { images: [{ url: 'https://evil.example/x.png', width: 300 }] } }), tt('y', { external_urls: { spotify: 'https://open.spotify.com/track/1" onclick="x' }, album: { images: [{ url: 'javascript:alert(1)', width: 300 }, { url: 'https://i.scdn.co/image/1"onerror="x', width: 300 }] } })] }).map(x => x.u + x.i), ['', '']);
eq('never more than 50', HB.spTop({ items: Array.from({ length: 80 }, (_, i) => tt('s' + i)) }).length, 50);
eq('an answer that isn’t a list', (() => { try { HB.spTop({ error: 1 }); } catch (e) { return e.hb; } })(), 'odd');
const no403 = (s, m, r) => HB.spWhy(s, { error: { status: s, message: m, ...(r ? { reason: r } : {}) } });
eq('what a refusal means', [no403(403, 'Active premium subscription required for the owner of the app.'), no403(403, 'Forbidden'), HB.spWhy(403, null), no403(403, 'Insufficient client scope'), no403(403, 'User not registered in the Developer Dashboard'), no403(429, 'Too many requests'), no403(429, 'Too many requests', 'QUOTA_EXCEEDED'), HB.spWhy(429, 'x'), no403(500, 'x'), no403(401, 'x'), no403(400, 'x')], ['prem', 'prem', 'prem', 'scope', 'who', 'slow', 'quota', 'slow', 'down', 'odd', 'odd']);
const back = u => { const x = new URL(u); return HB.spBack(x); };
eq('where Spotify may send you back to', [back('https://swaggage.github.io/vasek/'), back('https://swaggage.github.io/vasek/index.html?x=1#y'), back('http://127.0.0.1:8000/vasek/'), back('http://[::1]:8000/'), back('http://localhost:8000/vasek/'), back('http://example.com/vasek/'), back('http://127.0.0.1/vasek/')].map(x => [x.ok, x.uri]), [[true, 'https://swaggage.github.io/vasek/'], [true, 'https://swaggage.github.io/vasek/'], [true, 'http://127.0.0.1:8000/vasek/'], [true, 'http://[::1]:8000/'], [false, 'http://127.0.0.1:8000/vasek/'], [false, ''], [false, '']]);
eq('a gentle warning in the last two weeks', [100, 165.9, 166.1, 179.5, 181].map(d => HB.spSoon(NOW - d * 864e5, NOW)), [false, false, true, true, true]); eq('no date, no warning', HB.spSoon(undefined, NOW), false);
const snap = { v: 1, who: 'u1', d: { recent: { at: NOW - 5, L: [{ t: at('2026-12-24T15:00:00Z'), a: 'A', n: 'S', u: 'https://open.spotify.com/track/1', i: 'https://i.scdn.co/image/1' }] }, medium_term: { at: NOW - 5, L: [{ a: 'A', n: 'T', u: '', i: '' }] } } };
eq('the saved copy comes back as it was', HB.spSnap(JSON.stringify(snap), 'u1', NOW), snap.d); eq('but only for whoever saved it', [HB.spSnap(JSON.stringify(snap), 'u2', NOW), HB.spSnap(JSON.stringify(snap), null, NOW), HB.spSnap('{', 'u1', NOW), HB.spSnap(null, 'u1', NOW), HB.spSnap('[]', 'u1', NOW)], [{}, {}, {}, {}, {}]);
eq('a damaged copy can’t bring anything in', HB.spSnap(JSON.stringify({ v: 1, who: 'u1', d: { recent: { at: '<b>', L: [] }, short_term: { at: NOW, L: [{ n: 5 }, { n: 'ok', a: {}, u: 'javascript:1', i: 'http://x/' }] }, evil: { at: NOW, L: [{ n: 'x' }] }, long_term: { at: NOW + 9e9, L: [{ n: 'x' }] } } }), 'u1', NOW), { short_term: { at: NOW, L: [{ a: '', n: 'ok', u: '', i: '' }] } });
eq('most played, from your own history', HB.songs([{ t: 1, a: 'A', n: 'x' }, { t: 2, a: 'B', n: 'x' }, { t: 3, a: 'A', n: 'x' }, { t: 4, a: 'C', n: 'z' }], 2), [{ a: 'A', n: 'x', k: 2 }, { a: 'B', n: 'x', k: 1 }]);
eq('nothing Spotify has retired', /audio-features|audio-analysis|recommendations|popularity|preview_url|linked_from|genres|user-read-email|user-read-private/.test(require('fs').readFileSync(__dirname + '/../src/hobby-core.js', 'utf8') + require('fs').readFileSync(__dirname + '/../src/spotify.js', 'utf8')), false);

console.log(bad ? `${bad} of ${n} FAILED` : `ALL OK (${n})`); process.exit(bad ? 1 : 0);
