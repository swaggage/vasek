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
  const fromMin = n => { n = (n % 1440 + 1440) % 1440; return pad(Math.floor(n / 60)) + ':' + pad(n % 60); }; // -30 is 23:30 the evening before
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
if (typeof module !== 'undefined') module.exports = V;
