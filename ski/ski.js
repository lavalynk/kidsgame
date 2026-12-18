// Snowy Slopes (Dec 15, 2026, Keith live: "a game like the old SkiFree").
//
// Ski down a snowy mountain: zig-zag past trees, rocks and stumps, pick up snowflakes, go through the flag gates,
// fly off ramps (tap in the air for a spin!), and reach the finish. Near the end Fluff, the friendly snow buddy,
// wakes up and runs after you. If he catches you he gives you a big snowy HUG ("Tag! Nice try!"), never anything
// scary. Beat him to the finish for the 3rd star.
//
// How it's built (plain canvas drawing, the shared kit does menus, music, saves, stars):
//   * The slope is a long strip: x = left/right (0 = the middle), y = down the hill, in pixels. The camera keeps
//     you near the top of the screen so you can see what's coming (and Fluff appears from the top edge).
//   * makeCourse() lays out everything for a level from a seeded random number list (the same course every time).
//   * You: a heading h (-1 = hard left .. 1 = hard right; 0 = straight down = fastest). Left / Right turn,
//     a finger held on the snow steers towards it, a quick tap (or Space) = a hop. Down = tuck (faster), Up = slow.
//   * Bumping into something = a cute tumble (a moment on your back with stars), then you get up. Never "game over".
//   * Easy / little kids: fewer things, wider gates, and a helper that nudges you round things (one thumb: you ski
//     by yourself towards the snowflakes and the button is the hop).
(function () {
  'use strict';
  const A = window.SkiArt;
  const { clamp } = Arcade.math;
  const INK = A.INK;
  const W = 960, H = 540;
  const YOU_Y = 205;                      // where you are on the screen (from the top)
  const HALF = 640;                       // the slope is 2 x HALF wide; the woods beyond the edges
  const LIFT_X = HALF + 45, LIFT_ROOM = 80;  // the chair lift stands on the right-hand snowbank; the woods there stand back
  const TURN = 1.15;                      // h = 1 means this many radians from straight down
  const GRAV = 900;                       // how fast you come down from a jump (px / s / s)
  const HOP_V = 240, RAMP_V = 470;        // up speed of a hop / a ramp jump
  const SPIN_T = 0.55;                    // a spin in the air takes this long
  const mode = (g) => (g.little ? 'easy' : g.difficulty) || 'normal';

  // per difficulty
  const SPEED = { easy: 330, normal: 400, challenge: 450 };          // top speed straight down (px / s)
  const FALL_T = { easy: 0.6, normal: 0.85, challenge: 1.05 };       // how long a tumble lasts
  // (Dec 15, the playtest robot: a child who steers for snowflakes was caught almost every time, even on Easy.) When Fluff
  // gets close he's out of breath now: he stops to puff a moment, this many times a run. A tumble near him = still a hug.
  const FLUFF_PUFFS = { easy: 3, normal: 4, challenge: 1 }, PUFF_T = 1.5, PUFF_AT = 120;
  const FLUFF_K = { easy: 0.74, normal: 0.9, challenge: 1.0 };       // Fluff's speed (part of your top speed)
  const BUSY = { easy: 0.55, normal: 0.85, challenge: 1.1 };         // how many things on the slope
  const GATE_W = { easy: 250, normal: 190, challenge: 160 };          // the gap between two flags

  // ---------------------------------------------------------------
  // The course
  // ---------------------------------------------------------------
  const RECIPE = {
    // per 1000 px of slope: trees, rocks, stumps, snowmen, moguls, ramps, snowflakes (in lines), gates
    bunny: { tree: 4.5, rock: 1.2, stump: 1, snowman: 1.2, mogul: 1.2, ramp: 0.35, flakes: 2, gates: 0, seed: 11 },
    woods: { tree: 9, rock: 0.8, stump: 1.5, snowman: 0.4, mogul: 1.2, ramp: 0.3, flakes: 1.4, gates: 0, seed: 23, lanes: true },
    flags: { tree: 3, rock: 1, stump: 0.8, snowman: 0.5, mogul: 1, ramp: 0.25, flakes: 0.6, gates: 16, seed: 37 },
    peak:  { tree: 5, rock: 2, stump: 1.2, snowman: 0.6, mogul: 1.6, ramp: 0.55, flakes: 1.2, gates: 6, seed: 41 },
  };
  function makeCourse(place, md) {
    const R = RECIPE[place.id], rnd = Arcade.math.seeded(R.seed), L = place.len;
    const busy = BUSY[md], things = [];
    const clear = (x, y, r) => things.every(t => Math.hypot(t.x - x, t.y - y) > r + (A.THINGS[t.kind] ? A.THINGS[t.kind].hit : 20) + 26);
    const add = (kind, x, y, extra) => { const t = Object.assign({ kind, x, y, hitT: -9 }, extra); things.push(t); return t; };
    const START = 650, END = L - 500;
    // gates first (the other things keep clear of them)
    const gates = [];
    if (R.gates) {
      const gw = GATE_W[md];
      for (let i = 0; i < R.gates; i++) {
        const y = START + 250 + (END - START - 400) * i / Math.max(1, R.gates - 1);
        const x = Math.round((rnd() * 2 - 1) * 300 + (i % 2 ? 120 : -120));
        const gate = { x, y, w: gw, passed: null };
        gates.push(gate);
        add('flagL', x - gw / 2, y, { gate }); add('flagR', x + gw / 2, y, { gate });
      }
    }
    const gateNear = (x, y) => gates.some(gt => Math.abs(gt.y - y) < 130 && Math.abs(gt.x - x) < gt.w / 2 + 70);
    // the woods along both edges (so you stay on the slope); on the right they stand back a little to leave room
    // for the chair lift (LIFT_X) on the snowbank
    for (let y = -400; y < L + 600; y += 70) {
      for (const s of [-1, 1]) { const back = s > 0 ? LIFT_ROOM : 0; add('tree', s * (HALF + 30 + back + rnd() * 40), y + rnd() * 30, { edge: true }); add('tree', s * (HALF + 120 + back + rnd() * 70), y + 35, { edge: true }); }
    }
    // scattered things
    const scatter = (kind, per) => {
      const n = Math.round(per * (kind === 'ramp' ? 1 : busy) * (END - START) / 1000);   // (ramps are fun, not in the way: the same on every difficulty)
      for (let i = 0, tries = 0; i < n && tries < n * 20; tries++) {
        const y = START + rnd() * (END - START);
        let x = (rnd() * 2 - 1) * (HALF - 50);
        if (R.lanes && kind === 'tree') x = (Math.round(x / 190) * 190) + (rnd() - 0.5) * 70;   // Pine Woods: rows of trees with lanes between
        if (gateNear(x, y) || !clear(x, y, kind === 'ramp' ? 90 : 30)) continue;
        add(kind, x, y); i++;
      }
    };
    scatter('ramp', R.ramp);                                 // ramps first: they need room in front + behind
    for (const k of ['tree', 'rock', 'stump', 'snowman', 'mogul']) scatter(k, R[k]);
    // snowflakes in little lines (and one just after each ramp, up in the air: you get it by jumping)
    const lines = Math.round(R.flakes * (END - START) / 1000);
    for (let i = 0; i < lines; i++) {
      const y = START + rnd() * (END - START - 300), x = (rnd() * 2 - 1) * (HALF - 120), dx = (rnd() - 0.5) * 80;
      for (let k = 0; k < 4; k++) if (clear(x + dx * k, y + k * 70, 4)) add('flake', x + dx * k, y + k * 70);
    }
    for (const r of things.filter(t => t.kind === 'ramp')) add('flake', r.x, r.y + 230, { air: true });
    things.sort((a, b) => a.y - b.y);
    return { things, gates, len: L, flakes: things.filter(t => t.kind === 'flake').length };
  }

  // ---------------------------------------------------------------
  // Setting up
  // ---------------------------------------------------------------
  let G = null, S = null, fx = null, sprays = 0, rushes = 0;
  const placeOf = (lv) => A.PLACES.find(p => p.id === (lv && lv.id)) || A.PLACES[0];
  // the hill-start film look (Dec 17, visual plan, the shared `Arcade.draw.filmIntro`): bars + the hill's name for the
  // first moments of a run; the name only on a new hill since last time (never twice in a row); not in "Show me"
  let filmLast = '', filmOn = false;
  // (Dec 17) the end of a run (the finish line or Fluff's hug): the film bars close in, on the real clock,
  // because after g.finish() the game no longer steps (only render runs). -1 = not yet.
  let endAt = -1, endOn = false;
  const FILM_T = 1.8;
  function setup(g, level) {
    G = g; g.cam.reset(0, 0); endAt = -1;
    const place = placeOf(level), md = mode(g);
    const course = makeCourse(place, md);
    fx = new Arcade.Particles();
    S = {
      place, md, course, clock: 0, state: 'ski', t: 0,
      you: { x: 0, y: 0, z: 0, vz: 0, h: 0, v: 90, fall: 0, safe: 0, spin: 0, spinT: -1, spinOk: 0, air: false, tuck: false, wob: 0 },
      cam: { x: 0, y: -YOU_Y },
      tracks: [],
      flakes: 0, gates: 0, spins: 0, falls: 0, hops: 0,
      fluff: { on: false, x: 0, y: 0, z: 0, vz: 0, t: 0, hello: 0, run: 0, puff: 0, puffs: 0 },
      chaseAt: course.len * (md === 'easy' ? 0.62 : 0.55),
      hug: 0, tagged: false, finished: false, finT: 0, done: false,
      banner: null, idle: 0, tapStart: null,
      snow: [],                       // falling snowflakes (Big Mountain at night)
      wind: { k: 0, dir: 1, next: 3 + Math.random() * 3, left: 0, len: 0, gusts: 0 },
    };
    S.film = { on: !g.demo, name: !g.demo && place.id !== filmLast ? place.name : '' };
    filmLast = place.id;
    for (let i = 0; i < 40; i++) S.snow.push({ x: Math.random() * W, y: Math.random() * H, s: 1 + Math.random() * 2.5, k: Math.random() });
  }

  // ---------------------------------------------------------------
  // Skiing (every 1/120 s)
  // ---------------------------------------------------------------
  function update(g, dt) {
    if (!S) return;
    S.clock += dt; S.t += dt;
    const y = S.you;
    fx.update(dt);
    windTick(dt);
    if (S.state === 'ski') {
      steer(g, dt);
      move(g, dt);
      hits(g);
      chase(g, dt);
      if (y.y >= S.course.len - 260 && !S.finished) crossFinish(g);
    } else if (S.state === 'hug') {
      S.hug += dt;
      if (Math.random() < dt * 10) fx.burst(y.x + (Math.random() - 0.5) * 50, y.y - 50, { count: 1, shape: 'heart', colors: ['#ff8fab', '#ef476f'], speed: 60, gravity: -80, life: 1.2, size: 12 });
      if (S.hug > 2.2) endRun(g);
    } else if (S.state === 'finish') {
      S.finT += dt;
      y.v = Math.max(0, y.v - 500 * dt); y.h *= 1 - dt * 3;
      y.y += y.v * dt;
      if (S.fluff.on) { const f = S.fluff; f.t += dt; f.y = Math.min(f.y + 140 * dt, y.y - 130); }
      if (S.finT > 2) endRun(g);
    }
    skierTick(dt);
    moveCamera(dt);
  }

  // ---------------------------------------------------------------
  // The skier moves (visual plan, Dec 17): the body + arms + poles get their pose from the kit's Animator
  // (arcade/motion.js). Only how it LOOKS: the rules above never read these numbers.
  //   c = how crouched (0 up .. 1 deep), dc = an extra dip from a shot, bob = up/down (px),
  //   hx / hy = where the hands are (mirrored left/right, from the boots), tx / ty = the pole tip from the hand,
  //   pl / pr = a pole plant on the left / right (0..1), sway = extra lean, wv = waving
  // ---------------------------------------------------------------
  const SKIER = {
    ride: (t, s) => { const k = s.fast, sw = Math.sin(t * 3.2) * 0.35 * k;
      return { c: 0.18 + 0.06 * k, dc: 0, bob: Math.sin(t * 6.4) * 1.2 * k, hx: 30, hy: -34 + sw * 3, tx: 8, ty: 33, pl: 0, pr: 0, sway: 0, wv: 0 }; },
    tuck: (t, s) => ({ c: 1, dc: 0, bob: Math.sin(t * 9) * 0.5, hx: 17, hy: -36, tx: 15, ty: -24, pl: 0, pr: 0, sway: 0, wv: 0 }),
    brake: (t, s) => ({ c: 0.4, dc: 0, bob: 0, hx: 34, hy: -40, tx: 14, ty: 34, pl: 0, pr: 0, sway: 0, wv: 0 }),
    air: (t, s) => ({ c: 0.35, dc: 0, bob: 0, hx: 40, hy: -52, tx: 20, ty: 24, pl: 0, pr: 0, sway: Math.sin(t * 5) * 0.05, wv: 0 }),
    hug: (t, s) => ({ c: 0.05, dc: 0, bob: Math.sin(t * 8) * 1.5, hx: 36, hy: -70, tx: 10, ty: -26, pl: 0, pr: 0, sway: 0, wv: 0 }),
  };
  const SKIER_SHOTS = {
    land:   { secs: 0.4, in: 0.03, out: 0.26, pose: (p) => ({ dc: 0.75 * Math.sin(Math.min(1, p * 1.5) * Math.PI) }) },
    plantL: { secs: 0.38, in: 0.06, out: 0.2, pose: (p) => ({ pl: Math.sin(p * Math.PI) }) },
    plantR: { secs: 0.38, in: 0.06, out: 0.2, pose: (p) => ({ pr: Math.sin(p * Math.PI) }) },
    cheer:  { secs: 2.2, in: 0.15, pose: (p, t) => ({ c: 0, hx: 24, hy: -86, tx: 6, ty: -30, wv: Math.sin(t * 10) }) },
  };
  const skierShots = { land: 0, plantL: 0, plantR: 0, cheer: 0 };
  function skierTick(dt) {
    const y = S.you;
    const an = y.anim || (y.anim = new Arcade.motion.Animator({ clips: SKIER, shots: SKIER_SHOTS, start: "ride", blend: 0.14 }));
    an.play(S.state === 'hug' ? 'hug' : y.air ? 'air' : y.tuck && S.state === 'ski' ? 'tuck' : y.brake && S.state === 'ski' ? 'brake' : 'ride');
    if (y.animAir && !y.air && y.fall <= 0) { an.shot('land'); skierShots.land++; }          // just landed: knees bend
    y.animAir = y.air;
    // a pole plant: when the turn swaps sides, the pole on the new inside taps the snow
    if (!y.air && y.fall <= 0 && S.state === 'ski' && Math.abs(y.h) > 0.3) {
      const side = Math.sign(y.h);
      if (y.turnSide && side !== y.turnSide && !an.shotOn) { const k = side > 0 ? 'plantR' : 'plantL'; an.shot(k); skierShots[k]++; }
      y.turnSide = side;
    }
    y.pose = an.step(dt, { fast: Math.min(1, y.v / Math.max(1, SPEED[S.md])) });
  }

  // which way you want to go: keys, a finger, or the helpers
  function steer(g, dt) {
    const y = S.you, I = g.input, P = I.pointer;
    if (y.fall > 0) return;
    let want = null;                       // a heading the finger asks for
    let turn = 0;
    if (I.down('ArrowLeft', 'KeyA')) turn -= 1;
    if (I.down('ArrowRight', 'KeyD')) turn += 1;
    // a finger on the snow: a quick tap = a hop; holding = steer towards the finger
    if (P.justDown) S.tapStart = { t: S.clock, x: P.x, y: P.y };
    if (P.down && S.tapStart && S.clock - S.tapStart.t > 0.14) {
      const sx = W / 2 + (y.x - S.cam.x);
      want = clamp((P.x - sx) / 200, -1, 1);
    }
    if (P.justUp && S.tapStart) {
      if (S.clock - S.tapStart.t < 0.22 && Math.hypot(P.x - S.tapStart.x, P.y - S.tapStart.y) < 26) jump(g);
      S.tapStart = null;
    }
    if (I.hit('Space', 'KeyW') && !I.down('ArrowUp')) jump(g);
    y.tuck = I.down('ArrowDown', 'KeyS');
    y.brake = I.down('ArrowUp');
    const helped = g.oneThumb || g.little;
    if (turn) { y.h = clamp(y.h + turn * 2.8 * dt, -1, 1); S.idle = 0; }
    else if (want != null) { y.h += clamp(want - y.h, -4 * dt, 4 * dt); S.idle = 0; }
    else if (g.oneThumb) y.h += clamp(autoPilot() - y.h, -2.4 * dt, 2.4 * dt);
    else { y.h -= clamp(y.h, -1.1 * dt, 1.1 * dt); S.idle += dt; }   // let go = straight down again, slowly
    // the helper (Easy, little kids, one thumb): a nudge away from what's right in front of you
    if ((S.md === 'easy' || helped) && !y.air) {
      const k = helped ? 3.2 : 1.8;
      const th = danger(y.x, y.y, y.h);
      if (th) y.h = clamp(y.h + Math.sign(y.x - th.x || 1) * k * dt, -1, 1);
    }
  }
  // the first thing in your way in the next ~0.55 s (or null)
  function danger(x, yy, h) {
    const ang = h * TURN, v = speedNow(), ahead = v * 0.55;
    for (const t of S.course.things) {
      if (t.y < yy + 6) continue;
      if (t.y > yy + ahead + 40) break;
      const T = A.THINGS[t.kind];
      if (!T || T.low || t.kind === 'flake' || t.kind === 'flagL' || t.kind === 'flagR' || t.hitT > S.clock - 0.6) continue;
      const along = (t.y - yy) / Math.max(0.2, Math.cos(ang)), px = x + Math.sin(ang) * along;
      if (Math.abs(px - t.x) < T.hit + 26) return t;
    }
    return null;
  }
  // one thumb: ski towards the next snowflake / gate, away from things
  function autoPilot() {
    const y = S.you;
    let goal = null;
    for (const t of S.course.things) {
      if (t.y < y.y + 120) continue;
      if (t.y > y.y + 700) break;
      if (t.kind === 'flake' && !t.got && !t.air) { goal = t.x; break; }
      if (t.kind === 'flagL' && t.gate.passed == null) { goal = t.gate.x; break; }
    }
    if (goal == null) goal = y.x * 0.5;
    return clamp((goal - y.x) / 260, -0.8, 0.8);
  }
  const speedNow = () => SPEED[S.md] * (S.you.tuck ? 1.2 : S.you.brake ? 0.55 : 1);
  function move(g, dt) {
    const y = S.you;
    if (y.fall > 0) {
      y.fall -= dt;
      if (y.fall <= 0) { y.safe = 0.9; y.h = 0; y.v = 60; }
      return;
    }
    if (y.safe > 0) y.safe -= dt;
    const ang = y.h * TURN;
    // straight down = fastest; across the hill = slow (like real skiing)
    const want = speedNow() * (0.3 + 0.7 * Math.cos(ang));
    y.v += clamp(want - y.v, -420 * dt, (y.air ? 60 : 230) * dt);
    y.x += Math.sin(ang) * y.v * dt;
    y.y += Math.cos(ang) * y.v * dt;
    y.x = clamp(y.x, -HALF - 10, HALF + 10);
    // in the air
    if (y.air) {
      y.vz -= GRAV * dt; y.z += y.vz * dt;
      if (y.spinT >= 0) { y.spinT += dt; if (y.spinT >= SPIN_T) { y.spinT = -1; y.spinOk++; } }
      if (y.z <= 0) land(g);
    }
    // ski tracks (two lines in the snow behind you)
    if (!y.air) {
      const tr = S.tracks, last = tr[tr.length - 1];
      if (!last || Math.hypot(last.x - y.x, last.y - y.y) > 14) { tr.push({ x: y.x, y: y.y, a: ang }); if (tr.length > 160) tr.shift(); }
    } else S.tracks.push(null);
    if (S.tracks.length > 160) S.tracks.shift();
    // snow spray (visual plan): turning, the edges of the skis throw up an arc of snow to the outside of the turn;
    // more the harder you turn and the faster you go (fewer in lite drawing / Calm motion)
    if (!y.air && Math.abs(y.h) > 0.3 && y.v > 80) {
      const k = Math.abs(y.h) * Math.min(1.4, y.v / 300) * (g.lite && g.lite() ? 0.4 : 1) * (Arcade.calm() ? 0.5 : 1);
      if (Math.random() < dt * 34 * k) {
        const side = -Math.sign(y.h);                       // the outside of the turn
        fx.burst(y.x + side * 14, y.y + 6, { count: 3, colors: ['#ffffff', '#e8f3ff', '#cfe3fb'], speed: 120 + 100 * k, gravity: 420, drag: 2.2, life: 0.6, size: 9 + 5 * k, angle: Math.atan2(-0.9, side * 0.9), spread: 0.7 });
        sprays++;
      }
    }
    g.looks.trail(y.x, y.y - 8 - y.z, { to: fx, on: y.fall <= 0 });
    // wind lines (visual plan, Dec 17: the kit's g.juice.rush): tucked and flying down the hill, or high off a ramp.
    // They rush up the sides of the picture, the other way from where you're going.
    const fast = y.v / SPEED[S.md];
    if (S.state === 'ski' && (fast > 1.04 || (y.air && y.big))) {
      g.juice.rush(y.air && y.big ? 0.6 : Math.min(0.7, (fast - 1.04) / 0.12), Math.atan2(Math.cos(ang), Math.sin(ang)));
      rushes++;
    }
    // a motion trail streams behind you at the same moments (Dec 17; drawn under you in drawYou)
    g.juice.trail('you', { life: 0.1 }).add(y.x, y.y - 30 - y.z, S.state === 'ski' && y.fall <= 0 && (fast > 1.04 || (y.air && y.big)));
  }
  function jump(g, big) {
    const y = S.you;
    if (y.air || y.fall > 0 || S.state !== 'ski') {
      // tap in the air = a spin (only after a ramp: a little hop is too short)
      if (y.air && y.big && y.spinT < 0) { y.spinT = 0; g.sfx('whoosh'); }
      return;
    }
    y.air = true; y.big = !!big; y.vz = big ? RAMP_V * (0.85 + 0.15 * y.v / SPEED[S.md]) : HOP_V; y.spinOk = 0; y.spinT = -1;
    if (big) { y.v = Math.max(y.v, SPEED[S.md] * 0.95); g.sfx('boost'); }
    else { g.sfx('jump'); S.hops++; }
    g.juice.squash('you').hit(-0.25);
  }
  function land(g) {
    const y = S.you;
    y.z = 0; y.vz = 0; y.air = false;
    const mid = y.spinT >= 0;                     // landed in the middle of a spin
    if (mid && S.md === 'challenge') { y.spinT = -1; tumble(g, null); return; }
    if (mid) { y.spinT = -1; y.spinOk++; }        // (Easy + Normal: it finishes as you land)
    if (y.spinOk) {
      const n = y.spinOk;
      S.spins += n; g.sfx(n > 1 ? 'star' : 'coin');
      S.banner = { text: n > 1 ? 'Double spin!' : 'Spin!', t: 0, color: '#ffd166' };
      g.juice.sparkle(W / 2 + (y.x - S.cam.x), YOU_Y, { count: 10 });
      if (!g.demo) { g.achieve('spin', 'Spin!'); if (n > 1) g.achieve('double', 'Double spin!'); }
    } else g.sfx('land');
    y.spinOk = 0;
    g.juice.squash('you').hit(0.35);
    fx.burst(y.x, y.y, { count: 8, colors: ['#ffffff', '#e0f0ff'], speed: 120, gravity: 0, drag: 4, life: 0.5, size: 8 });
    if (!Arcade.calm()) for (const sd of [-1, 1]) fx.burst(y.x + sd * 16, y.y + 4, { count: 4, colors: ['#ffffff', '#e8f3ff'], speed: 170, gravity: 420, drag: 2, life: 0.5, size: 8, angle: Math.atan2(-1, sd * 0.8), spread: 0.5 });
  }
  // bumping into things, picking things up, gates
  function hits(g) {
    const y = S.you;
    for (const t of S.course.things) {
      if (t.y < y.y - 60) continue;
      if (t.y > y.y + 60) break;
      const T = A.THINGS[t.kind];
      const d = Math.hypot(t.x - y.x, (t.y - y.y) * 1.3);
      if (t.kind === 'flake') {
        const r = T.hit + (S.md === 'easy' ? 18 : 6);
        if (!t.got && d < r + 12 && (!t.air || y.z > 30)) {
          t.got = true; S.flakes++; g.sfx('coin');
          fx.burst(t.x, t.y - 20 - (t.air ? 60 : 0), { count: 8, shape: 'star', colors: ['#bde0fe', '#3a86ff', '#ffffff', '#ffd166'], speed: 160, gravity: 0, drag: 3, life: 0.6, size: 9 });
          g.juice.pop('flakes', 0.5);
          if (!g.demo) { const dd = g.save.data; dd.flakes = (dd.flakes || 0) + 1; if (dd.flakes >= 100) g.achieve('hundred', '100 snowflakes!'); }
        }
        continue;
      }
      if (t.kind === 'ramp') {
        if (!y.air && y.fall <= 0 && d < T.hit + 10) { jump(g, true); t.hitT = S.clock; }
        continue;
      }
      if (t.kind === 'mogul') {
        if (!y.air && y.fall <= 0 && d < T.hit + 6 && t.hitT < S.clock - 0.5) { t.hitT = S.clock; y.air = true; y.big = false; y.vz = 160; y.spinT = -1; g.sfx('plink'); }
        continue;
      }
      // trees, rocks, stumps, snowmen, flags: over the small ones in the air, a tumble on the snow
      const over = y.z > (T.tall ? 70 : t.kind === 'snowman' ? 34 : 14);
      if (d < T.hit + 12 && !over && y.fall <= 0 && y.safe <= 0 && !t.edgeOk) {
        if (t.kind === 'flagL' || t.kind === 'flagR') { t.hitT = S.clock; g.sfx('plink'); continue; }   // flags just wobble
        tumble(g, t);
      }
    }
    // gates: did you go between the two flags?
    for (const gt of S.course.gates) {
      if (gt.passed != null || y.y < gt.y) continue;
      gt.passed = Math.abs(y.x - gt.x) < gt.w / 2 + 4;
      if (gt.passed) {
        S.gates++; g.sfx('sparkle'); g.juice.pop('gates', 0.5);
        g.juice.sparkle(W / 2 + (gt.x - S.cam.x), gt.y - S.cam.y - 30, { count: 10, colors: ['#06d6a0', '#ffd166', '#ffffff'] });
        if (!g.demo && S.gates >= 10) g.achieve('gates', 'Flag star!');
      }
    }
  }
  function tumble(g, t) {
    const y = S.you;
    y.fall = FALL_T[S.md]; y.v = 0; y.air = false; y.z = 0; y.spinT = -1; S.falls++;
    if (t) {
      t.hitT = S.clock;
      // slide off to the side so you don't land in it again
      y.x += Math.sign(y.x - t.x || 1) * 26; y.y = Math.max(y.y, t.y + 10);   // (and just in front of it: you're drawn on top)
    }
    g.sfx('bonk'); g.juice.shake(5); g.juice.squash('you').hit(0.4);
    fx.burst(y.x, y.y - 10, { count: 12, colors: ['#ffffff', '#dbeafe', '#bde0fe'], speed: 170, gravity: 200, life: 0.7, size: 9 });
    S.banner = { text: 'Oops!', t: 0, color: '#ffffff', small: true };
  }

  // ---------------------------------------------------------------
  // Fluff, the snow buddy (runs after you near the end; a hug if he catches you)
  // ---------------------------------------------------------------
  function chase(g, dt) {
    const f = S.fluff, y = S.you;
    if (!f.on) {
      if (y.y < S.chaseAt || S.course.len - y.y < 900) return;
      f.on = true; f.x = y.x + (y.x > 0 ? -160 : 160); f.y = S.cam.y - 80; f.hello = 0;
      S.banner = { text: 'Here comes Fluff!', t: 0, color: '#3a86ff' };
      g.music.stinger('boss'); g.music.mood({ energy: 2, tempo: 1.08 });
      if (!g.demo) g.achieve('fluff', 'Hello, Fluff!');
      return;
    }
    f.t += dt; f.hello += dt;
    // he runs a bit slower than you go straight down, but catches up while you tumble or ski across the hill
    // (Dec 18, the playtest robot: weaving through Flag Run's gates is slower than skiing straight, so a child who made
    //  every gate with no tumble still got hugged on Normal. Each gate on a hill slows him a little, up to 10%.)
    let sp = SPEED[S.md] * FLUFF_K[S.md] * (g.little ? 0.85 : 1) * gateEase();
    const dist = Math.hypot(y.x - f.x, y.y - f.y);
    if (f.puff > 0) {                                       // catching his breath
      f.puff -= dt; sp *= 0.12;
      if (Math.random() < dt * 5) fx.burst(f.x, f.y - 50, { count: 1, shape: 'puff', colors: ['#ffffff', '#e3f2fd'], speed: 40, gravity: -40, life: 0.8, size: 16 });
    } else if (dist < PUFF_AT && y.fall <= 0 && f.puffs < FLUFF_PUFFS[S.md] + (g.little ? 1 : 0)) {
      f.puffs++; f.puff = PUFF_T; g.sfx('poof');
      fx.burst(f.x, f.y - 50, { count: 5, shape: 'puff', colors: ['#ffffff', '#e3f2fd'], speed: 70, gravity: -30, life: 0.9, size: 18 });
    } else if (f.y < S.cam.y + 30) sp = Math.max(sp, y.v * 1.15 + 50);   // (keep him in sight: off the top, he hurries back onto the screen)
    if (f.hello < 0.9) sp *= 0.4;                          // (a little wave first)
    const dx = y.x - f.x, dy = y.y - f.y;
    f.x += dx / (dist || 1) * sp * dt; f.y += dy / (dist || 1) * sp * dt;
    f.run += dt * sp / 40;
    // he hops over things in his way
    if (f.z <= 0 && S.course.things.some(t => !t.edge && t.kind !== 'flake' && Math.abs(t.y - f.y - 30) < 20 && Math.abs(t.x - f.x) < 50)) { f.vz = 300; }
    if (f.vz || f.z > 0) { f.vz -= GRAV * dt; f.z = Math.max(0, f.z + f.vz * dt); if (f.z === 0) f.vz = 0; }
    if (dist < 34 && y.z < 30 && S.state === 'ski') hugged(g);
  }
  function gateEase() { return 1 - Math.min(0.1, S.course.gates.length * 0.0065); }
  function hugged(g) {
    S.state = 'hug'; S.hug = 0; S.tagged = true; endAt = performance.now() / 1000;
    S.you.v = 0; S.you.fall = 0;
    S.banner = { text: 'Big snowy HUG!', t: 0, color: '#ff8fab' };
    g.sfx('pop'); g.music.mood({ energy: 0.6, tempo: 1 });
    if (!g.demo) g.achieve('hug', 'Snowy hug!');
  }
  function crossFinish(g) {
    S.finished = true; S.state = 'finish'; S.finT = 0; endAt = performance.now() / 1000;
    S.banner = { text: S.fluff.on ? 'You beat Fluff!' : 'Finish!', t: 0, color: '#ffd166', big: true };
    g.sfx('win'); g.music.stinger('treasure'); g.juice.flash('#ffffff', 0.2);
    if (S.you.anim) { S.you.anim.shot('cheer'); skierShots.cheer++; }          // both arms up
    for (let i = 0; i < 3; i++) g.particles.burst(W / 2 + (i - 1) * 200, 140, { count: Arcade.calm() ? 6 : 24, shape: i === 1 ? 'star' : 'circle', speed: 300, gravity: 260, life: 1.3 });
  }
  function endRun(g) {
    if (S.done) return;
    S.done = true; S.state = 'done';
    const C = S.course, gatesOn = C.gates.length > 0;
    const got = gatesOn ? S.gates / C.gates.length : S.flakes / Math.max(1, C.flakes);
    // (half the snowflakes / gates; on Easy two in five is enough: the robot's children got about that many)
    const stars = 1 + (got >= (S.md === 'easy' ? 0.4 : 0.5) ? 1 : 0) + (S.finished ? 1 : 0);
    const score = S.flakes * 10 + S.gates * 20 + S.spins * 30 + (S.finished ? 100 : 0);
    if (!g.demo) {
      const d = g.save.data;
      d.runs = (d.runs || 0) + 1;
      if (S.finished) { d.finishes = (d.finishes || 0) + 1; g.achieve('finish', 'Down the mountain!'); }
      if (S.finished && S.fluff.on) { d.beatFluff = (d.beatFluff || 0) + 1; g.achieve('fast', 'Faster than Fluff!'); }
      if (S.finished && S.falls === 0) g.achieve('clean', 'No tumbles!');
      if (S.finished && S.place.id === 'peak') g.achieve('peak', 'Top of the world!');
      g.store();
    }
    const i = A.PLACES.indexOf(S.place);
    g.finish({
      win: true, stars, score,
      title: S.tagged ? 'Tag! Nice try!' : S.fluff.on ? 'You beat Fluff!' : 'Super skiing!',
      // (Dec 17: you + Fluff beside what you got (chipsBeside), so the results fit without scrolling on a sideways
      //  phone or a tablet)
      rows: [{ t: 'pics', items: [A.skierSVG(), A.fluffSVG(S.tagged ? 'open' : 'o')], size: 60 }], chipsBeside: true,
      lines: [gatesOn ? { icon: A.thingSVG('flagL'), text: S.gates + ' / ' + C.gates.length } : null,
        { icon: A.thingSVG('flake'), text: S.flakes + ' / ' + C.flakes },
        S.spins ? { icon: A.thingSVG('ramp'), text: S.spins + ' x' } : null].filter(Boolean),
      next: i < A.PLACES.length - 1, delay: 200,
    });
  }

  // ---------------------------------------------------------------
  // The camera: you near the top, looking down the hill
  // ---------------------------------------------------------------
  function moveCamera(dt) {
    const y = S.you, c = S.cam;
    const lookX = clamp(y.x + Math.sin(y.h * TURN) * 90, -HALF + W / 2 - 160, HALF - W / 2 + 240);   // (a little further on the right: the lift)
    if (dt >= 1) G.cam.reset(lookX, 0);                      // (a jump: be there at once)
    c.x = G.cam.follow(dt, lookX, 0, { soft: 3 }).x;      // (g.cam: a soft follow; the look-ahead is lookX's heading part)
    c.y = y.y - YOU_Y;
  }
  const sx = (x) => W / 2 + (x - S.cam.x), sy = (y) => y - S.cam.y;

  // ---------------------------------------------------------------
  // Drawing
  // ---------------------------------------------------------------
  function render(g, ctx) {
    if (!S) { drawMenuSlope(ctx); return; }
    const P = S.place, t = S.clock;
    scene.flags = 0;
    // the snow: plain, with soft streaks that slide by
    ctx.fillStyle = P.snow; ctx.fillRect(0, 0, W, H);
    drawSlope(ctx);
    // the edge of the slope: a soft blue shadow under the woods
    for (const s of [-1, 1]) {
      const ex = sx(s * (HALF + 20));
      const gr = ctx.createLinearGradient(ex, 0, ex + s * 60, 0);
      gr.addColorStop(0, 'rgba(160,190,230,0)'); gr.addColorStop(1, 'rgba(160,190,230,0.45)');
      ctx.fillStyle = gr; ctx.fillRect(s < 0 ? ex - 400 : ex, 0, 400, H);
    }
    drawBanks(ctx);
    drawTracks(ctx);
    drawFinish(ctx, g);
    // everything that stands on the snow, back (up the hill) to front
    const list = [];
    for (const th of S.course.things) {
      const yy = sy(th.y);
      if (yy < -140) continue;
      if (yy > H + 140) break;
      const x = sx(th.x);
      if (x < -80 || x > W + 80) continue;
      list.push({ y: th.y, draw: () => drawThing(ctx, th, x, yy, t) });
    }
    list.push({ y: S.you.y, draw: () => drawYou(g, ctx) });
    if (S.fluff.on) list.push({ y: S.fluff.y + (S.state === 'hug' ? 1 : 0), draw: () => drawFluff(ctx, g) });
    list.sort((a, b) => a.y - b.y);
    for (const it of list) it.draw();
    drawLift(ctx);
    ctx.save(); ctx.translate(W / 2 - S.cam.x, -S.cam.y); fx.draw(ctx); ctx.restore();
    drawWind(ctx);
    if (P.night) drawSnowfall(ctx, g);
    filmOn = S.film.on && S.clock < FILM_T + 0.5 && Arcade.draw.filmIntro(ctx, W, H, S.clock, Math.max(0, S.clock - FILM_T), { name: S.film.name, until: FILM_T - 0.4 });
    endOn = endAt >= 0 && !g.demo && S.state !== 'ski';
    if (endOn) Arcade.draw.filmIntro(ctx, W, H, Math.min(4, performance.now() / 1000 - endAt), 0);   // the bars close in at the end
    drawHUD(g, ctx);
  }
  // ---- The slope (visual plan): soft drifts + wind streaks painted ONCE into a tile per place, then laid
  // under the camera like wallpaper (it joins up at its edges); a few glints twinkle in the snow (live, cheap).
  const TILE = 480, tiles = {};
  function slopeTile(P) {
    if (tiles[P.id]) return tiles[P.id];
    const c = document.createElement('canvas'); c.width = c.height = TILE;
    const x = c.getContext('2d');
    let seed = P.id.length * 977 + 13; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const wrap = (px, py, fn) => { for (const dx of [-TILE, 0, TILE]) for (const dy of [-TILE, 0, TILE]) fn(px + dx, py + dy); };
    const shade = P.night ? 'rgba(120,100,210,' : 'rgba(120,160,215,';
    for (let i = 0; i < 9; i++) {                 // drifts: a long soft bump, shadow on its lower side, light on top
      const px = rnd() * TILE, py = rnd() * TILE, w = 90 + rnd() * 120, h = 16 + rnd() * 14, tilt = (rnd() - 0.5) * 0.4;
      wrap(px, py, (X, Y) => {
        x.save(); x.translate(X, Y); x.rotate(tilt);
        let gr = x.createRadialGradient(0, h * 0.5, 2, 0, h * 0.5, w);
        gr.addColorStop(0, shade + '0.16)'); gr.addColorStop(1, shade + '0)');
        x.fillStyle = gr; x.beginPath(); x.ellipse(0, h * 0.5, w, h, 0, 0, Math.PI * 2); x.fill();
        gr = x.createRadialGradient(0, -h * 0.2, 2, 0, -h * 0.2, w * 0.8);
        gr.addColorStop(0, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = gr; x.beginPath(); x.ellipse(0, -h * 0.2, w * 0.8, h * 0.7, 0, 0, Math.PI * 2); x.fill();
        x.restore();
      });
    }
    x.strokeStyle = P.streak; x.lineCap = 'round';
    for (let i = 0; i < 14; i++) {                // wind streaks
      const px = rnd() * TILE, py = rnd() * TILE, l = 40 + rnd() * 70;
      x.lineWidth = 3 + rnd() * 4;
      wrap(px, py, (X, Y) => { x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + l / 2, Y - 6 - rnd() * 4, X + l, Y); x.stroke(); });
    }
    return (tiles[P.id] = c);
  }
  let glints = 0;
  function drawSlope(ctx) {
    const P = S.place, tile = slopeTile(P);
    const ox = ((S.cam.x - W / 2) % TILE + TILE) % TILE, oy = (S.cam.y % TILE + TILE) % TILE;
    for (let yy = -oy; yy < H; yy += TILE) for (let xx = -ox; xx < W; xx += TILE) ctx.drawImage(tile, xx, yy);
    if (Arcade.calm() || (G.lite && G.lite())) return;
    const C = 80, cx0 = Math.floor((S.cam.x - W / 2) / C), cy0 = Math.floor(S.cam.y / C);
    ctx.fillStyle = '#ffffff'; glints = 0;
    for (let j = 0; j <= H / C + 1; j++) for (let i = 0; i <= W / C + 1; i++) {
      const gx = cx0 + i, gy = cy0 + j, hsh = Math.sin(gx * 127.1 + gy * 311.7) * 43758.5453, f = hsh - Math.floor(hsh);
      if (f > 0.35) continue;
      const tw = Math.sin(S.clock * 2.4 + f * 60); if (tw < 0.82) continue;
      const a = (tw - 0.82) / 0.18, px = gx * C + f * 230 % C - S.cam.x + W / 2, py = gy * C + f * 410 % C - S.cam.y, r = 2 + a * 5;
      ctx.globalAlpha = a; ctx.beginPath();
      ctx.moveTo(px, py - r); ctx.lineTo(px + r * 0.25, py - r * 0.25); ctx.lineTo(px + r, py); ctx.lineTo(px + r * 0.25, py + r * 0.25);
      ctx.lineTo(px, py + r); ctx.lineTo(px - r * 0.25, py + r * 0.25); ctx.lineTo(px - r, py); ctx.lineTo(px - r * 0.25, py - r * 0.25); ctx.fill();
      glints++;
    }
    ctx.globalAlpha = 1;
  }
  // ski tracks (visual plan): a groove (a blue shadow line + a white edge next to it), the oldest end fading out
  function drawTracks(ctx) {
    const tr = S.tracks, n = tr.length, CH = 12;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let c0 = 0; c0 < n; c0 += CH) {
      const a = 0.25 + 0.75 * Math.min(1, (c0 + CH) / n);
      for (const pass of [0, 1]) {
        ctx.strokeStyle = pass ? `rgba(255,255,255,${0.8 * a})` : `rgba(120,150,200,${0.5 * a})`; ctx.lineWidth = pass ? 1.6 : 4.5;
        for (const side of [-5, 5]) {
          ctx.beginPath(); let pen = false;
          for (let i = c0; i <= Math.min(n - 1, c0 + CH); i++) {
            const p = tr[i]; if (!p) { pen = false; continue; }
            const x = sx(p.x) + Math.cos(p.a) * side + (pass ? 1.6 : 0), yy = sy(p.y) + Math.sin(p.a) * side + (pass ? 1.2 : 0);
            if (!pen) { ctx.moveTo(x, yy); pen = true; } else ctx.lineTo(x, yy);
          }
          ctx.stroke();
        }
      }
    }
  }
  // (Dec 17) the picture behind the menus before any run. (Dec 18, launch polish) It was a plain white slope, which the
  // menu's dimming turned a dull grey: now a postcard instead. A blue sky, two rows of snowy mountains with blue shade
  // on their right sides, a pine forest along the foot of them, the slope coming down to us with soft drifts, a few
  // trees, a rock and a snowman. All of that is painted ONCE into a hidden canvas (menuBack); only the floating
  // snowflakes and the falling snow move (none of it in Calm motion).
  const MENU_THINGS = [['tree', 70, 330], ['tree', 150, 420], ['tree', 40, 500], ['tree', 890, 320], ['tree', 820, 430],
    ['tree', 930, 520], ['rock', 300, 470], ['snowman', 680, 380]];
  let menuBack = null;
  function paintMenuBack() {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    // the sky: deep blue at the top, pale near the mountains
    let gr = x.createLinearGradient(0, 0, 0, 260);
    gr.addColorStop(0, '#4fa3f7'); gr.addColorStop(1, '#cfe8ff');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    // two soft clouds
    x.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [cx, cy, k] of [[180, 70, 1], [760, 50, 0.8]]) {
      for (const [dx, dy, r] of [[0, 0, 26], [30, -10, 32], [64, 0, 24], [32, 8, 26]]) { x.beginPath(); x.arc(cx + dx * k, cy + dy * k, r * k, 0, Math.PI * 2); x.fill(); }
    }
    // a mountain: a white peak with a blue shaded right side and a ragged snow line
    const mountain = (mx, base, w, h, far) => {
      x.beginPath(); x.moveTo(mx - w / 2, base); x.lineTo(mx, base - h); x.lineTo(mx + w / 2, base); x.closePath();
      x.fillStyle = far ? '#dbe9fb' : '#f4f9ff'; x.fill();
      x.beginPath(); x.moveTo(mx, base - h); x.lineTo(mx + w / 2, base); x.lineTo(mx + w * 0.06, base); x.closePath();
      x.fillStyle = far ? 'rgba(120,150,210,0.35)' : 'rgba(110,150,215,0.32)'; x.fill();
      x.lineWidth = far ? 3 : 4; x.strokeStyle = far ? 'rgba(80,110,170,0.35)' : 'rgba(60,90,150,0.55)'; x.lineJoin = 'round';
      x.beginPath(); x.moveTo(mx - w / 2, base); x.lineTo(mx, base - h); x.lineTo(mx + w / 2, base); x.stroke();
    };
    for (const [mx, w, h] of [[120, 420, 150], [470, 520, 190], [840, 460, 160]]) mountain(mx, 250, w, h, true);
    for (const [mx, w, h] of [[300, 460, 170], [680, 520, 200]]) mountain(mx, 270, w, h, false);
    // the forest at the foot of the mountains: a row of little dark pines
    for (let i = 0; i < 34; i++) {
      const px = i * 30 - 10 + (i % 3) * 6, base = 282 + (i % 2) * 6, ph = 30 + ((i * 7) % 3) * 8;
      x.fillStyle = i % 2 ? '#2f7d5b' : '#276b4e';
      x.beginPath(); x.moveTo(px, base - ph); x.lineTo(px + 13, base); x.lineTo(px - 13, base); x.closePath(); x.fill();
      x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(px, base - ph); x.lineTo(px + 5, base - ph + 11); x.lineTo(px - 5, base - ph + 11); x.closePath(); x.fill();
    }
    // the slope: a big snowy hill in front, with a gentle blue shade at its top edge
    x.beginPath(); x.moveTo(0, 300); x.quadraticCurveTo(W * 0.3, 262, W * 0.55, 286); x.quadraticCurveTo(W * 0.8, 306, W, 276);
    x.lineTo(W, H); x.lineTo(0, H); x.closePath();
    gr = x.createLinearGradient(0, 270, 0, H);
    gr.addColorStop(0, '#e3eefc'); gr.addColorStop(0.25, '#f7fbff'); gr.addColorStop(1, '#ffffff');
    x.fillStyle = gr; x.fill();
    x.lineWidth = 4; x.strokeStyle = 'rgba(120,155,210,0.55)'; x.stroke();
    // soft drifts and wind streaks on the slope
    x.strokeStyle = 'rgba(160,190,230,0.45)'; x.lineCap = 'round'; x.lineWidth = 5;
    for (let i = 0; i < 7; i++) {
      const sx0 = 220 + (i * 211) % 560, sy0 = 330 + i * 30;
      x.beginPath(); x.moveTo(sx0, sy0); x.quadraticCurveTo(sx0 + 60, sy0 - 9, sx0 + 140, sy0); x.stroke();
    }
    // two ski tracks curving down the middle
    x.strokeStyle = 'rgba(120,150,200,0.35)'; x.lineWidth = 3.5;
    for (const side of [-6, 6]) {
      x.beginPath(); x.moveTo(470 + side, 300);
      x.bezierCurveTo(560 + side, 360, 380 + side, 420, 500 + side, H + 10); x.stroke();
    }
    for (const [k, px, py] of MENU_THINGS) {
      const T = A.THINGS[k], im = A.thingImg(k); if (!im) return null;   // (a picture not loaded yet: try again next frame)
      drawShadow(x, px, py, T.hit + 10);
      x.drawImage(im, px - T.foot[0], py - T.foot[1], T.w, T.h);
    }
    return c;
  }
  function drawMenuSlope(ctx) {
    const t = performance.now() / 1000, calm = Arcade.calm && Arcade.calm();
    if (!menuBack) menuBack = paintMenuBack();
    if (menuBack) ctx.drawImage(menuBack, 0, 0);
    else { ctx.fillStyle = '#cfe8ff'; ctx.fillRect(0, 0, W, H); }
    const fl = A.thingImg('flake');
    if (fl) for (let i = 0; i < 5; i++) {
      const x = 300 + i * 90, y = 360 + (i % 2) * 70 + (calm ? 0 : Math.sin(t * 2 + i) * 6);
      ctx.drawImage(fl, x - 22, y - 22, 44, 44);
    }
    if (calm) return;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';      // a gentle snowfall over everything
    for (let i = 0; i < 40; i++) {
      const sp = 18 + (i % 5) * 7, r = 1.5 + (i % 3);
      const yy = ((i * 97 + t * sp) % (H + 20)) - 10, xx = ((i * 211) % W) + Math.sin(t * 0.8 + i) * 12;
      ctx.beginPath(); ctx.arc(xx, yy, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  function drawShadow(ctx, x, y, w) { ctx.beginPath(); ctx.ellipse(x, y, w, w * 0.3, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(90,120,170,0.22)'; ctx.fill(); }
  function drawThing(ctx, th, x, y, t) {
    const T = A.THINGS[th.kind];
    let name = th.kind;
    if (th.gate && th.gate.passed) name += 'g';
    if (th.kind === 'flake') {
      if (th.got) return;
      const bob = Math.sin(t * 3 + th.x) * 4 - (th.air ? 60 : 0), s = 0.8 + Math.sin(t * 4 + th.y) * 0.06;
      if (th.air) drawShadow(ctx, x, y + 6, 12);
      const im = A.thingImg('flake'); if (im) ctx.drawImage(im, x - 28 * s, y - 28 * s - 18 + bob, 56 * s, 56 * s);
      return;
    }
    if (th.kind === 'flagL' || th.kind === 'flagR') { drawFlag(ctx, th, x, y, t); return; }
    const im = A.thingImg(name); if (!im) return;
    // just bumped: a little wobble
    const since = t - th.hitT, wob = since < 0.6 ? Math.sin(since * 30) * (0.6 - since) * 0.25 : 0;
    const k = th.kind === 'tree' ? (th.edge ? 1.05 : 0.95) : 0.9;
    const w = T.w * k, h = T.h * k;
    if (!T.low) drawShadow(ctx, x, y, T.hit + 10);
    ctx.save(); ctx.translate(x, y); ctx.rotate(wob);
    ctx.drawImage(im, -T.foot[0] * k, -T.foot[1] * k, w, h);
    ctx.restore();
  }

  // ---------------------------------------------------------------
  // The mountain (visual plan): a snowbank along both edges, a chair lift beside the slope, flags that flap, wind
  // ---------------------------------------------------------------
  const sceneT = () => (Arcade.calm() ? 0 : S.clock);          // the scenery's clock: stands still in Calm motion
  let scene = { chairs: 0, towers: 0, flags: 0, lines: 0, banks: 0 };
  // a snowbank: a bumpy white lip at each edge of the slope, painted ONCE per place into a strip that repeats
  // down the hill (light on top, a blue shadow on the slope side); the right edge is the same strip mirrored
  const BANK_W = 110, banks = {};
  function bankStrip(P) {
    if (banks[P.id]) return banks[P.id];
    const c = document.createElement('canvas'); c.width = BANK_W; c.height = TILE;
    const x = c.getContext('2d');
    let seed = P.id.length * 331 + 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const shadow = P.night ? '#b9b3ea' : '#c3d8f1', top = P.night ? '#eeeaff' : '#ffffff';
    // the lip's edge (towards the slope) wobbles with a few sine waves that fit TILE exactly, so the strip joins up
    const k1 = 2 + Math.floor(rnd() * 2), k2 = 5 + Math.floor(rnd() * 3), p1 = rnd() * 6, p2 = rnd() * 6;
    const edge = (yy) => 60 + Math.sin(yy / TILE * Math.PI * 2 * k1 + p1) * 10 + Math.sin(yy / TILE * Math.PI * 2 * k2 + p2) * 5;
    // the shadow side first (a little wider), then the bank on top of it
    x.fillStyle = shadow; x.beginPath(); x.moveTo(0, 0);
    for (let yy = 0; yy <= TILE; yy += 8) x.lineTo(edge(yy) + 12, yy);
    x.lineTo(0, TILE); x.closePath(); x.fill();
    x.fillStyle = top; x.beginPath(); x.moveTo(0, 0);
    for (let yy = 0; yy <= TILE; yy += 8) x.lineTo(edge(yy), yy);
    x.lineTo(0, TILE); x.closePath(); x.fill();
    x.strokeStyle = P.night ? 'rgba(80,70,170,0.35)' : 'rgba(90,130,190,0.35)'; x.lineWidth = 3; x.lineJoin = 'round';
    x.beginPath(); for (let yy = 0; yy <= TILE; yy += 8) (yy ? x.lineTo : x.moveTo).call(x, edge(yy) + 1, yy); x.stroke();
    // soft lumps on the bank (a light top + a little shade under each), drawn again across the top / bottom edge
    for (let i = 0; i < 7; i++) {
      const py = rnd() * TILE, w = 16 + rnd() * 14, px = 18 + rnd() * 26;
      for (const dy of [-TILE, 0, TILE]) {
        x.fillStyle = shadow; x.beginPath(); x.ellipse(px + 3, py + dy + 5, w, w * 0.45, 0, 0, Math.PI * 2); x.fill();
        x.fillStyle = top; x.beginPath(); x.ellipse(px, py + dy, w, w * 0.45, 0, 0, Math.PI * 2); x.fill();
      }
    }
    return (banks[P.id] = c);
  }
  function drawBanks(ctx) {
    const strip = bankStrip(S.place), oy = (S.cam.y % TILE + TILE) % TILE;
    scene.banks = 0;
    for (const side of [-1, 1]) {
      const ex = sx(side * (HALF + 55));                    // the bank's outer side, under the first edge trees
      if (side < 0 ? ex < -BANK_W : ex > W + BANK_W) continue;
      ctx.save(); ctx.translate(ex, 0); if (side > 0) ctx.scale(-1, 1);
      for (let yy = -oy; yy < H; yy += TILE) ctx.drawImage(strip, 0, yy);
      ctx.restore(); scene.banks++;
    }
  }
  // the chair lift, on the snowbank on the right (the woods stand back for it): towers every TOWER_GAP, two cables that sag between them, chairs
  // going UP the hill on the inside cable and down on the outside one; some carry a little skier in a woolly hat.
  // It's tall, so it's drawn over everything else, with its shadow on the snow.
  const TOWER_GAP = 900, CHAIR_GAP = 180, LIFT_V = 70, LIFT_UP = 150, SAG = 34;
  const cableH = (y) => { const u = ((y % TOWER_GAP) + TOWER_GAP) % TOWER_GAP / TOWER_GAP; return LIFT_UP - SAG * 4 * u * (1 - u); };
  const COATS = ['#ef476f', '#3a86ff', '#ffd166', '#06d6a0', '#9b5de5'];
  function drawLift(ctx) {
    scene.chairs = 0; scene.towers = 0;
    const lx = sx(LIFT_X);
    if (lx - 60 > W || lx + 60 < 0) return;
    const T = sceneT(), y0 = S.cam.y - 220, y1 = S.cam.y + H + 220, P = S.place;
    const lines = [{ dx: -24, dir: -1 }, { dx: 24, dir: 1 }];  // up the hill (inside), down (outside)
    // shadows on the snow: the cables + the towers (the sun is up and to the left)
    ctx.strokeStyle = 'rgba(90,120,170,0.16)'; ctx.lineWidth = 3;
    for (const L of lines) { ctx.beginPath(); ctx.moveTo(lx + L.dx + 40, 0); ctx.lineTo(lx + L.dx + 40, H); ctx.stroke(); }
    const tFirst = Math.ceil(y0 / TOWER_GAP) * TOWER_GAP;
    for (let ty = tFirst; ty < y1; ty += TOWER_GAP) {
      if (ty < 0 || ty > S.course.len) continue;
      ctx.fillStyle = 'rgba(90,120,170,0.18)'; ctx.beginPath(); ctx.ellipse(lx + 30, sy(ty) + 4, 46, 10, 0, 0, Math.PI * 2); ctx.fill();
    }
    // the cables (raised LIFT_UP above the snow, sagging between towers)
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const L of lines) {
      ctx.beginPath();
      for (let wy = y0; wy <= y1; wy += 30) { const px = lx + L.dx, py = sy(wy) - cableH(wy); wy === y0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py); }
      ctx.stroke();
    }
    // the towers: a grey pole with a cross-bar that holds both cables
    for (let ty = tFirst; ty < y1; ty += TOWER_GAP) {
      if (ty < 0 || ty > S.course.len) continue;
      const by = sy(ty);
      ctx.beginPath(); Arcade.draw.rr(ctx, lx - 7, by - LIFT_UP - 4, 14, LIFT_UP + 4, 5); ctx.fillStyle = '#8d99ae'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(lx - 3, by - LIFT_UP, 3, LIFT_UP - 4);
      ctx.beginPath(); Arcade.draw.rr(ctx, lx - 36, by - LIFT_UP - 10, 72, 12, 5); ctx.fillStyle = '#ef476f'; ctx.fill(); ctx.stroke();
      if (P.night) {                                             // little lamps at night
        for (const s of [-1, 1]) { const gl = ctx.createRadialGradient(lx + s * 30, by - LIFT_UP - 4, 1, lx + s * 30, by - LIFT_UP - 4, 26);
          gl.addColorStop(0, 'rgba(255,230,150,0.8)'); gl.addColorStop(1, 'rgba(255,230,150,0)'); ctx.fillStyle = gl; ctx.fillRect(lx + s * 30 - 26, by - LIFT_UP - 30, 52, 52); }
      }
      ctx.beginPath(); ctx.ellipse(lx, by, 16, 6, 0, 0, Math.PI * 2); ctx.fillStyle = P.snow; ctx.fill();   // snow piled round its foot
      scene.towers++;
    }
    // the chairs: hanging from the cable, swinging a little (more in a gust)
    const swing = Arcade.calm() ? 0 : 0.06 + S.wind.k * 0.12;
    for (const L of lines) {
      const off = ((T * LIFT_V * L.dir) % CHAIR_GAP + CHAIR_GAP) % CHAIR_GAP;
      for (let wy = Math.floor((y0 - off) / CHAIR_GAP) * CHAIR_GAP + off; wy < y1; wy += CHAIR_GAP) {
        const n = Math.round((wy - off) / CHAIR_GAP), px = lx + L.dx, py = sy(wy) - cableH(wy);
        const a = Math.sin(T * 1.7 + n * 1.3) * swing + S.wind.dir * S.wind.k * 0.12;
        ctx.fillStyle = 'rgba(90,120,170,0.16)'; ctx.beginPath(); ctx.ellipse(px + 40, sy(wy) + 2, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.save(); ctx.translate(px, py); ctx.rotate(a);
        ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 26); ctx.moveTo(-17, 30); ctx.lineTo(-17, 44); ctx.moveTo(17, 30); ctx.lineTo(17, 44); ctx.stroke();
        const rider = (n % 3 + 3) % 3 === 0 && L.dir < 0;          // every 3rd chair going up has someone on it
        ctx.beginPath(); Arcade.draw.rr(ctx, -20, 26, 40, 9, 4); ctx.fillStyle = '#3a9fd0'; ctx.fill(); ctx.lineWidth = 3; ctx.stroke();   // the back
        if (rider) {
          const c = COATS[((n % 5) + 5) % 5];
          ctx.beginPath(); ctx.ellipse(0, 38, 11, 13, 0, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 22, 9, 0, Math.PI * 2); ctx.fillStyle = '#ffd7b5'; ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 20, 9, Math.PI, 0); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 10, 4, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();       // the bobble
        }
        ctx.beginPath(); Arcade.draw.rr(ctx, -21, 40, 42, 14, 6); ctx.fillStyle = '#4cc9f0'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(-15, 43, 30, 3);
        ctx.restore(); scene.chairs++;
      }
    }
  }
  // gate flags, drawn live so the little pennant flaps (harder in a gust); green once you've been through
  function drawFlag(ctx, th, x, y, t) {
    const k = 0.9, s = th.kind === 'flagL' ? 1 : -1, passed = th.gate && th.gate.passed;
    const since = t - th.hitT, wob = since < 0.6 ? Math.sin(since * 30) * (0.6 - since) * 0.25 : 0;
    const T = sceneT(), amp = Arcade.calm() ? 0 : 2.5 + S.wind.k * 6, fast = 7 + S.wind.k * 8;
    ctx.save(); ctx.translate(x, y); ctx.rotate(wob); ctx.scale(k, k);
    ctx.fillStyle = 'rgba(90,120,170,0.22)'; ctx.beginPath(); ctx.ellipse(0, 1, 9, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -76); ctx.stroke();
    // the pennant: from the pole to a tip that waves, both edges rippling (a wave running out along it)
    const ph = T * fast + th.y * 0.01, tipX = s * 28, tipY = -62 + Math.sin(ph) * amp;
    const m1 = Math.sin(ph - 1.2) * amp * 0.7, m2 = Math.sin(ph - 1.4) * amp * 0.7;
    ctx.beginPath(); ctx.moveTo(s * 2, -74);
    ctx.quadraticCurveTo(s * 15, -70 + m1, tipX, tipY);
    ctx.quadraticCurveTo(s * 15, -54 + m2, s * 2, -50);
    ctx.closePath(); ctx.fillStyle = passed ? '#06d6a0' : '#3a86ff'; ctx.fill(); ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore(); scene.flags++;
  }
  // wind (looks only, it never pushes you): every few seconds a gust blows across; long soft lines rush over the
  // snow, snow puffs off the trees, the flags flap harder and the chairs swing. None of it in Calm motion.
  function windTick(dt) {
    const w = S.wind;
    if (w.left > 0) {
      w.left -= dt;
      const u = 1 - Math.max(0, w.left) / w.len;                // 0 -> 1 through the gust
      w.k = Math.sin(Math.PI * u);
      if (w.left <= 0) { w.k = 0; w.next = 5 + Math.random() * 5; }
      // snow blowing off the tops of the trees on screen
      if (!Arcade.calm() && !(G.lite && G.lite() >= 2) && Math.random() < dt * 14 * w.k) {
        const near = S.course.things.filter(th => th.kind === 'tree' && Math.abs(th.y - S.cam.y - H / 2) < H / 2 && Math.abs(sx(th.x) - W / 2) < W / 2);
        const th = near[Math.floor(Math.random() * near.length)];
        if (th) fx.burst(th.x, th.y - 90, { count: 4, colors: ['#ffffff', '#e6f2ff'], speed: 50, angle: w.dir > 0 ? 0 : Math.PI, spread: 0.8, gravity: 30, life: 1.1, size: 4 });
      }
    } else if ((w.next -= dt) <= 0 && S.state === 'ski') {
      w.len = w.left = 2.2 + Math.random() * 1.2; w.dir = Math.random() < 0.5 ? -1 : 1; w.gusts++;
    }
  }
  function drawWind(ctx) {
    const w = S.wind; scene.lines = 0;
    if (w.k <= 0.02 || Arcade.calm()) return;
    const n = (G.lite && G.lite()) ? 4 : 8, T = S.clock;
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const hsh = Math.sin(i * 91.7 + w.gusts * 13.1) * 43758.5; const f = hsh - Math.floor(hsh);
      const len = 120 + f * 160, yy = ((f * 997 + i * 67 - S.cam.y * 0.6) % (H + 80) + H + 80) % (H + 80) - 40;
      const run = (T * (900 + f * 300) + f * 2000) % (W + len * 2) - len, xx = w.dir > 0 ? run : W - run;
      ctx.strokeStyle = `rgba(130,168,222,${0.55 * w.k})`; ctx.lineWidth = 4 + f * 2.5;
      ctx.beginPath(); ctx.moveTo(xx, yy);
      ctx.bezierCurveTo(xx - w.dir * len * 0.33, yy - 8, xx - w.dir * len * 0.66, yy + 8, xx - w.dir * len, yy);
      ctx.stroke(); scene.lines++;
    }
  }
  function drawFinish(ctx, g) {
    const fy = sy(S.course.len - 260);
    if (fy < -120 || fy > H + 60) return;
    // a checkered line across the slope + a banner on two poles
    const x0 = sx(-HALF + 40), x1 = sx(HALF - 40), sq = 24;
    for (let x = x0, i = 0; x < x1; x += sq, i++) for (let r = 0; r < 2; r++) { ctx.fillStyle = (i + r) % 2 ? INK : '#fff'; ctx.fillRect(x, fy - sq + r * sq / 2, sq, sq / 2); }
    for (const px of [sx(-260), sx(260)]) { ctx.fillStyle = '#ef476f'; ctx.fillRect(px - 6, fy - 150, 12, 150); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeRect(px - 6, fy - 150, 12, 150); }
    ctx.beginPath(); Arcade.draw.rr(ctx, sx(-260), fy - 170, 520, 56, 16); ctx.fillStyle = '#ffd166'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
    Arcade.draw.text(ctx, 'FINISH', sx(0), fy - 141, { size: 38, color: '#fff' });
  }
  // you: skis + poles (turned the way you go), the body, a hat from the Star Road, a tumble on your back
  function drawYou(g, ctx) {
    const y = S.you, x = sx(y.x), yy = sy(y.y), ang = y.h * TURN;
    const air = y.z;
    // (Dec 17: the kit's contact shadow, long like the skis and down-right of them (the sun is up and to the left);
    // in the air it slides further away, shrinks and fades)
    Arcade.draw.shadow(ctx, x + 7 + air * 0.25, yy + 16 + air * 0.35, 24, { up: air, ry: 1.45, tint: '60,90,150', dark: 0.36, fall: 70 });
    ctx.save(); ctx.translate(sx(0), sy(0)); g.juice.trail('you').draw(ctx, { color: '#8cc8ff', width: 26, alpha: 0.35 }); ctx.restore();
    const body = A.skierImg('#ef476f');
    if (y.fall > 0) {
      // a tumble: on your back, skis crossed, little stars going round
      ctx.save(); ctx.translate(x, yy - 10); ctx.rotate(1.35 * Math.sign(y.x || 1));
      if (body) ctx.drawImage(body, -40, -60, 80, 100);
      ctx.restore();
      ctx.strokeStyle = '#ef476f'; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - 30, yy + 4); ctx.lineTo(x + 26, yy - 18); ctx.moveTo(x - 24, yy - 20); ctx.lineTo(x + 30, yy + 2); ctx.stroke();
      for (let i = 0; i < 3; i++) { const a = S.clock * 5 + i * 2.1; Arcade.draw.star(ctx, x + Math.cos(a) * 30, yy - 60 + Math.sin(a) * 9, 7, '#ffd166'); }
      return;
    }
    const sq = g.juice.squash('you');
    const bigger = 1 + Math.min(0.35, air / 260);
    ctx.save(); ctx.translate(x, yy - air);
    ctx.scale(bigger, bigger);
    if (y.spinT >= 0) ctx.rotate(y.spinT / SPIN_T * Math.PI * 2);
    // skis: two long rounded sticks pointing the way you go (down the hill = towards you), tips in front of your boots
    ctx.save(); ctx.rotate(-ang);
    for (const s of [-1, 1]) {
      ctx.beginPath(); Arcade.draw.rr(ctx, s * 11 - 5, -20, 10, 62, 5);
      ctx.fillStyle = g.looks.paint ? (g.looks.paint(S.clock) || '#ef476f') : '#ef476f'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    }
    ctx.restore();
    // the pose from the Animator (skierTick); crouching = the body squashed down from the boots
    const P = y.pose || {};
    const lean = clamp(ang, -1, 1) * 0.22 + (P.sway || 0);
    const k = clamp(1 - 0.17 * ((P.c || 0) + (P.dc || 0)), 0.74, 1.04);
    const bob = P.bob || 0;
    ctx.rotate(lean);
    const shY = -58 * k - bob;                      // the shoulders
    const hand = (s) => {                           // where a hand + its pole tip are (s = -1 left, 1 right)
      const pl = s < 0 ? (P.pl || 0) : (P.pr || 0), wave = (P.wv || 0) * 6 * s;
      const hx = s * ((P.hx || 30) - pl * 3), hy = (P.hy || -34) * (0.5 + 0.5 * k) - bob + pl * 9 + wave;
      return [hx, hy, hx + s * (P.tx || 8) - s * pl * 6, hy + (P.ty || 33) + pl * 12];
    };
    // poles first (behind the arms), then the body, then the sleeves + mittens in front
    ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath();
    for (const s of [-1, 1]) { const H = hand(s); ctx.moveTo(H[0], H[1]); ctx.lineTo(H[2], H[3]); }
    ctx.stroke();
    for (const s of [-1, 1]) { const H = hand(s); ctx.beginPath(); ctx.arc(H[2], H[3] - 6, 4, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke(); }  // the little snow baskets
    ctx.save();
    ctx.translate(0, -bob);
    ctx.scale(sq.sx || 1, (sq.sy || 1) * k);
    if (body) ctx.drawImage(body, -A.SKIER.foot[0], -A.SKIER.foot[1], A.SKIER.w, A.SKIER.h);
    ctx.restore();
    for (const s of [-1, 1]) {
      const H = hand(s), sx0 = s * 18;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx0, shY + 4); ctx.lineTo(H[0], H[1]);
      ctx.strokeStyle = INK; ctx.lineWidth = 14; ctx.stroke();
      ctx.strokeStyle = '#ef476f'; ctx.lineWidth = 8; ctx.stroke();
      ctx.beginPath(); ctx.arc(H[0], H[1], 6.5, 0, Math.PI * 2); ctx.fillStyle = '#3a86ff'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    }
    // the ski tips again, in front of the boots (they stick out towards you)
    ctx.save(); ctx.rotate(-lean - ang);
    for (const s of [-1, 1]) {
      ctx.beginPath(); Arcade.draw.rr(ctx, s * 11 - 5, 2, 10, 40, 5);
      ctx.fillStyle = '#ef476f'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s * 11 - 2, 34); ctx.lineTo(s * 11 + 2, 34); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
    }
    ctx.restore();
    ctx.translate(0, -bob - 92 * (1 - k));          // (the hat sits on the crouched head)
    if (g.looks.hat) Arcade.looks.drawHat(ctx, g.looks.hat, 0, -A.SKIER.foot[1] + 6, 34, 0);
    ctx.restore();
  }
  // Fluff: a fluffy ball on little running feet, arms up; hugging = squeezed together with you
  function drawFluff(ctx, g) {
    const f = S.fluff, x = sx(f.x), yy = sy(f.y);
    if (yy < 20) {
      // off the top of the screen: a little arrow says he's coming
      const ax = clamp(x, 40, W - 40);
      const ay = 62 + Math.abs(Math.sin(S.clock * 6)) * 6;           // (just under the numbers at the top)
      ctx.beginPath(); ctx.moveTo(ax - 18, ay); ctx.lineTo(ax, ay + 22); ctx.lineTo(ax + 18, ay); ctx.closePath();
      ctx.fillStyle = '#4cc9f0'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
      return;
    }
    const hug = S.state === 'hug', fin = S.state === 'finish' || S.state === 'done';
    const step = Math.sin(f.run * 2.2);
    Arcade.draw.shadow(ctx, x, yy, 40, { up: f.z, tint: '70,100,160', dark: 0.3, fall: 70 });
    ctx.save(); ctx.translate(x, yy - f.z);
    if (hug) { const k = 1 + Math.sin(S.hug * 9) * 0.04; ctx.scale(k, 1 / k); }
    // feet
    ctx.fillStyle = '#e3f1ff'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 20, -6 + (hug || fin ? 0 : s * step * 5), 14, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    // arms: up and waving while running, round you while hugging
    ctx.lineWidth = 11; ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      const a = hug ? 0.2 : fin ? -1.2 - Math.sin(S.clock * 8 + s) * 0.4 : -1.7 + s * step * 0.3;
      const ex = s * (46 + Math.cos(a) * 26), ey = -60 + Math.sin(a) * 26 * (hug ? -1 : 1);
      ctx.strokeStyle = INK; ctx.lineWidth = 15; ctx.beginPath(); ctx.moveTo(s * 40, -58); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(s * 40, -58); ctx.lineTo(ex, ey); ctx.stroke();
    }
    const im = A.fluffImg(hug ? 'open' : fin || f.puff > 0 ? 'o' : (Math.sin(f.t * 3) > 0.6 ? 'open' : 'smile'));
    const bob = hug || fin ? 0 : Math.abs(step) * 4;
    if (im) ctx.drawImage(im, -60, -112 - bob, 120, 120);
    ctx.restore();
    // a speech bubble when he wakes up
    if (f.hello < 1.6 && !hug) {
      ctx.save(); ctx.globalAlpha = Math.min(1, (1.6 - f.hello) * 3);
      ctx.beginPath(); Arcade.draw.rr(ctx, x + 40, Math.max(6, yy - 150), 150, 46, 18); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
      Arcade.draw.text(ctx, 'Wheee!', x + 115, Math.max(6, yy - 150) + 24, { size: 26, color: '#3a86ff', stroke: false });
      ctx.restore();
    }
  }
  function drawSnowfall(ctx, g) {
    if (Arcade.calm()) return;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const p of S.snow) {
      const yy = (p.y + S.clock * (30 + p.s * 20) - S.cam.y * 0.15) % H, xx = (p.x + Math.sin(S.clock + p.k * 6) * 14 - S.cam.x * 0.3) % W;
      ctx.beginPath(); ctx.arc((xx + W) % W, (yy + H) % H, p.s, 0, Math.PI * 2); ctx.fill();
    }
  }
  // the top: how far down the mountain (you + Fluff on a little track), snowflakes, gates; the banner
  function drawHUD(g, ctx) {
    const D = Arcade.draw, C = S.course;
    // the trip down: a white bar, you (red dot) and Fluff (blue-white puff)
    const bx = 390, bw = 330, by = 28;
    ctx.beginPath(); D.rr(ctx, bx, by - 9, bw, 18, 9); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
    const at = (yy) => bx + clamp(yy / (C.len - 260), 0, 1) * bw;
    const chaseX = at(S.chaseAt);
    ctx.fillStyle = '#bde0fe'; ctx.fillRect(chaseX, by - 6, bx + bw - chaseX - 3, 12);
    D.star(ctx, bx + bw + 16, by, 12, '#ffd166');
    if (S.fluff.on) { ctx.beginPath(); ctx.arc(at(S.fluff.y), by, 11, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#3a86ff'; ctx.stroke(); }
    ctx.beginPath(); ctx.arc(at(S.you.y), by, 10, 0, Math.PI * 2); ctx.fillStyle = '#ef476f'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    // snowflakes (+ gates)
    const fl = A.thingImg('flake');
    const pill = (x, icon, text, key) => {
      ctx.beginPath(); D.rr(ctx, x, 8, 128, 40, 20); ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
      if (icon) ctx.drawImage(icon, x + 6, 10, 36, 36);
      D.text(ctx, text, x + 82, 29, { size: 24 * g.juice.size(key), color: INK, stroke: false });
    };
    pill(100, fl, S.flakes + '/' + C.flakes, 'flakes');
    if (C.gates.length) pill(238, A.thingImg('flagL'), S.gates + '/' + C.gates.length, 'gates');
    // the banner
    const bn = S.banner;
    if (bn) {
      bn.t += 1 / 60;
      if (bn.t > (bn.big ? 2.4 : 1.4)) S.banner = null;
      else {
        const u = Math.min(1, bn.t / 0.3), s = (1 - Math.pow(1 - u, 3)) * (1 + 0.12 * Math.sin(u * Math.PI));
        ctx.save(); ctx.translate(W / 2, bn.big ? 300 : 86); ctx.scale(s, s);   // (above your head; the finish words big in the middle)
        ctx.globalAlpha = bn.t > (bn.big ? 2.0 : 1.1) ? Math.max(0, 1 - (bn.t - (bn.big ? 2.0 : 1.1)) * 3) : 1;
        D.text(ctx, bn.text, 0, 0, { size: bn.small ? 36 : bn.big ? 72 : 44, color: bn.color });
        ctx.restore();
      }
    }
    // a hint at the start: lean left / right (arrows by you) + tap to hop
    if (S.clock < 4.5 && S.place.id === 'bunny' && !g.demo && S.state === 'ski') {
      const x = sx(S.you.x), a = 0.6 + 0.4 * Math.sin(S.clock * 6);
      ctx.save(); ctx.globalAlpha = a * Math.min(1, (4.5 - S.clock));
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(x + s * 60, YOU_Y - 40); ctx.lineTo(x + s * 92, YOU_Y - 56); ctx.lineTo(x + s * 60, YOU_Y - 72); ctx.closePath();
        ctx.fillStyle = '#ffd166'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
      }
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------
  // "Show me": a little zig-zag, then a hop
  // ---------------------------------------------------------------
  function demoThink(g, hand, t) {
    if (hand.busy()) return;
    if (t < 0.4) return;
    if (g.oneThumb) { if (t > 1.5 && t < 2) hand.key('Space', 0.15); return; }
    const step = Math.floor((t - 0.4) / 1.3);
    if (step === 0) hand.key('ArrowLeft', 0.7);
    else if (step === 1) hand.key('ArrowRight', 0.9);
    else if (step === 2) hand.key('Space', 0.15);
    else if (step === 3) hand.key('ArrowLeft', 0.5);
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
  const at = (svgText, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${A.strip(svgText)}</g>`;
  const SLOPE = `<rect width="80" height="80" rx="10" fill="#f6fbff"/>`;
  const hopIcon = `<svg viewBox="0 0 48 48"><path d="M10 38 Q24 4 38 38" fill="none" stroke="#2b2b2b" stroke-width="4" stroke-dasharray="3 6" stroke-linecap="round"/><path d="M16 40 L32 40" stroke="#ef476f" stroke-width="6" stroke-linecap="round"/><path d="M18 14 L24 6 L30 14" fill="none" stroke="#2b2b2b" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const HOP = { id: 'Space', icon: hopIcon, label: 'Hop', main: true, color: '#4cc9f0', say: 'Hop' };

  Arcade.start({
    id: 'ski',
    title: 'Snowy Slopes',
    looks: { kinds: ['hat', 'trail'] },        // (the Star Road: a hat on your beanie, a trail behind your skis)
    trophies: [
      { id: 'finish', name: 'Down the mountain', how: 'Reach the finish' },
      { id: 'fluff', name: 'Hello, Fluff!', how: 'Meet Fluff the snow buddy' },
      { id: 'fast', name: 'Faster than Fluff', how: 'Beat Fluff to the finish' },
      { id: 'hug', name: 'Snowy hug', how: 'Get a hug from Fluff' },
      { id: 'spin', name: 'Spin!', how: 'Fly off a ramp and tap to spin' },
      { id: 'gates', name: 'Flag star', how: 'Ski through 10 flag gates in one run' },
      { id: 'clean', name: 'No tumbles', how: 'Reach the finish without a tumble' },
      { id: 'peak', name: 'Top of the world', how: 'Ski down Big Mountain' },
      { id: 'hundred', name: 'Snowflake collector', how: 'Pick up 100 snowflakes' },
      { id: 'double', name: 'Double spin', how: 'Two spins in one jump', secret: true },
    ],
    logo: Arcade.logo({ badge: Arcade.badges.ski, title: 'Snowy', title2: 'Slopes', colors: ['#ffffff', '#4cc9f0'], bg: '#9bd0ff' }),
    view: { w: W, h: H },
    background: '#1d3a6b',
    littleSpeed: 0.85,
    // a swooshing, sledding tune: the hook slides down and hops back up, like skiing a zig-zag
    music: { tempo: 132, root: 62, scale: 'major', prog: [[1, 4, 5, 1], [6, 4, 1, 5], [4, 5, 6, 5]], drums: 'disco', bass: 'octaves', lead: 'bell', harmony: 'flute', pad: true, arp: true, bells: true, seed: 7151,
      tune: { A: '8/2 7 5 3 1/4 3/4 | 8/2 6 4 6 8/4 6/4 | 9/2 7 5 7 9/4 5/4 | 8/2 5 3 5 8/8',
              B: '10/4 8/2 10 13/4 10/4 | 8/4 6/2 8 11/4 8/4 | 8/4 5/2 8 10/4 8/4 | 7/4 9/4 12/8',
              C: '6/8 4/8 | 7/8 5/8 | 8/8 6/8 | 7/4 9 12/8' } },
    menuMusic: { tempo: 100, root: 65, scale: 'major', prog: [[1, 6, 4, 5], [4, 1, 5, 1], [6, 4, 5, 5]], drums: 'soft', bass: 'whole', lead: 'bell', harmony: 'choir', pad: true, arp: true, bells: true, seed: 7152,
      tune: { A: '5/4 3 1/8 | 6/4 3 1/8 | 4/4 6 8/8 | 7/4 5 2/8',
              B: '8/4 6 4/8 | 8/4 5 3/8 | 7/4 5 2/8 | 8/12 r/4',
              C: '6/4 8 10/8 | 4/4 6 8/8 | 5/4 7 9/8 | 7/4 5 2/8' } },
    levelsTitle: 'Pick a hill',
    // Bunny Hill + Pine Woods are Easy, Flag Run Normal, Big Mountain a Challenge (little kids: always Easy)
    levelDifficulty: (lv) => ({ bunny: 'easy', woods: 'easy', flags: 'normal', peak: 'challenge' })[lv.id] || 'normal',
    showMe: { secs: 7, think: demoThink },
    buttons: {
      left: [{ id: 'ArrowLeft', icon: Arcade.icons.left, label: 'Left' }, { id: 'ArrowRight', icon: Arcade.icons.right, label: 'Right' }],
      right: [{ id: 'ArrowDown', icon: Arcade.icons.down, label: 'Fast', say: 'Go fast' }, HOP],
    },
    oneThumb: {
      buttons: { right: [HOP] },
      stack: ['right'],
      howTo: [
        { pic: Sv(SLOPE + at(A.skierSVG(), 20, 18, 0.42) + at(A.thingSVG('flake'), 52, 50, 0.4)), text: 'You ski by yourself' },
        { pic: Sv(SLOPE + at(A.thingSVG('rock'), 22, 54, 0.45) + `<path d="M18 50 Q40 10 62 50" fill="none" ${CI} stroke-dasharray="3 6"/>` + `<circle cx="40" cy="22" r="8" fill="#4cc9f0" ${CI}/>`), text: 'Press to hop!' },
      ],
    },
    howTo: [
      { pic: Sv(SLOPE + at(A.skierSVG(), 20, 14, 0.42) + `<path d="M14 68 L4 62 L14 56 M66 68 L76 62 L66 56" fill="none" ${CI}/>`), text: 'Lean left + right', keys: 'Left + Right' },
      { pic: Sv(SLOPE + at(A.thingSVG('tree'), 8, 6, 0.42) + at(A.thingSVG('rock'), 46, 40, 0.4) + `<path d="M40 76 Q34 50 40 30 Q44 18 40 6" fill="none" stroke="#9bb7dd" stroke-width="4" stroke-dasharray="4 5"/>`), text: 'Ski around things', keys: 'or tap to hop' },
      { pic: Sv(SLOPE + at(A.thingSVG('flake'), 8, 10, 0.5) + at(A.thingSVG('flake'), 44, 32, 0.5) + at(A.thingSVG('flagL'), 8, 42, 0.36) + at(A.thingSVG('flagR'), 58, 42, 0.36)), text: 'Snowflakes + flags!' },
      { pic: Sv(SLOPE + at(A.fluffSVG('open'), 2, 18, 0.4) + at(A.skierSVG(), 44, 26, 0.36)), text: 'Fluff wants a hug!', keys: 'Race him down' },
    ],
    controlsSteps: 2,
    levels,
    canvasMenus: true,
    setup,
    update,
    draw: render,
  });

  // ---- test hooks ----
  window.__skiState = () => S && ({
    place: S.place.id, mode: S.md, state: S.state, clock: S.clock, film: { on: filmOn, name: S.film.name }, endFilm: endOn, len: S.course.len,
    you: { x: S.you.x, y: S.you.y, z: S.you.z, h: S.you.h, v: S.you.v, air: S.you.air, fall: S.you.fall, spinT: S.you.spinT },
    flakes: S.flakes, allFlakes: S.course.flakes, gates: S.gates, allGates: S.course.gates.length, spins: S.spins, falls: S.falls, hops: S.hops,
    fluff: { on: S.fluff.on, x: S.fluff.x, y: S.fluff.y, puff: S.fluff.puff, puffs: S.fluff.puffs, ease: gateEase() }, chaseAt: S.chaseAt, tagged: S.tagged, finished: S.finished, done: S.done,
    things: S.course.things.length, tracks: S.tracks.length, sprays, rushes, rushing: G.juice.info().rushing, glints, tiles: Object.keys(tiles),
    scene: Object.assign({ wind: S.wind.k, gusts: S.wind.gusts, strips: Object.keys(banks) }, scene),
    skier: S.you.anim ? Object.assign({ shotsSeen: Object.assign({}, skierShots) }, S.you.anim.info ? S.you.anim.info() : { now: S.you.anim.now }, { pose: Object.assign({}, S.you.pose) }) : null,
  });
  window.__skiTest = {
    // run the rules for a while at once (no drawing)
    step: (sec) => { for (let i = 0; i < Math.round(sec * 120) && S.state !== 'done'; i++) update(G, 1 / 120); return S.state; },
    // jump ahead down the slope (the camera + Fluff's wake-up follow)
    goTo: (y, x) => { S.you.y = y; if (x != null) S.you.x = x; S.tracks = []; moveCamera(1); return true; },
    things: (kind) => S.course.things.filter(t => !kind || t.kind === kind).map(t => ({ kind: t.kind, x: t.x, y: t.y, edge: !!t.edge, air: !!t.air })),
    gates: () => S.course.gates.map(g => ({ x: g.x, y: g.y, w: g.w, passed: g.passed })),
    jump: (big) => jump(G, big), danger: () => danger(S.you.x, S.you.y, S.you.h), screen: (x, y) => ({ x: sx(x), y: sy(y) }),
    clear: () => { S.course.things = S.course.things.filter(t => t.edge || t.kind === 'flake' || t.kind === 'flagL' || t.kind === 'flagR'); },
    makeCourse: (id, md) => { const c = makeCourse(A.PLACES.find(p => p.id === id), md); return { n: c.things.length, flakes: c.flakes, gates: c.gates.length }; },
    // start a gust now (dir -1 / 1); the lift is at LIFT_X
    gust: (dir) => { const w = S.wind; w.len = w.left = 2.6; w.dir = dir || 1; w.gusts++; return true; },
    YOU_Y, HALF, LIFT_X,
  };
})();
