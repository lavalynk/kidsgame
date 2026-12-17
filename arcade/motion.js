// =====================================================================
// Arcade motion (Dec 16, 2026, visual modernization phase 2): one animation system for every game.
// Loaded right after shared.js. No library: our characters are DRAWN every frame by code (so hats, colors and
// paints always work), which means an "animation" is just a list of numbers: how far an arm is turned, how much
// the body bobs, how open the eyes are. This file moves those numbers nicely:
//
//   new Arcade.motion.Animator({ clips, shots, idle, seed })     a character
//       clips = { idle: (t, s) => pose, run: ..., jump: ... }    what it does, over and over. t = seconds since it
//               started, s = whatever the game hands to step() (speed, run cycle...). A pose = { arm: 0.4, bob: 2, ... }
//       .play('run')         change what it does: the old pose BLENDS into the new one (opts.blend seconds), no snapping
//       .shot('wave')        something it does once on top: shots = { wave: { secs: 1.2, pose: (p, t, s) => ({...}) } },
//                            p = 0..1 through it. Only the numbers it mentions change, and it eases in and out.
//       .step(dt, s)         every game step; then read .v (the numbers to draw with)
//       .follow(name, target, stiff, wobble)   a springy number that lags behind (ears, tails, hair): follow-through
//       .life                { blink: 0..1, lookX, lookY: -1..1, breath: -1..1 }: it's alive even when nobody plays.
//                            idle = ['look', 'wave']: which shots it does by itself after standing still for a while.
//
//   new Arcade.motion.Suspension({ stiff, damp, max })           a body on springs (cars, bikes):
//       .step(dt, forward, side, bump): give it how hard it speeds up / corners; read .pitch .roll .heave (-1..1)
//
//   new Arcade.motion.Recorder(seconds, perSecond)               an instant replay:
//       .add(t, [numbers...]) while it happens, .at(t) = the numbers then (in between = smooth slow motion)
//
//   Arcade.motion.makeFilm(g)  -> g.film (the kit makes it): .slow(0.4, 0.8) slow motion, .push(x, y, 1.06, 0.5) the camera
//       leans in for a moment. Both do nothing in Calm motion. A game calls g.film.hud(ctx) right before its score, so that stays put.
//   Arcade.motion.ease         inOut, out, back (goes a bit too far, then settles), hill (0 -> 1 -> 0)
//
// Calm motion (Arcade.calm()): no idle shots, springs hardly wobble, no slow motion or camera moves; blinking and poses stay.
// Test: tests/test_motion.py. How to use it in a game: arcade/README.md "Characters that feel alive".
// =====================================================================
(function () {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const calm = () => !!(window.Arcade && Arcade.calm && Arcade.calm());
  const ease = {
    inOut: (p) => p * p * (3 - 2 * p),
    out: (p) => 1 - (1 - p) * (1 - p) * (1 - p),
    back: (p) => { const q = p - 1; return 1 + q * q * (2.7 * q + 1.7); },
    hill: (p) => Math.sin(Math.PI * clamp(p, 0, 1)),
  };

  class Animator {
    constructor(o) {
      this.clips = o.clips; this.shots = o.shots || {}; this.idle = o.idle || []; this.blend = o.blend || 0.12;
      this.r = (o.seed || 7) * 7919 % 2147483647;          // (its own dice, so it never changes a game's luck)
      this.reset(o.start || Object.keys(o.clips)[0]);
    }
    rnd() { this.r = (this.r * 16807) % 2147483647; return this.r / 2147483647; }
    reset(name) {
      this.now = name; this.on = [{ name, t: 0, w: 1 }]; this.shotOn = null; this.v = {}; this.springs = {}; this.still = 0; this.shotsDone = 0;
      this.life = { blink: 0, lookX: 0, lookY: 0, breath: 0 };
      this.nextBlink = 1 + this.rnd() * 2; this.blinkT = -1; this.nextLook = 1.5; this.want = [0, 0]; this.t = 0; this.nextIdle = 4 + this.rnd() * 3;
    }
    play(name) {
      if (name === this.now || !this.clips[name]) return this;
      this.now = name;
      // already fading out? it comes back from where it was (no jump); else it starts fresh
      if (!this.on.some(c => c.name === name)) this.on.push({ name, t: 0, w: 0 });
      return this;
    }
    shot(name) { if (this.shots[name]) { this.shotOn = { name, t: 0 }; this.shotsDone++; } return this; }
    stopShot() { if (this.shotOn) this.shotOn.t = Math.max(this.shotOn.t, this.shots[this.shotOn.name].secs - 0.15); return this; }   // (it eases out)
    follow(name, target, stiff = 170, wobble = 12) {
      const s = this.springs[name] || (this.springs[name] = { a: target, v: 0, to: target, k: stiff, d: wobble });
      s.to = target; s.k = stiff; s.d = calm() ? Math.max(wobble, 2 * Math.sqrt(stiff)) : wobble;      // (calm: no wobbling)
      return s.a;
    }
    step(dt, s) {
      this.t += dt;
      // blend: the clip that plays grows to 1, the others shrink away
      let sum = 0;
      for (const c of this.on) { c.t += dt; c.w = clamp(c.w + (c.name === this.now ? dt : -dt) / this.blend, 0, 1); }
      for (let i = this.on.length - 1; i >= 0; i--) if (this.on[i].w <= 0 && this.on[i].name !== this.now) this.on.splice(i, 1);
      const v = {};
      const parts = this.on.map(c => { const w = this.on.length === 1 ? 1 : ease.inOut(c.w); sum += w; return [this.clips[c.name](c.t, s || {}), w]; });
      if (sum < 1e-4) { parts[parts.length - 1][1] = 1; sum = 1; }
      for (const [pose, w] of parts) for (const k in pose) v[k] = (v[k] || 0) + pose[k] * w / sum;
      // the one-time move on top
      if (this.shotOn) {
        const sh = this.shots[this.shotOn.name]; this.shotOn.t += dt;
        const p = this.shotOn.t / sh.secs;
        if (p >= 1) this.shotOn = null;
        else {
          const w = ease.inOut(clamp(Math.min(this.shotOn.t / (sh.in || 0.12), (sh.secs - this.shotOn.t) / (sh.out || 0.18)), 0, 1)), pose = sh.pose(p, this.shotOn.t, s || {});
          for (const k in pose) v[k] = (v[k] || 0) + (pose[k] - (v[k] || 0)) * w;
        }
      }
      this.v = v;
      for (const k in this.springs) { const q = this.springs[k]; q.v += ((q.to - q.a) * q.k - q.v * q.d) * dt; q.a += q.v * dt; }
      this.alive(dt);
      return v;
    }
    alive(dt) {
      const L = this.life;
      L.breath = Math.sin(this.t * 2.6);
      // blinking: every few seconds, now and then twice in a row
      if (this.blinkT >= 0) { this.blinkT += dt; L.blink = ease.hill(this.blinkT / 0.16); if (this.blinkT > 0.16) { this.blinkT = -1; L.blink = 0; } }
      else if ((this.nextBlink -= dt) <= 0) { this.blinkT = 0; this.nextBlink = this.rnd() < 0.2 ? 0.25 : 1.8 + this.rnd() * 3; }
      // looking about: a quick move of the eyes, then they rest there
      if ((this.nextLook -= dt) <= 0) { this.nextLook = 0.9 + this.rnd() * 2.4; this.want = this.rnd() < 0.45 ? [0, 0] : [this.rnd() * 2 - 1, (this.rnd() * 2 - 1) * 0.6]; }
      const k = Math.min(1, dt * 14);
      L.lookX += (this.want[0] - L.lookX) * k; L.lookY += (this.want[1] - L.lookY) * k;
      // standing still for a while: something to do
      if (this.now !== 'idle' || calm()) { this.still = 0; this.nextIdle = 3.5; return; }
      this.still += dt;
      if (this.idle.length && !this.shotOn && (this.nextIdle -= dt) <= 0) {
        this.nextIdle = 4 + this.rnd() * 4;
        this.shot(this.idle[Math.floor(this.rnd() * this.idle.length)]);
      }
    }
    // for tests + the diagnostics screen
    info() { return { now: this.now, mixing: this.on.length, shot: this.shotOn && this.shotOn.name, shots: this.shotsDone, life: Object.assign({}, this.life), v: Object.assign({}, this.v) }; }
  }

  class Suspension {
    constructor(o = {}) { this.k = o.stiff || 130; this.d = o.damp || 11; this.max = o.max || 1; this.pitch = 0; this.roll = 0; this.heave = 0; this.vp = 0; this.vr = 0; this.vh = 0; }
    // forward / side = how hard it's pushed (about -1..1), bump = a kick from below (0 = none)
    step(dt, forward, side, bump) {
      const K = this.k, D = calm() ? 24 : this.d, m = this.max;
      if (bump) this.vh += bump;
      this.vp += ((clamp(forward, -1, 1) - this.pitch) * K - this.vp * D) * dt; this.pitch = clamp(this.pitch + this.vp * dt, -m, m);
      this.vr += ((clamp(side, -1, 1) - this.roll) * K - this.vr * D) * dt; this.roll = clamp(this.roll + this.vr * dt, -m, m);
      this.vh += (-this.heave * K * 1.6 - this.vh * D) * dt; this.heave = clamp(this.heave + this.vh * dt, -m, m);
    }
  }

  class Recorder {
    constructor(secs = 3, rate = 60) { this.n = Math.ceil(secs * rate); this.gap = 1 / rate; this.list = []; }
    clear() { this.list.length = 0; }
    add(t, nums) {
      const L = this.list;
      if (L.length && t - L[L.length - 1].t < this.gap * 0.95) return;
      L.push({ t, n: Float32Array.from(nums) });
      if (L.length > this.n) L.shift();
    }
    get start() { return this.list.length ? this.list[0].t : 0; }
    get end() { return this.list.length ? this.list[this.list.length - 1].t : 0; }
    at(t) {
      const L = this.list; if (!L.length) return null;
      let i = 0; while (i < L.length - 1 && L[i + 1].t <= t) i++;
      const a = L[i], b = L[i + 1]; if (!b || t <= a.t) return a.n;
      const k = (t - a.t) / (b.t - a.t), out = new Float32Array(a.n.length);
      for (let j = 0; j < out.length; j++) out[j] = a.n[j] + (b.n[j] - a.n[j]) * k;
      return out;
    }
  }

  // ---- slow motion + camera push-ins (the kit asks rate() every frame and moves the picture with apply()) ----
  function makeFilm(g) {
    let slowT = 0, slowK = 1, rate = 1, pushT = 0, pushLen = 1, px = 0, py = 0, pk = 1, counts = { slow: 0, push: 0 }, before = null, after = null;
    return {
      slow(k, secs) { counts.slow++; if (calm() || g.demo) return; slowK = clamp(k, 0.15, 1); slowT = Math.min(2.5, secs); },
      push(x, y, k, secs) { counts.push++; if (calm()) return; px = x; py = y; pk = clamp(k, 1, 1.25); pushLen = pushT = secs; },
      // (real seconds, not game seconds: slow motion must not slow itself down)
      tick(dt) { slowT = Math.max(0, slowT - dt); pushT = Math.max(0, pushT - dt); rate += ((slowT > 0 ? slowK : 1) - rate) * Math.min(1, dt * 14); if (slowT <= 0 && rate > 0.98) rate = 1; return rate; },
      apply(ctx) { before = after = null; if (!pushT) return; before = ctx.getTransform(); const k = 1 + (pk - 1) * ease.hill(Math.pow(1 - pushT / pushLen, 0.6)); ctx.translate(px, py); ctx.scale(k, k); ctx.translate(-px, -py); after = ctx.getTransform(); },
      // a game calls hud(ctx) just before it draws its score / buttons, so they stay put while the camera leans in;
      // the kit calls world(ctx) after the game's picture (the particles belong to the world again)
      hud(ctx) { if (before) ctx.setTransform(before); },
      world(ctx) { if (after) ctx.setTransform(after); },
      reset() { slowT = pushT = 0; rate = 1; },
      info() { return Object.assign({ rate, pushing: pushT > 0 }, counts); },
    };
  }

  window.Arcade.motion = { Animator, Suspension, Recorder, makeFilm, ease };
})();
