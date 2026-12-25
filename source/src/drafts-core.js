/* =====================================================================================================
   DRAFTS, THE RULES (no page, no storage, so test/drafts.test.js can run it on its own)
   Turns text from other people (an email, a shared page, a notification) into things you might want in your calendar.
   That text is never trusted: it stays plain text, it's cut short, and anything about a code, a password or a sign-in
   is refused before it's kept anywhere. The phone app has the same refusal list in MailRules.java; both are tested
   against test/deny-vectors.json, so change them together.
   Dates are read by chrono-node (vendor/chrono.js) the British way: 03/04 is 3 April.
   ===================================================================================================== */
const DR = (() => {
  const MAX = { t: 120, x: 240, u: 600, f: 60, paste: 6000 };
  const HIDDEN = /[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFE00-\uFE0F\uFEFF]/g; // invisible marks, some of which can turn text back to front
  const clean = (s, n = MAX.paste) => String(s ?? '').replace(/\r\n?|[\u2028\u2029]/g, '\n').replace(HIDDEN, '').replace(/[\u0000-\u0009\u000B-\u001F\u007F-\u009F]/g, ' ').slice(0, n);
  const line = (s, n) => clean(s, 4000).replace(/\s+/g, ' ').trim().slice(0, n).trim();

  /* ---------- never kept ---------- */
  const DENY = [
    /\botps?\b/, /\bone[- ]?time[- ](?:pass(?:word|code)?|code|pin|security|link)/,
    /\b(?:verification|verify|security|authentication|authenticator|authori[sz]ation|auth|log[- ]?in|sign[- ]?in|sign[- ]?on|access|confirmation|activation|recovery|backup|reset|unlock|(?:4|5|6|7|8|four|five|six|seven|eight)[- ]digit)[- ](?:pass)?codes?\b/,
    /\b2fa\b|\bmfa\b|\b(?:two|2|multi)[- ]?(?:factor|step)\b/, /\b(?:magic|log[- ]?in|sign[- ]?in|verification|password)[- ]links?\b|\blink to (?:log|sign)[- ]?in\b/,
    /\bpassword[- ]?(?:reset|change|recovery|expir)|\b(?:reset|change|recover|forgot|forgotten|update)(?:ting|ing)? (?:your |my |the |a )?password|\bnew password\b/,
    /\b(?:bank|card|debit|credit|your|security|sim|atm)[- ](?:card )?pin\b|\bpin (?:code|number|is|reminder)\b|\bpin:/,
    /\b(?:your|use|enter|this) (?:[\w'’-]+ ){0,3}(?:pass)?code\b|\bcode(?: is)?:? ?\d{3}[- ]?\d{1,5}\b|\b[a-z]-\d{4,8}\b/, /\b\d{3}[- ]?\d{1,5} is your\b|\b\d{3}[- ]?\d{1,5} to (?:verify|sign|log|confirm|continue)\b/,
    /одноразов|двухфакторн|двухэтапн|пин[- ]?код|проверочн\S* код|защитн\S* код|секретн\S* код|(?:ваш|твой|введи|введите) код/, /код\S* (?:подтверждения|безопасности|доступа|для входа|входа|авторизации|активации|восстановления|проверки)|код:? ?\d{4,8}/,
    /(?:сброс|восстанов|смен|измен)\S* (?:\S+ )?парол|нов\S+ парол|забыл\S* парол|ссылк\S+ для (?:входа|авторизации)/,
    /\bpass(?:word|phrase)s?(?: is| was)?\b ?[:=]|\bpassword is\b|\b(?:temporary|temp|initial|default|your|one[- ]?off) pass(?:word|phrase)\b|\bpasscode(?: is)?:? ?\d|\bpin(?: is)?:? ?\d{4,8}\b|\bsort code\b/, /парол\S* ?[:=]|(?:временн|ваш|твой)\S* парол|(?:^| )пин:? ?\d{4,8}/,
  ];
  const plainer = s => String(s ?? '').replace(HIDDEN, '').normalize('NFKC').toLowerCase().replace(/ё/g, 'е').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/\s+/g, ' ');
  const secret = (...parts) => { const s = plainer(parts.filter(Boolean).join(' \n ')); return DENY.some(re => re.test(s)); };

  /* ---------- the same thing twice ---------- */
  function hash(s) { // 53 bits, as short text
    let a = 0xdeadbeef, b = 0x41c6ce57; for (const ch of String(s)) { const c = ch.codePointAt(0); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }
  const bare = t => plainer(t).replace(/^(?:\s*(?:re|fw|fwd|aw|отв|пересл)\s*:)+/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const key = o => hash([bare(o.t), o.d || '', o.st || ''].join('|')); // the same email from your phone and from the Gmail script counts once

  /* ---------- links: only ever text ---------- */
  const URLRE = /\bhttps?:\/\/[^\s<>"'«»]+/gi;
  function link(s) { const m = String(s || '').match(/\bhttps?:\/\/[^\s<>"'«»]+/i); if (!m) return ''; const u = m[0].replace(/[),.;:!?\]]+$/, '').slice(0, MAX.u); try { const x = new URL(u); return /^https?:$/.test(x.protocol) && !x.username && !x.password ? u : ''; } catch (_) { return ''; } }
  function share(q) { // Android puts a shared link inside the text and leaves url empty
    const title = line(q.title, MAX.t), text = clean(q.text).trim(), url = link(q.url) || link(q.text) || link(q.title);
    return { title, text: url ? text.split(url).join(' ').replace(/[ \t]+/g, ' ').trim() : text, url };
  }

  /* ---------- finding the date ---------- */
  const pad = n => String(n).padStart(2, '0'), MON = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
  function tidy(s) { // things chrono reads wrongly
    return s.replace(URLRE, m => ' '.repeat(m.length)).replace(/\bbetween (\d{1,2}[:.]\d\d) and (\d{1,2}[:.]\d\d)/gi, '$1 - $2')
      .replace(/\b(\d{1,2})([:.]\d\d)? ?[-–—] ?(\d{1,2})([:.]\d\d)? ?([ap])\.?m\b\.?/gi, (m, a, am, b, bm, x) => { // "10-11am": the 10 isn't a year
        if (+a < 1 || +a > 12 || +b < 1 || +b > 12) return m; const h = n => n % 12 * 60, y = x.toLowerCase() === 'p' ? 720 : 0, end = h(+b) + +(bm || ':0').slice(1) + y; let st = h(+a) + +(am || ':0').slice(1) + y; if (st >= end) st -= 720;
        return st < 0 ? m : `${pad(Math.floor(st / 60))}:${pad(st % 60)} - ${pad(Math.floor(end / 60))}:${pad(end % 60)}`; })
      .replace(new RegExp(`\\b(${MON})\\.? (\\d{1,2})(?:st|nd|rd|th)?\\b(?![:.]\\d|\\d)`, 'gi'), (m, mo, d) => +d >= 1 && +d <= 31 ? d + ' ' + mo : m) // "Dec 25" is a day, not December 2025
      .replace(/(\d{4}|\d) ?[(|,•·] ?(?=\d{1,2}[:.]\d\d)/g, m => m[0] === '(' ? m : m.replace(/[(|,•·]/, ' ')); // "12 Feb 2027 (23:59)"
  }
  const QUOTE = /^\s*(?:>|(?:sent|received|отправлено|получено)\s*:|on .{6,80} wrote:|\d.{6,80} пишет:)/i;
  const DUEW = /\b(?:due|deadline|submit|submission|hand[- ]?in|closes|closing date)\b|дедлайн|срок сдачи|сдать|сдач/i;
  const zone = (r, side) => { // the wall-clock time where you are
    const c = r[side], ms = c.isCertain('timezoneOffset') || (c.isCertain('hour') && c.get('timezoneOffset') != null) ? c.date() : null;
    return ms ? { y: ms.getFullYear(), mo: ms.getMonth() + 1, d: ms.getDate(), h: ms.getHours(), mi: ms.getMinutes() } : { y: c.get('year'), mo: c.get('month'), d: c.get('day'), h: c.get('hour'), mi: c.get('minute') || 0 };
  };
  function dates(text, now) { // [{ i, n, d, st, du }]: where in the text, the day, the start and the minutes
    if (typeof CHR === 'undefined') return [];
    const opt = { forwardDate: true }, L = [], cyr = /[а-яё]/i.test(text), nowK = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()), nowT = pad(now.getHours()) + ':' + pad(now.getMinutes());
    for (const P of cyr ? [CHR.ru, CHR.en] : [CHR.en]) for (const r of P.parse(text, now, opt)) {
      if (/^(?:right |just )?now$|^(?:прямо )?сейчас$|\bago$|назад$/i.test(r.text.trim())) continue;
      const s = r.start, day = s.isCertain('day') || s.isCertain('weekday'), hr = s.isCertain('hour'); if (!day && !hr) continue; // "in May" isn't a day
      if (L.some(x => r.index < x.i + x.n && x.i < r.index + r.text.length)) continue;
      const a = zone(r, 'start'), o = { i: r.index, n: r.text.length, day, d: `${a.y}-${pad(a.mo)}-${pad(a.d)}`, st: hr ? pad(a.h) + ':' + pad(a.mi) : null, du: null };
      if (hr && !s.isCertain('meridiem') && a.h > 0 && a.h < 8 && !/\d[:.]\d|\b0\d/.test(r.text) && !cyr) { o.st = pad(a.h + 12) + ':' + pad(a.mi); if (!day && o.st >= nowT) o.d = nowK; } // "at 5" is five in the afternoon
      if (hr && r.end && r.end.isCertain('hour')) { const b = zone(r, 'end'), m = Math.round((Date.UTC(b.y, b.mo - 1, b.d, b.h, b.mi) - Date.UTC(a.y, a.mo - 1, a.d, a.h, a.mi)) / 60000); if (m > 0 && m <= 1440) o.du = m; }
      L.push(o);
    }
    L.sort((a, b) => a.i - b.i);
    const out = []; for (const o of L) { // a time on its own belongs to the day just before it, or just after: "Date: 12 February, Time: 14:00"
      const p = out[out.length - 1], gap = p ? text.slice(p.i + p.n, o.i) : '';
      if (p && gap.length <= 24 && (gap.match(/\n/g) || []).length < 2 && ((p.day && !p.st && !o.day) || (!p.day && o.day && !o.st))) { const T = o.day ? p : o, D = o.day ? o : p; p.also = o; Object.assign(p, { day: true, d: D.d, st: T.st, du: T.du }); } else out.push(o);
    }
    const fit = out.filter(o => o.d > nowK || (o.d === nowK && (!o.st || o.st >= nowT))), whole = fit.filter(o => o.day); return whole.length ? whole : fit;
  }

  /* ---------- finding its name ---------- */
  const EDGE = 'due(?: date)?|deadline|by|on|at|from|until|till|is|are|the|when|date|time|starts?|starting|for|in|of|to|and|closes|submit|до|в|во|на|к|с|и|срок|дата|время|когда|начало|дедлайн';
  const HEAD = new RegExp(`^(?:[\\s\\p{P}\\p{S}]+|(?:${EDGE})(?![\\p{L}\\p{N}]))+`, 'iu'), TAIL = new RegExp(`(?:[\\s:;,.\\-–—|•·/\\\\(\\[@*]+|(?<![\\p{L}\\p{N}])(?:${EDGE}))+$`, 'iu');
  const name = s => line(s, 400).replace(URLRE, ' ').replace(/\(\s*\)|\[\s*\]/g, ' ').replace(HEAD, '').replace(TAIL, '').replace(/\s+/g, ' ').trim().slice(0, MAX.t).trim();
  const INTRO = /^(?:(?:hi|hello|hey|dear)\b[^,.!\n]{0,30}[,.!] *)?(?:(?:this is )?(?:just )?(?:a )?(?:quick |friendly |gentle )?reminder(?: that| about|:)? *|(?:please )?(?:note|remember) that *|напоминаем,?(?: что)? *)?(?:(?:your|the|our) (?=\p{L}))?/iu, OUTRO = /[\s,;:]+(?:(?:is|are|was|has been|will be|is now)(?: (?:booked|due|due back|scheduled|confirmed|on|now|held|taking place))?|due back|(?:now )?booked|scheduled|состоится|будет)$/i;
  const label = s => name(name(s).replace(INTRO, '')).replace(OUTRO, '').trim();
  function around(l, a, b) { // the name of the thing on this line: what's before the date in the same sentence, or else what's after it
    const cut = l.slice(0, a).split(/[.!?;\u0001] +|\u0001/), pre = label(cut[cut.length - 1]); if (good(pre)) return pre;
    const post = label(l.slice(b).split(/[.!?;] +|\u0001/)[0]); return good(post) ? post : '';
  }
  const DULL = /^(?:(?:hi|hello|dear|hey|thanks|thank you|kind regards|regards|best wishes|привет|здравствуйте|уважаем\S+)\b.{0,40}|details|reminder|location|where|venue|room|место|где|o['’]clock)$/i, good = s => (s.match(/\p{L}/gu) || []).length >= 3 && !DULL.test(s);
  const subject = s => { const m = clean(s).match(/^\s*(?:subject|re|fwd?|тема)\s*:\s*(.+)$/im); return m ? line(m[1].replace(/^(?:\s*(?:re|fwd?|aw)\s*:)+/i, ''), MAX.t) : ''; };
  /* What's in a text: [{ t, d, st, du, k }], soonest first in the text, never more than 8. k is 'task' for a deadline, 'event' for the
     rest. With no date in it there's one entry and its d is null. o.title is a name that's already known, such as an email's subject. */
  function read(text, now = new Date(), o = {}) {
    const raw = clean(text).split('\n').map(l => QUOTE.test(l) ? '' : l).join('\n'), T = tidy(raw), subj = line(o.title, MAX.t) || subject(raw), F = dates(T, now).slice(0, 8), rows = T.split('\n');
    const first = rows.map(l => /^\s*(?:from|to|cc|date|subject|от|кому|дата|тема)\s*:/i.test(l) ? '' : label(l)).find(good) || '', whole = subj || first || line(link(text), MAX.t);
    if (!F.length) return whole ? [{ t: whole, d: null, st: null, du: null, k: DUEW.test(T) ? 'task' : 'event' }] : [];
    const seen = new Set(), out = [];
    for (const f of F) {
      let at = 0, own = '', mine = '', near = ''; // the line it's on; other dates on it are blanked so they aren't part of the name
      for (let i = 0; i < rows.length; i++) {
        const l = rows[i], end = at + l.length;
        if (f.i >= at && f.i <= end) { own = l; const m = l.split(''); for (const x of F) for (const y of [x, x.also]) if (y) for (let j = Math.max(0, y.i - at); j < Math.min(l.length, y.i + y.n - at); j++) m[j] = '\u0001'; mine = around(m.join(''), f.i - at, Math.min(l.length, f.i + f.n - at)); near = rows.slice(Math.max(0, i - 3), i).reverse().map(label).find(good) || ''; break; }
        at = end + 1;
      }
      const t = F.length === 1 && subj ? subj : mine || near || subj || first || whole || line(raw, MAX.t); if (!t) continue;
      const e = { t: t.charAt(0).toUpperCase() + t.slice(1), d: f.d, st: f.st, du: f.du, k: DUEW.test(own.slice(0, 400)) || (F.length === 1 && DUEW.test(T)) ? 'task' : 'event' }, id = key(e); if (!seen.has(id)) { seen.add(id); out.push(e); }
    }
    return out;
  }

  /* ---------- reading one back ---------- */
  const SRC = ['paste', 'share', 'gmail', 'outlook', 'script'];
  const day = d => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(typeof d === 'string' ? d : ''); if (!m) return null; const x = new Date(Date.UTC(+m[1], m[2] - 1, +m[3])); return x.getUTCMonth() === m[2] - 1 && x.getUTCDate() === +m[3] && +m[1] > 1999 && +m[1] < 2100 ? d : null; };
  function check(x) { // a draft as saved, by this app or by the Gmail script: every field is checked again, and null means don't show it
    if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
    const t = line(typeof x.t === 'string' ? x.t : '', MAX.t), s = SRC.includes(x.s) ? x.s : null; if (!t || !s) return null;
    const d = day(x.d), st = d && /^([01]\d|2[0-3]):[0-5]\d$/.test(x.st || '') ? x.st : null, du = st && Number.isInteger(x.du) && x.du > 0 && x.du <= 1440 ? x.du : null;
    const o = { t, x: line(typeof x.x === 'string' ? x.x : '', MAX.x), f: line(typeof x.f === 'string' ? x.f : '', MAX.f), u: typeof x.u === 'string' ? link(x.u) : '', s, d, st, du, k: x.k === 'task' ? 'task' : 'event', at: Number.isFinite(x.at) ? x.at : 0, raw: x.raw === true };
    return secret(o.t, o.x) ? null : o;
  }
  return { MAX, clean, line, secret, hash, key, link, share, read, check, SRC };
})();
if (typeof module !== 'undefined') module.exports = DR;
