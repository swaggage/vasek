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
  // Russian, typed in Cyrillic: the same rules with Russian words. Day names in the forms you'd type them:
  // "в пятницу", "до пятницы", "к пятнице", "по пятницам"; short "пн".."вс" only where it's clearly a day (like "mon")
  const RU_DAYS = { понедельник: 1, понедельника: 1, понедельнику: 1, вторник: 2, вторника: 2, вторнику: 2, среда: 3, среду: 3, среды: 3, среде: 3,
    четверг: 4, четверга: 4, четвергу: 4, пятница: 5, пятницу: 5, пятницы: 5, пятнице: 5, суббота: 6, субботу: 6, субботы: 6, субботе: 6,
    воскресенье: 7, воскресенья: 7, воскресенью: 7 };
  Object.assign(DAYS, RU_DAYS, { пн: 1, вт: 2, ср: 3, чт: 4, пт: 5, сб: 6, вс: 7 });
  Object.keys(RU_DAYS).forEach(k => FULL.add(k));
  Object.assign(PLURAL, { понедельникам: 1, вторникам: 2, средам: 3, четвергам: 4, пятницам: 5, субботам: 6, воскресеньям: 7 });
  [['января январь янв', 1], ['февраля февраль фев', 2], ['марта март', 3], ['апреля апрель апр', 4], ['мая май', 5], ['июня июнь июн', 6], ['июля июль июл', 7],
   ['августа август авг', 8], ['сентября сентябрь сен сент', 9], ['октября октябрь окт', 10], ['ноября ноябрь ноя нояб', 11], ['декабря декабрь дек', 12]]
    .forEach(([ws, n]) => ws.split(' ').forEach(w => { MONTHS[w] = n; }));
  TODAY.add('сегодня'); TOMORROW.add('завтра');
  const EVERY = new Set(['every', 'each', 'каждый', 'каждую', 'каждое', 'каждые', 'каждой']);
  const ON = new Set(['on', 'в', 'во', 'на', 'к', 'ко']); // "on friday", "в пятницу", "на завтра", "к пятнице"
  const AT = new Set(['at', '@', 'в', 'во']);
  const FROM = new Set(['from', 'с', 'со']); // "с 10 до 12"
  const DUE = new Set(['due', 'deadline', 'до', 'дедлайн']); // "эссе до пятницы"
  const RU_AMPM = { утра: 'am', ночи: 'am', дня: 'pm', вечера: 'pm' }; // "в 6 вечера"
  const RU_NUM = { один: 1, одна: 1, одну: 1, два: 2, две: 2, три: 3, четыре: 4, пять: 5, шесть: 6, десять: 10, пятнадцать: 15, двадцать: 20, тридцать: 30, сорок: 40 };
  const HOURS = /^(h|hr|hrs|hour|hours|ч|час|часа|часов)$/, MINS = /^(m|min|mins|minute|minutes|м|мин|минут|минуты|минуту)$/;
  const TRAIL = new Set(['at', 'on', 'for', 'from', 'by', 'every', 'each', 'in', 'the', 'due', 'and', '&', '-', '–', '@', 'until', 'till', 'to',
    'в', 'во', 'на', 'к', 'ко', 'до', 'с', 'со', 'и', 'по', 'для', 'через', 'каждый', 'каждую', 'каждое', 'мне']);

  const norm = w => w.toLowerCase().replace(/ё/g, 'е').replace(/^[("'«]+/, '').replace(/[),.;:?!"'»]+$/, '');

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
    if ((m = w.match(/^(\d+(?:[.,]\d+)?)(h|hr|hrs|hour|hours|ч|час|часа|часов)$/))) return [Math.round(+m[1].replace(',', '.') * 60), 1];
    if ((m = w.match(/^(\d+)[hч](\d{1,2})(m|min|mins|м|мин)?$/))) return [+m[1] * 60 + +m[2], 1];
    if ((m = w.match(/^(\d+)(m|min|mins|minute|minutes|м|мин)$/))) return [+m[1], 1];
    if (next != null && (/^(\d+(?:[.,]\d+)?|an|a|one)$/.test(w) || RU_NUM[w])) {
      const n = RU_NUM[w] || (/^\d/.test(w) ? +w.replace(',', '.') : 1);
      if (HOURS.test(next)) return [Math.round(n * 60), 2];
      if (MINS.test(next) && (RU_NUM[w] || /^\d+$/.test(w))) return [n, 2];
    }
    return null;
  }
  const dayList = (toks, i) => { // "mon", "mon,wed", "mon and thu", "mon/wed & fri"
    const days = []; let j = i;
    while (j < toks.length) {
      const parts = toks[j].split(/[,/]+/).filter(Boolean);
      if (parts.length && parts.every(p => DAYS[p] || PLURAL[p])) { parts.forEach(p => days.push(DAYS[p] || PLURAL[p])); j++; continue; }
      if (days.length && (toks[j] === 'and' || toks[j] === 'и' || toks[j] === '&' || toks[j] === ',') && j + 1 < toks.length && toks[j + 1].split(/[,/]+/).every(p => DAYS[p] || PLURAL[p])) { j++; continue; }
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
      if (!DUE.has(t[i])) continue;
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
      if (EVERY.has(w) && n1) {
        if (/^(будний|рабочий)$/.test(n1) && n2 === 'день') { r.repeat = { type: 'weekdays', days: [1, 2, 3, 4, 5] }; take(i, 3); continue; }
        if (/^(day|день|утро|вечер)$/.test(n1)) { r.repeat = { type: 'daily' }; take(i, 2); continue; }
        if (n1 === 'weekday' || n1 === 'weekdays' || n1 === 'будни') { r.repeat = { type: 'weekdays', days: [1, 2, 3, 4, 5] }; take(i, 2); continue; }
        if (/^(weekend|weekends|выходные)$/.test(n1)) { r.repeat = { type: 'weekdays', days: [6, 7] }; take(i, 2); continue; }
        if (n1 === 'week' || n1 === 'неделю') { r.repeat = { type: 'weekly' }; take(i, 2); continue; }
        if (n1 === 'month' || n1 === 'месяц') { r.repeat = { type: 'monthly' }; take(i, 2); continue; }
        if ((m = n1.match(/^(\d{1,2})(st|nd|rd|th)$/)) && +m[1] <= 31) { r.repeat = { type: 'monthly', day: +m[1] }; take(i, 2); continue; }
        const dl = dayList(t, i + 1);
        if (dl) { setRepeatDays(dl.days); take(i, 1 + dl.len); continue; }
      }
      if (w === 'daily' || w === 'everyday' || w === 'ежедневно') { r.repeat = { type: 'daily' }; take(i, 1); continue; }
      if (w === 'weekly' || w === 'еженедельно') { r.repeat = { type: 'weekly' }; take(i, 1); continue; }
      if (w === 'monthly' || w === 'ежемесячно') { r.repeat = { type: 'monthly' }; take(i, 1); continue; }
      if (w === 'weekdays' && !r.repeat) { r.repeat = { type: 'weekdays', days: [1, 2, 3, 4, 5] }; take(i, 1); continue; }
      if (w === 'по' && (n1 === 'будням' || n1 === 'выходным')) { r.repeat = { type: 'weekdays', days: n1 === 'будням' ? [1, 2, 3, 4, 5] : [6, 7] }; take(i, 2); continue; }
      if (PLURAL[w] || ((w === 'on' || w === 'по') && n1 && PLURAL[n1])) {
        const s = w === 'on' || w === 'по' ? i + 1 : i; const dl = dayList(t, s);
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
      if (/^(срочно|важно|срочное|важное)$/.test(w)) { r.priority = 'high'; take(i, 1); continue; }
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
      // "in 2 hours", "in 30 min", "через час", "через 20 минут": a start time from now
      if ((w === 'in' || w === 'через') && n1 && r.start == null) {
        let mins = null, len = 0;
        if (n1 === 'час') { mins = 60; len = 2; } else if (n1 === 'полчаса') { mins = 30; len = 2; }
        else if (n1 === 'half' && n2 === 'an' && t[i + 3] === 'hour') { mins = 30; len = 4; }
        else if ((n1 === 'an' || n1 === 'a') && /^(hour|hr)$/.test(n2 || '')) { mins = 60; len = 3; }
        else { const d = readDur(n1, n2); if (d) { mins = d[0]; len = 1 + d[1]; } }
        if (mins && mins <= 1440) { const tot = nowMin + mins; r.date = addDays(today, Math.floor(tot / 1440)); r.start = tot % 1440; take(i, len); continue; }
      }
      // "в 6 вечера", "7 утра"
      {
        const k = AT.has(w) && n1 ? i + 1 : i, x = t[k], ap = t[k + 1];
        if (x && ap && RU_AMPM[ap] && r.start == null && (m = x.match(/^(\d{1,2})(?:[.:](\d{2}))?$/)) && +m[1] <= 12 && +(m[2] || 0) < 60) {
          let h = +m[1]; if (RU_AMPM[ap] === 'pm' && h < 12) h += 12; if (RU_AMPM[ap] === 'am' && h === 12) h = 0;
          r.start = h * 60 + +(m[2] || 0); take(i, k - i + 2); continue;
        }
      }
      // single time (optionally "at"/"from" first, optionally "to 19:30" after)
      {
        let k = i, loose = false;
        if ((AT.has(w) || FROM.has(w)) && n1) { k = i + 1; loose = w !== 'from'; }
        const s = readTime(t[k], loose);
        if (s != null && r.start == null) {
          r.start = s; take(i, k - i + 1);
          const a = t[k + 1], b = t[k + 2];
          if (a && b && /^(-|–|to|until|till|до|по)$/.test(a)) {
            const e = readTime(b, true);
            if (e != null) { r.duration = (e - s + 1440) % 1440 || null; take(k + 1, 2); }
          }
          continue;
        }
      }
      // duration (optionally "for")
      {
        let k = i;
        if ((w === 'for' || w === 'на') && n1) k = i + 1;
        if (t[k] === 'half' && (t[k + 1] === 'hour' || (t[k + 1] === 'an' && t[k + 2] === 'hour'))) {
          r.duration = 30; take(i, k - i + (t[k + 1] === 'an' ? 3 : 2)); continue;
        }
        if (t[k] === 'полчаса' || (k > i && t[k] === 'час')) { r.duration = t[k] === 'час' ? 60 : 30; take(i, k - i + 1); continue; }
        if (t[k] === 'полтора' && /^час/.test(t[k + 1] || '')) { r.duration = 90; take(i, k - i + 2); continue; }
        const d = readDur(t[k], t[k + 1]);
        if (d && d[0] > 0 && d[0] <= 1440) {
          let mins = d[0], len = k - i + d[1];
          const d2 = readDur(t[i + len] || '', t[i + len + 1]); // "1 hour 30 min"
          if (d2 && mins % 60 === 0 && d2[0] < 60 && /m/.test(t[i + len] + (t[i + len + 1] || ''))) { mins += d2[0]; len += d2[1]; }
          r.duration = mins; take(i, len); continue;
        }
      }
      // dates
      if (w === 'утром' || w === 'днем') { take(i, 1); continue; } // "завтра утром": the day is what matters
      if (w === 'tonight' || w === 'вечером' || ((w === 'this' || w === 'in') && n1 === 'evening' && !(i > 0 && t[i - 1] === 'every'))) { r.date = r.date || today; r.evening = true; take(i, w === 'tonight' ? 1 : 2); if (i > 0 && !used[i - 1] && t[i - 1] === 'the' ) used[i - 1] = true; continue; }
      if (TODAY.has(w) || (ON.has(w) && TODAY.has(n1 || ''))) { r.date = today; take(i, TODAY.has(w) ? 1 : 2); continue; }
      if (TOMORROW.has(w) || (ON.has(w) && TOMORROW.has(n1 || ''))) { r.date = addDays(today, 1); take(i, TOMORROW.has(w) ? 1 : 2); continue; }
      if (w === 'послезавтра') { r.date = addDays(today, 2); take(i, 1); if (i > 0 && !used[i - 1] && ON.has(t[i - 1])) used[i - 1] = true; continue; }
      if (/^(этой|эту|следующей|следующую|будущей)$/.test(w) && /^недел[еюи]$/.test(n1 || '')) {
        const thisWk = weekday(today) === 7 ? addDays(today, 1) : mondayOf(today);
        r.week = /^эт/.test(w) ? thisWk : addDays(mondayOf(today), 7); take(i, 2);
        if (i > 0 && !used[i - 1] && ON.has(t[i - 1])) used[i - 1] = true;
        continue;
      }
      if (/^(выходные|выходных)$/.test(w) && !(i > 0 && EVERY.has(t[i - 1]))) {
        const sat = addDays(mondayOf(today), 5); r.date = sat < today ? today : sat; take(i, 1);
        if (i > 0 && !used[i - 1] && (ON.has(t[i - 1]) || /^(эти|этих)$/.test(t[i - 1]))) { used[i - 1] = true; if (i > 1 && !used[i - 2] && ON.has(t[i - 2])) used[i - 2] = true; }
        continue;
      }
      if (/^(следующий|следующую|следующее|следующей)$/.test(w) && n1 && RU_DAYS[n1]) {
        r.date = addDays(mondayOf(today), 7 + DAYS[n1] - 1); take(i, 2); if (i > 0 && !used[i - 1] && ON.has(t[i - 1])) used[i - 1] = true; continue;
      }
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
      if (FULL.has(w) || (ON.has(w) && n1 && FULL.has(n1))) {
        const k = ON.has(w) && !FULL.has(w) ? i + 1 : i; r.date = nextOn(DAYS[t[k]], today); take(i, k - i + 1); continue;
      }
      if ((w === 'in' || w === 'через') && n1 && n2 && (/^(\d+|a|one|two|three)$/.test(n1) || RU_NUM[n1]) && /^(days?|weeks?|дня|дней|недели|недель)$/.test(n2)) {
        const n = { a: 1, one: 1, two: 2, three: 3 }[n1] || RU_NUM[n1] || +n1;
        r.date = addDays(today, /^(week|недел)/.test(n2) ? n * 7 : n); take(i, 3); continue;
      }
      if (w === 'через' && n1 === 'неделю') { r.date = addDays(today, 7); take(i, 2); continue; }
      {
        let k = i; if (ON.has(w) && n1) k = i + 1;
        const x = t[k];
        if ((m = x && x.match(/^(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2}|\d{4}))?$/))) {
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
        if ((m = t[j] && t[j].match(/^(\d{1,2})(st|nd|rd|th|-?го|-?е)$/)) && +m[1] <= 31) {
          const s = nextDom(+m[1]); if (s) { const c = /^числ[ао]$/.test(t[j + 1] || '') ? 1 : 0; r.date = s; take(i, j - i + 1 + c); continue; }
        }
        if ((m = t[j] && t[j].match(/^(\d{1,2})$/)) && +m[1] <= 31 && /^числ[ао]$/.test(t[j + 1] || '')) { // "15 числа"
          const s = nextDom(+m[1]); if (s) { r.date = s; take(i, j - i + 2); continue; }
        }
      }
    }
    // Pass 2: short day names only where context says it's a day ("gym mon 18:00", "call bob sat", not "buy sun cream")
    for (let i = 0; i < t.length; i++) {
      if (used[i]) continue;
      let k = i; if (t[i] === 'on' || t[i] === 'by' || ON.has(t[i])) k = i + 1;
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
    while (words.length > 1 && /^(on|at|by|в|во|на|к|до|по)$/.test(norm(words[0]))) words.shift();
    const title = words.join(' ').replace(/[\s,;:–-]+$/, '').trim()
      .replace(/^(?:remind me(?: to)?|напомни(?:те)?|напомнить|напоминание)(?:\s+|$)(?:(?:мне|себе)(?:\s+|$))?(?:(?:про|о|об|что|чтобы)\s+)?/i, '').trim();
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
/* Russian words change their endings (картошка, картошки, картошку), so Russian keywords are stems: a Cyrillic word
   matches a stem it starts with (stems of 3 letters only match short words, so сыр doesn't catch сырники). */
const yo = s => String(s || '').toLowerCase().replace(/ё/g, 'е');
const cyr = w => /[а-я]/.test(w);
const ruSet = s => new Set(s.split(' ').filter(Boolean));
const ruHit = (set, w) => { for (const st of set) if (w === st || (w.startsWith(st) && (st.length >= 4 || w.length <= st.length + 2))) return true; return false; };
const RU_CAT = {
  gym: 'спортзал зал тренировк качалк жим присед штанг гантел пресс', move: 'бег пробежк прогулк гулять ходьб плаван бассейн велосипед футбол йог растяжк спорт теннис',
  food: 'приготов готовить обед ужин завтрак поесть еда рецепт испечь перекус', shop: 'купить купи магазин покупк заказ одежд вернуть',
  study: 'учеб учить читать чтение математ домашк эссе лекци пар семинар экзамен зачет курсов конспект занят повтор', work: 'работ код письм почт проект отчет резюме собеседован смен',
  social: 'позвонить звонок встреч встретит друг друз вечеринк мам пап маме папе семь день рожден свидани навестит', home: 'убрат уборк стирк стират помыть посуд пылесос мусор комнат',
  rest: 'спать сон отдых отдохнут медитац вздремн', health: 'врач стоматолог аптек лекарств таблетк душ вода воды витамин протеин креатин запис',
  money: 'оплатить заплатить аренд счет банк бюджет деньг', travel: 'поезд автобус поездк самолет рейс вокзал аэропорт такси', music: 'музык гитар пианино петь репетиц',
};
CAT.forEach(c => { c[3] = ruSet(RU_CAT[c[0]] || ''); });
function look(t) {
  let icon = ICONS[t.icon] ? t.icon : null, color = COLORS[t.color] ? t.color : null;
  if (!icon || !color) {
    const words = yo(t.title).split(/[^a-zа-я]+/).filter(Boolean);
    const hit = CAT.find(c => words.some(w => c[2].has(w) || (cyr(w) && ruHit(c[3], w)))) || ['spark', 'peri'];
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
window.__vasekT = { get S() { return S; }, get SND() { return SND; }, sound: (k, v) => soundPlay(k, v), stop: () => soundStop(true), useCtx: x => { ac = x; }, add: () => openAdd(), go: v => v === 'home' ? tabGo('home') : v === 'focus' ? go('focus') : v === 'life' ? lifeGo(null) : go(v, todayStr()) }; // and by the sound and layout tests

const S = {
  tasks: new Map(), habits: new Map(), focus: null, fphase: null, fdraft: null, flog: null, hdOpen: false, habitsLoaded: false, settingsLoaded: false, settings: { reviewTime: '21:00', focusWork: 25, focusBreak: 5, remindLead: 10, dayStart: '07:00', dayEnd: '23:00' }, unsOpen: false, hAdd: false, hdOpen: false, routines: new Map(), year: new Date().getFullYear(), q: '',
  view: window.__VASEK_START || 'home', day: todayStr(), week: null, month: todayStr().slice(0, 7),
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
  lifeConnect(db, uid); homeConnect(db, uid); sleepConnect(db, uid);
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
  if (!isWide()) h += dueSoon().slice(0, 4).map(dueTile).join('') + lifeTiles();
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
  h += `<aside class="uns${S.unsOpen ? ' open' : ''}" id="uns" data-keep>${wide ? deadlinesBlock() + lifeBlock() + habitsBlock(d) + routineChips(d) : ''}` +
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
  if (S.view === 'home') return; // Home already shows today's habits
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
function soundPlay(kind, vol = FSET().focusVol) {
  if (SND.kind === kind) { if (SND.master && ac) SND.master.gain.setTargetAtTime(volGain(vol), ac.currentTime, 0.1); return; }
  soundStop(); if (!kind || kind === 'off') return;
  const c = audio(); if (!c) return;
  const master = c.createGain(), lim = c.createDynamicsCompressor(); master.gain.value = 0; // a limiter so a loud crackle can never distort
  lim.threshold.value = -18; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.002; lim.release.value = 0.15;
  master.connect(lim); lim.connect(c.destination);
  master.gain.setTargetAtTime(volGain(vol), c.currentTime, 0.6); // gentle fade in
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
  if (S.fpreview || S.ssnd) return;
  if ((want || 'off') !== (SND.kind || 'off')) soundPlay(want);
}
/* keep the screen on while a session runs (Wake Lock) */
let wake = null;
async function wakeSync() {
  const f = S.focus, st = fstate(f), want = ((FSET().focusAwake && f && st && st.phase !== 'done' && !f.pausedAt) || lifeAwake()) && document.visibilityState === 'visible'; // a workout keeps the screen on too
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
  if (!st || onView) { if (!lifeBar(bar)) bar.hidden = true; return; }
  bar.dataset.act = 'focus-show';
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
    if (S.ssnd) lifeAct('sl-stop');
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
  let h = '<section class="month" data-keep><div class="mgrid">' + ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<div class="mh">${x}</div>`).join('');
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
  const y = S.year, td = todayStr(), M = yearMetric(S.ymet), D = M.D;
  let total = 0, cnt = 0, best = null;
  for (const [d, n] of Object.entries(D)) if (d.startsWith(y + '-') && n > 0) { total += n; cnt++; if (!best || n > D[best]) best = d; }
  let h = `<section class="year" data-keep style="--yc:${M.col}">${ymetSeg(M.k)}<p class="ysum">${M.sum(y, total, cnt, best)}</p><div class="ygrid">`;
  for (let m = 1; m <= 12; m++) {
    const first = y + '-' + V.pad(m) + '-01', off = V.weekday(first) - 1, n = V.dim(y, m);
    h += `<div class="ym"><button class="ymh" data-act="ymonth" data-v="${y}-${V.pad(m)}">${V.MONTH_LONG[m - 1].slice(0, 3)}</button><div class="ymg">` + '<i></i>'.repeat(off);
    for (let d = 1; d <= n; d++) { const ds = y + '-' + V.pad(m) + '-' + V.pad(d), c = D[ds] || 0, lb = V.fmtDay(ds) + ': ' + (c ? M.say(c) : 'nothing');
      h += `<button class="yd l${M.lvl(c)}${ds === td ? ' td' : ''}${ds > td ? ' fut' : ''}" data-act="openday" data-d="${ds}" aria-label="${esc(lb)}" title="${esc(lb)}"></button>`; }
    h += '</div></div>';
  }
  return h + '</div><div class="ylegend"><span>Less</span><i class="yd l0"></i><i class="yd l1"></i><i class="yd l2"></i><i class="yd l3"></i><i class="yd l4"></i><span>More</span></div></section>';
}
const mseg = v => `<div class="seg mseg" role="group" aria-label="Month or year"><button data-act="mview" data-v="month" aria-pressed="${v === 'month'}">Month</button><button data-act="mview" data-v="year" aria-pressed="${v === 'year'}">Year</button></div>`;

/* ---------- search (TickTick's quick search) ---------- */
function searchHTML() {
  return `<div class="sh-h"><h2 id="shTitle">Search</h2>${xBtn}</div><div class="fld"><input class="tin" id="s-q" type="search" placeholder="Search everything" value="${esc(S.q || '')}" aria-label="Search everything" enterkeyhint="search"></div><div id="s-res">${searchResults()}</div>`;
}
function searchResults() {
  const raw = (S.q || '').trim(), q = raw.toLowerCase(), td = todayStr();
  if (!q) return searchHint();
  const hits = [...S.tasks.values()].filter(t => [t.title, t.notes, ...(t.subtasks || []).map(x => x.text)].join('\n').toLowerCase().includes(q)), [nav, more] = searchMore(raw);
  if (!hits.length) return nav || more ? nav + more : `<p class="empty">Nothing matches “${esc(raw)}”. Try a shorter word.</p>`;
  const when = t => t.repeat ? (V.occursOn(t, td) ? td : V.nextOccurrence(t, td)) : t.date;
  const up = [], none = [], past = [];
  for (const t of hits) { const d = when(t); if (!t.repeat && t.done) past.push(t); else if (d && d < td) past.push(t); else if (d || t.week) up.push(t); else none.push(t); }
  up.sort((a, b) => (when(a) || a.week).localeCompare(when(b) || b.week));
  past.sort((a, b) => (when(b) || '').localeCompare(when(a) || ''));
  const grp = (title, L) => L.length ? `<h3 class="sgh">${title} <span class="n">${L.length}</span></h3>` + L.slice(0, 40).map(t => rowHTML(occ(t, t.repeat ? when(t) : null), { tag: whenLabel(t.repeat ? when(t) : t.date, t.week) })).join('') : '';
  return nav + grp('Coming up', up) + grp('No date', none) + grp('Done or past', past) + more;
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
  } else if (S.view === 'life') {
    const L = lifeHead(); h1 = L.h1; sub = L.sub; here = true; jl = '';
  } else if (S.view === 'home') {
    const L = homeHead(); h1 = L.h1; sub = L.sub; here = true; jl = '';
  } else if (S.view === 'year') {
    h1 = String(S.year); sub = 'Every square is a day'; here = S.year === +td.slice(0, 4); jl = 'This year';
  } else {
    const [y, m] = S.month.split('-').map(Number);
    h1 = V.MONTH_LONG[m - 1]; sub = String(y); here = S.month === td.slice(0, 7); jl = 'This month';
  }
  $('#h1').textContent = h1; $('#sub').textContent = sub;
  document.querySelectorAll('.top [data-act=prev],.top [data-act=next]').forEach(b => { b.hidden = !isCal(S.view); });
  const cs = $('#cseg'); if (cs) { cs.hidden = !isCal(S.view); const ch = isCal(S.view) ? calSegHTML() : ''; if (cs.innerHTML !== ch) cs.innerHTML = ch; }
  const bk = $('#back'); if (bk) { bk.hidden = !(S.view === 'life' && S.life); $('.top').classList.toggle('subv', !bk.hidden); }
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
    if (b.dataset.v === (isCal(S.view) ? 'cal' : S.view)) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  document.body.classList.toggle('noqa', S.view === 'life' && (S.life === 'gym' || S.life === 'sleep'));
  qaSync(); document.body.classList.toggle('nightmode', !!S.night);
}
function render() {
  if (S.dragging) return;
  homeFresh();
  renderHeader();
  const main = $('#main'), key = S.view + (S.view === 'day' ? S.day : S.view === 'week' ? S.week : S.view === 'focus' ? '' : S.view === 'life' ? (S.life || '') : S.view === 'home' ? '' : S.view === 'year' ? S.year + S.ymet : S.month);
  const keep = S.lastKey === key ? [...main.querySelectorAll('[data-keep]')].map(el => el.scrollTop) : null;
  const ae = document.activeElement, fid = ae && ae.id && main.contains(ae) && ae.tagName === 'INPUT' ? ae.id : null, fval = fid ? ae.value : ''; // keep typing focus across redraws
  main.innerHTML = S.view === 'home' ? homeHTML() : S.view === 'day' ? dayHTML() : S.view === 'week' ? weekHTML() : S.view === 'focus' ? focusViewHTML() : S.view === 'life' ? lifeHTML() : S.view === 'year' ? yearHTML() : monthHTML();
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
  fUpdate(); remindSync();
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
  if (q && q.habit) return homePreview(q, pv);
  if (q && q.life) return lifePreview(q, pv);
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
    '</div>' + (q.repeat && q.repeat.type === 'daily' && !q.start && q.title ? '<button type="button" class="chip mkh" data-act="qa-habit">' + CHECK + 'Make it a daily habit instead</button>' : '') + lifeTaskChip(q) + '<p>Tap a detail to change it, or press Add.</p>';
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
  S.sheet = null; F = null; R = null; S.rvPick = null; lifeClose(was);
  $('#scrim').hidden = true; $('#sheet').innerHTML = '';
  fUpdate();
  if (was !== 'review') setTimeout(maybeReview, 300);
  setTimeout(maybeHabits, 350);
}
function renderSheet() {
  const sh = $('#sheet'), top = sh.scrollTop;
  homeFresh();
  sh.innerHTML = S.sheet === 'form' ? formHTML() : S.sheet === 'review' ? reviewHTML() : S.sheet === 'settings' ? settingsHTML()
    : S.sheet === 'habits' ? habitsSheetHTML() : S.sheet === 'habits-today' ? habitsTodayHTML()
    : S.sheet === 'routines' ? routinesHTML() : S.sheet === 'routine' ? routineHTML() : S.sheet === 'search' ? searchHTML() : S.sheet === 'focusopts' ? focusOptsHTML()
    : S.sheet === 'text' ? textHTML() : S.sheet === 'import' ? importHTML() : S.sheet === 'hedit' ? heditHTML() : S.sheet === 'wrev' ? wrHTML() : (sleepSheet(S.sheet) ?? lifeSheet(S.sheet));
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
  if (!S.loaded || lead === -1 || lead == null || NATIVE) return; // the phone app sends real notifications instead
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
  const data = { app: 'vasek', version: 1, exportedAt: new Date().toISOString(), settings: S.settings, tasks: strip(S.tasks), habits: strip(S.habits), routines: strip(S.routines), focusLog: (S.flog && S.flog.days) || {}, focusTags: (S.flog && S.flog.tags) || {}, life: lifeExport(), me: S.me };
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
  if (d.settings) { if (d.settings.theme) applyTheme(d.settings.theme); for (const k of ['reviewTime', 'focusWork', 'focusBreak', 'remindLead', 'dayStart', 'dayEnd', 'theme', 'focusLong', 'focusEvery', 'focusAuto', 'focusAwake', 'focusGoal', 'focusSound', 'focusVol', 'focusMode', 'sleep', 'home', 'areas', 'comp']) if (d.settings[k] != null) S.settings[k] = d.settings[k]; saveSettings(); }
  if (d.focusLog && typeof d.focusLog === 'object') { const days = Object.assign({}, d.focusLog, (S.flog && S.flog.days) || {}), tags = Object.assign({}, d.focusTags || {}, (S.flog && S.flog.tags) || {}); S.flog = { days, tags }; if (store.flog) queue('flog', () => store.flog.set({ days, tags })); }
  lifeImport(d.life);
  if (d.me && typeof d.me === 'object') saveMe({ days: d.me.days || {}, weeks: d.me.weeks || {} });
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
  if (due) S.reviewDue = true; // the evening card on Home replaces the pop-up; "Choose for each" opens the list
}
function reviewHTML() {
  const list = reviewCandidates(), reps = reviewRepeats(), td = todayStr();
  const wk = V.weekday(td) === 7 ? 'Next week' : 'Later this week';
  let h = `<div class="sh-h"><h2 id="shTitle">Left to do</h2>${xBtn}</div>`;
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
    `<div class="fld"><label for="s-rev">Evening starts at</label><select class="sel num" id="s-rev">${opts.map(o => `<option${o === S.settings.reviewTime ? ' selected' : ''}>${o}</option>`).join('')}</select>` +
    '<p class="note-s">From this time, Home switches to evening: what got done, moving what’s left, tomorrow and winding down. Anything you miss shows up the next morning.</p></div>' +
    '<div class="fld"><span class="lb">Home</span><button class="btn" data-act="h-edit">Edit Home</button><p class="note-s">Hide or reorder cards, choose the numbers at the top, turn off areas you don’t use, and name your companion.</p></div>' +
    `<div class="fld"><span class="lb">Today’s timeline shows</span><div class="line"><select class="sel num" id="s-ds" aria-label="Timeline starts at">${Array.from({ length: 13 }, (_, i) => V.pad(i) + ':00').map(o => `<option${o === (S.settings.dayStart || '07:00') ? ' selected' : ''}>${o}</option>`).join('')}</select>` +
    `<span style="color:var(--mut)">to</span><select class="sel num" id="s-de" aria-label="Timeline ends at">${Array.from({ length: 10 }, (_, i) => V.pad(15 + i) + ':00').map(o => `<option${o === (S.settings.dayEnd || '23:00') ? ' selected' : ''}>${o}</option>`).join('')}</select></div>` +
    '<p class="note-s">Hours outside this are hidden so your whole day fits on the screen. If a task is earlier or later, the timeline stretches to show it.</p></div>' +
    `<div class="fld"><span class="lb">Focus timer</span><div class="line"><label for="s-fw" style="font-size:var(--t1);color:var(--mut)">Focus</label><select class="sel num" id="s-fw">${[15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 90].map(n => `<option value="${n}"${n === (S.settings.focusWork || 25) ? ' selected' : ''}>${n} min</option>`).join('')}</select>` +
    `<label for="s-fb" style="font-size:var(--t1);color:var(--mut)">Break</label><select class="sel num" id="s-fb">${[1, 2, 3, 5, 10, 15, 20, 30].map(n => `<option value="${n}"${n === (S.settings.focusBreak || 5) ? ' selected' : ''}>${n} min</option>`).join('')}</select></div>` +
    '<p class="note-s">These are the starting lengths on the Focus tab. You can also start focus from a task: tap it, then Focus.</p></div>' +
    `<div class="fld"><label for="s-rem">${NATIVE ? 'Task reminders' : 'Reminder while Vasek is open'}</label><select class="sel" id="s-rem">${[[-1, 'Off'], [0, 'At the start time'], [5, '5 min before'], [10, '10 min before'], [15, '15 min before'], [30, '30 min before']].map(([v, l]) => `<option value="${v}"${v === (S.settings.remindLead ?? 10) ? ' selected' : ''}>${l}</option>`).join('')}</select>` +
    (NATIVE ? '<p class="note-s">Sent as phone notifications, even when Vasek is closed.</p></div>' : '<p class="note-s">For a reminder when Vasek is closed, use the Vasek app on your phone, or open a task with a time and tap Add to Google Calendar.</p></div>') +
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
  if (view === 'life') return lifeGo(d);
  if (isCal(view)) setCalv(view);
  S.view = view; render();
}
function shiftMonth(ym, n) { let [y, m] = ym.split('-').map(Number); m += n; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return y + '-' + V.pad(m); }
document.addEventListener('click', e => {
  if (Date.now() < S.noClick) { e.preventDefault(); e.stopPropagation(); return; }
  const b = e.target.closest('[data-act]');
  if (!b) { if (e.target.id === 'scrim' && S.sheet !== 'form') closeSheet(); return; }
  const act = b.dataset.act, host = b.closest('[data-id]'), id = host ? host.dataset.id : null, hd = host ? host.dataset.date || null : null, v = b.dataset.v;
  switch (act) {
    case 'tab': tabGo(v); break;
    case 'prev': case 'next': {
      const n = act === 'prev' ? -1 : 1;
      if (S.view === 'day') S.day = V.addDays(S.day, n); else if (S.view === 'week') S.week = V.addDays(S.week, 7 * n); else if (S.view === 'year') S.year += n; else S.month = shiftMonth(S.month, n);
      render(); break;
    }
    case 'jump': go(S.view, todayStr()); break;
    case 'openday': go('day', b.dataset.d); break;
    case 'mview': if (v === 'year') go('year', (S.month || todayStr()) + '-01'); else { S.month = S.view === 'year' ? (S.year === +todayStr().slice(0, 4) ? todayStr().slice(0, 7) : S.year + '-01') : S.month; S.view = 'month'; render(); } break;
    case 'ymonth': go('month', v + '-01'); break;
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
    case 'habit': { const r = b.closest('[data-hid]'); toggleHabit(r.dataset.hid, S.sheet === 'habits-today' || S.view === 'home' ? todayStr() : S.day, r); if (S.sheet === 'habits-today') setTimeout(() => { renderSheet(); if (!habitList().some(x => !(x.doneDates || {})[todayStr()])) setTimeout(() => { if (S.sheet === 'habits-today') closeSheet(); }, 1300); }, 450); break; }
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
    default: if (!homeAct(act, b) && !sleepAct(act, b)) lifeAct(act, b, e);
  }
});
document.addEventListener('keydown', e => {
  const t = e.target;
  if (e.key === 'Escape') { if (S.sheet) closeSheet(); else if (t.id === 'qain' && t.value) clearQA(); else if (S.adding) closeAdd(); return; }
  if (lifeKey(e)) return;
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
  if (homeInput(e) || sleepInput(e) || lifeInput(e)) return;
  if (t.id === 'qain') { const v = t.value.trim(); S.qa = v ? parseQA(v) : null; renderPreview(); }
  if (t.id === 'r-name' && R) { R.name = t.value; return; }
  if (t.id === 'fo-vol') { S.settings.focusVol = +t.value; if (SND.master && ac && !S.ssnd) SND.master.gain.setTargetAtTime(volGain(S.settings.focusVol), ac.currentTime, 0.05); clearTimeout(S.volT); S.volT = setTimeout(saveSettings, 600); return; }
  if (t.id === 's-q') { S.q = t.value; const r = $('#s-res'); if (r) r.innerHTML = searchResults(); return; }
  if (!F) return;
  if (t.id === 'f-title') F.title = t.value;
  if (t.id === 'f-notes') F.notes = t.value;
});
document.addEventListener('change', e => {
  const t = e.target;
  if (homeChange(e) || sleepChange(e) || lifeChange(e)) return;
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
  const q = S.qa; if (q && q.habit) { if (homeSubmit(q)) clearQA(); return; }
  if (q && q.life) { if (lifeSubmit(q)) clearQA(); return; }
  if (!q || !q.title || !store.tasks) return;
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
  lifeDaily(); homeTick();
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

/* ---------- start-up screen: the lion, a sun or moon for the time of day, your line, and a look at today ---------- */
function bootLine() { // "Thursday 10/12, 3 things to do, alarm 07:30"
  const td = todayStr(), parts = [V.DAY_LONG[V.weekday(td)] + ' ' + V.ddmm(td)];
  if (S.loaded) { const L = itemsOn(td), k = L.filter(o => !o.done).length; parts.push(!L.length ? 'a clear day' : k ? plural(k, 'thing') + ' to do' : 'all done today'); }
  const nx = S.sleep && typeof nextAlarm === 'function' ? nextAlarm() : null;
  if (nx && nx.at - Date.now() < 18 * 3600e3) parts.push('alarm ' + hhmm(nx.at));
  return parts.join(', ');
}
function boot() {
  const el = $('#boot'), tx = $('#bootTxt'), sub = $('#bootSub'), line = 'Wake up, daddy\u2019s home.';
  if (!el) return;
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const h = new Date().getHours();
  el.dataset.sky = h >= 5 && h < 10 ? 'dawn' : h >= 10 && h < 17 ? 'day' : h >= 17 && h < 21 ? 'dusk' : 'night';
  let i = 0;
  const type = () => { tx.textContent = line.slice(0, ++i); if (i < line.length) setTimeout(type, reduce ? 0 : 40); };
  setTimeout(type, reduce ? 0 : 420);
  const glance = () => { if (!sub || !el.isConnected) return; try { sub.textContent = bootLine(); sub.classList.add('on'); } catch (_) {} };
  setTimeout(glance, reduce ? 0 : 950);
  setTimeout(glance, 1500); // again, in case your tasks arrived in between
  const end = () => { el.classList.add('gone'); setTimeout(() => el.remove(), 500); };
  setTimeout(end, reduce ? 1400 : 2300);
  el.addEventListener('click', end);
}
boot();

/* ---------- stale copy check (stand-alone app only) ----------
   The page's look and this code are built together and share a build number. If a saved copy of the page is older
   than the code (an update only half arrived), clear the saved copies and reload once, so the update shows in full. */
(function freshen() {
  const want = '202612100950'; if (!window.VASEK_HOST || want.startsWith('__')) return;
  const have = getComputedStyle(document.documentElement).getPropertyValue('--build').replace(/["'\s]/g, '');
  if (have === want) return;
  try { if (sessionStorage.getItem('vasek.fresh') === want) return; sessionStorage.setItem('vasek.fresh', want); } catch (_) { return; }
  const sw = navigator.serviceWorker ? navigator.serviceWorker.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister()))) : Promise.resolve();
  const cs = window.caches ? caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k)))) : Promise.resolve();
  Promise.all([sw, cs]).catch(() => {}).then(() => location.reload());
})();

/* ---------- start ---------- */
// Long-press the app icon on Android for these (manifest "shortcuts"): ?a=add, ?a=focus, ?a=week, ?a=spend, ?a=shop
// Sharing a link or text to Vasek from another app arrives as ?st=title&sx=text&su=link (manifest "share_target")
const QS = (() => { try { return new URLSearchParams(location.search); } catch (_) { return new URLSearchParams(); } })();
const LAUNCH = QS.get('a'), SHARED = (QS.get('st') || QS.get('sx') || QS.get('su')) ? { title: QS.get('st') || '', text: QS.get('sx') || '', url: QS.get('su') || '' } : null;
if (LAUNCH || SHARED) { try { history.replaceState(null, '', location.pathname); } catch (_) {} }
S.week = curWeek();
try { S.ndOpen = localStorage.getItem('vasek.nd') === '1'; S.unsOpen = localStorage.getItem('vasek.uns') === '1'; } catch (_) {}
// refit Today when the window changes size (rotating the phone, resizing the laptop window)
let rzT = 0; window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { if (!S.dragging && !S.sheet) render(); }, 120); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!S.dragging) render(); });
document.addEventListener('focusout', e => { if (e.target.id === 'h-inline' && !e.target.value.trim()) setTimeout(() => { if (S.hAdd && !(document.activeElement && document.activeElement.id === 'h-inline')) { S.hAdd = false; render(); } }, 200); });
function startApp() { // called at the very end, once every part of Vasek is defined
  render();
  setStatus('loading');
  connect();
  const later = f => setTimeout(f, document.getElementById('boot') ? 2500 : 50);
  if (LAUNCH === 'focus') go('focus');
  else if (LAUNCH === 'week') go('week', todayStr());
  else if (LAUNCH === 'add') later(() => openAdd());
  else if (LAUNCH === 'spend') { lifeGo('money'); later(() => lifeAct('m-new')); }
  else if (LAUNCH === 'shop') { lifeGo('shop'); later(() => { const el = $('#qain'); if (el) el.focus(); }); }
  lifeShared(); sleepStart();
}

/* =====================================================================================================
   LIFE: Money, Shopping, Gym and Sleep, plus sharing things into Vasek from other apps.
   Research behind the design (December 2026):
   - Navigation: a bottom bar should hold 3-5 destinations (Material / Android guidance), so the four new areas
     share one "Life" tab, a hub with a live tile for each, instead of turning five tabs into nine.
   - Money: one "safe to spend" number, like PocketGuard's "In My Pocket": what's in the bank, minus the bills due
     before money next comes in, spread over the days until then. People want real-time feedback while spending
     (CFPB), and typing each spend in by hand keeps the "pain of paying" that card payments take away.
     English student loans arrive at the start of each term, so it counts down to the next payment, not a month end.
   - Subscriptions: a manual list (like Bobby) with monthly and yearly totals, free-trial end dates and alerts on Today.
     Payments are added to spending automatically on their date, so the balance stays right.
   - Shopping: items sorted into supermarket aisles automatically (Bring!, AnyList), "buy again" from what you've
     bought before, ticked items drop into the trolley, and the shop's total goes straight into Money.
   - Gym: last time's weights and reps beside every set, one tap to log a set, a rest timer that starts itself
     (Hevy, Strong), personal bests by estimated one-rep max (Epley: weight x (1 + reps/30)). Default rest is
     3 minutes for big lifts and 60-90 s for small ones: longer rests built more strength and muscle (Schoenfeld 2016).
   - Sleep: a fixed wake time and a bedtime worked back from it, an hour of wind-down (NHS advice), sleep sounds that
     fade out on a timer, and breathing: 5 minutes of cyclic sighing lifted mood more than mindfulness
     (Balban et al., Cell Reports Medicine 2023), plus box and 4-7-8 breathing.
   Data, all under data/users/<uid>/ (nothing here is shared with anyone):
     money                  { bal:{p,d,at}, pay:{d,p}, subs:{id:{n,p,cyc,day,next,trial,c,at}}, learn:{word:category} }
     money/months/<YYYY-MM> { tx:{id:{k:'out'|'in', p:pence, c:category, n:note, d:'YYYY-MM-DD', at:ms, s?:subId}} }
     shop                   { items:{id:{n,q,c,done,at}}, hist:{key:{n,c,k:count,t:ms}}, cat:{key:aisle} }
     gym                    { plans:{id:{n,ex:[{x,sets,rest}],at,last}}, custom:{id:{n,g,k,rest}}, live:{workout in progress}|null }
     gym/months/<YYYY-MM>   { w:{id:{n,s,e,ex:[{x,sets:[{w,r}]}],v,pr}} }
   Writes merge into these documents, so the phone and laptop adding things at the same time never overwrite each
   other. A deleted entry is written as null and skipped when reading.
   ===================================================================================================== */
Object.assign(S, { life: null, money: null, mtx: {}, mtxLoaded: false, shop: null, gym: null, gwk: {}, glive: null, gliveAt: 0,
  ssnd: null, lsh: null, lpick: null, lplan: null, mshow: 20, night: false, br: null });
const LS = { money: null, months: null, shop: null, gym: null, gmonths: null };
const LCOL = { money: 'mint', shop: 'peach', gym: 'sky', sleep: 'lav' };
const LP = { // extra icons (24px grid, stroked)
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  cart: 'M3 4h2l2.2 10.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.4-1.1L21 8H6M9 20h.01M17 20h.01',
  bag: 'M6 8h12l-1 12H7zM9 8a3 3 0 0 1 6 0',
  glass: 'M6 3h12l-1.5 7a4.5 4.5 0 0 1-9 0zM12 14.5V20M8 20h8',
  bus: 'M5 4h14v12H5zM5 11h14M8 19v-3M16 19v-3M8 14h.01M16 14h.01',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
  rep: 'M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h16M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4',
  ticket: 'M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4zM14 6v12',
  dots: 'M6 12h.01M12 12h.01M18 12h.01',
  pound: 'M15 6.5A3.5 3.5 0 0 0 9 9v9M7 13h6M6 18h11',
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
  play: 'M8 5.5v13l10.5-6.5z', stop: 'M7 7h10v10H7z',
  wind: 'M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7',
  more: 'M12 6h.01M12 12h.01M12 18h.01',
  share: 'M12 15V3M7 8l5-5 5 5M5 13v7h14v-7',
};
const lico = k => `<svg class="i" viewBox="0 0 24 24"><path d="${LP[k] || ICONS[k] || LP.dots}"/></svg>`;
const kept = o => Object.entries(o || {}).filter(([, v]) => v && typeof v === 'object');
function deep(a, b) {
  const o = Object.assign({}, a);
  for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? deep(o[k], b[k]) : b[k];
  return o;
}
function mergeTo(ref, key, part) { // write just the changed part; works offline
  if (!ref) return;
  const p = clone(part);
  queue(key, () => ref.merge ? ref.merge(p) : ref.get().then(s => ref.set(deep(s.exists ? s.data() : {}, p))));
}
const ymOf = d => d.slice(0, 7);
const LIFE_SHEETS = new Set(['spend', 'msetup', 'sub', 'item', 'shopdone', 'plan', 'expick', 'exm', 'gdone', 'wview', 'sleepset', 'breathe', 'shared']);

/* ---------- connecting ---------- */
function lifeConnect(db, uid) {
  try {
    LS.money = db.doc('data/users/' + uid + '/money'); LS.months = LS.money.collection('months');
    LS.shop = db.doc('data/users/' + uid + '/shop');
    LS.gym = db.doc('data/users/' + uid + '/gym'); LS.gmonths = LS.gym.collection('months');
  } catch (_) { return; }
  const redraw = () => { if (S.view === 'life' || S.view === 'day' || S.view === 'home') scheduleRender(); };
  LS.money.onSnapshot(s => {
    const x = s.data() || {};
    S.money = { bal: x.bal || null, pay: x.pay || null, subs: x.subs || {}, learn: x.learn || {} };
    moneyCatchUp(); redraw();
  }, () => {});
  LS.months.onSnapshot(s => {
    const m = {}; for (const d of s.docs) { const x = d.data(); m[d.id] = (x && x.tx) || {}; }
    S.mtx = m; S.mtxLoaded = true; moneyCatchUp(); redraw();
  }, () => {});
  LS.shop.onSnapshot(s => { const x = s.data() || {}; S.shop = { items: x.items || {}, hist: x.hist || {}, cat: x.cat || {} }; redraw(); }, () => {});
  LS.gym.onSnapshot(s => {
    const x = s.data() || {}, R = x.live || null, Lc = S.glive;
    S.gym = { plans: x.plans || {}, custom: x.custom || {} };
    if (Date.now() - S.gliveAt > 4000) { // a change from the other device (our own recent edits win)
      if (!R) S.glive = null; else if (!Lc || Lc.id !== R.id) S.glive = clone(R);
    }
    redraw();
  }, () => {});
  LS.gmonths.onSnapshot(s => { const m = {}; for (const d of s.docs) { const x = d.data(); m[d.id] = (x && x.w) || {}; } S.gwk = m; redraw(); }, () => {});
}

/* ---------- navigation ---------- */
function lifeGo(sub) {
  S.view = 'life'; S.life = sub || null; S.night = false;
  render();
  const lv = $('#main .lv'); if (lv) lv.scrollTop = 0;
}
function lifeHead() {
  const L = S.life;
  if (L === 'money') { const sf = safe(); return { h1: 'Money', sub: sf && sf.pay ? (sf.left >= 0 ? gbp(sf.left) + ' left today' : gbp(-sf.left) + ' over today') : 'Spending and subscriptions' }; }
  if (L === 'shop') { const n = shopItems().filter(i => !i.done).length; return { h1: 'Shopping', sub: n ? plural(n, 'thing') + ' to buy' : 'Shopping list' }; }
  if (L === 'gym') return { h1: 'Gym', sub: S.glive ? 'Workout in progress' : gymWeekText() };
  if (L === 'sleep') { const t = sleepTimes(), nx = nextAlarm(); return { h1: 'Sleep', sub: nx ? 'Alarm ' + hhmm(nx.at) + ' · ' + untilText(nx.at) : 'Lights out ' + V.fromMin(t.lo) + ' · up ' + V.fromMin(t.w) }; }
  if (L === 'insights') return { h1: 'Insights', sub: 'How your areas link up' };
  if (L === 'pet') return { h1: 'Companion', sub: 'Grows with everything you do' };
  return { h1: 'Life', sub: 'Your areas, insights and companion' };
}
function lifePlaceholder() {
  if (S.view !== 'life') return null;
  if (S.life === 'money') return isWide() ? 'Log spending… e.g. £4.50 meal deal, or +£20 from mum' : 'e.g. £4.50 lunch';
  if (S.life === 'shop') return isWide() ? 'Add to the list… e.g. milk, 2 bread, eggs' : 'Add milk, eggs…';
  return null;
}
function lifeHTML() {
  const body = S.life === 'insights' ? insightsHTML() : S.life === 'pet' ? petHTML() : S.life === 'money' ? moneyHTML() : S.life === 'shop' ? shopHTML() : S.life === 'gym' ? gymHTML() : S.life === 'sleep' ? sleepHome() : hubHTML();
  return `<section class="lv lv-${S.life || 'hub'}" data-keep><div class="lx">${body}</div></section>`;
}
function areaTile(k, cls = '') { // a live tile for one area, used on the Life hub and on Home
  const tile = (icon, big, label, sub, extra = '') => `<button class="${cls ? cls + ' ' : ''}ht" data-act="life-go" data-v="${k}" style="${tone(COLORS[LCOL[k]])}">` +
    `<span class="ht-h"><span class="cap">${lico(icon)}</span><b>${{ money: 'Money', shop: 'Shopping', gym: 'Gym', sleep: 'Sleep' }[k]}</b>${extra}</span>` +
    `<span class="ht-n num">${big}</span><span class="ht-l">${label}</span><span class="ht-s">${sub}</span></button>`;
  if (k === 'money') { const sf = safe(), wk = weekSpent();
    return sf && sf.pay ? tile('pound', gbp(Math.abs(sf.left), true), sf.left >= 0 ? 'left to spend today' : 'over today, tomorrow adjusts', esc(gbp(sf.perDay, true) + ' a day until ' + shortDay(sf.pay)))
      : tile('pound', gbp(wk, true), 'spent this week', S.money && S.money.bal ? 'Add your next payment date to see a daily amount' : 'Set up your balance for a daily amount'); }
  if (k === 'shop') { const todo = shopItems().filter(i => !i.done); return tile('cart', todo.length, todo.length === 1 ? 'thing to buy' : 'things to buy', todo.length ? esc(todo.slice(0, 3).map(i => i.n).join(', ') + (todo.length > 3 ? '…' : '')) : 'Your list is empty'); }
  if (k === 'gym') { const G = S.glive, last = workouts()[0];
    return G ? tile('gym', `<span id="hub-gel">${mmss(Date.now() - G.s)}</span>`, 'workout in progress', esc(G.n || 'Workout'), '<i class="ht-live"></i>')
      : tile('gym', gymWeek().n, gymWeek().n === 1 ? 'workout this week' : 'workouts this week', last ? esc((last.n || 'Workout') + ' · ' + shortDay(V.ymd(new Date(last.s)))) : 'No workouts logged yet'); }
  const T = sleepTileData();
  return S.ssnd ? tile('rest', soundLabel(S.ssnd.kind), S.ssnd.end ? 'fading out in ' + Math.max(1, Math.ceil((S.ssnd.end - Date.now()) / 60000)) + ' min' : 'playing', 'Tap to stop or change', '<i class="ht-live"></i>')
    : tile('rest', T.big, T.label, esc(T.sub));
}
function hubHTML() {
  const on = AREAS.map(a => a[0]).filter(areaOn), A = areaOn('money') ? subAlerts() : [];
  let h = on.length ? '<div class="hub">' + on.map(k => areaTile(k)).join('') + '</div>' : '';
  if (A.length) h += `<div class="card"><h2 class="ch">Payments coming up</h2>${A.map(x => subRow(x.s)).join('')}</div>`;
  return h + hubMore();
}

/* =====================================================================================================
   MONEY
   ===================================================================================================== */
const MCAT = [
  ['groc', 'Groceries', 'mint', 'cart', 'tesco aldi lidl sainsbury sainsburys asda morrisons coop co-op waitrose iceland groceries grocery supermarket food milk bread bigshop'],
  ['eat', 'Eating out', 'peach', 'food', 'mealdeal lunch coffee costa starbucks pret greggs mcdonalds maccies kfc nandos subway pizza takeaway deliveroo ubereats justeat dominos burger cafe breakfast dinner brunch snack snacks chippy kebab sushi wagamama'],
  ['out', 'Going out', 'lav', 'glass', 'pub club drinks drink bar pint pints nightout su cocktails'],
  ['trans', 'Transport', 'sky', 'bus', 'bus train uber taxi bolt trainline rail railcard fuel petrol parking tube oyster flight coach'],
  ['shop', 'Shopping', 'butter', 'bag', 'amazon asos primark clothes shoes jeans zara hm ebay vinted argos ikea jacket hoodie trainers'],
  ['bills', 'Bills and rent', 'rose', 'bolt', 'rent bill bills phone energy electric electricity gas water wifi internet broadband insurance council licence'],
  ['subs', 'Subscriptions', 'peri', 'rep', 'netflix spotify disney prime icloud youtube chatgpt claude subscription membership'],
  ['fun', 'Fun', 'butter', 'ticket', 'cinema game games steam playstation xbox concert gig festival hobby gift present book books'],
  ['health', 'Health', 'sage', 'health', 'gym boots pharmacy superdrug dentist doctor prescription vitamins protein creatine haircut barber skincare physio'],
  ['other', 'Other', 'lav', 'dots', ''],
].map(([k, n, c, i, w]) => ({ k, n, c, i, w: new Set(w.split(' ').filter(Boolean)) }));
const RU_MCAT = { // Russian notes, e.g. "обед 5.50", "такси 12"
  groc: 'продукт магазин супермаркет теско алди лидл',
  eat: 'обед ужин завтрак кофе кафе ресторан пицц шаурм бургер суши доставк перекус ланч',
  out: 'бар паб клуб выпивк коктейл тусовк',
  trans: 'автобус поезд электричк такси метро бензин парковк проезд самолет билет транспорт',
  shop: 'одежд обувь кроссовк куртк джинс футболк',
  bills: 'аренд квартир счет счета коммуналк свет газ электричеств интернет телефон связь страховк',
  subs: 'подписк',
  fun: 'кино игр концерт подар книг развлечен',
  health: 'аптек лекарств врач стоматолог витамин протеин спортзал зал стрижк парикмахер',
};
MCAT.forEach(c => { c.r = ruSet(RU_MCAT[c.k] || ''); });
const MIN = { k: 'in', n: 'Money in', c: 'mint', i: 'pound' };
const mcat = k => k === 'in' ? MIN : MCAT.find(c => c.k === k) || MCAT[MCAT.length - 1];
const noteWords = s => yo(s).replace(/[&']/g, '').split(/[^a-zа-я0-9-]+/).filter(Boolean);
function guessCat(note) {
  const w = noteWords(note), L = (S.money && S.money.learn) || {};
  for (const x of w) if (L[x] && MCAT.some(c => c.k === L[x])) return L[x];
  const pairs = w.slice(0, -1).map((x, i) => x + w[i + 1]); // "meal deal" → mealdeal
  for (const x of pairs.concat(w)) { const c = MCAT.find(c => c.w.has(x) || (cyr(x) && c.r && ruHit(c.r, x))); if (c) return c.k; }
  return 'other';
}
function pence(v) {
  let s0 = String(v ?? '').trim(); if (/^[-+]?£?\s*\d+,\d{1,2}$/.test(s0)) s0 = s0.replace(',', '.');
  const s = s0.replace(/[£,\s]/g, ''), neg = s.startsWith('-'), m = s.replace(/^[-+]/, '').match(/^(\d{1,7})(?:\.(\d{0,2}))?$/);
  if (!m) return null;
  const p = +m[1] * 100 + (m[2] ? +(m[2] + '0').slice(0, 2) : 0);
  return neg ? -p : p;
}
function gbp(p, short) {
  const v = Math.abs(p || 0) / 100;
  const s = short && (v >= 100 || Number.isInteger(v)) ? Math.round(v).toLocaleString('en-GB') : v.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (p < 0 ? '−' : '') + '£' + s;
}
const M = () => S.money || { bal: null, pay: null, subs: {}, learn: {} };
function allTx() {
  const out = [];
  for (const m in S.mtx) for (const [id, t] of kept(S.mtx[m])) if (t.d && t.p) out.push(Object.assign({}, t, { id, m }));
  return out.sort((a, b) => b.d.localeCompare(a.d) || (b.at || 0) - (a.at || 0));
}
function saveMoney(part) { S.money = deep(M(), part); mergeTo(LS.money, 'money', part); scheduleRender(); }
function putTx(id, t) {
  const m = ymOf(t.d); S.mtx[m] = Object.assign({}, S.mtx[m], { [id]: t });
  mergeTo(LS.months && LS.months.doc(m), 'mt' + m, { tx: { [id]: t } }); scheduleRender();
}
function dropTx(id, m) {
  S.mtx[m] = Object.assign({}, S.mtx[m], { [id]: null });
  mergeTo(LS.months && LS.months.doc(m), 'mt' + m, { tx: { [id]: null } }); scheduleRender();
}
// A spend counts against the balance if it happened after the balance was typed in (earlier ones are already in it)
const counts = (t, b) => !b || t.d > b.d || (t.d === b.d && (t.at || 0) > (b.at || 0));
function balanceNow() {
  const b = M().bal; if (!b) return null;
  let p = b.p; for (const t of allTx()) if (counts(t, b)) p += t.k === 'in' ? t.p : -t.p;
  return p;
}
function safe() {
  const m = M(); if (!m.bal) return null;
  const td = todayStr(), bal = balanceNow();
  const today = allTx().filter(t => t.d === td && t.k === 'out').reduce((a, t) => a + t.p, 0);
  const pay = m.pay && m.pay.d > td ? m.pay.d : null;
  if (!pay) return { bal, today, pay: null };
  const days = Math.max(1, dayDiff(td, pay)), bills = subsDue(V.addDays(td, 1), pay).reduce((a, x) => a + x.s.p, 0);
  const perDay = Math.floor((bal + today - bills) / days); // this morning's money, less bills, spread over the days left
  return { bal, today, pay, days, bills, perDay, left: perDay - today };
}
function weekSpent(from = V.mondayOf(todayStr())) { return allTx().filter(t => t.k === 'out' && t.d >= from && t.d <= todayStr()).reduce((a, t) => a + t.p, 0); }
// Subscriptions: next payment date moves on by its cycle; monthly ones keep their day of the month (31st → 28th/29th/30th)
const CYC = { w: ['Weekly', 'a week', 52 / 12], m: ['Monthly', 'a month', 1], q: ['Every 3 months', 'every 3 months', 1 / 3], y: ['Yearly', 'a year', 1 / 12] };
function addMonths(d, n, day) {
  let [y, m] = d.split('-').map(Number); m += n; while (m > 12) { m -= 12; y++; }
  const last = new Date(y, m, 0).getDate();
  return y + '-' + V.pad(m) + '-' + V.pad(Math.min(day || +d.slice(8), last));
}
const nextCycle = (d, s) => s.cyc === 'w' ? V.addDays(d, 7) : addMonths(d, s.cyc === 'y' ? 12 : s.cyc === 'q' ? 3 : 1, s.day);
const subList = () => kept(M().subs).map(([id, s]) => Object.assign({}, s, { id })).filter(s => s.next && s.p).sort((a, b) => a.next.localeCompare(b.next));
const perMonth = s => Math.round(s.p * CYC[s.cyc || 'm'][2]);
function subsDue(from, to) { // payments falling between two dates (to not included)
  const out = [];
  for (const s of subList()) { let d = s.next, n = 0; while (d < to && n++ < 60) { if (d >= from) out.push({ s, d }); d = nextCycle(d, s); } }
  return out.sort((a, b) => a.d.localeCompare(b.d));
}
function subAlerts() {
  const td = todayStr();
  return subList().map(s => ({ s, n: dayDiff(td, s.next) })).filter(x => x.n >= 0 && x.n <= (x.s.trial ? 3 : 1));
}
// On each day: payments due today or missed while the app was closed go into spending; money due in arrives
function moneyCatchUp() {
  if (!S.money || !S.mtxLoaded || !LS.money) return;
  const td = todayStr(), subs = {}, now = Date.now(); let n = 0;
  for (const s of subList()) {
    let d = s.next, k = 0;
    while (d <= td && k++ < 24) {
      const id = 's' + s.id + d.replace(/-/g, ''), m = ymOf(d);
      if (!(S.mtx[m] && S.mtx[m][id])) { putTx(id, { k: 'out', p: s.p, c: s.c || 'subs', n: s.n, d, at: now, s: s.id }); n++; }
      d = nextCycle(d, s);
    }
    if (d !== s.next) subs[s.id] = { next: d, trial: false };
  }
  if (Object.keys(subs).length) saveMoney({ subs });
  const pay = M().pay;
  if (pay && pay.d <= td && pay.p) {
    const id = 'p' + pay.d.replace(/-/g, ''), m = ymOf(pay.d);
    if (!(S.mtx[m] && S.mtx[m][id])) putTx(id, { k: 'in', p: pay.p, c: 'in', n: 'Money in', d: pay.d, at: now });
    saveMoney({ pay: null });
    setTimeout(() => toast(gbp(pay.p) + ' arrived. When does the next payment come in?', () => openMoneySetup(), 'Add date'), 1200);
  }
  if (n) setTimeout(() => toast(n === 1 ? 'A subscription payment was added to your spending.' : n + ' subscription payments were added to your spending.'), 900);
}
function moneyHTML() {
  const m = M(), sf = safe(), td = todayStr();
  let h = '';
  if (!S.money) h += '<div class="card"><p class="muted">Loading…</p></div>';
  else if (!m.bal) h += `<div class="card mhero setup"><h2 class="ch">See what's safe to spend</h2><p>Tell Vasek how much is in your account and when money next comes in (like your next student loan payment). It takes off your subscriptions and works out how much you can spend each day until then.</p>` +
    `<div class="row2"><button class="btn pri" data-act="m-setup">Set it up</button><button class="btn" data-act="m-new">Just log spending</button></div></div>`;
  else if (!sf.pay) h += `<div class="card mhero"><span class="mh-l">In your account</span><b class="mh-n num">${gbp(sf.bal)}</b>` +
    `<p>${m.pay && m.pay.d <= td ? 'Did your money arrive? Update your balance and add the next payment date.' : 'Add when money next comes in, and Vasek will show how much you can spend each day until then.'}</p>` +
    `<div class="row2"><button class="btn pri" data-act="m-setup">Add next payment</button><button class="btn" data-act="m-new">Log spending</button></div></div>`;
  else {
    const over = sf.left < 0, short = sf.perDay < 0;
    h += short ? `<div class="card mhero over"><span class="mh-l">Short before ${shortDay(sf.pay)} by</span><b class="mh-n num">${gbp(sf.bills - sf.bal)}</b><p>Your payments before money comes in add up to more than you have. Spend only what you must, and check your balance is right.</p>`
      : `<div class="card mhero${over ? ' over' : ''}"><span class="mh-l">${over ? 'Over today’s amount by' : 'Left to spend today'}</span><b class="mh-n num">${gbp(Math.abs(sf.left))}</b>` +
      `<p>${gbp(sf.perDay)} a day for ${plural(sf.days, 'day')}, until money comes in on ${shortDay(sf.pay)}.${over ? ' Tomorrow’s amount adjusts.' : ''}</p>`;
    h += 
      `<div class="mh-f"><span>${gbp(sf.bal)} in the bank${sf.bills ? ' · ' + gbp(sf.bills) + ' of payments before then' : ''}</span><button class="lnk" data-act="m-setup">Update</button></div>` +
      `<div class="row2"><button class="btn pri" data-act="m-new">Log spending</button><button class="btn" data-act="m-new" data-v="in">Money in</button></div></div>`;
  }
  h += '<div class="mcols"><div>' + moneyWeek(sf) + subsCard() + '</div><div>' + catCard() + recentCard() + '</div></div>';
  return h;
}
function moneyWeek(sf) {
  const td = todayStr(), mon = V.mondayOf(td), tx = allTx().filter(t => t.k === 'out' && t.d >= mon && t.d <= V.addDays(mon, 6));
  const by = {}; for (const t of tx) by[t.d] = (by[t.d] || 0) + t.p;
  const max = Math.max(1, ...Object.values(by), sf && sf.pay && sf.perDay > 0 ? sf.perDay : 0), tot = tx.reduce((a, t) => a + t.p, 0);
  let b = '';
  for (let i = 0; i < 7; i++) {
    const d = V.addDays(mon, i), v = by[d] || 0;
    b += `<div class="fwd${d === td ? ' td' : ''}${d > td ? ' fut' : ''}" title="${V.fmtDay(d)}: ${gbp(v)}"><em class="num">${v ? gbp(v, true) : ''}</em><i style="height:${Math.max(3, Math.round(v / max * 76))}px"></i><span>${V.DAY_SHORT[i + 1].slice(0, 1)}</span></div>`;
  }
  const line = sf && sf.pay && sf.perDay > 0 ? `<div class="mline" style="bottom:${21 + Math.round(sf.perDay / max * 76)}px"><span>${gbp(sf.perDay, true)} a day</span></div>` : '';
  return `<div class="card"><h2 class="ch">This week <span class="cn num">${gbp(tot)}</span></h2><div class="mweek">${line}<div class="fw-b">${b}</div></div></div>`;
}
function catCard() {
  const td = todayStr(), m = ymOf(td), by = {};
  for (const t of allTx()) if (t.k === 'out' && ymOf(t.d) === m) by[t.c] = (by[t.c] || 0) + t.p;
  const rows = Object.entries(by).sort((a, b) => b[1] - a[1]), max = rows.length ? rows[0][1] : 1, tot = rows.reduce((a, r) => a + r[1], 0);
  const mn = V.MONTH_LONG[+m.slice(5) - 1];
  if (!rows.length) return `<div class="card"><h2 class="ch">${mn}</h2><p class="muted">Nothing spent yet this month.</p></div>`;
  return `<div class="card"><h2 class="ch">${mn} <span class="cn num">${gbp(tot)}</span></h2><div class="mcat">` + rows.map(([k, v]) => {
    const c = mcat(k);
    return `<div class="mc-r" style="${tone(COLORS[c.c])}"><span class="cap">${lico(c.i)}</span><span class="mc-t"><span class="mc-n"><b>${c.n}</b><span class="num">${gbp(v)}</span></span><i class="mc-bar"><i style="width:${Math.max(2, Math.round(v / max * 100))}%"></i></i></span></div>`;
  }).join('') + '</div></div>';
}
function txRow(t) {
  const c = mcat(t.c);
  return `<button class="mrow" data-act="m-edit" data-tid="${esc(t.id)}" data-m="${esc(t.m)}" style="${tone(COLORS[c.c])}"><span class="cap">${lico(c.i)}</span>` +
    `<span class="rt"><b>${esc(t.n || c.n)}</b><small>${t.s ? 'Subscription' : c.n}</small></span><span class="amt num${t.k === 'in' ? ' in' : ''}">${t.k === 'in' ? '+' : ''}${gbp(t.p)}</span></button>`;
}
function recentCard() {
  const all = allTx(), td = todayStr(), L = all.slice(0, S.mshow);
  if (!all.length) return '<div class="card"><h2 class="ch">Recent</h2><p class="muted">Nothing logged yet. Type something like <b>£4.50 meal deal</b> in the box at the bottom, or tap Log spending.</p></div>';
  let h = '<div class="card"><h2 class="ch">Recent</h2>', last = '';
  for (const t of L) {
    if (t.d !== last) { last = t.d; const dd = t.d === td ? 'Today' : t.d === V.addDays(td, -1) ? 'Yesterday' : V.fmtDay(t.d); const sum = all.filter(x => x.d === t.d && x.k === 'out').reduce((a, x) => a + x.p, 0); h += `<h3 class="mday">${dd}<span class="num">${sum ? gbp(sum) : ''}</span></h3>`; }
    h += txRow(t);
  }
  if (all.length > L.length) h += '<button class="btn wide" data-act="m-more">Show more</button>';
  return h + '</div>';
}
function subRow(s) {
  const n = dayDiff(todayStr(), s.next);
  const when = s.trial ? `Free trial ends ${n === 0 ? 'today' : n === 1 ? 'tomorrow' : shortDay(s.next)}, then ${gbp(s.p)} ${CYC[s.cyc || 'm'][1]}` : (n === 0 ? 'Payment today' : n === 1 ? 'Renews tomorrow' : 'Renews ' + shortDay(s.next));
  return `<button class="mrow" data-act="sub-edit" data-sid="${esc(s.id)}" style="${tone(COLORS.peri)}"><span class="cap">${lico('rep')}</span>` +
    `<span class="rt"><b>${esc(s.n)}</b><small class="${s.trial || n <= 1 ? 'soon' : ''}">${when}</small></span><span class="amt num">${gbp(s.p)}<small>${CYC[s.cyc || 'm'][1]}</small></span></button>`;
}
function subsCard() {
  const L = subList(), mo = L.reduce((a, s) => a + perMonth(s), 0);
  return `<div class="card"><h2 class="ch">Subscriptions${L.length ? ` <span class="cn num">${gbp(mo)} a month · ${gbp(mo * 12, true)} a year</span>` : ''}</h2>` +
    (L.length ? L.map(subRow).join('') : '<p class="muted">Add Spotify, Netflix, your phone contract and any free trials. Vasek adds each payment to your spending on its date, and warns you on Today the day before, or 3 days before a free trial ends.</p>') +
    '<button class="btn wide" data-act="sub-new">' + lico('plus') + 'Add a subscription</button></div>';
}
/* sheets: log spending, balance and payday, subscription */
function openSpend(t, k) {
  const td = todayStr();
  S.lsh = t ? { id: t.id, m: t.m, k: t.k, amt: (t.p / 100).toFixed(2).replace(/\.00$/, ''), note: t.n || '', c: t.k === 'in' ? null : t.c, d: t.d, s: t.s }
    : { k: k || 'out', amt: '', note: '', c: null, d: td };
  openSheet('spend');
  if (!t) setTimeout(() => { const el = $('#m-amt'); if (el) el.focus(); }, 80);
}
const catChips = cur => MCAT.map(c => `<button data-act="m-cat" data-v="${c.k}" aria-pressed="${c.k === cur}" style="${tone(COLORS[c.c])}">${lico(c.i)}${c.n}</button>`).join('');
function dayChips(act, cur) {
  const td = todayStr(), y = V.addDays(td, -1);
  return `<button data-act="${act}" data-v="${td}" aria-pressed="${cur === td}">Today</button><button data-act="${act}" data-v="${y}" aria-pressed="${cur === y}">Yesterday</button>`;
}
function spendHTML() {
  const L = S.lsh, out = L.k === 'out', c = L.c || guessCat(L.note), td = todayStr();
  return `<div class="sh-h"><h2>${L.id ? (out ? 'Edit spending' : 'Edit money in') : out ? 'Log spending' : 'Money in'}</h2>${xBtn}</div>` +
    (L.s ? '<p class="sub">This was added automatically from your subscriptions.</p>' : '') +
    `<div class="seg" role="group" aria-label="Spent or received"><button data-act="m-k" data-v="out" aria-pressed="${out}">Spent</button><button data-act="m-k" data-v="in" aria-pressed="${!out}">Money in</button></div>` +
    `<div class="fld"><label for="m-amt">Amount</label><div class="amt-in"><span>£</span><input id="m-amt" class="tin" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(L.amt)}"></div></div>` +
    `<div class="fld"><label for="m-note">${out ? 'What for' : 'From'}</label><input id="m-note" class="tin tsm" autocomplete="off" maxlength="80" placeholder="${out ? 'e.g. meal deal' : 'e.g. student loan'}" value="${esc(L.note)}"></div>` +
    (out ? `<div class="fld"><span class="lb">Category${L.c ? '' : ' <span class="muted">· picked from what you typed</span>'}</span><div class="seg mcats" id="m-cats">${catChips(c)}</div></div>` : '') +
    `<div class="fld"><span class="lb">When</span><div class="seg">${dayChips('m-day', L.d)}<input type="date" id="m-date" class="datein" max="${td}" value="${L.d}" aria-label="Pick a date"></div></div>` +
    `<div class="sh-f">${L.id ? '<button class="btn del" data-act="m-del">Delete</button>' : ''}<span class="sp"></span><button class="btn pri" data-act="m-save">${L.id ? 'Save' : out ? 'Log it' : 'Add it'}</button></div>`;
}
function spendSave() {
  const L = S.lsh, p = pence(L.amt);
  if (!p || p < 0) { toast('Type an amount, like 4.50'); const el = $('#m-amt'); if (el) el.focus(); return; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(L.d || '')) L.d = todayStr();
  const c = L.k === 'in' ? 'in' : (L.c || guessCat(L.note)), id = L.id || newId();
  const old = L.id && S.mtx[L.m] && S.mtx[L.m][L.id];
  const t = { k: L.k, p, c, n: cap(L.note.trim()).slice(0, 80), d: L.d, at: old ? old.at : Date.now() };
  if (L.s) t.s = L.s;
  if (old && L.m !== ymOf(L.d)) dropTx(L.id, L.m);
  putTx(id, t);
  const w = noteWords(L.note)[0];
  if (L.k === 'out' && L.c && w && L.c !== guessCat(L.note)) saveMoney({ learn: { [w]: L.c } }); // remember "pret" = Eating out
  closeSheet();
  if (!L.id) toast((L.k === 'in' ? 'Added ' : 'Logged ') + gbp(p) + (L.k === 'in' ? '' : ' · ' + mcat(c).n), () => dropTx(id, ymOf(t.d)));
}
function openMoneySetup() {
  const m = M(), bal = balanceNow();
  S.lsh = { bal: bal != null ? (bal / 100).toFixed(2).replace(/\.00$/, '') : '', payd: m.pay && m.pay.d > todayStr() ? m.pay.d : '', payp: m.pay && m.pay.p ? (m.pay.p / 100).toFixed(2).replace(/\.00$/, '') : '' };
  openSheet('msetup');
}
function msetupHTML() {
  const L = S.lsh, td = todayStr();
  return `<div class="sh-h"><h2>Your money</h2>${xBtn}</div><p class="sub">Only you can see this. Check your banking app for the exact figure.</p>` +
    `<div class="fld"><label for="ms-bal">How much is in your account right now?</label><div class="amt-in"><span>£</span><input id="ms-bal" class="tin" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(L.bal)}"></div></div>` +
    `<div class="fld"><label for="ms-payd">When does money next come in?</label><input type="date" id="ms-payd" class="tin tsm" min="${V.addDays(td, 1)}" value="${esc(L.payd)}">` +
    `<p class="hint2">Student Finance England pays your maintenance loan at the start of each term: late September or early October, January and April. Your exact dates are in your Student Finance account.</p></div>` +
    `<div class="fld"><label for="ms-payp">How much will it be? <span class="muted">Optional</span></label><div class="amt-in"><span>£</span><input id="ms-payp" class="tin tsm" inputmode="decimal" autocomplete="off" placeholder="e.g. 3500" value="${esc(L.payp)}"></div>` +
    `<p class="hint2">If you add it, Vasek adds it to your balance on the day, then asks for the next date.</p></div>` +
    `<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="ms-save">Save</button></div>`;
}
function msetupSave() {
  const L = S.lsh, p = pence(L.bal), td = todayStr();
  if (p == null) { toast('Type your balance, like 1234.56'); return; }
  if (L.payd && L.payd <= td) { toast('Pick a date after today for the next payment'); return; }
  const pp = pence(L.payp);
  saveMoney({ bal: { p, d: td, at: Date.now() }, pay: L.payd ? { d: L.payd, p: pp && pp > 0 ? pp : null } : null });
  closeSheet(); toast('Saved');
}
const SUBQ = ['Spotify', 'Netflix', 'Amazon Prime', 'Disney+', 'Apple', 'YouTube Premium', 'Phone contract', 'Gym'];
function openSub(s) {
  S.lsh = s ? { id: s.id, n: s.n, amt: (s.p / 100).toFixed(2), cyc: s.cyc || 'm', next: s.next, trial: !!s.trial }
    : { n: '', amt: '', cyc: 'm', next: '', trial: false };
  openSheet('sub');
  if (!s) setTimeout(() => { const el = $('#sub-n'); if (el) el.focus(); }, 80);
}
function subHTML() {
  const L = S.lsh, td = todayStr();
  return `<div class="sh-h"><h2>${L.id ? 'Subscription' : 'Add a subscription'}</h2>${xBtn}</div>` +
    `<div class="fld"><label for="sub-n">Name</label><input id="sub-n" class="tin tsm" autocomplete="off" maxlength="40" placeholder="e.g. Spotify" value="${esc(L.n)}">` +
    (L.id ? '' : `<div class="chips qchips">${SUBQ.map(n => `<button class="chip" data-act="sub-quick" data-v="${esc(n)}">${esc(n)}</button>`).join('')}</div>`) + '</div>' +
    `<div class="fld"><label for="sub-p">Price${L.trial ? ' after the trial' : ''}</label><div class="amt-in"><span>£</span><input id="sub-p" class="tin" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(L.amt)}"></div></div>` +
    `<div class="fld"><span class="lb">How often</span><div class="seg">${Object.entries(CYC).map(([k, c]) => `<button data-act="sub-cyc" data-v="${k}" aria-pressed="${L.cyc === k}">${c[0]}</button>`).join('')}</div></div>` +
    `<label class="tog"><input type="checkbox" id="sub-trial"${L.trial ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>It's a free trial</b><small>Vasek warns you 3 days before it ends, so you can cancel in time.</small></span></label>` +
    `<div class="fld"><label for="sub-next">${L.trial ? 'Trial ends (first payment)' : 'Next payment'}</label><input type="date" id="sub-next" class="tin tsm" min="${td}" value="${esc(L.next)}"></div>` +
    `<div class="sh-f">${L.id ? '<button class="btn del" data-act="sub-del">Delete</button>' : ''}<span class="sp"></span><button class="btn pri" data-act="sub-save">Save</button></div>`;
}
function subSave() {
  const L = S.lsh, p = pence(L.amt), td = todayStr();
  if (!L.n.trim()) { toast('Give it a name'); return; }
  if (!p || p < 0) { toast('Type the price, like 11.99'); return; }
  if (!L.next || L.next < td) { toast(L.trial ? 'Pick the day the trial ends' : 'Pick the next payment date (today or later)'); return; }
  const id = L.id || newId(), old = L.id && M().subs[L.id];
  saveMoney({ subs: { [id]: { n: L.n.trim(), p, cyc: L.cyc, day: +L.next.slice(8), next: L.next, trial: !!L.trial, c: 'subs', at: old ? old.at || Date.now() : Date.now() } } });
  closeSheet(); moneyCatchUp();
  toast(L.id ? 'Saved' : L.n.trim() + ' added');
}

/* =====================================================================================================
   SHOPPING LIST
   ===================================================================================================== */
const AISLES = [ // in the order you walk round a typical UK supermarket
  ['veg', 'Fruit and veg', 'apple banana orange lemon lime grape berry strawberry blueberry raspberry avocado tomato potato onion garlic carrot broccoli spinach lettuce salad cucumber pepper mushroom courgette sweetcorn pea bean ginger chilli herb coriander basil parsley fruit veg vegetable kale cabbage leek celery mango pear melon kiwi'],
  ['bakery', 'Bakery', 'bread loaf bagel wrap tortilla croissant roll pitta naan crumpet muffin cake bun baguette'],
  ['meat', 'Meat and fish', 'chicken beef mince pork bacon ham sausage lamb turkey steak fish salmon tuna cod prawn'],
  ['dairy', 'Dairy and eggs', 'milk egg cheese butter yoghurt yogurt cream halloumi mozzarella cheddar feta skyr'],
  ['frozen', 'Frozen', 'frozen icecream nugget'],
  ['cupboard', 'Cupboard', 'rice pasta noodle cereal oat porridge flour sugar salt oil spice sauce ketchup mayo pesto soup tin chickpea lentil honey jam stock tea coffee granola'],
  ['snacks', 'Snacks', 'crisp chocolate biscuit sweet popcorn nut bar'],
  ['drinks', 'Drinks', 'water juice coke pepsi lemonade squash beer wine cider vodka energy redbull monster'],
  ['house', 'Household', 'foil clingfilm detergent softener cleaner bleach sponge dishwasher battery bulb'],
  ['care', 'Toiletries', 'shampoo conditioner soap toothpaste toothbrush deodorant razor sunscreen moisturiser tissue plaster paracetamol ibuprofen'],
  ['other', 'Other', ''],
].map(([k, n, w]) => ({ k, n, w: new Set(w.split(' ').filter(Boolean)) }));
const RU_AISLE = { // Russian stems for each aisle: картошка, морковь, молоко, хлеб...
  veg: 'картош картоф помидор томат огур лук чеснок морков капуст свекл кабачк баклажан перец перц гриб шампиньон зелен укроп петрушк кинз базилик салат шпинат брокколи цветн кукуруз горошек фасоль стручк имбир авокадо яблок банан апельсин мандарин лимон лайм груш виноград клубник малин черник ягод персик слив абрикос арбуз дын киви манго ананас гранат фрукт овощ редис',
  bakery: 'хлеб батон булк булоч лаваш багет пирог пирож торт круассан лепешк бублик баранк пончик',
  meat: 'мяс куриц курин курятин бедр крыл филе фарш свинин говядин баранин телятин колбас сосиск сардельк ветчин бекон рыб лосос семг форел тунец треск креветк кальмар индейк котлет печенк',
  dairy: 'молок кефир творог сметан сыр йогурт яйц яйк сливк ряженк простокваш сырок масло масла маслом',
  frozen: 'заморож морожен пельмен вареник',
  cupboard: 'рис греч макарон спагетти лапш хлопь овсянк овсян мук сахар соль специ приправ соус кетчуп майонез горчиц суп консерв горох нут чечевиц мед варень джем чай кофе круп перловк пшен манк уксус бульон какао',
  snacks: 'чипс шоколад печен конфет сладост попкорн орех семечк сухарик батончик вафл зефир пастил мармелад',
  drinks: 'вода воды воду сок кола лимонад пиво вино квас водк энергетик газировк напит минералк',
  house: 'фольг пленк порошок стирал чистящ отбеливат губк батарейк лампочк туалетн салфетк мусор средств',
  care: 'шампун кондиционер мыло зубн дезодорант бритв станк солнцезащит крем пластыр парацетамол ибупрофен прокладк тампон гель',
};
AISLES.forEach(a => { a.r = ruSet(RU_AISLE[a.k] || ''); });
const RU_PHRASE = [[/сливочн\S* масл|масл\S* сливочн/, 'dairy'], [/(подсолнечн|оливков|растительн)\S* масл|масл\S* (подсолнечн|оливков|растительн)/, 'cupboard'],
  [/туалетн\S* бумаг|бумажн\S* полотен|мешк\S* для мусора|мусорн\S* пакет|средств\S* для (посуд|мыть|стирк)|стиральн\S* порош|кондиционер\S* для бель/, 'house'],
  [/гел\S* для душа|зубн\S* (паст|щетк)/, 'care'], [/кокосов\S* молок|соев\S* соус|томатн\S* паст/, 'cupboard'], [/рыбн\S* палоч|заморож/, 'frozen'], [/овсян\S* молок|плавлен\S* сыр/, 'dairy'],
  [/сладк\S* картоф|молод\S* картош/, 'veg'], [/мороженое/, 'frozen'], [/кофе/, 'cupboard']];
const PHRASE = { 'peanut butter': 'cupboard', 'ice cream': 'frozen', 'toilet roll': 'house', 'kitchen roll': 'house', 'bin bag': 'house', 'washing up': 'house', 'shower gel': 'care',
  'sweet potato': 'veg', 'coconut milk': 'cupboard', 'soy sauce': 'cupboard', 'tomato puree': 'cupboard', 'chopped tomato': 'cupboard', 'baked bean': 'cupboard', 'hot chocolate': 'cupboard',
  'cream cheese': 'dairy', 'garlic bread': 'frozen', 'fish finger': 'frozen', 'oven chip': 'frozen', 'energy drink': 'drinks', 'protein bar': 'snacks', 'olive oil': 'cupboard' };
const skey = n => String(n || '').toLowerCase().replace(/[.~*/[\]`]/g, ' ').replace(/\s+/g, ' ').trim(); // also safe as a database key
const sing = w => w.replace(/(ies)$/, 'y').replace(/(oes|ses|xes|shes|ches)$/, m => m.slice(0, -2)).replace(/([^s])s$/, '$1');
function aisleFor(name) {
  const k = skey(name), Sh = S.shop || {};
  if (Sh.cat && Sh.cat[k]) return Sh.cat[k];
  const ks = k.split(' ').map(sing).join(' ');
  for (const p in PHRASE) if (ks.includes(p)) return PHRASE[p];
  const ky = yo(ks);
  for (const [re, a] of RU_PHRASE) if (re.test(ky)) return a;
  const w = ky.split(/[^a-zа-я]+/).filter(Boolean);
  if (w.includes('frozen')) return 'frozen';
  const order = cyr(ky) ? w : w.slice().reverse(); // the main word comes first in Russian ("молоко овсяное"), last in English
  for (const x of order) { const a = AISLES.find(a => a.w.has(x) || (cyr(x) && ruHit(a.r, x))); if (a) return a.k; }
  return 'other';
}
const aisle = k => AISLES.find(a => a.k === k) || AISLES[AISLES.length - 1];
const UNIT = /^(g|kg|ml|l|tbsp|tsp|cups?|cloves?|tins?|cans?|packs?|bags?|slices?|pinch|г|гр|кг|мл|л|шт|штук[аи]?|пач[а-я]*|бан[а-я]*|бутыл[а-я]*|упаков[а-я]*)(?![а-яa-z])/i;
function splitItems(text) {
  let parts = String(text || '').split(/\n|,|;/);
  if (parts.length > 1) { const lastP = parts.pop(); parts = parts.concat(lastP.split(/\s+(?:and|и)\s+/i)); }
  return parts.map(x => x.replace(/^[\s•\-*–·▢☐]+|[\s.]+$/g, '').replace(/^(buy|get|pick up|купить|купи|взять|возьми)\s+/i, '')).filter(x => x && x.length < 80 && !/https?:\/\//.test(x)).map(x => {
    let q = 1, n = x, m = n.match(/^(\d{1,2})\s*(?:x|×)?\s+(.+)$/i);
    if (m && !UNIT.test(m[2])) { q = +m[1]; n = m[2]; } else if ((m = n.match(/^(.+?)\s*(?:x|×)\s*(\d{1,2})$/i)) || (m = n.match(/^(.+?)\s+(\d{1,2})\s*(?:шт|штук[аи]?)\.?$/i))) { n = m[1]; q = +m[2]; }
    n = n.trim();
    return n ? { n: cap(n.slice(0, 60)), q: Math.max(1, Math.min(99, q)) } : null;
  }).filter(Boolean).slice(0, 40);
}
const shopItems = () => kept(S.shop && S.shop.items).map(([id, x]) => Object.assign({}, x, { id })).filter(x => x.n).sort((a, b) => (a.at || 0) - (b.at || 0));
function saveShop(part) { S.shop = deep(S.shop || { items: {}, hist: {}, cat: {} }, part); mergeTo(LS.shop, 'shop', part); scheduleRender(); }
function shopAdd(list) {
  const items = shopItems(), part = {}; let added = 0, back = 0;
  for (const it of list) {
    const k = skey(it.n), ex = items.find(x => skey(x.n) === k);
    if (ex) { if (ex.done) { part[ex.id] = { done: false, at: Date.now() }; back++; } continue; }
    part[newId()] = { n: it.n, q: it.q || 1, c: aisleFor(it.n), done: false, at: Date.now() + added };
    added++;
  }
  if (added || back) saveShop({ items: part });
  return added + back;
}
function buyAgain() {
  const on = new Set(shopItems().map(x => skey(x.n)));
  return kept(S.shop && S.shop.hist).filter(([k]) => !on.has(k)).sort((a, b) => (b[1].k || 0) - (a[1].k || 0) || (b[1].t || 0) - (a[1].t || 0)).slice(0, 10);
}
function clearTicked() {
  const done = shopItems().filter(x => x.done), items = {}, hist = {}, H = (S.shop && S.shop.hist) || {};
  for (const x of done) { const k = skey(x.n); items[x.id] = null; hist[k] = { n: x.n, c: x.c, k: ((H[k] && H[k].k) || 0) + 1, t: Date.now() }; }
  if (done.length) saveShop({ items, hist });
  // tidy: once lots of deleted items have built up, rewrite the list without them
  const dead = Object.values((S.shop && S.shop.items) || {}).filter(v => !v).length;
  if (dead > 60 && LS.shop) { const Sh = S.shop; Sh.items = Object.fromEntries(kept(Sh.items)); queue('shop', () => LS.shop.set(clone(Sh))); }
  return done.length;
}
function shopHTML() {
  const items = shopItems(), todo = items.filter(x => !x.done), done = items.filter(x => x.done), again = buyAgain();
  let h = '';
  if (again.length) h += `<div class="again"><span class="lb">Buy again</span><div class="chips">${again.map(([k, x]) => `<button class="chip" data-act="sp-again" data-k="${esc(k)}">${lico('plus')}${esc(x.n)}</button>`).join('')}</div></div>`;
  if (!items.length) h += `<div class="card empty-c"><span class="cap big" style="${tone(COLORS.peach)}">${lico('cart')}</span><h2 class="ch">Your list is empty</h2><p>Type what you need in the box below, separated by commas: <b>milk, 2 bread, eggs</b>. Vasek sorts it into supermarket aisles.</p><p class="muted">You can also share a recipe's ingredients to Vasek from your browser to add them all at once.</p></div>`;
  let list = '';
  for (const a of AISLES) {
    const L = todo.filter(x => (x.c || 'other') === a.k); if (!L.length) continue;
    list += `<h3 class="aisle">${a.n}<span class="n">${L.length}</span></h3>${L.map(shopRow).join('')}`;
  }
  if (list) h += `<div class="card slist">${list}</div>`;
  if (done.length) h += `<div class="card slist trolley"><h3 class="aisle">In the trolley<span class="n">${done.length}</span><button class="lnk" data-act="sp-clear">Clear</button></h3>${done.map(shopRow).join('')}</div>` +
    `<div class="sp-f"><button class="btn pri wide" data-act="sp-done">${lico('pound')}Done shopping, log what I spent</button></div>`;
  return h;
}
function shopRow(x) {
  return `<div class="srow${x.done ? ' done' : ''}" data-iid="${esc(x.id)}"><button class="tick" data-act="sp-tick" aria-label="${x.done ? 'Put back on the list' : 'Got it'}" style="${tone(COLORS.peach)}"><i>${I.check}</i></button>` +
    `<button class="st" data-act="sp-edit"><b>${esc(x.n)}</b>${x.q > 1 ? `<span class="q num">× ${x.q}</span>` : ''}</button></div>`;
}
function itemHTML() {
  const L = S.lsh;
  return `<div class="sh-h"><h2>Item</h2>${xBtn}</div><div class="fld"><label for="it-n">Name</label><input id="it-n" class="tin tsm" maxlength="60" value="${esc(L.n)}"></div>` +
    `<div class="fld"><span class="lb">How many</span><div class="stepper"><button class="ib" data-act="it-q" data-v="-1" aria-label="Fewer"${L.q <= 1 ? ' disabled' : ''}>${lico('minus')}</button><b class="num">${L.q}</b><button class="ib" data-act="it-q" data-v="1" aria-label="More">${lico('plus')}</button></div></div>` +
    `<div class="fld"><span class="lb">Aisle</span><div class="seg sm">${AISLES.map(a => `<button data-act="it-aisle" data-v="${a.k}" aria-pressed="${L.c === a.k}">${a.n}</button>`).join('')}</div></div>` +
    `<div class="sh-f"><button class="btn del" data-act="it-del">Remove</button><span class="sp"></span><button class="btn pri" data-act="it-save">Save</button></div>`;
}
function shopDoneHTML() {
  const n = shopItems().filter(x => x.done).length;
  return `<div class="sh-h"><h2>Done shopping</h2>${xBtn}</div><p class="sub">${plural(n, 'item')} in the trolley. Add what you paid and it goes into Money as groceries; the items move to "Buy again".</p>` +
    `<div class="fld"><label for="sp-amt">Total paid</label><div class="amt-in"><span>£</span><input id="sp-amt" class="tin" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(S.lsh.amt)}"></div></div>` +
    `<div class="fld"><label for="sp-store">Shop <span class="muted">Optional</span></label><input id="sp-store" class="tin tsm" maxlength="40" placeholder="e.g. Tesco" value="${esc(S.lsh.store)}"></div>` +
    `<div class="sh-f"><button class="btn" data-act="sp-skip">Just clear the list</button><span class="sp"></span><button class="btn pri" data-act="sp-donesave">Log it</button></div>`;
}

/* =====================================================================================================
   GYM
   ===================================================================================================== */
const EXL = [ // [id, name, muscle group, w = weights / b = body weight, rest in seconds]
  ['bench', 'Bench press', 'Chest', 'w', 180], ['dbbench', 'Dumbbell bench press', 'Chest', 'w', 120], ['incdb', 'Incline dumbbell press', 'Chest', 'w', 120], ['chestpress', 'Chest press machine', 'Chest', 'w', 90],
  ['fly', 'Cable fly', 'Chest', 'w', 60], ['pushup', 'Push-up', 'Chest', 'b', 90], ['dips', 'Dips', 'Chest', 'b', 120],
  ['deadlift', 'Deadlift', 'Back', 'w', 180], ['row', 'Barbell row', 'Back', 'w', 150], ['dbrow', 'Dumbbell row', 'Back', 'w', 90], ['pullup', 'Pull-up', 'Back', 'b', 150], ['chinup', 'Chin-up', 'Back', 'b', 150],
  ['latpd', 'Lat pulldown', 'Back', 'w', 120], ['cablerow', 'Seated cable row', 'Back', 'w', 120], ['facepull', 'Face pull', 'Back', 'w', 60],
  ['squat', 'Back squat', 'Legs', 'w', 180], ['legpress', 'Leg press', 'Legs', 'w', 150], ['rdl', 'Romanian deadlift', 'Legs', 'w', 150], ['goblet', 'Goblet squat', 'Legs', 'w', 90], ['bss', 'Bulgarian split squat', 'Legs', 'w', 90],
  ['lunge', 'Walking lunge', 'Legs', 'w', 90], ['hipthrust', 'Hip thrust', 'Legs', 'w', 120], ['legext', 'Leg extension', 'Legs', 'w', 90], ['legcurl', 'Leg curl', 'Legs', 'w', 90], ['calf', 'Calf raise', 'Legs', 'w', 60],
  ['ohp', 'Overhead press', 'Shoulders', 'w', 180], ['dbohp', 'Dumbbell shoulder press', 'Shoulders', 'w', 120], ['latraise', 'Lateral raise', 'Shoulders', 'w', 60], ['reardelt', 'Rear delt fly', 'Shoulders', 'w', 60], ['shrug', 'Shrug', 'Shoulders', 'w', 60],
  ['curl', 'Barbell curl', 'Arms', 'w', 90], ['dbcurl', 'Dumbbell curl', 'Arms', 'w', 60], ['hammer', 'Hammer curl', 'Arms', 'w', 60], ['pushdown', 'Triceps pushdown', 'Arms', 'w', 60], ['skull', 'Skull crusher', 'Arms', 'w', 90], ['ohext', 'Overhead triceps extension', 'Arms', 'w', 60],
  ['plank', 'Plank (seconds)', 'Core', 'b', 60], ['crunch', 'Crunch', 'Core', 'b', 60], ['legraise', 'Hanging leg raise', 'Core', 'b', 60], ['abwheel', 'Ab wheel', 'Core', 'b', 60], ['cablecrunch', 'Cable crunch', 'Core', 'w', 60],
].map(([id, n, g, k, rest]) => ({ id, n, g, k, rest }));
const GROUPS = ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core'];
const exDef = x => { const c = S.gym && S.gym.custom && S.gym.custom[x]; return c ? Object.assign({ id: x }, c) : EXL.find(e => e.id === x) || { id: x, n: 'Exercise', g: 'Other', k: 'w', rest: 120 }; };
const allEx = () => EXL.concat(kept(S.gym && S.gym.custom).map(([id, c]) => Object.assign({ id }, c)));
const kg = w => (Math.round(w * 100) / 100).toString();
const e1 = (w, r) => w > 0 ? w * (1 + r / 30) : r; // estimated one-rep max (Epley); reps alone for body weight
const fmtSet = (x, z) => exDef(x).k === 'b' && !(z.w > 0) ? z.r + (x === 'plank' ? ' s' : ' reps') : kg(z.w) + ' kg × ' + z.r;
function workouts() {
  const out = []; for (const m in S.gwk) for (const [id, w] of kept(S.gwk[m])) if (w.s) out.push(Object.assign({}, w, { id, m }));
  return out.sort((a, b) => b.s - a.s);
}
const exHistory = x => workouts().map(w => ({ w, e: (w.ex || []).find(e => e.x === x) })).filter(o => o.e && o.e.sets && o.e.sets.length);
function exBest(x) { let b = 0, set = null; for (const o of exHistory(x)) for (const z of o.e.sets) { const v = e1(z.w, z.r); if (v > b) { b = v; set = z; } } return { b, set }; }
const prevSets = x => { const h = exHistory(x)[0]; return h ? h.e.sets : []; };
function gymWeek() { const mon = V.toDate(V.mondayOf(todayStr())).getTime(), L = workouts().filter(w => w.s >= mon); return { n: L.length, mins: L.reduce((a, w) => a + Math.max(1, Math.round(((w.e || w.s) - w.s) / 60000)), 0) }; }
const gymWeekText = () => { const g = gymWeek(); return g.n ? plural(g.n, 'workout') + ' this week · ' + hm(g.mins) : 'No workouts yet this week'; };
const planList = () => kept(S.gym && S.gym.plans).map(([id, p]) => Object.assign({}, p, { id })).sort((a, b) => (a.at || 0) - (b.at || 0));
function saveGym(part) { S.gym = deep(S.gym || { plans: {}, custom: {} }, part); mergeTo(LS.gym, 'gym', part); scheduleRender(); }
function saveLive(soon) {
  S.gliveAt = Date.now(); clearTimeout(S.glT);
  const go = () => mergeTo(LS.gym, 'glive', { live: S.glive ? clone(S.glive) : null });
  if (soon) S.glT = setTimeout(go, 700); else go();
}
const blankSet = () => ({ w: '', r: '', ok: false, pr: false });
function gStart(pid) {
  if (S.glive) { lifeGo('gym'); return; }
  const P = pid && S.gym && S.gym.plans[pid];
  const ex = P ? (P.ex || []).map(e => ({ x: e.x, rest: e.rest ?? exDef(e.x).rest, sets: Array.from({ length: Math.max(1, e.sets || 3) }, blankSet) })) : [];
  S.glive = { id: newId(), n: P ? P.n : 'Workout', plan: P ? pid : null, s: Date.now(), ex, re: null, rt: 0 };
  saveLive(); lifeGo('gym');
  if (!ex.length) setTimeout(() => openPick('live'), 150);
}
function gymHTML() { return S.glive ? liveHTML() : gymHomeHTML(); }
function gymHomeHTML() {
  const P = planList(), W = workouts(), g = gymWeek(), mon = V.mondayOf(todayStr()), td = todayStr();
  const days = new Set(W.map(w => V.ymd(new Date(w.s))));
  let h = `<div class="card gstart"><button class="btn pri big wide" data-act="g-start">${lico('play')}Start an empty workout</button>` +
    `<div class="gweek">${[0, 1, 2, 3, 4, 5, 6].map(i => { const d = V.addDays(mon, i); return `<span class="gd${days.has(d) ? ' on' : ''}${d === td ? ' td' : ''}"><i>${days.has(d) ? I.check : ''}</i>${V.DAY_SHORT[i + 1].slice(0, 1)}</span>`; }).join('')}</div>` +
    `<p class="muted">${g.n ? plural(g.n, 'workout') + ' this week, ' + hm(g.mins) + ' in total.' : 'Nothing yet this week.'}</p></div>`;
  h += '<div class="gcols"><div><div class="card"><h2 class="ch">Your workouts</h2>';
  h += P.length ? P.map(p => {
    const names = (p.ex || []).map(e => exDef(e.x).n), last = W.find(w => w.plan === p.id || w.n === p.n);
    return `<div class="gplan"><button class="gp-b" data-act="g-plan-edit" data-pid="${esc(p.id)}"><b>${esc(p.n)}</b><small>${esc(names.slice(0, 4).join(', ') + (names.length > 4 ? ' +' + (names.length - 4) : '')) || 'No exercises yet'}</small><small class="muted">${last ? 'Last done ' + shortDay(V.ymd(new Date(last.s))) : 'Not done yet'}</small></button>` +
      `<button class="btn pri" data-act="g-start" data-pid="${esc(p.id)}">Start</button></div>`;
  }).join('') : '<p class="muted">Save the workouts you repeat, like Push, Pull and Legs, and start them in one tap with last time’s weights ready.</p>';
  h += `<button class="btn wide" data-act="g-plan-new">${lico('plus')}New workout</button></div></div><div>`;
  if (W.length) {
    h += '<div class="card"><h2 class="ch">Recent</h2>' + W.slice(0, 8).map(w => {
      const sets = (w.ex || []).reduce((a, e) => a + e.sets.length, 0);
      return `<button class="mrow" data-act="g-view" data-wid="${esc(w.id)}" data-m="${esc(w.m)}" style="${tone(COLORS.sky)}"><span class="cap">${lico('gym')}</span><span class="rt"><b>${esc(w.n || 'Workout')}</b><small>${V.fmtDay(V.ymd(new Date(w.s)))} · ${hm(Math.max(1, Math.round((w.e - w.s) / 60000)))} · ${sets ? plural(sets, 'set') : 'no sets logged'}</small></span>${w.pr ? `<span class="prb">${w.pr} PR${w.pr > 1 ? 's' : ''}</span>` : ''}</button>`;
    }).join('') + '</div>';
    const best = [...new Set(W.flatMap(w => (w.ex || []).map(e => e.x)))].map(x => ({ x, b: exBest(x) })).filter(o => o.b.set).slice(0, 6);
    if (best.length) h += '<div class="card"><h2 class="ch">Best sets</h2>' + best.map(o => `<div class="brow"><span>${esc(exDef(o.x).n)}</span><b class="num">${esc(fmtSet(o.x, o.b.set))}</b></div>`).join('') + '<p class="muted">Ranked by estimated one-rep max.</p></div>';
  } else h += '<div class="card"><h2 class="ch">How it works</h2><p class="muted">Tick a set when you finish it. Vasek fills in last time’s weights, starts a rest timer (3 minutes for big lifts, 60–90 seconds for small ones) and tells you when you beat your best.</p></div>';
  return h + '</div></div>';
}
function liveHTML() {
  const L = S.glive, now = Date.now();
  let h = `<div class="glh"><input id="g-name" class="gname" value="${esc(L.n)}" maxlength="40" aria-label="Workout name"><span class="gel num" id="g-el">${mmss(now - L.s)}</span><button class="btn pri" data-act="g-finish">Finish</button></div>`;
  h += `<div class="grest${L.re && L.re > now ? '' : ' off'}" id="g-restbar"><span class="gr-l">Rest</span><b class="num" id="g-rest">${L.re ? mmss(Math.max(0, L.re - now)) : ''}</b><span class="sp"></span><i class="gr-bar"><i id="g-restp" style="width:${L.re ? Math.max(0, Math.min(100, (L.re - now) / 10 / Math.max(1, L.rt))) : 0}%"></i></i>` +
    `<button class="pill" data-act="g-rest" data-v="-15">−15s</button><button class="pill" data-act="g-rest" data-v="15">+15s</button><button class="pill" data-act="g-rest" data-v="skip">Skip</button></div>`;
  L.ex.forEach((e, i) => {
    const D = exDef(e.x), pv = prevSets(e.x), bw = D.k === 'b';
    h += `<div class="card gex"><div class="gx-h"><b>${esc(D.n)}</b><span class="muted">${e.rest ? 'Rest ' + mmss(e.rest * 1000) : 'No rest timer'}</span><button class="ib" data-act="g-exm" data-i="${i}" aria-label="Options for ${esc(D.n)}">${lico('more')}</button></div>` +
      `<div class="gx-t"><span>Set</span><span>Last time</span><span>${bw ? '+kg' : 'kg'}</span><span>${e.x === 'plank' ? 'Secs' : 'Reps'}</span><span></span></div>`;
    e.sets.forEach((z, j) => {
      const p = pv[j] || pv[pv.length - 1];
      h += `<div class="gx-r${z.ok ? ' ok' : ''}"><span class="sn">${z.pr ? '<b class="prb">PR</b>' : j + 1}</span><span class="gpv num">${p ? esc(fmtSet(e.x, p)) : '–'}</span>` +
        `<input id="gw-${i}-${j}" class="gin num" inputmode="decimal" autocomplete="off" placeholder="${p && p.w ? kg(p.w) : bw ? '0' : ''}" value="${esc(z.w)}" aria-label="Weight, set ${j + 1}">` +
        `<input id="gr-${i}-${j}" class="gin num" inputmode="numeric" autocomplete="off" placeholder="${p ? p.r : ''}" value="${esc(z.r)}" aria-label="Reps, set ${j + 1}">` +
        `<button class="tick" data-act="g-set" data-i="${i}" data-j="${j}" aria-label="${z.ok ? 'Undo this set' : 'Done this set'}" style="${tone(COLORS.sky)}"><i>${I.check}</i></button></div>`;
    });
    h += `<div class="gx-f"><button class="lnk" data-act="g-addset" data-i="${i}">${lico('plus')}Add set</button>${e.sets.length > 1 ? `<button class="lnk" data-act="g-rmset" data-i="${i}">${lico('minus')}Remove set</button>` : ''}</div></div>`;
  });
  h += `<button class="btn wide" data-act="g-addex">${lico('plus')}Add exercise</button><button class="btn del wide" data-act="g-discard">Discard workout</button>`;
  return h;
}
function gSet(i, j) {
  const L = S.glive, e = L && L.ex[i], z = e && e.sets[j]; if (!z) return;
  const D = exDef(e.x), pv = prevSets(e.x), p = pv[j] || pv[pv.length - 1], before = j > 0 ? e.sets[j - 1] : null;
  if (z.ok) { z.ok = false; z.pr = false; saveLive(); render(); return; }
  const num = v => +String(v).replace(',', '.');
  if (z.w === '' || z.w == null) z.w = p && p.w ? p.w : before && before.w !== '' ? before.w : D.k === 'b' ? 0 : '';
  if (z.r === '' || z.r == null) z.r = p ? p.r : before && before.r !== '' ? before.r : '';
  if (!(num(z.r) > 0)) { toast(e.x === 'plank' ? 'Type how many seconds first' : 'Type how many reps first'); const el = $('#gr-' + i + '-' + j); if (el) el.focus(); return; }
  if (D.k === 'w' && !(num(z.w) >= 0 && String(z.w) !== '')) { toast('Type the weight first'); const el = $('#gw-' + i + '-' + j); if (el) el.focus(); return; }
  z.w = num(z.w) || 0; z.r = Math.round(num(z.r)); z.ok = true;
  const best = exBest(e.x).b, here = Math.max(0, ...e.sets.filter((y, k) => y.ok && k !== j).map(y => e1(+y.w || 0, +y.r || 0)));
  if (best > 0 && e1(z.w, z.r) > Math.max(best, here) + 0.01) { z.pr = true; chime('work'); toast('New best on ' + D.n + ': ' + fmtSet(e.x, z)); }
  if (e.rest) { L.re = Date.now() + e.rest * 1000; L.rt = e.rest; S.restWarned = false; }
  saveLive(); render();
}
function gymTick() {
  const L = S.glive; if (!L) return;
  const now = Date.now(), el = $('#g-el'); if (el) el.textContent = mmss(now - L.s);
  const hb = $('#hub-gel'); if (hb) hb.textContent = mmss(now - L.s);
  if (L.re) {
    const left = L.re - now, r = $('#g-rest'), pb = $('#g-restp'), bar = $('#g-restbar');
    if (r) r.textContent = mmss(Math.max(0, left));
    if (pb) pb.style.width = Math.max(0, Math.min(100, left / 10 / Math.max(1, L.rt))) + '%';
    if (bar) bar.classList.toggle('off', left <= 0);
    if (left <= 0) {
      L.re = null; saveLive(true); chime('break');
      try { navigator.vibrate && navigator.vibrate([180, 90, 180]); } catch (_) {}
      if (document.visibilityState !== 'visible' && 'Notification' in window && Notification.permission === 'granted') {
        try { navigator.serviceWorker.ready.then(r => r.showNotification('Rest over', { body: 'Time for your next set.', icon: 'icon-192.png', tag: 'vasek-rest' })); } catch (_) {}
      }
      if (S.view === 'life' && S.life === 'gym') toast('Rest over. Next set!');
    }
  }
}
const gNum = v => +String(v ?? '').replace(',', '.') || 0;
const keepSet = z => z.ok || gNum(z.r) > 0; // ticked, or reps typed in but not ticked
function gExSaved(L) { return L.ex.map(e => ({ x: e.x, sets: e.sets.filter(keepSet).map(z => ({ w: gNum(z.w), r: Math.round(gNum(z.r)) })) })); }
function gFinishHTML() {
  const L = S.glive, ex = gExSaved(L), sets = ex.reduce((a, e) => a + e.sets.length, 0);
  const vol = ex.reduce((a, e) => a + e.sets.reduce((b, z) => b + z.w * z.r, 0), 0), prs = L.ex.reduce((a, e) => a + e.sets.filter(z => z.ok && z.pr).length, 0);
  const mins = Math.max(1, Math.round((Date.now() - L.s) / 60000));
  return `<div class="sh-h"><h2>Finish workout?</h2>${xBtn}</div>` +
    `<div class="gsum"><div><b class="num">${hm(mins)}</b><span>time</span></div><div><b class="num">${sets}</b><span>sets</span></div><div><b class="num">${Math.round(vol).toLocaleString('en-GB')}</b><span>kg lifted</span></div><div><b class="num">${prs}</b><span>${prs === 1 ? 'new best' : 'new bests'}</span></div></div>` +
    (sets ? '' : '<p class="sub">No sets logged, but you can still save it and it counts as a workout.</p>') +
    (!L.plan && L.ex.length ? `<label class="tog"><input type="checkbox" id="gd-plan"${S.lsh.saveAs ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Save as a workout</b><small>Start the same exercises next time in one tap.</small></span></label>` +
      (S.lsh.saveAs ? `<div class="fld"><label for="gd-name">Name</label><input id="gd-name" class="tin tsm" maxlength="40" value="${esc(S.lsh.name)}"></div>` : '') : '') +
    `<div class="sh-f"><button class="btn" data-act="close">Keep going</button><span class="sp"></span><button class="btn pri" data-act="gd-save">Save workout</button></div>`;
}
function gSave() {
  const L = S.glive; if (!L) return;
  const ex = gExSaved(L).filter(e => e.sets.length || !L.ex.some(y => y.sets.some(keepSet))); // keep the exercises' names even if nothing was logged
  const v = Math.round(ex.reduce((a, e) => a + e.sets.reduce((b, z) => b + z.w * z.r, 0), 0)), pr = L.ex.reduce((a, e) => a + e.sets.filter(z => z.ok && z.pr).length, 0);
  const W = { n: L.n || 'Workout', s: L.s, e: Date.now(), ex, v, pr, plan: L.plan || null }, m = ymOf(V.ymd(new Date(L.s)));
  S.gwk[m] = Object.assign({}, S.gwk[m], { [L.id]: W });
  mergeTo(LS.gmonths && LS.gmonths.doc(m), 'gm' + m, { w: { [L.id]: W } });
  if (S.lsh && S.lsh.saveAs && !L.plan) { const pid = newId(); saveGym({ plans: { [pid]: { n: (S.lsh.name || L.n || 'Workout').trim().slice(0, 40), ex: L.ex.map(e => ({ x: e.x, sets: e.sets.length, rest: e.rest })), at: Date.now() } } }); }
  S.glive = null; saveLive(); closeSheet();
  // tick off a gym task on today's plan, if there is one
  const td = todayStr(), t = itemsOn(td).find(o => !o.done && (/\b(gym|workout|lift|lifting|weights|training|push day|pull day|leg day|legs)\b/i.test(o.t.title) || /(^|[^а-яё])(спортзал|зал|тренировк|качалк)/i.test(o.t.title)));
  if (t) toggleDone(t.t.id, td);
  const nset = ex.reduce((a, e) => a + e.sets.length, 0);
  toast('Saved' + (nset ? ': ' + plural(nset, 'set') : ' your workout (' + hm(Math.max(1, Math.round((W.e - W.s) / 60000))) + ')') + (pr ? ', ' + pr + ' new best' + (pr > 1 ? 's' : '') : '') + (t ? '. Ticked off “' + t.t.title + '”.' : '.'));
  lifeGo('gym');
}
function openPlan(p) {
  S.lplan = p ? { id: p.id, n: p.n, ex: clone(p.ex || []) } : { n: '', ex: [] };
  openSheet('plan');
  if (!p) setTimeout(() => { const el = $('#pl-n'); if (el) el.focus(); }, 80);
}
function planHTML() {
  const L = S.lplan;
  return `<div class="sh-h"><h2>${L.id ? 'Edit workout' : 'New workout'}</h2>${xBtn}</div><div class="fld"><label for="pl-n">Name</label><input id="pl-n" class="tin tsm" maxlength="40" placeholder="e.g. Push day" value="${esc(L.n)}"></div>` +
    `<div class="fld"><span class="lb">Exercises</span>${L.ex.length ? L.ex.map((e, i) => `<div class="plrow"><span class="pl-n">${esc(exDef(e.x).n)}</span><span class="stepper sm"><button class="ib" data-act="pl-sets" data-i="${i}" data-v="-1" aria-label="Fewer sets"${e.sets <= 1 ? ' disabled' : ''}>${lico('minus')}</button><b class="num">${e.sets}</b><button class="ib" data-act="pl-sets" data-i="${i}" data-v="1" aria-label="More sets">${lico('plus')}</button></span><small>sets</small>` +
      `${i ? `<button class="ib" data-act="pl-up" data-i="${i}" aria-label="Move up">${I.up}</button>` : '<span class="ibs"></span>'}<button class="ib" data-act="pl-rm" data-i="${i}" aria-label="Remove">${I.x}</button></div>`).join('') : '<p class="muted">No exercises yet.</p>'}` +
    `<button class="btn wide" data-act="pl-add">${lico('plus')}Add exercise</button></div>` +
    `<div class="sh-f">${L.id ? '<button class="btn del" data-act="pl-del">Delete</button>' : ''}<span class="sp"></span><button class="btn pri" data-act="pl-save">Save</button></div>`;
}
function openPick(to) { S.lpick = { q: '', g: null, to }; openSheet('expick'); setTimeout(() => { const el = $('#ex-q'); if (el && !isTouch) el.focus(); }, 80); }
function pickList() {
  const P = S.lpick, q = skey(P.q), L = allEx().filter(e => (!P.g || e.g === P.g) && (!q || skey(e.n).includes(q)));
  const exact = q && allEx().some(e => skey(e.n) === q);
  return L.map(e => `<button class="exrow" data-act="ex-pick" data-x="${esc(e.id)}"><b>${esc(e.n)}</b><small>${esc(e.g)}${e.k === 'b' ? ' · body weight' : ''}</small></button>`).join('') +
    (q && !exact ? `<button class="exrow new" data-act="ex-new">${lico('plus')}<b>Create “${esc(cap(P.q.trim()))}”</b></button>` : '') +
    (!L.length && !q ? '<p class="muted">Nothing here yet.</p>' : '');
}
function pickHTML() {
  const P = S.lpick;
  return `<div class="sh-h"><button class="ib" data-act="ex-back" aria-label="Back">${I.left}</button><h2>Add exercise</h2>${xBtn}</div>` +
    `<input id="ex-q" class="tin tsm" autocomplete="off" placeholder="Search, e.g. bench" value="${esc(P.q)}">` +
    `<div class="seg sm gsel">${['All'].concat(GROUPS).map(g => `<button data-act="ex-g" data-v="${g}" aria-pressed="${(P.g || 'All') === g}">${g}</button>`).join('')}</div>` +
    `<div class="exlist" id="ex-list">${pickList()}</div>`;
}
function pickDone(x) {
  const P = S.lpick; if (!P) return;
  if (P.to === 'live' && S.glive) { S.glive.ex.push({ x, rest: exDef(x).rest, sets: [blankSet(), blankSet(), blankSet()] }); saveLive(); closeSheet(); render(); setTimeout(() => { const c = document.querySelectorAll('.gex'); if (c.length) c[c.length - 1].scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 60); }
  else if (S.lplan) { S.lplan.ex.push({ x, sets: 3, rest: exDef(x).rest }); S.lpick = null; openSheet('plan'); }
}
function exmHTML() {
  const L = S.glive, i = S.lsh.i, e = L && L.ex[i]; if (!e) return '';
  const D = exDef(e.x), H = exHistory(e.x).slice(0, 4), B = exBest(e.x);
  return `<div class="sh-h"><h2>${esc(D.n)}</h2>${xBtn}</div>` +
    `<div class="fld"><span class="lb">Rest after each set</span><div class="seg sm">${[[0, 'Off'], [60, '1:00'], [90, '1:30'], [120, '2:00'], [180, '3:00'], [240, '4:00']].map(([v, l]) => `<button data-act="exm-rest" data-v="${v}" aria-pressed="${(e.rest || 0) === v}">${l}</button>`).join('')}</div></div>` +
    `<div class="fld"><span class="lb">History</span>${B.set ? `<p class="brow"><span>Best</span><b class="num">${esc(fmtSet(e.x, B.set))}</b></p>` : ''}${H.length ? H.map(o => `<p class="brow"><span>${V.fmtDay(V.ymd(new Date(o.w.s)))}</span><span class="num">${o.e.sets.map(z => esc(fmtSet(e.x, z))).join(', ')}</span></p>`).join('') : '<p class="muted">First time doing this one.</p>'}</div>` +
    `<div class="sh-f"><button class="btn del" data-act="exm-rm">Remove exercise</button><span class="sp"></span>${i ? '<button class="btn" data-act="exm-up">Move up</button>' : ''}</div>`;
}
function wviewHTML() {
  const w = S.gwk[S.lsh.m] && S.gwk[S.lsh.m][S.lsh.wid]; if (!w) return `<div class="sh-h"><h2>Workout</h2>${xBtn}</div><p class="muted">This workout was deleted.</p>`;
  return `<div class="sh-h"><h2>${esc(w.n || 'Workout')}</h2>${xBtn}</div><p class="sub">${V.fmtDay(V.ymd(new Date(w.s)))}, ${V.fromMin(new Date(w.s).getHours() * 60 + new Date(w.s).getMinutes())} · ${hm(Math.max(1, Math.round((w.e - w.s) / 60000)))} · ${Math.round(w.v || 0).toLocaleString('en-GB')} kg lifted</p>` +
    ((w.ex || []).map(e => `<div class="fld"><span class="lb">${esc(exDef(e.x).n)}</span><p class="num">${e.sets.length ? e.sets.map(z => esc(fmtSet(e.x, z))).join(' · ') : '<span class="muted">No sets logged</span>'}</p></div>`).join('') || '<p class="muted">No sets logged.</p>') +
    '<div class="sh-f"><button class="btn del" data-act="wv-del">Delete workout</button><span class="sp"></span><button class="btn" data-act="close">Close</button></div>';
}

/* =====================================================================================================
   SLEEP
   ===================================================================================================== */
const SLP = () => Object.assign({ wake: '07:30', need: 480, sound: 'rain', vol: 0.3, timer: 45 }, S.settings.sleep || {});
function sleepTimes() { const s = SLP(), w = V.toMin(s.wake), lo = (w - s.need + 1440) % 1440; return { w, lo, wd: (lo - 60 + 1440) % 1440, need: s.need }; }
function windState() {
  const n = nowMin(), { lo, wd } = sleepTimes(), within = (a, b) => a <= b ? n >= a && n < b : n >= a || n < b;
  return within(wd, lo) ? 'wind' : within(lo, (lo + 240) % 1440) ? 'bed' : 'day';
}
const untilMin = m => { const d = (m - nowMin() + 1440) % 1440; return d < 60 ? d + ' min' : V.fmtDur(Math.round(d / 5) * 5); };
function windText() {
  const t = sleepTimes(), st = windState();
  return st === 'wind' ? 'Wind-down time: lights out in ' + untilMin(t.lo) : st === 'bed' ? 'Past lights out. Phone down, sleep well.' : 'Wind down from ' + V.fromMin(t.wd) + ', in ' + untilMin(t.wd);
}
const soundLabel = k => (SOUNDS.find(s => s[0] === k) || ['', 'Sound'])[1];
function setSleep(part, keep) { S.settings.sleep = Object.assign(SLP(), S.settings.sleep || {}, part); if (!keep) saveSettings(); }
function sleepPlay() {
  const s = SLP(); S.fpreview = false;
  soundStop(true);
  S.ssnd = { kind: s.sound, start: Date.now(), end: s.timer ? Date.now() + s.timer * 60000 : null };
  soundPlay(s.sound, s.vol); sleepFade(); homeLog('br');
  if (!S.settings.sleep) setSleep({});
  render();
}
function sleepFade() { // the fade-out is scheduled on the audio clock, so it still happens with the screen off
  const x = S.ssnd; if (!x || !SND.master || !ac) return;
  const g = SND.master.gain, t0 = ac.currentTime, v = volGain(SLP().vol);
  try {
    g.cancelScheduledValues(t0); g.setValueAtTime(g.value, t0); g.linearRampToValueAtTime(v, t0 + 2);
    if (x.end) {
      const left = Math.max(3, (x.end - Date.now()) / 1000), fade = Math.min(300, left * 0.4);
      g.setValueAtTime(v, t0 + Math.max(2.1, left - fade)); g.linearRampToValueAtTime(0, t0 + left);
      for (const n of SND.nodes) if (n.stop) try { n.stop(t0 + left + 0.3); } catch (_) {}
    }
  } catch (_) {}
}
function sleepStop() { S.ssnd = null; soundStop(); soundSync(); render(); }
function sleepTick() {
  const x = S.ssnd; if (!x) return;
  if (x.end && Date.now() > x.end + 600) { S.ssnd = null; soundStop(true); soundSync(); if (S.view === 'life') render(); return; }
  const el = $('#sl-left'), nl = $('#nt-left'), txt = x.end ? 'Fades out in ' + Math.max(1, Math.ceil((x.end - Date.now()) / 60000)) + ' min' : 'Playing until you stop it';
  if (el) el.textContent = txt; if (nl) nl.textContent = txt;
  const nc = $('#nt-clock'); if (nc) nc.textContent = V.fromMin(nowMin());
}
function sleepHTML() {
  const s = SLP(), t = sleepTimes(), st = windState(), x = S.ssnd;
  let h = `<div class="slcols"><div><div class="card slhero${st !== 'day' ? ' on' : ''}"><span class="mh-l">Lights out</span><b class="mh-n num">${V.fromMin(t.lo)}</b>` +
    `<p>Up at <b>${s.wake}</b> for ${V.fmtDur(t.need).replace('h', ' hours').replace(' hours 30m', '½ hours')} of sleep. ${esc(windText())}</p>` +
    `<div class="row2"><button class="btn" data-act="sl-set">Change times</button><button class="btn" data-act="sl-tomorrow">Plan tomorrow</button></div></div>`;
  h += `<div class="card"><h2 class="ch">Sleep sounds</h2><div class="seg sm" role="group" aria-label="Sound">${SOUNDS.filter(o => o[0] !== 'off').map(([k, l]) => `<button data-act="sl-sound" data-v="${k}" aria-pressed="${s.sound === k}">${l}</button>`).join('')}</div>` +
    `<span class="lb lbt">Turn off after</span><div class="seg sm" role="group" aria-label="Timer">${[[15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 hour'], [90, '1½ hours'], [0, 'Never']].map(([v, l]) => `<button data-act="sl-timer" data-v="${v}" aria-pressed="${s.timer === v}">${l}</button>`).join('')}</div>` +
    `<label class="lb lbt" for="sl-vol">Volume</label><input type="range" id="sl-vol" min="0.02" max="1" step="0.02" value="${s.vol}">` +
    (x ? `<div class="slplay"><div class="slp-t"><span class="fdot" style="${tone(COLORS.lav)}"></span><span><b>${soundLabel(x.kind)}</b><small id="sl-left">${x.end ? 'Fades out in ' + Math.max(1, Math.ceil((x.end - Date.now()) / 60000)) + ' min' : 'Playing until you stop it'}</small></span></div><div class="row2"><button class="btn" data-act="sl-night">Dim screen</button><button class="btn pri" data-act="sl-stop">${lico('stop')}Stop</button></div></div>`
      : `<button class="btn pri wide big" data-act="sl-play">${lico('play')}Play ${soundLabel(s.sound).toLowerCase()}</button>`) +
    '<p class="muted">The sound fades out gently over the last few minutes. Leave Vasek open and turn your screen off.</p></div></div><div>';
  h += '<div class="card"><h2 class="ch">Breathe</h2>' + Object.entries(BREATH).map(([k, b]) => `<button class="brrow" data-act="br-start" data-v="${k}"><span class="cap" style="${tone(COLORS.lav)}">${lico('wind')}</span><span class="rt"><b>${b.n}</b><small>${b.why}</small></span><span class="num muted">${b.min} min</span></button>`).join('') + '</div>';
  h += `<div class="card"><h2 class="ch">Wind-down</h2><ul class="tips"><li>Get up at the same time every day, weekends too. It sets your body clock, and makes getting up easier.</li><li>Start winding down an hour before lights out: dim lights, no work, phone away from the bed.</li><li>If worries keep you awake, write tomorrow’s to-dos down first. <button class="lnk" data-act="sl-tomorrow">Plan tomorrow</button></li></ul></div></div></div>`;
  if (S.night && x) h += `<div class="night" data-act="sl-nightoff"><b class="num" id="nt-clock">${V.fromMin(nowMin())}</b><span id="nt-left">${x.end ? 'Fades out in ' + Math.max(1, Math.ceil((x.end - Date.now()) / 60000)) + ' min' : 'Playing until you stop it'}</span><button class="btn" data-act="sl-stop">Stop sound</button><small>Tap anywhere to go back</small></div>`;
  return h;
}
function sleepSetHTML() {
  const L = S.lsh;
  return `<div class="sh-h"><h2>Sleep times</h2>${xBtn}</div><p class="sub">Pick the time you want to get up every day, then how much sleep you need. Vasek works back to a lights-out time.</p>` +
    `<div class="fld"><label for="sl-wake">Get up at</label><input type="time" id="sl-wake" class="tin tsm" value="${esc(L.wake)}"></div>` +
    `<div class="fld"><span class="lb">Sleep</span><div class="seg">${[[420, '7h'], [450, '7½h'], [480, '8h'], [510, '8½h'], [540, '9h']].map(([v, l]) => `<button data-act="sl-need" data-v="${v}" aria-pressed="${L.need === v}">${l}</button>`).join('')}</div>` +
    '<p class="hint2">Most adults need 7 to 9 hours. Lights out is that long before you get up.</p></div>' +
    `<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="sl-save">Save</button></div>`;
}
const BREATH = {
  sigh: { n: 'Cyclic sighing', min: 5, why: 'In through the nose, a second top-up breath, then a long breath out. Lifted mood more than meditation in a Stanford study.', ph: [['in', 3, 'Breathe in'], ['top', 1.2, 'Top up'], ['out', 6, 'Slowly out']] },
  box: { n: 'Box breathing', min: 3, why: 'In, hold, out, hold, four seconds each.', ph: [['in', 4, 'Breathe in'], ['holdin', 4, 'Hold'], ['out', 4, 'Breathe out'], ['holdout', 4, 'Hold']] },
  four78: { n: '4-7-8 breathing', min: 3, why: 'In for 4, hold for 7, out for 8. A slow one for falling asleep.', ph: [['in', 4, 'Breathe in'], ['holdin', 7, 'Hold'], ['out', 8, 'Breathe out']] },
};
function brStart(k) {
  const B = BREATH[k]; if (!B) return;
  clearTimeout(S.br && S.br.t);
  S.br = { k, end: Date.now() + B.min * 60000, i: -1, t: 0, done: false };
  openSheet('breathe'); setTimeout(brStep, 400);
}
function brStep() {
  const R = S.br; if (!R || S.sheet !== 'breathe') return;
  const B = BREATH[R.k], c = $('#br-c'), l = $('#br-l'), left = $('#br-left');
  R.i = (R.i + 1) % B.ph.length;
  if (R.i === 0 && Date.now() >= R.end) { R.done = true; homeLog('br'); renderSheet(); return; }
  const [kind, secs, label] = B.ph[R.i];
  if (c) { c.style.transitionDuration = secs + 's'; c.dataset.k = kind; }
  if (l) l.textContent = label;
  if (left) left.textContent = mmss(Math.max(0, R.end - Date.now()));
  R.t = setTimeout(brStep, secs * 1000);
}
function breatheHTML() {
  const R = S.br, B = BREATH[R.k];
  if (R.done) return `<div class="sh-h"><h2>${B.n}</h2>${xBtn}</div><div class="brbox"><div class="brc" data-k="out"></div><p class="brl">Done. Well breathed.</p></div><div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="close">Close</button></div>`;
  return `<div class="sh-h"><h2>${B.n}</h2>${xBtn}</div><div class="brbox"><div class="brc" id="br-c" data-k="out"></div><p class="brl" id="br-l">Get comfortable</p><p class="muted num" id="br-left">${mmss(R.end - Date.now())}</p></div>` +
    `<p class="sub">${B.why}</p><div class="sh-f"><span class="sp"></span><button class="btn" data-act="close">Stop</button></div>`;
}

/* =====================================================================================================
   QUICK ADD: "£4.50 meal deal" logs spending; in Shopping, "milk, 2 bread" adds items
   ===================================================================================================== */
function lifeParse(v) {
  if (S.qaTask === v) return null; // "add as a task instead" was chosen for this text
  const ctx = qctx();
  if (ctx !== 'shop' && ctx !== 'money' && !areaOn('money')) return null;
  if (ctx === 'shop') { const items = splitItems(v); return items.length ? { life: 'shop', items, title: v } : null; }
  const AM = '(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d{1,7}(?:[.,]\\d{1,2})?)';
  let m = v.match(new RegExp('^(\\+)?\\s*£\\s*' + AM + '\\s*(.*)$')), k, amt, note;
  if (m) { k = m[1] ? 'in' : 'out'; amt = m[2]; note = m[3]; }
  else if ((m = v.match(new RegExp('^(.*?)\\s*(\\+)?£\\s*' + AM + '\\s*(.*)$')))) { k = m[2] ? 'in' : 'out'; amt = m[3]; note = (m[1] + ' ' + m[4]).trim(); }
  else if (ctx === 'money' && (m = v.match(new RegExp('^(\\+)?\\s*' + AM + '\\b\\s*(.*)$')) || v.match(new RegExp('^(.*?)\\s+(\\+)?' + AM + '$')))) {
    if (/^\+?\s*\d/.test(v)) { k = m[1] ? 'in' : 'out'; amt = m[2]; note = m[3]; } else { k = m[2] ? 'in' : 'out'; amt = m[3]; note = m[1]; }
  }
  else if (ctx === 'money') return { life: 'money', title: v, need: true };
  else return null;
  note = String(note || '').replace(/^(spent|paid|on|for|потратил[аи]?|заплатил[аи]?|на|за)\s+/i, '').replace(/^(on|for|на|за)\s+/i, '').trim();
  if (k === 'out' && (/\b(got|received|refund|loan payment|wages|salary|paid me|from mum|from dad)\b/i.test(v) || /(^|[^а-яё])(получил|вернули|возврат|зарплат|стипенди|от мамы|от папы|перевел[аи]? мне)/i.test(v))) k = 'in';
  const p = pence(/,\d{3}/.test(amt) ? amt.replace(/,/g, '') : String(amt).replace(',', '.'));
  return p ? { life: 'money', title: v, k, p, note: cap(note), c: k === 'in' ? 'in' : guessCat(note) } : null;
}
function lifePreview(q, pv) {
  const ok = q.life === 'money' ? !!LS.money && !q.need : !!LS.shop;
  $('#qaadd').disabled = !ok;
  if (q.life === 'shop') {
    pv.innerHTML = `<div class="pv-h"><span class="cap" style="${tone(COLORS.peach)}">${lico('cart')}</span><b>Add ${plural(q.items.length, 'item')} to your list</b></div><div class="chips">` +
      q.items.map(it => `<span class="chip">${esc(it.n)}${it.q > 1 ? ' × ' + it.q : ''}<small class="muted">${aisle(aisleFor(it.n)).n}</small></span>`).join('') + '</div><p>Separate items with commas. Press Add.</p>';
  } else if (q.need) {
    pv.innerHTML = `<div class="pv-h"><span class="cap" style="${tone(COLORS.mint)}">${lico('pound')}</span><b class="empty-t">Add an amount, like 4.50 ${esc(q.title)}</b></div><p>Start with + for money coming in.</p>`;
  } else {
    const c = mcat(q.c);
    pv.innerHTML = `<div class="pv-h"><span class="cap" style="${tone(COLORS[c.c])}">${lico(c.i)}</span><b>${q.k === 'in' ? '+' : ''}${gbp(q.p)}${q.note ? ' · ' + esc(q.note) : ''}</b></div><div class="chips">` +
      `<button type="button" class="chip" data-act="qa-medit">${lico(q.k === 'in' ? 'pound' : 'bag')}<span>${q.k === 'in' ? 'Money in' : 'Spent'}</span></button>` +
      (q.k === 'in' ? '' : `<button type="button" class="chip" data-act="qa-medit">${lico(c.i)}<span>${c.n}</span></button>`) +
      `<button type="button" class="chip" data-act="qa-medit">${I.cal}<span>Today</span></button></div>` +
      (S.view === 'life' && S.life === 'money' ? '' : '<button type="button" class="chip mkh" data-act="qa-astask">' + I.list + 'Add it as a task instead</button>') + '<p>Tap a detail to change it, or press Add to log it in Money.</p>';
  }
  pv.hidden = false;
}
function lifeTaskChip(q) {
  if (!q || !q.title || !areaOn('shop') || !/^(buy|get|pick up|купить|купи)\s+\S/i.test(q.title) || q.start || q.repeat) return '';
  return '<button type="button" class="chip mkh" data-act="qa-shop">' + lico('cart') + 'Put it on the shopping list instead</button>';
}
function lifeSubmit(q) {
  if (q.life === 'shop') {
    if (!LS.shop) return false;
    const n = shopAdd(q.items);
    toast(n ? 'Added ' + plural(n, 'item') : 'Already on your list');
    return true;
  }
  if (q.need || !LS.money) return false;
  const id = newId(), t = { k: q.k, p: q.p, c: q.c, n: q.note.slice(0, 80), d: todayStr(), at: Date.now() };
  putTx(id, t);
  toast((q.k === 'in' ? 'Added ' : 'Logged ') + gbp(q.p) + (q.k === 'in' ? '' : ' · ' + mcat(q.c).n), () => dropTx(id, ymOf(t.d)));
  return true;
}

/* =====================================================================================================
   ON TODAY, IN THE BAR ABOVE THE ADD BOX, AND ON THE CLOCK
   ===================================================================================================== */
function alertTile(x) {
  const { s, n } = x, big = n === 0 ? '!' : n;
  const small = s.trial ? (n === 0 ? 'Free trial ends today' : n === 1 ? 'Free trial ends tomorrow' : 'days left of free trial') : n === 0 ? 'Payment today' : 'Renews tomorrow';
  return `<button class="due${n <= 1 ? ' hot' : ''}" data-act="sub-edit" data-sid="${esc(s.id)}" style="${tone(COLORS.peri)}"><b class="num">${big}</b><span class="dt"><span class="dl">${small}</span><span class="dn">${esc(s.n)} · ${gbp(s.p)}</span></span></button>`;
}
function lifeTiles() { return !areaOn('money') ? '' : subAlerts().slice(0, 3).map(alertTile).join(''); }
function lifeBlock() { const A = areaOn('money') ? subAlerts() : []; return A.length ? `<div class="dues"><div class="hab-h"><h2>Payments <span class="n">${A.length}</span></h2></div><div class="due-l">${A.map(alertTile).join('')}</div></div>` : ''; }
function lifeBar(bar) { // the slim bar above the add box: a workout or sleep sound in progress, or wind-down time
  const onLife = S.view === 'life', L = S.glive, x = S.ssnd;
  let html = null, v = null, col = null;
  if (L && !(onLife && S.life === 'gym')) {
    v = 'gym'; col = COLORS.sky;
    html = `<span class="fdot"></span><b>Workout</b><span class="ft">${esc(L.n || '')}${L.re && L.re > Date.now() ? ' · rest' : ''}</span><span class="num">${L.re && L.re > Date.now() ? mmss(L.re - Date.now()) : mmss(Date.now() - L.s)}</span>`;
  } else if (x && !(onLife && S.life === 'sleep')) {
    v = 'sleep'; col = COLORS.lav;
    html = `<span class="fdot"></span><b>${soundLabel(x.kind)}</b><span class="ft">${x.end ? 'fades out in ' + Math.max(1, Math.ceil((x.end - Date.now()) / 60000)) + ' min' : 'playing'}</span><span class="num">${x.end ? mmss(Math.max(0, x.end - Date.now())) : ''}</span>`;
  } else if (S.settings.sleep && areaOn('sleep') && windState() === 'wind' && !(onLife && S.life === 'sleep') && S.view !== 'focus') {
    v = 'sleep'; col = COLORS.lav;
    html = `<span class="fdot"></span><b>Wind-down time</b><span class="ft">Lights out ${V.fromMin(sleepTimes().lo)}</span><span class="num">${untilMin(sleepTimes().lo)}</span>`;
  }
  if (!html) return false;
  bar.hidden = false; bar.dataset.act = 'life-go'; bar.dataset.v = v;
  const st = tone(col); if (bar.getAttribute('style') !== st) bar.setAttribute('style', st);
  if (bar.innerHTML !== html) bar.innerHTML = html;
  return true;
}
const lifeAwake = () => !!(S.glive && S.view === 'life' && S.life === 'gym');
function lifeDaily() {
  if (S.lastLifeDay !== todayStr()) { S.lastLifeDay = todayStr(); moneyCatchUp(); }
  const ae = document.activeElement;
  if (S.view === 'life' && !S.sheet && !S.glive && !(ae && ae.closest && ae.closest('main input')) && Math.floor(Date.now() / 60000) !== Math.floor((S.drawnAt || 0) / 60000)) render();
}
setInterval(() => { gymTick(); sleepTick(); nightTick(); keepSync(); }, 1000);

/* =====================================================================================================
   SHARED FROM ANOTHER APP (Android: Share → Vasek)
   ===================================================================================================== */
function lifeShared() {
  if (!SHARED) return;
  const url = SHARED.url || ((SHARED.text.match(/https?:\/\/\S+/) || [])[0] || ''), text = SHARED.text.replace(url, '').trim();
  const am = (SHARED.text + ' ' + SHARED.title).match(/£\s*(\d{1,6}(?:\.\d{1,2})?)/), items = splitItems(text);
  S.lsh = { title: SHARED.title.trim(), text, url, when: 'today', p: am ? pence(am[1]) : null, items };
  const open = () => { if (store.tasks || Date.now() - t0 > 8000) openSheet('shared'); else setTimeout(open, 300); }, t0 = Date.now();
  setTimeout(open, document.getElementById('boot') ? 2400 : 300);
}
function sharedHTML() {
  const L = S.lsh, title = sharedTitle();
  const many = L.items.length >= 2 && !L.url;
  return `<div class="sh-h"><h2>Save to Vasek</h2>${xBtn}</div>` +
    `<div class="shbox">${L.title ? `<b>${esc(L.title)}</b>` : ''}${L.text ? `<p>${esc(L.text.slice(0, 280))}${L.text.length > 280 ? '…' : ''}</p>` : ''}${L.url ? `<small>${esc(L.url.slice(0, 90))}</small>` : ''}</div>` +
    `<div class="shopt"><div class="sho-t"><span class="cap" style="${tone(COLORS.peri)}">${I.list}</span><span><b>As a task</b><small>“${esc(title)}”${L.url ? ', with the link in its notes' : ''}</small></span></div>` +
    `<div class="seg sm">${[['today', 'Today'], ['week', 'This week'], ['none', 'No date']].map(([k, l]) => `<button data-act="sh-when" data-v="${k}" aria-pressed="${L.when === k}">${l}</button>`).join('')}</div>` +
    `<button class="btn${many || L.p ? '' : ' pri'} wide" data-act="sh-task">Add task</button></div>` +
    (L.items.length ? `<div class="shopt"><div class="sho-t"><span class="cap" style="${tone(COLORS.peach)}">${lico('cart')}</span><span><b>On the shopping list</b><small>${esc(L.items.slice(0, 6).map(i => i.n).join(', ') + (L.items.length > 6 ? '…' : ''))}</small></span></div><button class="btn${many && !L.p ? ' pri' : ''} wide" data-act="sh-shop">Add ${plural(L.items.length, 'item')}</button></div>` : '') +
    (L.p ? `<div class="shopt"><div class="sho-t"><span class="cap" style="${tone(COLORS.mint)}">${lico('pound')}</span><span><b>As spending</b><small>${gbp(L.p)}, today</small></span></div><button class="btn pri wide" data-act="sh-spend">Log ${gbp(L.p)}</button></div>` : '');
}
function sharedTitle() {
  const L = S.lsh, first = (L.text.split('\n').map(x => x.trim()).find(Boolean) || '');
  let host = ''; try { host = new URL(L.url).hostname.replace(/^www\./, ''); } catch (_) {}
  return (L.title || first || (host ? 'Read: ' + host : 'Shared item')).slice(0, 90);
}

/* =====================================================================================================
   SHEETS, CLICKS, TYPING
   ===================================================================================================== */
function lifeSheet(k) {
  if (!LIFE_SHEETS.has(k)) return '';
  if (k === 'expick') return S.lpick ? pickHTML() : '';
  if (k === 'plan') return S.lplan ? planHTML() : '';
  if (k === 'breathe') return S.br ? breatheHTML() : '';
  if (k === 'gdone') return S.glive && S.lsh ? gFinishHTML() : '';
  if (!S.lsh) return '';
  return k === 'spend' ? spendHTML() : k === 'msetup' ? msetupHTML() : k === 'sub' ? subHTML() : k === 'item' ? itemHTML() : k === 'shopdone' ? shopDoneHTML()
    : k === 'exm' ? exmHTML() : k === 'wview' ? wviewHTML() : k === 'sleepset' ? sleepSetHTML() : k === 'shared' ? sharedHTML() : '';
}
function lifeClose(was) {
  if (was === 'breathe' && S.br) { clearTimeout(S.br.t); S.br = null; }
  if (LIFE_SHEETS.has(was)) { S.lsh = null; S.lpick = null; S.lplan = null; }
}
function lifeAct(act, b) {
  const v = b && b.dataset ? b.dataset.v : undefined, L = S.lsh, num = x => +x;
  switch (act) {
    case 'life-go': lifeGo(v); break;
    case 'life-back': lifeGo(null); break;
    // money
    case 'm-new': openSpend(null, v === 'in' ? 'in' : 'out'); break;
    case 'm-edit': { const t = allTx().find(x => x.id === b.dataset.tid); if (t) openSpend(t); break; }
    case 'm-k': L.k = v; renderSheet(); break;
    case 'm-cat': L.c = v; renderSheet(); break;
    case 'm-day': L.d = v; renderSheet(); break;
    case 'm-save': spendSave(); break;
    case 'm-del': { const t0 = S.mtx[L.m] && S.mtx[L.m][L.id], id = L.id, m = L.m; closeSheet(); if (t0) { dropTx(id, m); toast('Deleted', () => putTx(id, t0)); } break; }
    case 'm-setup': openMoneySetup(); break;
    case 'ms-save': msetupSave(); break;
    case 'm-more': S.mshow += 30; render(); break;
    case 'qa-astask': { const t = $('#qain').value.trim(); S.qaTask = t; S.qa = V.parse(t, new Date()); renderPreview(); break; }
    case 'qa-medit': { const q = S.qa; if (q && q.life === 'money' && !q.need) { S.lsh = { k: q.k, amt: (q.p / 100).toFixed(2).replace(/\.00$/, ''), note: q.note, c: q.k === 'in' ? null : q.c, d: todayStr() }; clearQA(); openSheet('spend'); } break; }
    case 'qa-shop': { const q = S.qa, items = q && splitItems(q.title); if (items && items.length && LS.shop) { const n = shopAdd(items); clearQA(); toast(n ? 'Added ' + plural(n, 'item') + ' to your shopping list' : 'Already on your list', () => lifeGo('shop'), 'Show'); } break; }
    case 'sub-new': openSub(null); break;
    case 'sub-edit': { const s = subList().find(x => x.id === b.dataset.sid); if (s) openSub(s); break; }
    case 'sub-quick': L.n = v; renderSheet(); { const el = $('#sub-p'); if (el) el.focus(); } break;
    case 'sub-cyc': L.cyc = v; renderSheet(); break;
    case 'sub-save': subSave(); break;
    case 'sub-del': { const s0 = M().subs[L.id], id = L.id; closeSheet(); if (s0) { saveMoney({ subs: { [id]: null } }); toast(s0.n + ' deleted', () => saveMoney({ subs: { [id]: s0 } })); } break; }
    // shopping
    case 'sp-tick': { const id = b.closest('[data-iid]').dataset.iid, x = S.shop.items[id]; if (x) saveShop({ items: { [id]: { done: !x.done, at: x.done ? Date.now() : x.at } } }); break; }
    case 'sp-edit': { const id = b.closest('[data-iid]').dataset.iid, x = S.shop.items[id]; if (x) { S.lsh = { id, n: x.n, q: x.q || 1, c: x.c || 'other' }; openSheet('item'); } break; }
    case 'sp-again': { const h = S.shop.hist[b.dataset.k]; if (h) shopAdd([{ n: h.n, q: 1 }]); break; }
    case 'sp-clear': { const n = clearTicked(); toast(plural(n, 'item') + ' cleared'); break; }
    case 'sp-done': S.lsh = { amt: '', store: '' }; openSheet('shopdone'); setTimeout(() => { const el = $('#sp-amt'); if (el) el.focus(); }, 80); break;
    case 'sp-skip': { const n = clearTicked(); closeSheet(); toast(plural(n, 'item') + ' cleared'); break; }
    case 'sp-donesave': {
      const p = pence(L.amt); if (!p || p < 0) { toast('Type what you paid, like 23.40'); break; }
      const n = clearTicked(), id = newId(), t = { k: 'out', p, c: 'groc', n: (L.store.trim() || 'Food shop') + ' · ' + plural(n, 'item'), d: todayStr(), at: Date.now() };
      putTx(id, t); closeSheet(); toast('Logged ' + gbp(p) + ' as groceries', () => dropTx(id, ymOf(t.d))); break;
    }
    case 'it-q': L.q = Math.max(1, Math.min(99, L.q + num(v))); renderSheet(); break;
    case 'it-aisle': L.c = v; renderSheet(); break;
    case 'it-save': { if (!L.n.trim()) { toast('Give it a name'); break; } const x = S.shop.items[L.id], part = { items: { [L.id]: { n: cap(L.n.trim()), q: L.q, c: L.c } } }; if (x && x.c !== L.c) part.cat = { [skey(L.n)]: L.c }; saveShop(part); closeSheet(); break; }
    case 'it-del': { const id = L.id, x0 = S.shop.items[id]; closeSheet(); saveShop({ items: { [id]: null } }); if (x0) toast(x0.n + ' removed', () => saveShop({ items: { [id]: x0 } })); break; }
    // gym
    case 'g-start': gStart(b.dataset.pid); break;
    case 'g-plan-new': openPlan(null); break;
    case 'g-plan-edit': { const p = planList().find(x => x.id === b.dataset.pid); if (p) openPlan(p); break; }
    case 'pl-sets': { const e = S.lplan.ex[num(b.dataset.i)]; e.sets = Math.max(1, Math.min(10, e.sets + num(v))); renderSheet(); break; }
    case 'pl-rm': S.lplan.ex.splice(num(b.dataset.i), 1); renderSheet(); break;
    case 'pl-up': { const i = num(b.dataset.i), E = S.lplan.ex; [E[i - 1], E[i]] = [E[i], E[i - 1]]; renderSheet(); break; }
    case 'pl-add': openPick('plan'); break;
    case 'pl-save': { const P = S.lplan; if (!P.n.trim()) { toast('Give the workout a name'); const el = $('#pl-n'); if (el) el.focus(); break; } const id = P.id || newId(), old = P.id && S.gym.plans[P.id]; saveGym({ plans: { [id]: { n: P.n.trim(), ex: P.ex, at: old ? old.at || Date.now() : Date.now() } } }); closeSheet(); toast(P.id ? 'Saved' : P.n.trim() + ' saved'); break; }
    case 'pl-del': { const id = S.lplan.id, p0 = S.gym.plans[id]; closeSheet(); if (p0) { saveGym({ plans: { [id]: null } }); toast(p0.n + ' deleted', () => saveGym({ plans: { [id]: p0 } })); } break; }
    case 'ex-g': S.lpick.g = v === 'All' ? null : v; renderSheet(); break;
    case 'ex-pick': pickDone(b.dataset.x); break;
    case 'ex-new': { const n = cap(S.lpick.q.trim()).slice(0, 40); if (!n) break; const id = 'c' + newId(); saveGym({ custom: { [id]: { n, g: S.lpick.g || 'Other', k: 'w', rest: 120 } } }); pickDone(id); break; }
    case 'ex-back': if (S.lpick && S.lpick.to === 'plan' && S.lplan) { S.lpick = null; openSheet('plan'); } else closeSheet(); break;
    case 'g-set': gSet(num(b.dataset.i), num(b.dataset.j)); break;
    case 'g-addset': { const e = S.glive.ex[num(b.dataset.i)], last = e.sets[e.sets.length - 1]; e.sets.push(Object.assign(blankSet(), last && last.ok ? { w: last.w, r: last.r } : {})); saveLive(); render(); break; }
    case 'g-rmset': { const e = S.glive.ex[num(b.dataset.i)]; if (e.sets.length > 1) { e.sets.pop(); saveLive(); render(); } break; }
    case 'g-exm': S.lsh = { i: num(b.dataset.i) }; openSheet('exm'); break;
    case 'exm-rest': S.glive.ex[L.i].rest = num(v); saveLive(); renderSheet(); render(); break;
    case 'exm-rm': { const i = L.i, e0 = S.glive.ex[i]; S.glive.ex.splice(i, 1); saveLive(); closeSheet(); render(); toast(exDef(e0.x).n + ' removed', () => { S.glive.ex.splice(i, 0, e0); saveLive(); render(); }); break; }
    case 'exm-up': { const i = L.i, E = S.glive.ex; if (i > 0) { [E[i - 1], E[i]] = [E[i], E[i - 1]]; saveLive(); } closeSheet(); render(); break; }
    case 'g-addex': openPick('live'); break;
    case 'g-rest': { const G = S.glive; if (!G) break; if (v === 'skip') G.re = null; else if (G.re) { G.re = Math.max(Date.now() + 1000, G.re + num(v) * 1000); G.rt = Math.max(G.rt, Math.round((G.re - Date.now()) / 1000)); } saveLive(); render(); break; }
    case 'g-finish': S.lsh = { saveAs: !S.glive.plan && S.glive.ex.length > 0, name: S.glive.n && S.glive.n !== 'Workout' ? S.glive.n : '' }; openSheet('gdone'); break;
    case 'gd-save': gSave(); break;
    case 'g-discard': { const g0 = S.glive; S.glive = null; saveLive(); render(); toast('Workout discarded', () => { S.glive = g0; saveLive(); lifeGo('gym'); }); break; }
    case 'g-view': S.lsh = { wid: b.dataset.wid, m: b.dataset.m }; openSheet('wview'); break;
    case 'wv-del': { const { wid, m } = L, w0 = S.gwk[m] && S.gwk[m][wid]; closeSheet(); if (w0) { S.gwk[m] = Object.assign({}, S.gwk[m], { [wid]: null }); mergeTo(LS.gmonths.doc(m), 'gm' + m, { w: { [wid]: null } }); scheduleRender(); toast('Workout deleted', () => { S.gwk[m] = Object.assign({}, S.gwk[m], { [wid]: w0 }); mergeTo(LS.gmonths.doc(m), 'gm' + m, { w: { [wid]: w0 } }); scheduleRender(); }); } break; }
    // sleep
    case 'sl-sound': setSleep({ sound: v }); if (S.ssnd) { S.ssnd.kind = v; soundPlay(v, SLP().vol); sleepFade(); } render(); break;
    case 'sl-timer': setSleep({ timer: num(v) }); if (S.ssnd) { S.ssnd.end = num(v) ? Date.now() + num(v) * 60000 : null; soundStop(true); soundPlay(S.ssnd.kind, SLP().vol); sleepFade(); } render(); break;
    case 'sl-play': sleepPlay(); break;
    case 'sl-stop': sleepStop(); break;
    case 'sl-night': S.night = true; render(); break;
    case 'sl-nightoff': S.night = false; render(); break;
    case 'sl-set': { const s = SLP(); S.lsh = { wake: s.wake, need: s.need }; openSheet('sleepset'); break; }
    case 'sl-need': L.need = num(v); renderSheet(); break;
    case 'sl-save': if (/^\d{2}:\d{2}$/.test(L.wake)) { setSleep({ wake: L.wake, need: L.need }); closeSheet(); render(); } else toast('Pick a time to get up'); break;
    case 'sl-tomorrow': go('day', V.addDays(todayStr(), 1)); break;
    case 'br-start': brStart(v); break;
    // shared
    case 'sh-when': L.when = v; renderSheet(); break;
    case 'sh-task': {
      const td = todayStr(), t = newTask({ title: sharedTitle(), notes: [L.title && L.text ? L.text : '', L.url].filter(Boolean).join('\n'), date: L.when === 'today' ? td : null, week: L.when === 'week' ? curWeek() : null, start: null, duration: null, repeat: null, priority: 'medium' });
      putTask(t); closeSheet(); addedToast(t); break;
    }
    case 'sh-shop': { const n = shopAdd(L.items); closeSheet(); lifeGo('shop'); toast(n ? 'Added ' + plural(n, 'item') : 'Already on your list'); break; }
    case 'sh-spend': { const p = L.p; S.lsh = { k: 'out', amt: (p / 100).toFixed(2), note: L.title.slice(0, 80), c: null, d: todayStr() }; openSheet('spend'); break; }
  }
}
function lifeInput(e) {
  const t = e.target, id = t.id || '', L = S.lsh;
  if (id === 'm-amt' && L) { L.amt = t.value; return true; }
  if (id === 'm-note' && L) { L.note = t.value; const c = $('#m-cats'); if (c && !L.c) c.innerHTML = catChips(guessCat(L.note)); return true; }
  if (id === 'm-date' && L) { if (t.value) { L.d = t.value; } return true; }
  if ((id === 'ms-bal' || id === 'ms-payp' || id === 'ms-payd') && L) { L[{ 'ms-bal': 'bal', 'ms-payp': 'payp', 'ms-payd': 'payd' }[id]] = t.value; return true; }
  if (id === 'sub-n' && L) { L.n = t.value; return true; }
  if (id === 'sub-p' && L) { L.amt = t.value; return true; }
  if (id === 'sub-next' && L) { L.next = t.value; return true; }
  if (id === 'it-n' && L) { L.n = t.value; return true; }
  if ((id === 'sp-amt' || id === 'sp-store') && L) { L[id === 'sp-amt' ? 'amt' : 'store'] = t.value; return true; }
  if (id === 'pl-n' && S.lplan) { S.lplan.n = t.value; return true; }
  if (id === 'ex-q' && S.lpick) { S.lpick.q = t.value; const l = $('#ex-list'); if (l) l.innerHTML = pickList(); return true; }
  if (id === 'gd-name' && L) { L.name = t.value; return true; }
  if (id === 'g-name' && S.glive) { S.glive.n = t.value.slice(0, 40); saveLive(true); return true; }
  const g = id.match(/^g([wr])-(\d+)-(\d+)$/);
  if (g && S.glive) { const z = S.glive.ex[+g[2]] && S.glive.ex[+g[2]].sets[+g[3]]; if (z) { z[g[1]] = t.value.replace(/[^\d.,]/g, '').slice(0, 6); saveLive(true); } return true; }
  if (id === 'sl-vol') { setSleep({ vol: +t.value }, true); clearTimeout(S.slvT); S.slvT = setTimeout(saveSettings, 600); if (S.ssnd) sleepFade(); return true; }
  if (id === 'sl-wake' && L) { L.wake = t.value; return true; }
  return false;
}
function lifeChange(e) {
  const t = e.target, id = t.id || '', L = S.lsh;
  if (id === 'm-date' && L) { if (t.value) { L.d = t.value; renderSheet(); } return true; }
  if (id === 'sub-trial' && L) { L.trial = t.checked; renderSheet(); return true; }
  if (id === 'gd-plan' && L) { L.saveAs = t.checked; renderSheet(); return true; }
  if (id === 'sl-wake' && L) { L.wake = t.value; return true; }
  return ['m-amt', 'm-note', 'ms-bal', 'ms-payp', 'ms-payd', 'sub-n', 'sub-p', 'sub-next', 'it-n', 'sp-amt', 'sp-store', 'pl-n', 'ex-q', 'gd-name', 'g-name', 'sl-vol'].includes(id) || /^g[wr]-/.test(id);
}
function lifeKey(e) {
  if (e.key !== 'Enter') return false;
  const id = (e.target && e.target.id) || '', next = sel => { e.preventDefault(); const el = $(sel); if (el) el.focus(); return true; };
  const run = f => { e.preventDefault(); f(); return true; };
  if (id === 'm-amt') return next('#m-note');
  if (id === 'm-note') return run(spendSave);
  if (id === 'ms-bal') return next('#ms-payd');
  if (id === 'ms-payp') return run(msetupSave);
  if (id === 'sub-n') return next('#sub-p');
  if (id === 'sub-p') return run(subSave);
  if (id === 'it-n') return run(() => lifeAct('it-save'));
  if (id === 'sp-amt' || id === 'sp-store') return run(() => lifeAct('sp-donesave'));
  if (id === 'pl-n' || id === 'gd-name' || id === 'g-name') return run(() => e.target.blur());
  if (id === 'ex-q') return run(() => { const f = $('#ex-list [data-act]'); if (f) f.click(); });
  const g = id.match(/^g([wr])-(\d+)-(\d+)$/);
  if (g) return g[1] === 'w' ? next('#gr-' + g[2] + '-' + g[3]) : run(() => { e.target.blur(); gSet(+g[2], +g[3]); });
  return false;
}

/* ---------- backup ---------- */
function lifeExport() {
  return { money: S.money, moneyMonths: S.mtx, shop: S.shop, gym: S.gym ? { plans: S.gym.plans, custom: S.gym.custom } : null, gymMonths: S.gwk };
}
function lifeImport(d) {
  if (!d || typeof d !== 'object') return;
  const obj = x => x && typeof x === 'object' && !Array.isArray(x);
  if (obj(d.money)) saveMoney({ bal: d.money.bal || null, pay: d.money.pay || null, subs: d.money.subs || {}, learn: d.money.learn || {} });
  if (obj(d.moneyMonths)) for (const m in d.moneyMonths) if (/^\d{4}-\d{2}$/.test(m) && obj(d.moneyMonths[m])) { S.mtx[m] = Object.assign({}, S.mtx[m], d.moneyMonths[m]); mergeTo(LS.months && LS.months.doc(m), 'mt' + m, { tx: d.moneyMonths[m] }); }
  if (obj(d.shop)) saveShop({ items: d.shop.items || {}, hist: d.shop.hist || {}, cat: d.shop.cat || {} });
  if (obj(d.gym)) saveGym({ plans: d.gym.plans || {}, custom: d.gym.custom || {} });
  if (obj(d.gymMonths)) for (const m in d.gymMonths) if (/^\d{4}-\d{2}$/.test(m) && obj(d.gymMonths[m])) { S.gwk[m] = Object.assign({}, S.gwk[m], d.gymMonths[m]); mergeTo(LS.gmonths && LS.gmonths.doc(m), 'gm' + m, { w: d.gymMonths[m] }); }
}

/* =====================================================================================================
   HOME: the first screen, and the parts that tie Vasek's areas together.
   Research behind the design (December 2026):
   - Home is a feed of cards you can hide and reorder, like Samsung Health's Home tab ("Edit home": add, remove and
     move trackers, with the edit button at the bottom). Phone: one column, with small area tiles side by side.
     Laptop: the cards spread over two or three columns.
   - Navigation: Day, Week, Month and Year become one Calendar place with a switch at the top, so the bottom bar keeps
     five places: Home, Calendar, +, Focus, Life. On a laptop the same places sit in a rail down the left edge with the
     + at the top (Material 3: a navigation rail holds 3 to 7 places plus an optional add button).
   - The + opens the add box with a row of types (Task, Spending, Shopping, Workout, Habit). Google Calendar moved its
     Event / Task choice out of a pop-up menu and into the add screen, so you can start typing straight away.
   - Morning and evening: Samsung's Now Brief gives a morning brief (sleep, schedule) and an evening one. Morning here:
     what's left over, today's plan, when you'll finish, tonight's lights out. Evening (from the time in Settings):
     what got done, moving what's left, tomorrow and wind-down, then "Done for the day" (a daily shutdown).
   - Weekly review: GTD's Get Clear / Get Current / Get Creative, made short: the week in numbers, what's left over,
     next week and up to three goals that then sit on Home. Offered on Sunday from 16:00 and on Monday.
   - Insights: Exist finds links between areas of life ("most tasks done on days you work out"). Here they're shown
     as patterns, never causes, from the last 8 weeks, and only once there's enough data. No mood tracking.
   - Companion: one creature for all of life that grows from energy you earn by looking after yourself (like Finch).
     It never gets sad, hungry or ill and never shrinks: energy only adds up.
   - Year in pixels: a square per day for everything, or for one area at a time.
   - Search: one box for everything, like Things' Quick Find: tasks, spending, subscriptions, shopping, workouts,
     habits, and the screens themselves, so typing "sleep" also offers to jump to Sleep.
   Data: data/users/<uid>/me { days:{date:{plan:ms, close:ms, br:count}}, weeks:{monday:{done:ms, goals:[{t,done}]}} }.
   Home's layout, glance chips, hidden areas and the companion's name live in settings (home, areas, comp).
   ===================================================================================================== */
Object.assign(S, { me: { days: {}, weeks: {} }, uid: null, adding: false, addCtx: null, wr: null, calv: 'day', ymet: 'all' });
try { S.calv = localStorage.getItem('vasek.calv') || 'day'; S.ymet = localStorage.getItem('vasek.ymet') || 'all'; } catch (_) {}
const HS = { me: null };
const CALV = ['day', 'week', 'month', 'year'];
const isCal = v => CALV.includes(v);
if (!isCal(S.calv)) S.calv = 'day';
function setCalv(v) { if (!isCal(v)) return; S.calv = v; try { localStorage.setItem('vasek.calv', v); } catch (_) {} }
const HP = {
  home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
  pix: 'M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4zM4 16h4v4H4zM10 16h4v4h-4z',
  review: 'M4 6h12M4 12h8M4 18h6M14 17l2.5 2.5L21 15',
  paw: 'M8 7.5a1.6 2 0 1 0 0 .1zM16 7.5a1.6 2 0 1 0 0 .1zM4.8 12a1.5 1.8 0 1 0 0 .1zM19.2 12a1.5 1.8 0 1 0 0 .1zM12 12c-3 0-5 3.4-5 5.4 0 1.6 1.4 2.1 2.6 1.7 1.1-.4 1.6-.6 2.4-.6s1.3.2 2.4.6c1.2.4 2.6-.1 2.6-1.7 0-2-2-5.4-5-5.4z',
  timer: 'M12 6a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15zM12 10v4l2.5 1.5M10 2.5h4',
  up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  go: 'M5 12h14M13 6l6 6-6 6',
};
const hico = k => `<svg class="i" viewBox="0 0 24 24"><path d="${HP[k] || LP[k] || ICONS[k] || LP.dots}"/></svg>`;

/* ---------- connecting ---------- */
function homeConnect(db, uid) {
  S.uid = uid;
  try { HS.me = db.doc('data/users/' + uid + '/me'); } catch (_) { return; }
  HS.me.onSnapshot(s => {
    const x = s.data() || {};
    S.me = { days: x.days || {}, weeks: x.weeks || {} };
    if (S.view === 'home' || (S.view === 'life' && S.life === 'pet')) scheduleRender();
  }, () => {});
}
function saveMe(part) { S.me = deep(S.me, part); mergeTo(HS.me, 'me', part); XPC = null; scheduleRender(); }
const meDay = (d = todayStr()) => (S.me.days || {})[d] || {};
function homeLog(k) { const td = todayStr(); saveMe({ days: { [td]: { [k]: (meDay(td)[k] || 0) + 1 } } }); }

/* ---------- areas and Home's layout (Settings: home, areas, comp) ---------- */
const AREAS = [['money', 'Money'], ['shop', 'Shopping'], ['gym', 'Gym'], ['sleep', 'Sleep']];
const areaOn = k => (S.settings.areas || {})[k] !== false;
const HCARDS = [['mode', 'Morning and evening'], ['glance', 'At a glance'], ['pet', 'Companion'], ['today', 'Today'], ['habits', 'Habits'], ['focus', 'Focus'],
  ['gym', 'Gym', 'gym'], ['money', 'Money', 'money'], ['shop', 'Shopping', 'shop'], ['sleep', 'Sleep', 'sleep'], ['week', 'This week'], ['insight', 'Insight']];
const DEFCHIPS = ['next', 'tasks', 'habits', 'focus', 'left', 'alarm'];
function homeCfg() {
  const h = S.settings.home || {}, all = HCARDS.map(c => c[0]), order = (Array.isArray(h.order) ? h.order : []).filter(k => all.includes(k));
  for (const k of all) if (!order.includes(k)) order.push(k);
  return { order, hide: Object.assign({}, h.hide || {}), chips: Array.isArray(h.chips) ? h.chips.filter(k => GLANCE[k]) : DEFCHIPS.slice() };
}
const cardArea = k => { const c = HCARDS.find(x => x[0] === k); return c && c[2]; };
const cardOn = (k, C) => !C.hide[k] && !(cardArea(k) && !areaOn(cardArea(k)));
function setHome(part) { S.settings.home = Object.assign(homeCfg(), part); saveSettings(); render(); if (S.sheet === 'hedit') renderSheet(); }

/* ---------- navigation: tabs, Calendar's switch, the + ---------- */
function tabGo(v) {
  closeAdd();
  if (v === 'home') {
    const was = S.view === 'home'; S.view = 'home'; render();
    const h = $('#main .home'); if (was && h) h.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  if (v === 'cal') return go(isCal(S.view) ? S.view : S.calv, todayStr());
  if (v === 'focus') return go('focus');
  if (v === 'life') return lifeGo(S.view === 'life' ? null : S.life);
  go(v, v === 'day' ? todayStr() : focusDate());
}
function calGo(v) {
  const td = todayStr(); let d = td;
  if (S.view === 'day') d = S.day;
  else if (S.view === 'week') d = S.week <= td && td <= V.addDays(S.week, 6) ? td : S.week;
  else if (S.view === 'month') d = S.month === td.slice(0, 7) ? td : S.month + '-01';
  else if (S.view === 'year') d = S.year === +td.slice(0, 4) ? td : S.year + '-01-01';
  go(v, d);
}
const calSegHTML = () => [['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year']].map(([k, l]) => `<button data-act="calv" data-v="${k}" aria-pressed="${S.view === k}">${l}</button>`).join('');
function homeHead() {
  const n = nowMin(), td = todayStr();
  return { h1: n >= 300 && n < 720 ? 'Good morning' : n >= 720 && n < 1080 ? 'Good afternoon' : 'Good evening', sub: (isWide() ? V.DAY_LONG : V.DAY_SHORT)[V.weekday(td)] + ' ' + V.ddmm(td) + ' · Week ' + isoWeek(td) };
}
function isoWeek(d) {
  const t = V.toDate(d), day = (t.getDay() + 6) % 7; t.setDate(t.getDate() - day + 3);
  const first = new Date(t.getFullYear(), 0, 4);
  return 1 + Math.round(((t - first) / 864e5 - 3 + ((first.getDay() + 6) % 7)) / 7);
}

// The add box. Phone: hidden until + is tapped (or on Money and Shopping, where it adds there). Laptop: always shown.
const QT = [['task', 'Task', 'list', null], ['money', 'Spending', 'pound', 'mint'], ['shop', 'Shopping', 'cart', 'peach'], ['gym', 'Workout', 'gym', 'sky'], ['habit', 'Habit', 'check', 'sage'], ['alarm', 'Alarm', 'alarm', 'lav']];
const ctxScreen = () => S.view === 'life' && (S.life === 'money' || S.life === 'shop');
const qctx = () => S.addCtx === 'task' ? null : S.addCtx || (ctxScreen() ? S.life : null);
function qtypesHTML() {
  const cur = qctx() || 'task';
  return QT.filter(([k]) => !['money', 'shop', 'gym'].includes(k) && k !== 'alarm' || areaOn(k === 'alarm' ? 'sleep' : k)).map(([k, l, ic, c]) =>
    `<button type="button" class="qt" data-act="qt" data-v="${k}"${k === 'gym' || k === 'alarm' ? '' : ` aria-pressed="${k === cur}"`} style="${c ? tone(COLORS[c]) : '--tc:var(--acc)'}">${k === 'habit' ? CHECK : k === 'task' ? I.list : k === 'alarm' ? hico('alarm') : lico(ic)}<span>${l}</span></button>`).join('');
}
function homePlaceholder() {
  const c = S.addCtx;
  if (c === 'task') return isWide() ? 'Add a task… e.g. gym mon 18:00 1h every week' : 'Add a task…';
  if (c === 'money') return isWide() ? 'Log spending… e.g. £4.50 meal deal, or +£20 from mum' : 'e.g. 4.50 lunch';
  if (c === 'shop') return isWide() ? 'Add to the shopping list… e.g. milk, 2 bread, eggs' : 'Add milk, eggs…';
  if (c === 'habit') return 'New daily habit, e.g. drink water';
  return null;
}
function qaSync() {
  const b = document.body, qt = $('#qtypes');
  b.classList.toggle('adding', !!S.adding); b.classList.toggle('qctx', ctxScreen());
  if (qt) { const h = S.adding ? qtypesHTML() : ''; qt.hidden = !S.adding; if (qt.innerHTML !== h) qt.innerHTML = h; }
  document.querySelectorAll('[data-act=plus]').forEach(x => { x.setAttribute('aria-expanded', S.adding ? 'true' : 'false'); x.setAttribute('aria-label', S.adding ? 'Close the add box' : 'Add'); });
  const qi = $('#qain'), ph = homePlaceholder() || lifePlaceholder() || (isWide() ? 'Add a task… e.g. gym mon 18:00 1h every week' : 'Add a task…');
  if (qi && qi.placeholder !== ph) qi.placeholder = ph;
}
const parseQA = v => homeParse(v) || lifeParse(v) || V.parse(v, new Date());
function reparse() { const qi = $('#qain'), v = qi ? qi.value.trim() : ''; S.qa = v ? parseQA(v) : null; renderPreview(); }
function openAdd(ctx) {
  S.adding = true; S.addCtx = ctx || null; qaSync(); reparse();
  const qi = $('#qain'); if (qi && !qi.disabled) qi.focus();
}
function closeAdd() {
  if (!S.adding && !S.addCtx) return;
  S.adding = false; S.addCtx = null;
  const qi = $('#qain'), wide = isWide();
  if (qi && qi.value && !wide && !ctxScreen()) clearQA(); // the box hides on a phone, so don't leave half-typed text in it
  if (qi && document.activeElement === qi && !wide && !ctxScreen()) qi.blur();
  reparse(); qaSync();
}
function qtPick(v) {
  if (v === 'gym') { closeAdd(); if (S.glive || planList().length) lifeGo('gym'); else gStart(null); return; }
  if (v === 'alarm') { closeAdd(); lifeGo('sleep'); openAlarm(null); return; }
  S.addCtx = v; S.adding = true; S.qaTask = null; qaSync(); reparse();
  const qi = $('#qain'); if (qi) qi.focus();
}
function homeParse(v) { return S.addCtx === 'habit' ? { habit: true, title: cap(v.trim()).slice(0, 60) } : null; }
function homePreview(q, pv) {
  $('#qaadd').disabled = !store.habits;
  pv.innerHTML = `<div class="pv-h"><span class="cap" style="${tone(COLORS.sage)}">${CHECK}</span><b>${esc(q.title)}</b></div><p>A new daily habit. Press Add, then tick it off each day on Home.</p>`;
  pv.hidden = false;
}
function homeSubmit(q) { if (!store.habits) return false; addHabitNamed(q.title); return true; }
document.addEventListener('focusin', e => { if (e.target && e.target.id === 'qain' && !S.adding) { S.adding = true; qaSync(); } });
document.addEventListener('focusout', e => {
  if (!e.target || !e.target.closest || !e.target.closest('.qa')) return;
  setTimeout(() => {
    const qa = $('.qa'), qi = $('#qain'), ae = document.activeElement;
    if (!S.adding || S.sheet || (qa && qa.contains(ae)) || (qi && qi.value.trim())) return;
    S.adding = false; S.addCtx = null; reparse(); qaSync();
  }, 180);
});
document.addEventListener('mousedown', e => { if (e.target.closest && e.target.closest('#qtypes')) e.preventDefault(); }); // keep the keyboard up while switching type

/* ---------- the companion: one creature for all of life ---------- */
const XPR = [['t', 'Tick off a task', 10], ['h', 'Tick off a habit', 5], ['f', 'Each minute of focus', 1, 180], ['w', 'Finish a workout', 30, 2, 'gym'], ['pr', 'A new personal best', 10, 5, 'gym'],
  ['m', 'Log spending', 2, 5, 'money'], ['pl', 'Plan your day', 10, 1], ['cl', 'Close the day', 10, 1], ['sl', 'Log your night’s sleep', 10, 1, 'sleep'], ['br', 'Breathing or a sleep sound', 10, 2, 'sleep'], ['wr', 'Weekly review', 50]];
const xpOf = o => XPR.reduce((s, [k, , p, capN]) => s + Math.min(o[k] || 0, capN || Infinity) * p, 0);
let XPC = null, XPT = 0;
function homeFresh() { XPC = null; INC = null; } // called before each redraw, so numbers never lag behind a tick
function xpDays() { // energy earned on each day, worked out from what's already saved, so it can never go down
  if (XPC) return XPC; // worked out again on every redraw (see homeFresh)
  const X = {}, at = d => X[d] || (X[d] = { t: 0, h: 0, f: 0, w: 0, pr: 0, m: 0, pl: 0, cl: 0, sl: 0, br: 0, wr: 0, xp: 0 });
  for (const t of S.tasks.values()) {
    if (t.repeat) { for (const d of Object.keys(t.doneDates || {})) at(d).t++; }
    else if (t.done) { const d = t.doneAt ? V.ymd(new Date(t.doneAt)) : t.date; if (d) at(d).t++; }
  }
  for (const x of S.habits.values()) for (const d of Object.keys(x.doneDates || {})) at(d).h++;
  const F = (S.flog && S.flog.days) || {};
  for (const d in F) at(d).f += Object.values(F[d] || {}).reduce((a, b) => a + (+b || 0), 0);
  for (const w of workouts()) { const o = at(V.ymd(new Date(w.s))); o.w++; o.pr += w.pr || 0; }
  for (const t of allTx()) if (!t.s && !/^p\d{8}$/.test(t.id)) at(t.d).m++;
  const M = S.me.days || {};
  for (const d in M) { const x = M[d] || {}; if (!x.plan && !x.close && !x.br) continue; const o = at(d); if (x.plan) o.pl = 1; if (x.close) o.cl = 1; o.br += x.br || 0; }
  for (const k in S.me.weeks || {}) { const w = S.me.weeks[k]; if (w && w.done) at(V.ymd(new Date(w.done))).wr++; }
  for (const [d, n] of kept(S.sleep && S.sleep.nights)) if (n.chk) at(d).sl = 1;
  for (const d in X) X[d].xp = xpOf(X[d]);
  XPC = X; XPT = Date.now(); return X;
}
const STAGES = [[0, 'Baby'], [250, 'Little'], [1000, 'Kid'], [3000, 'Teen'], [7000, 'Grown-up'], [15000, 'Legend']];
function petInfo() {
  const X = xpDays(), td = todayStr(); let tot = 0;
  for (const d in X) tot += X[d].xp;
  let s = 0; while (s < STAGES.length - 1 && tot >= STAGES[s + 1][0]) s++;
  const next = STAGES[s + 1];
  return { tot, s, stage: STAGES[s][1], next: next ? next[1] : null, need: next ? next[0] - tot : 0,
    frac: next ? (tot - STAGES[s][0]) / (next[0] - STAGES[s][0]) : 1, today: (X[td] || {}).xp || 0, lvl: 1 + Math.floor(Math.sqrt(tot / 20)) };
}
const petBeast = () => beastOf('vasek-' + (S.uid || 'me'));
const petName = () => ((S.settings.comp || {}).name || '').trim() || petBeast().name;
const CROWN = '<svg class="crown" viewBox="0 0 40 24" aria-hidden="true"><path d="M4 21L2 6l10 7 8-11 8 11 10-7-2 15z" fill="#FFD25A"/><circle cx="20" cy="3.5" r="2.5" fill="#FF8FB0"/></svg>';
const petSVG = (P, big) => `<span class="pet s${P.s}${P.today >= 100 ? ' full' : ''}${big ? ' big' : ''}" aria-hidden="true"><span class="pw">${beastSVG(petBeast())}</span>` +
  (P.s >= 5 ? CROWN : '') + (P.today >= 100 ? '<i class="spk"></i><i class="spk"></i><i class="spk"></i>' : '') + '</span>';
const energyText = e => e >= 100 ? 'Full of energy. Anything else today is a bonus.' : e >= 50 ? 'Getting stronger.' : e > 0 ? 'Warming up.' : 'Ready when you are. Tick anything off to give it energy.';
function petCard() {
  const P = petInfo();
  return `<button class="hc hpet" data-act="life-go" data-v="pet">${petSVG(P)}<span class="pt"><b>${esc(petName())}</b><small>Level ${P.lvl} · ${P.stage}</small>` +
    `<span class="pbar" aria-hidden="true"><i style="width:${Math.min(100, P.today)}%"></i></span><small>${P.today >= 100 ? 'Full of energy today' : 'Energy today: ' + P.today + ' of 100'}</small></span></button>`;
}
function petHTML() {
  const P = petInfo(), X = xpDays(), td = todayStr(), o = X[td] || {}, rules = XPR.filter(r => !r[4] || areaOn(r[4]));
  let h = `<div class="card pethero">${petSVG(P, true)}<div class="ph-t"><h2>${esc(petName())}</h2><p class="muted">Level ${P.lvl} · ${P.stage}</p>` +
    `<span class="pbar" aria-hidden="true"><i style="width:${Math.min(100, P.today)}%"></i></span><p>Energy today: <b class="num">${P.today}</b> of 100. ${energyText(P.today)}</p></div></div>`;
  h += `<div class="card"><h2 class="ch">Growing up<span class="cn">${P.tot.toLocaleString('en-GB')} energy so far</span></h2><div class="pstages">${STAGES.map(([, l], i) => `<span class="${i < P.s ? 'dn' : i === P.s ? 'on' : ''}">${l}</span>`).join('')}</div>` +
    (P.next ? `<span class="pbar" aria-hidden="true"><i style="width:${Math.round(P.frac * 100)}%"></i></span><p class="muted">${P.need.toLocaleString('en-GB')} more energy until ${P.next}.</p>` : '<p class="muted">Fully grown. It keeps collecting energy with you.</p>') + '</div>';
  const got = rules.filter(([k]) => o[k]);
  h += '<div class="pcols"><div class="card"><h2 class="ch">Today</h2>' + (got.length ? got.map(([k, l, p, capN]) => `<p class="brow"><span>${k === 'f' ? 'Focus, ' + hm(o.f) : l + (o[k] > 1 ? ' × ' + o[k] : '')}</span><b class="num">+${Math.min(o[k], capN || Infinity) * p}</b></p>`).join('') : '<p class="muted">Nothing yet today. Tick off a task or a habit to start.</p>') + '</div>';
  const last = Array.from({ length: 7 }, (_, i) => V.addDays(td, i - 6)), mx = Math.max(100, ...last.map(d => (X[d] || {}).xp || 0));
  h += `<div class="card"><h2 class="ch">Last 7 days</h2><div class="iv-d" style="--tc:var(--acc)">${last.map(d => { const v = (X[d] || {}).xp || 0; return `<div class="ivd${d === td ? ' hi' : ''}"><em class="num">${v}</em><i style="height:${Math.max(3, Math.round(v / mx * 56))}px"></i><span>${V.DAY_SHORT[V.weekday(d)].slice(0, 1)}</span></div>`; }).join('')}</div></div></div>`;
  h += '<div class="card"><h2 class="ch">How it grows</h2>' + rules.map(([, l, p, capN, , ]) => `<p class="brow"><span>${l}${capN && capN > 1 ? ` <span class="muted">(up to ${capN}${l.startsWith('Each minute') ? ' minutes' : ''} a day)</span>` : ''}</span><b class="num">+${p}</b></p>`).join('') +
    '<p class="muted" style="margin-top:10px">Energy only ever goes up. Days off are fine: it just rests and waits for you.</p></div>';
  h += `<div class="card"><label class="lbt" for="pet-name" style="margin-top:0">Name</label><input class="tin tsm" id="pet-name" maxlength="40" placeholder="${esc(petBeast().name)}" value="${esc((S.settings.comp || {}).name || '')}"></div>`;
  return h;
}

/* ---------- morning and evening ---------- */
function leftovers() {
  const td = todayStr(), mon = V.mondayOf(td);
  return [...S.tasks.values()].filter(t => !t.repeat && !t.done && ((t.date && t.date < td) || (!t.date && t.week && t.week < mon)))
    .sort((a, b) => (a.date || a.week || '').localeCompare(b.date || b.week || ''));
}
function modeNow() {
  const D = meDay(), n = nowMin();
  if (afterReview()) return D.close ? null : 'eve';
  if (D.plan || n < 240) return null;
  const ln = areaOn('sleep') ? lastNight() : null;
  return n < 720 || leftovers().length || (ln && ln.d === todayStr() && !ln.chk) ? 'morn' : null;
}
function moveAll(list, d, msg) {
  const old = list.map(t => clone(t));
  for (const t0 of list) putTask(Object.assign(clone(t0), { date: d, week: null }));
  toast(msg, () => old.forEach(t => putTask(t)));
}
const hrow = (ic, b, small, extra = '') => `<div class="hm-r">${ic}<div><b>${b}</b>${small ? `<small>${small}</small>` : ''}${extra}</div></div>`;
const names = L => esc(L.slice(0, 3).map(t => t.title).join(', ')) + (L.length > 3 ? '…' : '');
function mornHTML() {
  const td = todayStr(), L = leftovers(), open = itemsOn(td).filter(o => !o.done), n = nowMin(), e = eta();
  const first = open.find(o => o.start && V.toMin(o.start) + (o.dur || 30) > n);
  let h = `<div class="hc hmode" style="${tone(COLORS.butter)}"><div class="hm-h"><span class="cap">${hico('sun')}</span><div><h2>${n < 720 ? 'Plan your day' : 'Catch up'}</h2><p>${V.DAY_LONG[V.weekday(td)]} ${V.ddmm(td)}</p></div></div><div class="hm-l">`;
  h += homeSleepRow('morn');
  if (L.length) h += hrow(hico('rep'), plural(L.length, 'task') + ' left over from before', names(L),
    '<div class="row2"><button class="btn" data-act="hm-movetoday">Move all to today</button><button class="btn" data-act="hm-sort">Choose for each</button></div>');
  h += hrow(I.list, open.length ? plural(open.length, 'task') + ' to do today' : 'Nothing planned for today',
    (first ? 'Next: ' + first.start + ' ' + esc(first.t.title) : open.length ? 'None at a set time' : 'Tap + to add something') + (e ? ' · finish around ' + (e.fin >= 1440 ? 'midnight' : V.fromMin(e.fin)) : ''));
  if (areaOn('money')) { const s = safe(); if (s && s.pay) h += hrow(lico('pound'), gbp(Math.max(0, s.left), true) + ' to spend today', 'Until ' + shortDay(s.pay) + ', after bills'); }
  if (areaOn('sleep')) { const t = sleepTimes(); h += hrow(I.moon, 'Lights out ' + V.fromMin(t.lo) + ' tonight', 'For ' + hm(t.need) + ' of sleep before ' + V.fromMin(t.w)); }
  return h + `</div><div class="row2 hm-f"><button class="btn" data-act="hm-openday">Open today</button><button class="btn pri" data-act="hm-plan">${CHECK}Plan done</button></div></div>`;
}
function eveHTML() {
  const td = todayStr(), tm = V.addDays(td, 1), items = itemsOn(td), done = items.filter(o => o.done).length, H = habitList(), hd = H.filter(x => (x.doneDates || {})[td]).length;
  const st = [[done + '/' + items.length, 'tasks done']];
  if (H.length) st.push([hd + '/' + H.length, 'habits']);
  const fm = focusStats().mins; if (fm) st.push([hm(fm), 'focus']);
  if (areaOn('gym')) { const w = workouts().filter(w => V.ymd(new Date(w.s)) === td).length; if (w) st.push([w === 1 ? 'Done' : w + ' done', 'workout']); }
  if (areaOn('money')) st.push([gbp(allTx().filter(t => t.d === td && t.k === 'out').reduce((a, t) => a + t.p, 0), true), 'spent']);
  const L = reviewCandidates(), tom = itemsOn(tm).filter(o => !o.done), tf = tom.find(o => o.start);
  let h = `<div class="hc hmode eve" style="${tone(COLORS.lav)}"><div class="hm-h"><span class="cap">${I.moon}</span><div><h2>Close the day</h2><p>${done ? plural(done, 'task') + ' done today' : 'Here’s how today went'}</p></div></div>`;
  h += `<div class="hstats">${st.map(([v, l]) => `<div class="hst"><b class="num">${esc(v)}</b><small>${l}</small></div>`).join('')}</div><div class="hm-l">`;
  h += L.length ? hrow(hico('rep'), plural(L.length, 'task') + ' not finished', names(L), '<div class="row2"><button class="btn" data-act="hm-movetom">Move all to tomorrow</button><button class="btn" data-act="hm-sort">Choose for each</button></div>')
    : hrow(CHECK, 'Nothing left over', 'Everything for today is done or has a new date');
  h += hrow(I.cal, 'Tomorrow: ' + (tom.length ? plural(tom.length, 'task') : 'nothing planned yet'), tf ? 'First: ' + tf.start + ' ' + esc(tf.t.title) : tom.length ? 'None at a set time' : 'A free day so far', '<div class="row2"><button class="btn" data-act="hm-tomorrow">See tomorrow</button></div>');
  h += homeSleepRow('eve');
  return h + `</div><div class="row2 hm-f"><button class="btn pri" data-act="hm-close">${CHECK}Done for the day</button></div></div>`;
}

/* ---------- at a glance ---------- */
const GLANCE = {
  next: { n: 'Next up', get() { const n = nowMin(), o = itemsOn(todayStr()).find(o => !o.done && o.start && V.toMin(o.start) + (o.dur || 30) > n); return o ? { v: o.start, l: o.t.title, go: 'day', c: look(o.t).c } : { v: 'Free', l: 'nothing else at a set time', go: 'day' }; } },
  tasks: { n: 'Tasks left today', get() { const L = itemsOn(todayStr()), k = L.filter(o => !o.done).length; return { v: k, l: !L.length ? 'tasks today' : k ? 'tasks left today' : 'all done today', go: 'day' }; } },
  habits: { n: 'Habits', get() { const H = habitList(), td = todayStr(); return H.length ? { v: H.filter(x => (x.doneDates || {})[td]).length + '/' + H.length, l: 'habits ticked', go: 'habits', c: COLORS.sage } : null; } },
  focus: { n: 'Focus today', get() { return { v: hm(focusStats().mins), l: 'focus today', go: 'focus', c: COLORS.rose }; } },
  left: { n: 'Money left today', area: 'money', get() { const s = safe(); return s && s.pay ? { v: gbp(Math.abs(s.left), true), l: s.left >= 0 ? 'left to spend today' : 'over today', go: 'money', c: COLORS.mint } : { v: gbp(weekSpent(), true), l: 'spent this week', go: 'money', c: COLORS.mint }; } },
  spent: { n: 'Spent today', area: 'money', get() { const td = todayStr(); return { v: gbp(allTx().filter(t => t.d === td && t.k === 'out').reduce((a, t) => a + t.p, 0), true), l: 'spent today', go: 'money', c: COLORS.mint }; } },
  gym: { n: 'Workouts this week', area: 'gym', get() { const g = gymWeek(); return { v: g.n, l: g.n === 1 ? 'workout this week' : 'workouts this week', go: 'gym', c: COLORS.sky }; } },
  shop: { n: 'Shopping list', area: 'shop', get() { return { v: shopItems().filter(i => !i.done).length, l: 'to buy', go: 'shop', c: COLORS.peach }; } },
  bed: { n: 'Lights out', area: 'sleep', get() { return { v: V.fromMin(sleepTimes().lo), l: 'lights out', go: 'sleep', c: COLORS.lav }; } },
  streak: { n: 'Best habit streak', get() { const td = todayStr(); let b = 0; for (const x of habitList()) b = Math.max(b, streaks(x, td).cur); return b ? { v: days(b), l: 'best habit streak', go: 'habits', c: COLORS.sage } : null; } },
  week: { n: 'Done this week', get() { const X = xpDays(), mon = V.mondayOf(todayStr()); let n = 0; for (let i = 0; i < 7; i++) n += (X[V.addDays(mon, i)] || {}).t || 0; return { v: n, l: 'tasks done this week', go: 'week' }; } },
  energy: { n: 'Companion energy', get() { const p = petInfo(); return { v: Math.min(100, p.today) + '%', l: 'energy today', go: 'pet', c: COLORS.butter }; } },
  bill: { n: 'Next payment', area: 'money', get() { const s = subList()[0]; if (!s) return null; const n = dayDiff(todayStr(), s.next); return { v: n <= 0 ? 'Today' : n === 1 ? 'Tmrw' : n + ' days', l: s.n + ' · ' + gbp(s.p), go: 'money', c: COLORS.peri }; } },
};
function glanceHTML() {
  const L = homeCfg().chips.map(k => GLANCE[k]).filter(g => g && (!g.area || areaOn(g.area))).map(g => { try { return g.get(); } catch (_) { return null; } }).filter(Boolean);
  if (!L.length) return '';
  return '<div class="hc hgl" role="group" aria-label="At a glance">' + L.map(x => `<button class="gl" data-act="gl" data-v="${x.go}" style="${x.c ? tone(x.c) : '--tc:var(--acc)'}"><b class="num">${esc(String(x.v))}</b><small>${esc(x.l)}</small></button>`).join('') + '</div>';
}
function glGo(v) {
  const td = todayStr();
  if (v === 'day') go('day', td); else if (v === 'week') go('week', td); else if (v === 'focus') go('focus');
  else if (v === 'habits') { if (habitList().length) openSheet('habits-today'); }
  else lifeGo(v);
}

/* ---------- the cards ---------- */
function todayCard() {
  const items = itemsOn(todayStr()), open = items.filter(o => !o.done), done = items.length - open.length;
  let h = `<div class="hc htoday"><div class="hc-h"><h2>Today</h2><span class="cn">${items.length ? done + ' of ' + items.length + ' done' : ''}</span><button class="lnk" data-act="hm-openday">Open</button></div>`;
  if (!items.length) h += '<p class="hc-e">Nothing planned. Tap + to add a task.</p>';
  else if (!open.length) h += '<p class="hc-e">All done for today.</p>';
  else { h += open.slice(0, 5).map(o => rowHTML(o)).join(''); if (open.length > 5) h += `<button class="lnk hmore" data-act="hm-openday">${open.length - 5} more</button>`; }
  return h + '</div>';
}
function focusTile() {
  const st = focusStats(), g = FSET().focusGoal || 120, run = !!S.focus;
  return `<button class="hc half ht" data-act="tab" data-v="focus" style="${tone(COLORS.rose)}"><span class="ht-h"><span class="cap">${hico('timer')}</span><b>Focus</b>${run ? '<i class="ht-live"></i>' : ''}</span>` +
    `<span class="ht-n num">${hm(st.mins)}</span><span class="ht-l">${run ? 'focusing now' : 'focus today'}</span><span class="ht-s">${Math.min(100, Math.round(st.mins / g * 100))}% of your ${hm(g)} goal · ${hm(st.week)} this week</span></button>`;
}
const revWeek = () => { const td = todayStr(); return V.weekday(td) === 1 ? V.addDays(V.mondayOf(td), -7) : V.mondayOf(td); };
function reviewDueW() { const td = todayStr(), wd = V.weekday(td); return !(S.me.weeks[revWeek()] || {}).done && ((wd === 7 && nowMin() >= 960) || wd === 1); }
function goalWeek() { const td = todayStr(), nx = V.addDays(V.mondayOf(td), 7); return V.weekday(td) === 7 && ((S.me.weeks[nx] || {}).goals || []).length ? nx : V.mondayOf(td); }
function weekCard() {
  const td = todayStr(), mon = V.mondayOf(td), X = xpDays(), D = Array.from({ length: 7 }, (_, i) => { const d = V.addDays(mon, i), o = X[d] || {}; return { d, n: (o.t || 0) + (o.h || 0), t: o.t || 0 }; });
  const mx = Math.max(1, ...D.map(x => x.n)), tot = D.reduce((a, x) => a + x.t, 0), G = goalWeek(), goals = (S.me.weeks[G] || {}).goals || [];
  let h = `<div class="hc hweek"><div class="hc-h"><h2>Week ${isoWeek(mon)}</h2><span class="cn">${plural(tot, 'task')} done</span><button class="lnk" data-act="hm-week">Open</button></div>`;
  h += '<div class="hwb" aria-label="Tasks and habits ticked each day">' + D.map(x => `<div class="hwd${x.d === td ? ' td' : ''}${x.d > td ? ' fut' : ''}" title="${V.fmtDay(x.d)}: ${x.n} ticked"><i style="height:${x.n ? Math.max(6, Math.round(x.n / mx * 52)) : 3}px"></i><span>${V.DAY_SHORT[V.weekday(x.d)].slice(0, 1)}</span></div>`).join('') + '</div>';
  if (goals.length) h += `<div class="hgo"><h3>${G === mon ? 'Goals this week' : 'Goals for next week'}</h3>` + goals.map((g, i) => `<button class="hg${g.done ? ' on' : ''}" data-act="hg-tick" data-i="${i}" data-w="${G}" aria-pressed="${!!g.done}"><span class="hgb">${g.done ? CHECK : ''}</span><span class="hgt">${esc(g.t)}</span></button>`).join('') + '</div>';
  if (reviewDueW()) h += `<div class="hrev"><div><b>Weekly review</b><small>Look back at week ${isoWeek(revWeek())}, sort what’s left and set goals. About 5 minutes.</small></div><button class="btn pri" data-act="wr-open">Start</button></div>`;
  else if (!goals.length) h += '<button class="lnk hlnk" data-act="wr-open">Do a weekly review and set goals</button>';
  return h + '</div>';
}
function insightCard() {
  const L = insights(), C = L.filter(x => x.cross), pool = C.length ? C : L;
  if (!pool.length) return '<div class="hc hins"><div class="hc-h"><h2>Insights</h2></div><p class="hc-e">After a couple of weeks, patterns between your tasks, habits, focus, gym, sleep and spending show up here.</p></div>';
  const x = pool[Math.floor(V.toDate(todayStr()) / 864e5) % pool.length];
  return `<div class="hc hins"><div class="hc-h"><h2>${esc(x.title)}</h2><button class="lnk" data-act="life-go" data-v="insights">All insights</button></div><p class="hi-t">${x.text}</p>${x.viz}</div>`;
}
function homeCard(k) {
  switch (k) {
    case 'mode': { const m = modeNow(); return m === 'morn' ? mornHTML() : m === 'eve' ? eveHTML() : ''; }
    case 'glance': return glanceHTML();
    case 'pet': return petCard();
    case 'today': return todayCard();
    case 'habits': return `<div class="hc hhab">${habitsBlock(todayStr())}</div>`;
    case 'focus': return focusTile();
    case 'gym': case 'money': case 'shop': case 'sleep': return areaTile(k, 'hc half');
    case 'week': return weekCard();
    case 'insight': return insightCard();
  }
  return '';
}
const EST = { pet: 1.3, today: 2.6, habits: 1.4, focus: 2, gym: 2, money: 2, shop: 2, sleep: 2, week: 2.4, insight: 2.2 };
function homeHTML() {
  const C = homeCfg(), parts = C.order.filter(k => cardOn(k, C)).map(k => [k, homeCard(k)]).filter(x => x[1]);
  let h = '<section class="home" data-keep><div class="hx">';
  if (!isWide()) {
    const half = k => ['focus', 'gym', 'money', 'shop', 'sleep'].includes(k);
    let run = 0;
    const out = parts.map(([k, html], i) => { run = half(k) ? run + 1 : 0; const lone = half(k) && run % 2 === 1 && !(parts[i + 1] && half(parts[i + 1][0])); return lone ? html.replace('class="hc half', 'class="hc half solo') : html; });
    h += '<div class="hgrid">' + out.join('') + '</div>';
  }
  else {
    const top = parts.filter(([k]) => k === 'mode' || k === 'glance'), rest = parts.filter(([k]) => k !== 'mode' && k !== 'glance');
    const n = window.innerWidth >= 1400 ? 3 : 2, cols = Array.from({ length: n }, () => ({ h: 0, a: [] }));
    for (const [k, html] of rest) { const c = cols.reduce((a, b) => b.h < a.h - 0.3 ? b : a); c.a.push(html); c.h += EST[k] || 2; }
    h += top.map(x => x[1]).join('') + `<div class="hcols c${n}">` + cols.map(c => `<div class="hcol">${c.a.join('')}</div>`).join('') + '</div>';
  }
  return h + `<div class="hfoot"><button class="btn" data-act="h-edit">${hico('edit')}Edit Home</button></div></div></section>`;
}
function homeTick() {
  if (S.view !== 'home' || S.sheet || S.dragging || S.adding) return;
  const ae = document.activeElement; if (ae && ae.closest && ae.closest('main input')) return;
  if (Math.floor(Date.now() / 300000) !== Math.floor((S.drawnAt || 0) / 300000)) render(); // every 5 minutes: greeting, morning/evening, next up
}

/* ---------- Edit Home ---------- */
function heditHTML() {
  const C = homeCfg();
  let h = `<div class="sh-h"><h2 id="shTitle">Edit Home</h2>${xBtn}</div>`;
  h += '<div class="fld"><span class="lb">Areas</span><p class="note-s">Turn off what you don’t use. It disappears from Home, Life and the + button. Nothing is deleted, and you can turn it back on here.</p>' +
    '<div class="hel">' + AREAS.map(([k, n]) => `<label class="tog"><input type="checkbox" data-area="${k}"${areaOn(k) ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>${n}</b></span></label>`).join('') + '</div></div>';
  h += '<div class="fld"><span class="lb">Cards on Home</span><p class="note-s">Switch cards on or off, and use the arrows to change the order.</p><div class="hel">' + C.order.map((k, i) => {
    const c = HCARDS.find(x => x[0] === k), a = cardArea(k), off = a && !areaOn(a);
    return `<div class="her${off ? ' off' : ''}"><label class="tog"><input type="checkbox" data-hcard="${k}"${!C.hide[k] && !off ? ' checked' : ''}${off ? ' disabled' : ''}><span class="tg"></span><span class="tl"><b>${c[1]}</b>${off ? `<small>${AREAS.find(x => x[0] === a)[1]} is turned off above</small>` : ''}</span></label>` +
      `<button class="ib" data-act="he-mv" data-v="${k}" data-d="-1" aria-label="Move ${c[1]} up"${i ? '' : ' disabled'}>${hico('up')}</button><button class="ib" data-act="he-mv" data-v="${k}" data-d="1" aria-label="Move ${c[1]} down"${i < C.order.length - 1 ? '' : ' disabled'}>${hico('down')}</button></div>`;
  }).join('') + '</div></div>';
  h += `<div class="fld"><span class="lb">At a glance</span><p class="note-s">Choose up to 6 numbers for the row near the top. ${C.chips.length} chosen.</p><div class="chips hechips">` + Object.entries(GLANCE).filter(([, g]) => !g.area || areaOn(g.area))
    .map(([k, g]) => `<button class="chip" data-act="he-chip" data-v="${k}" aria-pressed="${C.chips.includes(k)}">${C.chips.includes(k) ? CHECK : ''}${g.n}</button>`).join('') + '</div></div>';
  h += `<div class="fld"><label class="lb" for="pet-name">Companion’s name</label><input class="tin tsm" id="pet-name" maxlength="40" placeholder="${esc(petBeast().name)}" value="${esc((S.settings.comp || {}).name || '')}"></div>`;
  return h + '<div class="sh-f"><button class="btn" data-act="he-reset">Reset layout</button><span class="sp"></span><button class="btn pri" data-act="close">Done</button></div>';
}

/* ---------- weekly review ---------- */
function habitStarts() {
  const out = {};
  for (const x of S.habits.values()) {
    const ks = Object.keys(x.doneDates || {}).sort(), ms = x.createdAt || (x.order > 1e12 ? x.order : 0), c = ms ? V.ymd(new Date(ms)) : null;
    const s = [c, ks[0]].filter(Boolean).sort()[0]; if (s) out[x.id] = s;
  }
  return out;
}
function weekStats(mon) {
  const td = todayStr(), end = V.addDays(mon, 6) < td ? V.addDays(mon, 6) : V.addDays(td, -1) < mon ? mon : td, X = xpDays(), H = habitList(), st = habitStarts();
  const r = { t: 0, f: 0, w: 0, pr: 0, m: 0, best: null, bestN: 0 }; let hd = 0, hn = 0;
  for (let d = mon; d <= end; d = V.addDays(d, 1)) {
    const o = X[d] || {}; r.t += o.t || 0; r.f += o.f || 0; r.w += o.w || 0; r.pr += o.pr || 0; hd += o.h || 0;
    for (const x of H) if (st[x.id] && st[x.id] <= d) hn++;
    const n = (o.t || 0) + (o.h || 0); if (n > r.bestN) { r.bestN = n; r.best = d; }
  }
  for (const x of allTx()) if (x.k === 'out' && x.d >= mon && x.d <= end) r.m += x.p;
  r.hp = hn ? Math.round(hd / hn * 100) : null;
  return r;
}
function openWR() {
  const R = revWeek(), P = V.addDays(R, 7);
  S.wr = { step: 0, R, P, goals: ((S.me.weeks[P] || {}).goals || []).map(g => g.t).concat(['', '', '']).slice(0, 3) };
  S.rvPick = null; openSheet('wrev');
}
function wrLeft() {
  const td = todayStr(), W = S.wr;
  return [...S.tasks.values()].filter(t => !t.repeat && !t.done && ((t.date && t.date < td) || (!t.date && t.week && t.week <= W.R)))
    .sort((a, b) => (a.date || a.week || '').localeCompare(b.date || b.week || ''));
}
const cmpN = (a, b, w) => a === b ? 'Same as the week before' : Math.abs(a - b) + ' ' + (a > b ? 'more' : w || 'fewer') + ' than the week before';
function wrHTML() {
  const W = S.wr; if (!W) return '';
  const td = todayStr(), pl = W.P === V.mondayOf(td) ? 'This week' : 'Next week', steps = ['Your week', 'Leftovers', pl];
  let h = `<div class="sh-h">${W.step ? `<button class="ib" data-act="wr-back" aria-label="Back">${I.left}</button>` : ''}<h2 id="shTitle">Weekly review</h2>${xBtn}</div>` +
    `<div class="wr-st" aria-label="Step ${W.step + 1} of 3">${steps.map((s, i) => `<span class="${i === W.step ? 'on' : i < W.step ? 'dn' : ''}">${s}</span>`).join('')}</div>`;
  if (W.step === 0) {
    const a = weekStats(W.R), b = weekStats(V.addDays(W.R, -7)), cur = W.R === V.mondayOf(td);
    h += `<p class="sub">Week ${isoWeek(W.R)}: ${V.ddmm(W.R)} to ${V.ddmm(V.addDays(W.R, 6))}${cur ? ', so far' : ''}.</p><div class="wrs">`;
    h += `<div><b class="num">${a.t}</b><span>tasks done</span><small>${cmpN(a.t, b.t)}</small></div>`;
    h += `<div><b class="num">${hm(a.f)}</b><span>of focus</span><small>${a.f === b.f ? 'Same as the week before' : hm(Math.abs(a.f - b.f)) + (a.f > b.f ? ' more' : ' less') + ' than the week before'}</small></div>`;
    if (a.hp != null) h += `<div><b class="num">${a.hp}%</b><span>of habits ticked</span><small>${b.hp == null || a.hp === b.hp ? 'Same as the week before' : Math.abs(a.hp - b.hp) + ' points ' + (a.hp > b.hp ? 'higher' : 'lower') + ' than the week before'}</small></div>`;
    if (areaOn('gym')) h += `<div><b class="num">${a.w}</b><span>${a.w === 1 ? 'workout' : 'workouts'}</span><small>${cmpN(a.w, b.w)}</small></div>`;
    if (areaOn('money')) h += `<div><b class="num">${gbp(a.m, true)}</b><span>spent</span><small>${a.m === b.m ? 'Same as the week before' : gbp(Math.abs(a.m - b.m), true) + (a.m > b.m ? ' more' : ' less') + ' than the week before'}</small></div>`;
    h += '</div>';
    const hl = [];
    if (a.best) hl.push(`Best day: ${V.DAY_LONG[V.weekday(a.best)]}, with ${plural(a.bestN, 'thing')} ticked off.`);
    if (a.pr && areaOn('gym')) hl.push(`${plural(a.pr, 'new personal best')} in the gym.`);
    let bs = null; for (const x of habitList()) { const s = streaks(x, td).cur; if (s >= 3 && (!bs || s > bs.s)) bs = { x, s }; }
    if (bs) hl.push(`Longest habit streak: ${esc(bs.x.name)}, ${days(bs.s)}.`);
    h += `<div class="fld"><span class="lb">Highlights</span>${hl.length ? '<ul class="wr-hl">' + hl.map(x => `<li>${x}</li>`).join('') + '</ul>' : '<p class="muted">A quiet week. That’s fine: next week is a fresh start.</p>'}</div>`;
  } else if (W.step === 1) {
    const L = wrLeft();
    if (!L.length) h += '<div class="alldone"><b>Nothing left over</b>Every task up to now is done or has a date ahead.</div>';
    else {
      h += `<p class="sub">Unfinished tasks from this week and before. Choose where each one goes.</p><button class="btn wide" data-act="wr-allnext">Move all ${L.length} to ${pl.toLowerCase()}</button>`;
      h += L.map(t => { const Lk = look(t), from = t.date ? V.fmtDay(t.date) : whenLabel(null, t.week);
        return `<div class="rv" data-id="${esc(t.id)}"><div class="row" style="${tone(Lk.c)}"><span class="cap" aria-hidden="true">${ico(Lk.icon)}</span><div class="rt"><span class="ti">${esc(t.title)}</span><span class="meta"><span class="num">${esc(from)}</span></span></div>` +
          `<button class="tick" data-act="wr-done" aria-label="Mark done"><i>${I.check}</i></button></div><div class="seg">` +
          [['next', pl], ['pick', 'Pick a day'], ['none', 'No date'], ['del', 'Delete']].map(([v, l]) => `<button data-act="wr-mv" data-v="${v}"${v === 'del' ? ' class="d"' : ''} aria-pressed="${v === 'pick' && S.rvPick === t.id}">${l}</button>`).join('') +
          `</div>${S.rvPick === t.id ? calHTML(S.rvYm || W.P.slice(0, 7), null, 'wr-pick') : ''}</div>`; }).join('');
    }
  } else {
    const P = W.P, end = V.addDays(P, 7);
    h += `<p class="sub">Week ${isoWeek(P)}: ${V.ddmm(P)} to ${V.ddmm(V.addDays(P, 6))}.</p><div class="wr-days">`;
    for (let i = 0; i < 7; i++) {
      const d = V.addDays(P, i), L = itemsOn(d).filter(o => !o.done), f = L.find(o => o.start) || L[0];
      h += `<div class="wr-d"><b>${V.DAY_SHORT[V.weekday(d)]} ${V.ddmm(d)}</b><span>${L.length ? plural(L.length, 'task') + (f ? ' · ' + (f.start ? f.start + ' ' : '') + esc(f.t.title) : '') : '<span class="muted">Nothing yet</span>'}</span></div>`;
    }
    h += '</div>';
    const tray = trayFor(P).filter(o => !o.done).length; if (tray) h += `<p class="note-s">Plus ${plural(tray, 'task')} for the week with no day yet.</p>`;
    const dl = [...S.tasks.values()].filter(t => !t.done && t.deadline && t.deadline >= P && t.deadline < end);
    if (dl.length) h += `<div class="fld"><span class="lb">Deadlines</span>${dl.map(t => `<p class="brow"><span>${esc(t.title)}</span><b class="num">${V.DAY_SHORT[V.weekday(t.deadline)]} ${V.ddmm(t.deadline)}</b></p>`).join('')}</div>`;
    if (areaOn('money')) { const B = subsDue(P, end); if (B.length) h += `<div class="fld"><span class="lb">Payments</span>${B.map(x => `<p class="brow"><span>${esc(x.s.n)} · ${V.DAY_SHORT[V.weekday(x.d)]} ${V.ddmm(x.d)}</span><b class="num">${gbp(x.s.p)}</b></p>`).join('')}</div>`; }
    h += `<div class="fld"><span class="lb">Goals for ${pl.toLowerCase()}</span><p class="note-s">Up to three. They stay on Home all week so you can tick them off.</p>` +
      [0, 1, 2].map(i => `<input class="tin tsm wr-g" id="wr-g${i}" data-i="${i}" maxlength="80" aria-label="Goal ${i + 1}" placeholder="${['e.g. Finish the essay draft', 'e.g. Gym three times', 'e.g. Call grandma'][i]}" value="${esc(W.goals[i] || '')}">`).join('') + '</div>';
  }
  return h + `<div class="sh-f">${W.step ? '<button class="btn" data-act="wr-back">Back</button>' : ''}<span class="sp"></span>${W.step < 2 ? '<button class="btn pri" data-act="wr-next">Next</button>' : '<button class="btn pri" data-act="wr-finish">Finish review</button>'}</div>`;
}
function wrMove(id, v, date) {
  const t0 = S.tasks.get(id), W = S.wr; if (!t0 || !W) return;
  const t = clone(t0);
  if (v === 'del') { removeTask(id); toast('Deleted', () => putTask(clone(t0))); }
  else {
    if (v === 'next') Object.assign(t, { date: null, start: null, week: W.P });
    if (v === 'date') Object.assign(t, { date, week: null });
    if (v === 'none') Object.assign(t, { date: null, week: null, start: null });
    putTask(t);
  }
  S.rvPick = null; renderSheet();
}
function wrFinish() {
  const W = S.wr; if (!W) return;
  const old = (S.me.weeks[W.P] || {}).goals || [];
  const goals = W.goals.map(s => String(s || '').trim()).filter(Boolean).slice(0, 3).map(t => ({ t, done: !!(old.find(g => g.t === t) || {}).done }));
  saveMe({ weeks: { [W.R]: { done: Date.now() }, [W.P]: { goals } } });
  S.wr = null; closeSheet(); toast('Weekly review done · +50 energy');
}

/* ---------- insights: patterns between areas, never causes ---------- */
function dayRows(n = 56) {
  const td = todayStr(), X = xpDays(), H = habitList(), st = habitStarts(), sp = {};
  for (const t of allTx()) if (t.k === 'out') sp[t.d] = (sp[t.d] || 0) + t.p;
  const rows = [];
  for (let i = n; i >= 1; i--) {
    const d = V.addDays(td, -i), o = X[d] || {}; let hn = 0, h = 0;
    for (const x of H) if (st[x.id] && st[x.id] <= d) { hn++; if ((x.doneDates || {})[d]) h++; }
    rows.push({ d, wd: V.weekday(d), t: o.t || 0, h, hn, f: o.f || 0, w: o.w || 0, m: sp[d] || 0, br: o.br || 0, any: !!X[d] || !!sp[d] });
  }
  const f = rows.findIndex(r => r.any); return f < 0 ? [] : rows.slice(f);
}
const WDS = ['', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'];
const one = x => (Math.round(x * 10) / 10).toString();
function vizCmp(rows, col) {
  const mx = Math.max(...rows.map(r => r[1]), 0) || 1;
  return `<div class="iv-c" style="${col ? tone(col) : '--tc:var(--acc)'}">` + rows.map(([l, v, t, c], i) => `<div class="ivc${i ? '' : ' a'}"${c ? ` style="${tone(c)}"` : ''}><span class="ivl">${esc(l)}</span><span class="ivb"><i style="width:${Math.max(2, Math.round(v / mx * 100))}%"></i></span><b class="num">${t}</b></div>`).join('') + '</div>';
}
function vizDays(vals, col, fmt) {
  const mx = Math.max(...vals) || 1, hi = vals.indexOf(Math.max(...vals));
  return `<div class="iv-d" style="${col ? tone(col) : '--tc:var(--acc)'}">` + vals.map((v, i) => `<div class="ivd${i === hi && v ? ' hi' : ''}"><em class="num">${fmt(v)}</em><i style="height:${Math.max(3, Math.round(v / mx * 56))}px"></i><span>${'MTWTFSS'[i]}</span></div>`).join('') + '</div>';
}
function vizWeeks(W, col, fmt) {
  const mx = Math.max(...W.map(w => w[1])) || 1;
  return `<div class="iv-d iv-w" style="${col ? tone(col) : '--tc:var(--acc)'}">` + W.map(([m, v], i) => `<div class="ivd${i === W.length - 1 ? ' hi' : ''}"><em class="num">${fmt(v)}</em><i style="height:${Math.max(3, Math.round(v / mx * 56))}px"></i><span>${i ? '' : 'Wk '}${isoWeek(m)}</span></div>`).join('') + '</div>';
}
let INC = null, INT = 0;
function insights() {
  if (INC) return INC;
  const R = dayRows(56), out = [], td = todayStr(), avg = (L, f) => L.length ? L.reduce((a, r) => a + f(r), 0) / L.length : 0;
  if (areaOn('gym')) {
    const A = R.filter(r => r.w), B = R.filter(r => !r.w);
    if (A.length >= 3 && B.length >= 3 && R.some(r => r.f)) {
      const a = Math.round(avg(A, r => r.f)), b = Math.round(avg(B, r => r.f)), d = a - b;
      out.push({ cross: true, title: 'Gym and focus', text: Math.abs(d) < 5 ? `You focus about the same on gym days and other days, around ${hm(Math.round((a + b) / 2))}.` : `On days you work out, you focus ${hm(Math.abs(d))} ${d > 0 ? 'more' : 'less'} on average: ${hm(a)}, against ${hm(b)} on other days.`,
        viz: vizCmp([['Gym days', a, hm(a)], ['Other days', b, hm(b)]], COLORS.sky) });
    }
  }
  { const L = R.filter(r => r.hn), A = L.filter(r => r.h >= r.hn), B = L.filter(r => r.h < r.hn);
    if (A.length >= 3 && B.length >= 3 && L.some(r => r.t)) {
      const a = avg(A, r => r.t), b = avg(B, r => r.t);
      out.push({ cross: true, title: 'Habits and tasks', text: Math.abs(a - b) < 0.3 ? `You finish about the same number of tasks whether or not every habit gets ticked, around ${one((a + b) / 2)} a day.` : `On days you tick off every habit, you finish ${one(a)} tasks on average, against ${one(b)} on other days.`,
        viz: vizCmp([['All habits done', a, one(a)], ['Other days', b, one(b)]], COLORS.sage) });
    } }
  if (areaOn('sleep')) {
    const A = [], B = []; for (let i = 0; i < R.length - 1; i++) (R[i].br ? A : B).push(R[i + 1]);
    if (A.length >= 3 && B.length >= 3 && R.some(r => r.t)) {
      const a = avg(A, r => r.t), b = avg(B, r => r.t);
      out.push({ cross: true, title: 'Winding down', text: Math.abs(a - b) < 0.3 ? `The day after you use a sleep sound or breathing, you finish about as many tasks as usual (around ${one((a + b) / 2)}).` : `The day after you use a sleep sound or breathing, you finish ${one(a)} tasks on average, against ${one(b)} after other days.`,
        viz: vizCmp([['After winding down', a, one(a)], ['Other days', b, one(b)]], COLORS.lav) });
    }
  }
  if (R.length >= 14 && R.reduce((a, r) => a + r.t, 0) >= 10) {
    const by = [1, 2, 3, 4, 5, 6, 7].map(w => avg(R.filter(r => r.wd === w), r => r.t)), hi = by.indexOf(Math.max(...by)), lo = by.indexOf(Math.min(...by));
    out.push({ title: 'Your busiest day', text: `You get the most done on ${WDS[hi + 1]}: ${one(by[hi])} tasks on average. ${WDS[lo + 1]} are the quietest (${one(by[lo])}).`, viz: vizDays(by, null, one) });
  }
  { const st = habitStarts(), from30 = V.addDays(td, -30);
    const L = habitList().map(x => { if (!st[x.id]) return null; const from = st[x.id] > from30 ? st[x.id] : from30; let n = 0, k = 0;
      for (let d = from; d < td; d = V.addDays(d, 1)) { n++; if ((x.doneDates || {})[d]) k++; } return n >= 7 ? { x, p: k / n } : null; }).filter(Boolean).sort((a, b) => b.p - a.p);
    if (L.length) out.push({ title: 'Habit consistency', text: `Most steady over the last 30 days: ${esc(L[0].x.name)}, on ${Math.round(L[0].p * 100)}% of days.`,
      viz: vizCmp(L.slice(0, 6).map(o => [o.x.name, o.p, Math.round(o.p * 100) + '%', look({ title: o.x.name, color: o.x.color, icon: o.x.icon }).c]), COLORS.sage) }); }
  const weeks = f => { const mon = V.mondayOf(td), W = []; for (let i = 7; i >= 0; i--) { const m = V.addDays(mon, -7 * i); let s = 0; for (let j = 0; j < 7; j++) s += f(V.addDays(m, j)); W.push([m, s]); } return W; };
  const wavg = W => { const s = W.findIndex(w => w[1] > 0), done = s < 0 ? [] : W.slice(s, -1); return done.length ? done.reduce((a, w) => a + w[1], 0) / done.length : null; };
  { const F = (S.flog && S.flog.days) || {}, W = weeks(d => Object.values(F[d] || {}).reduce((a, b) => a + (+b || 0), 0));
    if (W.reduce((a, w) => a + w[1], 0) >= 60) { const av = wavg(W);
      out.push({ title: 'Focus each week', text: `This week so far: ${hm(W[7][1])}.` + (av != null ? ` Your weekly average before this: ${hm(Math.round(av))}.` : ''), viz: vizWeeks(W, COLORS.rose, v => v >= 60 ? Math.round(v / 60) + 'h' : v ? v + 'm' : '') }); } }
  if (areaOn('gym')) { const by = {}; for (const w of workouts()) { const d = V.ymd(new Date(w.s)); by[d] = (by[d] || 0) + 1; }
    const W = weeks(d => by[d] || 0); if (W.reduce((a, w) => a + w[1], 0) >= 2) { const av = wavg(W);
      out.push({ title: 'Workouts each week', text: `${plural(W[7][1], 'workout')} this week so far.` + (av != null ? ` Before this you averaged ${one(av)} a week.` : ''), viz: vizWeeks(W, COLORS.sky, v => v || '') }); } }
  if (areaOn('money')) {
    const T = allTx().filter(t => t.k === 'out'), first = T.length ? T[T.length - 1].d : null;
    const M = first ? R.filter(r => r.d >= first) : [];
    if (M.length >= 14 && new Set(T.map(t => t.d)).size >= 10) {
      const by = [1, 2, 3, 4, 5, 6, 7].map(w => avg(M.filter(r => r.wd === w), r => r.m)), hi = by.indexOf(Math.max(...by)), lo = by.indexOf(Math.min(...by));
      out.push({ title: 'Spending by day', text: `You spend the most on ${WDS[hi + 1]}: ${gbp(Math.round(by[hi]))} on average. ${WDS[lo + 1]} are the cheapest (${gbp(Math.round(by[lo]))}).`, viz: vizDays(by, COLORS.mint, p => gbp(Math.round(p), true)) });
    }
    const ym = td.slice(0, 7), pm = shiftMonth(ym, -1), day = td.slice(8), a = T.filter(t => t.d.startsWith(ym)), b = T.filter(t => t.d.startsWith(pm) && t.d.slice(8) <= day);
    if (a.length && T.some(t => t.d.startsWith(pm))) {
      const sa = a.reduce((s, t) => s + t.p, 0), sb = b.reduce((s, t) => s + t.p, 0), cats = {};
      for (const t of a) cats[t.c] = (cats[t.c] || 0) + t.p;
      const top = Object.entries(cats).sort((x, y) => y[1] - x[1])[0], mn = m => V.MONTH_LONG[+m.slice(5) - 1].slice(0, 3);
      out.push({ title: 'This month so far', text: `You’ve spent ${gbp(sa)} so far this month, ${sa === sb ? 'the same as' : gbp(Math.abs(sa - sb)) + (sa < sb ? ' less than' : ' more than')} by this point last month.` + (top ? ` Most of it went on ${mcat(top[0]).n.toLowerCase()} (${gbp(top[1])}).` : ''),
        viz: vizCmp([[mn(ym), sa, gbp(sa, true)], [mn(pm) + ' by now', sb, gbp(sb, true)]], COLORS.mint) });
    }
  }
  INC = out; INT = Date.now(); return out;
}
function insightsHTML() {
  const L = insights();
  let h = '<p class="ins-n">Patterns from your last 8 weeks. They show what tends to go together, not what causes what.</p>';
  if (!L.length) h += '<div class="card empty-c"><h2 class="ch">Not enough yet</h2><p>Keep ticking tasks and habits, focusing and logging for a couple of weeks. Patterns between areas show up here as soon as there’s enough to compare.</p></div>';
  return h + '<div class="ins-g">' + L.map(x => `<div class="card ins"><h2 class="ch">${esc(x.title)}</h2><p>${x.text}</p>${x.viz}</div>`).join('') + '</div>';
}

/* ---------- Life hub: the extra places ---------- */
function hubMore() {
  const P = petInfo(), row = (v, ic, col, t, s) => `<button class="mrow" data-act="${v === 'wrev' ? 'wr-open' : v === 'year' ? 'h-year' : 'life-go'}" data-v="${v}" style="${col}"><span class="cap">${ic}</span><span class="rt"><b>${t}</b><small>${s}</small></span>${I.chev}</button>`;
  return '<div class="card hubm">' +
    row('pet', hico('paw'), tone(COLORS.butter), esc(petName()), `Your companion · Level ${P.lvl} · ${P.stage}`) +
    row('insights', hico('bulb'), '--tc:var(--acc)', 'Insights', 'Patterns between your areas') +
    row('wrev', hico('review'), tone(COLORS.peri), 'Weekly review', reviewDueW() ? 'Ready for this week' : 'Look back, sort what’s left, set goals') +
    row('year', hico('pix'), tone(COLORS.sage), 'Year in pixels', 'Every day of the year as a square') + '</div>';
}

/* ---------- year in pixels: everything, or one area ---------- */
const YMET = [['all', 'Everything', 'var(--acc)'], ['tasks', 'Tasks', 'var(--acc)'], ['habits', 'Habits', COLORS.sage], ['focus', 'Focus', COLORS.rose], ['gym', 'Gym', COLORS.sky, 'gym'], ['money', 'Spending', COLORS.mint, 'money']];
const ymetList = () => YMET.filter(m => !m[3] || areaOn(m[3]));
const ymetSeg = k => `<div class="ymet" role="group" aria-label="What the squares show">${ymetList().map(([v, l]) => `<button class="chip" data-act="ymet" data-v="${v}" aria-pressed="${v === k}">${l}</button>`).join('')}</div>`;
function yearMetric(k0) {
  const k = ymetList().some(m => m[0] === k0) ? k0 : 'all', X = xpDays(), D = {}, col = YMET.find(m => m[0] === k)[2];
  const base = { k, col };
  if (k === 'tasks') { for (const d in X) if (X[d].t) D[d] = X[d].t; return Object.assign(base, { D, lvl: n => !n ? 0 : n < 2 ? 1 : n < 4 ? 2 : n < 7 ? 3 : 4, say: n => plural(n, 'task') + ' done', sum: (y, t, c, b) => t ? `<b class="num">${t}</b> tasks done in ${y}. Best day: ${V.fmtDay(b)}, with ${D[b]}.` : `No tasks ticked in ${y} yet.` }); }
  if (k === 'habits') { const H = habitList(), st = habitStarts();
    for (const d in X) if (X[d].h) { const n = H.filter(x => st[x.id] && st[x.id] <= d).length; if (n) D[d] = Math.round(Math.min(1, X[d].h / n) * 100); }
    return Object.assign(base, { D, lvl: n => !n ? 0 : n < 34 ? 1 : n < 67 ? 2 : n < 100 ? 3 : 4, say: n => n + '% of habits', sum: (y, t, c) => c ? `<b class="num">${Object.values(D).filter(v => v >= 100).length}</b> days in ${y} with every habit ticked, out of ${days(c)} with at least one.` : `No habits ticked in ${y} yet.` }); }
  if (k === 'focus') { for (const d in X) if (X[d].f) D[d] = X[d].f; return Object.assign(base, { D, lvl: n => !n ? 0 : n < 30 ? 1 : n < 60 ? 2 : n < 120 ? 3 : 4, say: n => hm(n) + ' of focus', sum: (y, t, c, b) => t ? `<b class="num">${hm(t)}</b> of focus in ${y}. Longest day: ${V.fmtDay(b)}, ${hm(D[b])}.` : `No focus sessions in ${y} yet.` }); }
  if (k === 'gym') { for (const d in X) if (X[d].w) D[d] = X[d].w; return Object.assign(base, { D, lvl: n => n ? 4 : 0, say: n => n ? plural(n, 'workout') : 'no workout', sum: (y, t) => t ? `<b class="num">${t}</b> ${t === 1 ? 'workout' : 'workouts'} in ${y}.` : `No workouts logged in ${y} yet.` }); }
  if (k === 'money') { for (const t of allTx()) if (t.k === 'out') D[t.d] = (D[t.d] || 0) + t.p;
    const v = Object.values(D).sort((a, b) => a - b), q = p => v.length ? v[Math.min(v.length - 1, Math.floor(v.length * p))] : 0, q1 = q(.25), q2 = q(.5), q3 = q(.75);
    return Object.assign(base, { D, lvl: n => !n ? 0 : n <= q1 ? 1 : n <= q2 ? 2 : n <= q3 ? 3 : 4, say: n => gbp(n) + ' spent', sum: (y, t, c) => t ? `<b class="num">${gbp(t, true)}</b> spent in ${y}, on ${days(c)}. Darker squares are bigger spending days.` : `No spending logged in ${y} yet.` }); }
  for (const d in X) if (X[d].xp) D[d] = X[d].xp;
  return Object.assign(base, { D, lvl: n => !n ? 0 : n < 30 ? 1 : n < 80 ? 2 : n < 150 ? 3 : 4, say: n => n + ' energy', sum: (y, t, c) => t ? `<b class="num">${t.toLocaleString('en-GB')}</b> energy earned in ${y}, across ${days(c)}. Each square mixes tasks, habits, focus, workouts and more.` : `Nothing yet in ${y}. Every task, habit, focus session or workout lights up its day here.` });
}

/* ---------- search everything ---------- */
const NAVS = [['home', 'Home', 'home dashboard start главная', 'home'], ['day', 'Today', 'today day timeline plan сегодня день', 'list'], ['week', 'This week', 'week неделя', 'cal'], ['month', 'Month', 'month calendar месяц календарь', 'cal'],
  ['year', 'Year in pixels', 'year pixels heatmap год', 'pix'], ['focus', 'Focus', 'focus timer pomodoro stopwatch study фокус таймер учеба', 'timer'], ['money', 'Money', 'money spending budget bank subscriptions bills деньги расходы траты бюджет подписки', 'pound', 'money'],
  ['shop', 'Shopping list', 'shopping shop groceries list покупки продукты список магазин', 'cart', 'shop'], ['gym', 'Gym', 'gym workout exercise lift weights спортзал тренировка зал', 'gym', 'gym'], ['sleep', 'Sleep and alarms', 'sleep alarm alarms wake bed bedtime wind breathing sounds insomnia diary сон будильник будильники', 'rest', 'sleep'],
  ['insights', 'Insights', 'insights patterns stats статистика', 'bulb'], ['wrev', 'Weekly review', 'weekly review goals обзор итоги', 'review'], ['pet', 'Companion', 'companion pet creature energy level питомец', 'paw'],
  ['habits', 'Habits', 'habits habit streak привычки', 'check'], ['routines', 'Routines', 'routines routine распорядок', 'list'], ['settings', 'Settings', 'settings preferences theme colours colors export backup import настройки', 'dots'],
  ['hedit', 'Edit Home', 'edit home customise customize cards layout areas изменить главную', 'edit']];
function searchHint() { return '<p class="empty">Search tasks, notes, spending, subscriptions, shopping, workouts, exercises and habits. Type a screen’s name, like Sleep or Settings, to jump there.</p>'; }
function searchMore(raw) {
  const q = yo(raw), has = s => yo(s).includes(q), H = [];
  const nav = NAVS.filter(n => (!n[4] || areaOn(n[4])) && (yo(n[1]).includes(q) || (q.length >= 2 && n[2].split(' ').some(w => w.startsWith(q)))));
  const navH = nav.length ? '<div class="gonav">' + nav.map(n => `<button class="chip" data-act="sr-go" data-v="${n[0]}">${n[3] === 'check' ? CHECK : n[3] === 'cal' ? I.cal : n[3] === 'list' ? I.list : hico(n[3])}${n[1]}</button>`).join('') + '</div>' : '';
  const grp = (t, rows) => { if (rows.length) H.push(`<h3 class="sgh">${t} <span class="n">${rows.length}</span></h3>` + rows.slice(0, 25).join('')); };
  const row = (attrs, col, ic, t, s, amt) => `<button class="mrow" ${attrs} style="${col}"><span class="cap">${ic}</span><span class="rt"><b>${esc(t)}</b>${s ? `<small>${s}</small>` : ''}</span>${amt ? `<span class="amt num">${amt}</span>` : ''}</button>`;
  grp('Habits and routines', habitList().filter(x => has(x.name)).map(x => { const L = look({ title: x.name, color: x.color, icon: x.icon }), s = streaks(x, todayStr()); return row('data-act="habits"', tone(L.c), ico(L.icon), x.name, 'Daily habit' + (s.cur ? ' · ' + days(s.cur) + ' streak' : '')); })
    .concat(routineList().filter(r => has(r.name) || (r.steps || []).some(st => has(st.text))).map(r => { const L = look({ title: r.name, color: r.color, icon: r.icon }); return row(`data-act="sr-rt" data-rid="${esc(r.id)}"`, tone(L.c), ico(L.icon), r.name, 'Routine · ' + esc(routineMeta(r))); })));
  if (areaOn('money')) {
    const num = q.replace(/[£\s]/g, ''), isNum = /^\d+(\.\d{1,2})?$/.test(num);
    grp('Spending', allTx().filter(t => has(t.n) || has(mcat(t.k === 'in' ? 'in' : t.c).n) || (isNum && (t.p / 100).toFixed(2).startsWith(num))).map(t => { const c = mcat(t.k === 'in' ? 'in' : t.c);
      return row(`data-act="m-edit" data-tid="${esc(t.id)}"`, tone(COLORS[c.c]), lico(c.i), t.n || c.n, V.fmtDay(t.d) + (t.n ? ' · ' + c.n : ''), (t.k === 'in' ? '+' : '') + gbp(t.p)); }));
    grp('Subscriptions', subList().filter(s => has(s.n)).map(s => row(`data-act="sub-edit" data-sid="${esc(s.id)}"`, tone(COLORS.peri), lico('rep'), s.n, 'Next: ' + V.fmtDay(s.next), gbp(s.p))));
  }
  if (areaOn('shop')) {
    const on = shopItems().filter(i => has(i.n)), keys = new Set(shopItems().filter(i => !i.done).map(i => skey(i.n)));
    const past = kept(S.shop && S.shop.hist).map(([, x]) => x).filter(x => x.n && has(x.n) && !keys.has(skey(x.n))).sort((a, b) => (b.k || 0) - (a.k || 0));
    grp('Shopping', on.map(i => row('data-act="sr-go" data-v="shop"', tone(COLORS.peach), lico('cart'), i.n, i.done ? 'In the trolley' : 'On your list'))
      .concat(past.map(x => row(`data-act="sr-shopadd" data-n="${esc(x.n)}"`, tone(COLORS.peach), lico('plus'), x.n, 'Bought ' + plural(x.k || 1, 'time') + ' before · tap to add it to the list'))));
  }
  if (areaOn('gym')) {
    const W = workouts();
    const ex = allEx().filter(e => has(e.n)).map(e => { const h = exHistory(e.id); if (!h.length) return null; const B = exBest(e.id);
      return row(`data-act="g-view" data-wid="${esc(h[0].w.id)}" data-m="${esc(h[0].w.m)}"`, tone(COLORS.sky), lico('gym'), e.n, 'Last: ' + V.fmtDay(V.ymd(new Date(h[0].w.s))) + (B.set ? ' · best ' + esc(fmtSet(e.id, B.set)) : '')); }).filter(Boolean);
    grp('Gym', ex.concat(W.filter(w => has(w.n)).map(w => row(`data-act="g-view" data-wid="${esc(w.id)}" data-m="${esc(w.m)}"`, tone(COLORS.sky), lico('gym'), w.n || 'Workout', V.fmtDay(V.ymd(new Date(w.s))) + ' · ' + hm(Math.max(1, Math.round(((w.e || w.s) - w.s) / 60000))))))
      .concat(planList().filter(p => has(p.n)).map(p => row(`data-act="g-plan-edit" data-pid="${esc(p.id)}"`, tone(COLORS.sky), lico('gym'), p.n, 'Saved workout · ' + plural((p.ex || []).length, 'exercise')))));
  }
  return [navH, H.join('')];
}
function srGo(v) {
  closeSheet();
  if (v === 'home') return tabGo('home');
  if (isCal(v)) return go(v, todayStr());
  if (v === 'focus') return go('focus');
  if (v === 'wrev') return openWR();
  if (['habits', 'routines', 'settings', 'hedit'].includes(v)) return openSheet(v);
  lifeGo(v);
}

/* ---------- clicks, typing, the clock ---------- */
function homeAct(act, b) {
  const v = b && b.dataset ? b.dataset.v : undefined, td = todayStr();
  switch (act) {
    case 'plus': if (S.adding) closeAdd(); else openAdd(); break;
    case 'add-close': closeAdd(); break;
    case 'qt': qtPick(v); break;
    case 'calv': calGo(v); break;
    case 'gl': glGo(v); break;
    case 'hm-plan': saveMe({ days: { [td]: { plan: Date.now() } } }); toast('Day planned · +10 energy'); break;
    case 'hm-close': saveMe({ days: { [td]: { close: Date.now() } } }); toast('Done for the day · +10 energy. Sleep well.'); break;
    case 'hm-movetoday': { const L = leftovers(); if (L.length) moveAll(L, td, 'Moved ' + plural(L.length, 'task') + ' to today'); break; }
    case 'hm-movetom': { const L = reviewCandidates(); if (L.length) moveAll(L, V.addDays(td, 1), 'Moved ' + plural(L.length, 'task') + ' to tomorrow'); break; }
    case 'hm-sort': openSheet('review'); break;
    case 'hm-openday': go('day', td); break;
    case 'hm-tomorrow': go('day', V.addDays(td, 1)); break;
    case 'hm-wind': lifeGo('sleep'); break;
    case 'hm-week': go('week', td); break;
    case 'h-edit': openSheet('hedit'); break;
    case 'h-year': go('year', td); break;
    case 'he-mv': { const C = homeCfg(), i = C.order.indexOf(v), j = i + (+b.dataset.d); if (i < 0 || j < 0 || j >= C.order.length) break; [C.order[i], C.order[j]] = [C.order[j], C.order[i]]; setHome({ order: C.order }); break; }
    case 'he-chip': { const C = homeCfg(), on = C.chips.includes(v); if (!on && C.chips.length >= 6) { toast('Up to 6. Turn one off first.'); break; } setHome({ chips: on ? C.chips.filter(k => k !== v) : C.chips.concat(v) }); break; }
    case 'he-reset': S.settings.home = { order: HCARDS.map(c => c[0]), hide: {}, chips: DEFCHIPS.slice() }; saveSettings(); render(); renderSheet(); toast('Home layout reset'); break;
    case 'hg-tick': { const w = b.dataset.w, G = clone((S.me.weeks[w] || {}).goals || []), i = +b.dataset.i; if (!G[i]) break; G[i].done = !G[i].done; saveMe({ weeks: { [w]: { goals: G } } }); break; }
    case 'wr-open': openWR(); break;
    case 'wr-next': if (S.wr) { S.wr.step = Math.min(2, S.wr.step + 1); S.rvPick = null; $('#sheet').scrollTop = 0; renderSheet(); } break;
    case 'wr-back': if (S.wr) { S.wr.step = Math.max(0, S.wr.step - 1); S.rvPick = null; renderSheet(); } break;
    case 'wr-finish': wrFinish(); break;
    case 'wr-allnext': { const L = wrLeft(), W = S.wr, old = L.map(t => clone(t)); for (const t0 of L) putTask(Object.assign(clone(t0), { date: null, start: null, week: W.P })); toast('Moved ' + plural(L.length, 'task'), () => old.forEach(t => putTask(t))); renderSheet(); break; }
    case 'wr-mv': { const id = b.closest('[data-id]').dataset.id; if (v === 'pick') { S.rvPick = S.rvPick === id ? null : id; S.rvYm = S.wr.P.slice(0, 7); renderSheet(); } else wrMove(id, v); break; }
    case 'wr-pick': wrMove(b.closest('[data-id]').dataset.id, 'date', b.dataset.d); break;
    case 'wr-done': toggleDone(b.closest('[data-id]').dataset.id, null); renderSheet(); break;
    case 'ymet': S.ymet = v; try { localStorage.setItem('vasek.ymet', v); } catch (_) {} render(); break;
    case 'sr-go': srGo(v); break;
    case 'sr-rt': { const r = S.routines.get(b.dataset.rid); if (r) openRoutine(r); break; }
    case 'sr-shopadd': { const n = shopAdd([{ n: b.dataset.n, q: 1 }]); toast(n ? 'Added ' + b.dataset.n + ' to the list' : 'Already on your list'); const r = $('#s-res'); if (r) r.innerHTML = searchResults(); break; }
    default: return false;
  }
  return true;
}
function homeInput(e) {
  const t = e.target;
  if (t.classList && t.classList.contains('wr-g') && S.wr) { S.wr.goals[+t.dataset.i] = t.value; return true; }
  return false;
}
function homeChange(e) {
  const t = e.target;
  if (t.dataset && t.dataset.area) { S.settings.areas = Object.assign({}, S.settings.areas, { [t.dataset.area]: t.checked }); if (t.checked) delete S.settings.areas[t.dataset.area]; saveSettings(); render(); renderSheet(); qaSync(); return true; }
  if (t.dataset && t.dataset.hcard) { const C = homeCfg(); if (t.checked) delete C.hide[t.dataset.hcard]; else C.hide[t.dataset.hcard] = true; setHome({ hide: C.hide }); return true; }
  if (t.id === 'pet-name') { S.settings.comp = Object.assign({}, S.settings.comp, { name: t.value.trim().slice(0, 40) }); saveSettings(); render(); return true; }
  return false;
}

/* =====================================================================================================
   SLEEP & ALARMS
   Research behind the design (December 2026):
   - Alarms like Google Clock and Samsung Clock: several alarms, repeat days, a label, "rings in 7h 20m" when set.
   - Waking up (Alarmy, Sleep as Android): a gentle start that gets louder, a snooze limit, an optional task to stop the
     alarm (maths, typing a sentence, a memory game, shaking the phone), and Alarmy's "wake-up check": a few minutes
     after you stop it, it asks if you're up, and rings again if you don't answer.
   - Bedtime (Google Clock's Bedtime tab, Sleep as Android's bedtime notification): reminders to wind down and for
     lights out, sleep sounds, and a dark night screen that slowly brightens before the alarm (Sunrise Alarm).
   - Insomnia help, from CBT-I (the first-choice treatment; NICE recommends the Sleepio programme on the NHS):
     a sleep diary (Consensus Sleep Diary: into bed, how long to fall asleep, waking in the night, final wake-up),
     sleep efficiency (time asleep / time in bed, 85% is the usual target), a steady wake-up time, and stimulus control
     (NHS: if you're still awake after about 20 minutes, get up, do something calm, go back when sleepy).
   - Writing tomorrow's to-do list at bedtime helped people fall asleep faster than writing what they'd done
     (Scullin et al., 2018), so going to sleep offers a quick "write it down" box that becomes tomorrow's tasks.
   - In the phone app, alarms ring through Android's alarm clock (setAlarmClock) with a full-screen alarm screen, even
     when Vasek is closed. Stopping the alarm records when you woke; going to sleep or setting an alarm at night records
     when you went to bed.
   Data: data/users/<uid>/sleep { alarms:{id:{t,days,on,label,snd,sndName,vib,ramp,snz,snzMax,task,lvl,chk,skip,at}},
          nights:{wakeDate:{bed,wake,lat,awn,awm,q,snz,src,chk,at}}, cur:{bed,aw:[{s,e}]}|null }
   ===================================================================================================== */
Object.assign(S, { sleep: { alarms: {}, nights: {}, cur: null }, sleepLoaded: false, perm: null, aed: null, chk: null, gs: null, cs: null, chkDue: null });
const SL = { doc: null };
const NATIVE = !!(window.Capacitor && typeof Capacitor.isNativePlatform === 'function' && Capacitor.isNativePlatform());
const nat = (m, o = {}) => NATIVE ? Capacitor.nativePromise('VasekAlarm', m, o) : Promise.reject(new Error('Only in the phone app'));
const natApp = (m, o = {}) => NATIVE ? Capacitor.nativePromise('App', m, o) : Promise.reject(new Error('Only in the phone app'));
const buzz = (ms = 8) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (_) {} };
if (NATIVE) document.documentElement.classList.add('native');
const ALARM_ICON = 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 1.5M5 3L2 6M19 3l3 3';
HP.alarm = ALARM_ICON;
HP.bed = 'M3 18v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6M3 15h18M7 10V7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v3M3 18v2M21 18v2';
HP.pen = 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4';

/* ---------- connecting ---------- */
function sleepConnect(db, uid) {
  try { SL.doc = db.doc('data/users/' + uid + '/sleep'); } catch (_) { return; }
  SL.doc.onSnapshot(s => {
    const x = s.data() || {};
    S.sleep = { alarms: x.alarms || {}, nights: x.nights || {}, cur: x.cur || null };
    S.sleepLoaded = true; XPC = null;
    alarmSync(); nativeEvents();
    if (S.view === 'home' || S.view === 'life') scheduleRender();
    if (S.sheet === 'slchk' || S.sheet === 'gosleep') renderSheet();
  }, () => {});
}
function saveSleep(part) { S.sleep = deep(S.sleep, part); mergeTo(SL.doc, 'sleep', part); XPC = null; alarmSync(); scheduleRender(); }

/* ---------- alarms ---------- */
const alarmList = () => kept(S.sleep.alarms).map(([id, a]) => Object.assign({}, a, { id })).filter(a => /^\d\d:\d\d$/.test(a.t || '')).sort((a, b) => a.t.localeCompare(b.t));
const hhmm = ms => { const d = new Date(ms); return V.pad(d.getHours()) + ':' + V.pad(d.getMinutes()); };
function nextRing(a, now = Date.now()) {
  const [h, m] = a.t.split(':').map(Number), days = a.days || [];
  for (let i = 0; i < 9; i++) {
    const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i); d.setHours(h, m, 0, 0);
    const ds = V.ymd(d);
    if (d.getTime() <= now) continue;
    if (days.length && !days.includes(V.weekday(ds))) continue;
    if (a.skip && a.skip === ds) continue;
    return d.getTime();
  }
  return null;
}
function nextAlarm(now = Date.now()) {
  let best = null;
  for (const a of alarmList()) if (a.on) { const at = nextRing(a, now); if (at && (!best || at < best.at)) best = { a, at }; }
  return best;
}
const untilText = at => { const m = Math.max(1, Math.round((at - Date.now()) / 60000)); return 'in ' + (m < 60 ? m + ' min' : Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '')); };
const DOW = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
function daysText(a) {
  const d = (a.days || []).slice().sort();
  if (!d.length) { const at = nextRing(a); return at ? (V.ymd(new Date(at)) === todayStr() ? 'Today only' : 'Tomorrow only') : 'Once'; }
  if (d.length === 7) return 'Every day';
  if (d.join() === '1,2,3,4,5') return 'Weekdays';
  if (d.join() === '6,7') return 'Weekends';
  return d.map(x => DOW[x]).join(', ');
}
let ALT = 0;
function alarmSync() {
  if (!NATIVE || !S.sleepLoaded) return;
  clearTimeout(ALT);
  ALT = setTimeout(() => {
    const alarms = alarmList().map(a => ({ id: a.id, h: +a.t.slice(0, 2), m: +a.t.slice(3), days: a.days || [], on: !!a.on, label: a.label || '', snd: a.snd || '', vib: a.vib !== false,
      ramp: a.ramp !== false, snz: a.snz ?? 10, snzMax: a.snzMax ?? 3, task: a.task || 'none', lvl: a.lvl || 'normal', chk: a.chk || 0, skip: a.skip || '' }));
    nat('setAlarms', { alarms }).catch(e => console.warn('Vasek alarms', e));
  }, 250);
}
const isNightTime = () => { const n = nowMin(); return n >= 18 * 60 || n < 4 * 60; };
const inBed = () => { const c = S.sleep.cur; return !!(c && c.bed && Date.now() - c.bed < 16 * 3600e3); };
function maybeBedFromAlarm(a) { // setting an alarm late in the evening counts as going to bed
  const at = nextRing(a); if (!a.on || !at || !isNightTime() || at - Date.now() > 16 * 3600e3 || inBed()) return false;
  const was = S.sleep.cur; saveSleep({ cur: { bed: Date.now(), aw: [] } });
  toast('Bedtime logged at ' + hhmm(Date.now()), () => saveSleep({ cur: was || null }));
  return true;
}
function saveAlarm(a, quiet) {
  const id = a.id || newId(), body = Object.assign({}, a); delete body.id; body.at = body.at || Date.now();
  saveSleep({ alarms: { [id]: body } }); buzz();
  if (!quiet) { const at = nextRing(Object.assign({ id }, body)); if (body.on && at && !maybeBedFromAlarm(Object.assign({ id }, body))) toast('Alarm set for ' + hhmm(at) + ', ' + untilText(at)); }
  return id;
}
function quickAlarm(t) { // one-off alarm at a time, reusing a matching one if it exists
  const ex = alarmList().find(a => a.t === t && !(a.days || []).length);
  if (ex) return saveAlarm(Object.assign({}, ex, { on: true }));
  return saveAlarm({ t, days: [], on: true, label: '', vib: true, ramp: true, snz: 10, snzMax: 3, task: 'none', lvl: 'normal', chk: 0 });
}
const blankAlarm = () => ({ t: SLP().wake, days: [1, 2, 3, 4, 5], on: true, label: '', snd: '', sndName: '', vib: true, ramp: true, snz: 10, snzMax: 3, task: 'none', lvl: 'normal', chk: 0, skip: null });
function openAlarm(a) { S.aed = Object.assign(blankAlarm(), a ? clone(a) : {}); openSheet('alarm'); }
const TASKS = [['none', 'None'], ['math', 'Maths'], ['type', 'Type a sentence'], ['memory', 'Memory'], ['shake', 'Shake']];
function alarmHTML() {
  const A = S.aed, seg = (act, v, l, on) => `<button data-act="${act}" data-v="${v}" aria-pressed="${on}">${l}</button>`, rep = (A.days || []).length;
  let h = `<div class="sh-h"><h2 id="shTitle">${A.id ? 'Edit alarm' : 'New alarm'}</h2>${xBtn}</div>`;
  const at = nextRing(A);
  h += `<div class="al-t"><input type="time" id="al-time" class="al-time num" value="${esc(A.t)}" aria-label="Alarm time"><p class="muted" id="al-when">${A.on && at ? 'Rings ' + (V.ymd(new Date(at)) === todayStr() ? 'today' : V.ymd(new Date(at)) === V.addDays(todayStr(), 1) ? 'tomorrow' : shortDay(V.ymd(new Date(at)))) + ', ' + untilText(at) : 'Turned off'}</p></div>`;
  h += `<div class="fld"><span class="lb">Repeat</span><div class="aldays" role="group" aria-label="Days">${[1, 2, 3, 4, 5, 6, 7].map(d => `<button data-act="al-day" data-v="${d}" aria-pressed="${(A.days || []).includes(d)}" aria-label="${V.DAY_LONG[d]}">${V.DAY_SHORT[d].slice(0, 1)}</button>`).join('')}</div>` +
    `<div class="seg sm">${seg('al-rep', 'once', 'Once', !rep)}${seg('al-rep', 'wk', 'Weekdays', (A.days || []).slice().sort().join() === '1,2,3,4,5')}${seg('al-rep', 'all', 'Every day', rep === 7)}</div></div>`;
  h += `<div class="fld"><label for="al-label">Label <span class="muted">Optional</span></label><input id="al-label" class="tin tsm" maxlength="40" placeholder="e.g. Lecture at 9" value="${esc(A.label || '')}"></div>`;
  h += `<div class="fld"><span class="lb">Sound</span><div class="line"><button class="btn" data-act="al-sound">${lico('play')}${esc(A.sndName || 'Vasek chime')}</button>${A.snd ? '<button class="lnk" data-act="al-sound-reset">Use Vasek chime</button>' : ''}</div>` +
    (NATIVE ? '' : '<p class="note-s">Pick from your phone’s alarm sounds in the Vasek app on your phone.</p>') +
    `<label class="tog"><input type="checkbox" id="al-ramp"${A.ramp !== false ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Start quietly</b><small>Gets louder over the first minute</small></span></label>` +
    `<label class="tog"><input type="checkbox" id="al-vib"${A.vib !== false ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Vibrate</b></span></label></div>`;
  h += `<div class="fld"><span class="lb">Snooze</span><div class="seg sm">${[[0, 'Off'], [5, '5 min'], [10, '10 min'], [15, '15 min']].map(([v, l]) => seg('al-snz', v, l, (A.snz ?? 10) === v)).join('')}</div>` +
    ((A.snz ?? 10) ? `<span class="lb lbt">Snoozes allowed</span><div class="seg sm">${[[1, '1'], [2, '2'], [3, '3'], [0, 'No limit']].map(([v, l]) => seg('al-snzmax', v, l, (A.snzMax ?? 3) === v)).join('')}</div>` : '') + '</div>';
  h += `<div class="fld"><span class="lb">To stop it</span><div class="seg sm">${TASKS.map(([v, l]) => seg('al-task', v, l, (A.task || 'none') === v)).join('')}</div>` +
    (A.task === 'math' ? `<span class="lb lbt">How hard</span><div class="seg sm">${[['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']].map(([v, l]) => seg('al-lvl', v, l, (A.lvl || 'normal') === v)).join('')}</div>` : '') +
    `<p class="note-s">${{ none: 'Tap Stop to turn it off.', math: 'Solve 3 sums to turn it off. Your brain has to wake up to do them.', type: 'Type a short sentence exactly to turn it off.', memory: 'Remember which squares light up, then tap them. 2 rounds.', shake: 'Shake your phone 30 times to turn it off.' }[A.task || 'none']}</p></div>`;
  h += `<div class="fld"><span class="lb">Wake-up check</span><div class="seg sm">${[[0, 'Off'], [3, 'After 3 min'], [5, 'After 5 min'], [10, 'After 10 min']].map(([v, l]) => seg('al-chk', v, l, (A.chk || 0) === v)).join('')}</div>` +
    '<p class="note-s">After you stop the alarm, Vasek asks if you’re up. If you don’t tap “I’m up” within 100 seconds, it rings again.</p></div>';
  if (rep && A.id) { const nx = nextRing(Object.assign({}, A, { skip: null })); if (nx) h += `<label class="tog"><input type="checkbox" id="al-skip"${A.skip ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Skip the next one</b><small>${esc(V.fmtDay(A.skip || V.ymd(new Date(nx))))} only, then it carries on as normal</small></span></label>`; }
  return h + `<div class="sh-f">${A.id ? '<button class="btn del" data-act="al-del">Delete</button>' : ''}${NATIVE ? '<button class="btn" data-act="al-test">Try it</button>' : ''}<span class="sp"></span><button class="btn pri" data-act="al-save">Save</button></div>`;
}

/* ---------- nights: the sleep diary ---------- */
const nightList = () => kept(S.sleep.nights).map(([d, n]) => Object.assign({}, n, { d })).filter(n => n.wake).sort((a, b) => b.d.localeCompare(a.d));
function nightCalc(n) {
  if (!n || !n.bed || !n.wake || n.wake <= n.bed) return null;
  const tib = Math.round((n.wake - n.bed) / 60000), lat = n.lat || 0, awm = n.awn ? (n.awm || 0) : 0, tst = Math.max(0, tib - lat - awm);
  return { tib, tst, se: tib ? Math.round(tst / tib * 100) : 0 };
}
const lastNight = () => { const L = nightList(), td = todayStr(); return L.find(n => n.d === td) || L.find(n => n.d === V.addDays(td, -1)) || null; };
function logWake(at, x = {}) {
  const d = V.ymd(new Date(at)), ex = S.sleep.nights[d];
  if (ex && ex.wake && Math.abs(ex.wake - at) < 3 * 3600e3 && x.src !== 'manual') return d;
  const cur = S.sleep.cur, bed = cur && cur.bed && at > cur.bed && at - cur.bed < 18 * 3600e3 ? cur.bed : (ex && ex.bed) || null;
  const aw = (cur && Array.isArray(cur.aw) ? cur.aw : []).filter(p => p && p.s);
  const night = Object.assign({}, ex || {}, { wake: at, bed, src: x.src || 'manual', snz: x.snz || 0, chk: !!(ex && ex.chk), at: Date.now() });
  if (aw.length) { night.awn = aw.length; night.awm = Math.round(aw.reduce((s, p) => s + ((p.e || at) - p.s), 0) / 60000); }
  saveSleep({ nights: { [d]: night }, cur: null });
  S.chkDue = d;
  return d;
}
async function nativeEvents() {
  if (!NATIVE || !S.sleepLoaded || S.evBusy) return;
  S.evBusy = true;
  try {
    const r = await nat('getEvents'), ev = (r && r.events) || [];
    let woke = null, last = 0;
    for (const e of ev) {
      last = Math.max(last, e.at || 0);
      if (e.type === 'dismiss' && (!woke || e.at > woke.at)) woke = e;
      if (e.type === 'off' && S.sleep.alarms[e.id]) saveSleep({ alarms: { [e.id]: { on: false } } });
    }
    if (woke) { logWake(woke.at, { src: 'alarm', snz: woke.snoozes || 0 }); }
    if (ev.length) await nat('clearEvents', { upTo: last });
  } catch (e) { console.warn('Vasek events', e); }
  S.evBusy = false;
}
function openCheckin(d) {
  d = d || S.chkDue || (lastNight() || {}).d || todayStr();
  const n = S.sleep.nights[d] || {}, t = sleepTimes();
  S.chk = { d, bed: n.bed ? hhmm(n.bed) : V.fromMin(t.lo), wake: n.wake ? hhmm(n.wake) : (d === todayStr() ? hhmm(Date.now()) : SLP().wake), lat: n.lat ?? null, awn: n.awn ?? null, awm: n.awm ?? null, q: n.q ?? null };
  openSheet('slchk');
}
function chkTimes(C) {
  const wake = V.toDate(C.d).getTime() + V.toMin(C.wake) * 60000;
  let bed = V.toDate(C.d).getTime() + V.toMin(C.bed) * 60000;
  if (bed >= wake) bed -= 864e5; // into bed the evening before
  return { bed, wake };
}
const LAT = [[5, 'Under 10 min'], [20, '10–30 min'], [45, '30–60 min'], [80, 'Over an hour']];
const AWM = [[10, 'Under 15 min'], [22, '15–30 min'], [45, '30–60 min'], [80, 'Over an hour']];
const RESTED = [[1, 'Very tired'], [2, 'Tired'], [3, 'OK'], [4, 'Rested'], [5, 'Very rested']];
function checkinHTML() {
  const C = S.chk, seg = (act, v, l, on) => `<button data-act="${act}" data-v="${v}" aria-pressed="${on}">${l}</button>`, T = chkTimes(C);
  const calc = nightCalc({ bed: T.bed, wake: T.wake, lat: C.lat, awn: C.awn, awm: C.awm });
  let h = `<div class="sh-h"><h2 id="shTitle">${C.d === todayStr() ? 'Last night' : 'Night before ' + esc(V.fmtDay(C.d))}</h2>${xBtn}</div><p class="sub">About 20 seconds. Best guesses are fine: this is for spotting patterns, not getting it perfect.</p>`;
  h += `<div class="ck-t"><label><span>Into bed</span><input type="time" id="ck-bed" class="tin tsm num" value="${esc(C.bed)}"></label><label><span>Woke up</span><input type="time" id="ck-wake" class="tin tsm num" value="${esc(C.wake)}"></label></div>`;
  h += `<div class="fld"><span class="lb">How long did it take to fall asleep?</span><div class="seg sm">${LAT.map(([v, l]) => seg('ck-lat', v, l, C.lat === v)).join('')}</div></div>`;
  h += `<div class="fld"><span class="lb">How many times did you wake up in the night?</span><div class="seg sm">${[[0, 'None'], [1, '1'], [2, '2'], [3, '3 or more']].map(([v, l]) => seg('ck-awn', v, l, C.awn === v)).join('')}</div>` +
    (C.awn ? `<span class="lb lbt">Awake in total</span><div class="seg sm">${AWM.map(([v, l]) => seg('ck-awm', v, l, C.awm === v)).join('')}</div>` : '') + '</div>';
  h += `<div class="fld"><span class="lb">How rested do you feel? <span class="muted">Optional</span></span><div class="seg sm">${RESTED.map(([v, l]) => seg('ck-q', v, l, C.q === v)).join('')}</div></div>`;
  if (calc) h += `<div class="ck-sum"><div><b class="num">${hm(calc.tib)}</b><small>in bed</small></div><div><b class="num">${hm(calc.tst)}</b><small>asleep, about</small></div><div><b class="num">${calc.se}%</b><small>of the time in bed asleep</small></div></div>`;
  return h + '<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="ck-save">Save</button></div>';
}
function saveCheckin() {
  const C = S.chk; if (!C) return;
  const T = chkTimes(C), ex = S.sleep.nights[C.d] || {};
  if (!(T.wake > T.bed)) return toast('Check the times');
  const n = Object.assign({}, ex, { bed: T.bed, wake: T.wake, lat: C.lat, awn: C.awn, awm: C.awn ? C.awm : 0, q: C.q, chk: true, src: ex.src || 'manual', at: Date.now() });
  saveSleep({ nights: { [C.d]: n } });
  const c = nightCalc(n); S.chk = null; S.chkDue = null; closeSheet(); buzz(12);
  toast('Night saved' + (c ? ' · about ' + hm(c.tst) + ' asleep' : '') + ' · +10 energy');
}

/* ---------- going to sleep, can't sleep, getting up ---------- */
function openGoSleep() { const s = SLP(); S.gs = { todo: '', sound: !!S.ssnd || !!s.nightSound, t: s.wake }; openSheet('gosleep'); setTimeout(() => { const el = $('#gs-todo'); if (el && !isTouch) el.focus(); }, 80); }
function goSleepHTML() {
  const G = S.gs, nx = nextAlarm(), s = SLP(), tm = V.addDays(todayStr(), nowMin() < 240 ? 0 : 1);
  let h = `<div class="sh-h"><h2 id="shTitle">Good night</h2>${xBtn}</div>`;
  h += `<div class="gs-a">${hico('alarm')}<div>` + (nx && nx.at - Date.now() < 20 * 3600e3
    ? `<b>Alarm ${hhmm(nx.at)}</b><small>${untilText(nx.at)}${nx.a.label ? ' · ' + esc(nx.a.label) : ''}</small></div><button class="lnk" data-act="al-edit" data-id="${esc(nx.a.id)}">Change</button>`
    : `<b>No alarm for ${tm === todayStr() ? 'this morning' : 'tomorrow'}</b><small>Get up at the same time each day, even after a bad night</small></div><button class="btn sm" data-act="gs-alarm">Set ${esc(s.wake)}</button>`) + '</div>';
  h += `<div class="fld"><label for="gs-todo">Anything on your mind for tomorrow?</label><textarea id="gs-todo" class="tin" rows="3" placeholder="One per line. They go on tomorrow’s list, so you can stop holding them in your head.">${esc(G.todo)}</textarea>` +
    '<p class="note-s">Writing tomorrow’s to-do list at bedtime helped people fall asleep faster in a sleep-lab study.</p></div>';
  h += `<label class="tog"><input type="checkbox" id="gs-sound"${G.sound ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Play ${esc(soundLabel(s.sound).toLowerCase())}</b><small>${s.timer ? 'Fades out after ' + hm(s.timer) : 'Until you stop it'}${NATIVE ? '' : ' · keep Vasek open'}</small></span></label>`;
  return h + `<div class="sh-f"><span class="sp"></span><button class="btn pri big" data-act="gs-go">${I.moon}Good night</button></div>`;
}
function goSleep() {
  const G = S.gs || {}, td = todayStr(), tm = V.addDays(td, nowMin() < 240 ? 0 : 1);
  const lines = String(G.todo || '').split(/\n+/).map(x => x.trim()).filter(Boolean).slice(0, 12);
  for (const l of lines) { const q = V.parse(l, new Date()); putTask(newTask(Object.assign(fromParse(q || { title: l }), q && (q.date || q.week) ? {} : { date: tm, week: null }))); }
  saveSleep({ cur: { bed: Date.now(), aw: [] } });
  if (G.sound && !S.ssnd) sleepPlay();
  setSleep({ nightSound: !!G.sound });
  S.gs = null; closeSheet(); S.night = true; S.view = 'life'; S.life = 'sleep'; render(); buzz(12);
  toast('Good night' + (lines.length ? ' · ' + plural(lines.length, 'task') + ' added for tomorrow' : ''));
}
function cantSleep() {
  const now = Date.now(), cur = S.sleep.cur && S.sleep.cur.bed ? clone(S.sleep.cur) : { bed: now, aw: [] };
  cur.aw = (cur.aw || []).filter(p => p && p.s); if (!cur.aw.length || cur.aw[cur.aw.length - 1].e) cur.aw.push({ s: now });
  saveSleep({ cur }); S.cs = { s: cur.aw[cur.aw.length - 1].s }; S.night = false; openSheet('cantsleep');
}
function backToBed() {
  const cur = S.sleep.cur ? clone(S.sleep.cur) : null;
  if (cur && cur.aw && cur.aw.length && !cur.aw[cur.aw.length - 1].e) { cur.aw[cur.aw.length - 1].e = Date.now(); saveSleep({ cur }); }
  S.cs = null; closeSheet(); S.night = true; render();
}
function cantSleepHTML() {
  const m = S.cs ? Math.floor((Date.now() - S.cs.s) / 60000) : 0;
  return `<div class="sh-h"><h2 id="shTitle">Can’t sleep</h2>${xBtn}</div>` +
    `<p class="cs-t">Awake for <b class="num" id="cs-min">${m} min</b></p>` +
    '<ol class="cs-steps"><li><b>It’s OK.</b> Everyone has nights like this, and one bad night won’t hurt you. Try not to check the time.</li>' +
    '<li><b>Still awake after about 20 minutes?</b> Get up and sit somewhere else in dim light. Do something calm: read, gentle stretching, quiet music.</li>' +
    '<li><b>Go back to bed when you feel sleepy</b>, not before. Your bed stays a place for sleeping, not lying awake.</li>' +
    '<li><b>Keep tomorrow’s alarm.</b> Getting up at your usual time, even after a bad night, helps you sleep better the next night.</li></ol>' +
    `<div class="cs-tools"><button class="brrow" data-act="br-start" data-v="four78"><span class="cap" style="${tone(COLORS.lav)}">${lico('wind')}</span><span class="rt"><b>Slow breathing</b><small>4-7-8, three minutes</small></span></button>` +
    `<button class="brrow" data-act="cs-write"><span class="cap" style="${tone(COLORS.peri)}">${hico('pen')}</span><span class="rt"><b>Write down what’s on your mind</b><small>It goes on tomorrow’s list</small></span></button></div>` +
    '<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="cs-back">Back to bed</button></div>';
}
function wakeNow() { const d = logWake(Date.now(), { src: 'manual' }); S.night = false; if (S.ssnd) sleepStop(); openCheckin(d); }

/* ---------- the Sleep screen ---------- */
function permCard() {
  const P = S.perm; if (!NATIVE || !P) return '';
  const miss = [];
  if (P.notifications !== 'granted') miss.push(['notif', 'Allow notifications', 'So alarms and bedtime reminders can show up']);
  if (P.fullScreen === false) miss.push(['fullscreen', 'Allow full-screen alarms', 'So the alarm shows over the lock screen']);
  if (P.exact === false) miss.push(['exact', 'Allow alarms and reminders', 'So alarms ring at the exact minute']);
  if (P.battery === false) miss.push(['battery', 'Let Vasek run in the background', 'Samsung can put apps to sleep. Choose “Unrestricted”.']);
  if (!miss.length) return '';
  return `<div class="card permc"><h2 class="ch">Make sure alarms ring</h2>${miss.map(([k, b, s]) => `<button class="mrow" data-act="perm-fix" data-v="${k}" style="${tone(COLORS.butter)}"><span class="cap">${hico('alarm')}</span><span class="rt"><b>${b}</b><small>${s}</small></span>${I.chev}</button>`).join('')}</div>`;
}
function refreshPerm() { if (!NATIVE) return; nat('permissions').then(p => { const was = JSON.stringify(S.perm); S.perm = p; if (JSON.stringify(p) !== was && S.view === 'life' && S.life === 'sleep') render(); }).catch(() => {}); }
function alarmsCard() {
  const L = alarmList();
  let h = `<div class="card alc"><h2 class="ch">Alarms<button class="lnk cn" data-act="al-new">+ Add</button></h2>`;
  if (!L.length) h += `<p class="muted">No alarms yet. Set one for your get-up time, ${esc(SLP().wake)}.</p><button class="btn wide" data-act="al-new">${hico('alarm')}Add an alarm</button>`;
  h += L.map(a => { const at = a.on ? nextRing(a) : null;
    return `<div class="alrow${a.on ? '' : ' off'}"><button class="alt" data-act="al-edit" data-id="${esc(a.id)}"><b class="num">${esc(a.t)}</b><small>${esc(daysText(a))}${a.label ? ' · ' + esc(a.label) : ''}${a.skip ? ' · skipping ' + esc(shortDay(a.skip)) : ''}${at ? ' · ' + untilText(at) : ''}</small></button>` +
      `<label class="tog"><input type="checkbox" data-alarm="${esc(a.id)}"${a.on ? ' checked' : ''} aria-label="Alarm ${esc(a.t)} on or off"><span class="tg"></span></label></div>`; }).join('');
  if (!NATIVE) h += '<p class="note-s">Alarms ring from the Vasek app on your phone. You can set them here and they sync.</p>';
  return h + '</div>';
}
function tonightCard() {
  const t = sleepTimes(), nx = nextAlarm(), s = SLP(), cur = S.sleep.cur, sleeping = inBed(), ln = lastNight(), morning = nowMin() >= 240 && nowMin() < 720;
  if (sleeping) {
    const aw = (cur.aw || []).length;
    return `<div class="card slhero on"><span class="mh-l">In bed since</span><b class="mh-n num">${hhmm(cur.bed)}</b><p>${nx ? 'Alarm ' + hhmm(nx.at) + ', ' + untilText(nx.at) + '.' : 'No alarm set.'}${aw ? ' Awake ' + plural(aw, 'time') + ' so far.' : ''}</p>` +
      `<div class="row2"><button class="btn" data-act="sl-night">${I.moon}Night screen</button><button class="btn" data-act="cs-open">Can’t sleep</button><button class="btn pri" data-act="sl-up">I’m up</button></div></div>`;
  }
  if (ln && ln.d === todayStr() && !ln.chk && morning) {
    return `<div class="card slhero"><span class="mh-l">Good morning</span><b class="mh-n num">${hhmm(ln.wake)}</b><p>You woke up at ${hhmm(ln.wake)}${ln.snz ? ' after ' + plural(ln.snz, 'snooze') : ''}. How did you sleep?</p><div class="row2"><button class="btn pri" data-act="ck-open" data-v="${ln.d}">Log last night</button></div></div>`;
  }
  return `<div class="card slhero${windState() !== 'day' ? ' on' : ''}"><span class="mh-l">Lights out</span><b class="mh-n num">${V.fromMin(t.lo)}</b>` +
    `<p>Up at <b>${esc(s.wake)}</b> for ${hm(t.need)} of sleep. ${esc(windText())}${nx ? ` Next alarm <b>${hhmm(nx.at)}</b>, ${untilText(nx.at)}.` : ''}</p>` +
    `<div class="row2"><button class="btn pri" data-act="gs-open">${I.moon}Going to sleep</button><button class="btn" data-act="sl-set">Change times</button></div>` +
    (morning && !(ln && ln.d === todayStr()) ? '<button class="lnk hlnk" data-act="sl-up">Just woke up? Log it</button>' : '') + '</div>';
}
function sleepChart(L) {
  // nights as bars on a 20:00 → 12:00 line, newest at the top
  const A = 20 * 60, span = 16 * 60, pos = ms => { const d = new Date(ms); let m = d.getHours() * 60 + d.getMinutes() - A; if (m < 0) m += 1440; return Math.max(0, Math.min(100, m / span * 100)); };
  let h = '<div class="sch">' + L.map(n => { const c = nightCalc(n); if (!c) return '';
    const a = pos(n.bed), b = pos(n.wake), lat = Math.min(b - a, (n.lat || 0) / span * 100);
    return `<div class="schr"><span class="schd">${esc(V.DAY_SHORT[V.weekday(n.d)])} ${esc(V.ddmm(n.d))}</span><span class="schb"><i style="left:${a.toFixed(1)}%;width:${Math.max(1, b - a).toFixed(1)}%"><em style="width:${(lat / Math.max(1, b - a) * 100).toFixed(0)}%"></em></i></span><span class="schv num">${hm(c.tst)}</span></div>`; }).join('');
  return h + '<div class="schx"><span></span><span class="schax">' + ['22', '00', '02', '04', '06', '08', '10'].map((x, i) => `<i style="left:${((i * 2 + 2) / 16 * 100).toFixed(1)}%">${x}</i>`).join('') + '</span><span></span></div></div>';
}
function sleepStats(n = 14) {
  const td = todayStr(), from = V.addDays(td, -n), L = nightList().filter(x => x.d > from).map(x => Object.assign(x, { c: nightCalc(x) })).filter(x => x.c);
  if (!L.length) return null;
  const avg = f => L.reduce((s, x) => s + f(x), 0) / L.length, wakeM = L.map(x => { const d = new Date(x.wake); return d.getHours() * 60 + d.getMinutes(); });
  const mw = wakeM.reduce((a, b) => a + b, 0) / wakeM.length, sd = Math.sqrt(wakeM.reduce((s, v) => s + (v - mw) ** 2, 0) / wakeM.length);
  const lat = L.filter(x => x.lat != null);
  return { n: L.length, L, tst: Math.round(avg(x => x.c.tst)), tib: Math.round(avg(x => x.c.tib)), se: Math.round(avg(x => x.c.se)), wsd: Math.round(sd), lat: lat.length ? Math.round(lat.reduce((s, x) => s + x.lat, 0) / lat.length) : null, need: SLP().need };
}
function diaryCard() {
  const st = sleepStats(14), ln = lastNight();
  let h = `<div class="card"><h2 class="ch">Your sleep<span class="cn">${st ? 'Last ' + plural(st.n, 'night') : ''}</span></h2>`;
  if (!st) return h + `<p class="muted">Each morning, Vasek asks how you slept. After a few nights you’ll see your patterns here.</p><button class="btn wide" data-act="ck-open">${hico('pen')}Log last night</button></div>`;
  h += `<div class="sstat"><div><b class="num">${hm(st.tst)}</b><small>asleep a night</small></div><div><b class="num">${st.se}%</b><small>of time in bed spent asleep (aim for 85%+)</small></div>` +
    `<div><b class="num">±${st.wsd} min</b><small>how much your wake-up time varies</small></div>${st.lat != null ? `<div><b class="num">${hm(st.lat)}</b><small>to fall asleep</small></div>` : ''}</div>`;
  h += sleepChart(st.L.slice(0, 7));
  const gap = st.need - st.tst;
  h += `<p class="note-s">${Math.abs(gap) < 15 ? 'About the sleep you’re aiming for.' : gap > 0 ? 'About ' + hm(gap) + ' a night less than your ' + hm(st.need) + ' goal.' : 'About ' + hm(-gap) + ' a night more than your goal.'} ${st.se < 85 && st.n >= 5 ? 'You spend a fair bit of time in bed awake. Going to bed only when sleepy and getting up at the same time each day usually helps.' : ''}</p>`;
  return h + `<div class="row2">${ln && !ln.chk ? `<button class="btn pri" data-act="ck-open" data-v="${ln.d}">Log last night</button>` : ''}<button class="btn" data-act="sl-diary">All nights</button></div></div>`;
}
function diaryHTML() {
  const L = nightList().slice(0, 60);
  return `<div class="sh-h"><h2 id="shTitle">Sleep diary</h2>${xBtn}</div>` + (L.length ? L.map(n => { const c = nightCalc(n);
    return `<button class="mrow" data-act="ck-open" data-v="${n.d}" style="${tone(COLORS.lav)}"><span class="cap">${I.moon}</span><span class="rt"><b>${esc(V.fmtDay(n.d))}</b><small>${n.bed ? hhmm(n.bed) + ' – ' : ''}${hhmm(n.wake)}${c ? ' · ' + c.se + '% asleep in bed' : ''}${n.chk ? '' : ' · not logged yet'}</small></span><span class="amt num">${c ? hm(c.tst) : '–'}</span></button>`; }).join('') : '<p class="muted">No nights yet.</p>') +
    `<div class="sh-f"><button class="btn" data-act="ck-new">Add a night</button><span class="sp"></span><button class="btn pri" data-act="close">Done</button></div>`;
}
function toolsCard() {
  return `<div class="card"><h2 class="ch">When you can’t sleep</h2>` +
    `<button class="brrow" data-act="cs-open"><span class="cap" style="${tone(COLORS.lav)}">${I.moon}</span><span class="rt"><b>Can’t sleep</b><small>What to do, and it notes the time you were awake</small></span></button>` +
    `<button class="brrow" data-act="cs-write"><span class="cap" style="${tone(COLORS.peri)}">${hico('pen')}</span><span class="rt"><b>Write tomorrow’s to-do list</b><small>Gets it out of your head</small></span></button>` +
    Object.entries(BREATH).map(([k, b]) => `<button class="brrow" data-act="br-start" data-v="${k}"><span class="cap" style="${tone(COLORS.lav)}">${lico('wind')}</span><span class="rt"><b>${b.n}</b><small>${b.why}</small></span><span class="num muted">${b.min} min</span></button>`).join('') + '</div>';
}
function soundsCard() {
  const s = SLP(), x = S.ssnd;
  return `<div class="card"><h2 class="ch">Sleep sounds</h2><div class="seg sm" role="group" aria-label="Sound">${SOUNDS.filter(o => o[0] !== 'off').map(([k, l]) => `<button data-act="sl-sound" data-v="${k}" aria-pressed="${s.sound === k}">${l}</button>`).join('')}</div>` +
    `<span class="lb lbt">Turn off after</span><div class="seg sm" role="group" aria-label="Timer">${[[15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 hour'], [90, '1½ hours'], [0, 'Never']].map(([v, l]) => `<button data-act="sl-timer" data-v="${v}" aria-pressed="${s.timer === v}">${l}</button>`).join('')}</div>` +
    `<label class="lb lbt" for="sl-vol">Volume</label><input type="range" id="sl-vol" min="0.02" max="1" step="0.02" value="${s.vol}">` +
    (x ? `<div class="slplay"><div class="slp-t"><span class="fdot" style="${tone(COLORS.lav)}"></span><span><b>${soundLabel(x.kind)}</b><small id="sl-left">${x.end ? 'Fades out in ' + Math.max(1, Math.ceil((x.end - Date.now()) / 60000)) + ' min' : 'Playing until you stop it'}</small></span></div><div class="row2"><button class="btn" data-act="sl-night">Night screen</button><button class="btn pri" data-act="sl-stop">${lico('stop')}Stop</button></div></div>`
      : `<button class="btn pri wide big" data-act="sl-play">${lico('play')}Play ${soundLabel(s.sound).toLowerCase()}</button>`) +
    `<p class="muted">${NATIVE ? 'Keeps playing with the screen off, then fades out gently.' : 'Fades out gently at the end. Leave Vasek open and turn your screen off.'}</p></div>`;
}
function scheduleCard() {
  const s = SLP(), t = sleepTimes(), caf = (t.lo - 360 + 1440) % 1440;
  return `<div class="card"><h2 class="ch">Your sleep times<button class="lnk cn" data-act="sl-set">Change</button></h2>` +
    `<div class="sday">${[[I.clock, 'Last coffee or tea', V.fromMin(caf)], [lico('wind'), 'Start winding down', V.fromMin(t.wd)], [I.moon, 'Lights out', V.fromMin(t.lo)], [hico('alarm'), 'Get up', s.wake]].map(([ic, l, v]) => `<div>${ic}<span>${l}</span><b class="num">${v}</b></div>`).join('')}</div>` +
    (NATIVE ? `<label class="tog"><input type="checkbox" id="sl-remw"${s.remWind !== false ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Wind-down reminder</b><small>A notification at ${V.fromMin(t.wd)}</small></span></label>` +
      `<label class="tog"><input type="checkbox" id="sl-reml"${s.remLights ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Lights-out reminder</b><small>A notification at ${V.fromMin(t.lo)}</small></span></label>` : '') + '</div>';
}
function tipsCard() {
  return '<div class="card"><h2 class="ch">What helps</h2><ul class="tips">' +
    '<li>Get up at the same time every day, weekends too, even after a bad night. It’s the strongest signal to your body clock.</li>' +
    '<li>Only go to bed when you feel sleepy. If you’re still awake after about 20 minutes, get up and do something calm until you are.</li>' +
    '<li>No caffeine for about 6 hours before bed, and try not to nap in the day.</li>' +
    '<li>An hour before lights out: dim lights, no work, phone away from the bed.</li>' +
    '<li>If sleep has been hard for a few months or is affecting your days, talk to a GP. Therapy for insomnia (CBT-I) works well, and the NHS offers a free online course called Sleepio in many areas.</li></ul></div>';
}
function sleepHome() {
  if (NATIVE && Date.now() - (S.permAt || 0) > 30000) { S.permAt = Date.now(); refreshPerm(); }
  let h = '<div class="slcols"><div>' + permCard() + tonightCard() + alarmsCard() + scheduleCard() + '</div><div>' + diaryCard() + toolsCard() + soundsCard() + tipsCard() + '</div></div>';
  if (S.night) h += nightHTML();
  return h;
}
function nightHTML() {
  const x = S.ssnd, nx = nextAlarm();
  return `<div class="night" id="night"><button class="nt-x" data-act="sl-nightoff" aria-label="Close the night screen">${I.x}</button><b class="num" id="nt-clock">${V.fromMin(nowMin())}</b>` +
    `<span id="nt-alarm">${nx ? 'Alarm ' + hhmm(nx.at) + ' · ' + untilText(nx.at) : 'No alarm set'}</span>` + (x ? `<span id="nt-left">${x.end ? 'Sound fades out in ' + Math.max(1, Math.ceil((x.end - Date.now()) / 60000)) + ' min' : 'Sound playing'}</span>` : '<span id="nt-left"></span>') +
    `<div class="nt-b">${x ? '<button class="btn" data-act="sl-stop">Stop sound</button>' : ''}<button class="btn" data-act="cs-open">Can’t sleep</button>${inBed() ? '<button class="btn" data-act="sl-up">I’m up</button>' : ''}</div><small>The screen gets brighter in the last 15 minutes before your alarm.</small></div>`;
}
function nightTick() { // the night screen's clock, and a slow sunrise before the alarm (Google Clock's Sunrise Alarm)
  const m0 = $('#cs-min'); if (m0 && S.cs) m0.textContent = Math.floor((Date.now() - S.cs.s) / 60000) + ' min';
  const el = $('#night'); if (!el) return;
  const c = $('#nt-clock'); if (c) c.textContent = V.fromMin(nowMin());
  const nx = nextAlarm(), a = $('#nt-alarm'); if (a) a.textContent = nx ? 'Alarm ' + hhmm(nx.at) + ' · ' + untilText(nx.at) : 'No alarm set';
  const f = nx ? Math.max(0, Math.min(1, 1 - (nx.at - Date.now()) / 900000)) : 0;
  el.style.setProperty('--sun', f.toFixed(3));
  const m = $('#cs-min'); if (m && S.cs) m.textContent = Math.floor((Date.now() - S.cs.s) / 60000) + ' min';
}

/* ---------- on Home, in the glance row, in the Life tile ---------- */
function sleepTileData() {
  const nx = nextAlarm(), ln = lastNight(), c = ln && nightCalc(ln), t = sleepTimes();
  if (nx) return { big: hhmm(nx.at), label: 'alarm ' + untilText(nx.at), sub: c ? 'Last night ' + hm(c.tst) + ' asleep' : 'Lights out ' + V.fromMin(t.lo) };
  return { big: V.fromMin(t.lo), label: 'lights out', sub: c ? 'Last night ' + hm(c.tst) + ' asleep' : windText() };
}
GLANCE.alarm = { n: 'Next alarm', area: 'sleep', get() { const nx = nextAlarm(); return { v: nx ? hhmm(nx.at) : 'None', l: nx ? 'alarm ' + untilText(nx.at) : 'no alarm set', go: 'sleep', c: COLORS.lav }; } };
GLANCE.slept = { n: 'Sleep last night', area: 'sleep', get() { const ln = lastNight(), c = ln && nightCalc(ln); return c ? { v: hm(c.tst), l: 'asleep last night', go: 'sleep', c: COLORS.lav } : null; } };
function homeSleepRow(mode) { // a line for the morning and evening cards
  if (!areaOn('sleep')) return '';
  const ln = lastNight(), nx = nextAlarm();
  if (mode === 'morn') {
    if (ln && ln.d === todayStr() && !ln.chk) return hrow(I.moon, 'You woke up at ' + hhmm(ln.wake), 'How did you sleep? About 20 seconds', `<div class="row2"><button class="btn" data-act="ck-open" data-v="${ln.d}">Log last night</button></div>`);
    if (inBed()) return hrow(I.moon, 'Still in bed since ' + hhmm(S.sleep.cur.bed), 'Tap when you’re up, so Vasek knows when you woke', '<div class="row2"><button class="btn" data-act="sl-up">I’m up</button></div>');
    return '';
  }
  const t = sleepTimes();
  return hrow(I.moon, 'Lights out ' + V.fromMin(t.lo), (nx ? 'Alarm ' + hhmm(nx.at) + ', ' + untilText(nx.at) + '. ' : 'No alarm set yet. ') + esc(windText()),
    '<div class="row2"><button class="btn" data-act="gs-open">Going to sleep</button><button class="btn" data-act="hm-wind">Wind down</button></div>');
}

/* ---------- the phone app: back button, links, reminders, keeping sounds going ---------- */
let RMT = 0, RMS = '';
function remindSync() {
  if (!NATIVE || !S.loaded) return;
  clearTimeout(RMT);
  RMT = setTimeout(() => {
    const items = [], now = Date.now(), lead = S.settings.remindLead, s = SLP(), t = sleepTimes();
    for (let i = 0; i < 7; i++) {
      const d = V.addDays(todayStr(), i), base = V.toDate(d).getTime();
      if (lead != null && lead >= 0) for (const o of itemsOn(d)) {
        if (!o.start || o.done) continue;
        const at = base + (V.toMin(o.start) - lead) * 60000;
        if (at > now) items.push({ id: 't' + o.t.id + d, at, title: o.t.title, text: lead ? 'In ' + lead + ' min · ' + o.start : 'Starting now · ' + o.start, kind: 'task' });
      }
      if (areaOn('sleep') && s.remWind !== false && S.settings.sleep) { const at = base + t.wd * 60000; if (at > now) items.push({ id: 'wd' + d, at, title: 'Time to wind down', text: 'Lights out at ' + V.fromMin(t.lo) + '. Dim the lights and put work away.', kind: 'sleep' }); }
      if (areaOn('sleep') && s.remLights) { const at = base + t.lo * 60000; if (at > now) items.push({ id: 'lo' + d, at, title: 'Lights out', text: 'Time for bed. Tap to set your alarm and say good night.', kind: 'sleep' }); }
    }
    items.sort((a, b) => a.at - b.at);
    const list = items.slice(0, 60), sig = JSON.stringify(list);
    if (sig === RMS) return; RMS = sig;
    nat('setReminders', { items: list }).catch(e => console.warn('Vasek reminders', e));
  }, 1500);
}
let KEEP = false;
function keepSync() { // a quiet notification keeps sleep sounds and the focus timer going with the screen off
  if (!NATIVE) return;
  const f = S.focus && !S.focus.pausedAt, want = !!S.ssnd || !!f;
  if (want === KEEP) return; KEEP = want;
  nat('keepAwake', { on: want, title: S.ssnd ? soundLabel(S.ssnd.kind) + ' playing' : 'Focus session running', text: S.ssnd ? (S.ssnd.end ? 'Fades out at ' + hhmm(S.ssnd.end) : 'Tap to open Vasek') : 'Tap to open Vasek' }).catch(() => {});
}
function backButton() {
  if (S.sheet) return closeSheet();
  if (S.night) { S.night = false; return render(); }
  if (S.adding) return closeAdd();
  if (S.zen && typeof S.zen !== 'undefined') { S.zen = false; document.body.classList.remove('zen'); return render(); }
  if (S.view === 'life' && S.life) return lifeGo(null);
  if (S.view !== 'home') return tabGo('home');
  natApp('minimizeApp').catch(() => {});
}
let LURL = '', LURLT = 0;
function handleUrl(url) { // vasek://woke (after an alarm), vasek://sleepnow (lights-out reminder), vasek://alarm or vasek://sleep
  if (!url || !/^vasek:/i.test(url)) return;
  if (url === LURL && Date.now() - LURLT < 5000) return; // the same link can arrive twice when the app starts
  LURL = url; LURLT = Date.now();
  const what = url.replace(/^vasek:\/*/i, '').split(/[/?#]/)[0].toLowerCase();
  if (what === 'woke') { nativeEvents().then(() => { lifeGo('sleep'); openCheckin(S.chkDue || todayStr()); }); return; }
  if (what === 'sleepnow') { lifeGo('sleep'); openGoSleep(); return; }
  if (what === 'alarm' || what === 'sleep') lifeGo('sleep');
}
function sleepStart() { // called once when Vasek starts
  if (!NATIVE) return;
  try {
    Capacitor.addListener('App', 'backButton', backButton);
    Capacitor.addListener('App', 'appUrlOpen', e => handleUrl(e && e.url));
    Capacitor.addListener('App', 'resume', () => { nativeEvents(); alarmSync(); refreshPerm(); render(); });
    natApp('getLaunchUrl').then(r => r && r.url && setTimeout(() => handleUrl(r.url), 1200)).catch(() => {});
  } catch (e) { console.warn('Vasek app hooks', e); }
}

/* ---------- clicks and typing ---------- */
function sleepAct(act, b) {
  const v = b && b.dataset ? b.dataset.v : undefined, A = S.aed, C = S.chk;
  switch (act) {
    case 'al-new': openAlarm(null); break;
    case 'al-edit': { const a = alarmList().find(x => x.id === b.dataset.id); if (a) openAlarm(a); break; }
    case 'al-day': { const d = +v, L = (A.days || []).slice(); A.days = L.includes(d) ? L.filter(x => x !== d) : L.concat(d).sort(); renderSheet(); break; }
    case 'al-rep': A.days = v === 'once' ? [] : v === 'wk' ? [1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6, 7]; renderSheet(); break;
    case 'al-snz': A.snz = +v; renderSheet(); break;
    case 'al-snzmax': A.snzMax = +v; renderSheet(); break;
    case 'al-task': A.task = v; renderSheet(); break;
    case 'al-lvl': A.lvl = v; renderSheet(); break;
    case 'al-chk': A.chk = +v; renderSheet(); break;
    case 'al-sound': if (!NATIVE) { toast('Choose a sound in the Vasek app on your phone'); break; }
      nat('pickSound', { uri: A.snd || '' }).then(r => { if (r && r.uri !== undefined && S.aed) { S.aed.snd = r.uri || ''; S.aed.sndName = r.uri ? r.name || 'Phone sound' : ''; renderSheet(); } }).catch(() => {}); break;
    case 'al-sound-reset': A.snd = ''; A.sndName = ''; renderSheet(); break;
    case 'al-save': { if (!/^\d\d:\d\d$/.test(A.t || '')) { toast('Pick a time'); break; } A.on = true; saveAlarm(A); S.aed = null; closeSheet(); break; }
    case 'al-del': { const id = A.id, old = S.sleep.alarms[id]; saveSleep({ alarms: { [id]: null } }); S.aed = null; closeSheet(); toast('Alarm deleted', () => saveSleep({ alarms: { [id]: old } })); break; }
    case 'al-test': { const a = Object.assign({}, A, { label: A.label || 'Test alarm' }); nat('testRing', { inSeconds: 8, alarm: { id: 'test', label: a.label, snd: a.snd || '', vib: a.vib !== false, ramp: false, snz: a.snz ?? 10, snzMax: a.snzMax ?? 3, task: a.task || 'none', lvl: a.lvl || 'normal', chk: 0 } })
      .then(() => toast('Test alarm in 8 seconds. Lock your phone to see it properly.')).catch(e => toast('Couldn’t start a test: ' + (e && e.message || 'error'))); break; }
    case 'gs-open': openGoSleep(); break;
    case 'gs-alarm': quickAlarm(SLP().wake); renderSheet(); break;
    case 'gs-go': goSleep(); break;
    case 'cs-open': cantSleep(); break;
    case 'cs-back': backToBed(); break;
    case 'cs-write': S.gs = { todo: '', sound: false, write: true }; openSheet('brain'); setTimeout(() => { const el = $('#bd-todo'); if (el) el.focus(); }, 80); break;
    case 'bd-save': { const el = $('#bd-todo'), tm = V.addDays(todayStr(), nowMin() < 240 ? 0 : 1), L = String(el && el.value || '').split(/\n+/).map(x => x.trim()).filter(Boolean).slice(0, 12);
      for (const l of L) putTask(newTask(Object.assign(fromParse({ title: l, priority: 'medium' }), { date: tm, week: null })));
      closeSheet(); toast(L.length ? plural(L.length, 'task') + ' added for tomorrow. Done for tonight.' : 'Nothing written'); if (S.cs) openSheet('cantsleep'); break; }
    case 'sl-up': wakeNow(); break;
    case 'ck-open': openCheckin(v); break;
    case 'ck-new': { const d = V.addDays(todayStr(), -1); openCheckin(S.sleep.nights[todayStr()] ? d : todayStr()); break; }
    case 'ck-lat': C.lat = +v; renderSheet(); break;
    case 'ck-awn': C.awn = +v; if (!C.awn) C.awm = 0; renderSheet(); break;
    case 'ck-awm': C.awm = +v; renderSheet(); break;
    case 'ck-q': C.q = C.q === +v ? null : +v; renderSheet(); break;
    case 'ck-save': saveCheckin(); break;
    case 'sl-diary': openSheet('sldiary'); break;
    case 'perm-fix': if (v === 'notif') nat('requestNotifications').then(refreshPerm).catch(() => {}); else nat('openSettings', { what: v }).catch(() => {}); setTimeout(refreshPerm, 4000); break;
    default: return false;
  }
  return true;
}
function sleepInput(e) {
  const t = e.target, id = t.id || '';
  if (id === 'al-time' && S.aed) { S.aed.t = t.value; const w = $('#al-when'), at = /^\d\d:\d\d$/.test(t.value) ? nextRing(S.aed) : null; if (w) w.textContent = at ? 'Rings ' + untilText(at) : ''; return true; }
  if (id === 'al-label' && S.aed) { S.aed.label = t.value; return true; }
  if (id === 'gs-todo' && S.gs) { S.gs.todo = t.value; return true; }
  if ((id === 'ck-bed' || id === 'ck-wake') && S.chk) { if (/^\d\d:\d\d$/.test(t.value)) { S.chk[id === 'ck-bed' ? 'bed' : 'wake'] = t.value; } return true; }
  return id === 'bd-todo';
}
function sleepChange(e) {
  const t = e.target, id = t.id || '';
  if (t.dataset && t.dataset.alarm) { const a = alarmList().find(x => x.id === t.dataset.alarm); if (a) { a.on = t.checked; saveAlarm(a, !t.checked); if (!t.checked) toast('Alarm ' + a.t + ' off'); } return true; }
  if (id === 'al-ramp' && S.aed) { S.aed.ramp = t.checked; return true; }
  if (id === 'al-vib' && S.aed) { S.aed.vib = t.checked; return true; }
  if (id === 'al-skip' && S.aed) { const nx = nextRing(Object.assign({}, S.aed, { skip: null })); S.aed.skip = t.checked && nx ? V.ymd(new Date(nx)) : null; renderSheet(); return true; }
  if (id === 'gs-sound' && S.gs) { S.gs.sound = t.checked; return true; }
  if ((id === 'ck-bed' || id === 'ck-wake') && S.chk) { if (/^\d\d:\d\d$/.test(t.value)) { S.chk[id === 'ck-bed' ? 'bed' : 'wake'] = t.value; renderSheet(); } return true; }
  if (id === 'sl-remw') { setSleep({ remWind: t.checked }); remindSync(); return true; }
  if (id === 'sl-reml') { setSleep({ remLights: t.checked }); remindSync(); return true; }
  return false;
}
function sleepSheet(k) {
  return k === 'alarm' ? alarmHTML() : k === 'slchk' ? checkinHTML() : k === 'gosleep' ? goSleepHTML() : k === 'cantsleep' ? cantSleepHTML() : k === 'sldiary' ? diaryHTML()
    : k === 'brain' ? `<div class="sh-h"><h2 id="shTitle">Tomorrow’s list</h2>${xBtn}</div><p class="sub">Write down whatever’s on your mind, one thing per line. It goes on tomorrow’s list, so you can let go of it for tonight.</p><textarea id="bd-todo" class="tin" rows="6" placeholder="e.g. email tutor about the essay"></textarea><div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="bd-save">Add to tomorrow</button></div>` : null;
}

startApp();

}
