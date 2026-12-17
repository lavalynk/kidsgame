// =====================================================================
// Feed the Animals: every drawing (20-point plan #9, Nov 29).
//
// window.FeedArt =
//   ANIMALS   - the 12 animals: { id, name, color, foods: [2 food ids], mouth: [x, y], top: y of the head top (for hats),
//               voice: { f, type, slide } (its little happy sound) }
//   FOODS     - the 13 foods: { id, name, art } (art = SVG inside a 100 x 100 box, middle at 50,50)
//   PLACES    - the 4 places (= the levels): { id, name, animals: [3 ids], sky, ground... }
//   animalSVG(id, face) - one animal as an SVG (200 x 200 box) with a face:
//               'idle' (eyes open, smile), 'blink', 'want' (big eyes, mouth wide open), 'chew' (happy eyes,
//               chewing), 'no' (eyes open, a wobbly "mm-mm" mouth), 'happy' (happy eyes, a big open smile: My House's pet)
//   layerSVG(id, part, face, noEyes) - one layer of an animal: 'tail' | 'body' | 'head' (Dec 17: the game moves them apart)
//   foodSVG(id, gray)  - one food (100 x 100); gray = a gray shape (not used yet)
//   placeSVG(id)       - the level picker's picture of a place (its 3 animals)
//
// Everything is plain SVG (thick dark outlines, bright colors, round shapes, cute faces), turned into
// pictures once by feed.js. Animals are all ORIGINAL drawings built from the same parts: a body, a
// big round head, ears, a muzzle, eyes, cheeks and a mouth (the mouth is what opens for food).
// =====================================================================
(function () {
  'use strict';
  const INK = '#2b2b2b';
  const I = `stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
  const I4 = `stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
  const NO = 'stroke="none"';

  // ---------------------------------------------------------------
  // The foods (100 x 100). No faces: they get eaten!
  // A few use the "outline pass, then fill pass" trick: every piece is first drawn with a thick
  // dark line (10 wide), then every piece is filled on top, so only the outside edge stays dark.
  // ---------------------------------------------------------------
  const twoPass = (shapes, fill) =>
    shapes.map(s => s.replace('/>', ` fill="${INK}" stroke="${INK}" stroke-width="10" stroke-linejoin="round"/>`)).join('') +
    shapes.map(s => s.replace('/>', ` fill="${fill}" ${NO}/>`)).join('');
  const FOODS = [
    { id: 'carrot', name: 'Carrot',
      art: `<ellipse cx="42" cy="20" rx="7" ry="15" fill="#57cc99" ${I4} transform="rotate(-28 42 20)"/><ellipse cx="58" cy="20" rx="7" ry="15" fill="#57cc99" ${I4} transform="rotate(28 58 20)"/><ellipse cx="50" cy="16" rx="7" ry="15" fill="#80ed99" ${I4}/>
<path d="M50 94 Q34 62 32 38 Q50 26 68 38 Q66 62 50 94 Z" fill="#ff8c42" ${I}/><path d="M40 50 H49 M53 64 H60 M43 76 H49" fill="none" ${I4}/>` },
    { id: 'strawberry', name: 'Strawberry',
      art: `<path d="M50 92 Q18 70 22 42 Q34 28 50 34 Q66 28 78 42 Q82 70 50 92 Z" fill="#ef476f" ${I}/>
<g fill="#ffe066"><ellipse cx="38" cy="50" rx="2.5" ry="4"/><ellipse cx="54" cy="46" rx="2.5" ry="4"/><ellipse cx="66" cy="56" rx="2.5" ry="4"/><ellipse cx="44" cy="66" rx="2.5" ry="4"/><ellipse cx="58" cy="72" rx="2.5" ry="4"/><ellipse cx="32" cy="62" rx="2.5" ry="4"/></g>
<path d="M50 38 L36 32 L42 24 L50 30 L58 24 L64 32 Z" fill="#57cc99" ${I4}/><path d="M50 28 V14" fill="none" ${I}/>
<ellipse cx="36" cy="44" rx="5" ry="3" fill="#fff" opacity="0.6"/>` },
    { id: 'bone', name: 'Bone',
      art: `<g transform="rotate(-24 50 50)">` + twoPass(['<rect x="24" y="43" width="52" height="14"/>', '<circle cx="24" cy="42" r="10"/>', '<circle cx="24" cy="58" r="10"/>', '<circle cx="76" cy="42" r="10"/>', '<circle cx="76" cy="58" r="10"/>'], '#fff8e7') + `</g>` },
    { id: 'cheese', name: 'Cheese',
      art: `<path d="M12 70 L86 42 L88 74 Q50 84 12 74 Z" fill="#ffd166" ${I}/><path d="M12 70 Q50 64 86 42" fill="none" ${I4}/>
<g fill="#f4a93a"><circle cx="40" cy="74" r="5"/><circle cx="62" cy="70" r="6"/><circle cx="76" cy="60" r="4"/><circle cx="28" cy="77" r="3"/></g>` },
    { id: 'apple', name: 'Apple',
      art: `<path d="M50 36 Q52 22 58 14" fill="none" ${I}/><ellipse cx="66" cy="22" rx="11" ry="6" fill="#57cc99" ${I4} transform="rotate(-25 66 22)"/>
<path d="M50 36 Q30 22 20 42 Q12 66 30 84 Q40 92 50 86 Q60 92 70 84 Q88 66 80 42 Q70 22 50 36 Z" fill="#ef476f" ${I}/>
<ellipse cx="32" cy="50" rx="6" ry="9" fill="#fff" opacity="0.55" transform="rotate(20 32 50)"/>` },
    { id: 'corn', name: 'Corn',
      art: `<ellipse cx="50" cy="44" rx="19" ry="36" fill="#ffe066" ${I}/>
<g fill="#f4c430"><circle cx="43" cy="24" r="3.5"/><circle cx="57" cy="24" r="3.5"/><circle cx="50" cy="34" r="3.5"/><circle cx="40" cy="40" r="3.5"/><circle cx="60" cy="40" r="3.5"/><circle cx="50" cy="48" r="3.5"/><circle cx="41" cy="56" r="3.5"/><circle cx="59" cy="56" r="3.5"/></g>
<path d="M50 94 Q24 86 24 50 Q36 64 50 70 Z" fill="#57cc99" ${I}/><path d="M50 94 Q76 86 76 50 Q64 64 50 70 Z" fill="#80ed99" ${I}/>` },
    { id: 'banana', name: 'Banana',
      art: `<path d="M20 28 Q24 78 78 74 Q88 72 84 64 Q44 66 32 26 Z" fill="#ffe066" ${I}/><path d="M20 28 L16 20 L26 18 L32 26" fill="#8d5524" ${I4}/>
<path d="M30 40 Q38 62 64 66" fill="none" stroke="#f4c430" stroke-width="4" stroke-linecap="round"/>` },
    { id: 'melon', name: 'Watermelon',
      art: `<path d="M8 36 A42 42 0 0 0 92 36 Z" fill="#57cc99" ${I}/><path d="M17 36 A33 33 0 0 0 83 36 Z" fill="#fff8e7" ${NO}/><path d="M21 36 A29 29 0 0 0 79 36 Z" fill="#ff6b81" ${NO}/>
<path d="M8 36 H92" fill="none" ${I}/><g fill="${INK}"><ellipse cx="36" cy="48" rx="2.5" ry="4"/><ellipse cx="50" cy="56" rx="2.5" ry="4"/><ellipse cx="64" cy="48" rx="2.5" ry="4"/><ellipse cx="44" cy="42" rx="2.5" ry="4"/><ellipse cx="57" cy="42" rx="2.5" ry="4"/></g>` },
    { id: 'peanut', name: 'Peanut',
      art: `<g transform="rotate(-30 50 50)">` + twoPass(['<ellipse cx="50" cy="30" rx="20" ry="22"/>', '<ellipse cx="50" cy="70" rx="20" ry="22"/>', '<ellipse cx="50" cy="50" rx="15" ry="14"/>'], '#d4a373') +
        `<g fill="#b07d4a"><circle cx="44" cy="24" r="2.5"/><circle cx="56" cy="32" r="2.5"/><circle cx="46" cy="38" r="2.5"/><circle cx="54" cy="64" r="2.5"/><circle cx="44" cy="72" r="2.5"/><circle cx="56" cy="78" r="2.5"/></g></g>` },
    { id: 'leaf', name: 'Leaf',
      art: `<path d="M18 82 Q14 30 70 16 Q90 12 86 22 Q80 72 18 82 Z" fill="#57cc99" ${I}/><path d="M18 82 Q46 54 76 24 M40 62 L36 44 M54 48 L54 32 M44 58 L60 58 M58 44 L72 46" fill="none" ${I4}/>` },
    { id: 'acorn', name: 'Acorn',
      art: `<path d="M50 20 V8" fill="none" ${I}/><path d="M28 52 Q30 84 50 92 Q70 84 72 52 Z" fill="#e8a660" ${I}/>
<path d="M20 52 Q20 22 50 20 Q80 22 80 52 Q50 60 20 52 Z" fill="#8d5524" ${I}/><path d="M32 34 L40 44 M48 28 L52 40 M64 32 L60 44" fill="none" stroke="#6b3d16" stroke-width="4" stroke-linecap="round"/>
<ellipse cx="40" cy="68" rx="4" ry="7" fill="#fff" opacity="0.5"/>` },
    { id: 'bread', name: 'Bread',
      art: `<path d="M16 84 V44 Q8 18 50 16 Q92 18 84 44 V84 Z" fill="#c68b59" ${I}/><path d="M25 78 V44 Q18 26 50 24 Q82 26 75 44 V78 Z" fill="#ffe8b8" ${NO}/>
<g fill="#e9c98f"><circle cx="40" cy="44" r="3"/><circle cx="58" cy="52" r="3"/><circle cx="46" cy="64" r="3"/></g>` },
    { id: 'fish', name: 'Fish',
      art: `<path d="M70 50 L92 32 L90 68 Z" fill="#118ab2" ${I}/><ellipse cx="46" cy="50" rx="34" ry="22" fill="#4cc9f0" ${I}/>
<path d="M52 38 Q60 50 52 62" fill="none" ${I4}/><circle cx="28" cy="46" r="5" fill="${INK}"/><circle cx="29.6" cy="44.4" r="1.8" fill="#fff"/>` },
  ];
  const foodById = {}; FOODS.forEach(f => (foodById[f.id] = f));

  // ---------------------------------------------------------------
  // The animals (200 x 200 box). Shared spots: head middle 100,92 (r 56), eyes 80/120,84,
  // cheeks 66/134,106, body below. Each animal adds its own ears, muzzle and bits.
  //   back  = drawn first (tail, spikes, shell, ears behind the head)
  //   front = drawn after the head (floppy ears, a mask, spots)
  //   face  = drawn after the eyes' area is ready (muzzle, nose, beak...), before eyes + mouth
  //   mouth = where the mouth is (the food goes here)
  // ---------------------------------------------------------------
  const HEAD = (fill, rx = 56, ry = 54) => `<ellipse cx="100" cy="92" rx="${rx}" ry="${ry}" fill="${fill}" ${I}/>`;
  const BODY = (fill, belly) => `<ellipse cx="100" cy="166" rx="46" ry="30" fill="${fill}" ${I}/>` +
    (belly ? `<ellipse cx="100" cy="172" rx="26" ry="18" fill="${belly}" ${NO}/>` : '') +
    `<ellipse cx="76" cy="192" rx="17" ry="9" fill="${fill}" ${I}/><ellipse cx="124" cy="192" rx="17" ry="9" fill="${fill}" ${I}/>`;
  const MUZZLE = (fill, y = 110, rx = 28, ry = 19) => `<ellipse cx="100" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${I4}/>`;
  const NOSE = (fill = INK, y = 100, rx = 8, ry = 6) => `<ellipse cx="100" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${I4}/>`;
  const POINT_EAR = (x, rot, fill, inner) => `<g transform="rotate(${rot} ${x} 52)"><path d="M${x - 20} 66 L${x} 18 L${x + 20} 66 Z" fill="${fill}" ${I}/>` +
    (inner ? `<path d="M${x - 10} 60 L${x} 34 L${x + 10} 60 Z" fill="${inner}" ${NO}/>` : '') + `</g>`;
  const ROUND_EAR = (x, y, r, fill, inner) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${I}/>` + (inner ? `<circle cx="${x}" cy="${y}" r="${r * 0.55}" fill="${inner}" ${NO}/>` : '');

  const ANIMALS = [
    { id: 'bunny', name: 'Bunny', color: '#f4f1ee', foods: ['carrot', 'strawberry'], voice: { f: 880, type: 'triangle', slide: 1.4 },
      back: `<ellipse cx="74" cy="34" rx="15" ry="38" fill="#f4f1ee" ${I} transform="rotate(-12 74 34)"/><ellipse cx="74" cy="36" rx="7" ry="27" fill="#ffb3c6" ${NO} transform="rotate(-12 74 36)"/>
<ellipse cx="126" cy="34" rx="15" ry="38" fill="#f4f1ee" ${I} transform="rotate(12 126 34)"/><ellipse cx="126" cy="36" rx="7" ry="27" fill="#ffb3c6" ${NO} transform="rotate(12 126 36)"/>`,
      head: '#f4f1ee', body: '#f4f1ee', belly: '#ffffff',
      face: `${NOSE('#ff8fab', 102, 7, 5)}`, mouth: [100, 116], top: 40 },
    { id: 'puppy', name: 'Puppy', color: '#e0a96d', foods: ['bone', 'cheese'], voice: { f: 520, type: 'square', slide: 1.25 },
      tail: `<path d="M138 150 Q170 130 164 112" fill="none" stroke="${INK}" stroke-width="16" stroke-linecap="round"/><path d="M138 150 Q170 130 164 112" fill="none" stroke="#e0a96d" stroke-width="7" stroke-linecap="round"/>`, tailAt: [136, 152],
      head: '#e0a96d', body: '#e0a96d', belly: '#f7dcb4',
      front: `<ellipse cx="46" cy="96" rx="17" ry="34" fill="#8d5524" ${I} transform="rotate(18 46 96)"/><ellipse cx="154" cy="96" rx="17" ry="34" fill="#8d5524" ${I} transform="rotate(-18 154 96)"/>
<ellipse cx="134" cy="60" rx="13" ry="10" fill="#c98a4b" ${NO}/>`,
      face: `${MUZZLE('#f7dcb4', 112, 30, 20)}${NOSE(INK, 102, 10, 7)}`, mouth: [100, 120], top: 40 },
    { id: 'piggy', name: 'Piggy', color: '#ffb3c6', foods: ['apple', 'corn'], voice: { f: 260, type: 'sawtooth', slide: 0.7 },
      back: `${POINT_EAR(62, -24, '#ffb3c6', '#ff8fab')}${POINT_EAR(138, 24, '#ffb3c6', '#ff8fab')}`,
      head: '#ffb3c6', body: '#ffb3c6', belly: '#ffc8d6',
      face: `<ellipse cx="100" cy="106" rx="22" ry="15" fill="#ff8fab" ${I4}/><ellipse cx="92" cy="106" rx="4" ry="6" fill="#b5476a"/><ellipse cx="108" cy="106" rx="4" ry="6" fill="#b5476a"/>`, mouth: [100, 130], top: 40 },
    { id: 'monkey', name: 'Monkey', color: '#a0613a', foods: ['banana', 'melon'], voice: { f: 700, type: 'square', slide: 1.6 },
      tail: `<path d="M140 166 Q182 160 178 128 Q176 112 162 116" fill="none" stroke="${INK}" stroke-width="15" stroke-linecap="round"/><path d="M140 166 Q182 160 178 128 Q176 112 162 116" fill="none" stroke="#a0613a" stroke-width="6" stroke-linecap="round"/>`, tailAt: [138, 166],
      back: `${ROUND_EAR(42, 92, 18, '#a0613a', '#f2c9a0')}${ROUND_EAR(158, 92, 18, '#a0613a', '#f2c9a0')}`,
      head: '#a0613a', body: '#a0613a', belly: '#f2c9a0',
      front: `<path d="M100 66 Q78 50 64 66 Q52 84 64 100 Q70 132 100 134 Q130 132 136 100 Q148 84 136 66 Q122 50 100 66 Z" fill="#f2c9a0" ${I4}/>`,
      face: `<ellipse cx="94" cy="104" rx="3" ry="2.4" fill="${INK}"/><ellipse cx="106" cy="104" rx="3" ry="2.4" fill="${INK}"/>`, mouth: [100, 118], top: 40 },
    { id: 'elephant', name: 'Elephant', color: '#a8b8c8', foods: ['peanut', 'banana'], voice: { f: 330, type: 'sawtooth', slide: 1.8 },
      back: `<ellipse cx="38" cy="92" rx="34" ry="42" fill="#a8b8c8" ${I}/><ellipse cx="40" cy="92" rx="20" ry="28" fill="#f6c1cc" ${NO}/>
<ellipse cx="162" cy="92" rx="34" ry="42" fill="#a8b8c8" ${I}/><ellipse cx="160" cy="92" rx="20" ry="28" fill="#f6c1cc" ${NO}/>`,
      head: '#a8b8c8', body: '#a8b8c8', belly: '#c3cfdb',
      // the trunk curls up to the side, so the mouth under it shows
      face: `<path d="M100 96 Q98 130 116 134 Q130 136 130 122" fill="none" stroke="${INK}" stroke-width="24" stroke-linecap="round"/><path d="M100 96 Q98 130 116 134 Q130 136 130 122" fill="none" stroke="#a8b8c8" stroke-width="14" stroke-linecap="round"/>
<path d="M104 112 H96 M104 122 H98" fill="none" stroke="#8a9aab" stroke-width="3" stroke-linecap="round"/>`, mouth: [78, 120], top: 40 },
    { id: 'giraffe', name: 'Giraffe', color: '#ffd166', foods: ['leaf', 'apple'], voice: { f: 600, type: 'triangle', slide: 1.3 },
      back: `<path d="M84 46 V20 M116 46 V20" fill="none" stroke="${INK}" stroke-width="14" stroke-linecap="round"/><path d="M84 46 V20 M116 46 V20" fill="none" stroke="#c98a4b" stroke-width="6" stroke-linecap="round"/>
<circle cx="84" cy="18" r="9" fill="#8d5524" ${I4}/><circle cx="116" cy="18" r="9" fill="#8d5524" ${I4}/>
<ellipse cx="46" cy="70" rx="20" ry="10" fill="#ffd166" ${I} transform="rotate(-24 46 70)"/><ellipse cx="154" cy="70" rx="20" ry="10" fill="#ffd166" ${I} transform="rotate(24 154 70)"/>`,
      head: '#ffd166', body: '#ffd166', belly: '#ffe9a8',
      front: `<g fill="#e09a3e"><ellipse cx="66" cy="62" rx="9" ry="7"/><ellipse cx="134" cy="60" rx="8" ry="6"/><ellipse cx="146" cy="88" rx="6" ry="8"/><ellipse cx="54" cy="92" rx="5" ry="7"/></g>
`, bodyFront: `<g fill="#e09a3e"><ellipse cx="78" cy="160" rx="9" ry="7"/><ellipse cx="120" cy="156" rx="8" ry="6"/></g>`,
      face: `${MUZZLE('#ffe9a8', 114, 32, 21)}<ellipse cx="90" cy="108" rx="3.5" ry="3" fill="${INK}"/><ellipse cx="110" cy="108" rx="3.5" ry="3" fill="${INK}"/>`, mouth: [100, 122], top: 44 },
    { id: 'squirrel', name: 'Squirrel', color: '#e8833a', foods: ['acorn', 'peanut'], voice: { f: 980, type: 'square', slide: 1.2 },
      tail: `<path d="M136 176 Q190 170 186 110 Q184 70 156 70 Q136 76 150 100 Q166 130 136 150 Z" fill="#e8833a" ${I}/><path d="M160 84 Q176 96 172 122" fill="none" stroke="#f6b26b" stroke-width="8" stroke-linecap="round"/>`, tailAt: [136, 166],
      back: `${POINT_EAR(64, -14, '#e8833a', '#ffc8a8')}${POINT_EAR(136, 14, '#e8833a', '#ffc8a8')}`,
      head: '#e8833a', body: '#e8833a', belly: '#ffe3c4',
      face: `${MUZZLE('#ffe3c4', 112, 26, 18)}${NOSE('#8d3b1c', 104, 7, 5)}`, mouth: [100, 120], top: 40 },
    { id: 'hedgehog', name: 'Hedgehog', color: '#f3d9b1', foods: ['apple', 'strawberry'], voice: { f: 760, type: 'triangle', slide: 0.8 },
      // spikes: a zigzag crown round the head
      back: `<path d="M34 120 L22 98 L40 92 L30 66 L52 68 L50 42 L70 52 L78 26 L94 44 L106 22 L116 44 L132 28 L136 54 L156 46 L152 70 L174 70 L162 92 L180 100 L166 122 Z" fill="#8d5524" ${I}/>
`, tail: `<path d="M134 150 L160 142 L150 160 L166 168 L140 172 Z" fill="#8d5524" ${I}/>`, tailAt: [136, 162],
      head: '#f3d9b1', body: '#f3d9b1', belly: '#fbecd6', hx: 50, hy: 48,
      face: `${NOSE(INK, 108, 9, 7)}`, mouth: [100, 120], top: 46 },
    { id: 'raccoon', name: 'Raccoon', color: '#a3a9b0', foods: ['corn', 'cheese'], voice: { f: 640, type: 'square', slide: 0.85 },
      tail: `<path d="M140 168 Q186 164 180 124" fill="none" stroke="${INK}" stroke-width="26" stroke-linecap="round"/><path d="M140 168 Q186 164 180 124" fill="none" stroke="#a3a9b0" stroke-width="16" stroke-linecap="round"/>
<path d="M166 160 L176 150 M174 142 L184 138" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>`, tailAt: [138, 168],
      back: `${POINT_EAR(62, -18, '#a3a9b0', '#5a6068')}${POINT_EAR(138, 18, '#a3a9b0', '#5a6068')}`,
      head: '#a3a9b0', body: '#a3a9b0', belly: '#e9ecef',
      // the mask: two dark patches round the eyes (the eyes get a white ring so they still show)
      front: `<path d="M48 88 Q56 66 82 70 Q100 74 100 86 Q100 74 118 70 Q144 66 152 88 Q140 104 118 100 Q100 98 100 92 Q100 98 82 100 Q60 104 48 88 Z" fill="#4a4f57" ${I4}/>
<circle cx="80" cy="84" r="13" fill="#fff" ${NO}/><circle cx="120" cy="84" r="13" fill="#fff" ${NO}/>`,
      face: `${MUZZLE('#e9ecef', 114, 24, 16)}${NOSE(INK, 106, 8, 6)}`, mouth: [100, 122], top: 40 },
    { id: 'duck', name: 'Duck', color: '#ffe066', foods: ['corn', 'bread'], voice: { f: 420, type: 'square', slide: 0.6 }, duck: true,
      tail: `<path d="M136 160 L164 144 L156 170 Z" fill="#ffe066" ${I}/>`, tailAt: [138, 162],
      head: '#ffe066', body: '#ffe066', belly: '#fff3b0',
      front: `<path d="M98 40 Q92 24 102 20 Q100 30 110 34" fill="none" ${I}/>`,
      face: '', mouth: [100, 114], top: 42 },
    { id: 'kitty', name: 'Kitty', color: '#ffb347', foods: ['fish', 'cheese'], voice: { f: 820, type: 'triangle', slide: 0.75 },
      tail: `<path d="M140 164 Q180 166 174 130 Q172 116 160 120" fill="none" stroke="${INK}" stroke-width="15" stroke-linecap="round"/><path d="M140 164 Q180 166 174 130 Q172 116 160 120" fill="none" stroke="#ffb347" stroke-width="6" stroke-linecap="round"/>`, tailAt: [138, 164],
      back: `${POINT_EAR(60, -16, '#ffb347', '#ffc8dd')}${POINT_EAR(140, 16, '#ffb347', '#ffc8dd')}`,
      head: '#ffb347', body: '#ffb347', belly: '#ffe3c4',
      front: `<path d="M100 40 V54 M88 42 L92 54 M112 42 L108 54" fill="none" stroke="#e8833a" stroke-width="6" stroke-linecap="round"/>`,
      face: `${NOSE('#ff8fab', 104, 7, 5)}<path d="M66 104 H38 M66 112 L40 120 M134 104 H162 M134 112 L160 120" fill="none" ${I4}/>`, mouth: [100, 116], top: 42 },
    { id: 'turtle', name: 'Turtle', color: '#7bd389', foods: ['leaf', 'strawberry'], voice: { f: 300, type: 'triangle', slide: 1.15 },
      // the shell sits behind, the head pokes out in front
      shell: `<path d="M30 190 Q30 120 100 118 Q170 120 170 190 Z" fill="#6a994e" ${I}/><path d="M70 136 L100 126 L130 136 L130 166 L100 176 L70 166 Z M70 136 L46 156 M130 136 L154 156 M100 176 V190 M70 166 L52 186 M130 166 L148 186" fill="#86b862" ${I4}/>`,
      head: '#7bd389', body: null, hx: 50, hy: 46,
      face: `<circle cx="92" cy="104" r="2.4" fill="${INK}"/><circle cx="108" cy="104" r="2.4" fill="${INK}"/>`, mouth: [100, 118], top: 46 },
  ];
  const animalById = {}; ANIMALS.forEach(a => (animalById[a.id] = a));

  // ---- eyes + mouths ----
  function eyes(face, cover) {
    let s = '';
    for (const ex of [80, 120]) {
      const ey = 84;
      if (face === 'chew' || face === 'happy') s += `<path d="M${ex - 9} ${ey + 3} Q${ex} ${ey - 8} ${ex + 9} ${ey + 3}" fill="none" ${I}/>`;
      else if (face === 'blink') s += `<path d="M${ex - 9} ${ey} Q${ex} ${ey + 5} ${ex + 9} ${ey}" fill="none" ${I}/>`;
      else if (face === 'want') s += `<circle cx="${ex}" cy="${ey}" r="11.5" fill="${INK}"/><circle cx="${ex + 3.5}" cy="${ey - 3.5}" r="4.4" fill="#fff"/><circle cx="${ex - 3.5}" cy="${ey + 4}" r="1.9" fill="#fff"/>`;
      else s += `<circle cx="${ex}" cy="${ey}" r="9" fill="${INK}"/><circle cx="${ex + 3}" cy="${ey - 3}" r="3.4" fill="#fff"/>`;
    }
    return s;
  }
  function cheeks(face) {
    const r = face === 'chew' || face === 'happy' ? 1.35 : 1;
    return `<ellipse cx="64" cy="106" rx="${10 * r}" ry="${6.5 * r}" fill="#ff8fab" opacity="0.75"/><ellipse cx="136" cy="106" rx="${10 * r}" ry="${6.5 * r}" fill="#ff8fab" opacity="0.75"/>`;
  }
  function mouth(a, face) {
    const [x, y] = a.mouth;
    if (a.duck) {
      // the duck's beak IS its mouth
      if (face === 'want') return `<path d="M72 106 Q100 132 128 106 Q118 132 100 134 Q82 132 72 106 Z" fill="#f77f00" ${I}/><ellipse cx="100" cy="114" rx="17" ry="9" fill="#6b2737" ${NO}/>
<ellipse cx="100" cy="99" rx="31" ry="11" fill="#ff9f1c" ${I}/><circle cx="92" cy="97" r="2" fill="${INK}"/><circle cx="108" cy="97" r="2" fill="${INK}"/>`;
      if (face === 'happy') return `<ellipse cx="100" cy="112" rx="30" ry="13" fill="#ff9f1c" ${I}/><path d="M76 110 Q100 130 124 110" fill="#6b2737" ${I4}/><circle cx="92" cy="103" r="2" fill="${INK}"/><circle cx="108" cy="103" r="2" fill="${INK}"/>`;
      const mid = face === 'chew' ? `<path d="M80 112 Q90 118 100 112 Q110 118 120 112" fill="none" ${I4}/>` : face === 'no' ? `<path d="M80 114 Q90 108 100 114 Q110 120 120 114" fill="none" ${I4}/>` : `<path d="M78 110 Q100 122 122 110" fill="none" ${I4}/>`;
      return `<ellipse cx="100" cy="112" rx="30" ry="12" fill="#ff9f1c" ${I}/>${mid}<circle cx="92" cy="104" r="2" fill="${INK}"/><circle cx="108" cy="104" r="2" fill="${INK}"/>`;
    }
    if (face === 'want') return `<ellipse cx="${x}" cy="${y + 3}" rx="15" ry="13" fill="#6b2737" ${I4}/><ellipse cx="${x}" cy="${y + 9}" rx="9" ry="4.5" fill="#ff7a90"/>`;
    // (Dec 8, My House's pet) 'happy' = happy eyes + a big open smile
    if (face === 'happy') return `<path d="M${x - 13} ${y - 2} Q${x} ${y + 18} ${x + 13} ${y - 2} Z" fill="#6b2737" ${I4}/><ellipse cx="${x}" cy="${y + 7}" rx="6" ry="3.5" fill="#ff7a90"/>`;
    if (face === 'chew') return `<path d="M${x - 11} ${y} Q${x - 5.5} ${y + 6} ${x} ${y} Q${x + 5.5} ${y + 6} ${x + 11} ${y}" fill="none" ${I4}/>`;
    if (face === 'no') return `<path d="M${x - 10} ${y + 3} Q${x - 5} ${y - 3} ${x} ${y + 3} Q${x + 5} ${y + 9} ${x + 10} ${y + 3}" fill="none" ${I4}/>`;
    return `<path d="M${x - 10} ${y - 1} Q${x} ${y + 9} ${x + 10} ${y - 1}" fill="none" ${I4}/>`;
  }
  // one whole animal, with a face
  function animalSVG(id, face = 'idle') {
    const a = animalById[id] || ANIMALS[0];
    const inner = (a.tail || '') + layerInner(a, 'body') + layerInner(a, 'head', face);
    return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
  }
  // (Dec 17, visual polish) the same animal in 3 layers, so the game can move them apart (same 200 x 200 box):
  //   'tail' (wags round a.tailAt), 'body' (breathes), 'head' (ears, head, face: tips round the neck at 100,140).
  //   noEyes = the head without its open eyes (the game draws eyes that look at the food); only for 'idle' + 'want'.
  function layerInner(a, part, face = 'idle', noEyes) {
    if (part === 'tail') return a.tail || '';
    if (part === 'body') return (a.shell || '') + (a.body ? BODY(a.body, a.belly) : '') + (a.bodyFront || '');
    return (a.back || '') + HEAD(a.head, a.hx || 56, a.hy || 54) + (a.front || '') + (a.face || '') +
      cheeks(face) + (noEyes ? '' : eyes(face)) + mouth(a, face);
  }
  function layerSVG(id, part, face, noEyes) {
    const a = animalById[id] || ANIMALS[0];
    return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">${layerInner(a, part, face, noEyes)}</svg>`;
  }
  const NECK = [100, 140], EYES = [[80, 84], [120, 84]];
  const inner = (svg) => svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  function foodSVG(id) {
    const f = foodById[id] || FOODS[0];
    return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">${f.art}</svg>`;
  }

  // ---------------------------------------------------------------
  // The places (the levels). Colors for the painted backgrounds (feed.js paints them).
  // ---------------------------------------------------------------
  const PLACES = [
    { id: 'farm', name: 'Farm', animals: ['bunny', 'puppy', 'piggy'], extra: ['carrot', 'apple', 'bone'],
      sky: ['#8fd8ff', '#d9f4ff'], hill: '#9ee07f', ground: '#7bd389', ground2: '#68c37a' },
    { id: 'jungle', name: 'Jungle', animals: ['monkey', 'elephant', 'giraffe'], extra: ['banana', 'leaf', 'melon'],
      sky: ['#9ee6c2', '#e3fff0'], hill: '#4fb477', ground: '#6ab04c', ground2: '#5a9e40' },
    { id: 'woods', name: 'Woods', animals: ['squirrel', 'hedgehog', 'raccoon'], extra: ['acorn', 'apple', 'corn'],
      sky: ['#ffd6a5', '#fff1dc'], hill: '#a3c76b', ground: '#93b95a', ground2: '#83a94c' },
    { id: 'pond', name: 'Pond', animals: ['duck', 'kitty', 'turtle'], extra: ['fish', 'bread', 'leaf'],
      sky: ['#a9d6ff', '#e6f4ff'], hill: '#8fd18a', ground: '#7bd389', ground2: '#68c37a', water: true },
  ];
  // the level picker's picture: the place's colors + its 3 animals
  function placeSVG(id) {
    const p = PLACES.find(q => q.id === id) || PLACES[0];
    const an = p.animals.map((aid, i) => `<g transform="translate(${-6 + i * 52} ${i === 1 ? 4 : 18}) scale(0.4)">${inner(animalSVG(aid, i === 1 ? 'want' : 'idle'))}</g>`).join('');
    return `<svg viewBox="0 0 160 120" xmlns="http://www.w3.org/2000/svg"><rect width="160" height="120" fill="${p.sky[0]}"/>` +
      `<path d="M0 84 Q80 66 160 84 V120 H0 Z" fill="${p.ground}" ${NO}/>` + (p.water ? `<ellipse cx="80" cy="104" rx="70" ry="12" fill="#4cc9f0"/>` : '') + an + `</svg>`;
  }

  window.FeedArt = { ANIMALS, FOODS, PLACES, animalById, foodById, animalSVG, layerSVG, NECK, EYES, INK, foodSVG, placeSVG, inner };
})();
