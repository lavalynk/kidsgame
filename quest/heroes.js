// =====================================================================
// Potion Quest - the three heroes: how they look and how they MOVE (Dec 16, 2026, Keith: "better graphics
// and controls", like a classic side-walking brawler). Loaded before art.js.
//
// A hero is a little skeleton, drawn fresh every frame (so hats and looks always work):
//   hips -> tummy -> head, two arms (shoulder, elbow, hand) and two legs (hip, knee, foot).
// A "pose" is only a list of numbers:
//   bob (hips lower = +)   hx (hips forward)   lean (body tilts forward)   hd (head tilts)
//   f1x f1y f1r / f2x f2y f2r   the front / back FOOT: where it is (0, 0 = under the body; up = -) and its tilt.
//                               The knees are worked out from that (legs()), so a foot on the ground stays put.
//   a1 e1 / a2 e2   the front / back arm: shoulder and elbow angles (0 = hanging down, 1.57 = straight ahead, 3.14 = up)
//   w               which way the sword / staff / wand points (same angles)
//   spin            0..1 = once round (a twirl)      ext = how far the front hand reaches out
// CLIPS are things a hero does over and over, SHOTS are one-time moves (p = 0..1 through it). arcade/motion.js
// blends from one to the next. tools/preview_quest.py shows every pose.
// =====================================================================
window.QuestHeroes = (function () {
  'use strict';
  const { draw } = Arcade, TAU = Math.PI * 2, INK = '#2b2b2b';
  const { sin, cos, max, min, abs, PI } = Math;

  // ---------------------------------------------------------------
  // The poses
  // ---------------------------------------------------------------
  // K(p, [when, value], [when, value]...) = the value at time p, gliding smoothly from key to key
  function K(p, ...keys) {
    if (p <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (p <= keys[i][0]) { const [t0, a] = keys[i - 1], [t1, b] = keys[i], q = (p - t0) / (t1 - t0); return a + (b - a) * q * q * (3 - 2 * q); }
    return keys[keys.length - 1][1];
  }
  const STAND = { bob: 2, hx: 0, lean: 0.07, hd: 0, f1x: 13, f1y: 0, f1r: 0, f2x: -13, f2y: 0, f2r: 0, a1: 0.55, e1: 0.85, a2: 0.35, e2: 1.15, w: 2.15, spin: 0, ext: 0 };
  const P = (o) => Object.assign({}, STAND, o);
  const CLIPS = {
    // on their toes, ready to go
    idle: (t) => { const b = sin(t * 4.2); return P({ bob: 3 + b * 1.7, a1: 0.55 + b * 0.06, e1: 0.85 - b * 0.08, a2: 0.35 - b * 0.07, w: 2.15 + b * 0.07, hd: b * 0.02, lean: 0.07 + b * 0.015 }); },
    // running: each foot slides back on the ground, then swings forward through the air. s.ph = the step clock
    run: (t, s) => {
      const c = cos(s.ph), q = sin(s.ph);
      return P({ bob: 4 - abs(q) * 5, hx: 2, lean: 0.24, hd: -0.12,
        f1x: 3 + c * 23, f1y: -max(0, -q) * 15, f1r: q < 0 ? 0.5 * -q : c > 0.4 ? -0.35 : 0,
        f2x: 3 - c * 23, f2y: -max(0, q) * 15, f2r: q > 0 ? 0.5 * q : c < -0.4 ? -0.35 : 0,
        a1: 0.45 - c * 0.55, e1: 1.15, a2: 0.1 + c * 0.95, e2: 1.35, w: 2.35 - c * 0.2 });
    },
    jump: () => P({ bob: -3, lean: 0.14, hd: -0.12, f1x: 14, f1y: -19, f1r: 0.3, f2x: -10, f2y: -5, f2r: 0.8, a1: 2.0, e1: 0.45, a2: -0.9, e2: 0.7, w: 2.9 }),
    fall: (t) => P({ bob: -2, lean: 0.04, hd: 0.08, f1x: 15, f1y: -7, f1r: -0.2, f2x: -14, f2y: -12, f2r: 0.5, a1: 1.8 + sin(t * 20) * 0.08, e1: 0.4, a2: -1.5 + sin(t * 20) * 0.1, e2: -0.3, w: 2.7 }),
    // both arms up: the magic comes
    cast: (t) => P({ bob: -2 + sin(t * 9) * 1.5, lean: -0.1, hd: -0.2, f1x: 16, f2x: -16, a1: 2.5, e1: 0.4, a2: 2.4, e2: 0.4, w: 3.1 + sin(t * 12) * 0.12 }),
    cheer: (t) => { const j = abs(sin(t * 6.5)); return P({ bob: -j * 5, lean: -0.05, hd: -0.12, f1x: 12 + j * 4, f1y: -j * 13, f1r: j * 0.3, f2x: -12 - j * 4, f2y: -j * 13, f2r: j * 0.3, a1: 2.6 + sin(t * 13) * 0.15, e1: 0.25, a2: 2.5, e2: 0.5, w: 3.1 + sin(t * 13) * 0.2 }); },
    // holding the attack button (Dec 17): crouched, the sword / staff up behind, shaking with power
    charge: (t) => P({ bob: 8 + sin(t * 40) * 0.8, hx: -3, lean: 0.26, hd: -0.12, f1x: 22, f2x: -19, f2r: 0.3, a1: 2.6, e1: 0.4, w: 3.7 + sin(t * 30) * 0.05, a2: 0.9, e2: 0.8 }),
    // the Ranger's bow, drawn back (Dec 17): front arm straight out, back hand pulls the string to the chin
    aim: (t) => P({ bob: 4, hx: -2, lean: 0.05, hd: -0.06, f1x: 19, f2x: -16, f2r: 0.2, a1: 1.52, e1: 0.04, w: 1.57, a2: 1.45, e2: -2.95 + sin(t * 30) * 0.03 }),
    // out of hearts: sits down for a nap
    nap: (t) => P({ bob: 21 + sin(t * 2) * 0.8, hx: -4, lean: 0.12, hd: 0.36 + sin(t * 2) * 0.04, f1x: 27, f1r: -0.5, f2x: 19, f2r: -0.5, a1: 0.4, e1: 0.9, a2: 0.2, e2: 1.2, w: 1.75 }),
  };
  // ---- the swings ---- every one: a very short wind-up (so the button feels quick), a fast swing, a slow follow-through
  const chop = (p) => P({ bob: K(p, [0, 1], [0.12, -3], [0.36, 9], [1, 3]), hx: K(p, [0, 0], [0.36, 9], [1, 0]), lean: K(p, [0, 0], [0.12, -0.2], [0.36, 0.42], [1, 0.1]), hd: K(p, [0, 0], [0.36, -0.2], [1, 0]),
    f1x: K(p, [0, 13], [0.3, 27], [0.75, 27], [1, 14]), f1y: K(p, [0, 0], [0.16, -7], [0.3, 0]), f2x: -16, f2r: 0.25, a1: K(p, [0, 1.6], [0.12, 2.9], [0.36, 1.15], [1, 0.7]), e1: K(p, [0, 0.6], [0.12, 0.8], [0.36, 0.1], [1, 0.8]),
    w: K(p, [0, 2.6], [0.12, 3.95], [0.36, 1.0], [0.6, 0.75], [1, 1.9]), a2: K(p, [0, 0.3], [0.36, -0.8], [1, 0.3]), e2: 1 });
  const upcut = (p) => P({ bob: K(p, [0, 6], [0.12, 9], [0.38, -2], [1, 3]), hx: K(p, [0, 3], [0.38, 8], [1, 0]), lean: K(p, [0, 0.35], [0.12, 0.4], [0.38, -0.14], [1, 0.05]), hd: K(p, [0, -0.1], [0.38, 0.05], [1, 0]),
    f1x: 24, f2x: K(p, [0, -18], [0.4, -8], [1, -13]), f2r: K(p, [0, 0.2], [0.38, 0.6], [1, 0]), a1: K(p, [0, 0.4], [0.12, -0.35], [0.38, 2.1], [1, 0.8]), e1: K(p, [0, 0.5], [0.38, 0.15], [1, 0.8]),
    w: K(p, [0, 0.9], [0.12, -0.35], [0.38, 2.6], [0.6, 3.0], [1, 2.2]), a2: K(p, [0, 0.3], [0.38, -1.1], [1, 0.3]), e2: 0.9 });
  // the big one: a twirl, then BAM
  const twirl = (p) => P({ bob: K(p, [0, 6], [0.25, -9], [0.55, 11], [1, 3]), hx: K(p, [0, 0], [0.55, 12], [1, 0]), lean: K(p, [0, 0.2], [0.3, -0.1], [0.55, 0.46], [1, 0.08]), hd: K(p, [0, 0], [0.55, -0.25], [1, 0]),
    f1x: K(p, [0, 12], [0.25, 10], [0.55, 31], [0.8, 30], [1, 13]), f1y: K(p, [0, 0], [0.25, -14], [0.5, 0]), f2x: K(p, [0, -12], [0.25, -6], [0.55, -19], [1, -13]), f2y: K(p, [0, 0], [0.25, -8], [0.5, 0]), f2r: 0.3,
    spin: K(p, [0, 0], [0.42, 1]), a1: K(p, [0, 1.2], [0.3, 1.7], [0.42, 2.9], [0.56, 1.2], [1, 0.7]), e1: K(p, [0, 0.3], [0.56, 0.05], [1, 0.8]),
    w: K(p, [0, 1.6], [0.3, 1.8], [0.42, 3.8], [0.56, 1.05], [0.8, 0.8], [1, 1.9]), a2: K(p, [0, -0.9], [0.55, -1.2], [1, 0.3]), e2: 0.3 });
  const jab = (p) => P({ bob: K(p, [0, 4], [0.3, 8], [1, 3]), hx: K(p, [0, -3], [0.14, -6], [0.34, 10], [1, 0]), lean: K(p, [0, 0], [0.14, -0.12], [0.34, 0.34], [1, 0.07]), hd: K(p, [0, 0], [0.34, -0.2], [1, 0]),
    f1x: K(p, [0, 13], [0.3, 27], [0.7, 27], [1, 13]), f2x: -17, f2r: 0.3, a1: K(p, [0, 0.4], [0.14, -0.3], [0.34, 1.35], [1, 0.6]), e1: K(p, [0, 1.2], [0.14, 1.8], [0.34, 0.15], [1, 0.85]),
    ext: K(p, [0, 0], [0.14, -14], [0.34, 16], [1, 0]), w: K(p, [0, 1.8], [0.14, 1.57], [0.7, 1.57], [1, 2.15]), a2: K(p, [0, 0.8], [0.34, -0.7], [1, 0.35]), e2: 0.9 });
  const push = (p) => P({ bob: K(p, [0, 2], [0.2, 7], [0.42, 1], [1, 3]), hx: K(p, [0, 0], [0.2, -7], [0.42, 9], [1, 0]), lean: K(p, [0, 0], [0.2, -0.28], [0.42, 0.34], [1, 0.07]), hd: K(p, [0, 0], [0.42, -0.2], [1, 0]),
    f1x: K(p, [0, 13], [0.4, 26], [0.8, 26], [1, 13]), f2x: -18, f2r: 0.25, a1: K(p, [0, 1], [0.2, 0.1], [0.42, 1.62], [0.8, 1.6], [1, 0.6]), e1: K(p, [0, 0.8], [0.2, 2], [0.42, 0], [1, 0.8]),
    a2: K(p, [0, 0.8], [0.2, -0.2], [0.42, 1.45], [0.8, 1.4], [1, 0.35]), e2: K(p, [0, 1], [0.2, 2], [0.42, 0.1], [1, 1.1]), w: K(p, [0, 2], [0.2, 2.9], [0.42, 1.57], [0.8, 1.57], [1, 2.1]) });
  // the flying kick
  const kick = (p) => P({ bob: -4, hx: -3, lean: K(p, [0, 0.1], [0.2, -0.5], [0.75, -0.42], [1, 0]), hd: K(p, [0, 0], [0.2, 0.34], [1, 0.05]), f1x: K(p, [0, 12], [0.2, 36], [0.75, 35], [1, 14]), f1y: K(p, [0, -18], [0.2, -22], [1, -8]), f1r: -1.1,
    f2x: K(p, [0, -10], [0.2, 2], [1, -12]), f2y: K(p, [0, -6], [0.2, -22], [1, -10]), f2r: 0.9, a1: 2.1, e1: 0.5, a2: -1.2, e2: 0.6, w: 3.2 });
  const SHOTS = {
    chop: { secs: 0.3, in: 0.02, out: 0.12, pose: chop }, upcut: { secs: 0.3, in: 0.03, out: 0.12, pose: upcut }, twirl: { secs: 0.36, in: 0.02, out: 0.14, pose: twirl },
    jab: { secs: 0.26, in: 0.02, out: 0.1, pose: jab }, push: { secs: 0.42, in: 0.02, out: 0.14, pose: push }, kick: { secs: 0.56, in: 0.05, out: 0.1, pose: kick },
    // the Ranger lets an arrow go: the back hand springs open
    shoot: { secs: 0.3, in: 0.02, out: 0.12, pose: (p) => P({ bob: 4, hx: K(p, [0, -2], [0.2, -6], [1, 0]), lean: K(p, [0, 0.05], [0.2, -0.1], [1, 0.05]), hd: -0.06, f1x: 19, f2x: -16, f2r: 0.2,
      a1: 1.52, e1: 0.04, w: 1.57, a2: K(p, [0, 1.45], [0.2, 0.7], [1, 0.4]), e2: K(p, [0, -2.95], [0.2, 0.4], [1, 1.0]) }) },
    hurt: { secs: 0.42, in: 0.03, out: 0.2, pose: (p) => P({ bob: 4, hx: -8, lean: -0.42 * (1 - p * 0.6), hd: -0.3, f1x: 17, f1y: -5 * (1 - p), f2x: -18, a1: 1.5, e1: 0.5, a2: 1.0, e2: 0.5, w: 2.6 }) },
    land: { secs: 0.2, in: 0.02, out: 0.12, pose: (p) => P({ bob: 12 * (1 - p), lean: 0.2, f1x: 16, f2x: -16, a1: 0.9, a2: -0.2, w: 1.9 }) },
    // standing still for a while: a look round, a wave, a stretch
    look: { secs: 1.5, pose: (p, t) => P({ bob: 2 + sin(t * 4) * 1.2, hd: sin(p * TAU) * 0.22, lean: 0.02, a2: 0.2 }) },
    wave: { secs: 1.5, pose: (p, t) => P({ bob: 2 + sin(t * 6) * 1.4, hd: -0.1, a2: 2.6, e2: 0.35 + sin(t * 15) * 0.4 }) },
    twiddle: { secs: 1.2, pose: (p) => P({ a1: 1.15, e1: 0.5, w: 2.15 + TAU * p * p * (3 - 2 * p), hd: 0.06 }) },
  };
  // which move is hit number 1, 2, 3 of a combo
  const COMBO = { knight: ['chop', 'upcut', 'twirl'], ranger: ['jab', 'upcut', 'twirl'], wizard: ['jab', 'upcut', 'push'] };
  const animator = (seed) => new Arcade.motion.Animator({ clips: CLIPS, shots: SHOTS, idle: ['look', 'wave', 'twiddle'], blend: 0.09, seed, start: 'idle' });

  // ---------------------------------------------------------------
  // Drawing helpers
  // ---------------------------------------------------------------
  function ink(ctx, w = 4) { ctx.lineWidth = w; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
  function blob(ctx, fill, w = 4) { ctx.fillStyle = fill; ctx.fill(); ink(ctx, w); }
  function paint(ctx, fill) { ctx.fillStyle = fill; ctx.fill(); }
  // an arm or a leg: one thick line with a dark edge, and a lighter streak on the sunny side
  function limb(ctx, x0, y0, x1, y1, x2, y2, w, color, lite) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.strokeStyle = INK; ctx.lineWidth = w + 7; ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
    if (lite) { ctx.beginPath(); ctx.moveTo(x0 + 1, y0 - 2); ctx.lineTo(x1 + 1.5, y1 - 2.5); ctx.strokeStyle = lite; ctx.lineWidth = w * 0.28; ctx.stroke(); }
  }
  const reach = (x, y, a, len) => [x + sin(a) * len, y + cos(a) * len];
  // where the knee goes so that a leg of two parts (len each) joins the hip to the foot
  function knee(hx, hy, fx, fy, len) {
    const dx = fx - hx, dy = fy - hy, d = min(len * 2 - 0.1, Math.hypot(dx, dy)), b = Math.atan2(dy, dx) - Math.acos(d / (2 * len));
    return [hx + cos(b) * len, hy + sin(b) * len];
  }

  const LOOK = {
    knight: { body: '#4c8dff', dark: '#2f6fe0', lite: '#8ab8ff', trim: '#ffd166', skin: '#ffd6a5', cheek: '#f7a08a', legs: '#3a5a9c', legs2: '#2c4579', boot: '#a5622d', boot2: '#7d471c', hair: '#8d5524', sleeve: '#d5dfe8', sleeve2: '#a9b8c6', glove: '#8d5524' },
    ranger: { body: '#3fae5a', dark: '#2c8a44', lite: '#7bd68f', trim: '#a47148', skin: '#f2c9a0', cheek: '#f09a7c', legs: '#c39a66', legs2: '#97743f', boot: '#7d4f2a', boot2: '#5a361a', hair: '#e8742c', sleeve: '#54c470', sleeve2: '#2c8a44', glove: '#a47148' },
    wizard: { body: '#9b5de5', dark: '#7340bd', lite: '#c59bff', trim: '#ffd166', skin: '#ffe0bd', cheek: '#f7a6b4', legs: '#5a3b9c', legs2: '#43297c', boot: '#ff9f43', boot2: '#d97a1f', hair: '#fff3d6', sleeve: '#b07cf0', sleeve2: '#7340bd', glove: '#ffe0bd' },
  };
  function boot(ctx, x, y, r, L, far) {
    ctx.save(); ctx.translate(x, y - 4); ctx.rotate(r || 0);
    ctx.beginPath(); ctx.moveTo(-8, -11); ctx.lineTo(6, -11); ctx.quadraticCurveTo(7, -5, 14, -4); ctx.quadraticCurveTo(19, -2, 17, 4); ctx.lineTo(-9, 4); ctx.closePath(); blob(ctx, far ? L.boot2 : L.boot, 3.5);
    ctx.beginPath(); ctx.roundRect(-10, -15, 18, 7, 3.5); blob(ctx, far ? L.boot2 : L.trim, 3);
    ctx.restore();
  }

  // the pose for a hero that nobody animates (menus, "Pick your hero", pictures): from the simple old options
  function stillPose(kind, t, o) {
    if (o.bonk >= 0) return SHOTS[COMBO[kind][o.combo || 0]].pose(o.bonk);
    return CLIPS[o.cheer ? 'cheer' : o.magic ? 'cast' : o.walk ? 'run' : 'idle'](t, { ph: (o.walk || 0) * 13 });
  }

  // ---------------------------------------------------------------
  // Draw one. (x, y) = the spot on the ground. o = { face 1 / -1, pose, z (how high he jumps), hurt (blinking),
  //   mood ('happy' 'brave' 'oops' 'nap' 'cheer'), blink 0..1, lookX, cape (how it trails, -1..1), hat }
  // ---------------------------------------------------------------
  function hero(ctx, kind, x, y, t, o = {}) {
    const L = LOOK[kind], p = o.pose || stillPose(kind, t, o), z = o.z || 0;
    // the shadow stays on the ground and gets smaller while he's in the air
    const sk = 1 - min(0.5, z / 260);
    ctx.fillStyle = `rgba(20,16,50,${0.26 * sk})`; ctx.beginPath(); ctx.ellipse(x, y + 2, 33 * sk, 9 * sk, 0, 0, TAU); ctx.fill();
    if (o.hurt && Math.floor(t * 14) % 2) return;                 // blinking after a bump
    const mood = o.mood || (o.hurt ? 'oops' : o.cheer ? 'cheer' : o.bonk >= 0 ? 'brave' : 'happy');
    ctx.save(); ctx.translate(x, y - z);
    const turn = cos((p.spin || 0) * TAU);                        // a twirl = squeezed thin, turned over, and back
    ctx.scale((o.face || 1) * (abs(turn) < 0.16 ? 0.16 * (turn < 0 ? -1 : 1) : turn), 1);

    const hipX = p.hx, hipY = -35 + p.bob, lean = p.lean;
    const neck = [hipX + sin(lean) * 32, hipY - cos(lean) * 32];
    const body = () => { ctx.translate(hipX, hipY); ctx.rotate(lean); };        // (inside: 0,0 = the hips, up = -)
    const sho = (dx, up) => [hipX + sin(lean) * up + cos(lean) * dx, hipY - cos(lean) * up + sin(lean) * dx];
    const wave = sin(t * 7) * 3, trail = (o.cape || 0) * 22;

    // ---- behind him: cape / quiver / the tail of the robe ----
    const [cx, cy] = sho(-6, 30);
    if (kind === 'knight') {
      ctx.beginPath(); ctx.moveTo(cx + 8, cy - 2); ctx.quadraticCurveTo(cx - 16 - trail * 0.6, cy + 10, cx - 20 - trail * 1.5 + wave, cy + 44 - abs(trail) * 0.7);
      ctx.quadraticCurveTo(cx - 12 - trail, cy + 40 - abs(trail) * 0.4 - wave, cx - 2 - trail * 0.9, cy + 48 - abs(trail) * 0.8 + wave * 0.5); ctx.lineTo(cx + 8, cy + 22); ctx.closePath(); blob(ctx, '#ef476f');
      ctx.beginPath(); ctx.moveTo(cx - 3, cy + 6); ctx.quadraticCurveTo(cx - 12 - trail * 0.6, cy + 18, cx - 11 - trail * 1.1 + wave * 0.6, cy + 38 - abs(trail) * 0.5); ctx.strokeStyle = '#b92c50'; ctx.lineWidth = 4; ctx.stroke();
    } else if (kind === 'ranger') {
      ctx.save(); ctx.translate(cx - 5, cy + 12); ctx.rotate(lean - 0.45);
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-5 + i * 5, -14); ctx.lineTo(-5 + i * 5, -27); ink(ctx, 2.5); ctx.beginPath(); ctx.ellipse(-5 + i * 5, -29, 3.2, 5.5, 0, 0, TAU); blob(ctx, ['#ef476f', '#fff', '#ffd166'][i], 2.2); }
      ctx.beginPath(); ctx.roundRect(-9, -17, 18, 33, 5); blob(ctx, '#a47148', 3.5); ctx.beginPath(); ctx.rect(-8, -10, 16, 5); paint(ctx, '#ffd166');
      if (o.tool !== 'bow') { ctx.rotate(0.9); ctx.beginPath(); ctx.moveTo(-34, -6); ctx.quadraticCurveTo(0, -26, 34, -6); ink(ctx, 9); ctx.strokeStyle = '#b98147'; ctx.lineWidth = 4.5; ctx.stroke(); ctx.beginPath(); ctx.moveTo(-34, -6); ctx.lineTo(34, -6); ctx.strokeStyle = '#fff8e6'; ctx.lineWidth = 1.6; ctx.stroke(); }    // the bow on her back (Dec 17)
      ctx.restore();
      for (const k of [0, 1]) {                                                           // the two ends of the scarf fly behind her
        ctx.beginPath(); ctx.moveTo(cx + 4, cy - 1); ctx.quadraticCurveTo(cx - 14 - trail * 0.7, cy - 2 + k * 8 + wave, cx - 24 - trail * 1.3, cy + 6 + k * 11 - abs(trail) * 0.4 - wave); ctx.lineTo(cx - 18 - trail * 1.2, cy + 14 + k * 11 - abs(trail) * 0.4 - wave); ctx.quadraticCurveTo(cx - 8, cy + 8, cx + 4, cy + 7); ctx.closePath(); blob(ctx, k ? '#ef476f' : '#c9304f', 3);
      }
    } else {
      ctx.beginPath(); ctx.moveTo(cx + 4, cy + 4); ctx.quadraticCurveTo(cx - 12 - trail * 0.5, cy + 24, cx - 16 - trail + wave, cy + 50 - abs(trail) * 0.5); ctx.lineTo(cx + 12, cy + 46); ctx.closePath(); blob(ctx, L.dark);
    }

    // ---- back arm (with the knight's shield) ----
    const bs = sho(-11, 22), be = reach(bs[0], bs[1], p.a2, 15), bh = reach(be[0], be[1], p.a2 + p.e2, 14);
    limb(ctx, bs[0], bs[1], be[0], be[1], bh[0], bh[1], 8.5, L.sleeve2);
    draw.circle(ctx, bh[0], bh[1], 6.2, kind === 'knight' ? '#6e421b' : L.skin, 3.2);
    // ---- legs: far one first ----
    const legs = [[p.f2x, p.f2y, p.f2r, -6, 1], [p.f1x, p.f1y, p.f1r, 6, 0]];
    for (const [fx, fy, fr, off, far] of legs) {
      const hx = hipX + off, fy2 = fy - 8, k = knee(hx, hipY, fx, fy2, 17);
      limb(ctx, hx, hipY, k[0], k[1], fx, fy2, 10, far ? L.legs2 : L.legs, far ? null : 'rgba(255,255,255,0.22)');
      boot(ctx, fx, fy, fr, L, far);
    }
    if (kind === 'knight') {
      ctx.save(); ctx.translate(bh[0] + 1, bh[1]); ctx.rotate(p.a2 * 0.3);
      draw.circle(ctx, 0, 0, 17.5, '#ef476f', 4); draw.circle(ctx, 0, 0, 12, '#fff', 2.5); draw.star(ctx, 0, 0, 7.5, '#ffd166', 2);
      ctx.beginPath(); ctx.arc(0, 0, 14.6, PI * 1.05, PI * 1.5); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.restore();
    }

    // ---- the body ----
    ctx.save(); body();
    ctx.beginPath();
    if (kind === 'wizard') { ctx.moveTo(-13, -33); ctx.quadraticCurveTo(0, -38, 13, -33); ctx.quadraticCurveTo(16, -12, 23, 17); ctx.quadraticCurveTo(0, 24, -23, 17); ctx.quadraticCurveTo(-16, -12, -13, -33); }
    else { ctx.moveTo(-16, -30); ctx.quadraticCurveTo(0, -38, 16, -30); ctx.lineTo(14, -4); ctx.lineTo(18, 10); ctx.quadraticCurveTo(0, 16, -18, 10); ctx.lineTo(-14, -4); }
    ctx.closePath(); blob(ctx, L.body);
    ctx.save(); ctx.clip();                                        // light from the front, shade at the back
    ctx.fillStyle = L.dark; ctx.beginPath(); ctx.moveTo(-26, -40); ctx.lineTo(-5, -40); ctx.quadraticCurveTo(-12, -10, -6, 26); ctx.lineTo(-30, 26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = L.lite; ctx.beginPath(); ctx.ellipse(11, -24, 4, 10, 0.2, 0, TAU); ctx.fill();
    if (kind === 'wizard') {
      ctx.strokeStyle = L.trim; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-26, 14); ctx.quadraticCurveTo(0, 22, 26, 14); ctx.stroke();
      for (const [q, r, s] of [[-8, 2, 4.5], [9, 6, 3.6], [2, -8, 3]]) draw.star(ctx, q, r, s, '#ffd166', 0);
    } else if (kind === 'ranger') {
      ctx.strokeStyle = L.trim; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-17, -30); ctx.lineTo(16, -4); ctx.stroke();
      ctx.fillStyle = L.dark; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-18 + i * 10, 15); ctx.lineTo(-13 + i * 10, 6); ctx.lineTo(-8 + i * 10, 15); ctx.fill(); }
    } else { ctx.strokeStyle = L.trim; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-20, 9); ctx.quadraticCurveTo(0, 15, 20, 9); ctx.stroke(); }
    ctx.restore();
    if (kind === 'knight') {          // a shiny chest plate
      ctx.beginPath(); ctx.moveTo(-12, -32); ctx.quadraticCurveTo(0, -37, 13, -32); ctx.lineTo(12, -15); ctx.quadraticCurveTo(1, -7, -11, -15); ctx.closePath(); blob(ctx, '#dfe9f2', 3.2);
      ctx.beginPath(); ctx.moveTo(-11, -30); ctx.lineTo(-4, -32); ctx.lineTo(-5, -12); ctx.lineTo(-10, -15); ctx.closePath(); paint(ctx, '#a9b8c6');
      draw.star(ctx, 3, -22, 6, '#ffd166', 1.8);
    } else if (kind === 'ranger') { ctx.beginPath(); ctx.moveTo(-15, -32); ctx.quadraticCurveTo(0, -24, 15, -32); ctx.quadraticCurveTo(14, -22, 0, -20); ctx.quadraticCurveTo(-14, -22, -15, -32); blob(ctx, '#ef476f', 3); draw.circle(ctx, 4, -22, 4, '#8fe07a', 2); }
    else { ctx.beginPath(); ctx.moveTo(-12, -33); ctx.lineTo(1, -21); ctx.lineTo(13, -33); ctx.closePath(); blob(ctx, '#fff3d6', 3); }
    ctx.beginPath(); ctx.roundRect(-15, -6, 30, 7, 3); blob(ctx, kind === 'wizard' ? L.trim : '#8d5524', 2.6);            // the belt
    ctx.beginPath(); ctx.roundRect(-1, -8, 11, 11, 3); blob(ctx, '#ffd166', 2.6);
    ctx.restore();

    // ---- the head ----
    ctx.save(); ctx.translate(neck[0], neck[1]); ctx.rotate(lean * 0.35 + p.hd); ctx.translate(0, -17);     // (0,0 = the middle of the face)
    if (kind === 'ranger') { ctx.beginPath(); ctx.moveTo(-16, -8); ctx.quadraticCurveTo(-34 - trail * 0.5, -4, -32 - trail + wave * 0.6, 20 - abs(trail) * 0.4); ctx.quadraticCurveTo(-24, 10, -13, 9); ctx.closePath(); blob(ctx, L.hair, 3.5); }
    if (kind === 'wizard') for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 20, 9, 8, 12, s * 0.3, 0, TAU); blob(ctx, L.hair, 3); }
    draw.circle(ctx, -20, 2, 6, L.skin, 3.5);                      // ear
    draw.circle(ctx, 0, 0, 24, L.skin, 4);
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, 22.2, 0, TAU); ctx.clip();
    ctx.fillStyle = 'rgba(190,90,60,0.17)'; ctx.beginPath(); ctx.arc(8, -5, 28, 0, TAU); ctx.rect(40, -40, -80, 80); ctx.fill('evenodd');      // a soft shade round the back of the head
    ctx.beginPath(); ctx.moveTo(-26, -2); ctx.quadraticCurveTo(-16, -11, -8, -12); ctx.quadraticCurveTo(-2, -5, 6, -13); ctx.quadraticCurveTo(14, -7, 26, -12); ctx.lineTo(26, -30); ctx.lineTo(-26, -30); ctx.closePath(); paint(ctx, L.hair);
    ctx.restore();
    face(ctx, kind, L, mood, o, t);
    hat(ctx, kind, o, t, wave, trail);
    ctx.restore();

    // ---- front arm + the sword / staff / wand ----
    const fs = sho(0, 21), fe = reach(fs[0], fs[1], p.a1, 15), hand = reach(fe[0], fe[1], p.a1 + p.e1, 14 + (p.ext || 0) * 0.4);
    ctx.save(); ctx.translate(hand[0], hand[1]); ctx.rotate(PI / 2 - p.w); weapon(ctx, kind, t, p.ext || 0, o); ctx.restore();
    limb(ctx, fs[0], fs[1], fe[0], fe[1], hand[0], hand[1], 9.5, L.sleeve, 'rgba(255,255,255,0.45)');
    if (kind === 'wizard') { ctx.beginPath(); ctx.ellipse((fe[0] + hand[0]) / 2, (fe[1] + hand[1]) / 2, 9, 7, -p.a1, 0, TAU); blob(ctx, L.sleeve, 3); }
    draw.circle(ctx, hand[0], hand[1], 7.4, L.glove, 3.4);
    if (kind === 'knight') { ctx.beginPath(); ctx.ellipse(fs[0] - 2, fs[1] - 1, 9.5, 8, lean, 0, TAU); blob(ctx, '#bccad8', 3.4); ctx.beginPath(); ctx.ellipse(fs[0], fs[1] - 4, 4, 2, lean, 0, TAU); paint(ctx, '#fff'); }      // shoulder plate
    ctx.restore();
  }

  function face(ctx, kind, L, mood, o, t) {
    const lx = (o.lookX || 0) * 1.6, shut = mood === 'nap' || mood === 'cheer' ? 1 : (o.blink || 0);
    for (const s of [-1, 1]) {
      const ex = 8 + s * 8.4;
      if (shut > 0.6) { ctx.beginPath(); ctx.moveTo(ex - 4.6, 0); ctx.quadraticCurveTo(ex, mood === 'cheer' ? -6 : 5, ex + 4.6, 0); ink(ctx, 3); continue; }
      if (mood === 'oops') { ctx.beginPath(); ctx.moveTo(ex - s * 4.5, -5); ctx.lineTo(ex + s * 3, -1); ctx.lineTo(ex - s * 4.5, 3); ink(ctx, 3); continue; }
      ctx.beginPath(); ctx.ellipse(ex, -1, 5.6, 7 * (1 - shut * 0.8), 0, 0, TAU); blob(ctx, '#fff', 2.2);
      ctx.beginPath(); ctx.ellipse(ex + 1 + lx, -0.4, 3.9, 5.2 * (1 - shut * 0.8), 0, 0, TAU); paint(ctx, kind === 'ranger' ? '#2f7d46' : kind === 'wizard' ? '#5b3aa8' : '#2757a8');
      draw.circle(ctx, ex + 1.2 + lx, -0.2, 2.5, INK, 0); draw.circle(ctx, ex + 2.4 + lx, -2.6, 1.6, '#fff', 0);
    }
    // eyebrows: pulled down when brave
    const d = mood === 'brave' ? 3 : mood === 'oops' ? -3 : 0;
    ctx.beginPath(); ctx.moveTo(-5, -10 + d * 0.2); ctx.quadraticCurveTo(0, -13 + d * 0.5, 4, -10 + d); ctx.moveTo(12, -10 + d); ctx.quadraticCurveTo(16, -13 + d * 0.5, 21, -10 + d * 0.2);
    ctx.strokeStyle = kind === 'wizard' ? '#b99a5f' : kind === 'ranger' ? '#b04f16' : '#5c3313'; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.stroke();
    // nose, cheeks, mouth
    ctx.beginPath(); ctx.moveTo(10, 4); ctx.quadraticCurveTo(13, 6, 10, 7.5); ctx.strokeStyle = L.cheek; ctx.lineWidth = 2.6; ctx.stroke();
    draw.circle(ctx, -6, 9, 4.6, 'rgba(255,110,130,0.45)', 0); draw.circle(ctx, 20, 8, 3.6, 'rgba(255,110,130,0.45)', 0);
    ctx.beginPath();
    if (mood === 'brave' || mood === 'cheer') { ctx.moveTo(1, 10); ctx.quadraticCurveTo(9, 12, 16, 9); ctx.quadraticCurveTo(15, 20, 8, 19); ctx.quadraticCurveTo(2, 18, 1, 10); blob(ctx, '#8c1f3b', 2.8); ctx.beginPath(); ctx.ellipse(8, 17, 4, 2, 0, 0, TAU); paint(ctx, '#ff8fab'); }
    else if (mood === 'oops') { ctx.ellipse(8, 13, 4, 4.8, 0, 0, TAU); blob(ctx, '#8c1f3b', 2.6); }
    else if (mood === 'nap') { ctx.ellipse(8, 12, 2.8, 3, 0, 0, TAU); blob(ctx, '#8c1f3b', 2.4); }
    else { ctx.moveTo(2, 11); ctx.quadraticCurveTo(9, 18, 16, 10); ink(ctx, 3); }
    if (kind === 'ranger') for (const [q, r] of [[-3, 6], [0, 8], [16, 5], [19, 7]]) draw.circle(ctx, q, r, 1.1, '#c0703a', 0);
    if (kind === 'wizard') { ctx.beginPath(); ctx.arc(-0.4, -0.5, 8.4, 0, TAU); ctx.moveTo(24.8, -0.5); ctx.arc(16.4, -0.5, 8.4, 0, TAU); ctx.strokeStyle = '#c98a2b'; ctx.lineWidth = 2.4; ctx.stroke(); }
  }

  function hat(ctx, kind, o, t, wave, trail) {
    // (the Star Road: a hat the player earned goes on instead of the hero's own)
    if (kind === 'wizard') ctx.translate(0, -4);
    if (o.hat && Arcade.looks) { Arcade.looks.drawHat(ctx, o.hat, 2, -17, 44, -0.05); return; }
    if (kind === 'knight') {
      // the plume first (it sits behind the helmet)
      ctx.beginPath(); ctx.moveTo(1, -29); ctx.quadraticCurveTo(-16 - trail * 0.4, -54 + wave * 0.5, -34 - trail * 0.7, -30 + wave); ctx.quadraticCurveTo(-30 - trail * 0.6, -20, -18, -22); ctx.closePath(); blob(ctx, '#ef476f', 3.5);
      ctx.beginPath(); ctx.moveTo(-4, -32); ctx.quadraticCurveTo(-17 - trail * 0.3, -42, -27 - trail * 0.6, -29 + wave * 0.6); ctx.strokeStyle = '#ff9fb6'; ctx.lineWidth = 3; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-27, 0); ctx.quadraticCurveTo(-29, -31, 0, -31); ctx.quadraticCurveTo(28, -31, 27, -9); ctx.quadraticCurveTo(10, -14, -8, -12); ctx.quadraticCurveTo(-13, -6, -14, 8); ctx.lineTo(-25, 8); ctx.closePath(); blob(ctx, '#d5dfe8');
      ctx.beginPath(); ctx.moveTo(-25, -2); ctx.quadraticCurveTo(-26, -26, -8, -29); ctx.quadraticCurveTo(-20, -18, -18, 6); ctx.lineTo(-24, 6); ctx.closePath(); paint(ctx, '#a3b2c1');
      ctx.beginPath(); ctx.arc(4, -10, 16, -PI * 0.6, -PI * 0.22); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-12, -13); ctx.quadraticCurveTo(10, -18, 27, -11); ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4; ctx.stroke();
    } else if (kind === 'ranger') {
      ctx.beginPath(); ctx.moveTo(-27, 0); ctx.quadraticCurveTo(-31, -32, 0, -31); ctx.quadraticCurveTo(27, -29, 28, -8); ctx.quadraticCurveTo(0, -22, -14, -4); ctx.closePath(); blob(ctx, '#2f8f46');
      ctx.beginPath(); ctx.moveTo(-20, -25); ctx.quadraticCurveTo(-34, -36, -44 - trail * 0.3, -33 + wave * 0.5); ctx.quadraticCurveTo(-38, -20, -27, -13); ctx.closePath(); blob(ctx, '#2f8f46', 3.5);
      ctx.beginPath(); ctx.moveTo(-8, -26); ctx.quadraticCurveTo(8, -29, 18, -20); ctx.strokeStyle = '#6cc04a'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-20, -8); ctx.quadraticCurveTo(0, -24, 27, -10); ctx.strokeStyle = '#8d5524'; ctx.lineWidth = 4; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(6, -22); ctx.quadraticCurveTo(14 - trail * 0.4, -52, 27 - trail * 0.6, -42 + wave * 0.5); ctx.quadraticCurveTo(22, -30, 12, -20); ctx.closePath(); blob(ctx, '#ef476f', 3);
    } else {
      const tip = wave * 0.8 - trail * 0.6;
      ctx.beginPath(); ctx.moveTo(-27, -13); ctx.quadraticCurveTo(-8, -50, 8 + tip * 0.4, -62); ctx.quadraticCurveTo(22 + tip, -74, 30 + tip, -60); ctx.quadraticCurveTo(16 + tip * 0.5, -56, 18, -42); ctx.quadraticCurveTo(19, -26, 27, -13); ctx.quadraticCurveTo(0, -22, -27, -13); ctx.closePath(); blob(ctx, '#7b3fd1');
      ctx.beginPath(); ctx.moveTo(-22, -16); ctx.quadraticCurveTo(-8, -42, 6, -56); ctx.quadraticCurveTo(-4, -36, -8, -18); ctx.closePath(); paint(ctx, '#5a2aa0');
      ctx.beginPath(); ctx.moveTo(-23, -18); ctx.quadraticCurveTo(0, -27, 24, -18); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 6; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, -12, 36, 8, 0, 0, TAU); blob(ctx, '#9b5de5', 3.5); ctx.beginPath(); ctx.ellipse(6, -14, 22, 3, 0, 0, TAU); paint(ctx, '#c59bff');
      draw.star(ctx, 6, -36, 7, '#ffd166', 2); draw.star(ctx, 31 + tip, -60, 6, '#fff', 2);
    }
  }

  // the thing in the hand: pointing right (+x) from the hand
  function weapon(ctx, kind, t, ext, o = {}) {
    if (kind === 'knight') {
      ctx.beginPath(); ctx.moveTo(9, -7); ctx.lineTo(58, -7); ctx.quadraticCurveTo(68, -4, 71, 0); ctx.quadraticCurveTo(68, 4, 58, 7); ctx.lineTo(9, 7); ctx.closePath(); blob(ctx, o.gold ? '#ffd166' : '#f4f8fb', 3.6);
      ctx.beginPath(); ctx.rect(11, 0.5, 50, 5); paint(ctx, o.gold ? '#e9a400' : '#b4c4d2'); ctx.beginPath(); ctx.rect(14, -5, 34, 2.4); paint(ctx, '#fff');
      ctx.beginPath(); ctx.roundRect(5, -15, 8, 30, 4); blob(ctx, '#ffd166', 3.4); draw.circle(ctx, 9, 0, 3, '#4cc9f0', 1.6);
      draw.circle(ctx, -12, 0, 4.5, '#ef476f', 2.6); ctx.beginPath(); ctx.rect(-9, -3, 13, 6); blob(ctx, '#8d5524', 2.6);
    } else if (kind === 'ranger' && o.tool === 'bow') {
      // (Dec 17, Keith: "Ranger should shoot a bow and arrow if far away or use a sword if close")
      const pull = o.pull || 0, sx = -4 - pull * 24;
      ctx.beginPath(); ctx.moveTo(-4, -46); ctx.quadraticCurveTo(30, 0, -4, 46); ink(ctx, 11); ctx.strokeStyle = '#b98147'; ctx.lineWidth = 6; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-1, -40); ctx.quadraticCurveTo(22, 0, -1, 40); ctx.strokeStyle = '#dcab72'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-4, -46); ctx.lineTo(sx, 0); ctx.lineTo(-4, 46); ctx.strokeStyle = '#fff8e6'; ctx.lineWidth = 2.2; ctx.stroke();
      for (const e of [-46, 46]) { ctx.beginPath(); ctx.ellipse(-3, e, 7, 3.5, e < 0 ? -0.5 : 0.5, 0, TAU); blob(ctx, '#6cc04a', 2.4); }
      ctx.beginPath(); ctx.roundRect(4, -8, 9, 16, 3); blob(ctx, '#7d4f2a', 2.6);
      if (pull > 0.15) {                                  // an arrow, ready to go
        ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(42, 0); ink(ctx, 6); ctx.strokeStyle = '#a47148'; ctx.lineWidth = 3; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(52, 0); ctx.lineTo(40, -6); ctx.lineTo(40, 6); ctx.closePath(); blob(ctx, '#dfe9f2', 2.4);
        ctx.beginPath(); ctx.moveTo(sx + 2, 0); ctx.lineTo(sx + 12, -7); ctx.lineTo(sx + 16, 0); ctx.lineTo(sx + 12, 7); ctx.closePath(); blob(ctx, '#ef476f', 2);
        if (pull > 0.95) { ctx.globalAlpha = 0.5 + sin(t * 20) * 0.3; draw.circle(ctx, 50, 0, 12, '#fff3b0', 0); ctx.globalAlpha = 1; }
      }
    } else if (kind === 'ranger') {
      // a short leafy sword for up close
      ctx.beginPath(); ctx.moveTo(10, -6); ctx.lineTo(46, -7); ctx.quadraticCurveTo(64, -6, 70, 0); ctx.quadraticCurveTo(64, 6, 46, 7); ctx.lineTo(10, 6); ctx.closePath(); blob(ctx, '#eefbe6', 3.4);
      ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(62, 0); ctx.strokeStyle = '#a8d98f'; ctx.lineWidth = 2.6; ctx.stroke(); ctx.beginPath(); ctx.rect(14, -4.5, 30, 2); paint(ctx, '#fff');
      ctx.beginPath(); ctx.ellipse(7, -9, 9, 4.5, -0.9, 0, TAU); blob(ctx, '#6cc04a', 2.6); ctx.beginPath(); ctx.ellipse(7, 9, 9, 4.5, 0.9, 0, TAU); blob(ctx, '#8fe07a', 2.6);
      ctx.beginPath(); ctx.rect(-10, -3.5, 15, 7); blob(ctx, '#8d5524', 2.6); draw.circle(ctx, -13, 0, 5, '#ffd166', 2.6);
    } else {
      ctx.beginPath(); ctx.roundRect(-8, -3.5, 42, 7, 3); blob(ctx, '#8d5524', 3); ctx.beginPath(); ctx.roundRect(28, -5, 8, 10, 2); blob(ctx, '#ffd166', 2.6);
      ctx.globalAlpha = 0.35; draw.circle(ctx, 45, 0, 19 + sin(t * 8) * 2, '#fff3b0', 0); ctx.globalAlpha = 1;
      draw.star(ctx, 45, 0, 13 + sin(t * 8) * 1.2, '#ffd166', 3);
    }
  }

  // ---------------------------------------------------------------
  // The swoosh of a swing: a fat crescent that follows the sword. n = which swing (0 chop, 1 upcut, 2 the big one,
  // 3 the flying kick), k = 0..1 through it, range = how far it reaches
  // ---------------------------------------------------------------
  const ARC = [[-2.2, 0.75], [1.0, -1.9], [-2.6, 1.0], [-0.5, 0.5]];       // (from, to; 0 = straight ahead, - = up)
  const COL = { knight: ['#4cc9f0', '#e3f8ff'], ranger: ['#6cc04a', '#efffd9'], wizard: ['#c77dff', '#fbe9ff'] };
  function swoosh(ctx, x, y, face, range, k, kind, n) {
    if (k < 0.12 || k > 0.8) return;
    const [from, to] = ARC[n], big = n === 2 ? 1.18 : 1, run = min(1, (k - 0.12) / 0.26), fade = k < 0.4 ? 1 : 1 - (k - 0.4) / 0.4;
    const a1 = from + (to - from) * run, a0 = from + (to - from) * max(0, run - 0.75 - (1 - fade) * 0.5) , R = range * big, flip = to < from;
    const [c, lite] = COL[kind];
    if (n === 0 && kind !== 'knight') {             // a straight poke: a streak instead of a round swoosh
      const q = run * (1 - (1 - run) * 0.3), x0 = 34 + (1 - fade) * range * 0.5, x1 = 34 + range * q;
      ctx.save(); ctx.translate(x, y - 42); ctx.scale(face, 1); ctx.globalAlpha = fade * 0.9;
      for (const [col, w] of [[c, 13], [lite, 6]]) { ctx.beginPath(); ctx.moveTo(x0, 0); ctx.quadraticCurveTo((x0 + x1) / 2, -w, x1, 0); ctx.quadraticCurveTo((x0 + x1) / 2, w, x0, 0); ctx.fillStyle = col; ctx.fill(); }
      ctx.restore(); return;
    }
    ctx.save(); ctx.translate(x + face * 6, y - 46); ctx.scale(face, 0.82); ctx.globalAlpha = fade * 0.9;
    for (const [col, r, w] of [[c, R, 30 * big], [lite, R - 2, 14 * big]]) {
      // a crescent: the outer edge is round, the inner edge swings from thin (tail) to fat (tip)
      ctx.beginPath(); ctx.arc(0, 0, r, a0, a1, flip);
      for (let i = 0; i <= 18; i++) { const q = i / 18, a = a1 + (a0 - a1) * q, rr = r - w * fade * (1 - q) * min(1, q * 4); ctx.lineTo(cos(a) * rr, sin(a) * rr); }
      ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    }
    ctx.restore();
  }

  return { hero, swoosh, animator, CLIPS, SHOTS, COMBO, LOOK, stillPose };
})();
