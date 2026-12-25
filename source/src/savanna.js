/* =====================================================================================================
   PAPER SAVANNA: the landscapes, the front sheet on Home, the watch dial, and Settings, Look
   ===================================================================================================== */
var SVT = ''; // the colour at the very top of the page now (var: app.js asks before this line runs)
function svTop() { return SVT || svTopOf('day'); }
function svTopOf(l) { return l === 'night' ? '#0A1030' : l === 'canyon' ? '#1F4A60' : '#16302A'; }
const svLand = () => S.view === 'life' ? (S.life === 'sleep' ? 'night' : S.life === 'money' || S.life === 'shop' ? 'canyon' : 'day') : 'day';
var SVSEEN = {}; // each landscape's layers rise the first time you see it, then it's simply there
function svGround() { // which ground the page stands on. Every colour hangs from it, so it's set between the new page going in and the first time anything is measured: any other moment works them all out twice
  const r = document.documentElement, l = svLand(); if (svOn() && r.dataset.land !== l) r.dataset.land = l;
}
function svDress(arrived) { // called when a page has been drawn: the strip at the top takes the colour of the sky under it
  xryDrawn(); if (!svOn()) return; svGround();
  const c = $('#main .sv-scene'), t = c ? c.dataset.top : svTopOf(svLand()); if (SVT !== t) { SVT = t; for (const e of document.querySelectorAll('.top,#note,.qa')) e.style.setProperty('--top', t); } barTint();
  if (c && arrived && !SVSEEN[c.dataset.sv] && !reduceMo() && !document.hidden) { SVSEEN[c.dataset.sv] = 1; const left = (window.BOOTEND || 0) - Date.now(); c.style.setProperty('--sd', Math.max(0, left > 0 && left < 9000 ? left - 250 : 0) + 'ms'); c.classList.add('intro'); }
}
function lookSync() { const was = svOn(); applyLook(S.settings.look || 'savanna'); if (was !== svOn()) scheduleRender(); } // the choice made on your other device
function lookFld() {
  const now = svOn() ? 'savanna' : 'today';
  return `<div class="fld"><span class="lb">${T2('Look', 'Оформление')}</span><div class="themes looks">` + [['savanna', T2('Paper savanna', 'Бумажная саванна'), '#26385C', '#FFB25E'], ['today', T2('The look before', 'Прежний вид'), '#2B111C', '#FFC23D']]
    .map(([k, n, bg, ac]) => `<button class="thm" data-act="look" data-v="${k}" aria-pressed="${now === k}" style="--tbg:${bg};--tac:${ac}"><i></i>${n}</button>`).join('') +
    `</div><p class="note-s">${svOn() ? T2('Switch back whenever you like. Nothing you saved changes.', 'Вернуться можно в любой момент. Твои данные не меняются.') : T2('Its five colours are just below.', 'Пять его цветов — чуть ниже.')}</p></div>`;
}
function lookPick(v) { S.settings.look = v; applyLook(v); saveSettings(); render(); renderSheet(); }

/* ---------- cutting paper ----------
   A layer is a filled shape, a lighter rim where the light catches the cut, and six faint wide lines behind it for the
   shadow it throws on the layer behind. No filters: a filter this wide is slow to draw on a phone. */
const n1 = v => v.toFixed(1), svRise = k => `class="pp" style="--y:${26 + k * 24}px;--k:${k}"`;
function svLay(w, h, d, c, k, extra = '') {
  return `<g ${svRise(k)}><g fill="none" stroke="#070A14" stroke-opacity=".052" transform="translate(0 -1)"><path d="${d}" stroke-width="26"/><path d="${d}" stroke-width="21"/><path d="${d}" stroke-width="16"/><path d="${d}" stroke-width="11.500"/><path d="${d}" stroke-width="7.500"/><path d="${d}" stroke-width="4"/></g>` +
    `<path d="${d}L${w + 20} ${h + 90}L-20 ${h + 90}Z" fill="${c}"/><path d="${d}" fill="none" stroke="#fff" stroke-opacity=".17" stroke-width="1.500"/>${extra}</g>`;
}
function svCut(w, f, step) { let d = ''; for (let x = -20; ; x += step) { const e = Math.min(x, w + 20); d += (d ? 'L' : 'M') + n1(e) + ' ' + n1(f(e)); if (e === w + 20) return d; } } // straight snips, like scissors
const svTree = (x, y, s, c) => `<g transform="translate(${n1(x)} ${n1(y)}) scale(${s})" fill="${c}"><path d="M-3 4L-2-26-15-44-12-46 0-32 9-48 12-46 4-26 5 4Z"/><path d="M-40-44L-33-53-12-60 14-60 35-54 42-45 20-41-14-40Z"/><path d="M-22-60L-10-68 12-69 24-61Z"/></g>`;
// The two of them, cut out of card and walking. The cat wears your companion's own colours
const svLion = (x, y, s) => `<g transform="translate(${n1(x)} ${n1(y)}) scale(${s})"><path d="M-40-26Q-58-34-56-52" fill="none" stroke="#D98B3C" stroke-width="4.500" stroke-linecap="round"/><path d="M-61-51l4-11 7 7-3 9z" fill="#7B3F1B"/><path d="M-42-34Q-40-46-22-46L12-48 22-22 18-20 19 0H9L6-17-19-16-21 0H-31L-30-17Q-43-22-42-34Z" fill="#E9A650"/><path d="M-6-17L-3 0H-13L-14-16ZM27-16L31 0H21L15-18Z" fill="#CF8A3A"/><path d="M24-82L38-78 48-66 50-51 44-36 31-26 14-26 3-35-1-50 3-66 12-78Z" fill="#8E4A20"/><path d="M27-75L38-68 42-54 38-41 27-34 15-38 9-50 12-65Z" fill="#B4642C"/><path d="M16-60L31-64 42-56 43-46 32-39 20-41 14-49Z" fill="#F0B25C"/><path d="M34-52L47-50 47-44 37-41 30-45Z" fill="#FFE3BC"/><path d="M43-52L49-51 46-47Z" fill="#5A2A1C"/><path d="M39-42l3 7 4-6z" fill="#F28C9A"/><circle cx="33" cy="-56" r="2.300" fill="#3A1E16"/><circle cx="17" cy="-68" r="5" fill="#E9A650"/></g>`;
function svCat(x, y, s) {
  const [, c, st, belly] = petBeast().fur, leg = `color-mix(in srgb,${c} 70%,${st})`;
  return `<g transform="translate(${n1(x)} ${n1(y)}) scale(${s})"><path d="M-20-16Q-34-24-27-42" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/><path d="M-23-20Q-20-31-8-30L10-30 16-14 15 0H8L6-12-10-11-12 0H-19L-19-12Q-24-14-23-20Z" fill="${c}"/><path d="M-3-12L-1 0H-8L-8-11ZM20-12L22 0H15L12-13Z" style="fill:${leg}"/><path d="M5-30L7-49 15-42 23-43 30-50 31-32 25-23 13-22Z" fill="${c}"/><path d="M-9-30l3 7M-1-30l2 7M16-42l1 5M21-43v5" stroke="${st}" stroke-width="2.400" stroke-linecap="round"/><path d="M17-30L29-31 26-25 18-24Z" fill="${belly}"/><circle cx="15" cy="-33" r="1.900" fill="#3A1E16"/><circle cx="25" cy="-34" r="1.900" fill="#3A1E16"/></g>`;
}
const svNap = (x, y, w) => `<g transform="translate(${n1(x)} ${n1(y)})">${napSVG().replace('<svg ', `<svg width="${w}" height="${n1(w * .64)}" `)}</g>`;
const svMoon = (x, y, R) => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${R * 1.45}" fill="#FFF0C4" opacity=".1"/><circle cx="${n1(x)}" cy="${n1(y)}" r="${R}" fill="#FFF0C4"/>` + [[-.34, -.26, .2], [.28, .3, .26], [.36, -.34, .11]].map(([a, b, c]) => `<circle cx="${n1(x + a * R)}" cy="${n1(y + b * R)}" r="${n1(c * R)}" fill="#EBD69C"/>`).join('');
const svSize = kind => { const wide = isWide(), w = Math.max(300, wide ? innerWidth - 96 : innerWidth); return { wide, w, h: wide ? Math.round(Math.max(270, Math.min(430, innerHeight * .46))) : kind === 'home' ? 316 : 292 }; };
const svFlag = (x, y, h, txt, cls = '', k = 0) => `<span class="sv-flag${cls}" style="left:${n1(x)}px;top:${n1(y)}px;--h:${Math.round(h - k)}px${k ? `;padding-bottom:${Math.round(k)}px` : ''}"><b class="num">${txt}</b></span>`;
const svPic = (kind, z, defs, body, over, say, sky) => `<div class="sv-scene s-${kind}" data-sv="${kind}" data-top="${sky}" style="height:${z.h}px" role="img" aria-label="${esc(say)}"><svg viewBox="0 0 ${z.w} ${z.h}" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>${defs}</defs><rect width="${z.w}" height="${z.h}" fill="url(#svsky)"/>${body}</svg><span class="sv-over" aria-hidden="true">${over}</span></div>`;
const svSky = (...c) => `<linearGradient id="svsky" x2="0" y2="1">${c.map(([o, v]) => `<stop offset="${o}" stop-color="${v}"/>`).join('')}</linearGradient>`;

/* ---------- Home: the day from getting up to lights out ----------
   The front hill is the energy forecast, the flags are today's things with a time, and the lion and the cat are now. */
const SVDAY = { // the sky at the four times of day, then the three hills behind
  dawn: [[0, '#2F3F6B'], [.4, '#9A6480'], [.66, '#EE9A72'], [.84, '#FFD79A'], '#B8716A', '#7C5164', '#3B4A54'],
  day: [[0, '#235868'], [.4, '#4F9A98'], [.68, '#B7D6A9'], [.86, '#FBE3A6'], '#C9995D', '#8A8450', '#3D6149'],
  dusk: [[0, '#26385C'], [.38, '#7C5470'], [.62, '#E07F5E'], [.8, '#FFC071'], '#A65D5E', '#6B4459', '#34434E'],
  night: [[0, '#0C1733'], [.42, '#1F3157'], [.72, '#3E4D78'], [.9, '#66668F'], '#3F4A70', '#2C3A5C', '#1D3045'] };
function svHome() {
  const z = svSize('home'), { w, h, wide } = z, D = dialNow(), E = D.E, n = arcNow(E), P = SVDAY[dialSky(D.n, D.sun)], end = Math.min(E.LO, E.W + 1380), out = n < E.W || n >= end;
  const pad = wide ? 40 : 20, X = m => pad + (m - E.W) / (end - E.W) * (w - pad * 2), M = x => E.W + (x - pad) / (w - pad * 2) * (end - E.W);
  const base = h - (wide ? 104 : 70), amp = wide ? 112 : 84, Y = m => base - amp * clamp01(energyAt(E, Math.max(E.W, Math.min(end, m)))), ridge = x => Y(M(x)), a = i => P[4 + i];
  let b = '';
  if (sunUp(D.n, D.sun)) { // the sun crosses the sky at its own pace, from sunrise on the left to sunset on the right
    const s = D.sun, f = s && s.rise != null ? clamp01((D.n - s.rise) / (s.set - s.rise)) : .5, x = w * (.12 + .76 * f), y = h * (.56 - .4 * Math.sin(Math.PI * f)), R = wide ? 52 : 36;
    b += `<circle cx="${n1(x)}" cy="${n1(y)}" r="${R * 1.45}" fill="#FFE3A4" opacity=".3"/><circle cx="${n1(x)}" cy="${n1(y)}" r="${R}" fill="#FFE7B0"/>`;
  } else {
    const s = D.sun, long = s && s.rise != null ? dlLen(s.set, s.rise) : 720, f = s && s.rise != null ? clamp01(dlLen(s.set, D.n) / long) : .5;
    if (P === SVDAY.night) b += `<g fill="#fff" opacity=".6">${Array.from({ length: wide ? 46 : 26 }, (_, i) => `<circle cx="${(i * 197 + 31) % Math.round(w)}" cy="${(i * 71 + 9) % Math.round(h * .5)}" r="${i % 4 ? .8 : 1.4}"/>`).join('')}</g>`;
    b += svMoon(w * (.16 + .68 * f), h * (.42 - .24 * Math.sin(Math.PI * f)), wide ? 34 : 24);
  }
  const g1 = x => h * .53 + 15 * Math.sin(x / 83) + 8 * Math.sin(x / 31), g2 = x => h * .6 + 18 * Math.sin(x / 97 + 2) + 7 * Math.sin(x / 27), g3 = x => h * .68 + 15 * Math.sin(x / 71 + 4) - 6 * Math.sin(x / 23);
  b += svLay(w, h, svCut(w, g1, 34), a(0), 0) + svLay(w, h, svCut(w, g2, 27), a(1), 1, svTree(w * .11, g2(w * .11) + 6, wide ? .8 : .52, a(1)) + svTree(w * .8, g2(w * .8) + 6, wide ? .7 : .46, a(1))) + svLay(w, h, svCut(w, g3, 23), a(2), 2, svTree(w * .93, g3(w * .93) + 8, wide ? 1.3 : .9, a(2)));
  const s = wide ? 1.05 : .7, lx = Math.max(112 * s, Math.min(w - 54 * s, X(n))), nw = wide ? 150 : 112;
  b += svLay(w, h, svCut(w, ridge, wide ? 24 : 14), '#1D4038', 3, out ? svNap(n < E.W ? pad : w - pad - nw, Math.max(ridge(n < E.W ? pad + nw / 2 : w - pad - nw / 2), 0) - nw * .56, nw) : svCat(lx - 74 * s, ridge(lx - 74 * s) + 4, s) + svLion(lx, ridge(lx) + 4, s));
  b += svLay(w, h, svCut(w, x => h - (wide ? 86 : 56) - 4 * Math.sin(x / 41), 31), 'var(--bg)', 4);
  // the flags: the next three things say when, what's done has a small tick. No flag stands across another, its pole or a face; with no room left there's only a pennant
  const T = D.marks.filter(k => k.m >= E.W - 5 && k.m <= end).sort((p, q) => p.m - q.m), R = [[w - 56, 0, w, 56]] /* the layers button */, poles = [], FH = wide ? 33 : 31, soon = T.filter(k => !k.done && k.m > n - 1440 && k.m + 60 > n).slice(0, 3);
  const zoo = out ? (n < E.W ? [pad, pad + nw] : [w - pad - nw, w - pad]) : [lx - 112 * s, lx + 56 * s], zh = out ? nw * .58 : 92 * s, F = [];
  for (const k of [...soon, ...T.filter(k => k.done).reverse(), ...T.filter(k => !k.done && !soon.includes(k))]) {
    const x = X(k.m), top = Y(k.m) + 5, says = k.done || soon.includes(k), fw = !says ? 14 : k.done ? 36 : wide ? 76 : 68, fh = says ? FH : 11;
    let flip = x + fw > w - 4, lift = 12, ok = false;
    for (const way of says ? [flip, !flip] : []) {
      const l = way ? x - fw : x, r = l + fw, over = l < zoo[1] && r > zoo[0]; if (l < 4 || r > w - 4) continue;
      for (lift = over ? (!out && r < lx - 58 * s ? 58 * s : zh) : 20; lift < h * .5 && top - lift - fh > 4; lift += 12) { const t = top - lift - fh, u = top - lift; if (!R.some(q => q[0] < r + 3 && q[2] > l - 3 && q[1] < u + 3 && q[3] > t - 3) && !R.some(q => x > q[0] - 5 && x < q[2] + 5 && q[3] > t && q[1] < top) && !poles.some(q => q[0] > l - 4 && q[0] < r + 4 && q[1] < u && q[2] > t)) { ok = true; break; } }
      if (ok) { flip = way; R.push([l, top - lift - fh, r, top - lift]); poles.push([x, top - lift, top]); break; }
    }
    const at = (x - lx) / s, back = !ok ? 0 : out ? (x > zoo[0] + 8 && x < zoo[1] - 8 ? nw * .36 : 0) : at > 0 && at < 50 ? 62 * s : at > -44 && at <= 0 ? 40 * s : at > -100 && at < -52 ? 30 * s : 0; // a pole behind the lion or the cat stops at their back
    F.push([ok ? 1 : 0, k.m, svFlag(x, top, ok ? lift : 12, !ok ? '' : k.done ? CHECK : V.fromMin(k.m), (k.done ? ' dn' : '') + (flip ? ' fl' : '') + (ok ? '' : ' sm'), back)]);
  }
  const fl = F.sort((p, q) => p[0] - q[0] || p[1] - q[1]).map(q => q[2]).join('');
  let hrs = ''; for (let m = Math.ceil((E.W + 30) / 180) * 180; m <= end - 20; m += 180) hrs += `<i style="left:${n1(X(m))}px">${V.pad(Math.floor(m / 60) % 24)}</i>`;
  const left = T.filter(k => !k.done).length, now = energyNow(E);
  return svPic('home', z, svSky(...P.slice(0, 4)), b, fl + `<span class="sv-hrs num">${hrs}</span>`, T2(`Your day as a landscape. The hill is your energy: ${now.name}. ${left} still to come with a time.`, `Твой день как пейзаж. Холм — это энергия: ${trS(now.name)}. Впереди дел со временем: ${left}.`), P[0][1]) + xryBtn(h);
}
/* The front sheet: the one thing to look at now */
function svNext() {
  const td = todayStr(), n = nowMin(), E = energyDay(), an = arcNow(E), L = itemsOn(td), open = L.filter(o => !o.done), min = o => V.toMin(o.start);
  const T = open.filter(o => o.start && min(o) + (o.dur || 30) > n).map(o => ({ m: min(o), e: min(o) + (o.dur || 0), t: o.t.title, id: o.t.id })).concat(extOn(td).filter(e => !e.all && e.e > n).map(e => ({ m: e.s, e: e.e, t: e.t, x: e.id, d: e.d }))).sort((a, b) => a.m - b.m), x = T[0];
  const wrap = (l, t, p, b, id = '') => `<section class="hc sv-next"${id ? ` data-id="${esc(id)}"` : ''}><p class="sv-l">${l}</p><h2 class="sv-t"${id ? ' translate="no"' : ''}>${t}</h2>${p ? `<p class="sv-p">${p}</p>` : ''}${b ? `<div class="row2">${b}</div>` : ''}</section>`;
  const two = (id, d) => `<button class="btn pri" data-act="sv-focus" data-v="${esc(id)}">${S.focus ? T2('See the timer', 'К таймеру') : T2('Start focus', 'Начать фокус')}</button><button class="btn" data-act="edit"${d ? ` data-date="${d}"` : ''}>${T2('Open', 'Открыть')}</button>`;
  const bed = () => wrap(T2('Past lights out', 'Время отбоя прошло'), T2('Time to sleep', 'Пора спать'), T2(`Up at ${SLP().wake}`, `Подъём в ${SLP().wake}`), `<button class="btn pri" data-act="gs-open">${T2('Going to sleep', 'Иду спать')}</button>`);
  if (an >= E.LO && areaOn('sleep') && !inBed() && !(x && x.m - n < 60)) return bed();
  if (x) {
    const l = x.m <= n ? T2(`Now, until ${V.fromMin(Math.max(x.e, x.m + 1))}`, `Сейчас, до ${V.fromMin(Math.max(x.e, x.m + 1))}`) : T2('Next, in ' + hm(x.m - n), 'Дальше, через ' + hm(x.m - n)), p = `<span class="num">${V.fromMin(x.m)}${x.e > x.m ? '–' + V.fromMin(x.e % 1440) : ''}</span>`;
    return x.x ? wrap(l, esc(x.t), p, `<button class="btn" data-act="ext-open" data-v="${esc(x.x)}" data-date="${x.d}">${T2('Open', 'Открыть')}</button>`, 'x').replace(' data-id="x"', '') : wrap(l, esc(x.t), p, two(x.id), x.id);
  }
  if (open.length) return wrap(open.length > 1 ? T2(`${open.length} left today`, `Осталось на сегодня: ${open.length}`) : T2('One left today', 'Осталось одно'), esc(open[0].t.title), '', two(open[0].t.id), open[0].t.id);
  if (L.length) return wrap(T2(`${L.length} of ${L.length} done`, `Готово ${L.length} из ${L.length}`), T2('All done for today', 'На сегодня всё'), areaOn('sleep') ? T2(`Lights out at ${V.fromMin(sleepTimes().lo)}`, `Отбой в ${V.fromMin(sleepTimes().lo)}`) : '', '');
  return wrap(T2('Today', 'Сегодня'), T2('Nothing planned', 'Планов нет'), T2('The whole hill is yours.', 'Весь холм твой.'), `<button class="btn pri" data-act="plus">${T2('Add something', 'Добавить')}</button>`);
}

function svFront(parts) { // on a laptop the numbers at a glance stand beside it
  const f = svScene(svNext), i = isWide() ? parts.findIndex(x => x[0] === 'glance') : -1; if (i < 0) return f;
  return `<div class="sv-row">${f}${parts.splice(i, 1)[0][1]}</div>`;
}

/* ---------- Sleep: the last seven nights hang from strings ----------
   A longer string is a later bedtime, a bigger star is more sleep, and the colour is how ready you were the next morning. */
function svSleep() {
  const z = svSize('sleep'), { w, h, wide } = z, L = skyNights().filter(n => n.i >= NSN - 7), B = L.map(n => n.b), lo = Math.min(...B, 1410) - 15, hi = Math.max(...B, 1500) + 15;
  const x0 = wide ? w * .42 : 28, x1 = w - (wide ? 70 : 28), X = i => x0 + (x1 - x0) * i / 6, C = { hi: '#FFD978', mid: '#C9B4FF', low: '#7CC8F5', none: '#E9ECFF' };
  const star = (x, y, r, c) => { let d = ''; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .48 : r; d += (i ? 'L' : 'M') + n1(x + q * Math.cos(a)) + ' ' + n1(y + q * Math.sin(a)); } return `<path d="${d}Z" transform="translate(1 3)" fill="#050818" opacity=".45"/><path d="${d}Z" fill="${c}"/><path d="M${n1(x)} ${n1(y - r)}L${n1(x)} ${n1(y)}L${n1(x + r * .95)} ${n1(y - r * .31)}Z" fill="#fff" opacity=".28"/>`; };
  let b = svMoon(wide ? w * .24 : w * .82, h * (wide ? .42 : .52), wide ? 48 : 34);
  b += `<g fill="#fff" opacity=".45">${Array.from({ length: wide ? 40 : 22 }, (_, i) => `<circle cx="${(i * 173 + 47) % Math.round(w)}" cy="${(i * 67 + 19) % Math.round(h * .6)}" r="${i % 5 ? .7 : 1.2}"/>`).join('')}</g>`;
  b += '<g class="sv-stars">' + L.map(n => { const i = n.i - NSN + 7, x = X(i), y = 26 + (n.b - lo) / Math.max(1, hi - lo) * h * .36, r = (wide ? 9 : 7) + 9 * clamp01((n.tst - 300) / 200); return `<path d="M${n1(x)} 0V${n1(y - r + 2)}" stroke="#C9CFF2" stroke-opacity=".5" stroke-width="1.200"/>${star(x, y, r, C[n.r ? n.r.band : 'none'])}`; }).join('') + '</g>';
  const g = x => h * .72 + 14 * Math.sin(x / 70 + 3), nw = wide ? 210 : 158, nx = wide ? w * .58 : w * .3;
  b += svLay(w, h, svCut(w, x => h * .63 + 17 * Math.sin(x / 88 + 1) + 6 * Math.sin(x / 29), 32), '#474A86', 0) + svLay(w, h, svCut(w, g, 27), '#2E3568', 1, svTree(w * .12, g(w * .12) + 8, wide ? 1.3 : .95, '#2E3568')) +
    svLay(w, h, svCut(w, x => h * .84 + 8 * Math.sin(x / 90 + 2.6), 25), '#1A2350', 2, svNap(nx, h * .85 - nw * .57, nw)) + svLay(w, h, svCut(w, x => h - (wide ? 54 : 34) + 5 * Math.sin(x / 47), 29), 'var(--bg)', 3);
  return svPic('sleep', z, svSky([0, '#0A1030'], [.6, '#2C356E'], [1, '#6A5E9E']), b, '', L.length ? T2(`Your last ${L.length} nights as stars on strings. Bedtimes from ${V.fromMin(Math.min(...B) % 1440)} to ${V.fromMin(Math.max(...B) % 1440)}.`, `Последние ночи (${L.length}) как звёзды на нитях. Отбой от ${V.fromMin(Math.min(...B) % 1440)} до ${V.fromMin(Math.max(...B) % 1440)}.`) : T2('A night sky with no nights logged yet', 'Ночное небо, пока без записанных ночей'), '#0A1030');
}

/* ---------- Money: a canyon with the river running through it ----------
   The signposts are your next payments, nearest first. The river is wide when most of what's in the bank is safe to spend. */
function svMoney() {
  const z = svSize('money'), { w, h, wide } = z, cx = w * (wide ? .6 : .54), sf = safe(), td = todayStr();
  const share = sf && sf.pay && sf.bal > 0 ? clamp01((sf.bal - sf.bills - sf.buys) / sf.bal) : .55; let k = .55 + .6 * share;
  let b = `<circle cx="${n1(cx)}" cy="${n1(h * .34)}" r="${wide ? 40 : 28}" fill="#FFE9B8"/>` + svLay(w, h, svCut(w, x => h * .45 + Math.min(1, Math.abs(x - cx) / 170) * -30 + 9 * Math.sin(x / 37), 29), '#D08E66', 0);
  b += svLay(w, h, svCut(w, x => { const d = clamp01((Math.abs(x - cx - 14) - (wide ? 74 : 44)) / (wide ? 150 : 84)); return h * .59 - h * .2 * Math.min(1, Math.floor(d * 4 + .4) / 4) + 6 * Math.sin(x / 19 + 1); }, 21), '#AE6550', 1); // stepped, like rock
  const kx = k; k *= wide ? 1.9 : 1; const a = 130 * k, tip = (wide ? 200 : 80) * kx;
  b += `<path d="M${n1(cx - 6)} ${n1(h * .575)}L${n1(cx + 14)} ${n1(h * .575)}Q${n1(cx + 20 + 42 * k)} ${n1(h * .66)} ${n1(cx + 8 * k)} ${n1(h * .73)}T${n1(cx + a)} ${h + 10}H${n1(cx - a * 1.15)}Q${n1(cx - 88 * k)} ${n1(h * .83)} ${n1(cx - 34 * k)} ${n1(h * .73)}T${n1(cx - 6)} ${n1(h * .575)}Z" fill="url(#svriv)"/><path d="M${n1(cx + 4)} ${n1(h * .64)}h18M${n1(cx - 18 * k)} ${n1(h * .735)}h${n1(26 * k)}M${n1(cx - 56 * k)} ${n1(h * .85)}h${n1(40 * k)}M${n1(cx + 28 * k)} ${n1(h * .88)}h${n1(44 * k)}" stroke="#fff" stroke-opacity=".6" stroke-width="2.400" stroke-linecap="round"/>`;
  const bank = (s, c) => { const e = cx + s * tip, j = s < 0 ? -1 : 1, q = [[.52, .02], [.8, .11], [.97, .2], [.7, .32], [.5, .5]], O = s < 0 ? 0 : w, W = Math.abs(e - O), y0 = s < 0 ? .57 : .53; let d = `M${O + j * 20} ${n1(h * y0)}`; q.forEach(([f, y]) => { d += `L${n1(O - j * W * f)} ${n1(h * (y0 + y))}`; }); d += `L${n1(O - j * W * .4)} ${h + 30}L${O + j * 20} ${h + 30}Z`;
    return `<g ${svRise(2)}><g fill="none" stroke="#070A14" transform="translate(${-j * 2} -1)"><path d="${d}" stroke-opacity=".08" stroke-width="18"/><path d="${d}" stroke-opacity=".12" stroke-width="9"/></g><path d="${d}" fill="${c}"/><path d="${d}" fill="none" stroke="#fff" stroke-opacity=".15" stroke-width="1.500"/></g>`; };
  b += bank(-1, '#6C3F45') + bank(1, '#7A4748'); const s = wide ? 1.35 : 1.05, by = h * .82;
  b += `<g transform="translate(${n1(cx - 12)} ${n1(by)}) scale(${s})">${beastSVG(petBeast(), 'sv-bc').replace('<svg ', '<svg x="-17" y="-43" width="35" height="35" ')}<path d="M-30-14L30-14 18 7H-18Z" fill="#FFF6E6"/><path d="M-30-14L0-14-6 7H-18Z" fill="#E4CFAE"/></g>` + svLion(w * (wide ? .9 : .88), h * (wide ? .575 : .565), wide ? .85 : .56).replace('scale(', 'scale(-1 1) scale(') + svLay(w, h, svCut(w, x => h - (wide ? 58 : 36) + 5 * Math.sin(x / 43), 31), 'var(--bg)', 4);
  const N = subsDue(V.addDays(td, 1), V.addDays(td, 36)).map(x => ({ d: x.d, n: x.s.n })).concat(buyList().filter(x => x.d >= td).map(x => ({ d: x.d, n: x.n }))).sort((p, q) => p.d.localeCompare(q.d)), Q = (wide ? [[.3, .82, 28], [.2, .745, 28], [.105, .675, 26], [.02, .63, 24]] : [[.18, .81, 18], [.03, .7, 18]]).slice(0, N.length);
  return svPic('money', z, svSky([0, '#1F4A60'], [.5, '#6FA3A0'], [.7, '#F3CF97']) + '<linearGradient id="svriv" x2="0" y2="1"><stop offset="0" stop-color="#CFEDE8"/><stop offset=".35" stop-color="#6CC5DA"/><stop offset="1" stop-color="#2F8DAE"/></linearGradient>', b, Q.map(([x, y, l], i) => svFlag(w * x, h * y, l, V.ddmm(N[i].d))).join(''),
    N.length ? T2(`A river through a canyon. Next payments: ${N.slice(0, Q.length).map(x => x.n + ' ' + V.ddmm(x.d)).join(', ')}.`, `Река в каньоне. Ближайшие платежи: ${N.slice(0, Q.length).map(x => x.n + ' ' + V.ddmm(x.d)).join(', ')}.`) : T2('A river through a canyon', 'Река в каньоне'), '#1F4A60');
}
/* ---------- the Day Dial's watch face ----------
   The daylight line becomes an enamel ring with the hours on it: ivory while the sun is up, dark at night. Today's things are
   small gems inside it, and a hand points at now. Every radius is the one dial.js uses, so the handles still fit. */
const WGOLD = '#D9A75F';
function svBezel(D) {
  const sun = D.sun, R = DL.SUN, w = 21, hid = [D.n, ...D.alarms.slice(0, 4).map(a => a.m)], ring = 'cx="160" cy="160" class="wf"', up = sun && sun.up, some = sun && !sun.down && !sun.up; let h = `<circle ${ring} r="${R}" stroke="${WGOLD}" stroke-width="26"/><path d="M319 152h8v16h-8z" fill="${WGOLD}"/><circle ${ring} r="${R}" stroke="${up ? '#F1E7CF' : '#14283A'}" stroke-width="${w}"/>`;
  if (some) h += `<path class="wf wf-d" d="${dlArc(sun.rise, sun.set, R)}" stroke="#F1E7CF" stroke-width="${w}"/>`;
  for (let i = 0; i < 24; i++) {
    const m = i * 60; if (hid.some(x => Math.min(dlLen(m, x), dlLen(x, m)) < 34)) continue; // the sun or an alarm stands there
    const day = up || (some && within(m, sun.rise + 14, sun.set - 14)), edge = some && !day && within(m, sun.rise - 14, sun.set + 14), [x, y] = dlPt(m, R), at = n1(x) + ' ' + n1(y), c = day ? '#14283A' : '#F1E7CF';
    h += i % 2 ? `<path d="M${dlXY(m, R - 4)}L${dlXY(m, R + 4)}" stroke="${c}" stroke-width="2"${edge ? ' opacity="0"' : ''}/>` : `${edge ? `<circle cx="${n1(x)}" cy="${n1(y)}" r="9.500" fill="#14283A"/>` : ''}<text class="wf-n" x="${n1(x)}" y="${n1(y)}" transform="rotate(${i * 15 + (i > 6 && i < 18 ? 180 : 0)} ${at})" text-anchor="middle" dominant-baseline="central" fill="${c}">${i}</text>`;
  }
  return h;
}
const svBatons = D => { let d = '', b = ''; for (let k = 0; k < 24; k++) { if (D.last && within(k * 60, D.last[0] - 20, D.last[1] + 20)) continue; if (k % 3) d += `M${dlXY(k * 60, 104)}L${dlXY(k * 60, 100)}`; else b += `M${dlXY(k * 60, 104)}L${dlXY(k * 60, 96)}`; } return `<path class="dl-ticks" d="${d}"/><path class="dl-ticks wf-b" d="${b}"/>`; };
const svGems = L => L.map(k => `<path class="wf-mk${k.done ? ' dn' : ''}" transform="rotate(${n1(k.m / 4)} 160 160)" d="M160 296l-4.500-5.500 4.500-3.500 4.500 3.500z" fill="${k.done ? '#A9D498' : k.c}"${k.done ? ' opacity=".6"' : ''}/>`).join('');
const svHand = n => `<g transform="rotate(${n1(n / 4)} 160 160)"><path d="M158.600 236L156.200 272 160 297 163.800 272 161.400 236Z" fill="#070A14" opacity=".35" transform="translate(1.500 1.500)"/><path d="M158.600 236L156.200 272 160 297 163.800 272 161.400 236Z" fill="#F8F0DC"/><path d="M156.500 268L156.200 272 160 297 163.800 272 163.500 268Z" fill="#FF7A45"/></g>`;

/* ---------- Money river, by kind: where what's in the bank goes before money next comes in ----------
   Everything to the same scale. The figures are safe()'s own, so they can't disagree with the big number. The shopping list
   is only marked inside the safe part: it isn't taken off, here or anywhere. */
function svKinds() {
  const sf = safe(); if (!sf || !sf.pay || sf.bal <= 0) return '';
  const left = sf.bal - sf.bills - sf.buys, shop = shopItems().filter(x => !x.done).reduce((a, x) => a + (x.p || 0) * (x.q || 1), 0), W = isWide() ? 300 : 178, k = (W - 54) / sf.bal, x0 = 14;
  const G = [['bills', T2('Payments', 'Платежи'), sf.bills], ['buys', T2('Planned buys', 'Планы'), sf.buys]].filter(g => g[2] > 0), step = 84, y0 = 26, yL = y0 + 34 + G.length * step, H = yL + 82, xl = y => x0 + 5 * Math.sin(y / 34);
  let y = y0 + 30, out = '', w = sf.bal, R = [], lab = [[y0 - 2, T2('In the bank', 'На счёте'), sf.bal, '']];
  for (const [c, l, p] of G) { const T = Math.max(3, Math.min(p, w) * k), a = xl(y) + w * k - 1, b = xl(y + T) + Math.max(0, w - p) * k - 1, m = Math.max(a, b) + (W - Math.max(a, b)) * .5, ly = y + T / 2 + 14, h = Math.max(3, Math.min(15, T)) / 2;
    out += `<path class="rvr-out${c === 'buys' ? ' buy' : ''}" d="M${n1(a)} ${n1(y)}C${n1(m)} ${n1(y)} ${n1(m)} ${n1(ly - h)} ${W} ${n1(ly - h)}V${n1(ly + h)}C${n1(m)} ${n1(ly + h)} ${n1(m)} ${n1(y + T)} ${n1(b)} ${n1(y + T)}Z"/>`; lab.push([ly - 20, l, -p, '']); R.push([y, T, w, Math.max(0, w - p)]); w = Math.max(0, w - p); y += step; }
  const wd = q => { let v = sf.bal; for (const [a, T, f, t] of R) if (q >= a + T) v = t; else if (q > a) v = f - (f - t) * (q - a) / T; return Math.max(0, v * k); };
  let l = '', r = ''; for (let q = 4; q <= yL + 10; q += 3) { l += (l ? 'L' : 'M') + n1(xl(q)) + ' ' + q; r = 'L' + n1(xl(q) + Math.max(left > 0 ? 3 : 0, wd(q))) + ' ' + q + r; }
  let lake = '';
  if (left > 0) { const lw = Math.max(64, left * k + 26), sw = shop ? Math.max(7, Math.min(1, shop / left) * (lw - 12)) : 0; lake = `<path d="M4 ${yL + 6}L${n1(lw * .4)} ${yL}L${n1(lw)} ${yL + 5}L${n1(lw - 3)} ${yL + 60}L${n1(lw * .55)} ${yL + 66}L6 ${yL + 61}Z" fill="var(--sage)"/>` + (sw ? `<path d="M${n1(lw - sw - 6)} ${yL + 12}H${n1(lw - 7)}V${yL + 53}H${n1(lw - sw - 6)}Z" fill="#17301C" fill-opacity=".16" stroke="#17301C" stroke-width="1.600" stroke-dasharray="4 3"/>` : ''); }
  lab.push([yL + 12, left >= 0 ? T2('Safe to spend', 'Можно тратить') : T2('Short by', 'Не хватает'), Math.abs(left), left >= 0 ? ' ok' : '']);
  return `<p class="rvr-s">${left >= 0 ? `<b class="num">${gbp(sf.perDay)}</b> ` + T2(`a day until money comes in on ${rvDay(sf.pay)}.`, `в день до поступления ${rvDay(sf.pay)}.`) : T2(`Payments before ${rvDay(sf.pay)} are more than you have.`, `Платежей до ${rvDay(sf.pay)} больше, чем денег.`)}</p>` +
    `<div class="rvr-f sv-kd" style="height:${H}px;--rw:${W}px"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path class="rvr-ok" d="${l}${r}Z"/>${out}${lake}</svg>${lab.map(([t, n, p, c]) => `<span class="rvr-b${c}" style="top:${n1(t)}px"><b>${n}</b><small class="num">${p < 0 ? '−' : ''}${gbp(Math.abs(p))}</small></span>`).join('')}</div>` +
    (shop && left > 0 ? `<p class="rvr-k"><i class="buy"></i>${T2(`Dashed: your shopping list, about ${gbp(shop)}. It isn’t taken off.`, `Пунктир: список покупок, около ${gbp(shop)}. Он не вычтен.`)}</p>` : '');
}
const svRvSeg = () => svOn() && svKinds() ? `<div class="seg rvr-g" role="group" aria-label="${T2('Show the river', 'Вид реки')}">${[['', T2('By date', 'По датам')], ['kind', T2('By kind', 'По видам')]].map(([k, l]) => `<button data-act="rv-kind" data-v="${k}" aria-pressed="${(S.rvKind || '') === k}">${l}</button>`).join('')}</div>` : '';

/* ---------- the companion's room ----------
   The window has the real sky, and the newest creatures from your focus sessions sit on the shelf. A background from the shop replaces the room. */
function svDen(big) {
  if (!svOn() || petWorn('bg')) return '';
  const w = big ? (isWide() ? 960 : 420) : 116, X = big ? (w - 420) / 2 : 0, h = big ? 218 : 112, D = { n: nowMin(), sun: sunToday() }, k = dialSky(D.n, D.sun), P = SVDAY[k], fl = h * (big ? .74 : .78), wx = big ? 46 + X * .55 : 14, wy = big ? 34 : 12, ww = big ? 92 : 40, wh = big ? 88 : 46;
  const sky = `<linearGradient id="dn${big ? 1 : 0}" x2="0" y2="1">${P.slice(0, 4).map(([o, v]) => `<stop offset="${o}" stop-color="${v}"/>`).join('')}</linearGradient>`;
  let b = `<rect width="${w}" height="${h}" fill="#6E3F49"/>` + Array.from({ length: Math.ceil(w / 34) }, (_, i) => `<path d="M${i * 34 + 8} 0V${n1(fl)}" stroke="#7B4A53" stroke-width="13"/>`).join('');
  b += `<path d="M0 ${n1(fl)}L${w * .4} ${n1(fl - 3)}L${w} ${n1(fl + 1)}V${h}H0Z" fill="#4C2A30"/><path d="M0 ${n1(fl)}L${w * .4} ${n1(fl - 3)}L${w} ${n1(fl + 1)}" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.500"/>`;
  b += `<path d="M${wx - 5} ${wy - 4}L${wx + ww + 4} ${wy - 6}L${wx + ww + 6} ${wy + wh + 5}L${wx - 4} ${wy + wh + 4}Z" fill="#F1E0C2"/><g><rect x="${wx}" y="${wy}" width="${ww}" height="${wh}" fill="url(#dn${big ? 1 : 0})"/>${sunUp(D.n, D.sun) ? `<circle cx="${wx + ww * .66}" cy="${wy + wh * .42}" r="${ww * .15}" fill="#FFE7B0"/>` : svMoon(wx + ww * .66, wy + wh * .34, ww * .12)}<path d="M${wx} ${wy + wh}V${wy + wh * .78}L${wx + ww * .35} ${wy + wh * .7}L${wx + ww * .7} ${wy + wh * .82}L${wx + ww} ${wy + wh * .74}V${wy + wh}Z" fill="${P[6]}"/></g><path d="M${wx + ww / 2} ${wy}V${wy + wh}M${wx} ${wy + wh / 2}H${wx + ww}" stroke="#F1E0C2" stroke-width="${big ? 5 : 3}"/>`;
  if (big) {
    const L = den().slice(0, X ? 7 : 3), sx = 246 + X * 1.1, sl = X ? 300 : 135; // the shelf, with a few books when nobody lives there yet
    b += `<g transform="translate(${n1(sx)} 0)"><path d="M0 98L${sl} 95L${sl + 1} 105L1 107Z" fill="#C98F5B"/><path d="M18 107v10M${sl - 17} 105v10" stroke="#8F5C3A" stroke-width="6"/>` + (L.length ? L.map((x, i) => beastSVG(beastOf(x.id)).replace('<svg ', `<svg x="${8 + i * 40}" y="59" width="38" height="39" `)).join('') : '<path d="M44 58h13v39h-13zM70 54h14v42h-14z" fill="#A9D498"/><path d="M58 65h11v32h-11z" fill="#FFB25E"/>') + '</g>';
    b += `<g transform="translate(${X} 0)${X ? ' translate(210 197) scale(1.6 1.15) translate(-210 -197)' : ''}"><path d="M118 196L150 186 266 184 304 195 274 208 148 210Z" fill="#C4546F"/><path d="M138 196L160 190 258 189 282 195 262 202 160 204Z" fill="none" stroke="#F6C6CE" stroke-width="2" stroke-dasharray="3 7"/></g>`;
  } else b += `<path d="M14 101L30 95 90 94 104 100 88 106 28 107Z" fill="#C4546F"/>`;
  return `<span class="sv-den${big ? ' big' : ''}" aria-hidden="true"><svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMax slice"><defs>${sky}</defs>${b}</svg></span>`;
}

/* ---------- the night sky: weekdays and weekends on their own, and more about the night picked ---------- */
const nsWe = n => V.weekday(n.d) >= 6; // the nights before Saturday and Sunday
const nsIn = n => !svOn() || !S.nsf || (S.nsf === 'we') === nsWe(n);
const nsSeg = L => svOn() && L.some(nsWe) && L.some(n => !nsWe(n)) ? `<div class="seg ns-g" role="group" aria-label="${T2('Which nights', 'Какие ночи')}">${[['', T2('Every night', 'Все ночи')], ['wk', T2('Weekdays', 'Будни')], ['we', T2('Weekends', 'Выходные')]].map(([k, l]) => `<button data-act="ns-f" data-v="${k}" aria-pressed="${(S.nsf || '') === k}">${l}</button>`).join('')}</div>` : '';
function nsMore(n, med) {
  if (!svOn()) return ''; const late = Math.round((n.b - med) / 5) * 5, r = n.r, owe = r ? Math.round(r.debt / 15) * 15 : 0;
  return `<ul class="ns-m"><li><span>${T2('Asleep', 'Сон')}</span><b class="num">${hm(n.tst)}</b></li>` + (r ? `<li><span>${T2('Sleep owed that week', 'Недосып за неделю')}</span><b class="num">${owe ? hm(owe) : T2('none', 'нет')}</b></li>` : '') +
    `<li><span>${T2('Against your usual bedtime', 'Относительно обычного отбоя')}</span><b class="num">${Math.abs(late) < 10 ? T2('on time', 'вовремя') : hm(Math.abs(late)) + (late > 0 ? T2(' later', ' позже') : T2(' earlier', ' раньше'))}</b></li></ul>`;
}

const svScene = f => { try { return svOn() ? f() : ''; } catch (e) { oopsLog(e, 'savanna'); return ''; } }; // a picture that can't be drawn never takes the page with it
