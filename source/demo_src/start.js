/* =====================================================================================================
   DEMO MODE, 3 of 3: STARTING IT, AND THE BAR
   index.html loads demo.js instead of shell.js when the address has ?demo=<number>. That number makes the life (seed.js), so a
   refresh brings the same one back and Shuffle is only another number. The address also remembers what you chose inside the demo:
   lang, look, theme and at (the screen Shuffle was pressed on). Leaving the demo is opening the address without all that: the real
   app then starts as always, because nothing of its own was touched.
   ===================================================================================================== */
(() => {
  const V0 = '__VERSION__', Q = new URLSearchParams(location.search), HOME = location.pathname, root = document.documentElement, one = (v, L, or) => L.includes(v) ? v : or, word = v => /^[a-z]+(\.[a-z]+)?$/i.test(v || '') ? v : ''; // the address can hold anything
  const seed = Math.abs(parseInt(Q.get('demo'), 10)) % 1e6 || 1, fresh = () => { let n = seed; while (n === seed) n = 1 + Math.floor(Math.random() * 999998); return n; };
  const leave = () => location.replace(HOME + '#back'); // app.js takes the mark off again and opens without the start-up show
  const M = { lang: one(Q.get('lang') || demoReal('vasek.lang'), ['ru', 'en'], /^ru/i.test(navigator.language || '') ? 'ru' : 'en'), look: one(Q.get('look') || demoReal('vasek.look'), ['savanna', 'today'], 'savanna'), theme: word(Q.get('theme')) || word(demoReal('vasek.theme')) || 'garnet' };
  const ru = () => M.lang === 'ru', T = (en, r) => ru() ? r : en, asked = {}; for (const k of ['lang', 'look', 'theme']) if (Q.get(k)) asked[k] = M[k];
  const address = (n, more) => HOME + '?' + new URLSearchParams({ demo: n, ...asked, ...more });
  const say = m => window.toast && toast(m || T('That leads out of the demo, so it’s switched off here', 'Это ведёт из демо наружу, поэтому здесь отключено'));
  const heard = (k, v) => { // the app keeps these three in localStorage; here they go into the address, so a refresh keeps them too
    k = k.replace('vasek.', ''); if (!(k in M) || M[k] === v) return; const words = k === 'lang'; M[k] = asked[k] = v; history.replaceState(null, '', address(seed));
    if (words) setTimeout(() => location.reload(), 60); // the made-up life is written in one language
  };
  let made;
  try {
    const z = { la: 51.5, lo: -new Date(new Date().getFullYear(), 0, 1).getTimezoneOffset() / -4 }; // the sun should rise at a sensible time on this clock
    made = demoSeed({ seed, ru: ru(), zone: z }); const uid = DEMO_UID, now = Date.now(); Object.assign(made.docs['data/users/' + uid + '/planner'].settings, { look: M.look, theme: M.theme });
    demoWall({
      heard, say, place: made.place,
      local: { 'vasek.lang': M.lang, 'vasek.look': M.look, 'vasek.theme': M.theme, 'vasek.keepask': '1', 'vasek.swhint': '1', 'vasek.mlno': '1', 'vasek.copyAt': String(now), 'dingus.sp': JSON.stringify({ on: true, id: '', who: uid, re: 'demo', ac: 'demo', exp: now + 864e5, at: now - 9 * 864e5 }) },
      answer: u => { const s = u.match(/^https:\/\/api\.spotify\.com\/v1\/me\/(player\/recently-played|top\/tracks.*time_range=(\w+))/); return s ? s[2] ? made.music.top(s[2]) : made.music.recent : /^https:\/\/api\.open-meteo\.com\//.test(u) ? demoSky(made.sky, made.place) : null; },
    });
    const db = demoDb(made.docs), me = { id: async () => uid, isOwner: async () => true, canEdit: async () => true, can: async () => true };
    const files = { save: async () => { say(T('Nothing is saved from the demo', 'Из демо ничего не сохраняется')); throw { code: 'declined' }; } };
    window.claude = { use: async n => n === 'db' ? db : n === 'user' ? me : n === 'downloads' ? files : null };
    window.DINGUS_DEMO = { seed, town: made.place, say }; // app.js looks for this in demo.js (the town, Settings) and spotify.js (no sign-in)
  } catch (e) { console.warn('Dingus demo', e); leave(); return; }

  /* ---------- the bar ---------- */
  const css = document.createElement('style'); css.textContent = `
html{--demoh:46px;--demot:env(safe-area-inset-top,0px)}
html.demo body{height:calc(100% - var(--demoh) - var(--safe-area-inset-top,var(--demot)));margin-top:calc(var(--demoh) + var(--safe-area-inset-top,var(--demot)))}
html.demo #app{padding-top:4px}
html.demo :is(.scrim,.night,#boot,.grow){top:calc(var(--demoh) + var(--safe-area-inset-top,var(--demot)))}
#demobar{position:fixed;inset:0 0 auto;z-index:140;box-sizing:border-box;height:calc(var(--demoh) + var(--safe-area-inset-top,var(--demot)));padding:var(--safe-area-inset-top,var(--demot)) max(8px,var(--safe-area-inset-right,0px)) 0 max(14px,var(--safe-area-inset-left,0px));display:flex;align-items:center;gap:6px;background:#FFD27A;color:#2B1A0E;font:700 14px/1.15 var(--body,"Nunito"),system-ui,sans-serif}
#demobar::after{content:"";position:absolute;left:0;right:0;top:100%;height:6px;background:conic-gradient(from 135deg at 50% 0,#FFD27A 90deg,transparent 0) 0 0/12px 6px;pointer-events:none}
#demobar p{flex:1;min-width:0;margin:0;display:flex;align-items:center;gap:8px;white-space:nowrap}
#demobar p span{overflow:hidden;text-overflow:ellipsis}
#demobar svg{width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
#demobar button{flex:none;display:inline-flex;align-items:center;gap:6px;height:44px;padding:0 2px;background:none;border:0;color:inherit;font:inherit;font-weight:800;cursor:pointer}
#demobar button b{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 12px;border-radius:16px;background:rgba(43,26,14,.13);font-weight:800;transition:transform .16s ease-out}
#demobar button svg{width:17px;height:17px}
#demobar .demo-x b{background:#2B1A0E;color:#FFE9BF}
#demobar button:active b{transform:scale(.95)}
#demobar button:focus-visible{outline:none}#demobar button:focus-visible b{outline:3px solid #2B1A0E;outline-offset:2px}
@media (hover:hover) and (pointer:fine){#demobar button:hover b{background:rgba(43,26,14,.22)}#demobar .demo-x:hover b{background:#47301D}}
@media (max-width:460px){#demobar .more{display:none}}
@media (max-width:374px){#demobar .demo-s b{padding:0 9px}#demobar .demo-s span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}}
.msart{background:var(--dq,var(--s3))}
.msl li:nth-child(4n+1) .msart,.swl li:nth-child(3n+1) .msart{--dq:linear-gradient(135deg,#E2678F,#7A3B69)}.msl li:nth-child(4n+2) .msart,.swl li:nth-child(3n+2) .msart{--dq:linear-gradient(135deg,#5EC4FF,#2F5FA8)}
.msl li:nth-child(4n+3) .msart,.swl li:nth-child(3n) .msart{--dq:linear-gradient(135deg,#8EE5BE,#2F7D63)}.msl li:nth-child(4n) .msart,.msart.big{--dq:linear-gradient(135deg,#FFC94D,#C2611F)}`;
  document.head.appendChild(css); root.classList.add('demo');
  const bar = document.createElement('div'); bar.id = 'demobar'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', T('Demo', 'Демо')); bar.setAttribute('translate', 'no');
  bar.innerHTML = `<p><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 13.500c1-2 2.500-3 4-3s3 1 4 3c1.200 2.200 2 3 2 4.600a2.400 2.400 0 0 1-3.200 2.200c-1.900-.6-3.700-.6-5.600 0A2.400 2.400 0 0 1 6 18.100c0-1.600.8-2.400 2-4.600z"/><path d="M5 9.500v1M9.300 4.500v1.500M14.700 4.500v1.500M19 9.500v1"/></svg><span>${T('Demo<span class="more"> · everything here is made up</span>', 'Демо<span class="more"> · здесь всё выдумано</span>')}</span></p>` +
    `<button type="button" class="demo-s"><b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h3.500c5 0 6 10 11 10H21M3 17h3.500c1.700 0 2.900-1.200 3.900-2.700M13.600 9.700C14.600 8.200 15.800 7 17.500 7H21M18 4l3 3-3 3M18 14l3 3-3 3"/></svg><span>${T('Shuffle', 'Перемешать')}</span></b></button><button type="button" class="demo-x"><b>${T('Exit demo', 'Выйти')}</b></button>`;
  if (ru()) bar.querySelector(".demo-x").setAttribute('aria-label', 'Выйти из демо');
  const where = () => { const S = window.__vasekT && __vasekT.S; return S ? S.view === 'life' ? 'life' + (S.life ? '.' + S.life : '') : S.view : 'home'; }, shuffle = () => location.replace(address(fresh(), { at: where() }));
  bar.querySelector(".demo-s").onclick = shuffle; bar.querySelector(".demo-x").onclick = leave; document.body.prepend(bar);

  /* ---------- the app itself ---------- */
  const back = word(Q.get('at')), boot = document.getElementById('boot'); if (back && boot) boot.remove(); // only the first time, not after every Shuffle
  if (back) { asked.at = back; history.replaceState(null, '', address(seed)); delete asked.at; }
  const s = document.createElement('script'); s.src = 'app.js?v=' + V0; s.onerror = leave;
  s.onload = () => {
    window.VASEK_HOST = { version: V0, email: '', syncText: T('This is the demo. Nothing here is saved, and your own data isn’t touched.', 'Это демо. Здесь ничего не сохраняется, и твои данные не затронуты.'), demo: shuffle, leave }; // after app.js has run, so its check for half-finished updates doesn't start
    const [view, part] = String(back || '').split('.'); if (view === 'life') lifeGo(part || null, true); else if (['day', 'week', 'month', 'focus'].includes(view)) __vasekT.go(view);
  };
  document.body.appendChild(s);
})();
