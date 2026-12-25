/* The page around the paper kit: the stage, its controls, the app frame and the drawers of parts. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement, stage = $('#stage');
  const S = window.Show = {
    ru: /(^|[#&])ru\b/.test(location.hash), min: 540, wx: 'clear', dingus: 'auto', gerald: 'auto', xray: false, tab: 'home', wide: innerWidth >= 1000, calm: matchMedia('(prefers-reduced-motion:reduce)').matches, haptics: false,
    T: (en, ru) => S.ru ? ru : en, light: null
  };
  const T = S.T;
  const ic = S.ic = n => `<svg class="cp-ic" viewBox="0 0 24 24" aria-hidden="true"><use class="hi" href="#ic-${n}"/><use class="lo" href="#ic-${n}"/><use href="#ic-${n}"/></svg>`;
  const sealBtn = S.sealBtn = (on, label, data, kind = 'vb-seal') => `<button class="cp-seal" aria-pressed="${on}" aria-label="${label}" ${data}><svg viewBox="0 0 64 64" aria-hidden="true"><use href="#vb-press-here"/></svg><svg class="wax sn" viewBox="0 0 64 64" aria-hidden="true"><use href="#${kind}"/></svg></button>`;
  const LIGHTS = { dawn: ['Dawn', 'Рассвет'], morning: ['Morning', 'Утро'], midday: ['Midday', 'Полдень'], golden: ['Golden hour', 'Золотой час'], dusk: ['Dusk', 'Сумерки'], night: ['Night', 'Ночь'], 'bedside-dim': ['Bedside lamp', 'Ночник'] };
  const WX = { clear: ['Clear', 'Ясно'], 'partly-cloudy': ['Some cloud', 'Облачно'], overcast: ['Overcast', 'Пасмурно'], rain: ['Rain', 'Дождь'], storm: ['Storm', 'Гроза'], fog: ['Fog', 'Туман'], 'windy-cold': ['Windy and cold', 'Ветер и холод'] };
  const POSES = {
    dingus: { 'morning-ready': ['Ready for the day', 'Готов к дню'], 'focus-lamp': ['At the desk', 'За столом'], 'gym-pr-celebrate': ['New record', 'Новый рекорд'], 'exam-trail-walk': ['On the trail', 'На тропе'], 'tired-low-readiness': ['Slept badly', 'Не выспался'], 'sleep-curled': ['Asleep', 'Спит'] },
    gerald: { 'knitting-scarf': ['Knitting', 'Вяжет'], 'rain-umbrella': ['Umbrella', 'С зонтом'], 'cold-scarf-beanie': ['Wrapped up', 'В шапке'], 'sunny-chill': ['Sunbathing', 'Загорает'], 'night-dozing': ['Dozing', 'Дремлет'] }
  };
  const say = S.say = k => T(...k);
  /* who is doing what, if you leave it to them */
  S.poseOf = (who, p = S.light.preset, wx = S.wx) => who === 'dingus' ? { dawn: 'tired-low-readiness', morning: 'morning-ready', midday: 'gym-pr-celebrate', golden: 'exam-trail-walk', dusk: 'focus-lamp', night: 'sleep-curled', 'bedside-dim': 'sleep-curled' }[p]
    : wx === 'rain' || wx === 'storm' ? 'rain-umbrella' : wx === 'windy-cold' ? 'cold-scarf-beanie' : p === 'night' || p === 'bedside-dim' ? 'night-dozing' : p === 'midday' && wx !== 'fog' && wx !== 'overcast' ? 'sunny-chill' : 'knitting-scarf';

  /* ================= the stage ================= */
  const arcY = t => 74 - 40 * Math.sin(Math.PI * t); // the front hill, from midnight on the left to midnight on the right, in px from its top
  let lion, cat, geo = { w: 0, h: 0, top: 120 };
  function buildStage() {
    const L = window.Land, lab = (n, en, ru) => `<b class="lab" data-t="${en}|${ru}"></b>`;
    const cloud = (id, c, side, css) => `<svg class="cl free sn ${c} ${side}" style="${css}" viewBox="${id === 'a' ? '-90 -46 180 70' : '-66 -32 132 52'}" aria-hidden="true"><use href="#pc-cloud-${id}" ${id === 'a' ? 'x="-90" y="-46" width="180" height="70"' : 'x="-66" y="-32" width="132" height="52"'}/></svg>`;
    const sheets = (P, o) => P.map((d, i) => `<path d="${d}" opacity="${o[i]}"/>`).join('');
    const drops = (() => { const d = ['', '', '']; let r = 9; const R = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 84; i++) { const x = R() * 1240, y = R() * 600, l = 16 + R() * 20; for (const k of [0, 600]) d[i % 3] += `M${x.toFixed(0)} ${(y + k).toFixed(0)}l${(-l * .22).toFixed(1)} ${l.toFixed(1)}l2.5 .6l${(l * .22).toFixed(1)} ${(-l).toFixed(1)}z`; } return sheets(d, [.45, .65, .85]); })();
    const flakes = (() => { const d = ['', '', '']; let r = 5; const R = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 46; i++) { const q = (1.4 + R() * 2.4).toFixed(1); d[i % 3] += `M${(R() * 1200).toFixed(0)} ${(R() * 430).toFixed(0)}m-${q} 0a${q} ${q} 0 1 0 ${q * 2} 0a${q} ${q} 0 1 0 -${q * 2} 0`; } return sheets(d, [.4, .6, .8]); })();
    stage.innerHTML = `<div class="cam">
      <div class="st s1 cp-lit" style="--z:0">${L.board('', L.sky() + `<g class="stars">${L.stars()}</g>`)}<div class="orb" id="orb"><span class="sn">${L.sun}</span><span class="mn">${L.moon}</span></div>${lab(1, 'Sky', 'Небо')}</div>
      <div class="st s2 cp-lit" style="--z:1">${cloud('a', 'c1', 'l', 'width:230px;left:calc(50% - 330px);top:27%')}${cloud('b', 'c2', 'r', 'width:170px;left:calc(50% + 40px);top:34%')}${L.board('sn', L.far())}${lab(2, 'Mountains', 'Горы')}</div>
      <div class="st s3 cp-lit" style="--z:2">${cloud('a', 'c3', 'r', 'width:300px;left:calc(50% + 120px);top:20%')}${cloud('b', 'c4', 'l', 'width:250px;left:calc(50% - 210px);top:38%')}${cloud('b', 'c5', 'l', 'width:210px;left:calc(50% - 500px);top:42%')}<div class="bolt"><svg class="free sn" viewBox="-24 -4 48 92" aria-hidden="true"><use href="#pc-bolt" x="-24" y="-4" width="48" height="92"/></svg></div>${L.board('sn', L.mid())}${lab(3, 'Plain', 'Равнина')}</div>
      <div class="st s4" style="--z:3"><div class="nr cp-lit"><div class="fogs"><i></i><i></i><i></i></div>${L.board('sn', L.near())}<div class="glow"></div></div><button class="pup pk cp-lit" data-pup="gerald"></button><button class="pup pl cp-lit" data-pup="dingus"></button>${lab(4, 'Puppets', 'Куклы')}</div>
      <div class="st s5 cp-lit" style="--z:4"><div class="snowy"><svg viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" fill="#fff" aria-hidden="true">${flakes}</svg></div><div class="rainy"><svg viewBox="0 0 1200 1200" preserveAspectRatio="xMidYMid slice" fill="#CFE6F2" aria-hidden="true">${drops}</svg></div>
        <div class="fore" id="fore"><svg class="arc" viewBox="0 0 1000 128" preserveAspectRatio="none" aria-hidden="true"></svg><div class="tufts sn" style="--tr:var(--cp-fore)"></div><div class="hrs cp-num" aria-hidden="true"></div>
        <div class="knob" id="knob" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="1439"><svg class="kd" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 6.500a5.500 5.500 0 1 0 0 11a5.500 5.500 0 1 0 0-11zM11 1h2v3.500h-2zM11 19.500h2V23h-2zM1 11h3.500v2H1zM19.500 11H23v2h-3.500zM3.500 5l1.500-1.500L7.500 6 6 7.500zM16.500 18l1.500-1.500 2.500 2.500-1.500 1.500zM3.500 19L6 16.500 7.500 18 5 20.500zM16.500 6L19 3.500 20.500 5 18 7.500z"/></svg><svg class="kn" viewBox="0 0 24 24" aria-hidden="true"><use href="#ic-sleep"/></svg></div></div>${lab(5, 'The day', 'День')}</div>
    </div><div class="grain"></div><div class="flash" id="flash"></div>
    <div class="over cp-lit"><div class="words"><h1 data-t="Dingus’s paper theatre|Бумажный театр Дингуса"></h1><p class="now"><b class="cp-num" id="clock"></b><span id="lname"></span></p></div>
      <div class="rt"><div class="lang" role="group" aria-label="Language, язык"><button data-lang="en" lang="en">EN</button><button data-lang="ru" lang="ru">RU</button></div><button class="cp-btn xr" id="xray" aria-pressed="false"></button></div></div>`;
    lion = window.Mascots.mount($('.pl', stage), 'dingus', 'morning-ready'); cat = window.Mascots.mount($('.pk', stage), 'gerald', 'knitting-scarf');
    let pts = ''; for (let i = 0; i <= 40; i++) { const t = i / 40; pts += (i ? 'L' : 'M') + (t * 1000).toFixed(0) + ' ' + (arcY(t) + (i % 2 ? .9 : -.7)).toFixed(1); }
    $('.arc', stage).innerHTML = `<g class="ld-sh" fill="none">${[26, 18, 11, 5].map(w => `<path d="${pts}" stroke-width="${w}" vector-effect="non-scaling-stroke"/>`).join('')}</g><path d="${pts}V150H0Z" fill="var(--cp-paper)"/><path d="${pts}" fill="none" stroke="var(--cp-glow)" stroke-opacity=".5" stroke-width="1.800" vector-effect="non-scaling-stroke"/><path d="${pts}" transform="translate(0 9)" fill="none" stroke="var(--cp-ink)" stroke-opacity=".5" stroke-width="1.600" stroke-dasharray="5 5" vector-effect="non-scaling-stroke"/>`;

    let b; window.Paper.drag($('#fore'), e => { toMin(Math.round((e.clientX - b.left) / b.width * 1440)); }, { touch: 'pan-y', start: () => { b = $('#fore').getBoundingClientRect(); grab(); }, end: drop });
    /* the sun and the moon are dragged by how far you move, so you can carry on past sunset without letting go */
    let from = 0, x0 = 0;
    window.Paper.drag($('#orb'), e => toMin(from + (e.clientX - x0) / geo.w * 1010, true), { touch: 'pan-y', lazy: 1, start: e => { from = S.min; x0 = e.clientX; grab(); }, end: drop });
    $('#knob').addEventListener('keydown', e => {
      const step = { ArrowRight: 15, ArrowUp: 15, ArrowLeft: -15, ArrowDown: -15, PageUp: 60, PageDown: -60 }[e.key], to = e.key === 'Home' ? 0 : e.key === 'End' ? 1439 : step ? S.min + step : null;
      if (to == null) return; e.preventDefault(); window.Paper.stopGlide(); toMin(to, true); window.Foley.play('tick'); settle();
    });
    stage.addEventListener('click', e => {
      const p = e.target.closest('.pup'); if (p) { (p.dataset.pup === 'gerald' ? cat : lion).react(); window.Foley.play('slide'); window.Paper.buzz(8); return; }
      if (e.target.closest('button,.fore,.orb,a') || S.xray) return;
      const b = stage.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
      if ((S.wx === 'rain' || S.wx === 'storm') && y > geo.h * .5) return ripple(x, y);
      if (y < geo.h * .55 && S.light.star > .25) window.Paper.shootingStar(stage, { x, y });
    });
    new ResizeObserver(() => { const w = stage.clientWidth, h = stage.clientHeight; if (w !== geo.w || h !== geo.h) measure(); }).observe(stage);
  }
  function measure() {
    geo.w = stage.clientWidth; geo.h = stage.clientHeight; geo.top = $('.words', stage).offsetTop + $('.words', stage).offsetHeight;
    const step = geo.w < 700 ? 180 : 60; let h = ''; for (let m = step; m < 1440; m += step) h += `<i style="left:${m / 14.4}%;top:${(arcY(m / 1440) + 13).toFixed(1)}px"></i><span style="left:${m / 14.4}%;top:${(arcY(m / 1440) + 29).toFixed(1)}px">${window.Lighting.clock(m).slice(0, 2)}</span>`;
    $('.hrs', stage).innerHTML = h;
    $('.tufts', stage).innerHTML = [[.015, 1], [.93, .9], ...(geo.w > 900 ? [[.12, .7], [.86, .75], [.985, 1.2]] : [])].map(([t, s]) => `<svg class="free" style="left:${(t * 100).toFixed(1)}%;top:${(arcY(t) - 46 * s).toFixed(0)}px;margin-left:-48px;scale:${s}" viewBox="-40 -44 80 50" aria-hidden="true"><use href="#pc-grass" x="-40" y="-44" width="80" height="50"/></svg>`).join('');
    stage.dataset.stars = true; const q = $('.words', stage).getBoundingClientRect(); for (const s of $$('.stars>*', stage)) { const r = s.getBoundingClientRect(); s.style.display = r.left < q.right + 6 && r.right > q.left && r.top < q.bottom + 4 ? 'none' : ''; } // no star behind a letter
    if (S.light) place();
  }
  const grab = () => { window.Paper.stopGlide(); window.Paper.buzz(5); }, drop = () => { window.Foley.play('tick'); settle(); };
  function place() { // where the sun or the moon stands, and the little handle on the hill
    const b = S.light.body, hor = geo.h * .6, top = Math.max(geo.top + 66, geo.h * .24), x = b.x * geo.w, y = hor - (hor - top) * b.up;
    $('#orb').style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; if (stage.dataset.day !== String(b.day)) stage.dataset.day = b.day; const lit = S.light.star > 0; if (stage.dataset.stars !== String(lit)) stage.dataset.stars = lit;
    const t = S.min / 1440, kx = Math.max(28, Math.min(geo.w - 28, t * geo.w)); $('#knob').style.transform = `translate(${kx.toFixed(1)}px,${(arcY(kx / geo.w) - 4).toFixed(1)}px)`;
  }

  /* ================= light ================= */
  const zones = () => $$('.cp-lit:not([data-own])'), seen = new Set(); let stamp = 0;
  const eye = new IntersectionObserver(L => { for (const e of L) { e.isIntersecting ? seen.add(e.target) : seen.delete(e.target); if (e.isIntersecting && e.target._lit !== stamp) shine(e.target); } }, { rootMargin: '120px' });
  function shine(z) { z._lit = stamp; window.Lighting.apply(z, S.light); }
  /* one new light for everything on screen; what is off screen gets it when it scrolls in */
  let turn = 0;
  function relight(moving) {
    const was = S.light; S.light = window.Lighting.at(S.min, S.wx); stamp++;
    // while a finger is moving, the sun keeps up on every frame and the layers of paper take turns: a third of them get the new light on each frame.
    // the stage around them waits for the end, because changing it would restyle every layer at once
    if (moving && was) { const Z = [...seen].filter(z => z !== stage), n = Math.ceil(Z.length / 3); for (let i = 0; i < n; i++) shine(Z[turn++ % Z.length]); }
    else for (const z of zones()) if (!was || seen.has(z)) shine(z);
    place(); $('#clock').textContent = window.Lighting.clock(S.min);
    if (!was || was.preset !== S.light.preset || S._ln !== S.ru) { S._ln = S.ru; $('#lname').textContent = say(LIGHTS[S.light.preset]); poses(); chipsNow(); }
    const k = $('#knob'); k.setAttribute('aria-valuenow', S.min); k.setAttribute('aria-valuetext', `${window.Lighting.clock(S.min)}, ${say(LIGHTS[S.light.preset])}`);
  }
  function toMin(m, wrap) { m = Math.round(m); S.min = wrap ? ((m % 1440) + 1440) % 1440 : Math.max(0, Math.min(1439, m)); relight(true); }
  /* after the finger lifts: the parts that follow the time of day but not every pixel of it */
  function settle() { relight(); window.Screens.light(); }
  function goTo(min) { const a = S.min; let b = min; if (b - a > 720) b -= 1440; if (a - b > 720) b += 1440; window.Paper.glide(a, b, 1100, v => toMin(v, true), settle); }
  function poses() {
    const g = S.dingus === 'auto' ? S.poseOf('dingus') : S.dingus, k = S.gerald === 'auto' ? S.poseOf('gerald') : S.gerald; lion.set(g); cat.set(k);
    $('.pl', stage).setAttribute('aria-label', T('Dingus the lion: ', 'Дингус, лев: ') + say(POSES.dingus[g])); $('.pk', stage).setAttribute('aria-label', T('Saint Gerald the cat: ', 'Святой Джеральд, кот: ') + say(POSES.gerald[k]));
  }

  /* ================= weather ================= */
  function pour() { const r = $('.rainy svg', stage); if (!window.Paper.calm()) r.animate([{ transform: 'translate(3%,0)' }, { transform: 'translate(0,50%)' }], { duration: 1500, easing: 'cubic-bezier(.2,.5,.3,1)' }).finished.catch(() => {}); }
  function ripple(x, y) {
    pour(); window.Foley.play('tick'); window.Paper.buzz(5); if (window.Paper.calm()) return;
    const e = document.createElement('div'); e.style.cssText = `position:absolute;left:${x}px;top:${y}px;z-index:6;pointer-events:none`; e.innerHTML = '<i></i><i></i><i></i>'; stage.append(e);
    Promise.allSettled([...e.children].map((c, i) => { c.style.cssText = 'position:absolute;width:104px;height:38px;left:-52px;top:-19px;border-radius:50%;border:3px solid #E4F3FA'; return c.animate([{ transform: 'scale(.1)', opacity: .9 }, { transform: 'scale(1)', opacity: 0 }], { duration: 760, delay: i * 130, easing: 'cubic-bezier(.1,.7,.4,1)', fill: 'both' }).finished; })).then(() => e.remove());
  }
  function gust() {
    if (window.Paper.calm()) return; const e = document.createElement('div'); e.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:6;overflow:hidden'; stage.append(e); const C = ['#E9A650', '#C9543C', '#A9D498', '#FFF3D6'];
    Promise.allSettled(Array.from({ length: 16 }, (_, i) => { const l = document.createElement('i'), y = geo.h * (.24 + Math.random() * .44), s = 9 + Math.random() * 10; l.style.cssText = `position:absolute;left:0;top:${y}px;width:${s}px;height:${s * .6}px;background:${C[i % 4]};clip-path:polygon(0 50%,40% 0,100% 40%,60% 100%)`; e.append(l); return l.animate([{ transform: 'translate(-30px,0) rotate(0)' }, { transform: `translate(${geo.w * .5}px,${-30 + Math.random() * 50}px) rotate(${260 + Math.random() * 200}deg)`, offset: .5 }, { transform: `translate(${geo.w + 40}px,${20 + Math.random() * 60}px) rotate(${700 + Math.random() * 300}deg)` }], { duration: 1300 + Math.random() * 700, delay: Math.random() * 300, easing: 'cubic-bezier(.4,.1,.7,.9)', fill: 'both' }).finished; })).then(() => e.remove());
  }
  function weather(w) {
    S.wx = stage.dataset.wx = w; root.classList.toggle('cp-frost', w === 'windy-cold'); S._ln = null; relight(); settle();
    if (w === 'rain') pour(); if (w === 'windy-cold') gust();
    if (w === 'storm') { pour(); if (!window.Paper.calm()) $('#flash').animate([{ opacity: 0 }, { opacity: .42, offset: .12 }, { opacity: 0 }], { duration: 620, easing: 'ease-out' }); } // one soft flash, only because you asked for a storm
  }

  /* ================= controls ================= */
  const chip = (attr, k, n, on) => `<button class="chip" data-${attr}="${k}" aria-pressed="${on}">${n}</button>`;
  const sw = (id, b, small, on) => `<div class="sw"><span id="l-${id}"><b>${b}</b><small>${small}</small></span><button class="cp-switch" role="switch" id="${id}" aria-checked="${on}" aria-labelledby="l-${id}"><svg viewBox="0 0 32 32" class="sn" aria-hidden="true"><use href="#vb-button"/></svg></button></div>`;
  const AMB = { rain: ['Rain on the tent', 'Дождь по палатке'], pages: ['Turning pages', 'Шелест страниц'], crickets: ['Night crickets', 'Ночные сверчки'], hum: ['Desk lamp hum', 'Гул лампы'] };
  const muteName = () => window.Foley.muted ? T('Unmute', 'Вернуть звук') : T('Mute everything', 'Заглушить всё');
  S.mixer = () => `<div class="mix">${Object.keys(AMB).map(k => { const v = Math.round(window.Foley.level[k] * 100); return `<label><span>${say(AMB[k])}</span><input type="range" min="0" max="100" step="5" value="${v}" data-amb="${k}" style="--v:${v}%"><output class="cp-num">${v}</output></label>`; }).join('')}<button class="cp-btn" data-mute>${muteName()}</button></div>`;
  function controls() {
    $('#controls').innerHTML = `<div class="in"><div class="cp-sheet front desk">
      <div class="grp" style="gap:20px"><div class="grp"><h3>${T('Time of day', 'Время суток')}</h3><div class="chips" role="group">${Object.keys(LIGHTS).map(k => chip('light', k, say(LIGHTS[k]), S.light.preset === k)).join('')}</div></div>
        <div class="grp"><h3>${T('Weather', 'Погода')}</h3><div class="chips" role="group">${Object.keys(WX).map(k => chip('wx', k, say(WX[k]), S.wx === k)).join('')}</div></div></div>
      <div class="grp" style="gap:20px">${['dingus', 'gerald'].map(w => `<div class="grp"><h3>${w === 'gerald' ? T('Saint Gerald', 'Святой Джеральд') : T('Dingus', 'Дингус')}</h3><div class="chips" role="group">${chip(w, 'auto', T('Follow the day', 'По времени суток'), S[w] === 'auto')}${Object.keys(POSES[w]).map(k => chip(w, k, say(POSES[w][k]), S[w] === k)).join('')}</div></div>`).join('')}</div>
      <div class="grp" style="gap:12px"><div class="sws">${sw('calm', T('Calm motion', 'Спокойные движения'), T('Fades instead of slides and springs', 'Плавное появление вместо прыжков'), S.calm)}
        ${sw('haptics', T('Buzz on tap', 'Вибрация'), 'vibrate' in navigator ? T('Short taps, on phones that can', 'Короткий отклик, если телефон умеет') : T('This browser can’t', 'Этот браузер не умеет'), S.haptics)}
        ${sw('sound', T('Paper sounds', 'Звуки бумаги'), T('Off until you switch it on', 'Выключены, пока не включишь'), window.Foley.isOn)}</div>
        <div id="mixbox" ${window.Foley.isOn ? '' : 'hidden'}><h3 style="margin:4px 0;font-size:18px">${T('Background', 'Фон')}</h3>${S.mixer()}</div></div>
    </div></div>`;
  }
  function chipsNow() { for (const c of $$('#controls [data-light]')) c.setAttribute('aria-pressed', c.dataset.light === S.light.preset); }
  function press(attr, v) { for (const c of $$(`#controls [data-${attr}]`)) c.setAttribute('aria-pressed', c.dataset[attr] === v); }
  /* sound can be switched on from two places; both follow */
  S.sound = on => { on ? window.Foley.on() : window.Foley.off(); const s = $('#sound'); if (s) s.setAttribute('aria-checked', window.Foley.isOn); const m = $('#mixbox'); if (m) m.hidden = !window.Foley.isOn; window.Screens.sound(); if (window.Foley.isOn) window.Foley.play('slide'); };

  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.lang) { S.ru = d.lang === 'ru'; history.replaceState(null, '', '#' + d.lang); return words(); }
    if (d.light && b.classList.contains('chip')) { window.Foley.play('slide'); return goTo(window.Lighting.HOURS[d.light]); }
    if (d.wx) { window.Foley.play('slide'); press('wx', d.wx); return weather(d.wx); }
    for (const w of ['dingus', 'gerald']) if (d[w]) { S[w] = d[w]; press(w, d[w]); poses(); window.Foley.play('slide'); return; }
    if (b.id === 'xray') { S.xray = !S.xray; if (S.xray) stage.classList.add('deep'); else setTimeout(() => { if (!S.xray) stage.classList.remove('deep'); }, 1000); stage.classList.toggle('xray', S.xray); b.setAttribute('aria-pressed', S.xray); xrayName(); window.Foley.play('slide'); return; }
    if (b.id === 'calm') { S.calm = !S.calm; b.setAttribute('aria-checked', S.calm); root.classList.toggle('cp-calm', S.calm); window.Paper.opt.calm = S.calm || null; return; }
    if (b.id === 'haptics') { S.haptics = window.Paper.opt.haptics = !S.haptics; b.setAttribute('aria-checked', S.haptics); window.Paper.buzz(12); return; }
    if (b.id === 'sound') return S.sound(!window.Foley.isOn);
    if ('mute' in d) { window.Foley.mute(!window.Foley.muted); for (const x of $$('[data-mute]')) x.textContent = muteName(); return; }
    if (d.size) { S.wide = d.size === 'wide'; for (const x of $$('[data-size]')) x.setAttribute('aria-pressed', x === b); return window.Screens.size(); }
    if (d.demo) return demo(b, d.demo);
    if (b.dataset.zoo) { const m = zoo.get(b); if (m) m.react(); window.Paper.buzz(8); window.Foley.play('slide'); }
  });
  document.addEventListener('input', e => { const t = e.target, k = t.dataset.amb; if (!k) return; window.Foley.set(k, t.value / 100); for (const i of $$(`[data-amb=${k}]`)) { i.value = t.value; i.style.setProperty('--v', t.value + '%'); i.nextElementSibling.textContent = t.value; } });

  /* ================= the drawers: every part by itself ================= */
  const zoo = new Map();
  const ICONS = { home: ['Home', 'Дом'], sleep: ['Sleep', 'Сон'], money: ['Money', 'Деньги'], gym: ['Gym', 'Зал'], food: ['Food', 'Еда'], focus: ['Focus', 'Фокус'], weather: ['Weather', 'Погода'], inbox: ['Inbox', 'Входящие'], music: ['Music', 'Музыка'], review: ['Review', 'Обзор'], settings: ['Settings', 'Настройки'], back: ['Back', 'Назад'], add: ['Add', 'Добавить'], lock: ['Lock', 'Закрыть'], unlock: ['Unlock', 'Открыть'], swap: ['Swap', 'Заменить'], share: ['Share', 'Отправить'], postcard: ['Postcard', 'Открытка'], stamps: ['Stamps', 'Марки'], sound: ['Sound', 'Звук'] };
  const DIOS = { 'inbox-empty': ['Nothing in the basket', 'Корзина пуста'], 'gym-empty': ['No workout logged yet', 'Тренировок пока нет'], 'money-locked': ['Money is sealed', 'Деньги под печатью'], 'first-star': ['Your first night', 'Твоя первая ночь'], 'offline-camp': ['No signal. Everything is still here', 'Нет сети. Всё на месте'], 'zero-spend': ['Nothing spent today', 'Сегодня без трат'] };
  S.dio = (k, label) => `<svg class="dio sn" viewBox="0 0 320 200" role="img" aria-label="${label}"><use href="#sn-${k}"/></svg>`;
  function parts() {
    zoo.clear();
    $('#parts').innerHTML = `<div class="in shelf">
      <section><h2>${T('Paper', 'Бумага')}</h2><p class="lead mut">${T('Three heights, thread, tape and torn edges. Move the sun at the top and every shadow here turns with it.', 'Три высоты, нить, скотч и рваный край. Подвинь солнце наверху — и все тени здесь повернутся.')}</p>
        <div class="swat"><div class="cp-sheet flat"><h3>${T('Lying flat', 'Лежит')}</h3></div><div class="cp-sheet alt cp-peel" tabindex="0"><h3>${T('A sheet', 'Лист')}</h3><p class="mut">${T('Point at it or press it', 'Наведи или нажми')}</p></div><div class="cp-sheet front"><h3>${T('Held up', 'Приподнят')}</h3></div><div class="cp-sheet cp-stitch"><h3>${T('Stitched', 'Прошит')}</h3></div><div class="cp-sheet card"><svg class="cp-tape" viewBox="0 0 92 30" aria-hidden="true"><use href="#cp-washi"/></svg><h3>${T('Taped card', 'На скотче')}</h3></div></div>
        <div class="cp-torn" style="--torn:var(--cp-land);margin-top:26px"></div></section>
      <section class="cp-later"><h2>${T('Three verbs', 'Три действия')}</h2><p class="lead mut">${T('Instead of a tick, a switch and a padlock.', 'Вместо галочки, переключателя и замка.')}</p>
        <div class="verbs"><div class="cp-sheet vb">${sealBtn(false, T('Press the seal', 'Поставить печать'), 'data-demo="seal"')}<div><h3>${T('Seal it', 'Запечатать')}</h3><p class="mut">${T('Done', 'Готово')}</p></div></div>
          <div class="cp-sheet alt vb"><button class="cp-switch" role="switch" aria-checked="true" data-demo="switch" aria-label="${T('Sewn switch', 'Пришитый переключатель')}"><svg viewBox="0 0 32 32" class="sn" aria-hidden="true"><use href="#vb-button"/></svg></button><div><h3>${T('Slide the button', 'Сдвинуть пуговицу')}</h3><p class="mut">${T('On or off', 'Вкл. или выкл.')}</p></div></div>
          <div class="cp-sheet vb"><button class="lk" aria-pressed="true" data-demo="lock" aria-label="${T('Folded shut', 'Сложено')}"><span class="b"></span><span class="f"></span><svg class="w sn" viewBox="0 0 64 64" aria-hidden="true"><use href="#vb-seal-paw"/></svg></button><div><h3>${T('Fold it shut', 'Сложить')}</h3><p class="mut">${T('Locked or open', 'Закрыто или открыто')}</p></div></div></div></section>
      <section class="cp-later"><h2>${T('Dingus', 'Дингус')}</h2><p class="lead mut">${T('One puppet with pinned joints, six poses. Tap him.', 'Одна кукла на шарнирах, шесть поз. Нажми на него.')}</p><div class="zoo">${Object.keys(POSES.dingus).map(k => `<figure><button class="pup" data-zoo="dingus ${k}" aria-label="${say(POSES.dingus[k])}"></button><figcaption>${say(POSES.dingus[k])}</figcaption></figure>`).join('')}</div></section>
      <section class="cp-later"><h2>${T('Saint Gerald', 'Святой Джеральд')}</h2><p class="lead mut">${T('Five poses. His fur can take your companion’s colours.', 'Пять поз. Шерсть может взять цвета твоего питомца.')}</p><div class="zoo">${Object.keys(POSES.gerald).map(k => `<figure><button class="pup" data-zoo="gerald ${k}" aria-label="${say(POSES.gerald[k])}"></button><figcaption>${say(POSES.gerald[k])}</figcaption></figure>`).join('')}</div></section>
      <section class="cp-later"><h2>${T('Quiet moments', 'Тихие моменты')}</h2><p class="lead mut">${T('What a screen shows when there is nothing to show.', 'Что показывает экран, когда показывать нечего.')}</p><div class="dios">${Object.keys(DIOS).map(k => `<figure>${S.dio(k, say(DIOS[k]))}<figcaption>${say(DIOS[k])}</figcaption></figure>`).join('')}</div></section>
      <section class="cp-later"><h2>${T('Icons', 'Значки')}</h2><p class="lead mut">${T('Twenty holes cut in card.', 'Двадцать прорезей в картоне.')}</p><div class="ics">${Object.keys(ICONS).map(k => `<div>${ic(k)}<span>${say(ICONS[k])}</span></div>`).join('')}</div></section>
      <p class="mut">${T('Everything here is made up: Alex, the amounts, the songs and the exam.', 'Всё здесь выдумано: Алекс, суммы, песни и экзамен.')}</p></div>`;
    for (const b of $$('[data-zoo]')) { const [w, s] = b.dataset.zoo.split(' '); zoo.set(b, window.Mascots.mount(b, w, s)); }
  }
  function demo(b, k) {
    if (k === 'seal') return window.Paper.seal(b, b.getAttribute('aria-pressed') !== 'true', { host: b.closest('.cp-sheet') });
    if (k === 'switch') { b.setAttribute('aria-checked', b.getAttribute('aria-checked') !== 'true'); window.Paper.buzz(8); return window.Foley.play('tick'); }
    const shut = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', shut); b.setAttribute('aria-label', shut ? T('Folded shut', 'Сложено') : T('Open', 'Открыто')); window.Foley.play(shut ? 'stamp' : 'crack'); window.Paper.buzz(shut ? 12 : 8);
  }

  /* ================= words ================= */
  function xrayName() { const [a, b] = S.xray ? [T('Put it back together', 'Собрать обратно'), T('Close', 'Собрать')] : [T('Pull the layers apart', 'Разобрать на слои'), T('Layers', 'Слои')]; $('#xray').innerHTML = `<span class="lg">${a}</span><span class="sm" aria-hidden="true">${b}</span>`; $('#xray').setAttribute('aria-label', a); }
  function words() {
    root.lang = S.ru ? 'ru' : 'en'; document.title = T('Savanna craft lab', 'Мастерская саванны');
    for (const e of $$('[data-t]')) e.textContent = T(...e.dataset.t.split('|')); for (const b of $$('[data-lang]')) b.setAttribute('aria-pressed', (b.dataset.lang === 'ru') === S.ru);
    $('#knob').setAttribute('aria-label', T('Time of day', 'Время суток')); $('#controls').setAttribute('aria-label', T('Controls', 'Настройки сцены')); xrayName();
    S._ln = null; relight(); measure(); controls();
    $('#preview').innerHTML = `<div class="in"><div class="pvbar"><div><h2>${T('The same paper, in the app', 'Та же бумага в приложении')}</h2><p class="mut" style="margin-top:6px">${T('Six screens you can use. Alex is made up.', 'Шесть живых экранов. Алекс выдуман.')}</p></div><div class="chips" role="group"><button class="chip" data-size="phone" aria-pressed="${!S.wide}">${T('Phone, 390', 'Телефон, 390')}</button><button class="chip" data-size="wide" aria-pressed="${S.wide}">${T('Laptop, 1280', 'Ноутбук, 1280')}</button></div></div><div class="fit" id="fit"></div></div>`;
    window.Screens.mount($('#fit')); parts(); watch();
  }
  function watch() { eye.disconnect(); seen.clear(); for (const z of zones()) { shine(z); eye.observe(z); } }
  S.watch = watch;

  /* ================= start ================= */
  root.classList.toggle('cp-calm', S.calm); if (S.calm) window.Paper.opt.calm = true;
  window.Paper.opt.sound = k => window.Foley.play(k);
  const q = new URLSearchParams(location.search); if (q.has('t')) S.min = +q.get('t') || 0; if (WX[q.get('wx')]) S.wx = q.get('wx'); if (q.has('tab')) S.tab = q.get('tab'); if (q.has('wide')) S.wide = q.get('wide') === '1'; // for pictures and tests
  window.Textures.grain(); buildStage(); stage.dataset.wx = S.wx; root.classList.toggle('cp-frost', S.wx === 'windy-cold'); words();
})();
