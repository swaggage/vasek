/* =====================================================================================================
   THE WEEKLY POSTCARD: this week as a picture to keep or send, opened from Review
   Drawn on a canvas on this device from what's already loaded. Nothing is asked for, sent or saved, and the letters are ones the page
   already has. "Hide money" is on every time it opens, and then the amount is never handed to the canvas at all.
   What's switched off, locked or empty is simply left out. The song comes from your own history (hobby.js) and only while the Music
   card is on. It never comes from Spotify's web service, whose rules don't allow counting its songs or keeping them (docs/integrations-wave2.md).
   ===================================================================================================== */
const WPC = { hide: true, cv: null, n: 0 }, WPCW = 1500, WPCH = 1000, WPCI = '#33211A', WPCC = '#FFF3D6', WPCM = '#6B5140';
const WPCS = { dawn: ['Dawn', 'Рассвет'], day: ['Daytime', 'День'], dusk: ['Dusk', 'Закат'], night: ['Night', 'Ночь'] };
function wpcData() {
  const td = todayStr(), mon = V.mondayOf(td), sun = V.addDays(mon, 6), A = weekNums(mon, td), F = [], D = Array.from({ length: 7 }, (_, i) => V.addDays(mon, i)).filter(d => d <= td);
  const st = D.map(d => S.steps[d]).filter(Boolean).reduce((a, x) => a + x.count, 0), s = sunToday(), k = dialSky(nowMin(), s), N = wxNow(), now = N.next && N.next[0], wx = now ? WX.kind(now.w) : '';
  if (st) F.push([nfmt(st), T2(st === 1 ? 'step' : 'steps', ruN(st, 'шаг', 'шага', 'шагов'))]);
  if (areaOn('gym') && A.w) F.push(A.pr ? [String(A.pr), T2(A.pr === 1 ? 'gym record' : 'gym records', ruN(A.pr, 'рекорд в зале', 'рекорда в зале', 'рекордов в зале'))] : [String(A.w), T2(A.w === 1 ? 'workout' : 'workouts', ruN(A.w, 'тренировка', 'тренировки', 'тренировок'))]);
  if (A.f) F.push([hm(Math.round(A.f)), T2('of focus', 'фокуса')]);
  if (A.t && F.length < 3) F.push([String(A.t), T2(A.t === 1 ? 'task done' : 'tasks done', ruN(A.t, 'дело сделано', 'дела сделано', 'дел сделано'))]);
  if (!WPC.hide && wpcCan()) F.push([gbp(A.m, true), T2('spent', 'потрачено')]);
  const own = swOn() && (hbOn('lb') || hbOn('sp')) ? HB.songs(hbMusic().filter(x => { const d = hbDay(x.t); return d >= mon && d <= td; }), 1)[0] : null;
  return { F, k, wx, up: sunUp(nowMin(), s), sky: T2(...WPCS[k]) + (wx ? ', ' + T2(...WXK[wx]).toLowerCase() : ''), week: isoWeek(mon), dates: T2(`${V.ddmm(mon)} to ${V.ddmm(sun)}/${sun.slice(0, 4)}`, `${V.ddmm(mon)} – ${V.ddmm(sun)}/${sun.slice(0, 4)}`), song: own ? own.n + (own.a ? ', ' + own.a : '') : '' };
}
const wpcCan = () => areaOn('money') && !mHid(); // is there an amount this device may show?

/* ---------- the picture, from the same paper as Home ---------- */
const wpcSvg = (w, h, vb, body) => new Promise((ok, no) => { // given to the browser as a picture of its own, so nothing on the page can leak into it
  const u = URL.createObjectURL(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb}">${body}</svg>`], { type: 'image/svg+xml' })), i = new Image();
  i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error('postcard picture')); }; i.src = u;
});
function wpcScene(d) { // half the size it's shown at
  const w = 708, h = 298, P = SVDAY[d.k], dull = ['cloud', 'rain', 'ice', 'storm', 'snow', 'fog'].includes(d.wx), wet = ['rain', 'ice', 'storm'].includes(d.wx), x0 = d.up ? w * .56 : w * .5;
  let b = `<defs>${svSky(...P.slice(0, 4))}</defs><rect width="${w}" height="${h}" fill="url(#svsky)"/>`;
  if (d.k === 'night' && !dull) b += `<g fill="#fff" opacity=".65">${Array.from({ length: 34 }, (_, i) => `<circle cx="${(i * 197 + 31) % w}" cy="${(i * 71 + 9) % 150}" r="${i % 4 ? .8 : 1.5}"/>`).join('')}</g>`;
  b += d.up ? `<circle cx="${x0}" cy="116" r="52" fill="#FFE3A4" opacity=".3"/><circle cx="${x0}" cy="116" r="36" fill="#FFE7B0"/>` : svMoon(x0, 104, 26);
  const cloud = (x, y, s, o) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-46 14L-40-2-24-6-14-20 8-22 20-10 38-8 48 14Z" transform="translate(1 4)" fill="#070A14" opacity=".2"/><path d="M-46 14L-40-2-24-6-14-20 8-22 20-10 38-8 48 14Z" fill="${dull ? '#C9D3D8' : '#FFF6E6'}" opacity="${o}"/></g>`;
  if (dull || d.wx === 'part') b += cloud(x0 + 44, 116, .95, .97) + (dull ? cloud(x0 - 62, 130, 1.1, .95) + cloud(556, 136, .8, .9) + cloud(120, 136, .85, .9) : cloud(140, 134, .7, .85));
  const g1 = x => h * .57 + 15 * Math.sin(x / 83) + 8 * Math.sin(x / 31), g2 = x => h * .66 + 15 * Math.sin(x / 97 + 2) + 7 * Math.sin(x / 27), g3 = x => h * .74 + 12 * Math.sin(x / 71 + 4) - 5 * Math.sin(x / 23), g4 = x => h * .9 - 16 * Math.sin(x / 226 + .4) + 3 * Math.sin(x / 37);
  b += svLay(w, h, svCut(w, g1, 34), P[4], 0) + svLay(w, h, svCut(w, g2, 27), P[5], 1, svTree(92, g2(92) + 6, .62, P[5]) + svTree(560, g2(560) + 6, .54, P[5])) + svLay(w, h, svCut(w, g3, 23), P[6], 2, svTree(640, g3(640) + 8, 1.05, P[6])) +
    svLay(w, h, svCut(w, g4, 21), '#1D4038', 3, svCat(262, g4(262) + 3, 1.15) + svLion(372, g4(372) + 3, 1.15));
  if (wet) b += `<g stroke="#CFE6F2" stroke-width="1.300" stroke-linecap="round">${Array.from({ length: 90 }, (_, i) => `<path d="M${(i * 197 + 31) % w} ${(i * i * 37 + i * 113 + 9) % h}l-3 13" opacity="${.35 + i % 5 * .1}"/>`).join('')}</g>`;
  if (d.wx === 'snow') b += `<g fill="#fff">${Array.from({ length: 80 }, (_, i) => `<circle cx="${(i * 197 + 31) % w}" cy="${(i * i * 37 + i * 113 + 9) % h}" r="${1 + i % 3 * .6}" opacity=".85"/>`).join('')}</g>`;
  if (d.wx === 'fog') b += [150, 196, 236].map((y, i) => `<rect x="-10" y="${y}" width="${w + 20}" height="26" rx="13" fill="#EDF1EC" opacity="${.2 + i * .06}"/>`).join('');
  return b;
}
function wpcFont(name, w, txt, back) { // only letters that have already arrived: asking for others would go out to the internet
  try { return [...document.fonts].some(f => f.family.replace(/["']/g, '') === name) && document.fonts.check(`${w} 40px "${name}"`, txt) ? `"${name}",${back}` : back; } catch (_) { return back; }
}
async function wpcMake(d) {
  const c = document.createElement('canvas'), M = 42, PW = WPCW - M * 2, PH = 596; c.width = WPCW; c.height = WPCH;
  const [pic, face] = await Promise.all([wpcSvg(PW, PH, '0 0 708 298', wpcScene(d)), wpcSvg(150, 162, '-9 -88 66 71', svLion(0, 0, 1))]), x = c.getContext('2d');
  const title = T2('A week in the savanna', 'Неделя в саванне'), small = `${T2('Week', 'Неделя')} ${d.week}, ${d.dates}`, played = T2('Most played', 'Чаще всего играло'), all = title + small + played + d.sky + d.song + d.F.flat().join('') + 'Dingus';
  const big = wpcFont('Piazzolla', 800, all, 'Georgia,"Noto Serif","Times New Roman",serif'), sans = wpcFont('Golos Text', 600, all, 'system-ui,"Segoe UI",Roboto,"Noto Sans",sans-serif');
  const fit = (s, w, fam, z, max) => { do x.font = `${w} ${z}px ${fam}`; while (x.measureText(s).width > max && --z > 20); if (x.measureText(s).width > max) { while (s && x.measureText(s + '…').width > max) s = s.slice(0, -1); s += '…'; } return s; };
  const snip = (l, t, r, b) => { let q = 41; const R = () => ((q = q * 16807 % 2147483647) / 2147483647 - .5) * 5; x.beginPath(); x.moveTo(l, t); for (const [a, e, f, g] of [[l, t, r, t], [r, t, r, b], [r, b, l, b], [l, b, l, t]]) { const n = Math.round(Math.hypot(f - a, g - e) / 46); for (let i = 1; i <= n; i++) x.lineTo(a + (f - a) * i / n + R(), e + (g - e) * i / n + R()); } x.closePath(); };
  x.fillStyle = WPCC; x.fillRect(0, 0, WPCW, WPCH); x.save(); snip(M, M, WPCW - M, M + PH); x.clip(); x.drawImage(pic, M, M);
  x.shadowColor = 'rgba(20,8,4,.6)'; x.shadowBlur = 16; x.shadowOffsetX = 3; x.shadowOffsetY = 6; x.lineWidth = 10; x.strokeStyle = WPCC; snip(M - 5, M - 5, WPCW - M + 5, M + PH + 5); x.stroke(); x.restore();
  x.fillStyle = '#F8F0DC'; x.save(); x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 6; x.shadowOffsetY = 3; const t = fit(title, 850, big, 80, 850); x.fillText(t, M + 40, M + 104); x.font = `600 28px ${sans}`; x.fillText(small, M + 44, M + 154); x.fillText(d.sky, M + 44, M + 194); x.restore();
  // the stamp: Dingus the lion, with a cut edge, and a postmark with the week's number across its corner
  x.save(); x.translate(WPCW - M - 142, M + 146); x.rotate(.05); x.shadowColor = 'rgba(20,8,4,.5)'; x.shadowBlur = 9; x.shadowOffsetX = 2; x.shadowOffsetY = 5; x.fillStyle = WPCC; x.beginPath(); const sw = 95, sh = 107, r = 7;
  for (let i = 0; i < 12; i++) { x.moveTo(-sw + 16 * i + 8 + r, -sh); x.arc(-sw + 16 * i + 8, -sh, r, 0, 7); x.moveTo(-sw + 16 * i + 8 + r, sh); x.arc(-sw + 16 * i + 8, sh, r, 0, 7); } for (let i = 0; i < 13; i++) { const y = -sh + 16.460 * i + 8; x.moveTo(-sw + r, y); x.arc(-sw, y, r, 0, 7); x.moveTo(sw + r, y); x.arc(sw, y, r, 0, 7); }
  x.rect(-sw, -sh, sw * 2, sh * 2); x.fill(); x.shadowColor = 'transparent'; x.fillStyle = '#C4546F'; x.fillRect(-79, -91, 158, 182); x.drawImage(face, -75, -84); x.restore();
  x.save(); x.globalAlpha = .9; x.strokeStyle = x.fillStyle = WPCC; const px = WPCW - M - 306, py = M + 200; x.lineWidth = 4; x.beginPath(); x.arc(px, py, 68, 0, 7); x.stroke(); x.lineWidth = 2; x.beginPath(); x.arc(px, py, 56, 0, 7); x.stroke(); x.textAlign = 'center'; x.font = `800 46px ${big}`; x.fillText(String(d.week), px, py + 6); x.font = `700 17px ${sans}`; x.fillText(T2('WEEK', 'НЕДЕЛЯ'), px, py + 32);
  x.lineWidth = 4; for (let i = 0; i < 4; i++) { x.beginPath(); for (let j = 0; j <= 26; j++) x.lineTo(px + 76 + j * 6, py - 30 + i * 20 + 5 * Math.sin(j / 2.4)); x.stroke(); } x.restore();
  // the week in a row
  const top = M + PH + 40, dash = (a, b, e, f) => { x.strokeStyle = 'rgba(51,33,26,.4)'; x.lineWidth = 3; x.setLineDash([9, 8]); x.beginPath(); x.moveTo(a, b); x.lineTo(e, f); x.stroke(); x.setLineDash([]); }, cw = (WPCW - M * 2 - 40) / Math.max(1, d.F.length);
  d.F.forEach(([v, l], i) => { const a = M + 34 + i * cw; x.fillStyle = WPCI; x.fillText(fit(v, 850, big, 74, cw - 54), a, top + 72); x.fillStyle = WPCM; x.fillText(fit(l, 600, sans, 28, cw - 54), a + 2, top + 114); if (i) dash(a - 28, top + 6, a - 28, top + 122); });
  if (!d.F.length) { x.fillStyle = WPCI; x.fillText(fit(T2('A quiet week.', 'Тихая неделя.'), 850, big, 74, WPCW - 200), M + 34, top + 86); }
  dash(M + 30, top + 158, WPCW - M - 30, top + 158); const ry = top + 226;
  if (d.song) { // with a little record
    for (const [r, f] of [[44, '#1B1A20'], [37, '#2A2832'], [31, '#1B1A20'], [25, '#2A2832'], [17, '#C9543C'], [4, WPCC]]) { x.fillStyle = f; x.beginPath(); x.arc(M + 80, ry, r, 0, 7); x.fill(); }
    x.fillStyle = WPCM; x.font = `600 25px ${sans}`; x.fillText(played, M + 146, ry - 14); x.fillStyle = WPCI; x.fillText(fit(d.song, 800, big, 40, 960), M + 146, ry + 30);
  }
  x.textAlign = 'right'; x.fillStyle = WPCM; x.font = `700 26px ${sans}`; x.fillText('Dingus', WPCW - M - 34, ry + 28); return c;
}

/* ---------- its sheet ---------- */
const wpcOpenBtn = () => `<button class="btn wide" data-act="wpc-open"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.500 6h17v12h-17zM16 9h2v2.500h-2zM7 10h5M7 14h9"/></svg>${T2('Make a postcard of this week', 'Сделать открытку этой недели')}</button>`;
async function wpcShow() { // draws it and puts it in the sheet. If something changed while it was being drawn, only the newest one counts
  const n = ++WPC.n, d = wpcData(); let c = null; try { c = await wpcMake(d); } catch (e) { oopsLog(e, 'postcard'); }
  const box = $('#wpc-pic'); if (n !== WPC.n || S.sheet !== 'postcard' || !box) return null;
  if (c) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', [T2('Postcard', 'Открытка'), d.sky, ...d.F.map(x => x.join(' ')), d.song].filter(Boolean).join(', ')); box.replaceChildren(c); } else box.textContent = T2('The postcard couldn’t be drawn. Close this and try again.', 'Не получилось нарисовать открытку. Закрой и попробуй ещё раз.');
  WPC.cv = c; const b = $('#wpc-save'); if (b) b.disabled = !c; return c;
}
function wpcHTML() {
  setTimeout(wpcShow, 0); WPC.cv = null; const lock = areaOn('money') && mHid();
  return `<div class="sh-h"><h2 id="shTitle">${T2('Weekly postcard', 'Открытка недели')}</h2>${xBtn}</div><div id="wpc-pic" class="wpc-p"></div>` +
    (areaOn('money') ? `<div class="fld"><label class="tog"><input type="checkbox" id="wpc-hide"${WPC.hide || lock ? ' checked' : ''}${lock ? ' disabled' : ''}><span class="tg"></span><span class="tl"><b>${T2('Hide money', 'Скрыть деньги')}</b><small>${lock ? T2('Money is locked, so there’s no amount on it.', '«Деньги» закрыты, поэтому суммы на открытке нет.') : T2('On every time you open this, so it’s safe to send.', 'Включено каждый раз, чтобы открытку можно было спокойно отправить.')}</small></span></label></div>` : '') +
    (NATIVE ? `<p class="note-s">${T2('The phone app can’t save pictures yet. Take a screenshot, or open Dingus on your laptop to download it.', 'Приложение на телефоне пока не умеет сохранять картинки. Сделай снимок экрана или скачай открытку на ноутбуке.')}</p><div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="close">${T2('Done', 'Готово')}</button></div>`
      : `<p class="note-s">${T2('It’s made on this device and not sent anywhere.', 'Открытка создаётся на этом устройстве и никуда не отправляется.')}</p><div class="sh-f"><span class="sp"></span><button class="btn pri" id="wpc-save" data-act="wpc-save" disabled>${T2('Download picture', 'Скачать картинку')}</button></div>`);
}
async function wpcSave() {
  const c = WPC.cv; if (!c || NATIVE) return; const blob = await new Promise(y => c.toBlob(y, 'image/png')), name = `dingus-${V.mondayOf(todayStr())}.png`;
  try { if (!blob || !store.dl) throw new Error('no download'); await store.dl.save({ filename: name, data: blob }); toast(T2('Postcard downloaded', 'Открытка скачана')); }
  catch (e) { if (e && e.code === 'declined') return; toast(T2('Couldn’t download it. Try again in a moment.', 'Не получилось скачать. Попробуй ещё раз чуть позже.')); }
}
function wpcAct(act) { if (act === 'wpc-open') { WPC.hide = true; openSheet('postcard'); } else wpcSave(); }
function wpcChange(t) { if (t.id !== 'wpc-hide') return false; WPC.hide = t.checked; WPC.cv = null; const b = $('#wpc-save'); if (b) b.disabled = true; wpcShow(); return true; }
