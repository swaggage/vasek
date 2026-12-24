{
/* ---------- Dingus core: dates, repeats, quick-add parser (pure, no DOM) ---------- */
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

    // Did you name a day yourself, and was it a weekday? (Habits ask before saving one, see homeParse)
    const dated = !!(r.date || r.week || r.deadline), dow = r.repeat ? 0 : t.reduce((a, w, i) => a || (used[i] && DAYS[w]) || 0, 0);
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
      deadline: r.deadline, evening: !!(r.evening && r.start == null && !r.repeat), dated, dow,
    };
  }

  const dayWord = w => { const x = norm(String(w || '')); return DAYS[x] || PLURAL[x] || 0; };
  return { dayWord, pad, ymd, toDate, addDays, weekday, mondayOf, dim, ddmm, fmtDay, toMin, fromMin, fmtDur, ordinal, occursOn, nextOccurrence, repeatLabel, parse, DAY_SHORT, DAY_LONG, MONTH_LONG };
})();

/* ---------- Dingus app ----------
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
const okCol = c => COLORS[c] ? c : /^#[0-9a-f]{6}$/i.test(c || '') ? c.toLowerCase() : null;
const okIco = k => ICONS[k] ? k : typeof k === 'string' && /^e:[^<>&"']{1,16}$/u.test(k) ? k : null;
function look(t) {
  let icon = okIco(t.icon), color = okCol(t.color);
  if (!icon || !color) {
    const words = yo(t.title).split(/[^a-zа-я]+/).filter(Boolean);
    const hit = CAT.find(c => words.some(w => c[2].has(w) || (cyr(w) && ruHit(c[3], w)))) || ['spark', 'peri'];
    icon = icon || hit[0]; color = color || hit[1];
  }
  return { icon, key: color, c: COLORS[color] || color };
}
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const tone = c => `--tc:${c};--tb:${rgba(c, .16)};--tl:${rgba(c, .55)}`;
const ico = k => typeof k === 'string' && k.startsWith('e:') ? `<span class="i emo" aria-hidden="true">${esc(k.slice(2))}</span>` : `<svg class="i" viewBox="0 0 24 24"><path d="${ICONS[k] || ICONS.spark}"/></svg>`;
/* Today's timeline fits the screen: it shows only the waking hours (07:00–23:00 by default, stretched to
   include any task and the current time) and scales them to the space available, so the whole day is
   visible without scrolling (Google Calendar's "hide morning and night", fit-to-screen scaling). */
const TL = { a: 420, b: 1380, ppm: 0.6 }; // visible range in minutes, pixels per minute
const MINPPM = 0.36; // below this (about 22px an hour) the timeline scrolls instead of shrinking further
const Y = m => (m - TL.a) * TL.ppm;
window.__vasekTL = TL; // read by the automated layout tests
window.__vasekT = { get S() { return S; }, get SND() { return SND; }, sound: (k, v) => soundPlay(k, v), stop: () => soundStop(true), useCtx: x => { ac = x; }, add: () => openAdd(), go: v => v === 'home' ? tabGo('home') : v === 'focus' ? go('focus') : v === 'life' ? lifeGo(null) : go(v, todayStr()) }; // and by the sound and layout tests

const S = {
  tasks: new Map(), habits: new Map(), focus: null, fphase: null, fdraft: null, flog: null, hdOpen: false, habitsLoaded: false, settingsLoaded: false, settings: { reviewTime: '21:00', focusWork: 25, focusBreak: 5, remindLead: 10, remDay: '09:00', dayStart: '07:00', dayEnd: '23:00' }, unsOpen: false, hAdd: false, hdOpen: false, routines: new Map(), year: new Date().getFullYear(), q: '',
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
  nodb: "Dingus can't reach your saved tasks here. Open it from claude.ai or the Claude app while signed in.",
  error: 'Lost the connection to your saved tasks. Close and reopen Dingus to reconnect.',
};
function setStatus(s) {
  S.status = s;
  $('#note').innerHTML = (s === 'loading' || s === 'slow' ? LOADER : '') + esc(NOTE[s] || '');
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
  store.db = db; store.uid = uid;
  try {
    store.planner = db.doc('data/users/' + uid + '/planner'); store.tasks = store.planner.collection('tasks');
    store.habits = store.planner.collection('habits'); store.routines = store.planner.collection('routines'); store.focus = db.doc('data/users/' + uid + '/focus'); store.flog = db.doc('data/users/' + uid + '/focuslog');
  }
  catch (_) { return setStatus('nodb'); }
  renderPreview();
  const timer = setTimeout(() => { if (!S.confirmed) setStatus(S.loaded ? 'stale' : 'slow'); }, 10000);
  store.tasks.onSnapshot(snap => {
    const m = new Map();
    const ev = new Map(); // your own events live beside your tasks, but are kept apart here: they are never ticked or overdue
    for (const d of snap.docs) { const x = d.data(); if (x) (x.kind === 'event' ? ev : m).set(d.id, Object.assign({}, x, { id: d.id })); }
    S.tasks = m; S.evs = ev; S.loaded = true;
    if (!snap.metadata.fromCache) { S.confirmed = true; clearTimeout(timer); }
    if (S.confirmed || S.status === 'loading') setStatus(S.confirmed ? 'ready' : S.status);
    scheduleRender();
    if (!S.opened) { S.opened = true; S.wasAfter = afterReview(); maybeReview(true); setTimeout(maybeHabits, 400); setTimeout(checkReminders, 1500); } // "the next time I open the app"
  }, () => { clearTimeout(timer); setStatus('error'); });
  store.planner.onSnapshot(snap => {
    const x = snap.data();
    if (x && x.settings) { S.settings = Object.assign({ reviewTime: '21:00', focusWork: 25, focusBreak: 5, remindLead: 10, remDay: '09:00', dayStart: '07:00', dayEnd: '23:00' }, x.settings); if (S.settings.theme) applyTheme(S.settings.theme); }
    if (!snap.metadata.fromCache || x) { setTimeout(stopWatch, 0); if (!S.settingsLoaded) { S.settingsLoaded = true; setTimeout(maybeHabits, 400); } }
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
  lifeConnect(db, uid); homeConnect(db, uid); sleepConnect(db, uid); plusConnect(db, uid); foodConnect(db, uid); phoneConnect(db, uid);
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
    color: okCol(t.color), icon: okIco(t.icon),
    deadline: /^\d{4}-\d{2}-\d{2}$/.test(t.deadline || '') ? t.deadline : null, evening: !!(t.evening && !t.start),
    createdAt: t.createdAt || Date.now(), updatedAt: Date.now(),
    ...(t.kind === 'event' ? { kind: 'event' } : {}), ...(t.nq === 'ring' || t.nq === 'wake' ? { nq: t.nq } : {}), // nq: what a reminder in your sleep hours does
  };
}
function putTask(t) {
  const b = body(t), ev = b.kind === 'event';
  (ev ? S.tasks : S.evs).delete(t.id);
  (ev ? S.evs : S.tasks).set(t.id, Object.assign({}, b, { id: t.id }));
  scheduleRender();
  if (store.tasks) queue(t.id, () => store.tasks.doc(t.id).set(b));
}
function removeTask(id) {
  S.tasks.delete(id); S.evs.delete(id);
  scheduleRender();
  if (store.tasks) queue(id, () => store.tasks.doc(id).delete());
}
function saveSettings() {
  if (store.planner) queue('planner', () => store.planner.set({ schema: 1, settings: S.settings }));
}
function putHabit(x) {
  const b = { name: x.name || 'Habit', color: okCol(x.color), icon: okIco(x.icon), wk: hWk(x) || null, rem: hRem(x).length ? hRem(x) : null, ...(hDays(x) ? { days: hDays(x) } : {}),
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
    start: x.start || null, duration: x.duration || null, color: okCol(x.color), icon: okIco(x.icon),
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
// A clock time on a day, as milliseconds (V.toDate gives noon, which is right for counting days but not for times)
function atMin(d, min) { const [y, m, dd] = d.split('-').map(Number); return new Date(y, m - 1, dd, Math.floor(min / 60), min % 60).getTime(); }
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
// More things at once than fit side by side: the last column says "+2 more" and opens the day as a list
const COLMAX = () => isWide() ? 4 : 3;
function layout(L) {
  L.sort((a, b) => a.s - b.s || b.ve - a.ve);
  let group = [], end = -1;
  const flush = () => {
    const cols = [];
    for (const x of group) { let k = cols.findIndex(e => e <= x.s); if (k < 0) { k = cols.length; cols.push(0); } cols[k] = x.ve; x.col = k; }
    group.forEach(x => { x.ncol = cols.length; });
    if (cols.length > COLMAX()) {
      const keep = COLMAX() - 1, over = group.filter(x => x.col >= keep), n = COLMAX();
      group.forEach(x => { x.ncol = n; if (x.col >= keep) x.over = true; });
      over[0].more = { n: over.length, s: Math.min(...over.map(x => x.s)), e: Math.max(...over.map(x => x.ve)), t: over.map(x => x.o.t.title) };
    }
    group = [];
  };
  for (const x of L) { if (group.length && x.s >= end) flush(); group.push(x); end = Math.max(end, x.ve); }
  if (group.length) flush();
  return L;
}
const JCAL = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.500" rx="3.500"/><path d="M3.5 9.500h17M8 3v3.500M16 3v3.500"/><text x="12" y="17.600">${n}</text></svg>`;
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
  const bit = (lbl, x, rest, pct) => { const L = look(x.o.t); return `<button class="nnb${pct != null ? ' live' : ''}" data-act="${x.o.ext ? 'ext-open' : 'edit'}" data-v="${esc(x.o.t.id)}" data-id="${esc(x.o.t.id)}" data-date="${d}" style="${tone(L.c)}${pct != null ? ';--p:' + pct + '%' : ''}"><span class="nl">${lbl}</span>${ico(L.icon)}<b>${esc(x.o.t.title)}</b><span class="num">${rest}</span></button>`; };
  let h = '';
  if (cur) { const left = cur.e - n; h += bit('Now', cur, `<em>${left < 60 ? left + ' min' : V.fmtDur(left)} left</em>${isWide() ? ' · until ' + V.fromMin(cur.e) : ''}`, Math.round((n - cur.s) / Math.max(1, cur.e - cur.s) * 100)); }
  if (nxt && (!cur || isWide())) { const m = nxt.s - n; h += bit('Next', nxt, (isWide() ? V.fromMin(nxt.s) + ' · ' : '') + 'in ' + (m < 60 ? m + ' min' : V.fmtDur(Math.round(m / 5) * 5))); }
  if (!h) h = '<span class="nnb quiet"><span class="nl">Next</span>Nothing else with a time today</span>';
  if (!isWide()) h += dueSoon().slice(0, 4).map(dueTile).join('') + lifeTiles();
  return `<div class="nn">${h}</div>`;
}
function moreBlk(x) {
  const m = x.more, l = T2('+' + m.n + ' more', '+ ещё ' + m.n);
  return `<button class="blk more cols" data-act="daylist" style="top:${Y(m.s)}px;height:${Math.max(MINH, (m.e - m.s) * TL.ppm - 3)}px;--c:${x.ncol - 1};--n:${x.ncol}" aria-label="${esc(l + ': ' + m.t.join(', '))}"><b>${l}</b></button>`;
}
function dayHTML() {
  const d = S.day, td = todayStr(), items = itemsOn(d);
  const timed0 = items.filter(o => o.start).map(o => { const s = V.toMin(o.start), e = Math.min(1440, s + (o.dur || 30)); return { o, s, e }; }).concat(extTimed(d));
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
    if (x.more) h += moreBlk(x);
    if (x.over) continue;
    if (x.o.ext) { h += extBlk(x, d); continue; }
    const o = x.o, t = o.t, L = look(t), ht = Math.max(MINH, (x.e - x.s) * TL.ppm);
    const tm = o.start + (o.dur ? '–' + V.fromMin(x.e) : '');
    const past = d < td || (d === td && x.e <= nm);
    const pop = S.pop === t.id + '|' + d ? ' pop' : '', sz = ht < 31 ? ' xs' : ht < 52 ? ' sm' : '';
    const live = d === td && !o.done && x.s <= nm && x.e > nm, pct = live ? Math.round((nm - x.s) / Math.max(1, x.e - x.s) * 100) : 0;
    const steps = t.subtasks && t.subtasks.length ? ` · ${t.subtasks.filter(z => z.done).length}/${t.subtasks.length}` : '';
    h += `<div class="blk${o.done ? ' done' : ''}${past ? ' past' : ''}${live ? ' live' : ''}${x.ncol > 1 ? ' cols' : ''}${x.ncol > 2 ? ' c3' : ''}${sz}${pop}" data-id="${esc(t.id)}" data-date="${d}" data-drag="move" data-s="${x.s}" data-dur="${o.dur || ''}" style="top:${Y(x.s)}px;height:${ht}px;--c:${x.col};--n:${x.ncol};${tone(L.c)}${live ? ';--p:' + pct + '%' : ''}" title="${esc(t.title)} · ${tm}">` +
      `<span class="cap" data-act="edit" aria-hidden="true">${ico(L.icon)}</span>` +
      `<div class="bt" data-act="edit" role="button" tabindex="0"><span class="ti">${esc(t.title)}</span><span class="tm">${tm}${steps}${t.priority === 'high' ? ' · High' : ''}${t.deadline && !o.done ? ' · ' + esc(dueText(t.deadline)) : ''}</span></div>` +
      `<button class="tick" data-act="tick" aria-label="${o.done ? 'Mark not done' : 'Mark done'}"><i>${I.check}</i></button>` +
      `<div class="rz" data-drag="resize" data-act="edit" title="Drag to change length"></div></div>`;
  }
  if (d === td) h += `<div class="now" id="nowl" style="top:${Y(nm)}px"><b>${V.fromMin(nm)}</b></div>`;
  h += '</div></div>' + dmodeBtn() + '</div>';
  if (S.dayList) { const k = h.indexOf('<div class="tlcol">'); h = h.slice(0, k) + '<div class="tlcol dlcol">' + dayListHTML(d, items, timed) + dmodeBtn() + '</div>'; if (!wide) return h + '</section>'; }
  const n = untimed.length + tray.length, left = untimed.concat(tray).filter(o => !o.done).length;
  h += `<aside class="uns${S.unsOpen ? ' open' : ''}" id="uns" data-keep>${wide ? deadlinesBlock() + lifeBlock() + habitsBlock(d) + routineChips(d) : ''}` +
    `<button class="uns-h" data-act="uns" aria-expanded="${S.unsOpen}"><h2>${d === td ? 'Unscheduled today' : 'Unscheduled'} <span class="n">${!n ? '' : left ? left : '<span class="alld">' + CHECK + 'all done</span>'}</span></h2>${I.chev}</button><div class="uns-b" data-keep>`;
  h += billRows(d) + extOn(d).filter(e => e.all).map(extRow).join('');
  if (!n && !billsOn(d).length) h += '<p class="empty">Nothing waiting. Tasks for this day without a time show up here.</p>';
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
   Daily habits sit at the top of Today until ticked, then tuck away. The first time Dingus opens each day,
   any habits not yet ticked pop up so they can be ticked straight away. */
function streaks(x, td) {
  const dd = x.doneDates || {};
  let cur = 0, d = dd[td] ? td : hPrev(x, td); // today not ticked yet doesn't break the streak; days it isn't due don't either
  while (dd[d]) { cur++; d = hPrev(x, d); }
  let best = 0, run = 0, prev = null;
  for (const k of Object.keys(dd).filter(k => dd[k] && k <= td && hDue(x, k)).sort()) { run = prev && hPrev(x, k) === prev ? run + 1 : 1; best = Math.max(best, run); prev = k; }
  return { cur, best };
}
const days = n => RUON ? n + ' ' + ruN(n, 'день', 'дня', 'дней') : n + ' day' + (n === 1 ? '' : 's');
function streakText(s) { return s.cur ? days(s.cur) + ' in a row · best ' + s.best : s.best ? 'Best ' + days(s.best) : 'New habit'; }
const habitList = () => [...S.habits.values()].sort((a, b) => (a.order || 0) - (b.order || 0));
const CHECK = '<svg class="i" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function habitRow(x, d, act) {
  const L = look({ title: x.name, color: x.color, icon: x.icon }), on = !!(x.doneDates || {})[d];
  return `<div class="row hrow${on ? ' done' : ''}" data-hid="${esc(x.id)}" style="${tone(L.c)}"><span class="cap">${ico(L.icon)}</span>` +
    `<span class="rt"><span class="ti">${esc(x.name)}</span><span class="meta"><span>${habitMeta(x)}</span></span></span>` +
    `<button class="tick" data-act="${act}" aria-label="${on ? 'Untick ' : 'Tick '}${esc(x.name)}"${d > todayStr() ? ' disabled' : ''}><i>${I.check}</i></button></div>`;
}
// Habits as one row of tap-to-tick chips (phone: under the week strip; laptop: top of the side panel).
function habitChips(d) {
  const list = habitsOn(d), open = list.filter(x => !hDone(x, d)), done = list.filter(x => hDone(x, d));
  const td = todayStr(), off = d > td ? ' disabled' : '';
  const chip = (x, on) => { const L = look({ title: x.name, color: x.color, icon: x.icon }), st = streaks(x, td);
    return `<button class="hb${on ? ' on' : ''}" data-act="habit" data-hid="${esc(x.id)}" style="${tone(L.c)}" aria-label="${on ? 'Untick ' : 'Tick '}${esc(x.name)}"${off}><span class="cap">${on ? CHECK : ico(L.icon)}</span><span class="hbt"><b translate="no">${esc(x.name)}</b><small>${hWk(x) ? esc(Math.min(7, wkCount(x, td)) + '/' + hWk(x) + ' this week') : st.cur ? '🔥 ' + days(st.cur) : st.best ? 'Best ' + days(st.best) : 'New'}</small></span></button>`; };
  let h = '<div class="hbs" role="group" aria-label="Habits">';
  h += open.map(x => chip(x, false)).join('');
  if (list.length && !open.length) h += `<span class="hdone">${CHECK}All habits done</span>`;
  if (done.length) h += S.hdOpen ? done.map(x => chip(x, true)).join('') + '<button class="hb mini" data-act="hd">Hide</button>' : `<button class="hb mini" data-act="hd" aria-label="Show ticked habits">${CHECK}${done.length}</button>`;
  h += S.hAdd ? '<span class="hadd"><input id="h-inline" placeholder="Daily habit, e.g. drink creatine" aria-label="Add a daily habit" enterkeyhint="done"><button class="pill" data-act="h-inline">Add</button></span>'
    : `<button class="hb mini hplus" data-act="h-new" aria-label="Add a daily habit">+${list.length ? '' : ' Daily habit'}</button>`;
  return h + '</div>';
}
function habitsBlock(d) {
  const list = habitsOn(d), done = list.filter(x => hDone(x, d)).length;
  return `<div class="hab"><div class="hab-h"><h2>Habits${list.length ? ` <span class="n">${done}/${list.length}</span>` : ''}</h2>${list.length ? '<button class="lnk" data-act="habits">Edit</button>' : ''}</div>${habitChips(d)}</div>`;
}
function toggleHabit(id, d, el) {
  const x0 = S.habits.get(id); if (!x0 || d > todayStr()) return;
  const x = clone(x0); x.doneDates = x.doneDates || {};
  const ticking = !x.doneDates[d];
  if (ticking) x.doneDates[d] = true; else delete x.doneDates[d];
  if (ticking && el) { el.classList.add('done', 'pop', 'leave'); setTimeout(() => putHabit(x), 200); } // tick, then slide away
  else putHabit(x);
}
function addHabitNamed(v, o = {}) { // o: { days:[1..7], rem:['07:00'] }
  v = (v || '').trim(); if (!v) return false;
  const m = v.match(WKRE), wk = m ? (m[1] ? +m[1] : m[2].toLowerCase() === 'once' ? 1 : 2) : 0; if (m && v.replace(WKRE, '').trim()) v = cap(v.replace(WKRE, '').trim());
  putHabit({ id: newId(), name: v, order: Date.now(), wk: wk > 0 && wk < 7 ? wk : 0, days: o.days || null, rem: o.rem || null });
  toast('Habit added: ' + v + ' · ' + (wk > 0 && wk < 7 ? (wk === 1 ? 'once' : wk + ' times') + ' a week' : o.days ? hDaysText(o.days) : 'every day'));
  return true;
}
function habitsSheetHTML() {
  let h = `<div class="sh-h"><h2 id="shTitle">Edit habits</h2>${xBtn}</div><p class="sub">Rename habits, choose how often, set reminders, or delete them. A habit “3 times a week” counts as done for the week once it’s ticked 3 times.</p>`;
  h += habitList().map(x => { const L = look({ title: x.name, color: x.color, icon: x.icon });
    return `<div class="row hrow" data-hid="${esc(x.id)}" style="${tone(L.c)}"><span class="cap">${ico(L.icon)}</span>` +
      `<input class="hin" data-hid="${esc(x.id)}" value="${esc(x.name)}" aria-label="Habit name">${habitFreqSel(x)}<button class="x" data-act="h-del" aria-label="Delete habit">${I.x}</button>${hDaysHTML(x)}${habitRemHTML(x)}</div>`; }).join('');
 h += '<div class="sub-in"><input id="h-new" placeholder="New habit, e.g. drink water, or gym 3 times a week" aria-label="New habit" enterkeyhint="done"><button class="btn" data-act="h-add">Add</button></div>';
  return h + '<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="close">Done</button></div>';
}
function addHabit() { const el = $('#h-new'); if (addHabitText(el && el.value, 'habits')) { renderSheet(); const n = $('#h-new'); if (n) n.focus(); } }
// The daily pop-up: today's unticked habits, once per day (remembered across devices)
function habitsTodayHTML() {
  const td = todayStr(), open = habitsOn(td).filter(x => !hDone(x, td));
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
  if (!habitsOn(td).some(x => !hDone(x, td))) return;
  S.settings.habitsPrompted = td; saveSettings();
  openSheet('habits-today');
}

/* ---------- focus timer (its own tab; a task is optional) ----------
   A session is { id, label, taskId, work, brk (minutes), startedAt, pausedAt, mode:"timer"|"flow", round, long }.
   Where it is (focus, break, done) is worked out from the clock, so it stays right if the phone sleeps and shows the
   same on every device. Copied from the popular timers: long breaks every 4 sessions and auto-start (Pomofocus),
   a stopwatch with a break sized to the work (the Flowtime technique), ambient sounds and tags (Forest), a daily goal
   and per-subject totals (YPT and study timers), a full-screen clock, and a countdown in the window title. */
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
const hm = m => RUON ? (m < 60 ? m + ' мин' : Math.floor(m / 60) + ' ч' + (m % 60 ? ' ' + (m % 60) + ' мин' : '')) : m < 60 ? m + ' min' : Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '');
const RING = 2 * Math.PI * 92;
const PRESETS = [[25, 5], [50, 10], [90, 20]];
const FSET = () => Object.assign({ focusLong: 15, focusEvery: 4, focusAuto: false, focusAwake: !NATIVE, /* on the phone the timer runs with the screen off */ focusNotify: false, focusGoal: 120, focusSound: 'off', focusVol: 0.4 }, S.settings);
function draft() {
  const easy = rdYes('focus') ? todayStr() : null; // shorter blocks, just for today (ready.js)
  if (S.fdraft && (S.fdraft.easy || null) !== easy) { S.fdraft.easy = easy; S.fdraft.work = rdWork(); }
  if (!S.fdraft) S.fdraft = { label: '', taskId: null, easy, work: rdWork(), brk: S.settings.focusBreak || 5, next: newId(), mode: S.settings.focusMode === 'flow' ? 'flow' : 'timer' };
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
   and then played by the browser's audio engine with no timers, so it keeps sounding smooth when Dingus is in the background. */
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
/* ---------- resting: nothing runs when nobody is using Dingus ----------
   beat() is setInterval that stops while Dingus is off screen, unless a running timer or a sound needs it
   (Android keeps the page alive in the background, so plain timers there would go on for hours). */
const BEATS = [];
let USED = Date.now(); // the last touch, click, scroll or key press
function beat(fn, ms, need) { // need(): true if this one must also run off screen
  const b = { fn, ms, need, id: 0 }; BEATS.push(b); if (!document.hidden) b.id = setInterval(fn, ms);
}
function focusLive() { // a focus session that is really going: not paused, not finished more than 5 minutes ago, not a stopwatch left on for over 4 hours
  const f = S.focus, st = fstate(f);
  if (!f || f.pausedAt) return false;
  return st.flow ? st.done < 4 * 3600e3 : Date.now() < f.startedAt + (f.work + f.brk + 5) * 60000;
}
const offScreenWork = () => !!(S.ssnd || focusLive() || (S.glive && S.glive.re)); // sleep sounds, the focus timer, a gym rest timer
function beatSync() {
  const busy = !document.hidden || offScreenWork();
  if (!busy && BEATS.some(b => b.id) && typeof keepSync === 'function') keepSync(); // take the "keeps running" notification down before stopping
  for (const b of BEATS) {
    const run = busy || !!(b.need && b.need());
    if (run && !b.id) b.id = setInterval(b.fn, b.ms); else if (!run && b.id) { clearInterval(b.id); b.id = 0; }
  }
}
// Left on screen but not touched for a minute, or another window is in front: the endless little animations hold still until you're back
function calmSync() { document.documentElement.classList.toggle('calm', Date.now() - USED > 60000 || (!NATIVE && !document.hasFocus())); }
['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchmove'].forEach(t => document.addEventListener(t, () => {
  USED = Date.now(); if (document.documentElement.classList.contains('calm')) calmSync();
}, { capture: true, passive: true }));
window.addEventListener('focus', () => { USED = Date.now(); calmSync(); });
window.addEventListener('blur', calmSync);
/* keep the screen on while a session or a workout runs (Wake Lock). One request at a time: two at once would leave
   one that nothing ever lets go of, and the screen would stay on for as long as Dingus is open. */
let wake = null, wakeBusy = false;
function wakeWant() {
  if (document.visibilityState !== 'visible') return false;
  const st = fstate(S.focus);
  return !!(FSET().focusAwake && st && st.phase !== 'done' && focusLive()) || lifeAwake() || bedAwake(); // a workout keeps the screen on too, and the bedside clock if you asked
}
async function wakeSync() {
  if (wakeBusy || !navigator.wakeLock || wakeWant() === !!wake) return;
  wakeBusy = true;
  try {
    if (wake) { const w = wake; wake = null; await w.release(); }
    else {
      const w = await navigator.wakeLock.request('screen');
      if (w.released) return;
      wake = w; w.addEventListener('release', () => { if (wake === w) wake = null; });
    }
  } catch (_) {} finally { wakeBusy = false; }
  if (wake && !wakeWant()) wakeSync(); // it ended while the phone was answering
}
document.addEventListener('visibilitychange', () => { wakeSync(); });
function notify(title, body) {
  if (!FSET().focusNotify || !('Notification' in window) || Notification.permission !== 'granted' || document.visibilityState === 'visible') return;
  const opts = { body: trS(body), icon: 'icon-192.png', badge: 'icon-192.png', tag: 'vasek-focus' }; title = trS(title);
  try { if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.ready.then(r => r.showNotification(title, opts)).catch(() => {}); else new Notification(title, opts); } catch (_) {}
}
/* ---------- focus creatures ----------
   Forest grows a tree while you focus; Dingus raises a creature instead: a chonky cat with something odd about it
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
  if (has('hat')) top += `<g class="tr thatt"><path d="M47 47L60 13l13 34z" fill="#FF6FA8"/><path d="M51 37h18M55 27h10" stroke="#FFD25A" stroke-width="2.5"/><circle cx="60" cy="13" r="4.5" fill="#FFD25A"/></g>`;
  const eyePair = b.open
    ? `<circle cx="47" cy="66" r="6" fill="#FFF8EE"/><circle cx="73" cy="66" r="6" fill="#FFF8EE"/><ellipse cx="47" cy="66.5" rx="2.2" ry="4.6" fill="${eye}"/><ellipse cx="73" cy="66.5" rx="2.2" ry="4.6" fill="${eye}"/>`
    : `<path d="M41 67q6-6 12 0M67 67q6-6 12 0" fill="none" stroke="${dark ? eye : ink}" stroke-width="3" stroke-linecap="round"/>`;
  face += '<g class="ey">' + eyePair + '</g>';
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
    `<path id="fring" class="wav${running ? ' go' : ''}" d="${wavePath(0, running ? WAVE.amp : 0)}" pathLength="100" fill="none" stroke="var(--tc)" stroke-width="10" stroke-linecap="round" stroke-dasharray="100 100" stroke-dashoffset="${(100 * (1 - frac)).toFixed(2)}"/></svg>` +
    `<div class="tt"><div class="bw${bstate(st)}" id="bw" style="--g:${bgrow(st).toFixed(3)};--k:${knitK(st).toFixed(3)}">${beastSVG(beastOf(f ? f.id : d.next))}${KNIT}${f ? '' : '<i class="zz">z<b>z</b></i>'}</div><span id="ftime" class="num">${time}</span><small id="fmode">${mode}</small></div></div>`;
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
    if (!flow) h += rdBox('focus');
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
  h += `<p class="bname">${f ? (st.phase === 'work' ? 'Growing: ' : 'Raised: ') : 'Up next: '}<b translate="no">${esc(bn.name)}</b>${short ? '<br><span class="muted">Creatures only move into your den after 10+ minutes of focus.</span>' : ''}</p>`;
  const s = focusStats(), goal = o.focusGoal || 0, pct = goal ? Math.min(100, Math.round(s.mins / goal * 100)) : 0;
  h += `<div class="fstats"><div><b class="num">${s.n}</b><span>${s.n === 1 ? 'session' : 'sessions'} today</span></div><div><b class="num">${hm(s.mins)}</b><span>focused today</span></div><div><b class="num">${hm(s.week)}</b><span>this week</span></div></div>`;
  if (goal) h += `<div class="fgoal"><div class="fg-h"><span>Daily goal</span><b>${hm(s.mins)} of ${hm(goal)}${pct >= 100 ? ' ✓' : ''}</b></div><div class="fg-bar"><i style="transform:scaleX(${pct / 100})"></i></div></div>`;
  const mx = Math.max(30, ...s.days.map(x => x.m)), td = todayStr();
  h += `<div class="fweek"><div class="fw-b">${s.days.map(x => `<div class="fwd${x.d === td ? ' td' : ''}${x.d > td ? ' fut' : ''}" title="${V.fmtDay(x.d)}: ${hm(x.m)}"><i style="height:${Math.round(x.m / mx * 100)}%"></i><span>${V.DAY_SHORT[V.weekday(x.d)][0]}</span></div>`).join('')}</div>` +
    (s.by.length ? `<div class="fw-t">${s.by.map(([k, m]) => `<span><b>${esc(k)}</b> ${hm(m)}</span>`).join('')}</div>` : '') + '</div>';
  h += focusPathHTML() + `<div class="fopts"><button class="btn" data-act="fo-opts">Timer settings</button></div>`;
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
    sw('fs-awake', o.focusAwake, 'Keep the screen on', NATIVE ? 'The timer works with the screen off too. If this is on, phone time apps count the whole session as time on Dingus.' : 'While a session runs and Dingus is open.') +
    sw('fs-notify', o.focusNotify && perm === 'granted', 'Notify me when focus or a break ends', perm === 'denied' ? 'Notifications are blocked for Dingus in your browser settings.' : perm === 'unsupported' ? 'This browser can’t show notifications.' : 'Shows when Dingus is open but in the background, e.g. on the laptop.') + '</div>' +
    `<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="close">Done</button></div>`;
}
// how big the creature is: it starts as a sleepy bean and reaches full size when the focus part ends
function bgrow(st) { return !st ? 0.62 : st.phase === 'work' ? 0.55 + 0.45 * Math.min(1, st.done / (st.flow ? LAP : st.total)) : 1; }
function bstate(st) { const g = bgrow(st); return (g >= 0.78 ? ' grown' : '') + (st && st.phase !== 'work' ? ' yawn' : '') + (!st ? ' idle' : '') + (st && st.phase === 'work' ? ' knit' + (S.focus && S.focus.pausedAt ? ' held' : '') : ''); }
const knitK = st => !st ? 0 : st.phase !== 'work' ? 1 : Math.min(1, st.done / (st.flow ? LAP : st.total));
// Knitting, drawn over the creature (same 120×124 drawing space): two needles that click, a yarn ball that turns, a scarf that grows
const KNIT = '<svg class="knit" viewBox="0 0 120 124" aria-hidden="true"><path class="yarn" d="M93 106C84 100 74 99 63 96" fill="none" stroke="var(--tc)" stroke-width="1.6" stroke-linecap="round"/>' +
  '<g class="ball"><circle cx="100" cy="108" r="9" fill="var(--tc)"/><path d="M93 104q7 2 13 9M92 109q8-1 15 4M96 100q4 6 4 17" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="1.2"/></g>' +
  '<g class="scarf"><path d="M53 96h14v27H53z" fill="var(--tc)"/><path d="M53 101h14M53 107h14M53 113h14M53 119h14" stroke="rgba(255,255,255,.55)" stroke-width="2.2"/></g>' +
  '<g class="nd nd1"><path d="M37 79L71 102" stroke="#6B4226" stroke-width="3.2" stroke-linecap="round"/><circle cx="37" cy="79" r="3.2" fill="#FFD25A"/></g>' +
  '<g class="nd nd2"><path d="M83 79L49 102" stroke="#6B4226" stroke-width="3.2" stroke-linecap="round"/><circle cx="83" cy="79" r="3.2" fill="#FFD25A"/></g></svg>';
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
    if (tm) rollTo(tm, mmss(st.flow ? st.done : st.left), 300);
    if (rg) { rg.setAttribute('stroke-dashoffset', (100 * (1 - (st.flow ? (st.done % LAP) / LAP : st.left / st.total))).toFixed(2)); if (rg.classList.contains('go') === !!f.pausedAt) { rg.classList.toggle('go', !f.pausedAt); rg.setAttribute('d', wavePath(0, f.pausedAt ? 0 : WAVE.amp)); } }
    const bw = $('#bw'); if (bw) { bw.style.setProperty('--g', bgrow(st).toFixed(3)); bw.style.setProperty('--k', knitK(st).toFixed(3)); bw.className = 'bw' + bstate(st); }
  }
  // countdown in the window title (laptop taskbar), like most web timers
  const ttl = st && st.phase !== 'done' ? `${mmss(st.flow ? st.done : st.left)} ${st.flow ? 'Stopwatch' : st.phase === 'work' ? 'Focus' : 'Break'}${f.pausedAt ? ' (paused)' : ''} · Dingus` : 'Dingus';
  if (document.title !== ttl) document.title = ttl;
  soundSync(); wakeSync(); beatSync();
  if (!bar) return;
  if (!st || onView) { if (!lifeBar(bar)) bar.hidden = true; return; }
  bar.dataset.act = 'focus-show';
  const t = S.tasks.get(f.taskId), L = look(t || { title: f.label || 'study' }), col = st.phase === 'work' ? L.c : COLORS.mint;
  bar.hidden = false; bar.setAttribute('style', tone(col));
  bar.innerHTML = `<span class="fdot" aria-hidden="true"></span><b>${st.flow ? 'Stopwatch' : st.phase === 'work' ? 'Focus' : st.phase === 'break' ? 'Break' : 'Focus done'}</b><span class="ft">${esc(f.label || '')}</span>` +
    `<span class="num">${st.phase === 'done' ? '' : mmss(st.flow ? st.done : st.left) + (f.pausedAt ? ' · paused' : '')}</span>`;
}
function goalCheck() {
  const g = FSET().focusGoal, s = focusStats(), td = todayStr();
  if (g && s.mins >= g && S.settings.goalHit !== td) { S.settings.goalHit = td; saveSettings(); setTimeout(() => toast('Daily focus goal reached: ' + hm(s.mins) + ' today.'), 2500); }
}
beat(fUpdate, 1000);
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
    if (k !== 'work' || !d.easy) { S.settings[k === 'work' ? 'focusWork' : 'focusBreak'] = d[k]; saveSettings(); } // on an easier day, the usual length stays as it was
  }
  if (a === 'fo-preset') { d.work = +b.dataset.w; d.brk = +b.dataset.b; if (!d.easy) S.settings.focusWork = d.work; S.settings.focusBreak = d.brk; saveSettings(); }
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
      `<span class="sdw">${V.DAY_SHORT[i + 1].slice(0, 1)}</span><span class="sdn">${+d.slice(8)}</span><span class="sdots">${dots}</span></button>`;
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
    const xe = extOn(d), bl = billRows(d);
    h += items.length || dues.length || xe.length || bl ? bl + xe.map(extRow).join('') + items.map(o => rowHTML(o)).join('') + dues.map(t => rowHTML(occ(t, null), { tag: 'Deadline' })).join('') : '<p class="empty">Nothing planned</p>';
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
  let h = '<section class="month" data-keep><div class="mgrid">' + [1, 2, 3, 4, 5, 6, 7].map(i => V.DAY_SHORT[i].slice(0, 1)).map(x => `<div class="mh">${x}</div>`).join('');
  for (let i = 0; i < weeks * 7; i++) {
    const d = V.addDays(start, i), items = itemsOn(d), open = items.filter(o => !o.done).length;
    const ct = !items.length ? '<span class="ct none"></span>' : open ? `<span class="ct">${open}</span>` : `<span class="ct all">${I.ok}</span>`;
    const md = '<span class="mdots">' + extOn(d).slice(0, 2).map(e => `<i class="xd" style="background:${COLORS[e.c]}"></i>`).join('') + items.filter(o => !o.done).slice(0, 4 - Math.min(2, extOn(d).length)).map(o => `<i style="background:${look(o.t).c}"></i>`).join('') + '</span>';
    const due = [...S.tasks.values()].some(t => t.deadline === d && !t.done && !t.repeat);
    const lbl = `${V.fmtDay(d)}: ${items.length ? open + ' to do, ' + (items.length - open) + ' done' : 'no tasks'}${due ? ', a deadline' : ''}${billLabel(d)}`;
    h += `<button class="mc${d.slice(0, 7) !== S.month ? ' out' : ''}${d === td ? ' today' : ''}${d < td ? ' past' : ''}" data-act="openday" data-d="${d}" aria-label="${lbl}"><span class="dn">${+d.slice(8)}</span>${ct}${md}${billMark(d)}${due ? `<span class="mdue">${I.due}</span>` : ''}</button>`;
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
    const st = focusStats(); h1 = 'Focus'; sub = st.n ? T2(`${st.n} session${st.n > 1 ? 's' : ''} · ${hm(st.mins)} today`, `${st.n} ${ruN(st.n, 'сеанс', 'сеанса', 'сеансов')} · ${hm(st.mins)} сегодня`) : 'No sessions yet today'; here = true; jl = '';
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
  const bk = $('#back'); if (bk) { bk.hidden = !(S.view === 'life' && S.life && !navTabs().includes(S.life)); $('.top').classList.toggle('subv', !bk.hidden); }
  const pg = $('#prog'); pg.innerHTML = '';
  if (S.view === 'day') {
    const items = itemsOn(S.day), n = items.length, k = items.filter(o => o.done).length;
    if (n) {
      const C = 2 * Math.PI * 6.5;
      pg.innerHTML = `<span class="pgi" title="${k} of ${n} done"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="none" stroke="var(--s3)" stroke-width="3"/><circle cx="8" cy="8" r="6.5" fill="none" stroke="var(--acc)" stroke-width="3" stroke-linecap="round" stroke-dasharray="${(C * k / n).toFixed(1)} ${C.toFixed(1)}"/></svg>${k}${isWide() ? ' of ' : '/'}${n}${isWide() ? ' done' : ''}</span>`;
    }
    const e = S.day === td && eta();
    if (e) pg.innerHTML += `<span class="eta" title="Time left on today's tasks, and roughly when you'll finish">${I.clock}${isWide() ? hm(e.left) + ' left, finish around ' : '~'}${e.fin >= 1440 ? 'after midnight' : V.fromMin(e.fin)}</span>`;
  }
  const j = $('#jump'), sm = !isWide(); j.hidden = here; j.classList.toggle('sq', sm); j.setAttribute('aria-label', jl || 'Today');
  const jh = sm ? JCAL(+td.slice(8)) : esc(jl); if (j.dataset.k !== jh) { j.dataset.k = jh; j.innerHTML = jh; } // on the phone: a small calendar with today's date, so the title has room
  navSync(); const ct = curTab();
  document.querySelectorAll('[data-act=tab]').forEach(b => {
    if (b.dataset.v === ct) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  tabInd();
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
  else if (S.view === 'day' && $('#tlwrap')) $('#tlwrap').scrollTop = initialScroll();
  S.lastKey = key;
  const nd = main.querySelector('details.nd:not(.hd)');
  if (nd && !nd.classList.contains('hd')) nd.addEventListener('toggle', () => { S.ndOpen = nd.open; try { localStorage.setItem('vasek.nd', nd.open ? '1' : '0'); } catch (_) {} });
  const hd = main.querySelector('details.hd'); if (hd) hd.addEventListener('toggle', () => { S.hdOpen = hd.open; });
  fUpdate(); remindSync(); rollAfter(); requestAnimationFrame(fitText); navNote(); extraAfter(); // fit after the Russian translation has run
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
  if (q && q.bill) return billPreview(q, pv);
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
  const r = !q.event && !q.repeat && routineFor(q.title), L = r ? look({ title: r.name, color: r.color, icon: r.icon }) : look({ title: q.title });
  if (r && !q.start && r.start && (q.date || !q.week)) chips[1] = [I.clock, r.start + (r.duration ? ' · ' + V.fmtDur(r.duration) : ''), false];
  if (r && !q.date && !q.week) chips[0] = [I.cal, 'Today', false];
  if (q.event) { chips.pop(); chips[1] = [I.clock, q.start ? q.start + '–' + V.fromMin(Math.min(1439, V.toMin(q.start) + (q.duration || 60))) : 'All day', !q.start]; }
  const bell = q.title ? remLine(newTask(fromParse(q))) : ''; // when it will remind you, before you press Add
  pv.innerHTML = (r ? `<p class="rnote">${I.list}Your routine · ${esc(plural(r.steps.length, 'step'))}: ${esc(r.steps.map(x => x.text).join(', '))}</p>` : '') + `<div class="pv-h"><span class="cap" style="${tone(L.c)}">${ico(L.icon)}</span><b class="${q.title ? '' : 'empty-t'}">${q.title ? esc(r ? r.name : q.title) : q.event ? 'Type a name for the event' : 'Type a name for the task'}</b></div><div class="chips">` +
    chips.map(([ic, l, dim]) => `<button type="button" class="chip${dim ? ' dim' : ''}" data-act="qaedit">${ic}<span>${esc(l)}</span></button>`).join('') +
    '</div>' + (q.repeat && q.repeat.type === 'daily' && !q.start && q.title ? '<button type="button" class="chip mkh" data-act="qa-habit">' + CHECK + 'Make it a daily habit instead</button>' : '') + (q.event ? '' : lifeTaskChip(q) + billChip(q)) + (bell ? `<p class="pv-rem">${BELL}<span>${bell}</span></p>` : '') + '<p>Tap a detail to change it, or press Add.</p>';
  pv.hidden = false;
}
function clearQA() { $('#qain').value = ''; S.qa = null; renderPreview(); }
function fromParse(q) {
  if (q.event) return { title: q.title, notes: '', date: q.date || todayStr(), week: null, start: q.start, duration: q.start ? q.duration || 60 : null, repeat: q.repeat, priority: 'medium', subtasks: [], deadline: null, evening: false, kind: 'event' };
  const r = routineFor(q.title);
  if (r && !q.repeat) { const t = routineTask(r, q.date || (q.week ? null : todayStr()), { start: q.start || undefined, duration: q.duration, priority: q.priority }); if (q.week) { t.date = null; t.week = q.week; t.start = null; } t.deadline = q.deadline || null; t.evening = !!q.evening && !t.start; return t; }
  return { title: q.title, notes: '', date: q.date, week: q.week, start: q.start, duration: q.duration, repeat: q.repeat, priority: q.priority, subtasks: [], deadline: q.deadline || null, evening: !!q.evening };
}
function newTask(fields) {
  return Object.assign({ id: newId(), createdAt: Date.now(), done: false, doneAt: null, doneDates: {}, overrides: {}, subtasks: [], notes: '' }, fields);
}

/* ---------- sheets ---------- */
function openSheet(kind) {
  sheetHi(); S.sheet = kind; $('#scrim').hidden = false; $('#sheet').scrollTop = 0; renderSheet(); fUpdate();
  if (kind === 'form' && F && !F.title) setTimeout(() => { const el = $('#f-title'); if (el) el.focus(); }, 60);
  if (kind === 'form') SHF0 = JSON.stringify(F);
}
function closeSheet() {
  const was = S.sheet;
  S.sheet = null; F = null; R = null; S.rvPick = null; lifeClose(was);
  sheetBye(); $('#scrim').hidden = true; $('#sheet').innerHTML = '';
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
    : S.sheet === 'text' ? textHTML() : S.sheet === 'import' ? importHTML() : S.sheet === 'hedit' ? heditHTML() : S.sheet === 'wrev' ? wrHTML() : (lockSheet(S.sheet) ?? readySheet(S.sheet) ?? bodySheet(S.sheet) ?? remSheet(S.sheet) ?? stopSheet(S.sheet) ?? sleepSheet(S.sheet) ?? plusSheet(S.sheet) ?? lifeSheet(S.sheet));
  sh.scrollTop = top;
}
const xBtn = '<button class="ib" data-act="close" aria-label="Close">' + I.x + '</button>';
function calHTML(ym, sel, act) {
  const [y, m] = ym.split('-').map(Number), first = ym + '-01', start = V.mondayOf(first), td = todayStr();
  const weeks = Math.ceil((V.weekday(first) - 1 + V.dim(y, m)) / 7);
  const prev = m === 1 ? (y - 1) + '-12' : y + '-' + V.pad(m - 1), next = m === 12 ? (y + 1) + '-01' : y + '-' + V.pad(m + 1);
  let h = `<div class="cal"><div class="cal-h"><button class="ib" data-act="calnav" data-ym="${prev}" aria-label="Previous month">${I.left}</button><span>${V.MONTH_LONG[m - 1]} ${y}</span>` +
    `<button class="ib" data-act="calnav" data-ym="${next}" aria-label="Next month">${I.chev}</button></div><div class="cal-g">` + [1, 2, 3, 4, 5, 6, 7].map(i => V.DAY_SHORT[i].slice(0, 1)).map(x => `<span>${x}</span>`).join('');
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
    color: okCol(t.color), icon: okIco(t.icon),
    kind: t.kind === 'event' ? 'event' : null, nq: t.nq || null,
    deadline: t.deadline || null, evening: !!t.evening && !t.start, dlCal: false, dlYm: (t.deadline || base).slice(0, 7),
  };
  openSheet('form');
}
function formHTML() {
  const f = F, td = todayStr(), seg = (act, v, l, on) => `<button data-act="${act}" data-v="${v}" aria-pressed="${on}">${esc(l)}</button>`;
  const ev = f.kind === 'event';
  let h = `<div class="sh-h"><h2 id="shTitle">${ev ? f.id ? 'Edit event' : 'New event' : f.id ? 'Edit task' : 'New task'}</h2>${f.id && !ev ? `<button class="pill fbtn" data-act="focus-open">${PLAY}Focus</button>` : ''}${xBtn}</div>`;
  h += `<div class="fld"><input class="tin" id="f-title" placeholder="What do you want to do?" value="${esc(f.title)}" aria-label="Task name" enterkeyhint="done">${billFormBtn(f)}</div>`;
  h += `<div class="fld fkind"><div class="seg">${seg('f-kind', 'task', 'Task', !ev)}${seg('f-kind', 'event', 'Event', ev)}</div><p class="note-s">${ev ? 'An event starts and ends by itself. There’s nothing to tick, and it’s never overdue.' : 'A task gets ticked off. If you miss it, Dingus asks about it the next morning.'}</p></div>`;
  h += `<div class="fld"><span class="lb">When</span><div class="seg">${ev ? '' : seg('f-when', 'date', 'On a day', f.when === 'date') + seg('f-when', 'week', f.when === 'week' ? whenLabel(null, f.week) : whenLabel(null, trayWeek()), f.when === 'week') + seg('f-when', 'none', 'No date', f.when === 'none')}</div>`;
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
    h += `<div class="line"><div class="seg">${seg('f-timed', '0', ev ? 'All day' : 'Any time', !f.timed && !f.evening)}${ev ? '' : seg('f-timed', 'e', 'This evening', !f.timed && f.evening)}${seg('f-timed', '1', 'At a time', f.timed)}</div>` +
      (f.timed ? `<span class="line"><select class="sel num" id="f-h" aria-label="Hour">${hours}</select><b>:</b><select class="sel num" id="f-m" aria-label="Minutes">${mins}</select></span>` : '') + '</div>';
  } else h += '<p class="note-s" style="margin:0 0 6px">Choose “On a day” to give it a time or make it repeat.</p>';
  const durs = [15, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300, 360, 480];
  if (f.duration && !durs.includes(f.duration)) durs.push(f.duration), durs.sort((a, b) => a - b);
  h += `<div class="line" style="margin-top:10px"><label for="f-dur" style="color:var(--mut);font-size:14px;min-width:52px">Length</label><select class="sel" id="f-dur"><option value="">Not set</option>` +
    durs.map(n => `<option value="${n}"${n === f.duration ? ' selected' : ''}>${V.fmtDur(n)}</option>`).join('') + '</select>' + (f.when === 'date' && f.timed && f.duration ? `<span class="muted num">Ends ${V.fromMin((V.toMin(f.start) + f.duration) % 1440)}</span>` : '') + '</div>' + remFormHTML(f) + '</div>';
  // deadline
  if (!ev) h += `<div class="fld"><span class="lb">Deadline</span><div class="line"><div class="seg">${seg('f-dl', 'none', 'None', !f.deadline)}</div>` +
    `<button class="datebtn${f.deadline ? ' on' : ''}" data-act="f-dl" data-v="pick" aria-expanded="${f.dlCal}">${I.due}<span>${f.deadline ? esc(V.fmtDay(f.deadline)) : 'Pick a date'}</span></button></div>`;
  if (!ev && f.dlCal) h += calHTML(f.dlYm, f.deadline, 'f-dlpick').replace(/data-act="calnav"/g, 'data-act="dlnav"');
  if (!ev) h += `<p class="note-s">${f.deadline ? esc(dueText(f.deadline)) + '. ' : ''}A deadline counts down on Today, separate from the day you plan to do it.</p></div>`;
  // repeat
  if (f.when === 'date') {
    const wd = V.weekday(f.date), dom = +f.date.slice(8), cur = f.repeat ? f.repeat.type : 'none';
    const opts = [['none', "Doesn't repeat"], ['daily', 'Every day'], ['weekly', 'Every week on ' + V.DAY_LONG[wd]], ['weekdays', 'On chosen weekdays'], ['monthly', 'Every month on the ' + V.ordinal(dom)]];
    h += `<div class="fld"><label for="f-rep">Repeat</label><select class="sel" id="f-rep">${opts.map(([v, l]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
    if (cur === 'weekdays') h += '<div class="wdays">' + [1, 2, 3, 4, 5, 6, 7].map(i => `<button data-act="f-wd" data-v="${i}" aria-pressed="${f.repeat.days.includes(i)}" aria-label="${V.DAY_LONG[i]}">${V.DAY_SHORT[i].slice(0, 1)}</button>`).join('') + '</div>';
    if (f.id && f.repeat) h += '<p class="note-s">Changes here apply to every repeat.</p>';
    h += '</div>';
  }
  h += colIcoHTML(f);
  if (f.when === 'date' && f.timed) {
    h += '<div class="fld"><span class="lb">Phone reminder</span><div class="line">' +
      `<a class="btn gcal" data-act="gcal" href="${esc(gcalUrl(formTask()))}" target="_blank" rel="noopener">${I.cal}Add to Google Calendar</a>` +
      '<button class="btn" data-act="ics">Calendar file (.ics)</button></div>' +
      `<p class="note-s">Google Calendar then reminds you on your phone, even when Dingus is closed.${f.repeat ? ' The repeat is added too.' : ''}</p></div>`;
  }
  if (!ev) h += `<div class="fld"><span class="lb">Priority</span><div class="seg pr">${['high', 'medium', 'low'].map(p => seg('f-pr', p, cap(p), f.priority === p)).join('')}</div></div>`;
  if (!ev) h += '<div class="fld subs"><span class="lb">Subtasks</span>' + f.subtasks.map((s, i) =>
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
  const old = f.id && taskById(f.id), ev = f.kind === 'event';
  const t = old ? clone(old) : newTask({});
  if (f.id) t.id = f.id;
  let rep = null;
  rep = formRepeat(f);
  Object.assign(t, {
    title, notes: f.notes.trim(), priority: f.priority, subtasks: f.subtasks, kind: ev ? 'event' : null, nq: f.nq || null,
    date: f.when === 'date' ? f.date : null, week: f.when === 'week' ? f.week : null,
    start: f.when === 'date' && f.timed ? f.start : null, duration: f.duration || (ev && f.timed ? 60 : null), repeat: rep,
    color: f.color || null, icon: f.icon || null,
    deadline: ev ? null : f.deadline || null, evening: !!(!ev && f.evening && !f.timed && f.when === 'date'),
  });
  putTask(t);
  const wasQA = f.fromQA;
  closeSheet();
  if (wasQA) clearQA();
  if (nqAsk(t)) return; // its reminder falls in your sleep hours: ask what to do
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
  const c = calTimes(t), q = new URLSearchParams({ action: 'TEMPLATE', text: t.title, dates: c.s + '/' + c.e, ctz: TZ, details: (t.notes ? t.notes + '\n\n' : '') + 'From Dingus' });
  const rr = rrule(t); if (rr) q.set('recur', rr);
  return 'https://calendar.google.com/calendar/render?' + q.toString();
}
function icsFor(t) {
  const c = calTimes(t), e = x => String(x).replace(/\\/g, '\\\\').replace(/[;,]/g, m => '\\' + m).replace(/\r?\n/g, '\\n');
  const now = new Date(), utc = now.getUTCFullYear() + V.pad(now.getUTCMonth() + 1) + V.pad(now.getUTCDate()) + 'T' + V.pad(now.getUTCHours()) + V.pad(now.getUTCMinutes()) + '00Z';
  const lead = Math.max(5, S.settings.remindLead || 10), rr = rrule(t);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dingus//Planner//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', 'UID:' + t.id + '@vasek', 'DTSTAMP:' + utc,
    'DTSTART;TZID=' + TZ + ':' + c.s, 'DTEND;TZID=' + TZ + ':' + c.e, 'SUMMARY:' + e(t.title)].concat(t.notes ? ['DESCRIPTION:' + e(t.notes)] : [], rr ? [rr] : [],
    ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + e(t.title), 'TRIGGER:-PT' + lead + 'M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR']).join('\r\n') + '\r\n';
}
const fileName = s => (s || 'task').replace(/[^\p{L}\p{N} _.-]+/gu, '').trim().slice(0, 60) || 'task';
// Save a file through the artifact's downloads; if this app can't save files, show the text with a Copy button instead
async function saveFile(filename, data, label) {
  const dl = store.dl;
  if (NATIVE) { // in the phone app: into the phone's Downloads folder (phone apps from before 24/12/2026 show the text to copy instead)
    try { await nat('saveFile', { name: filename, text: data }); toast(T2('Saved in your phone’s Downloads folder', 'Сохранено в папке «Загрузки»')); return; } catch (_) {}
  } else if (dl) {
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
    `<p class="sub">This app can't save files here, so here's the content instead. Tap Copy, or open Dingus on your laptop to download ${esc(o.filename || 'it')}.</p>` +
    `<textarea class="tin mono" id="t-out" rows="10" readonly>${esc(o.data || '')}</textarea>` +
    '<div class="sh-f"><span class="sp"></span><button class="btn" data-act="close">Close</button><button class="btn pri" data-act="t-copy">Copy</button></div>';
}

/* ---------- in-app reminders (while Dingus is open) ---------- */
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
function remindLoose() { // on the laptop: things with a day but no time, once, at the time you chose
  if (NATIVE || !S.loaded || document.hidden) return;
  const now = Date.now(); if (!S.remSeen) { S.remSeen = now; return; }
  const L = taskRems(S.remSeen).filter(x => x.at <= now && !x.timed); S.remSeen = now;
  if (L.length) toast(L.length === 1 ? L[0].title + ' · ' + trS(L[0].text) : T2(plural(L.length, 'thing') + ' for today', 'На сегодня: ' + L.length), () => go('day', todayStr()), 'Show');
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
beat(() => { checkReminders(); remindLoose(); }, 15000, () => !NATIVE); // on the laptop they still come while another window or tab is in front

/* ---------- backup: export all / import ---------- */
const plural = (n, w) => RUON && RUW[w] ? n + ' ' + ruN(n, ...RUW[w]) : n + ' ' + w + (n === 1 ? '' : 's');
const okId = id => typeof id === 'string' && /^[A-Za-z0-9_.~:@+-]{1,120}$/.test(id) ? id : newId();
function readBackup(text) {
  let d; try { d = JSON.parse(text); } catch (_) { return toast("That file isn't a Dingus backup."); }
  if (!d || d.app !== 'vasek' || !(Array.isArray(d.tasks) || isObj(d.docs))) return toast("That file isn't a Dingus backup.");
  S.imp = d; S.impCode = ''; openSheet('import');
}
function importHTML() {
  const d = S.imp || {}, when = d.exportedAt ? new Date(d.exportedAt) : null;
  return `<div class="sh-h"><h2 id="shTitle">Import backup</h2>${xBtn}</div>` +
    `<p class="sub">Found ${plural(bkCount(d, 'tasks'), 'task')} and ${plural(bkCount(d, 'habits'), 'habit')}${when && !isNaN(when) ? ', saved on ' + esc(V.ddmm(V.ymd(when)) + '/' + V.ymd(when).slice(0, 4)) : ''}.</p>` +
    (bkAreas(d).length ? `<p class="sub">${T2('Also: ', 'Ещё: ')}${esc(bkAreas(d).join(', '))}.</p>` : '') +
    '<p class="note-s">Everything in the backup is put back. Tasks and habits in both places are replaced by the backup copy. Anything you added since stays, and nothing is deleted.</p>' + impLockHTML(d) +
    `<div class="sh-f"><span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="imp-go">Import</button></div>`;
}
async function importGo() {
  const d = S.imp; if (!d || !await impCodeOK(d)) return; closeSheet();
  if (isObj(d.docs) && store.db) return bkRestore(d); // a full backup (from 24/12/2026 on); older files carry on below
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
  if (d.settings) { if (d.settings.theme) applyTheme(d.settings.theme); for (const k of ['reviewTime', 'focusWork', 'focusBreak', 'remindLead', 'dayStart', 'dayEnd', 'theme', 'focusLong', 'focusEvery', 'focusAuto', 'focusAwake', 'focusGoal', 'focusSound', 'focusVol', 'focusMode', 'sleep', 'home', 'areas', 'comp', 'remDay']) if (d.settings[k] != null) S.settings[k] = d.settings[k]; saveSettings(); }
  if (d.focusLog && typeof d.focusLog === 'object') { const days = Object.assign({}, d.focusLog, (S.flog && S.flog.days) || {}), tags = Object.assign({}, d.focusTags || {}, (S.flog && S.flog.tags) || {}); S.flog = { days, tags }; if (store.flog) queue('flog', () => store.flog.set({ days, tags })); }
  lifeImport(d.life);
  if (d.me && typeof d.me === 'object') saveMe({ days: d.me.days || {}, weeks: d.me.weeks || {}, cd: d.me.cd || {} });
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
    `<div class="fld"><label for="s-rem">${NATIVE ? 'Reminders for things with a time' : 'Reminder while Dingus is open'}</label><select class="sel" id="s-rem">${[[-1, 'Off'], [0, 'At the start time'], [5, '5 min before'], [10, '10 min before'], [15, '15 min before'], [30, '30 min before']].map(([v, l]) => `<option value="${v}"${v === (S.settings.remindLead ?? 10) ? ' selected' : ''}>${l}</option>`).join('')}</select>` +
    (NATIVE ? '<p class="note-s">Sent as phone notifications, even when Dingus is closed.</p></div>' : '<p class="note-s">For a reminder when Dingus is closed, use the Dingus app on your phone, or open a task with a time and tap Add to Google Calendar.</p></div>') +
    remSetHTML() + plusSetHTML() + `<div class="fld"><span class="lb">Your data</span><p style="margin:0 0 13px;font-size:15px">${esc(sync)}</p>` +
    (H.email ? `<div class="line" style="margin-bottom:13px"><span style="color:var(--mut);font-size:var(--t1)">Signed in as ${esc(H.email)}</span><button class="btn" data-act="signout">Sign out</button></div>` : '') +
    '<div class="line"><button class="btn" data-act="export">Export all</button><label class="btn filebtn" for="imp-file">Import<input type="file" id="imp-file" accept=".json,application/json" hidden></label></div>' +
    '<details class="paste"><summary>Paste backup text instead</summary><textarea class="tin mono" id="imp-text" rows="4" placeholder="Paste the text of a Dingus backup here"></textarea><button class="btn" data-act="imp-paste">Import pasted text</button></details>' +
    '<p class="note-s">Export saves everything (tasks, habits, focus, sleep, money, gym, food, shopping, settings) as one file. Anyone with the file can read it, so keep it somewhere private.' + (vlOn() ? T2(' Money stays encrypted in it, and opens with your recovery code.', ' «Деньги» в нём остаются зашифрованными и открываются твоим кодом восстановления.') : '') + '</p>' + copiesHTML() + '</div>' +
    (H.version ? `<p class="note-s" style="text-align:center">Dingus version ${esc(H.version.replace(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)$/, '$3/$2/$1 $4:$5'))}</p>` : '');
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
  if (lockGate(b.dataset.act, b)) return;
  const act = b.dataset.act, host = b.closest('[data-id]'), id = host ? host.dataset.id : null, hd = host ? host.dataset.date || null : null, v = b.dataset.v;
  switch (act) {
    case 'tab': vtTab(v); break;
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
    case 'edit': if (id && taskById(id)) openForm(taskById(id)); break;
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
    case 'h-inline': { const el = $('#h-inline'); if (addHabitText(el && el.value)) { S.hAdd = false; render(); } break; }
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
    case 'f-kind': F.kind = v === 'event' ? 'event' : null; if (F.kind) { F.when = 'date'; F.evening = false; if (F.timed && !F.duration) F.duration = 60; } renderSheet(); break;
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
    case 'f-del': { const t0 = taskById(F.id); const fid = F.id; closeSheet(); if (t0) { removeTask(fid); toast('Deleted', () => putTask(clone(t0))); } break; }
    // review
    case 'rv':
      if (v === 'pick') { S.rvPick = S.rvPick === id ? null : id; S.rvYm = V.addDays(todayStr(), 1).slice(0, 7); renderSheet(); }
      else reviewApply(id, v);
      break;
    case 'rv-pick': reviewApply(id, 'date', b.dataset.d); break;
    case 'rv-done': toggleDone(id, null); renderSheet(); break;
    default: if (!lockAct(act, v) && !billAct(act, v) && !stAct(act, v) && !readyAct(act, v) && !bodyAct(act, v) && !riverAct(act, v) && !remAct(act, b) && !stopAct(act, b) && !homeAct(act, b) && !sleepAct(act, b) && !plusAct(act, b)) lifeAct(act, b, e);
  }
});
document.addEventListener('keydown', e => {
  const t = e.target;
  if (e.key === 'Escape') { if (S.sheet) closeSheet(); else if (t.id === 'qain' && t.value) clearQA(); else if (S.adding) closeAdd(); return; }
  if (lockKeyDown(e) || lifeKey(e)) return;
  if (e.key === 'Enter' && t.id === 'f-sub') { e.preventDefault(); addSub(); return; }
  if (e.key === 'Enter' && t.id === 'r-step') { e.preventDefault(); addStep(); return; }
  if (e.key === 'Enter' && t.id === 'r-name') { e.preventDefault(); const n = $('#r-step'); if (n) n.focus(); return; }
  if (e.key === 'Enter' && t.id === 'h-new') { e.preventDefault(); addHabit(); return; }
  if (e.key === 'Enter' && t.id === 'h-inline') { e.preventDefault(); if (addHabitText(t.value)) { t.value = ''; render(); const n = $('#h-inline'); if (n) n.focus(); } return; }
  if (e.key === 'Enter' && t.classList && t.classList.contains('hin')) { e.preventDefault(); t.blur(); return; }
  if (e.key === 'Enter' && t.id === 'f-title') { e.preventDefault(); saveForm(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && t.getAttribute && t.getAttribute('role') === 'button') { e.preventDefault(); t.click(); }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'fo-label') { draft().label = t.value; return; }
  if (lockInput(e) || homeInput(e) || sleepInput(e) || plusInput(e) || lifeInput(e)) return;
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
  if (lockChange(e) || stChange(t) || remChange(e) || stopChange(e) || homeChange(e) || sleepChange(e) || plusChange(e) || lifeChange(e)) return;
  if (t.id === 's-rem') { S.settings.remindLead = +t.value; saveSettings(); remindSync(); return; }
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
  if (t.id === 'f-h' || t.id === 'f-m' || t.id === 'f-dur') renderSheet();
  if (t.id === 'f-rep') {
    const v = t.value;
    F.repeat = v === 'none' ? null : v === 'weekdays' ? { type: 'weekdays', days: [V.weekday(F.date)] } : { type: v };
    renderSheet();
  }
});
$('#qaform').addEventListener('submit', e => {
  e.preventDefault();
  const q = S.qa; if (q && q.bill) return billSubmit(q);
  if (q && q.habit) { if (homeSubmit(q)) clearQA(); return; }
  if (q && q.life) { if (lifeSubmit(q)) clearQA(); return; }
  if (!q || !q.title || !store.tasks) return;
  const t = newTask(fromParse(q));
  putTask(t); clearQA();
  if (q.event) { S.addCtx = null; qaSync(); } // the next thing you type is a task again
  if (!nqAsk(t)) addedToast(t);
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

/* ---------- clock: now line, midnight, review time ----------
   Everything that shows the time (the now line, Now / Next, "in 40 min", the Day Arc's sun) redraws on the minute,
   the moment the phone's clock changes, and straight away when you come back to Dingus. It waits while you're
   typing, dragging, holding a tick or scrolling, and catches up a moment later. */
let TOUCHT = 0, BEATT = 0;
['pointerdown', 'scroll', 'wheel'].forEach(t => document.addEventListener(t, () => { TOUCHT = Date.now(); }, { capture: true, passive: true }));
function calmForRedraw() {
  if (S.dragging || S.sheet || S.adding || document.hidden || document.querySelector('#boot, .hb.charging, main .row.sw')) return false;
  const ae = document.activeElement;
  if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && ae.closest('main')) return false;
  return Date.now() - TOUCHT > 1500;
}
const TIMEVIEWS = ['home', 'day', 'week', 'life'];
function tick() {
  const td = todayStr();
  if (td !== S.lastToday) {
    if (S.view === 'day' && S.day === S.lastToday) S.day = td;
    S.lastToday = td; S.habitsChecked = false; render(); setTimeout(maybeHabits, 500);
  }
  const n = $('#nowl'); if (n) { n.style.top = Y(nowMin()) + 'px'; n.firstChild.textContent = V.fromMin(nowMin()); }
  // a new minute since the page was drawn: redraw it, so every time and countdown on it is right
  if (TIMEVIEWS.includes(S.view) && Math.floor(Date.now() / 60000) !== Math.floor((S.drawnAt || 0) / 60000) && calmForRedraw()) render();
  if (typeof arcTick === 'function') arcTick();
  lifeDaily(); homeTick();
  const after = afterReview();
  if (after && S.wasAfter === false) S.reviewDue = true; // just passed the review time
  S.wasAfter = after;
  maybeReview();
}
function clockBeat() { // runs just after each new minute starts
  clearTimeout(BEATT); if (document.hidden) return; // cameBack starts it again
  tick(); if (typeof skySync === 'function') skySync();
  BEATT = setTimeout(clockBeat, 60000 - Date.now() % 60000 + 40);
}
BEATT = setTimeout(clockBeat, 60000 - Date.now() % 60000 + 40);
beat(() => { tick(); calmSync(); }, 5000); // catches up soon after you stop scrolling or typing
function cameBack() { // Dingus is on screen again (unlocked the phone, switched back to it)
  const away = S.hiddenAt ? Date.now() - S.hiddenAt : 0;
  if (away > 30 * 60000) S.reviewDue = true; // back after a while counts as opening
  TOUCHT = 0; clockBeat(); fUpdate();
  if (away > 10 * 60000 && S.view === 'day' && S.day === todayStr()) { const w = $('#tlwrap'); if (w) w.scrollTo({ top: initialScroll(), behavior: 'smooth' }); } // show where you are now in the day
  S.hiddenAt = 0; copyWeekly();
}
document.addEventListener('visibilitychange', () => {
  beatSync();
  if (document.hidden) { S.hiddenAt = Date.now(); return; }
  USED = Date.now(); calmSync(); cameBack();
});
window.addEventListener('pageshow', e => { if (e.persisted) cameBack(); });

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
  const end = () => { if (el.classList.contains('gone')) return; clearTimeout(endT); bootFly(el); el.classList.add('gone'); setTimeout(() => el.remove(), 500); };
  let endT = 0; const endAt = ms => { clearTimeout(endT); endT = setTimeout(end, ms); window.BOOTEND = Date.now() + ms; arcBootSync(); };
  endAt(reduce ? 1400 : 3000); // if the cat can't come (first ever start, still signed out), the screen ends as before
  // after "Wake up, daddy's home." your companion hops in: "Welcome home, Sir"
  const t0 = Date.now(), cat = () => { if (!el.isConnected || el.classList.contains('gone')) return; if (bootCat()) endAt(reduce ? 1600 : 2400); else if (Date.now() - t0 < 2800) setTimeout(cat, 200); };
  setTimeout(cat, reduce ? 0 : 1450);
  el.addEventListener('click', end);
}
boot();

/* ---------- stale copy check (stand-alone app only) ----------
   The page's look and this code are built together and share a build number. If a saved copy of the page is older
   than the code (an update only half arrived), clear the saved copies and reload once, so the update shows in full. */
(function freshen() {
  const want = '202612241443'; if (!window.VASEK_HOST || want.startsWith('__')) return;
  const have = getComputedStyle(document.documentElement).getPropertyValue('--build').replace(/["'\s]/g, '');
  if (have === want) return;
  try { if (sessionStorage.getItem('vasek.fresh') === want) return; sessionStorage.setItem('vasek.fresh', want); } catch (_) { return; }
  const sw = navigator.serviceWorker ? navigator.serviceWorker.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister()))) : Promise.resolve();
  const cs = window.caches ? caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k)))) : Promise.resolve();
  Promise.all([sw, cs]).catch(() => {}).then(() => location.reload());
})();

/* ---------- start ---------- */
// Long-press the app icon on Android for these (manifest "shortcuts"): ?a=add, ?a=focus, ?a=week, ?a=spend, ?a=shop
// Sharing a link or text to Dingus from another app arrives as ?st=title&sx=text&su=link (manifest "share_target")
const QS = (() => { try { return new URLSearchParams(location.search); } catch (_) { return new URLSearchParams(); } })();
const LAUNCH = QS.get('a'), SHARED = (QS.get('st') || QS.get('sx') || QS.get('su')) ? { title: QS.get('st') || '', text: QS.get('sx') || '', url: QS.get('su') || '' } : null;
if (LAUNCH || SHARED) { try { history.replaceState(null, '', location.pathname); } catch (_) {} }
S.week = curWeek();
try { S.ndOpen = localStorage.getItem('vasek.nd') === '1'; S.unsOpen = localStorage.getItem('vasek.uns') === '1'; } catch (_) {}
// refit Today when the window changes size (rotating the phone, resizing the laptop window)
let rzT = 0; window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { if (!S.dragging && !S.sheet) render(); }, 120); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!S.dragging) render(); });
document.addEventListener('focusout', e => { if (e.target.id === 'h-inline' && !e.target.value.trim()) setTimeout(() => { if (S.hAdd && !(document.activeElement && document.activeElement.id === 'h-inline')) { S.hAdd = false; render(); } }, 200); });
function startApp() { // called at the very end, once every part of Dingus is defined
  render();
  setStatus('loading');
  connect();
  const later = f => setTimeout(f, document.getElementById('boot') ? 2500 : 50);
  if (LAUNCH === 'focus') go('focus');
  else if (LAUNCH === 'week') go('week', todayStr());
  else if (LAUNCH === 'add') later(() => openAdd());
  else if (LAUNCH === 'spend') { lifeGo('money'); later(() => lifeAct('m-new')); }
  else if (LAUNCH === 'shop') { lifeGo('shop'); later(() => { const el = $('#qain'); if (el) el.focus(); }); }
  lifeShared(); sleepStart(); copyWeekly();
}

/* =====================================================================================================
   LIFE: Money, Shopping, Gym and Sleep, plus sharing things into Dingus from other apps.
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
     (once Money is encrypted, both hold "e" instead: see lock.js)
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
const LCOL = { money: 'mint', shop: 'peach', gym: 'sky', sleep: 'lav', food: 'sage', phone: 'rose' };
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
  share: 'M12 15V3M7 8l5-5 5 5M5 13v7h14v-7', lock: 'M6 11h12v9H6zM8.5 11V8a3.500 3.500 0 0 1 7 0v3M12 14.500v2.500',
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
const LIFE_SHEETS = new Set(['spend', 'msetup', 'sub', 'item', 'shopdone', 'plan', 'expick', 'exm', 'gdone', 'wview', 'sleepset', 'breathe', 'shared', 'stmt']);

/* ---------- connecting ---------- */
function lifeConnect(db, uid) {
  try {
    LS.money = db.doc('data/users/' + uid + '/money'); LS.months = LS.money.collection('months');
    LS.shop = db.doc('data/users/' + uid + '/shop');
    LS.gym = db.doc('data/users/' + uid + '/gym'); LS.gmonths = LS.gym.collection('months');
  } catch (_) { return; }
  const redraw = () => { if (S.view === 'life' || S.view === 'day' || S.view === 'home') scheduleRender(); };
  VL.keys = keysLoad(); // Money may be encrypted: lock.js opens it and fills S.money and S.mtx
  LS.money.onSnapshot(s => { if (!s.exists && s.metadata && s.metadata.fromCache && lsGet('vasek.menc')) return; vlTake(s.data() || {}, null); }, () => {}); // offline with nothing kept here isn't the same as empty
  LS.months.onSnapshot(s => { const m = {}; for (const d of s.docs) m[d.id] = d.data() || {}; vlTake(null, m); }, () => {});
  LS.shop.onSnapshot(s => { const x = s.data() || {}; S.shop = { items: x.items || {}, hist: x.hist || {}, cat: x.cat || {}, cards: x.cards || {}, usual: x.usual || {} }; redraw(); }, () => {});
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
function lifeGo(sub, quiet) {
  if (sub === 'insights' || sub === 'year') { S.rvt = sub === 'year' ? 'year' : 'patterns'; sub = 'review'; }
  S.view = 'life'; S.life = sub || null; S.night = false;
  render(); if (sub === 'money' && !quiet && VL.pref === 'n' && mLocked()) mUnlock(); // on the phone, asked for straight away
  const lv = $('#main .lv'); if (lv) lv.scrollTop = 0;
}
function lifeHead() {
  const L = S.life;
  if (L === 'money' && mHid()) return { h1: 'Money', sub: mHead() };
  if (L === 'money') { const sf = safe(); return { h1: 'Money', sub: sf && sf.pay ? (sf.left >= 0 ? gbp(sf.left) + ' left today' : gbp(-sf.left) + ' over today') : 'Spending and subscriptions' }; }
  if (L === 'shop') { const n = shopItems().filter(i => !i.done).length; return { h1: 'Shopping', sub: n ? plural(n, 'thing') + ' to buy' : 'Shopping list' }; }
  if (L === 'gym') return { h1: 'Gym', sub: S.glive ? 'Workout in progress' : gymWeekText() };
  if (L === 'sleep') { const t = sleepTimes(), nx = nextAlarm(); return { h1: 'Sleep', sub: nx ? 'Alarm ' + hhmm(nx.at) + ' · ' + untilText(nx.at) : 'Lights out ' + V.fromMin(t.lo) + ' · up ' + V.fromMin(t.w) }; }
  if (L === 'review') return { h1: 'Review', sub: S.rvt === 'year' ? 'Every day of the year as a square' : S.rvt === 'patterns' ? 'What tends to go together' : 'This week so far' };
  if (L === 'pet') return { h1: 'Companion', sub: 'Grows with everything you do' };
  if (L === 'food') return foodHead();
  if (L === 'phone') return phoneHead();
  return { h1: 'Life', sub: 'Your areas, insights and companion' };
}
function lifePlaceholder() {
  if (S.view !== 'life') return null;
  if (S.life === 'money') return isWide() ? 'Log spending… e.g. £4.50 meal deal, or +£20 from mum' : 'e.g. £4.50 lunch';
  if (S.life === 'shop') return isWide() ? 'Add to the list… e.g. milk, 2 bread, eggs' : 'Add milk, eggs…';
  return null;
}
function lifeHTML() {
  const body = S.life === 'review' ? reviewPageHTML() : S.life === 'pet' ? petHTML() : S.life === 'money' ? moneyHTML() : S.life === 'shop' ? shopHTML() : S.life === 'gym' ? gymHTML() : S.life === 'sleep' ? sleepHome() : S.life === 'food' ? foodHTML() : S.life === 'phone' ? phoneHTML() : hubHTML();
  return `<section class="lv lv-${S.life || 'hub'}" data-keep><div class="lx">${body}</div></section>`;
}
function areaTile(k, cls = '') { // a live tile for one area, used on the Life hub and on Home
  const tile = (icon, big, label, sub, extra = '') => `<button class="${cls ? cls + ' ' : ''}ht" data-act="life-go" data-v="${k}" style="${tone(COLORS[LCOL[k]])}">` +
    `<span class="ht-h"><span class="cap">${lico(icon)}</span><b>${{ money: 'Money', shop: 'Shopping', gym: 'Gym', sleep: 'Sleep', food: 'Food', phone: 'Phone time' }[k]}</b>${extra}</span>` +
    `<span class="ht-n num">${big}</span><span class="ht-l">${label}</span><span class="ht-s">${sub}</span></button>`;
  if (k === 'food' || k === 'phone') return (k === 'food' ? foodTile : phoneTile)(tile);
  if (k === 'money' && mHid()) return tile('lock', '£•••', mHead(), vlMiss() ? T2('Tap to type it', 'Нажми, чтобы ввести') : T2('Tap to open', 'Нажми, чтобы открыть'));
  if (k === 'money') { const sf = safe(), wk = weekSpent();
    return sf && sf.pay ? tile('pound', gbp(Math.abs(sf.left), true), sf.left >= 0 ? 'left to spend today' : 'over today, tomorrow adjusts', esc(gbp(sf.perDay, true) + ' a day until ' + shortDay(sf.pay)))
      : tile('pound', gbp(wk, true), 'spent this week', S.money && S.money.bal ? 'Add your payday for a daily budget' : 'Set up your balance for a daily budget'); }
  if (k === 'shop') { const todo = shopItems().filter(i => !i.done); return tile('cart', todo.length, todo.length === 1 ? 'thing to buy' : 'things to buy', todo.length ? esc(todo.slice(0, 3).map(i => i.n).join(', ') + (todo.length > 3 ? '…' : '')) : 'Your list is empty'); }
  if (k === 'gym') { const G = S.glive, last = workouts()[0];
    return G ? tile('gym', `<span id="hub-gel">${mmss(Date.now() - G.s)}</span>`, 'workout in progress', esc(G.n || 'Workout'), '<i class="ht-live"></i>')
      : tile('gym', gymWeek().n, gymWeek().n === 1 ? 'workout this week' : 'workouts this week', last ? esc((last.n || 'Workout') + ' · ' + shortDay(V.ymd(new Date(last.s)))) : 'No workouts logged yet'); }
  const T = sleepTileData();
  return S.ssnd ? tile('rest', soundLabel(S.ssnd.kind), S.ssnd.end ? 'fading out in ' + Math.max(1, Math.ceil((S.ssnd.end - Date.now()) / 60000)) + ' min' : 'playing', 'Tap to stop or change', '<i class="ht-live"></i>')
    : tile('rest', T.big, T.label, esc(T.sub));
}
function hubHTML() {
  const on = AREAS.map(a => a[0]).filter(areaOn), A = areaOn('money') && !mHid() ? subAlerts() : [];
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
const gbp = (p, short) => mHid() ? '£•••' : gbpX(p, short); // hidden while Money is locked, wherever it's shown
function gbpX(p, short) { // for amounts that aren't part of Money, like prices on the shopping list, or that you've just typed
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
function saveMoney(part) { if (vlStop()) return; S.money = deep(M(), part); moneyPut(part); scheduleRender(); }
function putTx(id, t) {
  if (vlStop()) return;
  const m = ymOf(t.d); S.mtx[m] = Object.assign({}, S.mtx[m], { [id]: t });
  txPut(m, { [id]: t }); scheduleRender();
}
function dropTx(id, m) {
  if (vlStop()) return;
  S.mtx[m] = Object.assign({}, S.mtx[m], { [id]: null });
  txPut(m, { [id]: null }); scheduleRender();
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
  return subList().map(s => ({ s, n: dayDiff(td, s.next) })).filter(x => x.n >= 0 && x.n <= Math.max(0, bWarn(x.s)));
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
  if (mHid()) return lockPage();
  const m = M(), sf = safe(), td = todayStr();
  let h = '';
  if (!S.money) h += '<div class="card"><p class="muted ldrow">' + LOADER + 'Loading…</p></div>';
  else if (!m.bal) h += `<div class="card mhero setup"><h2 class="ch">See what's safe to spend</h2><p>Tell Dingus how much is in your account and when money next comes in (like your next student loan payment). It takes off your subscriptions and works out how much you can spend each day until then.</p>` +
    `<div class="row2"><button class="btn pri" data-act="m-setup">Set it up</button><button class="btn" data-act="m-new">Just log spending</button></div></div>`;
  else if (!sf.pay) h += `<div class="card mhero"><span class="mh-l">In your account</span><b class="mh-n num">${gbp(sf.bal)}</b>` +
    `<p>${m.pay && m.pay.d <= td ? 'Did your money arrive? Update your balance and add the next payment date.' : 'Add when money next comes in, and Dingus will show how much you can spend each day until then.'}</p>` +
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
  h = capsCard() + h + lockCard() + riverCard() + '<div class="mcols"><div>' + moneyWeek(sf) + billTaskCard() + subSpotCard() + subsCard() + goalsCard() + '</div><div>' + catCard() + recentCard() + '</div></div>' + lockLink();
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
    `<span class="rt">${t.n ? `<b translate="no">${esc(t.n)}</b>` : `<b>${esc(c.n)}</b>`}<small>${t.s ? 'Subscription' : c.n}</small></span><span class="amt num${t.k === 'in' ? ' in' : ''}">${t.k === 'in' ? '+' : ''}${gbp(t.p)}</span></button>`;
}
function recentCard() {
  const all = allTx(), td = todayStr(), L = all.slice(0, S.mshow);
  if (!all.length) return '<div class="card"><h2 class="ch">Recent</h2><p class="muted">Nothing logged yet. Type something like <b>£4.50 meal deal</b> in the box at the bottom, or tap Log spending.</p>' + stBtn(' wide') + '</div>';
  let h = '<div class="card"><h2 class="ch">Recent</h2>', last = '';
  for (const t of L) {
    if (t.d !== last) { last = t.d; const dd = t.d === td ? 'Today' : t.d === V.addDays(td, -1) ? 'Yesterday' : V.fmtDay(t.d); const sum = all.filter(x => x.d === t.d && x.k === 'out').reduce((a, x) => a + x.p, 0); h += `<h3 class="mday">${dd}<span class="num">${sum ? gbp(sum) : ''}</span></h3>`; }
    h += txRow(t);
  }
  if (all.length > L.length) h += '<button class="btn wide" data-act="m-more">Show more</button>';
  return h + stBtn(' wide') + '</div>';
}
function subRow(s) {
  const n = dayDiff(todayStr(), s.next);
  const when = s.trial ? `Free trial ends ${n === 0 ? 'today' : n === 1 ? 'tomorrow' : shortDay(s.next)}, then ${gbp(s.p)} ${CYC[s.cyc || 'm'][1]}` : (n === 0 ? 'Payment today' : n === 1 ? 'Renews tomorrow' : 'Renews ' + shortDay(s.next));
  const own = bOwn(s) && !s.trial ? ` · <span class="num">${bOwn(s)}</span>` : '';
  return `<button class="mrow" data-act="sub-edit" data-sid="${esc(s.id)}" style="${tone(COLORS.peri)}"><span class="cap">${lico('rep')}</span>` +
    `<span class="rt"><b translate="no">${esc(s.n)}</b><small class="${s.trial || n <= 1 ? 'soon' : ''}">${when}${own}</small></span><span class="amt num">${gbp(s.p)}<small>${CYC[s.cyc || 'm'][1]}</small></span></button>`;
}
function subsCard() {
  const L = subList(), mo = L.reduce((a, s) => a + perMonth(s), 0);
  return `<div class="card"><h2 class="ch">Subscriptions${L.length ? ` <span class="cn num">${gbp(mo)} a month · ${gbp(mo * 12, true)} a year</span>` : ''}</h2>` +
    (L.length ? L.map(subRow).join('') : '<p class="muted">Add Spotify, Netflix, your phone contract and any free trials. Dingus adds each payment to your spending on its date, and warns you on Today the day before, or 3 days before a free trial ends.</p>') +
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
    (!L.id && out ? usualChips() : '') +
    `<div class="fld"><label for="m-amt">Amount</label><div class="amt-in"><span>£</span><input id="m-amt" class="tin" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(L.amt)}"></div></div>` +
    `<div class="fld"><label for="m-note">${out ? 'What for' : 'From'}</label><input id="m-note" class="tin tsm" autocomplete="off" maxlength="80" placeholder="${out ? 'e.g. meal deal' : 'e.g. student loan'}" value="${esc(L.note)}"><p class="hint2" id="m-hint"></p></div>` +
    (out ? `<div class="fld"><span class="lb">Category${L.c ? '' : ' <span class="muted">· picked from what you typed</span>'}</span><div class="seg mcats" id="m-cats">${catChips(c)}</div></div>` : '') +
    `<div class="fld"><span class="lb">When</span><div class="seg">${dayChips('m-day', L.d)}<input type="date" id="m-date" class="datein" max="${td}" value="${L.d}" aria-label="Pick a date"></div></div>` +
    `<div class="sh-f">${L.id ? '<button class="btn del" data-act="m-del">Delete</button>' : ''}<span class="sp"></span><button class="btn pri" data-act="m-save">${L.id ? 'Save' : out ? 'Log it' : 'Add it'}</button></div>`;
}
function spendSave() {
  if (vlStop()) return;
  const L = S.lsh, p = pence(L.amt);
  if (!p || p < 0) { toast('Type an amount, like 4.50'); const el = $('#m-amt'); if (el) el.focus(); return; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(L.d || '')) L.d = todayStr();
  const c = L.k === 'in' ? 'in' : (L.c || guessCat(L.note)), id = L.id || newId();
  const old = L.id && S.mtx[L.m] && S.mtx[L.m][L.id];
  const t = { k: L.k, p, c, n: cap(L.note.trim()).slice(0, 80), d: L.d, at: old ? old.at : Date.now() };
  if (L.s) t.s = L.s;
  if (old) for (const k of ['rv', 'im', 'rm', 'sp']) if (old[k]) t[k] = old[k]; // still the same line of the statement
  if (old && L.m !== ymOf(L.d)) dropTx(L.id, L.m);
  putTx(id, t);
  const w = noteWords(L.note)[0];
  if (L.k === 'out' && L.c && w && L.c !== guessCat(L.note)) saveMoney({ learn: { [w]: L.c } }); // remember "pret" = Eating out
  closeSheet();
  if (!L.id) toast((L.k === 'in' ? 'Added ' : 'Logged ') + gbpX(p) + (L.k === 'in' ? '' : ' · ' + mcat(c).n), () => dropTx(id, ymOf(t.d)));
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
    `<p class="hint2">If you add it, Dingus adds it to your balance on the day, then asks for the next date.</p></div>` +
    `<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="ms-save">Save</button></div>`;
}
function msetupSave() {
  const L = S.lsh, p = pence(L.bal), td = todayStr();
  if (p == null) { toast('Type your balance, like 1234.56'); return; }
  if (L.payd && L.payd <= td) { toast('Pick a date after today for the next payment'); return; }
  const pp = pence(L.payp);
  saveMoney({ bal: { p, d: td, at: Date.now(), im: null, was: null }, pay: L.payd ? { d: L.payd, p: pp && pp > 0 ? pp : null } : null });
  closeSheet(); toast('Saved');
}
const SUBQ = ['Spotify', 'Netflix', 'Amazon Prime', 'Disney+', 'Apple', 'YouTube Premium', 'Phone contract', 'Gym'];
function openSub(s) {
  S.lsh = s ? { id: s.id, n: s.n, amt: ((s.cur && s.cp || s.p) / 100).toFixed(2), cur: s.cur && s.cp ? s.cur : 'GBP', gbp: (s.p / 100).toFixed(2), gbpOwn: true, warn: s.warn, cyc: s.cyc || 'm', next: s.next, trial: !!s.trial }
    : { n: '', amt: '', cur: 'GBP', cyc: 'm', next: '', trial: false };
  openSheet('sub');
  if (!s) setTimeout(() => { const el = $('#sub-n'); if (el) el.focus(); }, 80);
}
function subHTML() {
  const L = S.lsh, td = todayStr();
  return `<div class="sh-h"><h2>${L.id ? 'Subscription' : 'Add a subscription'}</h2>${xBtn}</div>` +
    `<div class="fld"><label for="sub-n">Name</label><input id="sub-n" class="tin tsm" autocomplete="off" maxlength="40" placeholder="e.g. Spotify" value="${esc(L.n)}">` +
    (L.id ? '' : `<div class="chips qchips">${SUBQ.map(n => `<button class="chip" data-act="sub-quick" data-v="${esc(n)}"${/^(Phone|Gym)/.test(n) ? '' : ' translate="no"'}>${esc(n)}</button>`).join('')}</div>`) + '</div>' +
    `<div class="fld"><label for="sub-p">Price${L.trial ? ' after the trial' : ''}</label><div class="amt-in"><span>${BCUR[L.cur] || '£'}</span><input id="sub-p" class="tin" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(L.amt)}">${billCurHTML(L)}</div></div>` + billGbpHTML(L) +
    `<div class="fld"><span class="lb">How often</span><div class="seg">${Object.entries(CYC).map(([k, c]) => `<button data-act="sub-cyc" data-v="${k}" aria-pressed="${L.cyc === k}">${c[0]}</button>`).join('')}</div></div>` +
    `<label class="tog"><input type="checkbox" id="sub-trial"${L.trial ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>It's a free trial</b><small>Dingus warns you before it ends, so you can cancel in time.</small></span></label>` +
    `<div class="fld"><label for="sub-next">${L.trial ? 'Trial ends (first payment)' : 'Next payment'}</label><input type="date" id="sub-next" class="tin tsm" min="${td}" value="${esc(L.next)}"></div>` + billWarnHTML(L) +
    `<div class="sh-f">${L.id ? '<button class="btn del" data-act="sub-del">Delete</button>' : ''}${billOut(L)}<span class="sp"></span><button class="btn pri" data-act="sub-save">Save</button></div>`;
}
function subSave() {
  const L = S.lsh, cp = pence(L.amt), cur = L.cur && L.cur !== 'GBP' ? L.cur : null, p = cur ? pence(L.gbp) : cp, td = todayStr();
  if (!L.n.trim()) { toast('Give it a name'); return; }
  if (!cp || cp < 0) { toast('Type the price, like 11.99'); return; }
  if (!p || p < 0) { toast(T2('Type about how much that is in pounds', 'Укажи, сколько это примерно в фунтах')); return; }
  if (!L.next || L.next < td) { toast(L.trial ? 'Pick the day the trial ends' : 'Pick the next payment date (today or later)'); return; }
  const id = L.id || newId(), old = L.id && M().subs[L.id];
  saveMoney({ subs: { [id]: { n: L.n.trim(), p, cyc: L.cyc, day: +L.next.slice(8), next: L.next, trial: !!L.trial, c: old && old.c || 'subs', warn: Number.isInteger(L.warn) ? L.warn : null, cur, cp: cur ? cp : null, at: old ? old.at || Date.now() : Date.now() } } });
  const t0 = L.task && S.tasks.get(L.task); if (t0) removeTask(t0.id); if (L.from) { clearQA(); S.addCtx = null; qaSync(); }
  closeSheet(); moneyCatchUp();
  if (L.id) toast('Saved');
  else toast(T2(L.n.trim() + ' is in Money and in your calendar', L.n.trim() + ': в «Деньгах» и в календаре'), t0 ? () => { saveMoney({ subs: { [id]: null } }); putTask(clone(t0)); } : () => go('day', L.next), t0 ? undefined : T2('Show', 'Показать'));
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
    const hh = (S.shop && S.shop.hist && S.shop.hist[k]) || {};
    part[newId()] = { n: it.n, q: it.q || 1, c: aisleFor(it.n), done: false, at: Date.now() + added, p: hh.p || null, st: S.shopSt || hh.st || '' };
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
  for (const x of done) { const k = skey(x.n); items[x.id] = null; hist[k] = { n: x.n, c: x.c, k: ((H[k] && H[k].k) || 0) + 1, t: Date.now(), p: x.p || (H[k] && H[k].p) || null, st: x.st || '', ts: ((H[k] && H[k].ts) || []).slice(-5).concat(Date.now()) }; }
  if (done.length) saveShop({ items, hist });
  // tidy: once lots of deleted items have built up, rewrite the list without them
  const dead = Object.values((S.shop && S.shop.items) || {}).filter(v => !v).length;
  if (dead > 60 && LS.shop) { const Sh = S.shop; Sh.items = Object.fromEntries(kept(Sh.items)); queue('shop', () => LS.shop.set(clone(Sh))); }
  return done.length;
}
function shopHTML() {
  const fs = S.shopSt || '', items = shopItems().filter(x => !fs || x.st === fs || !x.st), todo = items.filter(x => !x.done), done = items.filter(x => x.done), again = buyAgain2();
  let h = shopTop();
  if (again.length) h += `<div class="again"><span class="lb">Buy again</span><div class="chips">${again.map(([k, x, due]) => `<button class="chip${due ? ' due' : ''}" data-act="sp-again" data-k="${esc(k)}">${lico('plus')}${esc(x.n)}${due ? ' <small>usually about now</small>' : ''}</button>`).join('')}</div></div>`;
  if (!items.length) h += `<div class="card empty-c"><span class="cap big" style="${tone(COLORS.peach)}">${lico('cart')}</span><h2 class="ch">Your list is empty</h2><p>Type what you need in the box below, separated by commas: <b>milk, 2 bread, eggs</b>. Dingus sorts it into supermarket aisles.</p><p class="muted">You can also share a recipe's ingredients to Dingus from your browser to add them all at once.</p></div>`;
  let list = '';
  for (const a of AISLES) {
    const L = todo.filter(x => (x.c || 'other') === a.k); if (!L.length) continue;
    list += `<h3 class="aisle">${a.n}<span class="n">${L.length}</span></h3>${L.map(shopRow).join('')}`;
  }
  if (list) h += `<div class="card slist">${list}</div>`;
  const tro = done.reduce((a, x) => a + (x.p || 0) * (x.q || 1), 0);
  if (done.length) h += `<div class="card slist trolley"><h3 class="aisle">In the trolley<span class="n">${done.length}${tro ? ' · ' + gbpX(tro) : ''}</span><button class="lnk" data-act="sp-clear">Clear</button></h3>${done.map(shopRow).join('')}</div>` +
    `<div class="sp-f"><button class="btn pri wide" data-act="sp-done">${lico('pound')}Done shopping, log what I spent</button></div>`;
  return h;
}
function shopRow(x) {
  return `<div class="srow${x.done ? ' done' : ''}" data-iid="${esc(x.id)}"><button class="tick" data-act="sp-tick" aria-label="${x.done ? 'Put back on the list' : 'Got it'}" style="${tone(COLORS.peach)}"><i>${I.check}</i></button>` +
    `<button class="st" data-act="sp-edit"><b translate="no">${esc(x.n)}</b>${x.q > 1 ? `<span class="q num">× ${x.q}</span>` : ''}${x.nt || (x.st && !S.shopSt) ? `<small>${esc([x.nt, S.shopSt ? '' : x.st].filter(Boolean).join(' · '))}</small>` : ''}${x.p ? `<span class="pr num">${gbpX(x.p * (x.q || 1))}</span>` : ''}</button></div>`;
}
function itemHTML() {
  const L = S.lsh;
  return `<div class="sh-h"><h2>Item</h2>${xBtn}</div><div class="fld"><label for="it-n">Name</label><input id="it-n" class="tin tsm" maxlength="60" value="${esc(L.n)}"></div>` +
    `<div class="fld"><span class="lb">How many</span><div class="stepper"><button class="ib" data-act="it-q" data-v="-1" aria-label="Fewer"${L.q <= 1 ? ' disabled' : ''}>${lico('minus')}</button><b class="num">${L.q}</b><button class="ib" data-act="it-q" data-v="1" aria-label="More">${lico('plus')}</button></div></div>` +
    `<div class="fld"><label for="it-p">Price each <span class="muted">Optional</span></label><div class="amt-in sm"><span>£</span><input id="it-p" class="tin tsm" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(L.p)}"></div></div>` +
    `<div class="fld"><label for="it-nt">Note <span class="muted">Optional</span></label><input id="it-nt" class="tin tsm" maxlength="60" placeholder="e.g. the big pack, or brand" value="${esc(L.nt)}"></div>` +
    `<div class="fld"><span class="lb">Shop <span class="muted">Optional</span></span><div class="chips">${STORES.map(n => `<button class="chip" data-act="it-st" data-v="${esc(n)}" aria-pressed="${L.st === n}">${esc(n)}</button>`).join('')}</div></div>` +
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
function gymWeek() { const mon = atMin(V.mondayOf(todayStr()), 0), L = workouts().filter(w => w.s >= mon); return { n: L.length, mins: L.reduce((a, w) => a + Math.max(1, Math.round(((w.e || w.s) - w.s) / 60000)), 0) }; }
const gymWeekText = () => { const g = gymWeek(); return g.n ? plural(g.n, 'workout') + ' this week · ' + hm(g.mins) : 'No workouts yet this week'; };
const planList = () => kept(S.gym && S.gym.plans).map(([id, p]) => Object.assign({}, p, { id })).sort((a, b) => (a.at || 0) - (b.at || 0));
function saveGym(part) { S.gym = deep(S.gym || { plans: {}, custom: {} }, part); mergeTo(LS.gym, 'gym', part); scheduleRender(); }
function saveLive(soon) {
  S.gliveAt = Date.now(); clearTimeout(S.glT);
  const go = () => mergeTo(LS.gym, 'glive', { live: S.glive ? clone(S.glive) : null });
  if (soon) S.glT = setTimeout(go, 700); else go();
  restSync();
}
/* The rest timer with the phone locked or another app open: the phone rings by itself when the rest ends (phone app only).
   While Dingus is on screen, gymTick makes the sound instead. */
let RSIG = 0;
function restNext(L) { for (const e of L.ex) { const j = e.sets.findIndex(z => !z.ok); if (j >= 0 && e.sets.some(z => z.ok)) return trS(exDef(e.x).n) + T2(', set ' + (j + 1) + ' of ' + e.sets.length, ', подход ' + (j + 1) + ' из ' + e.sets.length); } return T2('Time for your next set.', 'Пора делать следующий подход.'); }
function restSync() {
  if (!natHas('restAlert')) return;
  const L = S.glive, now = Date.now(), at = L && L.re && L.re > now ? L.re : 0; if (at === RSIG) return;
  const over = !at && RSIG && RSIG <= now; RSIG = at; if (over) return; // it ended by itself: leave the notification up
  nat('restAlert', at ? { at, title: T2('Rest over', 'Отдых окончен'), text: restNext(L) } : { at: 0 }).catch(() => {});
}
const blankSet = () => ({ w: '', r: '', ok: false, pr: false });
function gStart(pid) {
  if (S.glive) { lifeGo('gym'); return; }
  const P = pid && S.gym && S.gym.plans[pid];
  const less = P && rdYes('gym') ? 1 : 0, ex = P ? (P.ex || []).map(e => ({ x: e.x, rest: e.rest ?? exDef(e.x).rest, sets: Array.from({ length: Math.max(1, (e.sets || 3) - less) }, blankSet) })) : [];
  S.glive = { id: newId(), n: P ? P.n : 'Workout', plan: P ? pid : null, s: Date.now(), ex, re: null, rt: 0 };
  saveLive(); lifeGo('gym'); if (less) toast(T2('One set fewer on each exercise today', 'Сегодня в каждом упражнении на подход меньше'));
  if (!ex.length) setTimeout(() => openPick('live'), 150);
}
function gymHTML() { return S.glive ? liveHTML() : gymHomeHTML(); }
function gymHomeHTML() {
  const P = planList(), W = workouts(), g = gymWeek(), mon = V.mondayOf(todayStr()), td = todayStr();
  const days = new Set(W.map(w => V.ymd(new Date(w.s))));
  let h = `<div class="card gstart"><button class="btn pri big wide" data-act="g-start">${lico('play')}Start an empty workout</button>` +
    `<div class="gweek">${[0, 1, 2, 3, 4, 5, 6].map(i => { const d = V.addDays(mon, i); return `<span class="gd${days.has(d) ? ' on' : ''}${d === td ? ' td' : ''}"><i>${days.has(d) ? I.check : ''}</i>${V.DAY_SHORT[i + 1].slice(0, 1)}</span>`; }).join('')}</div>` +
    `<p class="muted">${g.n ? plural(g.n, 'workout') + ' this week, ' + hm(g.mins) + ' in total.' : 'Nothing yet this week.'}</p></div>`;
  const map = gymMapCard(), wide = isWide(); // on the phone it comes after your workouts, so Start stays near the top
  h += rdBox('gym') + (wide ? map : '') + gymPathHTML() + '<div class="gcols"><div><div class="card"><h2 class="ch">Your workouts</h2>';
  h += P.length ? P.map(p => {
    const names = (p.ex || []).map(e => exDef(e.x).n), last = W.find(w => w.plan === p.id || w.n === p.n);
    return `<div class="gplan"><button class="gp-b" data-act="g-plan-edit" data-pid="${esc(p.id)}"><b translate="no">${esc(p.n)}</b><small>${esc(names.slice(0, 4).join(', ') + (names.length > 4 ? ' +' + (names.length - 4) : '')) || 'No exercises yet'}</small><small class="muted">${last ? 'Last done ' + shortDay(V.ymd(new Date(last.s))) : 'Not done yet'}</small></button>` +
      `<button class="btn pri" data-act="g-start" data-pid="${esc(p.id)}">Start</button></div>`;
  }).join('') : '<p class="muted">Save the workouts you repeat, like Push, Pull and Legs, and start them in one tap with last time’s weights ready.</p>';
  h += `<button class="btn wide" data-act="g-plan-new">${lico('plus')}New workout</button></div>${wide ? '' : map}${progressCard()}</div><div>`;
  if (W.length) {
    h += '<div class="card"><h2 class="ch">Recent</h2>' + W.slice(0, 8).map(w => {
      const sets = (w.ex || []).reduce((a, e) => a + e.sets.length, 0);
      return `<button class="mrow" data-act="g-view" data-wid="${esc(w.id)}" data-m="${esc(w.m)}" style="${tone(COLORS.sky)}"><span class="cap">${lico('gym')}</span><span class="rt"><b>${esc(w.n || 'Workout')}</b><small>${V.fmtDay(V.ymd(new Date(w.s)))} · ${hm(Math.max(1, Math.round((w.e - w.s) / 60000)))} · ${sets ? plural(sets, 'set') : 'no sets logged'}</small></span>${w.pr ? `<span class="prb">${w.pr} PR${w.pr > 1 ? 's' : ''}</span>` : ''}</button>`;
    }).join('') + '</div>';
    const best = [...new Set(W.flatMap(w => (w.ex || []).map(e => e.x)))].map(x => ({ x, b: exBest(x) })).filter(o => o.b.set).slice(0, 6);
    if (best.length) h += '<div class="card"><h2 class="ch">Best sets</h2>' + best.map(o => `<div class="brow"><span>${esc(exDef(o.x).n)}</span><b class="num">${esc(fmtSet(o.x, o.b.set))}</b></div>`).join('') + '<p class="muted">Ranked by estimated one-rep max.</p></div>';
  } else h += '<div class="card"><h2 class="ch">How it works</h2><p class="muted">Tick a set when you finish it. Dingus fills in last time’s weights, starts a rest timer (3 minutes for big lifts, 60–90 seconds for small ones) and tells you when you beat your best.</p></div>';
  return h + '</div></div>';
}
function liveHTML() {
  const L = S.glive, now = Date.now();
  let h = `<div class="glh"><input id="g-name" class="gname" value="${esc(L.n)}" maxlength="40" aria-label="Workout name"><span class="gel num" id="g-el">${mmss(now - L.s)}</span><button class="btn pri" data-act="g-finish">Finish</button></div>`;
  h += `<div class="grest${L.re && L.re > now ? '' : ' off'}" id="g-restbar"><span class="gr-l">Rest</span><b class="num" id="g-rest">${L.re ? mmss(Math.max(0, L.re - now)) : ''}</b><span class="sp"></span><i class="gr-bar"><i id="g-restp" style="transform:scaleX(${L.re ? Math.max(0, Math.min(1, (L.re - now) / 1000 / Math.max(1, L.rt))) : 0})"></i></i>` +
    `<button class="pill" data-act="g-rest" data-v="-15">−15s</button><button class="pill" data-act="g-rest" data-v="15">+15s</button><button class="pill" data-act="g-rest" data-v="skip">Skip</button></div>`;
  L.ex.forEach((e, i) => {
    const D = exDef(e.x), pv = prevSets(e.x), bw = D.k === 'b';
    h += `<div class="card gex"><div class="gx-h"><b>${esc(D.n)}</b><span class="muted">${e.rest ? 'Rest ' + mmss(e.rest * 1000) : 'No rest timer'}</span><button class="ib" data-act="g-exm" data-i="${i}" aria-label="Options for ${esc(D.n)}">${lico('more')}</button></div>` +
      gymAimHTML(i) + `<div class="gx-t"><span>Set</span><span>Last time</span><span>${bw ? '+kg' : 'kg'}</span><span>${e.x === 'plank' ? 'Secs' : 'Reps'}</span><span></span></div>`;
    e.sets.forEach((z, j) => {
      const p = pv[j] || pv[pv.length - 1], sg = gSuggest(e.x, j);
      h += `<div class="gx-r${z.ok ? ' ok' : ''}"><span class="sn">${z.pr ? '<b class="prb">PR</b>' : j + 1}</span><span class="gpv num">${p ? esc(fmtSet(e.x, p)) : '–'}</span>` +
        `<input id="gw-${i}-${j}" class="gin num" inputmode="decimal" autocomplete="off" placeholder="${sg && sg.w ? kg(sg.w) : p && p.w ? kg(p.w) : bw ? '0' : ''}" value="${esc(z.w)}" aria-label="Weight, set ${j + 1}">` +
        `<input id="gr-${i}-${j}" class="gin num" inputmode="numeric" autocomplete="off" placeholder="${sg ? sg.r : p ? p.r : ''}" value="${esc(z.r)}" aria-label="Reps, set ${j + 1}">` +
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
  const sg = gSuggest(e.x, j);
  if (z.w === '' || z.w == null) z.w = sg && sg.w ? sg.w : p && p.w ? p.w : before && before.w !== '' ? before.w : D.k === 'b' ? 0 : '';
  if (z.r === '' || z.r == null) z.r = sg ? sg.r : p ? p.r : before && before.r !== '' ? before.r : '';
  if (!(num(z.r) > 0)) { toast(e.x === 'plank' ? 'Type how many seconds first' : 'Type how many reps first'); const el = $('#gr-' + i + '-' + j); if (el) el.focus(); return; }
  if (D.k === 'w' && !(num(z.w) >= 0 && String(z.w) !== '')) { toast('Type the weight first'); const el = $('#gw-' + i + '-' + j); if (el) el.focus(); return; }
  z.w = num(z.w) || 0; z.r = Math.round(num(z.r)); z.ok = true;
  const best = exBest(e.x).b, here = Math.max(0, ...e.sets.filter((y, k) => y.ok && k !== j).map(y => e1(+y.w || 0, +y.r || 0)));
  if (best > 0 && e1(z.w, z.r) > Math.max(best, here) + 0.01) { z.pr = true; chime('work'); toast('New best on ' + D.n + ': ' + fmtSet(e.x, z)); }
  if (e.rest) { L.re = Date.now() + e.rest * 1000; L.rt = e.rest; S.restWarned = false; }
  saveLive(); render();
}
function gymTick() {
  restSync();
  const L = S.glive; if (!L) return;
  const now = Date.now(), el = $('#g-el'); if (el) el.textContent = mmss(now - L.s);
  const hb = $('#hub-gel'); if (hb) hb.textContent = mmss(now - L.s);
  if (L.re) {
    const left = L.re - now, r = $('#g-rest'), pb = $('#g-restp'), bar = $('#g-restbar');
    if (r) r.textContent = mmss(Math.max(0, left));
    if (pb) pb.style.transform = `scaleX(${Math.max(0, Math.min(1, left / 1000 / Math.max(1, L.rt)))})`;
    if (bar) bar.classList.toggle('off', left <= 0);
    if (left <= 0) {
      L.re = null; saveLive(true);
      if (natHas('restAlert') && (document.hidden || left < -4000)) return; // the phone has already told you
      chime('break');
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
  const D = exDef(e.x), H = exHistory(e.x).slice(0, 4), B = exBest(e.x), sg = gSuggest(e.x, 0), wu = sg && sg.w ? warmups(e.x, sg.w) : [], pl = sg && BAR.has(e.x) ? plates(sg.w) : null;
  return `<div class="sh-h"><h2>${esc(D.n)}</h2>${xBtn}</div>` + sparkSVG(exTrend(e.x), COLORS.sky) +
    (sg ? `<div class="fld"><span class="lb">Today</span><p class="brow"><span>Aim</span><b class="num">${sg.w ? kg(sg.w) + ' kg × ' : ''}${sg.r}</b></p><p class="note-s">${esc(sg.why)}.</p>${wu.length ? `<p class="brow"><span>Warm-up</span><span class="num">${wu.map(([w, r]) => kg(w) + ' × ' + r).join(', ')}</span></p>` : ''}${pl && pl.length ? `<p class="brow"><span>Plates each side</span><span class="num">${pl.map(kg).join(' + ')}</span></p>` : ''}</div>` : '') +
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
const SLP = () => Object.assign({ wake: '07:30', need: 480, sound: 'rain', vol: 0.3, timer: 45, caf: '14:00' }, S.settings.sleep || {});
function sleepTimes(s = SLP()) { const w = V.toMin(s.wake), lo = (w - s.need + 1440) % 1440; return { w, lo, wd: (lo - 60 + 1440) % 1440, need: s.need }; }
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
    '<p class="muted">The sound fades out gently over the last few minutes. Leave Dingus open and turn your screen off.</p></div></div><div>';
  h += '<div class="card"><h2 class="ch">Breathe</h2>' + Object.entries(BREATH).map(([k, b]) => `<button class="brrow" data-act="br-start" data-v="${k}"><span class="cap" style="${tone(COLORS.lav)}">${lico('wind')}</span><span class="rt"><b>${b.n}</b><small>${b.why}</small></span><span class="num muted">${b.min} min</span></button>`).join('') + '</div>';
  h += `<div class="card"><h2 class="ch">Wind-down</h2><ul class="tips"><li>Get up at the same time every day, weekends too. It sets your body clock, and makes getting up easier.</li><li>Start winding down an hour before lights out: dim lights, no work, phone away from the bed.</li><li>If worries keep you awake, write tomorrow’s to-dos down first. <button class="lnk" data-act="sl-tomorrow">Plan tomorrow</button></li></ul></div></div></div>`;
  if (S.night && x) h += `<div class="night" data-act="sl-nightoff"><b class="num" id="nt-clock">${V.fromMin(nowMin())}</b><span id="nt-left">${x.end ? 'Fades out in ' + Math.max(1, Math.ceil((x.end - Date.now()) / 60000)) + ' min' : 'Playing until you stop it'}</span><button class="btn" data-act="sl-stop">Stop sound</button><small>Tap anywhere to go back</small></div>`;
  return h;
}
function sleepSetHTML() {
  const L = S.lsh;
  return `<div class="sh-h"><h2>Sleep times</h2>${xBtn}</div><p class="sub">Pick the time you want to get up every day, then how much sleep you need. Dingus works back to a lights-out time.</p>` +
    `<div class="fld"><label for="sl-wake">Get up at</label><input type="time" id="sl-wake" class="tin tsm" value="${esc(L.wake)}"></div>` +
    `<div class="fld"><span class="lb">Sleep</span><div class="seg">${[[420, '7h'], [450, '7½h'], [480, '8h'], [510, '8½h'], [540, '9h']].concat([420, 450, 480, 510, 540].includes(L.need) ? [] : [[L.need, hm(L.need)]]).map(([v, l]) => `<button data-act="sl-need" data-v="${v}" aria-pressed="${L.need === v}">${l}</button>`).join('')}</div>` +
    '<p class="hint2">Most adults need 7 to 9 hours. Lights out is that long before you get up.</p></div>' +
    `<div class="fld"><label for="sl-caf">Last coffee or tea by</label><input type="time" id="sl-caf" class="tin tsm" value="${esc(L.caf || '14:00')}"><p class="hint2">Caffeine keeps working for hours: a 2023 review found coffee needs about 9 hours before bed to stop cutting your sleep.</p></div>` +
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
    pv.innerHTML = `<div class="pv-h"><span class="cap" style="${tone(COLORS[c.c])}">${lico(c.i)}</span><b>${q.k === 'in' ? '+' : ''}${gbpX(q.p)}${q.note ? ' · ' + esc(q.note) : ''}</b></div><div class="chips">` +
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
  if (q.need || !LS.money || vlStop()) return false;
  const id = newId(), t = { k: q.k, p: q.p, c: q.c, n: q.note.slice(0, 80), d: todayStr(), at: Date.now() };
  putTx(id, t);
  toast((q.k === 'in' ? 'Added ' : 'Logged ') + gbpX(q.p) + (q.k === 'in' ? '' : ' · ' + mcat(q.c).n), () => dropTx(id, ymOf(t.d)));
  return true;
}

/* =====================================================================================================
   ON TODAY, IN THE BAR ABOVE THE ADD BOX, AND ON THE CLOCK
   ===================================================================================================== */
function alertTile(x) {
  const { s, n } = x, big = n === 0 ? '!' : n;
  const small = s.trial ? (n === 0 ? 'Free trial ends today' : n === 1 ? 'Free trial ends tomorrow' : 'days left of free trial') : n === 0 ? 'Payment today' : n === 1 ? 'Renews tomorrow' : T2('days until it renews', ruN(n, 'день', 'дня', 'дней') + ' до продления');
  return `<button class="due${n <= 1 ? ' hot' : ''}" data-act="sub-edit" data-sid="${esc(s.id)}" style="${tone(COLORS.peri)}"><b class="num">${big}</b><span class="dt"><span class="dl">${small}</span><span class="dn">${esc(s.n)}${mHid() ? '' : ' · ' + gbp(s.p)}</span></span></button>`;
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
const lifeAwake = () => !!(S.glive && S.view === 'life' && S.life === 'gym' && (S.glive.re || Date.now() - USED < 10 * 60000)); // not for a workout you forgot to finish
function lifeDaily() {
  if (S.lastLifeDay !== todayStr()) { S.lastLifeDay = todayStr(); moneyCatchUp(); }
  const ae = document.activeElement;
  if (S.view === 'life' && !S.sheet && !S.glive && !(ae && ae.closest && ae.closest('main input')) && Math.floor(Date.now() / 60000) !== Math.floor((S.drawnAt || 0) / 60000)) render();
}
beat(() => { gymTick(); sleepTick(); nightTick(); keepSync(); }, 1000);

/* =====================================================================================================
   SHARED FROM ANOTHER APP (Android: Share → Dingus)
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
  return `<div class="sh-h"><h2>Save to Dingus</h2>${xBtn}</div>` +
    `<div class="shbox">${L.title ? `<b>${esc(L.title)}</b>` : ''}${L.text ? `<p>${esc(L.text.slice(0, 280))}${L.text.length > 280 ? '…' : ''}</p>` : ''}${L.url ? `<small>${esc(L.url.slice(0, 90))}</small>` : ''}</div>` +
    `<div class="shopt"><div class="sho-t"><span class="cap" style="${tone(COLORS.peri)}">${I.list}</span><span><b>As a task</b><small>“${esc(title)}”${L.url ? ', with the link in its notes' : ''}</small></span></div>` +
    `<div class="seg sm">${[['today', 'Today'], ['week', 'This week'], ['none', 'No date']].map(([k, l]) => `<button data-act="sh-when" data-v="${k}" aria-pressed="${L.when === k}">${l}</button>`).join('')}</div>` +
    `<button class="btn${many || L.p ? '' : ' pri'} wide" data-act="sh-task">Add task</button></div>` +
    (L.items.length ? `<div class="shopt"><div class="sho-t"><span class="cap" style="${tone(COLORS.peach)}">${lico('cart')}</span><span><b>On the shopping list</b><small>${esc(L.items.slice(0, 6).map(i => i.n).join(', ') + (L.items.length > 6 ? '…' : ''))}</small></span></div><button class="btn${many && !L.p ? ' pri' : ''} wide" data-act="sh-shop">Add ${plural(L.items.length, 'item')}</button></div>` : '') +
    (L.p ? `<div class="shopt"><div class="sho-t"><span class="cap" style="${tone(COLORS.mint)}">${lico('pound')}</span><span><b>As spending</b><small>${gbpX(L.p)}, today</small></span></div><button class="btn pri wide" data-act="sh-spend">Log ${gbpX(L.p)}</button></div>` : '');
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
  if (k === 'stmt') return stmtHTML();
  if (k === 'expick') return S.lpick ? pickHTML() : '';
  if (k === 'plan') return S.lplan ? planHTML() : '';
  if (k === 'breathe') return S.br ? breatheHTML() : '';
  if (k === 'gdone') return S.glive && S.lsh ? gFinishHTML() : '';
  if (!S.lsh) return '';
  return k === 'spend' ? spendHTML() : k === 'msetup' ? msetupHTML() : k === 'sub' ? subHTML() : k === 'item' ? itemHTML() : k === 'shopdone' ? shopDoneHTML()
    : k === 'exm' ? exmHTML() : k === 'wview' ? wviewHTML() : k === 'sleepset' ? sleepSetHTML() : k === 'shared' ? sharedHTML() : '';
}
function lifeClose(was) {
  if (was === 'mlock') S.lk = null; // a code on screen is forgotten here
  if (was === 'breathe' && S.br) { clearTimeout(S.br.t); S.br = null; }
  if (LIFE_SHEETS.has(was)) { S.lsh = null; S.lpick = null; S.lplan = null; }
  if (was === 'stmt') S.stm = null; // the statement is let go of here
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
    case 'sp-edit': { const id = b.closest('[data-iid]').dataset.iid, x = S.shop.items[id]; if (x) { S.lsh = { id, n: x.n, q: x.q || 1, c: x.c || 'other', p: x.p ? (x.p / 100).toFixed(2) : '', nt: x.nt || '', st: x.st || '' }; openSheet('item'); } break; }
    case 'sp-again': { const h = S.shop.hist[b.dataset.k]; if (h) shopAdd([{ n: h.n, q: 1 }]); break; }
    case 'sp-clear': { const n = clearTicked(); toast(plural(n, 'item') + ' cleared'); break; }
    case 'sp-done': { const tro = shopItems().filter(x => x.done).reduce((a, x) => a + (x.p || 0) * (x.q || 1), 0); S.lsh = { amt: tro ? (tro / 100).toFixed(2) : '', store: S.shopSt || '' }; } openSheet('shopdone'); setTimeout(() => { const el = $('#sp-amt'); if (el) el.focus(); }, 80); break;
    case 'sp-skip': { const n = clearTicked(); closeSheet(); toast(plural(n, 'item') + ' cleared'); break; }
    case 'sp-donesave': {
      const p = pence(L.amt); if (!p || p < 0) { toast('Type what you paid, like 23.40'); break; }
      if (vlStop()) break;
      const n = clearTicked(), id = newId(), t = { k: 'out', p, c: 'groc', n: (L.store.trim() || 'Food shop') + ' · ' + plural(n, 'item'), d: todayStr(), at: Date.now() };
      putTx(id, t); closeSheet(); toast('Logged ' + gbpX(p) + ' as groceries', () => dropTx(id, ymOf(t.d))); break;
    }
    case 'it-q': L.q = Math.max(1, Math.min(99, L.q + num(v))); renderSheet(); break;
    case 'it-aisle': L.c = v; renderSheet(); break;
    case 'it-save': { if (!L.n.trim()) { toast('Give it a name'); break; } const x = S.shop.items[L.id], pp = pence(L.p), part = { items: { [L.id]: { n: cap(L.n.trim()), q: L.q, c: L.c, p: pp && pp > 0 ? pp : null, nt: (L.nt || '').trim().slice(0, 60), st: L.st || '' } } }; if (pp > 0) part.hist = { [skey(L.n)]: { n: cap(L.n.trim()), c: L.c, p: pp } }; if (x && x.c !== L.c) part.cat = { [skey(L.n)]: L.c }; saveShop(part); closeSheet(); break; }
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
    case 'sl-set': { const s = SLP(); S.lsh = { wake: s.wake, need: s.need, caf: s.caf || '14:00' }; openSheet('sleepset'); break; }
    case 'sl-need': L.need = num(v); renderSheet(); break;
    case 'sl-save': if (/^\d{2}:\d{2}$/.test(L.wake)) { setSleep({ wake: L.wake, need: L.need, caf: /^\d{2}:\d{2}$/.test(L.caf || '') ? L.caf : '14:00' }); closeSheet(); render(); remindSync(); } else toast('Pick a time to get up'); break;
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
  if (id === 'sub-p' && L) { L.amt = t.value; if (L.cur !== 'GBP' && !L.gbpOwn) { bRateFill(L); const g = $('#sub-g'); if (g) g.value = L.gbp || ''; } return true; }
  if (id === 'sub-g' && L) { L.gbp = t.value; L.gbpOwn = true; return true; }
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
  if (id === 'sl-caf' && L) { L.caf = t.value; return true; }
  return false;
}
function lifeChange(e) {
  const t = e.target, id = t.id || '', L = S.lsh;
  if (id === 'm-date' && L) { if (t.value) { L.d = t.value; renderSheet(); } return true; }
  if (id === 'sub-warn' && L) { L.warn = +t.value; return true; }
  if (id === 'sub-trial' && L) { L.trial = t.checked; renderSheet(); return true; }
  if (id === 'gd-plan' && L) { L.saveAs = t.checked; renderSheet(); return true; }
  if (id === 'sl-wake' && L) { L.wake = t.value; return true; }
  if (id === 'sl-caf' && L) { L.caf = t.value; return true; }
  return ['m-amt', 'm-note', 'ms-bal', 'ms-payp', 'ms-payd', 'sub-n', 'sub-p', 'sub-g', 'sub-next', 'it-n', 'sp-amt', 'sp-store', 'pl-n', 'ex-q', 'gd-name', 'g-name', 'sl-vol'].includes(id) || /^g[wr]-/.test(id);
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
  const sealed = vlOn(); // encrypted: it's only in "docs", still sealed
  return { money: sealed ? undefined : S.money, moneyMonths: sealed ? undefined : S.mtx, shop: S.shop, gym: S.gym ? { plans: S.gym.plans, custom: S.gym.custom } : null, gymMonths: S.gwk };
}
function lifeImport(d) {
  if (!d || typeof d !== 'object') return;
  const obj = x => x && typeof x === 'object' && !Array.isArray(x);
  if (vlMiss()) { if (obj(d.money)) vlStop(); d = Object.assign({}, d, { money: null, moneyMonths: null }); }
  if (obj(d.money)) saveMoney({ bal: d.money.bal || null, pay: d.money.pay || null, subs: d.money.subs || {}, learn: d.money.learn || {}, goals: d.money.goals || {} });
  if (obj(d.moneyMonths)) for (const m in d.moneyMonths) if (/^\d{4}-\d{2}$/.test(m) && obj(d.moneyMonths[m])) { S.mtx[m] = Object.assign({}, S.mtx[m], d.moneyMonths[m]); txPut(m, d.moneyMonths[m]); }
  if (obj(d.shop)) saveShop({ items: d.shop.items || {}, hist: d.shop.hist || {}, cat: d.shop.cat || {}, cards: d.shop.cards || {}, usual: d.shop.usual || null });
  if (obj(d.gym)) saveGym({ plans: d.gym.plans || {}, custom: d.gym.custom || {} });
  if (obj(d.gymMonths)) for (const m in d.gymMonths) if (/^\d{4}-\d{2}$/.test(m) && obj(d.gymMonths[m])) { S.gwk[m] = Object.assign({}, S.gwk[m], d.gymMonths[m]); mergeTo(LS.gmonths && LS.gmonths.doc(m), 'gm' + m, { w: d.gymMonths[m] }); }
}

/* =====================================================================================================
   HOME: the first screen, and the parts that tie Dingus's areas together.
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
    S.me = { days: x.days || {}, weeks: x.weeks || {}, cd: x.cd || {} };
    if (S.view === 'home' || (S.view === 'life' && S.life === 'pet')) scheduleRender();
  }, () => {});
}
function saveMe(part) { S.me = deep(S.me, part); mergeTo(HS.me, 'me', part); XPC = null; scheduleRender(); }
const meDay = (d = todayStr()) => (S.me.days || {})[d] || {};
function homeLog(k) { const td = todayStr(); saveMe({ days: { [td]: { [k]: (meDay(td)[k] || 0) + 1 } } }); }

/* ---------- areas and Home's layout (Settings: home, areas, comp) ---------- */
const AREAS = [['money', 'Money'], ['shop', 'Shopping'], ['gym', 'Gym'], ['sleep', 'Sleep'], ['food', 'Food'], ['phone', 'Phone time']];
const inApp = () => !!(window.Capacitor && typeof Capacitor.isNativePlatform === 'function' && Capacitor.isNativePlatform());
const areaHere = k => k !== 'phone' || inApp() || phoneHasData(); // phone time is read by the phone app; the laptop shows what it saved
const areaOn = k => areaHere(k) && (S.settings.areas || {})[k] !== false;
const HCARDS = [['arc', 'Day arc and energy'], ['mode', 'Morning and evening'], ['glance', 'At a glance'], ['pet', 'Companion'], ['today', 'Today'], ['habits', 'Habits'], ['focus', 'Focus'],
  ['gym', 'Gym', 'gym'], ['money', 'Money', 'money'], ['shop', 'Shopping', 'shop'], ['sleep', 'Sleep', 'sleep'], ['food', 'Food', 'food'], ['phone', 'Phone time', 'phone'], ['week', 'This week'], ['insight', 'Insight']];
const DEFCHIPS = ['next', 'tasks', 'habits', 'focus', 'left', 'alarm'];
function homeCfg() {
  const h = S.settings.home || {}, all = HCARDS.map(c => c[0]), order = (Array.isArray(h.order) ? h.order : []).filter(k => all.includes(k));
  for (const k of all) if (!order.includes(k)) { const prev = all.slice(0, all.indexOf(k)).reverse().find(x => order.includes(x)); order.splice(prev ? order.indexOf(prev) + 1 : 0, 0, k); }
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
  if (v === 'life') return lifeGo(S.view === 'life' || navTabs().includes(S.life) ? null : S.life);
  if (NAVP[v]) { const was = S.view === 'life' && S.life === v; lifeGo(v); if (was) { const lv = $('#main .lv'); if (lv) lv.scrollTo({ top: 0, behavior: 'smooth' }); } return; }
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
const QT = [['task', 'Task', 'list', null], ['event', 'Event', 'cal', 'peri'], ['habit', 'Habit', 'check', 'sage'], ['money', 'Spend', 'pound', 'mint'], ['shop', 'Shop', 'cart', 'peach'], ['gym', 'Gym', 'gym', 'sky'], ['food', 'Food', 'food', 'sage'], ['alarm', 'Alarm', 'alarm', 'lav']];
const ctxScreen = () => S.view === 'life' && (S.life === 'money' || S.life === 'shop');
const qctx = () => S.addCtx === 'task' ? null : S.addCtx || (ctxScreen() ? S.life : null);
function qtypesHTML() {
  const cur = qctx() || 'task';
  return QT.filter(([k]) => !['money', 'shop', 'gym', 'food'].includes(k) && k !== 'alarm' || areaOn(k === 'alarm' ? 'sleep' : k)).map(([k, l, ic, c]) =>
    `<button type="button" class="qt" data-act="qt" data-v="${k}"${k === 'gym' || k === 'alarm' || k === 'food' ? '' : ` aria-pressed="${k === cur}"`} style="${c ? tone(COLORS[c]) : '--tc:var(--acc)'}">${k === 'habit' ? CHECK : k === 'task' ? I.list : k === 'event' ? I.cal : k === 'alarm' ? hico('alarm') : lico(ic)}<span>${l}</span></button>`).join('');
}
function homePlaceholder() {
  const c = S.addCtx;
  if (c === 'task') return isWide() ? 'Add a task… e.g. gym mon 18:00 1h every week' : 'Add a task…';
  if (c === 'money') return isWide() ? 'Log spending… e.g. £4.50 meal deal, or +£20 from mum' : 'e.g. 4.50 lunch';
  if (c === 'shop') return isWide() ? 'Add to the shopping list… e.g. milk, 2 bread, eggs' : 'Add milk, eggs…';
  if (c === 'habit') return isWide() ? 'New habit… e.g. drink water, or gym mon wed fri 18:00' : 'e.g. drink water, gym mon wed';
  if (c === 'event') return isWide() ? 'Add an event… e.g. dinner with Sam fri 19:00 to 21:00' : 'e.g. dinner fri 19:00 to 21:00';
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
const parseQA = v => billParse(v) || homeParse(v) || lifeParse(v) || V.parse(v, new Date());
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
  if (v === 'food') { closeAdd(); lifeGo('food'); foodAdd(mealNow()); return; }
  S.addCtx = v; S.adding = true; S.qaTask = null; qaSync(); reparse();
  const qi = $('#qain'); if (qi) qi.focus();
}
function homeParse(v) { return S.addCtx === 'habit' ? habitParse(v) : S.addCtx === 'event' ? Object.assign(V.parse(v, new Date()), { event: true, deadline: null }) : null; }
function homePreview(q, pv) {
  $('#qaadd').disabled = !store.habits;
  pv.innerHTML = habitPreview(q);
  pv.hidden = false;
}
function homeSubmit(q) {
  if (!store.habits) return false;
  if (q.ask) { askHabit(q); return false; } // it has a date in it: ask first, never guess
  addHabitNamed(q.title, q); S.addCtx = null; qaSync(); // the next thing you type is a task again
  return true;
}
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
function petMood() {
  if (Date.now() < (S.purrUntil || 0)) return { k: 'purr' }; // being stroked
  const hop = Date.now() - (S.petHop || 0); if (hop < 800) return { k: 'hop', d: hop };
  const f = S.focus, st = f && fstate(f); if (st && st.phase === 'work' && !f.pausedAt) return { k: 'read' };
  if (areaOn('sleep') && S.settings.sleep && windState() !== 'day') return { k: 'sleepy' };
  return { k: '' };
}
// An open book for the companion to read while you focus (drawn in the creature's 120×124 space)
const PBOOK = '<svg class="pbook" viewBox="0 0 120 124" aria-hidden="true"><path d="M60 97c-9-4-19-5-28-3v19c9-2 19-1 28 3 9-4 19-5 28-3V94c-9-2-19-1-28 3z" fill="#5B6CF0"/>' +
  '<path d="M60 95c-8-4-17-5-25-3v16c8-2 17-1 25 3z" fill="#FFF6E6" stroke="#C9B48E" stroke-width=".8"/><path d="M60 95c8-4 17-5 25-3v16c-8-2-17-1-25 3z" fill="#F4E6CC" stroke="#C9B48E" stroke-width=".8"/>' +
  '<path d="M60 95v16" stroke="#C9B48E" stroke-width="1.2"/><path d="M40 97.5q8-1 16 1.5M40 101.5q8-1 16 1.5M64 99q8-2.5 16-1.5M64 103q8-2.5 16-1.5" stroke="#B9A47E" stroke-width="1"/>' +
  '<ellipse cx="36" cy="103" rx="6" ry="4.5" fill="var(--pb)"/><ellipse cx="84" cy="103" rx="6" ry="4.5" fill="var(--pb)"/></svg>';
const petSVG = (P, big, M = petMood()) => `<span class="pet s${P.s}${P.today >= 100 ? ' full' : ''}${big ? ' big' : ''}${M.k ? ' ' + M.k : ''}${petWorn('hat') ? ' wh' : ''}" aria-hidden="true"${M.k === 'hop' ? ` style="--hd:-${M.d}ms"` : ''}><span class="pw" style="--pb:${petBeast().fur[1]}">${petBed()}${petDress(beastSVG(petBeast()))}${PBOOK}</span>` + (M.k === 'sleepy' ? '<i class="zz">z<b>z</b></i>' : '') +
  (P.s >= 5 ? CROWN : '') + (P.today >= 100 ? '<i class="spk"></i><i class="spk"></i><i class="spk"></i>' : '') + '</span>';
const energyText = e => e >= 100 ? 'Full of energy. Anything else today is a bonus.' : e >= 50 ? 'Getting stronger.' : e > 0 ? 'Warming up.' : 'Ready when you are. Tick anything off to give it energy.';
// The companion on the start-up screen: drawn from your data when it's there, otherwise from the last saved look
function petKeep() {
  if (!S.uid || !S.settingsLoaded) return null;
  const d = { n: petName(), html: petSVG(petInfo(), false, { k: '' }) };
  try { localStorage.setItem('vasek.pet', JSON.stringify(d)); } catch (_) {}
  return d;
}
function bootCat() {
  const box = $('#bootCat'); if (!box) return false;
  let d = null; try { d = petKeep(); } catch (_) {}
  if (!d) try { d = JSON.parse(localStorage.getItem('vasek.pet') || 'null'); } catch (_) {}
  if (!d || !d.html) return false;
  box.querySelector('.bc-pet').innerHTML = d.html; box.querySelector('.bc-name').textContent = d.n; box.classList.add('on');
  return true;
}
function petCard() {
  const P = petInfo(); petKeep();
  return `<button class="hc hpet${petBgCls()}" data-act="life-go" data-v="pet">${petSVG(P)}<span class="pt"><b translate="no">${esc(petName())}</b><small>Level ${P.lvl} · ${P.stage}</small>` +
    `<span class="pbar" aria-hidden="true"><i style="width:${Math.min(100, P.today)}%"></i></span><small>${P.today >= 100 ? 'Full of energy today' : 'Energy today: ' + P.today + ' of 100'}</small></span></button>`;
}
function petHTML() {
  const P = petInfo(), X = xpDays(), td = todayStr(), o = X[td] || {}, rules = XPR.filter(r => !r[4] || areaOn(r[4]));
  let h = `<div class="card pethero${petBgCls()}">${petSVG(P, true)}<div class="ph-t"><h2 translate="no" style="--wl:${Math.max(...petName().split(/\s+/).map(w => w.length))}">${esc(petName())}</h2><p class="muted">Level ${P.lvl} · ${P.stage}</p>` +
    `<span class="pbar" aria-hidden="true"><i style="width:${Math.min(100, P.today)}%"></i></span><p>${T2('Energy today:', 'Энергия сегодня:')} <b class="num">${P.today}</b> ${T2('of 100.', 'из 100.')} <span>${energyText(P.today)}</span></p><p class="note-s ph-hint">Stroke ${esc(petName())} or give them a tap to pet them.</p></div></div>`;
  h += petShopHTML();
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
  if (L.length) h += triHTML(L);
  h += hrow(I.list, open.length ? plural(open.length, 'task') + ' to do today' : 'Nothing planned for today',
    (first ? 'Next: ' + first.start + ' ' + esc(first.t.title) : open.length ? 'None at a set time' : 'Tap + to add something') + (e ? ' · finish around ' + (e.fin >= 1440 ? 'midnight' : V.fromMin(e.fin)) : ''));
  h += planWarnRow() + energyPlanRow();
  { const ev = extOn(td).filter(x => x.all || x.e > n); if (ev.length) h += hrow(I.cal, plural(ev.length, 'event') + ' today', esc(ev.slice(0, 3).map(x => (x.all ? '' : V.fromMin(x.s) + ' ') + x.t).join(', ') + (ev.length > 3 ? '…' : ''))); }
  if (areaOn('money') && !mHid()) { const s = safe(); if (s && s.pay) h += hrow(lico('pound'), gbp(Math.max(0, s.left), true) + ' to spend today', 'Until ' + shortDay(s.pay) + ', after bills'); }
  if (areaOn('sleep')) { const t = sleepTimes(); h += hrow(I.moon, 'Lights out ' + V.fromMin(t.lo) + ' tonight', 'For ' + hm(t.need) + ' of sleep before ' + V.fromMin(t.w)); }
  return h + `</div><div class="row2 hm-f"><button class="btn" data-act="hm-openday">Open today</button><button class="btn pri" data-act="hm-plan">${CHECK}Plan done</button></div></div>`;
}
function eveHTML() {
  const td = todayStr(), tm = V.addDays(td, 1), items = itemsOn(td), done = items.filter(o => o.done).length, H = habitsOn(td), hd = H.filter(x => hDone(x, td)).length;
  const st = [[done + '/' + items.length, 'tasks done']];
  if (H.length) st.push([hd + '/' + H.length, 'habits']);
  const fm = focusStats().mins; if (fm) st.push([hm(fm), 'focus']);
  if (areaOn('gym')) { const w = workouts().filter(w => V.ymd(new Date(w.s)) === td).length; if (w) st.push([w === 1 ? 'Done' : w + ' done', 'workout']); }
  if (areaOn('money') && !mHid()) st.push([gbp(allTx().filter(t => t.d === td && t.k === 'out').reduce((a, t) => a + t.p, 0), true), 'spent']);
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
const mGl = () => ({ v: '£•••', l: 'money is locked', go: 'money', c: COLORS.mint });
const GLANCE = {
  next: { n: 'Next up', get() { const n = nowMin(), o = itemsOn(todayStr()).find(o => !o.done && o.start && V.toMin(o.start) + (o.dur || 30) > n); return o ? { v: o.start, l: o.t.title, go: 'day', c: look(o.t).c } : { v: 'Free', l: 'nothing else at a set time', go: 'day' }; } },
  tasks: { n: 'Tasks left today', get() { const L = itemsOn(todayStr()), k = L.filter(o => !o.done).length; return { v: k, l: !L.length ? 'tasks today' : k ? 'tasks left today' : 'all done today', go: 'day' }; } },
  habits: { n: 'Habits', get() { const td = todayStr(), H = habitsOn(td); return H.length ? { v: H.filter(x => hDone(x, td)).length + '/' + H.length, l: 'habits ticked', go: 'habits', c: COLORS.sage } : null; } },
  focus: { n: 'Focus today', get() { return { v: hm(focusStats().mins), l: 'focus today', go: 'focus', c: COLORS.rose }; } },
  left: { n: 'Money left today', area: 'money', get() { if (mHid()) return mGl(); const s = safe(); return s && s.pay ? { v: gbp(Math.abs(s.left), true), l: s.left >= 0 ? 'left to spend today' : 'over today', go: 'money', c: COLORS.mint } : { v: gbp(weekSpent(), true), l: 'spent this week', go: 'money', c: COLORS.mint }; } },
  spent: { n: 'Spent today', area: 'money', get() { if (mHid()) return mGl(); const td = todayStr(); return { v: gbp(allTx().filter(t => t.d === td && t.k === 'out').reduce((a, t) => a + t.p, 0), true), l: 'spent today', go: 'money', c: COLORS.mint }; } },
  gym: { n: 'Workouts this week', area: 'gym', get() { const g = gymWeek(); return { v: g.n, l: g.n === 1 ? 'workout this week' : 'workouts this week', go: 'gym', c: COLORS.sky }; } },
  shop: { n: 'Shopping list', area: 'shop', get() { return { v: shopItems().filter(i => !i.done).length, l: 'to buy', go: 'shop', c: COLORS.peach }; } },
  bed: { n: 'Lights out', area: 'sleep', get() { return { v: V.fromMin(sleepTimes().lo), l: 'lights out', go: 'sleep', c: COLORS.lav }; } },
  streak: { n: 'Best habit streak', get() { const td = todayStr(); let b = 0; for (const x of habitList()) b = Math.max(b, streaks(x, td).cur); return b ? { v: days(b), l: 'best habit streak', go: 'habits', c: COLORS.sage } : null; } },
  week: { n: 'Done this week', get() { const X = xpDays(), mon = V.mondayOf(todayStr()); let n = 0; for (let i = 0; i < 7; i++) n += (X[V.addDays(mon, i)] || {}).t || 0; return { v: n, l: 'tasks done this week', go: 'week' }; } },
  energy: { n: 'Companion energy', get() { const p = petInfo(); return { v: Math.min(100, p.today) + '%', l: 'energy today', go: 'pet', c: COLORS.butter }; } },
  bill: { n: 'Next payment', area: 'money', get() { const s = subList()[0]; if (!s) return null; const n = dayDiff(todayStr(), s.next); return { v: n <= 0 ? 'Today' : n === 1 ? 'Tmrw' : n + ' days', l: s.n + (mHid() ? '' : ' · ' + gbp(s.p)), go: 'money', c: COLORS.peri }; } },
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
    case 'arc': return arcCard();
    case 'ready': return readyCard();
    case 'mode': { const m = modeNow(); return m === 'morn' ? mornHTML() : m === 'eve' ? eveHTML() : ''; }
    case 'glance': return glanceHTML();
    case 'pet': return petCard();
    case 'today': return todayCard();
    case 'habits': return `<div class="hc hhab">${habitsBlock(todayStr())}</div>`;
    case 'focus': return focusTile();
    case 'gym': case 'money': case 'shop': case 'sleep': case 'food': case 'phone': return areaTile(k, 'hc half');
    case 'week': return weekCard();
    case 'insight': return insightCard();
    case 'count': return countCard();
  }
  return '';
}
const EST = { arc: 2, pet: 1.3, today: 2.6, habits: 1.4, focus: 2, gym: 2, money: 2, shop: 2, sleep: 2, food: 2, phone: 2, week: 2.4, insight: 2.2 };
function homeHTML() {
  const C = homeCfg(), parts = C.order.filter(k => cardOn(k, C)).map(k => [k, homeCard(k)]).filter(x => x[1]);
  let h = '<section class="home" data-keep><div class="hx">' + remCheckHTML() + hfixCard();
  if (!isWide()) {
    const half = k => ['focus', 'gym', 'money', 'shop', 'sleep', 'food', 'phone'].includes(k);
    let run = 0;
    const out = parts.map(([k, html], i) => { run = half(k) ? run + 1 : 0; const lone = half(k) && run % 2 === 1 && !(parts[i + 1] && half(parts[i + 1][0])); return lone ? html.replace('class="hc half', 'class="hc half solo') : html; });
    h += '<div class="hgrid">' + out.join('') + '</div>';
  }
  else {
    const top = parts.filter(([k]) => k === 'arc' || k === 'mode' || k === 'glance'), rest = parts.filter(([k]) => k !== 'arc' && k !== 'mode' && k !== 'glance');
    const n = window.innerWidth >= 1400 ? 3 : 2, cols = Array.from({ length: n }, () => ({ h: 0, a: [] }));
    for (const [k, html] of rest) { const c = cols.reduce((a, b) => b.h < a.h - 0.3 ? b : a); c.a.push(html); c.h += EST[k] || 2; }
    h += top.map(x => x[1]).join('') + `<div class="hcols c${n}">` + cols.map(c => `<div class="hcol">${c.a.join('')}</div>`).join('') + '</div>';
  }
  return h + `<div class="hfoot"><button class="btn" data-act="h-edit">${hico('edit')}Edit Home</button></div></div></section>`;
}
function homeTick() {} // Home now redraws on the minute with the rest (tick in app.js)

/* ---------- Edit Home ---------- */
function heditHTML() {
  const C = homeCfg();
  let h = `<div class="sh-h"><h2 id="shTitle">Edit Home</h2>${xBtn}</div>`;
  h += '<div class="fld"><span class="lb">Areas</span><p class="note-s">Turn off what you don’t use. It disappears from Home, Life and the + button. Nothing is deleted, and you can turn it back on here.</p>' +
    '<div class="hel">' + AREAS.filter(([k]) => areaHere(k)).map(([k, n]) => `<label class="tog"><input type="checkbox" data-area="${k}"${areaOn(k) ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>${n}</b></span></label>`).join('') + '</div></div>';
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
    for (const x of H) if (st[x.id] && st[x.id] <= d && hDue(x, d)) hn++;
    const n = (o.t || 0) + (o.h || 0); if (n > r.bestN) { r.bestN = n; r.best = d; }
  }
  for (const x of allTx()) if (x.k === 'out' && x.d >= mon && x.d <= end) r.m += x.p;
  r.hp = hn ? Math.round(hd / hn * 100) : null;
  return r;
}
function openWR() {
  const R = revWeek(), P = V.addDays(R, 7);
  S.wr = { step: 0, R, P, goals: ((S.me.weeks[P] || {}).goals || []).map(g => g.t).concat(['', '', '']).slice(0, 3), prep: wrPrepFirst(R) };
  S.rvPick = null; openSheet('wrev');
  if (S.wr.prep) { const W = S.wr; setTimeout(() => { if (S.wr === W && W.prep) { W.prep = 0; W.reveal = 1; if (S.sheet === 'wrev') renderSheet(); } }, reduceMo() ? 900 : 2700); }
}
function wrLeft() {
  const td = todayStr(), W = S.wr;
  return [...S.tasks.values()].filter(t => !t.repeat && !t.done && ((t.date && t.date < td) || (!t.date && t.week && t.week <= W.R)))
    .sort((a, b) => (a.date || a.week || '').localeCompare(b.date || b.week || ''));
}
const cmpN = (a, b, w) => a === b ? 'Same as the week before' : Math.abs(a - b) + ' ' + (a > b ? 'more' : w || 'fewer') + ' than the week before';
function wrHTML() {
  const W = S.wr; if (!W) return '';
  if (W.prep) return wrPrepHTML();
  const td = todayStr(), pl = W.P === V.mondayOf(td) ? 'This week' : 'Next week', steps = ['Your week', 'Leftovers', pl];
  let h = `<div class="sh-h">${W.step ? `<button class="ib" data-act="wr-back" aria-label="Back">${I.left}</button>` : ''}<h2 id="shTitle">Weekly review</h2>${xBtn}</div>` +
    `<div class="wr-st" aria-label="Step ${W.step + 1} of 3">${steps.map((s, i) => `<span class="${i === W.step ? 'on' : i < W.step ? 'dn' : ''}">${s}</span>`).join('')}</div>`;
  if (W.step === 0) {
    const a = weekStats(W.R), b = weekStats(V.addDays(W.R, -7)), cur = W.R === V.mondayOf(td);
    h += `<p class="sub">Week ${isoWeek(W.R)}: ${V.ddmm(W.R)} to ${V.ddmm(V.addDays(W.R, 6))}${cur ? ', so far' : ''}.</p><div class="wrs${W.reveal ? ' wr-reveal' : ''}">`; W.reveal = 0;
    h += `<div><b class="num">${a.t}</b><span>tasks done</span><small>${cmpN(a.t, b.t)}</small></div>`;
    h += `<div><b class="num">${hm(a.f)}</b><span>of focus</span><small>${a.f === b.f ? 'Same as the week before' : hm(Math.abs(a.f - b.f)) + (a.f > b.f ? ' more' : ' less') + ' than the week before'}</small></div>`;
    if (a.hp != null) h += `<div><b class="num">${a.hp}%</b><span>of habits ticked</span><small>${b.hp == null || a.hp === b.hp ? 'Same as the week before' : Math.abs(a.hp - b.hp) + ' points ' + (a.hp > b.hp ? 'higher' : 'lower') + ' than the week before'}</small></div>`;
    if (areaOn('gym')) h += `<div><b class="num">${a.w}</b><span>${a.w === 1 ? 'workout' : 'workouts'}</span><small>${cmpN(a.w, b.w)}</small></div>`;
    if (areaOn('money') && !mHid()) h += `<div><b class="num">${gbp(a.m, true)}</b><span>spent</span><small>${a.m === b.m ? 'Same as the week before' : gbp(Math.abs(a.m - b.m), true) + (a.m > b.m ? ' more' : ' less') + ' than the week before'}</small></div>`;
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
    for (const x of H) if (!hWk(x) && st[x.id] && st[x.id] <= d && hDue(x, d)) { hn++; if ((x.doneDates || {})[d]) h++; }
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
  return `<div class="iv-d" style="${col ? tone(col) : '--tc:var(--acc)'}">` + vals.map((v, i) => `<div class="ivd${i === hi && v ? ' hi' : ''}"><em class="num">${fmt(v)}</em><i style="height:${Math.max(3, Math.round(v / mx * 56))}px"></i><span>${V.DAY_SHORT[i + 1].slice(0, 1)}</span></div>`).join('') + '</div>';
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
      for (let d = from; d < td; d = V.addDays(d, 1)) { if (!hDue(x, d)) continue; n++; if ((x.doneDates || {})[d]) k++; } return n >= 7 ? { x, p: k / n } : null; }).filter(Boolean).sort((a, b) => b.p - a.p);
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
  if (areaOn('money') && !mHid()) {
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
  sleepInsights(out); INC = out; INT = Date.now(); return out;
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
    row('review', hico('review'), tone(COLORS.peri), 'Review', reviewDueW() ? 'Your weekly review is ready' : 'Your week, patterns between areas, and the year in squares') +
    row('pet', hico('paw'), tone(COLORS.butter), esc(petName()), `Your companion · Level ${P.lvl} · ${P.stage}`) + '</div>';
}

/* ---------- year in pixels: everything, or one area ---------- */
const YMET = [['all', 'Everything', 'var(--acc)'], ['tasks', 'Tasks', 'var(--acc)'], ['habits', 'Habits', COLORS.sage], ['focus', 'Focus', COLORS.rose], ['gym', 'Gym', COLORS.sky, 'gym'], ['money', 'Spending', COLORS.mint, 'money']];
const ymetList = () => YMET.filter(m => !m[3] || (areaOn(m[3]) && !(m[3] === 'money' && mHid())));
const ymetSeg = k => `<div class="ymet" role="group" aria-label="What the squares show">${ymetList().map(([v, l]) => `<button class="chip" data-act="ymet" data-v="${v}" aria-pressed="${v === k}">${l}</button>`).join('')}</div>`;
function yearMetric(k0) {
  const k = ymetList().some(m => m[0] === k0) ? k0 : 'all', X = xpDays(), D = {}, col = YMET.find(m => m[0] === k)[2];
  const base = { k, col };
  if (k === 'tasks') { for (const d in X) if (X[d].t) D[d] = X[d].t; return Object.assign(base, { D, lvl: n => !n ? 0 : n < 2 ? 1 : n < 4 ? 2 : n < 7 ? 3 : 4, say: n => plural(n, 'task') + ' done', sum: (y, t, c, b) => t ? `<b class="num">${t}</b> tasks done in ${y}. Best day: ${V.fmtDay(b)}, with ${D[b]}.` : `No tasks ticked in ${y} yet.` }); }
  if (k === 'habits') { const H = habitList(), st = habitStarts();
    for (const d in X) if (X[d].h) { const n = H.filter(x => st[x.id] && st[x.id] <= d && hDue(x, d)).length; if (n) D[d] = Math.round(Math.min(1, X[d].h / n) * 100); }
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
  if (areaOn('money') && !mHid()) {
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
   PLUS: what was added in December 2026, after research into other "life OS" apps.
   - Bottom bar: Sleep gets its own place next to Focus (Material 3 allows 3 to 5 places, plus the add button).
     Which places sit there can be changed in Settings, like Samsung Health and Google Fit let you pick tabs.
   - Review: Insights, the weekly review and Year in pixels in one place, with three switches (This week,
     Patterns, Year). Patterns now include one-tap day tags (coffee late, alcohol, a late meal...) compared with
     the night's sleep, the way Sleep Cycle's "sleep notes" and Exist's correlations work. Patterns, not causes.
   - Countdowns to exams and key dates on Home (Rise and Structured both show "days until").
   - Plan your day warns when there's more planned than free time before you wind down (Sunsama's daily limit).
   - Habits can be "x times a week" instead of every day (Streaks, Habitify, Loop all offer this).
   - One morning summary notification instead of many, and nothing during sleep hours (Android's Bedtime mode idea).
   Data: me { cd:{id:{n,d}}, days:{date:{tg:{caf:true}}} }; habits get wk (times a week); settings get tabs, lang,
   msum (morning summary), quiet (sleep hours), bank (card payments from bank notifications).
   ===================================================================================================== */
const PX = { ext: null };

/* ---------- the bottom bar and the rail ---------- */
const NAVP = {
  cal: ['Calendar', '<svg class="i" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"/></svg>'],
  focus: ['Focus', '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V10M10 2.5h4M12 2.5V6M18.3 7.2l1.4-1.4"/></svg>'], // a stopwatch, drawn like the other tab icons
  sleep: ['Sleep', '<svg class="i" viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>'],
  life: ['Life', '<svg class="i" viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7" rx="2.2"/><rect x="13" y="4" width="7" height="7" rx="2.2"/><rect x="4" y="13" width="7" height="7" rx="2.2"/><rect x="13" y="13" width="7" height="7" rx="3.5"/></svg>'],
  money: ['Money', null], shop: ['Shopping', null], gym: ['Gym', null], food: ['Food', null], phone: ['Phone time', null], review: ['Review', null],
};
const NAVI = { money: 'pound', shop: 'cart', gym: 'gym', food: 'food', phone: 'phone', review: 'review' };
const DEFTABS = ['cal', 'focus', 'sleep', 'life'];
const navIcon = k => NAVP[k][1] || hico(NAVI[k]);
function navTabs() {
  const t = S.settings && Array.isArray(S.settings.tabs) ? S.settings.tabs : DEFTABS;
  const L = t.filter((k, i) => NAVP[k] && t.indexOf(k) === i && (!['money', 'shop', 'gym', 'sleep', 'food', 'phone'].includes(k) || areaOn(k))).slice(0, 4);
  return L.length >= 2 ? L : DEFTABS.filter(k => k !== 'sleep' || areaOn('sleep'));
}
function curTab() {
  if (S.view === 'home') return 'home';
  if (isCal(S.view)) return 'cal';
  if (S.view === 'focus') return 'focus';
  if (S.view === 'life') return S.life && navTabs().includes(S.life) ? S.life : 'life';
  return S.view;
}
let NAVSIG = '';
function navSync() {
  ruSync(); widgetSync();
  const T = navTabs(), sig = T.join() + '|' + (S.settings && S.settings.lang || '') + '|' + (isWide() && window.innerHeight > 760);
  if (sig === NAVSIG) return; NAVSIG = sig;
  const nb = (k, rail) => `<button data-act="tab" data-v="${k}">${k === 'home' ? '<svg class="i" viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/></svg>' : navIcon(k)}${rail ? '<span>' + (k === 'home' ? 'Home' : NAVP[k][0]) + '</span>' : (k === 'home' ? 'Home' : NAVP[k][0])}</button>`;
  const tb = $('.tabs');
  if (tb) {
    const plus = tb.querySelector('.tplus'), open = plus ? plus.getAttribute('aria-expanded') : 'false';
    // the + sits in the middle with the same number of places either side; Home is the lion picture at the top
    const half = Math.floor(T.length / 2);
    tb.innerHTML = T.slice(0, half).map(k => nb(k)).join('') + `<button class="tplus" data-act="plus" aria-label="Add" aria-expanded="${open}"><span class="pl"><svg class="i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></span></button>` + T.slice(half).map(k => nb(k)).join('');
    tb.style.gridTemplateColumns = `repeat(${T.length + 1},minmax(0,1fr))`;
    tb.classList.toggle('t6', T.length + 1 >= 6);
  }
  const rl = $('.rail');
  if (rl) {
    rl.querySelectorAll('[data-act=tab]').forEach(b => b.remove());
    const at = rl.querySelector('.rsp'), more = ['money', 'shop', 'gym', 'review'].filter(k => !T.includes(k) && (k === 'review' || areaOn(k)));
    at.insertAdjacentHTML('beforebegin', ['home'].concat(T).map(k => nb(k, true)).join(''));
    if (isWide() && window.innerHeight > 760) at.insertAdjacentHTML('beforebegin', more.map(k => nb(k, true)).join(''));
  }
}
function tabsSetHTML() {
  const T = navTabs(), all = ['cal', 'focus', 'sleep', 'life', 'review', 'money', 'shop', 'gym', 'food', 'phone'].filter(k => !['money', 'shop', 'gym', 'sleep', 'food', 'phone'].includes(k) || areaOn(k));
  return `<div class="fld"><span class="lb">Bottom bar</span><div class="chips tabpick">${all.map(k => { const i = T.indexOf(k);
    return `<button class="chip" data-act="tab-pick" data-v="${k}" aria-pressed="${i >= 0}">${i >= 0 ? '<b class="num">' + (i + 1) + '</b>' : ''}${navIcon(k)}${NAVP[k][0]}</button>`; }).join('')}</div>` +
    `<p class="note-s">Up to four places in the order you tap them, two either side of the +: ${T.map(k => NAVP[k][0]).join(', ')}. Tap a place to take it off or put it back. On your phone, tap the lion picture at the top to go Home.</p></div>`;
}
function tabPick(k) {
  let T = navTabs().slice();
  if (T.includes(k)) { if (T.length <= 2) return toast('Keep at least two places'); T = T.filter(x => x !== k); }
  else { if (T.length >= 4) return toast('Four places at most. Take one off first.'); T.push(k); }
  S.settings.tabs = T; saveSettings(); render(); renderSheet();
}

/* ---------- day tags: one tap for things that might affect sleep ---------- */
const TAGS = [['caf', 'Caffeine late'], ['alc', 'Alcohol'], ['meal', 'Big meal late'], ['ex', 'Evening workout'], ['scr', 'Screens in bed'], ['str', 'Stressed'], ['nap', 'Napped'], ['ill', 'Unwell']];
const tagLabel = k => k === 'caf' ? 'Caffeine after ' + cafTime() : (TAGS.find(t => t[0] === k) || [k, k])[1];
const tagsOn = d => (meDay(d).tg) || {};
function tagOn(d, k) {
  if (tagsOn(d)[k]) return true;
  if (k === 'ex' && areaOn('gym')) { const lo = sleepTimes().lo; return workouts().some(w => V.ymd(new Date(w.s)) === d && new Date(w.s).getHours() * 60 + new Date(w.s).getMinutes() >= (lo - 180 + 1440) % 1440 && new Date(w.s).getHours() >= 17); }
  return false;
}
function tagToggle(d, k) { const on = !!tagsOn(d)[k]; saveMe({ days: { [d]: { tg: { [k]: on ? null : true } } } }); buzz(8); }
const tagChips = d => `<div class="chips tagc" role="group" aria-label="Tags">${TAGS.map(([k]) => `<button class="chip" data-act="tg" data-d="${d}" data-v="${k}" aria-pressed="${!!tagsOn(d)[k]}">${esc(tagLabel(k))}</button>`).join('')}</div>`;
function tagsCard(d) {
  return `<div class="card"><h2 class="ch">Today<span class="cn">Tap anything that happened</span></h2>${tagChips(d)}<p class="note-s">Dingus compares the nights after these days with your other nights. You can also tag yesterday when you log your sleep.</p></div>`;
}

/* ---------- Review: this week, patterns, the year ---------- */
function reviewPageHTML() {
  const t = S.rvt || 'week';
  let h = `<div class="seg rvseg" role="group" aria-label="Review">${[['week', 'This week'], ['patterns', 'Patterns'], ['year', 'Year']].map(([k, l]) => `<button data-act="rv-t" data-v="${k}" aria-pressed="${t === k}">${l}</button>`).join('')}</div>`;
  if (t === 'patterns') return h + (areaOn('sleep') ? tagsCard(todayStr()) : '') + insightsHTML();
  if (t === 'year') {
    if (!S.year) S.year = +todayStr().slice(0, 4);
    return h + `<div class="rvy"><button class="ib" data-act="rv-y" data-v="-1" aria-label="Previous year">${I.left}</button><b class="num">${S.year}</b><button class="ib" data-act="rv-y" data-v="1" aria-label="Next year"${S.year >= +todayStr().slice(0, 4) ? ' disabled' : ''}>${I.chev}</button></div>` + yearHTML();
  }
  return h + weekReviewHTML();
}
function weekNums(mon, upto) {
  const X = xpDays(), o = { t: 0, f: 0, w: 0, pr: 0, h: 0, hn: 0, m: 0, sl: [], best: null };
  const H = habitList().filter(x => !hWk(x)), st = habitStarts(), sp = {};
  for (const t of allTx()) if (t.k === 'out' && t.d >= mon && t.d <= upto) sp[t.d] = (sp[t.d] || 0) + t.p;
  for (let i = 0; i < 7; i++) {
    const d = V.addDays(mon, i); if (d > upto) break;
    const x = X[d] || {};
    o.t += x.t || 0; o.f += x.f || 0; o.w += x.w || 0; o.pr += x.pr || 0; o.m += sp[d] || 0;
    for (const y of H) if (st[y.id] && st[y.id] <= d && hDue(y, d)) { o.hn++; if ((y.doneDates || {})[d]) o.h++; }
    if (!o.best || (x.t || 0) > (X[o.best] || {}).t) o.best = (x.t || 0) ? d : o.best;
    const n = S.sleep && S.sleep.nights && S.sleep.nights[d], c = n && nightCalc(n); if (c) o.sl.push(c.tst);
  }
  o.slAvg = o.sl.length ? Math.round(o.sl.reduce((a, b) => a + b, 0) / o.sl.length) : null;
  return o;
}
function weekReviewHTML() {
  const td = todayStr(), mon = V.mondayOf(td), lmon = V.addDays(mon, -7), dIn = dayDiff(mon, td);
  const A = weekNums(mon, td), B = weekNums(lmon, V.addDays(lmon, dIn)), BF = weekNums(lmon, V.addDays(lmon, 6));
  const cmp = (a, b, f, unit) => b == null ? '' : a === b ? 'Same as last week' : (a > b ? f(a - b) + ' more' : f(b - a) + ' less') + ' than by now last week';
  const tiles = [[A.t, 'tasks done', cmp(A.t, B.t, String), I.ok]];
  if (A.hn) tiles.push([Math.round(A.h / A.hn * 100) + '%', 'of daily habits ticked', B.hn ? cmp(Math.round(A.h / A.hn * 100), Math.round(B.h / B.hn * 100), x => x + ' points') : '']);
  tiles.push([hm(A.f), 'of focus', cmp(A.f, B.f, hm)]);
  if (areaOn('gym')) tiles.push([A.w, A.w === 1 ? 'workout' : 'workouts', cmp(A.w, B.w, String) + (A.pr ? ' · ' + plural(A.pr, 'new best') : '')]);
  if (areaOn('sleep') && A.slAvg != null) tiles.push([hm(A.slAvg), 'asleep a night, on average', B.slAvg != null ? cmp(A.slAvg, B.slAvg, hm) : '']);
  if (areaOn('money') && !mHid()) tiles.push([gbp(A.m, true), 'spent', cmp(A.m, B.m, x => gbp(x, true))]);
  let h = `<div class="card"><h2 class="ch">Week ${isoWeek(mon)}<span class="cn">${V.ddmm(mon)} to ${V.ddmm(V.addDays(mon, 6))}</span></h2><div class="rvt">` +
    tiles.map(([v, l, s]) => `<div><b class="num">${esc(String(v))}</b><span>${l}</span>${s ? `<small>${esc(s)}</small>` : ''}</div>`).join('') + '</div>';
  if (A.best) h += `<p class="note-s">Your most productive day so far: ${esc(V.DAY_LONG[V.weekday(A.best)])}, ${plural((xpDays()[A.best] || {}).t || 0, 'task')} done.</p>`;
  h += '</div>';
  const W = (S.me.weeks || {})[mon] || {}, G = W.goals || [];
  h += `<div class="card"><h2 class="ch">This week’s goals</h2>` + (G.length ? G.map((g, i) => `<div class="row hrow${g.done ? ' done' : ''}"><span class="rt"><span class="ti">${esc(g.t)}</span></span><button class="tick" data-act="rv-goal" data-v="${i}" aria-label="${g.done ? 'Not done' : 'Done'}" style="${tone(COLORS.peri)}"><i>${I.check}</i></button></div>`).join('')
    : '<p class="muted">No goals set for this week. The weekly review asks for up to three, and they sit on Home.</p>');
  h += `<button class="btn ${reviewDueW() ? 'pri ' : ''}wide" data-act="wr-open">${hico('review')}${W.done ? 'Do the weekly review again' : 'Do the weekly review'}</button><p class="note-s">About 5 minutes: look back, sort what’s left over, then plan next week. Dingus offers it on Sunday from 16:00 and on Monday.</p></div>`;
  h += `<div class="card"><h2 class="ch">Last week<span class="cn">${V.ddmm(lmon)} to ${V.ddmm(V.addDays(lmon, 6))}</span></h2><div class="rvt sm">` +
    [[BF.t, 'tasks'], [hm(BF.f), 'focus']].concat(areaOn('gym') ? [[BF.w, 'workouts']] : []).concat(areaOn('sleep') && BF.slAvg != null ? [[hm(BF.slAvg), 'sleep a night']] : []).concat(areaOn('money') && !mHid() ? [[gbp(BF.m, true), 'spent']] : [])
      .map(([v, l]) => `<div><b class="num">${esc(String(v))}</b><span>${l}</span></div>`).join('') + '</div></div>';
  return h;
}
function sleepInsights(out) { // nights after tagged days, and how sleep goes with the next day
  if (!areaOn('sleep') || !S.sleep) return;
  const N = {}; for (const n of nightList()) { const c = nightCalc(n); if (c) N[n.d] = Object.assign({ q: n.q, lat: n.lat }, c); }
  const td = todayStr(), D = []; for (let i = 70; i >= 1; i--) D.push(V.addDays(td, -i));
  const avg = (L, k) => L.reduce((a, x) => a + (x[k] || 0), 0) / L.length, found = [];
  for (const [k] of TAGS) {
    const A = [], B = [];
    for (const d of D) { const n = N[V.addDays(d, 1)]; if (n) (tagOn(d, k) ? A : B).push(n); }
    if (A.length < 3 || B.length < 3) continue;
    const a = Math.round(avg(A, 'tst')), b = Math.round(avg(B, 'tst')), la = A.filter(x => x.lat != null), lb = B.filter(x => x.lat != null);
    const lat = la.length >= 2 && lb.length >= 2 ? [Math.round(avg(la, 'lat')), Math.round(avg(lb, 'lat'))] : null;
    found.push({ k, d: Math.abs(a - b), out: { cross: true, title: tagLabel(k) + ' and sleep',
      text: (Math.abs(a - b) < 10 ? `After days tagged “${esc(tagLabel(k).toLowerCase())}”, you slept about the same as usual (${hm(Math.round((a + b) / 2))}).` : `After days tagged “${esc(tagLabel(k).toLowerCase())}”, you slept ${hm(Math.abs(a - b))} ${a < b ? 'less' : 'more'} on average: ${hm(a)}, against ${hm(b)} after other days.`) +
        (lat && Math.abs(lat[0] - lat[1]) >= 5 ? ` Falling asleep took about ${lat[0]} min, against ${lat[1]}.` : '') + ` From ${plural(A.length, 'tagged day')}.`,
      viz: vizCmp([['After ' + tagLabel(k).toLowerCase(), a, hm(a)], ['Other nights', b, hm(b)]], COLORS.lav) } });
  }
  found.sort((x, y) => y.d - x.d).slice(0, 4).forEach(f => out.unshift(f.out));
  const X = xpDays(), need = SLP().need, G = [], Bd = [];
  for (const d of D) { const n = N[d]; if (!n) continue; (n.tst >= need - 30 ? G : Bd).push({ t: (X[d] || {}).t || 0, f: (X[d] || {}).f || 0 }); }
  if (G.length >= 3 && Bd.length >= 3) {
    const a = avg(G, 't'), b = avg(Bd, 't'), fa = Math.round(avg(G, 'f')), fb = Math.round(avg(Bd, 'f'));
    out.push({ cross: true, title: 'Sleep and the next day', text: `On days after a full night (within 30 min of your ${hm(need)}), you finished ${one(a)} tasks and focused ${hm(fa)} on average. After shorter nights: ${one(b)} tasks and ${hm(fb)}.`,
      viz: vizCmp([['After a full night', a, one(a)], ['After a short night', b, one(b)]], COLORS.lav) });
  }
}

/* ---------- countdowns to exams and key dates ---------- */
const cdList = () => kept(S.me.cd).map(([id, c]) => Object.assign({ id }, c)).filter(c => c.d && c.d >= todayStr()).sort((a, b) => a.d.localeCompare(b.d));
const EXAMW = /\b(exam|exams|test|deadline|assessment|submission|coursework|essay due|viva|presentation|quiz|mock)\b|экзамен|зач[её]т|дедлайн|контрольн/i;
function countCard() {
  const L = cdList();
  if (!L.length) return `<div class="hc hcd"><div class="hc-h"><h2>Countdowns</h2></div><p class="hc-e">Add an exam, a deadline or a trip, and see the days left here.</p><div class="row2"><button class="btn" data-act="cd-new">${lico('plus')}Add a countdown</button></div></div>`;
  return `<div class="hc hcd"><div class="hc-h"><h2>Countdowns</h2><button class="lnk" data-act="cd-new">+ Add</button></div><div class="cdl">` + L.slice(0, 5).map(c => { const n = dayDiff(todayStr(), c.d);
    return `<button class="cdr" data-act="cd-edit" data-v="${esc(c.id)}"><b class="num">${n === 0 ? 'Today' : n}</b><span><b translate="no">${esc(c.n)}</b><small>${n === 0 ? '' : n === 1 ? 'day left · ' : 'days left · '}${esc(V.DAY_SHORT[V.weekday(c.d)] + ' ' + V.ddmm(c.d))}${c.t ? ' ' + esc(c.t) : ''}</small></span></button>`; }).join('') + '</div></div>';
}
function cdSuggest() {
  const td = todayStr(), out = [], have = new Set(kept(S.me.cd).map(([, c]) => c.n + c.d));
  for (const e of extAll()) if (e.d >= td && e.d <= V.addDays(td, 180) && EXAMW.test(e.t) && !have.has(e.t + e.d)) out.push({ n: e.t, d: e.d, t: e.all ? '' : V.fromMin(e.sm) });
  for (const t of S.tasks.values()) if (t.deadline && t.deadline >= td && !t.done && !have.has(t.title + t.deadline)) out.push({ n: t.title, d: t.deadline, t: '' });
  const seen = new Set(); return out.filter(x => { const k = x.n + x.d; if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => a.d.localeCompare(b.d)).slice(0, 8);
}
function openCd(id) { const c = id && S.me.cd && S.me.cd[id]; S.pcd = c ? { id, n: c.n, d: c.d, t: c.t || '' } : { n: '', d: '', t: '' }; openSheet('cd'); if (!c) setTimeout(() => { const el = $('#cd-n'); if (el && !isTouch) el.focus(); }, 80); }
function cdHTML() {
  const C = S.pcd, sg = C.id ? [] : cdSuggest();
  return `<div class="sh-h"><h2 id="shTitle">${C.id ? 'Countdown' : 'Add a countdown'}</h2>${xBtn}</div>` +
    (sg.length ? `<div class="fld"><span class="lb">From your calendar and deadlines</span><div class="chips">${sg.map((x, i) => `<button class="chip" data-act="cd-sg" data-v="${i}">${esc(x.n)} · ${esc(V.ddmm(x.d))}</button>`).join('')}</div></div>` : '') +
    `<div class="fld"><label for="cd-n">What</label><input id="cd-n" class="tin tsm" maxlength="60" placeholder="e.g. Statistics exam" value="${esc(C.n)}"></div>` +
    `<div class="ck-t"><label><span>Date</span><input type="date" id="cd-d" class="tin tsm" min="${todayStr()}" value="${esc(C.d)}"></label><label><span>Time <span class="muted">optional</span></span><input type="time" id="cd-t" class="tin tsm num" value="${esc(C.t)}"></label></div>` +
    `<div class="sh-f">${C.id ? '<button class="btn del" data-act="cd-del">Delete</button>' : ''}<span class="sp"></span><button class="btn pri" data-act="cd-save">Save</button></div>`;
}
GLANCE.count = { n: 'Next countdown', get() { const c = cdList()[0]; if (!c) return null; const n = dayDiff(todayStr(), c.d); return { v: n === 0 ? 'Today' : n + (n === 1 ? ' day' : ' days'), l: c.n, go: 'home', c: COLORS.peri }; } };
HCARDS.splice(3, 0, ['count', 'Countdowns']);
EST.count = 1.4;

/* ---------- Plan your day: is there more planned than time? ---------- */
function planLoad(d = todayStr()) {
  const n = d === todayStr() ? nowMin() : 0, items = itemsOn(d).filter(o => !o.done);
  let planned = 0, nolen = 0;
  for (const o of items) {
    if (o.start) { const s = V.toMin(o.start), e = Math.min(1440, s + (o.dur || 30)); if (e > n) planned += e - Math.max(s, n); }
    else if (o.dur) planned += o.dur; else nolen++;
  }
  let end = areaOn('sleep') && S.settings.sleep ? sleepTimes().wd : 22 * 60; if (end < 240) end += 1440;
  let busy = 0; for (const e of extOn(d)) if (!e.all) { const s = Math.max(n, e.s), f = Math.min(end, e.e); if (f > s) busy += f - s; }
  return { planned, nolen, end: end % 1440, free: Math.max(0, end - n - busy), busy };
}
function planWarnRow() {
  const P = planLoad();
  if (P.planned < 60 || P.planned <= P.free + 15) return '';
  return hrow(I.clock, `About ${hm(Math.round(P.planned / 15) * 15)} planned, ${P.free < 15 ? 'almost no time' : 'about ' + hm(Math.round(P.free / 15) * 15)} free`,
    `Before you wind down at ${V.fromMin(P.end)}${P.busy ? ', after your calendar' : ''}. Pick what can move to another day, so today stays doable.`, '<div class="row2"><button class="btn" data-act="hm-openday">Open today</button></div>');
}

/* ---------- habits: every day, or a few times a week ---------- */
const hWk = x => x && x.wk > 0 && x.wk < 7 ? +x.wk : 0;
function wkCount(x, d) { const mon = V.mondayOf(d), dd = x.doneDates || {}; let n = 0; for (let i = 0; i < 7; i++) if (dd[V.addDays(mon, i)]) n++; return n; }
const hDone = (x, d) => !!(x.doneDates || {})[d] || (hWk(x) > 0 && wkCount(x, d) >= hWk(x));
function wkStreak(x, td) { // weeks in a row that hit the target; this week counts once it's reached
  const k = hWk(x); let mon = V.mondayOf(td), cur = 0;
  if (wkCount(x, td) < k) mon = V.addDays(mon, -7);
  while (wkCount(x, mon) >= k && cur < 520) { cur++; mon = V.addDays(mon, -7); }
  return cur;
}
function habitMeta(x) {
  const td = todayStr();
  if (hDays(x)) return hDaysText(hDays(x)) + ' · ' + streakText(streaks(x, td));
  if (!hWk(x)) return streakText(streaks(x, td));
  const n = wkCount(x, td), s = wkStreak(x, td);
  return `${Math.min(n, 7)}/${hWk(x)} this week${s ? ' · ' + s + (s === 1 ? ' week' : ' weeks') + ' in a row' : ''}`;
}
const WKRE = /\s*(?:(\d)\s*(?:x|×|times?|раза?)\s*(?:a|per|в)?\s*(?:week|wk|неделю)|(once|twice)\s*(?:a|per)\s*week)\s*$/i;
function habitFreqSel(x) {
  return `<select class="sel hfreq" data-hid="${esc(x.id)}" aria-label="How often">${[[0, 'Every day'], [1, 'Once a week'], [2, '2 times a week'], [3, '3 times a week'], [4, '4 times a week'], [5, '5 times a week'], [6, '6 times a week'], ['d', 'On chosen days']].map(([v, l]) => `<option value="${v}"${(hDays(x) ? 'd' : hWk(x)) === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
}

/* ---------- morning summary and quiet sleep hours (phone app) ---------- */
function inSleepHours(at) {
  if (!areaOn('sleep') || !S.settings.sleep || S.settings.quiet === false) return false;
  const d = new Date(at), m = d.getHours() * 60 + d.getMinutes(), t = sleepTimes();
  return t.lo < t.w ? m >= t.lo && m < t.w : m >= t.lo || m < t.w;
}
function morningText(d) {
  const items = itemsOn(d).filter(o => !o.done), first = items.find(o => o.start), ev = extOn(d).filter(e => !e.all), H = habitsOn(d).filter(x => !hDone(x, d));
  const R = RUON, bits = [];
  bits.push(items.length ? plural(items.length, 'task') + (first ? (R ? ', первая в ' : ', first ') + first.start + ' ' + first.t.title : '') : R ? 'Пока нет задач' : 'No tasks yet');
  const lo = leftAt(d); if (lo.length) bits.push(R ? plural(lo.length, 'task') + ' с прошлых дней' : lo.length + ' left over');
  if (ev.length) bits.push(plural(ev.length, 'event') + (R ? ', первое в ' : ', first ') + V.fromMin(ev[0].s) + ' ' + ev[0].t);
  if (H.length) bits.push(R ? 'не отмечено: ' + plural(H.length, 'habit') : plural(H.length, 'habit') + ' to tick');
  const c = cdList()[0]; if (c) { const n = dayDiff(d, c.d); if (n >= 0 && n <= 30) bits.push(c.n + (n === 0 ? (R ? ' сегодня' : ' today') : n === 1 ? (R ? ' завтра' : ' tomorrow') : (R ? ' через ' + plural(n, 'day') : ' in ' + n + ' days'))); }
  if (areaOn('money')) { const due = subsDue(d, V.addDays(d, 1)); if (due.length) bits.push(due.map(x => x.s.n + (mlPriv() ? '' : ' ' + gbpX(x.s.p))).join(', ') + (R ? ' сегодня' : ' today')); }
  if (areaOn('sleep')) bits.push((R ? 'Кофе до ' : 'Coffee until ') + cafTime() + (R ? ', отбой ' : ', lights out ') + V.fromMin(sleepTimes().lo));
  return bits.join(' · ');
}
function morningItems(now) {
  const out = [];
  if (S.settings.msum === false) return out;
  const wake = V.toMin(SLP().wake);
  for (let i = 0; i < 7; i++) {
    const d = V.addDays(todayStr(), i), at = atMin(d, wake + 15);
    if (at > now) out.push({ id: 'ms' + d, at, title: 'Good morning · ' + V.DAY_SHORT[V.weekday(d)] + ' ' + V.ddmm(d), text: morningText(d), kind: 'task' });
  }
  return out;
}
/* ---------- clicks, typing ---------- */
function plusAct(act, b) {
  const v = b && b.dataset ? b.dataset.v : undefined;
  switch (act) {
    case 'tab-pick': tabPick(v); break;
    case 'rv-t': S.rvt = v; render(); { const lv = $('#main .lv'); if (lv) lv.scrollTop = 0; } break;
    case 'rv-y': S.year = Math.min(+todayStr().slice(0, 4), (S.year || +todayStr().slice(0, 4)) + +v); render(); break;
    case 'rv-goal': { const mon = V.mondayOf(todayStr()), G = clone(((S.me.weeks || {})[mon] || {}).goals || []), g = G[+v]; if (g) { g.done = !g.done; saveMe({ weeks: { [mon]: { goals: G } } }); } break; }
    case 'tg': tagToggle(b.dataset.d, v); if (S.sheet === 'slchk') renderSheet(); break;
    case 'cd-new': openCd(null); break;
    case 'cd-edit': openCd(v); break;
    case 'cd-sg': { const x = cdSuggest()[+v]; if (x) { Object.assign(S.pcd, x); renderSheet(); } break; }
    case 'cd-save': { const C = S.pcd; if (!C.n.trim()) { toast('Give it a name'); break; } if (!/^\d{4}-\d\d-\d\d$/.test(C.d)) { toast('Pick a date'); break; }
      saveMe({ cd: { [C.id || newId()]: { n: C.n.trim().slice(0, 60), d: C.d, t: C.t || '' } } }); closeSheet(); toast('Countdown saved'); break; }
    case 'cd-del': { const id = S.pcd.id, old = S.me.cd[id]; saveMe({ cd: { [id]: null } }); closeSheet(); toast('Countdown deleted', () => saveMe({ cd: { [id]: old } })); break; }
    case 'hrem-add': { const id = b.dataset.hid, R = hRem(S.habits.get(id)), n = R.length; if (n >= 3) break;
      R.push(n ? V.fromMin(Math.min(21 * 60, V.toMin(R[n - 1]) + 240)) : '09:00'); habitRemSet(id, R);
      setTimeout(() => { const el = document.querySelector(`[data-hrem="${id}"][data-i="${n}"]`); if (el) { el.focus(); try { el.showPicker(); } catch (_) {} } }, 60); break; }
    case 'hrem-del': { const id = b.dataset.hid, R = hRem(S.habits.get(id)); R.splice(+v, 1); habitRemSet(id, R); break; }
    default: return plusAct2(act, b, v);
  }
  return true;
}
/* ---------- habit reminders: up to 3 times a day, as phone notifications; skipped once it's ticked ---------- */
const hRem = x => (Array.isArray(x && x.rem) ? x.rem : []).filter(t => /^\d\d:\d\d$/.test(t)).slice(0, 3);
const BELL = '<svg class="i" viewBox="0 0 24 24"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0"/></svg>';
function habitRemHTML(x) {
  const R = hRem(x), id = esc(x.id);
  return `<div class="hrem">${BELL}` + R.map((t, i) => `<span class="hrt"><input type="time" value="${t}" data-hrem="${id}" data-i="${i}" aria-label="Reminder time"><button class="x" data-act="hrem-del" data-hid="${id}" data-v="${i}" aria-label="Remove reminder">${I.x}</button></span>`).join('') +
    (R.length < 3 ? `<button class="lnk" data-act="hrem-add" data-hid="${id}">${R.length ? 'Add a time' : 'Remind me'}</button>` : '') + (R.length && !NATIVE ? '<small>On your phone</small>' : '') + '</div>';
}
function habitRemSet(id, R) { const x0 = S.habits.get(id); if (!x0) return; putHabit(Object.assign(clone(x0), { rem: [...new Set(R)].sort() })); if (S.sheet === 'habits') renderSheet(); }
function habitRemItems(now) {
  const out = [];
  for (const x of habitList()) for (const t of hRem(x)) for (let i = 0; i < 7; i++) {
    const d = V.addDays(todayStr(), i), at = atMin(d, V.toMin(t));
    if (at <= now || hDone(x, d) || !hDue(x, d)) continue;
    const wk = hWk(x);
    out.push({ id: 'hb' + x.id + d + t.replace(':', ''), at, title: x.name, text: wk ? wkCount(x, d) + ' of ' + wk + ' this week' : 'Not ticked yet today', kind: 'habit', ref: { k: 'habit', id: x.id, d }, acts: NOTEACTS });
  }
  return out;
}
function plusInput(e) {
  const t = e.target, id = t.id || '';
  if (S.pcd && (id === 'cd-n' || id === 'cd-d' || id === 'cd-t')) { S.pcd[id.slice(3)] = t.value; return true; }
  return plusInput2(e);
}
function plusChange(e) {
  const t = e.target;
  if (t.dataset && t.dataset.hrem) { const id = t.dataset.hrem, R = hRem(S.habits.get(id)); if (t.value) R[+t.dataset.i] = t.value; else R.splice(+t.dataset.i, 1); habitRemSet(id, R); return true; }
  if (t.classList && t.classList.contains('hfreq')) { const x = S.habits.get(t.dataset.hid); if (x && t.value === 'd') { putHabit(Object.assign(clone(x), { wk: 0, days: [V.weekday(todayStr())] })); if (S.sheet === 'habits') renderSheet(); return true; } if (x) { putHabit(Object.assign(clone(x), { wk: +t.value || 0, days: null })); if (hDays(x) && S.sheet === 'habits') setTimeout(renderSheet, 0); toast(+t.value ? 'Now ' + t.selectedOptions[0].text.toLowerCase() : 'Now every day'); } return true; }
  if (t.id === 'cd-d' && S.pcd) { S.pcd.d = t.value; return true; }
  return plusChange2(e);
}
function plusSheet(k) {
  if (k === 'cd') return S.pcd ? cdHTML() : '';
  return plusSheet2(k);
}
function plusConnect(db, uid) {
  try { PX.ext = db.doc('data/users/' + uid + '/ext'); } catch (_) { return; }
  PX.ext.onSnapshot(s => { S.ext = s.data() || {}; EXI = null; S.extLoaded = true; scheduleRender(); if (NATIVE) setTimeout(() => calRefresh(false), 1500); }, () => {});
}

/* =====================================================================================================
   PLUS 2: Money, Shopping and Gym upgrades, the home-screen widget and card payments from bank notifications.
   - Money: "Your usual" one-tap spends and autofill from the last time you typed the same thing (Cashew, Budgy);
     savings goals (Monzo pots, Cashew goals); bill and free-trial notifications the day before (Fineyo).
   - Card payments (opt-in, phone app only): Dingus can read bank app notifications such as "£4.50 at Tesco" and
     offer "Log it?". Nothing is saved until you tap; the notification text stays on the phone.
   - Shopping: prices with a running total (AnyList), shops (Bring!'s lists per store), notes, your usual shop,
     loyalty cards with a barcode (Bring!, Stocard), sharing, and "Buy again" that knows what's due.
   - Gym: suggested weight and reps from last time (double progression: add reps until the top of the range, then
     add weight; Hevy Pro and Strong do the same), warm-up sets and plates per side (Strong's calculators),
     and progress per exercise.
   ===================================================================================================== */

/* ---------- Money: usual spends, autofill, savings goals ---------- */
function usualSpends() {
  const from = V.addDays(todayStr(), -120), by = {};
  for (const t of allTx()) {
    if (t.k !== 'out' || t.s || t.d < from || !t.n || /^\S+ · \d+ items?$/.test(t.n)) continue;
    const k = skey(t.n) + '|' + t.p, o = by[k] || (by[k] = { n: t.n, p: t.p, c: t.c, k: 0, last: '' });
    o.k++; if (t.d > o.last) o.last = t.d;
  }
  return Object.values(by).filter(o => o.k >= 2).sort((a, b) => b.k - a.k || b.last.localeCompare(a.last)).slice(0, 6);
}
function usualChips() {
  const L = mHid() ? [] : usualSpends(); if (!L.length) return '';
  return `<div class="fld"><span class="lb">Your usual <span class="muted">· one tap logs it for today</span></span><div class="chips">${L.map((o, i) => `<button class="chip" data-act="m-usual" data-v="${i}" style="${tone(COLORS[mcat(o.c).c])}">${esc(o.n)} <b class="num">${gbp(o.p)}</b></button>`).join('')}</div></div>`;
}
function lastSpendLike(note) {
  const k = skey(note); if (k.length < 2 || mHid()) return null;
  return allTx().find(t => t.k === 'out' && !t.s && skey(t.n) === k) || null;
}
const goalList = () => kept(M().goals).map(([id, g]) => Object.assign({ id }, g)).sort((a, b) => (a.at || 0) - (b.at || 0));
function goalsCard() {
  const L = goalList();
  let h = `<div class="card"><h2 class="ch">Savings goals${L.length ? `<button class="lnk cn" data-act="gl-new">+ Add</button>` : ''}</h2>`;
  if (!L.length) return h + `<p class="muted">Saving for something, like a trip or a laptop? Add a goal and tick off what you put aside.</p><button class="btn wide" data-act="gl-new">${lico('plus')}Add a savings goal</button></div>`;
  return h + L.map(g => { const pc = Math.min(100, Math.round((g.saved || 0) / Math.max(1, g.target) * 100)), left = Math.max(0, g.target - (g.saved || 0));
    let per = ''; if (g.by && left) { const wks = Math.max(1, Math.ceil(dayDiff(todayStr(), g.by) / 7)); per = dayDiff(todayStr(), g.by) > 0 ? ` · ${gbp(Math.ceil(left / wks), true)} a week to reach it by ${shortDay(g.by)}` : ' · the date has passed'; }
    return `<button class="goal" data-act="gl-edit" data-v="${esc(g.id)}" style="${tone(COLORS.mint)}"><span class="gl-t"><b translate="no">${esc(g.n)}</b><span class="num">${gbp(g.saved || 0, true)} of ${gbp(g.target, true)}</span></span><i class="mc-bar"><i style="width:${Math.max(2, pc)}%"></i></i><small>${pc >= 100 ? 'Reached. Well done.' : gbp(left, true) + ' to go' + per}</small></button>`; }).join('') + '</div>';
}
function openGoal(id) {
  const g = id && M().goals && M().goals[id];
  S.pgl = g ? { id, n: g.n, t: (g.target / 100).toFixed(2).replace(/\.00$/, ''), by: g.by || '', add: '' } : { n: '', t: '', by: '', add: '' };
  openSheet('goal');
}
function goalHTML() {
  const G = S.pgl, g = G.id && M().goals[G.id];
  return `<div class="sh-h"><h2 id="shTitle">${G.id ? esc(g.n) : 'Add a savings goal'}</h2>${xBtn}</div>` +
    (G.id ? `<p class="sub">${gbp(g.saved || 0)} saved of ${gbp(g.target)}.</p><div class="fld"><span class="lb">Put money aside</span><div class="chips">${[500, 1000, 2500, 5000].map(p => `<button class="chip" data-act="gl-add" data-v="${p}">+${gbp(p, true)}</button>`).join('')}</div>` +
      `<div class="amt-in sm"><span>£</span><input id="gl-add" class="tin tsm" inputmode="decimal" placeholder="Other amount" value="${esc(G.add)}"><button class="btn" data-act="gl-addx">Add</button><button class="btn" data-act="gl-take">Take out</button></div></div>` : '') +
    `<div class="fld"><label for="gl-n">Name</label><input id="gl-n" class="tin tsm" maxlength="40" placeholder="e.g. Summer trip" value="${esc(G.n)}"></div>` +
    `<div class="fld"><label for="gl-t">Target</label><div class="amt-in"><span>£</span><input id="gl-t" class="tin" inputmode="decimal" placeholder="0.00" value="${esc(G.t)}"></div></div>` +
    `<div class="fld"><label for="gl-by">By <span class="muted">Optional</span></label><input type="date" id="gl-by" class="tin tsm" min="${V.addDays(todayStr(), 1)}" value="${esc(G.by)}"><p class="hint2">Dingus works out how much a week that is. Savings goals don’t change your balance: they’re a record of what you’ve put aside.</p></div>` +
    `<div class="sh-f">${G.id ? '<button class="btn del" data-act="gl-del">Delete</button>' : ''}<span class="sp"></span><button class="btn pri" data-act="gl-save">Save</button></div>`;
}

/* ---------- card payments from bank notifications (phone app) ---------- */
async function bankSync(last) {
  if (!NATIVE || !(S.settings.bank || last)) return;
  await bankLogged();
  try { const r = await nat('getCaptures'); const L = (r && r.items) || []; const sig = JSON.stringify(L); if (sig !== S.capSig) { S.capSig = sig; S.caps = L; scheduleRender(); } } catch (_) {}
}
// "Log it" pressed on the notification: the phone kept the payment, and here it joins your spending. Its id makes sure of once.
async function bankLogged() {
  if (!natHas('getBankLog') || !LS.months || S.capBusy || !S.mtxLoaded || vlMiss()) return; // kept on the phone, encrypted, until Money can be opened
  S.capBusy = true;
  try {
    const r = await nat('getBankLog'), L = ((r && r.items) || []).filter(c => c && c.id && c.p > 0), made = [];
    for (const c of L) { const t = capTx(c), id = 'cp' + c.id, m = ymOf(t.d); if ((S.mtx[m] || {})[id] || stTwin(t)) continue; putTx(id, t); made.push([id, m, t]); }
    if (L.length) await nat('clearBankLog', { ids: L.map(c => c.id) });
    if (made.length) { const t = made[0][2]; toast(made.length === 1 ? 'Logged ' + gbpX(t.p) + ' · ' + mcat(t.c).n : T2('Logged ' + plural(made.length, 'payment'), 'Записано оплат: ' + made.length), () => made.forEach(([id, m]) => dropTx(id, m))); }
  } catch (_) {}
  S.capBusy = false;
}
function capTx(c) { const n = cap(String(c.who || 'Card payment').slice(0, 60)); return { k: 'out', p: c.p, c: guessCat(n), n, d: V.ymd(new Date(c.at)), at: c.at }; }
function bankOff() { // what you already said to log is saved first; everything else caught on the phone is deleted
  bankSync(true).then(() => nat('setBank', { on: false })).then(() => { S.caps = []; S.capSig = ''; scheduleRender(); refreshPerm(); }).catch(() => {});
  S.settings.bank = false; saveSettings(); renderSheet(); scheduleRender();
  toast('Turned off, and the payments it had caught are deleted');
}
function capsCard() {
  const L = (S.caps || []).slice(0, 5); if (!L.length || !S.settings.bank) return '';
  return `<div class="card capc"><h2 class="ch">Card payments to log<span class="cn">From your bank’s notifications</span></h2>` + L.map(c => `<div class="caprow"><span class="rt"><b class="num">${gbp(c.p)}</b><small>${esc(c.who || 'Card payment')} · ${esc(hhmm(c.at))}${V.ymd(new Date(c.at)) !== todayStr() ? ' ' + esc(shortDay(V.ymd(new Date(c.at)))) : ''}</small></span>` +
    `<button class="btn" data-act="cap-no" data-v="${esc(c.id)}">Skip</button><button class="btn pri" data-act="cap-log" data-v="${esc(c.id)}">Log it</button></div>`).join('') + '</div>';
}
function capLog(id) {
  const c = (S.caps || []).find(x => x.id === id); if (!c || vlStop()) return;
  const t = capTx(c), tid = 'cp' + c.id; if (stTwin(t)) { capDrop(id); toast(T2('Already here, from your statement', 'Уже есть, из выписки')); return; }
  putTx(tid, t); capDrop(id); toast('Logged ' + gbpX(c.p) + ' · ' + mcat(t.c).n, () => dropTx(tid, ymOf(t.d)));
}
function capDrop(id) { S.caps = (S.caps || []).filter(x => x.id !== id); S.capSig = ''; nat('dropCapture', { id }).catch(() => {}); scheduleRender(); }
function bankSetHTML() {
  if (!NATIVE || !areaOn('money')) return '';
  const on = !!S.settings.bank, P = S.perm || {};
  return `<div class="fld"><span class="lb">Card payments</span><label class="tog"><input type="checkbox" id="s-bank"${on ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Offer to log card payments</b><small>When you pay by card, Dingus asks “Log £4.50 at Tesco?”, and one tap adds it. Nothing is added until you tap.</small></span></label>` +
    (on && P.bank === false ? '<button class="btn" data-act="cap-perm">Allow notification access</button><p class="note-s">Android asks you to switch Dingus on under “Notification access”. It only reads notifications from banking and wallet apps.</p>' + BANKHELP : '') +
    (on ? `<p class="note-s">${T2('It only looks at notifications from banking and wallet apps:', 'Он смотрит только уведомления банков и кошельков:')} <span translate="no">Revolut, Monzo, Starling, Barclays, HSBC, Lloyds, Halifax, NatWest, RBS, Santander, Nationwide, first direct, TSB, Metro, Chase, Curve, Monese, Google Wallet, Samsung Wallet</span>. ${natHas('getBankLog') ? T2('It keeps the amount, the shop and the time, encrypted on this phone, never your balance or account number.', 'Он хранит только сумму, магазин и время, в зашифрованном виде на этом телефоне. Баланс и номер счёта не сохраняются.') : ''}</p>` +
      (natHas('getBankLog') ? '' : `<p class="note-s stold">${T2('One-tap logging needs the newest phone app.', 'Для записи одним нажатием нужна новая версия приложения.')} <button class="lnk" data-act="app-get">Get it</button></p>`) + '<button class="btn" data-act="cap-off">Turn off and delete captured payments</button>' : '') + '</div>';
}

/* ---------- Shopping ---------- */
const STORES = ['Tesco', 'Sainsbury’s', 'Aldi', 'Lidl', 'Asda', 'Waitrose', 'M&S', 'Co-op', 'Boots', 'Superdrug'];
const usedStores = () => [...new Set(shopItems().map(x => x.st).filter(Boolean))];
function shopTop() {
  const items = shopItems(), todo = items.filter(x => !x.done), st = usedStores(), Sh = S.shop || {}, cards = kept(Sh.cards), usual = kept(Sh.usual);
  const sum = L => L.reduce((a, x) => a + (x.p || 0) * (x.q || 1), 0), priced = todo.filter(x => x.p).length;
  let h = '<div class="shtop">';
  if (st.length) h += `<div class="chips stf" role="group" aria-label="Shop">${['', ...st].map(s => `<button class="chip" data-act="sp-st" data-v="${esc(s)}" aria-pressed="${(S.shopSt || '') === s}">${s ? esc(s) : 'All shops'}</button>`).join('')}</div>`;
  h += '<div class="chips shact">' +
    (usual.length ? `<button class="chip" data-act="sp-usual">${lico('plus')}Usual shop</button>` : todo.length >= 3 ? `<button class="chip" data-act="sp-usave">Save as usual shop</button>` : '') +
    (cards.length ? cards.map(([id, c]) => `<button class="chip" data-act="lc-show" data-v="${esc(id)}">${lico('ticket')}${esc(c.n)}</button>`).join('') : '') +
    `<button class="chip" data-act="lc-new">${lico('ticket')}${cards.length ? '+' : 'Add a loyalty card'}</button>` +
    (todo.length ? `<button class="chip" data-act="sp-share">${lico('share')}Share list</button>` : '') + '</div>';
  if (priced) h += `<p class="shsum num">About ${gbpX(sum(todo))} for ${plural(priced, 'priced item')}${priced < todo.length ? ` (${todo.length - priced} without a price)` : ''}</p>`;
  return h + '</div>';
}
function buyAgain2() { // what's usually bought again around now comes first
  const on = new Set(shopItems().map(x => skey(x.n))), now = Date.now();
  return kept(S.shop && S.shop.hist).filter(([k]) => !on.has(k)).map(([k, x]) => {
    const ts = (x.ts || []).filter(Boolean).sort(), gaps = ts.slice(1).map((t, i) => t - ts[i]), every = gaps.length >= 1 ? gaps.reduce((a, b) => a + b, 0) / gaps.length : null;
    const due = every && x.t && now - x.t >= every * 0.85;
    return [k, x, due, every];
  }).sort((a, b) => (b[2] - a[2]) || ((b[1].k || 0) - (a[1].k || 0)) || ((b[1].t || 0) - (a[1].t || 0))).slice(0, 12);
}
function shareList() {
  const todo = shopItems().filter(x => !x.done && (!S.shopSt || x.st === S.shopSt));
  const txt = 'Shopping list\n' + AISLES.map(a => todo.filter(x => (x.c || 'other') === a.k)).filter(L => L.length).flat().map(x => '• ' + x.n + (x.q > 1 ? ' × ' + x.q : '') + (x.nt ? ' (' + x.nt + ')' : '')).join('\n');
  if (navigator.share) navigator.share({ text: txt }).catch(() => {});
  else navigator.clipboard.writeText(txt).then(() => toast('List copied. Paste it into a message.')).catch(() => toast('Couldn’t copy'));
}
// Loyalty cards: the number shown as a Code 128 barcode (what Tesco Clubcard, Nectar and Boots use at the till)
function code128(txt) {
  const P = '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112'.split(' ');
  const digits = /^\d+$/.test(txt) && txt.length % 2 === 0;
  const codes = digits ? [105].concat(txt.match(/\d\d/g).map(Number)) : [104].concat([...txt].map(c => Math.max(0, Math.min(94, c.charCodeAt(0) - 32))));
  let sum = codes[0]; for (let i = 1; i < codes.length; i++) sum += codes[i] * i;
  codes.push(sum % 103, 106);
  let x = 10, bars = ''; const W = codes.reduce((a, c) => a + P[c].split('').reduce((s, n) => s + +n, 0), 0) + 20;
  for (const c of codes) P[c].split('').forEach((n, i) => { if (i % 2 === 0) bars += `<rect x="${x}" y="0" width="${n}" height="60"/>`; x += +n; });
  return `<svg class="bcode" viewBox="0 0 ${W} 60" preserveAspectRatio="none" role="img" aria-label="Barcode ${esc(txt)}">${bars}</svg>`;
}
function lcHTML() {
  const C = S.plc;
  if (C.show) { const c = S.shop.cards[C.show]; if (!c) return '';
    return `<div class="sh-h"><h2 id="shTitle">${esc(c.n)}</h2>${xBtn}</div><div class="lcard">${code128(String(c.num).replace(/\s+/g, ''))}<b class="num">${esc(c.num)}</b></div><p class="note-s">Turn your screen brightness up if the scanner struggles.</p>` +
      `<div class="sh-f"><button class="btn del" data-act="lc-del">Delete</button><span class="sp"></span><button class="btn pri" data-act="close">Done</button></div>`; }
  return `<div class="sh-h"><h2 id="shTitle">Add a loyalty card</h2>${xBtn}</div><div class="fld"><span class="lb">Which card</span><div class="chips">${['Tesco Clubcard', 'Nectar', 'Boots Advantage', 'Lidl Plus', 'Co-op', 'Waitrose'].map(n => `<button class="chip" data-act="lc-name" data-v="${esc(n)}" aria-pressed="${C.n === n}">${esc(n)}</button>`).join('')}</div></div>` +
    `<div class="fld"><label for="lc-n">Name</label><input id="lc-n" class="tin tsm" maxlength="30" value="${esc(C.n)}"></div><div class="fld"><label for="lc-num">Card number</label><input id="lc-num" class="tin tsm num" inputmode="numeric" autocomplete="off" maxlength="40" placeholder="The long number on the card" value="${esc(C.num)}"></div>` +
    `<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="lc-save">Save</button></div>`;
}

/* ---------- Gym: what to lift next time ---------- */
const BIG = new Set(['bench', 'squat', 'deadlift', 'ohp', 'row']), LEGBIG = new Set(['squat', 'deadlift', 'legpress', 'rdl', 'hipthrust']);
const DB = new Set(['dbbench', 'incdb', 'dbrow', 'goblet', 'bss', 'lunge', 'dbohp', 'latraise', 'reardelt', 'shrug', 'dbcurl', 'hammer', 'ohext']);
const BAR = new Set(['bench', 'squat', 'deadlift', 'ohp', 'row', 'rdl', 'hipthrust', 'curl', 'skull']);
const repRange = x => x === 'plank' ? [30, 60] : BIG.has(x) ? [5, 8] : [8, 12];
const wStep = (x, w = 0) => LEGBIG.has(x) ? 5 : ['latraise', 'reardelt', 'fly'].includes(x) || (DB.has(x) && w < 10) ? 1 : DB.has(x) ? 2 : 2.5;
function gSuggest(x, j) {
  const D = exDef(x), pv = prevSets(x); if (!pv.length) return null;
  const work = pv.filter(z => z.r > 0), [lo, hi] = repRange(x), p = pv[j] || pv[pv.length - 1];
  if (!work.length || !p) return null;
  if (D.k === 'b' && !(p.w > 0)) { const top = x === 'plank' ? 5 : 1; return { w: 0, r: p.r + top, why: x === 'plank' ? 'Try 5 seconds more than last time' : 'Try one more rep than last time' }; }
  const allTop = work.every(z => z.r >= hi), w = Math.max(...work.map(z => z.w || 0));
  if (allTop) return { w: Math.round((w + wStep(x, w)) * 100) / 100, r: lo, up: true, why: `You hit ${hi} reps on every set last time, so add ${kg(wStep(x, w))} kg and start again at ${lo}` };
  return { w: p.w, r: Math.min(hi, p.r + 1), why: `Same weight, aim for one more rep (${lo} to ${hi} reps, then add weight)` };
}
const roundTo = (v, s) => Math.round(v / s) * s;
function warmups(x, w) {
  if (!(w > 0) || !(BIG.has(x) || LEGBIG.has(x) || ['dbbench', 'incdb', 'dbohp', 'goblet'].includes(x))) return [];
  const bar = BAR.has(x), base = bar ? 20 : 0, st = bar ? 2.5 : wStep(x, w);
  if (w <= base + 5) return [];
  return [[0.5, 5], [0.7, 3], [0.85, 1]].map(([f, r]) => [Math.max(base, roundTo(w * f, st)), r]).filter(([v], i, A) => v < w && (!i || v > A[i - 1][0]));
}
function plates(w) { // per side on a 20 kg bar
  let side = (w - 20) / 2; if (side <= 0) return null;
  const out = []; for (const p of [25, 20, 15, 10, 5, 2.5, 1.25]) while (side >= p - 1e-6) { out.push(p); side -= p; }
  return side > 0.01 ? null : out;
}
function exTrend(x) { // best estimated one-rep max per workout, oldest first
  return exHistory(x).slice(0, 16).reverse().map(o => ({ d: V.ymd(new Date(o.w.s)), v: Math.max(...o.e.sets.map(z => e1(z.w, z.r))) }));
}
function sparkSVG(P, col) {
  if (P.length < 2) return '';
  const mn = Math.min(...P.map(p => p.v)), mx = Math.max(...P.map(p => p.v)), r = mx - mn || 1, W = 280, H = 70;
  const pts = P.map((p, i) => [8 + i / (P.length - 1) * (W - 16), H - 10 - (p.v - mn) / r * (H - 22)]);
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" style="${tone(col)}" role="img" aria-label="Progress from ${esc(one(P[0].v))} to ${esc(one(P[P.length - 1].v))}"><polyline points="${pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}"/>${pts.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === pts.length - 1 ? 4 : 2.5}"/>`).join('')}</svg>`;
}
function progressCard() {
  const W = workouts(); if (W.length < 2) return '';
  const cnt = {}; for (const w of W.slice(0, 40)) for (const e of w.ex || []) if (e.sets && e.sets.length) cnt[e.x] = (cnt[e.x] || 0) + 1;
  const L = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([x]) => x), cut = Date.now() - 28 * 864e5;
  if (!L.length) return '';
  return '<div class="card"><h2 class="ch">Progress<span class="cn">Last 4 weeks</span></h2>' + L.map(x => {
    const H = exHistory(x), now = H[0], old = H.find(o => o.w.s < cut) || H[H.length - 1], v = o => Math.max(...o.e.sets.map(z => e1(z.w, z.r))), d = now && old && now !== old ? v(now) - v(old) : 0, D = exDef(x);
    return `<button class="brow prow" data-act="ex-hist" data-v="${esc(x)}"><span>${esc(D.n)}</span><b class="num${d > 0.5 ? ' up' : ''}">${d > 0.5 ? '+' + (D.k === 'b' && !(now.e.sets[0].w > 0) ? Math.round(d) + ' reps' : kg(Math.round(d * 10) / 10) + ' kg') : now === old ? 'New' : 'Steady'}</b>${I.chev}</button>`;
  }).join('') + '<p class="muted">Change in your best set’s estimated one-rep max. Tap one for its history.</p></div>';
}
function exHistHTML() {
  const x = S.pexh, D = exDef(x), T = exTrend(x), B = exBest(x), H = exHistory(x).slice(0, 12), sg = gSuggest(x, 0);
  return `<div class="sh-h"><h2 id="shTitle">${esc(D.n)}</h2>${xBtn}</div>` + sparkSVG(T, COLORS.sky) +
    (B.set ? `<p class="brow"><span>Best set</span><b class="num">${esc(fmtSet(x, B.set))}</b></p>` : '') +
    (sg ? `<p class="brow"><span>Next time</span><b class="num">${sg.w ? kg(sg.w) + ' kg × ' : ''}${sg.r}${x === 'plank' ? 's' : ''}</b></p><p class="note-s">${esc(sg.why)}.</p>` : '') +
    (H.length ? H.map(o => `<p class="brow"><span>${esc(V.fmtDay(V.ymd(new Date(o.w.s))))}</span><span class="num">${o.e.sets.map(z => esc(fmtSet(x, z))).join(', ')}</span></p>`).join('') : '<p class="muted">No sets yet.</p>') +
    '<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="close">Close</button></div>';
}
function gymAimHTML(i) { // the line under an exercise's name in a workout
  const e = S.glive.ex[i], sg = gSuggest(e.x, 0); if (!sg) return '';
  const pl = BAR.has(e.x) && sg.w > 20 ? plates(sg.w) : null, wu = sg.w ? warmups(e.x, sg.w) : [];
  return `<p class="gaim">${sg.up ? '<b class="upb">Add weight</b> ' : ''}Aim: ${sg.w ? kg(sg.w) + ' kg × ' : ''}${sg.r}${e.x === 'plank' ? ' s' : ''}${pl && pl.length ? ` · plates each side: ${pl.map(kg).join(' + ')}` : ''}` +
    (wu.length && !e.sets.some(z => z.ok) ? `<br><span class="muted">Warm up first: ${wu.map(([w, r]) => kg(w) + '×' + r).join(', ')}</span>` : '') + '</p>';
}

/* ---------- the home-screen widget (phone app) ---------- */
let WGT = 0, WGS = '';
function widgetSync() {
  if (!NATIVE || !S.loaded) return;
  clearTimeout(WGT);
  WGT = setTimeout(() => {
    const td = todayStr(), items = itemsOn(td), ev = extOn(td).filter(e => !e.all && e.e > nowMin()), nx = typeof nextAlarm === 'function' ? nextAlarm() : null;
    const rows = items.filter(o => !o.done).slice(0, 6).map(o => ({ t: o.t.title, at: o.start || '' })).concat(ev.slice(0, 3).map(e => ({ t: e.t, at: V.fromMin(e.s), ev: 1 }))).sort((a, b) => (a.at || '99').localeCompare(b.at || '99')).slice(0, 6);
    const data = { d: td, day: V.DAY_LONG[V.weekday(td)] + ' ' + V.ddmm(td), left: items.filter(o => !o.done).length, done: items.filter(o => o.done).length, rows,
      alarm: nx && nx.at - Date.now() < 24 * 3600e3 ? 'Alarm ' + hhmm(nx.at) : '', lo: areaOn('sleep') ? 'Lights out ' + V.fromMin(sleepTimes().lo) : '', ru: S.settings.lang === 'ru' ? 1 : 0, arc: arcWidgetData() };
    const sig = JSON.stringify(data); if (sig === WGS) return; WGS = sig;
    nat('setWidget', { json: sig }).catch(() => {});
  }, 2500);
}

/* ---------- Settings: the new parts ---------- */
function plusSetHTML() {
  return tabsSetHTML() +
    `<div class="fld"><span class="lb">Language</span><div class="seg">${[['en', 'English'], ['ru', 'Русский']].map(([k, l]) => `<button data-act="lang" data-v="${k}" aria-pressed="${(S.settings.lang || 'en') === k}" lang="${k}">${l}</button>`).join('')}</div><p class="note-s">Menus and buttons. You can type in either language whichever you choose.</p></div>` +
    calSetHTML() + soundSetHTML() +
    (NATIVE ? `<div class="fld"><span class="lb">Notifications</span><label class="tog"><input type="checkbox" id="s-msum"${S.settings.msum !== false ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Morning summary</b><small>One notification 15 minutes after you get up (${esc(V.fromMin((V.toMin(SLP().wake) + 15) % 1440))}): tasks, events, habits, bills and countdowns.</small></span></label>` +
      (areaOn('sleep') ? `<label class="tog"><input type="checkbox" id="s-quiet"${S.settings.quiet !== false ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Quiet while you sleep</b><small>No task reminders between lights out and getting up. Alarms still ring.</small></span></label>` : '') + '</div>' : '') +
    bankSetHTML() + lockSetHTML();
}

/* ---------- clicks and typing ---------- */
function plusAct2(act, b, v) {
  if (calAct(act, b, v)) return true;
  const L = S.lsh;
  switch (act) {
    case 'lang': setLang(v); break;
    case 'm-usual': { const o = usualSpends()[+v]; if (!o) break; const id = newId(), t = { k: 'out', p: o.p, c: o.c, n: o.n, d: (L && L.d) || todayStr(), at: Date.now() }; putTx(id, t); closeSheet(); buzz(10); toast('Logged ' + gbp(o.p) + ' · ' + o.n, () => dropTx(id, ymOf(t.d))); break; }
    case 'm-fill': { const t = L && lastSpendLike(L.note); if (!t) break; L.amt = (t.p / 100).toFixed(2).replace(/\.00$/, ''); L.c = t.c; renderSheet(); break; }
    case 'gl-new': openGoal(null); setTimeout(() => { const el = $('#gl-n'); if (el && !isTouch) el.focus(); }, 80); break;
    case 'gl-edit': openGoal(v); break;
    case 'gl-save': { const G = S.pgl, t = pence(G.t); if (!G.n.trim()) { toast('Give it a name'); break; } if (!t || t <= 0) { toast('Type a target, like 500'); break; }
      saveMoney({ goals: { [G.id || newId()]: Object.assign({ n: G.n.trim().slice(0, 40), target: t, by: G.by || null }, G.id ? {} : { saved: 0, at: Date.now() }) } }); closeSheet(); toast('Goal saved'); break; }
    case 'gl-add': case 'gl-addx': case 'gl-take': { const G = S.pgl, g = M().goals[G.id], p = act === 'gl-add' ? +v : pence(G.add); if (!g || !p || p <= 0) { toast('Type an amount'); break; }
      const nv = Math.max(0, (g.saved || 0) + (act === 'gl-take' ? -p : p)); saveMoney({ goals: { [G.id]: { saved: nv } } }); G.add = ''; renderSheet(); buzz(10);
      toast(act === 'gl-take' ? 'Took out ' + gbp(p) : nv >= g.target && (g.saved || 0) < g.target ? 'Goal reached! ' + gbp(nv) + ' saved' : 'Added ' + gbp(p) + ' · ' + gbp(nv) + ' saved'); break; }
    case 'gl-del': { const id = S.pgl.id, old = M().goals[id]; saveMoney({ goals: { [id]: null } }); closeSheet(); toast('Goal deleted', () => saveMoney({ goals: { [id]: old } })); break; }
    case 'cap-log': capLog(v); break;
    case 'cap-no': capDrop(v); break;
    case 'cap-off': bankOff(); break;
    case 'cap-perm': nat('openSettings', { what: 'listener' }).catch(() => {}); setTimeout(refreshPerm, 4000); break;
    case 'sp-st': S.shopSt = v || ''; render(); break;
    case 'sp-share': shareList(); break;
    case 'sp-usave': { const u = {}; for (const x of shopItems().filter(x => !x.done)) u[skey(x.n)] = { n: x.n, q: x.q || 1 }; saveShop({ usual: u }); toast('Saved as your usual shop: ' + plural(Object.keys(u).length, 'item')); break; }
    case 'sp-usual': { const n = shopAdd(kept(S.shop.usual).map(([, x]) => ({ n: x.n, q: x.q || 1 }))); toast(n ? plural(n, 'item') + ' added from your usual shop' : 'Everything from your usual shop is already on the list', () => {}, 'OK'); break; }
    case 'sp-uclear': saveShop({ usual: null }); toast('Usual shop cleared'); break;
    case 'it-st': L.st = L.st === v ? '' : v; renderSheet(); break;
    case 'lc-new': S.plc = { n: '', num: '' }; openSheet('lcard'); break;
    case 'lc-name': S.plc.n = v; renderSheet(); break;
    case 'lc-show': S.plc = { show: v }; openSheet('lcard'); break;
    case 'lc-save': { const C = S.plc, num = String(C.num || '').trim(); if (!C.n.trim() || !/^[\w -]{4,40}$/.test(num)) { toast('Type the name and the card number'); break; } saveShop({ cards: { [newId()]: { n: C.n.trim().slice(0, 30), num } } }); closeSheet(); toast('Card saved'); break; }
    case 'lc-del': { const id = S.plc.show, old = S.shop.cards[id]; saveShop({ cards: { [id]: null } }); closeSheet(); toast('Card deleted', () => saveShop({ cards: { [id]: old } })); break; }
    case 'ex-hist': S.pexh = v; openSheet('exh'); break;
    default: return delightAct(act, b, v);
  }
  return true;
}
function plusInput2(e) {
  const t = e.target, id = t.id || '', L = S.lsh;
  if (id === 'm-note' && L && !L.id) { const h = $('#m-hint'); if (h) { const x = lastSpendLike(t.value); h.innerHTML = x ? `Last time ${gbp(x.p)} · ${esc(mcat(x.c).n)} <button class="lnk" data-act="m-fill">Use it</button>` : ''; } return false; }
  if (S.pgl && ['gl-n', 'gl-t', 'gl-by', 'gl-add'].includes(id)) { S.pgl[{ 'gl-n': 'n', 'gl-t': 't', 'gl-by': 'by', 'gl-add': 'add' }[id]] = t.value; return true; }
  if (S.pcal && (id === 'cal-n' || id === 'cal-u')) { S.pcal[id === 'cal-n' ? 'n' : 'u'] = t.value; return true; }
  if (S.plc && (id === 'lc-n' || id === 'lc-num')) { S.plc[id === 'lc-n' ? 'n' : 'num'] = t.value; return true; }
  if (L && (id === 'it-p' || id === 'it-nt')) { L[id === 'it-p' ? 'p' : 'nt'] = t.value; return true; }
  return delight3Input(e) || ruInput(e);
}
function plusChange2(e) {
  const t = e.target, id = t.id || '';
  if (id === 'gl-by' && S.pgl) { S.pgl.by = t.value; return true; }
  if (t.dataset && t.dataset.cal) { const part = { cals: { [t.dataset.cal]: { on: t.checked } } }; S.ext = deep(S.ext || {}, part); EXI = null; mergeTo(PX.ext, 'ext', part); render(); return true; }
  if (id === 's-msum') { S.settings.msum = t.checked; saveSettings(); remindSync(); return true; }
  if (id === 's-quiet') { S.settings.quiet = t.checked; saveSettings(); remindSync(); return true; }
  if (id === 's-bank') { if (!t.checked) { bankOff(); return true; } S.settings.bank = true; saveSettings(); nat('setBank', { on: true }).then(refreshPerm).catch(() => {}); if (t.checked && (S.perm || {}).bank === false) nat('openSettings', { what: 'listener' }).catch(() => {}); renderSheet(); return true; }
  return delightChange(e) || ['gl-n', 'gl-t', 'gl-add', 'cal-n', 'cal-u', 'lc-n', 'lc-num', 'it-p', 'it-nt', 'cd-n', 'cd-t'].includes(id);
}
function plusSheet2(k) {
  if (k === 'goal') return S.pgl ? goalHTML() : '';
  if (k === 'calimp') return S.pcal ? calImpHTML() : '';
  if (k === 'extinfo') return extInfoHTML();
  if (k === 'lcard') return S.plc ? lcHTML() : '';
  if (k === 'exh') return S.pexh ? exHistHTML() : '';
  return delightSheet(k);
}
// Android 13+ blocks "notification access" for apps installed outside the Play Store until you allow it once.
const BANKHELP = '<p class="note-s">If Android says it’s a <b>restricted setting</b>: open <b>Settings → Apps → Dingus</b>, tap the <b>⋮</b> menu at the top right, choose <b>Allow restricted settings</b>, then come back and tap the button again.</p>';

/* =====================================================================================================
   OTHER CALENDARS: Google Calendar and the uni timetable, shown read-only next to your tasks.
   Both give a private "iCal" (.ics) link. Browsers aren't allowed to read those links from another site, so the
   Dingus phone app downloads them (on start, when you come back to it, and every 3 hours), turns repeats into
   dates for the next 6 months and saves a copy, so the laptop shows the same events.
   Data: data/users/<uid>/ext { cals:{id:{n,u,c,on,at,err,cnt}}, ev:{id:[[startMs,endMs,title,place,allDay]]} }
   ===================================================================================================== */
const CALCOL = ['sky', 'peach', 'sage', 'rose', 'butter', 'mint', 'lav', 'peri'];
const calList = () => kept(S.ext && S.ext.cals).map(([id, c]) => Object.assign({ id }, c)).sort((a, b) => (a.at0 || 0) - (b.at0 || 0));
let EXI = null;
function extReset() { EXI = null; }
function extIndex() { // events by day, worked out again when the saved copy changes
  if (EXI) return EXI;
  EXI = {};
  const ev = (S.ext && S.ext.ev) || {};
  for (const c of calList()) {
    if (c.on === false) continue;
    let L = ev[c.id]; if (typeof L === 'string') { try { L = JSON.parse(L); } catch (_) { L = []; } }
    for (const [s, e0, t, l, all] of (Array.isArray(L) ? L : [])) {
      const e = Math.max(e0, s + (all ? 864e5 : 15 * 60000));
      let d = V.ymd(new Date(s)), k = 0;
      while (k++ < 40) {
        const ds = atMin(d, 0), de = atMin(V.addDays(d, 1), 0); if (ds >= e) break;
        const sm = Math.max(0, Math.round((s - ds) / 60000)), em = Math.min(1440, Math.round((e - ds) / 60000));
        (EXI[d] || (EXI[d] = [])).push({ id: 'x' + c.id + s + k, cal: c.id, c: COLORS[c.c] ? c.c : 'sky', cn: c.n, t: String(t || 'Busy'), l: l || '', all: !!all || (sm === 0 && em === 1440 && e - s >= 864e5), s: sm, e: em, sm, d, at: s, end: e });
        d = V.addDays(d, 1); if (de >= e) break;
      }
    }
  }
  for (const d in EXI) EXI[d].sort((a, b) => (b.all - a.all) || a.s - b.s);
  return EXI;
}
const extOn = d => { const X = extIndex()[d] || [], own = ownEvs(d); return own.length ? X.concat(own).sort((a, b) => (b.all - a.all) || a.s - b.s) : X; }; // your own events (Add, then Event) come with them
const extAll = () => Object.values(extIndex()).flat().concat([...S.evs.values()].filter(t => t.date && !t.repeat).flatMap(t => ownEvs(t.date, t)));
function extTimed(d) { // as timeline blocks
  return extOn(d).filter(e => !e.all).map(e => ({ o: { ext: e, start: V.fromMin(e.s), dur: e.e - e.s, done: false, t: { id: e.id, title: e.t, color: e.c } }, s: e.s, e: Math.max(e.e, e.s + 15) }));
}
function extBlk(x, d) {
  const e = x.o.ext, ht = Math.max(MINH, (x.e - x.s) * TL.ppm), sz = ht < 31 ? ' xs' : ht < 52 ? ' sm' : '';
  return `<div class="blk ext${e.own ? ' own' : ''}${x.ncol > 1 ? ' cols' : ''}${x.ncol > 2 ? ' c3' : ''}${sz}" style="top:${Y(x.s)}px;height:${ht}px;--c:${x.col};--n:${x.ncol};${tone(COLORS[e.c])}" data-act="ext-open" data-v="${esc(e.id)}" data-date="${d}" role="button" tabindex="0">` +
    `<div class="bt"><span class="ti">${esc(e.t)}</span><span class="tm">${V.fromMin(e.s)}–${V.fromMin(Math.min(1439, e.e))}${e.l ? ' · ' + esc(e.l) : ''}</span></div></div>`;
}
const extRow = e => `<button class="row xrow" data-act="ext-open" data-v="${esc(e.id)}" data-date="${e.d}" style="${tone(COLORS[e.c])}"><span class="xr-t num">${e.all ? 'All day' : V.fromMin(e.s)}</span><span class="rt"><span class="ti">${esc(e.t)}</span>${e.l ? `<span class="meta"><span>${esc(e.l)}</span></span>` : ''}</span></button>`;
function extFind(id) { if (/^e~/.test(id || '')) { const t = S.evs.get(id.slice(2)); return t ? ownEvs(t.date, t)[0] || null : null; } for (const L of Object.values(extIndex())) { const e = L.find(x => x.id === id); if (e) return e; } return null; }
function extInfoHTML() {
  const e = extFind(S.pxe); if (!e) return `<div class="sh-h"><h2 id="shTitle">Event</h2>${xBtn}</div><p class="muted">This event is no longer in the calendar.</p>`;
  const sd = V.ymd(new Date(e.at)), ed = V.ymd(new Date(e.end - 1));
  return `<div class="sh-h"><h2 id="shTitle">${esc(e.t)}</h2>${xBtn}</div>` +
    `<p class="sub">${esc(V.fmtDay(sd))}${e.all ? (ed !== sd ? ' to ' + esc(V.fmtDay(ed)) : ', all day') : ', ' + hhmm(e.at) + '–' + hhmm(e.end)}${e.l ? '<br>' + esc(e.l) : ''}</p>` +
    `<p class="note-s">From your calendar “${esc(e.cn)}”. Change it there; Dingus shows a copy.</p>` +
    `<div class="sh-f"><button class="btn" data-act="ext-task">Add a task for it</button><button class="btn" data-act="ext-cd">Count down to it</button><span class="sp"></span><button class="btn pri" data-act="close">Close</button></div>`;
}

/* ---------- reading .ics files ---------- */
const WINTZ = { 'GMT Standard Time': 'Europe/London', 'Greenwich Standard Time': 'Europe/London', 'W. Europe Standard Time': 'Europe/Berlin', 'Romance Standard Time': 'Europe/Paris', 'Central Europe Standard Time': 'Europe/Budapest', 'Russian Standard Time': 'Europe/Moscow', 'Eastern Standard Time': 'America/New_York', 'Pacific Standard Time': 'America/Los_Angeles', 'UTC': 'UTC', 'Coordinated Universal Time': 'UTC' };
function tzOffset(ms, tz) { // minutes ahead of UTC in that zone at that moment
  const p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ms)).forEach(x => { p[x.type] = +x.value; });
  return (Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second) - ms) / 60000;
}
function icsDate(v, P) {
  const m = String(v).trim().match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?/); if (!m) return null;
  const [y, mo, d] = [+m[1], +m[2] - 1, +m[3]];
  if (!m[4] || (P && P.VALUE === 'DATE')) return { ms: new Date(y, mo, d).getTime(), all: true, w: [y, mo, d, 0, 0] };
  const h = +m[4], mi = +m[5], sc = +(m[6] || 0);
  if (m[7]) return { ms: Date.UTC(y, mo, d, h, mi, sc), all: false, w: null };
  let tz = P && P.TZID ? String(P.TZID).replace(/^\/+/, '') : null; tz = tz && (WINTZ[tz] || tz);
  if (tz && !/^Europe\/London$/i.test(tz)) {
    try { const g = Date.UTC(y, mo, d, h, mi, sc); let ms = g - tzOffset(g, tz) * 60000; ms = g - tzOffset(ms, tz) * 60000; return { ms, all: false, w: null, tz }; } catch (_) {}
  }
  return { ms: new Date(y, mo, d, h, mi, sc).getTime(), all: false, w: [y, mo, d, h, mi] };
}
const icsText = v => String(v).replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();
function icsDur(v) { const m = String(v).match(/^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?/); if (!m) return 0; return ((+m[2] || 0) * 7 * 1440 + (+m[3] || 0) * 1440 + (+m[4] || 0) * 60 + (+m[5] || 0) + (+m[6] || 0) / 60) * 60000; }
function icsParse(txt) {
  const lines = String(txt).replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/), out = [];
  let cur = null, depth = 0;
  for (const ln of lines) {
    if (/^BEGIN:VEVENT/i.test(ln)) { cur = { ex: [] }; depth = 0; continue; }
    if (/^END:VEVENT/i.test(ln)) { if (cur && cur.s) out.push(cur); cur = null; continue; }
    if (!cur) continue;
    if (/^BEGIN:/i.test(ln)) { depth++; continue; } if (/^END:/i.test(ln)) { depth--; continue; } if (depth > 0) continue; // skip alarms inside events
    const i = ln.search(/:(?=(?:[^"]*"[^"]*")*[^"]*$)/); if (i < 0) continue;
    const head = ln.slice(0, i), val = ln.slice(i + 1), parts = head.split(';'), name = parts[0].toUpperCase(), P = {};
    for (const p of parts.slice(1)) { const j = p.indexOf('='); if (j > 0) P[p.slice(0, j).toUpperCase()] = p.slice(j + 1).replace(/^"|"$/g, ''); }
    if (name === 'DTSTART') cur.s = icsDate(val, P);
    else if (name === 'DTEND') cur.e = icsDate(val, P);
    else if (name === 'DURATION') cur.dur = icsDur(val);
    else if (name === 'SUMMARY') cur.t = icsText(val);
    else if (name === 'LOCATION') cur.l = icsText(val);
    else if (name === 'RRULE') cur.rr = val;
    else if (name === 'EXDATE') for (const x of val.split(',')) { const z = icsDate(x, P); if (z) cur.ex.push(z.ms); }
    else if (name === 'RECURRENCE-ID') { const z = icsDate(val, P); if (z) cur.rid = z.ms; }
    else if (name === 'UID') cur.uid = val;
    else if (name === 'STATUS') cur.st = val.toUpperCase();
  }
  return out;
}
const ICSDOW = { MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6, SU: 7 };
function icsStarts(ev, from, to) { // every start time of one event between two moments
  const s0 = ev.s.ms, R = {}; String(ev.rr || '').split(';').forEach(p => { const [k, v] = p.split('='); if (k) R[k.toUpperCase()] = v || ''; });
  if (!ev.rr) return s0 < to ? [s0] : [];
  const iv = Math.max(1, +R.INTERVAL || 1), cnt = +R.COUNT || 0, until = R.UNTIL ? (icsDate(R.UNTIL, {}) || {}).ms : Infinity, freq = R.FREQ, tz = ev.s.tz;
  // the start's date and time where the event lives: on this phone (most), in UTC, or in another time zone
  const local = !!ev.s.w, off0 = tz ? tzOffset(s0, tz) : 0, b = local ? new Date(s0) : new Date(s0 + off0 * 60000);
  const y0 = local ? b.getFullYear() : b.getUTCFullYear(), m0 = local ? b.getMonth() : b.getUTCMonth(), d0 = local ? b.getDate() : b.getUTCDate();
  const H = local ? b.getHours() : 0, Mi = local ? b.getMinutes() : 0, Sc = local ? b.getSeconds() : 0;
  const at = (y, m, d) => {
    if (local) return new Date(y, m, d, H, Mi, Sc).getTime();
    const g = s0 + off0 * 60000 + Math.round((Date.UTC(y, m, d) - Date.UTC(y0, m0, d0)) / 864e5) * 864e5; // same wall-clock time, n days later
    if (!tz) return g;
    try { const ms = g - tzOffset(g, tz) * 60000; return g - tzOffset(ms, tz) * 60000; } catch (_) { return g; }
  };
  const wday = (y, m, d) => ((new Date(Date.UTC(y, m, d)).getUTCDay() + 6) % 7) + 1; // 1 = Monday
  const byday = R.BYDAY ? R.BYDAY.split(',').map(x => { const m = x.match(/^([+-]?\d+)?([A-Z]{2})$/); return m ? { n: +m[1] || 0, d: ICSDOW[m[2]] } : null; }).filter(Boolean) : [];
  const bymd = R.BYMONTHDAY ? R.BYMONTHDAY.split(',').map(Number) : [];
  const ex = new Set(ev.ex.map(x => Math.round(x / 60000))), out = []; let n = 0, guard = 0;
  const push = ms => { if (ms < s0) return true; if (ms > until || (cnt && n >= cnt)) return false; n++; if (ms >= from - 864e5 * 2 && ms < to && !ex.has(Math.round(ms / 60000))) out.push(ms); return ms < to; };
  if (freq === 'DAILY') { for (let k = 0; guard++ < 4000; k += iv) if (!push(at(y0, m0, d0 + k))) break; }
  else if (freq === 'WEEKLY') {
    const days = byday.length ? byday.map(x => x.d).sort((a, c) => a - c) : [wday(y0, m0, d0)], mon = d0 - wday(y0, m0, d0) + 1;
    outer: for (let w = 0; guard++ < 2000; w += iv) for (const wd of days) if (!push(at(y0, m0, mon + w * 7 + wd - 1))) break outer;
  } else if (freq === 'MONTHLY') {
    outer2: for (let k = 0; guard++ < 600; k += iv) {
      const y = y0 + Math.floor((m0 + k) / 12), m = (m0 + k) % 12, dim = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), L = [];
      if (bymd.length) for (const md of bymd) { const dd = md < 0 ? dim + md + 1 : md; if (dd >= 1 && dd <= dim) L.push(dd); }
      else if (byday.length) for (const x of byday) { const all = []; for (let dd = 1; dd <= dim; dd++) if (wday(y, m, dd) === x.d) all.push(dd); const pick = x.n > 0 ? [all[x.n - 1]] : x.n < 0 ? [all[all.length + x.n]] : all; for (const dd of pick) if (dd) L.push(dd); }
      else if (d0 <= dim) L.push(d0);
      for (const dd of L.sort((a, c) => a - c)) if (!push(at(y, m, dd))) break outer2;
    }
  } else if (freq === 'YEARLY') { for (let k = 0; guard++ < 60; k += iv) if (!push(at(y0 + k, m0, d0))) break; }
  else if (s0 < to) out.push(s0);
  return out;
}
function icsEvents(txt, from, to) {
  const E = icsParse(txt), over = {}, out = [];
  for (const e of E) if (e.rid != null && e.uid) (over[e.uid] || (over[e.uid] = {}))[Math.round(e.rid / 60000)] = e;
  for (const e of E) {
    if (e.rid != null) continue;
    const len = e.e ? e.e.ms - e.s.ms : e.dur || (e.s.all ? 864e5 : 0), O = (e.uid && over[e.uid]) || {};
    for (const s of icsStarts(e, from, to)) {
      const o = O[Math.round(s / 60000)];
      if (o) { if (o.st === 'CANCELLED') continue; const ol = o.e ? o.e.ms - o.s.ms : o.dur || len; if (o.s.ms < to && o.s.ms + ol > from) out.push([o.s.ms, o.s.ms + ol, o.t || e.t || 'Busy', o.l || e.l || '', o.s.all ? 1 : 0]); continue; }
      if (e.st === 'CANCELLED') continue;
      if (s + len > from) out.push([s, s + len, e.t || 'Busy', e.l || '', e.s.all ? 1 : 0]);
    }
  }
  return out.sort((a, b) => a[0] - b[0]).slice(0, 2500);
}

/* ---------- fetching (phone app only) ---------- */
let CALBUSY = false;
async function calRefresh(force, only) {
  if (!NATIVE || !PX.ext || CALBUSY) return;
  const L = calList().filter(c => c.u && (!only || c.id === only) && (force || !c.at || Date.now() - c.at > 3 * 3600e3));
  if (!L.length) return;
  CALBUSY = true;
  for (const c of L) {
    try {
      const r = await nat('fetchText', { url: c.u.replace(/^webcal:/i, 'https:') });
      if (!r || !r.text || !/BEGIN:VCALENDAR/i.test(r.text)) throw new Error(r && r.status ? 'The link answered ' + r.status : 'That link isn’t a calendar file');
      const from = Date.now() - 21 * 864e5, to = Date.now() + 200 * 864e5, ev = icsEvents(r.text, from, to);
      const part = { cals: { [c.id]: { at: Date.now(), err: null, cnt: ev.length } }, ev: { [c.id]: JSON.stringify(ev) } };
      S.ext = deep(S.ext || {}, part); EXI = null; mergeTo(PX.ext, 'ext', part);
    } catch (e) {
      const part = { cals: { [c.id]: { at: Date.now(), err: String(e && e.message || e).slice(0, 120) } } };
      S.ext = deep(S.ext || {}, part); mergeTo(PX.ext, 'ext', part);
    }
  }
  CALBUSY = false; scheduleRender(); if (S.sheet === 'settings' || S.sheet === 'calimp') renderSheet();
}
function calSetHTML() {
  const L = calList();
  return `<div class="fld"><span class="lb">Other calendars</span>` + L.map(c => `<div class="calr" style="${tone(COLORS[c.c] || COLORS.sky)}"><span class="fdot"></span><span class="rt"><b>${esc(c.n)}</b><small>${c.err ? 'Couldn’t update: ' + esc(c.err) : c.at ? (c.cnt || 0) + ' events · updated ' + esc(agoText(c.at)) : NATIVE ? 'Updating…' : 'Updates when you open the Dingus app on your phone'}</small></span>` +
    `<label class="tog"><input type="checkbox" data-cal="${esc(c.id)}"${c.on !== false ? ' checked' : ''} aria-label="Show ${esc(c.n)}"><span class="tg"></span></label><button class="ib" data-act="cal-del" data-v="${esc(c.id)}" aria-label="Remove ${esc(c.n)}">${I.x}</button></div>`).join('') +
    `<div class="line"><button class="btn" data-act="cal-add">${lico('plus')}Add a calendar</button>${L.length && NATIVE ? '<button class="btn" data-act="cal-now">Update now</button>' : ''}</div>` +
    '<p class="note-s">Shows Google Calendar or your uni timetable on Today, Week and Month, read-only. Uses a private calendar link.</p></div>';
}
const agoText = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 2 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + 'h ago' : V.fmtDay(V.ymd(new Date(ms))); };
function calImpHTML() {
  const C = S.pcal;
  return `<div class="sh-h"><h2 id="shTitle">Add a calendar</h2>${xBtn}</div>` +
    `<div class="fld"><span class="lb">Which one</span><div class="seg">${[['g', 'Google Calendar'], ['uni', 'Uni timetable'], ['o', 'Other']].map(([k, l]) => `<button data-act="cal-kind" data-v="${k}" aria-pressed="${C.k === k}">${l}</button>`).join('')}</div></div>` +
    (C.k === 'g' ? '<ol class="steps"><li>On your laptop, open <b translate="no">calendar.google.com</b> and sign in.</li><li>On the left, point at your calendar, tap the <b translate="no">three dots</b>, then <b translate="no">Settings and sharing</b>.</li><li>Scroll down to <b translate="no">Integrate calendar</b> and copy <b translate="no">Secret address in iCal format</b> (it ends in .ics).</li><li>Paste it below. Keep it private: anyone with the link can see your calendar.</li></ol>'
      : C.k === 'uni' ? '<ol class="steps"><li>Your Reading timetable is in your uni <b translate="no">Outlook calendar</b>. Open <b translate="no">outlook.office.com</b> on your laptop and sign in with your uni account.</li><li>Tap the <b translate="no">cog</b> (Settings), then <b translate="no">Calendar</b>, then <b translate="no">Shared calendars</b>.</li><li>Under <b translate="no">Publish a calendar</b>, choose <b translate="no">Calendar</b> and <b translate="no">Can view all details</b>, then <b translate="no">Publish</b>.</li><li>Copy the <b translate="no">ICS</b> link and paste it below. If publishing is turned off for students, ask the IT Service Desk, or export the timetable from the Uni of Reading app.</li></ol>'
      : '<p class="sub">Paste any calendar link that ends in .ics (it may start with webcal://).</p>') +
    `<div class="fld"><label for="cal-n">Name</label><input id="cal-n" class="tin tsm" maxlength="30" value="${esc(C.n)}"></div>` +
    `<div class="fld"><label for="cal-u">Calendar link</label><input id="cal-u" class="tin tsm" inputmode="url" autocomplete="off" placeholder="https://… .ics" value="${esc(C.u)}"></div>` +
    `<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="cal-save">Add</button></div>`;
}
function calAct(act, b, v) {
  switch (act) {
    case 'cal-add': S.pcal = { k: 'g', n: 'Google Calendar', u: '' }; openSheet('calimp'); break;
    case 'cal-kind': S.pcal.k = v; if (!S.pcal.n || ['Google Calendar', 'Timetable', 'Calendar'].includes(S.pcal.n)) S.pcal.n = v === 'g' ? 'Google Calendar' : v === 'uni' ? 'Timetable' : 'Calendar'; renderSheet(); break;
    case 'cal-save': { const C = S.pcal, u = C.u.trim();
      if (!/^(https|webcal):\/\/\S+$/i.test(u)) { toast('Paste the full link, starting with https:// or webcal://'); break; }
      const id = newId(), used = calList().map(c => c.c), c = CALCOL.find(x => !used.includes(x)) || 'sky';
      const part = { cals: { [id]: { n: (C.n || 'Calendar').trim().slice(0, 30), u, c, on: true, at0: Date.now() } } };
      S.ext = deep(S.ext || {}, part); EXI = null; mergeTo(PX.ext, 'ext', part); closeSheet(); openSheet('settings');
      toast(NATIVE ? 'Added. Downloading it now…' : 'Added. It downloads next time you open the Dingus app on your phone.'); calRefresh(true, id); break; }
    case 'cal-del': { const id = v, c = S.ext && S.ext.cals && S.ext.cals[id]; if (!c) break; const part = { cals: { [id]: null }, ev: { [id]: null } };
      S.ext = deep(S.ext || {}, part); EXI = null; mergeTo(PX.ext, 'ext', part); renderSheet(); render(); toast('Calendar removed'); break; }
    case 'cal-now': calRefresh(true); toast('Updating…'); break;
    case 'ext-open': { const own = /^e~/.test(v) && S.evs.get(v.slice(2)); if (own) { openForm(own); break; } S.pxe = v; openSheet('extinfo'); break; }
    case 'ext-task': { const e = extFind(S.pxe); if (!e) break; closeSheet(); openForm({ title: e.t, date: e.d }); break; }
    case 'ext-cd': { const e = extFind(S.pxe); if (!e) break; closeSheet(); openCd(null); Object.assign(S.pcd, { n: e.t, d: e.d, t: e.all ? '' : V.fromMin(e.s) }); renderSheet(); break; }
    default: return false;
  }
  return true;
}
// "Next up" on Home also looks at calendar events
{ const g0 = GLANCE.next.get;
  GLANCE.next.get = function () {
    const r = g0(), n = nowMin(), e = extOn(todayStr()).find(x => !x.all && x.e > n);
    if (e && (r.v === 'Free' || V.toMin(r.v) > e.s)) return { v: e.s <= n ? 'Now' : V.fromMin(e.s), l: e.t, go: 'day', c: COLORS[e.c] };
    return r;
  }; }

/* =====================================================================================================
   SLEEP, round two (December 2026). What the research and paid sleep apps (Rise, Sleep Cycle Premium) do:
   - Your sleep day: times worked out back from your get-up time, with your own caffeine cut-off (14:00 by default).
     Morning daylight within an hour of waking (5–10 min if sunny, about 20 if cloudy); naps of 20–30 min before
     15:00; hard exercise finished 2 hours before bed; the last big meal 3 hours before; alcohol stopped 4 hours
     before; screens away 30 minutes before lights out. Sources: Gardiner 2023 (caffeine meta-analysis), Sleep
     Foundation and NHS guidance, Huberman/Stanford on morning light, Stutz 2019 (evening exercise).
   - Sleep debt over the last 7 nights and how regular your times are. Regular timing predicted health better
     than sleep length in UK Biobank (Windred 2023).
   - Alarm sound: a melody you can hum, around 500 Hz (the key of C), 100–120 beats a minute. RMIT's studies
     (McFarlane 2020, 2022) found melodic alarms like this leave people less groggy than beeps.
   - Logging in about 10 seconds: times and how rested, then optional detail and tags for the day before.
   ===================================================================================================== */
const cafTime = () => SLP().caf || '14:00';
const MELODY = [[72, 1], [76, 1], [74, 1], [72, 1], [67, 1], [69, 1], [72, 2], [76, 1], [74, 1], [72, 1], [69, 1], [67, 1], [71, 1], [72, 2]]; // MIDI note, beats
const MBASS = [[60, 0], [60, 2], [65, 4], [65, 6], [64, 8], [64, 10], [55, 12], [60, 14]]; // note, beat
let MCTX = null, MSTOP = 0;
function melodyPlay() { // a preview of the alarm sound, made the same way as the file on the phone
  try {
    if (MCTX && MSTOP > Date.now()) { MCTX.close(); MCTX = null; MSTOP = 0; toast('Stopped'); return; }
    MCTX = new (window.AudioContext || window.webkitAudioContext)();
    const c = MCTX, b = 60 / 110, t0 = c.currentTime + 0.05, out = c.createGain(); out.gain.value = 0.25; out.connect(c.destination);
    const note = (m, at, len, amp) => {
      const f = 440 * 2 ** ((m - 69) / 12);
      [[1, 1, 3.2], [2, .35, 4.5], [3.01, .12, 6], [4.2, .05, 9]].forEach(([k, a, dk]) => {
        const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * k; o.connect(g); g.connect(out);
        g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(amp * a, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, at + Math.max(0.5, len * 1.6) * (3.2 / dk)); o.start(at); o.stop(at + 2);
      });
    };
    for (let rep = 0; rep < 2; rep++) { const r0 = t0 + rep * 16 * b; let t = r0; for (const [m, d] of MELODY) { note(m, t, d * b, 0.55); t += d * b; } for (const [m, at] of MBASS) note(m - 12, r0 + at * b, 2 * b, 0.22); }
    MSTOP = Date.now() + 32 * b * 1000; setTimeout(() => { if (MSTOP && Date.now() >= MSTOP - 50 && MCTX) { MCTX.close(); MCTX = null; MSTOP = 0; } }, 32 * b * 1000 + 300);
  } catch (_) { toast('Your browser can’t play this'); }
}

/* ---------- your sleep day ---------- */
function sleepDay() {
  const s = SLP(), t = sleepTimes(), w = t.w, lo = t.lo, m = x => (x + 1440) % 1440;
  return [
    [w, m(w + 60), hico('sun'), 'Get daylight', 'Within an hour of getting up: 5–10 min outside if it’s sunny, about 20 if it’s cloudy. It sets your body clock for tonight.'],
    [V.toMin(cafTime()), null, I.clock, 'Last coffee or tea', 'Caffeine keeps working for hours, so stop by ' + cafTime() + '. Energy drinks and pre-workout count too.', 'caf'],
    [13 * 60, 15 * 60, lico('rest'), 'Nap window', 'If you need one: 20–30 min, finished before 15:00. Longer or later naps make it harder to fall asleep.'],
    [m(lo - 240), null, lico('glass'), 'Last alcoholic drink', 'Alcohol helps you drop off but breaks up sleep later in the night. Stop 4 hours before bed, or skip it.'],
    [m(lo - 180), null, hico('food'), 'Last big meal', 'Finish eating properly 3 hours before lights out. A small snack later is fine.'],
    [m(lo - 120), null, hico('gym'), 'Hard workouts done', 'Exercise helps you sleep, but hard sessions in the last 2 hours before bed can keep you wired.'],
    [t.wd, null, lico('wind'), 'Wind down', 'Dim the lights, put work away, something calm.'],
    [m(lo - 30), null, hico('timer'), 'Phone away', 'Screens off and out of reach of the bed. Set your alarm first.'],
    [lo, null, I.moon, 'Lights out', 'For ' + hm(t.need) + ' of sleep before ' + s.wake + '.'],
  ];
}
function dayPlanCard() {
  const s = SLP(), w = sleepTimes().w, rel = x => (x - w + 1440) % 1440, L = sleepDay().sort((a, b) => rel(a[0]) - rel(b[0])), n = nowMin(), nr = rel(n);
  let next = L.findIndex(r => rel(r[0]) >= nr); if (next < 0) next = L.length - 1;
  const t = sleepTimes();
  return `<div class="card"><h2 class="ch">Your sleep day<button class="lnk cn" data-act="sl-set">Change</button></h2><ol class="sday2">` + L.map(([a, b, ic, l, why, k], i) =>
    `<li class="${i === next ? 'nx' : rel(a) < nr && (b == null || rel(b) < nr) ? 'past' : ''}"><span class="sd-t num">${V.fromMin(a)}${b != null ? '–' + V.fromMin(b) : ''}</span><span class="sd-i">${ic}</span><span class="sd-b"><b>${l}</b><small>${why}</small></span></li>`).join('') + '</ol>' +
    (NATIVE ? `<label class="tog"><input type="checkbox" id="sl-remw"${s.remWind !== false ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Wind-down reminder</b><small>A notification at ${V.fromMin(t.wd)}</small></span></label>` +
      `<label class="tog"><input type="checkbox" id="sl-reml"${s.remLights ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Lights-out reminder</b><small>A notification at ${V.fromMin(t.lo)}</small></span></label>` +
      `<label class="tog"><input type="checkbox" id="sl-remc"${s.remCaf ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Caffeine cut-off reminder</b><small>A notification at ${cafTime()}</small></span></label>` : '') + '</div>';
}

/* ---------- debt and regularity ---------- */
function sleepMore(st) {
  if (!st || st.n < 3) return null;
  const td = todayStr(), from = V.addDays(td, -7), L = st.L.filter(x => x.d > from), need = st.need;
  const debt = L.length >= 3 ? Math.max(0, L.reduce((a, x) => a + (need - x.c.tst), 0)) : null;
  const bedM = st.L.filter(x => x.bed).map(x => { const d = new Date(x.bed); let m = d.getHours() * 60 + d.getMinutes(); if (m < 720) m += 1440; return m; });
  const mb = bedM.reduce((a, b) => a + b, 0) / Math.max(1, bedM.length), bsd = bedM.length >= 3 ? Math.round(Math.sqrt(bedM.reduce((s, v) => s + (v - mb) ** 2, 0) / bedM.length)) : null;
  const worst = Math.max(st.wsd, bsd || 0);
  return { debt, n7: L.length, bsd, reg: worst <= 30 ? 'Steady' : worst <= 60 ? 'Fairly steady' : 'Varies a lot' };
}

/* ---------- the log ---------- */
function sleepLogHTML() {
  const L = nightList().slice(0, 90), need = SLP().need;
  let h = `<div class="sh-h"><h2 id="shTitle">Sleep log</h2>${xBtn}</div>`;
  if (!L.length) return h + '<p class="muted">No nights yet. Log one with the button below, or tap “I’m up” in the morning.</p>' + `<div class="sh-f"><button class="btn pri" data-act="ck-new">Add a night</button><span class="sp"></span></div>`;
  const wk = {}; for (const n of L) (wk[V.mondayOf(n.d)] || (wk[V.mondayOf(n.d)] = [])).push(n);
  for (const mon of Object.keys(wk).sort().reverse()) {
    const N = wk[mon], C = N.map(nightCalc).filter(Boolean), avg = C.length ? Math.round(C.reduce((a, c) => a + c.tst, 0) / C.length) : 0;
    h += `<h3 class="mday">${mon === V.mondayOf(todayStr()) ? 'This week' : 'Week of ' + esc(V.ddmm(mon))}<span class="num">${C.length ? hm(avg) + ' a night' : ''}</span></h3>`;
    h += N.map(n => { const c = nightCalc(n), tg = Object.keys(tagsOn(V.addDays(n.d, -1))).filter(k => tagsOn(V.addDays(n.d, -1))[k]);
      const bar = c ? Math.max(4, Math.min(100, Math.round(c.tst / Math.max(need, 1) * 100))) : 0;
      return `<button class="mrow slrow" data-act="ck-open" data-v="${n.d}" style="${tone(COLORS.lav)}"><span class="sl-d"><b>${esc(V.DAY_SHORT[V.weekday(n.d)])}</b><small class="num">${esc(V.ddmm(n.d))}</small></span>` +
        `<span class="rt"><b class="num">${n.bed ? hhmm(n.bed) + ' – ' : ''}${hhmm(n.wake)}</b><small>${c ? c.se + '% asleep in bed' : ''}${n.q ? ' · ' + RESTED.find(r => r[0] === n.q)[1].toLowerCase() : ''}${n.snz ? ' · ' + plural(n.snz, 'snooze') : ''}${tg.length ? ' · ' + esc(tg.map(tagLabel).join(', ').toLowerCase()) : ''}${n.chk ? '' : ' · tap to add detail'}</small><i class="slbar"><i style="width:${bar}%"></i></i></span><span class="amt num">${c ? hm(c.tst) : '–'}</span></button>`; }).join('');
  }
  return h + `<div class="sh-f"><button class="btn" data-act="ck-new">Add a night</button><span class="sp"></span><button class="btn pri" data-act="close">Done</button></div>`;
}
function usualTimes() { // the usual bed and wake times of the last 14 nights
  const L = nightList().slice(0, 14).filter(n => n.bed && n.wake); if (L.length < 3) return null;
  const med = A => { const s = A.slice().sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
  const bm = med(L.map(n => { const d = new Date(n.bed); let m = d.getHours() * 60 + d.getMinutes(); if (m < 720) m += 1440; return m; })) % 1440;
  const wm = med(L.map(n => { const d = new Date(n.wake); return d.getHours() * 60 + d.getMinutes(); }));
  return { bed: V.fromMin(Math.round(bm / 5) * 5 % 1440), wake: V.fromMin(Math.round(wm / 5) * 5 % 1440) };
}
// Before 10/12/2026, nights edited in the check-in were saved 12 hours late (19:20 instead of 07:20). Put them back once.
function sleepFix12(k = 0) {
  if (!S.settingsLoaded) { if (k < 15) setTimeout(() => sleepFix12(k + 1), 2000); return; }
  if (!S.sleep || (S.settings.fixes || {}).night12) return;
  const fix = {};
  for (const [d, n] of kept(S.sleep.nights)) {
    if (!n.chk || !n.wake) continue;
    const w = new Date(n.wake), b = n.bed ? new Date(n.bed) : null;
    if (V.ymd(w) === d && w.getHours() >= 15 && (!b || (b.getHours() >= 8 && b.getHours() < 20))) fix[d] = Object.assign({}, n, { wake: n.wake - 12 * 3600e3, bed: n.bed ? n.bed - 12 * 3600e3 : null });
  }
  if (Object.keys(fix).length) saveSleep({ nights: fix });
  S.settings.fixes = Object.assign({}, S.settings.fixes, { night12: Date.now() }); saveSettings();
}

/* =====================================================================================================
   RUSSIAN: menus and buttons in Russian, switched in Settings → Language.
   How it works: the screens are still built in English, then every piece of text is swapped for its Russian
   version just before it's drawn (a MutationObserver runs before the browser paints, so English never flashes).
   Day and month names, durations ("7 ч 30 мин") and counts ("3 задачи", with Russian plural rules) are made in
   Russian directly. Things you typed yourself (task names, notes, shopping items) are never changed.
   ===================================================================================================== */
let RUON = false;
const ruN = (n, a, b, c) => { const k = Math.abs(n) % 100, j = k % 10; return k > 10 && k < 20 ? c : j > 1 && j < 5 ? b : j === 1 ? a : c; };
const RUW = { payment: ['платёж', 'платежа', 'платежей'], task: ['задача', 'задачи', 'задач'], item: ['товар', 'товара', 'товаров'], workout: ['тренировка', 'тренировки', 'тренировок'], thing: ['вещь', 'вещи', 'вещей'],
  habit: ['привычка', 'привычки', 'привычек'], time: ['раз', 'раза', 'раз'], step: ['шаг', 'шага', 'шагов'], snooze: ['откладывание', 'откладывания', 'откладываний'], set: ['подход', 'подхода', 'подходов'],
  night: ['ночь', 'ночи', 'ночей'], 'tagged day': ['отмеченный день', 'отмеченных дня', 'отмеченных дней'], 'priced item': ['товар с ценой', 'товара с ценой', 'товаров с ценой'],
  'new personal best': ['новый личный рекорд', 'новых личных рекорда', 'новых личных рекордов'], 'new best': ['новый рекорд', 'новых рекорда', 'новых рекордов'], exercise: ['упражнение', 'упражнения', 'упражнений'],
  event: ['событие', 'события', 'событий'], pickup: ['разблокировка', 'разблокировки', 'разблокировок'], day: ['день', 'дня', 'дней'], 'calendar event': ['событие в календаре', 'события в календаре', 'событий в календаре'] };
const EN_DAYS = { DAY_SHORT: V.DAY_SHORT.slice(), DAY_LONG: V.DAY_LONG.slice(), MONTH_LONG: V.MONTH_LONG.slice() };
const RU_DAYS = { DAY_SHORT: ['', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], DAY_LONG: ['', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'],
  MONTH_LONG: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'] };
const FMTDUR = V.fmtDur;

// "English|Русский". A leading = means: only when it's the whole text (short words that would be wrong inside sentences).
const RUTXT = `Home|Главная
Morning readiness|Готовность к дню
money is locked|деньги закрыты
Switch it on in the phone app|Включи это в приложении на телефоне
Phone time comes from the Dingus phone app. Switch it on there and it shows here too.|Время в телефоне приходит из приложения Dingus на телефоне. Включи его там, и оно появится здесь.
=Last 30 days|Последние 30 дней
=Week by week|По неделям
=Later today|Позже сегодня
=Moved to tomorrow|Перенесено на завтра
=Moved to this evening|Перенесено на вечер
It’s too late today. Try Tomorrow.|Сегодня уже поздно. Перенеси на завтра.
Tip: swipe a task left to move it to later or tomorrow|Совет: смахни задачу влево, чтобы перенести её на потом или на завтра
=Hats|Шапки
=Neck|Шея
=Glasses|Очки
=Beds|Лежанки
=Backgrounds|Фоны
=Wearing|Надето
=Owned|Куплено
=What to shop for|Что купить
=Bobble hat|Шапка с помпоном
=Ribbon bow|Бантик
=Baseball cap|Кепка
=Flower crown|Венок
=Wizard hat|Шляпа волшебника
=Graduation cap|Шапочка выпускника
=Little crown|Корона
=Santa hat|Шапка Санты
=Reindeer antlers|Оленьи рога
=Witch hat|Шляпа ведьмы
=Cosy scarf|Тёплый шарф
=Bow tie|Бабочка
=Bell collar|Ошейник с колокольчиком
=Festive scarf|Праздничный шарф
=Round glasses|Круглые очки
=Sunglasses|Солнечные очки
=Heart glasses|Очки-сердечки
=Cushion|Подушка
=Basket|Корзинка
=Cardboard box|Коробка
=Cloud|Облако
=Sunset|Закат
=Starry night|Звёздная ночь
=Meadow|Луг
=Library|Библиотека
=Deep space|Космос
=Snowfall|Снегопад
=Pumpkin patch|Тыквенное поле
=Lovehearts|Сердечки
=Lovely|Чудесно
Little paws, big plans.|Маленькие лапки, большие планы.
Ready for school. Well, a small one.|Готов к школе. Ну, к маленькой.
Moody, hungry, very tall.|Капризный, голодный и очень высокий.
All grown up and still napping.|Совсем взрослый, но всё ещё любит поспать.
A legend. It even has a crown now.|Легенда. Теперь даже с короной.
Preparing your week…|Готовлю твою неделю…
=Counting what you ticked off|Считаю, что ты сделал
=Adding up your focus|Складываю время фокуса
=Checking your habits|Проверяю привычки
=Looking at your workouts|Смотрю тренировки
=Adding up your spending|Считаю траты
=Looks like a subscription|Похоже на подписку
From what you’ve spent. Add it to see renewals coming and get a warning the day before.|По твоим тратам. Добавь, чтобы видеть продления и получать напоминание за день.
=Not one|Не подписка
=Phone time|Время в телефоне
How much you use your phone|Сколько ты сидишь в телефоне
=phone time today|в телефоне сегодня
=on your phone today|в телефоне сегодня
=Counting…|Считаю…
Tap to switch on Usage access|Нажми, чтобы включить доступ к статистике
=On your phone today|В телефоне сегодня
Your daily average shows here after a couple of days.|Среднее за день появится через пару дней.
=pickups|разблокировок
=first pickup|первая разблокировка
=longest break|самый долгий перерыв
=Through the day|В течение дня
=Most used today|Больше всего сегодня
No app has had more than a minute yet today.|Пока ни одно приложение не набрало больше минуты.
=Last 7 days|Последние 7 дней
Counted by Android from when apps were open. It stays on this phone.|Считает Android по времени, когда были открыты приложения. Данные остаются на этом телефоне.
=Usage access settings|Настройки доступа к статистике
Counting your phone time…|Считаю время в телефоне…
See how much you use your phone|Узнай, сколько ты сидишь в телефоне
Screen time, how often you pick it up, your first pickup of the day and your longest break, plus which apps take the most time.|Время экрана, сколько раз ты берёшь телефон, первая разблокировка за день и самый долгий перерыв, а ещё какие приложения забирают больше всего времени.
Dingus reads Android’s own record of which apps were open and when. It stays on your phone and is never uploaded.|Dingus читает собственную запись Android о том, какие приложения и когда были открыты. Данные остаются на телефоне и никуда не отправляются.
=Switch on|Включить
=Hide Phone time|Скрыть время в телефоне
Phone time works in the Dingus phone app, which can read how long your phone was in use.|Время в телефоне работает в приложении Dingus для телефона: только оно может узнать, сколько ты пользовался телефоном.
Minutes of phone use in each hour today|Минуты в телефоне по часам за сегодня
=Food|Еда
=Calories and water|Калории и вода
=kcal today|ккал сегодня
=kcal eaten today|ккал съедено сегодня
=kcal left today|ккал осталось сегодня
=kcal over today|ккал сверх нормы сегодня
Tap to set a daily goal|Нажми, чтобы задать цель
Loading your food diary…|Загружаю дневник питания…
=Set a daily calorie goal|Задай дневную норму калорий
Dingus can work it out from your height, weight, age and how active you are, or you can type your own number.|Dingus может рассчитать её по росту, весу, возрасту и активности, или ты можешь ввести своё число.
=Work it out|Рассчитать
=Type a number|Ввести число
=kcal left|ккал осталось
=kcal over|ккал сверх
=eaten|съедено
=goal|цель
=Protein|Белки
=Carbs|Углеводы
=Fat|Жиры
=Water|Вода
=Breakfast|Завтрак
=Lunch|Обед
=Dinner|Ужин
=Day before|Предыдущий день
=Day after|Следующий день
=Remove a glass|Убрать стакан
=Water goal reached|Норма воды выполнена
=Change goals|Изменить цели
=Set goals|Задать цели
Calories are typical values. The label on the pack is more exact. Goals are a rough guide, not medical advice.|Калории указаны примерно. На упаковке точнее. Цели — ориентир, а не медицинский совет.
=Add food|Добавить еду
=Quick add calories|Быстро добавить калории
=Popular|Популярное
=Yours|Твоё
=Everyday foods|Обычные продукты
Not in the everyday list.|Нет в списке обычных продуктов.
=From Open Food Facts|Из Open Food Facts
Searching Open Food Facts…|Ищу в Open Food Facts…
Nothing found online. Try fewer words, or use Quick add.|В интернете ничего не нашлось. Попробуй меньше слов или быстрое добавление.
=Back to everyday foods|Назад к обычным продуктам
Couldn’t reach Open Food Facts. Check your internet, or use Quick add.|Не удалось связаться с Open Food Facts. Проверь интернет или добавь вручную.
Search foods, or type a barcode number|Найди продукт или введи номер штрихкода
=Meal|Приём пищи
=How much|Сколько
=kcal|ккал
=g|г
=Quick add|Быстрое добавление
=What was it?|Что это было?
=Calories|Калории
=Protein, carbs and fat|Белки, углеводы и жиры
=Optional, in grams|Необязательно, в граммах
=e.g. Mum’s curry|напр. мамин борщ
=Number of portions|Количество порций
Type the calories, like 450|Введи калории, например 450
Type how much you had|Введи, сколько ты съел
Type how many grams|Введи, сколько граммов
Type how many portions|Введи, сколько порций
=Grams|Граммы
=Portions|Порции
=Daily goals|Дневные цели
=How to set it|Как задать
=Sex|Пол
=The formula differs slightly|Формула немного отличается
=Female|Женский
=Male|Мужской
=Age|Возраст
=Height|Рост
=Weight|Вес
=cm|см
=How active are you?|Насколько ты активен?
=Mostly sitting|В основном сижу
Lectures, desk, little walking|Лекции, стол, мало хожу
=Lightly active|Немного активен
Walking around campus, exercise 1–3 days a week|Хожу по кампусу, спорт 1–3 дня в неделю
=Active|Активен
Exercise 3–5 days a week|Спорт 3–5 дней в неделю
=Very active|Очень активен
Hard exercise most days, or an on-your-feet job|Тяжёлые тренировки почти каждый день или работа на ногах
=Your aim|Твоя цель
=Lose weight|Похудеть
=Stay the same|Сохранить вес
=Gain weight|Набрать вес
=kcal a day|ккал в день
Fill in the boxes above to see your number.|Заполни поля выше, чтобы увидеть своё число.
=Calories a day|Калорий в день
The NHS guide is about 2,000 kcal a day for women and 2,500 for men, but it depends on your size and how active you are.|По данным NHS, это около 2000 ккал в день для женщин и 2500 для мужчин, но всё зависит от твоего роста, веса и активности.
=Glasses a day|Стаканов в день
=Glass size|Объём стакана
The NHS suggests 6 to 8 glasses of fluid a day, more when it’s hot or you’re exercising.|NHS советует 6–8 стаканов жидкости в день, больше — в жару или при нагрузке.
Fill in sex, age, height and weight|Заполни пол, возраст, рост и вес
Type a daily number between 800 and 6,000|Введи число от 800 до 6000 в день
Calendar|Календарь
Focus|Фокус
Sleep|Сон
Life|Жизнь
Money|Деньги
Shopping|Покупки
Gym|Зал
Review|Обзор
=Day|День
=Week|Неделя
Your alarm can’t show its Stop screen|Будильник не может показать кнопку «Стоп»
Without this, alarms ring with nothing on screen to stop them|Без этого будильник звонит, но на экране нечем его выключить
So the alarm screen shows over the lock screen|Чтобы экран будильника появлялся поверх блокировки
Allow notifications, so your alarm can show its Stop screen|Разреши уведомления, чтобы будильник мог показать кнопку «Стоп»
If Android says it’s a|Если Android пишет, что это
restricted setting|ограниченная настройка
: open|: открой
Settings → Apps → Dingus|Настройки → Приложения → Dingus
, tap the|, нажми
menu at the top right, choose|в правом верхнем углу и выбери
Allow restricted settings|Разрешить ограниченные настройки
, then come back and tap the button again.|, затем вернись и нажми кнопку ещё раз.
=Month|Месяц
=Year|Год
=Today|Сегодня
=Tomorrow|Завтра
=Yesterday|Вчера
This week|Эта неделя
Last week|Прошлая неделя
Next week|Следующая неделя
This month|Этот месяц
This year|Этот год
=Add|Добавить
+ Add|+ Добавить
=Save|Сохранить
=Cancel|Отмена
=Close|Закрыть
=Delete|Удалить
=Done|Готово
=Edit|Изменить
=Change|Изменить
=Undo|Отменить
=Open|Открыть
=Back|Назад
=Next|Далее
=Previous|Назад
=Skip|Пропустить
=Stop|Стоп
=Start|Начать
=Finish|Закончить
=Later|Позже
=Search|Поиск
=Settings|Настройки
=Remove|Убрать
=Optional|Необязательно
=optional|необязательно
=Show more|Показать ещё
=More|Ещё
=Less|Меньше
=Other|Другое
=None|Нет
=Never|Никогда
=Off|Выкл
=Once|Один раз
=OK|Нормально
=Any time|В любое время
=Not set|Не задано
=Try it|Попробовать
=Log it|Записать
=Add it|Добавить
=Ready|Готово
=Free|Свободно
=Notes|Заметки
=Name|Название
=Label|Подпись
=Date|Дата
=Time|Время
=When|Когда
=What|Что
=From|От
=By|К дате
=Amount|Сумма
=Price|Цена
=Target|Цель
=Category|Категория
=Colour|Цвет
=Colours|Цвета
=Icon|Значок
=Sound|Звук
=Volume|Громкость
=Snooze|Отложить
=Repeat|Повтор
=Length|Длительность
=Priority|Приоритет
=High|Высокий
=Medium|Средний
=Low|Низкий
=Subtasks|Подзадачи
=Deadline|Срок
=Task|Задача
=Tasks|Задачи
=Habit|Привычка
=Habits|Привычки
=Alarm|Будильник
=Alarms|Будильники
=Workout|Тренировка
=Spending|Траты
=Spent|Потрачено
=Money in|Поступление
=Recent|Недавние
=Progress|Прогресс
=History|История
=Best|Лучший
=Patterns|Связи
=Tags|Метки
=Countdowns|Обратный отсчёт
=Companion|Питомец
=Routines|Распорядки
=Insight|Наблюдение
=Highlights|Главное
=Leftovers|Остатки
=Areas|Разделы
=Main|Главное
=Legend|Легенда
=Days|Дни
=Hour|Час
=Minutes|Минуты
=Timer|Таймер
=Stopwatch|Секундомер
=Break|Перерыв
=Focus done|Фокус окончен
=Rest|Отдых
=Set|Подход
=Reps|Повторы
=kg|кг
=Weekly|Каждую неделю
=Monthly|Каждый месяц
=Yearly|Каждый год
=Weekdays|По будням
=Every day|Каждый день
=Once a week|Раз в неделю
=2 times a week|2 раза в неделю
=3 times a week|3 раза в неделю
=4 times a week|4 раза в неделю
=5 times a week|5 раз в неделю
=6 times a week|6 раз в неделю
=Every 3 months|Раз в 3 месяца
=Doesn't repeat|Без повтора
=On a day|В определённый день
=At a time|В определённое время
=On chosen weekdays|По выбранным дням
=No date|Без даты
=Unscheduled today|Без времени сегодня
=Unscheduled|Без времени
=This evening|Этим вечером
=Nothing planned|Ничего не запланировано
=Mark done|Отметить выполненным
=Edit task|Изменить задачу
=New task|Новая задача
=Task name|Название задачи
=New subtask|Новая подзадача
=Add a step|Добавить шаг
=Add a task…|Добавить задачу…
=Quick add a task|Быстро добавить задачу
=Add with the full form|Добавить через полную форму
=Close the add box|Закрыть поле добавления
=What to add|Что добавить
=Add to Google Calendar|Добавить в Google Календарь
=Phone reminder|Напоминание на телефоне
=Drag to change length|Потяни, чтобы изменить длительность
=Calendar view|Вид календаря
Next up|Дальше
=Up next:|Дальше:
Nothing else with a time today|Сегодня больше ничего со временем
nothing else at a set time|больше ничего со временем
Press and hold a task, then drag it onto the timeline.|Нажми и удерживай задачу, затем перетащи её на шкалу времени.
Drag a task onto the timeline to give it a time.|Перетащи задачу на шкалу времени, чтобы задать время.
Nothing waiting. Tasks for this day without a time show up here.|Пусто. Здесь появляются задачи на этот день без времени.
Time left on today's tasks, and roughly when you'll finish|Сколько времени осталось на сегодняшние задачи и когда примерно закончишь
Good morning|Доброе утро
Good afternoon|Добрый день
Good evening|Добрый вечер
Good night|Спокойной ночи
Plan your day|Спланируй день
Catch up|Наверстать
Plan done|План готов
Open today|Открыть сегодня
Close the day|Завершить день
Done for the day|День завершён
Here’s how today went|Вот как прошёл день
Move all to today|Перенести всё на сегодня
Move all to tomorrow|Перенести всё на завтра
Choose for each|Выбрать для каждой
See tomorrow|Посмотреть завтра
Nothing left over|Ничего не осталось
Everything for today is done or has a new date|Всё на сегодня сделано или перенесено
Nothing planned for today|На сегодня ничего не запланировано
None at a set time|Ни одной со временем
Tap + to add something|Нажми +, чтобы что-то добавить
A free day so far|Пока свободный день
At a glance|Коротко
Morning and evening|Утро и вечер
Next alarm|Следующий будильник
Next countdown|Ближайший отсчёт
Tasks left today|Осталось задач сегодня
tasks left today|задач осталось сегодня
all done today|всё сделано сегодня
habits ticked|привычек отмечено
Focus today|Фокус сегодня
focus today|фокуса сегодня
focused today|фокуса сегодня
Money left today|Осталось денег на сегодня
left to spend today|можно потратить сегодня
Spent today|Потрачено сегодня
spent today|потрачено сегодня
spent this week|потрачено за неделю
Workouts this week|Тренировки за неделю
workouts this week|тренировок за неделю
workout this week|тренировка за неделю
things to buy|вещей купить
thing to buy|вещь купить
to buy|купить
Lights out|Отбой
lights out|отбой
Best habit streak|Лучшая серия привычки
best habit streak|лучшая серия привычки
Done this week|Сделано за неделю
tasks done this week|задач сделано за неделю
Companion energy|Энергия питомца
energy today|энергии сегодня
Next payment|Следующий платёж
no alarm set|будильник не установлен
No alarm set|Будильник не установлен
Sleep last night|Сон прошлой ночью
asleep last night|сна прошлой ночью
Edit Home|Настроить главную
Reset layout|Сбросить порядок
Cards on Home|Карточки на главной
Switch cards on or off, and use the arrows to change the order.|Включай и выключай карточки, а стрелками меняй порядок.
Companion’s name|Имя питомца
Turn off what you don’t use. It disappears from Home, Life and the + button. Nothing is deleted, and you can turn it back on here.|Выключи то, чем не пользуешься. Оно пропадёт с главной, из «Жизни» и с кнопки +. Ничего не удаляется, и включить можно здесь же.
Your areas, insights and companion|Твои разделы, наблюдения и питомец
Your companion|Твой питомец
Grows with everything you do|Растёт от всего, что ты делаешь
Your den|Твоё логово
How it grows|Как он растёт
Energy today:|Энергия сегодня:
Energy only ever goes up. Days off are fine: it just rests and waits for you.|Энергия только растёт. Выходные — это нормально: он просто отдыхает и ждёт тебя.
Nothing yet today. Tick off a task or a habit to start.|Сегодня пока ничего. Отметь задачу или привычку, чтобы начать.
Kid|Малыш
Teen|Подросток
Baby|Младенец
Little|Маленький
Growing up|Подрастает
Grown-up|Взрослый
Level|Уровень
Each minute of focus|Каждая минута фокуса
Finish a workout|Закончить тренировку
Tick off a task|Отметить задачу
Tick off a habit|Отметить привычку
Log your night’s sleep|Записать сон
Log spending|Записать трату
Breathing or a sleep sound|Дыхание или звук для сна
Do a weekly review and set goals|Сделать обзор недели и поставить цели
Finish a focus session of 10 minutes or more and its creature moves in here.|Закончи сеанс фокуса от 10 минут, и его зверёк поселится здесь.
Countdowns|Обратный отсчёт
Add a countdown|Добавить отсчёт
Add an exam, a deadline or a trip, and see the days left here.|Добавь экзамен, дедлайн или поездку и смотри, сколько осталось дней.
From your calendar and deadlines|Из календаря и сроков
days left|дней осталось
day left|день остался
Insights|Наблюдения
All insights|Все наблюдения
Patterns from your last 8 weeks. They show what tends to go together, not what causes what.|Закономерности за последние 8 недель. Они показывают, что обычно идёт вместе, а не что чем вызвано.
What tends to go together|Что обычно идёт вместе
Every day of the year as a square|Каждый день года — квадратик
Every square is a day|Каждый квадрат — день
What the squares show|Что показывают квадраты
Everything|Всё
Your week, patterns between areas, and the year in squares|Твоя неделя, связи между разделами и год в квадратиках
Your weekly review is ready|Обзор недели готов
This week so far|Эта неделя пока
This week’s goals|Цели на неделю
No goals set for this week. The weekly review asks for up to three, and they sit on Home.|Целей на эту неделю нет. В обзоре недели можно поставить до трёх, и они будут на главной.
Do the weekly review|Сделать обзор недели
Do the weekly review again|Сделать обзор недели ещё раз
About 5 minutes: look back, sort what’s left over, then plan next week. Dingus offers it on Sunday from 16:00 and on Monday.|Около 5 минут: оглянись назад, разбери остатки и спланируй следующую неделю. Dingus предлагает это в воскресенье с 16:00 и в понедельник.
Weekly review|Обзор недели
Same as last week|Как на прошлой неделе
tasks done|задач сделано
of focus|фокуса
of daily habits ticked|ежедневных привычек отмечено
asleep a night, on average|сна за ночь в среднем
sleep a night|сна за ночь
Tap anything that happened|Отметь, что было
Dingus compares the nights after these days with your other nights. You can also tag yesterday when you log your sleep.|Dingus сравнивает ночи после таких дней с остальными ночами. Вчерашний день можно отметить, когда записываешь сон.
Caffeine late|Кофеин поздно
Alcohol|Алкоголь
Big meal late|Плотная еда поздно
Evening workout|Вечерняя тренировка
Screens in bed|Экран в кровати
Stressed|Стресс
Napped|Дневной сон
Unwell|Плохое самочувствие
Other nights|Другие ночи
Sleep and the next day|Сон и следующий день
Habit consistency|Постоянство привычек
Workouts each week|Тренировки по неделям
Focus each week|Фокус по неделям
Spending by day|Траты по дням недели
This month so far|Этот месяц пока
Your busiest day|Твой самый продуктивный день
Gym and focus|Зал и фокус
Habits and tasks|Привычки и задачи
Winding down|Подготовка ко сну
Not enough yet|Пока мало данных
Previous year|Предыдущий год
Next year|Следующий год
Tasks and habits ticked each day|Задачи и привычки, отмеченные за день
Bottom bar|Нижняя панель
Language|Язык
Menus and buttons. You can type in either language whichever you choose.|Меню и кнопки. Печатать можно на любом языке, что бы ты ни выбрал.
Evening starts at|Вечер начинается в
From this time, Home switches to evening: what got done, moving what’s left, tomorrow and winding down. Anything you miss shows up the next morning.|С этого времени главная переходит в вечерний режим: что сделано, перенос остатков, завтра и подготовка ко сну. Пропущенное покажется утром.
Hide or reorder cards, choose the numbers at the top, turn off areas you don’t use, and name your companion.|Скрывай и переставляй карточки, выбирай цифры сверху, выключай ненужные разделы и назови питомца.
Today’s timeline shows|Шкала дня показывает
Timeline starts at|Шкала начинается в
Timeline ends at|Шкала заканчивается в
Hours outside this are hidden so your whole day fits on the screen. If a task is earlier or later, the timeline stretches to show it.|Часы вне этого скрыты, чтобы весь день помещался на экран. Если задача раньше или позже, шкала растянется.
Focus timer|Таймер фокуса
These are the starting lengths on the Focus tab. You can also start focus from a task: tap it, then Focus.|Это начальные длительности на вкладке «Фокус». Фокус можно начать и из задачи: нажми на неё, затем «Фокус».
Task reminders|Напоминания о задачах
Reminder while Dingus is open|Напоминание, пока Dingus открыт
At the start time|Во время начала
Sent as phone notifications, even when Dingus is closed.|Приходят уведомлениями на телефон, даже когда Dingus закрыт.
Your data|Твои данные
Saved to your Claude account. Your phone and laptop show the same tasks.|Сохраняется в твоём аккаунте. На телефоне и ноутбуке одни и те же задачи.
Signed in as|Вход выполнен как
Sign out|Выйти
Export all|Экспортировать всё
Import|Импорт
Paste backup text instead|Вставить текст резервной копии
Paste the text of a Dingus backup here|Вставь сюда текст резервной копии Dingus
Import pasted text|Импортировать вставленный текст
Export saves everything (tasks, habits, focus history, settings) as one file. Keep it somewhere safe, like Google Drive.|Экспорт сохраняет всё (задачи, привычки, историю фокуса, настройки) одним файлом. Храни его в надёжном месте, например в Google Диске.
Dingus version|Версия Dingus
Garnet|Гранат
Ginger|Имбирь
Arc|Дуга
Grape|Виноград
Forest|Лес
Notifications|Уведомления
Morning summary|Утренняя сводка
Quiet while you sleep|Тишина, пока ты спишь
No task reminders between lights out and getting up. Alarms still ring.|Никаких напоминаний о задачах между отбоем и подъёмом. Будильники звонят как обычно.
Card payments|Оплаты картой
Offer to log card payments|Предлагать записать оплаты картой
Allow notification access|Разрешить доступ к уведомлениям
Other calendars|Другие календари
Add a calendar|Добавить календарь
Update now|Обновить сейчас
Shows Google Calendar or your uni timetable on Today, Week and Month, read-only. Uses a private calendar link.|Показывает Google Календарь или университетское расписание на «Сегодня», «Неделе» и «Месяце», только для просмотра. Использует личную ссылку на календарь.
Updates when you open the Dingus app on your phone|Обновится, когда откроешь приложение Dingus на телефоне
Updating…|Обновляется…
Which one|Какой
Google Calendar|Google Календарь
Uni timetable|Расписание в универе
Timetable|Расписание
Calendar link|Ссылка на календарь
Paste any calendar link that ends in .ics (it may start with webcal://).|Вставь любую ссылку на календарь, которая заканчивается на .ics (может начинаться с webcal://).
From your calendar|Из твоего календаря
Add a task for it|Добавить задачу
Count down to it|Отсчитывать дни
All day|Весь день
Edit habits|Изменить привычки
Rename habits, choose how often, or delete them. A habit “3 times a week” counts as done for the week once it’s ticked 3 times.|Переименовывай привычки, выбирай частоту или удаляй их. Привычка «3 раза в неделю» считается выполненной за неделю после трёх отметок.
New habit, e.g. drink water, or gym 3 times a week|Новая привычка, напр. пить воду или зал 3 раза в неделю
Habit name|Название привычки
Delete habit|Удалить привычку
How often|Как часто
Today's habits|Привычки на сегодня
Tick what you’ve done. The rest stay on Today.|Отметь, что сделал. Остальное останется на «Сегодня».
All habits done|Все привычки выполнены
Add a daily habit|Добавить ежедневную привычку
+ Daily habit|+ Ежедневная привычка
Daily habit, e.g. drink creatine|Привычка, напр. пить креатин
New habit|Новая привычка
New routine|Новый распорядок
No routines yet|Распорядков пока нет
A routine is a set of steps you add to a day in one tap, like a morning routine. Each time you add it, you get a fresh checklist.|Распорядок — это набор шагов, который добавляется на день одним нажатием, например утренний распорядок. Каждый раз получаешь новый чек-лист.
Make one below, or open a task with steps and tap “Save as routine”.|Создай ниже или открой задачу с шагами и нажми «Сохранить как распорядок».
Search everything|Искать везде
Search tasks, notes, spending, subscriptions, shopping, workouts, exercises and habits. Type a screen’s name, like Sleep or Settings, to jump there.|Ищи задачи, заметки, траты, подписки, покупки, тренировки, упражнения и привычки. Напиши название экрана, например «Сон» или «Настройки», чтобы перейти туда.
Start focus|Начать фокус
Sound while focusing|Звук во время фокуса
Timer or stopwatch|Таймер или секундомер
Timer settings|Настройки таймера
Keep the screen on|Не выключать экран
While a session runs and Dingus is open.|Пока идёт сеанс и Dingus открыт.
The timer works with the screen off too. If this is on, phone time apps count the whole session as time on Dingus.|Таймер работает и с выключенным экраном. Если включить, приложения учёта времени засчитают весь сеанс как время в Dingus.
Daily goal|Цель на день
More focus time|Больше времени фокуса
Less focus time|Меньше времени фокуса
More break time|Больше перерыва
Less break time|Меньше перерыва
What are you focusing on? (optional)|На чём фокусируешься? (необязательно)
What are you focusing on (optional)|На чём фокусируешься (необязательно)
No sessions yet today|Сегодня сеансов пока нет
sessions today|сеансов сегодня
Full screen|Во весь экран
Auto|Авто
Rain|Дождь
Waves|Волны
Fire|Огонь
Brown noise|Коричневый шум
White noise|Белый шум
Pink noise|Розовый шум
Forest night|Ночной лес
Safe to spend|Можно тратить
In your account|На счёте
See what's safe to spend|Узнай, сколько можно тратить
Set it up|Настроить
Just log spending|Просто записывать траты
Add next payment|Дата поступления
Update|Обновить
Spending and subscriptions|Траты и подписки
Left to spend today|Можно потратить сегодня
Over today’s amount by|Сегодня превышено на
Subscriptions|Подписки
Add a subscription|Добавить подписку
Add Spotify, Netflix, your phone contract and any free trials. Dingus adds each payment to your spending on its date, and warns you on Today the day before, or 3 days before a free trial ends.|Добавь Spotify, Netflix, мобильный тариф и пробные периоды. Dingus добавляет каждый платёж в траты в его день и предупреждает накануне, а о конце пробного периода — за 3 дня.
Payments coming up|Скоро платежи
Renews tomorrow|Продлится завтра
Payment today|Платёж сегодня
Spent or received|Потрачено или получено
What for|На что
picked from what you typed|выбрано по тому, что ты написал
Your usual|Твоё обычное
one tap logs it for today|одно нажатие — и записано на сегодня
Use it|Использовать
Last time|В прошлый раз
Groceries|Продукты
Eating out|Еда вне дома
Going out|Развлечения
Transport|Транспорт
Bills and rent|Счета и аренда
Health|Здоровье
Fun|Удовольствия
Your money|Твои деньги
Only you can see this. Check your banking app for the exact figure.|Это видишь только ты. Точную сумму проверь в банковском приложении.
How much is in your account right now?|Сколько сейчас на счёте?
When does money next come in?|Когда следующее поступление денег?
How much will it be?|Сколько придёт?
If you add it, Dingus adds it to your balance on the day, then asks for the next date.|Если укажешь, Dingus в этот день добавит сумму к балансу и спросит следующую дату.
Student Finance England pays your maintenance loan at the start of each term: late September or early October, January and April. Your exact dates are in your Student Finance account.|Student Finance England выплачивает кредит на проживание в начале каждого семестра: в конце сентября или начале октября, в январе и апреле. Точные даты — в твоём аккаунте Student Finance.
Add when money next comes in, and Dingus will show how much you can spend each day until then.|Укажи, когда придут деньги, и Dingus покажет, сколько можно тратить в день до этого.
Add your payday for a daily budget|Укажи день поступления денег, чтобы видеть бюджет на день
Set up your balance for a daily budget|Укажи баланс, чтобы видеть бюджет на день
It's a free trial|Это пробный период
Dingus warns you before it ends, so you can cancel in time.|Dingus предупредит заранее, чтобы ты не пропустил срок отмены.
Phone contract|Мобильный тариф
Savings goals|Цели накоплений
Add a savings goal|Добавить цель накоплений
Saving for something, like a trip or a laptop? Add a goal and tick off what you put aside.|Копишь на что-то, например на поездку или ноутбук? Добавь цель и отмечай, сколько отложил.
Put money aside|Отложить деньги
Other amount|Другая сумма
Take out|Забрать
Dingus works out how much a week that is. Savings goals don’t change your balance: they’re a record of what you’ve put aside.|Dingus посчитает, сколько это в неделю. Цели не меняют баланс: это учёт того, что ты отложил.
Reached. Well done.|Цель достигнута. Молодец.
Card payments to log|Оплаты картой для записи
From your bank’s notifications|Из уведомлений банка
Card payment|Оплата картой
Shopping list|Список покупок
Your list is empty|Список пуст
Type what you need in the box below, separated by commas:|Напиши, что нужно, в поле ниже через запятую:
Dingus sorts it into supermarket aisles.|Dingus разложит по отделам магазина.
You can also share a recipe's ingredients to Dingus from your browser to add them all at once.|Можно также поделиться ингредиентами рецепта из браузера, чтобы добавить всё сразу.
Buy again|Купить снова
usually about now|обычно примерно сейчас
In the trolley|В тележке
Done shopping, log what I spent|Покупки сделаны, записать трату
Done shopping|Покупки сделаны
Total paid|Всего заплачено
Just clear the list|Просто очистить список
All shops|Все магазины
Usual shop|Обычные покупки
Save as usual shop|Сохранить как обычные покупки
Add a loyalty card|Добавить карту лояльности
Share list|Поделиться списком
Which card|Какая карта
Card number|Номер карты
The long number on the card|Длинный номер на карте
Turn your screen brightness up if the scanner struggles.|Прибавь яркость экрана, если сканер не считывает.
Price each|Цена за штуку
Note|Заметка
Shop|Магазин
Aisle|Отдел
How many|Сколько
Fewer|Меньше
Item|Товар
Bakery|Выпечка
Fruit and veg|Фрукты и овощи
Meat and fish|Мясо и рыба
Dairy and eggs|Молочное и яйца
Frozen|Заморозка
Cupboard|Бакалея
Snacks|Перекусы
Drinks|Напитки
Household|Для дома
Toiletries|Гигиена
Start an empty workout|Начать пустую тренировку
Your workouts|Твои тренировки
New workout|Новая тренировка
Edit workout|Изменить тренировку
Save the workouts you repeat, like Push, Pull and Legs, and start them in one tap with last time’s weights ready.|Сохрани повторяющиеся тренировки, например «Жим», «Тяга» и «Ноги», и запускай одним нажатием с весами с прошлого раза.
Nothing yet this week.|На этой неделе пока ничего.
No workouts yet this week|На этой неделе тренировок пока нет
No workouts logged yet|Тренировок пока нет
Workout in progress|Идёт тренировка
workout in progress|идёт тренировка
Best sets|Лучшие подходы
Ranked by estimated one-rep max.|По оценке максимума на один повтор.
How it works|Как это работает
Last 4 weeks|Последние 4 недели
Steady|Без изменений
New|Новое
Change in your best set’s estimated one-rep max. Tap one for its history.|Изменение расчётного максимума лучшего подхода. Нажми, чтобы увидеть историю.
Add exercise|Добавить упражнение
Add set|Добавить подход
Remove set|Убрать подход
Remove exercise|Убрать упражнение
Discard workout|Удалить тренировку
Workout name|Название тренировки
Rest after each set|Отдых после подхода
No rest timer|Без таймера отдыха
Last time|В прошлый раз
Finish workout?|Закончить тренировку?
Keep going|Продолжить
Save workout|Сохранить тренировку
Save as a workout|Сохранить как тренировку
Start the same exercises next time in one tap.|В следующий раз эти упражнения запустятся одним нажатием.
No sets logged, but you can still save it and it counts as a workout.|Подходов нет, но можно сохранить — тренировка засчитается.
kg lifted|кг поднято
new bests|новых рекордов
new best|новый рекорд
Exercises|Упражнения
No exercises yet.|Упражнений пока нет.
Search, e.g. bench|Поиск, напр. жим
Aim|Цель
Next time|В следующий раз
Add weight|Добавь вес
Warm-up|Разминка
Plates each side|Блины с каждой стороны
Best set|Лучший подход
Chest|Грудь
Back|Спина
Legs|Ноги
Shoulders|Плечи
Arms|Руки
Core|Пресс
All|Все
body weight|свой вес
Bench press|Жим лёжа
Dumbbell bench press|Жим гантелей лёжа
Incline dumbbell press|Жим гантелей на наклонной
Chest press machine|Жим в тренажёре
Cable fly|Сведение в кроссовере
Push-up|Отжимания
Dips|Брусья
Deadlift|Становая тяга
Barbell row|Тяга штанги в наклоне
Dumbbell row|Тяга гантели в наклоне
Pull-up|Подтягивания
Chin-up|Подтягивания обратным хватом
Lat pulldown|Тяга верхнего блока
Seated cable row|Тяга нижнего блока
Face pull|Тяга к лицу
Back squat|Приседания со штангой
Leg press|Жим ногами
Romanian deadlift|Румынская тяга
Goblet squat|Гоблет-присед
Bulgarian split squat|Болгарские выпады
Walking lunge|Выпады в ходьбе
Hip thrust|Ягодичный мост
Leg extension|Разгибание ног
Leg curl|Сгибание ног
Calf raise|Подъём на носки
Overhead press|Жим стоя
Dumbbell shoulder press|Жим гантелей сидя
Lateral raise|Махи в стороны
Rear delt fly|Разводка на заднюю дельту
Shrug|Шраги
Barbell curl|Подъём штанги на бицепс
Dumbbell curl|Подъём гантелей на бицепс
Hammer curl|Молотки
Triceps pushdown|Разгибание на трицепс в блоке
Skull crusher|Французский жим
Overhead triceps extension|Разгибание из-за головы
Plank (seconds)|Планка (секунды)
Crunch|Скручивания
Hanging leg raise|Подъём ног в висе
Ab wheel|Ролик для пресса
Cable crunch|Скручивания в блоке
Lights out|Отбой
Going to sleep|Ложусь спать
Change times|Изменить время
Just woke up? Log it|Только проснулся? Запиши
Make sure alarms ring|Чтобы будильники звонили
Allow notifications|Разрешить уведомления
So alarms and bedtime reminders can show up|Чтобы появлялись будильники и напоминания о сне
Allow full-screen alarms|Разрешить будильник на весь экран
So the alarm shows over the lock screen|Чтобы будильник показывался поверх экрана блокировки
Allow alarms and reminders|Разрешить будильники и напоминания
So alarms ring at the exact minute|Чтобы будильники звонили минута в минуту
Let Dingus run in the background|Разрешить Dingus работать в фоне
Samsung can put apps to sleep. Choose “Unrestricted”.|Samsung может усыплять приложения. Выбери «Без ограничений».
Add an alarm|Добавить будильник
New alarm|Новый будильник
Edit alarm|Изменить будильник
Alarm time|Время будильника
Alarms ring from the Dingus app on your phone. You can set them here and they sync.|Будильники звонят из приложения Dingus на телефоне. Здесь их можно настроить — они синхронизируются.
Pick from your phone’s alarm sounds in the Dingus app on your phone.|Выбрать звук из мелодий телефона можно в приложении Dingus на телефоне.
Morning melody|Утренняя мелодия
Use Morning melody|Вернуть утреннюю мелодию
Hear it|Послушать
A tune you can hum, in the key of C at 110 beats a minute. Studies at RMIT found melodic alarms like this leave people less groggy than beeping ones.|Мелодия, которую можно напеть, в до мажоре, 110 ударов в минуту. Исследования RMIT показали, что после таких мелодичных будильников люди меньше «ватные», чем после пищащих.
Start quietly|Начинать тихо
Gets louder over the first minute|Становится громче в течение первой минуты
Vibrate|Вибрация
Snoozes allowed|Сколько раз можно отложить
No limit|Без ограничений
To stop it|Чтобы выключить
Maths|Примеры
Type a sentence|Набрать фразу
Memory|Память
Shake|Потрясти
How hard|Сложность
Easy|Легко
Normal|Обычно
Hard|Сложно
Wake-up check|Проверка подъёма
After you stop the alarm, Dingus asks if you’re up. If you don’t tap “I’m up” within 100 seconds, it rings again.|После выключения будильника Dingus спросит, встал ли ты. Если не нажмёшь «Я встал» за 100 секунд, он зазвонит снова.
Skip next time|Пропустить следующий раз
Test it now|Проверить сейчас
Your sleep|Твой сон
Your sleep day|Твой день для сна
Get daylight|Выйди на свет
Within an hour of getting up: 5–10 min outside if it’s sunny, about 20 if it’s cloudy. It sets your body clock for tonight.|В течение часа после подъёма: 5–10 минут на улице, если солнечно, и около 20, если пасмурно. Это настраивает внутренние часы на ночь.
Last coffee or tea|Последний кофе или чай
Last coffee or tea by|Последний кофе или чай до
Nap window|Время для дневного сна
If you need one: 20–30 min, finished before 15:00. Longer or later naps make it harder to fall asleep.|Если нужно: 20–30 минут и закончить до 15:00. Более долгий или поздний сон мешает уснуть вечером.
Last alcoholic drink|Последний алкоголь
Alcohol helps you drop off but breaks up sleep later in the night. Stop 4 hours before bed, or skip it.|Алкоголь помогает заснуть, но разбивает сон во второй половине ночи. Остановись за 4 часа до сна или обойдись без него.
Last big meal|Последний плотный приём пищи
Finish eating properly 3 hours before lights out. A small snack later is fine.|Плотно поешь за 3 часа до отбоя. Небольшой перекус позже — нормально.
Hard workouts done|Тяжёлые тренировки закончены
Exercise helps you sleep, but hard sessions in the last 2 hours before bed can keep you wired.|Спорт помогает спать, но тяжёлая тренировка за 2 часа до сна может не дать успокоиться.
Wind down|Подготовка ко сну
Dim the lights, put work away, something calm.|Приглуши свет, убери работу, займись чем-то спокойным.
Phone away|Телефон в сторону
Screens off and out of reach of the bed. Set your alarm first.|Экраны выключены и подальше от кровати. Сначала заведи будильник.
Wind-down reminder|Напоминание о подготовке ко сну
Lights-out reminder|Напоминание об отбое
Caffeine cut-off reminder|Напоминание о последнем кофе
Sleep times|Время сна
Pick the time you want to get up every day, then how much sleep you need. Dingus works back to a lights-out time.|Выбери, во сколько хочешь вставать каждый день, и сколько тебе нужно спать. Dingus рассчитает время отбоя.
Get up at|Подъём в
Most adults need 7 to 9 hours. Lights out is that long before you get up.|Большинству взрослых нужно 7–9 часов. Отбой — на столько раньше подъёма.
Caffeine keeps working for hours: a 2023 review found coffee needs about 9 hours before bed to stop cutting your sleep.|Кофеин действует часами: обзор 2023 года показал, что кофе нужно пить примерно за 9 часов до сна, чтобы он не сокращал сон.
Log last night|Записать прошлую ночь
Log a night|Записать ночь
Add a night|Добавить ночь
Sleep log|Дневник сна
Sleep diary|Дневник сна
Last night|Прошлая ночь
About 10 seconds. Best guesses are fine: this is for spotting patterns, not getting it perfect.|Около 10 секунд. Примерные ответы подойдут: это для поиска закономерностей, а не для точности.
Into bed|Лёг
Woke up|Проснулся
How rested do you feel?|Насколько ты отдохнул?
Very tired|Очень устал
Tired|Устал
Rested|Отдохнул
Very rested|Отлично отдохнул
More detail: falling asleep, waking in the night, the day before|Подробнее: засыпание, пробуждения ночью, день накануне
How long did it take to fall asleep?|Сколько засыпал?
Under 10 min|Меньше 10 мин
10–30 min|10–30 мин
30–60 min|30–60 мин
Over an hour|Больше часа
How many times did you wake up in the night?|Сколько раз просыпался ночью?
3 or more|3 и больше
Awake in total|Всего не спал
Under 15 min|Меньше 15 мин
15–30 min|15–30 мин
The day before, did any of these happen?|Было ли что-то из этого накануне?
Delete night|Удалить ночь
in bed|в кровати
asleep, about|сна, примерно
of the time in bed asleep|времени в кровати во сне
asleep a night|сна за ночь
of time in bed spent asleep (aim for 85%+)|времени в кровати во сне (цель — 85%+)
how much your wake-up time varies|насколько меняется время подъёма
to fall asleep|чтобы уснуть
Fairly steady|Довольно стабильно
Varies a lot|Сильно скачет
About the sleep you’re aiming for.|Примерно столько, сколько ты хочешь спать.
To pay back sleep debt, go to bed a little earlier for a few nights rather than sleeping in: getting up at the same time keeps your body clock steady.|Чтобы вернуть недосып, ложись немного раньше несколько ночей, а не отсыпайся утром: подъём в одно время держит внутренние часы стабильными.
Each morning, Dingus asks how you slept. After a few nights you’ll see your patterns here.|Каждое утро Dingus спрашивает, как ты спал. Через несколько ночей здесь появятся закономерности.
When you can’t sleep|Когда не спится
Can’t sleep|Не спится
What to do, and it notes the time you were awake|Что делать — и отметит, сколько ты не спал
Write tomorrow’s to-do list|Записать дела на завтра
Gets it out of your head|Чтобы выбросить из головы
Write down what’s on your mind|Запиши, что крутится в голове
It goes on tomorrow’s list|Это попадёт в список на завтра
Slow breathing|Медленное дыхание
4-7-8, three minutes|4-7-8, три минуты
Cyclic sighing|Циклические вздохи
Box breathing|Квадратное дыхание
4-7-8 breathing|Дыхание 4-7-8
In, hold, out, hold, four seconds each.|Вдох, задержка, выдох, задержка — по четыре секунды.
In for 4, hold for 7, out for 8. A slow one for falling asleep.|Вдох на 4, задержка на 7, выдох на 8. Медленное, для засыпания.
In through the nose, a second top-up breath, then a long breath out. Lifted mood more than meditation in a Stanford study.|Вдох носом, второй короткий довдох, затем долгий выдох. В исследовании Стэнфорда улучшал настроение сильнее медитации.
Get comfortable|Устройся поудобнее
Breathe in|Вдох
Breathe out|Выдох
Hold|Задержка
Top up|Довдох
Slowly out|Медленный выдох
Done. Well breathed.|Готово. Хорошо подышал.
Sleep sounds|Звуки для сна
Turn off after|Выключить через
1 hour|1 час
1½ hours|1,5 часа
Keeps playing with the screen off, then fades out gently.|Играет с выключенным экраном, затем плавно затихает.
Bedside clock|Часы у кровати
Close the bedside clock|Закрыть часы у кровати
Stop sound|Остановить звук
I’m up|Я встал
In bed since|В кровати с
The screen gets brighter in the last 15 minutes before your alarm.|За 15 минут до будильника экран становится ярче.
What helps|Что помогает
Get up at the same time every day, weekends too, even after a bad night. It’s the strongest signal to your body clock.|Вставай в одно и то же время каждый день, и в выходные тоже, даже после плохой ночи. Это самый сильный сигнал для внутренних часов.
Only go to bed when you feel sleepy. If you’re still awake after about 20 minutes, get up and do something calm until you are.|Ложись, только когда хочется спать. Если через 20 минут не уснул, встань и займись чем-то спокойным, пока не захочется спать.
An hour before lights out: dim lights, no work, phone away from the bed.|За час до отбоя: приглушённый свет, никакой работы, телефон подальше от кровати.
If sleep has been hard for a few months or is affecting your days, talk to a GP. Therapy for insomnia (CBT-I) works well, and the NHS offers a free online course called Sleepio in many areas.|Если со сном тяжело уже несколько месяцев или это мешает днём, обратись к GP. Терапия бессонницы (КПТ-И) хорошо работает, и NHS во многих районах бесплатно предлагает онлайн-курс Sleepio.
Anything on your mind for tomorrow?|Что-то на завтра крутится в голове?
One per line. They go on tomorrow’s list, so you can stop holding them in your head.|По одному в строке. Они попадут в список на завтра, и можно перестать держать их в голове.
Writing tomorrow’s to-do list at bedtime helped people fall asleep faster in a sleep-lab study.|В исследовании сомнологов список дел на завтра перед сном помогал засыпать быстрее.
Tomorrow’s list|Список на завтра
Add to tomorrow|Добавить на завтра
Back to bed|Обратно в кровать
Awake for|Не сплю уже
It’s OK.|Это нормально.
Everyone has nights like this, and one bad night won’t hurt you. Try not to check the time.|У всех бывают такие ночи, и одна плохая ночь тебе не навредит. Постарайся не смотреть на время.
Still awake after about 20 minutes?|Не спишь уже минут 20?
Get up and sit somewhere else in dim light. Do something calm: read, gentle stretching, quiet music.|Встань и посиди в другом месте при тусклом свете. Займись чем-то спокойным: чтение, лёгкая растяжка, тихая музыка.
Go back to bed when you feel sleepy|Возвращайся в кровать, когда захочется спать
, not before. Your bed stays a place for sleeping, not lying awake.|, не раньше. Кровать — место для сна, а не для лежания без сна.
Keep tomorrow’s alarm.|Не меняй завтрашний будильник.
Getting up at your usual time, even after a bad night, helps you sleep better the next night.|Подъём в обычное время даже после плохой ночи помогает лучше спать следующей ночью.
Get up at the same time each day, even after a bad night|Вставай в одно время каждый день, даже после плохой ночи
Past lights out. Phone down, sleep well.|Время отбоя прошло. Телефон в сторону, спокойной ночи.
Tap Stop to turn it off.|Нажми «Стоп», чтобы выключить.
Fades out after|Затихнет через
Step 1 of 3|Шаг 1 из 3
Step 2 of 3|Шаг 2 из 3
Step 3 of 3|Шаг 3 из 3
Your week|Твоя неделя
What do you want to do?|Что хочешь сделать?
Same as the week before|Как неделей раньше
Use the arrows|Используй стрелки
Tesco Clubcard|Tesco Clubcard
English|English
Spotify|Spotify
min|мин
=focus|фокус
=habits|привычки
=sets|подходов
=spent|потрачено
=tasks|задачи
=this week|на этой неделе
=time|время
=workouts|тренировки
=and|и
=to|до
=ok|нормально
Back to Life|Назад в «Жизнь»
Done this set|Подход выполнен
Undo this set|Отменить подход
Days of this week|Дни этой недели
A new personal best|Новый личный рекорд
Pick a date|Выбери дату
of 100. Ready when you are. Tick anything off to give it energy.|из 100. Готов, когда ты готов. Отметь что-нибудь, чтобы дать ему энергию.
e.g. Lecture at 9|напр. Лекция в 9
e.g. Spotify|напр. Spotify
e.g. Statistics exam|напр. Экзамен по статистике
e.g. Summer trip|напр. Поездка летом
e.g. Tesco|напр. Tesco
e.g. meal deal|напр. обед
e.g. student loan|напр. студенческий кредит
e.g. £4.50 lunch|напр. £4.50 обед
e.g. Push day|напр. День жима
e.g. the big pack, or brand|напр. большая упаковка или марка
e.g. 3500|напр. 3500
e.g. email tutor about the essay|напр. написать тьютору про эссе
Add milk, eggs…|Добавь молоко, яйца…
Add to the list… e.g. milk, 2 bread, eggs|Добавь в список… напр. молоко, 2 хлеба, яйца
milk, 2 bread, eggs|молоко, 2 хлеба, яйца
Log spending… e.g. £4.50 meal deal, or +£20 from mum|Запиши трату… напр. £4.50 обед или +£20 от мамы
Add a task… e.g. gym mon 18:00 1h every week|Добавь задачу… напр. зал пн 18:00 1ч каждую неделю
Calendar file (.ics)|Файл календаря (.ics)
Google Calendar then reminds you on your phone, even when Dingus is closed.|Тогда Google Календарь напомнит на телефоне, даже когда Dingus закрыт.
A deadline counts down on Today, separate from the day you plan to do it.|Срок отсчитывается на «Сегодня» отдельно от дня, на который ты запланировал задачу.
When you pay by card, Dingus asks “Log £4.50 at Tesco?”, and one tap adds it. Nothing is added until you tap.|Когда ты платишь картой, Dingus спрашивает: «Записать £4.50 в Tesco?», и одно нажатие добавляет трату. Без нажатия ничего не записывается.
Android asks you to switch Dingus on under “Notification access”. It only reads notifications from banking and wallet apps.|Android попросит включить Dingus в разделе «Доступ к уведомлениям». Он читает уведомления только банковских приложений и кошельков.
On your laptop, open|На ноутбуке открой
and sign in.|и войди.
On the left, point at your calendar, tap the|Слева наведи на свой календарь, нажми
three dots|три точки
, then|, затем
Scroll down to|Пролистай до раздела
and copy|и скопируй
(it ends in .ics).|(заканчивается на .ics).
Paste it below. Keep it private: anyone with the link can see your calendar.|Вставь её ниже. Никому не показывай: по ссылке виден весь календарь.
Your Reading timetable is in your uni|Твоё расписание Reading есть в университетском
. Open|. Открой
on your laptop and sign in with your uni account.|на ноутбуке и войди через университетский аккаунт.
Tap the|Нажми
cog|шестерёнку
(Settings), then|(Settings), затем
, choose|, выбери
Under|В разделе
Copy the|Скопируй ссылку
link and paste it below. If publishing is turned off for students, ask the IT Service Desk, or export the timetable from the Uni of Reading app.|и вставь её ниже. Если студентам публикация недоступна, обратись в IT Service Desk или экспортируй расписание из приложения Uni of Reading.
· one tap logs it for today|· одно нажатие — и записано на сегодня
· picked from what you typed|· выбрано по тому, что ты написал
Week|Неделя
5 more minutes|Ещё 5 минут
Alarm deleted|Будильник удалён
=In 10 min|Через 10 мин
=In 1 hour|Через час
Press Back again to close Dingus|Нажми «Назад» ещё раз, чтобы закрыть Dingus
Break over.|Перерыв окончен.
Calendar removed|Календарь удалён
Card deleted|Карта удалена
Card saved|Карта сохранена
Check the times|Проверь время
Choose a sound in the Dingus app on your phone|Выбери звук в приложении Dingus на телефоне
=Copied|Скопировано
Couldn’t copy|Не получилось скопировать
Countdown deleted|Отсчёт удалён
Countdown saved|Отсчёт сохранён
Day planned · +10 energy|День спланирован · +10 энергии
=Deleted|Удалено
Done for the day · +10 energy. Sleep well.|День закрыт · +10 энергии. Спокойной ночи.
Four places at most. Take one off first.|Не больше четырёх. Сначала убери один.
Give it a name|Дай название
Give the workout a name|Дай тренировке название
Goal deleted|Цель удалена
Goal saved|Цель сохранена
Habit deleted|Привычка удалена
Home layout reset|Главная снова как по умолчанию
=Importing…|Импорт…
Keep at least two places|Оставь хотя бы два
List copied. Paste it into a message.|Список скопирован. Вставь его в сообщение.
=Marked done|Отмечено
Night deleted|Ночь удалена
=Night saved|Ночь сохранена
Notifications weren’t allowed|Уведомления не разрешены
One moment, then try again.|Секунду, потом попробуй снова.
Paste the full link, starting with https:// or webcal://|Вставь полную ссылку, начиная с https:// или webcal://
Pick a date after today for the next payment|Выбери дату после сегодняшней для следующей выплаты
=Pick a time|Выбери время
Pick a time to get up|Выбери время подъёма
Rest over. Next set!|Отдых окончен. Следующий подход!
Routine deleted|Распорядок удалён
Routine saved|Распорядок сохранён
=Saved|Сохранено
Select all and copy|Выдели всё и скопируй
=Stopped|Остановлено
Test alarm in 8 seconds. Lock your phone to see it properly.|Тестовый будильник через 8 секунд. Заблокируй телефон, чтобы увидеть всё как есть.
Type a target, like 500|Введи цель, например 500
=Type an amount|Введи сумму
Type an amount, like 4.50|Введи сумму, например 4.50
Type the name and the card number|Введи название и номер карты
Type the price, like 11.99|Введи цену, например 11.99
Type the weight first|Сначала введи вес
Type what you paid, like 23.40|Введи, сколько заплатил, например 23.40
Type your balance, like 1234.56|Введи баланс, например 1234.56
Up to 6. Turn one off first.|Не больше 6. Сначала выключи одну.
Usual shop cleared|Обычные покупки очищены
Weekly review done · +50 energy|Обзор недели готов · +50 энергии
Workout deleted|Тренировка удалена
Workout discarded|Тренировка отменена
Your browser can’t play this|Браузер не может это воспроизвести
Type how many seconds first|Сначала введи секунды
Type how many reps first|Сначала введи повторы
Pick the day the trial ends|Выбери день окончания пробного периода
Pick the next payment date (today or later)|Выбери дату следующего платежа (сегодня или позже)
Added. Downloading it now…|Добавлено. Загружаю…
Added. It downloads next time you open the Dingus app on your phone.|Добавлено. Загрузится, когда ты в следующий раз откроешь Dingus на телефоне.
Nothing written|Ничего не написано
Your storage is full. Delete some old tasks to add more.|Хранилище заполнено. Удали старые задачи, чтобы добавить новые.
Couldn't save that change. Check your connection and try again.|Не удалось сохранить изменение. Проверь интернет и попробуй снова.
A subscription payment was added to your spending.|Платёж по подписке добавлен в расходы.
Already on your list|Уже в списке
Everything from your usual shop is already on the list|Всё из обычных покупок уже в списке
That file isn't a Dingus backup.|Это не резервная копия Dingus.
=Add date|Добавить дату
=Show|Показать
Time to wind down|Пора готовиться ко сну
Time for bed. Tap to set your alarm and say good night.|Пора спать. Нажми, чтобы поставить будильник и пожелать спокойной ночи.
Last coffee or tea for today|Последний кофе или чай на сегодня
Not ticked yet today|Сегодня ещё не отмечено
Focus session running|Идёт сессия фокуса
=Break|Перерыв
=Break over|Перерыв окончен
Tap to start the next round|Нажми, чтобы начать следующий раунд
Flow mode: no timer, stop when you’re ready|Режим потока: без таймера, остановись, когда будешь готов
Tap to open Dingus|Нажми, чтобы открыть Dingus
Day complete|Всё сделано
=Waking up|Пробуждение
=Warming up|Разгон
=Morning peak|Утренний пик
=Steady|Ровно
=Afternoon dip|Дневной спад
=Picking up|Подъём
=Evening peak|Вечерний пик
=Evening|Вечер
=Melatonin window|Окно мелатонина
=Melatonin|Мелатонин
=Before your day|До начала дня
=Past lights out|Отбой уже прошёл
Sleep inertia: everyone is slower for about 90 minutes. Daylight, water and moving help.|Инерция сна: первые 90 минут все медленнее. Помогают дневной свет, вода и движение.
Energy is climbing. Good for planning the day and easy starts.|Энергия растёт. Хорошо, чтобы спланировать день и начать с простого.
Your sharpest hours. Do the hardest thing on your list now.|Самые ясные часы. Сделай сейчас самое трудное из списка.
Still good for focused work. A good time for lunch.|Всё ещё хорошо для сосредоточенной работы. Хорошее время для обеда.
A natural slump, not laziness. Keep it for easy tasks or a walk. If you nap, 20 minutes at most.|Естественный спад, а не лень. Оставь это время для лёгких дел или прогулки. Если спать днём, то не больше 20 минут.
Your second wind is on its way.|Скоро откроется второе дыхание.
A second high. Good for the gym, practice or seeing people.|Второй подъём. Хорошо для зала, практики или встреч с людьми.
Energy eases off. Lighter tasks, and getting ready for tomorrow.|Энергия спадает. Лёгкие дела и подготовка к завтрашнему дню.
The easiest time to fall asleep. Start winding down.|Сейчас уснуть легче всего. Начинай готовиться ко сну.
Your body is ready for sleep. Phone down, lights off.|Тело готово ко сну. Телефон в сторону, свет выключить.
Your energy today|Твоя энергия сегодня
=Details|Подробнее
=Peak|Пик
=Dip|Спад
Log a few nights to make this yours|Запиши несколько ночей, и прогноз станет твоим
No sleep debt this week|На этой неделе нет недосыпа
With 3 or more nights logged, sleep debt shapes the curve: less sleep means lower peaks and a deeper dip.|Когда записано 3 ночи или больше, недосып меняет кривую: меньше сна — ниже пики и глубже спад.
Your peaks are at full strength.|Пики в полную силу.
Your peaks are lower and the dip is deeper today. An earlier night or two pays it back.|Сегодня пики ниже, а спад глубже. Пара ранних ночей всё вернёт.
Why it looks like this: two things set your energy. Sleep pressure builds the longer you’re awake, and your body clock pushes back against it, strongest in the late morning and early evening. The dip is when the push briefly eases.|Почему так: энергию задают две вещи. Давление сна растёт, чем дольше ты не спишь, а биологические часы сопротивляются ему, сильнее всего поздним утром и ранним вечером. Спад — это когда их сопротивление ненадолго ослабевает.
Change sleep times|Изменить время сна
Your sharpest hours. A good slot for|Самые ясные часы. Хорошее время для:
Your sharpest hours. Save them for your hardest task.|Самые ясные часы. Оставь их для самого трудного дела.
Day arc and energy|Дуга дня и энергия
Remind me|Напоминать
Add a time|Добавить время
On your phone|На телефоне
Reminder time|Время напоминания
Remove reminder|Убрать напоминание
Rename habits, choose how often, set reminders, or delete them. A habit “3 times a week” counts as done for the week once it’s ticked 3 times.|Переименовывай привычки, выбирай частоту, ставь напоминания или удаляй их. Привычка «3 раза в неделю» считается выполненной за неделю, когда отмечена 3 раза.
Sounds when you tick things off|Звуки, когда отмечаешь дела
A small sound for ticks, holding a habit and finishing your day. Quiet when your phone is on silent or vibrate.|Короткий звук, когда отмечаешь дело, удерживаешь привычку и закрываешь день. Молчит, когда телефон в беззвучном режиме или на вибрации.
=Sounds|Звуки
=Morning|Утро
=Afternoon|День
=Any time|В любое время
=Free|Свободно
Nothing without a time|Ничего без времени
Show as a list|Показать списком
Show as a timeline|Показать шкалой времени
Timeline (or pinch out)|Шкала времени (или разведи пальцы)
List (or pinch in)|Список (или сведи пальцы)
More colours|Больше цветов
Pick any colour|Выбрать любой цвет
=Any colour|Любой цвет
=tasks today|задач на сегодня
Nothing planned. Tap + to add a task.|Ничего не запланировано. Нажми +, чтобы добавить задачу.
After a couple of weeks, patterns between your tasks, habits, focus, gym, sleep and spending show up here.|Через пару недель здесь появятся закономерности между задачами, привычками, фокусом, залом, сном и тратами.
Nothing spent yet this month.|В этом месяце трат пока нет.
Tell Dingus how much is in your account and when money next comes in (like your next student loan payment). It takes off your subscriptions and works out how much you can spend each day until then.|Укажи, сколько у тебя на счёте и когда придут следующие деньги (например, стипендия). Dingus вычтет подписки и посчитает, сколько можно тратить в день до этого.
Nothing logged yet. Type something like|Пока ничего не записано. Напиши, например,
in the box at the bottom, or tap Log spending.|в поле внизу или нажми «Записать трату».
=£4.50 meal deal|£4.50 обед
Tick a set when you finish it. Dingus fills in last time’s weights, starts a rest timer (3 minutes for big lifts, 60–90 seconds for small ones) and tells you when you beat your best.|Отмечай подход, когда закончишь. Dingus подставит веса с прошлого раза, запустит таймер отдыха (3 минуты для базовых упражнений, 60–90 секунд для небольших) и скажет, когда ты побьёшь рекорд.
Ready when you are. Tick anything off to give it energy.|Готов, когда ты готов. Отметь что-нибудь, чтобы дать ему энергию.
=Full of energy. Anything else today is a bonus.|Полон энергии. Всё остальное сегодня — бонус.
=Getting stronger.|Набирается сил.
=Warming up.|Разогревается.
=Left to do|Осталось сделать
=All wrapped up|Всё закончено
Nothing left over from today.|С сегодняшнего дня ничего не осталось.
Fades out gently at the end. Leave Dingus open and turn your screen off.|В конце мягко затихает. Оставь Dingus открытым и выключи экран.
=Emoji|Эмодзи
Type or paste any emoji|Введи или вставь любой эмодзи
=Any emoji|Любой эмодзи
Your sleep range|Твой диапазон сна
Your focus range|Твой диапазон фокуса
Your training range|Твой диапазон тренировок
2 to 4 workouts a week: the NHS suggests strength work at least twice a week, and most people recover well from up to 4.|2–4 тренировки в неделю: NHS советует силовые хотя бы дважды в неделю, а до 4 большинство людей хорошо восстанавливается.
Hours asleep over the last 14 nights, with your range shaded|Часы сна за последние 14 ночей, диапазон закрашен
Minutes of focus over the last 14 days, with your range shaded|Минуты фокуса за последние 14 дней, диапазон закрашен
Workouts a week over the last 8 weeks, with 2 to 4 shaded|Тренировки в неделю за последние 8 недель, от 2 до 4 закрашено
Your phone is blocking reminders|Телефон блокирует напоминания
Your phone could make reminders late|Из-за телефона напоминания могут опаздывать
Without this, reminders never show|Без этого напоминания не появляются
Without this, reminders never show, and alarms ring with nothing on screen to stop them|Без этого напоминания не появляются, а будильник звонит без кнопки на экране
Switch on “Task reminders”|Включи «Напоминания о задачах»
They’re switched off for Dingus in your phone’s settings|Они выключены для Dingus в настройках телефона
So they come at the exact minute, not late|Чтобы приходили минута в минуту, а не с опозданием
=Fix it|Исправить
=Not now|Не сейчас
=Leave them|Не трогать
=Review them|Посмотреть
Did you finish this yesterday?|Вчера удалось закончить?
Did you finish these yesterday?|Вчера удалось всё закончить?
=Finished it|Готово
=Move to today|На сегодня
=Drop it|Убрать
=Save as task|Сохранить как задачу
=Make it a habit|Сделать привычкой
Press Add, then tick it off on Home.|Нажми «Добавить», а потом отмечай на Главной.
=Every day|Каждый день
Habits to sort out|Привычки, которые стоит разобрать
Switch off any you want to keep exactly as they are. Dingus saves a full copy first, and you can undo it.|Выключи те, которые менять не надо. Сначала Dingus сохранит полную копию, и всё можно отменить.
=Later|Позже
Reminders for things with a time|Напоминания о делах со временем
Reminder for things with no time|Напоминание о делах без времени
Tasks with a date but no time remind you then. Deadlines remind you the day before too.|В это время приходят напоминания о задачах с датой, но без времени. О сроках — ещё и накануне.
Reminder check|Проверка напоминаний
Notifications allowed|Уведомления разрешены
Task reminders switched on|Напоминания о задачах включены
Exact times allowed|Точное время разрешено
Runs in the background|Работает в фоне
Send a test reminder|Отправить пробное напоминание
It comes in about 10 seconds. Lock your phone to see it properly.|Придёт примерно через 10 секунд. Заблокируй телефон, чтобы увидеть его как обычно.
If nothing came, check that Do Not Disturb is off and the volume is up.|Если ничего не пришло, проверь, что режим «Не беспокоить» выключен, а звук включён.
Test reminder on its way. Lock your phone to see it.|Пробное напоминание скоро придёт. Заблокируй телефон, чтобы его увидеть.
Edit event|Изменить событие
Type a name for the event|Введи название события
New event|Новое событие
=Event|Событие
=Task|Задача
=All day|Весь день
=On chosen days|По выбранным дням
=Weekdays|Будни
=Weekends|Выходные
=Ring anyway|Всё равно напомнить
=Due today|Срок сегодня
=Due tomorrow|Срок завтра
=For today|На сегодня
=This evening|Сегодня вечером
Pick at least one day|Выбери хотя бы один день
Left as they are|Оставлено как есть
=Put back|Вернуть
=Weekly copy|Копия за неделю
=Before a change|Перед изменением
Save a copy now|Сохранить копию сейчас
Copy saved on this device|Копия сохранена на этом устройстве
Couldn’t save a copy just now|Сейчас не удалось сохранить копию
Couldn’t save a copy first, so nothing was changed|Не удалось сначала сохранить копию, поэтому ничего не изменено
That copy couldn’t be opened|Эту копию не удалось открыть
Collecting everything…|Собираю всё…
=Importing…|Импорт…
Couldn’t read everything just now. Check your connection and try again.|Не удалось всё прочитать. Проверь интернет и попробуй ещё раз.
You’re offline, so this is the copy on this device|Нет интернета, поэтому это копия с этого устройства
=focus|фокус
=sleep|сон
=money|деньги
=gym|зал
=shopping|покупки
=food|еда
=phone time|время в телефоне
=reviews and countdowns|обзоры и обратные отсчёты
=Spend|Трата
=Shop|Купить
An event starts and ends by itself. There’s nothing to tick, and it’s never overdue.|Событие начинается и заканчивается само. Отмечать ничего не нужно, и просроченным оно не бывает.
Tap a detail to change it, or press Add.|Нажми на деталь, чтобы изменить её, или на «Добавить».
Calendar file (.ics)|Файл календаря (.ics)
Export saves everything (tasks, habits, focus, sleep, money, gym, food, shopping, settings) as one file. Anyone with the file can read it, so keep it somewhere private.|Экспорт сохраняет всё (задачи, привычки, фокус, сон, деньги, зал, еду, покупки, настройки) в один файл. Прочитать его сможет любой, у кого он есть, поэтому храни его в надёжном месте.
For a reminder when Dingus is closed, use the Dingus app on your phone, or open a task with a time and tap Add to Google Calendar.|Чтобы напоминания приходили, когда Dingus закрыт, пользуйся приложением на телефоне или открой задачу со временем и нажми «В Google Календарь».
A task gets ticked off. If you miss it, Dingus asks about it the next morning.|Задачу отмечаешь, когда сделаешь. Если не успеешь, Dingus спросит о ней утром.
Import backup|Вернуть из копии
Everything in the backup is put back. Tasks and habits in both places are replaced by the backup copy. Anything you added since stays, and nothing is deleted.|Всё из копии вернётся на место. Задачи и привычки, которые есть и тут и там, станут такими, как в копии. Всё, что ты добавил позже, останется, и ничего не удалится.
How it stops|Как выключить
How alarms stop|Как выключать будильники
For every alarm, unless you pick another way inside one.|Для всех будильников, если внутри конкретного не выбран другой способ.
The challenge|Какое задание
Tap Stop once.|Один раз нажми «Стоп».
Hold the button for a second and a half. Hard to do half asleep by accident.|Удерживай кнопку полторы секунды. Спросонья случайно не выключишь.
Slide the button across the screen.|Проведи кнопку через весь экран.
Solve 3 sums. Your brain has to wake up to do them.|Реши 3 примера. Для этого мозгу придётся проснуться.
Type a short sentence exactly.|Набери короткую фразу без ошибок.
Remember which squares light up, then tap them. 2 rounds.|Запомни, какие квадраты загорелись, и нажми на них. 2 раунда.
Shake your phone 30 times.|Потряси телефон 30 раз.
Only this alarm.|Только этот будильник.
Pick another for this alarm only.|Для этого будильника можно выбрать другой способ.
=Get it|Скачать
Monday to Friday|С понедельника по пятницу
Different at weekends|По выходным иначе
For alarms on Saturday and Sunday|Для будильников в субботу и воскресенье
Saturday and Sunday|Суббота и воскресенье
Alarms set separately|Настроены отдельно
=Use my usual|Как обычно
Skip the next one|Пропустить следующий
Turn off and delete captured payments|Выключить и удалить оплаты
Turned off, and the payments it had caught are deleted|Выключено, пойманные оплаты удалены
=Today only|Только сегодня
=Tomorrow only|Только завтра
English|English`;
const RUX = new Map(), RUXE = new Set();
for (const line of RUTXT.split('\n')) { const i = line.indexOf('|'); if (i < 1) continue; let en = line.slice(0, i), ru = line.slice(i + 1); if (en[0] === '=') { en = en.slice(1); RUXE.add(en); } RUX.set(en, ru); }
// Whole-text patterns for things with numbers, dates and names in them
const RUP = [
  [/^Up to four places in the order you tap them, two either side of the \+: (.+)\. Tap a place to take it off or put it back\. On your phone, tap the lion picture at the top to go Home\.$/, (m, a) => 'До четырёх разделов в том порядке, в каком ты их нажимаешь, по два с каждой стороны от +: ' + a.split(', ').map(ruT).join(', ') + '. Нажми на раздел, чтобы убрать или вернуть его. На телефоне Главную открывает лев вверху.'],
  [/^(Weekly copy|Before a change) · (.+)$/, (m, a, b) => ruT(a) + ' · ' + b],
  [/^Found (.+) and (.+?)(?:, saved on (.+))?\.$/, (m, a, b, c) => 'Внутри: ' + a + ' и ' + b + (c ? ', сохранено ' + c : '') + '.'],
  [/^(.+) only, then it carries on as normal$/, 'Только $1, дальше как обычно'],
  [/^Look up barcode (\d+)$/, 'Найти штрихкод $1'],
  [/^Habit added: (.+) · ((?:Mon|Tue|Wed|Thu|Fri|Sat|Sun|Weekdays|Weekends).*)$/, (m, a, b) => 'Привычка добавлена: ' + a + ' · ' + ruT(b).toLowerCase()],
  [/^(\d+) ml$/, '$1 мл'],
  [/^Add to (.+)$/, (m, a) => 'Добавить: ' + ruT(a)],
  [/^Melatonin window (\d\d:\d\d)–(\d\d:\d\d)$/, 'Окно мелатонина $1–$2'],
  [/^Your body is making melatonin fastest now, so this is the easiest hour to fall asleep\. Lights low, screens away, and be in bed by (\d\d:\d\d)\.$/, 'Сейчас мелатонин вырабатывается быстрее всего, поэтому уснуть легче всего. Приглуши свет, убери экраны и ложись до $1.'],
  [/^Stroke (.+) or give them a tap to pet them\.$/, 'Погладь $1: проведи по нему пальцем или просто нажми.'],
  [/^(\d+) of the last 7 weeks inside$/, '$1 из последних 7 недель — в диапазоне'], [/^(\d+) of (.+) inside$/, '$1 из $2 — в диапазоне'],
  [/^The band is (.+) to (.+): around your (.+) goal\. Staying inside it most nights matters more than any single night\.$/, 'Диапазон — от $1 до $2, вокруг твоей цели $3. Быть в нём большинство ночей важнее любой отдельной ночи.'],
  [/^The band is (.+) to (.+) a day, around your (.+) goal\. Rest days below it are fine; a lot of days far above it can mean burning out\.$/, 'Диапазон — от $1 до $2 в день, вокруг твоей цели $3. Дни отдыха ниже него — нормально; много дней сильно выше может означать выгорание.'],
  [/^Colour (#[0-9a-f]{6})$/, 'Цвет: $1'],
  [/^Alarm (\d\d:\d\d) off$/, 'Будильник $1 выключен'],
  [/^(?:(.+) moved into your den\. |Focus done\. )Time for a (long )?(\d+)-minute break\.$/, (m, a, l, n) => (a ? a + ' теперь в твоём логове. ' : 'Фокус окончен. ') + 'Время ' + (l ? 'длинного ' : '') + 'перерыва на ' + n + ' мин.'], [/^Back to it at (\d\d:\d\d)$/, 'Снова за дело в $1'], [/^Break at (\d\d:\d\d)$/, 'Перерыв в $1'],
  [/^Alarm set for (\d\d:\d\d), in (?:(\d+)h(?: (\d+)m)?|(\d+) min)$/, (m, t, h, mm, mi) => 'Будильник на ' + t + ', через ' + (mi ? mi + ' мин' : h + ' ч' + (mm ? ' ' + mm + ' мин' : ''))],
  [/^Bedtime logged at (\d\d:\d\d)$/, 'Отход ко сну записан: $1'], [/^Couldn’t start a test: (.+)$/, 'Не удалось запустить тест: $1'],
  [/^Daily focus goal reached: (.+) today\.$/, 'Дневная цель фокуса выполнена: $1 сегодня.'], [/^Good night · (.+) added for tomorrow$/, 'Спокойной ночи · на завтра: $1'],
  [/^Habit added: (.+) · (once a week|(\d) times a week|every day)$/, (m, a, b, c) => 'Привычка добавлена: ' + a + ' · ' + (b === 'every day' ? 'каждый день' : b === 'once a week' ? 'раз в неделю' : c + ' ' + ruN(+c, 'раз', 'раза', 'раз') + ' в неделю')],
  [/^Imported (.+) and (.+)\.$/, 'Импортировано: $1 и $2.'], [/^Importing… (\d+) of (\d+)$/, 'Импорт… $1 из $2'],
  [/^Logged (£[\d,.]+) as groceries$/, 'Записано $1 на продукты'], [/^Logged (£[\d,.]+) · (.+)$/, (m, a, b) => 'Записано ' + a + ' · ' + ruT(b)],
  [/^Added (£[\d,.]+) · (£[\d,.]+) saved$/, 'Добавлено $1 · накоплено $2'], [/^Added (£[\d,.]+) · (.+)$/, (m, a, b) => 'Добавлено ' + a + ' · ' + ruT(b)],
  [/^Moved (\d.*)$/, 'Перенесено: $1'], [/^New best on (.+): (.+)$/, (m, a, b) => 'Новый рекорд: ' + ruT(a) + ', ' + b],
  [/^Night saved · about (.+) asleep · \+10 energy$/, 'Ночь сохранена · около $1 сна · +10 энергии'], [/^Night saved · \+10 energy$/, 'Ночь сохранена · +10 энергии'],
  [/^Saved as your usual shop: (.+)$/, 'Сохранено как обычные покупки: $1'],
  [/^Saved(?:: (.+?)| your workout \((.+?)\))(?:, (\d+) new bests?)?(?:\. Ticked off “(.+)”\.|\.)?$/, (m, a, b, pr, t) => 'Сохранено' + (a ? ': ' + a : ' (' + b + ')') + (pr ? ', ' + pr + ' ' + ruN(+pr, 'новый рекорд', 'новых рекорда', 'новых рекордов') : '') + (t ? '. Отмечено «' + t + '».' : '.')],
  [/^Saved (\S+\.json)$/, 'Сохранено: $1'],
  [/^Now (every day|once a week|\d+ times a week|.*[а-яё].*)$/, (m, a) => 'Теперь ' + ({ 'every day': 'каждый день', 'once a week': 'раз в неделю' }[a] || (/^(\d+) times a week$/.test(a) ? a.replace(/^(\d+) times a week$/, (x, n) => n + ' ' + ruN(+n, 'раз', 'раза', 'раз') + ' в неделю') : a))],
  [/^Took out (£[\d,.]+)$/, 'Снято $1'], [/^Goal reached! (£[\d,.]+) saved$/, 'Цель достигнута! Накоплено $1'],
  [/^(.+), raised (.+) in (.+) of focus$/, '$1: вырос $2 за $3 фокуса'],
  [/^(?:(.+) moved into your den\. )?You focused (.+)\. Take (\d+) minutes\.$/, (m, a, b, c) => (a ? a + ' теперь в твоём логове. ' : '') + 'Ты был в фокусе ' + b + '. Отдохни ' + c + ' ' + ruN(+c, 'минуту', 'минуты', 'минут') + '.'],
  [/^Routine updated: (.+)$/, 'Распорядок обновлён: $1'], [/^Saved as a routine: (.+)$/, 'Сохранено как распорядок: $1'],
  [/^(.+) added for tomorrow\. Done for tonight\.$/, 'На завтра: $1. На сегодня всё.'],
  [/^(£[\d,.]+) arrived\. When does the next payment come in\?$/, 'Пришло $1. Когда следующая выплата?'],
  [/^(\d+) subscription payments were added to your spending\.$/, (m, a) => a + ' ' + ruN(+a, 'платёж', 'платежа', 'платежей') + ' по подпискам добавлено в расходы.'],
  [/^In (\d+) min · (\d\d:\d\d)$/, 'Через $1 мин · $2'], [/^Starting now · (\d\d:\d\d)$/, 'Начинается сейчас · $1'],
  [/^Lights out at (\d\d:\d\d)\. Dim the lights and put work away\.$/, 'Отбой в $1. Приглуши свет и отложи дела.'],
  [/^After (\d\d:\d\d), caffeine is still in you at lights out \((\d\d:\d\d)\)\.$/, 'Кофеин, выпитый после $1, ещё будет в тебе к отбою ($2).'],
  [/^Good morning · (.+)$/, 'Доброе утро · $1'],
  [/^(.+) free trial ends in 3 days$/, 'Пробный период $1 закончится через 3 дня'], [/^(.+) renews tomorrow$/, '$1: продление завтра'],
  [/^Then (£[\d,.]+) (.+)\. Cancel before (.+) if you don’t want it\.$/, (m, a, b, c) => 'Потом ' + a + ' ' + ({ 'a week': 'в неделю', 'a month': 'в месяц', 'every 3 months': 'каждые 3 месяца', 'a year': 'в год' }[b] || ruT(b)) + '. Отмени до ' + c + ', если не нужно.'],
  [/^(£[\d,.]+) will go out on (.+)\.$/, '$1 спишется $2.'], [/^The payment goes out on (.+)\.$/, 'Платёж спишется $1.'], [/^Cancel before (.+) if you don’t want it\.$/, 'Отмени до $1, если не нужно.'],
  [/^(.+) done\. Enjoy the rest of your day\.$/, '$1 — готово. Отдыхай!'],
  [/^until (\d\d:\d\d)$/, 'до $1'], [/^Your day starts at (\d\d:\d\d)\. Sleep is the best thing you can do now\.$/, 'Твой день начинается в $1. Сейчас лучше всего спать.'],
  [/^Your energy today: (.+)$/, (m, a) => 'Твоя энергия сегодня: ' + ruT(a)],
  [/^A forecast from when you (usually get up|got up today) \((\d\d:\d\d)\) and your lights-out time \((\d\d:\d\d)\)\. Most people share this pattern; yours moves with your sleep\.$/, (m, a, b, c) => 'Прогноз от времени, когда ты ' + (a === 'got up today' ? 'встал сегодня' : 'обычно встаёшь') + ' (' + b + '), и времени отбоя (' + c + '). У большинства людей похожий ритм; твой сдвигается вместе со сном.'],
  [/^Sleep debt: (.+) this week$/, 'Недосып за неделю: $1'], [/^Morning peak (\d\d:\d\d)–(\d\d:\d\d)$/, 'Утренний пик $1–$2'],
  [/^(.+): nothing$/, '$1: ничего'], [/^(.+): no tasks$/, '$1: нет задач'], [/^(.+): (\d+) energy$/, '$1: $2 энергии'], [/^(.+): (\d+) ticked$/, '$1: отмечено $2'],
  [/^Open (.+)$/, (m, a) => 'Открыть ' + a], [/^Move (.+) (up|down)$/, (m, a, b) => 'Переместить «' + ruT(a) + '» ' + (b === 'up' ? 'выше' : 'ниже')],
  [/^Options for (.+)$/, (m, a) => 'Настройки: ' + ruT(a)], [/^Tick (.+)$/, 'Отметить $1'], [/^Untick (.+)$/, 'Снять отметку: $1'],
  [/^(Reps|Weight|Secs), set (\d+)$/, (m, a, b) => ({ Reps: 'Повторы', Weight: 'Вес', Secs: 'Секунды' })[a] + ', подход ' + b], [/^Rest (\d\d:\d\d)$/, 'Отдых $1'],
  [/^Rings (today|tomorrow|.+?), in (.+)$/, (m, a, b) => 'Зазвонит ' + (a === 'today' ? 'сегодня' : a === 'tomorrow' ? 'завтра' : a) + ', через ' + ruDu(b)],
  [/^(\d+) min$/, '$1 мин'], [/^(\d+) min before$/, 'за $1 мин'], [/^After (\d+) min$/, 'Через $1 мин'], [/^±(\d+) min$/, '±$1 мин'],
  [/^\(up to (\d+) minutes a day\)$/, '(до $1 минут в день)'], [/^\(up to (\d+) a day\)$/, '(до $1 в день)'],
  [/^(.+), (\d+) tasks$/, (m, a, b) => a + ', задач: ' + b], [/^(.+): (\d+) to do, (\d+) done(, a deadline)?$/, (m, a, b, c, d) => a + ': ' + b + ' сделать, ' + c + ' сделано' + (d ? ', срок' : '')],
  [/^(.+) · Week (\d+)$/, '$1 · Неделя $2'], [/^Week (\d+): (.+) to (.+), so far\.$/, 'Неделя $1: $2–$3, пока.'], [/^(\d+)\/(\d+) done$/, '$1/$2 сделано'],
  [/^(\d+)% of your (.+) goal · (.+) this week$/, '$1% от цели $2 · $3 за неделю'], [/^(\d+) (fewer|more) than the week before$/, (m, a, b) => a + (b === 'more' ? ' больше' : ' меньше') + ', чем неделей раньше'],
  [/^(.+) (less|more) than the week before$/, (m, a, b) => a + (b === 'more' ? ' больше' : ' меньше') + ', чем неделей раньше'], [/^(\d+) more$/, 'ещё $1'], [/^(.+) by now$/, '$1 к этому дню'],
  [/^No alarms yet\. Set one for your get-up time, (\d\d:\d\d)\.$/, 'Будильников пока нет. Поставь на время подъёма, $1.'],
  [/^(.*?) ?Awake (.+) so far\.$/, (m, a, b) => (a ? ruT(a) + ' ' : '') + 'Уже не спал ' + b + '.'], [/^Colour (\w+)$/, (m, a) => 'Цвет: ' + ({ peri: 'сиреневый', sky: 'голубой', mint: 'мятный', sage: 'оливковый', butter: 'жёлтый', peach: 'персиковый', rose: 'розовый', lav: 'лавандовый' }[a] || a)], [/^Icon (\w+)$/, (m, a) => 'Значок: ' + ({ gym: 'зал', move: 'движение', food: 'еда', shop: 'покупки', study: 'учёба', work: 'работа', social: 'общение', home: 'дом', rest: 'отдых', health: 'здоровье', money: 'деньги', travel: 'поездки', music: 'музыка', spark: 'другое' }[a] || a)],
  [/^Rings in (.+)$/, (m, a) => 'Зазвонит через ' + ruDu(a)], [/^in (.+)$/, (m, a) => 'через ' + ruDu(a)], [/^, in (.+)\.$/, (m, a) => ', через ' + ruDu(a) + '.'], [/^Alarm (\d\d:\d\d)( · in (.+))?$/, (m, a, b, c) => 'Будильник ' + a + (c ? ' · через ' + ruDu(c) : '')],
  [/^alarm in (.+)$/, (m, a) => 'будильник через ' + ruDu(a)], [/^Lights out (\d\d:\d\d) · up (\d\d:\d\d)$/, 'Отбой $1 · подъём $2'], [/^Lights out (\d\d:\d\d) tonight$/, 'Отбой сегодня в $1'],
  [/^For (.+) of sleep before (\d\d:\d\d)\.?$/, 'Чтобы поспать $1 до $2'], [/^for (.+) of sleep\. (.*)$/, (m, a, b) => 'для ' + a + ' сна. ' + ruT(b)], [/^Wind down from (\d\d:\d\d), in (.+)$/, 'Подготовка ко сну с $1, через $2'],
  [/^Wind-down time: lights out in (.+)$/, 'Время готовиться ко сну: отбой через $1'], [/^No alarm set yet\. (.*)$/, (m, a) => 'Будильник ещё не установлен. ' + ruT(a)],
  [/^Last night (.+) asleep$/, 'Прошлой ночью $1 сна'], [/^(.+) a night$/, '$1 за ночь'], [/^Week of (.+)$/, 'Неделя с $1'], [/^Week (\d+)$/, 'Неделя $1'], [/^Wk (\d+)$/, 'Нед. $1'],
  [/^(\d+)% asleep in bed(.*)$/, (m, a, b) => a + '% сна в кровати' + b.split(' · ').map((y, i) => i ? ruT(cap(y.trim())).toLowerCase() : y).join(' · ')],
  [/^Usual times: (.+) to (.+)$/, 'Обычное время: $1–$2'], [/^A notification at (.+)$/, 'Уведомление в $1'], [/^Set (\d\d:\d\d)$/, 'Поставить на $1'],
  [/^No alarm for (tomorrow|this morning)$/, (m, a) => 'Нет будильника на ' + (a === 'tomorrow' ? 'завтра' : 'это утро')], [/^Play (.+)$/, (m, a) => 'Включить: ' + ruT(cap(a)).toLowerCase()],
  [/^Fades out in (.+)$/, 'Затихнет через $1'], [/^Sound fades out in (.+)$/, 'Звук затихнет через $1'], [/^Playing until you stop it$/, 'Играет, пока не остановишь'],
  [/^Caffeine after (\d\d:\d\d)$/, 'Кофеин после $1'], [/^caffeine after (\d\d:\d\d)$/, 'кофеин после $1'], [/^Caffeine after (\d\d:\d\d) and sleep$/, 'Кофеин после $1 и сон'],
  [/^(.+) and sleep$/, (m, a) => ruT(a) + ' и сон'], [/^Caffeine keeps working for hours, so stop by (\d\d:\d\d)\. Energy drinks and pre-workout count too\.$/, 'Кофеин действует часами, поэтому остановись до $1. Энергетики и предтреники тоже считаются.'],
  [/^Last coffee or tea by (\d\d:\d\d)\. .*$/, 'Последний кофе или чай до $1. По обзору 2023 года кофе перестаёт влиять на сон примерно через 9 часов, а предтреник — через 13 с лишним.'],
  [/^Last coffee or tea for today$/, 'Последний кофе или чай на сегодня'],
  [/^Up at$/, 'Подъём в'], [/^sleep debt over the last (.+)$/, (m, a) => 'недосып за последние ' + a], [/^your timing: bedtime ±(\d+) min$/, 'режим: отбой ±$1 мин'], [/^your timing$/, 'режим'],
  [/^About (.+) a night less than your (.+) goal\.$/, 'Примерно на $1 за ночь меньше твоей цели в $2.'], [/^About (.+) a night more than your goal\.$/, 'Примерно на $1 за ночь больше цели.'],
  [/^Last (\d+) (nights|ночей|ночи|ночь)$/, 'Последние $1 ночей'], [/^Last (\d+) (days|дней|дня|день)$/, 'Последние $1 дней'], [/^This week$/, 'Эта неделя'],
  [/^(\d+) tasks? to do today$|^(.+) to do today$/, (m, a, b) => (b || a) + ' на сегодня'], [/^(.+) left over from before$/, '$1 осталось с прошлых дней'], [/^(.+) not finished$/, '$1 не закончено'],
  [/^Tomorrow: nothing planned yet$/, 'Завтра: пока ничего не запланировано'], [/^Tomorrow: (.+)$/, 'Завтра: $1'], [/^First: (.+)$/, 'Первая: $1'], [/^Next: (.+?)( · finish around (.+))?$/, (m, a, b, c) => 'Дальше: ' + a + (c ? ' · закончишь около ' + c : '')],
  [/^finish ~(.+)$/, (m, a) => 'конец ~' + (a === 'after midnight' ? 'после полуночи' : a)], [/^(.+) left, finish around (.+)$/, 'Осталось $1, закончишь около $2'],
  [/^About (.+) planned, (.+) free$/, (m, a, b) => 'Запланировано около ' + a + ', свободно ' + (b === 'almost no time' ? 'почти нет времени' : b.replace(/^about /, 'около '))],
  [/^Before you wind down at (\d\d:\d\d)(, after your calendar)?\. .*$/, (m, a, b) => 'До подготовки ко сну в ' + a + (b ? ', с учётом календаря' : '') + '. Выбери, что можно перенести на другой день, чтобы сегодня было выполнимо.'],
  [/^(.+) calendar events? today$|^(.+) today$/, (m, a, b) => (a || b) + ' сегодня'], [/^Free · (.+)$/, 'Свободно · $1'], [/^(\d+) of (\d+) done$/, '$1 из $2 сделано'], [/^(\d+)\/(\d+) this week$/, '$1/$2 на этой неделе'],
  [/^(\d+)\/(\d+) this week · (\d+) weeks? in a row$/, (m, a, b, c) => a + '/' + b + ' на этой неделе · ' + c + ' ' + ruN(+c, 'неделя', 'недели', 'недель') + ' подряд'],
  [/^(.+) in a row · best (\d+)$/, '$1 подряд · рекорд $2'], [/^New habit$/, 'Новая привычка'],
  [/^Level (\d+) · (.+)$/, (m, a, b) => 'Уровень ' + a + ' · ' + ruT(b)], [/^Your companion · Level (\d+) · (.+)$/, (m, a, b) => 'Твой питомец · Уровень ' + a + ' · ' + ruT(b)],
  [/^Nothing yet in (\d{4})\. Every task, habit, focus session or workout lights up its day here\.$/, 'В $1 году пока пусто. Каждая задача, привычка, сеанс фокуса или тренировка зажжёт здесь свой день.'],
  [/^Energy today: (\d+) of (\d+)$/, 'Энергия сегодня: $1 из $2'], [/^(\d+) energy so far$/, '$1 энергии пока'], [/^(\d+) more energy until (.+)$/, (m, a, b) => 'Ещё ' + a + ' энергии до стадии «' + ruT(b.replace(/\.$/, '')) + '».'],
  [/^Last done (.+)$/, 'Последний раз $1'], [/^Not done yet$/, 'Ещё не делали'], [/^(.+) · (Sun|Mon|Tue|Wed|Thu|Fri|Sat|Пн|Вт|Ср|Чт|Пт|Сб|Вс)(.*)$/, (m, a, b, c) => ruT(a) + ' · ' + b + c],
  [/^Aim: (.+)$/, (m, a) => 'Цель: ' + a.replace('plates each side', 'блины с каждой стороны').replace(/ kg/g, ' кг')], [/^Warm up first: (.+)$/, 'Сначала разминка: $1'],
  [/^You hit (\d+) reps on every set last time, so add (.+) kg and start again at (\d+)\.?$/, 'В прошлый раз во всех подходах было $1 повторов: добавь $2 кг и начни снова с $3.'],
  [/^Same weight, aim for one more rep \((\d+) to (\d+) reps, then add weight\)\.?$/, 'Тот же вес, попробуй на один повтор больше (от $1 до $2 повторов, потом добавляй вес).'],
  [/^Try one more rep than last time\.?$/, 'Попробуй на один повтор больше, чем в прошлый раз.'], [/^Try 5 seconds more than last time\.?$/, 'Попробуй на 5 секунд дольше, чем в прошлый раз.'],
  [/^(.+) kg × (\d+)$/, '$1 кг × $2'], [/^(.+) · body weight$/, (m, a) => ruT(a) + ' · свой вес'], [/^Progress from (.+) to (.+)$/, 'Прогресс с $1 до $2'],
  [/^(.+) to go · (.+) a week to reach it by (.+)$/, 'Осталось $1 · $2 в неделю, чтобы успеть к $3'], [/^(.+) to go( · the date has passed)?$/, (m, a, b) => 'Осталось ' + a + (b ? ' · срок прошёл' : '')], [/^(.+) of (£.+)$/, '$1 из $2'],
  [/^(.+) saved of (.+)\.$/, 'Отложено $1 из $2.'], [/^About (£.+) for (.+?)( \((\d+) without a price\))?$/, (m, a, b, c, d) => 'Около ' + a + ' за ' + b + (d ? ' (' + d + ' без цены)' : '')],
  [/^Last time (£\S+) · (.+?) Use it$|^Last time (£\S+) · (.+)$/, (m, a, b, c, d) => 'В прошлый раз ' + (a || c) + ' · ' + ruT(b || d)],
  [/^(.+?) in the trolley\. .*$/, (m, a) => a + ' в тележке. Укажи, сколько заплатил, и это попадёт в «Деньги» как продукты, а товары — в «Купить снова».'],
  [/^Free trial ends (.+), then (.+)$/, 'Пробный период закончится $1, потом $2'], [/^Renews (.+)$/, 'Продление $1'], [/^Added automatically from your subscriptions\.?$/, 'Добавлено автоматически из подписок.'],
  [/^(£\S+) a day for (.+), until money comes in on (.+)\.(.*)$/, (m, a, b, c, d) => a + ' в день на ' + b + ', до поступления ' + c + '.' + (d ? ' Сумма на завтра пересчитается.' : '')],
  [/^(£\S+) in the bank( · (£\S+) of payments before then)?$/, (m, a, b, c) => a + ' на счёте' + (c ? ' · ' + c + ' платежей до этого' : '')],
  [/^(£\S+) a month · (£\S+) a year$/, '$1 в месяц · $2 в год'], [/^(.+) spent$/, '$1 потрачено'],
  [/^(.+) in (\d{4})\. (.*)$/, (m, a, b, c) => ruT(a) + ' в ' + b + ' году. ' + ruT(c)], [/^energy earned in (\d{4}), across (.+)\. Each square mixes tasks, habits, focus, workouts and more\.$/, 'энергии получено в $1 году, за $2. В каждом квадрате — задачи, привычки, фокус, тренировки и не только.'],
  [/^Home is always first, then up to four places in the order you tap them: (.+)\. Tap a place to take it off or put it back\.$/, (m, a) => 'Главная всегда первая, затем до четырёх разделов в порядке нажатия: ' + a.split(', ').map(ruT).join(', ') + '. Нажми на раздел, чтобы убрать его или вернуть.'],
  [/^One notification 15 minutes after you get up \((\d\d:\d\d)\): .*$/, 'Одно уведомление через 15 минут после подъёма ($1): задачи, события, привычки, счета и отсчёты.'],
  [/^(\d+) events? · updated (.+)$/, (m, a, b) => a + ' ' + ruN(+a, 'событие', 'события', 'событий') + ' · обновлено ' + b.replace('just now', 'только что').replace(/ min ago/, ' мин назад').replace(/h ago/, ' ч назад')],
  [/^Couldn’t update: (.+)$/, 'Не удалось обновить: $1'], [/^From your calendar “(.+)”\. Change it there; Dingus shows a copy\.$/, 'Из календаря «$1». Меняй там — Dingus показывает копию.'],
  [/^Choose up to (\d+) numbers for the row near the top\. (\d+) chosen\.$/, 'Выбери до $1 цифр для строки вверху. Выбрано: $2.'],
  [/^Every week on (.+)$/, 'Каждую неделю: $1'], [/^Every month on the (\d+)\w*$/, 'Каждый месяц $1-го числа'], [/^Every (.+)$/, 'Каждый: $1'],
  [/^(.+) to (.+)$/, (m, a, b) => /^\d\d\/\d\d$/.test(a) ? a + ' – ' + b : null],
  [/^Most steady over the last 30 days: (.+), on (\d+)% of days\.$/, 'Стабильнее всего за 30 дней: «$1» — $2% дней.'],
  [/^You spend the most on (\S+): (.+) on average\. (\S+) are the cheapest \((.+)\)\.$/, (m, a, b, c, d) => 'Больше всего тратишь в ' + ruDay(a) + ': в среднем ' + b + '. Дешевле всего — в ' + ruDay(c) + ' (' + d + ').'],
  [/^You get the most done on (\S+): (.+) tasks on average\. (\S+) are the quietest \((.+)\)\.$/, (m, a, b, c, d) => 'Больше всего успеваешь в ' + ruDay(a) + ': в среднем ' + b + ' задач. Спокойнее всего в ' + ruDay(c) + ' (' + d + ').'],
  [/^After days tagged “(.+)”, you slept (.+) (less|more) on average: (.+), against (.+) after other days\.(.*)$/, (m, a, b, c, d, e, f) => 'После дней с меткой «' + ruT(a).toLowerCase() + '» ты спал в среднем на ' + b + (c === 'less' ? ' меньше' : ' больше') + ': ' + d + ' против ' + e + ' после других дней.' + ruTail(f)],
  [/^After days tagged “(.+)”, you slept about the same as usual \((.+)\)\.(.*)$/, (m, a, b, f) => 'После дней с меткой «' + ruT(a).toLowerCase() + '» ты спал примерно как обычно (' + b + ').' + ruTail(f)],
  [/^On days after a full night \(within 30 min of your (.+)\), you finished (.+) tasks and focused (.+) on average\. After shorter nights: (.+) tasks and (.+)\.$/, 'После полноценной ночи (не меньше чем на 30 мин от твоих $1) ты в среднем закрывал $2 задач и фокусировался $3. После коротких ночей: $4 задач и $5.'],
  [/^(.+) this week so far\. Before this you averaged (.+) a week\.$/, '$1 на этой неделе. До этого в среднем $2 в неделю.'], [/^This week so far: (.+)\. Your weekly average before this: (.+)\.$/, 'На этой неделе пока: $1. До этого в среднем в неделю: $2.'],
  [/^You’ve spent (.+) so far this month, (.+) by this point last month\.(.*)$/, (m, a, b, c) => 'В этом месяце потрачено ' + a + ', ' + b.replace(' less than', ' меньше, чем').replace(' more than', ' больше, чем').replace('the same as', 'столько же, сколько') + ' к этому дню прошлого месяца.' + c.replace(/ Most of it went on (.+) \((.+)\)\./, (x, k, v) => ' Больше всего ушло на «' + ruT(cap(k)).toLowerCase() + '» (' + v + ').')],
  [/^Best day: (.+), with (.+) ticked off\.$/, 'Лучший день: $1, сделано $2.'], [/^Your most productive day so far: (.+), (.+) done\.$/, (m, a, b) => 'Самый продуктивный день пока: ' + ruT(a) + ', сделано ' + b + '.'],
  [/^(\d+ \S+) (more|fewer|less) than (by now )?(last week|the week before)$/, (m, a, b, c, d) => a + ' ' + (b === 'more' ? 'больше' : 'меньше') + (d === 'last week' ? ' прошлой недели' : ' недели до этого')],
  [/^(.+) (more|less) than by now last week$/, (m, a, b) => a + ' ' + (b === 'more' ? 'больше' : 'меньше') + ', чем к этому дню прошлой недели'],
  [/^(\d+) points (higher|lower) than the week before$/, (m, a, b) => 'на ' + a + ' п. ' + (b === 'higher' ? 'выше' : 'ниже') + ', чем неделей раньше'],
  [/^Due today$/, 'Срок сегодня'], [/^Due tomorrow$/, 'Срок завтра'], [/^Due (.+), in (\d+) days$/, (m, a, b) => 'Срок ' + a + ', через ' + b + ' ' + ruN(+b, 'день', 'дня', 'дней')], [/^Was due (.+)$/, 'Срок был $1'],
  [/^Android plays the sound but shows nothing until you allow (this|these):$/, 'Android включает звук, но ничего не показывает, пока ты не разрешишь:'],
  [/^Added (.+) to your shopping list$/, 'В список покупок добавлено: $1'], [/^Added (.+) to the list$/, 'Добавлено в список: $1'],
  [/^(.+) added from your usual shop$/, 'Из обычных покупок добавлено: $1'], [/^(\d.*) cleared$/, 'Очищено: $1'], [/^Added (\d.*)$/, 'Добавлено: $1'],
  [/^(.+) removed$/, (m, a) => 'Убрано: ' + ruT(a)], [/^(.+) deleted$/, 'Удалено: $1'],
  [/^(\d+) of (\d+) this week$/, '$1 из $2 на этой неделе'], [/^(.+) playing$/, (m, a) => ruT(a) + ' играет'], [/^Fades out at (\d\d:\d\d)$/, 'Затихнет в $1'],
  [/^Your most productive day/, null],
  [/^(\d+)$/, null],
  [/^After (.+)$/, (m, a) => 'После: ' + ruT(a).toLowerCase()], [/^Best (.+)$/, 'Рекорд: $1'], [/^(.+) done$/, (m, a) => ruT(a) + ' сделано'],
];
const RUDAYS = { Mondays: 'понедельник', Tuesdays: 'вторник', Wednesdays: 'среду', Thursdays: 'четверг', Fridays: 'пятницу', Saturdays: 'субботу', Sundays: 'воскресенье' };
const ruDay = w => RUDAYS[w] || w;
const ruTail = f => f.replace(/ Falling asleep took about (\d+) min, against (\d+)\./, ' Засыпание заняло около $1 мин против $2.').replace(/ From (.+)\.$/, ' По данным: $1.');
let RUFRE = null;
function ruBuild() {
  const keys = [...RUX.keys()].filter(k => !RUXE.has(k) && /[A-Za-z]/.test(k)).sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  RUFRE = new RegExp('(?<![A-Za-z])(?:' + keys.join('|') + ')(?![A-Za-z])', 'g');
}
const ruDu = s => s.replace(/(\d+)h\b/g, '$1 ч').replace(/(\d+)m\b/g, '$1 м').replace(/(\d+) min\b/g, '$1 мин'); // 5h 16m, 40 min; short, as it goes in small places
function ruT(s) {
  if (!s || !/[A-Za-z]/.test(s)) return s;
  const m = String(s).match(/^(\s*)([\s\S]*?)(\s*)$/), core = m[2];
  let r = RUX.get(core);
  if (r == null) for (const [re, to] of RUP) { if (!to) { if (re.test(core)) break; continue; } const x = core.match(re); if (x) { const y = typeof to === 'function' ? to(...x) : core.replace(re, to); if (y != null) { r = y; break; } } }
  if (r == null || /[A-Za-z]{3,}/.test(r)) { if (!RUFRE) ruBuild(); r = (r == null ? core : r).replace(RUFRE, w => RUX.get(w)); }
  return m[1] + r + m[3];
}
/* ---------- swapping text on screen ---------- */
const RUSKIP = 'script,style,textarea,.ti,[translate=no],[contenteditable]';
const RUDONE = new WeakMap();
function ruText(n) {
  const v = n.nodeValue; if (RUDONE.get(n) === v) return;
  const p = n.parentElement; if (!p || p.closest(RUSKIP)) return;
  const t = ruT(v); RUDONE.set(n, t); if (t !== v) n.nodeValue = t;
}
function ruAttrs(el) { for (const a of ['placeholder', 'aria-label', 'title']) { const v = el.getAttribute(a); if (v && /[A-Za-z]/.test(v)) { const t = ruT(v); if (t !== v) el.setAttribute(a, t); } } }
function ruTree(root) {
  if (root.nodeType === 3) return ruText(root);
  if (root.nodeType !== 1 || root.closest(RUSKIP)) return;
  ruAttrs(root); root.querySelectorAll('[placeholder],[aria-label],[title]').forEach(ruAttrs);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) ruText(n);
}
let RUOBS = null;
function ruApply(on) {
  RUON = !!on;
  const src = on ? RU_DAYS : EN_DAYS;
  for (const k of ['DAY_SHORT', 'DAY_LONG', 'MONTH_LONG']) V[k].splice(0, V[k].length, ...src[k]);
  try { DOW.splice(0, DOW.length, ...src.DAY_SHORT); } catch (_) {} // the alarm day names; set again when they load
  V.fmtDur = on ? (n => hm(n)) : FMTDUR;
  document.documentElement.lang = on ? 'ru' : 'en-GB';
  try { localStorage.setItem('vasek.lang', on ? 'ru' : 'en'); } catch (_) {}
  if (on && !RUOBS) {
    RUOBS = new MutationObserver(L => { for (const m of L) { if (m.type === 'characterData') ruText(m.target); else if (m.type === 'attributes') ruAttrs(m.target); else m.addedNodes.forEach(ruTree); } });
    RUOBS.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'aria-label', 'title'] });
  } else if (!on && RUOBS) { RUOBS.disconnect(); RUOBS = null; }
  if (on) ruTree(document.body);
  NAVSIG = ''; XPC = null;
}
function setLang(v) {
  S.settings.lang = v === 'ru' ? 'ru' : 'en'; saveSettings();
  const was = RUON; ruApply(S.settings.lang === 'ru');
  if (was && !RUON) location.reload(); // simplest way back to English everywhere
  else { render(); renderSheet(); remindSync(); widgetSync(); }
}
function ruSync() { const want = (S.settings && S.settings.lang) === 'ru'; if (want !== RUON && S.settingsLoaded) ruApply(want); }
function ruInput() { return false; }
// notification texts made in JavaScript go through the same dictionary
const trS = s => RUON ? ruT(s) : s;
try { if (localStorage.getItem('vasek.lang') === 'ru') ruApply(true); } catch (_) {}

/* =====================================================================================================
   DELIGHT (December 2026): your energy forecast, and the small moments of motion. dial.js draws the forecast.
   - Energy through the day comes from two body rhythms: sleep pressure, which builds the longer you're awake, and
     the body clock, which pushes back hardest in the late morning and the early evening (Borbély's two-process
     model). Together they give a pattern most people share: slow for about 90 minutes after getting up (sleep
     inertia), a peak in the late morning, a dip in the early afternoon, a second peak in the early evening, then
     the melatonin window about an hour before your usual lights out, when falling asleep is easiest. Sleep debt
     lowers the peaks and deepens the dip. (Rise Science's energy schedule works the same way.)
   - Motion: tab changes slide in the direction you move (View Transitions, Chrome 111+), ticks burst, the
     start-up sun flies into the Day Dial, the bottom bar's highlight springs between tabs. All of it stops when
     the phone is set to reduce motion.
   ===================================================================================================== */
const EASE = { out: 'cubic-bezier(.23,1,.32,1)', drawer: 'cubic-bezier(.32,.72,0,1)' }; // the same curves as --eo and --ed in style.css
const reduceMo = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const gss = (x, mu, s) => Math.exp(-((x - mu) ** 2) / (2 * s * s));
const SKYC = { dawn: '#FF9A4D', day: '#FFC23D', dusk: '#FF6F8E', night: '#8F9BFF' };
const skyOf = m => { const h = (((m % 1440) + 1440) % 1440) / 60; return h >= 5 && h < 10 ? 'dawn' : h >= 10 && h < 17 ? 'day' : h >= 17 && h < 21 ? 'dusk' : 'night'; };
const BOLT = 'M13 2.5L5 13.5h6.2L10 21.5l8.5-11.5h-6.3z';

/* ---------- the energy model ---------- */
function energyDay(t = sleepTimes()) {
  const td = todayStr(), ln = ((S.sleep && S.sleep.nights) || {})[td];
  let W = t.w, real = false;
  if (ln && ln.wake && V.ymd(new Date(ln.wake)) === td) { const d = new Date(ln.wake); W = d.getHours() * 60 + d.getMinutes(); real = true; }
  if (!real) { const n = nowMin(); if (n >= W - 120 && n < W) { W = n; real = true; } } // up early: the day starts now
  let LO = t.lo; while (LO <= W + 240) LO += 1440;
  let debt = null; try { const sm = sleepMore(sleepStats(14)); if (sm && sm.debt != null) debt = sm.debt; } catch (_) {}
  const f = debt == null ? 1 : Math.max(.6, 1 - debt / 900);
  const P = [
    ['wake', W, W + 90, 'Waking up', 'Sleep inertia: everyone is slower for about 90 minutes. Daylight, water and moving help.'],
    ['rise', W + 90, W + 150, 'Warming up', 'Energy is climbing. Good for planning the day and easy starts.'],
    ['peak', W + 150, W + 330, 'Morning peak', 'Your sharpest hours. Do the hardest thing on your list now.'],
    ['steady', W + 330, W + 420, 'Steady', 'Still good for focused work. A good time for lunch.'],
    ['dip', W + 420, W + 540, 'Afternoon dip', 'A natural slump, not laziness. Keep it for easy tasks or a walk. If you nap, 20 minutes at most.'],
    ['up', W + 540, W + 600, 'Picking up', 'Your second wind is on its way.'],
    ['peak2', W + 600, W + 720, 'Evening peak', 'A second high. Good for the gym, practice or seeing people.'],
    ['eve', W + 720, LO - 60, 'Evening', 'Energy eases off. Lighter tasks, and getting ready for tomorrow.'],
    ['mel', LO - 60, LO, 'Melatonin window', 'Your body is making melatonin fastest now, so this is the easiest hour to fall asleep. Lights low, screens away, and be in bed by ' + mClock(LO) + '.'],
  ].map(([k, a, b, name, tip]) => ({ k, a: Math.max(W, Math.min(a, LO)), b: Math.max(W, Math.min(b, LO)), name, tip })).filter(p => p.b > p.a);
  return { W, LO, real, debt, f, P, need: t.need };
}
function energyAt(E, m) {
  const x = m - E.W;
  const v = 0.42 - 0.30 * Math.exp(-Math.max(0, x) / 40) + 0.40 * E.f * gss(x, 240, 85) - 0.20 * (2 - E.f) * gss(x, 480, 55)
    + 0.30 * E.f * gss(x, 660, 70) - 0.40 / (1 + Math.exp(-(m - (E.LO - 60)) / 25));
  return Math.max(0.04, Math.min(1, v));
}
function arcNow(E) { let n = nowMin(); if (n < E.W - 180 && n + 1440 <= E.LO + 300) n += 1440; return n; }
function energyNow(E) {
  const n = arcNow(E);
  if (n < E.W) return { k: 'pre', n, name: 'Before your day', tip: 'Your day starts at ' + V.fromMin(E.W) + '. Sleep is the best thing you can do now.', b: E.W };
  if (n >= E.LO) return { k: 'late', n, name: 'Past lights out', tip: 'Your body is ready for sleep. Phone down, lights off.', b: null };
  return Object.assign({ n }, E.P.find(p => n >= p.a && n < p.b) || E.P[E.P.length - 1]);
}
const mClock = m => V.fromMin(((m % 1440) + 1440) % 1440);

/* ---------- under the dial (dial.js draws it) ---------- */
// From 4 hours before, the evening's melatonin window shows under the dial (Rise): when falling asleep comes easiest
function melChip(E, now) {
  const mel = E.P.find(p => p.k === 'mel'); if (!mel || now.k === 'mel' || now.n < mel.a - 240 || now.n >= mel.b) return '';
  return `<span class="arc-melc">${I.moon}<span>Melatonin window ${mClock(mel.a)}–${mClock(mel.b)}</span></span>`;
}
// Plan your day: point at the morning peak while it's still ahead
function energyPlanRow() {
  const E = energyDay(), pk = E.P.find(p => p.k === 'peak'), n = arcNow(E); if (!pk || n >= pk.b - 30) return '';
  const open = itemsOn(todayStr()).filter(o => !o.done), hard = open.find(o => o.t.priority === 'high') || open.slice().sort((a, b) => (b.dur || 0) - (a.dur || 0))[0];
  return hrow(`<svg class="i" viewBox="0 0 24 24"><path d="${BOLT}"/></svg>`, 'Morning peak ' + mClock(pk.a) + '–' + mClock(pk.b),
    hard ? 'Your sharpest hours. A good slot for ' + `<span translate="no">${esc(hard.t.title)}</span>` + '.' : 'Your sharpest hours. Save them for your hardest task.');
}

/* ---------- small moments ---------- */
const HAPT = { purr: [5, 35, 5, 35, 5, 35, 5, 35, 5, 35, 5, 35, 5], tick: 12, light: 6, done: [10, 50, 16], celebrate: [14, 70, 14, 70, 34] };
const vib = k => { try { if (navigator.vibrate) navigator.vibrate(HAPT[k] || 10); } catch (_) {} };
function haptic(k = 'tick') { if (typeof NATIVE !== 'undefined' && NATIVE) nat('haptic', { kind: k }).catch(() => vib(k)); else vib(k); }

// an everyday tick gets one soft ring; the shower of dots is kept for a held habit, a reached goal and finishing the day
function burst(x, y, c, big) {
  if (reduceMo()) return;
  const L = document.createElement('div'); L.className = 'burst' + (big ? ' big' : ''); L.style.cssText = `left:${x}px;top:${y}px;--c:${c || 'var(--acc)'}`;
  const n = big ? 26 : 0; L.innerHTML = '<b></b>' + (big ? '<b class="b2"></b>' : '') + '<i></i>'.repeat(n); document.body.appendChild(L);
  [...L.querySelectorAll('i')].forEach((d, i) => {
    const a = i / n * Math.PI * 2 + Math.random() * .35, r = (big ? 40 : 24) + Math.random() * (big ? 46 : 26), s = (big ? .8 : .55) + Math.random() * .8, dx = Math.cos(a) * r, dy = Math.sin(a) * r;
    if (i % 3 === 1) d.className = 'alt';
    d.animate([{ transform: `translate(-50%,-50%) scale(${s})`, opacity: 1 }, { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(0)`, opacity: .2 }],
      { duration: 480 + Math.random() * 260, easing: 'cubic-bezier(.12,.75,.3,1)', fill: 'forwards' });
  });
  setTimeout(() => L.remove(), big ? 1100 : 900);
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-act=tick],[data-act=habit]'); if (!b) return;
  if (window.BIGTICK) { window.BIGTICK = false; return; } // a charged hold already celebrated this one
  const task = b.dataset.act === 'tick', r = task ? b.closest('[data-id]') : b;
  if (!r || (task ? r.classList.contains('done') : b.classList.contains('on')) || b.disabled) return;
  const at = (task ? b : b.querySelector('.cap') || b).getBoundingClientRect(), c = getComputedStyle(r).getPropertyValue('--tc').trim();
  burst(at.left + at.width / 2, at.top + at.height / 2, c); haptic('tick'); sfx('tick'); S.petHop = Date.now(); setTimeout(() => { if (S.view === 'home' || (S.view === 'life' && S.life === 'pet')) scheduleRender(); }, 820);
  if (task) setTimeout(dayDoneCheck, 650);
}, true);

// Everything ticked for today: a small sunrise, once a day
function dayDoneCheck() {
  const td = todayStr(), it = itemsOn(td); if (it.length < 2 || it.some(o => !o.done)) return;
  try { if (localStorage.getItem('vasek.dd') === td) return; localStorage.setItem('vasek.dd', td); } catch (_) {}
  dayDone(it.length);
}
function dayDone(n) {
  haptic('celebrate'); sfx('done');
  const el = document.createElement('div'); el.className = 'ddone'; el.setAttribute('role', 'status');
  el.innerHTML = `<div class="dd-c"><div class="dd-sun">${Array.from({ length: 12 }, (_, i) => '<i style="--k:' + i + '"></i>').join('')}<b></b></div><strong>Day complete</strong><span>${plural(n, 'task')} done. Enjoy the rest of your day.</span></div>`;
  document.body.appendChild(el);
  const bye = () => { el.classList.add('out'); setTimeout(() => el.remove(), 400); };
  el.addEventListener('click', bye); setTimeout(bye, reduceMo() ? 2200 : 3000);
}

/* ---------- the start-up sun flies into the Day Dial ---------- */
function bootFly(el) {
  try {
    const o = el.querySelector('.orb'), t = document.getElementById('arcOrb');
    if (!o || !t || reduceMo() || S.view !== 'home') return;
    const a = o.getBoundingClientRect(), b = t.getBoundingClientRect();
    if (!b.width || b.top < 0 || b.bottom > innerHeight) return;
    const cs = getComputedStyle(o), f = document.createElement('i'); f.className = 'flyorb';
    Object.assign(f.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px', background: cs.backgroundImage, boxShadow: cs.boxShadow });
    document.body.appendChild(f); o.style.visibility = 'hidden'; t.style.opacity = '0';
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2), s = b.width / a.width;
    f.animate([{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${dx * .45}px,${dy * .45 - 70}px) scale(${(1 + s) / 2 * 1.15})`, offset: .45 }, { transform: `translate(${dx}px,${dy}px) scale(${s})` }],
      { duration: 760, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards' }).onfinish = () => {
      f.remove(); const tt = document.getElementById('arcOrb'); if (tt) { tt.style.opacity = ''; tt.classList.add('land'); }
    };
  } catch (_) {}
}

/* ---------- tab changes slide in the direction you move ---------- */
function vtTab(v) {
  const order = ['home'].concat(navTabs()), a = order.indexOf(curTab()), b = order.indexOf(v), de = document.documentElement;
  if (!document.startViewTransition || reduceMo() || a < 0 || b < 0 || a === b || S.sheet || isWide()) return tabGo(v);
  de.dataset.vt = b > a ? 'fwd' : 'back'; haptic('light');
  try { document.startViewTransition(() => tabGo(v)).finished.finally(() => { delete de.dataset.vt; }); }
  catch (_) { delete de.dataset.vt; tabGo(v); }
}
// The bottom bar's highlight slides (and stretches a little) to the tab you're on
let TABI = null;
function tabInd() {
  const tb = document.querySelector('.tabs'); if (!tb || isWide()) return;
  let ind = tb.querySelector('.tind'); if (!ind) { ind = document.createElement('span'); ind.className = 'tind'; ind.setAttribute('aria-hidden', 'true'); tb.prepend(ind); TABI = null; }
  const b = tb.querySelector('[data-act=tab][aria-current=page]'), ic = b && b.querySelector('svg.i,.ticon');
  if (!ic) { ind.style.opacity = '0'; TABI = null; return; }
  const r0 = tb.getBoundingClientRect(), r = ic.getBoundingClientRect(); if (!r.width) return;
  const svg = ic.tagName.toLowerCase() === 'svg', w = svg ? r.width : tb.classList.contains('t6') ? 44 : 52, hgt = svg ? r.height : r.height + 4;
  const x = Math.round(r.left - r0.left + r.width / 2 - w / 2);
  Object.assign(ind.style, { width: w + 'px', height: hgt + 'px', top: Math.round(r.top - r0.top + r.height / 2 - hgt / 2) + 'px', borderRadius: hgt / 2 + 'px' });
  ind.style.opacity = '1';
  if (TABI != null && TABI !== x && !reduceMo() && ind.animate) {
    const mid = (TABI + x) / 2;
    ind.animate([{ transform: `translateX(${TABI}px)` }, { transform: `translateX(${mid}px) scaleX(1.18)`, offset: .45 }, { transform: `translateX(${x}px)` }],
      { duration: 220, easing: EASE.out });
  }
  ind.style.transform = `translateX(${x}px)`; TABI = x;
}

function delightAct(act, b, v) {
  switch (act) {
    case 'energy': openSheet('energy'); break;
    default: return dialAct(act, v) || delight3Act(act, b, v);
  }
  return true;
}
function delightSheet(k) {
  if (k === 'energy') return energyHTML();
  if (k === 'town') return townHTML();
  return foodSheet(k);
}

/* =====================================================================================================
   DELIGHT, round two (December 2026)
   - Sounds: small, musical, made on the fly (no sound files). Off until you switch them on in Settings, and quiet
     whenever the phone is on silent or vibrate. "A sound gives an action weight" ((Not Boring) Software).
   - Hold to tick a habit: hold a habit and a ring charges round it; at full it fires with a big burst and a
     "ka-thunk" ((Not Boring) Habits, Apple Design Award 2022). A quick tap still ticks, as before.
   - Rolling numbers: when a number changes (tasks left, money, focus minutes, days left, the focus timer), its
     digits roll like an odometer instead of jumping (NumberFlow).
   ===================================================================================================== */

/* ---------- sounds ---------- */
const RINGER = { m: 'normal', at: 0 };
function ringerOk() { // the phone's ring mode, checked at most every 15 seconds
  if (typeof NATIVE === 'undefined' || !NATIVE) return true;
  if (Date.now() - RINGER.at > 15000) { RINGER.at = Date.now(); nat('ringer').then(r => { RINGER.m = (r && r.mode) || 'normal'; }).catch(() => { RINGER.m = 'normal'; }); }
  return RINGER.m === 'normal';
}
const sfxOn = () => !!S.settings.sounds && ringerOk();
function sfx(kind) {
  if (!sfxOn()) return;
  const c = audio(); if (!c) return;
  const t = c.currentTime + 0.01, out = c.createGain(); out.gain.value = 0.55; out.connect(c.destination);
  const tone = (f, at, len, type = 'sine', amp = 0.2) => {
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, at);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(amp, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g); g.connect(out); o.start(at); o.stop(at + len + 0.05);
  };
  if (kind === 'tick') { tone(1318.5, t, 0.12, 'triangle', 0.16); tone(1975.5, t + 0.055, 0.2, 'sine', 0.13); }
  else if (kind === 'thunk') {
    const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.2);
    g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.32);
    [1046.5, 1318.5, 1568, 2093].forEach((f, i) => tone(f, t + 0.05 + i * 0.035, 0.6, 'triangle', 0.1));
  }
  else if (kind === 'done') [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => tone(f, t + i * 0.09, 1.1, 'sine', 0.15));
}
let CHG = null;
function sfxCharge(on) { // a soft rising tone while you hold
  try {
    if (CHG) { const c = CHG.c, now = c.currentTime; CHG.g.gain.cancelScheduledValues(now); CHG.g.gain.setValueAtTime(CHG.g.gain.value, now); CHG.g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08); CHG.o.stop(now + 0.1); CHG = null; }
    if (!on || !sfxOn()) return;
    const c = audio(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = 'triangle';
    o.frequency.setValueAtTime(330, t); o.frequency.exponentialRampToValueAtTime(990, t + 0.65);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.1);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 1.2); CHG = { c, o, g };
  } catch (_) { CHG = null; }
}
const soundSetHTML = () => `<div class="fld"><span class="lb">Sounds</span><label class="tog"><input type="checkbox" id="s-sounds"${S.settings.sounds ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Sounds when you tick things off</b><small>A small sound for ticks, holding a habit and finishing your day. Quiet when your phone is on silent or vibrate.</small></span></label></div>`;
function delightChange(e) {
  const t = e.target;
  if (delight3Change(e)) return true;
  if (t.id === 's-sounds') { S.settings.sounds = t.checked; saveSettings(); if (t.checked) { RINGER.at = 0; setTimeout(() => sfx('tick'), 60); } return true; }
  return false;
}

/* ---------- hold to tick a habit ---------- */
let HOLD = null;
const HOLDMS = 650;
document.addEventListener('pointerdown', e => {
  const b = e.target.closest && e.target.closest('.hb[data-act=habit]');
  if (!b || b.classList.contains('on') || b.disabled || (e.button && e.button !== 0)) return;
  const c = b.querySelector('.cap') || b;
  HOLD = { b, c, x: e.clientX, y: e.clientY, t0: performance.now(), fired: 0, raf: 0 };
  b.classList.add('charging'); sfxCharge(true);
  const step = () => {
    if (!HOLD || HOLD.b !== b || HOLD.fired) return;
    const p = Math.min(1, (performance.now() - HOLD.t0) / HOLDMS); c.style.setProperty('--ch', p.toFixed(3));
    if (p >= 1) holdFire(); else HOLD.raf = requestAnimationFrame(step);
  };
  HOLD.raf = requestAnimationFrame(step);
}, true);
document.addEventListener('pointermove', e => { if (HOLD && !HOLD.fired && Math.hypot(e.clientX - HOLD.x, e.clientY - HOLD.y) > 10) holdEnd(); }, true);
document.addEventListener('pointerup', () => holdEnd(), true);
document.addEventListener('pointercancel', () => holdEnd(), true);
document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('.hb')) e.preventDefault(); }, true);
function holdEnd() {
  if (!HOLD) return;
  cancelAnimationFrame(HOLD.raf); HOLD.b.classList.remove('charging'); HOLD.c.style.removeProperty('--ch'); sfxCharge(false);
  if (!HOLD.fired) HOLD = null;
}
function holdFire() {
  const b = HOLD.b; HOLD.fired = Date.now(); sfxCharge(false); b.classList.remove('charging');
  const at = (b.querySelector('.cap') || b).getBoundingClientRect(), c = getComputedStyle(b).getPropertyValue('--tc').trim();
  burst(at.left + at.width / 2, at.top + at.height / 2, c, true); haptic('done'); sfx('thunk'); S.petHop = Date.now();
  window.BIGTICK = true; b.click(); // the app's own habit tick
}
// The finger lifting after a charged tick would tick the habit again: swallow that one click
window.addEventListener('click', e => {
  if (HOLD && HOLD.fired && e.isTrusted) { if (Date.now() - HOLD.fired < 2500) { e.stopImmediatePropagation(); e.preventDefault(); } HOLD = null; }
}, true);

/* ---------- rolling numbers ---------- */
const ROLLV = new Map();
const ROLLSEL = '.gl>b.num, .ht-n, .mh-n, .cdr>b.num, .hst>b.num';
const hasDigit = s => /\d/.test(s);
const numOf = s => { const x = parseFloat(String(s).replace(/[^\d.-]/g, '')); return isNaN(x) ? 0 : x; };
function rollAnim(el, a, b, dur = 300, ago = 0) {
  if (reduceMo() || !el.isConnected || !hasDigit(a) || !hasDigit(b)) { el.textContent = b; return; }
  const n = Math.max(a.length, b.length), A = a.padStart(n, ' '), B = b.padStart(n, ' '), up = numOf(b) >= numOf(a);
  let h = '', k = 0;
  for (let i = 0; i < n; i++) {
    const x = A[i], y = B[i];
    if (x === y) { h += y === ' ' ? '' : esc(y); continue; }
    const top = up ? x : y, bot = up ? y : x;
    h += `<span class="rd"><span class="rd-w">${y === ' ' ? '' : esc(y)}</span><span class="rd-c${up ? '' : ' dn'}" style="animation-duration:${dur}ms;animation-delay:${(k++) * 20 - ago}ms"><span>${top === ' ' ? '&nbsp;' : esc(top)}</span><span>${bot === ' ' ? '&nbsp;' : esc(bot)}</span></span></span>`;
  }
  el.dataset.rv = b; el.innerHTML = h;
  setTimeout(() => { if (el.isConnected && el.dataset.rv === b) el.textContent = b; }, Math.max(0, dur + k * 20 + 60 - ago));
}
function rollTo(el, v, dur) { // for numbers that update in place (the focus timer)
  if (!el) return;
  const old = el.dataset.rv != null ? el.dataset.rv : el.textContent;
  if (old === v) return;
  if (old === '' || !hasDigit(old)) { el.dataset.rv = v; el.textContent = v; return; }
  rollAnim(el, old, v, dur);
}
const ROLLA = new Map(); // rolls still running, so a redraw in the middle carries on instead of cutting them off
function rollAfter() { // after a redraw: any number that changed since it was last drawn rolls to its new value
  const now = Date.now();
  document.querySelectorAll('#main ' + ROLLSEL.split(', ').join(', #main ')).forEach(el => {
    const dv = el.closest('[data-v]'), lab = (el.parentElement ? el.parentElement.textContent : '').replace(el.textContent, '').trim().slice(0, 40);
    const key = (dv ? dv.dataset.v : '') + '|' + lab + '|' + el.className, v = el.textContent, old = ROLLV.get(key);
    ROLLV.set(key, v);
    if (old != null && old !== v) { ROLLA.set(key, { a: old, b: v, t0: now }); rollAnim(el, old, v); return; }
    const r = ROLLA.get(key);
    if (r && r.b === v && now - r.t0 < 420) rollAnim(el, r.a, v, 300, now - r.t0); else if (r) ROLLA.delete(key);
  });
}

/* ---------- Android 16's wavy progress (Material 3 Expressive) ----------
   The focus ring is a wavy line whose wave travels while the timer runs; progress bars (companion energy, savings
   goals) are wavy too. Short waits get the shape-morphing loader instead of "Loading…" text on its own. */
const WAVE = { r: 92, amp: 2.6, n: 16, pts: 300 };
function wavePath(ph, amp = WAVE.amp) { // a circle with a wave on it, starting at the top and going clockwise (flat when amp is 0)
  let d = '';
  for (let i = 0; i <= WAVE.pts; i++) {
    const t = i / WAVE.pts, a = -Math.PI / 2 + t * Math.PI * 2, r = WAVE.r + amp * Math.sin(WAVE.n * a + ph);
    d += (i ? 'L' : 'M') + (110 + r * Math.cos(a)).toFixed(2) + ' ' + (110 + r * Math.sin(a)).toFixed(2);
  }
  return d;
}
const blobPath = (f, R = 10, N = 72) => { let d = ''; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, r = R * f(a); d += (i ? 'L' : 'M') + (12 + r * Math.cos(a)).toFixed(2) + ' ' + (12 + r * Math.sin(a)).toFixed(2); } return d + 'Z'; };
const SHAPES = [a => 1 + 0.07 * Math.cos(12 * a), a => 1 + 0.16 * Math.cos(4 * a), a => 0.93 + 0.1 * Math.cos(5 * a), a => 1 / Math.sqrt((Math.cos(a) / 1.12) ** 2 + (Math.sin(a) / 0.78) ** 2),
  a => 1 + 0.11 * Math.cos(8 * a), a => 0.95 + 0.07 * Math.cos(9 * a), a => 1];
(function waveCSS() {
  const st = document.createElement('style'); st.id = 'wavecss';
  st.textContent = '@keyframes fwave{' + [0, 1, 2, 3, 4].map(k => `${k * 25}%{d:path("${wavePath(-k * Math.PI / 2)}")}`).join('') + '}' +
    '@keyframes blob{' + SHAPES.concat([SHAPES[0]]).map((f, i, L) => `${(i / (L.length - 1) * 100).toFixed(1)}%{d:path("${blobPath(f)}")}`).join('') + '}';
  document.head.appendChild(st);
})();
// Waits are led by the companion: a little cat face that hops and blinks (in its own fur colour once known)
const LOADER = '<svg class="ldr cat" viewBox="0 0 24 24" aria-hidden="true"><g class="lc"><path d="M4.6 10.5L5.6 3l5 4.6zM19.4 10.5L18.4 3l-5 4.6z"/><ellipse cx="12" cy="14" rx="9" ry="7.6"/>' +
  '<g class="le"><ellipse cx="8.8" cy="13.4" rx="1.25" ry="1.5"/><ellipse cx="15.2" cy="13.4" rx="1.25" ry="1.5"/></g><path class="ln" d="M11 16.2h2l-1 1.1z"/></g></svg>';

/* ---------- the sky's colour across the whole app ----------
   Like Tide Guide (Apple Design Award 2026, Visuals): the top of every screen takes the colour of the sky outside,
   blending through dawn, day, dusk and night as the hours pass. */
const SKYSTOPS = [[0, '#6C78F0'], [300, '#7D8BFF'], [390, '#FF9A4D'], [600, '#FFC23D'], [960, '#FFC23D'], [1110, '#FF6F8E'], [1260, '#7D8BFF'], [1440, '#6C78F0']];
function skyNow(m = nowMin()) {
  const i = SKYSTOPS.findIndex(s => s[0] > m), [m0, c0] = SKYSTOPS[Math.max(0, i - 1)], [m1, c1] = SKYSTOPS[i < 0 ? SKYSTOPS.length - 1 : i], t = m1 > m0 ? (m - m0) / (m1 - m0) : 0;
  const h = c => [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16)), a = h(c0), b = h(c1);
  return '#' + a.map((v, k) => Math.round(v + (b[k] - v) * t).toString(16).padStart(2, '0')).join('');
}
function skySync() { document.documentElement.style.setProperty('--skyc', skyNow()); }
skySync(); beat(skySync, 60000);

/* ---------- liquid glass on the bottom bar and the + menu ----------
   The page now scrolls under the bar, and the bar bends what passes beneath it at its rounded edges, like a lens
   (SVG displacement inside backdrop-filter, which Chrome and the Android app's browser support). Elsewhere it
   falls back to plain frosted glass. */
const LGOK = (() => { try { return CSS.supports('backdrop-filter', 'url(#a)') && /Chrome\//.test(navigator.userAgent); } catch (_) { return false; } })();
function lensMap(w, h, rad, bezel) { // red = sideways shift, green = up/down shift; 128 means none
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), im = g.createImageData(w, h), D = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // distance to the rounded-rectangle edge, and the direction pointing in from it
    const qx = Math.max(rad - x, 0, x - (w - 1 - rad)), qy = Math.max(rad - y, 0, y - (h - 1 - rad));
    let dist, nx = 0, ny = 0;
    if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy); dist = rad - l; nx = (x < w / 2 ? 1 : -1) * qx / l; ny = (y < h / 2 ? 1 : -1) * qy / l; }
    else { const dl = x, dr = w - 1 - x, dt = y, db = h - 1 - y, m = Math.min(dl, dr, dt, db); dist = m; if (m === dl) nx = 1; else if (m === dr) nx = -1; else if (m === dt) ny = 1; else ny = -1; }
    const k = Math.max(0, 1 - dist / bezel), s = k * k * (3 - 2 * k), o = (y * w + x) * 4; // smooth: strongest at the very edge
    D[o] = 128 + nx * s * 127; D[o + 1] = 128 + ny * s * 127; D[o + 2] = 128; D[o + 3] = 255;
  }
  g.putImageData(im, 0, 0); return c.toDataURL();
}
let LGSVG = null;
function lgFilter(id, el) {
  const r = el.getBoundingClientRect(), w = Math.round(r.width), h = Math.round(r.height); if (w < 20 || h < 20) return;
  const key = w + 'x' + h; if (el.dataset.lg === key) return; el.dataset.lg = key;
  if (!LGSVG) { LGSVG = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); LGSVG.setAttribute('width', '0'); LGSVG.setAttribute('height', '0'); LGSVG.setAttribute('aria-hidden', 'true'); LGSVG.style.position = 'absolute'; document.body.appendChild(LGSVG); }
  let f = LGSVG.querySelector('#' + id); if (f) f.remove();
  const rad = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 20, h / 2);
  LGSVG.insertAdjacentHTML('beforeend', `<filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">` +
    `<feImage href="${lensMap(w, h, rad, Math.min(22, h / 2.4))}" x="0" y="0" width="${w}" height="${h}" result="map" preserveAspectRatio="none"/>` +
    `<feDisplacementMap in="SourceGraphic" in2="map" scale="34" xChannelSelector="R" yChannelSelector="G"/></filter>`);
}
function underSync() { // how much of the screen the bar (and the quick-add row) cover, so pages can scroll clear of them
  const app = document.getElementById('app'), tb = document.querySelector('.tabs'), qa = document.querySelector('.qa');
  if (!app || !tb || isWide()) { document.documentElement.style.setProperty('--under', '0px'); return; }
  const tops = [tb, qa].map(e => e && e.getBoundingClientRect()).filter(r => r && r.height > 0).map(r => r.top);
  const under = Math.max(0, Math.round(app.getBoundingClientRect().bottom - Math.min(...tops)));
  document.documentElement.style.setProperty('--under', under + 'px');
  if (LGOK) { lgFilter('lg-tabs', tb); const qt = document.getElementById('qtypes'); if (qt && !qt.hidden) lgFilter('lg-qt', qt); }
}
if (LGOK) document.documentElement.classList.add('lg');
try { const ro = new ResizeObserver(() => underSync()); ['.tabs', '.qa', '#qtypes', '#app'].forEach(s => { const e = document.querySelector(s); if (e) ro.observe(e); }); } catch (_) {}
window.addEventListener('resize', underSync); setTimeout(underSync, 300);

/* =====================================================================================================
   DELIGHT, round three (December 2026)
   - Pinch the Day view: pinch in for a calm list split into morning, afternoon and evening; pinch out for the
     hour-by-hour timeline again (Tiimo, iPhone App of the Year 2025). The small button at the top does the same.
   - Colours and emoji for tasks: the 8 colours plus a 36-colour palette and any colour you pick, and any emoji
     as a task's icon (Tiimo offers 3,000+ colours and icons so every task is recognisable at a glance).
   - Charts with a healthy range: sleep, focus and gym drawn as a line with a soft band showing where you want to
     be (Gentler Streak's Activity Path, Apple Design Award 2024). Outside the band is just outside: no red.
   ===================================================================================================== */

/* ---------- the Day view as a list ---------- */
S.dayList = (() => { try { return localStorage.getItem('vasek.daylist') === '1'; } catch (_) { return false; } })();
function dayListHTML(d, items, timed) {
  const td = todayStr(), nm = nowMin(), parts = [['Morning', 0, 720], ['Afternoon', 720, 1020], ['Evening', 1020, 1441]];
  let h = '<div class="dlist" id="dlist" data-keep>';
  for (const [name, a, b] of parts) {
    const L = timed.filter(x => x.s >= a && x.s < b).sort((p, q) => p.s - q.s);
    const cur = d === td && nm >= a && nm < b;
    h += `<div class="dl-p${cur ? ' cur' : ''}${d === td && nm >= b ? ' past' : ''}"><h3>${name}${L.length ? `<span class="n">${L.length}</span>` : ''}</h3>` +
      (L.length ? L.map(x => x.o.ext ? extRow(x.o.ext) : rowHTML(x.o)).join('') : '<p class="dl-e">Free</p>') + '</div>';
  }
  const any = items.filter(o => !o.start), ev = extOn(d).filter(e => e.all);
  h += `<div class="dl-p"><h3>Any time${any.length + ev.length ? `<span class="n">${any.length + ev.length}</span>` : ''}</h3>` + billRows(d) + ev.map(extRow).join('') +
    (any.length ? any.map(o => rowHTML(o)).join('') : ev.length ? '' : '<p class="dl-e">Nothing without a time</p>') + '</div>';
  return h + '</div>';
}
const DMODE = { list: '<svg class="i" viewBox="0 0 24 24"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>', tl: '<svg class="i" viewBox="0 0 24 24"><path d="M7 3v18M7 6h10a2 2 0 0 1 2 2v1a2 2 0 0 1-2 2H7M7 14h6a2 2 0 0 1 2 2v1a2 2 0 0 1-2 2H7"/></svg>' };
const dmodeBtn = () => `<button class="dmode" data-act="daymode" aria-label="${S.dayList ? 'Show as a timeline' : 'Show as a list'}" title="${S.dayList ? 'Timeline (or pinch out)' : 'List (or pinch in)'}">${S.dayList ? DMODE.tl : DMODE.list}</button>`;
function dayMode(list) {
  if (list === S.dayList) return;
  const go = () => { S.dayList = list; try { localStorage.setItem('vasek.daylist', list ? '1' : '0'); } catch (_) {} render(); };
  haptic('light');
  if (!document.startViewTransition || reduceMo()) return go();
  const de = document.documentElement; de.dataset.vt = list ? 'zin' : 'zout';
  try { document.startViewTransition(go).finished.finally(() => { delete de.dataset.vt; }); } catch (_) { delete de.dataset.vt; go(); }
}
let PINCH = null;
document.addEventListener('touchstart', e => {
  if (e.touches.length !== 2 || S.view !== 'day' || !e.target.closest('.tlcol,.dlist')) { if (e.touches.length !== 2) PINCH = null; return; }
  const [a, b] = e.touches; PINCH = { d0: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), done: false };
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (!PINCH || PINCH.done || e.touches.length !== 2) return;
  const [a, b] = e.touches, r = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / Math.max(1, PINCH.d0);
  if (r < 0.72 && !S.dayList) { PINCH.done = true; dayMode(true); }
  else if (r > 1.38 && S.dayList) { PINCH.done = true; dayMode(false); }
}, { passive: true });
document.addEventListener('touchend', e => { if (e.touches.length < 2) PINCH = null; }, { passive: true });

/* ---------- colours and emoji ---------- */
function hsl2hex(h, s, l) {
  s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return '#' + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
}
const PALETTE = [74, 66, 58].flatMap(l => Array.from({ length: 12 }, (_, i) => hsl2hex(i * 30 + 8, l === 58 ? 78 : 88, l)));
const EMOJI = '📚 ✏️ 💻 📝 🎓 📊 🧪 🗂️ 🏋️ 🏃 🚴 🧘 ⚽ 🏊 🥊 🎾 🍳 🥗 🍝 🍕 ☕ 🥤 🍎 🛒 🧺 🧹 🛏️ 🚿 🪴 🧽 🗑️ 🔧 👋 🎉 🎂 💬 📞 ❤️ 🍻 🎁 💊 🦷 🧴 💧 😴 🧠 🩺 🌞 ✈️ 🚆 🚌 🚗 💷 💳 🏦 🧾 🎮 🎧 🎸 🎨 📷 🎬 🐱 ⭐'.split(' ');
function firstEmoji(s) {
  s = String(s || '').trim(); if (!s) return '';
  let g = s;
  try { const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' }); g = [...seg.segment(s)].map(x => x.segment).find(x => /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(x)) || ''; }
  catch (_) { const m = s.match(/\p{Extended_Pictographic}\uFE0F?(\u200D\p{Extended_Pictographic}\uFE0F?)*/u); g = m ? m[0] : ''; }
  return g.length <= 16 ? g : '';
}
function colIcoHTML(f) { // the Colour and Icon fields of the task form
  const auto = look({ title: f.title }), L = look({ title: f.title, color: f.color, icon: f.icon }), custom = f.color && !COLORS[f.color];
  let h = `<div class="fld"><span class="lb">Colour</span><div class="sw"><button class="auto" data-act="f-col" data-v="" aria-pressed="${!f.color}">Auto</button>` +
    Object.entries(COLORS).map(([k, c]) => `<button class="swc" data-act="f-col" data-v="${k}" style="${tone(c)}" aria-pressed="${f.color === k}" aria-label="Colour ${k}"></button>`).join('') +
    `<button class="swc more${custom ? ' on' : ''}" data-act="f-colmore" aria-expanded="${!!F.colMore}" aria-label="More colours"${custom ? ` style="${tone(f.color)}"` : ''}>${custom ? '' : '<svg class="i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>'}</button></div>`;
  if (F.colMore) h += `<div class="pal">${PALETTE.map(c => `<button class="swc sm" data-act="f-col" data-v="${c}" style="${tone(c)}" aria-pressed="${f.color === c}" aria-label="Colour ${c}"></button>`).join('')}` +
    `<label class="pick"><input type="color" id="f-colpick" value="${custom ? f.color : '#8fa3ff'}" aria-label="Pick any colour"><span>Any colour</span></label></div>`;
  h += '</div>';
  const emo = f.icon && /^e:/.test(f.icon) ? f.icon.slice(2) : '';
  h += `<div class="fld"><span class="lb">Icon</span><div class="sw" style="${tone(L.c)}"><button class="auto" data-act="f-ico" data-v="" aria-pressed="${!f.icon}">Auto</button>` +
    Object.keys(ICONS).map(k => `<button class="swi" data-act="f-ico" data-v="${k}" aria-pressed="${(f.icon || auto.icon) === k && (f.icon === k || !f.icon)}" aria-label="Icon ${k}">${ico(k)}</button>`).join('') +
    `<button class="swi emo-b${emo ? ' on' : ''}" data-act="f-emomore" aria-expanded="${!!F.emoMore}" aria-label="Emoji"${emo ? ' aria-pressed="true"' : ''}>${emo ? `<span class="emo">${esc(emo)}</span>` : '<span class="emo">😀</span>'}</button></div>`;
  if (F.emoMore) h += `<div class="emos" style="${tone(L.c)}"><input id="f-emoji" class="tin tsm" placeholder="Type or paste any emoji" value="${esc(emo)}" aria-label="Any emoji" inputmode="text"><div class="emo-g">` +
    EMOJI.map(e => `<button class="swi" data-act="f-ico" data-v="e:${e}" aria-pressed="${emo === e}" aria-label="${e}"><span class="emo">${e}</span></button>`).join('') + '</div></div>';
  return h + '</div>';
}
function delight3Act(act, b, v) {
  switch (act) {
    case 'daymode': dayMode(!S.dayList); break;
    case 'daylist': dayMode(true); break;
    case 'f-colmore': if (F) { F.colMore = !F.colMore; renderSheet(); } break;
    case 'f-emomore': if (F) { F.emoMore = !F.emoMore; renderSheet(); if (F.emoMore) setTimeout(() => { const el = $('#f-emoji'); if (el && !isTouch) el.focus(); }, 60); } break;
    default: return extraAct(act, b, v);
  }
  return true;
}
function delight3Input(e) {
  const t = e.target;
  if (extraInput(e)) return true;
  if (t.id === 'f-emoji' && F) { const g = firstEmoji(t.value); if (g) { F.icon = 'e:' + g; const b = document.querySelector('.emo-b .emo'); if (b) b.textContent = g; } return true; }
  return false;
}
function delight3Change(e) {
  const t = e.target;
  if (extraChange(e)) return true;
  if (t.id === 'f-colpick' && F) { F.color = t.value.toLowerCase(); renderSheet(); return true; }
  if (t.id === 'f-emoji' && F) { renderSheet(); return true; }
  return false;
}

/* ---------- charts with a healthy range ---------- */
function pathChart(o) { // o: { vals:[number|null], band:[lo,hi], labels:[string], fmt, cls }
  const W = 320, H = 132, X0 = 10, X1 = 310, Y0 = 12, Y1 = 104, n = o.vals.length;
  const have = o.vals.filter(v => v != null);
  let lo = Math.min(o.band[0], ...have), hi = Math.max(o.band[1], ...have); const pad = (hi - lo) * 0.14 || 1; lo -= pad; hi += pad;
  const x = i => X0 + (X1 - X0) * (n === 1 ? 0.5 : i / (n - 1)), y = v => Y1 - (v - lo) / (hi - lo) * (Y1 - Y0);
  let h = `<svg class="pchart ${o.cls || ''}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria || '')}">`;
  h += `<rect class="pc-band" x="${X0 - 6}" y="${y(o.band[1]).toFixed(1)}" width="${X1 - X0 + 12}" height="${Math.max(4, y(o.band[0]) - y(o.band[1])).toFixed(1)}" rx="10"/>`;
  const tall = y(o.band[0]) - y(o.band[1]) >= 30; // labels inside a tall band, outside a thin one
  h += `<text class="pc-bl" x="${X0}" y="${(tall ? y(o.band[1]) + 12 : y(o.band[1]) - 4).toFixed(1)}">${esc(o.fmt(o.band[1]))}</text><text class="pc-bl" x="${X0}" y="${(tall ? y(o.band[0]) - 5 : y(o.band[0]) + 12).toFixed(1)}">${esc(o.fmt(o.band[0]))}</text>`;
  // the line: smooth through the points (Catmull-Rom), with gaps where nothing was logged
  const segs = []; let cur = [];
  o.vals.forEach((v, i) => { if (v == null) { if (cur.length) segs.push(cur); cur = []; } else cur.push([x(i), y(v)]); });
  if (cur.length) segs.push(cur);
  for (const P of segs) {
    if (P.length === 1) continue;
    let d = `M${P[0][0].toFixed(1)} ${P[0][1].toFixed(1)}`;
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
    }
    h += `<path class="pc-line" d="${d}"/>`;
  }
  o.vals.forEach((v, i) => { if (v == null) return; const inb = v >= o.band[0] && v <= o.band[1];
    h += `<circle class="pc-dot${inb ? '' : ' out'}${i === n - 1 ? ' last' : ''}" cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="${i === n - 1 ? 4.6 : 3.4}"/>`; });
  o.labels.forEach((l, i) => { if (l) h += `<text class="pc-x" x="${(i === n - 1 ? X1 + 6 : i === 0 ? X0 - 6 : x(i)).toFixed(1)}" y="${H - 6}" text-anchor="${i === n - 1 ? 'end' : i === 0 ? 'start' : 'middle'}">${esc(l)}</text>`; });
  return h + '</svg>';
}
const inBand = (vals, band) => vals.filter(v => v != null && v >= band[0] && v <= band[1]).length;
function sleepPathHTML() {
  const td = todayStr(), need = SLP().need, nights = {}; for (const n of nightList()) { const c = nightCalc(n); if (c) nights[n.d] = c.tst; }
  const days = Array.from({ length: 14 }, (_, i) => V.addDays(td, i - 13)), vals = days.map(d => nights[d] != null ? nights[d] / 60 : null);
  if (vals.filter(v => v != null).length < 3) return '';
  const band = [(need - 30) / 60, (need + 60) / 60], k = inBand(vals, band), have = vals.filter(v => v != null).length;
  return `<div class="pcw"><div class="pc-h"><b>Your sleep range</b><small>${k} of ${plural(have, 'night')} inside</small></div>` +
    pathChart({ vals, band, labels: days.map((d, i) => i % 3 === 1 || i === 13 ? (i === 13 ? 'Today' : V.DAY_SHORT[V.weekday(d)]) : ''), fmt: v => hm(Math.round(v * 60 / 15) * 15), cls: 'sl', aria: 'Hours asleep over the last 14 nights, with your range shaded' }) +
    `<p class="note-s">The band is ${hm(need - 30)} to ${hm(need + 60)}: around your ${hm(need)} goal. Staying inside it most nights matters more than any single night.</p></div>`;
}
function focusPathHTML() {
  const D = (S.flog && S.flog.days) || {}, td = todayStr(), goal = FSET().focusGoal || 120;
  const days = Array.from({ length: 14 }, (_, i) => V.addDays(td, i - 13)), vals = days.map(d => Object.values(D[d] || {}).reduce((a, b) => a + b, 0));
  if (!vals.some(v => v > 0)) return '';
  const band = [Math.round(goal * 0.6), Math.round(goal * 1.3)], k = inBand(vals, band);
  return `<div class="pcw fpath"><div class="pc-h"><b>Your focus range</b><small>${k} of 14 days inside</small></div>` +
    pathChart({ vals, band, labels: days.map((d, i) => i % 3 === 1 || i === 13 ? (i === 13 ? 'Today' : V.DAY_SHORT[V.weekday(d)]) : ''), fmt: v => hm(Math.round(v / 5) * 5), cls: 'fo', aria: 'Minutes of focus over the last 14 days, with your range shaded' }) +
    `<p class="note-s">The band is ${hm(band[0])} to ${hm(band[1])} a day, around your ${hm(goal)} goal. Rest days below it are fine; a lot of days far above it can mean burning out.</p></div>`;
}
function gymPathHTML() {
  const W = workouts(); if (!W.length) return '';
  const mon = V.mondayOf(todayStr()), weeks = Array.from({ length: 8 }, (_, i) => V.addDays(mon, (i - 7) * 7));
  const vals = weeks.map(w => { const a = atMin(w, 0), b = atMin(V.addDays(w, 7), 0); return W.filter(x => x.s >= a && x.s < b).length; });
  const band = [2, 4], k = inBand(vals.slice(0, 7), band);
  return `<div class="card pcw"><h2 class="ch">Your training range<span class="cn">${k} of the last 7 weeks inside</span></h2>` +
    pathChart({ vals, band, labels: weeks.map((w, i) => i === 7 ? 'This week' : i % 2 === 1 ? V.ddmm(w) : ''), fmt: v => Math.round(v) + '×', cls: 'gy', aria: 'Workouts a week over the last 8 weeks, with 2 to 4 shaded' }) +
    '<p class="note-s">2 to 4 workouts a week: the NHS suggests strength work at least twice a week, and most people recover well from up to 4.</p></div>';
}

/* ---------- the Day Arc home-screen widget (the phone draws it; this sends what it needs) ---------- */
function arcWidgetData() {
  try {
    const E = energyDay(), span = E.LO - E.W, td = todayStr();
    const marks = itemsOn(td).filter(o => o.start).map(o => V.toMin(o.start)).concat(extOn(td).filter(e => !e.all).map(e => e.s)).map(m => m < E.W - 60 && m + 1440 <= E.LO ? m + 1440 : m);
    return { W: E.W, LO: E.LO, e: Array.from({ length: 49 }, (_, i) => +energyAt(E, E.W + span * i / 48).toFixed(3)), P: E.P.map(p => [p.a, p.b, trS(p.name), trS(p.tip)]),
      preN: trS('Before your day'), preT: trS('Your day starts at ' + V.fromMin(E.W % 1440) + '. Sleep is the best thing you can do now.'),
      lateN: trS('Past lights out'), lateT: trS('Your body is ready for sleep. Phone down, lights off.'), until: RUON ? 'до' : 'until', marks };
  } catch (_) { return null; }
}

/* ---------- pet your companion ----------
   Stroke it (on Home or its own page) or tap it on its page: its eyes close, it leans into your hand, blushes and
   purrs (a buzz you can feel, and a soft purr if sounds are on), and little hearts float up from where you touch. */
let PETG = null, PURR = null;
const HEART = '<svg viewBox="0 0 24 22" aria-hidden="true"><path d="M12 21.5C5.6 16.3 1 12.2 1 7.2 1 3.8 3.6 1 7 1c2.1 0 3.9 1.1 5 2.8C13.1 2.1 14.9 1 17 1c3.4 0 6 2.8 6 6.2 0 5-4.6 9.1-11 14.3z"/></svg>';
function petHeart(x, y) {
  if (reduceMo()) return;
  const h = document.createElement('i'); h.className = 'pheart'; h.innerHTML = HEART;
  h.style.left = x + 'px'; h.style.top = y + 'px'; h.style.setProperty('--dx', Math.round(Math.random() * 44 - 22) + 'px'); h.style.setProperty('--s', (0.75 + Math.random() * 0.5).toFixed(2));
  document.body.appendChild(h); setTimeout(() => h.remove(), 1300);
}
function petBubble(el) {
  const box = el.closest('.pethero'); if (!box || box.querySelector('.pbub')) return;
  const b = document.createElement('span'); b.className = 'pbub'; b.textContent = RUON ? 'Мрр…' : 'Prrr…';
  el.appendChild(b); setTimeout(() => b.remove(), 2200);
}
function purrSound(on) { // a soft purr: filtered noise pulsing about 24 times a second, breathing in and out
  try {
    if (PURR) { const { c, g } = PURR, now = c.currentTime; g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(g.gain.value, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.4); const P = PURR; setTimeout(() => { try { P.src.stop(); P.lfo.stop(); } catch (_) {} }, 500); PURR = null; }
    if (!on || !sfxOn()) return;
    const c = audio(); if (!c) return;
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'lowpass'; bp.frequency.value = 520; bp.Q.value = 0.7;
    const am = c.createGain(); am.gain.value = 0.5;
    const lfo = c.createOscillator(); lfo.frequency.value = 24; const lg = c.createGain(); lg.gain.value = 0.5; lfo.connect(lg); lg.connect(am.gain);
    const g = c.createGain(), t = c.currentTime; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.25);
    for (let k = 0; k < 8; k++) { g.gain.setTargetAtTime(k % 2 ? 0.32 : 0.2, t + 0.3 + k * 0.9, 0.3); } // breathing in and out
    src.connect(bp); bp.connect(am); am.connect(g); g.connect(c.destination); src.start(t); lfo.start(t);
    PURR = { c, g, src, lfo };
  } catch (_) { PURR = null; }
}
function petStart(el) {
  const fresh = !(Date.now() < (S.purrUntil || 0));
  S.purrUntil = Date.now() + 1800;
  document.querySelectorAll('main .pet').forEach(p => p.classList.add('purr'));
  if (fresh) { haptic('purr'); purrSound(true); petBubble(el); }
  clearTimeout(S.purrT); S.purrT = setTimeout(petStop, 1850);
}
function petStop() {
  if (Date.now() < (S.purrUntil || 0)) { clearTimeout(S.purrT); S.purrT = setTimeout(petStop, S.purrUntil - Date.now() + 30); return; }
  document.querySelectorAll('.pet.purr').forEach(p => p.classList.remove('purr')); purrSound(false);
}
document.addEventListener('pointerdown', e => {
  const p = e.target.closest && e.target.closest('main .pet'); if (!p) return;
  PETG = { el: p, id: e.pointerId, x: e.clientX, y: e.clientY, d: 0, hd: 0, on: false, page: !!p.closest('.pethero') };
}, { capture: true, passive: true });
document.addEventListener('pointermove', e => {
  const G = PETG; if (!G || e.pointerId !== G.id) return;
  const step = Math.hypot(e.clientX - G.x, e.clientY - G.y); G.x = e.clientX; G.y = e.clientY; G.d += step; G.hd += step;
  if (G.d < 18) return;
  TOUCHT = Date.now(); // stroking counts as touching: no redraw underneath your hand
  G.on = true;
  petStart(G.el);
  const r = G.el.getBoundingClientRect(); G.el.style.setProperty('--lean', Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1)).toFixed(2));
  if (G.hd > 34) { G.hd = 0; petHeart(e.clientX, e.clientY - 10); if (Math.random() < 0.3) haptic('light'); }
}, { capture: true, passive: true });
function petUp(e) {
  const G = PETG; if (!G || e.pointerId !== G.id) return;
  PETG = null;
  if (G.on) { S.petNoClick = Date.now() + 400; return; } // a stroke: don't also open the page
  if (G.page && e.type === 'pointerup') { // a tap on its own page: a boop and a heart
    petStart(G.el); S.purrUntil = Date.now() + 1100;
    const r = G.el.getBoundingClientRect(); petHeart(r.left + r.width / 2, r.top + r.height * 0.35); petHeart(r.left + r.width * 0.35, r.top + r.height * 0.45);
  }
}
document.addEventListener('pointerup', petUp, true);
document.addEventListener('pointercancel', petUp, true);
document.addEventListener('click', e => { if (Date.now() < (S.petNoClick || 0) && e.target.closest && e.target.closest('.hpet')) { e.preventDefault(); e.stopPropagation(); } }, true);

/* ---------- big words in small tiles ("Свободно", "£1,234.56"): shrink to fit instead of being cut off ---------- */
// Text that must never be cut: big numbers and page titles get a little smaller until they fit
const FIT = [['main .gl b, main .hst b, main .cdr > b, main .ht-n, main .mh-n, main .fstats b, main .gx-r .gpv, main .ivd em', 10], ['.ttl h1', 13]];
function fitText() {
  for (const [sel, least] of FIT) document.querySelectorAll(sel).forEach(el => {
    if (el.querySelector('.rd')) return; // a number still rolling: fit it next time
    const w = el.clientWidth, k = el.textContent + '|' + w; if (el.dataset.fit === k) return; // nothing changed since last time
    el.style.fontSize = ''; el.classList.remove('two'); if (!w) return;
    let fs = parseFloat(getComputedStyle(el).fontSize), n = 0;
    const g = document.createRange(); g.selectNodeContents(el);
    const over = () => { const a = g.getBoundingClientRect().width, b = el.getBoundingClientRect().width; return a > b + 0.05 ? b / a : 0; }; // to the fraction of a pixel, because that's when … appears
    for (let r; (r = over()) && fs > least && n++ < 8;) { fs = Math.max(least, Math.min(fs - 0.5, fs * r * 0.99)); el.style.fontSize = fs.toFixed(2) + 'px'; }
    if (least === 13 && over()) el.classList.add('two'); // a long title on a very small phone takes two lines
    el.dataset.fit = el.textContent + '|' + el.clientWidth;
  });
}
window.addEventListener('resize', () => requestAnimationFrame(fitText));
try { document.fonts.ready.then(() => { document.querySelectorAll('[data-fit]').forEach(e => { delete e.dataset.fit; }); fitText(); }); } catch (_) {} // the real letters may be wider

/* =====================================================================================================
   Sheets (the panels that come up from the bottom): they slide away when closed, and can be pulled down.
   The real sheet empties at once, as before, so nothing waits for the animation: what slides away is a copy that
   can't be touched. Opening another sheet in the middle of it just works.
   ===================================================================================================== */
let SHDRAG = null;
function sheetGone() { document.querySelectorAll('.scrim.bye').forEach(e => e.remove()); } // for anything private: no copy left on the way out
function sheetHi() { sheetGone(); shReset(); }
function shReset() { SHDRAG = null; const s = $('#sheet'), c = $('#scrim'); s.style.transform = s.style.animation = c.style.background = c.style.animation = ''; }
function sheetBye() { // called just before the sheet is hidden and emptied
  const c = $('#scrim'), s = $('#sheet'); if (c.hidden || !s.firstChild || !c.animate) return shReset();
  const at = getComputedStyle(s), from = at.transform === 'none' ? 'translateY(0)' : at.transform, op = at.opacity, top = s.scrollTop, bg = getComputedStyle(c).backgroundColor;
  sheetGone();
  const c2 = c.cloneNode(false), s2 = s.cloneNode(false);
  s2.append(...s.childNodes); s2.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
  for (const e of [c2, s2]) for (const a of ['id', 'role', 'aria-modal', 'aria-labelledby']) e.removeAttribute(a);
  c2.className = 'scrim bye'; c2.setAttribute('aria-hidden', 'true'); c2.inert = true; c2.style.background = bg; s2.style.transform = s2.style.animation = '';
  c2.append(s2); c.after(c2); s2.scrollTop = top; shReset();
  const o = { duration: 200, easing: EASE.out, fill: 'forwards' };
  if (reduceMo() || isWide()) s2.animate([{ opacity: op, transform: reduceMo() ? 'none' : from }, { opacity: 0, transform: reduceMo() ? 'none' : 'scale(.97)' }], Object.assign(o, { duration: 140 }));
  else s2.animate([{ transform: from }, { transform: 'translateY(100%)' }], o);
  const end = c2.animate([{ backgroundColor: bg }, { backgroundColor: 'transparent' }], o);
  end.finished.then(() => c2.remove(), () => c2.remove());
}
/* ---------- pull a sheet down to close it (phone) ----------
   Only from the top of the sheet, so scrolling inside it still scrolls. A quick flick or a long pull closes it, and
   anything less springs back. A task you're changing isn't thrown away: the message offers it back. */
const SHKEEP = 'input,select,textarea,[contenteditable],.dl-fig.grab,[data-drag],.rz';
function shDown(e) {
  if (!S.sheet || isWide() || e.touches.length > 1) { if (SHDRAG && SHDRAG.on) shLet(true); SHDRAG = null; return; }
  const t = e.touches[0], box = e.target.closest && e.target.closest('#sheet'); if (!box || e.target.closest(SHKEEP)) return;
  for (let p = e.target; p && p !== box; p = p.parentElement) if (p.scrollTop > 0) return; // a list inside it is scrolled
  SHDRAG = { x: t.clientX, y: t.clientY, on: false, dy: 0, tr: [] };
}
function shMove(e) {
  const G = SHDRAG; if (!G) return;
  const t = e.touches[0], s = $('#sheet'), dx = t.clientX - G.x, dy = t.clientY - G.y;
  if (!G.on) {
    if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) || dy < -4 || s.scrollTop > 0) { SHDRAG = null; return; }
    if (dy < 6) return;
    if (!e.cancelable) { SHDRAG = null; return; }
    G.on = true; G.y = t.clientY; G.h = s.offsetHeight; s.style.animation = 'none'; $('#scrim').style.animation = 'none';
    if (document.activeElement && s.contains(document.activeElement)) document.activeElement.blur();
  }
  e.preventDefault();
  const d = t.clientY - G.y; G.dy = d < 0 ? d * 0.12 : d; // pushing up only gives a little
  G.tr.push([e.timeStamp, t.clientY]); while (G.tr.length > 2 && e.timeStamp - G.tr[0][0] > 90) G.tr.shift();
  s.style.transform = `translateY(${G.dy}px)`;
  $('#scrim').style.background = `rgba(10,3,6,${(0.62 * (1 - Math.max(0, Math.min(1, G.dy / G.h)))).toFixed(3)})`;
}
function shLet(cancel, at) {
  const G = SHDRAG; SHDRAG = null; if (!G || !G.on) return;
  S.noClick = Date.now() + 350;
  const a = G.tr[0], z = G.tr[G.tr.length - 1], v = a && z && z[0] > a[0] && !(at - z[0] > 100) ? (z[1] - a[1]) / (z[0] - a[0]) : 0; // px per ms over the last moment; a finger that stopped first wasn't flicking
  if (!cancel && ((v > 0.11 && G.dy > 24) || (G.dy > G.h * 0.35 && v > -0.05))) return shClose();
  const s = $('#sheet'), c = $('#scrim'), from = s.style.transform, bg = c.style.background;
  s.style.transform = c.style.background = ''; if (reduceMo() || !s.animate) return;
  s.animate([{ transform: from }, { transform: 'translateY(0)' }], { duration: 260, easing: EASE.drawer }); c.animate([{ background: bg }, {}], { duration: 200 });
}
function shClose() {
  haptic('light');
  if (S.sheet !== 'form' || !F) return closeSheet();
  const keep = F, was = JSON.stringify(F); closeSheet();
  if (SHF0 !== was) toast(T2('Closed without saving', 'Закрыто без сохранения'), () => { F = keep; openSheet('form'); SHF0 = null; }, T2('Go back', 'Вернуться'));
}
let SHF0 = null; // the task form as it was when it opened, to know if anything was changed
document.addEventListener('touchstart', shDown, { passive: true });
document.addEventListener('touchmove', shMove, { passive: false });
document.addEventListener('touchend', e => shLet(false, e.timeStamp)); document.addEventListener('touchcancel', () => shLet(true));

/* =====================================================================================================
   Round 13: swipe a task to replan it, the companion's coins and shop, the cat as the loading screen,
   subscriptions spotted from card payments, and phone time.
   ===================================================================================================== */

const T2 = (en, ru) => RUON ? ru : en; // for sentences built from parts, which the word list can't translate
/* ---------- swipe a task left: Later today / Tomorrow (Structured) ----------
   Only for tasks planned for today or earlier (or with no day). "Later today" gives a timed task a new start an
   hour from now; an untimed one goes to this evening (and an evening one gets a time). Repeating tasks only move
   within the day. */
let SWG = null;
function swOpts(r) {
  const id = r.dataset.id, d = r.dataset.date || null, t = S.tasks.get(id), td = todayStr();
  if (!t || r.classList.contains('done') || (d && d > td)) return [];
  const o = t.repeat ? occ(t, d) : null, timed = !!(o ? o.start : t.start);
  const late = Math.ceil((nowMin() + 60) / 15) * 15 + (t.duration || 30) > 1439;
  const out = [];
  if (!(late && (timed || t.evening))) out.push(['later', 'Later today', COLORS.butter, I.clock || I.moon]);
  if (!t.repeat) out.push(['tom', 'Tomorrow', COLORS.peri, I.cal]);
  if (t.repeat && (!d || d !== td)) return [];
  return out;
}
function swTray(r) {
  let x = r.querySelector('.swx'); if (x) return x;
  const o = swOpts(r);
  r.insertAdjacentHTML('beforeend', `<span class="swx" style="--sw:${o.length * 86 + 6}px">` +
    o.map(([k, l, c, ic]) => `<button data-act="sw" data-v="${k}" style="${tone(c)}">${ic}<span>${l}</span></button>`).join('') + '</span>');
  return r.querySelector('.swx');
}
function swSet(r, rv, anim) {
  r.classList.toggle('swa', !!anim);
  r.dataset.rv = rv;
  for (const c of r.children) if (c.classList.contains('swx')) c.style.clipPath = `inset(0 0 0 calc(100% - ${rv}px) round 14px)`; else c.style.transform = rv || anim ? `translateX(${-rv}px)` : '';
}
function swClose(r) {
  r = r || document.querySelector('main .row.sw'); if (!r) return;
  swSet(r, 0, true);
  setTimeout(() => { if (r.dataset.rv === '0') { delete r.dataset.rv; r.classList.remove('sw', 'swa'); for (const c of r.children) c.style.transform = ''; const x = r.querySelector('.swx'); if (x) x.remove(); } }, 240);
}
document.addEventListener('pointerdown', e => {
  const open = document.querySelector('main .row.sw');
  if (open && !e.target.closest('.swx')) { if (e.target.closest('.row') === open) S.noClick = Date.now() + 400; swClose(open); SWG = null; return; }
  if (e.pointerType !== 'touch' || S.sheet || S.dragging) return;
  const r = e.target.closest('main .row[data-id]:not(.hrow)');
  if (!r || e.target.closest('.tick,.swx') || !swOpts(r).length) return;
  SWG = { r, rid: r.dataset.id, id: e.pointerId, x0: e.clientX, y0: e.clientY, on: false, w: 0 };
}, true);
// A redraw (a change arriving from your account) can replace the row mid-swipe: carry on with the new one
function swLive(G) {
  if (G.r.isConnected) return true;
  const n = document.querySelector(`main .row[data-id="${CSS.escape(G.rid)}"]`); if (!n) return false;
  if (G.on) { n.classList.add('sw'); swTray(n); swSet(n, +G.r.dataset.rv || 0, false); }
  G.r = n; return true;
}
document.addEventListener('pointermove', e => {
  const G = SWG; if (!G || e.pointerId !== G.id) return;
  if (!swLive(G)) { SWG = null; return; }
  const dx = e.clientX - G.x0, dy = e.clientY - G.y0;
  if (!G.on) {
    if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { SWG = null; return; }
    if (dx > -14 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    G.on = true; G.r.classList.add('sw'); G.w = parseFloat(swTray(G.r).style.getPropertyValue('--sw')) || 178; TOUCHT = Date.now();
  }
  let rv = Math.max(0, -dx - 14); if (rv > G.w) rv = G.w + (rv - G.w) * 0.25; // a little give past the end
  swSet(G.r, Math.round(rv), false);
  if (!G.buzz && rv >= G.w * 0.5) { G.buzz = true; haptic('light'); }
}, true);
function swEnd(e, cancel) {
  const G = SWG; if (!G || (e && e.pointerId !== G.id)) return; SWG = null;
  if (!G.on || !swLive(G)) return;
  S.noClick = Date.now() + 350; TOUCHT = Date.now();
  const rv = +G.r.dataset.rv || 0;
  if (!cancel && rv >= G.w * 0.45) swSet(G.r, G.w, true); else swClose(G.r);
}
document.addEventListener('pointerup', e => swEnd(e, false), true);
document.addEventListener('pointercancel', e => swEnd(e, true), true);
function swApply(id, d, k) {
  const t0 = S.tasks.get(id); if (!t0) return;
  const t = clone(t0), td = todayStr(), o = occ(t0, d), timed = !!o.start;
  let msg;
  if (k === 'tom') { Object.assign(t, { date: V.addDays(td, 1), week: null }); msg = 'Moved to tomorrow'; }
  else if (!timed && !t.evening && !t.repeat) { Object.assign(t, { date: td, week: null, evening: true }); msg = 'Moved to this evening'; }
  else {
    const s = Math.ceil((nowMin() + 60) / 15) * 15, st = V.fromMin(s), dur = o.dur || null;
    if (s + (dur || 30) > 1439) { toast('It’s too late today. Try Tomorrow.'); return; }
    if (t.repeat) { t.overrides = t.overrides || {}; t.overrides[td] = { start: st, duration: dur }; }
    else Object.assign(t, { date: td, week: null, start: st, evening: false });
    msg = T2('Moved to ' + st, 'Перенесено на ' + st);
  }
  haptic('light'); putTask(t); toast(msg, () => putTask(clone(t0)));
}
// The first time there are tasks to move, say once that rows can be swiped
function swHint() {
  if (!isTouch || S.view !== 'day' && S.view !== 'home') return;
  try { if (localStorage.getItem('vasek.swhint')) return; } catch (_) { return; }
  const r = document.querySelector('main .row[data-id]:not(.done):not(.hrow)'); if (!r || !swOpts(r).length) return;
  try { localStorage.setItem('vasek.swhint', '1'); } catch (_) {}
  setTimeout(() => toast('Tip: swipe a task left to move it to later or tomorrow'), 1200);
}

/* ---------- the companion's coins and shop (Forest, Finch), seasonal items, and growing up ----------
   Coins come from the same energy the companion grows on: 1 coin for every 4 energy, plus 50 to start.
   Nothing is ever taken away; buying just spends coins. Saved in Settings: comp.own {id:1}, comp.wear {slot:id}. */
const COINI = '<svg class="coin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="#FFD25A" stroke="#C98A16" stroke-width="2"/><path d="M12 7.5v9" stroke="#C98A16" stroke-width="2.2" stroke-linecap="round"/></svg>';
const SEASONS = {
  xmas: { name: 'Christmas', on: d => d.getMonth() === 11, until: '31/12' },
  hallo: { name: 'Halloween', on: d => d.getMonth() === 9, until: '31/10' },
  love: { name: 'Valentine’s', on: d => d.getMonth() === 1 && d.getDate() <= 14, until: '14/02' },
};
// [slot, id, name, price, drawing in the creature's 120×124 space (or a background name), season]
const SHOP = [
  ['hat', 'beanie', 'Bobble hat', 40, '<path d="M40 51c0-17 9-25 20-25s20 8 20 25z" fill="#5EC4FF"/><path d="M47 33c4-3 9-4 13-4M45 41h30" stroke="#2E8FD0" stroke-width="2.4" stroke-linecap="round"/><rect x="37" y="45" width="46" height="9" rx="4.5" fill="#2E8FD0"/><circle cx="60" cy="24" r="6.5" fill="#FFF6E8"/>'],
  ['hat', 'bow', 'Ribbon bow', 25, '<g transform="rotate(-14 74 40)"><path d="M74 40l-13-8v16zM74 40l13-8v16z" fill="#FF7DB2"/><path d="M74 40l-13-8v6zM74 40l13-8v6z" fill="#FF9FC6"/><circle cx="74" cy="40" r="3.8" fill="#E24E8E"/></g>'],
  ['hat', 'cap', 'Baseball cap', 50, '<path d="M42 50c0-14 8-22 18-22s18 8 18 22z" fill="#FF8F5C"/><path d="M59 47h29c3 0 3 5-1 6H59z" fill="#D9622F"/><path d="M60 28v19" stroke="#D9622F" stroke-width="1.6"/><circle cx="60" cy="28.5" r="2.6" fill="#D9622F"/>'],
  ['hat', 'flowers', 'Flower crown', 60, '<path d="M38 50q22 -8 44 0" fill="none" stroke="#5FA35A" stroke-width="3" stroke-linecap="round"/>' + [[40, 48, '#FF7DB2'], [50, 44.5, '#FFD25A'], [60, 43.5, '#B996FF'], [70, 44.5, '#FFD25A'], [80, 48, '#FF7DB2']].map(([x, y, c]) => `<g transform="translate(${x} ${y})"><circle r="3" cx="0" cy="-3.4" fill="${c}"/><circle r="3" cx="3.3" cy="-1" fill="${c}"/><circle r="3" cx="2" cy="2.9" fill="${c}"/><circle r="3" cx="-2" cy="2.9" fill="${c}"/><circle r="3" cx="-3.3" cy="-1" fill="${c}"/><circle r="1.9" fill="#FFF3C4"/></g>`).join('')],
  ['hat', 'wizard', 'Wizard hat', 90, '<path d="M41 50L64 6l15 44z" fill="#6D5BD8"/><path d="M58 32l1.6 3.4 3.7.4-2.8 2.5.8 3.7-3.3-1.9-3.3 1.9.8-3.7-2.8-2.5 3.7-.4z" fill="#FFD25A"/><circle cx="68" cy="22" r="1.8" fill="#FFD25A"/><ellipse cx="60" cy="50" rx="27" ry="5.5" fill="#5446B8"/>'],
  ['hat', 'grad', 'Graduation cap', 100, '<path d="M44 40v9c10 5 22 5 32 0v-9z" fill="#28294A"/><path d="M28 37l32-12 32 12-32 12z" fill="#3A3C66"/><circle cx="60" cy="37" r="2.4" fill="#FFD25A"/><path d="M60 37l24 5v12" fill="none" stroke="#FFD25A" stroke-width="1.8"/><path d="M81.5 53h5l-1 7h-3z" fill="#FFD25A"/>'],
  ['hat', 'crown', 'Little crown', 140, '<path d="M41 50l-3-19 11 8 11-15 11 15 11-8-3 19z" fill="#FFD25A" stroke="#C98A16" stroke-width="1.5" stroke-linejoin="round"/><circle cx="60" cy="43" r="3" fill="#FF7DB2"/><circle cx="48" cy="45" r="2.2" fill="#5EC4FF"/><circle cx="72" cy="45" r="2.2" fill="#4FE0A8"/>'],
  ['hat', 'santa', 'Santa hat', 35, '<path d="M40 50c1-19 12-28 27-26 11 2 18 11 21 22l-7 3c-3-7-7-11-12-10-7 1-7 9-9 11z" fill="#E8363B"/><rect x="36" y="44" width="48" height="10" rx="5" fill="#FFF8EE"/><circle cx="86" cy="49" r="6" fill="#FFF8EE"/>', 'xmas'],
  ['hat', 'antlers', 'Reindeer antlers', 45, '<g fill="none" stroke="#9A6A3C" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M46 46l-6-18M42 34l-9-6M40 28l-2-9"/><path d="M74 46l6-18M78 34l9-6M80 28l2-9"/></g><circle cx="38" cy="47" r="3" fill="#E8363B"/>', 'xmas'],
  ['hat', 'witch', 'Witch hat', 45, '<path d="M42 50l26-42-4 20 14 22z" fill="#2A2238"/><rect x="45" y="41" width="30" height="6" fill="#9B6BFF"/><ellipse cx="60" cy="50" rx="28" ry="5" fill="#2A2238"/>', 'hallo'],
  ['neck', 'scarf', 'Cosy scarf', 40, '<path d="M23 86c21 9 53 9 74 0l2 9c-23 10-55 10-78 0z" fill="#FF6B6B"/><path d="M34 90v8M46 92v8M58 93v8M70 92v8M82 90v8" stroke="#FFD0C2" stroke-width="2.4"/><path d="M75 92l5 20 9-3-5-19z" fill="#FF6B6B"/><path d="M78 103l8-2" stroke="#FFD0C2" stroke-width="2.4"/>'],
  ['neck', 'bowtie', 'Bow tie', 30, '<path d="M60 90l-12-7v14zM60 90l12-7v14z" fill="#4C6BFF"/><rect x="56.5" y="86.5" width="7" height="7" rx="2" fill="#2F49D0"/>'],
  ['neck', 'bell', 'Bell collar', 30, '<path d="M28 85c19 8 45 8 64 0l1.5 6c-21 9-46 9-67 0z" fill="#E8363B"/><circle cx="60" cy="96" r="5.5" fill="#FFD25A" stroke="#C98A16" stroke-width="1.4"/><path d="M57 97.5h6" stroke="#C98A16" stroke-width="1.4"/>'],
  ['neck', 'xscarf', 'Festive scarf', 35, '<path d="M23 86c21 9 53 9 74 0l2 9c-23 10-55 10-78 0z" fill="#2F9E5B"/><path d="M30 89l4 9M42 91l4 9M54 92l4 9M66 92l4 9M78 90l4 9" stroke="#E8363B" stroke-width="3"/><path d="M75 92l5 20 9-3-5-19z" fill="#2F9E5B"/><path d="M77 99l8-2M79 106l8-2" stroke="#E8363B" stroke-width="3"/>', 'xmas'],
  ['face', 'specs', 'Round glasses', 35, '<g fill="none" stroke="#3A2A20" stroke-width="2.3"><circle cx="47" cy="66" r="8.5"/><circle cx="73" cy="66" r="8.5"/><path d="M55.5 65q4.5-3 9 0M38.5 64l-6-2M81.5 64l6-2"/></g>'],
  ['face', 'shades', 'Sunglasses', 55, '<path d="M36 61h22l-1 7c-1 5-5 7-10 7s-10-3-11-8zM62 61h22l-1 6c-1 5-6 8-11 8s-9-2-10-7z" fill="#1E1A2B"/><path d="M58 63h4M36 61l-4-2M84 61l4-2" stroke="#1E1A2B" stroke-width="2.4" stroke-linecap="round"/><path d="M40 64l5 0M66 64l5 0" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>'],
  ['face', 'hearts', 'Heart glasses', 40, '<g fill="#FF5C9A" stroke="#C2306B" stroke-width="1.3"><path d="M47 74l-9-8c-4-4-1-10 4-10 2 0 4 1 5 3 1-2 3-3 5-3 5 0 8 6 4 10z"/><path d="M73 74l-9-8c-4-4-1-10 4-10 2 0 4 1 5 3 1-2 3-3 5-3 5 0 8 6 4 10z"/></g><path d="M56 63h8" stroke="#C2306B" stroke-width="2"/>', 'love'],
  ['bed', 'cushion', 'Cushion', 50, '<ellipse cx="60" cy="114" rx="57" ry="11" fill="#E2678F"/><ellipse cx="60" cy="111" rx="52" ry="8" fill="#FF8FB0"/><circle cx="16" cy="113" r="3" fill="#FFD25A"/><circle cx="104" cy="113" r="3" fill="#FFD25A"/>'],
  ['bed', 'basket', 'Basket', 70, '<path d="M4 102h112l-9 21H13z" fill="#C98A4B"/><path d="M16 106l4 16M30 106l3 17M45 106l1 17M60 106v17M75 106l-1 17M90 106l-3 17M104 106l-4 16" stroke="#A8703A" stroke-width="2.4"/><path d="M4 102h112" stroke="#8C5A2B" stroke-width="6" stroke-linecap="round"/><path d="M14 104c10-6 22-6 30 0" fill="none" stroke="#E8E1FF" stroke-width="6" stroke-linecap="round"/>'],
  ['bed', 'box', 'Cardboard box', 25, '<path d="M8 98h104v26H8z" fill="#D9A46A"/><path d="M8 98L0 86h22l6 12zM112 98l8-12H98l-6 12z" fill="#C48E55"/><path d="M8 98h104" stroke="#B57D45" stroke-width="2"/><rect x="50" y="104" width="20" height="5" rx="1" fill="#EFD3A6"/>'],
  ['bed', 'cloud', 'Cloud', 90, '<g fill="#F4F1FF"><circle cx="20" cy="112" r="12"/><circle cx="38" cy="106" r="14"/><circle cx="60" cy="104" r="15"/><circle cx="82" cy="106" r="14"/><circle cx="100" cy="112" r="12"/><rect x="18" y="108" width="84" height="16" rx="8"/></g>'],
  ['bg', 'sunset', 'Sunset', 60, 'sunset'],
  ['bg', 'night', 'Starry night', 60, 'night'],
  ['bg', 'meadow', 'Meadow', 60, 'meadow'],
  ['bg', 'library', 'Library', 80, 'library'],
  ['bg', 'space', 'Deep space', 120, 'space'],
  ['bg', 'snow', 'Snowfall', 40, 'snow', 'xmas'],
  ['bg', 'pumpkin', 'Pumpkin patch', 40, 'pumpkin', 'hallo'],
  ['bg', 'blush', 'Lovehearts', 40, 'blush', 'love'],
];
const SLOTS = [['hat', 'Hats'], ['neck', 'Neck'], ['face', 'Glasses'], ['bed', 'Beds'], ['bg', 'Backgrounds']];
const shopItem = id => SHOP.find(x => x[1] === id);
const comp = () => S.settings.comp || {};
const petWorn = slot => { const id = (comp().wear || {})[slot], x = id && shopItem(id); return x && x[0] === slot && (comp().own || {})[id] ? x : null; };
function coins() {
  const own = comp().own || {}; let spent = 0; for (const id in own) { const x = shopItem(id); if (x && own[id]) spent += x[3]; }
  return Math.max(0, 50 + Math.floor(petInfo().tot / 4) - spent);
}
function petDress(svg) { // hats, scarves and glasses go inside the creature's drawing, so they bob along with it
  const add = ['neck', 'face', 'hat'].map(petWorn).filter(Boolean).map(x => `<g class="wear w-${x[1]}">${x[4]}</g>`).join('');
  return add ? svg.replace(/<\/g><\/svg>$/, add + '</g></svg>') : svg;
}
function petBed() { const x = petWorn('bed'); return x ? `<svg class="pbed" viewBox="0 0 120 124" aria-hidden="true">${x[4]}</svg>` : ''; }
function petBgCls() { const x = petWorn('bg'); return x ? ' pbg pbg-' + x[4] : ''; }
function shopVis(x, now = new Date()) { return !x[5] || (comp().own || {})[x[1]] || SEASONS[x[5]].on(now); }
const PREVIEW = { hat: '28 2 64 56', neck: '18 78 84 40', face: '30 52 60 28', bed: '0 82 120 42' };
function shopTile(x) {
  const own = (comp().own || {})[x[1]], on = own && (comp().wear || {})[x[0]] === x[1], c = coins();
  const pic = x[0] === 'bg' ? `<span class="sw-bg pbg pbg-${x[4]}"></span>` : `<svg viewBox="${PREVIEW[x[0]]}" aria-hidden="true">${x[4]}</svg>`;
  const state = on ? '<span class="st on">Wearing</span>' : own ? '<span class="st">Owned</span>' : `<span class="st pr${c < x[3] ? ' short' : ''}">${COINI}${x[3]}</span>`;
  return `<button class="stile${on ? ' on' : ''}${own ? ' own' : ''}" data-act="shop" data-v="${x[1]}" aria-pressed="${!!on}"><span class="sp">${pic}</span><b>${esc(x[2])}</b>${state}</button>`;
}
function petShopHTML() {
  const tab = SLOTS.some(s => s[0] === S.shopTab) ? S.shopTab : 'hat', now = new Date(), c = coins();
  const sea = Object.entries(SEASONS).find(([, s]) => s.on(now)), seaItems = sea ? SHOP.filter(x => x[5] === sea[0]) : [];
  let h = `<div class="card shop"><h2 class="ch">Shop<span class="coins">${COINI}<b class="num">${c.toLocaleString('en-GB')}</b> ${T2('coins', ruN(c, 'монета', 'монеты', 'монет'))}</span></h2>`;
  if (seaItems.length) h += `<div class="sea"><p class="sea-h"><b>${T2(sea[1].name + ' items', { xmas: 'Рождественские вещи', hallo: 'Вещи к Хэллоуину', love: 'Вещи ко Дню святого Валентина' }[sea[0]])}</b><small>${T2(`In the shop until ${sea[1].until}. Keep them forever once bought.`, `В магазине до ${sea[1].until}. Купленное остаётся навсегда.`)}</small></p><div class="sgrid">${seaItems.map(shopTile).join('')}</div></div>`;
  h += `<div class="seg stabs" role="group" aria-label="What to shop for">${SLOTS.map(([k, l]) => `<button data-act="shop-tab" data-v="${k}" aria-pressed="${k === tab}">${l}</button>`).join('')}</div>`;
  h += `<div class="sgrid">${SHOP.filter(x => x[0] === tab && !x[5]).concat(SHOP.filter(x => x[0] === tab && x[5] && !(sea && x[5] === sea[0]) && (comp().own || {})[x[1]])).map(shopTile).join('')}</div>`;
  return h + `<p class="note-s">${T2(`You get 1 coin for every 4 energy you give ${esc(petName())}. Tap something you own to put it on or take it off.`, `За каждые 4 энергии, которые ты даёшь питомцу ${esc(petName())}, ты получаешь 1 монету. Нажми на купленную вещь, чтобы надеть или снять её.`)}</p></div>`;
}
function shopTap(id) {
  const x = shopItem(id); if (!x) return;
  const C = clone(comp()), own = C.own || (C.own = {}), wear = C.wear || (C.wear = {});
  if (own[id]) { if (wear[x[0]] === id) delete wear[x[0]]; else wear[x[0]] = id; S.settings.comp = C; saveSettings(); haptic('light'); render(); return; }
  if (!shopVis(x)) return;
  const c = coins(); if (c < x[3]) { const n = x[3] - c; toast(T2(`You need ${n} more coins. Tick things off or focus to earn more.`, `Нужно ещё ${n} ${ruN(n, 'монета', 'монеты', 'монет')}. Отмечай дела или фокусируйся, чтобы заработать.`)); return; }
  const before = clone(comp());
  own[id] = 1; wear[x[0]] = id; S.settings.comp = C; saveSettings(); haptic('done');
  render();
  const p = document.querySelector('main .pethero .pet'); if (p) { const r = p.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, COLORS.butter, true); }
  toast(T2(`Bought the ${x[2].toLowerCase()}`, 'Куплено: ' + ruT(x[2])), () => { S.settings.comp = before; saveSettings(); render(); });
}

/* growing up: a full-screen moment the first time the companion reaches a new stage */
const T0X = Date.now();
const GROWLINE = ['', 'Little paws, big plans.', 'Ready for school. Well, a small one.', 'Moody, hungry, very tall.', 'All grown up and still napping.', 'A legend. It even has a crown now.'];
// Data arrives in pieces after opening, so the stage is only trusted once energy has stopped changing for 4 seconds;
// after that, a new stage means real growth. The remembered stage never goes down.
const GRW = { tot: -1, at: 0, settled: false, wait: 0 };
function petGrowCheck() {
  if (!S.settingsLoaded || !S.loaded || !S.habitsLoaded || Date.now() - T0X < 8000 || document.querySelector('#boot:not(.gone), .grow') || S.sheet) return;
  const C = comp(), P = petInfo(), now = Date.now();
  if (P.tot !== GRW.tot) { GRW.tot = P.tot; GRW.at = now; }
  if (!GRW.settled) {
    if (now - GRW.at < 4000) { clearTimeout(GRW.wait); GRW.wait = setTimeout(() => { try { petGrowCheck(); } catch (_) {} }, 4100); return; }
    GRW.settled = true;
  }
  if (C.seen == null) { S.settings.comp = Object.assign(clone(C), { seen: P.s }); saveSettings(); return; }
  if (P.s > C.seen) { S.settings.comp = Object.assign(clone(C), { seen: P.s }); saveSettings(); growShow(C.seen, P); }
}
setTimeout(() => { try { petGrowCheck(); } catch (_) {} }, 8600);
function growShow(from, P) {
  const el = document.createElement('div'); el.className = 'grow';
  el.innerHTML = `<div class="gr-in" role="dialog" aria-modal="true" aria-labelledby="grT"><span class="gr-rays" aria-hidden="true"></span>${petSVG(P, true, { k: 'hop', d: 0 })}` +
    `<p class="gr-k num">Level ${P.lvl}</p><h2 id="grT">${T2(esc(petName()) + ' grew up!', esc(petName()) + ' подрос!')}</h2><p class="gr-s"><span>${STAGES[Math.max(0, from)][1]}</span>${I.chev}<b>${P.stage}</b></p>` +
    `<p class="gr-t">${GROWLINE[P.s] || ''}</p><button class="btn pri" data-act="grow-ok">Lovely</button></div>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('in'));
  haptic('celebrate'); try { sfx('done'); } catch (_) {}
  [0, 380, 760].forEach((t, i) => setTimeout(() => { const r = el.querySelector('.pet'); if (!r) return; const b = r.getBoundingClientRect(); burst(b.left + b.width * (0.2 + 0.3 * i), b.top + b.height * 0.4, [COLORS.butter, COLORS.rose, COLORS.sky][i], true); }, 300 + t));
  const btn = el.querySelector('button'); setTimeout(() => btn && btn.focus(), 400);
}
function growClose() { const g = document.querySelector('.grow'); if (!g) return false; g.classList.remove('in'); g.classList.add('out'); setTimeout(() => g.remove(), 320); return true; }

/* ---------- the cat leads the waiting (Opal's "Calculating…") ---------- */
try { const c = localStorage.getItem('vasek.catf'); if (c) document.documentElement.style.setProperty('--catf', c); } catch (_) {}
function catColour() {
  if (!S.uid || catColour.done === S.uid) return; catColour.done = S.uid;
  const c = petBeast().fur[1]; document.documentElement.style.setProperty('--catf', c);
  try { localStorage.setItem('vasek.catf', c); } catch (_) {}
}
// The weekly review builds up for a moment the first time it's opened each week, then reveals
function wrPrepFirst(R) {
  try { if (localStorage.getItem('vasek.wrprep') === R) return 0; localStorage.setItem('vasek.wrprep', R); } catch (_) {}
  return Date.now();
}
function wrPrepHTML() {
  const steps = ['Counting what you ticked off', 'Adding up your focus', 'Checking your habits'].concat(areaOn('gym') ? ['Looking at your workouts'] : [], areaOn('money') ? ['Adding up your spending'] : []);
  return `<div class="sh-h"><h2 id="shTitle">Weekly review</h2>${xBtn}</div><div class="wprep" style="--n:${steps.length}">` +
    `<div class="wp-track" aria-hidden="true"><i class="wp-fill"></i><span class="wp-cat">${petSVG(petInfo(), false, { k: '' })}</span></div>` +
    `<h3 class="wp-h">Preparing your week…</h3><ol class="wp-steps">${steps.map((s, i) => `<li style="--i:${i}"><i>${I.check}</i>${s}</li>`).join('')}</ol>` +
    `<button class="lnk" data-act="wr-skip">Skip</button></div>`;
}

/* ---------- subscriptions spotted from your spending (Rocket Money) ----------
   Looks at the last 4 months of logged spending and the card payments waiting to be logged. A shop that charged
   about the same amount about a month (or a week) apart, or a name that's always a subscription, is offered once.
   "Not a subscription" remembers that name (money.subNo). */
const SUBKNOWN = [['netflix', 'Netflix'], ['spotify', 'Spotify'], ['disney', 'Disney+'], ['amazon prime', 'Amazon Prime'], ['prime video', 'Amazon Prime'], ['audible', 'Audible'], ['icloud', 'iCloud+'],
  ['apple music', 'Apple Music'], ['apple tv', 'Apple TV+'], ['youtube', 'YouTube Premium'], ['google one', 'Google One'], ['google storage', 'Google One'], ['now tv', 'NOW'], ['nowtv', 'NOW'], ['paramount', 'Paramount+'],
  ['crunchyroll', 'Crunchyroll'], ['dazn', 'DAZN'], ['britbox', 'BritBox'], ['tidal', 'Tidal'], ['deezer', 'Deezer'], ['xbox', 'Xbox Game Pass'], ['playstation', 'PlayStation Plus'], ['ps plus', 'PlayStation Plus'],
  ['nintendo', 'Nintendo Switch Online'], ['adobe', 'Adobe'], ['microsoft 365', 'Microsoft 365'], ['office 365', 'Microsoft 365'], ['chatgpt', 'ChatGPT'], ['openai', 'ChatGPT'], ['claude', 'Claude'], ['anthropic', 'Claude'],
  ['duolingo', 'Duolingo'], ['headspace', 'Headspace'], ['strava', 'Strava'], ['puregym', 'PureGym'], ['gym group', 'The Gym Group'], ['david lloyd', 'David Lloyd'], ['nuffield', 'Nuffield Health'],
  ['giffgaff', 'giffgaff'], ['vodafone', 'Vodafone'], ['voxi', 'VOXI'], ['smarty', 'SMARTY'], ['lebara', 'Lebara'], ['tesco mobile', 'Tesco Mobile'], ['id mobile', 'iD Mobile'], ['virgin media', 'Virgin Media'],
  ['tv licen', 'TV Licence'], ['uber one', 'Uber One'], ['deliveroo plus', 'Deliveroo Plus'], ['patreon', 'Patreon'], ['twitch', 'Twitch'], ['discord', 'Discord Nitro'], ['canva', 'Canva'], ['notion', 'Notion'],
  ['grammarly', 'Grammarly'], ['dropbox', 'Dropbox'], ['hellofresh', 'HelloFresh'], ['gousto', 'Gousto'], ['quizlet', 'Quizlet'], ['chegg', 'Chegg']];
const subNorm = s => String(s || '').toLowerCase().replace(/\.(com|co\.uk|net|tv)\b/g, ' ').replace(/[^a-zа-яё0-9+ ]+/gi, ' ').replace(/\s+/g, ' ').trim();
function subKey(n) {
  const s = ' ' + subNorm(n) + ' ', k = SUBKNOWN.find(([w]) => s.includes(' ' + w));
  if (k) return { key: k[1].toLowerCase(), name: k[1], known: true };
  const w = subNorm(n).split(' ').filter(x => x.length > 1 && !/^\d+$/.test(x) && !['ltd', 'uk', 'the', 'payment', 'card', 'www', 'plc', 'limited', 'gb'].includes(x)).slice(0, 2);
  return w.length ? { key: w.join(' '), name: cap(w.join(' ')), known: false } : null;
}
function subSpots() {
  if (!S.money || !S.mtxLoaded) return [];
  const td = todayStr(), from = V.addDays(td, -125), groups = {}, no = M().subNo || {};
  const add = (n, p, d) => { const k = subKey(n); if (!k || !p || p <= 0) return; (groups[k.key] = groups[k.key] || { k, L: [] }).L.push({ p, d }); };
  for (const t of allTx()) if (t.k === 'out' && !t.s && t.d >= from && t.n) add(t.n, t.p, t.d);
  for (const c of S.caps || []) add(c.who, c.p, V.ymd(new Date(c.at)));
  const have = subList().map(s => (subKey(s.n) || {}).key).filter(Boolean), out = [];
  for (const { k, L } of Object.values(groups)) {
    if (no[k.key] || have.some(h => h === k.key || h.includes(k.key) || k.key.includes(h))) continue;
    L.sort((a, b) => a.d.localeCompare(b.d));
    const last = L[L.length - 1], same = L.filter(x => Math.abs(x.p - last.p) <= Math.max(100, last.p * 0.1));
    const gaps = same.slice(1).map((x, i) => dayDiff(same[i].d, x.d)).filter(g => g > 0);
    const monthly = gaps.length && gaps.every(g => g >= 26 && g <= 35), weekly = gaps.length >= 2 && gaps.every(g => g >= 6 && g <= 8);
    if (!monthly && !weekly && !(k.known && last.p < 10000)) continue;
    const cyc = weekly ? 'w' : 'm', step = cyc === 'w' ? 7 : null;
    let next = step ? V.addDays(last.d, 7) : addMonth(last.d);
    while (next < td) next = step ? V.addDays(next, 7) : addMonth(next);
    out.push({ key: k.key, n: k.name, p: last.p, cyc, next, last: last.d, n0: same.length, sure: monthly || weekly });
  }
  return out.sort((a, b) => b.sure - a.sure || b.n0 - a.n0 || b.last.localeCompare(a.last)).slice(0, 3);
}
function addMonth(d) {
  const [y, m, dd] = d.split('-').map(Number), ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1;
  return ny + '-' + V.pad(nm) + '-' + V.pad(Math.min(dd, V.dim(ny, nm)));
}
function subSpotCard() {
  const L = subSpots(); if (!L.length) return '';
  return `<div class="card sspot"><h2 class="ch">Looks like a subscription</h2><p class="note-s" style="margin-top:0">From what you’ve spent. Add it to see renewals coming and get a warning the day before.</p>` +
    L.map(x => `<div class="ssrow" data-key="${esc(x.key)}"><span class="cap" style="${tone(COLORS.peri)}">${lico('rep')}</span><span class="rt"><b translate="no">${esc(x.n)}</b>` +
      `<small>${gbp(x.p)} ${T2(CYC[x.cyc][1], x.cyc === 'w' ? 'в неделю' : 'в месяц')} · ${x.n0 > 1 ? T2('paid ' + plural(x.n0, 'time') + ', last ' + V.ddmm(x.last), 'платежей: ' + x.n0 + ', последний ' + V.ddmm(x.last)) : T2('paid ', 'оплачено ') + V.ddmm(x.last)}</small></span>` +
      `<span class="ss-b"><button class="btn" data-act="ss-no" data-v="${esc(x.key)}">Not one</button><button class="btn pri" data-act="ss-add" data-v="${esc(x.key)}">Add</button></span></div>`).join('') + '</div>';
}
function subSpotAdd(key) {
  const x = subSpots().find(s => s.key === key); if (!x) return;
  openSub(null); Object.assign(S.lsh, { n: x.n, amt: (x.p / 100).toFixed(2), cyc: x.cyc, next: x.next }); renderSheet();
}
function subSpotNo(key) { const x = subSpots().find(s => s.key === key); saveMoney({ subNo: { [key]: 1 } }); toast(T2((x ? x.n : 'It') + ' won’t be suggested again', (x ? x.n : 'Это') + ' больше не будет предлагаться'), () => saveMoney({ subNo: { [key]: null } })); }

/* ---------- phone time (OffScreen, Opal) ----------
   The phone app reads Android's own usage records ("Usage access"). Each day's totals are saved to your account
   so the laptop shows them too and the history keeps growing past the 7 days Android remembers:
     data/users/<uid>/phone/months/<YYYY-MM> { d:{ 'YYYY-MM-DD': { m: minutes, p: pickups, f:'HH:MM' first pickup,
       b: longest break (min), bf/bt:'HH:MM', h:[24 × minutes], a:[[app, minutes]…], at } } }
   Today is saved in full whenever Dingus is open; the 6 days before get their final totals from Android. */
Object.assign(S, { ptime: null, ptAt: 0, ptSig: '', phist: {}, phLoaded: false, phDay: null });
const PH = { months: null };
Object.assign(LP, { phone: 'M8 2.5h8a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2zM11 18.5h2' });
function phoneConnect(db, uid) {
  try { PH.months = db.doc('data/users/' + uid + '/phone').collection('months'); } catch (_) { return; }
  PH.months.onSnapshot(s => {
    const m = {}; for (const d of s.docs) { const x = d.data(); Object.assign(m, (x && x.d) || {}); }
    S.phist = m; S.phLoaded = true;
    if (S.view === 'home' || S.view === 'life') scheduleRender();
    if (S.ptime && S.ptime.allowed) phoneSave(S.ptime);
  }, () => {});
}
const phoneHasData = () => Object.keys(S.phist).some(d => (S.phist[d] || {}).m > 0);
async function phoneSync(force) {
  if (!inApp() || !areaOn('phone')) return;
  const wait = S.ptime && S.ptime.allowed ? 60000 : 3000;
  if (!force && Date.now() - S.ptAt < wait) return;
  S.ptAt = Date.now();
  try {
    const r = await nat('phoneTime'), T = (r && r.today) || {};
    const sig = JSON.stringify([r.allowed, Math.round((T.ms || 0) / 60000), T.pickups, T.first, (T.apps || []).map(a => a.pkg + Math.round(a.ms / 60000))]);
    S.ptime = r; if (r.allowed) phoneSave(r);
    if (sig !== S.ptSig) { S.ptSig = sig; scheduleRender(); }
  } catch (_) {}
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) phoneSync(true); });
const ptMin = ms => Math.round((ms || 0) / 60000);
function phToday(r) { // today's live reading in the saved shape
  const T = (r && r.today) || {}, big = T.longest >= 60000;
  return { m: ptMin(T.ms), p: T.pickups || 0, f: T.first ? hhmm(T.first) : null, b: big ? ptMin(T.longest) : 0, bf: big ? hhmm(T.longFrom) : null, bt: big ? hhmm(T.longTo) : null,
    h: (T.hours || []).map(ptMin), a: (T.apps || []).slice(0, 6).map(x => [String(x.n).slice(0, 40), ptMin(x.ms)]) };
}
function phoneSave(r) {
  if (!PH.months || !S.phLoaded || !r || !r.allowed) return;
  const td = todayStr(), out = {};
  for (const d of r.days || []) {
    if (!d.d || d.d >= td) continue;
    const m = ptMin(d.ms), had = S.phist[d.d] || {};
    if (had.m === m || (!m && !had.m)) continue;
    out[d.d] = had.f != null ? { m } : { m, p: d.pickups || 0 }; // a day saved in full keeps its unlock count
  }
  const now = phToday(r), had = S.phist[td];
  if (!had || had.m !== now.m || had.p !== now.p || JSON.stringify(had.a) !== JSON.stringify(now.a) && Date.now() - (had.at || 0) > 600000) out[td] = Object.assign(now, { at: Date.now() });
  const byM = {};
  for (const d in out) { (byM[d.slice(0, 7)] = byM[d.slice(0, 7)] || {})[d] = out[d]; S.phist[d] = Object.assign({}, S.phist[d], out[d]); }
  for (const ym in byM) mergeTo(PH.months.doc(ym), 'ph' + ym, { d: byM[ym] });
}
// Every day we know about: saved days, with this phone's live numbers on top
function phAll() {
  const H = {}; for (const d in S.phist) H[d] = Object.assign({}, S.phist[d]);
  const P = S.ptime;
  if (P && P.allowed) {
    const td = todayStr();
    for (const d of P.days || []) if (d.d && d.d < td) H[d.d] = Object.assign({}, H[d.d], { m: ptMin(d.ms) }, H[d.d] && H[d.d].f != null ? {} : { p: d.pickups || 0 });
    H[td] = Object.assign(phToday(P), { live: true, icons: ((P.today || {}).apps || []).map(x => x.icon || '') });
  }
  return H;
}
const phDates = H => Object.keys(H).filter(d => H[d].m > 0 || H[d].live).sort();
function phAvg(H, before) { // average of up to 7 days with use before a day
  const D = phDates(H).filter(d => d < before && H[d].m > 0).slice(-7).map(d => H[d].m);
  return D.length >= 2 ? Math.round(D.reduce((a, b) => a + b, 0) / D.length) : null;
}
function phWhen(d) { const td = todayStr(); return d === td ? T2('today', 'сегодня') : d === V.addDays(td, -1) ? T2('yesterday', 'вчера') : T2('on ', '') + shortDay(d); }
function phLatest(H) { const L = phDates(H); return L.length ? L[L.length - 1] : null; }
function phoneHead() {
  const H = phAll(), d = phLatest(H), x = d && H[d];
  return { h1: 'Phone time', sub: x ? hm(x.m) + ' ' + phWhen(d) + (x.p ? ' · ' + plural(x.p, 'pickup') : '') : 'How much you use your phone' };
}
function phoneTile(tile) {
  const P = S.ptime, H = phAll(), d = phLatest(H), x = d && H[d];
  if (inApp() && !P && !x) return tile('phone', '…', 'phone time today', 'Counting…');
  if (inApp() && P && !P.allowed && !x) return tile('phone', '–', 'phone time today', 'Tap to switch on Usage access');
  if (!x) return tile('phone', '–', 'phone time today', 'Switch it on in the phone app');
  const avg = phAvg(H, d), sub = plural(x.p || 0, 'pickup') + (avg ? ' · ' + (x.m <= avg ? T2('under your average', 'меньше среднего') : T2('over your average', 'больше среднего')) : '');
  return tile('phone', hm(x.m), d === todayStr() ? 'on your phone today' : T2('on your phone ' + phWhen(d), 'в телефоне ' + phWhen(d)), esc(sub));
}
function phSetupCard() {
  return `<div class="card ptset"><span class="cap" style="${tone(COLORS.rose)}">${lico('phone')}</span><h2>See how much you use your phone</h2>` +
    '<p>Screen time, how often you pick it up, your first pickup of the day and your longest break, plus which apps take the most time.</p>' +
    `<ol class="ptsteps">${T2('<li>Tap <b>Switch on</b>.</li><li>Find <b>Dingus</b> in the list and tap it.</li><li>Turn on <b>Allow permission</b> (some phones call it Permit usage access), then come back.</li>', '<li>Нажми <b>Включить</b>.</li><li>Найди <b>Dingus</b> в списке и нажми на него.</li><li>Включи доступ к истории использования и вернись сюда.</li>')}</ol>` +
    `<p class="note-s">${T2('Dingus reads Android’s own record of which apps were open and when. Each day’s totals are saved to your Dingus account, so you can see them on your laptop too. Nobody else can see them.', 'Dingus читает собственную запись Android о том, какие приложения и когда были открыты. Итоги за день сохраняются в твоём аккаунте Dingus, чтобы видеть их и на ноутбуке. Больше их никто не видит.')}</p>` +
    '<div class="row2"><button class="btn pri" data-act="pt-allow">Switch on</button><button class="btn" data-act="pt-hide">Hide Phone time</button></div>' +
    `<div class="ptrs"><b>${T2('Does Android say “Controlled by Restricted Setting”?', 'Android пишет «Управляется ограниченной настройкой»?')}</b>` +
    `<p>${T2('Android blocks this for apps installed from a file until you allow it once. Tap <b>Open Dingus app info</b>, tap <b>⋮</b> in the top right, choose <b>Allow restricted settings</b> and confirm. Then tap <b>Switch on</b> again.', 'Android блокирует это для приложений, установленных из файла, пока ты один раз не разрешишь. Нажми <b>Открыть сведения о Dingus</b>, затем <b>⋮</b> вверху справа, выбери <b>Разрешить ограниченные настройки</b> и подтверди. Потом снова нажми <b>Включить</b>.')}</p>` +
    `<button class="btn" data-act="pt-info">${T2('Open Dingus app info', 'Открыть сведения о Dingus')}</button></div></div>`;
}
function phBars(H, days, lab) { // a bar per day; empty days stay as stubs
  const td = todayStr(), mx = Math.max(30, ...days.map(d => (H[d] || {}).m || 0)), wide = days.length > 10;
  return `<div class="ptweek${wide ? ' pt30' : ''}">${days.map(d => { const m = (H[d] || {}).m || 0;
    return `<button class="${d === td ? 'td' : ''}${d === S.phDay ? ' sel' : ''}" data-act="pt-day" data-v="${d}" aria-label="${esc(shortDay(d) + ': ' + (m ? hm(m) : '–'))}">${wide ? '' : `<em class="num">${m ? hm(m) : ''}</em>`}<i style="height:${Math.max(3, Math.round(m / mx * (wide ? 64 : 76)))}px"></i><span>${lab(d, days.indexOf(d))}</span></button>`; }).join('')}</div>`;
}
function phoneHTML() {
  const P = S.ptime, H = phAll(), dates = phDates(H), td = todayStr();
  if (inApp() && !P && !dates.length) return `<div class="card"><p class="muted ldrow">${LOADER}Counting your phone time…</p></div>`;
  let h = inApp() && P && !P.allowed ? phSetupCard() : '';
  if (!dates.length) return h || '<div class="card"><p class="muted">Phone time comes from the Dingus phone app. Switch it on there and it shows here too.</p></div>';
  const d = S.phDay && H[S.phDay] ? S.phDay : dates[dates.length - 1], x = H[d], i = dates.indexOf(d), avg = phAvg(H, d), n = new Date();
  h += `<div class="fdnav"><button class="ib" data-act="pt-day" data-v="${dates[i - 1] || ''}" aria-label="Day before"${i > 0 ? '' : ' disabled'}>${I.left}</button><b>${d === td ? 'Today' : d === V.addDays(td, -1) ? 'Yesterday' : V.fmtDay(d)}</b>` +
    `<button class="ib" data-act="pt-day" data-v="${dates[i + 1] || ''}" aria-label="Day after"${i < dates.length - 1 ? '' : ' disabled'}>${I.chev}</button></div>`;
  const synced = !x.live && x.at && d === td ? `<p class="pt-sync">${T2('Synced from your phone at ' + hhmm(x.at), 'Обновлено с телефона в ' + hhmm(x.at))}</p>` : '';
  h += `<div class="card pthero"><span class="mh-l">${d === td ? 'On your phone today' : T2('On your phone ' + phWhen(d), 'В телефоне ' + phWhen(d))}</span><b class="mh-n num">${hm(x.m)}</b>` +
    `<p>${avg == null ? 'Your daily average shows here after a couple of days.' : x.m <= avg ? T2(hm(avg - x.m) + ' less than your daily average of ' + hm(avg) + (d === td ? ' so far.' : '.'), (d === td ? 'Пока на ' : 'На ') + hm(avg - x.m) + ' меньше, чем обычно (в среднем ' + hm(avg) + ' в день).') : T2(hm(x.m - avg) + ' more than your daily average of ' + hm(avg) + '.', 'На ' + hm(x.m - avg) + ' больше, чем обычно (в среднем ' + hm(avg) + ' в день).')}</p>${synced}</div>`;
  h += `<div class="ptstats"><div><b class="num">${x.p != null ? x.p : '–'}</b><span>pickups</span></div><div><b class="num">${x.f || '–'}</b><span>first pickup</span></div>` +
    `<div><b class="num">${x.b ? hm(x.b) : '–'}</b><span>longest break</span>${x.b && x.bf ? `<small class="num">${x.bf}–${x.bt}</small>` : ''}</div></div>`;
  if (x.h && x.h.length) { const mx = Math.max(10, ...x.h), nowH = d === td ? n.getHours() : 24;
    h += `<div class="card"><h2 class="ch">Through the day</h2><div class="pthours" role="img" aria-label="Minutes of phone use in each hour">${x.h.map((v, k) => `<i class="${k === nowH ? 'ph-now' : k > nowH ? 'ph-fut' : ''}" style="height:${Math.max(2, Math.round(v / mx * 64))}px" title="${V.pad(k)}:00 · ${hm(v)}"></i>`).join('')}</div>` +
      '<div class="pth-ax"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div></div>'; }
  if (x.a) { const A = x.a, amx = Math.max(1, ...A.map(a => a[1]));
    h += `<div class="card"><h2 class="ch">${d === td ? 'Most used today' : T2('Most used', 'Больше всего')}</h2>${A.length ? A.map((a, k) => { const ic = x.icons && x.icons[k];
      return `<div class="ptapp">${ic ? `<img src="${ic}" alt="">` : `<span class="cap pa-l">${esc(String(a[0]).slice(0, 1).toUpperCase())}</span>`}<span class="pa-t"><span class="pa-n"><b translate="no">${esc(a[0])}</b><span class="num">${hm(a[1])}</span></span><i class="pa-bar"><i style="width:${Math.round(a[1] / amx * 100)}%"></i></i></span></div>`; }).join('') : '<p class="muted">No app has had more than a minute yet today.</p>'}</div>`; }
  const L7 = Array.from({ length: 7 }, (_, k) => V.addDays(td, k - 6)), a7 = phAvg(H, V.addDays(td, 1));
  h += `<div class="card"><h2 class="ch">Last 7 days${a7 != null ? `<span class="cn">${T2(hm(a7) + ' a day on average', 'в среднем ' + hm(a7) + ' в день')}</span>` : ''}</h2>${phBars(H, L7, k => V.DAY_SHORT[V.weekday(k)].slice(0, 2))}</div>`;
  if (dates[0] < L7[0]) { // more than a week saved: the last 30 days, and week by week
    const L30 = Array.from({ length: 30 }, (_, k) => V.addDays(td, k - 29)), got = L30.filter(k => (H[k] || {}).m > 0), a30 = got.length ? Math.round(got.reduce((s2, k) => s2 + H[k].m, 0) / got.length) : 0;
    h += `<div class="card"><h2 class="ch">Last 30 days<span class="cn">${T2(hm(a30) + ' a day on average', 'в среднем ' + hm(a30) + ' в день')}</span></h2>${phBars(H, L30, (k, j) => (29 - j) % 7 === 0 ? V.ddmm(k) : '')}</div>`;
    const weeks = []; for (let w = V.mondayOf(td), k = 0; k < 12; k++, w = V.addDays(w, -7)) { const ds = Array.from({ length: 7 }, (_, j) => V.addDays(w, j)).filter(q => (H[q] || {}).m > 0); if (ds.length) weeks.push([w, Math.round(ds.reduce((s2, q) => s2 + H[q].m, 0) / ds.length)]); }
    if (weeks.length > 1) { const wm = Math.max(...weeks.map(q => q[1]));
      h += `<div class="card"><h2 class="ch">Week by week<span class="cn">${T2('average a day', 'в среднем в день')}</span></h2>${weeks.map(([w, m], k) => `<div class="ptwk"><span>${k === 0 ? T2('This week', 'Эта неделя') : k === 1 && w === V.addDays(V.mondayOf(td), -7) ? T2('Last week', 'Прошлая неделя') : T2('w/c ', 'с ') + V.ddmm(w)}</span><i class="pa-bar"><i style="width:${Math.round(m / wm * 100)}%"></i></i><b class="num">${hm(m)}</b></div>`).join('')}</div>`; }
  }
  return h + `<p class="note-s ptnote">${T2('Counted by Android from when apps were open. Saved to your account, so it shows on your laptop too.', 'Считает Android по времени, когда были открыты приложения. Сохраняется в твоём аккаунте, поэтому видно и на ноутбуке.')}${inApp() ? ' <button class="lnk" data-act="pt-allow">Usage access settings</button>' : ''}</p>`;
}

/* ---------- this round's taps, typing, Back and after each redraw ---------- */
function extraAct(act, b, v) {
  switch (act) {
    case 'sw': { const r = b.closest('.row'); if (r) swApply(r.dataset.id, r.dataset.date || null, v); break; }
    case 'shop': shopTap(v); break;
    case 'shop-tab': S.shopTab = v; render(); break;
    case 'grow-ok': growClose(); break;
    case 'wr-skip': if (S.wr) { S.wr.prep = 0; S.wr.reveal = 1; renderSheet(); } break;
    case 'ss-add': subSpotAdd(v); break;
    case 'ss-no': subSpotNo(v); break;
    case 'pt-allow': nat('openSettings', { what: 'usage' }).catch(() => {}); S.ptAt = 0; break;
    case 'pt-day': if (v) { S.phDay = v; render(); } break;
    case 'pt-info': nat('openSettings', { what: 'app' }).catch(() => {}); S.ptAt = 0; break;
    case 'pt-hide': S.settings.areas = Object.assign({}, S.settings.areas, { phone: false }); saveSettings(); lifeGo(null); break;
    default: return foodAct(act, b, v);
  }
  return true;
}
function extraInput(e) { return foodInput(e); }
function extraChange(e) { return foodChange(e); }
function extraBack() {
  if (growClose()) return true;
  const r = document.querySelector('main .row.sw'); if (r) { swClose(r); return true; }
  return foodBack();
}
function extraAfter() {
  catColour();
  try { petGrowCheck(); } catch (_) {}
  if (S.view === 'home' || (S.view === 'life' && (!S.life || S.life === 'phone'))) phoneSync(S.life === 'phone' && S.ptime && !S.ptime.allowed && Date.now() - S.ptAt > 1500);
  swHint();
}

/* =====================================================================================================
   FOOD: calories and water (FatSecret, Cal AI, MyFitnessPal), kept simple.
   A daily calorie goal (worked out with the Mifflin-St Jeor formula, or typed in), four meals, a built-in list of
   everyday UK foods, your recent foods for one-tap logging, quick add, an online search of Open Food Facts
   (a barcode is scanned or typed: see scan.js), and glasses of water.
   Data, under data/users/<uid>/ (never shared):
     food                { goal:{kcal,p,c,f,glasses,glass,calc:{sex,age,h,w,act,aim}}, recent:{key:{n,por,kcal,p,c,f,k,t}}, codes: see scan.js }
     food/months/<YYYY-MM> { d:{ 'YYYY-MM-DD': { e:{id:{m:'b'|'l'|'d'|'s', n, por, q, kcal, p, c, f, at, g: grams, ml: g is millilitres}}, w: ml } } }
   ===================================================================================================== */
Object.assign(S, { food: null, fdays: {}, fdLoaded: false, fday: null, fadd: null, fed: null, fg: null });
const FS = { food: null, months: null };
Object.assign(LP, {
  food: 'M7 3v7.5a2 2 0 0 0 4 0V3M9 12.5V21M17 21V3c-2.2 1.2-3.5 4.2-3.5 8.2 0 2 1.5 3.3 3.5 3.3',
  drop: 'M12 3.2s6 6.4 6 10.9a6 6 0 0 1-12 0c0-4.5 6-10.9 6-10.9z',
  scan: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 8v8M11 8v8M14 8v8M17 8v8',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3.5 9h17M3.5 15h17M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z',
});
const MEALS = [['b', 'Breakfast'], ['l', 'Lunch'], ['d', 'Dinner'], ['s', 'Snacks']];
const mealName = k => (MEALS.find(m => m[0] === k) || MEALS[3])[1];
const MEALTO = { b: ['breakfast', 'в завтрак', 'завтрак'], l: ['lunch', 'в обед', 'обед'], d: ['dinner', 'в ужин', 'ужин'], s: ['snacks', 'в перекусы', 'перекус'] };
const addTo = k => T2('Add to ' + MEALTO[k][0], 'Добавить ' + MEALTO[k][1]);
const KC = () => T2('kcal', 'ккал'), GR = () => T2('g', 'г');
function mealNow() { const h = new Date().getHours() + new Date().getMinutes() / 60; return h >= 4 && h < 11 ? 'b' : h < 15 ? 'l' : h < 17 ? 's' : h < 22 ? 'd' : 's'; }

// Everyday foods: [English, Russian, portion, portion in Russian, kcal, protein g, carbs g, fat g]. Typical values for the
// portion shown (from UK food tables and common packs); the label on the pack is always more exact.
const FOODS = [
  ['Porridge with water', 'Овсянка на воде', '40g oats', '40 г овсянки', 150, 4.4, 24, 3.2],
  ['Porridge with semi-skimmed milk', 'Овсянка на молоке', '40g oats, 200ml milk', '40 г овсянки, 200 мл молока', 244, 11.4, 33, 6.8],
  ['Weetabix', 'Weetabix', '2 biscuits', '2 штуки', 136, 4.5, 26, 0.8],
  ['Cornflakes', 'Кукурузные хлопья', '30g bowl', '30 г', 113, 2.1, 25, 0.3],
  ['Granola', 'Гранола', '45g bowl', '45 г', 200, 4.5, 28, 7.5],
  ['White bread', 'Белый хлеб', '1 slice', '1 ломтик', 94, 3.4, 18, 0.8],
  ['Wholemeal bread', 'Цельнозерновой хлеб', '1 slice', '1 ломтик', 88, 4, 15, 1],
  ['Bagel', 'Бейгл', '1 plain', '1 штука', 230, 9, 45, 1.5],
  ['Butter', 'Сливочное масло', 'thin spread, 7g', 'тонкий слой, 7 г', 52, 0, 0, 5.8],
  ['Peanut butter', 'Арахисовая паста', '1 tbsp, 15g', '1 ст. л., 15 г', 94, 3.8, 2, 7.7],
  ['Jam', 'Джем', '1 tsp, 15g', '1 ч. л., 15 г', 39, 0, 9.6, 0],
  ['Egg, boiled or poached', 'Яйцо варёное', '1 large', '1 крупное', 78, 6.3, 0.6, 5.3],
  ['Egg, fried', 'Яичница из 1 яйца', '1 large', '1 крупное', 90, 6.3, 0.4, 7],
  ['Scrambled eggs', 'Омлет-болтунья', '2 eggs', '2 яйца', 200, 13, 1.5, 15],
  ['Omelette with cheese', 'Омлет с сыром', '2 eggs, 20g cheese', '2 яйца, 20 г сыра', 265, 18, 1, 21],
  ['Bacon, grilled', 'Бекон', '2 rashers', '2 ломтика', 144, 12, 0, 10.5],
  ['Sausage, pork', 'Колбаска свиная', '1 sausage', '1 штука', 120, 6, 4, 9],
  ['Baked beans', 'Фасоль в томате', 'half a 415g tin', 'полбанки (207 г)', 164, 9.7, 26, 0.6],
  ['Beans on toast', 'Фасоль на тостах', '2 slices, half a tin', '2 тоста, полбанки', 404, 16.5, 62, 8],
  ['Cheese toastie', 'Тост с сыром', '2 slices, 40g cheese', '2 ломтика, 40 г сыра', 406, 17, 36, 22],
  ['Croissant', 'Круассан', '1 croissant', '1 штука', 250, 5, 26, 14],
  ['Banana', 'Банан', '1 medium', '1 средний', 105, 1.3, 27, 0.4],
  ['Apple', 'Яблоко', '1 medium', '1 среднее', 75, 0.4, 20, 0.3],
  ['Orange', 'Апельсин', '1 medium', '1 средний', 62, 1.2, 15, 0.2],
  ['Grapes', 'Виноград', 'handful, 80g', 'горсть, 80 г', 53, 0.5, 14, 0.1],
  ['Strawberries', 'Клубника', '80g', '80 г', 26, 0.6, 6, 0.2],
  ['Blueberries', 'Черника', '80g', '80 г', 46, 0.6, 11, 0.3],
  ['Greek yogurt, 0% fat', 'Греческий йогурт 0%', '150g', '150 г', 81, 15.5, 4.5, 0.3],
  ['Fruit yogurt', 'Фруктовый йогурт', '1 pot, 120g', '1 баночка, 120 г', 110, 5, 17, 2.5],
  ['Semi-skimmed milk', 'Молоко 1,7%', '200ml glass', 'стакан 200 мл', 94, 7, 9.4, 3.4],
  ['Orange juice', 'Апельсиновый сок', '150ml glass', 'стакан 150 мл', 65, 1, 15, 0],
  ['Tea or coffee with milk', 'Чай или кофе с молоком', '1 mug', '1 кружка', 15, 1, 1.5, 0.5],
  ['Sugar', 'Сахар', '1 tsp', '1 ч. л.', 16, 0, 4, 0],
  ['Latte', 'Латте', 'medium, semi-skimmed', 'средний', 150, 10, 15, 5.5],
  ['Cappuccino', 'Капучино', 'medium', 'средний', 110, 7, 10, 4],
  ['Hot chocolate', 'Горячий шоколад', '1 mug, with milk', '1 кружка, на молоке', 200, 8, 28, 6],
  ['Sandwich, chicken salad', 'Сэндвич с курицей', 'shop-bought', 'из магазина', 330, 23, 36, 10],
  ['Sandwich, egg mayo', 'Сэндвич с яйцом и майонезом', 'shop-bought', 'из магазина', 350, 14, 33, 17],
  ['Sandwich, tuna mayo', 'Сэндвич с тунцом', 'shop-bought', 'из магазина', 380, 20, 36, 16],
  ['Sandwich, cheese and pickle', 'Сэндвич с сыром', 'shop-bought', 'из магазина', 450, 18, 44, 21],
  ['Wrap, chicken', 'Ролл с курицей', 'shop-bought', 'из магазина', 420, 25, 45, 14],
  ['Crisps', 'Чипсы', '25g bag', 'пачка 25 г', 131, 1.5, 13, 8],
  ['Milk chocolate bar', 'Молочный шоколад', '45g bar', 'плитка 45 г', 240, 3.4, 26, 13.4],
  ['Chocolate wafer bar', 'Вафельный батончик', '4 fingers', '4 палочки', 213, 2.7, 26, 11],
  ['Dark chocolate', 'Тёмный шоколад', '2 squares, 20g', '2 дольки, 20 г', 120, 1.6, 9, 8.4],
  ['Cereal bar', 'Злаковый батончик', '1 bar', '1 батончик', 120, 2, 20, 4],
  ['Protein bar', 'Протеиновый батончик', '1 bar, 60g', '1 батончик, 60 г', 220, 20, 20, 7],
  ['Biscuit, digestive', 'Печенье овсяное', '1 biscuit', '1 штука', 71, 1, 9.5, 3.2],
  ['Biscuit, chocolate digestive', 'Печенье в шоколаде', '1 biscuit', '1 штука', 84, 1, 10.5, 4],
  ['Cookie, large', 'Большое печенье', '1 cookie', '1 штука', 280, 3.5, 36, 13],
  ['Muffin', 'Маффин', '1 large', '1 большой', 400, 5, 50, 20],
  ['Doughnut', 'Пончик', '1 doughnut', '1 штука', 250, 4, 33, 11],
  ['Cake', 'Торт', '1 slice', '1 кусок', 300, 3.5, 40, 14],
  ['Ice cream', 'Мороженое', '2 scoops', '2 шарика', 200, 3.5, 24, 10],
  ['Almonds', 'Миндаль', 'handful, 30g', 'горсть, 30 г', 180, 6.3, 2, 16],
  ['Peanuts', 'Арахис', 'handful, 30g', 'горсть, 30 г', 178, 7.5, 3, 15],
  ['Rice cakes', 'Рисовые хлебцы', '2 cakes', '2 штуки', 60, 1.3, 12.5, 0.4],
  ['Hummus', 'Хумус', '2 tbsp, 50g', '2 ст. л., 50 г', 150, 3.6, 6, 12],
  ['Avocado', 'Авокадо', 'half', 'половина', 110, 1.4, 6, 10],
  ['Cheddar cheese', 'Сыр чеддер', '30g', '30 г', 125, 7.6, 0, 10.4],
  ['Jacket potato', 'Печёный картофель', '1 medium, 200g', '1 средний, 200 г', 185, 5, 42, 0.2],
  ['Tuna', 'Тунец', '1 tin, drained', '1 банка', 120, 27, 0, 1],
  ['Pasta', 'Макароны', '75g dry, cooked', '75 г сухих', 265, 9.5, 53, 1.4],
  ['Rice', 'Рис', '75g dry, cooked', '75 г сухого', 265, 6, 58, 0.7],
  ['Microwave rice', 'Рис быстрого приготовления', 'half a pouch, 125g', 'полпакета, 125 г', 185, 4, 39, 2],
  ['Instant noodle pot', 'Лапша быстрого приготовления', '1 pot', '1 стаканчик', 385, 9, 55, 14],
  ['Instant noodles', 'Лапша в пакете', '1 packet', '1 пачка', 400, 9, 55, 16],
  ['Spaghetti bolognese', 'Спагетти болоньезе', '1 plate', '1 тарелка', 550, 30, 65, 18],
  ['Chilli con carne with rice', 'Чили кон карне с рисом', '1 plate', '1 тарелка', 600, 35, 70, 18],
  ['Chicken stir fry with noodles', 'Курица с лапшой вок', '1 plate', '1 тарелка', 550, 35, 60, 16],
  ['Chicken fajitas', 'Фахитос с курицей', '2 wraps', '2 лепёшки', 600, 40, 60, 18],
  ['Roast dinner', 'Воскресный обед (жаркое)', '1 plate', '1 тарелка', 750, 40, 70, 30],
  ['Lasagne, ready meal', 'Лазанья (готовая)', '400g', '400 г', 540, 28, 50, 24],
  ['Macaroni cheese, ready meal', 'Макароны с сыром (готовые)', '400g', '400 г', 600, 24, 64, 26],
  ['Chicken tikka masala with rice', 'Курица тикка масала с рисом', 'ready meal, 400g', 'готовое, 400 г', 600, 30, 70, 20],
  ['Chicken breast', 'Куриная грудка', '1 cooked, 140g', '1 штука, 140 г', 230, 43, 0, 5],
  ['Salmon fillet', 'Филе лосося', '1 baked, 120g', '1 штука, 120 г', 245, 26, 0, 15.5],
  ['Beef mince, 5% fat', 'Говяжий фарш 5%', '125g', '125 г', 155, 26, 0, 6],
  ['Tofu', 'Тофу', '100g', '100 г', 120, 13, 2, 7],
  ['Lentils', 'Чечевица', '100g cooked', '100 г варёной', 116, 9, 20, 0.4],
  ['Chickpeas', 'Нут', 'half a tin, drained', 'полбанки', 145, 8, 18, 3],
  ['Falafel', 'Фалафель', '3 pieces', '3 штуки', 200, 8, 18, 11],
  ['Soup', 'Суп', 'half a tin, 200g', 'полбанки, 200 г', 115, 2, 14, 5.5],
  ['Side salad', 'Салат', '1 bowl', '1 миска', 20, 1, 3, 0.2],
  ['Broccoli', 'Брокколи', '80g', '80 г', 27, 3, 2, 0.5],
  ['Carrots', 'Морковь', '80g', '80 г', 26, 0.5, 6, 0.2],
  ['Peas', 'Горошек', '80g', '80 г', 56, 4.5, 8, 1],
  ['Sweetcorn', 'Кукуруза', '80g', '80 г', 66, 2.3, 12, 1],
  ['Pizza, takeaway', 'Пицца (доставка)', '1 large slice', '1 большой кусок', 280, 12, 32, 11],
  ['Pizza, frozen', 'Пицца замороженная', 'half a pizza', 'половина', 380, 16, 45, 14],
  ['Burger, fast food', 'Бургер', '1 double burger', '1 двойной', 500, 26, 43, 25],
  ['Fries', 'Картофель фри', 'medium', 'средняя порция', 340, 4, 43, 16],
  ['Chicken nuggets', 'Куриные наггетсы', '6 nuggets', '6 штук', 260, 15, 17, 14],
  ['Oven chips', 'Картофель фри из духовки', '150g', '150 г', 240, 4, 37, 8],
  ['Fish and chips', 'Рыба с картошкой фри', 'chip shop', 'порция', 950, 40, 100, 45],
  ['Sausage roll', 'Сосиска в тесте', '1 roll', '1 штука', 330, 8, 24, 22],
  ['Sushi', 'Суши', 'pack of 8', 'набор из 8', 330, 11, 60, 4],
  ['Tortilla wrap', 'Тортилья', '1 wrap', '1 лепёшка', 190, 5, 32, 4],
  ['Cola', 'Кола', '330ml can', 'банка 330 мл', 139, 0, 35, 0],
  ['Diet cola', 'Кола без сахара', '330ml can', 'банка 330 мл', 1, 0, 0, 0],
  ['Energy drink', 'Энергетик', '500ml can', 'банка 500 мл', 230, 0, 55, 0],
  ['Energy drink, sugar-free', 'Энергетик без сахара', '500ml can', 'банка 500 мл', 10, 0, 1, 0],
  ['Smoothie', 'Смузи', '250ml bottle', 'бутылка 250 мл', 130, 1.5, 30, 0.3],
  ['Protein shake', 'Протеиновый коктейль', '1 scoop with water', '1 мерная ложка на воде', 120, 24, 3, 1.5],
  ['Beer or lager', 'Пиво', '1 pint, 4%', '1 пинта, 4%', 180, 1.5, 13, 0],
  ['Cider', 'Сидр', '1 pint', '1 пинта', 210, 0, 24, 0],
  ['Wine', 'Вино', '175ml glass', 'бокал 175 мл', 160, 0, 4.5, 0],
  ['Spirit', 'Крепкий алкоголь', 'single, 25ml', 'порция 25 мл', 55, 0, 0, 0],
];
const POPULAR = ['Porridge with semi-skimmed milk', 'Banana', 'Sandwich, chicken salad', 'Crisps', 'Pasta', 'Chicken breast', 'Latte', 'Apple', 'Spaghetti bolognese', 'Milk chocolate bar'];
const fRu = () => typeof RUON !== 'undefined' && RUON;
const fnm = x => fRu() ? x[1] : x[0], fpor = x => fRu() ? x[3] : x[2];
const fFromList = x => ({ n: fnm(x), por: fpor(x), kcal: x[4], p: x[5], c: x[6], f: x[7], en: x[0] });

/* ---------- connecting and saving ---------- */
function foodConnect(db, uid) {
  try { FS.food = db.doc('data/users/' + uid + '/food'); FS.months = FS.food.collection('months'); } catch (_) { return; }
  const redraw = () => { if (S.view === 'life' || S.view === 'home') scheduleRender(); if (S.sheet === 'fadd' || S.sheet === 'fgoal') renderSheet(); };
  FS.food.onSnapshot(s => { const x = s.data() || {}; S.food = { goal: x.goal || null, recent: x.recent || {}, codes: x.codes || {} }; redraw(); }, () => {});
  FS.months.onSnapshot(s => { const m = {}; for (const d of s.docs) { const x = d.data(); Object.assign(m, (x && x.d) || {}); } S.fdays = m; S.fdLoaded = true; redraw(); }, () => {});
}
function saveFood(part) { S.food = deep(S.food || { goal: null, recent: {} }, part); mergeTo(FS.food, 'food', part); scheduleRender(); }
function saveDay(d, part) {
  S.fdays = Object.assign({}, S.fdays, { [d]: deep(S.fdays[d] || {}, part) });
  if (FS.months) mergeTo(FS.months.doc(d.slice(0, 7)), 'fm' + d.slice(0, 7), { d: { [d]: part } });
  scheduleRender();
}
const fEntries = d => kept((S.fdays[d] || {}).e).map(([id, e]) => Object.assign({}, e, { id })).sort((a, b) => (a.at || 0) - (b.at || 0));
const fWater = d => (S.fdays[d] || {}).w || 0;
function fTot(d) {
  const t = { kcal: 0, p: 0, c: 0, f: 0 };
  for (const e of fEntries(d)) { t.kcal += e.kcal || 0; t.p += e.p || 0; t.c += e.c || 0; t.f += e.f || 0; }
  t.kcal = Math.round(t.kcal); return t;
}
function fGoal() {
  const g = (S.food && S.food.goal) || {}, kcal = g.kcal || 0;
  return { kcal, p: g.p || Math.round(kcal * 0.2 / 4), c: g.c || Math.round(kcal * 0.5 / 4), f: g.f || Math.round(kcal * 0.3 / 9), glasses: g.glasses || 8, glass: g.glass || 250, calc: g.calc || null };
}
const r1 = v => Math.round(v * 10) / 10;
const kc = n => Math.round(n).toLocaleString('en-GB');
function logFood(d, m, x, q) {
  const id = newId(), e = { m, n: String(x.n).slice(0, 80), por: String(x.por || '').slice(0, 60), q, kcal: Math.round(x.kcal * q), p: r1((x.p || 0) * q), c: r1((x.c || 0) * q), f: r1((x.f || 0) * q), at: Date.now() };
  if (x.per100) { e.g = Math.round(q * 1000) / 10; if (x.ml) e.ml = true; }
  saveDay(d, { e: { [id]: e } });
  const key = skey(x.n + ' ' + (x.por || '')).slice(0, 90), was = ((S.food && S.food.recent) || {})[key];
  const r = { n: x.n, por: x.por || '', kcal: x.kcal, p: x.p || 0, c: x.c || 0, f: x.f || 0, per100: !!x.per100, sv: x.sv || 0, k: ((was && was.k) || 0) + 1, t: Date.now() };
  if (x.ml) r.ml = true; if (x.pk) r.pk = x.pk; if (x.bc) { r.bc = x.bc; r.own = !!x.own; }
  saveFood(Object.assign({ recent: { [key]: r } }, x.bc ? { codes: scKeep(x) } : {}));
  haptic('light');
  return id;
}
function dropEntry(d, id) { const e = (S.fdays[d] || {}).e || {}, old = e[id]; if (!old) return; saveDay(d, { e: { [id]: null } }); toast(T2('Removed ', 'Удалено: ') + old.n, () => saveDay(d, { e: { [id]: old } })); }

/* ---------- the Food page ---------- */
function foodDay() { const td = todayStr(); return S.fday && S.fday <= td ? S.fday : td; }
function foodHead() {
  const d = foodDay(), T = fTot(d), G = fGoal();
  const when = d === todayStr() ? T2(' today', ' сегодня') : T2(' on ', ' · ') + shortDay(d);
  return { h1: 'Food', sub: !S.food ? 'Calories and water' : G.kcal ? (T.kcal <= G.kcal ? T2(kc(G.kcal - T.kcal) + ' kcal left', 'Осталось ' + kc(G.kcal - T.kcal) + ' ккал') : T2(kc(T.kcal - G.kcal) + ' kcal over', 'Больше нормы на ' + kc(T.kcal - G.kcal) + ' ккал')) + when : kc(T.kcal) + ' ' + KC() + when };
}
function foodTile(tile) {
  const td = todayStr(), T = fTot(td), G = fGoal(), gl = Math.floor(fWater(td) / G.glass);
  if (!S.food) return tile('food', '…', 'kcal today', 'Loading…');
  const water = T2('Water ' + gl + ' of ' + G.glasses + ' glasses', 'Вода: ' + gl + ' из ' + G.glasses + ' стаканов');
  if (!G.kcal) return tile('food', kc(T.kcal), 'kcal eaten today', esc(T.kcal ? water : 'Tap to set a daily goal'));
  return tile('food', T.kcal <= G.kcal ? kc(G.kcal - T.kcal) : kc(T.kcal - G.kcal), T.kcal <= G.kcal ? 'kcal left today' : 'kcal over today', esc(kc(T.kcal) + T2(' eaten · ', ' съедено · ') + water));
}
function foodRing(T, G) {
  const R = 54, C = 2 * Math.PI * R, fr = G.kcal ? Math.min(1, T.kcal / G.kcal) : 0, over = G.kcal && T.kcal > G.kcal;
  return `<svg class="fring${over ? ' over' : ''}" viewBox="0 0 128 128" aria-hidden="true"><circle cx="64" cy="64" r="${R}" class="fr-bg"/>` +
    (fr > 0 ? `<circle cx="64" cy="64" r="${R}" class="fr-fg" stroke-dasharray="${(C * fr).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 64 64)"/>` : '') + '</svg>';
}
function macroBar(l, v, g, col) {
  return `<div class="fmac" style="--mc:${col}"><span class="fm-l">${l}</span><i class="fm-bar"><i style="width:${g ? Math.min(100, Math.round(v / g * 100)) : 0}%"></i></i><span class="fm-v num">${Math.round(v)}${g ? ' / ' + g : ''} ${GR()}</span></div>`;
}
function foodHTML() {
  if (!S.food) return `<div class="card"><p class="muted ldrow">${LOADER}Loading your food diary…</p></div>`;
  const d = foodDay(), td = todayStr(), T = fTot(d), G = fGoal(), E = fEntries(d);
  let h = `<div class="fdnav"><button class="ib" data-act="fd-nav" data-v="-1" aria-label="Day before">${I.left}</button><b>${d === td ? 'Today' : d === V.addDays(td, -1) ? 'Yesterday' : V.fmtDay(d)}</b>` +
    `<button class="ib" data-act="fd-nav" data-v="1" aria-label="Day after"${d >= td ? ' disabled' : ''}>${I.chev}</button></div>`;
  if (!G.kcal) h += `<div class="card fsetup"><span class="cap" style="${tone(COLORS.sage)}">${lico('food')}</span><h2>Set a daily calorie goal</h2>` +
    '<p>Dingus can work it out from your height, weight, age and how active you are, or you can type your own number.</p>' +
    `<div class="row2"><button class="btn pri" data-act="fg-open" data-v="calc">Work it out</button><button class="btn" data-act="fg-open" data-v="manual">Type a number</button></div>` +
    (T.kcal ? `<p class="note-s">${T2(`So far ${d === td ? 'today' : 'that day'}: ${kc(T.kcal)} kcal.`, `${d === td ? 'Сегодня' : 'В тот день'} пока ${kc(T.kcal)} ккал.`)}</p>` : '') + '</div>';
  else {
    const left = G.kcal - T.kcal;
    h += `<div class="card fhero"><div class="fh-ring">${foodRing(T, G)}<span class="fh-c"><b class="num">${kc(Math.abs(left))}</b><small>${left >= 0 ? 'kcal left' : 'kcal over'}</small></span></div>` +
      `<div class="fh-t"><p class="fh-sum"><span><b class="num">${kc(T.kcal)}</b> eaten</span><span><b class="num">${kc(G.kcal)}</b> goal</span></p>` +
      macroBar('Protein', T.p, G.p, '#FF8F5C') + macroBar('Carbs', T.c, G.c, '#FFD35C') + macroBar('Fat', T.f, G.f, '#5EC4FF') + '</div></div>';
  }
  h += waterCard(d, G);
  h += scPageBtn() + '<div class="card fmeals">' + MEALS.map(([k, l]) => {
    const L = E.filter(e => (e.m || 's') === k), sum = L.reduce((a, e) => a + (e.kcal || 0), 0);
    return `<div class="fmeal"><div class="fm-h"><h3>${l}</h3>${L.length ? `<span class="num">${kc(sum)} ${KC()}</span>` : ''}<button class="ib fm-add" data-act="f-add" data-v="${k}" aria-label="${addTo(k)}">${lico('plus')}</button></div>` +
      (L.length ? L.map(e => `<button class="frow" data-act="f-edit" data-v="${esc(e.id)}"><span class="rt"><b translate="no">${esc(e.n)}</b><small>${esc(porText(e))}</small></span><span class="num">${kc(e.kcal)}</span></button>`).join('')
        : `<button class="fm-empty" data-act="f-add" data-v="${k}">${T2('Add ' + l.toLowerCase(), 'Добавить ' + MEALTO[k][2])}</button>`) + '</div>';
  }).join('') + '</div>';
  h += foodWeek(G);
  return h + `<div class="ffoot"><button class="btn" data-act="fg-open" data-v="${G.calc ? 'calc' : G.kcal ? 'manual' : 'calc'}">${G.kcal ? 'Change goals' : 'Set goals'}</button></div>` +
    '<p class="note-s fnote">Calories are typical values. The label on the pack is more exact. Goals are a rough guide, not medical advice.</p>';
}
function porText(e) {
  const q = e.q || 1;
  if (e.g) return Math.round(e.g) + ' ' + scU(e);
  if (!e.por) return q === 1 ? '' : r1(q) + ' ×';
  return (q === 1 ? '' : (q === 0.5 ? '½' : q === 1.5 ? '1½' : String(r1(q))) + ' × ') + e.por;
}
function waterCard(d, G) {
  const ml = fWater(d), n = Math.floor(ml / G.glass), max = Math.max(G.glasses, n);
  let g = '';
  for (let i = 1; i <= max; i++) g += `<button class="wgl${i <= n ? ' on' : ''}${i > G.glasses ? ' xtra' : ''}" data-act="fw" data-v="${i}" aria-label="${T2(i + ' glass' + (i > 1 ? 'es' : ''), i + ' ' + ruN(i, 'стакан', 'стакана', 'стаканов'))}" aria-pressed="${i <= n}"><svg viewBox="0 0 24 30" aria-hidden="true"><path class="wg-o" d="M3 3h18l-2.2 23a2 2 0 0 1-2 1.8H7.2a2 2 0 0 1-2-1.8z"/><path class="wg-w" d="M4.3 11h15.4l-1.6 15a1.2 1.2 0 0 1-1.2 1H7.1a1.2 1.2 0 0 1-1.2-1z"/></svg></button>`;
  const fL = v => ((v / 1000).toFixed(2).replace(/\.?0+$/, '') || '0').replace('.', RUON ? ',' : '.'), L = fL(ml), GL = fL(G.glasses * G.glass);
  return `<div class="card fwater"><div class="fw-h"><h2 class="ch">${lico('drop')}Water</h2><span class="num">${T2(`${L} L of ${GL} L`, `${L} л из ${GL} л`)}</span></div><div class="wgls">${g}</div>` +
    `<div class="fw-f"><button class="btn" data-act="fw-minus"${ml ? '' : ' disabled'} aria-label="Remove a glass">${lico('minus')}</button><button class="btn pri" data-act="fw-plus">${lico('plus')}${T2(G.glass + ' ml glass', 'Стакан ' + G.glass + ' мл')}</button></div></div>`;
}
function foodWeek(G) {
  const td = todayStr(), mon = V.mondayOf(foodDay()), V7 = Array.from({ length: 7 }, (_, i) => V.addDays(mon, i)), vals = V7.map(d => fTot(d).kcal);
  if (!vals.some(Boolean)) return '';
  const mx = Math.max(G.kcal || 0, ...vals, 500), logged = vals.filter(Boolean), avg = Math.round(logged.reduce((a, b) => a + b, 0) / logged.length);
  const line = G.kcal ? `<div class="mline" style="bottom:${21 + Math.round(G.kcal / mx * 76)}px"><span>${kc(G.kcal)}</span></div>` : '';
  return `<div class="card"><h2 class="ch">This week<span class="cn num">${T2(kc(avg) + ' kcal a day on average', 'в среднем ' + kc(avg) + ' ккал в день')}</span></h2><div class="mweek fweek">${line}<div class="fw-b">` +
    V7.map((d, i) => `<div class="fwd${d === td ? ' td' : ''}${d > td ? ' fut' : ''}"><em class="num">${vals[i] ? kc(vals[i]) : ''}</em><i style="height:${Math.max(3, Math.round(vals[i] / mx * 76))}px"></i><span>${V.DAY_SHORT[V.weekday(d)].slice(0, 2)}</span></div>`).join('') + '</div></div></div>';
}

/* ---------- adding food ---------- */
function foodAdd(m) {
  S.fadd = { m: m || mealNow(), q: '', pick: null, mult: 1, quick: false, qn: '', qk: '', qp: '', qc: '', qf: '', web: null, webQ: '', busy: false };
  openSheet('fadd');
  if (isWide()) setTimeout(() => { const el = $('#fa-q'); if (el) el.focus(); }, 80);
}
function fScore(name, q) {
  const n = name.toLowerCase(); if (n.startsWith(q)) return 3; if (n.split(/[\s,]+/).some(w => w.startsWith(q))) return 2; return n.includes(q) ? 1 : 0;
}
function fResults() {
  const q = S.fadd.q.trim().toLowerCase(), rec = kept(S.food && S.food.recent).map(([k, x]) => Object.assign({ key: k, rec: true }, x));
  if (!q) {
    const R = rec.sort((a, b) => (b.k || 0) * 2 + (b.t || 0) / 864e5 / 7 - ((a.k || 0) * 2 + (a.t || 0) / 864e5 / 7)).slice(0, 8);
    const pop = POPULAR.map(n => FOODS.find(x => x[0] === n)).filter(Boolean).map(fFromList).filter(x => !R.some(r => r.n === x.n));
    return { R, P: pop };
  }
  const words = q.split(/\s+/);
  const match = n => words.every(w => fScore(n, w) > 0) ? words.reduce((a, w) => a + fScore(n, w), 0) : 0;
  const R = rec.map(x => [x, match(x.n)]).filter(z => z[1]).sort((a, b) => b[1] - a[1] || (b[0].k || 0) - (a[0].k || 0)).map(z => z[0]).slice(0, 6);
  const P = FOODS.map(x => [x, Math.max(match(x[0]), match(x[1]))]).filter(z => z[1]).sort((a, b) => b[1] - a[1]).map(z => fFromList(z[0])).filter(x => !R.some(r => r.n === x.n)).slice(0, 30);
  return { R, P };
}
const fKey = x => esc(JSON.stringify({ n: x.n, por: x.por, kcal: x.kcal, p: x.p, c: x.c, f: x.f, per100: !!x.per100, sv: x.sv || 0, ml: x.ml || undefined, pk: x.pk || undefined, bc: x.bc, own: x.own || undefined }));
function fRow(x) {
  const per = x.per100 ? T2('per 100 ', 'на 100 ') + scU(x) : x.por;
  return `<div class="farow"><button class="fa-t" data-act="fa-pick" data-x="${fKey(x)}"><b translate="no">${esc(x.n)}</b><small>${esc(per || '')}${per ? ' · ' : ''}<span class="num">${kc(x.kcal)} ${KC()}</span></small></button>` +
    `<button class="ib fa-q" data-act="fa-quick" data-x="${fKey(x)}" aria-label="${T2('Add ', 'Добавить ')}${esc(x.n)}">${lico('plus')}</button></div>`;
}
function fResultsHTML() {
  const A = S.fadd, q = A.q.trim();
  if (A.web) {
    const W = A.web;
    let h = `<p class="fa-sec">${W.busy ? LOADER + 'Searching Open Food Facts…' : W.err ? '' : 'From Open Food Facts'}</p>`;
    if (W.err) h += `<p class="note-s">${esc(W.err)}</p>`;
    if (W.L) h += W.L.length ? W.L.map(fRow).join('') : '<p class="muted">Nothing found online. Try fewer words, or use Quick add.</p>';
    return h + '<button class="lnk" data-act="fa-local">Back to everyday foods</button>';
  }
  const { R, P } = fResults();
  let h = '';
  if (R.length) h += `<p class="fa-sec">${q ? 'Yours' : 'Recent'}</p>` + R.map(fRow).join('');
  if (P.length) h += `<p class="fa-sec">${q ? 'Everyday foods' : 'Popular'}</p>` + P.map(fRow).join('');
  if (q && !R.length && !P.length) h += '<p class="muted">Not in the everyday list.</p>';
  if (q) h += /^\d{8,14}$/.test(q) ? `<button class="btn wide fa-web" data-act="fa-web">${lico('scan')}${T2('Look up barcode ', 'Найти штрихкод ')}${esc(q)}</button>`
    : `<button class="btn wide fa-web" data-act="fa-web">${lico('globe')}${T2(`Search online for “${esc(q)}”`, `Искать в интернете «${esc(q)}»`)}</button>`;
  return h;
}
function faddHTML() {
  const A = S.fadd; if (!A) return '';
  const seg = `<div class="seg fa-meal" role="group" aria-label="Meal">${MEALS.map(([k, l]) => `<button data-act="fa-meal" data-v="${k}" aria-pressed="${A.m === k}">${l}</button>`).join('')}</div>`;
  if (A.pick) return fPickHTML(seg);
  if (A.sc && A.sc.code) return scHTML(A);
  if (A.quick) return `<div class="sh-h"><button class="ib" data-act="fa-back" aria-label="Back">${I.left}</button><h2 id="shTitle">Quick add</h2>${xBtn}</div>${seg}` +
    `<div class="fld"><label for="fq-n">What was it? <span class="muted">Optional</span></label><input id="fq-n" class="tin tsm" maxlength="60" placeholder="e.g. Mum’s curry" value="${esc(A.qn)}"></div>` +
    `<div class="fld"><label for="fq-k">Calories</label><div class="amt-in"><input id="fq-k" class="tin" inputmode="numeric" placeholder="0" value="${esc(A.qk)}"><span>kcal</span></div></div>` +
    `<div class="fld"><span class="lb">Protein, carbs and fat <span class="muted">Optional, in grams</span></span><div class="fq-m"><input id="fq-p" class="tin tsm" inputmode="decimal" placeholder="Protein" value="${esc(A.qp)}"><input id="fq-c" class="tin tsm" inputmode="decimal" placeholder="Carbs" value="${esc(A.qc)}"><input id="fq-f" class="tin tsm" inputmode="decimal" placeholder="Fat" value="${esc(A.qf)}"></div></div>` +
    `<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="fq-save">${addTo(A.m)}</button></div>`;
  return `<div class="sh-h"><h2 id="shTitle">Add food</h2>${xBtn}</div>${seg}` +
    `<div class="fa-s">${I.search.replace('class="i"', 'class="i fa-si"')}<input id="fa-q" class="tin tsm" type="search" autocomplete="off" enterkeyhint="search" placeholder="Search foods, or type a barcode number" value="${esc(A.q)}"></div>` +
    scBar(A) + `<button class="lnk fa-qk" data-act="fa-quickform">Quick add calories</button><div id="fa-res" class="fa-res">${fResultsHTML()}</div>`;
}
function fPickHTML(seg) {
  const A = S.fadd, x = A.pick, q = A.mult;
  const kcal = Math.round(x.kcal * q), mac = ['p', 'c', 'f'].map(k => r1((x[k] || 0) * q));
  let amt;
  if (x.per100) amt = `<div class="fld"><label for="fa-g">How much</label><div class="amt-in"><input id="fa-g" class="tin" inputmode="decimal" value="${esc(String(Math.round(q * 100)))}"><span>${scU(x)}</span></div>` +
    (x.sv || x.pk ? `<div class="chips">${x.sv ? `<button class="chip" data-act="fa-g" data-v="${x.sv}">${T2('1 serving, ', '1 порция, ') + x.sv + ' ' + scU(x)}</button>` : ''}${x.pk && x.pk !== x.sv ? `<button class="chip" data-act="fa-g" data-v="${x.pk}">${T2('Whole pack, ', 'Вся упаковка, ') + x.pk + ' ' + scU(x)}</button>` : ''}${x.sv !== 100 && x.pk !== 100 ? `<button class="chip" data-act="fa-g" data-v="100">100 ${scU(x)}</button>` : ''}</div>` : '') + '</div>';
  else amt = `<div class="fld"><span class="lb">How much <span class="muted">${T2(esc(x.por || '1 portion') + ' each', 'порция: ' + esc(x.por || '1'))}</span></span><div class="chips fa-mult">${[0.5, 1, 1.5, 2, 3].map(m => `<button class="chip" data-act="fa-mult" data-v="${m}" aria-pressed="${q === m}">${m === 0.5 ? '½' : m === 1.5 ? '1½' : m}</button>`).join('')}` +
    `<input id="fa-mx" class="tin tsm" inputmode="decimal" aria-label="Number of portions" placeholder="Other" value="${[0.5, 1, 1.5, 2, 3].includes(q) ? '' : esc(String(q))}"></div></div>`;
  return `<div class="sh-h"><button class="ib" data-act="fa-back" aria-label="Back">${I.left}</button><h2 id="shTitle" translate="no">${esc(x.n)}</h2>${xBtn}</div>${x.bc ? scTag(x.bc) : ''}${seg}${amt}` +
    `<div class="fa-sum"><b class="num" id="fa-kc">${kc(kcal)}</b><span>kcal</span><span class="fa-mac num" id="fa-mac">${macLine(mac)}</span></div>${x.bc ? scNote(x) : ''}` +
    `<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="fa-add">${addTo(A.m)}</button></div>`;
}
function macLine(m) { return T2(`Protein ${m[0]} g · Carbs ${m[1]} g · Fat ${m[2]} g`, `Белки ${m[0]} г · Углеводы ${m[1]} г · Жиры ${m[2]} г`);
}
function fPickSum() {
  const A = S.fadd, x = A && A.pick; if (!x) return;
  const k = $('#fa-kc'), m = $('#fa-mac'); if (k) k.textContent = kc(x.kcal * A.mult);
  if (m) m.textContent = macLine(['p', 'c', 'f'].map(k => r1((x[k] || 0) * A.mult)));
}
function fAdded(x, q) {
  const A = S.fadd, d = foodDay();
  logFood(d, A.m, x, q);
  toast(T2(`Added to ${MEALTO[A.m][0]} · ${kc(x.kcal * q)} kcal`, `Добавлено ${MEALTO[A.m][1]} · ${kc(x.kcal * q)} ккал`));
}

/* online: Open Food Facts (free, no account). The phone app fetches it directly; the website asks the browser. */
async function fJSON(url) {
  if (inApp()) { const r = await nat('fetchText', { url, ua: 'Dingus/1.0 (personal planner app)' }); if (!r || !r.text) throw new Error('status ' + (r && r.status)); return JSON.parse(r.text); }
  const r = await fetch(url); if (!r.ok) throw new Error('status ' + r.status); return r.json();
}
async function fWeb() {
  const A = S.fadd, q = A.q.trim(); if (!q) return;
  if (/^\d{8,14}$/.test(q)) { if (scOK(q)) scLook(q); else toast(T2('That number isn’t quite right. Check each digit under the barcode.', 'В номере ошибка. Проверь каждую цифру под штрихкодом.')); return; }
  A.web = { busy: true, q }; fResDraw();
  const F = 'code,product_name,product_name_en,generic_name,brands,nutriments,serving_size,serving_quantity', e = encodeURIComponent(q);
  // the newer search service first, then the older one
  const urls = [`https://search.openfoodfacts.org/search?q=${encodeURIComponent(q + ' countries_tags:"en:united-kingdom"')}&page_size=24&langs=en&fields=${F}`, `https://search.openfoodfacts.org/search?q=${e}&page_size=24&langs=en&fields=${F}`, `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${e}&search_simple=1&action=process&json=1&page_size=24&fields=${F}`];
  let P = null, err = null;
  for (const url of urls) {
    try { const d = await fJSON(url); P = (d && (d.hits || d.products)) || []; if (P.length) break; }
    catch (x) { err = x; }
  }
  if (S.fadd !== A || !A.web || A.web.q !== q) return;
  const fail = !P && err;
  A.web = { q, err: fail ? T2('Couldn’t reach Open Food Facts. Check your internet, or use Quick add.', 'Не удалось связаться с Open Food Facts. Проверь интернет или добавь вручную.') : null, L: fail ? null : (P || []).map(offFood).filter(Boolean).slice(0, 20) };
  fResDraw();
}
// Open Food Facts keeps numbers per 100 g or 100 ml: in "nutriments" (version 2) or "nutrition" (version 3)
function offNums(p) {
  const a = p.nutrition && p.nutrition.aggregated_set, N = a && a.nutrients; if (!N || !/^100(g|ml)$/.test(a.per || '')) return p.nutriments || {};
  const v = k => { const x = N[k]; return x ? x.value != null ? x.value : x.value_computed : undefined; };
  return { 'energy-kcal_100g': v('energy-kcal'), energy_100g: v('energy-kj') != null ? v('energy-kj') : v('energy'), proteins_100g: v('proteins'), carbohydrates_100g: v('carbohydrates'), fat_100g: v('fat') };
}
function offName(p) {
  const name = String(p.product_name || p.product_name_en || p.generic_name || '').trim(), brand = String(Array.isArray(p.brands) ? p.brands[0] || '' : p.brands || '').split(',')[0].replace(/^[a-z]{2}:/, '').trim();
  if (!name || !brand) return name;
  const low = brand.toLowerCase(), n = name.split(' - ').filter((x, i) => !i || x.trim().toLowerCase() !== low).join(' - '); // "Rich Tea - McVitie's - McVitie's"
  return (low.split(/\s+/).some(w => w.length > 3 && n.toLowerCase().includes(w)) || n.toLowerCase().includes(low) ? '' : brand + ' ') + n;
}
const offMl = p => { const per = (p.nutrition && p.nutrition.aggregated_set && p.nutrition.aggregated_set.per) || p.nutrition_data_per; return per === '100ml' || (p.serving_quantity_unit ? p.serving_quantity_unit === 'ml' : p.product_quantity_unit ? p.product_quantity_unit === 'ml' : /\d\s*(ml|cl|l)\b/i.test(p.serving_size || p.quantity || '')); };
function offFood(p) {
  const n = offNums(p); let k = parseFloat(n['energy-kcal_100g']); if (!k && n.energy_100g) k = n.energy_100g / 4.184;
  const name = offName(p); if (!name || !(k >= 0) || !isFinite(k)) return null;
  const pk = Math.round(+p.product_quantity || 0), x = { n: name, por: p.serving_size ? '1 serving ' + p.serving_size : '', kcal: Math.round(k), p: r1(+n.proteins_100g || 0), c: r1(+n.carbohydrates_100g || 0), f: r1(+n.fat_100g || 0), per100: true, sv: Math.round(+p.serving_quantity || 0) || 0 };
  if (offMl(p)) x.ml = true; if (pk > 0 && pk <= 3000) x.pk = pk;
  return x;
}
function fResDraw() { const el = $('#fa-res'); if (el && S.sheet === 'fadd') el.innerHTML = fResultsHTML(); else if (S.sheet === 'fadd') renderSheet(); }

/* ---------- editing an entry ---------- */
function fEdit(id) {
  const d = foodDay(), e = ((S.fdays[d] || {}).e || {})[id]; if (!e) return;
  S.fed = { d, id, m: e.m || 's', q: e.g ? e.g : e.q || 1, g: !!e.g };
  openSheet('fedit');
}
function feditHTML() {
  const E = S.fed, e = E && ((S.fdays[E.d] || {}).e || {})[E.id]; if (!e) return '';
  const base = e.g ? e.kcal / e.g : e.kcal / (e.q || 1), now = Math.round(base * E.q);
  return `<div class="sh-h"><h2 id="shTitle" translate="no">${esc(e.n)}</h2>${xBtn}</div>` +
    `<div class="seg fa-meal" role="group" aria-label="Meal">${MEALS.map(([k, l]) => `<button data-act="fe-meal" data-v="${k}" aria-pressed="${E.m === k}">${l}</button>`).join('')}</div>` +
    `<div class="fld"><label for="fe-q">${E.g ? (e.ml ? T2('Millilitres', 'Миллилитры') : 'Grams') : 'Portions'} <span class="muted">${esc(E.g ? '' : e.por || '')}</span></label><div class="amt-in"><input id="fe-q" class="tin" inputmode="decimal" value="${esc(String(E.q))}"><span>${E.g ? scU(e) : '×'}</span></div></div>` +
    `<div class="fa-sum"><b class="num" id="fe-kc">${kc(now)}</b><span>kcal</span></div>` +
    `<div class="sh-f"><button class="btn del" data-act="fe-del">Remove</button><span class="sp"></span><button class="btn pri" data-act="fe-save">Save</button></div>`;
}
function feSave() {
  const E = S.fed, e = E && ((S.fdays[E.d] || {}).e || {})[E.id]; if (!e) return;
  const q = +E.q; if (!(q > 0)) { toast(E.g ? (e.ml ? T2('Type how many ml', 'Введи, сколько мл') : 'Type how many grams') : 'Type how many portions'); return; }
  const was = e.g || e.q || 1, f = q / was;
  const n = Object.assign({}, e, { m: E.m, kcal: Math.round(e.kcal * f), p: r1((e.p || 0) * f), c: r1((e.c || 0) * f), f: r1((e.f || 0) * f) });
  if (E.g) n.g = q; else n.q = q;
  saveDay(E.d, { e: { [E.id]: n } }); closeSheet(); toast('Saved');
}

/* ---------- goals: Mifflin-St Jeor (the formula most apps use) ---------- */
const ACTS = [[1.2, 'Mostly sitting', 'Lectures, desk, little walking'], [1.375, 'Lightly active', 'Walking around campus, exercise 1–3 days a week'], [1.55, 'Active', 'Exercise 3–5 days a week'], [1.725, 'Very active', 'Hard exercise most days, or an on-your-feet job']];
const AIMS = [['lose', 'Lose weight', -500], ['keep', 'Stay the same', 0], ['gain', 'Gain weight', 300]];
function fgOpen(mode) {
  const G = fGoal(), c = G.calc || {};
  S.fg = { mode, sex: c.sex || '', age: c.age || '', h: c.h || '', w: c.w || '', act: c.act || 1.375, aim: c.aim || 'keep', kcal: G.kcal ? String(G.kcal) : '', glasses: G.glasses, glass: G.glass };
  openSheet('fgoal');
}
function fgCalc() {
  const F = S.fg, age = +F.age, h = +F.h, w = +F.w;
  if (!F.sex || !(age >= 14 && age <= 100) || !(h >= 120 && h <= 230) || !(w >= 30 && w <= 300)) return null;
  const bmr = 10 * w + 6.25 * h - 5 * age + (F.sex === 'm' ? 5 : -161), keep = bmr * F.act, aim = AIMS.find(a => a[0] === F.aim) || AIMS[1];
  const floor = F.sex === 'm' ? 1500 : 1200, kcal = Math.max(aim[2] < 0 ? floor : 0, Math.round((keep + aim[2]) / 10) * 10);
  return { bmr: Math.round(bmr), keep: Math.round(keep / 10) * 10, kcal };
}
function fgoalHTML() {
  const F = S.fg; if (!F) return '';
  let h = `<div class="sh-h"><h2 id="shTitle">Daily goals</h2>${xBtn}</div><div class="seg" role="group" aria-label="How to set it"><button data-act="fg-mode" data-v="calc" aria-pressed="${F.mode === 'calc'}">Work it out</button><button data-act="fg-mode" data-v="manual" aria-pressed="${F.mode === 'manual'}">Type a number</button></div>`;
  if (F.mode === 'calc') {
    const R = fgCalc();
    h += `<div class="fld"><span class="lb">Sex <span class="muted">The formula differs slightly</span></span><div class="seg"><button data-act="fg-sex" data-v="f" aria-pressed="${F.sex === 'f'}">Female</button><button data-act="fg-sex" data-v="m" aria-pressed="${F.sex === 'm'}">Male</button></div></div>` +
      `<div class="fg-3"><div class="fld"><label for="fg-age">Age</label><input id="fg-age" class="tin tsm" inputmode="numeric" value="${esc(String(F.age))}" placeholder="20"></div>` +
      `<div class="fld"><label for="fg-h">Height</label><div class="amt-in sm"><input id="fg-h" class="tin tsm" inputmode="numeric" value="${esc(String(F.h))}" placeholder="170"><span>cm</span></div></div>` +
      `<div class="fld"><label for="fg-w">Weight</label><div class="amt-in sm"><input id="fg-w" class="tin tsm" inputmode="decimal" value="${esc(String(F.w))}" placeholder="65"><span>kg</span></div></div></div>` +
      `<div class="fld"><span class="lb">How active are you?</span><div class="fg-acts">${ACTS.map(([v, l, s]) => `<button class="fg-act" data-act="fg-act" data-v="${v}" aria-pressed="${+F.act === v}"><b>${l}</b><small>${s}</small></button>`).join('')}</div></div>` +
      `<div class="fld"><span class="lb">Your aim</span><div class="seg">${AIMS.map(([k, l]) => `<button data-act="fg-aim" data-v="${k}" aria-pressed="${F.aim === k}">${l}</button>`).join('')}</div></div>` +
      `<div class="fg-res" id="fg-res">${fgResHTML(R)}</div>`;
  } else h += `<div class="fld"><label for="fg-k">Calories a day</label><div class="amt-in"><input id="fg-k" class="tin" inputmode="numeric" value="${esc(F.kcal)}" placeholder="2000"><span>kcal</span></div><p class="hint2">The NHS guide is about 2,000 kcal a day for women and 2,500 for men, but it depends on your size and how active you are.</p></div>`;
  h += `<div class="fld"><span class="lb">Water</span><div class="fg-w"><label class="fg-wl">Glasses a day<select id="fg-gl" class="tin tsm">${[4, 5, 6, 7, 8, 9, 10, 12].map(n => `<option value="${n}"${+F.glasses === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>` +
    `<label class="fg-wl">Glass size<select id="fg-gs" class="tin tsm">${[200, 250, 300, 330, 500].map(n => `<option value="${n}"${+F.glass === n ? ' selected' : ''}>${n} ml</option>`).join('')}</select></label></div><p class="hint2">The NHS suggests 6 to 8 glasses of fluid a day, more when it’s hot or you’re exercising.</p></div>`;
  return h + '<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="fg-save">Save</button></div>';
}
function fgResHTML(R) {
  if (!R) return '<p class="note-s">Fill in the boxes above to see your number.</p>';
  const F = S.fg, aim = F.aim;
  return `<b class="num">${kc(R.kcal)}</b><span>kcal a day</span><small>${T2(`Your body uses about ${kc(R.keep)} kcal a day${aim === 'lose' ? '. About 500 less a day is roughly 0.5 kg a week, the pace the NHS suggests.' : aim === 'gain' ? ', so this adds about 300 a day for slow, steady gain.' : '.'}`,
    `Твоё тело тратит около ${kc(R.keep)} ккал в день${aim === 'lose' ? '. На 500 меньше в день — это примерно 0,5 кг в неделю, такой темп советует NHS.' : aim === 'gain' ? ', здесь добавлено около 300 в день для медленного, ровного набора.' : '.'}`)}</small>`;
}
function fgSave() {
  const F = S.fg; let kcal, calc = null;
  if (F.mode === 'calc') { const R = fgCalc(); if (!R) { toast('Fill in sex, age, height and weight'); return; } kcal = R.kcal; calc = { sex: F.sex, age: +F.age, h: +F.h, w: +F.w, act: +F.act, aim: F.aim }; }
  else { kcal = Math.round(+String(F.kcal).replace(/[^\d.]/g, '')); if (!(kcal >= 800 && kcal <= 6000)) { toast('Type a daily number between 800 and 6,000'); return; } }
  saveFood({ goal: { kcal, glasses: +F.glasses || 8, glass: +F.glass || 250, calc } });
  closeSheet(); toast(T2('Goal saved: ' + kc(kcal) + ' kcal a day', 'Цель сохранена: ' + kc(kcal) + ' ккал в день'));
}

/* ---------- sheets, taps and typing ---------- */
function foodSheet(k) {
  if (k === 'fadd') return faddHTML();
  if (k === 'fedit') return feditHTML();
  if (k === 'fgoal') return fgoalHTML();
  return null;
}
function foodAct(act, b, v) {
  const A = S.fadd, td = todayStr();
  switch (act) {
    case 'fd-nav': { const d = V.addDays(foodDay(), +v); S.fday = d > td ? td : d; render(); break; }
    case 'f-add': foodAdd(v); break;
    case 'f-edit': fEdit(v); break;
    case 'fw': { const G = fGoal(), d = foodDay(), n = Math.floor(fWater(d) / G.glass), i = +v; saveDay(d, { w: (i === n ? i - 1 : i) * G.glass }); haptic('light'); break; }
    case 'fw-plus': { const G = fGoal(), d = foodDay(); saveDay(d, { w: fWater(d) + G.glass }); haptic('light'); if (Math.floor((fWater(d)) / G.glass) === G.glasses) { const r = b.getBoundingClientRect(); burst(r.left + r.width / 2, r.top, COLORS.sky, true); toast('Water goal reached'); } break; }
    case 'fw-minus': { const G = fGoal(), d = foodDay(); saveDay(d, { w: Math.max(0, fWater(d) - G.glass) }); break; }
    case 'fa-meal': if (A) { A.m = v; renderSheet(); } break;
    case 'fa-pick': if (A) { A.pick = JSON.parse(b.dataset.x); A.mult = A.pick.per100 ? (A.pick.sv || 100) / 100 : 1; renderSheet(); } break;
    case 'fa-quick': if (A) { const x = JSON.parse(b.dataset.x); fAdded(x, x.per100 ? (x.sv || 100) / 100 : 1); closeSheet(); } break;
    case 'fa-mult': if (A) { A.mult = +v; renderSheet(); } break;
    case 'fa-g': if (A) { A.mult = +v / 100; renderSheet(); } break;
    case 'fa-add': if (A && A.pick) { if (!(A.mult > 0)) { toast('Type how much you had'); return true; } fAdded(A.pick, A.mult); closeSheet(); } break;
    case 'fa-back': if (A && (A.pick || !scBack())) { A.pick = null; A.quick = false; renderSheet(); } break;
    case 'fa-quickform': if (A) { A.quick = true; A.qn = A.q; renderSheet(); setTimeout(() => { const el = $('#fq-k'); if (el) el.focus(); }, 60); } break;
    case 'fq-save': if (A) {
      const k = Math.round(+String(A.qk).replace(/[^\d.]/g, '')); if (!(k > 0 && k < 10000)) { toast('Type the calories, like 450'); return true; }
      const num = s => r1(+String(s).replace(/[^\d.]/g, '') || 0);
      fAdded({ n: cap(A.qn.trim()) || T2('Quick add', 'Быстрое добавление'), por: '', kcal: k, p: num(A.qp), c: num(A.qc), f: num(A.qf) }, 1); closeSheet();
    } break;
    case 'fa-web': fWeb(); break;
    case 'fa-local': if (A) { A.web = null; fResDraw(); } break;
    case 'fe-meal': if (S.fed) { S.fed.m = v; renderSheet(); } break;
    case 'fe-save': feSave(); break;
    case 'fe-del': if (S.fed) { const E = S.fed; closeSheet(); dropEntry(E.d, E.id); } break;
    case 'fg-open': fgOpen(v); break;
    case 'fg-mode': if (S.fg) { S.fg.mode = v; renderSheet(); } break;
    case 'fg-sex': if (S.fg) { S.fg.sex = v; renderSheet(); } break;
    case 'fg-act': if (S.fg) { S.fg.act = +v; renderSheet(); } break;
    case 'fg-aim': if (S.fg) { S.fg.aim = v; renderSheet(); } break;
    case 'fg-save': fgSave(); break;
    default: return scAct(act, v);
  }
  return true;
}
function foodInput(e) {
  const t = e.target, A = S.fadd;
  if (scInput(t)) return true;
  if (t.id === 'fa-q' && A) { A.q = t.value; if (A.web && A.web.q !== t.value.trim()) A.web = null; fResDraw(); return true; }
  if (t.id === 'fa-g' && A) { A.mult = (+t.value.replace(',', '.') || 0) / 100; fPickSum(); return true; }
  if (t.id === 'fa-mx' && A) { const m = +t.value.replace(',', '.'); if (m > 0) { A.mult = m; fPickSum(); document.querySelectorAll('.fa-mult .chip').forEach(c => c.setAttribute('aria-pressed', 'false')); } return true; }
  if (A && /^fq-[nkpcf]$/.test(t.id)) { A['q' + t.id.slice(3)] = t.value; return true; }
  if (t.id === 'fe-q' && S.fed) {
    S.fed.q = +t.value.replace(',', '.') || 0; const E = S.fed, en = ((S.fdays[E.d] || {}).e || {})[E.id], k = $('#fe-kc');
    if (en && k) k.textContent = kc((en.g ? en.kcal / en.g : en.kcal / (en.q || 1)) * E.q); return true;
  }
  if (S.fg && ['fg-age', 'fg-h', 'fg-w', 'fg-k'].includes(t.id)) {
    S.fg[{ 'fg-age': 'age', 'fg-h': 'h', 'fg-w': 'w', 'fg-k': 'kcal' }[t.id]] = t.value.replace(',', '.');
    const r = $('#fg-res'); if (r) r.innerHTML = fgResHTML(fgCalc()); return true;
  }
  return false;
}
function foodChange(e) {
  const t = e.target;
  if (S.fg && (t.id === 'fg-gl' || t.id === 'fg-gs')) { S.fg[t.id === 'fg-gl' ? 'glasses' : 'glass'] = +t.value; return true; }
  return false;
}
function foodBack() {
  if (S.sheet === 'fadd' && S.fadd && !S.fadd.pick && S.fadd.sc && scBack()) return true;
  if (S.sheet === 'fadd' && S.fadd && (S.fadd.pick || S.fadd.quick || S.fadd.web)) { if (S.fadd.web && !S.fadd.pick && !S.fadd.quick) S.fadd.web = null; S.fadd.pick = null; S.fadd.quick = false; renderSheet(); return true; }
  return false;
}
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  const t = e.target;
  if (t.id === 'fa-q' && S.fadd && t.value.trim()) { e.preventDefault(); e.stopPropagation(); const first = document.querySelector('#fa-res .fa-t'); if (first && !S.fadd.web) first.click(); else fWeb(); }
  else if (/^sl-/.test(t.id) && S.fadd) { e.preventDefault(); e.stopPropagation(); scSave(); }
  else if (/^fq-/.test(t.id) && S.fadd) { e.preventDefault(); e.stopPropagation(); foodAct('fq-save'); }
  else if (t.id === 'fa-g' || t.id === 'fa-mx') { e.preventDefault(); e.stopPropagation(); foodAct('fa-add'); }
  else if (t.id === 'fe-q') { e.preventDefault(); e.stopPropagation(); feSave(); }
}, true);

/* =====================================================================================================
   THE BARCODE SCANNER for Food
   On the phone, Google's own code scanner reads the barcode (FoodScan.java). It opens over Dingus and hands back only the
   number, so Dingus never asks for the camera and never sees a picture. Anywhere else, typing the number does the same.
   The number is looked up in this order:
     1. food.codes in your own data: a barcode you've used before works at once, and offline
     2. Open Food Facts (free, open licence, 15 products a minute)
     3. neither knows it, or it has no calories: you copy them from the pack once, and the barcode is remembered
   Data: food.codes { '<barcode>': { n, por, kcal, p, c, f, per100, ml, sv, pk, own, t } }  own: typed or corrected by you
   S.fadd.sc is what the Add food sheet shows: { opening | fail | code, busy | err | lab }
   ===================================================================================================== */
const scCan = () => NATIVE && natHas('scanCode');
const scU = x => x.ml ? T2('ml', 'мл') : GR();
// the last digit of every barcode checks the others, so a mistyped one is caught before asking anybody
const scOK = c => /^(\d{8}|\d{12,14})$/.test(c) && [...c].reverse().reduce((a, d, i) => a + d * (i % 2 ? 3 : 1), 0) % 10 === 0;

/* ---------- the pack's own barcode, drawn from its number, with your cat behind it ---------- */
const EANL = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'], EANP = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
function eanBits(c) {
  if (c.length === 12) c = '0' + c; if (c.length === 14 && c[0] === '0') c = c.slice(1);
  if (c.length !== 13 && c.length !== 8) return '';
  const R = d => EANL[d].replace(/./g, b => 1 - b), G = d => [...R(d)].reverse().join(''), long = c.length === 13, a = long ? c.slice(1, 7) : c.slice(0, 4), b = c.slice(long ? 7 : 4), p = long ? EANP[c[0]] : 'LLLL';
  return '101' + [...a].map((d, i) => p[i] === 'L' ? EANL[d] : G(d)).join('') + '01010' + [...b].map(R).join('') + '101';
}
function scTag(code) {
  const bits = eanBits(code); let r = '';
  for (let i = 0; i < bits.length;) { let j = i; while (j < bits.length && bits[j] === bits[i]) j++; if (bits[i] === '1') r += `<rect x="${i}" width="${j - i}" height="40"/>`; i = j; }
  const n = code.length === 13 ? code[0] + ' ' + code.slice(1, 7) + ' ' + code.slice(7) : code.length === 8 ? code.slice(0, 4) + ' ' + code.slice(4) : code;
  return `<div class="sc-tag" role="img" aria-label="${T2('Barcode ', 'Штрихкод ')}${esc(code)}">${beastSVG(petBeast(), 'sc-cat')}<span class="sc-lbl">${bits ? `<svg viewBox="0 0 ${bits.length} 40" preserveAspectRatio="none" aria-hidden="true">${r}</svg>` : ''}<span class="num">${esc(n)}</span></span></div>`;
}

/* ---------- scanning ---------- */
async function scStart() {
  if (!scCan()) return;
  if (S.sheet !== 'fadd' || !S.fadd) foodAdd();
  const A = S.fadd, here = () => S.fadd === A && S.sheet === 'fadd' && A.sc && A.sc.opening; if (A.sc && A.sc.opening) return;
  A.pick = null; A.quick = false; A.web = null; A.q = ''; A.sc = { opening: true }; renderSheet();
  setTimeout(() => { if (here() && !A.sc.slow) { A.sc.slow = true; renderSheet(); } }, 2500);
  let r = null;
  try { r = await nat('scanCode'); if (r && r.why === 'ready' && here()) r = await nat('scanCode'); } catch (_) { r = { why: 'error' }; } // 'ready': Google has just finished setting its scanner up
  if (!here()) return;
  const code = String((r && r.code) || '').replace(/\D/g, '');
  if (code) { haptic('light'); scLook(code); return; }
  A.sc = !r || r.why === 'cancel' ? null : { fail: r.why || 'error', note: String(r.note || '').slice(0, 160) }; renderSheet();
}
const SCFAIL = {
  setup: () => T2('Google is still getting the scanner ready. That happens once and needs the internet. Try again in a minute, or type the number under the barcode.', 'Google ещё готовит сканер. Это нужно один раз и через интернет. Попробуй через минуту или введи номер под штрихкодом.'),
  play: () => T2('The scanner needs a newer Google Play services. Update it in the Play Store, or type the number under the barcode.', 'Сканеру нужна новая версия «Сервисов Google Play». Обнови их в Play Маркете или введи номер под штрихкодом.'),
  error: () => T2('The scanner didn’t open. Try again, or type the number under the barcode.', 'Сканер не открылся. Попробуй ещё раз или введи номер под штрихкодом.'),
};
function scBar(A) { // on the Add food sheet, under the search box
  if (!NATIVE) return '';
  if (!scCan()) return `<p class="note-s stold">${T2('Scanning barcodes needs the newest phone app.', 'Чтобы сканировать штрихкоды, нужна новая версия приложения.')} <button class="lnk" data-act="app-get">${T2('Get it', 'Скачать')}</button></p>`;
  const c = A.sc || {};
  return `<button class="btn wide sc-go" data-act="sc-go"${c.opening ? ' disabled' : ''}>${c.opening ? LOADER : lico('scan')}${c.opening ? T2('Opening the scanner…', 'Открываю сканер…') : T2('Scan a barcode', 'Сканировать штрихкод')}</button>` +
    (c.opening && c.slow ? `<p class="note-s" role="status">${T2('Getting it ready. The first time can take a minute.', 'Готовлю сканер. В первый раз это может занять минуту.')}</p>` : '') +
    (c.fail ? `<p class="note-s sc-no" role="alert">${(SCFAIL[c.fail] || SCFAIL.error)()}${c.note ? ` <small translate="no">${T2('Google’s answer: ', 'Ответ Google: ')}${esc(c.note)}</small>` : ''}</p>` : '');
}
const scPageBtn = () => scCan() ? `<button class="btn wide sc-go sc-pg" data-act="sc-go">${lico('scan')}${T2('Scan a barcode', 'Сканировать штрихкод')}</button>` : '';

/* ---------- looking the number up ---------- */
const SCF = 'code,product_name,product_name_en,generic_name,brands,nutriments,nutrition,nutrition_data_per,serving_size,serving_quantity,serving_quantity_unit,quantity,product_quantity,product_quantity_unit';
async function scFetch(code) { // the product, null when it isn't there, or an error when nobody could be asked
  let miss = false, err = null;
  for (const v of ['v2', 'v3.6']) { // v2 is being retired, so the version that replaces it is asked whenever v2 has no answer
    try { const d = await fJSON(`https://world.openfoodfacts.org/api/${v}/product/${code}.json?fields=${SCF}`); if (d && d.product) return d.product; miss = true; }
    catch (e) { const s = String((e && e.message) || ''); if (/status 404/.test(s)) miss = true; else { err = e; if (/status 429/.test(s) || !/status \d/.test(s)) break; } }
  }
  if (miss) return null;
  throw err;
}
async function scLook(code) {
  const A = S.fadd; if (!A) return;
  A.pick = null; A.quick = false; A.web = null;
  const mine = ((S.food && S.food.codes) || {})[code];
  if (mine) { scPick(A, mine, code); return; }
  A.sc = { code, busy: true }; renderSheet();
  let p = null, err = null;
  try { p = await scFetch(code); } catch (e) { err = e; }
  if (S.fadd !== A || S.sheet !== 'fadd' || !A.sc || A.sc.code !== code || !A.sc.busy) return;
  if (err) { A.sc = { code, err: /429/.test(err.message) ? 'many' : 'net' }; renderSheet(); return; }
  const x = p && offFood(p), good = x && x.kcal <= 900; // nothing has more than 900 kcal in 100 g, so more means kJ was typed in as kcal
  if (good) scPick(A, x, code); else scForm(A, code, p ? 'nums' : 'new', p ? { n: offName(p), ml: offMl(p), sv: Math.round(+p.serving_quantity || 0), per100: true } : null);
}
function scPick(A, x, code) { A.sc = null; A.pick = Object.assign({}, x, { bc: code }); A.mult = x.per100 ? (x.sv || 100) / 100 : 1; renderSheet(); }

/* ---------- copying it from the pack ---------- */
function scForm(A, code, why, x, from) {
  const s = v => v || v === 0 ? String(v) : '';
  A.pick = null; A.sc = { code, lab: { why, from: from || null, n: (x && x.n) || '', per: x && !x.per100 ? 'one' : x && x.ml ? 'ml' : 'g', k: s(x && x.kcal), p: s(x && x.p), c: s(x && x.c), f: s(x && x.f), s: x && x.sv ? String(x.sv) : '' } }; renderSheet();
}
function scHTML(A) {
  const c = A.sc, head = t => `<div class="sh-h"><button class="ib" data-act="fa-back" aria-label="${T2('Back', 'Назад')}">${I.left}</button><h2 id="shTitle">${t}</h2>${xBtn}</div>${scTag(c.code)}`;
  if (c.busy) return head(T2('Looking it up', 'Ищу продукт')) + `<p class="muted ldrow sc-wait" role="status">${LOADER}${T2('Asking Open Food Facts…', 'Спрашиваю у Open Food Facts…')}</p>`;
  if (c.err) return head(T2('Couldn’t look it up', 'Не получилось найти')) + `<p class="sc-p">${c.err === 'many' ? T2('Open Food Facts allows 15 lookups a minute. Wait a moment, then try again.', 'База Open Food Facts разрешает 15 запросов в минуту. Подожди немного и попробуй ещё раз.') : T2('Open Food Facts didn’t answer. Check your internet and try again, or copy the numbers from the pack.', 'База Open Food Facts не отвечает. Проверь интернет и попробуй ещё раз или перепиши числа с упаковки.')}</p>` +
    `<div class="sh-f"><button class="btn" data-act="sc-type">${T2('Copy from the pack', 'Переписать с упаковки')}</button><span class="sp"></span><button class="btn pri" data-act="sc-again">${T2('Try again', 'Ещё раз')}</button></div>`;
  const L = c.lab, u = L.per === 'ml' ? T2('ml', 'мл') : GR();
  return head(L.why === 'fix' ? T2('Correct the numbers', 'Исправить числа') : T2('Copy it from the pack', 'Перепиши с упаковки')) +
    `<p class="sc-p">${L.why === 'fix' ? T2('Change what doesn’t match your pack. Dingus will use your numbers for this barcode from now on.', 'Исправь то, что не совпадает с упаковкой. Дальше для этого штрихкода Dingus возьмёт твои числа.') : L.why === 'nums' ? T2('Open Food Facts knows this one, but not its calories. Type them once and Dingus will remember.', 'База Open Food Facts знает этот продукт, но не его калории. Введи их один раз, и Dingus запомнит.') : L.why === 'net' ? T2('Type it in once, and this barcode will work next time, even offline.', 'Введи один раз, и в следующий раз этот штрихкод сработает даже без интернета.') : T2('Open Food Facts doesn’t have this one. Type it in once and Dingus will remember the barcode.', 'В Open Food Facts этого продукта нет. Введи его один раз, и Dingus запомнит штрихкод.')}</p>` +
    `<div class="fld"><label for="sl-n">${T2('What is it?', 'Что это?')}</label><input id="sl-n" class="tin tsm" maxlength="80" autocomplete="off" placeholder="${T2('e.g. Tomato soup', 'напр. Томатный суп')}" value="${esc(L.n)}"></div>` +
    `<div class="fld"><span class="lb">${T2('The numbers are for', 'Числа указаны на')}</span><div class="seg sc-per" role="group" aria-label="${T2('The numbers are for', 'Числа указаны на')}">${[['g', T2('100 g', '100 г')], ['ml', T2('100 ml', '100 мл')], ['one', T2('One item', 'Одну штуку')]].map(([k, l]) => `<button data-act="sc-per" data-v="${k}" aria-pressed="${L.per === k}">${l}</button>`).join('')}</div></div>` +
    `<div class="fld"><label for="sl-k">${T2('Calories', 'Калории')}</label><div class="amt-in"><input id="sl-k" class="tin" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(L.k)}"><span>${KC()}</span></div>` +
    `<p class="sc-kj" aria-label="${T2('On the pack, use the number marked kcal, not kJ', 'На упаковке возьми число с пометкой ккал, а не кДж')}"><span>${T2('e.g.', 'напр.')}</span><span class="num">1534 ${T2('kJ', 'кДж')} / <b>365 ${KC()}</b></span><span>${T2('use this one', 'нужно это')}</span></p></div>` +
    `<div class="fld"><span class="lb">${T2('Protein, carbs and fat', 'Белки, углеводы и жиры')} <span class="muted">${T2('Optional, in grams', 'Необязательно, в граммах')}</span></span><div class="fq-m">${[['p', T2('Protein', 'Белки')], ['c', T2('Carbs', 'Углеводы')], ['f', T2('Fat', 'Жиры')]].map(([k, l]) => `<input id="sl-${k}" class="tin tsm" inputmode="decimal" autocomplete="off" aria-label="${l}" placeholder="${l}" value="${esc(L[k])}">`).join('')}</div></div>` +
    (L.per === 'one' ? '' : `<div class="fld"><label for="sl-s">${T2('One serving', 'Одна порция')} <span class="muted">${T2('Optional', 'Необязательно')}</span></label><div class="amt-in sc-sv"><input id="sl-s" class="tin tsm" inputmode="decimal" autocomplete="off" placeholder="${T2('e.g. 30', 'напр. 30')}" value="${esc(L.s)}"><span>${u}</span></div></div>`) +
    `<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="sc-save">${T2('Save', 'Сохранить')}</button></div>`;
}
function scSave() {
  const A = S.fadd, L = A && A.sc && A.sc.lab; if (!L) return;
  const code = A.sc.code, num = s => { const v = parseFloat(String(s).replace(',', '.').replace(/[^\d.]/g, '')); return v >= 0 ? v : NaN; }, n = cap(L.n.trim()), k = num(L.k), one = L.per === 'one', say = (t, id) => { toast(t); const el = $('#' + id); if (el) el.focus(); };
  if (!n) return say(T2('Type what it is', 'Напиши, что это'), 'sl-n');
  if (!(k >= 0)) return say(T2('Type the calories, like 365', 'Введи калории, например 365'), 'sl-k');
  if (k > (one ? 5000 : 900)) return say(T2('That looks like kJ. Use the smaller number, marked kcal.', 'Похоже на кДж. Возьми число поменьше, с пометкой ккал.'), 'sl-k');
  const m = ['p', 'c', 'f'].map(z => r1(num(L[z]) || 0));
  if (!one && m[0] + m[1] + m[2] > 105) return say(T2('Protein, carbs and fat can’t add up to more than 100 g', 'Белки, жиры и углеводы вместе не могут быть больше 100 г'), 'sl-p');
  const sv = one ? 0 : Math.round(num(L.s) || 0), was = L.from || {}, u = L.per === 'ml' ? T2('ml', 'мл') : GR();
  const x = { n, por: one ? T2('1 item', '1 штука') : sv ? T2(`1 serving ${sv} ${u}`, `1 порция ${sv} ${u}`) : '', kcal: Math.round(k), p: m[0], c: m[1], f: m[2], per100: !one, ml: L.per === 'ml', sv, pk: one ? 0 : was.pk || 0, own: true };
  const old = {}; for (const [key, r] of kept(S.food && S.food.recent)) if (r.bc === code) old[key] = null; // the same food with the old numbers
  saveFood({ codes: { [code]: Object.assign({ t: Date.now() }, x) }, recent: old });
  scPick(A, x, code); toast(T2('Saved with this barcode', 'Сохранено для этого штрихкода'));
}
// under the amount, for food that came from a barcode
const scNote = x => `<p class="note-s sc-src">${x.own ? T2('Your own numbers, saved with this barcode.', 'Твои числа, сохранены для этого штрихкода.') : T2('Numbers from Open Food Facts, typed in by shoppers.', 'Числа из Open Food Facts, их вводят покупатели.')} <button class="lnk" data-act="sc-fix">${T2('Not what’s on the pack?', 'На упаковке не так?')}</button></p>`;
const scKeep = x => ({ [x.bc]: { n: x.n, por: x.por || '', kcal: x.kcal, p: x.p || 0, c: x.c || 0, f: x.f || 0, per100: !!x.per100, ml: !!x.ml, sv: x.sv || 0, pk: x.pk || 0, own: !!x.own, t: Date.now() } });

/* ---------- taps, typing, back ---------- */
function scBack() { // true when there was something to go back from
  const A = S.fadd; if (!A || !A.sc) return false;
  const from = A.sc.lab && A.sc.lab.from, code = A.sc.code; if (from) scPick(A, from, code); else { A.sc = null; renderSheet(); }
  return true;
}
function scAct(act, v) {
  const A = S.fadd, c = A && A.sc;
  switch (act) {
    case 'sc-go': scStart(); break;
    case 'sc-again': if (c) scLook(c.code); break;
    case 'sc-type': if (c) scForm(A, c.code, 'net', null); break;
    case 'sc-fix': if (A && A.pick && A.pick.bc) scForm(A, A.pick.bc, 'fix', A.pick, A.pick); break;
    case 'sc-per': if (c && c.lab) { c.lab.per = v; renderSheet(); } break;
    case 'sc-save': scSave(); break;
    default: return false;
  }
  return true;
}
function scInput(t) { const A = S.fadd, L = A && A.sc && A.sc.lab; if (!L || !/^sl-[nkpcfs]$/.test(t.id)) return false; L[t.id.slice(3)] = t.value; return true; }


/* =====================================================================================================
   FULL BACKUP
   Export writes every document Dingus keeps for you, exactly as saved ("docs"), next to the older layout ("tasks",
   "life", ...) that versions from before 24/12/2026 can read. Import puts all of it back: nothing you added since is deleted.
   Copies: once a week, and before anything that changes old data in bulk, a full copy is kept on this device, in a
   browser store called "dingus-copies". It's encrypted with a key that never leaves the device. Settings, Your data.
   ===================================================================================================== */
const BK = { docs: ['planner', 'focuslog', 'me', 'money', 'shop', 'gym', 'sleep', 'ext', 'food'], cols: ['planner/tasks', 'planner/habits', 'planner/routines', 'money/months', 'gym/months', 'food/months', 'phone/months'] };
const bkOk = p => BK.docs.includes(p) || BK.cols.some(c => p.startsWith(c + '/') && okId(p.slice(c.length + 1)) === p.slice(c.length + 1));
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const bkRef = p => store.db.doc('data/users/' + store.uid + '/' + p);
function bkCol(c) { // everything in one collection: from your account if it answers, else this device's own copy
  return new Promise((res, rej) => {
    let un = null, last = null, done = false;
    const end = (docs, part) => { if (done) return; done = true; clearTimeout(t); setTimeout(() => { try { if (un) un(); } catch (_) {} }, 0); res({ docs, part }); };
    const t = setTimeout(() => last ? end(last, true) : rej(new Error('timeout')), 6000);
    un = store.db.collection('data/users/' + store.uid + '/' + c).onSnapshot(s => { last = s.docs.map(d => [d.id, d.data()]); if (!s.metadata.fromCache) end(last, false); }, e => { if (!done) { done = true; clearTimeout(t); rej(e); } });
  });
}
async function bkGather() { // { docs, part }: part is true when some of it came from this device's copy because you're offline
  if (!store.db || !store.uid) throw new Error('not connected');
  await Promise.all([...queues.values()]).catch(() => {});
  const docs = {}; let part = false;
  await Promise.all(BK.docs.map(async p => { const s = await bkRef(p).get().catch(e => { if (navigator.onLine === false) { part = true; return { exists: false }; } throw e; }), x = s.exists ? s.data() : null; if (x) docs[p] = x; }));
  await Promise.all(BK.cols.map(async c => { const r = await bkCol(c); part = part || r.part; for (const [id, x] of r.docs) if (x) docs[c + '/' + id] = x; }));
  if (docs.gym && docs.gym.live) { docs.gym = Object.assign({}, docs.gym); delete docs.gym.live; } // a workout in progress isn't part of a backup
  return { docs, part };
}
async function exportAll() {
  let g = null;
  if (store.db) { toast('Collecting everything…'); try { g = await bkGather(); } catch (e) { console.warn('Dingus backup', e); return toast('Couldn’t read everything just now. Check your connection and try again.'); } }
  const all = m => [...m.values()].map(x => clone(x));
  const data = { app: 'vasek', version: 2, exportedAt: new Date().toISOString(), settings: S.settings, tasks: all(S.tasks).concat(all(S.evs)), habits: all(S.habits), routines: all(S.routines), focusLog: (S.flog && S.flog.days) || {}, focusTags: (S.flog && S.flog.tags) || {}, life: lifeExport(), me: S.me, docs: g ? g.docs : undefined };
  if (g && g.part) toast('You’re offline, so this is the copy on this device');
  saveFile('vasek-backup-' + todayStr() + '.json', JSON.stringify(data, null, 2), 'Your backup');
}
const bkCount = (d, k) => d.docs ? Object.keys(d.docs).filter(p => p.startsWith('planner/' + k + '/')).length : (d[k] || []).length;
function bkAreas(d) { // what a full backup holds, in words
  const D = d.docs || {}, any = p => !!D[p] || Object.keys(D).some(k => k.startsWith(p + '/')), out = [];
  for (const [p, l] of [['focuslog', 'focus'], ['sleep', 'sleep'], ['money', 'money'], ['gym', 'gym'], ['shop', 'shopping'], ['food', 'food'], ['phone', 'phone time'], ['me', 'reviews and countdowns']]) if (any(p)) out.push(trS(l));
  return out;
}
const noNull = x => { if (!isObj(x)) return x; const o = {}; for (const k in x) if (x[k] !== null && x[k] !== undefined) o[k] = noNull(x[k]); return o; };
async function bkRestore(d) {
  const own = vlOn() || fileLock(d.docs), D = {}, P = Object.keys(d.docs).filter(p => bkOk(p) && isObj(d.docs[p])).filter(p => !own || !(p === 'money' || p.startsWith('money/')) || !(D[p] = d.docs[p])); let n = 0, left = false;
  if (!await copyKeep('before') && !confirmNoCopy()) return;
  toast('Importing…');
  for (const p of P) {
    const x = p === 'money' ? bare(d.docs[p], 'lock') : d.docs[p], ref = bkRef(p);
    try {
      if (/^planner\/(tasks|habits|routines)\//.test(p)) await ref.set(x);
      else {
        const cur = await ref.get(), y = p === 'planner' ? { schema: 1, settings: Object.assign({}, x.settings) } : x;
        if (p === 'planner' && y.settings) delete y.settings.habitsPrompted;
        if (cur.exists) await (ref.merge ? ref.merge(noNull(y)) : ref.set(deep(cur.data(), noNull(y)))); else await ref.set(y); // something's there already: add to it, never empty it
      }
    } catch (e) { console.warn('Dingus restore', p, e); S.impBad = (S.impBad || 0) + 1; }
    if (++n % 40 === 0) toast('Importing… ' + n + ' of ' + P.length);
  }
  if (hasMoney(D)) try { left = !await vlRestore(D); } catch (e) { console.warn('Dingus restore', 'money', e); S.impBad = (S.impBad || 0) + 1; } // encrypted here or in the file: lock.js knows how
  const bad = S.impBad || 0; S.impBad = 0; S.imp = null; EXI = null; scheduleRender();
  toast(left && !bad ? T2('Everything except Money is back', 'Вернулось всё, кроме «Денег»') : bad ? T2(bad + ' parts couldn’t be put back. Try the import again.', 'Не удалось вернуть частей: ' + bad + '. Попробуй ещё раз.') : T2('Everything is back: ' + plural(bkCount(d, 'tasks'), 'task') + ', ' + plural(bkCount(d, 'habits'), 'habit') + ' and the rest', 'Всё вернулось: ' + plural(bkCount(d, 'tasks'), 'task') + ', ' + plural(bkCount(d, 'habits'), 'habit') + ' и остальное'));
}
const confirmNoCopy = () => true; // no room for a safety copy on this device: importing only ever adds, so it can go ahead

/* ---------- copies kept on this device ---------- */
function cpDB() {
  return new Promise((res, rej) => {
    if (!window.indexedDB || !window.crypto || !crypto.subtle) return rej(new Error('no store'));
    const r = indexedDB.open('dingus-copies', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('key'); r.result.createObjectStore('copy', { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked'));
  });
}
function cpReq(db, st, mode, f) { return new Promise((res, rej) => { const tx = db.transaction(st, mode), q = f(tx.objectStore(st)); tx.oncomplete = () => res(q && q.result); tx.onerror = tx.onabort = () => rej(tx.error); }); }
async function cpKey(db) { // made here, marked "can't be read out", and only ever used by this browser or phone app
  let k = await cpReq(db, 'key', 'readonly', s => s.get('k'));
  if (!k) { k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); await cpReq(db, 'key', 'readwrite', s => s.put(k, 'k')); }
  return k;
}
const cpPipe = async (buf, T) => new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(T)).arrayBuffer());
async function copyKeep(why) { // 'week' or 'before' (a big change); returns the copy's id, or false if it couldn't be saved
  try {
    const g = await bkGather(); if (g.part && why === 'week') return false; // offline: wait for a full one
    const db = await cpDB(), key = await cpKey(db), z = !!window.CompressionStream;
    let raw = new TextEncoder().encode(JSON.stringify({ app: 'vasek', version: 2, exportedAt: new Date().toISOString(), docs: g.docs }));
    if (z) raw = await cpPipe(raw, new CompressionStream('gzip'));
    const iv = crypto.getRandomValues(new Uint8Array(12)), data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, raw), id = Date.now();
    await cpReq(db, 'copy', 'readwrite', s => s.put({ id, why, z, iv, data, n: Object.keys(g.docs).filter(p => p.startsWith('planner/tasks/')).length }));
    const L = await cpReq(db, 'copy', 'readonly', s => s.getAll());
    for (const w of ['week', 'before']) for (const x of L.filter(x => x.why === w).sort((a, b) => b.id - a.id).slice(4)) await cpReq(db, 'copy', 'readwrite', s => s.delete(x.id));
    db.close(); if (why === 'week') try { localStorage.setItem('vasek.copyAt', String(id)); } catch (_) {}
    copyLoad(); return id;
  } catch (e) { console.warn('Dingus copy', e); return false; }
}
async function copyLoad() { try { const db = await cpDB(), L = await cpReq(db, 'copy', 'readonly', s => s.getAll()); db.close(); S.copies = L.map(({ id, why, n }) => ({ id, why, n })).sort((a, b) => b.id - a.id); } catch (_) { S.copies = null; } if (S.sheet === 'settings') renderSheet(); }
async function copyOpen(id) {
  try {
    const db = await cpDB(), key = await cpKey(db), x = await cpReq(db, 'copy', 'readonly', s => s.get(id)); db.close();
    let raw = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: x.iv }, key, x.data));
    if (x.z) raw = await cpPipe(raw, new DecompressionStream('gzip'));
    readBackup(new TextDecoder().decode(raw));
  } catch (e) { console.warn('Dingus copy', e); toast('That copy couldn’t be opened'); }
}
let CPT = 0;
function copyWeekly() { // when Dingus has been open for a moment and everything has loaded
  clearTimeout(CPT);
  CPT = setTimeout(() => {
    const last = +lsGet('vasek.copyAt') || 0; if (!S.confirmed || !S.sleepLoaded || Date.now() - last < 7 * 864e5) return;
    copyKeep('week').then(id => { if (id && !last) try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (_) {} });
  }, 20000);
}
function copiesHTML() {
  if (!store.db) return '';
  if (S.copies === undefined) { S.copies = null; copyLoad(); }
  const L = S.copies || [];
  return `<div class="copies"><p class="note-s">${T2('Dingus also keeps a copy on this ' + (NATIVE || isTouch ? 'phone' : 'computer') + ' every week, and before big changes. It’s encrypted and can only be opened here.', 'Каждую неделю и перед большими изменениями Dingus сохраняет копию на этом устройстве. Она зашифрована и открывается только здесь.')}</p>` +
    L.slice(0, 8).map(x => `<div class="cprow"><span><b class="num">${esc(V.fmtDay(V.ymd(new Date(x.id))))} ${hhmm(x.id)}</b><small>${x.why === 'week' ? 'Weekly copy' : 'Before a change'} · ${plural(x.n, 'task')}</small></span><button class="btn sm" data-act="cp-open" data-v="${x.id}">Put back</button></div>`).join('') +
    '<button class="lnk" data-act="cp-now">Save a copy now</button></div>';
}
function copyAct(act, v) {
  if (act === 'cp-open') copyOpen(+v);
  else if (act === 'cp-now') copyKeep('week').then(id => toast(id ? 'Copy saved on this device' : 'Couldn’t save a copy just now'));
  else return false;
  return true;
}
const copySheet = () => undefined;


/* =====================================================================================================
   TASKS, EVENTS AND HABITS KEPT APART, AND REMINDERS FOR EVERYTHING WITH A DATE
   - A task has a date and gets ticked off. An event starts and ends by itself (kept in S.evs, shown with your calendar).
     A habit repeats: every day, some times a week, or on chosen days (habit.days).
   - Dates win: a habit with a date in it ("dentist fri 15:00") asks before it's saved, and Habit doesn't stay switched on.
   - Every dated thing gets a reminder. With a time: a few minutes before (Settings). With no time: at settings.remDay,
     09:00 at first. A deadline: the day before too. One that falls in your sleep hours asks what to do (task.nq).
   - What you didn't finish comes back the next morning with three answers: Finished it, Move to today, Drop it.
   ===================================================================================================== */
S.evs = new Map();
const taskById = id => S.tasks.get(id) || S.evs.get(id);
function ownEvs(d, only) { // your own events on a day, in the same shape as events from your calendars
  const out = [];
  for (const t of only ? [only] : S.evs.values()) {
    if (!V.occursOn(t, d)) continue;
    const o = occ(t, d), all = !o.start, s = all ? 0 : V.toMin(o.start), e = all ? 1440 : Math.min(1440, s + (o.dur || 60)), k = look(t).key;
    out.push({ id: 'e~' + t.id, own: t.id, cal: 'own', c: COLORS[k] ? k : 'peri', cn: 'Dingus', t: t.title, l: '', all, s, e, sm: s, d, at: atMin(d, s), end: atMin(d, e) });
  }
  return out;
}

/* ---------- habits on chosen days ---------- */
const hDays = x => { const L = Array.isArray(x && x.days) ? [...new Set(x.days.map(Number))].filter(n => n >= 1 && n <= 7).sort() : []; return L.length && L.length < 7 ? L : null; };
const hDue = (x, d) => { const L = hDays(x); return !L || L.includes(V.weekday(d)); };
function hPrev(x, d) { do d = V.addDays(d, -1); while (!hDue(x, d)); return d; }
function habitsOn(d) { return habitList().filter(x => hDue(x, d) || (x.doneDates || {})[d]); }
const hDaysText = L => { const s = L.join(''); return s === '12345' ? 'Weekdays' : s === '67' ? 'Weekends' : L.map(n => V.DAY_SHORT[n]).join(', '); };
const hDaysHTML = x => { const L = hDays(x); return L ? `<div class="aldays hdays" role="group" aria-label="Days">${[1, 2, 3, 4, 5, 6, 7].map(n => `<button data-act="hd-day" data-hid="${esc(x.id)}" data-v="${n}" aria-pressed="${L.includes(n)}" aria-label="${V.DAY_LONG[n]}">${V.DAY_SHORT[n].slice(0, RUON ? 2 : 1)}</button>`).join('')}</div>` : ''; };

/* ---------- adding a habit: dates win ---------- */
function habitParse(v) {
  v = v.trim();
  const out = { habit: true, title: cap(v).slice(0, 60), days: null, rem: null, ask: null };
  if (!v || WKRE.test(v)) return out; // "gym 3 times a week"
  // "gym mon wed fri": two or more days in a row means every one of them
  const w = v.split(/\s+/), isD = x => !!x && x.split(/[,/]+/).filter(Boolean).every(p => V.dayWord(p)) && !/^[,/]*$/.test(x), and = x => /^(and|и|&|,)$/i.test(x || '');
  for (let i = 0; i < w.length; i++) {
    if (!isD(w[i])) continue;
    let j = i, n = 0; while (j < w.length && (isD(w[j]) || (n && and(w[j]) && isD(w[j + 1])))) { if (isD(w[j])) n += w[j].split(/[,/]+/).filter(Boolean).length; j++; }
    if (n > 1 && !/^(every|each|кажд)/i.test(w[i - 1] || '')) { w.splice(i, 0, 'every'); v = w.join(' '); }
    break;
  }
  const q = V.parse(v, new Date()), name = cap(q.title || '').slice(0, 60);
  if (!name) return out;
  if (q.repeat && q.repeat.type !== 'monthly') {
    out.title = name; out.days = q.repeat.type === 'weekdays' ? q.repeat.days : q.repeat.type === 'weekly' ? [V.weekday(q.date)] : null;
  } else if (q.repeat || q.dated) { out.ask = q; out.title = name; out.raw = cap(v).slice(0, 60); }
  else if (q.start) out.title = name; // a time on its own is when to remind you
  if (q.start) out.rem = [q.start];
  return out;
}
const askWhen = q => q.deadline ? V.fmtDay(q.deadline) : q.date ? (q.date === todayStr() ? T2('today', 'сегодня') : V.fmtDay(q.date)) : T2(q.week === curWeek() ? 'this week' : 'the week of ' + V.ddmm(q.week), q.week === curWeek() ? 'эту неделю' : 'неделю с ' + V.ddmm(q.week));
const askText = q => q.repeat ? T2('Habits repeat daily or on chosen weekdays. Save this as a monthly task?', 'Привычки повторяются каждый день или по дням недели. Сохранить как ежемесячную задачу?') : T2('Is this just for ' + askWhen(q) + '?', 'Это только на ' + askWhen(q) + '?');
const askBtns = () => `<div class="row2 askb"><button type="button" class="btn pri" data-act="hq-task">Save as task</button><button type="button" class="btn" data-act="hq-habit">Make it a habit</button></div>`;
const habitWhen = q => { const m = (q.title || '').match(WKRE); return m ? '' : (q.days && q.days.length < 7 ? T2('Every ' + hDaysText(q.days), 'По дням: ' + hDaysText(q.days)).replace('Every Weekdays', 'Every weekday').replace('Every Weekends', 'Every weekend') : 'Every day') + (q.rem ? T2(', reminder at ', ', напоминание в ') + q.rem[0] : ''); };
function habitPreview(q) {
  return `<div class="pv-h"><span class="cap" style="${tone(COLORS.sage)}">${CHECK}</span><b>${esc(q.title)}</b></div>` +
    (q.ask ? `<p class="pv-ask" role="status">${esc(askText(q.ask))}</p>` + askBtns() : `<p>${habitWhen(q) ? `<b>${esc(trS(habitWhen(q)))}.</b> ` : ''}<span>Press Add, then tick it off on Home.</span></p>`);
}
// Asks in a sheet of its own (pressing Add with a date typed, or adding from the habits list)
function askHabit(p, back) { S.hask = { p, back: back || null }; openSheet('hask'); }
function addHabitText(v, back) {
  v = (v || '').trim(); if (!v) return false;
  const p = habitParse(v); if (p.ask) { askHabit(p, back); return false; }
  return addHabitNamed(p.title, p);
}
function haskHTML() {
  const p = S.hask && S.hask.p; if (!p) return '';
  const q = p.ask;
  return `<div class="sh-h"><h2 id="shTitle">${esc(askText(q))}</h2>${xBtn}</div><p class="sub">“${esc(p.title)}”${q.start ? ', ' + q.start : ''}. ${T2('A task is ticked off once. A habit comes back.', 'Задача отмечается один раз. Привычка повторяется.')}</p>` +
    `<div class="sh-f"><button class="btn" data-act="hq-habit">Make it a habit</button><span class="sp"></span><button class="btn pri" data-act="hq-task">Save as task</button></div>`;
}
function askDone(asTask) {
  const p = S.hask ? S.hask.p : S.qa, back = S.hask && S.hask.back; if (!p || !p.ask) return;
  const q = p.ask, fromQA = !!(S.qa && S.qa.habit);
  let t = null;
  if (asTask) { if (!store.tasks) return; t = newTask(fromParse(Object.assign({}, q, { title: p.title }))); putTask(t); }
  else addHabitNamed(q.dow || q.repeat ? p.title : p.raw || p.title, { days: q.dow ? [q.dow] : null, rem: q.start && q.dow ? [q.start] : null });
  S.hask = null; S.hAdd = false;
  if (S.sheet === 'hask') closeSheet();
  if (fromQA) clearQA();
  S.addCtx = null; qaSync();
  if (back && !t) openSheet(back);
  if (t && !nqAsk(t)) addedToast(t);
}

/* ---------- when a task or event reminds you ---------- */
const remDay = () => S.settings.remDay === 'off' ? null : /^\d\d:\d\d$/.test(S.settings.remDay || '') ? S.settings.remDay : '09:00';
const remLead = () => S.settings.remindLead ?? 10;
function wakeAfter(at) { const d = V.ymd(new Date(at)), w = sleepTimes().w, x = atMin(d, w); return x > at ? x : atMin(V.addDays(d, 1), w); }
// Inside your sleep hours: ring anyway, or wait until you get up. Never answered? Something that starts while you sleep still rings.
function quietMove(t, at, start) {
  if (!inSleepHours(at)) return { at };
  const wake = wakeAfter(at), q = t.nq || (start && start < wake ? 'ring' : 'wake');
  return { at: q === 'ring' ? at : wake, q };
}
function remAt(t, d) { // { at, start, q } for one day, or null when reminders of that kind are off
  const o = occ(t, d), touched = t.updatedAt || t.createdAt || 0;
  if (o.start) {
    const lead = remLead(); if (lead < 0) return null;
    const start = atMin(d, V.toMin(o.start)); let at = start - lead * 60000;
    if (touched > at && touched < start) at = start; // added in the last few minutes: remind you when it starts
    return Object.assign(quietMove(t, at, start), { start });
  }
  const rd = remDay(); if (!rd) return null;
  let at = atMin(d, t.evening ? Math.max(V.toMin(rd), 1080) : V.toMin(rd));
  if (d === todayStr() && touched > at && touched < atMin(d, 1080)) at = atMin(d, 1080); // added for today after that time: this evening at 18:00
  return quietMove(t, at, 0);
}
function remText(t, d, r) {
  if (r.start) { const hm0 = hhmm(r.start), n = Math.round((r.start - r.at) / 60000);
    return r.at > r.start ? T2('Was at ' + hm0, 'Было в ' + hm0) : r.at === r.start ? 'Starting now · ' + hm0 : r.q === 'wake' || n > 60 ? T2('Today at ' + hm0, 'Сегодня в ' + hm0) : 'In ' + n + ' min · ' + hm0; }
  const dl = !t.repeat && t.deadline;
  return dl === d ? 'Due today' : dl === V.addDays(d, 1) ? T2('For today, due tomorrow', 'На сегодня, срок завтра') : t.evening ? 'This evening' : 'For today';
}
// The line under a task in the add box and the form: when it will remind you, or why it won't
function remLine(t) {
  if (!t.date) return t.week ? T2('No reminder: it has no day yet', 'Без напоминания: день ещё не выбран') : T2('No reminder: it has no date', 'Без напоминания: нет даты');
  const now = Date.now(); let d = t.date;
  if (t.repeat) { d = V.occursOn(t, todayStr()) ? todayStr() : V.nextOccurrence(t, todayStr()) || t.date; const r0 = remAt(Object.assign({ updatedAt: now }, t), d); if (r0 && r0.at <= now) d = V.nextOccurrence(t, d) || d; }
  const r = remAt(Object.assign({}, t, { updatedAt: now }), d);
  if (!r) return T2('No reminder: they’re off in Settings', 'Без напоминания: выключено в настройках');
  if (r.at <= now) return T2('No reminder: that time has passed', 'Без напоминания: это время прошло');
  const day = V.ymd(new Date(r.at)), when = (day === todayStr() ? T2('today', 'сегодня') : day === V.addDays(todayStr(), 1) ? T2('tomorrow', 'завтра') : V.fmtDay(day)) + T2(' at ', ' в ') + hhmm(r.at);
  return T2('Reminder ' + when, 'Напоминание ' + when) + (r.q === 'ring' ? T2(', in your sleep hours', ', во время сна') : '') + (t.deadline && !t.repeat && t.deadline > day ? T2(', and before the deadline', ' и перед сроком') : '');
}
const remFormHTML = f => f.title || f.id ? `<p class="note-s remline">${BELL}<span>${esc(remLine(Object.assign(formTask(), { week: f.when === 'week' ? f.week : null, date: f.when === 'date' ? f.date : null, start: f.when === 'date' && f.timed ? f.start : null, evening: f.evening, deadline: f.deadline, nq: f.nq, createdAt: Date.now() })))}</span></p>` : '';

/* ---------- the list the phone gets ---------- */
function taskRems(now = Date.now()) {
  const out = [], td = todayStr(), loose = {}, far = V.addDays(td, 60);
  const add = (t, d) => {
    const r = remAt(t, d); if (!r || r.at <= now) return;
    const x = { id: 't' + t.id + d, at: r.at, title: t.title, text: remText(t, d, r), kind: 'task' };
    if (t.kind !== 'event') Object.assign(x, { ref: { k: 'task', id: t.id, d }, acts: NOTEACTS });
    if (r.start) { x.timed = true; out.push(x); } else if (t.deadline === d) out.push(x); else (loose[r.at] || (loose[r.at] = [])).push(x);
  };
  for (const t of [...S.tasks.values(), ...S.evs.values()]) {
    if (t.repeat) { for (let i = 0; i < 7; i++) { const d = V.addDays(td, i); if (V.occursOn(t, d) && (t.kind === 'event' || !isDone(t, d))) add(t, d); } continue; }
    if (t.done) continue;
    if (t.date && t.date >= td && t.date <= far) add(t, t.date);
    const rd = remDay(), dl = t.deadline;
    if (rd && dl && dl >= td && dl <= far) for (const [d, text] of [[V.addDays(dl, -1), 'Due tomorrow'], [dl, 'Due today']]) {
      if (t.date === d && (!t.start || text === 'Due today')) continue; // that day's own reminder already says so
      const at = quietMove(t, atMin(d, V.toMin(rd)), 0).at;
      if (at > now) out.push({ id: 'du' + t.id + d, at, title: t.title, text, kind: 'task', ref: { k: 'task', id: t.id, d }, acts: NOTEACTS });
    }
  }
  for (const at in loose) { // a few come one by one, so each has its Done button; a lot come as one list
    const L = loose[at];
    if (L.length <= 3) { out.push(...L); continue; }
    out.push({ id: 'gd' + V.ymd(new Date(+at)) + hhmm(+at), at: +at, title: T2(L.length + ' things for today', 'На сегодня: ' + L.length), text: L.map(x => x.title).join(', '), kind: 'task' });
  }
  return out.sort((a, b) => a.at - b.at);
}
function remTop(mine, rest) { // the phone keeps 100: your own tasks first, then the soonest of everything else
  const by = (a, b) => a.at - b.at, A = mine.sort(by).slice(0, 80);
  return A.concat(rest.sort(by).slice(0, 100 - A.length)).sort(by);
}
function openTaskKeys() { // what's still to do, so a snoozed reminder for something you've since ticked off is dropped
  const td = todayStr(), tm = V.addDays(td, 1), out = [];
  for (const t of S.tasks.values()) if (!t.repeat && !t.done && ((t.date && t.date <= tm) || (t.deadline && t.deadline <= tm))) for (const d of [V.addDays(td, -1), td]) out.push('task|' + t.id + '|' + d);
  return out.slice(-300);
}

/* ---------- a reminder in your sleep hours: ask, once per task ---------- */
function nqNeeds(t) {
  if (!t || t.nq || !t.start || (!t.date && !t.repeat) || remLead() < 0) return false;
  const d = t.repeat ? V.occursOn(t, todayStr()) ? todayStr() : V.nextOccurrence(t, todayStr()) : t.date; if (!d) return false;
  const start = atMin(d, V.toMin(t.start)), at = start - remLead() * 60000;
  return start > Date.now() && inSleepHours(at) && start < wakeAfter(at);
}
function nqAsk(t) { if (!nqNeeds(t)) return false; S.nqt = t.id; openSheet('nqask'); return true; }
function nqHTML() {
  const t = taskById(S.nqt); if (!t) return '';
  const s = SLP();
  return `<div class="sh-h"><h2 id="shTitle">${T2(t.start + ' is in your sleep hours', t.start + ': это время сна')}</h2>${xBtn}</div><p class="sub">“${esc(t.title)}”. ${T2('You’re usually asleep until ' + s.wake + '. What should the reminder do?', 'Обычно ты спишь до ' + s.wake + '. Когда напомнить?')}</p>` +
    `<div class="sh-f"><button class="btn" data-act="nq-set" data-v="wake">${T2('Wait until ' + s.wake, 'Подождать до ' + s.wake)}</button><span class="sp"></span><button class="btn pri" data-act="nq-set" data-v="ring">Ring anyway</button></div>`;
}

/* ---------- what's left from before ---------- */
const leftAt = d => { const td = todayStr(); return d < td || d > V.addDays(td, 1) ? [] : [...S.tasks.values()].filter(t => !t.repeat && !t.done && t.date && t.date < d); };
function triageRems(now) { // the next morning, on the phone: "Did you finish this yesterday?"
  if (S.settings.msum === false) return [];
  const out = [], td = todayStr(), wake = V.toMin(SLP().wake);
  for (const d of [td, V.addDays(td, 1)]) {
    const at = atMin(d, wake + 16); if (at <= now) continue;
    leftAt(d).filter(t => t.date === V.addDays(d, -1)).sort((a, b) => (RANK[a.priority] ?? 1) - (RANK[b.priority] ?? 1)).slice(0, 3)
      .forEach((t, i) => out.push({ id: 'tr' + t.id + d, at: at + i * 1000, title: t.title, text: 'Did you finish this yesterday?', kind: 'task', ref: { k: 'task', id: t.id, d }, acts: [['done', 'Finished it'], ['today', 'Move to today'], ['drop', 'Drop it']] }));
  }
  return out;
}
function triDo(id, v) {
  const t0 = S.tasks.get(id); if (!t0) return;
  const old = clone(t0);
  if (v === 'done') { if (!t0.done) toggleDone(id, null); toast(T2('Finished: ' + t0.title, 'Готово: ' + t0.title), () => putTask(old)); }
  else if (v === 'today') { putTask(Object.assign(clone(t0), { date: todayStr(), week: null })); toast(T2('Moved to today: ' + t0.title, 'Перенесено на сегодня: ' + t0.title), () => putTask(old)); }
  else if (v === 'drop') { removeTask(id); toast(T2('Dropped: ' + t0.title, 'Убрано: ' + t0.title), () => putTask(old)); }
}
function triFromNote(e) { // a button on the morning notification, pressed without opening Dingus
  const t = S.tasks.get(e.ref); if (t && !t.done && !t.repeat) triDo(e.ref, e.a);
}
function triHTML(L) {
  const yd = V.addDays(todayStr(), -1), all = L.every(t => t.date === yd), n = 3;
  return `<div class="hm-r tri"><div><b>${all ? L.length === 1 ? 'Did you finish this yesterday?' : 'Did you finish these yesterday?' : plural(L.length, 'task') + ' left over from before'}</b>` +
    L.slice(0, n).map(t => `<div class="tri-i" data-id="${esc(t.id)}"><span class="tri-t"><span translate="no">${esc(t.title)}</span>${all ? '' : `<small class="num">${esc(t.date ? V.fmtDay(t.date) : whenLabel(null, t.week))}</small>`}</span>` +
      `<span class="tri-b"><button data-act="tri" data-v="done">Finished it</button><button data-act="tri" data-v="today">Move to today</button><button data-act="tri" data-v="drop">Drop it</button></span></div>`).join('') +
    (L.length > 1 ? `<div class="row2"><button class="btn" data-act="hm-movetoday">Move all to today</button><button class="btn" data-act="hm-sort">Choose for each</button></div>` : '') + '</div></div>';
}

/* ---------- one-time review: habits that look like one-off tasks ---------- */
function hfixList() {
  if (!S.habitsLoaded || !S.settingsLoaded) return [];
  const keep = S.settings.hkeep || {}, out = [];
  for (const x of habitList()) {
    if (keep[x.id] || hDays(x) || hWk(x)) continue;
    const made = x.createdAt || (x.order > 1e12 ? x.order : 0) || Date.now(), q = V.parse(x.name, new Date(made)), title = cap(q.title || '').slice(0, 60);
    if (!title || title === x.name || !(q.dated || q.repeat || q.start)) continue;
    const one = q.dated || (q.repeat && q.repeat.type === 'monthly');
    out.push({ x, q, title, to: one ? 'task' : 'habit', days: q.repeat && q.repeat.type === 'weekdays' ? q.repeat.days : q.repeat && q.repeat.type === 'weekly' ? [V.weekday(q.date)] : null });
  }
  return out;
}
function hfixCard() {
  const L = hfixList(); if (!L.length) return '';
  const one = L.filter(o => o.to === 'task').length;
  return `<div class="hc hfix"><div class="hc-h"><h2>${one ? T2(plural(L.length, 'habit') + (L.length === 1 ? ' has' : ' have') + ' a date or time in the name', 'Привычки с датой или временем в названии: ' + L.length) : T2(plural(L.length, 'habit') + (L.length === 1 ? ' has' : ' have') + ' a time in the name', 'Привычки со временем в названии: ' + L.length)}</h2></div>` +
    `<p class="hc-e">${L.length === 1 ? T2('It was probably meant as a task, so it never reminded you. Choose what happens to it.', 'Скорее всего, это задача, поэтому напоминаний не было. Выбери, что с ней сделать.')
      : T2('These were probably meant as tasks, so they never reminded you. Choose what happens to each one.', 'Скорее всего, это задачи, поэтому напоминаний не было. Выбери, что сделать с каждой.')}</p><div class="row2"><button class="btn" data-act="hfix-no">Leave them</button><button class="btn pri" data-act="hfix-open">Review them</button></div></div>`;
}
function hfixHTML() {
  const L = hfixList(), off = S.hfx || (S.hfx = {});
  const n = L.filter(o => !off[o.x.id]).length;
  return `<div class="sh-h"><h2 id="shTitle">Habits to sort out</h2>${xBtn}</div><p class="sub">Switch off any you want to keep exactly as they are. Dingus saves a full copy first, and you can undo it.</p>` +
    L.map(o => { const k = Object.keys(o.x.doneDates || {}).length, w = o.to === 'task' ? whenLabel(o.q.date, o.q.week) + (o.q.start ? ' ' + o.q.start : '') + (o.q.deadline ? ' · ' + dueText(o.q.deadline) : '') : habitWhen({ title: o.title, days: o.days, rem: o.q.start ? [o.q.start] : null });
      return `<label class="tog hfx"><input type="checkbox" data-hfx="${esc(o.x.id)}"${off[o.x.id] ? '' : ' checked'}><span class="tg"></span><span class="tl"><b translate="no">${esc(o.x.name)}</b><small>${o.to === 'task' ? T2('Becomes a task: ', 'Станет задачей: ') : T2('Stays a habit: ', 'Останется привычкой: ')}<span translate="no">${esc(o.title)}</span>${o.to === 'task' ? ', ' : '. '}${esc(trS(w))}${k ? T2(' · ticked ' + (k === 1 ? 'once' : k + ' times'), ' · отмечено: ' + k) : ''}</small></span></label>`; }).join('') +
    `<div class="sh-f"><button class="btn" data-act="close">Later</button><span class="sp"></span><button class="btn pri" data-act="hfix-go"${n ? '' : ' disabled'}>${T2('Change ' + n, 'Изменить: ' + n)}</button></div>`;
}
async function hfixGo() {
  const off = S.hfx || {}, all = hfixList(), L = all.filter(o => !off[o.x.id]); if (!L.length) return;
  if (!await copyKeep('before')) { toast('Couldn’t save a copy first, so nothing was changed'); return; }
  const habits = L.map(o => clone(o.x)), made = [], keep = {};
  for (const o of all) keep[o.x.id] = 1;
  for (const o of L) {
    if (o.to === 'habit') { putHabit(Object.assign(clone(o.x), { name: o.title, days: o.days, rem: hRem(o.x).length ? hRem(o.x) : o.q.start ? [o.q.start] : null })); continue; }
    const t = newTask(fromParse(Object.assign({}, o.q, { title: o.title }))), ticks = Object.keys(o.x.doneDates || {}).sort();
    if (ticks.length && !t.repeat) { t.done = true; t.doneAt = atMin(ticks[ticks.length - 1], 720); }
    Object.assign(t, { color: o.x.color || null, icon: o.x.icon || null, createdAt: o.x.createdAt || Date.now() });
    putTask(t); made.push(t.id); removeHabit(o.x.id);
  }
  const was = S.settings.hkeep || {}; S.settings.hkeep = Object.assign({}, was, keep); saveSettings();
  S.hfx = null; closeSheet();
  toast(T2(plural(L.length, 'habit') + ' sorted out', 'Изменено привычек: ' + L.length), () => { made.forEach(removeTask); habits.forEach(x => putHabit(x)); S.settings.hkeep = was; saveSettings(); });
}

/* ---------- reminder check: what would stop a reminder on this phone, and a button for each ---------- */
function remIssues() {
  const P = S.perm; if (!NATIVE || !P) return [];
  const out = [], al = areaOn('sleep') && alarmList().some(a => a.on);
  if (P.notifications !== 'granted') out.push(['notif', 'Allow notifications', al ? 'Without this, reminders never show, and alarms ring with nothing on screen to stop them' : 'Without this, reminders never show']);
  else if (P.reminders === false) out.push(['chan', 'Switch on “Task reminders”', 'They’re switched off for Dingus in your phone’s settings']);
  if (P.exact === false) out.push(['exact', 'Allow alarms and reminders', 'So they come at the exact minute, not late']);
  if (al && P.fullScreen === false) out.push(['fullscreen', 'Allow full-screen alarms', 'So the alarm screen shows over the lock screen']);
  if (P.battery === false) out.push(['battery', 'Let Dingus run in the background', 'Samsung can put apps to sleep. Choose “Unrestricted”.']);
  return out;
}
const remRow = ([k, b, s]) => `<button class="mrow" data-act="perm-fix" data-v="${k}" style="${tone(COLORS.butter)}"><span class="cap">${BELL}</span><span class="rt"><b>${b}</b><small>${s}</small></span><span class="fixb">Fix it</span></button>`;
function remCheckHTML() {
  let L = remIssues(); const hid = +lsGet('vasek.batHide') || 0;
  if (L.length === 1 && L[0][0] === 'battery' && Date.now() - hid < 30 * 864e5) L = [];
  if (!L.length) return '';
  const bad = L[0][0] === 'notif' || L[0][0] === 'chan';
  return `<div class="hc permc" role="status"><div class="hc-h"><h2>${bad ? 'Your phone is blocking reminders' : 'Your phone could make reminders late'}</h2>${L.length === 1 && L[0][0] === 'battery' ? '<button class="lnk" data-act="rem-later">Not now</button>' : ''}</div>${L.map(remRow).join('')}</div>`;
}
const lsGet = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
function remSetHTML() {
  const cur = S.settings.remDay === 'off' ? 'off' : remDay(), T = ['07:00', '07:30', '08:00', '08:30', '09:00', '09:30', '10:00', '11:00', '12:00', '14:00', '16:00', '18:00', '20:00'];
  if (cur !== 'off' && !T.includes(cur)) T.push(cur);
  let h = `<div class="fld"><label for="s-remday">Reminder for things with no time</label><select class="sel" id="s-remday"><option value="off"${cur === 'off' ? ' selected' : ''}>Off</option>${T.sort().map(t => `<option value="${t}"${t === cur ? ' selected' : ''}>${T2('At ', 'В ')}${t}</option>`).join('')}</select>` +
    '<p class="note-s">Tasks with a date but no time remind you then. Deadlines remind you the day before too.</p></div>';
  if (!NATIVE || !S.perm) return h;
  const bad = remIssues(), P = S.perm, ok = (k, on, l) => `<li class="${on ? 'ok' : 'no'}">${on ? CHECK : I.x}<span>${l}</span></li>`;
  return h + `<div class="fld"><span class="lb">Reminder check</span><ul class="remck">${ok('notif', P.notifications === 'granted', 'Notifications allowed')}${P.reminders === undefined ? '' : ok('chan', P.reminders !== false, 'Task reminders switched on')}${ok('exact', P.exact !== false, 'Exact times allowed')}${ok('battery', P.battery !== false, 'Runs in the background')}</ul>` +
    bad.map(remRow).join('') + `<button class="btn" data-act="rem-test">Send a test reminder</button><p class="note-s" id="rem-tn">${S.remTest && Date.now() - S.remTest.at < 6e4 ? 'If nothing came, check that Do Not Disturb is off and the volume is up.' : 'It comes in about 10 seconds. Lock your phone to see it properly.'}</p></div>`;
}

/* ---------- clicks ---------- */
function remAct(act, b) {
  const v = b && b.dataset ? b.dataset.v : undefined;
  switch (act) {
    case 'hq-task': askDone(true); break;
    case 'hq-habit': askDone(false); break;
    case 'hd-day': { const x = S.habits.get(b.dataset.hid), L = hDays(x) || [], d = +v; if (!x) break;
      if (L.includes(d) && L.length === 1) { toast('Pick at least one day'); break; } // a habit always has a day
      const n = L.includes(d) ? L.filter(k => k !== d) : L.concat(d).sort(); putHabit(Object.assign(clone(x), { days: n })); renderSheet(); break; }
    case 'nq-set': { const t = taskById(S.nqt); closeSheet(); if (t) { const t1 = Object.assign(clone(t), { nq: v }); putTask(t1); toast(remLine(t1)); } S.nqt = null; break; }
    case 'tri': triDo(b.closest('[data-id]').dataset.id, v); break;
    case 'hfix-open': S.hfx = {}; openSheet('hfix'); break;
    case 'hfix-go': hfixGo(); break;
    case 'hfix-no': { const was = S.settings.hkeep || {}, k = Object.assign({}, was); hfixList().forEach(o => { k[o.x.id] = 1; }); S.settings.hkeep = k; saveSettings(); render(); toast('Left as they are', () => { S.settings.hkeep = was; saveSettings(); render(); }); break; }
    case 'rem-later': try { localStorage.setItem('vasek.batHide', String(Date.now())); } catch (_) {} render(); break;
    case 'rem-test': { const at = Date.now() + 10000; S.remTest = { id: 'test' + at, at, title: T2('It works', 'Всё работает'), text: T2('This is what a Dingus reminder looks like.', 'Так выглядит напоминание Dingus.'), kind: 'task' }; RMS = ''; remindSync(); toast('Test reminder on its way. Lock your phone to see it.'); setTimeout(() => { if (S.sheet === 'settings') renderSheet(); }, 14000); break; }
    default: return copyAct(act, v);
  }
  return true;
}
function remChange(e) {
  const t = e.target;
  if (t.id === 's-remday') { S.settings.remDay = t.value; saveSettings(); remindSync(); return true; }
  if (t.dataset && t.dataset.hfx) { S.hfx = S.hfx || {}; if (t.checked) delete S.hfx[t.dataset.hfx]; else S.hfx[t.dataset.hfx] = 1; renderSheet(); return true; }
  return false;
}
const remSheet = k => k === 'hask' ? haskHTML() : k === 'nqask' ? nqHTML() : k === 'hfix' ? hfixHTML() : copySheet(k);

/* =====================================================================================================
   HOW ALARMS STOP
   Four ways: tap, hold, swipe, or a challenge (maths, a sentence, memory, shaking). Your usual way is set once, for every
   alarm, with a different one at weekends if you like. Any alarm can have its own instead.
   Data: settings.sleep { stop, stopWe (weekends, or missing for the same), chal, chalLvl }; on an alarm: stop: 'usual',
   'tap', 'hold', 'swipe' or 'chal', next to the older task and lvl. An alarm from before 24/12/2026 has no "stop": one with
   a task keeps it as its own challenge, the rest follow your usual way.
   What rings gets the finished answer ("stop", "task", "lvl"), plus "we" when weekends differ. The phone picks by the day
   it rings, and looks again after a snooze, so changing an alarm to tap also counts for one that's already snoozed.
   ===================================================================================================== */
Object.assign(HP, { tap: 'M9 13.5V5.8a1.8 1.8 0 0 1 3.6 0V10.5l4.7 1a2 2 0 0 1 1.6 2.3l-.6 3.5a4.2 4.2 0 0 1-4.1 3.5h-1.3a5 5 0 0 1-3.9-1.9l-3.2-4a1.7 1.7 0 0 1 2.5-2.3z',
  hold: 'M12 3a9 9 0 1 1-8.5 6M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z', swipe: 'M4 6.5v11M8 12h12M15 7l5 5-5 5', chal: 'M5 8h6M8 5v6M14 8h5M6 15l4 4M10 15l-4 4M14 15.5h5M14 18.5h5' });
const STOPS = [['tap', 'Tap', 'Tap Stop once.'], ['hold', 'Hold', 'Hold the button for a second and a half. Hard to do half asleep by accident.'], ['swipe', 'Swipe', 'Slide the button across the screen.'], ['chal', 'Challenge', '']];
const CHALS = [['math', 'Maths', 'Solve 3 sums. Your brain has to wake up to do them.'], ['type', 'Type a sentence', 'Type a short sentence exactly.'], ['memory', 'Memory', 'Remember which squares light up, then tap them. 2 rounds.'], ['shake', 'Shake', 'Shake your phone 30 times.']];
const STOPRU = { tap: 'Касание', hold: 'Удержание', swipe: 'Свайп', chal: 'Задание' }; // not in ru.js: "Hold" means something else in the breathing exercises
const stopName = k => T2((STOPS.find(x => x[0] === k) || STOPS[0])[1], STOPRU[k]), chalName = k => (CHALS.find(x => x[0] === k) || CHALS[0])[1];
const isStop = v => STOPS.some(x => x[0] === v), isChal = v => CHALS.some(x => x[0] === v);
const ownStop = a => isStop(a.stop) ? a.stop : a.stop == null && isChal(a.task) ? 'chal' : null; // null: follows your usual way
function alarmStop(a, we) { // what stops this alarm, on a weekday or at the weekend
  const s = SLP(), own = ownStop(a), stop = own || (we && isStop(s.stopWe) ? s.stopWe : isStop(s.stop) ? s.stop : 'tap');
  return { stop, task: stop !== 'chal' ? 'none' : own && isChal(a.task) ? a.task : isChal(s.chal) ? s.chal : 'math', lvl: (own ? a.lvl : s.chalLvl) || 'normal' };
}
function stopForPhone(a) { // the part of an alarm the phone needs
  const wd = alarmStop(a, false), we = alarmStop(a, true), same = JSON.stringify(wd) === JSON.stringify(we);
  if (natHas('restAlert')) return same ? wd : Object.assign({ we }, wd);
  const at = nextRing(a); return at && V.weekday(V.ymd(new Date(at))) > 5 ? we : wd; // a phone app from before 24/12/2026 knows one answer: the next ring's
}
const usualText = () => { const s = SLP(), a = alarmStop({}, false), b = alarmStop({}, true), n = x => x.stop === 'chal' ? trS(chalName(x.task)) : stopName(x.stop); return n(a) + (s.stopWe && n(a) !== n(b) ? T2(', weekends ', ', в выходные ') + n(b).toLowerCase() : ''); };
const stopTiles = (act, cur, label) => `<div class="stp" role="group" aria-label="${label}">${STOPS.map(([k]) => `<button data-act="${act}" data-v="${k}" aria-pressed="${cur === k}">${hico(k)}<span>${stopName(k)}</span></button>`).join('')}</div>`;
const chalPick = (act, lact, kind, lvl) => `<div class="stc"><div class="seg sm" role="group" aria-label="${stopName('chal')}">${CHALS.map(([v, l]) => `<button data-act="${act}" data-v="${v}" aria-pressed="${kind === v}">${l}</button>`).join('')}</div>` +
  (kind === 'math' ? `<div class="seg sm" role="group" aria-label="How hard">${[['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']].map(([v, l]) => `<button data-act="${lact}" data-v="${v}" aria-pressed="${lvl === v}">${l}</button>`).join('')}</div>` : '') + `<p class="note-s">${(CHALS.find(x => x[0] === kind) || CHALS[0])[2]}</p></div>`;
const OLDAPP = () => NATIVE && !natHas('restAlert') ? `<p class="note-s stold">${T2('Hold and swipe need the newest phone app. Until you install it, they work like Tap.', 'Для удержания и свайпа нужна новая версия приложения. Пока её нет, они работают как касание.')} <button class="lnk" data-act="app-get">Get it</button></p>` : '';
function stopFieldHTML(A) { // in the alarm sheet, right under the time
  const own = ownStop(A), days = A.days || [], we = days.length ? days.every(d => d > 5) : (at => at && V.weekday(V.ymd(new Date(at))) > 5)(nextRing(A)), now = alarmStop(A, we);
  return `<div class="fld"><span class="lb">How it stops</span>${stopTiles('st-own', now.stop, 'How it stops')}` +
    (now.stop === 'chal' ? own ? chalPick('al-task', 'al-lvl', now.task, now.lvl) : '' : '') +
    `<p class="note-s">${own ? `${now.stop === 'chal' ? '' : STOPS.find(x => x[0] === now.stop)[2] + ' '}<span>Only this alarm.</span> <button class="lnk" data-act="st-own" data-v="usual">${T2('Use my usual: ', 'Как обычно: ')}${esc(usualText())}</button>`
      : `${T2('Your usual: ', 'Как обычно: ')}<b>${esc(usualText())}</b>. <span>Pick another for this alarm only.</span>`}</p>${OLDAPP()}</div>`;
}
const ownAlarms = () => alarmList().filter(a => ownStop(a));
function stopRow() { // in the Alarms card
  return `<button class="mrow strow" data-act="st-open" style="${tone(COLORS.lav)}"><span class="cap">${hico(alarmStop({}, false).stop)}</span><span class="rt"><b>How alarms stop</b><small>${esc(usualText())}${ownAlarms().length ? ' · ' + T2(plural(ownAlarms().length, 'alarm') + ' set separately', 'настроено отдельно: ' + ownAlarms().length) : ''}</small></span>${I.chev}</button>`;
}
function stopSetHTML() {
  const s = SLP(), a = alarmStop({}, false), split = isStop(s.stopWe), b = alarmStop({}, true), own = ownAlarms(), chal = a.stop === 'chal' || (split && b.stop === 'chal');
  const say = x => x.stop === 'chal' ? '' : `<p class="note-s">${STOPS.find(y => y[0] === x.stop)[2]}</p>`;
  return `<div class="sh-h"><h2 id="shTitle">How alarms stop</h2>${xBtn}</div><p class="sub">For every alarm, unless you pick another way inside one.</p>` +
    `<div class="fld"><span class="lb">${split ? 'Monday to Friday' : 'Every day'}</span>${stopTiles('st-all', a.stop, split ? 'Monday to Friday' : 'Every day')}${say(a)}</div>` +
    `<label class="tog"><input type="checkbox" id="st-split"${split ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Different at weekends</b><small>For alarms on Saturday and Sunday</small></span></label>` +
    (split ? `<div class="fld"><span class="lb">Saturday and Sunday</span>${stopTiles('st-we', b.stop, 'Saturday and Sunday')}${say(b)}</div>` : '') +
    (chal ? `<div class="fld"><span class="lb">The challenge</span>${chalPick('st-chal', 'st-lvl', isChal(s.chal) ? s.chal : 'math', s.chalLvl || 'normal')}</div>` : '') +
    (own.length ? `<div class="fld"><span class="lb">Alarms set separately</span>${own.map(x => { const w = alarmStop(x, false); return `<div class="cprow"><span><b class="num">${esc(x.t)}</b><small>${esc(trS(daysText(x)))} · ${esc(w.stop === 'chal' ? trS(chalName(w.task)) : stopName(w.stop))}</small></span><button class="btn sm" data-act="st-reset" data-v="${esc(x.id)}">Use my usual</button></div>`; }).join('')}</div>` : '') +
    OLDAPP() + '<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="close">Done</button></div>';
}
function setStop(part) { setSleep(part); alarmSync(); render(); renderSheet(); }
function stopAct(act, b) {
  const v = b && b.dataset ? b.dataset.v : undefined, A = S.aed;
  switch (act) {
    case 'st-open': openSheet('stopset'); break;
    case 'st-own': if (!A) break; A.stop = v; if (v === 'chal' && !isChal(A.task)) { A.task = isChal(SLP().chal) ? SLP().chal : 'math'; A.lvl = A.lvl || 'normal'; } if (v === 'usual') A.task = 'none'; renderSheet(); break;
    case 'st-all': setStop({ stop: v }); break;
    case 'st-we': setStop({ stopWe: v }); break;
    case 'st-chal': setStop({ chal: v }); break;
    case 'st-lvl': setStop({ chalLvl: v }); break;
    case 'st-reset': { const a = alarmList().find(x => x.id === v); if (!a) break; const old = clone(S.sleep.alarms[v]); saveSleep({ alarms: { [v]: Object.assign(clone(old), { stop: 'usual', task: 'none' }) } }); renderSheet(); toast(T2(a.t + ' now stops your usual way', a.t + ': теперь как обычно'), () => { saveSleep({ alarms: { [v]: Object.assign({ stop: null }, old) } }); if (S.sheet === 'stopset') renderSheet(); }); break; }
    case 'app-get': nat('openUrl', { url: 'https://github.com/swaggage/vasek/releases/latest/download/vasek.apk' }).catch(() => {}); break;
    default: return false;
  }
  return true;
}
function stopChange(e) {
  if (e.target.id !== 'st-split') return false;
  setStop({ stopWe: e.target.checked ? (alarmStop({}, false).stop === 'tap' ? 'hold' : 'tap') : '' }); return true;
}
const stopSheet = k => k === 'stopset' ? stopSetHTML() : undefined;
let STOPSIG = '';
function stopWatch() { // your usual way was changed on another device: tell the phone
  const s = SLP(), k = [s.stop, s.stopWe, s.chal, s.chalLvl].join('|'); if (k === STOPSIG) return; STOPSIG = k; alarmSync();
}

/* =====================================================================================================
   THE DAY DIAL (December 2026): your whole day on one 24-hour ring, and a bedside clock at night.
   Midnight is at the bottom, noon at the top, and the day runs clockwise. It replaced the Day Arc on Home and Sleep.
   - Outer line: daylight, from real sunrise to sunset in your town. The sun (or the moon, once it has set) sits on it
     at the time it is now, with your alarms, and today's tasks and events as small marks just inside.
   - The band: your sleep (from Sleep times), the wind-down hour before it, and your last coffee. A thin line inside it
     is the sleep you logged last night.
   - Inside: the energy forecast from delight.js, lower when you owe sleep.
   - Where it can be dragged (its own sheet, and the Sleep tab), the moon moves lights out, the sun moves getting up
     and the grip between them moves both. Letting go saves it, with Undo. Alarms are never changed.
   - Sunrise and sunset are worked out here (Meeus's short formulas, right to about a minute), so it works
     offline and nothing about where you are leaves Dingus. The town comes from the time zone until you pick one.
   - Nothing is drawn while Dingus is off screen: arcTick and nightTick run from beat() and tick() in app.js.
   ===================================================================================================== */

/* ---------- where you are, and the sun there ---------- */
// town|in Russian|latitude|longitude; the first in each time zone is used until you choose
const TOWNS = {
  'Europe/London': 'London|Лондон|51.51|-0.13;Aberdeen|Абердин|57.15|-2.1;Bath|Бат|51.38|-2.36;Belfast|Белфаст|54.6|-5.93;Birmingham|Бирмингем|52.48|-1.9;Bradford|Брэдфорд|53.79|-1.75;Brighton|Брайтон|50.82|-0.14;Bristol|Бристоль|51.45|-2.59;Cambridge|Кембридж|52.21|0.12;Canterbury|Кентербери|51.28|1.08;Cardiff|Кардифф|51.48|-3.18;Coventry|Ковентри|52.41|-1.51;Derby|Дерби|52.92|-1.47;Dundee|Данди|56.46|-2.97;Durham|Дарем|54.78|-1.57;Edinburgh|Эдинбург|55.95|-3.19;Exeter|Эксетер|50.72|-3.53;Glasgow|Глазго|55.86|-4.25;Hull|Халл|53.74|-0.33;Inverness|Инвернесс|57.48|-4.22;Lancaster|Ланкастер|54.05|-2.8;Leeds|Лидс|53.8|-1.55;Leicester|Лестер|52.64|-1.13;Lincoln|Линкольн|53.23|-0.54;Liverpool|Ливерпуль|53.41|-2.98;Luton|Лутон|51.88|-0.42;Manchester|Манчестер|53.48|-2.24;Milton Keynes|Милтон-Кинс|52.04|-0.76;Newcastle|Ньюкасл|54.98|-1.61;Northampton|Нортгемптон|52.24|-0.9;Norwich|Норидж|52.63|1.3;Nottingham|Ноттингем|52.95|-1.15;Oxford|Оксфорд|51.75|-1.26;Peterborough|Питерборо|52.57|-0.24;Plymouth|Плимут|50.38|-4.14;Portsmouth|Портсмут|50.8|-1.09;Preston|Престон|53.76|-2.7;Reading|Рединг|51.45|-0.97;Sheffield|Шеффилд|53.38|-1.47;Southampton|Саутгемптон|50.9|-1.4;Stoke-on-Trent|Сток-он-Трент|53|-2.18;Sunderland|Сандерленд|54.91|-1.38;Swansea|Суонси|51.62|-3.94;Swindon|Суиндон|51.56|-1.78;Wolverhampton|Вулвергемптон|52.59|-2.13;York|Йорк|53.96|-1.08',
  'Europe/Dublin': 'Dublin|Дублин|53.35|-6.26;Cork|Корк|51.9|-8.47;Galway|Голуэй|53.27|-9.05;Limerick|Лимерик|52.66|-8.63',
  'Europe/Lisbon': 'Lisbon|Лиссабон|38.72|-9.14;Faro|Фару|37.02|-7.93;Porto|Порту|41.15|-8.61',
  'Atlantic/Canary': 'Las Palmas|Лас-Пальмас|28.12|-15.43;Santa Cruz de Tenerife|Санта-Крус-де-Тенерифе|28.46|-16.25', 'Atlantic/Reykjavik': 'Reykjavik|Рейкьявик|64.15|-21.94',
  'Europe/Paris': 'Paris|Париж|48.86|2.35;Bordeaux|Бордо|44.84|-0.58;Lille|Лилль|50.63|3.06;Lyon|Лион|45.76|4.84;Marseille|Марсель|43.3|5.37;Nice|Ницца|43.7|7.27;Strasbourg|Страсбург|48.57|7.75;Toulouse|Тулуза|43.6|1.44',
  'Europe/Madrid': 'Madrid|Мадрид|40.42|-3.7;Alicante|Аликанте|38.35|-0.48;Barcelona|Барселона|41.39|2.17;Malaga|Малага|36.72|-4.42;Palma|Пальма|39.57|2.65;Seville|Севилья|37.39|-5.98;Valencia|Валенсия|39.47|-0.38',
  'Europe/Berlin': 'Berlin|Берлин|52.52|13.41;Cologne|Кёльн|50.94|6.96;Frankfurt|Франкфурт|50.11|8.68;Hamburg|Гамбург|53.55|9.99;Munich|Мюнхен|48.14|11.58;Stuttgart|Штутгарт|48.78|9.18',
  'Europe/Rome': 'Rome|Рим|41.9|12.5;Bologna|Болонья|44.49|11.34;Milan|Милан|45.46|9.19;Naples|Неаполь|40.85|14.27;Palermo|Палермо|38.12|13.36;Turin|Турин|45.07|7.69;Venice|Венеция|45.44|12.32',
  'Europe/Amsterdam': 'Amsterdam|Амстердам|52.37|4.9', 'Europe/Brussels': 'Brussels|Брюссель|50.85|4.35', 'Europe/Luxembourg': 'Luxembourg|Люксембург|49.61|6.13', 'Europe/Zurich': 'Zurich|Цюрих|47.38|8.54;Geneva|Женева|46.2|6.15',
  'Europe/Vienna': 'Vienna|Вена|48.21|16.37;Salzburg|Зальцбург|47.81|13.04', 'Europe/Prague': 'Prague|Прага|50.08|14.44;Brno|Брно|49.2|16.61', 'Europe/Bratislava': 'Bratislava|Братислава|48.15|17.11', 'Europe/Budapest': 'Budapest|Будапешт|47.5|19.04',
  'Europe/Warsaw': 'Warsaw|Варшава|52.23|21.01;Gdansk|Гданьск|54.35|18.65;Krakow|Краков|50.06|19.94;Wroclaw|Вроцлав|51.11|17.04', 'Europe/Copenhagen': 'Copenhagen|Копенгаген|55.68|12.57', 'Europe/Oslo': 'Oslo|Осло|59.91|10.75;Bergen|Берген|60.39|5.32;Tromso|Тромсё|69.65|18.96',
  'Europe/Stockholm': 'Stockholm|Стокгольм|59.33|18.07;Gothenburg|Гётеборг|57.71|11.97;Malmo|Мальмё|55.6|13', 'Europe/Helsinki': 'Helsinki|Хельсинки|60.17|24.94', 'Europe/Tallinn': 'Tallinn|Таллин|59.44|24.75', 'Europe/Riga': 'Riga|Рига|56.95|24.11', 'Europe/Vilnius': 'Vilnius|Вильнюс|54.69|25.28',
  'Europe/Belgrade': 'Belgrade|Белград|44.79|20.45', 'Europe/Zagreb': 'Zagreb|Загреб|45.81|15.98;Split|Сплит|43.51|16.44', 'Europe/Ljubljana': 'Ljubljana|Любляна|46.06|14.51', 'Europe/Podgorica': 'Podgorica|Подгорица|42.44|19.26', 'Europe/Athens': 'Athens|Афины|37.98|23.73;Heraklion|Ираклион|35.34|25.14;Thessaloniki|Салоники|40.64|22.94',
  'Europe/Sofia': 'Sofia|София|42.7|23.32;Varna|Варна|43.21|27.91', 'Europe/Bucharest': 'Bucharest|Бухарест|44.43|26.1', 'Europe/Chisinau': 'Chisinau|Кишинёв|47.01|28.86', 'Europe/Kiev': 'Kyiv|Киев|50.45|30.52;Dnipro|Днепр|48.46|35.05;Kharkiv|Харьков|49.99|36.23;Lviv|Львов|49.84|24.03;Odesa|Одесса|46.48|30.73',
  'Europe/Minsk': 'Minsk|Минск|53.9|27.56;Brest|Брест|52.1|23.7;Gomel|Гомель|52.44|30.98;Grodno|Гродно|53.68|23.83;Vitebsk|Витебск|55.18|30.2', 'Europe/Malta': 'Valletta|Валлетта|35.9|14.51', 'Asia/Nicosia': 'Nicosia|Никосия|35.17|33.36;Limassol|Лимасол|34.68|33.04',
  'Europe/Istanbul': 'Istanbul|Стамбул|41.01|28.98;Ankara|Анкара|39.93|32.86;Antalya|Анталья|36.9|30.71;Izmir|Измир|38.42|27.14', 'Europe/Kaliningrad': 'Kaliningrad|Калининград|54.71|20.51',
  'Europe/Moscow': 'Moscow|Москва|55.75|37.62;Arkhangelsk|Архангельск|64.54|40.54;Kazan|Казань|55.79|49.12;Krasnodar|Краснодар|45.04|38.98;Murmansk|Мурманск|68.97|33.08;Nizhny Novgorod|Нижний Новгород|56.33|44;Rostov-on-Don|Ростов-на-Дону|47.24|39.71;Saint Petersburg|Санкт-Петербург|59.94|30.31;Sochi|Сочи|43.6|39.73;Voronezh|Воронеж|51.67|39.2;Yaroslavl|Ярославль|57.63|39.87',
  'Europe/Samara': 'Samara|Самара|53.2|50.15', 'Europe/Saratov': 'Saratov|Саратов|51.53|46.03', 'Europe/Volgograd': 'Volgograd|Волгоград|48.71|44.51', 'Asia/Yekaterinburg': 'Yekaterinburg|Екатеринбург|56.84|60.61;Chelyabinsk|Челябинск|55.16|61.4;Perm|Пермь|58.01|56.25;Tyumen|Тюмень|57.15|65.53;Ufa|Уфа|54.74|55.97',
  'Asia/Omsk': 'Omsk|Омск|54.99|73.37', 'Asia/Novosibirsk': 'Novosibirsk|Новосибирск|55.03|82.92', 'Asia/Krasnoyarsk': 'Krasnoyarsk|Красноярск|56.01|92.87', 'Asia/Irkutsk': 'Irkutsk|Иркутск|52.29|104.28', 'Asia/Yakutsk': 'Yakutsk|Якутск|62.03|129.73', 'Asia/Vladivostok': 'Vladivostok|Владивосток|43.12|131.89;Khabarovsk|Хабаровск|48.48|135.07',
  'Asia/Tbilisi': 'Tbilisi|Тбилиси|41.72|44.79;Batumi|Батуми|41.65|41.64', 'Asia/Yerevan': 'Yerevan|Ереван|40.18|44.51', 'Asia/Baku': 'Baku|Баку|40.41|49.87', 'Asia/Almaty': 'Almaty|Алматы|43.24|76.95;Astana|Астана|51.17|71.45', 'Asia/Tashkent': 'Tashkent|Ташкент|41.3|69.24', 'Asia/Bishkek': 'Bishkek|Бишкек|42.87|74.59',
  'Asia/Jerusalem': 'Jerusalem|Иерусалим|31.77|35.21;Haifa|Хайфа|32.79|34.99;Tel Aviv|Тель-Авив|32.09|34.78', 'Asia/Dubai': 'Dubai|Дубай|25.2|55.27;Abu Dhabi|Абу-Даби|24.45|54.38', 'Asia/Calcutta': 'Delhi|Дели|28.61|77.21;Bengaluru|Бангалор|12.97|77.59;Goa|Гоа|15.49|73.83;Mumbai|Мумбаи|19.08|72.88',
  'Asia/Bangkok': 'Bangkok|Бангкок|13.76|100.5;Phuket|Пхукет|7.88|98.39', 'Asia/Saigon': 'Ho Chi Minh City|Хошимин|10.82|106.63;Hanoi|Ханой|21.03|105.85', 'Asia/Singapore': 'Singapore|Сингапур|1.35|103.82', 'Asia/Hong_Kong': 'Hong Kong|Гонконг|22.32|114.17', 'Asia/Shanghai': 'Beijing|Пекин|39.9|116.41;Shanghai|Шанхай|31.23|121.47',
  'Asia/Makassar': 'Bali|Бали|-8.65|115.22', 'Asia/Seoul': 'Seoul|Сеул|37.57|126.98', 'Asia/Tokyo': 'Tokyo|Токио|35.68|139.69;Osaka|Осака|34.69|135.5', 'Australia/Melbourne': 'Melbourne|Мельбурн|-37.81|144.96', 'Australia/Sydney': 'Sydney|Сидней|-33.87|151.21', 'Australia/Brisbane': 'Brisbane|Брисбен|-27.47|153.03', 'Australia/Perth': 'Perth|Перт|-31.95|115.86',
  'Pacific/Auckland': 'Auckland|Окленд|-36.85|174.76', 'Africa/Cairo': 'Cairo|Каир|30.04|31.24', 'Africa/Casablanca': 'Marrakesh|Марракеш|31.63|-7.99', 'Africa/Johannesburg': 'Johannesburg|Йоханнесбург|-26.2|28.05;Cape Town|Кейптаун|-33.92|18.42',
  'America/New_York': 'New York|Нью-Йорк|40.71|-74.01;Boston|Бостон|42.36|-71.06;Miami|Майами|25.76|-80.19;Washington|Вашингтон|38.91|-77.04', 'America/Toronto': 'Toronto|Торонто|43.65|-79.38;Montreal|Монреаль|45.5|-73.57', 'America/Chicago': 'Chicago|Чикаго|41.88|-87.63;Austin|Остин|30.27|-97.74', 'America/Denver': 'Denver|Денвер|39.74|-104.99',
  'America/Los_Angeles': 'Los Angeles|Лос-Анджелес|34.05|-118.24;San Francisco|Сан-Франциско|37.77|-122.42;Seattle|Сиэтл|47.61|-122.33', 'America/Vancouver': 'Vancouver|Ванкувер|49.28|-123.12', 'America/Mexico_City': 'Mexico City|Мехико|19.43|-99.13', 'America/Sao_Paulo': 'Sao Paulo|Сан-Паулу|-23.55|-46.63', 'America/Buenos_Aires': 'Buenos Aires|Буэнос-Айрес|-34.6|-58.38',
};
const TZOLD = { 'Europe/Kyiv': 'Europe/Kiev', 'Asia/Kolkata': 'Asia/Calcutta', 'Asia/Ho_Chi_Minh': 'Asia/Saigon', 'America/Argentina/Buenos_Aires': 'America/Buenos_Aires', 'Asia/Famagusta': 'Asia/Nicosia', 'Europe/Belfast': 'Europe/London' };
function townsHere() { // read each time: the time zone changes when you travel, and the town goes with it
  let z = ''; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (_) {}
  return (TOWNS[TZOLD[z] || z] || '').split(';').filter(Boolean).map(x => { const [n, ru, la, lo] = x.split('|'); return { n, ru, la: +la, lo: +lo }; });
}
function town() { const L = townsHere(), t = SLP().town; return L.find(x => x.n === t) || L[0] || null; }
/* Sunrise, sunset and the ends of twilight on a day, in minutes after midnight on this device's clock.
   up: the sun never sets that day; down: it never rises (Tromsø in winter). */
function sunTimes(ds, la, lo) {
  const R = Math.PI / 180, DAY = 864e5, Y2K = Date.UTC(2000, 0, 1, 12), n = Math.round((V.toDate(ds).getTime() - Y2K) / DAY + lo / 360); // days since 1 January 2000, counted at noon there
  const sun = j => { // how far north the sun stands, and how early or late it is against the clock
    const M = (357.5291 + .98560028 * j) * R, L = M + (1.9148 * Math.sin(M) + .02 * Math.sin(2 * M) + .0003 * Math.sin(3 * M) + 282.9372 + .0000471 * j) * R;
    return { dec: Math.asin(Math.sin(L) * Math.sin(23.4397 * R)), eq: .0053 * Math.sin(M) - .0069 * Math.sin(2 * L) };
  };
  const noon = j => n - lo / 360 + sun(j).eq, mid = noon(n), at = j => { const d = new Date(Y2K + j * DAY); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; };
  const turn = (alt, j) => { const d = sun(j).dec; return (Math.sin(alt * R) - Math.sin(la * R) * Math.sin(d)) / (Math.cos(la * R) * Math.cos(d)); };
  const edge = (alt, side) => { let j = mid; for (let i = 0; i < 3; i++) { const c = turn(alt, j); if (Math.abs(c) > 1) return null; j = noon(j) + side * Math.acos(c) / R / 360; } return at(j); };
  const rise = edge(-.833, -1), set = edge(-.833, 1), dawn = edge(-6, -1), dusk = edge(-6, 1), ok = rise != null && set != null, tw = ok && dawn != null && dusk != null, c = turn(-.833, mid);
  return { noon: at(mid), rise: ok ? rise : null, set: ok ? set : null, dawn: tw ? dawn : null, dusk: tw ? dusk : null, up: !ok && c < 0, down: !ok && c >= 0 };
}
let SUNC = {};
function sunToday() {
  const p = town(); if (!p) return null;
  const k = todayStr() + p.n + new Date().getTimezoneOffset(); if (SUNC.k !== k) SUNC = { k, v: sunTimes(todayStr(), p.la, p.lo) };
  return SUNC.v;
}
const within = (m, a, b) => { const n = x => ((x % 1440) + 1440) % 1440; return n(m - a) < n(b - a); };
const sunUp = (n, sun) => !sun ? skyOf(n) !== 'night' : sun.up || (!sun.down && within(n, sun.rise, sun.set));
function dialSky(n, sun) { // the card's colour follows the real sun where you are
  if (!sun || sun.up || sun.down) return skyOf(n);
  if (within(n, sun.dawn ?? sun.rise - 40, sun.rise + 60)) return 'dawn';
  if (within(n, sun.set - 60, sun.dusk ?? sun.set + 40)) return 'dusk';
  return within(n, sun.rise, sun.set) ? 'day' : 'night';
}

/* ---------- what goes on it ---------- */
function dialDay(plan) { // plan: { wake, need } while a handle is being dragged
  const t = sleepTimes(plan ? Object.assign(SLP(), plan) : SLP()), E = energyDay(t), now = Date.now(), td = todayStr(), ln = ((S.sleep && S.sleep.nights) || {})[td];
  const alarms = alarmList().filter(a => a.on).map(a => nextRing(a)).filter(at => at && at - now < 864e5).sort((a, b) => a - b).map(at => ({ at, m: V.toMin(hhmm(at)) }));
  const marks = itemsOn(td).filter(o => o.start).map(o => ({ m: V.toMin(o.start), c: look(o.t).c, done: o.done }))
    .concat(extOn(td).filter(e => !e.all).map(e => ({ m: e.s, c: 'var(--mut)', done: false })));
  return { t, E, sun: sunToday(), n: nowMin(), alarms, marks, caf: V.toMin(cafTime()), last: ln && ln.bed && ln.wake ? [V.toMin(hhmm(ln.bed)), V.toMin(hhmm(ln.wake))] : null };
}
const dialAsleep = D => within(D.n, D.t.lo, D.t.w);
function dialNext(D) { // the line in the middle: the next thing that matters
  const left = m => hm(((m - D.n) % 1440 + 1440) % 1440), a = D.alarms[0];
  if (dialAsleep(D)) return a && (a.at - Date.now()) < 14 * 3600e3 ? [T2('Alarm in', 'Будильник через'), left(a.m)] : [T2('Get up in', 'Подъём через'), left(D.t.w)];
  if (within(D.n, D.t.wd, D.t.lo)) return [T2('Lights out in', 'Отбой через'), left(D.t.lo)];
  return [T2('Wind down in', 'Готовиться ко сну через'), left(D.t.wd)];
}
function dialSays(D) { // for a screen reader
  const s = D.sun, L = [T2('24-hour dial', 'Циферблат на 24 часа'), T2('sleep ', 'сон ') + V.fromMin(D.t.lo) + '–' + D.wake];
  if (s && s.rise != null) L.push(T2('daylight ', 'светло ') + mClock(Math.round(s.rise)) + '–' + mClock(Math.round(s.set)));
  if (D.alarms[0]) L.push(T2('next alarm ', 'будильник ') + V.fromMin(D.alarms[0].m));
  return L.join(', ');
}

/* ---------- drawing it ---------- */
const DL = { C: 160, SUN: 148, MK: 138, BAND: 121, BW: 22, LAST: 106, E0: 66, E1: 32 };
const dlPt = (m, r) => { const a = (m / 1440 * 360 + 90) * Math.PI / 180; return [DL.C + r * Math.cos(a), DL.C + r * Math.sin(a)]; };
const dlXY = (m, r) => dlPt(m, r).map(x => x.toFixed(1)).join(' ');
const dlLen = (a, b) => (((b - a) % 1440) + 1440) % 1440;
const dlArc = (a, b, r) => `M${dlXY(a, r)}A${r} ${r} 0 ${dlLen(a, b) > 720 ? 1 : 0} 1 ${dlXY(b, r)}`;
const dlCap = (a, b, r, w) => { const c = w / 2 / r / Math.PI * 720; return dlLen(a, b) > 2 * c + 1 ? dlArc(a + c, b - c, r) : `M${dlXY((a + dlLen(a, b) / 2), r)}h.01`; }; // round ends that finish exactly on the time
const DGL = { bell: 'M-3.6 2.4h7.2M-2.8 2.2V-.6a2.8 2.8 0 0 1 5.6 0v2.8M-.8 4.2h1.6', cup: 'M-3.6-1.6h5.6v2.6a2.4 2.4 0 0 1-2.4 2.4h-.8a2.4 2.4 0 0 1-2.4-2.4zM2-.8h.8a1.2 1.2 0 0 1 0 2.6H2M-1.8-4.6v1M.4-4.6v1',
  moon: 'M4.4 1.3A4.6 4.6 0 0 1-1.3-4.4a4.6 4.6 0 1 0 5.7 5.7z' };
const dlDot = (m, r, size, cls, g) => { const [x, y] = dlPt(m, r); return `<g class="${cls}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="${size}"/><path d="${DGL[g]}"/></g>`; };
function dialSVG(D, o = {}) {
  const { t, E, sun } = D, id = o.id || 'h', slept = dlLen(t.lo, t.w), mid = t.lo + slept / 2, asleep = dialAsleep(D);
  let h = `<svg class="dl-svg" viewBox="0 0 320 320" aria-hidden="true"><defs><radialGradient id="dlg-${id}" gradientUnits="userSpaceOnUse" cx="160" cy="160" r="${DL.E0 + DL.E1}"><stop offset="${(DL.E0 / (DL.E0 + DL.E1)).toFixed(2)}" stop-color="#5CE1C0" stop-opacity=".06"/><stop offset="1" stop-color="#5CE1C0" stop-opacity=".62"/></radialGradient></defs>`;
  // daylight
  h += `<circle class="dl-dark" cx="160" cy="160" r="${DL.SUN}"/>`;
  if (sun && sun.up) h += `<circle class="dl-day" cx="160" cy="160" r="${DL.SUN}"/>`;
  else if (sun && !sun.down) {
    if (sun.dawn != null) h += `<path class="dl-twi" d="${dlArc(sun.dawn, sun.rise, DL.SUN)}"/><path class="dl-twi" d="${dlArc(sun.set, sun.dusk, DL.SUN)}"/>`;
    h += `<path class="dl-day" d="${dlArc(sun.rise, sun.set, DL.SUN)}"/>`;
  }
  // the band: wind-down, then sleep on top of its end
  h += `<circle class="dl-track" cx="160" cy="160" r="${DL.BAND}" stroke-width="${DL.BW}"/>`;
  if (!o.night) h += `<path class="dl-wind" d="${dlCap(t.wd, t.lo + 26, DL.BAND, DL.BW)}" stroke-width="${DL.BW}"/>`;
  const band = dlCap(t.lo, t.w, DL.BAND, DL.BW);
  h += `<path class="dl-gap" d="${band}" stroke-width="${DL.BW + 5}"/><path class="dl-sleep${o.grab ? ' dl-grab' : ''}" d="${band}" stroke-width="${DL.BW}"/>`;
  if (o.night && asleep) h += `<path class="dl-left" d="${dlCap(D.n, t.w, DL.BAND, DL.BW)}" stroke-width="${DL.BW}"/>`; // how much of the night is left
  // 0, 6, 12 and 18 are engraved on the band, unless something sits there
  const busy = (o.night ? [] : [D.caf]).concat(o.grab ? [t.lo, t.w, mid] : [mid]), near = (a, b, d) => Math.min(dlLen(a, b), dlLen(b, a)) < d;
  for (const m of [0, 360, 720, 1080]) {
    if (busy.some(x => near(m, x, 62)) || near(m, t.lo, 34) || near(m, t.w, 34)) continue;
    const [x, y] = dlPt(m, DL.BAND); h += `<text class="dl-num${within(m, t.lo, t.w) ? ' on' : ''}" x="${x.toFixed(1)}" y="${(y + 4.2).toFixed(1)}" text-anchor="middle">${V.pad(m / 60)}</text>`;
  }
  if (!o.grab) h += dlDot(mid, DL.BAND, 0, 'dl-moon', 'moon');
  let tk = ''; for (let k = 0; k < 24; k++) { if (!o.night && D.last && within(k * 60, D.last[0] - 20, D.last[1] + 20)) continue; tk += `M${dlXY(k * 60, 104)}L${dlXY(k * 60, k % 6 ? 101 : 98)}`; }
  h += `<path class="dl-ticks" d="${tk}"/>`;
  if (!o.night) {
    if (D.last) h += `<path class="dl-last" d="${dlArc(D.last[0], D.last[1], DL.LAST)}"/>`;
    // energy: how far the curve stands off the inner circle
    let top = ''; const end = Math.min(E.LO, E.W + 1380), span = end - E.W; for (let i = 0; i <= 96; i++) { const m = E.W + span * i / 96; // after a very late start the forecast can be longer than a day: it stops before it meets itself
      top += (i ? 'L' : 'M') + dlXY(m, DL.E0 + DL.E1 * energyAt(E, m)); }
    h += `<path d="${top}L${dlXY(end, DL.E0)}A${DL.E0} ${DL.E0} 0 ${span > 720 ? 1 : 0} 0 ${dlXY(E.W, DL.E0)}Z" fill="url(#dlg-${id})"/><path class="dl-energy" d="${top}"/>`;
    const nn = arcNow(E); if (nn >= E.W && nn <= end) { const [x, y] = dlPt(nn, DL.E0 + DL.E1 * energyAt(E, nn)); h += `<circle class="dl-dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.4"/>`; }
    for (const k of D.marks) h += `<path class="dl-mk${k.done ? ' dn' : ''}" d="M${dlXY(k.m, DL.MK - 3)}L${dlXY(k.m, DL.MK + 3)}" stroke="${k.c}"/>`;
    h += dlDot(D.caf, DL.BAND, 8.5, 'dl-caf', 'cup');
  }
  for (const a of D.alarms.slice(0, 4).reverse()) h += a === D.alarms[0] ? dlDot(a.m, DL.SUN, 9.5, 'dl-bell', 'bell') : `<circle class="dl-bell2" cx="${dlPt(a.m, DL.SUN)[0].toFixed(1)}" cy="${dlPt(a.m, DL.SUN)[1].toFixed(1)}" r="4"/>`;
  return h + `<path class="dl-now" d="M${dlXY(D.n, DL.BAND - DL.BW / 2 - 3)}L${dlXY(D.n, DL.SUN - 6)}"/></svg>`;
}
/* The lion and the cat, asleep on each other. The cat is your own companion's colours; the lion keeps the tongue
   from its photo. */
const napCat = (c, st, belly, cl, line = '#3A1E16') => // your cat asleep, also on the safe in Money
  `<g class="nap-c"><path d="M104 64c2-22 20-32 40-31 21 1 32 16 29 33-2 8-9 9-16 9h-38c-9 0-15-3-15-11z" fill="${c}"/><path d="M141 35q2 5 0 10M151 36q1 5-1 10M160 41q0 5-3 9" fill="none" stroke="${st}" stroke-width="2.8" stroke-linecap="round"/>` +
  `<path d="M168 66c6 12-6 20-20 17-6-1-10-4-14-7" fill="none" stroke="${c}" stroke-width="8" stroke-linecap="round"/><path d="M147 87l2-7M156 84.500l0-7" stroke="${st}" stroke-width="2.6" stroke-linecap="round"/>` +
  `<path d="M100 45l1-17 12 9zM131 45l-1-17-12 9z" fill="${c}"/><path d="M102.5 41l.8-9 6.5 5zM128.5 41l-.8-9-6.5 5z" fill="#F29AA6" opacity=".85"/><ellipse cx="115.5" cy="53" rx="19" ry="16" fill="${c}"/><path d="M112 39.500v5.500M116 38.800v6M120 39.500v5.5" stroke="${st}" stroke-width="2.2" stroke-linecap="round"/>` +
  `<path d="M102.5 53q4 3.8 8 0M120.5 53q4 3.8 8 0" fill="none" stroke="${cl}" stroke-width="2.2" stroke-linecap="round"/><ellipse cx="115.5" cy="60" rx="7.5" ry="5" fill="${belly}"/><path d="M113.5 57h4l-2 2.500z" fill="#F29AA6"/><path d="M112.5 61q1.5 1.5 3 0q1.5 1.5 3 0" fill="none" stroke="${line}" stroke-width="1.5" stroke-linecap="round"/>` +
  `<ellipse cx="106" cy="70" rx="8" ry="4.5" fill="${belly}"/><ellipse cx="124" cy="71" rx="8" ry="4.5" fill="${belly}"/></g>`;
function napSVG() {
  const [kind, c, st, belly] = petBeast().fur, dark = kind === 'midnight', L = '#E9A650', M = '#9A5426', M2 = '#7B3F1B', B = '#FFE3BC', line = '#3A1E16', cl = dark ? '#E9E4FF' : line;
  let mane = ''; for (let i = 0; i < 13; i++) { const a = i / 13 * Math.PI * 2; mane += `<circle cx="${(62 + 31 * Math.cos(a)).toFixed(1)}" cy="${(74 + 28 * Math.sin(a)).toFixed(1)}" r="11.5"/>`; }
  return `<svg class="nap" viewBox="0 0 200 128" aria-hidden="true"><g class="nap-l"><path d="M172 112c18 0 24-14 15-24" fill="none" stroke="${L}" stroke-width="7" stroke-linecap="round"/><path d="M182 92c-5-9 2-16 8-16 5 6 6 14-1 19z" fill="${M2}"/>` +
    `<path d="M58 118C54 82 88 62 124 62c38 0 58 26 54 48-2 9-10 10-18 10H70c-7 0-11 0-12-2z" fill="${L}"/><path d="M148 120c-14-6-14-26 2-32 18-6 32 8 28 24-2 8-10 9-30 8z" fill="#DD9640"/><ellipse cx="146" cy="117" rx="17" ry="6.5" fill="${B}"/>` +
    `<g fill="${M}">${mane}</g><circle cx="62" cy="74" r="32" fill="${M2}"/><circle cx="38" cy="52" r="8" fill="${L}"/><circle cx="86" cy="52" r="8" fill="${L}"/><circle cx="38" cy="52.5" r="4" fill="#F2B7A0"/><circle cx="86" cy="52.5" r="4" fill="#F2B7A0"/>` +
    `<ellipse cx="62" cy="77" rx="27" ry="24" fill="${L}"/><path d="M57 55q2 5 0 9M62 53.5v10M67 55q-2 5 0 9" fill="none" stroke="${M}" stroke-width="2.6" stroke-linecap="round"/>` +
    `<path d="M41 77q6 5.5 12 0M71 77q6 5.5 12 0" fill="none" stroke="${line}" stroke-width="2.8" stroke-linecap="round"/><ellipse cx="62" cy="89" rx="14" ry="9.5" fill="${B}"/><path d="M60 92.5q3 9 6.5 0z" fill="#F28C9A"/>` +
    `<path d="M57 82h10l-5 5.5z" fill="#7A3B2C"/><path d="M55.5 90.5q3.2 3 6.5 0q3.3 3 6.5 0" fill="none" stroke="${line}" stroke-width="2" stroke-linecap="round"/><ellipse cx="42" cy="114" rx="16" ry="7.5" fill="${B}"/><ellipse cx="80" cy="115" rx="16" ry="7" fill="${B}"/></g>` +
    napCat(c, st, belly, cl) + `<g class="nap-z" fill="currentColor"><text x="140" y="24" font-size="15">z</text><text x="152" y="13" font-size="11">z</text></g></svg>`;
}
const SUNI = '<svg class="i" viewBox="0 0 24 24"><path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2.500M12 19.500V22M2 12h2.500M19.5 12H22M4.9 4.900l1.8 1.800M17.3 17.300l1.8 1.800M4.9 19.100l1.8-1.800M17.3 6.700l1.8-1.8"/></svg>';
const GRIPI = '<svg class="i" viewBox="0 0 24 24"><path d="M9 7v10M15 7v10"/></svg>';
const dlPos = (m, r) => { const [x, y] = dlPt(m, r); return `left:${(x / 3.2).toFixed(2)}%;top:${(y / 3.2).toFixed(2)}%`; };
function dialMid(D, o) { // what the middle of the ring says
  if (o.plan) return `<b class="num">${hm(D.t.need)}</b><small>${T2('of sleep', 'сна')}</small><small class="num dl-pl">${V.fromMin(D.t.lo)}–${D.wake}</small>`;
  const nx = dialNext(D), clock = V.fromMin(D.n);
  if (o.night) return napSVG();
  if (dialAsleep(D) || inBed()) return napSVG() + `<b class="num sm">${clock}</b><small>${nx[0]} <span class="nw">${nx[1]}</span></small>`;
  return `<b class="num">${clock}</b><small>${nx[0]} <span class="nw">${nx[1]}</span></small>`;
}
function dialHandles(D) {
  const lo = V.fromMin(D.t.lo), H = [['lo', D.t.lo + 21, I.moon, T2('Lights out', 'Отбой'), lo, D.t.lo], ['both', D.t.lo + dlLen(D.t.lo, D.t.w) / 2, GRIPI, T2('Move all your sleep', 'Сдвинуть весь сон'), lo + '–' + D.wake, D.t.lo], ['w', D.t.w - 21, SUNI, T2('Get up', 'Подъём'), D.wake, D.t.w]];
  return H.map(([k, m, ic, l, txt, v]) => `<span class="dl-h ${k}" data-k="${k}" role="slider" tabindex="0" aria-label="${l}" aria-valuemin="0" aria-valuemax="1439" aria-valuenow="${v}" aria-valuetext="${txt}" style="${dlPos(m, DL.BAND)}"><i>${ic}</i></span>`).join('');
}
function dialIn(D, o) {
  return dialSVG(D, o) + `<i class="aorb${sunUp(D.n, D.sun) ? '' : ' moon'}"${o.id === 'h' ? ' id="arcOrb"' : ''} style="${dlPos(D.n, DL.SUN)}"></i><span class="dl-c${o.plan ? ' pl' : ''}">${dialMid(D, o)}</span>`;
}
function dialFig(D, o = {}) { // o: id 'h' Home, 's' Sleep, 'b' its sheet, 'n' the bedside clock; grab: it can be dragged
  return `<span class="dl-fig${o.grab ? ' grab' : ''}" data-dl="${o.id}" data-m="${D.n}"><span class="dl-in">${dialIn(D, o)}</span>${o.grab ? dialHandles(D) : ''}</span>`;
}
const dialWake = D => Object.assign(D, { wake: V.fromMin(D.t.w) });
const dialNow = plan => dialWake(dialDay(plan));
// What each mark means, with its times: the key and the table of the dial in one
function dialKey(D, o = {}) {
  const s = D.sun, p = town(), E = D.E, pk = k => { const x = E.P.find(y => y.k === k); return x ? mClock(x.a) + '–' + mClock(x.b) : ''; }, R = [];
  R.push(['sleep', T2('Sleep', 'Сон'), V.fromMin(D.t.lo) + '–' + D.wake]);
  if (D.last) R.push(['last', T2('Last night', 'Прошлая ночь'), V.fromMin(D.last[0]) + '–' + V.fromMin(D.last[1])]);
  R.push(['wind', T2('Wind down', 'Подготовка ко сну'), V.fromMin(D.t.wd) + '–' + V.fromMin(D.t.lo)]);
  const light = !p ? T2('Pick your town', 'Выбери город') : s.up ? T2('all day', 'весь день') : s.down ? T2('none today', 'сегодня нет') : mClock(Math.round(s.rise)) + '–' + mClock(Math.round(s.set));
  if (p || o.town) R.push(['day', T2('Daylight', 'Светло'), light, p && T2(p.n, p.ru)]);
  R.push(['energy', T2('Energy peaks', 'Пики энергии'), [pk('peak'), pk('peak2')].filter(Boolean).join(', ')]);
  R.push(['caf', T2('Last coffee or tea', 'Последний кофе или чай'), V.fromMin(D.caf)]);
  if (D.marks.length) R.push(['mk', T2('Tasks and events today', 'Дела и события сегодня'), String(D.marks.length)]);
  if (D.alarms[0]) R.push(['bell', T2('Next alarm', 'Ближайший будильник'), V.fromMin(D.alarms[0].m)]);
  return '<span class="dl-key">' + R.map(([k, l, v, x]) => { const tap = k === 'day' && o.town && townsHere().length;
    return `<${tap ? 'button data-act="dl-town"' : 'span'} class="dl-kr"><i class="dk k-${k}"></i><span class="dk-l">${l}${x ? ` <em translate="no">${x}</em>` : ''}</span><b class="num">${v.replace(/, /g, '<br>')}</b></${tap ? 'button' : 'span'}>`; }).join('') + '</span>';
}

/* ---------- the card on Home and Sleep ---------- */
var ARCT0 = 0, ARCSTART = 0; // var: the start-up screen (in app.js) can call arcBootSync before this line runs
function arcBootSync() { // the start-up screen got longer: keep the dial's opening for when it leaves
  ARCSTART = (window.BOOTEND || Date.now()) - 150;
  const c = document.querySelector('.harc.drawin'); if (c) c.style.setProperty('--ad', Math.round(ARCSTART - Date.now()) + 'ms');
}
function arcCard(cls = 'hc harc') {
  const home = cls.startsWith('hc'), D = dialNow(), now = energyNow(D.E), sky = dialSky(D.n, D.sun);
  // the first time it appears it sweeps open (after the start-up screen, if that's still showing)
  let anim = '', st = '--sky:' + SKYC[sky];
  if (home) {
    const t = Date.now(); if (!ARCT0) ARCT0 = t;
    if (!ARCSTART) ARCSTART = document.getElementById('boot') ? (window.BOOTEND || t + 2300) - 150 : t + 80;
    const left = ARCSTART - t;
    if (!reduceMo() && left > -1400) { anim = ' drawin'; st += ';--ad:' + Math.round(left) + 'ms'; }
  }
  const head = `<span class="arc-h"><span class="arc-ph">${esc(now.name)}</span>${now.b != null ? `<span class="arc-u">until ${mClock(now.b)}</span>` : ''}</span>`, tip = `<span class="arc-tip">${esc(now.tip)}</span>`;
  if (home) return `<button class="${cls}${anim}" style="${st}" data-act="energy" data-sky="${sky}" data-ph="${now.k}" aria-label="${T2('Your day', 'Твой день')}: ${esc(trS(now.name))}. ${dialSays(D)}">` +
    head + dialFig(D, { id: 'h' }) + `<span class="arc-x">${tip}${melChip(D.E, now)}${isWide() ? dialKey(D) : ''}</span></button>`;
  return `<section class="${cls}" style="${st}" data-sky="${sky}" data-ph="${now.k}" aria-label="${dialSays(D)}"><h2 class="ch">${T2('Your day', 'Твой день')}<button class="lnk cn" data-act="energy">Details</button></h2>` +
    dialFig(D, { id: 's', grab: true }) + `<p class="note-s dl-hint">${T2('Drag the moon or the sun to change your sleep times.', 'Перетащи луну или солнце, чтобы изменить время сна.')}</p>` + (isWide() ? dialKey(D, { town: true }) : '') + '</section>'; // on the phone the key is one tap away, in Details
}
// Every minute the dials move along without redrawing the whole page
function arcTick() {
  if (document.hidden || DLG) return;
  const m = nowMin(), L = [...document.querySelectorAll('.dl-fig')].filter(f => +f.dataset.m !== m); if (!L.length) return;
  const D = dialNow(), card = document.querySelector('.harc');
  if (card && card.dataset.ph !== energyNow(D.E).k && !S.sheet && !S.dragging && !S.adding) return render();
  for (const f of L) dialRedraw(f, D);
}
// The sun or moon glides to its new place with a transform, so nothing is laid out again on the way
function orbMove(f, orb, left, top) {
  const a = [parseFloat(orb.style.left), parseFloat(orb.style.top)], b = [parseFloat(left), parseFloat(top)], w = f.clientWidth, h = f.clientHeight;
  orb.style.left = left; orb.style.top = top;
  if (DLG || reduceMo() || !w || (a[0] === b[0] && a[1] === b[1])) return;
  orb.animate([{ transform: `translate(${(a[0] - b[0]) / 100 * w}px,${(a[1] - b[1]) / 100 * h}px)` }, { transform: 'none' }], { duration: 600, easing: EASE.out });
}
function dialRedraw(f, D, plan) {
  const id = f.dataset.dl, o = { id, grab: f.classList.contains('grab'), night: id === 'n', plan }, orb = f.querySelector('.aorb'), tmp = document.createElement('div'); tmp.innerHTML = dialIn(D, o);
  f.dataset.m = D.n; f.querySelector('.dl-svg').replaceWith(tmp.querySelector('.dl-svg'));
  const c = f.querySelector('.dl-c'), c2 = tmp.querySelector('.dl-c'); if (!c.querySelector('.nap') || plan || !c2.querySelector('.nap')) c.replaceWith(c2); else { const b = c.querySelector('b'), s = c.querySelector('small'); if (b) b.textContent = c2.querySelector('b').textContent; if (s) s.innerHTML = c2.querySelector('small').innerHTML; } // the sleepers carry on breathing
  const o2 = tmp.querySelector('.aorb'); orbMove(f, orb, o2.style.left, o2.style.top); orb.classList.toggle('moon', o2.classList.contains('moon'));
  if (o.grab) { const h = document.createElement('div'); h.innerHTML = dialHandles(D); for (const x of h.children) { const y = f.querySelector('.dl-h.' + x.dataset.k); y.style.cssText = x.style.cssText; y.setAttribute('aria-valuenow', x.getAttribute('aria-valuenow')); y.setAttribute('aria-valuetext', x.getAttribute('aria-valuetext')); } }
}

/* ---------- dragging your sleep ---------- */
let DLG = null, DLK = null;
const SLMIN = 240, SLMAX = 720; // 4 to 12 hours
function dialPlan(k, w, need, by) { // by: minutes to move, in steps of 5
  if (k === 'both') return { wake: V.fromMin(((w + by) % 1440 + 1440) % 1440), need };
  const n = Math.max(SLMIN, Math.min(SLMAX, need + (k === 'lo' ? -by : by)));
  return { wake: V.fromMin(((w + (k === 'w' ? n - need : 0)) % 1440 + 1440) % 1440), need: n };
}
function dialAt(f, e) { const r = f.getBoundingClientRect(), a = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; return ((a - 90 + 360) % 360) * 4; }
document.addEventListener('pointerdown', e => {
  const f = !e.button && e.target.closest && e.target.closest('.dl-fig.grab'); if (!f || DLG) return;
  const h = e.target.closest('.dl-h'), k = h ? h.dataset.k : e.pointerType === 'mouse' && e.target.closest('.dl-grab') ? 'both' : null; if (!k) return;
  e.stopImmediatePropagation(); dialKeyDone();
  const s = SLP(); DLG = { f, k, w: V.toMin(s.wake), need: s.need, last: dialAt(f, e), moved: 0, p: null, id: e.pointerId };
  S.dragging = true; f.classList.add('drag'); try { f.setPointerCapture(e.pointerId); } catch (_) {}
}, true);
document.addEventListener('pointermove', e => {
  const G = DLG; if (!G || e.pointerId !== G.id) return;
  if (!G.f.isConnected) return dialEnd(false);
  const a = dialAt(G.f, e); let d = a - G.last; if (d > 720) d -= 1440; if (d < -720) d += 1440; G.last = a; G.moved += d; // adds up small turns, so it can go right round
  const p = dialPlan(G.k, G.w, G.need, Math.round(G.moved / 5) * 5);
  if (G.p && G.p.wake === p.wake && G.p.need === p.need) return;
  if (G.p) haptic('light'); G.p = p; dialRedraw(G.f, dialNow(p), p);
}, true);
function dialEnd(save) {
  const G = DLG; if (!G) return; DLG = null; S.dragging = false; S.noClick = Date.now() + 250; G.f.classList.remove('drag');
  if (save && G.p) dialSave(G.p, G); else if (G.f.isConnected) dialRedraw(G.f, dialNow());
}
document.addEventListener('pointerup', e => { if (DLG && e.pointerId === DLG.id) dialEnd(true); }, true);
document.addEventListener('pointercancel', e => { if (DLG && e.pointerId === DLG.id) dialEnd(false); }, true);
function dialShow() { if (S.sheet) renderSheet(); render(); remindSync(); }
function dialSave(p, was) {
  const old = { wake: V.fromMin(was.w), need: was.need }; if (old.wake === p.wake && old.need === p.need) return dialShow();
  setSleep(p); haptic('tick'); dialShow();
  const lo = V.fromMin(sleepTimes().lo), a = alarmList().filter(x => x.on).map(x => nextRing(x)).filter(at => at && at - Date.now() < 864e5).sort((x, y) => x - y)[0], still = old.wake !== p.wake && a && hhmm(a) !== p.wake;
  toast(T2(`Lights out ${lo}, up ${p.wake}.`, `Отбой ${lo}, подъём ${p.wake}.`) + (still ? ' ' + T2(`Your alarm still rings at ${hhmm(a)}.`, `Будильник по-прежнему в ${hhmm(a)}.`) : ''), () => { setSleep(old); dialShow(); });
}
// With a keyboard: Tab to the moon, the grip or the sun, then the arrow keys. It saves when you pause or leave.
document.addEventListener('keydown', e => {
  const h = e.target.closest && e.target.closest('.dl-h'); if (!h) return;
  const by = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 30, PageDown: -30 }[e.key]; if (!by) return;
  e.preventDefault(); e.stopPropagation();
  const f = h.closest('.dl-fig'); if (!DLK) { const s = SLP(); DLK = { f, k: h.dataset.k, w: V.toMin(s.wake), need: s.need, moved: 0 }; }
  DLK.moved += by; DLK.p = dialPlan(DLK.k, DLK.w, DLK.need, DLK.moved); S.dragging = true; dialRedraw(f, dialNow(DLK.p), DLK.p);
  clearTimeout(DLK.t); DLK.t = setTimeout(() => dialKeyDone(true), 1200);
}, true);
document.addEventListener('focusout', e => { if (DLK && e.target.closest && e.target.closest('.dl-h')) dialKeyDone(); }, true);
function dialKeyDone(refocus) {
  const K = DLK; if (!K) return; DLK = null; clearTimeout(K.t); S.dragging = false; dialSave(K.p, K);
  if (refocus) { const x = document.querySelector(`${S.sheet ? '#sheet' : 'main'} .dl-h.${K.k}`); if (x) x.focus(); }
}

/* ---------- its sheets: the big dial, and your town ---------- */
function energyHTML() {
  const D = dialNow(), E = D.E, now = energyNow(E), sky = dialSky(D.n, D.sun);
  let h = `<div class="sh-h"><h2 id="shTitle">${T2('Your day', 'Твой день')}</h2>${xBtn}</div><p class="sub">${T2('Midnight is at the bottom, noon at the top. Drag the moon or the sun to change your sleep times, or the grip to move both.', 'Полночь внизу, полдень вверху. Перетащи луну или солнце, чтобы изменить время сна, или ручку между ними, чтобы сдвинуть всё сразу.')}</p>`;
  h += `<div class="dl-big" data-sky="${sky}" style="--sky:${SKYC[sky]}" role="group" aria-label="${dialSays(D)}">${dialFig(D, { id: 'b', grab: true })}${dialKey(D, { town: true })}</div>`;
  h += `<h3 class="sh-3">${T2('Your energy', 'Твоя энергия')}</h3><p class="sub">A forecast from when you ${E.real ? 'got up today' : 'usually get up'} (${mClock(E.W)}) and your lights-out time (${mClock(E.LO)}). Most people share this pattern; yours moves with your sleep.</p>`;
  h += '<ol class="eph">' + E.P.map(p => `<li class="${p.k === now.k ? 'cur' : now.n >= p.b ? 'past' : ''}"><span class="num">${mClock(p.a)}–${mClock(p.b)}</span><b>${esc(p.name)}</b><small>${esc(p.tip)}</small></li>`).join('') + '</ol>';
  const dm = E.debt == null ? null : Math.round(E.debt / 15) * 15;
  h += `<div class="hm-r eds">${I.moon}<div><b>${dm == null ? 'Log a few nights to make this yours' : dm < 30 ? 'No sleep debt this week' : 'Sleep debt: ' + hm(dm) + ' this week'}</b><small>${dm == null ? 'With 3 or more nights logged, sleep debt shapes the curve: less sleep means lower peaks and a deeper dip.' : dm < 30 ? 'Your peaks are at full strength.' : 'Your peaks are lower and the dip is deeper today. An earlier night or two pays it back.'}</small></div></div>`;
  h += '<p class="note-s">Why it looks like this: two things set your energy. Sleep pressure builds the longer you’re awake, and your body clock pushes back against it, strongest in the late morning and early evening. The dip is when the push briefly eases.</p>';
  return h + `<div class="sh-f"><button class="btn" data-act="sl-set">Change times</button><span class="sp"></span><button class="btn" data-act="dl-bed">${I.moon}Bedside clock</button></div>`;
}
function townHTML() {
  const p = town(), s = sunToday();
  return `<div class="sh-h"><h2 id="shTitle">${T2('Your town', 'Твой город')}</h2>${xBtn}</div><p class="sub">${T2('Dingus works out sunrise and sunset here, on your device. If you travel to another time zone, it switches by itself.', 'Dingus сам считает восход и закат прямо на твоём устройстве. В другом часовом поясе город сменится сам.')}</p>` +
    `<div class="towns">${townsHere().map(x => `<button class="chip" data-act="dl-pick" data-v="${esc(x.n)}" aria-pressed="${!!p && x.n === p.n}" translate="no">${esc(T2(x.n, x.ru))}</button>`).join('')}</div>` +
    `<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="energy">${T2('Done', 'Готово')}</button></div>`;
}
function dialAct(act, v) {
  switch (act) {
    case 'dl-town': openSheet('town'); break;
    case 'dl-pick': setSleep({ town: v }); renderSheet(); render(); break;
    case 'dl-bed': bedsideOpen(); break;
    default: return false;
  }
  return true;
}

/* ---------- the bedside clock ----------
   Black, dim and still: a big time, the night that's left, and the two of them asleep. It moves by a few pixels every
   few minutes so nothing burns into the screen, and gets brighter in the last 15 minutes before your alarm. The screen
   turns off as usual unless you ask it to stay on, on this device only; that's let go of when the battery runs low. */
let BATT = null;
const bedKeep = () => { try { return localStorage.getItem('vasek.bedon') === '1'; } catch (_) { return false; } };
const bedShown = () => !!(S.night && S.view === 'life' && S.life === 'sleep');
const bedAwake = () => bedShown() && bedKeep() && !(BATT && !BATT.charging && BATT.level <= .15);
function bedsideOpen() { closeSheet(); S.night = true; S.view = 'life'; S.life = 'sleep'; render(); }
function nightHTML() {
  const x = S.ssnd, nx = nextAlarm(), D = dialNow();
  if (bedKeep() && !BATT && navigator.getBattery) navigator.getBattery().then(b => { BATT = b; }).catch(() => {});
  return `<div class="night" id="night" data-m="${D.n}" style="${bedShift(D.n)}"><button class="nt-x" data-act="sl-nightoff" aria-label="Close the bedside clock">${I.x}</button><div class="nt-w"><div class="nt-t"><b class="num" id="nt-clock">${V.fromMin(D.n)}</b>` +
    `<span id="nt-alarm">${nx ? 'Alarm ' + hhmm(nx.at) + ' · ' + untilText(nx.at) : 'No alarm set'}</span>` + (x ? `<span id="nt-left">${x.end ? 'Sound fades out in ' + Math.max(1, Math.ceil((x.end - Date.now()) / 60000)) + ' min' : 'Sound playing'}</span>` : '<span id="nt-left"></span>') + '</div>' +
    `<div class="nt-d" role="img" aria-label="${dialSays(D)}">${dialFig(D, { id: 'n', night: true })}</div>` +
    `<div class="nt-f"><div class="nt-b">${x ? '<button class="btn" data-act="sl-stop">Stop sound</button>' : ''}<button class="btn" data-act="cs-open">Can’t sleep</button>${inBed() ? '<button class="btn" data-act="sl-up">I’m up</button>' : ''}</div>` +
    `<label class="tog"><input type="checkbox" id="nt-on"${bedKeep() ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>${T2('Keep the screen on', 'Не гасить экран')}</b><small>${T2('Best while charging. It counts as screen time.', 'Лучше на зарядке. Считается экранным временем.')}</small></span></label>` +
    `<small>The screen gets brighter in the last 15 minutes before your alarm.</small></div></div></div>`;
}
const bedShift = m => { const k = Math.floor(m / 3) % 8; return `--dx:${[0, 5, 8, 5, 0, -5, -8, -5][k]}px;--dy:${[-6, -4, 0, 4, 6, 4, 0, -4][k]}px`; };
function nightTick() { // every second, but it only touches what changed
  const m0 = $('#cs-min'), set = (el, t) => { if (el && el.textContent !== t) el.textContent = t; }; if (m0 && S.cs) set(m0, hm(Math.floor((Date.now() - S.cs.s) / 60000)));
  const el = $('#night'); if (!el || document.hidden) return;
  const nx = nextAlarm(), f = nx ? Math.max(0, Math.min(1, 1 - (nx.at - Date.now()) / 900000)) : 0, sun = f.toFixed(3); if (el.style.getPropertyValue('--sun') !== sun) el.style.setProperty('--sun', sun);
  const n = nowMin(); if (+el.dataset.m === n) return;
  el.dataset.m = n; set($('#nt-clock'), V.fromMin(n)); set($('#nt-alarm'), nx ? 'Alarm ' + hhmm(nx.at) + ' · ' + untilText(nx.at) : 'No alarm set');
  const [dx, dy] = bedShift(n).match(/-?\d+px/g); el.style.setProperty('--dx', dx); el.style.setProperty('--dy', dy);
}

/* =====================================================================================================
   MONEY, LOCKED AND ENCRYPTED
   Two separate things, both off until you switch them on (Money, Privacy and lock):
   1. Encryption: balances, spending, subscriptions and goals are scrambled on your device before they're saved online.
      - A random key does the scrambling. It lives in this browser or phone app, marked "can't be read out" (dingus-lock).
      - Your recovery code (16 characters, 80 random bits) is the only other way to that key: it's stretched with
        PBKDF2-SHA-256, 600,000 rounds (OWASP's figure), and opens a wrapped copy of the key saved next to your data.
        Dingus never saves the code itself.
      - Nothing readable is removed until the code has been typed back once, best on a second device. Then: a full copy on
        this device, everything read fresh, sealed, opened again and compared, and saved in one go (all or nothing).
      - "Turn encryption off" puts the readable layout back the same way.
   2. The lock: your fingerprint, face or the device's own PIN opens Money on this device, and amounts are hidden
      everywhere else until then. It guards the screen; encryption guards what's saved online.
   Data: money { lock: { v, kid (which key), salt, it, w (wrapped key), on, at },
                 e: { bal, pay, subs: {id}, goals: {id}, learn: {h}, subNo: {h} } }   h is a keyed hash, so shop names don't show
         money/months/<YYYY-MM> { e: {id} }   ids, month names and how many entries there are stay visible.
   Every entry is sealed by itself (AES-256-GCM, tied to its place), so the phone and laptop adding things at once still
   merge. Readable entries that turn up later (an old tab, an old backup) are sealed as soon as a device with the key sees them.
   ===================================================================================================== */
const VL = { raw: null, rawM: null, L: null, KS: {}, keys: Promise.resolve(), seq: 0, seen: new Map(), mine: new Map(), bad: 0, open: false, pref: '', hid: 0, ask: 0, hello: null };
VL.first = new Promise(r => { VL.go = r; });
try { VL.pref = localStorage.getItem('vasek.mlock') || ''; } catch (_) {}
const PLAINK = ['bal', 'pay', 'subs', 'learn', 'goals', 'subNo'];
const vlOn = () => !!(VL.L && VL.L.on);
const vlKey = () => (VL.L && VL.KS[VL.L.kid]) || null;
const vlMiss = () => vlOn() && !!VL.keysIn && !vlKey(); // encrypted, and this device hasn't been given the code yet
const mlPriv = () => !!VL.pref; // the lock is switched on for this device
const mLocked = () => !!VL.pref && !VL.open && (VL.pref === 'n' || !VL.raw || vlOn()); // on a computer the code is the way back in, so no code, no lock
const mHid = () => mLocked() || vlMiss();

/* ---------- codes and keys ---------- */
const U8 = s => new TextEncoder().encode(s);
const b64 = u => { let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // no I, L, O or U: nothing to mix up when you write it down
const codeMake = (n = 16) => [...rnd(n)].map(x => B32[x & 31]).join('');
const codeShow = c => c.match(/.{1,4}/g).join('-');
const CYR2 = { А: 'A', В: 'B', Е: 'E', З: '3', К: 'K', М: 'M', Н: 'H', О: '0', Р: 'P', С: 'C', Т: 'T', У: 'Y', Х: 'X' }; // the same letters from a Russian keyboard
const codeRead = s => String(s || '').toUpperCase().replace(/[А-Я]/g, c => CYR2[c] || c).replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '');
const AES = { name: 'AES-GCM', length: 256 };
async function codeKey(code, salt, it) {
  const k = await crypto.subtle.importKey('raw', U8(code), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: Math.min(5e6, it) }, k, AES, false, ['encrypt', 'decrypt']);
}
async function keysFrom(mk, kid) { // one key for the values, one for hiding words used as names; neither can be read out again
  const h = await crypto.subtle.importKey('raw', mk, 'HKDF', false, ['deriveKey']);
  const d = (info, alg, use) => crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: U8('dingus money ' + kid), info: U8(info) }, h, alg, false, use);
  return { kid, enc: await d('values', AES, ['encrypt', 'decrypt']), mac: await d('names', { name: 'HMAC', hash: 'SHA-256', length: 256 }, ['sign']) };
}
async function lockMake() { // a new code, its key, and the wrapped copy that goes online
  const code = codeMake(), kid = codeMake(8), mk = rnd(32), salt = rnd(16), it = 600000, iv = rnd(12);
  const w = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: U8('dingus|key|' + kid) }, await codeKey(code, salt, it), mk));
  const K = await keysFrom(mk, kid); mk.fill(0);
  return { code, K, lock: { v: 1, kid, salt: b64(salt), it, w: b64(iv) + '.' + b64(w), on: false, at: Date.now() } };
}
async function lockTry(L, text) { // the key, or null if that isn't the code
  const code = codeRead(text); if (code.length !== 16 || !isObj(L)) return null;
  try {
    const [iv, w] = String(L.w).split('.').map(unb64);
    const mk = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: U8('dingus|key|' + L.kid) }, await codeKey(code, unb64(L.salt), L.it), w));
    const K = await keysFrom(mk, L.kid); mk.fill(0); return K;
  } catch (_) { return null; }
}
async function vSeal(K, path, val) {
  const raw = U8(JSON.stringify(val)), u = new Uint8Array(Math.ceil(raw.length / 128) * 128).fill(32), iv = rnd(12); u.set(raw); // padded, so the length doesn't give a big amount away
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: U8('dingus|' + K.kid + '|' + path) }, K.enc, u)), out = new Uint8Array(12 + c.length);
  out.set(iv); out.set(c, 12); return '1.' + K.kid + '.' + b64(out);
}
const blobKid = b => typeof b === 'string' ? b.split('.')[1] : '';
async function vOpen(KS, path, blob) { // undefined if this device can't open it
  const id = path + '|' + blob, hit = VL.seen.get(id); if (hit !== undefined) return JSON.parse(hit);
  const K = KS[blobKid(blob)]; if (!K) return undefined;
  try {
    const u = unb64(blob.split('.')[2]), t = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12), additionalData: U8('dingus|' + K.kid + '|' + path) }, K.enc, u.subarray(12)));
    const v = JSON.parse(t); VL.seen.set(id, t.trimEnd()); return v;
  } catch (_) { return undefined; }
}
const hashName = async (K, box, w) => b64(new Uint8Array(await crypto.subtle.sign('HMAC', K.mac, U8(box + '|' + w))).subarray(0, 12)).replace(/\+/g, '-').replace(/\//g, '_');

/* ---------- the keys kept on this device ---------- */
function lkDB() {
  return new Promise((res, rej) => {
    if (!window.indexedDB || !window.crypto || !crypto.subtle) return rej(new Error('no store'));
    const r = indexedDB.open('dingus-lock', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('k', { keyPath: 'id' });
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked'));
  });
}
async function keysLoad() {
  try { const db = await lkDB(), L = await cpReq(db, 'k', 'readonly', s => s.getAll()); db.close(); for (const x of L) if (x.uid === store.uid) VL.KS[x.K.kid] = x.K; }
  catch (e) { console.warn('Dingus lock', e); }
  VL.keysIn = true;
}
async function keyKeep(K) { const db = await lkDB(); await cpReq(db, 'k', 'readwrite', s => s.put({ id: store.uid + '/' + K.kid, uid: store.uid, K, at: Date.now() })); db.close(); VL.KS[K.kid] = K; try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (_) {} }

/* ---------- reading: what's saved → what Dingus works with ---------- */
async function vlRead(raw, rawM, KS) { // opens everything, then lays readable entries that turned up later on top
  const e = isObj(raw.e) ? raw.e : {}, out = { money: { bal: null, pay: null, subs: {}, learn: {}, goals: {}, subNo: {} }, months: {}, bad: 0, old: new Set() }, kid = isObj(raw.lock) ? raw.lock.kid : '';
  const get = async (where, path, b) => { if (b == null) return null; if (blobKid(b) !== kid) out.old.add(where); const v = await vOpen(KS, path, b); if (v === undefined) out.bad++; return v === undefined ? null : v; };
  const M1 = out.money, jobs = [];
  for (const k of ['bal', 'pay']) jobs.push(get('', k, e[k]).then(v => { M1[k] = v; }));
  for (const k of ['subs', 'goals']) for (const id in e[k] || {}) jobs.push(get('', k + '/' + id, e[k][id]).then(v => { if (v) M1[k][id] = v; }));
  for (const k of ['learn', 'subNo']) for (const h in e[k] || {}) jobs.push(get('', k + '/' + h, e[k][h]).then(v => { if (Array.isArray(v)) M1[k][v[0]] = v[1]; }));
  for (const m in rawM) { const E1 = rawM[m].e || {}, T = out.months[m] = {}; for (const id in E1) jobs.push(get(m, 'tx/' + m + '/' + id, E1[id]).then(v => { if (v) T[id] = v; })); }
  await Promise.all(jobs);
  if (PLAINK.some(k => k in raw)) out.old.add('');
  if (isObj(raw.bal)) M1.bal = raw.bal;
  if ('pay' in raw) M1.pay = raw.pay || null;
  const lay = (to, from) => { for (const id in from || {}) { const v = from[id]; if (isObj(v)) to[id] = isObj(to[id]) ? Object.assign({}, to[id], v) : v; else if (v == null) delete to[id]; else to[id] = v; } };
  for (const k of ['subs', 'learn', 'goals', 'subNo']) lay(M1[k], raw[k]);
  for (const m in rawM) if ('tx' in rawM[m]) { out.old.add(m); lay(out.months[m], rawM[m].tx); }
  return out;
}
const isSealed = (raw, rawM) => isObj(raw.e) || Object.values(rawM || {}).some(d => isObj(d.e));
const vlRedraw = () => { if (S.view === 'life' || S.view === 'day' || S.view === 'home') scheduleRender(); };
function vlTake(raw, rawM) { // a change arrived, from this device or the other one
  if (raw) { VL.raw = raw; VL.L = isObj(raw.lock) ? raw.lock : null; VL.go(); try { if (vlOn()) localStorage.setItem('vasek.menc', '1'); else localStorage.removeItem('vasek.menc'); } catch (_) {} }
  if (rawM) VL.rawM = rawM;
  if (!VL.raw) return;
  const q = ++VL.seq, x = VL.raw;
  const front = () => S.sheet === 'mlock' && S.lk && S.lk.step === 'home' && !S.lk.busy; if (raw && front()) setTimeout(() => { if (front()) renderSheet(); }, 0); // never while you're typing the code
  if (!vlOn() && !isSealed(x, VL.rawM)) { // the plain layout, as before
    VL.mine.clear();
    S.money = { bal: x.bal || null, pay: x.pay || null, subs: x.subs || {}, learn: x.learn || {}, goals: x.goals || {}, subNo: x.subNo || {} };
    if (VL.rawM) { const m = {}; for (const k in VL.rawM) m[k] = VL.rawM[k].tx || {}; S.mtx = m; S.mtxLoaded = true; }
    return vlShown();
  }
  VL.keys.then(async () => {
    if (q !== VL.seq) return;
    if (vlOn() && !vlKey()) { S.money = null; S.mtx = {}; S.mtxLoaded = false; return vlShown(); }
    const seen = VL.seen, P = await vlRead(x, VL.rawM || {}, VL.KS); if (q !== VL.seq) return;
    if (seen.size > 20000) VL.seen = new Map();
    VL.bad = P.bad; mineOver(P); S.money = P.money;
    if (VL.rawM) { S.mtx = P.months; S.mtxLoaded = true; }
    vlShown();
    if (VL.rawM && (P.old.size || !vlOn())) sweepSoon();
  }).catch(e => console.warn('Dingus lock', e));
}
function vlShown() { moneyCatchUp(); vlRedraw(); if (!VL.shown && S.mtxLoaded) { VL.shown = true; if (NATIVE) bankSync(); } }
// Your own change shows at once and stays until the saved copy has it too
function mineOver(P) {
  for (const [path, o] of VL.mine) {
    let at = VL.raw.e; const p = path.split('/');
    if (p[0] === 'tx') at = ((VL.rawM || {})[p[1]] || {}).e;
    const now = o.at ? o.at.reduce((a, k) => a == null ? a : a[k], at) : undefined;
    if (Date.now() - o.t > 8000 || (o.at && (o.blob === null ? now == null : now === o.blob))) { VL.mine.delete(path); continue; }
    if (p[0] === 'tx') { const T = P.months[p[1]] = P.months[p[1]] || {}; if (o.val) T[p.slice(2).join('/')] = o.val; else delete T[p.slice(2).join('/')]; }
    else if (p.length === 1) P.money[path] = o.val;
    else { const id = p.slice(1).join('/'); if (o.val == null) delete P.money[p[0]][id]; else P.money[p[0]][id] = o.val; }
  }
}

/* ---------- writing ---------- */
const mergeNow = (ref, p) => ref.merge ? ref.merge(p) : ref.get().then(s => ref.set(deep(s.exists ? s.data() : {}, p)));
async function sealReady() { // true: seal it, false: the plain layout. Never guesses on a device that has seen Money encrypted
  if (!VL.raw) await Promise.race([VL.first, sleep(12000)]);
  if (!VL.raw && lsGet('vasek.menc')) throw new Error('not loaded yet');
  if (!vlOn()) return false;
  await VL.keys; if (!vlKey()) throw new Error('needs the recovery code');
  return true;
}
function vlPut(ref, qk, part, cells) { // part: the plain change; cells: the same change as [path, whole entry]
  if (!ref) return;
  if (VL.raw && !vlOn()) return mergeTo(ref, qk, part);
  const t = Date.now(), own = {}; part = clone(part); cells = clone(cells);
  if (vlOn()) for (const [path, val] of cells) VL.mine.set(path, own[path] = { val, t });
  queue(qk, async () => {
    if (!await sealReady()) return mergeNow(ref, part);
    const K = vlKey(), e = {};
    for (const [path, val] of cells) {
      const p = path.split('/'), box = p[0], id = p.slice(box === 'tx' ? 2 : 1).join('/');
      const at = box === 'tx' ? [id] : p.length === 1 ? [box] : [box, box === 'learn' || box === 'subNo' ? await hashName(K, box, id) : id];
      const blob = val == null ? null : await vSeal(K, box === 'tx' ? path : at.join('/'), box === 'learn' || box === 'subNo' ? [id, val] : val);
      if (at.length === 1) e[at[0]] = blob; else (e[at[0]] = e[at[0]] || {})[at[1]] = blob;
      if (own[path]) Object.assign(own[path], { at, blob });
    }
    await mergeNow(ref, { e });
  });
}
function moneyPut(part) {
  const cells = [], m = M();
  for (const k in part) if (k === 'bal' || k === 'pay') cells.push([k, m[k] || null]); else for (const id in part[k] || {}) cells.push([k + '/' + id, (m[k] || {})[id] ?? null]);
  vlPut(LS.money, 'money', part, cells);
}
const txPut = (m, tx) => vlPut(LS.months && LS.months.doc(m), 'mt' + m, { tx }, Object.entries(tx).map(([id, t]) => ['tx/' + m + '/' + id, t]));
function vlStop() { // Money can't be saved here until this device has the code
  if (!vlMiss()) return false;
  toast(T2('Money needs your recovery code on this device first', 'Сначала введи код восстановления для «Денег» на этом устройстве'), () => lifeGo('money'), T2('Open', 'Открыть')); return true;
}

/* ---------- changing the whole layout: all or nothing, on what's saved online right now ---------- */
const canon = x => JSON.stringify(x, (k, v) => isObj(v) ? Object.fromEntries(Object.keys(v).sort().map(j => [j, v[j]])) : v);
const oops = code => Object.assign(new Error(code), { code });
async function sealAll(P, K) { // { money: e, months: { m: e } }
  const e = { subs: {}, goals: {}, learn: {}, subNo: {} }, months = {}, m = P.money, jobs = [];
  for (const k of ['bal', 'pay']) if (m[k]) jobs.push(vSeal(K, k, m[k]).then(b => { e[k] = b; }));
  for (const k of ['subs', 'goals']) for (const [id, v] of kept(m[k])) jobs.push(vSeal(K, k + '/' + id, v).then(b => { e[k][id] = b; }));
  for (const k of ['learn', 'subNo']) for (const w in m[k]) if (m[k][w] != null) jobs.push(hashName(K, k, w).then(h => vSeal(K, k + '/' + h, [w, m[k][w]]).then(b => { e[k][h] = b; })));
  for (const mo in P.months) { months[mo] = {}; for (const [id, t] of kept(P.months[mo])) jobs.push(vSeal(K, 'tx/' + mo + '/' + id, t).then(b => { months[mo][id] = b; })); }
  await Promise.all(jobs); return { money: e, months };
}
const bare = (d, ...ks) => { const o = Object.assign({}, d); for (const k of ks) delete o[k]; return o; };
async function vlRewrite(how, K, L) { // on: seal it all · sweep: tidy up strays · code: a new key · off: readable again · wipe: start empty
  if (!store.db || !store.db.atomic || navigator.onLine === false) throw oops('unavailable');
  await Promise.all([...queues.values()]).catch(() => {});
  const list = await bkCol('money/months'); if (list.part) throw oops('unavailable');
  const base = 'data/users/' + store.uid + '/money', ids = list.docs.map(d => d[0]), KS = Object.assign({}, VL.KS); if (K) KS[K.kid] = K;
  const end = await store.db.atomic(async t => {
    const raw = await t.get(base) || {}, rawM = {}, cur = isObj(raw.lock) ? raw.lock : null; for (const m of ids) rawM[m] = await t.get(base + '/months/' + m) || {};
    const lockOn = !!(cur && cur.on);
    if (how === 'wipe') { t.set(base, bare(raw, 'lock', 'e', ...PLAINK)); for (const m of ids) t.set(base + '/months/' + m, bare(rawM[m], 'e', 'tx')); return null; }
    if (how === 'on' && (!cur || cur.kid !== L.kid)) throw oops('moved');
    if (how === 'on' && lockOn) return null; // the other device finished it a moment ago
    if ((how === 'code' || how === 'off') && !(lockOn && KS[cur.kid])) throw oops('moved');
    const P = await vlRead(raw, rawM, KS), to = how === 'off' || (how === 'sweep' && !lockOn) ? null : how === 'sweep' ? KS[cur.kid] : K;
    if (how === 'sweep' && ((lockOn && !to) || !(P.old.size || (!lockOn && isSealed(raw, rawM))))) return null;
    if (how !== 'sweep' && P.bad) throw oops('unreadable');
    const D = { money: bare(raw, 'e', ...PLAINK), months: {} };
    if (to) {
      const s = await sealAll(P, to); D.money.lock = how === 'sweep' ? cur : Object.assign({}, how === 'on' ? cur : L, { on: true, at: Date.now() });
      const gone = x => { const o = {}; for (const id in x || {}) if (x[id] == null) o[id] = null; return o; }, safely = how === 'sweep' && P.bad; // something here can't be opened: leave it as it is
      D.money.e = safely ? deep(deep(raw.e || {}, { subs: gone(raw.subs), goals: gone(raw.goals) }), s.money) : s.money;
      for (const m of ids) D.months[m] = Object.assign(bare(rawM[m], 'e', 'tx'), { e: safely ? Object.assign({}, rawM[m].e, gone(rawM[m].tx), s.months[m]) : s.months[m] });
    } else {
      if (how === 'off') delete D.money.lock;
      Object.assign(D.money, P.money); for (const m of ids) D.months[m] = Object.assign(bare(rawM[m], 'e', 'tx'), { tx: P.months[m] });
      if (P.bad) { D.money.e = raw.e || {}; for (const m of ids) if (rawM[m].e) D.months[m].e = rawM[m].e; }
    }
    const seen = VL.seen; VL.seen = new Map(); // open what was just made, from scratch, and compare it with what went in
    const back = await vlRead(D.money, D.months, KS); VL.seen = seen;
    if (canon([back.money, back.months]) !== canon([P.money, P.months])) throw oops('mismatch');
    t.set(base, D.money); for (const m of ids) if (how !== 'sweep' || P.old.has(m) || !lockOn) t.set(base + '/months/' + m, D.months[m]);
    return P;
  });
  if (end && how !== 'sweep') { // and once more from what the server has now
    const r = {}; for (const m of ids) { const s = await LS.months.doc(m).get(); r[m] = s.exists ? s.data() : {}; }
    const s = await LS.money.get(), now = await vlRead(s.exists ? s.data() : {}, r, KS); if (now.bad) throw oops('mismatch');
  }
  return true;
}
let SWT = 0, SWN = 0;
function sweepSoon() { // readable entries in an encrypted Money (or the other way round), sorted out by whichever device has the key
  if (SWT || SWN > 5 || (vlOn() && !vlKey())) return;
  SWT = setTimeout(async () => { try { await vlRewrite('sweep'); SWN = 0; } catch (e) { SWN++; console.warn('Dingus lock', e); } SWT = 0; }, 2000 + SWN * 30000);
}
const lkFail = e => ({ unavailable: T2('This needs the internet. Nothing was changed. Connect and try again.', 'Нужен интернет. Ничего не изменилось. Подключись и попробуй ещё раз.'),
  copy: T2('Couldn’t save a safety copy on this device first, so nothing was changed. Try again in a moment.', 'Не удалось сначала сохранить копию на этом устройстве, поэтому ничего не изменилось. Попробуй чуть позже.'),
  moved: T2('Something changed on your other device meanwhile. Close this and open it again.', 'Тем временем что-то изменилось на другом устройстве. Закрой и открой заново.'),
  unreadable: T2('Some entries were saved by your other device with a different code. Open Money there first, then try again. Nothing was changed.', 'Часть записей сохранена на другом устройстве с другим кодом. Сначала открой «Деньги» там, потом попробуй ещё раз. Ничего не изменилось.') }[e && e.code]
  || T2('That didn’t work, and nothing was changed. Try again.', 'Не получилось, и ничего не изменилось. Попробуй ещё раз.'));

/* ---------- the lock on this device ---------- */
const privSync = () => { if (natHas('setPrivate')) nat('setPrivate', { on: VL.pref === 'n' && VL.open }).catch(() => {}); }; // the phone covers Dingus in recent apps while amounts are showing
function mlSet(v) { VL.pref = v; try { if (v) localStorage.setItem('vasek.mlock', v); else localStorage.removeItem('vasek.mlock'); } catch (_) {} privSync(); try { remindSync(); } catch (_) {} }
const helloOK = async () => { try { return !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch (_) { return false; } };
async function helloMake() { // Windows Hello, Touch ID and the like. It stays on this computer
  const c = await navigator.credentials.create({ publicKey: { challenge: rnd(32), rp: { name: 'Dingus' }, user: { id: rnd(16), name: 'Dingus Money', displayName: 'Dingus Money' }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000 } });
  return b64(new Uint8Array(c.rawId));
}
async function helloAsk(id) {
  const c = await navigator.credentials.get({ publicKey: { challenge: rnd(32), allowCredentials: [{ type: 'public-key', id: unb64(id), transports: ['internal'] }], userVerification: 'required', timeout: 60000 } });
  return !!(new Uint8Array(c.response.authenticatorData)[32] & 4); // "the person was checked", not just "a key was there"
}
const natAsk = () => nat('unlock', { title: T2('Open Money', 'Открыть «Деньги»'), text: T2('Amounts stay hidden until it’s you', 'Суммы скрыты, пока это не ты') });
async function mUnlock() {
  if (!mLocked()) return true;
  if (Date.now() - VL.ask < 90000) return false; // already asking
  VL.ask = Date.now(); let r = false;
  try {
    if (VL.pref === 'n') { const x = await natAsk(); r = !!(x && x.ok); if (x && x.why === 'none') { mlSet(''); r = true; toast(T2('Your phone has no screen lock any more, so Money isn’t locked either', 'На телефоне больше нет блокировки экрана, поэтому и «Деньги» не заблокированы')); } }
    else r = await helloAsk(VL.pref.slice(2));
  } catch (e) { r = false; }
  VL.ask = 0; if (r) mOpened(); return r;
}
function mOpened() { VL.open = true; privSync(); homeFresh(); render(); }
function mLockNow() {
  if (!VL.pref || !VL.open) return;
  VL.open = false; const k = S.sheet;
  if (['msetup', 'sub', 'goal', 'mlock', 'search', 'wrev', 'stmt'].includes(k) || (k === 'spend' && S.lsh && S.lsh.id)) { closeSheet(); sheetGone(); }
  privSync(); homeFresh(); render();
}
setTimeout(privSync, 0);
document.addEventListener('visibilitychange', () => { if (document.hidden) VL.hid = Date.now(); else if (VL.hid && Date.now() - VL.hid > 60000) mLockNow(); });
// Things that show an amount ask first; adding new spending doesn't
const GATED = new Set(['m-edit', 'm-setup', 'sub-edit', 'sub-new', 'gl-edit', 'gl-new', 'ss-add', 'lk-open', 'rx-open']);
function lockGate(act, b) {
  if (!GATED.has(act) || !mHid()) return false;
  if (vlMiss()) { if (act === 'lk-open') return false; lifeGo('money'); return true; }
  mUnlock().then(ok => { if (ok) { if (b.isConnected) b.click(); else { const c = document.createElement('button'); Object.assign(c.dataset, b.dataset); c.hidden = true; document.body.appendChild(c); c.click(); c.remove(); } } });
  return true;
}

/* ---------- on screen ---------- */
HP.lock = LP.lock;
HP.finger = 'M7 19c1.500-2.500 2-5 2-7a3 3 0 0 1 6 0c0 3-.6 5.600-1.800 8M4.500 15.500c.6-1.500.8-2.500.8-3.700a6.700 6.700 0 0 1 11.200-5M18.600 10c.3 3.500.1 6-.8 9M12 12c0 3-.6 5.500-2 8';
function safeSVG() { // the cat asleep on the safe
  const [, c, st, belly] = petBeast().fur, dark = petBeast().fur[0] === 'midnight', cl = dark ? '#E9E4FF' : '#3A1E16';
  return `<svg class="nap safe" viewBox="66 8 142 146" aria-hidden="true"><rect x="82" y="142" width="16" height="10" rx="3" fill="#1D4A3C"/><rect x="176" y="142" width="16" height="10" rx="3" fill="#1D4A3C"/><rect x="72" y="76" width="130" height="70" rx="12" fill="#2B6B57"/><rect x="82" y="85" width="110" height="52" rx="8" fill="#38866D"/>` +
    '<g stroke="#C9F7E2" stroke-width="3.500" stroke-linecap="round" fill="none"><circle cx="137" cy="111" r="13"/><path d="M137 94v7M137 121v7M120 111h7M147 111h7M125 99l5 5M144 118l5 5M149 99l-5 5M130 118l-5 5"/></g><circle cx="137" cy="111" r="4.500" fill="#4FE0A8"/><path d="M89 96v8M89 118v8" stroke="#1D4A3C" stroke-width="4" stroke-linecap="round"/>' +
    `<g transform="translate(0 -5)">${napCat(c, st, belly, cl)}</g></svg>`;
}
const mHead = () => vlMiss() ? T2('Needs your recovery code', 'Нужен код восстановления') : T2('Locked', 'Закрыто');
function lockPage() { // instead of the Money page
  const miss = vlMiss();
  return `<div class="card mlk">${safeSVG()}<h2 class="ch">${miss ? T2('Money is encrypted', '«Деньги» зашифрованы') : T2('Money is locked', '«Деньги» закрыты')}</h2>` +
    `<p>${miss ? T2('Type your recovery code once, and this device can open it from then on.', 'Введи код восстановления один раз, и дальше это устройство будет открывать их само.') : T2('Amounts stay hidden here, on Home and in search until it’s you.', 'Суммы скрыты здесь, на Главной и в поиске, пока это не ты.')}</p>` +
    (miss ? `<div class="mlk-b"><button class="btn pri" data-act="lk-type" data-v="miss">${T2('Type my recovery code', 'Ввести код')}</button><button class="lnk" data-act="lk-step" data-v="lost">${T2('I’ve lost the code', 'Я потерял код')}</button></div>`
      : `<div class="mlk-b"><button class="btn pri" data-act="lk-unlock">${hico('finger')}${T2('Open Money', 'Открыть «Деньги»')}</button><button class="btn" data-act="m-new">${T2('Log spending', 'Записать трату')}</button>${VL.pref !== 'n' && vlOn() ? `<button class="lnk" data-act="lk-type" data-v="open">${T2('Use my recovery code instead', 'Ввести код восстановления')}</button>` : ''}</div>`) + '</div>';
}
function lockCard() { // the offer on the Money page, until it's done or you say not now
  if (!store.db || !store.db.atomic || !S.money || vlOn()) return '';
  const wait = !!VL.L, mine = !!vlKey(); if (!wait && lsGet('vasek.mlno')) return '';
  return `<div class="card lkc"><span class="cap">${hico('lock')}</span><div class="rt"><h2 class="ch">${!wait ? T2('Keep Money private', 'Спрячь свои «Деньги»') : mine ? T2('One step left', 'Остался один шаг') : T2('Finish keeping Money private', 'Осталось спрятать «Деньги»')}</h2>` +
    `<p>${!wait ? T2('Your balance and spending are saved online in a form that can be read. Encrypt them, so only your devices can.', 'Баланс и траты хранятся в сети в читаемом виде. Зашифруй их, чтобы читать могли только твои устройства.') : mine ? T2('Open Money on your other device and type the recovery code there. Nothing is encrypted until then.', 'Открой «Деньги» на другом устройстве и введи там код восстановления. До этого ничего не шифруется.') : T2('Type the recovery code you made on your other device. That proves it works, and then Money gets encrypted.', 'Введи код, который ты сделал на другом устройстве. Так проверяется, что он работает, и «Деньги» шифруются.')}</p>` +
    `<div class="lkb"><button class="btn pri" data-act="${wait && !mine ? 'lk-type' : 'lk-open'}" data-v="first">${!wait ? T2('Set it up', 'Настроить') : mine ? T2('Show me', 'Показать') : T2('Type the code', 'Ввести код')}</button>${wait ? '' : `<button class="btn" data-act="lk-no">${T2('Not now', 'Не сейчас')}</button>`}</div></div></div>`;
}
const lockLink = () => store.db && store.db.atomic && S.money ? `<button class="lnk lkl" data-act="lk-open">${hico('lock')}${vlOn() ? T2('Encrypted · Privacy and lock', 'Зашифровано · Защита') : T2('Privacy and lock', 'Защита')}</button>` : '';
const lockSetHTML = () => !store.db || !store.db.atomic || !areaOn('money') ? '' : `<div class="fld"><span class="lb">${T2('Money: privacy and lock', '«Деньги»: защита')}</span><button class="btn" data-act="lk-open">${vlOn() ? T2('Encrypted. Change it', 'Зашифровано. Изменить') : T2('Encrypt or lock Money', 'Зашифровать или закрыть')}</button><p class="note-s">${T2('Scrambles your balance and spending before they’re saved online, and opens Money with your fingerprint.', 'Шифрует баланс и траты до сохранения в сети и открывает «Деньги» по отпечатку.')}</p></div>`;
function lockTog() { // the switch for this device
  const on = !!VL.pref; let t = '', s = '';
  if (NATIVE) {
    if (!natHas('unlock')) return `<p class="note-s stold">${T2('Opening Money with your fingerprint needs the newest phone app.', 'Чтобы открывать «Деньги» по отпечатку, нужна новая версия приложения.')} <button class="lnk" data-act="app-get">${T2('Get it', 'Скачать')}</button></p>`;
    t = T2('Open Money with my fingerprint', 'Открывать «Деньги» по отпечатку'); s = T2('Or your face, or the phone’s own PIN. Amounts are hidden on Home, in search and in notifications, and Dingus shows blank in recent apps. Your phone does the check: Dingus never sees your fingerprint or PIN.', 'Или по лицу, или PIN-кодом телефона. Суммы скрыты на Главной, в поиске и в уведомлениях, а в списке недавних приложений Dingus пустой. Проверяет сам телефон: Dingus не видит ни отпечаток, ни PIN.');
  } else {
    if (VL.hello === null) { VL.hello = false; helloOK().then(x => { VL.hello = x; if (x && S.sheet === 'mlock') renderSheet(); }); }
    if (!on && !VL.hello) return '';
    if (!on && !vlOn()) return `<p class="note-s">${T2('Once Money is encrypted, you can also lock it on this device with your fingerprint, face or PIN.', 'Когда «Деньги» будут зашифрованы, их можно закрыть на этом устройстве отпечатком, лицом или PIN-кодом.')}</p>`;
    t = T2('Lock Money on this device', 'Закрывать «Деньги» на этом устройстве'); s = T2('It opens with the fingerprint, face or PIN you sign in to this device with (Windows Hello). Your recovery code opens it too.', 'Открывается отпечатком, лицом или PIN-кодом, которым ты входишь в это устройство (Windows Hello). Код восстановления тоже подходит.');
  }
  return `<label class="tog lkt"><input type="checkbox" id="lk-on"${on ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>${t}</b><small>${s}</small></span></label>`;
}
const LK_T = { first: ['Type your recovery code', 'Введи код восстановления', 'Check it and encrypt', 'Проверить и зашифровать'], one: ['Type your recovery code', 'Введи код восстановления', 'Check it and encrypt', 'Проверить и зашифровать'],
  new: ['Type the new code', 'Введи новый код', 'Use the new code', 'Перейти на новый код'], miss: ['Type your recovery code', 'Введи код восстановления', 'Open Money', 'Открыть «Деньги»'], open: ['Type your recovery code', 'Введи код восстановления', 'Open Money', 'Открыть «Деньги»'] };
function mlockHTML() {
  const L = S.lk || (S.lk = { step: 'home' }), H = (en, ru) => `<div class="sh-h"><h2 id="shTitle">${T2(en, ru)}</h2>${xBtn}</div>`, foot = b => `<div class="sh-f"><span class="sp"></span>${b}</div>`;
  if (L.step === 'code') return H('Your recovery code', 'Твой код восстановления') +
    `<p class="sub">${T2('Write it on paper or save it in a password manager. It’s the only way to open Money on a new device.', 'Запиши на бумаге или сохрани в менеджере паролей. Только он откроет «Деньги» на новом устройстве.')}</p>` +
    `<div class="lkcode" translate="no"><b>${codeShow(L.made.code.slice(0, 8))}</b><b>${codeShow(L.made.code.slice(8))}</b></div>` +
    `<p class="note-s">${T2('Dingus doesn’t keep it and can’t show it again. Don’t leave it only on this device: if the device is lost, the code goes with it.', 'Dingus его не хранит и не сможет показать снова. Не оставляй его только на этом устройстве: пропадёт оно, пропадёт и код.')}</p>` +
    foot(`<button class="btn" data-act="lk-copy">${T2('Copy', 'Копировать')}</button><button class="btn pri" data-act="lk-saved"${L.busy ? ' disabled' : ''}>${T2('I’ve saved it', 'Код записан')}</button>`);
  if (L.step === 'type') { const x = LK_T[L.why] || LK_T.first;
    return H(x[0], x[1]) + (L.why === 'one' ? `<p class="sub">${T2('Typing it back proves you have it. Read it from where you saved it.', 'Так видно, что код у тебя есть. Прочитай его оттуда, где записал.')}</p>` : L.why === 'new' ? `<p class="sub">${T2('Once it’s right, the old code stops working, and your other devices ask for the new one.', 'Когда он совпадёт, старый код перестанет работать, а другие устройства попросят новый.')}</p>` : '') +
      `<div class="fld"><label for="lk-in">${T2('16 letters and numbers', '16 букв и цифр')}</label><input id="lk-in" class="tin tsm lkin" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40" placeholder="XXXX-XXXX-XXXX-XXXX" translate="no" value="${esc(L.t || '')}"${L.busy ? ' disabled' : ''}>` +
      `<p class="hint2">${T2('Capitals, spaces and dashes don’t matter.', 'Регистр, пробелы и дефисы не важны.')}</p>${L.err ? `<p class="lkerr" role="alert">${esc(L.err)}</p>` : ''}</div>` +
      foot((L.why === 'miss' ? `<button class="lnk" data-act="lk-step" data-v="lost">${T2('I’ve lost it', 'Я его потерял')}</button>` : '') + `<button class="btn pri" data-act="lk-go"${L.busy ? ' disabled' : ''}>${L.busy ? esc(L.busy) : T2(x[2], x[3])}</button>`); }
  if (L.step === 'lost') return H('Lost the code?', 'Потерял код?') +
    `<p class="sub"><b>${T2('If Money still opens on another device:', 'Если «Деньги» ещё открываются на другом устройстве:')}</b> ${T2('open it there, scroll down to Privacy and lock, and tap Make a new recovery code. Then type that one here.', 'открой их там, пролистай вниз до «Защита» и нажми «Сделать новый код». Потом введи его здесь.')}</p>` +
    `<p class="sub"><b>${T2('If no device opens it:', 'Если не открываются нигде:')}</b> ${T2('nobody can read the old entries, not even Dingus. You can start Money again, empty. A locked copy stays on this device in case the code turns up.', 'старые записи не прочитать никому, даже Dingus. Можно начать «Деньги» заново, с нуля. Закрытая копия останется на этом устройстве, вдруг код найдётся.')}</p>` +
    (L.err ? `<p class="lkerr" role="alert">${esc(L.err)}</p>` : '') +
    foot(`<button class="btn del" data-act="lk-wipe"${L.busy ? ' disabled' : ''}>${L.busy ? esc(L.busy) : L.sure ? T2('Tap again to start empty', 'Нажми ещё раз, чтобы начать с нуля') : T2('Start Money again', 'Начать заново')}</button><button class="btn pri" data-act="lk-type" data-v="miss">${T2('I have the code', 'Код у меня')}</button>`);
  if (L.step === 'off') return H('Turn encryption off?', 'Выключить шифрование?') +
    `<p class="sub">${T2('Your balance and spending go back to being saved online in a form that can be read, and the recovery code stops working. Nothing is lost.', 'Баланс и траты снова будут храниться в сети в читаемом виде, а код восстановления перестанет работать. Ничего не пропадёт.')}</p>` + (L.err ? `<p class="lkerr" role="alert">${esc(L.err)}</p>` : '') +
    foot(`<button class="btn" data-act="lk-step" data-v="home">${T2('Keep it on', 'Оставить')}</button><button class="btn del" data-act="lk-off"${L.busy ? ' disabled' : ''}>${L.busy ? esc(L.busy) : T2('Turn it off', 'Выключить')}</button>`);
  // the front page of the sheet
  if (vlOn()) return H('Privacy and lock', 'Защита') +
    `<div class="lkst"><span class="cap">${hico('lock')}</span><span class="rt"><b>${T2('Money is encrypted', '«Деньги» зашифрованы')}</b><small>${T2('Only your devices can read it, with the key they keep or your recovery code.', 'Прочитать их могут только твои устройства: своим ключом или твоим кодом.')}</small></span></div>` +
    (VL.bad ? `<p class="note-s stold">${T2('Some entries can’t be opened here: ' + VL.bad + '. They were saved with a different code. Open Money on your other device to sort it out.', 'Не открываются записей: ' + VL.bad + '. Они сохранены с другим кодом. Открой «Деньги» на другом устройстве, чтобы это исправить.')}</p>` : '') + lockTog() +
    `<div class="fld"><span class="lb">${T2('Recovery code', 'Код восстановления')}</span><button class="btn" data-act="lk-make">${T2('Make a new recovery code', 'Сделать новый код')}</button><p class="note-s">${T2('For when you’ve lost the old one or someone has seen it. The old one stops working.', 'Если старый потерялся или его кто-то увидел. Старый перестанет работать.')}</p></div>` +
    foot(`<button class="btn" data-act="lk-step" data-v="off">${T2('Turn encryption off', 'Выключить шифрование')}</button><button class="btn pri" data-act="close">${T2('Done', 'Готово')}</button>`);
  if (VL.L && vlKey()) return H('Now try the code', 'Теперь проверь код') +
    `<ol class="steps lks"><li>${T2('On your other device, open Dingus, then Life, then Money.', 'На другом устройстве открой Dingus, потом «Жизнь», потом «Деньги».')}</li><li>${T2('Tap <b>Type the code</b> and type it in.', 'Нажми <b>Ввести код</b> и введи его.')}</li></ol>` +
    `<p class="sub">${T2('That proves the code works. Then Money is encrypted on both, and the readable copy is removed. Until then nothing changes.', 'Так видно, что код работает. После этого «Деньги» шифруются на обоих, а читаемая копия удаляется. До этого ничего не меняется.')}</p>` + lockTog() +
    foot(`<button class="btn" data-act="lk-make">${T2('Start again', 'Начать заново')}</button><button class="btn" data-act="lk-type" data-v="one">${T2('I only use this device', 'Одно устройство')}</button>`);
  return H('Keep Money private', 'Защита «Денег»') +
    `<p class="sub">${T2('Encryption scrambles your balance and spending before they leave this device, so only your devices can read them.', 'Шифрование прячет баланс и траты ещё до отправки с этого устройства, и прочитать их могут только твои устройства.')}</p>` +
    `<ol class="steps lks"><li>${T2('Dingus makes a recovery code, and you write it down.', 'Dingus делает код восстановления, а ты его записываешь.')}</li><li>${T2('You type it on your other device, which proves it works.', 'Ты вводишь его на другом устройстве, и видно, что он работает.')}</li><li>${T2('Money is encrypted, and only then is the readable copy removed.', '«Деньги» шифруются, и только потом удаляется читаемая копия.')}</li></ol>` +
    `<p class="note-s">${T2('One real cost: if you lose both devices and the code, nobody can open Money again. You can turn encryption off at any time.', 'Есть одна цена: если потеряешь оба устройства и код, «Деньги» не откроет уже никто. Шифрование можно выключить в любой момент.')}</p>` +
    (L.err ? `<p class="lkerr" role="alert">${esc(L.err)}</p>` : '') + lockTog() + foot(`<button class="btn pri" data-act="lk-make"${L.busy ? ' disabled' : ''}>${T2('Make my recovery code', 'Сделать код')}</button>`);
}
const lockSheet = k => k === 'mlock' ? mlockHTML() : undefined;

/* ---------- clicks and typing ---------- */
const lkOpen = (step, more) => { S.lk = Object.assign({ step }, more); openSheet('mlock'); if (step === 'type') setTimeout(() => { const el = $('#lk-in'); if (el) el.focus(); }, 80); };
async function lkBusy(text, fn) { // one thing at a time, with the button saying what's happening
  const L = S.lk; if (!L || L.busy) return; L.busy = text; L.err = ''; const show = () => { if (S.sheet === 'mlock' && S.lk === L) renderSheet(); }; show();
  try { await fn(L); } catch (e) { console.warn('Dingus lock', e && e.code, e); L.err = lkFail(e); if (S.lk !== L) toast(L.err); }
  L.busy = ''; show();
}
async function lkGo() {
  const why = S.lk.why;
  return lkBusy(T2('Checking…', 'Проверяю…'), async L => {
    const lock = why === 'new' ? L.made.lock : VL.L, K = await lockTry(lock, L.t);
    if (!K) { L.err = codeRead(L.t).length === 16 ? T2('That isn’t the right code. Check each letter and number.', 'Код не подходит. Проверь каждую букву и цифру.') : T2('The code has 16 letters and numbers. This has ' + codeRead(L.t).length + '.', 'В коде 16 букв и цифр. Здесь: ' + codeRead(L.t).length + '.'); return; }
    if (why === 'open') { closeSheet(); return mOpened(); }
    if (why === 'miss') { await keyKeep(K); closeSheet(); vlTake(VL.raw); toast(T2('Done. This device can open Money now.', 'Готово. Это устройство теперь открывает «Деньги».')); return; }
    L.busy = T2('Saving a copy…', 'Сохраняю копию…'); renderSheet();
    if (navigator.onLine === false) throw oops('unavailable');
    await lkDB().then(db => db.close(), () => { throw oops('copy'); }); if (!await copyKeep('before')) throw oops('copy');
    L.busy = T2('Encrypting…', 'Шифрую…'); renderSheet();
    await vlRewrite(why === 'new' ? 'code' : 'on', K, lock);
    VL.KS[K.kid] = K; await keyKeep(K).catch(() => {}); vlTake(VL.raw); closeSheet(); toast(why === 'new' ? T2('The new code is in use. Your other devices will ask for it.', 'Новый код действует. Другие устройства попросят его.') : T2('Money is encrypted, and the readable copy is gone', '«Деньги» зашифрованы, читаемой копии больше нет'));
  });
}
function lockAct(act, v) {
  const L = S.lk;
  switch (act) {
    case 'lk-open': lkOpen('home'); break;
    case 'lk-no': try { localStorage.setItem('vasek.mlno', '1'); } catch (_) {} render(); toast(T2('It’s at the bottom of Money whenever you want it', 'Это всегда есть внизу раздела «Деньги»')); break;
    case 'lk-unlock': mUnlock(); break;
    case 'lk-type': lkOpen('type', { why: v, made: L && L.made }); break;
    case 'lk-step': lkOpen(v); break;
    case 'lk-make': if (!L) lkOpen('home'); lkBusy('…', async x => { if (navigator.onLine === false) throw oops('unavailable'); const db = await lkDB().catch(() => { throw oops('copy'); }); db.close(); x.made = await lockMake(); x.step = 'code'; }); break;
    case 'lk-copy': navigator.clipboard.writeText(codeShow(L.made.code)).then(() => toast(T2('Copied. Paste it into your password manager.', 'Скопировано. Вставь в менеджер паролей.'))).catch(() => toast('Couldn’t copy')); break;
    case 'lk-saved': if (vlOn()) { lkOpen('type', { why: 'new', made: L.made }); break; }
      lkBusy('…', async x => { await keyKeep(x.made.K); await LS.money.merge({ lock: x.made.lock }); VL.L = x.made.lock; x.made = null; x.step = 'home'; }); break; // the code itself is forgotten here
    case 'lk-go': lkGo(); break;
    case 'lk-off': lkBusy(T2('Turning off…', 'Выключаю…'), async () => { if (!await copyKeep('before')) throw oops('copy'); await vlRewrite('off'); if (VL.pref && VL.pref !== 'n') mlSet(''); closeSheet(); toast(T2('Encryption is off', 'Шифрование выключено')); }); break;
    case 'lk-wipe': if (!L.sure) { L.sure = true; renderSheet(); break; }
      lkBusy(T2('Starting again…', 'Начинаю заново…'), async () => { if (!await copyKeep('before')) throw oops('copy'); await vlRewrite('wipe'); closeSheet(); toast(T2('Money is empty and ready', '«Деньги» пустые и готовы к работе')); }); break;
    default: return false;
  }
  return true;
}
function lockInput(e) {
  const t = e.target; if (t.id === 'lk-in' && S.lk) { S.lk.t = t.value; return true; }
  if (t.id === 'imp-code') { S.impCode = t.value; return true; }
  return false;
}
function lockChange(e) {
  const t = e.target; if (t.id === 'lk-in' || t.id === 'imp-code') return true;
  if (t.id !== 'lk-on') return false;
  const want = t.checked; t.disabled = true;
  (async () => {
    try {
      if (!want) mlSet('');
      else if (NATIVE) { const x = await natAsk(); if (x && x.ok) { VL.open = true; mlSet('n'); } else if (x && x.why === 'none') toast(T2('Set a screen lock on your phone first, then try again', 'Сначала включи блокировку экрана на телефоне, потом попробуй снова')); }
      else { const id = await helloMake(); VL.open = true; mlSet('w:' + id); }
      if (want && VL.pref) toast(T2('Money locks itself on this device from now on', 'Теперь «Деньги» закрываются на этом устройстве сами'));
    } catch (_) { toast(T2('Nothing was changed', 'Ничего не изменилось')); }
    if (S.sheet === 'mlock') renderSheet(); render();
  })();
  return true;
}
const lockKeyDown = e => { if (e.key !== 'Enter' || (e.target && e.target.id) !== 'lk-in') return false; e.preventDefault(); lkGo(); return true; };

/* ---------- backups: Money stays sealed in the file, and opens with the code that was in use when it was made ---------- */
const fileLock = D => isObj(D) && isObj(D.money) && isObj(D.money.lock) && D.money.lock.on ? D.money.lock : null;
const hasMoney = D => isObj(D) && Object.keys(D).some(p => p === 'money' || p.startsWith('money/months/'));
const plainHere = () => !vlOn() && !!S.money && !!(S.money.bal || kept(S.money.subs).length || kept(S.money.goals).length || allTx().length);
function impNeed(d) { // 'code': the file has its own code · 'miss': this device hasn't opened Money yet
  const D = d && d.docs, F = fileLock(D); if (!hasMoney(D)) return '';
  if (F && !VL.KS[F.kid] && (plainHere() || (vlOn() && VL.L.kid !== F.kid))) return 'code';
  return vlMiss() && !(F && F.kid === VL.L.kid) ? 'miss' : '';
}
function impLockHTML(d) {
  const n = impNeed(d), F = fileLock(d && d.docs);
  if (n === 'code') return `<div class="fld"><label for="imp-code">${T2('Recovery code for Money in this backup', 'Код восстановления для «Денег» в этой копии')}</label><input id="imp-code" class="tin tsm lkin" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40" placeholder="XXXX-XXXX-XXXX-XXXX" translate="no" value="${esc(S.impCode || '')}"><p class="hint2">${T2('Money was locked with a different code when this was saved. Leave it empty to bring back everything except Money.', 'Когда сохранялась эта копия, «Деньги» были закрыты другим кодом. Оставь пустым, чтобы вернуть всё, кроме «Денег».')}</p></div>`;
  if (n === 'miss') return `<p class="note-s stold">${T2('Money will be left out: this device needs your recovery code first. Open Money, type it, then import again.', '«Деньги» не вернутся: сначала этому устройству нужен код восстановления. Открой «Деньги», введи его и повтори импорт.')}</p>`;
  return F ? `<p class="note-s">${T2('Money in this backup is encrypted. It opens with your recovery code.', '«Деньги» в этой копии зашифрованы. Они откроются твоим кодом восстановления.')}</p>` : '';
}
async function impCodeOK(d) { // false: stay on the sheet, the code was wrong
  if (impNeed(d) !== 'code' || !codeRead(S.impCode)) return true;
  const K = await lockTry(fileLock(d.docs), S.impCode); if (!K) { toast(T2('That code doesn’t open this backup', 'Этот код не подходит к копии')); return false; }
  VL.KS[K.kid] = K; await keyKeep(K).catch(() => {}); S.impCode = ''; return true;
}
async function vlRestore(D) { // the money parts of a full backup, when either side is encrypted. false: Money was left out
  const F = fileLock(D), rawM = {}; for (const p in D) if (p.startsWith('money/months/')) rawM[p.slice(13)] = D[p];
  if (impNeed({ docs: D })) return false;
  if (F && (!vlOn() || VL.L.kid === F.kid)) { // the same key, or nothing here yet: put it back as it is
    for (const m in rawM) await mergeNow(LS.months.doc(m), noNull(rawM[m]));
    await mergeNow(LS.money, noNull(vlOn() ? bare(D.money, 'lock') : D.money)); return true;
  }
  const P = await vlRead(D.money || {}, rawM, VL.KS);
  const part = {}; for (const k of PLAINK) if (P.money[k] && (k === 'bal' || k === 'pay' || Object.keys(P.money[k]).length)) part[k] = P.money[k];
  if (Object.keys(part).length) saveMoney(part);
  for (const m in P.months) if (Object.keys(P.months[m]).length) { S.mtx[m] = Object.assign({}, S.mtx[m], P.months[m]); txPut(m, P.months[m]); }
  await Promise.all([...queues.values()]); return true;
}

/* =====================================================================================================
   BILLS: ONE PAYMENT, IN THE CALENDAR AND IN MONEY
   A subscription is kept once, in money.subs. The calendar draws it from there (Day, Week, Month), so there's
   nothing to keep in step: open it from either side and it's the same entry.
   - "Spotify subscription", or a price that repeats ("rent £650 every month"), asks for the price, how often and
     when to warn you, instead of becoming a task. "Cancel Spotify" stays a task. Every guess can be turned down.
   - More fields on a subscription, all optional: warn (days before; -1 off; none: 1, or 3 for a free trial),
     cur + cp (the price in euros or dollars). p stays the amount in pence, which is what Money counts with.
   ===================================================================================================== */
const BCUR = { GBP: '£', EUR: '€', USD: '$' };
const bWarn = s => Number.isInteger(s.warn) ? s.warn : s.trial ? 3 : 1;
const bWarnName = n => n < 0 ? T2('Off', 'Не напоминать') : n === 0 ? T2('On the day', 'В тот же день') : n === 1 ? T2('The day before', 'За день') : n === 7 ? T2('A week before', 'За неделю') : T2(n + ' days before', 'За ' + n + ' ' + ruN(n, 'день', 'дня', 'дней'));
const bOwn = s => s.cur && s.cp && BCUR[s.cur] ? (mHid() ? BCUR[s.cur] + '•••' : BCUR[s.cur] + (s.cp / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })) : ''; // "$20.00", only for a price that isn't in pounds
const bCyc = c => T2(CYC[c || 'm'][1], { w: 'в неделю', m: 'в месяц', q: 'раз в 3 месяца', y: 'в год' }[c || 'm']);

/* ---------- what you typed: is it a bill? ---------- */
const BWORD = /(^|[^\p{L}])(subscriptions?|membership|free trial|direct debit|renews|подписк\p{L}*|абонемент\p{L}*|пробн\p{L}* период\p{L}*|автоплат[её]ж\p{L}*)(?!\p{L})/iu;
const BSOFT = /(^|[^\p{L}])(bill|rent|insurance|contract|instalment|счет за|счёт за|аренд\p{L}*|квартплат\p{L}*|страховк\p{L}*)(?!\p{L})/iu;
// "Cancel Spotify subscription" is a job to do, not a payment
const BVERB = /^((cancel|stop|end|quit|pause|unsubscribe|change|check|review|ask|call|phone(?! (bill|contract|plan|insurance))|ring|email|message|text|sort|update|switch|compare|find|look|set|sign|get|try|decide|think|buy|gift|read|write|send|renew|start|remind|remember)(?!\p{L})|отмен|отказ|позвон|провер|узна|напис|смен|найт|найд|оформ|куп|подум|продл|прочит|спрос|отправ|сравн|разобр)/iu;
const BCYC = [['q', /(every (3|three) months|quarterly|раз в (3|три) месяца|каждые (3|три) месяца)/i], ['y', /(every year|each year|yearly|annual(ly)?|(a|per) year|\/ ?(yr|year)|в год|ежегодн\p{L}*|каждый год)/iu],
  ['m', /(every month|each month|monthly|(a|per) month|\/ ?(mo|month)|в месяц|ежемесячн\p{L}*|каждый месяц)/iu], ['w', /(every week|each week|weekly|(a|per) week|\/ ?(wk|week)|в неделю|еженедельн\p{L}*|каждую неделю)/iu]];
const BAMT = /([£€$])\s*(\d{1,6}(?:[.,]\d{1,2})?)(?!\d)|(?<![\d.,])(\d{1,6}(?:[.,]\d{1,2})?)\s*(£|€|\$|(?:gbp|eur|usd|pounds?|euros?|dollars?|фунт\p{L}*|евро|доллар\p{L}*)(?!\p{L}))/iu;
const bCurOf = s => /[€]|^eu|^евро/i.test(s) ? 'EUR' : /[$]|^us|^dol|^долл/i.test(s) ? 'USD' : 'GBP';
function billRead(v) { // everything a line of text says about a payment
  const o = { raw: v, name: '', amt: '', cur: 'GBP', cyc: null, next: '', trial: /free trial|(^|\s)trial(\s|$)|пробн/i.test(v) }; let s = ' ' + v + ' ';
  const a = s.match(BAMT); if (a) { o.amt = (a[2] || a[3]).replace(',', '.'); o.cur = bCurOf(a[1] || a[4]); s = s.replace(a[0], ' '); }
  let q = V.parse(s.trim(), new Date());
  if (q.repeat && q.repeat.type === 'monthly') { o.cyc = 'm'; o.next = q.dated && q.date || ''; s = q.title || ''; }
  for (const [k, re] of BCYC) if (re.test(s)) { if (!o.cyc) o.cyc = k; s = s.replace(re, ' '); break; }
  q = V.parse(s.replace(/\s+/g, ' ').trim(), new Date());
  if (!o.next && q.dated && q.date) o.next = q.date;
  if (!o.next && q.deadline) o.next = q.deadline;
  if (o.next && o.next < todayStr()) o.next = '';
  s = ' ' + (q.title || '') + ' ';
  s = s.replace(/(^|[^\p{L}])(free trial( of| for| with)?|trial|subscriptions?( to| for)?|direct debit( for| to)?|renews( on)?|подписк\p{L}*( на)?|пробн\p{L}* период\p{L}*( на| в)?|автоплат[её]ж\p{L}*( за)?)(?!\p{L})/giu, ' ').replace(/^\s*(my|the|a|for|on|pay|за|на|мо[яй]|оплат\p{L}*|платить|заплатить)\s+/iu, ' ').replace(/\s+(on|from|for|at|с|на|за)\s*$/i, ' ').replace(/\s+/g, ' ').replace(/^[\s,.:;–-]+|[\s,.:;–-]+$/g, '');
  const k = s && subKey(s); o.name = (k && k.known && s.split(' ').length <= 3 ? k.name : cap(s)).slice(0, 40);
  return o;
}
function billLike(v) { // 2: ask straight away, 1: only offer it, 0: no
  v = String(v || '').trim(); if (v.length < 3 || !areaOn('money')) return 0;
  const amt = BAMT.test(v), cyc = BCYC.some(([, re]) => re.test(v)), w = subNorm(v).split(' '), k = subKey(v);
  const yes = BWORD.test(v), maybe = BSOFT.test(v) || (k && k.known && w.length <= 3);
  if (BVERB.test(v)) return yes || (maybe && amt) ? 1 : 0;
  return yes || (amt && cyc) || (maybe && amt && k && k.known) ? 2 : maybe ? 1 : 0;
}
function billParse(v) { // for the add box
  if (S.qaNoBill === v || !LS.money || qctx() === 'shop' || billLike(v) !== 2) return null;
  const o = billRead(v); if (qctx() === 'money' && o.amt && !o.cyc) return null; // on the Money page that's a payment you've made
  return Object.assign(o, { bill: true, title: o.name || v });
}
function billPreview(q, pv) {
  $('#qaadd').disabled = !LS.money;
  const chip = (ic, l, dim) => `<span class="chip${dim ? ' dim' : ''}">${ic}<span>${l}</span></span>`;
  pv.innerHTML = `<div class="pv-h"><span class="cap" style="${tone(COLORS.peri)}">${lico('rep')}</span><b translate="no">${esc(q.name || cap(q.raw))}</b></div><div class="chips">` +
    chip(q.amt ? '' : lico('pound'), q.amt ? BCUR[q.cur] + esc(q.amt) : T2('No price yet', 'Цены пока нет'), !q.amt) + chip(I.rep, T2(CYC[q.cyc || 'm'][0], { w: 'Каждую неделю', m: 'Каждый месяц', q: 'Раз в 3 месяца', y: 'Каждый год' }[q.cyc || 'm']), !q.cyc) + chip(I.cal, q.next ? esc(shortDay(q.next)) : T2('No date yet', 'Даты пока нет'), !q.next) + '</div>' +
    `<button type="button" class="chip mkh" data-act="bl-no">${q.amt ? lico('bag') + T2('Just log it as spending', 'Просто записать как трату') : I.list + T2('Just a task', 'Просто задача')}</button>` +
    `<p>${T2('A payment that comes back. Press Add to set the price and the warning. It shows in Calendar and in Money.', 'Регулярный платёж. Нажми «Добавить», чтобы указать цену и напоминание. Он будет и в календаре, и в «Деньгах».')}</p>`;
  pv.hidden = false;
}
function billAsk(o, more) { // the subscription form, filled in with what's known
  openSub(null); Object.assign(S.lsh, { n: o.name || '', amt: o.amt || '', cur: o.cur || 'GBP', cyc: o.cyc || 'm', next: o.next || '', trial: !!o.trial }, more);
  if (S.lsh.cur !== 'GBP') bRate(); renderSheet();
}
function billSubmit(q) { if (vlStop()) return; billAsk(q, { from: q.raw }); }
const billChip = q => q && q.title && !q.repeat && !q.start && billLike(q.title) === 1 && LS.money && !BVERB.test(q.title) ? `<button type="button" class="chip mkh" data-act="bl-qa">${lico('rep')}${T2('Make it a bill instead', 'Лучше сделать платежом')}</button>` : '';

/* ---------- a task that's really a bill ---------- */
const billFormBtn = f => f.kind !== 'event' && f.title && billLike(f.title) && LS.money ? `<button class="pill mkr" data-act="bl-form">${lico('rep')}${T2('Make it a bill in Money', 'Сделать платежом в «Деньгах»')}</button>` : '';
function billFromTask(t) {
  const o = billRead(t.title), r = t.repeat && t.repeat.type; if (!o.cyc && r) o.cyc = r === 'weekly' ? 'w' : 'm';
  if (!o.next) { const d = t.repeat ? V.nextOccurrence(t, V.addDays(todayStr(), -1)) : t.date || t.deadline; if (d && d >= todayStr()) o.next = d; }
  billAsk(o, { task: t.id || null, from: F && F.fromQA && !t.id ? $('#qain').value.trim() : null });
}
const billTasks = () => { const no = S.settings.bno || {}; return !LS.money || vlMiss() ? [] : [...S.tasks.values()].filter(t => !t.done && !no[t.id] && billLike(t.title) === 2).slice(0, 3); };
function billTaskCard() {
  const L = billTasks(); if (!L.length) return '';
  return `<div class="card sspot"><h2 class="ch">${T2(L.length === 1 ? 'A task that looks like a bill' : 'Tasks that look like bills', L.length === 1 ? 'Задача, похожая на платёж' : 'Задачи, похожие на платежи')}</h2><p class="note-s" style="margin-top:0">${T2('As a bill it comes back by itself, warns you before it’s taken, and counts in what’s safe to spend.', 'Платёж повторяется сам, предупреждает заранее и учитывается в том, сколько можно тратить.')}</p>` +
    L.map(t => `<div class="ssrow"><span class="cap" style="${tone(COLORS.peri)}">${lico('rep')}</span><span class="rt"><b translate="no">${esc(t.title)}</b><small>${t.date ? esc(V.fmtDay(t.date)) : T2('No date', 'Без даты')}</small></span>` +
      `<span class="ss-b"><button class="btn" data-act="bl-keep" data-v="${esc(t.id)}">${T2('Keep', 'Оставить')}</button><button class="btn pri" data-act="bl-task" data-v="${esc(t.id)}">${T2('Make a bill', 'В платежи')}</button></span></div>`).join('') + '</div>';
}

/* ---------- the form: more than the price ---------- */
function bRate() { // about how much that is in pounds. Only the currency's name leaves the device
  const L = S.lsh, c = L && L.cur; if (!c || c === 'GBP') return;
  const put = r => { S.brate = Object.assign({}, S.brate, { [c]: r }); if (S.lsh === L && L.cur === c && !L.gbpOwn) { bRateFill(L); renderSheet(); } };
  if (S.brate && S.brate[c]) { bRateFill(L); return; }
  fJSON('https://api.frankfurter.dev/v2/rate/' + c.toLowerCase() + '/gbp').then(j => { const r = +(j && (j.rate || (j.rates && j.rates.GBP))); if (r > 0.05 && r < 20) put(r); }).catch(() => {});
}
function bRateFill(L) { const r = S.brate && S.brate[L.cur], p = pence(L.amt); if (r && !L.gbpOwn) L.gbp = p ? (Math.round(p * r) / 100).toFixed(2) : ''; }
const billCurHTML = L => `<div class="seg bcur" role="group" aria-label="${T2('Currency', 'Валюта')}">${Object.entries(BCUR).map(([k, s]) => `<button data-act="bl-cur" data-v="${k}" aria-pressed="${(L.cur || 'GBP') === k}" aria-label="${{ GBP: T2('Pounds', 'Фунты'), EUR: T2('Euros', 'Евро'), USD: T2('Dollars', 'Доллары') }[k]}">${s}</button>`).join('')}</div>`;
const billGbpHTML = L => (L.cur || 'GBP') === 'GBP' ? '' : `<div class="fld"><label for="sub-g">${T2('About how much is that in pounds?', 'Сколько это примерно в фунтах?')}</label><div class="amt-in"><span>£</span><input id="sub-g" class="tin tsm" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(L.gbp || '')}"></div>` +
  `<p class="hint2">${S.brate && S.brate[L.cur] && !L.gbpOwn ? T2('Worked out at today’s rate, from <span translate=no>frankfurter.dev</span>. Your bank’s will be slightly different.', 'Посчитано по сегодняшнему курсу с <span translate=no>frankfurter.dev</span>. У банка он немного другой.') : T2('Money counts in pounds, so it uses this amount.', '«Деньги» считают в фунтах, поэтому нужна эта сумма.')}</p></div>`;
const billWarnHTML = L => { const cur = L.warn ?? (L.trial ? 3 : 1); return `<div class="fld"><label for="sub-warn">${T2('Warn me', 'Напомнить')}</label><select class="sel" id="sub-warn">${[-1, 0, 1, 2, 3, 7].map(n => `<option value="${n}"${n === cur ? ' selected' : ''}>${bWarnName(n)}</option>`).join('')}</select></div>`; };
const billOut = L => L.from && !L.id ? `<button class="btn" data-act="bl-astask">${T2('Just a task', 'Просто задача')}</button>` : '';

/* ---------- in the calendar ---------- */
function billsOn(d) { // still to come: from the subscriptions; already taken: from what's been logged
  if (!areaOn('money') || !S.money) return [];
  const td = todayStr(), out = [];
  if (d <= td) for (const [id, t] of kept(S.mtx[ymOf(d)])) if (t.s && t.d === d && t.k === 'out') out.push({ paid: true, id, m: ymOf(d), sid: t.s, n: t.n, p: t.p });
  if (d >= td) for (const x of subsDue(d, V.addDays(d, 1))) if (!out.some(o => o.sid === x.s.id)) out.push({ sid: x.s.id, n: x.s.n, p: x.s.p, s: x.s, trial: x.s.trial && x.d === x.s.next });
  return out;
}
const billRow = b => `<button class="row xrow blrow${b.paid ? ' paid' : ''}" ${b.paid ? `data-act="m-edit" data-tid="${esc(b.id)}" data-m="${esc(b.m)}"` : `data-act="sub-edit" data-sid="${esc(b.sid)}"`} style="${tone(COLORS.peri)}"><span class="xr-t num">${b.s && bOwn(b.s) || gbp(b.p)}</span><span class="rt"><span class="ti">${esc(b.n)}</span>` +
  `<span class="meta"><span>${b.paid ? T2('Paid', 'Оплачено') : b.trial ? T2('Free trial ends', 'Конец пробного периода') : T2('Payment', 'Платёж')}</span></span></span></button>`;
const billRows = d => billsOn(d).map(billRow).join('');
const billMark = d => { const L = billsOn(d); return L.length ? `<span class="mbl${L.every(b => b.paid) ? ' paid' : ''}" style="${tone(COLORS.peri)}"><b>£</b><span translate="no">${esc(L[0].n)}${L.length > 1 ? ' +' + (L.length - 1) : ''}</span></span>` : ''; }; // in Month: a small £, with the name where there's room
const billLabel = d => { const n = billsOn(d).length; return n ? T2(', ' + plural(n, 'payment'), ', платежей: ' + n) : ''; };

/* ---------- reminders ---------- */
function billRems(now) {
  const out = [], td = todayStr(); if (!areaOn('money') || !S.money) return out;
  for (const x of subsDue(td, V.addDays(td, 18))) {
    const s = x.s, w = bWarn(s), tr = s.trial && x.d === s.next; if (w < 0) continue;
    let at = w ? atMin(V.addDays(x.d, -w), 18 * 60) : atMin(x.d, V.toMin(remDay() || '09:00')); if (inSleepHours(at)) at = wakeAfter(at); if (at <= now) continue;
    const when = w === 0 ? T2('today', 'сегодня') : w === 1 ? T2('tomorrow', 'завтра') : w === 7 ? T2('in a week', 'через неделю') : T2('in ' + w + ' days', 'через ' + w + ' ' + ruN(w, 'день', 'дня', 'дней')), day = shortDay(x.d), own = s.cur && s.cp && BCUR[s.cur] ? BCUR[s.cur] + (s.cp / 100).toFixed(2) : gbpX(s.p);
    out.push({ id: 'b' + s.id + x.d, at, kind: 'task', title: tr ? T2(s.n + ' free trial ends ' + when, s.n + ': пробный период заканчивается ' + when) : T2(s.n + ' renews ' + when, s.n + ': продление ' + when),
      text: tr ? (mlPriv() ? '' : T2('Then ' + own + ' ' + bCyc(s.cyc) + '. ', 'Потом ' + own + ' ' + bCyc(s.cyc) + '. ')) + T2('Cancel before ' + day + ' if you don’t want it.', 'Если не нужно, отмени до ' + day + '.')
        : mlPriv() ? T2('The payment goes out on ' + day + '.', 'Платёж: ' + day + '.') : T2(own + ' will go out on ' + day + '.', own + ' спишут ' + day + '.') });
  }
  return out;
}

/* ---------- clicks ---------- */
function billAct(act, v) {
  const L = S.lsh;
  switch (act) {
    case 'bl-no': S.qaNoBill = $('#qain').value.trim(); reparse(); $('#qain').focus(); break;
    case 'bl-qa': if (S.qa) billSubmit(Object.assign(billRead($('#qain').value.trim()), {})); break;
    case 'bl-form': { const t = formTask(); t.id = F.id || null; if (vlStop()) break; billFromTask(t); break; }
    case 'bl-task': { const t = S.tasks.get(v); if (t && !vlStop()) billFromTask(t); break; }
    case 'bl-keep': { const was = S.settings.bno || {}; S.settings.bno = Object.assign({}, was, { [v]: 1 }); saveSettings(); render(); toast(T2('It stays a task', 'Останется задачей'), () => { S.settings.bno = Object.assign({}, was, { [v]: null }); saveSettings(); render(); }); break; }
    case 'bl-cur': if (L) { L.cur = v; L.gbpOwn = false; L.gbp = ''; bRate(); renderSheet(); } break;
    case 'bl-astask': { const raw = L && L.from; if (!raw || !store.tasks) break; const q = V.parse(raw, new Date()), t = newTask(fromParse(q)); closeSheet(); putTask(t); clearQA(); S.addCtx = null; qaSync(); if (!nqAsk(t)) addedToast(t); break; }
    default: return false;
  }
  return true;
}

/* =====================================================================================================
   A REVOLUT STATEMENT, READ ON THIS DEVICE
   Revolut gives a statement as Excel (or CSV) with ten columns: Type, Product, Started Date, Completed Date,
   Description, Amount, Fee, Currency, State, Balance. Dingus opens the file here, shows what it would add, and
   adds it only when you say so. The file itself is never saved or sent, and account numbers are taken out of names.
   - Nothing twice: every line has a fingerprint (time, amount, words) kept inside its entry as rv. The same line in
     another file is skipped, and one you'd already logged (by hand, from a card notification, or as a subscription)
     is matched and marked instead of added.
   - Undo: entries carry the import they came from (im), matched ones the import that marked them (rm).
   ===================================================================================================== */
const STH = { type: ['type'], prod: ['product'], start: ['started date'], done: ['completed date'], desc: ['description'], amt: ['amount'], fee: ['fee'], cur: ['currency'], state: ['state'], bal: ['balance'] };
const STORD = ['type', 'prod', 'start', 'done', 'desc', 'amt', 'fee', 'cur', 'state', 'bal']; // the order, for a statement with headings in another language
const stErr = code => Object.assign(new Error(code), { st: code });

/* ---------- opening the file ---------- */
async function zipRead(buf, want) { // the parts of an .xlsx we need, as text
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), out = {}; let e = buf.length - 22;
  while (e >= 0 && e > buf.length - 66000 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0 || v.getUint32(e, true) !== 0x06054b50) throw stErr('file');
  let n = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true), total = 0;
  while (n-- > 0 && v.getUint32(p, true) === 0x02014b50) {
    const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), big = v.getUint32(p + 24, true), nl = v.getUint16(p + 28, true), name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nl)), at = v.getUint32(p + 42, true);
    if (want(name)) {
      if ((total += big) > 6e7) throw stErr('big');
      const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = buf.subarray(s, s + size);
      out[name] = new TextDecoder().decode(how === 8 ? await cpPipe(raw, new DecompressionStream('deflate-raw')) : raw);
    }
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return out;
}
async function xlsxRows(buf) { // every sheet, as rows of text and numbers
  const F = await zipRead(buf, n => /^xl\/(sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(n)), X = s => { const d = new DOMParser().parseFromString(s, 'application/xml'); if (d.getElementsByTagName('parsererror').length) throw stErr('file'); return d; };
  const T = el => [...el.getElementsByTagNameNS('*', 't')].filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');
  const S0 = F['xl/sharedStrings.xml'] ? [...X(F['xl/sharedStrings.xml']).getElementsByTagNameNS('*', 'si')].map(T) : [];
  return Object.keys(F).filter(k => /worksheets/.test(k)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).map(k => [...X(F[k]).getElementsByTagNameNS('*', 'row')].map(r => {
    const out = []; let i = 0;
    for (const c of r.children) {
      const ref = (c.getAttribute('r') || '').match(/^[A-Z]+/); if (ref) i = [...ref[0]].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
      const t = c.getAttribute('t'), w = [...c.children].find(x => x.localName === 'v'), val = w ? w.textContent : '';
      out[i++] = t === 's' ? S0[+val] || '' : t === 'inlineStr' ? T(c) : t === 'str' || t === 'd' || t === 'b' || t === 'e' ? val : val === '' ? '' : +val;
    }
    return Array.from(out, x => x === undefined ? '' : x);
  }));
}
function csvRows(txt) {
  txt = txt.replace(/^\uFEFF/, ''); const first = txt.slice(0, (txt.indexOf('\n') + 1 || txt.length + 1) - 1), sep = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const out = []; let row = [], cur = '', q = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (q) { if (c === '"') { if (txt[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true; else if (c === sep) { row.push(cur); cur = ''; } else if (c === '\n') { row.push(cur.replace(/\r$/, '')); out.push(row); row = []; cur = ''; } else cur += c;
  }
  if (cur || row.length) { row.push(cur); out.push(row); }
  return out.filter(r => r.some(x => x.trim()));
}

/* ---------- understanding it ---------- */
function stWhen(v) { // "2026-12-03 18:22:10", an Excel day number, or "03/12/2026 18:22"
  if (typeof v === 'number') { if (v < 36526 || v > 73050) return null; const d = new Date(Math.round(v * 86400) * 1000 - 25569 * 864e5); return { d: d.toISOString().slice(0, 10), t: d.toISOString().slice(11, 16) }; }
  let m = String(v || '').trim().match(/^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d))?/); if (m) return { d: m[1] + '-' + m[2] + '-' + m[3], t: m[4] ? m[4] + ':' + m[5] : '12:00' };
  m = String(v || '').trim().match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})(?:,? (\d{1,2}):(\d\d))?/); return m && +m[2] < 13 ? { d: m[3] + '-' + V.pad(+m[2]) + '-' + V.pad(+m[1]), t: m[4] ? V.pad(+m[4]) + ':' + m[5] : '12:00' } : null;
}
function stPence(v) { // −12.5, "1,204.10", "1.204,10"
  if (typeof v === 'number') return Math.round(v * 100);
  let s = String(v ?? '').replace(/[\s\u00a0£€$]/g, '').replace(/[−–]/g, '-'); if (!s) return null;
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, '');
  return /^[-+]?\d+(\.\d+)?$/.test(s) ? Math.round(+s * 100) : null;
}
// Account numbers, sort codes, card endings and long references have no business in a spending log
const stSafe = s => String(s || '').replace(/\b[A-Z]{2}\d{2}(?:[ -]?[A-Z0-9]{4}){2,7}(?:[ -]?[A-Z0-9]{1,3})?\b/g, ' ').replace(/\b\d{2}-\d{2}-\d{2}\b/g, ' ').replace(/[*•x]{1,4}\s?\d{4}\b/gi, ' ').replace(/(?:\d[ -]?){6,}/g, ' ').replace(/\s+/g, ' ').replace(/\b(by|to|from|ref|iban|account)\s*$/i, '').replace(/^[\s,.:;*–-]+|[\s,.:;*–-]+$/g, '');
function stName(s) { s = stSafe(s).replace(/\s#?\d{2,5}$/, '').replace(/^(payment from|платёж от) (?=\S)/i, ''); return cap(s === s.toUpperCase() && /[A-Z]{4}/.test(s) ? s.toLowerCase().replace(/(^|[\s.&-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) : s).slice(0, 60); }
const STOWN = /^(to|from) (pocket|gbp|eur|usd|my |.*(savings|vault|pocket|flexible cash))|pocket (withdrawal|transfer)|(savings|vault) (top.?up|transfer|withdrawal)|^exchanged? |^balance migration|^(в|из) (карман|накоп)/i;
const STCAT = [['groc', 'sainsbury|marks (&|and) spencer|m&s|co-?op|spar|londis|budgens|costco|farmfoods|ocado|nisa|one stop|premier store'], ['eat', 'pret|greggs|caff[eè] nero|black sheep|gail.?s|itsu|wasabi|leon|popeyes|five guys|taco bell|tim hortons|tortilla|wagamama|german doner|just eat|uber ?eats|deliveroo|domino|papa john|burger king|wingstop|pho|bakery|coffee|kitchen|restaurant|grill|cafe'],
  ['out', 'wetherspoon|spoons|tavern|the .* arms|brewery|nightclub|students.? union'], ['trans', 'tfl|transport for|buses|railway|great western|gwr|south western|lner|avanti|trainline|national express|megabus|flixbus|ryanair|easyjet|wizz|british airways|uber|bolt|lime|voi|shell|esso|bp '],
  ['subs', 'apple\\.com|google (one|play|youtube)|openai|patreon'], ['shop', 'amzn|amazon|uniqlo|jd sports|tk ?maxx|shein|temu|etsy|h&m|decathlon|sports direct|currys|argos|ikea|wilko|flying tiger|b&m|poundland|home bargains'], ['fun', 'odeon|vue|cineworld|showcase|ticketmaster|dice\\.fm|fixr|eventbrite|waterstones|nintendo|epic games'],
  ['health', 'superdrug|holland (&|and) barrett|savers|specsavers|pharmacy|puregym|the gym|barber|nhs|dent'], ['bills', 'octopus energy|british gas|edf|thames water|vodafone|ee limited|o2|giffgaff|voxi|three|lebara|council|tv licen|landlord|letting|unite students']].map(([k, w]) => [k, new RegExp('(^|[^a-z])(' + w + ')', 'i')]);
function stCat(name) { const g = guessCat(name); if (g !== 'other') return g; const c = STCAT.find(([, re]) => re.test(name)); return c ? c[0] : 'other'; }
function stRead(sheets) { // { rows, skip, bal }
  let R = null, C = null, other = false;
  for (const L of sheets) {
    for (let i = 0; i < Math.min(L.length, 40) && !C; i++) {
      const h = L[i].map(x => String(x).trim().toLowerCase()), c = {}; for (const k in STH) { const j = h.findIndex(x => STH[k].includes(x)); if (j >= 0) c[k] = j; }
      if (['start', 'desc', 'amt'].every(k => k in c)) { C = c; R = L.slice(i + 1); }
      else if (h.length >= 10 && L[i + 1] && stWhen(L[i + 1][2]) && /^[A-Z]{3}$/.test(String(L[i + 1][7]).trim()) && stPence(L[i + 1][5]) != null) { C = {}; STORD.forEach((k, j) => { C[k] = j; }); R = L.slice(i + 1); other = true; }
    }
    if (C) break;
  }
  if (!C) throw stErr('kind');
  const most = k => { const n = {}; let best = ''; for (const r of R) { const v = String(r[C[k]] ?? '').trim().toUpperCase(); n[v] = (n[v] || 0) + 1; if (n[v] > (n[best] || 0)) best = v; } return best; }; // in another language, the usual word is the one for "finished" or "current account"
  const DONE = other ? most('state') : 'COMPLETED', CUR = other ? most('prod') : 'CURRENT';
  const out = [], skip = { wait: 0, cur: {}, pot: 0, bad: 0 }, seen = {}; let bal = null, bt = '';
  for (const r of R) {
    const g = k => C[k] == null ? '' : r[C[k]] ?? '', w = stWhen(g('start')) || stWhen(g('done')), a0 = stPence(g('amt')), raw = String(g('desc')).trim(); if (!w && !raw) continue;
    if (!w || a0 == null) { skip.bad++; continue; }
    const cur = String(g('cur') || 'GBP').trim().toUpperCase(), st = String(g('state')).trim().toUpperCase(), dn = stWhen(g('done'));
    if (cur !== 'GBP') { skip.cur[cur] = (skip.cur[cur] || 0) + 1; continue; }
    if (g('prod') && String(g('prod')).trim().toUpperCase() !== CUR) { skip.pot++; continue; }
    if ((st && st !== DONE) || (C.done != null && !dn)) { skip.wait++; continue; }
    const fee = Math.abs(stPence(g('fee')) || 0), net = a0 - fee, b = stPence(g('bal'));
    if (b != null && dn && dn.d + dn.t >= bt) { bt = dn.d + dn.t; bal = { p: b, d: dn.d, at: atMin(dn.d, V.toMin(dn.t)) }; }
    if (!net) continue;
    const key = w.d + ' ' + w.t + '|' + net + '|' + raw.toLowerCase(), n = seen[key] = (seen[key] || 0) + 1, type = String(g('type')).toLowerCase().replace(/_/g, ' ');
    const own = /exchange/.test(type) || STOWN.test(raw), name = stName(raw) || (net < 0 ? T2('Payment', 'Платёж') : T2('Money in', 'Поступление'));
    out.push({ rv: hash32(key + '|' + n).toString(36) + hash32('dingus' + key + '|' + n).toString(36), k: net < 0 ? 'out' : 'in', p: Math.abs(net), n: name, c: net < 0 ? stCat(name) : 'in', d: w.d, at: atMin(w.d, V.toMin(w.t)), own });
  }
  return { rows: out.sort((a, b) => a.at - b.at), skip, bal };
}

/* ---------- what's already here ---------- */
const stLike = (a, b) => { const x = subKey(a), y = subKey(b); return !!x && !!y && (x.key === y.key || (x.key.length > 3 && y.key.length > 3 && (x.key.includes(y.key.split(' ')[0]) || y.key.includes(x.key.split(' ')[0])))); };
const stNear = (p, s) => Math.abs(p - s.p) <= Math.max(50, s.p * (s.cur ? .2 : .1));
const billFor = (n, p) => subList().find(s => stNear(p, s) && stLike(n, s.n)); // which subscription is this payment for?
function stMatch(rows) { // marks each line: new, seen (in an earlier import) or had (you'd logged it already)
  const tx = allTx(), RV = new Set(tx.map(t => t.rv).filter(Boolean)), pairs = [], used = new Set();
  for (const r of rows) { r.st = RV.has(r.rv) ? 'seen' : 'new'; r.hit = null; r.sub = null; }
  const free = {}; for (const t of tx) if (!t.rv) (free[t.k] = free[t.k] || []).push(t);
  for (const r of rows) if (r.st === 'new') for (const t of free[r.k] || []) {
    const n = Math.abs(dayDiff(t.d, r.d)); if (n > 5) continue;
    const like = stLike(t.n, r.n), v = t.s && like && stNear(r.p, t) ? 5 - n / 10 : t.p !== r.p ? 0 : n <= 1 ? 2 + (like ? 2 : 0) + (n ? 0 : 1) : like ? 1 : 0;
    if (v) pairs.push([v, r, t]);
  }
  for (const [, r, t] of pairs.sort((a, b) => b[0] - a[0])) if (r.st === 'new' && !used.has(t.m + t.id)) { used.add(t.m + t.id); r.st = 'had'; r.hit = t; }
  for (const r of rows) if (r.st === 'new' && r.k === 'out' && !r.own) { const s = billFor(r.n, r.p); if (s) r.sub = s.id; }
  return rows;
}
const stGroups = Z => { // one line per shop, biggest first
  const G = {}; for (const r of Z.rows) if (r.st === 'new') { const k = r.own ? '~own' : r.k + '|' + r.n.toLowerCase(); (G[k] = G[k] || { k, n: r.own ? T2('Between your own accounts', 'Между своими счетами') : r.n, kind: r.k, own: r.own, L: [] }).L.push(r); }
  return Object.values(G).map(g => Object.assign(g, { p: g.L.reduce((a, r) => a + r.p, 0), on: g.k in Z.on ? Z.on[g.k] : !g.own, c: Z.cat[g.k] || g.L[0].c, sub: g.L.some(r => r.sub) })).sort((a, b) => a.own - b.own || (a.kind === b.kind ? b.p - a.p : a.kind === 'out' ? -1 : 1));
};

/* ---------- adding and undoing ---------- */
function txMany(part) { for (const m in part) { S.mtx[m] = Object.assign({}, S.mtx[m], part[m]); txPut(m, part[m]); } scheduleRender(); }
async function stSave() {
  const Z = S.stm; if (!Z || Z.busy || vlStop()) return; Z.busy = true; renderSheet();
  if (!await copyKeep('before')) { Z.busy = false; renderSheet(); toast(T2('Couldn’t save a safety copy first, so nothing was added', 'Не удалось сначала сохранить копию, поэтому ничего не добавлено')); return; }
  stMatch(Z.rows); // something may have arrived from the other device meanwhile
  const im = 'i' + Date.now().toString(36), part = {}, subs = {}, put = (m, id, t) => { (part[m] = part[m] || {})[id] = t; }; let n = 0;
  for (const g of stGroups(Z)) if (g.on) for (const r of g.L) {
    const t = { k: r.k, p: r.p, c: r.k === 'in' ? 'in' : g.c, n: r.n, d: r.d, at: r.at, rv: r.rv, im };
    if (r.sub) { t.s = r.sub; const s = M().subs[r.sub], nx = subs[r.sub] ? subs[r.sub].next : s.next, gap = dayDiff(r.d, nx); if (gap >= 0 && gap <= (s.cyc === 'w' ? 2 : 6)) { t.sp = nx; subs[r.sub] = { next: nextCycle(nx, s), trial: false }; } } // this month's payment: the bill moves on, so it isn't counted again
    put(ymOf(r.d), newId(), t); n++; stCapDrop(r);
  }
  for (const r of Z.rows) if (r.st === 'had') { const { id, m, ...t } = r.hit; put(m, id, Object.assign(t, { rv: r.rv, rm: im })); stCapDrop(r); }
  txMany(part);
  const mon = {}; if (Object.keys(subs).length) mon.subs = subs;
  if (Z.setBal && Z.bal) mon.bal = Object.assign({}, Z.bal, { im, was: M().bal ? { p: M().bal.p, d: M().bal.d, at: M().bal.at } : null });
  const learn = {}; for (const k in Z.cat) { const g = stGroups(Z).find(x => x.k === k), w = g && noteWords(g.n)[0]; if (w && guessCat(g.n) !== Z.cat[k]) learn[w] = Z.cat[k]; } if (Object.keys(learn).length) mon.learn = learn;
  if (Object.keys(mon).length) saveMoney(mon);
  S.stm = null; closeSheet(); if (S.life !== 'money' || S.view !== 'life') lifeGo('money');
  toast(n ? T2(plural(n, 'payment') + ' added', 'Добавлено платежей: ' + n) : T2('Nothing new to add', 'Нового ничего нет'), () => stUndo(im));
}
function stCapDrop(r) { const c = (S.caps || []).find(x => x.p === r.p && Math.abs(x.at - r.at) < 36e5 * 26); if (c && r.k === 'out') capDrop(c.id); } // the same payment, still waiting for "Log it"
function stUndo(im) {
  if (vlStop()) return; const part = {}, subs = {}, b = M().bal; let n = 0;
  for (const t of allTx()) {
    const { id, m, ...x } = t;
    if (x.im === im) { (part[m] = part[m] || {})[id] = null; n++; const s = x.sp && M().subs[x.s]; if (s && s.next === nextCycle(x.sp, s)) subs[x.s] = { next: x.sp }; }
    else if (x.rm === im) (part[m] = part[m] || {})[id] = Object.assign(x, { rv: null, rm: null });
  }
  txMany(part); const mon = {}; if (Object.keys(subs).length) mon.subs = subs; if (b && b.im === im) mon.bal = b.was ? Object.assign({ im: null, was: null }, b.was) : null; if (Object.keys(mon).length) saveMoney(mon);
  toast(T2('Import undone: ' + plural(n, 'payment') + ' taken out', 'Импорт отменён, убрано платежей: ' + n)); if (S.sheet === 'stmt') renderSheet();
}
function stPast() { const G = {}; for (const t of allTx()) if (t.im) { const g = G[t.im] = G[t.im] || { im: t.im, n: 0, a: t.d, b: t.d }; g.n++; if (t.d < g.a) g.a = t.d; if (t.d > g.b) g.b = t.d; } return Object.values(G).sort((a, b) => b.im.localeCompare(a.im)).slice(0, 6); }
const stTwin = t => allTx().find(x => x.rv && x.k === 'out' && x.p === t.p && Math.abs((x.at || 0) - t.at) < 36e5 * 26 && !String(x.id).startsWith('cp')); // a card notification for something the statement already brought in

/* ---------- the sheet ---------- */
function stOpen() { S.stm = { step: 'pick', on: {}, cat: {}, all: false }; openSheet('stmt'); }
async function stFile(f) {
  const Z = S.stm; if (!Z || !f) return; Z.step = 'read'; Z.err = null; renderSheet();
  try {
    if (f.size > 1.5e7) throw stErr('big');
    const b = new Uint8Array(await f.arrayBuffer()), h = String.fromCharCode(...b.subarray(0, 4));
    if (h === '%PDF') throw stErr('pdf'); if (b[0] === 0xD0 && b[1] === 0xCF) throw stErr('old');
    const R = stRead(h.startsWith('PK') ? await xlsxRows(b) : [csvRows(new TextDecoder().decode(b))]);
    if (S.stm !== Z) return;
    if (!R.rows.length) throw stErr(Object.keys(R.skip.cur).length ? 'cur' : 'empty');
    if (!S.mtxLoaded) throw stErr('wait');
    const mb = M().bal; Object.assign(Z, R, { step: 'check' }); stMatch(Z.rows); if (Z.bal && mb && (mb.at || 0) >= Z.bal.at) Z.bal = null; Z.setBal = !!Z.bal && !mb;
  } catch (e) { if (S.stm !== Z) return; if (!e.st) console.warn('Dingus statement', e); Z.step = 'pick'; Z.err = e.st || 'file'; }
  renderSheet();
}
const stMsg = c => ({ pdf: T2('That’s the PDF. In Revolut, choose Excel and download it again.', 'Это PDF. Выбери в Revolut формат Excel и скачай ещё раз.'), old: T2('That’s an older kind of Excel file. Open it in Excel and save it as .xlsx or .csv.', 'Это старый формат Excel. Открой файл в Excel и сохрани как .xlsx или .csv.'),
  kind: T2('This doesn’t look like a Revolut account statement. Choose the one called Statement, for your pounds account.', 'Это не похоже на выписку по счёту Revolut. Нужна выписка (Statement) по счёту в фунтах.'), big: T2('That file is too big. Pick a shorter time.', 'Файл слишком большой. Выбери период короче.'),
  cur: T2('This statement isn’t in pounds. Choose your pounds account in Revolut.', 'Эта выписка не в фунтах. Выбери в Revolut счёт в фунтах.'), empty: T2('There are no finished payments in this statement.', 'В этой выписке нет завершённых платежей.'), wait: T2('Money is still loading. Try again in a moment.', '«Деньги» ещё загружаются. Попробуй чуть позже.') }[c]
  || T2('Dingus couldn’t open that file. Download it again and try once more.', 'Не удалось открыть файл. Скачай его ещё раз и попробуй снова.'));
const stRange = L => { const a = L[0].d, b = L[L.length - 1].d; return a === b ? V.ddmm(a) : V.ddmm(a) + '–' + V.ddmm(b); };
function stmtHTML() {
  const Z = S.stm; if (!Z) return '';
  const head = `<div class="sh-h"><h2 id="shTitle">${T2('Revolut statement', 'Выписка Revolut')}</h2>${xBtn}</div>`;
  if (Z.step === 'read') return head + `<p class="muted ldrow">${LOADER}${T2('Reading the file…', 'Читаю файл…')}</p>`;
  if (Z.step === 'pick') {
    const P = stPast();
    return head + `<ol class="steps lks"><li>${T2('In Revolut, open', 'В Revolut открой')} <b translate="no">Home</b>, ${T2('tap', 'нажми')} <b translate="no">Accounts</b> ${T2('under your balance, and choose your pounds account.', 'под балансом и выбери счёт в фунтах.')}</li><li>${T2('Tap', 'Нажми')} <b translate="no">More (…)</b>, ${T2('then', 'потом')} <b translate="no">Statement</b>.</li><li>${T2('Choose', 'Выбери')} <b translate="no">Excel</b> ${T2('and the dates, then tap', 'и даты, потом нажми')} <b translate="no">Generate</b>.</li><li>${T2('Save the file, then choose it here.', 'Сохрани файл и выбери его здесь.')}</li></ol>` +
      (Z.err ? `<p class="lkerr" role="alert">${esc(stMsg(Z.err))}</p>` : '') +
      `<p class="note-s">${T2('Dingus reads the file on this device and doesn’t keep it. You see everything before it’s added, and account numbers are left out.', 'Dingus читает файл на этом устройстве и не хранит его. Сначала ты всё увидишь, а номера счетов не попадут в записи.')}</p>` +
      (P.length ? `<div class="fld"><span class="lb">${T2('Earlier imports', 'Прошлые импорты')}</span>${P.map(g => `<div class="rxrow"><span class="rt"><b>${plural(g.n, 'payment')}</b><small class="num">${V.ddmm(g.a)}–${V.ddmm(g.b)} · ${T2('added', 'добавлено')} ${V.ddmm(V.ymd(new Date(parseInt(g.im.slice(1), 36))))}</small></span><button class="btn" data-act="rx-undo" data-v="${esc(g.im)}">${T2('Undo', 'Отменить')}</button></div>`).join('')}</div>` : '') +
      `<div class="sh-f"><span class="sp"></span><label class="btn pri filebtn" for="rx-file">${T2('Choose the file', 'Выбрать файл')}<input type="file" id="rx-file" hidden></label></div>`;
  }
  const G = stGroups(Z), on = G.filter(g => g.on), n = on.reduce((a, g) => a + g.L.length, 0), out = on.filter(g => g.kind === 'out').reduce((a, g) => a + g.p, 0), inn = on.filter(g => g.kind === 'in').reduce((a, g) => a + g.p, 0), had = Z.rows.filter(r => r.st === 'had'), seen = Z.rows.filter(r => r.st === 'seen').length, W = Z.skip, show = Z.all ? G : G.slice(0, 12);
  const left = [W.wait && T2(W.wait + ' not finished yet, or returned', 'не завершено или возвращено: ' + W.wait), ...Object.entries(W.cur).map(([c, k]) => T2(k + ' in ', 'в ') + `<span translate="no">${esc(c)}</span>` + T2('', ': ' + k)), W.pot && T2(W.pot + ' in savings or pockets', 'в накоплениях и копилках: ' + W.pot), W.bad && T2(W.bad + ' that couldn’t be read', 'не удалось прочитать: ' + W.bad)].filter(Boolean);
  return head + (n || G.some(g => !g.own) ? `<p class="rxsum"><b class="num">${T2(plural(n, 'new payment'), 'Новых платежей: ' + n)}</b><span class="num">${stRange(Z.rows)}</span></p><p class="sub">${T2('Spent', 'Потрачено')} <b class="num">${gbp(out)}</b>${inn ? ` · ${T2('money in', 'поступило')} <b class="num">${gbp(inn)}</b>` : ''}</p>` : `<p class="rxsum"><b>${T2('Nothing new here', 'Здесь нет ничего нового')}</b><span class="num">${stRange(Z.rows)}</span></p>`) +
    (had.length || seen ? `<details class="nd rxhad"><summary>${I.chev}${T2('Already in Dingus', 'Уже есть в Dingus')} <span class="n">${had.length + seen}</span></summary><p class="note-s">${had.length ? T2('You’d logged these, so they won’t be added twice.', 'Эти платежи уже записаны, второй раз они не добавятся.') : T2('They came with an earlier import.', 'Они пришли с прошлым импортом.')}</p>${had.slice(0, 40).map(r => `<p class="brow"><span><span translate="no">${esc(r.n)}</span> · ${V.ddmm(r.d)}</span><b class="num">${gbp(r.p)}</b></p>`).join('')}</details>` : '') +
    `<div class="rxl">${show.map((g, i) => `<div class="rxg${g.on ? '' : ' off'}"><label class="tog"><input type="checkbox" data-stg="${esc(g.k)}"${g.on ? ' checked' : ''} aria-label="${T2('Add', 'Добавить')} ${esc(g.n)}"><span class="tg"></span></label><b class="rxn"${g.own ? '' : ' translate="no"'}>${esc(g.n)}</b><small class="num">${g.L.length > 1 ? g.L.length + ' × · ' : ''}${stRange(g.L)}${g.sub ? ' · ' + T2('subscription', 'подписка') : ''}</small>` +
      `<b class="amt num${g.kind === 'in' ? ' in' : ''}">${g.kind === 'in' ? '+' : ''}${gbp(g.p)}</b>${g.kind === 'out' && !g.own ? `<select class="sel rxc" data-stc="${esc(g.k)}" aria-label="${T2('Category for', 'Категория:')} ${esc(g.n)}">${MCAT.map(c => `<option value="${c.k}"${c.k === g.c ? ' selected' : ''}>${c.n}</option>`).join('')}</select>` : ''}</div>`).join('')}</div>` +
    (G.length > show.length ? `<button class="btn wide" data-act="rx-all">${T2('Show all ' + G.length, 'Показать все: ' + G.length)}</button>` : '') +
    (G.some(g => g.own) ? `<p class="note-s">${T2('Money you moved between your own accounts isn’t spending, so it’s left out unless you switch it on.', 'Переводы между своими счетами не траты, поэтому они выключены.')}</p>` : '') +
    (Z.bal ? `<label class="tog rxb"><input type="checkbox" id="rx-bal"${Z.setBal ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>${T2('Set my balance to ', 'Поставить баланс ')}<span class="num">${gbp(Z.bal.p)}</span></b><small>${T2('What the statement says was in this account on ', 'Столько было на счёте по выписке ')}${V.ddmm(Z.bal.d)}</small></span></label>` : '') +
    (left.length ? `<p class="note-s">${T2('Left out: ', 'Пропущено: ')}${left.join(', ')}.</p>` : '') +
    `<div class="sh-f"><button class="btn" data-act="rx-back">${T2('Another file', 'Другой файл')}</button><span class="sp"></span><button class="btn pri" data-act="${n || (Z.setBal && Z.bal) || had.length ? 'rx-add' : 'close'}"${Z.busy ? ' disabled' : ''}>${Z.busy ? T2('Adding…', 'Добавляю…') : n ? T2('Add ' + n, 'Добавить ' + n) : T2('Done', 'Готово')}</button></div>`;
}
LP.imp = 'M12 3v11M7.500 9.500L12 14l4.500-4.500M4 15v5h16v-5';
const stBtn = cls => `<button class="btn${cls || ''}" data-act="rx-open">${lico('imp')}${T2('Import a Revolut statement', 'Загрузить выписку Revolut')}</button>`;
function stAct(act, v) {
  const Z = S.stm;
  switch (act) {
    case 'rx-open': if (!vlStop()) stOpen(); break;
    case 'rx-back': stOpen(); break;
    case 'rx-all': if (Z) { Z.all = true; renderSheet(); } break;
    case 'rx-add': stSave(); break;
    case 'rx-undo': stUndo(v); break;
    default: return false;
  }
  return true;
}
function stChange(t) {
  const Z = S.stm; if (t.id === 'rx-file') { const f = t.files && t.files[0]; t.value = ''; stFile(f); return true; }
  if (!Z) return false;
  if (t.dataset && t.dataset.stg) { Z.on[t.dataset.stg] = t.checked; renderSheet(); return true; }
  if (t.dataset && t.dataset.stc) { Z.cat[t.dataset.stc] = t.value; return true; }
  if (t.id === 'rx-bal') { Z.setBal = t.checked; renderSheet(); return true; }
  return false;
}

/* =====================================================================================================
   MORNING READINESS: the lion's mane
   A score out of 100 for the day, worked out from your own sleep log and nothing else:
     45 last night's length, against the sleep you're aiming for (full from 95% of it, none at half)
     30 sleep debt over the last 7 nights (full up to 1 hour owed, none from 10)
     25 how regular your bed and wake times are over 14 nights (full within 30 minutes, none from 2 hours)
   The mane has 20 tufts of 5 points: 9 for length, 6 for debt, 5 for regular times. Where it's thin is where the points went.
   It needs last night with both times, and 3 nights in the last 7. Without them it isn't shown at all.
   On a low day it offers three changes (gym, focus, the hardest task). Each waits for a yes and can be refused; the answers
   are in me.days[day].rd, so the other device doesn't ask again. No red, no blame, no claim about the body.
   ===================================================================================================== */
const RDC = { len: COLORS.lav, debt: COLORS.mint, reg: COLORS.butter }, RDMAX = { len: 45, debt: 30, reg: 25 };
const rdBand = s => s >= 75 ? 'hi' : s >= 50 ? 'mid' : 'low';
const clamp01 = x => Math.max(0, Math.min(1, x));
function readyFor(d = todayStr()) {
  const N = (S.sleep && S.sleep.nights) || {}; if (!nightCalc(N[d])) return null;
  const from = V.addDays(d, -14), L = nightList().filter(n => n.d > from && n.d <= d).map(n => Object.assign(n, { c: nightCalc(n) })).filter(n => n.c), W = L.filter(n => n.d > V.addDays(d, -7));
  if (W.length < 3) return null;
  const need = SLP().need, tst = nightCalc(N[d]).tst, debt = Math.max(0, W.reduce((a, n) => a + need - n.c.tst, 0));
  const sd = (key, noon) => { const M = L.map(n => { const x = new Date(n[key]); let m = x.getHours() * 60 + x.getMinutes(); if (noon && m < 720) m += 1440; return m; }), a = M.reduce((p, q) => p + q, 0) / M.length; return Math.sqrt(M.reduce((p, q) => p + (q - a) ** 2, 0) / M.length); };
  const vary = Math.round(Math.max(sd('wake'), sd('bed', true)));
  const P = { len: Math.round(45 * clamp01((tst / need - .5) / .45)), debt: Math.round(30 * clamp01(1 - (debt - 60) / 540)), reg: Math.round(25 * clamp01(1 - (vary - 30) / 90)) };
  const score = P.len + P.debt + P.reg; return { d, score, band: rdBand(score), P, tst, need, debt, vary, wake: N[d].wake, n: W.length };
}
const readyOn = () => areaOn('sleep') && S.sleepLoaded ? readyFor() : null;
const rdSay = b => ({ hi: T2('Ready for a big day', 'День для больших дел'), mid: T2('An ordinary day', 'Обычный день'), low: T2('Go gently today', 'Сегодня поспокойнее') })[b];
const rdWhy = R => [
  ['len', T2(hm(R.tst) + ' asleep', 'Сон: ' + hm(R.tst)), T2('you aim for ' + hm(R.need), 'цель ' + hm(R.need))],
  ['debt', R.debt < 15 ? T2('No sleep debt', 'Недосыпа нет') : T2(hm(Math.round(R.debt / 15) * 15) + ' of sleep owed', 'Недосып: ' + hm(Math.round(R.debt / 15) * 15)), T2('over the last ' + plural(R.n, 'night'), 'за последние ' + plural(R.n, 'night'))],
  ['reg', T2('Times vary by ' + hm(R.vary), 'Разброс времени: ' + hm(R.vary)), T2('going to bed and getting up', 'отбой и подъём')]];

/* ---------- the lion ---------- */
function lionSVG(R, cls = '') {
  const cx = 100, cy = 102, r0 = 40, G = [['len', 9], ['debt', 6], ['reg', 5]], grow = Date.now() - (S.rdAt || (S.rdAt = Date.now())); let h = '', i = 0;
  const tuft = (a, r1, fill, k) => { const w = 15, m = (r0 + r1) / 2; return `<g transform="rotate(${a} ${cx} ${cy})"><path${k != null ? ` class="tf" style="--i:${k}"` : ''} d="M${cx - 5} ${cy - r0}Q${cx - w} ${cy - m - 4} ${cx - 3} ${cy - r1 + 4}Q${cx} ${cy - r1 - 2} ${cx + 3} ${cy - r1 + 4}Q${cx + w} ${cy - m - 4} ${cx + 5} ${cy - r0}Z" fill="${fill}"/></g>`; };
  for (const [k, n] of G) for (let j = 0; j < n; j++, i++) {
    const a = i * 18 + 9, f = clamp01(R.P[k] / 5 - j);
    h += tuft(a, 88, 'var(--s3)') + (f > 0 ? tuft(a, 56 + 32 * f, RDC[k], i) : '');
  }
  const E = R.band === 'hi' ? '<circle cx="84" cy="98" r="6" fill="#3A1E16"/><circle cx="116" cy="98" r="6" fill="#3A1E16"/><circle cx="86.200" cy="95.800" r="2" fill="#fff"/><circle cx="118.200" cy="95.800" r="2" fill="#fff"/>'
    : R.band === 'mid' ? '<circle cx="84" cy="99" r="5" fill="#3A1E16"/><circle cx="116" cy="99" r="5" fill="#3A1E16"/><path d="M76 94q8-5 15 0M109 94q7-5 15 0" fill="none" stroke="#C2752A" stroke-width="3" stroke-linecap="round"/>'
      : '<path d="M77 99q7 6 14 0M109 99q7 6 14 0" fill="none" stroke="#3A1E16" stroke-width="3.500" stroke-linecap="round"/>';
  const mo = R.band === 'hi' ? '<path d="M89 119q5.500 6 11 0q5.500 6 11 0" fill="none" stroke="#3A1E16" stroke-width="2.800" stroke-linecap="round"/>' : R.band === 'mid' ? '<path d="M91 120q4.500 4 9 0q4.500 4 9 0" fill="none" stroke="#3A1E16" stroke-width="2.800" stroke-linecap="round"/>' : '<ellipse cx="100" cy="123" rx="6" ry="5" fill="#6B2436"/>';
  return `<svg class="mane ${cls}${grow < 1500 ? ' mgrow' : ''}" style="--rd:-${grow}ms" viewBox="0 0 192 192" aria-hidden="true"><g transform="translate(-4 -6)">${h}<circle cx="66" cy="70" r="12" fill="#E39A3F"/><circle cx="134" cy="70" r="12" fill="#E39A3F"/><circle cx="66" cy="70" r="6" fill="#F7C9A0"/><circle cx="134" cy="70" r="6" fill="#F7C9A0"/>` +
    `<circle cx="${cx}" cy="${cy}" r="43" fill="#F6B252"/><path d="M93 66q3 6 0 11M100 63v13M107 66q-3 6 0 11" fill="none" stroke="#D98A33" stroke-width="3" stroke-linecap="round"/><ellipse cx="100" cy="117" rx="21" ry="15" fill="#FFE9C7"/>${E}<path d="M93 107h14l-7 8z" fill="#8A3B2E"/>${mo}<path d="M74 113l-13-3M74 118l-13 2M126 113l13-3M126 118l13 2" stroke="#FFF4E6" stroke-width="1.800" stroke-linecap="round" opacity=".8"/></g></svg>`;
}

/* ---------- what it offers on a low day ---------- */
const rdAns = k => ((meDay().rd || {})[k]) || 0;
const rdYes = k => areaOn('sleep') && rdAns(k) === 1;
const rdLow = () => { const R = readyOn(); return !!R && R.band === 'low'; };
const rdShort = w => { const s = Math.max(10, Math.round(w * .6 / 5) * 5); return s < w ? s : w; }; // 25 → 15, 50 → 30, 90 → 55
const rdWork = () => { const w = S.settings.focusWork || 25; return rdYes('focus') ? rdShort(w) : w; };
function rdHard() { // the hardest thing still open today, and the first gap for it in the best energy still to come
  const td = todayStr(), n = nowMin(), open = itemsOn(td).filter(o => !o.done && !o.t.repeat && !(o.start && V.toMin(o.start) <= n));
  const o = open.find(x => x.t.priority === 'high') || open.filter(x => x.dur >= 45).sort((a, b) => b.dur - a.dur)[0]; if (!o) return null;
  const E = energyDay(), PK = E.P.filter(p => p.k === 'peak' || p.k === 'peak2'), len = o.dur || 45; if (o.start && PK.some(p => V.toMin(o.start) >= p.a && V.toMin(o.start) < p.b)) return null; // already in a good place
  const busy = itemsOn(td).filter(x => x.start && !x.done && x.t !== o.t).map(x => [V.toMin(x.start), V.toMin(x.start) + (x.dur || 30)]).concat(extOn(td).filter(x => !x.all).map(x => [x.s, x.e])).sort((a, b) => a[0] - b[0]);
  for (const p of PK) {
    let s = Math.ceil(Math.max(p.a, n + 5) / 15) * 15; for (const [a, b] of busy) if (a < s + len && b > s) s = Math.ceil(b / 15) * 15;
    if (s + len <= p.b + 15 && s + len < 1440) return { o, at: V.fromMin(s), eve: p.k === 'peak2' };
  }
  return null;
}
function rdOffer(k) { // { title, sub, yes } or null when it doesn't apply
  if (k === 'gym') return areaOn('gym') && planList().length && !S.glive && !workouts().some(w => V.ymd(new Date(w.s)) === todayStr()) ? { ic: lico('gym'), title: T2('One set fewer at the gym', 'На один подход меньше в зале'), sub: T2('If you train today, each exercise starts with one set fewer. Your saved workouts stay the same.', 'Если пойдёшь сегодня, в каждом упражнении будет на один подход меньше. Сохранённые тренировки не изменятся.'), yes: T2('One fewer today', 'На один меньше'), done: T2('One set fewer at the gym today', 'Сегодня на один подход меньше') } : null;
  if (k === 'focus') { const w = S.settings.focusWork || 25, s = rdShort(w); return s < w && draft().mode !== 'flow' && !S.focus ? { ic: I.clock, title: T2('Shorter focus blocks', 'Фокус покороче'), sub: T2(`${s} minutes instead of ${w}, just for today.`, `${s} мин вместо ${w}, только сегодня.`), yes: T2(`Use ${s} minutes`, `Поставить ${s} мин`), done: T2(`Focus blocks are ${s} minutes today`, `Сегодня фокус по ${s} мин`) } : null; }
  const H = rdHard(); return H ? { H, ic: `<svg class="i" viewBox="0 0 24 24"><path d="${BOLT}"/></svg>`, title: T2('Do the hard thing at your best time', 'Сложное — в лучшее время'), sub: `<span translate="no">${esc(H.o.t.title)}</span>${H.o.start ? T2(', now at ', ', сейчас в ') + H.o.start : ''}. ${H.eve ? T2('Your evening peak is your best time still to come.', 'Лучшее время впереди — вечерний пик.') : T2('Your morning peak is your best time today.', 'Лучшее время сегодня — утренний пик.')}`, yes: T2('Move it to ', 'Поставить на ') + H.at } : null;
}
function rdRow(k) { // one offer, with a yes and a no; after a yes, what changed and an undo
  const a = rdAns(k); if (a < 0 || (a === 1 && k === 'task') || !rdLow()) return '';
  const O = rdOffer(k); if (!O) return '';
  if (a === 1) return hrow(CHECK, O.done, '', `<button class="lnk hlnk" data-act="rd-undo" data-v="${k}">${T2('Back to normal', 'Вернуть как обычно')}</button>`);
  return hrow(O.ic, O.title, O.sub, `<div class="row2"><button class="btn" data-act="rd-yes" data-v="${k}">${O.yes}</button><button class="btn" data-act="rd-no" data-v="${k}">${T2('No, thanks', 'Не надо')}</button></div>`);
}
const rdBox = k => { const r = rdRow(k); return r ? `<div class="card rdbox">${r}</div>` : ''; }; // the same offer, where it matters: Gym and Focus
const rdSet = (k, v) => { XPC = null; saveMe({ days: { [todayStr()]: { rd: { [k]: v } } } }); if (S.sheet === 'ready') renderSheet(); render(); };

/* ---------- on Home, on the Sleep page, and its own sheet ---------- */
const rdReasons = (R, big) => `<ul class="rdy-w">${rdWhy(R).map(([k, a, b]) => `<li style="--rc:${RDC[k]}"><i></i><span><b>${a}</b><small>${b} · <span class="num">${T2(`${R.P[k]} of ${RDMAX[k]}`, `${R.P[k]} из ${RDMAX[k]}`)}</span></small>${big ? `<em><i style="width:${Math.round(R.P[k] / RDMAX[k] * 100)}%"></i></em>` : ''}</span></li>`).join('')}</ul>`;
const rdNum = R => `<span class="rdy-s"><b class="num">${R.score}</b><span>${T2('of 100', 'из 100')}</span><em>${rdSay(R.band)}</em></span>`;
function readyCard(cls = 'hc') {
  const R = readyOn(); if (!R || (cls === 'hc' && Date.now() - R.wake > 6 * 3600e3)) return '';
  const offers = ['task', 'focus', 'gym'].map(rdRow).filter(Boolean).join('');
  return `<section class="${cls} rdy ${R.band}"><button class="rdy-t" data-act="rd-open" aria-label="${esc(T2(`Morning readiness ${R.score} of 100. ${rdSay(R.band)}. See how it’s worked out`, `Готовность к дню ${R.score} из 100. ${rdSay(R.band)}. Как это считается`))}">${lionSVG(R)}<span class="rdy-h"><span class="rdy-n">${T2('Morning readiness', 'Готовность к дню')}</span>${rdNum(R)}</span></button>${rdReasons(R)}` + (offers ? `<div class="hm-l rdy-o"><p>${T2('To make today easier, if you like:', 'Чтобы день был полегче, если хочешь:')}</p>${offers}</div>` : '') + '</section>';
}
function readyHint() { // in the sleep log card, until there's enough to go on
  if (readyOn()) return ''; const td = todayStr(), n = nightList().filter(x => x.d > V.addDays(td, -7) && nightCalc(x)).length;
  return n ? `<p class="note-s">${n < 3 ? T2(`Morning readiness appears after 3 nights in a week with both times logged. You have ${n}.`, `Готовность к дню появится, когда за неделю будет записано 3 ночи с отбоем и подъёмом. Сейчас: ${n}.`) : T2('Log last night to see how ready you are for today.', 'Запиши прошлую ночь, чтобы увидеть готовность к дню.')}</p>` : '';
}
function readyHTML() {
  const R = readyOn(); if (!R) return `<div class="sh-h"><h2 id="shTitle">${T2('Morning readiness', 'Готовность к дню')}</h2>${xBtn}</div><p class="muted">${T2('Log last night first, with the time you went to bed.', 'Сначала запиши прошлую ночь, вместе со временем отбоя.')}</p><div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="ck-open">${T2('Log last night', 'Записать ночь')}</button></div>`;
  const days = Array.from({ length: 7 }, (_, i) => { const d = V.addDays(todayStr(), i - 6); return [d, readyFor(d)]; });
  return `<div class="sh-h"><h2 id="shTitle">${T2('Morning readiness', 'Готовность к дню')}</h2>${xBtn}</div><div class="rdy rdy-big ${R.band}">${lionSVG(R, 'big')}${rdNum(R)}</div>` +
    `<p class="sub">${T2('Each tuft of the mane is 5 points. Where it’s thin is where the points went.', 'Каждая прядь гривы — 5 очков. Где грива редкая, там и потеряны очки.')}</p>${rdReasons(R, true)}` +
    `<h3 class="sh-3">${T2('The last 7 mornings', 'Последние 7 утр')}</h3><div class="rdy-7" role="img" aria-label="${esc(days.map(([d, r]) => V.DAY_SHORT[V.weekday(d)] + ' ' + (r ? r.score : T2('not enough logged', 'мало записей'))).join(', '))}">${days.map(([d, r]) => `<span><b class="num">${r ? r.score : ''}</b><i>${r ? ['reg', 'debt', 'len'].map(k => `<u style="height:${(r.P[k] * .8).toFixed(1)}px;background:${RDC[k]}"></u>`).join('') : ''}</i><small>${V.DAY_SHORT[V.weekday(d)]}</small></span>`).join('')}</div>` +
    `<p class="note-s">${T2('Up to 45 points for last night’s length, 30 for sleep debt this week and 25 for regular times. It’s an estimate from what you log. It doesn’t measure your body, and it’s only there to help you plan.', 'До 45 очков за длину сна, 30 за недосып за неделю и 25 за режим. Это оценка по твоим записям. Она не измеряет организм, а только помогает планировать день.')}</p>` +
    `<div class="sh-f"><button class="btn" data-act="sl-diary">${T2('Sleep log', 'Журнал сна')}</button><span class="sp"></span><button class="btn pri" data-act="close">${T2('Done', 'Готово')}</button></div>`;
}
GLANCE.ready = { n: 'Morning readiness', area: 'sleep', get() { const R = readyOn(); return R ? { v: String(R.score), l: T2('ready, of 100', 'готовность из 100'), go: 'sleep', c: COLORS.butter } : null; } };
HCARDS.splice(1, 0, ['ready', 'Morning readiness', 'sleep']); EST.ready = 2;
const readySheet = k => k === 'ready' ? readyHTML() : undefined;
function readyAct(act, k) {
  switch (act) {
    case 'rd-open': openSheet('ready'); break;
    case 'rd-no': rdSet(k, -1); toast(T2('Nothing changes', 'Всё остаётся как есть'), () => rdSet(k, 0)); break;
    case 'rd-undo': rdSet(k, 0); break;
    case 'rd-yes': {
      const O = rdOffer(k); if (!O) { render(); break; }
      if (k !== 'task') { rdSet(k, 1); toast(O.done, () => rdSet(k, 0)); break; }
      const old = clone(O.H.o.t); putTask(Object.assign(clone(old), { start: O.H.at })); rdSet('task', 1);
      toast(T2('Moved to ', 'Перенесено на ') + O.H.at, () => { putTask(old); rdSet('task', 0); }); break;
    }
    default: return false;
  }
  return true;
}

/* =====================================================================================================
   THE RECOVERY MAP: which muscles are ready, on the lion
   Worked out from saved workouts each time, never stored. Each set counts 1 for the muscles an exercise is for and a half
   for the ones that help. A workout tires a muscle by 1 - e^(-sets / 4): 4 sets leave it 63% tired, 8 sets 86%. That wears
   off by e^(-hours / T), with T 28 hours for big muscles and 22 for small ones, and up to 40% longer after a short night.
   So 4 sets of chest are ready again after about a day and a half and 8 after nearly two, in line with the usual advice to
   leave 1 to 2 days before training the same muscle again. It's an estimate from what you log, and it says so.
   ===================================================================================================== */
const MUS = { // key: [English, Russian, big?]
  chest: ['Chest', 'Грудь', 1], fdelt: ['Front shoulders', 'Передние дельты'], sdelt: ['Side shoulders', 'Средние дельты'], rdelt: ['Rear shoulders', 'Задние дельты'], biceps: ['Biceps', 'Бицепсы'], triceps: ['Triceps', 'Трицепсы'], fore: ['Forearms', 'Предплечья'],
  abs: ['Abs and sides', 'Пресс и бока'], traps: ['Upper traps', 'Трапеции'], uback: ['Upper back', 'Верх спины', 1], lats: ['Lats', 'Широчайшие', 1], lback: ['Lower back', 'Поясница', 1], glutes: ['Glutes', 'Ягодицы', 1], quads: ['Quads', 'Квадрицепсы', 1], hams: ['Hamstrings', 'Бицепсы бедра', 1], calves: ['Calves', 'Икры'] };
const EXM = {}; // exercise: [what it's for, what helps]
`bench:chest:fdelt triceps|dbbench:chest:fdelt triceps|incdb:chest fdelt:triceps|chestpress:chest:fdelt triceps|fly:chest:fdelt|pushup:chest:fdelt triceps abs|dips:chest triceps:fdelt
deadlift:glutes hams lback:quads uback traps fore|row:lats uback:biceps rdelt lback fore|dbrow:lats uback:biceps rdelt fore|pullup:lats:biceps uback fore|chinup:lats biceps:uback fore|latpd:lats:biceps uback|cablerow:uback lats:biceps rdelt|facepull:rdelt uback:traps
squat:quads glutes:hams lback|legpress:quads:glutes hams|rdl:hams glutes:lback fore|goblet:quads:glutes abs|bss:quads glutes:hams|lunge:quads glutes:hams|hipthrust:glutes:hams|legext:quads:|legcurl:hams:|calf:calves:
ohp:fdelt sdelt:triceps traps abs|dbohp:fdelt sdelt:triceps|latraise:sdelt:traps|reardelt:rdelt:uback|shrug:traps:fore
curl:biceps:fore|dbcurl:biceps:fore|hammer:biceps fore:|pushdown:triceps:|skull:triceps:|ohext:triceps:|plank:abs:|crunch:abs:|legraise:abs:|abwheel:abs:lats|cablecrunch:abs:`.split(/[|\n]/).forEach(l => { const [x, a, b] = l.split(':'); EXM[x] = [a.split(' ').filter(Boolean), b.split(' ').filter(Boolean)]; });
const GRPM = { Chest: ['chest'], Back: ['lats', 'uback'], Legs: ['quads', 'glutes', 'hams'], Shoulders: ['fdelt', 'sdelt'], Arms: ['biceps', 'triceps'], Core: ['abs'] }; // your own exercises: the whole group
const exMus = x => EXM[x] || [GRPM[exDef(x).g] || [], []];

/* ---------- the estimate ---------- */
const RM = { hot: [COLORS.peach, () => T2('Worked hard', 'Поработали')], mid: [COLORS.butter, () => T2('Recovering', 'Восстанавливаются')], ok: [COLORS.sky, () => T2('Ready', 'Готовы')], none: ['var(--dim)', () => T2('Not trained this week', 'Без нагрузки неделю')] };
function bodyState(now = Date.now()) {
  const W = workouts(), mon = atMin(V.mondayOf(todayStr()), 0), ln = areaOn('sleep') ? lastNight() : null, c = ln && nightCalc(ln), slow = c ? 1 + .4 * clamp01((1 - c.tst / SLP().need) / .5) : 1, B = {};
  for (const m in MUS) B[m] = { m, f: 0, sets: 0, half: 0, last: null, T: (MUS[m][2] ? 28 : 22) * slow, by: {} };
  for (const w of W) {
    const h = (now - (w.e || w.s)) / 36e5; if (h > 24 * 14 || w.s > now) continue;
    const n = {}; for (const e of w.ex || []) { const k = (e.sets || []).length, [a, b] = exMus(e.x); if (!k) continue; for (const [L, v] of [[a, 1], [b, .5]]) for (const m of L) { n[m] = (n[m] || 0) + k * v; if (w.s >= mon) { B[m][v === 1 ? 'sets' : 'half'] += k; (B[m].by[e.x] = B[m].by[e.x] || { n: 0, v }).n += k; } } }
    for (const m in n) { const b = B[m]; b.f = 1 - (1 - b.f) * (1 - (1 - Math.exp(-n[m] / 4)) * Math.exp(-Math.max(0, h) / b.T)); if (!b.last || w.s > b.last) b.last = w.s; }
  }
  for (const m in B) { const b = B[m]; b.st = b.f >= .45 ? 'hot' : b.f >= .2 ? 'mid' : b.last && now - b.last < 7 * 864e5 ? 'ok' : 'none'; b.eta = b.f >= .2 ? now + Math.log(b.f / .19) * b.T * 36e5 : null; }
  return { B, slow, slept: c };
}

/* ---------- the lion, front and back (the right half is drawn and mirrored) ---------- */
const LB = { // muscles, right half, in a 200 x 400 box with the middle at x = 100
  front: { traps: 'M107 74Q112 82 134 87L108 90Z', chest: 'M102 93L129 91Q135 104 141 113Q139 129 122 134Q109 135 102 129Z', fdelt: 'M133 89Q147 88 153 100Q156 112 151 122Q143 114 138 106Q133 98 133 89Z', sdelt: 'M151 91Q165 98 166 116Q166 127 160 134Q157 126 157 113Q157 100 151 91Z',
    biceps: 'M144 117Q153 126 159 137Q164 151 162 165Q152 163 147 151Q142 134 144 117Z', fore: 'M150 167Q164 169 170 177Q178 196 177 221L168 222Q158 202 150 167Z', abs: 'M102 135L117 138Q121 160 117 186Q112 204 102 212ZM121 138Q134 134 140 122Q138 150 131 172Q131 188 133 200L121 194Q126 164 121 138Z',
    quads: 'M104 222Q105 214 113 209L133 205Q142 230 139 260Q135 284 127 298L112 298Q104 262 104 222Z', calves: 'M112 314Q109 334 115 366L122 366Q131 340 127 314Z' },
  back: { traps: 'M102 72L107 73Q114 84 136 88Q121 96 114 110Q109 124 102 134Z', rdelt: 'M136 91Q149 91 154 103Q157 114 152 123Q142 116 135 104Z', sdelt: 'M151 91Q165 98 166 116Q166 127 160 134Q157 126 157 113Q157 100 151 91Z', uback: 'M117 109Q124 98 132 100Q138 112 140 124Q126 130 110 130Q113 118 117 109Z', lats: 'M108 134Q126 134 141 128Q141 150 130 171Q120 178 110 184Q103 160 108 134Z',
    triceps: 'M144 119Q153 127 159 137Q165 151 162 166Q152 164 147 151Q142 134 144 119Z', fore: 'M150 167Q164 169 170 177Q178 196 177 221L168 222Q158 202 150 167Z', lback: 'M102 142Q104 168 109 188Q120 184 129 176Q129 188 131 198L102 206Z', glutes: 'M102 210L132 202Q142 216 140 236Q124 248 104 240Z', hams: 'M105 245Q124 253 139 241Q139 272 128 298L112 298Q105 270 105 245Z', calves: 'M112 306Q107 328 114 350Q117 362 120 372Q131 350 130 328Q130 312 126 306Z' } };
const LBODY = 'M100 66L112 68Q116 80 138 84Q160 86 168 104Q172 120 168 136Q172 150 171 164Q182 190 183 222Q188 232 184 244Q178 252 171 246Q165 238 166 226Q154 204 147 172Q143 160 141 148Q139 160 135 172Q135 190 138 202Q148 232 144 264Q140 288 132 304Q136 328 130 346Q126 362 126 374Q138 382 134 390Q120 394 107 390Q109 378 111 370Q104 344 106 312Q102 280 100 224Z';
function lionBody(view, col) {
  const half = `<path d="${LBODY}" fill="#8C5230"/>` + Object.entries(LB[view]).map(([m, d]) => `<path data-act="gm-open" data-v="${m}" d="${d}" fill="${col(m)}"/>`).join('');
  let mane = ''; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; mane += `<ellipse cx="0" cy="-26" rx="8" ry="11" transform="translate(100 42) rotate(${i * 22.5})" fill="#B4602A"/>`; }
  const head = view === 'front' ? `<circle cx="82" cy="24" r="7" fill="#E39A3F"/><circle cx="118" cy="24" r="7" fill="#E39A3F"/><circle cx="100" cy="42" r="24" fill="#F6B252"/><ellipse cx="100" cy="51" rx="12" ry="8.500" fill="#FFE9C7"/><circle cx="91" cy="39" r="3" fill="#3A1E16"/><circle cx="109" cy="39" r="3" fill="#3A1E16"/><path d="M96 45.500h8l-4 4.500z" fill="#8A3B2E"/><path d="M95 53q2.500 2.500 5 0q2.500 2.500 5 0" fill="none" stroke="#3A1E16" stroke-width="1.600" stroke-linecap="round"/>`
    : `<circle cx="100" cy="42" r="27" fill="#C76F33"/><path d="M90 30q10-6 20 0M86 42q14-7 28 0M90 54q10-5 20 0" fill="none" stroke="#B4602A" stroke-width="3" stroke-linecap="round"/>`;
  const tail = view === 'back' ? '<g class="lb-tail"><path d="M100 206q4 34 38 42q26 6 30 32" fill="none" stroke="#3A1E16" stroke-opacity=".35" stroke-width="10" stroke-linecap="round"/><path d="M100 206q4 34 38 42q26 6 30 32" fill="none" stroke="#F6B252" stroke-width="6" stroke-linecap="round"/><ellipse cx="170" cy="290" rx="8.500" ry="14" fill="#C76F33" transform="rotate(-10 170 290)"/></g>' : '';
  return `<svg class="lb" viewBox="10 0 180 396" aria-hidden="true"><g class="lb-m">${half}</g><g class="lb-m" transform="translate(200 0) scale(-1 1)">${half}</g>${tail}${mane}${head}</svg>`;
}

/* ---------- on the Gym page, and one muscle's sheet ---------- */
const musN = m => T2(MUS[m][0], MUS[m][1]);
function gymMapCard() {
  const { B, slow, slept } = bodyState(), col = m => B[m].st === 'none' ? 'var(--s3)' : RM[B[m].st][0], by = k => Object.keys(MUS).filter(m => B[m].st === k).sort((a, b) => B[b].f - B[a].f);
  const chips = L => `<span class="gm-c">${L.map(m => `<button class="chip" data-act="gm-open" data-v="${m}">${esc(musN(m))}</button>`).join('')}</span>`, rest = by('none'), any = rest.length < Object.keys(MUS).length;
  const li = ['hot', 'mid', 'ok'].map(k => [k, by(k)]).filter(([, L]) => L.length).map(([k, L]) => `<li style="--rc:${RM[k][0]}"><b><i></i>${RM[k][1]()}</b>${chips(L)}</li>`).join('');
  return `<section class="card gmap"><h2 class="ch">${T2('Recovery map', 'Карта восстановления')}<span class="cn">${T2('Tap a muscle', 'Нажми на мышцу')}</span></h2><div class="gm-g"><div class="gm-f"><figure>${lionBody('front', col)}<figcaption>${T2('Front', 'Спереди')}</figcaption></figure><figure>${lionBody('back', col)}<figcaption>${T2('Back', 'Сзади')}</figcaption></figure></div><div class="gm-t">` +
    (any ? `<ul class="gm-l">${li}</ul>` : `<p class="muted">${T2('Finish a workout, and the muscles you used light up here.', 'Закончи тренировку, и мышцы, которые работали, загорятся здесь.')}</p>`) +
    (rest.length ? `<details class="nd"><summary>${I.chev}${any ? RM.none[1]() : T2('All muscles', 'Все мышцы')} <span class="n">${rest.length}</span></summary>${chips(rest)}</details>` : '') +
    `<p class="note-s">${T2('An estimate from your logged sets and the time since', 'Оценка по записанным подходам и времени после них')}${slept ? T2(', and last night’s sleep', ' и по прошлой ночи') : ''}${T2('. Not a medical reading.', '. Это не медицинские данные.')}${slow > 1.02 ? ' ' + T2('Last night was short, so it counts recovery a little slower.', 'Ночь была короткой, поэтому восстановление считается чуть медленнее.') : ''}</p></div></div></section>`;
}
function musHTML() {
  const m = S.gmm, { B } = bodyState(), b = B[m]; if (!b) return '';
  const td = todayStr(), day = b.eta && V.ymd(new Date(b.eta)), when = !b.eta ? '' : day === td ? T2('Should be ready later today', 'Будут готовы сегодня позже') : day === V.addDays(td, 1) ? T2('Should be ready tomorrow', 'Будут готовы завтра') : T2('Should be ready by ', 'Будут готовы к ') + V.DAY_SHORT[V.weekday(day)] + ' ' + V.ddmm(day);
  const H = {}; for (const w of workouts()) for (const e of w.ex || []) if (!H[e.x] && (e.sets || []).length) H[e.x] = e.sets[e.sets.length - 1];
  const fit = allEx().filter(e => exMus(e.id)[0].includes(m)).sort((a, c) => !!H[c.id] - !!H[a.id]).slice(0, 7), ready = Object.keys(MUS).filter(k => MUS[k][2] && (B[k].st === 'ok' || B[k].st === 'none') && k !== m).slice(0, 3);
  return `<div class="sh-h"><h2 id="shTitle">${esc(musN(m))}</h2>${xBtn}</div><p class="gm-s" style="--rc:${b.st === 'none' ? 'var(--s3)' : RM[b.st][0]}"><i></i><b>${RM[b.st][1]()}</b>${when ? `<span>${when}</span>` : ''}</p>` +
    `<div class="sstat"><div><b class="num">${b.sets}</b><small>${T2('sets for it this week', 'подходов на эту мышцу за неделю')}</small></div><div><b class="num">${b.half}</b><small>${T2('sets where it helped', 'подходов, где она помогает')}</small></div><div><b>${b.last ? V.DAY_SHORT[V.weekday(V.ymd(new Date(b.last)))] + ' ' + V.ddmm(V.ymd(new Date(b.last))) : '–'}</b><small>${T2('last trained', 'последний раз')}</small></div></div>` +
    (Object.keys(b.by).length ? `<h3 class="sh-3">${T2('This week', 'Эта неделя')}</h3>` + Object.entries(b.by).map(([x, o]) => `<p class="brow"><span>${esc(trS(exDef(x).n))}${o.v < 1 ? ` <small class="muted">${T2('helping', 'помогает')}</small>` : ''}</span><b class="num">${plural(o.n, 'set')}</b></p>`).join('') : '') +
    (b.st === 'hot' && ready.length ? `<p class="note-s">${T2('Ready to train instead: ', 'Сейчас можно тренировать: ')}${ready.map(k => esc(musN(k).toLowerCase())).join(', ')}.</p>` : '') +
    `<h3 class="sh-3">${T2('Good exercises for it', 'Подходящие упражнения')}</h3>${fit.map(e => `<div class="gm-x"><span class="rt"><b>${esc(trS(e.n))}</b><small>${H[e.id] ? T2('Last time: ', 'В прошлый раз: ') + `<span class="num">${esc(trS(fmtSet(e.id, H[e.id])))}</span>` : T2('Not done yet', 'Ещё не было')}</small></span><button class="btn" data-act="gm-go" data-v="${esc(e.id)}" aria-label="${esc((S.glive ? T2('Add ', 'Добавить: ') : T2('Start with ', 'Начать: ')) + trS(e.n))}">${S.glive ? T2('Add', 'Добавить') : T2('Start', 'Начать')}</button></div>`).join('')}`;
}
const bodySheet = k => k === 'gmus' ? musHTML() : undefined;
function bodyAct(act, v) {
  if (act === 'gm-open') { S.gmm = v; openSheet('gmus'); return true; }
  if (act !== 'gm-go') return false;
  const e = { x: v, rest: exDef(v).rest, sets: Array.from({ length: rdYes('gym') && !S.glive ? 2 : 3 }, blankSet) };
  if (S.glive) S.glive.ex.push(e); else S.glive = { id: newId(), n: 'Workout', plan: null, s: Date.now(), ex: [e], re: null, rt: 0 };
  saveLive(); closeSheet(); lifeGo('gym'); return true;
}

/* =====================================================================================================
   THE MONEY RIVER: what's in your account from today on, with each payment leaving on its real date
   The river is as wide as the money (to scale: the widest point fills the bed). A payment flows out to the right and the river
   is narrower after it by exactly that much; money coming in joins and widens it. The list underneath is made from the same
   steps, so the picture and the figures can't disagree. Everyday spending isn't guessed into the figures: it's only used to say
   when what's left would be under a week of what you usually spend ("low water", in yellow, always with the words too).
   ===================================================================================================== */
const RVW = { max: 45, base: 35 }; // days: up to a payday this near, or five weeks
function usualDay() { // what an ordinary day costs, without bills: the last 28 days, once there are 14 days to go on
  const td = todayStr(), from = V.addDays(td, -28), L = allTx().filter(t => t.k === 'out' && !t.s && t.c !== 'bills' && t.d >= from && t.d < td); if (!L.length) return null;
  const n = Math.min(28, dayDiff(L.reduce((a, t) => t.d < a ? t.d : a, td), td)); return n < 14 ? null : Math.round(L.reduce((a, t) => a + t.p, 0) / n);
}
function riverData() {
  const m = M(), start = balanceNow(); if (start == null) return null;
  const td = todayStr(), pay = m.pay && m.pay.d > td ? m.pay : null, far = pay ? dayDiff(td, pay.d) : 0, long = far > RVW.max, days = pay && (!long || S.rvLong) ? Math.max(28, Math.min(120, far + 5)) : RVW.base, end = V.addDays(td, days);
  const L = subsDue(V.addDays(td, 1), V.addDays(end, 1)).map(x => ({ d: x.d, n: x.s.n, p: -x.s.p, sid: x.s.id }));
  if (pay && pay.d <= end) L.push({ d: pay.d, n: T2('Money in', 'Поступление'), p: pay.p || 0, pay: true, unk: !pay.p });
  if (!L.length) return null;
  L.sort((a, b) => a.d.localeCompare(b.d) || a.p - b.p); let left = start; for (const x of L) x.left = left += x.p;
  const usual = usualDay(), first = L.findIndex(x => x.pay), till = first < 0 ? L : L.slice(0, first); // "lowest" is before money comes in
  const low = till.length ? { p: till[till.length - 1].left, d: till[till.length - 1].d } : { p: start, d: td };
  return { td, end, days, start, L, left, usual, low, pay, long, out: -L.reduce((a, x) => a + Math.min(0, x.p), 0), in: L.reduce((a, x) => a + Math.max(0, x.p), 0), weak: usual ? usual * 7 : 0 };
}
const rvDay = d => V.DAY_SHORT[V.weekday(d)] + ' ' + V.ddmm(d);
function riverSay(R) {
  const l = R.low, inn = R.pay ? T2(`Money comes in on ${rvDay(R.pay.d)}.`, `Деньги придут ${rvDay(R.pay.d)}.`) : '';
  if (l.p < 0) { const at = R.L.find(x => x.left < 0).d; return `<b>${T2(`Runs out on ${rvDay(at)}`, `Закончатся ${rvDay(at)}`)}</b>${T2(', after your payments. ', ', после платежей. ')}` + (R.pay && R.pay.d > l.d ? T2(`Short by ${gbp(-l.p)} before money comes in on ${rvDay(R.pay.d)}.`, `До поступления ${rvDay(R.pay.d)} не хватает ${gbp(-l.p)}.`) : T2(`Short by ${gbp(-l.p)} by ${rvDay(l.d)}.`, `К ${rvDay(l.d)} не хватает ${gbp(-l.p)}.`)); }
  const n = R.pay ? dayDiff(l.d, R.pay.d) : 0, a = n > 0 ? Math.floor(l.p / n) : 0;
  return `<b>${T2(`Lowest: ${gbp(l.p)}`, `Меньше всего: ${gbp(l.p)}`)}</b> ${T2(`on ${rvDay(l.d)}, after your payments.`, `${rvDay(l.d)}, после всех платежей.`)} ` + (R.usual && l.p < R.weak ? T2(`That’s less than a week of your usual spending, about ${gbp(R.usual)} a day.`, `Это меньше недели обычных трат, примерно ${gbp(R.usual)} в день.`) + ' ' + (n > 1 ? T2(`It leaves ${gbp(a)} a day until money comes in on ${rvDay(R.pay.d)}.`, `Остаётся ${gbp(a)} в день до поступления ${rvDay(R.pay.d)}.`) : inn) : inn);
}
function riverFig(R) {
  const wide = isWide(), W = wide ? 320 : 186, bed = W - 84, x0 = 42, y0 = 46, all = Math.max(R.start, ...R.L.map(x => x.left), 1), pi = R.L.findIndex(x => x.p > 0), near = Math.max(R.start, ...(pi < 0 ? R.L : R.L.slice(0, pi)).map(x => x.left), 1);
  const over = all > near * 1.7, k = bed / (over ? near * 1.25 : all); // a big payday would squeeze the weeks before it to a thread, so then the river is allowed to be wider than the picture
  const pd = Math.max(wide ? 11 : 10, (R.L.length * 44) / R.days), yOf = d => y0 + dayDiff(R.td, d) * pd, yE = yOf(R.end) + 8;
  let free = 0, done = 0; const E = R.L.map(x => { const T = Math.max(6, Math.min(28, Math.abs(x.p) * k)), y = Math.max(yOf(x.d), done); done = y + T + 1; const ly = Math.max(y + 8, free); free = ly + 44; return Object.assign({ y, ly, T }, x); }), H = Math.max(yE, free - 12);
  const bal = y => { let b = R.start; for (const e of E) { if (y >= e.y + e.T) b = e.left; else if (y > e.y) { const t = (y - e.y) / e.T; b += e.p * t * t * (3 - 2 * t); } } return b; };
  const xl = y => x0 + 7 * Math.sin(y / 58), wd = b => b > 0 ? Math.max(2.5, Math.min(bed, b * k)) : 0, xr = y => xl(y) + wd(bal(y)) + (over && bal(y) * k > bed ? Math.abs(y % 12 - 6) - 3 : 0), // a torn edge where it's cut off
     P = (x, y) => x.toFixed(1) + ' ' + y.toFixed(1);
  const st = y => { const b = bal(y); return b <= 0 ? 'dry' : b < R.weak ? 'low' : 'ok'; };
  let runs = [], y = y0 - 14; while (y < yE) { const s = st(y), a = y; while (y < yE && st(y) === s) y += 3; runs.push([s, a, Math.min(y, yE)]); }
  const water = runs.map(([s, a, b]) => {
    let l = '', r = ''; for (let q = a; q <= b + .1; q += 3) { l += (l ? 'L' : 'M') + P(xl(q), q); r = 'L' + P(s === 'dry' ? xl(q) + 12 : xr(Math.min(q, b)), q) + r; }
    return `<path class="rvr-${s}" d="${l}${r}Z"/>`;
  }).join('');
  let flow = ''; for (const f of [.3, .62]) { let d = ''; for (let q = y0 + 16; q < yE; q += 4) { const w = wd(bal(q)); d += w > 26 ? (d.endsWith('|') || !d ? 'M' : 'L') + P(xl(q) + w * f + 2 * Math.sin(q / 17 + f * 9), q) : d && !d.endsWith('|') ? '|' : ''; } flow += `<path class="rvr-fl" d="${d.replace(/\|/g, '')}"/>`; }
  const streams = E.map(e => {
    const h = Math.max(3, Math.min(11, Math.abs(e.p) * k)) / 2, ya = e.y, yb = e.y + e.T, A = xr(ya) - 1, B = xr(yb) - 1, m = Math.max(A, B) + (W - Math.max(A, B)) * .55, d = `M${P(A, ya)}C${P(m, ya)} ${P(m, e.ly - h)} ${P(W, e.ly - h)}L${P(W, e.ly + h)}C${P(m, e.ly + h)} ${P(m, yb)} ${P(B, yb)}Z`;
    if (e.p >= 0) { const X = B - 5, Y = yb + 7; return `<path class="rvr-in${e.unk ? ' unk' : ''}" stroke-width="${e.unk ? 2 : 11}" d="M${P(W, e.ly)}C${P(X + (W - X) * .4, e.ly)} ${P(X + (W - X) * .6, Y)} ${P(X, Y)}"/>`; }
    return `<path class="rvr-out" d="${d}"/>`;
  }).join('');
  let ticks = ''; for (let i = 1; i <= R.days; i++) { const d = V.addDays(R.td, i); if (V.weekday(d) === 1) ticks += `<path class="rvr-tk" d="M34 ${yOf(d).toFixed(1)}H${W}"/><text x="0" y="${(yOf(d) + 4).toFixed(1)}">${V.ddmm(d)}</text>`; }
  const bx = xl(y0) + Math.max(14, wd(R.start) / 2), cat = beastSVG(petBeast(), 'rvr-cat').replace('<svg ', `<svg x="${(bx - 17).toFixed(1)}" y="0" width="34" height="35" `);
  const boat = `<g>${cat}<path d="M${P(bx - 25, y0 - 19)}H${(bx + 25).toFixed(1)}L${P(bx + 16, y0 - 3)}H${(bx - 16).toFixed(1)}Z" fill="#FFF6E6"/><path d="M${P(bx - 25, y0 - 19)}H${(bx + 25).toFixed(1)}l-3 4.500h-44z" fill="#E4CFAE"/></g>`;
  const ly = E.filter(e => !e.pay && e.d === R.low.d).pop(), dot = ly && R.low.p >= 0 ? `<circle class="rvr-dot" cx="${(xl(ly.y + ly.T + 6) + wd(R.low.p) / 2).toFixed(1)}" cy="${(ly.y + ly.T + 6).toFixed(1)}" r="5"/>` : '';
  return { W, H, over, bed, svg: `<svg width="${W}" height="${Math.ceil(H)}" viewBox="0 0 ${W} ${Math.ceil(H)}" aria-hidden="true">${ticks}${water}${flow}${streams}${dot}${boat}</svg>`, E, k };
}
function riverCard() {
  const R = riverData(); if (!R) return ''; const F = riverFig(R), all = S.rvAll || R.L.length <= 9, rows = all ? R.L : R.L.slice(0, 8), amt = x => x.unk ? T2('not set', 'не указано') : (x.p > 0 ? '+' : '−') + gbp(Math.abs(x.p));
  const act = x => x.pay ? 'data-act="m-setup"' : `data-act="sub-edit" data-sid="${esc(x.sid)}"`, nm = x => x.pay ? x.n : `<span translate="no">${esc(x.n)}</span>`;
  return `<section class="card rvr"><h2 class="ch">${T2('Money river', 'Река денег')}<span class="cn">${T2('Next ' + R.days + ' days', 'Следующие ' + plural(R.days, 'day'))}</span></h2>` +
    (R.long ? `<div class="seg rvr-g" role="group" aria-label="${T2('How far ahead', 'На сколько вперёд')}"><button data-act="rv-long" data-v="0" aria-pressed="${!S.rvLong}">${T2('5 weeks', '5 недель')}</button><button data-act="rv-long" data-v="1" aria-pressed="${!!S.rvLong}">${T2('Until money comes in', 'До поступления')}</button></div>` : '') +
    `<p class="rvr-s">${riverSay(R)}</p><div class="rvr-x"><div><div class="rvr-f" style="height:${Math.ceil(F.H)}px;--rw:${F.W}px" aria-hidden="true">${F.svg}${F.E.map(e => `<span class="rvr-b${e.pay ? ' in' : ''}" ${act(e)} style="top:${(e.ly - 20).toFixed(1)}px"><b>${nm(e)}</b><small class="num">${amt(e)} · ${rvDay(e.d)}</small></span>`).join('')}</div>` +
    (R.weak && [R.start, ...R.L.map(x => x.left)].some(b => b > 0 && b < R.weak) ? `<p class="rvr-k"><i></i>${T2(`Low water: under ${gbp(R.weak)}, a week of your usual spending`, `Мелко: меньше ${gbp(R.weak)}, это неделя обычных трат`)}</p>` : '') + (F.over ? `<p class="rvr-k">${T2('Once money comes in, the river is wider than fits here.', 'После поступления река шире, чем помещается.')}</p>` : '') + '</div>' +
    `<div><table class="rvr-t"><thead><tr><th scope="col">${T2('Date', 'Дата')}</th><th scope="col">${T2('What', 'Что')}</th><th scope="col">${T2('Amount', 'Сумма')}</th><th scope="col">${T2('Left', 'Остаток')}</th></tr></thead><tbody><tr><td>${T2('Now', 'Сейчас')}</td><td>${T2('In your account', 'На счёте')}</td><td></td><td class="num">${gbp(R.start)}</td></tr>` +
    rows.map(x => `<tr><td class="num">${V.ddmm(x.d)}</td><td><button ${act(x)}>${nm(x)}</button></td><td class="num${x.p > 0 ? ' in' : ''}">${amt(x)}</td><td class="num">${gbp(x.left)}</td></tr>`).join('') + '</tbody></table>' +
    (all ? '' : `<button class="btn wide" data-act="rv-all">${T2('Show all ' + R.L.length, 'Показать все: ' + R.L.length)}</button>`) +
    `<p class="rvr-e"><span>${T2('Payments', 'Платежи')} <b class="num">${gbp(R.out)}</b></span>${R.in ? `<span>${T2('Money in', 'Поступит')} <b class="num">${gbp(R.in)}</b></span>` : ''}<span>${T2('Left on ', 'Останется ')}${V.ddmm(R.end)} <b class="num">${gbp(R.left)}</b></span></p>` +
    `<p class="note-s">${T2('Only payments and money you’ve told Dingus about. Everyday spending isn’t taken off, so the real river will be narrower.', 'Только те платежи и поступления, о которых знает Dingus. Обычные траты не вычтены, поэтому настоящая река будет уже.')}</p></div></div></section>`;
}
function riverAct(act, v) {
  if (act === 'rv-long') { S.rvLong = v === '1'; S.rvAll = false; render(); return true; }
  if (act === 'rv-all') { S.rvAll = true; render(); return true; }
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
     lights out, sleep sounds, and a bedside clock (dial.js) that slowly brightens before the alarm (Sunrise Alarm).
   - Insomnia help, from CBT-I (the first-choice treatment; NICE recommends the Sleepio programme on the NHS):
     a sleep diary (Consensus Sleep Diary: into bed, how long to fall asleep, waking in the night, final wake-up),
     sleep efficiency (time asleep / time in bed, 85% is the usual target), a steady wake-up time, and stimulus control
     (NHS: if you're still awake after about 20 minutes, get up, do something calm, go back when sleepy).
   - Writing tomorrow's to-do list at bedtime helped people fall asleep faster than writing what they'd done
     (Scullin et al., 2018), so going to sleep offers a quick "write it down" box that becomes tomorrow's tasks.
   - In the phone app, alarms ring through Android's alarm clock (setAlarmClock) with a full-screen alarm screen, even
     when Dingus is closed. Stopping the alarm records when you woke; going to sleep or setting an alarm at night records
     when you went to bed.
   Data: data/users/<uid>/sleep { alarms:{id:{t,days,on,label,snd,sndName,vib,ramp,snz,snzMax,stop,task,lvl,chk,skip,at}}, (stop, task, lvl: see stop.js)
          nights:{wakeDate:{bed,wake,lat,awn,awm,q,snz,src,chk,at}}, cur:{bed,aw:[{s,e}]}|null }
   ===================================================================================================== */
Object.assign(S, { sleep: { alarms: {}, nights: {}, cur: null }, sleepLoaded: false, perm: null, aed: null, chk: null, gs: null, cs: null, chkDue: null });
const SL = { doc: null };
const NATIVE = !!(window.Capacitor && typeof Capacitor.isNativePlatform === 'function' && Capacitor.isNativePlatform());
// What this phone build can do. An older build never answers a question it doesn't know, so ask its own list first.
const natHas = m => { if (!NATIVE) return false; const p = (Capacitor.PluginHeaders || []).find(h => h.name === 'VasekAlarm'); return !p || (p.methods || []).some(x => x.name === m); };
const nat = (m, o = {}) => !NATIVE ? Promise.reject(new Error('Only in the phone app')) : !natHas(m) ? Promise.reject(new Error('Needs a newer phone app')) : Capacitor.nativePromise('VasekAlarm', m, o);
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
    if (!S.sleepLoaded) setTimeout(sleepFix12, 1500);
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
if (RUON) DOW.splice(0, DOW.length, ...RU_DAYS.DAY_SHORT);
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
  if (!NATIVE || !S.sleepLoaded || !S.settingsLoaded) return;
  clearTimeout(ALT);
  ALT = setTimeout(() => {
    const alarms = alarmList().map(a => ({ id: a.id, h: +a.t.slice(0, 2), m: +a.t.slice(3), days: a.days || [], on: !!a.on, label: a.label || '', snd: a.snd || '', vib: a.vib !== false,
      ramp: a.ramp !== false, snz: a.snz ?? 10, snzMax: a.snzMax ?? 3, chk: a.chk || 0, skip: a.skip || '', ru: RUON ? 1 : 0, ...stopForPhone(a) }));
    nat('setAlarms', { alarms }).catch(e => console.warn('Dingus alarms', e));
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
  if (NATIVE && body.on && S.perm && S.perm.notifications !== 'granted') setTimeout(() => { toast('Allow notifications, so your alarm can show its Stop screen'); nat('requestNotifications').then(refreshPerm).catch(() => {}); }, 600);
  if (!quiet) { const at = nextRing(Object.assign({ id }, body)); if (body.on && at && !maybeBedFromAlarm(Object.assign({ id }, body))) toast('Alarm set for ' + hhmm(at) + ', ' + untilText(at)); }
  return id;
}
function quickAlarm(t) { // one-off alarm at a time, reusing a matching one if it exists
  const ex = alarmList().find(a => a.t === t && !(a.days || []).length);
  if (ex) return saveAlarm(Object.assign({}, ex, { on: true }));
  return saveAlarm({ t, days: [], on: true, label: '', vib: true, ramp: true, snz: 10, snzMax: 3, stop: 'usual', task: 'none', lvl: 'normal', chk: 0 });
}
const blankAlarm = () => ({ t: SLP().wake, days: [1, 2, 3, 4, 5], on: true, label: '', snd: '', sndName: '', vib: true, ramp: true, snz: 10, snzMax: 3, stop: 'usual', task: 'none', lvl: 'normal', chk: 0, skip: null });
function openAlarm(a) { S.aed = Object.assign(blankAlarm(), a ? Object.assign({ stop: null }, clone(a)) : {}); openSheet('alarm'); }
function alarmHTML() {
  const A = S.aed, seg = (act, v, l, on) => `<button data-act="${act}" data-v="${v}" aria-pressed="${on}">${l}</button>`, rep = (A.days || []).length;
  let h = `<div class="sh-h"><h2 id="shTitle">${A.id ? 'Edit alarm' : 'New alarm'}</h2>${xBtn}</div>`;
  if (NATIVE && alarmBlockers().length) h += alarmBlockers().map(([k, b, s]) => `<button class="mrow" data-act="perm-fix" data-v="${k}" style="${tone(COLORS.butter)}"><span class="cap">${hico('alarm')}</span><span class="rt"><b>${b}</b><small>${s}</small></span>${I.chev}</button>`).join('');
  const at = nextRing(A);
  h += `<div class="al-t"><input type="time" id="al-time" class="al-time num" value="${esc(A.t)}" aria-label="Alarm time"><p class="muted" id="al-when">${A.on && at ? 'Rings ' + (V.ymd(new Date(at)) === todayStr() ? 'today' : V.ymd(new Date(at)) === V.addDays(todayStr(), 1) ? 'tomorrow' : shortDay(V.ymd(new Date(at)))) + ', ' + untilText(at) : 'Turned off'}</p></div>`;
  h += stopFieldHTML(A);
  h += `<div class="fld"><span class="lb">Repeat</span><div class="aldays" role="group" aria-label="Days">${[1, 2, 3, 4, 5, 6, 7].map(d => `<button data-act="al-day" data-v="${d}" aria-pressed="${(A.days || []).includes(d)}" aria-label="${V.DAY_LONG[d]}">${V.DAY_SHORT[d].slice(0, 1)}</button>`).join('')}</div>` +
    `<div class="seg sm">${seg('al-rep', 'once', 'Once', !rep)}${seg('al-rep', 'wk', 'Weekdays', (A.days || []).slice().sort().join() === '1,2,3,4,5')}${seg('al-rep', 'all', 'Every day', rep === 7)}</div></div>`;
  h += `<div class="fld"><label for="al-label">Label <span class="muted">Optional</span></label><input id="al-label" class="tin tsm" maxlength="40" placeholder="e.g. Lecture at 9" value="${esc(A.label || '')}"></div>`;
  h += `<div class="fld"><span class="lb">Sound</span><div class="line"><button class="btn" data-act="al-sound">${lico('play')}${esc(A.sndName || 'Morning melody')}</button>${A.snd ? '<button class="lnk" data-act="al-sound-reset">Use Morning melody</button>' : '<button class="lnk" data-act="al-hear">Hear it</button>'}</div>` +
    (A.snd ? '' : '<p class="note-s">A tune you can hum, in the key of C at 110 beats a minute. Studies at RMIT found melodic alarms like this leave people less groggy than beeping ones.</p>') +
    (NATIVE ? '' : '<p class="note-s">Pick from your phone’s alarm sounds in the Dingus app on your phone.</p>') +
    `<label class="tog"><input type="checkbox" id="al-ramp"${A.ramp !== false ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Start quietly</b><small>Gets louder over the first minute</small></span></label>` +
    `<label class="tog"><input type="checkbox" id="al-vib"${A.vib !== false ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Vibrate</b></span></label></div>`;
  h += `<div class="fld"><span class="lb">Snooze</span><div class="seg sm">${[[0, 'Off'], [5, '5 min'], [10, '10 min'], [15, '15 min']].map(([v, l]) => seg('al-snz', v, l, (A.snz ?? 10) === v)).join('')}</div>` +
    ((A.snz ?? 10) ? `<span class="lb lbt">Snoozes allowed</span><div class="seg sm">${[[1, '1'], [2, '2'], [3, '3'], [0, 'No limit']].map(([v, l]) => seg('al-snzmax', v, l, (A.snzMax ?? 3) === v)).join('')}</div>` : '') + '</div>';
  h += `<div class="fld"><span class="lb">Wake-up check</span><div class="seg sm">${[[0, 'Off'], [3, 'After 3 min'], [5, 'After 5 min'], [10, 'After 10 min']].map(([v, l]) => seg('al-chk', v, l, (A.chk || 0) === v)).join('')}</div>` +
    '<p class="note-s">After you stop the alarm, Dingus asks if you’re up. If you don’t tap “I’m up” within 100 seconds, it rings again.</p></div>';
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
    let woke = null, last = 0, wait = false;
    for (const e of ev) {
      if ((e.type === 'rdone' || e.type === 'ract') && !(S.loaded && S.habitsLoaded)) { wait = true; S.evWait = true; continue; } // tasks not here yet: next time
      if (!wait) last = Math.max(last, e.at || 0);
      if (e.type === 'dismiss' && (!woke || e.at > woke.at)) woke = e;
      if (e.type === 'off' && S.sleep.alarms[e.id]) saveSleep({ alarms: { [e.id]: { on: false } } });
      if (e.type === 'rdone') doneFromNote(e);
      if (e.type === 'ract') triFromNote(e);
    }
    if (woke) { logWake(woke.at, { src: 'alarm', snz: woke.snoozes || 0 }); }
    if (last) await nat('clearEvents', { upTo: last });
  } catch (e) { console.warn('Dingus events', e); }
  S.evBusy = false;
}
// "Done" pressed on a reminder (in the notification, without opening Dingus): tick it off here, once
function doneFromNote(e) {
  const k = e.k, id = e.ref, d = e.d;
  if (!id || !d) return;
  if (k === 'task') { const t = S.tasks.get(id); if (t && !isDone(t, d)) { toggleDone(id, d); S.petHop = Date.now(); } }
  else if (k === 'habit') { const x = S.habits.get(id); if (x && !(x.doneDates || {})[d]) toggleHabit(id, d); }
}
window.dingusEvents = () => { nativeEvents(); bankSync(); }; // the phone app calls this when you press Done (or Log it) while Dingus is in the background
function openCheckin(d) {
  d = d || S.chkDue || (lastNight() || {}).d || todayStr();
  const n = S.sleep.nights[d] || {}, t = sleepTimes();
  S.chk = { d, more: !!n.chk && (n.lat != null || !!n.awn), bed: n.bed ? hhmm(n.bed) : V.fromMin(t.lo), wake: n.wake ? hhmm(n.wake) : (d === todayStr() ? hhmm(Date.now()) : SLP().wake), lat: n.lat ?? null, awn: n.awn ?? null, awm: n.awm ?? null, q: n.q ?? null };
  openSheet('slchk');
}
function chkTimes(C) {
  const wake = atMin(C.d, V.toMin(C.wake));
  let bed = atMin(C.d, V.toMin(C.bed));
  if (bed >= wake) bed = atMin(V.addDays(C.d, -1), V.toMin(C.bed)); // into bed the evening before
  return { bed, wake };
}
const LAT = [[5, 'Under 10 min'], [20, '10–30 min'], [45, '30–60 min'], [80, 'Over an hour']];
const AWM = [[10, 'Under 15 min'], [22, '15–30 min'], [45, '30–60 min'], [80, 'Over an hour']];
const RESTED = [[1, 'Very tired'], [2, 'Tired'], [3, 'OK'], [4, 'Rested'], [5, 'Very rested']];
function checkinHTML() {
  const C = S.chk, seg = (act, v, l, on) => `<button data-act="${act}" data-v="${v}" aria-pressed="${on}">${l}</button>`, T = chkTimes(C);
  const calc = nightCalc({ bed: T.bed, wake: T.wake, lat: C.lat, awn: C.awn, awm: C.awm });
  const U = usualTimes(), ex = S.sleep.nights[C.d];
  let h = `<div class="sh-h"><h2 id="shTitle">${C.d === todayStr() ? 'Last night' : 'Night before ' + esc(V.fmtDay(C.d))}</h2>${xBtn}</div><p class="sub">About 10 seconds. Best guesses are fine: this is for spotting patterns, not getting it perfect.</p>`;
  if (U && (U.bed !== C.bed || U.wake !== C.wake)) h += `<div class="chips"><button class="chip" data-act="ck-usual">Usual times: ${esc(U.bed)} to ${esc(U.wake)}</button></div>`;
  h += `<div class="ck-t"><label><span>Into bed</span><input type="time" id="ck-bed" class="tin tsm num" value="${esc(C.bed)}"></label><label><span>Woke up</span><input type="time" id="ck-wake" class="tin tsm num" value="${esc(C.wake)}"></label></div>`;
  h += `<div class="fld"><span class="lb">How rested do you feel?</span><div class="seg sm">${RESTED.map(([v, l]) => seg('ck-q', v, l, C.q === v)).join('')}</div></div>`;
  if (!C.more) h += `<button class="lnk hlnk" data-act="ck-more">More detail: falling asleep, waking in the night, the day before</button>`;
  else {
  h += `<div class="fld"><span class="lb">How long did it take to fall asleep?</span><div class="seg sm">${LAT.map(([v, l]) => seg('ck-lat', v, l, C.lat === v)).join('')}</div></div>`;
  h += `<div class="fld"><span class="lb">How many times did you wake up in the night?</span><div class="seg sm">${[[0, 'None'], [1, '1'], [2, '2'], [3, '3 or more']].map(([v, l]) => seg('ck-awn', v, l, C.awn === v)).join('')}</div>` +
    (C.awn ? `<span class="lb lbt">Awake in total</span><div class="seg sm">${AWM.map(([v, l]) => seg('ck-awm', v, l, C.awm === v)).join('')}</div>` : '') + '</div>';
  h += `<div class="fld"><span class="lb">The day before, did any of these happen? <span class="muted">Optional</span></span>${tagChips(V.addDays(C.d, -1))}</div>`;
  }
  if (calc) h += `<div class="ck-sum"><div><b class="num">${hm(calc.tib)}</b><small>in bed</small></div><div><b class="num">${hm(calc.tst)}</b><small>asleep, about</small></div><div><b class="num">${calc.se}%</b><small>of the time in bed asleep</small></div></div>`;
  return h + `<div class="sh-f">${ex ? '<button class="btn del" data-act="ck-del">Delete night</button>' : ''}<span class="sp"></span><button class="btn pri" data-act="ck-save">Save</button></div>`;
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
  h += `<label class="tog"><input type="checkbox" id="gs-sound"${G.sound ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Play ${esc(soundLabel(s.sound).toLowerCase())}</b><small>${s.timer ? 'Fades out after ' + hm(s.timer) : 'Until you stop it'}${NATIVE ? '' : ' · keep Dingus open'}</small></span></label>`;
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
// What stops an alarm from showing its screen: without notifications Android plays the sound but shows nothing at all
function alarmBlockers() {
  const P = S.perm; if (!NATIVE || !P) return [];
  const miss = [];
  if (P.notifications !== 'granted') miss.push(['notif', 'Allow notifications', 'Without this, alarms ring with nothing on screen to stop them']);
  if (P.fullScreen === false) miss.push(['fullscreen', 'Allow full-screen alarms', 'So the alarm screen shows over the lock screen']);
  if (P.exact === false) miss.push(['exact', 'Allow alarms and reminders', 'So alarms ring at the exact minute']);
  return miss;
}
function alarmWarnHTML(where) {
  if (!alarmList().some(a => a.on)) return '';
  const miss = alarmBlockers(); if (!miss.length) return '';
  return `<div class="${where === 'home' ? 'hc ' : 'card '}permc"><div class="hc-h"><h2>Your alarm can’t show its Stop screen</h2></div><p class="hc-e">Android plays the sound but shows nothing until you allow ${miss.length === 1 ? 'this' : 'these'}:</p>` +
    miss.map(([k, b, s]) => `<button class="mrow" data-act="perm-fix" data-v="${k}" style="${tone(COLORS.butter)}"><span class="cap">${hico('alarm')}</span><span class="rt"><b>${b}</b><small>${s}</small></span>${I.chev}</button>`).join('') + '</div>';
}
function permCard() {
  const P = S.perm; if (!NATIVE || !P) return '';
  const miss = [];
  if (P.notifications !== 'granted') miss.push(['notif', 'Allow notifications', 'Without this, alarms ring with nothing on screen to stop them']);
  if (P.fullScreen === false) miss.push(['fullscreen', 'Allow full-screen alarms', 'So the alarm shows over the lock screen']);
  if (P.exact === false) miss.push(['exact', 'Allow alarms and reminders', 'So alarms ring at the exact minute']);
  if (P.battery === false) miss.push(['battery', 'Let Dingus run in the background', 'Samsung can put apps to sleep. Choose “Unrestricted”.']);
  if (!miss.length) return '';
  return `<div class="card permc"><h2 class="ch">Make sure alarms ring</h2>${miss.map(([k, b, s]) => `<button class="mrow" data-act="perm-fix" data-v="${k}" style="${tone(COLORS.butter)}"><span class="cap">${hico('alarm')}</span><span class="rt"><b>${b}</b><small>${s}</small></span>${I.chev}</button>`).join('')}</div>`;
}
function refreshPerm() { if (!NATIVE) return; nat('permissions').then(p => { const was = JSON.stringify(S.perm); S.perm = p; if (JSON.stringify(p) !== was) { render(); if (S.sheet === 'alarm') renderSheet(); } }).catch(() => {}); }
function alarmsCard() {
  const L = alarmList();
  let h = `<div class="card alc"><h2 class="ch">Alarms<button class="lnk cn" data-act="al-new">+ Add</button></h2>`;
  if (!L.length) h += `<p class="muted">No alarms yet. Set one for your get-up time, ${esc(SLP().wake)}.</p><button class="btn wide" data-act="al-new">${hico('alarm')}Add an alarm</button>`;
  h += L.map(a => { const at = a.on ? nextRing(a) : null;
    return `<div class="alrow${a.on ? '' : ' off'}"><button class="alt" data-act="al-edit" data-id="${esc(a.id)}"><b class="num">${esc(a.t)}</b><small>${esc(trS(daysText(a)))}${a.label ? ' · ' + esc(a.label) : ''}${a.skip ? ' · skipping ' + esc(shortDay(a.skip)) : ''}${at ? ' · ' + T2(untilText(at), untilText(at).replace(/^in /, 'через ').replace(/(\d)h/, '$1 ч').replace(/(\d)m$/, '$1 мин').replace(/ min$/, ' мин')) : ''}${ownStop(a) ? ' · ' + (ownStop(a) === 'chal' ? trS(chalName(a.task)) : stopName(a.stop)).toLowerCase() : ''}</small></button>` +
      `<label class="tog"><input type="checkbox" data-alarm="${esc(a.id)}"${a.on ? ' checked' : ''} aria-label="Alarm ${esc(a.t)} on or off"><span class="tg"></span></label></div>`; }).join('');
  if (L.length) h += stopRow();
  if (!NATIVE) h += '<p class="note-s">Alarms ring from the Dingus app on your phone. You can set them here and they sync.</p>';
  return h + '</div>';
}
function tonightCard() {
  const t = sleepTimes(), nx = nextAlarm(), s = SLP(), cur = S.sleep.cur, sleeping = inBed(), ln = lastNight(), morning = nowMin() >= 240 && nowMin() < 720;
  if (sleeping) {
    const aw = (cur.aw || []).length;
    return `<div class="card slhero on"><span class="mh-l">In bed since</span><b class="mh-n num">${hhmm(cur.bed)}</b><p>${nx ? 'Alarm ' + hhmm(nx.at) + ', ' + untilText(nx.at) + '.' : 'No alarm set.'}${aw ? ' Awake ' + plural(aw, 'time') + ' so far.' : ''}</p>` +
      `<div class="row2"><button class="btn" data-act="sl-night">${I.moon}Bedside clock</button><button class="btn" data-act="cs-open">Can’t sleep</button><button class="btn pri" data-act="sl-up">I’m up</button></div></div>`;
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
  if (!st) return h + `<p class="muted">Each morning, Dingus asks how you slept. After a few nights you’ll see your patterns here.</p><button class="btn wide" data-act="ck-open">${hico('pen')}Log last night</button></div>`;
  h += `<div class="sstat"><div><b class="num">${hm(st.tst)}</b><small>asleep a night</small></div><div><b class="num">${st.se}%</b><small>of time in bed spent asleep (aim for 85%+)</small></div>` +
    `<div><b class="num">±${st.wsd} min</b><small>how much your wake-up time varies</small></div>${st.lat != null ? `<div><b class="num">${hm(st.lat)}</b><small>to fall asleep</small></div>` : ''}</div>`;
  const mo = sleepMore(st);
  if (mo) h += `<div class="sstat sm">${mo.debt != null ? `<div><b class="num">${mo.debt < 15 ? 'None' : hm(Math.round(mo.debt / 5) * 5)}</b><small>sleep debt over the last ${plural(mo.n7, 'night')}</small></div>` : ''}<div><b>${mo.reg}</b><small>your timing${mo.bsd != null ? ': bedtime ±' + mo.bsd + ' min' : ''}</small></div></div>`;
  h += sleepChart(st.L.slice(0, 7)) + sleepPathHTML();
  h += readyHint(); const gap = st.need - st.tst;
  h += `<p class="note-s">${Math.abs(gap) < 15 ? 'About the sleep you’re aiming for.' : gap > 0 ? 'About ' + hm(gap) + ' a night less than your ' + hm(st.need) + ' goal.' : 'About ' + hm(-gap) + ' a night more than your goal.'} ${st.se < 85 && st.n >= 5 ? 'You spend a fair bit of time in bed awake. Going to bed only when sleepy and getting up at the same time each day usually helps.' : ''}</p>`;
  if (mo && mo.debt >= 120) h += '<p class="note-s">To pay back sleep debt, go to bed a little earlier for a few nights rather than sleeping in: getting up at the same time keeps your body clock steady.</p>';
  return h + `<div class="row2">${ln && !ln.chk ? `<button class="btn pri" data-act="ck-open" data-v="${ln.d}">Log last night</button>` : `<button class="btn" data-act="ck-new">Log a night</button>`}<button class="btn" data-act="sl-diary">Sleep log</button></div></div>`;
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
    (x ? `<div class="slplay"><div class="slp-t"><span class="fdot" style="${tone(COLORS.lav)}"></span><span><b>${soundLabel(x.kind)}</b><small id="sl-left">${x.end ? 'Fades out in ' + Math.max(1, Math.ceil((x.end - Date.now()) / 60000)) + ' min' : 'Playing until you stop it'}</small></span></div><div class="row2"><button class="btn" data-act="sl-night">Bedside clock</button><button class="btn pri" data-act="sl-stop">${lico('stop')}Stop</button></div></div>`
      : `<button class="btn pri wide big" data-act="sl-play">${lico('play')}Play ${soundLabel(s.sound).toLowerCase()}</button>`) +
    `<p class="muted">${NATIVE ? 'Keeps playing with the screen off, then fades out gently.' : 'Fades out gently at the end. Leave Dingus open and turn your screen off.'}</p></div>`;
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
    `<li>Last coffee or tea by ${cafTime()}. A 2023 review found coffee needs about 9 hours to stop affecting sleep, and pre-workout over 13.</li>` +
    '<li>An hour before lights out: dim lights, no work, phone away from the bed.</li>' +
    '<li>If sleep has been hard for a few months or is affecting your days, talk to a GP. Therapy for insomnia (CBT-I) works well, and the NHS offers a free online course called Sleepio in many areas.</li></ul></div>';
}
function sleepHome() {
  if (NATIVE && Date.now() - (S.permAt || 0) > 30000) { S.permAt = Date.now(); refreshPerm(); }
  let h = '<div class="slcols"><div>' + permCard() + tonightCard() + readyCard('card') + alarmsCard() + diaryCard() + '</div><div>' + arcCard('card harc sl') + dayPlanCard() + toolsCard() + soundsCard() + tipsCard() + '</div></div>';
  if (S.night) h += nightHTML();
  return h;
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
    if (inBed()) return hrow(I.moon, 'Still in bed since ' + hhmm(S.sleep.cur.bed), 'Tap when you’re up, so Dingus knows when you woke', '<div class="row2"><button class="btn" data-act="sl-up">I’m up</button></div>');
    return '';
  }
  const t = sleepTimes();
  return hrow(I.moon, 'Lights out ' + V.fromMin(t.lo), (nx ? 'Alarm ' + hhmm(nx.at) + ', ' + untilText(nx.at) + '. ' : 'No alarm set yet. ') + esc(windText()),
    '<div class="row2"><button class="btn" data-act="gs-open">Going to sleep</button><button class="btn" data-act="hm-wind">Wind down</button></div>');
}

/* ---------- the phone app: back button, links, reminders, keeping sounds going ---------- */
let RMT = 0, RMS = '';
// The buttons on a task or habit reminder: they work straight from the notification, without opening Dingus
const NOTEACTS = [['done', 'Done'], ['snz:10', 'In 10 min'], ['snz:60', 'In 1 hour']]; // short: phones cut button labels at about 12 letters
function remindSync() {
  if (!NATIVE || !S.loaded) return;
  clearTimeout(RMT);
  RMT = setTimeout(() => {
    const items = [], now = Date.now(), s = SLP(), t = sleepTimes();
    for (let i = 0; i < 7; i++) {
      const d = V.addDays(todayStr(), i), base = atMin(d, 0);
      if (areaOn('sleep') && s.remWind !== false && S.settings.sleep) { const at = atMin(d, t.wd); if (at > now) items.push({ id: 'wd' + d, at, title: 'Time to wind down', text: 'Lights out at ' + V.fromMin(t.lo) + '. Dim the lights and put work away.', kind: 'sleep' }); }
      if (areaOn('sleep') && s.remLights) { const at = atMin(d, t.lo); if (at > now) items.push({ id: 'lo' + d, at, title: 'Lights out', text: 'Time for bed. Tap to set your alarm and say good night.', kind: 'sleep' }); }
      if (areaOn('sleep') && s.remCaf) { const at = atMin(d, V.toMin(cafTime())); if (at > now) items.push({ id: 'cf' + d, at, title: 'Last coffee or tea for today', text: 'After ' + cafTime() + ', caffeine is still in you at lights out (' + V.fromMin(t.lo) + ').', kind: 'sleep' }); }
    }
    items.push(...morningItems(now), ...billRems(now), ...habitRemItems(now));
    const mine = taskRems(now).concat(triageRems(now), S.remTest && S.remTest.at > now ? [S.remTest] : []);
    const open = []; // tasks and habits still to do today (and yesterday): a reminder snoozed for anything else is dropped
    for (const d of [V.addDays(todayStr(), -1), todayStr()]) {
      for (const o of itemsOn(d)) if (!o.done && o.t.repeat) open.push('task|' + o.t.id + '|' + d);
      for (const x of habitList()) if (!hDone(x, d)) open.push('habit|' + x.id + '|' + d);
    }
    open.push(...openTaskKeys());
    if (S.evWait) { S.evWait = false; nativeEvents(); } // a Done from a notification was waiting for your tasks to load
    const list = remTop(mine, items), sig = JSON.stringify([list, open]);
    if (sig === RMS) return; RMS = sig;
    nat('setReminders', { open, items: list.map(x => Object.assign({}, x, { title: x.kind === 'task' && !/^(ms|b)/.test(x.id) || x.kind === 'habit' ? x.title : trS(x.title), text: /^(ms|gd)/.test(x.id) ? x.text : trS(x.text) }, x.acts ? { acts: x.acts.map(([a, l]) => [a, trS(l)]) } : {})) }).catch(e => console.warn('Dingus reminders', e));
  }, 1500);
}
let KEEP = '';
function keepSync() { // a quiet notification keeps sleep sounds and the focus timer going with the screen off; for focus it counts down by itself
  if (!NATIVE) return;
  const f = focusLive() ? S.focus : null, st = f && fstate(f); // "Break over" stays for 5 minutes, then Dingus stops running
  let o = null;
  if (S.ssnd) o = { title: soundLabel(S.ssnd.kind) + ' playing', text: S.ssnd.end ? 'Fades out at ' + hhmm(S.ssnd.end) : 'Tap to open Dingus', url: 'vasek://sleep' };
  else if (st) {
    const t = S.tasks.get(f.taskId), name = (t && t.title) || f.label || '', end = st.flow || st.phase === 'done' ? 0 : Math.round((Date.now() + st.left) / 1000) * 1000;
    o = st.phase === 'break' ? { title: 'Break', text: 'Back to it at ' + hhmm(end), end, url: 'vasek://focus', promote: true }
      : st.phase === 'done' ? { title: 'Break over', text: 'Tap to start the next round', url: 'vasek://focus' }
      : { title: name ? 'Focus · ' + name : 'Focus session running', text: st.flow ? 'Flow mode: no timer, stop when you’re ready' : 'Break at ' + hhmm(end), end, since: st.flow ? f.startedAt : 0, url: 'vasek://focus', promote: true, own: !!name };
  }
  const sig = o ? JSON.stringify(Object.assign({}, o, { end: Math.round((o.end || 0) / 10000) })) : '';
  if (sig === KEEP) return; KEEP = sig;
  nat('keepAwake', o ? Object.assign({ on: true }, o, { title: o.own ? (RUON ? o.title.replace(/^Focus · /, 'Фокус · ') : o.title) : trS(o.title), text: trS(o.text) }) : { on: false }).catch(() => {});
}
/* ---------- the phone's Back button ----------
   Closes whatever is open first (a sheet, the add box, the night screen), then goes back to the page you came from,
   then to Home. On Home it asks for a second press before leaving, so one stray press doesn't close Dingus. */
var NAVH = [], NAVLAST = null, NAVBACK = false, BACKT = 0;
function navKey() { return S.view === 'life' ? 'life:' + (S.life || '') : S.view; }
function navNote() { // render calls this: remember the page you were on whenever the page changes
  const k = navKey();
  if (NAVLAST === null || k === NAVLAST) { NAVLAST = k; return; }
  if (k === 'home') NAVH = []; // Home is where Back ends up anyway
  else if (!NAVBACK) {
    const i = NAVH.indexOf(k); if (i >= 0) NAVH.length = i; // back on a page from earlier: forget the loop in between
    if (NAVLAST !== 'home') NAVH.push(NAVLAST);
    if (NAVH.length > 30) NAVH.shift();
  }
  NAVLAST = k;
}
function navTo(k) {
  NAVBACK = true;
  try {
    if (k === 'home') tabGo('home');
    else if (k.startsWith('life:')) lifeGo(k.slice(5) || null);
    else { if (isCal(k)) setCalv(k); S.view = k; render(); }
  } finally { NAVBACK = false; }
}
function dingusBack() { // returns 'exit' when there is nothing left to go back to (the app then goes to the background)
  if (document.querySelector('#boot:not(.gone)')) return 'ok'; // the start-up screen is still playing
  if (extraBack()) return 'ok'; // the growing-up moment, an open swipe, the food scanner
  if (S.sheet) { closeSheet(); return 'ok'; }
  if (S.night) { S.night = false; render(); return 'ok'; }
  if (S.adding || S.addCtx) { closeAdd(); return 'ok'; }
  if (S.zen) { S.zen = false; document.body.classList.remove('zen'); render(); return 'ok'; }
  if (S.hAdd) { S.hAdd = false; render(); return 'ok'; }
  while (NAVH.length) { const k = NAVH.pop(); if (k !== navKey()) { navTo(k); return 'ok'; } }
  if (S.view === 'life' && S.life) { navTo('life:'); return 'ok'; }
  if (S.view !== 'home') { navTo('home'); return 'ok'; }
  if (Date.now() - BACKT < 2500) { BACKT = 0; return 'exit'; }
  BACKT = Date.now(); toast('Press Back again to close Dingus'); return 'ok';
}
function backButton() { if (dingusBack() === 'exit') natApp('minimizeApp').catch(() => {}); } // phone apps from before build 12
window.dingusBack = dingusBack; // the phone app (build 12 on) asks this directly, so Back works even while the page is busy
let LURL = '', LURLT = 0;
function handleUrl(url) { // vasek://woke (after an alarm), vasek://sleepnow (lights-out reminder), vasek://alarm or vasek://sleep
  if (!url || !/^vasek:/i.test(url)) return;
  if (url === LURL && Date.now() - LURLT < 5000) return; // the same link can arrive twice when the app starts
  LURL = url; LURLT = Date.now();
  const what = url.replace(/^vasek:\/*/i, '').split(/[/?#]/)[0].toLowerCase();
  if (what === 'woke') { nativeEvents().then(() => { lifeGo('sleep'); openCheckin(S.chkDue || todayStr()); }); return; }
  if (what === 'sleepnow') { lifeGo('sleep'); openGoSleep(); return; }
  if (what === 'alarm' || what === 'sleep') lifeGo('sleep');
  if (what === 'money') { lifeGo('money'); bankSync(); }
  if (what === 'spend') { lifeGo('money', true); setTimeout(() => openSpend(), 250); }
  if (what === 'gym') lifeGo('gym');
  if (what === 'focus') go('focus');
  if (what === 'newalarm') { lifeGo('sleep'); setTimeout(() => openAlarm(null), 250); }
  if (what === 'add') { tabGo('home'); setTimeout(() => { const b = document.querySelector('.tabs [data-act=plus]'); if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); }, 300); }
}
function sleepStart() { // called once when Dingus starts
  if (!NATIVE) return;
  try {
    Capacitor.addListener('App', 'backButton', () => backButton());
    Capacitor.addListener('App', 'appUrlOpen', e => handleUrl(e && e.url));
    Capacitor.addListener('App', 'resume', () => { nativeEvents(); alarmSync(); refreshPerm(); bankSync(); calRefresh(false); if (natHas('restAlert') && !RSIG) nat('restAlert', { at: 0 }).catch(() => {}); render(); });
    setTimeout(bankSync, 2500); setTimeout(refreshPerm, 600);
    natApp('getLaunchUrl').then(r => r && r.url && setTimeout(() => handleUrl(r.url), 1200)).catch(() => {});
  } catch (e) { console.warn('Dingus app hooks', e); }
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
    case 'al-task': A.stop = 'chal'; A.task = v; renderSheet(); break;
    case 'al-lvl': A.lvl = v; renderSheet(); break;
    case 'al-chk': A.chk = +v; renderSheet(); break;
    case 'al-sound': if (!NATIVE) { toast('Choose a sound in the Dingus app on your phone'); break; }
      nat('pickSound', { uri: A.snd || '' }).then(r => { if (r && r.uri !== undefined && S.aed) { S.aed.snd = r.uri || ''; S.aed.sndName = r.uri ? r.name || 'Phone sound' : ''; renderSheet(); } }).catch(() => {}); break;
    case 'al-sound-reset': A.snd = ''; A.sndName = ''; renderSheet(); break;
    case 'al-save': { if (!/^\d\d:\d\d$/.test(A.t || '')) { toast('Pick a time'); break; } A.on = true; saveAlarm(A); S.aed = null; closeSheet(); break; }
    case 'al-del': { const id = A.id, old = S.sleep.alarms[id]; saveSleep({ alarms: { [id]: null } }); S.aed = null; closeSheet(); toast('Alarm deleted', () => saveSleep({ alarms: { [id]: old } })); break; }
    case 'al-test': { const a = Object.assign({}, A, { label: A.label || 'Test alarm' }); nat('testRing', { inSeconds: 8, alarm: { id: 'test', label: a.label, snd: a.snd || '', vib: a.vib !== false, ramp: false, snz: a.snz ?? 10, snzMax: a.snzMax ?? 3, chk: 0, ru: RUON ? 1 : 0, ...stopForPhone(Object.assign({}, a, { on: true })) } })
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
    case 'ck-more': C.more = true; renderSheet(); break;
    case 'ck-usual': { const U = usualTimes(); if (U) { C.bed = U.bed; C.wake = U.wake; renderSheet(); } break; }
    case 'ck-del': { const d = C.d, old = S.sleep.nights[d]; saveSleep({ nights: { [d]: null } }); S.chk = null; closeSheet(); toast('Night deleted', () => saveSleep({ nights: { [d]: old } })); break; }
    case 'al-hear': melodyPlay(); break;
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
  if (id === 'nt-on') { try { localStorage.setItem('vasek.bedon', t.checked ? '1' : '0'); } catch (_) {} render(); wakeSync(); return true; }
  if (id === 'sl-remw') { setSleep({ remWind: t.checked }); remindSync(); return true; }
  if (id === 'sl-reml') { setSleep({ remLights: t.checked }); remindSync(); return true; }
  if (id === 'sl-remc') { setSleep({ remCaf: t.checked }); remindSync(); return true; }
  return false;
}
function sleepSheet(k) {
  return k === 'alarm' ? alarmHTML() : k === 'slchk' ? checkinHTML() : k === 'gosleep' ? goSleepHTML() : k === 'cantsleep' ? cantSleepHTML() : k === 'sldiary' ? sleepLogHTML()
    : k === 'brain' ? `<div class="sh-h"><h2 id="shTitle">Tomorrow’s list</h2>${xBtn}</div><p class="sub">Write down whatever’s on your mind, one thing per line. It goes on tomorrow’s list, so you can let go of it for tonight.</p><textarea id="bd-todo" class="tin" rows="6" placeholder="e.g. email tutor about the essay"></textarea><div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="bd-save">Add to tomorrow</button></div>` : null;
}

startApp();

}
