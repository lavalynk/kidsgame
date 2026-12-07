// =====================================================================
// Bubble School — pop the right bubble! Counting, letters and simple math.
//
// How it works:
//  * Ollie the octopus asks a question at the top (and SAYS it out loud,
//    so kids who can't read yet can play). Tap the question to hear it again.
//  * Answer bubbles grow in and bob in their spots. Tap the right one: POP!
//    The others fly up and away, and a new set grows in for the next question.
//    A wrong one just wobbles ("Try again!") - there is no losing.
//  * 10 questions per level. Stars for getting them right the first time.
//  * Levels mix counting, letters, adding and taking away, and they get
//    harder as you go (more bubbles, bigger numbers).
//  * Beat levels to unlock sea friends who swim around in the background.
//  * Sometimes a golden starfish bubble drifts along the sand: tap it for bonus points!
// =====================================================================
(function () {
  const { draw, icons, math } = Arcade;
  const D = draw;
  const INK = D.INK;
  const W = 960, H = 540;
  const Q_PER_LEVEL = 10;
  const nQ = () => (L && L.kind === 'trace' ? traceList.length : Q_PER_LEVEL);   // questions in this round (tracing: fewer)

  // ---------------------------------------------------------------
  // Pictures for "what letter does it start with?" and "spell it".
  // Each one is drawn with canvas paths in drawThing() below.
  // ---------------------------------------------------------------
  const WORDS = [
    { word: 'APPLE', thing: 'apple' }, { word: 'BALL', thing: 'ball' }, { word: 'CAT', thing: 'cat' },
    { word: 'DOG', thing: 'dog' }, { word: 'EGG', thing: 'egg' }, { word: 'FISH', thing: 'fish' },
    { word: 'HAT', thing: 'hat' }, { word: 'KITE', thing: 'kite' }, { word: 'MOON', thing: 'moon' },
    { word: 'PIG', thing: 'pig' }, { word: 'STAR', thing: 'star' }, { word: 'TREE', thing: 'tree' },
    { word: 'BUS', thing: 'bus' }, { word: 'CAKE', thing: 'cake' },
  ];
  const SHORT = WORDS.filter(w => w.word.length === 3);   // CAT DOG EGG HAT PIG BUS: for "which letter is missing?"

  // ---------------------------------------------------------------
  // The levels. kind = what sort of question; the rest are its settings.
  //   count  : how many fish? (max = biggest number)
  //   find   : find this letter (from = the letters used)
  //   add/sub: picture sums up to max
  //   first  : what letter does this picture start with?
  //   lower  : little letter -> find the big letter
  //   missing: C _ T  which letter is missing?
  //   mix    : a bit of everything (the last level)
  // ---------------------------------------------------------------
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  // (Nov 24, new plan point 7: Colors + Shapes for the youngest. They are `open` = never locked, always
  //  Easy, and they don't count for the lock / difficulty of the other topics, so old saves play as before.)
  const LEVELS = [
    { id: 'l1',  name: 'Count to 5',      kind: 'count', max: 5,  choices: 3, color: '#4cc9f0' },
    { id: 'l14', name: 'Colors',          kind: 'color', choices: 3, color: '#c77dff', open: true },
    { id: 'l15', name: 'Shapes',          kind: 'shape', choices: 3, color: '#2ec4b6', open: true },
    // (Dec 7, 20-point plan #8: tracing with a finger. Open like Colors + Shapes; `per` = how many in a round;
    //  each round goes on from where the last one stopped, so A-Z come one after another; see "Tracing" below)
    { id: 'l16', name: 'Trace ABC',       kind: 'trace', set: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', per: 6, choices: 0, color: '#ff70a6', open: true },
    { id: 'l17', name: 'Trace 123',       kind: 'trace', set: '1234567890', per: 5, choices: 0, color: '#70d6ff', open: true },
    { id: 'l2',  name: 'Letters A to E',  kind: 'find',  from: 'ABCDE', choices: 3, color: '#ff8fab' },
    { id: 'l3',  name: 'Count to 10',     kind: 'count', max: 10, choices: 4, color: '#06d6a0' },
    { id: 'l4',  name: 'Letters A to M',  kind: 'find',  from: 'ABCDEFGHIJKLM', choices: 4, color: '#ffd166' },
    { id: 'l5',  name: 'Adding to 5',     kind: 'add',   max: 5,  choices: 3, color: '#ff8c42' },
    { id: 'l6',  name: 'All the letters', kind: 'find',  from: ABC, choices: 4, color: '#9b5de5' },
    { id: 'l7',  name: 'First letters',   kind: 'first', choices: 3, color: '#f15bb5' },
    { id: 'l8',  name: 'Taking away',     kind: 'sub',   max: 5,  choices: 3, color: '#118ab2' },
    { id: 'l9',  name: 'Adding to 10',    kind: 'add',   max: 10, choices: 4, color: '#ef476f' },
    { id: 'l10', name: 'Big and little',  kind: 'lower', choices: 4, color: '#7bd389' },
    { id: 'l11', name: 'Take away to 10', kind: 'sub',   max: 10, choices: 4, color: '#3a86ff' },
    { id: 'l12', name: 'Spell it!',       kind: 'missing', choices: 4, color: '#ffb703' },
    { id: 'l13', name: 'Brain buster',    kind: 'mix',   choices: 5, color: '#e63946' },
  ];

  window.__abcLevel = (id) => LEVELS.find(l => l.id === id);   // test-only: a topic by id (tools/playtest.py)

  // Sea friends you unlock (they swim around behind the bubbles)
  const FRIENDS = [
    { id: 'crab',      name: 'Crab',      after: 'l2' },
    { id: 'turtle',    name: 'Turtle',    after: 'l4' },
    { id: 'seahorse',  name: 'Seahorse',  after: 'l6' },
    { id: 'jelly',     name: 'Jellyfish', after: 'l8' },
    { id: 'whale',     name: 'Whale',     after: 'l10' },
    { id: 'starfish',  name: 'Starfish',  after: 'l12' },
    { id: 'narwhal',   name: 'Narwhal',   after: 'l13' },
    { id: 'puffer',    name: 'Pufferfish', after: 'l15' },   // (Nov 24: finish Shapes)
  ];
  const friendOpen = (g, f) => g.isUnlocked('friend-' + f.id);
  function checkUnlocks(g) {
    for (const f of FRIENDS) if ((g.save.levels[f.after] || {}).done) g.unlock('friend-' + f.id, f.name + ' joined you!');
  }

  // ---------------------------------------------------------------
  // Talking: the browser's built-in voice reads the questions out loud.
  // ---------------------------------------------------------------
  let voiceOn = true;
  function say(text) {
    if (!voiceOn || !window.speechSynthesis) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 0.9; u.pitch = 1.2;
      speechSynthesis.speak(u);
    } catch (e) { /* no voice on this device: that's fine */ }
  }

  // ---------------------------------------------------------------
  // Making questions
  // ---------------------------------------------------------------
  // (questions use rand(): normally Math.random, but in a Friends race every phone uses
  //  the same "seed", so every phone gets exactly the same questions in the same order)
  let rand = Math.random;
  const rnd = (a, b) => a + Math.floor(rand() * (b - a + 1));
  const pickOne = (arr) => arr[Math.floor(rand() * arr.length)];
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  // n different wrong answers near the right one
  function numberChoices(answer, n, lo, hi) {
    const set = new Set([answer]);
    let tries = 0;
    while (set.size < n && tries++ < 200) {
      const v = answer + rnd(-3, 3);
      if (v >= lo && v <= hi) set.add(v);
    }
    for (let v = lo; set.size < n && v <= hi + 5; v++) set.add(v);
    return shuffle([...set]).map(String);
  }
  function letterChoices(answer, n, from = ABC) {
    const set = new Set([answer]);
    while (set.size < n) set.add(pickOne(from.split('')));
    return shuffle([...set]);
  }
  // ---------------------------------------------------------------
  // Colors + Shapes (Nov 24, new plan point 7). The bubbles show a paint blob / a shape
  // instead of a word; b.text is still the name ('red', 'circle'), so tests + the robot work the same.
  //   Little kids (and the first 6 colors / 5 shapes) get the easy ones; big kids get them all.
  //   "find" questions: little kids see the color / shape on the card to match (+ the word);
  //   big kids only hear it and see the word. "thing" questions: what color is the apple?
  //   (the apple is drawn white and fills in with the right color when you get it),
  //   what shape is the pizza?
  // ---------------------------------------------------------------
  const COLORS = [
    { id: 'red', c: '#e63946' }, { id: 'yellow', c: '#ffd60a' }, { id: 'blue', c: '#3a86ff' },
    { id: 'green', c: '#38b000' }, { id: 'orange', c: '#ff8c42' }, { id: 'purple', c: '#9b5de5' },
    { id: 'pink', c: '#ff8fab' }, { id: 'brown', c: '#8b5a2b' },          // (big kids only)
  ];
  const colorOf = (id) => (COLORS.find(c => c.id === id) || COLORS[0]).c;
  const COLOR_THINGS = [      // thing + its color (+ how to say it)
    { thing: 'apple', color: 'red', ask: 'is the apple' }, { thing: 'banana', color: 'yellow', ask: 'is the banana' },
    { thing: 'drop', color: 'blue', ask: 'is the water' }, { thing: 'leaf', color: 'green', ask: 'is the leaf' },
    { thing: 'carrot', color: 'orange', ask: 'is the carrot' }, { thing: 'grapes', color: 'purple', ask: 'are the grapes' },
    { thing: 'pig', color: 'pink', ask: 'is the pig' },
  ];
  const SHAPES = ['circle', 'square', 'triangle', 'star', 'heart', 'rectangle', 'oval', 'diamond'];   // the first 5 = little kids
  const SHAPE_THINGS = [
    { thing: 'ball', shape: 'circle' }, { thing: 'present', shape: 'square' }, { thing: 'pizza', shape: 'triangle' },
    { thing: 'egg', shape: 'oval', big: true }, { thing: 'kite', shape: 'diamond', big: true }, { thing: 'door', shape: 'rectangle', big: true },
  ];
  // bubble colors for the shapes (each bubble a different one, so it's the shape that counts)
  const SHAPE_TINTS = ['#ef476f', '#ffd166', '#06d6a0', '#ff8c42', '#9b5de5', '#4cc9f0'];
  function nameChoices(answer, n, from) {
    const set = new Set([answer]);
    while (set.size < n && set.size < from.length) set.add(pickOne(from));
    return shuffle([...set]);
  }
  function colorQuestion(n) {
    const little = !!(gref && gref.little);
    if (!little) n = Math.max(n, 4);                         // (big kids: 4 bubbles, every color / shape)
    const pool = COLORS.slice(0, little ? 6 : 8).map(c => c.id);
    if (rand() < (little ? 0.6 : 0.4)) {                     // find the color
      const a = pickOne(pool);
      return { kind: 'color', key: 'cf' + a, answer: a, choices: nameChoices(a, n, pool), show: 'colorfind', match: little,
        speak: 'Find ' + a + '!' };
    }
    const things = COLOR_THINGS.filter(t => pool.includes(t.color)), t = pickOne(things);
    return { kind: 'color', key: 'ct' + t.thing, answer: t.color, thing: t.thing, choices: nameChoices(t.color, n, pool), show: 'colorthing',
      speak: 'What color ' + t.ask + '?' };
  }
  function shapeQuestion(n) {
    const little = !!(gref && gref.little);
    if (!little) n = Math.max(n, 4);                         // (big kids: 4 bubbles, every color / shape)
    const pool = SHAPES.slice(0, little ? 5 : 8);
    let q;
    if (rand() < 0.6) {                                      // find the shape
      const a = pickOne(pool);
      q = { kind: 'shape', key: 'sf' + a, answer: a, choices: nameChoices(a, n, pool), show: 'shapefind', match: true,
        speak: 'Find the ' + a + '!' };
    } else {
      const t = pickOne(SHAPE_THINGS.filter(s => pool.includes(s.shape) && (!s.big || !little)));
      q = { kind: 'shape', key: 'st' + t.thing, answer: t.shape, thing: t.thing, choices: nameChoices(t.shape, n, pool), show: 'shapething',
        speak: 'What shape is the ' + t.thing + '?' };
    }
    // a different color for every bubble
    const tints = shuffle(SHAPE_TINTS.slice());
    q.tints = {}; q.choices.forEach((c, i) => { q.tints[c] = tints[i % tints.length]; });
    return q;
  }

  const NUM_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

  function makeQuestion(kind, lv, n, last) {
    let q;
    for (let tries = 0; tries < 10; tries++) {
      q = makeOne(kind, lv, n);
      if (!last || q.key !== last.key) break;   // never the same question twice in a row
    }
    return q;
  }
  function makeOne(kind, lv, n) {
    if (kind === 'color') return colorQuestion(n);
    if (kind === 'shape') return shapeQuestion(n);
    if (kind === 'mix') kind = pickOne(['count', 'find', 'add', 'sub', 'first', 'lower', 'missing']);
    const max = lv.max || 10;
    if (kind === 'count') {
      const a = rnd(1, max);
      return { kind, key: 'c' + a, answer: String(a), count: a, choices: numberChoices(a, n, 1, max),
        speak: 'How many fish?', show: 'count' };
    }
    if (kind === 'find') {
      const from = lv.from || ABC, a = pickOne(from.split(''));
      return { kind, key: 'f' + a, answer: a, choices: letterChoices(a, n, from), speak: 'Find the letter ' + a + '.', show: 'letter', big: a };
    }
    if (kind === 'add') {
      const a = rnd(1, max - 1), b = rnd(1, max - a);
      return { kind, key: 'a' + a + b, answer: String(a + b), a, b, op: '+', choices: numberChoices(a + b, n, 1, max),
        speak: 'What is ' + NUM_WORDS[a] + ' plus ' + NUM_WORDS[b] + '?', show: 'sum' };
    }
    if (kind === 'sub') {
      const a = rnd(2, max), b = rnd(1, a - 1);
      return { kind, key: 's' + a + b, answer: String(a - b), a, b, op: '-', choices: numberChoices(a - b, n, 0, max),
        speak: 'What is ' + NUM_WORDS[a] + ' take away ' + NUM_WORDS[b] + '?', show: 'sum' };
    }
    if (kind === 'first') {
      const w = pickOne(WORDS), a = w.word[0];
      return { kind, key: 'w' + w.word, answer: a, thing: w.thing, choices: letterChoices(a, n),
        speak: w.word.toLowerCase() + '. What letter does ' + w.word.toLowerCase() + ' start with?', show: 'thing' };
    }
    if (kind === 'lower') {
      const a = pickOne(ABC.split(''));
      return { kind, key: 'l' + a, answer: a, choices: letterChoices(a, n), speak: 'Find the big letter for little ' + a.toLowerCase() + '.', show: 'letter', big: a.toLowerCase() };
    }
    // missing letter: C _ T
    const w = pickOne(SHORT), gap = rnd(0, 2), a = w.word[gap];
    const shown = w.word.split('').map((c, i) => (i === gap ? '_' : c)).join(' ');
    return { kind: 'missing', key: 'm' + w.word + gap, answer: a, thing: w.thing, shown, choices: letterChoices(a, n),
      speak: w.word.toLowerCase() + '. Which letter is missing?', show: 'missing' };
  }

  // ---------------------------------------------------------------
  // Game state
  // ---------------------------------------------------------------
  let L, q, qNum, bubbles, golden, firstTry, misses, wrongQs, wrongNow, streak, bestStreak, score, wait, popups, fx, clock,
    ollie, nGolden, fastCount, qTime, fishSeeds, friends, done, gref,
    tr = null, traceList = [],    // tracing: the character being traced (see "Tracing") + this round's characters
    qIn, qOut;      // question card animation: qIn grows 0 -> 1 when a question arrives, qOut 0 -> 1 when it leaves

  // ---------------------------------------------------------------
  // Friends: a quiz race on several phones (arcade/net.js). Every phone gets the
  // same question at the same time. Pop the right bubble first and you get a star;
  // then everyone goes on to the next question together. (Two kids who answer at
  // almost the same moment both get the star.)
  // ---------------------------------------------------------------
  const party = () => Arcade.net && Arcade.net.party;
  const RACE_TOPICS = ['l1', 'l14', 'l15', 'l3', 'l4', 'l6', 'l9', 'l13'];      // the room maker picks one
  let raceStars = {}, wired = false;                                 // seat ('me' = this phone) -> stars
  const peerOf = (seat) => Object.assign({ pet: 'cat', color: '#4cc9f0', name: '' }, (party() && party().peers[seat]) || {});
  function friendsMenu(g) {
    if (!party()) return;
    if (!wired) {
      wired = true;
      // a friend got this question first (or at the same moment as me)
      party().on('move', (m) => {
        if (!L || !L.friends || done || m.q !== qNum) return;
        raceStars[m.from] = (raceStars[m.from] || 0) + 1;
        const p = peerOf(m.from);
        popups.push({ text: (p.name || 'Friend') + ' ★', x: W / 2, y: 175, t: 0, color: p.color });
        if (wait <= 0) {                      // I hadn't got it yet: on to the next question with everyone
          g.sfx('pop'); wait = 1.3; ollie.mood = 'happy'; ollie.t = 1;
          bubbles.filter(o => !o.popped).forEach((o, i) => { o.fly = -(0.15 + i * 0.07); o.vy = -60; });
        }
      });
    }
    party().menu(g, {
      // (each pick = topic + a random "seed" for the questions; every phone gets the same pick)
      get choices() { return RACE_TOPICS.map(id => LEVELS.find(l => l.id === id)).map(lv => ({ id: lv.id + '~' + Math.floor(Math.random() * 1e6), name: lv.name, pic: levelPic(lv) })); },
      onStart: (pick) => startRace(g, pick),
      onBack: () => g.menu(),
    });
  }
  function startRace(g, pick) {
    const [id, seed] = String(pick).split('~');
    const lv = LEVELS.find(l => l.id === id) || LEVELS[0];
    g.play({ ...lv, id: 'fr-' + lv.id, friends: true, pick, seed: +seed || 1, topic: lv.id });
  }

  function setup(g, level) {
    gref = g;
    L = level || LEVELS[0];
    // Friends race: same seed = same questions on every phone
    rand = L.friends ? math.seeded(L.seed) : Math.random;
    raceStars = {};
    voiceOn = g.save.data.voice !== false;
    qNum = 0; misses = 0; wrongQs = 0; streak = 0; bestStreak = 0; score = 0; wait = 0; popups = []; clock = 0;
    g.music.mood({ energy: 0.4 });           // calm music to start; it brightens as you get answers right
    fx = new Arcade.Particles(); golden = null; nGolden = 0; fastCount = 0; done = false;
    ollie = { mood: 'idle', t: 0, taps: 0 };
    // the sea friends you've unlocked swim around in the background
    friends = FRIENDS.filter(f => friendOpen(g, f)).map((f, i) => ({ ...f, x: Math.random() * W, y: 150 + i * 42 % 260, dir: i % 2 ? -1 : 1, sp: 18 + Math.random() * 16, ph: Math.random() * 6 }));
    q = null; tr = null;
    traceList = L.kind === 'trace' ? traceRound(g) : [];
    nextQuestion(g);

    window.__abcState = () => ({ level: L.id, q: qNum, answer: q && q.answer, kind: q && q.kind, choices: q && q.choices, show: q && q.show, tints: q && q.tints, score, misses, wrongQs, done,
      bubbles: bubbles.map(b => ({ text: b.text, x: Math.round(b.x), y: Math.round(b.y), popped: b.popped, tried: !!b.tried, hint: !!b.hint, grow: b.grow })),
      trace: traceInfo(), list: traceList.slice() });
    // the playtest robot (tools/playtest.py): a pretend child answers (kidThink), fast-forward with __abcStep
    window.__abcKid = (on, seed) => kidReset(on, seed);
    window.__abcStep = (sec) => { for (let i = 0; i < sec * 120 && g.state === 'play' && !done; i++) { g.time += 1 / 120; update(g, 1 / 120); } };
    window.__abcKidReport = () => ({ level: L.id, diff: g.difficulty, little: !!g.little, done, q: qNum, misses, score, nGolden,
      wrongQs, stars: starsFor(g), kid: JSON.parse(JSON.stringify(kid.stats)) });
    window.__abcTapAt = (x, y) => { const r = tapAt(g, x, y); return r && r.text ? r.text : r || null; };   // test-only: a tap at a spot
    window.__abcTraceChar = (ch) => { q = traceQuestion(String(ch)); startTrace(g, String(ch)); wait = 0; };   // test-only: trace this one now
    window.__abcTap = (text) => { const b = bubbles.find(b => b.text === text && !b.popped); if (b) tapBubble(g, b); return !!b; };   // test-only
  }

  function nextQuestion(g) {
    if (L.kind === 'trace') {                // tracing: no bubbles, a big letter to trace instead
      q = traceQuestion(traceList[qNum]); qNum++;
      firstTry = true; qTime = 0; wrongNow = 0; qIn = 0; qOut = 0; bubbles = []; fishSeeds = [];
      startTrace(g, q.answer);
      setTimeout(() => { if (g.state === 'play') say(q.speak); }, 250);
      return;
    }
    q = makeQuestion(L.kind, L, L.choices + (g.difficulty === 'challenge' ? 1 : 0), q);
    qNum++;
    firstTry = true; qTime = 0; wrongNow = 0;
    qIn = 0; qOut = 0;
    // One bubble per choice. Each bubble has a "home" spot and stays there, just bobbing
    // gently (Keith: no floating off the screen). The spots go across the screen in a
    // zig-zag (up, down, up...) so 5 or 6 bubbles still fit without touching.
    const n = q.choices.length, left = 200, lane = (W - left - 40) / n, zig = n >= 5 ? 58 : 34;
    const order = shuffle(q.choices.map((c, i) => i));
    bubbles = q.choices.map((text, i) => {
      const slot = order[i];
      return {
        text, x: left + lane * (slot + 0.5), y: 335 + (slot % 2 ? zig : -zig),
        r: 52, wob: Math.random() * 6, shake: 0, popped: false,
        grow: -slot * 0.08,      // pops in one after another (grows 0 -> 1; below 0 = still waiting its turn)
        fly: 0, vy: 0, alpha: 1, // after the right answer the others fly up and away
      };
    });
    // fish positions for counting questions (so they don't jump around)
    fishSeeds = [];
    if (q.show === 'count') {
      const cols = Math.min(5, q.count);
      for (let i = 0; i < q.count; i++) fishSeeds.push({ col: i % cols, row: Math.floor(i / cols), c: ['#ffd166', '#ff8c42', '#ff8fab', '#06d6a0'][i % 4] });
    }
    setTimeout(() => { if (g.state === 'play') say(q.speak); }, 250);
  }

  function tapBubble(g, b) {
    if (wait > 0 || b.popped || done) return;
    if (b.text === q.answer) {
      b.popped = true; q.solved = true;      // (a white apple on the card fills in with its color)
      if (L.friends) { raceStars.me = (raceStars.me || 0) + 1; if (party()) party().tell({ t: 'move', q: qNum }); }
      const fast = qTime < 3;
      if (fast) fastCount++;
      if (fastCount >= 10) g.achieve('speedy');
      if (firstTry) { streak++; bestStreak = Math.max(bestStreak, streak); score += 100 + Math.min(5, streak) * 10; }
      else score += 40;
      if (streak >= 10) g.achieve('streak10');
      // the music brightens with every right answer in a row (and a little run of notes every 3)
      g.music.mood({ energy: Math.min(2, 0.4 + streak * 0.3) });
      if (streak % 3 === 0) setTimeout(() => g.music.stinger('streak'), 300);
      g.sfx('pop'); setTimeout(() => g.sfx('star'), 80);
      fx.burst(b.x, b.y, { count: 30, colors: ['#ffffff', '#9bf6ff', '#ffd166', L.color], speed: 260, size: 9, gravity: 60, life: 0.8, shape: 'star' });
      g.looks.splash(b.x, b.y, { to: fx, count: 12, speed: 240, scale: 1.3 });   // (the Star Road: the right bubble bursts into your trail too)
      // game feel: the bubble bursts into little bubbles with a ring, a blink of a pause, the score boings
      g.juice.poof(b.x, b.y, { to: fx, colors: ['rgba(255,255,255,0.85)', 'rgba(189,224,254,0.85)'], size: 30, count: 9 });
      g.juice.stop(0.05); g.juice.pop('score', 0.4); g.juice.pop('pearls', 0.3);
      popups.push({ text: pickOne(['Great!', 'Yes!', 'Super!', 'Wow!', 'You got it!']), x: b.x, y: b.y - 60, t: 0, color: '#ffd166' });
      ollie.mood = 'happy'; ollie.t = 1.2;
      say(pickOne(['Great!', 'Yes!', 'Super!', 'Well done!', 'You got it!']));
      wait = 1.3;
      // the other bubbles float up and away, one after another
      bubbles.filter(o => !o.popped).forEach((o, i) => { o.fly = -(0.15 + i * 0.07); o.vy = -60; });
    } else if (b.tried) {
      // (Nov 23, playtest) the same wrong bubble again: it just wobbles a little (no new "miss")
      b.shake = 0.3; g.juice.squash(b).hit(0.15);
      g.tone(330, 0.08, { type: 'sine', vol: 0.12 });
    } else {
      // a wrong bubble just wobbles: try again! It goes see-through, so the next try is one of the others.
      if (firstTry) wrongQs++;
      b.shake = 0.5; firstTry = false; misses++; streak = 0; b.tried = true; wrongNow++;
      // a little help (Nov 23, playtest: pretend little kids tapped up to 13 times on one question):
      // after 2 wrong tries on Easy (3 on Normal) the right bubble glows and the question is read again
      const right = bubbles.find(o => o.text === q.answer && !o.popped);
      if (right && wrongNow >= g.pick(2, 3, 99) && !right.hint) { right.hint = 0.001; setTimeout(() => { if (!done && g.state === 'play') say(q.speak); }, 700); }
      g.juice.squash(b).hit(0.25);                  // (game feel: the bubble wobbles like jelly)
      g.music.mood({ energy: 0.4 });         // back to the calm music (no fuss)
      g.sfx('bonk');
      popups.push({ text: 'Try again!', x: b.x, y: b.y - 60, t: 0, color: '#9bf6ff' });
      ollie.mood = 'think'; ollie.t = 1;
    }
  }

  function starsFor(g) { return wrongQs <= g.pick(2, 1, 1) ? 3 : wrongQs <= g.pick(5, 3, 3) ? 2 : 1; }
  function finishLevel(g) {
    done = true;
    if (L.friends) {
      const all = [{ who: Arcade.profiles.active(), n: raceStars.me || 0, mine: true }]
        .concat(Object.keys(party() ? party().peers : {}).map(k => ({ who: peerOf(k), n: raceStars[k] || 0 })))
        .sort((a, b) => b.n - a.n);
      const star = '<span style="color:#ffd166;-webkit-text-stroke:1.5px #2b2b2b">★</span>';
      const rows = all.map((r, i) => `<div style="display:flex;align-items:center;gap:10px;justify-content:center;margin:4px 0">` +
        `<span style="width:52px;height:52px;display:inline-block;border-radius:50%;overflow:hidden;border:4px solid #2b2b2b;${r.mine ? 'box-shadow:0 0 0 4px #ffd166' : ''}">${Arcade.profiles.avatar(r.who)}</span>` +
        `<span style="font-size:26px;min-width:90px;text-align:left">${star} ${r.n}</span></div>`).join('');
      const top = all[0].n, me = raceStars.me || 0;
      g.achieve('first');
      g.finish({
        win: true, score, stars: me >= top ? 3 : me > 0 ? 2 : 1,
        title: me >= top ? 'You won!' : 'Great playing!', lines: [rows], delay: 500,
        buttons: [{ icon: Arcade.icons.again, label: 'Again', cls: 'big', onClick: () => party().start(L.topic + '~' + Math.floor(Math.random() * 1e6)) },
          { icon: Arcade.net.FRIENDS_PIC, label: 'Friends', cls: 'blue', onClick: () => friendsMenu(g) }],
      });
      say(me >= top ? 'You won!' : 'Great playing!');
      return;
    }
    // stars count the questions that needed more than one try (Nov 23, playtest: counting every wrong tap
    // meant 5-6 bubbles on the later topics gave big kids 1 star every time)
    // (Easy is kinder: 3 stars with 2 such questions, 2 stars with up to 5)
    const stars = starsFor(g);
    if (L.kind === 'trace') traceFinish(g);     // (remember where the next round starts, the tracing trophies)
    g.achieve('first');
    if (misses === 0) g.achieve('perfect');
    if (L.id === 'l6') g.achieve('letters');
    if (L.id === 'l11') g.achieve('math');
    if (L.id === 'l13') g.achieve('all');
    if ((L.id === 'l14' || L.id === 'l15') && (g.save.levels[L.id === 'l14' ? 'l15' : 'l14'] || {}).done) g.achieve('rainbow');
    g.finish({
      win: true, score, stars,
      title: L.kind === 'trace' ? (stars === 3 ? 'Neat writing!' : 'Great tracing!') : stars === 3 ? 'Super smart!' : stars === 2 ? 'Great job!' : 'You did it!',
      // pictures + numbers: a green tick for right first time, a flame for the streak, a golden star
      lines: [
        { icon: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="#06d6a0" stroke="#2b2b2b" stroke-width="3.5"/><path d="M12 20 L18 26 L29 14" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>', text: Math.max(0, nQ() - wrongQs) + ' / ' + nQ() },
        bestStreak >= 3 ? { icon: '<svg viewBox="0 0 40 40"><path d="M20 37 C6 33 8 18 16 6 Q18 16 23 14 C29 21 33 32 20 37 Z" fill="#ff8c42" stroke="#2b2b2b" stroke-width="3"/><path d="M20 34 C14 31 15 25 19 20 Q21 26 24 24 C26 29 25 32 20 34 Z" fill="#ffd166"/></svg>', text: String(bestStreak) } : null,
        nGolden ? { icon: '<svg viewBox="0 0 40 40"><path d="M20 4 l4.7 9.6 10.6 1.5 -7.7 7.5 1.8 10.5 -9.4 -5 -9.4 5 1.8 -10.5 -7.7 -7.5 10.6 -1.5z" fill="#ffd166" stroke="#2b2b2b" stroke-width="3" stroke-linejoin="round"/></svg>', text: String(nGolden) } : null,
      ].filter(Boolean),
      next: true, delay: 500,
    });
    say(L.kind === 'trace' ? (stars === 3 ? 'Neat writing!' : 'Great tracing!') : stars === 3 ? 'Super smart!' : 'Great job!');
    setTimeout(() => checkUnlocks(g), 900);
  }

  function update(g, dt) {
    clock += dt; qTime += dt;
    fx.update(dt);
    for (const p of popups) { p.t += dt; p.y -= 40 * dt; }
    popups = popups.filter(p => p.t < 1);
    if (ollie.t > 0) { ollie.t -= dt; if (ollie.t <= 0) ollie.mood = 'idle'; }
    for (const f of friends) { f.x += f.dir * f.sp * dt; if (f.x < -80) f.dir = 1; if (f.x > W + 80) f.dir = -1; }

    // question card: grows in, and fades out just before the next question
    qIn = Math.min(1, qIn + dt * 3.5);
    if (wait > 0 && wait < 0.4) qOut = Math.min(1, qOut + dt * 3);
    // bubbles stay in their spots and bob a little; after a right answer the others fly away
    for (const b of bubbles) {
      if (b.popped) continue;
      b.wob += dt * 1.6; b.shake = Math.max(0, b.shake - dt);
      if (b.hint) b.hint += dt;                         // the glow of a hint grows in
      if (b.grow < 1) b.grow = Math.min(1, b.grow + dt * 2.6);
      if (b.fly < 0) b.fly += dt;                       // waiting its turn to fly
      else if (b.fly > 0 || b.vy) {
        b.fly += dt; b.vy -= 900 * dt; b.y += b.vy * dt;  // speeds up as it rises
        b.alpha = Math.max(0, Math.min(1, (b.y - 110) / 160));   // fades away before the question card
      }
    }
    // a golden starfish bubble now and then (bonus!). It drifts slowly along the sand from
    // right to left, under the answer bubbles so it never covers them, and fades in and out.
    // (not while tracing: a finger is busy on the letter)
    if (!golden && !done && wait <= 0 && L.kind !== 'trace' && Math.random() < dt / 9) golden = { x: W + 40, y: 478, wob: 0 };
    if (golden) { golden.x -= 60 * dt; golden.wob += dt * 3; if (golden.x < 190) golden = null; }

    // taps (a finger, or the playtest robot's pretend finger)
    const pt = g.input.pointer;
    if (L.kind === 'trace') {
      if (kid.on) kidTrace(g, dt);
      traceStep(g, kid.on ? kid.ptr : pt, dt);
      if (!kid.on && pt.justDown && !tr.on) tapAt(g, pt.x, pt.y);     // (the question / Ollie still answer a tap)
    } else if (kid.on) kidThink(g, dt);
    else if (pt.justDown) tapAt(g, pt.x, pt.y);
    // the Star Road (Nov 24): the worn trail follows a finger sliding over the water (or the mouse)
    g.looks.trail(pt.x, pt.y, { to: fx, key: 'finger', scale: 1.2 });
    // keyboard: type the answer (letters or digits)
    for (const b of bubbles) {
      if (b.popped || b.vy || b.text.length !== 1) continue;
      const code = /[A-Z]/.test(b.text) ? 'Key' + b.text : 'Digit' + b.text;
      if (g.input.hit(code)) { tapBubble(g, b); break; }
    }

    if (wait > 0) {
      wait -= dt;
      if (wait <= 0) { if (qNum >= nQ()) finishLevel(g); else nextQuestion(g); }
    }
  }

  // A tap at x, y (view pixels): the golden starfish, the question (hear it again), Ollie, or the nearest bubble.
  // Returns what it hit ('golden', 'question', 'ollie', a bubble, or null).
  function tapAt(g, x, y) {
    const pt = { x, y };
    g.looks.splash(x, y, { to: fx, count: 5, speed: 110 });     // (the Star Road: a little puff of your trail where you touch)
    // the nearest answer bubble wins if a tap is close to both
    const nearB = Math.min(1e9, ...bubbles.filter(b => !b.popped && !b.vy && b.grow > 0.3).map(b => Math.hypot(pt.x - b.x, pt.y - b.y) - b.r));
    if (golden && Math.hypot(pt.x - golden.x, pt.y - golden.y) < 40 && Math.hypot(pt.x - golden.x, pt.y - golden.y) - 32 < nearB) {
      score += 50; nGolden++; g.sfx('coin');
      g.save.data.golden = (g.save.data.golden || 0) + 1; g.store();
      if (g.save.data.golden >= 5) g.achieve('golden');
      fx.burst(golden.x, golden.y, { count: 24, colors: ['#ffd166', '#fff3b0'], speed: 240, size: 9, shape: 'star', life: 0.7 });
      g.juice.sparkle(golden.x, golden.y, { to: fx, size: 14 }); g.juice.pop('score', 0.5); g.sfx('sparkle');
      popups.push({ text: '+50', x: golden.x, y: golden.y - 40, t: 0, color: '#ffd166' });
      golden = null;
      return 'golden';
    } else if (pt.y < 140 && Math.abs(pt.x - W / 2) < 300) {
      say(q.speak);                                   // tap the question to hear it again
      return 'question';
    } else if (Math.hypot(pt.x - 80, pt.y - 470) < 60) {
      // tapping Ollie makes him giggle (5 times = secret trophy)
      ollie.taps++; ollie.mood = 'happy'; ollie.t = 0.8; g.tone(700, 0.08, { type: 'triangle', slide: 1000, vol: 0.2 });
      if (ollie.taps >= 5) g.achieve('tickle');
      return 'ollie';
    } else {
      let best = null, bd = 1e9;
      for (const b of bubbles) {
        if (b.popped || b.vy || b.grow <= 0.3) continue;     // (not grown in yet: can't be seen, can't be tapped)
        const d = Math.hypot(pt.x - b.x, pt.y - b.y) + (b.tried ? 30 : 0);   // (a tried bubble loses a close call)
        if (d < b.r + 14 + (b.tried ? 30 : 0) && d < bd) { best = b; bd = d; }
      }
      if (best) tapBubble(g, best);
      return best;
    }
  }

  // ---------------------------------------------------------------
  // Tracing (Dec 7, 20-point plan #8): trace big letters + numbers with a finger
  // ---------------------------------------------------------------
  // The shapes (stroke by stroke) are in abc/trace.js (AbcTrace.glyph). How it plays:
  //  * a white slate shows the letter as a fat pale road with dots down the middle; the stroke to
  //    do now has orange arrows, and a green dot where it starts (with its number: 1, 2, 3...);
  //  * put a finger on the green dot and follow the road: the letter fills with color behind the finger.
  //    Very forgiving: the finger may wander up to `tol` px off the road and still paint; lifting the
  //    finger is fine (put it back where the color stopped); going far off just stops the painting
  //    (no "wrong!", no buzz: the green dot waits where the color stopped);
  //  * every stroke done = a ding; the whole letter = sparkles and Ollie says it ("A. A is for apple!");
  //  * stars: a letter is "neat" when most of the time the finger stayed close (`neatTol` px) to the
  //    middle of the road; starsFor() counts the not-so-neat letters like wrong answers, so a wobbly
  //    letter still counts, it just gives fewer stars;
  //  * after HINT seconds without painting, a little star runs along the stroke to show the way.
  // Each round goes on from where the last one stopped (save.data.traceAt), so A-Z come in turn.
  const TRACE_K = 2.2;                                   // the letter box (100 x 140) -> 220 x 308 view pixels
  const TRACE_X = W / 2 - 50 * TRACE_K, TRACE_Y = 188;   // top-left of the letter box
  const SLATE = { x: W / 2 - 165, y: 166, w: 330, h: 354 };
  const AHEAD = 110;          // how far along the road (px) the paint can jump to the finger in one go
  const END = 18;             // this close (px) to the end of a stroke = done
  const traceHint = (g) => g.little ? 3 : 4.5;
  const tp = (p) => [TRACE_X + p[0] * TRACE_K, TRACE_Y + p[1] * TRACE_K, p[2] * TRACE_K];   // letter box -> view (+ distance)
  const STEP_PX = () => AbcTrace.STEP * TRACE_K;
  const idx = (st, s) => Math.max(0, Math.min(st.pts.length - 1, Math.round(s / STEP_PX())));
  const trAt = (st, s) => st.pts[idx(st, s)];            // the road's spot at distance s

  // this round's characters: the next few after where the last round stopped
  function traceRound(g) {
    const at = (g.save.data.traceAt || {})[L.id] || 0, n = g.little ? 4 : L.per, list = [];
    for (let i = 0; i < n; i++) list.push(L.set[(at + i) % L.set.length]);
    return list;
  }
  function traceQuestion(ch) {
    const num = /[0-9]/.test(ch), thing = AbcTrace.THINGS[ch];
    return { kind: 'trace', show: 'trace', key: 't' + ch, answer: ch, choices: [], thing, n: num ? +ch : 0,
      speak: num ? 'Trace the number ' + NUM_WORDS[+ch] + '.' : 'Trace the letter ' + ch + '.',
      well: num ? NUM_WORDS[+ch] + '!' : ch + '.' + (thing ? ' ' + ch + ' is for ' + thing + '!' : '') };
  }
  function startTrace(g, ch) {
    const gl = AbcTrace.glyph(ch);
    tr = { ch, strokes: gl.strokes.map(s => ({ len: s.len * TRACE_K, pts: s.pts.map(tp) })),
      si: 0, s: 0, on: false, samples: 0, neat: 0, offs: 0, idle: 0, nudge: 0, pop: 0, done: false, told: false,
      tol: g.little ? 62 : 46, neatTol: g.little ? 30 : 22 };
  }
  // one game step: follow the finger P ({ x, y, down, justDown }: the real one, the robot's or the demo hand's)
  function traceStep(g, P, dt) {
    const T = tr;
    if (!T) return;
    T.pop = Math.max(0, T.pop - dt * 1.4); T.nudge = Math.max(0, T.nudge - dt);
    if (T.done || wait > 0 || done) { T.on = false; return; }
    const st = T.strokes[T.si], here = trAt(st, T.s);
    T.idle += dt;
    if (T.idle > traceHint(g) && !T.told && T.s === 0) {         // stuck at the start: say where to begin (once a letter)
      T.told = true; say(T.si === 0 ? 'Start at the green dot!' : 'Now the green dot!');
    }
    const near = (k) => Math.hypot(P.x - here[0], P.y - here[1]) < k;
    const was = T.on;
    if (P.justDown) {
      if (near(T.tol + 12)) { T.on = true; g.tone(520, 0.06, { type: 'sine', vol: 0.1 }); }
      else if (P.y > SLATE.y) { T.nudge = 0.8; T.idle = Math.max(T.idle, traceHint(g)); }   // the dot bounces: start here!
    } else if (P.down && !T.on && near(T.tol * 0.7)) T.on = true;   // (slid onto the dot: that's fine too)
    const moved = T.lx == null ? 0 : Math.hypot(P.x - T.lx, P.y - T.ly);   // how far the finger went since the last step
    T.lx = P.down ? P.x : null; T.ly = P.y;
    if (!P.down || !T.on) { T.on = T.on && P.down; T.at = null; return; }
    // the nearest spot of the road a little way ahead of the paint (further when the finger is quick:
    // a slow tablet may only see a fast finger every few centimeters)
    const i0 = idx(st, T.s), i1 = Math.min(st.pts.length - 1, i0 + Math.ceil(Math.max(AHEAD, moved * 1.6) / STEP_PX()));
    let best = i0, bd = 1e9;
    for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(P.x - st.pts[i][0], P.y - st.pts[i][1]);
      if (d < bd) { bd = d; best = i; }
    }
    // the paint only moves when the finger moves FORWARD along the road (T.at = where the finger was on it
    // last step), so coming from the wrong end never paints
    const fwd = was && T.at != null && best > T.at;
    T.at = best;
    if (!was) return;                               // (just started: nothing to paint yet)
    T.samples++;
    if (bd < T.neatTol) T.neat++;
    if (bd < T.tol) { if (fwd && best > i0) { T.s = st.pts[best][2]; T.idle = 0; } }
    else if (bd > T.tol * 2.3) {                    // wandered far off: the paint stops and waits at the green dot
      T.on = false; T.offs++; misses++;
      g.tone(330, 0.08, { type: 'sine', vol: 0.1 });
      return;
    }
    if (T.s >= st.len - END) strokeDone(g, P);
  }
  function strokeDone(g, P) {
    const T = tr, st = T.strokes[T.si], end = st.pts[st.pts.length - 1];
    T.s = 0; T.si++; T.idle = 0; T.told = false; T.at = null;
    fx.burst(end[0], end[1], { count: 10, colors: ['#ffffff', '#ffd166', L.color], speed: 160, size: 7, life: 0.5, shape: 'star' });
    if (T.si >= T.strokes.length) { letterDone(g); return; }
    g.sfx('plink');
    // the next stroke starts right under the finger (e.g. a pointy W)? then keep painting
    const n = T.strokes[T.si].pts[0];
    T.on = !!P.down && Math.hypot(P.x - n[0], P.y - n[1]) < T.tol;
  }
  function letterDone(g) {
    const T = tr, d = g.save.data;
    T.done = true; T.on = false; T.pop = 1;
    T.neatK = T.neat / Math.max(1, T.samples);
    const neat = T.neatK >= (g.little ? 0.45 : 0.6);
    if (!neat) { wrongQs++; firstTry = false; streak = 0; }
    else { streak++; bestStreak = Math.max(bestStreak, streak); }
    score += neat ? 150 : 100;
    d.traced = d.traced || {}; d.traced[T.ch] = (d.traced[T.ch] || 0) + 1;
    g.music.mood({ energy: Math.min(2, 0.4 + streak * 0.3) });
    g.sfx('pop'); setTimeout(() => g.sfx('star'), 80); setTimeout(() => g.sfx('sparkle'), 200);
    // sparkles all over the letter
    for (const st of T.strokes) for (let i = 0; i < st.pts.length; i += 7)
      fx.burst(st.pts[i][0], st.pts[i][1], { count: 2, colors: ['#ffffff', '#ffd166', L.color, '#9bf6ff'], speed: 180, size: 8, gravity: 60, life: 0.8, shape: 'star' });
    g.looks.splash(W / 2, TRACE_Y + 154, { to: fx, count: 14, speed: 260, scale: 1.3 });   // (the Star Road trail bursts out too)
    g.juice.stop(0.05); g.juice.pop('score', 0.4); g.juice.pop('pearls', 0.3);
    popups.push({ text: neat ? pickOne(['Neat!', 'Beautiful!', 'Perfect!']) : pickOne(['Great!', 'Well done!', 'Yes!']), x: SLATE.x + SLATE.w + 125, y: 300, t: 0, color: '#ffd166' });   // (beside the slate, on the water: easy to read)
    ollie.mood = 'happy'; ollie.t = 1.6;
    say(q.well);
    wait = 2.1;
  }
  // after a round: the next round goes on from here; the trophies for every letter / number traced
  function traceFinish(g) {
    const d = g.save.data;
    d.traceAt = d.traceAt || {};
    d.traceAt[L.id] = ((d.traceAt[L.id] || 0) + traceList.length) % L.set.length;
    const got = d.traced || {};
    if (AbcTrace.LETTERS.split('').every(c => got[c])) g.achieve('abc');
    if (AbcTrace.NUMBERS.split('').every(c => got[c])) g.achieve('n123');
    g.store();
  }
  // (tests) what the tracing is doing, in view pixels
  function traceInfo() {
    const T = tr;
    if (!T) return null;
    const st = T.strokes[Math.min(T.si, T.strokes.length - 1)];
    return { ch: T.ch, stroke: T.si, strokes: T.strokes.length, s: Math.round(T.s), len: Math.round(st.len), on: T.on, done: T.done,
      neat: T.samples ? T.neat / T.samples : 1, offs: T.offs, tol: T.tol, hint: T.idle > traceHint(gref), here: T.done ? null : trAt(st, T.s).slice(0, 2),
      path: st.pts.filter((p, i) => i % 3 === 0 || i === st.pts.length - 1).map(p => [Math.round(p[0]), Math.round(p[1])]) };
  }

  function renderTrace(g, ctx, t) {
    const T = tr;
    if (!T) return;
    D.box(ctx, SLATE.x, SLATE.y + 6, SLATE.w, SLATE.h, 28, 'rgba(0,0,0,0.25)', 0);
    D.box(ctx, SLATE.x, SLATE.y, SLATE.w, SLATE.h, 28, '#fffdf4', 5);
    ctx.save();
    // a happy bounce when the letter is done
    if (T.pop > 0) {
      const k = 1 + 0.1 * Math.sin(Math.min(1, (1 - T.pop) * 2.2) * Math.PI);
      ctx.translate(W / 2, TRACE_Y + 154); ctx.scale(k, k); ctx.translate(-W / 2, -(TRACE_Y + 154));
    }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const line = (st, upto, w, col) => {
      ctx.beginPath(); ctx.moveTo(st.pts[0][0], st.pts[0][1]);
      for (const p of st.pts) { if (p[2] > upto) break; ctx.lineTo(p[0], p[1]); }
      ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke();
    };
    // 1. the road (every stroke, fat and pale) with dots down the middle
    for (const st of T.strokes) line(st, 1e9, 44, '#dde7fb');
    ctx.fillStyle = '#9fb0d6';
    for (const st of T.strokes) for (let i = 0; i < st.pts.length; i += 3) { ctx.beginPath(); ctx.arc(st.pts[i][0], st.pts[i][1], 4, 0, Math.PI * 2); ctx.fill(); }
    // 2. the paint: the strokes done + the one being traced up to the paint
    const painted = (i) => i < T.si ? 1e9 : i === T.si ? T.s : -1;
    T.strokes.forEach((st, i) => { if (painted(i) > 0) line(st, painted(i), 36, INK); });
    T.strokes.forEach((st, i) => { if (painted(i) > 0) line(st, painted(i), 27, L.color); });
    if (!T.done) {
      const st = T.strokes[T.si];
      // 3. orange arrows along the stroke to do, sliding gently the way to go
      const gap = 62, slide = Arcade.calm() ? 0 : (t * 28) % gap;   // (still in Calm motion)
      for (let s = T.s + 40 + slide; s < st.len - 14; s += gap) {
        const i = idx(st, s), a = st.pts[Math.max(0, i - 2)], b = st.pts[Math.min(st.pts.length - 1, i + 2)];
        ctx.save(); ctx.translate(st.pts[i][0], st.pts[i][1]); ctx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
        ctx.beginPath(); ctx.moveTo(-7, -10); ctx.lineTo(5, 0); ctx.lineTo(-7, 10);
        ctx.lineWidth = 6; ctx.strokeStyle = '#ff8c42'; ctx.stroke(); ctx.restore();
      }
      // 4. where the later strokes start: little gray numbers
      for (let i = T.si + 1; i < T.strokes.length; i++) {
        const p = T.strokes[i].pts[0];
        D.circle(ctx, p[0], p[1], 14, '#ffffff', 3);
        D.text(ctx, String(i + 1), p[0], p[1] + 1, { size: 18, color: '#9fb0d6', stroke: false });
      }
      // 5. the green dot: where to start (pulses; bounces after a tap somewhere else), or the pen tip while tracing
      const here = trAt(st, T.s), pulse = Math.sin(t * 5);
      if (T.on) {
        D.circle(ctx, here[0], here[1], 20, '#ffffff', 4);
        D.star(ctx, here[0], here[1], 14, '#ffd166', 3);
      } else {
        const r = 22 + pulse * 2.5 + T.nudge * 10 * Math.abs(Math.sin(T.nudge * 12));
        ctx.fillStyle = `rgba(56,176,0,${0.25 + 0.15 * pulse})`; ctx.beginPath(); ctx.arc(here[0], here[1], r + 10, 0, Math.PI * 2); ctx.fill();
        D.circle(ctx, here[0], here[1], r, '#38b000', 4);
        if (T.s === 0) D.text(ctx, String(T.si + 1), here[0], here[1] + 1, { size: 22, color: '#ffffff', lineWidth: 5 });
      }
      // 6. a hint: a little star runs along the stroke to show the way
      if (T.idle > traceHint(g) && !T.on) {
        const k = ((T.idle - traceHint(g)) % 2.4) / 1.7;
        if (k <= 1) {
          const p = trAt(st, T.s + (st.len - T.s) * k);
          ctx.globalAlpha = Math.min(1, (1 - k) * 4);
          D.star(ctx, p[0], p[1], 15, '#ffd166', 3);
          ctx.globalAlpha = 1;
        }
      }
    }
    ctx.restore();
  }

  // the playtest robot for tracing: a pretend finger follows the road at a child's speed, wobbling side
  // to side; little kids wobble more, lift the finger now and then and sometimes wander far off
  function kidTrace(g, dt) {
    const K = kid, P = K.ptr, S = K.stats, little = !!g.little, T = tr;
    P.justDown = false; S.time += dt;
    if (!T || T.done || wait > 0 || done) { P.down = false; return; }
    if (K.q !== qNum) { K.q = qNum; K.si = -1; S.perQ.push(0); }
    const st = T.strokes[T.si];
    if (K.si !== T.si) { K.si = T.si; P.down = false; K.wait = (little ? 1.2 : 0.7) + kr() * (little ? 2 : 1); K.ph = kr() * 6; return; }
    if (!P.down) {
      K.wait -= dt;
      if (K.wait > 0) return;
      K.u = T.s;                                               // the finger goes down near the green dot
      const p = trAt(st, K.u), wob = little ? 16 : 9;
      P.x = p[0] + kgauss() * wob; P.y = p[1] + kgauss() * wob; P.down = P.justDown = true;
      S.taps++; S.perQ[S.perQ.length - 1]++;
      return;
    }
    if (!T.on) { P.down = false; K.wait = 0.6 + kr(); S.wrong++; return; }   // the paint stopped: start again at the dot
    K.u = Math.min(st.len, K.u + (little ? 150 : 230) * (0.7 + 0.6 * kr()) * dt);
    K.ph += dt * (2 + kr() * 3);
    const i = idx(st, K.u), a = st.pts[Math.max(0, i - 1)], b = st.pts[Math.min(st.pts.length - 1, i + 1)];
    const nx = -(b[1] - a[1]), ny = b[0] - a[0], nl = Math.hypot(nx, ny) || 1;
    const off = Math.sin(K.ph) * (little ? 20 : 11) + kgauss() * (little ? 6 : 3);
    P.x = st.pts[i][0] + nx / nl * off; P.y = st.pts[i][1] + ny / nl * off;
    if (little && kr() < dt * 0.25) { P.down = false; K.wait = 0.5 + kr(); S.slips++; }            // lifts the finger
    else if (kr() < dt * (little ? 0.12 : 0.03)) { P.x += (kr() - 0.5) * 260; P.y += (kr() - 0.5) * 260; S.other++; }   // wanders off
  }

  // "Show me" for tracing: the hand traces each stroke of the first letter, then "Your turn!"
  function demoTrace(g, hand, t) {
    if (t < 0.1) demoQ = -1;
    if (!tr || done || hand.busy()) return;
    if (tr.done) { hand.done(); return; }
    const key = qNum + '/' + tr.si;
    if (demoQ !== key) { demoQ = key; demoWait = tr.si === 0 ? 1.1 : 0.35; return; }
    demoWait -= 1 / 120;
    if (demoWait > 0) return;
    const st = tr.strokes[tr.si], pts = [];
    st.pts.forEach((p, i) => { if (p[2] >= tr.s && (i % 2 === 0 || i === st.pts.length - 1)) pts.push(p[0], p[1]); });
    if (pts.length < 4) return;
    hand.path(pts, Math.max(0.5, Math.min(1.6, (st.len - tr.s) / 260)), 0.1);
    demoWait = 99;           // (the next stroke gets its own key)
  }

  // ---------------------------------------------------------------
  // The playtest robot (Nov 23, new plan point 5, part 5): a pretend child
  // ---------------------------------------------------------------
  // tools/playtest.py turns it on with __abcKid(true, seed) and fast-forwards with __abcStep(sec).
  // How a child answers (a model, not a real child: it shows where to look):
  //  * listens to the question, then taps after a few seconds (little kids take longer);
  //  * knows the answer some of the time (KNOW: by kind of question, big / little kids); otherwise guesses;
  //  * after a wrong bubble big kids try a different one; little kids sometimes tap the SAME wrong one again;
  //  * the finger lands near the bubble, not exactly on it (little fingers wobble more);
  //  * now and then a little kid taps somewhere else (the sand, the fish).
  const KNOW = {      // chance to know the answer: [big kid, little kid]
    count5: [0.97, 0.85], count10: [0.92, 0.6], find: [0.92, 0.6], add5: [0.85, 0.45], add10: [0.75, 0.3],
    sub5: [0.8, 0.35], sub10: [0.7, 0.25], first: [0.8, 0.4], lower: [0.75, 0.35], missing: [0.7, 0.3],
    color: [0.97, 0.8], shape: [0.93, 0.7],
  };
  const kid = { on: false, seed: 1, stats: {}, ptr: { x: 0, y: 0, down: false, justDown: false } };
  function kr() {      // dice (mulberry32: the simple 16807 dice gave this pattern of draws too few "knows")
    let t = (kid.seed = (kid.seed + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function kgauss() { return (kr() + kr() + kr() - 1.5) * 2; }
  function kidReset(on, seed) {
    Object.assign(kid, { on: !!on, seed: Math.max(1, (seed | 0) % 2147483646), q: -1, wait: 0, tried: [], si: -1, u: 0, ph: 0,
      ptr: { x: 0, y: 0, down: false, justDown: false },      // (tracing: the pretend finger)
      stats: { taps: 0, wrong: 0, same: 0, slips: 0, nothing: 0, golden: 0, other: 0, hints: 0, time: 0, perQ: [] } });
  }
  function knowChance(g) {
    const k = q.kind, big = !g.little ? 0 : 1, max = L.max || 10;
    const key = k === 'count' || k === 'add' || k === 'sub' ? k + (max <= 5 ? 5 : 10) : k;
    return (KNOW[key] || KNOW.find)[big];
  }
  function kidThink(g, dt) {
    const K = kid, S = K.stats, little = !!g.little;
    S.time += dt;
    if (wait > 0 || done || !q) return;
    if (K.q !== qNum) { K.q = qNum; K.tried = []; K.wait = (little ? 3 : 2) + kr() * (little ? 4 : 2.5); S.perQ.push(0); return; }
    K.wait -= dt;
    if (K.wait > 0) return;
    const open = bubbles.filter(b => !b.popped && !b.vy && b.grow >= 1);
    if (!open.length) return;
    let want;
    const hint = open.find(b => b.hint);                     // a glowing bubble (the game's hint) is tapped by most children
    if (hint && kr() < 0.85) { want = hint; S.hints++; }
    else if (kr() < knowChance(g) * (K.tried.length ? 0.7 : 1)) want = open.find(b => b.text === q.answer);
    else {
      const pool = (K.tried.length && kr() < (little ? 0.3 : 0.05)) ? open.filter(b => K.tried.includes(b)) : open.filter(b => !K.tried.includes(b));   // a guess (it can be right too)
      want = pool.length ? pool[Math.floor(kr() * pool.length)] : open[Math.floor(kr() * open.length)];
      if (K.tried.includes(want)) S.same++;
    }
    S.taps++; S.perQ[S.perQ.length - 1]++;
    if (little && kr() < 0.05) {                             // a tap somewhere else
      const r = tapAt(g, 200 + kr() * 740, 180 + kr() * 340);
      if (r === 'golden') S.golden++; else if (r && r.text) { S.slips++; if (r.text !== q.answer) { S.wrong++; K.tried.push(r); } } else S.nothing++;
    } else {
      const wob = little ? 24 : 14;
      const x = want.x + Math.sin(want.wob * 0.7) * 4 + kgauss() * wob, y = want.y + Math.sin(want.wob) * 7 + kgauss() * wob;
      const r = tapAt(g, x, y);
      if (r === want) { if (want.text !== q.answer) { S.wrong++; K.tried.push(want); } }
      else if (r && r.text) { S.slips++; if (r.text !== q.answer) { S.wrong++; K.tried.push(r); } }
      else if (r === 'golden') S.golden++;
      else if (r) S.other++;
      else S.nothing++;
    }
    K.wait = (little ? 1.2 : 0.8) + kr() * (little ? 2 : 1.2);   // a moment before the next try
  }

  // ---------------------------------------------------------------
  // Drawing
  // ---------------------------------------------------------------
  function render(g, ctx) {
    const t = clock || 0;
    // the sea
    const sea = ctx.createLinearGradient(0, 0, 0, H);
    sea.addColorStop(0, '#6fd3ff'); sea.addColorStop(0.5, '#2a9df4'); sea.addColorStop(1, '#1b5fbf');
    ctx.fillStyle = sea; ctx.fillRect(0, 0, W, H);
    // light rays from the surface
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let k = 0; k < 5; k++) {
      const x = 120 + k * 190 + Math.sin(t * 0.4 + k) * 30;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 70, 0); ctx.lineTo(x + 170, H); ctx.lineTo(x + 60, H); ctx.fill();
    }
    if (!L) return;
    for (const f of friends) drawFriend(ctx, f.id, f.x, f.y + Math.sin(t + f.ph) * 10, f.dir, t, 0.85);
    // sand and seaweed
    ctx.fillStyle = '#f4d58d'; ctx.beginPath(); ctx.moveTo(0, H - 46);
    for (let x = 0; x <= W; x += 40) ctx.lineTo(x, H - 46 + Math.sin(x * 0.02) * 6);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    for (const [x, h, c] of [[200, 110, '#2a9d8f'], [240, 80, '#52b788'], [700, 120, '#2a9d8f'], [740, 90, '#52b788'], [900, 100, '#2a9d8f']]) {
      ctx.beginPath(); ctx.moveTo(x, H - 40);
      for (let k = 1; k <= 6; k++) ctx.lineTo(x + Math.sin(t * 1.5 + k + x) * 10, H - 40 - h * k / 6);
      ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 16; ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = 9; ctx.stroke();
    }
    // golden starfish bubble
    if (golden) {
      const gy = golden.y + Math.sin(golden.wob) * 6;
      ctx.globalAlpha = Math.max(0, Math.min(1, (golden.x - 190) / 80, (W + 40 - golden.x) / 80));
      drawBubble(ctx, golden.x, gy, 32, 'rgba(255,230,140,0.35)');
      D.star(ctx, golden.x, gy, 19, '#ffd166', 3);
      ctx.globalAlpha = 1;
    }
    if (L.kind === 'trace') renderTrace(g, ctx, t);   // (tracing: the slate with the big letter)
    // the answer bubbles
    for (const b of bubbles) {
      if (b.popped || b.grow <= 0 || b.alpha <= 0) continue;
      const sx = Math.sin(b.shake * 40) * 10 * (b.shake > 0 ? 1 : 0);
      const x = b.x + Math.sin(b.wob * 0.7) * 4 + sx, y = b.y + Math.sin(b.wob) * 7;   // a gentle bob
      // growing in: a little overshoot ("boing") so it feels bubbly
      const k = b.grow, sc = k >= 1 ? 1 : 1 + 1.7 * Math.pow(k - 1, 3) + 0.7 * Math.pow(k - 1, 2);
      ctx.save(); ctx.globalAlpha = b.alpha * Math.min(1, k * 3) * (b.tried ? 0.4 : 1);   // a tried wrong bubble goes see-through
      const jq = g.juice.squash(b);                 // (squash: the jelly wobble after a wrong tap)
      ctx.translate(x, y); ctx.scale(sc * jq.sx * (b.tried ? 0.82 : 1), sc * jq.sy * (b.tried ? 0.82 : 1));
      if (b.hint) {                                 // a hint: a soft golden glow that breathes
        const gk = Math.min(1, b.hint * 2) * (0.75 + 0.25 * Math.sin(b.hint * 5));
        const gr = ctx.createRadialGradient(0, 0, b.r * 0.8, 0, 0, b.r * 1.55);
        gr.addColorStop(0, `rgba(255,214,102,${0.85 * gk})`); gr.addColorStop(1, 'rgba(255,214,102,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, b.r * 1.55, 0, Math.PI * 2); ctx.fill();
      }
      drawBubble(ctx, 0, 0, b.r, 'rgba(255,255,255,0.18)');
      if (q.kind === 'color') drawBlob(ctx, 0, 0, b.r * 0.6, colorOf(b.text), b.wob);   // a paint blob
      else if (q.kind === 'shape') drawShape(ctx, b.text, 0, 0, b.r * 0.64, q.tints[b.text], 4);
      else D.text(ctx, b.text, 0, 3, { size: b.text.length > 1 ? 46 : 54, color: '#ffffff', lineWidth: 9 });
      ctx.restore();
    }
    drawOllie(ctx, 80, 470, t);
    fx.draw(ctx);
    // the question card pops in and fades out (no hard switch)
    const qs = qOut > 0 ? 1 - qOut * 0.08 : 0.85 + 0.15 * (1 - Math.pow(1 - qIn, 3));
    ctx.save(); ctx.globalAlpha = Math.min(1, qIn * 2) * (1 - qOut);
    ctx.translate(W / 2, 73); ctx.scale(qs, qs); ctx.translate(-W / 2, -73);
    drawQuestion(ctx, t);
    ctx.restore();
    // progress: 10 pearls under the question (tracing: one a letter)
    for (let i = 0; i < nQ(); i++) {
      const x = W / 2 - (nQ() - 1) * 15 + i * 30, on = i < qNum - (wait > 0 ? 0 : 1);
      const last = on && i === qNum - (wait > 0 ? 1 : 2);   // (the newest pearl boings in)
      D.circle(ctx, x, 152, 10 * (last ? g.juice.size('pearls') : 1), on ? '#ffffff' : 'rgba(255,255,255,0.25)', 3);
      if (on) D.circle(ctx, x - 3, 149, 3, '#bde0fe', 0);
    }
    D.text(ctx, String(score), W - 140, 40, { size: 34 * g.juice.size('score'), color: '#ffd166' });
    for (const p of popups) { ctx.globalAlpha = Math.max(0, 1 - p.t); D.text(ctx, p.text, p.x, p.y, { size: 34 * (1 + 0.4 * Math.max(0, 1 - p.t * 5)), color: p.color }); ctx.globalAlpha = 1; }
  }

  function drawBubble(ctx, x, y, r, fill) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(43,43,43,0.5)'; ctx.beginPath(); ctx.arc(x, y, r + 3, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.ellipse(x - r * 0.4, y - r * 0.45, r * 0.22, r * 0.12, -0.7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + r * 0.5, y + r * 0.45, r * 0.07, 0, Math.PI * 2); ctx.fill();
  }

  // The question card at the top
  function drawQuestion(ctx, t) {
    if (!q) return;
    const x = W / 2 - 260, y = 10, w = 520, h = 126;
    D.box(ctx, x, y + 5, w, h, 24, 'rgba(0,0,0,0.25)', 0);
    D.box(ctx, x, y, w, h, 24, '#ffffff', 5);
    // speaker icon: tap to hear it again
    ctx.save(); ctx.translate(x + w - 44, y + 32); ctx.fillStyle = voiceOn ? L.color : '#ccc'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-14, -6); ctx.lineTo(-6, -6); ctx.lineTo(4, -14); ctx.lineTo(4, 14); ctx.lineTo(-6, 6); ctx.lineTo(-14, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(6, 0, 10, -0.8, 0.8); ctx.stroke(); ctx.restore();
    const cx = W / 2, cy = y + h / 2 + 2;
    if (q.show === 'count') {
      // fish to count, in neat rows
      const rows = Math.ceil(q.count / 5), cols = Math.min(5, q.count), gap = 62;
      fishSeeds.forEach((f) => {
        const fx0 = cx - (cols - 1) * gap / 2 + f.col * gap, fy = cy - (rows - 1) * 26 + f.row * 52;
        drawFish(ctx, fx0, fy + Math.sin(t * 3 + f.col) * 2, 0.75, f.c);
      });
      D.text(ctx, '?', x + 40, cy, { size: 48, color: L.color });
    } else if (q.show === 'letter') {
      D.text(ctx, q.big, cx, cy + 4, { size: 92, color: L.color, lineWidth: 12 });
      if (q.kind === 'lower') D.text(ctx, '→ ?', cx + 110, cy, { size: 44, color: '#2b2b2b', stroke: false });
    } else if (q.show === 'sum') {
      // the sum in numbers, with dots underneath to count on
      D.text(ctx, q.a + ' ' + (q.op === '+' ? '+' : '−') + ' ' + q.b + ' = ?', cx, cy - 16, { size: 56, color: L.color, lineWidth: 10 });
      const dots = q.op === '+' ? q.a + q.b : q.a, total = dots, dw = Math.min(28, 440 / total);
      for (let i = 0; i < total; i++) {
        const dx = cx - (total - 1) * dw / 2 + i * dw, gone = q.op === '-' && i >= q.a - q.b;
        const col = q.op === '+' ? (i < q.a ? '#ff8c42' : '#06d6a0') : '#ff8c42';
        D.circle(ctx, dx, cy + 38, dw * 0.36, gone ? '#eeeeee' : col, 2.5);
        if (gone) { ctx.strokeStyle = '#ef476f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(dx - 7, cy + 31); ctx.lineTo(dx + 7, cy + 45); ctx.stroke(); }
      }
    } else if (q.show === 'thing') {
      drawThing(ctx, q.thing, cx - 70, cy, 46, t);
      D.text(ctx, '= ?', cx + 60, cy, { size: 54, color: L.color, lineWidth: 10 });
    } else if (q.show === 'colorfind') {
      // little kids: the color to match + its name; big kids: just the name (and the voice)
      if (q.match) { drawBlob(ctx, cx - 90, cy, 40, colorOf(q.answer), t * 2); D.text(ctx, q.answer, cx + 50, cy + 2, { size: 50, color: colorOf(q.answer), lineWidth: 10 }); }
      else D.text(ctx, q.answer, cx, cy + 2, { size: 62, color: '#ffffff', lineWidth: 10 });
    } else if (q.show === 'colorthing') {
      drawColorThing(ctx, q.thing, cx - 70, cy, 44, q.solved ? colorOf(q.answer) : '#ffffff');
      D.text(ctx, '= ?', cx + 60, cy, { size: 54, color: L.color, lineWidth: 10 });
    } else if (q.show === 'shapefind') {
      // the shape to find, in white (the bubbles have colors: it's the shape that counts)
      drawShape(ctx, q.answer, cx - 70, cy, 42, '#ffffff', 5);
      D.text(ctx, '?', cx + 60, cy, { size: 64, color: L.color, lineWidth: 10 });
    } else if (q.show === 'shapething') {
      drawShapeThing(ctx, q.thing, cx - 70, cy, 44);
      D.text(ctx, '= ?', cx + 60, cy, { size: 54, color: L.color, lineWidth: 10 });
    } else if (q.show === 'trace') {
      // tracing: the letter + its picture ("A is for apple"), or the number + that many fish
      const pic = q.thing || (q.n > 0);
      D.text(ctx, q.answer, pic ? cx - 120 : cx, cy + 4, { size: 92, color: L.color, lineWidth: 12 });
      if (q.thing) drawThing(ctx, q.thing, cx + 60, cy, 44, t);
      else if (q.n > 0) for (let i = 0; i < q.n; i++) {
        const per = q.n > 5 ? Math.ceil(q.n / 2) : q.n, col = i % per, row = Math.floor(i / per), rows = Math.ceil(q.n / per);
        drawFish(ctx, cx + 60 + (col - (per - 1) / 2) * 44, cy + (row - (rows - 1) / 2) * 40 + Math.sin(t * 3 + i) * 2, 0.55, ['#ffd166', '#ff8c42', '#ff8fab', '#06d6a0'][i % 4]);
      }
    } else if (q.show === 'missing') {
      drawThing(ctx, q.thing, x + 80, cy, 40, t);
      D.text(ctx, q.shown, cx + 50, cy + 4, { size: 66, color: L.color, lineWidth: 10 });
    }
  }

  // Ollie the octopus (the teacher)
  function drawOllie(ctx, x, y, t) {
    const bob = Math.sin(t * 2) * 4 + (ollie.mood === 'happy' ? -Math.abs(Math.sin(t * 12)) * 10 : 0);
    ctx.save(); ctx.translate(x, y + bob);
    // legs
    ctx.lineCap = 'round';
    for (let k = 0; k < 5; k++) {
      const lx = -36 + k * 18;
      ctx.beginPath(); ctx.moveTo(lx, 10); ctx.quadraticCurveTo(lx + Math.sin(t * 3 + k) * 14, 40, lx + Math.sin(t * 3 + k + 1) * 10, 58);
      ctx.strokeStyle = INK; ctx.lineWidth = 18; ctx.stroke(); ctx.strokeStyle = '#c77dff'; ctx.lineWidth = 11; ctx.stroke();
    }
    // head
    ctx.beginPath(); ctx.ellipse(0, -8, 46, 42, 0, 0, Math.PI * 2); ctx.fillStyle = '#c77dff'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
    // graduation cap (he's a teacher!)
    ctx.fillStyle = '#2b2b2b'; ctx.beginPath(); ctx.moveTo(-34, -48); ctx.lineTo(0, -62); ctx.lineTo(34, -48); ctx.lineTo(0, -36); ctx.closePath(); ctx.fill();
    ctx.fillRect(-18, -46, 36, 12);
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -50); ctx.lineTo(28, -40); ctx.lineTo(28, -26); ctx.stroke();
    D.circle(ctx, 28, -24, 4, '#ffd166', 0);
    // face
    if (ollie.mood === 'happy') {
      ctx.strokeStyle = INK; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(-15, -8, 7, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      ctx.beginPath(); ctx.arc(15, -8, 7, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    } else {
      D.circle(ctx, -15, -10, 8, INK, 0); D.circle(ctx, 15, -10, 8, INK, 0);
      D.circle(ctx, -12, -13, 3, '#fff', 0); D.circle(ctx, 18, -13, 3, '#fff', 0);
    }
    D.circle(ctx, -28, 6, 6, '#ff8fab', 0); D.circle(ctx, 28, 6, 6, '#ff8fab', 0);
    ctx.beginPath();
    if (ollie.mood === 'think') { ctx.arc(0, 14, 5, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill(); }
    else { ctx.arc(0, 6, 12, 0.2, Math.PI - 0.2); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke(); }
    ctx.restore();
  }

  function drawFish(ctx, x, y, s, color) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-42, -14); ctx.lineTo(-42, 14); ctx.closePath(); ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 0, 30, 20, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    D.circle(ctx, 14, -5, 5, INK, 0); D.circle(ctx, 15.5, -6.5, 1.8, '#fff', 0);
    ctx.restore();
  }

  // Simple pictures for the word questions
  function drawThing(ctx, thing, x, y, s, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 40, s / 40);
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const fillStroke = (c) => { ctx.fillStyle = c; ctx.fill(); ctx.stroke(); };
    const eyes = (ex, ey, gap) => { D.circle(ctx, ex - gap, ey, 4, INK, 0); D.circle(ctx, ex + gap, ey, 4, INK, 0); };
    if (thing === 'apple') {
      ctx.beginPath(); ctx.moveTo(0, -24); ctx.bezierCurveTo(30, -40, 46, 0, 22, 30); ctx.quadraticCurveTo(0, 40, -22, 30); ctx.bezierCurveTo(-46, 0, -30, -40, 0, -24); fillStroke('#ef476f');
      ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(4, -38); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(14, -36, 10, 5, -0.5, 0, 7); fillStroke('#52b788');
    } else if (thing === 'ball') {
      ctx.beginPath(); ctx.arc(0, 0, 34, 0, 7); fillStroke('#4cc9f0');
      ctx.beginPath(); ctx.arc(0, 0, 34, -0.6, 0.6); ctx.lineTo(0, 0); ctx.closePath(); fillStroke('#ffd166');
      ctx.beginPath(); ctx.arc(0, 0, 34, 2.5, 3.7); ctx.lineTo(0, 0); ctx.closePath(); fillStroke('#ef476f');
    } else if (thing === 'cat') {
      ctx.beginPath(); ctx.moveTo(-30, -14); ctx.lineTo(-26, -40); ctx.lineTo(-8, -26); ctx.lineTo(8, -26); ctx.lineTo(26, -40); ctx.lineTo(30, -14); ctx.quadraticCurveTo(36, 30, 0, 30); ctx.quadraticCurveTo(-36, 30, -30, -14); fillStroke('#ffb703');
      eyes(0, -6, 12); ctx.beginPath(); ctx.moveTo(-4, 6); ctx.lineTo(4, 6); ctx.lineTo(0, 11); ctx.closePath(); ctx.fillStyle = '#ff8fab'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-14, 10); ctx.lineTo(-40, 6); ctx.moveTo(14, 10); ctx.lineTo(40, 6); ctx.stroke();
    } else if (thing === 'dog') {
      ctx.beginPath(); ctx.ellipse(-30, -6, 12, 22, 0.3, 0, 7); fillStroke('#8b5a2b');
      ctx.beginPath(); ctx.ellipse(30, -6, 12, 22, -0.3, 0, 7); fillStroke('#8b5a2b');
      ctx.beginPath(); ctx.arc(0, 0, 30, 0, 7); fillStroke('#d4a373');
      eyes(0, -8, 11); ctx.beginPath(); ctx.ellipse(0, 8, 8, 6, 0, 0, 7); ctx.fillStyle = INK; ctx.fill();
      ctx.beginPath(); ctx.arc(0, 14, 8, 0.3, Math.PI - 0.3); ctx.stroke();
    } else if (thing === 'egg') {
      ctx.beginPath(); ctx.ellipse(0, 4, 28, 36, 0, 0, 7); fillStroke('#fff7e6');
      ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-14, -8); ctx.lineTo(-4, 2); ctx.lineTo(8, -8); ctx.lineTo(18, 2); ctx.lineTo(27, -4); ctx.stroke();
    } else if (thing === 'fish') {
      drawFish(ctx, 4, 0, 1.2, '#ff8c42');
    } else if (thing === 'hat') {
      ctx.beginPath(); ctx.ellipse(0, 20, 44, 10, 0, 0, 7); fillStroke('#9b5de5');
      ctx.beginPath(); ctx.moveTo(-24, 20); ctx.lineTo(-20, -28); ctx.quadraticCurveTo(0, -36, 20, -28); ctx.lineTo(24, 20); ctx.closePath(); fillStroke('#9b5de5');
      ctx.fillStyle = '#ffd166'; ctx.fillRect(-23, 4, 46, 9); ctx.strokeRect(-23, 4, 46, 9);
    } else if (thing === 'kite') {
      ctx.beginPath(); ctx.moveTo(0, -38); ctx.lineTo(26, -6); ctx.lineTo(0, 26); ctx.lineTo(-26, -6); ctx.closePath(); fillStroke('#ef476f');
      ctx.beginPath(); ctx.moveTo(0, -38); ctx.lineTo(0, 26); ctx.moveTo(-26, -6); ctx.lineTo(26, -6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 26); ctx.quadraticCurveTo(10, 34, 0, 42); ctx.stroke();
    } else if (thing === 'moon') {
      ctx.beginPath(); ctx.arc(0, 0, 34, 0.9, Math.PI * 2 - 0.9, false); ctx.quadraticCurveTo(-6, 0, 21, 27); fillStroke('#ffe066');
    } else if (thing === 'pig') {
      ctx.beginPath(); ctx.moveTo(-24, -20); ctx.lineTo(-30, -38); ctx.lineTo(-10, -28); ctx.closePath(); fillStroke('#ffafcc');
      ctx.beginPath(); ctx.moveTo(24, -20); ctx.lineTo(30, -38); ctx.lineTo(10, -28); ctx.closePath(); fillStroke('#ffafcc');
      ctx.beginPath(); ctx.arc(0, 0, 32, 0, 7); fillStroke('#ffafcc');
      eyes(0, -10, 12); ctx.beginPath(); ctx.ellipse(0, 8, 14, 10, 0, 0, 7); fillStroke('#ff8fab');
      D.circle(ctx, -5, 8, 3, INK, 0); D.circle(ctx, 5, 8, 3, INK, 0);
    } else if (thing === 'star') {
      D.star(ctx, 0, 0, 38, '#ffd166', 4);
    } else if (thing === 'tree') {
      ctx.fillStyle = '#8b5a2b'; ctx.fillRect(-8, 6, 16, 32); ctx.strokeRect(-8, 6, 16, 32);
      ctx.beginPath(); ctx.arc(0, -10, 26, 0, 7); fillStroke('#52b788');
      ctx.beginPath(); ctx.arc(-18, 0, 16, 0, 7); fillStroke('#52b788'); ctx.beginPath(); ctx.arc(18, 0, 16, 0, 7); fillStroke('#52b788');
    } else if (thing === 'bus') {
      D.box(ctx, -44, -26, 88, 46, 10, '#ffd166', 4);
      for (const wx of [-34, -10, 14]) { ctx.fillStyle = '#bde0fe'; ctx.fillRect(wx, -18, 18, 16); ctx.strokeRect(wx, -18, 18, 16); }
      D.circle(ctx, -24, 22, 9, '#555', 4); D.circle(ctx, 24, 22, 9, '#555', 4);
    } else if (thing === 'cake') {
      D.box(ctx, -32, -8, 64, 38, 6, '#ffafcc', 4);
      ctx.beginPath(); ctx.moveTo(-32, 2); ctx.quadraticCurveTo(-24, 10, -16, 2); ctx.quadraticCurveTo(-8, 10, 0, 2); ctx.quadraticCurveTo(8, 10, 16, 2); ctx.quadraticCurveTo(24, 10, 32, 2); ctx.stroke();
      ctx.fillStyle = '#4cc9f0'; ctx.fillRect(-3, -28, 6, 20); ctx.strokeRect(-3, -28, 6, 20);
      ctx.beginPath(); ctx.ellipse(0, -34, 5, 8, 0, 0, 7); ctx.fillStyle = '#ff8c42'; ctx.fill();
    }
    ctx.restore();
  }

  // ---- Colors + Shapes pictures (Nov 24) ----
  // a round paint blob with a wobbly edge and a shine (ph = where the wobble is, so it moves a little)
  function drawBlob(ctx, x, y, r, fill, ph = 0) {
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = i / 40 * Math.PI * 2, rr = r * (1 + 0.07 * Math.sin(a * 5 + ph * 0.6) + 0.04 * Math.sin(a * 3 - ph * 0.4));
      if (i) ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(-r * 0.35, -r * 0.38, r * 0.24, r * 0.13, -0.7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // a shape, s = about half its size
  function drawShape(ctx, name, x, y, s, fill, lw = 5) {
    ctx.save(); ctx.translate(x, y);
    ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.fillStyle = fill;
    ctx.beginPath();
    if (name === 'circle') ctx.arc(0, 0, s, 0, Math.PI * 2);
    else if (name === 'square') ctx.roundRect(-s * 0.85, -s * 0.85, s * 1.7, s * 1.7, s * 0.08);
    else if (name === 'rectangle') ctx.roundRect(-s * 1.1, -s * 0.6, s * 2.2, s * 1.2, s * 0.08);
    else if (name === 'oval') ctx.ellipse(0, 0, s * 1.08, s * 0.66, 0, 0, Math.PI * 2);
    else if (name === 'triangle') { ctx.moveTo(0, -s); ctx.lineTo(s * 1.05, s * 0.8); ctx.lineTo(-s * 1.05, s * 0.8); ctx.closePath(); }
    else if (name === 'diamond') { ctx.moveTo(0, -s * 1.08); ctx.lineTo(s * 0.72, 0); ctx.lineTo(0, s * 1.08); ctx.lineTo(-s * 0.72, 0); ctx.closePath(); }
    else if (name === 'heart') {
      ctx.moveTo(0, s * 0.95);
      ctx.bezierCurveTo(-s * 1.6, s * 0.05, -s * 1.05, -s * 1.3, 0, -s * 0.5);
      ctx.bezierCurveTo(s * 1.05, -s * 1.3, s * 1.6, s * 0.05, 0, s * 0.95);
    } else if (name === 'star') {
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? s * 0.48 : s * 1.08;
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr + s * 0.08);
      }
      ctx.closePath();
    }
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  // things that have a color ("What color is the apple?"): fill = white until it's answered
  function drawColorThing(ctx, thing, x, y, s, fill) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 40, s / 40);
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const fs = (c) => { ctx.fillStyle = c; ctx.fill(); ctx.stroke(); };
    if (thing === 'apple') {
      ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(4, -38); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -24); ctx.bezierCurveTo(30, -40, 46, 0, 22, 30); ctx.quadraticCurveTo(0, 40, -22, 30); ctx.bezierCurveTo(-46, 0, -30, -40, 0, -24); fs(fill);
    } else if (thing === 'banana') {
      ctx.beginPath(); ctx.moveTo(-30, -24); ctx.quadraticCurveTo(-38, 42, 38, 14); ctx.quadraticCurveTo(38, 6, 33, 4);
      ctx.quadraticCurveTo(-10, 18, -14, -24); ctx.closePath(); fs(fill);
      ctx.beginPath(); ctx.moveTo(-27, -24); ctx.lineTo(-25, -34); ctx.lineTo(-17, -33); ctx.lineTo(-17, -24); ctx.stroke();
    } else if (thing === 'drop') {
      ctx.beginPath(); ctx.moveTo(0, -38); ctx.bezierCurveTo(14, -16, 30, 2, 26, 16); ctx.arc(0, 12, 26, 0.15, Math.PI - 0.15); ctx.bezierCurveTo(-30, 2, -14, -16, 0, -38); fs(fill);
    } else if (thing === 'leaf') {
      ctx.beginPath(); ctx.moveTo(-30, 30); ctx.quadraticCurveTo(-40, -30, 30, -34); ctx.quadraticCurveTo(34, 26, -30, 30); fs(fill);
      ctx.beginPath(); ctx.moveTo(-30, 30); ctx.quadraticCurveTo(-2, 2, 24, -26); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-30, 30); ctx.lineTo(-38, 38); ctx.stroke();
    } else if (thing === 'carrot') {
      for (const [dx, a] of [[-8, -0.5], [0, 0], [8, 0.5]]) { ctx.beginPath(); ctx.ellipse(dx + Math.sin(a) * 10, -30, 5, 12, a, 0, 7); fs(fill === '#ffffff' ? '#ffffff' : '#38b000'); }
      ctx.beginPath(); ctx.moveTo(-22, -20); ctx.quadraticCurveTo(0, -28, 22, -20); ctx.quadraticCurveTo(10, 20, 0, 38); ctx.quadraticCurveTo(-10, 20, -22, -20); fs(fill);
      ctx.beginPath(); ctx.moveTo(-14, -4); ctx.lineTo(-5, -4); ctx.moveTo(4, 10); ctx.lineTo(11, 10); ctx.stroke();
    } else if (thing === 'grapes') {
      ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(2, -38); ctx.stroke();
      for (const [gx, gy] of [[-18, -16], [0, -18], [18, -16], [-10, 0], [10, 0], [-18, 16], [0, 16], [18, 16], [-8, 31], [8, 31]].reverse()) { ctx.beginPath(); ctx.arc(gx, gy, 10, 0, 7); fs(fill); }
    } else if (thing === 'pig') {
      ctx.beginPath(); ctx.moveTo(-24, -20); ctx.lineTo(-30, -38); ctx.lineTo(-10, -28); ctx.closePath(); fs(fill);
      ctx.beginPath(); ctx.moveTo(24, -20); ctx.lineTo(30, -38); ctx.lineTo(10, -28); ctx.closePath(); fs(fill);
      ctx.beginPath(); ctx.arc(0, 0, 32, 0, 7); fs(fill);
      D.circle(ctx, -12, -10, 4, INK, 0); D.circle(ctx, 12, -10, 4, INK, 0);
      ctx.beginPath(); ctx.ellipse(0, 8, 14, 10, 0, 0, 7); fs(fill);
      D.circle(ctx, -5, 8, 3, INK, 0); D.circle(ctx, 5, 8, 3, INK, 0);
    }
    ctx.restore();
  }
  // things that have a shape ("What shape is the pizza?"), in their own colors
  function drawShapeThing(ctx, thing, x, y, s) {
    if (thing === 'ball' || thing === 'egg' || thing === 'kite') return drawThing(ctx, thing, x, y, s, 0);
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 40, s / 40);
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const fs = (c) => { ctx.fillStyle = c; ctx.fill(); ctx.stroke(); };
    if (thing === 'present') {
      ctx.beginPath(); ctx.rect(-32, -28, 64, 62); fs('#4cc9f0');
      ctx.beginPath(); ctx.rect(-7, -28, 14, 62); fs('#ff8fab');
      ctx.beginPath(); ctx.ellipse(-11, -34, 11, 7, 0.4, 0, 7); fs('#ff8fab'); ctx.beginPath(); ctx.ellipse(11, -34, 11, 7, -0.4, 0, 7); fs('#ff8fab');
    } else if (thing === 'pizza') {
      ctx.beginPath(); ctx.moveTo(0, 36); ctx.lineTo(-34, -28); ctx.quadraticCurveTo(0, -42, 34, -28); ctx.closePath(); fs('#ffd166');
      ctx.beginPath(); ctx.moveTo(-34, -28); ctx.quadraticCurveTo(0, -42, 34, -28); ctx.lineTo(30, -20); ctx.quadraticCurveTo(0, -32, -30, -20); ctx.closePath(); fs('#e9a15b');
      for (const [px, py] of [[-8, -10], [10, -6], [0, 12]]) D.circle(ctx, px, py, 6, '#ef476f', 3);
    } else if (thing === 'door') {
      ctx.beginPath(); ctx.roundRect(-22, -38, 44, 76, 4); fs('#c68b59');
      ctx.beginPath(); ctx.rect(-14, -30, 28, 24); ctx.stroke(); ctx.beginPath(); ctx.rect(-14, 2, 28, 28); ctx.stroke();
      D.circle(ctx, 14, 0, 4, '#ffd166', 3);
    }
    ctx.restore();
  }

  // (test-only: the pictures, for a look at them all: tests/test_abc_topics.py)
  window.__abcArt = () => ({ drawColorThing, drawShapeThing, drawShape, drawBlob, drawFriend, COLORS, COLOR_THINGS, SHAPES, SHAPE_THINGS });

  // Sea friends (unlockables)
  function drawFriend(ctx, id, x, y, dir, t, alpha = 1) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.scale(dir, 1);
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const fs = (c) => { ctx.fillStyle = c; ctx.fill(); ctx.stroke(); };
    const eye = (ex, ey) => { D.circle(ctx, ex, ey, 4.5, INK, 0); D.circle(ctx, ex + 1.5, ey - 1.5, 1.6, '#fff', 0); };
    if (id === 'crab') {
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 22, 0); ctx.lineTo(s * 34, -16); ctx.stroke(); ctx.beginPath(); ctx.arc(s * 36, -22, 8, 0, 7); fs('#ef476f'); }
      ctx.beginPath(); ctx.ellipse(0, 4, 26, 16, 0, 0, 7); fs('#ef476f'); eye(-8, 0); eye(8, 0);
    } else if (id === 'turtle') {
      ctx.beginPath(); ctx.arc(30, 0, 10, 0, 7); fs('#95d5b2'); eye(33, -3);
      ctx.beginPath(); ctx.ellipse(-16, 14, 8, 5, 0.5, 0, 7); fs('#95d5b2'); ctx.beginPath(); ctx.ellipse(16, 14, 8, 5, -0.5, 0, 7); fs('#95d5b2');
      ctx.beginPath(); ctx.ellipse(0, 0, 28, 18, 0, Math.PI, 0); ctx.lineTo(28, 6); ctx.lineTo(-28, 6); ctx.closePath(); fs('#52b788');
    } else if (id === 'seahorse') {
      ctx.beginPath(); ctx.moveTo(0, -30); ctx.quadraticCurveTo(18, -28, 14, -14); ctx.quadraticCurveTo(22, 4, 6, 18); ctx.quadraticCurveTo(-4, 30, 8, 34); ctx.quadraticCurveTo(-14, 34, -6, 16); ctx.quadraticCurveTo(-14, 0, -4, -16); ctx.quadraticCurveTo(-12, -24, 0, -30); fs('#ffb703');
      eye(4, -22);
    } else if (id === 'jelly') {
      for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(-15 + k * 10, 4); ctx.quadraticCurveTo(-15 + k * 10 + Math.sin(t * 4 + k) * 6, 22, -15 + k * 10, 36); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(0, 4, 22, Math.PI, 0); ctx.closePath(); fs('#ffafcc'); eye(-7, -4); eye(7, -4);
    } else if (id === 'whale') {
      ctx.beginPath(); ctx.moveTo(-40, -4); ctx.lineTo(-56, -18); ctx.lineTo(-54, 10); ctx.closePath(); fs('#4361ee');
      ctx.beginPath(); ctx.ellipse(0, 0, 44, 26, 0, 0, 7); fs('#4361ee');
      ctx.beginPath(); ctx.ellipse(4, 12, 34, 12, 0, 0, Math.PI); fs('#bde0fe'); eye(26, -6);
    } else if (id === 'starfish') {
      ctx.rotate(Math.sin(t) * 0.3); D.star(ctx, 0, 0, 26, '#ff8c42', 4); eye(-5, -2); eye(5, -2);
    } else if (id === 'puffer') {
      // a round, happy pufferfish with soft spikes (Nov 24, for finishing Shapes)
      ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(-40, -12); ctx.lineTo(-40, 12); ctx.closePath(); fs('#ffb703');
      for (let k = 0; k < 12; k++) {
        const a = k / 12 * Math.PI * 2 + 0.2;
        ctx.beginPath(); ctx.moveTo(Math.cos(a - 0.14) * 24, Math.sin(a - 0.14) * 24); ctx.lineTo(Math.cos(a) * 33, Math.sin(a) * 33); ctx.lineTo(Math.cos(a + 0.14) * 24, Math.sin(a + 0.14) * 24); ctx.closePath(); fs('#ffe066');
      }
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, 7); fs('#ffd60a');
      ctx.beginPath(); ctx.arc(0, 8, 16, 0.2, Math.PI - 0.2); ctx.lineTo(-15, 13); ctx.closePath(); ctx.fillStyle = '#fff3b0'; ctx.fill();
      eye(10, -6); D.circle(ctx, 16, 6, 4, '#ff8fab', 0);
      ctx.beginPath(); ctx.arc(20, 2, 4, 0.3, 2.6); ctx.stroke();
    } else if (id === 'narwhal') {
      ctx.beginPath(); ctx.moveTo(34, -8); ctx.lineTo(70, -20); ctx.lineTo(36, 0); ctx.closePath(); fs('#fff3b0');
      ctx.beginPath(); ctx.moveTo(-36, 0); ctx.lineTo(-50, -12); ctx.lineTo(-50, 12); ctx.closePath(); fs('#a9def9');
      ctx.beginPath(); ctx.ellipse(0, 0, 38, 20, 0, 0, 7); fs('#a9def9'); eye(22, -4);
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------
  // Menus
  // ---------------------------------------------------------------
  function levelPic(lv) {
    if (lv.kind === 'color') return `<svg viewBox="0 0 120 70"><rect width="120" height="70" rx="10" fill="${lv.color}"/>
      <circle cx="32" cy="38" r="15" fill="#e63946" stroke="#2b2b2b" stroke-width="4"/><circle cx="60" cy="30" r="15" fill="#ffd60a" stroke="#2b2b2b" stroke-width="4"/><circle cx="88" cy="38" r="15" fill="#3a86ff" stroke="#2b2b2b" stroke-width="4"/></svg>`;
    if (lv.kind === 'shape') return `<svg viewBox="0 0 120 70"><rect width="120" height="70" rx="10" fill="${lv.color}"/>
      <circle cx="26" cy="38" r="14" fill="#ffd166" stroke="#2b2b2b" stroke-width="4"/><path d="M60 20 L76 52 L44 52 Z" fill="#ef476f" stroke="#2b2b2b" stroke-width="4" stroke-linejoin="round"/><rect x="82" y="24" width="26" height="26" rx="3" fill="#fff" stroke="#2b2b2b" stroke-width="4"/></svg>`;
    if (lv.kind === 'trace') {     // a dotted letter / number with a finger tracing it
      const ch = lv.set[0] === 'A' ? 'A' : '2';
      return `<svg viewBox="0 0 120 70"><rect width="120" height="70" rx="10" fill="${lv.color}"/>
      <text x="48" y="58" font-size="54" font-weight="900" text-anchor="middle" font-family="'Lilita One', 'Arial Black', sans-serif" fill="rgba(255,255,255,0.55)" stroke="#fff" stroke-width="2.5" stroke-dasharray="4 5">${ch}</text>
      <path d="M70 66 L70 40 C70 35 77 35 77 40 L77 52 C79 49 84 50 84 53 C86 51 90 52 90 55 C92 53 96 54 96 58 L96 66 Z" fill="#fff" stroke="#2b2b2b" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="73" cy="36" r="5" fill="#ffd166" stroke="#2b2b2b" stroke-width="2.5"/></svg>`;
    }
    const big = { count: '123', find: 'ABC', add: '1+1', sub: '3−1', first: 'A…', lower: 'aA', missing: 'C_T', mix: '?!' }[lv.kind];
    return `<svg viewBox="0 0 120 70"><rect width="120" height="70" rx="10" fill="${lv.color}"/>
      <circle cx="94" cy="50" r="12" fill="rgba(255,255,255,0.4)" stroke="#fff" stroke-width="3"/><circle cx="20" cy="18" r="8" fill="rgba(255,255,255,0.4)" stroke="#fff" stroke-width="3"/>
      <text x="60" y="47" font-size="30" font-weight="900" text-anchor="middle" font-family="'Lilita One', 'Arial Black', sans-serif" fill="#fff" stroke="#2b2b2b" stroke-width="6" paint-order="stroke fill">${big}</text></svg>`;
  }
  function levels(g) {
    return LEVELS.map((lv, i) => {
      const rec = g.save.levels[lv.id] || {};
      // locked until the topic before it is done (Colors + Shapes are always open and are skipped here)
      const prev = LEVELS.slice(0, i).filter(l => !l.open).pop();
      return { ...lv, pic: levelPic(lv), locked: !lv.open && !!prev && !(g.save.levels[prev.id] || {}).done,
        meta: Arcade.starsHTML(rec.stars || 0) };
    });
  }

  // The same for the canvas menus (Phaser + Rex UI, Nov 21): sea friends as tiles + the voice button. redraw() after a change.
  const friendPics = {};
  function friendPic(id, ok) {
    const key = id + ok;
    if (friendPics[key]) return friendPics[key];
    const c = document.createElement('canvas'); c.width = 180; c.height = 120;
    const cx = c.getContext('2d'); cx.scale(1.5, 1.5); drawFriend(cx, id, 60, 40, 1, 0, 1);
    if (!ok) { cx.globalCompositeOperation = 'source-in'; cx.fillStyle = 'rgba(43,43,43,0.4)'; cx.fillRect(0, 0, 180, 120); }   // (a shadow until found)
    return (friendPics[key] = c.toDataURL());
  }
  function extraRows(g, redraw) {
    checkUnlocks(g);
    const voice = g.save.data.voice !== false;
    return [   // (the voice switch first, so it's on the screen without scrolling)
      { t: 'buttons', items: [{ icon: voice ? icons.sound : icons.mute, label: voice ? 'Voice on' : 'Voice off', attr: 'voice',
        onTap: () => { g.save.data.voice = !voice; g.store(); Arcade.sfx('click'); redraw(); } }] },
      { t: 'tiles', w: 130, h: 140, items: FRIENDS.map(f => {
        const ok = friendOpen(g, f), lvName = (LEVELS.find(l => l.id === f.after) || {}).name;
        return { img: friendPic(f.id, ok), name: ok ? f.name : '???', meta: ok ? [] : [{ text: 'Beat ' + lvName }], locked: !ok, attr: 'friend-' + f.id,
          onTap: () => Arcade.sfx(ok ? 'click' : 'bonk') };
      }) },
    ];
  }

  // Unlocks: your sea friends, plus a switch for the talking voice
  function extraMenu(g) {
    checkUnlocks(g);
    const wrap = Arcade.h('div');
    wrap.appendChild(Arcade.h('h2', { class: 'ar-title', style: 'font-size:24px;margin-top:6px' }, 'Sea friends'));
    const row = Arcade.h('div', { class: 'ar-grid' });
    for (const f of FRIENDS) {
      const ok = friendOpen(g, f);
      const c = document.createElement('canvas'); c.width = 180; c.height = 120; c.style.width = '90px'; c.style.height = '60px';
      const cx = c.getContext('2d'); cx.scale(1.5, 1.5); drawFriend(cx, f.id, 60, 40, 1, 0, 1);
      if (!ok) c.style.filter = 'brightness(0) opacity(0.4)';
      const lvName = (LEVELS.find(l => l.id === f.after) || {}).name;
      const tile = Arcade.h('div', { class: 'ar-tile' + (ok ? '' : ' locked') }, `<div class="pic"></div><div>${ok ? f.name : '???'}</div><div class="meta">${ok ? '' : 'Beat ' + lvName}</div>`);
      tile.querySelector('.pic').appendChild(c);
      row.appendChild(tile);
    }
    wrap.appendChild(row);
    const btns = Arcade.h('div', { class: 'ar-btns' });
    const vb = Arcade.h('button', { type: 'button', class: 'ar-btn white' }, (g.save.data.voice !== false ? icons.sound : icons.mute) + `<span>${g.save.data.voice !== false ? 'Voice on' : 'Voice off'}</span>`);
    vb.addEventListener('click', () => {
      g.save.data.voice = g.save.data.voice === false; g.store(); Arcade.sfx('click');
      vb.innerHTML = (g.save.data.voice !== false ? icons.sound : icons.mute) + `<span>${g.save.data.voice !== false ? 'Voice on' : 'Voice off'}</span>`;
    });
    btns.appendChild(vb);
    wrap.appendChild(btns);
    return wrap;
  }

  // ---------------------------------------------------------------
  // Start the game
  // ---------------------------------------------------------------
  const S = (inner) => `<svg viewBox="0 0 80 80">${inner}</svg>`;
  const BUB = (x, y, r, txt) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#bde0fe" stroke="#2b2b2b" stroke-width="3.5"/><text x="${x}" y="${y + r * 0.4}" font-size="${r * 1.1}" font-weight="900" text-anchor="middle" fill="#2b2b2b" font-family="sans-serif">${txt}</text>`;
  const L6 = 'stroke="#2b2b2b" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"';
  const L4 = 'stroke="#2b2b2b" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
  // "Show me" (Nov 24, new plan point 6): the hand listens a moment, then taps the right bubble (2 questions).
  let demoQ = -1, demoWait = 0, demoTaps = 0;
  function demoThink(g, hand, t) {
    if (L && L.kind === 'trace') { demoTrace(g, hand, t); return; }
    if (t < 0.1) { demoQ = -1; demoTaps = 0; }
    if (wait > 0 || done || !q || hand.busy() || demoTaps >= 2) return;
    if (demoQ !== qNum) { demoQ = qNum; demoWait = 1.3; return; }   // (listen to the question first)
    demoWait -= 1 / 120;
    if (demoWait > 0) return;
    const b = bubbles.find(x => !x.popped && !x.vy && x.grow >= 1 && x.text === q.answer);
    if (!b) return;
    hand.tap(b.x, b.y);
    demoTaps++;
    demoWait = 9;
  }

  Arcade.start({
    id: 'abc',
    showMe: { secs: 7, think: demoThink },
    friends: (g) => friendsMenu(g),   // quiz race with friends on other phones (arcade/net.js)
    title: 'Bubble School',
    readyJingle: false,          // the first question is read out right away
    view: { w: W, h: H },
    background: '#1b5fbf',
    logo: Arcade.logo({
      title: 'Bubble School',
      colors: ['#bde0fe', '#4cc9f0'],
      tag: 'ABC 123',
      badge: Arcade.badges.abc,   // the round picture (arcade/badges.js)
    }),
    // (Dec 5, Keith's "new, catchier tunes": a bubbly "bub-ble, bub-ble, POP!" kazoo hook that climbs each time, then a "one-two-THREE!" chorus)
    menuMusic: { tempo: 116, root: 62, scale: 'major', prog: [[1, 4, 5, 1], [6, 4, 2, 5], [4, 5, 6, 5]], drums: 'disco', bass: 'bounce', lead: 'kazoo', harmony: 'whistle', pad: true, arp: true, seed: 2101,
        tune: { A: '5/2 3 5 3 8/6 r/2 | 6/2 4 6 4 11/6 r/2 | 7/2 5 7 5 12/6 r/2 | 10/4 8 5/2 3 1/4',
                B: '8/2 9 10/4 13/6 r/2 | 6/2 8 11/4 8 6 | 6/2 4 6/4 9/6 r/2 | 12/4 9 7/2 9 5/4',
                C: '6/2 6 8/4 6/8 | 7/2 7 9/4 7/8 | 8/2 8 10/4 8/8 | 7/4 5 2/8' } },
    // (Dec 5: a thinking "hmm... hmm... DING!" whistle hook that rises like a good idea, then an "I know, I know!" chorus)
    music: { tempo: 92, root: 65, scale: 'major', prog: [[1, 6, 4, 5], [4, 5, 1, 1], [6, 3, 4, 5]], drums: 'soft', bass: 'whole', lead: 'whistle', harmony: 'triangle', lead2: 'marimba', pad: true, arp: true, seed: 2102,
        tune: { A: '3/4 5/2 r 8/6 r/2 | 3/4 6/2 r 10/6 r/2 | 4/4 6/2 r 11/6 r/2 | 9/4 7/2 5 2/8',
                B: '8/2 8 6/4 4/8 | 9/2 9 7/4 5/8 | 10/2 10 8/4 12/8 | 10/4 8 8/8',
                C: '6/4 8 10/8 | 7/4 5 3/8 | 4/4 6 8/8 | 7/4 5 2/8' } },
    trophies: [
      { id: 'first', name: 'First day of school', how: 'Finish a level' },
      { id: 'perfect', name: 'Top of the class', how: 'A level with no mistakes' },
      { id: 'streak10', name: 'Brain on fire', how: '10 right in a row' },
      { id: 'letters', name: 'Letter champ', how: 'Finish All the letters' },
      { id: 'math', name: 'Number whiz', how: 'Finish Take away to 10' },
      { id: 'golden', name: 'Star catcher', how: 'Pop 5 golden starfish' },
      { id: 'all', name: 'Bubble graduate', how: 'Finish the Brain buster' },
      { id: 'rainbow', name: 'Rainbow shapes', how: 'Finish Colors and Shapes' },
      { id: 'abc', name: 'Alphabet writer', how: 'Trace every letter from A to Z' },
      { id: 'n123', name: 'Number writer', how: 'Trace every number from 0 to 9' },
      { id: 'speedy', name: 'Quick thinker', how: 'Answer 10 questions super fast in one level', secret: true },
      { id: 'tickle', name: 'Tickle tickle', how: 'Tap Ollie the octopus 5 times', secret: true },
    ],
    levelsTitle: 'Pick a lesson',
    howTo: [
      { pic: S(`<path d="M10 14 H70 V40 H10 Z" fill="#fff" ${L4}/><text x="40" y="34" font-size="20" font-weight="900" text-anchor="middle" font-family="sans-serif" fill="#ef476f">2+1</text>` + BUB(40, 62, 13, '3')), text: 'Listen and look at the question' },
      { pic: S(BUB(28, 44, 16, 'B') + BUB(56, 30, 14, 'D') + `<path d="M52 56 l6 -10 l6 10 z" fill="#fff" ${L4}/>`), text: 'Pop the right bubble!' },
      { pic: S(`<path d="M18 30 h12 l14 -12 v44 l-14 -12 h-12 z" fill="#4cc9f0" ${L4}/><path d="M52 28 q8 12 0 24 M60 20 q14 20 0 40" fill="none" ${L4}/>`), text: 'Tap the question to hear it again' },
      { pic: S(`<circle cx="40" cy="40" r="22" fill="#fff3b0" stroke="#fff" stroke-width="4"/><path d="M40 24 l5 10 11 2 -8 8 2 11 -10 -5 -10 5 2 -11 -8 -8 11 -2z" fill="#ffd166" ${L4}/>`), text: 'Golden stars = bonus!' },
    ],
    levels,
    // the old topics play Easy / Normal / Challenge by their place in the list, as before Colors + Shapes came
    // (those two are always Easy and don't move the others)
    levelDifficulty: (lv) => {
      const old = LEVELS.filter(l => !l.open), i = old.findIndex(l => l.id === lv.id);
      if (i < 0) return 'easy';
      const f = i / old.length;
      return f < 1 / 3 ? 'easy' : f < 2 / 3 ? 'normal' : 'challenge';
    },
    extraMenu,
    extraRows,
    canvasMenus: true,            // (Nov 21) the menus are drawn with Phaser + Rex UI (arcade/canvasmenu.js)
    looks: { kinds: ['trail'] },  // (Nov 24, the Star Road: stars unlock a magic finger trail; see arcade/README.md)
    setup,
    update,
    draw: render,
    onPause() { if (window.speechSynthesis) speechSynthesis.cancel(); },
  });
})();
