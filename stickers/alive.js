// =====================================================================
// Stickers come alive (Dec 11, Keith's 20-point plan #14).
//
// Tap a sticker you have in the Sticker Book: it opens big, DANCES and makes
// ITS OWN SOUND (the wheel spins with a "vroom", the piggy wiggles and oinks,
// the bee shakes and buzzes...). Tap it again for another dance.
// Plus a "sticker of the day": every day one of your stickers is picked (the same
// one all day); it sits at the top of the book with a bouncing star, and opens
// with a party (it dances twice, confetti).
//
// Loaded by stickers/index.html before book.js. book.js uses:
//   StickerAlive.stage(sticker, opt)  -> { canvas, dance(), stop() }
//        a square canvas (a `live` row in the canvas menu) where the sticker
//        stands on a little shadow, breathes, and dances when dance() is called
//        (opt.party = the sticker of the day: a bigger dance + confetti bits)
//   StickerAlive.play(sticker)       its sound
//   StickerAlive.today()             today's sticker: { s, have, day }
//   StickerAlive.STAR                the little star badge (sticker of the day)
//
// Every sticker has an entry in MOVES:  id: [dance, sound, bits]
//   dance = how it moves (DANCES), sound = SOUNDS, bits = what flies out (BITS).
// A new game's 4 stickers need 4 lines there (the test checks every sticker has one).
// Calm motion (Arcade.calm()): a small hop only, no spinning or shaking, fewer bits.
// =====================================================================
(function () {
  'use strict';
  const ST = Arcade.stickers, AU = Arcade.audio;

  // ---------- the sounds ----------
  // Little recipes made from the kit's tone() and noise() (arcade/shared.js), like Arcade.sfx.
  const T = (f, l, o) => AU.tone(f, l, o);
  const N = (l, o) => AU.noise(l, o);
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);                 // a MIDI note -> its pitch
  // a little tune: notes (MIDI, null = rest), one every `gap` seconds
  const tune = (notes, gap, o = {}) => notes.forEach((m, i) => { if (m != null) T(hz(m), o.len || gap * 1.6, Object.assign({ type: 'triangle', vol: 0.2 }, o, { delay: i * gap })); });
  const SOUNDS = {
    vroom: () => { T(90, 0.7, { slide: 260, type: 'sawtooth', vol: 0.14, filter: 900, vib: 0.05, vibRate: 28 }); T(180, 0.7, { slide: 520, type: 'square', vol: 0.05, filter: 1400 }); },
    zoom: () => { T(160, 0.35, { slide: 620, type: 'sawtooth', vol: 0.12, filter: 1600 }); T(620, 0.4, { delay: 0.32, slide: 200, type: 'sawtooth', vol: 0.1, filter: 1600 }); N(0.5, { filter: 'bandpass', freq: 800, sweep: 3000, vol: 0.12 }); },
    honk: () => { T(415, 0.14, { type: 'square', vol: 0.13, filter: 2000 }); T(415, 0.22, { delay: 0.2, type: 'square', vol: 0.13, filter: 2000 }); },
    beeps: () => tune([84, 79, 88, 84], 0.11, { type: 'square', vol: 0.09, filter: 3000, len: 0.09 }),
    lights: () => { [0, 0.3, 0.6].forEach(d => T(660, 0.14, { delay: d, type: 'square', vol: 0.1, filter: 2500 })); T(1320, 0.4, { delay: 0.95, type: 'square', vol: 0.12, filter: 3000 }); },
    knock: () => { T(1100, 0.08, { type: 'triangle', vol: 0.2 }); T(1100, 0.08, { delay: 0.16, type: 'triangle', vol: 0.2 }); T(1480, 0.2, { delay: 0.32, type: 'sine', vol: 0.12 }); },
    boing: () => AU.sfx('spring'),
    bigboing: () => T(110, 0.6, { slide: 420, type: 'triangle', vol: 0.32, vib: 0.12, vibRate: 14 }),
    bounce: () => [0, 0.32, 0.56, 0.74].forEach((d, i) => { T(180, 0.1, { delay: d, slide: 70, type: 'sine', vol: 0.36 - i * 0.07 }); N(0.04, { delay: d, freq: 700, vol: 0.1 }); }),
    swish: () => AU.sfx('swish'),
    whoosh: () => AU.sfx('whoosh'),
    paper: () => { N(0.12, { filter: 'highpass', freq: 3000, vol: 0.14 }); N(0.16, { delay: 0.18, filter: 'highpass', freq: 2400, vol: 0.12 }); },
    thunk: () => { T(120, 0.12, { slide: 60, type: 'sine', vol: 0.4 }); N(0.05, { freq: 1200, vol: 0.15 }); T(900, 0.3, { delay: 0.05, type: 'triangle', vol: 0.06, vib: 0.03, vibRate: 30 }); },
    pop: () => AU.sfx('pop'),
    squeak: () => { T(1800, 0.08, { slide: 2600, type: 'sine', vol: 0.14 }); T(2000, 0.1, { delay: 0.14, slide: 2900, type: 'sine', vol: 0.14 }); },
    fire: () => { N(0.6, { filter: 'bandpass', freq: 600, sweep: 2400, q: 0.7, vol: 0.2 }); for (let i = 0; i < 6; i++) N(0.025, { delay: 0.05 + i * 0.09, filter: 'highpass', freq: 2500, vol: 0.16 }); },
    rustle: () => { for (let i = 0; i < 4; i++) N(0.1, { delay: i * 0.12, filter: 'bandpass', freq: 2500 + i * 300, q: 1.2, vol: 0.12 }); },
    monkey: () => { T(500, 0.14, { slide: 900, type: 'sine', vol: 0.2 }); T(560, 0.16, { delay: 0.2, slide: 1000, type: 'sine', vol: 0.2 }); T(620, 0.22, { delay: 0.4, slide: 1200, type: 'sine', vol: 0.2 }); },
    chime: () => tune([84, 88, 91, 96], 0.14, { type: 'sine', vol: 0.14, len: 0.7 }),
    rise: () => { T(300, 0.7, { slide: 1200, type: 'sine', vol: 0.16, vib: 0.02, vibRate: 7 }); AU.sfx('sparkle'); },
    coins: () => [0, 0.09, 0.18, 0.27, 0.36].forEach((d, i) => { T(988 + i * 60, 0.06, { delay: d, type: 'square', vol: 0.12, filter: 4500 }); T(1319 + i * 80, 0.18, { delay: d + 0.05, type: 'square', vol: 0.12, filter: 4500 }); }),
    ticks: () => { for (let i = 0; i < 6; i++) T(i % 2 ? 1500 : 1900, 0.03, { delay: i * 0.12, type: 'triangle', vol: 0.12 }); AU.sfx('sparkle'); },
    hippo: () => { T(110, 0.35, { slide: 80, type: 'sawtooth', vol: 0.12, filter: 500, vib: 0.06, vibRate: 12 }); T(95, 0.4, { delay: 0.35, slide: 70, type: 'sawtooth', vol: 0.12, filter: 500, vib: 0.06, vibRate: 12 }); N(0.4, { delay: 0.75, filter: 'bandpass', freq: 1800, sweep: 500, vol: 0.2 }); },
    rocket: () => { AU.sfx('boost'); N(0.9, { delay: 0.1, freq: 500, vol: 0.12 }); },
    wobble: () => T(523, 1, { slide: 700, type: 'sine', vol: 0.16, vib: 0.06, vibRate: 5 }),
    alien: () => { T(700, 0.15, { slide: 1400, type: 'square', vol: 0.08, filter: 2500 }); T(1400, 0.15, { delay: 0.17, slide: 500, type: 'square', vol: 0.08, filter: 2500 }); T(900, 0.25, { delay: 0.34, slide: 1800, type: 'sine', vol: 0.12, vib: 0.05, vibRate: 20 }); },
    star: () => { AU.sfx('star'); T(2637, 0.6, { delay: 0.3, slide: 1200, type: 'sine', vol: 0.06 }); },
    abc: () => tune([60, 60, 67, 67, 69, 69, 67], 0.16),             // (a well-known old nursery tune, public domain)
    three: () => [0, 0.3, 0.6].forEach((d, i) => T(hz(72 + i * 4), 0.18, { delay: d, type: 'triangle', vol: 0.22 })),
    scribble: () => { for (let i = 0; i < 5; i++) N(0.08, { delay: i * 0.1, filter: 'bandpass', freq: 1500 + (i % 2) * 900, q: 2, vol: 0.14 }); },
    ding: () => { T(1568, 0.6, { type: 'sine', vol: 0.18 }); T(3136, 0.4, { type: 'sine', vol: 0.05 }); T(1175, 0.7, { delay: 0.25, type: 'sine', vol: 0.16 }); },
    bloop: () => [0, 0.12, 0.24].forEach((d, i) => T(300 + i * 140, 0.1, { delay: d, slide: 900 + i * 200, type: 'sine', vol: 0.22 })),
    rainbow: () => tune([60, 62, 64, 65, 67, 69, 71, 72], 0.08, { type: 'sine', vol: 0.15, len: 0.3 }),
    jingle: () => { for (let i = 0; i < 5; i++) T(2200 + (i % 3) * 400, 0.12, { delay: i * 0.07, type: 'triangle', vol: 0.08, vib: 0.01, vibRate: 40 }); },
    sparkle: () => { AU.sfx('sparkle'); AU.sfx('star'); },
    bloom: () => { tune([67, 71, 74, 79], 0.1, { type: 'sine', vol: 0.15, len: 0.4 }); T(400, 0.3, { slide: 900, type: 'sine', vol: 0.12 }); },
    buzz: () => T(200, 1, { slide: 240, type: 'sawtooth', vol: 0.08, filter: 1400, vib: 0.08, vibRate: 32 }),
    bubbles: () => { for (let i = 0; i < 5; i++) T(400 + Math.random() * 400, 0.08, { delay: i * 0.1, slide: 1400, type: 'sine', vol: 0.16 }); },
    plop: () => { T(600, 0.12, { slide: 200, type: 'sine', vol: 0.3 }); N(0.3, { delay: 0.05, filter: 'bandpass', freq: 1600, sweep: 500, vol: 0.18 }); },
    waves: () => { N(1.1, { filter: 'bandpass', freq: 500, sweep: 1500, q: 0.6, vol: 0.18 }); N(0.9, { delay: 0.5, filter: 'bandpass', freq: 1200, sweep: 400, q: 0.6, vol: 0.14 }); },
    note: () => tune([72, 76, 79, 84], 0.13, { type: 'triangle', vol: 0.2 }),
    chord: () => { tune([60, 64, 67, 72], 0.07, { type: 'triangle', vol: 0.16, len: 0.9 }); tune([48], 0.1, { type: 'sine', vol: 0.2, len: 1 }); },
    drum: () => { for (let i = 0; i < 8; i++) N(0.06, { delay: i * 0.06, filter: 'bandpass', freq: 1800, vol: 0.12 + i * 0.01 }); T(90, 0.3, { delay: 0.5, slide: 45, type: 'sine', vol: 0.45 }); N(0.2, { delay: 0.5, freq: 3000, vol: 0.18 }); },
    tweet: () => [0, 0.16, 0.42, 0.56].forEach((d, i) => T(i < 2 ? 2400 : 2800, 0.1, { delay: d, slide: i < 2 ? 3400 : 2000, type: 'sine', vol: 0.12 })),
    putt: () => { T(1400, 0.05, { type: 'triangle', vol: 0.2 }); N(0.4, { delay: 0.05, filter: 'bandpass', freq: 600, vol: 0.06 }); T(300, 0.12, { delay: 0.55, slide: 150, type: 'sine', vol: 0.3 }); T(900, 0.12, { delay: 0.62, type: 'triangle', vol: 0.1 }); },
    tock: () => { T(1000, 0.06, { type: 'triangle', vol: 0.22 }); T(760, 0.06, { delay: 0.35, type: 'triangle', vol: 0.18 }); },
    whirr: () => N(1, { filter: 'bandpass', freq: 700, sweep: 1800, q: 2.5, vol: 0.18 }),
    magic: () => { tune([72, 76, 79, 83, 86, 91], 0.06, { type: 'sine', vol: 0.12, len: 0.4 }); AU.sfx('sparkle'); },
    clang: () => { AU.sfx('clang'); T(620, 0.5, { delay: 0.05, type: 'triangle', vol: 0.08, vib: 0.01, vibRate: 30 }); },
    blob: () => { T(160, 0.25, { slide: 90, type: 'triangle', vol: 0.3, vib: 0.1, vibRate: 10 }); T(220, 0.3, { delay: 0.28, slide: 320, type: 'triangle', vol: 0.28, vib: 0.1, vibRate: 10 }); },
    claw: () => { N(0.5, { filter: 'bandpass', freq: 900, sweep: 1300, q: 3, vol: 0.14 }); T(1300, 0.08, { delay: 0.55, type: 'triangle', vol: 0.2 }); T(950, 0.12, { delay: 0.62, type: 'triangle', vol: 0.16 }); },
    button: () => { T(200, 0.2, { slide: 120, type: 'square', vol: 0.12, filter: 900 }); tune([79, 84], 0.12, { type: 'square', vol: 0.08, filter: 3000, len: 0.18 }); },
    win: () => AU.sfx('win'),
    fanfare: () => AU.sfx('unlock'),
    crunch: () => { for (let i = 0; i < 3; i++) N(0.07, { delay: i * 0.22, filter: 'bandpass', freq: 2200, q: 0.9, vol: 0.3 }); },
    munch: () => { for (let i = 0; i < 3; i++) N(0.05, { delay: i * 0.18, filter: 'bandpass', freq: 1600, q: 1, vol: 0.22 }); T(1900, 0.1, { delay: 0.6, slide: 2700, type: 'sine', vol: 0.12 }); },
    oink: () => [0, 0.3].forEach(d => { T(240, 0.18, { delay: d, slide: 180, type: 'sawtooth', vol: 0.12, filter: 900, vib: 0.1, vibRate: 40 }); N(0.12, { delay: d, filter: 'bandpass', freq: 500, vol: 0.1 }); }),
    quack: () => [0, 0.24].forEach(d => T(560, 0.14, { delay: d, slide: 420, type: 'sawtooth', vol: 0.1, filter: 1300, vib: 0.05, vibRate: 30 })),
    penguin: () => { T(330, 0.22, { slide: 500, type: 'square', vol: 0.08, filter: 1200 }); T(500, 0.26, { delay: 0.25, slide: 330, type: 'square', vol: 0.08, filter: 1200 }); },
    roll: () => { N(0.9, { freq: 300, vol: 0.2 }); T(70, 0.9, { type: 'sine', vol: 0.16 }); setTimeout(() => AU.sfx('crash'), 850); },
    clonk: () => { T(700, 0.1, { slide: 500, type: 'triangle', vol: 0.22 }); T(520, 0.14, { delay: 0.18, slide: 380, type: 'triangle', vol: 0.2 }); },
    power: () => AU.sfx('power'),
    doorbell: () => { T(hz(76), 0.6, { type: 'sine', vol: 0.2 }); T(hz(72), 0.9, { delay: 0.45, type: 'sine', vol: 0.2 }); },
    tada: () => { AU.sfx('pop'); setTimeout(() => AU.sfx('unlock'), 160); },
    party: () => tune([67, 72, 72, 76, 74, 72], 0.13, { type: 'triangle', vol: 0.2 }),
    horn: () => T(300, 0.6, { slide: 420, type: 'sawtooth', vol: 0.12, filter: 1500, vib: 0.03, vibRate: 16 }),
    slurp: () => { N(0.5, { filter: 'bandpass', freq: 600, sweep: 2600, q: 3, vol: 0.18 }); T(1700, 0.12, { delay: 0.55, type: 'sine', vol: 0.1 }); },
    wind: () => N(1.2, { filter: 'bandpass', freq: 400, sweep: 1400, q: 1.5, vol: 0.18 }),
    popper: () => { N(0.08, { filter: 'highpass', freq: 1500, vol: 0.4 }); T(180, 0.1, { slide: 60, type: 'sine', vol: 0.35 }); AU.sfx('sparkle'); },
  };

  // ---------- the dances ----------
  // Each dance: p (0..1 through the dance) -> where the sticker is: x, y (part of its size; up = negative),
  // rot (radians), sx, sy (squash), pivot ('mid' or 'top': swinging things hang from their top).
  const ease = (p) => p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  const fade = (p) => 1 - p;
  const DANCES = {
    // three happy hops, squashing as it lands
    hop: (p) => { const h = Math.abs(Math.sin(p * Math.PI * 3)); const land = Math.max(0, 1 - h * 4) * fade(p);
      return { y: -h * 0.24 * (1 - p * 0.35), sx: 1 + land * 0.18, sy: 1 - land * 0.16 }; },
    // rocks side to side on its bottom
    wiggle: (p) => ({ rot: Math.sin(p * Math.PI * 6) * 0.38 * fade(p), y: -Math.abs(Math.sin(p * Math.PI * 6)) * 0.04 }),
    // jumps and spins all the way round
    spin: (p) => ({ pivot: 'mid', rot: ease(p) * Math.PI * 2, y: -Math.sin(p * Math.PI) * 0.18, sx: 1 + Math.sin(p * Math.PI) * 0.1, sy: 1 + Math.sin(p * Math.PI) * 0.1 }),
    // wobbles like jelly
    jelly: (p) => { const w = Math.sin(p * Math.PI * 8) * 0.24 * fade(p); return { sx: 1 + w, sy: 1 - w, y: -Math.sin(p * Math.PI) * 0.06 }; },
    // floats up and drifts back down, rocking
    float: (p) => ({ y: -Math.sin(p * Math.PI) * 0.3, rot: Math.sin(p * Math.PI * 4) * 0.16, x: Math.sin(p * Math.PI * 2) * 0.06 }),
    // an excited shake
    shake: (p) => ({ x: Math.sin(p * Math.PI * 18) * 0.07 * fade(p), rot: Math.sin(p * Math.PI * 18 + 1) * 0.1 * fade(p), y: -Math.sin(p * Math.PI) * 0.05 }),
    // swings like it hangs from a string
    swing: (p) => ({ rot: Math.sin(p * Math.PI * 5) * 0.55 * fade(p), pivot: 'top' }),
    // turns over like a card, twice
    flip: (p) => ({ sx: Math.cos(ease(p) * Math.PI * 4), y: -Math.sin(p * Math.PI) * 0.12 }),
  };
  const DUR = { hop: 1.5, wiggle: 1.4, spin: 1.2, jelly: 1.3, float: 1.8, shake: 1.2, swing: 1.8, flip: 1.3 };

  // ---------- what flies out ----------
  const BITS = {
    stars: ['#ffd166', '#ffffff', '#ffb703'],
    notes: ['#c77dff', '#4cc9f0', '#ff8fab'],
    hearts: ['#ff5d8f', '#ff8fab', '#ffafcc'],
    bubbles: ['#bde0fe', '#a2d2ff', '#ffffff'],
    sparks: ['#ff8c42', '#ffd166', '#ef476f'],
    confetti: ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0', '#c77dff'],
    leaves: ['#80ed99', '#57cc99', '#b5e48c'],
  };

  // ---------- every sticker: [dance, sound, bits] ----------
  const MOVES = {
    'bike-0': ['hop', 'knock', 'stars'], 'bike-1': ['spin', 'vroom', 'sparks'], 'bike-2': ['jelly', 'fire', 'sparks'], 'bike-3': ['hop', 'win', 'stars'],
    'rc-0': ['shake', 'zoom', 'stars'], 'rc-1': ['wiggle', 'beeps', 'stars'], 'rc-2': ['hop', 'lights', 'confetti'], 'rc-3': ['swing', 'honk', 'confetti'],
    'hoops-0': ['hop', 'bounce', 'stars'], 'hoops-1': ['wiggle', 'swish', 'stars'], 'hoops-2': ['shake', 'squeak', 'stars'], 'hoops-3': ['jelly', 'fire', 'sparks'],
    'archery-0': ['jelly', 'thunk', 'stars'], 'archery-1': ['shake', 'whoosh', 'stars'], 'archery-2': ['float', 'pop', 'confetti'], 'archery-3': ['wiggle', 'fanfare', 'stars'],
    'jungle-0': ['float', 'rustle', 'leaves'], 'jungle-1': ['wiggle', 'monkey', 'leaves'], 'jungle-2': ['swing', 'chime', 'stars'], 'jungle-3': ['float', 'rise', 'confetti'],
    'trail-0': ['jelly', 'coins', 'stars'], 'trail-1': ['flip', 'paper', 'stars'], 'trail-2': ['spin', 'ticks', 'stars'], 'trail-3': ['hop', 'hippo', 'bubbles'],
    'space-0': ['float', 'rocket', 'sparks'], 'space-1': ['spin', 'wobble', 'stars'], 'space-2': ['jelly', 'alien', 'stars'], 'space-3': ['spin', 'star', 'stars'],
    'abc-0': ['hop', 'abc', 'notes'], 'abc-1': ['hop', 'three', 'stars'], 'abc-2': ['wiggle', 'scribble', 'confetti'], 'abc-3': ['hop', 'ding', 'hearts'],
    'coloring-0': ['wiggle', 'scribble', 'confetti'], 'coloring-1': ['spin', 'bloop', 'confetti'], 'coloring-2': ['swing', 'swish', 'confetti'], 'coloring-3': ['float', 'rainbow', 'confetti'],
    'maze-0': ['swing', 'jingle', 'stars'], 'maze-1': ['spin', 'sparkle', 'stars'], 'maze-2': ['jelly', 'bloom', 'hearts'], 'maze-3': ['shake', 'buzz', 'stars'],
    'fishing-0': ['wiggle', 'bubbles', 'bubbles'], 'fishing-1': ['hop', 'plop', 'bubbles'], 'fishing-2': ['spin', 'sparkle', 'stars'], 'fishing-3': ['jelly', 'waves', 'bubbles'],
    'piano-0': ['hop', 'note', 'notes'], 'piano-1': ['hop', 'chord', 'notes'], 'piano-2': ['shake', 'drum', 'notes'], 'piano-3': ['wiggle', 'tweet', 'notes'],
    'golf-0': ['hop', 'putt', 'stars'], 'golf-1': ['swing', 'swish', 'stars'], 'golf-2': ['swing', 'tock', 'stars'], 'golf-3': ['spin', 'whirr', 'leaves'],
    'quest-0': ['jelly', 'bloop', 'bubbles'], 'quest-1': ['shake', 'clang', 'stars'], 'quest-2': ['spin', 'magic', 'stars'], 'quest-3': ['jelly', 'blob', 'hearts'],
    'claw-0': ['swing', 'claw', 'stars'], 'claw-1': ['hop', 'squeak', 'hearts'], 'claw-2': ['jelly', 'button', 'confetti'], 'claw-3': ['spin', 'win', 'stars'],
    'feed-0': ['wiggle', 'crunch', 'leaves'], 'feed-1': ['hop', 'munch', 'hearts'], 'feed-2': ['hop', 'crunch', 'hearts'], 'feed-3': ['wiggle', 'oink', 'hearts'],
    'bowl-0': ['spin', 'roll', 'stars'], 'bowl-1': ['wiggle', 'clonk', 'stars'], 'bowl-2': ['hop', 'penguin', 'hearts'], 'bowl-3': ['wiggle', 'quack', 'hearts'],
    'ski-0': ['swing', 'whoosh', 'stars'], 'ski-1': ['jelly', 'boing', 'hearts'], 'ski-2': ['spin', 'sparkle', 'stars'], 'ski-3': ['shake', 'rustle', 'leaves'],
    'arcade-0': ['shake', 'power', 'stars'], 'arcade-1': ['float', 'fanfare', 'stars'], 'arcade-2': ['hop', 'coins', 'stars'], 'arcade-3': ['hop', 'doorbell', 'hearts'],
    'surprise-0': ['jelly', 'tada', 'confetti'], 'surprise-1': ['hop', 'party', 'confetti'], 'surprise-2': ['spin', 'horn', 'confetti'], 'surprise-3': ['wiggle', 'slurp', 'hearts'],
    'surprise-4': ['float', 'wind', 'confetti'], 'surprise-5': ['spin', 'pop', 'confetti'], 'surprise-6': ['swing', 'magic', 'stars'], 'surprise-7': ['shake', 'popper', 'confetti'],
  };
  const movesOf = (s) => MOVES[s.id] || ['hop', 'pop', 'stars'];

  // what happened (for the tests)
  const info = { dances: 0, sounds: 0, last: null, lastSound: null, frames: 0, bits: 0, today: null };

  function play(s) {
    AU.resume();
    const name = movesOf(s)[1];
    try { (SOUNDS[name] || SOUNDS.pop)(); } catch (e) { /* (no sound on this device) */ }
    info.sounds++; info.lastSound = name;
  }

  // ---------- the sticker of the day ----------
  // Picked once a day (the same clock as the Daily Surprise, so tests can pretend a day with
  // localStorage 'kidsArcade.testDay') from the stickers this player has, and kept all day in
  // their save (stickers.today = { day, id }). No stickers yet = a sticker to find.
  const dayNum = (s) => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
  function today() {
    const day = Arcade.daily ? Arcade.daily._day() : new Date().toISOString().slice(0, 10);
    const d = Arcade.store.load(); d.stickers = d.stickers || {};
    let t = d.stickers.today;
    if (!t || t.day !== day || !ST.list.some(s => s.id === t.id)) {
      const mine = ST.list.filter(s => ST.has(s.id));
      const from = mine.length ? mine : ST.list.filter(s => s.game !== 'surprise' && s.k === 0);   // (none yet: a "play once" one)
      // jump 7 places a day (like the Daily Surprise), so it isn't the next sticker in the book each time
      const pick = from[(dayNum(day) * 7) % from.length];
      // (never the same one two days running, when there's a choice)
      const prev = t && t.id;
      const i = from.indexOf(pick);
      const s = pick.id === prev && from.length > 1 ? from[(i + 1) % from.length] : pick;
      t = d.stickers.today = { day, id: s.id };
      Arcade.store.save();
    }
    const s = ST.list.find(x => x.id === t.id);
    info.today = s.id;
    return { s, have: ST.has(s.id), day };
  }
  // the sticker of the day's badge: a gold star on a pink ribbon
  const STAR = `<svg viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg"><path d="M18 34 L10 56 L20 51 L25 58 L30 38 Z M42 34 L50 56 L40 51 L35 58 L30 38 Z" fill="#ff5d8f" stroke="#2b2b2b" stroke-width="3" stroke-linejoin="round"/>` +
    `<path d="${Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / 5, r = i % 2 ? 11 : 24; return (i ? 'L' : 'M') + (30 + Math.cos(a) * r).toFixed(1) + ' ' + (28 + Math.sin(a) * r).toFixed(1); }).join(' ')} Z" fill="#ffd166" stroke="#2b2b2b" stroke-width="3.5" stroke-linejoin="round"/>` +
    `<circle cx="25" cy="25" r="2.6" fill="#2b2b2b"/><circle cx="35" cy="25" r="2.6" fill="#2b2b2b"/><path d="M25 32 Q30 36 35 32" fill="none" stroke="#2b2b2b" stroke-width="2.5" stroke-linecap="round"/></svg>`;

  // ---------- the stage: a canvas where one sticker lives ----------
  const imgCache = {};
  // an SVG as a picture (strict XML: the canvas menu's svgURL() also drops repeated attributes)
  const svgImg = (svg, px) => window.ArcadeMenus && ArcadeMenus.svgURL ? ArcadeMenus.svgURL(svg, px, px)
    : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace(/<svg\b([^>]*)>/, (m, a) => `<svg${a.replace(/\s(width|height|class)="[^"]*"/g, '')} width="${px}" height="${px}" xmlns="http://www.w3.org/2000/svg">`));
  function stickerImg(s) {
    if (imgCache[s.id]) return imgCache[s.id];
    const im = new Image();
    im.src = svgImg(ST.svg(s, false), 512);
    imgCache[s.id] = im;
    return im;
  }
  // little shapes for the bits
  function shape(ctx, kind, r) {
    ctx.beginPath();
    if (kind === 'stars' || kind === 'sparks') {
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + Math.PI * i / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath();
    } else if (kind === 'hearts') {
      ctx.moveTo(0, r * 0.9); ctx.bezierCurveTo(-r * 1.3, 0, -r * 0.8, -r * 1.1, 0, -r * 0.35); ctx.bezierCurveTo(r * 0.8, -r * 1.1, r * 1.3, 0, 0, r * 0.9);
    } else if (kind === 'notes') {
      ctx.ellipse(-r * 0.3, r * 0.5, r * 0.55, r * 0.42, -0.4, 0, Math.PI * 2);
      ctx.rect(r * 0.12, -r * 1.1, r * 0.2, r * 1.6); ctx.rect(r * 0.12, -r * 1.1, r * 0.7, r * 0.3);
    } else if (kind === 'leaves') {
      ctx.ellipse(0, 0, r, r * 0.5, 0.6, 0, Math.PI * 2);
    } else if (kind === 'confetti') {
      ctx.rect(-r * 0.7, -r * 0.35, r * 1.4, r * 0.7);
    } else ctx.arc(0, 0, r, 0, Math.PI * 2);
  }

  // stage(s, { party, px }) -> { canvas, dance(), stop(), info }
  function stage(s, opt = {}) {
    const PX = opt.px || 480;
    const cv = document.createElement('canvas');
    cv.width = PX; cv.height = PX;
    const ctx = cv.getContext('2d');
    const img = stickerImg(s);
    let star = null;                                     // (the sticker of the day: its star ribbon in the corner)
    if (opt.party) { star = new Image(); star.src = svgImg(STAR, 160); }
    const [dname, , bkind] = movesOf(s);
    const calm = () => !!(Arcade.calm && Arcade.calm());
    let start = -1, alive = true, raf = 0, last = 0, bits = [], times = 1, second = false;
    const SIZE = PX * 0.56, FOOT = PX * 0.8;            // (the sticker's size; where its bottom stands)
    // Dec 17 polish: it pops in on a spring, a soft glow in its own color behind it, a shine slides across
    // it now and then (like light on a shiny sticker), and a ring pops out when it dances. Calm: none of these.
    const born = performance.now() / 1000;
    let rings = [], shineAt = born + 0.7;
    const shineCv = document.createElement('canvas'); shineCv.width = shineCv.height = Math.ceil(SIZE);
    const shineCtx = shineCv.getContext('2d');
    const glowCol = s.color || '#ffd166';

    function burst(n) {
      const cols = BITS[bkind] || BITS.stars;
      if (calm()) n = Math.ceil(n / 3);
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, sp = PX * (0.35 + Math.random() * 0.45);
        bits.push({ x: PX / 2, y: FOOT - SIZE * 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: PX * (0.022 + Math.random() * 0.02),
          rot: Math.random() * 6, vr: (Math.random() - 0.5) * 8, life: 1.3 + Math.random() * 0.6, age: 0, col: cols[i % cols.length],
          kind: bkind === 'confetti' && i % 3 === 0 ? 'stars' : bkind });
      }
      info.bits += n;
    }
    // start a dance (+ the sound + a burst of bits)
    function dance() {
      start = performance.now() / 1000; times = opt.party ? 2 : 1; second = false;
      play(s);
      burst(opt.party ? 22 : 14);
      if (!calm()) { rings.push({ age: 0 }); shineAt = start + 0.15; }
      info.dances++; info.last = { id: s.id, dance: calm() ? 'hop' : dname, party: !!opt.party };
      if (!raf) loop();
    }
    function pose(now) {
      if (start < 0) return {};
      const name = calm() ? 'hop' : dname;
      const dur = DUR[name] || 1.4;
      let p = (now - start) / dur;
      if (p >= times) { start = -1; return {}; }
      if (p > 1) { if (!second) { burst(14); second = true; } p -= 1; }   // (the party's second dance: more bits)
      const q = DANCES[name](p);
      if (calm()) { q.y = (q.y || 0) * 0.4; q.sx = 1 + ((q.sx || 1) - 1) * 0.3; q.sy = 1 + ((q.sy || 1) - 1) * 0.3; }
      return q;
    }
    function draw(now) {
      const dt = Math.min(0.05, last ? now - last : 0.016); last = now;
      ctx.clearRect(0, 0, PX, PX);
      const q = pose(now);
      const breathe = start < 0 && !calm() ? Math.sin(now * 2.4) * 0.025 : 0;
      const y = (q.y || 0) * SIZE, x = (q.x || 0) * SIZE;
      const still = calm();
      // the soft glow behind it (its own color), breathing slowly; brighter while it dances
      const gy = FOOT - SIZE * 0.5;
      const glow = ctx.createRadialGradient(PX / 2, gy, SIZE * 0.1, PX / 2, gy, SIZE * 0.85);
      ctx.globalAlpha = still ? 0.45 : 0.42 + Math.sin(now * 1.6) * 0.08 + (start >= 0 ? 0.18 : 0);
      glow.addColorStop(0, glowCol); glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow; ctx.fillRect(0, 0, PX, PX); ctx.globalAlpha = 1;
      // rings that pop out when it dances
      for (const r of rings) {
        r.age += dt; const k = r.age / 0.7;
        ctx.globalAlpha = Math.max(0, 1 - k) * 0.7; ctx.lineWidth = PX * 0.018 * (1 - k * 0.6); ctx.strokeStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(PX / 2, gy, SIZE * (0.35 + k * 0.6), 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 1; rings = rings.filter(r => r.age < 0.7);
      // the shadow on the floor: smaller while it's up in the air
      const up = Math.max(0, -y) / SIZE;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(PX / 2 + x * 0.5, FOOT + PX * 0.03, SIZE * 0.36 * (1 - up * 0.6), SIZE * 0.07 * (1 - up * 0.5), 0, 0, Math.PI * 2); ctx.fill();
      // the sticker
      if (img.complete && img.naturalWidth) {
        ctx.save();
        // it turns round its bottom middle (rocking), its middle (spinning) or hangs from its top (swinging)
        const top = q.pivot === 'top', mid = q.pivot === 'mid';
        const py = top ? FOOT - SIZE : mid ? FOOT - SIZE / 2 : FOOT;
        ctx.translate(PX / 2 + x, py + y);
        ctx.rotate(q.rot || 0);
        // pops in on a spring the first half second (a little too big, then settles)
        const t = now - born, pop = still || t > 0.55 ? 1 : 1 - Math.exp(-t * 9) * Math.cos(t * 16) * 0.9;
        ctx.scale((q.sx || 1) * (1 + breathe) * pop, (q.sy || 1) * (1 - breathe) * pop);
        // the shine: a soft white band slides across the sticker (only on the sticker itself)
        let pic = img;
        const sp = (now - shineAt) / 0.75;
        if (!still && sp >= 0 && sp <= 1) {
          const S = shineCv.width;
          shineCtx.globalCompositeOperation = 'source-over'; shineCtx.clearRect(0, 0, S, S);
          shineCtx.drawImage(img, 0, 0, S, S);
          shineCtx.globalCompositeOperation = 'source-atop';
          const cx = -S * 0.6 + sp * S * 2.2;
          const band = shineCtx.createLinearGradient(cx - S * 0.25, 0, cx + S * 0.25, S * 0.5);
          band.addColorStop(0, 'rgba(255,255,255,0)'); band.addColorStop(0.5, 'rgba(255,255,255,0.6)'); band.addColorStop(1, 'rgba(255,255,255,0)');
          shineCtx.fillStyle = band; shineCtx.fillRect(0, 0, S, S);
          pic = shineCv;
        } else if (sp > 1) shineAt = now + 3 + Math.random() * 2;
        ctx.drawImage(pic, -SIZE / 2, top ? 0 : mid ? -SIZE / 2 : -SIZE, SIZE, SIZE);
        ctx.restore();
      }
      if (star && star.complete && star.naturalWidth) {
        const sz = PX * 0.24, bob = calm() ? 0 : Math.sin(now * 3) * PX * 0.012;
        ctx.save(); ctx.translate(PX * 0.8, PX * 0.16 + bob); ctx.rotate(0.18); ctx.drawImage(star, -sz / 2, -sz / 2, sz, sz); ctx.restore();
      }
      // the bits: fly out, fall a little, fade
      for (const b of bits) {
        b.age += dt; b.vy += PX * 0.9 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt;
        const a = Math.max(0, 1 - b.age / b.life);
        if (b.kind === 'bubbles') { b.vy -= PX * 1.6 * dt; b.vx *= 0.98; }
        ctx.save(); ctx.globalAlpha = a; ctx.translate(b.x, b.y); ctx.rotate(b.kind === 'hearts' || b.kind === 'notes' || b.kind === 'bubbles' ? 0 : b.rot);
        shape(ctx, b.kind, b.r);
        ctx.fillStyle = b.kind === 'bubbles' ? 'rgba(255,255,255,0.35)' : b.col; ctx.fill();
        ctx.lineWidth = Math.max(2, PX * 0.006); ctx.strokeStyle = '#2b2b2b'; ctx.stroke();
        ctx.restore();
      }
      bits = bits.filter(b => b.age < b.life);
      cv.dirty = true;
      info.frames++;
    }
    function loop() {
      if (!alive) { raf = 0; return; }
      const now = performance.now() / 1000;
      draw(now);
      // keep moving while dancing / bits fly / breathing (not in Calm motion: then it rests once still)
      if (start >= 0 || bits.length || rings.length || !calm()) raf = requestAnimationFrame(loop);
      else raf = 0;
    }
    img.onload = () => { if (alive && !raf) loop(); };
    loop();
    const me = { canvas: cv, sticker: s.id, dance, stop: () => { alive = false; if (raf) cancelAnimationFrame(raf); raf = 0; }, running: () => alive };
    window.StickerAlive.last = me;                       // (tests look at the newest stage)
    return me;
  }

  window.StickerAlive = { stage, play, today, STAR, MOVES, SOUNDS, DANCES, info };
  window.__stickerAlive = () => Object.assign({}, info, { moves: Object.keys(MOVES).length });
})();
