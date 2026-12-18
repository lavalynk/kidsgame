// =====================================================================
// Potion Quest - the places (Dec 16, 2026, Keith: "a highly optimized visual upgrade"). Loaded before art.js.
//
// A place is a stack of see-through pictures ("layers") that slide at different speeds, so it looks deep:
//   sky -> clouds -> far (mountains, castles) -> hills -> mid (trees, houses, pillars) -> ground -> [the heroes] -> front
// FAST: every layer is painted ONCE into a hidden canvas, exactly as sharp as the screen needs, and then only
// copied (and only the rows that have paint: Arcade.draw.layer). The few live things (windmill sails, torch
// flames, butterflies, snow...) are small and worked out from the clock; they stand still in Calm motion.
// Things far away are pale and have soft edges; only what you can touch has the thick dark outline, so the
// heroes and baddies always stand out.
//
// A layer is W wide and repeats for ever: near(x, w, fn) paints a thing again one strip to the left / right, so
// something on the edge joins up with itself.
// =====================================================================
window.QuestScenery = (function () {
  'use strict';
  const { draw } = Arcade, TAU = Math.PI * 2, INK = '#2b2b2b';
  const { sin, cos, max, min, abs, PI } = Math;

  const THEMES = {
    meadow: { sky: ['#4fb2f5', '#a9defb', '#fff1cf'], far: '#9be38a', path: '#f2d9a0' },
    woods:  { sky: ['#1f7f86', '#57bfa8', '#d5f5c8'], far: '#57b889', path: '#d9c79a' },
    castle: { sky: ['#5b4fa8', '#e9849b', '#ffd9a0'], far: '#c9a7e8', path: '#e6ebf0' },
    snow:   { sky: ['#4b7be0', '#a5cbff', '#f3f4ff'], far: '#b7c9ef', path: '#cfe6f7' },
    // (Dec 17: the new lands for levels 5 to 15) one of the places above, painted once through a color filter
    // (base = which place, tint = the canvas filter; a browser without canvas filters just shows the plain place)
    icewoods: { base: 'woods', tint: 'hue-rotate(45deg) saturate(0.55) brightness(1.18)', sky: ['#3d78c9', '#9cc7f0', '#eef6ff'], far: '#a9c8e8', path: '#dfeaf2' },
    autumn:   { base: 'woods', tint: 'hue-rotate(-80deg) saturate(1.25)', sky: ['#d9603b', '#f3a65a', '#ffe3b0'], far: '#d99a4e', path: '#e8c48c' },
    harvest:  { base: 'meadow', tint: 'hue-rotate(-48deg) saturate(1.2)', sky: ['#f08a4b', '#f9c784', '#fff0cf'], far: '#d6b25e', path: '#f2d39a' },
    candy:    { base: 'meadow', tint: 'hue-rotate(255deg) saturate(1.15) brightness(1.05)', sky: ['#ff8fc8', '#ffc2e2', '#fff0f8'], far: '#f7a8d8', path: '#ffe3f1' },
    sky:      { base: 'castle', tint: 'hue-rotate(160deg) brightness(1.2) saturate(0.9)', sky: ['#5fa8f0', '#a8d8ff', '#ffffff'], far: '#bfe3f7', path: '#f2f8ff' },
    gloom:    { base: 'castle', tint: 'hue-rotate(25deg) brightness(0.72) saturate(0.85)', sky: ['#24164a', '#4b2c7a', '#8a5fb0'], far: '#5e4688', path: '#9b8fb5' },
  };
  const baseOf = (th) => (THEMES[th] && THEMES[th].base) || th;
  const SIZE = { clouds: 1200, far: 960, hills: 1200, mid: 1280, ground: 960, front: 1100 };
  const SPEED = { clouds: 0.05, far: 0.12, hills: 0.28, mid: 0.58, ground: 1, front: 1.35 };

  // ---- little paint helpers ----
  const dice = (seed) => { let r = seed; return () => (r = (r * 16807) % 2147483647) / 2147483647; };
  function ink(c, w = 4, col = INK) { c.lineWidth = w; c.strokeStyle = col; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
  function fill(c, col) { c.fillStyle = col; c.fill(); }
  function near(x, w, size, fn) { for (const q of [x - size, x, x + size]) if (q > -w && q < size + w) fn(q); }
  const up = (c, y0, y1, ...cols) => { const g = c.createLinearGradient(0, y0, 0, y1); cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k)); return g; };
  const oval = (c, x, y, rx, ry, col, r = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, r, 0, TAU); fill(c, col); };
  const box = (c, x, y, w, h, r, col, line, lw = 4) => { c.beginPath(); c.roundRect(x, y, w, h, r); fill(c, col); if (line) ink(c, lw, line); };
  // a row of hills that joins up with itself: n waves in the strip
  function ridge(c, W, H, y, waves, col) {
    c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) c.lineTo(x, y + waves.reduce((s, [n, a, p]) => s + sin(x / W * TAU * n + p) * a, 0));
    c.lineTo(W, H); c.closePath(); fill(c, col);
  }
  const ridgeAt = (x, W, y, waves) => y + waves.reduce((s, [n, a, p]) => s + sin(x / W * TAU * n + p) * a, 0);
  // a leafy ball made of bumps, lit from the top left
  function leaves(c, x, y, r, cols, line) {
    const bumps = [[0, -0.5, 0.72], [-0.68, -0.02, 0.6], [0.68, -0.02, 0.6], [-0.34, 0.34, 0.54], [0.36, 0.34, 0.54]];
    if (line) for (const [a, b, k] of bumps) { c.beginPath(); c.arc(x + a * r, y + b * r, k * r + 4, 0, TAU); fill(c, line); }
    for (const [a, b, k] of bumps) { c.beginPath(); c.arc(x + a * r, y + b * r, k * r, 0, TAU); fill(c, cols[0]); }
    for (const [a, b, k] of bumps) { c.beginPath(); c.arc(x + a * r - r * 0.06, y + b * r - r * 0.1, k * r * 0.8, 0, TAU); fill(c, cols[1]); }
    for (const [a, b, k] of bumps.slice(0, 3)) { c.beginPath(); c.arc(x + a * r - r * 0.14, y + b * r - r * 0.2, k * r * 0.46, 0, TAU); fill(c, cols[2]); }
  }
  function tuft(c, x, y, h, col) { for (const k of [-1, 0, 1]) { c.beginPath(); c.moveTo(x - 4 + k * 4, y + 2); c.quadraticCurveTo(x + k * 5, y - h * 0.6, x + k * h * 0.5, y - h * (k ? 0.8 : 1)); c.quadraticCurveTo(x + k * 6 + 3, y - h * 0.4, x + 4 + k * 4, y + 2); fill(c, col); } }
  function flower(c, x, y, r, col, line) { for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x + cos(k * 1.257 - 1.57) * r, y + sin(k * 1.257 - 1.57) * r * 0.85, r * 0.72, 0, TAU); fill(c, col); if (line) ink(c, 2.4); } c.beginPath(); c.arc(x, y, r * 0.6, 0, TAU); fill(c, '#ffd166'); if (line) ink(c, 2); }
  function fir(c, x, y, h, cols, snow) {
    box(c, x - h * 0.05, y - h * 0.16, h * 0.1, h * 0.18, 2, cols[2]);
    for (const [b, w, k] of [[0.1, 0.34, 0.42], [0.34, 0.27, 0.38], [0.58, 0.19, 0.42]]) {
      c.beginPath(); c.moveTo(x - w * h, y - b * h); c.quadraticCurveTo(x - w * h * 0.35, y - (b + k * 0.45) * h, x, y - (b + k) * h); c.quadraticCurveTo(x + w * h * 0.35, y - (b + k * 0.45) * h, x + w * h, y - b * h); c.quadraticCurveTo(x, y - (b - 0.07) * h, x - w * h, y - b * h); c.closePath(); fill(c, cols[0]);
      c.beginPath(); c.moveTo(x - w * h, y - b * h); c.quadraticCurveTo(x - w * h * 0.35, y - (b + k * 0.45) * h, x, y - (b + k) * h); c.quadraticCurveTo(x - w * h * 0.1, y - (b + 0.1) * h, x - w * h * 0.3, y - (b - 0.02) * h); c.closePath(); fill(c, snow || cols[1]);
    }
  }
  function house(c, x, y, s, wall, roof, line) {
    c.save(); c.translate(x, y); c.scale(s, s);
    box(c, 34, -116, 14, 34, 2, '#b98b6b', line); box(c, -44, -60, 88, 60, 3, wall, line);
    c.fillStyle = 'rgba(60,40,90,0.16)'; c.fillRect(-42, -58, 18, 56);
    c.beginPath(); c.moveTo(-60, -54); c.lineTo(-24, -104); c.lineTo(30, -104); c.lineTo(60, -54); c.closePath(); fill(c, roof); if (line) ink(c, 4, line);
    c.beginPath(); c.moveTo(-40, -70); c.lineTo(44, -70); c.moveTo(-30, -86); c.lineTo(34, -86); ink(c, 3, 'rgba(60,20,40,0.28)');
    box(c, -14, -38, 24, 38, 11, '#8d5524', line, 3.4); c.beginPath(); c.arc(4, -18, 2.4, 0, TAU); fill(c, '#ffd166');
    box(c, 18, -42, 18, 17, 3, '#fff0a8', line, 3.4); box(c, -36, -42, 16, 17, 3, '#fff0a8', line, 3.4);
    c.restore();
  }
  // towers seen from far away
  function tower(c, x, y, w, h, wall, shade, roof) {
    c.fillStyle = wall; c.fillRect(x, y - h, w, h); c.fillStyle = shade; c.fillRect(x, y - h, w * 0.35, h);
    c.beginPath(); c.moveTo(x - 7, y - h + 2); c.lineTo(x + w / 2, y - h - w * 1.15); c.lineTo(x + w + 7, y - h + 2); c.closePath(); fill(c, roof);
  }
  function mushroom(c, x, y, s, cap, dark, line, lw = 4) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.beginPath(); c.moveTo(-18, 2); c.quadraticCurveTo(-10, -40, -14, -88); c.lineTo(14, -88); c.quadraticCurveTo(10, -40, 20, 2); c.closePath(); fill(c, '#fff0cf'); if (line) ink(c, lw, line);
    c.beginPath(); c.moveTo(-17, 0); c.quadraticCurveTo(-9, -40, -13, -86); c.lineTo(-5, -86); c.quadraticCurveTo(-3, -40, -6, 0); c.closePath(); fill(c, 'rgba(120,80,60,0.22)');
    c.beginPath(); c.ellipse(0, -84, 78, 17, 0, 0, TAU); fill(c, '#ffe3b0'); if (line) ink(c, lw, line);
    for (let i = -6; i <= 6; i++) { c.beginPath(); c.moveTo(i * 2, -80); c.lineTo(i * 11, -74 + abs(i)); ink(c, 2, 'rgba(190,120,70,0.45)'); }
    c.beginPath(); c.moveTo(-84, -84); c.quadraticCurveTo(-78, -172, 0, -174); c.quadraticCurveTo(78, -172, 84, -84); c.quadraticCurveTo(0, -112, -84, -84); c.closePath(); fill(c, cap); if (line) ink(c, lw, line);
    c.beginPath(); c.moveTo(-80, -88); c.quadraticCurveTo(0, -116, 80, -88); c.quadraticCurveTo(50, -124, 0, -126); c.quadraticCurveTo(-50, -124, -80, -88); fill(c, dark);
    for (const [a, b, r] of [[-38, -132, 12], [6, -152, 10], [40, -134, 13], [-4, -126, 6], [-60, -108, 7], [62, -108, 6]]) oval(c, a, b, r, r * 0.8, '#fff8e6');
    c.beginPath(); c.arc(-14, -110, 52, -2.5, -1.8); ink(c, 7, 'rgba(255,255,255,0.5)');
    c.restore();
  }
  function banner(c, x, y, h, col) { c.beginPath(); c.moveTo(x - 17, y); c.lineTo(x + 17, y); c.lineTo(x + 17, y + h); c.lineTo(x, y + h - 14); c.lineTo(x - 17, y + h); c.closePath(); fill(c, col); ink(c, 3.4); c.fillStyle = 'rgba(0,0,0,0.16)'; c.fillRect(x - 15, y + 2, 9, h - 10); draw.star(c, x, y + h * 0.42, 9, '#ffd166', 2); }

  // ---------------------------------------------------------------
  // What each layer shows. c = the canvas, W = strip width, T = where the ground starts, H = the picture's height
  // ---------------------------------------------------------------
  const PAINT = {
    clouds(c, W, T, H, th) {
      if (th === 'woods') return;        // (no sky to see under the trees)
      const r = dice(th.length * 77 + 5), [lo, hi] = { meadow: ['#dcefff', '#ffffff'], woods: ['#8fd9c0', '#b5ead0'], castle: ['#f29aa8', '#ffd2b8'], snow: ['#cfdffb', '#ffffff'] }[th];
      for (let i = 0; i < 6; i++) {
        const x = i * 200 + r() * 70, y = 46 + r() * 110, s = 0.55 + r() * 0.65;
        near(x, 130, W, (q) => {
          const puff = [[-58, 6, 24], [-30, -10, 32], [6, -22, 38], [42, -8, 30], [66, 6, 22]];
          for (const [a, b, k] of puff) oval(c, q + a * s, y + b * s + 5 * s, k * s, k * s * 0.86, lo);
          c.beginPath(); c.roundRect(q - 80 * s, y + 4 * s, 166 * s, 24 * s, 12 * s); fill(c, lo);
          for (const [a, b, k] of puff) oval(c, q + a * s - 2, y + b * s, k * s * 0.9, k * s * 0.74, hi);
        });
      }
    },
    far(c, W, T, H, th) {
      if (th === 'meadow' || th === 'snow') {
        const [a, b, cap] = th === 'meadow' ? ['#8fb9e8', '#a9cdf3', '#eef7ff'] : ['#7f9fe0', '#9dbaf0', '#ffffff'];
        for (const [x, w, h] of th === 'meadow' ? [[120, 300, 150], [330, 380, 205], [610, 330, 165], [830, 300, 130]] : [[70, 340, 220], [300, 360, 170], [540, 420, 275], [800, 340, 190]]) near(x, w, W, (q) => {
          c.beginPath(); c.moveTo(q - w / 2, T); c.lineTo(q, T - h); c.lineTo(q + w / 2, T); c.closePath(); fill(c, a);
          c.beginPath(); c.moveTo(q - w / 2, T); c.lineTo(q, T - h); c.lineTo(q + w * 0.05, T - h * 0.55); c.lineTo(q - w * 0.05, T - h * 0.3); c.lineTo(q + w * 0.04, T); c.closePath(); fill(c, b);
          c.beginPath(); c.moveTo(q, T - h); c.lineTo(q - w * 0.15, T - h * 0.7); c.lineTo(q - w * 0.08, T - h * 0.74); c.lineTo(q - w * 0.03, T - h * 0.63); c.lineTo(q + w * 0.05, T - h * 0.74); c.lineTo(q + w * 0.15, T - h * 0.7); c.closePath(); fill(c, cap);
        });
        if (th === 'meadow') for (const [x, w, h] of [[465, 20, 74], [490, 34, 52], [528, 24, 96], [556, 18, 62]]) tower(c, x, T - 46, w, h, '#b9c8ee', '#a2b4e2', '#8b86d6');      // the castle you're walking to
        c.fillStyle = up(c, T - 130, T, 'rgba(255,255,255,0)', th === 'meadow' ? 'rgba(226,244,220,0.9)' : 'rgba(236,243,255,0.9)'); c.fillRect(0, T - 130, W, 130);          // haze
      } else if (th === 'woods') {
        const r = dice(31);
        for (let i = 0; i < 15; i++) { const x = i * 64 + r() * 30, w = 14 + r() * 20; near(x, 60, W, (q) => { c.beginPath(); c.moveTo(q - w, T); c.quadraticCurveTo(q - w * 0.4, T - 90, q - w * 0.45, 0); c.lineTo(q + w * 0.45, 0); c.quadraticCurveTo(q + w * 0.4, T - 90, q + w, T); c.closePath(); fill(c, i % 2 ? '#57b59c' : '#66c2a4'); }); }
        for (let i = 0; i < 13; i++) near(i * 74 + 20, 80, W, (q) => oval(c, q, 6 + (i % 3) * 12, 66, 34, '#4aa890'));
        c.fillStyle = up(c, T - 170, T, 'rgba(213,245,200,0)', 'rgba(213,245,200,0.85)'); c.fillRect(0, T - 170, W, 170);
      } else {
        for (const [x, w, h] of [[40, 34, 120], [76, 90, 80], [160, 46, 190], [208, 120, 105], [322, 54, 235], [380, 100, 120], [474, 40, 165], [640, 36, 110], [680, 80, 70], [764, 44, 150], [850, 60, 90]]) {
          if (w > 70) { c.fillStyle = '#b26b9b'; c.fillRect(x, T - h, w, h); for (let k = 0; k < w - 6; k += 18) c.fillRect(x + k, T - h - 9, 10, 10); } else tower(c, x, T, w, h, '#c27aa5', '#a9648f', '#7a4b93');
          for (let k = 0; k < h - 50; k += 46) box(c, x + w / 2 - 4, T - h + 22 + k, 8, 13, 4, '#ffe08a');
        }
        c.fillStyle = up(c, T - 120, T, 'rgba(255,200,150,0)', 'rgba(255,205,160,0.75)'); c.fillRect(0, T - 120, W, 120);
      }
    },
    hills(c, W, T, H, th) {
      const r = dice(91);
      if (th === 'meadow') {
        const A = [[2, 16, 0], [3, 8, 2]], B = [[1, 17, 3], [4, 7, 1]];
        ridge(c, W, T + 4, T - 62, A, up(c, T - 90, T, '#a5dd86', '#86cb6f'));
        for (let i = 0; i < 18; i++) { const x = r() * W, y = ridgeAt(x, W, T - 62, A), k = 7 + r() * 6; near(x, 20, W, (q) => { oval(c, q, y - 2, k, k * 1.15, '#6fb862'); oval(c, q - 2, y - 5, k * 0.6, k * 0.7, '#8bd076'); }); }
        ridge(c, W, T + 4, T - 30, B, up(c, T - 56, T, '#8fd46c', '#6cbd56'));
        c.save(); c.globalAlpha = 0.35; for (const [x, w] of [[180, 110], [760, 140]]) for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(x + i * w / 6, T + 2); c.quadraticCurveTo(x + i * w / 6 + 14, T - 22, x + i * w / 7 + 24, ridgeAt(x + i * w / 7 + 24, W, T - 26, B)); ink(c, 5, '#e9d76a'); } c.restore();
        for (const [x, s, rf] of [[90, 0.36, '#e76f6f'], [560, 0.42, '#f29e5c'], [625, 0.32, '#c77dff']]) house(c, x, ridgeAt(x, W, T - 24, B), s, '#fff3dc', rf);
        // the windmill's tower (its sails turn: live())
        const wx = MILL.x, wy = T - 40; c.beginPath(); c.moveTo(wx - 17, wy + 12); c.lineTo(wx - 11, wy - 56); c.lineTo(wx + 11, wy - 56); c.lineTo(wx + 17, wy + 12); c.closePath(); fill(c, '#fff3dc'); c.beginPath(); c.moveTo(wx - 17, wy + 12); c.lineTo(wx - 11, wy - 56); c.lineTo(wx - 4, wy - 56); c.lineTo(wx - 7, wy + 12); c.closePath(); fill(c, '#e2cfae'); c.beginPath(); c.moveTo(wx - 14, wy - 54); c.lineTo(wx, wy - 76); c.lineTo(wx + 14, wy - 54); c.closePath(); fill(c, '#e76f6f'); box(c, wx - 5, wy - 8, 10, 16, 5, '#8d5524');
      } else if (th === 'woods') {
        for (let i = 0; i < 9; i++) { const x = i * 134 + r() * 50, s = 0.5 + r() * 0.35; near(x, 90, W, (q) => mushroom(c, q, T + 4, s, i % 3 === 0 ? '#e58aa0' : i % 3 === 1 ? '#b69ae0' : '#f0b277', i % 3 === 0 ? '#cb6c86' : i % 3 === 1 ? '#967ac4' : '#d8935a')); }
        for (let i = 0; i < 20; i++) near(i * 62 + r() * 20, 60, W, (q) => leaves(c, q, T + 2 - (i % 3) * 5, 28 + (i % 4) * 5, ['#3b9b76', '#48ab82', '#5fc095']));
        c.fillStyle = up(c, T - 80, T, 'rgba(190,240,190,0)', 'rgba(190,240,190,0.45)'); c.fillRect(0, T - 80, W, 80);
      } else if (th === 'castle') {          // the sea far below the bridge, with rocks
        c.fillStyle = up(c, T - 70, T, '#e7a0a8', '#7d6bc0'); c.fillRect(0, T - 66, W, 70);
        for (let i = 0; i < 30; i++) { const x = r() * W, y = T - 60 + r() * 54; near(x, 60, W, (q) => oval(c, q, y, 12 + r() * 26, 1.8, 'rgba(255,235,205,0.65)')); }
        for (const [x, w, h] of [[150, 120, 64], [520, 90, 40], [900, 150, 78]]) near(x, w, W, (q) => { c.beginPath(); c.moveTo(q - w / 2, T + 4); c.lineTo(q - w * 0.3, T - h * 0.8); c.lineTo(q - w * 0.05, T - h); c.lineTo(q + w * 0.2, T - h * 0.6); c.lineTo(q + w / 2, T + 4); c.closePath(); fill(c, '#6f5aa0'); c.beginPath(); c.moveTo(q - w * 0.05, T - h); c.lineTo(q + w * 0.2, T - h * 0.6); c.lineTo(q + w / 2, T + 4); c.lineTo(q + w * 0.12, T + 4); c.closePath(); fill(c, '#8a70b8'); });
      } else {
        ridge(c, W, T + 4, T - 60, [[2, 20, 1], [5, 6, 0]], up(c, T - 90, T, '#dbe8ff', '#b9d0f5'));
        for (let i = 0; i < 22; i++) { const x = i * 55 + r() * 30, h = 62 + r() * 46; near(x, 40, W, (q) => fir(c, q, T - 26 + (i % 3) * 9, h, ['#6d9fc4', '#8ab8d8', '#6f7fae'], '#eef5ff')); }
        ridge(c, W, T + 4, T - 18, [[3, 7, 0], [1, 5, 2]], up(c, T - 34, T, '#ffffff', '#d6e5fb'));
      }
    },
    mid(c, W, T, H, th) {
      const r = dice(17);
      if (th === 'meadow') {
        // a fence, then hedges, trees, a cottage, a hay bale
        for (let x = 0; x < W; x += 40) { box(c, x + 12, T - 40, 10, 44, 4, '#e8c48f', '#7d5a38', 3); }
        for (const y of [T - 32, T - 16]) { c.fillStyle = '#7d5a38'; c.fillRect(0, y - 1.5, W, 10); c.fillStyle = '#f2d5a4'; c.fillRect(0, y, W, 7); }
        for (const x of [40, 400, 700, 1010]) near(x, 90, W, (q) => { leaves(c, q, T - 14, 34, ['#4e9e49', '#62b858', '#85d06f'], '#2f6b3c'); leaves(c, q + 46, T - 8, 26, ['#4e9e49', '#62b858', '#85d06f'], '#2f6b3c'); });
        for (const [x, s, k] of [[230, 1, 1], [560, 0.86, 0], [1130, 1.1, 1]]) near(x, 110, W, (q) => {
          c.beginPath(); c.moveTo(q - 17 * s, T + 4); c.quadraticCurveTo(q - 8 * s, T - 40 * s, q - 11 * s, T - 96 * s); c.lineTo(q + 11 * s, T - 96 * s); c.quadraticCurveTo(q + 8 * s, T - 40 * s, q + 19 * s, T + 4); c.closePath(); fill(c, '#a87348'); ink(c, 4.5, '#4d3320');
          c.beginPath(); c.moveTo(q - 14 * s, T); c.quadraticCurveTo(q - 6 * s, T - 40 * s, q - 8 * s, T - 90 * s); c.lineTo(q - 2 * s, T - 90 * s); c.quadraticCurveTo(q, T - 40 * s, q - 4 * s, T); c.closePath(); fill(c, '#85562f');
          leaves(c, q, T - 142 * s, 70 * s, ['#3f9244', '#58b353', '#86d36c'], '#2a5f37');
          if (k) for (const [a, b] of [[-42, -138], [10, -176], [44, -130], [-8, -118], [26, -150]]) { draw.circle(c, q + a * s, T + b * s, 7.5, '#ef476f', 2.6); oval(c, q + a * s - 2, T + b * s - 2.5, 2, 2, '#ffd0da'); }
        });
        house(c, 850, T + 4, 1.12, '#fff3dc', '#e76f6f', INK);
        box(c, 936, T - 44, 62, 48, 22, '#f2c14e', '#7d5a38', 4); c.beginPath(); c.arc(967, T - 20, 14, 0, 5); ink(c, 3, '#c98a2b');
      } else if (th === 'woods') {
        for (const [x, s] of [[70, 1], [690, 1.15]]) near(x, 130, W, (q) => {          // giant old trunks
          c.beginPath(); c.moveTo(q - 78 * s, T + 4); c.quadraticCurveTo(q - 34 * s, T - 30, q - 34 * s, T - 130); c.lineTo(q - 40 * s, 0); c.lineTo(q + 40 * s, 0); c.lineTo(q + 34 * s, T - 130); c.quadraticCurveTo(q + 36 * s, T - 30, q + 84 * s, T + 4); c.closePath(); fill(c, '#7b5a4a'); ink(c, 5, '#33262a');
          c.beginPath(); c.moveTo(q - 70 * s, T + 2); c.quadraticCurveTo(q - 28 * s, T - 30, q - 30 * s, T - 130); c.lineTo(q - 36 * s, 0); c.lineTo(q - 14 * s, 0); c.quadraticCurveTo(q - 12 * s, T - 100, q - 30 * s, T + 2); c.closePath(); fill(c, '#5d4238');
          for (const [a, b, l] of [[6, 60, 70], [20, 150, 60], [2, 210, 50]]) { c.beginPath(); c.moveTo(q + a * s, b); c.quadraticCurveTo(q + (a + 7) * s, b + l / 2, q + a * s, b + l); ink(c, 4, '#5d4238'); }
          box(c, q - 17, T - 42, 36, 46, 18, '#e0a15e', '#33262a', 4.5); draw.circle(c, q + 11, T - 18, 2.6, '#ffd166', 2); box(c, q - 13, T - 108, 28, 28, 14, '#ffe08a', '#33262a', 4.5); c.beginPath(); c.moveTo(q + 1, T - 108); c.lineTo(q + 1, T - 80); c.moveTo(q - 13, T - 94); c.lineTo(q + 15, T - 94); ink(c, 3.4, '#33262a');      // somebody lives in this tree: a little door + a lit window
          for (const [a, b] of [[-40, 44], [38, 92]]) { c.beginPath(); c.ellipse(q + a * s, T - b, 24, 9, 0, PI, TAU); c.closePath(); fill(c, '#ffb55f'); ink(c, 3.5, '#33262a'); }
        });
        for (const [x, s, a, b] of [[280, 1.05, '#ef476f', '#c22f55'], [440, 0.66, '#ffa94d', '#dd7f22'], [930, 1.2, '#b57bf0', '#8e54cc'], [1110, 0.7, '#ef476f', '#c22f55']]) mushroom(c, x, T + 4, s, a, b, '#33262a');
        for (let i = 0; i < 11; i++) near(i * 118 + r() * 40, 60, W, (q) => leaves(c, q, T - 4, 22 + (i % 3) * 6, ['#2a7a56', '#37946a', '#57b585'], '#1d4b3a'));
      } else if (th === 'castle') {
        // the bridge's stone wall with arches of sky, posts with torches, flags
        c.fillStyle = '#4a3f66'; c.fillRect(0, T - 58, W, 16); c.fillStyle = '#b8b2cf'; c.fillRect(0, T - 55, W, 10); c.fillStyle = '#d9d5ea'; c.fillRect(0, T - 55, W, 4);
        for (let x = 0; x < W; x += 40) { c.beginPath(); c.moveTo(x + 14, T + 4); c.lineTo(x + 16, T - 42); c.lineTo(x + 28, T - 42); c.lineTo(x + 30, T + 4); c.closePath(); fill(c, '#aaa3c6'); ink(c, 3, '#4a3f66'); }
        c.fillStyle = '#4a3f66'; c.fillRect(0, T - 12, W, 16); c.fillStyle = '#9d95bd'; c.fillRect(0, T - 9, W, 13);
        for (const x of POSTS) {
          box(c, x - 27, T - 152, 54, 158, 4, '#c3bdd8', INK, 4.5); c.fillStyle = '#9d95bd'; c.fillRect(x - 24, T - 149, 17, 152);
          for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(x - 24, T - 122 + k * 28); c.lineTo(x + 24, T - 122 + k * 28); c.moveTo(x + (k % 2 ? 8 : -6), T - 122 + k * 28); c.lineTo(x + (k % 2 ? 8 : -6), T - 94 + k * 28); ink(c, 2.4, 'rgba(60,45,95,0.45)'); }
          box(c, x - 35, T - 168, 70, 20, 4, '#dcd8ea', INK, 4.5);
          box(c, x - 4, T - 112, 8, 34, 3, '#6b4423', INK, 3); box(c, x - 11, T - 120, 22, 12, 3, '#8a99a8', INK, 3);                                                   // a torch (its flame is live)
        }
        for (const x of [320, 960]) { c.beginPath(); c.moveTo(x, T); c.lineTo(x, T - 190); ink(c, 9); c.beginPath(); c.moveTo(x, T); c.lineTo(x, T - 190); ink(c, 4.5, '#ffd166'); draw.circle(c, x, T - 196, 8, '#ffd166', 3.5); banner(c, x + 22, T - 184, 92, x < 500 ? '#4c8dff' : '#ef476f'); c.beginPath(); c.moveTo(x, T - 184); c.lineTo(x + 42, T - 184); ink(c, 5); }
      } else {
        for (const [x, h] of [[110, 230], [330, 175], [640, 250], [1010, 205], [1180, 165]]) near(x, 110, W, (q) => {
          c.save(); c.shadowColor = '#1f3f5c'; for (const [a, b] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) { c.save(); c.translate(a, b); fir(c, q, T + 4, h, ['#1f3f5c', '#1f3f5c', '#1f3f5c'], '#1f3f5c'); c.restore(); } c.restore();
          fir(c, q, T + 4, h, ['#2f7d78', '#4aa093', '#7d5a48'], '#f7fbff');
        });
        // a log cabin with a lit window, and lanterns on posts
        c.save(); c.translate(820, T + 4);
        box(c, -62, -62, 124, 62, 4, '#a5713f', INK, 4.5); for (const y of [-48, -32, -16]) { c.beginPath(); c.moveTo(-58, y); c.lineTo(58, y); ink(c, 3, '#6d4522'); }
        box(c, 26, -128, 18, 44, 2, '#9aa5b5', INK, 4); c.beginPath(); c.moveTo(-80, -56); c.quadraticCurveTo(-40, -86, 0, -122); c.quadraticCurveTo(40, -86, 80, -56); c.quadraticCurveTo(0, -76, -80, -56); c.closePath(); fill(c, '#ffffff'); ink(c, 4.5); c.beginPath(); c.moveTo(-74, -58); c.quadraticCurveTo(0, -78, 74, -58); c.quadraticCurveTo(0, -94, -74, -58); fill(c, '#cfe0f7');
        box(c, -46, -46, 30, 28, 4, '#ffe08a', INK, 4); c.beginPath(); c.moveTo(-31, -46); c.lineTo(-31, -18); c.moveTo(-46, -32); c.lineTo(-16, -32); ink(c, 3); box(c, 12, -46, 28, 46, 12, '#7d4f2a', INK, 4); c.restore();
        for (const x of LAMPS) { box(c, x - 4, T - 86, 8, 90, 3, '#5d6c86', INK, 3.2); box(c, x - 12, T - 112, 24, 26, 5, '#ffe9a8', INK, 3.6); c.beginPath(); c.moveTo(x - 17, T - 111); c.lineTo(x, T - 126); c.lineTo(x + 17, T - 111); c.closePath(); fill(c, '#ffffff'); ink(c, 3.6); }
        for (const x of [0, 230, 500, 920]) near(x, 90, W, (q) => { c.beginPath(); c.ellipse(q, T + 4, 78, 24, 0, PI, TAU); c.closePath(); fill(c, '#f4f9ff'); ink(c, 3.4, '#88a5cf'); });
      }
    },
    ground(c, W, T, H, th) {          // (here 0 = the top of the ground)
      const h = H - T, r = dice(53);
      if (th === 'castle') {
        c.fillStyle = up(c, 0, h, '#a59dbf', '#d4cfe4', '#c3bdd8'); c.fillRect(0, 0, W, h);
        // big flagstones: rows get taller towards you
        let y = 24, row = 0; for (const dh of [24, 30, 36, 44, 52]) { for (let x = -60 + (row % 2) * 40; x < W + 60; x += 80) if (x >= 0 && x + 80 <= W && r() < 0.6) { c.globalAlpha = 0.5; box(c, x + 3, y + 3, 74, dh - 6, 5, r() < 0.5 ? '#e6e2f2' : '#b7b0ce'); c.globalAlpha = 1; }
          c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); for (let x = (row % 2) * 40 + 20; x < W; x += 80) { c.moveTo(x, y); c.lineTo(x - 5, y + dh); } ink(c, 2.6, 'rgba(80,65,120,0.38)'); y += dh; row++; }
        c.fillStyle = '#8c83ad'; c.fillRect(0, 0, W, 22); c.fillStyle = '#b3abcd'; c.fillRect(0, 0, W, 9); c.beginPath(); c.moveTo(0, 22); c.lineTo(W, 22); ink(c, 3.4, '#4a3f66');
        c.fillStyle = 'rgba(255,190,120,0.16)'; for (const x of [160, 480, 800]) { c.beginPath(); c.ellipse(x, 100, 130, 46, 0, 0, TAU); c.fill(); }      // torch light on the stones
        return;
      }
      const [g0, g1, g2, p0, p1, pe, tu] = { meadow: ['#8bd660', '#6cc04a', '#57a83f', '#f7dfa8', '#e5bd7c', '#c99c5d', '#57a83f'], woods: ['#5fbf7e', '#3f9d68', '#2c7d52', '#d3b98a', '#b5966a', '#8d7150', '#2c7d52'], snow: ['#ffffff', '#e6f1ff', '#cfe2fa', '#d6ecff', '#a9d2f2', '#82b3de', '#d2e4fb'] }[th];
      c.fillStyle = up(c, 0, h, g0, g1, g0, g2); c.fillRect(0, 0, W, h);
      // the path, with a wavy edge and a soft step down into it
      const edge = (y, a, p) => { c.moveTo(0, y); for (let x = 0; x <= W; x += 10) c.lineTo(x, y + sin(x / W * TAU * 4 + p) * a + sin(x / W * TAU * 11 + p) * a * 0.4); };
      const road = (d, col) => { c.beginPath(); edge(34 + d, 3.5, 0); for (let x = W; x >= 0; x -= 10) c.lineTo(x, h - 30 - d * 0.4 + sin(x / W * TAU * 3) * 4); c.closePath(); fill(c, col); };
      road(0, pe); road(5, up(c, 34, h - 30, p1, p0, p0, p1));
      if (th === 'snow') {                     // shiny ice
        for (let i = 0; i < 16; i++) { const x = r() * W, y = 52 + r() * 108, l = 30 + r() * 70; c.beginPath(); c.moveTo(x, y); c.lineTo(min(W - 2, x + l), y - l * 0.12); ink(c, 3 + r() * 5, 'rgba(255,255,255,0.75)'); }
        for (let i = 0; i < 5; i++) { const x = 90 + i * 190, y = 70 + r() * 80; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 20, y + 7); c.lineTo(x + 34, y + 1); c.moveTo(x + 20, y + 7); c.lineTo(x + 26, y + 17); ink(c, 2.4, 'rgba(90,140,190,0.5)'); }
      } else {
        for (let i = 0; i < 3; i++) { c.beginPath(); edge(74 + i * 36, 4, i * 2 + 1); ink(c, 6, 'rgba(150,100,50,0.09)'); }         // cart tracks
        for (let i = 0; i < 46; i++) { const x = r() * W, y = 48 + r() * (h - 90), k = 3 + r() * 6; near(x, 12, W, (q) => { oval(c, q, y + 1.6, k * 1.2, k * 0.62, 'rgba(120,80,40,0.28)'); oval(c, q, y, k, k * 0.55, th === 'woods' ? '#cfc0a0' : '#fff0cc'); }); }
      }
      // the grass (or snow) on both sides: blades over the edge, flowers / mushrooms / stones
      for (let i = 0; i < 70; i++) { const x = r() * W, y = i % 2 ? 12 + r() * 24 : h - 26 + r() * 20; if (th === 'snow') { if (i < 26) near(x, 30, W, (q) => oval(c, q, y, 10 + r() * 18, 4, i % 3 ? '#ffffff' : '#d7e6fb')); } else near(x, 14, W, (q) => tuft(c, q, y, 9 + (i % 5) * 2, i % 3 ? tu : g0)); }
      for (let i = 0; i < 12; i++) { const x = 30 + i * 80 + r() * 30, y = 15 + r() * 8; if (th === 'meadow') flower(c, x, y, 5.2, ['#ff8fab', '#ffffff', '#c59bff', '#ffd9a0'][i % 4], true); else if (th === 'woods' && i % 2) { box(c, x - 4, y - 6, 8, 12, 3, '#fff0cf', INK, 2.6); c.beginPath(); c.ellipse(x, y - 5, 11, 9, 0, PI, TAU); c.closePath(); fill(c, i % 4 === 1 ? '#ef476f' : '#4cc9f0'); ink(c, 2.8); } }
      c.beginPath(); c.moveTo(0, 1.5); c.lineTo(W, 1.5); ink(c, 3, { meadow: '#3c7a37', woods: '#1d5a42', snow: '#88a5cf' }[th]);
    },
    front(c, W, T, H, th) {            // big and dark, right in front of the camera; only the bottom 36 px, so nobody's feet are hidden
      const r = dice(29);
      if (th === 'castle') return;       // (the bridge stays clear)
      const col = { meadow: ['#2f7a3a', '#45973f'], woods: ['#14503d', '#1f6b4d'], snow: ['#b9d2f3', '#e2eeff'] }[th];
      for (let i = 0; i < 34; i++) { const x = i * 33 + r() * 20, k = 20 + r() * 20, on = sin(x / W * TAU * 2) > -0.35; if (!on) continue;
        near(x, 50, W, (q) => { if (th === 'snow') oval(c, q, H + 6, 46, k * 0.75, col[i % 2]); else tuft(c, q, H + 3, k, col[i % 2]); }); }
      if (th === 'meadow') for (const x of [120, 170, 610, 840]) { c.beginPath(); c.moveTo(x, H); c.lineTo(x + 3, H - 22); ink(c, 4, '#2f7a3a'); flower(c, x + 3, H - 25, 8, x % 20 ? '#ff8fab' : '#fff', false); }
    },
  };
  const MILL = { x: 350, up: 96 }, POSTS = [110, 530, 750, 1170], LAMPS = [480, 1100];

  // ---------------------------------------------------------------
  // Painting the layers once + copying them
  // ---------------------------------------------------------------
  // The trick that makes it fast AND sharp: a layer is painted at exactly the size of the screen's own pixels and
  // always put down on whole pixels, so copying it needs no stretching at all. Rows you can't see are never copied:
  // the empty ones above a layer's paint, and the ones that the layers in front of it cover completely.
  const cache = {};                          // only the newest place is kept (memory!), plus the one before it if it is the same place
  // (Dec 18, launch build) on a slow phone the kit lowers the picture's sharpness during a busy fight and raises it again
  // later, and each change used to paint every layer again AND read all their pixels back (getImageData, very slow on
  // phones): a freeze of up to 1.5 s in the middle of a boss fight. Now the rows are measured once per place (kept in
  // screen units, so any sharpness can use them), and the build for the other sharpness is kept, so going back is free.
  const ROWS = {};
  const ORDER = ['clouds', 'far', 'hills', 'mid'];
  function layers(c, th, W, H, T) {
    const have = cache.now, cw = c.canvas.width;
    if (have && have.th === th && have.cw === cw && have.H === H) return have;
    const prev = cache.prev;
    if (prev && prev.th === th && prev.cw === cw && prev.H === H) { cache.prev = have; return (cache.now = prev); }
    cache.prev = have && have.th === th && have.H === H ? have : null;
    const m = c.getTransform(), q = min(2, max(0.3, Math.hypot(m.a, m.b)));
    const L = { th, q, cw, H, T, n: 0, w: {}, rows: {} };
    // (Dec 18) same place, same height: never paint it all again. The same sharpness (only the screen's width changed)
    // = the same pictures; less sharp (a slow phone turning the picture down mid-fight) = the sharp ones shrunk, which
    // is one quick copy each instead of thousands of shapes through a color filter.
    const from = have && have.th === th && have.H === H && have.T === T && have.q >= q - 0.001 ? have : null;
    if (from) {
      for (const k of ['sky', ...ORDER, 'ground', 'front']) {
        const src = from[k], h = src.height / from.q;
        if (Math.abs(from.q - q) < 0.001) L[k] = src;
        else {
          const cv = document.createElement('canvas'); cv.width = Math.round(from.w[k] * q); cv.height = Math.ceil(h * q);
          cv.getContext('2d').drawImage(src, 0, 0, cv.width, cv.height); L[k] = cv;
        }
        L.w[k] = from.w[k]; L.n++;
      }
      Object.assign(L.rows, from.rows); L.skyTo = from.skyTo;
      if (Math.abs(from.q - q) >= 0.001) measure(L, th, H, T, q);
      return (cache.now = L);
    }
    const strip = (k, w, h, paint, down = 0) => {
      const cv = document.createElement('canvas'); cv.width = Math.round(w * q); cv.height = Math.ceil(h * q);
      const x = cv.getContext('2d', { willReadFrequently: false }); x.setTransform(cv.width / w, 0, 0, q, 0, -down * q); paint(x);
      L[k] = cv; L.w[k] = w; L.n++; return cv;
    };
    L.sky = strip('sky', 8, T, (x) => { x.fillStyle = up(x, 0, T, ...THEMES[th].sky); x.fillRect(0, 0, 8, T); });        // (only a gradient: 8 wide and stretched)
    const b = baseOf(th), tint = (x) => { if (THEMES[th].tint) x.filter = THEMES[th].tint; };
    for (const k of ORDER) strip(k, SIZE[k], T + 2, (x) => { tint(x); PAINT[k](x, SIZE[k], T, H, b); });
    strip('ground', SIZE.ground, H - T, (x) => { tint(x); PAINT.ground(x, SIZE.ground, T, H, b); });
    strip('front', SIZE.front, FRONT, (x) => { tint(x); PAINT.front(x, SIZE.front, T, H, b); }, H - FRONT);
    measure(L, th, H, T, q);
    return (cache.now = L);
  }
  // which rows have paint, and from which row down is a layer solid all the way across? (measured once per place)
  function measure(L, th, H, T, q) {
    const key = th + '|' + H + '|' + T, known = ROWS[key] || (ROWS[key] = {});
    const rowsFor = (k) => {
      if (!known[k]) { const r = rowsOf(L[k]); known[k] = [r[0] / q, r[1] / q]; }
      return [Math.max(0, Math.floor(known[k][0] * q)), Math.min(L[k].height, Math.ceil(known[k][1] * q))];
    };
    let covered = L.mid.height;
    for (const k of ['front', ...ORDER.slice().reverse()]) {
      const r = rowsFor(k); L.rows[k] = k === 'front' ? [r[0], L[k].height] : [r[0], min(covered, L[k].height)];
      if (k !== 'front') covered = min(covered, r[1]);
    }
    L.rows.ground = [0, L.ground.height]; L.skyTo = covered;
  }
  const FRONT = 70;                          // (the front layer is only this high)
  function rowsOf(cv) {                      // [first row with paint, the row from which every pixel is solid down to the bottom]
    let d; try { d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; } catch (e) { return [0, cv.height]; }
    const w = cv.width, h = cv.height; let top = h, solid = h;
    for (let y = 0; y < h && top === h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]) { top = y; break; }
    for (let y = h - 1; y >= 0; y--) { let ok = true; for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] < 255) { ok = false; break; } if (!ok) break; solid = y; }
    return [top, solid];
  }
  function tile(c, L, k, cam, y, W) {
    const cv = L[k], q = L.q, [r0, r1] = L.rows[k]; if (r1 <= r0) return;
    const y0 = Math.round(y * q) + r0, span = cv.width, end = W * q;
    for (let x = -Math.round((((cam * SPEED[k] * q) % span) + span) % span); x < end; x += span) {
      // (only the part that is on the screen)
      const sx = max(0, -x), sw = min(span, Math.ceil(end - x)) - sx; if (sw <= 0) continue;
      c.drawImage(cv, sx, r0, sw, r1 - r0, (x + sx) / q, y0 / q, sw / q, (r1 - r0) / q);
    }
  }
  // a soft round light, painted once per color
  const glows = {};
  function glow(c, x, y, r, rgb, a) {
    let g = glows[rgb];
    if (!g) { g = glows[rgb] = document.createElement('canvas'); g.width = g.height = 64; const q = g.getContext('2d'), f = q.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, `rgba(${rgb},0.9)`); f.addColorStop(0.35, `rgba(${rgb},0.38)`); f.addColorStop(1, `rgba(${rgb},0)`); q.fillStyle = f; q.fillRect(0, 0, 64, 64); }
    c.globalAlpha = a; c.drawImage(g, x - r, y - r, r * 2, r * 2); c.globalAlpha = 1;
  }
  // where a thing at x in a layer shows on the screen (every copy of it)
  function spots(x, k, cam, W, room, fn) { const w = SIZE[k]; let q = (((x - cam * SPEED[k]) % w) + w) % w; if (q > w - room) q -= w; for (; q < W + room; q += w) fn(q); }

  function background(c, th, cam, t, W, H, T) {
    const still = !!(Arcade.calm && Arcade.calm()), s = still ? 0 : t, L = layers(c, th, W, H, T);
    th = baseOf(th);
    c.drawImage(L.sky, 0, 0, L.sky.width, min(L.skyTo, L.sky.height), 0, 0, W, min(L.skyTo, L.sky.height) / L.q);
    tile(c, L, 'clouds', cam + s * 110, 0, W);
    tile(c, L, 'far', cam, 0, W);
    tile(c, L, 'hills', cam, 0, W);
    if (th === 'meadow') spots(MILL.x, 'hills', cam, W, 60, (x) => {       // the windmill's sails
      c.save(); c.translate(x, T - MILL.up); c.rotate(s * 0.7); c.beginPath(); for (let i = 0; i < 4; i++) { c.rotate(PI / 2); c.rect(-1.5, 0, 3, 40); c.rect(1.5, 9, 10, 30); } c.fillStyle = '#fffaf0'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#b08a5a'; c.stroke(); c.restore();
    });
    tile(c, L, 'mid', cam, 0, W);
    tile(c, L, 'ground', cam, T, W);
    if (th === 'castle') for (const p of POSTS) spots(p, 'mid', cam, W, 70, (x) => {       // torches: a warm light + a flame that flickers
      const f = still ? 0 : sin(t * 13 + p) * 0.5 + sin(t * 23 + p * 2) * 0.5, y = T - 122;
      glow(c, x, y - 8, 84 + f * 7, '255,190,90', 0.75);
      for (const [k, col] of [[1, '#ff7b2e'], [0.66, '#ffc93c'], [0.34, '#fff6cf']]) { c.beginPath(); c.moveTo(x - 10 * k, y); c.quadraticCurveTo(x - 13 * k, y - 18 * k, x + f * 5, y - (34 + f * 5) * k); c.quadraticCurveTo(x + 13 * k, y - 16 * k, x + 10 * k, y); c.closePath(); c.fillStyle = col; c.fill(); }
    });
    if (th === 'snow') { for (const p of LAMPS) spots(p, 'mid', cam, W, 70, (x) => glow(c, x, T - 98, 62, '255,214,120', 0.7)); spots(789, 'mid', cam, W, 60, (x) => glow(c, x, T - 28, 46, '255,214,120', 0.55)); }
    if (th === 'woods') { c.save(); c.globalAlpha = 0.16; c.fillStyle = '#f4ffd0'; for (const [x, w] of [[120, 70], [430, 110], [760, 80]]) { const q = x - (cam * 0.06) % 60; c.beginPath(); c.moveTo(q + 130, 0); c.lineTo(q + 130 + w, 0); c.lineTo(q - 40 + w, T + 60); c.lineTo(q - 40 - w * 0.5, T + 60); c.closePath(); c.fill(); } c.restore(); }      // beams of light
  }

  // What floats in front of everyone, and the dark grass at the very front
  function front(c, th, cam, t, W, H, T) {
    const L = layers(c, th, W, H, T);
    tile(c, L, 'front', cam, H - FRONT, W);
    th = baseOf(th);
    if (Arcade.calm && Arcade.calm()) { if (th !== 'snow') return; t = 0; }
    const lite = Arcade.perf && window.__game && window.__game.lite && window.__game.lite() ? 0.5 : 1;
    const at = (i, sp, span) => { const r = ((i * 7919) % 997) / 997; return (((r * (W + span) - cam * sp) % (W + span)) + W + span) % (W + span) - span / 2; };
    const hi = (i) => ((i * 104729) % 991) / 991;
    if (th === 'snow') {
      c.fillStyle = 'rgba(255,255,255,0.92)'; c.beginPath();
      for (let i = 0; i < 40 * lite; i++) { const r = 1.8 + hi(i) * 3.4, x = at(i, 0.4 + hi(i) * 0.8, 40) + sin(t * 0.8 + i) * 16, y = (hi(i) * H + t * (30 + r * 9)) % H; c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); }
      c.fill();
    } else if (th === 'meadow') {
      for (let i = 0; i < 4 * lite; i++) {          // butterflies
        const x = at(i + 3, 0.7, 120) + sin(t * 0.7 + i * 2) * 50, y = 190 + hi(i + 5) * 110 + sin(t * 1.7 + i) * 24, f = 0.25 + abs(sin(t * 11 + i)) * 0.75;
        c.save(); c.translate(x, y); c.rotate(sin(t + i) * 0.3); for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 6 * f, -2, 6.5 * f, 7, s * 0.4, 0, TAU); c.ellipse(s * 4.5 * f, 6, 4.5 * f, 5, 0, 0, TAU); c.fillStyle = ['#ff8fab', '#ffd166', '#8ecbff', '#c59bff'][i % 4]; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); } c.beginPath(); c.ellipse(0, 1, 1.8, 7, 0, 0, TAU); c.fillStyle = INK; c.fill(); c.restore();
      }
    } else if (th === 'woods') for (let i = 0; i < 11 * lite; i++) { const x = at(i, 0.6, 60) + sin(t * 0.6 + i) * 34, y = 120 + hi(i) * 330 + cos(t * 0.9 + i * 2) * 20, k = 0.5 + 0.5 * sin(t * 2.2 + i * 1.7); glow(c, x, y, 17, '230,255,140', 0.25 + k * 0.75); }      // fireflies
    else { c.fillStyle = '#ffd98a'; c.beginPath(); for (let i = 0; i < 14 * lite; i++) { const r = 1.4 + hi(i) * 1.8, x = at(i, 0.6, 40) + sin(t * 1.4 + i) * 16, y = H - ((hi(i) * H + t * (34 + hi(i + 9) * 30)) % H); c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); } c.fill(); }      // sparks from the torches
  }

  return { THEMES, background, front, info: () => cache.now ? { place: cache.now.th, sharp: cache.now.q, layers: cache.now.n } : null };
})();
