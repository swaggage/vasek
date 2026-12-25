/* =====================================================================================================
   MUSIC, HOBBIES AND THE LAPTOP: the rules, with no page and no internet in here (node test/hobby.test.js)
   What each service allows, where that's written and what is kept: docs/integrations-wave2.md.
   Everything that comes in is treated as untrusted: it's checked field by field, cut short, and only what's needed is kept.
   Sources: lb ListenBrainz, sp Spotify's own history file, yt YouTube's own history file, cc Chess.com, od OpenDota,
   cf Codeforces, lx Letterboxd. Times are whole seconds. What an entry looks like:
     lb, sp  { t: started, d: seconds played (0: not known), a: artist, n: song }      yt  t
     cc      [ended, 1 won / 0 lost / 2 drawn, rating, 1 if days per move]             od  [started, seconds, 1 won / 0 lost / 2 not known]
     cf      [sent, 1 solved / 0 not, problem]                                         lx  ['YYYY-MM-DD', film, year, half stars, 1 if seen before]
   ===================================================================================================== */
const HB = (() => {
  const oops = code => Object.assign(new Error(code), { hb: code });
  const obj = x => !!x && typeof x === 'object' && !Array.isArray(x), list = x => Array.isArray(x) ? x : [];
  const text = (s, n = 120) => typeof s !== 'string' ? '' : s.slice(0, 2000).replace(/[\p{Cc}\u061C\u200E\u200F\u2028-\u202E\u2066-\u2069]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, n).replace(/[\uD800-\uDBFF]$/, '');
  const okT = (t, now = 4e12) => Number.isInteger(t) && t > 1.1e9 && t * 1000 < now + 864e5; // from 2004 to tomorrow
  const secs = s => { const t = typeof s === 'string' && /^\d{4}-\d\d-\d\dT/.test(s) ? Date.parse(s) : NaN; return isNaN(t) ? 0 : Math.floor(t / 1000); };
  const len = d => { d = Math.round(+d); return d > 0 && d < 86400 ? d : 0; };
  const okD = d => typeof d === 'string' && /^(19|20)\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d);

  /* ---------- names, addresses, who's asking ---------- */
  const LINK = { lb: /^https:\/\/(?:www\.)?listenbrainz\.org\/user\/([^/?#]+)/i, cc: /^https:\/\/(?:www\.)?chess\.com\/member\/([^/?#]+)/i, od: /^https:\/\/(?:www\.)?opendota\.com\/players\/(\d+)/i, cf: /^https:\/\/(?:www\.)?codeforces\.com\/profile\/([^/?#]+)/i, lx: /^https:\/\/(?:www\.)?letterboxd\.com\/([^/?#]+)/i };
  function user(k, v) { // a name or a pasted profile link; '' when it can't be one
    v = String(v || '').trim(); if (!LINK[k]) return '';
    if (/^https?:/i.test(v)) { const m = v.match(LINK[k]); if (!m) return ''; try { v = decodeURIComponent(m[1]); } catch (_) { return ''; } }
    if (k === 'od') { if (!/^\d{1,17}$/.test(v)) return ''; let n = BigInt(v); if (n > 76561197960265728n) n -= 76561197960265728n; return n > 0n && n < 4294967296n ? String(n) : ''; }
    if (k === 'lb') return v.length <= 64 && !/[/\\?#%\p{Cc}]/u.test(v) && !/^\.*$/.test(v) ? v : '';
    return { cc: /^[\w-]{3,25}$/, cf: /^[A-Za-z0-9_.-]{3,24}$/, lx: /^\w{2,15}$/ }[k].test(v) && !/^\.+$/.test(v) ? (k === 'cf' ? v : v.toLowerCase()) : '';
  }
  const E = encodeURIComponent, LBZ = 'https://api.listenbrainz.org/1/user/';
  const url = {
    lb: (u, min) => LBZ + E(u) + '/listens?count=1000' + (min ? '&min_ts=' + min : ''), lbNow: u => LBZ + E(u) + '/playing-now',
    cc: (u, ym) => `https://api.chess.com/pub/player/${E(u)}/games/${ym.replace('-', '/')}`, od: u => `https://api.opendota.com/api/players/${E(u)}/matches?date=92&significant=0`,
    cf: u => `https://codeforces.com/api/user.status?handle=${E(u)}&from=1&count=500`, cfr: u => 'https://codeforces.com/api/user.rating?handle=' + E(u), lx: u => `https://letterboxd.com/${E(u)}/rss/`,
  };
  const ua = c => { c = String(c || '').replace(/[^\x20-\x7e]+/g, ' ').replace(/[()]/g, '').replace(/\s+/g, ' ').trim().slice(0, 100); return `Dingus/1.0 (${c || 'personal app'})`; };

  /* ---------- waiting between questions: g = { service: the time it may be asked again } ---------- */
  const GAP = { lb: 1000, od: 1000, cf: 2100, cc: 0, lx: 1000 }, DAY = 864e5;
  const gate = {
    wait: (g, k, now) => { const w = (+g[k] || 0) - now; return w > 0 && w <= DAY ? w : 0; }, // more than a day off means the clock was changed
    done(g, k, now, status, head) {
      const num = h => { const v = head(h); return v == null || v === '' || isNaN(+v) ? null : +v; }; let w = GAP[k] || 0;
      const after = () => { const s = num('Retry-After'), d = Date.parse(head('Retry-After') || ''); return s != null ? s * 1000 : isNaN(d) ? null : d - now; };
      const reset = num('X-RateLimit-Reset-In'), min = num('X-Rate-Limit-Remaining-Minute'), day = num('X-Rate-Limit-Remaining-Day');
      if (k === 'lb' && num('X-RateLimit-Remaining') === 0 && reset != null) w = Math.max(w, reset * 1000);
      if (min != null && min <= 0) w = Math.max(w, 60000 - now % 60000);
      if (day != null && day <= 0) w = Math.max(w, DAY - now % DAY);
      if (status === 429 || status === 503) w = Math.max(w, after() ?? (reset != null ? reset * 1000 : w > GAP[k] ? w : 900000));
      g[k] = now + Math.min(DAY, w);
    },
  };

  /* ---------- reading the answers ---------- */
  const uniq = (L, key) => { const m = new Map(); for (const x of L) if (!m.has(key(x))) m.set(key(x), x); return [...m.values()]; };
  const key = k => k === 'lx' ? x => x[0] + '|' + x[1] : k === 'yt' ? x => x : k === 'lb' || k === 'sp' ? x => x.t : x => x[0];
  const order = k => k === 'lx' ? (a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0 : (a, b) => key(k)(a) - key(k)(b);
  const tidy = (k, L) => uniq(L, key(k)).sort(order(k));
  function lb(j, now) {
    if (!obj(j) || !obj(j.payload) || !Array.isArray(j.payload.listens)) throw oops('odd');
    return tidy('lb', j.payload.listens.map(x => {
      const m = obj(x) && obj(x.track_metadata) ? x.track_metadata : {}, i = obj(m.additional_info) ? m.additional_info : {}, a = text(m.artist_name), n = text(m.track_name);
      return okT(obj(x) && x.listened_at, now) && a && n ? { t: x.listened_at, d: len(i.duration_ms != null ? i.duration_ms / 1000 : i.duration), a, n } : null;
    }).filter(Boolean));
  }
  function lbNow(j) { const x = list(obj(j) && obj(j.payload) && j.payload.listens)[0], m = obj(x) && obj(x.track_metadata) ? x.track_metadata : {}, a = text(m.artist_name), n = text(m.track_name); return a && n ? { a, n } : null; }
  const SHORT = 30000; // less than half a minute is a skip, the same line Spotify draws for a stream
  function sp(files, now) { // files: each one a parsed list
    const out = { plays: [], pods: [], short: 0, twice: 0, bad: 0 }, seen = new Set(); let any = false;
    for (const F of files) {
      if (!Array.isArray(F)) throw oops('kind');
      if (F.length && obj(F[0]) && 'msPlayed' in F[0] && 'endTime' in F[0]) throw oops('short');
      for (const x of F) {
        if (!obj(x) || !('ts' in x) || !('ms_played' in x)) { out.bad++; continue; } any = true;
        const end = secs(x.ts), ms = +x.ms_played, talk = !!(x.episode_name || x.spotify_episode_uri || x.audiobook_title || x.audiobook_uri);
        const n = text(talk ? x.episode_name || x.audiobook_chapter_title || x.audiobook_title : x.master_metadata_track_name), a = text(talk ? x.episode_show_name || x.audiobook_title : x.master_metadata_album_artist_name);
        if (!okT(end, now) || !(ms >= 0) || !n) { out.bad++; continue; }
        const id = end + '|' + n; if (seen.has(id)) { out.twice++; continue; } seen.add(id);
        if (ms < SHORT) { out.short++; continue; }
        const d = len(ms / 1000); (talk ? out.pods : out.plays).push({ t: end - d, d, a, n }); // ts is when it ended, in UTC
      }
    }
    if (!any) throw oops('kind');
    out.plays = tidy('sp', out.plays); out.pods = tidy('sp', out.pods); return out;
  }
  function yt(L, now) { // only when each video was opened. Titles, channels and links are dropped here. There's no watch time in the file
    if (typeof L === 'string') throw oops(/^\s*</.test(L) ? 'html' : 'kind'); if (!Array.isArray(L)) throw oops('kind');
    const out = { at: [], ads: 0, music: 0, twice: 0, bad: 0 }, seen = new Set(); let any = false;
    for (const x of L) {
      const u = obj(x) && typeof x.titleUrl === 'string' ? x.titleUrl : '', t = obj(x) ? secs(x.time) : 0;
      if (!obj(x) || typeof x.header !== 'string' || !/^YouTube/.test(x.header) || !okT(t, now) || (u && !/\/watch\?|\/shorts\/|youtu\.be\//.test(u))) { out.bad++; continue; } any = true;
      if (list(x.details).some(d => obj(d) && /Google Ads/i.test(d.name))) { out.ads++; continue; }
      if (x.header === 'YouTube Music' || /^https:\/\/music\./.test(u)) { out.music++; continue; }
      if (seen.has(t)) { out.twice++; continue; } seen.add(t); out.at.push(t);
    }
    if (!any) throw oops('kind');
    out.at.sort((a, b) => a - b); return out;
  }
  const runs = (L, gap = 1800) => { const out = []; for (const t of L) { const r = out[out.length - 1]; if (r && t - r.e <= gap) { r.e = t; r.n++; } else out.push({ s: t, e: t, n: 1 }); } return out; }; // videos opened within half an hour of each other
  const DRAW = /^(agreed|repetition|stalemate|insufficient|50move|timevsinsufficient)$/;
  function cc(j, me, now) {
    if (!obj(j) || !Array.isArray(j.games)) throw oops('odd');
    return tidy('cc', j.games.map(g => {
      if (!obj(g) || !okT(g.end_time, now)) return null; const s = [g.white, g.black].find(p => obj(p) && String(p.username).toLowerCase() === me); if (!s) return null;
      return [g.end_time, s.result === 'win' ? 1 : DRAW.test(s.result) ? 2 : 0, rate(s.rating), g.time_class === 'daily' ? 1 : 0];
    }).filter(Boolean));
  }
  const rate = r => Number.isInteger(r) && r > -1e4 && r < 1e5 ? r : 0;
  function od(j, now) { if (!Array.isArray(j)) throw oops('odd'); return tidy('od', j.map(m => obj(m) && okT(m.start_time, now) ? [m.start_time, len(m.duration), typeof m.radiant_win !== 'boolean' || !Number.isInteger(m.player_slot) ? 2 : +(m.radiant_win === m.player_slot < 128)] : null).filter(Boolean)); }
  function cfOK(j) { if (!obj(j)) throw oops('odd'); if (j.status !== 'OK') throw oops(/limit/i.test(j.comment) ? 'slow' : /not found|handle/i.test(j.comment) ? 'who' : 'odd'); return list(j.result); }
  const cf = (j, now) => tidy('cf', cfOK(j).map(x => { const p = obj(x) && obj(x.problem) ? x.problem : {}, id = text(String(p.contestId ?? p.problemsetName ?? '') + String(p.index ?? ''), 24); return obj(x) && okT(x.creationTimeSeconds, now) && id ? [x.creationTimeSeconds, +(x.verdict === 'OK'), id] : null; }).filter(Boolean));
  const cfr = j => { const L = cfOK(j).filter(x => obj(x) && Number.isInteger(x.newRating) && okT(x.ratingUpdateTimeSeconds)), x = L[L.length - 1]; return x ? { r: rate(x.newRating), was: rate(x.oldRating), t: x.ratingUpdateTimeSeconds } : null; };
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  function lx(xml) { // a feed, read as text: nothing in it is ever run or loaded
    if (typeof xml !== 'string' || !/<rss[\s>]/.test(xml.slice(0, 2000))) throw oops('odd');
    const un = s => s.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w{2,4}));/gi, (m, d, h, w) => { if (w) return ENT[w.toLowerCase()] || m; const c = d ? +d : parseInt(h, 16); return c > 31 && c < 0x110000 ? String.fromCodePoint(c) : ' '; });
    const tag = (s, n) => { const a = s.indexOf('<' + n + '>'), b = a < 0 ? -1 : s.indexOf('</' + n + '>', a); return b < 0 ? '' : text(un(s.slice(a + n.length + 2, b).replace(/^\s*<!\[CDATA\[([^]*)\]\]>\s*$/, '$1'))); };
    return tidy('lx', xml.split('<item>').slice(1, 201).map(s => { const d = tag(s, 'letterboxd:watchedDate'), n = tag(s, 'letterboxd:filmTitle'), y = +tag(s, 'letterboxd:filmYear'), r = +tag(s, 'letterboxd:memberRating') * 2; return okD(d) && n ? [d, n, y > 1870 && y < 2200 ? y : 0, r >= 1 && r <= 10 ? Math.round(r) : 0, +/^yes$/i.test(tag(s, 'letterboxd:rewatch'))] : null; }).filter(Boolean));
  }

  /* ---------- keeping it: for each service and month, one text ---------- */
  const MOST = 20000, ROOM = 7e5; // a database document holds 1 MB
  const song = k => k === 'lb' || k === 'sp';
  const int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
  const good = { // an imported backup could hold anything, so every value is checked when it's read, not only when it's saved
    yt: x => okT(x), cc: x => x.length === 4 && okT(x[0]) && int(x[1], 0, 2) && int(x[2], -1e4, 1e5) && int(x[3], 0, 1), od: x => x.length === 3 && okT(x[0]) && int(x[1], 0, 86400) && int(x[2], 0, 2),
    cf: x => x.length === 3 && okT(x[0]) && int(x[1], 0, 1) && typeof x[2] === 'string', lx: x => x.length === 5 && okD(x[0]) && typeof x[1] === 'string' && int(x[2], 0, 2200) && int(x[3], 0, 10) && int(x[4], 0, 1),
  };
  const day = d => okD(d) ? d : '', big = x => Number.isFinite(x) && x >= 0;
  function life(s) { // all the music, added up
    let j; try { j = JSON.parse(s); } catch (_) { return null; } if (!obj(j) || !int(j.n, 1, 1e8) || !big(j.sec) || !okD(j.from) || !okD(j.to)) return null;
    return { n: j.n, sec: j.sec, from: j.from, to: j.to, y: list(j.y).filter(y => Array.isArray(y) && /^\d{4}$/.test(y[0]) && big(y[1])), top: list(j.top).filter(x => Array.isArray(x) && typeof x[0] === 'string').slice(0, 5) };
  }
  const meta = m => { m = obj(m) ? m : {}; const r = m.r; return { at: big(m.at) ? m.at : 0, from: day(m.from), to: day(m.to), u: typeof m.u === 'string' ? m.u : '', r: obj(r) && int(r.r, -1e4, 1e5) && int(r.was, -1e4, 1e5) && okT(r.t) ? { r: r.r, was: r.was, t: r.t } : null }; };
  function pack(k, L) {
    L = L.slice(-MOST); if (!song(k)) return JSON.stringify(L);
    const put = names => { const A = new Map(), N = new Map(), at = (m, s) => { if (!s || !names) return -1; if (!m.has(s)) m.set(s, m.size); return m.get(s); }, p = L.map(x => [x.t, x.d, at(A, x.a), at(N, x.n)]); return JSON.stringify({ a: [...A.keys()], n: [...N.keys()], p }); };
    const s = put(true); return s.length <= ROOM ? s : put(false); // the times matter more than the names
  }
  function unpack(k, s) {
    let j; try { j = JSON.parse(s); } catch (_) { return []; }
    if (!song(k)) return Array.isArray(j) && good[k] ? j.filter(x => (k === 'yt' || Array.isArray(x)) && good[k](x)) : [];
    if (!obj(j) || !Array.isArray(j.p)) return []; const a = list(j.a), n = list(j.n), w = (L, i) => i === -1 ? '' : typeof L[i] === 'string' ? L[i] : null;
    return j.p.map(x => { if (!Array.isArray(x) || !okT(x[0])) return null; const A = w(a, x[2]), N = w(n, x[3]); return A == null || N == null ? null : { t: x[0], d: len(x[1]), a: A, n: N }; }).filter(Boolean);
  }
  const join = (k, old, add) => pack(k, tidy(k, add.concat(unpack(k, old)))); // the newer copy of the same thing wins
  function byMonth(k, L) { const m = {}; for (const x of L) { const q = key(k)(x), ym = k === 'lx' ? x[0].slice(0, 7) : new Date(q * 1000).toISOString().slice(0, 7); (m[ym] = m[ym] || []).push(x); } return m; }

  /* ---------- adding up ---------- */
  function top(L, n) { const m = new Map(); for (const x of L) if (x.a) { const y = m.get(x.a) || [0, 0]; y[0] += x.d; y[1]++; m.set(x.a, y); } return [...m].map(([a, [d, c]]) => [a, d, c]).sort((a, b) => b[1] - a[1] || b[2] - a[2]).slice(0, n); }
  function blend(A, B, day) { // two music sources: each day comes from the one that heard more, so nothing counts twice
    const D = new Map(), put = (L, i) => { for (const x of L) { const d = day(x.t); if (!D.has(d)) D.set(d, [[], []]); D.get(d)[i].push(x); } }; put(A, 0); put(B, 1);
    return [...D.values()].flatMap(([a, b]) => b.length > a.length ? b : a).sort((x, y) => x.t - y.t);
  }
  const mean = L => L.length ? Math.round(L.reduce((a, b) => a + b, 0) / L.length) : null;
  function split(score, from, to, least, hit) { const A = [], B = []; for (const d in score) if (d >= from && d <= to) (hit(d) ? A : B).push(score[d]); return { a: A.length, b: B.length, with: mean(A), without: mean(B), ok: A.length >= least && B.length >= least }; }
  // score: { morning: 0 to 100 }. A night counts when a span touches cut(morning) and adds up to `min` minutes there. Mornings outside from..to are left out: nothing was being recorded then
  const late = ({ score, spans, cut, from, to, least, min = 0 }) => split(score, from, to, least, d => { const [s, e] = cut(d); let sum = 0, any = false; for (const [a, b] of spans) if (b >= s && a < e) { any = true; sum += Math.min(b, e) - Math.max(a, s); } return any && sum >= min * 60; });
  const lateDays = ({ score, days, before, from, to, least }) => split(score, from, to, least, d => days.has(before(d))); // when only the day is known

  /* ---------- ActivityWatch, on this laptop ---------- */
  function awPick(B, host) { // its window and away-from-keyboard records for this computer
    if (!obj(B)) return null; const ok = id => /^aw-watcher-(window|afk)_[^"\\\p{Cc}]{1,100}$/u.test(id), all = Object.keys(B).filter(id => ok(id) && obj(B[id])), of = t => { const L = all.filter(id => B[id].type === t); return L.find(id => B[id].hostname === host) || L[0]; };
    const win = of('currentwindow'), afk = of('afkstatus'); return win && afk ? { win, afk, since: okD(String(B[win].created || '').slice(0, 10)) ? B[win].created.slice(0, 10) : '' } : null;
  }
  const awAsk = (P, spans, titles) => ({ timeperiods: spans.map(([a, b]) => new Date(a).toISOString() + '/' + new Date(b).toISOString()),
    query: [`afk = flood(query_bucket("${P.afk}"));`, `win = flood(query_bucket("${P.win}"));`, 'win = filter_period_intersect(win, filter_keyvals(afk, "status", ["not-afk"]));', `win = merge_events_by_keys(win, ["app"${titles ? ', "title"' : ''}]);`, 'RETURN = sort_by_duration(win);'] });
  const awApps = (j, titles) => !Array.isArray(j) ? null : j.map(L => { const apps = list(L).map(e => { const d = obj(e) && obj(e.data) ? e.data : {}, s = len(obj(e) && e.duration); return s ? [text(d.app, 60).replace(/\.exe$/i, '') || '?', s, titles ? text(d.title) : ''] : null; }).filter(x => x && !/^(LockApp|LogonUI|ScreenSaver)$/i.test(x[0])); return { sec: apps.reduce((a, x) => a + x[1], 0), apps }; });

  /* ---------- Spotify's web service: lists to look at, never to count (its rules forbid working anything out from them) ---------- */
  const spUrl = u => typeof u === 'string' && /^https:\/\/open\.spotify\.com\/[\w/-]+$/.test(u) ? u : '', spImg = u => typeof u === 'string' && /^https:\/\/[a-z\d-]+\.(scdn\.co|spotifycdn\.com)\/[\w./-]+$/.test(u) ? u : '';
  function spSong(k) { // only what's shown. Every other field may be missing: Spotify has been removing them
    k = obj(k) ? k : {}; const im = list(obj(k.album) && k.album.images).filter(x => obj(x) && spImg(x.url)).sort((a, b) => (a.width || 0) - (b.width || 0)), i = im.find(x => x.width >= 200) || im[im.length - 1];
    return text(k.name) ? { a: list(k.artists).map(a => text(obj(a) && a.name)).filter(Boolean).slice(0, 4).join(', '), n: text(k.name), u: spUrl(obj(k.external_urls) && k.external_urls.spotify), i: i ? i.url : '' } : null;
  }
  const spItems = j => { if (!obj(j) || !Array.isArray(j.items)) throw oops('odd'); return j.items.slice(0, 50); };
  const spRecent = (j, now) => spItems(j).map(x => { const k = obj(x) && spSong(x.track), t = obj(x) ? secs(x.played_at) : 0; return k && okT(t, now) ? { t, ...k } : null; }).filter(Boolean);
  const spTop = j => spItems(j).map(spSong).filter(Boolean);
  const spWhy = (status, j) => { // what a refusal means
    const e = obj(j) && obj(j.error) ? j.error : {}, m = text(e.message);
    if (status === 429) return e.reason === 'QUOTA_EXCEEDED' ? 'quota' : 'slow';
    if (status === 403) return /scope/i.test(m) ? 'scope' : /not registered/i.test(m) ? 'who' : 'prem';
    return status >= 500 ? 'down' : 'odd';
  };
  function spBack(loc) { // the address Spotify sends you back to: https, or http on 127.0.0.1 or [::1] with a port. It refuses "localhost"
    const path = loc.pathname.replace(/index\.html$/, ''), at = h => `${loc.protocol}//${h}${path}`;
    if (loc.protocol === 'https:') return { ok: true, uri: at(loc.host) };
    if (loc.protocol !== 'http:' || !loc.port) return { ok: false, uri: '' };
    return /^(127\.0\.0\.1|\[::1\])$/.test(loc.hostname) ? { ok: true, uri: at(loc.host) } : { ok: false, uri: loc.hostname === 'localhost' ? at('127.0.0.1:' + loc.port) : '' };
  }
  const SPL = ['recent', 'short_term', 'medium_term', 'long_term'];
  function spSnap(txt, who, now) { // the last lists, as kept in this browser. Checked again, like anything that comes in
    let x; try { x = JSON.parse(txt); } catch (_) {} if (!obj(x) || !who || x.who !== who || !obj(x.d)) return {};
    const out = {}; for (const k of SPL) { const e = x.d[k]; if (!obj(e) || !Number.isInteger(e.at) || e.at < 1.6e12 || e.at > now + 6e4) continue;
      out[k] = { at: e.at, L: list(e.L).slice(0, 50).map(s => obj(s) && text(s.n) && (k !== 'recent' || okT(s.t, now)) ? { ...(k === 'recent' ? { t: s.t } : {}), a: text(s.a, 500), n: text(s.n), u: spUrl(s.u), i: spImg(s.i) } : null).filter(Boolean) }; }
    return out;
  }
  function songs(L, n) { // the most played songs in your own history (a file or ListenBrainz, never Spotify's web service)
    const m = new Map(); for (const x of L) { const k = x.a + '\n' + x.n, e = m.get(k) || { a: x.a, n: x.n, k: 0 }; e.k++; m.set(k, e); } return [...m.values()].sort((a, b) => b.k - a.k).slice(0, n);
  }
  const spAsk = (id, back, chal, state) => 'https://accounts.spotify.com/authorize?' + new URLSearchParams({ client_id: id, response_type: 'code', redirect_uri: back, scope: 'user-read-recently-played user-top-read', code_challenge_method: 'S256', code_challenge: chal, state });
  const spId = v => { v = String(v || '').trim().toLowerCase(); return /^[\da-f]{32}$/.test(v) ? v : ''; };
  const spEnds = t => t + 180 * 864e5; // a sign-in stops working 180 days after you gave it, however often it's used
  const spSoon = (t, now) => t > 0 && spEnds(t) - now < 14 * 864e5;

  return { user, url, ua, gate, lb, lbNow, sp, yt, runs, cc, od, cf, cfr, lx, pack, unpack, join, life, meta, byMonth, top, blend, late, lateDays, awPick, awAsk, awApps, spRecent, spTop, spWhy, spBack, spSnap, spSoon, SPL, songs, spAsk, spId, spEnds, text, okD };
})();
if (typeof module !== 'undefined') module.exports = HB;
