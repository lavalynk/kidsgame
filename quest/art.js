// =====================================================================
// Potion Quest - every drawing (heroes, baddies, jars, backgrounds, spells).
// The rules of the game are in quest.js; this file only paints.
//
// Everything is drawn with canvas paths in the house style: bright colors,
// thick dark outlines, round shapes, friendly faces. Nothing scary: the
// baddies are grumpy jelly blobs, snails and mushrooms that poof into sparkles.
//
// A character is drawn standing on its feet at (x, y); "face" is 1 (looking
// right) or -1 (left).
//
// Speed (Keith, Nov 13: "it seems laggy"): the backgrounds are painted ONCE
// into hidden pictures (see layers()) and then just copied onto the screen
// every frame, instead of being drawn shape by shape 60 times a second.
// =====================================================================
window.QuestArt = (function () {
  'use strict';
  const { draw } = Arcade;
  const INK = '#2b2b2b';
  const TAU = Math.PI * 2;

  // (Dec 17) the new monster colors use the canvas color filter (hue-rotate). Older iPads and
  // Safaris ignore canvas filters, so there every baddie would look the same. There we turn the
  // colors ourselves instead: while a tinted baddie is painted, each fill and line color is turned
  // round the color wheel with the same math as the CSS hue-rotate filter.
  const FILTER_OK = (() => {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 2;
      const x = c.getContext('2d'); x.filter = 'hue-rotate(120deg)'; x.fillStyle = '#ff0000'; x.fillRect(0, 0, 2, 2);
      const p = x.getImageData(0, 0, 1, 1).data; return !(p[0] > 200 && p[1] < 60);       // still red: no filter
    } catch (e) { return false; }
  })();
  let tintDeg = 0;
  const tinted = new Map();
  function hueTurn(col, deg) {
    if (typeof col !== 'string') return col;
    const key = col + '|' + deg; if (tinted.has(key)) return tinted.get(key);
    let r, g, b, a = null, m;
    if ((m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(col))) {
      let h = m[1]; if (h.length === 3) h = h.split('').map(c => c + c).join('');
      r = parseInt(h.slice(0, 2), 16); g = parseInt(h.slice(2, 4), 16); b = parseInt(h.slice(4, 6), 16);
    } else if ((m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(col))) {
      r = +m[1]; g = +m[2]; b = +m[3]; a = m[4] == null ? null : +m[4];
    } else { tinted.set(key, col); return col; }
    const t = deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);       // the filter's own color matrix
    const k = (v) => Math.max(0, Math.min(255, Math.round(v)));
    const R2 = k(r * (0.213 + c * 0.787 - s * 0.213) + g * (0.715 - c * 0.715 - s * 0.715) + b * (0.072 - c * 0.072 + s * 0.928));
    const G2 = k(r * (0.213 - c * 0.213 + s * 0.143) + g * (0.715 + c * 0.285 + s * 0.140) + b * (0.072 - c * 0.072 - s * 0.283));
    const B2 = k(r * (0.213 - c * 0.213 - s * 0.787) + g * (0.715 - c * 0.715 + s * 0.715) + b * (0.072 + c * 0.928 + s * 0.072));
    const out = a == null ? `rgb(${R2},${G2},${B2})` : `rgba(${R2},${G2},${B2},${a})`;
    tinted.set(key, out); return out;
  }
  const hooked = new WeakSet();
  function hookColors(ctx) {          // this canvas: fill and line colors go through hueTurn while tintDeg is set
    if (hooked.has(ctx)) return; hooked.add(ctx);
    const P = Object.getPrototypeOf(ctx);
    for (const prop of ['fillStyle', 'strokeStyle']) {
      const d = Object.getOwnPropertyDescriptor(P, prop); if (!d || !d.set) continue;
      Object.defineProperty(ctx, prop, { configurable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, tintDeg ? hueTurn(v, tintDeg) : v); } });
    }
  }

  function line(ctx, w = 4) { ctx.lineWidth = w; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
  function blob(ctx, fill, w = 4) { ctx.fillStyle = fill; ctx.fill(); line(ctx, w); }
  function paint(ctx, fill) { ctx.fillStyle = fill; ctx.fill(); }                 // a shape with no outline (shading, shine)
  function shadow(ctx, x, y, r, k = 1) { ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(x, y + 2, r * k, r * 0.28 * k, 0, 0, TAU); ctx.fill(); }
  // two shiny eyes; mood: 'happy' | 'grumpy' | 'dizzy' | 'oops'
  function eyes(ctx, x, y, gap, r, mood) {
    for (const s of [-1, 1]) {
      const ex = x + s * gap;
      if (mood === 'dizzy') { ctx.beginPath(); ctx.moveTo(ex - r, y - r); ctx.lineTo(ex + r, y + r); ctx.moveTo(ex + r, y - r); ctx.lineTo(ex - r, y + r); line(ctx, 3); continue; }
      // white of the eye, a big dark middle that looks ahead, a shine
      ctx.beginPath(); ctx.ellipse(ex, y, r * 1.35, r * 1.6, 0, 0, TAU); blob(ctx, '#fff', Math.max(1.8, r * 0.42));
      draw.circle(ctx, ex + r * 0.3, y + r * 0.1, r * 0.92, INK, 0); draw.circle(ctx, ex + r * 0.62, y - r * 0.35, r * 0.36, '#fff', 0);
      if (mood === 'grumpy') { ctx.beginPath(); ctx.moveTo(ex - s * r * 1.25, y - r * 1.05); ctx.lineTo(ex + s * r * 1.5, y - r * 2.15); line(ctx, Math.max(3, r * 0.8)); }      // eyebrows down in the middle = grumpy
    }
  }
  function smile(ctx, x, y, w, mood) {
    ctx.beginPath();
    if (mood === 'grumpy') { ctx.moveTo(x - w, y + 3); ctx.quadraticCurveTo(x, y - w * 0.6, x + w, y + 3); }
    else if (mood === 'oops' || mood === 'dizzy') { ctx.ellipse(x, y + 1, w * 0.5, w * 0.6, 0, 0, TAU); }
    else { ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x, y + w * 0.9, x + w, y); }
    line(ctx, 3);
  }

  // the heroes are in heroes.js, the places (backgrounds) in scenery.js
  const { hero, swoosh, animator, COMBO } = window.QuestHeroes;
  const { THEMES, background, front } = window.QuestScenery;

  // ---------------------------------------------------------------
  // The baddies. f = { type, x, y, z, face, t, state, flash, hp, r, spin }
  //   blob / mini / bigblob / king: jelly      hopper: a bouncy ball with ears
  //   roller: a bumpy ball                     shroom: a mushroom that lobs puffballs
  //   flutter: a round bird                    shell: a snail (hides in its shell)
  //   rocky: a walking boulder
  // ---------------------------------------------------------------
  const JELLY = { blob: ['#7bd389', '#55b56b'], mini: ['#5fd4e8', '#3aa9c4'], bigblob: ['#ffb347', '#e8912a'], king: ['#c77dff', '#a45ee0'] };
  const look = (f) => f.art || f.act || f.type;          // (Dec 17: a new boss is drawn like one of the others)
  const type0 = (f) => JELLY[look(f)] || look(f) === 'hopper' || look(f) === 'shroom' || look(f) === 'snowpal';        // (these hop along)
  // (Dec 17) the 100 kinds of baddies: the same 10 baddies in new colors (f.hue) with a little something on top (f.acc)
  const HEAD_TOP = { blob: [0.1, 1.5], mini: [0.1, 1.45], bigblob: [0.1, 1.5], hopper: [0.15, 1.95], roller: [0.1, 1.85], shroom: [0, 2.28], flutter: [0.1, 1.95], shell: [-0.15, 2.0], rocky: [0.1, 1.82], king: [0.1, 1.5] };
  function dressUp(ctx, f, R, t) {
    const at = look(f) === 'snowpal' ? [0.05, (snowTop.snowpal(f) - 6) / R] : HEAD_TOP[look(f)];
    if (!at) return;
    const u = Math.max(0.7, R / 28);
    ctx.save(); ctx.translate(R * at[0], -R * at[1]); ctx.scale(u, u);
    const a = f.acc;
    if (a === 'sprout') { ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, -12); line(ctx, 3.5); for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 7, -14, 7, 4, s * -0.5, 0, Math.PI * 2); blob(ctx, '#6cc04a', 3); } }
    else if (a === 'bow') { for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(s * 14, -12); ctx.lineTo(s * 14, 4); ctx.closePath(); blob(ctx, '#ff5fa2', 3); } draw.circle(ctx, 0, -4, 4.5, '#ff8fc0', 3); }
    else if (a === 'flower') { for (let i = 0; i < 5; i++) { const q = i * Math.PI * 2 / 5 + t * 0.6; draw.circle(ctx, Math.cos(q) * 7, -8 + Math.sin(q) * 7, 5.5, '#fff', 2.5); } draw.circle(ctx, 0, -8, 5, '#ffd166', 2.5); }
    else if (a === 'tophat') { ctx.beginPath(); ctx.ellipse(0, 0, 17, 4.5, 0, 0, Math.PI * 2); blob(ctx, '#3d3a5c', 3); ctx.beginPath(); ctx.roundRect(-10, -24, 20, 24, 3); blob(ctx, '#3d3a5c', 3); ctx.beginPath(); ctx.rect(-10, -8, 20, 5); ctx.fillStyle = '#ef476f'; ctx.fill(); }
    else if (a === 'party') { ctx.beginPath(); ctx.moveTo(-11, 2); ctx.lineTo(0, -28); ctx.lineTo(11, 2); ctx.closePath(); blob(ctx, '#4cc9f0', 3); ctx.beginPath(); ctx.moveTo(-6, -10); ctx.lineTo(6, -14); ctx.moveTo(-8, -3); ctx.lineTo(9, -7); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.stroke(); draw.circle(ctx, 0, -29, 4.5, '#ff5fa2', 2.5); }
    else if (a === 'antennae') { for (const s of [-1, 1]) { const w = Math.sin(t * 7 + s) * 3; ctx.beginPath(); ctx.moveTo(s * 5, 2); ctx.quadraticCurveTo(s * 8, -10, s * 12 + w, -20); line(ctx, 3); draw.circle(ctx, s * 12 + w, -20, 4.5, '#ffd166', 2.5); } }
    else if (a === 'beanie') { ctx.beginPath(); ctx.moveTo(-15, 4); ctx.quadraticCurveTo(-15, -18, 0, -18); ctx.quadraticCurveTo(15, -18, 15, 4); ctx.closePath(); blob(ctx, '#ef476f', 3); ctx.beginPath(); ctx.roundRect(-16, -2, 32, 7, 3); blob(ctx, '#fff3d6', 3); draw.circle(ctx, 0, -20, 5.5, '#fff3d6', 2.5); }
    else if (a === 'horns') { for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 6, 4); ctx.quadraticCurveTo(s * 10, -10, s * 20, -14); ctx.quadraticCurveTo(s * 16, -2, s * 16, 6); ctx.closePath(); blob(ctx, '#fff3d6', 3); } }
    else if (a === 'star') draw.star(ctx, 0, -12 + Math.sin(t * 4) * 2, 10, '#ffd166', 3);
    else if (a === 'crown') { ctx.beginPath(); ctx.moveTo(-14, 2); ctx.lineTo(-16, -16); ctx.lineTo(-7, -8); ctx.lineTo(0, -20); ctx.lineTo(7, -8); ctx.lineTo(16, -16); ctx.lineTo(14, 2); ctx.closePath(); blob(ctx, '#ffc93c', 3); draw.circle(ctx, 0, -5, 3.2, '#ef476f', 2); }
    else if (a === 'wizard') {          // Grumbo's tall droopy hat with stars
      ctx.beginPath(); ctx.ellipse(0, 0, 24, 6, 0, 0, Math.PI * 2); blob(ctx, '#3d2a6e', 3);
      ctx.beginPath(); ctx.moveTo(-16, -2); ctx.quadraticCurveTo(-8, -30, 4, -44); ctx.quadraticCurveTo(18, -52, 26, -40); ctx.quadraticCurveTo(14, -38, 12, -30); ctx.quadraticCurveTo(14, -14, 16, -2); ctx.closePath(); blob(ctx, '#5a3d9a', 3);
      for (const [px, py] of [[-4, -14], [6, -26], [8, -8]]) draw.star(ctx, px, py, 4.5, '#ffd166', 1.5);
    }
    ctx.restore();
  }
  function foe(ctx, f, t) {
    const dizzy = f.state === 'stun' || f.state === 'dizzy' || f.state === 'fly', wind = f.state === 'windup';
    const mood = f.mood || (dizzy ? 'dizzy' : 'grumpy');          // (f.mood = 'happy': Grumbo in the happy ending, Dec 18)
    const R = f.r, z = f.z || 0;
    shadow(ctx, f.x, f.y, R * 1.05, 1 - Math.min(0.5, z / 300));
    ctx.save(); ctx.translate(f.x, f.y - z);
    if (f.state === 'fly') { ctx.translate(0, -R); ctx.rotate(f.roll || 0); ctx.translate(0, R); }      // sent flying: it tumbles through the air
    const pop = f.flash > 0 ? 1.12 : 1;                                             // a bonked baddie puffs up for a moment
    // how it moves: crouching before a bump, stretched while it lunges, a squashy hop-hop while it walks
    const going = f.state === 'chase' && type0(f), gait = Math.sin(t * 9 + f.x * 0.02);
    const sq = wind ? 0.84 + Math.sin(f.t * 34) * 0.045 : f.state === 'lunge' ? 0.86 : f.state === 'hop' || f.state === 'fly' ? 1.1 : going ? 1 + gait * 0.085 : 1 + Math.sin(t * 4 + f.x) * 0.04;
    if (going && gait > 0) ctx.translate(0, -gait * R * 0.22);
    if (f.state === 'lunge' || f.state === 'swoop' || f.state === 'slide') ctx.transform(1, 0, -f.face * 0.22, 1, 0, 0);      // leaning into it
    ctx.scale(f.face * (2 - sq) * pop, sq * pop);
    // (Dec 18, launch build) colors are turned by hand everywhere now: the canvas filter took a slow phone in the Sky Castle
    // fight from 55 pictures a second down to about 1 (it repaints through a filter for every baddie, every frame).
    if (f.hue && (FILTER_OK && !api.noFilter)) ctx.filter = 'hue-rotate(' + f.hue + 'deg)';           // (Dec 17: one of the 100 kinds = a new color)
    else if (f.hue) { hookColors(ctx); tintDeg = f.hue; }                // (older Safari: turn the colors ourselves)
    const type = look(f);
    if (JELLY[type]) {
      const [c, dark] = JELLY[type], king = type === 'king';
      if (king) {          // a little royal cape behind
        ctx.beginPath(); ctx.moveTo(-R * 0.9, -R * 0.9); ctx.quadraticCurveTo(-R * 1.5, -R * 0.3, -R * 1.35, 0); ctx.lineTo(-R * 0.6, 0); ctx.closePath(); blob(ctx, '#ef476f');
      }
      ctx.beginPath(); ctx.moveTo(-R, 0); ctx.quadraticCurveTo(-R * 1.1, -R * 1.5, 0, -R * 1.55); ctx.quadraticCurveTo(R * 1.1, -R * 1.5, R, 0); ctx.quadraticCurveTo(0, R * 0.2, -R, 0); ctx.closePath(); blob(ctx, c, king ? 5 : 4);
      ctx.beginPath(); ctx.moveTo(-R * 0.92, -R * 0.1); ctx.quadraticCurveTo(0, R * 0.12, R * 0.92, -R * 0.1); ctx.quadraticCurveTo(0, -R * 0.38, -R * 0.92, -R * 0.1); paint(ctx, dark);     // darker underneath
      ctx.beginPath(); ctx.ellipse(R * 0.1, -R * 0.82, R * 0.72, R * 0.56, 0, 0, TAU); paint(ctx, 'rgba(255,255,255,0.2)');                                                                // light shines through the jelly
      ctx.beginPath(); ctx.arc(0, -R * 0.62, R * 0.8, -2.7, -1.75); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = R * 0.14; ctx.lineCap = 'round'; ctx.stroke();                                                           // shine
      draw.circle(ctx, -R * 0.55, -R * 0.55, R * 0.07, 'rgba(255,255,255,0.45)', 0); draw.circle(ctx, R * 0.6, -R * 1.0, R * 0.06, 'rgba(255,255,255,0.45)', 0);                             // bubbles inside
      eyes(ctx, R * 0.15, -R * 0.8, R * 0.3, R * 0.12, mood); smile(ctx, R * 0.15, -R * 0.42, R * 0.2, mood);
      draw.circle(ctx, -R * 0.38, -R * 0.55, R * 0.1, 'rgba(255,120,150,0.5)', 0); draw.circle(ctx, R * 0.68, -R * 0.55, R * 0.1, 'rgba(255,120,150,0.5)', 0);
      if (type === 'bigblob') for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * R * 0.55, -R * 1.5, R * 0.16, R * 0.24, s * 0.5, 0, TAU); blob(ctx, c, 3.5); }                   // two little bumps on top
      if (type === 'mini') { ctx.beginPath(); ctx.moveTo(0, -R * 1.5); ctx.quadraticCurveTo(R * 0.3, -R * 2.1, R * 0.7, -R * 1.9); line(ctx, 3); draw.circle(ctx, R * 0.7, -R * 1.9, R * 0.2, '#ffd166', 2.5); }   // a wobbly feeler
      if (king) {
        ctx.beginPath(); ctx.moveTo(-R * 0.2, -R * 0.36); ctx.quadraticCurveTo(-R * 0.5, -R * 0.2, -R * 0.62, -R * 0.42); ctx.moveTo(R * 0.5, -R * 0.36); ctx.quadraticCurveTo(R * 0.8, -R * 0.2, R * 0.92, -R * 0.42); line(ctx, 4);   // a curly moustache
        if (!f.acc) {        // (a boss with its own hat has no crown)
        ctx.beginPath(); ctx.moveTo(-R * 0.5, -R * 1.45); ctx.lineTo(-R * 0.55, -R * 2.0); ctx.lineTo(-R * 0.25, -R * 1.72); ctx.lineTo(0, -R * 2.1); ctx.lineTo(R * 0.25, -R * 1.72); ctx.lineTo(R * 0.55, -R * 2.0); ctx.lineTo(R * 0.5, -R * 1.45); ctx.closePath(); blob(ctx, '#ffc93c', 4);
        draw.circle(ctx, 0, -R * 1.62, R * 0.09, '#ef476f', 3); draw.circle(ctx, -R * 0.32, -R * 1.58, R * 0.06, '#4cc9f0', 2); draw.circle(ctx, R * 0.32, -R * 1.58, R * 0.06, '#4cc9f0', 2);
        for (const cx of [-R * 0.55, 0, R * 0.55]) draw.circle(ctx, cx, cx ? -R * 2.0 : -R * 2.1, R * 0.07, '#fff', 2);
        }
      }
    } else if (type === 'hopper') {
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * R * 0.6, -2, R * 0.46, R * 0.2, 0, 0, TAU); blob(ctx, '#e07a1f', 3.5); ctx.beginPath(); ctx.moveTo(s * R * 0.6 + R * 0.2, -R * 0.14); ctx.lineTo(s * R * 0.6 + R * 0.2, R * 0.1); line(ctx, 2); }
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * R * 0.5 + R * 0.1, -R * 1.95, R * 0.24, R * 0.5, s * 0.25, 0, TAU); blob(ctx, '#ff9f43', 3.5); ctx.beginPath(); ctx.ellipse(s * R * 0.5 + R * 0.1, -R * 1.95, R * 0.1, R * 0.3, s * 0.25, 0, TAU); paint(ctx, '#ffd6a5'); }   // long ears
      draw.circle(ctx, 0, -R, R, '#ff9f43', 4);
      ctx.beginPath(); ctx.ellipse(R * 0.1, -R * 0.6, R * 0.6, R * 0.5, 0, 0, TAU); paint(ctx, '#ffd6a5');                                                 // tummy
      ctx.beginPath(); ctx.ellipse(-R * 0.45, -R * 1.5, R * 0.14, R * 0.22, 0.5, 0, TAU); paint(ctx, 'rgba(255,255,255,0.5)');
      eyes(ctx, R * 0.15, -R * 1.15, R * 0.34, R * 0.14, mood); smile(ctx, R * 0.15, -R * 0.68, R * 0.22, mood);
      draw.circle(ctx, R * 0.15, -R * 0.9, R * 0.08, '#e07a1f', 0);                                                                                       // a little nose
    } else if (type === 'roller') {
      ctx.save(); ctx.translate(0, -R); ctx.rotate(f.spin || 0);
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8; draw.circle(ctx, Math.cos(a) * R * 0.92, Math.sin(a) * R * 0.92, R * 0.3, i % 2 ? '#5b6ee1' : '#8f6ee1', 3.5); }    // soft round bumps, not spikes
      draw.circle(ctx, 0, 0, R * 0.92, '#7f8cff', 4);
      ctx.beginPath(); ctx.arc(0, 0, R * 0.62, 0, TAU); ctx.strokeStyle = '#5b6ee1'; ctx.lineWidth = 4; ctx.stroke();
      ctx.restore();
      ctx.beginPath(); ctx.ellipse(-R * 0.4, -R * 1.45, R * 0.13, R * 0.2, 0.5, 0, TAU); paint(ctx, 'rgba(255,255,255,0.5)');
      eyes(ctx, R * 0.12, -R * 1.1, R * 0.3, R * 0.13, mood); smile(ctx, R * 0.12, -R * 0.7, R * 0.2, mood);
    } else if (type === 'shroom') {
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * R * 0.7, -R * 0.55, R * 0.2, R * 0.12, s * 0.5, 0, TAU); blob(ctx, '#fff3d6', 3); }    // tiny arms
      ctx.beginPath(); ctx.roundRect(-R * 0.55, -R * 1.1, R * 1.1, R * 1.1, R * 0.4); blob(ctx, '#fff3d6');
      ctx.beginPath(); ctx.roundRect(-R * 0.5, -R * 1.05, R * 0.28, R * 1.0, R * 0.14); paint(ctx, 'rgba(0,0,0,0.1)');
      eyes(ctx, R * 0.1, -R * 0.62, R * 0.26, R * 0.12, mood); smile(ctx, R * 0.1, -R * 0.3, R * 0.16, mood);
      draw.circle(ctx, -R * 0.3, -R * 0.42, R * 0.09, 'rgba(255,120,150,0.5)', 0); draw.circle(ctx, R * 0.48, -R * 0.42, R * 0.09, 'rgba(255,120,150,0.5)', 0);
      ctx.beginPath(); ctx.moveTo(-R * 1.15, -R * 1.0); ctx.quadraticCurveTo(-R * 1.1, -R * 2.3, 0, -R * 2.3); ctx.quadraticCurveTo(R * 1.1, -R * 2.3, R * 1.15, -R * 1.0); ctx.quadraticCurveTo(0, -R * 1.25, -R * 1.15, -R * 1.0); ctx.closePath(); blob(ctx, '#ef476f');
      ctx.beginPath(); ctx.moveTo(-R * 1.05, -R * 1.08); ctx.quadraticCurveTo(0, -R * 1.34, R * 1.05, -R * 1.08); ctx.quadraticCurveTo(0, -R * 1.6, -R * 1.05, -R * 1.08); paint(ctx, '#c9304f');        // shade under the cap
      draw.circle(ctx, -R * 0.5, -R * 1.75, R * 0.2, '#fff', 0); draw.circle(ctx, R * 0.35, -R * 1.95, R * 0.16, '#fff', 0); draw.circle(ctx, R * 0.62, -R * 1.5, R * 0.13, '#fff', 0); draw.circle(ctx, -R * 0.05, -R * 2.05, R * 0.1, '#fff', 0);
    } else if (type === 'flutter') {
      const flap = Math.sin(t * 22 + f.x) * 0.7;
      for (const s of [-1, 1]) {           // wings
        ctx.save(); ctx.translate(s * R * 0.7, -R * 1.1); ctx.rotate(s * (-0.3 + flap));
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * R * 1.3, -R * 1.0, s * R * 1.5, 0); ctx.quadraticCurveTo(s * R * 1.1, R * 0.1, s * R * 0.9, R * 0.4); ctx.quadraticCurveTo(s * R * 0.5, R * 0.2, 0, R * 0.3); ctx.closePath(); blob(ctx, '#ff8fab', 3.5);
        ctx.restore();
      }
      draw.circle(ctx, 0, -R, R, '#ff5fa2', 4);
      ctx.beginPath(); ctx.ellipse(R * 0.1, -R * 0.65, R * 0.55, R * 0.45, 0, 0, TAU); paint(ctx, '#ffc2d6');
      ctx.beginPath(); ctx.moveTo(-R * 0.2, -R * 1.9); ctx.lineTo(0, -R * 2.4); ctx.lineTo(R * 0.25, -R * 1.9); ctx.closePath(); blob(ctx, '#ffd166', 3);     // a tuft
      eyes(ctx, R * 0.2, -R * 1.2, R * 0.32, R * 0.15, mood);
      ctx.beginPath(); ctx.moveTo(R * 0.7, -R * 1.0); ctx.lineTo(R * 1.35, -R * 0.85); ctx.lineTo(R * 0.7, -R * 0.65); ctx.closePath(); blob(ctx, '#ffd166', 3);   // beak
    } else if (type === 'shell') {
      const hide = f.state === 'hide';
      if (!hide) {          // the snail's body, head and eye stalks
        ctx.beginPath(); ctx.moveTo(-R * 1.1, 0); ctx.quadraticCurveTo(-R * 1.2, -R * 0.5, -R * 0.4, -R * 0.5); ctx.lineTo(R * 0.7, -R * 0.5); ctx.quadraticCurveTo(R * 1.5, -R * 0.6, R * 1.4, 0); ctx.closePath(); blob(ctx, '#ffe29a');
        for (const s of [0, 1]) { ctx.beginPath(); ctx.moveTo(R * (0.9 + s * 0.3), -R * 0.5); ctx.lineTo(R * (0.95 + s * 0.4), -R * 1.3); line(ctx, 4); draw.circle(ctx, R * (0.95 + s * 0.4), -R * 1.4, R * 0.2, '#fff', 3); draw.circle(ctx, R * (1.0 + s * 0.4), -R * 1.4, R * 0.09, INK, 0); }
        smile(ctx, R * 1.1, -R * 0.2, R * 0.14, mood);
      }
      draw.circle(ctx, -R * 0.15, -R * (hide ? 0.9 : 1.05), R, '#4cc9f0', 4);
      ctx.beginPath(); for (let a = 0; a < TAU * 1.8; a += 0.3) { const rr = R * 0.75 * (1 - a / (TAU * 2)); ctx.lineTo(-R * 0.15 + Math.cos(a) * rr, -R * (hide ? 0.9 : 1.05) + Math.sin(a) * rr); } ctx.strokeStyle = '#2a8fb0'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke();   // the spiral
      ctx.beginPath(); ctx.ellipse(-R * 0.55, -R * 1.5, R * 0.14, R * 0.22, 0.6, 0, TAU); paint(ctx, 'rgba(255,255,255,0.55)');
    } else if (type === 'rocky') {
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.roundRect(s * R * 0.55 - R * 0.25, -R * 0.3, R * 0.5, R * 0.34, R * 0.12); blob(ctx, '#8d99ae', 3.5); }           // feet
      for (const s of [-1, 1]) { draw.circle(ctx, s * R * 1.05, -R * 0.9 + (wind ? -R * 0.5 : 0), R * 0.3, '#aab4c3', 3.5); }                                           // fists (up before a stomp)
      ctx.beginPath(); ctx.moveTo(-R, -R * 0.3); ctx.lineTo(-R * 0.9, -R * 1.4); ctx.lineTo(-R * 0.3, -R * 1.9); ctx.lineTo(R * 0.5, -R * 1.85); ctx.lineTo(R, -R * 1.2); ctx.lineTo(R * 0.9, -R * 0.3); ctx.closePath(); blob(ctx, '#aab4c3');
      ctx.beginPath(); ctx.moveTo(-R * 0.95, -R * 0.35); ctx.lineTo(-R * 0.88, -R * 1.35); ctx.lineTo(-R * 0.5, -R * 1.2); ctx.lineTo(-R * 0.55, -R * 0.35); ctx.closePath(); paint(ctx, 'rgba(0,0,0,0.12)');
      ctx.beginPath(); ctx.moveTo(-R * 0.9, -R * 1.4); ctx.lineTo(-R * 0.3, -R * 1.9); ctx.lineTo(R * 0.5, -R * 1.85); ctx.lineTo(R * 0.75, -R * 1.55); ctx.quadraticCurveTo(R * 0.2, -R * 1.4, -R * 0.2, -R * 1.6); ctx.quadraticCurveTo(-R * 0.6, -R * 1.3, -R * 0.9, -R * 1.4); ctx.closePath(); blob(ctx, '#6cc04a', 3);   // moss on top
      ctx.beginPath(); ctx.moveTo(R * 0.3, -R * 0.5); ctx.lineTo(R * 0.5, -R * 0.75); ctx.lineTo(R * 0.4, -R * 0.95); line(ctx, 2.5);                                    // a crack
      eyes(ctx, R * 0.1, -R * 1.1, R * 0.3, R * 0.12, mood); smile(ctx, R * 0.1, -R * 0.7, R * 0.2, mood);
    } else if (type === 'snowpal' || type === 'snowking') {
      snowman(ctx, f, R, t, mood, wind);
    }
    if (f.hue) { if (FILTER_OK && !api.noFilter) ctx.filter = 'none'; tintDeg = 0; }
    if (f.acc) dressUp(ctx, f, R, t);
    ctx.restore();
    // "!" just before it bumps, little stars going round when it's dizzy
    const top = f.y - z - (snowTop[type] ? snowTop[type](f) : R * (type === 'shroom' || type === 'flutter' ? 2.5 : type === 'king' ? 2.3 : 2.1));
    if (wind && f.state !== 'fly') draw.text(ctx, '!', f.x, top - 8 - Math.abs(Math.sin(f.t * 12)) * 6, { size: 34, color: '#ffd166' });
    if (dizzy) for (let i = 0; i < 3; i++) { const a = t * 6 + i * TAU / 3; draw.star(ctx, f.x + Math.cos(a) * R * 0.7, top + 6 + Math.sin(a) * 6, 7, '#ffd166', 2); }
  }

  // ---------------------------------------------------------------
  // Frosty Peak (Nov 22): snowmen made of round snowballs stacked up.
  //   snowpal  = a little snowman with a bobble hat and a scarf; it rolls snowballs at you
  //   snowking = the Frosty King: three big snowballs, an ice crown. Each time he loses
  //              a third of his strength, one of his snowballs goes POP and he gets shorter
  //              (f.balls = 3, 2, 1), so kids can SEE they're winning.
  // Drawn at (0, 0) = the feet; the canvas is already turned to face the right way.
  // ---------------------------------------------------------------
  // the sizes of the stacked balls, bottom first, as parts of R
  const SNOW_STACK = { snowpal: [[1], [1, 0.66]], snowking: [[1], [1, 0.62], [1, 0.74, 0.52]] };
  function stackOf(f) {
    const st = SNOW_STACK[look(f)];
    return look(f) === 'snowpal' ? st[1] : st[Math.max(1, Math.min(3, f.balls || 3)) - 1];
  }
  // where each ball's middle is (each one sits a little into the one under it)
  function stackSpots(R, stack) {
    const out = []; let y = 0;
    stack.forEach((k, i) => { const r = R * k; const cy = i === 0 ? -r : y - r * 0.72; out.push({ r, cy }); y = cy - r; });
    return out;
  }
  // how high the top of a snowman is (for the "!" and the dizzy stars)
  const snowTop = {
    snowpal: (f) => { const s = stackSpots(f.r, stackOf(f)), h = s[s.length - 1]; return -h.cy + h.r * 1.7; },
    snowking: (f) => { const s = stackSpots(f.r, stackOf(f)), h = s[s.length - 1]; return -h.cy + h.r * 2.0; },
  };
  function snowman(ctx, f, R, t, mood, wind) {
    const king = look(f) === 'snowking', spots = stackSpots(R, stackOf(f)), head = spots[spots.length - 1];
    // stick arms (behind the body); before a throw they lift a snowball over the head
    const arm = spots[spots.length > 1 ? spots.length - 2 : 0];
    for (const s of [-1, 1]) {
      const ax = s * arm.r * 0.8, ay = arm.cy - arm.r * 0.2, up = wind ? -arm.r * 1.4 : arm.r * 0.1;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + s * arm.r * 0.75, ay - arm.r * 0.45 + up * 0.5); line(ctx, 7);
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + s * arm.r * 0.75, ay - arm.r * 0.45 + up * 0.5); ctx.strokeStyle = '#a47148'; ctx.lineWidth = 3.5; ctx.stroke();
    }
    if (wind) draw.circle(ctx, 0, head.cy - head.r * 1.9, R * (king ? 0.32 : 0.36), '#fff', 3.5);     // the snowball it's about to roll
    // the snowballs, bottom first (each with a cool blue shade underneath and a shine)
    spots.forEach((b, i) => {
      draw.circle(ctx, 0, b.cy, b.r, '#fbfdff', king ? 5 : 4);
      ctx.beginPath(); ctx.arc(0, b.cy, b.r - 3, 0.15 * Math.PI, 0.85 * Math.PI); ctx.lineTo(-b.r * 0.55, b.cy + b.r * 0.35); ctx.quadraticCurveTo(0, b.cy + b.r * 0.55, b.r * 0.55, b.cy + b.r * 0.35); paint(ctx, '#d7e9fb');
      ctx.beginPath(); ctx.ellipse(-b.r * 0.42, b.cy - b.r * 0.45, b.r * 0.14, b.r * 0.22, 0.5, 0, TAU); paint(ctx, '#fff');
      if (i < spots.length - 1) for (let k = 0; k < (king ? 3 : 2); k++) draw.circle(ctx, b.r * 0.12, b.cy - b.r * 0.35 + k * b.r * 0.32, b.r * 0.08, king ? '#4cc9f0' : INK, king ? 2.5 : 0);   // buttons
    });
    // the scarf round the neck, with an end hanging down
    if (spots.length > 1) {
      const n = spots[spots.length - 2], y = n.cy - n.r * 0.86, w = head.r * 1.05, col = king ? '#4c8dff' : '#ef476f';
      ctx.beginPath(); ctx.roundRect(-w, y - R * 0.11, w * 2, R * 0.22, R * 0.1); blob(ctx, col, 3.5);
      ctx.beginPath(); ctx.roundRect(-w * 0.75, y, R * 0.24, R * 0.5, R * 0.08); blob(ctx, col, 3.5);
      ctx.beginPath(); ctx.moveTo(-w * 0.75 + R * 0.12, y + R * 0.12); ctx.lineTo(-w * 0.75 + R * 0.12, y + R * 0.42); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3; ctx.stroke();
    }
    // the face on the top ball: coal eyes, a carrot nose, a little mouth, rosy cheeks
    const fy = head.cy, fr = head.r;
    eyes(ctx, fr * 0.12, fy - fr * 0.22, fr * 0.34, fr * 0.14, mood);
    ctx.beginPath(); ctx.moveTo(fr * 0.12, fy - fr * 0.02); ctx.lineTo(fr * 0.95, fy + fr * 0.1); ctx.lineTo(fr * 0.12, fy + fr * 0.2); ctx.closePath(); blob(ctx, '#ff9f43', 3);
    smile(ctx, fr * 0.12, fy + fr * 0.45, fr * 0.24, mood);
    draw.circle(ctx, -fr * 0.42, fy + fr * 0.18, fr * 0.12, 'rgba(255,120,150,0.5)', 0); draw.circle(ctx, fr * 0.62, fy + fr * 0.32, fr * 0.1, 'rgba(255,120,150,0.5)', 0);
    if (king) {                // an ice crown
      const cy = fy - fr * 0.82, w = fr * 0.8;
      ctx.beginPath(); ctx.moveTo(-w, cy); ctx.lineTo(-w * 1.05, cy - fr * 0.7); ctx.lineTo(-w * 0.5, cy - fr * 0.35); ctx.lineTo(0, cy - fr * 0.9); ctx.lineTo(w * 0.5, cy - fr * 0.35); ctx.lineTo(w * 1.05, cy - fr * 0.7); ctx.lineTo(w, cy); ctx.quadraticCurveTo(0, cy + fr * 0.15, -w, cy); ctx.closePath(); blob(ctx, '#bdefff', 4);
      ctx.beginPath(); ctx.moveTo(-w * 0.62, cy - fr * 0.1); ctx.lineTo(-w * 0.78, cy - fr * 0.48); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke();   // a shine
      draw.circle(ctx, 0, cy - fr * 0.25, fr * 0.13, '#c77dff', 3);
      for (const cx of [-w * 1.05, 0, w * 1.05]) draw.circle(ctx, cx, cx ? cy - fr * 0.72 : cy - fr * 0.92, fr * 0.09, '#fff', 2.5);
    } else {                   // a bobble hat
      const cy = fy - fr * 0.55;
      ctx.beginPath(); ctx.moveTo(-fr * 0.85, cy + fr * 0.1); ctx.quadraticCurveTo(-fr * 0.8, cy - fr * 0.95, 0, cy - fr * 0.95); ctx.quadraticCurveTo(fr * 0.8, cy - fr * 0.95, fr * 0.85, cy + fr * 0.1); ctx.closePath(); blob(ctx, '#4cc9f0', 3.5);
      ctx.beginPath(); ctx.roundRect(-fr * 0.95, cy - fr * 0.05, fr * 1.9, fr * 0.32, fr * 0.14); blob(ctx, '#ffd166', 3.5);
      draw.circle(ctx, 0, cy - fr * 1.0, fr * 0.24, '#fff', 3);
    }
  }
  // a rolling snowball (b = { x, y, r, spin, wait }); while "wait" > 0 it's not rolling yet:
  // a dashed lane on the ground shows where it will go (so kids can step out of the way)
  function snowball(ctx, b, t) {
    if (b.wait > 0) return;
    shadow(ctx, b.x, b.y, b.r * 1.05);
    ctx.save(); ctx.translate(b.x, b.y - b.r); ctx.rotate(b.spin || 0);
    draw.circle(ctx, 0, 0, b.r, '#fbfdff', 4);
    ctx.beginPath(); ctx.arc(0, 0, b.r * 0.55, 0.3, 1.6); ctx.strokeStyle = '#bcd7f0'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.stroke();
    draw.circle(ctx, -b.r * 0.4, b.r * 0.25, b.r * 0.12, '#d7e9fb', 0);
    ctx.restore();
    ctx.beginPath(); ctx.ellipse(b.x - b.r * 0.35, b.y - b.r * 1.45, b.r * 0.14, b.r * 0.2, 0.5, 0, TAU); paint(ctx, '#fff');
  }
  function snowLane(ctx, b, W) {
    if (b.wait <= 0) return;
    const k = 1 - b.wait / b.wait0, len = 330;
    ctx.save(); ctx.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(k * 9));
    ctx.strokeStyle = '#4c8dff'; ctx.lineWidth = 5; ctx.setLineDash([14, 10]); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + b.dir * len, b.y); ctx.stroke(); ctx.setLineDash([]);
    const ax = b.x + b.dir * len;            // an arrow head at the end
    ctx.beginPath(); ctx.moveTo(ax + b.dir * 16, b.y); ctx.lineTo(ax - b.dir * 4, b.y - 12); ctx.lineTo(ax - b.dir * 4, b.y + 12); ctx.closePath(); ctx.fillStyle = '#4c8dff'; ctx.fill();
    ctx.restore();
  }

  // ---------------------------------------------------------------
  // Things on the ground
  // ---------------------------------------------------------------
  function jar(ctx, x, y, t, wob) {
    shadow(ctx, x, y, 22);
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(wob * 30) * wob * 0.5);
    ctx.beginPath(); ctx.moveTo(-12, -44); ctx.lineTo(12, -44); ctx.quadraticCurveTo(30, -26, 22, -4); ctx.quadraticCurveTo(0, 4, -22, -4); ctx.quadraticCurveTo(-30, -26, -12, -44); ctx.closePath(); blob(ctx, '#e9a66b');
    ctx.beginPath(); ctx.roundRect(-15, -52, 30, 10, 4); blob(ctx, '#c97b3f', 3.5);
    ctx.beginPath(); ctx.moveTo(-20, -24); ctx.quadraticCurveTo(0, -16, 20, -24); line(ctx, 3);
    ctx.beginPath(); ctx.ellipse(-12, -30, 4, 8, 0.4, 0, TAU); paint(ctx, 'rgba(255,255,255,0.45)');
    ctx.restore();
    const k = (t * 1.2 + x * 0.01) % 1;                       // a twinkle: "there's something inside!"
    ctx.globalAlpha = 1 - k; draw.star(ctx, x + 16, y - 56 - k * 14, 6, '#fff', 0); ctx.globalAlpha = 1;
  }
  function potion(ctx, x, y, s = 1, empty = false) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.beginPath(); ctx.moveTo(-5, -22); ctx.lineTo(5, -22); ctx.lineTo(5, -12); ctx.quadraticCurveTo(17, -6, 14, 6); ctx.quadraticCurveTo(0, 14, -14, 6); ctx.quadraticCurveTo(-17, -6, -5, -12); ctx.closePath();
    blob(ctx, empty ? 'rgba(255,255,255,0.35)' : '#4cc9f0', 3.5);
    if (!empty) { draw.circle(ctx, -4, 0, 3.5, 'rgba(255,255,255,0.8)', 0); }
    ctx.beginPath(); ctx.roundRect(-7, -27, 14, 7, 3); blob(ctx, empty ? 'rgba(255,255,255,0.35)' : '#c68b59', 3);
    ctx.restore();
  }
  function heart(ctx, x, y, s, full) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.beginPath(); ctx.moveTo(0, 12); ctx.bezierCurveTo(-22, -4, -12, -20, 0, -8); ctx.bezierCurveTo(12, -20, 22, -4, 0, 12); ctx.closePath();
    blob(ctx, full ? '#ef476f' : 'rgba(255,255,255,0.35)', 3.5);
    if (full) draw.circle(ctx, -6, -6, 2.6, 'rgba(255,255,255,0.8)', 0);
    ctx.restore();
  }
  // a pickup lying on the ground (bobbing): potion / apple / coin
  function pickup(ctx, p, t) {
    const y = p.y - (p.z || 0) - 16 - Math.sin(t * 4 + p.x) * 4;
    shadow(ctx, p.x, p.y, 14);
    if (p.kind === 'potion') potion(ctx, p.x, y, 1.1);
    else if (p.kind === 'apple') {
      draw.circle(ctx, p.x, y, 14, '#ef476f', 3.5); draw.circle(ctx, p.x - 5, y - 5, 3, 'rgba(255,255,255,0.8)', 0);
      ctx.beginPath(); ctx.moveTo(p.x, y - 12); ctx.lineTo(p.x + 3, y - 21); line(ctx, 3.5);
      ctx.beginPath(); ctx.ellipse(p.x + 10, y - 20, 7, 4, -0.5, 0, TAU); blob(ctx, '#6cc04a', 3);
    } else draw.star(ctx, p.x, y, 13, '#ffd166', 3);
  }
  // the treasure at the end of a stage
  function chest(ctx, x, y, open, t) {
    shadow(ctx, x, y, 44);
    ctx.beginPath(); ctx.roundRect(x - 40, y - 44, 80, 46, 6); blob(ctx, '#b9783f');
    ctx.beginPath(); ctx.rect(x - 40, y - 26, 80, 7); paint(ctx, '#ffd166');
    ctx.save(); ctx.translate(x - 40, y - 44); ctx.rotate(open ? -0.9 : 0);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(0, -30, 40, -30); ctx.quadraticCurveTo(80, -30, 80, 0); ctx.closePath(); blob(ctx, '#d99a5b');
    ctx.restore();
    ctx.beginPath(); ctx.roundRect(x - 8, y - 50, 16, 18, 4); blob(ctx, '#ffd166', 3.5);
    if (open) for (let i = 0; i < 5; i++) { const a = t * 2 + i * 1.3; draw.star(ctx, x + Math.cos(a) * 34, y - 70 - Math.abs(Math.sin(a * 1.7)) * 40, 9, i % 2 ? '#ffd166' : '#fff', 2.5); }
    else { const k = (t * 1.5) % 1; ctx.globalAlpha = 1 - k; draw.star(ctx, x + 30, y - 70 - k * 16, 8, '#fff', 0); ctx.globalAlpha = 1; }
  }

  // ---------------------------------------------------------------
  // The big magic spells, one per hero. k = 0..1 (how far through), level 1..3.
  //   knight: a shower of stars     ranger: a whirlwind of leaves     wizard: rainbow comets
  // ---------------------------------------------------------------
  function spell(ctx, kind, level, k, t, W, H) {
    const n = [0, 8, 16, 26][level], big = [0, 1, 1.35, 1.8][level];
    const col = { knight: '#ffd166', ranger: '#6cc04a', wizard: '#c77dff' }[kind];
    ctx.save();
    ctx.globalAlpha = Math.sin(Math.min(1, k * 1.2) * Math.PI) * 0.55;
    ctx.fillStyle = { knight: '#1d2a6b', ranger: '#0f4d3a', wizard: '#3b1d6b' }[kind]; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    for (let i = 0; i < n; i++) {
      const r1 = ((i * 7919) % 1000) / 1000, r2 = ((i * 104729) % 1000) / 1000, kk = (k * 1.5 + r2) % 1;
      if (kind === 'knight') {          // stars fall from the top
        const x = r1 * W * 1.2 - kk * 160, y = -40 + kk * (H + 80);
        ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 6 * big; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + 40, y - 100); ctx.lineTo(x, y); ctx.stroke();
        draw.star(ctx, x, y, (16 + r2 * 12) * big, i % 3 ? col : '#fff', 3);
      } else if (kind === 'ranger') {   // leaves spin round the screen
        const a = kk * TAU * 2 + r1 * TAU, rad = (60 + r2 * 300) * (0.4 + kk);
        const x = W / 2 + Math.cos(a) * rad * 1.5, y = H / 2 + Math.sin(a) * rad * 0.7;
        ctx.save(); ctx.translate(x, y); ctx.rotate(a * 2);
        ctx.beginPath(); ctx.ellipse(0, 0, 20 * big, 9 * big, 0, 0, TAU); blob(ctx, i % 3 ? col : '#b9fbc0', 3);
        ctx.restore();
      } else {                          // comets with rainbow tails fly across
        const y = 40 + r1 * (H - 80), x = -100 + kk * (W + 200), wave = Math.sin(kk * 9 + r2 * 6) * 26;
        ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0'].forEach((c, j) => { ctx.strokeStyle = c; ctx.lineWidth = 7 * big; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 110 * big, y + wave + (j - 1.5) * 7 * big); ctx.lineTo(x, y + wave + (j - 1.5) * 3 * big); ctx.stroke(); });
        draw.star(ctx, x, y + wave, 18 * big, '#fff', 3);
      }
    }
    ctx.restore();
  }

  // ---- pictures for buttons and menus (SVG text) ----
  const POTION_SVG = `<svg viewBox="0 0 48 48"><path d="M19 6 H29 V17 Q41 23 38 35 Q24 44 10 35 Q7 23 19 17 Z" fill="#4cc9f0" stroke="#2b2b2b" stroke-width="4" stroke-linejoin="round"/><circle cx="19" cy="29" r="3.5" fill="#fff"/><path d="M33 8 L35 13 L40 14 L36 17 L37 22 L33 19 L29 22 L30 17 L26 14 L31 13 Z" fill="#ffd166" stroke="#2b2b2b" stroke-width="2" stroke-linejoin="round"/></svg>`;
  const BONK_SVG = `<svg viewBox="0 0 48 48"><path d="M24 3 L29 16 L42 10 L35 22 L46 28 L33 30 L34 44 L24 34 L14 44 L15 30 L2 28 L13 22 L6 10 L19 16 Z" fill="#ffd166" stroke="#2b2b2b" stroke-width="4" stroke-linejoin="round"/></svg>`;

  // a flying bit of a broken jar, or a coin from the chest
  // ---------------------------------------------------------------
  // Dec 17: what flies out of a hero (the Ranger's arrows, the power shots of a held Attack) and the big friend
  // that a MEGA spell brings. All in world space: (x, y) = the spot on the ground under it, z = how high.
  // ---------------------------------------------------------------
  function shot(ctx, b, t) {
    const d = b.vx >= 0 ? 1 : -1, y = b.y - (b.z || 52);
    ctx.save(); ctx.translate(b.x, y); ctx.scale(d, 1);
    if (b.kind === 'arrow' || b.kind === 'power') {
      const big = b.kind === 'power' ? 1.6 : 1;
      ctx.rotate(Math.atan2(b.vy || 0, Math.abs(b.vx)) * 0.6);
      ctx.scale(big, big);
      ctx.globalAlpha = 0.5; ctx.strokeStyle = b.kind === 'power' ? '#fff3b0' : '#ffffff'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-70, 0); ctx.stroke(); ctx.globalAlpha = 1;
      if (b.kind === 'power') { ctx.globalAlpha = 0.35 + Math.sin(t * 25) * 0.15; draw.circle(ctx, 4, 0, 20, '#ffd166', 0); ctx.globalAlpha = 1; }
      ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(16, 0); line(ctx, 7); ctx.strokeStyle = b.kind === 'power' ? '#ffd166' : '#a47148'; ctx.lineWidth = 3.4; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(28, 0); ctx.lineTo(14, -7); ctx.lineTo(14, 7); ctx.closePath(); blob(ctx, b.kind === 'power' ? '#fff' : '#dfe9f2', 2.4);
      ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-16, -8); ctx.lineTo(-11, 0); ctx.lineTo(-16, 8); ctx.closePath(); blob(ctx, b.kind === 'power' ? '#06d6a0' : '#ef476f', 2);
    } else if (b.kind === 'wave') {             // the Knight's star wave: a big blue crescent that slides along the ground
      ctx.translate(0, (b.z || 52) - 50);
      for (const [c, w, a] of [['#4cc9f0', 30, 0.75], ['#e3f8ff', 13, 1]]) {
        ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(-40, 0, 62, -1.25, 1.25); ctx.arc(-40 - w, 0, 62, 1.1, -1.1, true); ctx.closePath(); ctx.fillStyle = c; ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < 3; i++) draw.star(ctx, 2 - i * 18, -40 + i * 40 + Math.sin(t * 12 + i) * 4, 9, i === 1 ? '#fff' : '#ffd166', 2.4);
    } else {                                    // the Wizard's big comet: a star with a rainbow tail
      ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0', '#c77dff'].forEach((c, j) => { ctx.strokeStyle = c; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-14, (j - 2) * 7); ctx.lineTo(-90 - Math.sin(t * 20 + j) * 8, (j - 2) * 9); ctx.stroke(); });
      ctx.globalAlpha = 0.4; draw.circle(ctx, 0, 0, 30 + Math.sin(t * 18) * 3, '#fff3b0', 0); ctx.globalAlpha = 1;
      ctx.rotate(t * 8); draw.star(ctx, 0, 0, 24, '#fff', 3.5); draw.star(ctx, 0, 0, 12, '#ffd166', 0);
    }
    ctx.restore();
  }

  // the friend of a MEGA spell: a lion (Knight), a giant owl (Ranger), a little dragon (Wizard)
  function friend(ctx, p, t) {
    const y = p.y - p.z, fade = Math.min(1, p.life * 2, p.t * 3);
    shadow(ctx, p.x, p.y, p.kind === 'lion' ? 40 : 32, p.kind === 'lion' ? 1 : 0.7);
    ctx.save(); ctx.globalAlpha = fade; ctx.translate(p.x, y); ctx.scale(p.face, 1);
    if (p.kind === 'lion') {
      const run = Math.sin(t * 16);
      for (const [lx, ph] of [[-22, 1], [-8, -1], [16, -1], [28, 1]]) { ctx.beginPath(); ctx.roundRect(lx - 6, -24 + Math.abs(run * ph) * -4, 12, 24, 5); blob(ctx, ph > 0 ? '#e9b04a' : '#f6c560', 3); }
      ctx.beginPath(); ctx.moveTo(-38, -36); ctx.quadraticCurveTo(-60, -58 + run * 6, -54, -70); line(ctx, 5); draw.circle(ctx, -54, -72, 7, '#d9822b', 3);
      ctx.beginPath(); ctx.ellipse(-4, -40, 42, 24, 0, 0, TAU); blob(ctx, '#f6c560');
      ctx.beginPath(); ctx.ellipse(-8, -32, 26, 10, 0, 0, TAU); paint(ctx, '#ffe2a0');
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; ctx.beginPath(); ctx.ellipse(32 + Math.cos(a) * 20, -62 + Math.sin(a) * 20, 12, 8, a, 0, TAU); blob(ctx, i % 2 ? '#d9822b' : '#ef8f2b', 3); }
      draw.circle(ctx, 32, -62, 22, '#f6c560', 3.5);
      eyes(ctx, 34, -68, 16, 4.5, 'happy'); smile(ctx, 36, -55, 12, 'happy');
      draw.circle(ctx, 38, -60, 4, '#7a3b1a', 0);
    } else if (p.kind === 'owl') {
      const flap = Math.sin(t * 14);
      for (const s of [-1, 1]) { ctx.save(); ctx.translate(s * 26, -30); ctx.rotate(s * (0.4 + flap * 0.6)); ctx.beginPath(); ctx.ellipse(s * 26, 0, 32, 14, 0, 0, TAU); blob(ctx, s < 0 ? '#8d5a2b' : '#a8703a', 3.5); ctx.restore(); }
      ctx.beginPath(); ctx.ellipse(0, -28, 34, 38, 0, 0, TAU); blob(ctx, '#a8703a');
      ctx.beginPath(); ctx.ellipse(0, -16, 22, 24, 0, 0, TAU); paint(ctx, '#f3dcc0');
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 14, -60); ctx.lineTo(s * 26, -76); ctx.lineTo(s * 30, -56); ctx.closePath(); blob(ctx, '#8d5a2b', 3); draw.circle(ctx, s * 13, -40, 13, '#fff', 3); draw.circle(ctx, s * 13 + 3, -40, 6, '#2b2b2b', 0); draw.circle(ctx, s * 13 + 5, -43, 2.4, '#fff', 0); }
      ctx.beginPath(); ctx.moveTo(-5, -32); ctx.lineTo(5, -32); ctx.lineTo(0, -22); ctx.closePath(); blob(ctx, '#ffb703', 2.5);
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 10, 8); ctx.lineTo(s * 10, 16); line(ctx, 4); }
    } else {
      const flap = Math.sin(t * 11);
      for (const s of [1, -1]) { ctx.beginPath(); ctx.moveTo(-6, -46); ctx.quadraticCurveTo(-30, -96 - flap * 14 * s, -62, -76 - flap * 10); ctx.quadraticCurveTo(-40, -64, -30, -46); ctx.closePath(); blob(ctx, s > 0 ? '#9b5de5' : '#7b3fd1', 3.5); }
      ctx.beginPath(); ctx.moveTo(-30, -30); ctx.quadraticCurveTo(-64, -26, -70, -48 + flap * 5); ctx.lineTo(-62, -40); ctx.quadraticCurveTo(-52, -24, -28, -18); ctx.closePath(); blob(ctx, '#06d6a0', 3);
      ctx.beginPath(); ctx.ellipse(-6, -32, 30, 22, -0.1, 0, TAU); blob(ctx, '#06d6a0');
      ctx.beginPath(); ctx.ellipse(-4, -24, 18, 11, -0.1, 0, TAU); paint(ctx, '#bff5e0');
      draw.circle(ctx, 24, -56, 20, '#06d6a0', 3.5);
      for (const s of [-8, 6]) { ctx.beginPath(); ctx.moveTo(16 + s, -72); ctx.lineTo(20 + s, -88); ctx.lineTo(26 + s, -72); ctx.closePath(); blob(ctx, '#ffd166', 2.5); }
      eyes(ctx, 27, -60, 13, 4, 'happy'); smile(ctx, 30, -48, 10, 'happy');
      if (p.puff > 0) for (let i = 0; i < 5; i++) draw.star(ctx, 50 + i * 16, -50 + Math.sin(t * 20 + i) * 6, 8 - i, ['#fff', '#ffd166', '#ff8fab', '#4cc9f0', '#c77dff'][i], 2);
    }
    ctx.restore();
  }

  function shard(ctx, q) {
    ctx.save(); ctx.globalAlpha = Math.min(1, (1.4 - q.t) * 4); ctx.translate(q.x, q.y - q.z - q.s); ctx.rotate(q.rot);
    ctx.beginPath(); if (q.kind === 'coin') ctx.ellipse(0, 0, q.s * Math.abs(Math.cos(q.rot * 2)) + 1.5, q.s, 0, 0, TAU); else { ctx.moveTo(-q.s, -q.s * 0.5); ctx.lineTo(q.s * 0.7, -q.s * 0.8); ctx.lineTo(q.s, q.s * 0.6); ctx.lineTo(-q.s * 0.3, q.s * 0.8); ctx.closePath(); }
    blob(ctx, q.c, 2.8); ctx.restore();
  }
  // the bright star where a hit lands (k = 0..1)
  function hitStar(ctx, x, y, k, big) {
    if (k < 0 || k >= 1) return;
    ctx.save(); ctx.translate(x, y); ctx.rotate(x); ctx.globalAlpha = 1 - k * k;
    for (const [r, c] of [[34, '#ffc93c'], [22, '#ffffff']]) { const R = r * big * (0.5 + k * 0.7); ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i * TAU / 16, q = i % 2 ? R * 0.42 : R; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); ctx.fillStyle = c; ctx.fill(); }
    ctx.restore();
  }

  // (Dec 17) the treasures a boss leaves: one picture each, drawn around (x, y), about s pixels across
  function gear(ctx, id, x, y, s, t = 0) {
    const k = s / 100;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    const shine = (px, py) => draw.star(ctx, px, py, 9 + Math.sin(t * 6) * 2, '#fff', 2.5);
    const sword = (blade, len) => {
      ctx.save(); ctx.rotate(-0.8);
      ctx.beginPath(); ctx.moveTo(-8, -10); ctx.lineTo(-8, -len); ctx.lineTo(0, -len - 14); ctx.lineTo(8, -len); ctx.lineTo(8, -10); ctx.closePath(); ctx.fillStyle = blade; ctx.fill(); line(ctx, 4);
      ctx.beginPath(); ctx.roundRect(-22, -12, 44, 10, 5); ctx.fillStyle = '#c68b59'; ctx.fill(); line(ctx, 4);
      ctx.beginPath(); ctx.roundRect(-5, -2, 10, 26, 4); ctx.fillStyle = '#8d5524'; ctx.fill(); line(ctx, 4);
      draw.circle(ctx, 0, 28, 7, '#ef476f', 3); ctx.restore();
    };
    const bow = (wood, str) => {
      ctx.beginPath(); ctx.moveTo(-10, -44); ctx.quadraticCurveTo(34, 0, -10, 44); ctx.lineWidth = 13; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 7; ctx.strokeStyle = wood; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-10, -44); ctx.lineTo(-10, 44); ctx.lineWidth = 2.5; ctx.strokeStyle = str; ctx.stroke();
    };
    const arrow = (dy) => { ctx.beginPath(); ctx.moveTo(-40, dy); ctx.lineTo(30, dy); ctx.lineWidth = 5; ctx.strokeStyle = '#a47148'; ctx.stroke(); ctx.beginPath(); ctx.moveTo(44, dy); ctx.lineTo(28, dy - 9); ctx.lineTo(28, dy + 9); ctx.closePath(); ctx.fillStyle = '#dfe9f2'; ctx.fill(); line(ctx, 3); ctx.beginPath(); ctx.moveTo(-40, dy); ctx.lineTo(-48, dy - 8); ctx.moveTo(-40, dy); ctx.lineTo(-48, dy + 8); ctx.strokeStyle = '#ef476f'; ctx.lineWidth = 4; ctx.stroke(); };
    const wand = (tip) => { ctx.save(); ctx.rotate(0.5); ctx.beginPath(); ctx.roundRect(-5, -10, 10, 56, 4); ctx.fillStyle = '#8d5524'; ctx.fill(); line(ctx, 4); ctx.restore(); tip(); };
    if (id === 'goldsword') { ctx.globalAlpha = 0.35 + Math.sin(t * 4) * 0.1; draw.circle(ctx, 0, 0, 50, '#ffd166', 0); ctx.globalAlpha = 1; sword('#ffd166', 62); shine(-26, -30); shine(30, 12); }
    else if (id === 'bigsword') { sword('#e8f0f7', 74); draw.text(ctx, '+', 32, -30, { size: 34, color: '#06d6a0' }); }
    else if (id === 'boots') {
      for (const sx of [-18, 18]) { ctx.beginPath(); ctx.moveTo(sx - 14, -30); ctx.lineTo(sx + 4, -30); ctx.lineTo(sx + 4, 10); ctx.lineTo(sx + 20, 14); ctx.lineTo(sx + 20, 26); ctx.lineTo(sx - 14, 26); ctx.closePath(); ctx.fillStyle = '#4c8dff'; ctx.fill(); line(ctx, 4); }
      ctx.beginPath(); ctx.moveTo(6, -48); ctx.lineTo(-8, -20); ctx.lineTo(4, -20); ctx.lineTo(-6, 4); ctx.lineTo(16, -26); ctx.lineTo(4, -26); ctx.closePath(); ctx.fillStyle = '#ffd166'; ctx.fill(); line(ctx, 3);
    }
    else if (id === 'heart') { ctx.beginPath(); ctx.moveTo(0, 38); ctx.bezierCurveTo(-60, 0, -36, -48, 0, -18); ctx.bezierCurveTo(36, -48, 60, 0, 0, 38); ctx.fillStyle = '#ff8fab'; ctx.fill(); line(ctx, 5); ctx.beginPath(); ctx.moveTo(-14, -18); ctx.lineTo(0, 30); ctx.lineTo(14, -18); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); shine(-22, -20); }
    else if (id === 'bag') { ctx.beginPath(); ctx.moveTo(-30, -16); ctx.quadraticCurveTo(-44, 40, 0, 40); ctx.quadraticCurveTo(44, 40, 30, -16); ctx.closePath(); ctx.fillStyle = '#c68b59'; ctx.fill(); line(ctx, 4); ctx.beginPath(); ctx.ellipse(0, -18, 32, 9, 0, 0, Math.PI * 2); ctx.fillStyle = '#a0703f'; ctx.fill(); line(ctx, 4); potion(ctx, -12, -22, 0.55); potion(ctx, 12, -26, 0.55); }
    else if (id === 'ring') { ctx.beginPath(); ctx.arc(0, 10, 30, 0, Math.PI * 2); ctx.lineWidth = 16; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 9; ctx.strokeStyle = '#ffd166'; ctx.stroke(); draw.circle(ctx, 0, -24, 15, '#c77dff', 4); shine(10, -32); }
    else if (id === 'crown' || id === 'feather' || id === 'egg') {
      if (id === 'crown') { ctx.beginPath(); ctx.moveTo(-38, 24); ctx.lineTo(-38, -16); ctx.lineTo(-18, 4); ctx.lineTo(0, -28); ctx.lineTo(18, 4); ctx.lineTo(38, -16); ctx.lineTo(38, 24); ctx.closePath(); ctx.fillStyle = '#ffd166'; ctx.fill(); line(ctx, 4); for (const px of [-20, 0, 20]) draw.circle(ctx, px, 14, 5, '#ef476f', 2); }
      else if (id === 'feather') { ctx.save(); ctx.rotate(0.5); ctx.beginPath(); ctx.moveTo(0, -46); ctx.quadraticCurveTo(26, -10, 0, 40); ctx.quadraticCurveTo(-26, -10, 0, -46); ctx.fillStyle = '#d9b38c'; ctx.fill(); line(ctx, 4); ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(0, 48); line(ctx, 3); ctx.restore(); }
      else { ctx.beginPath(); ctx.ellipse(0, 4, 30, 40, 0, 0, Math.PI * 2); ctx.fillStyle = '#b9fbc0'; ctx.fill(); line(ctx, 4); for (const [px, py] of [[-10, -14], [12, 6], [-6, 22]]) draw.circle(ctx, px, py, 6, '#06d6a0', 0); }
      draw.circle(ctx, 34, -34, 13, '#fff', 3); draw.text(ctx, '!', 34, -33, { size: 20, color: '#ef476f' });
    }
    else if (id === 'sunbow') { ctx.globalAlpha = 0.4; draw.circle(ctx, 0, 0, 48, '#ffd166', 0); ctx.globalAlpha = 1; bow('#ffb703', '#fff8e6'); arrow(0); shine(26, -30); }
    else if (id === 'triple') { bow('#b98147', '#fff8e6'); for (const dy of [-20, 0, 20]) arrow(dy); }
    else if (id === 'cape') { ctx.beginPath(); ctx.moveTo(-18, -38); ctx.lineTo(18, -38); ctx.quadraticCurveTo(46, 10, 34, 40); ctx.quadraticCurveTo(0, 30, -34, 40); ctx.quadraticCurveTo(-46, 10, -18, -38); ctx.fillStyle = '#6cc04a'; ctx.fill(); line(ctx, 4); for (const dy of [-10, 6, 22]) { ctx.beginPath(); ctx.moveTo(-58, dy); ctx.lineTo(-40, dy); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke(); } }
    else if (id === 'comet') wand(() => { draw.star(ctx, -16, -28, 22, '#ffd166', 4); for (let i = 0; i < 3; i++) draw.circle(ctx, -34 - i * 12, -40 - i * 8, 6 - i * 1.5, ['#ef476f', '#4cc9f0', '#c77dff'][i], 0); });
    else if (id === 'twin') { ctx.save(); ctx.translate(-14, 0); wand(() => draw.star(ctx, -16, -28, 14, '#ffd166', 3)); ctx.restore(); ctx.save(); ctx.translate(16, 6); wand(() => draw.star(ctx, -16, -28, 14, '#e0aaff', 3)); ctx.restore(); }
    else if (id === 'frosthat') { ctx.beginPath(); ctx.moveTo(-40, 26); ctx.quadraticCurveTo(0, 36, 40, 26); ctx.lineTo(4, -44); ctx.closePath(); ctx.fillStyle = '#4cc9f0'; ctx.fill(); line(ctx, 4); for (const [px, py] of [[-6, 0], [12, 14], [0, -22]]) draw.star(ctx, px, py, 7, '#fff', 2); }
    ctx.restore();
  }
  const api = { FILTER_OK, noFilter: true, hueTurn, animator, COMBO, shard, shot, friend, gear, hitStar, hero, swoosh, foe, snowball, snowLane, jar, potion, heart, pickup, chest, background, front, spell, THEMES, POTION_SVG, BONK_SVG };
  return api;
})();
