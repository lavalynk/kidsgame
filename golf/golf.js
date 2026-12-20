// =====================================================================
// Putt-Putt Park (Keith, Nov 13): a simple mini golf game.
//
// You look down on one hole from above. Pull back anywhere on the screen
// (like a slingshot) and let go to putt; the further you pull, the harder
// the putt. Keyboard: left / right to aim, hold Space for power.
// Get the ball in the cup in as few putts as you can.
//
// It is gentle: there is no losing. Water just pops the ball back where it
// was, little kids get a bigger cup that pulls the ball in, and after 8
// putts on a hole the cup starts pulling from far away.
//
// A hole is a list in HOLES (further down): its greens (shapes of grass with
// walls around them), where the tee and the cup are, and the fun stuff:
// blocks, bumpers, sand, water, slopes, a windmill, a sliding block, pipes.
// Everything is on a 960 x 540 grid.
//
// The ball's movement is ONE function, step(): the game calls it 3 times
// every 1/120 s. The dotted aiming line and the test bot call the very same
// function on a pretend ball (sim()), so what they show is what happens.
// =====================================================================
(function () {
  'use strict';
  const { draw, math, icons } = Arcade;
  const INK = '#2b2b2b';
  const W = 960, H = 540;
  const BR = 10;                 // the ball's radius
  const SUB = 3;                 // little steps per 1/120 s (so a fast ball can't jump through a wall)
  const DT = 1 / 120;
  const MIN_SPEED = 200, MAX_SPEED = 1100;    // a tiny putt ... a full-power putt (grid units a second)
  const PIPE_STEPS = 42;         // how long the ball is inside a pipe (in 1/120 s steps)

  // ---------------------------------------------------------------
  // The holes
  //   greens:  shapes of grass, each a list of corners [x, y]. Their edges are walls.
  //   blocks:  wooden shapes on the grass (walls too)
  //   bumpers: [x, y, radius]  - round, bouncy
  //   sand / water: [x, y, rx, ry]  - ovals. Sand slows the ball, water pops it back.
  //   slopes:  [x, y, w, h, pushX, pushY] - a hill that pushes the ball
  //   spinner: { x, y, len, blades, speed } - the windmill's turning bars
  //   slider:  { x, y, w, h, dx, dy, speed } - a block sliding to and fro (dx, dy = how far)
  //   pipes:   { a: [x, y], b: [x, y], dir: [x, y] } - in at a, out at b flying towards dir
  // ---------------------------------------------------------------
  const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const HOLES = [
    { id: 'h1', name: 'Easy Street', par: 2, tee: [230, 305], cup: [730, 305],
      greens: [box(150, 230, 660, 150)] },
    { id: 'h2', name: 'The Corner', par: 3, tee: [180, 195], cup: [780, 405],
      greens: [[[110, 120], [470, 120], [560, 210], [560, 330], [850, 330], [850, 480], [410, 480], [410, 270], [110, 270]]] },
    { id: 'h3', name: 'Bumper Garden', par: 3, tee: [210, 300], cup: [760, 300],
      greens: [box(130, 160, 700, 280)],
      // (Nov 23, playability check: the big middle bumper sat right on the straight line to the cup, so a
      //  straight putt always bounced back; pretend children took 4.3 putts on this "easy" hole. It's a bit
      //  smaller and a step up now: a straight putt just gets past, a wobbly one still goes boing.)
      bumpers: [[480, 250, 26], [370, 200, 22], [370, 400, 22], [600, 200, 22], [600, 400, 22]] },
    { id: 'h4', name: 'Sandy Beach', par: 3, tee: [210, 300], cup: [760, 300],
      greens: [box(130, 170, 700, 260)],
      sand: [[480, 300, 130, 82]] },
    { id: 'h5', name: 'Duck Pond', par: 3, tee: [200, 300], cup: [770, 300],
      greens: [box(120, 140, 720, 320)],
      water: [[480, 300, 150, 88]] },
    { id: 'h6', name: 'Windmill', par: 3, tee: [200, 305], cup: [770, 305],
      greens: [box(120, 215, 720, 180)],
      spinner: { x: 480, y: 305, len: 72, blades: 2, speed: 1.5 } },
    { id: 'h7', name: 'Slippy Hill', par: 3, tee: [210, 380], cup: [760, 215],
      greens: [box(130, 150, 700, 300)],
      slopes: [[390, 150, 180, 300, 0, 330]] },
    { id: 'h8', time: 'sunset', name: 'Pipe Dream', par: 3, tee: [170, 385], cup: [790, 300],
      greens: [box(110, 300, 330, 170), box(540, 110, 310, 250)],
      pipes: [{ a: [390, 385], b: [590, 160], dir: [1, 0] }],
      bumpers: [[765, 168, 26]] },
    { id: 'h9', time: 'evening', name: 'Grand Finale', par: 4, tee: [180, 180], cup: [180, 410],
      greens: [[[110, 110], [760, 110], [850, 200], [850, 390], [760, 480], [110, 480], [110, 340], [700, 340], [700, 250], [110, 250]]],
      slider: { x: 450, y: 180, w: 30, h: 56, dx: 0, dy: 40, speed: 1.6 },
      sand: [[470, 446, 90, 30]] },
  ];
  // ---------------------------------------------------------------
  // The second course: Seaside Cove (Nov 22). Same rules, a beach look, and 3 new things:
  //   crabs:   { x, y, dx, dy, speed, r } - a round crab scuttling to and fro: bouncy like a bumper
  //   bridges: [x, y, w, h] - a wooden boardwalk over the water (the ball rolls over it, no splash)
  //   castles: [x, y, w, h] - a sandcastle: a block (a wall) drawn as a castle
  // It opens once you've finished hole 3 of the park.
  // ---------------------------------------------------------------
  const BEACH = [
    { id: 'b1', name: 'Sandy Toes', par: 2, tee: [230, 305], cup: [730, 305],
      greens: [box(150, 230, 660, 150)], castles: [[450, 230, 70, 46]] },
    { id: 'b2', name: 'Crab Walk', par: 3, tee: [210, 300], cup: [760, 300],
      greens: [box(130, 170, 700, 260)], crabs: [{ x: 480, y: 300, dx: 0, dy: 84, speed: 1.2, r: 28 }] },
    { id: 'b3', name: 'Boardwalk', par: 3, tee: [190, 300], cup: [775, 300],
      // (Nov 23, playability check: the boardwalk is a bit wider: little kids splashed off the narrow one a lot)
      greens: [box(120, 140, 720, 320)], water: [[480, 300, 140, 162]], bridges: [[320, 248, 320, 104]] },
    { id: 'b4', name: 'Sandcastle Alley', par: 4, tee: [190, 385], cup: [775, 385],
      greens: [box(120, 150, 720, 300)], castles: [[300, 150, 60, 170], [470, 280, 60, 170], [640, 150, 60, 170]] },
    { id: 'b5', name: 'Tide Pools', par: 3, tee: [190, 300], cup: [780, 300],
      greens: [box(120, 140, 720, 320)], water: [[360, 225, 62, 46], [490, 375, 70, 50], [620, 230, 60, 46]] },
    { id: 'b6', name: 'Beach Balls', par: 3, tee: [200, 300], cup: [770, 300],
      greens: [box(130, 160, 700, 280)], bumpers: [[410, 235, 28], [410, 365, 28], [560, 300, 34]],
      crabs: [{ x: 680, y: 300, dx: 0, dy: 80, speed: 1.4, r: 22 }] },
    { id: 'b7', name: 'Big Wave', par: 3, tee: [210, 230], cup: [760, 385],
      greens: [box(130, 150, 700, 300)], slopes: [[390, 150, 180, 300, 0, -330]] },
    { id: 'b8', time: 'sunset', name: 'Shipwreck', par: 3, tee: [170, 195], cup: [790, 410],
      greens: [box(110, 110, 330, 170), box(540, 280, 310, 190)],
      pipes: [{ a: [390, 195], b: [590, 330], dir: [1, 0] }],
      crabs: [{ x: 700, y: 410, dx: 70, dy: 0, speed: 1.1, r: 22 }] },
    { id: 'b9', time: 'evening', name: 'Lighthouse', par: 4, tee: [180, 180], cup: [180, 410],
      greens: [[[110, 110], [760, 110], [850, 200], [850, 390], [760, 480], [110, 480], [110, 340], [700, 340], [700, 250], [110, 250]]],
      spinner: { x: 778, y: 295, len: 46, blades: 3, speed: 1.1 },      // (Nov 23, playability check: shorter blades leave room round the bend; little kids took ~7 putts here)
      crabs: [{ x: 440, y: 410, dx: 110, dy: 0, speed: 1.3, r: 22 }] },
  ];
  // ---------------------------------------------------------------
  // Winter Wonderland (Nov 28, 20-point plan #6): Snowy Hollow, 3 holes that only show in winter
  // (December to February, Arcade.season()); what a child did there is kept for next winter.
  //   ice:  [x, y, rx, ry] - a frozen puddle: the ball hardly slows down on it, it glides
  //   sand: drawn as soft snow drifts here (they slow the ball, like sand)
  //   bumpers: drawn as snowmen here (they bounce, like the park's bumpers)
  // ---------------------------------------------------------------
  const WINTER = [
    { id: 'w1', name: 'Frosty Path', par: 2, tee: [230, 305], cup: [730, 305],
      greens: [box(150, 230, 660, 150)], ice: [[470, 305, 120, 58]] },
    { id: 'w2', name: 'Snowman Slalom', par: 3, tee: [200, 300], cup: [770, 300],
      greens: [box(130, 160, 700, 280)], bumpers: [[380, 235, 26], [520, 365, 26], [660, 235, 26]],
      sand: [[520, 200, 60, 34]] },
    { id: 'w3', time: 'sunset', name: 'Ice Pond', par: 3, tee: [190, 300], cup: [780, 300],
      greens: [box(120, 140, 720, 320)], ice: [[460, 300, 175, 120]],
      sand: [[700, 200, 56, 34], [700, 400, 56, 34]], bumpers: [[460, 300, 24]] },
  ];
  // Get each hole ready: fill in the empty lists and turn every shape into wall pieces.
  for (const h of HOLES.concat(BEACH, WINTER)) {
    for (const k of ['blocks', 'bumpers', 'sand', 'water', 'slopes', 'pipes', 'crabs', 'bridges', 'castles', 'ice']) h[k] = h[k] || [];
    for (const c of h.castles) h.blocks.push(box(c[0], c[1], c[2], c[3]));     // a sandcastle is a block
    h.segs = [];
    for (const poly of h.greens.concat(h.blocks)) poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; h.segs.push([p[0], p[1], q[0], q[1]]); });
  }
  // The two courses. Each has its own "all 9 holes in a row" tile and its own look.
  const COURSES = [
    { id: 'park', section: 'Park', holes: HOLES, course: 'course',
      look: { ground: '#4aa957', turf: '#8fe07a', wall: '#e0a465', wall2: '#f2c38b', rim: '#6fbf5e', flag: '#ef476f' } },
    { id: 'beach', section: 'Beach', holes: BEACH, course: 'course2', beach: true,
      look: { ground: '#f2cf8a', turf: '#7edcb4', wall: '#c98f5a', wall2: '#e6b98a', rim: '#5fbf93', flag: '#ffd166' } },
    { id: 'snow', section: 'Snow', holes: WINTER, course: 'course3', snow: true,
      look: { ground: '#cfe2f1', turf: '#e6f3fb', wall: '#b5835a', wall2: '#d9a878', rim: '#9fd3ee', flag: '#ef476f' } },
  ];
  const ALL = HOLES.concat(BEACH, WINTER);
  // Snowy Hollow only shows in winter (tests: localStorage kidsArcade.testSeason = 'winter')
  const winterNow = () => !!(Arcade.winter && Arcade.winter());
  // which course a hole (or a course tile) belongs to
  const courseOf = (id) => COURSES.find(c => c.course === id || c.holes.some(h => h.id === id)) || COURSES[0];
  const beachOpen = (g) => !!(g.save.levels.h3 || {}).done;

  // Ball colors you can pick (more unlock as you win stars)
  const BALLS = [
    { id: 'white', color: '#ffffff', stars: 0 }, { id: 'yellow', color: '#ffd166', stars: 3 }, { id: 'pink', color: '#ff8fab', stars: 9 },
    { id: 'blue', color: '#4cc9f0', stars: 15 }, { id: 'green', color: '#b9fbc0', stars: 21 }, { id: 'rainbow', color: 'rainbow', stars: 27 },
  ];
  const totalStars = (g) => ALL.reduce((n, h) => n + ((g.save.levels[h.id] || {}).stars || 0), 0);
  const pickedBall = (g) => BALLS.find(b => b.id === g.save.data.ball && totalStars(g) >= b.stars) || BALLS[0];

  // ---------------------------------------------------------------
  // Physics
  // ---------------------------------------------------------------
  const inOval = (x, y, o) => { const dx = (x - o[0]) / o[2], dy = (y - o[1]) / o[3]; return dx * dx + dy * dy < 1; };
  function inPoly(x, y, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  const onBridge = (h, x, y) => h.bridges.some(r => x > r[0] && x < r[0] + r[2] && y > r[1] && y < r[1] + r[3]);
  const wet = (h, x, y) => h.water.some(w => inOval(x, y, w)) && !onBridge(h, x, y);     // in the water (not on a bridge)
  const onGreen = (h, x, y) => h.greens.some(p => inPoly(x, y, p)) && !h.blocks.some(p => inPoly(x, y, p));

  // Bounce the ball off the wall piece (ax, ay)-(bx, by). pad = how thick the wall is,
  // (svx, svy) = how fast the wall itself moves (the windmill, the sliding block).
  function hitSeg(b, ax, ay, bx, by, pad, bounce, svx, svy) {
    const dx = bx - ax, dy = by - ay;
    let t = ((b.x - ax) * dx + (b.y - ay) * dy) / (dx * dx + dy * dy || 1);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = ax + dx * t, py = ay + dy * t;
    let nx = b.x - px, ny = b.y - py, d = Math.hypot(nx, ny);
    if (d >= BR + pad) return false;
    if (d < 0.001) { nx = -dy; ny = dx; d = Math.hypot(nx, ny) || 1; }
    nx /= d; ny /= d;
    b.x = px + nx * (BR + pad); b.y = py + ny * (BR + pad);      // push the ball out of the wall
    if (typeof svx === 'function') [svx, svy] = svx(px, py);
    const rvx = b.vx - (svx || 0), rvy = b.vy - (svy || 0), vn = rvx * nx + rvy * ny;
    if (vn < 0) {                                                 // moving into it: bounce
      b.vx -= (1 + bounce) * vn * nx; b.vy -= (1 + bounce) * vn * ny;
      b.bounced = Math.max(b.bounced || 0, -vn);
    }
    return true;
  }
  // where the moving things are at time t
  const sliderPos = (s, t) => { const k = Math.sin(t * s.speed); return [s.x + s.dx * k, s.y + s.dy * k, Math.cos(t * s.speed) * s.speed]; };
  // a crab scuttles to and fro: where it is + how fast it's going
  const crabPos = (c, t) => { const k = Math.sin(t * c.speed), v = Math.cos(t * c.speed) * c.speed; return [c.x + c.dx * k, c.y + c.dy * k, c.dx * v, c.dy * v]; };
  const bladeAngle = (sp, t, k) => t * sp.speed + k * Math.PI * 2 / sp.blades;

  // ONE little step of the ball b on hole h at time t. o = { cupR, magnet, magnetR }.
  // Returns '' (still rolling), 'cup', 'water' or 'pipe' (then b.pipe says which one).
  function step(b, h, t, dt, o) {
    let slow = 150, drag = 0.55;            // grass: a steady slow-down + a bit more when fast
    b.pushed = false; b.sand = false;
    b.ice = false;
    for (const s of h.ice) if (inOval(b.x, b.y, s)) { slow = 25; drag = 0.12; b.ice = true; }      // ice: it glides on and on
    for (const s of h.sand) if (inOval(b.x, b.y, s)) { slow = 1000; drag = 3.5; b.sand = true; }
    for (const s of h.slopes) if (b.x > s[0] && b.x < s[0] + s[2] && b.y > s[1] && b.y < s[1] + s[3]) { b.vx += s[4] * dt; b.vy += s[5] * dt; b.pushed = true; }
    // the cup pulls a slow ball in when it's close (much more for little kids)
    const cdx = h.cup[0] - b.x, cdy = h.cup[1] - b.y, cd = Math.hypot(cdx, cdy);
    if (cd < o.magnetR && cd > 0.5) { b.vx += cdx / cd * o.magnet * dt; b.vy += cdy / cd * o.magnet * dt; if (o.magnet > slow) b.pushed = true; }
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > 0) { const k = Math.max(0, sp - slow * dt) * Math.exp(-drag * dt) / sp; b.vx *= k; b.vy *= k; }
    b.x += b.vx * dt; b.y += b.vy * dt;
    // walls
    for (const s of h.segs) hitSeg(b, s[0], s[1], s[2], s[3], 0, 0.78);
    if (h.spinner) {
      const m = h.spinner;
      for (let k = 0; k < m.blades; k++) {
        const a = bladeAngle(m, t, k);
        hitSeg(b, m.x, m.y, m.x + Math.cos(a) * m.len, m.y + Math.sin(a) * m.len, 6, 0.7, (px, py) => [-m.speed * (py - m.y), m.speed * (px - m.x)]);
      }
    }
    if (h.slider) {
      const m = h.slider, [x, y, k] = sliderPos(m, t), w = m.w / 2, hh = m.h / 2, vx = m.dx * k, vy = m.dy * k;
      hitSeg(b, x - w, y - hh, x + w, y - hh, 0, 0.7, vx, vy); hitSeg(b, x + w, y - hh, x + w, y + hh, 0, 0.7, vx, vy);
      hitSeg(b, x + w, y + hh, x - w, y + hh, 0, 0.7, vx, vy); hitSeg(b, x - w, y + hh, x - w, y - hh, 0, 0.7, vx, vy);
    }
    // bumpers: always bounce the ball away briskly
    h.bumpers.forEach((m, i) => {
      let nx = b.x - m[0], ny = b.y - m[1]; const d = Math.hypot(nx, ny) || 1;
      if (d >= m[2] + BR) return;
      nx /= d; ny /= d;
      b.x = m[0] + nx * (m[2] + BR); b.y = m[1] + ny * (m[2] + BR);
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) { b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny; }
      const out = b.vx * nx + b.vy * ny;
      if (out < 300) { b.vx += (300 - out) * nx; b.vy += (300 - out) * ny; }
      b.bumped = i;
    });
    // crabs: like a bumper that walks (a bit softer, and it carries the ball along with its own speed)
    h.crabs.forEach((c, i) => {
      const [cx, cy, cvx, cvy] = crabPos(c, t);
      let nx = b.x - cx, ny = b.y - cy; const d = Math.hypot(nx, ny) || 1;
      if (d >= c.r + BR) return;
      nx /= d; ny /= d;
      b.x = cx + nx * (c.r + BR); b.y = cy + ny * (c.r + BR);
      const vn = (b.vx - cvx) * nx + (b.vy - cvy) * ny;
      if (vn < 0) { b.vx -= 1.8 * vn * nx; b.vy -= 1.8 * vn * ny; }
      const out = b.vx * nx + b.vy * ny;
      if (out < 220) { b.vx += (220 - out) * nx; b.vy += (220 - out) * ny; }
      b.crabbed = i;
    });
    if (Math.hypot(h.cup[0] - b.x, h.cup[1] - b.y) < o.cupR - 3 && Math.hypot(b.vx, b.vy) < 540) return 'cup';   // (too fast: it skips over)
    if (wet(h, b.x, b.y)) return 'water';
    for (const p of h.pipes) if (Math.hypot(p.a[0] - b.x, p.a[1] - b.y) < 15) { b.pipe = p; return 'pipe'; }
    return '';
  }
  // the ball flies out of a pipe
  function outOfPipe(b) {
    const p = b.pipe, sp = Math.max(280, Math.min(520, Math.hypot(b.vx, b.vy)));
    b.x = p.b[0] + p.dir[0] * 20; b.y = p.b[1] + p.dir[1] * 20; b.vx = p.dir[0] * sp; b.vy = p.dir[1] * sp; b.pipe = null;
  }
  // A pretend putt: where does the ball end up? (for the dotted line and the test bot)
  // Returns { x, y, end: 'stop' | 'cup' | 'water' | 'out' | 'time', path: [[x, y], ...] }
  function sim(h, from, t, angle, power, o, maxSteps, wantPath) {
    const sp = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * power;
    const b = { x: from.x, y: from.y, vx: Math.cos(angle) * sp, vy: Math.sin(angle) * sp };
    const path = [];
    let still = { x: b.x, y: b.y, n: 0 };
    for (let n = 0; n < maxSteps; n++) {
      for (let i = 0; i < SUB; i++) {
        const ev = step(b, h, t, DT / SUB, o);
        if (ev === 'cup' || ev === 'water') return { x: b.x, y: b.y, end: ev, path };
        if (ev === 'pipe') { if (wantPath) return { x: b.x, y: b.y, end: 'pipe', path }; t += PIPE_STEPS * DT; outOfPipe(b); }
      }
      t += DT;
      if (wantPath && n % 4 === 3) path.push([b.x, b.y]);
      if (stopped(b, still)) return { x: b.x, y: b.y, end: onGreen(h, b.x, b.y) ? 'stop' : 'out', path };
    }
    return { x: b.x, y: b.y, end: 'time', path };
  }
  // Has the ball come to rest? (slow and nothing pushing it - or it hasn't really moved for a moment)
  function stopped(b, still) {
    if (Math.hypot(b.vx, b.vy) < 8 && !b.pushed) return true;
    if (++still.n >= 36) {
      const moved = Math.hypot(b.x - still.x, b.y - still.y);
      still.x = b.x; still.y = b.y; still.n = 0;
      if (moved < 2) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------
  // One round
  // ---------------------------------------------------------------
  let G = null;        // the kit's game object
  let S = null;        // this round: { hole, idx, ball, strokes, ... }

  function cupOptions() { return cupFor(S.strokes, G.little, G.difficulty); }
  // easy / little: a bigger cup that pulls the ball in. After 8 putts it pulls from far away.
  // (Nov 23: on its own so the playtest robot can ask "what would the cup be like for a little kid?")
  function cupFor(strokes, little, diff) {
    const help = strokes >= 12 ? 2 : strokes >= 8 ? 1 : 0;
    const pick = (e, n, c) => (diff === 'easy' ? e : diff === 'challenge' ? c : n);
    const cupR = little ? 22 : pick(19, 16, 14);
    return { cupR, magnet: (little ? 520 : pick(380, 260, 200)) + help * 200, magnetR: (little ? 70 : pick(50, 30, 24)) + help * 110 };
  }
  function loadHole(idx) {
    const h = S.list[idx];
    S.idx = idx; S.hole = h;
    S.ball = { x: h.tee[0], y: h.tee[1], vx: 0, vy: 0 };
    S.last = { x: h.tee[0], y: h.tee[1] };
    S.strokes = 0; S.moving = false; S.state = 'aim'; S.stateT = 0; S.aceLooked = false; S.aceSlowed = false; S.rpDone = false; S.rp = null; S.rec = null;
    S.aim = null; S.keyAim = Math.atan2(h.cup[1] - h.tee[1], h.cup[0] - h.tee[0]); S.keyPower = 0; S.keys = false;
    S.walls = 0; S.bumps = 0; S.trail = []; S.squish = {}; S.msg = null; S.intro = 1.4;
    S.scene = sceneInfo(h, idx, S.crs);
    S.deco = S.scene.deco; S.box = S.scene.box;
    // (Dec 17) the last hole of a course: the music steps up a key and a touch faster, like a last lap
    if (G && G.music) G.music.mood(S.list.length > 1 && idx === S.list.length - 1 ? { key: 2, tempo: 1.04 } : { key: 0, tempo: 1 });
  }
  // What the scenery needs to know about a hole: its flowers / palms (deco), the box round
  // the greens (+ a border, for zooming the picture in render()), the course's look and the time of day.
  function sceneInfo(h, idx, crs) {
    const xs = [].concat(...h.greens.map(p => p.map(q => q[0]))), ys = [].concat(...h.greens.map(p => p.map(q => q[1])));
    const x0 = Math.min(...xs) - 44, x1 = Math.max(...xs) + 44, y0 = Math.min(...ys) - 44, y1 = Math.max(...ys) + 44;
    return { hole: h, beach: !!crs.beach, snow: !!crs.snow, look: crs.look, time: h.time || 'day',
      deco: makeDeco(h, idx + (crs.beach ? 50 : crs.snow ? 90 : 0), !!crs.beach, !!crs.snow),
      box: { w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 } };
  }
  function setup(g, level) {
    G = g;
    const c = courseOf(level.id);
    S = { t: 0, card: [], course: !!level.course, done: false, list: c.holes, crs: c, beach: !!c.beach, snow: !!c.snow, look: c.look };
    loadHole(level.course ? 0 : c.holes.findIndex(h => h.id === level.id));
    window.__golfState = () => ({
      hole: S.hole.id, idx: S.idx, still: S.waitT || 0, strokes: S.strokes, par: S.hole.par, state: S.state, moving: S.moving, done: S.done, course: S.course, card: S.card.slice(),
      ball: { x: Math.round(S.ball.x), y: Math.round(S.ball.y) }, cup: S.hole.cup, cupR: cupOptions().cupR, magnetR: cupOptions().magnetR, holes: S.list.length, beach: S.beach, snow: S.snow, bumps: S.bumps || 0, crabs: S.crabs || 0,
      aceSlows: S.aceSlows || 0, film: G.film && G.film.info(),
      replay: S.rp ? { t: S.rp.t, hit: S.rp.hit, age: S.rp.age, drop: S.rp.drop } : null, replays: S.replays || 0, recN: S.rec ? S.rec.length : 0, putDist: Math.round(S.putDist || 0), walls: S.walls || 0,
      rolled: S.rolled || 0, spin: S.spin ? S.spin.slice() : null,   // how far the ball has turned (radians) + its turn
    });
    // test helpers: putt (angle in radians, power 0..1); let the test bot pick a good putt
    // (a putt from these is the robot's: no replay of it, unless a test asks with window.__golfReplayTest)
    window.__golfShoot = (angle, power) => (S.state === 'aim' ? (shoot(angle, power), S.robot = true, true) : false);
    window.__golfBot = () => { if (S.state !== 'aim') return null; const s = botShot(); shoot(s.angle, s.power); S.robot = true; return s; };
    window.__golfSim = (angle, power) => { const r = sim(S.hole, S.ball, S.t, angle, power, cupOptions(), 1500, false); return { x: r.x, y: r.y, end: r.end }; };
  }

  function say(text, color) { S.msg = { text, color: color || '#fff', t: 0 }; }
  function shoot(angle, power) {
    const sp = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * math.clamp(power, 0, 1);
    S.last = { x: S.ball.x, y: S.ball.y }; S.waitT = 0;
    S.ball.vx = Math.cos(angle) * sp; S.ball.vy = Math.sin(angle) * sp;
    S.strokes++; S.moving = true; S.state = 'roll'; S.walls = 0; S.bumps = 0; S.fromSand = false;
    S.still = { x: S.ball.x, y: S.ball.y, n: 0 };
    S.aim = null; S.keyPower = 0; S.intro = 0;
    S.rec = []; S.recEv = []; S.putDist = 0; S.piped = false; S.crabHit = false; S.robot = false;   // (for the replay: see startReplay)
    G.sfx('hit'); G.sfx('tap', { rate: 0.6 + power * 0.8 });
    G.juice.pop('strokes', 0.3);
    S.sqA = angle; G.juice.squash('ball').hit(-0.15 - 0.25 * math.clamp(power, 0, 1));   // (game feel: the ball stretches the way it's hit)
    G.juice.dust(S.ball.x - Math.cos(angle) * 10, S.ball.y - Math.sin(angle) * 10, { count: 3 + Math.round(power * 4), colors: ['#d8f3dc', '#ffffff'], size: 12, speed: 60 });
    G.particles.burst(S.ball.x, S.ball.y, { count: 6, colors: ['#fff', '#b9fbc0'], speed: 120, size: 5, life: 0.35, gravity: 0 });
  }
  // pop the ball back where the putt started (water, or it somehow left the grass)
  function backToLast() { S.ball.x = S.last.x; S.ball.y = S.last.y; S.ball.vx = S.ball.vy = 0; S.moving = false; S.state = 'aim'; S.trail = []; }

  function holed() {
    const g = G, h = S.hole, n = S.strokes, par = h.par;
    S.state = 'in'; S.stateT = 0; S.moving = false;
    if (S.rec) S.rec.push([S.t, S.ball.x, S.ball.y]);
    g.sfx('coin'); setTimeout(() => g.sfx('star'), 180);
    g.music.stinger('treasure');
    // game feel: a tiny pause as it drops, a sparkle ring round the cup; a hole in one gets a golden flash + a little shake
    g.juice.stop(0.07); g.juice.sparkle(h.cup[0], h.cup[1], { count: 12, size: 13 });
    if (n === 1) { g.juice.flash('#ffd166', 0.25); g.juice.shake(6); }
    g.juice.pop('strokes', 0.4); g.juice.pop('msg', 0.5);
    g.particles.burst(h.cup[0], h.cup[1], { count: 26, shape: 'star', speed: 320, size: 11, life: 1, gravity: 300 });
    say(n === 1 ? 'Hole in one!' : n < par ? 'Amazing!' : n === par ? 'Great putt!' : 'In the hole!', n <= par ? '#ffd166' : '#fff');
    g.achieve('first');
    if (n === 1) g.achieve('ace');
    if (n < par) g.achieve('birdie');
    if (S.walls >= 2) g.achieve('bank');
    if (h.spinner) g.achieve('windmill');
    if (n === 1 && (h.id === 'h9' || h.id === 'b9')) g.achieve('trick');
    if (h.bridges.length) g.achieve('bridge');
    S.card.push(n);
  }
  const starsFor = (n, par) => (n <= par + (G.little ? 1 : 0) ? 3 : n <= par + 2 + (G.little ? 1 : 0) ? 2 : 1);
  // the ball has dropped: results (or, on the whole course, the next hole)
  function afterHole() {
    const g = G, h = S.hole, n = S.strokes;
    if (S.course) {
      // remember each hole's best as you go round
      const rec = g.save.levels[h.id] = g.save.levels[h.id] || {};
      rec.done = true; rec.stars = Math.max(rec.stars || 0, starsFor(n, h.par));
      noteBest(h.id, n);
      if (S.idx + 1 < S.list.length) { loadHole(S.idx + 1); g.sfx('swish'); return; }
      const total = S.card.reduce((a, b) => a + b, 0), par = S.list.reduce((a, x) => a + x.par, 0);
      const stars = total <= par + (g.little ? 6 : 0) ? 3 : total <= par + 6 + (g.little ? 6 : 0) ? 2 : 1;
      S.done = true;
      noteBest(S.crs.course, total);
      g.achieve(S.snow ? 'course3' : S.beach ? 'course2' : 'course'); checkAll(g);
      g.finish({ win: true, stars, score: Math.max(100, 5000 - total * 100), title: total <= par ? 'Champion!' : 'What a round!',
        lines: [ballChip(total) + ' putts', 'Par ' + par, S.card.join(' &middot; ')], delay: 500 });
      return;
    }
    S.done = true;
    noteBest(h.id, n);
    const stars = starsFor(n, h.par);
    g.finish({ win: true, stars, score: Math.max(100, 1000 - (n - 1) * 120),
      title: n === 1 ? 'Hole in one!' : n < h.par ? 'Amazing!' : n === h.par ? 'Great putt!' : 'In the hole!',
      lines: [ballChip(n) + (n === 1 ? ' putt' : ' putts'), 'Par ' + h.par], next: S.idx + 1 < S.list.length, delay: 500 });
    setTimeout(() => checkAll(g), 900);
  }
  const ballChip = (n) => `<svg viewBox="0 0 24 24" style="width:22px;height:22px;vertical-align:-4px"><circle cx="12" cy="12" r="9" fill="#fff" stroke="#2b2b2b" stroke-width="3"/></svg> ${n}`;
  function noteBest(id, n) {
    const best = G.save.data.best = G.save.data.best || {};
    if (!best[id] || n < best[id]) { best[id] = n; G.store(); }
  }
  function checkAll(g) {
    if (HOLES.every(h => (g.save.levels[h.id] || {}).done)) g.achieve('all');
    if (HOLES.every(h => (g.save.levels[h.id] || {}).stars >= 3)) g.achieve('stars');
    if (BEACH.every(h => (g.save.levels[h.id] || {}).done)) g.achieve('beachall');
    if (WINTER.every(h => (g.save.levels[h.id] || {}).done)) g.achieve('snowall');
  }

  // ---------------------------------------------------------------
  // Every 1/120 s
  // ---------------------------------------------------------------
  // Hole-in-one close-up (Dec 16, visual plan): on the FIRST putt, once the ball is near the cup, a pretend copy rolls on
  // ahead with the same steps; if it drops in, the world slows down and the camera leans in on the cup, so the child sees
  // the ball wobble round the rim and fall. Only once per hole; nothing in "Show me" (g.film skips it) or Calm motion.
  function aceLook(g, h, o) {
    const b = S.ball;
    if (S.aceLooked || S.strokes !== 1) return;
    if (Math.hypot(b.x - h.cup[0], b.y - h.cup[1]) > 170) return;
    const c = { x: b.x, y: b.y, vx: b.vx, vy: b.vy };
    let t = S.t;
    for (let n = 0; n < 150; n++) {                      // (up to 1.25 s ahead)
      for (let i = 0; i < SUB; i++) {
        const ev = step(c, h, t, DT / SUB, o);
        if (ev === 'cup') {
          if (n > 60) return;                            // (it gets there, but not yet: look again when it's half a second away)
          S.aceLooked = true; S.aceSlowed = true;
          S.aceSlows = (S.aceSlows || 0) + 1;
          g.film.slow(0.3, 0.45 + n * DT / 0.3);         // (slow until just after it drops)
          const k = zoomK(S.box, g.W);                    // (the cup on the screen: the hole is zoomed to fit, see zoomTo)
          g.film.push(g.W / 2 - k * S.box.cx + k * h.cup[0], 86 + (H - 92) / 2 - k * S.box.cy + k * h.cup[1], 1.18, 0.9 + n * DT / 0.3);
          g.sfx('whoosh', { rate: 0.5 });
          return;
        }
        if (ev) { S.aceLooked = true; return; }          // water, a pipe: no
      }
      t += DT;
      if (Math.hypot(c.vx, c.vy) < 8 && !c.pushed) { S.aceLooked = true; return; }
    }
  }

  // ---- the replay of a great putt (Dec 17, visual plan) ----
  // While the ball rolls, it writes down where it is each picture (and when it hits a bumper, a crab or a wall). When a
  // putt off the walls, off a bumper or a crab, through a pipe, or from far away drops in at par or better, the last
  // moments play once more in slow motion, slowest just before it drops, with the camera leaning in and the film bars
  // of the bowling replay. A tap skips it. Not after the hole-in-one close-up (that was already slow), not in Calm motion,
  // not on slow devices, not in "Show me", not for the test robot's putts.
  function record(b) {
    if (!S.rec) return;
    const last = S.rec[S.rec.length - 1];
    if (last) S.putDist += Math.hypot(b.x - last[1], b.y - last[2]);
    S.rec.push([S.t, b.x, b.y]);
    if (S.rec.length > 900) S.rec.shift();
  }
  function recEv(kind, v) { if (S.recEv && S.recEv.length < 60) S.recEv.push([S.t, kind, v]); }
  function wantReplay(g) {
    if (S.rpDone || !S.rec || S.rec.length < 8 || g.demo || calmNow() || (g.lite && g.lite())) return false;
    if ((S.robot && !window.__golfReplayTest) || S.aceSlowed || S.strokes > S.hole.par) return false;
    return S.walls >= 1 || S.bumps >= 1 || S.piped || S.crabHit || S.putDist > 320;
  }
  function recAt(rec, t) {
    let i = 0; while (i < rec.length - 2 && rec[i + 1][0] <= t) i++;
    const a = rec[i], b = rec[i + 1] || a, k = b[0] > a[0] ? math.clamp((t - a[0]) / (b[0] - a[0]), 0, 1) : 0;
    return a.map((v, j) => v + (b[j] - v) * k);
  }
  function startReplay(g) {
    const rec = S.rec, hit = rec[rec.length - 1][0], h = S.hole;
    const t0 = Math.max(rec[0][0], hit - 1.6), p0 = recAt(rec, t0);
    S.rp = { t: t0, hit, age: 0, drop: -1, real: S.t, x: p0[1], y: p0[2] };
    S.state = 'replay'; S.rpDone = true; S.replays = (S.replays || 0) + 1;
    S.msg = null; S.trail = []; S.squish = {};
    S.ball.x = p0[1]; S.ball.y = p0[2]; S.t = t0;
    g.sfx('whoosh', { rate: 0.6 });
    // the camera leans in between where the replay starts and the cup (so the ball stays in the picture)
    const k = zoomK(S.box, g.W), mx = (p0[1] + h.cup[0] * 2) / 3, my = (p0[2] + h.cup[1] * 2) / 3;
    g.film.push(g.W / 2 - k * S.box.cx + k * mx, 86 + (H - 92) / 2 - k * S.box.cy + k * my, 1.12, 5);
  }
  function stepReplay(g, dt) {
    const R = S.rp, h = S.hole, b = S.ball;
    R.age += dt; S.stateT += dt;
    for (const p of S.trail) p.a -= dt * 2;
    for (const k in S.squish) { S.squish[k] -= dt * 3; if (S.squish[k] <= 0) delete S.squish[k]; }
    const skip = R.age > 0.3 && (g.input.pointer.justDown || g.input.hit('Space') || g.input.hit('Enter'));
    if (R.drop < 0) {
      const t0 = R.t, sp = R.hit - R.t < 0.45 ? 0.28 : 0.5;
      R.t = Math.min(R.hit, R.t + dt * sp);
      // the bumps again, a little slower and lower
      for (const [et, kind, v] of S.recEv) {
        if (et <= t0 || et > R.t) continue;
        if (kind === 'spring') { S.squish['b' + v] = 1; g.sfx('spring', { rate: 0.75 }); }
        else if (kind === 'crab') { S.squish['c' + v] = 1; g.sfx('crab', { rate: 0.75 }); }
        else g.sfx('wall', { rate: 0.65, vol: v });
      }
      const p = recAt(S.rec, R.t), moved = Math.hypot(p[1] - b.x, p[2] - b.y);
      if (R.t > t0 && moved / (R.t - t0) > 120) { S.trail.push({ x: p[1], y: p[2], a: 1 }); if (S.trail.length > 14) S.trail.shift(); }
      if (moved > 0.01) S.sqA = Math.atan2(p[2] - b.y, p[1] - b.x);
      b.x = p[1]; b.y = p[2]; S.t = R.t;
      if (R.t >= R.hit) {
        R.drop = 0;
        g.sfx('coin', { rate: 0.8 });
        g.juice.sparkle(h.cup[0], h.cup[1], { count: 10, size: 12 });
        g.particles.burst(h.cup[0], h.cup[1], { count: 14, shape: 'star', speed: 200, size: 9, life: 0.8, gravity: 250 });
      }
    } else R.drop += dt * 0.6;
    if (R.drop > 0.75 || skip) {
      S.t = R.real; S.rp = null; S.state = 'in'; S.stateT = 2; S.trail = [];
      g.film.reset();
      afterHole();
    }
  }
  // film bars + a turning arrow: "look again!" (the same look as the bowling and Hoop Heroes replays)
  function drawReplayBars(ctx, w) {
    const u = Math.min(1, S.rp.age * 5), bar = 46 * u;
    ctx.fillStyle = '#16132b'; ctx.fillRect(0, 0, w, bar); ctx.fillRect(0, H - bar, w, bar);
    ctx.save(); ctx.translate(w / 2, H - 23); ctx.globalAlpha = u; ctx.rotate(-S.rp.age * 2); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, 11, -0.4, 4.2); ctx.stroke(); ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.moveTo(17, -8); ctx.lineTo(4, -7); ctx.lineTo(12, 3); ctx.closePath(); ctx.fill(); ctx.restore();
  }

  function update(g, dt) {
    if (S.state === 'replay') { stepReplay(g, dt); return; }
    S.t += dt; S.stateT += dt;
    if (S.intro > 0) S.intro -= dt;
    if (S.msg) { S.msg.t += dt; if (S.msg.t > 1.6) S.msg = null; }
    for (const k in S.squish) { S.squish[k] -= dt * 4; if (S.squish[k] <= 0) delete S.squish[k]; }
    const h = S.hole, b = S.ball, o = cupOptions();

    // (Nov 24, the Star Road) the trail picked in Looks follows the rolling ball
    g.looks.trail(b.x, b.y, { on: S.state === 'roll' });
    if (S.state === 'aim') aiming(g, dt);
    else if (S.state === 'roll') {
      aceLook(g, h, o);
      record(b);
      for (let i = 0; i < SUB; i++) {
        b.bounced = 0; b.bumped = -1; b.crabbed = -1;
        const wasSand = b.sand, wasIce = b.ice;
        const ev = step(b, h, S.t, dt / SUB, o);
        if (b.crabbed >= 0 || b.bumped >= 0) { S.sqA = Math.atan2(b.vy, b.vx); g.juice.squash('ball').hit(0.32); g.juice.sparkle(b.x, b.y, { count: 5, size: 8, colors: ['#ffffff', '#ffd166'] }); }
        if (b.crabbed >= 0) { S.crabHit = true; recEv('crab', b.crabbed); }
        if (b.bumped >= 0) recEv('spring', b.bumped);
        if (b.bounced > 120) recEv('wall', Math.min(1, b.bounced / 600 + 0.27));
        if (b.crabbed >= 0) { S.squish['c' + b.crabbed] = 1; S.crabs = (S.crabs || 0) + 1; g.sfx('spring'); g.sfx('crab'); g.achieve('crab'); }
        if (b.bounced > 60) {
          S.walls++;
          if (b.bounced > 120) {
            g.sfx('wall', { rate: 0.8 + Math.min(400, b.bounced) / 1000, vol: Math.min(1, b.bounced / 600 + 0.27) });
            // game feel: the ball squashes flat against the wall and kicks up a little puff
            S.sqA = Math.atan2(b.vy, b.vx); g.juice.squash('ball').hit(Math.min(0.35, 0.1 + b.bounced / 1600));
            if (b.bounced > 260) g.juice.dust(b.x, b.y, { count: 3, colors: ['#ffffff', '#e9f5db'], size: 11, speed: 50 });
          }
        }
        if (b.bumped >= 0) { S.squish['b' + b.bumped] = 1; S.bumps++; g.sfx('spring'); if (S.bumps >= 3) g.achieve('boing'); }
        // onto the ice: a little twinkle and a shiny "shhh" (the snow drifts puff up white, the sand yellow)
        if (b.ice && !wasIce) { g.juice.sparkle(b.x, b.y, { count: 6, size: 9, colors: ['#ffffff', '#bfe9ff'] }); g.sfx('icy'); g.achieve('icy'); }
        if (b.sand && !wasSand && S.snow) { g.juice.dust(b.x, b.y, { count: 6, colors: ['#ffffff', '#e3f2fd'], size: 15 }); g.sfx('swish'); g.particles.burst(b.x, b.y, { count: 10, colors: ['#ffffff', '#dceffa'], speed: 150, size: 5, life: 0.45, gravity: 160 }); }
        else if (b.sand && !wasSand) { g.juice.dust(b.x, b.y, { count: 5, colors: ['#f4d58d', '#fff1c1'], size: 14 }); g.sfx('swish'); g.particles.burst(b.x, b.y, { count: 8, colors: ['#f4d58d', '#e9c46a'], speed: 140, size: 5, life: 0.4, gravity: 200 }); }
        if (ev === 'cup') { holed(); return; }
        if (ev === 'water') {
          S.state = 'splash'; S.stateT = 0; S.splash = { x: b.x, y: b.y };
          g.sfx('splash'); say('Splash!', '#bdefff'); g.achieve('splash'); g.juice.stop(0.04); g.juice.pop('msg', 0.4);
          g.particles.burst(b.x, b.y, { count: 18, colors: ['#bdefff', '#4cc9f0', '#fff'], speed: 260, size: 7, life: 0.6, angle: -Math.PI / 2, spread: 1.6 });
          return;
        }
        if (ev === 'pipe') { S.piped = true; S.state = 'pipe'; S.stateT = 0; S.pipeN = 0; g.sfx('whoosh'); g.achieve('pipe'); return; }
      }
      if (Math.hypot(b.vx, b.vy) > 120) { S.trail.push({ x: b.x, y: b.y, a: 1 }); if (S.trail.length > 14) S.trail.shift(); }
      if (stopped(b, S.still)) {
        b.vx = b.vy = 0; S.moving = false; S.state = 'aim';
        if (!onGreen(h, b.x, b.y)) { say('Boing!'); g.sfx('spring'); backToLast(); g.juice.pop('msg', 0.4); g.juice.squash('ball').hit(-0.3); }
        else if (b.sand && !S.snow) g.achieve('beach');
      }
    } else if (S.state === 'pipe') {
      if (++S.pipeN >= PIPE_STEPS) {
        outOfPipe(b); S.state = 'roll'; S.still = { x: b.x, y: b.y, n: 0 };
        if (S.rec) { S.rec = []; S.recEv = []; }       // (a replay starts as it flies out of the pipe)
        g.sfx('pop'); g.particles.burst(b.x, b.y, { count: 10, colors: ['#c77dff', '#fff'], speed: 200, size: 6, life: 0.4, gravity: 0 });
        g.juice.poof(b.x, b.y, { count: 6, size: 18 }); S.sqA = Math.atan2(b.vy, b.vx); g.juice.squash('ball').hit(-0.3);
      }
    } else if (S.state === 'splash') {
      if (S.stateT > 0.9) { backToLast(); g.sfx('pop'); g.juice.poof(S.ball.x, S.ball.y, { count: 5, size: 16 }); S.sqA = -Math.PI / 2; g.juice.squash('ball').hit(-0.3); }
    } else if (S.state === 'in') {
      if (S.stateT > 0.9 && !S.done && wantReplay(g)) startReplay(g);
      else if (S.stateT > 1.5 && !S.done) afterHole();
    }
    for (const p of S.trail) p.a -= dt * 3;
  }

  // Aiming: pull back with a finger / the mouse, or use the keys.
  function aiming(g, dt) {
    const p = g.input.pointer, b = S.ball;
    if (p.justDown) { S.aim = { sx: p.x, sy: p.y, angle: 0, power: 0 }; S.keys = false; }
    if (S.aim && p.down) {
      const dx = p.x - S.aim.sx, dy = p.y - S.aim.sy, d = Math.hypot(dx, dy);
      S.aim.power = math.clamp((d - 14) / 190, 0, 1);
      if (d > 14) S.aim.angle = Math.atan2(-dy, -dx);          // the ball goes the opposite way to the pull
    }
    if (S.aim && p.justUp) {
      if (S.aim.power > 0.02) shoot(S.aim.angle, S.aim.power);
      else S.aim = null;
      return;
    }
    if (S.aim && !p.down) S.aim = null;
    // keyboard: left / right turn the arrow, hold Space to fill the power bar (it goes up and down)
    const turn = (g.input.down('ArrowRight', 'KeyD') ? 1 : 0) - (g.input.down('ArrowLeft', 'KeyA') ? 1 : 0);
    if (turn) { S.keyAim += turn * dt * 1.7; S.keys = true; }
    if (g.input.down('Space', 'Enter')) { S.keys = true; S.charging = true; S.keyT = (S.keyT || 0) + dt; S.keyPower = 1 - Math.abs(((S.keyT * 0.9) % 2) - 1); }
    else if (S.charging) { S.charging = false; S.keyT = 0; if (S.keyPower > 0.03) shoot(S.keyAim, S.keyPower); }
    S.waitT = p.down || S.charging || turn || g.demo ? 0 : (S.waitT || 0) + dt;   // (Dec 18) sitting still: the pulling hand comes back after 6 s
  }

  // "Show me" (see showMe in the Arcade.start config below)
  let demoPutts = 0;
  function demoThink(g, hand, t) {
    if (t < 0.1) demoPutts = 0;
    if (t < 0.6 || demoPutts >= 2 || hand.busy() || S.state !== 'aim' || S.moving) return;
    const s = botShot(S.hole, S.ball, S.t + 1.2, cupOptions(), 4);
    if (!s) return;
    // the ball in view pixels (the course is zoomed to fit: zoomTo), and a pull the opposite way
    const k = zoomK(S.box, g.W), bx = g.W / 2 - k * S.box.cx + k * S.ball.x, by = 86 + (H - 92) / 2 - k * S.box.cy + k * S.ball.y;
    const d = 14 + s.power * 190;
    hand.drag(bx, by, bx - Math.cos(s.angle) * d, by - Math.sin(s.angle) * d, 0.75, 0.25);
    demoPutts++;
  }

  // ---------------------------------------------------------------
  // The test bot: tries lots of pretend putts and picks the best one.
  // "Best" = in the cup, or else ending up nearest the cup BY THE PATH the ball
  // has to roll (a flood fill over the grass, through the pipes).
  // ---------------------------------------------------------------
  const CELL = 12;
  function pathMap(h) {
    if (h.map) return h.map;
    const cols = Math.ceil(W / CELL), rows = Math.ceil(H / CELL), d = new Float32Array(cols * rows).fill(1e9);
    const ok = (c, r) => c >= 0 && r >= 0 && c < cols && r < rows && onGreen(h, c * CELL + CELL / 2, r * CELL + CELL / 2) && !wet(h, c * CELL + CELL / 2, r * CELL + CELL / 2);
    const cell = (x, y) => [Math.floor(x / CELL), Math.floor(y / CELL)];
    const q = [cell(h.cup[0], h.cup[1])]; d[q[0][1] * cols + q[0][0]] = 0;
    while (q.length) {
      const [c, r] = q.shift(), v = d[r * cols + c];
      const next = [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]];
      for (const p of h.pipes) { const o = cell(p.b[0] + p.dir[0] * 20, p.b[1] + p.dir[1] * 20); if (o[0] === c && o[1] === r) next.push(cell(p.a[0], p.a[1])); }
      for (const [c2, r2] of next) if (ok(c2, r2) && d[r2 * cols + c2] > v + 1) { d[r2 * cols + c2] = v + 1; q.push([c2, r2]); }
    }
    return (h.map = { d, cols });
  }
  function botShot(h = S.hole, ball = S.ball, t = S.t, o = cupOptions(), step = 2) {
    const m = pathMap(h);
    let best = null;
    for (let a = 0; a < 360; a += step) for (let p = 0.1; p <= 1.001; p += 0.075) {
      const angle = a * Math.PI / 180, r = sim(h, ball, t, angle, p, o, 1500, false);
      let score;
      if (r.end === 'cup') score = -1000 + p;                 // in! (the gentlest one that goes in)
      else if (r.end === 'water' || r.end === 'out' || r.end === 'time') score = 1e6;
      else score = m.d[Math.floor(r.y / CELL) * m.cols + Math.floor(r.x / CELL)] * CELL + Math.hypot(r.x - h.cup[0], r.y - h.cup[1]) * 0.05;
      if (!best || score < best.score) best = { angle, power: p, score };
    }
    return best;
  }

  // ---------------------------------------------------------------
  // THE PLAYTEST ROBOT (Nov 23, new plan point 5: the playability check)
  // A pretend child plays a hole, all in pretend putts (sim), so it takes a moment, not minutes.
  // It sees the best putt like the test bot does, but its hand wobbles: the aim is off by a few
  // degrees and the power by a bit (a little kid wobbles more). It counts putts and splashes.
  // tools/playtest.py runs it on every hole many times and shows which holes are too hard.
  //   skill = { aim: wobble in degrees, power: wobble as a part of the power }
  // ---------------------------------------------------------------
  const KID = { big: { aim: 6, power: 0.2 }, little: { aim: 10, power: 0.3 } };
  function kidHole(h, little, skill, rnd, diff) {
    const gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += rnd(); return (u - 3) / 0.7071; };   // about -1..1 (a bell curve)
    let ball = { x: h.tee[0], y: h.tee[1] }, t = 0, n = 0, splash = 0;
    while (n < 15) {                                      // (15 putts: by then the cup pulls from far away; more = stuck)
      const o = cupFor(n, little, diff), best = botShot(h, ball, t, o, 3);
      const angle = best.angle + gauss() * skill.aim * Math.PI / 180;
      const power = math.clamp(best.power * (1 + gauss() * skill.power), 0.05, 1);
      n++;
      const r = sim(h, ball, t, angle, power, o, 1500, false);
      t += 2 + rnd() * 3;                                  // (the windmill / crabs have moved on by the next putt)
      if (r.end === 'cup') return { n, splash };
      if (r.end === 'stop') ball = { x: r.x, y: r.y }; else splash++;    // water / off the grass: back where it was
    }
    return { n, splash, stuck: true };
  }
  // (tests) play hole id `runs` times as a big or little kid: average putts, the worst, splashes, stars
  window.__golfPlaytest = (id, little, runs = 10, seed = 1) => {
    const c = courseOf(id), i = c.holes.findIndex(x => x.id === id), h = c.holes[i];
    const diff = little ? 'easy' : i < 3 ? 'easy' : i < 6 ? 'normal' : 'challenge';     // (= levelDifficulty below)
    let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const res = [];
    for (let k = 0; k < runs; k++) res.push(kidHole(h, little, KID[little ? 'little' : 'big'], rnd, diff));
    const ns = res.map(r => r.n), star = (n) => (n <= h.par + (little ? 1 : 0) ? 3 : n <= h.par + 2 + (little ? 1 : 0) ? 2 : 1);
    return { id, par: h.par, diff, avg: ns.reduce((a, b) => a + b, 0) / runs, worst: Math.max(...ns), splash: res.reduce((a, r) => a + r.splash, 0) / runs,
      stars: res.map(r => star(r.n)).reduce((a, b) => a + b, 0) / runs, stuck: res.filter(r => r.stuck).length };
  };
  window.__golfHoles = () => COURSES.flatMap(c => c.holes.map(h => h.id));

  // ---------------------------------------------------------------
  // Living backgrounds (Nov 22, new plan point 2, part 4)
  // The still parts round a hole (the grass or sand, little grass tufts or sand ripples, bushes,
  // umbrellas, shells, starfish) are painted ONCE into a hidden canvas (sceneBase), so older tablets
  // stay smooth. Then cheap live bits "breathe" on top:
  //   flowers nod, palms sway, the sea laps and twinkles (drawScenery, under the course);
  //   soft cloud shadows drift across everything, butterflies flutter and bird shadows fly over the park,
  //   gulls glide over the beach, and fireflies come out in the evening (drawAir, over the course).
  // A hole can have a time of day (TIMES): h8 + b8 = sunset, h9 + b9 = evening, so playing all 9
  // in a row ends as the sun goes down. Calm motion (Parent corner): the scenery clock stands still
  // and nothing floats (the crabs, windmill and slider still move: they're part of the game).
  // ---------------------------------------------------------------
  const TIMES = {
    day:     null,
    sunset:  { mild: '#fff0de', wash: '#ffbf94', glow: 'rgba(255,150,90,0.3)', clouds: 0.06 },
    evening: { mild: '#e4ddfa', wash: '#9a8fdc', glow: 'rgba(255,190,150,0.16)', clouds: 0, flies: 14 },
    // (Dec 17, sports helper) sunset on snow: the warm wash turned white snow a muddy beige, so the snowy course gets
    // the pink glow snow really has when the sun goes down
    sunsetSnow: { mild: '#fff3f6', wash: '#f2b3cf', glow: 'rgba(255,160,150,0.26)', clouds: 0.04 },
  };
  const calmNow = () => !!(Arcade.calm && Arcade.calm());
  const scT = () => (calmNow() || !S ? 0 : S.t);
  const rnd1 = (i) => { const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };   // the same "random" every time
  let bases = new Map();       // painted scenery by key (hole | width | sharpness)

  function zoomK(bb, w) { return Math.min((w - 50) / bb.w, (H - 96) / bb.h, 1.7); }
  function zoomTo(ctx, bb, w) { const k = zoomK(bb, w); ctx.translate(w / 2 - k * bb.cx, 86 + (H - 92) / 2 - k * bb.cy); ctx.scale(k, k); }
  const isLive = (d) => d.kind === 'flower' || d.kind === 'palm';      // these move, so they're drawn every frame

  function sceneBase(ctx, w, sc) {
    const a = ctx.getTransform ? Math.abs(ctx.getTransform().a) : 1;
    const k = Math.max(0.5, Math.min(2, Math.round(a * 2) / 2));          // real pixels per game unit, in halves
    const key = sc.hole.id + '|' + Math.round(w) + '|' + k;
    let c = bases.get(key);
    if (c) return c;
    if (bases.size > 4) bases = new Map();
    c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(H * k);
    const x = c.getContext('2d'); x.scale(k, k); x.lineCap = 'round'; x.lineJoin = 'round';
    x.fillStyle = sc.look.ground; x.fillRect(0, 0, w, H);
    x.fillStyle = 'rgba(255,255,255,0.06)';
    for (let px = -H; px < w; px += 120) { x.beginPath(); x.moveTo(px, H); x.lineTo(px + H, 0); x.lineTo(px + H + 60, 0); x.lineTo(px + 60, H); x.fill(); }
    // little grass tufts (park) or wind ripples + pebbles in the sand (beach)
    const n = Math.round(w * H / 9000);
    for (let i = 0; i < n; i++) {
      const px = rnd1(i * 3 + 1) * w, py = rnd1(i * 3 + 2) * H, s = 0.7 + rnd1(i * 3 + 3) * 0.6;
      if (sc.snow) {             // snow: soft blue dips and little glints
        if (i % 2) { x.fillStyle = 'rgba(120,160,200,0.22)'; x.beginPath(); x.ellipse(px, py, 16 * s, 6 * s, 0, 0, 7); x.fill(); }
        else { x.fillStyle = 'rgba(255,255,255,0.9)'; x.beginPath(); x.arc(px, py, 2.2 * s, 0, 7); x.fill(); }
      } else if (!sc.beach) {
        x.strokeStyle = 'rgba(20,90,40,0.35)'; x.lineWidth = 2.5 * s; x.beginPath();
        x.moveTo(px - 5 * s, py - 6 * s); x.lineTo(px - 2 * s, py + 2 * s); x.lineTo(px, py - 8 * s); x.lineTo(px + 2 * s, py + 2 * s); x.lineTo(px + 6 * s, py - 5 * s); x.stroke();
      } else if (i % 3) {
        x.strokeStyle = 'rgba(190,140,60,0.35)'; x.lineWidth = 3 * s; x.beginPath();
        x.moveTo(px - 14 * s, py); x.quadraticCurveTo(px - 7 * s, py - 5 * s, px, py); x.quadraticCurveTo(px + 7 * s, py + 5 * s, px + 14 * s, py); x.stroke();
      } else { x.fillStyle = 'rgba(170,130,80,0.45)'; x.beginPath(); x.ellipse(px, py, 3.5 * s, 2.5 * s, 0, 0, 7); x.fill(); }
    }
    x.save(); zoomTo(x, sc.box, w);
    for (const d of sc.deco) if (!isLive(d)) drawDeco(x, d, 0);
    x.restore();
    bases.set(key, c);
    return c;
  }
  // ---------------------------------------------------------------
  // Grass with depth (Dec 17, visual plan). The greens are painted ONCE per hole too (courseBase), like
  // the scenery, so they cost one picture a frame instead of every wall and stripe:
  //   the whole course casts a soft shadow on the ground (down and right: the sun is up and left),
  //   the wooden rail has a lit top edge and a darker lower side,
  //   the grass is a little brighter near the sun and a little darker in the far corner, with fine blades,
  //   the rail throws a soft shadow just inside the top and left edges, with a faint light lip at the
  //   bottom and right, and the wooden blocks cast a shadow on the grass.
  // Only looks: the walls are exactly where they were (the ball, the bot and the tests don't change).
  // ---------------------------------------------------------------
  let turfs = new Map();       // painted greens by key (hole | width | sharpness)
  const hex3 = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  // a color mixed toward another (0 = c, 1 = to)
  function mixC(c, to, f) { const a = hex3(c), b = hex3(to); return 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * f)).join(',') + ')'; }
  // fill everything OUTSIDE the green, moved by (dx, dy): inside a clip to the green it lands as a band along one side
  function edgeBand(x, poly, dx, dy, color) {
    x.save(); x.translate(dx, dy); x.beginPath(); x.rect(-4000, -4000, 8000, 8000);
    poly.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath();
    x.fillStyle = color; x.fill('evenodd'); x.restore();
  }
  function courseBase(ctx, w, sc) {
    const a = ctx.getTransform ? Math.abs(ctx.getTransform().a) : 1;
    const k = Math.max(0.5, Math.min(2, Math.round(a * 2) / 2));
    const key = sc.hole.id + '|' + sc.look.turf + '|' + Math.round(w) + '|' + k;
    let c = turfs.get(key);
    if (c) return c;
    if (turfs.size > 4) turfs = new Map();
    c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(H * k);
    const x = c.getContext('2d'); x.scale(k, k); x.lineCap = 'round'; x.lineJoin = 'round';
    zoomTo(x, sc.box, w);
    const h = sc.hole, L = sc.look, greens = h.greens;
    // 1. the course's shadow on the ground
    for (const [d, al] of [[5, 0.10], [9, 0.08], [14, 0.06]]) {
      x.save(); x.translate(d * 0.7, d);
      for (const poly of greens) { polyPath(x, poly); x.lineWidth = 32; x.strokeStyle = `rgba(0,0,0,${al})`; x.stroke(); x.fillStyle = x.strokeStyle; x.fill(); }
      x.restore();
    }
    // 2. the rail: outline, wood, a darker lower side, a lit top edge
    for (const poly of greens) { polyPath(x, poly); x.lineWidth = 30; x.strokeStyle = INK; x.stroke(); }
    for (const poly of greens) {
      polyPath(x, poly); x.lineWidth = 21; x.strokeStyle = L.wall; x.stroke();
      x.save(); x.translate(2.5, 3.5); polyPath(x, poly); x.lineWidth = 7; x.strokeStyle = mixC(L.wall, '#3a2410', 0.28); x.stroke(); x.restore();
      x.save(); x.translate(-2, -2.5); polyPath(x, poly); x.lineWidth = 6; x.strokeStyle = L.wall2; x.stroke(); x.restore();
      x.save(); x.translate(-3.5, -4.5); polyPath(x, poly); x.lineWidth = 2.5; x.strokeStyle = 'rgba(255,255,255,0.45)'; x.stroke(); x.restore();
    }
    // 3. the grass
    const bb = sc.box, x0 = bb.cx - bb.w / 2, y0 = bb.cy - bb.h / 2;
    const grd = x.createLinearGradient(x0, y0, x0 + bb.w, y0 + bb.h);
    grd.addColorStop(0, mixC(L.turf, '#ffffff', 0.16)); grd.addColorStop(0.45, L.turf); grd.addColorStop(1, mixC(L.turf, '#0a3a14', 0.12));
    const light = mixC(L.turf, '#ffffff', 0.45), dark = mixC(L.turf, '#0a3a14', 0.35);
    for (const poly of greens) {
      polyPath(x, poly); x.fillStyle = grd; x.fill();
      x.save(); polyPath(x, poly); x.clip();
      x.fillStyle = 'rgba(255,255,255,0.13)';                       // mown stripes
      for (let px = 0; px < W; px += 80) x.fillRect(px, 0, 40, H);
      // fine blades: short strokes leaning a little, some lighter, some darker (the same every time)
      const rnd = math.seeded(1234 + poly.length * 17 + Math.round(poly[0][0] + poly[0][1]));
      const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]);
      const px0 = Math.min(...xs), px1 = Math.max(...xs), py0 = Math.min(...ys), py1 = Math.max(...ys);
      const n = Math.min(1400, Math.round((px1 - px0) * (py1 - py0) / 520));
      x.lineWidth = 1.7; x.lineCap = 'round';
      if (sc.snow) {             // the snowy course: frost sparkles + soft blue specks instead of blades
        for (const [col, al, rr] of [['#7fa9c9', 0.25, 1.6], ['#ffffff', 0.9, 1.4]]) {
          x.fillStyle = col; x.globalAlpha = al; x.beginPath();
          for (let i = 0; i < n / 3; i++) { const bx = px0 + rnd() * (px1 - px0), by = py0 + rnd() * (py1 - py0); x.moveTo(bx + rr, by); x.arc(bx, by, rr * (0.6 + rnd() * 0.8), 0, 7); }
          x.fill();
        }
      } else for (const [col, al] of [[dark, 0.32], [light, 0.4]]) {
        x.strokeStyle = col; x.globalAlpha = al; x.beginPath();
        for (let i = 0; i < n / 2; i++) {
          const bx = px0 + rnd() * (px1 - px0), by = py0 + rnd() * (py1 - py0), len = 4 + rnd() * 5, lean = (rnd() - 0.5) * 3;
          x.moveTo(bx, by); x.lineTo(bx + lean, by - len);
        }
        x.stroke();
      }
      x.globalAlpha = 1;
      // the rail's soft shadow inside the top + left edges, a faint light lip at the bottom + right
      for (const [d, al] of [[3, 0.1], [6, 0.08], [10, 0.06], [15, 0.04]]) edgeBand(x, poly, d * 0.7, d, `rgba(10,40,20,${al})`);
      for (const [d, al] of [[2, 0.14], [4, 0.08]]) edgeBand(x, poly, -d * 0.7, -d, `rgba(255,255,255,${al})`);
      // the wooden blocks' shadows on the grass
      h.blocks.forEach((bp, i) => {
        if (i >= h.blocks.length - h.castles.length) return;
        for (const [d, al] of [[5, 0.12], [9, 0.08]]) { x.save(); x.translate(d * 0.7, d); polyPath(x, bp); x.fillStyle = `rgba(10,40,20,${al})`; x.fill(); x.restore(); }
      });
      x.restore();
      polyPath(x, poly); x.lineWidth = 3; x.strokeStyle = INK; x.stroke();
    }
    turfs.set(key, c);
    return c;
  }
  // under the course: the painted ground, the moving flowers / palms, the sea
  function drawScenery(ctx, w, t, sc) {
    ctx.drawImage(sceneBase(ctx, w, sc), 0, 0, w, H);
    ctx.save(); zoomTo(ctx, sc.box, w);
    for (const d of sc.deco) if (isLive(d)) drawDeco(ctx, d, t);
    ctx.restore();
    // (the beach: the sea goes over the palm trees and umbrellas that stick out at the top)
    if (sc.beach) drawSea(ctx, w, t);
  }
  // over the course: cloud shadows, little visitors, the time of day
  function drawAir(ctx, w, t, sc) {
    const tm = TIMES[sc.snow && sc.time === 'sunset' ? 'sunsetSnow' : sc.time], calm = calmNow(), lite = G && G.lite && G.lite();
    // big soft cloud shadows sliding slowly across (one path per cloud, so overlaps don't get darker)
    const shade = tm ? tm.clouds : 0.09;
    if (shade > 0) {
      ctx.fillStyle = sc.beach ? `rgba(120,80,30,${shade})` : sc.snow ? `rgba(60,100,150,${shade})` : `rgba(10,60,30,${shade})`;
      for (let i = 0; i < 3; i++) {
        const span = w + 520, cx = ((rnd1(i + 40) * span + t * (12 + i * 4)) % span) - 260, cy = 110 + rnd1(i + 50) * (H - 200);
        ctx.beginPath();
        for (const [dx, dy, rx, ry] of [[-70, 10, 90, 55], [10, -20, 110, 70], [95, 12, 85, 52], [20, 35, 120, 45]]) { ctx.moveTo(cx + dx + rx, cy + dy); ctx.ellipse(cx + dx, cy + dy, rx, ry, 0, 0, 7); }
        ctx.fill();
      }
    }
    if (!calm) {
      if (sc.beach && sc.time !== 'evening') for (let i = 0; i < (lite ? 1 : 2); i++) drawGull(ctx, w, t, i);
      if (sc.snow) drawSnowfall(ctx, w, t, lite ? 24 : 60);
      else if (!sc.beach && sc.time !== 'evening') {
        for (let i = 0; i < (lite ? 1 : 2); i++) drawButterfly(ctx, w, t, i);
        drawBirdShadows(ctx, w, t);
      }
    }
    // the time of day: a light warm (sunset) or lilac (evening) wash over everything, stronger towards the
    // edges (so the course in the middle stays bright and easy to see), and a soft glow from one corner
    if (tm) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = tm.mild; ctx.fillRect(0, 0, w, H);
      const vg = ctx.createRadialGradient(w / 2, H / 2 + 20, H * 0.3, w / 2, H / 2 + 20, Math.max(w, H) * 0.62);
      vg.addColorStop(0, '#ffffff'); vg.addColorStop(1, tm.wash);
      ctx.fillStyle = vg; ctx.fillRect(0, 0, w, H);
      ctx.globalCompositeOperation = 'source-over';
      const gl = ctx.createRadialGradient(w * 0.85, -40, 10, w * 0.85, -40, w * 0.7);
      gl.addColorStop(0, tm.glow); gl.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gl; ctx.fillRect(0, 0, w, H);
      ctx.restore();
    }
    if (tm && tm.flies && !calm && !sc.snow) drawFireflies(ctx, w, t, lite ? 6 : tm.flies);
  }
  // Snowy Hollow: snowflakes drifting down and sideways (worked out from the clock, so nothing to keep)
  function drawSnowfall(ctx, w, t, n) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < n; i++) {
      const sp = 26 + rnd1(i + 300) * 30, r = 2 + rnd1(i + 400) * 3;
      const y = ((rnd1(i + 500) * (H + 40) + t * sp) % (H + 40)) - 20;
      const x = ((rnd1(i + 600) * w + Math.sin(t * 0.8 + i) * 18 + t * 8) % w + w) % w;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
  }
  // a butterfly seen from above, wandering in loops; its wings open and close
  function drawButterfly(ctx, w, t, i) {
    const x = w / 2 + Math.sin(t * 0.21 + i * 2.4) * w * 0.4 + Math.sin(t * 1.3 + i) * 18;
    const y = H / 2 + 20 + Math.sin(t * 0.33 + i * 1.7) * H * 0.36 + Math.cos(t * 1.7 + i) * 12;
    const dx = Math.cos(t * 0.21 + i * 2.4) * 0.21 * w * 0.4, dy = Math.cos(t * 0.33 + i * 1.7) * 0.33 * H * 0.36;
    const flap = 0.3 + 0.7 * Math.abs(Math.sin(t * 11 + i * 3));
    const col = ['#ff8fab', '#ffd166'][i % 2];
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(dy, dx) + Math.PI / 2);
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.beginPath(); ctx.ellipse(10, 16, 14 * flap, 9, 0, 0, 7); ctx.fill();   // its shadow
    ctx.lineWidth = 2.5; ctx.strokeStyle = INK;
    for (const sd of [-1, 1]) {
      ctx.save(); ctx.scale(sd * flap, 1);
      ctx.beginPath(); ctx.ellipse(8, -4, 9, 7, -0.5, 0, 7); ctx.fillStyle = col; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(6, 7, 6, 5, 0.5, 0, 7); ctx.fill(); ctx.stroke();
      draw.circle(ctx, 9, -5, 2.2, '#fff', 0);
      ctx.restore();
    }
    ctx.beginPath(); ctx.ellipse(0, 0, 2.6, 9, 0, 0, 7); ctx.fillStyle = INK; ctx.fill();
    ctx.restore();
  }
  // now and then two birds fly over the park: you only see their shadows gliding by
  function drawBirdShadows(ctx, w, t) {
    const P = 17, ph = t % P;
    if (ph > 7) return;
    const k = ph / 7, x0 = -80 + k * (w + 160), y0 = H * 0.75 - k * H * 0.45;
    ctx.fillStyle = 'rgba(0,40,20,0.16)';
    for (const [ox, oy] of [[0, 0], [-46, 26]]) {
      const x = x0 + ox, y = y0 + oy, f = Math.sin(t * 8 + ox) * 5;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 12, y - 10 + f, x - 26, y - 2 + f); ctx.quadraticCurveTo(x - 12, y - 2, x, y + 5);
      ctx.quadraticCurveTo(x + 12, y - 2, x + 26, y - 2 + f); ctx.quadraticCurveTo(x + 12, y - 10 + f, x, y); ctx.fill();
    }
  }
  // a seagull seen from above gliding across the beach (its shadow on the sand below it)
  function drawGull(ctx, w, t, i) {
    const span = w + 240, x = ((t * (34 + i * 9) + i * span * 0.55) % span) - 120;
    const y = 150 + i * 200 + Math.sin(t * 0.6 + i * 2) * 40;
    const flap = Math.sin(t * 6 + i) > 0.3 ? Math.sin(t * 12 + i) * 0.35 : 0;    // flap a bit, then glide
    for (const sh of [true, false]) {
      ctx.save(); ctx.translate(x + (sh ? 22 : 0), y + (sh ? 34 : 0)); ctx.rotate(0.06 * Math.sin(t + i));
      const wing = (sd) => { ctx.beginPath(); ctx.moveTo(0, -3); ctx.quadraticCurveTo(sd * 16, -10 - flap * 12, sd * 32, -2 - flap * 16); ctx.quadraticCurveTo(sd * 16, 2, 0, 5); ctx.closePath(); };
      if (sh) { ctx.fillStyle = 'rgba(120,80,30,0.18)'; wing(-1); ctx.fill(); wing(1); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, 0, 5, 12, 0, 0, 7); ctx.fill(); ctx.restore(); continue; }
      ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
      for (const sd of [-1, 1]) {
        wing(sd); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(sd * 29, -2 - flap * 15, 4, 0, 7); ctx.fillStyle = '#8d99ae'; ctx.fill();    // grey wing tips
      }
      ctx.beginPath(); ctx.ellipse(0, 0, 5.5, 12, 0, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-2.5, 11); ctx.lineTo(0, 17); ctx.lineTo(2.5, 11); ctx.fillStyle = '#ffb703'; ctx.fill();
      ctx.restore();
    }
  }
  // fireflies: little warm lights that drift and blink (evening holes)
  function drawFireflies(ctx, w, t, n) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const x = (rnd1(i + 70) * w + Math.sin(t * 0.4 + i * 1.3) * 60 + w) % w;
      const y = 90 + rnd1(i + 90) * (H - 110) + Math.sin(t * 0.55 + i * 2.1) * 30;
      const on = Math.max(0, Math.sin(t * 1.6 + i * 2.7));
      if (on < 0.05) continue;
      const gr = ctx.createRadialGradient(x, y, 0, x, y, 16);
      gr.addColorStop(0, `rgba(255,240,140,${0.9 * on})`); gr.addColorStop(1, 'rgba(255,220,80,0)');
      ctx.fillStyle = gr; ctx.fillRect(x - 16, y - 16, 32, 32);
      ctx.fillStyle = `rgba(255,255,220,${on})`; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
  // test hook for Snowy Hollow (Nov 28): a winter hole + one ball step (to check the ice and the drifts)
  window.__golfWinter = { hole: (id) => WINTER.find(h => h.id === id), step };
  // test + preview hook: draw just the scenery of a hole (no ball, no course) at a time t
  window.__golfScene = {
    W, H,
    levels: COURSES.flatMap(c => c.holes.map(h => ({ id: h.id, beach: !!c.beach, time: h.time || 'day' }))),
    cached: () => [...bases.keys()],
    turfCached: () => [...turfs.keys()],
    draw(ctx, id, t = 0, w = W, course = true) {
      const c = COURSES.find(cc => cc.holes.some(h => h.id === id)), idx = c.holes.findIndex(h => h.id === id);
      const sc = sceneInfo(c.holes[idx], idx, c), tt = calmNow() ? 0 : t;
      drawScenery(ctx, w, tt, sc);
      if (course) {      // the greens, so the picture looks like the game (no walls' extras)
        ctx.drawImage(courseBase(ctx, w, sc), 0, 0, w, H);
      }
      drawAir(ctx, w, tt, sc);
    },
  };

  // ---------------------------------------------------------------
  // Drawing
  // ---------------------------------------------------------------
  // flowers and bushes around the hole (the same ones every time for a hole)
  // (Seaside Cove: palm trees, beach umbrellas, shells and starfish instead)
  function makeDeco(h, idx, beach, snow) {
    const rnd = math.seeded(700 + idx * 31), list = [];
    const far = (x, y, m) => ![[0, 0], [m, 0], [-m, 0], [0, m], [0, -m], [m, m], [-m, -m], [m, -m], [-m, m]].some(([dx, dy]) => h.greens.some(p => inPoly(x + dx, y + dy, p)));
    for (let i = 0; i < 600 && list.length < 34; i++) {
      const x = -120 + rnd() * (W + 240), y = -60 + rnd() * (H + 120);
      const bush = rnd() < 0.3;
      if (!far(x, y, bush ? 52 : 34) || list.some(d => Math.hypot(d.x - x, d.y - y) < 60)) continue;
      const kind = snow ? (bush ? 'pine' : rnd() < 0.5 ? 'snowball' : 'twig')
        : !beach ? (bush ? 'bush' : 'flower') : bush ? (rnd() < 0.6 ? 'palm' : 'umbrella') : (rnd() < 0.5 ? 'shell' : 'star');
      list.push({ x, y, bush, kind, c: ['#ff8fab', '#ffd166', '#fff', '#c77dff', '#ff8c42'][Math.floor(rnd() * 5)], s: 0.8 + rnd() * 0.5 });
    }
    return list.sort((a, b) => a.y - b.y);
  }
  function polyPath(ctx, poly) { ctx.beginPath(); poly.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); }
  function oval(ctx, o, grow = 0) { ctx.beginPath(); ctx.ellipse(o[0], o[1], o[2] + grow, o[3] + grow, 0, 0, Math.PI * 2); }

  function render(g, ctx) {
    if (!S) return;
    const h = S.hole, b = S.ball, t = S.t, o = cupOptions(), L = S.look;
    const st = scT();          // the scenery clock (stands still in Calm motion)
    // the park (or the beach) around the hole: painted once, plus the swaying palms, nodding flowers and the sea
    drawScenery(ctx, g.W, st, S.scene);
    ctx.drawImage(courseBase(ctx, g.W, S.scene), 0, 0, g.W, H);
    ctx.save();
    // zoom in so the hole fills the screen under the score (small holes look bigger: good on phones)
    zoomTo(ctx, S.box, g.W);

    // the greens (a wooden wall round the outside, then the grass) are painted once too: see courseBase
    ctx.lineJoin = 'round';
    // slopes: arrows that slide the way the hill pushes
    for (const s of h.slopes) {
      ctx.save(); ctx.beginPath(); ctx.rect(s[0], s[1], s[2], s[3]); ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(s[0], s[1], s[2], s[3]);
      const a = Math.atan2(s[5], s[4]), off = (t * 60) % 60;
      ctx.translate(s[0] + s[2] / 2, s[1] + s[3] / 2); ctx.rotate(a);
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      for (let x = -240 + off; x < 240; x += 60) for (let y = -120; y <= 120; y += 60) { ctx.beginPath(); ctx.moveTo(x - 10, y - 14); ctx.lineTo(x + 6, y); ctx.lineTo(x - 10, y + 14); ctx.stroke(); }
      ctx.restore();
    }
    // ice: a pale blue frozen puddle with a shine that slides slowly across
    for (const s of h.ice) {
      oval(ctx, s, 6); ctx.fillStyle = '#ffffff'; ctx.fill();                       // (a snowy rim)
      oval(ctx, s); ctx.fillStyle = '#a8def6'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#5bb6e0'; ctx.stroke();
      ctx.save(); oval(ctx, s); ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineCap = 'round';
      const sh = ((st * 30) % (s[2] * 3)) - s[2] * 1.5;
      for (const [dx, dy, len, lw] of [[-0.45, -0.25, 0.5, 9], [-0.1, 0.2, 0.6, 7], [0.35, -0.35, 0.3, 6]]) {
        const x = s[0] + dx * s[2] + sh * 0.3, y = s[1] + dy * s[3];
        ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len * s[2] * 0.6, y - len * s[3] * 0.5); ctx.stroke();
      }
      ctx.restore();
    }
    for (const s of h.sand) {
      if (S.snow) {            // a soft snow drift (slows the ball like sand): white humps with blue shadows
        oval(ctx, s); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#9fc4dc'; ctx.stroke();
        ctx.fillStyle = 'rgba(120,170,210,0.25)';
        for (const k of [-0.4, 0.1, 0.5]) { ctx.beginPath(); ctx.ellipse(s[0] + k * s[2], s[1] + s[3] * 0.3, s[2] * 0.3, s[3] * 0.25, 0, 0, Math.PI); ctx.fill(); }
        continue;
      }
      oval(ctx, s); ctx.fillStyle = '#f4d58d'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#c9a34e'; ctx.stroke();
      const rnd = math.seeded(s[0] + s[1]); ctx.fillStyle = '#d9b560';
      for (let i = 0; i < 26; i++) { const a = rnd() * 7, r = Math.sqrt(rnd()) * 0.85; ctx.beginPath(); ctx.arc(s[0] + Math.cos(a) * r * s[2], s[1] + Math.sin(a) * r * s[3], 2.5, 0, 7); ctx.fill(); }
    }
    for (const s of h.water) {
      // the pond: deeper blue in the middle, a darker band just inside the edge, glints that twinkle (drawWaterShine)
      const wg = ctx.createRadialGradient(s[0] - s[2] * 0.25, s[1] - s[3] * 0.3, 4, s[0], s[1], Math.max(s[2], s[3]));
      wg.addColorStop(0, '#8be3fa'); wg.addColorStop(0.65, '#4cc9f0'); wg.addColorStop(1, '#2fa8da');
      oval(ctx, s); ctx.fillStyle = wg; ctx.fill();
      drawWaterShine(ctx, s, st);
      oval(ctx, s); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) { const x = s[0] - s[2] * 0.5 + i * s[2] * 0.33 + Math.sin(st * 1.3 + i) * 6, y = s[1] - s[3] * 0.4 + (i % 2) * s[3] * 0.6 + (i > 1 ? 14 : 0); ctx.beginPath(); ctx.moveTo(x - 16, y); ctx.quadraticCurveTo(x - 8, y - 7, x, y); ctx.quadraticCurveTo(x + 8, y + 7, x + 16, y); ctx.stroke(); }
      if (S.beach) drawFish(ctx, s[0] + Math.sin(st * 0.7) * s[2] * 0.35, s[1] + Math.cos(st * 0.7) * s[3] * 0.3, Math.cos(st * 0.7) > 0 ? 1 : -1, st);
      else drawDuck(ctx, s[0] + Math.sin(st * 0.5) * s[2] * 0.3, s[1] + Math.cos(st * 0.5) * s[3] * 0.25, Math.cos(st * 0.5) > 0 ? 1 : -1);
    }
    for (const r of h.bridges) drawBridge(ctx, r);
    h.blocks.forEach((poly, i) => {
      if (i >= h.blocks.length - h.castles.length) return;           // (sandcastles are drawn below)
      polyPath(ctx, poly); ctx.fillStyle = L.wall; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    });
    for (const c of h.castles) drawCastle(ctx, c, t);
    // the tee: a little mat
    draw.box(ctx, h.tee[0] - 20, h.tee[1] - 14, 40, 28, 6, '#57b8ff', 3);
    // pipes
    for (const p of h.pipes) {
      draw.circle(ctx, p.a[0], p.a[1], 21, '#c77dff', 4); draw.circle(ctx, p.a[0], p.a[1], 13, '#3a2a55', 3);
      ctx.save(); ctx.translate(p.b[0], p.b[1]); ctx.rotate(Math.atan2(p.dir[1], p.dir[0]));
      draw.box(ctx, -22, -17, 34, 34, 6, '#c77dff', 4); draw.box(ctx, 6, -21, 12, 42, 5, '#e0aaff', 4);
      ctx.restore();
    }
    // the cup + (later, on top of the ball) its flag
    draw.circle(ctx, h.cup[0], h.cup[1], o.cupR + 3, L.rim, 0);
    draw.circle(ctx, h.cup[0], h.cup[1], o.cupR, '#2b2b2b', 0);
    ctx.fillStyle = '#4a4a4a'; ctx.beginPath(); ctx.ellipse(h.cup[0], h.cup[1] + o.cupR * 0.35, o.cupR * 0.7, o.cupR * 0.45, 0, 0, 7); ctx.fill();
    if (o.magnetR > 100) { ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 4; ctx.setLineDash([10, 12]); ctx.beginPath(); ctx.arc(h.cup[0], h.cup[1], o.magnetR * (0.9 + 0.1 * Math.sin(t * 4)), 0, 7); ctx.stroke(); ctx.setLineDash([]); }

    // bumpers
    h.bumpers.forEach((m, i) => {
      const q = 1 + (S.squish['b' + i] || 0) * 0.16;
      draw.circle(ctx, m[0], m[1] + 4, m[2] * q, 'rgba(0,0,0,0.2)', 0);
      if (S.snow) drawSnowman(ctx, m[0], m[1], m[2] * q);
      else if (S.beach) drawBeachBall(ctx, m[0], m[1], m[2] * q, t);
      else { draw.circle(ctx, m[0], m[1], m[2] * q, '#ef476f', 4); draw.circle(ctx, m[0], m[1], m[2] * 0.62 * q, '#fff', 3); draw.circle(ctx, m[0], m[1], m[2] * 0.28 * q, '#ffd166', 3); }
    });
    // crabs
    h.crabs.forEach((c, i) => { const [x, y, vx, vy] = crabPos(c, t); drawCrab(ctx, x, y, c.r * (1 + (S.squish['c' + i] || 0) * 0.15), t, Math.hypot(vx, vy)); });
    // the sliding block
    if (h.slider) {
      const m = h.slider, [x, y] = sliderPos(m, t);
      ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(m.x - m.dx, m.y - m.dy); ctx.lineTo(m.x + m.dx, m.y + m.dy); ctx.stroke();
      draw.box(ctx, x - m.w / 2, y - m.h / 2, m.w, m.h, 7, '#ff8c42', 4);
      ctx.fillStyle = '#ffd166'; ctx.fillRect(x - m.w / 2 + 5, y - 6, m.w - 10, 12);
    }
    // the windmill (Dec 17, sports helper: it used to be two plain striped bars; now real windmill sails seen from
    // above: a wooden arm with a sail of little panels, a soft shadow on the grass, and a roof in the middle. The sails
    // are no wider than what the ball bumps into: 16 from the arm's middle line.)
    if (h.spinner) {
      const m = h.spinner, arm = (k) => { const a = bladeAngle(m, t, k); return [Math.cos(a), Math.sin(a)]; };
      const sail = (k, ox, oy, shadow) => {
        const [c, sn] = arm(k), px = -sn, py = c, r0 = m.len * 0.26, r1 = m.len * 0.98, wd = 12;
        const P = (r, w) => [m.x + ox + c * r + px * w, m.y + oy + sn * r + py * w];
        const quad = (pts) => { ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); };
        if (shadow) { quad([P(r0, -wd), P(r1, -wd), P(r1, wd), P(r0, wd)]); ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fill(); return; }
        quad([P(r0, -wd), P(r1, -wd), P(r1, wd), P(r0, wd)]);
        ctx.fillStyle = k % 2 ? '#fff6e8' : '#ef476f'; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = k % 2 ? 'rgba(239,71,111,0.55)' : 'rgba(255,255,255,0.6)';
        ctx.beginPath();
        for (let i = 1; i < 4; i++) { const r = r0 + (r1 - r0) * i / 4, a1 = P(r, -wd + 2), a2 = P(r, wd - 2); ctx.moveTo(a1[0], a1[1]); ctx.lineTo(a2[0], a2[1]); }
        for (const w of [-wd / 2, wd / 2]) { const a1 = P(r0 + 2, w), a2 = P(r1 - 2, w); ctx.moveTo(a1[0], a1[1]); ctx.lineTo(a2[0], a2[1]); }
        ctx.stroke();
        quad([P(r0, -wd), P(r1, -wd), P(r1, wd), P(r0, wd)]); ctx.lineWidth = 3.5; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.stroke();
        // the wooden arm along the middle, from the roof to the tip
        const e = P(m.len, 0);
        ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(e[0], e[1]); ctx.stroke();
        ctx.strokeStyle = '#b07040'; ctx.lineWidth = 4.5; ctx.stroke();
      };
      for (let k = 0; k < m.blades; k++) sail(k, 5, 7, true);
      for (let k = 0; k < m.blades; k++) sail(k, 0, 0, false);
      // the roof in the middle: eight sides, with a little gold cap
      ctx.beginPath();
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; ctx[i ? 'lineTo' : 'moveTo'](m.x + Math.cos(a) * 17, m.y + Math.sin(a) * 17); }
      ctx.closePath(); ctx.fillStyle = '#9c4f2e'; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; ctx.moveTo(m.x, m.y); ctx.lineTo(m.x + Math.cos(a) * 15, m.y + Math.sin(a) * 15); }
      ctx.stroke();
      draw.circle(ctx, m.x, m.y, 7, '#ffd166', 3);
      ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
    }

    // the ball's trail, then the ball
    for (const p of S.trail) if (p.a > 0) { ctx.globalAlpha = p.a * 0.35; draw.circle(ctx, p.x, p.y, BR * 0.7, '#fff', 0); }
    ctx.globalAlpha = 1;
    if (S.state === 'aim' && !S.done) drawAim(g, ctx, o);
    if (S.state !== 'pipe' && S.state !== 'splash') {
      let r = BR, x = b.x, y = b.y;
      const dropT = S.state === 'in' ? S.stateT : S.rp && S.rp.drop >= 0 ? S.rp.drop : -1;   // (dropping in: now, or in the replay)
      if (dropT >= 0) { const k = Math.min(1, dropT / 0.25); r = BR * (1 - k * 0.55); x = math.lerp(b.x, h.cup[0], k); y = math.lerp(b.y, h.cup[1], k); if (dropT > 0.6) r = 0; }
      if (r > 0) {
        // squash and stretch (game feel): along the way it's moving (S.sqA); stretched when hit, flat against walls
        const q = g.juice.squash('ball'), a = S.sqA || 0;
        ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(q.sy, q.sx); ctx.rotate(-a); ctx.translate(-x, -y);
        rollBall(x, y, r);
        drawBall(ctx, x, y, r, pickedBall(g).color, t, S.spin);
        ctx.restore();
      }
    }
    // the flag (it lifts out of the way when the ball is near)
    const near = Math.hypot(b.x - h.cup[0], b.y - h.cup[1]) < 90 || S.state === 'in';
    S.flagUp = math.lerp(S.flagUp || 0, near ? 1 : 0, 0.08);
    ctx.save(); ctx.translate(h.cup[0], h.cup[1] - S.flagUp * 26); ctx.globalAlpha = 1 - S.flagUp * 0.45;
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -58); ctx.stroke();
    drawFlagCloth(ctx, L.flag, st);
    ctx.restore();
    ctx.restore();
    // cloud shadows, butterflies / gulls / fireflies and the time of day go over everything but the score
    drawAir(ctx, g.W, st, S.scene);

    if (S.rp) { g.film.hud(ctx); drawReplayBars(ctx, g.W); g.filmShut(); return; }   // (the replay: film bars, no score)
    // ---- the score, top middle: which hole, how many putts, par ----
    if (g.state === 'play') g.film.hud(ctx);           // (the score stays put while the camera leans in on a hole in one)
    g.filmBars(ctx);
    const cx = g.W / 2;
    draw.box(ctx, cx - 170, 12, 340, 54, 27, 'rgba(255,255,255,0.92)', 4);
    // (flag + hole number)
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx - 146, 54); ctx.lineTo(cx - 146, 24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 146, 24); ctx.lineTo(cx - 124, 31); ctx.lineTo(cx - 146, 38); ctx.closePath(); ctx.fillStyle = '#ef476f'; ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
    draw.text(ctx, String(S.idx + 1), cx - 104, 41, { size: 32, color: '#ffd166' });
    draw.circle(ctx, cx - 44, 39, 13, '#fff', 3.5);
    draw.text(ctx, String(S.strokes), cx - 6, 41, { size: 34 * g.juice.size('strokes') });
    draw.text(ctx, 'Par ' + h.par, cx + 96, 41, { size: 24, color: '#4cc9f0' });

    // the hole's number, big, when it starts
    if (S.intro > 0 && S.strokes === 0 && !g.filmNaming()) {   // (a new hole shows its name on the film plate instead)
      ctx.globalAlpha = Math.min(1, S.intro * 2);
      draw.text(ctx, 'Hole ' + (S.idx + 1), cx, 118, { size: 54, color: '#ffd166' });
      ctx.globalAlpha = 1;
    }
    if (S.msg) {
      const k = Math.min(1, S.msg.t * 6), fade = Math.min(1, (1.6 - S.msg.t) * 3);
      ctx.globalAlpha = Math.max(0, fade);
      draw.text(ctx, S.msg.text, cx, H / 2 - 100 - S.msg.t * 14, { size: (30 + 34 * k) * g.juice.size('msg'), color: S.msg.color });
      ctx.globalAlpha = 1;
    }
  }

  // ---- A ball that really rolls (Dec 16, visual plan) ----
  // The ball keeps a little "turn" (a 3 x 3 rotation, S.spin). Each picture, the distance it moved
  // turns it about the line across its path, the way a real ball rolls on the grass. The dots on it
  // (the dimples) are points on the ball, so you can see it roll and slow down.
  const DIMPLES = (() => {
    const out = [], q = 1 / Math.sqrt(3);
    [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach(p => out.push(p));
    for (const a of [-q, q]) for (const b of [-q, q]) for (const c of [-q, q]) out.push([a, b, c]);
    return out;
  })();
  function rollBall(x, y, r) {
    const last = S.rollAt;
    S.rollAt = { x, y };
    if (!S.spin) S.spin = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    if (!last || r <= 0) return;
    const dx = x - last.x, dy = y - last.y, d = Math.hypot(dx, dy);
    if (d < 0.01 || d > 60) return;                 // still, or put back on the tee (no rolling then)
    // turn about the axis (-dy, dx, 0) by the distance / radius: the top of the ball moves the way it goes
    const ax = -dy / d, ay = dx / d, th = d / r, c = Math.cos(th), sn = Math.sin(th), k = 1 - c;
    const R = [c + ax * ax * k, ax * ay * k, ay * sn,
               ax * ay * k, c + ay * ay * k, -ax * sn,
               -ay * sn, ax * sn, c];
    const M = S.spin, out = new Array(9);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) out[i * 3 + j] = R[i * 3] * M[j] + R[i * 3 + 1] * M[3 + j] + R[i * 3 + 2] * M[6 + j];
    S.spin = out;
    S.rolled = (S.rolled || 0) + th;
  }
  // ---- Water + the flag, alive (visual plan) ----
  // Glints on a pond: little four-point stars that twinkle at fixed spots, and a darker band just inside the edge
  // (so the pond looks deep). `st` is the scenery clock: 0 in Calm motion, so the glints just sit still there.
  function drawWaterShine(ctx, s, st) {
    ctx.save(); oval(ctx, s); ctx.clip();
    ctx.strokeStyle = 'rgba(10,70,130,0.18)'; ctx.lineWidth = 14; oval(ctx, s); ctx.stroke();
    const rnd = math.seeded(s[0] * 7 + s[1]);
    for (let i = 0; i < 6; i++) {
      const a = rnd() * 6.28, r = 0.15 + rnd() * 0.6, x = s[0] + Math.cos(a) * r * s[2], y = s[1] + Math.sin(a) * r * s[3];
      const k = Math.max(0, Math.sin(st * 2.2 + i * 1.9));      // 0..1: each glint shines, then fades
      if (k < 0.05) continue;
      const z = 3 + k * 5;
      ctx.fillStyle = 'rgba(255,255,255,' + (0.35 + k * 0.6).toFixed(2) + ')';
      ctx.beginPath(); ctx.moveTo(x, y - z); ctx.quadraticCurveTo(x, y, x + z, y); ctx.quadraticCurveTo(x, y, x, y + z);
      ctx.quadraticCurveTo(x, y, x - z, y); ctx.quadraticCurveTo(x, y, x, y - z); ctx.fill();
    }
    ctx.restore();
  }
  // The flag: a cloth with a wave running from the pole to its tip (the tip flaps most), a lighter fold
  // and a soft shadow of the pole on the grass. Drawn at (0, 0) = the bottom of the pole.
  function drawFlagCloth(ctx, color, st) {
    ctx.strokeStyle = 'rgba(0,0,0,0.13)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(2, 2); ctx.lineTo(30, 12); ctx.stroke();               // the pole's shadow
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -58); ctx.stroke();
    const N = 6, W = 40, wave = (u) => Math.sin(st * 6 - u * 3.2) * (1.5 + u * 5);  // u 0..1 along the cloth
    const top = [], bot = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, x = u * W * (0.94 + 0.06 * Math.cos(st * 6 - u * 3.2)), d = wave(u);
      top.push([x, -58 + u * 10 + d]); bot.push([x, -34 - u * 10 + d]);
    }
    const path = () => {
      ctx.beginPath(); ctx.moveTo(top[0][0], top[0][1]);
      for (let i = 1; i <= N; i++) ctx.lineTo(top[i][0], top[i][1]);
      for (let i = N; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
      ctx.closePath();
    };
    path(); ctx.fillStyle = color; ctx.fill();
    ctx.save(); path(); ctx.clip();                                  // a lighter fold that moves with the wave
    for (let i = 0; i < N; i++) {
      const sh = Math.sin(st * 6 - (i + 0.5) / N * 3.2);
      if (sh > 0.2) { ctx.fillStyle = 'rgba(255,255,255,' + (sh * 0.28).toFixed(2) + ')'; ctx.fillRect(top[i][0], -70, W / N + 1, 50); }
      else if (sh < -0.2) { ctx.fillStyle = 'rgba(0,0,0,' + (-sh * 0.12).toFixed(2) + ')'; ctx.fillRect(top[i][0], -70, W / N + 1, 50); }
    }
    ctx.restore();
    path(); ctx.lineWidth = 3.5; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.stroke();
  }

  function drawBall(ctx, x, y, r, color, t, spin) {
    // a soft shadow where the ball touches the grass (darkest right under it)
    const sh = ctx.createRadialGradient(x + 2, y + r * 0.55, 0, x + 2, y + r * 0.55, r * 1.35);
    sh.addColorStop(0, 'rgba(0,0,0,0.34)'); sh.addColorStop(0.55, 'rgba(0,0,0,0.16)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh; ctx.beginPath(); ctx.ellipse(x + 2, y + r * 0.55, r * 1.35, r * 0.95, 0, 0, Math.PI * 2); ctx.fill();
    if (color === 'rainbow') { const gr = ctx.createLinearGradient(x - r, y - r, x + r, y + r); ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0', '#c77dff'].forEach((c, i) => gr.addColorStop(i / 4, c)); color = gr; }
    draw.circle(ctx, x, y, r, color, 0);
    // the dimples on the side that faces up (they slide round as it rolls)
    if (spin) {
      ctx.fillStyle = 'rgba(40,30,60,0.2)';
      for (const p of DIMPLES) {
        const px = spin[0] * p[0] + spin[1] * p[1] + spin[2] * p[2];
        const py = spin[3] * p[0] + spin[4] * p[1] + spin[5] * p[2];
        const pz = spin[6] * p[0] + spin[7] * p[1] + spin[8] * p[2];
        if (pz < 0.15) continue;
        const a = Math.atan2(py, px), rr = r * 0.2;
        ctx.beginPath(); ctx.ellipse(x + px * r * 0.82, y + py * r * 0.82, rr * Math.max(0.35, pz), rr, a, 0, Math.PI * 2); ctx.fill();
      }
    }
    // round shading: light from the top left, a little darker at the bottom right
    const sd = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.2, x, y, r * 1.05);
    sd.addColorStop(0, 'rgba(255,255,255,0.25)'); sd.addColorStop(0.6, 'rgba(255,255,255,0)'); sd.addColorStop(1, 'rgba(40,30,80,0.28)');
    ctx.fillStyle = sd; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    draw.circle(ctx, x, y, r, null, 3);
    draw.circle(ctx, x - r * 0.3, y - r * 0.35, r * 0.28, 'rgba(255,255,255,0.9)', 0);
  }
  function drawDuck(ctx, x, y, dir) {
    ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
    ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.ellipse(0, 0, 17, 12, 0, 0, 7); ctx.fillStyle = '#ffd166'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(20, -6); ctx.lineTo(29, -3); ctx.lineTo(20, 0); ctx.closePath(); ctx.fillStyle = '#ff8c42'; ctx.fill(); ctx.stroke();
    draw.circle(ctx, 12, -7, 9, '#ffd166', 3); draw.circle(ctx, 14, -9, 2, INK, 0);
    ctx.restore();
  }
  // ---- Seaside Cove drawings ----
  // the sea along the top of the screen (behind the score), with foam that laps in and out
  function drawSea(ctx, w, t) {
    const edge = (x) => 64 + Math.sin(x / 46 + t * 1.6) * 6 + Math.sin(t * 0.8) * 5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, 0);
    for (let x = w; x >= 0; x -= 12) ctx.lineTo(x, edge(x));
    ctx.closePath(); ctx.fillStyle = '#4cc9f0'; ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.beginPath();
    for (let x = 0; x <= w; x += 12) (x ? ctx.lineTo(x, edge(x)) : ctx.moveTo(x, edge(x)));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let x = 40 + (t * 18) % 160 - 160; x < w; x += 160) { ctx.beginPath(); ctx.moveTo(x, 30); ctx.quadraticCurveTo(x + 12, 22, x + 24, 30); ctx.quadraticCurveTo(x + 36, 38, x + 48, 30); ctx.stroke(); }
    // little twinkles on the water (Nov 22): each one blinks on and off by itself
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < Math.ceil(w / 110); i++) {
      const x = 50 + i * 110 + Math.sin(i * 7.1) * 30, y = 14 + (i % 3) * 14, s = Math.max(0, Math.sin(t * 1.8 + i * 2.3)) * 6;
      if (s < 1) continue;
      ctx.beginPath(); ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s); ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s); ctx.fill();
    }
  }
  // a wooden boardwalk over the water
  function drawBridge(ctx, r) {
    const [x, y, w, h] = r;
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x + 4, y + 8, w, h);
    draw.box(ctx, x, y, w, h, 6, '#d9a066', 4);
    ctx.strokeStyle = '#a86f3c'; ctx.lineWidth = 3;
    for (let px = x + 22; px < x + w - 8; px += 22) { ctx.beginPath(); ctx.moveTo(px, y + 4); ctx.lineTo(px, y + h - 4); ctx.stroke(); }
    // rope posts at the ends
    for (const [px, py] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) draw.circle(ctx, px, py, 8, '#8d5524', 3);
  }
  // a sandcastle seen from above: towers in the corners, a door, a little flag
  function drawCastle(ctx, c, t) {
    const [x, y, w, h] = c;
    draw.box(ctx, x, y, w, h, 8, '#f4d58d', 4);
    ctx.fillStyle = '#d9b560';
    for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(x + 10 + ((i * 37) % Math.max(10, w - 20)), y + 12 + ((i * 53) % Math.max(10, h - 24)), 2.5, 0, 7); ctx.fill(); }
    const tr = Math.min(14, w * 0.24);
    for (const [px, py] of [[x + tr, y + tr], [x + w - tr, y + tr], [x + tr, y + h - tr], [x + w - tr, y + h - tr]]) draw.circle(ctx, px, py, tr * 0.8, '#f9e0a6', 3);
    const cx = x + w / 2, cy = y + h / 2;
    ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx, cy + 8); ctx.lineTo(cx, cy - 20); ctx.stroke();
    const wv = Math.sin(t * 5) * 3;
    ctx.beginPath(); ctx.moveTo(cx, cy - 20); ctx.quadraticCurveTo(cx + 8, cy - 18 + wv, cx + 16, cy - 14); ctx.lineTo(cx, cy - 9); ctx.closePath();
    ctx.fillStyle = '#ef476f'; ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke();
  }
  // a beach ball (Seaside Cove's bumpers): it turns slowly
  function drawBeachBall(ctx, x, y, r, t) {
    const cols = ['#ef476f', '#fff', '#4cc9f0', '#fff', '#ffd166', '#fff'];
    for (let i = 0; i < 6; i++) {
      const a = t * 0.6 + i * Math.PI / 3;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, a, a + Math.PI / 3); ctx.closePath(); ctx.fillStyle = cols[i]; ctx.fill();
    }
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    draw.circle(ctx, x, y, r * 0.22, '#fff', 3);
  }
  // a friendly red crab: round body, two eyes on stalks, claws that wave, little legs that tap as it walks
  function drawCrab(ctx, x, y, r, t, speed) {
    ctx.save(); ctx.translate(x, y);
    const tap = Math.sin(t * 14) * Math.min(1, speed / 40) * 3;
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) {
      const ly = -r * 0.2 + i * r * 0.32, lx = sd * r * 0.85;
      ctx.beginPath(); ctx.moveTo(sd * r * 0.5, ly); ctx.lineTo(lx + sd * r * 0.4, ly + r * 0.25 + (i % 2 ? tap : -tap)); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(2, r * 0.25 + 4, r, r * 0.75, 0, 0, 7); ctx.fill();
    // claws
    const wave = Math.sin(t * 3) * 0.25;
    for (const sd of [-1, 1]) {
      ctx.save(); ctx.translate(sd * r * 0.95, -r * 0.55); ctx.rotate(sd * (0.5 + wave));
      draw.circle(ctx, 0, 0, r * 0.38, '#ff6b6b', 3.5);
      ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.moveTo(0, -r * 0.05); ctx.lineTo(-r * 0.12, -r * 0.4); ctx.lineTo(r * 0.12, -r * 0.4); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.beginPath(); ctx.ellipse(0, r * 0.15, r, r * 0.75, 0, 0, 7); ctx.fillStyle = '#ff6b6b'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    // eyes on stalks + a smile + rosy cheeks
    for (const sd of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(sd * r * 0.28, -r * 0.35); ctx.lineTo(sd * r * 0.32, -r * 0.7); ctx.lineWidth = 4; ctx.stroke();
      draw.circle(ctx, sd * r * 0.32, -r * 0.78, r * 0.22, '#fff', 3); draw.circle(ctx, sd * r * 0.32, -r * 0.76, r * 0.1, INK, 0);
      draw.circle(ctx, sd * r * 0.55, r * 0.3, r * 0.13, '#ffb3c1', 0);
    }
    ctx.beginPath(); ctx.arc(0, r * 0.12, r * 0.3, 0.2, Math.PI - 0.2); ctx.lineWidth = 3.5; ctx.stroke();
    ctx.restore();
  }
  // a little orange fish swimming round a pond (instead of the park's duck)
  function drawFish(ctx, x, y, dir, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1); ctx.rotate(Math.sin(t * 6) * 0.08);
    ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = INK;
    ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-24, -9); ctx.lineTo(-24, 9); ctx.closePath(); ctx.fillStyle = '#ff8c42'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 0, 15, 10, 0, 0, 7); ctx.fillStyle = '#ffa94d'; ctx.fill(); ctx.stroke();
    draw.circle(ctx, 7, -2, 2.5, INK, 0);
    ctx.restore();
  }
  // a snowman seen from above (his round body, his head on it, a carrot nose and a red scarf): Snowy Hollow's bumpers
  function drawSnowman(ctx, x, y, r) {
    draw.circle(ctx, x, y, r * 1.15, '#ffffff', 4);
    ctx.strokeStyle = '#ef476f'; ctx.lineWidth = r * 0.28; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, y, r * 0.74, 0.2, Math.PI - 0.2); ctx.stroke();                     // the scarf
    draw.circle(ctx, x, y - r * 0.12, r * 0.62, '#ffffff', 3.5);
    draw.circle(ctx, x - r * 0.22, y - r * 0.3, r * 0.09, INK, 0); draw.circle(ctx, x + r * 0.22, y - r * 0.3, r * 0.09, INK, 0);
    ctx.beginPath(); ctx.moveTo(x - r * 0.08, y - r * 0.1); ctx.lineTo(x + r * 0.45, y - r * 0.02); ctx.lineTo(x - r * 0.08, y + r * 0.06); ctx.closePath();
    ctx.fillStyle = '#ff8c42'; ctx.fill();
    draw.circle(ctx, x - r * 0.5, y + r * 0.5, r * 0.08, INK, 0); draw.circle(ctx, x + r * 0.5, y + r * 0.5, r * 0.08, INK, 0);
  }
  function drawDeco(ctx, d, t) {
    ctx.save(); ctx.translate(d.x, d.y); ctx.scale(d.s, d.s);
    if (d.kind === 'pine') {          // a snowy pine tree seen from above: 3 green stars, snow on top
      ctx.fillStyle = 'rgba(40,80,120,0.18)'; ctx.beginPath(); ctx.ellipse(8, 14, 34, 12, 0, 0, 7); ctx.fill();
      for (const [r, c] of [[30, '#2f8f46'], [21, '#3aa55a'], [12, '#4cbb6c']]) {
        ctx.beginPath();
        for (let i = 0; i < 14; i++) { const a = i * Math.PI / 7 + r * 0.05, rr = i % 2 ? r * 0.62 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
      }
      for (const [x, y, r] of [[-12, -10, 7], [10, -14, 6], [14, 8, 6], [-8, 12, 5], [0, -2, 6]]) draw.circle(ctx, x, y, r, '#ffffff', 0);
    } else if (d.kind === 'snowball') {
      ctx.fillStyle = 'rgba(40,80,120,0.16)'; ctx.beginPath(); ctx.ellipse(4, 6, 14, 6, 0, 0, 7); ctx.fill();
      draw.circle(ctx, 0, 0, 11, '#ffffff', 3); draw.circle(ctx, -3.5, -3.5, 3.5, '#e3f2fd', 0);
    } else if (d.kind === 'twig') {
      ctx.rotate(d.x % 3); ctx.strokeStyle = '#8d5524'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(12, 0); ctx.moveTo(2, 0); ctx.lineTo(8, -7); ctx.moveTo(-4, 0); ctx.lineTo(-9, 6); ctx.stroke();
    } else if (d.kind === 'palm') {
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.beginPath(); ctx.ellipse(6, 14, 34, 10, 0, 0, 7); ctx.fill();
      ctx.rotate(Math.sin(t * 1.2 + d.x) * 0.05);
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3 + 0.3;
        ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(20, 0, 22, 8, 0, 0, 7); ctx.fillStyle = '#2f9e55'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
      }
      draw.circle(ctx, 0, 0, 8, '#8d5524', 3); draw.circle(ctx, -4, 6, 4, '#6b3e1f', 0); draw.circle(ctx, 5, 4, 4, '#6b3e1f', 0);
    } else if (d.kind === 'umbrella') {
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.beginPath(); ctx.ellipse(8, 10, 30, 12, 0, 0, 7); ctx.fill();
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 28, a, a + Math.PI / 4); ctx.closePath(); ctx.fillStyle = i % 2 ? '#fff' : d.c === '#fff' ? '#4cc9f0' : d.c; ctx.fill(); }
      ctx.beginPath(); ctx.arc(0, 0, 28, 0, 7); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
      draw.circle(ctx, 0, 0, 4, '#ffd166', 2.5);
    } else if (d.kind === 'shell') {
      ctx.rotate(d.x % 1.5 - 0.7);
      ctx.beginPath(); ctx.moveTo(0, 9); ctx.arc(0, 0, 11, Math.PI * 1.05, Math.PI * 1.95, false); ctx.closePath();
      ctx.fillStyle = '#ffb3c1'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.lineWidth = 1.8; for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) { ctx.beginPath(); ctx.moveTo(0, 9); ctx.lineTo(Math.sin(a) * 10, -Math.cos(a) * 10); ctx.stroke(); }
    } else if (d.kind === 'star') {
      ctx.rotate(d.y % 1.2);
      ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 5 : 12; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath(); ctx.fillStyle = '#ff8c42'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
    } else if (d.bush) {
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.beginPath(); ctx.ellipse(0, 16, 30, 8, 0, 0, 7); ctx.fill();
      for (const [x, y, r] of [[-16, 4, 14], [16, 4, 14], [0, -6, 19]]) draw.circle(ctx, x, y, r, '#2f8f46', 3.5);
      draw.circle(ctx, 0, -2, 15, '#2f8f46', 0);
      draw.circle(ctx, -6, -10, 3.5, d.c, 0); draw.circle(ctx, 9, 0, 3.5, d.c, 0);
    } else {
      ctx.rotate(Math.sin(t * 1.5 + d.x) * 0.08);
      for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; draw.circle(ctx, Math.cos(a) * 7, Math.sin(a) * 7, 5.5, d.c, 2.5); }
      draw.circle(ctx, 0, 0, 4.5, '#ffd166', 2.5);
    }
    ctx.restore();
  }

  // The aiming picture: a dotted line showing the way, an arrow, and the "rubber band" you pull.
  function drawAim(g, ctx, o) {
    const b = S.ball, a = S.aim;
    let angle, power, show = false;
    if (a && a.power > 0) { angle = a.angle; power = a.power; show = true; }
    else if (S.keys) { angle = S.keyAim; power = S.charging ? S.keyPower : 0.45; show = true; }
    if (!show) {
      // a hint while nothing is happening: a soft ring pulsing round the ball
      const k = (S.t * 1.2) % 1;
      ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - k)})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(b.x, b.y, BR + 4 + k * 22, 0, 7); ctx.stroke();
      if ((S.strokes === 0 || (S.waitT || 0) > 6) && S.intro <= 0) drawHand(ctx, b, S.hole);   // (Dec 18: and after 6 s sitting still)
      return;
    }
    const col = power < 0.45 ? '#06d6a0' : power < 0.8 ? '#ffd166' : '#ef476f';
    // the dotted line (longer on Easy and for little kids)
    const steps = Math.round(120 * (g.little ? 1.5 : g.pick(1.2, 0.6, 0.3)));
    const path = sim(S.hole, b, S.t, angle, power, o, steps, true).path;
    path.forEach((p, i) => { ctx.globalAlpha = 0.9 * (1 - i / (path.length + 2)); draw.circle(ctx, p[0], p[1], 4.5, '#fff', 0); });
    ctx.globalAlpha = 1;
    // the pull-back band (behind the ball) and the arrow (in front)
    const len = 34 + power * 84, cx = Math.cos(angle), sy = Math.sin(angle);
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - cx * power * 70, b.y - sy * power * 70); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.stroke();
    const ax = b.x + cx * len, ay = b.y + sy * len;
    ctx.strokeStyle = INK; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(b.x + cx * 16, b.y + sy * 16); ctx.lineTo(ax, ay); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 8; ctx.stroke();
    ctx.save(); ctx.translate(ax, ay); ctx.rotate(angle);
    ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-8, -15); ctx.lineTo(-8, 15); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.stroke();
    ctx.restore();
  }
  // a little hand showing "pull back" before the first putt of a hole
  function drawHand(ctx, b, h) {
    const a = Math.atan2(h.cup[1] - b.y, h.cup[0] - b.x), k = (S.t * 0.7) % 1, pull = Math.min(1, k * 1.6) * 70;
    const x = b.x - Math.cos(a) * (26 + pull), y = b.y - Math.sin(a) * (26 + pull);
    ctx.globalAlpha = k > 0.85 ? (1 - k) / 0.15 : 0.9;
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 5; ctx.setLineDash([6, 8]); ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]);
    draw.circle(ctx, x, y, 13, '#ffd6a5', 3.5); draw.circle(ctx, x, y, 5, '#fff', 0);
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------
  // Menus
  // ---------------------------------------------------------------
  // a tiny picture of a hole for its button
  function holePic(h) {
    const pts = (p) => p.map(q => q.join(',')).join(' '), L = courseOf(h.id).look, beach = courseOf(h.id).beach, snow = courseOf(h.id).snow;
    let s = `<rect width="960" height="540" rx="50" fill="${L.ground}"/>`;
    if (beach) s += `<path d="M50 0 H910 A50 50 0 0 1 960 50 V70 Q720 100 480 70 T0 70 V50 A50 50 0 0 1 50 0 Z" fill="#4cc9f0"/>`;
    for (const p of h.greens) s += `<polygon points="${pts(p)}" fill="${L.turf}" stroke="#2b2b2b" stroke-width="40" stroke-linejoin="round"/>`;
    for (const p of h.greens) s += `<polygon points="${pts(p)}" fill="${L.turf}" stroke="${L.wall}" stroke-width="22" stroke-linejoin="round"/>`;
    for (const o of h.ice) s += `<ellipse cx="${o[0]}" cy="${o[1]}" rx="${o[2]}" ry="${o[3]}" fill="#a8def6" stroke="#5bb6e0" stroke-width="10"/><path d="M${o[0] - o[2] * 0.5} ${o[1] - o[3] * 0.2} l${o[2] * 0.35} ${-o[3] * 0.3} M${o[0] - o[2] * 0.2} ${o[1] + o[3] * 0.25} l${o[2] * 0.45} ${-o[3] * 0.4}" stroke="#fff" stroke-width="14" stroke-linecap="round"/>`;
    for (const o of h.sand) s += snow ? `<ellipse cx="${o[0]}" cy="${o[1]}" rx="${o[2]}" ry="${o[3]}" fill="#ffffff" stroke="#9fc4dc" stroke-width="8"/>` : `<ellipse cx="${o[0]}" cy="${o[1]}" rx="${o[2]}" ry="${o[3]}" fill="#f4d58d" stroke="#c9a34e" stroke-width="8"/>`;
    for (const o of h.water) s += `<ellipse cx="${o[0]}" cy="${o[1]}" rx="${o[2]}" ry="${o[3]}" fill="#4cc9f0" stroke="#2b2b2b" stroke-width="10"/>`;
    for (const o of h.bridges) s += `<rect x="${o[0]}" y="${o[1]}" width="${o[2]}" height="${o[3]}" rx="10" fill="#d9a066" stroke="#2b2b2b" stroke-width="10"/>`;
    for (const o of h.castles) s += `<rect x="${o[0]}" y="${o[1]}" width="${o[2]}" height="${o[3]}" rx="10" fill="#f4d58d" stroke="#2b2b2b" stroke-width="10"/>`;
    for (const c of h.crabs) s += `<ellipse cx="${c.x}" cy="${c.y}" rx="${c.r * 1.5}" ry="${c.r * 1.15}" fill="#ff6b6b" stroke="#2b2b2b" stroke-width="10"/><circle cx="${c.x - c.r * 0.5}" cy="${c.y - c.r * 0.3}" r="${c.r * 0.3}" fill="#fff"/><circle cx="${c.x + c.r * 0.5}" cy="${c.y - c.r * 0.3}" r="${c.r * 0.3}" fill="#fff"/>`;
    for (const o of h.slopes) s += `<rect x="${o[0]}" y="${o[1]}" width="${o[2]}" height="${o[3]}" fill="#fff" opacity="0.35"/><path d="M${o[0] + o[2] / 2 - 40} ${o[1] + o[3] / 2 - 30} l40 50 l40 -50" fill="none" stroke="#fff" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>`;
    for (const o of h.bumpers) s += snow ? `<circle cx="${o[0]}" cy="${o[1]}" r="${o[2] * 1.15}" fill="#fff" stroke="#2b2b2b" stroke-width="10"/><circle cx="${o[0]}" cy="${o[1]}" r="${o[2] * 0.6}" fill="#fff" stroke="#2b2b2b" stroke-width="8"/><circle cx="${o[0]}" cy="${o[1]}" r="${o[2] * 0.2}" fill="#ff8c42"/>` : `<circle cx="${o[0]}" cy="${o[1]}" r="${o[2]}" fill="#ef476f" stroke="#2b2b2b" stroke-width="10"/><circle cx="${o[0]}" cy="${o[1]}" r="${o[2] * 0.5}" fill="#fff"/>`;
    for (const o of h.pipes) s += `<circle cx="${o.a[0]}" cy="${o.a[1]}" r="30" fill="#c77dff" stroke="#2b2b2b" stroke-width="10"/><circle cx="${o.b[0]}" cy="${o.b[1]}" r="30" fill="#c77dff" stroke="#2b2b2b" stroke-width="10"/>`;
    if (h.spinner) s += `<path d="M${h.spinner.x - 50} ${h.spinner.y - 50} l100 100 M${h.spinner.x + 50} ${h.spinner.y - 50} l-100 100" stroke="#2b2b2b" stroke-width="34" stroke-linecap="round"/><path d="M${h.spinner.x - 50} ${h.spinner.y - 50} l100 100 M${h.spinner.x + 50} ${h.spinner.y - 50} l-100 100" stroke="#ef476f" stroke-width="18" stroke-linecap="round"/>`;
    if (h.slider) s += `<rect x="${h.slider.x - 22}" y="${h.slider.y - 40}" width="44" height="80" rx="10" fill="#ff8c42" stroke="#2b2b2b" stroke-width="10"/>`;
    s += `<circle cx="${h.tee[0]}" cy="${h.tee[1]}" r="24" fill="#fff" stroke="#2b2b2b" stroke-width="10"/>`;
    s += `<circle cx="${h.cup[0]}" cy="${h.cup[1]}" r="26" fill="#2b2b2b"/><path d="M${h.cup[0]} ${h.cup[1]} v-120" stroke="#2b2b2b" stroke-width="12" stroke-linecap="round"/><path d="M${h.cup[0]} ${h.cup[1] - 120} l76 26 l-76 26 Z" fill="${L.flag}" stroke="#2b2b2b" stroke-width="9" stroke-linejoin="round"/>`;
    return `<svg viewBox="0 0 960 540">${s}</svg>`;
  }
  const COURSE_PIC = `<svg viewBox="0 0 96 54"><rect width="96" height="54" rx="8" fill="#4aa957"/><path d="M20 46 V10" stroke="#2b2b2b" stroke-width="4" stroke-linecap="round"/><path d="M20 10 L46 18 L20 26 Z" fill="#ef476f" stroke="#2b2b2b" stroke-width="3" stroke-linejoin="round"/>` +
    `<path d="M62 8 H84 V22 A11 11 0 0 1 62 22 Z" fill="#ffc93c" stroke="#2b2b2b" stroke-width="3.5" stroke-linejoin="round"/><rect x="69" y="32" width="8" height="8" fill="#ffc93c" stroke="#2b2b2b" stroke-width="3"/><rect x="63" y="40" width="20" height="7" rx="2" fill="#8d5524" stroke="#2b2b2b" stroke-width="3"/></svg>`;
  // Seaside Cove's pictures: the "all 9 holes" tile and its tab (a palm tree by the sea)
  const BEACH_COURSE_PIC = `<svg viewBox="0 0 96 54"><rect width="96" height="54" rx="8" fill="#f2cf8a"/><path d="M8 0 H88 A8 8 0 0 1 96 8 V14 Q72 20 48 14 T0 14 V8 A8 8 0 0 1 8 0 Z" fill="#4cc9f0"/><path d="M20 46 V18" stroke="#2b2b2b" stroke-width="4" stroke-linecap="round"/><path d="M20 18 L46 26 L20 34 Z" fill="#ffd166" stroke="#2b2b2b" stroke-width="3" stroke-linejoin="round"/>` +
    `<path d="M62 22 H84 V34 A11 11 0 0 1 62 34 Z" fill="#ffc93c" stroke="#2b2b2b" stroke-width="3.5" stroke-linejoin="round"/><rect x="69" y="42" width="8" height="5" fill="#ffc93c" stroke="#2b2b2b" stroke-width="3"/></svg>`;
  const TAB_PARK = `<svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="34" fill="#8fe07a" stroke="#2b2b2b" stroke-width="4"/><ellipse cx="40" cy="58" rx="16" ry="6" fill="#2b2b2b"/><path d="M40 58 V18" stroke="#2b2b2b" stroke-width="5" stroke-linecap="round"/><path d="M40 18 L62 26 L40 35 Z" fill="#ef476f" stroke="#2b2b2b" stroke-width="3.5" stroke-linejoin="round"/></svg>`;
  const TAB_BEACH = `<svg viewBox="0 0 80 80"><clipPath id="gtb"><circle cx="40" cy="40" r="34"/></clipPath><g clip-path="url(#gtb)"><rect width="80" height="80" fill="#f2cf8a"/><path d="M0 0 H80 V30 Q60 38 40 30 T0 30 Z" fill="#4cc9f0"/></g>` +
    `<path d="M36 66 Q38 46 44 34" fill="none" stroke="#8d5524" stroke-width="6" stroke-linecap="round"/><path d="M44 34 Q30 24 18 32 M44 34 Q56 22 66 30 M44 34 Q40 18 30 14 M44 34 Q52 18 62 16" fill="none" stroke="#2f9e55" stroke-width="7" stroke-linecap="round"/>` +
    `<circle cx="40" cy="40" r="34" fill="none" stroke="#2b2b2b" stroke-width="4"/></svg>`;
  const SNOW_COURSE_PIC = `<svg viewBox="0 0 96 54"><rect width="96" height="54" rx="8" fill="#d6e8f5"/><ellipse cx="62" cy="34" rx="24" ry="11" fill="#a8def6" stroke="#5bb6e0" stroke-width="3"/><path d="M20 46 V10" stroke="#2b2b2b" stroke-width="4" stroke-linecap="round"/><path d="M20 10 L46 18 L20 26 Z" fill="#ef476f" stroke="#2b2b2b" stroke-width="3" stroke-linejoin="round"/>` +
    `<circle cx="80" cy="16" r="2.5" fill="#fff"/><circle cx="40" cy="38" r="2.5" fill="#fff"/><circle cx="88" cy="40" r="2" fill="#fff"/><circle cx="54" cy="10" r="2" fill="#fff"/></svg>`;
  // the Snow tab: a little snowman (2 snowballs, a carrot nose, a red scarf)
  const TAB_SNOW = `<svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="34" fill="#bfe3f7" stroke="#2b2b2b" stroke-width="4"/><circle cx="40" cy="52" r="15" fill="#fff" stroke="#2b2b2b" stroke-width="3.5"/>` +
    `<circle cx="40" cy="29" r="11" fill="#fff" stroke="#2b2b2b" stroke-width="3.5"/><circle cx="36" cy="27" r="2" fill="#2b2b2b"/><circle cx="44" cy="27" r="2" fill="#2b2b2b"/><path d="M40 31 L49 33 L40 35 Z" fill="#ff8c42"/>` +
    `<path d="M29 39 Q40 44 51 39" stroke="#ef476f" stroke-width="5" fill="none" stroke-linecap="round"/></svg>`;
  function levels(g) {
    const best = g.save.data.best || {}, list = [];
    for (const c of COURSES) {
      if (c.snow && !winterNow()) continue;            // Snowy Hollow: only in winter (it comes back every year)
      const open = !c.beach || beachOpen(g);
      c.holes.forEach((h, i) => {
        const prev = i === 0 ? open : (g.save.levels[c.holes[i - 1].id] || {}).done;
        list.push({ id: h.id, name: (i + 1) + '. ' + h.name, pic: holePic(h), locked: !prev, section: c.section, meta: best[h.id] ? ballChip(best[h.id]) + ' &middot; Par ' + h.par : 'Par ' + h.par });
      });
      const all = c.holes.every(h => (g.save.levels[h.id] || {}).done);
      list.push({ id: c.course, name: 'All ' + c.holes.length + ' holes', course: true, section: c.section, pic: c.snow ? SNOW_COURSE_PIC : c.beach ? BEACH_COURSE_PIC : COURSE_PIC, locked: !all,
        meta: best[c.course] ? ballChip(best[c.course]) : 'Par ' + c.holes.reduce((a, h) => a + h.par, 0) });
    }
    return list;
  }
  // pick your ball's color, for the canvas menus (Phaser + Rex UI, Nov 21). redraw() after a pick.
  function ballSVG(b) {
    const fill = b.color === 'rainbow' ? 'url(#golfRb)' : b.color;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><defs><linearGradient id="golfRb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ef476f"/><stop offset=".25" stop-color="#ffd166"/><stop offset=".5" stop-color="#06d6a0"/><stop offset=".75" stop-color="#4cc9f0"/><stop offset="1" stop-color="#c77dff"/></linearGradient></defs>` +
      `<circle cx="40" cy="40" r="26" fill="${fill}" stroke="#2b2b2b" stroke-width="5"/><circle cx="31" cy="30" r="7" fill="#fff" opacity="0.9"/></svg>`;
  }
  function extraRows(g, redraw) {
    const stars = totalStars(g), current = pickedBall(g).id;
    return [
      { t: 'chips', items: [{ svg: icons.star(true), text: String(stars) }] },
      { t: 'tiles', w: 110, h: 130, items: BALLS.map(b => {
        const ok = stars >= b.stars;
        return { pic: ballSVG(b), name: '', meta: ok ? [] : [{ svg: icons.star(true) }, { text: String(b.stars) }], locked: !ok, picked: b.id === current, attr: 'ball-' + b.id,
          onTap: () => { if (!ok) { Arcade.sfx('bonk'); return; } Arcade.sfx('click'); g.save.data.ball = b.id; g.store(); redraw(); } };
      }) },
    ];
  }

  // pick your ball's color (more colors as you win stars)
  function extraMenu(g) {
    const wrap = Arcade.h('div');
    wrap.appendChild(Arcade.h('h2', { class: 'ar-title', style: 'font-size:24px;margin-top:16px' }, 'Pick your ball'));
    const row = Arcade.h('div', { class: 'ar-grid' });
    const stars = totalStars(g), current = pickedBall(g).id;
    for (const b of BALLS) {
      const ok = stars >= b.stars;
      const fill = b.color === 'rainbow' ? 'url(#golfRb)' : b.color;
      const pic = `<svg viewBox="0 0 80 80"><defs><linearGradient id="golfRb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ef476f"/><stop offset=".25" stop-color="#ffd166"/><stop offset=".5" stop-color="#06d6a0"/><stop offset=".75" stop-color="#4cc9f0"/><stop offset="1" stop-color="#c77dff"/></linearGradient></defs>` +
        `<circle cx="40" cy="40" r="26" fill="${fill}" stroke="#2b2b2b" stroke-width="5"/><circle cx="31" cy="30" r="7" fill="#fff" opacity="0.9"/></svg>`;
      const tile = Arcade.h('button', { type: 'button', class: 'ar-tile' + (ok ? '' : ' locked') + (b.id === current ? ' picked' : ''), 'aria-label': b.id + ' ball' },
        `<div class="pic">${pic}</div><div class="meta">${ok ? '' : icons.star(true).replace('<svg', '<svg style="width:22px;height:22px;vertical-align:-4px"') + ' ' + b.stars}</div>` + (ok ? '' : `<div class="lock">${icons.lock}</div>`));
      tile.addEventListener('click', () => {
        if (!ok) { Arcade.sfx('bonk'); return; }
        Arcade.sfx('click');
        g.save.data.ball = b.id; g.store();
        row.querySelectorAll('.ar-tile').forEach(t => t.classList.remove('picked'));
        tile.classList.add('picked');
      });
      row.appendChild(tile);
    }
    wrap.appendChild(row);
    return wrap;
  }

  const Sv = (inner) => `<svg viewBox="0 0 80 80">${inner}</svg>`;
  const LINK = 'stroke="#2b2b2b" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
  Arcade.start({
    id: 'golf',
    looks: { kinds: ['trail'] },   // (Nov 24, the Star Road: stars unlock ball trails; see arcade/README.md)
    title: 'Putt-Putt Park',
    trophies: [
      { id: 'first', name: 'In the hole!', how: 'Finish a hole' },
      { id: 'ace', name: 'Hole in one', how: 'Get the ball in with one putt' },
      { id: 'birdie', name: 'Under par', how: 'Finish a hole in fewer putts than par' },
      { id: 'bank', name: 'Bank shot', how: 'Score after bouncing off two walls' },
      { id: 'pipe', name: 'Down the pipe', how: 'Send the ball through a pipe' },
      { id: 'windmill', name: 'Past the windmill', how: 'Finish the Windmill hole' },
      { id: 'all', name: 'All nine', how: 'Finish every hole' },
      { id: 'course', name: 'Round of golf', how: 'Play all 9 holes in a row' },
      { id: 'stars', name: 'Putting star', how: '3 stars on every hole' },
      { id: 'boing', name: 'Boing boing boing', how: 'Hit 3 bumpers with one putt', secret: true },
      { id: 'splash', name: 'Splash!', how: 'Putt into the pond', secret: true },
      { id: 'beach', name: 'Beach day', how: 'Stop in the sand', secret: true },
      { id: 'trick', name: 'Trick shot', how: 'Hole in one on the last hole', secret: true },
      { id: 'beachall', name: 'Beach champ', how: 'Finish every hole of Seaside Cove' },
      { id: 'course2', name: 'Day at the beach', how: 'Play all 9 beach holes in a row' },
      { id: 'bridge', name: 'Over the boardwalk', how: 'Finish the Boardwalk hole' },
      { id: 'crab', name: 'Crab bounce', how: 'Bounce off a crab', secret: true },
      // Winter Wonderland (Nov 28): Snowy Hollow
      { id: 'snowall', name: 'Snow champ', how: 'Finish every hole of Snowy Hollow' },
      { id: 'course3', name: 'Snow day', how: 'Play all 3 snowy holes in a row' },
      { id: 'icy', name: 'Ice glider', how: 'Glide over the ice', secret: true },
    ],
    logo: Arcade.logo({
      badge: Arcade.badges.golf,
      title: 'Putt-Putt', title2: 'Park', colors: ['#ffffff', '#ffd166'], bg: '#8fe07a',
      art: `<ellipse cx="170" cy="120" rx="60" ry="22" fill="#6fbf5e" ${LINK}/><ellipse cx="170" cy="120" rx="16" ry="7" fill="#2b2b2b"/>
            <path d="M170 120 V40" ${LINK}/><path d="M170 40 L210 52 L170 66 Z" fill="#ef476f" ${LINK}/>
            <g class="wobble"><circle cx="70" cy="104" r="20" fill="#fff" ${LINK}/><circle cx="63" cy="97" r="5" fill="#dfe7ee"/></g>` }),
    film: { y: 118 }, // (the film look at the start + the end: g.filmBars in shared.js)
    view: { w: W, h: H, flex: true, maxW: 1200 },
    background: '#2f8f46',
    // (Dec 3, Keith's "new, catchier tunes": a "putt-putt... PLINK!" whistle hook that steps up each time, then a chorus that rolls up into the cup)
    music: { tempo: 104, root: 60, scale: 'major', prog: [[1, 4, 5, 1], [6, 4, 1, 5], [4, 5, 3, 6]], drums: 'boombap', bass: 'bounce', lead: 'whistle', harmony: 'uke', swing: 0.14, pad: false, arp: true, arpSound: 'uke', seed: 1701,
      tune: { A: '5/2 5 r/4 8/2 r/2 10/4 | 6/2 6 r/4 8/2 r/2 11/4 | 7/2 7 r/4 9/2 r/2 12/4 | 10/4 8/2 5 8/8',
              B: '8/4 10/2 8 6/4 8 | 8/4 11/2 8 6/4 8 | 10/4 12/2 10 8/4 10 | 12/4 9/2 7 9/8',
              C: '4/8 6/8 | 5/8 7/8 | 5/4 3/4 5/8 | 6/4 8/4 10/8' } },
    // (Dec 3: a gentle "tee-up, and... swing" flute hook that answers itself higher, then a chorus that floats up)
    menuMusic: { tempo: 92, root: 60, scale: 'major', prog: [[1, 5, 6, 4], [4, 5, 1, 1], [2, 5, 1, 6]], drums: 'soft', bass: 'bounce', lead: 'flute', harmony: 'uke', pad: true, arp: true, arpSound: 'marimba', seed: 1702,
      tune: { A: '5/2 8 r/4 5/2 3 1/4 | 7/2 9 r/4 7/2 5 2/4 | 8/2 10 r/4 8/2 6 3/4 | 8/4 6 4/8',
              B: '6/4 8 11/4 8 | 7/4 9 12/4 9 | 10/4 12 12/2 13 10/4 | 8/12 r/4',
              C: '2/8 4/8 | 5/8 7/8 | 3/8 5/8 | 6/8 8/8' } },
    levelsTitle: 'Pick a hole',
    // two courses = two picture tabs on the hole picker (the kit does it, see levelTabs in shared.js)
    levelTabs: { Park: { icon: TAB_PARK, label: 'Park' }, Beach: { icon: TAB_BEACH, label: 'Beach' }, Snow: { icon: TAB_SNOW, label: 'Snow' } },
    // the cup gets a little smaller as you go: holes 1-3 Easy, 4-6 Normal, 7-9 Challenge (the whole course: Normal)
    levelDifficulty: (lv) => { const i = courseOf(lv.id).holes.findIndex(h => h.id === lv.id); return i < 0 ? 'normal' : i < 3 ? 'easy' : i < 6 ? 'normal' : 'challenge'; },
    // "Show me" (Nov 24, new plan point 6): the hand puts a finger on the ball, pulls back the other way and
    // lets go (the test bot's best putt), up to 2 putts. A putt that goes in ends the demo ("Your turn!").
    showMe: { secs: 7, think: demoThink },
    howTo: [
      { pic: Sv(`<circle cx="52" cy="28" r="12" fill="#fff" ${LINK}/><path d="M44 38 L24 62" stroke="#2b2b2b" stroke-width="4" stroke-dasharray="5 6" stroke-linecap="round"/><circle cx="22" cy="64" r="10" fill="#ffd6a5" ${LINK}/>`), text: 'Pull back, let go!', keys: 'Drag · or arrows + hold Space' },
      { pic: Sv(`<ellipse cx="40" cy="62" rx="20" ry="8" fill="#2b2b2b"/><path d="M40 62 V16" ${LINK}/><path d="M40 16 L64 24 L40 34 Z" fill="#ef476f" ${LINK}/>`), text: 'Get it in the cup' },
      { pic: Sv(`<circle cx="40" cy="40" r="26" fill="#ef476f" ${LINK}/><circle cx="40" cy="40" r="15" fill="#fff" ${LINK}/><circle cx="40" cy="40" r="6" fill="#ffd166" ${LINK}/>`), text: 'Bumpers go boing!' },
      { pic: Sv(`<ellipse cx="40" cy="44" rx="32" ry="22" fill="#4cc9f0" ${LINK}/><path d="M22 40 q6 -6 12 0 q6 6 12 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="52" cy="50" r="7" fill="#fff" ${LINK}/>`), text: 'Splash? Just try again' },
    ],
    levels,
    extraMenu,
    extraRows,
    canvasMenus: true,            // (Nov 21) the menus are drawn with Phaser + Rex UI (arcade/canvasmenu.js)
    setup,
    update,
    draw: render,
  });
})();
