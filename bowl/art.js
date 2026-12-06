// =====================================================================
// Bowling Buddies: every drawing (Dec 6, 20-point plan #10).
//
//   PLACES             - the 4 bowling alleys (= the levels): colors, which pins, the ball's color
//   pinSVG(kind)       - a flat picture of a pin for the menus (kind: 'pin' / 'penguin' / 'duck')
//   ballSVG(color)     - a flat picture of the ball
//   placeSVG(id)       - the level picker's picture of an alley
//   build3D(THREE)     - the 3D makers (only when three.js could start): makePin(kind), makeBall(),
//                        makeAlley(place) -> THREE.Group pieces for bowl.js
//
// Everything is ORIGINAL: the pins are a classic white pin with a happy face, a penguin and a duck.
// In 3D every part gets a dark "outline" (the same shape a little bigger, drawn inside out), so the
// pins look like the arcade's other drawings: bright colors with thick dark outlines.
// =====================================================================
(function () {
  'use strict';
  const INK = '#2b2b2b';
  // an outline (one stroke-width only: an SVG with an attribute twice doesn't draw at all)
  const OW = (w) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
  const O = OW(4);

  const PLACES = [
    { id: 'sunny', name: 'Sunny Lanes', pins: ['pin'], ball: '#ef476f',
      sky: '#9fd8ff', floor: '#ffd6a5', wall: '#ff8fab', lane: ['#f6d7a7', '#eec48c'], gutter: '#8aa1b1', trim: '#ffd166', friction: 1 },
    { id: 'ice', name: 'Penguin Ice', pins: ['penguin'], ball: '#4361ee',
      sky: '#cfe8ff', floor: '#f1f8ff', wall: '#90e0ef', lane: ['#e3f4ff', '#cbe9fb'], gutter: '#7aa6c2', trim: '#ffffff', friction: 0.55 },
    { id: 'pond', name: 'Duck Pond', pins: ['duck'], ball: '#06d6a0',
      sky: '#bdf0d0', floor: '#9be29b', wall: '#57cc99', lane: ['#f3e1b8', '#e8cf9a'], gutter: '#4cc9f0', trim: '#ffd166', friction: 1 },
    { id: 'disco', name: 'Disco Night', pins: ['pin', 'penguin', 'duck'], ball: '#9b5de5',
      sky: '#2a1e5c', floor: '#3c2a7a', wall: '#7b2cbf', lane: ['#d7c4f5', '#c3a8ee'], gutter: '#5a189a', trim: '#ff5fa2', friction: 1, disco: true },
  ];

  // ---------------------------------------------------------------
  // Flat pictures (SVG) for menus, how-to, stickers
  // ---------------------------------------------------------------
  const eyes = (x1, x2, y, r = 4.6) => `<circle cx="${x1}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${x2}" cy="${y}" r="${r}" fill="${INK}"/>` +
    `<circle cx="${x1 + 1.6}" cy="${y - 1.6}" r="${r * 0.4}" fill="#fff"/><circle cx="${x2 + 1.6}" cy="${y - 1.6}" r="${r * 0.4}" fill="#fff"/>`;
  function pinInner(kind) {
    if (kind === 'penguin') return `<ellipse cx="38" cy="92" rx="10" ry="5" fill="#ff9f1c" ${O}/><ellipse cx="62" cy="92" rx="10" ry="5" fill="#ff9f1c" ${O}/>` +
      `<ellipse cx="25" cy="62" rx="8" ry="18" fill="#2b3a67" ${O} transform="rotate(18 25 62)"/><ellipse cx="75" cy="62" rx="8" ry="18" fill="#2b3a67" ${O} transform="rotate(-18 75 62)"/>` +
      `<ellipse cx="50" cy="62" rx="26" ry="30" fill="#2b3a67" ${O}/><ellipse cx="50" cy="66" rx="17" ry="22" fill="#fff"/>` +
      `<circle cx="50" cy="28" r="21" fill="#2b3a67" ${O}/><ellipse cx="50" cy="31" rx="15" ry="12" fill="#fff"/>` + eyes(44, 56, 28) +
      `<path d="M44 34 L56 34 L50 42 Z" fill="#ff9f1c" ${OW(3)}/><ellipse cx="38" cy="37" rx="4" ry="2.6" fill="#ff8fab"/><ellipse cx="62" cy="37" rx="4" ry="2.6" fill="#ff8fab"/>`;
    if (kind === 'duck') return `<path d="M78 62 Q94 52 90 70 Q86 80 76 76 Z" fill="#ffd166" ${O}/>` +
      `<ellipse cx="52" cy="72" rx="32" ry="22" fill="#ffd166" ${O}/><ellipse cx="58" cy="70" rx="15" ry="9" fill="#ffc43d" ${O} transform="rotate(-12 58 70)"/>` +
      `<circle cx="48" cy="36" r="21" fill="#ffd166" ${O}/><path d="M46 15 Q50 6 54 15" fill="none" ${O}/>` +
      `<ellipse cx="48" cy="46" rx="12" ry="6" fill="#ff9f1c" ${O}/>` + eyes(41, 55, 33) +
      `<ellipse cx="35" cy="41" rx="4" ry="2.6" fill="#ff8fab"/><ellipse cx="61" cy="41" rx="4" ry="2.6" fill="#ff8fab"/>`;
    // the classic pin with a happy face
    return `<path d="M50 6 C62 6 66 18 62 30 C59 38 58 42 60 48 C68 60 72 74 66 88 Q64 94 50 94 Q36 94 34 88 C28 74 32 60 40 48 C42 42 41 38 38 30 C34 18 38 6 50 6 Z" fill="#fff" ${O}/>` +
      `<path d="M40 39 Q50 43 60 39 M40 46 Q50 50 60 46" fill="none" stroke="#ef476f" stroke-width="4.5" stroke-linecap="round"/>` +
      eyes(44, 56, 19, 4) + `<path d="M45 26 Q50 30 55 26" fill="none" ${OW(3)}/>` +
      `<ellipse cx="39" cy="25" rx="3.5" ry="2.3" fill="#ff8fab"/><ellipse cx="61" cy="25" rx="3.5" ry="2.3" fill="#ff8fab"/>`;
  }
  const pinSVG = (kind) => `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">${pinInner(kind)}</svg>`;
  const ballInner = (c) => `<circle cx="50" cy="50" r="40" fill="${c}" ${OW(5)}/>` +
    `<circle cx="40" cy="34" r="6" fill="#fff" opacity="0.85"/><circle cx="58" cy="30" r="5" fill="#fff" opacity="0.85"/><circle cx="52" cy="46" r="5" fill="#fff" opacity="0.85"/>` +
    `<path d="M24 48 A28 28 0 0 1 40 22" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.55"/>`;
  const ballSVG = (c) => `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">${ballInner(c)}</svg>`;
  // an alley seen from the ball: the lane gets narrow far away, pins at the end
  function placeSVG(id) {
    const p = PLACES.find(q => q.id === id) || PLACES[0];
    const k = p.pins, pin = (i, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${pinInner(k[i % k.length])}</g>`;
    return `<svg viewBox="0 0 160 120" xmlns="http://www.w3.org/2000/svg"><rect width="160" height="120" fill="${p.sky}"/>` +
      `<rect x="0" y="44" width="160" height="76" fill="${p.floor}"/>` +
      (p.disco ? `<circle cx="80" cy="14" r="10" fill="#e0e0ff" ${OW(3)}/><path d="M72 10 H88 M70 16 H90 M80 4 V24" stroke="#9fa8ff" stroke-width="2"/>` : '') +
      (p.id === 'sunny' ? `<ellipse cx="34" cy="20" rx="16" ry="6" fill="#fff"/><ellipse cx="124" cy="14" rx="12" ry="5" fill="#fff"/>` : '') +
      (p.id === 'ice' ? `<path d="M0 46 Q30 26 60 46 Q100 22 160 46 Z" fill="#fff" ${OW(3)}/>` : '') +
      (p.id === 'pond' ? `<path d="M10 46 V24 M18 46 V28 M142 46 V22 M150 46 V30" stroke="#2d9c5a" stroke-width="4"/><ellipse cx="10" cy="24" rx="3" ry="7" fill="#8d5524"/><ellipse cx="142" cy="22" rx="3" ry="7" fill="#8d5524"/>` : '') +
      `<path d="M60 46 H100 L140 120 H20 Z" fill="${p.gutter}" ${OW(3)}/><path d="M64 46 H96 L128 120 H32 Z" fill="${p.lane[0]}" ${OW(3)}/>` +
      `<path d="M72 92 L76 84 L80 92 M80 92 L84 84 L88 92" fill="none" stroke="#c98b4e" stroke-width="3"/>` +
      pin(1, 59, 26, 0.2) + pin(2, 81, 26, 0.2) + pin(0, 70, 30, 0.22) +
      `<g transform="translate(62 84) scale(0.36)">${ballInner(p.ball)}</g></svg>`;
  }

  // ---------------------------------------------------------------
  // The 3D makers (three.js)
  // ---------------------------------------------------------------
  function build3D(T) {
    const cache = {};
    const lam = (c) => cache['l' + c] || (cache['l' + c] = new T.MeshLambertMaterial({ color: c }));
    const inkMat = new T.MeshBasicMaterial({ color: INK, side: T.BackSide });
    // the outline: the same shape pushed out along its normals, drawn inside out in dark ink
    function hull(geo, t) {
      const g = geo.clone(), p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * t, p.getY(i) + n.getY(i) * t, p.getZ(i) + n.getZ(i) * t);
      return g;
    }
    // one colored part with its outline: geometry, color, where, size (sx, sy, sz), turn (x, y, z)
    function part(geo, color, at, sc, rot, line = 0.016) {
      const g = new T.Group();
      const m = new T.Mesh(geo, lam(color));
      g.add(m);
      if (line) g.add(new T.Mesh(hull(geo, line / Math.max(0.3, Math.min(...(sc || [1, 1, 1])))), inkMat));
      if (at) g.position.set(at[0], at[1], at[2]);
      if (sc) g.scale.set(sc[0], sc[1], sc[2]);
      if (rot) g.rotation.set(rot[0], rot[1], rot[2]);
      return g;
    }
    const SPH = new T.SphereGeometry(1, 20, 14), SPH_S = new T.SphereGeometry(1, 10, 8);
    const CONE = new T.ConeGeometry(1, 1, 14);
    // eyes look at the player (+z): black ball + a white shine dot
    function eyesAt(g, y, z, dx, r) {
      for (const s of [-1, 1]) {
        const e = new T.Mesh(SPH_S, lam(INK)); e.position.set(s * dx, y, z); e.scale.setScalar(r); g.add(e);
        const w = new T.Mesh(SPH_S, lam('#ffffff')); w.position.set(s * dx + r * 0.35, y + r * 0.4, z + r * 0.75); w.scale.setScalar(r * 0.38); g.add(w);
      }
    }
    function cheeks(g, y, z, dx) {
      for (const s of [-1, 1]) { const c = new T.Mesh(SPH_S, lam('#ff8fab')); c.position.set(s * dx, y, z); c.scale.set(0.024, 0.015, 0.01); g.add(c); }
    }
    // a smile: half a thin ring
    const SMILE = new T.TorusGeometry(0.026, 0.006, 6, 12, Math.PI);

    // ---- the pins (base at y 0, about 0.75 tall, facing +z) ----
    const PIN_PROFILE = [[0, 0], [0.1, 0], [0.135, 0.07], [0.155, 0.19], [0.145, 0.31], [0.1, 0.43], [0.072, 0.51], [0.074, 0.57],
      [0.088, 0.63], [0.09, 0.67], [0.078, 0.72], [0.045, 0.752], [0, 0.76]].map(([x, y]) => new T.Vector2(x, y));
    const PIN_GEO = new T.LatheGeometry(PIN_PROFILE, 22);
    const STRIPE = new T.TorusGeometry(1, 0.13, 8, 22);
    function makePin(kind) {
      const g = new T.Group();
      if (kind === 'penguin') {
        g.add(part(SPH, '#2b3a67', [0, 0.26, 0], [0.15, 0.25, 0.14]));
        g.add(part(SPH, '#ffffff', [0, 0.25, 0.055], [0.11, 0.19, 0.095], null, 0));
        for (const s of [-1, 1]) {
          g.add(part(SPH, '#2b3a67', [s * 0.15, 0.28, 0], [0.035, 0.13, 0.06], [0, 0, s * 0.35]));
          g.add(part(SPH, '#ff9f1c', [s * 0.06, 0.015, 0.06], [0.06, 0.02, 0.07]));
        }
        g.add(part(SPH, '#2b3a67', [0, 0.57, 0], [0.13, 0.12, 0.12]));
        g.add(part(SPH, '#ffffff', [0, 0.56, 0.05], [0.095, 0.08, 0.08], null, 0));
        g.add(part(CONE, '#ff9f1c', [0, 0.535, 0.16], [0.03, 0.06, 0.03], [Math.PI / 2, 0, 0], 0.01));
        eyesAt(g, 0.585, 0.115, 0.042, 0.02); cheeks(g, 0.54, 0.118, 0.07);
      } else if (kind === 'duck') {
        g.add(part(SPH, '#ffd166', [0, 0.17, -0.01], [0.16, 0.16, 0.19]));
        g.add(part(CONE, '#ffd166', [0, 0.25, -0.2], [0.05, 0.12, 0.05], [-1.0, 0, 0]));
        for (const s of [-1, 1]) g.add(part(SPH, '#ffc43d', [s * 0.15, 0.2, -0.02], [0.04, 0.08, 0.12], [0.3, 0, s * 0.25]));
        g.add(part(SPH, '#ffd166', [0, 0.46, 0.03], [0.125, 0.125, 0.125]));
        g.add(part(SPH, '#ff9f1c', [0, 0.43, 0.16], [0.07, 0.025, 0.07]));
        g.add(part(CONE, '#ffd166', [0, 0.6, 0.02], [0.025, 0.06, 0.025], null, 0.01));
        eyesAt(g, 0.49, 0.125, 0.048, 0.02); cheeks(g, 0.45, 0.118, 0.085);
      } else {
        g.add(part(PIN_GEO, '#ffffff', null, null, null, 0.014));
        for (const y of [0.505, 0.55]) { const r = new T.Mesh(STRIPE, lam('#ef476f')); r.rotation.x = Math.PI / 2; r.position.y = y; const rr = y < 0.52 ? 0.074 : 0.072; r.scale.set(rr, rr, 0.6); g.add(r); }
        eyesAt(g, 0.665, 0.075, 0.032, 0.017); cheeks(g, 0.64, 0.083, 0.06);
        const sm = new T.Mesh(SMILE, lam(INK)); sm.position.set(0, 0.632, 0.088); sm.rotation.set(0, 0, Math.PI); g.add(sm);
      }
      // a soft shadow under it (stays flat on the floor: bowl.js keeps it there)
      return g;
    }

    // ---- the ball: a painted pattern so you can see it roll ----
    const BALL_TEX = (() => {
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
      const c = cv.getContext('2d');
      c.fillStyle = '#c4c4c4'; c.fillRect(0, 0, 256, 128);
      c.fillStyle = '#ffffff';
      // stars + dots all round
      for (let i = 0; i < 9; i++) {
        const x = 14 + i * 28, y = i % 2 ? 40 : 88, r = 11;
        c.beginPath();
        for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8); }
        c.closePath(); c.fill();
        c.beginPath(); c.arc(x + 14, i % 2 ? 92 : 36, 4, 0, Math.PI * 2); c.fill();
      }
      c.fillRect(0, 60, 256, 6);
      const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t;
    })();
    function makeBall(R) {
      const g = new T.Group();
      const mat = new T.MeshLambertMaterial({ color: '#ffffff', map: BALL_TEX });
      const geo = new T.SphereGeometry(R, 28, 20);
      const m = new T.Mesh(geo, mat);
      g.add(m); g.add(new T.Mesh(hull(geo, 0.018), inkMat));
      g.userData.mat = mat; g.userData.spin = m;
      return g;
    }
    // a flat round shadow
    const SHADOW = new T.CircleGeometry(1, 20);
    const shadowMat = new T.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.18, depthWrite: false });
    function makeShadow(r) { const m = new T.Mesh(SHADOW, shadowMat); m.rotation.x = -Math.PI / 2; m.scale.setScalar(r); m.position.y = 0.004; return m; }

    // ---- the alley: lane (boards + arrows), gutters, bumpers, walls, the back ----
    function laneTexture(p, L) {
      const len = L.NEAR - L.FAR, row = (z) => 2048 * (L.NEAR - z) / len;     // a spot down the lane -> the picture's row
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 2048;
      const c = cv.getContext('2d');
      for (let i = 0; i < 16; i++) { c.fillStyle = p.lane[i % 2]; c.fillRect(i * 16, 0, 16, 2048); }
      c.strokeStyle = 'rgba(120,80,40,0.25)'; c.lineWidth = 1.5;
      for (let i = 1; i < 16; i++) { c.beginPath(); c.moveTo(i * 16, 0); c.lineTo(i * 16, 2048); c.stroke(); }
      // (the lane picture runs from the far end (top) to the near end (bottom))
      // arrows a third of the way down + dots near the start line
      const arrowRow = row(-4);
      c.fillStyle = '#d1495b'; c.strokeStyle = INK; c.lineWidth = 3;
      for (const i of [-2, -1, 0, 1, 2]) {
        const x = 128 + i * 40, y = arrowRow + Math.abs(i) * 40;
        c.beginPath(); c.moveTo(x, y - 34); c.lineTo(x + 11, y); c.lineTo(x - 11, y); c.closePath(); c.fill(); c.stroke();
      }
      c.fillStyle = '#5a4fcf';
      for (const i of [-3, -2, -1, 1, 2, 3]) { c.beginPath(); c.arc(128 + i * 32, row(-0.6), 6, 0, Math.PI * 2); c.fill(); }
      // the start line
      c.fillStyle = INK; c.fillRect(0, row(0) - 4, 256, 8);
      const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
    }
    function makeAlley(p, L) {
      // L = the numbers bowl.js uses: { HALF, GUTTER, NEAR, FAR, PIT, WALL }
      const g = new T.Group();
      const len = L.NEAR - L.FAR, mid = (L.NEAR + L.FAR) / 2;
      // the floor all round
      const floor = new T.Mesh(new T.PlaneGeometry(40, 60), lam(p.floor)); floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.2, -8); g.add(floor);
      // the lane
      const lane = new T.Mesh(new T.PlaneGeometry(L.HALF * 2, len), new T.MeshLambertMaterial({ map: laneTexture(p, L) }));
      lane.rotation.x = -Math.PI / 2; lane.position.set(0, 0, mid); g.add(lane);
      // the dark edges of the lane
      for (const s of [-1, 1]) {
        const e = new T.Mesh(new T.BoxGeometry(0.04, 0.04, len), lam(INK)); e.position.set(s * L.HALF, 0.0, mid); g.add(e);
      }
      // the gutters: half pipes
      const pipe = new T.CylinderGeometry(L.GUTTER / 2, L.GUTTER / 2, len, 16, 1, true, Math.PI / 2, Math.PI);
      for (const s of [-1, 1]) {
        const m = new T.Mesh(pipe, new T.MeshLambertMaterial({ color: p.gutter, side: T.DoubleSide }));
        m.rotation.x = Math.PI / 2; m.position.set(s * (L.HALF + L.GUTTER / 2), 0, mid); g.add(m);
        // the low wall outside the gutter
        const wall = part(new T.BoxGeometry(0.16, 0.36, len), p.wall, [s * (L.HALF + L.GUTTER + 0.08), 0.02, mid], null, null, 0.02);
        g.add(wall);
        const cap = new T.Mesh(new T.BoxGeometry(0.2, 0.05, len), lam(p.trim)); cap.position.set(s * (L.HALF + L.GUTTER + 0.08), 0.22, mid); g.add(cap);
      }
      // the back: a big arch over the pins (the pin machine) with a stripe of lights
      const back = part(new T.BoxGeometry(L.HALF * 2 + L.GUTTER * 2 + 0.9, 1.6, 0.4), p.wall, [0, 1.6, L.PIT - 0.4], null, null, 0.03);
      g.add(back);
      const deckBack = new T.Mesh(new T.BoxGeometry(L.HALF * 2 + L.GUTTER * 2 + 0.6, 0.9, 0.2), lam('#2b2b40')); deckBack.position.set(0, 0.3, L.PIT - 0.5); g.add(deckBack);
      for (const s of [-1, 1]) g.add(part(new T.BoxGeometry(0.3, 2.4, 0.4), p.trim, [s * (L.HALF + L.GUTTER + 0.3), 1.0, L.PIT - 0.4], null, null, 0.03));
      const bulbs = [];
      for (let i = 0; i < 9; i++) {
        const b = new T.Mesh(SPH_S, new T.MeshBasicMaterial({ color: ['#ffd166', '#ef476f', '#06d6a0', '#4cc9f0'][i % 4] }));
        b.position.set(-1.5 + i * 0.375, 2.15, L.PIT - 0.15); b.scale.setScalar(0.07); g.add(b); bulbs.push(b);
      }
      g.userData.bulbs = bulbs;
      // a big friendly pin on top of the arch
      const big = makePin(p.pins[0]); big.scale.setScalar(1.3); big.position.set(0, 2.4, L.PIT - 0.4); g.add(big);
      g.userData.bigPin = big;
      // each place's own things far away
      const far = new T.Group(); g.add(far);
      if (p.id === 'sunny') {
        for (const [x, y, z, s] of [[-5, 5, -22, 1.4], [4, 6, -26, 1.8], [8, 4, -18, 1.1], [-9, 6.5, -28, 1.6]]) {
          const c = new T.Group();
          for (const [dx, dy, r] of [[0, 0, 1], [0.9, 0.2, 0.75], [-0.9, -0.1, 0.7]]) c.add(part(SPH, '#ffffff', [dx * s, dy * s, 0], [r * s, r * s * 0.75, r * s * 0.6], null, 0.05));
          c.position.set(x, y, z); far.add(c);
        }
      } else if (p.id === 'ice') {
        for (const [x, z, r] of [[-9, -24, 5], [0, -30, 7], [9, -24, 5], [-5, -20, 3]]) far.add(part(SPH, '#ffffff', [x, -1, z], [r, r * 0.6, r], null, 0.08));
        // snowmen-ish round ice blocks beside the lane
        for (const s of [-1, 1]) for (const z of [-3, -8, -13]) far.add(part(new T.BoxGeometry(0.5, 0.5, 0.5), '#bde0fe', [s * 2.3, 0.05, z], null, [0, 0.4, 0], 0.025));
      } else if (p.id === 'pond') {
        const water = new T.Mesh(new T.CircleGeometry(1, 30), lam('#4cc9f0')); water.rotation.x = -Math.PI / 2; water.scale.set(6, 3, 1); water.position.set(0, -0.18, -24); far.add(water);
        for (const [x, z] of [[-3.2, -6], [3.2, -9], [-3.4, -12], [3.3, -15], [-6, -20], [6, -21]]) {
          const reed = part(new T.CylinderGeometry(0.03, 0.03, 1.4, 6), '#2d9c5a', [x, 0.5, z], null, null, 0.015); far.add(reed);
          far.add(part(SPH, '#8d5524', [x, 1.2, z], [0.07, 0.2, 0.07], null, 0.015));
        }
        for (const [x, z, s] of [[-7, -17, 1.6], [7, -16, 1.8], [-4, -25, 2.2], [5, -27, 2.4]]) far.add(part(SPH, '#57cc99', [x, 0.2, z], [s, s * 0.8, s], null, 0.05));
      } else if (p.disco) {
        const ball = part(new T.SphereGeometry(1, 12, 8), '#e0e0ff', [-2.6, 2.7, -6.5], [0.6, 0.6, 0.6], null, 0.04);
        far.add(ball); g.userData.discoBall = ball;
        const string = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 3, 4), lam('#999999')); string.position.set(-2.6, 4.7, -6.5); far.add(string);
        // colored spots on the floor that move (bowl.js moves them)
        const spots = [];
        for (let i = 0; i < 6; i++) {
          const m = new T.Mesh(new T.CircleGeometry(1, 20), new T.MeshBasicMaterial({ color: ['#ff5fa2', '#4cc9f0', '#ffd166', '#06d6a0', '#c77dff', '#ff9f1c'][i], transparent: true, opacity: 0.35, depthWrite: false }));
          m.rotation.x = -Math.PI / 2; m.position.y = 0.01; m.scale.setScalar(0.6); far.add(m); spots.push(m);
        }
        g.userData.spots = spots;
      }
      // bumpers (little kids + Easy): bouncy rainbow rails over the gutters; bowl.js shows / hides them
      const bumpers = new T.Group();
      for (const s of [-1, 1]) {
        const cols = ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0', '#9b5de5'];
        const n = 10, segLen = len / n;
        for (let i = 0; i < n; i++) {
          const seg = part(new T.CapsuleGeometry(0.07, segLen - 0.14, 4, 10), cols[i % cols.length], [s * (L.HALF + 0.05), 0.12, L.NEAR - segLen * (i + 0.5)], null, [Math.PI / 2, 0, 0], 0.014);
          bumpers.add(seg);
        }
      }
      g.add(bumpers); g.userData.bumpers = bumpers;
      return g;
    }
    return { makePin, makeBall, makeShadow, makeAlley };
  }

  window.BowlArt = { PLACES, pinSVG, ballSVG, placeSVG, pinInner, ballInner, build3D, INK };
})();
