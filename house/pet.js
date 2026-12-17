// =====================================================================
// My House: your pet (Dec 8, 20-point plan #11).
//
// Pick a pet (puppy, kitty, bunny, piggy, turtle or duck, each in 4 colors). It lives in My House:
// it trots about every room, plays with your toys, and comes running to say hello the first time
// you visit each day. On its own screen you can feed it, pat it and throw it a toy. It is NEVER sad,
// hungry or sick: nothing ever goes down. Feeding, patting and playing each fill a heart for today;
// all 3 hearts = a happy day (+1 house coin, once a day).
//
// The pictures are the animals from Feed the Animals (feed/art.js, FeedArt) in the pet's own color.
//
// window.HousePet =
//   PETS                 - [{ id, colors: [4], foods: [3 food ids] }] (the first two foods are its favorites)
//   svg(kind, color, face)  - the pet as an SVG (200 x 200, feet at the bottom middle); faces as in FeedArt
//   img(kind, color, face)  - the same as a picture (made once, kept)
//   Brain                - what a pet is doing: walk / run / sit / happy / eat / hop / play / call (see below)
//   draw(ctx, pet, brain, x, footY, size)   - a pet, drawn as its brain says (bobbing, hopping, face...)
//   voice(kind, up)      - its happy little sound
//   stage(o)             - the pet's own screen: a canvas with a bowl, food, a toy (see makeStage)
//   todaySVG(today)      - 3 badges: fed / patted / played (a pink heart each once done today)
//   ICON / BOWL / HAND / BALL - small pictures (48 x 48)
// =====================================================================
(function () {
  'use strict';
  const FA = window.FeedArt;
  const INK = '#2b2b2b';
  const R = Math.random;

  // ---- the pets: an animal from Feed the Animals + 4 colors (the first = its own) ----
  //   accents = other colors in its picture that should follow the body color (made a bit darker)
  const PETS = [
    { id: 'puppy', colors: ['#e0a96d', '#ffd166', '#c0c8d0', '#f4f1ee'], extra: 'apple', accents: ['#c98a4b'] },
    { id: 'kitty', colors: ['#ffb347', '#c0c8d0', '#f4f1ee', '#ffc8dd'], extra: 'strawberry', accents: ['#e8833a'] },
    { id: 'bunny', colors: ['#f4f1ee', '#d9b38c', '#c0c8d0', '#ffc8dd'], extra: 'apple', accents: [] },
    { id: 'piggy', colors: ['#ffb3c6', '#d9b38c', '#c8b6ff', '#f4f1ee'], extra: 'banana', accents: [] },
    { id: 'turtle', colors: ['#7bd389', '#9bf6ff', '#ffd166', '#c8b6ff'], extra: 'apple', accents: [] },
    { id: 'duck', colors: ['#ffe066', '#f4f1ee', '#9bf6ff', '#ffc8dd'], extra: 'strawberry', accents: [] },
  ].filter(p => FA && FA.animalById[p.id]);
  PETS.forEach(p => { p.foods = FA.animalById[p.id].foods.concat(p.extra); });
  const petById = (id) => PETS.find(p => p.id === id) || PETS[0];

  // a color made lighter (k > 0, towards white) or darker (k < 0, towards black)
  function mix(hex, k) {
    const n = parseInt(hex.slice(1), 16), ch = [n >> 16, (n >> 8) & 255, n & 255];
    const t = k > 0 ? 255 : 0, a = Math.abs(k);
    return '#' + ch.map(v => Math.round(v + (t - v) * a).toString(16).padStart(2, '0')).join('');
  }
  // the pet's picture: the animal's own color swapped for the pet's
  function svg(kind, color, face = 'idle', part) {
    const p = petById(kind), a = FA.animalById[p.id];
    let s = part && FA.layerSVG ? FA.layerSVG(p.id, part, face) : FA.animalSVG(p.id, face);
    if (color && color.toLowerCase() !== a.color.toLowerCase()) {
      s = s.split(a.color).join(color);
      if (a.belly && !/^#f+$/i.test(a.belly)) s = s.split(a.belly).join(mix(color, 0.45));
      for (const ac of p.accents) s = s.split(ac).join(mix(color, -0.22));
    }
    return s;
  }
  const imgs = new Map();
  function img(kind, color, face = 'idle', part) {
    const key = kind + color + face + (part || '');
    let im = imgs.get(key);
    if (!im) {
      im = new Image();
      const s = svg(kind, color, face, part);
      im.src = window.ArcadeMenus ? ArcadeMenus.svgURL(s, 400, 400) : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
      imgs.set(key, im);
    }
    return im;
  }
  const ok = (im) => im && im.complete && im.naturalWidth > 0;
  // every face at once (so a face change never shows a gap)
  const FACES = ['idle', 'blink', 'want', 'chew', 'happy'];
  const warm = (kind, color) => FACES.forEach(f => { img(kind, color, f); if (FA.layerSVG) img(kind, color, f, 'head'); });

  // ---- the pet's happy sound (its Feed the Animals voice) + a soft purr for pats ----
  function voice(kind, up = 1) {
    const v = FA.animalById[petById(kind).id].voice, A = Arcade.audio;
    A.tone(v.f * up, 0.16, { type: v.type, vol: 0.14, slide: v.f * up * v.slide, filter: 3000 });
    A.tone(v.f * up * 1.25, 0.18, { type: v.type, vol: 0.12, slide: v.f * up * 1.25 * v.slide, filter: 3000, delay: 0.2 });
  }
  function purr() { Arcade.sfx('purr'); }
  function munch() { Arcade.sfx('munch'); }

  // ---------------------------------------------------------------
  // The brain: a list of things to do, one after the other.
  //   { k: 'walk' | 'run', to: x or () => x, until: () => bool }   go there (and wait there until `until`)
  //   { k: 'sit' | 'happy' | 'eat' | 'play', d: seconds, until }    stay put (with that face) for d seconds
  //   { k: 'hop', n }                                               n happy hops
  //   { k: 'call', fn }                                             do something, then go on at once
  // With nothing to do it sits, breathes and blinks, and now and then wanders off (or does `idea()`).
  // ---------------------------------------------------------------
  class Brain {
    constructor(o) {
      this.x = o.x; this.lo = o.lo; this.hi = o.hi; this.speed = o.speed || 140;
      this.dir = 1; this.cur = null; this.queue = []; this.t = 0; this.wait = 1.5 + R() * 2; this.blinkT = 2;
      this.clock = 0; this.wander = o.wander !== false; this.idea = o.idea || null; this.carry = null;
    }
    do(list) { this.queue = list.slice(); this.next(); return this; }
    then(list) { if (!this.cur) return this.do(list); this.queue.push(...list); return this; }
    next() {
      for (;;) {
        const a = this.queue.shift();
        if (!a) { this.cur = null; this.t = 0; this.wait = 2.5 + R() * 4; return; }
        if (a.k === 'call') { a.fn(); continue; }
        this.cur = a; this.t = 0;
        if (a.k === 'hop') a.d = 0.46 * (a.n || 1);
        return;
      }
    }
    get busy() { return !!this.cur; }
    get act() { return this.cur ? this.cur.k : 'idle'; }
    step(dt) {
      this.clock += dt; this.t += dt; this.blinkT -= dt;
      if (this.blinkT < -0.16) this.blinkT = 2 + R() * 3;
      const a = this.cur;
      if (!a) {
        if (this.wander && this.t > this.wait) {
          const plan = this.idea && R() < 0.45 ? this.idea() : null;
          if (plan) this.do(plan);
          else {
            const to = this.lo + R() * (this.hi - this.lo);
            if (Math.abs(to - this.x) > 50) this.do([{ k: 'walk', to }, { k: 'sit', d: 0.6 + R() * 1.4 }]); else this.t = 0;
          }
        }
        return;
      }
      if (a.k === 'walk' || a.k === 'run') {
        const to = typeof a.to === 'function' ? a.to() : a.to;
        const d = to - this.x, sp = this.speed * (a.k === 'run' ? 2.1 : 1);
        if (Math.abs(d) > 3) this.dir = d < 0 ? -1 : 1;
        this.x += Math.sign(d) * Math.min(Math.abs(d), sp * dt);
        if (Math.abs(to - this.x) < 4 && (!a.until || a.until())) this.next();
      } else if (a.until ? a.until() && this.t > (a.d || 0) : this.t >= (a.d == null ? 0.6 : a.d)) this.next();
    }
    // how to draw it right now: face + bob (a part of its size, up = negative) + tilt + squash
    look() {
      const a = this.cur, k = a ? a.k : 'idle', t = this.t;
      let face = this.blinkT < 0 ? 'blink' : 'idle', bob = 0, tilt = 0, sy = 1 + Math.sin(this.clock * 2.4) * 0.015;
      const moving = (k === 'walk' || k === 'run') && Math.abs((typeof a.to === 'function' ? a.to() : a.to) - this.x) > 3;
      if (moving) {
        const ph = t * (k === 'run' ? 17 : 11);
        bob = -Math.abs(Math.sin(ph)) * (k === 'run' ? 0.09 : 0.05); tilt = Math.sin(ph) * 0.06; sy = 1;
        if (k === 'run') face = 'happy';
      } else if (k === 'happy' || k === 'play') {
        face = 'happy'; tilt = Math.sin(t * 13) * (k === 'play' ? 0.14 : 0.09); bob = -Math.abs(Math.sin(t * 8)) * (k === 'play' ? 0.1 : 0.04);
      } else if (k === 'hop') {
        const u = (t % 0.46) / 0.46;
        face = 'happy'; bob = -Math.sin(u * Math.PI) * 0.26; sy = u < 0.1 || u > 0.92 ? 0.9 : 1.04;
      } else if (k === 'eat') {
        face = t < 0.3 ? 'want' : Math.floor(t * 4) % 2 ? 'chew' : 'want';
        sy = 1 - Math.abs(Math.sin(t * 8)) * 0.04;
      }
      if (this.carry) { face = 'happy'; }
      return { face, bob, tilt, sx: 2 - sy, sy, flip: this.dir < 0 };
    }
  }

  // Dec 17 (visual polish): the pet on the Animator (arcade/motion.js). It's drawn in 3 layers (tail, body, head, from
  // FeedArt): the tail wags (slow when it sits, fast when it's happy), the head nods + tips on a spring, the body breathes.
  // The brain (what it does) is the same; until the layer pictures are ready it's drawn in one piece, as before.
  const PET_CLIPS = {
    idle: (t) => ({ wag: Math.sin(t * 4) * 0.16, nod: Math.sin(t * 1.3) * 0.04 }),
    walk: (t) => ({ wag: Math.sin(t * 9) * 0.24, nod: Math.sin(t * 11) * 0.05 }),
    happy: (t) => ({ wag: Math.sin(t * 16) * 0.38, nod: Math.sin(t * 8) * 0.09 }),
    eat: (t) => ({ wag: Math.sin(t * 6) * 0.2, nod: 0.06 + Math.abs(Math.sin(t * 8)) * 0.08 }),
  };
  function animOf(br) {
    if (br.__anim === undefined) br.__anim = Arcade.motion && Arcade.motion.Animator ? new Arcade.motion.Animator({ clips: PET_CLIPS, seed: 5, blend: 0.2 }) : null;
    return br.__anim;
  }
  // draw a pet (pet = { kind, color }) as its brain says, its feet at x, footY
  function draw(ctx, pet, br, x, footY, size) {
    const L = br.look();
    let im = img(pet.kind, pet.color, L.face);
    if (!ok(im)) im = img(pet.kind, pet.color, 'idle');
    const lift = -L.bob * size;
    // the Animator: what clip, how far along (it keeps its own clock from the time between drawings)
    const an = FA.layerSVG ? animOf(br) : null;
    let v = null, head = 0;
    if (an) {
      const now = performance.now(), dt = br.__drawT ? Math.min(0.1, (now - br.__drawT) / 1000) : 0; br.__drawT = now;
      const k = br.act, happy = L.face === 'happy';
      an.play(k === 'eat' ? 'eat' : happy || k === 'play' || k === 'hop' ? 'happy' : k === 'walk' || k === 'run' ? 'walk' : 'idle');
      v = an.step(dt);
      head = an.follow('head', v.nod || 0, 150, 9) * (Arcade.calm && Arcade.calm() ? 0.4 : 1);
    }
    const tailI = v ? img(pet.kind, pet.color, 'idle', 'tail') : null, bodyI = v ? img(pet.kind, pet.color, 'idle', 'body') : null;
    let headI = v ? img(pet.kind, pet.color, L.face, 'head') : null;
    if (headI && !ok(headI)) headI = img(pet.kind, pet.color, 'idle', 'head');
    const layered = v && ok(bodyI) && ok(headI) && ok(tailI);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath(); ctx.ellipse(x, footY, size * 0.3 * (1 - lift / size * 0.8), size * 0.06, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(x, footY + L.bob * size);
    ctx.rotate(L.tilt);
    ctx.scale(L.sx * (L.flip ? -1 : 1), L.sy);
    if (layered) {
      const a = FA.animalById[petById(pet.kind).id], at = (p) => [(p[0] - 100) / 200 * size, (p[1] - 200) / 200 * size];
      const calmK = Arcade.calm && Arcade.calm() ? 0.4 : 1;
      if (a.tail && a.tailAt) {
        const [px, py] = at(a.tailAt);
        ctx.save(); ctx.translate(px, py); ctx.rotate((v.wag || 0) * calmK); ctx.translate(-px, -py);
        ctx.drawImage(tailI, -size / 2, -size, size, size); ctx.restore();
      }
      ctx.drawImage(bodyI, -size / 2, -size, size, size);
      const [nx, ny] = at(FA.NECK);
      ctx.save(); ctx.translate(nx, ny); ctx.rotate(head); ctx.translate(-nx, -ny);
      ctx.drawImage(headI, -size / 2, -size, size, size); ctx.restore();
    } else if (ok(im)) ctx.drawImage(im, -size / 2, -size, size, size);
    // a toy in its mouth
    if (br.carry && ok(br.carry)) {
      const m = FA.animalById[petById(pet.kind).id].mouth, s = size * 0.36;
      ctx.drawImage(br.carry, (m[0] - 100) / 200 * size - s / 2, (m[1] - 200) / 200 * size - s * 0.15, s, s);
    }
    ctx.restore();
  }

  // ---- small pictures (48 x 48) ----
  const ICON = `<svg viewBox="0 0 48 48"><ellipse cx="24" cy="31" rx="11" ry="9.5" fill="#ff8fab" stroke="${INK}" stroke-width="3"/>` +
    [[10, 20], [18, 11], [30, 11], [38, 20]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="6.2" fill="#ff8fab" stroke="${INK}" stroke-width="3"/>`).join('') + `</svg>`;
  const BOWL = `<svg viewBox="0 0 48 48"><ellipse cx="17" cy="20" rx="6" ry="5" fill="#c68b59" stroke="${INK}" stroke-width="2.5"/><ellipse cx="29" cy="18" rx="6" ry="5" fill="#e09f5a" stroke="${INK}" stroke-width="2.5"/>` +
    `<path d="M4 23 H44 Q42 40 24 40 Q6 40 4 23 Z" fill="#4cc9f0" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><path d="M12 30 Q24 34 36 30" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.7"/></svg>`;
  const HAND = `<svg viewBox="0 0 48 48"><g stroke="${INK}" stroke-width="3" stroke-linejoin="round" fill="#ffd6a5">` +
    `<rect x="9" y="6" width="7" height="22" rx="3.5"/><rect x="17" y="3" width="7" height="24" rx="3.5"/><rect x="25" y="4" width="7" height="24" rx="3.5"/><rect x="33" y="9" width="7" height="20" rx="3.5"/>` +
    `<path d="M8 22 H40 V30 Q40 44 24 44 Q8 44 8 30 Z"/><rect x="2" y="22" width="13" height="7" rx="3.5" transform="rotate(35 8 25)"/></g></svg>`;
  const BALL_ART = `<circle cx="50" cy="50" r="36" fill="#ef476f" stroke="${INK}" stroke-width="6"/><path d="M16 42 Q50 62 84 42 M18 62 Q50 80 82 62" fill="none" stroke="#ffd166" stroke-width="8"/>` +
    `<circle cx="50" cy="50" r="36" fill="none" stroke="${INK}" stroke-width="6"/><circle cx="37" cy="33" r="7" fill="#fff" opacity="0.8"/>`;
  const BALL = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">${BALL_ART}</svg>`;
  const BALL_ICON = `<svg viewBox="0 0 48 48"><g transform="scale(0.48)">${BALL_ART}</g></svg>`;
  // today's 3 badges: fed, patted, played (a pink heart on each one that's done)
  const HEART = (x, y, r, full) => `<path d="M${x} ${y + r * 0.9} C${x - r * 1.5} ${y - r * 0.1} ${x - r * 0.9} ${y - r * 1.2} ${x} ${y - r * 0.4} C${x + r * 0.9} ${y - r * 1.2} ${x + r * 1.5} ${y - r * 0.1} ${x} ${y + r * 0.9} Z" ` +
    (full ? `fill="#ff5fa2" stroke="${INK}" stroke-width="3.5"` : `fill="#fff" stroke="#b9b2c8" stroke-width="3.5" stroke-dasharray="5 4"`) + ` stroke-linejoin="round"/>`;
  function todaySVG(t) {
    const done = [t.fed > 0, t.pats >= 3, t.play > 0];
    const icon = (s, x) => s.replace('<svg viewBox="0 0 48 48">', `<svg x="${x - 26}" y="24" width="52" height="52" viewBox="0 0 48 48">`);
    let s = '';
    [BOWL, HAND, BALL_ICON].forEach((ic, i) => {
      const x = 54 + i * 96;
      s += `<circle cx="${x}" cy="50" r="40" fill="${done[i] ? '#ffe3ee' : '#fff'}" stroke="${INK}" stroke-width="4"/>` + icon(ic, x) + HEART(x + 28, 20, 15, done[i]);
    });
    return `<svg viewBox="0 0 300 100" xmlns="http://www.w3.org/2000/svg">${s}</svg>`;
  }
  const ball = new Image();
  ball.src = window.ArcadeMenus ? ArcadeMenus.svgURL(BALL, 160, 160) : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(BALL);

  // ---------------------------------------------------------------
  // The pet's own screen (a live picture, 640 x 380): a bowl on the left, the pet on a rug.
  //   o = { pet: { kind, color }, foodPic(id) -> svg, toyPic(id) -> svg, onFed(id, favorite), onPat(), onPlayed(id),
  //         today() -> { fed, pats, play } (today's 3 hearts are drawn in the top corner; a new one pops) }
  // Returns { canvas, tick(now), down(x, y), move(x, y), up(), feed(id), play(id), brain, state() }
  //   feed(id)  - the food flies into the bowl, the pet runs over and eats it (munch munch), then hops
  //   play(id)  - the toy is thrown in, the pet chases it, brings it back and drops it at your feet
  //   a finger on the pet = a pat (rubbing = lots of pats); tap the floor = it trots there; tap the toy = throw it again
  // ---------------------------------------------------------------
  function makeStage(o) {
    const W = 640, H = 380, PS = 2, FOOT = 330, SZ = 220, BOWL_AT = [104, 336], TOY_R = 30, CENTER = 380;
    const cv = document.createElement('canvas'); cv.width = W * PS; cv.height = H * PS;
    const c = cv.getContext('2d');
    const parts = new Arcade.Particles();
    let pet = o.pet;
    const br = new Brain({ x: CENTER, lo: 250, hi: 540, speed: 150 });
    let food = null, toy = null, rub = null, last = 0, pats = 0, bites = 0, drawnAt = 0, badgeWas = null, badgePop = [0, 0, 0];
    const pics = new Map();
    const pic = (s) => { let im = pics.get(s); if (!im) { im = new Image(); im.src = ArcadeMenus.svgURL(s, 200, 200); pics.set(s, im); } return im; };
    [BOWL, HAND, BALL_ICON].forEach(pic);
    warm(pet.kind, pet.color);
    // the room behind (painted once)
    const bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height;
    (function paintBg() {
      const b = bg.getContext('2d'); b.scale(PS, PS);
      const sky = b.createLinearGradient(0, 0, 0, 260); sky.addColorStop(0, '#fff3d6'); sky.addColorStop(1, '#ffe2bd');
      b.fillStyle = sky; b.fillRect(0, 0, W, 262);
      b.fillStyle = '#fff'; b.globalAlpha = 0.55;
      for (let y = 30; y < 250; y += 46) for (let x = (y / 46) % 2 ? 46 : 20; x < W; x += 52) { b.beginPath(); b.arc(x, y, 6, 0, Math.PI * 2); b.fill(); }
      b.globalAlpha = 1;
      // the window
      b.fillStyle = '#9fe0ff'; b.strokeStyle = INK; b.lineWidth = 5;
      b.beginPath(); b.roundRect(250, 40, 170, 130, 12); b.fill(); b.stroke();
      b.beginPath(); b.moveTo(335, 40); b.lineTo(335, 170); b.moveTo(250, 105); b.lineTo(420, 105); b.stroke();
      b.fillStyle = '#fff'; b.beginPath(); b.ellipse(290, 72, 22, 9, 0, 0, Math.PI * 2); b.fill(); b.beginPath(); b.ellipse(380, 140, 24, 9, 0, 0, Math.PI * 2); b.fill();
      // the floor + skirting board + a rug
      b.fillStyle = '#e9b97f'; b.fillRect(0, 262, W, H - 262);
      b.strokeStyle = 'rgba(43,43,43,0.25)'; b.lineWidth = 2.5;
      for (let y = 290; y < H; y += 30) { b.beginPath(); b.moveTo(0, y); b.lineTo(W, y); b.stroke(); }
      b.fillStyle = '#fff'; b.strokeStyle = INK; b.lineWidth = 3.5; b.fillRect(0, 252, W, 12); b.strokeRect(-4, 252, W + 8, 12);
      b.lineWidth = 5;
      [[150, '#9b5de5'], [118, '#06d6a0'], [84, '#ffd166']].forEach(([rx, col]) => {
        b.fillStyle = col; b.beginPath(); b.ellipse(CENTER + 20, FOOT + 4, rx * 1.35, rx * 0.26, 0, 0, Math.PI * 2); b.fill(); b.stroke();
      });
    })();
    function drawBowl(front) {
      const [x, y] = BOWL_AT;
      c.lineWidth = 5; c.strokeStyle = INK; c.lineJoin = 'round';
      if (!front) {
        c.fillStyle = 'rgba(0,0,0,0.15)'; c.beginPath(); c.ellipse(x, y + 4, 62, 12, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#2a8fb0'; c.beginPath(); c.ellipse(x, y - 34, 56, 12, 0, 0, Math.PI * 2); c.fill(); c.stroke();
        return;
      }
      c.fillStyle = '#4cc9f0';
      c.beginPath(); c.moveTo(x - 56, y - 34); c.lineTo(x + 56, y - 34); c.quadraticCurveTo(x + 52, y, x, y); c.quadraticCurveTo(x - 52, y, x - 56, y - 34); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x - 34, y - 20); c.quadraticCurveTo(x, y - 12, x + 34, y - 20); c.stroke();
      c.fillStyle = '#ff5fa2'; c.strokeStyle = INK; c.lineWidth = 3;
      c.beginPath(); c.arc(x, y - 18, 7, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    // today's 3 badges in the top corner: bowl, hand, ball, each with a heart that fills (and pops) once done
    const BADGES = [BOWL, HAND, BALL_ICON];
    function drawBadges(now) {
      const t = o.today ? o.today() : null; if (!t) return;
      const done = [t.fed > 0, t.pats >= 3, t.play > 0];
      if (badgeWas) done.forEach((d, i) => { if (d && !badgeWas[i]) { badgePop[i] = now; parts.burst(W - 158 + i * 60 + 18, 22, { count: 8, shape: 'heart', colors: ['#ff5fa2', '#ff8fab'], speed: 140, size: 12, gravity: 200, life: 0.8 }); } });
      badgeWas = done;
      for (let i = 0; i < 3; i++) {
        const x = W - 158 + i * 60, y = 40, u = (now - badgePop[i]) / 500, k = u < 1 ? 1 + Math.sin(u * Math.PI) * 0.35 : 1;
        c.save(); c.translate(x, y); c.scale(k, k);
        c.fillStyle = done[i] ? '#ffe3ee' : 'rgba(255,255,255,0.92)'; c.strokeStyle = INK; c.lineWidth = 3.5;
        c.beginPath(); c.arc(0, 0, 25, 0, Math.PI * 2); c.fill(); c.stroke();
        const im = pic(BADGES[i]); if (ok(im)) c.drawImage(im, -17, -17, 34, 34);
        // the heart (dashed + empty until done)
        c.translate(18, -18); const r = 10;
        c.beginPath(); c.moveTo(0, r * 0.9); c.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.9, -r * 1.2, 0, -r * 0.4); c.bezierCurveTo(r * 0.9, -r * 1.2, r * 1.5, -r * 0.1, 0, r * 0.9); c.closePath();
        if (done[i]) { c.fillStyle = '#ff5fa2'; c.fill(); c.lineWidth = 2.5; c.stroke(); }
        else { c.fillStyle = '#fff'; c.fill(); c.setLineDash([3, 3]); c.strokeStyle = '#9d94b3'; c.lineWidth = 2.5; c.stroke(); }
        c.restore();
      }
    }
    const hearts = (x, y, n = 6) => parts.burst(x, y, { count: n, shape: 'heart', colors: ['#ff5fa2', '#ff8fab', '#ef476f'], speed: 150, gravity: -160, life: 1.1, size: 18, angle: -Math.PI / 2, spread: 1.6 });
    const headAt = () => [br.x, FOOT - SZ * 0.6];
    const free = () => !food && !(toy && !toy.rest) && !(toy && br.carry);

    // ---- feeding ----
    function feed(id) {
      if (food || (toy && (br.carry || !toy.rest))) return false;
      const fav = petById(pet.kind).foods.slice(0, 2).includes(id);
      food = { id, im: pic(o.foodPic(id)), t: 0, dur: 0.55, x: W / 2, y: H + 40, inBowl: false, fav };
      bites = 0;
      Arcade.sfx('whoosh');
      br.do([
        { k: 'run', to: BOWL_AT[0] + 108, until: () => food && food.inBowl },
        { k: 'call', fn: () => { br.dir = -1; } },
        { k: 'eat', d: 1.9 },
        { k: 'call', fn: () => {
          food = null; hearts(...headAt(), fav ? 12 : 7); voice(pet.kind, fav ? 1.15 : 1); Arcade.sfx(fav ? 'star' : 'sparkle');
          if (o.onFed) o.onFed(id, fav);
        } },
        { k: 'hop', n: fav ? 3 : 2 },
        { k: 'walk', to: CENTER },
      ]);
      return true;
    }
    // ---- playing ----
    function throwToy(dir) {
      toy.x = dir > 0 ? -30 : W + 30; toy.y = 120; toy.vx = dir * (300 + R() * 90); toy.vy = -120; toy.rest = false; toy.spin = 0;
      Arcade.sfx('whoosh');
      br.carry = null;
      br.do([
        { k: 'sit', d: 0.25 },
        { k: 'run', to: () => toy ? toy.x - br.dir * 0 : br.x, until: () => toy && toy.rest && Math.abs(toy.x - br.x) < 26 },
        { k: 'call', fn: () => { br.carry = toy.im; toy.held = true; Arcade.sfx('pop'); } },
        { k: 'play', d: 0.6 },
        { k: 'run', to: CENTER },
        { k: 'call', fn: () => {
          br.carry = null; toy.held = false; toy.x = br.x + 92; toy.y = FOOT - TOY_R; toy.vx = 0; toy.vy = -150; toy.rest = false;
          hearts(...headAt(), 9); voice(pet.kind, 1.1); Arcade.sfx('sparkle');
          if (o.onPlayed) o.onPlayed(toy.id);
        } },
        { k: 'hop', n: 2 },
      ]);
    }
    function play(id) {
      if (food || (toy && (br.carry || !toy.rest))) return false;
      toy = { id, im: id === 'ball' ? ball : pic(o.toyPic(id)), x: 0, y: 0, vx: 0, vy: 0, rest: false, held: false };
      throwToy(br.x < W / 2 ? -1 : 1);
      return true;
    }
    function stepToy(dt) {
      if (!toy || toy.held || toy.rest) return;
      toy.vy += 1100 * dt; toy.x += toy.vx * dt; toy.y += toy.vy * dt; toy.spin += toy.vx * dt / TOY_R;
      if (toy.y > FOOT - TOY_R) {
        toy.y = FOOT - TOY_R;
        if (Math.abs(toy.vy) > 90) { toy.vy *= -0.5; Arcade.sfx('plink'); } else toy.vy = 0;
        toy.vx *= Math.pow(0.3, dt);                    // (rolling slows it down)
        if (Math.abs(toy.vx) < 24 && toy.vy === 0) { toy.vx = 0; toy.rest = true; }
      }
      if (toy.x < 50 && toy.vx < 0) { toy.x = 50; toy.vx *= -0.6; }
      if (toy.x > W - 40 && toy.vx > 0) { toy.x = W - 40; toy.vx *= -0.6; }
    }
    // ---- patting ----
    function onPet(x, y) { return Math.abs(x - br.x) < SZ * 0.36 && y > FOOT - SZ * 0.95 && y < FOOT + 10; }
    function pat(x, y) {
      pats++;
      hearts(x, y - 10, 4); purr();
      if (free() && (br.act === 'idle' || br.act === 'sit' || br.act === 'happy' || br.act === 'walk')) br.do([{ k: 'happy', d: 1.1 }]);
      else if (br.act === 'happy') br.t = Math.min(br.t, 0.2);
      if (pats % 3 === 0) voice(pet.kind, 1.2);
      if (o.onPat) o.onPat();
    }
    // fingers (in canvas pixels)
    function down(px, py) {
      Arcade.audio.resume();
      const x = px / PS, y = py / PS;
      rub = null;
      if (onPet(x, y)) { rub = { x, y, went: 0, pats: 0 }; return; }
      if (toy && toy.rest && !toy.held && Math.hypot(x - toy.x, y - toy.y) < TOY_R + 26) { throwToy(toy.x < br.x ? 1 : -1); return; }
      if (free() && y > 240) { br.do([{ k: 'walk', to: Math.max(br.lo - 60, Math.min(W - 70, x)) }]); Arcade.sfx('tick'); }
    }
    function move(px, py) {
      if (!rub) return;
      const x = px / PS, y = py / PS;
      rub.went += Math.hypot(x - rub.x, y - rub.y); rub.x = x; rub.y = y;
      if (rub.went > 70) { rub.went = 0; rub.pats++; pat(x, y); }
    }
    function up() { if (rub && !rub.pats) pat(rub.x, rub.y); rub = null; }

    // ---- every frame ----
    function tick(now) {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (food && !food.inBowl) {
        food.t += dt;
        const u = Math.min(1, food.t / food.dur);
        food.x = W / 2 + (BOWL_AT[0] - W / 2) * u; food.y = (H + 40) + (BOWL_AT[1] - 40 - (H + 40)) * u - Math.sin(u * Math.PI) * 170;
        if (u >= 1) { food.inBowl = true; Arcade.sfx('land'); parts.burst(BOWL_AT[0], BOWL_AT[1] - 40, { count: 6, shape: 'star', colors: ['#ffd166', '#fff'], speed: 120, size: 10 }); }
      }
      if (food && br.act === 'eat') {
        const b = Math.floor(br.t / 0.55);
        if (b > bites && b <= 3) { bites = b; munch(); parts.burst(BOWL_AT[0] + 30, BOWL_AT[1] - 46, { count: 5, colors: ['#e09f5a', '#ffd166', '#fff'], speed: 120, size: 7, life: 0.6 }); }
      }
      br.step(dt); stepToy(dt); parts.update(dt);
      // (nothing moving: 15 pictures a second is plenty for breathing + blinking)
      const still = !br.busy && !food && !(toy && !toy.rest) && !parts.list.length && !rub;
      if (still && now - drawnAt < 66) return;
      drawnAt = now;
      c.setTransform(PS, 0, 0, PS, 0, 0);
      c.drawImage(bg, 0, 0, W, H);
      drawBowl(false);
      if (food && food.inBowl) {
        const k = 1 - Math.min(3, bites) * 0.3, s = 74 * k;
        if (k > 0.05 && ok(food.im)) c.drawImage(food.im, BOWL_AT[0] - s / 2, BOWL_AT[1] - 30 - s * 0.8, s, s);
      }
      drawBowl(true);
      if (food && !food.inBowl && ok(food.im)) c.drawImage(food.im, food.x - 40, food.y - 40, 80, 80);
      const drawToy = () => {
        if (!toy || toy.held || !ok(toy.im)) return;
        c.fillStyle = 'rgba(0,0,0,0.14)'; c.beginPath(); c.ellipse(toy.x, FOOT + 2, TOY_R * 0.9, 6, 0, 0, Math.PI * 2); c.fill();
        c.save(); c.translate(toy.x, toy.y); c.rotate(toy.id === 'ball' ? toy.spin : Math.sin(toy.spin) * 0.3);
        c.drawImage(toy.im, -TOY_R * 1.25, -TOY_R * 1.25, TOY_R * 2.5, TOY_R * 2.5); c.restore();
      };
      if (toy && toy.y > FOOT - TOY_R - 4 && toy.x > br.x) { draw(c, pet, br, br.x, FOOT, SZ); drawToy(); } else { drawToy(); draw(c, pet, br, br.x, FOOT, SZ); }
      drawBadges(now);
      if (parts.list.length) parts.draw(c);
      cv.dirty = true;
    }
    return {
      canvas: cv, tick, down, move, up, feed, play, brain: br, W, H, PS,
      setPet(p) { pet = p; warm(p.kind, p.color); },
      // (tests) where things are, in canvas pixels
      state: () => ({ x: br.x, act: br.act, food: food ? { id: food.id, inBowl: food.inBowl, bites } : null,
        toy: toy ? { id: toy.id, x: toy.x, y: toy.y, rest: toy.rest, held: toy.held } : null, carrying: !!br.carry, pats, hearts: parts.list.length,
        petAt: [br.x * PS, (FOOT - SZ * 0.45) * PS], floorAt: (x) => [x * PS, (FOOT + 20) * PS] }),
    };
  }

  window.HousePet = { PETS, petById, svg, img, warm, ok, Brain, draw, voice, purr, munch, stage: makeStage, todaySVG, ICON, BOWL, HAND, BALL, BALL_ICON, mix };
})();
