/* =====================================================================================================
   SWAP THIS EXERCISE: the bench is taken, or a muscle is still tired
   Similar means it trains the same muscles (EXM in body.js). Among those, the ones whose muscles are freshest on the recovery
   map come first. "Just today" changes the workout in progress; "from now on" changes your saved workout too. The new one takes
   the same place and number of sets, and its own weights from last time. Sets already ticked stay with the old exercise.
   ===================================================================================================== */
function swapFit(x, B) { // [{ e, sim, f }], best first
  const [A, H] = exMus(x), L = S.glive ? S.glive.ex.map(e => e.x) : [], out = [];
  for (const e of allEx()) {
    if (e.id === x || L.includes(e.id)) continue;
    const [a, h] = exMus(e.id); if (!a.some(m => A.includes(m))) continue;
    const sim = a.reduce((s, m) => s + (A.includes(m) ? 3 : H.includes(m) ? 0 : -1.5), 0) - A.filter(m => !a.includes(m)).length * 1.5 + h.filter(m => H.includes(m)).length * .5;
    const f = Math.max(0, ...a.map(m => B[m].f)) + .5 * Math.max(0, ...h.map(m => B[m].f)); out.push({ e, sim, f });
  }
  return out.sort((p, q) => (q.sim - q.f * 4) - (p.sim - p.f * 4) || p.e.n.localeCompare(q.e.n)).slice(0, 6);
}
function swapRested(x, B) { // when its muscles are tired: exercises you know, or big ones, for muscles that are ready
  if (!exMus(x)[0].some(m => B[m].st === 'hot')) return [];
  const L = S.glive.ex.map(e => e.x), used = new Set(), out = [], ok = m => B[m].f < .2;
  for (const e of allEx().map(e => ({ e, n: prevSets(e.id).length ? 1 : 0 })).sort((p, q) => q.n - p.n || (q.e.rest || 0) - (p.e.rest || 0)).map(o => o.e)) {
    const [a, h] = exMus(e.id); if (!a.length || L.includes(e.id) || !a.every(ok) || !h.every(m => B[m].st !== 'hot') || used.has(a[0])) continue;
    used.add(a[0]); out.push({ e }); if (out.length === 3) break;
  }
  return out;
}
const swapE = () => S.glive && S.swp ? S.glive.ex[S.swp.i] : null;
const swapPlan = () => { const L = S.glive, e = swapE(), P = L && L.plan && S.gym && S.gym.plans && S.gym.plans[L.plan]; return P && e && (P.ex || []).some(y => y.x === e.x) ? P : null; };
function swapHTML() {
  const e = swapE(); if (!e) return '';
  const { B } = bodyState(), D = exDef(e.x), done = e.sets.filter(z => z.ok).length, P = swapPlan(), hot = exMus(e.x)[0].filter(m => B[m].st === 'hot');
  const row = ({ e: y }) => {
    const [a, h] = exMus(y.id), worst = a.concat(h).reduce((p, m) => B[m].f > (p ? B[p].f : -1) ? m : p, null), st = worst && B[worst].st === 'none' ? 'ok' : worst ? B[worst].st : 'ok', pv = prevSets(y.id), z = pv[pv.length - 1];
    return `<button class="exrow swr" data-act="swap-to" data-v="${esc(y.id)}"><span class="rt"><b>${esc(trS(y.n))}</b><small>${esc(a.map(musN).join(', '))}${z ? ` · ${T2('last time', 'в прошлый раз')} <span class="num">${esc(trS(fmtSet(y.id, z)))}</span>` : ''}</small></span><span class="swm" style="--rc:${RM[st][0]}"><i></i>${st === 'ok' ? T2('Ready', 'Готово') : esc(musN(worst))}</span></button>`;
  };
  const fit = swapFit(e.x, B), rested = swapRested(e.x, B);
  return `<div class="sh-h"><h2 id="shTitle">${T2('Swap', 'Замена')}</h2>${xBtn}</div><p class="sub"><b>${esc(trS(D.n))}</b>${done ? '. ' + T2(`${plural(done, 'set')} done stay${done === 1 ? 's' : ''} with it; the rest go to the new one.`, `Сделанные подходы (${done}) останутся за ним, остальные перейдут к новому.`) : ''}</p>` +
    (P ? `<div class="seg sm" role="group" aria-label="${T2('How long for', 'На сколько')}">${[['0', T2('Just today', 'Только сегодня')], ['1', T2('From now on', 'Насовсем')]].map(([v, l]) => `<button data-act="swap-for" data-v="${v}" aria-pressed="${String(+!!S.swp.keep) === v}">${l}</button>`).join('')}</div>` +
      `<p class="note-s">${S.swp.keep ? T2(`Also changes your saved workout “${esc(P.n)}”.`, `Изменит и сохранённую тренировку «${esc(P.n)}».`) : T2('Your saved workout stays as it is.', 'Сохранённая тренировка не изменится.')}</p>` : '') +
    (rested.length ? `<h3 class="sh-3">${T2('Rest it and train something fresh', 'Дать отдых и взять свежие мышцы')}</h3><p class="note-s">${esc(hot.map(musN).join(', '))}: ${RM.hot[1]().toLowerCase()}.</p>${rested.map(row).join('')}` : '') +
    `<h3 class="sh-3">${T2('Works the same muscles', 'Для тех же мышц')}</h3>${fit.map(row).join('') || `<p class="muted">${T2('Nothing close to it in the list.', 'В списке нет ничего похожего.')}</p>`}` +
    `<div class="sh-f"><button class="btn" data-act="swap-find">${T2('Search all exercises', 'Искать среди всех')}</button></div>`;
}
function swapTo(x) {
  const L = S.glive, i = S.swp ? S.swp.i : -1, e = L && L.ex[i]; if (!e || !x || x === e.x) return;
  const old = clone(L.ex), P = S.swp.keep ? swapPlan() : null, pid = L.plan, was = P ? clone(P.ex) : null, left = e.sets.filter(z => !z.ok).length, any = left < e.sets.length;
  const next = { x, rest: exDef(x).rest, sets: Array.from({ length: Math.max(1, left) }, blankSet) };
  if (any) { e.sets = e.sets.filter(z => z.ok); L.ex.splice(i + 1, 0, next); } else L.ex[i] = next;
  if (P) { const ex = clone(P.ex), k = ex.findIndex(y => y.x === e.x); ex[k] = { x, sets: ex[k].sets, rest: exDef(x).rest }; saveGym({ plans: { [pid]: { ex } } }); }
  S.swp = null; S.lpick = null; saveLive(); closeSheet(); render();
  toast(T2(`${exDef(x).n} it is`, `Теперь: ${trS(exDef(x).n)}`) + (P ? T2(', from now on', ', насовсем') : ''), () => { if (S.glive === L) { L.ex = old; saveLive(); } if (P) saveGym({ plans: { [pid]: { ex: was } } }); render(); });
}
const swapSheet = k => k === 'swap' ? swapHTML() : undefined;
function swapAct(act, b) {
  const v = b.dataset.v;
  switch (act) {
    case 'swap': S.swp = { i: +b.dataset.i, keep: false }; openSheet('swap'); break;
    case 'swap-for': S.swp.keep = v === '1'; renderSheet(); break;
    case 'swap-to': swapTo(v); break;
    case 'swap-find': openPick('swap'); break;
    default: return false;
  }
  return true;
}
