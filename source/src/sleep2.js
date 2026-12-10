/* =====================================================================================================
   SLEEP, round two (December 2026). What the research and paid sleep apps (Rise, Sleep Cycle Premium) do:
   - Your sleep day: times worked out back from your get-up time, with your own caffeine cut-off (14:00 by default).
     Morning daylight within an hour of waking (5–10 min if sunny, about 20 if cloudy); naps of 20–30 min before
     15:00; hard exercise finished 2 hours before bed; the last big meal 3 hours before; alcohol stopped 4 hours
     before; screens away 30 minutes before lights out. Sources: Gardiner 2023 (caffeine meta-analysis), Sleep
     Foundation and NHS guidance, Huberman/Stanford on morning light, Stutz 2019 (evening exercise).
   - Sleep debt over the last 7 nights and how regular your times are. Regular timing predicted health better
     than sleep length in UK Biobank (Windred 2023).
   - Alarm sound: a melody you can hum, around 500 Hz (the key of C), 100–120 beats a minute. RMIT's studies
     (McFarlane 2020, 2022) found melodic alarms like this leave people less groggy than beeps.
   - Logging in about 10 seconds: times and how rested, then optional detail and tags for the day before.
   ===================================================================================================== */
const cafTime = () => SLP().caf || '14:00';
const MELODY = [[72, 1], [76, 1], [74, 1], [72, 1], [67, 1], [69, 1], [72, 2], [76, 1], [74, 1], [72, 1], [69, 1], [67, 1], [71, 1], [72, 2]]; // MIDI note, beats
const MBASS = [[60, 0], [60, 2], [65, 4], [65, 6], [64, 8], [64, 10], [55, 12], [60, 14]]; // note, beat
let MCTX = null, MSTOP = 0;
function melodyPlay() { // a preview of the alarm sound, made the same way as the file on the phone
  try {
    if (MCTX && MSTOP > Date.now()) { MCTX.close(); MCTX = null; MSTOP = 0; toast('Stopped'); return; }
    MCTX = new (window.AudioContext || window.webkitAudioContext)();
    const c = MCTX, b = 60 / 110, t0 = c.currentTime + 0.05, out = c.createGain(); out.gain.value = 0.25; out.connect(c.destination);
    const note = (m, at, len, amp) => {
      const f = 440 * 2 ** ((m - 69) / 12);
      [[1, 1, 3.2], [2, .35, 4.5], [3.01, .12, 6], [4.2, .05, 9]].forEach(([k, a, dk]) => {
        const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * k; o.connect(g); g.connect(out);
        g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(amp * a, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, at + Math.max(0.5, len * 1.6) * (3.2 / dk)); o.start(at); o.stop(at + 2);
      });
    };
    for (let rep = 0; rep < 2; rep++) { const r0 = t0 + rep * 16 * b; let t = r0; for (const [m, d] of MELODY) { note(m, t, d * b, 0.55); t += d * b; } for (const [m, at] of MBASS) note(m - 12, r0 + at * b, 2 * b, 0.22); }
    MSTOP = Date.now() + 32 * b * 1000; setTimeout(() => { if (MSTOP && Date.now() >= MSTOP - 50 && MCTX) { MCTX.close(); MCTX = null; MSTOP = 0; } }, 32 * b * 1000 + 300);
  } catch (_) { toast('Your browser can’t play this'); }
}

/* ---------- your sleep day ---------- */
function sleepDay() {
  const s = SLP(), t = sleepTimes(), w = t.w, lo = t.lo, m = x => (x + 1440) % 1440;
  return [
    [w, m(w + 60), hico('sun'), 'Get daylight', 'Within an hour of getting up: 5–10 min outside if it’s sunny, about 20 if it’s cloudy. It sets your body clock for tonight.'],
    [V.toMin(cafTime()), null, I.clock, 'Last coffee or tea', 'Caffeine keeps working for hours, so stop by ' + cafTime() + '. Energy drinks and pre-workout count too.', 'caf'],
    [13 * 60, 15 * 60, lico('rest'), 'Nap window', 'If you need one: 20–30 min, finished before 15:00. Longer or later naps make it harder to fall asleep.'],
    [m(lo - 240), null, lico('glass'), 'Last alcoholic drink', 'Alcohol helps you drop off but breaks up sleep later in the night. Stop 4 hours before bed, or skip it.'],
    [m(lo - 180), null, hico('food'), 'Last big meal', 'Finish eating properly 3 hours before lights out. A small snack later is fine.'],
    [m(lo - 120), null, hico('gym'), 'Hard workouts done', 'Exercise helps you sleep, but hard sessions in the last 2 hours before bed can keep you wired.'],
    [t.wd, null, lico('wind'), 'Wind down', 'Dim the lights, put work away, something calm.'],
    [m(lo - 30), null, hico('timer'), 'Phone away', 'Screens off and out of reach of the bed. Set your alarm first.'],
    [lo, null, I.moon, 'Lights out', 'For ' + hm(t.need) + ' of sleep before ' + s.wake + '.'],
  ];
}
function dayPlanCard() {
  const s = SLP(), w = sleepTimes().w, rel = x => (x - w + 1440) % 1440, L = sleepDay().sort((a, b) => rel(a[0]) - rel(b[0])), n = nowMin(), nr = rel(n);
  let next = L.findIndex(r => rel(r[0]) >= nr); if (next < 0) next = L.length - 1;
  const t = sleepTimes();
  return `<div class="card"><h2 class="ch">Your sleep day<button class="lnk cn" data-act="sl-set">Change</button></h2><ol class="sday2">` + L.map(([a, b, ic, l, why, k], i) =>
    `<li class="${i === next ? 'nx' : rel(a) < nr && (b == null || rel(b) < nr) ? 'past' : ''}"><span class="sd-t num">${V.fromMin(a)}${b != null ? '–' + V.fromMin(b) : ''}</span><span class="sd-i">${ic}</span><span class="sd-b"><b>${l}</b><small>${why}</small></span></li>`).join('') + '</ol>' +
    (NATIVE ? `<label class="tog"><input type="checkbox" id="sl-remw"${s.remWind !== false ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Wind-down reminder</b><small>A notification at ${V.fromMin(t.wd)}</small></span></label>` +
      `<label class="tog"><input type="checkbox" id="sl-reml"${s.remLights ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Lights-out reminder</b><small>A notification at ${V.fromMin(t.lo)}</small></span></label>` +
      `<label class="tog"><input type="checkbox" id="sl-remc"${s.remCaf ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Caffeine cut-off reminder</b><small>A notification at ${cafTime()}</small></span></label>` : '') + '</div>';
}

/* ---------- debt and regularity ---------- */
function sleepMore(st) {
  if (!st || st.n < 3) return null;
  const td = todayStr(), from = V.addDays(td, -7), L = st.L.filter(x => x.d > from), need = st.need;
  const debt = L.length >= 3 ? Math.max(0, L.reduce((a, x) => a + (need - x.c.tst), 0)) : null;
  const bedM = st.L.filter(x => x.bed).map(x => { const d = new Date(x.bed); let m = d.getHours() * 60 + d.getMinutes(); if (m < 720) m += 1440; return m; });
  const mb = bedM.reduce((a, b) => a + b, 0) / Math.max(1, bedM.length), bsd = bedM.length >= 3 ? Math.round(Math.sqrt(bedM.reduce((s, v) => s + (v - mb) ** 2, 0) / bedM.length)) : null;
  const worst = Math.max(st.wsd, bsd || 0);
  return { debt, n7: L.length, bsd, reg: worst <= 30 ? 'Steady' : worst <= 60 ? 'Fairly steady' : 'Varies a lot' };
}

/* ---------- the log ---------- */
function sleepLogHTML() {
  const L = nightList().slice(0, 90), need = SLP().need;
  let h = `<div class="sh-h"><h2 id="shTitle">Sleep log</h2>${xBtn}</div>`;
  if (!L.length) return h + '<p class="muted">No nights yet. Log one with the button below, or tap “I’m up” in the morning.</p>' + `<div class="sh-f"><button class="btn pri" data-act="ck-new">Add a night</button><span class="sp"></span></div>`;
  const wk = {}; for (const n of L) (wk[V.mondayOf(n.d)] || (wk[V.mondayOf(n.d)] = [])).push(n);
  for (const mon of Object.keys(wk).sort().reverse()) {
    const N = wk[mon], C = N.map(nightCalc).filter(Boolean), avg = C.length ? Math.round(C.reduce((a, c) => a + c.tst, 0) / C.length) : 0;
    h += `<h3 class="mday">${mon === V.mondayOf(todayStr()) ? 'This week' : 'Week of ' + esc(V.ddmm(mon))}<span class="num">${C.length ? hm(avg) + ' a night' : ''}</span></h3>`;
    h += N.map(n => { const c = nightCalc(n), tg = Object.keys(tagsOn(V.addDays(n.d, -1))).filter(k => tagsOn(V.addDays(n.d, -1))[k]);
      const bar = c ? Math.max(4, Math.min(100, Math.round(c.tst / Math.max(need, 1) * 100))) : 0;
      return `<button class="mrow slrow" data-act="ck-open" data-v="${n.d}" style="${tone(COLORS.lav)}"><span class="sl-d"><b>${esc(V.DAY_SHORT[V.weekday(n.d)])}</b><small class="num">${esc(V.ddmm(n.d))}</small></span>` +
        `<span class="rt"><b class="num">${n.bed ? hhmm(n.bed) + ' – ' : ''}${hhmm(n.wake)}</b><small>${c ? c.se + '% asleep in bed' : ''}${n.q ? ' · ' + RESTED.find(r => r[0] === n.q)[1].toLowerCase() : ''}${n.snz ? ' · ' + plural(n.snz, 'snooze') : ''}${tg.length ? ' · ' + esc(tg.map(tagLabel).join(', ').toLowerCase()) : ''}${n.chk ? '' : ' · tap to add detail'}</small><i class="slbar"><i style="width:${bar}%"></i></i></span><span class="amt num">${c ? hm(c.tst) : '–'}</span></button>`; }).join('');
  }
  return h + `<div class="sh-f"><button class="btn" data-act="ck-new">Add a night</button><span class="sp"></span><button class="btn pri" data-act="close">Done</button></div>`;
}
function usualTimes() { // the usual bed and wake times of the last 14 nights
  const L = nightList().slice(0, 14).filter(n => n.bed && n.wake); if (L.length < 3) return null;
  const med = A => { const s = A.slice().sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
  const bm = med(L.map(n => { const d = new Date(n.bed); let m = d.getHours() * 60 + d.getMinutes(); if (m < 720) m += 1440; return m; })) % 1440;
  const wm = med(L.map(n => { const d = new Date(n.wake); return d.getHours() * 60 + d.getMinutes(); }));
  return { bed: V.fromMin(Math.round(bm / 5) * 5 % 1440), wake: V.fromMin(Math.round(wm / 5) * 5 % 1440) };
}
// Before 10/12/2026, nights edited in the check-in were saved 12 hours late (19:20 instead of 07:20). Put them back once.
function sleepFix12(k = 0) {
  if (!S.settingsLoaded) { if (k < 15) setTimeout(() => sleepFix12(k + 1), 2000); return; }
  if (!S.sleep || (S.settings.fixes || {}).night12) return;
  const fix = {};
  for (const [d, n] of kept(S.sleep.nights)) {
    if (!n.chk || !n.wake) continue;
    const w = new Date(n.wake), b = n.bed ? new Date(n.bed) : null;
    if (V.ymd(w) === d && w.getHours() >= 15 && (!b || (b.getHours() >= 8 && b.getHours() < 20))) fix[d] = Object.assign({}, n, { wake: n.wake - 12 * 3600e3, bed: n.bed ? n.bed - 12 * 3600e3 : null });
  }
  if (Object.keys(fix).length) saveSleep({ nights: fix });
  S.settings.fixes = Object.assign({}, S.settings.fixes, { night12: Date.now() }); saveSettings();
}
