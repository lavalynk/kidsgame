// =====================================================================
// Treasure Trail — a jungle explorer adventure, one screen at a time.
//
// How it works:
//  * Each adventure is a row of ROOMS (one screen each). Run off the right
//    edge to go to the next room, off the left edge to go back.
//  * Every room has one thing to get past, picked from ROOM TYPES below:
//      vine      swing on a vine over a pond (jump to grab, jump to let go)
//      hippos    hop across the backs of hippos (they dip under now and then)
//      sand      quicksand that opens and closes (wait, or swing over)
//      logs      logs roll toward you: jump over them
//      snake     a sleepy snake on the path: jump over it
//      ladder    a trapdoor: climb down to a tunnel with treasure, then back up
//      treasure  a treasure lying on the path (easy!)
//      raft      (Nov 24) a raft floats across a wide river: wait for it, ride it, hop off
//      bounce    (Nov 24) bouncy mushrooms in a pond: jump on one and BOING over the water
//      camp      the end: reach the tent!
//  * Falling in the water / quicksand costs a heart and puts you back at the
//    start of the room. Logs, snakes and bats only bump you back (no heart).
//  * Collect the treasures for medals. On Easy you can never lose.
//  * Rooms are drawn as a cut-away: the jungle path on top, a tunnel below.
// =====================================================================
(function () {
  const { draw, icons, math } = Arcade;
  const D = draw;
  const INK = D.INK;
  const W = 960, H = 540;
  const GROUND = 360;            // top of the jungle path
  const TUNNEL = 505;            // floor of the tunnel underneath
  const PW = 34, PH = 56;        // explorer hit box
  const PHYS = { run: 280, accel: 2000, airAccel: 1200, jumpV: 800, grav: 2300, maxFall: 950, climb: 190 };

  // ---------------------------------------------------------------
  // ADVENTURES: each is a list of room types (left to right).
  // Edit these to make new adventures!
  // ---------------------------------------------------------------
  const ADVENTURES = [
    { id: 'river',  name: 'River Run',      theme: 'river',
      rooms: ['start', 'snake', 'vine', 'treasure', 'logs', 'hippos', 'ladder', 'camp'] },
    { id: 'deep',   name: 'Deep Jungle',    theme: 'deep',
      rooms: ['start', 'logs', 'sand', 'ladder', 'vine', 'snake', 'hippos', 'treasure', 'sandvine', 'camp'] },
    { id: 'temple', name: 'Lost Temple',    theme: 'temple',
      rooms: ['start', 'vine', 'ladder', 'hippos', 'logs', 'sandvine', 'treasure', 'snake', 'hippos', 'ladder', 'vine', 'camp'] },
    { id: 'dusk',   name: 'Sunset Swamp',   theme: 'dusk',
      rooms: ['start', 'hippos', 'sandvine', 'ladder', 'logs', 'vine', 'sand', 'treasure', 'hippos', 'ladder', 'snake', 'vine', 'camp'] },
    // (Nov 24, new plan point 7: two new adventures, each with a new kind of room)
    { id: 'falls',  name: 'Rainbow Falls',  theme: 'falls',
      rooms: ['start', 'raft', 'snake', 'vine', 'treasure', 'raft', 'logs', 'ladder', 'hippos', 'raft', 'camp'] },
    { id: 'shroom', name: 'Mushroom Hollow', theme: 'shroom',
      rooms: ['start', 'bounce', 'logs', 'ladder', 'bounce', 'sandvine', 'treasure', 'raft', 'snake', 'bounce', 'vine', 'camp'] },
  ];

  const THEMES = {
    river:  { sky: ['#9ee6ff', '#e6fbff'], far: '#7cc47a', leaf: '#3f9e4a', leaf2: '#5cbf60', trunk: '#8b5a2b', grass: '#6cc04a', dirt: '#b9783f', deep: '#7a4a24', water: '#3aa7e0', tunnel: '#4a2f1a', brick: '#8a5a3a' },
    deep:   { sky: ['#6fcf97', '#c8f7d8'], far: '#2f8f55', leaf: '#1f6f3a', leaf2: '#2fa35a', trunk: '#6b4226', grass: '#4caf50', dirt: '#8d5a32', deep: '#5e3a1e', water: '#2a9d8f', tunnel: '#3a2414', brick: '#7a4a2a' },
    temple: { sky: ['#ffd8a8', '#fff3e0'], far: '#b5a17a', leaf: '#4f8a3a', leaf2: '#6fae4a', trunk: '#7a5236', grass: '#8bc34a', dirt: '#c9a06b', deep: '#9a7448', water: '#4cc9f0', tunnel: '#5a4630', brick: '#a68a64' },
    dusk:   { sky: ['#ff9eb5', '#ffd6a5'], far: '#7a5a8a', leaf: '#3b5f4a', leaf2: '#4f7a5a', trunk: '#5a3a2a', grass: '#6a9a50', dirt: '#8a5a44', deep: '#5a3a30', water: '#7b6fd6', tunnel: '#3a2430', brick: '#7a4a5a' },
    // falls: cliffs with waterfalls + a rainbow far away; shroom: giant mushrooms instead of trees, glowing spores
    falls:  { sky: ['#7fd4ff', '#e9fbff'], far: '#6fa8b8', leaf: '#2f9a6a', leaf2: '#4cc08a', trunk: '#7a5236', grass: '#5ccf6a', dirt: '#a87a4c', deep: '#6e4c32', water: '#33b5e5', tunnel: '#3e2c1c', brick: '#8a6a4a', falls: true },
    shroom: { sky: ['#a99cf2', '#ffe0ef'], far: '#8a7ac8', leaf: '#3f8f7a', leaf2: '#5cb898', trunk: '#efe2c8', grass: '#7cd0a0', dirt: '#9a6a7a', deep: '#5e3e58', water: '#5fc7d9', tunnel: '#35243a', brick: '#7a5a7a', shrooms: true },
  };
  const RAFT_HW = 70;                    // half the raft's width
  const SHROOM_HW = 64, SHROOM_TOP = GROUND - 16, BOUNCE_V = 900;   // the bouncy mushroom caps (and how hard they bounce)
  const TREASURES = ['gem', 'crown', 'coins', 'goldbar', 'ring'];

  // ---------------------------------------------------------------
  // Building a room from its type
  // ---------------------------------------------------------------
  function buildRoom(type, index, diff) {
    const R = { type, gaps: [], vines: [], hippos: [], rafts: [], shrooms: [], logs: [], snakes: [], bats: [], treasures: [], ladder: null, sand: null, pond: null, camp: null };
    const tr = (x, y) => R.treasures.push({ x, y, kind: TREASURES[index % TREASURES.length], got: false });
    if (type === 'vine' || type === 'sandvine') {
      const x0 = 300, x1 = 660;
      if (type === 'vine') { R.pond = { x0, x1 }; R.gaps.push([x0, x1]); }
      else { R.sand = { x0: 290, x1: 670, open: 0 }; }
      R.vines.push({ px: 480, py: 66, L: 214, A: diff.vineA, w: diff.vineW, ph: index * 1.3, cool: 0 });
      if (type === 'vine') tr(480, 262);                  // a treasure hangs over the pond: grab it while swinging!
    } else if (type === 'hippos') {
      // (spaced one running jump apart: bank -> hippo -> hippo -> bank)
      const x0 = 250, x1 = 690;
      R.pond = { x0, x1 }; R.gaps.push([x0, x1]);
      for (let k = 0; k < 2; k++) R.hippos.push({ cx: 420 + k * 180, ph: k * 1.9 + index, up: 1 });
    } else if (type === 'raft') {
      // a river too wide to jump: the raft floats from bank to bank and waits at each one
      const x0 = 230, x1 = 730;
      R.pond = { x0, x1 }; R.gaps.push([x0, x1]);
      R.rafts.push({ a: x0 + RAFT_HW, b: x1 - RAFT_HW, ph: 0 });
      tr(480, GROUND - 70);                                // ride under the treasure in the middle of the river
    } else if (type === 'bounce') {
      // two bouncy mushrooms in the pond, one jump apart (spaced like the hippos)
      const x0 = 250, x1 = 700;
      R.pond = { x0, x1 }; R.gaps.push([x0, x1]);
      R.shrooms.push({ x: 420, col: '#ef476f', boing: -9 }, { x: 600, col: '#ff9f1c', boing: -9 });
      tr(520, GROUND - 205);                               // up high: you fly through it on the first bounce
    } else if (type === 'sand') {
      R.sand = { x0: 330, x1: 630, open: 0 };
    } else if (type === 'logs') {
      for (let k = 0; k < diff.logs; k++) R.logs.push({ x: 980 + k * 420, a: 0 });
    } else if (type === 'snake') {
      R.snakes.push({ x: 470 }); R.snakes.push({ x: 720 });
    } else if (type === 'ladder') {
      R.ladder = { x: 480 };
      tr(820, TUNNEL - 40);
      R.bats.push({ x: 300, y: 450, ph: index });
    } else if (type === 'treasure') {
      tr(600, GROUND - 40);
      R.snakes.push({ x: 380 });
    } else if (type === 'camp') {
      R.camp = { x: 720 };
    }
    return R;
  }

  // ---------------------------------------------------------------
  // Game state
  // ---------------------------------------------------------------
  let gRef, hatId = 'safari', pet = false, fell = 0;
  let backToStart = false, hurtFlash = 0;
  const kid = { on: false, fast: 1 };   // the playtest robot's pretend child (kidPlay)
  let ouchLog = [];                     // (playtest: every bump + splash this go)
  let adv, theme, rooms, roomI, room, p, hearts, maxHearts, tries, got, total, finished, time, popups, fx, diff, entryX, resume = null;

  function newPlayer(x, y) {
    return { x, y, w: PW, h: PH, vx: 0, vy: 0, onGround: true, face: 1, mode: 'walk', vine: null, stun: 0, invuln: 0, dead: 0, run: 0, climbT: 0, splash: null };
  }

  function setup(g, level) {
    adv = level || ADVENTURES[0];
    theme = THEMES[adv.theme];
    diff = {
      vineA: g.pick(0.85, 0.85, 0.9), vineW: g.pick(1.4, 1.7, 2.0), grab: g.pick(60, 54, 44),   // the vine swings right over each bank
      // (grab: playtest, Nov 23: was 60 / 48 / 42; a slightly late jump kept missing the vine on Normal)
      logs: g.pick(1, 2, 3), logSpeed: g.pick(120, 170, 220),
      hippoDip: g.pick(false, true, true), hippoUp: g.pick(1, 2.6, 2.1),
      sandOpen: g.pick(1.2, 2, 2.4), sandCycle: g.pick(5, 4.5, 4),
      raftSpeed: g.pick(80, 100, 125), raftWait: g.pick(2.4, 1.8, 1.4),   // the raft: how fast it floats, how long it waits at a bank
    };
    rooms = adv.rooms.map((t, i) => buildRoom(t, i, diff));
    total = rooms.reduce((n, r) => n + r.treasures.length, 0);
    maxHearts = g.pick(5, 3, 3); hearts = maxHearts; tries = g.pick(Infinity, 3, 2);
    backToStart = false; hurtFlash = 0;
    got = 0; finished = false; time = 0; ouchLog = []; popups = []; fx = new Arcade.Particles();
    gRef = g; hatId = pickedHat(g).id; pet = !!g.save.data.pet && g.isUnlocked('pet-parrot'); fell = 0;
    roomI = 0; entryX = 60;
    if (resume && resume.id === adv.id) {
      roomI = resume.room; entryX = 60;
      resume.got.forEach(([ri, ti]) => { rooms[ri].treasures[ti].got = true; got++; });
      time = resume.time;
    }
    // the film look at the start (like Jungle Jump): dark bars, + the adventure's name only on a new one
    film = { on: !g.demo && !resume, name: !g.demo && !resume && adv.id !== filmLast ? adv.name : '' };
    if (film.on) filmLast = adv.id;
    resume = null;
    room = rooms[roomI]; roomT = time;
    p = newPlayer(entryX, GROUND - PH);
    resetLife();

    // ---- hooks for automated tests ----
    window.__trailState = () => ({
      room: roomI, rooms: rooms.length, type: room.type, x: p.x, y: p.y, vx: p.vx, vy: p.vy, mode: p.mode, onGround: p.onGround,
      hearts, tries, got, total, finished, time, dead: p.dead > 0,
      ouches: ouchLog.slice(), types: rooms.map(r => r.type), difficulty: g.difficulty, oneThumb: !!g.oneThumb, won: finished && p.dead <= 0 && !!room.camp,
    });
    // test-only: the playtest robot's pretend child (tools/playtest.py; see kidPlay() below)
    window.__trailBot = (on, seed, fast) => { Object.assign(kid, { on: !!on, rng: seed || 11, fast: fast || 1, little: !!g.little, late: 0, want: false, still: 0, next: 2 }); };
    window.__trailLife = () => ({                          // (Dec 17: the animation, for tests/test_trail_alive.py)
      hero: Object.assign({ turn: ex.turn, rot: ex.rot, ox: ex.ox, oy: ex.oy, sink: ex.sink, lookX: ex.lx, lookY: ex.ly }, ex.anim.info()),
      snakes: room.snakes.map(q => { const l = snakeLife(q); return { now: l.A.now, shot: l.A.shotOn && l.A.shotOn.name, rise: l.A.v.rise, eye: l.A.v.eye, face: l.face }; }),
      hippos: room.hippos.map(q => { const l = hippoLife(q); return { now: l.A.now, sink: l.sink, puff: l.A.v.puff }; }),
      bats: room.bats.map(q => { const l = batLife(q); return { flap: l.flap, turn: l.turn, shot: l.A.shotOn && l.A.shotOn.name }; }),
      vines: room.vines.map(q => ({ bend: q.bend || 0, rip: q.rip || 0, dip: q.dip || 0 })),
      hangers: hangerState(), dust: dust.reduce((n, q) => n + Math.abs(q.ox) + Math.abs(q.oy), 0), film: { on: filmOn, name: film.name }, ended: endAt >= 0,
    });
    window.__trailTest = {
      room: () => room, player: () => p, rooms: () => rooms,
      goRoom(i) { enterRoom(i, 60); },
      vineTip: (v) => vineTip(v, time),
      hippoUp: (h) => hippoUp(h, time), sandOpen: () => sandOpen(room, time),
      raftAt: (i) => raftAt(room.rafts[i || 0], time), onRaft: () => !!raftUnder(p.x + PW / 2, time),
      boings: () => room.shrooms.map(m => m.boing),
      art: () => Object.assign({ key: artKey, ahead: ahead && ahead.key, aheadDone: !!(ahead && ahead.done) }, artStats),   // (Nov 25: rooms painted ahead)
    };
  }

  let roomT = 0;                                           // (the clock when this room started: the next room is painted ahead a moment later)
  function enterRoom(i, x) {
    roomI = i; room = rooms[i]; entryX = x; roomT = time;
    p.x = x; p.y = GROUND - PH; p.vx = Math.sign(p.vx) * Math.min(Math.abs(p.vx), PHYS.run); p.vy = 0;
    p.mode = 'walk'; p.vine = null; p.onGround = true;
  }

  // ---------------------------------------------------------------
  // Moving things: all pure functions of time, so they're easy to test
  // ---------------------------------------------------------------
  function vineAngle(v, t) { return v.A * Math.sin(t * v.w + v.ph); }
  function vineTip(v, t) {
    const a = vineAngle(v, t), da = v.A * v.w * Math.cos(t * v.w + v.ph);
    return { x: v.px + Math.sin(a) * v.L, y: v.py + Math.cos(a) * v.L, vx: Math.cos(a) * v.L * da, vy: -Math.sin(a) * v.L * da, a };
  }
  // hippos: up for a while, then a slow dip under the water (not on Easy)
  function hippoUp(h, t) {
    if (!diff || !diff.hippoDip) return 1;
    const cyc = diff.hippoUp + 1.6, k = ((t + h.ph) % cyc + cyc) % cyc;
    if (k < diff.hippoUp) return 1;                       // up: safe to stand on
    const d = k - diff.hippoUp;                           // 0 .. 1.6 : going down then coming back
    return d < 0.4 ? 1 - d / 0.4 : d > 1.2 ? (d - 1.2) / 0.4 : 0;
  }
  // about to dip (the last 0.9 s before going down)? The bubbles start early as a warning.
  // (playtest, Nov 23: hippo ponds were where pretend kids splashed most; a real child needs to SEE it coming)
  function hippoSoon(h, t) {
    if (!diff || !diff.hippoDip) return false;
    const cyc = diff.hippoUp + 1.6, k = ((t + h.ph) % cyc + cyc) % cyc;
    return k > diff.hippoUp - 0.9 && k < diff.hippoUp;
  }
  // quicksand: how wide open it is (0 = closed, safe ground)
  function sandOpen(r, t) {
    if (!r.sand) return 0;
    const k = (t % diff.sandCycle) / diff.sandCycle, openFrac = diff.sandOpen / diff.sandCycle;
    if (k > openFrac) return 0;
    const e = k / openFrac;                               // 0..1 while open
    return Math.min(1, Math.sin(e * Math.PI) * 1.6);
  }
  function sandSpan(r, t) {
    const o = sandOpen(r, t); if (o <= 0.05) return null;
    const c = (r.sand.x0 + r.sand.x1) / 2, hw = (r.sand.x1 - r.sand.x0) / 2 * o;
    return [c - hw, c + hw];
  }

  // the raft: waits at the near bank, floats across (starting + stopping gently), waits, floats back.
  // Returns { x (its middle), vx, dock: -1 at the near bank / 1 at the far bank / 0 out on the water }.
  function raftAt(r, t) {
    const travel = (r.b - r.a) / diff.raftSpeed, wait = diff.raftWait, cyc = 2 * (travel + wait);
    const pos = (tt) => {
      const k = ((tt + r.ph) % cyc + cyc) % cyc;
      const ease = (e) => e * e * (3 - 2 * e);
      if (k < wait) return 0;
      if (k < wait + travel) return ease((k - wait) / travel);
      if (k < 2 * wait + travel) return 1;
      return 1 - ease((k - 2 * wait - travel) / travel);
    };
    const f = pos(t), x = r.a + (r.b - r.a) * f;
    return { x, vx: (r.b - r.a) * (pos(t + 0.01) - pos(t - 0.01)) / 0.02, dock: f <= 0.001 ? -1 : f >= 0.999 ? 1 : 0 };
  }
  // the raft under x (only out on the water), or null
  function raftUnder(x, t) {
    if (!room.rafts.length || !room.gaps.some(([a, b]) => x > a && x < b)) return null;
    return room.rafts.find(r => Math.abs(x - raftAt(r, t).x) < RAFT_HW) || null;
  }
  // a bouncy mushroom cap under x?
  const shroomAt = (x) => room.shrooms.find(m => Math.abs(x - m.x) < SHROOM_HW) || null;

  // Is there ground under x on the jungle path right now?
  function groundAt(x, t) {
    for (const [a, b] of room.gaps) if (x > a && x < b) {
      // standing on a hippo's back? or on the raft?
      for (const h of room.hippos) if (hippoUp(h, t) > 0.6 && Math.abs(x - h.cx) < 44) return true;
      for (const r of room.rafts) if (Math.abs(x - raftAt(r, t).x) < RAFT_HW) return true;
      return false;
    }
    const s = sandSpan(room, t);
    if (s && x > s[0] && x < s[1]) return false;
    return true;
  }

  // ---------------------------------------------------------------
  // Update
  // ---------------------------------------------------------------
  function popup(text, x, y, color = '#ffd166') { popups.push({ text, x, y, t: 0, color }); }

  let gref = null;                                       // (the game, for the drawing code: g.juice)
  // (the playtest robot can play in fast-forward: several steps per frame)
  function update(g, dt) { for (let i = 0; i < (kid.on ? kid.fast : 1); i++) { step(g, dt); animate(dt); } }
  function step(g, dt) {
    gref = g;
    const inp = g.input;
    if (!finished) time += dt;
    hurtFlash = Math.max(0, hurtFlash - dt);
    fx.update(dt);
    // the Star Road (Nov 24): the trail you wear floats out just behind you while you move (not on the vine: you swing there)
    if (p) g.looks.trail(p.x + PW / 2 - (p.face || 1) * 14, p.y + PH - 16, { to: fx, on: !finished && p.dead <= 0 && p.mode !== 'vine' });
    for (const q of popups) { q.t += dt; q.y -= 40 * dt; }
    popups = popups.filter(q => q.t < 1.1);
    // logs roll and wrap around; bats flap back and forth
    for (const l of room.logs) { l.x -= diff.logSpeed * dt; l.a -= diff.logSpeed * dt / 22; if (l.x < -60) l.x += 1100; }
    // (playtest, Nov 23: the bat used to hover right over the tunnel treasure at 820; now it turns back at 760)
    for (const b of room.bats) { b.x = 480 + Math.sin(time * 0.9 + b.ph) * 280; b.y = 450 + Math.sin(time * 3 + b.ph) * 14; }
    if (room.sand) room.sand.open = sandOpen(room, time);

    if (p.dead > 0) {                                   // splashed / sank: back to the start of the room
      p.dead -= dt;
      if (p.dead <= 0) {
        if (backToStart) { backToStart = false; enterRoom(0, 60); }   // out of hearts on Easy: from the top!
        Object.assign(p, newPlayer(entryX, GROUND - PH)); p.invuln = 1.2; p.face = entryX < W / 2 ? 1 : -1;
        fx.burst(p.x + PW / 2, p.y + PH / 2, { count: 16, shape: 'star', speed: 200, size: 11, gravity: 0, life: 0.6 });
        g.sfx('pop');
      }
      return;
    }
    if (finished) { p.vx = 0; return; }

    let dir = (inp.down('ArrowRight', 'KeyD') ? 1 : 0) - (inp.down('ArrowLeft', 'KeyA') ? 1 : 0);
    let up = inp.down('ArrowUp', 'KeyW'), down = inp.down('ArrowDown', 'KeyS');
    // one thumb (Nov 23): the explorer walks by himself and waits at the scary bits (thumbWalk);
    // the arrow keys still win
    if (g.oneThumb && !dir && !up && !down) ({ dir, up, down } = thumbWalk());
    let kidJump = false;
    if (kid.on) ({ dir, up, down, jump: kidJump } = kidPlay(dt));    // (the playtest robot's pretend child)
    // jump: Space (or Up, unless you're standing at a ladder)
    const nearLadder = room.ladder && Math.abs(p.x + PW / 2 - room.ladder.x) < 30;
    const upHit = inp.hit('ArrowUp', 'KeyW');
    let jump = inp.hit('Space') || (upHit && !nearLadder) || kidJump;
    // one thumb: on the near bank of a vine pond, a tap waits for the vine to come close enough
    // to grab, then jumps by itself (a pretend jump checks it: willGrab)
    if (g.oneThumb && p.mode === 'walk' && p.onGround && room.vines.length && p.x + PW / 2 < (room.pond || room.sand).x0) {
      if (jump) p.vineWait = true;
      jump = !!p.vineWait && willGrab(room.vines[0]);
      if (jump) p.vineWait = false;
    } else p.vineWait = false;
    // one thumb: at the raft river a jump is never needed (he waits, rides and walks off), so a tap
    // there does nothing (a jump would only land in the water)
    if (g.oneThumb && room.rafts.length && p.onGround && p.mode === 'walk' && p.y + PH <= GROUND + 2 &&
        (p.x + PW / 2 < room.pond.x0 || raftUnder(p.x + PW / 2, time))) jump = false;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.stun > 0) p.stun -= dt;

    // ---------- on a vine: swing! ----------
    if (p.mode === 'vine') {
      const tip = vineTip(p.vine, time);
      p.x = tip.x - PW / 2; p.y = tip.y - 14; p.face = tip.vx >= 0 ? 1 : -1;
      // one thumb: a jump while swinging back the wrong way waits until the vine swings forward again
      if (jump && g.oneThumb) p.letGo = true;
      const go = g.oneThumb ? p.letGo && tip.vx > 60 && landsFar(tip, dir) : jump;
      if (go) {                                           // let go: fly off with the vine's speed
        p.letGo = false;
        p.mode = 'walk'; p.onGround = false;
        [p.vx, p.vy] = letGoSpeed(tip, dir);
        vineKick(p.vine, 1.5); p.vine.cool = 0.5; p.vine = null;
        g.sfx('whoosh'); g.juice.squash('hero').hit(-0.25);
      }
      checkTreasure(g);
      return;
    }
    // ---------- on a ladder: climb ----------
    if (room.ladder) {
      const lx = room.ladder.x, onLadderX = Math.abs(p.x + PW / 2 - lx) < 30;
      if (p.mode !== 'ladder' && onLadderX && p.onGround) {
        const atTop = p.y + PH <= GROUND + 2, atBottom = p.y + PH >= TUNNEL - 2;
        if ((atTop && down) || (atBottom && up)) { g.achieve('tunnel'); p.mode = 'ladder'; p.x = lx - PW / 2; p.vx = 0; p.vy = 0; }
      }
      if (p.mode === 'ladder') {
        p.climbT += dt;
        p.vy = (down ? 1 : 0) * PHYS.climb - (up ? 1 : 0) * PHYS.climb;
        p.y += p.vy * dt;
        if (p.y + PH <= GROUND && up) { p.y = GROUND - PH; p.mode = 'walk'; p.onGround = true; }
        if (p.y + PH >= TUNNEL) { p.y = TUNNEL - PH; if (down) { p.mode = 'walk'; p.onGround = true; } }
        if (dir && (p.y + PH >= TUNNEL - 1 || p.y + PH <= GROUND + 1)) { p.mode = 'walk'; p.onGround = true; }
        checkTreasure(g);
        return;
      }
    }

    // ---------- walking / jumping ----------
    const target = p.stun > 0 ? 0 : dir * PHYS.run;
    if (dir) p.face = dir;
    // in the air you keep your speed (so a swing or a running jump carries you across)
    const flying = !p.onGround && (dir === 0 || p.vx * dir > PHYS.run);    // (holding the same way never slows a big swing down)
    p.vx = approach(p.vx, target, (p.onGround ? PHYS.accel : flying ? 120 : PHYS.airAccel) * dt);
    // jump, with two kid-friendly helpers:
    //  * jump buffer: pressing jump a moment BEFORE landing still jumps when you land
    //  * coyote time: you can still jump a moment AFTER running off an edge
    if (jump) p.buffer = 0.15;
    if (p.onGround) p.coyote = 0.1;
    if (p.buffer > 0 && p.coyote > 0 && p.stun <= 0) { p.vy = -PHYS.jumpV; p.onGround = false; p.buffer = 0; p.coyote = 0; g.sfx('jump'); g.juice.squash('hero').hit(-0.22); puff(g, -p.face); }
    p.buffer = (p.buffer || 0) - dt; p.coyote = (p.coyote || 0) - dt;
    p.vy = Math.min(PHYS.maxFall, p.vy + PHYS.grav * dt);
    const raft = p.onGround && p.y + PH <= GROUND + 2 ? raftUnder(p.x + PW / 2, time) : null;
    if (raft) p.x += raftAt(raft, time).vx * dt;            // standing on the raft: it carries you along
    p.x += p.vx * dt;
    const prevFeet = p.y + PH;
    p.y += p.vy * dt;
    p.run += Math.abs(p.vx) * dt / 18;
    const inTunnel = !!room.ladder && prevFeet > GROUND + 20;     // (only ladder rooms have a tunnel)
    // down in the tunnel the music sounds soft and far away (it's up on the path!)
    if (inTunnel !== !!p.musicTunnel) { p.musicTunnel = inTunnel; g.music.mood({ muffle: inTunnel ? 0.65 : 0 }); }
    const cx = p.x + PW / 2;
    // the floor: jungle path (if there's ground here) or the tunnel floor
    p.onGround = false;
    if (!inTunnel && p.vy >= 0 && prevFeet <= GROUND + 1 && p.y + PH >= GROUND && groundAt(cx, time)) {
      if (p.vy > 300) landed(g);                           // a soft thump + a squash when you land from a jump
      p.y = GROUND - PH; p.vy = 0; p.onGround = true;
      if (room.gaps.some(([a, b]) => cx > a && cx < b)) g.achieve(room.rafts.length ? 'raft' : 'hippo');      // standing on a hippo! (or the raft)
      // the raft has a little fence at each end: it keeps you on while it's out on the water
      // (the end touching a bank is open, so you can step on and off there)
      const r = raftUnder(cx, time);
      if (r) {
        const ra = raftAt(r, time), [a, b] = room.gaps[0];
        if (ra.x - RAFT_HW > a + 3) p.x = Math.max(p.x, ra.x - RAFT_HW + 10 - PW / 2);
        if (ra.x + RAFT_HW < b - 3) p.x = Math.min(p.x, ra.x + RAFT_HW - 10 - PW / 2);
      }
    }
    // a bouncy mushroom: coming down on its cap = BOING, high up again (keeping your speed)
    if (!inTunnel && p.vy > 0 && prevFeet <= SHROOM_TOP + 1 && p.y + PH >= SHROOM_TOP) {
      const m = shroomAt(cx);
      if (m) {
        p.y = SHROOM_TOP - PH; p.vy = -BOUNCE_V; p.onGround = false; m.boing = time;
        g.achieve('bounce'); g.sfx('spring'); g.juice.squash('hero').hit(0.28); puff(g, 0, 5);
        popup('Boing!', m.x, SHROOM_TOP - 30, '#ff8fab');
        fx.burst(m.x, SHROOM_TOP, { count: 8, shape: 'star', colors: ['#ffffff', '#fff3b0', m.col], speed: 160, size: 9, gravity: 200, life: 0.5 });
      }
    }
    if (inTunnel && p.y + PH >= TUNNEL) { if (p.vy > 300) { p.y = TUNNEL - PH; landed(g); } p.y = TUNNEL - PH; p.vy = 0; p.onGround = true; }
    if (inTunnel) p.x = math.clamp(p.x, 40, W - 40 - PW);    // the tunnel has walls at both ends

    // grab a vine while in the air
    for (const v of room.vines) {
      if (v.cool > 0) { v.cool -= dt; continue; }
      if (p.onGround) continue;
      const tip = vineTip(v, time);
      if (Math.hypot(cx - tip.x, p.y + 14 - tip.y) < diff.grab * (g.oneThumb ? 1.5 : 1)) { g.achieve('vine'); p.mode = 'vine'; p.vine = v; vineKick(v, 1); g.sfx('swish'); g.juice.squash('hero').hit(-0.18); popup('Grab!', tip.x, tip.y - 30, '#06d6a0'); return; }   // (one thumb: easier to grab)
    }

    // fell into the water or the quicksand?
    if (!inTunnel && p.y + PH > GROUND + 40) {
      const inSand = room.sand && cx > room.sand.x0 && cx < room.sand.x1;
      lose(g, inSand ? 'sand' : 'water');
      return;
    }

    // bumps: logs, snakes and bats knock you back and cost a heart
    if (p.invuln <= 0) {
      for (const l of room.logs) if (Math.abs(cx - l.x) < 34 && p.y + PH > GROUND - 40 && !inTunnel) bump(g, 'Oof!', -1);
      for (const s of room.snakes) if (Math.abs(cx - s.x) < 30 && p.y + PH > GROUND - 34 && !inTunnel) { snakeLife(s).A.shot('hiss'); bump(g, 'Hiss!', cx < s.x ? -1 : 1); }
      for (const b of room.bats) if (inTunnel && Math.hypot(cx - b.x, p.y + 20 - b.y) < 40) { batLife(b).A.shot('eek'); bump(g, 'Squeak!', cx < b.x ? -1 : 1, g.oneThumb); }   // (one thumb: he walks the tunnel by himself, so a bat costs no heart)
    }

    // edges of the screen: next / previous room
    if (!inTunnel) {
      if (p.x + PW / 2 > W && roomI < rooms.length - 1) { enterRoom(roomI + 1, 10); g.sfx('tick'); }
      else if (p.x + PW / 2 < 0 && roomI > 0) { enterRoom(roomI - 1, W - PW - 10); g.sfx('tick'); }
      p.x = math.clamp(p.x, -PW / 2, W - PW / 2);
    }
    checkTreasure(g);
    if (room.camp && cx > room.camp.x - 20 && p.onGround) win(g);
  }
  const approach = (v, t, s) => v < t ? Math.min(t, v + s) : Math.max(t, v - s);

  // how fast you fly off when you let go of a vine
  function letGoSpeed(tip, dir) {
    let vx = math.clamp(tip.vx * 1.3 + dir * 80, -560, 560);
    if (Math.abs(vx) < 440 && Math.abs(tip.vx) > 60) vx = Math.sign(tip.vx) * 440;   // a good swing always reaches the far bank
    return [vx, Math.min(tip.vy, 0) - 520];
  }
  // A pretend flight (the same rules as the walking code, holding right): where does the
  // explorer come down? Returns the middle x when the feet reach the path (or null).
  function flight(x, y, vx, vy, each) {
    const dt = 1 / 120;
    for (let t = 0; t < 2; t += dt) {
      const flying = vx > PHYS.run;
      vx = approach(vx, PHYS.run, (flying ? 120 : PHYS.airAccel) * dt);
      vy = Math.min(PHYS.maxFall, vy + PHYS.grav * dt);
      x += vx * dt; y += vy * dt;
      if (each && each(x, y, t)) return x + PW / 2;
      if (vy > 0 && y + PH >= GROUND) return each ? null : x + PW / 2;
    }
    return null;
  }
  // one thumb: would jumping right now catch the vine? / would letting go now reach the far bank?
  function willGrab(v) {
    return flight(p.x, p.y, p.vx, -PHYS.jumpV, (x, y, t) => {
      const tip = vineTip(v, time + t);
      return Math.hypot(x + PW / 2 - tip.x, y + 14 - tip.y) < diff.grab * 1.2;
    }) != null;
  }
  function landsFar(tip, dir) {
    const [vx, vy] = letGoSpeed(tip, dir), end = (room.pond || room.sand).x1;
    const x = flight(tip.x - PW / 2, tip.y - 14, vx, vy);
    return x != null && x > end + 12;
  }

  // ---------------------------------------------------------------
  // THE PRETEND CHILD (Nov 23, new plan point 5, part 2: the playtest robot, tools/playtest.py).
  // It walks like one thumb does (on, and waiting at the scary bits: thumbWalk), and SEES when a
  // jump would be good (the vine is coming, the hippo is up, a log is the right distance away),
  // but presses a moment late; now and then it jumps without looking, or taps for no reason.
  // Little kids are later and look less (and get the one-thumb help on top, like real ones).
  // ---------------------------------------------------------------
  const KID = { late: [[0.04, 0.2], [0.1, 0.35]], careless: [0.08, 0.18], wait: [0.5, 0.9], tapsPerSec: 0.08 };
  function kidRnd() { kid.rng = (kid.rng * 1103515245 + 12345) & 0x7fffffff; return kid.rng / 0x7fffffff; }
  // would a jump right now come down safely, and miss every log on the way?
  function jumpGood() {
    let hit = false;
    const x = flight(p.x, p.y, Math.max(p.vx, 0), -PHYS.jumpV, (fx_, fy, t) => {
      for (const l of room.logs) if (Math.abs(fx_ + PW / 2 - (l.x - diff.logSpeed * t)) < 34 && fy + PH > GROUND - 40) hit = true;
      return false;
    });
    const end = flight(p.x, p.y, Math.max(p.vx, 0), -PHYS.jumpV);
    return !hit && end != null && (groundAt(end, time + 0.65) || !!shroomAt(end));    // (a mushroom cap is a fine place to come down)
  }
  function kidPlay(dt) {
    const L = kid.little ? 1 : 0, w = thumbWalk(), cx = p.x + PW / 2;
    const out = { dir: w.dir, up: w.up, down: w.down, jump: false };
    if (kid.late > 0) { kid.late -= dt; if (kid.late <= 0) out.jump = true; return out; }   // pressing, a moment late
    let want = false;
    if (p.mode === 'vine') {
      const tip = vineTip(p.vine, time);
      want = tip.vx > 60 && landsFar(tip, 1);
    } else if (p.onGround && p.mode === 'walk' && p.y + PH > GROUND + 20) {
      // down in the tunnel: hop over the bat when it's about to fly into you
      want = room.bats.some(b => Math.abs(480 + Math.sin((time + 0.3) * 0.9 + b.ph) * 280 - cx) < 70);
    } else if (p.onGround && p.mode === 'walk' && p.y + PH <= GROUND + 2) {
      const stopped = Math.abs(p.vx) < 20;
      kid.still = stopped ? kid.still + dt : 0;
      const pondAhead = room.vines.length && cx < (room.pond || room.sand).x0;
      const logNear = room.logs.some(l => l.x - cx > 0 && l.x - cx < 260);
      if (room.rafts.length) want = false;               // raft rooms: just wait for the raft and ride it
      else if (pondAhead) want = stopped && willGrab(room.vines[0]);
      else if (logNear || (stopped && kid.still > 0.25)) want = jumpGood();
      // looked away: jumps anyway after waiting a while (or right away, without looking)
      if (stopped && kid.still > kid.wait) { want = kidRnd() < KID.careless[L] || want || kid.still > 3; kid.wait = KID.wait[0] + kidRnd() * (KID.wait[1] - KID.wait[0]) + (L ? 0.6 : 0); }
    }
    kid.next -= dt;
    if (kid.next <= 0) { kid.next = (0.5 + kidRnd()) / KID.tapsPerSec; if (kidRnd() < 0.5 && p.mode !== 'ladder') want = true; }   // a tap for no reason
    if (want) { kid.still = 0; kid.late = KID.late[L][0] + kidRnd() * (KID.late[L][1] - KID.late[L][0]); }
    return out;
  }

  // ---- "Show me" (Nov 24): what the demo's hands press (see config.showMe) ----
  // (the pretend child's "a good moment to jump?" from kidPlay, without the dice)
  let demoStill = 0;
  function demoThink(g, hand, t) {
    if (p.dead > 0 || finished || t < 0.3) { demoStill = 0; return; }
    const w = thumbWalk(), cx = p.x + PW / 2;
    let want = false;
    if (p.mode === 'vine') { const tip = vineTip(p.vine, time); want = tip.vx > 60 && landsFar(tip, 1); }
    else if (p.onGround && p.mode === 'walk' && p.y + PH <= GROUND + 2) {
      const stopped = Math.abs(p.vx) < 20;
      demoStill = stopped ? demoStill + 1 / 120 : 0;
      const pondAhead = room.vines.length && cx < (room.pond || room.sand).x0;
      const logNear = room.logs.some(l => l.x - cx > 0 && l.x - cx < 200);
      if (room.rafts.length) want = false;               // (the raft: wait for it, ride it, walk off)
      else if (pondAhead) want = stopped && willGrab(room.vines[0]);
      else if (logNear || demoStill > 0.3) want = jumpGood();
    }
    if (!g.oneThumb) {
      // the left thumb: hold Right while it's fine to walk on (let go to wait), and with every jump
      if (w.dir > 0 || want) { if (!hand.holding('ArrowRight') && !hand.busy('L')) hand.key('ArrowRight', 9); }
      else if (p.onGround) hand.release('ArrowRight');
    }
    if (want && !hand.busy('R')) { demoStill = 0; hand.key('Space', 0.25); }
  }

  // ---------------------------------------------------------------
  // ONE THUMB (Nov 23, new plan point 4, part 3): just the Jump button (for little kids).
  // The explorer walks to the right by himself and WAITS: at the edge of a pond (jump onto a
  // hippo or the vine when you're ready), in front of a sleepy snake, and before quicksand
  // until it has closed for long enough to walk across. At a ladder he climbs down for the
  // hidden treasure, fetches it and climbs back up by himself. Returns { dir, up, down }.
  // ---------------------------------------------------------------
  function thumbWalk() {
    const cx = p.x + PW / 2, feet = p.y + PH, none = { dir: 0, up: false, down: false };
    const hidden = room.ladder && room.treasures.find(t => !t.got && t.y > GROUND);    // the tunnel treasure
    if (p.mode === 'ladder') return { dir: 0, up: !hidden, down: !!hidden };
    if (room.ladder && feet > GROUND + 20) {                                          // down in the tunnel
      if (hidden) return { dir: Math.sign(hidden.x - cx) || 1, up: false, down: false };
      const lx = room.ladder.x;
      return Math.abs(cx - lx) < 12 ? { dir: 0, up: true, down: false } : { dir: Math.sign(lx - cx), up: false, down: false };
    }
    if (!p.onGround) return { dir: p.vx < -50 ? 0 : 1, up: false, down: false };      // (bumped back: don't push into it again)
    if (hidden) {                                                                      // at the top of the ladder: down we go
      const lx = room.ladder.x;
      if (Math.abs(cx - lx) < 12) return { dir: 0, up: false, down: true };
      if (cx < lx) return { dir: 1, up: false, down: false };
    }
    const ahead = cx + 30;                                                            // (he slides ~20 px when he stops)
    if (room.rafts.length && room.pond) {                                             // the raft river:
      const ra = raftAt(room.rafts[0], time), { x0 } = room.pond;
      if (cx < x0 && ahead > x0 - 4 && ra.dock !== -1) return none;                   // wait on the bank until it's docked here
      if (raftUnder(cx, time)) return { dir: 1, up: false, down: false };            // on it: the fence keeps him on, he walks off at the far bank
    }
    if (!groundAt(ahead, time)) return none;                                          // water or open quicksand: wait
    if (room.snakes.some(sn => sn.x - cx > 0 && sn.x - cx < 95)) return none;          // a snake: wait, jump over it
    if (room.sand && cx < room.sand.x0 && ahead > room.sand.x0) {                      // about to step onto quicksand:
      const k = time % diff.sandCycle;                                                 // only if it stays shut long enough
      const shutFor = k < diff.sandOpen ? 0 : diff.sandCycle - k;
      if (shutFor < (room.sand.x1 - cx + PW) / PHYS.run + 0.4) return none;
    }
    return { dir: 1, up: false, down: false };
  }

  // ---- game feel (Nov 22, new plan point 3): the kit's g.juice ----
  // dust puffs at the explorer's feet (dir = puff backwards when jumping)
  function puff(g, dir, n) {
    const col = theme.dark ? ['#d9c8ff', '#9d8cd8'] : ['#ffffff', '#efe0c0'];
    g.juice.dust(p.x + PW / 2, p.y + PH, { to: fx, count: n || 5, colors: col, dir: dir || 0, size: 13 });
  }
  function landed(g) {
    const big = p.vy > 900;
    g.sfx(big ? 'thud' : 'land');
    g.juice.squash('hero').hit(big ? 0.32 : 0.22); ex.anim.shot('land');
    puff(g, 0, big ? 9 : 6);
  }

  function bump(g, word, away, free) {
    ouchLog.push({ k: word, room: roomI, type: room.type, x: Math.round(p.x + PW / 2), t: +time.toFixed(1) });
    p.vx = away * 300; p.vy = -380; p.onGround = false; p.stun = 0.35; p.invuln = 1.2;
    g.sfx('bonk'); popup(word, p.x + PW / 2, p.y - 10, '#ffffff');
    g.juice.stop(0.06); g.juice.shake(5); g.juice.squash('hero').hit(0.3); g.juice.pop('hearts', 0.4);   // (game feel: a tiny pause on the bump)
    if (!free && loseHeart(g)) { p.dead = 0.9; p.splash = null; fx.burst(p.x + PW / 2, p.y + PH / 2, { count: 20, shape: 'star', colors: ['#ffd166', '#ffffff'], speed: 220, size: 11, gravity: 0, life: 0.7 }); }
  }

  // Lose one heart. Returns true when that was the last one.
  //  * Easy: endless tries, but running out of hearts sends you back to the
  //    first room of the adventure (treasures you found stay found).
  //  * Normal / Challenge: running out of hearts uses up a try; no tries left = "Nice try!"
  function loseHeart(g) {
    hearts--;
    g.sfx('hurt');
    hurtFlash = 0.5;
    if (hearts > 0) return false;
    if (tries !== Infinity) tries--;
    if (tries !== Infinity && tries < 0) {
      resume = { id: adv.id, room: roomI, time, got: [] };
      rooms.forEach((r, ri) => r.treasures.forEach((t, ti) => { if (t.got) resume.got.push([ri, ti]); }));
      finished = true;
      g.finish({ win: false, title: 'Nice try!', lines: ['Treasures: ' + got + ' / ' + total, 'Again starts in this room!'], next: false, delay: 900 });
      return true;
    }
    hearts = maxHearts;
    if (tries === Infinity) { backToStart = true; popup('Back to the start!', W / 2, 200, '#ff8fab'); }
    else popup('Out of hearts!', W / 2, 200, '#ff8fab');
    return true;
  }

  function lose(g, how) {
    fell++;
    ouchLog.push({ k: how, room: roomI, type: room.type, x: Math.round(p.x + PW / 2), t: +time.toFixed(1) });
    g.juice.stop(0.05); g.juice.pop('hearts', 0.4);
    p.dead = 0.9; p.splash = how;
    if (how === 'water') { g.sfx('splash'); fx.burst(p.x + PW / 2, GROUND + 50, { count: 22, colors: ['#8ecae6', '#ffffff', theme.water], speed: 260, size: 12, gravity: 500, life: 0.8 }); popup('Splash!', p.x + PW / 2, GROUND, '#8ecae6'); }
    else { g.sfx('sink'); fx.burst(p.x + PW / 2, GROUND + 20, { count: 18, colors: ['#e9c46a', '#f4d58d', '#c9a06b'], speed: 160, size: 11, gravity: 300, life: 0.8 }); popup('Sinky sand!', p.x + PW / 2, GROUND - 20, '#ffd166'); }
    loseHeart(g);
  }

  function checkTreasure(g) {
    for (const t of room.treasures) {
      if (t.got || Math.abs(p.x + PW / 2 - t.x) > 38 || Math.abs(p.y + PH / 2 - t.y) > 50) continue;
      t.got = true; got++;
      g.save.data.treasures = (g.save.data.treasures || 0) + 1; g.store();
      g.sfx('coin'); g.sfx('star');
      fx.burst(t.x, t.y, { count: 14, shape: 'star', colors: ['#ffd166', '#fff3b0', '#ffffff'], speed: 220, size: 12, gravity: 120, life: 0.8 });
      g.juice.sparkle(t.x, t.y, { to: fx, count: 10, size: 13 });           // (game feel: sparkles + a ring, a tiny pause,
      g.juice.stop(0.05); g.juice.flash('#fff3b0', 0.18); g.juice.pop('treasure', 0.45);   //  a golden flash, the counter boings)
      popup('Treasure!', t.x, t.y - 40, '#ffd166');
      if (p.mode === 'walk') ex.anim.shot('yay');
      g.music.stinger('treasure');          // a twinkly jingle on top of the song
    }
  }

  function win(g) {
    finished = true; endAt = now();
    const frac = total ? got / total : 1;
    // trophies and unlocks
    g.achieve('camp');
    if (frac >= 1) g.achieve('all-treasure');
    if (!fell) g.achieve('dry');
    if (adv.id === 'river' && time < 50) g.achieve('speedy');
    if (adv.id === 'dusk') g.achieve('swamp');
    if ((adv.id === 'falls' || adv.id === 'shroom') && ['falls', 'shroom'].every(id => id === adv.id || (g.save.levels[id] || {}).done)) g.achieve('rainbow');
    setTimeout(() => checkUnlocks(g), 1500);
    const medal = frac >= 1 ? 'gold' : frac >= 0.5 ? 'silver' : 'bronze';
    g.sfx('win');
    g.particles.burst(W / 2, 140, { count: 50, shape: 'star', speed: 360, size: 16 });
    g.finish({
      win: true, medal, stars: { gold: 3, silver: 2, bronze: 1 }[medal], time: Math.round(time * 10) / 10,
      score: got * 500 + Math.max(0, Math.round(300 - time)) * 5,
      title: frac >= 1 ? 'All the treasure!' : 'You made it to camp!',
      lines: ['Treasures: ' + got + ' / ' + total, 'Time: ' + time.toFixed(1) + ' s'], next: true, delay: 1200,
    });
  }

  // ---------------------------------------------------------------
  // Drawing
  // ---------------------------------------------------------------
  function render(g, ctx) {
    if (!room) { ctx.fillStyle = '#9ee6ff'; ctx.fillRect(0, 0, W, H); return; }
    const t = time;
    if (finished) animateEnd();                           // (the round is over: the kit stops the steps, he still cheers)
    floatN = g.lite && g.lite() ? 5 : 10;
    drawBackground(ctx, t);
    drawGround(ctx, t);
    for (const s of room.snakes) drawSnake(ctx, s, t);
    for (const l of room.logs) drawLog(ctx, l);
    for (const b of room.bats) drawBat(ctx, b, t);
    for (const tr of room.treasures) if (!tr.got) drawTreasure(ctx, tr, t);
    if (room.camp) drawCamp(ctx, room.camp, t);
    for (const v of room.vines) drawVine(ctx, v, t);
    if (p.dead <= 0 && p.mode !== 'vine') {                // a soft shadow on the floor under the explorer
      const feet = p.y + PH, floor = feet <= GROUND + 6 ? GROUND : TUNNEL, cx = p.x + PW / 2, gap = floor - feet;
      if (gap >= -2 && gap < 220 && (floor === TUNNEL || groundAt(cx, t))) shadow(ctx, cx, floor + 1, 20 * (1 - gap / 300));
    }
    if (p.dead <= 0 && !(p.invuln > 0 && Math.floor(p.invuln * 10) % 2 === 0 && p.stun <= 0)) drawExplorer(ctx, p, t);
    if (p.dead > 0 && p.splash) drawSinking(ctx, t);
    drawBeams(ctx, calmNow() ? 0 : t, 0.45);               // (the temple's light falls on everyone who walks through it)
    fx.draw(ctx);
    drawForeground(ctx, t);
    for (const q of popups) D.popup(ctx, q, { life: 1.1, size: 26 });
    // the film bars (under the hearts and the score): at the start of an adventure, and closing in at camp
    filmOn = film.on && time < FILM_T + 0.5 && D.filmIntro(ctx, W, H, time, Math.max(0, time - FILM_T), { name: film.name, until: FILM_T - 0.4 });
    if (endAt >= 0 && !g.demo) D.filmIntro(ctx, W, H, now() - endAt, 0);
    drawHUD(ctx);
    if (g.state === 'play' && time - roomT > 0.6) buildAhead();   // (paint the next room, one layer a picture)
  }

  // ---------------------------------------------------------------
  // CHARACTERS THAT MOVE (Dec 17, 2026, visual modernization: arcade/motion.js).
  // Everyone in the jungle has an Animator: it blends from one pose to the next, so nothing snaps, and it blinks and looks
  // about by itself. ONLY looks: where you are, what you bump into and when a hippo dives is still decided in step().
  //   a pose = numbers:  f1 f2 / b1 b2 = front / back leg (thigh, shin), a1 a2 / c1 c2 = front / back arm (0 = straight down,
  //   positive = forward and up), bob, lean = the whole body, hx hy tilt = the head
  // ---------------------------------------------------------------
  const pose = (o) => Object.assign({ f1: 0.1, f2: 0.04, b1: -0.1, b2: -0.04, a1: 0.18, a2: 0.4, c1: -0.15, c2: 0.1, bob: 0, lean: 0, hx: 0, hy: 0, tilt: 0 }, o);
  const EX_CLIPS = {
    idle: (t, s) => pose({ a1: 0.18 + Math.sin(s.t * 3) * 0.04, c1: -0.15 - Math.sin(s.t * 3) * 0.04 }),
    run: (t, s) => {
      const q = Math.sin(s.ph), c = Math.abs(Math.cos(s.ph));
      const leg = (u) => { const a = Math.sin(u) * 0.7; return [a, a - 0.15 - Math.max(0, Math.sin(u + 1.4)) * 0.9]; };
      const [f1, f2] = leg(s.ph), [b1, b2] = leg(s.ph + Math.PI);
      return pose({ f1, f2, b1, b2, a1: -q * 0.8, a2: -q * 0.8 + 0.9, c1: q * 0.8, c2: q * 0.8 + 0.9, bob: -c * 2.5, lean: 0.08, hy: c * 1.2, tilt: -0.03 });
    },
    up: (t, s) => pose({ f1: 0.9, f2: -0.2, b1: -0.25, b2: 0.1, a1: 1.9, a2: 2.3, c1: -0.9, c2: -1.6, lean: s.lean || 0, tilt: -0.08 }),       // one knee tucked, reaching
    down: (t, s) => pose({ f1: 0.35, f2: 0.05, b1: -0.35, b2: -0.1, a1: 1.9 + Math.sin(s.t * 17) * 0.2, a2: 2.2 + Math.sin(s.t * 17) * 0.2,
      c1: -1.9 - Math.sin(s.t * 17 + 1) * 0.2, c2: -2.2 - Math.sin(s.t * 17 + 1) * 0.2, lean: s.lean || 0, tilt: 0.06 }),                   // arms paddling, legs reach for the ground
    vine: (t, s) => pose({ f1: -0.5 - s.sw * 0.3, f2: -0.1 - s.sw * 0.5, b1: -0.2 - s.sw * 0.3, b2: 0.3 - s.sw * 0.45,
      a1: Math.PI - 0.12, a2: Math.PI - 0.05, c1: -Math.PI + 0.12, c2: -Math.PI + 0.05, tilt: -0.06 - s.sw * 0.06 }),                     // both hands on the handle, legs trailing
    ladder: (t, s) => { const q = Math.sin(s.climb || 0) * 0.4; return pose({ f1: 0.5 + q, f2: -0.3, b1: 0.5 - q, b2: -0.3,
      a1: Math.PI - 0.5 + q, a2: Math.PI - 0.1 + q * 0.75, c1: Math.PI - 0.5 - q, c2: Math.PI - 0.1 - q * 0.75, hx: q * 1.5 }); },
    hurt: (t, s) => pose({ f1: 0.4, f2: 0.1, b1: -0.3, b2: -0.5, a1: 2.1 + Math.sin(s.t * 30) * 0.3, a2: 2.5, c1: -2.1 - Math.sin(s.t * 30) * 0.3, c2: -2.5, lean: -0.12, tilt: -0.1 }),
    // standing on a hippo or the raft: knees soft, arms out, finding his balance
    ride: (t, s) => { const q = Math.sin(s.t * 2.3); return pose({ f1: 0.35, f2: -0.12, b1: -0.3, b2: -0.4, a1: 1.25 + q * 0.25, a2: 1.5 + q * 0.3, c1: -1.25 + q * 0.25, c2: -1.5 + q * 0.3, bob: 1, lean: q * 0.04, tilt: -q * 0.07 }); },
    cheer: (t, s) => { const q = Math.sin(t * 16) * 0.22, hop = Math.abs(Math.sin(t * 7)); return pose({ f1: 0.2 + hop * 0.3, f2: -0.1 * hop, b1: -0.2 - hop * 0.2, b2: -0.2 - hop * 0.4, a1: 2.05 + q, a2: 2.35 + q, c1: -2.05 + q, c2: -2.35 + q, bob: -hop * 7, tilt: Math.sin(t * 7) * 0.06 }); },
  };
  const hill = (k) => Math.sin(Math.PI * Math.max(0, Math.min(1, k)));
  const EX_SHOTS = {
    land: { secs: 0.3, in: 0.04, out: 0.2, pose: () => ({ f1: 0.6, f2: -0.45, b1: -0.15, b2: -0.8, a1: 1.1, a2: 1.35, c1: -1.1, c2: -1.35, bob: 3, hy: 2 }) },            // knees soak it up
    look: { secs: 2, in: 0.25, out: 0.3, pose: (q) => ({ hx: Math.sin(q * Math.PI * 2) * 2.5, tilt: Math.sin(q * Math.PI * 2) * 0.12, bob: -0.5 }) },
    wave: { secs: 1.6, in: 0.2, out: 0.25, pose: (q, t) => ({ a1: 1.8, a2: 2.4 + Math.sin(t * 14) * 0.45, tilt: -0.1, hy: -0.5 }) },                                    // hello!
    stretch: { secs: 1.7, in: 0.35, out: 0.35, pose: (q) => ({ a1: 2.1 + 0.15 * hill(q), a2: 2.6, c1: -2.1 - 0.15 * hill(q), c2: -2.6, hy: -2 * hill(q), tilt: -0.1 * hill(q) }) },
    hum: { secs: 2.2, in: 0.2, out: 0.25, pose: (q, t) => ({ tilt: Math.sin(t * 6) * 0.13, a1: 0.35 + Math.sin(t * 6) * 0.3, c1: -0.35 + Math.sin(t * 6) * 0.3, f2: 0.04 + Math.max(0, Math.sin(t * 12)) * 0.22 }) },   // humming a tune, tapping a foot
    yay: { secs: 0.8, in: 0.07, out: 0.2, pose: (q, t) => ({ a1: 2.05 + Math.sin(t * 18) * 0.2, a2: 2.35, c1: -2.05 + Math.sin(t * 18) * 0.2, c2: -2.35, hy: -1 }) },      // got the treasure!
  };
  const newAnim = (clips, shots, idle, seed, blend) => new Arcade.motion.Animator({ clips, shots, idle, seed, blend });
  // ex = the explorer's own extras next to his Animator: turn = -1..1 (turning round), lx ly = where his eyes look, hat = it lifts as he falls,
  // pack + scarf = they lag behind, hang = his body's angle on the vine, ox oy rot = what's left of the jump from one
  // place to another (onto the handle, off the vine), which melts away, sink = how far the hippo under him gives way
  const ex = { anim: newAnim(EX_CLIPS, EX_SHOTS, ['look', 'wave', 'stretch', 'hum'], 23, 0.1), v: null };
  let film = { on: false, name: '' }, filmLast = '', filmOn = false, endAt = -1, endWas = 0;
  const FILM_T = 1.8, now = () => performance.now() / 1000;
  const glide = (a, b, k) => a + (b - a) * Math.min(1, k);
  const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
  function resetLife() {
    ex.anim.reset('idle'); ex.v = null; endAt = -1; endWas = 0;
    Object.assign(ex, { turn: 1, lx: 0, ly: 0, hat: 0, pack: 0, scarf: 0, hang: 0, ox: 0, oy: 0, rot: 0, sink: 0, climb: 0, was: 'walk', fx: null, fy: null });
    for (const q of dust) q.ox = q.oy = q.vx = q.vy = 0;
  }
  const onHippo = () => p.onGround && p.mode === 'walk' && p.y + PH <= GROUND + 2 && room.hippos.find(h => Math.abs(p.x + PW / 2 - h.cx) < 44 && hippoUp(h, time) > 0.6) || null;
  function exState(pl) {
    if ((pl.stun || 0) > 0) return 'hurt';
    if (pl.mode === 'vine' || pl.mode === 'ladder') return pl.mode;
    if (!pl.onGround) return pl.vy < 0 ? 'up' : 'down';
    if (pl === p && finished && endAt >= 0) return 'cheer';
    if (Math.abs(pl.vx) > 20) return 'run';
    if (pl === p && (onHippo() || raftUnder(p.x + PW / 2, time))) return 'ride';
    return 'idle';
  }
  // what he looks at: the nearest treasure, animal, log or raft (so a child sees what matters too); else life's own little glances
  function watching() {
    const cx = p.x + PW / 2, cy = p.y + 8, under = p.y + PH > GROUND + 20;
    let best = null, bd = 1e9;
    const see = (x, y, far) => { const d = Math.hypot(x - cx, y - cy); if (d < far && d < bd) { bd = d; best = [x, y]; } };
    for (const q of room.treasures) if (!q.got && under === q.y > GROUND) see(q.x, q.y, 330);
    if (under) for (const q of room.bats) see(q.x, q.y, 220);
    else {
      for (const q of room.snakes) see(q.x, GROUND - 40, 200);
      for (const q of room.logs) see(q.x, GROUND - 20, 260);
      for (const q of room.hippos) see(q.cx, GROUND, 200);
      for (const q of room.vines) { const tip = vineTip(q, time); if (p.vine !== q) see(tip.x, tip.y, 320); }
      for (const q of room.rafts) see(raftAt(q, time).x, GROUND, 400);
    }
    return best && [clampN((best[0] - cx) / 60, -1, 1), clampN((best[1] - cy) / 60, -1, 1)];
  }

  // ---- the animals: each gets its own little life the first time it's needed ----
  const HIPPO_CLIPS = {
    idle: () => ({ yawn: 0, puff: 0, lid: 0, ear: 0, perk: 0 }),
    carry: () => ({ yawn: 0, puff: 0, lid: 0, ear: 0, perk: 0.22 }),         // somebody's standing on me!
    breath: () => ({ yawn: 0, puff: 1, lid: 0, ear: 0, perk: -0.15 }),       // a deep breath: about to dive (you can see it coming)
    dip: () => ({ yawn: 0, puff: 1, lid: 1, ear: 0, perk: -0.3 }),
  };
  const HIPPO_SHOTS = { yawn: { secs: 1.5, in: 0.2, out: 0.3, pose: (q) => ({ yawn: hill(q) }) }, wiggle: { secs: 0.8, pose: () => ({ ear: 0.3 }) } };
  function hippoLife(h) {
    if (!h.life) { h.life = { A: newAnim(HIPPO_CLIPS, HIPPO_SHOTS, ['yawn', 'wiggle'], Math.round(h.cx) + 3), sink: 0, lx: 0, ly: 0, on: false }; h.life.A.step(0); h.life.A.nextIdle = 1.5 + h.ph; }
    return h.life;
  }
  const SNAKE_CLIPS = {
    idle: () => ({ rise: 0, eye: 0, mouth: 0, jit: 0 }),                     // fast asleep
    watch: () => ({ rise: 1, eye: 1, mouth: 0, jit: 0 }),                    // you're near: it looks at you
    duck: () => ({ rise: -0.2, eye: 1, mouth: 0, jit: 0 }),                  // you're flying over it!
  };
  const SNAKE_SHOTS = {
    peek: { secs: 2.4, in: 0.35, out: 0.4, pose: (q) => ({ rise: 0.8, eye: q > 0.12 && q < 0.88 ? 1 : 0.2 }) },
    hiss: { secs: 0.9, in: 0.05, out: 0.3, pose: () => ({ rise: 1.25, eye: 1.2, mouth: 1, jit: 1 }) },
  };
  function snakeLife(s) {
    if (!s.life) { s.life = { A: newAnim(SNAKE_CLIPS, SNAKE_SHOTS, ['peek'], Math.round(s.x) + 5, 0.22), face: -1, lx: 0, ly: 0 }; s.life.A.step(0); }
    return s.life;
  }
  const BAT_CLIPS = { fly: () => ({ eek: 0 }) }, BAT_SHOTS = { eek: { secs: 0.8, in: 0.05, out: 0.25, pose: () => ({ eek: 1 }) } };
  function batLife(b) {
    if (!b.life) { b.life = { A: newAnim(BAT_CLIPS, BAT_SHOTS, [], Math.round(b.ph * 7) + 9), flap: null, turn: 1, tilt: 0, lx: 0, ly: 0 }; b.life.A.step(0); }
    return b.life;
  }
  // an animal's eyes follow your explorer when he's near (else they just look about)
  function eyesOn(l, x, y, far, dt) {
    const dx = p.x + PW / 2 - x, dy = p.y + 10 - y, near = p.dead <= 0 && Math.hypot(dx, dy) < far, L = l.A.life;
    l.lx = glide(l.lx, near ? clampN(dx / 60, -1, 1) : L.lookX, dt * 10); l.ly = glide(l.ly, near ? clampN(dy / 60, -1, 1) : L.lookY, dt * 10);
    return near;
  }
  // a vine feels it when you grab on or let go: a wave runs down it, and the small vines in the leaves shake too
  function vineKick(v, k) {
    const calm = calmNow();
    v.rip = calm ? 0 : k; v.wp = 0;
    if (!calm && cvMid && cvMid.hangers) for (const q of cvMid.hangers) q.v += (q.x % 2 < 1 ? 1 : -1) * 0.7 * k;
  }
  function vineTick(v, dt) {
    const on = p.vine === v, da = v.A * v.w * Math.cos(time * v.w + v.ph), calm = calmNow();
    const D1 = calm ? 18 : 6;
    v.bv = (v.bv || 0) + ((da * (on ? 5 : 15) - (v.bend || 0)) * 70 - (v.bv || 0) * D1) * dt; v.bend = (v.bend || 0) + v.bv * dt;
    v.dv = (v.dv || 0) + (((on ? 5 : 0) - (v.dip || 0)) * 160 - (v.dv || 0) * (calm ? 25 : 8)) * dt; v.dip = (v.dip || 0) + v.dv * dt;
    v.rip = (v.rip || 0) * Math.exp(-dt * 2.2); v.wp = (v.wp || 0) + dt * 18;
  }
  // the thin vines in the leaves: jump through one and it swings
  let hangerHits = 0;
  const hangerState = () => ({ n: cvMid && cvMid.hangers ? cvMid.hangers.length : 0, swing: cvMid && cvMid.hangers ? Math.max(0, ...cvMid.hangers.map(q => Math.abs(q.a))) : 0, hits: hangerHits,
    at: cvMid && cvMid.hangers ? cvMid.hangers.map(q => [Math.round(q.x / (1 + PAR_MID * 2 / W)), Math.round(q.len + 46)]) : [] });
  function hangerTick(dt) {
    if (!cvMid || !cvMid.hangers) return;
    const cx = p.x + PW / 2, off = PAR_MID * 2 * clampN(cx / W, 0, 1), drag = calmNow() ? 7 : 1.6;
    for (const q of cvMid.hangers) {
      const ex2 = q.x - off + Math.sin(q.a) * q.len;
      if (p.dead <= 0 && p.y - 12 < 46 + q.len && Math.abs(cx - ex2) < 24 && Math.abs(p.vx) > 30) {
        if (!q.hit) { q.hit = true; hangerHits++; q.v += clampN(p.vx / 280, -1.4, 1.4) * 2; }
      } else q.hit = false;
      q.v += (-q.a * 14 - q.v * drag) * dt; q.a = clampN(q.a + q.v * dt, -0.9, 0.9);
    }
  }

  // ---- one step of everybody's animation (after the rules have moved them) ----
  function animate(dt) {
    if (!p || !room) return;
    const A = ex.anim, st = exState(p), cx = p.x + PW / 2;
    // from one way of moving to another: keep him where he was and let the difference melt away
    const tip = p.vine && vineTip(p.vine, time);
    if (p.mode !== ex.was) {
      if (p.mode === 'vine') { ex.ox = ex.fx == null ? 0 : ex.fx - tip.x; ex.oy = ex.fy == null ? 0 : ex.fy - (tip.y + 50); ex.hang = 0; ex.hv = 0; }
      else if (ex.was === 'vine' && p.dead <= 0) { ex.ox = ex.fx - cx; ex.oy = ex.fy - (p.y + PH); ex.rot = -ex.hang; }
      ex.was = p.mode;
    }
    const melt = Math.exp(-dt * 15); ex.ox *= melt; ex.oy *= melt; ex.rot *= Math.exp(-dt * 8);
    if (Math.abs(ex.rot) < 0.004) ex.rot = 0;
    if (tip) {                                             // the body hangs from the handle on a spring
      ex.hv = (ex.hv || 0) + ((tip.a * 0.8 - ex.hang) * 90 - ex.hv * (calmNow() ? 19 : 6)) * dt; ex.hang += ex.hv * dt;
      ex.fx = tip.x + Math.sin(ex.hang) * 50; ex.fy = tip.y + Math.cos(ex.hang) * 50;
    } else { ex.fx = cx + ex.ox; ex.fy = p.y + PH + ex.oy; }
    if (p.mode === 'ladder') ex.climb += Math.abs(p.vy) * dt * 0.05;         // (hands and feet only move while he climbs)
    A.play(st);
    if (A.shotOn && st !== 'idle' && !['land', 'yay'].includes(A.shotOn.name)) A.stopShot();   // (off you go: stop waving)
    if (A.shotOn && (st === 'vine' || st === 'ladder' || st === 'hurt')) A.shotOn = null;      // (hands are busy)
    if (A.shotOn && A.shotOn.name === 'land' && st === 'up') A.stopShot();
    const sw = tip ? clampN(tip.vx / 500, -1, 1) * p.face : 0;
    const v = ex.v = A.step(dt, { ph: p.run, t: time, climb: ex.climb, sw: A.follow('legs', sw, 45, 5), lean: clampN(p.vx / 2200, -0.12, 0.12) * p.face });
    const fast = Math.abs(p.vx) / PHYS.run, vy = p.onGround || tip ? 0 : clampN(p.vy / 400, -1, 1.5);
    v.lean += (fast - A.follow('lean', fast, 150, 11)) * 0.14;               // a quick stop tips him forward and back again
    ex.hat = Math.max(0, A.follow('hat', Math.max(0, vy) * 4, 260, 12));
    ex.pack = clampN(A.follow('pack', -vy * 2.5, 220, 9) + (st === 'run' ? Math.sin(p.run * 2) * 1.2 : 0), -4, 4);
    ex.scarf = A.follow('scarf', clampN(fast * 0.5 + vy * 0.5, -0.5, 0.9), 90, 6) + (st === 'run' || vy ? Math.sin(time * 18) * 0.14 : 0);
    ex.turn = glide(ex.turn, p.face, dt * 18);
    const w = watching(), L = A.life;
    ex.lx = glide(ex.lx, w ? w[0] * p.face : L.lookX * 0.7, dt * 9); ex.ly = glide(ex.ly, w ? w[1] : L.lookY * 0.7, dt * 9);

    const under = onHippo(); ex.sink = 0;
    for (const h of room.hippos) {
      const l = hippoLife(h), on = under === h, up = hippoUp(h, time);
      l.A.play(up < 0.95 ? 'dip' : hippoSoon(h, time) ? 'breath' : on ? 'carry' : 'idle');
      if (l.A.shotOn && l.A.now !== 'idle') l.A.stopShot();
      l.sink = clampN(l.A.follow('sink', on ? 5 : 0, 150, 9), -4, 11);
      if (on !== l.on) { l.on = on; if (l.A.springs.sink) l.A.springs.sink.v += on ? 70 : -40; }       // plop! / back up it comes
      l.A.step(dt); eyesOn(l, h.cx, GROUND, 280, dt);
      if (on) ex.sink = Math.max(0, l.sink * 0.6);
    }
    for (const s of room.snakes) {
      const l = snakeLife(s), dx = cx - s.x, near = p.dead <= 0 && Math.abs(dx) < 190;
      l.A.play(near ? (!p.onGround && Math.abs(dx) < 75 ? 'duck' : 'watch') : 'idle');
      if (l.A.shotOn && l.A.shotOn.name === 'peek' && near) l.A.shotOn = null;
      l.A.step(dt); eyesOn(l, s.x, GROUND - 45, 230, dt);
      l.face = glide(l.face, near && Math.abs(dx) > 14 ? Math.sign(dx) : near ? l.face : -1, dt * 9);
    }
    for (const b of room.bats) {
      const l = batLife(b), vx = Math.cos(time * 0.9 + b.ph), vy2 = Math.cos(time * 3 + b.ph);
      l.flap = (l.flap || 0) + dt * (16 - vy2 * 6);                         // (beats faster on the way up)
      l.turn = glide(l.turn, vx >= 0 ? 1 : -1, dt * 12); l.tilt = glide(l.tilt, vx * 0.14, dt * 8);
      l.A.step(dt); eyesOn(l, b.x, b.y, 260, dt);
    }
    for (const q of room.vines) vineTick(q, dt);
    hangerTick(dt); stirDust(dt);
  }
  // the round is over: the kit stops the game's steps, so this runs on the real clock while the results are on their way
  function animateEnd() {
    const t = now(), dt = endWas ? Math.min(0.05, t - endWas) : 0; endWas = t;
    for (let left = dt; left > 0; left -= 1 / 60) animate(Math.min(left, 1 / 60));
  }

  // ---------------------------------------------------------------
  // SNES-style art. The parts that never move (sky, far hills, trees,
  // the dirt and the path) are painted ONCE per room onto hidden canvases
  // ("caches"), then copied to the screen each frame. That keeps it fast
  // even with lots of detail. The far layers slide a little as you walk
  // ("parallax"), so the jungle looks deep.
  // ---------------------------------------------------------------
  let artKey = '', cvFar = null, cvMid = null, cvGround = null;
  const ART_SCALE = 2;                                   // caches are drawn at 2x so they stay sharp
  const PAR_FAR = 30, PAR_MID = 70;                      // how far the far / middle layers slide (px)
  function mkCanvas(w, h) {
    const c = document.createElement('canvas'); c.width = w * ART_SCALE; c.height = h * ART_SCALE;
    const x = c.getContext('2d'); x.scale(ART_SCALE, ART_SCALE); x.lineJoin = 'round'; x.lineCap = 'round';
    return [c, x];
  }
  // mix two colors: k = 0 gives a, 1 gives b
  function mix(a, b, k) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const ch = (s) => Math.round(((pa >> s) & 255) * (1 - k) + ((pb >> s) & 255) * k);
    return '#' + ((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0');
  }
  const light = (c, k) => mix(c, '#ffffff', k), dark = (c, k) => mix(c, '#1e1410', k);
  // a tiny repeatable random number maker, so a room always looks the same
  function seeded(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

  // Rainbow Falls' two waterfalls (in the far layer's own x: it is W + 2 * PAR_FAR wide)
  const FALLS = [{ x: 250, top: GROUND - 250 }, { x: 760, top: GROUND - 210 }];
  // Mushroom Hollow: a giant mushroom where a tree trunk would be (a pale stalk with a frilly
  // ring, and a big spotty cap), painted into the middle layer
  const CAPS = ['#ef476f', '#ff9f1c', '#c77dff', '#4cc9f0', '#f15bb5', '#ffd166'];
  function bigShroom(x, tx, tw, k, rnd) {
    const top = 110 + rnd() * 50, cw = 74 + rnd() * 24, col = CAPS[(k + roomI) % CAPS.length];
    const sg = x.createLinearGradient(tx - tw / 2, 0, tx + tw / 2, 0);
    sg.addColorStop(0, dark(theme.trunk, 0.2)); sg.addColorStop(0.55, theme.trunk); sg.addColorStop(1, light(theme.trunk, 0.4));
    x.fillStyle = sg; x.strokeStyle = INK; x.lineWidth = 4;
    x.beginPath(); x.moveTo(tx - tw / 2, top); x.lineTo(tx - tw / 2 - 4, GROUND - 10);
    x.quadraticCurveTo(tx - tw / 2 - 8, GROUND, tx - tw / 2 - 18, GROUND + 2); x.lineTo(tx + tw / 2 + 18, GROUND + 2);
    x.quadraticCurveTo(tx + tw / 2 + 8, GROUND, tx + tw / 2 + 4, GROUND - 10); x.lineTo(tx + tw / 2, top); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = light(theme.trunk, 0.3); x.beginPath(); x.ellipse(tx, top + 40, tw * 0.9, 9, 0, 0, 7); x.fill(); x.stroke();   // the frilly ring
    const cg = x.createLinearGradient(0, top - cw * 0.6, 0, top + 10);
    cg.addColorStop(0, light(col, 0.3)); cg.addColorStop(1, dark(col, 0.12));
    x.fillStyle = cg; x.beginPath(); x.moveTo(tx - cw, top + 8);
    x.bezierCurveTo(tx - cw, top - cw * 0.75, tx + cw, top - cw * 0.75, tx + cw, top + 8);
    x.quadraticCurveTo(tx, top + 22, tx - cw, top + 8); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = '#ffffff';                                                       // white spots
    for (const [dx, dy, r] of [[-0.5, -0.2, 0.16], [0.1, -0.42, 0.13], [0.55, -0.12, 0.15], [-0.12, -0.05, 0.09]]) {
      x.beginPath(); x.ellipse(tx + dx * cw, top + dy * cw, r * cw, r * cw * 0.8, 0, 0, 7); x.fill();
    }
    x.fillStyle = 'rgba(255,255,255,0.35)'; x.beginPath(); x.ellipse(tx - cw * 0.45, top - cw * 0.38, cw * 0.22, cw * 0.08, -0.5, 0, 7); x.fill();
  }

  // (Nov 25, point 9 part 2: painting a room's three layers took a long moment (a hitch, the worst frame of the game),
  //  right when you walked into the next room. So the painting is split into 3 steps (artSteps: far, middle, ground),
  //  and while you play a room, the NEXT room is painted ahead, one step per picture (buildAhead). Walking in then
  //  just swaps the pictures over. Going back, or a jump to another room, still paints it at once like before.)
  function buildArt() {
    const key = adv.id + ':' + roomI;
    if (key === artKey) return;
    if (ahead && ahead.key === key && ahead.done && !hook.busy) {        // painted ahead: just swap it in
      ({ cvFar, cvMid, cvGround } = ahead); artKey = key; ahead = null; artStats.swapped++;
      return;
    }
    const steps = artSteps();
    while (!steps.next().done) { /* all 3 steps right now */ }
    artKey = key; artStats.painted++;
  }
  let ahead = null;                                        // the next room being painted: { key, room, steps, done, cvFar... }
  const artStats = { swapped: 0, painted: 0 };             // (tests: rooms swapped in ready / painted on the spot)
  function buildAhead() {
    if (!adv || !rooms || hook.busy) return;
    const ni = roomI + 1;
    if (ni >= rooms.length) return;
    const key = adv.id + ':' + ni;
    if (artKey === key) return;
    if (!ahead || ahead.key !== key) ahead = { key, ri: ni, steps: null, done: false };
    if (ahead.done) {
      // (one more picture: find the painted rows of the two layers D.layer copies now, not when you walk in)
      if (!ahead.banded) { D.band(ahead.cvMid); D.band(ahead.cvGround); ahead.banded = true; }
      return;
    }
    // paint one step with the next room "in place" (the painting reads roomI / room), then put everything back
    const was = { roomI, room, cvFar, cvMid, cvGround };
    roomI = ahead.ri; room = rooms[ahead.ri];
    cvFar = ahead.cvFar; cvMid = ahead.cvMid; cvGround = ahead.cvGround;
    try {
      if (!ahead.steps) ahead.steps = artSteps();
      ahead.done = !!ahead.steps.next().done;
      Object.assign(ahead, { cvFar, cvMid, cvGround });
    } finally {
      ({ roomI, room, cvFar, cvMid, cvGround } = was);
    }
  }
  function* artSteps() {
    const rnd = seeded(roomI * 977 + adv.id.length * 131 + 7);
    // ---- far layer: sky, soft glow, two rows of hazy hills ----
    const FW = W + PAR_FAR * 2;
    let x;
    [cvFar, x] = mkCanvas(FW, GROUND);
    // Sunset Swamp gets later room by room (dusk = 0 in the first room, 1 in the last): the sky goes
    // from pink to a deep purple, the glow sinks lower and the far hills get darker (see duskK()).
    const dk = duskK(), sky0 = mix(theme.sky[0], NIGHT[0], dk * 0.85), sky1 = mix(theme.sky[1], NIGHT[1], dk * 0.6);
    const sky = x.createLinearGradient(0, 0, 0, GROUND);
    sky.addColorStop(0, sky0); sky.addColorStop(0.7, sky1); sky.addColorStop(1, light(sky1, 0.3 - dk * 0.15));
    x.fillStyle = sky; x.fillRect(0, 0, FW, GROUND);
    const glow = x.createRadialGradient(FW * 0.7, 110 + dk * 150, 10, FW * 0.7, 110 + dk * 150, 320);
    glow.addColorStop(0, dk ? 'rgba(255,190,140,0.6)' : 'rgba(255,255,240,0.55)'); glow.addColorStop(1, 'rgba(255,255,240,0)');
    x.fillStyle = glow; x.fillRect(0, 0, FW, GROUND);
    const hazy = mix(theme.far, theme.sky[1], 0.6), hazy2 = mix(theme.far, theme.sky[1], 0.3);
    if (theme.falls) {                                     // Rainbow Falls: a soft rainbow behind everything
      const rx = FW * 0.48, ry = GROUND - 40;
      ['#ff8fa3', '#ffc078', '#ffe680', '#9be59b', '#8fd0ff', '#b9a2ff'].forEach((c, i) => {
        x.strokeStyle = c; x.globalAlpha = 0.5; x.lineWidth = 14;
        x.beginPath(); x.arc(rx, ry, 300 - i * 14, Math.PI, 0); x.stroke();
      });
      x.globalAlpha = 1;
    }
    // farthest: rounded mountains
    x.fillStyle = hazy; x.beginPath(); x.moveTo(0, GROUND);
    for (let k = 0; k <= 6; k++) { const mx = k * FW / 6; x.quadraticCurveTo(mx - FW / 12, GROUND - 170 - rnd() * 70, mx, GROUND - 90 - rnd() * 30); }
    x.lineTo(FW, GROUND); x.fill();
    if (adv.theme === 'temple' || adv.theme === 'dusk') {     // a stepped temple far away
      const tx = 120 + rnd() * (FW - 300), c = mix(theme.far, theme.sky[1], 0.45);
      for (let s = 0; s < 4; s++) { x.fillStyle = s % 2 ? light(c, 0.08) : c; x.fillRect(tx + s * 18, GROUND - 120 - s * 26, 180 - s * 36, 30); }
      x.fillStyle = dark(c, 0.15); x.fillRect(tx + 78, GROUND - 210, 24, 18);
    }
    if (theme.falls) {                                     // two cliffs with waterfalls tumbling down them
      for (const f of FALLS) {
        const c = mix(theme.far, theme.sky[1], 0.25);
        x.fillStyle = c; x.beginPath(); x.moveTo(f.x - 80, GROUND); x.lineTo(f.x - 70, f.top + 26);
        x.quadraticCurveTo(f.x - 66, f.top, f.x - 30, f.top); x.lineTo(f.x + 34, f.top); x.quadraticCurveTo(f.x + 70, f.top, f.x + 74, f.top + 30);
        x.lineTo(f.x + 84, GROUND); x.fill();
        x.fillStyle = light(c, 0.18); x.fillRect(f.x - 60, f.top + 6, 30, 8);               // a sunny ledge
        const wg = x.createLinearGradient(0, f.top, 0, GROUND);
        wg.addColorStop(0, '#d8f6ff'); wg.addColorStop(1, '#9fdcf5');
        x.fillStyle = wg; x.beginPath(); x.moveTo(f.x - 20, f.top - 2); x.quadraticCurveTo(f.x - 28, f.top + 12, f.x - 24, GROUND);
        x.lineTo(f.x + 26, GROUND); x.quadraticCurveTo(f.x + 30, f.top + 12, f.x + 22, f.top - 2); x.fill();
        x.fillStyle = 'rgba(255,255,255,0.8)';                                              // foam where it lands
        for (let k = -3; k <= 3; k++) { x.beginPath(); x.arc(f.x + k * 13, GROUND - 52 + Math.abs(k) * 2, 15 - Math.abs(k) * 1.5, 0, 7); x.fill(); }
      }
    }
    if (theme.shrooms) {                                   // Mushroom Hollow: giant mushrooms far away
      for (let k = 0; k < 5; k++) {
        const mx = 60 + k * FW / 5 + rnd() * 80, mh = 120 + rnd() * 70, mw = 50 + rnd() * 30;
        x.fillStyle = mix(theme.trunk, theme.sky[1], 0.45); x.fillRect(mx - 9, GROUND - mh, 18, mh);
        x.fillStyle = mix(['#ef476f', '#ff9f1c', '#b5179e', '#4cc9f0'][k % 4], theme.sky[1], 0.55);
        x.beginPath(); x.ellipse(mx, GROUND - mh + 4, mw, mw * 0.55, 0, Math.PI, 0); x.fill();
      }
    }
    // nearer: a row of bushy treetops
    x.fillStyle = hazy2;
    for (let k = -1; k < 14; k++) { x.beginPath(); x.arc(k * 80 + rnd() * 30, GROUND - 40 - rnd() * 40, 46 + rnd() * 26, 0, 7); x.fill(); }
    x.fillRect(0, GROUND - 46, FW, 46);
    x.fillStyle = 'rgba(255,255,255,0.18)';                 // misty band at the bottom
    x.fillRect(0, GROUND - 40, FW, 40);

    // ---- middle layer: big tree trunks with roots, leafy clusters, hanging vines ----
    const MW = W + PAR_MID * 2;
    yield;                                                 // (step 1 done: the far layer)
    [cvMid, x] = mkCanvas(MW, GROUND + 4);
    const trunks = [];
    for (let k = 0; k < 6; k++) {
      const tx = 40 + k * 190 + rnd() * 60;
      if (room.vines.some(v => Math.abs(v.px + PAR_MID - tx) < 90)) continue;
      trunks.push(tx);
      const tw = 26 + rnd() * 12;
      if (theme.shrooms) { bigShroom(x, tx, tw, k, rnd); continue; }
      const tg = x.createLinearGradient(tx - tw / 2, 0, tx + tw / 2, 0);
      tg.addColorStop(0, dark(theme.trunk, 0.35)); tg.addColorStop(0.55, theme.trunk); tg.addColorStop(1, light(theme.trunk, 0.2));
      x.fillStyle = tg; x.strokeStyle = INK; x.lineWidth = 4;
      x.beginPath(); x.moveTo(tx - tw / 2, 30); x.lineTo(tx - tw / 2, GROUND - 14);
      x.quadraticCurveTo(tx - tw / 2 - 6, GROUND, tx - tw / 2 - 20, GROUND + 2); x.lineTo(tx + tw / 2 + 20, GROUND + 2);
      x.quadraticCurveTo(tx + tw / 2 + 6, GROUND, tx + tw / 2, GROUND - 14); x.lineTo(tx + tw / 2, 30); x.closePath(); x.fill(); x.stroke();
      x.strokeStyle = dark(theme.trunk, 0.3); x.lineWidth = 2;   // bark lines
      for (let b = 0; b < 7; b++) { const by = 60 + rnd() * (GROUND - 90); x.beginPath(); x.moveTo(tx - tw * 0.3, by); x.quadraticCurveTo(tx, by + 8, tx + tw * 0.25, by + 2); x.stroke(); }
    }
    const cluster = (cx, cy, r, base) => {                 // a puffy leaf cluster: outline, base, light top, shine
      const parts = [[0, 0, r], [-r * 0.7, r * 0.15, r * 0.7], [r * 0.7, r * 0.2, r * 0.72], [-r * 0.3, -r * 0.45, r * 0.65], [r * 0.35, -r * 0.4, r * 0.6]];
      x.fillStyle = INK; for (const [dx, dy, rr] of parts) { x.beginPath(); x.arc(cx + dx, cy + dy, rr + 3.5, 0, 7); x.fill(); }
      x.fillStyle = dark(base, 0.15); for (const [dx, dy, rr] of parts) { x.beginPath(); x.arc(cx + dx, cy + dy, rr, 0, 7); x.fill(); }
      x.fillStyle = base; for (const [dx, dy, rr] of parts) { x.beginPath(); x.arc(cx + dx - rr * 0.12, cy + dy - rr * 0.15, rr * 0.82, 0, 7); x.fill(); }
      x.fillStyle = light(base, 0.3); for (const [dx, dy, rr] of parts.slice(3)) { x.beginPath(); x.arc(cx + dx - rr * 0.3, cy + dy - rr * 0.35, rr * 0.35, 0, 7); x.fill(); }
    };
    if (!theme.shrooms) for (const tx of trunks) { cluster(tx - 30, 50, 34, theme.leaf2); cluster(tx + 26, 70, 30, theme.leaf); }
    // hanging vines: only WHERE they hang is worked out here; they're drawn live (drawHangers), so they can sway
    cvMid.hangers = [];
    for (let k = 0; k < 7; k++) cvMid.hangers.push({ x: rnd() * MW, len: 80 + rnd() * 100, a: 0, v: 0, ph: k * 1.7 });
    // the canopy along the top
    for (let k = -1; k < 15; k++) cluster(k * 74 + rnd() * 20, 4 + rnd() * 12, 40 + rnd() * 16, k % 2 ? theme.leaf : theme.leaf2);

    if (dk) {                                              // dusk: wash the far + middle layers purple
      for (const [c, k] of [[cvFar, 0.32], [cvMid, 0.24]]) {
        const cx = c.getContext('2d'); cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0);
        cx.globalCompositeOperation = 'source-atop'; cx.globalAlpha = dk * k; cx.fillStyle = NIGHT[0]; cx.fillRect(0, 0, c.width, c.height);
        cx.restore();
      }
    }

    // ---- ground: deep dirt with layers, rocks and roots; the tunnel; the path with grass ----
    yield;                                                 // (step 2 done: the middle layer)
    [cvGround, x] = mkCanvas(W, H);
    const dg = x.createLinearGradient(0, GROUND, 0, H);
    dg.addColorStop(0, theme.deep); dg.addColorStop(1, dark(theme.deep, 0.3));
    x.fillStyle = dg; x.fillRect(0, GROUND, W, H - GROUND);
    for (let b = 0; b < 4; b++) {                          // wavy soil layers
      const by = GROUND + 70 + b * 38;
      x.fillStyle = b % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
      x.beginPath(); x.moveTo(0, by);
      for (let wx = 0; wx <= W; wx += 60) x.quadraticCurveTo(wx + 30, by + (rnd() - 0.5) * 16, wx + 60, by);
      x.lineTo(W, by + 18); x.lineTo(0, by + 18); x.fill();
    }
    if (room.ladder) {
      // the tunnel: shaded bricks, a cozy dark inside
      const ty = GROUND + 50, th = TUNNEL - ty;
      const tg = x.createLinearGradient(0, ty, 0, TUNNEL); tg.addColorStop(0, dark(theme.tunnel, 0.25)); tg.addColorStop(1, theme.tunnel);
      x.fillStyle = tg; x.fillRect(40, ty, W - 80, th);
      for (let y = ty + 10; y < TUNNEL - 4; y += 24) for (let bx = 40 + ((y / 24) % 2) * 32; bx < W - 40; bx += 64) {
        x.fillStyle = 'rgba(255,255,255,0.05)'; x.fillRect(bx + 2, y + 2, 60, 3);
        x.strokeStyle = 'rgba(0,0,0,0.3)'; x.lineWidth = 2; x.strokeRect(bx, y, 64, 24);
      }
      for (const wx of [0, W - 40]) {                     // the side walls
        const wg = x.createLinearGradient(wx, 0, wx + 40, 0); wg.addColorStop(0, dark(theme.brick, 0.2)); wg.addColorStop(1, light(theme.brick, 0.1));
        x.fillStyle = wg; x.fillRect(wx, ty, 40, th); x.strokeStyle = INK; x.lineWidth = 4; x.strokeRect(wx, ty, 40, th);
        x.strokeStyle = 'rgba(0,0,0,0.3)'; x.lineWidth = 2; for (let y = ty + 24; y < TUNNEL; y += 24) { x.beginPath(); x.moveTo(wx, y); x.lineTo(wx + 40, y); x.stroke(); }
      }
      // tunnel floor
      const fg = x.createLinearGradient(0, TUNNEL, 0, H); fg.addColorStop(0, light(theme.dirt, 0.1)); fg.addColorStop(1, theme.deep);
      x.fillStyle = fg; x.fillRect(0, TUNNEL, W, H - TUNNEL);
      x.fillStyle = 'rgba(255,255,255,0.25)'; x.fillRect(0, TUNNEL + 2, W, 3);
      x.strokeStyle = INK; x.lineWidth = 4; x.beginPath(); x.moveTo(0, TUNNEL); x.lineTo(W, TUNNEL); x.stroke();
      // the ladder, with wood grain
      const lx = room.ladder.x;
      for (const s of [-20, 20]) {
        x.strokeStyle = INK; x.lineWidth = 11; x.beginPath(); x.moveTo(lx + s, GROUND - 6); x.lineTo(lx + s, TUNNEL); x.stroke();
        x.strokeStyle = '#c68b59'; x.lineWidth = 6; x.stroke();
        x.strokeStyle = '#e0aa78'; x.lineWidth = 2; x.beginPath(); x.moveTo(lx + s - 1.5, GROUND); x.lineTo(lx + s - 1.5, TUNNEL - 4); x.stroke();
      }
      for (let y = GROUND + 14; y < TUNNEL; y += 26) {
        x.strokeStyle = INK; x.lineWidth = 9; x.beginPath(); x.moveTo(lx - 20, y); x.lineTo(lx + 20, y); x.stroke();
        x.strokeStyle = '#d29a66'; x.lineWidth = 5; x.stroke();
      }
    } else {
      // rocks and roots in the dirt
      for (let k = 0; k < 10; k++) {
        const rx = rnd() * W, ry = GROUND + 75 + rnd() * 120, rw = 12 + rnd() * 14;
        x.fillStyle = '#9a8f86'; x.strokeStyle = INK; x.lineWidth = 3;
        x.beginPath(); x.ellipse(rx, ry, rw, rw * 0.65, 0, 0, 7); x.fill(); x.stroke();
        x.fillStyle = '#c8bfb6'; x.beginPath(); x.ellipse(rx - rw * 0.3, ry - rw * 0.25, rw * 0.35, rw * 0.2, 0, 0, 7); x.fill();
      }
      for (let k = 0; k < 6; k++) {
        const rx = rnd() * W;
        x.strokeStyle = dark(theme.trunk, 0.3); x.lineWidth = 4;
        x.beginPath(); x.moveTo(rx, GROUND + 48); x.bezierCurveTo(rx + 20, GROUND + 80, rx - 20, GROUND + 100, rx + 10, GROUND + 130 + rnd() * 40); x.stroke();
      }
    }
    // the jungle path: dirt band with shading, grass with tufts on top
    let px = 0;
    const spans = [];
    for (const [a, b] of room.gaps.slice().sort((p, q) => p[0] - q[0])) { spans.push([px, a]); px = b; }
    spans.push([px, W]);
    for (const [a, b] of spans) {
      if (b - a < 2) continue;
      const pg = x.createLinearGradient(0, GROUND, 0, GROUND + 50);
      pg.addColorStop(0, light(theme.dirt, 0.1)); pg.addColorStop(1, dark(theme.dirt, 0.2));
      x.fillStyle = pg; x.fillRect(a, GROUND, b - a, 50);
      x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(a, GROUND + 34, b - a, 6);       // a darker soil stripe
      for (let k = 0; k < (b - a) / 40; k++) {             // pebbles
        const qx = a + 10 + rnd() * (b - a - 20), qy = GROUND + 20 + rnd() * 24;
        x.fillStyle = rnd() > 0.5 ? light(theme.dirt, 0.35) : dark(theme.dirt, 0.25);
        x.beginPath(); x.ellipse(qx, qy, 3 + rnd() * 4, 2.5, 0, 0, 7); x.fill();
      }
      // grass: base, darker underside drips, light top edge
      x.fillStyle = dark(theme.grass, 0.2); x.beginPath(); x.moveTo(a, GROUND);
      for (let gx = a; gx < b; gx += 16) x.quadraticCurveTo(gx + 8, GROUND + 22 + rnd() * 4, Math.min(b, gx + 16), GROUND + 14);
      x.lineTo(b, GROUND); x.fill();
      x.fillStyle = theme.grass; x.fillRect(a, GROUND, b - a, 13);
      x.fillStyle = light(theme.grass, 0.35); x.fillRect(a, GROUND, b - a, 4);
      x.strokeStyle = INK; x.lineWidth = 4; x.strokeRect(a, GROUND, b - a, 50);
      // grass tufts sticking up along the edge
      for (let gx = a + 8; gx < b - 8; gx += 26 + rnd() * 30) {
        if (room.sand && gx > room.sand.x0 - 10 && gx < room.sand.x1 + 10) continue;   // no grass on the quicksand
        if (room.ladder && Math.abs(gx - room.ladder.x) < 42) continue;                // or on the trapdoor
        x.fillStyle = theme.grass; x.strokeStyle = INK; x.lineWidth = 2.5;
        x.beginPath(); x.moveTo(gx - 7, GROUND + 1); x.lineTo(gx - 4, GROUND - 9); x.lineTo(gx - 1, GROUND - 2); x.lineTo(gx + 2, GROUND - 12); x.lineTo(gx + 4, GROUND - 2); x.lineTo(gx + 8, GROUND - 8); x.lineTo(gx + 9, GROUND + 1); x.closePath(); x.fill(); x.stroke();
        x.strokeStyle = light(theme.grass, 0.45); x.lineWidth = 1.5; x.beginPath(); x.moveTo(gx + 1.5, GROUND - 1); x.lineTo(gx + 2, GROUND - 8); x.stroke();
        if (rnd() > 0.75) D.circle(x, gx + 8, GROUND - 9, 3.5, ['#ffd166', '#ff8fab', '#ffffff'][Math.floor(rnd() * 3)], 1.5);   // a little flower
      }
    }
  }

  // ---------------------------------------------------------------
  // Living backgrounds (new plan point 2, part 2, Nov 22)
  // ---------------------------------------------------------------
  // Clouds drift, and each adventure has its own little things floating about (worked out from the
  // clock, nothing to keep): butterflies + leaves by the river, leaves + mist in the deep jungle,
  // sunbeams with golden dust at the temple, fireflies in the swamp (more as it gets dark).
  // In Calm motion (Arcade.calm) the clock stands still and nothing floats.
  const NIGHT = ['#3a2f6e', '#b86a9c'];                  // Sunset Swamp's late-evening sky
  const duskK = () => adv && adv.theme === 'dusk' && rooms && rooms.length > 1 ? roomI / (rooms.length - 1) : 0;
  const calmNow = () => !!(window.Arcade && Arcade.calm && Arcade.calm());
  let floatN = 10, farOff = PAR_FAR;                     // (farOff: how far the far layer has slid, for the waterfalls)                                        // fewer when the game draws "lite" on a slow tablet
  const wrapX = (x, span) => ((x % span) + span) % span - 40;

  function butterfly(ctx, x, y, t, col) {
    const flap = Math.abs(Math.sin(t * 9)) * 0.8 + 0.2;  // wings open and close
    ctx.save(); ctx.translate(x, y);
    for (const sd of [-1, 1]) {
      ctx.save(); ctx.scale(sd * flap, 1);
      ctx.beginPath(); ctx.ellipse(6, -4, 7, 5.5, -0.5, 0, 7); ctx.ellipse(5, 4, 5, 4, 0.5, 0, 7);
      ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(7, -4, 2, 0, 7); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(0, 0, 2, 6, 0, 0, 7); ctx.fill();
    ctx.restore();
  }
  function leaf(ctx, x, y, a, col) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.beginPath(); ctx.ellipse(0, 0, 9, 4.5, 0, 0, 7); ctx.fillStyle = col; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(30,20,16,0.5)'; ctx.stroke();
    ctx.restore();
  }
  function fireflies(ctx, t, n, k) {
    for (let i = 0; i < n; i++) {
      const x = wrapX(i * 167 + Math.sin(t * 0.5 + i * 2.3) * 60 + t * 6, W + 80);
      const y = 120 + (i * 83) % 250 + Math.sin(t * 0.9 + i) * 20;
      const on = (0.3 + 0.7 * Math.max(0, Math.sin(t * 2.1 + i * 1.9))) * (0.5 + 0.5 * k);
      const gl = ctx.createRadialGradient(x, y, 1, x, y, 16);
      gl.addColorStop(0, 'rgba(255,240,140,' + (0.85 * on) + ')'); gl.addColorStop(1, 'rgba(255,220,90,0)');
      ctx.fillStyle = gl; ctx.fillRect(x - 16, y - 16, 32, 32);
      ctx.fillStyle = 'rgba(255,255,210,' + on + ')'; ctx.beginPath(); ctx.arc(x, y, 2.8, 0, 7); ctx.fill();
    }
  }
  // the sky part: stars in the swamp as it gets dark (drawn before the middle layer, so trees hide them)
  function drawSkyBits(ctx, t, calm) {
    const dk = duskK();
    if (dk > 0.3) {
      const a = Math.min(1, (dk - 0.3) / 0.5);
      for (let i = 0; i < 22; i++) {
        const x = (i * 197 + (i % 3) * 41) % W, y = 40 + (i * 61) % 200;
        ctx.globalAlpha = a * (calm ? 0.8 : 0.45 + 0.55 * Math.abs(Math.sin(t * 1.3 + i * 1.7)));
        if (i % 4 === 0) D.star(ctx, x, y, 5, '#fff7c2', 0);
        else { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, 1.5 + (i % 2), 0, 7); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
    }
  }
  // in front of the middle layer, behind the path and everyone on it
  function drawFloaters(ctx, t, n) {
    const th = adv.theme;
    if (th === 'river' || th === 'deep') {
      const cols = th === 'river' ? ['#7cc95a', '#f2c14e', '#a5d65a'] : ['#3f9e4a', '#7cc95a', '#c9b24a'];
      for (let i = 0; i < Math.round(n * 0.6); i++) {        // leaves falling from the canopy
        const fall = 24 + (i % 4) * 8;
        const y = ((i * 131 + t * fall) % (GROUND + 40)) + 20;
        const x = wrapX(i * 233 + Math.sin(t * 1.1 + i) * 36 - t * 10, W + 80);
        leaf(ctx, x, y, Math.sin(t * 1.5 + i * 3) * 1.1, cols[i % 3]);
      }
    }
    if (th === 'river') {                                    // butterflies fluttering about
      const cols = ['#ff8fab', '#ffd166', '#7bd3f7'];
      for (let i = 0; i < Math.max(2, Math.round(n * 0.3)); i++) {
        const x = wrapX(i * 340 + t * (24 + i * 6) + Math.sin(t * 0.7 + i) * 50, W + 80);
        const y = 150 + (i * 70) % 150 + Math.sin(t * 2.3 + i * 2) * 18;
        butterfly(ctx, x, y, t + i, cols[i % 3]);
      }
    } else if (th === 'deep') {                              // soft mist drifting low over the jungle
      for (let i = 0; i < 3; i++) {
        const x = wrapX(i * 420 + t * (9 + i * 4), W + 520) - 200, y = GROUND - 40 - i * 46;
        const mg = ctx.createRadialGradient(x, y, 10, x, y, 220);
        mg.addColorStop(0, 'rgba(235,255,240,0.35)'); mg.addColorStop(1, 'rgba(235,255,240,0)');
        ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.22); ctx.translate(-x, -y);
        ctx.fillStyle = mg; ctx.fillRect(x - 220, y - 220, 440, 440); ctx.restore();
      }
    } else if (th === 'temple') {                            // golden dust twinkling in the sunbeams
      // (Dec 17: each bit belongs to a beam: it lights up in the middle of it and goes dark at the edge,
      //  and your explorer stirs them up when he runs through: stirDust)
      for (let i = 0; i < Math.min(DUST_N, n + 12); i++) {
        const q = dust[i], [x, y, u] = dustAt(i, t);
        const a = (1 - u * u) * (0.45 + 0.55 * Math.abs(Math.sin(t * 1.7 + i)));
        if (a < 0.04) continue;
        ctx.globalAlpha = a;
        ctx.fillStyle = i % 3 ? '#ffc94d' : '#ffffff'; ctx.beginPath(); ctx.arc(x + q.ox, y + q.oy, 2 + (i % 3) * 0.7, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (th === 'dusk') {
      fireflies(ctx, t, Math.round(n * (0.5 + duskK())), duskK());
    } else if (th === 'falls') {                             // water rushing down the falls + spray drifting up
      for (const f of FALLS) {
        const fx0 = f.x - farOff;
        ctx.save(); ctx.beginPath(); ctx.rect(fx0 - 24, f.top, 50, GROUND - f.top - 50); ctx.clip();
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3;
        for (let i = 0; i < 6; i++) {
          const yy = f.top + ((t * 120 + i * 47) % (GROUND - f.top)), xx = fx0 - 15 + (i * 11) % 32;
          ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx, yy + 22); ctx.stroke();
        }
        ctx.restore();
        for (let i = 0; i < Math.round(n * 0.6); i++) {
          const q = (t * 0.4 + i * 0.17) % 1;
          ctx.globalAlpha = 0.7 * (1 - q);
          D.circle(ctx, fx0 + Math.sin(i * 2.7 + t) * 40, GROUND - 60 - q * 70, 3 + q * 4, '#ffffff', 0);
        }
        ctx.globalAlpha = 1;
      }
      const cols = ['#7bd3f7', '#ffd166', '#ff8fab'];          // and blue butterflies
      for (let i = 0; i < Math.max(2, Math.round(n * 0.25)); i++) {
        const x = wrapX(i * 380 + t * (22 + i * 5) + Math.sin(t * 0.7 + i) * 50, W + 80);
        butterfly(ctx, x, 170 + (i * 60) % 120 + Math.sin(t * 2.3 + i * 2) * 18, t + i, cols[i % 3]);
      }
    } else if (th === 'shroom') {                            // glowing spores floating slowly up
      const cols = ['255,170,220', '170,220,255', '255,240,160'];
      for (let i = 0; i < n + 4; i++) {
        const y = GROUND - (((i * 71 + t * (14 + i % 3 * 6)) % (GROUND + 30)));
        const x = wrapX(i * 113 + Math.sin(t * 0.8 + i * 1.7) * 26, W + 80);
        const a = 0.45 + 0.4 * Math.abs(Math.sin(t * 1.6 + i)), c = cols[i % 3];
        const gl = ctx.createRadialGradient(x, y, 1, x, y, 11);
        gl.addColorStop(0, 'rgba(' + c + ',' + a + ')'); gl.addColorStop(1, 'rgba(' + c + ',0)');
        ctx.fillStyle = gl; ctx.fillRect(x - 11, y - 11, 22, 22);
        ctx.fillStyle = 'rgba(255,255,255,' + a + ')'; ctx.beginPath(); ctx.arc(x, y, 2, 0, 7); ctx.fill();
      }
    }
  }
  // the temple's sunbeams: slanting light that gently breathes (stands still in Calm motion).
  // k = how strong: 1 behind everyone, then a softer pass in front, so you walk THROUGH the light.
  function drawBeams(ctx, t, k) {
    if (adv.theme !== 'temple') return;
    for (let i = 0; i < 3; i++) {
      const x0 = 230 + i * 260, a = (0.22 + 0.08 * Math.sin(t * 0.6 + i * 2)) * k;
      const gr = ctx.createLinearGradient(0, 0, 0, GROUND);
      gr.addColorStop(0, 'rgba(255,240,190,' + a + ')'); gr.addColorStop(1, 'rgba(255,240,190,' + a * 0.25 + ')');
      ctx.fillStyle = gr; ctx.beginPath();
      ctx.moveTo(x0, 0); ctx.lineTo(x0 + 70, 0); ctx.lineTo(x0 - 60, GROUND); ctx.lineTo(x0 - 170, GROUND); ctx.closePath(); ctx.fill();
    }
  }
  // where a beam lands: a soft pool of light on the path
  function drawPools(ctx, t) {
    if (adv.theme !== 'temple') return;
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = 'rgba(255,246,200,' + (0.4 + 0.12 * Math.sin(t * 0.6 + i * 2)) + ')';
      ctx.beginPath(); ctx.ellipse(115 + i * 260, GROUND + 6, 62, 6, 0, 0, 7); ctx.fill();
    }
  }
  // the dust in the beams: bit i floats up its own beam; returns [x, y, how far from the beam's middle -1..1]
  const DUST_N = 24, dust = Array.from({ length: DUST_N }, () => ({ ox: 0, oy: 0, vx: 0, vy: 0 }));
  function dustAt(i, t) {
    const y = ((i * 97 - t * (9 + i % 3 * 5)) % GROUND + GROUND) % GROUND, f = y / GROUND;
    const u = Math.sin(i * 2.4 + t * (0.22 + (i % 4) * 0.05));
    return [230 + (i % 3) * 260 + 35 - 150 * f + u * (35 + 20 * f), y, u];
  }
  function stirDust(dt) {
    if (adv.theme !== 'temple') return;
    const cx = p.x + PW / 2, cy = p.y + PH / 2, sp = Math.hypot(p.vx, p.vy);
    for (let i = 0; i < DUST_N; i++) {
      const q = dust[i], [x, y] = dustAt(i, time), dx = x + q.ox - cx, dy = y + q.oy - cy, d = Math.hypot(dx, dy) || 1;
      if (sp > 40 && d < 80) { const k = (1 - d / 80) * 900 * dt; q.vx += (dx / d * 0.6 + p.vx / sp * 0.8) * k; q.vy += (dy / d * 0.6 - 0.5) * k; }
      q.vx -= (q.ox * 1.6 + q.vx * 1.8) * dt; q.vy -= (q.oy * 1.6 + q.vy * 1.8) * dt;
      q.ox += q.vx * dt; q.oy += q.vy * dt;
    }
  }

  function drawBackground(ctx, gt) {
    buildArt();
    const calm = calmNow(), t = calm ? 0 : gt;               // the scenery clock (still in Calm motion)
    const k = p ? Math.max(0, Math.min(1, (p.x + PW / 2) / W)) : 0.5;   // 0 at the left edge, 1 at the right
    farOff = PAR_FAR * 2 * k;
    ctx.drawImage(cvFar, -farOff, 0, W + PAR_FAR * 2, GROUND);
    drawSkyBits(ctx, t, calm);
    // soft clouds drifting by (pinker, then lilac, as the swamp gets dark)
    const dk = duskK();
    ctx.fillStyle = dk ? mix('#ffe3ec', '#c9b6ec', dk) : 'rgba(255,255,255,0.75)';
    ctx.globalAlpha = dk ? 0.75 : 1;
    for (let c = 0; c < 4; c++) {
      const cx = ((c * 290 + t * (8 + c * 3)) % (W + 240)) - 120, cy = 70 + (c % 2) * 50 + (roomI * 23 % 30);
      ctx.beginPath(); ctx.ellipse(cx, cy, 52, 15, 0, 0, 7); ctx.ellipse(cx - 22, cy - 9, 24, 15, 0, 0, 7); ctx.ellipse(cx + 18, cy - 12, 28, 17, 0, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    D.layer(ctx, cvMid, -PAR_MID * 2 * k, 0, W + PAR_MID * 2, GROUND + 4);   // (only the painted rows: Nov 24, point 9 part 2)
    drawHangers(ctx, t, PAR_MID * 2 * k);
    drawBeams(ctx, t, 1);
    if (!calm) drawFloaters(ctx, t, floatN);
    // a strong branch for each vine (with bark shading)
    for (const v of room.vines) {
      ctx.save(); ctx.translate(0, v.dip || 0);             // (it dips when you grab on)
      const bg = ctx.createLinearGradient(0, v.py - 14, 0, v.py + 8);
      bg.addColorStop(0, light(theme.trunk, 0.25)); bg.addColorStop(1, dark(theme.trunk, 0.3));
      D.box(ctx, v.px - 160, v.py - 14, 320, 22, 10, bg, 4);
      ctx.strokeStyle = dark(theme.trunk, 0.35); ctx.lineWidth = 2;
      for (const bx of [-110, -40, 50, 120]) { ctx.beginPath(); ctx.moveTo(v.px + bx, v.py - 6); ctx.quadraticCurveTo(v.px + bx + 14, v.py - 2, v.px + bx + 26, v.py - 6); ctx.stroke(); }
      for (const bx of [-140, 130]) { ctx.save(); ctx.translate(v.px + bx, v.py - 14); ctx.fillStyle = theme.leaf2; ctx.beginPath(); ctx.ellipse(0, -6, 14, 7, -0.4, 0, 7); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore(); }
      ctx.restore();
    }
  }

  function drawGround(ctx, t) {
    buildArt();
    D.layer(ctx, cvGround, 0, 0, W, H);
    drawPools(ctx, calmNow() ? 0 : t);
    if (room.ladder) {                                    // two little torches light up the tunnel
      for (const tx of [150, 690]) {                      // (kept away from the treasure spot)
        const ty = GROUND + 92;
        const gl = ctx.createRadialGradient(tx, ty, 4, tx, ty, 80); gl.addColorStop(0, 'rgba(255,200,100,0.45)'); gl.addColorStop(1, 'rgba(255,200,100,0)');
        ctx.fillStyle = gl; ctx.fillRect(tx - 80, ty - 80, 160, 160);
        D.box(ctx, tx - 5, ty, 10, 24, 3, '#8b5a2b', 3);
        const fl = Math.sin(t * 14 + tx) * 3;
        ctx.beginPath(); ctx.moveTo(tx - 9, ty + 2); ctx.quadraticCurveTo(tx + fl, ty - 30, tx + 9, ty + 2); ctx.closePath();
        ctx.fillStyle = '#ff8c42'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(tx - 4, ty + 1); ctx.quadraticCurveTo(tx + fl * 0.5, ty - 16, tx + 4, ty + 1); ctx.fillStyle = '#ffd166'; ctx.fill();
      }
    }
    if (room.pond) drawPond(ctx, room.pond, t);
    if (room.sand) drawSand(ctx, room.sand, t);
    if (room.ladder) {                                    // the trapdoor in the path
      const lx = room.ladder.x;
      const tg = ctx.createLinearGradient(0, GROUND - 4, 0, GROUND + 10); tg.addColorStop(0, '#a8703a'); tg.addColorStop(1, '#6b4226');
      D.box(ctx, lx - 30, GROUND - 4, 60, 14, 4, tg, 4);
      ctx.fillStyle = INK; for (let k = -1; k <= 1; k++) ctx.fillRect(lx + k * 16 - 2, GROUND - 2, 4, 10);
      const bob = Math.sin(t * 4) * 4;                    // a down arrow hint
      ctx.beginPath(); ctx.moveTo(lx - 12, GROUND - 60 + bob); ctx.lineTo(lx + 12, GROUND - 60 + bob); ctx.lineTo(lx, GROUND - 44 + bob); ctx.closePath();
      ctx.fillStyle = '#ffd166'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    }
  }

  // soft dark oval under things standing on the ground
  function shadow(ctx, x, y, w) {
    ctx.fillStyle = 'rgba(30,20,10,0.25)'; ctx.beginPath(); ctx.ellipse(x, y, w, w * 0.22, 0, 0, 7); ctx.fill();
  }

  function drawPond(ctx, pd, t) {
    const { x0, x1 } = pd, top = GROUND + 26, bot = GROUND + 86;
    // the hole in the bank (dark mud walls)
    ctx.fillStyle = dark(theme.deep, 0.2); ctx.fillRect(x0, GROUND, x1 - x0, top - GROUND);
    const wg = ctx.createLinearGradient(0, top, 0, bot);
    wg.addColorStop(0, light(theme.water, 0.25)); wg.addColorStop(0.5, theme.water); wg.addColorStop(1, dark(theme.water, 0.3));
    ctx.fillStyle = wg; ctx.fillRect(x0, top, x1 - x0, bot - top);
    // light rays wobbling in the water
    ctx.save(); ctx.beginPath(); ctx.rect(x0, top, x1 - x0, bot - top); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let k = 0; k < 5; k++) { const rx = x0 + ((k * 90 + Math.sin(t + k) * 12) % (x1 - x0)); ctx.beginPath(); ctx.moveTo(rx, top); ctx.lineTo(rx + 22, top); ctx.lineTo(rx + 4, bot); ctx.lineTo(rx - 14, bot); ctx.fill(); }
    // ripples
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3;
    for (let k = 0; k < 7; k++) {
      const wx = x0 + 16 + ((k * 64 + t * 30) % (x1 - x0 - 36)), wy = top + 14 + (k % 3) * 13;
      ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + 10, wy - 5, wx + 20, wy); ctx.stroke();
    }
    // sparkly shimmer line on the surface
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3; ctx.beginPath();
    for (let wx = x0; wx <= x1; wx += 10) { const wy = top + 3 + Math.sin(wx * 0.06 + t * 3) * 2; wx === x0 ? ctx.moveTo(wx, wy) : ctx.lineTo(wx, wy); }
    ctx.stroke();
    for (let k = 0; k < 4; k++) { const sx = x0 + ((k * 113 + t * 40) % (x1 - x0)); D.star(ctx, sx, top + 6, 2 + Math.abs(Math.sin(t * 5 + k)) * 3, '#ffffff', 0); }
    ctx.restore();
    // shadow where the banks overhang
    for (const [ex, dir] of [[x0, 1], [x1, -1]]) {
      const sg = ctx.createLinearGradient(ex, 0, ex + dir * 26, 0); sg.addColorStop(0, 'rgba(0,0,0,0.3)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg; ctx.fillRect(Math.min(ex, ex + dir * 26), top, 26, bot - top);
    }
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x0, GROUND + 14); ctx.lineTo(x0, bot); ctx.lineTo(x1, bot); ctx.lineTo(x1, GROUND + 14); ctx.stroke();
    for (const h of room.hippos) drawHippo(ctx, h, t);
    for (const r of room.rafts) drawRaft(ctx, r, t);
    for (const m of room.shrooms) drawShroom(ctx, m, t);
  }

  // The raft (Nov 24): five logs seen end-on, tied with rope, a plank deck on top, a post at each
  // end with a rope rail between (the little fence), and a flag. It rocks a tiny bit and leaves a wake.
  function drawRaft(ctx, r, t) {
    const ra = raftAt(r, t), x = ra.x, rock = Math.sin(t * 2.2) * 0.02, top = GROUND + 26;
    // wake + ripples on the water
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(x, top + 2, RAFT_HW + 10 + Math.sin(t * 4) * 3, 5, 0, 0, 7); ctx.stroke();
    if (Math.abs(ra.vx) > 10) for (let k = 0; k < 3; k++) {
      const q = (t * 2 + k / 3) % 1, wx = x - Math.sign(ra.vx) * (RAFT_HW + 8 + q * 40);
      ctx.globalAlpha = 1 - q; ctx.beginPath(); ctx.moveTo(wx, top + 4); ctx.quadraticCurveTo(wx - Math.sign(ra.vx) * 8, top - 2, wx - Math.sign(ra.vx) * 16, top + 4); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(x, GROUND); ctx.rotate(rock);
    // the posts + the rope rail (drawn first: the explorer stands in front of them)
    for (const s of [-1, 1]) D.box(ctx, s * (RAFT_HW - 12) - 5, -40, 10, 42, 4, '#a8703a', 3);
    ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-RAFT_HW + 12, -32); ctx.quadraticCurveTo(0, -22, RAFT_HW - 12, -32); ctx.stroke();
    ctx.strokeStyle = '#e9c98a'; ctx.lineWidth = 3; ctx.stroke();
    // the flag on the back post
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(RAFT_HW - 12, -40); ctx.lineTo(RAFT_HW - 12, -66); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(RAFT_HW - 12, -66); ctx.lineTo(RAFT_HW + 12, -60 + Math.sin(t * 6) * 2); ctx.lineTo(RAFT_HW - 12, -52); ctx.closePath();
    ctx.fillStyle = '#ef476f'; ctx.fill(); ctx.stroke();
    // the logs, end-on
    for (let k = 0; k < 5; k++) {
      const lx = -RAFT_HW + 14 + k * (RAFT_HW * 2 - 28) / 4;
      D.circle(ctx, lx, 16, 15, '#c68b59', 3.5);
      ctx.strokeStyle = '#9a6638'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(lx, 16, 8, 0, 7); ctx.stroke();
      D.circle(ctx, lx, 16, 2.5, '#9a6638', 0);
    }
    // the deck: a plank with a sunny edge, and two rope ties
    const pg = ctx.createLinearGradient(0, -4, 0, 8); pg.addColorStop(0, '#e0aa78'); pg.addColorStop(1, '#a8703a');
    D.box(ctx, -RAFT_HW, -4, RAFT_HW * 2, 12, 4, pg, 3.5);
    for (const s of [-1, 1]) { ctx.strokeStyle = '#f4dca4'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(s * 34, -4); ctx.lineTo(s * 34, 28); ctx.stroke(); }
    ctx.restore();
  }

  // A bouncy mushroom in the pond (Nov 24): a pale stalk with a happy face standing in the water and
  // a big spotty cap to land on. It squishes down and springs back when you bounce (m.boing = when).
  function drawShroom(ctx, m, t) {
    const e = (t - m.boing) / 0.4, sq = e >= 0 && e < 1 ? Math.sin(e * Math.PI) * 0.22 : 0;
    const x = m.x, cy = SHROOM_TOP + 20, water = GROUND + 26;
    // the stalk (into the water)
    const sg = ctx.createLinearGradient(x - 22, 0, x + 22, 0); sg.addColorStop(0, '#e6d3b3'); sg.addColorStop(0.6, '#fff4dd'); sg.addColorStop(1, '#ffffff');
    D.box(ctx, x - 22, cy, 44, GROUND + 70 - cy, 14, sg, 4);
    // the bottom of the stalk is under the water
    ctx.fillStyle = theme.water; ctx.globalAlpha = 0.55; ctx.fillRect(x - 24, water + 4, 48, GROUND + 70 - water); ctx.globalAlpha = 1;
    // ripples where it stands in the water
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(x, water + 3, 30 + Math.sin(t * 3 + x) * 2, 4, 0, 0, 7); ctx.stroke();
    // the cap (squashes flat and wide on a bounce)
    ctx.save(); ctx.translate(x, cy); ctx.scale(1 + sq, 1 - sq * 1.4);
    const hw = SHROOM_HW + 6;
    const cg = ctx.createLinearGradient(0, -34, 0, 8); cg.addColorStop(0, light(m.col, 0.35)); cg.addColorStop(1, dark(m.col, 0.1));
    ctx.beginPath(); ctx.moveTo(-hw, 4); ctx.bezierCurveTo(-hw, -30, hw, -30, hw, 4); ctx.quadraticCurveTo(0, 14, -hw, 4); ctx.closePath();
    ctx.fillStyle = cg; ctx.fill(); ctx.lineWidth = 4.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = '#ffffff';                            // white spots round the sides + top
    for (const [dx, dy, r] of [[-44, -6, 8], [-14, -20, 6], [22, -19, 6.5], [46, -6, 8], [60, 1, 4], [-61, 1, 4]]) { ctx.beginPath(); ctx.ellipse(dx, dy, r, r * 0.8, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.ellipse(-30, -16, 14, 3.5, -0.2, 0, 7); ctx.fill();
    // a happy face on the front of the cap (squints + grins when you bounce)
    const bl = ((t + x * 0.01) % 3.3) < 0.13;
    for (const s of [-1, 1]) {
      if (bl || sq > 0.05) { ctx.strokeStyle = INK; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.arc(s * 11, -5, 4, Math.PI + 0.3, -0.3); ctx.stroke(); }
      else { D.circle(ctx, s * 11, -6, 4.6, INK, 0); D.circle(ctx, s * 11 - 1.4, -7.6, 1.6, '#fff', 0); }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.ellipse(-22, 1, 4.5, 2.8, 0, 0, 7); ctx.ellipse(22, 1, 4.5, 2.8, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(0, -2, sq > 0.05 ? 6 : 4.5, 0.25, Math.PI - 0.25); ctx.stroke();
    ctx.restore();
  }

  // Hippos: the top of the head pokes out of the water (Nov 22 redraw: a round head that really
  // goes on under the water, a big soft snout with nostrils, eyes up on bumps, little round ears).
  // They blink, wiggle their ears, puff from their nostrils, yawn now and then, and squish when you stand on them.
  function drawHippo(ctx, h, t) {
    const up = hippoUp(h, t);
    const y = GROUND + 6 + (1 - up) * 60 + hippoLife(h).sink * 0.5;
    const body = '#a598d0', snout = '#c4b8e6', cx = h.cx;
    const l = hippoLife(h), v = l.A.v, yawn = v.yawn, puffed = v.puff;   // (how it feels right now: see "Characters that move")
    const standing = l.sink > 1, lid = Math.max(l.A.life.blink, v.lid, yawn > 0.3 ? 1 : 0), blink = lid > 0.6;
    ctx.save();
    ctx.beginPath(); ctx.rect(cx - 80, 0, 160, GROUND + 30); ctx.clip();      // the part under water is hidden
    ctx.translate(cx, GROUND + 30);
    ctx.scale(1 + l.sink * 0.012, 1 - l.sink * 0.02);     // squish! (a spring: it bobs back up when you jump off)
    ctx.translate(-cx, -(GROUND + 30));
    ctx.lineJoin = 'round';
    // ears (wiggle)
    for (const s of [-1, 1]) {
      const wig = Math.sin(t * 9 + h.ph + s) * 0.05 + v.ear * Math.sin(t * 22 + s) + v.perk * s;
      ctx.save(); ctx.translate(cx + s * 30, y - 16); ctx.rotate(s * 0.35 + wig);
      ctx.beginPath(); ctx.ellipse(0, -3, 7.5, 9, 0, 0, 7); ctx.fillStyle = body; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, -2, 3.6, 5.5, 0, 0, 7); ctx.fillStyle = '#ffb3c6'; ctx.fill();
      ctx.restore();
    }
    // the round head (its bottom is under the water)
    const hg = ctx.createRadialGradient(cx - 14, y - 16, 6, cx, y + 6, 54);
    hg.addColorStop(0, light(body, 0.35)); hg.addColorStop(0.55, body); hg.addColorStop(1, dark(body, 0.3));
    ctx.beginPath(); ctx.ellipse(cx, y + 16, 48, 36, 0, 0, 7);
    ctx.fillStyle = hg; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.ellipse(cx - 18, y - 12, 13, 5, -0.35, 0, 7); ctx.fill();   // shiny top
    ctx.fillStyle = dark(body, 0.14); for (const [sx, sy] of [[-34, 6], [-27, 13], [33, 4], [26, -6]]) { ctx.beginPath(); ctx.arc(cx + sx, y + sy, 2.6, 0, 7); ctx.fill(); }   // freckles
    // eyes on little bumps
    for (const s of [-1, 1]) {
      const ex = cx + s * 15, ey = y - 10;
      ctx.beginPath(); ctx.arc(ex, ey + 2, 10, Math.PI * 1.05, Math.PI * 1.95); ctx.fillStyle = light(body, 0.2); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
      if (blink) { ctx.beginPath(); ctx.arc(ex, ey, 5, 0.2, Math.PI - 0.2); ctx.lineWidth = 2.8; ctx.stroke(); }
      else {
        D.circle(ctx, ex, ey, 6.5, '#ffffff', 2.6);
        const px = ex + l.lx * 2.2, py = ey + 0.5 + l.ly * 2;                     // (looking at you)
        D.circle(ctx, px, py, 4, INK, 0); D.circle(ctx, px + 1.4, py - 1.7, 1.5, '#fff', 0);
      }
    }
    // the big soft snout, with a yawn: a big pink mouth with two round teeth
    const sy = y + 12 - yawn * 4;
    const sg = ctx.createLinearGradient(0, sy - 14, 0, sy + 16); sg.addColorStop(0, light(snout, 0.3)); sg.addColorStop(1, snout);
    ctx.beginPath(); ctx.ellipse(cx, sy, 31 + puffed * 7, 16 + puffed * 2, 0, 0, 7); ctx.fillStyle = sg; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
    if (yawn > 0.05) {
      ctx.beginPath(); ctx.ellipse(cx, sy + 8, 16 * yawn + 4, 12 * yawn + 2, 0, 0, 7);
      ctx.fillStyle = '#d9426b'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = '#ff8fab'; ctx.beginPath(); ctx.ellipse(cx, sy + 12 * yawn + 4, 9 * yawn, 5 * yawn, 0, Math.PI, 0); ctx.fill();   // tongue
      for (const s of [-1, 1]) D.box(ctx, cx + s * 9 * yawn - 3, sy + 8 - 12 * yawn, 6, 7, 2, '#ffffff', 2);
    } else if (puffed > 0.4) {                            // holding its breath: cheeks full, a tiny round mouth ("mmmf!" = about to dive)
      ctx.beginPath(); ctx.ellipse(cx, sy + 8, 4, 2.6, 0, 0, 7); ctx.fillStyle = '#d9426b'; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
    } else {                                              // a gentle smile
      ctx.beginPath(); ctx.moveTo(cx - 14, sy + 6); ctx.quadraticCurveTo(cx, sy + 13, cx + 14, sy + 6); ctx.lineWidth = 2.8; ctx.strokeStyle = INK; ctx.stroke();
    }
    // nostrils on top of the snout, with a little puff of air sometimes
    ctx.fillStyle = dark(snout, 0.45);
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx + s * 9, sy - 5, 3.4, 2.4, s * 0.3, 0, 7); ctx.fill(); }
    const puff = (t * 0.6 + h.ph) % 2.4;
    if (puff < 0.6 && up > 0.9) for (const s of [-1, 1]) D.circle(ctx, cx + s * (12 + puff * 34), sy - 8 - puff * 16, 3 + puff * 6, `rgba(255,255,255,${0.8 - puff})`, 0);
    // rosy cheeks either side of the snout
    ctx.fillStyle = 'rgba(255,120,150,0.55)'; ctx.beginPath(); ctx.ellipse(cx - 36, y + 12, 6, 4, 0, 0, 7); ctx.ellipse(cx + 36, y + 12, 6, 4, 0, 0, 7); ctx.fill();
    ctx.restore();
    // a ring of ripples where the hippo meets the water
    if (up > 0.05) { ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(cx, GROUND + 30, (standing ? 56 : 52) + Math.sin(t * 4 + h.ph) * 3, 5, 0, 0, 7); ctx.stroke(); }
    if (up < 0.9 && up > 0.05) for (let k2 = 0; k2 < 3; k2++) { const q = (t * 2 + k2 * 0.33) % 1; D.circle(ctx, cx - 20 + k2 * 20, GROUND + 28 - q * 14, 2 + q * 3, 'rgba(255,255,255,0.9)', 2); }   // bubbles
    // about to dip: bigger bubbles popping up on both sides (a warning a child can see)
    else if (hippoSoon(h, t)) for (let k2 = 0; k2 < 4; k2++) { const q = (t * 2.4 + k2 * 0.25) % 1; D.circle(ctx, cx + (k2 % 2 ? 1 : -1) * (48 + (k2 > 1 ? 14 : 0)), GROUND + 30 - q * 26, 3 + q * 5, 'rgba(255,255,255,0.95)', 2); }
  }

  function drawSand(ctx, sd, t) {
    const o = sd.open, c = (sd.x0 + sd.x1) / 2, hw = (sd.x1 - sd.x0) / 2;
    // the sand patch on the path (always visible so you know where it is)
    const sg = ctx.createLinearGradient(0, GROUND, 0, GROUND + 14); sg.addColorStop(0, '#f6d98a'); sg.addColorStop(1, '#d9ac55');
    ctx.fillStyle = sg; ctx.fillRect(sd.x0, GROUND, sd.x1 - sd.x0, 14);
    ctx.fillStyle = 'rgba(150,100,40,0.45)';
    for (let x = sd.x0 + 6; x < sd.x1; x += 13) { ctx.beginPath(); ctx.arc(x, GROUND + 4 + ((x * 7) % 8), 1.5, 0, 7); ctx.fill(); }
    ctx.strokeStyle = 'rgba(160,110,40,0.6)'; ctx.lineWidth = 2;
    for (let x = sd.x0 + 10; x < sd.x1; x += 24) { ctx.beginPath(); ctx.arc(x, GROUND + 6, 4, 0, Math.PI); ctx.stroke(); }
    if (o > 0.05) {                                       // open: a swirly sinking pit with bubbles
      const w = hw * o;
      const pg = ctx.createRadialGradient(c, GROUND + 4, 4, c, GROUND + 4, w);
      pg.addColorStop(0, '#8a6334'); pg.addColorStop(1, '#d7ae6e');
      ctx.beginPath(); ctx.ellipse(c, GROUND + 4, w, 16 + 10 * o, 0, 0, 7);
      ctx.fillStyle = pg; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
      ctx.save(); ctx.translate(c, GROUND + 4); ctx.rotate(t * 3); ctx.strokeStyle = '#a07a4a'; ctx.lineWidth = 3;
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse(0, 0, w * (0.3 + k * 0.22), 6 + k * 3, 0, 0, 4.5); ctx.stroke(); }
      ctx.restore();
      for (let k = 0; k < 3; k++) {
        const ph = (t * 1.3 + k * 0.33) % 1;
        D.circle(ctx, c - w * 0.5 + k * w * 0.5, GROUND + 4 - ph * 10, 2 + ph * 4, 'rgba(255,240,200,0.7)', 2);
      }
    }
  }

  // (Dec 17) the vine is a real rope now: it bows out while it swings, a wave runs down it when you grab on or let go,
  // and a loose end dangles under the handle. Only looks: the handle is exactly where vineTip() says.
  function vinePoint(v, tip, f) {
    const off = (v.bend || 0) * Math.sin(Math.PI * f) + (v.rip || 0) * Math.sin(f * 9 - (v.wp || 0)) * f * (1 - f) * 34;
    const py = v.py + (v.dip || 0);
    return [v.px + (tip.x - v.px) * f + Math.cos(tip.a) * off, py + (tip.y - py) * f - Math.sin(tip.a) * off];
  }
  function drawVine(ctx, v, t) {
    const tip = vineTip(v, t);
    const pts = []; for (let k = 0; k <= 10; k++) pts.push(vinePoint(v, tip, k / 10));
    // the loose end: hangs down, lags behind
    const ly = 24, lx = -tip.vx * 0.035 + (v.rip || 0) * Math.sin(v.wp || 0) * 8;
    ctx.lineCap = ctx.lineJoin = 'round';
    const path = () => {
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < 10; k++) ctx.quadraticCurveTo(pts[k][0], pts[k][1], (pts[k][0] + pts[k + 1][0]) / 2, (pts[k][1] + pts[k + 1][1]) / 2);
      ctx.lineTo(tip.x, tip.y);
      if (p && p.vine === v) return;                       // (your explorer is hanging there)
      ctx.quadraticCurveTo(tip.x + lx * 0.2, tip.y + ly * 0.6, tip.x + lx, tip.y + ly);
    };
    path(); ctx.strokeStyle = INK; ctx.lineWidth = 10; ctx.stroke();
    ctx.strokeStyle = '#3f9e4a'; ctx.lineWidth = 6; ctx.stroke();
    ctx.strokeStyle = '#7bd389'; ctx.lineWidth = 2; ctx.setLineDash([8, 7]); ctx.stroke(); ctx.setLineDash([]);   // twisty look
    // leaves along it, on both sides: they flap back as it swings
    for (let k = 1; k < 7; k++) {
      const [x, y] = vinePoint(v, tip, k / 7), s = k % 2 ? 1 : -1;
      ctx.save(); ctx.translate(x, y); ctx.rotate(-tip.a + s * 0.7 + (v.bend || 0) * 0.018 * s + (v.rip || 0) * Math.sin((v.wp || 0) * 1.3 + k) * 0.4);
      ctx.beginPath(); ctx.ellipse(s * 9, 0, 10, 5, 0, 0, 7); ctx.fillStyle = s > 0 ? '#6cc04a' : '#5cae44'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(s * 2, 0); ctx.lineTo(s * 15, 0); ctx.stroke();
      ctx.restore();
    }
    D.circle(ctx, tip.x, tip.y, 9, '#6cc04a', 3);         // the handle at the end
    D.circle(ctx, tip.x - 3, tip.y - 3, 3, '#b9fbc0', 0);
  }
  // The thin vines that hang out of the leaves (just decoration: no handle, so nobody tries to grab them). Each is a
  // little spring (cvMid.hangers, see hangerTick): it sways in the breeze and swings when you jump through it.
  function drawHangers(ctx, t, off) {
    const dk = duskK(), tone = (c) => dk ? mix(c, NIGHT[0], dk * 0.24) : c, col = tone(theme.leaf2), leafCol = tone(light(theme.leaf2, 0.15));
    ctx.lineCap = 'round';
    for (const q of cvMid.hangers || []) {
      const x = q.x - off; if (x < -60 || x > W + 60) continue;
      const a = q.a + (t ? Math.sin(t * 0.9 + q.ph) * 0.05 : 0), y0 = 46, L = q.len;
      const ex2 = x + Math.sin(a) * L, ey = y0 + Math.cos(a) * L, mx = x + Math.sin(a * 0.35) * L * 0.5 + 8, my = y0 + L * 0.5;   // (the top bends less than the end)
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.quadraticCurveTo(mx, my, ex2, ey);
      ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = leafCol;
      for (let k = 1; k <= 4; k++) {
        const f = 0.12 + k * 0.21, i = 1 - f, s = k % 2 ? 1 : -1;
        const px = i * i * x + 2 * i * f * mx + f * f * ex2, py = i * i * y0 + 2 * i * f * my + f * f * ey;
        ctx.beginPath(); ctx.ellipse(px + s * 5, py, 6, 3.5, s * 0.5 - a * 1.5, 0, 7); ctx.fill();
      }
    }
  }

  // A log rolling along the path: a side view with bark that rolls past and
  // rings on the end. (l.a counts how far it has rolled.)
  function drawLog(ctx, l) {
    const x = l.x, cy = GROUND - 20, hw = 32, r = 20;
    shadow(ctx, x, GROUND + 1, 34);
    const bob = Math.abs(Math.sin(l.a * 2)) * 1.5;
    ctx.save(); ctx.translate(0, -bob);
    // the round body (a capsule)
    const lg = ctx.createLinearGradient(0, cy - r, 0, cy + r); lg.addColorStop(0, '#c98d55'); lg.addColorStop(0.45, '#a8693a'); lg.addColorStop(1, '#6b4226');
    D.rr(ctx, x - hw, cy - r, hw * 2, r * 2, r); ctx.fillStyle = lg; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    // bark lines that scroll around as it rolls
    ctx.save(); D.rr(ctx, x - hw, cy - r, hw * 2, r * 2, r); ctx.clip();
    ctx.strokeStyle = 'rgba(60,35,15,0.55)'; ctx.lineWidth = 2.5;
    for (let k = 0; k < 4; k++) {
      const yy = cy - r + ((k * 11 - l.a * 14) % 44 + 44) % 44;
      ctx.beginPath(); ctx.moveTo(x - hw + 4, yy); ctx.quadraticCurveTo(x, yy + 3, x + hw - 22, yy - 1); ctx.stroke();
    }
    // a knot that rolls over the top
    const kn = ((-l.a * 14) % 60 + 60) % 60 - 20;
    if (kn > -18 && kn < 22) { ctx.beginPath(); ctx.ellipse(x + 2, cy + kn, 5, 3, 0, 0, 7); ctx.fillStyle = '#5a361c'; ctx.fill(); }
    ctx.fillStyle = 'rgba(255,230,180,0.35)'; ctx.fillRect(x - hw + 10, cy - r + 5, hw * 2 - 30, 4);    // highlight
    ctx.restore();
    // the cut end (it rolls toward you, on the left) with tree rings that spin
    ctx.save(); ctx.translate(x - hw + r * 0.55, cy);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.6, r - 1, 0, 0, 7); ctx.fillStyle = '#e9c08a'; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.rotate(l.a); ctx.strokeStyle = '#b07c48'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.4, r * 0.66, 0, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.2, r * 0.33, 0, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r * 0.7); ctx.stroke();       // a crack (shows it turning)
    ctx.restore();
    ctx.restore();
    // little dust puffs kicked up behind
    for (let k = 0; k < 2; k++) { const q = ((l.a * -0.4 + k * 0.5) % 1 + 1) % 1; D.circle(ctx, x + hw + q * 26, GROUND - 4 - q * 10, 3 + q * 5, `rgba(230,200,150,${0.6 * (1 - q)})`, 0); }
  }

  // A sleepy snake, coiled up on the path (Nov 22 redraw: three round coils, soft stripes, a big
  // round head with two eyes, a yellow tummy). It breathes, and now and then lifts its head,
  // opens its eyes, smiles and flicks its tongue.
  function drawSnake(ctx, s, t) {
    const x = s.x, y = GROUND;
    shadow(ctx, x, y + 1, 38);
    const body = '#7bd389', belly = '#fff1a8', stripe = '#4fae6a';
    const breathe = 1 + Math.sin(t * 2 + x) * 0.03;
    const l = snakeLife(s), v = l.A.v, look = v.rise, f = l.face;            // (asleep, watching you, ducking... see "Characters that move"; f = -1..1: where it looks)
    const sway = Math.sin(t * 2.4 + x) * 3 + v.jit * Math.sin(t * 40) * 2;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const coil = (cx, cy, rx, ry) => {
      const g = ctx.createLinearGradient(0, cy - ry, 0, cy + ry); g.addColorStop(0, light(body, 0.35)); g.addColorStop(0.55, body); g.addColorStop(1, dark(body, 0.22));
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 7); ctx.fillStyle = g; ctx.fill();
      ctx.save(); ctx.clip();                                                       // soft stripes + a yellow tummy, kept inside the coil
      ctx.fillStyle = stripe; for (let k = -rx + 6; k < rx; k += 13) { ctx.beginPath(); ctx.ellipse(cx + k, cy - ry * 0.2, 3, ry * 0.75, 0.25, 0, 7); ctx.fill(); }
      ctx.fillStyle = belly; ctx.beginPath(); ctx.ellipse(cx, cy + ry * 0.85, rx * 0.8, ry * 0.4, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.ellipse(cx - rx * 0.35, cy - ry * 0.5, rx * 0.3, ry * 0.18, -0.1, 0, 7); ctx.fill();
      ctx.restore();
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 7); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
    };
    ctx.save(); ctx.translate(x, y); ctx.scale(breathe, breathe); ctx.translate(-x, -y);
    // the tail curling out in front, with a round tip
    ctx.beginPath(); ctx.moveTo(x + 24, y - 6); ctx.quadraticCurveTo(x + 46, y - 4, x + 44 + sway * 0.5, y - 18);
    ctx.strokeStyle = INK; ctx.lineWidth = 12; ctx.stroke(); ctx.strokeStyle = body; ctx.lineWidth = 7; ctx.stroke();
    coil(x, y - 9, 31, 10);
    coil(x - 2, y - 20, 23, 8);
    coil(x - 4, y - 29, 15, 6.5);
    // neck and head (rises when it wakes up)
    const hx = x - 6 + f * 12 + sway, hy = y - 40 - look * 13;
    ctx.beginPath(); ctx.moveTo(x - 5 - f * 3, y - 31); ctx.quadraticCurveTo(x - 6 + f * 12, y - 38, hx - f * 2, hy + 6);
    ctx.strokeStyle = INK; ctx.lineWidth = 15; ctx.stroke(); ctx.strokeStyle = body; ctx.lineWidth = 10; ctx.stroke();
    const hg = ctx.createRadialGradient(hx - 4, hy - 5, 2, hx, hy, 17); hg.addColorStop(0, light(body, 0.4)); hg.addColorStop(1, body);
    ctx.beginPath(); ctx.ellipse(hx + f * 2, hy, 16, 12.5, f * 0.08, 0, 7); ctx.fillStyle = hg; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.ellipse(hx - 5, hy - 8, 6, 2.4, -0.2, 0, 7); ctx.fill();
    // eyes: sleepy arcs, or open and blinking when awake
    const open = v.eye * (1 - l.A.life.blink), fx1 = hx + f * 3.5;          // (the face slides to the side it looks at)
    for (const s2 of [-1, 1]) {
      const ex1 = fx1 + s2 * 6.5;
      if (open > 0.35) {
        const k = Math.min(1.2, open);
        ctx.beginPath(); ctx.ellipse(ex1, hy - 2, 4.6 * Math.max(1, k), 4.6 * k, 0, 0, 7); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
        const px = ex1 + l.lx * 1.7, py = hy - 1.8 + l.ly * 1.6;
        D.circle(ctx, px, py, 2.8 * Math.min(1, k), INK, 0); D.circle(ctx, px + 0.8, py - 1.2, 1.1, '#fff', 0);
      } else { ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(ex1, hy - 2, 3.6, 0.2, Math.PI - 0.2); ctx.stroke(); }
    }
    ctx.fillStyle = 'rgba(255,120,150,0.6)'; ctx.beginPath(); ctx.ellipse(fx1 - 11, hy + 5, 3.2, 2.3, 0, 0, 7); ctx.ellipse(fx1 + 11, hy + 5, 3.2, 2.3, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.beginPath();
    if (v.mouth > 0.4) { ctx.ellipse(fx1, hy + 6, 3.6, 3.4 * v.mouth, 0, 0, 7); ctx.fillStyle = '#c8344f'; ctx.fill(); }      // "oh!"
    else ctx.arc(fx1, hy + 3, 4, 0.3, Math.PI - 0.3);      // a little smile
    ctx.stroke();
    ctx.restore();
    // tongue flick (only while awake)
    if (v.eye > 0.6 && v.mouth < 0.4 && (t * 3 + x) % 4.2 < 0.5) {
      ctx.strokeStyle = '#ef476f'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(fx1, hy + 8); ctx.lineTo(fx1 + f, hy + 16); ctx.lineTo(fx1 + f - 4, hy + 19); ctx.moveTo(fx1 + f, hy + 16); ctx.lineTo(fx1 + f + 4, hy + 20); ctx.stroke();
    }
    if (v.eye < 0.3) D.text(ctx, 'z', x + 14, y - 56 - ((t * 20) % 20), { size: 18, color: '#ffffff' });   // still asleep: "z"
  }

  // A friendly bat in the tunnel: wings that beat smoothly (faster as it climbs), little feet.
  function drawBat(ctx, b, t) {
    const l = batLife(b), w = Math.sin(l.flap != null ? l.flap : (t * 12 + b.ph * 5) * Math.PI / 2);      // the wing beat: -1 down .. 1 up
    const wingY = -2 - 14 * w, tipX = 40 - 6 * Math.abs(w);
    const tn = l.turn, eek = l.A.v.eek;
    ctx.save(); ctx.translate(b.x, b.y - w * 2); ctx.rotate(l.tilt + eek * Math.sin(t * 34) * 0.18);
    ctx.scale((tn < 0 ? -1 : 1) * Math.max(0.35, Math.abs(tn)), 1);       // (a quick squeeze round when it turns)
    for (const s of [-1, 1]) {
      ctx.save(); ctx.scale(s, 1);
      ctx.beginPath(); ctx.moveTo(8, -4);
      ctx.quadraticCurveTo(20, wingY - 6, tipX, wingY);
      ctx.quadraticCurveTo(tipX - 4, wingY + 8, tipX - 10, wingY + 10);      // scalloped bottom edge (wing "fingers")
      ctx.quadraticCurveTo(tipX - 14, wingY + 4, tipX - 20, wingY + 10);
      ctx.quadraticCurveTo(14, wingY + 6, 8, 6); ctx.closePath();
      const wg = ctx.createLinearGradient(0, wingY - 6, 0, wingY + 12); wg.addColorStop(0, '#9a8ee8'); wg.addColorStop(1, '#5e52b0');
      ctx.fillStyle = wg; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(tipX - 10, wingY + 8); ctx.moveTo(10, 0); ctx.lineTo(tipX - 20, wingY + 8); ctx.stroke();
      ctx.restore();
    }
    // ears, round body, a fuzzy tummy, big eyes, a little smile and feet
    for (const s of [-1, 1]) {                            // ears with pink insides
      ctx.beginPath(); ctx.moveTo(s * 3, -10); ctx.quadraticCurveTo(s * 7, -24, s * 11, -20); ctx.quadraticCurveTo(s * 13, -12, s * 11, -6); ctx.closePath();
      ctx.fillStyle = '#8676c8'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s * 6, -11); ctx.quadraticCurveTo(s * 8, -19, s * 10, -17); ctx.lineTo(s * 9.5, -10); ctx.closePath(); ctx.fillStyle = '#ffb3d9'; ctx.fill();
    }
    const bg = ctx.createRadialGradient(-4, -5, 2, 0, 0, 14); bg.addColorStop(0, '#c9bff2'); bg.addColorStop(1, '#7d6dc4');
    D.circle(ctx, 0, 0, 13, bg, 3.5);
    ctx.fillStyle = '#d9d0fa'; ctx.beginPath(); ctx.ellipse(0, 5, 7, 6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#c9bff2'; for (const a of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.ellipse(Math.sin(a) * 4, -13, 2.2, 3.5, a, 0, 7); ctx.fill(); }   // a fluffy tuft
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.ellipse(-5, -8, 3.5, 1.8, -0.4, 0, 7); ctx.fill();          // shine
    const bl = l.A.life.blink > 0.5 && !eek;
    for (const s of [-1, 1]) {
      if (bl) { ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s * 5 - 3, -3); ctx.lineTo(s * 5 + 3, -3); ctx.stroke(); }
      else { const px = s * 5 + l.lx * (tn < 0 ? -1.6 : 1.6), py = -3 + l.ly * 1.4; D.circle(ctx, s * 5, -3, 3.8 + eek * 1.2, '#ffffff', 1.5); D.circle(ctx, px, py, 2, INK, 0); D.circle(ctx, px + 0.6, py - 0.8, 0.8, '#fff', 0); }
    }
    ctx.beginPath(); ctx.moveTo(-3.5, 2.5); ctx.quadraticCurveTo(0, 8, 3.5, 2.5); ctx.closePath(); ctx.fillStyle = '#7a2a4a'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#ff8fab'; ctx.beginPath(); ctx.ellipse(0, 4.8, 1.6, 0.9, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,140,170,0.6)'; ctx.beginPath(); ctx.arc(-8, 3, 2, 0, 7); ctx.arc(8, 3, 2, 0, 7); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-3, 12); ctx.lineTo(-4, 16); ctx.moveTo(3, 12); ctx.lineTo(4, 16); ctx.stroke();
    ctx.restore();
  }

  function drawTreasure(ctx, tr, t) {
    const bob = Math.sin(t * 3 + tr.x) * 5;
    ctx.save(); ctx.translate(tr.x, tr.y + bob);
    // turning light rays + a glow so it's easy to spot
    ctx.save(); ctx.rotate(t * 0.8); ctx.fillStyle = 'rgba(255,240,170,0.35)';
    for (let k = 0; k < 8; k++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-7, -52); ctx.lineTo(7, -52); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    const gl = ctx.createRadialGradient(0, 0, 4, 0, 0, 40); gl.addColorStop(0, 'rgba(255,240,170,0.9)'); gl.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, 40, 0, 7); ctx.fill();
    drawTreasureIcon(ctx, tr.kind);
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.ellipse(-7, -8, 5, 2.5, -0.6, 0, 7); ctx.fill();   // shine
    for (let k = 0; k < 3; k++) { const a = t * 2 + k * 2.1; D.star(ctx, Math.cos(a) * 26, Math.sin(a) * 22, 2 + Math.abs(Math.sin(t * 5 + k)) * 4, '#ffffff', 1.5); }
    ctx.restore();
  }
  function drawTreasureIcon(ctx, kind) {
    ctx.lineJoin = 'round';
    if (kind === 'gem') {
      ctx.beginPath(); ctx.moveTo(-18, -6); ctx.lineTo(-9, -18); ctx.lineTo(9, -18); ctx.lineTo(18, -6); ctx.lineTo(0, 20); ctx.closePath();
      ctx.fillStyle = '#ef476f'; ctx.fill();
      ctx.fillStyle = '#ff8fab'; ctx.beginPath(); ctx.moveTo(-9, -18); ctx.lineTo(0, -6); ctx.lineTo(9, -18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c9184a'; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(18, -6); ctx.lineTo(0, 20); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-18, -6); ctx.lineTo(-9, -18); ctx.lineTo(9, -18); ctx.lineTo(18, -6); ctx.lineTo(0, 20); ctx.closePath();
      ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-18, -6); ctx.lineTo(18, -6); ctx.lineWidth = 2.5; ctx.stroke();
    } else if (kind === 'crown') {
      ctx.beginPath(); ctx.moveTo(-20, 12); ctx.lineTo(-20, -10); ctx.lineTo(-10, 0); ctx.lineTo(0, -16); ctx.lineTo(10, 0); ctx.lineTo(20, -10); ctx.lineTo(20, 12); ctx.closePath();
      const cg = ctx.createLinearGradient(0, -16, 0, 12); cg.addColorStop(0, '#fff0a8'); cg.addColorStop(1, '#f2b705');
      ctx.fillStyle = cg; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
      D.circle(ctx, 0, 4, 4, '#ef476f', 2); D.circle(ctx, -12, 6, 3, '#118ab2', 2); D.circle(ctx, 12, 6, 3, '#06d6a0', 2);
    } else if (kind === 'coins') {
      ctx.beginPath(); ctx.moveTo(-16, 18); ctx.quadraticCurveTo(-22, -4, -6, -10); ctx.lineTo(6, -10); ctx.quadraticCurveTo(22, -4, 16, 18); ctx.closePath();
      const bg = ctx.createLinearGradient(-16, 0, 16, 0); bg.addColorStop(0, '#9a6638'); bg.addColorStop(0.6, '#c68b59'); bg.addColorStop(1, '#d9a066');
      ctx.fillStyle = bg; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
      D.circle(ctx, 0, 5, 8, '#ffc93c', 3); D.circle(ctx, -2, 3, 3, '#fff3b0', 0); D.box(ctx, -8, -17, 16, 8, 3, '#e9c46a', 3);
    } else if (kind === 'goldbar') {
      ctx.beginPath(); ctx.moveTo(-22, 12); ctx.lineTo(-14, -8); ctx.lineTo(14, -8); ctx.lineTo(22, 12); ctx.closePath();
      const gg = ctx.createLinearGradient(0, -8, 0, 12); gg.addColorStop(0, '#ffe066'); gg.addColorStop(1, '#e0a400');
      ctx.fillStyle = gg; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(-10, -4, 8, 4);
    } else {                                             // ring
      ctx.beginPath(); ctx.arc(0, 6, 13, 0, 7); ctx.lineWidth = 9; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 5; ctx.strokeStyle = '#ffd166'; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 6, 13, 3.6, 4.6); ctx.lineWidth = 2; ctx.strokeStyle = '#fff3b0'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-7, -10); ctx.lineTo(0, -20); ctx.lineTo(7, -10); ctx.lineTo(0, -4); ctx.closePath();
      ctx.fillStyle = '#9bf6ff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    }
  }

  function drawCamp(ctx, c, t) {
    const x = c.x + 60;
    shadow(ctx, x, GROUND + 2, 100);
    // the tent: a sunny side and a shady side, with stripes
    ctx.beginPath(); ctx.moveTo(x - 90, GROUND); ctx.lineTo(x, GROUND - 130); ctx.lineTo(x + 90, GROUND); ctx.closePath();
    ctx.fillStyle = '#ef476f'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(x, GROUND - 130); ctx.lineTo(x + 90, GROUND); ctx.lineTo(x, GROUND); ctx.closePath(); ctx.fillStyle = '#c9184a'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 6;
    for (const f of [0.35, 0.65]) { ctx.beginPath(); ctx.moveTo(x - 90 * f, GROUND - 130 * (1 - f)); ctx.lineTo(x - 90 * f + 12, GROUND); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(x - 90, GROUND); ctx.lineTo(x, GROUND - 130); ctx.lineTo(x + 90, GROUND); ctx.closePath();
    ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, GROUND - 130); ctx.lineTo(x - 22, GROUND); ctx.lineTo(x + 22, GROUND); ctx.closePath();
    ctx.fillStyle = '#5a2f18'; ctx.fill(); ctx.stroke();
    // a little flag on top and a campfire with a warm glow
    ctx.beginPath(); ctx.moveTo(x, GROUND - 130); ctx.lineTo(x, GROUND - 170); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, GROUND - 170); ctx.lineTo(x + 32, GROUND - 160 + Math.sin(t * 5) * 3); ctx.lineTo(x, GROUND - 150); ctx.closePath();
    ctx.fillStyle = '#ffd166'; ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
    const fx0 = c.x - 70;
    const gl = ctx.createRadialGradient(fx0, GROUND - 20, 4, fx0, GROUND - 20, 90); gl.addColorStop(0, 'rgba(255,190,90,0.5)'); gl.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = gl; ctx.fillRect(fx0 - 90, GROUND - 110, 180, 180);
    for (let k = 0; k < 5; k++) D.circle(ctx, fx0 - 28 + k * 14, GROUND - 3, 6, k % 2 ? '#9a8f86' : '#b8aea4', 2.5);   // stones around the fire
    D.box(ctx, fx0 - 26, GROUND - 12, 52, 10, 4, '#8b5a2b', 3);
    for (const [ox, h, col] of [[-10, 34, '#ff8c42'], [8, 28, '#ffd166'], [0, 44, '#ef476f']]) {
      const fl = Math.sin(t * 12 + ox) * 4;
      ctx.beginPath(); ctx.moveTo(fx0 + ox - 9, GROUND - 12); ctx.quadraticCurveTo(fx0 + ox + fl, GROUND - 12 - h, fx0 + ox + 9, GROUND - 12); ctx.closePath();
      ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
    }
    for (let k = 0; k < 3; k++) { const ph = (t * 0.8 + k / 3) % 1; D.circle(ctx, fx0 + Math.sin(ph * 6 + k) * 6, GROUND - 50 - ph * 40, 2.5, 'rgba(255,220,120,' + (1 - ph) + ')', 0); }   // sparks
  }

  // Big dark leaves in the bottom corners, in front of everything (makes it feel deep)
  function drawForeground(ctx, gt) {
    const t = calmNow() ? 0 : gt;                         // (no swaying in Calm motion)
    const base = dark(theme.leaf, 0.35);
    const frond = (x, y, rot, len, sway) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot + Math.sin(t * 1.2 + x) * sway);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -len * 0.28, len, 0); ctx.quadraticCurveTo(len * 0.5, len * 0.12, 0, 0);
      ctx.fillStyle = base; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
      ctx.strokeStyle = light(base, 0.25); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(6, -1); ctx.quadraticCurveTo(len * 0.5, -len * 0.1, len - 8, -1); ctx.stroke();
      ctx.restore();
    };
    const k = room.ladder ? 0.6 : 1;                     // smaller in tunnel rooms (you walk down there)
    for (const [x, rot, len] of [[-10, -0.9, 110], [-14, -0.45, 125], [-10, -0.1, 100]]) frond(x, H + 6, rot, len * k, 0.05);
    for (const [x, rot, len] of [[W + 10, Math.PI + 0.9, 110], [W + 14, Math.PI + 0.45, 125], [W + 10, Math.PI + 0.1, 100]]) frond(x, H + 6, rot, len * k, 0.05);
  }

  // ---------------------------------------------------------------
  // Unlocks: hats for your explorer, and a parrot friend
  // ---------------------------------------------------------------
  const HATS = [
    { id: 'safari',  name: 'Safari hat',  need: null },
    { id: 'pirate',  name: 'Pirate hat',  need: 'Finish River Run',        ok: g => !!(g.save.levels.river || {}).done },
    { id: 'cowboy',  name: 'Cowboy hat',  need: 'Find 10 treasures',       ok: g => treasureCount(g) >= 10 },
    { id: 'flower',  name: 'Flower crown', need: 'Gold on Deep Jungle',    ok: g => (g.save.levels.deep || {}).medal === 'gold' },
    { id: 'crown',   name: 'Golden crown', need: 'Gold on every adventure', ok: g => ADVENTURES.every(a => (g.save.levels[a.id] || {}).medal === 'gold') },
  ];
  function treasureCount(g) { return g.save.data.treasures || 0; }     // every treasure you've ever picked up
  const hatOk = (g, h) => !h.ok || g.isUnlocked('hat-' + h.id);
  function pickedHat(g) { return HATS.find(h => h.id === g.save.data.hat && hatOk(g, h)) || HATS[0]; }
  function checkUnlocks(g) {
    for (const h of HATS) if (h.ok && h.ok(g)) g.unlock('hat-' + h.id, h.name + '!');
    if ((g.save.levels.temple || {}).medal === 'gold') g.unlock('pet-parrot', 'A parrot friend!');
  }
  function hatPic(id) {
    const c = document.createElement('canvas'); c.width = 120; c.height = 120;
    const x = c.getContext('2d'); x.translate(60, 116); x.scale(1.12, 1.12);
    const was = hatId; hatId = id;
    drawExplorer(x, { x: -PW / 2, y: -PH, w: PW, h: PH, vx: 0, vy: 0, onGround: true, face: 1, mode: 'walk', run: 0 }, 0, true);
    hatId = was;
    return c.toDataURL();
  }
  // Hats + the parrot friend for the canvas menus (Phaser + Rex UI, Nov 21). redraw() after a pick.
  const hatPics = {};
  const hatImg = (id) => hatPics[id] || (hatPics[id] = hatPic(id));
  function extraRows(g, redraw) {
    checkUnlocks(g);
    const on = pickedHat(g).id, has = g.isUnlocked('pet-parrot');
    return [
      { t: 'tiles', w: 120, h: 150, items: HATS.map(h => {
        const ok = hatOk(g, h);
        return { img: hatImg(h.id), name: h.name, meta: ok ? [] : [{ text: h.need }], locked: !ok, picked: h.id === on, attr: 'hat-' + h.id,
          onTap: () => { if (!ok) { Arcade.sfx('bonk'); return; } Arcade.sfx('click'); g.save.data.hat = h.id; g.store(); redraw(); } };
      }) },
      // the parrot: tap to take it along (yellow = coming with you)
      { t: 'tiles', w: 160, h: 150, items: [{ img: hatPics.parrot || (hatPics.parrot = parrotPic()), name: has ? 'Parrot' : '???',
        meta: has ? [] : [{ text: 'Gold on Lost Temple' }],
        locked: !has, picked: has && !!g.save.data.pet, attr: 'pet',
        onTap: () => { if (!has) { Arcade.sfx('bonk'); return; } Arcade.sfx('click'); g.save.data.pet = !g.save.data.pet; g.store(); redraw(); } }] },
    ];
  }
  function extraMenu(g) {
    checkUnlocks(g);
    const wrap = Arcade.h('div');
    wrap.appendChild(Arcade.h('h2', { class: 'ar-title', style: 'font-size:24px' }, 'Hats'));
    const row = Arcade.h('div', { class: 'ar-btns' });
    const paint = () => {
      row.innerHTML = '';
      for (const h of HATS) {
        const ok = hatOk(g, h), on = pickedHat(g).id === h.id;
        const b = Arcade.h('button', { type: 'button', 'data-hat': h.id, class: 'ar-tile' + (on ? ' picked' : '') + (ok ? '' : ' locked'), style: 'min-height:0;width:130px;padding:6px' },
          `<img src="${hatPic(h.id)}" alt="" style="width:80px;height:80px;display:block;margin:0 auto"><div style="font-size:15px">${h.name}</div><div class="meta" style="font-size:12px">${ok ? '' : h.need}</div>` + (ok ? '' : `<div class="lock">${icons.lock}</div>`));
        b.addEventListener('click', () => { if (!ok) { Arcade.sfx('bonk'); return; } Arcade.sfx('click'); g.save.data.hat = h.id; g.store(); paint(); });
        row.appendChild(b);
      }
    };
    paint();
    wrap.appendChild(row);
    // the parrot friend
    const has = g.isUnlocked('pet-parrot');
    wrap.appendChild(Arcade.h('h2', { class: 'ar-title', style: 'font-size:24px;margin-top:14px' }, 'Friend'));
    const prow = Arcade.h('div', { class: 'ar-btns' });
    const pb = Arcade.h('button', { type: 'button', 'data-pet': '1', class: 'ar-tile' + (has ? (g.save.data.pet ? ' picked' : '') : ' locked'), style: 'min-height:0;width:160px;padding:6px' },
      `<div class="pic" style="height:60px"><img src="${parrotPic()}" alt="" style="height:60px"></div><div style="font-size:15px">Parrot ${has ? (g.save.data.pet ? '(on)' : '(off)') : ''}</div><div class="meta" style="font-size:12px">${has ? 'Tap to take it along' : 'Gold on Lost Temple'}</div>` + (has ? '' : `<div class="lock">${icons.lock}</div>`));
    pb.addEventListener('click', () => { if (!has) { Arcade.sfx('bonk'); return; } Arcade.sfx('click'); g.save.data.pet = !g.save.data.pet; g.store(); wrap.replaceWith(extraMenu(g)); });
    prow.appendChild(pb); wrap.appendChild(prow);
    return wrap;
  }
  // the parrot picture for the menu, drawn with the same code as in the game
  function parrotPic() {
    const c = document.createElement('canvas'); c.width = 120; c.height = 120;
    const x = c.getContext('2d'); x.translate(60, 66); x.scale(2.6, 2.6); drawParrot(x, 0, 0, 0, false);
    return c.toDataURL();
  }
  // ---------------------------------------------------------------
  // The explorer: a kid in a big safari hat with a backpack.
  // Drawn from simple parts (legs with knees, arms with elbows) so it can
  // really animate: a run cycle, jump and fall poses, hanging from a vine,
  // climbing, a squash when landing, breathing and blinking.
  // ---------------------------------------------------------------
  const SKIN = '#f2c9a0', SKIN_DK = '#d9a77c', SHIRT = '#f4d98a', SHIRT_DK = '#c9a24f', SHORTS = '#b08850', SHORTS_DK = '#8a6a3c';

  // a limb with a joint: from (x,y), first part at angle a1, second at a2
  // (angles measured from straight down; positive points forward)
  function limb(ctx, x, y, a1, l1, a2, l2, col, w) {
    const kx = x + Math.sin(a1) * l1, ky = y + Math.cos(a1) * l1;
    const ex = kx + Math.sin(a2) * l2, ey = ky + Math.cos(a2) * l2;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(kx, ky); ctx.lineTo(ex, ey);
    ctx.strokeStyle = INK; ctx.lineWidth = w + 4.5; ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    return { x: ex, y: ey, a: a2 };
  }
  function boot(ctx, f, back) {
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(-f.a * 0.6);
    ctx.beginPath(); ctx.moveTo(-5, -6); ctx.lineTo(4, -6); ctx.quadraticCurveTo(11, -5, 11, 2); ctx.lineTo(-6, 2); ctx.closePath();
    ctx.fillStyle = back ? '#4e2f1a' : '#6b4226'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = '#2b1a0e'; ctx.fillRect(-6, 0, 17, 3);                       // the sole
    if (!back) { ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(1, -4, 5, 2); }   // shine
    ctx.restore();
  }
  function hand(ctx, h, back) { D.circle(ctx, h.x, h.y, 4.2, back ? SKIN_DK : SKIN, 2.5); }

  // Nov 22 redraw (new plan point 1): a big round head on a small body (easy to see on a phone),
  // two eyes looking where you go, hair peeking out under the hat, a red neckerchief and a
  // backpack with a rolled-up blanket. Same hit box as before (PW x PH), so nothing about
  // jumping or landing changed.
  const HAIR = '#a0602e', HAIR_DK = '#6e3e1c', SCARF = '#ef476f', SCARF_DK = '#b8264f';
  function hatOn(ctx, hx, hy) {                            // the hat, sized for the big head
    ctx.save(); ctx.translate(hx - 2, hy - 1); ctx.scale(1.28, 1.28); ctx.translate(0, 58); drawHat(ctx, hatId, 3.2); ctx.restore();
  }
  function drawExplorer(ctx, pl, t, menu) {
    const x = pl.x + PW / 2, y = pl.y + PH;
    const mode = pl.mode || 'walk';
    const air = !pl.onGround && mode === 'walk', run = pl.onGround && Math.abs(pl.vx) > 20;
    const hurt = (pl.stun || 0) > 0;
    const live = !menu && pl === p;                       // (a still picture, e.g. in a menu, just takes one pose)
    const v = live && ex.v ? ex.v : EX_CLIPS[exState(pl)](t, { ph: pl.run || 0, t, climb: (pl.climbT || 0) * 9, sw: 0 });
    ctx.save();
    if (mode === 'vine' && pl.vine) {
      // hanging from the vine: hands on the handle; the body swings after it on a spring
      const tip = vineTip(pl.vine, t);
      ctx.translate(tip.x + (live ? ex.ox : 0), tip.y + (live ? ex.oy : 0)); ctx.rotate(-(live ? ex.hang : tip.a * 0.8)); ctx.translate(0, 50);
    } else {
      ctx.translate(x + (live ? ex.ox : 0), y + (live ? ex.oy + ex.sink : 0));
      if (live && ex.rot) { ctx.translate(0, -30); ctx.rotate(ex.rot); ctx.translate(0, 30); }      // (just let go of the vine: straightening up)
      // squash & stretch (the kit's springy g.juice.squash('hero'): landings, jumps, swings), a gentle breath when standing still
      const s = !menu && gref ? gref.juice.squash('hero') : { sx: 1, sy: 1, a: 0 };
      const breathe = !run && pl.onGround && !s.a ? Math.sin(t * 3) * 0.015 : 0;
      ctx.scale(s.sx, s.sy + breathe);
    }
    const tn = live ? ex.turn : pl.face || 1;
    ctx.scale((tn < 0 ? -1 : 1) * Math.max(0.3, Math.abs(tn)), 1);      // (turning round = a quick squeeze, not a flip)
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';

    const legs = [[v.f1, v.f2], [v.b1, v.b2]], arms = [[v.a1, v.a2], [v.c1, v.c2]], bob = v.bob;
    ctx.rotate(v.lean);
    const hipY = -17 + bob, shY = -33 + bob;

    // back leg, back arm (darker, behind the body)
    const fb = limb(ctx, -3, hipY, legs[1][0], 9, legs[1][1], 8, SHORTS_DK, 6.5); boot(ctx, fb, true);
    const hb = limb(ctx, -2, shY + 2, arms[1][0], 8, arms[1][1], 8, SKIN_DK, 5.5); hand(ctx, hb, true);
    // backpack with a rolled-up blanket on top (bounces a little when running)
    const bp = live ? ex.pack : 0;
    const pg = ctx.createLinearGradient(-24, 0, -8, 0); pg.addColorStop(0, '#0b6b8a'); pg.addColorStop(1, '#1aa9d6');
    D.box(ctx, -23, shY - 2 + bp, 15, 21, 6, pg, 3.2);
    D.box(ctx, -22, shY + 9 + bp, 10, 7, 3, '#0b5c77', 2.2);                       // pocket
    D.circle(ctx, -17, shY + 12 + bp, 1.6, '#ffd166', 0);                         // button
    const rg = ctx.createLinearGradient(0, shY - 10, 0, shY - 2); rg.addColorStop(0, '#ff9f68'); rg.addColorStop(1, '#d96a2b');
    D.box(ctx, -26, shY - 9 + bp, 20, 8, 4, rg, 3);                               // the blanket roll
    ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-20, shY - 9 + bp); ctx.lineTo(-20, shY - 1 + bp); ctx.moveTo(-12, shY - 9 + bp); ctx.lineTo(-12, shY - 1 + bp); ctx.stroke();
    // shorts
    D.box(ctx, -11, hipY - 6, 22, 11, 5, SHORTS, 3.2);
    ctx.fillStyle = SHORTS_DK; ctx.fillRect(-9, hipY + 1, 18, 2.5);
    // shirt: soft shading, two pockets, a belt
    const sg = ctx.createLinearGradient(-12, shY - 4, 12, shY + 18); sg.addColorStop(0, '#fff0b8'); sg.addColorStop(0.45, SHIRT); sg.addColorStop(1, SHIRT_DK);
    D.box(ctx, -12, shY - 3, 24, 21, 8, sg, 3.2);
    ctx.fillStyle = 'rgba(160,110,40,0.3)'; ctx.fillRect(-10, shY + 11, 20, 4);       // shady bottom
    ctx.strokeStyle = '#a07a3a'; ctx.lineWidth = 1.8; ctx.strokeRect(3, shY + 4, 6, 5);  // pocket
    ctx.beginPath(); ctx.moveTo(0, shY); ctx.lineTo(0, shY + 14); ctx.stroke();        // button line
    ctx.fillStyle = '#6b4226'; ctx.fillRect(-11, shY + 14, 22, 3.5); ctx.fillStyle = '#ffd166'; ctx.fillRect(1, shY + 14, 4.5, 3.5);   // belt + buckle
    // front leg
    const ff = limb(ctx, 4, hipY, legs[0][0], 9, legs[0][1], 8, SHORTS, 6.5); boot(ctx, ff, false);
    // the red neckerchief (a knot + a little flap that flutters when you move)
    const flap = live ? ex.scarf : 0;
    ctx.save(); ctx.translate(-4, shY - 1); ctx.rotate(0.5 + flap);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-10, 5); ctx.lineTo(-3, 9); ctx.closePath(); ctx.fillStyle = SCARF_DK; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.restore();
    ctx.beginPath(); ctx.moveTo(-9, shY - 3); ctx.quadraticCurveTo(2, shY + 3, 10, shY - 3); ctx.lineTo(8, shY + 1); ctx.quadraticCurveTo(1, shY + 7, -8, shY + 1); ctx.closePath();
    ctx.fillStyle = SCARF; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = '#ffffff'; for (const dx of [-4, 4]) { ctx.beginPath(); ctx.arc(dx, shY + 1, 1.1, 0, 7); ctx.fill(); }   // white dots

    // ---- the head: big and round ----
    // (Dec 17: it tips and bobs on the neck; everything up to the parrot belongs to the head)
    const hx = 3, hy = shY - 19, R = 17;
    ctx.save(); ctx.translate(v.hx, shY - 3 + v.hy); ctx.rotate(v.tilt); ctx.translate(0, -(shY - 3));
    // hair at the back (a short bob) + the ear
    ctx.beginPath(); ctx.ellipse(hx - 9, hy + 2, 13, 15, 0.2, Math.PI * 0.45, Math.PI * 1.55); ctx.closePath();
    ctx.fillStyle = HAIR; ctx.fill(); ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.stroke();
    const fg = ctx.createRadialGradient(hx + 5, hy - 4, 3, hx, hy, R + 2); fg.addColorStop(0, '#ffe6cc'); fg.addColorStop(0.7, SKIN); fg.addColorStop(1, '#e8b48a');
    D.circle(ctx, hx, hy, R, fg, 3.2);
    D.circle(ctx, hx - 14, hy + 4, 3.6, SKIN, 2.4);                                 // ear
    ctx.fillStyle = 'rgba(200,120,90,0.5)'; ctx.beginPath(); ctx.arc(hx - 14, hy + 4, 1.5, 0, 7); ctx.fill();
    // fringe peeking out under the hat brim (not with the flower crown: then you see the hair on top)
    ctx.save(); ctx.beginPath(); ctx.arc(hx, hy, R - 1.5, 0, 7); ctx.clip();
    ctx.fillStyle = HAIR;
    if (hatId === 'flower') { ctx.beginPath(); ctx.ellipse(hx - 2, hy - 13, 19, 9, -0.1, 0, 7); ctx.fill(); }
    ctx.beginPath(); ctx.moveTo(hx - 17, hy - 16); ctx.lineTo(hx + 18, hy - 16); ctx.lineTo(hx + 16, hy - 8);
    for (let k = 0; k < 4; k++) { const fx2 = hx + 16 - k * 8; ctx.quadraticCurveTo(fx2 - 3, hy - 1, fx2 - 8, hy - 7); }
    ctx.lineTo(hx - 17, hy + 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = HAIR_DK; ctx.fillRect(hx - 17, hy - 17, 36, 3);               // shade under the brim
    ctx.restore();
    ctx.beginPath(); ctx.arc(hx, hy, R, 0, 7); ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.stroke();   // a clean outline over the hair edge
    // eyes: two big shiny ones (the far one a bit narrower), they blink now and then
    const lid = live ? ex.anim.life.blink : 0, blink = lid > 0.65, lkx = live ? ex.lx * 1.3 : 0, lky = live ? ex.ly * 1.2 : 0;
    const eyes = [[hx + 2, 3.1], [hx + 11, 2.7]];
    for (const [exx, ew] of eyes) {
      if (hurt) {                                         // dizzy swirls
        ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.beginPath();
        for (let a = 0; a < 9; a += 0.4) { const r2 = a * 0.42; ctx.lineTo(exx + Math.cos(a + t * 12) * r2, hy + 1 + Math.sin(a + t * 12) * r2); }
        ctx.stroke();
      } else if (blink) {
        ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(exx, hy, ew, 0.2, Math.PI - 0.2); ctx.stroke();
      } else {
        ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(exx + lkx, hy + 1 + lky, ew, 4.3 * (1 - lid * 0.8), 0, 0, 7); ctx.fill();
        if (lid < 0.3) { D.circle(ctx, exx + 1 + lkx * 1.3, hy - 0.8 + lky, 1.4, '#fff', 0); D.circle(ctx, exx - 0.8 + lkx, hy + 3 + lky, 0.7, '#fff', 0); }
      }
    }
    // eyebrows (happy arches, worried when hurt)
    ctx.strokeStyle = HAIR_DK; ctx.lineWidth = 1.8;
    for (const [exx] of eyes) { ctx.beginPath(); if (hurt) { ctx.moveTo(exx - 3, hy - 5); ctx.lineTo(exx + 3, hy - 7); } else ctx.arc(exx, hy - 3, 3.5, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke(); }
    // rosy cheeks, freckles, a button nose and the mouth
    ctx.fillStyle = 'rgba(255,107,129,0.5)'; ctx.beginPath(); ctx.ellipse(hx - 4, hy + 7, 3.4, 2.4, 0, 0, 7); ctx.ellipse(hx + 13.5, hy + 6.5, 2.2, 2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(160,90,50,0.55)'; for (const [fx2, fy2] of [[-5, 4], [-2, 5.5], [-6, 7.5]]) { ctx.beginPath(); ctx.arc(hx + fx2, hy + fy2, 0.8, 0, 7); ctx.fill(); }
    D.circle(ctx, hx + 8, hy + 5, 1.6, '#e8a27a', 0);
    ctx.strokeStyle = INK; ctx.lineWidth = 2.1;
    if (hurt || air && pl.vy > 300) { ctx.fillStyle = '#7a2a2a'; ctx.beginPath(); ctx.ellipse(hx + 7, hy + 10.5, 2.4, 3, 0, 0, 7); ctx.fill(); }   // "oh!" mouth
    else {                                                // a happy open smile with a pink tongue
      ctx.beginPath(); ctx.moveTo(hx + 2.5, hy + 8.5); ctx.quadraticCurveTo(hx + 7, hy + 15, hx + 11.5, hy + 8.5); ctx.closePath();
      ctx.fillStyle = '#7a2a2a'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff8fab'; ctx.beginPath(); ctx.ellipse(hx + 7, hy + 11.5, 2.4, 1.3, 0, 0, 7); ctx.fill();
    }
    // the hat brim's shadow on the forehead, then the hat
    if (hatId !== 'flower') { ctx.save(); ctx.beginPath(); ctx.arc(hx, hy, R - 1.6, 0, 7); ctx.clip(); ctx.fillStyle = 'rgba(120,70,30,0.22)'; ctx.fillRect(hx - 18, hy - 14, 36, 4); ctx.restore(); }
    hatOn(ctx, hx, hy - (live ? ex.hat : 0));              // (it lifts a little when you fall, and plops back down)
    // the parrot friend rides on top of the hat
    // (on a vine it flies along beside you instead)
    if (pet && !menu || pet && menu === 'pet') { if (mode === 'vine') drawParrot(ctx, hx - 36, hy + 8 + Math.sin(t * 5) * 5, t, true); else drawParrot(ctx, hx - 4, hy - 43 - (live ? ex.hat : 0), t, air || hurt); }
    ctx.restore();                                        // (end of the head)
    // front arm, in front of everything
    const hf = limb(ctx, 6, shY + 2, arms[0][0], 8, arms[0][1], 8, SKIN, 5.5); hand(ctx, hf, false);
    ctx.restore();
  }

  // Falling in: the explorer sinks with arms waving, then only the hat is left bobbing.
  function drawSinking(ctx, t) {
    const k = 1 - p.dead / 0.9, water = p.splash === 'water';
    const cx = p.x + PW / 2, surf = water ? GROUND + 26 : GROUND + 4;
    ctx.save();
    ctx.beginPath(); ctx.rect(cx - 60, 0, 120, surf); ctx.clip();
    const fake = { x: p.x, y: surf - PH + 6 + k * 95, vx: 0, vy: 0, onGround: false, face: p.face, mode: 'walk', stun: 1, run: 0 };
    if (k < 0.75) drawExplorer(ctx, fake, t, true);
    ctx.restore();
    // ripple rings spreading out (water) or a swirl (sand)
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const r = ((k * 1.4 + i * 0.33) % 1);
      ctx.strokeStyle = water ? `rgba(255,255,255,${0.9 * (1 - r)})` : `rgba(140,100,50,${0.8 * (1 - r)})`;
      ctx.beginPath(); ctx.ellipse(cx, surf, 14 + r * 60, 4 + r * 10, 0, 0, 7); ctx.stroke();
    }
    // a splash crown of droplets at the start
    if (water && k < 0.4) {
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI * (0.15 + 0.7 * i / 6), d = 10 + k * 120, h = Math.sin(k / 0.4 * Math.PI) * 50;
        D.circle(ctx, cx + Math.cos(a) * d, surf - Math.abs(Math.sin(a)) * h, 5 - k * 6, '#dff6ff', 2);
      }
    }
    // the hat floats (bobbing) once you're under
    if (k > 0.45) {
      ctx.save(); ctx.translate(cx - 2, surf + 8 + Math.sin(t * 6) * 2); ctx.rotate(Math.sin(t * 3) * 0.15);
      ctx.scale(1.28, 1.28); ctx.translate(0, 58); drawHat(ctx, hatId, 3.2); ctx.restore();
    }
  }

  // The explorer's hat (the one you picked in Unlocks). Drawn around (0,-70).
  function drawHat(ctx, id, L) {
    ctx.lineWidth = L; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
    const grad = (top, bot, y0, y1) => { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, top); g.addColorStop(1, bot); return g; };
    if (id === 'pirate') {
      ctx.beginPath(); ctx.moveTo(-20, -66); ctx.quadraticCurveTo(-14, -90, 2, -80); ctx.quadraticCurveTo(18, -90, 24, -66); ctx.quadraticCurveTo(2, -72, -20, -66); ctx.closePath();
      ctx.fillStyle = grad('#4a4a4a', '#1a1a1a', -88, -66); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-17, -68); ctx.quadraticCurveTo(2, -74, 21, -68); ctx.stroke();   // gold trim
      D.circle(ctx, 2, -77, 4.5, '#ffffff', 1.5); ctx.fillStyle = INK; ctx.fillRect(0, -78, 1.5, 1.5); ctx.fillRect(3, -78, 1.5, 1.5);   // tiny skull-ish smiley
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-4, -71); ctx.lineTo(8, -73); ctx.moveTo(-4, -73); ctx.lineTo(8, -71); ctx.stroke();
    } else if (id === 'cowboy') {
      ctx.beginPath(); ctx.moveTo(-25, -69); ctx.quadraticCurveTo(2, -59, 27, -69); ctx.quadraticCurveTo(25, -62, 2, -61); ctx.quadraticCurveTo(-23, -62, -25, -69); ctx.closePath();
      ctx.fillStyle = grad('#c08048', '#8a5428', -70, -60); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-11, -66); ctx.quadraticCurveTo(-12, -89, -2, -83); ctx.quadraticCurveTo(2, -79, 6, -83); ctx.quadraticCurveTo(16, -89, 15, -66); ctx.closePath();
      ctx.fillStyle = grad('#c88a52', '#94592c', -88, -66); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ef476f'; ctx.fillRect(-11, -71, 26, 4.5); ctx.fillStyle = '#ffd166'; ctx.fillRect(9, -71, 4, 4.5);
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.ellipse(-5, -80, 2.5, 5, -0.2, 0, 7); ctx.fill();
    } else if (id === 'flower') {
      ctx.strokeStyle = '#3f9e4a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(2, -58, 15, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();   // the green band
      for (let k = 0; k < 5; k++) {
        const a = Math.PI * (1.12 + k * 0.19), fx = 2 + Math.cos(a) * 15, fy = -58 + Math.sin(a) * 15, col = ['#ef476f', '#ffd166', '#f15bb5', '#9bf6ff', '#06d6a0'][k];
        for (let q = 0; q < 5; q++) D.circle(ctx, fx + Math.cos(q * 1.257) * 3.6, fy + Math.sin(q * 1.257) * 3.6, 3, col, 1.6);
        D.circle(ctx, fx, fy, 2.2, '#fff3b0', 1.2);
      }
    } else if (id === 'crown') {
      ctx.beginPath(); ctx.moveTo(-13, -66); ctx.lineTo(-13, -84); ctx.lineTo(-5, -76); ctx.lineTo(2, -89); ctx.lineTo(9, -76); ctx.lineTo(17, -84); ctx.lineTo(17, -66); ctx.closePath();
      ctx.fillStyle = grad('#fff0a8', '#e0a400', -89, -66); ctx.fill(); ctx.stroke();
      for (const [cx2, cy2] of [[-13, -84], [2, -89], [17, -84]]) D.circle(ctx, cx2, cy2, 2.6, '#fff3b0', 1.5);
      D.circle(ctx, 2, -72, 3.2, '#ef476f', 1.5); D.circle(ctx, -7, -71, 2.2, '#118ab2', 1.2); D.circle(ctx, 11, -71, 2.2, '#06d6a0', 1.2);
      ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(-10, -80, 2.5, 9);
    } else {                                   // the big safari hat
      ctx.beginPath(); ctx.ellipse(1, -67, 22, 5.5, 0, 0, 7); ctx.fillStyle = grad('#f2d488', '#c9a24f', -72, -62); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-11, -68); ctx.quadraticCurveTo(-10, -85, 2, -85); ctx.quadraticCurveTo(14, -85, 13, -68); ctx.closePath();
      ctx.fillStyle = grad('#f6dc90', '#d4ad58', -85, -68); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8b5a2b'; ctx.fillRect(-11, -73, 24, 4.5);
      ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.ellipse(-4, -79, 2.5, 4.5, -0.3, 0, 7); ctx.fill();
      D.circle(ctx, 2, -85, 2.2, '#d4ad58', 1.8);                                   // the button on top
    }
  }

  // The parrot friend, perched on your hat. It flaps when you jump or swing.
  function drawParrot(ctx, x, y, t, busy) {
    const flutter = busy || (t % 4.2) < 0.5;
    const bobY = busy ? -6 + Math.sin(t * 10) * 3 : Math.sin(t * 2.5) * 1.2;
    ctx.save(); ctx.translate(x, y + bobY); ctx.scale(0.62, 0.62);
    // tail feathers
    for (const [a, c] of [[0.5, '#118ab2'], [0.75, '#ffd166'], [0.95, '#06d6a0']]) {
      ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(0, 20, 4.5, 15, 0, 0, 7); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
    }
    // feet gripping the hat
    if (!busy) { ctx.strokeStyle = '#8a6a3c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-3, 12); ctx.lineTo(-5, 18); ctx.moveTo(4, 12); ctx.lineTo(5, 18); ctx.stroke(); }
    // body
    const bg = ctx.createLinearGradient(0, -14, 0, 14); bg.addColorStop(0, '#ff6b8b'); bg.addColorStop(1, '#c9184a');
    ctx.beginPath(); ctx.ellipse(0, 2, 11, 14, -0.15, 0, 7); ctx.fillStyle = bg; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.ellipse(4, 6, 5, 7, -0.2, 0, 7); ctx.fill();          // yellow tummy
    // wing (flaps)
    const wa = flutter ? -0.6 + Math.sin(t * 28) * 0.9 : 0.2;
    ctx.save(); ctx.translate(-3, -2); ctx.rotate(wa);
    ctx.beginPath(); ctx.ellipse(-4, 6, 7, 13, 0.35, 0, 7); ctx.fillStyle = '#118ab2'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    ctx.strokeStyle = '#06d6a0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-6, 4); ctx.lineTo(-3, 14); ctx.moveTo(-1, 2); ctx.lineTo(0, 12); ctx.stroke();
    ctx.restore();
    // head with a crest, a white eye patch, a rosy cheek and a curvy beak (Nov 22: + crest, cheek, lower beak)
    for (const [a, c] of [[-0.9, '#ffd166'], [-0.5, '#ef476f'], [-0.1, '#ff8fab']]) {
      ctx.save(); ctx.translate(1, -20); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(0, -6, 3, 7, 0, 0, 7); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
    }
    D.circle(ctx, 4, -14, 9, '#ef476f', 3.5);
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.ellipse(0, -19, 3.5, 1.8, -0.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(7, -15, 4.5, 4, 0, 0, 7); ctx.fill();
    D.circle(ctx, 8, -15, 2.4, INK, 0); D.circle(ctx, 8.8, -15.8, 0.9, '#fff', 0);
    ctx.beginPath(); ctx.moveTo(11, -18); ctx.quadraticCurveTo(21, -16, 14, -7); ctx.quadraticCurveTo(12, -11, 11, -11); ctx.closePath();
    ctx.fillStyle = '#ffe066'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = 'rgba(255,170,190,0.9)'; ctx.beginPath(); ctx.ellipse(3, -9, 2.6, 1.8, 0, 0, 7); ctx.fill();   // cheek
    ctx.restore();
  }

  function heart(ctx, x, y, s, full) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 16, s / 16);
    ctx.beginPath(); ctx.moveTo(0, 14); ctx.bezierCurveTo(-22, 0, -14, -18, 0, -6); ctx.bezierCurveTo(14, -18, 22, 0, 0, 14);
    ctx.fillStyle = full ? '#ef476f' : '#ffffff'; ctx.fill(); ctx.lineWidth = 3.5 * 16 / s; ctx.strokeStyle = INK; ctx.stroke();
    ctx.restore();
  }
  function drawHUD(ctx) {
    // left: hearts, and treasures found under them
    // a red flash around the edges when you lose a heart, and the hearts shake
    if (hurtFlash > 0) {
      const gr = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.9);
      gr.addColorStop(0, 'rgba(239,71,111,0)'); gr.addColorStop(1, `rgba(239,71,111,${hurtFlash * 0.9})`);
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    }
    const shake = hurtFlash > 0 ? Math.sin(hurtFlash * 60) * 4 : 0;
    const hk = gref ? gref.juice.size('hearts') : 1, tk = gref ? gref.juice.size('treasure') : 1;   // (they boing: g.juice.pop)
    for (let i = 0; i < maxHearts; i++) heart(ctx, 118 + i * 38 + shake, 36, 17 * hk, i < hearts);
    ctx.save(); ctx.translate(122, 86); ctx.scale(0.8 * tk, 0.8 * tk); drawTreasureIcon(ctx, 'crown'); ctx.restore();
    D.text(ctx, got + '/' + total, 146, 88, { size: 28 * tk, align: 'left' });
    // right (left of the pause button): where you are, one dot per room; the time under it
    const n = rooms.length, step = 22, x0 = W - 104 - n * step;
    for (let i = 0; i < n; i++) {
      const cx = x0 + (i + 0.5) * step;
      D.circle(ctx, cx, 36, i === roomI ? 9 : 6, i === roomI ? '#ffd166' : i < roomI ? '#06d6a0' : '#ffffff', 3);
      if (rooms[i].treasures.some(tr => !tr.got)) D.star(ctx, cx, 20, 5, '#ffd166', 1.5);
    }
    D.text(ctx, time.toFixed(0) + 's', W - 104, 80, { size: 24, align: 'right' });
  }


  // ---------------------------------------------------------------
  // Menus
  // ---------------------------------------------------------------
  function advPic(a) {
    const th = THEMES[a.theme];
    return `<svg viewBox="0 0 120 70"><rect width="120" height="70" fill="${th.sky[0]}"/><circle cx="10" cy="0" r="22" fill="${th.leaf}"/><circle cx="50" cy="-4" r="20" fill="${th.leaf2}"/><circle cx="96" cy="0" r="24" fill="${th.leaf}"/>
      <path d="M60 8 L84 40" stroke="#2b2b2b" stroke-width="4"/><path d="M60 8 L84 40" stroke="#4caf50" stroke-width="2"/>
      <rect x="0" y="46" width="44" height="24" fill="${th.dirt}" stroke="#2b2b2b" stroke-width="3"/><rect x="0" y="46" width="44" height="5" fill="${th.grass}"/>
      <rect x="44" y="54" width="40" height="16" fill="${th.water}"/><rect x="84" y="46" width="36" height="24" fill="${th.dirt}" stroke="#2b2b2b" stroke-width="3"/><rect x="84" y="46" width="36" height="5" fill="${th.grass}"/>
      <path d="M96 40 L104 30 L112 40 L104 52 Z" fill="#ef476f" stroke="#2b2b2b" stroke-width="2.5"/></svg>`;
  }
  function levels(g) {
    return ADVENTURES.map((a, i) => {
      const prev = i === 0 || (g.save.levels[ADVENTURES[i - 1].id] || {}).done;
      return { ...a, pic: advPic(a), locked: !prev };
    });
  }

  // ---------------------------------------------------------------
  // Start the game
  // ---------------------------------------------------------------
  const S = (inner) => `<svg viewBox="0 0 80 80">${inner}</svg>`;
  const L = 'stroke="#2b2b2b" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
  const LINK = 'stroke="#2b2b2b" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';   // outline style for the logo picture
  Arcade.start({
    id: 'trail',
    looks: { kinds: ['trail'] },   // (Nov 24, the Star Road: stars unlock trails; the explorer already has its own hats)
    littleSpeed: 0.85,            // little kids: everything moves a bit slower
    logo: Arcade.logo({
      badge: Arcade.badges.trail,   // the round picture (arcade/badges.js)
      title: 'Treasure Trail', colors: ['#ffe066', '#e9a23b'], bg: '#7bd389', art: `<rect x="0" y="110" width="90" height="50" fill="#b9783f" ${LINK}/><rect x="0" y="110" width="90" height="10" fill="#6cc04a"/>
              <rect x="90" y="124" width="70" height="36" fill="#3aa7e0"/><rect x="160" y="110" width="80" height="50" fill="#b9783f" ${LINK}/><rect x="160" y="110" width="80" height="10" fill="#6cc04a"/>
              <ellipse cx="125" cy="128" rx="24" ry="12" fill="#9a8fbf" ${LINK}/>
              <path d="M150 0 L112 70" ${LINK} stroke-width="8" fill="none"/><path d="M150 0 L112 70" stroke="#4caf50" stroke-width="4"/>
              <g class="wobble"><circle cx="110" cy="62" r="12" fill="#f2c9a0" ${LINK}/><path d="M94 56 Q110 38 126 56 Z" fill="#e9c46a" ${LINK}/></g>
              <path d="M196 96 L204 84 L212 96 L204 108 Z" fill="#ef476f" ${LINK}/>` }),   // title screen
    // (Dec 4, Keith's "new, catchier tunes": a brassy "X marks the SPOT!" hook that answers itself higher, then a chorus that climbs step by step)
    menuMusic: { tempo: 112, root: 57, scale: 'minor', prog: [[1, 6, 7, 1], [4, 5, 6, 5], [4, 7, 3, 5]], drums: 'tribal', bass: 'walk', lead: 'brass', harmony: 'flute', pad: true, arp: false, seed: 1601,
        tune: { A: '1/2 3 5 r 8/4 12 | 6/2 8 10 r 13/4 10 | 7/2 9 11 r 11/4 9 | 8/4 5 8/8',
                B: '8/4 11/2 8 6/4 8 | 9/4 12/2 9 7/4 9 | 10/4 13/2 10 8/4 10 | 12/6 r/2 12/8',
                C: '6/8 8 | 7/8 9 | 10/8 7 | 9/4 7 5/8' } },   // the title/menu song
    title: 'Treasure Trail',
    view: { w: W, h: H },
    padsClear: true,                     // no button on top of the game (Keith, Dec 16)
    background: '#3f9e4a',
    // (Dec 4: a skippy "hop-hop JUMP... hop JUMP!" flute hook, then a chorus that swings up like a vine, higher each time)
    music: { tempo: 126, root: 62, scale: 'dorian', prog: [[1, 4, 1, 5], [6, 4, 1, 5], [3, 7, 4, 5]], drums: 'tribal', bass: 'bounce', lead: 'flute', harmony: 'brass', lead2: 'marimba', pad: true, arp: true, arpSound: 'marimba', seed: 3131,
        tune: { A: '1/2 1 5/4 r/2 5 8/4 | 4/2 4 8/4 r/2 8 11/4 | 1/2 1 5/4 r/2 5 10/4 | 9/4 7 5/8',
                B: '10/6 8/2 6/4 8 | 11/6 8/2 6/4 8 | 12/6 10/2 8/4 12 | 12/2 12 9/4 r 12',
                C: '10/8 7 | 9/8 7 | 8/4 6 4/8 | 5/16' } },
    levelsTitle: 'Pick an adventure',
    howTo: [
      { pic: S(`<path d="M14 40 H66" ${L} stroke-width="7"/><path d="M24 28 L12 40 L24 52 M56 28 L68 40 L56 52" fill="none" ${L} stroke-width="7"/>`), text: 'Run', keys: 'Left / Right' },
      { pic: S(`<path d="M40 4 L22 50" ${L} stroke-width="7"/><path d="M40 4 L22 50" stroke="#4caf50" stroke-width="4"/><circle cx="22" cy="52" r="7" fill="#6cc04a" ${L}/><rect x="0" y="66" width="80" height="14" fill="#3aa7e0"/>`), text: 'Jump to grab a vine, jump again to let go', keys: 'Space' },
      { pic: S(`<ellipse cx="40" cy="58" rx="30" ry="18" fill="#9a8fbf" ${L}/><circle cx="30" cy="50" r="5" fill="#fff" ${L} stroke-width="2"/><circle cx="50" cy="50" r="5" fill="#fff" ${L} stroke-width="2"/><rect x="0" y="62" width="80" height="18" fill="#3aa7e0"/>`), text: 'Hop on hippos (they dip sometimes!)' },
      { pic: S(`<rect x="28" y="10" width="24" height="64" fill="none" stroke="#c68b59" stroke-width="5"/><path d="M28 24 H52 M28 40 H52 M28 56 H52" stroke="#c68b59" stroke-width="5"/><path d="M40 0 L50 10 H30 Z" fill="#ffd166" ${L} stroke-width="3"/>`), text: 'Climb down for hidden treasure', keys: 'Up / Down' },
      { pic: S(`<path d="M22 50 L28 30 L52 30 L58 50 Z" fill="#ffc93c" ${L}/><path d="M18 64 L40 20 L62 64" fill="none"/><path d="M20 22 L30 12 L40 22 L50 12 L60 22 L60 34 L20 34 Z" fill="#ffd166" ${L}/>`), text: 'Find the treasures, then reach camp' },
    ],
    buttons: {
      left: [{ id: 'ArrowLeft', icon: icons.left, label: 'Left' }, { id: 'ArrowRight', icon: icons.right, label: 'Right' }],
      right: [{ id: 'ArrowDown', icon: icons.down, label: 'Down' }, { id: 'ArrowUp', icon: icons.up, label: 'Up' }, { id: 'Space', icon: icons.jump, label: 'Jump', main: true }],
    },
    // One thumb (Nov 23, plan point 4 part 3): only the big Jump button; the explorer walks by himself,
    // waits at ponds, snakes and quicksand, and fetches the tunnel treasure by himself (thumbWalk).
    oneThumb: {
      buttons: { right: [{ id: 'Space', icon: icons.jump, label: 'Jump', main: true }] },
      howTo: [
        { pic: S(`<path d="M10 40 H60" ${L} stroke-width="8"/><path d="M48 24 L66 40 L48 56" fill="none" stroke="#06d6a0" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`), text: 'He walks by himself!' },
        { pic: S(`<path d="M40 4 L22 50" ${L} stroke-width="7"/><path d="M40 4 L22 50" stroke="#4caf50" stroke-width="4"/><circle cx="22" cy="52" r="7" fill="#6cc04a" ${L}/><rect x="0" y="66" width="80" height="14" fill="#3aa7e0"/>`), text: 'He waits. Tap to jump!' },
        { pic: S(`<ellipse cx="40" cy="58" rx="30" ry="18" fill="#9a8fbf" ${L}/><circle cx="30" cy="50" r="5" fill="#fff" ${L} stroke-width="2"/><circle cx="50" cy="50" r="5" fill="#fff" ${L} stroke-width="2"/><rect x="0" y="62" width="80" height="18" fill="#3aa7e0"/>`), text: 'Hop on hippos, swing on vines' },
        { pic: S(`<path d="M22 50 L28 30 L52 30 L58 50 Z" fill="#ffc93c" ${L}/><path d="M20 22 L30 12 L40 22 L50 12 L60 22 L60 34 L20 34 Z" fill="#ffd166" ${L}/>`), text: 'Find the treasure, reach camp' },
      ],
    },
    // "Show me" (Nov 24, plan point 6 part 2): TWO hands. The left thumb holds Right and lets go at a
    // pond, a snake or quicksand; the right thumb taps Jump when it's a good moment (onto a hippo,
    // over a log or a snake, onto the vine, and off the vine). One thumb: he walks by himself, the
    // thumb taps Jump at the same moments.
    showMe: {
      secs: 9,
      keys: (g) => g.oneThumb ? ['Space'] : ['ArrowRight', 'Space'],
      think: (g, hand, t) => demoThink(g, hand, t),
    },
    levels,
    extraMenu,
    extraRows,
    canvasMenus: true,            // (Nov 21) the menus are drawn with Phaser + Rex UI (arcade/canvasmenu.js)
    trophies: [
      { id: 'camp', name: 'Camp out', how: 'Reach the camp' },
      { id: 'vine', name: 'Swing time', how: 'Grab a vine' },
      { id: 'hippo', name: 'Hippo hop', how: 'Stand on a hippo' },
      { id: 'tunnel', name: 'Down the ladder', how: 'Climb into a tunnel' },
      { id: 'all-treasure', name: 'Treasure chest', how: 'Find every treasure in an adventure' },
      { id: 'swamp', name: 'Swamp explorer', how: 'Finish Sunset Swamp' },
      { id: 'raft', name: 'Raft ride', how: 'Ride the raft across the river' },
      { id: 'bounce', name: 'Boing boing', how: 'Bounce on a big mushroom' },
      { id: 'rainbow', name: 'Over the rainbow', how: 'Finish Rainbow Falls and Mushroom Hollow' },
      { id: 'dry', name: 'Dry socks', how: 'Finish without falling in once', secret: true },
      { id: 'speedy', name: 'Speedy explorer', how: 'Finish River Run in under 50 seconds', secret: true },
    ],
    setup,
    update,
    draw: render,
  });
  // for tools/preview_trail.py: every character drawing, outside a game
  window.__trailArt = { HATS, drawExplorer, drawHippo, drawSnake, drawBat, drawLog, drawParrot, hippoLife, snakeLife, batLife, EX_CLIPS, EX_SHOTS, setHat(id, withPet) { hatId = id; pet = !!withPet; } };
  window.__trailDebug = { ADVENTURES, PHYS, GROUND, TUNNEL, PW, PH };
  // Living backgrounds for tests + tools/preview_trail_scenery.py: draw(ctx, advId, roomIndex, t, n, bgOnly) = that
  // room's background + ground + foreground with no game running (nobody in it; bgOnly = no ground, so no water or
  // hippos, which keep moving in Calm motion: they are part of the game). Returns { dusk }.
  // (It keeps its own painted layers, so the game's are never mixed up with it.)
  const hook = { key: '', art: null };
  window.__trailScene = {
    W, H, GROUND, NIGHT,
    adventures: ADVENTURES.map(a => ({ id: a.id, theme: a.theme, rooms: a.rooms.length })),
    draw(ctx, id, ri, t, n, bgOnly) {
      const was = { adv, theme, rooms, roomI, room, p, floatN, artKey, cvFar, cvMid, cvGround };
      hook.busy = true;                                   // (so the game's ahead-painted room isn't used here)
      adv = ADVENTURES.find(a => a.id === id); theme = THEMES[adv.theme];
      if (hook.key !== id) {
        const d = { vineA: 0.85, vineW: 1.4, grab: 60, logs: 1, logSpeed: 120, hippoDip: false, hippoUp: 1, sandOpen: 1.2, sandCycle: 5, raftSpeed: 80, raftWait: 2.4 };
        hook.key = id; hook.rooms = adv.rooms.map((ty, i) => buildRoom(ty, i, d));
      }
      rooms = hook.rooms; roomI = ri; room = rooms[ri]; p = null; floatN = n || 10;
      if (hook.art) ({ artKey, cvFar, cvMid, cvGround } = hook.art);
      const dw = diff; diff = diff || { raftSpeed: 80, raftWait: 2.4 };
      drawBackground(ctx, t); if (!bgOnly) drawGround(ctx, t); drawForeground(ctx, t);
      diff = dw;
      hook.art = { artKey, cvFar, cvMid, cvGround };
      const info = { dusk: duskK() };
      ({ adv, theme, rooms, roomI, room, p, floatN, artKey, cvFar, cvMid, cvGround } = was);
      hook.busy = false;
      return info;
    },
  };

})();
