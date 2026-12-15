// Snowy Slopes: every drawing (Dec 15, Keith live: "a game like the old SkiFree").
//
// Everything is an SVG picture (thick dark outlines, bright colors, like the rest of the arcade). The game turns
// each one into an image once (SkiArt.img(name)) and draws it; the menus, stickers and the hub use the same SVGs.
// A sprite's box: `w` x `h`, and `foot` = the point that stands on the snow (the game puts that on the spot).
// Fluff, the snow buddy, is our own: a round fluffy snowball friend with blue ear-muffs. He never scares anyone:
// when he catches you he gives you a big hug.
(function () {
  'use strict';
  const INK = '#2b2b2b';
  const O = (w) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
  const svg = (w, h, inner) => `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;

  // ---- the things on the slope ----
  const pine = (snow) => `<rect x="43" y="104" width="14" height="22" rx="4" fill="#8d5a3b" ${O(4)}/>` +
    `<path d="M50 6 L80 52 Q82 56 76 56 L68 56 L90 90 Q92 96 86 96 L74 96 L96 110 Q98 116 92 116 L8 116 Q2 116 4 110 L26 96 L14 96 Q8 96 10 90 L32 56 L24 56 Q18 56 20 52 Z" fill="#2a9d8f" ${O(5)}/>` +
    `<path d="M30 70 L46 58 M58 82 L74 92 M26 104 L40 96" fill="none" stroke="#21867a" stroke-width="5" stroke-linecap="round"/>` +
    (snow ? `<path d="M50 6 L64 28 Q56 34 50 28 Q44 34 36 28 Z" fill="#fff" ${O(4)}/><path d="M32 56 Q40 62 46 56 Q54 62 62 56 Q66 60 70 56" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>` : '');
  const THINGS = {
    tree:    { w: 100, h: 130, foot: [50, 124], hit: 15, tall: true, svg: svg(100, 130, pine(true)) },
    rock:    { w: 80, h: 56, foot: [40, 48], hit: 22, svg: svg(80, 56,
      `<ellipse cx="40" cy="48" rx="32" ry="6" fill="#d6e4f0"/><path d="M8 46 Q6 22 24 14 Q40 4 56 12 Q74 20 72 46 Z" fill="#9aa5b1" ${O(5)}/>` +
      `<path d="M20 22 Q34 10 52 14 Q44 22 34 20 Q26 24 20 22 Z" fill="#fff" ${O(3.5)}/><path d="M48 30 L58 38" stroke="#7b8794" stroke-width="5" stroke-linecap="round"/>`) },
    stump:   { w: 64, h: 52, foot: [32, 44], hit: 16, svg: svg(64, 52,
      `<path d="M10 20 V40 Q32 50 54 40 V20 Z" fill="#8d5a3b" ${O(5)}/><ellipse cx="32" cy="20" rx="22" ry="9" fill="#e9c46a" ${O(5)}/>` +
      `<ellipse cx="32" cy="20" rx="11" ry="4.5" fill="none" stroke="#c99b3f" stroke-width="3"/><path d="M16 14 Q32 6 48 14" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`) },
    snowman: { w: 80, h: 110, foot: [40, 102], hit: 18, svg: svg(80, 110,
      `<circle cx="40" cy="76" r="27" fill="#fff" ${O(5)}/><circle cx="40" cy="36" r="20" fill="#fff" ${O(5)}/>` +
      `<path d="M22 50 Q40 62 58 50 L60 58 Q40 70 20 58 Z" fill="#ef476f" ${O(4)}/><path d="M52 58 L60 76 L50 76 Z" fill="#ef476f" ${O(4)}/>` +
      `<circle cx="33" cy="32" r="3.6" fill="${INK}"/><circle cx="47" cy="32" r="3.6" fill="${INK}"/><path d="M40 37 L54 41 L40 43 Z" fill="#ff9f1c" ${O(2.5)}/>` +
      `<path d="M33 44 Q40 48 47 44" fill="none" ${O(3)}/><circle cx="40" cy="72" r="3" fill="${INK}"/><circle cx="40" cy="84" r="3" fill="${INK}"/>` +
      `<path d="M24 16 H56 M30 16 V2 H50 V16" fill="#3a86ff" ${O(4)}/>`) },
    mogul:   { w: 90, h: 34, foot: [45, 26], hit: 24, low: true, svg: svg(90, 34,
      `<path d="M6 28 Q45 -6 84 28 Z" fill="#eef6ff" ${O(4)}/><path d="M26 16 Q45 6 62 14" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M54 24 Q66 22 74 26" fill="none" stroke="#c6dcf2" stroke-width="5" stroke-linecap="round"/>`) },
    // a ramp: you go UP it and fly (seen from above: a wedge pointing down the hill, with stripes)
    ramp:    { w: 120, h: 80, foot: [60, 62], hit: 34, low: true, ramp: true, svg: svg(120, 80,
      `<path d="M14 70 L28 14 Q60 4 92 14 L106 70 Q60 78 14 70 Z" fill="#9bd0ff" ${O(5)}/><path d="M28 14 Q60 4 92 14 L90 24 Q60 16 30 24 Z" fill="#fff" ${O(4)}/>` +
      `<path d="M26 40 L94 40 M22 56 L98 56" stroke="#ef476f" stroke-width="7" stroke-linecap="round"/><path d="M48 48 L60 32 L72 48" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`) },
    flagL:   { w: 44, h: 90, foot: [10, 84], hit: 8, svg: svg(44, 90, `<path d="M10 84 V8" ${O(5)}/><path d="M12 10 L40 22 L12 34 Z" fill="#3a86ff" ${O(4)}/><ellipse cx="10" cy="85" rx="8" ry="3" fill="#c6dcf2"/>`) },
    flagR:   { w: 44, h: 90, foot: [34, 84], hit: 8, svg: svg(44, 90, `<path d="M34 84 V8" ${O(5)}/><path d="M32 10 L4 22 L32 34 Z" fill="#3a86ff" ${O(4)}/><ellipse cx="34" cy="85" rx="8" ry="3" fill="#c6dcf2"/>`) },
    flagLg:  { w: 44, h: 90, foot: [10, 84], hit: 8, svg: svg(44, 90, `<path d="M10 84 V8" ${O(5)}/><path d="M12 10 L40 22 L12 34 Z" fill="#06d6a0" ${O(4)}/>`) },
    flagRg:  { w: 44, h: 90, foot: [34, 84], hit: 8, svg: svg(44, 90, `<path d="M34 84 V8" ${O(5)}/><path d="M32 10 L4 22 L32 34 Z" fill="#06d6a0" ${O(4)}/>`) },
    flake:   { w: 56, h: 56, foot: [28, 28], hit: 20, svg: svg(56, 56,
      `<circle cx="28" cy="28" r="24" fill="#bde0fe" opacity="0.6"/>` +
      `<path d="M28 6 V50 M9 17 L47 39 M9 39 L47 17" stroke="#3a86ff" stroke-width="7" stroke-linecap="round"/>` +
      `<path d="M28 6 V50 M9 17 L47 39 M9 39 L47 17" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>` +
      `<path d="M22 10 L28 16 L34 10 M22 46 L28 40 L34 46" fill="none" stroke="#3a86ff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<circle cx="28" cy="28" r="6" fill="#ffd166" ${O(3)}/>`) },
  };

  // ---- the skier (a kid in a red coat and goggles, seen from the front: coming down the hill towards you) ----
  // body only: the skis + poles are drawn by the game so they can turn with the way you're going
  const SKIER_BODY = (coat) => svg(80, 100,
    `<path d="M24 58 Q22 82 30 90 H50 Q58 82 56 58 Z" fill="#3a86ff" ${O(4.5)}/>` +                  // trousers
    `<path d="M40 90 V70" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>` +
    `<path d="M18 40 Q16 30 28 28 H52 Q64 30 62 40 L64 60 Q40 68 16 60 Z" fill="${coat}" ${O(4.5)}/>` +  // coat
    `<path d="M40 30 V62" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.7"/>` +
    `<circle cx="40" cy="20" r="16" fill="#ffd8b0" ${O(4.5)}/>` +                                        // head
    `<path d="M24 18 Q24 2 40 2 Q56 2 56 18 Q48 12 40 12 Q32 12 24 18 Z" fill="#ffd166" ${O(4)}/>` +     // beanie
    `<circle cx="40" cy="2" r="5" fill="#ef476f" ${O(3)}/>` +
    `<rect x="27" y="14" width="26" height="10" rx="5" fill="#8ecae6" ${O(3.5)}/><path d="M31 17 H36" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>` +  // goggles
    `<path d="M35 29 Q40 32 45 29" fill="none" ${O(3)}/><circle cx="30" cy="27" r="2.6" fill="#ff8fab"/><circle cx="50" cy="27" r="2.6" fill="#ff8fab"/>`);
  const SKIER = { w: 80, h: 100, foot: [40, 92], head: [40, 4], headW: 36 };

  // ---- Fluff, the snow buddy ----
  // a round puff with bumps all round (an outline of little arcs), blue ear-muffs, big shiny eyes, rosy cheeks
  function fluffEdge(cx, cy, r, n) {
    let d = '';
    for (let i = 0; i <= n; i++) {
      const a = i / n * Math.PI * 2, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      if (i === 0) { d += `M${x.toFixed(1)} ${y.toFixed(1)}`; continue; }
      const m = (i - 0.5) / n * Math.PI * 2, qx = cx + Math.cos(m) * (r + 9), qy = cy + Math.sin(m) * (r + 9);
      d += ` Q${qx.toFixed(1)} ${qy.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    return d + ' Z';
  }
  const FLUFF_FACE = (mouth) =>
    `<ellipse cx="44" cy="54" rx="11" ry="13" fill="${INK}"/><ellipse cx="76" cy="54" rx="11" ry="13" fill="${INK}"/>` +
    `<circle cx="48" cy="49" r="4.5" fill="#fff"/><circle cx="80" cy="49" r="4.5" fill="#fff"/><circle cx="41" cy="60" r="2" fill="#fff"/><circle cx="73" cy="60" r="2" fill="#fff"/>` +
    `<ellipse cx="30" cy="74" rx="9" ry="6" fill="#ffafcc"/><ellipse cx="90" cy="74" rx="9" ry="6" fill="#ffafcc"/>` +
    (mouth === 'open' ? `<path d="M48 72 Q60 92 72 72 Z" fill="#ef476f" ${O(4)}/><path d="M54 82 Q60 78 66 82" fill="none" stroke="#ff8fab" stroke-width="4" stroke-linecap="round"/>`
      : mouth === 'o' ? `<ellipse cx="60" cy="80" rx="7" ry="8" fill="#ef476f" ${O(4)}/>`
      : `<path d="M46 74 Q60 88 74 74" fill="none" ${O(4.5)}/>`);
  const FLUFF_BODY = (mouth) => svg(120, 120,
    `<path d="${fluffEdge(60, 64, 44, 16)}" fill="#ffffff" ${O(5)}/>` +
    `<path d="M30 40 Q60 22 90 40" fill="none" stroke="#e3f1ff" stroke-width="8" stroke-linecap="round"/>` +
    `<path d="M22 56 Q22 14 60 14 Q98 14 98 56" fill="none" stroke="#3a86ff" stroke-width="7" stroke-linecap="round"/>` +           // ear-muff band
    `<circle cx="20" cy="60" r="12" fill="#4cc9f0" ${O(4.5)}/><circle cx="100" cy="60" r="12" fill="#4cc9f0" ${O(4.5)}/>` +
    `<circle cx="17" cy="56" r="3.5" fill="#fff" opacity="0.8"/><circle cx="97" cy="56" r="3.5" fill="#fff" opacity="0.8"/>` +
    FLUFF_FACE(mouth));
  const FLUFF = { w: 120, h: 120, foot: [60, 112] };

  // ---- the places (= the levels): how the slope looks ----
  const PLACES = [
    { id: 'bunny', name: 'Bunny Hill', snow: '#f6fbff', streak: '#e3eef9', sky: '#bde0fe', len: 7000 },
    { id: 'woods', name: 'Pine Woods', snow: '#f4fbf8', streak: '#dcefe8', sky: '#a8dadc', len: 9000 },
    { id: 'flags', name: 'Flag Run', snow: '#f6fbff', streak: '#e1ecf8', sky: '#9bd0ff', len: 9000 },
    { id: 'peak', name: 'Big Mountain', snow: '#eeeaff', streak: '#dcd5fb', sky: '#5a4fcf', len: 12000, night: true },
  ];

  // a little picture of each place for the level picker (a hill with its things)
  function placeSVG(id) {
    const p = PLACES.find(x => x.id === id) || PLACES[0];
    const at = (name, x, y, s) => { const T = THINGS[name]; return `<g transform="translate(${x - T.foot[0] * s} ${y - T.foot[1] * s}) scale(${s})">${T.svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</g>`; };
    const stars = p.night ? '<circle cx="20" cy="16" r="2.5" fill="#fff"/><circle cx="60" cy="10" r="2" fill="#fff"/><circle cx="96" cy="22" r="2.5" fill="#fff"/>' : '<ellipse cx="90" cy="18" rx="16" ry="6" fill="#fff"/>';
    const things = {
      bunny: at('flake', 40, 70, 0.5) + at('flake', 62, 84, 0.5) + at('tree', 98, 66, 0.3) + at('snowman', 22, 96, 0.36),
      woods: at('tree', 20, 66, 0.36) + at('tree', 44, 56, 0.3) + at('tree', 96, 70, 0.4) + at('tree', 72, 100, 0.34) + at('flake', 50, 88, 0.45),
      flags: at('flagL', 34, 66, 0.4) + at('flagR', 70, 66, 0.4) + at('flagL', 22, 100, 0.4) + at('flagR', 58, 100, 0.4) + at('tree', 104, 80, 0.28),
      peak: at('ramp', 60, 84, 0.42) + at('tree', 18, 70, 0.32) + at('rock', 100, 104, 0.4) + at('tree', 104, 60, 0.28) + at('flake', 60, 56, 0.4),
    }[p.id];
    return svg(120, 120, `<rect width="120" height="120" fill="${p.sky}"/>${stars}` +
      `<path d="M-6 54 L30 30 L52 46 L80 22 L126 52 V126 H-6 Z" fill="${p.snow}" ${O(4)}/>` +
      `<path d="M30 30 L22 40 L34 40 Z M80 22 L72 34 L88 34 Z" fill="#fff"/>` + things);
  }
  const strip = (s) => s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  // a picture of the skier on skis (menus, stickers, results)
  function skierSVG(coat) {
    return svg(100, 110, `<path d="M18 96 L46 108 M54 108 L84 94" stroke="#ef476f" stroke-width="9" stroke-linecap="round"/><path d="M18 96 L46 108 M54 108 L84 94" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round" opacity="0.6"/>` +
      `<path d="M16 60 L10 100 M84 60 L90 100" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>` +
      `<g transform="translate(10 4)">${strip(SKIER_BODY(coat || '#ef476f'))}</g>`);
  }
  function fluffSVG(mouth) { return FLUFF_BODY(mouth || 'smile'); }

  // ---- images for the canvas (made once) ----
  const cache = {};
  function img(key, svgText, scale) {
    let im = cache[key];
    if (!im) {
      im = cache[key] = new Image();
      const w = +svgText.match(/viewBox="0 0 (\d+) (\d+)"/)[1] * (scale || 2), h = +svgText.match(/viewBox="0 0 (\d+) (\d+)"/)[2] * (scale || 2);
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText.replace('<svg ', `<svg width="${w}" height="${h}" `));
    }
    return im.complete && im.naturalWidth ? im : null;
  }
  const thingImg = (name) => img('t-' + name, THINGS[name].svg);
  const skierImg = (coat) => img('s-' + coat, SKIER_BODY(coat));
  const fluffImg = (mouth) => img('f-' + mouth, FLUFF_BODY(mouth));

  window.SkiArt = { INK, THINGS, SKIER, FLUFF, PLACES, placeSVG, skierSVG, fluffSVG, thingSVG: (n) => THINGS[n].svg, strip,
    thingImg, skierImg, fluffImg, SKIER_BODY, FLUFF_BODY };
})();
