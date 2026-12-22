// =====================================================================
// The grown-ups' helper (Nov 16, plan point 9 "Parent corner").
// Loaded on every page, after shared.js / stickers.js / daily.js.
//
// It does three small jobs:
//  1. PLAY TIME: while a page is open and showing, it counts the seconds
//     for the player who's playing, per game and per day (kept for 14 days).
//  2. TIME LIMIT: a grown-up can set minutes per day for each player (in the
//     Parent corner, parent/index.html). When today's time is used up, a
//     friendly "All done for today!" screen covers the game. A grown-up can
//     pass the grown-up check (3 below) to give 15 more minutes.
//  2b. BEDTIME (Nov 22): a grown-up can also pick a bedtime for each player
//     (e.g. 7:30 pm). From then until 6 in the morning a "Time for bed!" screen
//     covers the games. Its grown-ups button gives 15 more minutes (tonight only).
//  2c. BREAK TIME (Dec 18, launch build): a grown-up can pick 15/30/45/60 minutes for each player (off at first).
//     After that much play in a row, a calm "Time for a break!" screen covers the game. Going away from the arcade
//     for 5 minutes counts as the break; otherwise a grown-up passes the check to keep playing. It only ever comes
//     up from the 5-second clock (never in the middle of a save: saves are done in one go, between clock ticks).
//  3. THE PARENT LOCK (Dec 17; before that a 3-second hold, which 3-5 year olds
//     managed): Arcade.parent.gate() asks "Tap these numbers: seven, two, nine",
//     the numbers written as words, on a 1-9 keypad. Used by the Parent corner's
//     door and both walls. Arcade.parent.holdButton() (3-second hold) still exists.
//
// Everything is kept in this device's localStorage under 'kidsArcade.parent'.
// NOTHING is sent anywhere.
//
//   { limit: { p1: 30 },                         minutes per day (0 / missing = no limit)
//     bed:   { p1: 1170 },                       bedtime in minutes after midnight (1170 = 7:30 pm; missing = no bedtime)
//     late:  { p1: { night: '2026-11-22', min: 15 } },  "15 more minutes" after bedtime, for one night
//     extra: { p1: { day: '2026-11-16', min: 15 } },   "15 more minutes" given today
//     time:  { p1: { '2026-11-16': { rc: 310, hub: 40 } } },   seconds per game per day
//     gfx: 'auto' | 'low' | 'medium' | 'high' | 'ultra',   drawing quality (Dec 22; see GFX below and the kit's "lite"
//                                                mode in shared.js). Older saves said 'fast' (= medium) or 'sharp' (= high).
//     slow: true,                                the kit noticed this device is slow (gfx 'auto' then starts fast)
//     sounds: 'new' | 'classic',                 Sound effects (Dec 14): the new ZzFX ones or the classic ones
//     motion: 'auto' | 'calm',                   Calm motion (Nov 22): no bouncing menus, confetti or screen shake
//                                                (see Arcade.calm in shared.js; 'auto' = calm only if the device asks)
//     buzz: 'on' | 'off',                        the phone buzzes a moment on big hits (Dec 16)
//     brk:   { p1: 30 },                        Break time (Dec 18): a break after this many minutes of play in a row (missing = off)
//     run:   { p1: { sec: 600, last: 1766100000000 } },   play in a row: seconds, and when it last ticked
//                                                (5 minutes away from the arcade start a new run: that was a break)
//     hear: 'on' | 'off' }                       Hold to hear (Nov 27): holding a menu button says its name out loud
//                                                (see "Hold to hear" in arcade/canvasmenu.js)
// =====================================================================
(function () {
  'use strict';
  if (!window.Arcade) return;
  const KEY = 'kidsArcade.parent';
  const TICK = 5;            // count every 5 seconds
  const KEEP_DAYS = 14;      // how many days of play time we remember
  const MORE_MIN = 15;       // "a bit longer": minutes a grown-up can add
  const HOLD_MS = 3000;
  const WAKE = 6 * 60;       // bedtime lasts until 6:00 in the morning
  const BREAK_AWAY = 5 * 60 * 1000;   // break time: 5 minutes away from the arcade is a break (a new run starts)
  const BREAKS = [0, 15, 30, 45, 60]; // the choices in the Parent corner (0 = off)

  // Which page is this? Pages in a folder load '../arcade/parent.js'; the hub loads 'arcade/parent.js'.
  const src = (document.currentScript && document.currentScript.getAttribute('src')) || '';
  const inFolder = src.startsWith('../');
  const parts = location.pathname.split('/').filter(s => s && !/\.html?$/.test(s));
  const WHERE = inFolder ? (parts[parts.length - 1] || 'hub') : 'hub';
  const ROOT = inFolder ? '../' : '';
  const COUNTED = WHERE !== 'parent';          // time in the Parent corner isn't play time

  const P = {};              // (tests: P._now; filled into Arcade.parent below)
  // ---- reading + writing ----
  function load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { d = null; }
    d = Object.assign({ limit: {}, extra: {}, bed: {}, late: {}, time: {}, brk: {}, run: {}, gfx: 'auto', slow: false, motion: 'auto', hear: 'on', sounds: 'new', buzz: 'on' }, d || {});
    d.gfx = gfxName(d.gfx);
    return d;
  }
  // ---- Drawing quality (Dec 22, visual plan Phase 6) ----
  // Five choices. Each one is a "lite" level for the games (shared.js): how many real pixels the game picture has and how
  // many sparkles there are.
  //   auto   = starts sharp (or Medium on a device the kit saw running slowly), then goes down + up by itself
  //   low    = fewest pixels (0.7 a dot), half the sparkles, no glows or reflections   (lite 2)
  //   medium = 1 pixel a dot, fewer sparkles, no glows                                  (lite 1: the old "Always fast")
  //   high   = up to 2 pixels a dot, everything on                                       (lite 0: the old "Always sharp")
  //   ultra  = up to 3 pixels a dot on very sharp screens + more sparkles; never chosen by itself
  const GFX = { auto: -1, low: 2, medium: 1, high: 0, ultra: 0 };
  function gfxName(v) {
    if (v === 'fast') return 'medium';           // (saves from before Dec 22 keep exactly what they had)
    if (v === 'sharp') return 'high';
    return Object.prototype.hasOwnProperty.call(GFX, v) ? v : 'auto';
  }
  function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* private mode etc. */ } }
  // today as '2026-11-16' (the same clock as the Daily Surprise, so tests can pretend a day)
  function today() {
    if (Arcade.daily && Arcade.daily._day) return Arcade.daily._day();
    const n = new Date();
    return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0');
  }
  const me = () => Arcade.profiles.active().id;
  // the time of day in minutes after midnight (tests pretend a time with localStorage 'kidsArcade.testTime' = '19:45')
  function nowMin() {
    let t = null;
    try { t = localStorage.getItem('kidsArcade.testTime'); } catch (e) { t = null; }
    if (t && /^\d\d?:\d\d$/.test(t)) { const [h, m] = t.split(':').map(Number); return h * 60 + m; }
    const n = new Date();
    return n.getHours() * 60 + n.getMinutes();
  }
  // which night it is: after midnight (before 6 am) it's still last evening's night
  function night() {
    const day = today();
    if (nowMin() >= WAKE) return day;
    const [y, m, d] = day.split('-').map(Number), t = new Date(y, m - 1, d - 1);
    return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
  }

  // ---- play time ----
  function add(seconds, game = WHERE, player = me()) {
    const d = load(), day = today();
    const mine = d.time[player] = d.time[player] || {};
    const t = mine[day] = mine[day] || {};
    t[game] = (t[game] || 0) + seconds;
    // forget old days
    const days = Object.keys(mine).sort();
    while (days.length > KEEP_DAYS) delete mine[days.shift()];
    save(d);
  }
  // seconds played on a day (all games together)
  function total(player = me(), day = today(), d = load()) {
    const t = (d.time[player] || {})[day] || {};
    return Object.values(t).reduce((s, v) => s + v, 0);
  }
  // minutes allowed today (0 = no limit), counting any "15 more minutes"
  function allowed(player = me(), d = load()) {
    const lim = +d.limit[player] || 0;
    if (!lim) return 0;
    const ex = d.extra[player];
    return lim + (ex && ex.day === today() ? ex.min : 0);
  }
  function isOver(player = me()) {
    const d = load(), a = allowed(player, d);
    return a > 0 && total(player, today(), d) >= a * 60;
  }
  function giveMore(player = me(), min = MORE_MIN) {
    const d = load(), day = today(), ex = d.extra[player];
    d.extra[player] = { day, min: (ex && ex.day === day ? ex.min : 0) + min };
    save(d);
  }

  // ---- bedtime ----
  // tonight's bedtime in minutes after midnight, counting any "15 more minutes" (0 = no bedtime)
  function bedtime(player = me(), d = load()) {
    const bed = +d.bed[player] || 0;
    if (!bed) return 0;
    const late = d.late[player];
    return bed + (late && late.night === night() ? late.min : 0);
  }
  function isBedtime(player = me()) {
    const bed = bedtime(player);
    if (!bed) return false;
    const t = nowMin();
    const n = t < WAKE ? t + 24 * 60 : t;       // after midnight counts as "later tonight"
    return n >= bed;
  }
  function stayUp(player = me(), min = MORE_MIN) {
    const d = load(), n = night(), late = d.late[player];
    d.late[player] = { night: n, min: (late && late.night === n ? late.min : 0) + min };
    // past bedtime already: the 15 minutes start NOW, not at bedtime
    const bed = +d.bed[player] || 0, t = nowMin(), now = t < WAKE ? t + 24 * 60 : t;
    if (bed && now > bed + d.late[player].min - min) d.late[player].min = now - bed + min;
    save(d);
  }
  // ---- break time (Dec 18) ----
  // (tests pretend the clock with Arcade.parent._now)
  const now = () => (P._now ? P._now() : Date.now());
  function breakMin(player = me(), d = load()) { return +d.brk[player] || 0; }
  function setBreak(player, min) {
    const d = load();
    if (BREAKS.includes(+min) && +min) d.brk[player] = +min; else delete d.brk[player];
    delete d.run[player];
    save(d);
  }
  // play in a row: seconds (0 when this player has been away for 5 minutes or more)
  function runSec(player = me(), d = load()) {
    const r = d.run[player];
    return r && now() - r.last < BREAK_AWAY ? r.sec : 0;
  }
  function runAdd(seconds, player = me()) {
    const d = load();
    d.run[player] = { sec: runSec(player, d) + seconds, last: now() };
    save(d);
  }
  // the break screen is up and nobody's away: keep the run going (so it isn't over just because the screen stayed up)
  function runTouch(player = me()) {
    const d = load(), r = d.run[player];
    if (r) { r.last = now(); save(d); }
  }
  function isBreak(player = me()) {
    const d = load(), m = breakMin(player, d);
    return m > 0 && runSec(player, d) >= m * 60;
  }
  function endBreak(player = me()) { const d = load(); d.run[player] = { sec: 0, last: now() }; save(d); }

  // a time as words: 1170 -> '7:30 pm'
  function clock(min) {
    const h = Math.floor(min / 60) % 24, m = min % 60;
    return ((h + 11) % 12 + 1) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' am' : ' pm');
  }

  // ---- a button you have to HOLD (3 seconds) ----
  // The ring round the picture fills while you hold; letting go early empties it.
  const LOCK = `<svg viewBox="0 0 48 48"><path d="M15 22 V15 A9 9 0 0 1 33 15 V22" fill="none" stroke="#2b2b2b" stroke-width="5" stroke-linecap="round"/><rect x="9" y="21" width="30" height="22" rx="6" fill="#ffd166" stroke="#2b2b2b" stroke-width="4"/><circle cx="24" cy="31" r="3.5" fill="#2b2b2b"/><path d="M24 31 V37" stroke="#2b2b2b" stroke-width="3.5" stroke-linecap="round"/></svg>`;
  function holdButton(label, onDone, ms = HOLD_MS) {
    const b = Arcade.h('button', { type: 'button', class: 'pa-hold', 'data-hold': '1', 'aria-label': label + ' (hold for 3 seconds)' },
      `<span class="pa-ring"><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="26" fill="#fff" stroke="#c9c9d6" stroke-width="6"/><circle class="pa-fill" cx="30" cy="30" r="26" fill="none" stroke="#06d6a0" stroke-width="6" stroke-linecap="round" stroke-dasharray="163.4" stroke-dashoffset="163.4" transform="rotate(-90 30 30)"/></svg><span class="pa-lock">${LOCK}</span></span>` +
      `<span class="pa-text"><b>${label}</b><small>hold for 3 seconds</small></span>`);
    const fill = b.querySelector('.pa-fill');
    let t0 = 0, raf = 0;
    const set = (k) => { fill.setAttribute('stroke-dashoffset', (163.4 * (1 - k)).toFixed(1)); };
    const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; t0 = 0; set(0); b.classList.remove('holding'); };
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      set(k);
      if (k >= 1) { stop(); onDone(); return; }
      raf = requestAnimationFrame(step);
    };
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { b.setPointerCapture(e.pointerId); } catch (_) { /* old browsers */ }
      t0 = performance.now(); b.classList.add('holding');
      if (!raf) raf = requestAnimationFrame(step);
    });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, stop);
    b.addEventListener('contextmenu', (e) => e.preventDefault());     // (a long press must not open a menu)
    // keyboard: hold Enter or Space
    b.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !t0) { e.preventDefault(); t0 = performance.now(); raf = requestAnimationFrame(step); } });
    b.addEventListener('keyup', stop);
    return b;
  }
  // ---- the grown-up check (Dec 17, the parent lock) ----
  // A small card over everything: "Tap the numbers: seven, two, nine" (written as WORDS) and a keypad 1-9.
  // A 3-5 year old can't read the words, and holding a button (the old lock) was easy for them; a grown-up
  // needs three taps. A wrong tap shakes the card and asks three new numbers. Esc / the X closes it.
  // Arcade.parent.gate({ title, onPass, onCancel }); Arcade.parent.passed() = passed in the last 10 minutes.
  const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
  const OK_KEY = 'kidsArcade.parentOK', OK_MS = 10 * 60 * 1000;
  // (tests set the old note '1' to skip the door; only a test browser (navigator.webdriver) may)
  const passed = () => { try { const t = +sessionStorage.getItem(OK_KEY) || 0; return (t > 1 && Date.now() - t < OK_MS) || (t === 1 && !!navigator.webdriver); } catch (e) { return false; } };
  const markPassed = () => { try { sessionStorage.setItem(OK_KEY, String(Date.now())); } catch (e) { /* private mode */ } };
  const KEYLOCK = `<svg viewBox="0 0 48 48"><path d="M15 22 V15 A9 9 0 0 1 33 15 V22" fill="none" stroke="#2b2b2b" stroke-width="5" stroke-linecap="round"/><rect x="9" y="21" width="30" height="22" rx="6" fill="#ffd166" stroke="#2b2b2b" stroke-width="4"/><circle cx="24" cy="31" r="3.5" fill="#2b2b2b"/><path d="M24 31 V37" stroke="#2b2b2b" stroke-width="3.5" stroke-linecap="round"/></svg>`;
  const XMARK = `<svg viewBox="0 0 48 48"><path d="M14 14 L34 34 M34 14 L14 34" stroke="#2b2b2b" stroke-width="6" stroke-linecap="round"/></svg>`;
  let gateEl = null, gateNums = [];
  function pick3() { const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9], out = []; while (out.length < 3) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]); return out; }
  function gate(opts = {}) {
    if (gateEl) gateEl.remove();
    const title = opts.title || 'Grown-ups only';
    let at = 0, tries = 0;
    const el = gateEl = Arcade.h('div', { class: 'pa-gate', 'data-gate': '1', role: 'dialog', 'aria-modal': 'true', 'aria-label': title });
    const card = Arcade.h('div', { class: 'pa-gcard' });
    card.innerHTML = `<button type="button" class="pa-gx" data-gate-cancel="1" aria-label="Close">${XMARK}</button>` +
      `<div class="pa-glock">${KEYLOCK}</div><h2>${Arcade.escapeHTML ? Arcade.escapeHTML(title) : title}</h2>` +
      `<p class="pa-gask"><span data-gate-lead>Tap these numbers:</span><b data-gate-words></b></p>` +
      `<div class="pa-gdots" aria-hidden="true"><i></i><i></i><i></i></div>` +
      `<div class="pa-gkeys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-gate-key="${n}">${n}</button>`).join('')}</div>`;
    el.appendChild(card);
    const words = card.querySelector('[data-gate-words]'), lead = card.querySelector('[data-gate-lead]'), dots = [...card.querySelectorAll('.pa-gdots i')];
    const ask = (again) => {
      gateNums = pick3(); at = 0;
      words.textContent = gateNums.map(n => WORDS[n]).join(', ');
      lead.textContent = again ? 'Not quite. Try these:' : 'Tap these numbers:';
      dots.forEach(d => d.className = '');
    };
    const close = (ok) => {
      removeEventListener('keydown', onKey, true);
      if (gateEl === el) gateEl = null;
      el.classList.add('pa-gout');
      setTimeout(() => el.remove(), 160);
      if (ok) { markPassed(); if (opts.onPass) opts.onPass(); } else if (opts.onCancel) opts.onCancel();
    };
    const press = (n, btn) => {
      try { Arcade.audio.resume(); } catch (e) { /* skip */ }
      if (btn) { btn.classList.remove('pa-gtap'); void btn.offsetWidth; btn.classList.add('pa-gtap'); }
      if (n === gateNums[at]) {
        dots[at].className = 'on'; at++;
        try { Arcade.sfx && Arcade.sfx('click'); } catch (e) { /* skip */ }
        if (at === 3) { card.classList.add('pa-gyes'); try { Arcade.sfx && Arcade.sfx('star'); } catch (e) { /* skip */ } setTimeout(() => close(true), 260); }
      } else {
        tries++;
        try { Arcade.sfx && Arcade.sfx('empty'); } catch (e) { /* skip */ }
        card.classList.remove('pa-gno'); void card.offsetWidth; card.classList.add('pa-gno');
        ask(true);
      }
    };
    // a key counts the moment a finger or the mouse goes down on it (like a phone's keypad: quick taps never get lost);
    // a click with no pointer behind it (Enter or Space on a key) counts too
    card.addEventListener('pointerdown', (e) => {
      const k = e.target.closest('[data-gate-key]');
      if (k && e.button === 0 && el.isConnected && !card.classList.contains('pa-gyes')) { e.preventDefault(); press(+k.dataset.gateKey, k); }
    });
    card.addEventListener('click', (e) => {
      const k = e.target.closest('[data-gate-key]');
      if (k) { if (e.detail === 0 && !card.classList.contains('pa-gyes')) press(+k.dataset.gateKey, k); return; }
      if (e.target.closest('[data-gate-cancel]')) close(false);
    });
    el.addEventListener('click', (e) => { if (e.target === el) close(false); });
    // keys: digits answer, Escape closes; nothing reaches the page (or game) underneath
    function onKey(e) {
      if (!el.isConnected) return;
      if (e.key === 'Tab') return;                                   // (moving between the keys is fine)
      e.stopPropagation();                                           // nothing else reaches the page or the game
      if (/^[1-9]$/.test(e.key)) { e.preventDefault(); if (!card.classList.contains('pa-gyes')) press(+e.key, card.querySelector(`[data-gate-key="${e.key}"]`)); }
      else if (e.key === 'Escape') { e.preventDefault(); close(false); }
      else if (!((e.key === 'Enter' || e.key === ' ') && card.contains(e.target))) e.preventDefault();   // (Enter / Space still press the key that has focus)
    }
    addEventListener('keydown', onKey, true);
    for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'wheel']) el.addEventListener(ev, (e) => e.stopPropagation());
    ask(false);
    document.body.appendChild(el);
    setTimeout(() => { const b = card.querySelector('[data-gate-key="1"]'); if (b && matchMedia('(hover: hover)').matches) try { b.focus({ preventScroll: true }); } catch (e) { /* skip */ } }, 50);
    return { close: () => close(false), get tries() { return tries; } };
  }
  // open the Parent corner (the HTML hub's Grown-ups button): the grown-up check first
  function open() {
    if (passed()) { location.href = ROOT + 'parent/index.html'; return; }
    gate({ onPass: () => { location.href = ROOT + 'parent/index.html'; } });
  }
  // a plain button that asks the grown-up check before doing something (the walls' "15 more minutes")
  function grownButton(label, onDone) {
    const b = Arcade.h('button', { type: 'button', class: 'pa-hold pa-grown', 'data-grown': '1', 'aria-label': label },
      `<span class="pa-ring"><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="26" fill="#fff" stroke="#2b2b2b" stroke-width="4"/></svg><span class="pa-lock">${KEYLOCK}</span></span>` +
      `<span class="pa-text"><b>${label}</b><small>for grown-ups</small></span>`);
    b.addEventListener('click', () => gate({ title: label, onPass: onDone }));
    return b;
  }

  // ---- "All done for today!" ----
  const MOON = `<svg viewBox="0 0 200 160"><circle cx="100" cy="84" r="58" fill="#ffe08a" stroke="#2b2b2b" stroke-width="7"/>` +
    `<path d="M72 78 Q82 88 92 78 M108 78 Q118 88 128 78" fill="none" stroke="#2b2b2b" stroke-width="6" stroke-linecap="round"/>` +
    `<ellipse cx="66" cy="98" rx="10" ry="6" fill="#ff8fab"/><ellipse cx="134" cy="98" rx="10" ry="6" fill="#ff8fab"/>` +
    `<path d="M88 104 Q100 114 112 104" fill="none" stroke="#2b2b2b" stroke-width="6" stroke-linecap="round"/>` +
    `<path d="M58 44 Q100 -6 142 44 Q100 30 58 44 Z" fill="#9b5de5" stroke="#2b2b2b" stroke-width="7" stroke-linejoin="round"/><circle cx="150" cy="38" r="10" fill="#fff" stroke="#2b2b2b" stroke-width="6"/>` +
    `<g fill="#fff" stroke="#2b2b2b" stroke-width="4" stroke-linejoin="round"><path d="M22 30 L26 40 L37 41 L28 48 L31 59 L22 53 L13 59 L16 48 L7 41 L18 40 Z"/><path d="M176 96 L179 104 L188 105 L181 111 L183 120 L176 115 L169 120 L171 111 L164 105 L173 104 Z"/></g>` +
    `<text x="160" y="76" font-family="Arial Black, sans-serif" font-size="22" fill="#fff" stroke="#2b2b2b" stroke-width="1.5">z</text><text x="174" y="62" font-family="Arial Black, sans-serif" font-size="16" fill="#fff" stroke="#2b2b2b" stroke-width="1.2">z</text></svg>`;
  // bedtime's picture: a sleepy star tucked under a blanket
  const SLEEPY = `<svg viewBox="0 0 200 160"><path d="M100 14 L118 52 L160 56 L128 84 L138 126 L100 104 L62 126 L72 84 L40 56 L82 52 Z" fill="#ffd166" stroke="#2b2b2b" stroke-width="7" stroke-linejoin="round"/>` +
    `<path d="M80 74 Q88 81 96 74 M104 74 Q112 81 120 74" fill="none" stroke="#2b2b2b" stroke-width="5" stroke-linecap="round"/>` +
    `<ellipse cx="76" cy="88" rx="7" ry="4.5" fill="#ff8fab"/><ellipse cx="124" cy="88" rx="7" ry="4.5" fill="#ff8fab"/>` +
    `<path d="M24 112 Q100 92 176 112 L176 146 Q100 156 24 146 Z" fill="#8ecae6" stroke="#2b2b2b" stroke-width="7" stroke-linejoin="round"/>` +
    `<path d="M24 118 Q100 100 176 118" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>` +
    `<text x="150" y="40" font-family="Arial Black, sans-serif" font-size="24" fill="#fff" stroke="#2b2b2b" stroke-width="1.5">z</text><text x="168" y="22" font-family="Arial Black, sans-serif" font-size="17" fill="#fff" stroke="#2b2b2b" stroke-width="1.2">z</text></svg>`;
  // break time's picture: a smiling cloud taking a slow breath, a little sun peeking out, a cup of water
  const BREATHE = `<svg viewBox="0 0 200 160"><g class="pa-sun"><circle cx="150" cy="44" r="24" fill="#ffd166" stroke="#2b2b2b" stroke-width="6"/>` +
    `<path d="M150 6 V14 M182 20 L176 26 M190 44 H182 M118 20 L124 26" stroke="#2b2b2b" stroke-width="5" stroke-linecap="round"/></g>` +
    `<path d="M40 112 Q16 112 18 92 Q20 72 44 74 Q48 44 80 46 Q100 26 124 44 Q154 42 156 72 Q182 74 180 96 Q178 114 154 112 Z" fill="#fff" stroke="#2b2b2b" stroke-width="7" stroke-linejoin="round"/>` +
    `<path d="M74 84 Q82 91 90 84 M110 84 Q118 91 126 84" fill="none" stroke="#2b2b2b" stroke-width="5" stroke-linecap="round"/>` +
    `<ellipse cx="68" cy="96" rx="8" ry="5" fill="#ff8fab"/><ellipse cx="132" cy="96" rx="8" ry="5" fill="#ff8fab"/>` +
    `<path d="M90 100 Q100 108 110 100" fill="none" stroke="#2b2b2b" stroke-width="5" stroke-linecap="round"/>` +
    `<path d="M88 124 H112 L108 154 H92 Z" fill="#8ecae6" stroke="#2b2b2b" stroke-width="5" stroke-linejoin="round"/><path d="M91 134 H109" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>`;
  const calmNow = () => { try { return !!(Arcade.calm && Arcade.calm()); } catch (e) { return false; } };
  let wall = null, wallKind = '';
  // while the wall is up, keys don't reach the game underneath
  const eatKeys = (e) => { if (wall && !wall.contains(e.target) && !gateEl) { e.stopPropagation(); e.preventDefault(); } };
  function showWall(kind = 'time') {
    if (wall && wallKind === kind) return;
    if (wall) hideWall();
    wallKind = kind;
    const bed = kind === 'bed', brk = kind === 'break';
    if (window.__game && window.__game.pause) { try { window.__game.pause(); } catch (e) { /* skip */ } }   // kit games: pause
    try { if (Arcade.audio.master) Arcade.audio.master.gain.value = 0; } catch (e) { /* skip */ }           // and hush
    wall = Arcade.h('div', bed ? { class: 'pa-wall pa-night', 'data-bedtime': '1', role: 'dialog', 'aria-label': 'Time for bed' }
      : brk ? { class: 'pa-wall pa-break' + (calmNow() ? ' pa-still' : ''), 'data-break': '1', role: 'dialog', 'aria-label': 'Time for a break' }
      : { class: 'pa-wall', 'data-timeup': '1', role: 'dialog', 'aria-label': 'All done for today' });
    const box = Arcade.h('div', { class: 'pa-wallbox' }, bed
      ? `<div class="pa-moon">${SLEEPY}</div><h1>Time for bed!</h1><p>Good night! See you in the morning.</p>`
      : brk ? `<div class="pa-moon pa-breathe">${BREATHE}</div><h1>Time for a break!</h1><p>Stretch up high, have a drink of water, and rest your eyes.</p>`
      : `<div class="pa-moon">${MOON}</div><h1>All done for today!</h1><p>See you tomorrow!</p>`);
    if (WHERE !== 'hub') {
      const home = Arcade.h('a', { class: 'pa-home', href: ROOT + 'index.html', 'aria-label': 'Arcade' }, Arcade.icons.home);
      box.appendChild(home);
    }
    box.appendChild(brk ? grownButton('Keep playing', () => { endBreak(); hideWall(); checkLimit(); })
      : grownButton(MORE_MIN + ' more minutes', () => { if (bed) stayUp(); else giveMore(); hideWall(); checkLimit(); }));
    if (brk) try { if (window.ArcadeVoice) ArcadeVoice.say(['Time for a break!', 'Stretch up high, and have a drink of water.']); } catch (e) { /* no voice */ }
    wall.appendChild(box);
    document.body.appendChild(wall);
    addEventListener('keydown', eatKeys, true);
  }
  function hideWall() {
    if (!wall) return;
    wall.remove(); wall = null; wallKind = '';
    removeEventListener('keydown', eatKeys, true);
    try { Arcade.audio.applyVolumes(); } catch (e) { /* skip */ }
  }
  // bedtime first (it's the one that lasts till morning), then the daily minutes
  function checkLimit() { if (!COUNTED) return; if (isBedtime()) showWall('bed'); else if (isOver()) showWall('time'); else if (isBreak()) showWall('break'); else hideWall(); }

  // ---- the clock: every 5 seconds the page is showing ----
  function tick() {
    if (!COUNTED || document.hidden) return;
    if (wall) {
      if (wallKind !== 'bed' && isBedtime()) showWall('bed');          // (time's up / a break turning into bedtime)
      else if (wallKind === 'break') { runTouch(); if (isOver()) showWall('time'); }
      return;
    }
    add(TICK);
    runAdd(TICK);
    checkLimit();
  }
  setInterval(tick, TICK * 1000);
  // (the body isn't there yet while the scripts in <head>/<body> run)
  if (document.body) checkLimit(); else addEventListener('DOMContentLoaded', checkLimit);
  addEventListener('pageshow', checkLimit);

  // ---- looks ----
  document.head.appendChild(Arcade.h('style', {}, `
    .pa-hold { display: inline-flex; align-items: center; gap: 10px; padding: 6px 18px 6px 6px; min-height: 72px; border-radius: 999px;
      border: 4px solid #2b2b2b; background: #fff; color: #2b2b2b; font: inherit; cursor: pointer; touch-action: none; user-select: none;
      -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; position: relative;
      box-shadow: inset 0 -7px 0 rgba(0,0,0,0.1), inset 0 -10px 0 rgba(255,255,255,0.25), 0 6px 0 rgba(0,0,0,0.3); }
    .pa-hold::after { content: ''; position: absolute; left: 12%; right: 12%; top: 7%; height: 30%; border-radius: 999px; pointer-events: none;
      background: linear-gradient(rgba(255,255,255,0.8), rgba(255,255,255,0)); }
    .pa-hold > span { position: relative; z-index: 1; }
    .pa-hold.holding { transform: translateY(3px); box-shadow: inset 0 -4px 0 rgba(0,0,0,0.12), 0 2px 0 rgba(0,0,0,0.3); }
    .pa-ring { position: relative; width: 60px; height: 60px; flex: none; display: block; }
    .pa-ring > svg { width: 60px; height: 60px; display: block; }
    .pa-lock { position: absolute; inset: 13px; display: block; }
    .pa-lock svg { width: 100%; height: 100%; display: block; }
    .pa-text { display: flex; flex-direction: column; align-items: flex-start; line-height: 1.15; text-align: left; font-family: 'Fredoka', 'Trebuchet MS', sans-serif; }
    .pa-text b { font-size: 18px; font-weight: 700; }
    .pa-text small { font-size: 14px; opacity: 0.7; font-weight: 600; }
    /* The wall (Nov 23, glossy menus part 3): the same look as the canvas title screens: a glowing background with
       slow light rays turning behind the box and a few twinkles; the box is a purple panel with a gold rim and
       the words on a shiny pink sign. Calm motion / less motion: the rays stand still. */
    .pa-wall { position: fixed; inset: 0; z-index: 99999; display: grid; place-items: center; padding: 16px; box-sizing: border-box;
      background: radial-gradient(circle at 50% 30%, #4b3aa8 0, #241a5c 70%); color: #fff; overflow: auto; }
    .pa-night { background: radial-gradient(circle at 50% 30%, #23407a 0, #0f1d3d 70%); }
    .pa-wall::before { content: ''; position: fixed; left: 50%; top: 42%; width: 240vmax; height: 240vmax; margin: -120vmax 0 0 -120vmax; pointer-events: none;
      background: repeating-conic-gradient(rgba(255,240,180,0.09) 0 8deg, rgba(255,240,180,0) 8deg 20deg);
      -webkit-mask: radial-gradient(circle, #000 0, transparent 38%); mask: radial-gradient(circle, #000 0, transparent 38%);
      animation: paSpin 60s linear infinite; }
    .pa-wall::after { content: ''; position: fixed; inset: 0; pointer-events: none;
      background: radial-gradient(circle at 14% 22%, #fff 0 2px, transparent 3px), radial-gradient(circle at 82% 16%, #ffd166 0 3px, transparent 4px),
        radial-gradient(circle at 90% 64%, #fff 0 2px, transparent 3px), radial-gradient(circle at 8% 74%, #ffd166 0 2.5px, transparent 3.5px),
        radial-gradient(circle at 70% 88%, #fff 0 2px, transparent 3px), radial-gradient(circle at 30% 90%, #ff8fc4 0 2.5px, transparent 3.5px),
        radial-gradient(circle at 24% 46%, #fff 0 1.5px, transparent 2.5px), radial-gradient(circle at 76% 40%, #fff 0 1.5px, transparent 2.5px);
      animation: paTwinkle 2.6s ease-in-out infinite alternate; }
    .pa-wallbox { position: relative; z-index: 1; display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center;
      max-width: 540px; padding: 14px 26px 26px; border-radius: 34px; border: 8px solid #ffd166;
      background: linear-gradient(rgba(255,255,255,0.08), rgba(255,255,255,0) 80px), linear-gradient(#3c2c93, #1d1450);
      box-shadow: inset 0 0 0 3px rgba(255,255,255,0.28), 0 12px 0 rgba(0,0,0,0.35), 0 0 70px rgba(255,224,138,0.25); }
    .pa-night .pa-wallbox { background: linear-gradient(rgba(255,255,255,0.08), rgba(255,255,255,0) 80px), linear-gradient(#2a4f94, #10224a); }
    .pa-moon { width: min(46vw, 30vh, 230px); animation: paFloat 2.4s ease-in-out infinite alternate;
      filter: drop-shadow(0 0 18px rgba(255,224,138,0.55)); }
    .pa-moon svg { width: 100%; display: block; }
    .pa-wallbox h1 { margin: 0; padding: 6px 28px 10px; font-family: 'Lilita One', 'Arial Black', sans-serif; font-weight: 400;
      font-size: clamp(26px, 5.4vw, 46px); line-height: 1.1; color: #fff; background: #ff5fa2; border: 5px solid #2b2b2b; border-radius: 999px;
      text-shadow: 3px 3px 0 #2b2b2b, -2px -2px 0 #2b2b2b, 2px -2px 0 #2b2b2b, -2px 2px 0 #2b2b2b;
      box-shadow: inset 0 -8px 0 rgba(0,0,0,0.1), inset 0 8px 0 rgba(255,255,255,0.35), 0 5px 0 rgba(0,0,0,0.3); }
    .pa-night .pa-wallbox h1 { background: #7b5cff; }
    /* break time (Dec 18): a soft green sky, slow rays, the cloud breathing in and out (4 seconds each way) */
    .pa-break { background: radial-gradient(circle at 50% 30%, #2a9d8f 0, #144f4a 72%); }
    .pa-break .pa-wallbox { background: linear-gradient(rgba(255,255,255,0.1), rgba(255,255,255,0) 80px), linear-gradient(#21867a, #0f3f3b); }
    .pa-break .pa-wallbox h1 { background: #06c48f; }
    .pa-break::before { animation-duration: 120s; }
    .pa-breathe { animation: paBreathe 4s ease-in-out infinite alternate; transform-origin: 50% 70%; }
    .pa-breathe .pa-sun { animation: paPeek 6s ease-in-out infinite alternate; }
    @keyframes paBreathe { from { transform: scale(0.94); } to { transform: scale(1.06); } }
    @keyframes paPeek { from { transform: translateY(8px); } to { transform: translateY(-4px); } }
    .pa-still .pa-breathe, .pa-still .pa-sun, .pa-still::before, .pa-still::after { animation: none; }
    .pa-wallbox p { margin: 2px 0 6px; font-family: 'Fredoka', 'Trebuchet MS', sans-serif; font-size: clamp(18px, 3.4vw, 26px); font-weight: 600;
      text-shadow: 2px 2px 0 #2b2b2b; }
    .pa-home { position: relative; width: 76px; height: 76px; border-radius: 50%; border: 5px solid #2b2b2b; background: #fff; display: grid; place-items: center;
      box-shadow: inset 0 -7px 0 rgba(0,0,0,0.1), inset 0 -10px 0 rgba(255,255,255,0.25), 0 6px 0 rgba(0,0,0,0.35); }
    .pa-home::after { content: ''; position: absolute; left: 17%; right: 17%; top: 7%; height: 32%; border-radius: 50%; pointer-events: none;
      background: linear-gradient(rgba(255,255,255,0.85), rgba(255,255,255,0)); }
    .pa-home svg { position: relative; z-index: 1; width: 46px; height: 46px; }
    /* the grown-up check (Dec 17) */
    .pa-gate { position: fixed; inset: 0; z-index: 100000; display: grid; place-items: center; padding: 14px; box-sizing: border-box; overflow: auto;
      background: rgba(18, 12, 48, 0.78); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); animation: paFade 0.18s ease-out; }
    .pa-gate.pa-gout { opacity: 0; transition: opacity 0.15s; }
    .pa-gcard { position: relative; width: min(400px, 100%); box-sizing: border-box; padding: 22px 22px 22px; border-radius: 30px; text-align: center;
      color: #2b2b2b; background: linear-gradient(#ffffff, #f3eeff); border: 5px solid #2b2b2b;
      box-shadow: inset 0 0 0 3px rgba(255,255,255,0.9), 0 10px 0 rgba(0,0,0,0.35), 0 20px 50px rgba(0,0,0,0.35);
      font-family: 'Fredoka', 'Trebuchet MS', system-ui, sans-serif; animation: paPop 0.28s cubic-bezier(.3,1.5,.5,1); }
    .pa-gcard.pa-gno { animation: paShake 0.36s ease-in-out; }
    .pa-gcard.pa-gyes .pa-glock { transform: scale(1.12) rotate(-8deg); }
    .pa-glock { width: 64px; height: 64px; margin: -54px auto 4px; border-radius: 50%; background: #fff; border: 5px solid #2b2b2b; display: grid; place-items: center;
      box-shadow: 0 5px 0 rgba(0,0,0,0.25); transition: transform 0.2s; }
    .pa-glock svg { width: 40px; height: 40px; display: block; }
    .pa-gcard h2 { margin: 2px 0 6px; font-family: 'Lilita One', 'Arial Black', sans-serif; font-weight: 400; font-size: 28px; letter-spacing: 0.5px; }
    .pa-gask { margin: 0 0 10px; font-size: 17px; font-weight: 600; color: #5d5d6b; line-height: 1.3; }
    .pa-gask b { display: block; margin-top: 4px; font-size: 24px; color: #2b2b2b; letter-spacing: 0.3px; }
    .pa-gdots { display: flex; justify-content: center; gap: 10px; margin: 0 0 14px; }
    .pa-gdots i { width: 16px; height: 16px; border-radius: 50%; border: 3px solid #2b2b2b; background: #fff; transition: background 0.15s, transform 0.15s; }
    .pa-gdots i.on { background: #06d6a0; transform: scale(1.15); }
    .pa-gkeys { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
    .pa-gkeys button { min-height: 64px; border-radius: 18px; border: 4px solid #2b2b2b; background: #fff; color: #2b2b2b; cursor: pointer;
      font-family: 'Lilita One', 'Arial Black', sans-serif; font-size: 30px; line-height: 1; padding: 0; touch-action: manipulation;
      -webkit-tap-highlight-color: transparent; box-shadow: inset 0 -6px 0 rgba(0,0,0,0.08), 0 5px 0 rgba(0,0,0,0.25); }
    .pa-gkeys button:hover { background: #fff8e1; }
    .pa-gkeys button:focus-visible { outline: 4px solid #4cc9f0; outline-offset: 2px; }
    .pa-gkeys button:active, .pa-gkeys button.pa-gtap { transform: translateY(3px); box-shadow: inset 0 -3px 0 rgba(0,0,0,0.08), 0 2px 0 rgba(0,0,0,0.25); }
    .pa-gx { position: absolute; top: 10px; right: 10px; width: 48px; height: 48px; border-radius: 50%; border: 3px solid #2b2b2b; background: #fff; padding: 0;
      display: grid; place-items: center; cursor: pointer; box-shadow: 0 3px 0 rgba(0,0,0,0.2); }
    .pa-gx svg { width: 24px; height: 24px; display: block; }
    @media (max-height: 520px) {
      .pa-gcard { width: min(620px, 100%); display: grid; grid-template-columns: 1fr 1.1fr; gap: 4px 18px; align-items: center; text-align: left; padding: 16px 18px; }
      .pa-glock { margin: 0 0 4px; width: 52px; height: 52px; } .pa-glock svg { width: 32px; height: 32px; }
      .pa-gcard > .pa-glock, .pa-gcard > h2, .pa-gcard > .pa-gask, .pa-gcard > .pa-gdots { grid-column: 1; }
      .pa-gdots { justify-content: flex-start; margin: 0; }
      .pa-gkeys { grid-column: 2; grid-row: 1 / span 4; } .pa-gkeys button { min-height: 52px; font-size: 26px; }
      .pa-gkeys { margin-right: 46px; } .pa-gx { top: 8px; right: 8px; width: 42px; height: 42px; }
    }
    @keyframes paFade { from { opacity: 0; } }
    @keyframes paPop { from { transform: scale(0.85); opacity: 0; } }
    @keyframes paShake { 20% { transform: translateX(-12px); } 40% { transform: translateX(10px); } 60% { transform: translateX(-7px); } 80% { transform: translateX(4px); } }
    @media (prefers-reduced-motion: reduce) { .pa-gate, .pa-gcard, .pa-gcard.pa-gno { animation: none; } }
    @keyframes paFloat { to { transform: translateY(-10px) rotate(3deg); } }
    @keyframes paSpin { to { transform: rotate(360deg); } }
    @keyframes paTwinkle { from { opacity: 0.45; } to { opacity: 1; } }
    @media (prefers-reduced-motion: reduce) { .pa-moon, .pa-wall::before, .pa-wall::after, .pa-breathe .pa-sun { animation: none; } }
    @media (max-height: 430px) { .pa-wallbox { flex-direction: row; flex-wrap: wrap; justify-content: center; padding: 10px 18px 16px; } .pa-wallbox h1 { width: auto; } .pa-wallbox p { width: 100%; } .pa-moon { width: 100px; order: -1; } }
  `));

  Arcade.parent = Object.assign(P, {
    where: WHERE, load, save, today, add, total, allowed, isOver, giveMore, holdButton, open, checkLimit, gate, passed, grownButton,
    gateAnswer: () => gateNums.slice(),        // (tests only: the three numbers the open check asks for)
    bedtime, isBedtime, stayUp, clock, nowMin, night, WAKE,
    breakMin, setBreak, runSec, isBreak, endBreak, BREAKS,
    // drawing quality for the kit: true = draw fewer pixels (old tablets)
    lite() { return P.liteStart() > 0; },
    // (Dec 22) the lite level a game starts with: 0 sharp, 1, 2 fewest pixels
    liteStart() { const d = load(); const n = GFX[d.gfx]; return n >= 0 ? n : (d.slow ? 1 : 0); },
    gfx() { return load().gfx; },             // 'auto' | 'low' | 'medium' | 'high' | 'ultra'
    setGfx(v) { const d = load(); d.gfx = gfxName(v); if (d.gfx === 'auto') d.slow = false; save(d); },
    ultra() { return load().gfx === 'ultra'; },
    GFX_LEVELS: Object.keys(GFX),
    // the kit calls this when it measures slow frames
    markSlow() { const d = load(); if (!d.slow) { d.slow = true; save(d); } },
    // (Dec 17) ...and this when it later ran sharp for a good while: the device wasn't slow after all
    markFast() { const d = load(); if (d.slow) { d.slow = false; save(d); } },
    // Calm motion: 'auto' (calm only when the device asks for less motion) or 'calm' (always)
    setMotion(v) { const d = load(); d.motion = v === 'calm' ? 'calm' : 'auto'; save(d); if (Arcade.calm && Arcade.calm.refresh) Arcade.calm.refresh(); },
    // Hold to hear (Nov 27, 20-point plan #2): on unless a grown-up switched it off
    hearOn() { return load().hear !== 'off'; },
    // Phone buzz (Dec 16): a short buzz on big hits (g.juice.buzz in shared.js); Android phones + tablets that can
    buzzOn() { return load().buzz !== 'off'; },
    setBuzz(on) { const d = load(); d.buzz = on ? 'on' : 'off'; save(d); },
    setHear(on) { const d = load(); d.hear = on ? 'on' : 'off'; save(d); },
    // Sound effects (Dec 14, 20-point plan #17): 'new' (ZzFX, arcade/sounds.js) or 'classic' (the sounds from before)
    soundsStyle() { return load().sounds === 'classic' ? 'classic' : 'new'; },
    setSounds(v) { const d = load(); d.sounds = v === 'classic' ? 'classic' : 'new'; save(d); },
    deviceCalm() { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } },
    _tick: tick, MORE_MIN, KEEP_DAYS,
  });
})();
