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
  h += `<div class="dl-p"><h3>Any time${any.length + ev.length ? `<span class="n">${any.length + ev.length}</span>` : ''}</h3>` + ev.map(extRow).join('') +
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
    case 'f-colmore': if (F) { F.colMore = !F.colMore; renderSheet(); } break;
    case 'f-emomore': if (F) { F.emoMore = !F.emoMore; renderSheet(); if (F.emoMore) setTimeout(() => { const el = $('#f-emoji'); if (el && !isTouch) el.focus(); }, 60); } break;
    default: return false;
  }
  return true;
}
function delight3Input(e) {
  const t = e.target;
  if (t.id === 'f-emoji' && F) { const g = firstEmoji(t.value); if (g) { F.icon = 'e:' + g; const b = document.querySelector('.emo-b .emo'); if (b) b.textContent = g; } return true; }
  return false;
}
function delight3Change(e) {
  const t = e.target;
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
