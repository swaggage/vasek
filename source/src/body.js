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
