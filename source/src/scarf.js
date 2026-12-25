/* =====================================================================================================
   SAINT GERALD'S SCARF (Saint Gerald is the cat, Dingus is the lion): the last 14 days, one knitted row each, 24 hours wide
   A stitch is half an hour. Sleep, your calendar, focus and the gym each have their own stitch as well as their own colour, so late
   nights and broken routines show as a crooked edge. Today is on the needles and only knitted up to now. Tap a row to open the day.
   Worked out each time from the sleep log, the calendars, the focus log and saved workouts; the card stores nothing. A focus session
   shows once its start is known: focuslog.at { id: when it started }, kept since 24/12/2026.
   ===================================================================================================== */
const SCARF = { n: 14, w: 6, h: 26 }, SCARFK = [['sleep', 'lav', 'Sleep', 'Сон'], ['cal', 'sky', 'Calendar', 'Календарь'], ['focus', 'rose', 'Focus', 'Фокус'], ['gym', 'butter', 'Gym', 'Зал']];
const focusStart = id => ((S.flog && S.flog.at) || {})[id] || (/^\d{12,}$/.test(id) ? +id : 0); // kept since this card was made; older sessions only have their minutes
function scarfData() { // [{ d, st: [48 kinds or ''], min: { kind: minutes }, now }], newest first
  const td = todayStr(), out = [], F = (S.flog && S.flog.days) || {}, W = areaOn('gym') ? workouts() : [], N = areaOn('sleep') ? kept(S.sleep.nights).map(([, n]) => n).filter(n => n.bed && n.wake > n.bed) : [], cur = areaOn('sleep') && inBed() ? S.sleep.cur.bed : 0;
  for (let i = 0; i < SCARF.n; i++) {
    const d = V.addDays(td, -i), a = atMin(d, 0), z = atMin(V.addDays(d, 1), 0), end = i ? z : Date.now(), st = Array(48).fill(''), min = {}, runs = [];
    const add = (k, s, e) => { s = Math.max(s, a); e = Math.min(e, end); if (e > s) runs.push([k, s, e]); };
    for (const n of N) add('sleep', n.bed, n.wake); if (cur) add('sleep', cur, Date.now());
    for (const e of extOn(d)) if (!e.all) add('cal', atMin(d, e.s), atMin(d, e.e));
    for (const x of [d, V.addDays(d, 1)]) for (const id in F[x] || {}) { const s = focusStart(id); if (s) add('focus', s, s + F[x][id] * 60000); } // one that ran past midnight is logged on the next day
    for (const w of W) add('gym', w.s, w.e || w.s + 36e5);
    for (const [k, s, e] of runs) { min[k] = (min[k] || 0) + (e - s) / 60000; for (let j = 0; j < 48; j++) { const x = atMin(d, j * 30); if (Math.min(e, x + 18e5) - Math.max(s, x) >= 9e5 || (k !== 'sleep' && s >= x && s < x + 18e5)) st[j] = k; } } // at least half of the stitch, or a short session where it began
    out.push({ d, st, min, now: i ? 48 : Math.ceil(nowMin() / 30) });
  }
  return out;
}
const scarfStitch = { // two small stitches on top of each other in every cell
  '': (x, y) => `M${x + 1.2} ${y + 3}L${x + 3} ${y + 8}L${x + 4.8} ${y + 3}M${x + 1.2} ${y + 13}L${x + 3} ${y + 18}L${x + 4.8} ${y + 13}`,
  sleep: (x, y) => `M${x + 1} ${y + 2.5}L${x + 3} ${y + 9}L${x + 5} ${y + 2.5}M${x + 1} ${y + 12.5}L${x + 3} ${y + 19}L${x + 5} ${y + 12.5}`,
  cal: (x, y) => `M${x + 1.2} ${y + 4}H${x + 4.8}M${x + 1.2} ${y + 8.7}H${x + 4.8}M${x + 1.2} ${y + 13.3}H${x + 4.8}M${x + 1.2} ${y + 18}H${x + 4.8}`,
  focus: (x, y) => `M${x + 3} ${y + 2.5}L${x + 5} ${y + 6}L${x + 3} ${y + 9.5}L${x + 1} ${y + 6}ZM${x + 3} ${y + 12.5}L${x + 5} ${y + 16}L${x + 3} ${y + 19.5}L${x + 1} ${y + 16}Z`,
  gym: (x, y) => `M${x + 1} ${y + 3}L${x + 5} ${y + 9}M${x + 5} ${y + 3}L${x + 1} ${y + 9}M${x + 1} ${y + 13}L${x + 5} ${y + 19}M${x + 5} ${y + 13}L${x + 1} ${y + 19}`,
};
function scarfCard() {
  const D = scarfData(), tot = {}; for (const r of D) for (const k in r.min) tot[k] = (tot[k] || 0) + r.min[k];
  const K = SCARFK.filter(([k]) => tot[k] > 0); if (!K.length) return '';
  const W = 48 * SCARF.w, H = SCARF.n * SCARF.h, P = { '': '' }, col = k => COLORS[SCARFK.find(x => x[0] === k)[1]]; let bands = '', hook = '';
  D.forEach((r, i) => { const y = i * SCARF.h; for (let j = 0; j < 48; j++) { const k = r.st[j]; if (j >= r.now) continue; P[k] = (P[k] || '') + scarfStitch[k](j * SCARF.w, y + 2);
    if (k && r.st[j - 1] !== k) { let e = j; while (e < 48 && r.st[e] === k) e++; bands += `<rect x="${j * SCARF.w}" y="${y + .5}" width="${(Math.min(e, r.now) - j) * SCARF.w}" height="${SCARF.h - 1}" rx="3" fill="${col(k)}" fill-opacity=".26"/>`; } } });
  for (let j = 0; j < D[0].now; j++) hook += `M${j * SCARF.w + 1.2} 1Q${j * SCARF.w + 3} -7 ${j * SCARF.w + 4.8} 1`; // today's stitches, looped over the needle
  const fringe = Array.from({ length: 24 }, (_, j) => `M${j * 12 + 6} ${H}q${j % 2 ? 2 : -2} 6 0 ${11 + j % 3}`).join(''), nx = Math.max(24, D[0].now * SCARF.w);
  const svg = `<svg viewBox="0 -14 ${W} ${H + 30}" aria-hidden="true"><path d="${fringe}" fill="none" stroke="var(--dim)" stroke-width="2" stroke-linecap="round"/><path d="M0 ${SCARF.h}H${W}V${H}H0ZM0 0H${nx}V${SCARF.h + 1}H0Z" fill="var(--s2)"/>${[12, 24, 36].map(j => `<path d="M${j * SCARF.w} 0V${H}" stroke="var(--line)" stroke-width="1"/>`).join('')}${bands}` +
    Object.entries(P).map(([k, d]) => `<path d="${d}" fill="${k === 'focus' ? col(k) : 'none'}" stroke="${k ? col(k) : 'var(--s3)'}" stroke-width="${k === 'cal' ? 1.8 : 1.6}" stroke-linecap="round" stroke-linejoin="round"/>`).join('') +
    `<path d="M-6 -3H${Math.min(W, nx + 40)}" stroke="#E4CFAE" stroke-width="3" stroke-linecap="round"/><circle cx="${Math.min(W - 3, nx + 40)}" cy="-3" r="4" fill="#FF7DB2"/><path d="${hook}" fill="none" stroke="var(--mut)" stroke-width="1.500"/></svg>`;
  const say = r => SCARFK.filter(([k]) => r.min[k] > 0).map(([k, , en, ru]) => T2(en, ru) + ' ' + hm(Math.max(1, Math.round(r.min[k])))).join(', ') || T2('nothing logged', 'ничего не записано');
  return `<section class="card scf"><h2 class="ch">${T2('Saint Gerald’s scarf', 'Шарф Святого Джеральда')}<span class="cn">${T2('Last 14 days', 'Последние 14 дней')}</span></h2>` +
    `<div class="scf-g"><span class="scf-cat">${beastSVG(petBeast())}</span><div class="scf-w">${svg}${D.map((r, i) => `<button data-act="scf-day" data-v="${r.d}" style="top:${((i * SCARF.h + 14) / (H + 30) * 100).toFixed(2)}%;height:${(SCARF.h / (H + 30) * 100).toFixed(2)}%" aria-label="${esc(V.fmtDay(r.d) + ': ' + say(r))}"><span class="num">${i ? V.DAY_SHORT[V.weekday(r.d)] + ' ' + +r.d.slice(8) : T2('Today', 'Сегодня')}</span></button>`).join('')}</div>` +
    `<p class="scf-x num" aria-hidden="true">${['00', '06', '12', '18', '24'].map(x => `<span>${x}</span>`).join('')}</p></div>` +
    `<ul class="scf-k">${K.map(([k, , en, ru]) => `<li><svg viewBox="0 0 18 22" aria-hidden="true"><rect width="18" height="22" rx="5" fill="${col(k)}" fill-opacity=".26"/><path d="${[0, 6, 12].map(x => scarfStitch[k](x, 0)).join('')}" fill="${k === 'focus' ? col(k) : 'none'}" stroke="${col(k)}" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round"/></svg><span>${T2(en, ru)} <b class="num">${hm(Math.round(tot[k] / 15) * 15 || 15)}</b></span></li>`).join('')}</ul>` +
    `<p class="note-s">${T2('Each row is a day and each stitch is half an hour. A straight edge means steady days. Tap a row to open it.', 'Ряд — это день, петля — полчаса. Ровный край значит, что режим ровный. Нажми на ряд, чтобы открыть день.')}</p></section>`;
}
function scarfAct(act, v) { if (act !== 'scf-day') return false; go('day', v); return true; }
