/* The six app screens, with made-up data. Only the screen you are on is in the page. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], S = () => window.Show, n1 = v => String(+v.toFixed(1)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const T = (en, ru) => S().T(en, ru), gbp = v => (v < 0 ? '−' : '') + '£' + Math.abs(v).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','), num = v => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, S().ru ? ' ' : ',');
  const DAYS = [['Sun', 'вс'], ['Mon', 'пн'], ['Tue', 'вт'], ['Wed', 'ср'], ['Thu', 'чт'], ['Fri', 'пт'], ['Sat', 'сб']], two = v => String(v).padStart(2, '0');
  const day = (d, m = 6) => { const x = new Date(2027, m - 1, d); return `${T(...DAYS[x.getDay()])} ${two(x.getDate())}/${two(x.getMonth() + 1)}`; }; // "today" is Monday 14/06/2027, week 24
  const st = { // what you have done on this visit; nothing is saved
    ritual: [true, false, false, false], stars: new Set([0, 1, 3, 4, 6, 7, 9, 10]), river: 14, open: false, kg: 100, best: 100, left: 18, list: 'recent', track: 0, mail: ['', '', ''], stamps: new Set([0, 2, 4]), hide: true, run: 0, sec: 600
  };
  let box, app, page, pups = [], ro = null;
  const TABS = { home: ['Home', 'Дом', 'home'], sleep: ['Sleep', 'Сон', 'sleep'], money: ['Money', 'Деньги', 'money'], gym: ['Gym', 'Зал', 'gym'], trail: ['Trail', 'Тропа', 'inbox'], post: ['Postcard', 'Открытка', 'postcard'] };
  const pup = (who, state, label, css = '') => `<button class="pup" data-mg="${who} ${state}" aria-label="${label}" style="${css}"></button>`;
  const sheet = (cls, body) => `<section class="cp-sheet ${cls}">${body}</section>`;
  const head = (h, s = '') => `<div class="sh"><h3>${h}</h3>${s ? `<span class="cp-num">${s}</span>` : ''}</div>`;

  /* a small landscape at the size of its box: hills are stretched to fit, trees and animals never are */
  function mini(w, h, o = {}) {
    const L = window.Land, sx = Math.max(w / 1180, .437), sy = Math.min(sx, .6), tx = (w - 1200 * sx) / 2, base = h - (o.base || 34), ty = base - 462 * sy, Y = (k, x) => ty + sy * L.F[k](x), X = x => tx + sx * x;
    const g = s => `<g transform="translate(${n1(tx)} ${n1(ty)}) scale(${n1(sx * 1000) / 1000} ${n1(sy * 1000) / 1000})">${s}</g>`, put = (id, x, k, s, d = 3) => L.use(id, X(x), Y(k, x) + d, s, L.VB[id]);
    const b = S().light.body, hor = h * .66, top = Math.min(h * .47, 124), day = o.night ? false : b.day, ox = o.night ? w * .82 : b.x * w, oy = o.night ? h * .42 : hor - (hor - top) * b.up, R = o.night ? 74 : 78;
    return `<svg class="bd sn" viewBox="0 0 ${w} ${h}" aria-hidden="true"><g transform="scale(${w / 1200} ${h / 600})">${L.sky()}</g><g class="stars">${w > 500 || o.night ? L.stars((x, y) => x > (w > 500 ? 520 : 1010) || y > 175, w / 1200, h / 640) : ''}</g>` +
      (day ? L.sun : L.moon).replace('<svg ', `<svg x="${n1(ox - R / 2)}" y="${n1(oy - R / 2)}" width="${R}" height="${R}" `) + g(L.far()) + L.tone('color-mix(in oklab,var(--cp-mid) 74%,var(--cp-land))', put('tree', 330, 'mid', .46) + put('tree', 800, 'mid', .4) + put('giraffe', 720, 'mid', .4)) + g(L.hill('mid', 'var(--cp-mid)')) +
      L.tone('var(--cp-fore)', put('tree', w > 700 ? 90 : 215, 'near', .8, 5)) + g(L.hill('near', 'var(--cp-land)')) + (o.extra ? o.extra(X, Y, put) : '') + `<path d="M0 ${h - 15}${Array.from({ length: 13 }, (_, i) => `L${n1(i / 12 * w)} ${n1(h - 14 - 4 * Math.sin(i * 1.7))}`).join('')}V${h + 20}H0Z" fill="var(--cp-ground)"/></svg>`;
  }
  const W = () => page.clientWidth, wide = () => W() >= 800;

  /* ================= 1. Home ================= */
  const RIT = [['Water the plants', 'Полить цветы', '08:00'], ['Read 10 pages', 'Прочитать 10 страниц', '13:00'], ['Stretch for 5 minutes', 'Растяжка, 5 минут', '18:30'], ['Pack the campus bag', 'Собрать сумку на учёбу', '21:00']];
  const WXT = { clear: ['Dry until tonight. No coat.', 'До ночи сухо. Можно без куртки.', 22], 'partly-cloudy': ['Some sun. A light layer will do.', 'Солнце с облаками. Хватит кофты.', 18], overcast: ['Grey but dry.', 'Пасмурно, но сухо.', 15], rain: ['Rain from 15:00. Take the umbrella.', 'Дождь с 15:00. Возьми зонт.', 13], storm: ['Thunder about. Stay in if you can.', 'Гроза. Лучше побыть дома.', 16], fog: ['Fog until about 11:00.', 'Туман примерно до 11:00.', 9], 'windy-cold': ['Feels like −3°. Hat and scarf.', 'Ощущается как −3°. Шапка и шарф.', 2] };
  const SCARF = ['#C9BAF5', '#6CC5DA', '#A9D498', '#FFB25E', '#C9BAF5', '#F58E6C', '#A9D498', '#6CC5DA', '#FFF3D6', '#A9D498', '#FFB25E', '#C9BAF5', '#A9D498', '#6CC5DA'];
  const hello = () => { const h = S().min / 60; return h < 5 ? T('Still up, Alex?', 'Не спишь, Алекс?') : h < 12 ? T('Good morning, Alex', 'Доброе утро, Алекс') : h < 18 ? T('Good afternoon, Alex', 'Добрый день, Алекс') : T('Good evening, Alex', 'Добрый вечер, Алекс'); };
  const TRACKS = [['Paper Lanterns', 'The Cardboard Tapes', '#C9543C', '#FFD98A', 14], ['Slow Giraffe', 'Mellow Acacia', '#2E7F86', '#FFB25E', 11], ['Rain on Tin', 'Night Kiosk', '#4B4F8C', '#6CC5DA', 9], ['Left at the River', 'Folded Maps', '#6E8F4E', '#FFF3D6', 6]], RECENT = [1, 0, 3, 2];
  const wxCard = () => { const w = WXT[S().wx]; return `<div class="wxb">${pup('cat', S().poseOf('cat'), T('The Cat', 'Кот'))}<div><p class="num1 cp-num" style="font-size:44px">${w[2]}°</p><p style="font-weight:600;margin-top:6px">${T(w[0], w[1])}</p></div></div>`; };
  function trailSVG(p) { // the day's steps as a sewn path; what's walked is bright
    const d = 'M8 62C44 18 74 86 118 54S186 10 226 44S290 84 332 34', L = 430; let feet = '';
    for (let i = 0; i < 6; i++) { const x = 30 + i * 44, y = [44, 60, 58, 38, 27, 40][i]; feet += `<g transform="translate(${x} ${y - 17}) rotate(${i % 2 ? 60 : 110}) scale(.8)" fill="var(--cp-acc)" opacity="${x < 332 * p ? 1 : .22}"><path d="M0 4Q6 4 6 9Q3 12 0 11Q-3 12 -6 9Q-6 4 0 4Z"/><circle cx="-6" cy="2" r="2"/><circle cx="-2" cy="-1" r="2"/><circle cx="2.500" cy="-1" r="2"/><circle cx="6" cy="2" r="2"/></g>`; }
    return `<svg viewBox="0 0 340 96" aria-hidden="true"><path d="${d}" fill="none" stroke="var(--cp-ground)" stroke-width="15" stroke-linecap="round"/><path d="${d}" fill="none" stroke="var(--cp-mut)" stroke-opacity=".6" stroke-width="2.600" stroke-dasharray="7 7" stroke-linecap="round"/><path d="${d}" fill="none" stroke="var(--cp-sage)" stroke-width="5" stroke-linecap="round" pathLength="${L}" stroke-dasharray="${p * L} ${L}"/>${feet}<path d="M332 34V6" stroke="var(--cp-card)" stroke-width="3"/><path d="M333 6L314 11L333 17Z" fill="var(--cp-coral)"/></svg>`;
  }
  function home() {
    const w = W(), h = wide() ? 308 : 262, done = st.ritual.filter(Boolean).length, tr = TRACKS[1];
    return `<div class="scene">${mini(w, h)}<div class="hd"><h2>${hello()}</h2><p class="cp-num">${day(14)}/2027, ${T('week 24', 'неделя 24')}</p></div>${pup('gerald', S().poseOf('gerald'), T('Saint Gerald', 'Святой Джеральд'), `width:${wide() ? 168 : 128}px;left:${wide() ? '52%' : '54%'};bottom:${wide() ? 14 : 8}px`)}</div>
    <div class="cols c3">${sheet('front', head(T('Paper rituals', 'Бумажные ритуалы'), `<b id="rn">${done}</b> ${T('of', 'из')} 4`) + `<ul class="rit">${RIT.map((r, i) => `<li class="${st.ritual[i] ? 'done' : ''}"><div><b>${T(r[0], r[1])}</b><small class="cp-num">${r[2]}</small></div>${S().sealBtn(st.ritual[i], T(r[0], r[1]), `data-do="ritual" data-i="${i}"`)}</li>`).join('')}</ul>`)}
      <div class="col">${sheet('alt', head(T('The Cat’s scarf', 'Шарф Кота')) + `<div id="wxc">${wxCard()}</div><div class="scarf" role="img" aria-label="${T('The last 14 days, a stripe each', 'Последние 14 дней, по полоске на каждый')}">${SCARF.map(c => `<i style="--c:${c}"></i>`).join('')}</div>`)}</div>
      <div class="col">${sheet('trail', head(T('Steps', 'Шаги'), T('goal 8,000', 'цель 8 000')) + `<p class="num1 cp-num" style="font-size:44px;margin-bottom:8px">${num(6482)}</p>${trailSVG(.81)}`)}
        ${sheet('alt flat', `<div class="tease"><div class="disc" style="width:58px;height:58px;flex:none;--c1:${tr[2]};--c2:${tr[3]}"></div><div style="flex:1;min-width:0"><b>${tr[0]}</b><p class="mut" style="font-size:14px">${tr[1]}</p></div><button class="cp-btn" data-tab="trail" aria-label="${T('Open Music', 'Открыть музыку')}">${S().ic('music')}</button></div>`)}</div></div>`;
  }

  /* ================= 2. Sleep ================= */
  const NIGHT = [[.09, .30, 432], [.2, .16, 455], [.33, .32, 388], [.45, .14, 470], [.58, .28, 448], [.71, .13, 402], [.88, .26, 465], [.1, .72, 441], [.24, .88, 371], [.37, .66, 452], [.51, .84, 478], [.64, .62, 420], [.78, .82, 436], [.92, .64, 452]];
  const slept = m => T(`${Math.floor(m / 60)} h ${m % 60} min`, `${Math.floor(m / 60)} ч ${m % 60} мин`);
  const starLines = () => { const L = [...st.stars].sort((a, b) => a - b); let d = ''; for (let i = 1; i < L.length; i++) if (L[i] - L[i - 1] <= 2 && (L[i] < 7) === (L[i - 1] < 7)) d += `M${NIGHT[L[i - 1]][0] * 100} ${NIGHT[L[i - 1]][1] * 100}L${NIGHT[L[i]][0] * 100} ${NIGHT[L[i]][1] * 100}`; return `<path d="${d}" fill="none" stroke="var(--cp-acc)" stroke-opacity=".6" stroke-width="1.500" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>`; };
  function nightHills() { // light, dreaming, deep: three sheets, the deepest in front
    const q = (a, c, s) => { let d = ''; for (let x = 0; x <= 340; x += 10) { let y = 0; for (const [m, h, w] of a) y += h * Math.exp(-(((x - m) / w) ** 2)); d += `L${x} ${n1(122 - y - 2 * Math.sin(x / 7 + s))}`; } return `<path d="M0 132${d}V132Z" fill="var(--cp-shade)" opacity=".5" transform="translate(3 -3)"/><path d="M0 132${d}V132Z" fill="${c}"/><path d="M${d.slice(1)}" fill="none" stroke="var(--cp-glow)" stroke-opacity=".5" stroke-width="1.300"/>`; };
    return `<svg viewBox="0 0 340 132" style="display:block;width:100%;height:auto" role="img" aria-label="${T('Last night: light sleep, dreams and deep sleep from 23:20 to 07:02', 'Прошлая ночь: лёгкий сон, сновидения и глубокий сон с 23:20 до 07:02')}">` + q([[40, 74, 42], [130, 92, 50], [226, 88, 46], [306, 70, 40]], '#8A5A34', 1) + q([[104, 40, 24], [186, 58, 22], [262, 72, 26], [318, 56, 18]], '#C9823F', 2) + q([[58, 78, 24], [142, 62, 20], [214, 30, 16]], '#5B3A22', 3) + '</svg>';
  }
  function sleep() {
    const w = W(), h = wide() ? 308 : 262, nw = wide() ? 250 : 206;
    return `<div class="scene">${mini(w, h, { night: true, base: 30, extra: (X, Y, put) => put('tent', wide() ? 860 : 700, 'near', .74, 6) + put('lantern', wide() ? 960 : 850, 'near', .8, 6) })}<div class="glow" style="width:300px;height:300px;left:${wide() ? '68%' : '56%'};bottom:-70px"></div><div class="hd"><h2>${T('Good night, Alex', 'Спокойной ночи, Алекс')}</h2><p class="cp-num">${T('Alarm 07:00, in 7 h 55 min', 'Будильник 07:00, через 7 ч 55 мин')}</p></div>${pup('gerald', 'sleep-curled', T('Saint Gerald, asleep', 'Святой Джеральд спит'), `width:${nw}px;left:${wide() ? '40%' : '6%'};bottom:6px`)}</div>
    <div class="cols c2"><div class="col">${sheet('front', head(T('Ready for tomorrow', 'Готовность'), T('last night', 'прошлая ночь')) + `<div style="display:flex;gap:16px;align-items:end;margin-bottom:12px"><p class="num1 cp-num">78</p><p style="font-weight:600">${T('A normal day is fine. You slept', 'Обычный день по силам. Сон')} ${slept(462)}.</p></div>${nightHills()}<div class="sh cp-num" style="margin:7px 0 0"><span>23:20</span><span>03:00</span><span>07:02</span></div><div class="key"><span><i style="--c:#8A5A34"></i>${T('Light', 'Лёгкий')}</span><span><i style="--c:#C9823F"></i>${T('Dreams', 'Сновидения')}</span><span><i style="--c:#5B3A22"></i>${T('Deep', 'Глубокий')}</span></div>`)}</div>
      ${sheet('alt', head(T('Night sky', 'Ночное небо'), T('14 nights', '14 ночей')) + `<p class="say cp-num" id="nsay" aria-live="polite">${T('Tap a pinprick to light that night.', 'Нажми на точку, чтобы зажечь ночь.')}</p><div class="sky-map" id="nsky"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${starLines()}</svg>${NIGHT.map((n, i) => `<button data-do="star" data-i="${i}" aria-pressed="${st.stars.has(i)}" aria-label="${day(i)}, ${slept(n[2])}" style="left:${n[0] * 100}%;top:${n[1] * 100}%"><i></i></button>`).join('')}</div>`)}</div>`;
  }

  /* ================= 3. Money ================= */
  const EV = { 3: ['Rent', 'Аренда', -420], 7: ['Phone', 'Телефон', -12], 12: ['Music plan', 'Музыка', -11.99, 1], 18: ['Gym', 'Спортзал', -21.5, 1.51], 24: ['Travel card', 'Проездной', -35], 29: ['Pay', 'Зарплата', 640] };
  const BAL = (() => { let b = 940; return Array.from({ length: 30 }, (_, i) => +(b += -(8 + (i * 7) % 5) + (EV[i + 1] ? EV[i + 1][2] : 0)).toFixed(2)); })();
  const safe = d => { let due = 0, end = d < 29 ? 29 : 31; for (const k in EV) if (+k > d && +k < end && EV[k][2] < 0) due -= EV[k][2]; return Math.max(0, (BAL[d - 1] - due) / (end - d) * .55); };
  let RV = null;
  function river() {
    const w = W(), h = wide() ? 330 : 330, X = d => 26 + (d - 1) / 29 * (w - 52), mx = Math.max(...BAL), half = d => { const i = clamp(d, 1, 30) - 1, a = Math.floor(i), b = Math.min(29, a + 1), v = BAL[a] + (BAL[b] - BAL[a]) * (i - a); return 9 + 41 * v / mx; }, C = d => h * .7 + 13 * Math.sin(d / 3.6) + 5 * Math.sin(d / 1.7 + 1);
    const edge = (o, s) => { let d = ''; for (let i = -1; i <= 32; i += .5) d += `${d ? 'L' : 'M'}${n1(X(i))} ${n1(C(i) + s * (half(i) + o + (o ? 2.4 * Math.sin(i * 2.3 + o) : 0)))}`; return d; };
    const both = o => { const a = edge(o, -1), b = edge(o, 1).slice(1).split('L').reverse().join('L'); return a + 'L' + b + 'Z'; };
    // each step down is a hole in the sheet above, so the shadow falls inside it from the top bank
    const hole = (o, c, id) => `<clipPath id="${id}"><path d="${both(o)}"/></clipPath><path d="${both(o)}" fill="${c}"/><g clip-path="url(#${id})"><g class="ld-sh" style="stroke-opacity:.11;transform:translate(calc(var(--cp-dx)*4),calc(var(--cp-dy)*4))" fill="none">${[22, 14, 8, 4].map(k => `<path d="${edge(o, -1)}" stroke-width="${k}"/>`).join('')}</g></g><path d="${edge(o, 1)}" fill="none" stroke="var(--cp-glow)" stroke-opacity=".45" stroke-width="1.500"/>`;
    const rock = (c, k) => `color-mix(in oklab,${c} ${k || 72}%,var(--cp-land))`, L = window.Land, hillY = f => Array.from({ length: 25 }, (_, i) => `${i ? 'L' : 'M'}${n1(i / 24 * w)} ${n1(f(i))}`).join('');
    const back = hillY(i => h * .36 + 12 * Math.sin(i * .7) + 6 * Math.sin(i * 1.9)), plat = hillY(i => h * .45 + 6 * Math.sin(i * .5 + 2) + 3 * Math.sin(i * 1.7));
    const lay = (d, c) => `<g class="ld-sh" fill="none">${[24, 15, 8].map(k => `<path d="${d}" stroke-width="${k}"/>`).join('')}</g><path d="${d}V${h}H0Z" fill="${c}"/><path d="${d}" fill="none" stroke="var(--cp-glow)" stroke-opacity=".45" stroke-width="1.500"/>`;
    const wave = [4, 8, 13, 17, 21, 26].map(d => `M${n1(X(d) - 13)} ${n1(C(d) + half(d) * .3)}q6 -4 13 0t13 0`).join('');
    RV = { X, C, half };
    const up = [16, 46, 14, 44, 16, 74]; return `<svg class="bd sn" viewBox="0 0 ${w} ${h}" aria-hidden="true"><g transform="scale(${w / 1200} ${h / 640})">${L.sky()}</g>${lay(back, rock('#D98A5C', 52))}${L.tone(rock('#6E4A3A', 60), L.use('tree', w * .82, h * .455, .5, L.VB.tree) + L.use('tree', w * .16, h * .46, .4, L.VB.tree))}${lay(plat, rock('#B9624A', 70))}${hole(27, rock('#96473A', 78), 'rv1')}${hole(13, rock('#70323A', 84), 'rv2')}${hole(0, 'color-mix(in oklab,#2F93A8 82%,var(--cp-land))', 'rv3')}<g clip-path="url(#rv3)"><path d="${both(-7)}" fill="color-mix(in oklab,var(--cp-river) 84%,var(--cp-land))"/><path d="${wave}" fill="none" stroke="#EAFBFF" stroke-width="2" stroke-linecap="round" opacity=".7"/></g><path d="M0 ${h - 13}${Array.from({ length: 13 }, (_, i) => `L${n1(i / 12 * w)} ${n1(h - 12 - 3 * Math.sin(i * 1.9))}`).join('')}V${h + 20}H0Z" fill="var(--cp-ground)"/></svg>` +
      Object.keys(EV).map((k, i) => [k, i]).sort((a, b) => up[b[1]] - up[a[1]]).map(([k, i]) => { const d = +k, end = d > 26, e = EV[k], y = C(d) - half(d) - 14, rise = e[3]; return `<span class="fl${end ? ' end' : ''}" style="left:${n1(X(d))}px;top:${n1(y)}px;--h:${up[i]}px;--fc:${e[2] > 0 ? 'var(--cp-sage)' : rise ? 'var(--cp-coral)' : 'var(--cp-acc)'}"><b class="cp-num">${rise ? '+' + gbp(rise) : two(d) + '/06'}</b></span>`; }).join('') +
      `<svg class="raft sn" id="raft" viewBox="-60 -70 120 84" aria-hidden="true"><use href="#pc-raft" x="-60" y="-70" width="120" height="84"/></svg>`;
  }
  function float() { const d = st.river, r = $('#raft', page); if (!r) return; r.style.transform = `translate(${n1(clamp(RV.X(d), 40, W() - 40))}px,${n1(RV.C(d) + 6)}px)`; $('#rday').textContent = day(d); $('#rbal').textContent = gbp(BAL[d - 1]); $('#rsafe').textContent = gbp(safe(d)); const i = $('#rin'); i.style.setProperty('--v', (d - 1) / 29 * 100 + '%'); i.setAttribute('aria-valuetext', `${day(d)}, ${gbp(BAL[d - 1])}`); }
  function money() {
    return `<div class="scene river">${river()}<div class="hd"><h2>${T('Money', 'Деньги')}</h2><p>${T('June as a river. Wide is more.', 'Июнь как река. Шире значит больше.')}</p></div></div>
    <div class="cols c2"><div class="col">${sheet('front', `<div class="sh"><h3>${T('Safe to spend', 'Можно потратить')}</h3><span class="cp-num" id="rday"></span></div><p class="num1 cp-num" id="rsafe" style="color:var(--cp-sage)"></p><p class="mut" style="margin-top:8px"><span class="cp-num" id="rbal"></span> ${T('in the river that day', 'в реке в этот день')}</p><label class="dayin"><span class="sr">${T('Day in June', 'День июня')}</span><input id="rin" type="range" min="1" max="30" value="${st.river}" data-river="1"></label>`)}
      ${sheet('alt', head(T('Prices that went up', 'Подорожало')) + `<ul class="rise">${[12, 18].map(k => `<li><span>${T(EV[k][0], EV[k][1])}<br><span class="mut cp-num" style="font-size:14px;font-weight:500">${gbp(-EV[k][2] - EV[k][3])} → ${gbp(-EV[k][2])}</span></span><span class="tag cp-num">+${gbp(EV[k][3])}</span></li>`).join('')}</ul>`)}</div>
      ${sheet('vault', head(T('The vault', 'Хранилище')) + `<div class="cp-fold env" id="env" data-open="${st.open}"><span class="back"></span><div class="note" aria-live="polite">${st.open ? note() : ''}</div><span class="flap"></span><span class="pocket"></span><button class="wx" data-do="crack" aria-label="${T('Break the seal', 'Сломать печать')}"><svg viewBox="0 0 64 64" class="sn" aria-hidden="true"><use href="#vb-seal-paw"/></svg></button></div><p class="mut" id="vsay">${vsay()}</p><button class="cp-btn" data-do="vault">${vbtn()}</button>`)}</div>`;
  }
  const note = () => `<span>${T('Rainy-day jar', 'На чёрный день')}</span><b class="cp-num">${gbp(1250)}</b>`, vsay = () => st.open ? T('Open. Fold it shut when you’re done.', 'Открыто. Сложи, когда закончишь.') : T('Folded and sealed. Nothing inside is on the page.', 'Сложено и запечатано. Суммы на странице нет.'), vbtn = () => S().ic(st.open ? 'lock' : 'unlock') + (st.open ? T('Fold and seal', 'Сложить и запечатать') : T('Break the seal', 'Сломать печать'));
  function vault() {
    const e = $('#env', page), n = $('.note', e); st.open = !st.open;
    if (st.open) { n.innerHTML = note(); window.Foley.play('crack'); window.Paper.buzz([8, 30, 14]); const h = e.closest('.cp-sheet'); window.Paper.scraps(h, h.clientWidth / 2, 150, { n: 12, power: .5 }); }
    else { window.Foley.play('slide'); setTimeout(() => { if (st.open || !e.isConnected) return; n.textContent = ''; const w = $('.wx', e); window.Paper.press(w, { sound: 'stamp' }); }, window.Paper.calm() ? 0 : 480); }
    e.dataset.open = st.open; $('#vsay').textContent = vsay(); $('[data-do=vault]', page).innerHTML = vbtn();
  }

  /* ================= 4. Gym and focus ================= */
  const KG = v => (v - 80) / 40 * 100;
  const ruler = () => `<div class="ruler" role="img" aria-label="${T(`Ruler from 80 to 120 kilograms. Now ${st.kg}, best ${st.best}`, `Линейка от 80 до 120 килограммов. Сейчас ${st.kg}, рекорд ${st.best}`)}">${Array.from({ length: 15 }, (_, i) => 82.5 + i * 2.5).map(v => `<i class="${v % 10 ? '' : 'b'}" style="left:${KG(v)}%"></i>${v % 10 ? '' : `<span class="cp-num" style="left:${KG(v)}%">${v}</span>`}`).join('')}${[85, 87.5, 90, 92.5, 95, 97.5].map(v => `<em style="left:${KG(v)}%"></em>`).join('')}<div class="cur" style="left:${KG(st.kg)}%"></div></div>`;
  const mmss = s => two(Math.floor(s / 60)) + ':' + two(s % 60);
  const prText = () => st.kg > 100 ? T('New record', 'Новый рекорд') : T('Deadlift', 'Становая тяга');
  function gym() {
    const a = sheet('front', `<div class="pr"><div><h3 id="prt">${prText()}</h3><p class="num1 cp-num" style="margin:10px 0 6px"><span id="kg">${st.kg}</span> <span style="font-size:24px">${T('kg', 'кг')}</span></p><p class="mut">${T('Five reps. Each notch is a session.', 'Пять повторений. Зарубка — тренировка.')}</p></div>${pup('gerald', st.kg > 100 ? 'gym-pr-celebrate' : 'morning-ready', T('Saint Gerald', 'Святой Джеральд'))}</div>${ruler()}<div class="act"><button class="cp-btn pri" data-do="heavier">${T('Add 2.5 kg', 'Добавить 2,5 кг')}</button><button class="cp-btn" data-do="lighter">${T('Start again', 'Сначала')}</button></div>`);
    const w = wide() ? Math.round((W() - 82) * .465) : W() - 28;
    const dh = wide() ? 560 : 330, b = `<div class="desk2 cp-lit${wide() ? ' tall' : ''}" data-own="dusk"><svg class="bd sn" viewBox="0 0 ${w} ${dh}" aria-hidden="true"><rect width="${w}" height="${dh}" fill="#241A3A"/>${Array.from({ length: Math.ceil(w / 46) }, (_, i) => `<path d="M${i * 46} 0h23v${dh}h-23z" fill="#2B2046"/>`).join('')}<g transform="translate(${wide() ? '40 96) scale(1.35' : '26 62'})"><path d="M-7 -7H99V117H-7Z" fill="#0E0920" opacity=".45" transform="translate(4 6)"/><path d="M-7 -7H99V117H-7Z" fill="#8E4A20"/><path d="M0 0H92V110H0Z" fill="#141E4A"/><path d="M0 78Q30 62 56 76T92 68V110H0Z" fill="#2C3869"/><g fill="#FFE7A8"><circle cx="22" cy="24" r="1.800"/><circle cx="66" cy="18" r="1.400"/><circle cx="76" cy="46" r="1.800"/><circle cx="36" cy="50" r="1.300"/></g><path d="M44 0h4v110h-4zM0 53h92v4H0z" fill="#8E4A20"/>${S().wx === 'rain' || S().wx === 'storm' ? '<g stroke="#A9D3E8" stroke-width="1.600" opacity=".8" stroke-linecap="round"><path d="M12 12l-4 14M30 30l-4 14M60 30l-4 14M80 62l-4 14M24 70l-4 14M70 82l-4 14M40 88l-3 10M84 14l-4 14"/></g>' : ''}</g><path d="M0 ${dh - 34}H${w}V${dh}H0Z" fill="#160F28"/></svg><div class="glow" style="${wide() ? 'width:520px;height:520px;left:calc(50% - 332px);bottom:-60px' : 'width:330px;height:330px;left:calc(50% - 212px);bottom:-34px'}"></div>${pup('gerald', 'focus-lamp', T('Saint Gerald at the desk', 'Святой Джеральд за столом'))}<div class="tm"><b class="cp-num" id="tm">${mmss(st.sec)}</b><span id="tms" class="mut" style="font-weight:600">${T('Chapter 4 notes', 'Конспект главы 4')}</span></div></div>`;
    const c = sheet('alt', head(T('Focus desk', 'Рабочий стол')) + `<div class="act" style="margin:0 0 8px"><button class="cp-btn pri" data-do="focus" id="fgo">${st.run ? T('Stop', 'Стоп') : T('Focus for 10 seconds', 'Фокус на 10 секунд')}</button><button class="cp-btn" data-do="sound" id="sgo">${S().ic('sound')}${window.Foley.isOn ? T('Sound off', 'Выключить звук') : T('Sound on', 'Включить звук')}</button></div>${S().mixer()}`);
    return `<div class="cols c2" style="padding-top:22px"><div class="col"><h2 style="padding:0 4px;font-size:29px">${T('Gym and focus', 'Зал и фокус')}</h2>${a}${wide() ? c : b + c}</div>${wide() ? `<div class="col">${b}</div>` : ''}</div>`;
  }
  function heavier() {
    st.kg = Math.min(117.5, st.kg + 2.5); const pr = st.kg > st.best; if (pr) st.best = st.kg; const f = $('.pr', page).closest('.cp-sheet');
    $('.cur', page).style.left = KG(st.kg) + '%'; $('#kg').textContent = S().ru ? String(st.kg).replace('.', ',') : st.kg; $('#prt').textContent = prText(); const m = pups.find(p => f.contains(p.svg)); if (st.kg > 100) m.set('gym-pr-celebrate');
    if (pr) { window.Paper.scraps(f, f.clientWidth * .7, 110); window.Paper.buzz([12, 40, 20]); window.Foley.play('chime'); m.react(); } else window.Foley.play('tick');
  }
  /* the ten seconds are the only thing on this page that ever ticks, and only until they are over */
  function tick() { if (!st.run) return; st.sec--; const e = $('#tm'); if (e) e.textContent = mmss(st.sec); if (st.sec > 0) return void (st.run = setTimeout(tick, 1000)); st.run = 0; window.Foley.play('chime'); window.Paper.buzz([12, 60, 12]); const d = $('.desk2', page); if (d) { window.Paper.scraps(d, d.clientWidth / 2, 150, { n: 22 }); $('#tms').textContent = T('Done. Take a break.', 'Готово. Отдохни.'); $('#fgo').textContent = T('Again', 'Ещё раз'); } st.sec = 600; }
  function focusGo() { if (st.run) { clearTimeout(st.run); st.run = 0; st.sec = 600; $('#tm').textContent = mmss(st.sec); $('#fgo').textContent = T('Focus for 10 seconds', 'Фокус на 10 секунд'); return; } st.sec = 10; $('#tm').textContent = mmss(10); $('#tms').textContent = T('Chapter 4 notes', 'Конспект главы 4'); $('#fgo').textContent = T('Stop', 'Стоп'); window.Foley.play('slide'); st.run = setTimeout(tick, 1000); }

  /* ================= 5. Trail, music, inbox ================= */
  const WAY = [[.04, .95], [.24, .9], [.46, .915], [.7, .85], [.8, .755], [.62, .7], [.4, .665], [.31, .575], [.45, .5], [.62, .455], [.64, .37], [.55, .315], [.575, .225]];
  const smooth = P => { let d = `M${n1(P[0][0])} ${n1(P[0][1])}`; for (let i = 0; i < P.length - 1; i++) { const a = P[i - 1] || P[i], b = P[i], c = P[i + 1], e = P[i + 2] || c; d += `C${n1(b[0] + (c[0] - a[0]) / 6)} ${n1(b[1] + (c[1] - a[1]) / 6)} ${n1(c[0] - (e[0] - b[0]) / 6)} ${n1(c[1] - (e[1] - b[1]) / 6)} ${n1(c[0])} ${n1(c[1])}`; } return d; };
  function mount() {
    const w = W(), h = 318, k = Math.min(1, 560 / w), ox = w * (1 - k) * .6, P = (x, y) => [ox + x * w * k, (.17 + y * .83) * h], j = L => 'M' + L.map(([x, y]) => P(x, y).map(n1).join(' ')).join('L') + 'Z', way = smooth(WAY.map(([x, y]) => P(x, y))), L = window.Land;
    const pc = (d, c, o = '') => `<path class="s" d="${d}"/><path d="${d}" fill="${c}"/>${o}<path d="${d}" fill="none" stroke="url(#sn-rim)" stroke-width="1.500"/>`, rock = c => `color-mix(in oklab,${c} 74%,var(--cp-land))`, low = (f, c) => { let d = `M0 ${h}`; for (let i = 0; i <= 24; i++) d += `L${n1(i / 24 * w)} ${n1(f(i))}`; return pc(d + `L${w} ${h}Z`, c); };
    const flag = ([x, y], c, n) => { const [a, b] = P(x, y); return `<g transform="translate(${n1(a)} ${n1(b)})"><path d="M0 0V-27" stroke="#FFF3D6" stroke-width="2.600"/><path class="s" d="M1 -27L${n ? 25 : 18} -22L1 -15Z"/><path d="M1 -27L${n ? 25 : 18} -22L1 -15Z" fill="${c}"/></g>`; };
    return `<svg class="bd sn" viewBox="0 0 ${w} ${h}" aria-hidden="true"><g transform="scale(${w / 1200} ${h / 640})">${L.sky()}</g>${low(i => h * .62 + 12 * Math.sin(i * .8), 'var(--cp-far)')}${pc(j([[-.1, 1], [.1, .72], [.22, .6], [.3, .46], [.42, .4], [.5, .27], [.575, .185], [.66, .28], [.72, .42], [.86, .56], [.96, .74], [1.16, 1]]), rock('#8FAE7C'), `<path d="${j([[.575, .185], [.66, .28], [.72, .42], [.86, .56], [.96, .74], [1.16, 1], [.7, 1], [.76, .74], [.6, .58], [.66, .4]])}" fill="var(--cp-shade)" opacity=".17"/><path d="${j([[.3, .46], [.42, .4], [.36, .62], [.2, .8], [.1, .72], [.22, .6]])}" fill="var(--cp-shade)" opacity=".09"/>`)}${pc(j([[.5, .27], [.575, .185], [.66, .28], [.63, .33], [.6, .29], [.575, .345], [.545, .295], [.52, .33]]), '#FFF6E6')}${low(i => h * .86 + 9 * Math.sin(i * .5 + 1), 'var(--cp-land)')}
      <path d="${way}" fill="none" stroke="var(--cp-shade)" stroke-opacity=".35" stroke-width="9" stroke-linecap="round" transform="translate(0 2)"/><path d="${way}" fill="none" stroke="#F3DDAE" stroke-width="7" stroke-linecap="round"/><path id="way" d="${way}" fill="none" stroke="#A5442F" stroke-width="2.400" stroke-dasharray="7 6" stroke-linecap="round"/>${flag(WAY[3], 'var(--cp-river)')}${flag(WAY[7], 'var(--cp-lilac)')}${flag(WAY[9], 'var(--cp-acc)')}${flag(WAY[12], 'var(--cp-wax)', 1)}</svg><button class="walker" id="walker" role="slider" aria-valuemin="0" aria-valuemax="30" aria-label="${T('Days until the exam', 'Дней до экзамена')}"></button>`;
  }
  const left = d => d ? T(d === 1 ? '1 day to go' : `${d} days to go`, `Осталось ${d} ${d % 10 === 1 && d % 100 !== 11 ? 'день' : d % 10 > 1 && d % 10 < 5 && (d % 100 < 10 || d % 100 > 20) ? 'дня' : 'дней'}`) : T('Exam day', 'День экзамена');
  function walk() { const w = $('#way', page), b = $('#walker', page); if (!w) return; const L = w.getTotalLength(), p = w.getPointAtLength(L * (30 - st.left) / 30), s = 1 - .42 * (30 - st.left) / 30; b.style.transform = `translate(${n1(clamp(p.x, 46, W() - 46))}px,${n1(p.y + 6)}px) scale(${n1(s * 100) / 100})`; b.style.transformOrigin = '52px 92px'; b.setAttribute('aria-valuenow', 30 - st.left); b.setAttribute('aria-valuetext', left(st.left)); $('#tleft').textContent = left(st.left); $('#tday').textContent = day(32 - st.left); }
  function nearest(e) { const b = $('.mount', page).getBoundingClientRect(), k = b.width / W(), x = (e.clientX - b.left) / k, y = (e.clientY - b.top) / k, w = $('#way'), L = w.getTotalLength(); let m = 1e9, at = 0; for (let i = 0; i <= 30; i++) { const p = w.getPointAtLength(L * i / 30), d = (p.x - x) ** 2 + (p.y - 26 - y) ** 2; if (d < m) { m = d; at = i; } } if (30 - at !== st.left) { st.left = 30 - at; walk(); window.Foley.play('tick'); window.Paper.buzz(4); } }
  const MAIL = [['Dentist check-up', 'Осмотр у стоматолога', 22, '10:20'], ['Library books due', 'Вернуть книги в библиотеку', 23, '18:00'], ['Study group moved', 'Учебная группа перенесена', 25, '15:00']];
  function letter() {
    const i = st.mail.findIndex(m => !m);
    if (i < 0) return `${S().dio('inbox-empty', T('An empty basket', 'Пустая корзина'))}<p style="font-weight:600;margin:12px 0">${T('Nothing left to sort.', 'Всё разобрано.')}</p><button class="cp-btn" data-do="refill">${T('Bring them back', 'Вернуть письма')}</button>`;
    const m = MAIL[i]; return `<div class="post"><div class="cp-sheet card letter" id="ltr"><b>${T(m[0], m[1])}</b><span class="cp-num">${day(m[2])}, ${m[3]}</span><span class="mut" style="font-size:14px">${T('From an email. Not in your calendar yet.', 'Из письма. В календаре пока нет.')}</span></div><div class="act"><button class="cp-btn pri" data-do="mail" data-v="yes">${T('Stamp and add', 'Поставить штамп')}</button><button class="cp-btn" data-do="mail" data-v="no">${T('Not this one', 'Не нужно')}</button></div></div>`;
  }
  const cover = t => `<svg viewBox="0 0 138 138" aria-hidden="true"><circle cx="98" cy="42" r="24" fill="${t[3]}"/><path d="M0 92L34 70L62 88L96 64L138 86V138H0Z" fill="#000" opacity=".22"/><path d="M0 108L42 90L80 106L138 92V138H0Z" fill="${t[3]}" opacity=".75"/><path d="M0 122L52 112L138 120V138H0Z" fill="#000" opacity=".3"/></svg>`;
  const mails = () => { const n = st.mail.filter(m => !m).length; return n ? T(`${n} to sort`, `Разобрать: ${n}`) : ''; };
  const order = () => st.list === 'recent' ? RECENT : [0, 1, 2, 3];
  function music() {
    const t = TRACKS[st.track];
    return `<div class="sh"><h3>${T('Record sleeve', 'Конверт пластинки')}</h3></div><div class="slv"><div class="sleeve" style="--c1:${t[2]};--c2:${t[3]}"><div class="disc"></div><div class="cover">${cover(t)}</div></div><div><p style="font-weight:700;font-size:18px;line-height:1.25">${t[0]}</p><p class="mut" style="margin:3px 0 12px">${t[1]}</p></div></div><div class="act" style="margin:6px 0 10px"><button class="cp-btn" data-do="spin">${T('Spin preview', 'Прокрутить')}</button></div>
      <div class="chips" role="group"><button class="chip" data-do="list" data-v="recent" aria-pressed="${st.list === 'recent'}">${T('Recent', 'Недавние')}</button><button class="chip" data-do="list" data-v="top" aria-pressed="${st.list === 'top'}">${T('Top tracks', 'Любимые')}</button></div>
      <ol class="trk" style="margin-top:8px">${order().map((k, i) => { const x = TRACKS[k]; return `<li><button data-do="track" data-i="${k}" aria-pressed="${k === st.track}"><b class="cp-num">${i + 1}</b><span>${x[0]}<small>${x[1]}</small></span><em class="mut cp-num" style="font-style:normal;font-size:14px;white-space:nowrap">${st.list === 'top' ? T(`${x[4]} plays`, `${x[4]} раз`) : ['14:10', '13:52', '09:31', '08:15'][i]}</em></button></li>`; }).join('')}</ol>`;
  }
  function trail() {
    return `<div class="scene mount">${mount()}<div class="hd"><h2 id="tleft" class="cp-num"></h2><p>${T('Practice exam, Fri 02/07', 'Пробный экзамен, пт 02/07')} <span class="sr" id="tday"></span></p></div></div>
    <div class="cols c2">${sheet('front', `<div id="mus">${music()}</div>`)}${sheet('alt', `<div class="sh"><h3>${T('Draft basket', 'Корзина черновиков')}</h3><span class="cp-num" id="mn">${mails()}</span></div><div id="mail">${letter()}</div>`)}</div>`;
  }
  function sort(yes) {
    const i = st.mail.findIndex(m => !m), l = $('#ltr'); if (i < 0 || !l || l.dataset.off) return; l.dataset.off = 1; st.mail[i] = yes ? 'yes' : 'no';
    const next = () => { if (!$('#mail')) return; $('#mail').innerHTML = letter(); $('#mn').textContent = mails(); const b = $('#mail button'); if (b) b.focus({ preventScroll: true }); if (!window.Paper.calm()) $('#mail').firstElementChild.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.23,1,.32,1)' }); }, slide = () => (window.Foley.play('slide'), window.Paper.calm() ? l.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }) : l.animate([{ transform: 'none', opacity: 1 }, { transform: yes ? 'translateY(120px) scale(.7) rotate(3deg)' : 'translateX(-60%) rotate(-7deg)', opacity: 0 }], { duration: 320, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' })).finished.then(next, next);
    if (!yes) return slide();
    const s = document.createElement('span'); s.className = 'stampd'; s.textContent = T('ADDED', 'ДОБАВЛЕНО'); l.append(s); window.Paper.press(s).then(() => setTimeout(slide, 260));
  }

  /* ================= 6. Postcard and passport ================= */
  const STAMPS = [['first-star', 'First star', 'Первая звезда'], ['streak-7', 'Seven days', 'Семь дней'], ['gym-pr', 'Gym record', 'Рекорд в зале'], ['zero-spend', 'No-spend day', 'День без трат'], ['rainy-walk', 'Rainy walk', 'Прогулка в дождь'], ['focus-hour', 'Focus hour', 'Час фокуса'], ['early-morning', 'Early morning', 'Раннее утро'], ['exam-checkpoint', 'Exam checkpoint', 'Привал у экзамена']];
  const PERF = (() => { let d = 'M4 4'; const go = (n, dx, dy) => { const s = (dx ? 96 : 108) - 8, u = s / n; for (let i = 0; i < n; i++) d += `l${n1(dx * u * .22)} ${n1(dy * u * .22)}a${n1(u * .28)} ${n1(u * .28)} 0 0 0 ${n1(dx * u * .56)} ${n1(dy * u * .56)}l${n1(dx * u * .22)} ${n1(dy * u * .22)}`; }; go(9, 1, 0); go(10, 0, 1); go(9, -1, 0); go(10, 0, -1); return d + 'Z'; })();
  const stampSVG = id => `<svg class="sn" viewBox="0 0 96 108" aria-hidden="true"><path d="${PERF}" fill="#FFF3D6"/><svg x="11" y="11" width="74" height="86" viewBox="0 0 80 92" preserveAspectRatio="xMidYMid slice"><use href="#st-${id}"/></svg></svg>`;
  const pcount = () => `${st.stamps.size} ${T('of', 'из')} 8`;
  function post() {
    return `<div class="cols c2" style="padding-top:22px"><div class="col"><h2 style="padding:0 4px;font-size:29px">${T('Weekly postcard', 'Открытка недели')}</h2><figure class="pc"><canvas id="card" width="1500" height="1000" role="img"></canvas></figure>
      ${sheet('front', `<div class="sw"><span id="l-hide"><b>${T('Hide money', 'Скрыть деньги')}</b><small>${T('No £ on the picture you share', 'Без £ на картинке')}</small></span><button class="cp-switch" role="switch" data-do="hide" aria-checked="${st.hide}" aria-labelledby="l-hide"><svg viewBox="0 0 32 32" class="sn" aria-hidden="true"><use href="#vb-button"/></svg></button></div><div class="act"><button class="cp-btn pri" data-do="save">${S().ic('share')}${T('Download PNG', 'Скачать PNG')}</button></div><p class="mut" id="ssay" role="status" style="font-size:14.5px;margin-top:10px">${T('Drawn on this device. The sky is the one at the top of the page.', 'Рисуется на этом устройстве. Небо — то, что вверху страницы.')}</p>`)}</div>
      ${sheet('alt', head(T('Stamp passport', 'Паспорт с марками'), `<span id="pn">${pcount()}</span>`) + `<p class="mut" style="margin-bottom:14px">${T('Press an empty place to stick its stamp.', 'Нажми на пустое место, чтобы наклеить марку.')}</p><div class="pass">${STAMPS.map((s, i) => `<button class="slot" data-do="stamp" data-i="${i}" aria-pressed="${st.stamps.has(i)}"><span class="well"><span class="stp" style="--turn:${[-3, 2, 4, -2, 3, -4, 2, -3][i]}deg">${stampSVG(s[0])}</span></span><span>${T(s[1], s[2])}</span></button>`).join('')}</div>`)}</div>`;
  }
  const week = () => ({ ru: S().ru, hide: st.hide, light: S().light, wx: S().wx, week: 23, dates: '07/06–13/06/2027', name: T('Alex', 'Алекс'), steps: num(48210), prs: 2, focus: T('9 h 30 min', '9 ч 30 мин'), track: 'Paper Lanterns', spent: '£62.40', gerald: S().poseOf('gerald'), cat: S().poseOf('cat') });
  let drawing = 0;
  function card() { const c = $('#card', page); if (!c) return Promise.resolve(); const me = ++drawing, w = week(); c.setAttribute('aria-label', T(`Postcard for week ${w.week}: ${w.steps} steps, ${w.prs} records, ${w.focus} of focus${w.hide ? '' : ', spent ' + w.spent}`, `Открытка за неделю ${w.week}: шагов ${w.steps}, рекордов ${w.prs}, фокус ${w.focus}${w.hide ? '' : ', потрачено ' + w.spent}`)); return window.Postcard.draw(w).then(b => { if (me === drawing && c.isConnected) c.getContext('2d').drawImage(b, 0, 0); }); }
  async function save() { await card(); const b = await new Promise(r => $('#card').toBlob(r, 'image/png')); if (!b) { $('#ssay').textContent = T('This browser couldn’t make the picture. Try Chrome.', 'Браузер не смог сделать картинку. Попробуй Chrome.'); return; } const a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = `dingus-week-${week().week}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); window.Foley.play('stamp'); $('#ssay').textContent = T(`Saved as ${a.download}`, `Сохранено: ${a.download}`); }

  /* ================= the frame ================= */
  const DRAW = { home, sleep, money, gym, trail, post };
  function own() { // Sleep always has its own dim light; the focus desk too
    const z = S().tab === 'sleep'; if (z) { app.dataset.own = 'bedside-dim'; window.Lighting.apply(app, window.Lighting.preset('bedside-dim')); } else if (app.dataset.own) delete app.dataset.own;
    for (const e of $$('[data-own]', page)) window.Lighting.apply(e, window.Lighting.preset(e.dataset.own));
  }
  function draw() {
    pups = []; own(); page.innerHTML = DRAW[S().tab](); own();
    for (const b of $$('[data-mg]', page)) { const [w, s] = b.dataset.mg.split(' '); pups.push(window.Mascots.mount(b, w, s)); b._mg = pups[pups.length - 1]; }
    if (S().tab === 'money') float(); if (S().tab === 'post') card();
    if (S().tab === 'trail') { const b = $('#walker'); b._mg = window.Mascots.mount(b, 'gerald', 'exam-trail-walk'); walk(); window.Paper.drag(b, nearest, { touch: 'none', lazy: 1 }); b.addEventListener('keydown', e => { const k = { ArrowRight: -1, ArrowUp: -1, ArrowLeft: 1, ArrowDown: 1 }[e.key], to = e.key === 'Home' ? 30 : e.key === 'End' ? 0 : k ? clamp(st.left + k, 0, 30) : null; if (to == null) return; e.preventDefault(); st.left = to; walk(); window.Foley.play('tick'); }); }
    for (const b of $$('.tabs button', app)) b.dataset.tab === S().tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  }
  function go(t) { if (t === S().tab || !DRAW[t]) return; window.Foley.play('slide'); window.Paper.buzz(6); window.Paper.swap(page, () => { S().tab = t; draw(); page.scrollTop = 0; S().watch(); if (page.scrollHeight <= page.clientHeight + 1 && app.getBoundingClientRect().top < 0) app.scrollIntoView(); }); }
  function size() { box.innerHTML = ''; build(); S().watch(); }
  function fit() { const f = $('.frame', box); f.style.zoom = 1; const k = Math.min(1, box.clientWidth / f.offsetWidth); f.style.zoom = k < 1 ? k.toFixed(4) : 1; }
  function build() {
    if (!DRAW[S().tab]) S().tab = 'home';
    box.innerHTML = `<div class="frame ${S().wide ? 'wide' : ''}"><div class="app cp-lit"><div class="page" tabindex="-1"></div><nav class="tabs" aria-label="${T('Screens', 'Экраны')}">${Object.keys(TABS).map(k => `<button data-tab="${k}">${S().ic(TABS[k][2])}<span>${T(...TABS[k])}</span></button>`).join('')}</nav></div></div>`;
    app = $('.app', box); page = $('.page', app); fit(); window.Lighting.apply(app, S().light); draw();
    if (ro) ro.disconnect(); let w = page.clientWidth; ro = new ResizeObserver(() => { fit(); if (Math.abs(page.clientWidth - w) > 1) { w = page.clientWidth; draw(); } }); ro.observe(box);
  }
  document.addEventListener('input', e => { if (e.target.dataset.river) { st.river = +e.target.value; float(); window.Foley.play('tick'); } });
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !box || !box.contains(b)) return; const d = b.dataset, i = +d.i;
    if (d.tab) return go(d.tab);
    if (b._mg && b.id !== 'walker') { b._mg.react(); window.Foley.play('slide'); window.Paper.buzz(8); return; }
    switch (d.do) {
      case 'ritual': st.ritual[i] = !st.ritual[i]; window.Paper.seal(b, st.ritual[i], { host: b.closest('.cp-sheet') }); b.closest('li').classList.toggle('done', st.ritual[i]); $('#rn').textContent = st.ritual.filter(Boolean).length; if (st.ritual.every(Boolean)) { const f = b.closest('.cp-sheet'); window.Paper.scraps(f, f.clientWidth / 2, 120); window.Foley.play('chime'); } break;
      case 'star': { const on = !st.stars.has(i); on ? st.stars.add(i) : st.stars.delete(i); b.setAttribute('aria-pressed', on); $('#nsky svg').innerHTML = starLines(); $('#nsay').textContent = `${day(i)}: ${slept(NIGHT[i][2])}`; window.Foley.play('tick'); window.Paper.buzz(6); if (on && !window.Paper.calm()) $('i', b).animate([{ transform: 'scale(.2) rotate(-60deg)' }, { transform: 'none' }], { duration: 420, easing: window.Mascots.SPRING }); break; }
      case 'crack': case 'vault': vault(); break;
      case 'heavier': heavier(); break;
      case 'lighter': st.kg = st.best = 100; draw(); break;
      case 'focus': focusGo(); break;
      case 'sound': S().sound(!window.Foley.isOn); break;
      case 'list': st.list = d.v; st.track = order()[0]; $('#mus').innerHTML = music(); $(`#mus [data-v=${d.v}]`).focus({ preventScroll: true }); window.Foley.play('slide'); break;
      case 'track': st.track = i; $('#mus').innerHTML = music(); $(`#mus [data-do=track][data-i="${i}"]`).focus({ preventScroll: true }); window.Foley.play('slide'); break;
      case 'spin': { const v = $('.sleeve .disc'); if (window.Paper.calm()) v.animate([{ opacity: 1 }, { opacity: .5 }, { opacity: 1 }], { duration: 500 }); else v.animate([{ transform: 'translateX(30px) rotate(0)' }, { transform: 'translateX(52px) rotate(180deg)', offset: .2 }, { transform: 'translateX(52px) rotate(980deg)', offset: .8 }, { transform: 'translateX(30px) rotate(1080deg)' }], { duration: 2400, easing: 'ease-in-out' }); window.Foley.play('chime'); break; }
      case 'mail': sort(d.v === 'yes'); break;
      case 'refill': st.mail = ['', '', '']; $('#mail').innerHTML = letter(); $('#mn').textContent = mails(); break;
      case 'hide': st.hide = !st.hide; b.setAttribute('aria-checked', st.hide); window.Foley.play('tick'); card(); break;
      case 'save': save(); break;
      case 'stamp': { const on = !st.stamps.has(i); on ? st.stamps.add(i) : st.stamps.delete(i); b.setAttribute('aria-pressed', on); $('#pn').textContent = pcount(); if (on) { const h = b.closest('.cp-sheet'), r = b.getBoundingClientRect(), q = h.getBoundingClientRect(), k = q.width / h.offsetWidth; window.Paper.press($('.stp', b)); window.Paper.puff(h, (r.left - q.left + r.width / 2) / k, (r.top - q.top + 45) / k); } else window.Foley.play('slide'); break; }
    }
  });
  window.Screens = {
    mount(el) { box = el; build(); }, size, go, state: st, card, stampSVG,
    /* after the light has settled: what follows the time of day but isn't a colour */
    light() { if (!page || !page.isConnected) return; if (S().tab === 'home' || S().tab === 'gym') { const y = page.scrollTop; draw(); page.scrollTop = y; } else if (S().tab === 'post') card(); },
    sound() { const b = $('#sgo'); if (b) b.innerHTML = S().ic('sound') + (window.Foley.isOn ? T('Sound off', 'Выключить звук') : T('Sound on', 'Включить звук')); }
  };
})();
