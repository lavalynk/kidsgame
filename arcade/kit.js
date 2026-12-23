// =====================================================================
// Arcade kit, part 2: the game engine (Arcade.start). Only the 16 arcade game pages need it (not coloring + maze).
//
// (Dec 23, visual plan Phase 6: "split arcade/shared.js so a page loads only what it uses".)
// shared.js has saving, players, sound + music, particles, drawing helpers, icons, looks... = what
// EVERY page needs (the hub, coloring, maze, My House, Sticker Book, Jukebox, Parent corner).
// This file is Arcade.start(config): the game loop, the canvas, input, touch buttons, menus, results.
// A game page loads it right after shared.js:
//     <script src="../arcade/shared.js"></script>
//     <script src="../arcade/kit.js"></script>
// It borrows shared.js's helpers from Arcade._kit (made at the end of shared.js), so the code below
// is exactly the code that used to sit inside shared.js and needs no changes.
// =====================================================================
(function () {
  'use strict';
  const { MEDAL_RANK, PHONE_FIT, Particles, STEP, TAP_HAND, audio, button, calm, confetti, draw, escapeHTML, goTo, guardTaps, h, icons, isPhone, looks, makeCam, makeJuice, math, mixWhite, perf, popIn, profiles, setZoom, starsHTML, store, summary, toast } = Arcade._kit;

  // ------------------------------------------------------------------
  // Arcade.start(config) — runs one game
  // ------------------------------------------------------------------
  // config = {
  //   id: 'bike', title: 'Turbo Bike Challenge',
  //   view: { w: 960, h: 540 },          // the game's drawing size
  //         (add flex: true, maxW: 1300 to let it stretch wider on wide screens; read g.W)
  //   background: '#87ceeb',             // page color around the game
  //   music: 'race',                     // song while playing (optional)
  //   howTo: [ { pic: '<svg>', text: 'Go!', keys: 'Right arrow' }, ... ],
  //   buttons: { left: [ {id:'ArrowUp', icon: Arcade.icons.up}, ...], right: [...] },
  //   levels: () => [ { id, name, pic, locked, meta } ],   // optional level picker
  //   setup(g, level),    // (re)build the game for a level  (called on start + restart)
  //   update(g, dt),      // move things; dt is always 1/120 s
  //   draw(g, ctx),       // paint everything in view coordinates
  //   onPause(g), onResume(g)  // optional
  // }
  function start(config) {
    document.body.classList.add('ar-kitgame');   // (news toasts slide in at the side, see .ar-toast in shared.css)
    const settings = store.settings();
    const save = store.game(config.id);
    store.markPlayed(config.id);           // shows up in "play again" on the hub
    audio.useSounds(config.id); audio.zzWarm();   // this game's own sound effects (arcade/sounds.js)
    // today's Daily Surprise is in this game? A little present pops up to say so (see arcade/daily.js)
    if (Arcade.daily) {
      const t = Arcade.daily.today();
      if (!t.done && t.ch.game === config.id) setTimeout(() => toast('Surprise!', Arcade.daily.gift(false)), 900);
    }
    document.body.classList.add('ar-game');
    if (config.background) document.body.style.setProperty('--ar-bg', config.background);
    const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    if (isTouch) document.body.classList.add('ar-touch');

    // ---- canvas menus (Nov 20): games with `canvasMenus: true` get their menus drawn with
    // Phaser + Rex UI (arcade/canvasmenu.js) instead of HTML panels. Each menu below builds a
    // "screen" for CM when it's on, and its old HTML panel otherwise.
    const CM = config.canvasMenus && window.ArcadeMenus ? window.ArcadeMenus : null;
    if (CM) { CM.starOn = icons.star(true); CM.starOff = icons.star(false); CM.lockIcon = icons.lock; }
    const starItems = (n) => [0, 1, 2].map(i => ({ svg: icons.star(i < n) }));
    const toArcade = () => { goTo(back.href, { wait: 0 }); };

    // ---- page structure ----
    const stage = h('div', { class: 'ar-stage' });
    const canvas = h('canvas');
    stage.appendChild(canvas);
    document.body.appendChild(stage);
    const ctx = canvas.getContext('2d', { alpha: !!config.layer3D });   // (opaque: every game paints its whole picture, so the browser needn't blend it with the page: Nov 24. Dec 18: Bowling's 3D picture sits UNDER the game canvas, so its canvas is see-through: config.layer3D)
    if (CM) CM.boot();                       // (after the game's canvas, so the game's canvas stays the page's first one)

    const back = h('a', { class: 'round-btn ar-corner ar-back', href: config.home || '../index.html', 'aria-label': 'Back to arcade' }, icons.home);
    const pauseBtn = h('button', { class: 'round-btn ar-corner ar-pause', type: 'button', 'aria-label': 'Pause' }, icons.pause);
    // the ? help button under pause (Keith, Dec 17: the how-to pictures show once, then live behind a ? button)
    const helpBtn = h('button', { class: 'round-btn ar-corner ar-help', type: 'button', 'aria-label': 'How to play' }, icons.help);
    helpBtn.hidden = true; let helpOff = false;
    // where it stands: under pause, unless the game says (config.helpSpot: 'left' of pause, right of 'home', 'homeBelow')
    // or the list here (picked from pictures of every game: the spot that covers nothing of that game)
    // (Dec 17 playtest: under pause it sat on the RC mini map and the edge of the golf course.) More than one word:
    // 'wideHomeBelow' = under home on big wide screens (a computer), where RC's mini map reaches up to the top row.
    const HELP_SPOT = { golf: 'left', rc: 'left wideHomeBelow' };
    const helpSpot = config.helpSpot || HELP_SPOT[config.id];
    if (helpSpot) for (const w of helpSpot.split(' ')) if (w !== 'below') helpBtn.classList.add('at-' + w);
    document.body.append(back, pauseBtn);
    // (Dec 17, playtest: random tapping during play kept hitting Home, so little kids left the game without meaning
    //  to. While a game is playing, Home now takes two taps: the first one makes the button grow with a ring and a
    //  "Tap again" bubble, a second tap within 3 seconds goes home. Everywhere else, and while the big "turn me"
    //  picture waits, one tap still goes home at once, as Keith asked on Nov 22.)
    let homeArmed = -1e9, homeT = 0;
    const homeTip = h('div', { class: 'ar-hometip', 'aria-hidden': 'true' }, 'Tap again');
    back.appendChild(homeTip);
    back.addEventListener('click', (e) => {
      if (typeof g === 'undefined' || g.state !== 'play' || turnShowing() || performance.now() - homeArmed < 3000) return;
      e.preventDefault();
      homeArmed = performance.now();
      audio.sfx('click');
      back.classList.add('ar-armed');
      clearTimeout(homeT); homeT = setTimeout(() => { back.classList.remove('ar-armed'); homeArmed = -1e9; }, 3000);
    }, true);
    if ((config.howTo || []).length && config.controlsCard !== false) document.body.append(helpBtn);
    const rotateHint = h('div', { class: 'ar-rotate' }, icons.rotate + '<span>Turn me sideways!</span>');
    if (config.view.w > config.view.h) document.body.appendChild(rotateHint);
    // Phones held upright (Keith's plan, point 2): the wide games are tiny that way, so a big
    // picture asks to turn the phone, and the game waits. A small button underneath lets
    // grown-ups play upright anyway (for phones with the turning locked); remembered until
    // the browser tab is closed.
    let upright = false;
    try { upright = sessionStorage.getItem('ar-upright') === '1'; } catch (e) { /* no storage */ }
    const TURN_PIC = `<svg class="ar-turnpic" viewBox="0 0 120 120" aria-hidden="true"><g class="ar-turnphone"><rect x="38" y="14" width="44" height="92" rx="9" fill="#fff" stroke="#2b2b2b" stroke-width="6"/><rect x="46" y="26" width="28" height="64" rx="3" fill="#4cc9f0"/><circle cx="60" cy="98" r="3.5" fill="#2b2b2b"/></g><path d="M18 40 A46 46 0 0 1 40 12" fill="none" stroke="#ffd166" stroke-width="8" stroke-linecap="round"/><path d="M30 6 L44 10 L38 23" fill="none" stroke="#ffd166" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const UPRIGHT = `<svg viewBox="0 0 48 48"><rect x="14" y="4" width="20" height="40" rx="5" fill="#fff" stroke="#2b2b2b" stroke-width="4"/><path d="M20 17 L30 24 L20 31 Z" fill="#06d6a0" stroke="#2b2b2b" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
    const turnBox = h('div', { class: 'ar-turn', role: 'dialog', 'aria-label': 'Turn the screen sideways' }, TURN_PIC);
    const keepUpright = h('button', { type: 'button', class: 'ar-turnok', 'aria-label': 'Play upright' }, UPRIGHT);
    keepUpright.addEventListener('click', () => {
      audio.resume(); audio.sfx('click'); upright = true;
      try { sessionStorage.setItem('ar-upright', '1'); } catch (e) { /* no storage */ }
      resize();
    });
    turnBox.appendChild(keepUpright);
    if (config.view.w > config.view.h) document.body.appendChild(turnBox);
    let tallPhone = false;
    // the big "turn me" picture only covers the game while playing (menus work fine upright)
    const turnShowing = () => {
      const on = tallPhone && !upright && g.state === 'play';
      // (Dec 17) body.ar-turnshow is on while the picture covers the game, and an 'ar-turn' event says when it comes or
      //  goes (detail.on), so the how-to card and its voice can wait for the phone to be turned
      if (on !== document.body.classList.contains('ar-turnshow')) {
        document.body.classList.toggle('ar-turnshow', on);
        try { dispatchEvent(new CustomEvent('ar-turn', { detail: { on } })); } catch (e) {}
      }
      return on;
    };

    const overlay = h('div', { class: 'ar-overlay' });
    document.body.appendChild(overlay);

    // ---- the game object handed to setup/update/draw ----
    const g = {
      W: config.view.w, H: config.view.h,
      ctx, canvas,
      // 'easy' | 'normal' | 'challenge' (games with `difficulty: false` are always 'normal')
      difficulty: profiles.little() ? 'easy' : config.difficulty === false ? 'normal' : settings.difficulty,
      // Little-kid preset for this player (see profiles.age): games add extra help when true
      little: profiles.little(),
      // how fast game time runs (1 = normal). Little kids get config.littleSpeed in
      // racing / action games, so everything moves a bit slower and there's more time to react.
      speed: 1,
      level: null,                              // the level object chosen in the picker
      time: 0,                                  // seconds of play since setup
      state: 'menu',                            // 'menu' | 'play' | 'paused' | 'over'
      particles: new Particles(),               // drawn on top of the game automatically
      juice: null,                              // game feel helpers (squash, dust, sparkle, tiny pause...): see makeJuice()
      save,                                     // this game's saved record (persisted by g.store())
      input: null,
      // pick a value by difficulty: g.pick(easy, normal, challenge)
      pick(e, n, c) { return { easy: e, normal: n, challenge: c }[this.difficulty]; },
      store() { store.save(); },
      sfx: (n, o) => audio.sfx(n, o),           // (o = { rate: higher / lower, vol: softer })
      tone: (f, l, o) => audio.tone(f, l, o),
      toast,
      unlock(key, label) {
        if (demo) return false;               // (nothing the "Show me" demo does counts)
        if (save.unlocked.includes(key)) return false;
        save.unlocked.push(key); store.save();
        audio.sfx('unlock');
        toast('New: ' + label, icons.gift);
        return true;
      },
      isUnlocked(key) { return save.unlocked.includes(key); },
      // Trophies: one-time awards. If the game lists config.trophies, the trophy
      // room in the menu shows them (secret ones stay "???" until you earn them).
      achieve(key, label) {
        if (demo) return;
        if (save.achievements.includes(key)) return;
        save.achievements.push(key); store.save();
        const tr = (config.trophies || []).find(t => t.id === key);
        toast((tr ? 'Trophy: ' + tr.name : label) + (tr && tr.secret ? ' (secret!)' : ''), icons.trophy);
        if (Arcade.stickers) Arcade.stickers.check();      // a trophy can earn a sticker too (see arcade/stickers.js)
      },
      hasTrophy: (key) => save.achievements.includes(key),
      finish: (result) => finish(result),
      // steer the music while playing (see audio.setMood / audio.stinger):
      //   g.music.mood({ energy: 0..2, tempo: 1.08, key: 2, muffle: 0..1 })
      //   g.music.stinger('treasure' | 'streak' | 'lead' | 'lastlap' | 'boss')
      music: {
        // (Dec 17) a boss fight's own song: g.music.boss(true) when the boss shows up (the 'boss' stinger plays over the
        // new song's quiet intro), g.music.boss(false) once it's beaten, back to the level's song. A game can pass its own
        // boss song: g.music.boss(true, songRecipe). Pausing keeps the boss song; a new level starts with the level's song.
        boss: (on, song) => {
          const want = on ? (song || audio.songs.boss) : null;
          if (want === bossSong) return;
          bossSong = want;
          if (!config.music || g.state !== 'play') return;
          audio.play(levelSong(), on ? { fade: 0.5 } : { quick: true, fade: 0.8 });
        },
        mood: (m) => audio.setMood(m),
        stinger: (k) => { if (g.state === 'play') audio.stinger(k); },
        get: () => Object.assign({}, audio.mood),
      },
      play: (lv) => startLevel(lv),          // start a level right away (e.g. a custom one)
      showControls: () => showControls(currentLevel),   // the controls card (see showControls)
      panel: (el) => show(el),               // show a game's own menu panel
      hidePanel: () => hide(),
      pause: () => pause(),
      restart: () => restart(),
      menu: () => showLevels(),
      menuMusic: () => menuMusic(),          // start the menu song (e.g. in a game's own garage panel)
      help: () => showHowTo(() => showLevels(), 'Got it!'),   // the how-to-play pictures, then back to the menu
    };

    // ---- input ----
    const input = {
      keys: new Set(), pressed: new Set(),
      pointer: { x: 0, y: 0, down: false, startX: 0, startY: 0, justDown: false, justUp: false, id: null },
      down(...codes) { return codes.some(c => this.keys.has(c)); },
      // true once per key press
      hit(...codes) { const k = codes.find(c => this.pressed.has(c)); if (k) { this.pressed.delete(k); return true; } return false; },
    };
    g.input = input;
    const GAME_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);
    addEventListener('keydown', (e) => {
      // ("Show me" is playing: any key skips it, and isn't a game key)
      if (demo) { if (GAME_KEYS.has(e.code)) e.preventDefault(); if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) demo.skip(); return; }
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (g.state === 'play') pause(); else if (g.state === 'paused') resume();
        return;
      }
      // (a canvas menu is open: leave the arrows / Space to it. Phaser skips a key whose default was already stopped,
      //  and the menus move their focus ring with the arrows: canvasmenu.js "Keys")
      if (GAME_KEYS.has(e.code) && !(CM && CM.isOpen)) e.preventDefault();
      if (!input.keys.has(e.code)) input.pressed.add(e.code);
      input.keys.add(e.code);
      audio.resume();
    });
    addEventListener('keyup', (e) => { if (!demo) input.keys.delete(e.code); });
    addEventListener('blur', () => input.keys.clear());

    // pointer in view coordinates
    let scale = 1, offX = 0, offY = 0;
    function toView(e) {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
    }
    canvas.addEventListener('pointerdown', (e) => {
      audio.resume();
      if (input.pointer.id !== null && input.pointer.id !== e.pointerId) return;
      const p = toView(e);
      Object.assign(input.pointer, { x: p.x, y: p.y, startX: p.x, startY: p.y, down: true, justDown: true, id: e.pointerId });
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (input.pointer.id !== null && e.pointerId !== input.pointer.id) return;
      const p = toView(e); input.pointer.x = p.x; input.pointer.y = p.y;
    });
    const up = (e) => {
      if (e.pointerId !== input.pointer.id) return;
      const p = toView(e); input.pointer.x = p.x; input.pointer.y = p.y;
      input.pointer.down = false; input.pointer.justUp = true; input.pointer.id = null;
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);

    // On-screen touch buttons press "virtual keys", so games only check keys.
    // (Nov 23, new plan point 4: the touch pad.) Same rules in every game:
    //  - left pad = moving, right pad = doing; the game's main button (`main: true`, e.g. Jump or Gas)
    //    is the biggest and sits on the outside edge, where a thumb rests.
    //  - every button has its own color (`color`, or one picked from its key below): a pale tint
    //    when resting, and it LIGHTS UP (full color + a glow) while a finger is on it.
    //  - the whole pad listens, not each button: a thumb can roll from Left to Right (or Gas to Item)
    //    without lifting, a touch in the gap goes to the nearest button, and a thumb that slips a
    //    little off its button keeps holding it. Several fingers work at once (each is tracked).
    const PAD_COLORS = { ArrowLeft: '#4cc9f0', ArrowRight: '#4cc9f0', ArrowUp: '#4cc9f0', ArrowDown: '#4cc9f0',
      Space: '#06d6a0', KeyX: '#b388ff' };
    const pads = [];                    // { el, side, recs: [{ el, id, main }] }
    const padCount = new Map();         // key id -> how many fingers hold it
    const padHeld = new Map();          // pointer id -> the button it holds
    // a color as "r,g,b", so the CSS can make tints and glows of it
    const rgbOf = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].join(','); };
    function padPress(rec) {
      const n = padCount.get(rec.id) || 0;
      if (!n) {
        if (!input.keys.has(rec.id)) input.pressed.add(rec.id);
        input.keys.add(rec.id);
      }
      padCount.set(rec.id, n + 1);
      rec.el.classList.add('down');
    }
    function padRelease(rec) {
      const n = (padCount.get(rec.id) || 1) - 1;
      if (n <= 0) { padCount.delete(rec.id); input.keys.delete(rec.id); }
      else padCount.set(rec.id, n);
      // (the light stays on while another finger still holds the same button)
      if (![...padHeld.values(), ...[...crossHeld.values()].flat()].some(r => r === rec)) rec.el.classList.remove('down');
    }
    function padHold(pid, rec) {
      const prev = padHeld.get(pid);
      if (prev === rec) return;
      if (rec) padHeld.set(pid, rec); else padHeld.delete(pid);
      if (prev) padRelease(prev);
      if (rec) { audio.resume(); padPress(rec); }
    }
    // THE 4-WAY PAD (Dec 16, Potion Quest): config.buttons = { left: [Left, Right, Up, Down], layout: { left: 'cross' } }.
    // Four round buttons in a diamond. Where the thumb is, seen from the MIDDLE of the diamond, says which way:
    // straight = one key, in between = two keys at once (Up + Right), and a thumb can slide all the way round.
    const WAY = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const crossHeld = new Map();        // pointer id -> the list of buttons it holds
    function crossSet(pid, recs) {
      const old = crossHeld.get(pid) || [];
      if (recs.length) crossHeld.set(pid, recs); else crossHeld.delete(pid);
      for (const r of old) if (!recs.includes(r)) padRelease(r);
      for (const r of recs) if (!old.includes(r)) { audio.resume(); padPress(r); }
    }
    function crossAt(pad, x, y) {
      const b = pad.el.getBoundingClientRect(), dx = x - (b.left + b.width / 2), dy = y - (b.top + b.height / 2), d = Math.hypot(dx, dy);
      if (d < b.width * 0.05) return null;                           // (right in the middle: keep what it was)
      return pad.recs.filter(r => { const w = WAY[r.id]; return w && (dx * w[0] + dy * w[1]) / d > 0.42; });   // (each way reaches 65 degrees to both sides)
    }
    // which button is a finger on? The nearest one, if it's close enough. `reach` = how far
    // from a button's middle still counts, in button radiuses.
    function padAt(pad, x, y, reach) {
      let best = null, bestD = Infinity;
      for (const rec of pad.recs) {
        const r = rec.el.getBoundingClientRect();
        if (!r.width) continue;
        const rad = r.width / 2, d = Math.hypot(x - (r.left + rad), y - (r.top + r.height / 2)) / rad;
        if (d < bestD) { bestD = d; best = rec; }
      }
      return bestD <= reach ? best : null;
    }
    function padReset() { for (const pid of [...crossHeld.keys()]) crossSet(pid, []); for (const pid of [...padHeld.keys()]) padHold(pid, null); }
    // "One thumb" mode (Nov 23, new plan point 4, part 2; profiles.oneThumb): a game can hand in a 2nd,
    // smaller set of buttons, config.oneThumb = { buttons: { left, right }, stack: ['right'], howTo: [...] },
    // and help more while g.oneThumb is true (drive by itself, aim for you...). Both sets are built; the
    // body class ar-thumb picks which one shows (`full` pads or `thumb` pads). `stack` = that side's
    // buttons go one above the other (Up over Down). howTo = the controls card's pictures for it.
    function makePads(buttons, kind, stack) {
      for (const side of ['left', 'right']) {
        const list = buttons[side] || [];
        if (!list.length) continue;
        const shape = buttons.layout && buttons.layout[side];      // 'cross' (4 ways) or 'fan' (3 buttons round the corner)
        // (beside the picture a pad without its own layout is: Left + Right side by side, 2 others above each other, 3 = two over the main one)
        const ids = list.map(b => b.id), auto = shape || (list.length === 1 ? 'solo' : list.length === 3 ? 'tri' : ids.every(i => /Arrow(Left|Right)/.test(i)) ? 'lr' : 'col');
        const pad = { el: h('div', { class: 'ar-pad ' + side + ' ' + kind + ' ' + auto + (stack && stack.includes(side) ? ' stack' : '') }), side, kind, shape: auto, recs: [] };
        for (const b of list) {
          const el = h('button', { type: 'button', 'aria-label': b.label || b.id, 'data-key': b.id, class: b.main ? 'main' : '' }, b.icon);
          el.style.setProperty('--pc', rgbOf(b.color || PAD_COLORS[b.id] || '#ffd166'));
          pad.el.appendChild(el);
          pad.recs.push({ el, id: b.id, main: !!b.main });
        }
        const el = pad.el;
        if (shape === 'cross') {
          const hold = (e) => { const r = crossAt(pad, e.clientX, e.clientY); if (r) crossSet(e.pointerId, r); };
          el.addEventListener('pointerdown', (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (err) { /* (old browsers) */ } crossHeld.set(e.pointerId, []); hold(e); });
          el.addEventListener('pointermove', (e) => { if (crossHeld.has(e.pointerId)) hold(e); });      // (anywhere: the thumb may wander off the pad)
          for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(k, (e) => crossSet(e.pointerId, []));
          el.addEventListener('contextmenu', (e) => e.preventDefault());
          document.body.appendChild(el); pads.push(pad);
          continue;
        }
        el.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          const rec = padAt(pad, e.clientX, e.clientY, 1.6);
          if (!rec) return;
          try { el.setPointerCapture(e.pointerId); } catch (err) { /* (old browsers) */ }
          padHold(e.pointerId, rec);
        });
        el.addEventListener('pointermove', (e) => {
          const cur = padHeld.get(e.pointerId);
          if (!cur) return;
          const next = padAt(pad, e.clientX, e.clientY, 1.05);        // rolled onto another button?
          if (next && next !== cur) { padHold(e.pointerId, next); return; }
          if (!next && !padAt(pad, e.clientX, e.clientY, 2.3)) padHold(e.pointerId, null);   // wandered far away
        });
        const up = (e) => { if (padHeld.has(e.pointerId)) padHold(e.pointerId, null); };
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
        el.addEventListener('lostpointercapture', up);
        el.addEventListener('contextmenu', (e) => e.preventDefault());   // (a long press must not open a menu)
        document.body.appendChild(el);
        pads.push(pad);
      }
    }
    if (config.buttons) makePads(config.buttons, 'full');
    if (config.buttons && config.oneThumb) makePads(config.oneThumb.buttons, 'thumb', config.oneThumb.stack);
    g.oneThumb = false;
    // switch between all the buttons and one thumb (startLevel does it from the player's setting; tests too)
    g.setOneThumb = (on) => {
      g.oneThumb = !!(on && config.oneThumb);
      document.body.classList.toggle('ar-thumb', g.oneThumb);
      if (config.padsClear) resize();                       // (fewer buttons = more room for the picture)
      padReset();
    };
    // tests: where the buttons are, which are lit, which keys are held
    // the developer's diagnostics screen (Dec 16): only with ?debug in the address, see arcade/devtools.js
    if (/[?&]debug\b/.test(location.search)) {
      const me = document.querySelector('script[src*="arcade/shared.js"]');
      document.head.appendChild(h('script', { src: (me ? me.src : '../arcade/shared.js').replace('shared.js', 'devtools.js') }));
    }
    window.__pads = () => ({ keys: [...input.keys], thumb: g.oneThumb, pads: pads.map(p => ({ side: p.side, kind: p.kind, shown: getComputedStyle(p.el).display !== 'none', buttons: p.recs.map(r => {
      const b = r.el.getBoundingClientRect();
      return { id: r.id, main: r.main, down: r.el.classList.contains('down'), shown: !!r.el.offsetParent,
        x: b.left, y: b.top, w: b.width, h: b.height, color: r.el.style.getPropertyValue('--pc') };
    }) })) });

    // ---- the buttons get their OWN room (Dec 16, Keith: "the controls are over the screen, hard to play") ----
    // config.padsClear: on a touch screen the game picture gives up some space, so no button ever lies on top of it.
    // Two ways to do that: the buttons beside the picture (a phone held sideways) or below it (a tablet, or a phone
    // held upright). We try both and take the one with the bigger picture. g.padSide = 'side' / 'below' / '' (no buttons).
    // (Best together with view.flex: then the view gets a bit narrower instead of everything getting smaller.)
    function padRoom(availW, availH, inW, inH) {
      const body = document.body.classList; g.padSide = '';
      canvas.style.marginBottom = '';
      if (!body.contains('ar-touch')) return [availW, availH];
      const phone = isPhone(), kind = g.oneThumb ? 'thumb' : 'full', mine = pads.filter(p => p.kind === kind);
      const WIDE = { cross: 2.44, fan: 2.44, lr: 2.12, tri: 2.12, col: 1.28, solo: 1.35 };      // how many buttons wide each kind of pad is beside the picture
      const units = Math.max(1, ...mine.map(p => WIDE[p.shape])), big = mine.some(p => p.shape === 'cross');
      const size = (w, h) => {                                                      // how big would the picture be in this much room?
        const vw = config.view.flex ? math.clamp(g.H * w / h, config.view.w, config.view.maxW || config.view.w * 1.4) : g.W, k = Math.min(w / vw, h / g.H);
        return w > 0 && h > 0 ? vw * k * g.H * k : 0;
      };
      // (thin pads leave room for bigger buttons; one thumb = little kids = never smaller than 76)
      const bSide = kind === 'thumb' ? math.clamp(inW * 0.088, 76, 92) : units < 1.5 ? math.clamp(inW * 0.088, 66, 84) : math.clamp(inW * 0.073, 60, 84), bBelow = phone ? Math.min(68, inW * 0.175) : math.clamp(inH * 0.1, 70, 84);
      const upright = innerHeight > innerWidth * 1.1;
      const padW = bSide * units, padH = big ? bBelow * 2.44 : kind === 'thumb' ? (mine.some(p => p.el.classList.contains('stack')) ? (phone ? 170 : 216) : 124) : phone && upright ? 152 : 112;
      const side = [Math.min(availW, inW - 2 * (padW + 14)), availH], below = [availW, Math.min(availH, inH - padH - 22 - (phone ? innerHeight * 0.05 : 0))];
      const useSide = size(...side) >= size(...below);
      g.padSide = useSide ? 'side' : 'below';
      if (!useSide) canvas.style.marginBottom = (inH - below[1]) + 'px';        // (the picture sits in the middle of the room that's left)
      document.body.style.setProperty('--b', (useSide ? bSide : bBelow) + 'px');
      return useSide ? side : below;
    }

    // ---- sizing: letterbox the view into the window ----
    function resize() {
      redrawNow = true;                                  // (a resized canvas is blank: draw it again at once, even when paused)
      // how many real pixels we draw per screen dot: sharp screens get 2, "lite" (slow devices) 1 or less
      // (Dec 22: Ultra = up to 3 on the sharpest phones and tablets; only when a grown-up picked it)
      const dpr = lite === 2 ? 0.7 : Math.min(lite ? 1 : ultra ? 3 : 2, window.devicePixelRatio || 1);
      liteGlows();
      const fit = isPhone() ? PHONE_FIT : 1;             // phones: 90% of the screen
      // (minus the room the notch / rounded corners / home bar take: the stage's padding, see shared.css)
      const st = getComputedStyle(stage), notchW = (parseFloat(st.paddingLeft) || 0) + (parseFloat(st.paddingRight) || 0), notchH = (parseFloat(st.paddingTop) || 0) + (parseFloat(st.paddingBottom) || 0);
      let availW = Math.min(innerWidth * fit, innerWidth - notchW) - 8, availH = Math.min(innerHeight * fit, innerHeight - notchH) - 8;
      if (config.padsClear) [availW, availH] = padRoom(availW, availH, innerWidth - notchW, innerHeight - notchH);
      // view.flex: the game can be drawn wider than view.w (up to view.maxW) so a
      // wide phone screen is filled edge to edge instead of showing bars on the sides
      if (config.view.flex && config.padsClear && !g.padSide) g.W = config.view.maxW;      // (no touch buttons = always the whole view)
      else if (config.view.flex) g.W = Math.round(Math.max(config.view.w, Math.min(config.view.maxW || config.view.w * 1.4, g.H * availW / availH)));
      scale = Math.min(availW / g.W, availH / g.H);
      // (Dec 17) a screen much taller than the picture (an iPad): the picture fills the width edge to edge, with the
      //  bands carrying it on above and below (see "bands" below), so no thin strip of plain color is left at the sides.
      //  Touch screens only: a computer's window keeps its framed picture (and its frame timing stays as it was)
      if (isTouch && !isPhone() && g.padSide !== 'side' && availH - g.H * scale > 48) scale = Math.min((availW + 8) / g.W, availH / g.H);
      const cssW = Math.floor(g.W * scale), cssH = Math.floor(g.H * scale);
      canvas.style.width = cssW + 'px';
      canvas.style.height = cssH + 'px';
      canvas.width = Math.floor(cssW * dpr);
      canvas.height = Math.floor(cssH * dpr);
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
      offX = (innerWidth - cssW) / 2; offY = (innerHeight - cssH) / 2;
      // (Dec 17, playtest: a tablet held upright played the game in a short strip across the middle, about a third of
      //  the screen, with only the small "Turn me sideways" tag. Tablets now get the big turn picture too, like phones;
      //  "play upright" still lets grown-ups play that way.)
      const tall = innerHeight > innerWidth * 1.1 && config.view.w > config.view.h && (innerWidth < 900 || isTouch);
      document.body.classList.toggle('ar-tall', tall);
      document.body.classList.toggle('ar-padside', g.padSide === 'side');
      document.body.classList.toggle('ar-padbelow', g.padSide === 'below');
      tallPhone = tall && (isPhone() || isTouch);
      layoutBands();
      drawFrame();
    }

    // ---- the picture carries on into the empty bands above and below it (Dec 17) ----
    // Every game draws a wide picture (about 16:9). A screen with another shape, like an iPad (4:3) or a tablet played
    // upright, had plain empty bands above and below it. The game can't just be stretched, and drawing it taller would
    // mean changing every game. So the picture's top and bottom edges are carried on into those bands: the sky goes
    // on up, the grass or the lane goes on down, and the whole screen looks like the game. Two small canvases, each
    // one line of pixels high, copied from the picture's top and bottom edge about 10 times a second and stretched
    // by the browser (so it costs next to nothing). They are added last on the page, behind the game, and only on a touch screen.
    // (var: resize() may run before these lines have run; then it skips the bands until the next resize)
    // Far from the picture the copied edge fades into one plain color (the edge's average), so a tall band (a tablet
    // played upright) shows no long streaks.
    var bandTop = h('canvas', { class: 'ar-band top', 'aria-hidden': 'true' }), bandBot = h('canvas', { class: 'ar-band bottom', 'aria-hidden': 'true' });
    var bands = false, bandAt = 0, bandAvgAt = 0;
    function layoutBands() {
      if (!bandTop) return;
      const r = canvas.getBoundingClientRect();
      const above = Math.round(r.top), below = Math.round(innerHeight - r.bottom);
      bands = isTouch && r.width > 0 && Math.min(above, below) > 24;   // (touch screens: phones, tablets)
      document.body.classList.toggle('ar-bands', bands);
      if (!bands) { document.body.style.removeProperty('background'); return; }
      // (added to the page only once a screen needs them, so a computer's page has just the game's own canvases)
      if (!bandTop.isConnected) document.body.append(bandTop, bandBot);
      document.body.style.setProperty('--band-split', Math.round((r.top + r.bottom) / 2) + 'px');
      // (each band reaches 12 px past every edge, under the picture and off the screen, so its soft blurred edge
      //  never shows as a thin dark line)
      const put = (b, y, hh) => {
        Object.assign(b.style, { left: (r.left - 12) + 'px', width: (r.width + 24) + 'px', top: (y - 12) + 'px', height: (hh + 24) + 'px' });
        b.width = Math.max(1, Math.round(canvas.width / 24)); b.height = 1;   // (coarse + blurred: something passing the edge leaves a soft trace, not a streak)
      };
      put(bandTop, 0, above); put(bandBot, Math.floor(r.bottom), below);
      bandAt = 0;
    }
    function paintBands() {
      if (!bands) return;
      const now = performance.now();
      if (now - bandAt < (lite ? 250 : 100)) return;
      bandAt = now;
      // (the top and bottom 2.5% of the picture, squeezed into one row: a bush right at the edge blends into the
      //  grass around it instead of smearing a dark streak up the band)
      const cw = canvas.width, ch = canvas.height, k = Math.max(1, Math.round(ch * 0.025));
      try {
        for (const b of [bandTop, bandBot]) { const c = b.getContext('2d'); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; }
        bandTop.getContext('2d').drawImage(canvas, 0, 0, cw, k, 0, 0, bandTop.width, 1);
        bandBot.getContext('2d').drawImage(canvas, 0, ch - k, cw, k, 0, 0, bandBot.width, 1);
      } catch (e) { /* (a canvas that isn't ready yet: next time) */ }
      if (now - bandAvgAt < 800) return;
      bandAvgAt = now;
      try {
        const avg = (b) => {
          const d = b.getContext('2d').getImageData(0, 0, b.width, 1).data; let r = 0, gg = 0, bl = 0;
          for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; bl += d[i + 2]; }
          const n = d.length / 4, f = 0.93;            // (the same slight darkening as the bands)
          return `rgb(${Math.round(r / n * f)},${Math.round(gg / n * f)},${Math.round(bl / n * f)})`;
        };
        const a = avg(bandTop), z = avg(bandBot);
        document.body.style.background = `linear-gradient(${a} 0, ${a} var(--band-split), ${z} var(--band-split), ${z} 100%)`;
      } catch (e) { /* (a picture the browser won't let us read, like a page opened from a file: the bands still show) */ }
    }
    addEventListener('resize', resize);
    addEventListener('orientationchange', () => setTimeout(resize, 200));

    // ---- "lite" drawing for older tablets (Nov 16) ----
    // Drawing fewer pixels is by far the biggest speed-up for a canvas game. So while a
    // level is playing we keep an eye on how long the frames take. Slower than about
    // 33 frames a second for a while? Switch to lite: draw at half the sharpness (then
    // the browser stretches the picture) and make fewer sparkles. Still slow? One more
    // step down. The device remembers it's slow (Arcade.parent.markSlow), so next time
    // games start in lite right away. Grown-ups can force it on or off in the Parent corner.
    //   lite: 0 = sharp, 1 = fast, 2 = fastest
    const PA = window.Arcade && window.Arcade.parent;
    // Dec 22 (visual plan Phase 6): the Parent corner has five choices: Automatic / Low / Medium / High / Ultra
    // (Arcade.parent.liteStart() = the lite level to start with; Low = 2, Medium = 1, High + Ultra = 0).
    let lite = PA ? (PA.liteStart ? PA.liteStart() : (PA.lite() ? 1 : 0)) : 0;
    const autoLite = !PA || PA.load().gfx === 'auto';
    const ultra = !!(PA && PA.ultra && PA.ultra());
    Particles.rich = ultra;
    // Nov 24 (point 9 part 2): it used to wait for 150 slow frames, which on a tablet managing 10 a second was
    // 15 seconds of jerky play. Now it's TIME: the average of about the last 0.35 s, and after 2.5 s of playing
    // in a row slower than ~33 a second, one step down (then again after another 2.5 s if it's still slow).
    // Dec 17 (visual plan, phase 6): it can go back UP too. Before, one slow start (a phone still busy loading the first
    // time, or a hot moment) left the device marked slow for good, and every game after that was drawn blurry.
    //  - the first 1.5 s of each round don't count (pictures and sounds are still being made then)
    //  - in lite, when the frames come on time AND the game's own work (steps + picture) is small for 6 s in a row,
    //    one step back up. Sharp for 20 s after that = the device isn't slow after all (Arcade.parent.markFast).
    //  - slow again within 15 s of going up = it really can't: down again, and no more going up on this page.
    //  - a lite level set by hand (g.setLite, tests) or by the Parent corner stays as it is.
    let slowAvg = 16, slowT = 0, workAvg = 4, fastT = 0, warm = 0, upAt = -1, sharpT = 0, upLock = false, ups = 0, handLock = false;
    // Even 30 (Dec 17): a device that is still slow at the lowest lite level used to wobble between 60 and 30 pictures a
    // second (about 40), which looks jerkier than a steady 30. Then the game draws every OTHER screen refresh on purpose
    // (`half`: frame() skips a refresh when less than 30 ms went by; the game's fixed steps keep the speed the same).
    // When the work gets small again (8 s) it tries full speed once more; if it then has to come back, it stays at 30.
    let half = false, halfT = 0, calmT = 0, halfOut = false, halfLock = false;
    Particles.lite = lite > 0;
    function halfTick(ms) {
      if (lite === 2 && !half) { halfT = slowAvg > 22 ? halfT + ms : 0;
        if (halfT > 3000) { half = true; halfT = 0; calmT = 0; if (halfOut) halfLock = true; } }
      else if (half && !halfLock) { calmT = workAvg < 9 ? calmT + ms : 0;
        if (calmT > 8000) { half = false; halfOut = true; calmT = 0; slowAvg = 16; } }
    }
    function watchSpeed(ms) {
      if (!autoLite || ms > 250) return;                    // (a long gap = the tab was away, not a slow frame)
      warm += ms; if (warm < 1500) return;
      slowAvg += (ms - slowAvg) * Math.min(0.5, ms / 350);
      workAvg += ((perf.work || 0) - workAvg) * 0.05;
      slowT = slowAvg > 30 ? slowT + ms : 0;                // (how long it has been slow without a break: one hiccup isn't slow)
      halfTick(ms);
      if (upAt >= 0) upAt += ms;
      if (lite < 2 && slowT > 2500 && !handLock) {         // (handLock: set by hand with g.setLite = it stays, down too)
        lite++; slowT = 0; slowAvg = 16; fastT = 0; sharpT = 0;
        if (upAt >= 0 && upAt < 15000) upLock = true;       // (it went up and couldn't keep up: stay down now)
        upAt = -1;
        Particles.lite = true;
        if (PA) PA.markSlow();
        resize();
        return;
      }
      if (lite > 0 && !upLock) {
        fastT = slowAvg < 20 && workAvg < (lite === 2 ? 4 : 5) ? fastT + ms : 0;
        if (fastT > 6000) {
          lite--; fastT = 0; slowT = 0; upAt = 0; ups++;
          Particles.lite = lite > 0;
          resize();
        }
      } else if (lite === 0 && upAt >= 0 && PA) {
        sharpT += ms;
        if (sharpT > 20000) { upAt = -1; sharpT = 0; if (PA.markFast) PA.markFast(); }
      }
    }
    g.film = Arcade.motion ? Arcade.motion.makeFilm(g) : { slow() {}, push() {}, tick: () => 1, apply() {}, hud() {}, world() {}, reset() {}, info: () => ({ rate: 1 }) };   // (slow motion + camera push-ins: arcade/motion.js)
    // ---- The film look for a whole game (Dec 20, visual plan, Phase 5) ----
    // config.film = { y, name, start } switches it on (name(level) = other words for the plate, '' = bars only, for a game
    // that already shows the name; start: false = only the end); the game calls g.filmBars(ctx) once in its draw, just before its score.
    //   start: dark bars + the place's name on a plate (y = where the plate's middle sits), only when the place is a NEW
    //          one (not on Again, Show me or Friends). Nothing waits for it: the game already runs, and the first touch
    //          or key sends it away.
    //   end:   when the round is over the bars close in, until the results come. g.filmShut() = "my replay's own bars
    //          were just there" (the bars then stay shut instead of sliding in a second time).
    const FILM_SECS = 1.9;
    const film = { on: false, name: '', t0: -1, until: 0, end: 0, last: null, overAt: -1, shutAt: -9, showing: '', starts: 0, ends: 0 };
    function filmStart(lv) {
      const id = lv ? lv.id : null;
      const F = config.film;
      film.on = !!F && F.start !== false && !demo && !!lv && id !== film.last && !/^fr-/.test(id || '');
      if (!demo && id) film.last = id;
      film.name = film.on ? String((F.name ? F.name(lv) : lv.name) || '').replace(/<[^>]*>/g, '').replace(/^\d+\.\s*/, '') : '';
      film.end = FILM_SECS; film.until = FILM_SECS - 0.4; film.overAt = film.t0 = -1; film.showing = '';
      if (film.on) film.starts++;
    }
    g.filmShut = () => { film.shutAt = performance.now() / 1000; };
    g.filmInfo = () => Object.assign({}, film);
    // is the name plate up right now? (a game can keep its own big words away until it has gone)
    g.filmNaming = () => film.on && !!film.name && g.state === 'play' && g.time - Math.max(0, film.t0) < film.until + 0.2;
    g.filmBars = (ctx) => {
      film.showing = '';
      if (g.state === 'play' && film.on) {
        if (film.t0 < 0) film.t0 = g.time;      // (from its first picture: Potion Quest picks a hero first)
        const t = g.time - film.t0;
        // a touch or a key: the plate slides out now, the bars right behind it
        if (t < film.until && t > 0.05 && (input.pointer.down || input.keys.size)) { film.until = t; film.end = t + 0.35; }
        if (draw.filmIntro(ctx, g.W, g.H, t, Math.max(0, t - film.end), { name: film.name, until: film.until, y: (config.film || {}).y })) film.showing = 'start';
        else if (t > film.end) film.on = false;
      } else if (g.state === 'over' && config.film && !demo && !/^fr-/.test((currentLevel || {}).id || '')) {
        const now = performance.now() / 1000;
        if (film.overAt < 0) { film.overAt = now - film.shutAt < 0.4 ? now - 1 : now; film.ends++; }
        if (draw.filmIntro(ctx, g.W, g.H, now - film.overAt, 0)) film.showing = 'end';
      }
    };
    g.juice = makeJuice(g);                                 // (game feel: see makeJuice above)
    g.cam = makeCam();                                      // (the following camera: see makeCam above)

    // ---- The Star Road (Nov 24, new plan point 8): stars in this game unlock new looks ----
    // config.looks = { kinds: ['hat', 'trail'] (or 'color': a paint job, Turbo Bike + Mini RC Racers), max: (g) => most stars there are (optional) }
    // Saved in save.looks = { best, got: [ids], fresh: [ids not seen yet], hat, trail }.
    // `best` = the most stars this player ever had here, so "New game" (which wipes the levels)
    // never takes a look away.
    function lookSave() {
      if (!save.looks) save.looks = { best: 0, got: [], fresh: [], hat: null, trail: null };
      return save.looks;
    }
    function starsNow() {
      let n = 0;
      for (const k in save.levels) if (!/^fr-/.test(k)) n += save.levels[k].stars || 0;
      return n;
    }
    // the road: the looks this game has, in the order they unlock, each with the stars it needs
    // (spread out over at most three quarters of all the stars there are, so every player gets them all
    // without needing every last star; the first one comes after only a couple of stars)
    let roadCache = null;
    function starRoad() {
      if (!config.looks) return [];
      if (roadCache) return roadCache;
      const kinds = (config.looks.kinds || ['hat', 'trail']).filter(k => looks.KINDS[k]);
      const list = [];
      for (let i = 0; i < 4; i++) for (const k of kinds) list.push({ kind: k, ...looks.KINDS[k][i] });
      let max = config.looks.max ? config.looks.max(g) : 0;
      if (!max && config.levels) max = config.levels(g).filter(l => !/^fr-/.test(l.id || '') && !l.noStars).length * 3;
      max = Math.max(max, list.length * 2);
      // the first after 2 stars, then evenly up to three quarters of them, but never more than 8 apart
      const step = Math.min(8, (max * 0.75 - 2) / Math.max(1, list.length - 1));
      list.forEach((r, i) => { r.stars = i ? Math.max(list[i - 1].stars + 1, Math.round(2 + step * i)) : 2; });
      return (roadCache = list);
    }
    // (Nov 28, Winter Wonderland) this game's winter presents (looks.giftsFor: the woolly hat, snowflakes, Frosty paint)
    const giftRoad = () => config.looks ? looks.giftsFor((config.looks.kinds || ['hat', 'trail']).filter(k => looks.KINDS[k]), config.id) : [];
    // count the stars, unlock what they reach; returns the NEW looks (fresh ones the player hasn't seen).
    // gifts = true (after a round): in winter the winter presents come too
    function checkLooks(gifts) {
      if (!config.looks || (window.Arcade && window.Arcade.demoOn)) return [];
      const L = lookSave();
      L.best = Math.max(L.best || 0, starsNow());
      const fresh = starRoad().filter(r => L.best >= r.stars && !L.got.includes(r.id));
      // (Dec 15) Bop's presents (his sticker calendar on the hub) are here too, with a NEW badge on the Looks button
      for (const r of looks.bopFor((config.looks.kinds || ['hat', 'trail']).filter(k => looks.KINDS[k]), config.id)) if (!L.got.includes(r.id)) { L.got.push(r.id); L.fresh.push(r.id); }
      if (gifts && looks.winterNow()) fresh.push(...giftRoad().filter(r => !L.got.includes(r.id)));
      for (const r of fresh) { L.got.push(r.id); L.fresh.push(r.id); }
      if (fresh.length) store.save();
      return fresh;
    }
    function nextLook() { const L = lookSave(); return starRoad().find(r => !L.got.includes(r.id)) || null; }
    function wear(kind, id) { const L = lookSave(); L[kind] = L[kind] === id ? null : id; store.save(); }
    // what the player has on (only looks they really have; a demo wears them too)
    const worn = (kind) => { const L = save.looks; const id = L && L[kind]; return id && L.got.includes(id) ? id : null; };
    const trailMem = {};
    let rainbowI = 0, trailCount = 0;
    g.looks = {
      get hat() { return config.looks ? worn('hat') : null; },
      get trailId() { return config.looks ? worn('trail') : null; },
      get colorId() { return config.looks ? worn('color') : null; },
      // (colors, Nov 24) the color to paint the bike / car with right now, or null = its own paint
      paint(t = g.time) { const id = this.colorId; return id ? looks.colorAt(id, t) : null; },
      // take a look off (e.g. picking a paint in a shop takes the Star Road color off, so the new paint shows)
      takeOff(kind) { const L = lookSave(); if (L[kind]) { L[kind] = null; store.save(); } },
      // call every step with where the trail comes out; it lets out a bit now and then while moving.
      // o: to (your own world-space Particles; default g.particles), key (several things with trails),
      //    on (false = don't add any now: standing still, hidden...), scale (bigger / smaller bits),
      //    angle + speed (the bits fly off that way), always (even when it isn't moving: a ship in scrolling space)
      trail(x, y, o = {}) {
        const id = this.trailId;
        if (!id || o.on === false) return;
        const tr = looks.TRAILS.find(t => t.id === id), key = o.key || 'me';
        const m = trailMem[key] || (trailMem[key] = { t: -1, x, y });
        if (g.time < m.t) m.t = -1;                         // (a new round: the clock started again)
        const every = tr.every * (calm() ? 1.6 : 1);
        if (g.time - m.t < every) return;
        if (!o.always && Math.hypot(x - m.x, y - m.y) < 2.5 * (o.scale || 1) && m.t >= 0) { m.t = g.time; return; }   // (not moving: nothing)
        m.t = g.time; m.x = x; m.y = y;
        const bit = Object.assign({}, tr.bit);
        if (o.scale) bit.size *= o.scale;
        // (o.angle + o.speed: the bits fly off that way, e.g. out of a spaceship's engine; o.always = even when not moving)
        if (o.angle != null) { bit.angle = o.angle; bit.spread = 0.5; bit.speed = o.speed || 120; bit.gravity = 0; }
        if (tr.rainbow) bit.colors = [looks.RAINBOW[rainbowI++ % looks.RAINBOW.length]];
        (o.to || g.particles).burst(x, y, bit);
        trailCount++;
      },
      // (Nov 24, part 4) a one-off puff of the worn trail's bits, for games where you TAP instead of move
      // (Bubble School: where the finger touches; Piano Star: out of the key you press).
      // o: to, scale, count (how many bits), angle + spread (the way they fly; default all round), speed
      splash(x, y, o = {}) {
        const id = this.trailId;
        if (!id) return;
        const tr = looks.TRAILS.find(t => t.id === id);
        const bit = Object.assign({}, tr.bit);
        bit.count = Math.max(1, Math.round((o.count || 6) * (calm() ? 0.5 : 1)));
        bit.size *= o.scale || 1;
        bit.speed = o.speed || 140;
        bit.life = Math.max(bit.life, 0.7);
        bit.drag = 2;
        if (o.angle != null) { bit.angle = o.angle; bit.spread = o.spread || 1.2; }
        if (tr.rainbow) bit.colors = looks.RAINBOW;
        (o.to || g.particles).burst(x, y, bit);
        trailCount += bit.count;
      },
      info: () => ({ trails: trailCount, hat: g.looks.hat, trail: g.looks.trailId, color: g.looks.colorId }),   // (for tests)
      road: () => starRoad(),
      check: (gifts) => checkLooks(gifts),
      // (for games with their own main menu, like Mini RC Racers: open the Looks screen; back = where Back goes)
      screen: (back) => looksScreen(back),
      fresh: () => !!(config.looks && lookSave().fresh.length),
      next: () => nextLook(),
      stars: () => lookSave().best || 0,
    };
    checkLooks();            // (stars earned before the Star Road came along count right away: they show as NEW)

    // the Looks screen: the stars you have, the next look and every hat / trail (tap one to put it on / take it off)
    function looksScreen(back) {
      const L = lookSave(), nx = nextLook();
      // (Nov 28) + the winter presents: the ones you have, or (in winter) still to unwrap: tap = yours right away
      const road = starRoad().concat(giftRoad().filter(r => L.got.includes(r.id) || looks.winterNow()), looks.bopFor(config.looks.kinds || ['hat', 'trail'], config.id));
      const rows = [];
      const chips = [{ svg: icons.star(true), text: String(L.best || 0) }];
      if (nx) chips.push({ svg: nx.svg, text: (L.best || 0) + '/' + nx.stars });
      rows.push({ t: 'chips', items: chips });
      // one column per kind (hats | trails), side by side (one under the other on an upright phone, bigger there)
      const cols = [], upr = innerWidth < innerHeight;
      const kinds3 = (config.looks.kinds || []).length > 2;   // (3 kinds, Turbo Bike: two side by side, the third under them)
      for (const kind of (config.looks.kinds || ['hat', 'trail'])) {
        const mine = road.filter(r => r.kind === kind);
        if (!mine.length) continue;
        const items = mine.map(r => {
          const have = L.got.includes(r.id);
          if (r.gift && !have) return { pic: r.svg, label: r.name, say: r.name + '. A winter present!', attr: 'look-' + r.id, badge: looks.FLAKE,
            meta: [{ svg: looks.FLAKE }], onTap: () => {
              audio.sfx('unlock'); L.got.push(r.id); L[kind] = r.id; store.save(); confetti(60); looksScreen(back);
            } };
          // (pictures only; one still to earn shows how many stars it needs + a padlock)
          return { pic: r.svg, label: r.name, attr: 'look-' + r.id, picked: have && L[kind] === r.id, locked: !have,
            badge: have && L.fresh.includes(r.id) ? looks.NEW : null,
            meta: have ? [] : [{ svg: icons.star(true) }, { text: String(r.stars) }],
            onTap: () => {
              if (!have) { audio.sfx('bonk'); return; }
              audio.sfx(L[kind] === r.id ? 'click' : 'sparkle'); wear(kind, r.id); looksScreen(back);
            } };
        });
        const five = items.length > 4;      // (a winter present makes 5: smaller tiles, so they still fit on one line)
        cols.push({ w: 370, rows: [{ t: 'heading', text: looks.NAMES[kind] || kind }, { t: 'tiles', w: upr ? (five ? 70 : 86) : five ? 62 : 80, h: upr ? (five ? 110 : 124) : kinds3 ? 100 : five ? 108 : 118, items }] });
      }
      if (kinds3 && !upr) { rows.push({ t: 'cols', cols: cols.slice(0, 2), gap: 24 }); rows.push(...cols[2].rows); }
      else rows.push(cols.length > 1 ? { t: 'cols', cols, gap: 24 } : cols[0].rows[1]);
      showScreen({ id: 'looks', title: 'Looks', rows,
        footer: { t: 'buttons', items: [{ icon: icons.left, label: 'Back', color: 'white', attr: 'back', onTap: () => {
          audio.sfx('click'); L.fresh = []; store.save(); (back || shellMenu)();
        } }] },
        onKey: (c) => { if (c === 'Escape') { L.fresh = []; store.save(); (back || shellMenu)(); } } });
    }
    // the big "New!" moment after a round that reached a new look: then the results as usual
    function newLookScreen(fresh, then) {
      const L = lookSave(), first = fresh[fresh.length - 1];
      audio.sfx('unlock');
      [784, 988, 1175, 1568].forEach((f, i) => setTimeout(() => audio.tone(f, 0.18, { type: 'triangle', vol: 0.22 }), 250 + i * 130));
      setTimeout(() => confetti(160), 200);
      const done = () => { L.fresh = L.fresh.filter(id => !fresh.some(r => r.id === id)); store.save(); then(); };
      const snowy = fresh.every(r => r.gift);   // (only winter presents: a frosty blue banner)
      // (winter presents come 1-3 at once: all of them side by side, the same size, like presents under a tree)
      const rows = snowy && fresh.length > 1 ? [
        { t: 'pics', items: fresh.map(r => r.svg), size: fresh.length > 2 ? 140 : 170, glow: true },
        { t: 'text', text: 'Winter presents!', size: 34, big: true, color: '#bde0fe' },
      ] : [
        { t: 'pics', items: [first.svg], size: fresh.length > 1 ? 170 : 220, glow: true },
        { t: 'text', text: first.name + '!', size: 34, big: true, color: '#ffd166' },
      ].concat(fresh.length > 1 ? [{ t: 'pics', items: fresh.slice(0, -1).slice(-4).map(r => r.svg), size: 70 }] : []);
      showScreen({ id: 'newlook', banner: 'New!', bannerColor: snowy ? '#4895ef' : '#9d4edd', fit: true, rows, footer: { t: 'buttons', items: [
        { icon: first.svg, label: 'Wear it!', color: 'big', attr: 'wear', onTap: () => {
          audio.sfx('sparkle'); for (const r of fresh) L[r.kind] = r.id; done();
        } },
        { icon: icons.next, label: 'OK', color: 'white', attr: 'ok', onTap: () => { audio.sfx('click'); done(); } },
      ] }, onKey: (c) => { if (c === 'Enter' || c === 'Space' || c === 'Escape') done(); } });
    }
    g.lite = () => lite;                                    // (for tests and curious games)
    g.setLite = (n) => { lite = n; upLock = true; handLock = true; half = false; Particles.lite = n > 0; resize(); };   // (set by hand = it stays)
    g.liteInfo = () => ({ lite, ups, upLock, fastT, workAvg, slowAvg, warm, half, halfLock, ultra, auto: autoLite, gfx: PA ? PA.load().gfx : "auto" });
    g.liteTest = { watch: watchSpeed, half(on) { half = !!on; halfLock = false; halfOut = false; halfT = calmT = 0; }, set(n) { lite = n; upLock = false; handLock = false; half = halfLock = halfOut = false; halfT = calmT = 0; upAt = -1; warm = 0; fastT = slowT = sharpT = 0; slowAvg = 16; Particles.lite = n > 0; resize(); } };   // (tests: an automatic lite level)
    // In lite drawing the glows go too (Nov 24, point 9 part 2): a glow (shadowBlur) is a blur of everything drawn
    // with it, one of the slowest things a canvas does. While lite, the game's canvas simply ignores glows: the
    // games need do nothing (their hidden pre-painted pictures keep theirs). Grown-ups' "sharp" keeps them.
    var glowsOff = false;                                  // (var: resize() may run before this line)
    function liteGlows() {
      const off = lite > 0;
      if (off === glowsOff) return;
      glowsOff = off;
      if (off) Object.defineProperty(ctx, 'shadowBlur', { configurable: true, get: () => 0, set: () => {} });
      else delete ctx.shadowBlur;                         // (back to the canvas's own glow)
    }
    g.glows = () => !glowsOff;

    // ---- the loop ----
    let acc = 0, last = performance.now(), raf = 0;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (half && g.state === 'play' && now - last < 30) return;   // (even 30 a second, see `half`)
      perf.frames++;
      // (Dec 17 playtest: hidden while the how-to card is up too: after turning the phone the card's speaker button sat on it)
      const helpOn = g.state === 'play' && !helpOff && !demo && !controlsCard;   // (the ? stands there only while a round plays,
      if (helpBtn.hidden === helpOn) helpBtn.hidden = !helpOn;          //  so the menus never make room for it)
      // (Dec 17: no gray, dead pause button over a menu. Dec 18, launch build: on a small sideways phone it peeked out
      //  behind the pause menu's corner, so it hides while any menu is up too; the menu has its own Keep playing button.)
      const menuUp = (CM && CM.isOpen) || overlay.classList.contains('show');
      const pauseVis = g.state === 'play' || (g.state === 'paused' && !menuUp) ? '' : 'hidden';
      if (pauseBtn.style.visibility !== pauseVis) pauseBtn.style.visibility = pauseVis;
      if (g.state === 'play') watchSpeed(now - last); else warm = 0;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (howToLater && g.state === 'play' && !demo && !turnShowing()) { const a = howToLater; howToLater = null; showControls(a.lv, a.force); }   // (turned: now the card)
      if (demo && demo.ending) {             // "Your turn!": the game stands still, then starts fresh
        acc = 0; demo.wait -= dt;
        if (demo.wait <= 0) stopDemo();
      } else if (g.state === 'play' && (turnShowing() || controlsCard)) {   // waiting for the phone to turn / the controls card
        acc = 0; input.pressed.clear();
      }
      else if (g.state === 'play') {
        acc += dt * g.speed * g.film.tick(dt);   // (little kids: game time runs a bit slower; g.film.slow = slow motion)
        let steps = 0;
        const t0 = performance.now();
        while (acc >= STEP) {
          acc -= STEP;
          // a tiny pause on a big hit (g.juice.stop): the game stands still for a blink (taps wait for it)
          if (g.juice.frozen()) { g.juice.step(STEP); continue; }
          steps++;
          g.time += STEP;
          if (demo && !demo.ending) demoStep(STEP);   // ("Show me": the hand presses for the game)
          config.update(g, STEP);
          g.particles.update(STEP);
          g.juice.step(STEP);
          input.pointer.justDown = false;
          input.pointer.justUp = false;
          if (g.state !== 'play') { acc = 0; break; }
        }
        // forget taps the game didn't use — but only after the game has had a turn.
        // (On fast 120 Hz+ screens some frames run no game step at all; clearing then
        //  would swallow a jump press before the game ever saw it.)
        if (steps > 0) { input.pressed.clear(); perf.stepMs += performance.now() - t0; perf.stepN += steps; }
        perf.workStep = performance.now() - t0;     // (this frame's steps, for the lite watcher's "is there room?")
      } else if (g.state === 'over') {
        g.particles.update(dt); // let the last sparkles finish
        if (bestMo) { bestMo.t += dt; redrawNow = true; }   // (the new-best moment moves every frame)
      }
      // Less work, less battery (Nov 24, point 9): while the game is PAUSED nothing in it moves, so its picture is
      // drawn once a second (and at once after a resize or when the state changes); behind a menu ('menu' / 'over')
      // 30 times a second instead of every screen refresh (60, or 120 on fast tablets). Playing = every frame.
      // (Nov 24, later run: under a TITLE screen (ArcadeMenus.covers(): its own color all over) the game can't be seen at
      //  all, so it isn't drawn there; it's drawn again at once when that screen goes.)
      const hidden = !demo && CM && CM.isOpen && CM.covers && CM.covers();
      const gap = demo ? 0 : hidden ? Infinity : g.state === 'paused' ? 1000 : (g.state === 'menu' || g.state === 'over') ? 30 : 0;
      const st = g.state + (hidden ? '#' : '');
      if (!gap || redrawNow || drawnState !== st || now - lastDraw >= gap) {
        drawFrame(); perf.draws++;
        lastDraw = now; redrawNow = false; drawnState = st;
      }
      if (demo) demoDraw();
    }
    var lastDraw = 0, redrawNow = true, drawnState = '';   // (var: resize() sets redrawNow before this line has run)
    function drawFrame() {
      const t0 = performance.now();
      ctx.save();
      const sh = g.state === 'play' && g.juice.offset();   // (g.juice.shake: the whole picture jiggles a little)
      if (sh) ctx.translate(sh.x, sh.y);
      if (g.state === 'play') g.film.apply(ctx);
      config.draw(g, ctx);
      if (g.state === 'play') g.film.world(ctx);         // (a game may have stepped out of the camera's push for its score)
      g.particles.draw(ctx);
      if (g.state === 'play') g.juice.drawRush(ctx, g.W, g.H);
      ctx.restore();
      g.juice.drawFlash(ctx);
      if (bestMo) drawBest(ctx);
      paintBands();
      if (g.state === 'play') {                          // (only the playing picture counts: that's the one that must keep up)
        // (perf.flush, tools only: wait until the pixels are really painted, so the time includes the painting;
        //  otherwise the browser paints later and the time only counts the drawing orders)
        if (perf.flush) ctx.getImageData(0, 0, 1, 1);
        const ms = performance.now() - t0;
        perf.drawMs += ms; perf.drawN++; if (ms > perf.drawWorst) perf.drawWorst = ms;
        perf.work = (perf.workStep || 0) + ms; perf.workStep = 0;
      }
    }

    // ---- menus ----
    function show(panel) {
      closeControls();
      if (CM && CM.isOpen) CM.close();                  // (a game's own HTML panel replaces a canvas menu)
      // a game can make every panel the same size (config.panelClass adds its own CSS class)
      if (config.panelClass && panel.classList.contains('ar-panel')) panel.classList.add(...config.panelClass.split(' '));
      if (panel.classList.contains('ar-panel') && (!config.panelClass || panel.classList.contains('ar-results'))) panel.classList.add('ar-arcade');   // the dark arcade-cabinet look (results always get it)
      overlay.innerHTML = '';
      overlay.appendChild(panel);
      overlay.classList.add('show');
      document.body.classList.add('ar-menu-open');      // (hides the on-screen driving buttons)
      padReset();                                       // (and lets go of any held ones)
      fitPanel();
      popIn(panel);                                     // (bouncy entrance, if GSAP is here)
    }
    // Make the open menu fit the screen: if it's taller or wider than the window
    // (phones held sideways!), shrink the whole panel evenly instead of cutting it off.
    // Games with their own panel sizing (config.panelClass, like RC) are left alone.
    function fitPanel() {
      const panel = overlay.firstElementChild;
      if (!panel || config.panelClass || !panel.classList.contains('ar-panel') || !overlay.classList.contains('show')) return;
      setZoom(panel, 1);
      // room around the panel: the overlay's padding (5% on phones, more next to a notch) + a little gap
      const os = getComputedStyle(overlay);
      const pad = 8 + (parseFloat(os.paddingLeft) || 0) + (parseFloat(os.paddingRight) || 0);
      const padH = 8 + (parseFloat(os.paddingTop) || 0) + (parseFloat(os.paddingBottom) || 0);
      // very long lists (like Piano Star's 58 songs) scroll up and down instead of shrinking,
      // so the buttons stay big enough for little fingers
      // Also: a menu that would have to shrink a LOT to fit the height (a small phone, a long level list)
      // scrolls instead, so its tiles stay big enough to tap (Nov 20).
      const kw = (innerWidth - pad) / panel.offsetWidth, kh = (innerHeight - padH) / panel.offsetHeight;
      const scroll = panel.classList.contains('ar-scroll') || (kh < 0.72 && kh < kw);
      overlay.classList.toggle('ar-scrolling', scroll);
      const k = Math.min(1, kw, scroll ? 1 : kh);
      setZoom(panel, k < 0.98 ? k : 1);
    }
    addEventListener('resize', fitPanel);
    // menus that change inside (tabs, pickers) get re-fitted too
    new MutationObserver(() => requestAnimationFrame(fitPanel)).observe(overlay, { childList: true, subtree: true });
    function hide() { overlay.classList.remove('show'); overlay.innerHTML = ''; document.body.classList.remove('ar-menu-open'); if (CM) CM.close(); }
    // a canvas menu: the HTML overlay goes away, Phaser draws the screen
    function showScreen(screen) {
      if (CM.dry) { CM.open(screen); return; }               // (getting ready behind the title: see getReady())
      closeControls();
      overlay.classList.remove('show'); overlay.innerHTML = '';
      CM.open(screen);
    }

    // the level "Show me" plays from a menu: the one you're on, else the next one to play
    function demoLevel() {
      if (currentLevel) return currentLevel;
      if (!config.levels) return null;
      const n = nextLevel(config.levels(g));
      return n ? n.lv : null;
    }
    function showHowTo(then, label, noDiff) {
      if (CM) {
        showScreen({ id: 'help', title: config.title, rows: [{ t: 'tiles', w: 170, h: 190,
          items: (config.howTo || []).map(s => ({ pic: s.pic, name: s.text, meta: s.keys ? [{ text: s.keys }] : [] })) }],
          footer: { t: 'buttons', items: [{ icon: noDiff ? icons.left : icons.play, label: label || 'Play!', color: noDiff ? 'white' : 'big', attr: 'ok', onTap: () => { audio.sfx('click'); then(); } }]
            .concat(config.showMe ? [{ icon: icons.showMe, label: 'Show me', color: 'yellow', attr: 'showme', onTap: () => { audio.resume(); audio.sfx('click'); startDemo(demoLevel()); } }] : []) },
          onKey: (c) => { if (c === 'Enter' || c === 'Space' || c === 'Escape') then(); } });
        return;
      }
      show(howToPanel(then, label, noDiff));
    }
    function howToPanel(then, label, noDiff) {
      const p = h('div', { class: 'ar-panel wide' });
      p.appendChild(h('h1', { class: 'ar-title' }, config.title));
      const steps = h('div', { class: 'ar-steps' });
      for (const s of config.howTo || []) {
        steps.appendChild(h('div', { class: 'ar-step' },
          `<div class="pic">${s.pic}</div><div>${s.text}</div>` + (s.keys ? `<div class="keys">${s.keys}</div>` : '')));
      }
      p.appendChild(steps);
      const btns = h('div', { class: 'ar-btns' });
      btns.appendChild(button(noDiff ? icons.left : icons.play, label || 'Play!', noDiff ? 'white' : 'big', then));
      if (config.showMe) btns.appendChild(button(icons.showMe, 'Show me', 'yellow', () => { audio.resume(); startDemo(demoLevel()); }));
      p.appendChild(btns);
      return p;
    }

    // Level picker (only for games that have levels)
    function showLevels() {
      g.state = 'menu';
      if (config.menuMusic) menuMusic(); else stopPlay();
      // a game can draw its own main menu (with sub menus) instead of the level grid
      if (config.mainMenu) { config.mainMenu(g); return; }
      if (!config.levels) { startLevel(null); return; }
      // games with a logo get the video-game menu: one big START, everything else tucked away
      if (config.logo) { shellMenu(); return; }
      levelGrid();
    }
    // The old level picker (also the "Levels" page of the video-game menu).
    let levelTab = null;                 // (the open tab of a level picker with tabs: config.levelTabs)
    function levelGrid(onBack) {
      const all = config.levels(g);
      if (CM) {
        const items = [];
        let section = null;
        // A long list with sections (Piano Star's 64 songs, Nov 21): picture TABS along the top, one section at a
        // time, instead of one very long list. config.levelTabs = { 'section name': { icon, label } }.
        const secs = [...new Set(all.filter(l => l.section).map(l => l.section))];
        const tabbed = !!config.levelTabs && secs.length > 1;
        if (tabbed && !secs.includes(levelTab)) {
          // (first time: the tab of the level played last, or the first tab)
          levelTab = (currentLevel && all.find(l => l.id === currentLevel.id) || {}).section || secs[0];
        }
        for (const lv of all) {
          if (tabbed) { if (lv.section !== levelTab) continue; }
          else if (lv.section && lv.section !== section) { section = lv.section; items.push({ heading: section }); }
          const rec = save.levels[lv.id] || {};
          const meta = lv.meta != null ? CM.split(lv.meta) : (rec.medal ? [{ svg: icons.medal(rec.medal) }] : []).concat(rec.stars != null ? starItems(rec.stars) : []);
          items.push({ pic: lv.pic, name: lv.name, meta, locked: lv.locked, attr: 'level-' + lv.id,
            onTap: () => { if (lv.locked) { audio.sfx('bonk'); return; } audio.sfx('click'); startLevel(lv); } });
        }
        const rows = [{ t: 'tiles', items }];
        // (a game's extra stuff under the levels, as screen rows: config.extraRows(g, redraw))
        if (config.extraRows && !onBack) rows.push(...config.extraRows(g, () => levelGrid(onBack)));
        const out = onBack ? { icon: icons.left, label: 'Back', color: 'white', attr: 'back', onTap: () => { audio.sfx('click'); onBack(); } }
          : { icon: icons.home, label: 'Arcade', color: 'white', attr: 'arcade', onTap: toArcade };
        const top = tabbed ? { t: 'round', items: secs.map((sec, i) => {
          const tb = config.levelTabs[sec] || {};
          return { icon: tb.icon || all.find(l => l.section === sec).pic, label: tb.label || sec, attr: 'tab-' + i, picked: sec === levelTab,
            onTap: () => { if (sec === levelTab) return; audio.sfx('click'); levelTab = sec; levelGrid(onBack); } };
        }) } : null;
        showScreen({ id: 'levels', title: config.levelsTitle || 'Pick a level', top, rows, footer: { t: 'buttons', items: [out] },
          tab: tabbed ? levelTab : null,
          onKey: (c) => { if (c === 'Escape' && onBack) onBack(); } });
        return;
      }
      const p = h('div', { class: 'ar-panel wide' + (all.length > 24 ? ' ar-scroll' : '') });   // (long lists scroll)
      p.appendChild(h('h1', { class: 'ar-title' }, config.levelsTitle || 'Pick a level'));
      const grid = h('div', { class: 'ar-grid' });
      let section = null;
      for (const lv of all) {
        // optional headings: give levels a `section` name to split the grid
        if (lv.section && lv.section !== section) {
          section = lv.section;
          grid.appendChild(h('h2', { class: 'ar-title', style: 'grid-column:1/-1;font-size:22px;margin:8px 0 0' }, section));
        }
        const rec = save.levels[lv.id] || {};
        const tile = h('button', { type: 'button', class: 'ar-tile' + (lv.locked ? ' locked' : '') },
          `<div class="pic">${lv.pic || ''}</div><div>${lv.name}</div>` +
          `<div class="meta">${lv.meta != null ? lv.meta : (rec.medal ? icons.medal(rec.medal).replace('<svg', '<svg style="width:26px;height:26px;vertical-align:middle"') : '') + (rec.stars != null ? starsHTML(rec.stars) : '')}</div>` +
          (lv.locked ? `<div class="lock">${icons.lock}</div>` : ''));
        tile.addEventListener('click', () => {
          if (lv.locked) { audio.sfx('bonk'); tile.animate([{ transform: 'rotate(-4deg)' }, { transform: 'rotate(4deg)' }, { transform: 'none' }], 300); return; }
          audio.sfx('click');
          startLevel(lv);
        });
        grid.appendChild(tile);
      }
      p.appendChild(grid);
      if (config.extraMenu && !onBack) p.appendChild(config.extraMenu(g));
      const btns = h('div', { class: 'ar-btns' });
      if (onBack) btns.appendChild(button(icons.left, 'Back', 'white', () => { audio.sfx('click'); onBack(); }));
      else btns.appendChild(button(icons.home, 'Arcade', 'white', () => { goTo(back.href, { wait: 0 }); }));
      p.appendChild(btns);
      show(p);
    }

    // ---- the video-game menu: a big START that carries on where you left off ----
    function nextLevel(list) {
      const open = list.filter(l => !l.locked && !l.noStart);
      const todo = open.find(l => !(save.levels[l.id] || {}).done);
      if (todo) return { lv: todo, fresh: !open.some(l => (save.levels[l.id] || {}).done) };
      // everything finished: play the one with the fewest stars (go for gold!)
      let best = open[0], low = 9;
      for (const l of open) { const st = (save.levels[l.id] || {}).stars || 0; if (st < low) { low = st; best = l; } }
      return { lv: best, again: true };
    }
    // The title menu: the logo with PICTURE buttons under it (no reading needed, Keith Nov 5).
    //   big green PLAY      - straight into the next level you haven't beaten
    //   again arrow         - new game (start over from level 1), once you've played
    //   grid / gift / trophy / ? - levels, unlocks, trophies, help (Back comes here)
    //   house               - back to the arcade
    // Each picture has one short word under it. Pick with a tap, or with the
    // arrow keys + Enter/Space. Nothing pops up by itself.
    let menuKeys = null;
    // The Prizes box (Nov 29): everything that used to crowd the title menu, as big picture tiles with the
    // game's stars / medals / trophies on top. Each tile's attr is the old title button's, so
    // ArcadeMenus.tap('trophies') etc. still work once the box is open (tests/cmenu.py opens it by itself).
    function boxItems(pg, played, list) {
      const items = [];
      if (config.extraMenu || config.extraRows) items.push({ pic: icons.gift, name: 'Unlocks', label: 'Unlocks', attr: 'unlocks', onTap: pg(unlockPanel) });
      if (config.looks) items.push({ pic: looks.ICON, name: 'Looks', label: 'Looks', attr: 'looks', badge: lookSave().fresh.length ? looks.NEW : null, onTap: pg(() => looksScreen(shellMenu)) });
      if ((config.trophies || []).length) items.push({ pic: icons.trophy, name: 'Trophies', label: 'Trophies', attr: 'trophies', onTap: pg(trophyPanel) });
      if (config.menuExtras) for (const x of config.menuExtras(g)) items.push({ pic: x.icon, name: x.label, label: x.label, attr: (x.attr || '').replace(/^data-/, ''), onTap: pg(x.onClick) });
      if (config.howTo) items.push({ pic: icons.help, name: 'Help', label: 'Help', attr: 'help', onTap: pg(() => showHowTo(() => shellMenu(), 'Got it!', true)) });
      if (played) items.push({ pic: icons.again, name: 'New', label: 'New', attr: 'new', onTap: pg(() => newGamePanel(list[0])) });
      return items;
    }
    function boxScreen(played, list) {
      const pg = (fn) => () => { audio.resume(); audio.sfx('click'); fn(); };
      const trophies = config.trophies || [], sm = summary(config.id), got = trophies.filter(t => save.achievements.includes(t.id)).length;
      const chips = [];
      if (sm.gold + sm.silver + sm.bronze) chips.push({ svg: icons.medal(sm.gold ? 'gold' : sm.silver ? 'silver' : 'bronze'), text: String(sm.gold + sm.silver + sm.bronze) });
      if (sm.stars) chips.push({ svg: icons.star(true), text: String(sm.stars) });
      const nl = config.looks && nextLook();
      if (nl) chips.push({ svg: nl.svg, text: (lookSave().best || 0) + '/' + nl.stars });
      if (trophies.length) chips.push({ svg: icons.trophy, text: got + '/' + trophies.length });
      if (profiles.list().length > 1 || profiles.little()) chips.push({ svg: profiles.avatar(profiles.active()), text: profiles.active().name || '' });
      if (profiles.little()) chips.push({ svg: icons.little, text: '', little: true });     // (grown-ups can tell the gentle preset is on)
      const rows = [];
      if (chips.length) rows.push({ t: 'chips', items: chips });
      rows.push({ t: 'tiles', w: 150, h: 132, items: boxItems(pg, played, list) });
      showScreen({ id: 'more', title: 'Prizes', rows,
        footer: { t: 'buttons', items: [{ icon: icons.left, label: 'Back', color: 'white', attr: 'back', onTap: () => { audio.sfx('click'); shellMenu(); } }] },
        onKey: (c) => { if (c === 'Escape') shellMenu(); } });
    }
    function shellMenu() {
      g.state = 'title';
      if (menuKeys) removeEventListener('keydown', menuKeys);
      const list = config.levels(g);
      const nx = nextLevel(list);
      if (CM) {
        const played = list.some(l => save.levels[l.id]);
        const go = () => { audio.resume(); audio.sfx('go'); startLevel(played ? nx.lv : list[0]); };
        const pg = (fn) => () => { audio.resume(); audio.sfx('click'); fn(); };
        // Keith, Nov 29: "all of the title screens need major work ... less crowded". The title now has the logo, a big
        // Play and at most 3 round buttons: Levels, Prizes (a box with everything else) and Friends. The corner home
        // button already goes to the arcade, so there's no Arcade button any more.
        const box = boxItems(pg, played, list);
        const fresh = config.looks && lookSave().fresh.length;
        const small = [{ icon: icons.menu, label: config.levelsWord || 'Levels', attr: 'levels', onTap: pg(() => levelGrid(shellMenu)) }];
        // config.titleExtras(g) = [{ icon, label, attr, onClick }] (Dec 17, for Turbo Bike's Bikes button): ONE more round
        // picture button on the title, right after Levels (only the first item is used, so the title stays uncrowded)
        const extra = config.titleExtras ? (config.titleExtras(g) || [])[0] : null;
        if (extra) small.push({ icon: extra.icon, label: extra.label, attr: extra.attr, say: extra.say, onTap: pg(() => extra.onClick(g)) });
        if (box.length) small.push({ icon: icons.gift, label: 'Prizes', attr: 'more', badge: fresh ? looks.NEW : null, onTap: pg(() => boxScreen(played, list)) });
        if (config.friends && Arcade.net && Arcade.net.ready()) small.push({ icon: Arcade.net.FRIENDS_PIC, label: 'Friends', attr: 'friends', onTap: pg(() => config.friends(g)) });
        const rows = [{ t: 'round', items: [{ icon: icons.play, label: 'Play', big: true, attr: 'start', onTap: go }] }, { t: 'round', items: small }];
        if (config.menuMusic) menuMusic();
        showScreen({ id: 'title', look: 'title', bg: config.background, logo: config.logo, rows,
          onKey: (c) => { if (c === 'Enter' || c === 'Space') go(); } });
        return;
      }
      const el = h('div', { class: 'ar-titlescreen ar-nes', style: config.background ? `background:radial-gradient(circle at 50% 40%, ${mixWhite(config.background, 0.45)} 0, ${config.background} 70%)` : '' },
        `<div class="ar-logo">${config.logo}</div>`);
      const side = h('div', { class: 'ar-nesside' });
      const menu = h('div', { class: 'ar-nesmenu ar-picmenu', role: 'menu' });
      const items = [];
      let sel = 0;
      const select = (i) => { sel = (i + items.length) % items.length; items.forEach((b, k) => b.classList.toggle('sel', k === sel)); };
      const leave = () => { if (menuKeys) { removeEventListener('keydown', menuKeys); menuKeys = null; } };
      const add = (icon, label, fn, attr, big) => {
        const b = h('button', { type: 'button', class: 'ar-nesitem' + (big ? ' big' : ''), role: 'menuitem', 'aria-label': label },
          `<span class="ic">${icon}</span><span class="lbl">${label}</span>`);
        if (attr) b.setAttribute(attr, '1');
        b.addEventListener('click', () => { audio.resume(); select(items.indexOf(b)); fn(b); });
        b.addEventListener('pointerenter', () => select(items.indexOf(b)));
        menu.appendChild(b); items.push(b);
        return b;
      };
      const page = (fn) => () => { audio.sfx('click'); leave(); fn(); };
      const played = list.some(l => save.levels[l.id]);
      // the big PLAY button: keep going (or start, the very first time)
      add(icons.play, 'Play', () => { audio.sfx('go'); leave(); startLevel(played ? nx.lv : list[0]); }, 'data-start', true);
      const small = h('div', { class: 'ar-picsmall' });
      menu.appendChild(small);
      const addSmall = (...a) => { const b = add(...a); small.appendChild(b); return b; };
      if (played) addSmall(icons.again, 'New', () => { audio.sfx('click'); leave(); newGamePanel(list[0]); }, 'data-new');
      addSmall(icons.menu, config.levelsWord || 'Levels', page(() => levelGrid(shellMenu)), 'data-levels');
      if (config.titleExtras) for (const x of (config.titleExtras(g) || []).slice(0, 1)) addSmall(x.icon, x.label, page(() => x.onClick(g)), x.attr ? 'data-' + x.attr : null);
      // optional game-made picture buttons (e.g. Fishing: Fish Book, Aquarium, Shop):
      // config.menuExtras(g) returns [{ icon, label, attr, onClick }]
      if (config.menuExtras) for (const x of config.menuExtras(g)) addSmall(x.icon, x.label, page(x.onClick), x.attr);
      if (config.extraMenu) addSmall(icons.gift, 'Prizes', page(unlockPanel), 'data-unlocks');
      const trophies = config.trophies || [];
      if (trophies.length) addSmall(icons.trophy, 'Trophies', page(trophyPanel), 'data-trophies');
      // play with friends on other phones (games with config.friends, once the switchboard is set up)
      if (config.friends && Arcade.net && Arcade.net.ready()) addSmall(Arcade.net.FRIENDS_PIC, 'Friends', () => { audio.sfx('click'); leave(); config.friends(g); }, 'data-friends');
      if (config.howTo) addSmall(icons.help, 'Help', page(() => showHowTo(() => shellMenu(), 'Got it!', true)), 'data-help');
      addSmall(icons.home, 'Arcade', () => { leave(); goTo(back.href, { wait: 0 }); }, 'data-arcade');
      // lots of small pictures (Fishing has 9): two rows instead of one long row off the screen
      if (small.children.length > 7) small.classList.add('ar-many');
      select(0);
      side.appendChild(menu);
      // progress: medals, stars, trophies (small, under the list)
      const sm = summary(config.id);
      const got = trophies.filter(t => save.achievements.includes(t.id)).length;
      const bits = [];
      if (sm.gold + sm.silver + sm.bronze) bits.push(icons.medal(sm.gold ? 'gold' : sm.silver ? 'silver' : 'bronze') + ' ' + (sm.gold + sm.silver + sm.bronze));
      if (sm.stars) bits.push(icons.star(true) + ' ' + sm.stars);
      if (trophies.length) bits.push(icons.trophy + ' ' + got + '/' + trophies.length);
      // progress + who is playing (the player only when there is more than one on this device), side by side
      const row = h('div', { class: 'ar-nesbits' });
      if (bits.length) row.appendChild(h('div', { class: 'ar-nesprog' }, bits.join('<span style="width:14px;display:inline-block"></span>')));
      if (profiles.list().length > 1 || profiles.little()) {
        const me = profiles.active();
        // (little kids also see a small "little" badge: grown-ups can tell the gentle preset is on)
        row.appendChild(h('div', { class: 'ar-player' }, profiles.avatar(me) + (me.name ? `<span>${escapeHTML(me.name)}</span>` : '') +
          (profiles.little() ? `<span class="ar-age" title="Little kid: gentle mode">${icons.little}</span>` : '')));
      }
      if (row.children.length) side.appendChild(row);
      el.appendChild(side);
      // keyboard / game-pad style controls
      menuKeys = (e) => {
        if (e.metaKey || e.ctrlKey) return;
        const c = e.code;
        if (c === 'ArrowUp' || c === 'KeyW' || c === 'ArrowLeft' || c === 'KeyA') { select(sel - 1); audio.resume(); audio.sfx('click'); }
        else if (c === 'ArrowDown' || c === 'KeyS' || c === 'ArrowRight' || c === 'KeyD') { select(sel + 1); audio.resume(); audio.sfx('click'); }
        else if (c === 'Enter' || c === 'Space') items[sel].click();
        else return;
        e.preventDefault();
      };
      addEventListener('keydown', menuKeys);
      if (config.menuMusic) { menuMusic(); musicButton(el); }
      show(el);
    }
    // NEW GAME when you've already played: start again from level 1.
    // Level progress is wiped; trophies and unlocks are kept (kids worked hard for those!).
    function newGamePanel(first) {
      const yes = () => { audio.sfx('go'); for (const k of Object.keys(save.levels)) delete save.levels[k]; store.save(); startLevel(first); };
      if (CM) {
        showScreen({ id: 'new', title: 'New game?', rows: [{ t: 'text', text: 'Start over from level 1. Your trophies and unlocks stay!', size: 24 }],
          footer: { t: 'buttons', items: [{ icon: icons.play, label: 'Yes!', color: 'big', attr: 'yes', onTap: yes },
            { icon: icons.left, label: 'Back', color: 'white', attr: 'back', onTap: () => { audio.sfx('click'); shellMenu(); } }] } });
        return;
      }
      const p = h('div', { class: 'ar-panel' });
      p.appendChild(h('h1', { class: 'ar-title' }, 'New game?'));
      p.appendChild(h('p', { class: 'ar-sub' }, 'Start over from level 1. Your trophies and unlocks stay!'));
      const btns = h('div', { class: 'ar-btns' });
      btns.appendChild(button(icons.play, 'Yes!', 'big', () => {
        audio.sfx('go');
        for (const k of Object.keys(save.levels)) delete save.levels[k];
        store.save();
        startLevel(first);
      }));
      btns.appendChild(button(icons.left, 'Back', 'white', () => { audio.sfx('click'); shellMenu(); }));
      p.appendChild(btns);
      show(p);
    }
    // Browsers only allow sound after a tap, so if the music is blocked we show
    // a big speaker button: tapping it starts the music.
    function musicButton(el) {
      const c = audio.ensure();
      if (c && c.state !== 'running' && !settings.muted) {
        const btn = h('button', { type: 'button', class: 'ar-titlemusic', 'aria-label': 'Music on' }, icons.music);
        btn.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); audio.resume(); menuMusic(); btn.remove(); });
        el.appendChild(btn);
        c.onstatechange = () => { if (c.state === 'running') btn.remove(); };
      }
    }
    function unlockPanel() {
      if (CM && config.extraRows) {
        showScreen({ id: 'unlocks', title: 'Unlocks', rows: config.extraRows(g, unlockPanel),
          footer: { t: 'buttons', items: [{ icon: icons.left, label: 'Back', color: 'white', attr: 'back', onTap: () => { audio.sfx('click'); shellMenu(); } }] } });
        return;
      }
      const p = h('div', { class: 'ar-panel wide' });
      p.appendChild(h('h1', { class: 'ar-title' }, 'Unlocks'));
      p.appendChild(config.extraMenu(g));
      const btns = h('div', { class: 'ar-btns' });
      btns.appendChild(button(icons.left, 'Back', 'white', () => { audio.sfx('click'); shellMenu(); }));
      p.appendChild(btns);
      show(p);
    }
    // the trophy shelf (Dec 17): little cups in one row (two rows when there are more than 12; a filling bar past 24)
    const TROPHY_STAR = '<svg viewBox="0 0 48 48"><path d="M24 4 L29.5 17 L43 18 L32.5 27 L36 41 L24 33.5 L12 41 L15.5 27 L5 18 L18.5 17 Z" fill="#ff8fb8" stroke="#2b2b2b" stroke-width="4" stroke-linejoin="round"/></svg>';
    function trophyShelfSize(n) { return n > 24 ? 320 : Math.min(400, Math.max(160, Math.ceil(n / (n > 12 ? 2 : 1)) * 32 + 16)); }
    function trophyShelf(got, n) {
      if (n > 24) {
        const w = 400, f = Math.round(352 * got / n);
        return `<svg viewBox="0 0 ${w} 56"><rect x="40" y="16" width="352" height="24" rx="12" fill="#5b5766" stroke="#8d8896" stroke-width="4"/>` +
          (f ? `<rect x="40" y="16" width="${Math.max(24, f)}" height="24" rx="12" fill="#ffc93c" stroke="#fff1b8" stroke-width="4"/>` : '') +
          `<g transform="translate(2 6) scale(0.9)"><path d="M14 6 H34 V18 A10 10 0 0 1 14 18 Z" fill="#ffc93c" stroke="#fff1b8" stroke-width="4" stroke-linejoin="round"/><path d="M14 10 H6 Q6 22 16 22 M34 10 H42 Q42 22 32 22 M24 28 V36 M16 42 H32" fill="none" stroke="#fff1b8" stroke-width="4" stroke-linecap="round"/></g></svg>`;
      }
      const per = n > 12 ? Math.ceil(n / 2) : n, rows = Math.ceil(n / per), cw = 32, w = per * cw + 16, hgt = rows * 40 + 8;
      let out = `<svg viewBox="0 0 ${w} ${hgt}">`;
      for (let i = 0; i < n; i++) {
        const on = i < got, x = 8 + (i % per) * cw, y = 6 + Math.floor(i / per) * 40;
        const ink = on ? '#fff1b8' : '#8d8896', cup = on ? '#ffc93c' : '#5b5766';    // (on the frame's dark card: won = bright gold, the rest dim)
        out += `<g transform="translate(${x} ${y}) scale(0.62)"><path d="M14 6 H34 V18 A10 10 0 0 1 14 18 Z" fill="${cup}" stroke="${ink}" stroke-width="5" stroke-linejoin="round"/>` +
          `<path d="M14 10 H6 Q6 22 16 22 M34 10 H42 Q42 22 32 22 M24 28 V36 M16 42 H32" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round"/></g>`;
      }
      return out + '</svg>';
    }
    function trophyPanel() {
      const trophies = config.trophies || [];
      const got = trophies.filter(t => save.achievements.includes(t.id)).length;
      const SECRET = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="18" fill="#cdb4db" stroke="#2b2b2b" stroke-width="4"/><text x="24" y="32" font-size="24" font-weight="900" text-anchor="middle" fill="#2b2b2b" font-family="sans-serif">?</text></svg>';
      if (CM) {
        // (Dec 17, Parent corner + sticker book polish, OK'd by the main chat: a shelf of little cups along the top, one
        // per trophy, gold for each one won, so a kid who can't read "3/12" still sees how many they've got; the ones
        // won come first, on gold tiles with a little star on the corner)
        const won = trophies.filter(t => save.achievements.includes(t.id)), rest = trophies.filter(t => !save.achievements.includes(t.id));
        showScreen({ id: 'trophies', title: 'Trophies ' + got + '/' + trophies.length, top: trophies.length > 1 ? { t: 'pics', size: trophyShelfSize(trophies.length), items: [{ svg: trophyShelf(got, trophies.length), frame: true }] } : undefined,
          rows: [{ t: 'tiles', w: 170, h: 170, items: won.concat(rest).map(t => {
          const on = save.achievements.includes(t.id), hidden = t.secret && !on;
          return { pic: hidden ? SECRET : icons.trophy, name: hidden ? 'Secret!' : t.name, meta: [{ text: hidden ? 'Keep exploring…' : t.how || '' }], picked: on, locked: !on, badge: on ? TROPHY_STAR : undefined, attr: 'trophy-' + t.id };
        }) }], footer: { t: 'buttons', items: [{ icon: icons.left, label: 'Back', color: 'white', attr: 'back', onTap: () => { audio.sfx('click'); shellMenu(); } }] } });
        return;
      }
      const p = h('div', { class: 'ar-panel wide' });
      p.appendChild(h('h1', { class: 'ar-title' }, 'Trophies ' + got + '/' + trophies.length));
      const grid = h('div', { class: 'ar-grid ar-trophies' });
      for (const t of trophies) {
        const on = save.achievements.includes(t.id);
        const hidden = t.secret && !on;
        grid.appendChild(h('div', { class: 'ar-tile ar-trophy' + (on ? ' picked' : ' locked') },
          `<div class="pic">${hidden ? '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="18" fill="#cdb4db" stroke="#2b2b2b" stroke-width="4"/><text x="24" y="32" font-size="24" font-weight="900" text-anchor="middle" fill="#2b2b2b" font-family="sans-serif">?</text></svg>' : icons.trophy}</div>` +
          `<div>${hidden ? 'Secret!' : t.name}</div><div class="meta">${hidden ? 'Keep exploring…' : t.how || ''}</div>`));
      }
      p.appendChild(grid);
      const btns = h('div', { class: 'ar-btns' });
      btns.appendChild(button(icons.left, 'Back', 'white', () => { audio.sfx('click'); shellMenu(); }));
      p.appendChild(btns);
      show(p);
    }

    // Getting ready (Nov 30, Keith: "can you make it have a slight loading screen at the start of every game? would this
    // help?"). Every file is already loaded by the time the tap-to-start screen shows, so a loading bar would only add
    // waiting. Instead, while that screen waits for a tap, the kit quietly makes the pictures of the menus that come next
    // (the title menu + the level picker, or a game's own main menu): the menu is "opened" with ArcadeMenus.dry on, which
    // only loads its pictures and draws nothing. Then a game's own config.getReady(g) can paint its first level's
    // backgrounds. Nothing here changes the game: g.state is put back.
    // (Dec 17: the first screen is now the game's own menu, so this makes the pictures of what comes after it: the
    // level picker, then the game's first level. `first` is the screen it was started on; once the kid has moved on,
    // there's nothing left to get ready.)
    let readied = false;
    function getReady(first) {
      if (readied || !CM || CM.screen() !== first) return;
      readied = true;
      const st = g.state;
      CM.dry = true;
      try {
        if (first === 'tap') { if (config.mainMenu) config.mainMenu(g); else if (config.levels) { if (config.logo) shellMenu(); levelGrid(); } }
        else if (!config.mainMenu && config.levels && first !== 'levels') levelGrid();
      } catch (e) { /* getting ready is only a nice extra */ }
      finally { CM.dry = false; g.state = st; }
      if (config.getReady) setTimeout(() => { if (CM.screen() === first) { try { config.getReady(g); } catch (e) { } } }, 300);
    }
    // Browsers keep sounds off until the first tap or key. The title menu's buttons all switch sound on, and this does
    // it for a tap anywhere else on the page too, so the menu music starts on the kid's first touch.
    function soundOnFirstTouch() {
      const on = () => { audio.resume(); for (const t of ['pointerdown', 'keydown']) removeEventListener(t, on, true); };
      for (const t of ['pointerdown', 'keydown']) addEventListener(t, on, true);
    }
    function titleScreen() {
      g.state = 'title';
      // Keith, Dec 17: "I find it redundant that there is a start screen, and then another start screen". A game with
      // levels or its own main menu now opens straight on that menu (logo, big Play, Levels, Prizes...). Only a game
      // that goes straight into play keeps the tap-to-start screen, because there it's the only screen before the game.
      if (config.levels || config.mainMenu) {
        soundOnFirstTouch();
        showLevels();
        if (CM) { const first = CM.screen(); setTimeout(() => getReady(first), 250); }
        return;
      }
      if (CM) {
        let gone = false;
        const go = () => { if (gone) return; gone = true; audio.resume(); audio.sfx('go'); guardTaps(); showLevels(); };
        if (config.menuMusic) menuMusic();
        showScreen({ id: 'tap', look: 'title', bg: config.background, logo: config.logo, tapAnywhere: go,
          rows: [{ t: 'round', items: [{ icon: icons.play, label: '', big: true, attr: 'tapstart', onTap: go }] }],
          onKey: (c) => { if (c !== 'Escape') go(); } });
        setTimeout(() => getReady('tap'), 250);
        return;
      }
      const el = h('div', { class: 'ar-titlescreen', style: config.background ? `background:radial-gradient(circle at 50% 40%, ${mixWhite(config.background, 0.45)} 0, ${config.background} 70%)` : '' },
        `<div class="ar-logo">${config.logo}</div><div class="ar-tapstart" role="button" aria-label="Tap to start">${icons.play}${TAP_HAND}</div>`);
      const go = (e) => {
        if (e.type === 'keydown' && (e.code === 'Escape' || e.metaKey || e.ctrlKey)) return;
        if (e.cancelable) e.preventDefault();
        removeEventListener('keydown', go);
        el.removeEventListener('pointerdown', go);
        audio.resume();
        audio.sfx('go');
        guardTaps();          // half a second where nothing can be pressed by accident
        showLevels();
      };
      el.addEventListener('pointerdown', go);
      addEventListener('keydown', go);
      // Music right away. Browsers only allow sound after a tap/key, so if it's blocked
      // we show a big speaker button: tapping it starts the music and stays here.
      if (config.menuMusic) {
        menuMusic();
        const c = audio.ensure();
        if (c && c.state !== 'running' && !settings.muted) {
          const btn = h('button', { type: 'button', class: 'ar-titlemusic', 'aria-label': 'Music on' }, icons.music);
          btn.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); audio.resume(); menuMusic(); btn.remove(); });
          el.appendChild(btn);
          // (if the browser starts the sound by itself later, hide the button)
          c.onstatechange = () => { if (c.state === 'running') btn.remove(); };
        }
      }
      show(el);
    }

    let currentLevel = null;
    // Games get harder as you go: the first third of the levels play on Easy,
    // the middle third on Normal and the last third on Challenge. (A game can
    // decide for itself with config.levelDifficulty(level, g).)
    function autoDifficulty(lv) {
      if (profiles.little()) return 'easy';          // little kids: always Easy
      if (config.difficulty === false || !lv) return 'normal';
      if (config.levelDifficulty) return config.levelDifficulty(lv, g);
      const list = config.levels ? config.levels(g).filter(l => !l.noStart) : [];
      const i = list.findIndex(l => l.id === lv.id);
      if (i < 0) return 'normal';
      const f = i / list.length;
      return f < 1 / 3 ? 'easy' : f < 2 / 3 ? 'normal' : 'challenge';
    }
    // ---- the controls card (Keith, Nov 20: "each game should have the controls pop up when you hit go") ----
    // Every time a round starts (not on "Start over"), the game's how-to pictures pop up over the
    // frozen game: which button / key does what. One tap (or any key) closes it and the game goes.
    // Friends races skip it (the other phones don't wait). Headless tests don't see it unless they
    // set localStorage 'kidsArcade.testControls' (tests/test_controls.py), so robots can play right away.
    // (Keith, Dec 17: "it only needs to show it once": the card pops up by itself only the first time a player
    //  plays this game; after that it comes back only from the ? help button under pause. Seen = saved per player.)
    let controlsCard = null, howToLater = null;   // (howToLater: a card waiting for the phone to be turned sideways)
    const HOWTO_KEY = 'kidsArcade.howto';
    function seenHowTo() { try { return (JSON.parse(localStorage.getItem(profiles.key(HOWTO_KEY))) || []).includes(config.id); } catch (e) { return false; } }
    function markHowTo() {
      try {
        const k = profiles.key(HOWTO_KEY), l = JSON.parse(localStorage.getItem(k)) || [];
        if (!l.includes(config.id)) { l.push(config.id); localStorage.setItem(k, JSON.stringify(l)); }
      } catch (e) { /* no storage */ }
    }
    function showControls(lv, force) {
      closeControls();
      if (!force && seenHowTo()) return;
      // the first pictures are the controls (move, jump...); the rest are tips that stay behind the Help button
      let steps = (config.howTo || []).slice(0, config.controlsSteps || 4);
      if (g.oneThumb && isTouch && config.oneThumb.howTo) steps = config.oneThumb.howTo;    // (one thumb: its own pictures)
      if (!steps.length || config.controlsCard === false) return;
      if (lv && /^fr-/.test(lv.id || '')) return;
      if (!force && navigator.webdriver && !localStorage.getItem('kidsArcade.testControls')) return;
      // (Dec 17 playtest: on a phone held upright the big "turn me" picture covered the card while the voice read it:
      //  the card waits until the phone is turned (or "play upright" is pressed), then pops up and the voice starts)
      if (tallPhone && !upright) { howToLater = { lv, force }; return; }
      markHowTo();
      const card = h('div', { class: 'ar-controls', role: 'button', 'aria-label': 'Go' });
      card.innerHTML = `<div class="ar-ctl-box"><div class="ar-steps">` +
        steps.map(st => `<div class="ar-step"><div class="pic">${st.pic}</div><div>${st.text}</div>` +
          (st.keys && !isTouch ? `<div class="keys">${st.keys}</div>` : '') + `</div>`).join('') +
        `</div><div class="ar-ctl-go">${icons.play}</div></div>`;
      const go = (e) => {
        if (e && e.type === 'keydown' && (e.code === 'Escape' || e.metaKey || e.ctrlKey)) return;
        if (e && e.cancelable && e.type !== 'keydown') e.preventDefault();
        audio.sfx('go'); closeControls();
      };
      card.addEventListener('pointerdown', go);
      addEventListener('keydown', go);
      card._go = go;
      document.body.appendChild(card);
      controlsCard = card;
      popIn(card.firstChild);
      // read the pictures out loud (arcade/voice.js; it may still be loading: then it picks this up when it's there)
      const said = { game: config.id, steps, touch: isTouch, thumb: !!(g.oneThumb && isTouch && config.oneThumb && config.oneThumb.howTo), card, at: performance.now() };
      if (window.ArcadeVoice) ArcadeVoice.howTo(said); else window.__voiceWait = said;
    }
    function closeControls() {
      howToLater = null;
      if (!controlsCard) return;
      removeEventListener('keydown', controlsCard._go);
      if (window.ArcadeVoice) ArcadeVoice.stop(); window.__voiceWait = null;   // (the game goes on: the voice stops)
      controlsCard.remove(); controlsCard = null;
      last = performance.now(); acc = 0;
    }

    // ---- "Show me" how to play (Nov 24, new plan point 6) ----
    // The first time a player starts a game (and from the Show me button on the Help and Pause
    // screens), the REAL game plays itself for a few seconds while a see-through hand does the
    // moves: it presses the on-screen buttons (or little key pictures on a computer) and pulls /
    // taps on the game like a finger would. Then "Your turn!" and the round starts fresh.
    // Nothing the demo does counts: no saves, no stars, no Daily Surprise, no trophies.
    //
    // A game opts in with config.showMe = {
    //   secs: 7,                          // how long the demo plays (default 7)
    //   moves: [ move, ... ],             // played in order on the game clock (t = seconds since the demo started)
    //   think(g, hand, t),                // and/or: the game steers the hand itself every step (hand API below)
    //   level(g, lv),                     // optional: the level to show (default: the one about to start)
    // }
    //   moves can also be a function (g) => [...] (e.g. other moves for one thumb), and
    //   keys: [...] or (g) => [...] = the key pictures to show on a computer when a move's key is a function
    // a move:  { t: 0.5, key: 'Space', hold: 0.15 }                 press a key / on-screen button
    //          { t: 0.5, key: (g) => 'ArrowUp' or null, side: 'L' }   a key worked out right then (null = skip)
    //          { t: 1, drag: (g) => [x0, y0, x1, y1], dur: 0.7, hold: 0.2 }   finger down, slide, wait, let go
    //          { t: 1, tap: (g) => [x, y] }                          a quick tap (view coordinates)
    // The hand glides to the spot first (HAND_GO seconds), then presses at `t + HAND_GO`.
    // TWO hands (part 2): taps + drags are the right hand's; a key is pressed by the hand on its side of the
    // on-screen buttons (on a computer: arrows = left, the rest = right), so one hand can hold Right while
    // the other taps Jump. Each hand does its own things one after another.
    // hand API (for think): hand.key(id, secs, side?), hand.drag(x0, y0, x1, y1, dur, hold, side?), hand.tap(x, y, side?),
    //   hand.busy(side?) = still doing something ('L' / 'R' / either), hand.rest(x, y) = float there (view coords),
    //   hand.holding(id) = that key is down, hand.release(id) = let go of it now, hand.done() = end it now.
    // While it plays, g.demo is true (a game can skip things, e.g. a "New best!" toast).
    // Seen once per player per game: saved in localStorage profiles.key('kidsArcade.showme').
    // Headless tests don't get it by themselves unless localStorage 'kidsArcade.testShowMe' is set.
    const HAND_GO = 0.35;
    const HAND_SVG = `<svg viewBox="0 0 64 80" aria-hidden="true"><path d="M22 52 L22 10 C22 3 32 3 32 10 L32 32 C34 28 41 29 42 34 C44 30 51 32 51 37 C53 34 60 36 60 41 L60 52 C60 66 53 76 41 76 L34 76 C28 76 24 73 20 68 L7 52 C3 46 10 40 15 45 Z" fill="#fff" stroke="#2b2b2b" stroke-width="4" stroke-linejoin="round"/><path d="M32 33 L32 44 M42 35 L42 45 M51 38 L51 46" stroke="#2b2b2b" stroke-width="3" stroke-linecap="round" opacity="0.5"/></svg>`;
    const KEY_PIC = { ArrowLeft: '&#9664;', ArrowRight: '&#9654;', ArrowUp: '&#9650;', ArrowDown: '&#9660;', Space: 'Space', KeyX: 'X', KeyZ: 'Z', Enter: 'Enter' };
    let demo = null;
    const SEEN_KEY = 'kidsArcade.showme';
    function seenDemo() { try { return (JSON.parse(localStorage.getItem(profiles.key(SEEN_KEY))) || []).includes(config.id); } catch (e) { return false; } }
    function markSeen() {
      try {
        const k = profiles.key(SEEN_KEY), l = JSON.parse(localStorage.getItem(k)) || [];
        if (!l.includes(config.id)) { l.push(config.id); localStorage.setItem(k, JSON.stringify(l)); }
      } catch (e) { /* no storage */ }
    }
    // put a saved snapshot back INTO the same objects (games keep references to bits of their save)
    function restoreInto(t, s) {
      if (Array.isArray(t) && Array.isArray(s)) {
        t.length = s.length;
        s.forEach((v, i) => { if (v && typeof v === 'object' && t[i] && typeof t[i] === 'object') restoreInto(t[i], v); else t[i] = v; });
        return;
      }
      for (const k of Object.keys(t)) if (!(k in s)) delete t[k];
      for (const k of Object.keys(s)) {
        const v = s[k];
        if (v && typeof v === 'object' && t[k] && typeof t[k] === 'object' && Array.isArray(v) === Array.isArray(t[k])) restoreInto(t[k], v);
        else t[k] = v;
      }
    }
    // should this round start with the demo? (first time for this player, never in Friends rooms)
    function wantDemo(lv) {
      if (!config.showMe || seenDemo()) return false;
      if (lv && /^fr-/.test(lv.id || '')) return false;
      if (navigator.webdriver && !localStorage.getItem('kidsArcade.testShowMe')) return false;
      return true;
    }
    function startDemo(lv) {
      const sm = config.showMe;
      if (sm.level) lv = sm.level(g, lv) || lv;
      stopDemo(true);
      markSeen();
      const snap = JSON.stringify(store.load());
      g.demo = true;                         // (already during setup: a game can shorten its countdown)
      Arcade.demoOn = true;
      startLevel(lv, true);                  // (a fresh round, no controls card)
      closeControls();
      const el = h('div', { class: 'ar-demo', role: 'button', 'aria-label': 'Skip' });
      // two hands (Nov 24, part 2): the right one (taps, pulls, the right-hand buttons) and the left one
      // (a mirror picture: the left-hand buttons), so "hold Right + tap Jump" can be shown at once
      el.innerHTML = `<div class="ar-demo-tag">${icons.eye}</div>` +
        `<div class="ar-demo-ring"></div><div class="ar-demo-ring"></div>` +
        `<div class="ar-hand"><div>${HAND_SVG}</div></div><div class="ar-hand left"><div>${HAND_SVG}</div></div>` +
        `<div class="ar-demo-turn"><div>${icons.showMe}</div><b>Your turn!</b></div>`;
      // on a computer (or when the game has no on-screen button for it): little key pictures to press,
      // the left hand's on the left, the right hand's on the right (like the on-screen buttons)
      const moves = typeof sm.moves === 'function' ? sm.moves(g) : (sm.moves || []);
      const keys = [...new Set(moves.filter(m => typeof m.key === 'string').map(m => m.key).concat(typeof sm.keys === 'function' ? sm.keys(g) : (sm.keys || [])))];
      const caps = h('div', { class: 'ar-demo-keys' });
      const capSide = { L: h('div', { class: 'ar-demo-keyset' }), R: h('div', { class: 'ar-demo-keyset' }) };
      for (const k of keys) capSide[keySide(k)].appendChild(h('span', { class: 'ar-keycap' + (k === 'Space' ? ' wide' : ''), 'data-key': k }, KEY_PIC[k] || k.replace(/^Key/, '')));
      caps.appendChild(capSide.L); caps.appendChild(capSide.R);
      el.appendChild(caps);
      const skip = (e) => { if (e && e.cancelable) e.preventDefault(); if (demo && !demo.ending) endDemo(0.7); };
      el.addEventListener('pointerdown', skip);
      document.body.appendChild(el);
      document.body.classList.add('ar-demoing');
      const rings = el.querySelectorAll('.ar-demo-ring'), hands = el.querySelectorAll('.ar-hand');
      const mk = (i, side) => ({ side, el: hands[i], ring: rings[i], acts: [], pos: null, from: null, pressing: false });
      demo = { lv, el, caps, snap, R: mk(0, 'R'), L: mk(1, 'L'),
        t: 0, secs: sm.secs || 7, moves: moves.slice().sort((a, b) => a.t - b.t), next: 0, ending: 0, wait: 0, skip };
      demo.hands = [demo.R, demo.L];
      g.demo = true;
      Arcade.demoOn = true;
      audio.sfx('pop');
    }
    // which hand presses a key? The side of the on-screen buttons it's on (one-thumb buttons when those
    // show), else arrows = left hand, the rest (Space, X...) = right hand
    function keySide(id) {
      const kind = g.oneThumb ? 'thumb' : 'full';
      for (const p of pads) if (p.kind === kind && p.recs.some(r => r.id === id)) return p.side === 'left' ? 'L' : 'R';
      // (a game can say which hand a key belongs to on a computer: RC's gas is the right thumb's, like on the pad)
      const own = config.showMe && config.showMe.sides && config.showMe.sides[id];
      if (own) return own;
      return /^Arrow/.test(id) ? 'L' : 'R';
    }
    // where is a key's button on the screen? (the on-screen pad when it shows, else the key picture)
    function keySpot(id) {
      for (const p of pads) for (const r of p.recs) {
        if (r.id !== id || !r.el.offsetParent) continue;
        const b = r.el.getBoundingClientRect();
        if (b.width) return { x: b.left + b.width / 2, y: b.top + b.height / 2, el: r.el };
      }
      const cap = demo.caps.querySelector(`[data-key="${id}"]`);
      if (!cap) return null;
      demo.caps.classList.add('show');
      const b = cap.getBoundingClientRect();
      return { x: b.left + b.width / 2, y: b.top + b.height / 2, el: cap };
    }
    function viewToScreen(x, y) {
      const r = canvas.getBoundingClientRect();
      return { x: r.left + x * scale, y: r.top + y * scale };
    }
    const val = (v) => typeof v === 'function' ? v(g) : v;
    // the hands' actions: each glides there first, then does its thing. Taps + drags are the right
    // hand's; a key goes to the hand on its side (or a.side = 'L' / 'R'). Each hand does one thing at a time.
    function demoAct(a) {
      a.age = 0;
      if (typeof a.key === 'function' && !(a.key = a.key(g))) return;   // (a key worked out right then, or none)
      if (a.key) { a.spot = keySpot(a.key); a.end = HAND_GO + (a.hold || 0.15); }
      else if (a.drag) { a.p = val(a.drag); a.end = HAND_GO + (a.dur || 0.6) + (a.hold || 0.15); }
      else if (a.tap) { a.p = val(a.tap); a.end = HAND_GO + 0.14; }
      else if (a.rest) { a.p = a.rest; a.end = HAND_GO; }
      if (!a.p && !a.spot) return;            // (the game said "nothing to do right now")
      const hd = demo[a.side || (a.key ? keySide(a.key) : 'R')];
      if (!hd.acts.length) hd.from = hd.pos ? Object.assign({}, hd.pos) : null;
      // (already resting on that button: press it right away, no glide)
      if (a.key && !hd.acts.length && hd.pos && Math.hypot(hd.pos.x - a.spot.x, hd.pos.y - a.spot.y) < 3) a.age = HAND_GO;
      hd.acts.push(a);
    }
    const handOf = (side) => side ? [demo[side]] : demo.hands;
    const hand = {
      key: (id, secs, side) => demoAct({ key: id, hold: secs, side }),
      drag: (x0, y0, x1, y1, dur, hold, side) => demoAct({ drag: [x0, y0, x1, y1], dur, hold, side }),   // (side 'L': the left hand drags, e.g. walking in Potion Quest)
      // (Dec 7) a drag along a curvy path: pts = [x0, y0, x1, y1, x2, y2, ...] (view coords), at an even speed (Bubble School's tracing)
      path: (pts, dur, hold, side) => demoAct({ drag: pts, dur, hold, side }),
      tap: (x, y, side) => demoAct({ tap: [x, y], side }),     // (side 'L': the left hand taps, e.g. Piano Star's left-hand notes)
      rest: (x, y, side) => demoAct({ rest: [x, y], side }),
      busy: (side) => !!demo && handOf(side).some(hd => hd.acts.length > 0),
      done: () => { if (demo && !demo.ending) endDemo(1.3); },     // the game says: that's enough, "Your turn!"
      holding: (id) => !!demo && demo.hands.some(hd => hd.acts.some(a => a.key === id && a.down)),
      // let go of a key early (e.g. stop holding Right once the hero is over the gap)
      release: (id) => { if (demo) for (const hd of demo.hands) for (const a of hd.acts) if (a.key === id) a.end = Math.min(a.end, Math.max(a.age, HAND_GO + 0.05)); },
    };
    // one game step of the demo (runs just before the game's own update)
    function demoStep(dt) {
      const d = demo;
      d.t += dt;
      while (d.next < d.moves.length && d.moves[d.next].t <= d.t) demoAct(Object.assign({}, d.moves[d.next++]));
      if (config.showMe.think) config.showMe.think(g, hand, d.t);
      for (const hd of d.hands) handStep(hd, dt);
      if (d.t >= d.secs && !d.hands.some(hd => hd.acts.length)) endDemo(1.3);
    }
    // the spot a part k (0..1) of the way along a list of points [x0, y0, x1, y1, ...] (2 points = a straight drag)
    function alongPath(p, k) {
      let total = 0;
      for (let i = 2; i < p.length; i += 2) total += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
      let want = total * k;
      for (let i = 2; i < p.length; i += 2) {
        const d = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
        if (want <= d && d > 0) return [p[i - 2] + (p[i] - p[i - 2]) * want / d, p[i - 1] + (p[i + 1] - p[i - 1]) * want / d];
        want -= d;
      }
      return [p[p.length - 2], p[p.length - 1]];
    }
    function handStep(hd, dt) {
      const a = hd.acts[0];
      if (!a) return;
      a.age += dt;
      const k = Math.min(1, a.age / HAND_GO), ease = k * k * (3 - 2 * k);
      // the spot the hand is going to, in screen pixels (view points are mapped every step: the stage can move)
      let to, pressing = a.age >= HAND_GO;
      if (a.key) to = { x: a.spot.x, y: a.spot.y };
      else if (a.drag) {
        const [x0, y0] = a.p, m = Math.min(1, Math.max(0, (a.age - HAND_GO) / (a.dur || 0.6)));
        const mm = a.p.length > 4 ? m : m * m * (3 - 2 * m);       // (a path: even speed all the way)
        const [vx, vy] = alongPath(a.p, mm);
        to = viewToScreen(vx, vy);
        if (pressing) {
          const p = input.pointer;
          if (!a.down) { a.down = true; Object.assign(p, { x: x0, y: y0, startX: x0, startY: y0, down: true, justDown: true, id: 'demo' }); }
          else { p.x = vx; p.y = vy; }
        }
      } else to = viewToScreen(a.p[0], a.p[1]);
      if (a.tap && pressing && !a.down) { a.down = true; Object.assign(input.pointer, { x: a.p[0], y: a.p[1], startX: a.p[0], startY: a.p[1], down: true, justDown: true, id: 'demo' }); }
      if (a.key && pressing && !a.down) {
        a.down = true;
        if (!input.keys.has(a.key)) input.pressed.add(a.key);
        input.keys.add(a.key);
        a.spot.el.classList.add('down');
      }
      hd.pos = (!hd.from || a.age >= HAND_GO || a.drag && a.down) ? to
        : { x: hd.from.x + (to.x - hd.from.x) * ease, y: hd.from.y + (to.y - hd.from.y) * ease };
      hd.pressing = pressing && !a.rest;
      if (a.age >= a.end) {                 // done: let go
        if (a.key) {
          // (still held by the other hand? keep it down)
          if (!demo.hands.some(o => o !== hd && o.acts[0] && o.acts[0].key === a.key && o.acts[0].down)) { input.keys.delete(a.key); a.spot.el.classList.remove('down'); }
        }
        if ((a.drag || a.tap) && a.down) Object.assign(input.pointer, { down: false, justUp: true, id: null });
        hd.acts.shift();
        hd.pressing = false;
        if (hd.acts[0]) hd.from = Object.assign({}, hd.pos);
      }
    }
    // the hands + rings follow the demo every frame
    function demoDraw() {
      for (const hd of demo.hands) {
        if (!hd.pos) { hd.el.style.opacity = '0'; continue; }
        hd.el.style.opacity = demo.ending ? '0' : '';
        // (the finger tip is 27, 4 inside the 64 x 80 hand picture (37, 4 in the mirrored left hand);
        //  it squashes a little while pressing)
        hd.el.style.transform = `translate(${hd.pos.x - (hd.side === 'L' ? 37 : 27)}px, ${hd.pos.y - 4}px) scale(${hd.pressing ? 0.88 : 1})`;
        hd.ring.style.transform = `translate(${hd.pos.x}px, ${hd.pos.y}px)`;
        hd.ring.classList.toggle('on', !!hd.pressing && !demo.ending);
      }
    }
    // "Your turn!": the game stands still a moment, then the round starts again fresh
    function endDemo(wait) {
      const d = demo;
      if (!d || d.ending) return;
      d.ending = true;
      d.wait = wait;
      for (const hd of d.hands) {
        for (const a of hd.acts) if (a.key && a.down) { input.keys.delete(a.key); a.spot.el.classList.remove('down'); }
        hd.acts = [];
      }
      input.pointer.down = false; input.pointer.id = null;
      d.el.classList.add('done');
      audio.sfx('go');
      popIn(d.el.querySelector('.ar-demo-turn'));
    }
    function stopDemo(quiet) {
      const d = demo;
      if (!d) return;
      demo = null;
      g.demo = false;
      Arcade.demoOn = false;
      d.el.remove();
      document.body.classList.remove('ar-demoing');
      for (const p of pads) for (const r of p.recs) r.el.classList.remove('down');
      input.keys.clear(); input.pressed.clear();
      Object.assign(input.pointer, { down: false, justDown: false, justUp: false, id: null });
      restoreInto(store.load(), JSON.parse(d.snap));    // nothing the demo did counts
      if (!quiet) startLevel(d.lv, true);
    }
    // (tests) what the demo is doing
    window.__showMe = () => ({ on: !!demo, t: demo ? demo.t : 0, ending: demo ? !!demo.ending : false,
      hand: demo && demo.R.pos ? { x: demo.R.pos.x, y: demo.R.pos.y, pressing: !!demo.R.pressing } : null,
      left: demo && demo.L.pos ? { x: demo.L.pos.x, y: demo.L.pos.y, pressing: !!demo.L.pressing } : null,
      seen: seenDemo(), has: !!config.showMe, pointer: Object.assign({}, input.pointer), keys: [...input.keys] });
    g.showMe = (lv) => { if (config.showMe) startDemo(lv || currentLevel); };

    function startLevel(lv, again) {
      // the first time a player starts this game: "Show me" plays first
      if (!demo && !again && wantDemo(lv)) { startDemo(lv); return; }
      if (demo && !again) stopDemo(true);    // (a menu started a level while the demo was on)
      currentLevel = lv;
      g.difficulty = autoDifficulty(lv);
      g.little = profiles.little();
      g.setOneThumb(profiles.oneThumb());   // (one-thumb touch buttons + more help)
      g.speed = g.little ? (config.littleSpeed || 1) : 1;
      g.level = lv;
      g.time = 0;
      g.particles = new Particles();
      g.juice.reset();
      input.keys.clear(); input.pressed.clear();
      audio.resetMood();                    // music back to normal (setup may change it)
      filmStart(lv);
      config.setup(g, lv);
      hide();
      g.state = 'play';
      last = performance.now(); acc = 0;
      // (a game can say "not yet" with config.controlsCard(g) = false and call g.showControls() itself later,
      //  e.g. Potion Quest after "Pick your hero")
      //  (after the "Show me" demo the round starts "again", but a player who never saw the card still gets it once)
      helpOff = !!(lv && /^fr-/.test(lv.id || ''));          // (Friends races: the other phones don't wait, so no ?)
      if ((again && seenHowTo()) || (typeof config.controlsCard === 'function' && !config.controlsCard(g))) closeControls(); else showControls(lv);
      // the level's song: the menu song fades out, a short "get ready" jingle plays
      // (unless the game has its own countdown), then the song starts on the beat
      bossSong = null;
      if (config.music) audio.play(songFor(config.music), { ready: config.readyJingle !== false });
      else audio.stop(0.6);
    }
    const songFor = (m) => typeof m === 'function' ? m(g) : m;
    let bossSong = null;                                   // (see g.music.boss)
    const levelSong = () => bossSong || songFor(config.music);
    function stopPlay() { audio.stop(0.6); }
    function menuMusic() {
      if (config.menuMusic) { audio.resetMood(); audio.keepPlaying(songFor(config.menuMusic)); }
    }

    function restart() { startLevel(currentLevel, true); }

    function pause() {
      if (g.state !== 'play') return;
      g.state = 'paused';
      audio.pauseMusic();                   // fades out, and carries on from the same spot later
      if (config.onPause) config.onPause(g);
      if (CM) { pauseScreen(); return; }
      const p = h('div', { class: 'ar-panel' });
      p.appendChild(h('h1', { class: 'ar-title' }, 'Paused'));
      const slider = (icon, keyName) => {
        const row = h('div', { class: 'ar-setting' }, icon);
        const r = h('input', { type: 'range', min: 0, max: 1, step: 0.05, 'aria-label': keyName });
        r.value = settings[keyName];
        r.addEventListener('input', () => { settings[keyName] = +r.value; audio.applyVolumes(); store.save(); });
        r.addEventListener('change', () => audio.sfx('click'));
        row.appendChild(r);
        return row;
      };
      p.appendChild(slider(icons.sound, 'sfx'));
      p.appendChild(slider(icons.music, 'music'));
      const muteBtn = button(settings.muted ? icons.mute : icons.sound, settings.muted ? 'Sound off' : 'Sound on', 'white', () => {
        settings.muted = !settings.muted; store.save(); audio.applyVolumes();
        muteBtn.innerHTML = (settings.muted ? icons.mute : icons.sound) + `<span>${settings.muted ? 'Sound off' : 'Sound on'}</span>`;
      });
      // music on/off for this player (kept with their saves)
      const musicLabel = () => (settings.musicOn === false ? icons.musicOff : icons.music) + `<span>${settings.musicOn === false ? 'Music off' : 'Music on'}</span>`;
      const musicBtn = button(settings.musicOn === false ? icons.musicOff : icons.music, settings.musicOn === false ? 'Music off' : 'Music on', 'white', () => {
        settings.musicOn = settings.musicOn === false; store.save(); audio.applyVolumes();
        musicBtn.innerHTML = musicLabel();
      });
      const mrow = h('div', { class: 'ar-btns' }); mrow.appendChild(muteBtn); mrow.appendChild(musicBtn); p.appendChild(mrow);
      const btns = h('div', { class: 'ar-btns' });
      btns.appendChild(button(icons.play, 'Keep playing', 'big', resume));
      btns.appendChild(button(icons.again, 'Start over', 'yellow', restart));
      if (config.levels) btns.appendChild(button(icons.menu, config.levelsLabel || (config.logo ? 'Menu' : 'Levels'), 'blue', showLevels));
      btns.appendChild(button(icons.home, 'Arcade', 'white', () => { goTo(back.href, { wait: 0 }); }));
      p.appendChild(btns);
      show(p);
    }
    // the pause menu as a canvas screen (redrawn when a sound switch is flipped)
    function pauseScreen() {
      const vol = (keyName) => (v) => { settings[keyName] = v; audio.applyVolumes(); store.save(); };
      const btns = [{ icon: icons.play, label: 'Keep playing', color: 'big', attr: 'resume', onTap: resume },
        { icon: icons.again, label: 'Start over', color: 'yellow', attr: 'restart', onTap: restart }];
      if (config.showMe) btns.push({ icon: icons.showMe, label: 'Show me', color: 'yellow', attr: 'showme', onTap: () => startDemo(currentLevel) });
      if (config.levels) btns.push({ icon: icons.menu, label: config.levelsLabel || (config.logo ? 'Menu' : 'Levels'), color: 'blue', attr: 'menu', onTap: showLevels });
      btns.push({ icon: icons.home, label: 'Arcade', color: 'white', attr: 'arcade', onTap: toArcade });
      showScreen({ id: 'pause', title: 'Paused', rows: [
        { t: 'slider', icon: icons.sound, value: settings.sfx, onChange: vol('sfx'), label: 'sfx' },
        { t: 'slider', icon: icons.music, value: settings.music, onChange: vol('music'), label: 'music' },
        { t: 'buttons', items: [
          { icon: settings.muted ? icons.mute : icons.sound, label: settings.muted ? 'Sound off' : 'Sound on', color: 'white', attr: 'mute', onTap: () => { settings.muted = !settings.muted; store.save(); audio.applyVolumes(); pauseScreen(); } },
          { icon: settings.musicOn === false ? icons.musicOff : icons.music, label: settings.musicOn === false ? 'Music off' : 'Music on', color: 'white', attr: 'musicon', onTap: () => { settings.musicOn = settings.musicOn === false; store.save(); audio.applyVolumes(); pauseScreen(); } },
        ] },
      ], footer: { t: 'buttons', items: btns } });      // (Esc / P are the kit's own pause keys)
    }
    function resume() {
      if (g.state !== 'paused') return;
      hide();
      g.state = 'play';
      last = performance.now(); acc = 0;
      input.keys.clear();
      if (config.onResume) config.onResume(g);
      if (config.music && !audio.resumeMusic(levelSong())) audio.play(levelSong());
    }
    pauseBtn.addEventListener('click', () => { audio.sfx('click'); g.state === 'play' ? pause() : resume(); });
    // ? = the how-to pictures again, over the frozen game; one tap and the game goes on
    helpBtn.addEventListener('click', () => {
      if (g.state !== 'play' || demo || controlsCard) return;
      audio.sfx('click');
      if (typeof config.controlsCard === 'function' && !config.controlsCard(g)) return;   // (e.g. Potion Quest still on "Pick your hero")
      showControls(currentLevel, true);
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

    // ---- results ----
    // result = { win: bool, score, stars (0-3), medal ('gold'|'silver'|'bronze'|null),
    //            time (seconds, for "lower is better" records), lines: ['...'],
    //            title, next: bool (offer next level) }
    function finish(result) {
      if (demo) { endDemo(1.3); return; }   // ("Show me" finished a round: it doesn't count, "Your turn!")
      if (g.state === 'over') return;
      g.state = 'over';
      audio.end(!!result.win);              // a last big chord (win) or a gentle fade
      const levelId = currentLevel ? currentLevel.id : 'main';
      const rec = save.levels[levelId] = save.levels[levelId] || {};
      const before = { score: rec.score, time: rec.time };   // (for the new-best moment: only a record that was BEATEN counts)
      let newBest = false;
      if (result.score != null && (rec.score == null || result.score > rec.score)) { rec.score = result.score; newBest = !result.time && result.score > 0; }
      if (result.time != null && result.win && (rec.time == null || result.time < rec.time)) { rec.time = result.time; newBest = true; }
      if (result.stars != null && (rec.stars == null || result.stars > rec.stars)) rec.stars = result.stars;
      if (result.medal && (!rec.medal || MEDAL_RANK[result.medal] > MEDAL_RANK[rec.medal])) rec.medal = result.medal;
      if (result.win) rec.done = true;
      if (result.score != null) save.best = Math.max(save.best || 0, result.score);
      store.save();
      if (Arcade.stickers) Arcade.stickers.check();        // new stickers for the sticker book?
      if (Arcade.daily) Arcade.daily.report(config.id, result);   // today's surprise (see arcade/daily.js)
      const freshLooks = checkLooks(true);                  // (the Star Road: did these stars reach a new look?)
      const moment = bestMoment(result, newBest, before);  // (Dec 17: beat your own best = a short golden moment first)

      setTimeout(() => {
        audio.sfx(result.win ? 'win' : 'nicetry');   // (Dec 18: not a win still gets a happy "Nice try!" cue, never a sad one)
        if (result.win) confetti();
        // (headless tests that don't ask for it with localStorage 'kidsArcade.testLooks' go straight to the results, like
        //  the controls card: so the older tests that win rounds still find their results screen)
        const bigNew = freshLooks.length && !(navigator.webdriver && !localStorage.getItem('kidsArcade.testLooks'));
        if (freshLooks.length && !bigNew) toast('New: ' + freshLooks[freshLooks.length - 1].name, looks.ICON);
        if (CM && bigNew) {                                   // a new look: the big "New!" first, then the results
          newLookScreen(freshLooks, () => resultScreen(result, newBest, levelId));
          if (config.onFinish) config.onFinish(g, result);
          return;
        }
        if (CM) { resultScreen(result, newBest, levelId); if (config.onFinish) config.onFinish(g, result); return; }
        if (bigNew) toast('New: ' + freshLooks[freshLooks.length - 1].name, looks.ICON);
        // The results screen: a ribbon banner, big glowing stars, the score
        // counting up, and the game's facts as little chips.
        const p = h('div', { class: 'ar-panel ar-results ' + (result.win ? 'win' : 'lose') });
        p.appendChild(h('div', { class: 'ar-res-banner' }, `<span>${result.title || (result.win ? 'Hooray!' : 'Nice try!')}</span>`));
        if (result.medal) p.insertAdjacentHTML('beforeend', icons.medal(result.medal).replace('<svg', '<svg class="ar-medal"'));
        if (result.stars != null) {
          let s = '<div class="ar-bigstars">';
          for (let i = 0; i < 3; i++) s += icons.star(i < result.stars).replace('<svg', `<svg class="${i < result.stars ? 'on' : ''}" style="animation-delay:${0.25 + i * 0.25}s"`);
          p.insertAdjacentHTML('beforeend', s + '</div>');
          // a happy "ding" for each star as it lands
          for (let i = 0; i < result.stars; i++) setTimeout(() => audio.tone(660 + i * 220, 0.15, { type: 'triangle', vol: 0.25 }), 450 + i * 250);
        }
        if (result.score != null) {
          const sc = h('div', { class: 'ar-res-score' }, `<span class="lbl">SCORE</span><span class="num">0</span>` + (newBest ? '<span class="ar-res-best">NEW BEST!</span>' : ''));
          p.appendChild(sc);
          // count the score up like an arcade machine
          const num = sc.querySelector('.num'), to = result.score, t0 = performance.now();
          const tick = (now) => { const k = Math.min(1, (now - t0) / 900); num.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(tick); };
          requestAnimationFrame(tick);
        } else if (newBest) p.appendChild(h('div', { class: 'ar-res-best solo' }, 'NEW BEST!'));
        if ((result.lines || []).length) {
          const chips = h('div', { class: 'ar-res-chips' });
          for (const line of result.lines) {
            if (line && typeof line === 'object') {          // { icon: '<svg…>', text: '22' }: a picture + a number
              chips.appendChild(h('span', { class: 'ar-chip ar-ichip' }, `${line.icon}<b>${line.text}</b>`));
              continue;
            }
            if (/^\s*<div/.test(line)) chips.insertAdjacentHTML('beforeend', line);      // a whole picture (like RC's podium)
            else chips.appendChild(h('span', { class: 'ar-chip' }, line));
          }
          p.appendChild(chips);
        }
        const btns = h('div', { class: 'ar-btns' });
        // a game can choose its own buttons: result.buttons = [{ icon, label, cls, onClick }]
        if (result.buttons) {
          for (const b of result.buttons) btns.appendChild(button(b.icon, b.label, b.cls, b.onClick));
          btns.appendChild(button(icons.home, 'Arcade', 'white', () => { goTo(back.href, { wait: 0 }); }));
          p.appendChild(btns);
          show(p);
          if (config.onFinish) config.onFinish(g, result);
          return;
        }
        // extra buttons in front of the usual ones: result.extraButtons = [{ icon, label, cls, onClick }]
        // (e.g. Piano Star's "hear my song" button)
        for (const b of result.extraButtons || []) btns.appendChild(button(b.icon, b.label, b.cls, b.onClick));
        if (result.next && config.levels) btns.appendChild(button(icons.next, 'Next', 'big', () => {
          const all = config.levels(g);
          const i = all.findIndex(l => l.id === levelId);
          const nx = all[i + 1];
          if (nx && !nx.locked) startLevel(nx); else showLevels();
        }));
        btns.appendChild(button(icons.again, 'Again', result.next ? 'yellow' : 'big', restart));
        if (config.levels) btns.appendChild(button(icons.menu, config.levelsLabel || (config.logo ? 'Menu' : 'Levels'), 'blue', showLevels));
        btns.appendChild(button(icons.home, 'Arcade', 'white', () => { goTo(back.href, { wait: 0 }); }));
        p.appendChild(btns);
        show(p);
        if (config.onFinish) config.onFinish(g, result);
      }, (result.delay != null ? result.delay : 900) + (moment ? BEST_MS : 0));
    }

    // ---- The new-best moment (Dec 17, visual plan: "Trophy and personal-best moment") ----
    // Beating your OWN earlier record (a higher score, or a faster time) holds the finished game picture for a moment:
    // it dims, golden light turns behind a big star, NEW BEST! pops in and the old record counts up to the new one,
    // with a sparkle; then the results come as usual (their plaque still says NEW BEST!). A first ever score isn't a
    // "beaten" record, so it gets no moment. Not in Calm motion, not without canvas menus; headless tests only see it
    // with localStorage 'kidsArcade.testBest' (like the controls card), so older tests keep their timing.
    // g.bestInfo() = { shown, last } for tests.
    const BEST_MS = 1700;
    let bestMo = null, bestShown = 0;
    function bestMoment(result, newBest, before) {
      if (!newBest || !CM || Arcade.calm() || config.bestMoment === false) return null;
      if (navigator.webdriver && !localStorage.getItem('kidsArcade.testBest')) return null;
      const time = result.time != null && result.win && before.time != null;
      if (!time && !(result.score != null && before.score > 0)) return null;
      bestMo = time ? { t: 0, from: before.time, to: result.time, time: true } : { t: 0, from: before.score, to: result.score, time: false };
      bestShown++;
      setTimeout(() => { audio.sfx('star'); g.juice.sparkle(g.W / 2, g.H * 0.42, { count: 18, size: 26 }); }, 150);
      return bestMo;
    }
    g.bestInfo = () => ({ shown: bestShown, last: bestMo && { from: bestMo.from, to: bestMo.to, time: bestMo.time, t: +bestMo.t.toFixed(2) } });
    function drawBest(ctx) {
      const B = bestMo, t = B.t, W = g.W, H = g.H, end = BEST_MS / 1000;
      if (t >= end || g.state !== 'over') { bestMo = null; return; }
      const fade = Math.min(1, t / 0.25, (end - t) / 0.3);
      const pop = (u) => { u = Math.min(1, Math.max(0, u)); const c = 1.7; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
      const S = Math.min(W, H), cx = W / 2, cy = H * 0.42;
      ctx.save();
      ctx.globalAlpha = 0.5 * fade; ctx.fillStyle = '#140c33'; ctx.fillRect(0, 0, W, H);
      // golden light turning behind the star
      ctx.save();
      ctx.globalAlpha = 0.2 * fade; ctx.translate(cx, cy); ctx.rotate(t * 0.5); ctx.fillStyle = '#ffd166';
      for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-S * 0.06, -S * 0.75); ctx.lineTo(S * 0.06, -S * 0.75); ctx.closePath(); ctx.fill(); }
      ctx.restore();
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, S * 0.35);
      glow.addColorStop(0, 'rgba(255, 220, 120, 0.55)'); glow.addColorStop(1, 'rgba(255, 220, 120, 0)');
      ctx.globalAlpha = fade; ctx.fillStyle = glow; ctx.fillRect(cx - S * 0.35, cy - S * 0.35, S * 0.7, S * 0.7);
      // the star pops in and bobs
      const k = pop(t / 0.45) * (1 + Math.sin(t * 5) * 0.03);
      if (k > 0.01) {
        ctx.save();
        ctx.translate(cx, cy - S * 0.06); ctx.scale(k, k); ctx.rotate(Math.sin(t * 3) * 0.06);
        draw.star(ctx, 0, 0, S * 0.13, '#ffd166', 6);
        draw.star(ctx, -S * 0.03, -S * 0.035, S * 0.025, '#fff7d6', 0);
        ctx.restore();
      }
      // NEW BEST! then the old record counting up (or down, for a time) to the new one
      const tk = pop((t - 0.2) / 0.4);
      if (tk > 0.01) {
        ctx.save();
        ctx.translate(cx, cy + S * 0.15); ctx.scale(tk, tk);
        draw.text(ctx, 'NEW BEST!', 0, 0, { size: Math.round(S * 0.1), color: '#ff8fab', lineWidth: Math.max(6, S * 0.016) });
        ctx.restore();
      }
      if (t > 0.45) {
        const u = Math.min(1, (t - 0.55) / 0.6), e = u <= 0 ? 0 : 1 - Math.pow(1 - u, 3);
        const v = B.from + (B.to - B.from) * e;
        draw.text(ctx, B.time ? v.toFixed(1) + 's' : String(Math.round(v)), cx, cy + S * 0.27, { size: Math.round(S * 0.075), color: u >= 1 ? '#ffd166' : '#ffffff' });
      }
      ctx.restore();
    }

    // the results as a canvas screen
    function resultScreen(result, newBest, levelId) {
      const rows = [];
      // (result.rowsTop: the game's own rows come first and stand in for the medal: RC's podium, Nov 21)
      // (Nov 23, glossy part 2b: big result pictures and the medal stand on a golden glow with light rays: glow)
      const shine = (r) => r.t === 'pics' && r.glow == null && (r.size || 70) >= 200 ? Object.assign({}, r, { glow: true }) : r;
      if (result.rows && result.rowsTop) rows.push(...result.rows.map(shine));
      else if (result.medal) rows.push({ t: 'pics', items: [icons.medal(result.medal)], size: 80, glow: true });
      // (result.starsRow === false: the stars still count, but the game's own picture says it all: RC's podium)
      if (result.stars != null && result.starsRow !== false) {
        rows.push({ t: 'stars', n: result.stars });
        for (let i = 0; i < result.stars; i++) setTimeout(() => audio.tone(660 + i * 220, 0.15, { type: 'triangle', vol: 0.25 }), 450 + i * 250);
      }
      // (Nov 23: the score on a dark plaque with a gold rim, a pink NEW BEST! ribbon next to it)
      if (result.score != null) rows.push({ t: 'plaque', label: 'SCORE', value: result.score, best: !!newBest });
      else if (newBest) rows.push({ t: 'text', text: 'NEW BEST!', size: 32, big: true, color: '#ffd166' });
      // a game's own screen rows (Turbo Bike's cup table + podium): result.rows
      if (result.rows && !result.rowsTop) rows.push(...result.rows.map(shine));
      const chips = [];
      for (const line of result.lines || []) {
        if (!line) continue;
        if (typeof line === 'object') { chips.push({ svg: line.icon, text: line.text }); continue; }
        // (a line made of several rows, like a Friends game's list of players: one chip per row)
        const rowsHtml = /^\s*<div/.test(line) && line.match(/<div[^>]*>(?:(?!<div)[\s\S])*?<\/div>/g);
        for (const part of rowsHtml && rowsHtml.length > 1 ? rowsHtml : [line]) {
          const bits = CM.split(part), svg = bits.find(x => x.svg), words = bits.filter(x => x.text).map(x => x.text).join(' ');
          chips.push({ svg: svg && svg.svg, text: words });
        }
      }
      // (the Star Road: how many stars you have, and the next look they're heading for)
      const nl = config.looks && nextLook();
      if (nl) chips.push({ svg: nl.svg, text: (lookSave().best || 0) + '/' + nl.stars });
      // (Nov 24: a big picture on top (RC's podium) + NEW BEST! + chips was a little too tall since the Star Road chip
      //  came along, so the results scrolled on a computer: then NEW BEST! and the chips share one line)
      const bestAt = rows.findIndex(r => r.t === 'text' && r.text === 'NEW BEST!');
      // (Dec 17: result.chipsBeside: the game's last picture row and the chips share one line, so a sideways phone or a
      //  tablet shows everything without scrolling (Snowy Slopes); on an upright phone the two stack as before)
      // (Dec 17: the medal and the stars, each on its own glow, filled a sideways phone or tablet by themselves, so
      //  NEW BEST!, the race place and the coins were cut off below. They now stand side by side: the medal on the left,
      //  the stars with NEW BEST! (or the score) under them on the right. Upright, the two columns stack as before.)
      if (result.medal && !result.rowsTop && rows[0] && rows[0].t === 'pics' && rows[1] && rows[1].t === 'stars') {
        const right = [rows[1]];
        if (rows[2] && (rows[2].t === 'plaque' || (rows[2].t === 'text' && rows[2].text === 'NEW BEST!'))) right.push(rows[2]);
        rows.splice(0, 1 + right.length, { t: 'cols', gap: 16, cols: [{ w: 150, rows: [rows[0]] }, { w: 470, rows: right }] });
      }
      const lastPics = rows.length && rows[rows.length - 1].t === 'pics' ? rows.length - 1 : -1;
      if (result.chipsBeside && !result.rowsTop && lastPics >= 0 && chips.length) {
        rows[lastPics] = { t: 'cols', gap: 20, cols: [{ w: 260, rows: [rows[lastPics]] }, { w: 320, rows: [{ t: 'chips', items: chips }] }] };
      } else if (result.rowsTop && bestAt >= 0 && chips.length && chips.length <= 2) {
        rows[bestAt] = { t: 'cols', gap: 20, cols: [{ w: 250, rows: [rows[bestAt]] }, { w: 330, rows: [{ t: 'chips', items: chips }] }] };
      } else if (chips.length) rows.push({ t: 'chips', items: chips });
      const btns = [];
      const add = (b) => btns.push({ icon: b.icon, label: b.label, color: (b.cls || 'white').split(' ')[0], attr: (b.label || '').toLowerCase(), onTap: () => { audio.sfx('click'); b.onClick(); } });
      if (result.buttons) result.buttons.forEach(add);
      else {
        (result.extraButtons || []).forEach(add);
        if (result.next && config.levels) add({ icon: icons.next, label: 'Next', cls: 'big', onClick: () => {
          const all = config.levels(g), i = all.findIndex(l => l.id === levelId), nx = all[i + 1];
          if (nx && !nx.locked) startLevel(nx); else showLevels();
        } });
        add({ icon: icons.again, label: 'Again', cls: result.next ? 'yellow' : 'big', onClick: restart });
        if (config.levels) add({ icon: icons.menu, label: config.levelsLabel || (config.logo ? 'Menu' : 'Levels'), cls: 'blue', onClick: showLevels });
      }
      btns.push({ icon: icons.home, label: 'Arcade', color: 'white', attr: 'arcade', onTap: toArcade });
      // (Dec 17: four or five buttons (Space's Checkpoint + Start over + Sectors + Arcade, Piano's Hear it + Next + Again +
      //  Songs + Arcade) didn't fit on one line, so the last ones went to a 2nd line and the results scrolled on a sideways
      //  phone. When the row would be wider than ~760 board units (the usual Next + Again + Menu + Arcade is ~710 and keeps
      //  its words), only the big green button keeps its word; the others are just their picture (holding one still says
      //  its name, and its attr stays the same for tests).)
      const btnW = (b) => Math.max(b.color === 'big' ? 200 : 130, 92 + String(b.label || '').length * (b.color === 'big' ? 16.5 : 13));
      if (btns.reduce((w, b) => w + btnW(b) + 12, -12) > 760) for (const b of btns) if (b.color !== 'big' && b.label) { b.say = b.label; b.label = ''; b.minW = 100; }
      showScreen({ id: 'results', banner: result.title || (result.win ? 'Hooray!' : 'Nice try!'), bannerColor: result.win ? '#ef476f' : '#8ecae6', rows,
        footer: { t: 'buttons', items: btns }, result: { win: !!result.win, stars: result.stars },
        fit: true });                                            // (Nov 23: a big podium shrinks a little rather than scroll)
    }

    // ---- go! ----
    resize();
    raf = requestAnimationFrame(frame);
    addEventListener('pagehide', () => { cancelAnimationFrame(raf); audio.stop(); });
    // test/debug hook
    window.__game = g; g.config = config;

    // Intro first, then the level picker (or straight into the game).
    // Games with a `logo` get a title screen instead: tap anywhere to start
    // (their how-to-play pictures then live behind a Help button, see g.help()).
    if (config.logo) titleScreen();
    else showHowTo(() => { audio.resume(); showLevels(); });
    return g;
  }

  Arcade.start = start;
})();
