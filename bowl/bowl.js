// =====================================================================
// Bowling Buddies (20-point plan #10, Dec 6): the arcade's first REAL 3D game.
//
// Swipe up from the ball to roll it down the lane and knock over the silly pins
// (happy pins, penguins, ducks). The pins tumble in 3D: each one leans, wobbles,
// topples, bumps its neighbors and slides into the pit.
//
//   How to roll:  slide the finger sideways first to move the ball, then flick UP
//                 (a faster flick = a faster ball; a flick to one side = it goes that way).
//                 BEND the flick (Dec 18) and the ball bends the same way: out to the side, then back in to the pins.
//                 Keys / buttons: Left + Right move the ball, Space (or Up) rolls it.
//                 Little kids may just TAP: the ball rolls straight.
//                 One thumb: the ball slides by itself, Roll when it's lined up.
//   A game:       frames (3 on Easy, 5 otherwise), 2 rolls each. Every pin = 1 point,
//                 a STRIKE (all in the first roll) +5, a SPARE (all in two) +3.
//   Easy (+ little kids): bouncy rainbow BUMPERS over the gutters, 6 big pins, and the
//                 ball curves gently towards the pins. Normal: 10 pins, a little help,
//                 no bumpers. Challenge: 10 pins, no help.
//   Nobody loses: every game ends with 1-3 stars.
//
// three.js (arcade/three.min.js, only on this page) draws the 3D picture into its own
// canvas; that canvas is copied into the kit's game picture every frame, so the kit's
// menus, particles, trails and buttons all work as in every other game. Without WebGL
// (a very old tablet) a simple flat drawing of the same alley is used instead.
// The rules (the ball, the pins, how they bump) are our own little physics below,
// worked out on the floor (x = left/right, z = down the lane, y = up).
//
// 4 alleys (the levels, bowl/art.js PLACES): Sunny Lanes, Penguin Ice (slippery!),
// Duck Pond, Disco Night (a mix of pins under a disco ball). Each opens the next.
// Saved (g.save.data): pins = every pin knocked down, strikes, spares, games.
// Test hooks at the end: window.__bowlState(), window.__bowlTest.
// =====================================================================
(function () {
  'use strict';
  const A = window.BowlArt;
  const { clamp } = Arcade.math;
  const INK = '#2b2b2b';
  let W = 960; const H = 540;    // (Dec 17, sports helper: the width grows on wide phones (view.flex), read from g.W each frame)

  // ---- the alley (lane units: about a big step each) ----
  const L = { HALF: 1.1, GUTTER: 0.34, NEAR: 1.4, FAR: -13.6, PIT: -14.0 };
  const BALL_R = 0.28, BALL_Z = 0.5;          // the ball, where it waits
  const PIN_R = 0.15, PIN_H = 0.75;           // a pin (its foot is a circle of PIN_R)
  const HEAD_Z = -10.9;                       // the front pin
  const KICK_X = L.HALF + L.GUTTER + 0.02;    // the side walls round the pins (they bounce pins back in)
  const FALL = 0.2;                           // a pin leaning more than this falls over (radians)

  // ---- how it plays per difficulty (little kids always get Easy) ----
  const FRAMES = { easy: 3, normal: 5, challenge: 5 };
  const HELP = { easy: [0.26, 2.2], normal: [0.55, 0.7], challenge: [9, 0] };   // [how near the middle it steers to, how strongly]
  const SPEED = { easy: [7.5, 10], normal: [6.5, 11], challenge: [6, 11.5] };   // the slowest / fastest roll
  // curved shots (Dec 18): how far the flick must bow before it counts (part of its length: little wobbles and a thumb's
  // natural arc stay straight), where it's a full curve, and how far out the ball then swings (lane units)
  const BEND = { from: 0.06, full: 0.2, out: 0.5 };
  const mode = (g) => (g.little ? 'easy' : g.difficulty) || 'normal';
  const bumpersOn = (g) => mode(g) === 'easy';

  // the pins' spots: Easy = 6 bigger-spaced pins (1, 2, 3), else 10 (1, 2, 3, 4)
  function rack(n) {
    const rows = n === 6 ? 3 : 4, sp = n === 6 ? 0.56 : 0.46, out = [];
    for (let r = 0; r < rows; r++) for (let i = 0; i <= r; i++) out.push([(i - r / 2) * sp, HEAD_Z - r * sp * 0.87]);
    return out;
  }

  // ---- three.js (if the device can) ----
  const T = window.THREE;
  let GL = null;                  // { renderer, scene, camera, art, alley, pins: [...meshes], ball, ... }
  let glFailed = !T;
  let layerAlpha = null, layerBroken = false;   // (can the game's 2D canvas be see-through? a layer that failed once stays off)
  function startGL() {
    if (GL || glFailed) return GL;
    try {
      const renderer = new T.WebGLRenderer({ antialias: !(Arcade.parent && Arcade.parent.lite()), alpha: false,    // (smooth edges cost a lot: not on a device we know is slow)
         powerPreference: 'low-power' });
      renderer.setPixelRatio(1);
      const art = A.build3D(T);
      const camera = new T.PerspectiveCamera(46, W / H, 0.1, 80);
      GL = { renderer, art, camera, scene: null, placeId: null, w: 0, h: 0, pins: [], kinds: '' };
      renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); renderer.domElement.style.display = 'none'; glFailed = true; GL = null; });
    } catch (e) { glFailed = true; GL = null; }
    return GL;
  }
  // a new scene for a place (lights, alley, ball); the pins are made in placePins()
  function sceneFor(place) {
    if (!startGL()) return;
    if (GL.placeId === place.id && GL.scene) return;
    const sc = new T.Scene();
    if (GL.scene) { GL.art.dropAlley(GL.alley); GL.ball.traverse((m) => m.geometry && m.geometry.dispose()); if (GL.scene.background && GL.scene.background.dispose) GL.scene.background.dispose(); }   // (the old place: give its memory back)
    sc.background = GL.art.makeSky(place);
    sc.fog = new T.Fog(place.sky, 30, 75);
    const li = A.lightOf(place);
    sc.add(new T.HemisphereLight(li.sky.color, li.ground, li.sky.power));
    const sun = new T.DirectionalLight('#ffffff', li.sun); sun.position.set(...li.at); sc.add(sun);
    const alley = GL.art.makeAlley(place, L);
    sc.add(alley);
    const ball = GL.art.makeBall(BALL_R);
    const ballShadow = GL.art.makeShadow(BALL_R * 1.05);
    sc.add(ball); sc.add(ballShadow);
    // the mirror (Dec 16): everything on the lane once more, upside down under the see-through lane = a polished floor
    const mirror = new T.Group(); mirror.scale.y = -1; sc.add(mirror);
    const mBall = new T.Mesh(ball.userData.spin.geometry, ball.userData.mat); mirror.add(mBall);
    GL.mirror = mirror; GL.mBall = mBall;
    // the pin machine's sweep bar (Dec 17): a striped bar on two rods, hidden until a sweep
    const bar = new T.Group(), bw = (L.HALF + L.GUTTER) * 2 + 0.24;
    const ink = new T.MeshBasicMaterial({ color: INK, side: T.BackSide }), trim = new T.MeshLambertMaterial({ color: place.trim || '#ffd166' });
    const add = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); bar.add(m); return m; };
    add(new T.BoxGeometry(bw, 0.2, 0.08), trim, 0, 0, 0); add(new T.BoxGeometry(bw + 0.04, 0.24, 0.12), ink, 0, 0, 0);
    const stripe = new T.MeshLambertMaterial({ color: '#ffffff' });
    for (let i = 0; i < 7; i++) add(new T.BoxGeometry(0.16, 0.2, 0.02), stripe, -bw / 2 + 0.3 + i * (bw - 0.6) / 6, 0, 0.045);
    for (const sx of [-1, 1]) { add(new T.BoxGeometry(0.06, 2.2, 0.06), trim, sx * (bw / 2 - 0.08), 1.1, 0); add(new T.BoxGeometry(0.09, 2.24, 0.09), ink, sx * (bw / 2 - 0.08), 1.1, 0); }
    bar.visible = false; alley.add(bar); GL.bar = bar;
    GL.scene = sc; GL.alley = alley; GL.ball = ball; GL.ballShadow = ballShadow; GL.placeId = place.id; GL.pins = []; GL.kinds = '';
  }
  // the pin meshes match S.pins (made again when the kinds change)
  function placePins() {
    if (!GL || !GL.scene) return;
    const kinds = S.pins.map(p => p.kind).join(',');
    if (kinds === GL.kinds) return;
    for (const m of GL.pins) { GL.scene.remove(m.g); GL.scene.remove(m.sh); GL.mirror.remove(m.mg); }
    GL.pins = S.pins.map(p => {
      const g = GL.art.makePin(p.kind), sh = GL.art.makeShadow(PIN_R * 1.15);
      const mg = GL.art.makePin(p.kind, true); GL.mirror.add(mg);
      GL.scene.add(g); GL.scene.add(sh);
      return { g, sh, mg };
    });
    GL.kinds = kinds;
  }

  let G = null, S = null;
  const placeOf = (lv) => A.PLACES.find(p => p.id === (lv && lv.id)) || A.PLACES[0];

  // ---------------------------------------------------------------
  // Setting up
  // ---------------------------------------------------------------
  function setup(g, level) {
    G = g;
    const place = placeOf(level), md = mode(g);
    S = { place, md, frame: 0, frames: FRAMES[md], roll: 0, score: 0, pinsDown: 0, strikes: 0, spares: 0,
      perFrame: [], state: 'aim', t: 0, clock: 0, idle: 0, ball: null, pins: [], banner: null, swipe: null,
      cam: { x: 0, y: 1.5, z: BALL_Z + 3.2, lx: 0, ly: 0.25, lz: HEAD_Z + 1 }, auto: 0, bumps: 0, hits: 0, clacks: 0,
      maxPins: 0, demoRolls: 0, firstHit: false, lastRoll: null, rec: new Arcade.motion.Recorder(3.2, 60), rep: null, replays: 0 };
    newFrame(g);
    sceneFor(place);
  }
  function newPins() {
    const n = S.md === 'easy' ? 6 : 10, kinds = S.place.pins;
    S.pins = rack(n).map(([x, z], i) => ({ i, kind: kinds[(i + S.frame) % kinds.length], x, z, x0: x, z0: z, vx: 0, vz: 0, y: 0, vy: 0,
      tilt: 0, tiltV: 0, dir: 0, spin: 0, lying: false, out: false, down: false, gone: false, sink: 0, wob: 0 }));
    S.maxPins = n;
  }
  function newFrame(g) {
    // (Dec 17) the last frame: the music steps up a key and a touch faster, like a last lap
    if (g && g.music) g.music.mood(S.frames > 1 && S.frame === S.frames - 1 ? { key: 2, tempo: 1.04 } : { key: 0, tempo: 1 });
    newPins();
    S.roll = 0; S.frameDown = 0;
    newBall(g);
  }
  function newBall(g) {
    S.ball = { x: 0, z: BALL_Z, y: 0, vx: 0, vz: 0, rolling: false, gutter: 0, inPit: false, q: S.ball ? S.ball.q : null };
    S.state = 'aim'; S.t = 0; S.idle = 0; S.swipe = null; S.path = []; S.bumps = 0; S.firstHit = false; S.hitT = 0;
  }

  // ---------------------------------------------------------------
  // Rolling the ball
  // ---------------------------------------------------------------
  // speed in lane units / s, angle in radians (+ = to the right), curve -1..1 (+ = swings out to the right, then back left)
  function roll(g, speed, angle, curve = 0) {
    if (S.state !== 'aim') return;
    const [lo, hi] = SPEED[S.md];
    speed = clamp(speed, lo, hi);
    angle = clamp(angle, -0.09, 0.09);
    const b = S.ball;
    b.vx = Math.sin(angle) * speed; b.vz = -Math.cos(angle) * speed; b.rolling = true;
    // A curve: a steady pull to one side, with a start the other way that makes up for it. So the ball still gets to the
    // pins where a straight roll would, but it comes in at an angle (like a real bowler's hook).
    let out = BEND.out * clamp(curve, -1, 1);
    if (out && S.md !== 'challenge') {                 // (Easy + Normal: never so far out that it drops off the lane)
      const side = Math.sign(out), mid = b.x + Math.tan(angle) * (BALL_Z - HEAD_Z) / 2;
      out = side * clamp(L.HALF - BALL_R - 0.04 - side * mid, 0, Math.abs(out));
    }
    const time = (BALL_Z - HEAD_Z) / -b.vz;            // how long it takes to reach the pins
    b.vx += 4 * out / time; b.pull = -8 * out / (time * time); b.out = out;
    S.path = [];
    S.state = 'roll'; S.t = 0; S.swipe = null; S.rec.clear();
    S.lastRoll = { x: b.x, speed, angle, curve, out };
    g.sfx('whoosh'); g.juice.squash('ball').hit(-0.2);
    if (g.demo) S.demoRolls++;
  }
  // How much a flick bends, -1..1: how far its middle bows away from the straight line between its two ends.
  // pts = the finger's spots since its lowest point. The first bit is left out: it may still be the slide sideways.
  function bendOf(pts) {
    const y0 = pts.length ? pts[0].y : 0, i0 = pts.findIndex(q => y0 - q.y >= 12);
    if (i0 < 0 || pts.length - i0 < 4) return 0;       // (too few spots to tell: straight)
    const a = pts[i0], z = pts[pts.length - 1], dx = z.x - a.x, dy = z.y - a.y, len = Math.hypot(dx, dy);
    if (len < 60) return 0;
    let bow = 0;
    for (let i = i0 + 1; i < pts.length - 1; i++) {
      const off = ((pts[i].x - a.x) * -dy + (pts[i].y - a.y) * dx) / len;      // + = right of the line (going up)
      if (Math.abs(off) > Math.abs(bow)) bow = off;
    }
    return Math.sign(bow) * clamp((Math.abs(bow) / len - BEND.from) / (BEND.full - BEND.from), 0, 1);
  }
  // the finger: slide sideways to move the ball, then flick up
  function aimInput(g, dt) {
    const p = g.input.pointer, b = S.ball;
    // (times are the real clock, not the game's: on a slow tablet a whole flick can happen between two pictures)
    const now = performance.now() / 1000;
    if (p.justDown) {
      // where the finger went down (a very quick flick can be down, up and gone within one picture)
      const sx = p.startX != null ? p.startX : p.x, sy = p.startY != null ? p.startY : p.y;
      S.swipe = { sx, sy, bx: b.x, low: { x: sx, y: sy, t: now - 1 / 60 }, up: false, pts: [{ x: sx, y: sy }] };
      S.idle = 0;
    }
    const sw = S.swipe;
    if (sw && p.down) {
      // the flick starts from the LOWEST point the finger reached (after any sliding sideways)
      if (p.y >= sw.low.y) { sw.low = { x: p.x, y: p.y, t: now }; sw.pts = []; }
      const last = sw.pts[sw.pts.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 2) sw.pts.push({ x: p.x, y: p.y });
      if (sw.sy - p.y > 28) sw.up = true;
      // before the flick: the ball follows the finger sideways
      if (!sw.up && !g.oneThumb) b.x = clamp(sw.bx + (p.x - sw.sx) / 330, -L.HALF + BALL_R, L.HALF - BALL_R);
    }
    if (sw && (p.justUp || !p.down)) {
      S.swipe = null;
      const dtS = Math.max(0.04, now - sw.low.t);
      const upBy = sw.low.y - p.y, vx = (p.x - sw.low.x) / dtS, vy = -upBy / dtS;
      // a flick (or a slow, clear push up: little hands are often slow): faster = faster ball; sideways = the way it goes
      if (upBy > 50 && (vy < -120 || upBy > 90)) {
        const speed = 5.5 + clamp((-vy - 150) / 1500, 0, 1) * 6.5;
        roll(g, speed, Math.atan2(vx, Math.max(60, -vy)) * 0.3, bendOf(sw.pts.concat([{ x: p.x, y: p.y }])));
      } else if (Math.abs(p.x - sw.sx) < 20 && Math.abs(sw.sy - p.y) < 20 && (g.little || g.oneThumb)) {
        roll(g, 8.6, 0);                 // little kids: a tap rolls it straight
      }
    }
    // keys / on-screen buttons
    const move = (g.input.down('ArrowRight', 'KeyD') ? 1 : 0) - (g.input.down('ArrowLeft', 'KeyA') ? 1 : 0);
    if (move) { b.x = clamp(b.x + move * 1.3 * dt, -L.HALF + BALL_R, L.HALF - BALL_R); S.idle = 0; }
    if (g.oneThumb && !S.swipe) {
      // one thumb: the ball glides from side to side by itself
      S.auto += dt;
      b.x = Math.sin(S.auto * 1.1) * 0.62;
    }
    if (g.input.hit('Space') || g.input.hit('ArrowUp') || g.input.hit('KeyW') || g.input.hit('Enter')) roll(g, 8.8, 0);
  }

  // ---------------------------------------------------------------
  // The physics (every 1/120 s)
  // ---------------------------------------------------------------
  function stepBall(g, dt) {
    const b = S.ball;
    if (!b.rolling) return;
    if (b.inPit) return;
    // a curved shot: the steady pull, until it gets to the pins (a bumper or the gutter ends it)
    if (b.pull && (b.gutter || S.bumps || S.firstHit || b.z < HEAD_Z)) b.pull = 0;
    const pull = b.pull || 0;
    b.vx += pull * dt;
    // a gentle helper: the ball curves towards the pins (Easy most, Challenge never)
    const [near, k] = HELP[S.md];
    if (k > 0 && b.z > HEAD_Z + 2 && !b.gutter) {
      const tt = (b.z - HEAD_Z) / Math.max(1, -b.vz);
      const land = b.x + b.vx * tt + pull * tt * tt / 2, want = clamp(land, -near, near);
      b.vx += ((want - b.x) / tt - pull * tt / 2 - b.vx) * Math.min(1, dt * k);
    }
    b.x += b.vx * dt; b.z += b.vz * dt;
    // the lane slows it a tiny bit
    const sp = Math.hypot(b.vx, b.vz), slow = Math.max(0, sp - 0.25 * dt) / Math.max(1e-6, sp);
    b.vx *= slow; b.vz *= slow;
    // bumpers or the gutter
    const edge = L.HALF - BALL_R;
    if (!b.gutter && Math.abs(b.x) > edge) {
      if (bumpersOn(g)) {
        b.x = Math.sign(b.x) * edge; b.vx = -b.vx * 0.75 - Math.sign(b.x) * 0.15;
        S.bumps++; g.sfx('spring'); g.juice.squash('ball').hit(0.25);
        if (S.bumps >= 3 && !g.demo) g.achieve('boing', 'Boing boing boing!');
      } else if (Math.abs(b.x) > edge + BALL_R * 0.55) {
        b.gutter = Math.sign(b.x); g.sfx('thud');
      }
    }
    if (b.gutter) {
      // in the gutter: it slides down the gutter to the end (it misses the pins)
      b.x += (b.gutter * (L.HALF + L.GUTTER / 2) - b.x) * Math.min(1, dt * 10);
      b.y += (-0.13 - b.y) * Math.min(1, dt * 10);
      b.vx = 0;
    }
    // the pins
    if (!b.gutter && b.z < HEAD_Z + 1.2) for (const p of S.pins) if (!p.gone) ballHitsPin(g, b, p);
    // off the end: into the pit
    if (b.z < L.PIT) { b.inPit = true; b.vx = b.vz = 0; }
    if (sp < 0.4) b.inPit = true;
    // the rolling rumble
    if (!b.inPit && Math.floor(S.clock * 9) !== Math.floor((S.clock - dt) * 9) && !g.demo) g.sfx('roll', { rate: (62 + sp * 4) / 90 });
    // where it has been (a curved ball leaves a swoosh on the lane)
    const lp = S.path[S.path.length - 1];
    if (b.out && !b.gutter && !b.inPit && (!lp || lp.z - b.z > 0.15)) S.path.push({ x: b.x, z: b.z, t: S.clock });
    // the worn trail (the Star Road) follows the ball on the screen
    const at = toScreen(b.x, BALL_R, b.z);
    if (at) g.looks.trail(at.x, at.y, { on: !b.inPit && !b.gutter });
  }
  // a pin is a few circles on the floor: its foot, and (when it leans) its middle + top
  function circles(p) {
    const s = Math.sin(p.tilt), dx = Math.cos(p.dir), dz = Math.sin(p.dir);
    if (s < 0.08) return [{ x: p.x, z: p.z, r: PIN_R, o: 0 }];
    return [{ x: p.x, z: p.z, r: PIN_R, o: 0 }, { x: p.x + dx * s * PIN_H * 0.42, z: p.z + dz * s * PIN_H * 0.42, r: PIN_R * 0.9, o: 0.42 },
      { x: p.x + dx * s * PIN_H * 0.8, z: p.z + dz * s * PIN_H * 0.8, r: PIN_R * 0.65, o: 0.8 }];
  }
  // how fast a spot on a pin moves (it slides AND it swings over)
  function spotV(p, c) {
    const sw = p.tiltV * Math.cos(p.tilt) * PIN_H * c.o;
    return { vx: p.vx + Math.cos(p.dir) * sw, vz: p.vz + Math.sin(p.dir) * sw };
  }
  // push a pin over: it starts leaning the way it was pushed
  function knock(p, ix, iz, strength) {
    const k = Math.hypot(ix, iz);
    if (k < 1e-4) return;
    const want = Math.atan2(iz, ix);
    if (p.tilt < 0.05) p.dir = want;
    else p.dir += Math.atan2(Math.sin(want - p.dir), Math.cos(want - p.dir)) * 0.3;
    p.tiltV += strength;
    p.wob = 0.6;
  }
  function ballHitsPin(g, b, p) {
    for (const c of circles(p)) {
      const dx = c.x - b.x, dz = c.z - b.z, d = Math.hypot(dx, dz), min = BALL_R + c.r;
      if (d >= min || d < 1e-6) continue;
      const nx = dx / d, nz = dz / d, pv = spotV(p, c);
      const vn = (b.vx - pv.vx) * nx + (b.vz - pv.vz) * nz;      // closing speed
      // move apart
      p.x += nx * (min - d) * 0.85; p.z += nz * (min - d) * 0.85; b.x -= nx * (min - d) * 0.15; b.z -= nz * (min - d) * 0.15;
      if (vn <= 0) return;
      const MB = 6, MP = 1, j = (1 + 0.55) * vn / (1 / MB + 1 / MP);
      b.vx -= j / MB * nx; b.vz -= j / MB * nz;
      p.vx += j / MP * nx * 0.5; p.vz += j / MP * nz * 0.5;
      p.vy += Math.min(1.6, j * 0.08);
      knock(p, nx, nz, 2.5 + j * 0.45);
      p.spin += (Math.random() - 0.5) * 6;
      clack(g, j);
      if (!S.firstHit) {
        S.firstHit = true; S.hitT = S.t;
        g.juice.stop(0.04); g.juice.shake(Math.min(7, 2 + j * 0.4)); g.sfx('clang', { vol: 0.7 });  // a strike already piles up clacks and topples, so the crash itself stays modest
      }
      return;
    }
  }
  function pinsHitPins(g) {
    const ps = S.pins.filter(p => !p.gone && p.y > -0.05);
    for (let i = 0; i < ps.length; i++) for (let k = i + 1; k < ps.length; k++) {
      const a = ps[i], b = ps[k];
      if (Math.abs(a.x - b.x) > 1.3 || Math.abs(a.z - b.z) > 1.3) continue;
      const ca = circles(a), cb = circles(b);
      let hit = null;
      for (const p of ca) { for (const q of cb) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < p.r + q.r) { hit = [p, q, d]; break; } } if (hit) break; }
      if (!hit) continue;
      const [p, q, d] = hit, min = p.r + q.r;
      let nx = (q.x - p.x) / (d || 1), nz = (q.z - p.z) / (d || 1);
      if (d < 1e-6) { nx = 1; nz = 0; }
      // move the feet apart (only a standing pin's foot really moves)
      const push = (min - d) * 0.5;
      a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
      const va = spotV(a, p), vb = spotV(b, q);
      const vn = (va.vx - vb.vx) * nx + (va.vz - vb.vz) * nz;
      if (vn <= 0) continue;
      const j = (1 + 0.4) * vn / 2;
      a.vx -= j * nx * 0.6; a.vz -= j * nz * 0.6; b.vx += j * nx * 0.6; b.vz += j * nz * 0.6;
      // the one that was hit leans over; a falling one that leans on another is slowed down a bit
      if (j > 0.12) knock(b, nx, nz, 1.6 + j * 1.6);
      if (p.o > 0) a.tiltV *= 0.85;
      if (j > 0.35) clack(g, j);
    }
  }
  function stepPins(g, dt) {
    const fr = S.place.friction;
    for (const p of S.pins) {
      if (p.gone) continue;
      // leaning: a little lean springs back (a wobble), a big one falls the rest of the way
      if (!p.lying) {
        const acc = p.tilt < FALL && p.tiltV < 2.2 ? -48 * p.tilt - 5 * p.tiltV : 16 * Math.sin(Math.max(p.tilt, 0.05));
        p.tiltV += acc * dt;
        p.tilt += p.tiltV * dt;
        if (p.tilt < 0) { p.tilt = 0; p.tiltV = 0; }
        if (p.tilt >= Math.PI / 2) {
          p.tilt = Math.PI / 2; p.lying = true;
          // it lands on its side: a bump that slides it along
          p.vx += Math.cos(p.dir) * p.tiltV * 0.25; p.vz += Math.sin(p.dir) * p.tiltV * 0.25;
          p.tiltV = 0;
          if (S.clacks < 30) g.sfx('topple', { rate: 0.85 + Math.random() * 0.3, vol: 0.87 });
        }
      }
      // sliding (lying pins roll + slide further; the ice is slippery)
      p.x += p.vx * dt; p.z += p.vz * dt;
      const sp = Math.hypot(p.vx, p.vz), f = (p.lying ? 2.6 : 4.2) * fr;
      const k = Math.max(0, sp - f * dt) / Math.max(1e-6, sp);
      p.vx *= k; p.vz *= k;
      if (p.lying) p.spin += sp * dt * 6 * Math.sign(p.vx * Math.sin(p.dir) - p.vz * Math.cos(p.dir) || 1);
      // flying up a little after a big hit
      p.vy -= 9.8 * dt; p.y += p.vy * dt;
      const floor = p.out === 'pit' ? -3 : p.out === 'gutter' ? -0.12 : 0;
      if (p.y < floor) { p.y = floor; p.vy = p.vy < -1.2 ? -p.vy * 0.3 : 0; }
      if (p.wob > 0) p.wob -= dt;
      // the side walls round the pins bounce them back in
      if (Math.abs(p.x) > KICK_X && p.out !== 'pit') { p.x = Math.sign(p.x) * KICK_X; p.vx = -p.vx * 0.5; }
      // off the lane: into the gutter or the pit = down
      if (!p.out && p.z < L.PIT) { p.out = 'pit'; p.vy = Math.min(p.vy, 0); }
      else if (!p.out && Math.abs(p.x) > L.HALF + PIN_R * 0.4 && p.z > HEAD_Z + 1) p.out = 'gutter';
    }
    pinsHitPins(g);
  }
  // the clatter of pins
  function clack(g, j) {
    if (S.clacks > 26 || g.demo && S.clacks > 10) return;
    S.clacks++; S.hits++;
    g.sfx('clack', { rate: 0.72 + Math.random() * 0.56, vol: Math.min(0.83, 0.26 + j * 0.1) });
  }
  const isDown = (p) => !!(p.gone || p.out || p.tilt > 0.45);
  const moving = () => S.pins.some(p => !p.gone && !p.out && (Math.hypot(p.vx, p.vz) > 0.06 || Math.abs(p.tiltV) > 0.15 || (!p.lying && p.tilt > 0.02 && p.tilt < 1.4)));

  // ---------------------------------------------------------------
  // The game: aim -> roll -> settle -> show -> sweep
  // ---------------------------------------------------------------
  function update(g, dt) {
    W = g.W || 960;
    if (!S) return;
    S.clock += dt; S.t += dt;
    if (S.state === 'aim') { S.idle += dt; aimInput(g, dt); }
    if (S.state === 'roll' || S.state === 'settle') {
      stepBall(g, dt);
      // fast pins: 2 smaller steps
      stepPins(g, dt / 2); stepPins(g, dt / 2);
      const b = S.ball;
      if (b.z < HEAD_Z + 3.4 && !b.gutter) record();
      if (S.state === 'roll' && (b.inPit || (b.gutter && b.z < L.FAR))) { S.state = 'settle'; S.t = 0; }
      if (S.state === 'settle' && ((S.t > 0.7 && !moving()) || S.t > 3.2)) countPins(g);
    } else if (S.state === 'show') {
      stepPins(g, dt);
      if (S.t > (S.banner && S.banner.big ? 1.9 : 1.3)) { if (wantReplay(g)) startReplay(g); else startSweep(g); }
    } else if (S.state === 'replay') {
      stepReplay(g, dt);
    } else if (S.state === 'sweep') {
      stepSweep(g);
      if (S.t > SWEEP) nextRoll(g);
    }
    if (S.banner) S.banner.t += dt;
    moveCamera(dt);
  }
  // ---- the pin machine (Dec 17, visual plan) ----
  // After each roll the machine above the pins does its job, like a real one: the pins still standing are lifted up out
  // of the way, a bar comes down in front of the pins and sweeps the fallen ones back into the pit, then lifts again and
  // the standing pins are set down where they were. Only looks: the same pins are gone / standing as before.
  const SWEEP = 1.1;                                   // seconds (it was 0.65 when the pins just sank away)
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  function startSweep(g) {
    S.state = 'sweep'; S.t = 0; g.sfx('swish');
    const downZ = S.pins.filter(p => isDown(p) && !p.gone && p.out !== 'pit').map(p => p.z);
    S.sw = { z0: Math.min(-8.6, Math.max(HEAD_Z + 0.55, ...downZ.map(z => z + 0.3))), clunk: false };
    sweepPose();
  }
  // where the bar is (y up, z down the lane) and how far the standing pins are lifted (0..1), from the sweep clock
  function sweepPose() {
    const w = S.sw, ph = S.t / SWEEP;
    w.y = 2.3 - 2.18 * smooth(0, 0.22, ph) + 2.18 * smooth(0.84, 1, ph);   // comes in from above the view
    w.z = w.z0 + (L.PIT - 0.05 - w.z0) * smooth(0.24, 0.82, ph);
    w.lift = smooth(0.06, 0.24, ph) * (1 - smooth(0.82, 0.98, ph));
  }
  function stepSweep(g) {
    if (!S.sw) startSweep(g);
    sweepPose();
    const w = S.sw;
    if (!w.clunk && S.t / SWEEP > 0.22) { w.clunk = true; g.sfx('thud', { rate: 0.8, vol: 0.5 }); }
    for (const p of S.pins) {
      if (!isDown(p) || p.gone) continue;
      if (w.y < 0.4 && p.z > w.z - 0.22) p.z = w.z - 0.22;            // pushed back by the bar
      if (p.z < L.PIT + 0.15 || p.out === 'pit') p.sink = Math.min(1, p.sink + 0.08);
      if (p.sink >= 1 || S.t / SWEEP > 0.84) p.gone = true;
    }
  }
  // ---- the strike replay (Dec 16, visual modernization) ----
  // While the ball is near the pins, Recorder (arcade/motion.js) writes down where everything is, 60 times a second. After
  // the first strike of a game it plays back in slow motion, seen from low down beside the pins. A tap skips it.
  // Not in Calm motion, not on slow devices, not without 3D.
  function record() {
    const b = S.ball, n = [b.x, b.z, b.y, b.inPit ? 1 : 0];
    for (const p of S.pins) n.push(p.x, p.z, p.y, p.tilt, p.dir, p.spin, p.lying ? 1 : 0, p.gone ? 1 : 0, p.out === 'pit' ? 1 : 0);
    S.rec.add(S.clock, n);
  }
  const wantReplay = (g) => S.banner && S.banner.kind === 'strike' && !S.replays && !g.demo && GL && !slow3D.flat && g.lite() === 0 && !Arcade.calm() && S.rec.end - S.rec.start > 0.5;
  function startReplay(g) {
    S.replays++; S.state = 'replay'; S.t = 0; S.banner = null;
    S.rep = { t: S.rec.start, side: S.ball.x > 0 ? -1 : 1, look: null, len: Math.min(S.rec.end, S.rec.start + 1.9) - S.rec.start };
    g.sfx('whoosh', { rate: 0.6 });
  }
  function stepReplay(g, dt) {
    const R = S.rep, gone = R.t - S.rec.start;
    // quick at first, slow where the ball meets the pins, then a little quicker again
    const meet = 3.0 / Math.max(5, S.lastRoll ? S.lastRoll.speed : 8), k = gone < meet - 0.05 ? 0.7 : gone < meet + 0.65 ? 0.24 : 0.5;
    R.t += dt * k;
    const n = S.rec.at(R.t);
    R.ball = Object.assign({}, S.ball, { x: n[0], z: n[1], y: n[2], inPit: n[3] > 0.5, gutter: 0, rolling: true, vx: 0, vz: -8 * k });
    R.pins = S.pins.map((p, i) => { const o = 4 + i * 9; return Object.assign({}, p, { x: n[o], z: n[o + 1], y: n[o + 2], tilt: n[o + 3], dir: n[o + 4], spin: n[o + 5], lying: n[o + 6] > 0.5, gone: n[o + 7] > 0.5, out: n[o + 8] > 0.5 ? 'pit' : false, sink: 0, wob: 0 }); });
    if (gone > R.len || (S.t > 0.25 && (g.input.pointer.justDown || g.input.hit('Space') || g.input.hit('Enter')))) { S.rep = null; startSweep(g); }
  }
  function countPins(g) {
    const before = S.frameDown;
    const down = S.pins.filter(p => isDown(p)).length;
    const now = down - before;
    S.frameDown = down; S.pinsDown += now;
    let bonus = 0, kind = now > 0 ? 'pins' : (S.ball.gutter ? 'gutter' : 'miss');
    const all = down === S.maxPins;
    if (all && S.roll === 0) { kind = 'strike'; bonus = 5; S.strikes++; }
    else if (all && S.roll === 1) { kind = 'spare'; bonus = 3; S.spares++; }
    S.score += now + bonus;
    S.perFrame[S.frame] = (S.perFrame[S.frame] || 0) + now + bonus;
    S.banner = { kind, n: now, bonus, t: 0, big: kind === 'strike' || kind === 'spare' };
    S.state = 'show'; S.t = 0;
    g.juice.pop('score', 0.5);
    // cheers
    const mid = toScreen(0, 0.5, HEAD_Z - 0.6) || { x: W / 2, y: 200 };
    if (kind === 'strike') {
      g.music.stinger('streak'); g.sfx('win'); g.juice.flash('#fff6c0', 0.25);
      for (let i = 0; i < 3; i++) g.particles.burst(mid.x + (i - 1) * 120, mid.y, { count: Arcade.calm && Arcade.calm() ? 6 : 22, shape: i === 1 ? 'star' : 'circle', colors: ['#ffd166', '#ef476f', '#06d6a0', '#4cc9f0', '#ff8fab'], speed: 300, gravity: 260, life: 1.2 });
    } else if (kind === 'spare') {
      g.music.stinger('treasure'); g.sfx('star');
      g.particles.burst(mid.x, mid.y, { count: Arcade.calm && Arcade.calm() ? 5 : 16, shape: 'star', colors: ['#ffd166', '#06d6a0', '#4cc9f0'], speed: 240, gravity: 220, life: 1.1 });
    } else if (now > 0) { g.sfx('coin'); g.juice.sparkle(mid.x, mid.y, { count: 6 + now }); }
    else g.sfx('nope');
    if (!g.demo) {
      const d = g.save.data;
      d.pins = (d.pins || 0) + now;
      if (kind === 'strike') { d.strikes = (d.strikes || 0) + 1; g.achieve('strike', 'STRIKE!'); }
      if (kind === 'spare') { d.spares = (d.spares || 0) + 1; g.achieve('spare', 'Spare!'); }
      if (now > 0) g.achieve('first', 'Pins down!');
      if (Math.abs(S.ball.out || 0) > 0.15) { d.curves = (d.curves || 0) + 1; if (now > 0) g.achieve('curve', 'Curvy ball!'); }
      if (d.pins >= 100) g.achieve('hundred', 'Pin crusher!');
      g.store();
    }
  }
  function nextRoll(g) {
    S.sw = null;
    const left = S.pins.filter(p => !p.gone).length;
    if (S.roll === 0 && left > 0) {
      // 2nd roll at the pins still standing (each stands up straight again where it is)
      S.roll = 1;
      for (const p of S.pins) if (!p.gone) Object.assign(p, { vx: 0, vz: 0, vy: 0, y: 0, tilt: 0, tiltV: 0, wob: 0 });
      newBall(g); S.banner = null;
      return;
    }
    S.frame++;
    S.banner = null;
    if (S.frame >= S.frames) { finishRound(g); return; }
    newFrame(g);
  }

  function finishRound(g) {
    if (S.done) return;
    S.done = true; S.state = 'done';
    const most = S.frames * S.maxPins, part = S.pinsDown / most;
    const cut = { easy: [0.6, 0.3], normal: [0.7, 0.45], challenge: [0.8, 0.55] }[S.md];
    const stars = part >= cut[0] ? 3 : part >= cut[1] ? 2 : 1;
    if (!g.demo) {
      const d = g.save.data;
      d.games = (d.games || 0) + 1;
      g.achieve('game', 'Bowling buddy!');
      if (S.strikes >= 2) g.achieve('double', 'Two strikes!');
      const done = A.PLACES.filter(p => p.id === S.place.id || (g.save.levels[p.id] || {}).done).length;
      if (done >= A.PLACES.length) g.achieve('all', 'Every alley!');
      g.store();
    }
    const i = A.PLACES.indexOf(S.place);
    // (Dec 17, playtester: the results scrolled on sideways phones and tablets: a smaller pins row with the counts
    //  beside it (the kit's chipsBeside, as in Snowy Slopes), so everything fits)
    g.finish({
      win: true, stars, score: S.score,
      title: S.strikes ? 'Strike star!' : stars === 3 ? 'Super bowling!' : 'Nice bowling!',
      rows: [{ t: 'pics', items: S.place.pins.map(k => A.pinSVG(k)).concat([A.ballSVG(g.looks.paint(0) || S.place.ball)]), size: 60 }], chipsBeside: true,
      lines: [{ icon: A.pinSVG(S.place.pins[0]), text: S.pinsDown + ' / ' + most }],
      next: i < A.PLACES.length - 1, delay: 300,
    });
  }

  // ---------------------------------------------------------------
  // The camera: behind the ball while aiming, follows it, stops near the pins
  // ---------------------------------------------------------------
  function moveCamera(dt) {
    const b = S.ball, c = S.cam;
    let want;
    if (S.state === 'replay') {                        // low down beside the pins, slowly swinging round them
      const u = S.t * 0.16, sd = S.rep.side, near = S.t < 0.05;
      want = { x: sd * (1.5 - u * 0.5), y: 0.62 + u * 0.35, z: HEAD_Z + 2.3 - u * 0.4, lx: -sd * 0.15, ly: 0.28, lz: HEAD_Z - 0.6 };
      for (const key in want) c[key] = near ? want[key] : c[key] + (want[key] - c[key]) * Math.min(1, dt * 5);      // (a cut, not a flight)
      return;
    }
    if (S.state === 'aim') want = { x: b.x * 0.55, y: 1.5, z: BALL_Z + 3.2, lx: b.x * 0.15, ly: 0.25, lz: HEAD_Z + 1 };
    else {
      const z = Math.max(b.z + 3.2, HEAD_Z + 4.4);
      want = { x: clamp(b.x, -0.6, 0.6) * 0.4, y: 1.55 - 0.15 * clamp((BALL_Z - b.z) / 12, 0, 1), z, lx: 0, ly: 0.15, lz: Math.min(b.z - 7, HEAD_Z - 1.6) };
      if (S.state === 'show') want.z = Math.max(HEAD_Z + 4.4, c.z);
      if (S.state === 'sweep' && S.t < 0.05 && Math.abs(c.x) > 1) Object.assign(c, want);        // (back from a replay: a cut)
    }
    const k = Math.min(1, dt * (S.state === 'aim' ? 4 : 7));
    for (const key in want) c[key] += (want[key] - c[key]) * k;
  }
  // a spot in the alley -> the game picture (view px), or null when behind the camera
  function toScreen(x, y, z) {
    const c = S.cam;
    // the camera's own directions
    let fx = c.lx - c.x, fy = c.ly - c.y, fz = c.lz - c.z; const fl = Math.hypot(fx, fy, fz); fx /= fl; fy /= fl; fz /= fl;
    let rx = -fz, rz = fx; const rl = Math.hypot(rx, rz); rx /= rl; rz /= rl;      // right = forward x up
    const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;                       // up = right x forward
    const px = x - c.x, py = y - c.y, pz = z - c.z;
    const d = px * fx + py * fy + pz * fz;
    if (d < 0.05) return null;
    const f = (H / 2) / Math.tan(46 * Math.PI / 360);
    return { x: W / 2 + (px * rx + pz * rz) / d * f, y: H / 2 - (px * ux + py * uy + pz * uz) / d * f, s: f / d };
  }

  // ---------------------------------------------------------------
  // Drawing
  // ---------------------------------------------------------------
  const tmpQ = T ? new T.Quaternion() : null, tmpV = T ? new T.Vector3() : null;
  function render(g, ctx) {
    W = g.W || 960;
    if (!S) setup(g, null);
    const t = Arcade.calm && Arcade.calm() ? 0 : S.clock;
    let layered = false;
    if (!tooSlow3D(g) && startGL() && GL.scene) layered = draw3D(g, ctx, t);
    else drawFlat(g, ctx, t);
    if (!layered) layerOff();
    drawSwoosh(g, ctx);
    g.filmBars(ctx);
    if (g.state !== 'menu' && g.state !== 'title') drawHUD(g, ctx);   // (Dec 18: the frame balls peeked out above the menus)
  }
  // a curved ball's swoosh: a ribbon on the lane behind it, wide + bright at the ball, gone after a moment
  function drawSwoosh(g, ctx) {
    const pts = S.path; S.swoosh = 0;
    if (!pts || pts.length < 3 || (S.state !== 'roll' && S.state !== 'settle')) return;
    const edge = [], back = [], b = S.ball;
    for (const q of pts) {
      const k = 1 - (S.clock - q.t) / 0.8;
      if (k <= 0 || q.z > S.cam.z - 0.9 || q.z < b.z + BALL_R * 0.4) continue;
      const w = BALL_R * 0.75 * k, l = toScreen(q.x - w, 0.01, q.z), r = toScreen(q.x + w, 0.01, q.z);
      if (l && r) { edge.push(l); back.unshift(r); }
    }
    if (edge.length < 2) return;
    S.swoosh = edge.length;
    const first = edge[0], end = edge[edge.length - 1], gr = ctx.createLinearGradient(0, first.y, 0, end.y);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0.85)');
    ctx.beginPath(); edge.concat(back).forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath();
    ctx.fillStyle = gr; ctx.fill();
  }
  // Older tablets (Dec 15, the big check): lite drawing makes the 3D picture smaller (below). Still fewer than ~20 pictures
  // a second for 3 s while playing? Then this device is too slow for 3D: the flat alley (drawFlat, ~15x quicker) from
  // now on, for this visit. (A grown-up's "Always sharp" never goes lite, so it keeps the 3D.)
  const slow3D = { last: 0, sec: 0, flat: false };
  function tooSlow3D(g) {
    const now = performance.now(), gap = now - slow3D.last; slow3D.last = now;
    if (!slow3D.flat && g.state === 'play' && g.lite() >= 2 && gap < 1000) {
      slow3D.sec = gap > 50 ? slow3D.sec + gap / 1000 : Math.max(0, slow3D.sec - gap / 1000);
      if (slow3D.sec > 3) slow3D.flat = true;
    }
    return slow3D.flat;
  }
  function draw3D(g, ctx, t) {
    sceneFor(S.place); placePins();
    // the 3D picture is made at the screen's sharpness (lite drawing = fewer pixels by itself)
    const k = Math.min(2, Math.max(0.5, ctx.getTransform().a || 1));
    const k3 = g.lite() ? k * 0.7 : k;
    const w = Math.round(W * k3), h = Math.round(H * k3);
    const cam = GL.camera, c = S.cam;
    if (GL.w !== w || GL.h !== h) { GL.renderer.setSize(w, h, false); GL.w = w; GL.h = h; cam.aspect = W / H; cam.updateProjectionMatrix(); }
    cam.position.set(c.x, c.y, c.z); cam.lookAt(c.lx, c.ly, c.lz);
    GL.alley.userData.bumpers.visible = bumpersOn(g);
    // the ball: rolls the way it moves
    const V = S.rep && S.rep.ball ? S.rep : S;                           // (what to show: now, or the replay)
    const b = V.ball, ball = GL.ball;
    ball.visible = !b.inPit || b.z > L.PIT - 0.3;
    ball.position.set(b.x, BALL_R + b.y, b.z);
    const sq = g.juice.squash('ball'); ball.scale.set(sq.sx, sq.sy, sq.sx);
    if (b.rolling && !b.inPit) {
      const sp = Math.hypot(b.vx, b.vz);
      const dt = Math.min(0.1, S.clock - (GL.spunAt || S.clock)); GL.spunAt = S.clock;
      if (sp > 0.01) { tmpV.set(-b.vz / sp, 0, b.vx / sp); tmpQ.setFromAxisAngle(tmpV, -sp / BALL_R * dt); ball.userData.spin.quaternion.premultiply(tmpQ); }
      if (b.pull) { tmpQ.setFromAxisAngle(tmpV.set(0, 1, 0), -Math.sign(b.pull) * 7 * dt); ball.userData.spin.quaternion.premultiply(tmpQ); }   // (a curved ball also spins sideways)
    }
    const paint = g.looks.paint(t);
    ball.userData.mat.color.set(paint || S.place.ball).multiplyScalar(1.25);
    GL.ballShadow.position.set(b.x, b.gutter ? -0.12 : 0.004, b.z); GL.ballShadow.visible = ball.visible;
    // the polished lane: reflections only when there's time for them (not in lite drawing; then the lane isn't see-through)
    const shine = !g.lite(), lm = GL.alley.userData.lane;
    if (GL.shine !== shine || GL.shineAt !== GL.placeId) { GL.shine = shine; GL.shineAt = GL.placeId; lm.transparent = shine; lm.needsUpdate = true; }
    GL.mirror.visible = shine;
    if (shine) { GL.mBall.visible = ball.visible && !b.gutter; GL.mBall.position.copy(ball.position); GL.mBall.scale.copy(ball.scale); GL.mBall.quaternion.copy(ball.userData.spin.quaternion); }
    // the pins (cheer: how much the standing pins bounce while you aim; more when your finger is on the ball)
    const cheer = S.state === 'aim' && !S.rep && !Arcade.calm() && !g.demo ? (S.swipe ? 1 : 0.55) : 0;
    GL.cheer = cheer;
    if (GL.bar) { GL.bar.visible = !!(S.sw && S.state === 'sweep'); if (S.sw) GL.bar.position.set(0, S.sw.y + 0.1, S.sw.z); }
    V.pins.forEach((p, i) => {
      const m = GL.pins[i]; if (!m) return;
      m.g.visible = m.sh.visible = !p.gone; m.mg.visible = false;
      if (p.gone) return;
      const dx = Math.cos(p.dir), dz = Math.sin(p.dir);
      // lean towards (dx, dz): turn round the line (dz, 0, -dx) on the floor
      tmpV.set(dz, 0, -dx); m.g.quaternion.setFromAxisAngle(tmpV, p.tilt);
      if (p.lying) { tmpQ.setFromAxisAngle(tmpV.set(dx, 0, dz), p.spin * 0.15); m.g.quaternion.premultiply(tmpQ); }
      const lift = Math.sin(p.tilt) * PIN_R * 0.8;
      // (Dec 17) the pin machine lifts the standing pins out of the bar's way; while you aim, they bob and sway, cheering
      const up = S.sw && !isDown(p) ? S.sw.lift * 0.45 : 0;   // just high enough for the bar to pass under
      let hop = 0, sway = 0;
      if (cheer && !p.lying) { const ph = t * 5.2 + p.i * 0.85; hop = Math.pow(Math.max(0, Math.sin(ph)), 2) * 0.07 * cheer; sway = Math.sin(ph * 0.5 + p.i) * 0.08 * cheer; }
      m.g.position.set(p.x, p.y + lift - p.sink * 0.8 + up + hop, p.z);
      // a standing pin wobbles happily when nudged
      const wob = p.wob > 0 && !p.lying ? Math.sin(p.wob * 30) * 0.04 * p.wob : 0;
      m.g.rotation.z += wob + sway;
      m.sh.position.set(p.x + dx * Math.sin(p.tilt) * 0.3, Math.max(-0.12, p.y > 0 ? 0.005 : p.y + 0.005), p.z + dz * Math.sin(p.tilt) * 0.3);
      m.sh.visible = p.sink < 0.5 && p.out !== 'pit';
      if (up) m.sh.scale.setScalar(PIN_R * 1.15 * (1 - up * 0.5));
      else if (m.sh.scale.x !== PIN_R * 1.15) m.sh.scale.setScalar(PIN_R * 1.15);
      if (shine && p.y > -0.05 && !p.out) { m.mg.visible = true; m.mg.position.copy(m.g.position); m.mg.quaternion.copy(m.g.quaternion); }
    });
    // living bits: the lights on the arch twinkle, the big pin dances, the disco ball turns
    const ud = GL.alley.userData;
    ud.bulbs.forEach((bl, i) => { bl.visible = t === 0 || Math.floor(t * 3 + i) % 3 !== 0; });
    ud.bigPin.rotation.z = Math.sin(t * 2.2) * 0.12; ud.bigPin.position.y = 2.4 + Math.abs(Math.sin(t * 4.4)) * 0.06;
    if (ud.discoBall) ud.discoBall.rotation.y = t * 0.8;
    if (ud.spots) ud.spots.forEach((s, i) => s.position.set(Math.sin(t * 0.7 + i * 1.7) * 2.2, 0.01 + i * 0.001, -6 + Math.cos(t * 0.5 + i * 2.3) * 7));
    GL.renderer.render(GL.scene, cam);
    // (Dec 18, launch build, speed helper: copying the 3D picture onto the 2D canvas was about 3/4 of a frame on a slow
    //  machine.) Where the game's canvas can be see-through, the 3D canvas sits right under it instead and the 2D
    //  canvas only clears a window over it: the same picture, no copy. Otherwise (or with the edge bands, which copy
    //  the 2D canvas's edges) the old copy.
    if (layerOn(ctx)) { ctx.clearRect(0, 0, W, H); return true; }
    ctx.drawImage(GL.renderer.domElement, 0, 0, W, H);
    return false;
  }
  function layerOn(ctx) {
    const cv = ctx.canvas, el = GL && GL.renderer.domElement;
    if (!el || !cv.parentNode || !cv.clientWidth || layerBroken || document.body.classList.contains('ar-bands')) return false;
    if (layerAlpha == null) { try { layerAlpha = !!(ctx.getContextAttributes && ctx.getContextAttributes().alpha); } catch (e) { layerAlpha = false; } }
    if (!layerAlpha) return false;
    try {
      if (el.parentNode !== cv.parentNode) {
        el.classList.add('ar-3d'); el.setAttribute('aria-hidden', 'true');
        Object.assign(el.style, { position: 'absolute', pointerEvents: 'none', transformOrigin: '0 0', boxShadow: 'none', margin: '0' });
        cv.parentNode.insertBefore(el, cv);
        if (getComputedStyle(cv).position === 'static') cv.style.position = 'relative';   // (the game canvas stays on top of it)
      }
      // the same place and size as the game canvas, moved / scaled with whatever the 2D picture is drawn with (a shake)
      const cw = cv.clientWidth, ch = cv.clientHeight, r = cv.width / cw, m = ctx.getTransform(), fx = W / cw, fy = H / ch;
      const key = cv.offsetLeft + ',' + cv.offsetTop + ',' + cw + ',' + ch;
      if (GL.layerKey !== key) {
        GL.layerKey = key;
        Object.assign(el.style, { left: cv.offsetLeft + 'px', top: cv.offsetTop + 'px', width: cw + 'px', height: ch + 'px', borderRadius: getComputedStyle(cv).borderRadius, display: 'block' });
      }
      const tr = `matrix(${m.a / r * fx},${m.b / r * fx},${m.c / r * fy},${m.d / r * fy},${m.e / r},${m.f / r})`;
      if (el.style.transform !== tr) el.style.transform = tr;
      if (el.style.display !== 'block') el.style.display = 'block';
      return true;
    } catch (e) { layerBroken = true; return false; }
  }
  function layerOff() {
    const el = GL && GL.renderer.domElement;
    if (el && el.parentNode && el.style.display !== 'none') el.style.display = 'none';
  }
  // without WebGL, or on a tablet too slow for 3D: the same alley drawn flat with the same camera.
  // (Dec 17, sports helper: it used to be plain shapes, a box, a tan lane and white sticks. Now it looks like the same
  // place: a sky that fades, hills / snow / reeds / disco lights on the horizon, wooden boards and arrows on the lane,
  // the pins as the menus' little characters (pin, penguin, duck) that lean and fall, and a shiny ball with finger holes
  // that turns as it rolls. Still quick: the pictures are made once, the rest is a few flat shapes.)
  const flatArt = { pins: {}, back: null, backKey: '' };
  function flatPin(kind) {
    let a = flatArt.pins[kind];
    if (!a) {
      a = flatArt.pins[kind] = { cv: null };
      const img = new Image();
      img.onload = () => { const cv = document.createElement('canvas'); cv.width = cv.height = 160; cv.getContext('2d').drawImage(img, 0, 0, 160, 160); a.cv = cv; };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(A.pinSVG(kind));
    }
    return a.cv;
  }
  // the horizon strip (hills, trees, snow, reeds), painted once per place and width
  function flatBack(P) {
    const key = P.id + '|' + W;
    if (flatArt.backKey === key) return flatArt.back;
    const cv = document.createElement('canvas'), w = W + 120, h = 130; cv.width = w; cv.height = h;
    const c = cv.getContext('2d'), rnd = (i) => { const v = Math.sin(i * 12.9898 + 7.3) * 43758.5453; return v - Math.floor(v); };
    const hills = (y, amp, col, seed) => {
      c.beginPath(); c.moveTo(0, h);
      for (let x = 0; x <= w; x += 20) c.lineTo(x, y - amp * (0.55 + 0.45 * Math.sin(x * 0.011 + seed) * Math.sin(x * 0.004 + seed * 2)));
      c.lineTo(w, h); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
    };
    const mix = (a, b, k) => { const p = (s) => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), A1 = p(a), B1 = p(b); return '#' + A1.map((v, i) => Math.round(v + (B1[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
    if (P.disco) {
      // the far wall of the disco: dark, with a row of glowing speakers
      c.fillStyle = '#1f1548'; c.fillRect(0, 40, w, h - 40); c.lineWidth = 3; c.strokeStyle = INK; c.strokeRect(-4, 40, w + 8, h);
      for (let x = 30; x < w; x += 110) { c.fillStyle = '#2d2160'; c.fillRect(x, 64, 46, 60); c.strokeRect(x, 64, 46, 60); for (const yy of [80, 106]) { c.beginPath(); c.arc(x + 23, yy, 10, 0, Math.PI * 2); c.fillStyle = '#5b2f8f'; c.fill(); c.stroke(); } }
    } else if (P.id === 'ice') {
      hills(70, 46, '#ffffff', 1.3); hills(100, 26, '#e3f4ff', 4.1);
    } else {
      hills(62, 40, mix(P.floor, '#1b5e20', 0.25), 0.7); hills(96, 22, mix(P.floor, '#ffffff', 0.1), 3.3);
      for (let i = 0; i < Math.ceil(w / 90); i++) {
        const x = 40 + i * 90 + rnd(i) * 40, y = 96 - rnd(i + 9) * 18;
        if (P.id === 'pond') {       // reeds with cattails
          c.strokeStyle = '#2d9c5a'; c.lineWidth = 4; c.beginPath(); c.moveTo(x, y + 30); c.lineTo(x - 2, y - 6); c.moveTo(x + 9, y + 30); c.lineTo(x + 10, y); c.stroke();
          c.fillStyle = '#8d5524'; c.lineWidth = 2.5; c.strokeStyle = INK; for (const [rx, ry] of [[x - 2, y - 8], [x + 10, y - 2]]) { c.beginPath(); c.ellipse(rx, ry, 3.5, 8, 0, 0, Math.PI * 2); c.fill(); c.stroke(); }
        } else if (rnd(i + 3) > 0.35) {   // a round tree
          c.fillStyle = '#8d5524'; c.fillRect(x - 4, y - 4, 8, 22); c.lineWidth = 2.5; c.strokeStyle = INK; c.strokeRect(x - 4, y - 4, 8, 22);
          c.beginPath(); c.arc(x, y - 16, 18 + rnd(i + 5) * 6, 0, Math.PI * 2); c.fillStyle = mix(P.floor, '#1b5e20', 0.35); c.fill(); c.lineWidth = 3; c.stroke();
        }
      }
    }
    flatArt.back = cv; flatArt.backKey = key; return cv;
  }
  function drawFlat(g, ctx, t) {
    const P = S.place, D = Arcade.draw;
    const poly = (pts, fill, lw = 3) => { const s = pts.map(q => toScreen(q[0], q[1], q[2])); if (s.some(q => !q)) return; ctx.beginPath(); s.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(); } };
    // sky (a fade like the 3D sky) down to the horizon, the horizon strip, then the floor
    const hz = toScreen(0, 0, L.PIT - 60), hy = hz ? hz.y : H * 0.3;
    const sg = ctx.createLinearGradient(0, 0, 0, Math.max(40, hy));
    sg.addColorStop(0, P.skyTop || P.sky); sg.addColorStop(0.6, P.sky); sg.addColorStop(1, P.skyLow || P.sky);
    ctx.fillStyle = sg; ctx.fillRect(0, 0, W, Math.max(0, hy) + 2);
    if (P.disco) {        // stars + a disco ball
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 24; i++) { const x = (i * 97 + 13) % W, y = (i * 53 + 7) % Math.max(20, hy - 30), on = Math.sin(t * 2 + i) > -0.3; if (on) ctx.fillRect(x, y, 3, 3); }
      const bx = W / 2, by = Math.min(70, hy - 60); D.circle(ctx, bx, by, 22, '#e0e0ff', 3);
      ctx.strokeStyle = '#9fa8ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bx - 20, by - 6); ctx.lineTo(bx + 20, by - 6); ctx.moveTo(bx - 21, by + 6); ctx.lineTo(bx + 21, by + 6); ctx.moveTo(bx, by - 22); ctx.lineTo(bx, by + 22); ctx.stroke();
    } else if (P.id !== 'disco') {      // two clouds drifting
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (let i = 0; i < 3; i++) { const x = ((i * 380 + t * 8) % (W + 200)) - 100, y = 40 + i * 26; ctx.beginPath(); ctx.ellipse(x, y, 46, 15, 0, 0, Math.PI * 2); ctx.ellipse(x + 30, y - 10, 30, 14, 0, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.fillStyle = P.floor; ctx.fillRect(0, hy, W, H - hy);
    ctx.drawImage(flatBack(P), -60 - S.cam.x * 18, hy - 128);
    const near = Math.min(L.NEAR, S.cam.z - 0.6);
    const gw = L.HALF + L.GUTTER;
    // the lane's surround, the gutters with a colored edge, the lane with its boards, shine and arrows
    poly([[-gw - 0.16, 0, near], [gw + 0.16, 0, near], [gw + 0.16, 0, L.PIT], [-gw - 0.16, 0, L.PIT]], P.trim);
    poly([[-gw, 0, near], [gw, 0, near], [gw, 0, L.PIT], [-gw, 0, L.PIT]], P.gutter);
    poly([[-L.HALF, 0, near], [L.HALF, 0, near], [L.HALF, 0, L.FAR], [-L.HALF, 0, L.FAR]], P.lane[0]);
    for (let i = 1; i < 12; i++) { const x = -L.HALF + i * (2 * L.HALF / 12); if (i % 2) poly([[x, 0, near], [x + 2 * L.HALF / 12, 0, near], [x + 2 * L.HALF / 12, 0, L.FAR], [x, 0, L.FAR]], P.lane[1], 0); }
    poly([[-0.32, 0, near], [0.12, 0, near], [0.04, 0, L.FAR], [-0.1, 0, L.FAR]], 'rgba(255,255,255,0.22)', 0);
    poly([[-L.HALF, 0, BALL_Z - 0.55], [L.HALF, 0, BALL_Z - 0.55], [L.HALF, 0, BALL_Z - 0.6], [-L.HALF, 0, BALL_Z - 0.6]], 'rgba(43,43,43,0.55)', 0);
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.27, z = -3.6 - Math.abs(i) * 0.32;
      poly([[x - 0.06, 0, z + 0.14], [x + 0.06, 0, z + 0.14], [x, 0, z - 0.14]], 'rgba(43,43,43,0.45)', 0);
    }
    if (P.disco) {        // colored lights sweeping the floor, like the 3D disco
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ['#ff5fa2', '#4cc9f0', '#ffd166', '#06d6a0'].forEach((col, i) => {
        const s = toScreen(Math.sin(t * 0.7 + i * 1.7) * 2.2, 0, -6 + Math.cos(t * 0.5 + i * 2.3) * 7); if (!s) return;
        ctx.globalAlpha = 0.22; ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(s.x, s.y, 0.85 * s.s, 0.28 * s.s, 0, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    }
    // the back wall: the pin machine's front with a dark opening, a trim band and little lights
    poly([[-gw - 0.3, 0, L.PIT], [gw + 0.3, 0, L.PIT], [gw + 0.3, 2.4, L.PIT], [-gw - 0.3, 2.4, L.PIT]], P.wall);
    poly([[-gw, 0, L.PIT + 0.01], [gw, 0, L.PIT + 0.01], [gw, 0.95, L.PIT + 0.01], [-gw, 0.95, L.PIT + 0.01]], '#1b1440');
    poly([[-gw - 0.3, 2.1, L.PIT + 0.01], [gw + 0.3, 2.1, L.PIT + 0.01], [gw + 0.3, 2.4, L.PIT + 0.01], [-gw - 0.3, 2.4, L.PIT + 0.01]], P.trim);
    for (let i = 0; i < 9; i++) {
      const s = toScreen(-gw + i * gw / 4, 1.45, L.PIT + 0.02); if (!s) continue;
      const on = (Math.floor(t * 3) + i) % 3 !== 0 || S.state === 'show';
      D.circle(ctx, s.x, s.y, Math.max(2, 0.07 * s.s), on ? ['#ff5fa2', '#4cc9f0', '#ffd166', '#06d6a0'][i % 4] : '#3d3466', 2);
    }
    if (bumpersOn(g)) for (const s of [-1, 1]) poly([[s * L.HALF, 0, near], [s * (L.HALF + 0.1), 0.2, near], [s * (L.HALF + 0.1), 0.2, L.FAR], [s * L.HALF, 0, L.FAR]], '#ffd166');
    // pins far to near, then the ball
    const things = S.pins.filter(p => !p.gone).map(p => ({ z: p.z, p })).concat([{ z: S.ball.z, ball: true }]).sort((a, b) => a.z - b.z);
    for (const th of things) {
      if (th.ball) {
        const b = S.ball; if (b.inPit) continue;
        const s = toScreen(b.x, BALL_R + b.y, b.z), f = toScreen(b.x, 0, b.z); if (!s || !f) continue;
        const r = BALL_R * s.s, col = g.looks.paint(S.clock) || P.ball;
        ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(f.x, f.y, r * 1.05, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
        // finger holes that roll up and over the top as the ball rolls away
        const th0 = 0.35 + (BALL_Z - b.z) / BALL_R;
        for (const [hx, ph] of [[-0.24, 0], [0.24, 0], [0, -0.42]]) {
          const a = th0 + ph, cz = Math.cos(a); if (cz < 0.15) continue;
          ctx.fillStyle = 'rgba(30,20,50,0.75)'; ctx.beginPath(); ctx.ellipse(s.x + hx * r, s.y - Math.sin(a) * r * 0.78, r * 0.11, r * 0.11 * cz, 0, 0, Math.PI * 2); ctx.fill();
        }
        const hl = ctx.createRadialGradient(s.x - r * 0.38, s.y - r * 0.42, r * 0.05, s.x - r * 0.38, s.y - r * 0.42, r * 0.95);
        hl.addColorStop(0, 'rgba(255,255,255,0.7)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = hl; ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
        continue;
      }
      const p = th.p, s0 = toScreen(p.x, p.y, p.z), dx = Math.cos(p.dir), dz = Math.sin(p.dir);
      const top = toScreen(p.x + dx * Math.sin(p.tilt) * PIN_H, p.y + Math.cos(p.tilt) * PIN_H - p.sink * 0.8, p.z + dz * Math.sin(p.tilt) * PIN_H);
      if (!s0 || !top) continue;
      const len = PIN_H * s0.s, spr = flatPin(p.kind);
      if (p.tilt < 0.5 && !p.sink) { ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(s0.x, s0.y, PIN_R * 1.4 * s0.s, PIN_R * 0.45 * s0.s, 0, 0, Math.PI * 2); ctx.fill(); }
      if (spr) {
        // the picture stands on its foot, turned the way the pin leans, squashed when it falls toward or away from us
        const ang = Math.atan2(top.x - s0.x, s0.y - top.y), sy = Math.max(0.2, Math.min(1, Math.hypot(top.x - s0.x, top.y - s0.y) / len));
        const k = len / 0.88 / 160;        // (the pin is 88 of the picture's 100 units tall)
        ctx.save(); ctx.translate(s0.x, s0.y); ctx.rotate(ang); ctx.scale(k, k * sy);
        ctx.drawImage(spr, -80, -150, 160, 160);
        ctx.restore();
      } else {
        ctx.lineCap = 'round';
        ctx.strokeStyle = INK; ctx.lineWidth = PIN_R * 2 * s0.s + 6; ctx.beginPath(); ctx.moveTo(s0.x, s0.y); ctx.lineTo(top.x, top.y); ctx.stroke();
        ctx.strokeStyle = p.kind === 'penguin' ? '#2b3a67' : p.kind === 'duck' ? '#ffd166' : '#ffffff'; ctx.lineWidth = PIN_R * 2 * s0.s; ctx.stroke();
        ctx.lineCap = 'butt';
      }
    }
  }
  // the numbers on top: frame balls, the score, the banner, the "swipe up" hint
  function drawHUD(g, ctx) {
    const D = Arcade.draw;
    if (S.state === 'replay') {                            // film bars + a turning arrow: "look again!"
      const u = Math.min(1, S.t * 5), bar = 46 * u;
      ctx.fillStyle = '#16132b'; ctx.fillRect(0, 0, W, bar); ctx.fillRect(0, H - bar, W, bar);
      ctx.save(); ctx.translate(W / 2, H - 23); ctx.globalAlpha = u; ctx.rotate(-S.t * 2); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, 11, -0.4, 4.2); ctx.stroke(); ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.moveTo(17, -8); ctx.lineTo(4, -7); ctx.lineTo(12, 3); ctx.closePath(); ctx.fill(); ctx.restore();
      return;
    }
    // frames: a ball per frame (done = filled with its points)
    const n = S.frames, gap = 54, x0 = W / 2 - (n - 1) * gap / 2;
    for (let i = 0; i < n; i++) {
      const x = x0 + i * gap, y = 30, cur = i === S.frame && S.state !== 'done';
      const r = cur ? 21 + Math.abs(Math.sin(S.clock * 4)) * 2 : 19;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = i < S.frame ? '#ffd166' : cur ? '#ffffff' : 'rgba(255,255,255,0.55)'; ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
      if (i < S.frame || (cur && S.perFrame[i])) D.text(ctx, String(S.perFrame[i] || 0), x, y + 1, { size: 20, color: INK, stroke: 0 });
      else if (cur) for (let k = 0; k < 2; k++) { ctx.beginPath(); ctx.arc(x - 6 + k * 12, y, 4, 0, Math.PI * 2); ctx.fillStyle = k < 2 - S.roll ? INK : 'rgba(0,0,0,0.2)'; ctx.fill(); }
    }
    // the score
    const sx = x0 + (n - 1) * gap + 70;
    ctx.beginPath(); D.rr(ctx, sx - 34, 10, 68, 40, 20); ctx.fillStyle = '#ef476f'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    D.text(ctx, String(S.score), sx, 31, { size: 28 * g.juice.size('score'), color: '#fff' });
    // aiming: dots straight ahead + (after a while, or for the first roll) a hand flicking up
    if (S.state === 'aim') {
      const b = S.ball, help = S.md !== 'challenge';
      const hinting = (S.idle > 2.5 || (S.frame === 0 && S.roll === 0 && S.idle > 0.8)) && !S.swipe && !g.demo;
      // until a child has bent a few flicks, every other hint shows a bent one (not in the first roll, not for little kids)
      S.hintBent = hinting && !g.little && !g.oneThumb && (S.frame > 0 || S.roll > 0) && (g.save.data.curves || 0) < 3 && Math.floor(S.idle * 0.8) % 2 === 1;
      if (help && !S.hintBent) for (let i = 1; i <= 7; i++) {
        const s = toScreen(b.x, 0.02, b.z - i * 1.5);
        if (!s) continue;
        ctx.beginPath(); ctx.arc(s.x, s.y, Math.max(2, 0.06 * s.s), 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();
      }
      if (hinting) {
        const s = toScreen(b.x, BALL_R, b.z);
        if (s) {
          const u = (S.idle * 0.8) % 1, up = 170 * Math.min(1, u * 1.6);
          const bent = S.hintBent ? 64 : 0;
          const bow = (v) => bent * 4 * (v / 150) * (1 - v / 150);       // how far right of straight, v px up
          ctx.save(); ctx.globalAlpha = u < 0.75 ? 0.9 : 0.9 * (1 - (u - 0.75) * 4);
          ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 6; ctx.setLineDash([4, 12]); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(s.x, s.y); for (let v = 10; v <= 150; v += 10) ctx.lineTo(s.x + bow(v), s.y - v); ctx.stroke(); ctx.setLineDash([]);
          ctx.save(); ctx.translate(s.x, s.y - 152); if (bent) ctx.rotate(-0.85);
          ctx.beginPath(); ctx.moveTo(-16, 20); ctx.lineTo(0, -2); ctx.lineTo(16, 20); ctx.stroke(); ctx.restore();
          hand(ctx, s.x + 8 + bow(clamp(up - 30, 0, 150)), s.y + 30 - up);
          ctx.restore();
        }
      }
    }
    // the banner after a roll: STRIKE! / SPARE! / a pin + how many / a gentle "oops"
    const bn = S.banner;
    if (bn && (S.state === 'show' || S.state === 'sweep')) {
      const u = Math.min(1, bn.t / 0.35), s = (1 - Math.pow(1 - u, 3)) * (1 + 0.15 * Math.sin(u * Math.PI));
      ctx.save(); ctx.translate(W / 2, 200); ctx.scale(s, s);
      if (bn.kind === 'strike' || bn.kind === 'spare') {
        ctx.rotate(Math.sin(bn.t * 6) * 0.04);
        D.text(ctx, bn.kind === 'strike' ? 'STRIKE!' : 'SPARE!', 0, 0, { size: 84, color: bn.kind === 'strike' ? '#ffd166' : '#06d6a0' });
        D.text(ctx, '+' + bn.n + '  +' + bn.bonus, 0, 70, { size: 34, color: '#fff' });
      } else if (bn.kind === 'pins') {
        const im = pinImg(S.place.pins[0]);
        if (im) ctx.drawImage(im, -96, -48, 96, 96);
        D.text(ctx, '+' + bn.n, 46, 4, { size: 72, color: '#fff' });
      } else {
        D.text(ctx, bn.kind === 'gutter' ? 'Oops!' : 'So close!', 0, 0, { size: 64, color: '#fff' });
      }
      ctx.restore();
    }
  }
  // a finger (the "flick up" hint)
  function hand(ctx, x, y) {
    ctx.save(); ctx.translate(x, y); ctx.scale(1.6, 1.6);
    ctx.beginPath(); ctx.moveTo(0, 40); ctx.lineTo(0, 6); ctx.quadraticCurveTo(0, -2, 7, -2); ctx.quadraticCurveTo(14, -2, 14, 6); ctx.lineTo(14, 18);
    ctx.quadraticCurveTo(24, 14, 26, 22); ctx.lineTo(26, 40); ctx.quadraticCurveTo(26, 52, 13, 52); ctx.quadraticCurveTo(0, 52, 0, 40); ctx.closePath();
    ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    ctx.restore();
  }
  // small pin pictures for the banner (from the SVGs)
  const imgs = {};
  function pinImg(kind) {
    let im = imgs[kind];
    if (!im) { im = imgs[kind] = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(A.pinSVG(kind).replace('<svg ', '<svg width="200" height="200" ')); }
    return im.complete && im.naturalWidth ? im : null;
  }

  // ---------------------------------------------------------------
  // "Show me": the hand flicks the ball up the lane
  // ---------------------------------------------------------------
  function demoThink(g, hand, t) {
    if (t < 0.3) { S.demoRolls = 0; S.demoSlid = false; }
    if (hand.busy() || S.state !== 'aim' || S.demoRolls >= 2 || S.t < 0.4) return;
    const s = toScreen(S.ball.x, BALL_R, S.ball.z);
    if (!s) return;
    if (g.oneThumb) { hand.key('Space', 0.2); return; }
    // first slide the ball a little to one side, then flick it up
    if (!S.demoSlid) { S.demoSlid = true; hand.drag(s.x, s.y, s.x + 50, s.y + 4, 0.5, 0.1); return; }
    hand.drag(s.x, s.y, s.x - 4, s.y - 240, 0.55, 0.02);
  }

  // ---------------------------------------------------------------
  // Menus
  // ---------------------------------------------------------------
  function levels(g) {
    return A.PLACES.map((p, i) => {
      const prev = i === 0 || (g.save.levels[A.PLACES[i - 1].id] || {}).done;
      return { id: p.id, name: p.name, pic: A.placeSVG(p.id), locked: !prev };
    });
  }
  const CIW = (w) => `stroke="#2b2b2b" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`, CI = CIW(4);
  const Sv = (inner) => `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
  const at = (inner, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${inner}</g>`;
  const HAND = (x, y) => `<path d="M${x} ${y + 22} L${x} ${y} C${x} ${y - 4} ${x + 6} ${y - 4} ${x + 6} ${y} L${x + 6} ${y + 10} C${x + 7} ${y + 8} ${x + 11} ${y + 8} ${x + 11} ${y + 11} C${x + 12} ${y + 9} ${x + 16} ${y + 10} ${x + 16} ${y + 12} L${x + 16} ${y + 20} C${x + 16} ${y + 27} ${x + 12} ${y + 30} ${x + 7} ${y + 30} Z" fill="#fff" ${CIW(3)}/>`;
  const LANE = `<path d="M30 6 H50 L68 80 H12 Z" fill="#f6d7a7" ${CI}/>`;
  const ballIcon = `<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="16" fill="#ef476f" stroke="#2b2b2b" stroke-width="4"/><circle cx="20" cy="18" r="3" fill="#fff"/><circle cx="28" cy="16" r="2.6" fill="#fff"/><circle cx="25" cy="24" r="2.6" fill="#fff"/></svg>`;
  const ROLL = { id: 'Space', icon: ballIcon, label: 'Roll', main: true, color: '#ef476f' };

  Arcade.start({
    id: 'bowl',
    layer3D: true,       // (Dec 18) ask for a see-through game canvas, so the 3D picture can sit under it (see layerOn)
    title: 'Bowling Buddies',
    looks: { kinds: ['color', 'trail'] },      // (the Star Road: paint the ball; your trail follows it down the lane)
    trophies: [
      { id: 'first', name: 'Pins down', how: 'Knock a pin over' },
      { id: 'strike', name: 'Strike!', how: 'All the pins with one ball' },
      { id: 'spare', name: 'Spare!', how: 'All the pins with two balls' },
      { id: 'game', name: 'Bowling buddy', how: 'Finish a game' },
      { id: 'double', name: 'Two strikes', how: 'Two strikes in one game' },
      { id: 'curve', name: 'Curvy ball', how: 'Bend your flick and knock pins over' },
      { id: 'all', name: 'Every alley', how: 'Finish all 4 alleys' },
      { id: 'hundred', name: 'Pin crusher', how: 'Knock over 100 pins' },
      { id: 'boing', name: 'Boing boing', how: 'Bounce off the bumpers 3 times in one roll', secret: true },
    ],
    logo: Arcade.logo({
      badge: Arcade.badges.bowl,
      title: 'Bowling', title2: 'Buddies', colors: ['#ffffff', '#4cc9f0'], bg: '#9fd8ff' }),
    film: { y: 165 }, // (the film look at the start + the end: g.filmBars in shared.js)
    view: { w: 960, h: H, flex: true, maxW: 1300 },     // (wide phones: the alley fills the screen, no bars at the sides)
    background: '#2a1e5c',
    littleSpeed: 1,
    // a bouncy "roll-it... CRASH-bang!" hook that climbs, then a chorus that tumbles down like pins
    music: { tempo: 116, root: 62, scale: 'major', prog: [[1, 5, 6, 4], [4, 5, 1, 1], [6, 4, 5, 5]], drums: 'bubble', bass: 'bounce', lead: 'kazoo', harmony: 'marimba', swing: 0.1, pad: false, arp: true, arpSound: 'marimba', seed: 6121,
      tune: { A: '1/2 3 5/4 8/4 5/4 | 5/2 7 9/4 12/4 9/4 | 6/2 8 10/4 13/4 10/4 | 4/2 6 8/4 11/8',
              B: '12/4 11/2 10 8/4 5/4 | 9/4 8/2 7 5/4 2/4 | 10/4 9/2 8 6/4 3/4 | 8/4 9/4 8/8',
              C: '6/8 8/8 | 4/8 6/8 | 5/8 7/8 | 5/16' } },
    menuMusic: { tempo: 98, root: 65, scale: 'major', prog: [[1, 6, 4, 5], [4, 5, 1, 1], [6, 4, 5, 5]], drums: 'soft', bass: 'whole', lead: 'whistle', harmony: 'uke', pad: true, arp: true, arpSound: 'uke', seed: 6122,
      tune: { A: '5/4 5/2 6 8/4 5/4 | 6/4 6/2 8 10/8 | 6/4 4/2 6 8/4 10/4 | 9/4 7/4 5/8',
              B: '8/4 11/4 13/8 | 12/4 11/4 9/8 | 10/4 11/4 12/8 | 8/12 r/4',
              C: '6/4 8 10/8 | 4/4 6 8/8 | 5/4 7 9/8 | 7/4 5 2/8' } },
    levelsTitle: 'Pick an alley',
    // Sunny Lanes + Penguin Ice are Easy (bumpers), Duck Pond Normal, Disco Night a Challenge (little kids: always Easy)
    levelDifficulty: (lv) => ({ sunny: 'easy', ice: 'easy', pond: 'normal', disco: 'challenge' })[lv.id] || 'normal',
    showMe: { secs: 7, think: demoThink },
    buttons: {
      left: [{ id: 'ArrowLeft', icon: Arcade.icons.left, label: 'Left' }, { id: 'ArrowRight', icon: Arcade.icons.right, label: 'Right' }],
      right: [ROLL],
    },
    oneThumb: {
      buttons: { right: [ROLL] },
      stack: ['right'],
      howTo: [
        { pic: Sv(LANE + `<circle cx="40" cy="66" r="9" fill="#ef476f" ${CI}/><path d="M22 66 H30 M50 66 H58" ${CI}/><path d="M24 62 L18 66 L24 70 M56 62 L62 66 L56 70" fill="none" ${CIW(3)}/>`), text: 'The ball slides by itself' },
        { pic: Sv(`<circle cx="40" cy="44" r="26" fill="#9b1d3a" ${CI}/><circle cx="40" cy="38" r="26" fill="#ef476f" ${CI}/><circle cx="34" cy="32" r="4" fill="#fff"/><circle cx="44" cy="30" r="3.5" fill="#fff"/>`), text: 'Press to roll!' },
      ],
    },
    howTo: [
      { pic: Sv(LANE + at(A.pinInner('pin'), 32, 4, 0.16) + at(A.pinInner('penguin'), 22, 8, 0.14) + at(A.pinInner('duck'), 44, 8, 0.14) + `<circle cx="40" cy="56" r="9" fill="#ef476f" ${CI}/>` + `<path d="M40 44 V22" fill="none" ${CI} stroke-dasharray="3 6"/><path d="M34 28 L40 20 L46 28" fill="none" ${CI}/>` + HAND(42, 50)), text: 'Flick the ball up!', keys: 'or Space' },
      { pic: Sv(LANE + `<circle cx="40" cy="62" r="9" fill="#ef476f" ${CI}/><path d="M24 70 L18 62 L24 54 M56 70 L62 62 L56 54" fill="none" ${CI}/>`), text: 'Slide to move it', keys: 'Left + Right' },
      { pic: Sv(LANE + at(A.pinInner('pin'), 33, 2, 0.15) + `<path d="M38 58 C58 46 58 32 43 22" fill="none" ${CI} stroke-dasharray="3 6"/><path d="M52 21 L42 21 L45 31" fill="none" ${CI}/><circle cx="36" cy="64" r="9" fill="#ef476f" ${CI}/>`), text: 'Bend it to curve!' },
      { pic: Sv(`<path d="M8 20 H72 V60 H8 Z" fill="#f6d7a7" ${CI}/><path d="M8 26 H72 M8 54 H72" stroke="#ef476f" stroke-width="7"/><circle cx="30" cy="40" r="8" fill="#ef476f" ${CI}/><path d="M38 34 L50 28" ${CI}/>`), text: 'Bumpers help!', keys: 'on Easy' },
    ],
    controlsSteps: 2,
    levels,
    canvasMenus: true,
    setup,
    update,
    draw: render,
  });

  // ---- test hooks ----
  window.__bowlState = () => S && ({
    place: S.place.id, mode: S.md, state: S.state, clock: S.clock, frame: S.frame, frames: S.frames, roll: S.roll, score: S.score, pinsDown: S.pinsDown,
    strikes: S.strikes, spares: S.spares, bumps: S.bumps, bumpers: G ? bumpersOn(G) : false, done: !!S.done,
    gl: !!(GL && GL.scene) && !slow3D.flat, glFailed, flat: slow3D.flat, banner: S.banner && { kind: S.banner.kind, n: S.banner.n },
    ball: { x: S.ball.x, z: S.ball.z, vx: S.ball.vx, vz: S.ball.vz, rolling: S.ball.rolling, gutter: S.ball.gutter, inPit: S.ball.inPit, pull: S.ball.pull || 0 }, path: S.path.map(q => [+q.x.toFixed(3), +q.z.toFixed(2)]), swoosh: S.swoosh || 0, hintBent: !!S.hintBent,
    pins: S.pins.map(p => ({ kind: p.kind, x: p.x, z: p.z, tilt: p.tilt, down: isDown(p), gone: p.gone, out: p.out })),
    standing: S.pins.filter(p => !isDown(p)).length, lastRoll: S.lastRoll,
    screenBall: toScreen(S.ball.x, BALL_R, S.ball.z),
    sweep: S.sw && { y: +S.sw.y.toFixed(3), z: +S.sw.z.toFixed(3), lift: +S.sw.lift.toFixed(3), bar: !!(GL && GL.bar && GL.bar.visible) },
    cheer: GL ? GL.cheer || 0 : 0,
  });
  window.__bowlTest = {
    bendOf,
    roll: (speed = 9, angle = 0, x, curve) => { if (x != null) S.ball.x = x; roll(G, speed, angle, curve); return S.state === 'roll'; },
    screen: (x, y, z) => toScreen(x, y, z),
    scene: () => GL && GL.scene,
    gpu: () => GL ? Object.assign({ calls: GL.renderer.info.render.calls, tris: GL.renderer.info.render.triangles }, GL.renderer.info.memory) : null,   // (what the graphics chip holds)
    rack, L, HEAD_Z, BALL_R,
    // run the rules for a while at once (no drawing): for quick tests of many rolls
    step: (sec) => { for (let i = 0; i < Math.round(sec * 120); i++) update(G, 1 / 120); return S.state; },
    // one whole roll at once: { down, kind } (the game goes on to its next roll)
    rollNow(speed, angle, x, curve) {
      if (S.state !== 'aim') return null;
      if (x != null) S.ball.x = x;
      roll(G, speed, angle, curve);
      for (let i = 0; i < 120 * 8 && S.state !== 'show'; i++) update(G, 1 / 120);
      const r = S.banner && { kind: S.banner.kind, n: S.banner.n };
      for (let i = 0; i < 120 * 12 && S.state !== 'aim' && S.state !== 'done'; i++) update(G, 1 / 120);   // (a strike's party can take a while)
      return r;
    },
    // the pixel in the middle of the 3D picture (is three.js really drawing?)
    noGL: () => { layerOff(); glFailed = true; GL = null; },
    // (Dec 18) is the 3D picture shown as its own layer under the game canvas (true) or copied onto it (false)?
    copyMode: (on) => { layerBroken = !!on; if (on) layerOff(); },   // (for speed tests: the old copy)
    layered: () => !!(GL && GL.renderer.domElement.parentNode && GL.renderer.domElement.style.display === 'block'),
    // how many different colors the 3D picture has right now (drawn once more and copied to a little canvas to look)
    colors() {
      if (!GL || !GL.scene) return 0;
      GL.renderer.render(GL.scene, GL.camera);
      const c = document.createElement('canvas'); c.width = 160; c.height = 90; const x = c.getContext('2d');
      x.drawImage(GL.renderer.domElement, 0, 0, 160, 90);
      const seen = new Set();
      for (let i = 0; i < 40; i++) { const d = x.getImageData(Math.floor(160 * (0.2 + 0.6 * (i % 8) / 7)), Math.floor(90 * (0.3 + 0.6 * Math.floor(i / 8) / 4)), 1, 1).data; seen.add(d[0] >> 4 << 8 | d[1] >> 4 << 4 | d[2] >> 4); }
      return seen.size;
    },
  };
})();
