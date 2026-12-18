// =====================================================================
// My House (Keith, Nov 5; more rooms, moving things + visiting friends Nov 8).
//
// Coins: every trophy you win in any game drops 1 coin in your piggy bank
// (the trophy stays in the trophy room). Everyone starts with 3 coins, and some
// games give bonus coins (Turbo Bike: 1 for every 25 track coins, the Daily
// Surprise: 2 a day).
//   coins = 3 + trophies (all games) + bonus - coins spent
//
// Four rooms: the Bedroom, the Garden, the Garage (the garage shows the
// car you drive in Mini RC Racers: rc.js saves a picture of it as garagePic)
// and the Art Room (Nov 12: your coloring book pictures hang on its wall).
// Each room has spots (wall, floor, bed, tree, car stand...). Each spot has a
// few things to pick from. Tap a thing to try it in the room, tap it again
// (the green tick) to buy it. Things you own can be swapped back any time, free.
// Drag anything in the room (even your animal) to move it somewhere else.
//
// Friends: make a room / join with 3 pictures (arcade/net.js), then tap a
// friend's animal to visit their house. Your animal walks into their house on
// their phone too, and tapping an animal makes it hop on every phone.
//
// Saved per player in the arcade save:
//   house: { spent, owned: [ids], placed: { spot: id ('' = nothing) }, pos: { spot: [dx, dy] }, room }
// (spot ids are different in every room: bedroom 'bed', garden 'g-tree', garage 'c-door'...)
// Drawings are plain SVG in a 800 x 500 room (the floor starts at y = 330).
// =====================================================================
(function () {
  'use strict';
  Arcade.audio.useSounds('house'); Arcade.audio.zzWarm();     // My House's own sounds (arcade/sounds.js)
  const START_COINS = 3;
  const I = 'stroke="#2b2b2b" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"';
  const I3 = 'stroke="#2b2b2b" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"';
  const FLOOR_Y = 330;
  // What the drawings need to know about the house's owner (you, or the friend
  // you're visiting): trophies for the shelf, the newest sticker for the frame,
  // the RC car picture and best cup for the garage. Set by drawRoom().
  let CTX = { trophies: 0, sticker: null, car: null, cup: null };

  // ---------------------------------------------------------------
  // THE BEDROOM. Each spot: { id, box (x, y, w, h: for its button), items }
  // Each item: { id, price, draw() -> svg in room coordinates }   (price 0 = you start with it)
  // ---------------------------------------------------------------
  const wallPaint = (c, pattern) => () => {
    let s = `<rect x="0" y="0" width="800" height="${FLOOR_Y}" fill="${c}"/>`;
    if (pattern === 'stripes') for (let x = 0; x < 800; x += 60) s += `<rect x="${x}" y="0" width="26" height="${FLOOR_Y}" fill="#fff" opacity="0.35"/>`;
    if (pattern === 'dots') for (let y = 30; y < FLOOR_Y; y += 50) for (let x = (y / 50) % 2 ? 50 : 25; x < 800; x += 50) s += `<circle cx="${x}" cy="${y}" r="7" fill="#fff" opacity="0.55"/>`;
    if (pattern === 'stars') for (let y = 40; y < FLOOR_Y; y += 70) for (let x = (y / 70) % 2 ? 70 : 30; x < 800; x += 80) s += star(x, y, 10, '#fff', 0, 0.6);
    return s + `<rect x="0" y="${FLOOR_Y - 14}" width="800" height="14" fill="#fff" ${I3}/>`;   // the skirting board
  };
  const floorPaint = (c, kind) => () => {
    let s = `<rect x="0" y="${FLOOR_Y}" width="800" height="${500 - FLOOR_Y}" fill="${c}"/>`;
    if (kind === 'wood') for (let y = FLOOR_Y + 34; y < 500; y += 34) s += `<path d="M0 ${y} H800" stroke="#2b2b2b" stroke-width="2.5" opacity="0.35"/>` + [120, 340, 560, 730].map((x, i) => `<path d="M${x + (y / 34 % 2) * 90} ${y - 34} V${y}" stroke="#2b2b2b" stroke-width="2.5" opacity="0.35"/>`).join('');
    if (kind === 'check') for (let y = FLOOR_Y; y < 500; y += 40) for (let x = ((y - FLOOR_Y) / 40) % 2 ? 40 : 0; x < 800; x += 80) s += `<rect x="${x}" y="${y}" width="40" height="40" fill="#fff" opacity="0.6"/>`;
    if (kind === 'carpet') for (let y = FLOOR_Y + 12; y < 500; y += 24) for (let x = (y % 48 ? 10 : 30); x < 800; x += 40) s += `<circle cx="${x}" cy="${y}" r="3" fill="#2b2b2b" opacity="0.12"/>`;
    return s;
  };
  function star(x, y, r, fill, line = 3, op = 1) {
    let d = '';
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + Math.PI * i / 5, rr = i % 2 ? r * 0.45 : r; d += (i ? 'L' : 'M') + (x + Math.cos(a) * rr).toFixed(1) + ' ' + (y + Math.sin(a) * rr).toFixed(1); }
    return `<path d="${d}Z" fill="${fill}" opacity="${op}" ${line ? `stroke="#2b2b2b" stroke-width="${line}" stroke-linejoin="round"` : ''}/>`;
  }
  const curtains = (c, starry) => () => {
    const side = (x0, dir) => `<path d="M${x0} 40 H${x0 + dir * 66} Q${x0 + dir * 40} 120 ${x0 + dir * 62} 214 H${x0} Z" fill="${c}" ${I}/>` +
      (starry ? star(x0 + dir * 28, 90, 9, '#ffd166', 2.5) + star(x0 + dir * 22, 160, 8, '#ffd166', 2.5) : `<path d="M${x0 + dir * 22} 44 Q${x0 + dir * 14} 130 ${x0 + dir * 22} 210" fill="none" stroke="#fff" stroke-width="5" opacity="0.5"/>`);
    return `<rect x="290" y="30" width="220" height="12" rx="6" fill="#8d5524" ${I3}/>` + side(296, 1) + side(504, -1);
  };
  const bed = (c) => () =>
    `<rect x="26" y="236" width="34" height="170" rx="12" fill="#c68b59" ${I}/><rect x="40" y="396" width="14" height="22" fill="#8d5524" ${I3}/><rect x="244" y="396" width="14" height="22" fill="#8d5524" ${I3}/>` +
    `<rect x="40" y="330" width="226" height="70" rx="16" fill="#fff" ${I}/><ellipse cx="96" cy="326" rx="40" ry="20" fill="#fff" ${I}/>` +
    `<path d="M120 314 H250 Q270 314 270 340 V398 H120 Z" fill="${c}" ${I}/><path d="M140 330 H250" stroke="#fff" stroke-width="6" opacity="0.6" stroke-linecap="round"/>` +
    star(190, 365, 12, '#fff', 0, 0.7);
  const rug = (kind) => () => {
    if (kind === 'round') return `<ellipse cx="400" cy="450" rx="170" ry="34" fill="#ef476f" ${I}/><ellipse cx="400" cy="450" rx="120" ry="22" fill="#ffd166" ${I3}/><ellipse cx="400" cy="450" rx="60" ry="10" fill="#ef476f" ${I3}/>`;
    if (kind === 'stripes') return `<rect x="240" y="418" width="320" height="64" rx="20" fill="#4cc9f0" ${I}/>` + [270, 330, 390, 450, 510].map(x => `<rect x="${x}" y="420" width="24" height="60" fill="#fff" opacity="0.7"/>`).join('') + `<rect x="240" y="418" width="320" height="64" rx="20" fill="none" ${I}/>`;
    return `<ellipse cx="400" cy="450" rx="170" ry="34" fill="#9b5de5" ${I}/><ellipse cx="400" cy="450" rx="135" ry="26" fill="#06d6a0" ${I3}/><ellipse cx="400" cy="450" rx="100" ry="18" fill="#ffd166" ${I3}/><ellipse cx="400" cy="450" rx="60" ry="10" fill="#ff5fa2" ${I3}/>`;   // rainbow
  };
  const lamp = (c) => () =>
    `<ellipse cx="736" cy="410" rx="34" ry="10" fill="#8d5524" ${I}/><rect x="731" y="200" width="10" height="210" fill="#8d99ae" ${I3}/>` +
    `<path d="M696 210 L708 140 H764 L776 210 Z" fill="${c}" ${I}/><path d="M712 160 H760" stroke="#fff" stroke-width="5" opacity="0.6" stroke-linecap="round"/>` +
    `<path d="M700 214 L680 300 H792 L772 214 Z" fill="#fff6c2" opacity="0.35"/>`;
  const plant = (kind) => () => {
    const pot = `<path d="M282 350 H348 L340 410 H290 Z" fill="#e07a5f" ${I}/><rect x="276" y="340" width="78" height="16" rx="6" fill="#e07a5f" ${I}/>`;
    if (kind === 'cactus') return `<rect x="298" y="240" width="34" height="104" rx="17" fill="#6cc04a" ${I}/><path d="M298 296 H284 Q276 296 276 286 V264 Q276 256 284 256 Q290 256 290 264 V280 H298" fill="#6cc04a" ${I}/><path d="M332 284 H344 Q352 284 352 274 V256 Q352 248 345 248 Q338 248 338 256 V270 H332" fill="#6cc04a" ${I}/>` + star(315, 236, 10, '#ff8fab', 3) + pot;
    if (kind === 'flower') return `<path d="M315 340 V270 M315 300 Q296 290 292 276 Q308 278 315 296 M315 316 Q334 306 340 292 Q322 294 315 312" fill="#6cc04a" ${I3}/>` +
      [[315, 250], [295, 262], [335, 262], [302, 240], [328, 240]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="12" fill="#ff8fab" ${I3}/>`).join('') + `<circle cx="315" cy="252" r="9" fill="#ffd166" ${I3}/>` + pot;
    return `<path d="M315 344 Q300 280 262 250 Q300 252 315 300 Q322 240 312 200 Q340 240 320 300 Q340 262 372 250 Q334 290 318 344 Z" fill="#2fa35a" ${I}/>` + pot;   // big leaves
  };
  const frame = (kind) => () => {
    let pic = '';
    if (kind === 'hills') pic = `<rect x="574" y="84" width="102" height="82" fill="#9fe0ff"/><path d="M574 166 L604 124 L626 146 L650 116 L676 150 V166 Z" fill="#6cc04a" ${I3}/><circle cx="600" cy="104" r="9" fill="#fff"/>`;
    else if (kind === 'heart') pic = `<rect x="574" y="84" width="102" height="82" fill="#ffd6ec"/><path d="M625 156 C596 136 590 120 598 108 C606 98 618 100 625 112 C632 100 644 98 652 108 C660 120 654 136 625 156 Z" fill="#ef476f" ${I3}/>`;
    else {   // your newest sticker!
      const st = CTX.sticker && Arcade.stickers && Arcade.stickers.list.find(s => s.id === CTX.sticker);   // (the owner's newest sticker)
      pic = `<rect x="574" y="84" width="102" height="82" fill="#fff8e6"/>` + (st ? `<g transform="translate(590 84) scale(0.8)">${Arcade.stickers.svg(st, false)}</g>` : star(625, 125, 28, '#ffd166', 3));
    }
    return `<rect x="562" y="72" width="126" height="106" rx="8" fill="${kind === 'sticker' ? '#ffd166' : '#c68b59'}" ${I}/>` + pic + `<rect x="574" y="84" width="102" height="82" fill="none" ${I3}/>`;
  };
  // the trophy shelf shows (up to 5 of) your real trophies
  const shelf = (c) => () => {
    const n = Math.min(5, CTX.trophies || 0);
    let s = `<rect x="64" y="150" width="190" height="16" rx="5" fill="${c}" ${I}/><path d="M84 166 L96 186 M234 166 L222 186" ${I}/>`;
    for (let i = 0; i < n; i++) {
      const x = 86 + i * 36;
      s += `<path d="M${x} 112 H${x + 26} V124 A13 13 0 0 1 ${x} 124 Z" fill="#ffc93c" ${I3}/><rect x="${x + 9}" y="136" width="8" height="8" fill="#ffc93c" ${I3}/><rect x="${x + 3}" y="143" width="20" height="7" rx="2" fill="#8d5524" ${I3}/>`;
    }
    return s;
  };
  const garland = (kind) => () => {
    const pts = []; for (let i = 0; i <= 12; i++) { const x = 40 + i * 60; pts.push([x, 12 + Math.sin(Math.PI * i / 12) * 34]); }
    let s = `<path d="M${pts.map(p => p.join(' ')).join(' L')}" fill="none" stroke="#2b2b2b" stroke-width="3"/>`;
    const cols = ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0', '#9b5de5'];
    pts.slice(0, 12).forEach(([x, y], i) => {
      const [x2, y2] = pts[i + 1], mx = (x + x2) / 2, my = (y + y2) / 2;
      if (kind === 'flags') s += `<path d="M${x + 6} ${y + 1} L${x2 - 6} ${y2 - 1} L${mx} ${my + 34} Z" fill="${cols[i % 5]}" ${I3}/>`;
      else if (kind === 'lights') s += `<rect x="${mx - 5}" y="${my}" width="10" height="7" fill="#555" ${I3}/><ellipse cx="${mx}" cy="${my + 18}" rx="9" ry="13" fill="${cols[i % 5]}" ${I3}/><ellipse cx="${mx - 3}" cy="${my + 14}" rx="3" ry="4" fill="#fff" opacity="0.7"/>`;
      else s += `<path d="M${mx} ${my} V${my + 14}" stroke="#2b2b2b" stroke-width="2"/>` + star(mx, my + 26, 13, cols[i % 5], 3);
    });
    return s;
  };
  const pet = (kind) => () => {
    const cushion = (c) => `<ellipse cx="545" cy="420" rx="62" ry="22" fill="${c}" ${I}/><ellipse cx="545" cy="412" rx="46" ry="13" fill="#fff" opacity="0.4"/>`;
    const eyes = (x, y) => `<circle cx="${x - 9}" cy="${y}" r="4" fill="#2b2b2b"/><circle cx="${x + 9}" cy="${y}" r="4" fill="#2b2b2b"/><circle cx="${x - 7.5}" cy="${y - 1.5}" r="1.5" fill="#fff"/><circle cx="${x + 10.5}" cy="${y - 1.5}" r="1.5" fill="#fff"/>`;
    if (kind === 'fish') return `<rect x="500" y="404" width="90" height="16" rx="5" fill="#8d5524" ${I3}/><path d="M512 404 Q500 340 545 330 Q590 340 578 404 Z" fill="#bde9ff" opacity="0.8" ${I}/><path d="M514 360 H576" stroke="#4cc9f0" stroke-width="4"/>` +
      `<path d="M530 378 C536 366 556 366 562 378 C556 390 536 390 530 378 Z M530 378 L520 370 L520 386 Z" fill="#ff8c42" ${I3}/><circle cx="552" cy="376" r="2.5" fill="#2b2b2b"/>`;
    if (kind === 'kitty') return cushion('#ff8fab') + `<path d="M520 404 Q518 372 545 370 Q572 372 570 404 Z" fill="#ffb347" ${I}/><path d="M524 372 L528 352 L540 366 M566 372 L562 352 L550 366" fill="#ffb347" ${I3}/>` + eyes(545, 386) + `<path d="M570 400 Q592 396 590 380" fill="none" ${I}/>`;
    return cushion('#4cc9f0') + `<path d="M518 404 Q516 370 545 368 Q574 370 572 404 Z" fill="#e0b984" ${I}/><path d="M520 374 Q506 380 510 398 Q520 396 524 382 M570 374 Q584 380 580 398 Q570 396 566 382" fill="#8d5524" ${I3}/>` + eyes(545, 384) + `<ellipse cx="545" cy="394" rx="5" ry="4" fill="#2b2b2b"/>`;   // puppy
  };
  const toy = (kind) => () => {
    if (kind === 'ball') return `<circle cx="655" cy="430" r="30" fill="#ef476f" ${I}/><path d="M627 422 Q655 440 683 422" fill="none" stroke="#fff" stroke-width="8"/><path d="M627 422 Q655 440 683 422" fill="none" ${I3}/>`;
    if (kind === 'blocks') return `<rect x="616" y="414" width="36" height="36" rx="5" fill="#4cc9f0" ${I}/><rect x="654" y="414" width="36" height="36" rx="5" fill="#ffd166" ${I}/><rect x="634" y="376" width="36" height="36" rx="5" fill="#06d6a0" ${I}/>` +
      `<text x="634" y="441" font-size="22" font-weight="900" text-anchor="middle" fill="#2b2b2b" font-family="Arial Black, sans-serif">A</text><text x="672" y="441" font-size="22" font-weight="900" text-anchor="middle" fill="#2b2b2b" font-family="Arial Black, sans-serif">B</text>`;
    return `<rect x="626" y="390" width="58" height="52" rx="10" fill="#8d99ae" ${I}/><rect x="634" y="350" width="42" height="36" rx="8" fill="#c9d6df" ${I}/><circle cx="646" cy="366" r="5" fill="#06d6a0"/><circle cx="664" cy="366" r="5" fill="#06d6a0"/>` +
      `<path d="M655 350 V336" ${I3}/><circle cx="655" cy="333" r="5" fill="#ef476f" ${I3}/><rect x="640" y="404" width="30" height="16" rx="4" fill="#ffd166" ${I3}/><rect x="630" y="440" width="14" height="10" fill="#555" ${I3}/><rect x="666" y="440" width="14" height="10" fill="#555" ${I3}/>`;   // robot
  };

  const SPOTS = [
    { id: 'wall', box: [0, 0, 800, 330], swatch: true, items: [
      { id: 'wall-cream', price: 0, draw: wallPaint('#fff1d0') }, { id: 'wall-pink', price: 1, draw: wallPaint('#ffc8dd') },
      { id: 'wall-sky', price: 1, draw: wallPaint('#bde0fe') }, { id: 'wall-mint', price: 1, draw: wallPaint('#b9fbc0') },
      { id: 'wall-stripes', price: 2, draw: wallPaint('#ffd166', 'stripes') }, { id: 'wall-dots', price: 2, draw: wallPaint('#c77dff', 'dots') },
      { id: 'wall-stars', price: 3, draw: wallPaint('#3d348b', 'stars') }] },
    { id: 'floor', box: [0, 330, 800, 170], swatch: true, items: [
      { id: 'floor-wood', price: 0, draw: floorPaint('#d9a066', 'wood') }, { id: 'floor-check', price: 1, draw: floorPaint('#ef476f', 'check') },
      { id: 'floor-carpet', price: 1, draw: floorPaint('#8ecae6', 'carpet') }, { id: 'floor-grass', price: 2, draw: floorPaint('#7bd389', 'carpet') }] },
    { id: 'bed', box: [20, 230, 260, 200], items: [
      { id: 'bed-red', price: 2, draw: bed('#ef476f') }, { id: 'bed-blue', price: 2, draw: bed('#4cc9f0') }, { id: 'bed-purple', price: 3, draw: bed('#9b5de5') }] },
    { id: 'rug', box: [225, 410, 350, 80], items: [
      { id: 'rug-round', price: 1, draw: rug('round') }, { id: 'rug-stripes', price: 1, draw: rug('stripes') }, { id: 'rug-rainbow', price: 2, draw: rug('rainbow') }] },
    { id: 'curtains', box: [285, 25, 230, 195], items: [
      { id: 'curtains-pink', price: 1, draw: curtains('#ff8fab') }, { id: 'curtains-green', price: 1, draw: curtains('#06d6a0') }, { id: 'curtains-stars', price: 2, draw: curtains('#3d348b', true) }] },
    { id: 'lamp', box: [670, 130, 125, 290], items: [
      { id: 'lamp-yellow', price: 1, draw: lamp('#ffd166') }, { id: 'lamp-pink', price: 1, draw: lamp('#ff8fab') }, { id: 'lamp-green', price: 1, draw: lamp('#06d6a0') }] },
    { id: 'plant', box: [255, 195, 125, 220], items: [
      { id: 'plant-cactus', price: 1, draw: plant('cactus') }, { id: 'plant-flower', price: 1, draw: plant('flower') }, { id: 'plant-leaf', price: 2, draw: plant('leaf') }] },
    { id: 'frame', box: [555, 65, 140, 120], items: [
      { id: 'frame-hills', price: 1, draw: frame('hills') }, { id: 'frame-heart', price: 1, draw: frame('heart') }, { id: 'frame-sticker', price: 2, draw: frame('sticker') }] },
    { id: 'shelf', box: [55, 100, 210, 92], items: [
      { id: 'shelf-wood', price: 2, draw: shelf('#c68b59') }, { id: 'shelf-white', price: 2, draw: shelf('#ffffff') }] },
    { id: 'garland', box: [30, 0, 740, 80], items: [
      { id: 'garland-flags', price: 1, draw: garland('flags') }, { id: 'garland-lights', price: 2, draw: garland('lights') }, { id: 'garland-stars', price: 2, draw: garland('stars') }] },
    { id: 'pet', box: [478, 325, 134, 125], items: [
      { id: 'pet-fish', price: 2, draw: pet('fish') }, { id: 'pet-kitty', price: 3, draw: pet('kitty') }, { id: 'pet-puppy', price: 3, draw: pet('puppy') }] },
    { id: 'toy', box: [608, 325, 92, 130], items: [
      { id: 'toy-ball', price: 1, draw: toy('ball') }, { id: 'toy-blocks', price: 1, draw: toy('blocks') }, { id: 'toy-robot', price: 2, draw: toy('robot') }] },
  ];
  // (Nov 26) a plush toy you won in Claw Catch can sit in the toy spot (instead of the ball / blocks / robot). These
  // aren't bought: every toy you've won in the claw machines (claw/prizes.js) is yours to put there, free.
  const CP = window.ClawPrizes;
  const CLAW_PIC = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><rect x="14" y="6" width="72" height="88" rx="12" fill="#ff8fab" ${I}/><rect x="22" y="18" width="56" height="50" rx="4" fill="#fff0f6" ${I}/><path d="M50 18 V32 M42 40 L38 48 M58 40 L62 48 M43 34 H57" ${I3}/><rect x="24" y="76" width="22" height="10" rx="3" fill="#2b2b2b"/><circle cx="68" cy="81" r="7" fill="#ef476f" ${I3}/></svg>`;
  const plush = (id) => () => `<svg x="597" y="350" width="114" height="114" viewBox="0 0 100 100">${CP.byId(id).art}</svg>`;
  const hasPrize = (id) => !!(CP && CP.won(Arcade.store.load())[id]);
  if (CP) SPOTS.find(sp => sp.id === 'toy').items.push(...CP.LIST.map(p => ({ id: 'prize-' + p.id, price: 0, prize: p.id, draw: plush(p.id) })));


  // ---------------------------------------------------------------
  // THE GARDEN (the grass starts at y = 330, like the bedroom floor)
  // ---------------------------------------------------------------
  // a fluffy cloud around (x, y), s = size
  const cloud = (x, y, s, c = '#fff') => `<path transform="translate(${x} ${y}) scale(${s})" d="M-60 20 C-82 20 -82 -8 -52 -8 C-52 -40 -6 -46 4 -20 C20 -40 60 -30 56 -2 C84 -2 84 20 60 20 Z" fill="${c}" ${I3}/>`;
  const sky = (kind) => () => {
    const H = FLOOR_Y + 10;
    if (kind === 'night') {
      let s = `<rect x="0" y="0" width="800" height="${H}" fill="#2a1e66"/>`;
      [[60, 60], [170, 120], [250, 40], [420, 90], [520, 30], [560, 150], [120, 220], [330, 200], [470, 240], [760, 200]].forEach(([x, y], i) => { s += star(x, y, i % 3 ? 7 : 11, '#ffd166', 2.5); });
      return s + `<path d="M690 36 A50 50 0 1 0 740 116 A40 40 0 1 1 690 36 Z" fill="#fff3b0" ${I3}/>`;     // a moon (never a sun)
    }
    if (kind === 'sunset') return `<rect x="0" y="0" width="800" height="${H}" fill="#ffc8dd"/><rect x="0" y="150" width="800" height="${H - 150}" fill="#ffd6a5"/><rect x="0" y="250" width="800" height="${H - 250}" fill="#ffb4a2"/>` + cloud(150, 80, 0.8, '#fff0f6') + cloud(600, 120, 1, '#fff0f6');
    if (kind === 'rainbow') return `<rect x="0" y="0" width="800" height="${H}" fill="#bde0fe"/>` +
      ['#ef476f', '#ff8c42', '#ffd166', '#06d6a0', '#4cc9f0', '#9b5de5'].map((c, i) => `<path d="M${130 + i * 22} ${H} A${270 - i * 22} ${250 - i * 22} 0 0 1 ${670 - i * 22} ${H}" fill="none" stroke="${c}" stroke-width="22"/>`).join('') +
      cloud(150, 300, 1.1) + cloud(650, 300, 1.1);
    return `<rect x="0" y="0" width="800" height="${H}" fill="#9fe0ff"/>` + cloud(140, 70, 0.9) + cloud(470, 120, 0.7) + cloud(700, 50, 0.8);   // a blue day
  };
  const ground = (c, kind) => () => {
    let s = `<rect x="0" y="${FLOOR_Y}" width="800" height="${500 - FLOOR_Y}" fill="${c}"/>`;
    for (let y = FLOOR_Y + 30; y < 500; y += 40) for (let x = (y / 40) % 2 ? 30 : 70; x < 800; x += 90) {
      if (kind === 'grass') s += `<path d="M${x - 8} ${y + 8} L${x - 4} ${y - 6} L${x} ${y + 8} L${x + 4} ${y - 8} L${x + 8} ${y + 8}" fill="none" stroke="#2fa35a" stroke-width="3" stroke-linejoin="round"/>`;
      if (kind === 'meadow') s += `<circle cx="${x}" cy="${y}" r="7" fill="${['#ff8fab', '#fff', '#ffd166'][(x + y) % 3]}" stroke="#2b2b2b" stroke-width="2"/><circle cx="${x}" cy="${y}" r="2.5" fill="#ff8c42"/>`;
      if (kind === 'sand') s += `<circle cx="${x}" cy="${y}" r="3" fill="#c68b59" opacity="0.5"/><circle cx="${x + 30}" cy="${y + 12}" r="2" fill="#c68b59" opacity="0.5"/>`;
      if (kind === 'snow') s += `<path d="M${x - 7} ${y} H${x + 7} M${x} ${y - 7} V${y + 7}" stroke="#9fe0ff" stroke-width="3" stroke-linecap="round"/>`;
    }
    return s + `<path d="M0 ${FLOOR_Y} H800" ${I3}/>`;
  };
  const fence = (kind) => () => {
    if (kind === 'hedge') {
      let d = 'M0 345 V285'; for (let x = 0; x < 800; x += 50) d += ` Q${x + 25} 250 ${x + 50} 285`;
      return `<path d="${d} V345 Z" fill="#2fa35a" ${I}/>` + [60, 210, 380, 560, 720].map(x => `<circle cx="${x}" cy="305" r="6" fill="#ff8fab" stroke="#2b2b2b" stroke-width="2"/>`).join('');
    }
    const c = kind === 'wood' ? '#c68b59' : '#fff';
    let s = `<rect x="-10" y="282" width="820" height="12" fill="${c}" ${I3}/><rect x="-10" y="316" width="820" height="12" fill="${c}" ${I3}/>`;
    for (let x = 0; x < 800; x += 50) s += `<path d="M${x + 10} 345 V272 L${x + 25} 256 L${x + 40} 272 V345 Z" fill="${c}" ${I3}/>`;
    return s;
  };
  const tree = (kind) => () => {
    if (kind === 'palm') {
      const leaf = (d) => `<path d="${d}" fill="#2fa35a" ${I}/>`;
      return `<path d="M700 365 Q712 260 676 150" fill="none" stroke="#2b2b2b" stroke-width="34" stroke-linecap="round"/><path d="M700 365 Q712 260 676 150" fill="none" stroke="#c68b59" stroke-width="24" stroke-linecap="round"/>` +
        [190, 230, 270, 310].map(y => `<path d="M${688 + (y - 150) / 12} ${y} h24" stroke="#2b2b2b" stroke-width="3" transform="translate(-14 0)"/>`).join('') +
        leaf('M676 150 Q620 92 568 132 Q626 120 676 150 Z') + leaf('M676 150 Q730 90 786 128 Q724 118 676 150 Z') + leaf('M676 150 Q636 152 600 210 Q650 168 676 150 Z') +
        leaf('M676 150 Q718 156 752 212 Q702 170 676 150 Z') + leaf('M676 150 Q660 92 690 56 Q684 104 676 150 Z') +
        `<circle cx="664" cy="162" r="12" fill="#8d5524" ${I3}/><circle cx="688" cy="166" r="12" fill="#8d5524" ${I3}/>`;
    }
    const crown = kind === 'blossom' ? '#ffafcc' : '#6cc04a';
    let s = `<path d="M660 365 L670 210 H700 L712 365 Z" fill="#a47148" ${I}/>` +
      `<path d="M596 196 C552 176 562 112 616 112 C614 60 690 34 718 78 C764 56 810 108 778 150 C808 192 766 236 724 218 C702 246 640 246 630 218 C598 228 574 208 596 196 Z" fill="${crown}" ${I}/>`;
    const dots = [[628, 150], [672, 98], [724, 120], [756, 176], [690, 190], [650, 200], [716, 160]];
    if (kind === 'blossom') dots.forEach(([x, y]) => { s += [0, 1, 2, 3, 4].map(k => { const a = k * 1.2566; return `<circle cx="${(x + Math.cos(a) * 7).toFixed(1)}" cy="${(y + Math.sin(a) * 7).toFixed(1)}" r="5" fill="#fff"/>`; }).join('') + `<circle cx="${x}" cy="${y}" r="3.5" fill="#ffd166"/>`; });
    else dots.forEach(([x, y]) => { s += `<circle cx="${x}" cy="${y}" r="11" fill="#ef476f" ${I3}/><path d="M${x} ${y - 11} q3 -6 8 -6" fill="none" stroke="#2b2b2b" stroke-width="2.5"/>`; });   // apples
    return s;
  };
  const shed = (kind) => () => {
    if (kind === 'tent') return `<path d="M30 378 L135 172 L240 378 Z" fill="#ff8c42" ${I}/><path d="M90 290 L72 330 M180 290 L198 330" stroke="#fff" stroke-width="8" opacity="0.6"/><path d="M135 236 L98 378 H172 Z" fill="#3a3a4a" ${I}/>` +
      `<path d="M135 172 V138" ${I3}/><path d="M137 140 L166 150 L137 160 Z" fill="#06d6a0" ${I3}/>`;
    if (kind === 'doghouse') return `<path d="M52 378 V268 L135 196 L218 268 V378 Z" fill="#c68b59" ${I}/><path d="M38 272 L135 186 L232 272" fill="none" stroke="#ef476f" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/><path d="M38 272 L135 186 L232 272" fill="none" ${I3}/>` +
      `<path d="M104 378 V326 A31 31 0 0 1 166 326 V378 Z" fill="#3a3a4a" ${I}/><ellipse cx="200" cy="384" rx="22" ry="8" fill="#4cc9f0" ${I3}/><path d="M118 252 h34" stroke="#fff" stroke-width="10" stroke-linecap="round"/><path d="M118 252 h34" ${I3}/>`;
    // a playhouse with a door and a window
    return `<rect x="44" y="246" width="182" height="132" fill="#ffd166" ${I}/><path d="M28 254 L135 162 L242 254 Z" fill="#ef476f" ${I}/>` +
      `<path d="M112 378 V318 A23 23 0 0 1 158 318 V378 Z" fill="#4cc9f0" ${I}/><circle cx="150" cy="346" r="4" fill="#2b2b2b"/>` +
      `<rect x="60" y="270" width="38" height="38" rx="4" fill="#9fe0ff" ${I3}/><path d="M79 270 V308 M60 289 H98" ${I3}/><rect x="168" y="270" width="38" height="38" rx="4" fill="#9fe0ff" ${I3}/><path d="M187 270 V308 M168 289 H206" ${I3}/>` +
      `<rect x="56" y="308" width="46" height="12" rx="4" fill="#06d6a0" ${I3}/><circle cx="66" cy="302" r="6" fill="#ff8fab" stroke="#2b2b2b" stroke-width="2"/><circle cx="86" cy="302" r="6" fill="#fff" stroke="#2b2b2b" stroke-width="2"/>`;
  };
  // a thick colored pole with an outline
  const pole = (d, c, w = 12) => `<path d="${d}" fill="none" stroke="#2b2b2b" stroke-width="${w + 7}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const play = (kind) => () => {
    if (kind === 'slide') return pole('M272 392 L292 220 M312 392 L330 220', '#4cc9f0', 9) +
      [250, 285, 320, 355].map(y => { const k = (392 - y) / 172; return `<path d="M${(272 + k * 20).toFixed(1)} ${y} H${(312 + k * 18).toFixed(1)}" stroke="#2b2b2b" stroke-width="5"/>`; }).join('') +
      `<rect x="280" y="208" width="64" height="16" rx="5" fill="#ef476f" ${I3}/>` +
      `<path d="M336 210 Q388 226 424 336 Q436 370 462 376 V394 Q420 392 404 352 Q372 252 336 236 Z" fill="#ffd166" ${I}/>`;
    if (kind === 'trampoline') return [270, 318, 392, 440].map(x => pole(`M${x} 340 L${x + (x < 355 ? -6 : 6)} 392`, '#8d99ae', 8)).join('') +
      `<ellipse cx="355" cy="334" rx="98" ry="28" fill="#4cc9f0" ${I}/><ellipse cx="355" cy="332" rx="76" ry="19" fill="#3a3a4a" ${I3}/>`;
    // a swing
    return pole('M262 394 L300 194 L338 394', '#06d6a0', 10) + pole('M372 394 L410 194 L448 394', '#06d6a0', 10) +
      `<rect x="288" y="184" width="134" height="18" rx="6" fill="#ef476f" ${I3}/>` +
      `<path d="M334 202 V334 M376 202 V334" stroke="#2b2b2b" stroke-width="4" stroke-dasharray="7 4"/><rect x="320" y="330" width="70" height="16" rx="6" fill="#ffd166" ${I3}/>`;
  };
  const water = (kind) => () => {
    if (kind === 'sandbox') return `<path d="M50 418 H290 L304 476 H36 Z" fill="#c68b59" ${I}/><path d="M64 428 H276 L286 466 H54 Z" fill="#f4d58d" ${I3}/>` +
      `<path d="M200 430 L206 460 H236 L242 430 Z" fill="#ef476f" ${I3}/><path d="M206 430 Q221 412 236 430" fill="none" ${I3}/><path d="M100 452 L140 432" ${I} stroke-width="6"/><path d="M140 432 L156 420 L162 432 L148 442 Z" fill="#4cc9f0" ${I3}/>`;
    if (kind === 'fountain') return `<ellipse cx="170" cy="452" rx="120" ry="30" fill="#4cc9f0" ${I}/><rect x="158" y="380" width="24" height="70" rx="6" fill="#c9d6df" ${I3}/>` +
      `<path d="M120 384 H220 Q214 410 170 410 Q126 410 120 384 Z" fill="#c9d6df" ${I}/><path d="M170 380 Q140 340 120 384 M170 380 Q200 340 220 384 M170 380 V350" fill="none" stroke="#9fe0ff" stroke-width="6" stroke-linecap="round"/>` +
      `<path d="M110 452 Q130 444 150 452 M190 458 Q210 450 230 458" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`;
    // a pond with a duck and a lily pad
    return `<ellipse cx="170" cy="448" rx="132" ry="38" fill="#4cc9f0" ${I}/><path d="M80 452 Q100 444 120 452 M220 462 Q240 454 260 462" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>` +
      `<path d="M100 432 A18 9 0 1 1 118 436 L104 434 Z" fill="#6cc04a" ${I3}/>` +
      `<path d="M178 446 Q176 424 202 424 Q214 404 232 414 Q240 420 236 430 L250 432 L236 438 Q236 452 214 454 Q186 456 178 446 Z" fill="#ffd166" ${I3}/><circle cx="226" cy="420" r="3" fill="#2b2b2b"/>`;
  };
  const flowers = (kind) => () => {
    let s = `<ellipse cx="686" cy="464" rx="104" ry="20" fill="#8d5524" ${I}/>`;
    const xs = [610, 650, 690, 730, 766], cols = ['#ef476f', '#ff8fab', '#ffd166', '#9b5de5', '#ff8c42'];
    xs.forEach((x, i) => {
      const y = 418 - (i % 2) * 18;
      if (kind === 'mushrooms') {
        s += `<path d="M${x - 8} 462 V${y + 8} H${x + 8} V462 Z" fill="#fff8e6" ${I3}/><path d="M${x - 22} ${y + 10} Q${x - 22} ${y - 18} ${x} ${y - 18} Q${x + 22} ${y - 18} ${x + 22} ${y + 10} Z" fill="#ef476f" ${I3}/>` +
          `<circle cx="${x - 8}" cy="${y - 4}" r="4" fill="#fff"/><circle cx="${x + 9}" cy="${y - 2}" r="3" fill="#fff"/>`;
        return;
      }
      s += `<path d="M${x} 462 V${y}" stroke="#2fa35a" stroke-width="5"/><path d="M${x} 446 Q${x - 16} 440 ${x - 18} 428 Q${x - 4} 432 ${x} 444" fill="#6cc04a" ${I3} stroke-width="2.5"/>`;
      if (kind === 'daisies') s += [0, 1, 2, 3, 4, 5].map(k => { const a = k * 1.047; return `<ellipse cx="${(x + Math.cos(a) * 11).toFixed(1)}" cy="${(y + Math.sin(a) * 11).toFixed(1)}" rx="7" ry="5" transform="rotate(${k * 60} ${(x + Math.cos(a) * 11).toFixed(1)} ${(y + Math.sin(a) * 11).toFixed(1)})" fill="#fff" stroke="#2b2b2b" stroke-width="2"/>`; }).join('') + `<circle cx="${x}" cy="${y}" r="7" fill="#ffd166" stroke="#2b2b2b" stroke-width="2.5"/>`;
      else s += `<path d="M${x - 13} ${y} C${x - 15} ${y - 24} ${x - 4} ${y - 22} ${x} ${y - 13} C${x + 4} ${y - 22} ${x + 15} ${y - 24} ${x + 13} ${y} Q${x} ${y + 12} ${x - 13} ${y} Z" fill="${cols[i]}" ${I3}/>`;   // tulips
    });
    return s;
  };
  const eyes2 = (x, y, gap = 9) => `<circle cx="${x - gap}" cy="${y}" r="4" fill="#2b2b2b"/><circle cx="${x + gap}" cy="${y}" r="4" fill="#2b2b2b"/><circle cx="${x - gap + 1.5}" cy="${y - 1.5}" r="1.5" fill="#fff"/><circle cx="${x + gap + 1.5}" cy="${y - 1.5}" r="1.5" fill="#fff"/>`;
  const gpet = (kind) => () => {
    const shadow = `<ellipse cx="370" cy="474" rx="56" ry="9" fill="#000" opacity="0.15"/>`;
    if (kind === 'chick') return shadow + `<path d="M356 470 v-10 M382 470 v-10" ${I3} stroke="#ff8c42"/><circle cx="370" cy="438" r="30" fill="#ffd166" ${I}/><path d="M346 440 Q336 452 350 456" fill="#ffd166" ${I3}/>` +
      eyes2(370, 430, 10) + `<path d="M364 440 L376 440 L370 450 Z" fill="#ff8c42" ${I3} stroke-width="2.5"/><path d="M364 408 Q370 396 376 408" fill="none" ${I3}/>`;
    if (kind === 'tortoise') return shadow + `<path d="M330 470 v-10 M352 470 v-8 M392 470 v-8 M410 470 v-10" ${I} stroke="#6cc04a" stroke-width="12"/><path d="M330 470 v-10 M352 470 v-8 M392 470 v-8 M410 470 v-10" stroke="#6cc04a" stroke-width="7" stroke-linecap="round"/>` +
      `<circle cx="428" cy="440" r="16" fill="#6cc04a" ${I}/><circle cx="433" cy="436" r="3.5" fill="#2b2b2b"/><path d="M432 446 q5 3 9 -1" fill="none" stroke="#2b2b2b" stroke-width="2.5"/>` +
      `<path d="M318 462 Q318 412 368 410 Q418 412 418 462 Z" fill="#c68b59" ${I}/><path d="M346 462 L352 430 L384 430 L390 462 M352 430 L340 418 M384 430 L398 418" fill="none" ${I3}/>`;
    // a bunny
    return shadow + `<ellipse cx="386" cy="384" rx="9" ry="26" fill="#fff" ${I3} transform="rotate(-10 386 384)"/><ellipse cx="404" cy="384" rx="9" ry="26" fill="#fff" ${I3} transform="rotate(12 404 384)"/>` +
      `<ellipse cx="386" cy="386" rx="4" ry="16" fill="#ff8fab" transform="rotate(-10 386 386)"/><ellipse cx="404" cy="386" rx="4" ry="16" fill="#ff8fab" transform="rotate(12 404 386)"/>` +
      `<ellipse cx="362" cy="448" rx="38" ry="26" fill="#fff" ${I}/><circle cx="326" cy="440" r="9" fill="#fff" ${I3}/><circle cx="396" cy="426" r="22" fill="#fff" ${I}/>` + eyes2(396, 422, 8) + `<ellipse cx="396" cy="432" rx="4" ry="3" fill="#ff8fab"/>`;
  };
  const flyer = (kind) => () => {
    if (kind === 'balloon') return `<path d="M170 30 C214 30 230 62 220 92 C214 108 196 120 190 126 H150 C144 120 126 108 120 92 C110 62 126 30 170 30 Z" fill="#ef476f" ${I}/>` +
      `<path d="M158 31 Q144 80 156 126 M182 31 Q196 80 184 126" fill="none" stroke="#ffd166" stroke-width="8"/><path d="M170 30 C214 30 230 62 220 92 C214 108 196 120 190 126 H150 C144 120 126 108 120 92 C110 62 126 30 170 30 Z" fill="none" ${I}/>` +
      `<path d="M152 126 L156 144 M188 126 L184 144" ${I3}/><rect x="150" y="142" width="40" height="24" rx="4" fill="#c68b59" ${I}/>`;
    if (kind === 'butterflies') {
      const fly = (x, y, c, r) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 0 C-10 -26 -36 -22 -30 -2 C-36 14 -12 18 0 4 Z M0 0 C10 -26 36 -22 30 -2 C36 14 12 18 0 4 Z" fill="${c}" ${I3}/><path d="M0 -8 V10" ${I}/><path d="M0 -8 L-6 -18 M0 -8 L6 -18" ${I3} stroke-width="2.5"/></g>`;
      return fly(120, 70, '#c77dff', -12) + fly(230, 120, '#ffd166', 10);
    }
    // a kite with a bow tail
    return `<path d="M150 22 L196 70 L150 128 L104 70 Z" fill="#4cc9f0" ${I}/><path d="M150 22 V128 M104 70 H196" stroke="#2b2b2b" stroke-width="3"/><path d="M150 22 L196 70 H150 Z M104 70 L150 128 V70 Z" fill="#ff8fab" ${I3}/>` +
      `<path d="M150 128 Q170 146 160 162 Q150 178 176 190" fill="none" ${I3}/><path d="M156 150 l14 -6 l-2 14 Z M162 176 l14 -4 l-4 14 Z" fill="#ffd166" ${I3} stroke-width="2.5"/>`;
  };

  const GARDEN = [
    { id: 'g-sky', box: [0, 0, 800, 330], swatch: true, items: [
      { id: 'sky-day', price: 0, draw: sky('day') }, { id: 'sky-sunset', price: 1, draw: sky('sunset') },
      { id: 'sky-night', price: 2, draw: sky('night') }, { id: 'sky-rainbow', price: 3, draw: sky('rainbow') }] },
    { id: 'g-ground', box: [0, 330, 800, 170], swatch: true, items: [
      { id: 'ground-grass', price: 0, draw: ground('#7bd389', 'grass') }, { id: 'ground-meadow', price: 1, draw: ground('#7bd389', 'meadow') },
      { id: 'ground-sand', price: 1, draw: ground('#f4d58d', 'sand') }, { id: 'ground-snow', price: 2, draw: ground('#f8fbff', 'snow') }] },
    { id: 'g-fence', box: [0, 245, 800, 105], tb: [0, 220, 140, 140], items: [
      { id: 'fence-white', price: 1, draw: fence('white') }, { id: 'fence-wood', price: 1, draw: fence('wood') }, { id: 'fence-hedge', price: 2, draw: fence('hedge') }] },
    { id: 'g-tree', box: [560, 40, 230, 330], items: [
      { id: 'tree-apple', price: 2, draw: tree('apple') }, { id: 'tree-blossom', price: 2, draw: tree('blossom') }, { id: 'tree-palm', price: 2, draw: tree('palm') }] },
    { id: 'g-house', box: [24, 140, 222, 245], items: [
      { id: 'shed-playhouse', price: 3, draw: shed('playhouse') }, { id: 'shed-tent', price: 2, draw: shed('tent') }, { id: 'shed-doghouse', price: 2, draw: shed('doghouse') }] },
    { id: 'g-play', box: [252, 180, 214, 220], items: [
      { id: 'play-swing', price: 2, draw: play('swing') }, { id: 'play-slide', price: 2, draw: play('slide') }, { id: 'play-trampoline', price: 2, draw: play('trampoline') }] },
    { id: 'g-water', box: [32, 395, 280, 92], items: [
      { id: 'water-pond', price: 2, draw: water('pond') }, { id: 'water-fountain', price: 2, draw: water('fountain') }, { id: 'water-sandbox', price: 1, draw: water('sandbox') }] },
    { id: 'g-flowers', box: [578, 376, 216, 112], items: [
      { id: 'flowers-tulips', price: 1, draw: flowers('tulips') }, { id: 'flowers-daisies', price: 1, draw: flowers('daisies') }, { id: 'flowers-mushrooms', price: 2, draw: flowers('mushrooms') }] },
    { id: 'g-pet', box: [312, 360, 136, 120], items: [
      { id: 'gpet-bunny', price: 3, draw: gpet('bunny') }, { id: 'gpet-chick', price: 2, draw: gpet('chick') }, { id: 'gpet-tortoise', price: 3, draw: gpet('tortoise') }] },
    { id: 'g-flyer', box: [90, 18, 160, 160], items: [
      { id: 'flyer-kite', price: 1, draw: flyer('kite') }, { id: 'flyer-balloon', price: 2, draw: flyer('balloon') }, { id: 'flyer-butterflies', price: 1, draw: flyer('butterflies') }] },
  ];

  // ---------------------------------------------------------------
  // THE GARAGE (the floor starts at y = 330). The car on the stand is the car
  // you drive in Mini RC Racers (a picture rc.js saves); new players get a red one.
  // ---------------------------------------------------------------
  const gwall = (c, kind) => () => {
    let s = `<rect x="0" y="0" width="800" height="${FLOOR_Y}" fill="${c}"/>`;
    if (kind === 'blocks' || kind === 'bricks') {
      const bw = kind === 'bricks' ? 64 : 100, bh = kind === 'bricks' ? 30 : 50;
      for (let y = bh, r = 0; y < FLOOR_Y; y += bh, r++) {
        s += `<path d="M0 ${y} H800" stroke="#2b2b2b" stroke-width="2.5" opacity="0.25"/>`;
        for (let x = (r % 2) * bw / 2; x < 800; x += bw) s += `<path d="M${x} ${y} V${y + bh}" stroke="#2b2b2b" stroke-width="2.5" opacity="0.25"/>`;
      }
    }
    if (kind === 'race') for (let k = 0; k < 20; k++) s += `<rect x="${k * 40}" y="${k % 2 ? 170 : 150}" width="40" height="20" fill="#2b2b2b" opacity="0.8"/>`;
    if (kind === 'stripe') s += `<rect x="0" y="180" width="800" height="22" fill="#fff" opacity="0.7"/><rect x="0" y="210" width="800" height="8" fill="#fff" opacity="0.7"/>`;
    return s + `<rect x="0" y="${FLOOR_Y - 14}" width="800" height="14" fill="#8d99ae" ${I3}/>`;
  };
  const gfloor = (c, kind) => () => {
    let s = `<rect x="0" y="${FLOOR_Y}" width="800" height="${500 - FLOOR_Y}" fill="${c}"/>`;
    if (kind === 'concrete') for (let y = FLOOR_Y + 20; y < 500; y += 30) for (let x = (y % 60) + 10; x < 800; x += 70) s += `<circle cx="${x}" cy="${y}" r="2.5" fill="#2b2b2b" opacity="0.15"/>`;
    if (kind === 'check') for (let y = FLOOR_Y; y < 500; y += 40) for (let x = ((y - FLOOR_Y) / 40) % 2 ? 40 : 0; x < 800; x += 80) s += `<rect x="${x}" y="${y}" width="40" height="40" fill="#2b2b2b" opacity="0.85"/>`;
    if (kind === 'track') s += `<rect x="0" y="${FLOOR_Y + 70}" width="800" height="8" fill="#fff"/>` + [0, 1, 2, 3, 4, 5, 6, 7].map(k => `<rect x="${k * 110 + 20}" y="${FLOOR_Y + 120}" width="60" height="10" rx="5" fill="#ffd166"/>`).join('');
    return s;
  };
  const door = (c, open) => () => {
    let s = `<rect x="270" y="56" width="260" height="${FLOOR_Y - 56}" rx="6" fill="#8d99ae" ${I}/>`;
    if (open) {
      s += `<rect x="286" y="96" width="228" height="${FLOOR_Y - 96}" fill="#9fe0ff" ${I3}/>` + cloud(350, 140, 0.55) +
        `<rect x="286" y="250" width="228" height="${FLOOR_Y - 250}" fill="#7bd389" ${I3}/><path d="M360 ${FLOOR_Y} L390 250 H410 L440 ${FLOOR_Y} Z" fill="#8d99ae" ${I3}/><path d="M400 262 V276 M400 292 V312" stroke="#fff" stroke-width="5"/>` +
        `<rect x="282" y="70" width="236" height="30" rx="6" fill="${c}" ${I3}/>`;     // the door rolled up at the top
    } else {
      s += `<rect x="286" y="72" width="228" height="${FLOOR_Y - 72}" fill="${c}" ${I3}/>`;
      for (let y = 102; y < FLOOR_Y; y += 30) s += `<path d="M286 ${y} H514" stroke="#2b2b2b" stroke-width="3" opacity="0.5"/>`;
      s += `<rect x="380" y="${FLOOR_Y - 34}" width="40" height="12" rx="6" fill="#3a3a4a" ${I3}/>`;
    }
    return s;
  };
  const stand = (kind) => () => {
    if (kind === 'podium') return `<path d="M290 420 L312 392 H488 L510 420 Z" fill="#ffe08a" ${I}/><rect x="290" y="420" width="220" height="62" fill="#ffc93c" ${I}/>` + star(400, 451, 20, '#fff', 3);
    if (kind === 'turntable') return `<ellipse cx="400" cy="446" rx="170" ry="42" fill="#118ab2" ${I}/><ellipse cx="400" cy="440" rx="150" ry="32" fill="#4cc9f0" ${I3}/>` +
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => { const a = Math.PI * 2 * k / 10; return `<circle cx="${(400 + Math.cos(a) * 160).toFixed(1)}" cy="${(446 + Math.sin(a) * 37).toFixed(1)}" r="5" fill="${k % 2 ? '#ffd166' : '#fff'}" stroke="#2b2b2b" stroke-width="2"/>`; }).join('');
    return `<ellipse cx="400" cy="446" rx="160" ry="38" fill="#8d99ae" ${I}/><ellipse cx="400" cy="444" rx="120" ry="26" fill="#c9d6df" ${I3}/>`;     // a plain mat
  };
  // the car: the picture from Mini RC Racers (seen from above, so it's squashed a bit to stand on the floor)
  function car() {
    const pic = CTX.car;
    if (pic && /^data:image\//.test(pic)) return `<ellipse cx="400" cy="454" rx="140" ry="20" fill="#000" opacity="0.2"/><g transform="translate(400 430) scale(2.9 1.5) rotate(90)"><image href="${pic}" x="-60" y="-60" width="120" height="120"/></g>`;
    // (no RC picture yet: a little red car)
    return `<ellipse cx="400" cy="452" rx="110" ry="16" fill="#000" opacity="0.2"/><rect x="298" y="398" width="34" height="18" rx="6" fill="#2b2b2b"/><rect x="468" y="398" width="34" height="18" rx="6" fill="#2b2b2b"/>` +
      `<rect x="298" y="448" width="34" height="18" rx="6" fill="#2b2b2b"/><rect x="468" y="448" width="34" height="18" rx="6" fill="#2b2b2b"/>` +
      `<rect x="288" y="408" width="224" height="50" rx="22" fill="#ef476f" ${I}/><rect x="420" y="414" width="56" height="38" rx="12" fill="#d6f1ff" ${I3}/>` + eyes2(448, 433, 10);
  }
  const rack = (kind) => () => {
    if (kind === 'paint') return `<rect x="30" y="200" width="220" height="14" rx="4" fill="#c68b59" ${I3}/><rect x="30" y="120" width="220" height="14" rx="4" fill="#c68b59" ${I3}/>` +
      ['#ef476f', '#4cc9f0', '#ffd166', '#06d6a0'].map((c, i) => `<rect x="${44 + i * 50}" y="${i % 2 ? 150 : 146}" width="40" height="${i % 2 ? 50 : 54}" rx="5" fill="${c}" ${I3}/><path d="M${44 + i * 50} ${i % 2 ? 160 : 158} h40" stroke="#2b2b2b" stroke-width="3"/>`).join('') +
      `<rect x="50" y="88" width="56" height="32" rx="6" fill="#9b5de5" ${I3}/><rect x="130" y="80" width="40" height="40" rx="6" fill="#ff8c42" ${I3}/>`;
    if (kind === 'helmets') return `<rect x="30" y="200" width="220" height="14" rx="4" fill="#8d99ae" ${I3}/>` +
      ['#ef476f', '#ffd166', '#118ab2'].map((c, i) => { const x = 70 + i * 70; return `<path d="M${x - 30} 200 C${x - 30} 160 ${x - 14} 146 ${x} 146 C${x + 20} 146 ${x + 32} 164 ${x + 32} 192 V200 Z" fill="${c}" ${I3}/><path d="M${x} 158 C${x + 14} 158 ${x + 22} 168 ${x + 24} 182 H${x} Z" fill="#bde0fe" ${I3}/>`; }).join('');
    // a pegboard with tools
    let s = `<rect x="34" y="84" width="212" height="150" rx="8" fill="#e9c46a" ${I}/>`;
    for (let y = 100; y < 230; y += 22) for (let x = 50; x < 240; x += 22) s += `<circle cx="${x}" cy="${y}" r="2.5" fill="#2b2b2b" opacity="0.35"/>`;
    return s + `<path d="M70 110 L70 200" ${I} stroke-width="12"/><path d="M70 110 L70 200" stroke="#8d99ae" stroke-width="6" stroke-linecap="round"/><path d="M56 104 Q70 92 84 104 L78 116 H62 Z" fill="#8d99ae" ${I3}/>` +
      `<rect x="120" y="104" width="14" height="96" rx="5" fill="#c68b59" ${I3}/><rect x="100" y="98" width="54" height="22" rx="5" fill="#8d99ae" ${I3}/>` +
      `<rect x="190" y="104" width="16" height="50" rx="6" fill="#ef476f" ${I3}/><path d="M198 154 V206" ${I} stroke-width="7"/><path d="M198 154 V206" stroke="#c9d6df" stroke-width="3"/>`;
  };
  const pile = (kind) => () => {
    if (kind === 'toolbox') return `<rect x="34" y="400" width="140" height="70" rx="8" fill="#ef476f" ${I}/><path d="M34 424 H174" ${I3}/><path d="M80 400 V384 H128 V400" fill="none" ${I}/><rect x="94" y="416" width="20" height="14" rx="3" fill="#ffd166" ${I3}/>`;
    if (kind === 'cones') return [60, 140].map(x => `<path d="M${x - 30} 470 L${x - 8} 370 H${x + 8} L${x + 30} 470 Z" fill="#ff8c42" ${I}/><path d="M${x - 18} 416 H${x + 18} M${x - 13} 392 H${x + 13}" stroke="#fff" stroke-width="9"/><rect x="${x - 40}" y="464" width="80" height="12" rx="4" fill="#ff8c42" ${I3}/>`).join('');
    // a stack of tires
    return [440, 388, 336].map(y => `<rect x="36" y="${y}" width="130" height="46" rx="20" fill="#3a3a4a" ${I}/><rect x="70" y="${y + 14}" width="62" height="18" rx="9" fill="#8d99ae" ${I3}/>`).join('');
  };
  const poster = (kind) => () => {
    if (kind === 'cup') {
      // your best Grand Prix cup from Mini RC Racers (gold, silver, bronze) - or an empty white one
      const c = { 1: '#ffc93c', 2: '#c9d6df', 3: '#e09f5a' }[CTX.cup] || '#fff';
      return `<rect x="580" y="200" width="180" height="14" rx="4" fill="#c68b59" ${I3}/><path d="M640 92 H700 V130 A30 30 0 0 1 640 130 Z" fill="${c}" ${I}/>` +
        `<path d="M640 102 H620 Q620 136 646 140 M700 102 H720 Q720 136 694 140" fill="none" ${I3}/><rect x="662" y="160" width="16" height="18" fill="${c}" ${I3}/><rect x="642" y="176" width="56" height="24" rx="4" fill="#8d5524" ${I3}/>` + star(670, 118, 13, '#fff', 0, 0.9);
    }
    if (kind === 'race') return `<rect x="578" y="66" width="184" height="138" rx="6" fill="#fff8e6" ${I}/><path d="M590 180 Q670 120 750 180" fill="none" stroke="#8d99ae" stroke-width="16"/>` +
      `<rect x="626" y="114" width="70" height="32" rx="12" fill="#4cc9f0" ${I3}/><circle cx="640" cy="148" r="8" fill="#2b2b2b"/><circle cx="682" cy="148" r="8" fill="#2b2b2b"/>` + star(730, 96, 12, '#ffd166', 2.5) + star(604, 92, 9, '#ef476f', 2.5);
    // a checkered flag banner
    let s = `<path d="M580 66 V214" ${I} stroke-width="7"/><rect x="584" y="70" width="176" height="108" fill="#fff" ${I3}/>`;
    for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) if ((r + k) % 2) s += `<rect x="${584 + k * 29.3}" y="${70 + r * 27}" width="29.3" height="27" fill="#2b2b2b"/>`;
    return s + `<rect x="584" y="70" width="176" height="108" fill="none" ${I3}/>`;
  };
  const lights = (kind) => () => {
    if (kind === 'neon') return `<rect x="250" y="8" width="300" height="30" rx="15" fill="#ff2ec4" opacity="0.25"/><rect x="262" y="14" width="276" height="18" rx="9" fill="#ff8fe0" ${I3}/>`;
    if (kind === 'disco') return `<path d="M400 0 V14" ${I3}/><circle cx="400" cy="38" r="24" fill="#c9d6df" ${I}/><path d="M378 30 H422 M376 44 H424 M392 15 V61 M408 15 V61" stroke="#8d99ae" stroke-width="2.5"/>` +
      star(350, 30, 9, '#ffd166', 2.5) + star(452, 40, 9, '#4cc9f0', 2.5);
    return [330, 470].map(x => `<path d="M${x} 0 V16" ${I3}/><path d="M${x - 24} 38 L${x - 12} 14 H${x + 12} L${x + 24} 38 Z" fill="#06d6a0" ${I3}/><circle cx="${x}" cy="42" r="9" fill="#fff6c2" ${I3}/>`).join('');
  };
  const ride = (kind) => () => {
    if (kind === 'kart') return `<circle cx="634" cy="452" r="22" fill="#2b2b2b"/><circle cx="752" cy="452" r="22" fill="#2b2b2b"/><circle cx="634" cy="452" r="8" fill="#8d99ae"/><circle cx="752" cy="452" r="8" fill="#8d99ae"/>` +
      `<path d="M610 440 L622 408 H700 L716 384 H748 L776 440 Z" fill="#06d6a0" ${I}/><path d="M716 384 L704 360" ${I}/><ellipse cx="702" cy="358" rx="14" ry="6" fill="#2b2b2b"/><rect x="640" y="380" width="30" height="30" rx="8" fill="#ffd166" ${I3}/>`;
    if (kind === 'bike') return `<circle cx="642" cy="420" r="40" fill="none" stroke="#2b2b2b" stroke-width="10"/><circle cx="756" cy="420" r="40" fill="none" stroke="#2b2b2b" stroke-width="10"/><circle cx="642" cy="420" r="6" fill="#8d99ae"/><circle cx="756" cy="420" r="6" fill="#8d99ae"/>` +
      pole('M642 420 L676 360 H730 L756 420 M676 360 L700 420 H642 M730 360 L740 336', '#ef476f', 9) + `<path d="M664 352 H694" ${I} stroke-width="9"/><path d="M726 334 H758" ${I} stroke-width="7"/>`;
    // a scooter
    return `<circle cx="626" cy="456" r="16" fill="#2b2b2b"/><circle cx="738" cy="456" r="16" fill="#2b2b2b"/><rect x="612" y="432" width="128" height="14" rx="7" fill="#9b5de5" ${I3}/>` +
      pole('M736 440 L712 300', '#9b5de5', 9) + `<path d="M690 300 H736" ${I} stroke-width="9"/>`;
  };

  const GARAGE = [
    { id: 'c-wall', box: [0, 0, 800, 330], swatch: true, items: [
      { id: 'gwall-blocks', price: 0, draw: gwall('#c9d6df', 'blocks') }, { id: 'gwall-blue', price: 1, draw: gwall('#8ecae6', 'stripe') },
      { id: 'gwall-bricks', price: 2, draw: gwall('#e07a5f', 'bricks') }, { id: 'gwall-race', price: 2, draw: gwall('#ffd166', 'race') }] },
    { id: 'c-floor', box: [0, 330, 800, 170], swatch: true, items: [
      { id: 'gfloor-concrete', price: 0, draw: gfloor('#b8bec9', 'concrete') }, { id: 'gfloor-check', price: 1, draw: gfloor('#fff', 'check') },
      { id: 'gfloor-track', price: 2, draw: gfloor('#4a4e69', 'track') }] },
    { id: 'c-door', box: [265, 52, 270, 280], items: [
      { id: 'door-white', price: 0, draw: door('#f1f1f1') }, { id: 'door-red', price: 1, draw: door('#ef476f') }, { id: 'door-open', price: 2, draw: door('#f1f1f1', true) }] },
    { id: 'c-stand', box: [225, 380, 350, 110], tb: [225, 300, 350, 220], items: [
      { id: 'stand-mat', price: 0, draw: stand('mat') }, { id: 'stand-turntable', price: 2, draw: stand('turntable') }, { id: 'stand-podium', price: 3, draw: stand('podium') }] },
    { id: 'c-rack', box: [26, 74, 232, 168], items: [
      { id: 'rack-tools', price: 1, draw: rack('tools') }, { id: 'rack-paint', price: 1, draw: rack('paint') }, { id: 'rack-helmets', price: 2, draw: rack('helmets') }] },
    { id: 'c-pile', box: [22, 330, 166, 150], items: [
      { id: 'pile-tires', price: 1, draw: pile('tires') }, { id: 'pile-toolbox', price: 1, draw: pile('toolbox') }, { id: 'pile-cones', price: 1, draw: pile('cones') }] },
    { id: 'c-poster', box: [572, 60, 196, 160], items: [
      { id: 'poster-flag', price: 1, draw: poster('flag') }, { id: 'poster-race', price: 1, draw: poster('race') }, { id: 'poster-cup', price: 2, draw: poster('cup') }] },
    { id: 'c-lights', box: [248, 0, 304, 66], tb: [280, -50, 240, 240], items: [
      { id: 'lights-lamps', price: 1, draw: lights('lamps') }, { id: 'lights-neon', price: 2, draw: lights('neon') }, { id: 'lights-disco', price: 2, draw: lights('disco') }] },
    { id: 'c-ride', box: [592, 290, 196, 190], items: [
      { id: 'ride-scooter', price: 1, draw: ride('scooter') }, { id: 'ride-bike', price: 2, draw: ride('bike') }, { id: 'ride-kart', price: 3, draw: ride('kart') }] },
  ];

  // ---------------------------------------------------------------
  // THE ART ROOM (Nov 12): the pictures from the coloring book hang on the wall.
  // The wall shows the 6 newest pictures in "My pictures" (the coloring book's
  // gallery: the heart-frame button, or "hang it on my wall" when a picture is
  // Done). ColorArt.pageSVG (coloring/render.js) turns each one into SVG.
  // The frames are something you pick (wood to start; gold, rainbow, stars).
  // A friend visiting sees empty frames with a star (pictures don't travel).
  // ---------------------------------------------------------------
  const FRAMES = [[52, 26], [238, 26], [442, 26], [628, 26], [52, 176], [628, 176]];   // top-left corners, 120 x 120
  const frames = (kind) => () => {
    const pics = CTX.pics || [];
    let s = '';
    FRAMES.forEach(([x, y], i) => {
      s += `<path d="M${x + 60} ${y - 14} L${x + 24} ${y + 4} M${x + 60} ${y - 14} L${x + 96} ${y + 4}" stroke="#2b2b2b" stroke-width="3"/><circle cx="${x + 60}" cy="${y - 14}" r="4" fill="#2b2b2b"/>`;   // the string + nail
      if (kind === 'rainbow') ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0'].forEach((c, j) => { s += `<rect x="${x + j * 3}" y="${y + j * 3}" width="${120 - j * 6}" height="${120 - j * 6}" rx="${10 - j * 2}" fill="${c}"${j ? '' : ` ${I}`}/>`; });
      else s += `<rect x="${x}" y="${y}" width="120" height="120" rx="8" fill="${{ wood: '#c68b59', gold: '#ffc93c', stars: '#9b5de5' }[kind]}" ${I}/>`;
      if (kind === 'gold') s += `<rect x="${x + 5}" y="${y + 5}" width="110" height="110" rx="5" fill="none" stroke="#e09f3e" stroke-width="3"/>`;
      // the picture (or, with no picture yet, a soft white page with a star)
      s += `<svg x="${x + 12}" y="${y + 12}" width="96" height="96" viewBox="0 0 400 400"><rect width="400" height="400" fill="#fff"/>` +
        (pics[i] || star(200, 200, 90, '#ffd166', 0, 0.35)) + `</svg><rect x="${x + 12}" y="${y + 12}" width="96" height="96" fill="none" ${I3}/>`;
      if (kind === 'stars') s += star(x + 6, y + 6, 15, '#ffd166', 3) + star(x + 114, y + 114, 15, '#ffd166', 3);
    });
    return s;
  };
  const easel = (kind) => () => {
    if (kind === 'paints') return `<rect x="486" y="400" width="150" height="20" rx="8" fill="#c68b59" ${I}/>` +
      [['#ef476f', 506], ['#ffd166', 546], ['#06d6a0', 586]].map(([c, x]) => `<rect x="${x - 16}" y="362" width="32" height="40" rx="6" fill="#fff" ${I3}/><rect x="${x - 16}" y="362" width="32" height="18" rx="6" fill="${c}" ${I3}/>`).join('') +
      `<path d="M612 398 L648 334" stroke="#8d5524" stroke-width="10" stroke-linecap="round"/><path d="M612 398 L648 334" fill="none" ${I3} stroke-width="2"/><path d="M644 340 L656 318 L662 324 Z" fill="#ef476f" ${I3}/>`;
    if (kind === 'crayons') return ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0', '#9b5de5'].map((c, i) => { const x = 500 + i * 22; return `<path d="M${x} 330 L${x + 8} 312 L${x + 16} 330 Z" fill="${c}" ${I3}/><rect x="${x}" y="330" width="16" height="40" fill="${c}" ${I3}/>`; }).join('') +
      `<rect x="490" y="352" width="128" height="74" rx="8" fill="#ffd166" ${I}/><path d="M512 376 H596" stroke="#ef476f" stroke-width="8" stroke-linecap="round"/>` + star(554, 404, 13, '#fff', 3);
    // an easel with a painting of a heart on it
    return `<path d="M500 440 L540 170 M620 440 L580 170 M560 170 V440" fill="none" stroke="#a0522d" stroke-width="14" stroke-linecap="round"/><path d="M500 440 L540 170 M620 440 L580 170 M560 170 V440" fill="none" ${I3} stroke-width="2.5"/>` +
      `<rect x="488" y="300" width="144" height="14" rx="5" fill="#c68b59" ${I3}/><rect x="494" y="182" width="132" height="118" rx="6" fill="#fff" ${I}/>` +
      `<path d="M560 278 C522 254 516 226 534 214 C546 206 556 214 560 224 C564 214 574 206 586 214 C604 226 598 254 560 278 Z" fill="#ef476f" ${I3}/>`;
  };
  const ART = [
    { id: 'a-wall', box: [0, 0, 800, 330], swatch: true, items: [
      { id: 'awall-white', price: 0, draw: wallPaint('#fffaf0') }, { id: 'awall-peach', price: 1, draw: wallPaint('#ffd6a5') },
      { id: 'awall-sky', price: 1, draw: wallPaint('#caf0f8') }, { id: 'awall-dots', price: 2, draw: wallPaint('#ffafcc', 'dots') }] },
    { id: 'a-floor', box: [0, 330, 800, 170], swatch: true, items: [
      { id: 'afloor-wood', price: 0, draw: floorPaint('#e0b984', 'wood') }, { id: 'afloor-check', price: 1, draw: floorPaint('#9bf6ff', 'check') },
      { id: 'afloor-carpet', price: 1, draw: floorPaint('#caffbf', 'carpet') }] },
    { id: 'a-frame', box: [40, 10, 720, 300], tb: [40, 0, 330, 330], items: [
      { id: 'frame-wood', price: 0, draw: frames('wood') }, { id: 'frame-gold', price: 1, draw: frames('gold') },
      { id: 'frame-rainbow', price: 2, draw: frames('rainbow') }, { id: 'frame-stars', price: 2, draw: frames('stars') }] },
    { id: 'a-easel', box: [484, 168, 180, 280], items: [
      { id: 'easel-heart', price: 1, draw: easel('heart') }, { id: 'easel-paints', price: 1, draw: easel('paints') }, { id: 'easel-crayons', price: 1, draw: easel('crayons') }] },
    { id: 'a-rug', box: [230, 410, 340, 80], items: [
      { id: 'arug-round', price: 1, draw: rug('round') }, { id: 'arug-stripes', price: 1, draw: rug('stripes') }, { id: 'arug-rainbow', price: 2, draw: rug('rainbow') }] },
  ];

  // ---------------------------------------------------------------
  // The four rooms. layers = the order things are drawn in (back to front);
  // 'me' is where the animals stand, 'car' the garage car. me = where your
  // animal stands at first (x offset from the middle). defaults = what's
  // there before you buy anything.
  // ---------------------------------------------------------------
  const ROOM_PIC = {
    bedroom: `<svg viewBox="0 0 48 48"><rect x="4" y="22" width="40" height="14" rx="4" fill="#ef476f" stroke="#2b2b2b" stroke-width="3.5"/><rect x="4" y="12" width="7" height="30" rx="3" fill="#c68b59" stroke="#2b2b2b" stroke-width="3.5"/><ellipse cx="18" cy="21" rx="7" ry="4" fill="#fff" stroke="#2b2b2b" stroke-width="3"/><path d="M38 36 V42" stroke="#2b2b2b" stroke-width="4" stroke-linecap="round"/></svg>`,
    garden: `<svg viewBox="0 0 48 48"><rect x="21" y="26" width="7" height="18" fill="#a47148" stroke="#2b2b2b" stroke-width="3.5"/><circle cx="24.5" cy="18" r="14" fill="#6cc04a" stroke="#2b2b2b" stroke-width="3.5"/><circle cx="19" cy="15" r="3.5" fill="#ef476f"/><circle cx="29" cy="21" r="3.5" fill="#ef476f"/><path d="M4 44 H44" stroke="#2b2b2b" stroke-width="4" stroke-linecap="round"/></svg>`,
    art: `<svg viewBox="0 0 48 48"><path d="M24 4 L12 12 M24 4 L36 12" stroke="#2b2b2b" stroke-width="3" stroke-linecap="round"/><rect x="5" y="11" width="38" height="33" rx="4" fill="#c68b59" stroke="#2b2b2b" stroke-width="3.5"/><rect x="11" y="17" width="26" height="21" fill="#9fe0ff" stroke="#2b2b2b" stroke-width="3"/><path d="M11 38 L19 28 L25 34 L30 29 L37 38 Z" fill="#6cc04a" stroke="#2b2b2b" stroke-width="2.5" stroke-linejoin="round"/></svg>`,
    garage: `<svg viewBox="0 0 48 48"><path d="M4 20 L24 6 L44 20 V44 H4 Z" fill="#c9d6df" stroke="#2b2b2b" stroke-width="3.5" stroke-linejoin="round"/><rect x="11" y="24" width="26" height="20" fill="#fff" stroke="#2b2b2b" stroke-width="3"/><rect x="14" y="32" width="20" height="9" rx="4" fill="#ef476f" stroke="#2b2b2b" stroke-width="2.5"/></svg>`,
  };
  const ROOMS = [
    { id: 'bedroom', spots: SPOTS, me: 0, defaults: { wall: 'wall-cream', floor: 'floor-wood' },
      layers: ['wall', 'garland', 'window', 'curtains', 'frame', 'shelf', 'floor', 'rug', 'me', 'bed', 'plant', 'lamp', 'toy', 'pet', 'buddy'] },
    { id: 'garden', spots: GARDEN, me: 90, defaults: { 'g-sky': 'sky-day', 'g-ground': 'ground-grass' },
      layers: ['g-sky', 'g-flyer', 'g-ground', 'g-fence', 'g-tree', 'g-house', 'g-play', 'g-water', 'g-flowers', 'me', 'g-pet', 'buddy'] },
    { id: 'garage', spots: GARAGE, me: 180, defaults: { 'c-wall': 'gwall-blocks', 'c-floor': 'gfloor-concrete', 'c-door': 'door-white', 'c-stand': 'stand-mat' },
      layers: ['c-wall', 'c-door', 'c-lights', 'c-rack', 'c-poster', 'c-floor', 'c-stand', 'car', 'c-pile', 'me', 'c-ride', 'buddy'] },
    { id: 'art', spots: ART, me: -70, defaults: { 'a-wall': 'awall-white', 'a-floor': 'afloor-wood', 'a-frame': 'frame-wood' },
      layers: ['a-wall', 'a-frame', 'a-floor', 'a-rug', 'me', 'a-easel', 'buddy'] },
  ];
  const ALL_SPOTS = ROOMS.reduce((a, r) => a.concat(r.spots), []);
  const itemById = (id) => { for (const sp of ALL_SPOTS) for (const it of sp.items) if (it.id === id) return { spot: sp, item: it }; return null; };
  const spotById = (id) => ALL_SPOTS.find(s => s.id === id);
  const roomById = (id) => ROOMS.find(r => r.id === id) || ROOMS[0];
  // the bedroom window (on the wall, behind the curtains: not something you buy)
  const WINDOW = `<rect x="320" y="50" width="160" height="150" rx="10" fill="#9fe0ff" ${I}/><path d="M400 50 V200 M320 125 H480" ${I}/><ellipse cx="356" cy="84" rx="20" ry="9" fill="#fff"/><ellipse cx="444" cy="160" rx="22" ry="9" fill="#fff"/>`;

  // ---- this player's house ----
  function house() {
    const d = Arcade.store.load();
    if (!d.house) d.house = {};
    for (const [k, v] of [['spent', 0], ['owned', []], ['placed', {}], ['pos', {}]]) if (d.house[k] == null) d.house[k] = v;
    for (const sp of ALL_SPOTS) for (const it of sp.items) if (!it.price && !it.prize && !d.house.owned.includes(it.id)) d.house.owned.push(it.id);   // the free things
    // (a spot that was never touched gets its default; '' means "you took it away")
    for (const r of ROOMS) for (const sp in r.defaults) if (d.house.placed[sp] === undefined) d.house.placed[sp] = r.defaults[sp];
    return d.house;
  }
  // (+ bonus coins: Turbo Bike and the Daily Surprise give some)
  const coins = () => START_COINS + (Arcade.stickers ? Arcade.stickers.trophyCount() : 0) + (Arcade.store.load().houseBonus || 0) - house().spent;
  // what the drawings need to know about you (see CTX at the top)
  function myCtx() {
    const d = Arcade.store.load(), rc = ((d.games || {}).rc || {}).data || {};
    const st = Arcade.stickers ? Arcade.stickers.list.filter(s => Arcade.stickers.has(s.id)).pop() : null;
    return { trophies: Arcade.stickers ? Arcade.stickers.trophyCount() : 0, sticker: st ? st.id : null, car: rc.garagePic || null, cup: rc.cupBest || null, pics: myPictures() };
  }
  // the 6 newest pictures in the coloring book's "My pictures", as SVG (for the Art Room wall)
  // (Nov 27: the pictures live in the browser's big storage, IndexedDB: coloring/gallery.js. They
  // arrive a moment after the page opens; then the room is drawn again.)
  let myGallery = [];
  function loadGallery() {
    if (!window.ColorGallery) return;
    ColorGallery.load(Arcade.profiles.key('kidsColoring.v1')).then((list) => {
      myGallery = list || [];
      try { if (roomId === 'art') redraw(); } catch (e) { /* the page isn't up yet: it draws them itself */ }
    });
  }
  loadGallery();
  const picCache = {};
  function myPictures() {
    if (!window.ColorArt || !window.PAGES) return [];
    return myGallery.map(art => {
      const page = PAGES.find(p => p.id === art.page);
      if (!page) return null;
      const key = art.page + JSON.stringify(art.state);
      return picCache[key] || (picCache[key] = ColorArt.pageSVG(page, art.state));
    }).filter(Boolean).slice(0, FRAMES.length);
  }

  // ---- pictures for the buttons ----
  const COIN = `<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="19" fill="#ffc93c" stroke="#2b2b2b" stroke-width="4"/><circle cx="24" cy="24" r="12" fill="none" stroke="#e09f3e" stroke-width="3"/><path d="M24 16 L26.5 21.5 L32 22 L28 26 L29 32 L24 29 L19 32 L20 26 L16 22 L21.5 21.5 Z" fill="#fff"/></svg>`;
  const TICK = `<svg viewBox="0 0 48 48"><path d="M8 26 L20 37 L40 12" fill="none" stroke="#2b2b2b" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const NONE = `<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="17" fill="#fff" stroke="#2b2b2b" stroke-width="4"/><path d="M12 36 L36 12" stroke="#ef476f" stroke-width="5" stroke-linecap="round"/></svg>`;
  // "put it back where it was": a curly arrow
  const BACK = `<svg viewBox="0 0 48 48"><path d="M14 18 H30 A10 10 0 0 1 30 38 H16" fill="none" stroke="#2b2b2b" stroke-width="6" stroke-linecap="round"/><path d="M20 9 L11 18 L20 27" fill="none" stroke="#2b2b2b" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const X = `<svg viewBox="0 0 48 48"><path d="M12 12 L36 36 M36 12 L12 36" stroke="#2b2b2b" stroke-width="7" stroke-linecap="round"/></svg>`;
  const MYHOUSE = `<svg viewBox="0 0 48 48"><path d="M5 23 L24 6 L43 23" fill="none" stroke="#2b2b2b" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 20 V42 H38 V20 L24 9 Z" fill="#ffd166" stroke="#2b2b2b" stroke-width="4" stroke-linejoin="round"/><rect x="20" y="28" width="9" height="14" fill="#ef476f" stroke="#2b2b2b" stroke-width="3"/></svg>`;
  // a small picture of one thing: the room drawing, cropped around its spot
  function thumb(sp, it) {
    const [x, y, w, h] = sp.box;
    if (sp.swatch) {    // wall paint / floors / sky: a square sample
      const size = Math.min(w, h);
      const top = /floor|ground/.test(sp.id) ? 0 : 60;
      return `<svg viewBox="${x + 40} ${y + top} ${size * 0.8} ${size * 0.8}">${it.draw()}</svg>`;
    }
    if (sp.tb) return `<svg viewBox="${sp.tb.join(' ')}">${it.draw()}</svg>`;     // (a long thin thing: show a part of it)
    const pad = 8, s = Math.max(w, h) + pad * 2;
    return `<svg viewBox="${x + w / 2 - s / 2} ${y + h / 2 - s / 2} ${s} ${s}">${it.draw()}</svg>`;
  }

  // an animal standing in the room (face from the player list + a little body).
  // who = 'self' or a friend's seat number (so a hop can be found on every phone)
  // hat = a hat from the Star Road (earned in any game, picked with the Looks button), sitting on the head
  function animalBody(p, hat) {
    return `<ellipse cx="400" cy="452" rx="58" ry="12" fill="#000" opacity="0.18"/>` +
      `<rect x="362" y="356" width="76" height="92" rx="34" fill="${p.color}" ${I}/><ellipse cx="400" cy="402" rx="22" ry="26" fill="#fff" opacity="0.5"/>` +
      `<ellipse cx="378" cy="448" rx="18" ry="10" fill="${p.color}" ${I}/><ellipse cx="422" cy="448" rx="18" ry="10" fill="${p.color}" ${I}/>` +
      `<g transform="translate(330 236) scale(1.4)">${Arcade.profiles.avatar(p).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>` +
      `<circle cx="400" cy="306" r="68" fill="none" ${I}/>` + hatOn(hat);
  }
  // ---- Looks (Nov 24, the Star Road, point 8 part 5) ----
  // Hats and trails a player earned in the games can be worn at home too: the hat sits on your animal's
  // head, the trail puffs out when it hops (and follows it while you drag it about). Saved as house.wear.
  const LK = Arcade.looks;
  const hatOK = (id) => LK && LK.HATS.some(x => x.id === id) ? id : null;
  const trailOK = (id) => LK && LK.TRAILS.some(x => x.id === id) ? id : null;
  // what I'm wearing at home (only looks I really have)
  function myWear() {
    const w = house().wear || {};
    const has = (kind, id) => !!id && LK && LK.owned(kind).some(x => x.id === id);
    return { hat: has('hat', w.hat) ? w.hat : null, trail: has('trail', w.trail) ? w.trail : null };
  }
  // the hat's picture (100 x 100, bottom middle at 50,88, 70 wide) on the head (a circle r 68 round 400,306)
  function hatOn(id) {
    const h = hatOK(id) && LK.HATS.find(x => x.id === id);
    if (!h) return '';
    const s = 1.5, x = 400 - 50 * s, y = 268 - 88 * s;
    return h.svg.replace('<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">', `<svg x="${x}" y="${y}" width="${100 * s}" height="${100 * s}" viewBox="0 0 100 100">`);
  }

  // ---------------------------------------------------------------
  // The pet (Dec 8, 20-point plan #11; pictures + brain in house/pet.js).
  // Saved as house.pet = { kind, color, since, last (the day it last said hello), days (days together),
  //   today: { day, fed, pats, play, happy }, snacks, pats, plays }. Nothing ever goes down: it is never
  //   sad, hungry or sick. Fed + 3 pats + played today = a happy day = +1 house coin (once a day).
  // In the rooms it's the layer 'buddy': drawn every frame by its brain (petBrain), not as a picture.
  // ---------------------------------------------------------------
  const HP = window.HousePet;
  const PET_SZ = 128;                   // (how big it is in the room, room units)
  const today = () => (Arcade.daily && Arcade.daily._day ? Arcade.daily._day() : new Date().toISOString().slice(0, 10));
  function myPet() {
    const p = house().pet;
    return p && HP && HP.PETS.some(q => q.id === p.kind) ? p : null;
  }
  // a friend's pet as sent ([kind, color number]): only real pets + colors
  function petOK(v) {
    if (!HP || !Array.isArray(v)) return null;
    const pt = HP.PETS.find(q => q.id === v[0]);
    return pt ? { kind: pt.id, color: pt.colors[(v[1] | 0) % pt.colors.length] } : null;
  }
  // today's hearts (a new day = 3 empty hearts again; the days together never go down)
  function petToday() {
    const p = myPet(); if (!p) return null;
    if (!p.today || p.today.day !== today()) p.today = { day: today(), fed: 0, pats: 0, play: 0, happy: false };
    return p.today;
  }
  // a heart filled (or a pat counted): all three today = a happy day
  function petDid(what) {
    const p = myPet(), t = petToday(); if (!p) return;
    const was = [t.fed > 0, t.pats >= 3, t.play > 0].filter(Boolean).length;
    if (what === 'fed') { t.fed++; p.snacks = (p.snacks || 0) + 1; }
    if (what === 'pat') { t.pats++; p.pats = (p.pats || 0) + 1; }
    if (what === 'play') { t.play++; p.plays = (p.plays || 0) + 1; }
    const now = [t.fed > 0, t.pats >= 3, t.play > 0].filter(Boolean).length;
    if (now > was) { Arcade.sfx('star'); petHearts++; }
    if (now === 3 && !t.happy) {
      t.happy = true;
      Arcade.store.load().houseBonus = (Arcade.store.load().houseBonus || 0) + 1;     // (a happy day: 1 coin)
      setTimeout(() => { Arcade.sfx('coin'); Arcade.confetti(70); Arcade.toast('', HAPPY_PIC); }, 700);
    }
    Arcade.store.save();
  }
  let petHearts = 0;
  // the HTML page (no canvas) shows the pet standing still
  function petLayerSVG(pet) {
    const b = petBrain, x = b ? b.x : 500, y = b ? b.foot : 470;
    return `<svg x="${x - PET_SZ / 2}" y="${y - PET_SZ}" width="${PET_SZ}" height="${PET_SZ}" viewBox="0 0 200 200">${HP.svg(pet.kind, pet.color, 'idle').replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`;
  }
  // the pet in the room: one brain, started again next to its owner when the room (or the house) changes
  let petBrain = null, petWhere = '';
  function roomPet(view) {
    const key = roomId + '|' + (visiting == null ? 'me' : visiting);
    if (petBrain && petWhere === key) return petBrain;
    petWhere = key;
    const me = 400 + roomById(roomId).me + ((view && view.house.pos['me:' + roomId]) || [0])[0];
    petBrain = new HP.Brain({ x: Math.max(80, Math.min(720, me + (me > 520 ? -150 : 150))), lo: 80, hi: 720, speed: 90, idea: petIdea });
    petBrain.foot = 472;
    return petBrain;
  }
  // now and then the pet plays with a toy in the room, or comes to say hi to you
  const PET_TOYS = { bedroom: 'toy', garden: 'g-play', garage: 'c-ride', art: 'a-easel' };
  function petIdea() {
    const h = visiting == null ? house() : { placed: (peers[visiting] || {}).placed || {}, pos: (peers[visiting] || {}).pos || {} };
    const sp = spotById(PET_TOYS[roomId]);
    if (sp && h.placed[sp.id] && Math.random() < 0.6) {
      const [x, , w] = sp.box, dx = (h.pos[sp.id] || [0])[0], tx = x + w / 2 + dx;
      const to = Math.max(80, Math.min(720, tx + (tx > 400 ? -80 : 80)));
      return [{ k: 'walk', to }, { k: 'call', fn: () => { petBrain.dir = tx > petBrain.x ? 1 : -1; } }, { k: 'play', d: 1.6 },
        { k: 'call', fn: () => { roomHearts(5); } }, { k: 'hop', n: 1 }];
    }
    const l = layers.find(q => q.who === (visiting == null ? 'self' : String(visiting)));
    if (!l) return null;
    const mx = 400 + l.at[0], to = Math.max(80, Math.min(720, mx + (petBrain.x < mx ? -110 : 110)));
    return [{ k: 'walk', to }, { k: 'call', fn: () => { petBrain.dir = mx > petBrain.x ? 1 : -1; } }, { k: 'happy', d: 1.2 }];
  }
  function roomHearts(n, x, y) {
    const b = petBrain; if (!b) return;
    rparts.burst(x == null ? b.x : x, y == null ? b.foot - PET_SZ * 0.75 : y, { count: n, shape: 'heart', colors: ['#ff5fa2', '#ff8fab', '#ef476f'], speed: 120, gravity: -140, life: 1.1, size: 14, angle: -Math.PI / 2, spread: 1.6 });
    puffs += n;
  }
  // a tap on the pet in the room: a pat (it wiggles, hearts float up)
  function patRoomPet(x, y) {
    const b = petBrain; if (!b) return;
    Arcade.audio.resume(); HP.purr();
    roomHearts(5, x, y);
    if (!b.busy || b.act === 'walk' || b.act === 'sit' || b.act === 'happy') b.do([{ k: 'happy', d: 1.1 }]);
    if (visiting == null && myPet()) { if (++roomPats % 3 === 0) HP.voice(myPet().kind, 1.2); petDid('pat'); }
  }
  let roomPats = 0;
  // the first visit of the day: the pet comes running in from the side, hops and says hello
  function petHello(force) {
    const p = myPet(); if (!p || visiting != null || !CANVAS) return false;
    if (p.last === today() && !force) return false;
    p.last = today(); p.days = (p.days || 0) + 1; Arcade.store.save();
    const b = roomPet(null), l = layers.find(q => q.who === 'self'), mx = l ? 400 + l.at[0] : 400;
    const to = Math.max(90, Math.min(710, mx + (mx > 520 ? -140 : 140)));
    b.x = mx > 400 ? -70 : 870; b.foot = 472;
    b.do([{ k: 'run', to }, { k: 'call', fn: () => { b.dir = mx > b.x ? 1 : -1; HP.voice(p.kind, 1.1); roomHearts(10); } }, { k: 'hop', n: 3 }, { k: 'happy', d: 1 }]);
    petHellos++;
    return true;
  }
  let petHellos = 0;

  // ---------------------------------------------------------------
  // Drawing a room. view = { house, ctx, owner (player), ownerWho, guests: [{ p, who }] }
  // roomLayers() = the room as a list of LAYERS, back to front:
  //   { key, svg, at: [dx, dy] (moved by), drag: key it's dragged by (or null), who: an animal (hops),
  //     spot: the spot it belongs to, trying: a thing being tried (it wiggles) }
  // The HTML page joins them into one SVG (roomSVG); the canvas page (Nov 21) draws them one by one.
  // ---------------------------------------------------------------
  function roomLayers(room, view, trying, editable) {
    CTX = view.ctx;
    const placed = Object.assign({}, view.house.placed), pos = view.house.pos || {};
    if (trying) placed[itemById(trying).spot.id] = trying;
    const at = (key) => pos[key] || [0, 0];
    const out = [];
    for (const id of room.layers) {
      if (id === 'window') { out.push({ key: 'window', svg: WINDOW, at: [0, 0] }); continue; }
      if (id === 'buddy') {      // (Dec 8) the pet: drawn by its brain on the canvas page (see "The pet" below)
        if (view.pet) out.push({ key: 'buddy', svg: petLayerSVG(view.pet), at: [0, 0], pet: view.pet, drag: editable ? 'buddy' : null });
        continue;
      }
      if (id === 'car') { const p = at('car'); out.push({ key: 'car', svg: car(), at: [p[0], p[1] + (placed['c-stand'] === 'stand-podium' ? -36 : 0)], drag: editable ? 'car' : null }); continue; }
      if (id === 'me') {
        const p = at('me:' + room.id);
        out.push({ key: 'me:' + room.id, svg: animalBody(view.owner, (view.wear || {}).hat), at: [room.me + p[0], p[1]], who: String(view.ownerWho), drag: editable ? 'me:' + room.id : null });
        // visitors stand next to the owner (a step to the side each)
        view.guests.forEach((gst, i) => {
          let gx = room.me + p[0] + (i % 2 ? -1 : 1) * 150 * (Math.floor(i / 2) + 1);
          if (gx > 330) gx -= 150 * 2 * (Math.floor(i / 2) + 1);         // (keep everyone inside the room)
          if (gx < -330) gx += 150 * 2 * (Math.floor(i / 2) + 1);
          out.push({ key: 'guest:' + gst.who, svg: animalBody(gst.p, hatOK(gst.p.hat)), at: [Math.max(-330, Math.min(330, gx)), p[1] + 14], who: String(gst.who), drag: null });
        });
        continue;
      }
      const it = placed[id] && itemById(placed[id]);
      if (!it) continue;
      const sp = it.spot;
      out.push({ key: id, svg: it.item.draw(), at: sp.swatch ? [0, 0] : at(id), spot: id, drag: editable && !sp.swatch ? id : null, trying: placed[id] === trying });
    }
    return out;
  }
  function roomSVG(room, view, trying, editable) {
    const s = roomLayers(room, view, trying, editable).map(l => {
      const tr = `transform="translate(${l.at[0]} ${l.at[1]})" ${l.drag ? `data-drag="${l.drag}"` : ''}`;
      if (l.who != null) return `<g ${tr}><g class="me" data-who="${l.who}">${l.svg}</g></g>`;
      if (!l.spot) return l.key === 'car' ? `<g ${tr}>${l.svg}</g>` : l.svg;
      return `<g ${tr}><g class="${l.trying ? 'trying' : ''}" data-layer="${l.key}">${l.svg}</g></g>`;
    }).join('');
    return `<svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid meet">${s}</svg>`;
  }

  // ---------------------------------------------------------------
  // The page
  // ---------------------------------------------------------------
  const roomEl = document.getElementById('room'), tabs = document.getElementById('tabs'), shop = document.getElementById('shop'), coinEl = document.getElementById('coins');
  const roomsEl = document.getElementById('rooms'), visitEl = document.getElementById('visit');
  // Phaser + Rex UI loaded? Then the whole page is a canvas screen (see "The canvas page" below);
  // the HTML above is only the fallback without them.
  const CANVAS = !!window.ArcadeMenus;
  const hops = {}, poofs = {}, pops = {};   // (pops: a thing just put in the room springs in; Dec 17 polish)       // (canvas page: animals hopping, things going into the toy box: when they started)
  let roomId = roomById(house().room).id;
  let spot = roomById(roomId).spots.find(s => !s.swatch).id;   // which spot's things are showing
  let trying = null;           // a thing being tried in the room (not bought yet)
  let visiting = null;         // the friend's seat number while visiting their house

  // who is in which house (see "Friends" below)
  function guestsOf(ownerSeat) {
    const g = [];
    if (visiting != null && visiting === ownerSeat) g.push({ p: Object.assign({}, Arcade.profiles.active(), myWear()), who: 'self' });
    for (const s in peers) if (peers[s].visit === ownerSeat && peers[s].who && +s !== ownerSeat) g.push({ p: peers[s].who, who: s });
    return g;
  }
  function drawRoom() {
    const room = roomById(roomId);
    let view;
    if (visiting != null && peers[visiting]) {
      const f = peers[visiting];
      view = { house: { placed: f.placed || {}, pos: f.pos || {} }, ctx: f.ctx || {}, owner: f.who, wear: { hat: f.who && f.who.hat }, ownerWho: visiting, guests: guestsOf(visiting), pet: f.who && f.who.buddy };
    } else view = { house: house(), ctx: myCtx(), owner: Arcade.profiles.active(), wear: myWear(), ownerWho: 'self', guests: net.room ? guestsOf(net.room.seat) : [], pet: myPet() };
    roomEl.innerHTML = roomSVG(room, view, visiting == null ? trying : null, visiting == null);
    roomEl.appendChild(visitEl);          // (the "visiting" banner sits on top of the room)
    coinEl.innerHTML = COIN + `<span>${coins()}</span>`;
  }
  function drawRooms() {
    roomsEl.innerHTML = ROOMS.map(r => `<button type="button" class="rm${r.id === roomId ? ' on' : ''}" data-room="${r.id}" aria-label="${r.id}">${ROOM_PIC[r.id]}</button>`).join('');
  }
  function drawTabs() {
    const h = house();
    tabs.innerHTML = roomById(roomId).spots.map(sp => {
      const it = itemById(h.placed[sp.id] || '') || { item: sp.items[0] };
      return `<button type="button" class="tab${sp.id === spot ? ' on' : ''}" data-spot="${sp.id}" aria-label="${sp.id}">${thumb(sp, it.item)}</button>`;
    }).join('');
  }
  function drawShop() {
    const sp = spotById(spot), h = house();
    let html = '';
    // "nothing here" (not for the wall, floor or sky)
    if (!sp.swatch) html += `<button type="button" class="item${!h.placed[sp.id] && !trying ? ' on' : ''}" data-none="1" aria-label="Nothing">${NONE}</button>`;
    if (sp.id === 'toy' && CP && !sp.items.some(it => it.prize && hasPrize(it.prize)))   // no claw prizes yet: a claw machine picture says where to win toys
      items.push({ pic: CLAW_PIC, name: '', attr: 'prize-none', label: 'Win toys in Claw Catch', locked: true, color: '#e8e2d4', onTap: () => Arcade.sfx('bonk') });
    for (const it of sp.items) {
      if (it.prize && !hasPrize(it.prize)) continue;        // (only the claw prizes you won)
      const own = h.owned.includes(it.id) || !!it.prize, on = h.placed[sp.id] === it.id && !trying, tr = trying === it.id;
      const tag = own ? `<span class="tag own">${TICK}</span>` : `<span class="tag">${COIN}<b>${it.price}</b></span>`;
      html += `<button type="button" class="item${on ? ' on' : ''}${tr ? ' try' : ''}${!own && it.price > coins() ? ' poor' : ''}" data-item="${it.id}">${thumb(sp, it)}${tag}${tr ? `<span class="buy">${TICK}</span>` : ''}</button>`;
    }
    // moved somewhere? a button to put it back
    if (h.pos[sp.id] && h.placed[sp.id]) html += `<button type="button" class="item back" data-back="1" aria-label="Put it back">${BACK}</button>`;
    shop.innerHTML = html;
  }
  function redraw() {
    if (CANVAS) { canvasRedraw(); return; }
    document.body.classList.toggle('visiting', visiting != null);
    drawRooms(); drawRoom();
    if (visiting == null) { drawTabs(); drawShop(); }
    drawVisit(); drawFriendsBtn();
    if (!ov.hidden && ovShowsRoom) showFriends();       // (friends came or went: update the Friends window)
  }
  function save() { Arcade.store.save(); net.sendHouse(); }

  // (the same for the HTML page and the canvas page)
  function pickRoom(id) {
    Arcade.audio.resume(); Arcade.sfx('swish');
    roomId = id; trying = null;
    spot = roomById(roomId).spots.find(s => !s.swatch).id;
    if (visiting == null) { house().room = roomId; Arcade.store.save(); }
    redraw();
  }
  function pickSpot(id) { Arcade.audio.resume(); Arcade.sfx('pop'); spot = id; trying = null; redraw(); }
  roomsEl.addEventListener('click', (e) => { const b = e.target.closest('[data-room]'); if (b) pickRoom(b.dataset.room); });
  tabs.addEventListener('click', (e) => { const b = e.target.closest('[data-spot]'); if (b) pickSpot(b.dataset.spot); });
  shop.addEventListener('click', (e) => {
    const b = e.target.closest('.item'); if (!b) return;
    shopTap(b.dataset.none ? 'none' : b.dataset.back ? 'back' : b.dataset.item);
  });
  // a tap in the shop: 'none' (take it away), 'back' (put it back where it was) or a thing's id
  function shopTap(what) {
    Arcade.audio.resume();
    const h = house();
    if (what === 'none') { h.placed[spot] = ''; trying = null; save(); Arcade.sfx('swish'); redraw(); return; }
    if (what === 'back') { delete h.pos[spot]; save(); Arcade.sfx('swish'); redraw(); return; }
    const id = what, it = itemById(id).item;
    if (h.owned.includes(id) || (it.prize && hasPrize(it.prize))) {   // yours already (or a claw prize you won): put it in the room
      h.placed[spot] = id; trying = null; save(); Arcade.sfx('place'); popIn(spot); redraw(); return;
    }
    if (trying !== id) {                          // first tap: try it in the room
      trying = id; Arcade.sfx('pop'); popIn(spot, true); redraw(); return;
    }
    // second tap: buy it (if you have enough coins)
    if (it.price > coins()) {
      Arcade.sfx('bonk');
      showHow();
      return;
    }
    h.spent += it.price; h.owned.push(id); h.placed[spot] = id; trying = null;
    save();
    Arcade.sfx('coin'); setTimeout(() => Arcade.sfx('star'), 150);
    Arcade.confetti(60);
    popIn(spot);
    redraw();
    if (Arcade.stickers) Arcade.stickers.check();       // (the "My House" sticker!)
  }
  // a thing just put in the room springs in (a little too big, then settles) with a puff of stars; trying one on
  // gives the spring only. Not for the wall, floor or sky, and not with calm motion.
  function popIn(id, quiet) {
    const sp = spotById(id);
    if (!CANVAS || !sp || sp.swatch || Arcade.calm()) return;
    pops[id] = performance.now();
    if (quiet) return;
    setTimeout(() => {
      const l = layers.find(x => x.key === id);
      if (!l || !l.pic.ok) return;
      const [x, y, w, h] = l.pic.box;
      rparts.burst(l.at[0] + x + w / 2, l.at[1] + y + h * 0.6, { count: 12, shape: 'star', colors: ['#ffd166', '#ff8fc4', '#7ee8c7', '#ffffff'], speed: 220, size: 12, gravity: 160, life: 0.6, drag: 1.4 });
    }, 60);
  }
  // not enough coins: the coins shake + a picture says "win trophies to get coins"
  function showHow() {
    if (CANVAS) { Arcade.toast('', HOW_PIC); return; }
    coinEl.classList.remove('shake'); void coinEl.offsetWidth; coinEl.classList.add('shake');
    const how = document.getElementById('how');
    how.classList.add('show'); clearTimeout(how.t); how.t = setTimeout(() => how.classList.remove('show'), 2500);
  }

  // ---------------------------------------------------------------
  // Moving things: press on a thing (or your animal, or the car) and drag it.
  // A short tap instead: the animal hops, a thing opens its spot in the shop.
  // The move is saved as pos[spot] = [dx, dy] (how far from where it started).
  // Putting things away (Keith, Nov 9): while you drag a thing, a toy box shows
  // in the corner. Drop the thing on the toy box, or drag it right off the edge
  // of the room, and it's put away (still yours: the shop has it with a tick).
  // Your animal and the car can't be put away.
  // ---------------------------------------------------------------
  let drag = null;
  const AWAY_BOX = [672, 372, 118, 118];       // the toy box's corner of the room (x, y, w, h)
  const AWAY_PIC = `<g class="awaybox"><rect x="${AWAY_BOX[0]}" y="${AWAY_BOX[1]}" width="${AWAY_BOX[2]}" height="${AWAY_BOX[3]}" rx="24" fill="#fff" opacity="0.85" stroke="#2b2b2b" stroke-width="5" stroke-dasharray="14 9"/>` +
    `<g transform="translate(731 438)"><path d="M-40 -6 H40 V34 Q40 40 34 40 H-34 Q-40 40 -40 34 Z" fill="#c68b59" ${I}/><path d="M-40 10 H40" ${I3}/>` +
    `<rect x="-8" y="2" width="16" height="14" rx="3" fill="#ffd166" ${I3}/><path d="M-44 -6 L-36 -38 H44 L40 -6 Z" fill="#e09f5a" ${I} transform="rotate(-14 -40 -6)"/>` +
    `<path d="M-6 -60 V-30 M-18 -42 L-6 -28 L6 -42" fill="none" stroke="#ef476f" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></g></g>`;
  function svgPoint(e) {
    const svg = roomEl.querySelector('svg'), m = svg.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }
  // where a thing's middle is before moving (to keep it inside the room)
  function homeBox(key) {
    if (key.startsWith('me:')) return [400 + roomById(roomId).me, 360];
    if (key === 'car') return [400, 432];
    const [x, y, w, h] = spotById(key).box; return [x + w / 2, y + h / 2];
  }
  roomEl.addEventListener('pointerdown', (e) => {
    const hop = e.target.closest('[data-who]');
    const g = e.target.closest('[data-drag]');
    if (!g || visiting != null) { if (hop) hopAnimal(hop.dataset.who, true); return; }
    e.preventDefault();
    const key = g.dataset.drag, start = svgPoint(e), was = (house().pos[key] || [0, 0]).slice();
    drag = { key, g, start, was, now: was, moved: false, hop: hop && hop.dataset.who };
    roomEl.setPointerCapture(e.pointerId);
  });
  // a finger at p (room units) while dragging: work out where the thing goes (d.now);
  // says whether letting go now would put it away (over the toy box, or off the edge of the room)
  function dragTo(d, p) {
    const dx = p.x - d.start.x, dy = p.y - d.start.y;
    const off = p.x < 0 || p.x > 800 || p.y < 0 || p.y > 500;
    const onBox = p.x > AWAY_BOX[0] && p.y > AWAY_BOX[1];
    // keep the middle of the thing inside the room
    const [cx, cy] = homeBox(d.key);
    const nx = Math.max(30 - cx, Math.min(770 - cx, d.was[0] + dx)), ny = Math.max(40 - cy, Math.min(470 - cy, d.was[1] + dy));
    d.now = [Math.round(nx), Math.round(ny)];
    return !!(d.canAway && (off || onBox));
  }
  roomEl.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const p = svgPoint(e), dx = p.x - drag.start.x, dy = p.y - drag.start.y;
    if (!drag.moved && Math.hypot(dx, dy) < 10) return;
    if (!drag.moved) {
      drag.moved = true; drag.g.classList.add('lift'); Arcade.sfx('tick');
      // a thing (not the animal or the car) can be put away: show the toy box
      drag.canAway = !!spotById(drag.key);
      if (drag.canAway) { roomEl.querySelector('svg').insertAdjacentHTML('beforeend', AWAY_PIC); drag.box = roomEl.querySelector('.awaybox'); }
    }
    const away = dragTo(drag, p);
    if (away !== !!drag.away) {
      drag.away = away;
      drag.g.classList.toggle('away', away);
      if (drag.box) drag.box.classList.toggle('on', away);
      if (away) Arcade.sfx('pop');
    }
    const base = drag.key.startsWith('me:') ? roomById(roomId).me : 0, lift = drag.key === 'car' && house().placed['c-stand'] === 'stand-podium' ? -36 : 0;
    drag.g.setAttribute('transform', `translate(${base + drag.now[0]} ${drag.now[1] + lift})`);
  });
  function endDrag() {
    if (!drag) return;
    const d = drag; drag = null;
    if (!d.moved) {          // just a tap
      if (d.hop) hopAnimal(d.hop, true);
      else if (spotById(d.key)) { spot = d.key; trying = null; Arcade.sfx('pop'); redraw(); }
      return;
    }
    if (d.away) { putAway(d); return; }
    house().pos[d.key] = d.now;
    save(); Arcade.sfx('pop'); redraw();
  }
  // put a thing away: it shrinks into the toy box, then it's gone from the room
  // (only being tried, not bought? then the try just ends)
  function putAway(d) {
    const h = house();
    if (trying && itemById(trying).spot.id === d.key) trying = null;
    else { h.placed[d.key] = ''; delete h.pos[d.key]; }
    spot = d.key;
    if (d.g) d.g.classList.add('poof');
    if (d.box) d.box.classList.add('gulp');
    if (CANVAS) poofs[d.key] = performance.now();
    Arcade.sfx('swish');
    setTimeout(() => { save(); redraw(); }, 300);
  }
  roomEl.addEventListener('pointerup', endDrag);
  roomEl.addEventListener('pointercancel', endDrag);

  // an animal hops (and, with friends, hops on their phones too)
  function hopAnimal(who, tell) {
    Arcade.audio.resume(); Arcade.sfx('jump');
    if (CANVAS) { hops[String(who)] = performance.now(); trailPuff(who); }
    const m = roomEl.querySelector(`[data-who="${who}"]`);
    if (m) { m.classList.remove('hop'); void m.getBoundingClientRect(); m.classList.add('hop'); }
    if (tell && net.room) net.room.send({ t: 'hop', who: who === 'self' ? net.room.seat : +who });
  }

  // ---------------------------------------------------------------
  // Friends: visit each other's houses (arcade/net.js).
  // The switchboard only passes small messages (1 KB), so a house is sent in pieces:
  //   { t: 'hm', who, ctx }                    - who I am + trophies / sticker / cup
  //   { t: 'hr', r: room, s: [[item, dx, dy], ...] } - one room: for each spot (in order) the
  //                                              item's number (-1 = nothing) and how far it moved
  //   { t: 'car', i, n, d }                    - the garage car picture, in n slices
  //   { t: 'visit', host: seat | null }        - I walked into this house (null = went home)
  //   { t: 'hop', who: seat }                  - this animal hopped
  // ---------------------------------------------------------------
  const peers = {};       // seat -> { who, ctx, placed, pos, visit, carParts }
  const net = {
    room: null, code: null,
    // send my whole house (or nothing, when not in a room)
    sendHouse(all) {
      const r = this.room; if (!r || !r.open) return;
      clearTimeout(this.t);
      this.t = setTimeout(() => {
        const h = house(), me = Arcade.profiles.active(), c = myCtx();
        const wr = myWear();
        const mp = myPet(), mpi = mp ? HP.petById(mp.kind).colors.indexOf(mp.color) : -1;
        r.send({ t: 'hm', who: { pet: me.pet, color: me.color, hat: wr.hat, trail: wr.trail, pt: mp ? [mp.kind, Math.max(0, mpi)] : null }, ctx: { trophies: c.trophies, sticker: c.sticker, cup: c.cup } });
        for (const room of ROOMS) {
          const s = room.spots.map(sp => { const id = h.placed[sp.id], k = sp.items.findIndex(it => it.id === id), p = h.pos[sp.id] || [0, 0]; return [k, p[0], p[1]]; });
          const me2 = h.pos['me:' + room.id] || [0, 0]; s.push([0, me2[0], me2[1]]);
          if (room.id === 'garage') { const cp = h.pos.car || [0, 0]; s.push([0, cp[0], cp[1]]); }
          r.send({ t: 'hr', r: room.id, s });
        }
        r.send({ t: 'visit', host: visiting });
        if (all) this.sendCar();
      }, all ? 0 : 300);
    },
    // the car picture, made small (a little webp) and cut into slices
    sendCar() {
      const pic = myCtx().car, r = this.room;
      if (!pic || !r) return;
      const img = new Image();
      img.onload = () => {
        const cv = document.createElement('canvas'); cv.width = cv.height = 140;
        cv.getContext('2d').drawImage(img, 0, 0, 140, 140);
        let small = cv.toDataURL('image/webp', 0.8);
        if (!/^data:image\/webp/.test(small)) small = cv.toDataURL();       // (no webp on this phone: png)
        const n = Math.ceil(small.length / 800);
        for (let i = 0; i < n; i++) r.send({ t: 'car', i, n, d: small.slice(i * 800, (i + 1) * 800) });
      };
      img.src = pic;
    },
    open(code) {
      this.leave();
      this.code = code;
      const r = this.room = Arcade.net.join(code);
      r.on('hello', () => { this.sendHouse(true); redraw(); });
      r.on('join', () => { this.sendHouse(true); });
      r.on('hm', (m) => { const p = peers[m.from] = peers[m.from] || {}; const isNew = !p.who; p.who = Object.assign({}, m.who, { hat: hatOK(m.who && m.who.hat), trail: trailOK(m.who && m.who.trail), buddy: petOK(m.who && m.who.pt) }); p.ctx = Object.assign({ car: (p.ctx || {}).car || null }, m.ctx); if (isNew) Arcade.sfx('pop'); redraw(); });
      r.on('hr', (m) => {
        const p = peers[m.from] = peers[m.from] || {}, room = ROOMS.find(x => x.id === m.r);
        if (!room || !Array.isArray(m.s)) return;
        p.placed = p.placed || {}; p.pos = p.pos || {};
        room.spots.forEach((sp, i) => { const v = m.s[i] || [-1, 0, 0]; p.placed[sp.id] = (sp.items[v[0]] || {}).id || ''; p.pos[sp.id] = [+v[1] || 0, +v[2] || 0]; });
        const me2 = m.s[room.spots.length] || [0, 0, 0]; p.pos['me:' + room.id] = [+me2[1] || 0, +me2[2] || 0];
        if (room.id === 'garage') { const cp = m.s[room.spots.length + 1] || [0, 0, 0]; p.pos.car = [+cp[1] || 0, +cp[2] || 0]; }
        if (visiting === m.from) drawRoom();
      });
      r.on('car', (m) => {
        const p = peers[m.from] = peers[m.from] || {};
        p.carParts = p.carParts || [];
        p.carParts[m.i] = String(m.d || '');
        if (p.carParts.filter(x => x != null).length === m.n) {
          const pic = p.carParts.join(''); p.carParts = [];
          p.ctx = Object.assign({}, p.ctx, { car: /^data:image\/(png|webp);base64,[A-Za-z0-9+/=]+$/.test(pic) ? pic : null });
          if (visiting === m.from) drawRoom();
        }
      });
      r.on('visit', (m) => {
        const p = peers[m.from] = peers[m.from] || {};
        const was = p.visit;
        p.visit = m.host == null ? null : +m.host;
        // a friend walked into MY house: say hi
        if (p.visit === r.seat && was !== r.seat && p.who) { Arcade.toast('', Arcade.profiles.avatar(p.who)); Arcade.sfx('star'); }
        redraw();
      });
      r.on('hop', (m) => { if (m.who === r.seat) hopAnimal('self', false); else hopAnimal(String(m.who), false); });
      r.on('leave', (m) => {
        delete peers[m.seat];
        if (visiting === m.seat) { visiting = null; Arcade.sfx('aww'); }
        redraw();
      });
      r.on('full', () => { Arcade.sfx('aww'); this.leave(); showFriends(); });
      r.on('closed', () => { Arcade.sfx('aww'); Arcade.toast('No connection', Arcade.net.FRIENDS_PIC); this.leave(); visiting = null; redraw(); });
    },
    leave() {
      if (this.room) this.room.close();
      this.room = null; this.code = null;
      for (const k in peers) delete peers[k];
    },
  };

  // ---- the Friends window ----
  const ov = document.getElementById('friends'), ovp = document.getElementById('fpanel'), fbtn = document.getElementById('fbtn');
  const friendSeats = () => Object.keys(peers).filter(s => peers[s].who).map(Number);
  function drawFriendsBtn() {
    if (!Arcade.net) { fbtn.hidden = true; return; }
    const n = net.room ? friendSeats().length : 0;
    fbtn.innerHTML = Arcade.net.FRIENDS_PIC + (net.room ? `<span class="bub">${n}</span>` : '');
    fbtn.classList.toggle('on', !!net.room);
  }
  let ovShowsRoom = false;
  function showFriends() {
    if (CANVAS) { friendsScreen(); return; }
    ov.hidden = false;
    ovShowsRoom = !!net.room;
    const close = `<button type="button" class="round" data-close="1" aria-label="Close">${X}</button>`;
    if (!net.room) {
      ovp.innerHTML = `<div class="fbig">${Arcade.net.FRIENDS_PIC}</div><div class="frow">` +
        `<button type="button" class="ftile" data-make="1" aria-label="Make a room">${Arcade.net.codeHTML([0, 3, 6], 44)}</button>` +
        `<button type="button" class="ftile" data-join="1" aria-label="Join">${Arcade.net.FRIENDS_PIC.replace('<svg', '<svg style="width:70px;height:70px"')}</button></div><div class="frow">${close}</div>`;
      return;
    }
    // in a room: the 3 pictures, me, and every friend (tap a friend = visit their house)
    const me = Arcade.profiles.active();
    const friends = friendSeats().map(s => `<button type="button" class="fav" data-visit="${s}" aria-label="Visit friend">${Arcade.profiles.avatar(peers[s].who)}<span class="go">${MYHOUSE}</span></button>`).join('');
    ovp.innerHTML = Arcade.net.codeHTML(net.code, 64) +
      `<div class="frow"><span class="fav me">${Arcade.profiles.avatar(me)}</span>${friends || `<span class="wait">${Arcade.net.FRIENDS_PIC}</span>`}</div>` +
      `<div class="frow"><button type="button" class="round leave" data-leave="1" aria-label="Leave the room">${Arcade.icons.left}</button>${close}</div>`;
  }
  ovp.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    Arcade.audio.resume();
    if (b.dataset.close) { Arcade.sfx('click'); ov.hidden = true; return; }
    if (b.dataset.make) { Arcade.sfx('click'); net.open(Arcade.net.newCode()); showFriends(); return; }
    if (b.dataset.join) {
      Arcade.sfx('click'); ovShowsRoom = false;
      ovp.innerHTML = '';
      ovp.appendChild(Arcade.net.picker((code) => { net.open(code); showFriends(); }));
      ovp.insertAdjacentHTML('beforeend', `<div class="frow"><button type="button" class="round" data-close="1" aria-label="Close">${X}</button></div>`);
      return;
    }
    if (b.dataset.leave) { Arcade.sfx('click'); goHome(); net.leave(); redraw(); showFriends(); return; }
    if (b.dataset.visit != null) { visit(+b.dataset.visit); ov.hidden = true; }
  });
  ov.addEventListener('click', (e) => { if (e.target === ov) ov.hidden = true; });
  fbtn.addEventListener('click', () => { Arcade.audio.resume(); Arcade.sfx('click'); showFriends(); });

  function visit(seat) {
    if (!peers[seat] || !peers[seat].who) return;
    visiting = seat; trying = null;
    Arcade.sfx('coin'); setTimeout(() => Arcade.sfx('star'), 150);
    if (net.room) net.room.send({ t: 'visit', host: seat });
    redraw();
  }
  function goHome() {
    if (visiting == null) return;
    visiting = null;
    if (net.room) net.room.send({ t: 'visit', host: null });
    roomId = roomById(house().room).id;
    spot = roomById(roomId).spots.find(s => !s.swatch).id;
  }
  // visiting: the friend's face + a "back to my house" button over the room
  function drawVisit() {
    if (visiting == null || !peers[visiting]) { visitEl.hidden = true; return; }
    visitEl.hidden = false;
    visitEl.innerHTML = `<span class="fav">${Arcade.profiles.avatar(peers[visiting].who)}</span>` +
      `<button type="button" class="round" data-home="1" aria-label="Back to my house">${MYHOUSE}</button>`;
  }
  visitEl.addEventListener('click', (e) => { if (e.target.closest('[data-home]')) { Arcade.audio.resume(); Arcade.sfx('swish'); goHome(); redraw(); } });


  // ---------------------------------------------------------------
  // The canvas page (Nov 21, Keith: "rewrite everything to utilize Phaser 3 + Rex UI").
  // The whole page is one canvas screen, 'house':
  //   top row:  home, the 4 rooms, Friends, your coins (tiles: home, room-<id>, friends, coins)
  //   the room: a LIVE picture (a canvas of our own, `rcv`, copied to the screen when it changes);
  //             you drag things on it like before (onDown / onMove / onUp)
  //   the spots of this room (tiles spot-<id>) and the shop for the picked spot
  //             (tiles none, item-<id>, back): wide screens have the spots next to the room, the shop under it
  // The room is drawn layer by layer (roomLayers()): every layer is an SVG picture of its own, cut to just
  // its size, so a dragged thing, a hopping animal or a wiggling "try me" can move without drawing the
  // SVG again. Finding what a finger pressed: the top-most layer with a colored pixel under the finger.
  // Visiting a friend: their face + the my-house button in the top row, no spots, no shop.
  // Friends: 'house-friends' (make a room / join), 'house-join' (the 3 pictures), 'house-room'
  // (the room's pictures, everyone's animal: tap a friend = visit; leave, close).
  // ---------------------------------------------------------------
  const RS = 2;                                         // canvas pixels per room unit (800 x 500 room)
  const rcv = document.createElement('canvas'); rcv.width = 800 * RS; rcv.height = 500 * RS;
  const rctx = rcv.getContext('2d');
  const hitCv = document.createElement('canvas'); hitCv.width = hitCv.height = 9;
  const hitCtx = hitCv.getContext('2d', { willReadFrequently: true });
  const bboxSvg = CANVAS ? document.createElementNS('http://www.w3.org/2000/svg', 'svg') : null;
  if (bboxSvg) { bboxSvg.setAttribute('viewBox', '0 0 800 500'); bboxSvg.style.cssText = 'position:absolute;left:-9999px;top:0;width:800px;height:500px;visibility:hidden'; document.body.appendChild(bboxSvg); }
  // one layer's picture: measured (so the picture is only as big as the drawing), then loaded
  const pics = new Map();
  function layerPic(svg) {
    let e = pics.get(svg);
    if (e) return e;
    bboxSvg.innerHTML = `<g>${svg}</g>`;
    let b = { x: 0, y: 0, width: 800, height: 500 };
    try { b = bboxSvg.firstChild.getBBox(); } catch (err) { /* not drawn: use the whole room */ }
    const pad = 8;                                       // (outlines stick out of the measured box)
    const x = Math.floor(b.x - pad), y = Math.floor(b.y - pad), w = Math.ceil(b.width + pad * 2), h = Math.ceil(b.height + pad * 2);
    e = { box: [x, y, w, h], img: new Image(), ok: false };
    e.ready = new Promise(res => { e.img.onload = () => { e.ok = true; res(); }; e.img.onerror = () => res(); });
    e.img.src = ArcadeMenus.svgURL(`<svg viewBox="${x} ${y} ${w} ${h}">${svg}</svg>`, w * RS, h * RS);
    pics.set(svg, e);
    if (pics.size > 400) pics.delete(pics.keys().next().value);       // (keep the memory small)
    return e;
  }
  let layers = [], cdrag = null, dirtyRoom = true, loading = 0;
  // trail bits (room units), drawn over the room while they fly
  const rparts = new Arcade.Particles();
  let partsT = 0, puffs = 0, dragPuffT = 0;
  const trailOf = (who) => String(who) === 'self' ? myWear().trail : trailOK(((peers[who] || {}).who || {}).trail);
  // an animal with a trail hops: its bits fly up out of its feet and round its head
  function trailPuff(who) {
    const id = LK && trailOf(who), l = id && layers.find(q => q.who === String(who));
    if (!l) return;
    const x = 400 + l.at[0], y = l.at[1];
    puffs += LK.puff(rparts, id, x - 40, y + 440, { count: 5, angle: -Math.PI * 0.7, spread: 0.9, speed: 260, scale: 1.6 });
    puffs += LK.puff(rparts, id, x + 40, y + 440, { count: 5, angle: -Math.PI * 0.3, spread: 0.9, speed: 260, scale: 1.6 });
    puffs += LK.puff(rparts, id, x, y + 250, { count: 4, speed: 200, scale: 1.4 });
  }
  // dragging your animal about: its trail follows it
  function dragTrail(x, y) {
    const id = LK && myWear().trail, now = performance.now();
    if (!id || now - dragPuffT < 70) return;
    dragPuffT = now;
    puffs += LK.puff(rparts, id, x, y, { count: 2, speed: 60, scale: 1.5 });
  }
  // the room changed: work out its layers again (pictures that aren't loaded yet get drawn when they are)
  function paintRoom() {
    const room = roomById(roomId);
    let view;
    if (visiting != null && peers[visiting]) {
      const f = peers[visiting];
      view = { house: { placed: f.placed || {}, pos: f.pos || {} }, ctx: f.ctx || {}, owner: f.who, wear: { hat: f.who && f.who.hat }, ownerWho: visiting, guests: guestsOf(visiting), pet: f.who && f.who.buddy };
    } else view = { house: house(), ctx: myCtx(), owner: Arcade.profiles.active(), wear: myWear(), ownerWho: 'self', guests: net.room ? guestsOf(net.room.seat) : [], pet: myPet() };
    if (view.pet) { roomPet(view); HP.warm(view.pet.kind, view.pet.color); }
    layers = roomLayers(room, view, visiting == null ? trying : null, visiting == null);
    for (const l of layers) l.pic = l.pet ? PET_LAYER : layerPic(l.svg);
    const my = ++loading;
    Promise.all(layers.map(l => l.pic.ready)).then(() => { if (my === loading) dirtyRoom = true; });
    dirtyRoom = true;
  }
  const PET_LAYER = { ok: true, ready: Promise.resolve(), box: [0, 0, 800, 500] };     // (the pet: drawn by drawPet, not a picture)
  // the pet, where its brain is (lifted while a finger carries it)
  function drawPet(c, l) {
    const b = petBrain; if (!b) return;
    const held = cdrag && cdrag.moved && cdrag.key === 'buddy';
    if (held) { c.save(); c.shadowColor = 'rgba(0,0,0,0.3)'; c.shadowBlur = 12 * RS; c.shadowOffsetY = 12 * RS; }
    HP.draw(c, l.pet, b, b.x, b.foot - (held ? 18 : 0), PET_SZ);
    if (held) c.restore();
  }
  const AWAY_ON = AWAY_PIC.replace('fill="#fff" opacity="0.85" stroke="#2b2b2b"', 'fill="#ffd6e0" stroke="#ef476f"');
  // draw the room on rcv: every layer where it is right now (+ the toy box while dragging)
  function drawLayers(now) {
    const c = rctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, rcv.width, rcv.height);
    c.scale(RS, RS);
    c.save();
    c.beginPath(); c.roundRect(0, 0, 800, 500, 26); c.clip();         // (rounded corners, like the HTML page's room)
    c.fillStyle = '#fff'; c.fillRect(0, 0, 800, 500);
    for (const l of layers) {
      if (l.pet) { drawPet(c, l); continue; }
      if (!l.pic.ok) continue;
      let [dx, dy] = l.at, a = 1, rot = 0, sx = 1, sy = 1;
      const [x, y, w, h] = l.pic.box;
      let ox = x + w / 2, oy = y + h / 2;                // (the point it turns / squishes around)
      const dragged = cdrag && cdrag.moved && cdrag.key === l.drag;
      if (dragged) {
        dx = cdrag.now[0] + (l.who != null ? roomById(roomId).me : 0); dy = cdrag.now[1] + (l.key === 'car' ? l.at[1] - ((house().pos.car || [0, 0])[1]) : 0);
        if (cdrag.away) a = 0.5;
      }
      if (poofs[l.key]) { a *= Math.max(0, 1 - (now - poofs[l.key]) / 300); }
      if (l.trying) { const t = now / 500 * Math.PI; rot = Math.sin(t) * 1.5 * Math.PI / 180; sx = sy = 1 + Math.sin(t) * 0.02; }
      if (pops[l.key] != null) {                      // springs in from its bottom middle
        const t = (now - pops[l.key]) / 1000;
        if (t >= 0.6) delete pops[l.key];
        else { const k = 1 - Math.exp(-t * 8) * Math.cos(t * 18); oy = y + h; sx *= 0.6 + 0.4 * k; sy *= 0.6 + 0.4 * k + Math.exp(-t * 8) * Math.sin(t * 18) * 0.08; }
      }
      if (l.who != null && hops[l.who] != null) {
        // a hop: up 40, then a little squish (like the HTML page's "hop" animation)
        const t = (now - hops[l.who]) / 500;
        if (t >= 1) delete hops[l.who];
        else { oy = y + h; dy += t < 0.4 ? -40 * t / 0.4 : t < 0.7 ? -40 * (0.7 - t) / 0.3 : 0; sy = t < 0.4 ? 1 + 0.05 * t / 0.4 : t < 0.7 ? 1.05 - 0.13 * (t - 0.4) / 0.3 : 0.92 + 0.08 * (t - 0.7) / 0.3; }
      }
      c.save();
      c.globalAlpha = a;
      c.translate(dx + ox, dy + oy); c.rotate(rot); c.scale(sx, sy); c.translate(-ox, -oy);
      if (dragged) { c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 12 * RS; c.shadowOffsetY = 10 * RS; }
      c.drawImage(l.pic.img, x, y, w, h);
      c.restore();
    }
    // the trail bits (they fly on by themselves; see roomLoop)
    const dt = partsT ? Math.min(0.05, (now - partsT) / 1000) : 0;
    partsT = rparts.list.length ? now : 0;
    if (rparts.list.length) { rparts.update(dt); rparts.draw(c); }
    // the toy box (only while a thing is dragged; it wiggles when letting go would put the thing away)
    if (cdrag && cdrag.moved && cdrag.canAway) {
      const bp = layerPic(cdrag.away ? AWAY_ON : AWAY_PIC);
      if (bp.ok) {
        const [x, y, w, h] = bp.box, t = now / 200 * Math.PI;
        c.save(); c.translate(x + w / 2, y + h / 2);
        if (cdrag.away) { c.rotate(Math.sin(t) * 4 * Math.PI / 180); c.scale(1.08, 1.08); }
        c.drawImage(bp.img, -w / 2, -h / 2, w, h); c.restore();
      } else bp.ready.then(() => { dirtyRoom = true; });
    }
    c.restore();
    c.lineWidth = 10; c.strokeStyle = '#2b2b2b';
    c.beginPath(); c.roundRect(5, 5, 790, 490, 22); c.stroke();
    rcv.dirty = true;
  }
  // keep drawing while something moves (only while the house screen is open)
  let loopT = 0, roomDrawnAt = 0;
  function roomLoop(now) {
    requestAnimationFrame(roomLoop);
    const dt = loopT ? Math.min(0.05, (now - loopT) / 1000) : 0; loopT = now;
    const sc = ArcadeMenus.isOpen ? ArcadeMenus.screen() : '';
    if (sc === 'house-pet' && stage) { stage.tick(now); return; }      // (the pet's own screen)
    if (sc !== 'house') return;
    for (const k in poofs) if (now - poofs[k] > 400) delete poofs[k];
    const pet = layers.some(l => l.pet) && petBrain;
    if (pet && !(cdrag && cdrag.key === 'buddy' && cdrag.moved)) petBrain.step(dt);
    const moving = layers.some(l => l.trying) || Object.keys(hops).length || Object.keys(pops).length || Object.keys(poofs).length || (cdrag && cdrag.moved) || rparts.list.length || (pet && petBrain.busy);
    // (a pet just sitting there, breathing + blinking: 15 pictures a second is plenty)
    if (moving || dirtyRoom || (pet && now - roomDrawnAt > 66)) { dirtyRoom = false; roomDrawnAt = now; drawLayers(now); }
  }
  // what's under the finger (room units): the top-most layer with a colored pixel there
  function layerAt(px, py) {
    for (let i = layers.length - 1; i >= 0; i--) {
      const l = layers[i];
      if (l.pet) {                                    // (the pet: a box round where its brain is)
        const b = petBrain;
        if (b && Math.abs(px - b.x) < PET_SZ * 0.4 && py > b.foot - PET_SZ * 0.95 && py < b.foot + 10) return l;
        continue;
      }
      if (!l.pic.ok || (!l.drag && l.who == null && !l.spot)) continue;
      const [x, y, w, h] = l.pic.box, lx = px - l.at[0], ly = py - l.at[1];
      if (lx < x - 4 || ly < y - 4 || lx > x + w + 4 || ly > y + h + 4) continue;
      // (a 9 x 9 dot patch around the finger, 4 room units each way)
      hitCtx.clearRect(0, 0, 9, 9);
      hitCtx.drawImage(l.pic.img, (x - lx) + 4, (y - ly) + 4, w, h);
      const d = hitCtx.getImageData(0, 0, 9, 9).data;
      for (let k = 3; k < d.length; k += 4) if (d[k] > 40) return l;
    }
    return null;
  }
  // fingers on the room
  function roomDown(x, y) {
    Arcade.audio.resume();
    const p = { x: x / RS, y: y / RS }, l = layerAt(p.x, p.y);
    cdrag = null;
    if (!l) return;
    if (l.pet) {                                       // (the pet: a tap = a pat, a drag = carry it somewhere)
      cdrag = { key: 'buddy', pet: true, start: p, x0: petBrain.x, y0: petBrain.foot, moved: false, canAway: false, visit: visiting != null };
      return;
    }
    if (visiting != null || !l.drag) {                 // (a friend's house: animals hop; a wall / floor: its spot opens)
      if (l.who != null) hopAnimal(l.who, true);
      else if (visiting == null && l.spot) pickSpot(l.spot);
      return;
    }
    const was = (house().pos[l.drag] || [0, 0]).slice();
    cdrag = { key: l.drag, start: p, was, now: was, moved: false, hop: l.who, canAway: !!spotById(l.drag) };
  }
  function roomMove(x, y) {
    const d = cdrag; if (!d) return;
    const p = { x: x / RS, y: y / RS };
    if (!d.moved && Math.hypot(p.x - d.start.x, p.y - d.start.y) < 10) return;
    if (d.pet) {                                       // (carrying the pet: it hangs there, happy)
      if (d.visit) return;                             // (a friend's pet: only pats)
      if (!d.moved) { d.moved = true; Arcade.sfx('tick'); petBrain.do([{ k: 'happy', d: 99 }]); }
      petBrain.x = Math.max(60, Math.min(740, d.x0 + p.x - d.start.x));
      petBrain.foot = Math.max(392, Math.min(486, d.y0 + p.y - d.start.y));
      return;
    }
    if (!d.moved) { d.moved = true; Arcade.sfx('tick'); }
    const away = dragTo(d, p);
    if (away !== !!d.away) { d.away = away; if (away) Arcade.sfx('pop'); }
    if (d.hop === 'self') dragTrail(p.x, p.y + 60);
  }
  function roomUp() {
    const d = cdrag; if (!d) return;
    if (d.pet) {
      cdrag = null;
      if (!d.moved) patRoomPet(d.start.x, d.start.y - 20);
      else { Arcade.sfx('land'); petBrain.do([{ k: 'hop', n: 1 }]); dirtyRoom = true; }
      return;
    }
    if (!d.moved) {                                    // just a tap
      cdrag = null;
      if (d.hop != null) hopAnimal(d.hop, true);
      else if (spotById(d.key)) pickSpot(d.key);
      return;
    }
    if (d.away) {                                      // into the toy box: fades away, then it's gone
      const l = layers.find(q => q.drag === d.key);
      if (l) l.at = [d.now[0], d.now[1]];
      cdrag = null; putAway(d); return;
    }
    house().pos[d.key] = d.now;
    cdrag = null;
    save(); Arcade.sfx('pop'); redraw();
  }

  // ---- the screen ----
  const HOW_PIC = `<svg viewBox="0 0 150 48" style="width:150px;height:48px">${Arcade.icons.trophy.replace(/<svg\b[^>]*?(viewBox="[^"]*")[^>]*>/, '<svg x="0" y="0" width="48" height="48" $1>')}` +
    `<path d="M58 24 H86 M78 14 L88 24 L78 34" fill="none" stroke="#2b2b2b" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>` +
    `${COIN.replace('<svg viewBox="0 0 48 48">', '<svg x="100" y="0" width="48" height="48" viewBox="0 0 48 48">')}</svg>`;
  // your coins: the coin + a big number
  const coinsPic = (n) => `<svg viewBox="0 0 100 60" xmlns="http://www.w3.org/2000/svg">${COIN.replace('<svg viewBox="0 0 48 48">', '<svg x="0" y="6" width="48" height="48" viewBox="0 0 48 48">')}` +
    `<text x="74" y="44" font-size="${n > 99 ? 28 : 38}" font-weight="900" font-family="Arial Black, Arial, sans-serif" text-anchor="middle" fill="#2b2b2b">${n}</text></svg>`;
  // a picture with a number bubble (how many friends are in the room)
  const bubble = (svg, n) => `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">` +
    svg.replace(/<svg\b[^>]*?(viewBox="[^"]*")[^>]*>/, '<svg x="2" y="8" width="50" height="50" $1>') +
    `<circle cx="50" cy="14" r="12.5" fill="#ff5fa2" stroke="#2b2b2b" stroke-width="3"/><text x="50" y="20.5" font-size="18" font-weight="900" font-family="Arial, sans-serif" text-anchor="middle" fill="#fff">${n}</text></svg>`;
  const BUY_PIC = `<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" fill="#06d6a0" stroke="#2b2b2b" stroke-width="4"/><path d="M13 25 L21 33 L35 15" fill="none" stroke="#2b2b2b" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const tap = (fn) => () => { Arcade.audio.resume(); fn(); };
  let shownWide = innerWidth >= innerHeight;
  function houseScreen() {
    const wide = shownWide = innerWidth >= innerHeight, h = house(), short = wide && innerHeight < 420, T = short ? 88 : wide ? 74 : 70;
    // the top row
    // (Dec 17, playtest: the Home tile looked like one of the room tabs and random taps left the game: Home is the
    //  round corner button now, like in every game, see cornerHome below)
    const nav = [];
    if (visiting != null && peers[visiting]) {
      nav.push({ pic: Arcade.profiles.avatar(peers[visiting].who), name: '', fill: true, attr: 'friend', label: 'Friend', color: '#fff8e6', onTap: tap(() => hopAnimal(String(visiting), true)) });
      nav.push({ pic: MYHOUSE, name: '', fill: true, attr: 'gohome', label: 'My house', color: '#c7f9cc', onTap: tap(() => { Arcade.sfx('swish'); goHome(); redraw(); }) });
    }
    for (const r of ROOMS) nav.push({ pic: ROOM_PIC[r.id], name: '', fill: true, attr: 'room-' + r.id, label: r.id, picked: r.id === roomId, onTap: () => { if (r.id !== roomId) pickRoom(r.id); } });
    if (Arcade.net) nav.push({ pic: net.room ? bubble(Arcade.net.FRIENDS_PIC, friendSeats().length) : Arcade.net.FRIENDS_PIC, name: '', fill: true, attr: 'friends', label: 'Friends',
      color: net.room ? '#c7f9cc' : undefined, onTap: tap(() => { Arcade.sfx('click'); showFriends(); }) });
    if (visiting == null) nav.push({ pic: coinsPic(coins()), name: '', fill: true, attr: 'coins', label: 'Coins', color: '#fff3c4', onTap: tap(() => { Arcade.sfx('coin'); showHow(); }) });
    // (Dec 8) my pet: its happy face (no pet yet: a paw print)
    if (visiting == null && HP) { const mp = myPet(); nav.push({ pic: mp ? HP.svg(mp.kind, mp.color, 'happy') : HP.ICON, name: '', fill: true, attr: 'pet', label: 'My pet', color: '#ffe3ee',
      badge: mp && !petToday().happy ? HP.ICON : undefined, onTap: tap(() => { Arcade.sfx('click'); petScreen(); }) }); }
    if (visiting == null && LK) nav.push({ pic: LK.ICON, name: '', fill: true, attr: 'looks', label: 'Looks', color: '#f3e8ff', onTap: tap(() => { Arcade.sfx('click'); looksScreen(); }) });
    const navRow = { t: 'tiles', w: T, h: T, items: nav, gap: wide && (nav.length > 8 || short) ? 6 : 12 };   // (Dec 8: 9 tiles with the pet: closer together, so they stay on one line)
    const roomRow = (w) => ({ t: 'live', canvas: rcv, w, attr: 'room', label: 'room', onDown: roomDown, onMove: roomMove, onUp: roomUp });
    if (visiting != null) {
      ArcadeMenus.open({ id: 'house', top: [navRow], rows: [roomRow(wide ? 520 : 420)], onKey: keys });
      return;
    }
    // the spots of this room (each shows what's there now)
    // (Dec 17 playtest: sideways the spots were 4 rows tall, taller than the room, and pushed the shop row half off
    //  the panel: now they stand closer together, 4 to a row, so 3 rows fit beside the room and the shop row fits.
    //  Same size as before: smaller tiles got too small on the smallest phones.)
    const spots = { t: 'tiles', w: T, h: T, gap: wide ? 4 : undefined, items: roomById(roomId).spots.map(sp => {
      const it = itemById(h.placed[sp.id] || '') || { item: sp.items[0] };
      return { pic: thumb(sp, it.item), name: '', fill: true, attr: 'spot-' + sp.id, label: sp.id, picked: sp.id === spot, onTap: () => { if (sp.id !== spot || trying) pickSpot(sp.id); } };
    }) };
    // the shop: nothing, every thing (yours = a tick, else its price; tried on = yellow + the green "buy" tick), put it back
    const sp = spotById(spot), items = [];
    if (!sp.swatch) items.push({ pic: NONE, name: '', attr: 'none', label: 'Nothing', color: !h.placed[sp.id] && !trying ? '#c7f9cc' : undefined, onTap: () => shopTap('none') });
    if (sp.id === 'prize' && !sp.items.some(it => hasPrize(it.prize)))      // no claw prizes yet: a claw machine picture says where to win them
      items.push({ pic: CLAW_PIC, name: '', attr: 'prize-none', label: 'Win toys in Claw Catch', locked: true, color: '#e8e2d4', onTap: () => Arcade.sfx('bonk') });
    for (const it of sp.items) {
      if (it.prize && !hasPrize(it.prize)) continue;        // (only the claw prizes you won)
      const own = h.owned.includes(it.id) || !!it.prize, on = h.placed[sp.id] === it.id && !trying, tr = trying === it.id;
      items.push({ pic: thumb(sp, it), name: '', attr: 'item-' + it.id, label: it.id, picked: tr, color: on ? '#c7f9cc' : !own && it.price > coins() ? '#e8e2d4' : undefined,
        meta: own ? [{ svg: TICK }] : tr ? [{ svg: BUY_PIC }, { svg: COIN }, { text: String(it.price) }] : [{ svg: COIN }, { text: String(it.price) }],
        onTap: () => shopTap(it.id) });
    }
    if (h.pos[sp.id] && h.placed[sp.id]) items.push({ pic: BACK, name: '', attr: 'back', label: 'Put it back', onTap: () => shopTap('back') });
    // (Dec 18, launch check) a short sideways phone (an iPhone SE: 320 tall): the buttons came out 41 px. There (`short`)
    //  the tiles are bigger (T 88), closer together, the room a little smaller, so they stay at least 48 px.
    const shopRow = { t: 'tiles', w: wide ? (short ? T : 90) : 88, h: wide ? (short ? T : 100) : 96, items };
    const roomW = short ? 350 : 414, spotsW = short ? 4 * T + 12 : 332;
    if (wide) ArcadeMenus.open({ id: 'house', top: [navRow, { t: 'cols', keep: true, gap: 14, cols: [{ w: roomW, rows: [roomRow(roomW)] }, { w: spotsW, rows: [spots] }] }], rows: [shopRow], onKey: keys });
    else ArcadeMenus.open({ id: 'house', top: [navRow, roomRow(420)], rows: [spots, shopRow], onKey: keys });
  }
  // the Looks screen (Nov 24): your animal big with what it wears, then every hat and trail. The ones you
  // earned in any game (on the Star Road) can be tapped on / off; the others are locked: play to earn them.
  //   screen 'house-looks': tiles hat-<id> / trail-<id>, footer button 'back'
  function looksScreen() {
    const w = myWear(), wide = innerWidth >= innerHeight, me = Arcade.profiles.active();
    const preview = `<svg viewBox="285 92 230 372" xmlns="http://www.w3.org/2000/svg">${animalBody(me, w.hat)}</svg>`;
    const row = (kind) => {
      const have = LK.owned(kind).map(x => x.id);
      // (Nov 28: a winter present only shows once you have it, or while it's winter)
      const list = LK.KINDS[kind].filter(x => LK.shows(x, have));
      return { t: 'tiles', w: list.length > 4 ? (wide ? 74 : 64) : wide ? 84 : 80, h: 92, items: list.map(x => ({
        pic: x.svg, name: '', label: x.name, attr: kind + '-' + x.id, picked: w[kind] === x.id, locked: !have.includes(x.id),
        color: have.includes(x.id) ? undefined : '#e8e2d4',
        onTap: () => {
          Arcade.audio.resume();
          if (!have.includes(x.id)) { Arcade.sfx('bonk'); return; }
          const hw = house().wear = Object.assign({}, house().wear || {});
          hw[kind] = hw[kind] === x.id ? null : x.id;
          Arcade.sfx(hw[kind] ? 'sparkle' : 'click');
          save(); paintRoom(); looksScreen();
          if (kind === 'hat' && hw.hat) Arcade.confetti(30);
        } })) };
    };
    const lists = [{ t: 'heading', text: LK.NAMES.hat }, row('hat'), { t: 'heading', text: LK.NAMES.trail }, row('trail')];
    const pic = { t: 'pics', items: [preview], size: wide ? 210 : 190, glow: true };
    const nGotIds = LK.owned('hat').concat(LK.owned('trail')).map(x => x.id), nGot = nGotIds.length;
    const chips = { t: 'chips', items: [{ svg: LK.ICON, text: nGot + ' / ' + LK.HATS.concat(LK.TRAILS).filter(x => LK.shows(x, nGotIds)).length }] };
    const rows = wide ? [chips, { t: 'cols', gap: 20, cols: [{ w: 230, rows: [pic] }, { w: 420, rows: lists }] }] : [chips, pic].concat(lists);
    if (!ArcadeMenus.lockIcon) ArcadeMenus.lockIcon = Arcade.icons.lock;     // (the padlock on looks still to earn)
    ArcadeMenus.open({ id: 'house-looks', title: 'Looks', rows,
      footer: { t: 'buttons', items: [{ icon: Arcade.icons.left, label: '', color: 'white', attr: 'back', minW: 120, onTap: tap(() => { Arcade.sfx('click'); houseScreen(); }) }] },
      onKey: (c) => { if (c === 'Escape') houseScreen(); } });
  }
  // ---- the pet's screens (Dec 8) ----
  //   'house-pick': pick a pet + its color (tiles pet-<kind>, col-<n>; buttons back, ok)
  //   'house-pet' : the pet on its own little stage (a live row 'stage': tap / rub it = pats, tap the floor = it trots there),
  //                 today's 3 hearts, food tiles food-<id> (a star = a favorite), toy tiles toy-ball / toy-<claw prize>;
  //                 footer back, swap (pick another pet)
  const HAPPY_PIC = HP ? `<svg viewBox="0 0 96 48"><path d="M24 40 C2 26 6 8 18 8 C22 8 24 12 24 14 C24 12 26 8 30 8 C42 8 46 26 24 40 Z" fill="#ff5fa2" stroke="#2b2b2b" stroke-width="3.5" stroke-linejoin="round"/>` +
    COIN.replace('<svg viewBox="0 0 48 48">', '<svg x="48" y="0" width="48" height="48" viewBox="0 0 48 48">') + `</svg>` : '';
  const STAR_PIC = `<svg viewBox="0 0 48 48">${star(24, 25, 20, '#ffd166', 3.5)}</svg>`;
  const SWAP_PIC = `<svg viewBox="0 0 48 48"><path d="M10 20 A15 15 0 0 1 37 15 M38 28 A15 15 0 0 1 11 33" fill="none" stroke="#2b2b2b" stroke-width="5" stroke-linecap="round"/>` +
    `<path d="M30 8 L39 15 L30 21 M18 40 L9 33 L18 27" fill="none" stroke="#2b2b2b" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const DAYS_PIC = `<svg viewBox="0 0 48 48"><rect x="5" y="9" width="38" height="34" rx="6" fill="#fff" stroke="#2b2b2b" stroke-width="3.5"/><path d="M5 19 H43" stroke="#2b2b2b" stroke-width="3.5"/>` +
    `<rect x="5" y="9" width="38" height="10" rx="5" fill="#ff8fab" stroke="#2b2b2b" stroke-width="3.5"/><path d="M15 5 V13 M33 5 V13" stroke="#2b2b2b" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M24 38 C14 32 15 24 20 24 C22 24 24 26 24 27 C24 26 26 24 28 24 C33 24 34 32 24 38 Z" fill="#ff5fa2"/></svg>`;
  let stage = null, pick = null;
  function petPicker() {
    const p = myPet(), wide = innerWidth >= innerHeight;
    if (!pick) pick = p ? { kind: p.kind, color: p.color } : { kind: HP.PETS[0].id, color: HP.PETS[0].colors[0] };
    const pt = HP.petById(pick.kind);
    // (wide: the 6 pets in one row; upright: two rows of 3 big ones)
    const kindTile = (q) => ({ pic: HP.svg(q.id, q.id === pick.kind ? pick.color : q.colors[0], 'idle'), name: '', fill: true,
      attr: 'pet-' + q.id, label: FeedArt.animalById[q.id].name, picked: q.id === pick.kind,
      onTap: () => { Arcade.audio.resume(); if (q.id === pick.kind) return; pick = { kind: q.id, color: q.colors[0] }; HP.voice(q.id); petPicker(); } });
    const kindRows = wide ? [{ t: 'tiles', w: 66, h: 66, items: HP.PETS.map(kindTile) }]
      : [0, 3].map(i => ({ t: 'tiles', w: 84, h: 84, items: HP.PETS.slice(i, i + 3).map(kindTile) }));
    const colors = { t: 'tiles', w: wide ? 76 : 84, h: wide ? 76 : 84, items: pt.colors.map((col, i) => ({ pic: HP.svg(pt.id, col, 'happy'), name: '', fill: true, color: HP.mix(col, 0.55),
      attr: 'col-' + i, label: 'color ' + (i + 1), say: '', picked: col === pick.color,
      onTap: () => { Arcade.audio.resume(); if (col === pick.color) return; pick.color = col; Arcade.sfx('pop'); petPicker(); } })) };
    const big = { t: 'pics', items: [HP.svg(pick.kind, pick.color, 'happy')], size: wide ? 200 : 170, glow: true };
    const rows = wide ? [{ t: 'cols', gap: 18, cols: [{ w: 230, rows: [big] }, { w: 470, rows: kindRows.concat([colors]) }] }] : [big].concat(kindRows, [colors]);
    ArcadeMenus.open({ id: 'house-pick', title: p ? '' : 'My pet', rows,
      footer: { t: 'buttons', items: [
        { icon: Arcade.icons.left, label: '', color: 'white', attr: 'back', minW: 110, onTap: tap(() => { Arcade.sfx('click'); pick = null; if (myPet()) petScreen(); else houseScreen(); }) },
        { icon: TICK, label: '', color: 'green', attr: 'ok', minW: 160, say: 'This one!', onTap: tap(adopt) },
      ] },
      onKey: (c) => { if (c === 'Escape') { pick = null; houseScreen(); } } });
  }
  // this one! (a new pet, or the same pet in a new color / another animal: the days together stay)
  function adopt() {
    const h = house(), first = !myPet();
    h.pet = Object.assign(h.pet || { since: today(), days: 0, snacks: 0, pats: 0, plays: 0 }, { kind: pick.kind, color: pick.color });
    pick = null;
    Arcade.store.save(); save();
    Arcade.sfx('unlock'); Arcade.confetti(60);
    HP.voice(h.pet.kind, 1.15);
    if (stage) stage.setPet(myPet());
    petWhere = '';                                 // (the room's pet is drawn again)
    paintRoom();
    if (first) { houseScreen(); petHello(true); } else petScreen();
  }
  function petScreen() {
    const p = myPet();
    if (!p) { petPicker(); return; }
    const wide = innerWidth >= innerHeight;
    petToday();
    if (!stage) stage = HP.stage({ pet: p, foodPic: (id) => FeedArt.foodSVG(id), toyPic: (id) => CP ? `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">${CP.byId(id).art}</svg>` : HP.BALL,
      onFed: () => petDid('fed'), onPat: () => petDid('pat'), onPlayed: () => petDid('play'), today: () => petToday() });
    const stageRow = (w) => ({ t: 'live', canvas: stage.canvas, w, attr: 'stage', label: 'my pet',
      onDown: (x, y) => stage.down(x, y), onMove: (x, y) => stage.move(x, y), onUp: () => stage.up() });
    const favs = HP.petById(p.kind).foods.slice(0, 2);
    const foods = { t: 'tiles', w: 76, h: 76, items: HP.petById(p.kind).foods.map(id => ({ pic: FeedArt.foodSVG(id), name: '', fill: true, attr: 'food-' + id,
      label: FeedArt.foodById[id].name, color: '#fff8e6', badge: favs.includes(id) ? STAR_PIC : undefined,
      onTap: () => { Arcade.audio.resume(); if (!stage.feed(id)) Arcade.sfx('tick'); } })) };
    const won = CP ? Object.keys(CP.won(Arcade.store.load())).filter(id => CP.byId(id)).slice(-5) : [];
    const toys = { t: 'tiles', w: 76, h: 76, items: [{ id: 'ball', pic: HP.BALL, label: 'Ball' }].concat(won.map(id => ({ id, pic: `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">${CP.byId(id).art}</svg>`, label: 'Toy' })))
      .map(q => ({ pic: q.pic, name: '', fill: true, attr: 'toy-' + q.id, label: q.label, color: '#e8f6ff', onTap: () => { Arcade.audio.resume(); if (!stage.play(q.id)) Arcade.sfx('tick'); } })) };
    const chips = { t: 'chips', items: [{ svg: DAYS_PIC, text: String(p.days || 1) }] };
    const side = [foods, toys];
    const footer = { t: 'buttons', items: [
      { icon: Arcade.icons.left, label: '', color: 'white', attr: 'back', minW: 110, onTap: tap(() => { Arcade.sfx('click'); stage.up(); houseScreen(); }) },
      { icon: SWAP_PIC, label: '', color: 'white', attr: 'swap', minW: 110, say: 'Pick a pet', onTap: tap(() => { Arcade.sfx('click'); petPicker(); }) },
    ] };
    if (wide) ArcadeMenus.open({ id: 'house-pet', top: [chips, { t: 'cols', keep: true, gap: 14, cols: [{ w: 470, rows: [stageRow(470)] }, { w: 270, rows: side }] }], rows: [], footer, onKey: petKeys });
    else ArcadeMenus.open({ id: 'house-pet', top: [chips, stageRow(430)], rows: side, footer, onKey: petKeys });
  }
  function petKeys(c) { if (c === 'Escape') houseScreen(); }
  function keys(code) { if (code === 'Escape') { if (visiting != null) { goHome(); redraw(); } else Arcade.goTo('../index.html', { wait: 0 }); } }
  // everything changed (or a little): the room + whichever screen is open
  function canvasRedraw() {
    paintRoom();
    const sc = ArcadeMenus.isOpen ? ArcadeMenus.screen() : '';
    if (sc === 'house-room') friendsScreen();
    else if (sc === 'house-pet' || sc === 'house-pick') return;
    else if (sc === 'house' || !sc) houseScreen();
  }
  // the Friends screens
  function friendsScreen() {
    if (!net.room) {
      Arcade.net.friendsScreen({ id: 'house-friends',
        onMake: () => { net.open(Arcade.net.newCode()); friendsScreen(); },
        onJoin: () => Arcade.net.joinScreen({ id: 'house-join', onDone: (code) => { net.open(code); friendsScreen(); }, onBack: friendsScreen }),
        onBack: houseScreen });
      return;
    }
    // in a room: its 3 pictures, me, every friend (tap = visit their house)
    const me = Arcade.profiles.active();
    const people = [{ pic: Arcade.profiles.avatar(me), name: '', fill: true, attr: 'me', label: 'Me', color: '#fff8e6', onTap: () => hopAnimal('self', true) }]
      .concat(friendSeats().map(s => ({ pic: Arcade.profiles.avatar(peers[s].who), name: '', attr: 'visit-' + s, label: 'Visit', color: '#c7f9cc', meta: [{ svg: MYHOUSE }],
        onTap: tap(() => { visit(s); houseScreen(); }) })));
    const rows = [Arcade.net.codeRow(net.code, 76), { t: 'tiles', w: 120, h: 130, items: people }];
    if (!friendSeats().length) rows.push({ t: 'pics', items: [Arcade.net.FRIENDS_PIC], size: 70 });
    ArcadeMenus.open({ id: 'house-room', rows,
      footer: { t: 'buttons', items: [
        { icon: Arcade.icons.left, label: '', color: 'pink', attr: 'leave', onTap: tap(() => { Arcade.sfx('click'); goHome(); net.leave(); paintRoom(); friendsScreen(); }) },
        { icon: X, label: '', color: 'white', attr: 'close', onTap: tap(() => { Arcade.sfx('click'); houseScreen(); }) },
      ] },
      onKey: (c) => { if (c === 'Escape') houseScreen(); } });
  }
  if (CANVAS) {
    document.body.classList.add('cm');
    // the round home button in the top left corner, the same one every game has (above the menus)
    const cornerHome = Arcade.h('a', { class: 'round-btn ar-corner ar-back', href: '../index.html', 'aria-label': 'Back to the arcade' }, Arcade.icons.home);
    cornerHome.addEventListener('click', (e) => { e.preventDefault(); Arcade.sfx('click'); Arcade.goTo('../index.html', { wait: 0 }); });
    document.body.appendChild(cornerHome);
    requestAnimationFrame(roomLoop);
    // turning the phone: the layout changes (room + spots side by side, or one under the other)
    let againT = 0;
    addEventListener('resize', () => { clearTimeout(againT); againT = setTimeout(() => {
      if ((innerWidth >= innerHeight) !== shownWide && ArcadeMenus.screen() === 'house') houseScreen();
    }, 200); });
  }

  document.getElementById('home').innerHTML = Arcade.icons.home;
  // how to get coins: trophy -> coin (shown when you try to buy without enough coins)
  document.getElementById('how').innerHTML = Arcade.icons.trophy + `<svg viewBox="0 0 48 48"><path d="M8 24 H36 M28 14 L38 24 L28 34" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 24 H36 M28 14 L38 24 L28 34" fill="none" stroke="#2b2b2b" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>` + COIN;
  document.getElementById('how').addEventListener('click', (e) => e.currentTarget.classList.remove('show'));
  addEventListener('pagehide', () => net.leave());
  redraw();
  if (CANVAS) setTimeout(() => petHello(), 500);       // (Dec 8: the pet comes running to say hello, once a day)

  // test hooks
  window.__houseState = () => ({ pictures: myGallery.length, coins: coins(), spent: house().spent, owned: house().owned.slice(), placed: Object.assign({}, house().placed), pos: JSON.parse(JSON.stringify(house().pos)),
    trying, spot, room: roomId, rooms: ROOMS.map(r => r.id), spots: roomById(roomId).spots.map(s => s.id), visiting, seat: net.room ? net.room.seat : null, code: net.code,
    friends: friendSeats().map(s => ({ seat: s, visit: peers[s].visit, placed: Object.keys(peers[s].placed || {}).length, car: !!(peers[s].ctx || {}).car })),
    guests: CANVAS ? layers.filter(l => l.who != null).map(l => l.who) : [...roomEl.querySelectorAll('[data-who]')].map(e => e.dataset.who),
    canvas: CANVAS, screen: CANVAS && ArcadeMenus.isOpen ? ArcadeMenus.screen() : '', dragging: !!(cdrag && cdrag.moved), away: !!(cdrag && cdrag.away),
    layers: layers.map(l => l.key), hopping: Object.keys(hops), wear: myWear(), puffs, bits: rparts.list.length, loaded: layers.every(l => l.pic && l.pic.ok) });
  // (tests: the open room as one SVG, and where a room spot is on the screen: x, y in room units -> CSS pixels)
  window.__houseSVG = () => roomSVG(roomById(roomId), visiting != null && peers[visiting] ? { house: { placed: peers[visiting].placed || {}, pos: peers[visiting].pos || {} }, ctx: peers[visiting].ctx || {}, owner: peers[visiting].who, wear: { hat: (peers[visiting].who || {}).hat }, ownerWho: visiting, guests: [] } : { house: house(), ctx: myCtx(), owner: Arcade.profiles.active(), wear: myWear(), ownerWho: 'self', guests: [] }, null, false);
  // (Dec 8) the pet: what's saved, what its brain is doing in the room, and the stage's state
  window.__housePet = () => ({ pet: myPet() && JSON.parse(JSON.stringify(myPet())), today: myPet() && Object.assign({}, petToday()), hellos: petHellos, hearts: petHearts,
    room: petBrain && layers.some(l => l.pet) ? { x: petBrain.x, foot: petBrain.foot, act: petBrain.act, size: PET_SZ } : null, stage: stage ? stage.state() : null,
    coins: coins(), bonus: Arcade.store.load().houseBonus || 0 });
  window.__houseItems = () => ROOMS.map(r => ({ room: r.id, spots: r.spots.map(sp => ({ id: sp.id, items: sp.items.map(it => it.id), prices: sp.items.map(it => it.price) })) }));
})();
