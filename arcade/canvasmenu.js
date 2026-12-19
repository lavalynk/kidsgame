// =====================================================================
// Canvas menus: the arcade's menus drawn INSIDE a game picture with
// Phaser 3 + the Rex UI plugin (Keith, Nov 20: "rewrite everything to
// utilize Phaser 3 + Rex UI: menus drawn inside the game picture, scaled
// to fit; Rex UI adds buttons, grids and scrolling panels").
//
// How it works:
//  * The kit (arcade/shared.js) describes a menu as a SCREEN: a little list
//    of rows (a title, a grid of tiles, a row of buttons...). It hands that
//    to ArcadeMenus.open(screen) instead of building HTML.
//  * This file draws the screen with Rex UI "sizers" (boxes that line their
//    children up, wrap them and scroll them) on a Phaser canvas that covers the
//    page while a menu is open. Pictures are our SVG drawings, turned into
//    Phaser textures first (ArcadeMenus.pics()).
//  * Scaled to fit: everything is laid out on an 820 x 520 board (480 x 820 on a
//    phone held upright) and that board is scaled to the screen. The canvas has
//    as many pixels as the screen really has, so words and pictures stay sharp.
//  * Buttons never change size when pressed (only what's inside squishes), so a
//    tap near the edge of a button always counts.
//  * Games opt in one at a time with `canvasMenus: true` in Arcade.start (Jungle
//    Jump first, Nov 20); the others keep their HTML menus until they're moved.
//
// Screen rows ({ t: kind, ... }):
//   { t: 'text', text, size }                    words
//   { t: 'pics', items: [svg | { img }], size }  pictures in a row (a medal...; { img: dataURL } for a painted one)
//   { t: 'stars', n, max }                       big stars (results)
//   { t: 'chips', items: [{ svg, text }] }       little picture + number chips
//   { t: 'tiles', items: [{ pic, name, meta: [svg | text], locked, picked, onTap, attr, fill }], w, h }
//                                                (badge: svg = a little bouncing picture on the tile's corner)
//                                                (fill: true = a picture without a name fills the whole tile; row `gap` = room between, default 12)
//   { t: 'round', items: [{ icon, label, onTap, attr, big, badge }], size, gap }   the title menu's round picture buttons
//                                                (size = circle size in board units; label '' = no word under it)
//   { t: 'buttons', items: [{ icon, label, color, onTap, attr }] }  a row of big buttons
//   { t: 'slider', icon, value, onChange }       a volume slider
//   { t: 'live', canvas, w, attr, onTap(x, y) }  a MOVING picture (Fishing's aquarium, Nov 21): a canvas the game
//                                                keeps drawing on; it's copied to the screen every frame, w board
//                                                units wide; a tap hands back x, y in the canvas's own pixels.
//                                                Dragging on it: onDown(x, y, cssWidth) / onMove(x, y) / onUp().
//                                                canvas.dirty = false: nothing new to copy (set it true after drawing)
//   { t: 'cols', cols: [{ w, rows }], gap }      columns side by side (one under the other on an upright phone; keep: true = always side by side)
//   { t: 'heading', text }                       a section heading on a little shiny ribbon (Nov 23, part 2b)
//   { t: 'mascot', logo, parts, bubble, hello, onTap }  Bop, the hub's mascot, next to the logo (Nov 25, see mascot())
// A `pics` item can be { svg | img, frame: true }: the picture in a gold-rimmed frame (the Parent corner's charts).
// Any row can have `bg: color`: it sits on a colored card (a Sticker Book page). Tile items can have `color`.
// (Nov 23, glossy part 2) a `pics` item { img | svg, stage: true } stands on a gold stand in a spotlight (the Bike Shop's
// bike, My Car); `live` rows sit in a gold-rimmed frame (frame: false = without); tile headings are little ribbons.
// (Nov 23, part 2b) results: `pics` rows with `glow: true` ('wide' = wider) sit on a golden glow with light rays (the medal,
// RC's podium, cup tables); the stars row too (each star bursts into twinkles); { t: 'plaque', label, value, best } = the score
// on a dark plaque with a gold rim (+ a pink NEW BEST! ribbon).
// Button items can have `dim: true` (half see-through: "not yet") and `minW`, and `hold: ms` (a grown-ups button:
// it only works when held down that long, filling up with green; ArcadeMenus.holding = how full, 0..1). ArcadeMenus.wiggle(obj) = a "no" wiggle.
// screen.noDrag = dragging doesn't scroll the screen (a drawing board on it).
// screen.onSwipe(dir) = a sideways swipe: dir 1 = next page, -1 = back (the Sticker Book turns its pages).
// screen.fit = when the screen is only a little too tall (it would scroll), its biggest picture row shrinks to make
//   it fit (Nov 23: the results: RC's podium + NEW BEST! scrolled by a few lines on a computer). See fitShrink().
// screen.scrollTo = an attr: the screen opens scrolled so that thing is in view (the maze map's current stone).
// Screen: { id, title, banner, logo, look: 'panel' | 'title', bg, rows, top: row, footer: row, onKey(code) }
//   (top = a row (or a list of rows) that stays put above the scrolling part, e.g. picture tabs; a round item with
//    `picked: true` is the open tab: yellow)
// The look (Nov 23, Keith: "make it look sharp", glossy arcade): shiny layered boxes (gloss()), shiny ball buttons
// (ballTex()), a gradient panel with a gold rim, titles on a pink sign, words in Fredoka, title screens with a glowing,
// moving background (backdrop()) and logos drawn piece by piece so they can move (drawLogo(), from Arcade.logo.spec).
// Tests: list() says what can be tapped, where, and whether it's `shown` (not scrolled out of sight).
// Opening a screen with the SAME id as the one on show (a shop after buying something) keeps
// where it was scrolled to and doesn't pop in again: it just changes.
// =====================================================================
(function () {
  'use strict';
  if (!window.Phaser || !window.rexuiplugin) return;      // (no Phaser: the kit keeps its HTML menus)
  const INK = 0x2b2b2b;
  const FONT = "'Lilita One', 'Arial Rounded MT Bold', 'Arial Black', sans-serif";
  const BODY_FONT = "'Fredoka', 'Trebuchet MS', 'Arial', sans-serif";   // (Nov 23: Fredoka, a round friendly font, in arcade/fonts)
  const COLORS = { big: 0x06d6a0, yellow: 0xffd166, blue: 0x8ecae6, pink: 0xffafcc, white: 0xffffff, green: 0x06d6a0 };
  const num = (c) => typeof c === 'number' ? c : parseInt(String(c || '#ffffff').replace('#', ''), 16);
  // Calm motion (Nov 22, see Arcade.calm in shared.js): screens just appear, nothing hops, floats or pulses,
  // presses still squish a little (so a finger can see it counted) but without the boing.
  const calm = () => !!(window.Arcade && Arcade.calm && Arcade.calm());

  let game = null, scene = null, holder = null, ready = false, pending = null;
  let current = null, root = [], hits = [], k = 1, dpr = 1, wide = true;
  let liveTicks = [];                  // (live rows: what runs every frame while their screen is open)
  const M = window.ArcadeMenus = { isOpen: false };

  // ---- start Phaser (a canvas that covers the page while a menu is open) ----
  function boot() {
    if (game) return;
    holder = document.createElement('div');
    holder.className = 'ar-cmenu';
    document.body.appendChild(holder);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    game = new Phaser.Game({
      type: Phaser.AUTO, parent: holder, transparent: true, banner: false,
      width: Math.round(innerWidth * dpr), height: Math.round(innerHeight * dpr),
      scale: { mode: Phaser.Scale.NONE },
      audio: { noAudio: true },
      fps: { limit: 240 },        // (turns on Phaser's frame limiter; pace() below sets how often a frame is really drawn)
      input: { activePointers: 3 },
      render: { antialias: true, roundPixels: true },
      plugins: { scene: [{ key: 'rexUI', plugin: window.rexuiplugin, mapping: 'rexUI' }] },
      scene: {
        key: 'menus',
        create() {
          scene = this; ready = true;
          fit();
          watchFingers();
          keysSetup();
          pace();
          if (pending) { const s = pending; pending = null; M.open(s); }
          else game.loop.sleep();                         // (asleep while no menu is open: no work for the phone)
        },
      },
    });
    addEventListener('resize', refit);
    watchPageFingers(holder);
    // measure where the canvas is again at every touch, before Phaser reads the finger (Nov 22: on a phone's first
    // load the page can still move a little after Phaser measured it, and then fingers land in the wrong spot)
    // (Dec 17, playtest: mashing back to the arcade from a game, a touch could land before Phaser had finished
    //  starting up, when it has no canvas yet; measuring then threw an error on every touch. Only once it's ready.)
    const measure = () => { if (ready) bounds(); };
    for (const type of ['touchstart', 'mousedown']) holder.addEventListener(type, measure, { capture: true, passive: true });
    for (const type of ['touchstart', 'mousedown', 'wheel']) holder.addEventListener(type, () => busy(800), { capture: true, passive: true });
  }
  // ---- Pacing (Nov 24, point 9 "faster + less battery") ----
  // A menu that just sits there doesn't need 60 (or 120) new pictures a second: its slow light rays and floating
  // sparkles look the same at 30. So the menu draws every frame only while something quick happens (a screen just
  // opened and pops in, a finger is down or scrolling, a moving `live` picture like the aquarium is on screen), and
  // 30 times a second the rest of the time. Phaser's own frame limiter does the skipping (`fps.limit` above +
  // `loop._limitRate`): it adds up the time of the skipped frames, so tweens still move at the right speed.
  let busyUntil = 0;
  const IDLE_MS = 31;                                         // (a frame at most every 31 ms = 30 a second at 60 Hz or 120 Hz)
  function busy(ms) {
    busyUntil = Math.max(busyUntil, performance.now() + ms);
    if (game && game.loop) game.loop._limitRate = 0;          // (the very next frame is drawn)
  }
  // The nap (Nov 24, later run): a menu nobody has touched for M.napAfter ms (a tablet left lying on the title screen
  // or the hub) goes down to 10 pictures a second (NAP_MS). Any touch, click, key, wheel or mouse move anywhere on the
  // page wakes it at once (before Phaser handles the touch, so that tap still counts).
  M.napAfter = 40000;
  const NAP_MS = 99;
  let lastPoke = performance.now();
  M.napping = false;
  function poke() {
    lastPoke = performance.now();
    if (M.napping) { M.napping = false; if (game && game.loop && game.loop._limitRate > IDLE_MS) game.loop._limitRate = IDLE_MS; }
  }
  for (const type of ['pointerdown', 'touchstart', 'mousedown', 'keydown', 'wheel', 'mousemove']) addEventListener(type, poke, { capture: true, passive: true });
  addEventListener('resize', poke);
  M.poke = poke;
  function pace() {
    const perf = window.__arcadePerf;
    game.events.on('poststep', () => {
      const now = performance.now();
      const quick = fingers > 0 || liveTicks.length > 0 || now < busyUntil;
      M.napping = !quick && !(M.holding > 0) && now - lastPoke > M.napAfter;
      game.loop._limitRate = quick ? 0 : M.napping ? NAP_MS : IDLE_MS;
    });
    game.events.on('postrender', () => { if (perf) perf.menuFrames++; });
  }
  M.pacing = () => ({ quick: !game || !game.loop ? null : game.loop._limitRate === 0, busyFor: Math.max(0, Math.round(busyUntil - performance.now())), napping: M.napping });
  // The screen changed size: fit + redraw the menu. (Keith, Nov 21: "RC menu isn't working" on an Android phone.
  // Android's browser bar slides in and out when a finger touches the screen, and every slide is a "resize". The menu
  // was redrawn in the middle of the tap, so the button under the finger was a new one when the finger lifted, and the
  // tap was lost. Now: no redraw while a finger is down (it waits for the finger to lift), and none when the size
  // hardly changed.)
  // (Dec 17: Phaser only counts a finger on its next picture, which on a busy phone can come after the browser bar
  // has already moved, so the menu was rebuilt under the finger and the tap lost. The page's own touch events now count
  // the finger the moment it lands. A finger whose lift we somehow missed stops counting after 4 seconds.)
  const downIds = new Set();
  let lastDown = 0, againT = 0;
  const fingerDown = () => (fingers > 0 || downIds.size > 0) && performance.now() - lastDown < 4000;
  let fitT = 0, fingers = 0, laidOut = '';
  // Phaser measures where its canvas is on the screen (only when it has one: never before it has started up)
  function bounds() {
    const sc = game && game.scale;
    if (sc && sc.canvas && sc.updateBounds) { try { sc.updateBounds(); } catch (e) { /* (a canvas leaving the page) */ } }
  }
  function refit() {
    if (!ready) return;
    // (a finger is down while the screen changes size, like an Android browser bar sliding in: keep the canvas exactly
    // where it was on the screen until the finger lifts, so the finger is still on the same button when it does)
    if (fingerDown() && laidOut && game && game.canvas) {
      const [lw, lh] = laidOut.split('x');
      game.canvas.style.width = lw + 'px'; game.canvas.style.height = lh + 'px';
      bounds();
      setTimeout(() => { if (ready) refitNow(); }, 4200);      // (a lift nobody saw: let go of it anyway)
    }
    clearTimeout(fitT);
    fitT = setTimeout(() => {
      if (fingerDown()) return;                           // (the finger's lift below tries again)
      downIds.clear();
      if (fitsNow()) return;
      fit();
      redo();
    }, 120);
    // (one more look a little later: some phones answer the old size for a moment after a turn)
    clearTimeout(againT); againT = setTimeout(() => { if (ready) refitNow(); }, 900);
  }
  function refitNow() {
    if (fingerDown()) return;
    if (fitsNow()) return;
    fit();
    redo();
  }
  // the canvas is laid out for the screen as it is now (its size, and its pixels both ways: a phone can report the
  // new size late, Dec 17; an iPad turned back and forth kept the pixels of the other way round, Dec 17)
  function fitsNow() {
    if (!game || !game.canvas) return true;
    const d = Math.min(2, window.devicePixelRatio || 1);
    return innerWidth + 'x' + innerHeight === laidOut && Math.abs(game.canvas.width - Math.round(innerWidth * d)) <= 2 &&
      Math.abs(game.canvas.height - Math.round(innerHeight * d)) <= 2;
  }
  // draw the open screen again for the new size. A screen whose layout depends on the screen's shape (the arcade's
  // home screen: Bop's row, the bar's size, the tiles) gives `remake`, which makes its description again from scratch;
  // redrawing the old description kept the home screen laid out for the other way round (Keith, Dec 17: "the home
  // screen still is not working right when you change to landscape mode and back and forth")
  function redo() {
    if (!current) return;
    if (typeof current.remake === 'function') { try { current.remake(); return; } catch (e) { /* (draw the old one) */ } }
    build(current);
  }
  // (and a quiet look every second while a menu is showing: a turn whose last resize never came, or came while a
  //  finger was down, is put right within a second instead of staying wrong until the next tap. Dec 17)
  setInterval(() => {
    if (!ready || !M.isOpen || document.hidden || fingerDown()) return;
    if (!fitsNow()) refitNow();
  }, 1000);
  function watchPageFingers(el) {
    el.addEventListener('pointerdown', (e) => { downIds.add(e.pointerId); lastDown = performance.now(); }, { capture: true, passive: true });
    const lift = (e) => {
      if (!downIds.delete(e.pointerId) || downIds.size) return;
      // (Phaser's own pointerup normally refits once it has handled the tap; this is the spare, for a lift it never saw)
      setTimeout(() => { if (ready && !fingerDown()) refitNow(); }, 600);
    };
    addEventListener('pointerup', lift, true); addEventListener('pointercancel', lift, true);
  }
  function watchFingers() {
    scene.input.on('pointerdown', () => { fingers++; });
    const up = () => { fingers = Math.max(0, fingers - 1); if (!fingers && !fitsNow()) refit(); };
    scene.input.on('pointerup', up); scene.input.on('pointerupoutside', up);
    // (a finger that slides off the page is never "up": count again from what Phaser knows)
    scene.input.on('gameout', () => { fingers = scene.input.manager.pointers.filter(p => p.isDown).length; });
  }
  // the canvas = the whole window, in real screen pixels; the board (BOARD) fits inside
  function fit() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
    game.scale.resize(w, h);
    // (100% of the fixed holder, not innerWidth px: right after a turn the canvas then follows the screen at once and
    //  can never be wider than it, which on an iPhone kept the page wide after turning back upright, Dec 17)
    game.canvas.style.width = '100%'; game.canvas.style.height = '100%';
    // (Phaser must measure the canvas again now that its on-screen size is set, or a finger lands in the wrong spot:
    //  it would think the canvas is as big on the screen as it has pixels, and every tap hits half-way up and left)
    game.scale.refresh();
    wide = innerWidth >= innerHeight;
    laidOut = innerWidth + 'x' + innerHeight;
    const phone = document.documentElement.classList.contains('ar-phone');
    const room = phone ? 0.9 : 0.96;
    const bw = wide ? BOARD[0] : BOARD_UP[0], bh = wide ? BOARD[1] : boardUpH();
    k = Math.min(w * room / bw, h * room / bh);
  }
  const U = (n) => n * k;                                       // board units -> canvas pixels
  const BOARD = [820, 520];           // the board everything is laid out on (scaled to fit the screen)
  const BOARD_UP = [480, 820];        // ...on a phone held upright (narrower, so everything comes out bigger)
  // (Nov 22: a tall phone gets a taller board, up to 1040, so the menu uses the whole screen instead of leaving
  //  a big empty band above and below; everything stays the same size, there's just more room to scroll)
  const boardUpH = () => Math.max(BOARD_UP[1], Math.min(1040, Math.round(BOARD_UP[0] * innerHeight / Math.max(1, innerWidth))));

  // ---- SVG pictures -> textures (loaded before a screen is drawn) ----
  const texCache = {};
  function hash(s) { let x = 0; for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0; return 'svg' + (x >>> 0).toString(36) + '_' + s.length; }
  function svgSize(svg) {
    const vb = /viewBox="\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(svg);
    return vb ? [+vb[3], +vb[4]] : [48, 48];
  }
  // an SVG drawing as an <img>-ready data: URL, `w` x `h` pixels (SVG-as-image is strict: see below)
  function svgURL(svg, w, h) {
    let src = svg.replace(/<svg\b([^>]*)>/, (m, a) => {
      a = a.replace(/\s(width|height|style|class)="[^"]*"/g, '');
      return `<svg${a} width="${Math.round(w)}" height="${Math.round(h)}"${/xmlns=/.test(a) ? '' : ' xmlns="http://www.w3.org/2000/svg"'}>`;
    });
    // (an SVG picture must be strict XML: a tag may not have the same attribute twice. Inside a web
    //  page that's forgiven, and the first one counts, so keep the first one here too.)
    src = src.replace(/<([a-zA-Z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g, (m, tag, attrs, close) => {
      const seen = new Set(), keep = [];
      attrs.replace(/\s+([\w:-]+)="([^"]*)"/g, (a, n, v) => { if (!seen.has(n)) { seen.add(n); keep.push(` ${n}="${v}"`); } return a; });
      return `<${tag}${keep.join('')}${close ? ' /' : ''}>`;
    });
    // (CSS animations inside a picture: a still copy is taken at their very first moment, when some parts
    //  are still invisible (the logo's title pops in). So the still copy gets no animations.)
    src = src.replace(/animation(-[a-z]+)?\s*:[^;}"]*;?/g, '');
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
  }
  // (My House, Nov 21: its room is drawn layer by layer on a canvas of its own, from these)
  M.svgURL = svgURL;
  // A picture is ready -> it becomes a texture. (Nov 30, Keith: "lag still exists when pushing buttons in the garage":
  // waiting for an SVG picture's "load" event often took ~115 ms in Chrome, while img.decode() is ready in ~2 ms. A shop
  // redraws its page after every buy, and each changed picture waited that long, so we ask decode() first.)
  function whenReady(img, key, res) {
    const done = () => { if (!scene.textures.exists(key)) scene.textures.addImage(key, img); res(key); };
    if (img.decode) img.decode().then(done, () => { if (img.complete && img.naturalWidth) done(); else res(null); });
    else { img.onload = done; img.onerror = () => res(null); }
  }
  // a picture as a texture, drawn at `px` pixels on its longer side
  function loadPic(svg, px) {
    const key = hash(svg + '@' + Math.round(px));
    if (texCache[key]) return texCache[key];
    texCache[key] = new Promise((res) => {
      const [vw, vh] = svgSize(svg), s = px / Math.max(vw, vh);
      const img = new Image();
      img.src = svgURL(svg, vw * s, vh * s);
      whenReady(img, key, res);
    });
    return texCache[key];
  }
  function loadImg(url) {               // a ready-made picture (a data: URL, like Jungle Jump's heroes)
    const key = hash(url);
    if (texCache[key]) return texCache[key];
    texCache[key] = new Promise((res) => {
      const img = new Image();
      img.src = url;
      whenReady(img, key, res);
    });
    return texCache[key];
  }
  // an HTML bit (the kit's old "meta" lines) -> its pictures + its words
  M.split = (html) => {
    const out = [];
    String(html || '').replace(/<svg[\s\S]*?<\/svg>|<img[^>]*src="([^"]+)"[^>]*>|[^<]+|<[^>]+>/g, (m, imgSrc) => {
      if (m.startsWith('<svg')) out.push({ svg: m });
      else if (imgSrc) out.push({ img: imgSrc });
      else if (!m.startsWith('<')) { const t = m.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim(); if (t) out.push({ text: t }); }
      return m;
    });
    return out;
  };

  // ---- The loading cover (Dec 16, Keith: "lag when loading the game for the first time where it sometimes shows the
  // game itself") ----
  // Every page's <head> puts html.ar-boot on before anything is drawn (css/style.css "The loading cover": the purple
  // arcade room with five bouncing balls). It comes off here, the moment the first screen has really been drawn on the
  // canvas (one frame after drawBuilt()), so a child never sees a half-made menu or the game behind it. A page whose
  // first view isn't a canvas menu (nothing was opened by the time the page has loaded) is shown at once instead.
  // M.reveal() can be called by a page too. Tests: M.revealedAt (ms after the page started), tests/test_boot.py.
  const docEl = document.documentElement;
  let revealed = !docEl.classList.contains('ar-boot');
  M.opened = false;
  M.revealedAt = revealed ? 0 : null;
  M.reveal = () => {
    if (revealed) return;
    revealed = true; M.revealedAt = Math.round(performance.now());
    docEl.classList.add('ar-booted');
    setTimeout(() => docEl.classList.remove('ar-boot', 'ar-booted'), 420);
  };
  const revealSoon = () => {
    if (revealed || !game) return;
    game.events.once('postrender', () => requestAnimationFrame(M.reveal));
  };
  addEventListener('load', () => {
    setTimeout(() => { if (!M.opened) M.reveal(); }, 500);       // (no canvas menu to wait for)
    setTimeout(M.reveal, 6000);                                 // (a menu that never got drawn: don't hide the page)
  });

  // ---- open a screen ----
  M.open = (screen) => {
    if (M.dry) { M.prepare(screen); return; }                // (getting ready only: see M.prepare)
    M.opened = true;
    boot();
    current = screen; M.isOpen = true;
    if (!game || !game.loop || !game.loop.running) fingers = 0;   // (the menu was asleep: no finger can still be counted as down)
    holder.classList.add('show');
    document.body.classList.add('ar-menu-open');
    if (!ready) { pending = screen; return; }
    // (keys pressed while the menu was asleep, e.g. the Escape that just paused the game, are not for this
    //  screen: Phaser keeps them in a queue and used to hand them to the OLD screen's onKey when it woke up)
    if (!game.loop.running && game.input && game.input.keyboard && game.input.keyboard.queue) game.input.keyboard.queue.length = 0;
    game.loop.wake();
    poke();                                                   // (a new screen = something happened: no nap)
    busy(1500);                                               // (the pop-in: smooth)
    build(screen);
  };
  let lastId = null, lastTab = null;
  M.close = () => {
    if (!M.isOpen) return;
    current = null; M.isOpen = false; lastId = null;
    clear();
    if (scene && scene.input.keyboard) scene.input.keyboard.removeAllListeners('keydown');   // (a closed menu hears no keys)
    if (holder) holder.classList.remove('show');
    document.body.classList.remove('ar-menu-open');
    if (ready) game.loop.sleep();
  };
  let swipeOff = null;
  // clear(fade): take the open screen away. fade = it melts away (Dec 16, roadmap "screen changes that flow (menus now
  // cut)"): the old screen stays where it is, under the new one, can't be tapped any more and fades out in a moment,
  // so going from a title to a menu panel (or from panel to panel) flows instead of jumping. Not in calm mode.
  let fading = [];
  function clear(fade) {
    if (swipeOff) { swipeOff(); swipeOff = null; }
    for (const f of liveTicks) scene.events.off('update', f);
    liveTicks = [];
    for (const o of fading) if (o.scene) o.destroy();             // (one still fading from before: gone now)
    fading = [];
    const old = root;
    M.lastClear = { fade: !!fade, pieces: old.length, calm: calm() };   // (tests: how the last screen went away)
    root = []; hits = []; pvTiles = []; pvTimer = null; M.previewInfo.now = null; if (scene) scene.tweens.killAll();
    if (fade && old.length && scene && !calm()) {
      for (const o of old) {
        const all = o.getAllChildren ? [o, ...o.getAllChildren()] : [o];
        for (const c of all) if (c.input && c.disableInteractive) c.disableInteractive();
      }
      fading = old;
      scene.tweens.add({ targets: old, alpha: 0, duration: 180, ease: 'Sine.easeIn',
        onComplete: () => { for (const o of old) if (o.scene) o.destroy(); if (fading === old) fading = []; } });
    } else for (const o of old) o.destroy();
  }
  // a live row: the game's canvas becomes a texture that is refreshed every frame
  let liveNo = 0;
  function live(row, width) {
    const key = 'live' + (++liveNo);                            // (a new name each time: the old picture may still be fading out)
    const tex = scene.textures.addCanvas(key, row.canvas);
    const im = scene.add.image(0, 0, key);
    im.setScale(U(Math.min(row.w || width, width)) / row.canvas.width);
    im.setInteractive({ useHandCursor: true });
    // where a finger is, in the canvas's own pixels (also outside the picture while dragging)
    const at = (p) => { const b = im.getBounds(); return [(p.x - b.x) / b.width * row.canvas.width, (p.y - b.y) / b.height * row.canvas.height]; };
    // dragging (RC's Track Builder, Nov 21): onDown(x, y, cssWidth), then onMove(x, y) + onUp() wherever the finger goes
    const move = (p) => { if (im.active && row.onMove) row.onMove(...at(p)); };
    const up = () => {
      scene.input.off('pointermove', move); scene.input.off('pointerup', up); scene.input.off('pointerupoutside', up);
      if (row.onUp) row.onUp();
    };
    im.on('pointerdown', (p) => {
      if (!onCanvas(p)) return;
      if (row.onTap) row.onTap(...at(p));
      if (row.onDown) {
        row.onDown(...at(p), im.getBounds().width / dpr);
        scene.input.on('pointermove', move); scene.input.on('pointerup', up); scene.input.on('pointerupoutside', up);
      }
    });
    im.once('destroy', () => { scene.input.off('pointermove', move); scene.input.off('pointerup', up); scene.input.off('pointerupoutside', up); });
    // (a canvas with `dirty = false` hasn't changed: no need to copy it again; Fishing's aquarium never says, so it's copied every frame)
    const tick = () => { if (!im.active || row.canvas.dirty === false) return; tex.refresh(); if (row.canvas.dirty) row.canvas.dirty = false; };
    scene.events.on('update', tick);
    liveTicks.push(tick);
    im.once('destroy', () => { scene.events.off('update', tick); setTimeout(() => { if (scene.textures.exists(key)) scene.textures.remove(key); }, 0); });
    hits.push({ obj: im, it: { label: row.label || '', attr: row.attr || 'live' }, drags: !!row.onDown });
    return im;
  }

  // collect every picture a screen needs, load them all, then draw
  let buildNo = 0;
  async function build(screen, fitting) {
    const my = ++buildNo;
    if (!fitting) for (const r of fitRows(screen)) if (r._size0) r.size = r._size0;   // (start from the full size again: a resize)
    const t0 = performance.now();
    await Promise.all(picJobs(screen));
    if (my !== buildNo || current !== screen) return;      // (another screen was opened meanwhile)
    const t1 = performance.now();
    drawBuilt(screen, fitting);
    M.lastBuild = { id: screen.id, pics: Math.round(t1 - t0), draw: Math.round(performance.now() - t1) };   // (tests: where the time goes)
  }
  // Getting ready (Nov 30, Keith: "a slight loading screen at the start of every game?"): while a game's tap-to-start
  // screen waits, the kit hands us the NEXT menus with M.dry = true. M.open then only makes their pictures (the slow
  // part: every SVG becomes a texture) and draws nothing, so the first tap after the title shows its menu at once.
  M.dry = false;
  M.prepared = 0;                       // (tests: how many screens were got ready)
  M.prepare = (screen) => {
    if (!ready || !screen) return Promise.resolve();
    M.prepared++;
    return Promise.all(picJobs(screen)).catch(() => null);
  };
  // every picture a screen needs, as loading jobs (each one is made only once: texCache)
  function picJobs(screen) {
    const jobs = [];
    const want = (svg, px) => { if (svg) jobs.push(loadPic(svg, px * k)); };
    // a logo made by Arcade.logo is drawn piece by piece (see "Logos" below): only its round badge is a picture
    const spec = screen.logo && logoSpec(screen.logo);
    if (spec) jobs.push(loadPic(spec.badge, Math.round(logoRoom(screen) * 300 / 800)));
    else if (screen.logo) want(screen.logo, 520);
    want(M.lockIcon, 34);                                        // (the padlock + the big results stars)
    if (hearOn()) want(SPEAK_PIC, 54);                            // (Hold to hear's little speech bubble)
    for (const st of [M.starOn, M.starOff]) { want(st, 84); want(st, 68); }
    // (columns hold rows of their own)
    const flat = (rows) => rows.flatMap(r => r.t === 'cols' ? flat(r.cols.flatMap(c => c.rows)) : [r]);
    for (const row of flat(screen.rows.concat(screen.footer ? [screen.footer] : [], [].concat(screen.top || [])))) {
      for (const it of row.items || []) {
        if (it.icon) want(it.icon, it.big ? 80 : 44);
        if (it.pic) want(it.pic, it.logo ? 200 : 130);
        if (it.badge) want(it.badge, 50);
        if (it.img) jobs.push(loadImg(it.img));
        if (it.svg) want(it.svg, row.t === 'pics' ? row.size || 70 : 36);   // (a picture on a stage / in a frame is big)
        for (const m of it.meta || []) { if (m.svg) want(m.svg, 26); if (m.img) jobs.push(loadImg(m.img)); }
        if (row.t === 'pics' && typeof it === 'string') {
          const sp = logoSpec(it);                               // (the hub's small logo)
          if (sp) jobs.push(loadPic(sp.badge, Math.round(U(row.size || 70) * 300 / 800)));
          else want(it, row.size || 70);
        }
      }
      if (row.icon) want(row.icon, 44);
      if (row.t === 'mascot') {                                  // (Bop's pieces + his bubble + the logo next to him)
        const f = (row.size || 110) / 220;
        for (const k of ['torso', 'smile', 'ooh', 'eyes', 'shut']) want(row.parts[k], row.size || 110);
        want(row.parts.foot, 64 * f); want(row.parts.antenna, 60 * f);
        want(row.parts.armL, 80 * f); want(row.parts.armR, 80 * f);
        if (row.dress) want(row.dress, row.size || 110);          // (what he wears this season, Nov 25)
        if (row.bubble) want(row.bubble, 120 * f);
        const sp = row.logo && logoSpec(row.logo);
        if (sp) jobs.push(loadPic(sp.badge, Math.round(U(row.logoSize || row.size || 110) * 300 / 800)));
        else if (row.logo) want(row.logo, row.logoSize || row.size || 110);
      }
    }
    if (document.fonts && document.fonts.load) {
      jobs.push(document.fonts.load('40px "Lilita One"').catch(() => null));
      jobs.push(document.fonts.load('bold 20px "Fredoka"').catch(() => null));
    }
    return jobs;
  }
  function drawBuilt(screen, fitting) {
    // the same screen again (it changed): keep the scroll spot, no pop-in
    const same = !!(screen.id && lastId === screen.id && M.scroller && M.scroller.scene);
    const keepT = same && screen.tab === lastTab ? M.scroller.t : 0;   // (another tab: back to the top)
    clear(!same && !fitting && screen.look !== 'title');         // (a title covers everything at once: no fade under it)
    M.scroller = null;
    busy(same ? 400 : 1500);                                     // (pacing: the pop-in / the change is drawn smoothly)
    draw(screen, same && !fitting);
    lastId = screen.id; lastTab = screen.tab;
    if (same && M.scroller) M.scroller.t = keepT;
    // screen.fit: a little too tall? shrink the biggest picture and draw it again (this first try is never seen)
    // (Nov 30, Keith's screenshot: RC's cup results still cut off the Star Road chip after one try: up to 3 tries now)
    if (screen.fit && (fitting || 0) < 3 && M.scroller && M.scroller.isOverflow && fitShrink(screen, -M.scroller.bottomChildOY / k)) {
      for (const o of root) o.setVisible(false);
      lastId = null;                                             // (so the 2nd draw pops in like a new screen)
      return build(screen, (fitting || 0) + 1);
    }
    revealSoon();                                                // (the loading cover can go: see "The loading cover")
  }
  // the picture rows a screen.fit screen may shrink (big ones only: never the stars or a medal)
  function fitRows(screen) {
    return screen.fit ? screen.rows.filter(r => r.t === 'pics' && (r.size || 70) >= 150) : [];
  }
  // shrink the biggest picture row by `over` board units (+ a little room); no more than a third of it
  function fitShrink(screen, over) {
    // the TALLEST picture row (a wide strip with size 300 is only a little tall: its height is what counts)
    const tall = (r) => { const it = r.items && r.items[0], svg = typeof it === 'string' ? it : it && it.svg;
      if (!svg) return r.size || 70; const [w, h] = svgSize(svg); return (r.size || 70) * h / Math.max(w, h); };
    const big = fitRows(screen).sort((a, b) => tall(b) - tall(a))[0];
    if (!big) return false;
    const size0 = big._size0 || big.size, want = Math.floor(big.size - over - 12);
    if (want < size0 * 0.66) return false;                       // (much too tall: better to scroll than a tiny picture)
    big._size0 = size0; big.size = want;
    return true;
  }

  // ---- drawing helpers ----
  const keyOf = (svg, px) => hash(svg + '@' + Math.round(px * k));
  function text(str, size, opt = {}) {
    const t = scene.add.text(0, 0, str, {
      fontFamily: opt.body ? BODY_FONT : FONT, fontSize: Math.round(U(size)) + 'px', color: opt.color || '#ffffff',
      stroke: opt.stroke === false ? undefined : (opt.strokeColor || '#2b2b2b'), strokeThickness: opt.stroke === false ? 0 : Math.max(1, U(opt.strokeW || size / 6)),
      align: 'center', fontStyle: opt.body ? 'bold' : 'normal',
      wordWrap: opt.wrap ? { width: U(opt.wrap), useAdvancedWrap: true } : undefined,
    });
    t.setOrigin(0.5);
    return t;
  }
  function pic(svg, px, img) {
    const key = img ? hash(img) : keyOf(svg, px);
    if (!scene.textures.exists(key)) return scene.add.rectangle(0, 0, U(px), U(px), 0, 0);
    const im = scene.add.image(0, 0, key);
    if (img) { const s = U(px) / Math.max(im.width, im.height); im.setScale(s); }
    return im;
  }
  function box(w, h, fill, opt = {}) {
    // (a corner can't be rounder than half the box: Rex draws a huge shape otherwise; 'pill' = fully round ends)
    const rad = opt.r === 'pill' ? h / 2 : Math.min(opt.r != null ? opt.r : 20, w / 2, h / 2);
    const r = scene.rexUI.add.roundRectangle(0, 0, U(w), U(h), U(rad), fill, opt.alpha != null ? opt.alpha : 1);
    r.setStrokeStyle(U(opt.line != null ? opt.line : 5), opt.lineColor != null ? opt.lineColor : INK);
    return r;
  }
  // ---- the glossy arcade look (Nov 23, Keith: "make it look sharp") ----
  // Every box (tiles, buttons, the panel) is a few layers: a soft drop shadow under it, the colored box with its
  // black outline, a darker band along the bottom (so it looks round, like a real arcade button) and a white shine
  // across the top. Round buttons are little shiny balls painted once on a hidden canvas (ballTex).
  const mixC = (a, b, t) => { const c = (sh) => Math.round(((a >> sh) & 255) + ((((b >> sh) & 255) - ((a >> sh) & 255)) * t)); return (c(16) << 16) | (c(8) << 8) | c(0); };
  const lighter = (c, t) => mixC(c, 0xffffff, t), darker = (c, t) => mixC(c, 0x000000, t);
  const css = (c) => '#' + c.toString(16).padStart(6, '0');
  // the fancy effects (glow, shine) need WebGL; without it (very old phones) things just look a bit plainer
  // (and a slow device, the Parent corner's "lite" drawing, skips them too, like the floating sparkles)
  const slow = () => !!(window.Arcade && Arcade.parent && Arcade.parent.lite && Arcade.parent.lite());
  const fxOK = () => !!(game && game.renderer && game.renderer.type === Phaser.WEBGL) && !slow();
  // gloss(sizer, w, h, color, opt): give a Rex sizer the layered glossy background; returns [layers], base = [1]
  // (Dec 16, Keith picked it from two side-by-side pictures: "Softer") SOFT = the same shapes, outlines and shadows,
  // nearly flat: no dark lower half, a thin faint shine, plain round balls. The old glossy look stays behind a
  // switch for comparison pictures only: localStorage 'kidsArcade.menuShine' = 'glossy'.
  const SOFT = (() => { try { return localStorage.getItem('kidsArcade.menuShine') !== 'glossy'; } catch (e) { return true; } })();
  M.soft = SOFT;
  function gloss(sizer, w, h, color, opt = {}) {
    const rad = opt.r === 'pill' ? h / 2 : Math.min(opt.r != null ? opt.r : 20, w / 2, h / 2);
    const line = opt.line != null ? opt.line : 5, depth = opt.depth != null ? opt.depth : 5;
    const layers = [];
    // (Rex: addBackground(obj, padding) = the layer is the box made smaller by the padding; a negative bottom
    //  padding + the same positive top = the same size, moved down: that's the shadow)
    const sh = scene.rexUI.add.roundRectangle(0, 0, U(w), U(h), U(rad), INK, opt.shadow != null ? opt.shadow : 0.3);
    sizer.addBackground(sh, { top: U(depth), bottom: -U(depth), left: 0, right: 0 }); layers.push(sh);
    const base = box(w, h, color, { r: opt.r, line, lineColor: opt.lineColor });
    sizer.addBackground(base); layers.push(base);
    // (a layer's corners may never be rounder than half its own height, or Rex draws a giant shape)
    const in1 = line + 1, shadeH = h * 0.45 - in1, shineH = h * (SOFT ? 0.16 : 0.36) - line - 3;
    if (shadeH > 8 && !SOFT) {
      const shade = scene.rexUI.add.roundRectangle(0, 0, U(w), U(shadeH), U(Math.min(rad * 0.8, shadeH / 2 - 1)), 0x000000, SOFT ? 0.04 : 0.1);
      sizer.addBackground(shade, { top: U(h - in1 - shadeH), bottom: U(in1), left: U(in1), right: U(in1) }); layers.push(shade);
    }
    if (shineH > 6) {
      const side = Math.min(w * 0.3, rad * 0.45 + line + 6);
      const shine = scene.rexUI.add.roundRectangle(0, 0, U(w), U(shineH), U(Math.min(rad * 0.6, shineH / 2 - 1)), 0xffffff, (opt.shine != null ? opt.shine : 0.45) * (SOFT ? 0.35 : 1));
      sizer.addBackground(shine, { top: U(line + 3), bottom: U(h - line - 3 - shineH), left: U(side), right: U(side) }); layers.push(shine);
    }
    return layers;
  }
  // a shiny ball (a round button): painted once per color + size on a hidden canvas, then used as a picture
  function ballTex(color, d, ring) {
    const px = Math.max(8, Math.round(d)), key = 'ball' + color.toString(16) + '_' + px + '_' + Math.round(ring) + (SOFT ? 's' : '');
    if (scene.textures.exists(key)) return key;
    const cv = document.createElement('canvas'); cv.width = cv.height = px;
    const c = cv.getContext('2d'), r = px / 2;
    // the ball: light on top, its own color in the middle, darker round the edge
    const g = c.createRadialGradient(r, px * 0.32, px * 0.04, r, r * 1.05, r);
    g.addColorStop(0, css(lighter(color, SOFT ? 0.05 : 0.6))); g.addColorStop(0.55, css(color)); g.addColorStop(1, css(darker(color, SOFT ? 0.03 : 0.2)));
    c.fillStyle = g; c.beginPath(); c.arc(r, r, r - ring / 2, 0, Math.PI * 2); c.fill();
    // a soft light along the bottom inside edge (light bouncing back up)
    c.strokeStyle = SOFT ? 'rgba(255,255,255,0)' : 'rgba(255,255,255,0.35)'; c.lineWidth = ring * 0.7;
    c.beginPath(); c.arc(r, r, r - ring * 1.6, Math.PI * 0.2, Math.PI * 0.8); c.stroke();
    // the black outline
    c.strokeStyle = '#2b2b2b'; c.lineWidth = ring; c.beginPath(); c.arc(r, r, r - ring / 2, 0, Math.PI * 2); c.stroke();
    // the shine: a soft white oval near the top
    const sg = c.createLinearGradient(0, px * 0.12, 0, px * 0.42);
    sg.addColorStop(0, SOFT ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.85)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = sg; c.beginPath(); c.ellipse(r, px * 0.27, px * 0.29, px * 0.15, 0, 0, Math.PI * 2); c.fill();
    scene.textures.addCanvas(key, cv);
    return key;
  }
  // ---- the special screens' look (Nov 23, Glossy menus part 2: shops, books + builders) ----
  // A section heading inside a list ("Upgrades", "Bait", "Sunny Pond"): a little shiny ribbon with a twinkle
  // on each side, instead of plain words floating on the purple.
  const HEAD_COLOR = 0x7b5cff;
  function headingSign(str, width) {
    sparkTex();
    const t = text(str, 22, { strokeW: 5, wrap: width - 110 });
    const tw = t.width / U(1), th = 40;                         // (how wide the words are, in board units)
    const s = scene.rexUI.add.sizer({ orientation: 'x', space: { left: U(26), right: U(26), top: U(4), bottom: U(6) } });
    gloss(s, tw + 52, th, HEAD_COLOR, { r: 'pill', line: 4, depth: 4, shine: 0.35 });
    s.add(t, { align: 'center' });
    scene.children.bringToTop(t);                               // (the words were made first, to measure them: put them on top)
    const row = scene.rexUI.add.sizer({ orientation: 'x', space: { item: U(8) } });
    const star = () => scene.add.image(0, 0, 'mn-spark').setDisplaySize(U(22), U(22)).setTint(0xffd166);
    row.add(star(), { align: 'center' }); row.add(s, { align: 'center' }); row.add(star(), { align: 'center' });
    return row;
  }
  // A colored card behind a row (row.bg: a Sticker Book page, the bike builder's two boxes): a soft shadow, the
  // color getting a little deeper towards the bottom, a black outline and a thin light line just inside it.
  // (A blend instead of gloss()'s shine bands: a card can be any height, and the blend stretches with it.)
  function cardBg(sizer, color) {
    sizer.addBackground(scene.rexUI.add.roundRectangle(0, 0, 40, 40, U(26), INK, 0.3), { top: U(6), bottom: -U(6), left: 0, right: 0 });
    sizer.addBackground(scene.rexUI.add.roundRectangleCanvas(0, 0, 40, 40, U(26), css(lighter(color, 0.22)), css(INK), U(5), css(darker(color, 0.1))));
    const rim = scene.rexUI.add.roundRectangle(0, 0, 40, 40, U(20), 0x000000, 0).setStrokeStyle(U(2.5), 0xffffff, 0.55);
    sizer.addBackground(rim, { top: U(7), bottom: U(7), left: U(7), right: U(7) });
  }
  // The stage (a shop's "this is yours" picture: the bike in the Bike Shop, your car in My Car): a soft spotlight
  // glow, a round gold stand under it and slow light rays. Painted once on a hidden canvas.
  function stageTex() {
    if (scene.textures.exists('mn-stage')) return;
    const cv = document.createElement('canvas'); cv.width = 320; cv.height = 220;
    const c = cv.getContext('2d');
    const g = c.createRadialGradient(160, 110, 6, 160, 110, 150);   // the spotlight
    g.addColorStop(0, 'rgba(255,248,214,0.75)'); g.addColorStop(0.5, 'rgba(255,230,150,0.28)'); g.addColorStop(1, 'rgba(255,230,150,0)');
    c.fillStyle = g; c.fillRect(0, 0, 320, 220);
    // the stand: a dark side, then a gold top with a shine
    c.lineWidth = 5; c.strokeStyle = '#2b2b2b';
    c.fillStyle = '#c9882a'; c.beginPath(); c.ellipse(160, 186, 118, 24, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillRect(42, 170, 236, 16);
    const top = c.createLinearGradient(0, 152, 0, 192);
    top.addColorStop(0, '#ffe08a'); top.addColorStop(1, '#f4b23e');
    c.fillStyle = top; c.beginPath(); c.ellipse(160, 172, 118, 24, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.ellipse(140, 166, 66, 8, 0, 0, Math.PI * 2); c.fill();
    scene.textures.addCanvas('mn-stage', cv);
  }
  function stage(item, px) {
    stageTex(); sparkTex();
    const w = px * 1.6, h = px * 1.1;
    const o = scene.rexUI.add.overlapSizer({ width: U(w), height: U(h) });
    const rays = scene.add.image(0, 0, 'mn-rays').setDisplaySize(U(h * 1.5), U(h * 1.5)).setAlpha(0.55);
    const st = scene.add.image(0, 0, 'mn-stage').setDisplaySize(U(w), U(w * 220 / 320));
    const p = typeof item === 'string' ? pic(item, px) : pic(item.svg, px, item.img);
    o.add(rays, { expand: false, align: 'center', offsetY: -U(h * 0.08) });
    o.add(st, { expand: false, align: 'bottom' });
    o.add(p, { expand: false, align: 'center', offsetY: -U(h * 0.1) });
    if (!calm()) {
      scene.tweens.add({ targets: rays, angle: 360, duration: 40000, repeat: -1 });
      // (it breathes a little bigger and back: scale, not y, because scrolling moves things by their y)
      scene.tweens.add({ targets: p, scale: p.scale * 1.04, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 450 });
    }
    return o;
  }
  // A moving picture (the Track Builder's board, the aquarium, My House's room) sits in a frame: a soft shadow,
  // a dark edge and a gold rim, like a picture on the wall. FRAME = how much room the frame takes on each side.
  const FRAME = 7;
  function framed(im) {
    const s = scene.rexUI.add.sizer({ orientation: 'x', space: { left: U(FRAME), right: U(FRAME), top: U(FRAME), bottom: U(FRAME) } });
    s.addBackground(scene.rexUI.add.roundRectangle(0, 0, 40, 40, U(14), INK, 0.35), { top: U(6), bottom: -U(6), left: 0, right: 0 });
    s.addBackground(scene.rexUI.add.roundRectangle(0, 0, 40, 40, U(14), INK, 1).setStrokeStyle(U(3.5), 0xffd166, 1));
    s.add(im, { align: 'center' });
    scene.children.bringToTop(im);                              // (the picture was made first: put it on top of its frame)
    return s;
  }
  // ---- results (Nov 23, Glossy menus part 2b) ----
  // spotlit(w, h, make): something on a soft golden glow with light rays fanning out behind it (the stars and the
  // medal on the results, a game's big results picture: RC's podium, Turbo Bike's cup table). The glow + rays are ONE
  // picture painted to exactly the w x h box (an oval for a wide box), so they never make the row bigger.
  // make() builds the thing AFTER the glow, so it's drawn on top. The rays breathe slowly (not in Calm motion).
  function rayBoxTex(w, h, color) {
    const pw = Math.max(8, Math.round(U(w))), ph = Math.max(8, Math.round(U(h)));
    const key = 'mn-raybox' + pw + 'x' + ph + '_' + color.toString(16);
    if (scene.textures.exists(key)) return key;
    const cv = document.createElement('canvas'); cv.width = pw; cv.height = ph;
    const c = cv.getContext('2d'), r = pw / 2, n = 18;
    c.translate(pw / 2, ph / 2); c.scale(1, ph / pw);              // (a circle squashed into the box = an oval)
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, r);
    glow.addColorStop(0, css(lighter(color, 0.5))); glow.addColorStop(0.35, 'rgba(255,224,138,0.45)'); glow.addColorStop(1, 'rgba(255,224,138,0)');
    c.fillStyle = glow; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
    const rays = c.createRadialGradient(0, 0, 0, 0, 0, r);
    rays.addColorStop(0, 'rgba(255,255,255,0.4)'); rays.addColorStop(0.6, 'rgba(255,255,255,0.14)'); rays.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = rays;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = a0 + Math.PI / n * 0.9;
      c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, a0, a1); c.closePath(); c.fill();
    }
    scene.textures.addCanvas(key, cv);
    return key;
  }
  function spotlit(w, h, make, color) {
    const o = scene.rexUI.add.overlapSizer({ width: U(w), height: U(h) });
    const bg = scene.add.image(0, 0, rayBoxTex(w, h, color || 0xffe08a)).setAlpha(0.85);
    o.add(bg, { expand: false, align: 'center' });
    o.add(make(), { expand: false, align: 'center' });
    if (!calm()) scene.tweens.add({ targets: bg, alpha: 0.5, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    return o;
  }
  // a little burst of twinkles flying out of a star as it pops in (not in Calm motion)
  function burst(obj) {
    if (calm() || !scene) return;
    sparkTex();
    const b = obj.getBounds && obj.getBounds(); if (!b) return;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + Math.random() * 0.4, r = U(60 + Math.random() * 30);
      const s = scene.add.image(b.centerX, b.centerY, 'mn-spark').setDisplaySize(U(18), U(18)).setTint([0xffd166, 0xffffff, 0xff5fa2][i % 3]);
      scene.tweens.add({ targets: s, x: b.centerX + Math.cos(a) * r, y: b.centerY + Math.sin(a) * r, alpha: 0, angle: 180,
        duration: 650, ease: 'Cubic.easeOut', onComplete: () => s.destroy() });
    }
  }
  // the score on the results: a dark plaque with a gold rim ("SCORE" small, the number big), and a pink
  // "NEW BEST!" ribbon next to it that wiggles now and then
  function plaque(row, width) {
    const lab = text(row.label || 'SCORE', 20, { color: '#ffd166', strokeW: 4 });
    const val = text(String(row.value), 40, { strokeW: 7 });
    const tw = (lab.width + val.width) / U(1);
    const s = scene.rexUI.add.sizer({ orientation: 'x', space: { left: U(26), right: U(26), top: U(6), bottom: U(8), item: U(14) } });
    gloss(s, tw + 66, 66, 0x241a63, { r: 'pill', line: 5, lineColor: 0xffd166, shine: 0.18 });
    s.add(lab, { align: 'center' }); s.add(val, { align: 'center' });
    scene.children.bringToTop(lab); scene.children.bringToTop(val);   // (made first, to measure: on top of the plaque)
    const parts = [s];
    if (row.best) {
      const bt = text('NEW BEST!', 24, { strokeW: 5 });
      const b = scene.rexUI.add.sizer({ orientation: 'x', space: { left: U(20), right: U(20), top: U(4), bottom: U(6) } });
      gloss(b, bt.width / U(1) + 40, 46, 0xff5fa2, { r: 'pill', line: 4, depth: 4 });
      b.add(bt, { align: 'center' }); scene.children.bringToTop(bt);
      parts.push(b);
      if (!calm()) scene.tweens.add({ targets: bt, angle: { from: -5, to: 5 }, duration: 260, yoyo: true, repeat: -1, repeatDelay: 1600, ease: 'Sine.easeInOut', delay: 900 });
      popLater.push([bt, 900, true]);
    }
    return wrapRow(width, parts, 12);
  }
  // little pictures for the sparkles that float about (made once)
  function sparkTex() {
    if (scene.textures.exists('mn-spark')) return;
    const mk = (key, px, paint) => { const cv = document.createElement('canvas'); cv.width = cv.height = px; paint(cv.getContext('2d'), px); scene.textures.addCanvas(key, cv); };
    mk('mn-spark', 64, (c, p) => {              // a 4-point twinkle with a black outline
      const m = p / 2, a = p * 0.44, b = p * 0.11;
      c.beginPath(); c.moveTo(m, m - a); c.lineTo(m + b, m - b); c.lineTo(m + a, m); c.lineTo(m + b, m + b);
      c.lineTo(m, m + a); c.lineTo(m - b, m + b); c.lineTo(m - a, m); c.lineTo(m - b, m - b); c.closePath();
      c.fillStyle = '#fff'; c.fill(); c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = '#2b2b2b'; c.stroke();
    });
    mk('mn-dot', 64, (c, p) => {                // a soft round glow (a floating bubble of light)
      const g = c.createRadialGradient(p / 2, p / 2, 0, p / 2, p / 2, p / 2);
      g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.4, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, p, p);
    });
    mk('mn-rays', 512, (c, p) => {              // soft light rays (they turn slowly behind a logo)
      const m = p / 2, n = 16;
      const g = c.createRadialGradient(m, m, 0, m, m, m);
      g.addColorStop(0, 'rgba(255,255,255,0.32)'); g.addColorStop(0.6, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2, a1 = a0 + Math.PI / n * 0.9;
        c.beginPath(); c.moveTo(m, m); c.arc(m, m, m, a0, a1); c.closePath(); c.fill();
      }
    });
  }
  // ---- Seasons (Nov 25, new plan point 10, part 2: "seasonal hub looks (snow in winter, leaves in autumn)") ----
  // screen.season = 'winter' | 'spring' | 'summer' | 'autumn' (the hub sets it from Arcade.season(), arcade/mascot.js):
  //   * things drift down (up, for summer's bubbles) behind the menu, over the panel's purple: snowflakes, autumn leaves,
  //     cherry petals, soap bubbles. Only a few at a time (it stays calm and clean, Keith Nov 22: "way too much on it");
  //     none in Calm motion or lite drawing.
  //   * a still decoration on the panel's rim: a snow cap along the top in winter, a little cluster in the two top corners
  //     the other seasons (leaves, blossoms, summer flowers). This one stays in Calm motion (it doesn't move).
  // Every picture is painted once on a hidden canvas (seasonTex()). ArcadeMenus.seasonInfo = what's on show (tests).
  M.seasonInfo = { season: '', falling: 0, decor: 0 };
  const SEASON_FALL = {
    winter: { keys: ['ss-snow'], size: [0.3, 0.65], speed: [22, 46], drift: 14, every: 600, spin: 40 },
    autumn: { keys: ['ss-leaf0', 'ss-leaf1', 'ss-leaf2'], size: [0.38, 0.6], speed: [26, 44], drift: 30, every: 900, spin: 120 },
    spring: { keys: ['ss-petal'], size: [0.3, 0.55], speed: [20, 36], drift: 28, every: 700, spin: 140 },
    summer: { keys: ['ss-bubble'], size: [0.3, 0.75], speed: [-18, -36], drift: 12, every: 900, spin: 0 },
  };
  function seasonTex() {
    if (scene.textures.exists('ss-snow')) return;
    const mk = (key, w, h, paint) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; paint(cv.getContext('2d'), w, h); scene.textures.addCanvas(key, cv); };
    const ink = '#2b2b2b';
    mk('ss-snow', 64, 64, (c, p) => {             // a snowflake: a soft glow + six white arms with little branches
      const m = p / 2, g = c.createRadialGradient(m, m, 0, m, m, m);
      g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, p, p);
      c.translate(m, m); c.lineCap = 'round';
      for (const [w, col] of [[9, 'rgba(120,170,230,0.9)'], [5, '#ffffff']]) {
        c.lineWidth = w; c.strokeStyle = col;
        for (let i = 0; i < 6; i++) {
          c.save(); c.rotate(i * Math.PI / 3); c.beginPath();
          c.moveTo(0, 0); c.lineTo(0, -22); c.moveTo(0, -13); c.lineTo(-7, -19); c.moveTo(0, -13); c.lineTo(7, -19);
          c.stroke(); c.restore();
        }
      }
    });
    const leaf = (c, w, h, col) => {              // a leaf: a pointy oval with a stem + a vein, black outline
      c.translate(w / 2, h / 2); c.lineJoin = 'round'; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, -26); c.quadraticCurveTo(24, -6, 0, 22); c.quadraticCurveTo(-24, -6, 0, -26); c.closePath();
      c.fillStyle = col; c.fill(); c.lineWidth = 4.5; c.strokeStyle = ink; c.stroke();
      c.beginPath(); c.moveTo(0, -18); c.lineTo(0, 29); c.lineWidth = 3.5; c.stroke();
      c.beginPath(); c.moveTo(-6, -12); c.quadraticCurveTo(-11, -16, -9, -20); c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 3; c.stroke();
    };
    ['#f77f00', '#e63946', '#ffb703'].forEach((col, i) => mk('ss-leaf' + i, 64, 64, (c, w, h) => leaf(c, w, h, col)));
    mk('ss-petal', 64, 64, (c, p) => {             // a cherry petal: a round heart-ish blob, pink with a darker edge
      c.translate(p / 2, p / 2); c.beginPath();
      c.moveTo(0, 20); c.bezierCurveTo(-26, 4, -16, -22, -4, -16); c.lineTo(0, -10); c.lineTo(4, -16); c.bezierCurveTo(16, -22, 26, 4, 0, 20); c.closePath();
      c.fillStyle = '#ffc8dd'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#e0628f'; c.lineJoin = 'round'; c.stroke();
      c.beginPath(); c.moveTo(0, 12); c.lineTo(0, -2); c.strokeStyle = '#ff8fab'; c.lineWidth = 3; c.stroke();
    });
    mk('ss-bubble', 64, 64, (c, p) => {            // a soap bubble: a see-through ring with a rainbow tint + a shine
      const m = p / 2, g = c.createRadialGradient(m, m, 10, m, m, 27);
      g.addColorStop(0, 'rgba(255,255,255,0.05)'); g.addColorStop(0.8, 'rgba(160,196,255,0.35)'); g.addColorStop(1, 'rgba(255,175,204,0.6)');
      c.fillStyle = g; c.beginPath(); c.arc(m, m, 27, 0, Math.PI * 2); c.fill();
      c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.9)'; c.stroke();
      c.beginPath(); c.arc(m, m, 19, Math.PI * 1.1, Math.PI * 1.45); c.lineWidth = 4.5; c.lineCap = 'round'; c.stroke();
    });
    // the corner clusters (90 x 70): leaves / blossoms / summer flowers, bunched round the corner point (left corner;
    // the right one is the same picture flipped)
    const blossom = (c, x, y, r, col, mid) => {
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * 2 / 5 - Math.PI / 2;
        c.beginPath(); c.arc(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.5, 0, Math.PI * 2);
        c.fillStyle = col; c.fill(); c.lineWidth = 3.5; c.strokeStyle = ink; c.stroke();
      }
      c.beginPath(); c.arc(x, y, r * 0.32, 0, Math.PI * 2); c.fillStyle = mid; c.fill(); c.lineWidth = 3; c.stroke();
    };
    const leafAt = (c, x, y, ang, col, k = 1) => { c.save(); c.translate(x, y); c.rotate(ang); c.scale(k, k); c.translate(-32, -32); leaf(c, 64, 64, col); c.restore(); };
    mk('ss-c-autumn', 180, 140, (c) => { c.scale(2, 2);
      leafAt(c, 52, 22, 1.2, '#ffb703', 0.7); leafAt(c, 24, 40, -0.3, '#e63946', 0.7); leafAt(c, 34, 20, 0.5, '#f77f00', 0.8); });
    mk('ss-c-spring', 180, 140, (c) => { c.scale(2, 2);
      leafAt(c, 56, 22, 1.3, '#57cc99', 0.55); leafAt(c, 22, 46, -0.2, '#57cc99', 0.55);
      blossom(c, 30, 24, 15, '#ffc8dd', '#ffd166'); blossom(c, 52, 36, 10, '#ffffff', '#ffafcc'); });
    mk('ss-c-summer', 180, 140, (c) => { c.scale(2, 2);
      leafAt(c, 58, 18, 1.4, '#2a9d5c', 0.7); leafAt(c, 20, 48, -0.1, '#2a9d5c', 0.7);
      blossom(c, 30, 24, 17, '#ff5d8f', '#ffd166'); blossom(c, 54, 38, 10, '#ffd166', '#f77f00'); });
  }
  // the winter snow cap along the top of the panel: a soft white drift with round bumps and a few icicles
  function snowCap(w) {
    const key = 'ss-cap' + Math.round(w);
    if (scene.textures.exists(key)) return key;
    const h = Math.round(U(46)), cv = document.createElement('canvas'); cv.width = Math.round(w); cv.height = h;
    const c = cv.getContext('2d'), u = U(1), base = U(12);
    c.beginPath(); c.moveTo(U(30), base);
    // bumps along the top (different sizes, the same every time: no random)
    let x = U(30), i = 0;
    while (x < w - U(30)) { const r = U(10 + (i * 7) % 9); c.quadraticCurveTo(x + r, base - r * 1.1, x + r * 2, base); x += r * 2; i++; }
    // icicles + drips hanging down
    c.lineTo(w - U(30), base + U(14));
    x = w - U(30); i = 0;
    while (x > U(30)) {
      const step = U(26 + (i * 11) % 22), drop = i % 3 === 0 ? U(30) : U(20);
      c.quadraticCurveTo(x - step * 0.25, base + U(14), x - step * 0.5, base + drop);
      c.quadraticCurveTo(x - step * 0.75, base + U(14), x - step, base + U(14));
      x -= step; i++;
    }
    c.closePath();
    c.fillStyle = '#ffffff'; c.fill();
    c.lineJoin = 'round'; c.lineWidth = 3 * u; c.strokeStyle = '#2b2b2b'; c.stroke();
    // a light blue shade along the bottom
    c.save(); c.clip(); c.fillStyle = 'rgba(142,202,230,0.45)'; c.fillRect(0, base + U(8), w, h); c.restore();
    scene.textures.addCanvas(key, cv);
    return key;
  }
  function seasonFx(season, x0, y0, pw, ph) {
    const fall = SEASON_FALL[season];
    M.seasonInfo = { season, falling: 0, decor: 0 };
    if (!fall) return [];
    seasonTex();
    const out = [];
    // things falling (or rising), inside the panel's rim only
    if (!calm() && !slow()) {
      const zone = new Phaser.Geom.Rectangle(x0 + U(14), y0 + U(14), pw - U(28), ph - U(28));
      const up = fall.speed[0] < 0;
      for (const key of fall.keys) {
        const em = scene.add.particles(0, 0, key, {
          x: { min: zone.x, max: zone.right }, y: up ? zone.bottom - U(4) : zone.y + U(4),
          lifespan: 24000, frequency: fall.every * fall.keys.length, quantity: 1,
          speedY: { min: U(fall.speed[0]), max: U(fall.speed[1]) }, speedX: { min: -U(fall.drift), max: U(fall.drift) },
          rotate: fall.spin ? { start: 0, end: fall.spin * (Math.random() < 0.5 ? -1 : 1) * 6 } : 0,
          scale: { min: U(fall.size[0]), max: U(fall.size[1]) }, alpha: 0.85, advance: 16000,
          deathZone: { type: 'onLeave', source: zone },
        });
        out.push(em);
      }
      M.seasonInfo.falling = fall.keys.length;
    }
    // the still decoration on the rim
    if (season === 'winter') {
      out.push(scene.add.image(x0 + pw / 2, y0 - U(6), snowCap(pw)).setOrigin(0.5, 0));
      M.seasonInfo.decor = 1;
    } else {
      const key = 'ss-c-' + season, s = U(90) / 180;
      out.push(scene.add.image(x0 - U(8), y0 - U(10), key).setOrigin(0, 0).setScale(s));
      out.push(scene.add.image(x0 + pw + U(8), y0 - U(10), key).setOrigin(0, 0).setScale(-s, s));
      M.seasonInfo.decor = 2;
    }
    return out;
  }

  // the moving background of a title screen: the game's color as a soft glow, slow light rays and floating sparkles
  // (Calm motion: the same picture, standing still, without the sparkles)
  function backdrop(screen, W, H) {
    const c = num(screen.bg || '#4cc9f0');
    const key = 'bd' + c.toString(16);
    if (!scene.textures.exists(key)) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 128;
      const x = cv.getContext('2d'), g = x.createRadialGradient(64, 46, 4, 64, 64, 92);
      g.addColorStop(0, css(lighter(c, 0.5))); g.addColorStop(0.55, css(c)); g.addColorStop(1, css(darker(c, 0.28)));
      x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      scene.textures.addCanvas(key, cv);
    }
    const out = [scene.add.image(W / 2, H / 2, key).setDisplaySize(W, H)];
    sparkTex();
    const rays = scene.add.image(W / 2, H / 2, 'mn-rays').setDisplaySize(Math.max(W, H) * 1.6, Math.max(W, H) * 1.6).setAlpha(screen.raysAlpha || 0.8);
    out.push(rays);
    if (!calm()) scene.tweens.add({ targets: rays, angle: 360, duration: 90000, repeat: -1 });
    if (!calm() && !slow()) {
      const pc = scene.add.particles(0, 0, 'mn-dot', {
        x: { min: 0, max: W }, y: H + U(30), lifespan: 14000, frequency: 520, quantity: 1,
        speedY: { min: -U(28), max: -U(60) }, speedX: { min: -U(8), max: U(8) },
        scale: { min: U(0.25), max: U(0.9) }, alpha: { start: 0.75, end: 0 }, advance: 12000,
      });
      const sp = scene.add.particles(0, 0, 'mn-spark', {
        x: { min: 0, max: W }, y: { min: 0, max: H }, lifespan: 2200, frequency: 650, quantity: 1,
        scale: { onEmit: () => 0, onUpdate: (pt, key, t) => Math.sin(t * Math.PI) * U(0.45) }, rotate: { min: -40, max: 40 }, alpha: 0.95,
      });
      out.push(pc, sp);
    }
    return out;
  }

  // ---- Logos (Nov 23) ----
  // Arcade.logo() makes an SVG for the HTML menus and remembers its pieces (Arcade.logo.spec): the name, colors,
  // and a round badge picture. Here every piece is drawn on its own so it can move:
  //   * a starburst behind the badge that turns slowly        * the badge, which drops in and bobs
  //   * the name in chunky 3D letters along a gentle arch (painted letter by letter on a hidden canvas,
  //     with a color blend, a black outline, a darker 3D side and a shiny edge), which pops in and gets a
  //     shine sweeping across it now and then             * twinkles around it
  // Everything is measured in the old SVG's 800 x 560 frame, so it fills exactly the same spot.
  const logoSpec = (svg) => (window.Arcade && Arcade.logo && Arcade.logo.spec ? Arcade.logo.spec(svg) : null);
  // how wide a title screen's logo is, in canvas pixels (drawTitle uses this, and build() loads the badge that size)
  function logoRoom() {
    const bw = wide ? BOARD[0] : BOARD_UP[0], bh = wide ? BOARD[1] : boardUpH();
    return wide ? Math.min(U(bw * 0.5), U(bh * 0.85)) : Math.min(U(bw * 0.92), U(bh * 0.42));
  }
  const LFONT = (px) => `${px}px 'Lilita One', 'Arial Rounded MT Bold', 'Arial Black', sans-serif`;
  // the starburst, painted once per logo size
  function burstTex(spec, f) {
    const key = 'burst' + spec.c1 + spec.c2 + '_' + Math.round(f * 1000);
    if (scene.textures.exists(key)) return key;
    const R1 = 205, R2 = 160, N = 18, px = Math.ceil((R1 * 2 + 16) * f);
    const cv = document.createElement('canvas'); cv.width = cv.height = px;
    const c = cv.getContext('2d'); c.setTransform(f, 0, 0, f, px / 2, px / 2);
    c.beginPath();
    for (let i = 0; i < N * 2; i++) { const a = Math.PI * i / N, r = i % 2 ? R2 : R1; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    c.closePath();
    const g = c.createRadialGradient(0, 0, 0, 0, 0, R1);
    g.addColorStop(0, spec.burstIn); g.addColorStop(1, spec.c2);
    c.globalAlpha = 0.95; c.fillStyle = g; c.fill();
    c.globalAlpha = 1; c.lineJoin = 'round'; c.lineWidth = 6; c.strokeStyle = '#2b2b2b'; c.stroke();
    scene.textures.addCanvas(key, cv);
    return key;
  }
  // the name (+ the ribbon "tag"), painted once per logo size: the frame from y 200 to 590
  const TOP = 200, BOT = 590;
  function titleTex(spec, f) {
    const key = 'ltitle' + hash(spec.l1 + '|' + spec.l2 + '|' + spec.tag + spec.c1 + spec.c2) + '_' + Math.round(f * 1000);
    if (scene.textures.exists(key)) return key;
    const cv = document.createElement('canvas'); cv.width = Math.ceil(800 * f); cv.height = Math.ceil((BOT - TOP) * f);
    const c = cv.getContext('2d'); c.setTransform(f, 0, 0, f, 0, -TOP * f);
    const lines = spec.l2 ? [[spec.l1, 368, 16], [spec.l2, 498, 12]] : [[spec.l1, 440, 18]];
    for (const [text, y, bend] of lines) paintLine(c, text, y, bend, spec);
    if (spec.tag) {                                              // a red ribbon with a word on it (Bubble School: ABC 123)
      c.save(); c.translate(400, spec.l2 ? 540 : 520);
      c.beginPath(); c.moveTo(-150, -26); c.lineTo(150, -26); c.lineTo(130, 0); c.lineTo(150, 26); c.lineTo(-150, 26); c.lineTo(-130, 0); c.closePath();
      c.fillStyle = '#ef476f'; c.fill(); c.lineJoin = 'round'; c.lineWidth = 6; c.strokeStyle = '#2b2b2b'; c.stroke();
      c.font = LFONT(34); c.textAlign = 'center'; c.lineWidth = 7; c.strokeText(spec.tag, 0, 12); c.fillStyle = '#fff'; c.fillText(spec.tag, 0, 12);
      c.restore();
    }
    scene.textures.addCanvas(key, cv);
    return key;
  }
  // one line of 3D letters along an arch (the same curve as the SVG logo: from x 20 to 780, middle `bend` higher)
  function paintLine(c, text, y, bend, spec) {
    const chars = [...text], size = Math.min(150, Math.round(1250 / Math.max(4, chars.length))), gap = 3;
    c.font = LFONT(size); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
    const ws = chars.map(ch => c.measureText(ch).width);
    let x = 400 - (ws.reduce((a, b) => a + b, 0) + gap * (chars.length - 1)) / 2;
    const L = chars.map((ch, i) => {
      const mid = x + ws[i] / 2, t = (mid - 20) / 760;          // (this curve's x goes straight along with t)
      const yy = (1 - t) * (1 - t) * (y + bend) + 2 * t * (1 - t) * (y - bend) + t * t * (y + bend);
      const slope = (2 * (1 - t) * (-2 * bend) + 2 * t * (2 * bend)) / 760;
      x += ws[i] + gap;
      return { ch, x: mid, y: yy, a: Math.atan(slope) };
    });
    // layer by layer over ALL the letters, so no letter's outline is painted over its neighbor's face
    const each = (fn) => { for (const l of L) { c.save(); c.translate(l.x, l.y); c.rotate(l.a); fn(l); c.restore(); } };
    // (Dec 18, launch build) a dash is a thin bar, thinner than the letters' 3D edge, so its edge showed as a second
    // bar under it and "Putt-Putt" read "Putt=Putt". A dash is drawn as a chunky rounded bar instead, as tall as a stroke
    // of the letters, so its 3D edge sits under it like everyone else's.
    const dash = (ch) => ch === '-' || ch === '\u2010' || ch === '\u2013';
    const shape = (l) => { const w = ws[L.indexOf(l)] * 0.92, h = size * 0.24; c.beginPath(); c.roundRect(-w / 2, -size * 0.31 - h / 2, w, h, h * 0.42); };
    const S = (l) => { if (dash(l.ch)) { shape(l); c.stroke(); } else c.strokeText(l.ch, 0, 0); };
    const F = (l) => { if (dash(l.ch)) { shape(l); c.fill(); } else c.fillText(l.ch, 0, 0); };
    each(l => { c.translate(0, 14); c.lineWidth = 26; c.strokeStyle = '#2b2b2b'; c.fillStyle = '#2b2b2b'; S(l); F(l); });
    for (let k = 12; k > 0; k -= 2) each(l => { c.translate(0, k); c.lineWidth = 14; c.strokeStyle = '#2b2b2b'; S(l); c.fillStyle = spec.deep; F(l); });
    const g = c.createLinearGradient(0, -size * 0.75, 0, 0);
    g.addColorStop(0, spec.light); g.addColorStop(0.45, spec.c1); g.addColorStop(1, spec.c2);
    each(l => { c.lineWidth = 12; c.strokeStyle = '#2b2b2b'; S(l); c.fillStyle = g; F(l); });
    each(l => { c.translate(-2, -4); c.globalAlpha = 0.7; c.lineWidth = 3; c.strokeStyle = '#ffffff'; S(l); });
  }
  // the whole logo as moving pieces, centered on (cx, cy), `room` canvas pixels wide
  function drawLogo(spec, cx, cy, room, popIn) {
    const f = room / 800, P = (x, y) => [cx + (x - 400) * f, cy + (y - 280) * f];
    const out = [];
    const burst = scene.add.image(...P(400, 168), burstTex(spec, f));
    const badgeKey = keyOf(spec.badge, Math.round(room * 300 / 800) / k);
    const badge = scene.textures.exists(badgeKey) ? scene.add.image(...P(400, 168), badgeKey) : scene.add.circle(...P(400, 168), 134 * f, 0xffffff);
    badge.setDisplaySize(300 * f, 300 * f);
    const title = scene.add.image(...P(400, (TOP + BOT) / 2), titleTex(spec, f));
    const twinkles = [[150, 120, 1.2], [660, 80, 1.4], [690, 250, 1], [110, 290, 0.9]].map(([x, y, sc]) => {
      const t = scene.add.image(...P(x, y), 'mn-spark'); t.setScale(32 * sc * f / 64 * 1.3); t.base = t.scale; return t;
    });
    out.push(burst, badge, title, ...twinkles);
    // the shine that sweeps across the name, and a soft glow round the badge (WebGL only)
    if (fxOK() && !calm()) {
      if (title.preFX) title.preFX.addShine(0.45, 0.25, 4);
      if (badge.preFX) badge.preFX.addGlow(0xffffff, 3, 0, false, 0.1, 12);
    }
    if (calm()) return out;
    scene.tweens.add({ targets: burst, angle: 360, duration: 24000, repeat: -1 });
    const by = badge.y;
    scene.tweens.add({ targets: badge, y: by - 6 * f * 1.6, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: popIn ? 900 : 0 });
    twinkles.forEach((t, i) => scene.tweens.add({ targets: t, scale: t.base * 1.35, angle: 25, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: i * 400 }));
    if (popIn) {                                                 // the pieces arrive one after the other
      const bs = burst.scale, ts = title.scale;
      burst.setScale(0); scene.tweens.add({ targets: burst, scale: bs, duration: 500, ease: 'Back.easeOut' });
      badge.y = by - 200 * f; badge.setAlpha(0);
      scene.tweens.add({ targets: badge, y: by, alpha: 1, duration: 650, delay: 120, ease: 'Bounce.easeOut' });
      title.setScale(ts * 0.4).setAlpha(0);
      scene.tweens.add({ targets: title, scale: ts, alpha: 1, duration: 650, delay: 320, ease: 'Back.easeOut', easeParams: [2.2] });
      for (const t of twinkles) { t.setScale(0); }
      twinkles.forEach((t, i) => scene.tweens.add({ targets: t, scale: t.base, duration: 300, delay: 700 + i * 120, ease: 'Back.easeOut' }));
    }
    return out;
  }
  // the logo as ONE still picture (it sits in a list that scrolls, like the hub's small logo), `px` wide
  const STILL_TOP = 44;
  function logoStill(spec, px) {
    const key = 'lstill2' + hash(spec.badge.slice(0, 400) + spec.l1 + spec.l2) + '_' + Math.round(px);
    if (scene.textures.exists(key)) return key;
    // (Dec 17) STILL_TOP units of room above the old 800 x 560 frame: the starburst's top points reach above it and
    //  were cut off flat)
    const f = px / 800, top = STILL_TOP * f, cv = document.createElement('canvas'); cv.width = Math.ceil(px); cv.height = Math.ceil(px * 0.7 + top);
    const c = cv.getContext('2d');
    const src = (k2) => scene.textures.exists(k2) ? scene.textures.get(k2).getSourceImage() : null;
    const b = src(burstTex(spec, f)); if (b) c.drawImage(b, 400 * f - b.width / 2, top + 168 * f - b.height / 2);
    const bd = src(keyOf(spec.badge, Math.round(px * 300 / 800) / k)); if (bd) c.drawImage(bd, 250 * f, top + 18 * f, 300 * f, 300 * f);
    const t = src(titleTex(spec, f)); if (t) c.drawImage(t, 0, top + TOP * f);
    scene.textures.addCanvas(key, cv);
    return key;
  }

  // Was this tap really on the menu? Phaser also hears taps on things lying on top of the canvas (the
  // Parent corner's "All done" wall, the hub's player editor, Nov 21): those must not press what's underneath.
  const onCanvas = (p) => !p || !p.event || !p.event.target || p.event.target === game.canvas;
  // ---- Hold to hear (Nov 27, 20-point plan #2) ----
  // Pre-readers can find things by themselves: keep a finger on any menu button for a moment (M.hearMs) and it
  // says its name out loud with the device's own voice. Letting go after that does NOT press the button, so a
  // child can listen first and then tap. On by default; a grown-up can switch it off in the Parent corner
  // (This device -> Hold to hear). Nothing is said while all sound is muted.
  M.hearMs = 650;
  M.heard = [];                 // (tests: everything said so far)
  // words for buttons that have no word of their own (picture-only buttons, found by their attr)
  const SAY = {
    who: 'Who is playing?', daily: 'Daily surprise', book: 'Sticker book', house: 'My house', juke: 'Jukebox',
    music: 'Music on or off', age: 'Little kid or big kid', thumb: 'One thumb or two thumbs', hearts: 'Pick favorite games',
    edit: 'Change a player', close: 'Close', back: 'Back', home: 'Home', arcade: 'Back to the arcade', ok: 'OK',
    start: 'Play', tapstart: 'Play', play: 'Play', next: 'Next', prev: 'Back', again: 'Try again', retry: 'Try again',
    levels: 'Levels', help: 'How to play', showme: 'Show me', pause: 'Pause', resume: 'Keep playing', remove: 'Throw away',
    hang: 'Hang it on the wall', diff: 'Easy or hard', make: 'Make a maze', stop: 'Stop', dice: 'Surprise me',
    mascot: 'Bop', looks: 'Looks', wear: 'Wear it', friends: 'Friends', grownups: 'Grown-ups', steer: 'Screen steering',
    'tab-animals': 'Animals', 'tab-fruit': 'Fruit and veggies', 'tab-things': 'Things', 'tab-gallery': 'My pictures',
    'buddy-mix': 'Take turns',
  };
  // the name a thing says: its own `say`, its word, its name, then the table above (attr, then its first part);
  // then the rest of the attr as words ('buddy-cat' -> 'cat'). Locked things add "Not yet!".
  function spoken(it) {
    if (it.say === '') return '';
    const a = String(it.attr || '');
    let w = it.say || it.label || it.name || SAY[a] || SAY[a.split('-')[0]] || '';
    if (!w && /-[a-z]{3,}$/i.test(a)) w = a.replace(/^[^-]*-/, '').replace(/[-_]/g, ' ');
    w = String(w).replace(/<[^>]*>/g, '').trim();
    if (/^[a-z]+(-[a-z0-9]+)+$/.test(w)) w = w.split('-').reverse().join(' ');   // (an id like 'bed-red' -> 'red bed')
    if (w && it.locked) w += '. Not yet!';
    return w;
  }
  const hearOn = () => { try { return !(window.Arcade && Arcade.parent && Arcade.parent.hearOn) || Arcade.parent.hearOn(); } catch (e) { return true; } };
  M.say = (text) => {
    M.heard.push(text);
    try {
      const st = window.Arcade && Arcade.store && Arcade.store.settings ? Arcade.store.settings() : {};
      if (st.muted || !window.speechSynthesis) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 0.95; u.pitch = 1.15;                     // (the same friendly voice as the Daily Surprise)
      if (window.ArcadeVoice && ArcadeVoice.dress) ArcadeVoice.dress(u);   // (Dec 17: the how-to's warm voice, arcade/voice.js)
      speechSynthesis.speak(u);
    } catch (e) { /* no voice on this device: that's fine */ }
  };
  M.spoken = spoken;
  // (Nov 27, a later run) a little speech bubble with a speaker pops up on the button while it talks, so a child
  // can SEE which button is speaking. It floats up and fades after a second (Calm motion: it just appears + fades).
  const SPEAK_PIC = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 52"><path d="M10 4 H50 Q57 4 57 11 V31 Q57 38 50 38 H28 L16 49 L18 38 H10 Q3 38 3 31 V11 Q3 4 10 4 Z" fill="#ffffff" stroke="#2b2b2b" stroke-width="4" stroke-linejoin="round"/>' +
    '<path d="M15 17 H21 L28 11 V31 L21 25 H15 Z" fill="#ffd166" stroke="#2b2b2b" stroke-width="3" stroke-linejoin="round"/><path d="M33 15 Q37 21 33 27 M38 11 Q45 21 38 31" fill="none" stroke="#2b2b2b" stroke-width="3" stroke-linecap="round"/></svg>';
  M.bubbles = 0;                // (tests: how many bubbles have popped up)
  function speakBubble(obj) {
    if (!obj || !obj.active || !scene.textures.exists(keyOf(SPEAK_PIC, 54))) return;
    const b = obj.getBounds();
    const p = pic(SPEAK_PIC, 54);
    p.setPosition(Math.min(b.right - U(6), game.scale.width - U(30)), Math.max(b.top + U(4), U(28)));
    p.setDepth(1000); M.bubbles++;
    busy(1600);
    // (the fade waits with setTimeout: a tween's own `delay` ran short in the menu's paced loop)
    const fade = () => { if (p.active) scene.tweens.add({ targets: p, y: p.y - (calm() ? 0 : U(10)), alpha: 0, duration: 350, onComplete: () => p.destroy() }); };
    setTimeout(() => { busy(500); fade(); }, 1100);
    if (calm()) return;
    const s = p.scale; p.setScale(s * 0.3);
    scene.tweens.add({ targets: p, scale: s, duration: 260, ease: 'Back.easeOut' });
  }

  // make something tappable. The thing never changes size: its inside squishes (Nov 20).
  function tappable(obj, it, inside, bg) {
    const press = () => {
      if (bg && bg.setFillStyle && !it.dim) bg.setAlpha(0.85);
      scene.tweens.add({ targets: inside, scale: '*=0.9', duration: 70 });
    };
    const release = () => {
      if (bg && bg.setFillStyle && !it.dim) bg.setAlpha(1);
      for (const o of inside) { scene.tweens.killTweensOf(o); scene.tweens.add(calm() ? { targets: o, scale: o.baseScale || 1, duration: 90 } : { targets: o, scale: o.baseScale || 1, duration: 380, ease: 'Elastic.easeOut', easeParams: [1.1, 0.4] }); }
    };
    for (const o of inside) o.baseScale = o.scale;
    obj.setInteractive({ useHandCursor: true });
    let downAt = null;
    // it.hold = ms: a HOLD button (the Parent corner's door, Nov 21). A tap does nothing; the button fills up
    // with green while the finger stays down, and only when it's full does onTap run. Lifting early = start again.
    let holdTw = null;
    const startColor = bg && bg.fillColor != null ? bg.fillColor : 0xffffff;
    const mix = (a, b, t) => { const c = (s) => Math.round(((a >> s) & 255) + ((((b >> s) & 255) - ((a >> s) & 255)) * t)); return (c(16) << 16) | (c(8) << 8) | c(0); };
    const stopHold = () => { if (holdTw) { holdTw.stop(); holdTw = null; } if (bg && bg.setFillStyle && bg.active) bg.setFillStyle(startColor); M.holding = 0; };
    const startHold = () => {
      const prog = { v: 0 };
      holdTw = scene.tweens.add({ targets: prog, v: 1, duration: it.hold, ease: 'Linear',
        onUpdate: () => { M.holding = prog.v; if (bg && bg.setFillStyle && bg.active) bg.setFillStyle(mix(startColor, 0x06d6a0, prog.v)); },
        onComplete: () => { holdTw = null; downAt = null; stopHold(); release(); if (it.onTap) it.onTap(obj); } });
    };
    // hold to hear: after M.hearMs with the finger still in place, say the name; the lift that follows doesn't tap
    let hearT = null, spoke = false;
    const stopHear = () => { if (hearT) { clearTimeout(hearT); hearT = null; } };
    const startHear = (p) => {
      stopHear(); spoke = false;
      if (it.hold || !hearOn()) return;
      hearT = setTimeout(() => {
        hearT = null;
        if (!downAt || !obj.active || Math.hypot(p.x - downAt.x, p.y - downAt.y) > U(14)) return;   // (moved: scrolling)
        const w = spoken(it);
        if (!w) return;
        spoke = true; busy(600);
        release();                                       // (springs back: "I heard you")
        for (const o of inside) scene.tweens.add({ targets: o, scale: (o.baseScale || 1) * 1.08, duration: 160, yoyo: true, delay: 60 });
        M.say(w); speakBubble(obj);
      }, M.hearMs);
    };
    obj.on('pointerdown', (p) => { if (!onCanvas(p)) return; downAt = { x: p.x, y: p.y }; press(); if (it.hold) startHold(); startHear(p); });
    obj.on('pointerout', () => { stopHear(); if (downAt) { downAt = null; if (!spoke) release(); } if (it.hold) stopHold(); });
    obj.once('destroy', stopHear);
    obj.on('pointerup', (p) => {
      stopHear();
      if (it.hold) { stopHold(); if (downAt) { downAt = null; release(); } return; }   // (let go too soon: nothing happens)
      if (spoke) { spoke = false; downAt = null; return; }                              // (it was a "hold to hear")
      if (!downAt) return;
      if (!onCanvas(p)) { downAt = null; release(); return; }
      const moved = Math.hypot(p.x - downAt.x, p.y - downAt.y) > U(14);   // (a drag to scroll is not a tap)
      downAt = null; release();
      if (!moved && it.onTap) it.onTap(obj);
    });
    hits.push({ obj, it });
  }

  // a tile: picture, name, little pictures/words under it, a padlock when locked
  function tile(it, w, h) {
    if (it.logo) return logoTile(it, w, h);
    const s = scene.rexUI.add.sizer({ width: U(w), height: U(h), orientation: 'y', space: { top: U(8), bottom: U(8), left: U(6), right: U(6), item: U(4) } });
    // (it.color: a tile of its own color, like a sticker you don't have yet on its book page)
    const fillC = it.picked ? 0xffd166 : it.color != null ? num(it.color) : it.locked ? 0xe8e2d4 : 0xffffff;
    const bg = gloss(s, w, h, fillC, { r: 22, shine: it.locked ? 0.3 : 0.5 })[1];   // (Nov 23: shiny, with a shadow)
    const inside = [];
    // (a tile without a name, like a paint swatch or a goal picture: the picture gets the room)
    const tall = it.name ? 0.5 : it.fill ? 0.86 : 0.62;            // (it.fill: a picture that IS the tile, like the maze map's stones)
    const alone = !it.name && !(it.meta || []).length && !it.locked;     // (just a picture: it sits in the middle, Nov 21)
    if (alone) s.addSpace();
    if (it.pic || it.img) { const p = pic(it.pic, 130, it.img); const sc = Math.min(U(w - 20) / p.width, U(h * tall) / p.height); p.setScale(sc); if (it.locked) p.setAlpha(0.45); s.add(p, { align: 'center' }); inside.push(p); }
    if (alone) s.addSpace();
    if (it.name) { const nm = text(it.name, 18, { color: '#2b2b2b', stroke: false, body: true, wrap: w - 16 }); s.add(nm, { align: 'center' }); inside.push(nm); }
    if ((it.meta || []).length) {
      const row = scene.rexUI.add.sizer({ orientation: 'x', space: { item: U(3) } });
      for (const m of it.meta) {
        const o = m.svg || m.img ? pic(m.svg, 26, m.img) : text(m.text, 14, { color: '#2b2b2b', stroke: false, body: true, wrap: it.meta.length === 1 ? w - 16 : undefined });   // (a lone line of words wraps: RC's Item Book)
        row.add(o, { align: 'center' });
      }
      s.add(row, { align: 'center' }); inside.push(row);
    }
    if (it.locked && M.lockIcon) { const l = pic(M.lockIcon, 34); s.add(l, { align: 'center' }); }
    tappable(s, it, inside, bg);
    // it.badge = a picture sitting on the tile's top-right corner, bouncing (the hub's Daily Surprise present, Nov 21).
    // (pinned: it moves + scrolls with the tile but isn't laid out inside it)
    if (it.badge) {
      const bd = pic(it.badge, 50);
      const sm = w < 110;                                           // (a small tile, like the Looks screen's: a smaller badge, right in the corner)
      if (sm) bd.setScale(bd.scale * 0.62);
      const bx = U(w / 2 - (sm ? 14 : 26)), by = U(-h / 2 + (sm ? 14 : 28));   // (inside the corner: the next tile can't cover it)
      bd.setPosition(bx, by);
      s.pin(bd);
      const hop = { v: 0 };
      if (!calm()) scene.tweens.add({ targets: hop, v: 1, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
        onUpdate: () => { if (bd.active && s.setChildLocalPosition) s.setChildLocalPosition(bd, bx, by - U(7) * hop.v); } });
    }
    return s;
  }
  // A game's logo on the hub (Nov 23, Keith: "work on the logos, I don't think we need titles under them"):
  // no tile behind it, the picture IS the button (a shiny app icon, iconPic() in index.html), like a phone's home
  // screen; the stars / medals sit under it on a little white pill. Picked (a hearted game while picking hearts) =
  // a yellow glow behind the icon. it.badge (today's surprise present) bounces on its corner like on any tile.
  let bareTiles = false;                 // (a row of logo tiles where none has stars yet: see the 'tiles' row)
  function logoTile(it, w, h) {
    const s = scene.rexUI.add.sizer({ width: U(w), height: U(h), orientation: 'y', space: { top: U(2), bottom: U(4), item: U(5) } });
    const bg = scene.add.rectangle(0, 0, 10, 10, 0xffffff, 0);           // (invisible: just something to hold the tile's size)
    s.addBackground(bg);
    const d = Math.min(w - 4, h - (bareTiles ? 8 : 44));                  // the icon: as big as the room above the stars allows
    if (it.picked) {
      const glow = scene.add.image(0, 0, ballTex(0xffd166, U(d + 14), U(5)));
      s.addBackground(glow, { top: U(-5), bottom: U(h - d - 9), left: U((w - d - 14) / 2), right: U((w - d - 14) / 2) });
    }
    const p = pic(it.pic, 200);
    p.setScale(Math.min(U(d) / p.width, U(d) / p.height));
    s.add(p, { align: 'center' });
    const inside = [p];
    const meta = it.meta || [];
    if (meta.length) {
      const row = scene.rexUI.add.sizer({ orientation: 'x', space: { left: U(10), right: U(10), top: U(2), bottom: U(2), item: U(3) } });
      const bits = meta.map(m => m.svg ? pic(m.svg, 26) : text(m.text, 15, { color: '#2b2b2b', stroke: false, body: true }));
      for (const b of bits) row.add(b, { align: 'center' });
      gloss(row, 40, 32, 0xffffff, { r: 'pill', line: 3, depth: 3, shine: 0.35 });
      for (const b of bits) scene.children.bringToTop(b);              // (the pill was made after them: put them back on top)
      s.add(row, { align: 'center' });
      inside.push(row);
    } else s.addSpace();
    tappable(s, it, inside, null);
    if (it.preview) previewAdd(p, it);                                  // (the tiny moving preview, see "Tile previews")
    if (it.badge) {
      const bd = pic(it.badge, 50);
      const bx = U(w / 2 - 24), by = U(-h / 2 + 22);
      bd.setPosition(bx, by);
      s.pin(bd);
      const hop = { v: 0 };
      if (!calm()) scene.tweens.add({ targets: hop, v: 1, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
        onUpdate: () => { if (bd.active && s.setChildLocalPosition) s.setChildLocalPosition(bd, bx, by - U(7) * hop.v); } });
    }
    return s;
  }
  // ---- Tile previews (Nov 25, plan point 10, part 3) ----
  // A hub logo tile with `preview` (Arcade.previews.build() in arcade/previews.js + `over` = the icon's shine and rim)
  // can play a tiny moving preview of its game: a few parts of its picture move for 2-3 seconds (the golf ball rolls
  // into the hole, the car drives off and back...) and end where they started. Only ONE tile plays at a time, in
  // turn, with a rest in between, and only tiles you can see. The moving picture is painted on a small canvas of its
  // own (clipped to the icon's rounded corners, the shine on top) that stands in for the icon while it plays.
  // None in Calm motion, lite drawing, while the menu naps, while a finger is down, or on a hidden page.
  // It doesn't make the menu "busy": it moves at the menu's resting 30 pictures a second.
  // Its pictures are loaded only when its turn comes, so the hub opens as fast as before.
  M.previewInfo = { played: 0, now: null, last: null, order: [], frames: 0 };
  M.previewGap = 1500;                                       // (ms of rest between two previews)
  M.previewFirst = 2600;                                     // (ms before the first one: Bop says hello first)
  let pvTiles = [], pvLast = null, pvTimer = null;
  function previewAdd(p, it) {
    if (!pvTiles.length && !calm()) pvTimer = later(M.previewFirst, previewNext);   // (Calm motion: no timer at all)
    pvTiles.push({ p, it, id: it.preview.id, key: p.texture && p.texture.key });
    M.previewInfo.order = pvTiles.map(o => o.id);
  }
  // a timer that dies with the screen (the menu's paced loop gives scene.time no time: tweens instead)
  function later(ms, fn) { return scene.tweens.addCounter({ from: 0, to: 1, duration: ms, onComplete: fn }); }
  function previewShown(o) {
    if (!o.p.active || !o.p.visible) return false;
    const b = o.p.getBounds();
    let ok = b.centerY >= 0 && b.centerY <= game.scale.height;
    if (M.scroller && M.scroller.active) { const v = M.scroller.getBounds(); ok = ok && b.centerY >= v.top && b.centerY <= v.bottom; }
    return ok;
  }
  function previewNext() {
    pvTimer = null;
    const tiles = pvTiles.filter(o => o.p.active);
    if (!M.isOpen || !tiles.length || calm()) return;
    if (slow() || M.napping || fingers > 0 || document.hidden) { pvTimer = later(M.previewGap, previewNext); return; }
    const start = tiles.findIndex(o => o.id === pvLast);
    let pick = null;
    for (let i = 1; i <= tiles.length && !pick; i++) { const o = tiles[(start + i) % tiles.length]; if (previewShown(o)) pick = o; }
    if (!pick) { pvTimer = later(M.previewGap, previewNext); return; }
    pvLast = pick.id;
    previewPlay(pick).then(() => { if (pick.p.active) pvTimer = later(M.previewGap, previewNext); });
  }
  async function previewPlay(o) {
    const pv = o.it.preview, my = buildNo;
    const src = o.p.texture.getSourceImage(), W = src.width, H = src.height;
    const keys = await Promise.all([pv.under, pv.over].concat(pv.parts.map(pp => pp.svg)).map(svg => loadPic(svg, W)));
    if (my !== buildNo || !o.p.active || keys.some(k => !k)) return;
    const img = (k) => scene.textures.get(k).getSourceImage();
    const under = img(keys[0]), over = img(keys[1]), parts = pv.parts.map((pp, i) => ({ pp, im: img(keys[2 + i]) }));
    const ck = 'pv-' + pv.id + '-' + W;
    const tex = scene.textures.exists(ck) ? scene.textures.get(ck) : scene.textures.createCanvas(ck, W, H);
    const ctx = tex.getContext();
    const draw = (t) => { paintPreview(ctx, W, H, under, over, parts, t); tex.refresh(); M.previewInfo.frames++; };
    draw(0);
    o.p.setTexture(ck);
    M.previewInfo.now = pv.id;
    await new Promise((res) => {
      scene.tweens.addCounter({ from: 0, to: 1, duration: pv.dur || 2600,
        onUpdate: (tw) => { if (o.p.active) draw(tw.getValue()); },
        onComplete: res, onStop: res });
      // (a screen redrawn meanwhile kills the tween without onComplete: the tile is gone too, so just let go)
      const watch = () => { if (my !== buildNo || !o.p.active) res(); else later(500, watch); };
      later(500, watch);
    });
    if (o.p.active) o.p.setTexture(o.key);                   // (back to the icon itself)
    M.previewInfo.now = null; M.previewInfo.last = pv.id; M.previewInfo.played++;
  }
  // one picture of a preview at time t (0 -> 1): what's left of the badge, the moving parts, the icon's shine + rim
  // (also used by tools/preview_tiles.py to show each preview as a strip of pictures)
  function paintPreview(ctx, W, H, under, over, parts, t) {
    const f = W / 240;
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    roundPath(ctx, 6 * f, 6 * f, 228 * f, 228 * f, 50 * f); ctx.clip();      // (the icon's rounded corners, like iconPic)
    ctx.drawImage(under, 0, 0, W, H);
    for (const { pp, im } of parts) {
      const q = Arcade.previews.pose(pp, t);
      if (q.a <= 0) continue;
      const [px, py] = pp.pivot;
      ctx.save();
      ctx.globalAlpha = q.a;
      ctx.translate((px + q.x) * f, (py + q.y) * f); ctx.rotate(q.r); ctx.scale(q.sx, q.sy); ctx.translate(-px * f, -py * f);
      ctx.drawImage(im, 0, 0, W, H);
      ctx.restore();
    }
    ctx.restore();
    ctx.drawImage(over, 0, 0, W, H);                         // (the shine + the rim on top of everything)
  }
  M.paintPreview = paintPreview;
  function roundPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  M.previewTiles = () => pvTiles.filter(o => o.p.active).map(o => ({ id: o.id, shown: previewShown(o), playing: o.p.texture && o.p.texture.key !== o.key }));

  // ---- The mascot (Nov 25, plan point 10, part 1) ----
  // { t: 'mascot', logo, size, parts (= Arcade.mascot), bubble, hello, attr, label, onTap }
  // The hub's top row: the small logo with Bop next to it (arcade/mascot.js draws his pieces). Bop is built
  // from separate pictures pinned in one box so they can move. He POINTS at a speech bubble with a picture in it (the
  // hub: today's surprise present); when the hub first opens (`hello`) he hops and waves before that. Tapping Bop or
  // the bubble = onTap (the hub opens the surprise screen) and he laughs and waves. Calm motion: he just stands there,
  // pointing. Nothing here makes the menu "busy": he moves at the menu's resting 30 pictures a second.
  // Everything is worked out in the drawing's own units (the body is 200 x 220): f = board units per unit.
  // (Dec 16, visual plan "Bop looks at the tile you touch") A finger or the mouse anywhere on the hub (or the keyboard
  // ring moving to a tile) and his eyes slide a few units toward it, then drift back to the middle when nothing has
  // happened for a moment. Calm motion: still.
  // (Dec 19, visual plan "Bop on the Animator") His moves are lists of numbers on arcade/motion.js's Animator, like the
  // heroes in the games: poses blend into each other, he breathes, squashes when he lands, his antenna whips behind him,
  // he blinks and looks about, and every few seconds he does something by himself (BOP_IDLE). The numbers:
  //   hop = how far off the ground, sq = squash (+ = flatter and wider, - = taller), tilt = leaning (degrees, round his
  //   feet), l / r = the arms (degrees; bigger l = higher, smaller r = higher), fl / fr = a foot lifted, ant = the antenna
  //   pushed over, ooh = the surprised mouth (over 0.5), shut = laughing eyes (over 0.5), lx / ly = where he looks by himself
  const BOP_CLIPS = {
    stand: (t) => ({ hop: 0, sq: Math.sin(t * 2.4) * 0.014, tilt: 0, l: -35, r: 35 }),
    // (called 'idle' because that's the one the Animator adds little moves of its own to: standing there, pointing)
    idle: (t) => ({ hop: 0, sq: Math.sin(t * 2.4) * 0.016, tilt: Math.sin(t * 1.2) * 1.3, l: -35 + Math.sin(t * 2.4) * 3, r: -14 + Math.sin(t * 3.5) * 3 }),
  };
  const hill = (p) => Math.sin(Math.PI * Math.max(0, Math.min(1, p)));
  // one hop of `h` units: crouch, up and stretched, down, squashed, up straight again (p = 0..1)
  const hopPose = (p, h) => p < 0.22 ? { hop: 0, sq: 0.1 * hill(p / 0.44) } :
    p < 0.7 ? { hop: h * hill((p - 0.22) / 0.48), sq: 0.1 - 0.16 * hill((p - 0.22) / 0.48) } : { hop: 0, sq: 0.1 * (1 - (p - 0.7) / 0.3) * Math.cos((p - 0.7) * 14) };
  const waveArm = (t, speed) => 65 + 14 * Math.sin(t * speed);
  const BOP_SHOTS = {
    hop: { secs: 0.6, in: 0.05, pose: (p) => Object.assign(hopPose(p, 16), { l: -35 + 60 * hill(p), r: 35 - 50 * hill(p) }) },
    hi: { secs: 1.5, in: 0.2, out: 0.25, pose: (p, t) => ({ l: waveArm(t, 17), tilt: 5 + 1.5 * Math.sin(t * 8.5) }) },
    tap: { secs: 1.3, in: 0.16, out: 0.25, pose: (p, t) => Object.assign(hopPose(Math.min(1, t / 0.5), 14), { l: waveArm(t, 19), shut: 1, tilt: 3 * Math.sin(t * 12) }) },
    wave: { secs: 1.3, in: 0.22, out: 0.28, pose: (p, t) => ({ l: waveArm(t, 16), tilt: 4 }) },
    // a little dance from foot to foot
    dance: { secs: 2.4, in: 0.2, out: 0.3, pose: (p, t) => { const s = Math.sin(t * 7.85); return { tilt: 7 * s, l: -5 + 35 * s, r: 5 + 35 * s, fl: 9 * Math.max(0, s), fr: 9 * Math.max(0, -s), hop: 2.5 * Math.abs(s), shut: p > 0.35 && p < 0.65 ? 1 : 0 }; } },
    // "ooh, a present!": he turns to the bubble, which jiggles
    ooh: { secs: 1.7, in: 0.15, out: 0.25, pose: (p, t) => Object.assign(hopPose(Math.min(1, t / 0.55), 9), { tilt: 6, r: -18 + 9 * Math.sin(t * 15), l: -10, ooh: p < 0.75 ? 1 : 0, lx: 5, ly: -2, jig: Math.sin(t * 15) * hill(p) }) },
    // he looks up at his own antenna and gives it a wiggle
    antenna: { secs: 1.9, in: 0.15, out: 0.25, pose: (p, t) => ({ ant: 26 * Math.sin(t * 9) * hill(p), ly: -3.5, lx: 1.5 * Math.sin(t * 9), ooh: p > 0.15 && p < 0.6 ? 1 : 0, tilt: -2 }) },
  };
  const BOP_IDLE = ['wave', 'dance', 'ooh', 'antenna'];
  M.mascotInfo = { waves: 0, blinks: 0, pointing: false, bubble: false, dress: false, looks: 0, eyes: [0, 0], drawn: false, anim: false, shot: null, shotsSeen: [], pose: {}, antenna: 0 };
  M.lookAt = null;                                               // (set while Bop is on the screen: (x, y) in screen pixels)
  // (tests + tools/preview_bop.py: M.bopShot('dance') = do that now; M.bopHold = true stops his clock, M.bopStep(0.1) moves it by hand)
  M.bopShot = M.bopStep = null; M.bopHold = false;
  function mascot(row, width) {
    const P = row.parts, size = row.size || 110, f = size / 220, info = M.mascotInfo;
    const BW = 330, BH = 236;                                     // (the box: Bop on the left, the bubble on the right)
    const box = scene.rexUI.add.overlapSizer({ width: U(BW * f), height: U(BH * f) });
    box.addBackground(scene.add.rectangle(0, 0, 10, 10, 0xffffff, 0));   // (invisible: holds the size)
    // where things sit in the box (box middle = 0, 0), in drawing units; (x, y) below are spots on his 200 x 220 drawing
    const BX = -60, BY = 8;                                       // (the body's middle)
    const BUB = [105, -38];
    const im = (svg, px, ox, oy) => { const p = pic(svg, px); if (p.setOrigin) p.setOrigin(ox, oy); return p; };
    // (made back to front: shadow, feet, arms, antenna, the round body, his face, his clothes, the bubble last)
    const shadow = scene.add.ellipse(0, 0, U(112 * f), U(15 * f), 0x000000, 0.28);
    const footL = im(P.foot, 64 * f, 0.5, 0.5), footR = im(P.foot, 64 * f, 0.5, 0.5);
    const armL = im(P.armL, 80 * f, 0.9, 0.5), armR = im(P.armR, 80 * f, 0.1, 0.5);
    const antP = im(P.antenna, 60 * f, 0.5, 50 / 60);
    const bodyP = im(P.torso, size, 0.5, 0.5), smileP = im(P.smile, size, 0.5, 0.5), oohP = im(P.ooh, size, 0.5, 0.5);
    const eyesP = im(P.eyes, size, 0.5, 0.5), shutP = im(P.shut, size, 0.5, 0.5);
    const dressP = row.dress ? im(row.dress, size, 0.5, 0.5) : null;   // (Nov 25: his seasonal clothes, over the body)
    const bub = row.bubble ? im(row.bubble, 120 * f, 0.5, 0.5) : null;
    const parts = [shadow, footL, footR, armL, armR, antP, bodyP, smileP, oohP, eyesP, shutP, dressP, bub].filter(Boolean);
    for (const p of parts) { box.pin(p); p.baseS = p.scaleX; }
    info.dress = !!dressP; info.shot = null; info.pointing = false; info.bubble = false;
    info.drawn = bodyP.type === 'Image' && eyesP.type === 'Image';   // (his pictures were ready, not blank stand-ins)
    const ok = () => box.active && bodyP.active;
    const A = Arcade.motion && Arcade.motion.Animator;
    const anim = A && !calm() ? new A({ clips: BOP_CLIPS, shots: BOP_SHOTS, idle: BOP_IDLE, start: row.hello ? 'stand' : 'idle', seed: 11, blend: 0.3 }) : null;
    info.anim = !!anim;
    const rad = (d) => d * Math.PI / 180;
    // put every piece where the pose `v` says. ex / ey = the eyes' slide, ant / antK = the antenna's bend and length, pop / jig = the bubble
    function place(v, o) {
      if (!ok() || !box.setChildLocalPosition) return;
      const hop = v.hop || 0, sq = v.sq || 0, sy = 1 - sq, sx = 1 + sq * 0.8, tilt = rad(v.tilt || 0), c = Math.cos(tilt), s = Math.sin(tilt);
      // his body bends and leans round the spot between his feet (100, 194), so his feet stay on the floor
      const at = (x, y) => { const X = (x - 100) * sx, Y = (y - 194) * sy; return [BX + X * c - Y * s, BY + 84 + X * s + Y * c - hop]; };
      const put = (p, x, y) => box.setChildLocalPosition(p, U(x * f), U(y * f));
      const onBody = (p, dx, dy) => { const [x, y] = at(100 + (dx || 0), 110 + (dy || 0)); put(p, x, y); box.setChildRotation(p, tilt); box.setChildLocalScale(p, p.baseS * sx, p.baseS * sy); };
      for (const p of [bodyP, smileP, oohP, shutP, dressP]) if (p) onBody(p);
      onBody(eyesP, o.ex, o.ey);
      const joint = (p, x, y, turn, k) => { const [X, Y] = at(x, y); put(p, X, Y); box.setChildRotation(p, tilt + rad(turn)); if (k) box.setChildLocalScale(p, p.baseS, p.baseS * k); };
      joint(armL, 30, 128, v.l); joint(armR, 170, 128, v.r); joint(antP, 100, 46, o.ant, o.antK);
      put(footL, BX - 28 - (v.fl || 0) * 0.8, BY + 88 - hop - (v.fl || 0)); put(footR, BX + 28 + (v.fr || 0) * 0.8, BY + 88 - hop - (v.fr || 0));
      put(shadow, BX, BY + 102); box.setChildLocalScale(shadow, 1 - hop * 0.018);
      if (bub) {
        put(bub, BUB[0], BUB[1] + o.bob);
        box.setChildRotation(bub, rad((v.jig || 0) * 6));
        box.setChildLocalScale(bub, bub.baseS * Math.max(0.01, o.pop));
        box.setChildVisible(bub, o.pop > 0.02);
      }
      const ooh = (v.ooh || 0) > 0.5;
      box.setChildVisible(smileP, !ooh); box.setChildVisible(oohP, ooh);
      box.setChildVisible(eyesP, !o.shut); box.setChildVisible(shutP, o.shut);
    }
    const point = () => { info.pointing = true; info.bubble = !!bub; };
    // what he still has to do, one after the other (hello: a hop, a wave, then he points at the surprise)
    const todo = [];
    let look = [0, 0], lookUntil = 0, ex = 0, ey = 0;              // (look = where the finger is; ex / ey = where his eyes are)
    if (!anim) { place({ l: -35, r: -14 }, { ex: 0, ey: 0, ant: 0, antK: 1, pop: 1, bob: 0, shut: false }); point(); }
    else {
      let from = null, fromT = 0;                                // (a move cut short by a new one melts into it from here)
      const shot = (name) => {
        if (anim.shotOn) { from = Object.assign({}, info.pose); fromT = 0.16; }
        anim.shot(name);
        if (name !== 'hop') anim.nextIdle = Math.max(anim.nextIdle, 4);
      };
      if (row.hello) todo.push(0.25, 'hop', 'hi', point); else point();
      anim.follow('pop', info.pointing ? 1 : 0);
      let last = performance.now(), was = null, tilt0 = 0, hop0 = 0, wait = 0, shutWas = false;
      const step = (dt) => {
        if (wait > 0) wait -= dt;
        else if (!anim.shotOn && todo.length) {
          const next = todo.shift();
          if (typeof next === 'number') wait = next; else if (typeof next === 'string') shot(next); else { next(); anim.play('idle'); }
        }
        const v = anim.step(dt);
        if (fromT > 0) { fromT -= dt; const w = Math.max(0, fromT / 0.16), e = w * w * (3 - 2 * w); for (const k of ['hop', 'sq', 'tilt', 'l', 'r']) v[k] += ((from[k] || 0) - v[k]) * e; }
        // a new move just started (ours or one of his own)
        if (anim.shotOn !== was) {
          was = anim.shotOn; info.shot = was ? was.name : null;
          if (was) { if (!info.shotsSeen.includes(was.name)) info.shotsSeen.push(was.name); if (['hi', 'wave', 'tap'].includes(was.name)) info.waves++; }
        }
        // the antenna is on a spring: it stays behind when he leans or jumps, then swings past and settles
        const dTilt = ((v.tilt || 0) - tilt0) / dt, dHop = ((v.hop || 0) - hop0) / dt; tilt0 = v.tilt || 0; hop0 = v.hop || 0;
        const lim = (x, m) => Math.max(-m, Math.min(m, x));
        info.antenna = anim.follow('ant', lim(-dTilt * 0.35, 24) + (v.ant || 0), 150, 7);
        anim.follow('antK', 1 - lim(dHop * 0.0022, 0.28), 190, 9);
        anim.follow('pop', info.pointing ? 1 : 0, 190, 15);
        // the eyes: where the finger is, else where he feels like looking
        if (performance.now() > lookUntil) { look = [0, 0]; info.eyes = [0, 0]; }
        const own = performance.now() > lookUntil, L = anim.life, k = Math.min(1, dt * 16);
        ex += ((own ? (v.lx || L.lookX * 2.5) : look[0]) - ex) * k; ey += ((own ? (v.ly || L.lookY * 2) : look[1]) - ey) * k;
        return (info.pose = v);
      };
      const tick = () => {
        if (!ok()) { scene.events.off('update', tick); return; }
        const now = performance.now(), dt = Math.min(0.12, (now - last) / 1000); last = now;   // (real time: the paced menu loop skips pictures)
        if (dt > 0 && !M.bopHold) move(dt);
      };
      const move = (dt) => {
        const n = Math.ceil(dt / 0.02); let v; for (let i = 0; i < n; i++) v = step(dt / n);   // (small steps keep the springs calm)
        const shut = anim.life.blink > 0.35;
        if (shut && !shutWas) info.blinks++;
        shutWas = shut;
        place(v, { ex, ey, ant: info.antenna, antK: anim.springs.antK.a, pop: anim.springs.pop.a, bob: -2 + 2 * Math.sin(anim.t * 3.5), shut: shut || (v.shut || 0) > 0.5 });
      };
      scene.events.on('update', tick);
      bodyP.once('destroy', () => { scene.events.off('update', tick); if (M.bopShot === shot) M.bopShot = null; });
      M.bopShot = shot; M.bopStep = move;
      place(BOP_CLIPS[anim.now](0), { ex: 0, ey: 0, ant: 0, antK: 1, pop: info.pointing ? 1 : 0, bob: 0, shut: false });
      // looking: eyes slide up to 5 units sideways / 3.5 up or down toward a point on the screen, back after 1.8 s
      let lastLook = 0;
      const lookAt = (x, y) => {
        if (!ok() || calm() || !bodyP.getBounds) return;
        const b = bodyP.getBounds(), cx = b.centerX, cy = b.top + b.height * (106 / 220);
        const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
        const near = d < b.width * 0.35;                        // (a finger on Bop himself: he looks at you, straight ahead)
        look = near ? [0, 0] : [5 * dx / d, 3.5 * dy / d]; lookUntil = performance.now() + 1800;
        info.looks++; info.eyes = look.map(n => Math.round(n * 10) / 10);
      };
      const onDown = (p) => { if (!ok()) return off(); lookAt(p.x, p.y); };
      const onMove = (p) => {                                    // (a mouse that moves: he follows it, a few times a second)
        if (!ok()) return off();
        if (p.wasTouch || p.isDown) return;
        const now = Date.now(); if (now - lastLook < 120) return; lastLook = now; lookAt(p.x, p.y);
      };
      const off = () => { scene.input.off('pointerdown', onDown); scene.input.off('pointermove', onMove); if (M.lookAt === lookAt) M.lookAt = null; };
      scene.input.on('pointerdown', onDown); scene.input.on('pointermove', onMove);
      bodyP.once('destroy', off);
      M.lookAt = lookAt;
    }
    const it = { label: row.label || 'Bop', attr: row.attr || 'mascot', onTap: () => {
      if (M.bopShot && !calm()) M.bopShot('tap');                  // (he hops, laughs and waves)
      if (row.onTap) row.onTap();
    } };
    tappable(box, it, [], null);                                   // (nothing squishes: Bop hops instead)
    // the logo first (if there is one), Bop next to it
    if (!row.logo) return box;
    const r = scene.rexUI.add.sizer({ orientation: 'x', space: { item: U(row.hero ? 18 : 6) } });   // (Bop's waving arm clear of the name)
    const sp = logoSpec(row.logo);
    const lp = sp ? scene.add.image(0, 0, logoStill(sp, U(row.logoSize || size))) : pic(row.logo, row.logoSize || size);
    const lg = row.hero ? heroLogo(lp, sp) : lp;
    r.add(lg, { align: 'center' });
    r.add(box, { align: 'center' });
    if (row.hero && row.hello && !calm()) {
      // (the first time the arcade opens: the logo drops in big and bouncy, just before Bop hops and waves)
      const v = { s: 0.3, a: 0 };
      const put = () => { if (lg.scene && r.scene) { r.setChildLocalScale(lg, v.s); r.setChildLocalAlpha(lg, Math.min(1, v.a)); } };
      put();
      const land = () => { if (M.heroInfo.popped) return; v.s = 1; v.a = 1; put(); M.heroInfo.popped = true; };
      const tw = scene.tweens.add({ targets: v, s: 1, a: 1, delay: 60, duration: 650, ease: 'Back.easeOut', easeParams: [2.2],
        onUpdate: () => { put(); busy(120); }, onComplete: land });
      setTimeout(() => { if (!M.heroInfo.popped) { tw.stop(); land(); } }, 2500);   // (a very slow device: land it anyway)
    }
    return r;
  }
  // (Dec 17, Keith: "polish the title screen ... make it look like a professionally developed game") The hub's logo
  // as the arcade's centerpiece: bigger, with soft light rays turning slowly behind its badge, three twinkles round it
  // that sparkle in turn, a shine sweeping across it now and then (WebGL only) and a gentle breathing. It sits in a
  // list that scrolls, so nothing here moves it up or down (scrolling places things by their y): it only turns,
  // grows and shrinks. Calm motion: the same picture with its rays and twinkles, standing still.
  M.heroInfo = { drawn: false, rays: false, twinkles: 0, shine: false, popped: false };
  function heroLogo(lp, sp) {
    sparkTex();
    const w = lp.displayWidth, h = lp.displayHeight;
    const o = scene.rexUI.add.overlapSizer({ width: w, height: h });
    // (the badge's middle is 168 of the logo's 560-high frame: the rays turn round that; not much wider than the
    //  logo, so the top of the list doesn't cut them off with a hard edge)
    const by = sp ? h * ((168 + STILL_TOP) / (560 + STILL_TOP) - 0.5) : 0;
    const rays = scene.add.image(0, 0, 'mn-rays').setDisplaySize(w * 0.8, w * 0.8).setAlpha(0.75);
    o.add(rays, { expand: false, align: 'center', offsetY: by });
    o.add(lp, { expand: false, align: 'center' });
    const tw = [[-0.4, -0.32, 0.17], [0.42, -0.4, 0.2], [0.44, 0.12, 0.13]].map(([x, y, sz]) => {
      const t = scene.add.image(0, 0, 'mn-spark').setDisplaySize(w * sz, w * sz);
      o.add(t, { expand: false, align: 'center', offsetX: w * x, offsetY: h * y });
      return t;
    });
    M.heroInfo = { drawn: true, rays: true, twinkles: tw.length, shine: false, popped: calm() };
    if (calm()) return o;
    scene.tweens.add({ targets: rays, angle: 360, duration: 30000, repeat: -1 });
    tw.forEach((t, i) => {
      const s0 = t.scale;
      scene.tweens.add({ targets: t, scale: { from: s0 * 0.25, to: s0 }, angle: 30, duration: 1100, yoyo: true, repeat: -1, repeatDelay: 600, delay: 700 + i * 520, ease: 'Sine.easeInOut' });
    });
    const s1 = lp.scale;
    scene.tweens.add({ targets: lp, scale: s1 * 1.035, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 900 });
    if (fxOK() && lp.preFX && lp.preFX.addShine) { lp.preFX.addShine(0.35, 0.2, 5); M.heroInfo.shine = true; }
    return o;
  }

  // a big button: a colored pill with a picture and a word
  function button(it, big) {
    // (Dec 18, launch build: on the smallest sideways phones (568 x 320) the board shrinks so much that these came out
    //  42 px high, under the 48 px a finger needs: on a short sideways screen they are at least 50 CSS px high)
    const h = Math.max(big ? 88 : 76, wide && innerHeight <= 440 ? Math.ceil(50 * dpr / k) : 0);
    const s = scene.rexUI.add.sizer({ height: U(h), orientation: 'x', space: { left: U(18), right: U(22), item: U(8) } });
    const layers = gloss(s, it.minW || (big ? 200 : 130), h, COLORS[it.color] || COLORS.white, { r: 'pill', depth: 6 });
    const bg = layers[1];
    const inside = [];
    s.addSpace();                                                 // (picture + word sit in the middle: a short word like
    if (it.icon) { const p = pic(it.icon, 44); s.add(p, { align: 'center' }); inside.push(p); }   //  "Calm" was stuck at the left, Nov 22)
    if (it.label) { const t = text(it.label, big ? 30 : 24, { color: '#2b2b2b', stroke: false }); s.add(t, { align: 'center' }); inside.push(t); }
    s.addSpace();
    s.setMinWidth(U(it.minW || (big ? 200 : 130)));
    // (a button that says "not yet": RC's Race while the track has a problem, the Sticker Book's arrow on the last page.
    //  "Local" alpha: a plain setAlpha was undone when the menu faded in, Nov 21)
    if (it.dim) for (const o of inside.concat(layers)) { if (s.setChildLocalAlpha) s.setChildLocalAlpha(o, 0.45); else o.setAlpha(0.45); }
    tappable(s, it, inside, bg);
    return s;
  }
  // a round picture button (the title menu): a white circle with a picture, a word under it
  // (row.size = the circle's size in board units, for a row that must fit on one line: the hub's tabs + bar, Nov 22)
  function roundBtn(it, size) {
    // (Dec 18, launch build: on the smallest sideways phones a plain one came out 43 px wide; at least 50 CSS px there.
    //  A row that gives its own size is made to fit one line, so that size stays as it is)
    const plain = it.big ? (wide ? 112 : 130) : (wide ? 78 : 92);  // (upright: bigger, for fingers)
    if (!size && wide && innerHeight <= 440 && plain * k / dpr < 50) size = Math.ceil(50 * dpr / k);
    const d = size || plain;
    const s = scene.rexUI.add.sizer({ orientation: 'y', space: { item: U(4) } });
    // (a picked one, like the open tab of a list, is yellow with a thicker ring)
    // (Nov 23) a shiny ball with a soft shadow under it, instead of a flat circle
    const col = it.big ? 0x06d6a0 : it.picked ? 0xffd166 : 0xffffff;
    const shadow = scene.add.circle(0, 0, U(d / 2), INK, 0.3);       // (made first, so it's drawn underneath)
    const c = scene.add.image(0, 0, ballTex(col, U(d), U(it.big || it.picked ? 7 : 5)));
    const icon = pic(it.icon, it.big ? 80 : 44);
    if (!wide) icon.setScale(it.big ? 1.15 : 1.25);
    if (size) icon.setScale(icon.scale * size / plain);
    const ring = scene.rexUI.add.overlapSizer({ width: U(d), height: U(d) });
    const dn = U(d > 100 ? 6 : 4);                               // (pushed down a little, without making the button taller)
    ring.add(shadow, { expand: false, align: 'center', padding: { top: dn, bottom: -dn, left: 0, right: 0 } });
    ring.add(c, { expand: false, align: 'center' }); ring.add(icon, { expand: false, align: 'center' });
    // (Nov 24) it.badge = a little picture on the button's top-right (the Looks button's NEW star)
    if (it.badge) {
      const bd = pic(it.badge, 50);
      bd.setScale(bd.scale * Math.min(1, d / 100));
      ring.add(bd, { expand: false, align: 'right-top', padding: { top: U(-8), right: U(-10), left: 0, bottom: 0 } });
      if (!calm()) scene.tweens.add({ targets: bd, angle: { from: -10, to: 10 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    s.add(ring, { align: 'center' });
    if (it.label) {                                              // (no word: just the circle, Nov 22)
      // (Dec 17: a button drawn bigger than usual, like the start screen's on a phone held sideways, gets a bigger word too)
      const grow = size ? Math.min(1.35, Math.max(1, size / plain)) : 1;
      const lbl = text(it.label, (it.big ? 22 : 15) * (wide ? 1 : 1.2) * grow, { color: '#ffffff', strokeW: 4 });
      s.add(lbl, { align: 'center' });
    }
    tappable(s, it, [icon, c], null);
    if (it.big && !calm()) {
      scene.tweens.add({ targets: c, scale: c.scale * 1.06, duration: 550, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      // the big Play button glows (WebGL only), the glow breathing with it
      if (fxOK() && c.preFX) {
        const glow = c.preFX.addGlow(0xfff3b0, 2, 0, false, 0.1, 14);
        scene.tweens.add({ targets: glow, outerStrength: 7, duration: 550, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
    }
    return s;
  }
  function slider(row) {
    const s = scene.rexUI.add.sizer({ orientation: 'x', space: { item: U(12) } });
    s.add(pic(row.icon, 44), { align: 'center' });
    const sl = scene.rexUI.add.slider({
      width: U(260), height: U(30), orientation: 'x', value: row.value,
      track: box(260, 18, 0xffffff, { r: 9, line: 4 }),
      indicator: box(20, 18, 0x06d6a0, { r: 9, line: 0 }),     // (the filled part)
      thumb: scene.add.image(0, 0, ballTex(0xffd166, U(40), U(4))),
      input: 'drag', valuechangeCallback: (v) => row.onChange && row.onChange(v),
    });
    s.add(sl, { align: 'center' });
    hits.push({ obj: sl, it: { label: row.label || 'slider', attr: row.attr }, slider: true });
    return s;
  }
  // a row of things that wraps onto more lines when it doesn't fit
  // (Dec 17) a picture wider than its row (a long how-to strip on a phone held upright) shrinks to fit,
  //  instead of stretching the whole panel off the screen
  function fitIn(im, width) {
    if (im && im.displayWidth > U(width)) im.setScale(im.scaleX * U(width) / im.displayWidth);
    return im;
  }
  function wrapRow(width, children, gap) {
    const r = scene.rexUI.add.fixWidthSizer({ width: U(width), space: { item: U(gap), line: U(gap) }, align: 'center' });
    for (const c of children) r.add(c);
    return r;
  }

  // ---- draw a screen ----
  function draw(screen, same) {
    const W = game.scale.width, H = game.scale.height;
    const bw = wide ? BOARD[0] : BOARD_UP[0], bh = wide ? BOARD[1] : boardUpH();
    // the dim layer behind the menu (title screens: their own color all over)
    // (Dec 17) screen.backdrop = a color: a menu that has nothing behind it (the hub) stands in a soft glowing room of
    // that color (the title screens' moving background, with fainter rays) instead of the dark see-through layer
    const room = screen.look !== 'title' && screen.backdrop;
    const dim = screen.look === 'title' || room
      ? scene.add.rectangle(W / 2, H / 2, W, H, num((room ? screen.backdrop : screen.bg) || '#4cc9f0'), 1)
      : scene.add.rectangle(W / 2, H / 2, W, H, 0x141628, 0.62);
    dim.setInteractive();                                      // (taps on the dim layer don't reach the game)
    if (screen.tapAnywhere) dim.on('pointerdown', (p) => { if (onCanvas(p)) screen.tapAnywhere(p); });   // (title screens: tap anywhere to start)
    root.push(dim);
    if (screen.look === 'title') root.push(...backdrop(screen, W, H));   // (Nov 23: a glowing, moving background)
    else if (room) root.push(...backdrop({ bg: screen.backdrop, raysAlpha: 0.4 }, W, H));
    // screen.onSwipe(dir): a sideways swipe anywhere turns a page (dir 1 = next, -1 = back; the Sticker Book)
    if (screen.onSwipe) {
      let from = null;
      const down = (p) => { from = onCanvas(p) ? { x: p.x, y: p.y } : null; };
      const up = (p) => {
        if (!from) return;
        const dx = p.x - from.x, dy = p.y - from.y;
        from = null;
        if (Math.abs(dx) > U(70) && Math.abs(dx) > Math.abs(dy) * 1.5) screen.onSwipe(dx < 0 ? 1 : -1);
      };
      scene.input.on('pointerdown', down); scene.input.on('pointerup', up);
      swipeOff = () => { scene.input.off('pointerdown', down); scene.input.off('pointerup', up); };
    }
    if (screen.look === 'title') drawTitle(screen, W, H, bw, bh, same);
    else drawPanel(screen, W, H, bw, bh, same);
    // keys (see "Keys" below: arrows / Tab move a glowing ring, Enter / Space press, the rest goes to screen.onKey)
    if (scene.input.keyboard) {
      scene.input.keyboard.removeAllListeners('keydown');
      scene.input.keyboard.on('keydown', (e) => onKeyDown(screen, e));
    }
    keysDrawn(screen);
  }

  // ---- Keys (Dec 16, Keith: "nicer and better menus that work on all devices") ----
  // On a computer every menu also works with the keyboard: the arrow keys (or Tab / Shift+Tab) move a glowing gold
  // ring from button to button, Enter or Space presses the one in the ring, Escape is the screen's own "back"
  // (screen.onKey). Left / right on a volume slider moves the slider. The ring only shows once a key was used, so a
  // child playing with fingers or a mouse never sees it; a tap or a click hides it again. After a screen is redrawn
  // (or a new one opens) the ring comes back on the same button (by its attr), or on the screen's main button.
  // Not on a "tap anywhere" screen (any key starts there) or for the Sticker Book's left / right page turns.
  // Tests: M.focused() = the attr / label in the ring ('' = none), M.key(code) = press a key.
  let kbd = false, focusKey = '', focusHit = null, ring = null;
  const hitKey = (h) => h ? h.it.attr || h.it.label || h.it.name || '' : '';
  function focusables() {
    return hits.filter(h => h.obj.active && h.obj.visible !== false && (h.slider || (h.it.onTap && !h.drags)));
  }
  function mainHit(list) {
    return list.find(h => h.it.big) || list.find(h => ['start', 'resume', 'next', 'ok', 'tapstart'].includes(h.it.attr))
      || list.find(h => !h.inScroll || h.obj.getBounds().centerY < game.scale.height) || list[0];
  }
  const mid = (h) => { const b = h.obj.getBounds(); return { x: b.centerX, y: b.centerY }; };
  function setFocus(h) {
    focusHit = h; focusKey = hitKey(h);
    if (!h) return;
    busy(400);
    if (M.lookAt && h.obj && h.obj.getBounds) { const b = h.obj.getBounds(); M.lookAt(b.centerX, b.centerY); }   // (Bop looks at it too)
    // something in the scrolling part that is out of sight: scroll it into view
    const sc = M.scroller;
    if (h.inScroll && sc && sc.scene && sc.isOverflow) {
      const v = sc.getBounds(), b = h.obj.getBounds(), pad = U(14);
      let oy = sc.childOY;
      if (b.top < v.top + pad) oy += v.top + pad - b.top;
      else if (b.bottom > v.bottom - pad) oy -= b.bottom - (v.bottom - pad);
      oy = Math.max(sc.bottomChildOY, Math.min(sc.topChildOY, oy));
      if (oy !== sc.childOY) {
        const o = { y: sc.childOY };
        scene.tweens.add({ targets: o, y: oy, duration: calm() ? 1 : 180, ease: 'Cubic.easeOut', onUpdate: () => { if (sc.scene) sc.childOY = o.y; } });
      }
    }
    if (ring && !calm()) { ring.setScale(1.06); scene.tweens.add({ targets: ring, scale: 1, duration: 160, ease: 'Back.easeOut' }); }
  }
  // the next button in that direction: the nearest one ahead, going a little sideways counts extra
  function stepFocus(dx, dy) {
    const list = focusables();
    if (!list.length) return;
    const cur = list.includes(focusHit) ? focusHit : null;
    if (!cur) { setFocus(mainHit(list)); return; }
    const c = mid(cur);
    let best = null, score = Infinity;
    for (const h of list) {
      if (h === cur) continue;
      const p = mid(h), ax = p.x - c.x, ay = p.y - c.y;
      const along = ax * dx + ay * dy, across = Math.abs(dx ? ay : ax);
      if (along <= U(6)) continue;
      const sc = along + across * 2.2;
      if (sc < score) { score = sc; best = h; }
    }
    if (best) setFocus(best);
    else if (cur.obj && M.wiggle && !cur.slider) M.wiggle(cur.obj);   // (nothing further that way)
  }
  function tabFocus(back) {
    const list = focusables();
    if (!list.length) return;
    const i = list.indexOf(focusHit);
    setFocus(i < 0 ? mainHit(list) : list[(i + (back ? list.length - 1 : 1)) % list.length]);
  }
  function pressFocus() {
    const h = focusHit;
    if (!h || !h.obj.active) return false;
    if (h.slider) return true;
    if (h.it.hold) { M.wiggle(h.obj); return true; }             // (a hold button, like the Parent corner's door: hold only)
    if (h.it.onTap) {
      const kids = (h.obj.getChildren ? h.obj.getChildren() : [h.obj]).filter(c => c.setScale && c.scale);
      if (!calm()) for (const o of kids) scene.tweens.add({ targets: o, scale: o.scale * 0.92, duration: 60, yoyo: true });
      h.it.onTap(h.obj);
    }
    return true;
  }
  const NAV = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  function onKeyDown(screen, e) {
    const code = e.code || e.key;
    const nav = !screen.tapAnywhere && (NAV[code] || code === 'Tab') && !(screen.onSwipe && (code === 'ArrowLeft' || code === 'ArrowRight'));
    if (nav) {
      if (e.preventDefault) e.preventDefault();
      const first = !kbd || !focusables().includes(focusHit);
      kbd = true;
      if (code === 'Tab') tabFocus(e.shiftKey);
      else if (focusHit && focusHit.slider && NAV[code][0] && !first) {
        const sl = focusHit.obj; sl.value = Math.max(0, Math.min(1, sl.value + 0.1 * NAV[code][0]));
      }
      else if (first) setFocus(mainHit(focusables()));
      else stepFocus(...NAV[code]);
      return;
    }
    if ((code === 'Enter' || code === 'Space' || code === 'NumpadEnter') && !screen.tapAnywhere) {
      if (e.preventDefault) e.preventDefault();
      if (kbd && focusables().includes(focusHit)) { pressFocus(); return; }
      if (!screen.onKey) { kbd = true; setFocus(mainHit(focusables())); return; }
    }
    if (screen.onKey) screen.onKey(code);
  }
  // a new screen was drawn: the ring goes back on the same button, or the main one
  function keysDrawn(screen) {
    focusHit = null;
    if (ring && ring.scene) ring.setScale(1);
    if (!kbd || screen.tapAnywhere) return;
    const list = focusables();
    const h = list.find(x => hitKey(x) === focusKey) || mainHit(list);
    focusHit = h || null; focusKey = hitKey(h);
  }
  // the ring itself: a rounded gold outline with a soft white edge round the button, breathing a little
  function ringTick() {
    const h = focusHit, show = kbd && M.isOpen && h && h.obj.active;
    if (!show) { if (ring) ring.setVisible(false); return; }
    if (!ring || !ring.scene) { ring = scene.add.graphics().setDepth(5000); }
    let b = h.obj.getBounds();
    if (h.inScroll && M.scroller && M.scroller.scene) {
      const v = M.scroller.getBounds();
      if (b.centerY < v.top || b.centerY > v.bottom) { ring.setVisible(false); return; }
    }
    const pad = U(7), r = Math.min(U(26), (b.height + pad * 2) / 2);
    const x = b.x - pad, y = b.y - pad, w = b.width + pad * 2, hh = b.height + pad * 2;
    const t = calm() ? 1 : 0.8 + 0.2 * Math.sin(performance.now() / 260);
    ring.clear();
    ring.lineStyle(U(10), 0xffffff, 0.35 * t); ring.strokeRoundedRect(x - U(2), y - U(2), w + U(4), hh + U(4), r + U(2));
    ring.lineStyle(U(5), 0xffd166, t); ring.strokeRoundedRect(x, y, w, hh, r);
    ring.setVisible(true);
    // (scaling round its own middle when it pops: the ring is drawn at its real spot, so move the origin there)
    ring.setPosition(0, 0);
    if (ring.scale !== 1) { const cx = x + w / 2, cy = y + hh / 2; ring.setPosition(cx * (1 - ring.scale), cy * (1 - ring.scale)); }
  }
  function keysSetup() {
    scene.events.on('update', ringTick);
    scene.events.on('update', edgeTick);                         // (the soft edges on a list that scrolls)
    scene.input.on('pointerdown', () => { kbd = false; });       // (a finger or the mouse: the ring goes away)
  }
  M.fading = () => fading.filter(o => o.scene).length;          // (tests: pieces of the last screen still melting away)
  M.focused = () => (kbd && focusHit && focusHit.obj.active ? hitKey(focusHit) : '');
  M.key = (code, shift) => { if (current && scene) onKeyDown(current, { code, shiftKey: !!shift }); };

  // row.bg = a color: the row sits on a colored card (a page of the Sticker Book, Nov 21)
  function rowObject(row, width) {
    if (row.bg == null) return rowInner(row, width);
    const pad = 10;
    const card = scene.rexUI.add.sizer({ orientation: 'x', space: { left: U(pad), right: U(pad), top: U(pad), bottom: U(pad) } });
    cardBg(card, num(row.bg));                                   // (Nov 23: a shiny card, see cardBg())
    card.add(rowInner(row, width - pad * 2 - 6), { align: 'center' });
    return card;
  }
  function rowInner(row, width) {
    if (row.t === 'heading') return headingSign(row.text, width);     // (Nov 23, part 2b: a heading on its own, as a ribbon)
    if (row.t === 'text') return text(row.text, row.size || 22, { body: !row.big, color: row.color || '#ffffff', wrap: width, stroke: row.big ? undefined : false });
    if (row.t === 'pics' && row.glow) {
      // (Nov 23, part 2b: a results picture (the medal, RC's podium, a cup table) on a golden glow with light rays)
      // (how big the picture really is: `size` is its longer side; a small medal gets a wide glow round it)
      const sz = row.size || 70, it = row.items[0];
      const [vw, vh] = typeof it === 'string' ? svgSize(it) : [1, 1];
      const pw = sz * vw / Math.max(vw, vh), ph = sz * vh / Math.max(vw, vh);
      const n = row.items.length;      // (Nov 28: several pictures side by side, e.g. the winter presents: a glow round all of them)
      const gw = Math.min(width, n > 1 ? (sz + 14) * n * 1.15 : sz < 150 ? sz * 3 : pw * (row.glow === 'wide' ? 1.5 : 1.2)), gh = sz < 150 ? sz * 1.5 : ph * 1.1;
      return spotlit(gw, gh, () => rowInner(Object.assign({}, row, { glow: false }), gw));
    }
    if (row.t === 'plaque') return plaque(row, width);
    if (row.t === 'mascot') return mascot(row, width);              // (Nov 25: Bop next to the hub's logo)
    if (row.t === 'pics') return wrapRow(width, row.items.map(it => {
      const sp = typeof it === 'string' && logoSpec(it);
      if (sp) return scene.add.image(0, 0, logoStill(sp, U(row.size || 70)));   // (the hub's logo, in the new style)
      if (it && it.stage) return stage(it, row.size || 70);          // (Nov 23: "this is yours", on a gold stand)
      if (typeof it === 'string') return fitIn(pic(it, row.size || 70), width);
      const p = fitIn(pic(it.svg, row.size || 70, it.img), width - (it.frame ? 24 : 0));
      return it.frame ? framed(p) : p;                               // (Nov 23, part 2b: a chart in a gold-rimmed frame)
    }), 10);
    if (row.t === 'stars') {
      // (Nov 23, part 2b: the stars stand in a golden glow with light rays; each one bursts into twinkles as it pops)
      return spotlit(Math.min(width, 380), 140, () => {
        const r = scene.rexUI.add.sizer({ orientation: 'x', space: { item: U(6) } });
        for (let i = 0; i < (row.max || 3); i++) {
          const st = pic(i < row.n ? M.starOn : M.starOff, i === 1 ? 84 : 68);
          r.add(st, { align: 'bottom' });
          if (i < row.n) popLater.push([st, 250 + i * 250, true]);   // (pops in once everything is in place)
        }
        return r;
      }, row.n ? 0xffe08a : 0xbde0fe);
    }
    if (row.t === 'chips') return wrapRow(width, row.items.map(c => {
      const s = scene.rexUI.add.sizer({ orientation: 'x', space: { left: U(10), right: U(14), top: U(4), bottom: U(4), item: U(6) } });
      gloss(s, 120, 44, 0xffffff, { r: 'pill', line: 4, depth: 4, shine: 0.0 });   // (Nov 23: with a shadow + bottom shade)
      if (c.svg) s.add(pic(c.svg, 36), { align: 'center' });
      if (c.text) s.add(text(c.text, 22, { color: '#2b2b2b', stroke: false }), { align: 'center' });
      return s;
    }), 8);
    if (row.t === 'tiles') {
      const tw = row.w || 136;
      // (Dec 16) game logo tiles keep room under the picture for their stars and medals; when none of them has any
      // yet (a new player), that room was a big empty gap between the rows of games. It goes, the icons stay as big.
      bareTiles = row.items.every(it => it.heading || (it.logo && !(it.meta && it.meta.length)));
      const th = bareTiles ? Math.min(row.h || 150, tw + 8) : (row.h || 150);
      // (a heading gets a line of its own: the tiles after it start on a new line)
      const gap = row.gap != null ? row.gap : 12;                  // (Dec 8: `gap` = room between tiles; My House's top row uses 6)
      const r = scene.rexUI.add.fixWidthSizer({ width: U(width), space: { item: U(gap), line: U(gap) }, align: 'center' });
      row.items.forEach((it, i) => {
        if (!it.heading) { const t = tile(it, tw, th); r.add(t); if (row.cascade) cascade.push(t); return; }
        if (i) r.addNewLine();
        r.add(headingSign(it.heading, width));                    // (Nov 23: on a little shiny ribbon)
        r.addNewLine();
      });
      bareTiles = false;
      return r;
    }
    if (row.t === 'buttons') {
      // (Dec 18) a row that misses one line by a few pixels (the results' 4 buttons on a 667 x 375 phone) sits a bit closer
      // together instead of dropping its last button to a 2nd line, which made the results scroll
      const bs = row.items.map(it => button(it, it.color === 'big')), n = bs.length - 1;
      const wide1 = bs.reduce((w, b) => w + Math.max(b.minWidth || 0, b.getChildrenWidth() || 0), 0) / U(1);
      const gap = n > 0 && wide1 + n * 12 > width - 1 && wide1 + n * 5 <= width - 1 ? Math.floor((width - 1 - wide1) / n) : 12;
      return wrapRow(width, bs, gap);
    }
    if (row.t === 'round') {
      const bs = row.items.map(it => roundBtn(it, row.size));
      if (row.cascade) cascadeBar.push(...bs);                    // (Dec 17: the hub's bottom bar pops up button by button)
      return wrapRow(width, bs, row.gap != null ? row.gap : 10);
    }
    if (row.t === 'slider') return slider(row);
    if (row.t === 'live') return row.frame === false ? live(row, width) : framed(live(Object.assign({}, row, { w: row.w && row.w - FRAME * 2 }), width - FRAME * 2));   // (Nov 23: in a frame)
    if (row.t === 'cols') {
      // columns side by side (RC's Track Builder: the board on the left, the tools on the right);
      // on a phone held upright they go one under the other
      const side = wide || row.keep;
      const r = scene.rexUI.add.sizer({ orientation: side ? 'x' : 'y', space: { item: U(row.gap || 14) } });
      for (const c of row.cols) {
        const cw = side ? c.w : width;
        const col = scene.rexUI.add.sizer({ orientation: 'y', space: { item: U(10) } });
        for (const sub of c.rows) col.add(rowObject(sub, cw), { align: 'center' });
        r.add(col, { align: side ? 'top' : 'center' });
      }
      return r;
    }
    return text('', 10);
  }

  let popLater = [];
  let panelFit = { id: null, h: 0 };
  // (Dec 16) the lowest edge of the corner buttons (home, pause) that stand over the board between x0 and x1,
  // in canvas pixels; 0 when none does
  function cornerBottom(x0, x1) {
    let b = 0;
    for (const el of document.querySelectorAll('.ar-corner')) {
      if (!el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') continue;   // (Dec 18: not offsetParent: it's always null for these position:fixed buttons, so none was ever counted)
      const r = el.getBoundingClientRect();
      if (!r.width || r.right * dpr < x0 || r.left * dpr > x1) continue;
      b = Math.max(b, r.bottom * dpr);
    }
    return b;
  }
  // the panel's top shine: white fading to nothing, painted once per size
  function shineTex(w, h, r) {
    w = Math.max(8, w); h = Math.max(8, h);
    const key = 'shine_' + w + '_' + h;
    if (scene.textures.exists(key)) return key;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,0.11)'); g.addColorStop(0.45, 'rgba(255,255,255,0.05)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.beginPath();
    if (c.roundRect) c.roundRect(0, 0, w, h, [r, r, 0, 0]); else c.rect(0, 0, w, h);
    c.fill();
    scene.textures.addCanvas(key, cv);
    return key;
  }
  // (Dec 16) Soft edges on a list that scrolls: when there's more above or below, the list fades into the panel's
  // purple at that edge instead of being cut off by a hard line (the hint that there's more to see). Painted in the
  // panel's own colors (it gets darker from left to right), pinned to the panel so they pop in and fade with it.
  const PANEL_A = 0x3c2c93, PANEL_B = 0x1d1450;
  function fadeTex(w, h, ca, cb, down) {
    w = Math.max(8, Math.round(w)); h = Math.max(4, Math.round(h));
    const key = 'edge_' + w + '_' + h + '_' + ca.toString(16) + '_' + cb.toString(16) + (down ? 'd' : 'u');
    if (scene.textures.exists(key)) return key;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    const g = c.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, css(ca)); g.addColorStop(1, css(cb));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'destination-in';
    const a = c.createLinearGradient(0, 0, 0, h);
    a.addColorStop(down ? 1 : 0, 'rgba(0,0,0,1)'); a.addColorStop(down ? 0 : 1, 'rgba(0,0,0,0)');
    c.fillStyle = a; c.fillRect(0, 0, w, h);
    scene.textures.addCanvas(key, cv);
    return key;
  }
  let edges = null;
  function edgeFades(panel, sc, pl, pw) {
    edges = null;
    if (!sc.isOverflow) return;
    const v = sc.getBounds(), sb = sc.getElement('slider');
    const x0 = v.left, x1 = sb && sb.visible ? sb.getBounds().left - U(4) : v.right;
    const fh = Math.min(U(30), v.height / 6);
    const at = (x) => mixC(PANEL_A, PANEL_B, Math.max(0, Math.min(1, (x - pl) / pw)));
    const mk = (y, down) => {
      const o = scene.add.image((x0 + x1) / 2, y, fadeTex(x1 - x0, fh, at(x0), at(x1), down));
      panel.pin(o);
      return o;
    };
    // (Dec 17: the "more" button sits on the scroll bar at the bottom right, beside the games and not over one, so
    //  a tap on a game in the bottom row always opens that game)
    const sbb = sb && sb.visible ? sb.getBounds() : null;
    const mx = sbb ? Math.min(sbb.centerX, v.right - U(27)) : v.right - U(31);
    edges = { panel, sc, top: mk(v.top + fh / 2, false), bot: mk(v.bottom - fh / 2, true), a: [-1, -1], more: moreBtn(panel, sc, mx, v.bottom - U(31)), ma: -1 };
    edgeTick();
  }
  // (Dec 17, playtest: the game picker held sideways shows its last row half hidden behind the round buttons at the
  //  bottom; "it scrolls, but a 4 year old won't know that") A round gold "more" button with a down arrow sits at the
  //  bottom of a list that has more below it, bouncing gently downwards. A tap glides the list down most of a screen. It fades
  //  away once the list is at the bottom (and back when there's more below again).
  function moreTex(d) {
    d = Math.max(16, Math.round(d));
    const key = 'more_' + d;
    if (scene.textures.exists(key)) return key;
    const cv = document.createElement('canvas'); cv.width = d; cv.height = d;
    const c = cv.getContext('2d'), r = d / 2, lw = Math.max(2, d * 0.07);
    c.beginPath(); c.arc(r, r + d * 0.03, r - lw, 0, Math.PI * 2); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fill();   // (soft shadow)
    c.beginPath(); c.arc(r, r - d * 0.02, r - lw, 0, Math.PI * 2); c.fillStyle = '#ffffff'; c.fill();             // (a white ring: it stands out on any tile)
    c.beginPath(); c.arc(r, r - d * 0.02, r - lw * 2.6, 0, Math.PI * 2); c.fillStyle = '#ffd166'; c.fill();
    c.lineWidth = lw; c.strokeStyle = css(INK); c.stroke();
    c.beginPath(); c.moveTo(r - d * 0.2, r - d * 0.1); c.lineTo(r, r + d * 0.1); c.lineTo(r + d * 0.2, r - d * 0.1);
    c.lineWidth = d * 0.11; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = css(INK); c.stroke();
    scene.textures.addCanvas(key, cv);
    return key;
  }
  function moreBtn(panel, sc, x, y) {
    const o = scene.add.image(x, y, moreTex(U(54)));
    panel.pin(o);
    o.lx = x - panel.x; o.ly = y - panel.y;                     // (where it sits in the panel: it bounces down from there)
    // (Dec 17: it lets taps through: a tap on a game or a song under it opens or plays that one, the way it looks to a
    //  kid; only a tap on the button that lands on nothing else glides the list down)
    const up = (p) => {
      if (!sc.scene || !o.scene || !o.visible || o.alpha < 0.5) return;
      if (Math.hypot(p.x - o.x, p.y - o.y) > o.displayWidth / 2) return;
      if (p.getDistance && p.getDistance() > U(14)) return;               // (a drag to scroll is not a tap)
      if (hits.some(h => h.obj.active && h.obj.visible && h.obj.getBounds().contains(p.x, p.y))) return;
      const to = Math.max(sc.bottomChildOY, sc.childOY - sc.childVisibleHeight * 0.75), f = { y: sc.childOY };
      busy(600);
      if (calm()) { sc.childOY = to; return; }
      scene.tweens.add({ targets: f, y: to, duration: 450, ease: 'Cubic.easeOut', onUpdate: () => { if (sc.scene) sc.childOY = f.y; } });
    };
    scene.input.on('pointerup', up);
    o.once('destroy', () => scene.input.off('pointerup', up));
    M.moreBtn = o;                                              // (tests)
    return o;
  }
  function edgeTick() {
    const e = edges;
    if (!e || !e.top.scene || !e.sc.scene) { edges = null; return; }
    const want = [e.sc.childOY < -2 ? 1 : 0, e.sc.childOY > e.sc.bottomChildOY + 2 ? 1 : 0];
    [e.top, e.bot].forEach((o, i) => {
      const a = e.a[i] < 0 || calm() ? want[i] : e.a[i] + (want[i] - e.a[i]) * 0.3;
      const now = Math.abs(a - want[i]) < 0.02 ? want[i] : a;
      if (now !== e.a[i]) {
        e.a[i] = now;
        if (e.panel.setChildLocalAlpha) e.panel.setChildLocalAlpha(o, now); else o.setAlpha(now);
        if (now !== want[i]) busy(80);
      }
    });
    // the "more" button: shown while there's more below, breathing a little (not in calm motion)
    const m = e.more;
    if (m && m.scene) {
      const want = e.sc.childOY > e.sc.bottomChildOY + U(10) ? 1 : 0;
      const a = e.ma < 0 || calm() ? want : e.ma + (want - e.ma) * 0.25;
      const now = Math.abs(a - want) < 0.02 ? want : a;
      if (now !== e.ma) {
        e.ma = now;
        if (e.panel.setChildLocalAlpha) e.panel.setChildLocalAlpha(m, now); else m.setAlpha(now);
        m.setVisible(now > 0.05);
        if (m.input) m.input.enabled = now > 0.5;
        if (now !== want) busy(80);
      }
      if (now > 0 && !calm() && e.panel.setChildLocalPosition) {     // (a little bounce downwards, the way the list goes)
        e.panel.setChildLocalPosition(m, m.lx, m.ly + U(7) * Math.abs(Math.sin(performance.now() / 300)));
      }
    }
  }
  // (Dec 17, Keith: "make it look like a professionally developed game") row.cascade: the tiles of a new screen
  // arrive one after the other (the hub's games, the first time the arcade opens): each grows from small and fades in,
  // a few hundredths of a second after the one before. Done through the tile's own row (its "local" size and
  // see-through-ness), so the panel's own pop-in, which sizes everything in it, doesn't undo it. The first 18 only
  // (the rest are below the fold anyway). Calm motion / the same screen drawn again: they're simply there.
  // (a round bottom bar with row.cascade: its buttons pop up one by one too, from a little lower, bouncier)
  let cascade = [], cascadeBar = [];
  M.cascadeInfo = { tiles: 0, done: 0, runs: 0, bar: 0 };   // (tests: the last arrival, and how many there have been)
  function cascadeIn() {
    const list = cascade.filter(o => o && o.scene).slice(0, 18), bar = cascadeBar.filter(o => o && o.scene);
    cascade = []; cascadeBar = [];
    if (calm() || !(list.length + bar.length)) return;
    M.cascadeInfo = { tiles: list.length + bar.length, done: 0, runs: M.cascadeInfo.runs + 1, bar: bar.length };
    busy(1800);
    const arrive = (o, delay, from, ease) => {
      const p = o.rexContainer && o.rexContainer.parent;
      if (!p || !p.setChildLocalScale || !p.setChildLocalAlpha) { M.cascadeInfo.done++; return; }
      const v = { s: from, a: 0 };
      const put = () => { if (o.scene && p.scene) { p.setChildLocalScale(o, v.s); p.setChildLocalAlpha(o, Math.max(0.02, Math.min(1, v.a))); } };   // (never quite 0: Phaser ignores taps on what it doesn't draw)
      put();
      let landed = false;
      const land = () => { if (landed) return; landed = true; v.s = 1; v.a = 1; put(); M.cascadeInfo.done++; };
      const tw = scene.tweens.add({ targets: v, s: 1, a: 1, delay, duration: 380, ease, onUpdate: () => { put(); busy(120); }, onComplete: land });
      finish.push(() => { if (!landed) { tw.stop(); land(); } });
    };
    // (a very slow device draws only a few pictures a second, and Phaser slows its animations down with it: whatever
    // hasn't arrived after 3 seconds lands at once, so no game is ever left half see-through)
    const finish = [];
    list.forEach((o, i) => arrive(o, 160 + i * 45, 0.45, 'Back.easeOut'));
    bar.forEach((o, i) => arrive(o, 420 + i * 80, 0.2, 'Back.easeOut'));
    // (a kid who taps before everything has arrived: it all lands at once, before the tap is read, so the tap counts)
    let ended = false;
    const end = () => {
      if (ended) return; ended = true;
      removeEventListener('pointerdown', end, true); removeEventListener('keydown', end, true);
      finish.forEach(f => { try { f(); } catch (e) { } }); busy(200);
    };
    addEventListener('pointerdown', end, true); addEventListener('keydown', end, true);
    setTimeout(end, 3000);
  }
  function popNow() {
    if (calm()) { popLater = []; return; }       // (calm: everything is already at its size)
    for (const [o, delay, sparks] of popLater) {
      const sc = o.scale; o.setScale(0.01);
      scene.tweens.add({ targets: o, scale: sc, delay, duration: 420, ease: 'Back.easeOut', onComplete: sparks ? () => burst(o) : undefined });
    }
    popLater = [];
  }
  function drawPanel(screen, W, H, bw, bh, same) {
    const pw = U(bw), inner = bw - 60;
    let ph = U(bh), cy = H / 2;
    // (Dec 16) a phone held upright: the corner home button sat on the panel's top corner. The panel now starts
    // just under it (it gives up that strip at the top; it's never more than a seventh of its height).
    const cb = cornerBottom(W / 2 - pw / 2, W / 2 + pw / 2);
    if (!wide && cb > cy - ph / 2) { const cut = Math.min(cb - (cy - ph / 2) + U(6), ph / 7); ph -= cut; cy += cut / 2; }
    const panel = scene.rexUI.add.sizer({ x: W / 2, y: cy, width: pw, height: ph, orientation: 'y',
      // (Dec 18, launch build: in winter the snow cap's icicles hang about 36 units into the panel and hid the top of
      //  the hub's logo and the first row of games; the inside starts below them then)
      space: { left: U(24), right: U(24), top: U(screen.season === 'winter' ? 34 : 18), bottom: U(20), item: U(12) } });
    // (Nov 23) the panel: a drop shadow, a purple that gets deeper towards the bottom, a gold rim, a thin light line
    // just inside the rim and a soft shine across the top
    panel.addBackground(scene.rexUI.add.roundRectangle(0, 0, pw, ph, U(34), 0x000000, 0.35), { top: U(10), bottom: -U(10), left: 0, right: 0 });
    const grad = scene.rexUI.add.roundRectangleCanvas(0, 0, pw, ph, U(34), 0x3c2c93, 0xffd166, U(8), 0x1d1450);
    panel.addBackground(grad);
    const rim = scene.rexUI.add.roundRectangle(0, 0, pw, ph, U(27), 0x000000, 0).setStrokeStyle(U(2.5), 0xffffff, 0.28);
    panel.addBackground(rim, { top: U(9), bottom: U(9), left: U(9), right: U(9) });
    // (Dec 16) the soft shine across the top: it fades out downwards (it was a flat band with a hard bottom edge
    //  that looked like a stray bar behind the title)
    const topShine = scene.add.image(0, 0, shineTex(Math.round(pw - U(60)), Math.round(U(72)), U(24)));
    panel.addBackground(topShine, { top: U(12), bottom: ph - U(84), left: U(30), right: U(30) });
    // (Nov 25) a season on the hub: things falling behind the menu + a little decoration on the rim (seasonFx())
    // (made now, so they're drawn over the panel's background but under everything in it)
    const seasonal = screen.season ? seasonFx(screen.season, W / 2 - pw / 2, cy - ph / 2, pw, ph) : ((M.seasonInfo = { season: '', falling: 0, decor: 0 }), []);
    if (screen.banner) {
      // (Nov 23: a shiny sign like the titles, a bit squarer and bigger: "You did it!")
      const b = scene.rexUI.add.sizer({ orientation: 'x', space: { left: U(30), right: U(30), top: U(6), bottom: U(6) } });
      gloss(b, 240, 64, num(screen.bannerColor || '#ef476f'), { r: 16, line: 6, depth: 6 });
      b.add(text(screen.banner, 40, { strokeW: 7 }), { align: 'center' });
      panel.add(b, { align: 'center' });
    }
    if (screen.title) {
      // (Nov 23) the title sits on a shiny pink sign (Lilita One, white with a black outline)
      const sign = scene.rexUI.add.sizer({ orientation: 'x', space: { left: U(30), right: U(30), top: U(4), bottom: U(8) } });
      const th = 34 * 1.25 + 12;
      const layers = gloss(sign, 200, th, 0xff5fa2, { r: 'pill', depth: 5, line: 5 });
      const t = text(screen.title, 34, { color: '#ffffff', strokeW: 7 });   // (made after the sign: drawn on top of it)
      sign.add(t, { align: 'center' });
      panel.add(sign, { align: 'center' });
    }
    // a row that stays put above the part that scrolls (tabs: screen.top)
    // (several rows can stay put: screen.top = [row, row], the Sticker Book's count + page dots)
    for (const tr of [].concat(screen.top || [])) panel.add(rowObject(tr, inner), { align: 'center' });
    // the middle: everything but the bottom buttons, in a panel that scrolls when it's too long
    const body = scene.rexUI.add.sizer({ orientation: 'y', space: { item: U(12) } });
    const firstHit = hits.length;
    for (const row of screen.rows) body.add(rowObject(row, inner - 20), { align: 'center' });
    for (let i = firstHit; i < hits.length; i++) hits[i].inScroll = true;   // (for list(): these can scroll out of sight)
    const scroller = scene.rexUI.add.scrollablePanel({
      width: U(inner), scrollMode: 0,
      panel: { child: body, mask: { padding: 2 } },
      // (Dec 16: a slimmer scroll bar: a dark groove with a gold handle, instead of a chunky yellow bar)
      slider: { track: box(8, 10, 0x000000, { r: 4, line: 0, alpha: 0.28 }), thumb: box(14, 56, 0xffd166, { r: 7, line: 2.5 }) },
      mouseWheelScroller: { focus: false, speed: 0.5 },
      scroller: false,                                           // (dragging with a finger: our own dragScroll() below, Nov 21)
      space: { panel: U(8) },
    });
    panel.add(scroller, { proportion: 1, align: 'center', expand: true });
    if (screen.footer) panel.add(rowObject(screen.footer, inner), { align: 'center' });
    panel.layout();
    // (Dec 16) a short screen ("Who's playing?" on a phone: two tiles and a row of buttons) no longer sits in a
    // tall panel with a big empty middle: the panel shrinks to fit (it stays at least about a third of the board).
    // The same screen drawn again keeps its size, so switching tabs or flipping a setting doesn't make it jump.
    // (Dec 17, Keith's phone: turned sideways and back upright, the home screen kept the short panel it had sideways,
    //  with its tiles cut off and an empty band below. A kept size only counts on a canvas of the same size.)
    let fitH = ph;
    const at = W + 'x' + H;
    if (same && panelFit.id === screen.id && panelFit.at === at) fitH = Math.min(ph, panelFit.h);
    else if (!scroller.isOverflow && !screen.fullPanel) {
      const spare = scroller.childVisibleHeight - scroller.childHeight;
      if (spare > U(30)) fitH = Math.max(ph - spare + U(14), Math.min(ph, U(wide ? 260 : 320)));
    }
    panelFit = { id: screen.id, h: fitH, at };
    M.panelSize = { h: Math.round(fitH), full: Math.round(ph), over: !!scroller.isOverflow, at };   // (tests)
    if (fitH < ph - 1) {
      panel.getSizerConfig(topShine).padding.bottom = fitH - U(84);   // (the shine keeps its height at the top)
      panel.setMinSize(pw, fitH); panel.layout();
    }
    edgeFades(panel, scroller, W / 2 - pw / 2, pw);
    if (!screen.noDrag) dragScroll(scroller);                    // (a screen with a drawing board: dragging draws, it doesn't scroll)
    // (no need for a scroll bar when everything fits)
    const sb = scroller.getElement('slider');
    if (sb) sb.setVisible(scroller.isOverflow);
    root.push(panel);
    root.push(...seasonal);
    // (Rex's sizers draw their pieces in their own order: put the season's things straight back above the panel's
    //  background, so they stay behind the tiles and buttons)
    if (scene.children.moveAbove) for (const o of seasonal.slice().reverse()) scene.children.moveAbove(o, topShine);
    M.scroller = scroller;
    if (same) { popLater = []; cascade = []; cascadeBar = []; return; }
    // screen.scrollTo = an attr: open scrolled so that thing is in the middle (the maze map's "you are here" stone, Nov 21)
    if (screen.scrollTo && scroller.isOverflow) {
      const h = hits.find(x => x.it.attr === screen.scrollTo && x.inScroll);
      if (h) {
        // (only when it's out of sight at first: then whatever is at the top, like the maze's friends, stays in view)
        const top = body.getBounds().top, b = h.obj.getBounds();
        if (b.bottom - top > scroller.childVisibleHeight) {
          const want = -(b.centerY - top - scroller.childVisibleHeight / 2);
          scroller.childOY = Math.max(scroller.bottomChildOY, Math.min(0, want));
        }
      }
    }
    popNow();
    // pop in
    if (!calm()) {
      panel.setScale(0.9); panel.setAlpha(0);
      scene.tweens.add({ targets: panel, scale: 1, alpha: 1, duration: 240, ease: 'Back.easeOut' });
      if (seasonal.length) { for (const o of seasonal) o.setAlpha(0); scene.tweens.add({ targets: seasonal, alpha: 1, duration: 400, delay: 120 }); }
    }
    cascadeIn();
    M.scroller = scroller;
  }

  // Drag a finger up / down to scroll (Keith, Nov 21: "can't swipe up on phone"). Rex UI's own drag-scroller
  // never saw the finger: the tiles sit on top of it and Phaser only tells the top-most thing about a touch.
  // A finger that goes down inside the scrolling part and moves up or down more than a little moves the list
  // (a tap that barely moves is still a tap: see `moved` in the buttons). Let go while moving fast = it glides on a bit.
  // (Nov 22, Keith: "the first screen still doesn't scroll, after going into a game and back it does", on an Android
  //  phone. So this no longer goes through Phaser's pointers at all: it listens to the page's own touch / mouse events
  //  on the menu canvas and works out where the finger is from where the canvas is on the screen RIGHT NOW. Phaser
  //  measures the canvas once and keeps that, and on a phone's first load the page can still be settling.)
  function dragScroll(sc) {
    let d = null, glide = null;
    const clampOY = (oy) => Math.max(sc.bottomChildOY, Math.min(sc.topChildOY, oy));
    // a touch / mouse event -> a spot on the canvas (in canvas pixels, like everything Phaser draws)
    const spot = (e) => {
      const t = e.touches ? (e.touches[0] || e.changedTouches[0]) : e;
      if (!t) return null;
      const r = game.canvas.getBoundingClientRect();
      return { x: (t.clientX - r.left) * game.canvas.width / (r.width || 1), y: (t.clientY - r.top) * game.canvas.height / (r.height || 1) };
    };
    const down = (e) => {
      if (e.touches && e.touches.length > 1) { d = null; return; }        // (two fingers: not a scroll)
      if (!sc.scene || !sc.isOverflow || e.target !== game.canvas) return;
      const p = spot(e); if (!p) return;
      if (!sc.getBounds().contains(p.x, p.y)) return;
      // (not on a picture you drag things in, like My House's room)
      if (hits.some(h => h.drags && h.obj.active && h.obj.getBounds().contains(p.x, p.y))) return;
      if (glide) { glide.stop(); glide = null; }
      d = { x: p.x, y: p.y, oy: sc.childOY, moving: false, last: p.y, t: performance.now(), v: 0 };
    };
    const move = (e) => {
      if (!d || !sc.scene) return;
      const p = spot(e); if (!p) return;
      const dx = p.x - d.x, dy = p.y - d.y;
      if (!d.moving) {
        if (Math.abs(dy) < U(14) || Math.abs(dy) < Math.abs(dx)) return;     // (a sideways drag: a slider or a page swipe)
        d.moving = true;
      }
      const now = performance.now();
      d.v = (p.y - d.last) / Math.max(1, now - d.t); d.last = p.y; d.t = now;
      sc.childOY = clampOY(d.oy + dy);
    };
    const up = () => {
      if (d && d.moving && sc.scene && Math.abs(d.v) > 0.3 && performance.now() - d.t < 100) {
        const o = { y: sc.childOY };
        busy(600);                                               // (pacing: the glide is smooth)
        glide = scene.tweens.add({ targets: o, y: clampOY(sc.childOY + d.v * 260), duration: 450, ease: 'Cubic.easeOut',
          onUpdate: () => { if (sc.scene) sc.childOY = o.y; }, onComplete: () => { glide = null; } });
      }
      d = null;
    };
    const mouseMove = (e) => { if (d && !(e.buttons & 1)) { d = null; return; } move(e); };
    const on = [['touchstart', down, holder], ['touchmove', move, window], ['touchend', up, window], ['touchcancel', up, window],
      ['mousedown', down, holder], ['mousemove', mouseMove, window], ['mouseup', up, window]];
    for (const [type, fn, el] of on) el.addEventListener(type, fn, { capture: true, passive: true });
    sc.once('destroy', () => { for (const [type, fn, el] of on) el.removeEventListener(type, fn, { capture: true }); });
  }

  function drawTitle(screen, W, H, bw, bh, same) {
    // logo on the left and menu on the right (wide), or logo above menu (upright)
    const s = scene.rexUI.add.sizer({ x: W / 2, y: H / 2, width: U(bw), height: U(bh), orientation: wide ? 'x' : 'y',
      space: { left: U(16), right: U(16), top: U(16), bottom: U(16), item: U(20) } });
    const spec = screen.logo && logoSpec(screen.logo);
    let spot = null;
    // (Dec 17: upright, the logo and the buttons sit together in the middle of the screen, not at the top with the
    // bottom half empty, now that this is the one screen every game opens on)
    if (!wide) s.addSpace();
    if (spec) {
      // (Nov 23) an empty box keeps the logo's place in the layout; the logo's moving pieces go on top of it afterwards
      const room = logoRoom();
      spot = scene.add.rectangle(0, 0, room, room * 0.7, 0, 0);
      s.add(spot, { proportion: 0, align: 'center' });
    } else if (screen.logo) {
      const lg = pic(screen.logo, 520);
      const room = logoRoom();
      lg.setScale(room / Math.max(lg.width, lg.height));
      s.add(lg, { proportion: 0, align: 'center' });
      if (!calm()) scene.tweens.add({ targets: lg, y: '-=' + U(6), duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    const col = scene.rexUI.add.sizer({ orientation: 'y', space: { item: U(12) } });
    const width = wide ? bw * 0.42 : bw * 0.9;
    // (Dec 17: on a phone held sideways the screen is short, so the whole board shrinks and Play came out about the
    //  size of a thumbnail; there the round buttons are drawn bigger, which still fits beside the logo)
    const short = wide && innerHeight <= 440;
    for (const row of screen.rows) {
      const r = short && row.t === 'round' && !row.size ? Object.assign({}, row, { size: row.items.some(it => it.big) ? 150 : 104 }) : row;
      // (Dec 18, launch build) four small buttons there came out three and one ("Friends" alone underneath): two and two
      const n = r.items ? r.items.length : 0, gap = r.gap != null ? r.gap : 10;
      const rw = short && r.t === 'round' && r.size === 104 && n === 4 ? 2 * 104 + gap + 2 : width;
      col.add(rowObject(r, rw), { align: 'center' });
    }
    s.add(col, { proportion: wide ? 1 : 0, align: 'center' });
    if (!wide) s.addSpace();
    s.layout();
    if (spot) {
      // soft light rays right behind the logo, then the logo itself (it pops in when the screen is new)
      const rays = scene.add.image(spot.x, spot.y, 'mn-rays').setDisplaySize(spot.width * 1.5, spot.width * 1.5).setAlpha(0.9);
      if (!calm()) scene.tweens.add({ targets: rays, angle: -360, duration: 40000, repeat: -1 });
      root.push(rays, ...drawLogo(spec, spot.x, spot.y, spot.width, !same));
      scene.children.bringToTop(s);                           // (the buttons stay on top of the logo's sparkles)
    }
    root.push(s);
  }

  // ---- For screen readers (Dec 18, launch build: the accessibility check found the drawn menus can't be read) ----
  // The menu is a picture, so a screen reader finds nothing in it. Over every button that is in sight lies an invisible
  // twin made of plain page parts (role=button, its spoken name as its label), in the same place: VoiceOver/TalkBack
  // users can feel their way round the screen and double-tap, and a desktop reader lists them. The twins take no
  // finger taps (pointer-events: none) and no Tab (the menu's own Tab and arrow keys still move its ring), so nothing
  // changes for anyone else. Kept in step about twice a second (things scroll and slide in); the canvas itself is
  // hidden from readers.
  let srBox = null, srKey = '';
  function srSync() {
    if (!holder) return;
    if (!srBox) {
      srBox = document.createElement('div'); srBox.className = 'ar-sr'; srBox.setAttribute('role', 'group');
      srBox.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden';
      holder.appendChild(srBox);
    }
    const cv = game && game.canvas; if (cv && !cv.hasAttribute('aria-hidden')) cv.setAttribute('aria-hidden', 'true');
    const open = M.isOpen && ready && scene;
    const items = open ? hits.filter(h => h.obj.active && h.it.onTap && !h.slider).map(h => {
      const b = h.obj.getBounds(), say = spoken(h.it);
      let shown = say && b.centerY >= 0 && b.centerY <= game.scale.height && b.centerX >= 0 && b.centerX <= game.scale.width;
      if (shown && h.inScroll && M.scroller) { const v = M.scroller.getBounds(); shown = b.centerY >= v.top && b.centerY <= v.bottom; }
      return shown ? { h, say, x: Math.round(b.x / dpr), y: Math.round(b.y / dpr), w: Math.round(b.width / dpr), hh: Math.round(b.height / dpr) } : null;
    }).filter(Boolean) : [];
    const key = (current && current.id || '') + '|' + items.map(i => [i.say, i.x, i.y, i.w, i.hh].join(',')).join(';');
    if (key === srKey) return;
    srKey = key;
    srBox.setAttribute('aria-label', current && current.title ? String(current.title).replace(/<[^>]*>/g, '') : 'Menu');
    while (srBox.children.length > items.length) srBox.lastChild.remove();
    items.forEach((i, n) => {
      let el = srBox.children[n];
      if (!el) { el = document.createElement('div'); el.setAttribute('role', 'button'); el.tabIndex = -1; srBox.appendChild(el);
        el.addEventListener('click', () => { const t = el._hit; if (t && t.obj.active && t.it.onTap && M.isOpen) t.it.onTap(t.obj); }); }
      el._hit = i.h;
      el.setAttribute('aria-label', i.say);
      if (i.h.it.picked) el.setAttribute('aria-pressed', 'true'); else el.removeAttribute('aria-pressed');
      if (i.h.it.locked) el.setAttribute('aria-disabled', 'true'); else el.removeAttribute('aria-disabled');
      el.style.cssText = `position:absolute;opacity:0;pointer-events:none;overflow:hidden;outline:none;left:${i.x}px;top:${i.y}px;width:${i.w}px;height:${i.hh}px`;
    });
  }
  setInterval(() => { if (!document.hidden) srSync(); }, 500);

  // ---- test hooks: what can be tapped, and tap it ----
  // list(): every tappable thing on the open screen with its label + where it is (CSS pixels)
  M.list = () => hits.filter(h => h.obj.active).map(h => {
    const b = h.obj.getBounds();
    // shown = its middle is on the screen (things in the scrolling part: inside the part you can see)
    let shown = b.centerY >= 0 && b.centerY <= game.scale.height;
    if (h.inScroll && M.scroller) { const v = M.scroller.getBounds(); shown = shown && b.centerY >= v.top && b.centerY <= v.bottom; }
    return { shown, label: h.it.label || h.it.name || '', attr: h.it.attr || '', locked: !!h.it.locked, picked: !!h.it.picked,
      pic: !!(h.it.pic || h.it.img), badge: !!h.it.badge, say: spoken(h.it), pics: (h.it.meta || []).filter(m => m.svg || m.img).length,
      x: b.x / dpr, y: b.y / dpr, w: b.width / dpr, h: b.height / dpr };
  });
  // texts(): every word on the screen (tests: the contrast check in tests/test_calm.py). stroke = the dark outline's
  // thickness in CSS px (words with a thick outline read on any color); x/y/w/h in CSS px; shown = in sight.
  M.texts = () => {
    if (!scene) return [];
    const v = M.scroller && M.scroller.active ? M.scroller.getBounds() : null;
    return scene.children.list.filter(o => o.type === 'Text' && o.active && o.visible && o.text && o.alpha > 0.5).map(o => {
      const b = o.getBounds();
      let shown = b.top >= 0 && b.bottom <= game.scale.height;
      if (v && o.mask) shown = shown && b.top >= v.top && b.bottom <= v.bottom;
      return { text: o.text, color: o.style.color, stroke: (o.style.strokeThickness || 0) / dpr, size: parseFloat(o.style.fontSize) / dpr,
        shown, x: b.x / dpr, y: b.y / dpr, w: b.width / dpr, h: b.height / dpr };
    });
  };
  M.screen = () => current ? current.id || '' : '';
  M.current = () => current;          // (tests: the open screen's description)
  // tap(what): the first thing whose label or attr matches (a string), or the n-th tile (a number)
  M.tap = (what) => {
    const h = typeof what === 'number' ? hits.filter(x => x.it.name != null)[what] : hits.find(x => x.it.attr === what || x.it.label === what || x.it.name === what);
    if (h && h.it.onTap) { h.it.onTap(h.obj); return true; }
    return false;
  };
  // a little "no" wiggle on something that was tapped (a button that can't do that yet)
  M.wiggle = (o) => {
    if (!o || !scene || !o.active) return;
    const kids = (o.getChildren ? o.getChildren() : [o]).filter(c => c.setAngle);
    const a = calm() ? 3 : 6;                       // (calm: a smaller, single wiggle)
    scene.tweens.add({ targets: kids, angle: { from: -a, to: a }, duration: 60, yoyo: true, repeat: calm() ? 0 : 2, onComplete: () => kids.forEach(c => c.active && c.setAngle(0)) });
  };
  // does the open screen hide the game picture completely? (title screens: their own color all over; the kit then
  // doesn't draw the game behind it, see the loop in shared.js)
  M.covers = () => !!(current && current.look === 'title');
  M.boot = boot;
  M._game = () => game;            // (debugging)
})();
