// =====================================================================
// Dot, the helper buddy (Dec 15, 20-point plan #19: "a helper buddy for little kids").
//
// Dot is Bop's little sibling: a small round mint-green buddy with a gold star on the antenna and two little wings.
// Little kids (the player's age preset 'little') get Dot along in Space Defender and Potion Quest. Dot can't be hurt and
// helps a little, but never plays the game for the child: what Dot does, and how often, is in each game
// ("Dot, the helper buddy" in space/space.js and quest/quest.js). Here is only the drawing, shared by both.
//
//   Arcade.buddy.draw(ctx, x, y, size, o)   (x, y) = the middle of the body, size = how wide the body is
//     o: t (clock, for wings + blinking), face (1 right, -1 left), happy (closed smiling eyes), tilt, helmet (space), feet
//   Arcade.buddy.hello(g)                   says hello out loud, only the very first time in each game
// =====================================================================
(function () {
  'use strict';
  const INK = '#2b2b2b', MINT = '#7ee8c7', DEEP = '#3cc9a3', LIGHT = '#c9fbe9';
  function draw(ctx, x, y, size, o = {}) {
    const t = o.t || 0, s = size / 60;                    // (drawn on a grid where the body is 60 wide)
    ctx.save();
    ctx.translate(x, y); ctx.scale(s * (o.face < 0 ? -1 : 1), s); ctx.rotate(o.tilt || 0);
    ctx.lineJoin = ctx.lineCap = 'round'; ctx.strokeStyle = INK;
    const dot = (cx, cy, rx, ry, col, lw) => { ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); if (lw) { ctx.lineWidth = lw; ctx.stroke(); } };
    // two little wings behind the body, flapping
    const flap = Math.sin(t * 22) * 0.35;
    for (const k of [-1, 1]) {
      ctx.save(); ctx.translate(-20, -8 + k * 4); ctx.rotate(-0.5 + k * 0.35 + flap * k);
      dot(-16, 0, 18, 10, 'rgba(255,255,255,0.88)', 3.5); ctx.restore();
    }
    if (o.feet) { dot(-11, 29, 10, 6, '#ffd166', 4); dot(11, 29, 10, 6, '#ffd166', 4); }
    // the antenna with a gold star
    ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(2, -27); ctx.quadraticCurveTo(-1, -38, 5, -45); ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + Math.PI * i / 5, r = i % 2 ? 5 : 11; ctx[i ? 'lineTo' : 'moveTo'](6 + Math.cos(a) * r, -50 + Math.sin(a) * r); }
    ctx.closePath(); ctx.fillStyle = '#ffd166'; ctx.fill(); ctx.lineWidth = 3.5; ctx.stroke();
    // the body: a ball with a darker underside and a shine
    dot(0, 0, 30, 29, DEEP);
    ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, 30, 29, 0, 0, Math.PI * 2); ctx.clip(); dot(-2, -6, 30, 28, MINT); ctx.restore();
    ctx.beginPath(); ctx.ellipse(0, 0, 30, 29, 0, 0, Math.PI * 2); ctx.lineWidth = 5; ctx.stroke();
    ctx.save(); ctx.translate(-14, -17); ctx.rotate(-0.6); dot(0, 0, 8, 4, LIGHT); ctx.restore();
    // the face looks a bit forward
    const blink = (t % 3.1) < 0.13;
    if (o.happy || blink) {
      ctx.lineWidth = 4;
      for (const ex of [-4, 16]) { ctx.beginPath(); ctx.arc(ex, 0, 6, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    } else for (const ex of [-4, 16]) { dot(ex, -3, 5.5, 7.5, INK); dot(ex - 1.5, -6, 2.2, 2.4, '#fff'); }
    dot(-13, 8, 5, 3.2, '#ff8fab'); dot(24, 8, 4, 3.2, '#ff8fab');
    ctx.beginPath(); ctx.moveTo(0, 7); ctx.quadraticCurveTo(6, o.happy ? 20 : 15, 12, 7); ctx.closePath(); ctx.fillStyle = '#c9184a'; ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
    // (in space: a glass bubble helmet)
    if (o.helmet) {
      dot(0, -4, 40, 38, 'rgba(189,232,255,0.22)', 3.5);
      ctx.beginPath(); ctx.ellipse(-22, -22, 4, 10, 0.75, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
    }
    ctx.restore();
  }
  function hello(g) {
    if (g.demo || g.save.data.metDot) return;
    g.save.data.metDot = true; g.store();
    if (Arcade.daily) Arcade.daily.say("Hi! I'm Dot. I'm coming along to help you!");
  }
  window.Arcade = window.Arcade || {};
  Arcade.buddy = { name: 'Dot', draw, hello };
})();
