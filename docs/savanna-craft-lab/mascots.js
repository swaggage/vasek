/* Dingus (the lion) and Saint Gerald (the cat), as jointed paper puppets.
   Mascots.mount(box, 'dingus', 'focus-lamp') puts one in; .set(state) changes its pose; .react() plays one short reaction.
   Nothing runs between taps: a pose is a CSS transition, a reaction is one Web Animations call that ends and removes itself. */
(function () {
  'use strict';
  const STATES = {
    dingus: { 'morning-ready': 'open', 'focus-lamp': 'open', 'gym-pr-celebrate': 'happy', 'exam-trail-walk': 'open', 'tired-low-readiness': 'half', 'sleep-curled': 'shut' },
    gerald: { 'knitting-scarf': 'open', 'rain-umbrella': 'open', 'cold-scarf-beanie': 'open', 'sunny-chill': 'happy', 'night-dozing': 'shut' }
  };
  const POSE = { 'exam-trail-walk': 'walk', 'sleep-curled': 'curl', 'sunny-chill': 'chill', 'night-dozing': 'doze' };
  const NS = 'http://www.w3.org/2000/svg';
  const calm = () => document.documentElement.classList.contains('cp-calm') || matchMedia('(prefers-reduced-motion:reduce)').matches;
  const SPRING = (window.CSS && CSS.supports('transition-timing-function', 'linear(0,1)')) ? 'linear(0,.42 9%,.86 18%,1.12 28%,1.17 34%,1.1 45%,.99 58%,.97 68%,1)' : 'cubic-bezier(.34,1.56,.64,1)';

  function mount(box, who, state, o = {}) {
    const sym = document.getElementById('mg-' + who); if (!sym || !STATES[who]) throw new Error('No mascot called ' + who);
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'mg'); svg.setAttribute('viewBox', sym.getAttribute('viewBox')); svg.setAttribute('aria-hidden', 'true');
    for (const n of sym.childNodes) svg.append(n.cloneNode(true));
    box.append(svg);
    const all = s => [...svg.querySelectorAll(s)];
    const self = {
      svg, who, state: '',
      set(s) {
        if (!(s in STATES[who]) || s === self.state) return self;
        self.state = s; svg.dataset.state = s; svg.dataset.eyes = STATES[who][s];
        const pose = POSE[s] || (who === 'dingus' ? 'up' : 'sit');
        for (const g of all('.pose')) g.classList.toggle('on', g.classList.contains(pose));
        for (const g of all('.p')) if (!g.classList.contains('pose')) g.classList.toggle('on', g.classList.contains('p-' + s));
        return self;
      },
      /* one small answer to a tap; resolves when it is over */
      react() {
        if (self.busy) return self.busy;
        const live = svg.querySelector('.pose.on'), one = s => live.querySelector(s), A = [], sleepy = STATES[who][self.state] === 'shut';
        const go = (el, k, ms, x = {}) => { if (el) A.push(el.animate(k, { duration: ms, easing: 'ease-in-out', ...x })); };
        // a joint keeps its pose underneath, because these are added to it
        const turn = (el, ...deg) => el && go(el, deg.map(d => ({ transform: `rotate(${d}deg)` })), 520, { composite: 'add' });
        if (calm()) go(live, [{ opacity: 1 }, { opacity: .55 }, { opacity: 1 }], 420);
        else {
          if (sleepy) { go(live, [{ transform: 'none' }, { transform: 'translate(0,-3px) scale(1.012,1.025)' }, { transform: 'none' }], 1100, { }); live.style.transformOrigin = '50% 100%'; live.style.transformBox = 'fill-box'; turn(one('.earR'), 0, 16, -4, 12, 0); turn(one('.tail'), 0, -7, 4, 0); }
          else {
            go(svg, [{ transform: 'translateY(0) scale(1)', easing: 'ease-out' }, { transform: 'translateY(4%) scale(1.04,.95)', offset: .16, easing: 'cubic-bezier(.2,.7,.4,1)' }, { transform: 'translateY(-7%) scale(.98,1.03)', offset: .42, easing: 'cubic-bezier(.5,0,.8,.5)' }, { transform: 'translateY(0) scale(1.03,.97)', offset: .7 }, { transform: 'translateY(0) scale(1)' }], 620);
            turn(one('.earL'), 0, -20, 6, -12, 0); turn(one('.earR'), 0, 6, -5, 0); turn(one('.tail'), 0, 14, -10, 6, 0);
            turn(one('.scarf'), 0, 26, -14, 6, 0); turn(one('.umb'), 0, -7, 5, 0); turn(one('.head'), 0, 4, -3, 0);
          }
          for (const e of live.querySelectorAll('.e-open')) if (getComputedStyle(e).opacity !== '0') go(e, [{ transform: 'scaleY(1)' }, { transform: 'scaleY(.08)', offset: .3 }, { transform: 'scaleY(1)', offset: .55 }, { transform: 'scaleY(1)' }], 420);
        }
        if (o.onReact) o.onReact(self);
        return self.busy = Promise.allSettled(A.map(a => a.finished)).then(() => { self.busy = null; });
      },
      remove() { svg.remove(); }
    };
    return self.set(state || Object.keys(STATES[who])[0]);
  }
  /* the puppet as a stand-alone picture, for drawing onto a canvas */
  function toSVGText(m, w, h) {
    const c = m.svg.cloneNode(true), sheet = document.getElementById('mg-css'), rim = document.getElementById('mg-rim');
    for (const g of c.querySelectorAll('.pose:not(.on),.p:not(.on)')) g.remove();
    c.setAttribute('xmlns', NS); c.setAttribute('width', w); c.setAttribute('height', h);
    c.insertAdjacentHTML('afterbegin', `<style>${sheet ? sheet.textContent : ''}.mg *{transition:none!important}</style><defs>${rim ? rim.outerHTML : ''}</defs>`);
    return new XMLSerializer().serializeToString(c);
  }
  window.Mascots = { mount, STATES, SPRING, calm, toSVGText };
})();
