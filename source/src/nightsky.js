/* =====================================================================================================
   THE NIGHT SKY: every night of the last four weeks is a star
     height = when you went to bed (later is lower), size = hours asleep, colour = the next morning's readiness
   A steady routine makes a neat line along the dotted one, which is your usual lights out. Worked out from the sleep log each
   time and never saved. The lion and the cat watch from the hill. Tap anywhere to pick the nearest night.
   ===================================================================================================== */
const NSN = 28, NSW = 340, NSH = 200, NSC = { hi: '#FFD978', mid: '#C9B4FF', low: '#5DB9F0', none: '#E9ECFF' };
const bedMin = n => { const d = new Date(n.bed), m = d.getHours() * 60 + d.getMinutes(); return m < 720 ? m + 1440 : m; };
function skyNights() {
  const td = todayStr(), from = V.addDays(td, 1 - NSN);
  return nightList().filter(n => n.d >= from && n.d <= td && nightCalc(n)).reverse().map(n => { const c = nightCalc(n), r = readyFor(n.d); return { d: n.d, i: dayDiff(from, n.d), b: bedMin(n), bed: n.bed, tst: c.tst, r }; });
}
const nsStar = (x, y, r, c) => `<path d="M${x} ${(y - r).toFixed(1)}Q${x} ${y} ${(x + r).toFixed(1)} ${y}Q${x} ${y} ${x} ${(y + r).toFixed(1)}Q${x} ${y} ${(x - r).toFixed(1)} ${y}Q${x} ${y} ${x} ${(y - r).toFixed(1)}Z" fill="${c}"/><circle cx="${x}" cy="${y}" r="${(r * .36).toFixed(1)}" fill="${c}"/>`;
const NSHILL = '<path d="M0 200V184Q70 164 150 180T340 170V200Z" fill="#0B0E2A"/>' + // the hill, then the lion and the cat from behind, looking up
  '<g fill="#0B0E2A"><path d="M247 178q0-20 11-20t11 20z"/><circle cx="258" cy="154" r="9.500"/><circle cx="251" cy="146.500" r="3"/><circle cx="265" cy="146.500" r="3"/><path d="M247 176q-13 2-13-8" fill="none" stroke="#0B0E2A" stroke-width="2.600" stroke-linecap="round"/><circle cx="234" cy="167" r="3.200"/>' +
  '<path d="M278 177q0-15 8-15t8 15z"/><circle cx="286" cy="159" r="6"/><path d="M280.500 157l.6-8 5 3.600zM291.500 157l-.6-8-5 3.600z"/><path d="M293 175q11 1 9-10" fill="none" stroke="#0B0E2A" stroke-width="2.400" stroke-linecap="round"/></g>' +
  '<g fill="none" stroke="#F6B252" stroke-width="1" opacity=".55" stroke-linecap="round"><path d="M250 148.500a9.500 9.500 0 0 1 14-2.500"/><path d="M281.500 155a6 6 0 0 1 8-1.500" stroke="#C9B4FF"/></g>';
function nightSkyCard() {
  const L = skyNights(); if (L.length < 3) return '';
  let goal = (V.toMin(SLP().wake) - SLP().need + 2880) % 1440; if (goal < 720) goal += 1440;
  let lo = Math.min(goal, ...L.map(n => n.b)) - 25, hi = Math.max(goal, ...L.map(n => n.b)) + 25; const pad = Math.max(0, 200 - (hi - lo)) / 2; lo -= pad; hi += pad;
  const X = i => +(46 + i * (NSW - 64) / (NSN - 1)).toFixed(1), Y = b => +(16 + (b - lo) / (hi - lo) * 126).toFixed(1), R = t => +(2.6 + 5 * clamp01((t - 240) / 300)).toFixed(1);
  const step = hi - lo > 420 ? 120 : 60, hours = []; for (let h = Math.ceil(lo / step) * step; h <= hi; h += step) hours.push(h);
  const F = L.filter(nsIn), Q = F.length ? F : L; // the nights the choice above the picture leaves (Paper savanna)
  if (!Q.some(n => n.d === S.nsd)) S.nsd = Q[Q.length - 1].d;
  const k = Q.findIndex(n => n.d === S.nsd), n = Q[k], at = S.nsAt || (S.nsAt = Date.now()), grow = Date.now() - at < 1500, near = i => Q.reduce((a, b) => Math.abs(b.i - i) < Math.abs(a.i - i) ? b : a);
  const S1 = Q.map(x => x.b).sort((a, b) => a - b), med = S1[Math.floor(S1.length / 2)], close = Q.filter(x => Math.abs(x.b - med) <= 30).length, cw = (NSW - 64) / (NSN - 1);
  let link = ''; L.forEach((x, j) => { const p = L[j - 1]; if (Q.length === L.length && p && x.i - p.i === 1) link += `M${X(p.i)} ${Y(p.b)}L${X(x.i)} ${Y(x.b)}`; });
  const dust = Array.from({ length: 34 }, (_, i) => `<circle cx="${(i * 97 + 13) % 340}" cy="${(i * 53 + 7) % 160}" r="${i % 4 ? .5 : .8}"/>`).join('');
  const say = T2(`${close} of ${Q.length} bedtimes were within half an hour of ${V.fromMin(Math.round(med / 5) * 5 % 1440)}.`, `${close} из ${Q.length} раз отбой был в пределах получаса от ${V.fromMin(Math.round(med / 5) * 5 % 1440)}.`);
  return `<section class="card nsk"><h2 class="ch">${T2('Your night sky', 'Твоё ночное небо')}<span class="cn">${T2('Last 4 weeks', 'Последние 4 недели')}</span></h2>` + nsSeg(L) +
    `<div class="ns-w"><svg viewBox="0 0 ${NSW} ${NSH}" class="${grow ? 'nsg' : ''}" style="--rd:-${Date.now() - at}ms" role="img" aria-label="${esc(T2('Each star is a night. ', 'Каждая звезда — ночь. ') + say)}"><defs><linearGradient id="nsbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#12163D"/><stop offset=".7" stop-color="#2C2A66"/><stop offset="1" stop-color="#5B4487"/></linearGradient><radialGradient id="nsgl"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>` +
    `<rect width="${NSW}" height="${NSH}" fill="url(#nsbg)"/><g fill="#fff" opacity=".45">${dust}</g>${hours.map(h => `<path d="M42 ${Y(h)}H340" stroke="#fff" stroke-opacity=".09"/>`).join('')}<path d="M42 ${Y(goal)}H340" stroke="#fff" stroke-opacity=".6" stroke-width="1.200" stroke-dasharray=".1 5" stroke-linecap="round"/>${NSHILL}` +
    `<path d="${link}" fill="none" stroke="#fff" stroke-opacity=".28"/><circle cx="${X(n.i)}" cy="${Y(n.b)}" r="13" fill="none" stroke="#fff" stroke-width="1.300"/>` +
    L.map((x, j) => `<g class="nss${Q.includes(x) ? '' : ' off'}" style="--i:${j}">${R(x.tst) > 6 ? `<circle cx="${X(x.i)}" cy="${Y(x.b)}" r="${(R(x.tst) * 1.7).toFixed(1)}" fill="url(#nsgl)"/>` : ''}${nsStar(X(x.i), Y(x.b), R(x.tst), NSC[x.r ? x.r.band : 'none'])}</g>`).join('') +
    `<g class="nsh">${Array.from({ length: NSN }, (_, i) => `<rect x="${(X(i) - cw / 2).toFixed(1)}" y="0" width="${cw.toFixed(1)}" height="${NSH}" fill="transparent" data-act="ns-pick" data-v="${near(i).d}"/>`).join('')}</g></svg>` +
    hours.map(h => `<span class="ns-h num" style="top:${(Y(h) / NSH * 100).toFixed(1)}%">${V.fromMin(h % 1440)}</span>`).join('') + '</div>' +
    `<div class="ns-d"><button class="ib" data-act="ns-pick" data-v="${k ? Q[k - 1].d : ''}" aria-label="${T2('Night before', 'Предыдущая ночь')}"${k ? '' : ' disabled'}>${I.left}</button>` +
    `<button class="ns-n" data-act="ck-open" data-v="${n.d}"><b>${esc(V.DAY_SHORT[V.weekday(n.d)])} ${esc(V.ddmm(n.d))}</b><small>${T2(`Bed ${hhmm(n.bed)}, ${hm(n.tst)} asleep`, `Отбой ${hhmm(n.bed)}, сон ${hm(n.tst)}`)}</small><small>${n.r ? T2('Readiness ' + n.r.score + ' of 100', 'Готовность ' + n.r.score + ' из 100') : T2('No readiness that morning', 'Без оценки готовности')}</small></button>` +
    `<button class="ib" data-act="ns-pick" data-v="${k < Q.length - 1 ? Q[k + 1].d : ''}" aria-label="${T2('Night after', 'Следующая ночь')}"${k < Q.length - 1 ? '' : ' disabled'}>${I.chev}</button></div>` + nsMore(n, med) +
    `<p class="ns-s">${say}</p><ul class="ns-k">${[['hi', T2('Ready for a big day', 'День для больших дел')], ['mid', T2('An ordinary day', 'Обычный день')], ['low', T2('Go gently', 'Поспокойнее')]].map(([c, l]) => `<li><svg viewBox="0 0 16 16" aria-hidden="true"><rect width="16" height="16" rx="5" fill="#1B1D4B"/>${nsStar(8, 8, 6, NSC[c])}</svg>${l}</li>`).join('')}</ul>` +
    `<p class="note-s">${T2('Higher is an earlier night, bigger is more sleep, and the colour is how ready you were the next morning. The dotted line is your usual lights out.', 'Чем выше, тем раньше отбой. Чем крупнее, тем дольше сон. Цвет — готовность на следующее утро. Пунктир — твой обычный отбой.')}</p></section>`;
}
function nightSkyAct(act, b) { if (act === 'ns-f') { S.nsf = b.dataset.v; const c = $('.nsk'); if (c) c.outerHTML = nightSkyCard(); return true; } if (act !== 'ns-pick') return false; if (b.dataset.v) { S.nsd = b.dataset.v; const c = $('.nsk'); if (c) c.outerHTML = nightSkyCard(); } return true; }
