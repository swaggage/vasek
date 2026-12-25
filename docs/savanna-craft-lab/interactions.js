/* Things you can do to paper: press a seal, throw scraps, send one shooting star, drag the light, swap a page.
   Every effect is a single run that cleans up after itself. Between touches there is no frame loop, no timer and no leftover element. */
(function () {
  'use strict';
  const opt = { haptics: false, calm: null, sound: () => {} };
  const calm = () => opt.calm != null ? opt.calm : document.documentElement.classList.contains('cp-calm') || matchMedia('(prefers-reduced-motion:reduce)').matches;
  const linear = !!(window.CSS && CSS.supports('transition-timing-function', 'linear(0,1)'));
  const PRESS = linear ? 'linear(0,.55 10%,1.08 20%,1.24 27%,1.12 38%,.95 52%,.98 64%,1.01 78%,1)' : 'cubic-bezier(.3,1.7,.5,1)';
  /* a buzz only if it was switched on, the browser can, and a finger has already touched the page */
  function buzz(p = 8) { if (!opt.haptics || typeof navigator.vibrate !== 'function') return false; if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return false; try { return navigator.vibrate(p); } catch { return false; } }

  /* a layer for loose pieces. It goes away with the last of them */
  function layer(host) {
    let l = host.querySelector(':scope > .cp-loose');
    if (!l) { l = document.createElement('div'); l.className = 'cp-loose'; l.setAttribute('aria-hidden', 'true'); l.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:6'; host.append(l); }
    return l;
  }
  function done(l, A) { return Promise.allSettled(A.map(a => a.finished)).then(() => { for (const a of A) if (a.effect && a.effect.target) a.effect.target.remove(); if (l.isConnected && !l.childElementCount) l.remove(); }); }

  const SCRAP = ['polygon(0 12%,92% 0,100% 84%,14% 100%)', 'polygon(50% 0,100% 100%,0 82%)', 'polygon(0 30%,100% 0,88% 70%,10% 100%)', 'polygon(20% 0,100% 26%,74% 100%,0 70%)'], INKS = ['#FFB25E', '#F58E6C', '#A9D498', '#6CC5DA', '#C9BAF5', '#FFF3D6', '#C9432F'];
  /* paper scraps, thrown once from a point inside host (which must be position:relative) */
  function scraps(host, x, y, o = {}) {
    const l = layer(host), A = [], n = calm() ? 10 : o.n || 34, pow = o.power || 1;
    for (let i = 0; i < n; i++) {
      const e = document.createElement('i'), s = 7 + Math.random() * 10, a = -Math.PI / 2 + (Math.random() - .5) * 2.5, v = (70 + Math.random() * 150) * pow, dx = Math.cos(a) * v, up = Math.sin(a) * v, fall = 120 + Math.random() * 170, r = (Math.random() - .5) * 900;
      e.style.cssText = `position:absolute;left:${x - s / 2}px;top:${y - s / 2}px;width:${s}px;height:${s * (.6 + Math.random() * .8)}px;background:${INKS[i % INKS.length]};clip-path:${SCRAP[i % 4]}`; l.append(e);
      if (calm()) A.push(e.animate([{ opacity: 0, transform: `translate(${dx * .7}px,${up * .6}px)` }, { opacity: 1, transform: `translate(${dx * .7}px,${up * .6}px)`, offset: .3 }, { opacity: 0, transform: `translate(${dx * .7}px,${up * .6}px)` }], { duration: 700, fill: 'both' }));
      else A.push(e.animate([{ transform: 'translate(0,0) rotate(0) scale(.4)', easing: 'cubic-bezier(.12,.8,.4,1)' }, { transform: `translate(${dx}px,${up}px) rotate(${r * .45}deg) rotateX(${r * .5}deg) scale(1)`, offset: .36, easing: 'cubic-bezier(.45,.05,.75,.6)' }, { opacity: 1, offset: .8 }, { transform: `translate(${dx * 1.35}px,${up + fall}px) rotate(${r}deg) rotateX(${r * 1.6}deg)`, opacity: 0 }], { duration: 1050 + Math.random() * 500, fill: 'both' }));
    }
    return done(l, A);
  }
  /* the little ring of ink a stamp leaves in the air */
  function puff(host, x, y, color = '#C9432F') {
    if (calm()) return Promise.resolve();
    const l = layer(host), A = [];
    for (let i = 0; i < 9; i++) {
      const e = document.createElement('i'), a = i / 9 * Math.PI * 2 + Math.random() * .4, s = 4 + Math.random() * 5, d = 27 + Math.random() * 15;
      e.style.cssText = `position:absolute;left:${x - s / 2}px;top:${y - s / 2}px;width:${s}px;height:${s}px;border-radius:50%;background:${color}`; l.append(e);
      A.push(e.animate([{ transform: `translate(${Math.cos(a) * 16}px,${Math.sin(a) * 16}px) scale(1)`, opacity: .85 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) scale(.2)`, opacity: 0 }], { duration: 380 + Math.random() * 140, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'both' }));
    }
    return done(l, A);
  }

  /* a wax seal on a .cp-seal button (aria-pressed says whether it is there) */
  function seal(btn, on, o = {}) {
    btn.setAttribute('aria-pressed', on); if (!on) { opt.sound('slide'); buzz(6); return Promise.resolve(); }
    const w = btn.querySelector('.wax'); opt.sound(o.sound || 'stamp'); buzz(o.buzz || 12); if (!w) return Promise.resolve();
    if (calm()) return w.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 }).finished;
    const turn = (o.turn != null ? o.turn : -6 + Math.random() * 10).toFixed(1); btn.style.setProperty('--turn', turn + 'deg');
    const host = o.host || btn.offsetParent || btn, b = btn.getBoundingClientRect(), h = host.getBoundingClientRect(), k = host.offsetWidth ? h.width / host.offsetWidth : 1; puff(host, (b.left - h.left + b.width / 2) / k + host.scrollLeft, (b.top - h.top + b.height / 2) / k + host.scrollTop, o.ink);
    return w.animate([{ opacity: 0, transform: `scale(1.85) rotate(${turn - 16}deg)` }, { opacity: 1, offset: .12 }, { opacity: 1, transform: `scale(1) rotate(${turn}deg)` }], { duration: 430, easing: PRESS }).finished;
  }
  /* press an element down as if it were a rubber stamp */
  function press(el, o = {}) {
    opt.sound(o.sound || 'stamp'); buzz(o.buzz || 12);
    return calm() ? el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 }).finished : el.animate([{ opacity: 0, transform: `scale(1.7) rotate(${o.from || 9}deg)` }, { opacity: 1, offset: .14 }, { opacity: 1, transform: 'none' }], { duration: 460, easing: PRESS }).finished;
  }

  let flying = null;
  /* one paper shooting star across host, then nothing */
  function shootingStar(host, o = {}) {
    if (flying) return flying;
    const l = layer(host), e = document.createElement('div'), w = host.clientWidth, x = o.x != null ? o.x : w * .25, y = o.y != null ? o.y : 60, go = x > w / 2 ? -1 : 1;
    e.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:0;height:0`;
    e.innerHTML = `<svg width="150" height="40" viewBox="-130 -20 150 40" style="position:absolute;left:-130px;top:-20px;overflow:visible"><path d="M-126 1L0 -7L-6 0L0 7Z" fill="#FFF3D6" opacity=".28"/><path d="M-84 0L0 -4L0 4Z" fill="#FFD98A" opacity=".75"/><path d="M0 -14L4 -4L14 -3L6 3L9 13L0 7L-9 13L-6 3L-14 -3L-4 -4Z" fill="#FFF0C4"/><path d="M0 -14L4 -4L14 -3L0 1Z" fill="#fff" opacity=".7"/></svg>`;
    l.append(e); opt.sound('chime'); buzz(6);
    const ang = go > 0 ? 24 : 156, A = [e.animate(calm() ? [{ opacity: 0, transform: `translate(${go * 60}px,30px) rotate(${ang}deg)` }, { opacity: 1, offset: .4, transform: `translate(${go * 60}px,30px) rotate(${ang}deg)` }, { opacity: 0, transform: `translate(${go * 60}px,30px) rotate(${ang}deg)` }] :
      [{ opacity: 0, transform: `rotate(${ang}deg) scale(.5)` }, { opacity: 1, offset: .15 }, { opacity: 1, offset: .7 }, { opacity: 0, transform: `translate(${go * 330}px,${330 * .445}px) rotate(${ang}deg) scale(1)` }], { duration: calm() ? 900 : 1150, easing: 'cubic-bezier(.3,.1,.5,1)', fill: 'both' })];
    return flying = done(l, A).then(() => { flying = null; });
  }

  /* dragging: however many pointer events arrive, move() runs at most once a frame, and only while a finger is down */
  function drag(el, move, o = {}) {
    let id = null, last = null, due = 0;
    const run = () => { due = 0; if (last) move(last); };
    el.style.touchAction = o.touch || 'none';
    el.addEventListener('pointerdown', e => { if (e.button || (o.when && !o.when(e))) return; id = e.pointerId; try { el.setPointerCapture(id); } catch { /* the pointer is already gone */ } if (o.start) o.start(e); last = e; if (!o.lazy) run(); });
    el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; last = e; if (!due) due = requestAnimationFrame(run); });
    const end = e => { if (e.pointerId !== id) return; id = null; if (due) { cancelAnimationFrame(due); run(); } last = null; if (o.end) o.end(e); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }
  /* a number that glides once from a to b and stops. In calm mode it simply arrives */
  let gliding = 0;
  function glide(a, b, ms, step, then) {
    cancelAnimationFrame(gliding); if (calm() || document.hidden || ms <= 0) { gliding = 0; step(b); if (then) then(); return; }
    let t0 = 0; const f = t => { t0 = t0 || t; const k = Math.min(1, (t - t0) / ms), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; step(a + (b - a) * e); if (k < 1) gliding = requestAnimationFrame(f); else { gliding = 0; if (then) then(); } };
    gliding = requestAnimationFrame(f);
  }
  const stopGlide = () => { cancelAnimationFrame(gliding); gliding = 0; };

  /* change a page: a view transition where there is one, a short fade where there isn't */
  function swap(box, change) {
    if (document.startViewTransition && !document.hidden) { const v = document.startViewTransition(change); v.ready.catch(() => {}); return v.finished.catch(() => {}); }
    change(); return box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' }).finished.catch(() => {});
  }
  window.Paper = { opt, calm, buzz, scraps, puff, seal, press, shootingStar, drag, glide, stopGlide, swap };
})();
