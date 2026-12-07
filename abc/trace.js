// =====================================================================
// Bubble School: letter + number tracing (Dec 7, 20-point plan #8).
//
// This file only holds the SHAPES: how to write each big letter A-Z and each
// number 0-9, stroke by stroke, in the order a child learns at school.
// abc/abc.js does the game part (following the finger, stars, sounds).
//
// Every character lives in a box 100 wide and 140 tall (y goes DOWN, like the
// screen). A character is a list of strokes; a stroke is drawn in one go
// without lifting the finger. Strokes are built from two helpers:
//   ln(x1, y1, x2, y2, ...)   straight lines through these points
//   arc(cx, cy, rx, ry, a0, a1)  part of an oval, from angle a0 to a1 in degrees
//                                (0 = right, 90 = DOWN, -90 = up; a1 < a0 goes
//                                the other way round)
// and joined with S(part, part, ...) into one stroke.
// window.AbcTrace.glyph('A') gives the strokes as evenly spaced points
// (one every STEP units), with the distance along the stroke for each point.
// =====================================================================
(function () {
  const STEP = 2.5;              // points every 2.5 units (about 6 screen pixels)

  function ln(...xy) { const p = []; for (let i = 0; i < xy.length; i += 2) p.push([xy[i], xy[i + 1]]); return p; }
  function arc(cx, cy, rx, ry, a0, a1) {
    const p = [], n = Math.max(8, Math.ceil(Math.abs(a1 - a0) / 6));
    for (let i = 0; i <= n; i++) {
      const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180;
      p.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
    }
    return p;
  }
  const S = (...parts) => [].concat(...parts);

  // ---------------------------------------------------------------
  // The characters. Big letters start at the top and go down, like at school.
  // ---------------------------------------------------------------
  const STEM = ln(15, 0, 15, 140);                          // the straight line down of B D E F P R...
  const CHARS = {
    A: [ln(50, 0, 8, 140), ln(50, 0, 92, 140), ln(26, 92, 74, 92)],
    B: [STEM, S(ln(15, 0, 50, 0), arc(50, 34, 34, 34, -90, 90), ln(50, 68, 15, 68)),
        S(ln(15, 68, 54, 68), arc(54, 104, 36, 36, -90, 90), ln(54, 140, 15, 140))],
    C: [arc(55, 70, 45, 70, -40, -320)],
    D: [STEM, S(ln(15, 0, 40, 0), arc(40, 70, 52, 70, -90, 90), ln(40, 140, 15, 140))],
    E: [STEM, ln(15, 0, 85, 0), ln(15, 70, 72, 70), ln(15, 140, 85, 140)],
    F: [STEM, ln(15, 0, 85, 0), ln(15, 70, 72, 70)],
    G: [S(arc(55, 70, 45, 70, -40, -360), ln(100, 70, 60, 70))],
    H: [ln(15, 0, 15, 140), ln(85, 0, 85, 140), ln(15, 70, 85, 70)],
    I: [ln(50, 0, 50, 140), ln(20, 0, 80, 0), ln(20, 140, 80, 140)],
    J: [S(ln(75, 0, 75, 100), arc(45, 100, 30, 40, 0, 180))],
    K: [ln(15, 0, 15, 140), ln(85, 0, 15, 78), ln(38, 58, 88, 140)],
    L: [ln(15, 0, 15, 140, 85, 140)],
    M: [ln(10, 0, 10, 140), ln(10, 0, 50, 90, 90, 0), ln(90, 0, 90, 140)],
    N: [ln(12, 0, 12, 140), ln(12, 0, 88, 140), ln(88, 140, 88, 0)],
    O: [arc(50, 70, 45, 70, -90, -450)],
    P: [STEM, S(ln(15, 0, 50, 0), arc(50, 37, 37, 37, -90, 90), ln(50, 74, 15, 74))],
    Q: [arc(50, 70, 45, 70, -90, -450), ln(58, 100, 94, 142)],
    R: [STEM, S(ln(15, 0, 50, 0), arc(50, 37, 37, 37, -90, 90), ln(50, 74, 15, 74)), ln(42, 74, 88, 140)],
    S: [S(arc(50, 35, 38, 35, -25, -270), arc(50, 105, 40, 35, -90, 150))],
    T: [ln(10, 0, 90, 0), ln(50, 0, 50, 140)],
    U: [S(ln(12, 0, 12, 95), arc(50, 95, 38, 45, 180, 0), ln(88, 95, 88, 0))],
    V: [ln(10, 0, 50, 140, 90, 0)],
    W: [ln(4, 0, 26, 140, 50, 44, 74, 140, 96, 0)],
    X: [ln(12, 0, 88, 140), ln(88, 0, 12, 140)],
    Y: [ln(10, 0, 50, 70), ln(90, 0, 50, 70), ln(50, 70, 50, 140)],
    Z: [ln(12, 0, 88, 0, 12, 140, 88, 140)],
    // numbers
    0: [arc(50, 70, 38, 70, -90, -450)],
    1: [ln(26, 24, 50, 0, 50, 140)],
    2: [S(arc(50, 38, 38, 38, -160, 30), ln(83, 57, 12, 140, 88, 140))],
    3: [S(arc(48, 35, 38, 35, -150, 90), arc(48, 105, 42, 35, -90, 150))],
    4: [ln(48, 0, 10, 96, 92, 96), ln(70, 0, 70, 140)],
    5: [S(ln(22, 0, 20, 64), arc(50, 98, 42, 42, -135, 150)), ln(22, 0, 85, 0)],
    6: [S(arc(88, 96, 72, 96, -100, -180), arc(50, 100, 35, 40, 180, -180))],
    7: [ln(12, 0, 88, 0, 36, 140)],
    8: [S(arc(50, 35, 34, 35, -30, -270), arc(50, 105, 40, 35, -90, 270), arc(50, 35, 34, 35, 90, -30))],
    9: [S(arc(50, 38, 36, 38, 0, -360), ln(86, 38, 80, 140))],
  };

  // a picture for some letters ("A is for apple"); the names are things abc.js knows how to draw
  const THINGS = { A: 'apple', B: 'ball', C: 'cat', D: 'dog', E: 'egg', F: 'fish', H: 'hat', K: 'kite', M: 'moon', P: 'pig', S: 'star', T: 'tree' };

  // a stroke -> evenly spaced points + the distance along it ("s") for each one
  function even(pts) {
    const out = [[pts[0][0], pts[0][1], 0]];
    let s = 0, carry = 0;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], d = Math.hypot(x1 - x0, y1 - y0);
      if (d < 1e-6) continue;
      let at = STEP - carry;
      while (at <= d) { const k = at / d; s += STEP; out.push([x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, s]); at += STEP; }
      carry = d - (at - STEP);
    }
    const [lx, ly] = pts[pts.length - 1], [px, py] = out[out.length - 1];
    if (Math.hypot(lx - px, ly - py) > 0.5) out.push([lx, ly, s + Math.hypot(lx - px, ly - py)]);
    return out;
  }
  const cache = {};
  function glyph(ch) {
    ch = String(ch);
    if (cache[ch]) return cache[ch];
    const strokes = (CHARS[ch] || []).map(even).map(p => ({ pts: p, len: p[p.length - 1][2] }));
    return (cache[ch] = { ch, strokes });
  }

  window.AbcTrace = { CHARS, THINGS, glyph, STEP, LETTERS: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', NUMBERS: '1234567890' };
})();
