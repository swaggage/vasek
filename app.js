{
/* ---------- Vasek core: dates, repeats, quick-add parser (pure, no DOM) ---------- */
const V = (() => {
  const pad = n => String(n).padStart(2, '0');
  // Dates are local "YYYY-MM-DD" strings everywhere. Never toISOString.
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return ymd(d); };
  const weekday = s => { const w = toDate(s).getDay(); return w === 0 ? 7 : w; }; // Mon=1 … Sun=7
  const mondayOf = s => addDays(s, 1 - weekday(s));
  const dim = (y, m) => new Date(y, m, 0).getDate(); // m is 1-12
  const DAY_SHORT = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const DAY_LONG = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const ddmm = s => { const [, m, d] = s.split('-'); return d + '/' + m; };
  const fmtDay = s => DAY_SHORT[weekday(s)] + ' ' + ddmm(s);
  const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const fromMin = n => pad(Math.floor(n / 60) % 24) + ':' + pad(n % 60);
  const fmtDur = n => n < 60 ? n + ' min' : Math.floor(n / 60) + 'h' + (n % 60 ? ' ' + (n % 60) + 'm' : '');
  const ordinal = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');

  /* ---- repeats ---- */
  function occursOn(t, s) {
    if (!t.repeat) return t.date === s;
    if (!t.date || s < t.date) return false;
    const r = t.repeat;
    if (r.type === 'daily') return true;
    if (r.type === 'weekly') return weekday(s) === weekday(t.date);
    if (r.type === 'weekdays') return (r.days || []).includes(weekday(s));
    if (r.type === 'monthly') {
      const [y, m, d] = s.split('-').map(Number);
      const want = r.day || Number(t.date.slice(8));
      return d === Math.min(want, dim(y, m));
    }
    return false;
  }
  function nextOccurrence(t, after) {
    for (let i = 1, s = addDays(after, 1); i < 400; i++, s = addDays(s, 1)) if (occursOn(t, s)) return s;
    return null;
  }
  function repeatLabel(r, date) {
    if (!r) return '';
    if (r.type === 'daily') return 'Every day';
    if (r.type === 'weekly') return 'Every ' + (date ? DAY_LONG[weekday(date)] : 'week');
    if (r.type === 'weekdays') {
      const d = [...(r.days || [])].sort();
      if (d.join() === '1,2,3,4,5') return 'Every weekday';
      if (d.join() === '6,7') return 'Every weekend';
      return 'Every ' + d.map(x => DAY_SHORT[x]).join(', ');
    }
    if (r.type === 'monthly') return 'Monthly on the ' + ordinal(r.day || Number((date || '').slice(8)) || 1);
    return '';
  }

  /* ---- quick-add parser ---- */
  const DAYS = { mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, weds: 3, wednesday: 3, thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6, sun: 7, sunday: 7 };
  const FULL = new Set(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']);
  const PLURAL = { mondays: 1, tuesdays: 2, wednesdays: 3, thursdays: 4, fridays: 5, saturdays: 6, sundays: 7 };
  const MONTHS = { jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12 };
  const TODAY = new Set(['today', 'tod', 'tdy', 'tonight']);
  const TOMORROW = new Set(['tomorrow', 'tmr', 'tmrw', 'tmw', 'tom', 'tomoz', 'tomorow', 'tommorow']);
  const TRAIL = new Set(['at', 'on', 'for', 'from', 'by', 'every', 'each', 'in', 'the', 'due', 'and', '&', '-', '–', '@', 'until', 'till', 'to']);

  const norm = w => w.toLowerCase().replace(/^[("']+/, '').replace(/[),.;:?"']+$/, '');

  // "18:00", "6pm", "6:30pm", "noon" → minutes; loose=true also takes "7" / "18.30" (after "at")
  function readTime(w, loose) {
    if (w === 'noon' || w === 'midday') return 720;
    if (w === 'midnight') return 0;
    let m = w.match(/^@?(\d{1,2}):(\d{2})(am|pm)?$/) || w.match(/^@?(\d{1,2})()(am|pm)$/);
    if (!m && loose) m = w.match(/^@?(\d{1,2})(?:[.:](\d{2}))?()$/);
    if (!m) return null;
    let h = +m[1]; const mi = m[2] ? +m[2] : 0; const ap = m[3];
    if (mi > 59) return null;
    if (ap) { if (h < 1 || h > 12) return null; if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0; }
    else if (h > 23) return null;
    else if (loose && !m[2] && h >= 1 && h <= 7) h += 12; // "dinner at 7" → 19:00
    return h * 60 + mi;
  }
  function readDur(w, next) {
    let m;
    if ((m = w.match(/^(\d+(?:\.\d+)?)(h|hr|hrs|hour|hours)$/))) return [Math.round(+m[1] * 60), 1];
    if ((m = w.match(/^(\d+)h(\d{1,2})(m|min|mins)?$/))) return [+m[1] * 60 + +m[2], 1];
    if ((m = w.match(/^(\d+)(m|min|mins|minute|minutes)$/))) return [+m[1], 1];
    if (next != null && /^(\d+(?:\.\d+)?|an|a|one)$/.test(w)) {
      const n = /^\d/.test(w) ? +w : 1;
      if (/^(h|hr|hrs|hour|hours)$/.test(next)) return [Math.round(n * 60), 2];
      if (/^(m|min|mins|minute|minutes)$/.test(next) && /^\d+$/.test(w)) return [n, 2];
    }
    return null;
  }
  const dayList = (toks, i) => { // "mon", "mon,wed", "mon and thu", "mon/wed & fri"
    const days = []; let j = i;
    while (j < toks.length) {
      const parts = toks[j].split(/[,/]+/).filter(Boolean);
      if (parts.length && parts.every(p => DAYS[p] || PLURAL[p])) { parts.forEach(p => days.push(DAYS[p] || PLURAL[p])); j++; continue; }
      if (days.length && (toks[j] === 'and' || toks[j] === '&' || toks[j] === ',') && j + 1 < toks.length && toks[j + 1].split(/[,/]+/).every(p => DAYS[p] || PLURAL[p])) { j++; continue; }
      break;
    }
    return days.length ? { days: [...new Set(days)].sort(), len: j - i } : null;
  };

  function parse(text, now) {
    const today = ymd(now), nowMin = now.getHours() * 60 + now.getMinutes();
    const raw = text.trim().split(/\s+/).filter(Boolean);
    const t = raw.map(norm);
    const used = new Array(t.length).fill(false);
    const r = { date: null, week: null, start: null, duration: null, repeat: null, priority: null, deadline: null, evening: false };
    const take = (i, n) => { for (let k = i; k < i + n; k++) used[k] = true; };
    const nextOn = (dow, from) => { for (let k = 0; k < 7; k++) { const s = addDays(from, k); if (weekday(s) === dow) return s; } };
    const nextDom = d => { let s = today; for (let k = 0; k < 62; k++, s = addDays(s, 1)) if (+s.slice(8) === d) return s; return null; };
    const mkDate = (d, mo, y) => {
      if (mo < 1 || mo > 12) return null;
      let yy = y ? (y < 100 ? 2000 + y : y) : now.getFullYear();
      if (d < 1 || d > dim(yy, mo)) return null;
      let s = yy + '-' + pad(mo) + '-' + pad(d);
      if (!y && s < today) { yy++; if (d > dim(yy, mo)) return null; s = yy + '-' + pad(mo) + '-' + pad(d); }
      return s;
    };
    const setRepeatDays = days => { r.repeat = days.length === 1 ? { type: 'weekly', _dow: days[0] } : { type: 'weekdays', days }; };

    // Pass 0: a deadline ("essay due fri", "deadline 12/12", "due on the 15th") is read with the same date rules
    for (let i = 0; i < t.length - 1; i++) {
      if (t[i] !== 'due' && t[i] !== 'deadline') continue;
      let k = i + 1; if ((t[k] === 'on' || t[k] === 'by') && t[k + 1]) k++;
      for (let n = Math.min(3, t.length - k); n >= 1; n--) {
        const sub = parse(raw.slice(k, k + n).join(' '), now);
        if (sub.date && !sub.title && !sub.start && !sub.repeat && !sub.priorityGiven && !sub.duration && !sub.evening) { r.deadline = sub.date; take(i, k - i + n); break; }
        if (sub.week && !sub.title && !sub.priorityGiven && !sub.duration) { r.deadline = addDays(sub.week, 4); take(i, k - i + n); break; } // "due this week" → Friday
      }
      if (r.deadline) break;
    }
    // Pass 1: unambiguous patterns
    for (let i = 0; i < t.length; i++) {
      if (used[i]) continue;
      const w = t[i], n1 = t[i + 1], n2 = t[i + 2];
      let m;
      // repeat
      if ((w === 'every' || w === 'each') && n1) {
        if (n1 === 'day') { r.repeat = { type: 'daily' }; take(i, 2); continue; }
        if (n1 === 'weekday' || n1 === 'weekdays') { r.repeat = { type: 'weekdays', days: [1, 2, 3, 4, 5] }; take(i, 2); continue; }
        if (n1 === 'weekend' || n1 === 'weekends') { r.repeat = { type: 'weekdays', days: [6, 7] }; take(i, 2); continue; }
        if (n1 === 'week') { r.repeat = { type: 'weekly' }; take(i, 2); continue; }
        if (n1 === 'month') { r.repeat = { type: 'monthly' }; take(i, 2); continue; }
        if ((m = n1.match(/^(\d{1,2})(st|nd|rd|th)$/)) && +m[1] <= 31) { r.repeat = { type: 'monthly', day: +m[1] }; take(i, 2); continue; }
        const dl = dayList(t, i + 1);
        if (dl) { setRepeatDays(dl.days); take(i, 1 + dl.len); continue; }
      }
      if (w === 'daily' || w === 'everyday') { r.repeat = { type: 'daily' }; take(i, 1); continue; }
      if (w === 'weekly') { r.repeat = { type: 'weekly' }; take(i, 1); continue; }
      if (w === 'monthly') { r.repeat = { type: 'monthly' }; take(i, 1); continue; }
      if (w === 'weekdays' && !r.repeat) { r.repeat = { type: 'weekdays', days: [1, 2, 3, 4, 5] }; take(i, 1); continue; }
      if (PLURAL[w] || (w === 'on' && n1 && PLURAL[n1])) {
        const s = w === 'on' ? i + 1 : i; const dl = dayList(t, s);
        if (dl) { setRepeatDays(dl.days); take(i, s - i + dl.len); continue; }
      }
      // priority
      if ((m = w.match(/^p([123])$/)) || (m = w.match(/^!(1|2|3|h|hi|high|m|med|medium|l|lo|low)$/))) {
        r.priority = { 1: 'high', h: 'high', hi: 'high', high: 'high', 2: 'medium', m: 'medium', med: 'medium', medium: 'medium', 3: 'low', l: 'low', lo: 'low', low: 'low' }[m[1]];
        take(i, 1); continue;
      }
      if (/^(high|medium|med|low)(-priority)?$/.test(w) && (n1 === 'priority' || w.endsWith('-priority'))) {
        r.priority = w.startsWith('high') ? 'high' : w.startsWith('low') ? 'low' : 'medium'; take(i, w.endsWith('-priority') ? 1 : 2); continue;
      }
      if (w === 'priority' && n1 && /^(high|medium|med|low)$/.test(n1)) { r.priority = n1 === 'high' ? 'high' : n1 === 'low' ? 'low' : 'medium'; take(i, 2); continue; }
      // time range in one token: 18:00-19:30, 6-7pm
      if ((m = w.match(/^@?(\d{1,2}(?::\d{2})?(?:am|pm)?)[-–](\d{1,2}(?::\d{2})?(?:am|pm)?)$/)) && /[:apm]/.test(w)) {
        let a = m[1], b = m[2];
        if (/[ap]m$/.test(b) && !/[ap]m$/.test(a)) a += b.slice(-2);
        const s = readTime(a, true), e = readTime(b, true);
        if (s != null && e != null) {
          r.start = s; r.duration = (e - s + 1440) % 1440 || null; take(i, 1);
          if (i > 0 && !used[i - 1] && /^(at|from|@)$/.test(t[i - 1])) used[i - 1] = true;
          continue;
        }
      }
      // single time (optionally "at"/"from" first, optionally "to 19:30" after)
      {
        let k = i, loose = false;
        if ((w === 'at' || w === '@' || w === 'from') && n1) { k = i + 1; loose = w !== 'from'; }
        const s = readTime(t[k], loose);
        if (s != null && r.start == null) {
          r.start = s; take(i, k - i + 1);
          const a = t[k + 1], b = t[k + 2];
          if (a && b && /^(-|–|to|until|till)$/.test(a)) {
            const e = readTime(b, true);
            if (e != null) { r.duration = (e - s + 1440) % 1440 || null; take(k + 1, 2); }
          }
          continue;
        }
      }
      // duration (optionally "for")
      {
        let k = i;
        if (w === 'for' && n1) k = i + 1;
        if (t[k] === 'half' && (t[k + 1] === 'hour' || (t[k + 1] === 'an' && t[k + 2] === 'hour'))) {
          r.duration = 30; take(i, k - i + (t[k + 1] === 'an' ? 3 : 2)); continue;
        }
        const d = readDur(t[k], t[k + 1]);
        if (d && d[0] > 0 && d[0] <= 1440) {
          let mins = d[0], len = k - i + d[1];
          const d2 = readDur(t[i + len] || '', t[i + len + 1]); // "1 hour 30 min"
          if (d2 && mins % 60 === 0 && d2[0] < 60 && /m/.test(t[i + len] + (t[i + len + 1] || ''))) { mins += d2[0]; len += d2[1]; }
          r.duration = mins; take(i, len); continue;
        }
      }
      // dates
      if (w === 'tonight' || ((w === 'this' || w === 'in') && n1 === 'evening' && !(i > 0 && t[i - 1] === 'every'))) { r.date = r.date || today; r.evening = true; take(i, w === 'tonight' ? 1 : 2); if (i > 0 && !used[i - 1] && t[i - 1] === 'the' ) used[i - 1] = true; continue; }
      if (TODAY.has(w)) { r.date = today; take(i, 1); continue; }
      if (TOMORROW.has(w)) { r.date = addDays(today, 1); take(i, 1); continue; }
      if (w === 'day' && n1 === 'after' && n2 === 'tomorrow') { r.date = addDays(today, 2); take(i, 3); continue; }
      if ((w === 'this' || w === 'next') && n1 === 'week') {
        // On a Sunday, "this week" means the week that starts tomorrow
        const thisWk = weekday(today) === 7 ? addDays(today, 1) : mondayOf(today);
        r.week = w === 'this' ? thisWk : addDays(mondayOf(today), 7); take(i, 2);
        if (i > 0 && t[i - 1] === 'later' && !used[i - 1]) used[i - 1] = true;
        continue;
      }
      if ((w === 'this' && (n1 === 'weekend')) || w === 'weekend') {
        const sat = addDays(mondayOf(today), 5); r.date = sat < today ? today : sat; take(i, w === 'this' ? 2 : 1); continue;
      }
      if ((w === 'next' || w === 'this') && n1 && DAYS[n1]) {
        r.date = w === 'next' ? addDays(mondayOf(today), 7 + DAYS[n1] - 1) : nextOn(DAYS[n1], today); take(i, 2); continue;
      }
      if (FULL.has(w) || (w === 'on' && n1 && FULL.has(n1))) {
        const k = w === 'on' ? i + 1 : i; r.date = nextOn(DAYS[t[k]], today); take(i, k - i + 1); continue;
      }
      if (w === 'in' && n1 && n2 && /^(\d+|a|one|two|three)$/.test(n1) && /^(days?|weeks?)$/.test(n2)) {
        const n = { a: 1, one: 1, two: 2, three: 3 }[n1] || +n1;
        r.date = addDays(today, n2.startsWith('week') ? n * 7 : n); take(i, 3); continue;
      }
      {
        let k = i; if (w === 'on' && n1) k = i + 1;
        const x = t[k];
        if ((m = x && x.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/))) {
          const s = mkDate(+m[1], +m[2], m[3] ? +m[3] : 0);
          if (s) { r.date = s; take(i, k - i + 1); continue; }
        }
        // 7 dec / 7th of december
        if ((m = x && x.match(/^(\d{1,2})(st|nd|rd|th)?$/))) {
          let j = k + 1; if (t[j] === 'of') j++;
          if (t[j] && MONTHS[t[j]]) { const s = mkDate(+m[1], MONTHS[t[j]]); if (s) { r.date = s; take(i, j - i + 1); continue; } }
        }
        // dec 7
        if (x && MONTHS[x] && t[k + 1] && (m = t[k + 1].match(/^(\d{1,2})(st|nd|rd|th)?$/))) {
          const s = mkDate(+m[1], MONTHS[x]); if (s) { r.date = s; take(i, k - i + 2); continue; }
        }
        // the 15th / 15th
        let j = k; if (t[j] === 'the') j++;
        if ((m = t[j] && t[j].match(/^(\d{1,2})(st|nd|rd|th)$/)) && +m[1] <= 31) {
          const s = nextDom(+m[1]); if (s) { r.date = s; take(i, j - i + 1); continue; }
        }
      }
    }
    // Pass 2: short day names only where context says it's a day ("gym mon 18:00", "call bob sat", not "buy sun cream")
    for (let i = 0; i < t.length; i++) {
      if (used[i]) continue;
      let k = i; if (t[i] === 'on' || t[i] === 'by') k = i + 1;
      const w = t[k]; if (!w || used[k] || !DAYS[w] || FULL.has(w)) continue;
      const after = k + 1 >= t.length || used[k + 1];
      if (after) { r.date = nextOn(DAYS[w], today); take(i, k - i + 1); }
    }

    // Combine
    if (r.repeat) {
      r.week = null;
      if (r.repeat._dow) { if (!r.date || weekday(r.date) !== r.repeat._dow) r.date = nextOn(r.repeat._dow, r.date || today); delete r.repeat._dow; }
      else if (r.repeat.type === 'weekdays') { if (!r.date || !r.repeat.days.includes(weekday(r.date))) { const from = r.date || today; for (let k = 0; k < 7; k++) { const s = addDays(from, k); if (r.repeat.days.includes(weekday(s))) { r.date = s; break; } } } }
      else if (r.repeat.type === 'monthly' && r.repeat.day && !r.date) r.date = nextDom(r.repeat.day) || today;
      if (!r.date) r.date = today;
      if (r.repeat.type === 'monthly' && !r.repeat.day) r.repeat.day = +r.date.slice(8);
    }
    if (r.date) r.week = null;
    if (r.start != null && !r.date && !r.week) r.date = r.start > nowMin ? today : addDays(today, 1);
    if (r.deadline && !r.date && !r.week && !r.repeat) r.date = r.deadline < today ? today : r.deadline; // "essay due fri" sits on Friday until you plan it earlier

    // Title: what's left, minus dangling joiners at either end
    let words = raw.filter((_, i) => !used[i]);
    while (words.length && TRAIL.has(norm(words[words.length - 1]))) words.pop();
    while (words.length > 1 && /^(on|at|by)$/.test(norm(words[0]))) words.shift();
    const title = words.join(' ').replace(/[\s,;:–-]+$/, '').trim();
    return {
      title, date: r.date, week: r.week,
      start: r.start == null ? null : fromMin(r.start),
      duration: r.duration, repeat: r.repeat,
      priority: r.priority || 'medium', priorityGiven: !!r.priority,
      deadline: r.deadline, evening: !!(r.evening && r.start == null && !r.repeat),
    };
  }

  return { pad, ymd, toDate, addDays, weekday, mondayOf, dim, ddmm, fmtDay, toMin, fromMin, fmtDur, ordinal, occursOn, nextOccurrence, repeatLabel, parse, DAY_SHORT, DAY_LONG, MONTH_LONG };
})();

/* ---------- Vasek app ----------
   Data (private to the signed-in viewer, synced by the artifact's db):
   data/users/<uid>/planner            { schema:1, settings:{ reviewTime:"21:00" } }
   data/users/<uid>/planner/tasks/<id> { title, notes, date:"YYYY-MM-DD"|null, week:"YYYY-MM-DD"(Monday)|null,
       start:"HH:MM"|null, duration:minutes|null, repeat:null|{type:"daily"|"weekly"|"weekdays"|"monthly", days?:[1-7], day?:1-31},
       priority:"high"|"medium"|"low", subtasks:[{id,text,done}], done, doneAt, doneDates:{date:true}, overrides:{date:{start,duration}},
       deadline:"YYYY-MM-DD"|null (due date, separate from the planned day), evening:true|false (untimed, for this evening),
       createdAt, updatedAt }
   data/users/<uid>/planner/habits/<id>   { name, color, icon, order, doneDates:{date:true}, createdAt, updatedAt }
   data/users/<uid>/planner/routines/<id> { name, steps:[{id,text}], start:"HH:MM"|null, duration|null, color, icon, order, createdAt, updatedAt }
       A routine is a saved checklist (e.g. "Morning routine": shower, creatine, skincare). Adding it to a day makes one task with those steps. */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const todayStr = () => V.ymd(new Date());
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const newId = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const isTouch = window.matchMedia && matchMedia('(pointer: coarse)').matches;
const snap15 = m => Math.round(m / 15) * 15;
const MINH = 22; // smallest block height on the timeline (px)
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const I = {
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  rep: '<svg class="i" viewBox="0 0 24 24"><path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h16"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/></svg>',
  list: '<svg class="i" viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/></svg>',
  note: '<svg class="i" viewBox="0 0 24 24"><path d="M6 4h12v16H6zM9 9h6M9 13h6M9 17h3"/></svg>',
  cal: '<svg class="i" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  clock: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>',
  flag: '<svg class="i" viewBox="0 0 24 24"><path d="M6 21V4h11l-2 4 2 4H6"/></svg>',
  chev: '<svg class="i" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
  left: '<svg class="i" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  up: '<svg class="i" viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg>',
  x: '<svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  ok: '<svg class="i" viewBox="0 0 24 24" style="width:14px;height:14px"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  due: '<svg class="i" viewBox="0 0 24 24"><path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/></svg>',
  moon: '<svg class="i" viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg>',
  search: '<svg class="i" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
};

/* Task colours (bright enough to read as solid slabs on the dark ground) and icons, picked from the title unless chosen */
const COLORS = { peri: '#8FA3FF', sky: '#5EC4FF', mint: '#4FE0A8', sage: '#B9DD6A', butter: '#FFD35C', peach: '#FF8F5C', rose: '#FF7DB2', lav: '#B996FF' };
const ICONS = {
  gym: 'M6 7v10M18 7v10M3 9.5v5M21 9.5v5M6 12h12',
  move: 'M3 12h4l3 7 4-14 3 7h4',
  food: 'M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 21V3c-2.2 0-3.5 2.5-3.5 6S15 13 17 13',
  shop: 'M5 8h14l-1.2 12H6.2L5 8zM9 8V6.5a3 3 0 0 1 6 0V8',
  study: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5',
  work: 'M4 6h16v10H4zM2 19h20',
  social: 'M4 5h16v11H10l-6 4z',
  home: 'M4 11l8-7 8 7v9H4zM10 20v-5h4v5',
  rest: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  health: 'M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z',
  money: 'M3 7h18v10H3zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM6.5 12h.01M17.5 12h.01',
  travel: 'M3 12.5l18-8-6.5 16-2.8-6.2z',
  music: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3zM20 16a3 3 0 1 1-3-3 3 3 0 0 1 3 3z',
  spark: 'M12 3v5M12 16v5M3 12h5M16 12h5M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18',
};
const CAT = [
  ['gym', 'mint', 'gym workout lift lifting weights upper lower legs push pull chest arms back abs'],
  ['move', 'mint', 'run running jog walk swim cycle bike football sport yoga stretch tennis hike exercise climb'],
  ['food', 'peach', 'cook cooking dinner lunch breakfast eat meal spaghetti pasta food bake recipe snack brunch'],
  ['shop', 'butter', 'buy shop shopping groceries grocery order jeans clothes jacket return'],
  ['study', 'peri', 'study read reading math maths revise revision homework essay lecture class exam assignment learn seminar notes coursework'],
  ['work', 'sky', 'work code coding email emails project report cv apply application job shift'],
  ['social', 'lav', 'call meet friend friends party mum dad mom text date family birthday visit'],
  ['home', 'sage', 'clean tidy laundry wash chores hoover dishes bins cleaning room'],
  ['rest', 'lav', 'sleep nap bed rest relax meditate'],
  ['health', 'rose', 'doctor dentist gp pharmacy appointment medicine skincare shower physio water drink creatine vitamin vitamins supplement supplements protein'],
  ['money', 'butter', 'pay rent bill bills bank budget money invoice'],
  ['travel', 'sky', 'train bus travel flight trip drive uber station airport'],
  ['music', 'rose', 'music guitar piano practice sing band'],
].map(([i, c, w]) => [i, c, new Set(w.split(' '))]);
function look(t) {
  let icon = ICONS[t.icon] ? t.icon : null, color = COLORS[t.color] ? t.color : null;
  if (!icon || !color) {
    const words = String(t.title || '').toLowerCase().split(/[^a-z]+/);
    const hit = CAT.find(c => words.some(w => c[2].has(w))) || ['spark', 'peri'];
    icon = icon || hit[0]; color = color || hit[1];
  }
  return { icon, key: color, c: COLORS[color] };
}
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const tone = c => `--tc:${c};--tb:${rgba(c, .16)};--tl:${rgba(c, .55)}`;
const ico = k => `<svg class="i" viewBox="0 0 24 24"><path d="${ICONS[k] || ICONS.spark}"/></svg>`;
/* Today's timeline fits the screen: it shows only the waking hours (07:00–23:00 by default, stretched to
   include any task and the current time) and scales them to the space available, so the whole day is
   visible without scrolling (Google Calendar's "hide morning and night", fit-to-screen scaling). */
const TL = { a: 420, b: 1380, ppm: 0.6 }; // visible range in minutes, pixels per minute
const MINPPM = 0.36; // below this (about 22px an hour) the timeline scrolls instead of shrinking further
const Y = m => (m - TL.a) * TL.ppm;
window.__vasekTL = TL; // read by the automated layout tests
window.__vasekT = { get S() { return S; }, sound: k => soundPlay(k), stop: () => soundStop(true), useCtx: x => { ac = x; } }; // and by the sound tests

const S = {
  tasks: new Map(), habits: new Map(), focus: null, fphase: null, fdraft: null, flog: null, hdOpen: false, habitsLoaded: false, settingsLoaded: false, settings: { reviewTime: '21:00', focusWork: 25, focusBreak: 5, remindLead: 10, dayStart: '07:00', dayEnd: '23:00' }, unsOpen: false, hAdd: false, hdOpen: false, routines: new Map(), year: new Date().getFullYear(), q: '',
  view: 'day', day: todayStr(), week: null, month: todayStr().slice(0, 7),
  status: 'loading', loaded: false, confirmed: false, dragging: false, noClick: 0,
  sheet: null, reviewDue: false, wasAfter: null, opened: false, hiddenAt: 0, rvPick: null, rvYm: null, qa: null, ndOpen: false, lastKey: null, lastToday: todayStr(),
};
let F = null; // form draft

/* ---------- storage ---------- */
const store = { tasks: null, planner: null, habits: null, routines: null, focus: null, flog: null, dl: null };
const NOTE = {
  loading: 'Loading your planner…',
  slow: 'Still connecting to your saved tasks…',
  stale: "Can't reach your saved tasks right now, so this may be out of date.",
  nodb: "Vasek can't reach your saved tasks here. Open it from claude.ai or the Claude app while signed in.",
  error: 'Lost the connection to your saved tasks. Close and reopen Vasek to reconnect.',
};
function setStatus(s) {
  S.status = s;
  $('#note').textContent = NOTE[s] || '';
  const off = s === 'nodb' || s === 'error';
  $('#qain').disabled = off;
  renderPreview();
}
async function connect() {
  const C = window.claude;
  if (!C || typeof C.use !== 'function') return setStatus('nodb');
  let db = null, user = null, uid = null;
  try { [db, user] = await Promise.all([C.use('db'), C.use('user')]); } catch (_) {}
  C.use('downloads').then(d => { store.dl = d; }, () => {}); // ready before a tap, so Export saves straight from the click
  if (!db || !user) return setStatus('nodb');
  try { uid = await user.id(); } catch (_) {}
  if (!uid) return setStatus('nodb');
  try {
    store.planner = db.doc('data/users/' + uid + '/planner'); store.tasks = store.planner.collection('tasks');
    store.habits = store.planner.collection('habits'); store.routines = store.planner.collection('routines'); store.focus = db.doc('data/users/' + uid + '/focus'); store.flog = db.doc('data/users/' + uid + '/focuslog');
  }
  catch (_) { return setStatus('nodb'); }
  renderPreview();
  const timer = setTimeout(() => { if (!S.confirmed) setStatus(S.loaded ? 'stale' : 'slow'); }, 10000);
  store.tasks.onSnapshot(snap => {
    const m = new Map();
    for (const d of snap.docs) { const x = d.data(); if (x) m.set(d.id, Object.assign({}, x, { id: d.id })); }
    S.tasks = m; S.loaded = true;
    if (!snap.metadata.fromCache) { S.confirmed = true; clearTimeout(timer); }
    if (S.confirmed || S.status === 'loading') setStatus(S.confirmed ? 'ready' : S.status);
    scheduleRender();
    if (!S.opened) { S.opened = true; S.wasAfter = afterReview(); maybeReview(true); setTimeout(maybeHabits, 400); setTimeout(checkReminders, 1500); } // "the next time I open the app"
  }, () => { clearTimeout(timer); setStatus('error'); });
  store.planner.onSnapshot(snap => {
    const x = snap.data();
    if (x && x.settings) { S.settings = Object.assign({ reviewTime: '21:00', focusWork: 25, focusBreak: 5, remindLead: 10, dayStart: '07:00', dayEnd: '23:00' }, x.settings); if (S.settings.theme) applyTheme(S.settings.theme); }
    if (!snap.metadata.fromCache || x) { if (!S.settingsLoaded) { S.settingsLoaded = true; setTimeout(maybeHabits, 400); } }
  }, () => {});
  store.habits.onSnapshot(snap => {
    const m = new Map();
    for (const d of snap.docs) { const x = d.data(); if (x) m.set(d.id, Object.assign({}, x, { id: d.id })); }
    S.habits = m; S.habitsLoaded = true; scheduleRender();
    if (S.opened) setTimeout(maybeHabits, 400);
  }, () => {});
  store.routines.onSnapshot(snap => {
    const m = new Map();
    for (const d of snap.docs) { const x = d.data(); if (x) m.set(d.id, Object.assign({}, x, { id: d.id })); }
    S.routines = m; scheduleRender(); if (S.sheet === 'routines') renderSheet();
  }, () => {});
  store.flog.onSnapshot(snap => { const x = snap.data(); S.flog = x && x.days ? { days: x.days, tags: x.tags || {} } : S.flog; if (S.view === 'focus') scheduleRender(); }, () => {});
  store.focus.onSnapshot(snap => { // a focus session started on one device shows on the other
    const x = snap.data();
    S.focus = x && x.startedAt ? Object.assign({}, x) : null;
    const st = fstate(S.focus); S.fphase = st ? st.phase : null;
    if (S.view === 'focus') scheduleRender();
    fUpdate();
  }, () => {});
}
const queues = new Map();
function queue(key, fn) {
  const p = (queues.get(key) || Promise.resolve()).then(async () => {
    try { await fn(); }
    catch (e) {
      if (e && e.code === 'unavailable') { await sleep(400 + Math.random() * 800); try { await fn(); return; } catch (e2) { e = e2; } }
      toast(e && e.code === 'quota_exceeded' ? 'Your storage is full. Delete some old tasks to add more.' : "Couldn't save that change. Check your connection and try again.");
    }
  });
  queues.set(key, p);
  return p;
}
function body(t) {
  return {
    title: t.title || 'Untitled', notes: t.notes || '', date: t.date || null, week: t.week || null,
    start: t.start || null, duration: t.duration || null, repeat: t.repeat || null, priority: t.priority || 'medium',
    subtasks: (t.subtasks || []).map(s => ({ id: s.id, text: s.text, done: !!s.done })),
    done: !!t.done, doneAt: t.doneAt || null, doneDates: t.doneDates || {}, overrides: t.overrides || {},
    color: COLORS[t.color] ? t.color : null, icon: ICONS[t.icon] ? t.icon : null,
    deadline: /^\d{4}-\d{2}-\d{2}$/.test(t.deadline || '') ? t.deadline : null, evening: !!(t.evening && !t.start),
    createdAt: t.createdAt || Date.now(), updatedAt: Date.now(),
  };
}
function putTask(t) {
  const b = body(t);
  S.tasks.set(t.id, Object.assign({}, b, { id: t.id }));
  scheduleRender();
  if (store.tasks) queue(t.id, () => store.tasks.doc(t.id).set(b));
}
function removeTask(id) {
  S.tasks.delete(id);
  scheduleRender();
  if (store.tasks) queue(id, () => store.tasks.doc(id).delete());
}
function saveSettings() {
  if (store.planner) queue('planner', () => store.planner.set({ schema: 1, settings: S.settings }));
}
function putHabit(x) {
  const b = { name: x.name || 'Habit', color: COLORS[x.color] ? x.color : null, icon: ICONS[x.icon] ? x.icon : null,
    order: x.order || Date.now(), doneDates: x.doneDates || {}, createdAt: x.createdAt || Date.now(), updatedAt: Date.now() };
  S.habits.set(x.id, Object.assign({}, b, { id: x.id }));
  scheduleRender();
  if (store.habits) queue('h' + x.id, () => store.habits.doc(x.id).set(b));
}
function removeHabit(id) {
  S.habits.delete(id); scheduleRender();
  if (store.habits) queue('h' + id, () => store.habits.doc(id).delete());
}
function putRoutine(x) {
  const b = { name: String(x.name || 'Routine').trim() || 'Routine', steps: (x.steps || []).filter(st => st && st.text).map(st => ({ id: st.id || newId(), text: String(st.text) })),
    start: x.start || null, duration: x.duration || null, color: COLORS[x.color] ? x.color : null, icon: ICONS[x.icon] ? x.icon : null,
    order: x.order || Date.now(), createdAt: x.createdAt || Date.now(), updatedAt: Date.now() };
  S.routines.set(x.id, Object.assign({}, b, { id: x.id }));
  scheduleRender();
  if (store.routines) queue('r' + x.id, () => store.routines.doc(x.id).set(b));
}
function removeRoutine(id) {
  S.routines.delete(id); scheduleRender();
  if (store.routines) queue('r' + id, () => store.routines.doc(id).delete());
}
function saveFocus() {
  const f = S.focus ? clone(S.focus) : null;
  if (store.focus) queue('focus', () => f ? store.focus.set(f) : store.focus.delete());
}

/* ---------- task helpers ---------- */
const isDone = (t, d) => t.repeat ? !!(t.doneDates && t.doneDates[d]) : !!t.done;
function occ(t, d) {
  const ov = t.repeat && d && t.overrides && t.overrides[d];
  return { t, d, start: ov && ov.start !== undefined ? ov.start : t.start, dur: (ov && ov.duration) || t.duration, done: isDone(t, d) };
}
const RANK = { high: 0, medium: 1, low: 2 };
const byOrder = (a, b) => (a.start ? 0 : 1) - (b.start ? 0 : 1) || (a.start && b.start ? a.start.localeCompare(b.start) : 0) ||
  (a.done - b.done) || (RANK[a.t.priority] ?? 1) - (RANK[b.t.priority] ?? 1) || (a.t.createdAt || 0) - (b.t.createdAt || 0);
function itemsOn(d) {
  const out = [];
  for (const t of S.tasks.values()) if (V.occursOn(t, d)) out.push(occ(t, d));
  return out.sort(byOrder);
}
const doneToday = t => t.done && t.doneAt && V.ymd(new Date(t.doneAt)) === todayStr();
const loose = f => [...S.tasks.values()].filter(t => !t.date && !t.repeat && f(t) && (!t.done || doneToday(t))).map(t => occ(t, null)).sort(byOrder);
const trayFor = mon => loose(t => t.week === mon);
const noDate = () => loose(t => !t.week);
// "This week": Monday to Sunday, except that on a Sunday it means the week starting tomorrow
const curWeek = () => { const td = todayStr(); return V.weekday(td) === 7 ? V.addDays(td, 1) : V.mondayOf(td); };
const trayWeek = curWeek;
function whenLabel(date, week) {
  const td = todayStr();
  if (date) return date === td ? 'Today' : date === V.addDays(td, 1) ? 'Tomorrow' : V.fmtDay(date);
  if (week) return week === curWeek() ? 'This week' : 'Week of ' + V.ddmm(week);
  return 'No date';
}
/* ---------- deadlines ----------
   A deadline is when something is due; the planned day is when you'll do it (Things 3 / Todoist idea).
   Countdowns stay calm: a missed deadline just says "Was due Mon", never red. */
const dayDiff = (a, b) => Math.round((V.toDate(b) - V.toDate(a)) / 864e5);
const shortDay = d => { const n = dayDiff(todayStr(), d); return n >= 0 && n < 7 ? V.DAY_SHORT[V.weekday(d)] : V.DAY_SHORT[V.weekday(d)] + ' ' + V.ddmm(d); };
function dueText(dl) {
  const n = dayDiff(todayStr(), dl);
  return n < 0 ? 'Was due ' + shortDay(dl) : n === 0 ? 'Due today' : n === 1 ? 'Due tomorrow' : 'Due ' + shortDay(dl) + ', in ' + n + ' days';
}
function dueSoon() {
  const td = todayStr();
  return [...S.tasks.values()].filter(t => t.deadline && !t.repeat && !t.done && t.deadline >= V.addDays(td, -3) && t.deadline <= V.addDays(td, 30))
    .sort((a, b) => a.deadline.localeCompare(b.deadline) || (RANK[a.priority] ?? 1) - (RANK[b.priority] ?? 1));
}
function dueTile(t) {
  const n = dayDiff(todayStr(), t.deadline), L = look(t);
  const big = n < 0 ? '–' : n === 0 ? '!' : n, small = n < 0 ? 'Was due ' + shortDay(t.deadline) : n === 0 ? 'Due today' : n === 1 ? 'day left' : 'days left';
  return `<button class="due${n <= 1 ? ' hot' : ''}${n < 0 ? ' gone' : ''}" data-act="edit" data-id="${esc(t.id)}" style="${tone(L.c)}"><b class="num">${big}</b><span class="dt"><span class="dl">${small}</span><span class="dn">${esc(t.title)}</span></span></button>`;
}
function deadlinesBlock() {
  const L = dueSoon(); if (!L.length) return '';
  return `<div class="dues"><div class="hab-h"><h2>Deadlines <span class="n">${L.length}</span></h2></div><div class="due-l">${L.map(dueTile).join('')}</div></div>`;
}
// Rough finish time for today: timed tasks stay put, untimed tasks with a length fill the free gaps (Llama Life's "end time")
function eta() {
  const n = nowMin(), items = itemsOn(todayStr()).filter(o => !o.done);
  let left = 0, last = n, rem = 0; const busy = [];
  for (const o of items) {
    if (o.start) { const s = V.toMin(o.start), e = Math.min(1440, s + (o.dur || 30)); if (e > n) { left += e - Math.max(s, n); last = Math.max(last, e); busy.push([s, e]); } }
    else if (o.dur) rem += o.dur;
  }
  left += rem; if (!left) return null;
  let t = n, fin = last;
  for (const [s, e] of busy.sort((a, b) => a[0] - b[0])) { if (rem > 0 && s > t) { const use = Math.min(s - t, rem); rem -= use; if (!rem) fin = Math.max(fin, t + use); } t = Math.max(t, e); }
  if (rem > 0) fin = Math.max(fin, t) + rem;
  return { left, fin: Math.ceil(fin / 5) * 5 };
}
function toggleDone(id, d) {
  const t0 = S.tasks.get(id); if (!t0) return;
  const t = clone(t0);
  if (t.repeat) { t.doneDates = t.doneDates || {}; if (t.doneDates[d]) delete t.doneDates[d]; else t.doneDates[d] = true; }
  else { t.done = !t.done; t.doneAt = t.done ? Date.now() : null; }
  if (isDone(t, d)) { S.pop = id + '|' + (d || ''); clearTimeout(S.popT); S.popT = setTimeout(() => { S.pop = null; }, 700); }
  putTask(t);
}
function setTime(id, d, startMin, dur) {
  const t0 = S.tasks.get(id); if (!t0) return;
  const t = clone(t0), st = V.fromMin(startMin);
  if (t.repeat) { t.overrides = t.overrides || {}; t.overrides[d] = { start: st, duration: dur || null }; }
  else Object.assign(t, { date: d, week: null, start: st, duration: dur || null });
  putTask(t);
}

/* ---------- rows ---------- */
function rowHTML(o, opt = {}) {
  const t = o.t, bits = [];
  if (t.priority === 'high') bits.push('<span><i class="dot"></i>High</span>');
  if (o.start && opt.time !== false) bits.push(`<span class="num">${o.start}${o.dur ? '–' + V.fromMin(Math.min(1440, V.toMin(o.start) + o.dur)) : ''}</span>`);
  else if (o.dur) bits.push(`<span class="num">${V.fmtDur(o.dur)}</span>`);
  if (opt.tag) bits.push(`<span class="tag">${esc(opt.tag)}</span>`);
  if (t.evening && !o.start && !opt.noEve) bits.push(`<span>${I.moon}Evening</span>`);
  if (t.deadline && !o.done) bits.push(`<span class="dmeta">${I.due}${esc(dueText(t.deadline))}</span>`);
  if (t.repeat) bits.push(`<span>${I.rep}${esc(V.repeatLabel(t.repeat, t.date))}</span>`);
  if (t.subtasks && t.subtasks.length) bits.push(`<span class="num">${I.list}${t.subtasks.filter(s => s.done).length}/${t.subtasks.length}</span>`);
  if (t.notes) bits.push(`<span aria-label="Has notes">${I.note}</span>`);
  const L = look(t), pop = S.pop === t.id + '|' + (o.d || '') ? ' pop' : '';
  return `<div class="row${o.done ? ' done' : ''}${pop}" data-id="${esc(t.id)}" data-date="${o.d || ''}"${opt.drag ? ' data-drag="place"' : ''} style="${tone(L.c)}">` +
    `<span class="cap" data-act="edit" aria-hidden="true">${ico(L.icon)}</span>` +
    `<button class="rt" data-act="edit"><span class="ti">${esc(t.title)}</span>${bits.length ? `<span class="meta">${bits.join('')}</span>` : ''}</button>` +
    `<button class="tick" data-act="tick" aria-label="${o.done ? 'Mark not done' : 'Mark done'}"><i>${I.check}</i></button></div>`;
}

/* ---------- Today / day view ---------- */
function layout(L) {
  L.sort((a, b) => a.s - b.s || b.ve - a.ve);
  let group = [], end = -1;
  const flush = () => {
    const cols = [];
    for (const x of group) { let k = cols.findIndex(e => e <= x.s); if (k < 0) { k = cols.length; cols.push(0); } cols[k] = x.ve; x.col = k; }
    group.forEach(x => { x.ncol = cols.length; });
    group = [];
  };
  for (const x of L) { if (group.length && x.s >= end) flush(); group.push(x); end = Math.max(end, x.ve); }
  if (group.length) flush();
  return L;
}
const isWide = () => !!(window.matchMedia && matchMedia('(min-width: 900px)').matches);
function dayRange(d, timed) {
  let a = V.toMin(S.settings.dayStart || '07:00'), b = V.toMin(S.settings.dayEnd || '23:00');
  if (!(b > a)) { a = 420; b = 1380; }
  for (const x of timed) { a = Math.min(a, Math.floor(x.s / 60) * 60); b = Math.max(b, Math.ceil(x.e / 60) * 60); }
  if (d === todayStr()) { const n = nowMin(); a = Math.min(a, Math.floor(n / 60) * 60); b = Math.max(b, Math.ceil((n + 1) / 60) * 60); }
  return [Math.max(0, a), Math.min(1440, b)];
}
// Free stretches of an hour or more between timed tasks (from now on, for today), like Structured's "free time".
function freeGaps(d, timed) {
  const td = todayStr(); if (d < td) return [];
  let from = d === td ? Math.max(TL.a, Math.ceil(nowMin() / 5) * 5) : TL.a;
  const busy = timed.filter(x => !x.o.done || x.e > from).map(x => [x.s, x.e]).sort((p, q) => p[0] - q[0]), out = [];
  for (const [s, e] of busy) { if (s - from >= 60) out.push([from, s]); from = Math.max(from, e); }
  if (TL.b - from >= 60) out.push([from, TL.b]);
  return out;
}
// One line above the timeline: what's happening now and what's next (Tiimo's "right now").
function nowNext(d, timed) {
  if (d !== todayStr()) return '';
  const n = nowMin(), live = timed.filter(x => !x.o.done);
  const cur = live.find(x => x.s <= n && x.e > n), nxt = live.filter(x => x.s > n).sort((p, q) => p.s - q.s)[0];
  const bit = (lbl, x, rest, pct) => { const L = look(x.o.t); return `<button class="nnb${pct != null ? ' live' : ''}" data-act="edit" data-id="${esc(x.o.t.id)}" data-date="${d}" style="${tone(L.c)}${pct != null ? ';--p:' + pct + '%' : ''}"><span class="nl">${lbl}</span>${ico(L.icon)}<b>${esc(x.o.t.title)}</b><span class="num">${rest}</span></button>`; };
  let h = '';
  if (cur) { const left = cur.e - n; h += bit('Now', cur, `<em>${left < 60 ? left + ' min' : V.fmtDur(left)} left</em>${isWide() ? ' · until ' + V.fromMin(cur.e) : ''}`, Math.round((n - cur.s) / Math.max(1, cur.e - cur.s) * 100)); }
  if (nxt && (!cur || isWide())) { const m = nxt.s - n; h += bit('Next', nxt, (isWide() ? V.fromMin(nxt.s) + ' · ' : '') + 'in ' + (m < 60 ? m + ' min' : V.fmtDur(Math.round(m / 5) * 5))); }
  if (!h) h = '<span class="nnb quiet"><span class="nl">Next</span>Nothing else with a time today</span>';
  if (!isWide()) h += dueSoon().slice(0, 4).map(dueTile).join('');
  return `<div class="nn">${h}</div>`;
}
function dayHTML() {
  const d = S.day, td = todayStr(), items = itemsOn(d);
  const timed0 = items.filter(o => o.start).map(o => { const s = V.toMin(o.start), e = Math.min(1440, s + (o.dur || 30)); return { o, s, e }; });
  [TL.a, TL.b] = dayRange(d, timed0);
  const timed = layout(timed0.map(x => Object.assign(x, { ve: Math.max(x.e, x.s + (MINH - 3) / TL.ppm) })));
  const untimed = items.filter(o => !o.start), tray = trayFor(V.mondayOf(d)), nd = noDate(), nm = nowMin();
  const hrPx = 60 * TL.ppm, every = hrPx < 30 ? 2 : 1;
  const wide = isWide();
  let h = '<section class="day">' + stripHTML() + (wide ? '' : `<div class="hstrip">${habitChips(d)}</div>`) + `<div class="tlcol">${nowNext(d, timed)}` +
    `<div class="tlwrap" id="tlwrap" data-keep><div class="tl${hrPx < 40 ? ' tight' : ''}" id="tl" style="height:${Math.round((TL.b - TL.a) * TL.ppm)}px">`;
  const near = m => d === td && Math.abs(Y(m) - Y(nm)) < 16; // the "now" badge sits there instead
  for (let m = TL.a; m <= TL.b; m += 60) h += `<div class="hr${(m / 60) % every || near(m) ? ' nol' : ''}${m === TL.b ? ' end' : ''}" style="top:${Y(m)}px"><span>${V.pad(m / 60 % 24)}:00</span></div>`;
  for (const [a, b] of freeGaps(d, timed)) if ((b - a) * TL.ppm >= 26) h += `<div class="gap" style="top:${Y(a)}px;height:${(b - a) * TL.ppm}px"><span>Free · ${V.fmtDur(b - a)}</span></div>`;
  for (const x of timed) {
    const o = x.o, t = o.t, L = look(t), ht = Math.max(MINH, (x.e - x.s) * TL.ppm);
    const tm = o.start + (o.dur ? '–' + V.fromMin(x.e) : '');
    const past = d < td || (d === td && x.e <= nm);
    const pop = S.pop === t.id + '|' + d ? ' pop' : '', sz = ht < 31 ? ' xs' : ht < 52 ? ' sm' : '';
    const live = d === td && !o.done && x.s <= nm && x.e > nm, pct = live ? Math.round((nm - x.s) / Math.max(1, x.e - x.s) * 100) : 0;
    const steps = t.subtasks && t.subtasks.length ? ` · ${t.subtasks.filter(z => z.done).length}/${t.subtasks.length}` : '';
    h += `<div class="blk${o.done ? ' done' : ''}${past ? ' past' : ''}${live ? ' live' : ''}${x.ncol > 1 ? ' cols' : ''}${sz}${pop}" data-id="${esc(t.id)}" data-date="${d}" data-drag="move" data-s="${x.s}" data-dur="${o.dur || ''}" style="top:${Y(x.s)}px;height:${ht}px;--c:${x.col};--n:${x.ncol};${tone(L.c)}${live ? ';--p:' + pct + '%' : ''}" title="${esc(t.title)} · ${tm}">` +
      `<span class="cap" data-act="edit" aria-hidden="true">${ico(L.icon)}</span>` +
      `<div class="bt" data-act="edit" role="button" tabindex="0"><span class="ti">${esc(t.title)}</span><span class="tm">${tm}${steps}${t.priority === 'high' ? ' · High' : ''}${t.deadline && !o.done ? ' · ' + esc(dueText(t.deadline)) : ''}</span></div>` +
      `<button class="tick" data-act="tick" aria-label="${o.done ? 'Mark not done' : 'Mark done'}"><i>${I.check}</i></button>` +
      `<div class="rz" data-drag="resize" data-act="edit" title="Drag to change length"></div></div>`;
  }
  if (d === td) h += `<div class="now" id="nowl" style="top:${Y(nm)}px"><b>${V.fromMin(nm)}</b></div>`;
  h += '</div></div></div>';
  const n = untimed.length + tray.length, left = untimed.concat(tray).filter(o => !o.done).length;
  h += `<aside class="uns${S.unsOpen ? ' open' : ''}" id="uns" data-keep>${wide ? deadlinesBlock() + habitsBlock(d) + routineChips(d) : ''}` +
    `<button class="uns-h" data-act="uns" aria-expanded="${S.unsOpen}"><h2>${d === td ? 'Unscheduled today' : 'Unscheduled'} <span class="n">${!n ? '' : left ? left : '<span class="alld">' + CHECK + 'all done</span>'}</span></h2>${I.chev}</button><div class="uns-b" data-keep>`;
  if (!n) h += '<p class="empty">Nothing waiting. Tasks for this day without a time show up here.</p>';
  const eve = untimed.filter(o => o.t.evening), day = untimed.filter(o => !o.t.evening);
  h += day.map(o => rowHTML(o, { drag: true })).join('');
  if (eve.length) h += `<h3 class="eveh">${I.moon}This evening <span class="n">${eve.length}</span></h3>` + eve.map(o => rowHTML(o, { drag: true, noEve: true })).join('');
  h += tray.map(o => rowHTML(o, { drag: true, tag: whenLabel(null, o.t.week) })).join('');
  if (n) h += `<p class="hint">${isTouch ? 'Press and hold a task, then drag it onto the timeline.' : 'Drag a task onto the timeline to give it a time.'}</p>`;
  if (nd.length) h += `<details class="nd"${S.ndOpen ? ' open' : ''}><summary>${I.chev}No date <span class="n">${nd.length}</span></summary>${nd.map(o => rowHTML(o, { drag: true })).join('')}</details>`;
  return h + '</div></aside></section>';
}
// After drawing Today, measure the space and rescale so the visible hours fill it exactly.
function fitDay() {
  const w = $('#tlwrap'); if (!w || S.view !== 'day') return false;
  const want = Math.min(2.4, Math.max(MINPPM, (w.clientHeight - 22) / Math.max(60, TL.b - TL.a)));
  if (Math.abs(want - TL.ppm) < 0.004) return false;
  TL.ppm = want; return true;
}
/* ---------- habits ----------
   Daily habits sit at the top of Today until ticked, then tuck away. The first time Vasek opens each day,
   any habits not yet ticked pop up so they can be ticked straight away. */
function streaks(x, td) {
  const dd = x.doneDates || {};
  let cur = 0, d = dd[td] ? td : V.addDays(td, -1); // today not ticked yet doesn't break the streak
  while (dd[d]) { cur++; d = V.addDays(d, -1); }
  let best = 0, run = 0, prev = null;
  for (const k of Object.keys(dd).filter(k => dd[k] && k <= td).sort()) { run = prev && V.addDays(prev, 1) === k ? run + 1 : 1; best = Math.max(best, run); prev = k; }
  return { cur, best };
}
const days = n => n + ' day' + (n === 1 ? '' : 's');
function streakText(s) { return s.cur ? days(s.cur) + ' in a row · best ' + s.best : s.best ? 'Best ' + days(s.best) : 'New habit'; }
const habitList = () => [...S.habits.values()].sort((a, b) => (a.order || 0) - (b.order || 0));
const CHECK = '<svg class="i" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function habitRow(x, d, act) {
  const L = look({ title: x.name, color: x.color, icon: x.icon }), on = !!(x.doneDates || {})[d];
  return `<div class="row hrow${on ? ' done' : ''}" data-hid="${esc(x.id)}" style="${tone(L.c)}"><span class="cap">${ico(L.icon)}</span>` +
    `<span class="rt"><span class="ti">${esc(x.name)}</span><span class="meta"><span>${streakText(streaks(x, todayStr()))}</span></span></span>` +
    `<button class="tick" data-act="${act}" aria-label="${on ? 'Untick ' : 'Tick '}${esc(x.name)}"${d > todayStr() ? ' disabled' : ''}><i>${I.check}</i></button></div>`;
}
// Habits as one row of tap-to-tick chips (phone: under the week strip; laptop: top of the side panel).
function habitChips(d) {
  const list = habitList(), open = list.filter(x => !(x.doneDates || {})[d]), done = list.filter(x => (x.doneDates || {})[d]);
  const td = todayStr(), off = d > td ? ' disabled' : '';
  const chip = (x, on) => { const L = look({ title: x.name, color: x.color, icon: x.icon }), st = streaks(x, td);
    return `<button class="hb${on ? ' on' : ''}" data-act="habit" data-hid="${esc(x.id)}" style="${tone(L.c)}" aria-label="${on ? 'Untick ' : 'Tick '}${esc(x.name)}"${off}><span class="cap">${on ? CHECK : ico(L.icon)}</span><span class="hbt"><b>${esc(x.name)}</b><small>${st.cur ? '🔥 ' + days(st.cur) : st.best ? 'Best ' + days(st.best) : 'New'}</small></span></button>`; };
  let h = '<div class="hbs" role="group" aria-label="Habits">';
  h += open.map(x => chip(x, false)).join('');
  if (list.length && !open.length) h += `<span class="hdone">${CHECK}All habits done</span>`;
  if (done.length) h += S.hdOpen ? done.map(x => chip(x, true)).join('') + '<button class="hb mini" data-act="hd">Hide</button>' : `<button class="hb mini" data-act="hd" aria-label="Show ticked habits">${CHECK}${done.length}</button>`;
  h += S.hAdd ? '<span class="hadd"><input id="h-inline" placeholder="Daily habit, e.g. drink creatine" aria-label="Add a daily habit" enterkeyhint="done"><button class="pill" data-act="h-inline">Add</button></span>'
    : `<button class="hb mini hplus" data-act="h-new" aria-label="Add a daily habit">+${list.length ? '' : ' Daily habit'}</button>`;
  return h + '</div>';
}
function habitsBlock(d) {
  const list = habitList(), done = list.filter(x => (x.doneDates || {})[d]).length;
  return `<div class="hab"><div class="hab-h"><h2>Habits${list.length ? ` <span class="n">${done}/${list.length}</span>` : ''}</h2>${list.length ? '<button class="lnk" data-act="habits">Edit</button>' : ''}</div>${habitChips(d)}</div>`;
}
function toggleHabit(id, d, el) {
  const x0 = S.habits.get(id); if (!x0 || d > todayStr()) return;
  const x = clone(x0); x.doneDates = x.doneDates || {};
  const ticking = !x.doneDates[d];
  if (ticking) x.doneDates[d] = true; else delete x.doneDates[d];
  if (ticking && el) { el.classList.add('done', 'pop', 'leave'); setTimeout(() => putHabit(x), 420); } // tick, then slide away
  else putHabit(x);
}
function addHabitNamed(v) {
  v = (v || '').trim(); if (!v) return false;
  putHabit({ id: newId(), name: v, order: Date.now() });
  toast('Habit added: ' + v + ' · every day');
  return true;
}
function habitsSheetHTML() {
  let h = `<div class="sh-h"><h2 id="shTitle">Edit habits</h2>${xBtn}</div><p class="sub">Habits repeat every day. Rename or delete them here.</p>`;
  h += habitList().map(x => { const L = look({ title: x.name, color: x.color, icon: x.icon });
    return `<div class="row hrow" data-hid="${esc(x.id)}" style="${tone(L.c)}"><span class="cap">${ico(L.icon)}</span>` +
      `<input class="hin" data-hid="${esc(x.id)}" value="${esc(x.name)}" aria-label="Habit name"><button class="x" data-act="h-del" aria-label="Delete habit">${I.x}</button></div>`; }).join('');
  h += '<div class="sub-in"><input id="h-new" placeholder="New habit, e.g. drink water" aria-label="New habit" enterkeyhint="done"><button class="btn" data-act="h-add">Add</button></div>';
  return h + '<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="close">Done</button></div>';
}
function addHabit() { const el = $('#h-new'); if (addHabitNamed(el && el.value)) { renderSheet(); const n = $('#h-new'); if (n) n.focus(); } }
// The daily pop-up: today's unticked habits, once per day (remembered across devices)
function habitsTodayHTML() {
  const td = todayStr(), open = habitList().filter(x => !(x.doneDates || {})[td]);
  let h = `<div class="sh-h"><h2 id="shTitle">Today's habits</h2>${xBtn}</div>`;
  if (!open.length) return h + `<div class="alldone"><b>All done</b>Nice. See you tomorrow.</div><div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="close">Close</button></div>`;
  h += '<p class="sub">Tick what you’ve done. The rest stay on Today.</p>' + open.map(x => habitRow(x, td, 'habit')).join('');
  return h + '<div class="sh-f"><span class="sp"></span><button class="btn" data-act="close">Later</button></div>';
}
function maybeHabits() {
  const td = todayStr();
  if (S.habitsChecked || !S.loaded || !S.habitsLoaded || !S.settingsLoaded || S.sheet || S.dragging) return;
  S.habitsChecked = true; // only when the app opens (or a new day starts), not after adding a habit
  if (S.settings.habitsPrompted === td) return;
  if (!habitList().some(x => !(x.doneDates || {})[td])) return;
  S.settings.habitsPrompted = td; saveSettings();
  openSheet('habits-today');
}

/* ---------- focus timer (its own tab; a task is optional) ----------
   A session is { id, label, taskId, work, brk (minutes), startedAt, pausedAt, mode:"timer"|"flow", round, long }.
   Where it is (focus, break, done) is worked out from the clock, so it stays right if the phone sleeps and shows the
   same on every device. Copied from the popular timers: long breaks every 4 sessions and auto-start (Pomofocus),
   a stopwatch with a break sized to the work (the Flowtime technique), ambient sounds and tags (Forest), a daily goal
   and per-subject totals (YPT and study timers), a full-screen clock, and a countdown in the window title. */
const FICON = 'data:image/jpeg;base64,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'; // the user's own focus picture
const PLAY = '<svg class="i" viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z"/></svg>';
let ac = null;
function audio() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (_) { ac = null; } return ac; }
function chime(kind) { // soft bell: three rising notes after focus, two falling after a break
  const c = audio();
  if (c) (kind === 'work' ? [659.3, 784, 1046.5] : [784, 523.3]).forEach((f, i) => {
    const t0 = c.currentTime + i * 0.3, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.16, t0 + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.6);
    o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + 1.7);
  });
  try { if (navigator.vibrate) navigator.vibrate([120, 80, 120]); } catch (_) {}
}
const LAP = 25 * 60000; // the stopwatch ring fills once every 25 minutes
const flowBreak = m => m <= 25 ? 5 : m <= 50 ? 8 : m <= 90 ? 10 : 15; // Flowtime: a break sized to the work
function fstate(f, now = Date.now()) {
  if (!f) return null;
  const t = (f.pausedAt || now) - f.startedAt, w = f.work * 60000, b = f.brk * 60000;
  if (f.mode === 'flow') return { phase: 'work', flow: true, left: t, total: LAP, done: t };
  if (t < w) return { phase: 'work', left: w - t, total: w, done: t };
  if (t < w + b) return { phase: 'break', left: w + b - t, total: b, done: w };
  return { phase: 'done', left: 0, total: b, done: w };
}
const mmss = ms => { const s = Math.ceil(ms / 1000); return V.pad(Math.floor(s / 60)) + ':' + V.pad(s % 60); };
const hm = m => m < 60 ? m + ' min' : Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '');
const RING = 2 * Math.PI * 92;
const PRESETS = [[25, 5], [50, 10], [90, 20]];
const FSET = () => Object.assign({ focusLong: 15, focusEvery: 4, focusAuto: false, focusAwake: true, focusNotify: false, focusGoal: 120, focusSound: 'off', focusVol: 0.4 }, S.settings);
function draft() {
  if (!S.fdraft) S.fdraft = { label: '', taskId: null, work: S.settings.focusWork || 25, brk: S.settings.focusBreak || 5, next: newId(), mode: S.settings.focusMode === 'flow' ? 'flow' : 'timer' };
  return S.fdraft;
}
function newSession(src, round) {
  const o = FSET(), every = Math.max(2, o.focusEvery || 4), long = src.mode !== 'flow' && round % every === 0;
  return { label: (src.label || '').trim(), taskId: src.taskId || null, work: src.work, brk: long ? o.focusLong : src.brk, mode: src.mode === 'flow' ? 'flow' : 'timer', round, long, startedAt: Date.now(), pausedAt: null };
}
// focus log: { days: { "YYYY-MM-DD": { sessionId: minutes } } } — one entry per session, so two devices can't count it twice
function logFocus(f, mins) {
  if (!f || mins < 1) return;
  const td = todayStr(), days = clone((S.flog && S.flog.days) || {}), tags = clone((S.flog && S.flog.tags) || {}), sid = f.id || String(f.startedAt);
  days[td] = Object.assign({}, days[td], { [sid]: Math.round(mins) });
  for (const k of Object.keys(days)) if (k < V.addDays(td, -1100)) delete days[k]; // about 3 years
  if (f.label) tags[sid] = f.label.slice(0, 60);
  S.flog = { days, tags };
  if (store.flog) queue('flog', () => store.flog.set({ days, tags }));
}
function focusStats() {
  const td = todayStr(), mon = V.mondayOf(td), D = (S.flog && S.flog.days) || {}, T = (S.flog && S.flog.tags) || {};
  const t = Object.values(D[td] || {}), w = Object.keys(D).filter(k => k >= mon && k <= td).flatMap(k => Object.values(D[k]));
  const days = Array.from({ length: 7 }, (_, i) => { const d = V.addDays(mon, i); return { d, m: Object.values(D[d] || {}).reduce((a, b) => a + b, 0) }; });
  const by = {};
  for (const d of Object.keys(D)) if (d >= mon && d <= td) for (const [id, m] of Object.entries(D[d])) { const k = T[id] || 'No label'; by[k] = (by[k] || 0) + m; }
  const recent = [...new Set(Object.entries(T).reverse().map(x => x[1]))].slice(0, 6);
  return { n: t.length, mins: t.reduce((a, b) => a + b, 0), week: w.reduce((a, b) => a + b, 0), days, by: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 5), recent };
}

/* ambient sounds, made live by the browser (no files): rain, waves, fire, brown noise */
const SOUNDS = [['off', 'Off'], ['rain', 'Rain'], ['waves', 'Waves'], ['fire', 'Fire'], ['brown', 'Brown noise']];
const SND = { kind: null, nodes: [], timers: [], master: null };
/* Each sound is a long, seamless loop (the end blended into the start, so there's no click when it repeats), made once
   and then played by the browser's audio engine with no timers, so it keeps sounding smooth when Vasek is in the background. */
const SBUF = {};
function loopBuf(c, key, secs, fill) {
  if (SBUF[key] && SBUF[key].sampleRate === c.sampleRate) return SBUF[key];
  const sr = c.sampleRate, n = Math.floor(sr * secs), x = Math.floor(sr * 0.75), buf = c.createBuffer(2, n - x, sr);
  for (let ch = 0; ch < 2; ch++) {
    const t = new Float32Array(n); fill(t, sr, ch);
    let rms = 0, pk = 0; for (let i = 0; i < n; i++) { rms += t[i] * t[i]; if (Math.abs(t[i]) > pk) pk = Math.abs(t[i]); } rms = Math.sqrt(rms / n) || 1;
    const out = buf.getChannelData(ch), k = Math.min(0.2 / rms, 0.45 / (pk || 1)); // same loudness for all, but sparse crackles never get blown up
    for (let i = 0; i < n - x; i++) out[i] = t[i] * k;
    for (let i = 0; i < x; i++) { const f = i / x; out[i] = (t[i] * Math.sqrt(f) + t[n - x + i] * Math.sqrt(1 - f)) * k; } // equal-power blend
  }
  return (SBUF[key] = buf);
}
const fillWhite = t => { for (let i = 0; i < t.length; i++) t[i] = Math.random() * 2 - 1; };
const fillPink = t => { let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0; for (let i = 0; i < t.length; i++) { const w = Math.random() * 2 - 1;
  b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
  t[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926; } };
const fillBrown = t => { let v = 0; for (let i = 0; i < t.length; i++) { v = v * 0.998 + (Math.random() * 2 - 1) * 0.04; t[i] = v; } };
function fillDrops(t, sr) { // rain on a window: lots of tiny soft ticks plus the odd "plip"
  const n = t.length;
  for (let k = 0, cnt = Math.floor(n / sr * 150); k < cnt; k++) {
    const at = Math.floor(Math.random() * n), big = Math.random() < 0.05, len = Math.floor(sr * (big ? 0.018 : 0.005 + Math.random() * 0.007)), amp = (big ? 0.3 : 0.14) * (0.5 + Math.random() * 0.5);
    const fq = 1800 + Math.random() * 3500;
    for (let i = 0; i < len && at + i < n; i++) { const e = Math.exp(-i / (len * 0.25)); t[at + i] += amp * e * (big ? Math.sin(2 * Math.PI * fq * (1 - i / len * 0.3) * i / sr) : Math.random() * 2 - 1); }
  }
}
function fillCrackle(t, sr) { // wood fire: clusters of short pops, a few big ones
  const n = t.length; let at = 0;
  while (at < n) {
    at += Math.floor(sr * (0.05 + -Math.log(Math.random()) * 0.22));
    for (let j = 0, m = 1 + Math.floor(Math.random() * 4); j < m; j++) {
      const p = at + Math.floor(Math.random() * sr * 0.06), len = Math.floor(sr * (0.002 + Math.random() * 0.012)), amp = Math.pow(Math.random(), 2.5) * 0.9 + 0.05;
      for (let i = 0; i < len && p + i < n; i++) t[p + i] += amp * Math.exp(-i / (len * 0.2)) * (Math.random() * 2 - 1);
    }
  }
}
function soundStop(fast) {
  const old = SND; SND.kind = null;
  const kill = () => { for (const n of old.nodes || []) { try { n.stop && n.stop(); } catch (_) {} try { n.disconnect(); } catch (_) {} } };
  if (old.master && ac && !fast) { try { old.master.gain.setTargetAtTime(0, ac.currentTime, 0.15); } catch (_) {} const nodes = old.nodes; setTimeout(() => { for (const n of nodes) { try { n.stop && n.stop(); } catch (_) {} try { n.disconnect(); } catch (_) {} } }, 900); }
  else kill();
  SND.nodes = []; SND.master = null;
}
const volGain = v => 0.32 * v * v; // the slider follows how loud it sounds, not raw power: the low end is really quiet
function soundPlay(kind) {
  if (SND.kind === kind) { if (SND.master && ac) SND.master.gain.setTargetAtTime(volGain(FSET().focusVol), ac.currentTime, 0.1); return; }
  soundStop(); if (!kind || kind === 'off') return;
  const c = audio(); if (!c) return;
  const master = c.createGain(), lim = c.createDynamicsCompressor(); master.gain.value = 0; // a limiter so a loud crackle can never distort
  lim.threshold.value = -18; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.002; lim.release.value = 0.15;
  master.connect(lim); lim.connect(c.destination);
  master.gain.setTargetAtTime(volGain(FSET().focusVol), c.currentTime, 0.6); // gentle fade in
  SND.master = master; SND.kind = kind; SND.nodes = [master, lim];
  const loop = (buf, ...chain) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.loopEnd = buf.duration; let n = s; for (const x of chain) { n.connect(x); n = x; } n.connect(master); s.start(0, Math.random() * buf.duration); SND.nodes.push(s, ...chain); return s; };
  const filt = (type, f, q = 0.7) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };
  const gain = v => { const g = c.createGain(); g.gain.value = v; return g; };
  const lfo = (hz, depth, param) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = hz; g.gain.value = depth; o.connect(g); g.connect(param); o.start(); SND.nodes.push(o, g); };
  if (kind === 'brown') loop(loopBuf(c, 'brown', 14, fillBrown), filt('lowpass', 420), filt('highpass', 30), gain(1));
  if (kind === 'rain') {
    loop(loopBuf(c, 'pink', 12, fillPink), filt('highpass', 300), filt('lowpass', 3200), gain(0.75)); // the steady wash
    loop(loopBuf(c, 'drops', 11, fillDrops), filt('highpass', 900), filt('lowpass', 6500), gain(0.85)); // the patter
  }
  if (kind === 'waves') {
    const lp = filt('lowpass', 650), g = gain(0.55);
    loop(loopBuf(c, 'pink', 12, fillPink), lp, g);
    lfo(1 / 11, 480, lp.frequency); lfo(1 / 11, 0.42, g.gain); // a wave rolls in and out about every 11 seconds
    loop(loopBuf(c, 'brown', 14, fillBrown), filt('lowpass', 250), gain(0.5)); // the deep sea underneath
  }
  if (kind === 'fire') {
    loop(loopBuf(c, 'brown', 14, fillBrown), filt('lowpass', 300), gain(0.7)); // low roar
    const hiss = gain(0.12); loop(loopBuf(c, 'pink', 12, fillPink), filt('bandpass', 1400, 0.6), hiss); lfo(0.23, 0.06, hiss.gain); // flicker
    loop(loopBuf(c, 'crackle', 13, fillCrackle), filt('highpass', 700), filt('lowpass', 5500), gain(0.5)); // the crackles
  }
}
function soundSync() { // plays during the focus part only, never during breaks or pauses
  const f = S.focus, st = fstate(f), want = f && st && st.phase === 'work' && !f.pausedAt ? FSET().focusSound : 'off';
  if (S.fpreview) return;
  if ((want || 'off') !== (SND.kind || 'off')) soundPlay(want);
}
/* keep the screen on while a session runs (Wake Lock) */
let wake = null;
async function wakeSync() {
  const f = S.focus, st = fstate(f), want = FSET().focusAwake && f && st && st.phase !== 'done' && !f.pausedAt && document.visibilityState === 'visible';
  try {
    if (want && !wake && navigator.wakeLock) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); }
    if (!want && wake) { const w = wake; wake = null; await w.release(); }
  } catch (_) { wake = null; }
}
document.addEventListener('visibilitychange', () => { wake = null; wakeSync(); });
function notify(title, body) {
  if (!FSET().focusNotify || !('Notification' in window) || Notification.permission !== 'granted' || document.visibilityState === 'visible') return;
  const opts = { body, icon: 'icon-192.png', badge: 'icon-192.png', tag: 'vasek-focus' };
  try { if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.ready.then(r => r.showNotification(title, opts)).catch(() => {}); else new Notification(title, opts); } catch (_) {}
}
/* ---------- focus creatures ----------
   Forest grows a tree while you focus; Vasek raises a creature instead: a chonky cat with something odd about it
   (a third eye, horns, tentacles, a lion's mane...). It grows during the focus part of a session and moves into
   your den once a session reaches 10 minutes. Nothing dies if you stop early, it just stays smaller.
   Each creature comes from its session id, so the same session always makes the same creature on every device. */
function hash32(str) { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = hash32(seed); return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const FUR = [['ginger', '#F59A4C', '#C2611F', '#FFE4C6', 4], ['cream', '#F2D6AA', '#C49B66', '#FFF5E3', 1], ['smoke', '#9DA9C9', '#5F6B94', '#E6EAF6', 1],
  ['cosmic', '#B79BFF', '#7652D6', '#EFE7FF', 1], ['midnight', '#3D3754', '#211D35', '#7D76A3', 1], ['slime', '#8EE5BE', '#3FA47C', '#E2FFF2', 1]];
const TRAITS = ['eye3', 'horns', 'antenna', 'wings', 'tentacles', 'mane', 'spots', 'hat', 'blep', 'eyes4', 'stalks', 'legs', 'fishtail', 'tache'];
const TAILS = ['tentacles', 'fishtail'], EYES = ['eye3', 'eyes4', 'stalks'];
const NAME1 = ['Sir', 'Lord', 'Big', 'Little', 'Professor', 'Captain', 'Baron', 'Duchess', 'Mega', 'Saint', 'Doctor', 'Auntie'];
const NAME2 = ['Chonk', 'Biscuit', 'Gerald', 'Noodle', 'Meatball', 'Waffle', 'Pudding', 'Gremlin', 'Loaf', 'Bean', 'Nugget', 'Dumpling', 'Kevin', 'Mochi', 'Crumpet', 'Brian'];
const NAME3 = ['the Yawning', 'of Reading', 'the Eternal', 'Jr.', 'the Unbothered', 'III', 'the Round', 'of the Void', 'the Sleepy', 'the Magnificent', 'the Damp', 'of Many Snacks'];
function beastOf(seed) {
  const r = rng(seed), pick = a => a[Math.floor(r() * a.length)];
  let x = r() * FUR.reduce((a, f) => a + f[4], 0), fur = FUR[0];
  for (const f of FUR) if ((x -= f[4]) < 0) { fur = f; break; }
  const traits = [pick(TRAITS)], clash = (a, b) => a === b || (TAILS.includes(a) && TAILS.includes(b)) || (EYES.includes(a) && EYES.includes(b));
  for (const chance of [0.8, 0.3]) if (r() < chance) { const t = pick(TRAITS); if (!traits.some(x => clash(x, t))) traits.push(t); }
  return { seed: String(seed), fur, traits, open: r() < 0.5, name: pick(NAME1) + ' ' + pick(NAME2) + ' ' + pick(NAME3) };
}
function beastSVG(b, cls = '') {
  const [kind, c, st, belly] = b.fur, has = t => b.traits.includes(t), dark = kind === 'midnight';
  const eye = dark ? '#FFD45C' : '#2A1714', ink = dark ? '#E9E4FF' : '#3A1E16', pink = '#F29AA6';
  let back = '', top = '', face = '';
  if (has('wings')) back += `<g class="tr"><path d="M26 72C6 56 2 38 9 30c3 11 8 14 12 10 0 11 4 15 9 17z" fill="${st}"/><path d="M94 72c20-16 24-34 17-42-3 11-8 14-12 10 0 11-4 15-9 17z" fill="${st}"/></g>`;
  if (has('mane')) { let m = ''; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; m += `<circle cx="${(60 + 37 * Math.cos(a)).toFixed(1)}" cy="${(70 + 33 * Math.sin(a)).toFixed(1)}" r="11" fill="${st}"/>`; } back += `<g class="tr">${m}</g>`; }
  back += has('tentacles')
    ? `<g class="tr" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round"><path d="M100 100c16 2 20-12 12-18"/><path d="M102 106c18 8 24-8 16-12"/><path d="M94 111c10 12 24 8 20 0"/></g>`
    : has('fishtail') ? `<g class="tr"><path d="M100 100c10-2 14-8 14-14" fill="none" stroke="${c}" stroke-width="8" stroke-linecap="round"/><path d="M112 88l8-14-2 13 2 13z" fill="${st}"/></g>`
    : `<path d="M97 101c21-1 22-27 7-31" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round"/><path d="M110 82l7-3M109 92l7 1" stroke="${st}" stroke-width="3" stroke-linecap="round"/>`;
  if (has('horns')) top += `<g class="tr" fill="#F4E3C3"><path d="M43 48c-7-10 0-20 4-22-1 8 2 14 6 18z"/><path d="M77 48c7-10 0-20-4-22 1 8-2 14-6 18z"/></g>`;
  if (has('antenna')) top += `<g class="tr"><path d="M60 47c-5-12 3-20 6-25" fill="none" stroke="${st}" stroke-width="2.5" stroke-linecap="round"/><circle class="glow" cx="66" cy="21" r="5.5" fill="#FFD25A"/></g>`;
  if (has('stalks')) top += `<g class="tr"><path d="M50 50c-6-12-10-20-12-30M70 50c6-12 10-20 12-30" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round"/><circle cx="38" cy="18" r="7" fill="#FFF8EE"/><circle cx="82" cy="18" r="7" fill="#FFF8EE"/><circle cx="39" cy="19" r="3" fill="${eye}"/><circle cx="81" cy="19" r="3" fill="${eye}"/></g>`;
  if (has('hat')) top += `<g class="tr"><path d="M47 47L60 13l13 34z" fill="#FF6FA8"/><path d="M51 37h18M55 27h10" stroke="#FFD25A" stroke-width="2.5"/><circle cx="60" cy="13" r="4.5" fill="#FFD25A"/></g>`;
  const eyePair = b.open
    ? `<circle cx="47" cy="66" r="6" fill="#FFF8EE"/><circle cx="73" cy="66" r="6" fill="#FFF8EE"/><ellipse cx="47" cy="66.5" rx="2.2" ry="4.6" fill="${eye}"/><ellipse cx="73" cy="66.5" rx="2.2" ry="4.6" fill="${eye}"/>`
    : `<path d="M41 67q6-6 12 0M67 67q6-6 12 0" fill="none" stroke="${dark ? eye : ink}" stroke-width="3" stroke-linecap="round"/>`;
  face += eyePair;
  if (has('eye3')) face += `<g class="tr"><circle cx="60" cy="57" r="5.5" fill="#FFF8EE"/><ellipse cx="60" cy="57.5" rx="2" ry="4" fill="${eye}"/></g>`;
  if (has('eyes4')) face += `<g class="tr"><circle cx="45" cy="56" r="3.6" fill="#FFF8EE"/><circle cx="75" cy="56" r="3.6" fill="#FFF8EE"/><circle cx="45" cy="56.4" r="1.7" fill="${eye}"/><circle cx="75" cy="56.4" r="1.7" fill="${eye}"/></g>`;
  const legs = has('legs') ? `<g class="tr" fill="${belly}"><ellipse cx="24" cy="110" rx="6" ry="4"/><ellipse cx="34" cy="114" rx="6" ry="4"/><ellipse cx="96" cy="110" rx="6" ry="4"/><ellipse cx="86" cy="114" rx="6" ry="4"/><ellipse cx="60" cy="116" rx="6" ry="4"/></g>` : '';
  const tache = has('tache') ? `<path class="tr" d="M60 76c-6-4-14-4-19 2 5-2 10-1 13 2 3 1 5 0 6-4 1 4 3 5 6 4 3-3 8-4 13-2-5-6-13-6-19-2z" fill="${dark ? '#E9E4FF' : '#3A1E16'}"/>` : '';
  const spots = has('spots') ? `<g class="tr" fill="${st}" opacity=".7"><circle cx="33" cy="90" r="4.5"/><circle cx="88" cy="96" r="3.5"/><circle cx="38" cy="78" r="2.8"/><circle cx="84" cy="82" r="4"/><circle cx="27" cy="99" r="2.5"/></g>` : '';
  return `<svg class="beast ${cls}" viewBox="0 0 120 124" aria-hidden="true"><g class="bd">${back}` +
    `<path d="M13 106C6 80 20 48 60 46c40 2 54 34 47 60-5 13-89 13-94 0z" fill="${c}"/>` +
    `<path d="M29 61l5-33 20 19zM91 61l-5-33-20 19z" fill="${c}"/><path d="M34 53l2-17 11 11zM86 53l-2-17-11 11z" fill="${pink}" opacity=".85"/>${top}` +
    `<path d="M54 50q2.5 5 0 9.5M60 48.5v10.5M66 50q-2.5 5 0 9.5M22 84q8 1 13-3M21 94q8 1 12-2M98 84q-8 1-13-3M99 94q-8 1-12-2" fill="none" stroke="${st}" stroke-width="3" stroke-linecap="round"/>` +
    `<ellipse cx="60" cy="96" rx="33" ry="18" fill="${belly}"/>${spots}${legs}<ellipse cx="42" cy="113" rx="9" ry="5" fill="${belly}"/><ellipse cx="78" cy="113" rx="9" ry="5" fill="${belly}"/>` +
    `<ellipse cx="60" cy="77" rx="14" ry="9" fill="${belly}"/>${face}<path d="M56.5 72h7l-3.5 4z" fill="${pink}"/>${tache}` +
    `<path class="mc" d="M54 78q3 3 6 0q3 3 6 0" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>` +
    `<g class="mo"><ellipse cx="60" cy="82" rx="6.5" ry="5.8" fill="#4A1424"/><ellipse cx="60" cy="85" rx="4" ry="2.3" fill="${pink}"/></g>` +
    (has('blep') ? `<path class="tr" d="M58.3 79q1.7 6 3.4 0z" fill="${pink}"/>` : '') +
    `<path d="M41 75l-19-4M41 79l-20 1M79 75l19-4M79 79l20 1" stroke="${dark ? '#9C95C2' : '#FFF4E6'}" stroke-width="1.3" stroke-linecap="round" opacity=".85"/></g></svg>`;
}
// The den: every session of 10+ minutes in the focus log (bigger sessions, bigger creatures)
function den() {
  const D = (S.flog && S.flog.days) || {}, out = [];
  for (const day of Object.keys(D).sort().reverse()) for (const [id, m] of Object.entries(D[day])) if (m >= 10) out.push({ id, m, day });
  return out;
}
function denHTML() {
  const L = den();
  let h = `<div class="den"><div class="den-h"><h2>Your den</h2>${L.length ? `<span class="n">${L.length} ${L.length === 1 ? 'creature' : 'creatures'}</span>` : ''}</div>`;
  if (!L.length) return h + '<p class="empty">Finish a focus session of 10 minutes or more and its creature moves in here.</p></div>';
  h += '<div class="den-g">' + L.slice(0, 48).map(x => { const b = beastOf(x.id);
    return `<button class="dc ${x.m >= 50 ? 'z3' : x.m >= 25 ? 'z2' : 'z1'}" data-act="beast" data-seed="${esc(x.id)}" data-m="${x.m}" data-d="${x.day}" aria-label="${esc(b.name)}" title="${esc(b.name)}">${beastSVG(b)}</button>`; }).join('');
  return h + `</div>${L.length > 48 ? `<p class="empty">And ${L.length - 48} more, the den is getting crowded.</p>` : ''}</div>`;
}

function focusViewHTML() {
  const f = S.focus, st = fstate(f), d = draft(), o = FSET();
  const t = S.tasks.get(f ? f.taskId : d.taskId), label = f ? f.label : d.label, flow = f ? f.mode === 'flow' : d.mode === 'flow';
  const L = look(t || { title: label || 'focus study' }), brk = st && st.phase !== 'work', col = brk ? (f.long ? COLORS.sky : COLORS.mint) : L.c;
  const running = f && st && st.phase !== 'done' && !f.pausedAt;
  let h = `<section class="focusv${brk ? ' brk' : ''}${S.zen ? ' zen' : ''}" data-keep style="${tone(col)}"><div class="fx">`;
  const ring = (frac, time, mode) => `<div class="ring${running ? ' run' : ''}"><svg viewBox="0 0 220 220" aria-hidden="true">` +
    `<circle cx="110" cy="110" r="92" fill="none" stroke="color-mix(in srgb,var(--tc) 18%,transparent)" stroke-width="12"/>` +
    `<circle id="fring" cx="110" cy="110" r="92" fill="none" stroke="var(--tc)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${RING.toFixed(1)}" stroke-dashoffset="${(RING * (1 - frac)).toFixed(1)}" transform="rotate(-90 110 110)"/></svg>` +
    `<div class="tt"><div class="bw${bstate(st)}" id="bw" style="--g:${bgrow(st).toFixed(3)}">${beastSVG(beastOf(f ? f.id : d.next))}${f ? '' : '<i class="zz">z<b>z</b></i>'}</div><span id="ftime" class="num">${time}</span><small id="fmode">${mode}</small></div></div>`;
  const stepper = (k, name, val) => `<div class="step"><span>${name}</span><div class="line"><button class="ib sb" data-act="fo-step" data-k="${k}" data-v="-1" aria-label="Less ${name.toLowerCase()} time"${val <= 1 ? ' disabled' : ''}>−</button><b class="num">${val} min</b><button class="ib sb" data-act="fo-step" data-k="${k}" data-v="1" aria-label="More ${name.toLowerCase()} time">+</button></div></div>`;
  const taskDone = t && isDone(t, t.repeat ? todayStr() : null);
  const doneBtn = t && !taskDone ? '<button class="btn" data-act="fo-done">Mark task done</button>' : '';
  const every = Math.max(2, o.focusEvery || 4);
  const dots = (round, doneNow) => { const k = ((round - 1) % every) + (doneNow ? 1 : 0); return `<div class="fdots" aria-label="Session ${((round - 1) % every) + 1} of ${every} before a long break">${Array.from({ length: every }, (_, i) => `<i class="${i < k ? 'on' : ''}${i === ((round - 1) % every) && !doneNow ? ' cur' : ''}"></i>`).join('')}</div>`; };
  const zenBtn = `<button class="ib zbtn" data-act="fo-zen" aria-label="${S.zen ? 'Leave full screen' : 'Full screen'}" title="${S.zen ? 'Leave full screen' : 'Full screen'}"><svg class="i" viewBox="0 0 24 24">${S.zen ? '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>' : '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'}</svg></button>`;
  if (!f) {
    h += `<div class="seg fmode" role="group" aria-label="Timer or stopwatch"><button data-act="fo-mode" data-v="timer" aria-pressed="${!flow}">Timer</button><button data-act="fo-mode" data-v="flow" aria-pressed="${flow}">Stopwatch</button></div>`;
    h += `<div class="flabel"><input id="fo-label" value="${esc(label)}" placeholder="What are you focusing on? (optional)" aria-label="What are you focusing on (optional)">${d.taskId || label ? `<button class="x" data-act="fo-unlink" aria-label="Clear">${I.x}</button>` : ''}</div>`;
    const rec = focusStats().recent.filter(x => x !== label);
    if (rec.length) h += `<div class="frec">${rec.map(x => `<button class="chip" data-act="fo-tag" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>`;
    if (!flow) h += '<div class="seg fpre">' + PRESETS.map(([w, b]) => `<button data-act="fo-preset" data-w="${w}" data-b="${b}" aria-pressed="${d.work === w && d.brk === b}">${w} / ${b}</button>`).join('') + '</div>';
    h += ring(flow ? 0 : 1, flow ? '00:00' : V.pad(d.work) + ':00', flow ? 'Counts up' : 'Ready');
    h += flow ? '<p class="fmsg">Work until your focus fades, then tap “Take a break”. The break is sized to how long you worked: 5 min after up to 25, up to 15 min after 90+.</p>'
      : '<div class="steps">' + stepper('work', 'Focus', d.work) + stepper('brk', 'Break', d.brk) + '</div>';
    h += `<div class="fbtns"><button class="btn pri big" data-act="fo-start">${PLAY}${flow ? 'Start stopwatch' : 'Start focus'}</button></div>`;
  } else {
    if (label) h += `<div class="ftask" style="${tone(L.c)}">${t ? `<span class="cap">${ico(L.icon)}</span>` : ''}<b>${esc(label)}</b></div>`;
    if (st.phase === 'done') {
      h += ring(1, 'Done', 'Session complete') + (f.mode !== 'flow' ? dots(f.round || 1, true) : '') + `<p class="fmsg">Nice work: ${hm(Math.round(f.work))} of focus.</p>`;
      h += `<div class="fbtns">${doneBtn}<button class="btn pri" data-act="fo-again">${PLAY}Start another</button><button class="btn" data-act="fo-stop">Finish</button></div>`;
    } else {
      const frac = st.flow ? (st.done % LAP) / LAP : st.left / st.total;
      const mode = st.flow ? 'Stopwatch' : brk ? (f.long ? 'Long break' : 'Break') : 'Focus';
      h += ring(frac, mmss(st.flow ? st.done : st.left), mode + (f.pausedAt ? ' · paused' : '')) + (f.mode !== 'flow' ? dots(f.round || 1, brk) : '');
      if (brk) h += `<p class="fmsg">${f.long ? 'Long break. Get away from the screen for a bit: a walk, a snack, some water.' : 'Focus done. Stand up, stretch, get some water.'}</p>`;
      h += '<div class="fbtns">' + (f.pausedAt ? `<button class="btn pri" data-act="fo-resume">${PLAY}Resume</button>` : '<button class="btn pri" data-act="fo-pause">Pause</button>') +
        (st.flow ? '<button class="btn" data-act="fo-skip">Take a break</button>' : `<button class="btn" data-act="fo-skip">${brk ? 'End break' : 'Skip to break'}</button>`) +
        (!brk && !st.flow ? '<button class="btn" data-act="fo-plus">+5 min</button>' : '') + `${brk ? doneBtn : ''}<button class="btn del" data-act="fo-stop">Stop</button></div>`;
    }
  }
  // ambient sound
  h += `<div class="fsnd"><span class="lb">${ico('music')}Sound while focusing</span><div class="seg">${SOUNDS.map(([k, n]) => `<button data-act="fo-sound" data-v="${k}" aria-pressed="${(o.focusSound || 'off') === k}">${n}</button>`).join('')}</div>` +
    (o.focusSound && o.focusSound !== 'off' ? `<input type="range" id="fo-vol" min="0.02" max="1" step="0.02" value="${o.focusVol}" aria-label="Sound volume">` : '') + '</div>';
  const bn = beastOf(f ? f.id : d.next), short = !f && !flow && d.work < 10;
  h += `<p class="bname">${f ? (st.phase === 'work' ? 'Growing: ' : 'Raised: ') : 'Up next: '}<b>${esc(bn.name)}</b>${short ? '<br><span class="muted">Creatures only move into your den after 10+ minutes of focus.</span>' : ''}</p>`;
  const s = focusStats(), goal = o.focusGoal || 0, pct = goal ? Math.min(100, Math.round(s.mins / goal * 100)) : 0;
  h += `<div class="fstats"><div><b class="num">${s.n}</b><span>${s.n === 1 ? 'session' : 'sessions'} today</span></div><div><b class="num">${hm(s.mins)}</b><span>focused today</span></div><div><b class="num">${hm(s.week)}</b><span>this week</span></div></div>`;
  if (goal) h += `<div class="fgoal"><div class="fg-h"><span>Daily goal</span><b>${hm(s.mins)} of ${hm(goal)}${pct >= 100 ? ' ✓' : ''}</b></div><div class="fg-bar"><i style="width:${pct}%"></i></div></div>`;
  const mx = Math.max(30, ...s.days.map(x => x.m)), td = todayStr();
  h += `<div class="fweek"><div class="fw-b">${s.days.map(x => `<div class="fwd${x.d === td ? ' td' : ''}${x.d > td ? ' fut' : ''}" title="${V.fmtDay(x.d)}: ${hm(x.m)}"><i style="height:${Math.round(x.m / mx * 100)}%"></i><span>${V.DAY_SHORT[V.weekday(x.d)][0]}</span></div>`).join('')}</div>` +
    (s.by.length ? `<div class="fw-t">${s.by.map(([k, m]) => `<span><b>${esc(k)}</b> ${hm(m)}</span>`).join('')}</div>` : '') + '</div>';
  h += `<div class="fopts"><button class="btn" data-act="fo-opts">Timer settings</button></div>`;
  return h + denHTML() + '</div>' + zenBtn + '</section>';
}
function focusOptsHTML() {
  const o = FSET(), sw = (id, on, label, note) => `<label class="tog"><input type="checkbox" id="${id}"${on ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>${label}</b>${note ? `<small>${note}</small>` : ''}</span></label>`;
  const opt = (vals, cur, fmt) => vals.map(v => `<option value="${v}"${v === cur ? ' selected' : ''}>${fmt(v)}</option>`).join('');
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  return `<div class="sh-h"><h2 id="shTitle">Timer settings</h2>${xBtn}</div>` +
    `<div class="fld"><span class="lb">Long break</span><div class="line"><select class="sel" id="fs-long" aria-label="Long break length">${opt([10, 15, 20, 25, 30], o.focusLong, v => v + ' min')}</select><span style="color:var(--mut)">after every</span><select class="sel" id="fs-every" aria-label="Sessions before a long break">${opt([2, 3, 4, 5, 6], o.focusEvery, v => v + ' sessions')}</select></div>` +
    '<p class="note-s">The dots under the timer show where you are. Classic Pomodoro is a 15-minute break after 4 sessions.</p></div>' +
    `<div class="fld"><span class="lb">Daily focus goal</span><select class="sel" id="fs-goal" aria-label="Daily focus goal">${opt([0, 30, 60, 90, 120, 180, 240, 300], o.focusGoal, v => v ? hm(v) : 'No goal')}</select></div>` +
    '<div class="fld">' + sw('fs-auto', o.focusAuto, 'Start the next focus automatically', 'When a break ends, the next session begins by itself.') +
    sw('fs-awake', o.focusAwake, 'Keep the screen on', 'While a session runs and Vasek is open.') +
    sw('fs-notify', o.focusNotify && perm === 'granted', 'Notify me when focus or a break ends', perm === 'denied' ? 'Notifications are blocked for Vasek in your browser settings.' : perm === 'unsupported' ? 'This browser can’t show notifications.' : 'Shows when Vasek is open but in the background, e.g. on the laptop.') + '</div>' +
    `<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="close">Done</button></div>`;
}
// how big the creature is: it starts as a sleepy bean and reaches full size when the focus part ends
function bgrow(st) { return !st ? 0.62 : st.phase === 'work' ? 0.55 + 0.45 * Math.min(1, st.done / (st.flow ? LAP : st.total)) : 1; }
function bstate(st) { const g = bgrow(st); return (g >= 0.78 ? ' grown' : '') + (st && st.phase !== 'work' ? ' yawn' : '') + (!st ? ' idle' : ''); }
function fUpdate() {
  const f = S.focus, st = fstate(f), bar = $('#fbar'), onView = S.view === 'focus';
  if (st && S.fphase && st.phase !== S.fphase) { // the clock moved on: focus → break → done
    if (S.fphase === 'work') {
      chime('work'); logFocus(f, f.work);
      const msg = (f.work >= 10 ? beastOf(f.id).name + ' moved into your den. ' : 'Focus done. ') + 'Time for a ' + (f.long ? 'long ' : '') + f.brk + '-minute break.';
      toast(msg); notify('Focus done', msg);
      goalCheck();
    } else if (S.fphase === 'break') {
      chime('break'); notify('Break over', 'Ready for the next session?');
      if (FSET().focusAuto && st.phase === 'done' && Date.now() - (f.startedAt + (f.work + f.brk) * 60000) < 120000) { focusAct('fo-again'); return; }
      toast('Break over.');
    }
    S.fphase = st.phase;
    if (onView) render();
  }
  if (st && onView && st.phase !== 'done') {
    const tm = $('#ftime'), rg = $('#fring');
    if (tm) tm.textContent = mmss(st.flow ? st.done : st.left);
    if (rg) rg.setAttribute('stroke-dashoffset', (RING * (1 - (st.flow ? (st.done % LAP) / LAP : st.left / st.total))).toFixed(1));
    const bw = $('#bw'); if (bw) { bw.style.setProperty('--g', bgrow(st).toFixed(3)); bw.className = 'bw' + bstate(st); }
  }
  // countdown in the window title (laptop taskbar), like most web timers
  const ttl = st && st.phase !== 'done' ? `${mmss(st.flow ? st.done : st.left)} ${st.flow ? 'Stopwatch' : st.phase === 'work' ? 'Focus' : 'Break'}${f.pausedAt ? ' (paused)' : ''} · Vasek` : 'Vasek';
  if (document.title !== ttl) document.title = ttl;
  soundSync(); wakeSync();
  if (!bar) return;
  if (!st || onView) { bar.hidden = true; return; }
  const t = S.tasks.get(f.taskId), L = look(t || { title: f.label || 'study' }), col = st.phase === 'work' ? L.c : COLORS.mint;
  bar.hidden = false; bar.setAttribute('style', tone(col));
  bar.innerHTML = `<img class="fdot" src="${FICON}" alt=""><b>${st.flow ? 'Stopwatch' : st.phase === 'work' ? 'Focus' : st.phase === 'break' ? 'Break' : 'Focus done'}</b><span class="ft">${esc(f.label || '')}</span>` +
    `<span class="num">${st.phase === 'done' ? '' : mmss(st.flow ? st.done : st.left) + (f.pausedAt ? ' · paused' : '')}</span>`;
}
function goalCheck() {
  const g = FSET().focusGoal, s = focusStats(), td = todayStr();
  if (g && s.mins >= g && S.settings.goalHit !== td) { S.settings.goalHit = td; saveSettings(); setTimeout(() => toast('Daily focus goal reached: ' + hm(s.mins) + ' today.'), 2500); }
}
setInterval(fUpdate, 1000);
function focusOpen(taskId) { // from a task: link it, unless a session is already running
  if (!S.focus) { const t = S.tasks.get(taskId), d = draft(); d.taskId = taskId; d.label = t ? t.title : ''; }
  go('focus');
}
function focusAct(a, b) {
  const f = S.focus, now = Date.now(), d = draft();
  if (a === 'fo-step') {
    const k = b.dataset.k, n = +b.dataset.v, v = d[k], step = n > 0 ? (v < 10 ? 1 : 5) : (v <= 10 ? 1 : 5);
    d[k] = k === 'work' ? Math.max(1, Math.min(180, v + step * n)) : Math.max(1, Math.min(60, v + step * n));
    if (v > 10 && d[k] < 10 && n < 0) d[k] = 10; // 15 → 10, then minute by minute
    S.settings[k === 'work' ? 'focusWork' : 'focusBreak'] = d[k]; saveSettings();
  }
  if (a === 'fo-preset') { d.work = +b.dataset.w; d.brk = +b.dataset.b; S.settings.focusWork = d.work; S.settings.focusBreak = d.brk; saveSettings(); }
  if (a === 'fo-mode') { d.mode = b.dataset.v === 'flow' ? 'flow' : 'timer'; S.settings.focusMode = d.mode; saveSettings(); }
  if (a === 'fo-tag') { d.label = b.dataset.v; d.taskId = null; }
  if (a === 'fo-unlink') { d.taskId = null; d.label = ''; }
  if (a === 'fo-start' || a === 'fo-again') {
    audio(); // unlock sound on this tap so the chime can play later
    const src = a === 'fo-start' || !f ? d : { label: f.label, taskId: f.taskId, mode: f.flowed ? 'flow' : f.mode, work: f.origWork || d.work, brk: d.brk };
    S.focus = Object.assign(newSession(src, a === 'fo-again' && f ? (f.round || 1) + 1 : 1), { id: a === 'fo-start' ? d.next || newId() : newId() });
    S.focus.origWork = S.focus.work;
    d.next = newId();
    S.fphase = 'work'; saveFocus();
  }
  if (a === 'fo-pause' && f) { f.pausedAt = now; saveFocus(); }
  if (a === 'fo-resume' && f) { audio(); f.startedAt += now - f.pausedAt; f.pausedAt = null; saveFocus(); }
  if (a === 'fo-plus' && f) { f.work += 5; saveFocus(); toast('5 more minutes'); }
  if (a === 'fo-skip' && f) {
    const st = fstate(f);
    if (f.mode === 'flow') { // stopwatch → a break sized to the work (Flowtime)
      const mins = Math.max(1 / 60, st.done / 60000);
      f.mode = 'timer'; f.flowed = true; f.work = Math.round(mins * 100) / 100; f.brk = flowBreak(mins); f.startedAt = now - f.work * 60000; f.pausedAt = null;
      logFocus(f, mins); chime('work');
      toast((mins >= 10 ? beastOf(f.id).name + ' moved into your den. ' : '') + `You focused ${hm(Math.round(mins))}. Take ${f.brk} minutes.`); goalCheck();
    } else {
      if (st.phase === 'work') { logFocus(f, st.done / 60000); goalCheck(); }
      f.startedAt = now - (st.phase === 'work' ? f.work : f.work + f.brk) * 60000; f.pausedAt = null;
    }
    S.fphase = fstate(f).phase; saveFocus();
  }
  if (a === 'fo-stop' && f) {
    const st = fstate(f); if (st.phase === 'work') logFocus(f, st.done / 60000);
    d.label = f.label; d.taskId = f.taskId; S.focus = null; S.fphase = null; S.zen = false; saveFocus();
  }
  if (a === 'fo-done' && f) { const t = S.tasks.get(f.taskId), td = t && t.repeat ? todayStr() : null; if (t && !isDone(t, td)) toggleDone(t.id, td); toast('Marked done'); }
  if (a === 'fo-sound') {
    audio(); S.settings.focusSound = b.dataset.v; saveSettings();
    const live = S.focus && fstate(S.focus).phase === 'work' && !S.focus.pausedAt;
    if (!live && b.dataset.v !== 'off') { S.fpreview = true; soundPlay(b.dataset.v); clearTimeout(S.fpt); S.fpt = setTimeout(() => { S.fpreview = false; soundSync(); }, 4000); } // a 4-second taste
    else { S.fpreview = false; soundPlay(live ? b.dataset.v : 'off'); }
  }
  if (a === 'fo-zen') {
    S.zen = !S.zen; document.body.classList.toggle('zen', S.zen);
    try { if (S.zen && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); if (!S.zen && document.fullscreenElement) document.exitFullscreen(); } catch (_) {}
  }
  if (a === 'fo-opts') { openSheet('focusopts'); return; }
  render(); fUpdate();
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && S.zen) { S.zen = false; document.body.classList.remove('zen'); render(); } });

function initialScroll() {
  if (S.day === todayStr()) return Math.max(0, Y(nowMin() - 90));
  const f = itemsOn(S.day).find(o => o.start);
  return f ? Math.max(0, Y(V.toMin(f.start) - 45)) : 0;
}
function stripHTML() {
  const mon = V.mondayOf(S.day), td = todayStr();
  let h = '<div class="strip" role="group" aria-label="Days of this week">';
  for (let i = 0; i < 7; i++) {
    const d = V.addDays(mon, i), items = itemsOn(d);
    const dots = items.filter(o => !o.done).slice(0, 4).map(o => `<i style="background:${look(o.t).c}"></i>`).join('');
    h += `<button class="sd${d === S.day ? ' sel' : ''}${d === td ? ' td' : ''}" data-act="openday" data-d="${d}" aria-label="${V.DAY_LONG[i + 1]} ${V.ddmm(d)}, ${items.length} tasks"${d === S.day ? ' aria-current="date"' : ''}>` +
      `<span class="sdw">${'MTWTFSS'[i]}</span><span class="sdn">${+d.slice(8)}</span><span class="sdots">${dots}</span></button>`;
  }
  return h + '</div>';
}

/* ---------- Week ---------- */
function weekHTML() {
  const mon = S.week, td = todayStr(), tray = trayFor(mon), nd = noDate();
  let h = '<section class="week" data-keep>';
  if (tray.length) h += `<div class="sec"><h2>This week, no day yet <span class="n">${tray.length}</span></h2>${tray.map(o => rowHTML(o)).join('')}</div>`;
  h += '<div class="wgrid">';
  for (let i = 0; i < 7; i++) {
    const d = V.addDays(mon, i), items = itemsOn(d);
    h += `<div class="wday${d === td ? ' today' : ''}"><button class="wd-h" data-act="openday" data-d="${d}" aria-label="Open ${V.DAY_LONG[i + 1]} ${V.ddmm(d)}"><b>${V.DAY_SHORT[i + 1]}</b><span>${V.ddmm(d)}</span><em>${I.chev}</em></button>`;
    const dues = [...S.tasks.values()].filter(t => t.deadline === d && !t.done && !t.repeat && !items.some(o => o.t.id === t.id));
    h += items.length || dues.length ? items.map(o => rowHTML(o)).join('') + dues.map(t => rowHTML(occ(t, null), { tag: 'Deadline' })).join('') : '<p class="empty">Nothing planned</p>';
    h += '</div>';
  }
  h += '</div>';
  if (nd.length) h += `<details class="nd"${S.ndOpen ? ' open' : ''}><summary>${I.chev}No date <span class="n">${nd.length}</span></summary>${nd.map(o => rowHTML(o)).join('')}</details>`;
  return h + '</section>';
}

/* ---------- Month ---------- */
function monthHTML() {
  const [y, m] = S.month.split('-').map(Number), first = S.month + '-01', start = V.mondayOf(first), td = todayStr();
  const weeks = Math.ceil((V.weekday(first) - 1 + V.dim(y, m)) / 7);
  let h = '<section class="month" data-keep>' + mseg('month') + '<div class="mgrid">' + ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<div class="mh">${x}</div>`).join('');
  for (let i = 0; i < weeks * 7; i++) {
    const d = V.addDays(start, i), items = itemsOn(d), open = items.filter(o => !o.done).length;
    const ct = !items.length ? '<span class="ct none"></span>' : open ? `<span class="ct">${open}</span>` : `<span class="ct all">${I.ok}</span>`;
    const md = '<span class="mdots">' + items.filter(o => !o.done).slice(0, 4).map(o => `<i style="background:${look(o.t).c}"></i>`).join('') + '</span>';
    const due = [...S.tasks.values()].some(t => t.deadline === d && !t.done && !t.repeat);
    const lbl = `${V.fmtDay(d)}: ${items.length ? open + ' to do, ' + (items.length - open) + ' done' : 'no tasks'}${due ? ', a deadline' : ''}`;
    h += `<button class="mc${d.slice(0, 7) !== S.month ? ' out' : ''}${d === td ? ' today' : ''}${d < td ? ' past' : ''}" data-act="openday" data-d="${d}" aria-label="${lbl}"><span class="dn">${+d.slice(8)}</span>${ct}${md}${due ? `<span class="mdue">${I.due}</span>` : ''}</button>`;
  }
  return h + '</div></section>';
}

/* ---------- Year: a heatmap of what got done (TickTick's year view) ---------- */
function doneByDay() {
  const out = {}, add = d => { if (d) out[d] = (out[d] || 0) + 1; };
  for (const t of S.tasks.values()) {
    if (t.repeat) Object.keys(t.doneDates || {}).forEach(add);
    else if (t.done) add(t.date || (t.doneAt ? V.ymd(new Date(t.doneAt)) : null));
  }
  for (const x of S.habits.values()) Object.keys(x.doneDates || {}).forEach(add);
  return out;
}
function yearHTML() {
  const y = S.year, td = todayStr(), D = doneByDay(), lvl = n => !n ? 0 : n < 2 ? 1 : n < 4 ? 2 : n < 7 ? 3 : 4;
  let total = 0, best = null;
  for (const [d, n] of Object.entries(D)) if (d.startsWith(y + '-')) { total += n; if (!best || n > D[best]) best = d; }
  let h = `<section class="year" data-keep>${mseg('year')}<p class="ysum">${total ? `<b class="num">${total}</b> tasks and habits ticked in ${y}${best ? `. Best day: ${V.fmtDay(best)}, with ${D[best]}.` : '.'}` : `Nothing ticked in ${y} yet. Every task or habit you tick lights up its day here.`}</p><div class="ygrid">`;
  for (let m = 1; m <= 12; m++) {
    const first = y + '-' + V.pad(m) + '-01', off = V.weekday(first) - 1, n = V.dim(y, m);
    h += `<div class="ym"><button class="ymh" data-act="ymonth" data-v="${y}-${V.pad(m)}">${V.MONTH_LONG[m - 1].slice(0, 3)}</button><div class="ymg">` + '<i></i>'.repeat(off);
    for (let d = 1; d <= n; d++) { const ds = y + '-' + V.pad(m) + '-' + V.pad(d), c = D[ds] || 0;
      h += `<button class="yd l${lvl(c)}${ds === td ? ' td' : ''}${ds > td ? ' fut' : ''}" data-act="openday" data-d="${ds}" aria-label="${V.fmtDay(ds)}: ${c} done" title="${V.fmtDay(ds)}: ${c} done"></button>`; }
    h += '</div></div>';
  }
  return h + '</div><div class="ylegend"><span>Less</span><i class="yd l0"></i><i class="yd l1"></i><i class="yd l2"></i><i class="yd l3"></i><i class="yd l4"></i><span>More</span></div></section>';
}
const mseg = v => `<div class="seg mseg" role="group" aria-label="Month or year"><button data-act="mview" data-v="month" aria-pressed="${v === 'month'}">Month</button><button data-act="mview" data-v="year" aria-pressed="${v === 'year'}">Year</button></div>`;

/* ---------- search (TickTick's quick search) ---------- */
function searchHTML() {
  return `<div class="sh-h"><h2 id="shTitle">Search</h2>${xBtn}</div><div class="fld"><input class="tin" id="s-q" type="search" placeholder="Find a task, a note or a step" value="${esc(S.q || '')}" aria-label="Search your tasks" enterkeyhint="search"></div><div id="s-res">${searchResults()}</div>`;
}
function searchResults() {
  const raw = (S.q || '').trim(), q = raw.toLowerCase(), td = todayStr();
  if (!q) return '<p class="empty">Type part of a task’s name, a note or a step. Done and past tasks are included.</p>';
  const hits = [...S.tasks.values()].filter(t => [t.title, t.notes, ...(t.subtasks || []).map(x => x.text)].join('\n').toLowerCase().includes(q));
  if (!hits.length) return `<p class="empty">No tasks match “${esc(raw)}”. Try a shorter word.</p>`;
  const when = t => t.repeat ? (V.occursOn(t, td) ? td : V.nextOccurrence(t, td)) : t.date;
  const up = [], none = [], past = [];
  for (const t of hits) { const d = when(t); if (!t.repeat && t.done) past.push(t); else if (d && d < td) past.push(t); else if (d || t.week) up.push(t); else none.push(t); }
  up.sort((a, b) => (when(a) || a.week).localeCompare(when(b) || b.week));
  past.sort((a, b) => (when(b) || '').localeCompare(when(a) || ''));
  const grp = (title, L) => L.length ? `<h3 class="sgh">${title} <span class="n">${L.length}</span></h3>` + L.slice(0, 40).map(t => rowHTML(occ(t, t.repeat ? when(t) : null), { tag: whenLabel(t.repeat ? when(t) : t.date, t.week) })).join('') : '';
  return grp('Coming up', up) + grp('No date', none) + grp('Done or past', past);
}

/* ---------- header + render ---------- */
function renderHeader() {
  const td = todayStr(); let h1, sub, here, jl;
  if (S.view === 'day') {
    const d = S.day, rel = d === td ? 'Today' : d === V.addDays(td, 1) ? 'Tomorrow' : d === V.addDays(td, -1) ? 'Yesterday' : null;
    h1 = rel || V.DAY_LONG[V.weekday(d)]; sub = rel ? (isWide() ? V.DAY_LONG : V.DAY_SHORT)[V.weekday(d)] + ' ' + V.ddmm(d) : V.ddmm(d) + '/' + d.slice(0, 4);
    here = d === td; jl = 'Today';
  } else if (S.view === 'week') {
    const cur = curWeek(), w = S.week;
    h1 = w === cur ? 'This week' : w === V.addDays(cur, 7) ? 'Next week' : w === V.addDays(cur, -7) && w !== V.mondayOf(td) ? 'Last week' : 'Week of ' + V.ddmm(w);
    sub = V.ddmm(w) + ' – ' + V.ddmm(V.addDays(w, 6)); here = w === cur; jl = 'This week';
  } else if (S.view === 'focus') {
    const st = focusStats(); h1 = 'Focus'; sub = st.n ? `${st.n} session${st.n > 1 ? 's' : ''} · ${hm(st.mins)} today` : 'No sessions yet today'; here = true; jl = '';
  } else if (S.view === 'year') {
    h1 = String(S.year); sub = 'Every square is a day'; here = S.year === +td.slice(0, 4); jl = 'This year';
  } else {
    const [y, m] = S.month.split('-').map(Number);
    h1 = V.MONTH_LONG[m - 1]; sub = String(y); here = S.month === td.slice(0, 7); jl = 'This month';
  }
  $('#h1').textContent = h1; $('#sub').textContent = sub;
  const qi = $('#qain'), ph = isWide() ? 'Add a task… e.g. gym mon 18:00 1h every week' : 'Add a task…';
  if (qi && qi.placeholder !== ph) qi.placeholder = ph;
  document.querySelectorAll('.top [data-act=prev],.top [data-act=next]').forEach(b => { b.hidden = S.view === 'focus'; });
  const pg = $('#prog'); pg.innerHTML = '';
  if (S.view === 'day') {
    const items = itemsOn(S.day), n = items.length, k = items.filter(o => o.done).length;
    if (n) {
      const C = 2 * Math.PI * 6.5;
      pg.innerHTML = `<span class="pgi"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="none" stroke="var(--s3)" stroke-width="3"/><circle cx="8" cy="8" r="6.5" fill="none" stroke="var(--acc)" stroke-width="3" stroke-linecap="round" stroke-dasharray="${(C * k / n).toFixed(1)} ${C.toFixed(1)}"/></svg>${k}${isWide() ? ' of ' : '/'}${n} done</span>`;
    }
    const e = S.day === td && eta();
    if (e) pg.innerHTML += `<span class="eta" title="Time left on today's tasks, and roughly when you'll finish">${I.clock}${isWide() ? hm(e.left) + ' left, finish around ' : 'finish ~'}${e.fin >= 1440 ? 'after midnight' : V.fromMin(e.fin)}</span>`;
  }
  const j = $('#jump'); j.hidden = here; j.textContent = jl;
  document.querySelectorAll('[data-act=tab]').forEach(b => {
    if (b.dataset.v === S.view || (S.view === 'year' && b.dataset.v === 'month')) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
}
function render() {
  if (S.dragging) return;
  renderHeader();
  const main = $('#main'), key = S.view + (S.view === 'day' ? S.day : S.view === 'week' ? S.week : S.view === 'focus' ? '' : S.view === 'year' ? S.year : S.month);
  const keep = S.lastKey === key ? [...main.querySelectorAll('[data-keep]')].map(el => el.scrollTop) : null;
  const ae = document.activeElement, fid = ae && ae.id && main.contains(ae) && ae.tagName === 'INPUT' ? ae.id : null, fval = fid ? ae.value : ''; // keep typing focus across redraws
  main.innerHTML = S.view === 'day' ? dayHTML() : S.view === 'week' ? weekHTML() : S.view === 'focus' ? focusViewHTML() : S.view === 'year' ? yearHTML() : monthHTML();
  if (S.view === 'day' && fitDay()) main.innerHTML = dayHTML(); // second pass at the measured scale (same frame, no flicker)
  S.drawnAt = Date.now();
  if (fid) { const n = document.getElementById(fid); if (n) { n.value = fval; n.focus(); } }
  const els = [...main.querySelectorAll('[data-keep]')];
  if (keep) els.forEach((el, i) => { if (keep[i] != null) el.scrollTop = keep[i]; });
  else if (S.view === 'day') $('#tlwrap').scrollTop = initialScroll();
  S.lastKey = key;
  const nd = main.querySelector('details.nd:not(.hd)');
  if (nd && !nd.classList.contains('hd')) nd.addEventListener('toggle', () => { S.ndOpen = nd.open; try { localStorage.setItem('vasek.nd', nd.open ? '1' : '0'); } catch (_) {} });
  const hd = main.querySelector('details.hd'); if (hd) hd.addEventListener('toggle', () => { S.hdOpen = hd.open; });
  fUpdate();
}
let rq = 0;
function scheduleRender() {
  if (rq) return;
  rq = requestAnimationFrame(() => { rq = 0; render(); if (S.sheet === 'review') renderSheet(); });
}

/* ---------- routines ----------
   Structured / Tiimo-style routines: a named set of steps saved once and dropped onto any day in one tap.
   Each use creates its own task (so ticking steps today doesn't tick them tomorrow). */
const routineList = () => [...S.routines.values()].sort((a, b) => (a.order || 0) - (b.order || 0));
const routineFor = title => { const k = String(title || '').trim().toLowerCase(); return k ? routineList().find(r => r.name.trim().toLowerCase() === k) || null : null; };
function routineMeta(r) {
  const bits = [plural((r.steps || []).length, 'step')];
  if (r.start) bits.push(r.start); if (r.duration) bits.push(V.fmtDur(r.duration));
  return bits.join(' · ');
}
function routineTask(r, d, over = {}) {
  return newTask({ title: r.name, date: d, week: null, start: over.start !== undefined ? over.start : r.start || null, duration: over.duration || r.duration || null,
    repeat: null, priority: over.priority || 'medium', color: r.color || null, icon: r.icon || null,
    subtasks: (r.steps || []).map(st => ({ id: 's' + Math.random().toString(36).slice(2, 8), text: st.text, done: false })) });
}
function useRoutine(id, d) {
  const r = S.routines.get(id); if (!r || !store.tasks) return;
  const t = routineTask(r, d); putTask(t); addedToast(t);
}
const routineDay = () => S.view === 'day' ? S.day : todayStr();
function routinesHTML() {
  const d = routineDay(), list = routineList(), lbl = d === todayStr() ? 'Today' : whenLabel(d, null);
  let h = `<div class="sh-h"><h2 id="shTitle">Routines</h2>${xBtn}</div><p class="sub">A routine is a set of steps you add to a day in one tap, like a morning routine. Each time you add it, you get a fresh checklist.</p>`;
  if (!list.length) h += '<div class="alldone"><b>No routines yet</b>Make one below, or open a task with steps and tap “Save as routine”.</div>';
  h += list.map(r => { const L = look({ title: r.name, color: r.color, icon: r.icon });
    return `<div class="row rrow" data-rid="${esc(r.id)}" style="${tone(L.c)}"><span class="cap">${ico(L.icon)}</span>` +
      `<button class="rt" data-act="r-edit"><span class="ti">${esc(r.name)}</span><span class="meta"><span>${esc(routineMeta(r))}</span></span></button>` +
      `<button class="pill rgo" data-act="r-use">+ ${esc(lbl)}</button></div>`; }).join('');
  return h + '<div class="sh-f"><button class="btn" data-act="r-new">New routine</button><span class="sp"></span><button class="btn pri" data-act="close">Done</button></div>';
}
let R = null; // routine being edited
function openRoutine(r) {
  r = r || {};
  R = { id: r.id || null, name: r.name || '', steps: clone(r.steps || []), timed: !!r.start, start: r.start || '07:30', duration: r.duration || null, color: r.color || null, icon: r.icon || null, order: r.order, createdAt: r.createdAt };
  openSheet('routine');
  if (!R.name) setTimeout(() => { const el = $('#r-name'); if (el) el.focus(); }, 60);
}
function routineHTML() {
  const f = R, seg = (act, v, l, on) => `<button data-act="${act}" data-v="${v}" aria-pressed="${on}">${esc(l)}</button>`;
  let h = `<div class="sh-h"><button class="ib" data-act="r-back" aria-label="Back to routines">${I.left}</button><h2 id="shTitle">${f.id ? 'Edit routine' : 'New routine'}</h2>${xBtn}</div>`;
  h += `<div class="fld"><input class="tin" id="r-name" placeholder="Name, e.g. Morning routine" value="${esc(f.name)}" aria-label="Routine name" enterkeyhint="next"></div>`;
  h += '<div class="fld subs"><span class="lb">Steps</span>' + f.steps.map((st, i) =>
    `<div class="row srow"><span class="stepn">${i + 1}</span><span class="rt"><span class="ti">${esc(st.text)}</span></span>` +
    (i ? `<button class="x" data-act="r-up" data-i="${i}" aria-label="Move step up">${I.up}</button>` : '') +
    `<button class="x" data-act="r-del" data-i="${i}" aria-label="Remove step">${I.x}</button></div>`).join('') +
    '<div class="sub-in"><input id="r-step" placeholder="Add a step, e.g. drink creatine" aria-label="New step" enterkeyhint="done"><button class="btn" data-act="r-add">Add</button></div></div>';
  const [hh, mm] = f.start.split(':');
  const hours = Array.from({ length: 24 }, (_, i) => V.pad(i)).map(x => `<option${x === hh ? ' selected' : ''}>${x}</option>`).join('');
  const mins = [...new Set(['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55', mm])].sort().map(x => `<option${x === mm ? ' selected' : ''}>${x}</option>`).join('');
  h += `<div class="fld"><span class="lb">Usual time</span><div class="line"><div class="seg">${seg('r-timed', '0', 'Any time', !f.timed)}${seg('r-timed', '1', 'At a time', f.timed)}</div>` +
    (f.timed ? `<span class="line"><select class="sel num" id="r-h" aria-label="Hour">${hours}</select><b>:</b><select class="sel num" id="r-m" aria-label="Minutes">${mins}</select></span>` : '') + '</div>';
  const durs = [5, 10, 15, 20, 30, 45, 60, 90, 120]; if (f.duration && !durs.includes(f.duration)) durs.push(f.duration), durs.sort((a, b) => a - b);
  h += `<div class="line" style="margin-top:10px"><label for="r-dur" style="color:var(--mut);font-size:14px;min-width:52px">Length</label><select class="sel" id="r-dur"><option value="">Not set</option>` +
    durs.map(n => `<option value="${n}"${n === f.duration ? ' selected' : ''}>${V.fmtDur(n)}</option>`).join('') + '</select></div>' +
    '<p class="note-s">You can still drag it to another time after adding it.</p></div>';
  h += `<div class="sh-f">${f.id ? '<button class="btn del" data-act="r-delete">Delete</button>' : ''}<span class="sp"></span><button class="btn" data-act="r-back">Cancel</button><button class="btn pri" data-act="r-save">Save</button></div>`;
  return h;
}
function addStep() {
  const el = $('#r-step'), v = el && el.value.trim(); if (!v) return;
  R.steps.push({ id: newId(), text: v }); renderSheet(); const n = $('#r-step'); if (n) n.focus();
}
function saveRoutine() {
  const el = $('#r-step'); if (el && el.value.trim()) R.steps.push({ id: newId(), text: el.value.trim() }); // a typed step that wasn't added yet
  const name = R.name.trim();
  if (!name) { const n = $('#r-name'); n.focus(); n.placeholder = 'Give the routine a name first'; return; }
  const id = R.id || newId();
  putRoutine({ id, name, steps: R.steps, start: R.timed ? R.start : null, duration: R.duration, color: R.color, icon: R.icon, order: R.order, createdAt: R.createdAt });
  R = null; openSheet('routines'); toast('Routine saved');
}
function routineFromForm() {
  const f = F, name = f.title.trim();
  if (!name || !f.subtasks.length) return;
  const ex = routineFor(name), id = ex ? ex.id : newId();
  putRoutine({ id, name, steps: f.subtasks.map(st => ({ id: newId(), text: st.text })), start: f.when === 'date' && f.timed ? f.start : null, duration: f.duration, color: f.color, icon: f.icon, order: ex && ex.order, createdAt: ex && ex.createdAt });
  toast(ex ? 'Routine updated: ' + name : 'Saved as a routine: ' + name);
}
function routineChips(d) {
  const list = routineList(); if (!list.length) return '';
  const lbl = d === todayStr() ? 'today' : whenLabel(d, null);
  return `<div class="rout"><div class="hab-h"><h2>Routines</h2><button class="lnk" data-act="routines">Edit</button></div><div class="hbs">` +
    list.map(r => { const L = look({ title: r.name, color: r.color, icon: r.icon });
      return `<button class="hb rchip" data-act="r-use" data-rid="${esc(r.id)}" style="${tone(L.c)}" aria-label="Add ${esc(r.name)} to ${esc(lbl)}"><span class="cap">${ico(L.icon)}</span><span class="hbt"><b>${esc(r.name)}</b><small>+ ${esc(routineMeta(r))}</small></span></button>`; }).join('') + '</div></div>';
}

/* ---------- quick add ---------- */
function renderPreview() {
  const pv = $('#pv'), q = S.qa;
  $('#qaadd').disabled = !q || !q.title || !store.tasks;
  if (!q) { pv.hidden = true; pv.innerHTML = ''; return; }
  const tm = q.start ? q.start + (q.duration ? ' · ' + V.fmtDur(q.duration) : '') : (q.evening ? 'This evening' + (q.duration ? ', ' + V.fmtDur(q.duration) : '') : q.duration ? V.fmtDur(q.duration) : 'No time');
  const chips = [
    [I.cal, whenLabel(q.date, q.week), !q.date && !q.week],
    [I.clock, tm, !q.start && !q.duration],
    [I.rep, q.repeat ? V.repeatLabel(q.repeat, q.date) : "Doesn't repeat", !q.repeat],
    [I.flag, cap(q.priority) + ' priority', !q.priorityGiven],
  ];
  if (q.deadline) chips.splice(1, 0, [I.due, dueText(q.deadline), false]);
  const r = !q.repeat && routineFor(q.title), L = r ? look({ title: r.name, color: r.color, icon: r.icon }) : look({ title: q.title });
  if (r && !q.start && r.start && (q.date || !q.week)) chips[1] = [I.clock, r.start + (r.duration ? ' · ' + V.fmtDur(r.duration) : ''), false];
  if (r && !q.date && !q.week) chips[0] = [I.cal, 'Today', false];
  pv.innerHTML = (r ? `<p class="rnote">${I.list}Your routine · ${esc(plural(r.steps.length, 'step'))}: ${esc(r.steps.map(x => x.text).join(', '))}</p>` : '') + `<div class="pv-h"><span class="cap" style="${tone(L.c)}">${ico(L.icon)}</span><b class="${q.title ? '' : 'empty-t'}">${q.title ? esc(r ? r.name : q.title) : 'Type a name for the task'}</b></div><div class="chips">` +
    chips.map(([ic, l, dim]) => `<button type="button" class="chip${dim ? ' dim' : ''}" data-act="qaedit">${ic}<span>${esc(l)}</span></button>`).join('') +
    '</div>' + (q.repeat && q.repeat.type === 'daily' && !q.start && q.title ? '<button type="button" class="chip mkh" data-act="qa-habit">' + CHECK + 'Make it a daily habit instead</button>' : '') + '<p>Tap a detail to change it, or press Add.</p>';
  pv.hidden = false;
}
function clearQA() { $('#qain').value = ''; S.qa = null; renderPreview(); }
function fromParse(q) {
  const r = routineFor(q.title);
  if (r && !q.repeat) { const t = routineTask(r, q.date || (q.week ? null : todayStr()), { start: q.start || undefined, duration: q.duration, priority: q.priority }); if (q.week) { t.date = null; t.week = q.week; t.start = null; } t.deadline = q.deadline || null; t.evening = !!q.evening && !t.start; return t; }
  return { title: q.title, notes: '', date: q.date, week: q.week, start: q.start, duration: q.duration, repeat: q.repeat, priority: q.priority, subtasks: [], deadline: q.deadline || null, evening: !!q.evening };
}
function newTask(fields) {
  return Object.assign({ id: newId(), createdAt: Date.now(), done: false, doneAt: null, doneDates: {}, overrides: {}, subtasks: [], notes: '' }, fields);
}

/* ---------- sheets ---------- */
function openSheet(kind) {
  S.sheet = kind; $('#scrim').hidden = false; $('#sheet').scrollTop = 0; renderSheet(); fUpdate();
  if (kind === 'form' && F && !F.title) setTimeout(() => { const el = $('#f-title'); if (el) el.focus(); }, 60);
}
function closeSheet() {
  const was = S.sheet;
  S.sheet = null; F = null; R = null; S.rvPick = null;
  $('#scrim').hidden = true; $('#sheet').innerHTML = '';
  fUpdate();
  if (was !== 'review') setTimeout(maybeReview, 300);
  setTimeout(maybeHabits, 350);
}
function renderSheet() {
  const sh = $('#sheet'), top = sh.scrollTop;
  sh.innerHTML = S.sheet === 'form' ? formHTML() : S.sheet === 'review' ? reviewHTML() : S.sheet === 'settings' ? settingsHTML()
    : S.sheet === 'habits' ? habitsSheetHTML() : S.sheet === 'habits-today' ? habitsTodayHTML()
    : S.sheet === 'routines' ? routinesHTML() : S.sheet === 'routine' ? routineHTML() : S.sheet === 'search' ? searchHTML() : S.sheet === 'focusopts' ? focusOptsHTML()
    : S.sheet === 'text' ? textHTML() : S.sheet === 'import' ? importHTML() : '';
  sh.scrollTop = top;
}
const xBtn = '<button class="ib" data-act="close" aria-label="Close">' + I.x + '</button>';
function calHTML(ym, sel, act) {
  const [y, m] = ym.split('-').map(Number), first = ym + '-01', start = V.mondayOf(first), td = todayStr();
  const weeks = Math.ceil((V.weekday(first) - 1 + V.dim(y, m)) / 7);
  const prev = m === 1 ? (y - 1) + '-12' : y + '-' + V.pad(m - 1), next = m === 12 ? (y + 1) + '-01' : y + '-' + V.pad(m + 1);
  let h = `<div class="cal"><div class="cal-h"><button class="ib" data-act="calnav" data-ym="${prev}" aria-label="Previous month">${I.left}</button><span>${V.MONTH_LONG[m - 1]} ${y}</span>` +
    `<button class="ib" data-act="calnav" data-ym="${next}" aria-label="Next month">${I.chev}</button></div><div class="cal-g">` + 'MTWTFSS'.split('').map(x => `<span>${x}</span>`).join('');
  for (let i = 0; i < weeks * 7; i++) {
    const d = V.addDays(start, i);
    h += `<button class="${d.slice(0, 7) !== ym ? 'out' : ''}${d === td ? ' td' : ''}" data-act="${act}" data-d="${d}" aria-pressed="${d === sel}" aria-label="${V.fmtDay(d)}">${+d.slice(8)}</button>`;
  }
  return h + '</div></div>';
}

/* ---------- task form ---------- */
function openForm(t, fromQA) {
  t = t || {};
  const base = S.view === 'day' ? S.day : todayStr();
  const nextHour = Math.min(23, new Date().getHours() + 1);
  F = {
    id: t.id || null, fromQA: !!fromQA, title: t.title || '',
    when: t.date ? 'date' : t.week ? 'week' : (t.id || fromQA) ? 'none' : 'date',
    date: t.date || base, week: t.week || (S.view === 'week' ? S.week : trayWeek()),
    timed: !!t.start, start: t.start || V.pad(nextHour) + ':00', duration: t.duration || null,
    repeat: t.repeat ? clone(t.repeat) : null, priority: t.priority || 'medium',
    subtasks: clone(t.subtasks || []), notes: t.notes || '', cal: false, calYm: (t.date || base).slice(0, 7),
    color: COLORS[t.color] ? t.color : null, icon: ICONS[t.icon] ? t.icon : null,
    deadline: t.deadline || null, evening: !!t.evening && !t.start, dlCal: false, dlYm: (t.deadline || base).slice(0, 7),
  };
  openSheet('form');
}
function formHTML() {
  const f = F, td = todayStr(), seg = (act, v, l, on) => `<button data-act="${act}" data-v="${v}" aria-pressed="${on}">${esc(l)}</button>`;
  let h = `<div class="sh-h"><h2 id="shTitle">${f.id ? 'Edit task' : 'New task'}</h2>${f.id ? `<button class="pill fbtn" data-act="focus-open">${PLAY}Focus</button>` : ''}${xBtn}</div>`;
  h += `<div class="fld"><input class="tin" id="f-title" placeholder="What do you want to do?" value="${esc(f.title)}" aria-label="Task name" enterkeyhint="done"></div>`;
  h += `<div class="fld"><span class="lb">When</span><div class="seg">${seg('f-when', 'date', 'On a day', f.when === 'date')}${seg('f-when', 'week', f.when === 'week' ? whenLabel(null, f.week) : whenLabel(null, trayWeek()), f.when === 'week')}${seg('f-when', 'none', 'No date', f.when === 'none')}</div>`;
  if (f.when === 'date') {
    h += `<div class="line" style="margin-top:10px"><button class="datebtn" data-act="f-cal" aria-expanded="${f.cal}">${I.cal}<span>${esc(V.fmtDay(f.date))}</span></button>` +
      `<button class="pill" data-act="f-quick" data-d="${td}">Today</button><button class="pill" data-act="f-quick" data-d="${V.addDays(td, 1)}">Tomorrow</button></div>`;
    if (f.cal) h += calHTML(f.calYm, f.date, 'f-pick');
  }
  h += '</div>';
  // time + length
  h += '<div class="fld"><span class="lb">Time</span>';
  if (f.when === 'date') {
    const [hh, mm] = f.start.split(':');
    const hours = Array.from({ length: 24 }, (_, i) => V.pad(i)).map(x => `<option${x === hh ? ' selected' : ''}>${x}</option>`).join('');
    const mins = [...new Set(['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55', mm])].sort().map(x => `<option${x === mm ? ' selected' : ''}>${x}</option>`).join('');
    h += `<div class="line"><div class="seg">${seg('f-timed', '0', 'Any time', !f.timed && !f.evening)}${seg('f-timed', 'e', 'This evening', !f.timed && f.evening)}${seg('f-timed', '1', 'At a time', f.timed)}</div>` +
      (f.timed ? `<span class="line"><select class="sel num" id="f-h" aria-label="Hour">${hours}</select><b>:</b><select class="sel num" id="f-m" aria-label="Minutes">${mins}</select></span>` : '') + '</div>';
  } else h += '<p class="note-s" style="margin:0 0 6px">Choose “On a day” to give it a time or make it repeat.</p>';
  const durs = [15, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300, 360, 480];
  if (f.duration && !durs.includes(f.duration)) durs.push(f.duration), durs.sort((a, b) => a - b);
  h += `<div class="line" style="margin-top:10px"><label for="f-dur" style="color:var(--mut);font-size:14px;min-width:52px">Length</label><select class="sel" id="f-dur"><option value="">Not set</option>` +
    durs.map(n => `<option value="${n}"${n === f.duration ? ' selected' : ''}>${V.fmtDur(n)}</option>`).join('') + '</select></div></div>';
  // deadline
  h += `<div class="fld"><span class="lb">Deadline</span><div class="line"><div class="seg">${seg('f-dl', 'none', 'None', !f.deadline)}</div>` +
    `<button class="datebtn${f.deadline ? ' on' : ''}" data-act="f-dl" data-v="pick" aria-expanded="${f.dlCal}">${I.due}<span>${f.deadline ? esc(V.fmtDay(f.deadline)) : 'Pick a date'}</span></button></div>`;
  if (f.dlCal) h += calHTML(f.dlYm, f.deadline, 'f-dlpick').replace(/data-act="calnav"/g, 'data-act="dlnav"');
  h += `<p class="note-s">${f.deadline ? esc(dueText(f.deadline)) + '. ' : ''}A deadline counts down on Today, separate from the day you plan to do it.</p></div>`;
  // repeat
  if (f.when === 'date') {
    const wd = V.weekday(f.date), dom = +f.date.slice(8), cur = f.repeat ? f.repeat.type : 'none';
    const opts = [['none', "Doesn't repeat"], ['daily', 'Every day'], ['weekly', 'Every week on ' + V.DAY_LONG[wd]], ['weekdays', 'On chosen weekdays'], ['monthly', 'Every month on the ' + V.ordinal(dom)]];
    h += `<div class="fld"><label for="f-rep">Repeat</label><select class="sel" id="f-rep">${opts.map(([v, l]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
    if (cur === 'weekdays') h += '<div class="wdays">' + [1, 2, 3, 4, 5, 6, 7].map(i => `<button data-act="f-wd" data-v="${i}" aria-pressed="${f.repeat.days.includes(i)}" aria-label="${V.DAY_LONG[i]}">${'MTWTFSS'[i - 1]}</button>`).join('') + '</div>';
    if (f.id && f.repeat) h += '<p class="note-s">Changes here apply to every repeat.</p>';
    h += '</div>';
  }
  {
    const auto = look({ title: f.title }), L = look({ title: f.title, color: f.color, icon: f.icon });
    h += `<div class="fld"><span class="lb">Colour</span><div class="sw"><button class="auto" data-act="f-col" data-v="" aria-pressed="${!f.color}">Auto</button>` +
      Object.entries(COLORS).map(([k, c]) => `<button class="swc" data-act="f-col" data-v="${k}" style="${tone(c)}" aria-pressed="${f.color === k}" aria-label="Colour ${k}"></button>`).join('') + '</div></div>';
    h += `<div class="fld"><span class="lb">Icon</span><div class="sw" style="${tone(L.c)}"><button class="auto" data-act="f-ico" data-v="" aria-pressed="${!f.icon}">Auto</button>` +
      Object.keys(ICONS).map(k => `<button class="swi" data-act="f-ico" data-v="${k}" aria-pressed="${(f.icon || auto.icon) === k && (f.icon === k || !f.icon)}" aria-label="Icon ${k}">${ico(k)}</button>`).join('') + '</div></div>';
  }
  if (f.when === 'date' && f.timed) {
    h += '<div class="fld"><span class="lb">Phone reminder</span><div class="line">' +
      `<a class="btn gcal" data-act="gcal" href="${esc(gcalUrl(formTask()))}" target="_blank" rel="noopener">${I.cal}Add to Google Calendar</a>` +
      '<button class="btn" data-act="ics">Calendar file (.ics)</button></div>' +
      `<p class="note-s">Google Calendar then reminds you on your phone, even when Vasek is closed.${f.repeat ? ' The repeat is added too.' : ''}</p></div>`;
  }
  h += `<div class="fld"><span class="lb">Priority</span><div class="seg pr">${['high', 'medium', 'low'].map(p => seg('f-pr', p, cap(p), f.priority === p)).join('')}</div></div>`;
  h += '<div class="fld subs"><span class="lb">Subtasks</span>' + f.subtasks.map((s, i) =>
    `<div class="row${s.done ? ' done' : ''}"><button class="tick sm" data-act="f-subtick" data-i="${i}" aria-label="${s.done ? 'Mark step not done' : 'Mark step done'}"><i>${I.check}</i></button>` +
    `<span class="rt"><span class="ti">${esc(s.text)}</span></span><button class="x" data-act="f-subdel" data-i="${i}" aria-label="Remove step">${I.x}</button></div>`).join('') +
    '<div class="sub-in"><input id="f-sub" placeholder="Add a step" aria-label="New subtask" enterkeyhint="done"><button class="btn" data-act="f-subadd">Add</button></div>' +
    (f.subtasks.length && f.title.trim() ? `<button class="pill mkr" data-act="f-routine">${I.list}${routineFor(f.title) ? 'Update routine “' + esc(f.title.trim()) + '”' : 'Save as routine'}</button>` : '') + '</div>';
  h += `<div class="fld"><label for="f-notes">Notes</label><textarea class="tin" id="f-notes" rows="3">${esc(f.notes)}</textarea></div>`;
  h += `<div class="sh-f">${f.id ? '<button class="btn del" data-act="f-del">Delete</button>' : ''}<span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="f-save">Save</button></div>`;
  return h;
}
function addSub() {
  const el = $('#f-sub'); const v = el && el.value.trim(); if (!v) return;
  F.subtasks.push({ id: 's' + Math.random().toString(36).slice(2, 8), text: v, done: false });
  renderSheet(); const n = $('#f-sub'); if (n) n.focus();
}
function saveForm() {
  const f = F, title = f.title.trim();
  if (!title) { const el = $('#f-title'); el.focus(); el.placeholder = 'Give the task a name first'; return; }
  const old = f.id && S.tasks.get(f.id);
  const t = old ? clone(old) : newTask({});
  if (f.id) t.id = f.id;
  let rep = null;
  rep = formRepeat(f);
  Object.assign(t, {
    title, notes: f.notes.trim(), priority: f.priority, subtasks: f.subtasks,
    date: f.when === 'date' ? f.date : null, week: f.when === 'week' ? f.week : null,
    start: f.when === 'date' && f.timed ? f.start : null, duration: f.duration || null, repeat: rep,
    color: f.color || null, icon: f.icon || null,
    deadline: f.deadline || null, evening: !!(f.evening && !f.timed && f.when === 'date'),
  });
  putTask(t);
  const wasQA = f.fromQA;
  closeSheet();
  if (wasQA) clearQA();
  if (old) toast('Saved'); else addedToast(t);
}

function formRepeat(f) {
  if (f.when !== 'date' || !f.repeat) return null;
  return f.repeat.type === 'monthly' ? { type: 'monthly', day: +f.date.slice(8) }
    : f.repeat.type === 'weekdays' ? { type: 'weekdays', days: f.repeat.days.length ? [...f.repeat.days].sort() : [V.weekday(f.date)] }
    : { type: f.repeat.type };
}
const formTask = () => ({ id: F.id || 'new', title: F.title.trim() || 'Task', notes: F.notes, date: F.date, start: F.start, duration: F.duration, repeat: formRepeat(F) });

/* ---------- calendar: Google Calendar link (main) and .ics file (backup) ---------- */
const TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/London'; } catch (_) { return 'Europe/London'; } })();
const BYDAY = ['', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
function rrule(t) {
  const r = t.repeat; if (!r) return '';
  if (r.type === 'daily') return 'RRULE:FREQ=DAILY';
  if (r.type === 'weekly') return 'RRULE:FREQ=WEEKLY;BYDAY=' + BYDAY[V.weekday(t.date)];
  if (r.type === 'weekdays') return 'RRULE:FREQ=WEEKLY;BYDAY=' + (r.days || []).map(x => BYDAY[x]).join(',');
  if (r.type === 'monthly') return 'RRULE:FREQ=MONTHLY;BYMONTHDAY=' + (r.day || +t.date.slice(8));
  return '';
}
function calTimes(t) {
  const st = (d, m) => d.replace(/-/g, '') + 'T' + V.pad(Math.floor(m / 60)) + V.pad(m % 60) + '00';
  const s = V.toMin(t.start), e = s + (t.duration || 30);
  return { s: st(t.date, s), e: st(e >= 1440 ? V.addDays(t.date, 1) : t.date, e % 1440) };
}
function gcalUrl(t) {
  const c = calTimes(t), q = new URLSearchParams({ action: 'TEMPLATE', text: t.title, dates: c.s + '/' + c.e, ctz: TZ, details: (t.notes ? t.notes + '\n\n' : '') + 'From Vasek' });
  const rr = rrule(t); if (rr) q.set('recur', rr);
  return 'https://calendar.google.com/calendar/render?' + q.toString();
}
function icsFor(t) {
  const c = calTimes(t), e = x => String(x).replace(/\\/g, '\\\\').replace(/[;,]/g, m => '\\' + m).replace(/\r?\n/g, '\\n');
  const now = new Date(), utc = now.getUTCFullYear() + V.pad(now.getUTCMonth() + 1) + V.pad(now.getUTCDate()) + 'T' + V.pad(now.getUTCHours()) + V.pad(now.getUTCMinutes()) + '00Z';
  const lead = Math.max(5, S.settings.remindLead || 10), rr = rrule(t);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Vasek//Planner//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', 'UID:' + t.id + '@vasek', 'DTSTAMP:' + utc,
    'DTSTART;TZID=' + TZ + ':' + c.s, 'DTEND;TZID=' + TZ + ':' + c.e, 'SUMMARY:' + e(t.title)].concat(t.notes ? ['DESCRIPTION:' + e(t.notes)] : [], rr ? [rr] : [],
    ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + e(t.title), 'TRIGGER:-PT' + lead + 'M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR']).join('\r\n') + '\r\n';
}
const fileName = s => (s || 'task').replace(/[^\p{L}\p{N} _.-]+/gu, '').trim().slice(0, 60) || 'task';
// Save a file through the artifact's downloads; if this app can't save files, show the text with a Copy button instead
async function saveFile(filename, data, label) {
  const dl = store.dl;
  if (dl) {
    try { await dl.save({ filename, data }); toast('Saved ' + filename); return; }
    catch (e) {
      const c = e && e.code;
      if (c === 'declined') return;
      if (c === 'rate_limited') { toast('One moment, then try again.'); return; }
    }
  }
  S.textOut = { label, filename, data }; openSheet('text');
}
function textHTML() {
  const o = S.textOut || {};
  return `<div class="sh-h"><h2 id="shTitle">${esc(o.label || 'Copy')}</h2>${xBtn}</div>` +
    `<p class="sub">This app can't save files here, so here's the content instead. Tap Copy, or open Vasek on your laptop to download ${esc(o.filename || 'it')}.</p>` +
    `<textarea class="tin mono" id="t-out" rows="10" readonly>${esc(o.data || '')}</textarea>` +
    '<div class="sh-f"><span class="sp"></span><button class="btn" data-act="close">Close</button><button class="btn pri" data-act="t-copy">Copy</button></div>';
}

/* ---------- in-app reminders (while Vasek is open) ---------- */
S.notified = new Set();
function checkReminders() {
  const td = todayStr(), nm = nowMin(), lead = S.settings.remindLead;
  if (!S.loaded || lead === -1 || lead == null) return;
  for (const o of itemsOn(td)) {
    if (!o.start || o.done) continue;
    const t0 = V.toMin(o.start), k = o.t.id + '|' + td + '|' + o.start;
    const pre = lead > 0 && nm >= t0 - lead && nm < t0, go = nm >= t0 && nm < t0 + 5;
    if (pre && !S.notified.has(k + 'p')) { S.notified.add(k + 'p'); remind(o, 'In ' + (t0 - nm) + ' min'); }
    else if (go && !S.notified.has(k + 'g')) { S.notified.add(k + 'g'); S.notified.add(k + 'p'); remind(o, 'Starting now'); }
  }
}
function remind(o, when) {
  const el = $('#remind'), L = look(o.t);
  el.setAttribute('style', tone(L.c)); el.dataset.id = o.t.id;
  el.innerHTML = `<span class="cap">${ico(L.icon)}</span><span class="rmt"><small>${esc(when)} · ${esc(o.start)}</small><b>${esc(o.t.title)}</b></span>` +
    '<button class="btn" data-act="rm-focus">Focus</button><button class="x" data-act="rm-ok" aria-label="Dismiss">' + I.x + '</button>';
  el.hidden = false;
  if (ac) chime('break');
  clearTimeout(S.remT); S.remT = setTimeout(() => { el.hidden = true; }, 3 * 60000);
}
setInterval(checkReminders, 15000);

/* ---------- backup: export all / import ---------- */
function exportAll() {
  const strip = m => [...m.values()].map(x => { const y = clone(x); return y; });
  const data = { app: 'vasek', version: 1, exportedAt: new Date().toISOString(), settings: S.settings, tasks: strip(S.tasks), habits: strip(S.habits), routines: strip(S.routines), focusLog: (S.flog && S.flog.days) || {}, focusTags: (S.flog && S.flog.tags) || {} };
  saveFile('vasek-backup-' + todayStr() + '.json', JSON.stringify(data, null, 2), 'Your backup');
}
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const okId = id => typeof id === 'string' && /^[A-Za-z0-9_.~:@+-]{1,120}$/.test(id) ? id : newId();
function readBackup(text) {
  let d; try { d = JSON.parse(text); } catch (_) { return toast("That file isn't a Vasek backup."); }
  if (!d || d.app !== 'vasek' || !Array.isArray(d.tasks)) return toast("That file isn't a Vasek backup.");
  S.imp = d; openSheet('import');
}
function importHTML() {
  const d = S.imp || {}, when = d.exportedAt ? new Date(d.exportedAt) : null;
  return `<div class="sh-h"><h2 id="shTitle">Import backup</h2>${xBtn}</div>` +
    `<p class="sub">Found ${plural((d.tasks || []).length, 'task')} and ${plural((d.habits || []).length, 'habit')}${when && !isNaN(when) ? ', saved on ' + esc(V.ddmm(V.ymd(when)) + '/' + V.ymd(when).slice(0, 4)) : ''}.</p>` +
    '<p class="note-s">Everything in the backup is put back. Tasks and habits in both places are replaced by the backup copy. Anything you added since stays, and nothing is deleted.</p>' +
    `<div class="sh-f"><span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="imp-go">Import</button></div>`;
}
async function importGo() {
  const d = S.imp; if (!d) return; closeSheet();
  const tasks = d.tasks.filter(t => t && typeof t === 'object'), habits = (d.habits || []).filter(x => x && typeof x === 'object');
  let n = 0;
  toast('Importing…');
  for (const t of tasks) {
    const id = okId(t.id), b = body(Object.assign({}, t, { title: String(t.title || 'Untitled') }));
    S.tasks.set(id, Object.assign({}, b, { id }));
    if (store.tasks) { try { await store.tasks.doc(id).set(b); } catch (_) { await sleep(800); try { await store.tasks.doc(id).set(b); } catch (e2) { continue; } } }
    if (++n % 20 === 0) toast('Importing… ' + n + ' of ' + tasks.length);
  }
  for (const x of habits) putHabit(Object.assign({}, x, { id: okId(x.id), name: String(x.name || 'Habit') }));
  for (const x of (Array.isArray(d.routines) ? d.routines : []).filter(x => x && typeof x === 'object')) putRoutine(Object.assign({}, x, { id: okId(x.id) }));
  if (d.settings) { if (d.settings.theme) applyTheme(d.settings.theme); for (const k of ['reviewTime', 'focusWork', 'focusBreak', 'remindLead', 'dayStart', 'dayEnd', 'theme', 'focusLong', 'focusEvery', 'focusAuto', 'focusAwake', 'focusGoal', 'focusSound', 'focusVol', 'focusMode']) if (d.settings[k] != null) S.settings[k] = d.settings[k]; saveSettings(); }
  if (d.focusLog && typeof d.focusLog === 'object') { const days = Object.assign({}, d.focusLog, (S.flog && S.flog.days) || {}), tags = Object.assign({}, d.focusTags || {}, (S.flog && S.flog.tags) || {}); S.flog = { days, tags }; if (store.flog) queue('flog', () => store.flog.set({ days, tags })); }
  S.imp = null; scheduleRender();
  toast('Imported ' + plural(n, 'task') + ' and ' + plural(habits.length, 'habit') + '.');
}

/* ---------- evening review ---------- */
function afterReview() { return nowMin() >= V.toMin(S.settings.reviewTime || '21:00'); }
function reviewCandidates() {
  const td = todayStr(), after = afterReview(), mon = V.mondayOf(td), sun = V.weekday(td) === 7;
  return [...S.tasks.values()].filter(t => !t.repeat && !t.done && (
    (t.date && (t.date < td || (t.date === td && after))) ||
    (!t.date && t.week && (t.week < mon || (t.week === mon && sun && after)))
  )).sort((a, b) => (a.date || a.week || '').localeCompare(b.date || b.week || '') || (a.start || '').localeCompare(b.start || ''));
}
function reviewRepeats() {
  const td = todayStr(); if (!afterReview()) return [];
  return [...S.tasks.values()].filter(t => t.repeat && V.occursOn(t, td) && !isDone(t, td)).map(t => ({ t, next: V.nextOccurrence(t, td) }));
}
// Opens on app open and when the clock passes the review time; waits if another sheet is open.
function maybeReview(due) {
  if (due) S.reviewDue = true;
  if (!S.reviewDue || !S.loaded || S.sheet || S.dragging) return;
  S.reviewDue = false;
  if (reviewCandidates().length) openSheet('review');
}
function reviewHTML() {
  const list = reviewCandidates(), reps = reviewRepeats(), td = todayStr();
  const wk = V.weekday(td) === 7 ? 'Next week' : 'Later this week';
  let h = `<div class="sh-h"><h2 id="shTitle">Evening review</h2>${xBtn}</div>`;
  if (list.length) {
    h += '<p class="sub">Choose where each unfinished task goes.</p>';
    h += list.map(t => {
      const from = t.date ? (t.date === td ? 'Today' : 'From ' + V.fmtDay(t.date)) : whenLabel(null, t.week);
      const L = look(t);
      return `<div class="rv" data-id="${esc(t.id)}"><div class="row" style="${tone(L.c)}"><span class="cap" aria-hidden="true">${ico(L.icon)}</span>` +
        `<div class="rt"><span class="ti">${esc(t.title)}</span><span class="meta"><span class="num">${esc(from)}${t.start ? ' · ' + t.start : ''}</span></span></div>` +
        `<button class="tick" data-act="rv-done" aria-label="Mark done"><i>${I.check}</i></button></div><div class="seg">` +
        [['tomorrow', 'Tomorrow'], ['week', wk], ['pick', 'Pick a date'], ['none', 'No date'], ['delete', 'Delete']].map(([v, l]) =>
          `<button data-act="rv" data-v="${v}"${v === 'delete' ? ' class="d"' : ''} aria-pressed="${v === 'pick' && S.rvPick === t.id}">${l}</button>`).join('') +
        `</div>${S.rvPick === t.id ? calHTML(S.rvYm, null, 'rv-pick') : ''}</div>`;
    }).join('');
  } else h += '<div class="alldone"><b>All wrapped up</b>Nothing left over from today.</div>';
  if (reps.length) h += '<div class="rv-rep">Repeating tasks move on by themselves: ' + reps.map(o => `<b>${esc(o.t.title)}</b> next on ${esc(o.next ? V.fmtDay(o.next) : '—')}`).join(', ') + '.</div>';
  h += `<div class="sh-f"><span class="sp"></span><button class="btn${list.length ? '' : ' pri'}" data-act="close">${list.length ? 'Later' : 'Done'}</button></div>`;
  return h;
}
function reviewApply(id, v, date) {
  const t0 = S.tasks.get(id); if (!t0) return;
  const t = clone(t0), td = todayStr();
  if (v === 'delete') { removeTask(id); toast('Deleted', () => putTask(clone(t0))); }
  else {
    if (v === 'tomorrow') Object.assign(t, { date: V.addDays(td, 1), week: null });
    if (v === 'week') Object.assign(t, { date: null, start: null, week: trayWeek() });
    if (v === 'date') Object.assign(t, { date, week: null });
    if (v === 'none') Object.assign(t, { date: null, week: null, start: null });
    putTask(t);
  }
  S.rvPick = null; renderSheet();
}

/* ---------- colour themes (personal style, per Google's Material 3 Expressive research) ---------- */
const THEMES = [['garnet', 'Garnet', '#2B111C', '#FFC23D'], ['ginger', 'Ginger', '#2A170D', '#FF8A3D'], ['arc', 'Arc', '#0D1A2E', '#5CE1FF'], ['grape', 'Grape', '#21143A', '#C8EB5A'], ['forest', 'Forest', '#0F2620', '#FFB48A']];
function applyTheme(t) {
  if (!THEMES.some(x => x[0] === t)) t = 'garnet';
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('vasek.theme', t); } catch (_) {}
  const m = document.querySelector('meta[name=theme-color]'), bg = THEMES.find(x => x[0] === t)[2];
  if (m) m.setAttribute('content', bg);
}
try { applyTheme(localStorage.getItem('vasek.theme') || 'garnet'); } catch (_) { applyTheme('garnet'); }

/* ---------- settings ---------- */
function settingsHTML() {
  const opts = []; for (let m = 16 * 60; m <= 23 * 60 + 30; m += 30) opts.push(V.fromMin(m));
  if (!opts.includes(S.settings.reviewTime)) opts.push(S.settings.reviewTime);
  const H = window.VASEK_HOST || {}; // set by the stand-alone app (Google sign-in); absent inside Claude
  const sync = S.status === 'ready' ? (H.syncText || 'Saved to your Claude account. Your phone and laptop show the same tasks.') : (NOTE[S.status] || '');
  const th = S.settings.theme || 'garnet';
  return `<div class="sh-h"><h2 id="shTitle">Settings</h2>${xBtn}</div>` +
    `<div class="fld"><span class="lb">Colours</span><div class="themes">${THEMES.map(([k, n, bg, ac]) => `<button class="thm" data-act="theme" data-v="${k}" aria-pressed="${th === k}" style="--tbg:${bg};--tac:${ac}"><i></i>${n}</button>`).join('')}</div></div>` +
    `<div class="fld"><label for="s-rev">Evening review starts at</label><select class="sel num" id="s-rev">${opts.map(o => `<option${o === S.settings.reviewTime ? ' selected' : ''}>${o}</option>`).join('')}</select>` +
    '<p class="note-s">From this time, Vasek asks what to do with today’s unfinished tasks. If you miss it, it asks the next time you open the app.</p></div>' +
    `<div class="fld"><span class="lb">Today’s timeline shows</span><div class="line"><select class="sel num" id="s-ds" aria-label="Timeline starts at">${Array.from({ length: 13 }, (_, i) => V.pad(i) + ':00').map(o => `<option${o === (S.settings.dayStart || '07:00') ? ' selected' : ''}>${o}</option>`).join('')}</select>` +
    `<span style="color:var(--mut)">to</span><select class="sel num" id="s-de" aria-label="Timeline ends at">${Array.from({ length: 10 }, (_, i) => V.pad(15 + i) + ':00').map(o => `<option${o === (S.settings.dayEnd || '23:00') ? ' selected' : ''}>${o}</option>`).join('')}</select></div>` +
    '<p class="note-s">Hours outside this are hidden so your whole day fits on the screen. If a task is earlier or later, the timeline stretches to show it.</p></div>' +
    `<div class="fld"><span class="lb">Focus timer</span><div class="line"><label for="s-fw" style="font-size:var(--t1);color:var(--mut)">Focus</label><select class="sel num" id="s-fw">${[15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 90].map(n => `<option value="${n}"${n === (S.settings.focusWork || 25) ? ' selected' : ''}>${n} min</option>`).join('')}</select>` +
    `<label for="s-fb" style="font-size:var(--t1);color:var(--mut)">Break</label><select class="sel num" id="s-fb">${[1, 2, 3, 5, 10, 15, 20, 30].map(n => `<option value="${n}"${n === (S.settings.focusBreak || 5) ? ' selected' : ''}>${n} min</option>`).join('')}</select></div>` +
    '<p class="note-s">These are the starting lengths on the Focus tab. You can also start focus from a task: tap it, then Focus.</p></div>' +
    `<div class="fld"><label for="s-rem">Reminder while Vasek is open</label><select class="sel" id="s-rem">${[[-1, 'Off'], [0, 'At the start time'], [5, '5 min before'], [10, '10 min before'], [15, '15 min before'], [30, '30 min before']].map(([v, l]) => `<option value="${v}"${v === (S.settings.remindLead ?? 10) ? ' selected' : ''}>${l}</option>`).join('')}</select>` +
    '<p class="note-s">For a reminder when Vasek is closed, open a task with a time and tap Add to Google Calendar. Google Calendar then alerts you using your usual Google Calendar notification setting.</p></div>' +
    `<div class="fld"><span class="lb">Your data</span><p style="margin:0 0 13px;font-size:15px">${esc(sync)}</p>` +
    (H.email ? `<div class="line" style="margin-bottom:13px"><span style="color:var(--mut);font-size:var(--t1)">Signed in as ${esc(H.email)}</span><button class="btn" data-act="signout">Sign out</button></div>` : '') +
    '<div class="line"><button class="btn" data-act="export">Export all</button><label class="btn filebtn" for="imp-file">Import<input type="file" id="imp-file" accept=".json,application/json" hidden></label></div>' +
    '<details class="paste"><summary>Paste backup text instead</summary><textarea class="tin mono" id="imp-text" rows="4" placeholder="Paste the text of a Vasek backup here"></textarea><button class="btn" data-act="imp-paste">Import pasted text</button></details>' +
    '<p class="note-s">Export saves everything (tasks, habits, focus history, settings) as one file. Keep it somewhere safe, like Google Drive.</p></div>' +
    (H.version ? `<p class="note-s" style="text-align:center">Vasek version ${esc(H.version.replace(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)$/, '$3/$2/$1 $4:$5'))}</p>` : '');
}

/* ---------- toast ---------- */
let toastT = 0;
function toast(msg, fn, label) {
  const el = $('#toast'), u = $('#toastUndo');
  $('#toastMsg').textContent = msg; u.hidden = !fn; u.textContent = label || 'Undo';
  u.onclick = fn ? () => { fn(); el.hidden = true; } : null;
  el.hidden = false; clearTimeout(toastT);
  toastT = setTimeout(() => { el.hidden = true; }, fn ? 6000 : 2600);
}
// After adding: if the new task lands outside what's on screen, offer to jump to it
function onScreen(t) {
  if (S.view === 'day') return t.date ? t.date === S.day : t.week ? t.week === V.mondayOf(S.day) : true;
  if (S.view === 'week') return t.date ? V.mondayOf(t.date) === S.week : t.week ? t.week === S.week : true;
  return t.date ? t.date.slice(0, 7) === S.month : false;
}
function addedToast(t) {
  const msg = 'Added · ' + whenLabel(t.date, t.week) + (t.start ? ' ' + t.start : '');
  if (onScreen(t)) return toast(msg);
  toast(msg, () => {
    if (t.date) go('day', t.date);
    else if (t.week) go('week', t.week);
    else { S.ndOpen = true; go('week', S.view === 'week' ? S.week : todayStr()); }
  }, 'Show');
}

/* ---------- clicks ---------- */
function focusDate() {
  const td = todayStr();
  return S.view === 'day' ? S.day : S.view === 'week' ? S.week : (S.month === td.slice(0, 7) ? td : S.month + '-01');
}
function go(view, d) {
  if (view === 'day') S.day = d;
  if (view === 'focus') d = todayStr();
  if (view === 'week') S.week = d === todayStr() ? curWeek() : V.mondayOf(d);
  if (view === 'month') S.month = d.slice(0, 7);
  if (view === 'year') S.year = +d.slice(0, 4);
  S.view = view; render();
}
function shiftMonth(ym, n) { let [y, m] = ym.split('-').map(Number); m += n; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return y + '-' + V.pad(m); }
document.addEventListener('click', e => {
  if (Date.now() < S.noClick) { e.preventDefault(); e.stopPropagation(); return; }
  const b = e.target.closest('[data-act]');
  if (!b) { if (e.target.id === 'scrim' && S.sheet !== 'form') closeSheet(); return; }
  const act = b.dataset.act, host = b.closest('[data-id]'), id = host ? host.dataset.id : null, hd = host ? host.dataset.date || null : null, v = b.dataset.v;
  switch (act) {
    case 'tab': if (v === 'focus') go('focus'); else go(v, v === 'day' ? todayStr() : focusDate()); break;
    case 'prev': case 'next': {
      const n = act === 'prev' ? -1 : 1;
      if (S.view === 'day') S.day = V.addDays(S.day, n); else if (S.view === 'week') S.week = V.addDays(S.week, 7 * n); else if (S.view === 'year') S.year += n; else S.month = shiftMonth(S.month, n);
      render(); break;
    }
    case 'jump': go(S.view, todayStr()); break;
    case 'openday': go('day', b.dataset.d); break;
    case 'mview': if (v === 'year') go('year', (S.month || todayStr()) + '-01'); else { S.month = S.view === 'year' ? (S.year === +todayStr().slice(0, 4) ? todayStr().slice(0, 7) : S.year + '-01') : S.month; S.view = 'month'; render(); } break;
    case 'ymonth': S.month = v; S.view = 'month'; render(); break;
    case 'search': S.q = ''; openSheet('search'); setTimeout(() => { const q = $('#s-q'); if (q) q.focus(); }, 60); break;
    case 'theme': S.settings.theme = v; applyTheme(v); saveSettings(); renderSheet(); break;
    case 'tick': if (id) toggleDone(id, hd); break;
    case 'edit': if (id && S.tasks.get(id)) openForm(S.tasks.get(id)); break;
    case 'settings': openSheet('settings'); break;
    case 'gcal': if (F) b.href = gcalUrl(formTask()); break; // keep the link up to date, then let it open
    case 'ics': if (F) { const t = formTask(); saveFile(fileName(t.title) + '.ics', icsFor(t), 'Calendar file'); } break;
    case 'export': exportAll(); break;
    case 'signout': if (window.VASEK_HOST && window.VASEK_HOST.signOut) window.VASEK_HOST.signOut(); break;
    case 'imp-paste': { const v = $('#imp-text').value.trim(); if (v) readBackup(v); break; }
    case 'imp-go': importGo(); break;
    case 't-copy': { const ta = $('#t-out'); try { navigator.clipboard.writeText(ta.value).then(() => toast('Copied'), () => { ta.select(); toast('Select all and copy'); }); } catch (_) { ta.select(); } break; }
    case 'rm-ok': $('#remind').hidden = true; break;
    case 'rm-focus': { const id2 = $('#remind').dataset.id; $('#remind').hidden = true; focusOpen(id2); break; }
    case 'habit': { const r = b.closest('[data-hid]'); toggleHabit(r.dataset.hid, S.sheet === 'habits-today' ? todayStr() : S.day, r); if (S.sheet === 'habits-today') setTimeout(() => { renderSheet(); if (!habitList().some(x => !(x.doneDates || {})[todayStr()])) setTimeout(() => { if (S.sheet === 'habits-today') closeSheet(); }, 1300); }, 450); break; }
    case 'h-inline': { const el = $('#h-inline'); if (addHabitNamed(el && el.value)) { S.hAdd = false; render(); } break; }
    case 'qa-habit': if (S.qa && addHabitNamed(S.qa.title)) clearQA(); break;
    case 'habits': openSheet('habits'); break;
    case 'routines': openSheet('routines'); break;
    case 'beast': { const bn = beastOf(b.dataset.seed); toast(bn.name + ', raised ' + V.fmtDay(b.dataset.d) + ' in ' + hm(+b.dataset.m) + ' of focus'); break; }
    case 'r-new': openRoutine(null); break;
    case 'r-edit': { const r = S.routines.get(b.closest('[data-rid]').dataset.rid); if (r) openRoutine(r); break; }
    case 'r-use': { useRoutine(b.closest('[data-rid]').dataset.rid, routineDay()); if (S.sheet === 'routines') closeSheet(); break; }
    case 'r-back': R = null; openSheet('routines'); break;
    case 'r-save': saveRoutine(); break;
    case 'r-delete': { const r0 = R && R.id && S.routines.get(R.id); if (r0) { removeRoutine(r0.id); R = null; openSheet('routines'); toast('Routine deleted', () => putRoutine(clone(r0))); } break; }
    case 'r-add': addStep(); break;
    case 'r-del': R.steps.splice(+b.dataset.i, 1); renderSheet(); break;
    case 'r-up': { const i = +b.dataset.i; [R.steps[i - 1], R.steps[i]] = [R.steps[i], R.steps[i - 1]]; renderSheet(); break; }
    case 'r-timed': R.timed = b.dataset.v === '1'; renderSheet(); break;
    case 'f-routine': routineFromForm(); renderSheet(); break;
    case 'hd': S.hdOpen = !S.hdOpen; render(); break;
    case 'h-new': S.hAdd = true; render(); { const n = $('#h-inline'); if (n) n.focus(); } break;
    case 'uns': S.unsOpen = !S.unsOpen; try { localStorage.setItem('vasek.uns', S.unsOpen ? '1' : '0'); } catch (_) {} render(); break;
    case 'h-add': addHabit(); break;
    case 'h-del': { const hid = b.closest('[data-hid]').dataset.hid, x0 = S.habits.get(hid); removeHabit(hid); renderSheet(); if (x0) toast('Habit deleted', () => { putHabit(clone(x0)); if (S.sheet === 'habits') renderSheet(); }); break; }
    case 'focus-open': { const fid = F && F.id; closeSheet(); if (fid) focusOpen(fid); break; }
    case 'focus-show': go('focus'); break;
    case 'fo-step': case 'fo-start': case 'fo-again': case 'fo-pause': case 'fo-resume': case 'fo-skip': case 'fo-stop': case 'fo-done': case 'fo-preset': case 'fo-unlink':
    case 'fo-mode': case 'fo-tag': case 'fo-plus': case 'fo-sound': case 'fo-zen': case 'fo-opts': focusAct(act, b); break;
    case 'close': closeSheet(); break;
    case 'newform': openForm(null); break;
    case 'qaedit': if (S.qa) openForm(Object.assign(fromParse(S.qa), { id: null }), true); break;
    case 'calnav': if (S.sheet === 'form') F.calYm = b.dataset.ym; else S.rvYm = b.dataset.ym; renderSheet(); break;
    // form
    case 'f-when': F.when = v; if (v !== 'date') F.repeat = null; renderSheet(); break;
    case 'f-cal': F.cal = !F.cal; F.calYm = F.date.slice(0, 7); renderSheet(); break;
    case 'f-quick': case 'f-pick': F.date = b.dataset.d; F.cal = false; renderSheet(); break;
    case 'f-timed': F.timed = v === '1'; F.evening = v === 'e'; renderSheet(); break;
    case 'f-dl': if (v === 'none') { F.deadline = null; F.dlCal = false; } else if (v === 'pick') { F.dlCal = !F.dlCal; F.dlYm = (F.deadline || F.date || todayStr()).slice(0, 7); } renderSheet(); break;
    case 'f-dlpick': F.deadline = b.dataset.d; F.dlCal = false; renderSheet(); break;
    case 'dlnav': F.dlYm = b.dataset.ym; renderSheet(); break;
    case 'f-wd': { const d = +v, ds = F.repeat.days; const k = ds.indexOf(d); if (k >= 0) { if (ds.length > 1) ds.splice(k, 1); } else ds.push(d); renderSheet(); break; }
    case 'f-pr': F.priority = v; renderSheet(); break;
    case 'f-col': F.color = v || null; renderSheet(); break;
    case 'f-ico': F.icon = v || null; renderSheet(); break;
    case 'f-subadd': addSub(); break;
    case 'f-subdel': F.subtasks.splice(+b.dataset.i, 1); renderSheet(); break;
    case 'f-subtick': {
      const s = F.subtasks[+b.dataset.i]; s.done = !s.done;
      const cur = F.id && S.tasks.get(F.id); // ticking a step saves straight away
      if (cur) { const t = clone(cur); t.subtasks = (t.subtasks || []).map(x => x.id === s.id ? Object.assign(x, { done: s.done }) : x); putTask(t); }
      renderSheet(); break;
    }
    case 'f-save': saveForm(); break;
    case 'f-del': { const t0 = S.tasks.get(F.id); const fid = F.id; closeSheet(); if (t0) { removeTask(fid); toast('Deleted', () => putTask(clone(t0))); } break; }
    // review
    case 'rv':
      if (v === 'pick') { S.rvPick = S.rvPick === id ? null : id; S.rvYm = V.addDays(todayStr(), 1).slice(0, 7); renderSheet(); }
      else reviewApply(id, v);
      break;
    case 'rv-pick': reviewApply(id, 'date', b.dataset.d); break;
    case 'rv-done': toggleDone(id, null); renderSheet(); break;
  }
});
document.addEventListener('keydown', e => {
  const t = e.target;
  if (e.key === 'Escape') { if (S.sheet) closeSheet(); else if (t.id === 'qain') clearQA(); return; }
  if (e.key === 'Enter' && t.id === 'f-sub') { e.preventDefault(); addSub(); return; }
  if (e.key === 'Enter' && t.id === 'r-step') { e.preventDefault(); addStep(); return; }
  if (e.key === 'Enter' && t.id === 'r-name') { e.preventDefault(); const n = $('#r-step'); if (n) n.focus(); return; }
  if (e.key === 'Enter' && t.id === 'h-new') { e.preventDefault(); addHabit(); return; }
  if (e.key === 'Enter' && t.id === 'h-inline') { e.preventDefault(); if (addHabitNamed(t.value)) { t.value = ''; render(); const n = $('#h-inline'); if (n) n.focus(); } return; }
  if (e.key === 'Enter' && t.classList && t.classList.contains('hin')) { e.preventDefault(); t.blur(); return; }
  if (e.key === 'Enter' && t.id === 'f-title') { e.preventDefault(); saveForm(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && t.getAttribute && t.getAttribute('role') === 'button') { e.preventDefault(); t.click(); }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'fo-label') { draft().label = t.value; return; }
  if (t.id === 'qain') { const v = t.value.trim(); S.qa = v ? V.parse(v, new Date()) : null; renderPreview(); }
  if (t.id === 'r-name' && R) { R.name = t.value; return; }
  if (t.id === 'fo-vol') { S.settings.focusVol = +t.value; if (SND.master && ac) SND.master.gain.setTargetAtTime(volGain(S.settings.focusVol), ac.currentTime, 0.05); clearTimeout(S.volT); S.volT = setTimeout(saveSettings, 600); return; }
  if (t.id === 's-q') { S.q = t.value; const r = $('#s-res'); if (r) r.innerHTML = searchResults(); return; }
  if (!F) return;
  if (t.id === 'f-title') F.title = t.value;
  if (t.id === 'f-notes') F.notes = t.value;
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 's-rem') { S.settings.remindLead = +t.value; saveSettings(); return; }
  if (t.id === 's-ds' || t.id === 's-de') { S.settings[t.id === 's-ds' ? 'dayStart' : 'dayEnd'] = t.value; saveSettings(); render(); return; }
  if (t.id === 'imp-file') { const fl = t.files && t.files[0]; if (fl) { const rd = new FileReader(); rd.onload = () => readBackup(String(rd.result || '')); rd.readAsText(fl); } t.value = ''; return; }
  if (t.id === 's-fw' || t.id === 's-fb') { S.settings[t.id === 's-fw' ? 'focusWork' : 'focusBreak'] = +t.value; saveSettings(); return; }
  if (t.classList && t.classList.contains('hin')) { const x0 = S.habits.get(t.dataset.hid), v = t.value.trim(); if (x0 && v && v !== x0.name) putHabit(Object.assign(clone(x0), { name: v })); return; }
  if (t.id === 'fs-long' || t.id === 'fs-every' || t.id === 'fs-goal') { S.settings[{ 'fs-long': 'focusLong', 'fs-every': 'focusEvery', 'fs-goal': 'focusGoal' }[t.id]] = +t.value; saveSettings(); render(); return; }
  if (t.id === 'fs-auto' || t.id === 'fs-awake') { S.settings[t.id === 'fs-auto' ? 'focusAuto' : 'focusAwake'] = t.checked; saveSettings(); wakeSync(); return; }
  if (t.id === 'fs-notify') {
    if (t.checked && 'Notification' in window && Notification.permission !== 'granted') {
      Notification.requestPermission().then(p => { S.settings.focusNotify = p === 'granted'; saveSettings(); renderSheet(); if (p !== 'granted') toast('Notifications weren’t allowed'); });
    } else { S.settings.focusNotify = t.checked; saveSettings(); }
    return;
  }
  if ((t.id === 'r-h' || t.id === 'r-m') && R) { R.start = $('#r-h').value + ':' + $('#r-m').value; return; }
  if (t.id === 'r-dur' && R) { R.duration = t.value ? +t.value : null; return; }
  if (t.id === 's-rev') { S.settings.reviewTime = t.value; S.wasAfter = afterReview(); if (S.wasAfter) S.reviewDue = true; saveSettings(); return; }
  if (!F) return;
  if (t.id === 'f-h' || t.id === 'f-m') F.start = $('#f-h').value + ':' + $('#f-m').value;
  if (t.id === 'f-dur') F.duration = t.value ? +t.value : null;
  if (t.id === 'f-rep') {
    const v = t.value;
    F.repeat = v === 'none' ? null : v === 'weekdays' ? { type: 'weekdays', days: [V.weekday(F.date)] } : { type: v };
    renderSheet();
  }
});
$('#qaform').addEventListener('submit', e => {
  e.preventDefault();
  const q = S.qa; if (!q || !q.title || !store.tasks) return;
  const t = newTask(fromParse(q));
  putTask(t); clearQA();
  addedToast(t);
});

/* ---------- dragging on the timeline ----------
   Mouse: press and move. Touch: press and hold ~0.35s, then drag (so normal scrolling still works). */
let P = null;
const minuteAt = y => TL.a + (y - $('#tl').getBoundingClientRect().top) / TL.ppm;
function pending(el, x, y, src) {
  const host = el.closest('[data-id]');
  if (!host || !$('#tl')) return null;
  return { kind: el.dataset.drag, host, id: host.dataset.id, date: host.dataset.date || null, sx: x, sy: y, x, y, src, active: false };
}
function begin() {
  const t = S.tasks.get(P.id), tl = $('#tl');
  if (!t || !tl) { P = null; return; }
  P.active = true; S.dragging = true; document.body.classList.add('dragging');
  if (P.kind === 'place') {
    const o = occ(t, P.date || S.day);
    P.dur = o.dur || 30;
    P.ghost = document.createElement('div'); P.ghost.className = 'ghost'; P.ghost.textContent = t.title; document.body.appendChild(P.ghost);
    P.ph = document.createElement('div'); P.ph.className = 'ph'; P.ph.hidden = true; tl.appendChild(P.ph);
    P.host.style.opacity = '.4'; P.s = null;
  } else {
    P.host.classList.add('drag');
    P.s0 = P.s = +P.host.dataset.s; P.orig = +P.host.dataset.dur || null; P.dur = P.orig;
    P.grab = minuteAt(P.sy) - P.s0; // from where the press started
  }
  try { if (navigator.vibrate) navigator.vibrate(8); } catch (_) {}
  apply(); P.raf = requestAnimationFrame(loop);
}
function label(s, d) { const tm = P.host.querySelector('.tm'); if (tm) tm.textContent = V.fromMin(s) + (d ? '–' + V.fromMin(Math.min(1440, s + d)) : ''); }
function apply() {
  const m = minuteAt(P.y);
  if (P.kind === 'move') {
    const len = P.dur || 30;
    P.s = Math.max(TL.a, Math.min(TL.b - len, snap15(m - P.grab)));
    P.host.style.top = Y(P.s) + 'px'; label(P.s, P.dur);
  } else if (P.kind === 'resize') {
    P.dur = Math.max(15, Math.min(TL.b - P.s0, snap15(m) - P.s0));
    P.host.style.height = Math.max(MINH, P.dur * TL.ppm) + 'px'; label(P.s0, P.dur);
  } else {
    P.ghost.style.transform = P.src === 'touch' ? `translate(${P.x - 40}px,${P.y - 64}px)` : `translate(${P.x + 14}px,${P.y + 10}px)`;
    const r = $('#tlwrap').getBoundingClientRect();
    const inside = P.x >= r.left && P.x <= r.right && P.y >= r.top && P.y <= r.bottom;
    if (inside) {
      if (!P.inAt) P.inAt = Date.now();
      P.s = Math.max(TL.a, Math.min(TL.b - P.dur, snap15(m - 15)));
      P.ph.hidden = false; P.ph.style.top = Y(P.s) + 'px'; P.ph.style.height = Math.max(MINH, P.dur * TL.ppm) + 'px';
      P.ph.textContent = V.fromMin(P.s) + '–' + V.fromMin(Math.min(1440, P.s + P.dur));
    } else { P.ph.hidden = true; P.s = null; P.inAt = 0; }
  }
}
function loop() {
  if (!P || !P.active) return;
  const w = $('#tlwrap');
  if (w) {
    const r = w.getBoundingClientRect(), edge = 56; let v = 0;
    const inX = P.x >= r.left && P.x <= r.right;
    if (inX && P.y < r.top + edge && P.y > r.top - 60) v = -(r.top + edge - P.y) / 5;
    else if (inX && P.y > r.bottom - edge && P.y < r.bottom + 10 && (P.kind !== 'place' || (P.inAt && Date.now() - P.inAt > 600))) v = (P.y - (r.bottom - edge)) / 5;
    if (v) { w.scrollTop += Math.max(-16, Math.min(16, v)); apply(); }
  }
  P.raf = requestAnimationFrame(loop);
}
function finish(cancel) {
  const p = P; P = null; if (!p) return;
  clearTimeout(p.timer);
  if (!p.active) return;
  cancelAnimationFrame(p.raf);
  document.body.classList.remove('dragging');
  if (p.ghost) p.ghost.remove(); if (p.ph) p.ph.remove(); p.host.style.opacity = ''; p.host.classList.remove('drag');
  S.dragging = false; S.noClick = Date.now() + 250;
  if (!cancel) {
    if (p.kind === 'move' && p.s !== p.s0) setTime(p.id, p.date, p.s, p.orig);
    else if (p.kind === 'resize' && p.dur !== p.orig) setTime(p.id, p.date, p.s0, p.dur);
    else if (p.kind === 'place' && p.s != null) setTime(p.id, S.day, p.s, p.dur);
  }
  render();
}
document.addEventListener('mousedown', e => {
  if (e.button !== 0 || S.sheet || e.target.closest('.tick')) return;
  const el = e.target.closest('[data-drag]'); if (!el) return;
  P = pending(el, e.clientX, e.clientY, 'mouse');
});
document.addEventListener('mousemove', e => {
  if (!P || P.src !== 'mouse') return;
  P.x = e.clientX; P.y = e.clientY;
  if (!P.active) { if (Math.hypot(P.x - P.sx, P.y - P.sy) > 5) begin(); return; }
  e.preventDefault(); apply();
});
document.addEventListener('mouseup', () => { if (P && P.src === 'mouse') finish(false); });
document.addEventListener('touchstart', e => {
  if (P) finish(true);
  if (e.touches.length !== 1 || S.sheet || e.target.closest('.tick')) return;
  const el = e.target.closest('[data-drag]'); if (!el) return;
  const t = e.touches[0];
  P = pending(el, t.clientX, t.clientY, 'touch'); if (!P) return;
  P.timer = setTimeout(() => { if (P && !P.active) begin(); }, 350);
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (!P || P.src !== 'touch') return;
  const t = e.touches[0]; P.x = t.clientX; P.y = t.clientY;
  if (!P.active) { if (Math.hypot(P.x - P.sx, P.y - P.sy) > 10) finish(true); return; }
  e.preventDefault(); apply();
}, { passive: false });
document.addEventListener('touchend', e => { if (P && P.src === 'touch') { if (P.active) e.preventDefault(); finish(false); } }, { passive: false });
document.addEventListener('touchcancel', () => { if (P) finish(true); });
document.addEventListener('contextmenu', e => { if (e.target.closest('[data-drag]')) e.preventDefault(); });

/* ---------- clock: now line, midnight, review time ---------- */
function tick() {
  const td = todayStr();
  if (td !== S.lastToday) {
    if (S.view === 'day' && S.day === S.lastToday) S.day = td;
    S.lastToday = td; S.habitsChecked = false; render(); setTimeout(maybeHabits, 500);
  }
  const n = $('#nowl'); if (n) { n.style.top = Y(nowMin()) + 'px'; n.firstChild.textContent = V.fromMin(nowMin()); }
  // keep Today's "Now / Next" line and free time fresh (each few minutes, never while typing or dragging)
  if (S.view === 'day' && !S.dragging && !S.sheet && !(document.activeElement && document.activeElement.closest && document.activeElement.closest('main input')) && Math.floor(Date.now() / 60000) !== Math.floor((S.drawnAt || 0) / 60000)) render();
  const after = afterReview();
  if (after && S.wasAfter === false) S.reviewDue = true; // just passed the review time
  S.wasAfter = after;
  maybeReview();
}
setInterval(tick, 15000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { S.hiddenAt = Date.now(); return; }
  if (S.hiddenAt && Date.now() - S.hiddenAt > 30 * 60000) S.reviewDue = true; // back after a while counts as opening
  tick();
});

/* ---------- start-up screen: a short glowing greeting each time Vasek opens ---------- */
function boot() {
  const el = $('#boot'), tx = $('#bootTxt'), line = 'Wake up, daddy\u2019s home.';
  if (!el) return;
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let i = 0;
  const type = () => { tx.textContent = line.slice(0, ++i); if (i < line.length) setTimeout(type, reduce ? 0 : 42); };
  setTimeout(type, reduce ? 0 : 350);
  const end = () => { el.classList.add('gone'); setTimeout(() => el.remove(), 600); };
  setTimeout(end, reduce ? 1200 : 2300);
  el.addEventListener('click', end);
}
boot();

/* ---------- stale copy check (stand-alone app only) ----------
   The page's look and this code are built together and share a build number. If a saved copy of the page is older
   than the code (an update only half arrived), clear the saved copies and reload once, so the update shows in full. */
(function freshen() {
  const want = '202612091601'; if (!window.VASEK_HOST || want.startsWith('__')) return;
  const have = getComputedStyle(document.documentElement).getPropertyValue('--build').replace(/["'\s]/g, '');
  if (have === want) return;
  try { if (sessionStorage.getItem('vasek.fresh') === want) return; sessionStorage.setItem('vasek.fresh', want); } catch (_) { return; }
  const sw = navigator.serviceWorker ? navigator.serviceWorker.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister()))) : Promise.resolve();
  const cs = window.caches ? caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k)))) : Promise.resolve();
  Promise.all([sw, cs]).catch(() => {}).then(() => location.reload());
})();

/* ---------- start ---------- */
// Long-press the app icon on Android for these (manifest "shortcuts"): ?a=add, ?a=focus, ?a=week
const LAUNCH = (() => { try { return new URLSearchParams(location.search).get('a'); } catch (_) { return null; } })();
if (LAUNCH) { try { history.replaceState(null, '', location.pathname); } catch (_) {} }
S.week = curWeek();
try { S.ndOpen = localStorage.getItem('vasek.nd') === '1'; S.unsOpen = localStorage.getItem('vasek.uns') === '1'; } catch (_) {}
// refit Today when the window changes size (rotating the phone, resizing the laptop window)
let rzT = 0; window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { if (!S.dragging && !S.sheet) render(); }, 120); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!S.dragging) render(); });
document.addEventListener('focusout', e => { if (e.target.id === 'h-inline' && !e.target.value.trim()) setTimeout(() => { if (S.hAdd && !(document.activeElement && document.activeElement.id === 'h-inline')) { S.hAdd = false; render(); } }, 200); });
render();
setStatus('loading');
connect();
if (LAUNCH === 'focus') go('focus');
else if (LAUNCH === 'week') go('week', todayStr());
else if (LAUNCH === 'add') { const q = () => { const el = $('#qain'); if (el) el.focus(); }; setTimeout(q, document.getElementById('boot') ? 2500 : 50); }

}
