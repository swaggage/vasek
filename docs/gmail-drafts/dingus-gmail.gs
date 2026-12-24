/* =====================================================================================================
   DINGUS: dates from your own Gmail (optional, personal Gmail only). Set-up steps: README.md next to this file.
   Runs inside YOUR Google account, every 30 minutes. It looks at new emails, drops anything about codes, passwords or
   sign-ins, and keeps the ones with a date in them:
     MODE = calendar   puts them in a separate Google calendar called "Dingus drafts" (nothing to connect)
     MODE = firestore  puts them in Dingus's draft inbox, signed in as you, under the same database rules as the app
   It never changes, sends or deletes an email. There are no keys or passwords in this file: settings live in
   Project Settings > Script Properties. Don't add a service account key anywhere; it would skip the database rules.
   ===================================================================================================== */
const LIMITS = { threads: 50, messages: 30, seen: 300, body: 4000, preview: 240, title: 120, from: 60 };

function setting(k, d) { const v = PropertiesService.getScriptProperties().getProperty(k); return v == null || v.trim() === '' ? d : v.trim(); }

/* ---------- never kept: the same list as source/src/drafts-core.js (source/test/gmail.test.js checks they match) ---------- */
const HIDDEN = /[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFE00-\uFE0F\uFEFF]/g;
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
function secret(s) { const t = plainer(s); return DENY.some(re => re.test(t)); }
function tidy(s, n) { return String(s == null ? '' : s).replace(HIDDEN, '').replace(/[\u0000-\u001F\u007F-\u009F\s]+/g, ' ').trim().slice(0, n).trim(); }

/* ---------- the first date still to come, read the British way (03/04 is 3 April). Dingus reads it again itself. ---------- */
const MONTHS = ['jan|янв', 'feb|фев', 'mar|мар', 'apr|апр', 'may|мая|май', 'jun|июн', 'jul|июл', 'aug|авг', 'sep|сен', 'oct|окт', 'nov|ноя', 'dec|дек'].map(m => new RegExp('^(?:' + m + ')', 'i'));
const DATE = /(?:^|[^\d\/.])(\d{1,2})[\/.](\d{1,2})[\/.](\d{4}|\d{2})(?![\d\/])|(?:^|\D)(\d{1,2})(?:st|nd|rd|th)?(?: of)? (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|янв|фев|мар|апр|мая|июн|июл|авг|сен|окт|ноя|дек)[a-zа-я]*\.?,?(?: (\d{4}))?(?!\d)|(?:^|\D)(20\d\d)-(\d\d)-(\d\d)(?!\d)/gi;
const TIME = /(?:^|[^\d:.\/])([01]?\d|2[0-3])[:.]([0-5]\d)(?: ?([ap])\.?m\b)?(?![\d\/.])|(?:^|[^\d:.\/])(1[0-2]|[1-9]) ?([ap])\.?m\b/i;
function pad(n) { return (n < 10 ? '0' : '') + n; }
function findDate(text, today) { // { d: 'YYYY-MM-DD', t: 'HH:MM' or null, i: where in the text }, or null
  DATE.lastIndex = 0; let m;
  while ((m = DATE.exec(text))) {
    let y, mo, d; if (m[1]) { d = +m[1]; mo = +m[2]; y = +m[3]; if (y < 100) y += 2000; } else if (m[4]) { d = +m[4]; mo = MONTHS.findIndex(re => re.test(m[5])) + 1; y = m[6] ? +m[6] : 0; } else { y = +m[7]; mo = +m[8]; d = +m[9]; }
    if (!y) { y = +today.slice(0, 4); if (y + '-' + pad(mo) + '-' + pad(d) < today) y++; }
    const x = new Date(Date.UTC(y, mo - 1, d)), k = y + '-' + pad(mo) + '-' + pad(d); if (x.getUTCMonth() !== mo - 1 || x.getUTCDate() !== d || k < today) continue;
    const near = text.slice(m.index + m[0].length, m.index + m[0].length + 60).split('\n').slice(0, 2).join(' '), before = text.slice(Math.max(0, m.index - 25), m.index + 1).split('\n').pop(), t = TIME.exec(near) || TIME.exec(before + ' ');
    let h = null; if (t) { h = t[1] != null ? +t[1] : +t[4]; const mi = t[1] != null ? t[2] : '00', ap = (t[3] || t[5] || '').toLowerCase(); if (ap) h = h % 12 + (ap === 'p' ? 12 : 0); h = pad(h) + ':' + mi; }
    return { d: k, t: h, i: m.index };
  }
  return null;
}

/* ---------- one email: { id, title, from, preview, date } or null. The whole text is looked at here and never stored. ---------- */
function draftOf(msg, today) {
  const subject = tidy(msg.subject, LIMITS.title) || 'Email', body = String(msg.body || '').slice(0, LIMITS.body); if (secret(subject + '\n' + body)) return null;
  const inBody = findDate(body, today), inSubject = findDate(subject, today), date = inBody || inSubject; if (!date) return null;
  let from = 0; if (inBody && inBody.i > 80) { from = body.lastIndexOf('\n', inBody.i) + 1; if (inBody.i - from > 150) from = inBody.i - 150; }
  return { id: msg.id, at: msg.at, title: subject.replace(/^(?:\s*(?:re|fwd?)\s*:)+\s*/i, '') || subject, from: tidy(String(msg.from || '').replace(/<[^>]*>/g, '').replace(/"/g, ''), LIMITS.from), preview: tidy(body.slice(from), LIMITS.preview), date: date };
}
function fresh(list, seen) { const S = {}; seen.forEach(k => { S[k] = 1; }); return list.filter(x => { if (S[x.id]) return false; S[x.id] = 1; return true; }); } // each email counts once
function remember(seen, ids) { return seen.concat(ids).slice(-LIMITS.seen); }

/* ---------- the run ---------- */
function seenBefore(P) { try { const L = JSON.parse(P.getProperty('SEEN') || '[]'); return Array.isArray(L) ? L : []; } catch (_) { return []; } } // spoilt: start again rather than stop for good
function look(seen) { // new emails, and the drafts they'd make. Reads only.
  const today = Utilities.formatDate(new Date(), 'Europe/London', 'yyyy-MM-dd');
  const threads = GmailApp.search(setting('QUERY', 'newer_than:2d -in:spam -in:trash -category:promotions -category:social'), 0, LIMITS.threads); if (!threads.length) return { todo: [], drafts: [] };
  const since = Date.now() - 3 * 864e5, all = []; GmailApp.getMessagesForThreads(threads).forEach(t => t.forEach(m => { if (m.getDate().getTime() > since && !m.isDraft()) all.push({ id: m.getId(), m: m }); })); // one batched read
  const todo = fresh(all, seen).slice(0, LIMITS.messages);
  return { todo: todo, drafts: todo.map(x => draftOf({ id: x.id, at: x.m.getDate().getTime(), subject: x.m.getSubject(), from: x.m.getFrom(), body: x.m.getPlainBody() }, today)).filter(Boolean) };
}
function checkMail() {
  const lock = LockService.getScriptLock(); if (!lock.tryLock(1000)) return; // the last run is still going
  try {
    const P = PropertiesService.getScriptProperties(), seen = seenBefore(P), L = look(seen), done = [], keep = ids => P.setProperty('SEEN', JSON.stringify(remember(seen, ids))); if (!L.todo.length) return;
    try { if (L.drafts.length) (setting('MODE', 'calendar') === 'firestore' ? toDingus : toCalendar)(L.drafts, done); }
    catch (e) { if (done.length) keep(done); throw e; } // the ones already in the calendar aren't added twice
    keep(L.todo.map(x => x.id)); // only after they were kept, so a failed run tries again
    console.log('Looked at ' + L.todo.length + ' emails, kept ' + L.drafts.length); // counts only, never what they say
  } finally { lock.releaseLock(); }
}
function tryOut() { // a trial run: says what would be kept and changes nothing anywhere
  const L = look(seenBefore(PropertiesService.getScriptProperties())); if (!L.todo.length) return console.log('Trial run: no new emails to look at.');
  console.log('Trial run, nothing was saved. Looked at ' + L.todo.length + ' emails, would keep ' + L.drafts.length + ':');
  L.drafts.forEach(x => console.log(x.date.d.split('-').reverse().join('/') + (x.date.t ? ' ' + x.date.t : '')));
}
function toCalendar(drafts, done) {
  const name = setting('CALENDAR_NAME', 'Dingus drafts'), cal = CalendarApp.getOwnedCalendarsByName(name)[0] || CalendarApp.createCalendar(name, { timeZone: 'Europe/London' });
  drafts.forEach(x => {
    const o = { description: 'From ' + x.from + '\n' + x.preview }, start = Utilities.parseDate(x.date.d + ' ' + (x.date.t || '12:00'), 'Europe/London', 'yyyy-MM-dd HH:mm');
    const e = x.date.t ? cal.createEvent(x.title, start, new Date(start.getTime() + 3600000), o) : cal.createAllDayEvent(x.title, start, o); done.push(x.id); e.removeAllReminders();
  });
}
function signIn() { // your own Google sign-in, swapped for a Dingus one that lasts an hour. Nothing is stored.
  const key = setting('FIREBASE_API_KEY'); if (!key || !setting('FIREBASE_PROJECT_ID')) throw new Error('Add FIREBASE_API_KEY and FIREBASE_PROJECT_ID in Script Properties first');
  const r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=' + encodeURIComponent(key), { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({ requestUri: 'http://localhost', postBody: 'id_token=' + encodeURIComponent(ScriptApp.getIdentityToken()) + '&providerId=google.com', returnSecureToken: true }) });
  let j = {}; try { j = JSON.parse(r.getContentText() || '{}'); } catch (_) {} if (r.getResponseCode() !== 200 || !j.idToken || !j.localId) throw new Error('Sign-in failed: ' + ((j.error && j.error.message) || r.getResponseCode()));
  return j;
}
function toDingus(drafts) { // written as you, so the rules (only your own data) still apply
  const me = signIn(), root = 'projects/' + setting('FIREBASE_PROJECT_ID') + '/databases/(default)/documents', s = v => ({ stringValue: v });
  const writes = drafts.map(x => ({ update: { name: root + '/data/users/' + me.localId + '/inbox/items/gm' + String(x.id).replace(/[^A-Za-z0-9]/g, ''), fields: { t: s(x.title), x: s(x.preview), f: s(x.from), s: s('script'), raw: { booleanValue: true }, at: { integerValue: String(x.at) } } } }));
  const r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/' + root + ':commit', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + me.idToken }, payload: JSON.stringify({ writes: writes }) });
  if (r.getResponseCode() !== 200) throw new Error('Dingus said no: ' + r.getResponseCode());
}

/* ---------- run these by hand from the menu at the top ---------- */
function turnOn() { turnOff(); const m = +setting('EVERY_MINUTES', '30') === 15 ? 15 : 30; ScriptApp.newTrigger('checkMail').timeBased().everyMinutes(m).create(); checkMail(); console.log('On: every ' + m + ' minutes'); }
function turnOff() { ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'checkMail') ScriptApp.deleteTrigger(t); }); }
function startAgain() { PropertiesService.getScriptProperties().deleteProperty('SEEN'); } // forget which emails were already looked at
function showClientId() { console.log('Paste this in Firebase: ' + JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(ScriptApp.getIdentityToken().split('.')[1])).getDataAsString()).aud); } // only for MODE = firestore
if (typeof module !== 'undefined') module.exports = { DENY, secret, findDate, draftOf, fresh, remember, checkMail, tryOut, turnOn, turnOff, LIMITS }; // for the test; Google ignores it
