// =====================================================================
// Feed the Animals (20-point plan #9, Nov 29): a game for the youngest players.
//
// Hungry animals sit in a row. Each one shows what it wants in a speech bubble
// (a PICTURE: no reading). Drag that food from the picnic blanket into its
// mouth: munch munch, hearts, and a happy dance! Give it the wrong thing and it
// just shakes its head "mm-mm" and the food hops back to the blanket. Nobody
// ever loses: when every heart at the top is full, the animals throw a party.
//
// Little fingers that can't drag yet can TAP instead: tap a food (it hops up),
// then tap the animal. Tapping an animal with nothing picked tickles it.
//
//   Easy (and little kids): 2 animals, 3 foods on the blanket, 6 snacks, the right
//                           food starts to glow after a few seconds, and a drop
//                           anywhere on the animal counts.
//   Normal:    3 animals, 5 foods, 8 snacks, a hint after 8 s.
//   Challenge: 3 animals, 6 foods, 10 snacks, and sometimes an animal wants
//              TWO of something (count them!).
// Stars only count mix-ups (Easy gives 3 for up to 3 mix-ups).
//
// 4 places (the levels, feed/art.js PLACES): Farm, Jungle, Woods, Pond. Each
// next place opens once the one before is finished.
// Saved (g.save.data): snacks = all snacks ever given, fed = { animalId: n }.
// Every drawing is in feed/art.js (SVG pictures, made into images once).
// Test hooks at the end: window.__feedState(), window.__feedTest.
// =====================================================================
(function () {
  'use strict';
  const A = window.FeedArt;
  const { clamp } = Arcade.math;
  const D = Arcade.draw, INK = '#2b2b2b';
  const W = 960, H = 540;

  // ---- the layout (view px) ----
  const FOOT = 372;                 // where the animals' feet are
  const SZ = 200;                   // an animal picture is 200 x 200 (its art box)
  const BLANKET = 412;              // the top of the picnic blanket
  const SLOT_Y = 478;               // the foods on the blanket
  const FOOD = 88;                  // a food picture on the blanket
  const BUB_Y = 106;                // the middle of a speech bubble

  // ---- how it plays per difficulty (little kids always get Easy) ----
  const GOAL = { easy: 6, normal: 8, challenge: 10 };          // snacks to fill every heart
  const SLOTS = { easy: 3, normal: 5, challenge: 6 };          // foods on the blanket
  const HINT = { easy: 4, normal: 8, challenge: 12 };          // seconds without a snack before the right food glows
  const REACH = { easy: 150, normal: 120, challenge: 110 };    // how near the mouth a drop must be
  const DOUBLE = { easy: 0, normal: 0, challenge: 0.35 };      // chance an animal wants TWO
  const mode = (g) => (g.little ? 'easy' : g.difficulty) || 'normal';

  // ---- pictures: each SVG becomes an Image once (drawn twice as big as shown: sharp on phones) ----
  const imgs = {};
  function pic(key, svg, px) {
    if (imgs[key]) return imgs[key];
    const im = new Image();
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', `<svg width="${px}" height="${px}" `));
    return (imgs[key] = im);
  }
  const animalImg = (id, face) => pic('a-' + id + '-' + face, A.animalSVG(id, face), 400);
  // (Dec 17) the animal in layers: tail, body, head (per face; 'idle' / 'want' heads without their eyes: drawn live)
  const layerImg = (id, part, face) => pic('l-' + id + '-' + part + '-' + (face || ''), A.layerSVG(id, part, face || 'idle', face === 'idle' || face === 'want'), 400);
  const LAYER_FACES = ['idle', 'blink', 'want', 'chew', 'no'];
  const foodImg = (id) => pic('f-' + id, A.foodSVG(id), 200);
  const ready = (im) => im && im.complete && im.naturalWidth > 0;

  let G = null, S = null;
  const placeOf = (lv) => A.PLACES.find(p => p.id === (lv && lv.id)) || A.PLACES[0];
  const rnd = () => S.rand();
  const pickOne = (list) => list[Math.floor(rnd() * list.length)];

  // ---------------------------------------------------------------
  // Setting up a place
  // ---------------------------------------------------------------
  function setup(g, level) {
    G = g;
    const place = placeOf(level), md = mode(g);
    const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0;
    S = { place, rand: Arcade.math.seeded ? Arcade.math.seeded(seed) : Math.random,
      animals: [], slots: [], drag: null, fly: [], sel: -1, fed: 0, goal: GOAL[md], oops: 0, idle: 0,
      party: 0, over: false, clock: 0, tickles: 0, doubles: 0, bg: null, bgK: 0, demoFeeds: 0 };
    // which animals: Easy = 2 of the place's 3 (a different pair each time), else all 3
    let ids = place.animals.slice();
    if (md === 'easy') { const skip = Math.floor(rnd() * 3); ids = ids.filter((_, i) => i !== skip); }
    const xs = ids.length === 2 ? [300, 660] : [190, 480, 770];
    S.animals = ids.map((id, i) => ({
      id, a: A.animalById[id], x: xs[i], wish: null, wishT: 0.5 + i * 0.45, pop: 0, chew: 0, dance: 0, no: 0,
      blink: 0, blinkT: 1.5 + rnd() * 3, tickle: 0, near: 0, tilt: 0, sq: g.juice.squash('an' + i),
      anim: animator(i), head: 0, wag: 0, eyeX: 0, eyeY: 0,
    }));
    // the blanket's foods, evenly spaced
    const k = SLOTS[md], x0 = 480 - (k - 1) * 66, step = 132;
    for (let i = 0; i < k; i++) S.slots.push({ food: null, x: x0 + i * step, y: SLOT_Y, pop: 1, out: false, gone: 0, glow: 0 });
    for (const s of S.slots) { s.food = spareFood(); s.pop = 0.2 + rnd() * 0.3; }
    // the pictures this place needs (they load while the "get ready" jingle plays)
    for (const an of S.animals) {
      for (const f of ['idle', 'blink', 'want', 'chew', 'no']) animalImg(an.id, f);
      for (const f of LAYER_FACES) layerImg(an.id, 'head', f);
      layerImg(an.id, 'body'); if (an.a.tail) layerImg(an.id, 'tail');
    }
    S.bugs = [bug(0), bug(1)];
    S.clouds = [0, 1, 2, 3].map(i => ({ x: (i * 290 + 60) % 1100 - 80, y: 34 + (i % 3) * 30 + (i === 3 ? 12 : 0), k: [1, 0.7, 0.85, 0.55][i], v: [7, 4.5, 6, 3.5][i] }));
    for (const f of A.FOODS) foodImg(f.id);
  }

  // a food for the blanket that isn't on it yet (the place's foods first, then any)
  function spareFood(prefer) {
    const on = new Set(S.slots.map(s => s.food).filter(Boolean));
    if (prefer && !on.has(prefer)) return prefer;
    const mine = [...new Set(S.animals.flatMap(an => an.a.foods).concat(S.place.extra))].filter(f => !on.has(f));
    const any = A.FOODS.map(f => f.id).filter(f => !on.has(f));
    return pickOne(mine.length && rnd() < 0.75 ? mine : any.length ? any : mine);
  }
  // every food an animal is waiting for must be on the blanket: swap a food nobody wants for it
  function ensureTray() {
    const wanted = S.animals.filter(an => an.wish).map(an => an.wish.food);
    for (const f of wanted) {
      if (S.slots.some(s => s.food === f && !s.gone)) continue;
      const free = S.slots.filter(s => !s.out && !wanted.includes(s.food));
      const s = free.find(q => q.gone) || pickOne(free);
      if (!s) continue;
      s.food = f; s.gone = 0; s.pop = 0;
    }
  }
  // a new wish: one of the animal's two foods, if possible one nobody else wants right now
  function newWish(g, an) {
    const others = S.animals.filter(o => o !== an && o.wish).map(o => o.wish.food);
    const ok = an.a.foods.filter(f => !others.includes(f));
    const food = pickOne(ok.length ? ok : an.a.foods);
    const n = rnd() < DOUBLE[mode(g)] ? 2 : 1;
    an.wish = { food, n, left: n }; an.pop = 0;
    ensureTray();
    if (!g.demo) g.sfx('plink');
  }

  // ---------------------------------------------------------------
  // The rules (every 1/120 s)
  // ---------------------------------------------------------------
  const mouthOf = (an) => {
    const hop = danceHop(an);
    return { x: an.x - SZ / 2 + an.a.mouth[0] + shakeX(an), y: FOOT - SZ + an.a.mouth[1] + hop };
  };
  const danceHop = (an) => an.dance > 0 ? -Math.abs(Math.sin(an.dance * 11)) * 22 : 0;
  const shakeX = (an) => an.no > 0 ? Math.sin(an.no * 34) * 8 * Math.min(1, an.no * 3) : 0;
  // which animal is a spot over (Easy: anywhere on it; else near its mouth)
  function animalAt(g, x, y, reach) {
    let best = null, bd = 1e9;
    for (const an of S.animals) {
      const m = mouthOf(an), d = Math.hypot(x - m.x, y - m.y);
      const onIt = mode(g) === 'easy' && Math.abs(x - an.x) < 90 && y > FOOT - SZ + 20 && y < FOOT;
      if ((d < (reach || REACH[mode(g)]) || onIt) && d < bd) { best = an; bd = d; }
    }
    return best;
  }
  const slotAt = (x, y) => S.slots.find(s => !s.out && !s.gone && s.food && Math.abs(x - s.x) < 58 && Math.abs(y - s.y) < 56);

  // ---------------------------------------------------------------
  // (Dec 17, visual polish) the animals come alive: each one is an Animator (arcade/motion.js).
  // Its pose = how fast + far the tail wags, how the head tips and bobs; the springs make the head swing over to the food.
  // ---------------------------------------------------------------
  const ANIM_CLIPS = {
    idle: (t) => ({ wag: Math.sin(t * 2.6) * 0.1, tip: Math.sin(t * 0.8) * 0.025, bob: 0 }),
    hungry: (t) => ({ wag: Math.sin(t * 6.5) * 0.2, tip: Math.sin(t * 1.7) * 0.035, bob: Math.abs(Math.sin(t * 3.2)) * -2.5 }),
    chew: (t) => ({ wag: Math.sin(t * 13) * 0.34, tip: Math.sin(t * 2.4) * 0.05, bob: Math.max(0, Math.sin(t * 15)) * 4.5 }),
    no: (t) => ({ wag: 0, tip: Math.sin(t * 21) * 0.16, bob: 0 }),
  };
  const ANIM_SHOTS = {
    // tips the head to one side, as if asking "hm?"
    wonder: { secs: 1.6, in: 0.25, out: 0.35, pose: () => ({ tip: 0.17 }) },
    // a big happy stretch up, the tail going
    stretch: { secs: 1.3, in: 0.3, out: 0.3, pose: (p) => ({ bob: -7 * Math.sin(Math.PI * p), wag: Math.sin(p * 30) * 0.25 }) },
  };
  function animator(i) {
    return Arcade.motion && Arcade.motion.Animator ? new Arcade.motion.Animator({ clips: ANIM_CLIPS, shots: ANIM_SHOTS, idle: ['wonder', 'stretch'], seed: 3 + i * 5, blend: 0.18 }) : null;
  }
  function animate(g, an, dt) {
    const A_ = an.anim; if (!A_) return;
    A_.play(an.no > 0 ? 'no' : an.chew > 0 || an.tickle > 0 || an.dance > 0 ? 'chew' : an.wish ? 'hungry' : 'idle');
    const v = A_.step(dt);
    an.pose = v;
    // the head swings over to a food that comes near (a spring: it overshoots a little, then settles)
    const food = S.drag || S.fly.find(f => f.an === an);
    const want = food ? clamp((food.x - an.x) / 420, -1, 1) * (0.12 + 0.12 * an.near) : 0;
    an.head = A_.follow('head', want, 120, 9);
    // the eyes: on the food when there is one, else looking about
    const m = mouthOf(an);
    let ex = A_.life.lookX, ey = A_.life.lookY;
    if (food) { const dx = food.x - m.x, dy = food.y - (m.y - 34), d = Math.hypot(dx, dy) || 1; ex = dx / Math.max(d, 60); ey = dy / Math.max(d, 60); }
    const k = Math.min(1, dt * 16);
    an.eyeX += (clamp(ex, -1, 1) - an.eyeX) * k; an.eyeY += (clamp(ey, -1, 1) - an.eyeY) * k;
  }
  // a butterfly (or two) that flutters about and now and then rests on a head
  function bug(i) {
    return { i, x: i ? 760 : 160, y: i ? 140 : 190, t: i * 2.3, rest: null, restT: 3 + i * 4, wing: 0, hue: i ? ['#4cc9f0', '#90e0ef'] : ['#ff8fab', '#ffd166'] };
  }
  function stepBugs(dt) {
    for (const b of S.bugs) {
      b.t += dt; b.wing += dt * (b.rest ? 3 : 16);
      if (b.rest) {
        const an = b.rest, top = headTop(an);
        b.x += (top.x + (b.i ? 18 : -16) - b.x) * Math.min(1, dt * 6); b.y += (top.y - 4 - b.y) * Math.min(1, dt * 6);
        if ((b.restT -= dt) <= 0 || an.dance > 0 || an.no > 0 || an.tickle > 0) { b.rest = null; b.restT = 4 + Math.random() * 5; }
        continue;
      }
      // a lazy figure-of-eight over the meadow
      const cx = b.i ? 640 : 300, tx = cx + Math.sin(b.t * 0.37) * 260, ty = 170 + Math.sin(b.t * 0.74) * 70 + Math.sin(b.t * 3.1) * 10;
      b.x += (tx - b.x) * Math.min(1, dt * 1.6); b.y += (ty - b.y) * Math.min(1, dt * 1.6);
      if ((b.restT -= dt) <= 0) {
        const calmOnes = S.animals.filter(an => an.chew <= 0 && an.dance <= 0 && an.no <= 0 && !S.bugs.some(o => o.rest === an));
        if (calmOnes.length && !S.drag) { b.rest = calmOnes[Math.floor(Math.random() * calmOnes.length)]; b.restT = 2.5 + Math.random() * 2; }
        else b.restT = 2;
      }
    }
  }
  // the top of an animal's head, in view px (where a butterfly lands)
  function headTop(an) {
    const v = an.pose || {}, x = an.x + shakeX(an), y = FOOT + danceHop(an) + (v.bob || 0);
    const ang = an.tilt + (an.head || 0) + (v.tip || 0), hx = 0, hy = -SZ + an.a.top + 6 - (-60);
    return { x: x + Math.cos(ang) * hx - Math.sin(ang) * hy, y: y - 60 + Math.sin(ang) * hx + Math.cos(ang) * hy };
  }

  function update(g, dt) {
    if (!S) return;
    S.clock += dt;
    const p = g.input.pointer;
    // ---- the finger ----
    if (!S.over) {
      if (p.justDown) {
        S.idle = 0;
        const s = slotAt(p.x, p.y), an = !s && animalAt(g, p.x, p.y, 130);
        if (s) {
          s.out = true; S.sel = -1;
          S.drag = { food: s.food, slot: s, x: s.x, y: s.y, sx: p.x, sy: p.y, moved: false };
          g.sfx('pop'); g.juice.squash('food').hit(-0.25);
        } else if (an && S.sel >= 0) {
          // tap mode: the picked food flies over to the animal
          const sl = S.slots[S.sel]; S.sel = -1;
          if (sl && !sl.out && !sl.gone) { sl.out = true; S.fly.push({ food: sl.food, slot: sl, x: sl.x, y: sl.y, an, t: 0, dur: 0.45, x0: sl.x, y0: sl.y }); g.sfx('swish'); }
        } else if (an) tickle(g, an);
        else S.sel = -1;
      }
      const d = S.drag;
      if (d) {
        if (Math.hypot(p.x - d.sx, p.y - d.sy) > 14) d.moved = true;
        // the food follows the finger (a little above it, so the finger doesn't hide it)
        const tx = p.x, ty = p.y - (p.down ? 26 : 0);
        d.x += (tx - d.x) * Math.min(1, dt * 30); d.y += (ty - d.y) * Math.min(1, dt * 30);
        g.looks.trail(d.x, d.y, { on: d.moved });
        if (p.justUp || !p.down) letGo(g, d, p);
      }
    }
    // ---- foods flying (back to the blanket, or over to an animal in tap mode) ----
    for (let i = S.fly.length - 1; i >= 0; i--) {
      const f = S.fly[i];
      f.t += dt;
      const u = clamp(f.t / f.dur, 0, 1), e = 1 - (1 - u) * (1 - u);
      const to = f.an ? mouthOf(f.an) : { x: f.slot.x, y: f.slot.y };
      f.x = f.x0 + (to.x - f.x0) * e; f.y = f.y0 + (to.y - f.y0) * e - Math.sin(Math.PI * u) * 70;
      if (u >= 1) {
        S.fly.splice(i, 1);
        if (f.an) offer(g, f.an, f.food, f.slot);
        else { f.slot.out = false; f.slot.pop = 0.5; g.sfx('plink'); }
      }
    }
    // ---- the animals ----
    let waiting = false;
    for (const an of S.animals) {
      an.pop = Math.min(1, an.pop + dt * 3.2);
      if (an.chew > 0) an.chew -= dt;
      if (an.dance > 0) an.dance -= dt;
      if (an.no > 0) an.no -= dt;
      if (an.tickle > 0) an.tickle -= dt;
      an.blinkT -= dt;
      if (an.blinkT <= 0) { an.blink = 0.14; an.blinkT = 2.5 + rnd() * 3; }
      if (an.blink > 0) an.blink -= dt;
      if (!an.wish && !S.over && S.fed + wantedLeft() < S.goal) {
        an.wishT -= dt;
        if (an.wishT <= 0 && an.chew <= 0) newWish(g, an);
      }
      if (an.wish) waiting = true;
      // is a food close? (the hungry one opens its mouth wide; everyone leans towards it)
      const food = S.drag || S.fly.find(f => f.an === an);
      let near = 0;
      if (food) { const m = mouthOf(an); near = clamp(1 - (Math.hypot(food.x - m.x, food.y - m.y) - 60) / 200, 0, 1); }
      an.near = near;
      const lean = S.drag ? clamp((S.drag.x - an.x) / 500, -1, 1) * 0.07 * (0.3 + near) : 0;
      an.tilt += (lean - an.tilt) * Math.min(1, dt * 8);
      animate(g, an, dt);
    }
    if (S.bugs) stepBugs(dt);
    // ---- the hint: the right food glows after a while ----
    if (!S.drag && !S.fly.length && waiting && !S.over) S.idle += dt;
    const hintAfter = g.little ? 3 : HINT[mode(g)];
    const hint = S.idle > hintAfter ? S.animals.find(an => an.wish && an.chew <= 0) : null;
    for (const s of S.slots) {
      s.pop = Math.min(1, s.pop + dt * 3);
      if (s.gone > 0) { s.gone -= dt; if (s.gone <= 0) { s.gone = 0; s.food = spareFood(neededFood()); s.pop = 0; } }
      const glowNow = hint && s.food === hint.wish.food && !s.out;
      s.glow += ((glowNow ? 1 : 0) - s.glow) * Math.min(1, dt * 5);
    }
    S.hint = hint ? hint.id : null;
    // ---- the party at the end ----
    if (S.over && S.party > 0) {
      S.party -= dt;
      if (Math.floor((S.party + dt) * 3) !== Math.floor(S.party * 3)) {
        const x = 120 + rnd() * 720;
        g.particles.burst(x, 80 + rnd() * 120, { count: Arcade.calm && Arcade.calm() ? 6 : 16, shape: rnd() < 0.5 ? 'star' : 'heart', colors: ['#ffd166', '#ef476f', '#06d6a0', '#4cc9f0', '#ff8fab'], speed: 220, gravity: 200, life: 1 });
      }
      if (S.party <= 0) finishRound(g);
    }
  }
  // snacks still to give for the wishes showing now (so no new wish starts once the hearts will be full)
  const wantedLeft = () => S.animals.reduce((n, an) => n + (an.wish ? an.wish.left : 0), 0);
  // a food someone wants that isn't on the blanket (for a slot that refills)
  function neededFood() {
    for (const an of S.animals) if (an.wish && !S.slots.some(s => s.food === an.wish.food && !s.gone)) return an.wish.food;
    return null;
  }

  // the finger lets go of a food
  function letGo(g, d, p) {
    S.drag = null;
    // a tap (no real move) on a food = pick it (tap mode): it hops; tap an animal next
    if (!d.moved && Math.hypot(p.x - d.slot.x, p.y - d.slot.y) < 60) {
      d.slot.out = false; d.slot.pop = 0.4;
      S.sel = S.slots.indexOf(d.slot);
      g.sfx('click');
      return;
    }
    const an = animalAt(g, d.x, d.y + 10, g.little ? REACH.easy + 20 : null);
    if (an) {
      const m = mouthOf(an);
      // into the mouth: a quick gulp (the food slides in and gets small)
      S.fly.push({ food: d.food, slot: d.slot, x: d.x, y: d.y, x0: d.x, y0: d.y, an, t: 0, dur: Math.min(0.22, 0.08 + Math.hypot(m.x - d.x, m.y - d.y) / 900), gulp: true });
      return;
    }
    back(g, d.food, d.slot, d.x, d.y);
  }
  function back(g, food, slot, x, y) {
    S.fly.push({ food, slot, x, y, x0: x, y0: y, an: null, t: 0, dur: 0.38 });
    g.sfx('whoosh');
  }

  // a food arrives at an animal's mouth
  function offer(g, an, food, slot) {
    const m = mouthOf(an);
    if (!an.wish || an.wish.food !== food || an.chew > 0.3) {
      // not what it wants: a gentle head shake, and the food hops back
      an.no = 0.8; an.sq.hit(0.12);
      if (an.wish) S.oops++;
      g.sfx('nope');
      back(g, food, slot, m.x, m.y);
      return;
    }
    // YUM!
    an.wish.left--;
    an.chew = 1.1; an.dance = 1.5; an.sq.hit(0.3); S.idle = 0;
    S.fed++;
    g.juice.pop('fed', 0.5);
    g.sfx('pop');
    munch(g); voice(g, an);
    g.juice.sparkle(m.x, m.y - 10, { count: 8 });
    g.particles.burst(m.x, m.y - 30, { count: Arcade.calm && Arcade.calm() ? 3 : 6, shape: 'heart', colors: ['#ef476f', '#ff8fab'], speed: 120, gravity: -60, life: 1.1, size: 16, angle: -Math.PI / 2, spread: 1.6 });
    g.looks.splash(m.x, m.y - 20, { count: 10 });
    slot.out = false; slot.gone = 0.55;
    if (!g.demo) {
      const dt = g.save.data;
      dt.snacks = (dt.snacks || 0) + 1;
      dt.fed = dt.fed || {}; dt.fed[an.id] = (dt.fed[an.id] || 0) + 1;
      g.store();
      g.achieve('first', 'First snack!');
      if (dt.snacks >= 100) g.achieve('hundred', 'Snack machine!');
      if (an.wish.n === 2 && an.wish.left === 0) { S.doubles++; g.achieve('twins', 'Two, please!'); }
    } else S.demoFeeds++;
    if (an.wish.left <= 0) { an.wish = null; an.wishT = 1.5 + rnd() * 0.6; }
    else { an.pop = 0.4; ensureTray(); }
    if (S.fed >= S.goal) startParty(g);
  }
  function startParty(g) {
    S.over = true; S.party = 2.8; S.sel = -1;
    for (const an of S.animals) { an.wish = null; an.dance = 2.8; an.chew = Math.max(an.chew, 0.6); }
    g.music.stinger('treasure');
    g.sfx('win');
  }
  // tapping an animal with nothing picked = a tickle: it giggles and wiggles
  function tickle(g, an) {
    an.tickle = 0.5; an.dance = Math.max(an.dance, 0.45); an.sq.hit(-0.2);
    voice(g, an, 1.2);
    if (++S.tickles >= 5 && !g.demo) g.achieve('tickle', 'Giggles!');
  }
  // munch munch: three soft little bites
  function munch(g) {
    g.sfx('munch');
  }
  // each animal's own happy little sound
  function voice(g, an, up = 1) {
    const v = an.a.voice;
    g.tone(v.f * up, 0.16, { type: v.type, vol: 0.18, slide: v.slide, delay: 0.62 });
    g.tone(v.f * up * 1.25, 0.18, { type: v.type, vol: 0.16, slide: v.slide, delay: 0.82 });
  }

  function finishRound(g) {
    if (S.done) return;
    S.done = true;
    const md = mode(g), o = S.oops;
    const stars = md === 'easy' ? (o <= 3 ? 3 : 2) : md === 'normal' ? (o <= 1 ? 3 : o <= 3 ? 2 : 1) : (o === 0 ? 3 : o <= 2 ? 2 : 1);
    if (!g.demo) {
      g.achieve('full', 'Full tummies!');
      if (o === 0) g.achieve('perfect', 'Just right!');
      const done = A.PLACES.filter(p => p.id === S.place.id || (g.save.levels[p.id] || {}).done).length;
      if (done >= A.PLACES.length) g.achieve('all', 'Animal friend!');
    }
    const i = A.PLACES.indexOf(S.place);
    g.finish({
      win: true, stars,          // (no score: the happy animals are the prize)
      title: stars === 3 ? 'Yum yum yum!' : 'Happy tummies!',
      rows: [{ t: 'pics', items: S.animals.map(an => A.animalSVG(an.id, 'chew')), size: 90 }],
      next: i < A.PLACES.length - 1, delay: 200,
    });
  }

  // ---------------------------------------------------------------
  // Drawing
  // ---------------------------------------------------------------
  // the still background (sky, far things, ground, the picnic blanket + plates), painted once per place + size
  function paintBg(ctx) {
    const k = Math.min(2, Math.max(1, Math.round((ctx.getTransform().a || 1) * 2) / 2));
    const key = S.place.id + ':' + k + ':' + S.slots.length;
    if (S.bg && S.bgKey === key) return S.bg;
    const cv = document.createElement('canvas'); cv.width = W * k; cv.height = H * k;
    const c = cv.getContext('2d'); c.scale(k, k);
    const P = S.place;
    const sky = c.createLinearGradient(0, 0, 0, 330); sky.addColorStop(0, P.sky[0]); sky.addColorStop(1, P.sky[1]);
    c.fillStyle = sky; c.fillRect(0, 0, W, H);
    c.lineJoin = 'round'; c.lineCap = 'round';
    // far hills
    c.fillStyle = P.hill; c.strokeStyle = INK; c.lineWidth = 4;
    c.beginPath(); c.moveTo(-20, 300);
    c.bezierCurveTo(160, 220, 300, 230, 470, 284); c.bezierCurveTo(620, 230, 800, 220, 980, 290);
    c.lineTo(980, 400); c.lineTo(-20, 400); c.closePath(); c.fill(); c.stroke();
    props(c, P);
    // the ground
    c.fillStyle = P.ground;
    c.beginPath(); c.moveTo(-20, 318); c.bezierCurveTo(300, 300, 660, 300, 980, 318); c.lineTo(980, 560); c.lineTo(-20, 560); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = P.ground2;
    for (let i = 0; i < 26; i++) { const x = (i * 97) % 960 + 10, y = 330 + (i * 53) % 70; c.beginPath(); c.ellipse(x, y, 14, 4, 0, 0, Math.PI * 2); c.fill(); }
    if (P.water) pond(c);
    // the picnic blanket: red + white checks, scalloped top
    c.save();
    c.beginPath(); c.moveTo(-10, BLANKET + 8);
    for (let x = -10; x < 980; x += 40) c.quadraticCurveTo(x + 20, BLANKET - 6, x + 40, BLANKET + 8);
    c.lineTo(980, 560); c.lineTo(-10, 560); c.closePath();
    c.fillStyle = '#fff'; c.fill();
    c.save(); c.clip();
    c.fillStyle = 'rgba(239,71,111,0.45)';
    for (let x = 0; x < W; x += 56) c.fillRect(x, BLANKET - 10, 28, 160);
    for (let y = BLANKET; y < H; y += 56) c.fillRect(0, y, W, 28);
    c.restore();
    c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
    c.restore();
    // a plate under each food
    for (const s of S.slots) {
      c.fillStyle = 'rgba(0,0,0,0.12)'; c.beginPath(); c.ellipse(s.x, s.y + 34, 54, 14, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.ellipse(s.x, s.y + 22, 56, 22, 0, 0, Math.PI * 2); c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
      c.strokeStyle = '#d9e2ec'; c.lineWidth = 3; c.beginPath(); c.ellipse(s.x, s.y + 22, 40, 14, 0, 0, Math.PI * 2); c.stroke();
    }
    S.bg = cv; S.bgKey = key;
    return cv;
  }
  // the far things of each place (behind the animals)
  function props(c, P) {
    const fillStroke = (fill, w = 4) => { c.fillStyle = fill; c.fill(); c.lineWidth = w; c.strokeStyle = INK; c.stroke(); };
    if (P.id === 'farm') {
      // a red barn on the far right + a fence
      const bx = 900;
      c.beginPath(); c.moveTo(bx - 44, 312); c.lineTo(bx - 44, 246); c.lineTo(bx, 214); c.lineTo(bx + 44, 246); c.lineTo(bx + 44, 312); c.closePath(); fillStroke('#e63946');
      c.beginPath(); c.moveTo(bx - 52, 250); c.lineTo(bx, 208); c.lineTo(bx + 52, 250); c.lineWidth = 9; c.strokeStyle = INK; c.stroke(); c.lineWidth = 4; c.strokeStyle = '#fff'; c.stroke();
      c.beginPath(); c.rect(bx - 16, 272, 32, 40); fillStroke('#fff');
      c.beginPath(); c.moveTo(bx - 16, 272); c.lineTo(bx + 16, 312); c.moveTo(bx + 16, 272); c.lineTo(bx - 16, 312); c.stroke();
      for (let x = 20; x < 850; x += 46) { c.beginPath(); c.rect(x, 286, 12, 34); fillStroke('#fff8e7', 3); }
      c.beginPath(); c.rect(-10, 294, 866, 8); fillStroke('#fff8e7', 3);
    } else if (P.id === 'jungle') {
      // palm trees + hanging vines
      for (const [x, s] of [[120, 1], [560, 0.8], [860, 1.1]]) {
        c.beginPath(); c.moveTo(x - 8 * s, 300); c.quadraticCurveTo(x - 20 * s, 240, x, 180 * s + 60); c.lineTo(x + 12 * s, 180 * s + 60); c.quadraticCurveTo(x - 4 * s, 240, x + 8 * s, 300); c.closePath(); fillStroke('#a0613a');
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI + i * Math.PI / 4;
          c.beginPath(); c.ellipse(x + 2 + Math.cos(a) * 34 * s, 180 * s + 60 + Math.sin(a) * 16 * s, 40 * s, 12 * s, a, 0, Math.PI * 2); fillStroke('#2d9c5a', 3);
        }
      }
      c.lineWidth = 6; c.strokeStyle = '#2d9c5a';
      for (const x of [300, 420, 700]) { c.beginPath(); c.moveTo(x, -5); c.bezierCurveTo(x + 30, 50, x - 30, 80, x + 6, 120); c.stroke(); c.fillStyle = '#57cc99'; c.beginPath(); c.ellipse(x + 8, 120, 10, 6, 0.5, 0, Math.PI * 2); c.fill(); }
    } else if (P.id === 'woods') {
      // round trees + mushrooms
      for (const [x, r, col] of [[90, 60, '#6a994e'], [330, 48, '#e09a3e'], [620, 56, '#bc4749'], [880, 64, '#6a994e']]) {
        c.beginPath(); c.rect(x - 10, 240, 20, 70); fillStroke('#8d5524');
        c.beginPath(); c.arc(x, 230 - r * 0.3, r, 0, Math.PI * 2); fillStroke(col);
      }
      for (const [x, y] of [[40, 396], [918, 392]]) {
        c.beginPath(); c.rect(x - 6, y - 12, 12, 18); fillStroke('#fff8e7', 3);
        c.beginPath(); c.ellipse(x, y - 12, 18, 12, 0, Math.PI, 0); c.closePath(); fillStroke('#ef476f', 3);
        c.fillStyle = '#fff'; c.beginPath(); c.arc(x - 6, y - 17, 3, 0, Math.PI * 2); c.arc(x + 6, y - 15, 2.5, 0, Math.PI * 2); c.fill();
      }
    } else if (P.id === 'pond') {
      // reeds on the far bank
      for (const x of [60, 90, 880, 912]) {
        c.lineWidth = 5; c.strokeStyle = '#2d9c5a'; c.beginPath(); c.moveTo(x, 310); c.lineTo(x + 4, 230); c.stroke();
        c.beginPath(); c.ellipse(x + 4, 236, 6, 18, 0, 0, Math.PI * 2); fillStroke('#8d5524', 3);
      }
    }
  }
  // the pond: water behind the animals with lily pads
  function pond(c) {
    c.beginPath(); c.ellipse(480, 338, 470, 34, 0, 0, Math.PI * 2);
    c.fillStyle = '#4cc9f0'; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 3;
    for (const [x, y] of [[120, 336], [400, 346], [700, 332], [860, 344]]) { c.beginPath(); c.moveTo(x - 20, y); c.lineTo(x + 20, y); c.stroke(); }
    for (const [x, y] of [[60, 344], [600, 350], [910, 334]]) {
      c.beginPath(); c.moveTo(x, y); c.arc(x, y, 18, 0.4, Math.PI * 2 - 0.1); c.closePath();
      c.fillStyle = '#57cc99'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
    }
  }

  function render(g, ctx) {
    if (!S) setup(g, null);           // (behind the first menus: the farm to look at)
    ctx.drawImage(paintBg(ctx), 0, 0, W, H);
    const t = Arcade.calm && Arcade.calm() ? 0 : S.clock;
    // drifting clouds (puffy, painted once; the small far ones drift slower)
    if (S.clouds) for (const c of S.clouds) {
      const x = ((c.x + t * c.v) % 1180 + 1180) % 1180 - 110;
      ctx.drawImage(cloudPic(), x - 80 * c.k, c.y - 40 * c.k, 160 * c.k, 80 * c.k);
    }
    // the animals (+ their bubbles)
    for (const an of S.animals) drawAnimal(g, ctx, an);
    drawGrass(ctx, t);
    if (S.bugs) for (const b of S.bugs) drawBug(ctx, b);
    for (const an of S.animals) if (an.wish) drawBubble(g, ctx, an);
    // the foods on the blanket
    for (let i = 0; i < S.slots.length; i++) {
      const s = S.slots[i];
      if (!s.food || s.out || s.gone) continue;
      const pop = popScale(s.pop), sel = S.sel === i;
      const bob = sel ? -14 - Math.abs(Math.sin(S.clock * 6)) * 8 : s.glow > 0.05 ? -Math.abs(Math.sin(S.clock * 5)) * 10 * s.glow : 0;
      if (s.glow > 0.05 || sel) {
        ctx.save(); ctx.globalAlpha = sel ? 0.8 : 0.75 * s.glow;
        const gr = ctx.createRadialGradient(s.x, s.y + bob, 10, s.x, s.y + bob, 66);
        gr.addColorStop(0, 'rgba(255,240,140,1)'); gr.addColorStop(1, 'rgba(255,240,140,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(s.x, s.y + bob, 66, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      drawFood(ctx, s.food, s.x, s.y + bob, FOOD * pop);
    }
    // foods in the air
    for (const f of S.fly) {
      const u = clamp(f.t / f.dur, 0, 1), size = f.gulp ? FOOD * (1.1 - 0.8 * u) : f.an ? FOOD * (1 - 0.5 * u) : FOOD;
      drawFood(ctx, f.food, f.x, f.y, size);
    }
    // the food in the finger: a bit bigger, with a shadow
    if (S.drag) {
      const d = S.drag, sq = g.juice.squash('food');
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.beginPath(); ctx.ellipse(d.x, d.y + 56, 34, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.translate(d.x, d.y); ctx.scale(sq.sx, sq.sy); ctx.rotate(Math.sin(S.clock * 9) * 0.08);
      drawFood(ctx, d.food, 0, 0, FOOD * 1.18); ctx.restore();
    }
    g.filmBars(ctx);
    // the hearts at the top: one per snack, filled as they're eaten
    drawHearts(g, ctx);
  }
  const popScale = (u) => { if (u >= 1) return 1; const c = 1.7; const v = u - 1; return Math.max(0.01, 1 + (c + 1) * v * v * v + c * v * v); };
  function drawFood(ctx, id, x, y, size) {
    const im = foodImg(id);
    if (ready(im)) ctx.drawImage(im, x - size / 2, y - size / 2, size, size);
  }
  function drawAnimal(g, ctx, an) {
    const face = an.no > 0 ? 'no' : an.chew > 0 || an.tickle > 0 ? 'chew' : an.near > 0.35 && an.wish && (S.drag || S.fly.length) && foodNearIs(an) ? 'want' : an.blink > 0 ? 'blink' : 'idle';
    const hop = danceHop(an), x = an.x + shakeX(an) * 0.4;
    const wig = an.dance > 0 ? Math.sin(an.dance * 9) * 0.07 : 0;
    // the shadow (smaller while it hops)
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.beginPath(); ctx.ellipse(an.x, FOOT, 62 * (1 + hop / 120), 12 * (1 + hop / 160), 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(x, FOOT + hop);
    ctx.rotate(an.tilt + wig);
    ctx.scale(an.sq.sx, an.sq.sy);
    const head = layerImg(an.id, 'head', face), body = layerImg(an.id, 'body'), tail = an.a.tail ? layerImg(an.id, 'tail') : null;
    if (!ready(head) || !ready(body) || (tail && !ready(tail))) {
      // (the layers are still loading: the whole animal in one piece, as before)
      const im = animalImg(an.id, face), base = animalImg(an.id, 'idle'), pic = ready(im) ? im : ready(base) ? base : null;
      if (pic) ctx.drawImage(pic, -SZ / 2, -SZ, SZ, SZ);
      if (g.looks.hat) Arcade.looks.drawHat(ctx, g.looks.hat, 0, -SZ + an.a.top + 6, 96, 0);
      ctx.restore(); return;
    }
    const v = an.pose || {}, calmK = Arcade.calm && Arcade.calm() ? 0.35 : 1;
    const breath = an.anim ? an.anim.life.breath : 0;
    // the tail wags round where it joins the body
    if (tail) {
      const [tx, ty] = an.a.tailAt;
      ctx.save(); ctx.translate(tx - 100, ty - 200); ctx.rotate((v.wag || 0) * calmK); ctx.translate(-(tx - 100), -(ty - 200));
      ctx.drawImage(tail, -SZ / 2, -SZ, SZ, SZ); ctx.restore();
    }
    // the body breathes (a little taller, then back)
    ctx.save(); ctx.scale(1 - breath * 0.008 * calmK, 1 + breath * 0.016 * calmK);
    ctx.drawImage(body, -SZ / 2, -SZ, SZ, SZ); ctx.restore();
    // the head tips round the neck (and bobs while chewing), the hat goes with it
    const [nx, ny] = A.NECK;
    ctx.save();
    ctx.translate(nx - 100, ny - 200 + ((v.bob || 0) - breath * 1.2) * calmK);
    ctx.rotate(((v.tip || 0) + (an.head || 0)) * calmK);
    ctx.translate(-(nx - 100), -(ny - 200));
    ctx.drawImage(head, -SZ / 2, -SZ, SZ, SZ);
    if (face === 'idle' || face === 'want') drawEyes(ctx, an, face === 'want');
    if (g.looks.hat) Arcade.looks.drawHat(ctx, g.looks.hat, 0, -SZ + an.a.top + 6, 96, 0);
    ctx.restore();
    ctx.restore();
  }
  // the open eyes, drawn live so they can look at the food (in the art box, feet at 0,0)
  function drawEyes(ctx, an, big) {
    const r = big ? 11.5 : 9, ox = an.eyeX * 3.4, oy = an.eyeY * 2.6;
    for (const [ex0, ey0] of A.EYES) {
      const ex = ex0 - 100 + ox, ey = ey0 - 200 + oy;
      ctx.fillStyle = A.INK; ctx.beginPath(); ctx.arc(ex, ey, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(ex + (big ? 3.5 : 3), ey - (big ? 3.5 : 3), big ? 4.4 : 3.4, 0, Math.PI * 2); ctx.fill();
      if (big) { ctx.beginPath(); ctx.arc(ex - 3.5, ey + 4, 1.9, 0, Math.PI * 2); ctx.fill(); }
    }
  }
  // a puffy cloud, painted once
  let cloudCv = null;
  function cloudPic() {
    if (cloudCv) return cloudCv;
    const cv = document.createElement('canvas'); cv.width = 320; cv.height = 160;
    const c = cv.getContext('2d'); c.scale(2, 2);
    const puffs = [[44, 50, 26], [74, 36, 30], [108, 46, 24], [124, 56, 16], [28, 58, 16]];
    // the shaded underside first, then the bright top slightly higher
    c.fillStyle = '#dcecff';
    for (const [x, y, r] of puffs) { c.beginPath(); c.arc(x, y + 4, r, 0, Math.PI * 2); c.fill(); }
    c.beginPath(); D.rr(c, 20, 52, 116, 22, 11); c.fill();
    c.fillStyle = '#ffffff';
    for (const [x, y, r] of puffs) { c.beginPath(); c.arc(x, y - 1, r - 2, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.arc(68, 28, 10, 0, Math.PI * 2); c.fill();
    return (cloudCv = cv);
  }
  // little tufts of grass in front of the feet that sway in the breeze
  const TUFTS = [[70, 0], [205, 1], [338, 0], [420, 2], [548, 1], [612, 0], [745, 2], [892, 1], [130, 2], [828, 0]];
  function drawGrass(ctx, t) {
    const P = S.place, y0 = FOOT + 26;
    ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = INK;
    for (const [x, kind] of TUFTS) {
      const sway = Math.sin(t * 1.6 + x * 0.05) * 5;
      ctx.fillStyle = kind === 2 ? P.ground : P.ground2;
      ctx.beginPath(); ctx.moveTo(x - 16, y0);
      ctx.quadraticCurveTo(x - 12, y0 - 14, x - 14 + sway * 0.7, y0 - 24);
      ctx.quadraticCurveTo(x - 6, y0 - 12, x - 3, y0 - 8);
      ctx.quadraticCurveTo(x - 2, y0 - 22, x + sway, y0 - 34);
      ctx.quadraticCurveTo(x + 4, y0 - 18, x + 5, y0 - 9);
      ctx.quadraticCurveTo(x + 10, y0 - 16, x + 15 + sway * 0.8, y0 - 22);
      ctx.quadraticCurveTo(x + 13, y0 - 10, x + 16, y0);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      if (kind === 1) {
        // a little flower on a stalk
        const fx = x + 8 + sway * 1.1, fy = y0 - 38;
        ctx.beginPath(); ctx.moveTo(x + 6, y0 - 6); ctx.quadraticCurveTo(x + 9, y0 - 22, fx, fy); ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = (x * 7) % 3 < 1 ? '#fff' : (x * 7) % 3 < 2 ? '#ffd166' : '#ff8fab';
        for (let k = 0; k < 5; k++) { const a = k * 1.2566 + t * 0.2; ctx.beginPath(); ctx.arc(fx + Math.cos(a) * 5.5, fy + Math.sin(a) * 5.5, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
        ctx.fillStyle = '#f4a93a'; ctx.beginPath(); ctx.arc(fx, fy, 3.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }
  }
  function drawBug(ctx, b) {
    const flap = Math.abs(Math.sin(b.wing)), calmW = Arcade.calm && Arcade.calm() ? 0.6 : 1;
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.sin(b.t * 2) * 0.15);
    ctx.lineWidth = 2.5; ctx.strokeStyle = INK;
    for (const s of [-1, 1]) {
      ctx.save(); ctx.scale(s * (0.25 + 0.75 * (b.rest ? 0.8 : flap * calmW + (1 - calmW) * 0.8)), 1);
      ctx.fillStyle = b.hue[0]; ctx.beginPath(); ctx.ellipse(8, -6, 9, 7, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = b.hue[1]; ctx.beginPath(); ctx.ellipse(6, 5, 6, 5, 0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(0, 0, 2.6, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-1, -7); ctx.quadraticCurveTo(-4, -13, -6, -14); ctx.moveTo(1, -7); ctx.quadraticCurveTo(4, -13, 6, -14); ctx.lineWidth = 1.6; ctx.stroke();
    ctx.restore();
  }
  // is the food coming near this animal the one it wants?
  function foodNearIs(an) {
    const f = S.drag || S.fly.find(q => q.an === an);
    return f && an.wish && f.food === an.wish.food;
  }
  function drawBubble(g, ctx, an) {
    const s = popScale(an.pop), hinted = S.hint === an.id;
    const wob = hinted ? Math.sin(S.clock * 8) * 0.06 : 0;
    const bw = an.wish.left > 1 ? 150 : 112, bh = 92;
    ctx.save();
    ctx.translate(an.x, BUB_Y + bh / 2 + 18);
    ctx.rotate(wob); ctx.scale(s, s);
    ctx.translate(0, -bh / 2 - 18);
    // the bubble + its little tail pointing at the animal
    ctx.beginPath();
    D.rr(ctx, -bw / 2, -bh / 2, bw, bh, 30);
    ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-14, bh / 2 - 3); ctx.lineTo(0, bh / 2 + 22); ctx.lineTo(14, bh / 2 - 3); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(-12, bh / 2 - 8, 24, 7);
    // what it wants (two of them = two pictures)
    if (an.wish.left > 1) { drawFood(ctx, an.wish.food, -32, 0, 66); drawFood(ctx, an.wish.food, 32, 0, 66); }
    else drawFood(ctx, an.wish.food, 0, 0, 74);
    ctx.restore();
  }
  function drawHearts(g, ctx) {
    const n = S.goal, gap = 34, x0 = 480 - (n - 1) * gap / 2, y = 26;
    const big = g.juice.size('fed');
    for (let i = 0; i < n; i++) {
      const full = i < S.fed, last = i === S.fed - 1;
      heart(ctx, x0 + i * gap, y, last ? 13 * big : 13, full ? '#ef476f' : 'rgba(255,255,255,0.75)');
    }
  }
  function heart(ctx, x, y, r, fill) {
    ctx.beginPath();
    ctx.moveTo(x, y + r * 0.9);
    ctx.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.7, y - r * 1.3, x, y - r * 0.45);
    ctx.bezierCurveTo(x + r * 0.7, y - r * 1.3, x + r * 1.6, y - r * 0.2, x, y + r * 0.9);
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 3.5; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.stroke();
  }

  // ---------------------------------------------------------------
  // "Show me": the hand drags the right food into a hungry mouth
  // ---------------------------------------------------------------
  function demoThink(g, hand, t) {
    if (t < 0.3) S.demoFeeds = 0;
    if (hand.busy() || S.drag || S.fly.length || S.over || S.demoFeeds >= 3) return;
    const an = S.animals.find(q => q.wish && q.chew <= 0 && q.pop >= 1);
    if (!an) return;
    const s = S.slots.find(q => q.food === an.wish.food && !q.out && !q.gone);
    if (!s) return;
    const m = mouthOf(an);
    hand.drag(s.x, s.y, m.x, m.y + 20, 0.9, 0.15);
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
  const CI = 'stroke="#2b2b2b" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
  const Sv = (inner) => `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
  const at = (svg, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${A.inner(svg)}</g>`;
  const HAND = `<path d="M50 74 L50 52 C50 48 56 48 56 52 L56 62 C57 60 61 60 61 63 C62 61 66 62 66 64 L66 72 C66 79 62 82 57 82 Z" fill="#fff" ${CI} stroke-width="3"/>`;
  const howBubble = (food) => `<rect x="8" y="4" width="40" height="32" rx="12" fill="#fff" ${CI}/><path d="M22 35 L28 44 L34 35" fill="#fff" ${CI}/>` + at(A.foodSVG(food), 12, 4, 0.32);

  Arcade.start({
    id: 'feed',
    title: 'Feed the Animals',
    looks: { kinds: ['hat', 'trail'] },      // (the Star Road: every animal wears your hat; your trail follows the food)
    trophies: [
      { id: 'first', name: 'First snack', how: 'Feed an animal' },
      { id: 'full', name: 'Full tummies', how: 'Fill every heart' },
      { id: 'perfect', name: 'Just right', how: 'Fill every heart with no mix-ups' },
      { id: 'twins', name: 'Two, please!', how: 'Give an animal TWO snacks it asked for' },
      { id: 'all', name: 'Animal friend', how: 'Finish all 4 places' },
      { id: 'hundred', name: 'Snack machine', how: 'Give 100 snacks' },
      { id: 'tickle', name: 'Giggles', how: 'Tickle the animals 5 times', secret: true },
    ],
    logo: Arcade.logo({
      badge: Arcade.badges.feed,
      title: 'Feed the', title2: 'Animals', colors: ['#ffffff', '#ffd166'], bg: '#7bd389' }),
    film: { y: 110 }, // (the film look at the start + the end: g.filmBars in shared.js)
    view: { w: W, h: H },
    background: '#3a7d44',
    littleSpeed: 1,
    // (Nov 30, Keith: "new, catchier tunes": a munchy "nom-nom-nom, YUM!" hook that climbs a step each time,
    //  and a chorus that keeps hopping up like a happy animal asking for more. The bridge stayed.)
    music: { tempo: 104, root: 65, scale: 'major', prog: [[1, 4, 5, 1], [6, 4, 5, 5], [4, 5, 1, 1]], drums: 'soft', bass: 'bounce', lead: 'uke', harmony: 'marimba', swing: 0.12, pad: false, arp: true, arpSound: 'marimba', seed: 2911,
      tune: { A: '5/2 5 5 6 8/4 5 | 6/2 6 6 7 8/4 6 | 7/2 7 7 8 9/4 7 | 8/2 r 5 r 8/8',
              B: '10/4 8/2 10 13/4 10 | 11/4 8/2 11 13/4 11 | 12/4 9/2 11 12/4 9 | 7/4 9 12/8',
              C: '4/8 6/8 | 5/8 7/8 | 3/8 5/8 | 5/16' } },
    // (Nov 30: new verse + chorus: a little "yum-yum" bounce that answers itself, then a chorus that climbs)
    menuMusic: { tempo: 92, root: 62, scale: 'major', prog: [[1, 6, 4, 5], [4, 5, 1, 1], [6, 4, 5, 5]], drums: 'soft', bass: 'whole', lead: 'flute', harmony: 'uke', pad: true, arp: true, arpSound: 'kalimba', seed: 2912,
      tune: { A: '5/2 3 5/4 8 5 | 6/2 3 6/4 8 6 | 6/2 4 6/4 8 10 | 9/2 7 5/4 7/8',
              B: '8/4 10/2 8 11/8 | 9/4 11/2 9 12/8 | 10/4 12/2 13 12/8 | 8/12 r/4',
              C: '6/4 8 10/8 | 4/4 6 8/8 | 5/4 7 9/8 | 7/4 5 2/8' } },
    levelsTitle: 'Pick a place',
    // the Farm + Jungle are Easy, the Woods Normal, the Pond a Challenge (little kids: always Easy)
    levelDifficulty: (lv) => ({ farm: 'easy', jungle: 'easy', woods: 'normal', pond: 'challenge' })[lv.id] || 'normal',
    showMe: { secs: 7, think: demoThink },
    howTo: [
      { pic: Sv(at(A.animalSVG('bunny', 'idle'), 30, 32, 0.24) + howBubble('carrot')), text: 'What does it want?' },
      { pic: Sv(at(A.foodSVG('carrot'), 6, 40, 0.36) + `<path d="M40 56 Q52 40 62 46" fill="none" ${CI} stroke-dasharray="4 7"/>` + at(A.animalSVG('bunny', 'want'), 36, 22, 0.24) + HAND), text: 'Drag it to the mouth', keys: 'or tap the food, then the animal' },
      { pic: Sv(at(A.animalSVG('bunny', 'chew'), 18, 18, 0.32) + `<path d="M16 22 l4 -4 4 4 -4 5z M60 16 l4 -4 4 4 -4 5z" fill="#ef476f" ${CI} stroke-width="2.5"/>`), text: 'Yum! A happy dance!' },
      { pic: Sv([0, 1, 2, 3, 4].map(i => `<path d="M${10 + i * 15} 46 c-8 -6 -8 -14 0 -12 c8 -2 8 6 0 12z" fill="${i < 3 ? '#ef476f' : '#fff'}" ${CI} stroke-width="2.5"/>`).join('')), text: 'Fill every heart!' },
    ],
    controlsSteps: 2,
    levels,
    canvasMenus: true,
    setup,
    update,
    draw: render,
  });

  // ---- test hooks ----
  window.__feedState = () => S && ({
    place: S.place.id, fed: S.fed, goal: S.goal, oops: S.oops, over: S.over, done: !!S.done, sel: S.sel, hint: S.hint,
    animals: S.animals.map(an => ({ id: an.id, x: an.x, wish: an.wish && { ...an.wish }, chew: an.chew > 0, no: an.no > 0, dance: an.dance > 0, mouth: mouthOf(an),
      clip: an.anim && an.anim.now, head: an.head, eyes: [an.eyeX, an.eyeY], wag: an.pose ? an.pose.wag || 0 : 0 })),
    bugs: (S.bugs || []).map(b => ({ x: b.x, y: b.y, rest: b.rest ? b.rest.id : null })),
    slots: S.slots.map(s => ({ food: s.food, x: s.x, y: s.y, out: s.out, gone: s.gone > 0, glow: s.glow })),
    drag: S.drag && { food: S.drag.food, x: S.drag.x, y: S.drag.y }, flying: S.fly.length,
  });
  window.__feedTest = {
    // where to drag from / to for an animal's wish: { from: [x, y], to: [x, y] } (view px), or null
    route(i = 0) {
      const an = S.animals[i]; if (!an || !an.wish) return null;
      const s = S.slots.find(q => q.food === an.wish.food && !q.out && !q.gone);
      const m = mouthOf(an);
      return s ? { from: [s.x, s.y], to: [m.x, m.y], food: an.wish.food } : null;
    },
    // a food on the blanket nobody (or not this animal) wants
    wrong(i = 0) {
      const an = S.animals[i]; const s = S.slots.find(q => q.food && !q.out && !q.gone && (!an.wish || q.food !== an.wish.food));
      return s ? { from: [s.x, s.y], to: [mouthOf(an).x, mouthOf(an).y], food: s.food } : null;
    },
    // the playtest robot: run the rules for a while at once; hand animal i the right (or a wrong) snack
    step: (sec) => { for (let i = 0; i < Math.round(sec * 120) && G.state === 'play'; i++) update(G, 1 / 120); return !!S.done; },
    give(i, right) { const an = S.animals[i]; const s = S.slots.find(q => q.food && !q.out && !q.gone && (right ? an.wish && q.food === an.wish.food : !an.wish || q.food !== an.wish.food)); if (!s) return false; s.out = true; offer(G, an, s.food, s); return true; },
    // feed animal i its wish at once (no finger)
    feed(i = 0) { const an = S.animals[i], s = S.slots.find(q => an.wish && q.food === an.wish.food && !q.out && !q.gone); if (s) { s.out = true; offer(G, an, s.food, s); return true; } return false; },
    fill() { S.fed = S.goal - 1; },
    images: () => Object.values(imgs).filter(ready).length,
  };
})();
