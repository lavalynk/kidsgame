// =====================================================================
// Potion Quest (Keith, Nov 13): a side-scrolling adventure in the spirit of
// the old walk-along arcade games - with our own heroes and friendly rules.
//
// Pick one of three heroes, walk to the right and bonk the grumpy blobs:
// a few bonks and a baddie goes dizzy and POOFS into sparkles. Baddies come
// in groups ("waves"); the screen stays put until a wave is gone, then GO!
// Break jars to find blue potions. The magic button uses ALL your potions
// for one big spell that fills the screen: more potions = a bigger spell.
//
//   Rowan the Knight  - strong wide swing, a bit slow, one more heart
//   Fern the Ranger   - fast feet and very quick little bonks
//   Pim the Wizard    - zaps from far away, and Pim's spells are stronger
//
// Your hero and your potions carry on into the next place when you press Next.
//
// Gentle: a bump costs one heart and you blink for a moment (nothing can bump
// you then). Out of hearts = "Nice try!" and you start again at the SAME wave.
// Little kids bonk by themselves when a baddie is close, and get more hearts.
//
// Controls: touch / click where you want to walk (hold to keep walking), the
// star button bonks, the potion button is magic. Keys: arrows, Space, X.
//
// The drawings are all in art.js. A stage is a list in STAGES below.
//
// Nov 20 (Keith: "redo Potion Quest with the Phaser graphics"): like Jungle Jump, the game now runs on
// Phaser 3 underneath (see "THE PHASER ENGINE" below): the hero, the baddies and the things you pick up
// are Phaser physics bodies on the ground; Phaser moves them, keeps the baddies from standing on top of
// each other and notices when you walk over a potion. The drawings stay our own crisp canvas art
// (no blur), and the menus are drawn by Phaser + Rex UI (canvas menus, arcade/canvasmenu.js).
// =====================================================================
(function () {
  'use strict';
  const { draw, math, icons } = Arcade;
  const Art = QuestArt;
  // W = how much of the place you see: 960, or less on a phone, where the buttons have their own room beside the picture
  let W = 960;
  const H = 540;
  const TOP = 330;                       // where the ground starts
  const Y0 = 378, Y1 = 500;              // feet can be between these (near the back ... near the front)
  const MAX_POTIONS = 6;
  const KING_RING = 120;                 // how far the Blob King's landing reaches
  const ROCKY_RING = 105;                // ...and a boulder's stomp

  // ---- the heroes ----
  //   speed: walking speed.  dmg / range / deep / cool: the bonk (how hard, how far, how wide, how often)
  //   bolt: the bonk is a flying spark instead.  magic: extra oomph for spells.  hearts: extra hearts
  const HEROES = [
    { id: 'knight', name: 'Rowan', speed: 235, dmg: 2, range: 96, deep: 42, cool: 0.4, hearts: 1, magic: 0, color: '#ffd166', stats: [1, 3, 2] },
    { id: 'ranger', name: 'Fern', speed: 310, dmg: 1, range: 90, deep: 36, cool: 0.22, hearts: 0, magic: 0, bow: true, color: '#b9fbc0', stats: [3, 2, 2] },      // bow: arrows when nothing is close (Dec 17)
    { id: 'wizard', name: 'Pim', speed: 250, dmg: 1, range: 380, deep: 28, cool: 0.34, hearts: 0, magic: 3, bolt: true, color: '#e0aaff', stats: [2, 1, 3] },
  ];
  // ---- the baddies ----  hp = bonks to poof, r = size, pts = points
  const FOES = {
    blob:    { hp: 3, r: 28, speed: 80, pts: 20 },      // walks up, shakes, then bumps
    mini:    { hp: 1, r: 17, speed: 135, pts: 10 },     // a tiny quick blob: one bonk
    bigblob: { hp: 5, r: 42, speed: 60, pts: 40 },      // a big slow blob: poofs into two minis
    hopper:  { hp: 3, r: 24, speed: 0, pts: 30 },       // hops after you
    roller:  { hp: 4, r: 28, speed: 100, pts: 40 },     // lines up, then rolls across (step out of the way!) and gets dizzy
    shroom:  { hp: 3, r: 24, speed: 55, pts: 40 },      // stays back and lobs puffballs (watch the ring on the ground)
    flutter: { hp: 2, r: 20, speed: 150, pts: 30 },     // a bird: hovers, then swoops down at you
    shell:   { hp: 4, r: 26, speed: 55, pts: 40 },      // a snail: after each bonk it hides in its shell for a moment (bonks go "clink")
    rocky:   { hp: 7, r: 36, speed: 42, pts: 60 },      // a walking boulder: slow, tough, stomps (keep out of the ring)
    king:    { hp: 34, r: 62, speed: 0, pts: 500, boss: 'The Blob King!', color: '#c77dff', trophy: 'king' },     // the boss: big hops with a ring of dust, and he calls blobs
    // Frosty Peak (Nov 22)
    snowpal: { hp: 3, r: 26, speed: 60, pts: 40 },      // a little snowman: lines up with you, then rolls a snowball along the ground (watch the blue lane!)
    snowking:{ hp: 30, r: 56, speed: 0, pts: 600, boss: 'The Frosty King!', color: '#4cc9f0', trophy: 'frosty' },   // the 2nd boss: rolls snowballs at you, slides away on the ice; loses a snowball every third
    // Dec 17, levels 4 to 15: sub-bosses (a big, tough one of the baddies above, wearing a crown; sub: true) and three new
    // bosses. like = moves like that baddie, hue = its new color, acc = what it wears on top, calls = who it calls for help.
    bigroller:  { hp: 12, r: 44, speed: 110, pts: 150, like: 'roller', hue: 160, acc: 'crown', sub: true, boss: 'Big Boss Roller!', color: '#06d6a0', trophy: 'sub' },
    bigsnowpal: { hp: 12, r: 40, speed: 60, pts: 150, like: 'snowpal', hue: 300, acc: 'crown', sub: true, boss: 'Big Boss Snowpal!', color: '#ff8fab', trophy: 'sub' },
    bigshroom:  { hp: 12, r: 40, speed: 55, pts: 150, like: 'shroom', hue: 260, acc: 'crown', sub: true, boss: 'Big Boss Shroom!', color: '#c77dff', trophy: 'sub' },
    bighopper:  { hp: 13, r: 40, speed: 0, pts: 150, like: 'hopper', hue: 30, acc: 'crown', sub: true, boss: 'Big Boss Hopper!', color: '#ff9f1c', trophy: 'sub' },
    stomper:    { hp: 36, r: 66, speed: 40, pts: 700, like: 'rocky', hue: 20, acc: 'crown', boss: 'Chief Thunderstomp!', color: '#ff9f1c', trophy: 'stomp' },   // the 3rd boss: a giant boulder with a big stomp
    bigflutter: { hp: 10, r: 34, speed: 150, pts: 150, like: 'flutter', hue: 280, acc: 'crown', sub: true, boss: 'Big Boss Flutter!', color: '#ff8fab', trophy: 'sub' },
    bigsnail:   { hp: 13, r: 42, speed: 55, pts: 150, like: 'shell', hue: 180, acc: 'crown', sub: true, boss: 'Big Boss Snail!', color: '#4cc9f0', trophy: 'sub' },
    cloudking:  { hp: 32, r: 56, speed: 0, pts: 800, like: 'snowking', hue: 200, acc: 'crown', calls: ['flutter', 'flutter', 'mini'], boss: 'The Cloud King!', color: '#bde0fe', trophy: 'cloud' },   // the 4th boss: rolls cloud balls, calls birds
    bigbossblob:{ hp: 13, r: 54, speed: 60, pts: 150, like: 'bigblob', hue: 80, acc: 'crown', sub: true, boss: 'Big Boss Blob!', color: '#7bd389', trophy: 'sub' },
    bigrocky:   { hp: 18, r: 50, speed: 45, pts: 150, like: 'rocky', hue: 240, acc: 'crown', sub: true, boss: 'Big Boss Rocky!', color: '#8d99ae', trophy: 'sub' },
    grumbo:     { hp: 40, r: 68, speed: 0, pts: 1000, like: 'king', hue: 0, acc: 'wizard', calls: ['shroom', 'hopper', 'blob'], boss: 'Grumbo the Gloom Wizard!', color: '#c77dff', trophy: 'grumbo' },   // the last boss
  };
  const isBoss = (f) => !!FOES[f.type].boss;
  const stompOf = (f) => ROCKY_RING * Math.max(1, f.r / 36 * 0.75);       // (how far a boulder's stomp reaches: bigger boulder, bigger ring)
  // ---- 100 kinds of baddies (Dec 17, Keith: "I want there to be 100 different types of monsters") ----
  // the 10 baddies above x 10 looks: the same moves (so little kids can still read them), in a new color with
  // a little something on top, and a bit quicker, bigger or tougher. Kind number = base * 10 + look (look 0 = plain).
  // Each stage can show more looks; a kind you meet for the first time says its name ("New: Fancy Hopper!").
  const KIND_BASES = ['blob', 'mini', 'bigblob', 'hopper', 'roller', 'shroom', 'flutter', 'shell', 'rocky', 'snowpal'];
  const BASE_NAMES = ['Blob', 'Blobling', 'Big Blob', 'Hopper', 'Roller', 'Shroom', 'Flutter', 'Snail', 'Rocky', 'Snowpal'];
  const LOOKS = [
    { adj: '' },
    { adj: 'Minty', hue: 120, acc: 'sprout' },
    { adj: 'Berry', hue: 220, acc: 'bow' },
    { adj: 'Sunny', hue: 40, acc: 'flower', quick: 1.1 },
    { adj: 'Fancy', hue: 260, acc: 'tophat', hp: 1 },
    { adj: 'Party', hue: 300, acc: 'party', quick: 1.15 },
    { adj: 'Buzzy', hue: 70, acc: 'antennae', quick: 1.25 },
    { adj: 'Cozy', hue: 180, acc: 'beanie', size: 1.1, hp: 1 },
    { adj: 'Dino', hue: 90, acc: 'horns', size: 1.15, hp: 2 },
    { adj: 'Starry', hue: 200, acc: 'star', quick: 1.1, hp: 1 },
  ];
  const KINDS = KIND_BASES.length * LOOKS.length;                 // = 100
  const kindName = (k) => (LOOKS[k % 10].adj ? LOOKS[k % 10].adj + ' ' : '') + BASE_NAMES[Math.floor(k / 10)];
  const maxLook = () => Math.min(LOOKS.length - 1, 2 + STAGES.indexOf(S.st) * 2);       // s1: looks 0-2, s2: 0-4 ... s5 on: all 10
  // ---- the magic (Dec 17, Keith: "Magic needs serious upgrades") ----
  //   every spell still hits every baddie on the screen (harder than before), and then:
  //   level 2+ gives a heart back; the Knight gets a star shield, the Ranger quick feet + 3 arrows at a time,
  //   the Wizard freezes whoever is left; MEGA magic (level 3) also brings a big friend who helps for a while.
  const SPELLS = {
    knight: { name: ['', 'Star storm!', 'Big star storm!', 'MEGA STAR STORM!'], boost: 'shield', secs: [0, 4, 6, 10], friend: 'lion', hello: 'Lion friend!' },
    ranger: { name: ['', 'Leaf storm!', 'Big leaf storm!', 'MEGA LEAF STORM!'], boost: 'haste', secs: [0, 5, 7, 10], friend: 'owl', hello: 'Owl friend!' },
    wizard: { name: ['', 'Rainbow rain!', 'Big rainbow rain!', 'MEGA RAINBOW!'], boost: 'freeze', secs: [0, 2.5, 3.5, 5], friend: 'dragon', hello: 'Dragon friend!' },
  };
  const SPELL_DMG = [0, 4, 8, 16];
  const CHARGE = 0.7;                    // hold Attack this long (after a swing) and let go = a power shot (Dec 17)
  // (Dec 17, Keith: "Each boss defeat should give each character some type of upgrade that the hero can pick")
  // After a boss, the hero picks 1 of 3 treasures; it stays with that hero for good (save.data.gear[hero] = [ids]).
  const GEAR = {
    goldsword: { name: ['Golden Sword', 'of Destruction'], say: 'The big swing shoots a star wave!' },
    bigsword:  { name: ['Giant', 'Sword'], say: 'Reach baddies far away!' },
    boots:     { name: ['Thunder', 'Boots'], say: 'Land a jump: BOOM!' },
    crown:     { name: ['Lion', 'Crown'], say: 'Big magic brings the lion!' },
    sunbow:    { name: ['Sun', 'Bow'], say: 'Arrows fly through everyone!' },
    triple:    { name: ['Triple', 'Bow'], say: '3 arrows every time!' },
    cape:      { name: ['Wind', 'Cape'], say: 'Run super fast!' },
    feather:   { name: ['Owl', 'Feather'], say: 'Big magic brings the owl!' },
    comet:     { name: ['Comet', 'Wand'], say: 'Sparks go boom!' },
    twin:      { name: ['Twin', 'Wands'], say: '2 sparks at once!' },
    frosthat:  { name: ['Frost', 'Hat'], say: 'Sparks freeze baddies!' },
    egg:       { name: ['Dragon', 'Egg'], say: 'Big magic brings the dragon!' },
    heart:     { name: ['Crystal', 'Heart'], say: 'One more heart!' },
    ring:      { name: ['Power', 'Ring'], say: 'Power shots come fast!' },
    bag:       { name: ['Potion', 'Bag'], say: 'Start with 2 potions!' },
  };
  // the order they are offered in (the first 3 not owned yet)
  const GEAR_FOR = { knight: ['goldsword', 'boots', 'heart', 'bigsword', 'crown', 'ring', 'bag'], ranger: ['sunbow', 'triple', 'heart', 'cape', 'feather', 'ring', 'bag'],
                     wizard: ['comet', 'twin', 'heart', 'frosthat', 'egg', 'ring', 'bag'] };
  const gearOf = (g, id) => ((g.save.data.gear || {})[id] || []);
  const has = (item) => !!(S && S.hero && G && gearOf(G, S.hero.def.id).includes(item));
  const chargeNeed = () => (has('ring') ? 0.4 : CHARGE);
  // ---- the stages ----  waves: at = where the screen stops, foes = who comes: [type, seconds later, 'L' = from the left]
  //                        jars: [where, what's inside]
  const STAGES = [
    { id: 's1', name: 'Sunny Meadow', theme: 'meadow', len: 4200, story: 'Grumbo took the Rainbow Potion! Get it back!',
      waves: [
        { at: 760, foes: [['blob', 0], ['blob', 1], ['mini', 2], ['mini', 2.4, 'L']] },
        { at: 1440, foes: [['hopper', 0], ['blob', 0.8], ['mini', 2, 'L'], ['mini', 2.5], ['mini', 3, 'L']] },
        { at: 2120, foes: [['bigblob', 0], ['hopper', 1], ['hopper', 2.5, 'L'], ['blob', 3.5]] },
        { at: 2800, foes: [['flutter', 0], ['flutter', 1, 'L'], ['blob', 1.5], ['blob', 3], ['mini', 4], ['mini', 4.4, 'L']] },
        { at: 3480, foes: [['bigblob', 0], ['hopper', 0.8, 'L'], ['flutter', 2], ['blob', 3], ['hopper', 4], ['blob', 5, 'L']] },
      ],
      jars: [[380, 'potion'], [1100, 'apple'], [1160, 'potion'], [1780, 'potion'], [2460, 'apple'], [2520, 'potion'], [3140, 'potion'], [3200, 'apple'], [3860, 'coin']] },
    { id: 's2', name: 'Mushroom Woods', theme: 'woods', len: 4900, story: 'Grumbo split it into 5 rainbow drops.',
      waves: [
        { at: 760, foes: [['shroom', 0], ['shell', 0.5], ['blob', 1.5, 'L'], ['mini', 2.5], ['mini', 3]] },
        { at: 1440, foes: [['roller', 0], ['flutter', 1], ['flutter', 1.5, 'L'], ['blob', 2.5], ['hopper', 3.5]] },
        { at: 2120, foes: [['shroom', 0], ['shroom', 0.5, 'L'], ['shell', 1.5], ['shell', 2.5, 'L'], ['hopper', 3.5], ['hopper', 4.5]] },
        { at: 2800, foes: [['roller', 0], ['roller', 2.5, 'L'], ['bigblob', 1], ['mini', 3.5], ['mini', 4.2, 'L']] },      // (Nov 23: 2 minis fewer)
        { at: 3480, foes: [['rocky', 0], ['shroom', 1], ['flutter', 2, 'L'], ['flutter', 2.5], ['blob', 3.5], ['blob', 4.5, 'L']] },
        // (Nov 23, playability check: this last wave was 8 baddies close together and pretend children lost most of
        //  their hearts here; now 6, coming a bit more slowly)
        { at: 4160, foes: [['rocky', 0], ['roller', 2, 'L'], ['shell', 3.5], ['hopper', 5], ['mini', 6.5], ['mini', 7, 'L']] },
      ],
      jars: [[380, 'potion'], [1100, 'potion'], [1160, 'apple'], [1780, 'potion'], [2460, 'apple'], [2520, 'potion'], [3140, 'potion'], [3200, 'apple'], [3820, 'potion'], [3880, 'apple'], [4560, 'coin']] },
    { id: 's3', name: 'Castle Bridge', theme: 'castle', len: 4600, story: 'The Blob King has a rainbow drop!',
      waves: [
        { at: 760, foes: [['roller', 0], ['hopper', 1], ['hopper', 2, 'L'], ['flutter', 2.5], ['flutter', 3, 'L'], ['blob', 4]] },
        { at: 1440, foes: [['shroom', 0], ['shell', 1.5], ['shroom', 2.5, 'L'], ['shell', 3.5, 'L'], ['rocky', 5]] },      // (Dec 18: a bit more room to breathe; pretend children lost hearts here)
        { at: 2120, foes: [['bigblob', 0], ['bigblob', 1, 'L'], ['mini', 2], ['mini', 2.4, 'L'], ['mini', 2.8], ['mini', 3.2, 'L'], ['flutter', 4], ['flutter', 4.5, 'L']] },
        { at: 2800, foes: [['rocky', 0], ['rocky', 1.5, 'L'], ['roller', 3], ['shroom', 4], ['hopper', 5], ['hopper', 5.8, 'L']] },
        { at: 3700, boss: true, foes: [['king', 0.5]] },
      ],
      jars: [[380, 'potion'], [1100, 'potion'], [1160, 'apple'], [1780, 'potion'], [1840, 'apple'], [2460, 'potion'], [2520, 'apple'], [3140, 'potion'], [3200, 'potion'], [3260, 'apple']] },
    // Nov 22: the 4th place, up in the snow. New: snowmen that roll snowballs, and the Frosty King.
    { id: 's4', name: 'Frosty Peak', theme: 'snow', len: 5000, win: 'Snow much fun!', story: 'The Frosty King has a rainbow drop!',
      waves: [
        { at: 760, foes: [['snowpal', 0], ['blob', 0.8], ['mini', 2, 'L'], ['mini', 2.4], ['flutter', 3.2]] },
        { at: 1440, foes: [['snowpal', 0], ['snowpal', 1, 'L'], ['hopper', 2], ['shell', 3]] },
        { at: 2120, foes: [['roller', 0], ['snowpal', 1], ['bigblob', 2, 'L'], ['mini', 3.5], ['mini', 3.9, 'L']] },
        { at: 2800, foes: [['rocky', 0], ['snowpal', 1.2, 'L'], ['flutter', 2.2], ['flutter', 2.7, 'L'], ['blob', 3.6]] },
        { at: 3480, foes: [['snowpal', 0], ['snowpal', 0.6, 'L'], ['hopper', 2], ['hopper', 2.8, 'L'], ['roller', 4]] },
        { at: 4400, boss: true, foes: [['snowking', 0.5]] },
      ],
      jars: [[380, 'potion'], [1100, 'potion'], [1160, 'apple'], [1780, 'potion'], [1840, 'apple'], [2460, 'potion'], [2520, 'apple'], [3140, 'potion'], [3200, 'apple'], [3820, 'potion'], [3880, 'potion'], [3940, 'apple']] },
    // ---- Dec 17 (Keith: "I want 15 levels in total and for there to be a story line"): levels 4 to 15 ----
    // The story: Grumbo the Gloom Wizard took the Rainbow Potion and split it into 5 drops. Each big boss (levels 3, 6,
    // 9, 12 and 15) has one. The levels in between end with a sub-boss. The list order is the play order, so Frosty
    // Peak (s4, made first) is now the 6th place; ids never change, so old saves keep working. No jars: autoJars makes them.
    { id: 's5', name: 'Icy Woods', theme: 'icewoods', len: 4200, story: 'Brr! Grumbo ran into the icy woods.',
      waves: [
        { at: 760, foes: [['snowpal', 0], ['blob', 0.8], ['hopper', 2], ['mini', 3, 'L']] },
        { at: 1440, foes: [['roller', 0], ['flutter', 1, 'L'], ['shell', 2], ['mini', 3], ['mini', 3.4, 'L']] },
        { at: 2120, foes: [['snowpal', 0], ['snowpal', 1, 'L'], ['bigblob', 2], ['hopper', 3.5]] },
        { at: 2800, foes: [['roller', 0], ['shroom', 1], ['flutter', 2, 'L'], ['blob', 3], ['blob', 4, 'L']] },
        { at: 3500, boss: 'sub', foes: [['bigroller', 0.5], ['mini', 3], ['mini', 3.4, 'L']] },
      ] },
    { id: 's6', name: 'Snowy Path', theme: 'snow', len: 4900, story: 'Big footprints in the snow!',
      waves: [
        { at: 760, foes: [['snowpal', 0], ['snowpal', 0.8, 'L'], ['blob', 1.6], ['mini', 2.8]] },
        { at: 1440, foes: [['hopper', 0], ['hopper', 1, 'L'], ['flutter', 2], ['shell', 3]] },
        { at: 2120, foes: [['rocky', 0], ['snowpal', 1.2, 'L'], ['mini', 2.4], ['mini', 2.8, 'L'], ['blob', 3.6]] },
        { at: 2800, foes: [['roller', 0], ['roller', 2.2, 'L'], ['shroom', 1.2], ['hopper', 3.4]] },
        { at: 3480, foes: [['bigblob', 0], ['snowpal', 1, 'L'], ['flutter', 2], ['flutter', 2.6, 'L'], ['blob', 3.8]] },
        { at: 4200, boss: 'sub', foes: [['bigsnowpal', 0.5], ['mini', 3.5, 'L'], ['blob', 4]] },
      ] },
    { id: 's7', name: 'Autumn Forest', theme: 'autumn', len: 4900, story: 'Crunchy leaves! Grumbo went this way.',
      waves: [
        { at: 760, foes: [['shroom', 0], ['blob', 0.8], ['blob', 1.6, 'L'], ['mini', 2.6]] },
        { at: 1440, foes: [['hopper', 0], ['flutter', 1], ['flutter', 1.6, 'L'], ['shell', 2.8]] },
        { at: 2120, foes: [['roller', 0], ['shroom', 1, 'L'], ['bigblob', 2], ['mini', 3.4, 'L']] },
        { at: 2800, foes: [['rocky', 0], ['hopper', 1.4, 'L'], ['hopper', 2.4], ['blob', 3.4]] },
        { at: 3480, foes: [['shroom', 0], ['shroom', 0.6, 'L'], ['shell', 1.6], ['roller', 3], ['mini', 4]] },
        { at: 4200, boss: 'sub', foes: [['bigshroom', 0.5], ['blob', 3, 'L'], ['mini', 4]] },
      ] },
    { id: 's8', name: 'Pumpkin Fields', theme: 'harvest', len: 4900, story: 'So many pumpkins! Look out for hoppers.',
      waves: [
        { at: 760, foes: [['hopper', 0], ['hopper', 1, 'L'], ['blob', 2], ['mini', 3]] },
        { at: 1440, foes: [['roller', 0], ['flutter', 1], ['blob', 2, 'L'], ['shell', 3]] },
        { at: 2120, foes: [['bigblob', 0], ['hopper', 1.2, 'L'], ['shroom', 2.2], ['mini', 3.4], ['mini', 3.8, 'L']] },
        { at: 2800, foes: [['rocky', 0], ['flutter', 1.2, 'L'], ['flutter', 1.8], ['hopper', 3]] },
        { at: 3480, foes: [['roller', 0], ['roller', 2.2, 'L'], ['shell', 1.2], ['blob', 3.4], ['blob', 4.2, 'L']] },
        { at: 4200, boss: 'sub', foes: [['bighopper', 0.5], ['hopper', 3.5, 'L'], ['mini', 4.5]] },
      ] },
    { id: 's9', name: 'Leafy Fort', theme: 'autumn', len: 4600, story: 'Chief Thunderstomp has a rainbow drop!', win: 'Stomp no more!',
      waves: [
        { at: 760, foes: [['rocky', 0], ['blob', 1], ['hopper', 2, 'L'], ['mini', 3]] },
        { at: 1440, foes: [['shroom', 0], ['shroom', 0.6, 'L'], ['shell', 1.6], ['flutter', 2.8]] },
        { at: 2120, foes: [['roller', 0], ['roller', 2, 'L'], ['bigblob', 1], ['mini', 3.4]] },
        { at: 2800, foes: [['rocky', 0], ['rocky', 1.6, 'L'], ['hopper', 3], ['flutter', 4]] },
        { at: 3700, boss: true, foes: [['stomper', 0.5]] },
      ] },
    { id: 's10', name: 'Candy Hills', theme: 'candy', len: 4900, story: 'Yum! Candy hills, and lots of birds.',
      waves: [
        { at: 760, foes: [['flutter', 0], ['flutter', 0.8, 'L'], ['blob', 1.6], ['mini', 2.6]] },
        { at: 1440, foes: [['hopper', 0], ['shell', 1], ['mini', 2, 'L'], ['mini', 2.4], ['blob', 3.2]] },
        { at: 2120, foes: [['roller', 0], ['flutter', 1, 'L'], ['flutter', 1.6], ['shroom', 2.6]] },
        { at: 2800, foes: [['bigblob', 0], ['bigblob', 1.6, 'L'], ['hopper', 3], ['flutter', 4]] },
        { at: 3480, foes: [['rocky', 0], ['flutter', 1], ['flutter', 1.5, 'L'], ['shell', 2.8], ['blob', 3.8]] },
        { at: 4200, boss: 'sub', foes: [['bigflutter', 0.5], ['flutter', 3.5, 'L'], ['mini', 4.5]] },
      ] },
    { id: 's11', name: 'Cloud Steps', theme: 'sky', len: 4900, story: 'Up, up, up into the clouds!',
      waves: [
        { at: 760, foes: [['shell', 0], ['flutter', 1], ['blob', 2, 'L'], ['mini', 3]] },
        { at: 1440, foes: [['snowpal', 0], ['hopper', 1, 'L'], ['hopper', 2], ['flutter', 3]] },
        { at: 2120, foes: [['shell', 0], ['shell', 1.4, 'L'], ['shroom', 2.2], ['mini', 3.4], ['mini', 3.8, 'L']] },
        { at: 2800, foes: [['roller', 0], ['flutter', 1.2, 'L'], ['bigblob', 2.2], ['blob', 3.6]] },
        { at: 3480, foes: [['rocky', 0], ['snowpal', 1.2, 'L'], ['flutter', 2.2], ['hopper', 3.4], ['blob', 4.4, 'L']] },
        { at: 4200, boss: 'sub', foes: [['bigsnail', 0.5], ['shell', 3.5, 'L'], ['mini', 4.5]] },
      ] },
    { id: 's12', name: 'Sky Castle', theme: 'sky', len: 5000, story: 'The Cloud King has a rainbow drop!', win: 'Bye bye, clouds!',
      waves: [
        { at: 760, foes: [['flutter', 0], ['flutter', 0.8, 'L'], ['snowpal', 1.6], ['mini', 2.8]] },
        { at: 1440, foes: [['roller', 0], ['shell', 1, 'L'], ['hopper', 2], ['blob', 3]] },
        { at: 2120, foes: [['snowpal', 0], ['snowpal', 1, 'L'], ['bigblob', 2], ['flutter', 3.4]] },
        { at: 2800, foes: [['rocky', 0], ['shroom', 1.2, 'L'], ['flutter', 2.2], ['flutter', 2.8, 'L'], ['blob', 3.8]] },
        { at: 3480, foes: [['roller', 0], ['hopper', 1, 'L'], ['hopper', 2], ['snowpal', 3], ['mini', 4]] },
        { at: 4400, boss: true, foes: [['cloudking', 0.5]] },
      ] },
    { id: 's13', name: 'Gloomy Woods', theme: 'gloom', len: 4900, story: "It's getting dark. Be brave, hero!",
      waves: [
        { at: 760, foes: [['shroom', 0], ['blob', 0.8, 'L'], ['blob', 1.6], ['mini', 2.6]] },
        { at: 1440, foes: [['bigblob', 0], ['flutter', 1.2, 'L'], ['hopper', 2.2], ['mini', 3.2]] },
        { at: 2120, foes: [['roller', 0], ['shroom', 1], ['shroom', 1.6, 'L'], ['shell', 2.8]] },
        { at: 2800, foes: [['rocky', 0], ['hopper', 1.2, 'L'], ['flutter', 2.2], ['blob', 3.2], ['blob', 4, 'L']] },
        { at: 3480, foes: [['bigblob', 0], ['bigblob', 1.8, 'L'], ['snowpal', 3], ['mini', 4]] },
        { at: 4200, boss: 'sub', foes: [['bigbossblob', 0.5], ['blob', 3.5, 'L']] },
      ] },
    { id: 's14', name: 'Tower Steps', theme: 'gloom', len: 4900, story: "Grumbo's tower! We're so close.",
      waves: [
        { at: 760, foes: [['rocky', 0], ['blob', 1], ['mini', 2, 'L'], ['mini', 2.4]] },
        { at: 1440, foes: [['shroom', 0], ['roller', 1, 'L'], ['flutter', 2.2], ['hopper', 3.2]] },
        { at: 2120, foes: [['shell', 0], ['shell', 1.2, 'L'], ['bigblob', 2.2], ['blob', 3.6]] },
        { at: 2800, foes: [['rocky', 0], ['snowpal', 1.2, 'L'], ['flutter', 2.2], ['flutter', 2.8, 'L'], ['mini', 3.8]] },
        { at: 3480, foes: [['roller', 0], ['roller', 2.2, 'L'], ['shroom', 1.2], ['hopper', 3.4], ['blob', 4.2]] },
        { at: 4200, boss: 'sub', foes: [['bigrocky', 0.5], ['mini', 3.5, 'L'], ['mini', 4]] },
      ] },
    { id: 's15', name: "Grumbo's Tower", theme: 'gloom', len: 4700, story: 'Grumbo is here! Get the last drop!', win: 'Grumbo smiles!',
      waves: [
        { at: 760, foes: [['shroom', 0], ['hopper', 1, 'L'], ['blob', 2], ['mini', 3]] },
        { at: 1440, foes: [['roller', 0], ['flutter', 1, 'L'], ['flutter', 1.6], ['shell', 2.8]] },
        { at: 2120, foes: [['rocky', 0], ['snowpal', 1.2, 'L'], ['bigblob', 2.2], ['mini', 3.6]] },
        { at: 2800, foes: [['hopper', 0], ['hopper', 1, 'L'], ['shroom', 2], ['roller', 3.4], ['blob', 4.2, 'L']] },
        { at: 3800, boss: true, foes: [['grumbo', 0.5]] },
      ] },
  ];
  // the new levels get their jars the same way the first ones did: a potion at the start, a potion and an apple
  // after each wave, and a coin at the end
  function autoJars(st) {
    const jars = [[380, 'potion']];
    st.waves.forEach((w, i) => { if (i < st.waves.length - 1 || !w.boss) jars.push([w.at + 340, i % 2 ? 'apple' : 'potion'], [w.at + 400, i % 2 ? 'potion' : 'apple']); });
    if (st.waves[st.waves.length - 1].boss) { const b = st.waves[st.waves.length - 1].at; jars.push([b - 300, 'potion'], [b - 240, 'apple']); }
    return jars.filter(j => j[0] < st.len - 40);
  }
  for (const st of STAGES) if (!st.jars) st.jars = autoJars(st);
  // the play order: Frosty Peak (s4) is the 6th place, after the two new snowy ones
  for (const id of ['s5', 's6']) STAGES.splice(STAGES.findIndex(s => s.id === 's4'), 0, STAGES.splice(STAGES.findIndex(s => s.id === id), 1)[0]);
  const DROPS = STAGES.filter(s => s.waves.some(w => w.boss === true));        // the 5 places with a rainbow drop

  let G = null, S = null;
  let resume = null;        // after "Nice try!": { level, wave, hero, potions } = start again at that wave
  let carry = null;         // after a win: { next, hero, potions } = the next stage keeps your hero and your potions (Keith, Nov 13)

  const pickedHero = (g) => HEROES.find(h => h.id === g.save.data.hero) || HEROES[0];
  const maxHearts = (g, h) => (g.little ? 5 : g.pick(4, 3, 3)) + h.hearts + (gearOf(g, h.id).includes('heart') ? 1 : 0);      // (+1: the Crystal Heart, Dec 17)     // (Keith, Nov 13: fewer hearts)

  // ---------------------------------------------------------------
  // Starting a stage
  // ---------------------------------------------------------------
  // (Dec 18, launch build) a save from an older version, or one that got scrambled, is tidied up before it's used:
  // anything that isn't a hero, a place, a treasure or a monster this version knows is dropped, so it can never break a game
  function tidySave(g) {
    const d = g.save.data, hero = (id) => HEROES.some(h => h.id === id), place = (id) => STAGES.some(s => s.id === id), before = JSON.stringify(d);
    if (d.hero != null && !hero(d.hero)) delete d.hero;
    if (d.gear != null) {
      const gear = {};
      if (typeof d.gear === 'object') for (const h of HEROES) if (Array.isArray(d.gear[h.id])) gear[h.id] = d.gear[h.id].filter((id, i, a) => GEAR[id] && a.indexOf(id) === i);
      d.gear = gear;
    }
    if (d.seen != null) d.seen = Array.isArray(d.seen) ? d.seen.filter((k, i, a) => Number.isInteger(k) && k >= 0 && k < KINDS && a.indexOf(k) === i) : [];
    const sp = d.spot;
    if (sp != null && !(typeof sp === 'object' && place(sp.level) && hero(sp.hero) && Number.isInteger(sp.wave) && sp.wave > 0 && sp.wave < STAGES.find(s => s.id === sp.level).waves.length)) d.spot = null;
    else if (sp) sp.potions = math.clamp(+sp.potions || 0, 0, MAX_POTIONS);
    const ca = d.carry;
    if (ca != null && !(typeof ca === 'object' && place(ca.next) && hero(ca.hero))) d.carry = null;
    else if (ca) ca.potions = math.clamp(+ca.potions || 0, 0, MAX_POTIONS);
    if (d.won != null && typeof d.won !== 'object') d.won = {};
    if (JSON.stringify(d) !== before) g.store();
  }
  function setup(g, level) {
    G = g; W = g.W;
    if (!g.demo) tidySave(g);
    const st = STAGES.find(s => s.id === level.id) || STAGES[0];
    // (Dec 17, Keith: "saves so you don't have to start the game all over") the next place and the wave you got to
    // are kept on this device (g.save, so they're still there after closing the browser or an update)
    const kept = g.demo ? {} : g.save.data;
    if (!carry && kept.carry && kept.carry.next === st.id) carry = kept.carry;
    const back = resume && resume.level === st.id ? resume : null;
    const on = !back && !level.fresh && carry && carry.next === st.id ? carry : null;      // carrying on from the stage before
    resume = null; carry = null;
    if (kept.carry) { kept.carry = null; g.store(); }
    const spot = !back && !g.demo && !level.fresh && kept.spot && kept.spot.level === st.id && kept.spot.wave > 0 && kept.spot.wave < st.waves.length ? kept.spot : null;
    S = {
      // ("Show me" skips "Pick your hero")
      t: 0, shards: [], hits: 0, hitT: 0, flew: 0, jumps: 0, kicks: 0, boings: 0, st, phase: back || on || g.demo ? 'play' : spot ? 'back' : 'pick', spot, level,
      drops5: DROPS.filter(s => (g.save.levels[s.id] || {}).done).length, dropPop: 0, dropHere: !!(g.save.levels[st.id] || {}).done,        // (Dec 17) the rainbow drops found so far: a row of 5 at the top
      pick: Math.max(0, HEROES.indexOf(pickedHero(g))),
      cam: 0, wave: back ? back.wave : 0, locked: false, spawns: [], foes: [], bolts: [], puffs: [], rings: [], drops: [], poofs: [], texts: [], balls: [],
      jars: st.jars.map(([x, kind], i) => ({ x, y: Y0 + 18 + (i % 3) * 38, kind, wob: 0 })),
      shots: [], friend: null, boost: null, arrows: 0, charged: 0, friendHits: 0,
      tut: st.id === 's1' && !back && !g.demo && !(g.save.data || {}).qtaught ? { step: 0, t: 0, x0: null, said: -1 } : null,      // (Dec 18) the very first play: walk, bonk, jump
      go: 0, intro: null, score: 0, poofed: 0, bumps: 0, waveBumps: {}, waveT: {}, spell: null, won: false, lost: false, chest: false, endT: 0, bot: false, fast: 1, maxSpell: 0,
      story: !back && !g.demo && st.story ? st.story : '', storyT: 0,      // (Dec 17: the story line for this place, shown for a few seconds at the start)
    };
    S.hero = makeHero((back || on ? HEROES.find(h => h.id === (back || on).hero) : null) || pickedHero(g));      // (a save from an older version can't break this, Dec 18)
    if (back && back.wave > 0) {                       // start just before the wave you got to
      S.hero.x = st.waves[back.wave].at - 420; S.cam = Math.max(0, S.hero.x - W * 0.4);
      S.jars = S.jars.filter(j => j.x > S.hero.x - 100);
    }
    S.pal = newPal(g);
    S.potions = back ? Math.max(back.potions, back.wave > 0 ? 2 : 0) : on ? on.potions : 0;
    if (has('bag')) S.potions = Math.max(S.potions, 2);   // the Potion Bag (Dec 17)
    if (g.demo) S.potions = 2;                         // ("Show me": enough potions for a little magic)
    window.__questState = () => ({
      stage: S.st.id, story: S.storyT < STORY_T ? S.story : '', jars: S.jars.length, endLines: S.endLines || [], happy: !!S.happy, intro: S.intro ? S.intro.name : '', teach: S.tut && S.tut.t > 0 ? (TEACH[S.tut.step] || {}).key || '' : '', ending: S.phase === 'ending' ? +S.eT.toFixed(1) : -1, drops5: S.drops5, phase: S.phase, hero: S.hero.def.id, hearts: S.hero.hearts, maxHearts: S.hero.max, potions: S.potions, wave: S.wave, waves: S.st.waves.length, locked: S.locked,
      foes: S.foes.filter(f => f.state !== 'poof').length, poofed: S.poofed, x: Math.round(S.hero.x), y: Math.round(S.hero.y), score: S.score, won: S.won, lost: S.lost, spell: S.maxSpell, bumps: S.bumps,
      boss: (S.foes.find(isBoss) || {}).hp || 0, bossType: (S.foes.find(isBoss) || {}).type || '',
      bossBalls: (S.foes.find(f => f.act === 'snowking') || {}).balls || 0, ballHits: S.ballHits || 0,
      balls: S.balls.map(b => ({ x: Math.round(b.x), y: Math.round(b.y), rolling: b.wait <= 0 })),
      z: Math.round(S.hero.z), swing: S.hero.bonk >= 0 ? S.hero.n : -1, hits: S.hits, flew: S.flew, jumps: S.jumps, kicks: S.kicks, boings: S.boings, pose: S.hero.anim.now, face: S.hero.face,
      waveBumps: S.waveBumps, waveT: S.waveT, difficulty: G.difficulty, little: !!G.little,
      arrows: S.arrows, charged: S.charged, charge: +S.hero.charge.toFixed(2), shots: S.shots.map(b => b.kind), tool: S.hero.def.bow ? heroTool(S.hero) : '',
      friend: S.friend ? S.friend.kind : '', friendHits: S.friendHits, boost: S.boost ? S.boost.kind : '', frozen: S.foes.filter(f => f.frozen > 0 && f.state !== 'poof').length,
      kinds: S.foes.filter(f => f.state !== 'poof' && f.kind != null).map(f => f.kind), found: (G.save.data.seen || []).length,
      gear: gearOf(G, S.hero.def.id).slice(), offer: S.offer || [], got: S.got || '',
      king: ((f) => (f ? { state: f.state, land: (f.state === 'windup' || f.state === 'hop') && f.landX != null ? [Math.round(f.landX), Math.round(f.landY)] : null } : null))(S.foes.find(q => q.type === 'king')),
    });
    // test helpers: pick hero number i, let a bot play, play n times faster, jump to wave n, give potions
    window.__questPick = (i) => choose(i);
    window.__questBack = (i) => goBack(i);        // (tests: on "Welcome back!", 0 = keep going, 1 = start over)
    window.__questFreshButton = () => { const { x, y, w, h } = FRESH; return { x: x + w / 2, y: y + h / 2 }; };      // (tests: where Start fresh is)
    window.__questBot = (on, fast) => { S.bot = on; S.fast = fast || 1; };      // on = true (the good bot) or 'kid' (a pretend child, kidControls)
    window.__questWave = (n) => { S.wave = n; S.locked = false; S.foes = []; S.spawns = []; S.balls = []; S.hero.x = S.st.waves[n].at - 420; S.cam = Math.max(0, S.hero.x - W * 0.4); };
    window.__questGive = (n) => { S.potions = Math.min(MAX_POTIONS, n); };
    // the Phaser engine: is it running, how many bodies are in the world
    window.__questTest = { engine: () => ({ ready: eng.ready, phaser: window.Phaser ? Phaser.VERSION : '', bodies: eng.world ? eng.world.bodies.size : 0,
      foes: eng.foes ? eng.foes.getChildren().length : 0, drops: eng.drops ? eng.drops.getChildren().length : 0 }),
      foe: (type, x, y, look) => { const f = spawn(type, false, look); f.x = x; f.y = y; f.rest = 9; return S.foes.length; },      // (tests: put a baddie somewhere)
      win: () => { S.won = true; S.endT = 0; },
      pal: () => S.pal, noDrops: () => { S.drops.length = 0; }, noJars: () => { S.jars.length = 0; },
      only: (type) => { S.foes = S.foes.filter(f => f.type === type); S.spawns = []; },        // (tests: only that kind of baddie stays)
      calm: () => { S.hero.hurt = 0; for (const f of S.foes) if (f.state !== 'poof') { f.state = 'dizzy'; f.t = 0; } },      // (tests: every baddie stands still, dizzy, for a moment)
      ouch: () => { S.hero.hurt = 0; hurtHero(S.hero.x - 1); },                                        // (tests: the hero gets bumped)
      order: () => STAGES.map(s => s.id),       // (tests: the play order)
      hurtBoss: (n) => { const f = S.foes.find(isBoss); if (f) hitFoe(f, n, f.x - 1, true); },      // (tests: bonk the boss n times at once)
      spots: () => S.foes.filter(onGround).map(f => ({ x: f.x, y: f.y, type: f.type })) };
    bootPhaser();
  }
  // ---------------------------------------------------------------
  // Saves (Dec 17): "Welcome back!" = keep going from the wave you got to, or start this place over
  // ---------------------------------------------------------------
  function keepSpot() {
    if (G.demo || S.wave <= 0 || S.wave >= S.st.waves.length) return;
    G.save.data.spot = { level: S.st.id, wave: S.wave, hero: S.hero.def.id, potions: S.potions }; G.store();
  }
  function goBack(i) {
    if (S.phase !== 'back') return;
    G.sfx(i === 0 ? 'go' : 'click');
    if (i === 0) { resume = Object.assign({}, S.spot); setup(G, S.level); S.story = 'Welcome back!'; S.storyT = 0; G.showControls(); return; }
    G.save.data.spot = null; G.store(); S.phase = 'pick';
  }
  const BACK = { w: 290, h: 320, y: 150, get xs() { return [W / 2 - 310, W / 2 + 20]; } };
  function backScreen(g) {
    const p = g.input.pointer;
    if (g.input.hit('ArrowRight', 'KeyD', 'ArrowLeft', 'KeyA')) { S.backPick = S.backPick ? 0 : 1; g.sfx('click'); }
    if (g.input.hit('Space', 'Enter')) { goBack(S.backPick || 0); return; }
    if (p.justUp) BACK.xs.forEach((x, i) => { if (p.x > x && p.x < x + BACK.w && p.y > BACK.y && p.y < BACK.y + BACK.h) goBack(i); });
  }
  function drawBack(g, ctx) {
    Art.background(ctx, S.st.theme, S.t * 24, S.t, W, H, TOP);
    ctx.fillStyle = 'rgba(30,20,70,0.45)'; ctx.fillRect(0, 0, W, H);
    draw.text(ctx, 'Welcome back!', W / 2, 96, { size: 44, color: '#ffd166' });
    const n = S.st.waves.length, done = S.spot.wave, hd = HEROES.find(q => q.id === S.spot.hero) || HEROES[0];
    BACK.xs.forEach((x, i) => {
      const on = i === (S.backPick || 0), lift = on ? Math.sin(S.t * 5) * 4 - 6 : 0, cx = x + BACK.w / 2, y = BACK.y + lift;
      draw.box(ctx, x, y, BACK.w, BACK.h, 28, on ? '#fff8e6' : 'rgba(255,255,255,0.82)', on ? 7 : 4);
      if (on) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 6; draw.rr(ctx, x - 7, y - 7, BACK.w + 14, BACK.h + 14, 34); ctx.stroke(); }
      if (i === 0) {          // keep going: your hero, a big green "play" arrow
        ctx.save(); ctx.translate(cx - 50, y + 190); ctx.scale(1.1, 1.1); Art.hero(ctx, hd.id, 0, 0, S.t, pickShow(on, S.t)); ctx.restore();
        ctx.beginPath(); ctx.moveTo(cx + 30, y + 90); ctx.lineTo(cx + 100, y + 130); ctx.lineTo(cx + 30, y + 170); ctx.closePath();
        ctx.fillStyle = '#06d6a0'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = draw.INK; ctx.lineJoin = 'round'; ctx.stroke();
      } else {                // start over: a round arrow going back to the start
        ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.strokeStyle = draw.INK; ctx.beginPath(); ctx.arc(cx, y + 125, 58, -0.35 * Math.PI, 1.35 * Math.PI); ctx.stroke();
        ctx.lineWidth = 9; ctx.strokeStyle = '#4cc9f0'; ctx.stroke();
        const ax = cx + Math.cos(-0.35 * Math.PI) * 58, ay = y + 125 + Math.sin(-0.35 * Math.PI) * 58;
        ctx.beginPath(); ctx.moveTo(ax - 4, ay - 30); ctx.lineTo(ax + 30, ay + 2); ctx.lineTo(ax - 10, ay + 18); ctx.closePath();
        ctx.fillStyle = '#4cc9f0'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = draw.INK; ctx.stroke();
      }
      // a row of dots: how far through this place (filled = done)
      const k = Math.min(n, 8), gap = Math.min(30, (BACK.w - 60) / Math.max(1, k - 1));
      for (let d = 0; d < k; d++) draw.circle(ctx, cx - gap * (k - 1) / 2 + d * gap, y + 232, 10, i === 0 && d < Math.round(done * k / n) ? '#ffd166' : 'rgba(0,0,0,0.12)', 3);
      draw.text(ctx, i === 0 ? 'Keep going' : 'Start over', cx, y + 282, { size: 30, color: i === 0 ? '#06a77d' : '#3a86ff' });
    });
  }
  function makeHero(def) {
    const max = maxHearts(G, def);
    return { def, x: 140, y: 440, face: 1, walk: 0, bonk: -1, cool: 0, hurt: 0, hearts: max, max, target: null, hitDone: false,
      z: 0, vz: 0,                        // jumping: how high above the ground, and how fast up (+) / down (-)
      n: 0, chain: 0,                     // the combo: which swing this is (0, 1, 2 = the big one, 3 = the flying kick), and how long until it starts over
      wantB: 0, wantJ: 0,                 // a press a moment too early is remembered (so no tap is ever lost)
      charge: 0, tool: 0, block: 0,         // holding Attack (seconds), how long the Ranger still holds her bow, the shield's "Blocked!" pause
      push: 0, ph: 0, moving: false, anim: Art.animator(HEROES.indexOf(def) * 5 + 3) };
  }
  function choose(i) {
    if (S.phase === 'back') goBack(1);        // (tests that pick a hero straight away: start the place over)
    if (S.phase !== 'pick') return;
    S.pick = i; G.save.data.hero = HEROES[i].id; G.store();
    S.hero = makeHero(HEROES[i]); S.phase = 'play';
    if (has('bag')) S.potions = Math.max(S.potions, 2);
    G.sfx('power'); say('Go!', S.hero.x + 60, S.hero.y - 150, '#ffd166', 46);
    G.showControls();                    // the controls card pops up now (not over "Pick your hero")
  }

  // ---------------------------------------------------------------
  // Little helpers
  // ---------------------------------------------------------------
  const lookFx = new Arcade.Particles();                  // (the Star Road trail's bits, in world space: drawn under the camera)
  const sx = (x) => x - S.cam;                             // world -> screen
  function say(text, x, y, color, size) { x = math.clamp(x, S.cam + 190, S.cam + W - 190); S.texts.push({ text, x, y, color: color || '#fff', size: size || 30, t: 0 }); }
  function sparkle(x, y, o) { G.particles.burst(sx(x), y, o); }
  function poofAt(x, y, big) {
    S.poofs.push({ x, y, t: 0, big });
    sparkle(x, y, { count: big ? 50 : 8, shape: 'star', speed: big ? 420 : 260, size: big ? 13 : 9, life: big ? 1.3 : 0.8, gravity: 200 });
    G.juice.poof(sx(x), y, { count: big ? 18 : 10, size: big ? 40 : 26 });    // (game feel: the kit's poof cloud)
  }
  // ---- game feel (Nov 22, new plan point 3): the kit's g.juice ----
  // a springy squash for anyone (the hero, a baddie, a jar): drawn around their feet in render()
  const squash = (who) => G.juice.squash(who);
  function feetDust(x, y, o) { G.juice.dust(sx(x), y, Object.assign({ colors: S.st.theme === 'snow' ? ['#ffffff', '#e2f1ff'] : ['#ffffff', '#efe3c8'] }, o)); }
  function drop(kind, x, y) { S.drops.push({ kind, x, y: math.clamp(y, Y0, Y1), z: 30, vz: 220, t: 0 }); }

  // ---------------------------------------------------------------
  // The hero
  // ---------------------------------------------------------------
  // What the player wants this moment: { mx, my (-1..1), bonk, magic }
  function controls(g) {
    if (S.bot === 'kid') return kidControls(g);
    if (S.bot) return botControls();
    const h = S.hero, inp = g.input, p = inp.pointer;
    let mx = (inp.down('ArrowRight', 'KeyD') ? 1 : 0) - (inp.down('ArrowLeft', 'KeyA') ? 1 : 0);
    let my = (inp.down('ArrowDown', 'KeyS') ? 1 : 0) - (inp.down('ArrowUp', 'KeyW') ? 1 : 0);
    if (mx || my) h.target = null;
    // touch / click: walk to that spot (hold = keep following the finger)
    if (p.down || p.justDown) h.target = { x: p.x + S.cam, y: math.clamp(p.y, Y0, Y1) };
    if (h.target && !mx && !my) {
      const dx = h.target.x - h.x, dy = h.target.y - h.y, d = Math.hypot(dx, dy);
      if (d < 8) h.target = null; else { mx = dx / d; my = dy / d; }
    }
    const hold = inp.down('Space', 'KeyZ', 'KeyJ', 'Enter');
    const bonk = inp.hit('Space', 'KeyZ', 'KeyJ', 'Enter'), magic = inp.hit('KeyX', 'KeyM', 'KeyL'), jump = inp.hit('KeyC', 'KeyK', 'ShiftLeft', 'ShiftRight');
    // ONE THUMB (Nov 23, new plan point 4, part 3): just the Bonk button (for little kids).
    // The hero walks by himself (the test bot's walking: next to the nearest baddie, out of a
    // snowball's lane, away from a stomping king, to the pickups, on to the next wave) and the
    // child bonks. With a full bag of potions and a crowd (or a boss) the magic goes off by itself.
    // A finger on the ground or the arrow keys still win.
    if (g.oneThumb && !mx && !my && !h.target) {
      const a = botControls();
      return { mx: a.mx, my: a.my, bonk, hold, jump: jump || a.jump, magic: magic || a.magic, auto: true };
    }
    return { mx, my, bonk, hold, jump, magic };
  }
  // THE PLAYTEST ROBOT (Nov 23, new plan point 5): a pretend child, for tools/playtest.py.
  // It wants what the good bot wants, but a moment late (it only looks again every ~0.35 s, a
  // little kid ~0.55 s), it misses some bonks, wanders off now and then and only sometimes
  // remembers the magic. In one thumb (little kids) the game walks for it, like for a real child:
  // then only the bonks are the child's.
  function kidControls(g) {
    const k = S.kid || (S.kid = { next: 0, act: { mx: 0, my: 0 } });
    const little = g.little, now = botControls();
    if (S.t >= k.next) {
      k.next = S.t + (little ? 0.55 : 0.35) * (0.7 + Math.random() * 0.6);
      k.act = Math.random() < (little ? 0.15 : 0.08) ? { mx: Math.random() * 2 - 1, my: Math.random() * 2 - 1 } : { mx: now.mx, my: now.my };
      k.bonk = now.bonk && Math.random() < (little ? 0.6 : 0.75);
      k.magic = now.magic && Math.random() < 0.3;
      k.jump = Math.random() < (now.jump ? 0.5 : 0.06);          // (kids love the jump button)
    }
    const out = g.oneThumb ? { mx: now.mx, my: now.my } : { mx: k.act.mx, my: k.act.my };
    out.bonk = !!k.bonk; out.jump = g.oneThumb ? now.jump : !!k.jump; out.magic = !!k.magic || (g.oneThumb && now.magic);
    k.bonk = k.magic = k.jump = false;                       // one press per look
    return out;
  }
  // ---- "Show me" (Nov 24, plan point 6 part 3): what the demo's hands press (see config.showMe) ----
  // The left thumb walks with the arrows, the right thumb jumps once, taps Attack when a baddie (or a jar) is in
  // reach, and once there's a crowd, Magic. One thumb: the hero walks by himself, the thumb only taps Attack.
  let demoMagic = false, demoJumps = 0;
  function demoThink(g, hand, t) {
    if (S.phase !== 'play' || S.won || S.lost || S.spell) return;
    if (t < 0.4) { demoMagic = false; demoJumps = 0; }
    const h = S.hero, want = botControls();
    if (!hand.busy('R')) {
      if (!g.oneThumb && t > (demoJumps ? 5.5 : 1.4) && demoJumps < 2) { demoJumps++; hand.key('KeyC', 0.15); }
      else if (!g.oneThumb && !demoMagic && t > 4 && S.potions > 0 && alive().filter(f => f.x > S.cam && f.x < S.cam + W).length >= 2) { demoMagic = true; hand.key('KeyX', 0.2); }
      else if (want.bonk && h.cool <= 0 && h.bonk < 0) hand.key('Space', 0.12);
    }
    if (g.oneThumb || hand.busy('L')) return;
    if (Math.abs(want.my) > 0.45) hand.key(want.my > 0 ? 'ArrowDown' : 'ArrowUp', 0.22);
    else if (Math.abs(want.mx) > 0.3) hand.key(want.mx > 0 ? 'ArrowRight' : 'ArrowLeft', alive().length ? 0.3 : 0.8);
  }
  const alive = () => S.foes.filter(f => f.state !== 'poof' && f.state !== 'enterwait');
  // can the hero's bonk reach this baddie right now (if the hero turned to face it)?
  function inReach(h, f) {
    return Math.abs(f.y - h.y) < h.def.deep + f.r * 0.35 && Math.abs(f.x - h.x) < h.def.range * reachK() + f.r && f.x > S.cam - 20 && f.x < S.cam + W + 20;
  }
  function startBonk(h) {
    // the Ranger: nothing close by = shoot an arrow (Dec 17)
    if (h.def.bow && h.z <= 0) {
      const close = alive().some(f => inReach(h, f)) || S.jars.some(q => Math.abs(q.y - h.y) < 46 && Math.abs(q.x - h.x) < 100) ||
        S.balls.some(b => b.wait <= 0 && Math.abs(b.y - h.y) < 40 && Math.abs(b.x - h.x) < h.def.range + 40);
      if (!close) { shootArrow(h); return; }
      h.tool = 0;
    }
    // turn to face the nearest baddie (or jar) in reach, so a bonk is never wasted
    const near = alive().filter(f => inReach(h, f)).sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0];
    if (near) h.face = near.x >= h.x ? 1 : -1;
    else { const j = S.jars.find(q => Math.abs(q.y - h.y) < 46 && Math.abs(q.x - h.x) < 100); if (j) h.face = j.x >= h.x ? 1 : -1; }
    // which swing? In the air: the flying kick. On the ground: 1, 2, 3 = a combo when the taps keep coming
    h.n = h.z > 0 ? 3 : h.chain > 0 ? (h.n + 1) % 3 : 0;
    const S3 = SWING[h.n];
    h.bonk = 0; h.hitDone = false; h.kicked = null; h.target = null; h.wantB = 0;
    h.cool = h.n === 2 ? h.def.cool + 0.2 : h.n === 3 ? S3.secs : Math.max(S3.secs, h.def.cool * 0.85);
    if (boosted('haste')) h.cool *= 0.7;
    h.chain = h.n === 3 ? 0 : h.cool + 0.45;
    if (h.n < 3 && !h.def.bolt && !(near && Math.abs(near.x - h.x) < near.r + 46)) h.push = h.n === 2 ? 330 : 220;      // a quick step into the swing
    if (h.n === 3) { S.kicks++; h.vz = Math.min(h.vz, -40); h.push = 360; }        // the kick: forward and down
    h.anim.shot(h.n === 3 ? 'kick' : Art.COMBO[h.def.id][h.n]);
    if (h.def.bolt && h.n !== 3) G.sfx('zap', { rate: 1 + h.n * 0.12 }); else G.sfx(h.n >= 2 ? 'whoosh' : 'swish', { rate: 1 + h.n * 0.08 });
  }
  // how long each swing takes, when it hits (0..1 through it) and what it adds
  const SWING = [{ secs: 0.22, hit: 0.3, dmg: 0, range: 1, deep: 0 }, { secs: 0.22, hit: 0.3, dmg: 0, range: 1, deep: 4 }, { secs: 0.32, hit: 0.52, dmg: 1, range: 1.2, deep: 14 }, { secs: 0.5, hit: 0.1, dmg: 1 }];
  // ---- the Ranger's bow, the power shots, the big friend, the spells' after-effects (Dec 17) ----
  const boosted = (kind) => !!(S.boost && S.boost.kind === kind);
  const heroTool = (h) => (h.def.bow && (h.charge > 0.15 || h.tool > 0) ? 'bow' : 'sword');
  function nearestOnScreen(from) {
    return alive().filter(f => f.x > S.cam + 10 && f.x < S.cam + W - 10).sort((a, b) => Math.hypot(a.x - from.x, (a.y - from.y) * 2) - Math.hypot(b.x - from.x, (b.y - from.y) * 2))[0];
  }
  // a normal arrow: it turns towards the nearest baddie and steers a little to its row (so little hands still hit)
  const reachK = () => (has('bigsword') ? 1.35 : 1);
  function goldWave(h) {               // the Golden Sword of Destruction: the big swing sends a little star wave
    S.shots.push({ kind: 'wave', x: h.x + h.face * 60, y: h.y, z: 52, vx: h.face * 620, vy: 0, left: 380, deep: 50, dmg: 2, pierce: true, big: true, met: [], t: 0, small: true });
    G.sfx('boost', { rate: 1.3 });
  }
  function shootArrow(h) {
    const aim = nearestOnScreen(h);
    if (aim) h.face = aim.x >= h.x ? 1 : -1;
    const fan = boosted('haste') || has('triple') ? [-1, 0, 1] : [0];          // quick feet (the Ranger's spell): 3 arrows at a time
    for (const k of fan) S.shots.push({ kind: 'arrow', x: h.x + h.face * 40, y: math.clamp(h.y + k * 30, Y0, Y1), z: 52, vx: h.face * 820, vy: 0, left: W + 100, dmg: h.def.dmg + (has('sunbow') ? 1 : 0), pierce: has('sunbow'), sun: has('sunbow'), target: k === 0 ? aim : null, met: [], deep: 34 });
    S.arrows++; h.tool = 0.6; h.cool = boosted('haste') ? 0.2 : 0.3; h.chain = 0; h.wantB = 0; h.target = null;
    h.anim.shot('shoot'); G.sfx('shoot', { rate: 1.3 });
  }
  // held Attack: the Knight's star wave, the Ranger's power arrow, the Wizard's big comet
  function powerShot(h) {
    const id = h.def.id, aim = nearestOnScreen(h);
    if (aim && Math.abs(aim.y - h.y) < 120) h.face = aim.x >= h.x ? 1 : -1;
    const b = { x: h.x + h.face * 50, y: h.y, z: 52, vy: 0, dmg: 3, pierce: true, big: true, met: [], t: 0 };
    if (id === 'knight') Object.assign(b, { kind: 'wave', vx: h.face * 640, left: 560, deep: 60 });
    else if (id === 'ranger') Object.assign(b, { kind: 'power', vx: h.face * 980, left: W + 200, deep: 44 });
    else Object.assign(b, { kind: 'comet', vx: h.face * 580, left: 640, deep: 44, dmg: 4, pierce: false });
    S.shots.push(b); S.charged++;
    h.cool = 0.45; h.chain = 0; h.charge = 0;
    if (id === 'ranger') h.tool = 0.6;
    h.anim.shot(id === 'ranger' ? 'shoot' : id === 'knight' ? 'twirl' : 'push');
    G.sfx(id === 'wizard' ? 'zap' : 'whoosh', { rate: 0.8 }); G.sfx('boost'); G.juice.shake(3); squash(h).hit(-0.25);
    say(['Star wave!', 'Power arrow!', 'Big comet!'][HEROES.indexOf(h.def)], h.x, h.y - 160, '#fff3b0', 30);
  }
  function boom(b) {                   // the comet bursts: everyone close by gets hit
    b.left = 0; G.sfx('crash'); G.juice.shake(6); S.rings.push({ x: b.x, y: b.y, t: 0, max: 130 });
    sparkle(b.x, b.y - 50, { count: 24, shape: 'star', speed: 320, size: 10, life: 0.7, gravity: 100, colors: ['#fff', '#ffd166', '#c77dff', '#4cc9f0'] });
    for (const f of alive()) if (Math.hypot(f.x - b.x, (f.y - b.y) * 1.6) < 130) hitFoe(f, b.dmg, b.x, false, true);
    for (const j of S.jars.slice()) if (Math.hypot(j.x - b.x, (j.y - b.y) * 1.6) < 130) breakJar(j);
    for (const q of S.balls.slice()) if (q.wait <= 0 && Math.hypot(q.x - b.x, (q.y - b.y) * 1.6) < 130) breakBall(q, true);
  }
  function updateShots(dt) {
    for (const b of S.shots) {
      b.t = (b.t || 0) + dt;
      const tg = b.target;
      b.vy = tg && tg.state !== 'poof' && S.foes.includes(tg) && (tg.x - b.x) * b.vx > 0 ? math.clamp((tg.y - b.y) * 6, -320, 320) : 0;
      const stepX = b.vx * dt; b.x += stepX; b.y = math.clamp(b.y + b.vy * dt, Y0 - 10, Y1 + 10); b.left -= Math.abs(stepX);
      for (const f of alive()) {
        if (b.met.includes(f) || Math.abs(f.x - b.x) > f.r + 12 || Math.abs(f.y - b.y) > b.deep + f.r * 0.35) continue;
        if (b.kind === 'comet') { boom(b); break; }
        b.met.push(f); hitFoe(f, b.dmg, b.x - b.vx, false, b.big);
        if (!b.pierce) { b.left = 0; break; }
      }
      if (b.left <= 0) continue;
      const j = S.jars.find(q => Math.abs(q.x - b.x) < 24 && Math.abs(q.y - b.y) < 46);
      const sb = S.balls.find(q => q.wait <= 0 && Math.abs(q.x - b.x) < q.r + 12 && Math.abs(q.y - b.y) < 30);
      if (j || sb) { if (b.kind === 'comet') { boom(b); continue; } if (j) breakJar(j); else breakBall(sb, true); if (!b.pierce) b.left = 0; }
      if (b.left <= 0 && b.kind === 'comet') boom(b);
    }
    S.shots = S.shots.filter(b => b.left > 0 && b.x > S.cam - 120 && b.x < S.cam + W + 120);
  }
  // what a spell leaves behind
  function afterSpell(h, level) {
    const sp = SPELLS[h.def.id], secs = sp.secs[level];
    if (sp.boost === 'freeze') { for (const f of alive()) if (f.hp > 0) f.frozen = isBoss(f) ? secs * 0.6 : secs; }
    else S.boost = { kind: sp.boost, t: secs, max: secs };
    if (level >= 2 && h.hearts < h.max) { h.hearts++; G.juice.pop('hearts', 0.4); say('+1', h.x - 40, h.y - 120, '#ff8fab', 28); }
    if (level >= 3 || (level >= 2 && has({ lion: 'crown', owl: 'feather', dragon: 'egg' }[sp.friend]))) {
      S.friend = { kind: sp.friend, x: S.cam - 60, y: 440, z: sp.friend === 'lion' ? 0 : 110, face: 1, t: 0, life: G.little ? 10 : 8, cd: 0.5, target: null, puff: 0 };
      say(sp.hello, S.cam + W / 2, 200, '#ffd166', 40); G.sfx('unlock');
    }
  }
  // the big friend: dashes to the nearest baddie and bonks it hard, again and again, then waves goodbye (poof)
  function updateFriend(dt) {
    const p = S.friend, h = S.hero, fly = p.kind !== 'lion';
    p.t += dt; p.cd -= dt; p.life -= dt; if (p.puff > 0) p.puff -= dt;
    if (p.life <= 0 || S.won) { poofAt(p.x, p.y - p.z - 40, false); S.friend = null; return; }
    if (p.target && (p.target.state === 'poof' || !S.foes.includes(p.target))) p.target = null;
    if (!p.target && p.cd <= 0) p.target = nearestOnScreen(p) || null;
    const go = (x, y, z, speed) => { const d = Math.hypot(x - p.x, y - p.y), k = Math.min(1, speed * dt / (d || 1)); if (Math.abs(x - p.x) > 4) p.face = x > p.x ? 1 : -1; p.x += (x - p.x) * k; p.y += (y - p.y) * k; p.z += (z - p.z) * Math.min(1, dt * 8); return d * (1 - k); };
    if (p.target) {
      const f = p.target, side = f.x > p.x ? -1 : 1;
      if (go(f.x + side * f.r * 0.6, f.y, fly ? f.r + (f.z || 0) : 0, 780) < 18) {
        hitFoe(f, 3, p.x, true, true); S.friendHits++; p.cd = 0.65; p.target = null; p.puff = 0.4;
        G.sfx(p.kind === 'lion' ? 'thud' : 'whoosh'); sparkle(f.x, f.y - f.r, { count: 10, shape: 'star', speed: 220, size: 9, life: 0.5, gravity: 200 });
      }
    } else go(h.x - h.face * 100, math.clamp(h.y - 24, Y0, Y1), fly ? 110 + Math.sin(p.t * 3) * 10 : 0, 420);
    p.x = math.clamp(p.x, S.cam - 80, S.cam + W + 80);
  }
  // ---- jumping (Dec 16) ---- up = JUMP.v, then falling. While he's higher than JUMP.clear nothing on the ground can bump him.
  const JUMP = { v: 640, g: 1750, clear: 30, bounce: 520 };
  function startJump(h) {
    h.z = 1; h.vz = JUMP.v; h.wantJ = 0; h.target = null; S.jumps++;
    if (h.bonk >= 0) h.bonk = -1;
    G.sfx('jump'); squash(h).hit(-0.28); feetDust(h.x, h.y, { count: 5, size: 14 });
  }
  function updateJump(h, dt) {
    h.vz -= JUMP.g * dt; h.z += h.vz * dt;
    // coming down on a baddie's head: boing! (it counts as a little bonk)
    if (h.vz < 0) for (const f of alive()) {
      const top = (f.z || 0) + f.r * 1.5;
      if (f.state === 'fly' || Math.abs(f.x - h.x) > f.r + 14 || Math.abs(f.y - h.y) > 30 || h.z > top || h.z < top - 34) continue;
      h.z = top; h.vz = JUMP.bounce; S.boings++;
      if (h.bonk < 0) hitFoe(f, 1, f.x - f.face * 0.01);
      G.sfx('jump', { rate: 1.25 }); squash(h).hit(-0.3); squash(f).hit(0.4); say('Boing!', f.x, f.y - top - 50, '#bdf5c8', 26);
      break;
    }
    if (h.z > 0) return;
    h.z = 0; h.vz = 0;
    if (has('boots')) { G.sfx('thud'); G.juice.shake(4); S.rings.push({ x: h.x, y: h.y, t: 0, max: 120 }); for (const f of alive()) if (!f.z && Math.hypot(f.x - h.x, (f.y - h.y) * 1.6) < 120) hitFoe(f, 1, h.x, false, false); }
    if (h.n === 3 && h.bonk >= 0) { h.bonk = -1; h.cool = 0.06; }
    h.anim.stopShot(); if (h.wantJ <= 0) h.anim.shot('land');
    G.sfx('land'); squash(h).hit(0.22); feetDust(h.x, h.y, { count: 6, size: 15 });
  }
  // the big swing sends a baddie flying: it tumbles away and knocks over whoever it meets
  const canFly = (f) => !isBoss(f) && f.act !== 'rocky' && f.act !== 'shell' && f.state !== 'poof';
  function launch(f, dir) {
    f.state = 'fly'; f.t = 0; f.dir = dir; f.vx = dir * 440; f.vz = 400; f.z = Math.max(f.z || 0, 6); f.roll = 0; f.bounced = false; f.met = [];
    S.flew++;
  }
  function updateFlying(f, dt) {
    f.x += f.vx * dt; f.z += f.vz * dt; f.vz -= 1350 * dt; f.roll += f.dir * 10 * dt;
    if (f.x < S.cam + 30 || f.x > S.cam + W - 30) { f.x = math.clamp(f.x, S.cam + 30, S.cam + W - 30); f.vx *= -0.5; }
    for (const o of alive()) {
      if (o === f || o.state === 'fly' || f.met.includes(o) || Math.abs(o.x - f.x) > o.r + f.r || Math.abs(o.y - f.y) > 30 || f.z > o.r * 2) continue;
      f.met.push(o); hitFoe(o, 1, f.x - f.dir); S.score += 5; say('Strike!', o.x, o.y - 100, '#ffd166', 26);
    }
    if (f.z > 0) return;
    if (f.ko) { f.z = 0; poofFoe(f); return; }
    f.z = 0; G.sfx('land'); squash(f).hit(0.3); feetDust(f.x, f.y, { count: 5, size: 16 });
    if (!f.bounced) { f.bounced = true; f.vz = 200; f.vx *= 0.45; f.z = 0.5; }
    else { f.state = 'dizzy'; f.t = 0.7; f.roll = 0; }
  }
  function hitFoe(f, dmg, fromX, magic, big) {
    if (f.state === 'poof') return;
    if (f.act === 'shell' && f.state === 'hide' && !magic) {          // hiding in its shell: clink! (magic still works)
      G.sfx('clang'); squash(f).hit(0.15); f.flash = 0.08; say('clink!', f.x, f.y - 80, '#bdefff', 22); return;
    }
    f.hp -= dmg; f.flash = 0.12;
    const heavy = isBoss(f) || f.act === 'rocky';
    f.x += (f.x >= fromX ? 1 : -1) * (heavy ? 6 : big ? 10 : 26);
    S.hits = S.hitT > 0 ? S.hits + 1 : 1; S.hitT = 1.7; if (S.hits >= 3) G.juice.pop('hits', 0.5);      // (the hit counter)
    if (f.act === 'shell') { f.state = 'hide'; f.t = 0; }                // the snail pops into its shell
    else if (f.state === 'fly') { f.vz = Math.max(f.vz, 260); }          // bonked in mid-air: up it goes again
    else if (!heavy && f.state !== 'dizzy' && f.state !== 'roll') { f.state = 'stun'; f.t = 0; f.z = f.act === 'flutter' ? 60 : 0; f.vz = 0; }     // a bonk stops whatever it was doing
    G.sfx('hit'); sparkle(f.x, f.y - f.r, { count: 5, shape: 'star', speed: 180, size: 7, life: 0.4, gravity: 300, colors: ['#fff', '#ffd166'] });
    squash(f).hit(heavy ? 0.16 : 0.3);                     // (game feel: the baddie squashes like jelly, a tiny pause)
    if (!magic) G.juice.stop(heavy || big ? 0.06 : 0.035);
    S.poofs.push({ x: f.x - (f.x >= fromX ? 1 : -1) * f.r * 0.7, y: f.y - (f.z || 0) - f.r, t: 0.25, hit: big ? 1.5 : 1 });      // a bright star where it landed
    if (big) { G.sfx('thud'); G.juice.shake(4); G.juice.buzz(18); G.film.push(sx(f.x), f.y - 40, 1.035, 0.22); if (canFly(f) && f.state !== 'fly') { launch(f, f.x >= fromX ? 1 : -1); if (f.hp <= 0) { f.ko = true; return; } } }      // (knocked out: it poofs when it lands)
    if (f.act === 'snowking' && f.hp > 0) {         // the Frosty King loses a snowball every third: POP! (he gets shorter)
      const n = f.hp > f.max * 2 / 3 ? 3 : f.hp > f.max / 3 ? 2 : 1;
      if (n < f.balls) {
        f.balls = n; G.juice.shake(7); G.juice.stop(0.07); G.sfx('crash'); say('Pop!', f.x, f.y - 200, '#bdefff', 40);
        sparkle(f.x, f.y - f.r * 2.4, { count: 26, colors: ['#fff', '#d7e9fb', '#bdefff'], speed: 340, size: 10, life: 0.9, gravity: 300 });
        f.state = 'dizzy'; f.t = 0;                   // ...and he's a bit dizzy from it
      }
    }
    if (f.hp <= 0) poofFoe(f);
  }
  function poofFoe(f) {
    const def = FOES[f.type];
    f.state = 'poof'; f.t = 0;
    S.poofed++; S.score += def.pts;
    G.save.data.poofs = (G.save.data.poofs || 0) + 1;
    G.sfx('poof'); poofAt(f.x, f.y - f.r, isBoss(f));
    G.juice.pop('score', 0.35);
    if (isBoss(f)) { G.film.slow(0.35, 1.1); G.film.push(sx(f.x), f.y - 80, 1.1, 1.3); G.juice.buzz(60); G.juice.stop(0.1); G.juice.flash('#fff3b0', 0.35); G.juice.shake(9); }
    say('+' + def.pts, f.x, f.y - f.r * 2 - 20, '#ffd166', 26);
    if (isBoss(f) && !def.sub) {
      say('A rainbow drop!', f.x, f.y - f.r * 2 - 70, '#ff8fab', 34);      // (the story: each big boss has one)
      if (DROPS.includes(S.st) && !S.dropHere) { S.dropHere = true; S.drops5++; S.dropPop = 1; }      // (Dec 17: it flies into the counter at the top)
    }
    if (isBoss(f)) { G.sfx('win'); G.achieve(FOES[f.type].trophy || 'boss'); S.balls = []; for (let i = 0; i < 6; i++) drop('coin', f.x + (i - 2.5) * 46, f.y + (i % 2) * 30); }
    else if (f.act === 'bigblob') { for (const s of [-1, 1]) { const m = spawn('mini', false); m.x = f.x + s * 34; m.y = math.clamp(f.y + s * 14, Y0, Y1); m.state = 'stun'; m.t = 0.1; } }     // pop! two little ones
    else if (Math.random() < (S.potions < 2 ? 0.34 : 0.18)) drop('potion', f.x, f.y);
    else if (Math.random() < 0.3) drop('coin', f.x, f.y);
    if (G.save.data.poofs >= 100) G.achieve('hundred');
  }
  function bonkHits(h) {
    const d = h.def, w = SWING[h.n], kick = h.n === 3, big = h.n === 2, met = kick ? (h.kicked || (h.kicked = [])) : [];
    if (d.bolt && !kick) { for (const dy of has('twin') ? [-22, 22] : [0]) S.bolts.push({ x: h.x + h.face * 44, y: math.clamp(h.y + dy, Y0, Y1), vx: h.face * (big ? 680 : 600), left: d.range, dmg: d.dmg + w.dmg, big }); return; }
    const range = kick ? 62 : d.range * w.range * reachK(), deep = kick ? 34 : Math.min(58, d.deep + w.deep);
    let n = 0;
    for (const f of alive()) {
      const dx = (f.x - h.x) * h.face;
      if (met.includes(f) || (kick && h.z > (f.z || 0) + f.r * 2 + 46)) continue;
      if (Math.abs(f.y - h.y) < deep + f.r * 0.35 && dx > -24 && dx < range + f.r) { hitFoe(f, d.dmg + w.dmg, h.x, false, big || kick); n++; met.push(f); }
    }
    if (big && has('goldsword')) goldWave(h);
    if (kick && n) { h.vz = Math.max(h.vz, 230); if (h.n === 3) h.x -= h.face * 4; }        // a good kick bounces him back up
    for (const j of S.jars.slice()) { const dx = (j.x - h.x) * h.face; if (Math.abs(j.y - h.y) < 46 && dx > -24 && dx < range + 20) breakJar(j); }
    for (const b of S.balls.slice()) { const dx = (b.x - h.x) * h.face; if (b.wait <= 0 && Math.abs(b.y - h.y) < deep + b.r * 0.5 && dx > -24 && dx < range + b.r) breakBall(b, true); }
    if (n >= 3) G.achieve('three');
  }
  // bits that fly off something that bursts open: they tumble, bounce once and fade (kind 'coin' = shiny coins)
  function shatter(x, y, n, colors, up, kind) {
    for (let i = 0; i < n && S.shards.length < 40; i++) S.shards.push({ x: x + (Math.random() - 0.5) * 26, y: y + (Math.random() - 0.5) * 10, z: 14 + Math.random() * 30, vx: (Math.random() - 0.5) * 340, vz: up + Math.random() * 190,
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * 20, s: 5 + Math.random() * 6, c: colors[i % colors.length], t: 0, kind });
  }
  function breakJar(j) {
    S.jars.splice(S.jars.indexOf(j), 1);
    G.sfx('crash'); sparkle(j.x, j.y - 24, { count: 10, colors: ['#e9a66b', '#c97b3f'], speed: 220, size: 8, life: 0.5 });
    feetDust(j.x, j.y, { count: 5, colors: ['#f3dcc0', '#e9a66b'], size: 15 });
    shatter(j.x, j.y, 8, ['#e9a66b', '#c97b3f', '#f3c08d'], 220);
    drop(j.kind, j.x, j.y); if (j.kind === 'coin') { drop('coin', j.x - 30, j.y + 14); drop('coin', j.x + 30, j.y - 14); }
  }
  // ---- snowballs (Frosty Peak): they roll along the ground in a straight line ----
  // A new one waits a moment first ("wait"): a blue dashed lane shows where it will roll, so you can step aside.
  function throwBall(x, y, dir, wait) {
    const sp = G.little ? 0.7 : G.pick(0.85, 1, 1.15);
    S.balls.push({ x, y: math.clamp(y, Y0, Y1), dir, r: 15, spin: 0, wait, wait0: wait, speed: 330 * sp });
  }
  function breakBall(b, bonked) {
    const i = S.balls.indexOf(b); if (i < 0) return;
    S.balls.splice(i, 1);
    sparkle(b.x, b.y - b.r, { count: 10, colors: ['#fff', '#d7e9fb'], speed: 220, size: 8, life: 0.5, gravity: 300 });
    if (bonked) { G.sfx('crash'); G.juice.stop(0.03); G.juice.pop('score', 0.25); S.score += 5; say('+5', b.x, b.y - 70, '#bdefff', 22); }
    else G.sfx('pop');
  }
  function updateBalls(dt) {
    const h = S.hero;
    for (const b of S.balls.slice()) {
      if (b.wait > 0) { b.wait -= dt; if (b.wait <= 0) G.sfx('whoosh'); continue; }
      b.x += b.dir * b.speed * dt; b.spin += b.dir * dt * b.speed / b.r; b.r = Math.min(27, b.r + dt * 9);     // it grows as it rolls
      if (!S.lost && h.z < JUMP.clear && Math.abs(b.x - h.x) < b.r + 16 && Math.abs(b.y - h.y) < 24) { S.ballHits = (S.ballHits || 0) + 1; hurtHero(b.x); breakBall(b); continue; }
      if (b.x < S.cam - 60 || b.x > S.cam + W + 60) S.balls.splice(S.balls.indexOf(b), 1);      // rolled off the screen
    }
  }
  function hurtHero(fromX) {
    const h = S.hero;
    if (h.hurt > 0 || h.z > JUMP.clear || S.spell || S.won || S.lost) return;       // (up in the air: it goes by underneath)
    if (boosted('shield')) { if (h.block <= 0) { h.block = 0.6; G.sfx('clang'); say('Blocked!', h.x, h.y - 150, '#ffd166', 26); squash(h).hit(0.15); } return; }      // the Knight's star shield
    h.hearts--; h.hurt = 1.5; h.anim.shot('hurt'); h.chain = 0; h.push = 0; S.bumps++; S.waveBumps[S.wave] = (S.waveBumps[S.wave] || 0) + 1; h.bonk = -1; h.target = null;
    h.x += (h.x >= fromX ? 1 : -1) * 46;
    G.sfx('bonk'); say('Oof!', h.x, h.y - 150, '#ffafcc', 30);
    G.juice.stop(0.06); G.juice.flash('#ff8fab', 0.22); G.juice.shake(5); squash(h).hit(0.3); G.juice.pop('hearts', 0.4);   // (game feel)
    if (h.hearts <= 0) {
      S.lost = true; S.endT = 0;
      resume = { level: S.st.id, wave: S.wave, hero: h.def.id, potions: S.wavePotions || 0 };      // "Again" starts at this wave
    }
  }
  // the big spell: uses every potion
  function castMagic() {
    const h = S.hero;
    if (!S.potions || S.spell) { if (!S.potions) G.sfx('bonk'); return; }
    const level = Math.min(3, Math.ceil(S.potions / 2));
    S.spell = { level, t: 0, hit: false, kind: h.def.id };
    S.maxSpell = Math.max(S.maxSpell, level);
    S.potions = 0;
    G.sfx('power'); G.music.stinger('treasure');
    squash(h).hit(-0.3); G.juice.pop('potions', 0.5);
    say(SPELLS[h.def.id].name[level], h.x, h.y - 170, '#fff', 30 + level * 8);
    h.charge = 0;
    if (level === 3) G.achieve('mega');
  }

  // the hero's skeleton (heroes.js + arcade/motion.js): what is he doing? It blends from one pose to the next
  function animateHero(dt) {
    const h = S.hero, a = h.anim;
    a.play(S.lost ? 'nap' : S.won ? 'cheer' : S.spell ? 'cast' : h.z > 0 ? (h.vz > 0 ? 'jump' : 'fall') : h.charge > 0.15 ? (h.def.bow ? 'aim' : 'charge') : h.moving ? 'run' : 'idle');
    a.step(dt, { ph: h.ph });
    // capes, scarves, plumes and ponytails trail behind him, a little late
    h.cape = a.follow('cape', math.clamp((h.vx || 0) * h.face / 260, -0.6, 1) + (h.z > 0 ? -h.vz / 1500 : 0) + (h.bonk >= 0 ? 0.5 : 0), 110, 10);
  }
  function updateHero(g, dt) {
    const h = S.hero, c = controls(g);
    if (h.hurt > 0) h.hurt -= dt;
    if (h.cool > 0) h.cool -= dt;
    if (h.tool > 0) h.tool -= dt;
    if (h.block > 0) h.block -= dt;
    if (c.magic) castMagic();
    // little kids (and Easy, a bit): bonk by itself when a baddie is in reach
    let wantBonk = c.bonk;
    const inRow = (f) => f.x > S.cam + 20 && f.x < S.cam + W - 20 && Math.abs(f.y - h.y) < 40 && Math.abs(f.x - h.x) < 520;     // (the Ranger's bow reaches far)
    if (g.little && h.cool <= 0 && (alive().some(f => inReach(h, f) || (h.def.bow && inRow(f))) || S.balls.some(b => b.wait <= 0 && Math.abs(b.y - h.y) < 30 && (h.x - b.x) * b.dir > 0 && Math.abs(b.x - h.x) < h.def.range + 30))) {
      wantBonk = true;
      const b = S.balls.find(q => q.wait <= 0 && Math.abs(q.y - h.y) < 30 && Math.abs(q.x - h.x) < h.def.range + 30);
      if (b && !alive().some(f => inReach(h, f))) h.face = b.x >= h.x ? 1 : -1;     // turn to the snowball
    }
    h.wantB = wantBonk ? 0.2 : h.wantB - dt; h.wantJ = c.jump ? 0.14 : h.wantJ - dt; h.chain -= dt;
    if (h.wantJ > 0 && h.z <= 0 && h.hurt < 1.2 && !(h.bonk >= 0 && h.n === 2 && h.bonk < 0.6)) startJump(h);
    if (h.wantB > 0 && h.cool <= 0 && h.bonk < 0 && h.hurt < 1.2) startBonk(h);
    // holding Attack (after the swing): it fills up, and letting go = a power shot (Dec 17)
    if (c.hold && h.bonk < 0 && h.z <= 0 && h.hurt < 1.2) {
      const was = h.charge; h.charge += dt;
      if (was < chargeNeed() && h.charge >= chargeNeed()) { G.sfx('sparkle'); sparkle(h.x + h.face * 30, h.y - 70, { count: 10, shape: 'star', speed: 160, size: 8, life: 0.5, gravity: 0, colors: ['#fff', h.def.color] }); }
    } else if (h.charge > 0) { if (h.charge >= chargeNeed() && !c.hold && h.hurt < 1.2) powerShot(h); h.charge = 0; }
    if (h.bonk >= 0) {
      const w = SWING[h.n];
      h.bonk += dt / w.secs;
      if (h.n === 3) { if (h.bonk > w.hit && h.bonk < 0.85) bonkHits(h); }            // the kick: the whole flight counts
      else if (!h.hitDone && h.bonk > w.hit) { h.hitDone = true; bonkHits(h); }
      if (h.bonk >= 1) h.bonk = -1;
    }
    if (h.z > 0) updateJump(h, dt);
    if (h.push > 0) { h.x += h.face * h.push * dt; h.push = h.push > 12 ? h.push * Math.exp(-9 * dt) : 0; }
    const slow = (h.bonk >= 0 && h.z <= 0 ? 0.5 : h.charge > 0.15 ? 0.55 : 1) * (boosted('haste') ? 1.45 : 1), m = Math.hypot(c.mx, c.my);
    h.moving = false; h.vx = 0;
    if (m > 0.05 && h.hurt < 1.2) {
      const k = h.def.speed * slow * (has('cape') ? 1.25 : 1) / Math.max(1, m);
      h.x += c.mx * k * dt; h.y += c.my * k * 0.75 * dt; h.vx = c.mx * k;
      if (Math.abs(c.mx) > 0.2 && h.bonk < 0 && h.charge <= 0.15) h.face = c.mx > 0 ? 1 : -1;
      h.walk += dt; h.moving = true; h.ph += k * Math.min(1, m) * dt * 0.052;
      if (h.z <= 0 && Math.floor(h.ph / Math.PI) !== h.step) { h.step = Math.floor(h.ph / Math.PI); feetDust(h.x - h.face * 10, h.y, { count: 1, size: 9 }); }      // a puff at every step
    }
    h.y = math.clamp(h.y, Y0, Y1);
    h.x = math.clamp(h.x, S.cam + 40, Math.min(S.st.len - 40, S.cam + W - 40));
    // pick things up by walking over them (with Phaser running, Phaser notices that: see stepWorld)
    if (!eng.ready) for (const d of S.drops.slice()) if (Math.hypot(d.x - h.x, (d.y - h.y) * 1.4) <= 52) pickUp(d);
  }
  // ---------------------------------------------------------------
  // Dot, the helper buddy (Dec 15, 20-point plan #19): little kids only (the drawing: arcade/buddy.js)
  //   flutters along behind the hero and, slowly enough that the child still does the bonking:
  //   - darts at the nearest baddie and gives it one little bonk (PAL.bonk seconds apart; bosses PAL.boss)
  //   - fetches pickups that have been lying there a while and brings them
  //   - the hero is down to 2 hearts: brings an apple (at most once every PAL.apple s)
  //   Baddies don't notice Dot.
  // ---------------------------------------------------------------
  const PAL = { bonk: 3, boss: 5, wait: 2.5, rest: 3, apple: 25 };
  function newPal(g) {
    if (!g.little || !Arcade.buddy) return null;
    Arcade.buddy.hello(g);
    return { x: S.hero.x - 130, y: S.hero.y - 10, z: 62, face: 1, act: 'fly', cd: 2, rest: 1, appleT: 4, item: null, foe: null, happy: 0, bonks: 0, brought: 0, apples: 0 };
  }
  function updatePal(g, dt) {
    const p = S.pal, h = S.hero;
    p.cd -= dt; p.rest -= dt; p.appleT -= dt; if (p.happy > 0) p.happy -= dt;
    // fly towards a spot on the ground at a height z; returns how far it still is
    const go = (x, y, z, speed) => {
      const d = Math.hypot(x - p.x, y - p.y), k = Math.min(1, speed * dt / (d || 1));
      if (Math.abs(x - p.x) > 6) p.face = x > p.x ? 1 : -1;
      p.x += (x - p.x) * k; p.y += (y - p.y) * k; p.z += (z - p.z) * Math.min(1, dt * 10);
      return d * (1 - k);
    };
    if (S.lost) { go(h.x - 50, h.y, 55, 200); return; }
    // few hearts left: an apple, out of nowhere
    if (p.appleT <= 0 && h.hearts <= 2 && !p.item && p.act === 'fly') {
      const a = { kind: 'apple', x: p.x, y: math.clamp(p.y, Y0, Y1), z: 0, vz: 0, t: 1 };
      S.drops.push(a); p.item = a; p.act = 'carry'; p.appleT = PAL.apple; p.apples++; p.happy = 2;
      g.sfx('sparkle'); sparkle(p.x, p.y - p.z, { count: 10, shape: 'star', speed: 160, size: 8, life: 0.6, gravity: 0 });
    }
    // bring a pickup (one the hero can use)
    const wanted = (d) => (d.kind !== 'potion' || S.potions < MAX_POTIONS) && (d.kind !== 'apple' || h.hearts < h.max);
    if (p.item && !S.drops.includes(p.item)) { if (p.act === 'carry') { p.brought++; p.happy = 1.2; } p.item = null; p.act = 'fly'; p.rest = PAL.rest; }
    if (p.item && !wanted(p.item)) { p.item = null; p.act = 'fly'; }
    if (!p.item && p.act === 'fly' && p.rest <= 0) {
      p.item = S.drops.find(d => d.t > PAL.wait && wanted(d) && Math.abs(d.x - h.x) < 600 && Math.hypot(d.x - h.x, d.y - h.y) > 70) || null;
      if (p.item) p.act = 'fetch';
    }
    if (p.item) {
      if (p.act === 'fetch') { if (go(p.item.x, p.item.y, 40, 340) < 12) { p.act = 'carry'; g.sfx('swish'); } }
      else if ((p.item.x = p.x, p.item.y = p.y, go(h.x, h.y, 60, 300)) < 40) pickUp(p.item);
      return;
    }
    // a little bonk
    if (p.act === 'fly' && p.cd <= 0) {
      const f = alive().filter(q => Math.abs(q.x - h.x) < 290 && q.x > S.cam + 30 && q.x < S.cam + W - 30 && !(q.act === 'shell' && q.state === 'hide')).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
      if (f) { p.foe = f; p.act = 'dart'; }
    }
    if (p.act === 'dart') {
      const f = p.foe;
      if (!f || f.state === 'poof' || !S.foes.includes(f)) { p.foe = null; p.act = 'fly'; p.cd = 1; }
      else if (go(f.x, f.y, f.r + (f.z || 0), 520) < f.r + 12) {
        p.cd = isBoss(f) ? PAL.boss : PAL.bonk; p.bonks++; p.happy = 0.7; p.foe = null; p.act = 'fly';
        hitFoe(f, 1, p.x);
      }
      return;
    }
    const back = h.x - h.face * 66;
    go(back, math.clamp(h.y - 12, Y0 - 10, Y1), 62 + Math.sin(S.t * 3) * 7, Math.max(90, Math.hypot(back - p.x, h.y - 12 - p.y) * 4));
  }

  function pickUp(d) {
    const g = G, h = S.hero;
    if (d.t < 0.3 || S.drops.indexOf(d) < 0) return;
    if (d.kind === 'potion') { if (S.potions >= MAX_POTIONS) return; S.potions++; g.sfx('coin'); say('+1', d.x, d.y - 70, '#4cc9f0', 26); if (S.potions === MAX_POTIONS) g.achieve('six'); g.juice.pop('potions', 0.4); }
    else if (d.kind === 'apple') { if (h.hearts >= h.max) return; h.hearts++; g.sfx('star'); g.juice.pop('hearts', 0.4); }
    else { S.score += 10; g.sfx('coin'); g.juice.pop('score', 0.3); }
    S.drops.splice(S.drops.indexOf(d), 1);
    // (game feel: the kit's sparkle burst + ring, in the color of what you picked up)
    g.juice.sparkle(sx(d.x), d.y - 30, { count: 7, size: 9, colors: d.kind === 'potion' ? ['#4cc9f0', '#bde0fe', '#ffffff'] : d.kind === 'apple' ? ['#ef476f', '#ffafcc', '#ffffff'] : undefined });
    setTimeout(() => g.sfx('sparkle'), 60);
  }

  // ---------------------------------------------------------------
  // The test bot (also a simple example of "how to play"): go to the nearest
  // baddie, stand beside it, bonk. Use magic when there are potions and a crowd.
  // ---------------------------------------------------------------
  function botControls() {
    const h = S.hero, foes = alive();
    let goal = null, bonk = false, magic = false, jump = false;
    const near = foes.slice().sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0];
    if (near) {
      const side = h.x <= near.x ? -1 : 1, stand = h.def.bolt ? 200 : h.def.range * 0.6 + near.r * 0.5;
      goal = { x: near.x + side * stand, y: near.y };
      if (inReach(h, near)) bonk = true;
      if (near.act === 'rocky' && near.state === 'windup' && !h.def.bolt) { goal = { x: near.x + side * (stompOf(near) + 85), y: near.y }; bonk = false; }      // step back from the stomp
      if (near.act === 'king' && near.state !== 'dizzy' && near.state !== 'call') {       // keep clear while he hops about
        const lx = (near.state === 'hop' || near.state === 'windup') && near.landX != null ? near.landX : near.x, away = lx > S.cam + W / 2 ? -1 : 1;
        if (Math.abs(h.x - lx) < 330) goal = { x: math.clamp(lx + away * 400, S.cam + 50, S.cam + W - 50), y: h.y < 440 ? Y1 : Y0 };
        if (h.def.bolt && Math.abs(h.y - near.y) < 40) goal.y = near.y;
      }
      if (S.potions >= 4 && (foes.length >= 3 || near.act === 'king')) magic = true;
    } else {
      const d = S.drops.find(q => (q.kind !== 'apple' || h.hearts < h.max) && (q.kind !== 'potion' || S.potions < MAX_POTIONS) && Math.abs(q.x - h.x) < 500);
      const j = S.jars.find(q => q.x > S.cam && q.x < S.cam + W);
      if (d) goal = { x: d.x, y: d.y };
      else if (j) { goal = { x: j.x - 50, y: j.y }; if (Math.abs(j.x - 50 - h.x) < 30 && Math.abs(j.y - h.y) < 30) { h.face = 1; bonk = true; } }
      else goal = { x: h.x + 200, y: 440 };
    }
    // a snowball lane on my row (or a snowball rolling at me): step up or down out of its way
    const ball = S.balls.find(b => Math.abs(b.y - h.y) < 44 && (h.x - b.x) * b.dir > -20 && Math.abs(b.x - h.x) < (b.wait > 0 ? 420 : 300));
    if (ball) {
      const up = ball.y - 64, down = ball.y + 64;
      goal = { x: h.x, y: up >= Y0 && (down > Y1 || h.y <= ball.y) ? up : down };
      bonk = bonk && !(near && near.act === 'snowking');
      if (ball.wait <= 0 && Math.abs(ball.x - h.x) < 105) jump = true;          // too late to step aside: hop over it!
    }
    let mx = goal.x - h.x, my = goal.y - h.y; const d = Math.hypot(mx, my);
    if (d < 6) { mx = my = 0; } else { mx /= d; my /= d; }
    return { mx, my, bonk, magic, jump };
  }

  // ---------------------------------------------------------------
  // The baddies
  // ---------------------------------------------------------------
  function spawn(type, left, look) {
    const def = FOES[type], hard = G.little ? 0.7 : G.pick(0.8, 1, 1.2);
    const act = def.like || type;      // (Dec 17) how it moves: a new boss can move like one of the others
    const f = { type, act, r: def.r, hp: Math.max(1, Math.round(def.hp * (act === 'king' || def.sub ? hard : 1))), x: left ? S.cam - 70 : S.cam + W + 70, y: Y0 + 10 + Math.random() * (Y1 - Y0 - 20),
      z: 0, vz: 0, face: left ? 1 : -1, state: 'chase', t: 0, rest: 0.6 + Math.random() * 0.6, flash: 0, spin: 0, calls: 0 };
    if (def.boss) f.max = f.hp;
    if (act === 'king') { f.y = 440; }
    if (act === 'snowking') { f.y = 440; f.balls = 3; f.volleys = 0; f.slideCool = 0; f.rest = 1.2; }
    if (act === 'flutter') f.z = 90;
    if (def.art) f.art = def.art;
    if (def.like) { f.hue = def.hue; f.acc = def.acc; } else dress(f, look);
    S.foes.push(f);
    return f;
  }
  // pick one of the 10 looks for a new baddie (a look not met yet comes more often) and put it on
  function dress(f, look) {
    const base = KIND_BASES.indexOf(f.type);
    if (base < 0) return;
    const seen = G.save.data.seen || [], top = maxLook();
    if (look == null) {
      const fresh = [];
      for (let l = 0; l <= top; l++) if (!seen.includes(base * 10 + l)) fresh.push(l);
      look = fresh.length && Math.random() < 0.45 ? fresh[0] : Math.floor(Math.random() * (top + 1));
    }
    const L = LOOKS[look]; f.kind = base * 10 + look;
    if (look) {
      f.hue = L.hue; f.acc = L.acc; f.quick = L.quick || 1;
      if (L.size) f.r = Math.round(f.r * L.size);
      if (L.hp && !G.little) f.hp += L.hp;
    }
    if (!seen.includes(f.kind)) {
      G.save.data.seen = seen.concat(f.kind); G.store(); S.newKinds = (S.newKinds || 0) + 1;
      if (look) f.hello = kindName(f.kind);                 // said when it walks onto the screen
    }
  }
  const attackers = () => S.foes.filter(f => f.state === 'windup' || f.state === 'lunge' || f.state === 'roll' || f.state === 'swoop').length;
  const touching = (f, h, extra = 0) => Math.abs(f.x - h.x) < f.r + 24 + extra && Math.abs(f.y - h.y) < 26 + extra * 0.5;

  function updateFoe(g, f, dt) {
    const h = S.hero, def = FOES[f.type], sp = (g.little ? 0.75 : g.pick(0.85, 1, 1.15)) * (f.quick || 1);
    const maxAtk = g.little ? 1 : g.pick(1, 2, 3);
    f.t += dt; if (f.flash > 0) f.flash -= dt; if (f.rest > 0) f.rest -= dt;
    if (f.hello && f.x > S.cam + 60 && f.x < S.cam + W - 60) { say('New: ' + f.hello + '!', f.x, f.y - f.r * 2.4 - 40, '#bdefff', 22); f.hello = null; }
    if (f.state === 'poof') return;
    if (f.state === 'fly') { updateFlying(f, dt); return; }
    if (f.frozen > 0) { f.frozen -= dt; return; }                 // frozen by the Wizard's magic: an ice cube for a moment
    if (f.state === 'stun') { if (f.t > 0.45) { f.state = 'chase'; f.rest = 0.5; } return; }
    if (f.state === 'dizzy') { if (f.t > (isBoss(f) ? (f.act === 'snowking' ? 2.8 : 2.4) : 1.6)) { f.state = 'chase'; f.rest = 0.6; } return; }
    const dx = h.x - f.x, dy = h.y - f.y;
    if (f.state === 'hide') { if (f.t > 1.1) { f.state = 'chase'; f.rest = 0.4; } return; }
    if (f.state !== 'roll' && f.state !== 'lunge' && f.state !== 'hop' && f.state !== 'swoop' && f.state !== 'slide') f.face = dx >= 0 ? 1 : -1;
    const walkTo = (tx, ty, speed) => { const ex = tx - f.x, ey = ty - f.y, d = Math.hypot(ex, ey); if (d > 4) { f.x += ex / d * speed * dt; f.y += ey / d * speed * 0.7 * dt; } return d; };

    if (f.act === 'blob' || f.act === 'mini' || f.act === 'bigblob' || f.act === 'shell') {      // walk up, shake, bump
      if (f.state === 'chase') {
        let tx = h.x - f.face * (f.r + 34);                      // stand beside the hero...
        if (tx > S.cam + W - 30 || tx < S.cam + 30) tx = h.x + f.face * (f.r + 34);     // (...on the other side if that's off the screen)
        const d = walkTo(tx, h.y, def.speed * sp);
        if (d < 26 && f.rest <= 0 && attackers() < maxAtk) { f.state = 'windup'; f.t = 0; }
      } else if (f.state === 'windup') { if (f.t > (g.little ? 1.0 : g.pick(0.8, 0.6, 0.45)) * (f.act === 'bigblob' ? (def.sub ? 1.7 : 1.3) : 1)) { f.state = 'lunge'; f.t = 0; f.dir = f.face; g.sfx('swish'); } }
      else if (f.state === 'lunge') {
        f.x += f.dir * 380 * dt;
        if (touching(f, h)) hurtHero(f.x);
        if (f.t > 0.26) { f.state = 'chase'; f.rest = 1.2; }
      }
    } else if (f.act === 'flutter') {
      // a bird: flies to a spot up in the air beside the hero, shakes, then swoops down through where the hero is
      if (f.state === 'chase') {
        f.z += (90 + Math.sin(f.t * 5) * 10 - f.z) * 4 * dt;
        const side = f.x < h.x ? -1 : 1;
        const d = walkTo(math.clamp(h.x + side * 210, S.cam + 40, S.cam + W - 40), h.y, def.speed * sp);
        if (d < 40 && f.rest <= 0 && attackers() < maxAtk) { f.state = 'windup'; f.t = 0; }
      } else if (f.state === 'windup') {
        if (f.t > (g.little ? 1.0 : g.pick(0.85, 0.65, 0.5))) { f.state = 'swoop'; f.t = 0; f.dir = f.face; f.vy = (h.y - f.y) / 0.5; g.sfx('whoosh'); }
      } else if (f.state === 'swoop') {
        f.x += f.dir * 430 * sp * dt; if (f.t < 0.5) f.y += f.vy * dt;
        f.z = 90 * Math.abs(1 - f.t / 0.5);                            // down to the ground and up again
        if (f.z < 40 && touching(f, h)) hurtHero(f.x);
        if (f.t > 1.0) { f.state = 'chase'; f.rest = g.little ? 2.6 : g.pick(2.2, 1.6, 1.2); }
      }
    } else if (f.act === 'rocky') {
      // a boulder: plods up close, lifts its fists, STOMP (a ring of dust: stand outside it)
      if (f.state === 'chase') {
        const d = walkTo(h.x - f.face * 70, h.y, def.speed * sp);
        if (d < 40 && f.rest <= 0) { f.state = 'windup'; f.t = 0; }
      } else if (f.state === 'windup') {
        if (f.t > (g.little ? 1.5 : g.pick(1.3, 1.0, 0.8))) {
          S.rings.push({ x: f.x, y: f.y, t: 0, max: stompOf(f) }); g.juice.shake(isBoss(f) ? 8 : 5); squash(f).hit(0.3); feetDust(f.x, f.y, { count: 8, size: 20 }); g.sfx('thud');
          if (Math.hypot(h.x - f.x, (h.y - f.y) * 1.6) < stompOf(f) - 12) hurtHero(f.x);
          f.state = 'chase'; f.rest = g.little ? 3 : g.pick(2.6, 2.0, 1.6);
        }
      }
    } else if (f.act === 'hopper' || f.act === 'king') {
      const king = f.act === 'king';
      if (f.state === 'chase') {
        if (king && f.hp < f.max * (0.7 - f.calls * 0.35) && f.calls < 2) { f.calls++; f.state = 'call'; f.t = 0; g.sfx('whoosh'); say('!', f.x, f.y - 190, '#ffd166', 44); return; }
        if (f.rest <= 0 && (king || attackers() < maxAtk + 1)) {
          f.state = 'windup'; f.t = 0;
          // The king picks his landing spot NOW, and the ring shows it all through the wind-up + the hop
          // (Nov 23, playability check: with the ring only during the hop, pretend children got squashed
          // again and again; now there's about 2 seconds to walk out of it).
          if (king) { const far = Math.min(230, Math.hypot(dx, dy)), a = Math.atan2(dy, dx); f.landX = f.x + Math.cos(a) * far; f.landY = math.clamp(f.y + Math.sin(a) * far, Y0, Y1); }
        }
        else if (!king) walkTo(h.x - f.face * 150, h.y, 40 * sp);
      } else if (f.state === 'call') { if (f.t > 0.8) { const c = def.calls || ['mini', 'mini', 'blob']; spawn(c[0], false); spawn(c[1], true); spawn(c[2], f.calls > 1); f.state = 'chase'; f.rest = 1; } }
      else if (f.state === 'windup') {
        if (f.t > (king ? 1.0 : 0.45)) {         // jump towards where the hero is now
          const far = Math.min(king ? 230 : 190, Math.hypot(dx, dy)), a = Math.atan2(dy, dx);
          f.state = 'hop'; f.t = 0; f.hopT = king ? 0.75 : 0.55; f.vx = Math.cos(a) * far / f.hopT; f.vy = Math.sin(a) * far / f.hopT;
          if (king) { f.vx = (f.landX - f.x) / f.hopT; f.vy = (f.landY - f.y) / f.hopT; }      // (to the spot the ring shows)
          f.vz = king ? 620 : 520; f.z = 1; g.sfx('jump'); squash(f).hit(-0.25);
        }
      } else if (f.state === 'hop') {
        f.x += f.vx * dt; f.y = math.clamp(f.y + f.vy * dt, Y0, Y1); f.z += f.vz * dt; f.vz -= (2 * (king ? 620 : 520) / f.hopT) * dt;
        if (f.z <= 0) {
          f.z = 0; g.sfx(king ? 'thud' : 'land'); squash(f).hit(king ? 0.35 : 0.28); feetDust(f.x, f.y, { count: king ? 10 : 5, size: king ? 24 : 16 });
          if (king) { S.rings.push({ x: f.x, y: f.y, t: 0, max: KING_RING }); g.juice.shake(8); if (Math.hypot(h.x - f.x, (h.y - f.y) * 1.6) < KING_RING - 14) hurtHero(f.x); f.hops = (f.hops || 0) + 1; }
          else if (touching(f, h, 6)) hurtHero(f.x);
          if (king && f.hops >= 3) { f.hops = 0; f.state = 'dizzy'; f.t = 0; }        // puffed out: bonk him now!
          else { f.state = 'chase'; f.rest = king ? 0.5 : (g.little ? 1.6 : g.pick(1.4, 1.0, 0.7)); }
        }
      }
    } else if (f.act === 'roller') {
      if (f.state === 'chase') {
        const side = f.x < h.x ? -1 : 1;
        const d = walkTo(math.clamp(h.x + side * 300, S.cam + 50, S.cam + W - 50), h.y, def.speed * sp);
        if ((d < 30 || Math.abs(dy) < 14) && f.rest <= 0 && attackers() < maxAtk) { f.state = 'windup'; f.t = 0; }
      } else if (f.state === 'windup') { f.spin += dt * 14; if (f.t > (g.little ? 1.3 : g.pick(1.1, 0.85, 0.65))) { f.state = 'roll'; f.t = 0; f.dir = f.face; g.sfx('whoosh'); } }
      else if (f.state === 'roll') {
        f.x += f.dir * 500 * sp * dt; f.spin += f.dir * dt * 18;
        if (touching(f, h)) hurtHero(f.x);
        if (f.t > 1.1 || f.x < S.cam + 30 || f.x > S.cam + W - 30) { f.state = 'dizzy'; f.t = 0; f.x = math.clamp(f.x, S.cam + 40, S.cam + W - 40); }
      }
    } else if (f.act === 'snowpal') {
      // a little snowman: stays a good way off, lines up with your row, lifts a snowball ("!") and rolls it at you
      if (f.state === 'chase') {
        const side = f.x < h.x ? -1 : 1;
        walkTo(math.clamp(h.x + side * 320, S.cam + 60, S.cam + W - 60), h.y, def.speed * sp);
        if (f.rest <= 0 && Math.abs(dy) < 22 && f.x > S.cam + 40 && f.x < S.cam + W - 40 && attackers() < maxAtk + 1) { f.state = 'windup'; f.t = 0; }
      } else if (f.state === 'windup') {
        if (f.t > (g.little ? 0.9 : g.pick(0.7, 0.55, 0.45))) {
          throwBall(f.x + f.face * (f.r + 18), f.y, f.face, g.little ? 0.8 : 0.55); g.sfx('shoot');
          f.state = 'chase'; f.rest = g.little ? 3.8 : g.pick(3.2, 2.6, 2.1);
        }
      }
    } else if (f.act === 'snowking') {
      // the Frosty King: rolls a few snowballs at you (each lane shows first), then puffs out = bonk time!
      // If you walk right up to him he slides away across the ice ("Wheee!").
      if (f.slideCool > 0) f.slideCool -= dt;
      if (f.state === 'chase') {
        const edge = f.x > S.cam + W - 130 ? -1 : f.x < S.cam + 130 ? 1 : 0;
        if (edge) { f.face = edge; f.x += edge * 170 * dt; return; }           // first he waddles onto the screen
        if (f.hp < f.max * (0.7 - f.calls * 0.35) && f.calls < 2) {          // calls for help twice
          f.calls++; f.state = 'call'; f.t = 0; g.sfx('whoosh'); say('!', f.x, f.y - 260, '#ffd166', 44); return;
        }
        if (Math.abs(dx) < 190 && f.slideCool <= 0) {
          f.state = 'slide'; f.t = 0; f.slideCool = g.little ? 6 : 4.5;
          f.tx = f.x > S.cam + W / 2 ? S.cam + 170 : S.cam + W - 170; f.face = f.tx > f.x ? 1 : -1;
          say('Wheee!', f.x, f.y - 240, '#bdefff', 30); g.sfx('whoosh'); return;
        }
        if (f.rest <= 0) { f.state = 'windup'; f.t = 0; }
      } else if (f.state === 'call') {
        if (f.t > 0.8) { const c = def.calls || ['snowpal', 'mini', 'mini']; spawn(c[0], h.x > f.x); spawn(c[1], true); if (!g.little) spawn(c[2], false); f.state = 'chase'; f.rest = 1.2; }
      } else if (f.state === 'slide') {
        f.x += f.face * 560 * dt;
        if ((f.tx - f.x) * f.face <= 0 || f.t > 1.6) { f.x = math.clamp(f.x, S.cam + 80, S.cam + W - 80); f.state = 'chase'; f.rest = 0.5; }
      } else if (f.state === 'windup') {
        if (f.t > (g.little ? 1.0 : 0.75)) { f.state = 'throw'; f.t = 0; f.n = g.little ? 2 : g.pick(2, 3, 3); f.tn = 0; }
      } else if (f.state === 'throw') {
        f.tn -= dt;
        if (f.tn <= 0 && f.n > 0) {              // each one is aimed at the row you're on right now
          throwBall(f.x + f.face * (f.r + 20), h.y, f.face, g.little ? 0.75 : 0.55); g.sfx('shoot');
          f.n--; f.tn = g.little ? 1.15 : g.pick(0.95, 0.8, 0.7);
        } else if (f.n <= 0 && f.tn <= 0) {
          f.volleys++;
          if (f.volleys >= 2) { f.volleys = 0; f.state = 'dizzy'; f.t = 0; say('Puff puff', f.x, f.y - 250, '#fff', 26); }      // puffed out: bonk him now!
          else { f.state = 'chase'; f.rest = g.little ? 1.6 : 1.0; }
        }
      }
    } else if (f.act === 'shroom') {
      if (f.state === 'chase') {
        const side = f.x < h.x ? -1 : 1;
        walkTo(math.clamp(h.x + side * 300, S.cam + 60, S.cam + W - 60), f.y + (dy > 0 ? 10 : -10) * (Math.abs(dy) > 60 ? 1 : 0), def.speed * sp);
        if (f.rest <= 0 && f.x > S.cam + 30 && f.x < S.cam + W - 30) { f.state = 'windup'; f.t = 0; }
      } else if (f.state === 'windup') {
        if (f.t > 0.5) {                   // lob a puffball at where the hero is standing
          const T = g.little ? 1.5 : g.pick(1.3, 1.05, 0.85);
          S.puffs.push({ x0: f.x, y0: f.y, x: f.x, y: f.y, tx: h.x, ty: h.y, t: 0, T });
          g.sfx('shoot'); f.state = 'chase'; f.rest = g.little ? 3.6 : g.pick(3.2, 2.5, 2);
        }
      }
    }
    f.y = math.clamp(f.y, Y0, Y1);
  }

  // ---------------------------------------------------------------
  // THE PHASER ENGINE (Nov 20, like Jungle Jump)
  // Phaser runs HEADLESS: it draws nothing, it is only the world engine (Arcade Physics).
  // The ground is a flat strip seen from the side, so a body here is the spot under
  // someone's feet: x = left/right, y = near the back ... near the front.
  //   * the hero = one body that can't leave the screen (the world's edges follow the camera)
  //   * every baddie standing on the ground = a body in one group; the group collides with
  //     ITSELF, so two baddies never stand in the same spot (hopping / flying ones skip that)
  //   * every potion / apple / coin on the ground = a body; walking over one = Phaser's overlap
  // The game rules still say where everyone WANTS to go each step (updateHero, updateFoe);
  // stepWorld() turns that into speeds, lets Phaser take one step and reads the spots back.
  // ---------------------------------------------------------------
  const eng = { game: null, scene: null, world: null, ready: false, builtFor: null };
  function bootPhaser() {
    if (eng.game || !window.Phaser) return;
    eng.game = new Phaser.Game({
      type: Phaser.HEADLESS, width: W, height: H, banner: false,
      audio: { noAudio: true },
      input: { keyboard: false, mouse: false, touch: false, gamepad: false },
      physics: { default: 'arcade', arcade: { gravity: { y: 0 }, fps: 120, fixedStep: true } },
      scene: {
        key: 'quest',
        create() {
          eng.scene = this; eng.world = this.physics.world; eng.ready = true;
          // the kit's game loop steps the world (world.singleStep() in stepWorld), so Phaser's own
          // loop must not step it as well: put the scene to sleep and stop the loop
          this.scene.sleep();
          setTimeout(() => eng.game.loop.stop(), 0);
        },
      },
    });
  }
  // a new stage: throw the old bodies away, make the hero's
  function buildPhaser() {
    const sc = eng.scene, phys = sc.physics;
    if (eng.objs) eng.objs.forEach(o => o.destroy());
    phys.world.colliders.destroy();
    eng.objs = []; eng.builtFor = S;
    const keep = (o) => { eng.objs.push(o); return o; };
    eng.hero = keep(sc.add.zone(S.hero.x, S.hero.y, 32, 20));
    phys.add.existing(eng.hero);
    eng.hero.body.setCollideWorldBounds(true);
    eng.foes = keep(phys.add.group());
    eng.drops = keep(phys.add.group());
    // baddies bump into baddies (only ones standing on the ground)
    phys.add.collider(eng.foes, eng.foes, null, (a, b) => onGround(a.foe) && onGround(b.foe));
  }
  const onGround = (f) => f && f.state !== 'poof' && f.state !== 'hop' && f.state !== 'fly' && !(f.z > 0);
  // set a body's speed so that one step takes it to (x, y). A big jump (a new wave, a restart) = put it there.
  function aim(z, x, y, dt) {
    const b = z.body;
    if (Math.abs(x - b.center.x) > 60 || Math.abs(y - b.center.y) > 60) { b.reset(x, y); b.setVelocity(0, 0); return; }
    b.setVelocity((x - b.center.x) / dt, (y - b.center.y) / dt);
  }
  function stepWorld(dt) {
    const sc = eng.scene, h = S.hero;
    if (eng.builtFor !== S) buildPhaser();
    // the walls: the hero stays on the ground strip and on the screen
    eng.world.setBounds(Math.max(0, S.cam + 24), Y0 - 10, Math.min(S.st.len, S.cam + W) - Math.max(0, S.cam + 24) - 24, Y1 - Y0 + 20);
    aim(eng.hero, h.x, h.y, dt);
    // baddies: one body each (made when one walks in, gone when it poofs)
    for (const f of S.foes) {
      if (!f.zone && f.state !== 'poof') {
        f.zone = sc.add.zone(f.x, f.y, f.r * 2, f.r); f.zone.foe = f;
        eng.foes.add(f.zone); f.zone.body.reset(f.x, f.y);
      }
      if (!f.zone) continue;
      if (onGround(f)) { f.zone.body.enable = true; aim(f.zone, f.x, f.y, dt); }
      else { f.zone.body.enable = false; f.zone.body.reset(f.x, f.y); }
    }
    // things on the ground to pick up
    for (const d of S.drops) if (!d.zone) { d.zone = sc.add.zone(d.x, d.y, 70, 50); d.zone.drop = d; eng.drops.add(d.zone); d.zone.body.reset(d.x, d.y); }
    eng.world.singleStep();                                   // <- Phaser moves everyone (1/120 s)
    // read the spots back
    if (!S.lost) { h.x = eng.hero.body.center.x; h.y = math.clamp(eng.hero.body.center.y, Y0, Y1); }
    for (const f of S.foes) if (f.zone && onGround(f)) { f.x = f.zone.body.center.x; f.y = math.clamp(f.zone.body.center.y, Y0, Y1); }
    // walked over something?
    eng.world.overlap(eng.hero, eng.drops, (hz, dz) => { if (h.z < 75) pickUp(dz.drop); });
    // bodies of poofed baddies and picked-up things go away
    for (const z of eng.foes.getChildren().slice()) if (z.foe.state === 'poof' || S.foes.indexOf(z.foe) < 0) { z.foe.zone = null; z.destroy(); }
    for (const z of eng.drops.getChildren().slice()) if (S.drops.indexOf(z.drop) < 0) { z.drop.zone = null; z.destroy(); }
  }
  // (only if Phaser didn't load: the old way of keeping baddies apart)
  function pushApart(dt) {
    for (let i = 0; i < S.foes.length; i++) for (let j = i + 1; j < S.foes.length; j++) {
      const a = S.foes[i], b = S.foes[j]; if (!onGround(a) || !onGround(b)) continue;
      const dx = b.x - a.x, dy = (b.y - a.y) * 2, d = Math.hypot(dx, dy) || 1, min = a.r + b.r;
      if (d < min) { const k = (min - d) / d * 0.5 * dt * 6; a.x -= dx * k; b.x += dx * k; a.y -= dy * k * 0.5; b.y += dy * k * 0.5; }
    }
  }

  // ---------------------------------------------------------------
  // Every 1/120 s
  // ---------------------------------------------------------------
  function update(g, dt) { for (let i = 0; i < (S.fast || 1); i++) tick(g, dt); }
  function tick(g, dt) {
    if (W !== g.W) turned(g);
    S.t += dt;
    if (S.locked) S.waveT[S.wave] = (S.waveT[S.wave] || 0) + dt;      // (the playtest robot: how long each wave takes)
    for (const q of S.texts) q.t += dt; S.texts = S.texts.filter(q => q.t < 1.1);
    if (S.hitT > 0) S.hitT -= dt;
    for (const q of S.shards) { q.t += dt; q.x += q.vx * dt; q.z += q.vz * dt; q.vz -= 1200 * dt; q.rot += q.vr * dt; if (q.z < 0) { q.z = 0; q.vz = q.vz < -120 ? -q.vz * 0.4 : 0; q.vx *= 0.5; q.vr *= 0.4; } }
    if (S.shards.length) S.shards = S.shards.filter(q => q.t < 1.4);
    for (const q of S.poofs) q.t += dt; S.poofs = S.poofs.filter(q => q.t < 0.5);
    for (const q of S.rings) q.t += dt; S.rings = S.rings.filter(q => q.t < 0.5);
    if (S.phase === 'pick') { pickScreen(g); return; }
    if (S.phase === 'back') { backScreen(g); return; }
    if (S.phase === 'treasure') { treasureScreen(g, dt); return; }
    if (S.phase === 'ending') { endingScreen(g, dt); return; }
    S.storyT += dt;
    if (S.intro && (S.intro.t += dt) > INTRO_T) S.intro = null;
    // (Dec 18) little kids can't read yet: the story line is also said out loud (when nothing else is being said)
    if (S.story && S.storySaid !== S.story && S.storyT > 0.4 && S.storyT < 3.5 && tell(S.story)) S.storySaid = S.story;
    animateHero(dt);
    if (S.won || S.lost) { S.endT += dt; if (S.endT > (S.won ? (S.happy ? 3.4 : 2.2) : 1.2)) finish(g); if (S.won) return; }
    const st = S.st, h = S.hero;
    // the Star Road (Nov 24): the trail you wear floats out behind you while you walk (world space: lookFx)
    lookFx.update(dt);
    g.looks.trail(h.x - h.face * 22, h.y - 34 - h.z, { to: lookFx, on: !S.lost && h.hearts > 0 });

    // a spell in the air: everything else waits, then every baddie on screen gets hit
    if (S.spell) {
      const sp = S.spell; sp.t += dt;
      if (!sp.hit && sp.t > 0.9) {
        sp.hit = true; g.juice.shake(10); g.juice.flash('#ffffff', 0.35);
        const dmg = SPELL_DMG[sp.level] + h.def.magic;
        let n = 0;
        for (const f of alive()) { hitFoe(f, dmg, f.x - f.face, true); n++; }      // (even one that is just walking in)
        S.puffs = []; S.balls = [];
        for (const j of S.jars.slice()) if (j.x > S.cam && j.x < S.cam + W) breakJar(j);
        if (n >= 4) g.achieve('sweep');
        afterSpell(h, sp.level);
      }
      if (sp.t > 1.6) S.spell = null;
      return;
    }
    if (!S.lost) updateHero(g, dt);
    if (S.pal) updatePal(g, dt);

    // the camera follows the hero until it reaches the next wave's stopping place
    const wave = st.waves[S.wave];
    const camMax = wave ? wave.at - W / 2 : st.len - W;
    if (!S.locked) S.cam = math.clamp(math.lerp(S.cam, h.x - W * 0.4, 0.08), Math.max(0, S.cam - 2), camMax);
    if (wave && !S.locked && S.cam >= camMax - 2) {
      S.locked = true; S.cam = camMax; S.go = 0; S.wavePotions = S.potions;
      S.spawns = wave.foes.map(([type, at, side]) => ({ type, at: S.t + at, left: side === 'L' }));
      // (Dec 17, Keith: "Add boss music") the 5 big bosses get their own song (g.music.boss); sub-bosses keep the level's song
      if (wave.boss) { g.music.stinger('boss'); if (wave.boss === true && g.music.boss) g.music.boss(true); g.music.mood({ energy: 2, tempo: 1.06 }); bossIntro(g, wave.foes[0][0], wave.boss === true); }
    }
    for (const s of S.spawns.slice()) if (S.t >= s.at) { spawn(s.type, s.left); S.spawns.splice(S.spawns.indexOf(s), 1); }
    for (const f of S.foes) updateFoe(g, f, dt);
    updateBalls(dt);
    // Phaser moves everyone to where they want to go, and keeps the baddies from standing on top of each other
    if (eng.ready) stepWorld(dt);
    else pushApart(dt);
    S.foes = S.foes.filter(f => !(f.state === 'poof' && f.t > 0.4));
    if (S.locked && !S.spawns.length && !S.foes.length && !S.balls.some(b => b.wait > 0)) {          // wave cleared!
      S.locked = false; S.wave++; S.go = 3; keepSpot();
      g.sfx('star'); if (wave.boss) { g.music.mood({ energy: 1, tempo: 1 }); if (g.music.boss && S.wave < st.waves.length) g.music.boss(false); }   // (back to the level's song if there's more to walk; a boss at the end ends on its own song)
    }
    if (S.go > 0) S.go -= dt;
    if (S.tut) teach(g, h, dt);
    // (Dec 18) standing still while the way is open: GO! blinks again every few seconds (a little one may not know to walk on to the chest)
    if (!S.locked && !S.won && !S.lost && S.go <= 0 && !(S.story && S.storyT < STORY_T)) {
      if (S.idleX == null || Math.abs(h.x - S.idleX) > 6) { S.idleX = h.x; S.idleT = 0; }
      else if ((S.idleT += dt) > 4) { S.go = 3; S.idleT = 0; }
    }

    // the wizard's sparks
    for (const b of S.bolts) {
      const stepX = b.vx * dt; b.x += stepX; b.left -= Math.abs(stepX);
      const f = alive().find(q => Math.abs(q.x - b.x) < q.r + 10 && Math.abs(q.y - b.y) < S.hero.def.deep + q.r * 0.35);
      const j = S.jars.find(q => Math.abs(q.x - b.x) < 24 && Math.abs(q.y - b.y) < 46);
      const sb = S.balls.find(q => q.wait <= 0 && Math.abs(q.x - b.x) < q.r + 12 && Math.abs(q.y - b.y) < 30);
      if (f) { hitFoe(f, b.dmg, b.x - b.vx, false, b.big); b.left = 0; if (has('frosthat') && f.hp > 0) f.frozen = isBoss(f) ? 0.5 : 1.6; if (has('comet')) { boom({ x: b.x, y: b.y, dmg: 1 }); b.left = 0; } } else if (j) { breakJar(j); b.left = 0; } else if (sb) { breakBall(sb, true); b.left = 0; }
    }
    S.bolts = S.bolts.filter(b => b.left > 0);
    updateShots(dt);
    if (S.friend) updateFriend(dt);
    if (S.boost && (S.boost.t -= dt) <= 0) S.boost = null;
    // puffballs in the air (the ring on the ground shows where one will land)
    for (const p of S.puffs) {
      p.t += dt; const k = Math.min(1, p.t / p.T);
      p.x = math.lerp(p.x0, p.tx, k); p.y = math.lerp(p.y0, p.ty, k); p.z = Math.sin(k * Math.PI) * 170 + 30 * (1 - k);
      if (k >= 1) { p.done = true; g.sfx('pop'); sparkle(p.tx, p.ty - 10, { count: 8, colors: ['#fff3d6', '#ffd6a5'], speed: 160, size: 7, life: 0.4, gravity: 100 }); if (Math.hypot(h.x - p.tx, (h.y - p.ty) * 1.5) < 42) hurtHero(p.tx - 1); }
    }
    S.puffs = S.puffs.filter(p => !p.done);
    for (const d of S.drops) { d.t += dt; if (d.z > 0 || d.vz > 0) { d.z += d.vz * dt; d.vz -= 900 * dt; if (d.z < 0) { d.z = 0; d.vz = 0; } } }
    for (const j of S.jars) if (j.wob > 0) j.wob -= dt;

    // the treasure chest at the end
    if (!wave && !S.won && !S.lost && h.x > st.len - 190) {
      S.won = true; S.chest = true; S.endT = 0; h.target = null;
      g.sfx('unlock'); g.music.stinger('treasure'); sparkle(st.len - 110, 400, { count: 40, shape: 'star', speed: 380, size: 12, life: 1.2 });
      shatter(st.len - 110, 440, 16, ['#ffd166', '#ffe9a8', '#4cc9f0', '#ef476f'], 420, 'coin'); g.film.push(sx(st.len - 110), 400, 1.08, 1.6);
      say('Treasure!', st.len - 110, 300, '#ffd166', 44);
      if (st.id === 's15') { S.story = 'Grumbo is happy again!'; S.storyT = 0; S.happy = true; }      // (Dec 17) the end of the story: no more gloom
    }
  }
  function finish(g) {
    if (S.done || S.phase === 'treasure') return;
    if (!S.lost && startTreasure(g)) return;
    if (!S.lost && startEnding(g)) return;          // (Dec 18) Grumbo's Tower: the happy ending scene first
    S.done = true;
    const h = S.hero;
    if (S.lost) {
      g.finish({ win: false, score: S.score, title: 'Nice try!', lines: [S.poofed + ' poofs', 'You keep your place!'], delay: 200 });
      return;
    }
    const left = h.hearts / h.max, stars = left >= 0.66 ? 3 : left >= 0.33 ? 2 : 1;
    S.score += h.hearts * 50;
    const nextSt = STAGES[STAGES.indexOf(S.st) + 1];
    if (nextSt) carry = { next: nextSt.id, hero: h.def.id, potions: S.potions };      // "Next" keeps your hero and your potions
    if (!g.demo) { g.save.data.carry = carry; if ((g.save.data.spot || {}).level === S.st.id) g.save.data.spot = null; g.store(); }      // (saved: still there tomorrow)
    g.achieve('first');
    const won = g.save.data.won = g.save.data.won || {};
    won[h.def.id] = true; g.store();
    if (HEROES.every(q => won[q.id])) g.achieve('team');
    if (S.bumps === 0) g.achieve('nobump');
    const drops = DROPS.includes(S.st) ? DROPS.filter(s => s === S.st || (g.save.levels[s.id] || {}).done).length : 0;      // rainbow drops found so far
    const last = S.st.id === 's15' ? ['The Rainbow Potion is back!'] : drops ? ['Rainbow drop ' + drops + ' of ' + DROPS.length + '!'] : [];
    S.endLines = last.concat(S.got ? ['New: ' + GEAR[S.got].name.join(' ') + '!'] : [], [S.poofed + ' poofs', h.hearts + ' hearts left']).slice(0, 2).concat((G.save.data.seen || []).length + ' of ' + KINDS + ' monsters found');
    g.finish({ win: true, stars, score: S.score, title: S.st.win || (S.st.id === 's3' ? 'You saved the castle!' : 'You did it!'),
      lines: S.endLines, next: STAGES.indexOf(S.st) + 1 < STAGES.length, delay: 300 });
  }

  // ---------------------------------------------------------------
  // "Pick your hero": three big cards. Tap one (or left / right + Space).
  // ---------------------------------------------------------------
  // ---------------------------------------------------------------
  // "Pick a treasure" (Dec 17): after a boss, three cards; tap one (or left / right + Space)
  // ---------------------------------------------------------------
  function startTreasure(g) {
    if (S.treasureDone || g.demo || !S.st.waves.some(w => w.boss === true)) return false;      // (big bosses only, not the sub-bosses)
    const owned = gearOf(g, S.hero.def.id), offer = GEAR_FOR[S.hero.def.id].filter(id => !owned.includes(id)).slice(0, 3);
    if (!offer.length) return false;
    S.phase = 'treasure'; S.offer = offer; S.tpick = 0; S.tT = 0;
    g.sfx('sparkle');
    return true;
  }
  function treasureScreen(g, dt) {
    S.tT += dt;
    if (S.tGotT != null) {                                   // (Dec 18) the treasure you took, big in the middle, for a moment
      S.tGotT += dt;
      if (S.tGotT > 1.6) { S.tGotT = null; S.phase = 'play'; finish(g); }
      return;
    }
    if (S.tT < 0.6) return;                                  // (a moment to look before a tap counts)
    const p = g.input.pointer, n = S.offer.length;
    if (S.bot && S.tT > 1.2) { takeTreasure(g, 0); return; }
    if (g.input.hit('ArrowRight', 'KeyD')) { S.tpick = (S.tpick + 1) % n; g.sfx('click'); }
    if (g.input.hit('ArrowLeft', 'KeyA')) { S.tpick = (S.tpick + n - 1) % n; g.sfx('click'); }
    if (g.input.hit('Space', 'Enter')) { takeTreasure(g, S.tpick); return; }
    if (p.justUp) CARD.xs.forEach((x, i) => { if (i < n && p.x > x && p.x < x + CARD.w && p.y > CARD.y && p.y < CARD.y + CARD.h) takeTreasure(g, i); });
  }
  function takeTreasure(g, i) {
    const id = S.offer[i], all = g.save.data.gear = g.save.data.gear || {};
    all[S.hero.def.id] = (all[S.hero.def.id] || []).concat(id); g.store();
    S.got = id; S.treasureDone = true; S.tGotT = 0;
    g.sfx('unlock'); g.sfx('win');
    g.particles.burst(W / 2, 250, { count: 50, shape: 'star', colors: ['#ffd166', '#fff3b0', '#4cc9f0', '#ef476f', '#06d6a0'], speed: 460, size: 13, life: 1.2 });
  }
  function drawTreasure(g, ctx) {
    Art.background(ctx, S.st.theme, S.cam, S.t, W, H, TOP);
    ctx.fillStyle = 'rgba(30,20,70,0.55)'; ctx.fillRect(0, 0, W, H);
    if (S.tGotT != null) {                                   // the one you took: golden rays, big, with its name
      const k = 1 - Math.pow(1 - Math.min(1, S.tGotT / 0.45), 3), it = GEAR[S.got], cx = W / 2, cy = 250;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(S.t * 0.6); ctx.globalAlpha = 0.35 * k;
      for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-34, -420); ctx.lineTo(34, -420); ctx.closePath(); ctx.fillStyle = i % 2 ? '#ffd166' : '#fff3b0'; ctx.fill(); }
      ctx.restore(); ctx.globalAlpha = 1;
      Art.gear(ctx, S.got, cx, cy, (120 + 120 * k) + Math.sin(S.t * 6) * 6, S.t);
      draw.text(ctx, it.name.join(' ') + '!', cx, 438, { size: 40 * (0.6 + 0.4 * k), color: '#ffd166' });
      draw.text(ctx, it.say, cx, 486, { size: 24, color: '#fff' });
      return;
    }
    draw.text(ctx, 'Pick a treasure!', W / 2, 96, { size: 44, color: '#ffd166' });
    S.offer.forEach((id, i) => {
      const x = CARD.xs[i], on = i === S.tpick, lift = on ? Math.sin(S.t * 5) * 4 - 6 : 0, it = GEAR[id];
      draw.box(ctx, x, CARD.y + lift, CARD.w, CARD.h, 28, on ? '#fff8e6' : 'rgba(255,255,255,0.82)', on ? 7 : 4);
      if (on) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 6; draw.rr(ctx, x - 7, CARD.y + lift - 7, CARD.w + 14, CARD.h + 14, 34); ctx.stroke(); }
      Art.gear(ctx, id, x + CARD.w / 2, CARD.y + lift + 108, on ? 150 + Math.sin(S.t * 6) * 6 : 140, S.t + i);
      it.name.forEach((ln, k) => draw.text(ctx, ln, x + CARD.w / 2, CARD.y + lift + 222 + k * 32, { size: 28, color: '#ffd166' }));
      draw.text(ctx, it.say, x + CARD.w / 2, CARD.y + lift + 298, { size: 16, color: '#fff', lineWidth: 3 });
    });
  }
  // ---------------------------------------------------------------
  // The happy ending (Dec 18, launch build): after Grumbo's Tower (and its treasure), the 5 rainbow drops fly
  // together into the Rainbow Potion, a big rainbow comes back over the meadow, and every hero cheers with a
  // smiling Grumbo. "The End!" Then the results card. A tap (or Space) after a few seconds goes on; it also goes on by itself.
  // ---------------------------------------------------------------
  // say something out loud with the arcade's friendly voice (arcade/voice.js: it stays quiet when grown-ups turned it
  // off or the sound is muted); never over the how-to, which is still talking. true = said (or nothing to say it with)
  function tell(text) {
    const V = window.ArcadeVoice;
    if (G.demo || !V || !V.say) return true;
    if (V.speaking || V.waiting) return false;
    V.say(text); return true;
  }
  const END = { merge: 2.2, bow: 2.6, theEnd: 5.2, tap: 3, auto: 13 };
  function startEnding(g) {
    if (S.endingDone || g.demo || S.st.id !== 's15') return false;
    S.phase = 'ending'; S.eT = 0; S.eStep = 0;
    g.sfx('sparkle');
    return true;
  }
  function endingScreen(g, dt) {
    const was = S.eT; S.eT += dt;
    const at = (s) => was < s && S.eT >= s;
    if (at(END.merge)) { g.sfx('unlock'); g.particles.burst(W / 2, 176, { count: 46, shape: 'star', colors: RAINBOW, speed: 420, size: 13, life: 1.2 }); g.juice.flash('#ffffff', 0.25); }
    if (at(END.bow)) g.sfx('power');
    if (at(END.bow)) S.endSay = true;
    if (S.endSay && tell('You saved the rainbow! The end!')) S.endSay = false;
    if (at(END.theEnd)) { g.sfx('win'); g.particles.burst(W / 2, 290, { count: 60, shape: 'star', colors: RAINBOW.concat('#9d4edd'), speed: 520, size: 14, life: 1.5 }); }
    if (S.eT > END.theEnd && Math.floor(S.eT * 2) !== Math.floor(was * 2)) g.particles.burst(80 + Math.random() * (W - 160), 40 + Math.random() * 120, { count: 14, shape: 'star', colors: RAINBOW, speed: 260, size: 10, life: 1 });
    if (S.endingDone) return;                     // (the results card is up: the party goes on behind it)
    const p = g.input.pointer;
    if (S.eT > END.auto || (S.bot && S.eT > 8) || (S.eT > END.tap && (p.justUp || g.input.hit('Space', 'Enter')))) { S.endingDone = true; finish(g); }
  }
  function rainbowPotion(ctx, x, y, s, t) {          // a big potion bottle full of rainbow
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.translate(-70, -72);
    ctx.globalAlpha = 0.35 + Math.sin(t * 5) * 0.1; draw.circle(ctx, 70, 82, 58, '#fff6c9', 0); ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.moveTo(62, 40); ctx.lineTo(78, 40); ctx.lineTo(78, 60); ctx.quadraticCurveTo(100, 72, 94, 98); ctx.quadraticCurveTo(70, 114, 46, 98); ctx.quadraticCurveTo(40, 72, 62, 60); ctx.closePath();
    const gr = ctx.createLinearGradient(0, 56, 0, 108); RAINBOW.concat('#9d4edd').forEach((c, i) => gr.addColorStop(i / 5, c));
    ctx.fillStyle = gr; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = draw.INK; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.roundRect(58, 30, 24, 12, 4); ctx.fillStyle = '#c68b59'; ctx.fill(); ctx.stroke();
    draw.circle(ctx, 58, 84, 6, 'rgba(255,255,255,0.85)', 0); draw.circle(ctx, 66, 74, 3, 'rgba(255,255,255,0.7)', 0);
    ctx.restore();
  }
  function drawEnding(g, ctx) {
    const t = S.t, e = S.eT, ease = (k) => 1 - Math.pow(1 - math.clamp(k, 0, 1), 3);
    Art.background(ctx, 'meadow', e * 30, t, W, H, TOP);          // the sunny meadow: no more gloom
    // the rainbow comes back, band by band, from left to right
    const k = ease((e - END.bow) / 1.6);
    if (k > 0) {
      const cx = W / 2, cy = TOP + 60, cols = RAINBOW.concat('#9d4edd');
      ctx.globalAlpha = 0.9; ctx.lineCap = 'butt';
      cols.forEach((c, i) => { ctx.beginPath(); ctx.arc(cx, cy, 300 - i * 17, Math.PI, Math.PI + Math.PI * k); ctx.strokeStyle = c; ctx.lineWidth = 18; ctx.stroke(); });
      ctx.globalAlpha = 1;
    }
    // the heroes cheer (your hero in front), Grumbo smiles in his hat, your little buddy hops
    const me = S.hero.def.id, others = HEROES.map(q => q.id).filter(id => id !== me);
    const fig = (id, x, y, sc, i) => { ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); Art.hero(ctx, id, 0, 0, t + i, { cheer: true, face: 1, z: Math.abs(Math.sin(t * 4 + i * 1.3)) * 18 }); ctx.restore(); };
    fig(others[0], W / 2 - 320, 452, 0.95, 1); fig(others[1], W / 2 - 115, 458, 0.95, 2);
    Art.foe(ctx, { type: 'grumbo', act: 'king', acc: 'wizard', mood: 'happy', state: 'idle', x: W / 2 + 230, y: 470, z: Math.abs(Math.sin(t * 3)) * 14, r: 58, face: -1, t, flash: 0 }, t);
    Arcade.buddy.draw(ctx, W / 2 + 90, 478 - Math.abs(Math.sin(t * 5)) * 26, 46, { t, face: -1, happy: true, feet: true });
    fig(me, W / 2 - 215, 506, 1.15, 0);
    // the 5 drops fly in from the counter at the top and turn into the Rainbow Potion
    const px = W / 2, py = 176;
    if (e < END.merge) {
      for (let i = 0; i < DROPS.length; i++) {
        const q = ease((e - i * 0.18) / 1.3), x0 = W - 118 - (DROPS.length - 1 - i) * 26, y0 = 124;
        const x = math.lerp(x0, px, q), y = math.lerp(y0, py, q) - Math.sin(q * Math.PI) * 90;
        rainbowDrop(ctx, x, y, 1.2 + q * 0.8, RAINBOW[i]);
      }
    } else {
      const pop = Math.max(0, 1 - (e - END.merge) * 3);
      rainbowPotion(ctx, px, py + Math.sin(t * 2.5) * 6, 1.6 + pop * 0.6, t);
    }
    // words: few and big
    if (e > END.bow) { ctx.globalAlpha = Math.min(1, (e - END.bow) * 2); draw.text(ctx, 'You saved the rainbow!', W / 2, 74, { size: 42, color: '#ffd166' }); ctx.globalAlpha = 1; }
    if (e > END.theEnd) { const s = Math.min(1, (e - END.theEnd) * 3); draw.text(ctx, 'The End!', W / 2 + 40, 300, { size: 64 * (0.6 + s * 0.4) + Math.sin(t * 4) * 2, color: '#fff' }); }
    if (e > END.tap && !S.endingDone) {            // a round "go on" arrow in the corner
      const bx = W - 64, by = H - 62, r = 34 + Math.sin(t * 5) * 3;
      draw.circle(ctx, bx, by, r, '#06d6a0', 4);
      ctx.beginPath(); ctx.moveTo(bx - 9, by - 15); ctx.lineTo(bx + 15, by); ctx.lineTo(bx - 9, by + 15); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = draw.INK; ctx.stroke();
    }
  }
  const CARD = { w: 250, h: 330, y: 150, get xs() { const gap = Math.min(35, (W - 750) / 4), x0 = (W - 750 - 2 * gap) / 2; return [0, 1, 2].map(i => x0 + i * (250 + gap)); } };
  function pickScreen(g) {
    const p = g.input.pointer;
    if (g.input.hit('ArrowRight', 'KeyD')) { S.pick = (S.pick + 1) % 3; g.sfx('click'); }
    if (g.input.hit('ArrowLeft', 'KeyA')) { S.pick = (S.pick + 2) % 3; g.sfx('click'); }
    if (g.input.hit('Space', 'Enter')) { choose(S.pick); return; }
    if (p.justUp && FRESH.hit(p)) { askFresh(g); return; }
    if (p.justUp) CARD.xs.forEach((x, i) => { if (p.x > x && p.x < x + CARD.w && p.y > CARD.y && p.y < CARD.y + CARD.h) choose(i); });
  }
  // (Dec 17, Keith: "Add it") a small grown-ups button under the heroes: after the number check (the Parent
  // corner's lock), Potion Quest starts over on this device. Places, waves, heroes and treasures go; trophies stay.
  const FRESH = { x: 20, w: 250, h: 40, get y() { return H - 52; }, hit(p) { return p.x > this.x && p.x < this.x + this.w && p.y > this.y && p.y < this.y + this.h; } };
  function askFresh(g) {
    const P = window.Arcade && Arcade.parent;
    if (g.demo || !P || !P.gate) return;
    g.sfx('click');
    P.gate({ title: 'Start Potion Quest over?', onPass: () => startFresh(g) });
  }
  function startFresh(g) {
    for (const o of [g.save.levels, g.save.data]) for (const k of Object.keys(o)) delete o[k];
    g.store(); S.freshDone = true;
    g.menu();
  }
  function drawFresh(ctx) {
    if (G.demo) return;
    const { x, y, w, h } = FRESH;
    draw.box(ctx, x, y, w, h, 20, 'rgba(255,255,255,0.7)', 3);
    ctx.save(); ctx.translate(x + 24, y + h / 2 + 2); ctx.lineWidth = 3.5; ctx.strokeStyle = draw.INK; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -5, 6, Math.PI, 0); ctx.stroke(); ctx.fillStyle = '#ffd166'; draw.rr(ctx, -9, -5, 18, 13, 3); ctx.fill(); ctx.stroke(); ctx.restore();
    draw.text(ctx, 'Start fresh (grown-ups)', x + 44, y + h / 2 + 1, { size: 16, color: draw.INK, align: 'left' });
  }
  // the picked hero shows off: his three swings, then a little rest
  function pickShow(on, t) { const c = (t * 1.1) % 2.4, n = Math.floor(c / 0.45); return { face: 1, bonk: on && n < 3 ? (c - n * 0.45) / 0.45 : -1, combo: Math.min(2, n) }; }
  function drawPick(g, ctx) {
    Art.background(ctx, S.st.theme, S.t * 24, S.t, W, H, TOP);
    ctx.fillStyle = 'rgba(30,20,70,0.45)'; ctx.fillRect(0, 0, W, H);
    draw.text(ctx, 'Pick your hero', W / 2, 96, { size: 44, color: '#ffd166' });
    drawFresh(ctx);
    HEROES.forEach((hd, i) => {
      const x = CARD.xs[i], on = i === S.pick, lift = on ? Math.sin(S.t * 5) * 4 - 6 : 0;
      draw.box(ctx, x, CARD.y + lift, CARD.w, CARD.h, 28, on ? '#fff8e6' : 'rgba(255,255,255,0.82)', on ? 7 : 4);
      if (on) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 6; draw.rr(ctx, x - 7, CARD.y + lift - 7, CARD.w + 14, CARD.h + 14, 34); ctx.stroke(); }
      ctx.save(); ctx.translate(x + CARD.w / 2, CARD.y + lift + 205); ctx.scale(1.25, 1.25);
      Art.hero(ctx, hd.id, 0, 0, S.t + i, pickShow(on, S.t));
      ctx.restore();
      // three little rows of dots: fast feet, strong bonk, strong magic
      const icons3 = ['feet', 'bonk', 'magic'];
      hd.stats.forEach((n, r) => {
        const yy = CARD.y + lift + 236 + r * 30, x0 = x + 54;
        if (icons3[r] === 'feet') { ctx.beginPath(); ctx.ellipse(x0, yy, 13, 8, 0, 0, 7); ctx.fillStyle = '#c68b59'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = draw.INK; ctx.stroke(); }
        else if (icons3[r] === 'bonk') draw.star(ctx, x0, yy, 12, '#ffd166', 3);
        else Art.potion(ctx, x0, yy + 6, 0.62);
        for (let k = 0; k < 3; k++) draw.circle(ctx, x0 + 48 + k * 34, yy, 10, k < n ? hd.color : 'rgba(0,0,0,0.12)', 3);
      });
    });
  }

  // ---------------------------------------------------------------
  // Drawing
  // ---------------------------------------------------------------
  // (Dec 17) the light of a held Attack; the Knight's star shield; a baddie frozen in an ice cube
  function chargeGlow(ctx, h, t) {
    if (h.charge <= 0.15 || h.def.bow) return;
    const k = Math.min(1, h.charge / chargeNeed()), x = h.x + h.face * 26, y = h.y - 96 - h.z;
    ctx.globalAlpha = 0.35 + k * 0.35; draw.circle(ctx, x, y, 10 + k * 22 + (k >= 1 ? Math.sin(t * 25) * 4 : 0), h.def.color, 0); ctx.globalAlpha = 1;
    if (k >= 1) draw.star(ctx, x, y, 12, '#fff', 2.5);
  }
  function shieldBubble(ctx, h, t) {
    const k = S.boost.t < 1.5 && Math.floor(t * 8) % 2 ? 0.3 : 1;          // it blinks when it's nearly over
    ctx.globalAlpha = 0.22 * k; draw.circle(ctx, h.x, h.y - 50 - h.z, 70, '#ffd166', 0); ctx.globalAlpha = 0.8 * k;
    ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(h.x, h.y - 50 - h.z, 70, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 4; i++) { const a = t * 2 + i * Math.PI / 2; draw.star(ctx, h.x + Math.cos(a) * 70, h.y - 50 - h.z + Math.sin(a) * 70, 8, '#ffd166', 2); }
    ctx.globalAlpha = 1;
  }
  // (Dec 17) the 5 rainbow drops: a grey drop for each one still to find, a bright one for each found (a new one pops)
  const RAINBOW = ['#ef476f', '#ff9f1c', '#ffd166', '#06d6a0', '#4cc9f0'];
  function rainbowDrop(ctx, x, y, s, fill) {
    ctx.beginPath(); ctx.moveTo(x, y - 13 * s); ctx.quadraticCurveTo(x + 10 * s, y + 1 * s, x + 7 * s, y + 6 * s); ctx.arc(x, y + 5 * s, 7 * s, 0.1, Math.PI - 0.1);
    ctx.quadraticCurveTo(x - 10 * s, y + 1 * s, x, y - 13 * s); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = draw.INK; ctx.lineJoin = 'round'; ctx.stroke();
  }
  function rainbowRow(ctx, R, t) {
    if (G.demo) return;
    if (S.dropPop > 0) S.dropPop = Math.max(0, S.dropPop - 1 / 90);
    for (let i = 0; i < DROPS.length; i++) {
      const x = R - (DROPS.length - 1 - i) * 26 - 8, got = i < S.drops5, fresh = got && i === S.drops5 - 1 && S.dropPop > 0;
      const s = fresh ? 1 + Math.sin(S.dropPop * Math.PI) * 0.8 : 1;
      if (!got) ctx.globalAlpha = 0.45;
      rainbowDrop(ctx, x, 124 + (got ? Math.sin(t * 3 + i) * 1.5 : 0), s, got ? RAINBOW[i % RAINBOW.length] : '#d9d9e3');
      ctx.globalAlpha = 1;
    }
  }
  // the story line (Dec 17): a little Grumbo in his droopy hat and one short sentence, for a few seconds
  const STORY_T = 5;
  // (Dec 18) the very first time in Sunny Meadow: a bubble over the hero shows the button to press, and says it.
  // 1 walk (after the story line), 2 bonk (when the first baddies come), 3 jump. Each one goes when it's done, or after 10 s.
  const TEACH = [
    { key: 'walk', say: 'Walk this way!' },
    { key: 'bonk', say: 'Tap the star to bonk!' },
    { key: 'jump', say: 'Tap the green arrow to jump!' },
  ];
  function teach(g, h, dt) {
    const T = S.tut, step = TEACH[T.step];
    if (!step) { S.tut = null; g.save.data.qtaught = true; g.store(); return; }
    const ready = T.step === 0 ? !(S.story && S.storyT < STORY_T) : T.step === 1 ? S.locked && S.foes.length > 0 : true;
    if (!ready) return;
    if (T.x0 == null) T.x0 = h.x;
    T.t += dt;
    if (T.said !== T.step && T.t > 0.3 && tell(step.say)) T.said = T.step;
    const done = T.step === 0 ? h.x - T.x0 > 140 : T.step === 1 ? S.hits > 0 || S.poofed > 0 : S.jumps > 0;
    if (done || T.t > 10) { if (done) { g.sfx('star'); sparkle(h.x, h.y - 200, { count: 14, shape: 'star', speed: 220, size: 9, life: 0.6 }); } T.step++; T.t = 0; T.x0 = null; }
  }
  function teachBubble(ctx, t) {
    const T = S.tut, step = TEACH[T.step], h = S.hero;
    if (!step || T.t <= 0) return;
    const a = Math.min(1, T.t * 4), bob = Math.sin(t * 5) * 6, x = math.clamp(sx(h.x), 90, W - 90), y = Math.max(150, h.y - h.z - 222) + bob;
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = '#fff'; draw.rr(ctx, x - 62, y - 52, 124, 104, 26); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 16, y + 50); ctx.lineTo(x + 16, y + 50); ctx.lineTo(x, y + 72); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = draw.INK; draw.rr(ctx, x - 62, y - 52, 124, 104, 26); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(x - 14, y + 46, 28, 8);
    ctx.beginPath(); ctx.moveTo(x - 16, y + 52); ctx.lineTo(x, y + 72); ctx.lineTo(x + 16, y + 52); ctx.stroke();
    const press = Math.floor(t * 2.5) % 2 === 0 ? 1 : 0.88, r = 34 * press;      // the button "pressed" again and again
    const col = { walk: '#4cc9f0', bonk: '#ff9f1c', jump: '#06d6a0' }[step.key];
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.lineJoin = 'round';
    if (step.key === 'bonk') draw.star(ctx, x, y, r * 0.62, '#fff', 3);
    else {
      ctx.save(); ctx.translate(x, y); if (step.key === 'jump') ctx.rotate(-Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(r * 0.5, 0); ctx.lineTo(-r * 0.15, -r * 0.45); ctx.lineTo(-r * 0.15, -r * 0.18); ctx.lineTo(-r * 0.5, -r * 0.18); ctx.lineTo(-r * 0.5, r * 0.18); ctx.lineTo(-r * 0.15, r * 0.18); ctx.lineTo(-r * 0.15, r * 0.45); ctx.closePath();
      ctx.fill(); ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
    }
    if (step.key === 'walk') {        // big arrows pointing the way, next to the hero
      for (let i = 0; i < 3; i++) {
        const ax = x + 110 + i * 44 + ((t * 60) % 44), ay = h.y - h.z - 70;
        ctx.globalAlpha = a * (0.35 + 0.65 * (1 - i / 3));
        ctx.beginPath(); ctx.moveTo(ax + 22, ay); ctx.lineTo(ax - 8, ay - 24); ctx.lineTo(ax - 8, ay + 24); ctx.closePath(); ctx.fillStyle = '#06d6a0'; ctx.fill(); ctx.lineWidth = 4; ctx.stroke();
      }
    }
    ctx.restore();
  }
  // (Dec 18) a boss arrives: its name card drops in from the top with its face, a thump and a little shake (the big ones say their name)
  const INTRO_T = 2.4;
  function bossIntro(g, type, big) {
    const def = FOES[type];
    S.intro = { type, name: def.boss, color: def.color || '#ffd166', big, t: 0 };
    g.sfx('thud'); if (big) { g.sfx('crash'); G.juice.flash && G.juice.flash('#ffffff', 0.25); }
    if (big) tell(def.boss);
  }
  function introCard(ctx, t) {
    const I = S.intro, e = I.t, inK = 1 - Math.pow(1 - Math.min(1, e / 0.35), 3), outK = Math.max(0, (e - (INTRO_T - 0.4)) / 0.4);
    const w = Math.min(W - 60, I.big ? 560 : 460), h = I.big ? 118 : 96, x = W / 2 - w / 2;
    const y = -h - 10 + (h + 10 + 132) * inK - (h + 150) * outK * outK + (e < 0.6 ? Math.sin(e * 30) * 6 * (1 - e / 0.6) : 0);
    ctx.save();
    ctx.fillStyle = I.color; draw.rr(ctx, x, y, w, h, 24); ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = draw.INK; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; draw.rr(ctx, x + 8, y + 8, w - 16, h * 0.38, 16); ctx.fill();
    const def = FOES[I.type], r = I.big ? 38 : 30, px = x + 18 + r + 6, py = y + h / 2;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px, py, r + 10, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 5; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(px, py, r + 8, 0, Math.PI * 2); ctx.clip();
    Art.foe(ctx, { type: I.type, act: def.like || I.type, hue: def.hue, acc: def.acc, x: px, y: py + r * 0.75, z: 0, r, face: 1, state: 'idle', t, flash: 0, mood: 'grumpy' }, t);
    ctx.restore();
    const name = I.name.replace(/!$/, '');
    draw.text(ctx, name + '!', px + r + 14 + (x + w - (px + r + 14)) / 2, py, { size: Math.min(I.big ? 38 : 32, (x + w - px - r - 34) / (name.length * 0.52)), color: '#fff' });
    if (I.big) for (let i = 0; i < 2; i++) draw.star(ctx, x + w - 24, y + 22 + i * (h - 44), 9 + Math.sin(t * 8 + i) * 2, '#fff3b0', 3);
    ctx.restore();
  }
  function storyBanner(ctx) {
    const a = Math.min(1, S.storyT * 3, (STORY_T - S.storyT) * 2), w = Math.min(W - 80, 620), x = W / 2 - w / 2, y = 136;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(43,43,43,0.72)'; draw.rr(ctx, x, y, w, 74, 18); ctx.fill();
    const gx = x + 46, gy = y + 48, bob = Math.sin(S.storyT * 5) * 2;
    draw.circle(ctx, gx, gy + bob, 22, '#c77dff', 3);                                   // Grumbo
    draw.circle(ctx, gx - 7, gy - 3 + bob, 4, draw.INK, 0); draw.circle(ctx, gx + 7, gy - 3 + bob, 4, draw.INK, 0);
    if (S.happy) {          // the end: a big smile, and little rainbow sparkles round him
      ctx.beginPath(); ctx.arc(gx, gy + 4 + bob, 9, 0.15 * Math.PI, 0.85 * Math.PI); ctx.lineWidth = 3; ctx.strokeStyle = draw.INK; ctx.stroke();
      ['#ef476f', '#ffd166', '#06d6a0', '#4cc9f0'].forEach((c, i) => { const q = S.storyT * 2 + i * Math.PI / 2; draw.star(ctx, gx + Math.cos(q) * 34, gy + bob + Math.sin(q) * 30, 5, c, 1.5); });
    }
    ctx.beginPath(); ctx.moveTo(gx - 26, gy - 14 + bob); ctx.lineTo(gx + 26, gy - 14 + bob); ctx.lineTo(gx + 14, gy - 48 + bob); ctx.closePath();
    ctx.fillStyle = '#7b2cbf'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = draw.INK; ctx.stroke();
    draw.star(ctx, gx + 4, gy - 28 + bob, 5, '#ffd166', 1.5);
    draw.text(ctx, S.story, x + 84 + (w - 100) / 2, y + 38, { size: w < 560 ? 20 : 24, color: '#fff' });
    ctx.globalAlpha = 1;
  }
  function iceCube(ctx, f, t) {
    const R = f.r * (isBoss(f) ? 1.25 : 1.35), y = f.y - (f.z || 0) - R;
    ctx.globalAlpha = Math.min(1, f.frozen * 2) * 0.45; ctx.fillStyle = '#bdefff'; draw.rr(ctx, f.x - R, y - R, R * 2, R * 2, 12); ctx.fill();
    ctx.globalAlpha = Math.min(1, f.frozen * 2) * 0.9; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(f.x - R * 0.6, y - R * 0.5); ctx.lineTo(f.x - R * 0.2, y - R * 0.8); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // (the screen was turned, or the window changed width) a locked wave's arena stays centred on the screen
  // (Dec 18: render used to take the new width first, so tick never saw the change and the arena stayed off to one side)
  function turned(g) { W = g.W; if (S && S.locked && S.st.waves[S.wave]) S.cam = S.st.waves[S.wave].at - W / 2; }
  function render(g, ctx) {
    if (!S) return;
    if (W !== g.W) turned(g);
    if (S.phase === 'pick') { drawPick(g, ctx); return; }
    if (S.phase === 'back') { drawBack(g, ctx); return; }
    if (S.phase === 'treasure') { drawTreasure(g, ctx); return; }
    if (S.phase === 'ending') { drawEnding(g, ctx); return; }
    const st = S.st, h = S.hero, t = S.t;
    ctx.save();
    // (shaking is the kit's g.juice.shake now: it jiggles the whole picture and stops in Calm motion)
    Art.background(ctx, st.theme, S.cam, t, W, H, TOP);
    ctx.save(); ctx.translate(-S.cam, 0);
    // where a tap is walking to
    if (h.target) { ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(h.target.x, h.target.y, 16 + Math.sin(t * 8) * 3, 7, 0, 0, 7); ctx.stroke(); }
    // rings: the king's dust ring, and where a puffball will land
    for (const r of S.rings) { const k = r.t / 0.5; ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 10 * (1 - k) + 2; ctx.beginPath(); ctx.ellipse(r.x, r.y, r.max * k, r.max * k * 0.4, 0, 0, 7); ctx.stroke(); }
    for (const f of S.foes) if (f.act === 'rocky' && f.state === 'windup') { ctx.strokeStyle = '#ef476f'; ctx.lineWidth = 4; ctx.setLineDash([10, 7]); ctx.beginPath(); ctx.ellipse(f.x, f.y, stompOf(f), stompOf(f) * 0.4, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    for (const f of S.foes) if (f.act === 'king' && (f.state === 'hop' || f.state === 'windup') && f.landX != null) { ctx.strokeStyle = '#ef476f'; ctx.lineWidth = 5; ctx.setLineDash([12, 8]); ctx.beginPath(); ctx.ellipse(f.landX, f.landY, KING_RING, KING_RING * 0.4, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    for (const b of S.balls) Art.snowLane(ctx, b, W);        // where a snowball is about to roll
    for (const p of S.puffs) { const k = p.t / p.T; ctx.strokeStyle = '#ef476f'; ctx.lineWidth = 4; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.ellipse(p.tx, p.ty, 40 - k * 12, 15 - k * 4, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    // everything standing on the ground, back to front
    const things = [];
    // (game feel: anyone with a squash spring is drawn squashed around their feet: see squash())
    const squashed = (who, x, y, fn) => { const s = G.juice.squash(who); if (!s.a) return fn(); ctx.save(); s.apply(ctx, x, y); fn(); ctx.restore(); };
    for (const j of S.jars) things.push({ y: j.y, d: () => Art.jar(ctx, j.x, j.y, t, j.wob) });
    for (const d of S.drops) if (!(S.pal && S.pal.act === 'carry' && S.pal.item === d)) things.push({ y: d.y, d: () => Art.pickup(ctx, d, t) });
    for (const b of S.balls) things.push({ y: b.y, d: () => Art.snowball(ctx, b, t) });
    for (const f of S.foes) if (f.state !== 'poof') things.push({ y: f.y, d: () => { squashed(f, f.x, f.y, () => Art.foe(ctx, f, t)); if (f.frozen > 0) iceCube(ctx, f, t); } });
    if (S.friend) { const p = S.friend; things.push({ y: p.y, d: () => Art.friend(ctx, p, t) }); }
    things.push({ y: 440, d: () => Art.chest(ctx, st.len - 110, 440, S.chest, t) });
    if (S.pal) { const p = S.pal; things.push({ y: p.y, d: () => {
      ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 17, 6, 0, 0, 7); ctx.fill();
      Arcade.buddy.draw(ctx, p.x, p.y - p.z, 42, { t, face: p.face, happy: p.happy > 0 || S.won, feet: true });
      if (p.act === 'carry' && p.item) Art.pickup(ctx, Object.assign({}, p.item, { x: p.x, y: p.y - p.z + 46, z: 0 }), t);
    } }); }
    things.push({ y: h.y, d: () => {
      const life = h.anim.life;
      if (boosted('haste') && h.moving) for (let i = 0; i < 3; i++) { ctx.strokeStyle = 'rgba(185,251,192,0.8)'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); const yy = h.y - 30 - i * 26 - h.z; ctx.moveTo(h.x - h.face * (34 + i * 6), yy); ctx.lineTo(h.x - h.face * (80 + i * 14 + Math.sin(t * 30 + i) * 8), yy); ctx.stroke(); }
      squashed(h, h.x, h.y, () => Art.hero(ctx, h.def.id, h.x, h.y, t, { tool: heroTool(h), pull: h.charge > 0.15 ? 0.35 + 0.65 * Math.min(1, h.charge / chargeNeed()) : 0, gold: has('goldsword'), face: h.face, pose: h.anim.v, z: h.z, cape: h.cape, hurt: h.hurt > 0, hat: g.looks.hat, blink: life.blink, lookX: life.lookX,
        mood: S.lost ? 'nap' : S.won ? 'cheer' : h.hurt > 0.9 ? 'oops' : h.bonk >= 0 || S.spell ? 'brave' : 'happy' }));
      if (h.bonk >= 0) Art.swoosh(ctx, h.x, h.y - h.z, h.face, h.n === 3 ? 74 : h.def.bolt ? 62 : h.def.range, h.bonk, h.def.id, h.n);
      chargeGlow(ctx, h, t);
      if (boosted('shield')) shieldBubble(ctx, h, t);
      if (S.lost) draw.text(ctx, 'z z z', h.x + 30, h.y - 130 - Math.sin(t * 3) * 6, { size: 24, color: '#bde0fe' });
    } });
    lookFx.draw(ctx);                                        // (the Star Road trail: behind everyone)
    things.sort((a, b) => a.y - b.y).forEach(q => q.d());
    for (const q of S.shards) Art.shard(ctx, q);
    for (const b of S.shots) Art.shot(ctx, b, t);
    for (const b of S.bolts) { draw.star(ctx, b.x, b.y - 52, b.big ? 22 : 13, '#ffd166', 3); draw.circle(ctx, b.x - Math.sign(b.vx) * 18, b.y - 52, 6, '#e0aaff', 0); draw.circle(ctx, b.x - Math.sign(b.vx) * 32, b.y - 52, 4, '#e0aaff', 0); }
    for (const p of S.puffs) { draw.circle(ctx, p.x, p.y - p.z, 13, '#fff3d6', 3.5); draw.circle(ctx, p.x - 4, p.y - p.z - 4, 3, '#ef476f', 0); }
    for (const p of S.poofs) if (p.hit) Art.hitStar(ctx, p.x, p.y, (p.t - 0.25) / 0.25, p.hit); else { const k = p.t / 0.5, r = (p.big ? 90 : 40) * (0.4 + k); ctx.globalAlpha = 1 - k; for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.4; draw.circle(ctx, p.x + Math.cos(a) * r * 0.6, p.y + Math.sin(a) * r * 0.5, r * 0.45, '#fff', 0); } ctx.globalAlpha = 1; }
    for (const q of S.texts) { ctx.globalAlpha = Math.min(1, (1.1 - q.t) * 3); draw.text(ctx, q.text, q.x, q.y - q.t * 34, { size: q.size * Math.min(1, 0.5 + q.t * 5), color: q.color }); ctx.globalAlpha = 1; }
    ctx.restore();
    Art.front(ctx, st.theme, S.cam, t, W, H, TOP);          // the grass right in front of the camera, butterflies, snow...
    if (S.spell) Art.spell(ctx, S.spell.kind, S.spell.level, S.spell.t / 1.6, t, W, H);
    ctx.restore();

    // ---- on top: hearts, potions, score, the boss's bar, GO! ----
    if (g.state === 'play') g.film.hud(ctx);           // (these stay put while the camera leans in)
    g.filmBars(ctx);
    const hk = G.juice.size('hearts'), pk = G.juice.size('potions'), sk = G.juice.size('score');   // (numbers that boing: g.juice.pop)
    const L = g.padSide === 'side' ? 34 : 118, R = g.padSide === 'side' ? W - 24 : W - 110;        // (the corner buttons lie beside the picture then)
    for (let i = 0; i < h.max; i++) Art.heart(ctx, L + i * 34, 32, hk, i < h.hearts);
    for (let i = 0; i < MAX_POTIONS; i++) Art.potion(ctx, L + i * 30, 86, 0.8 * pk, i >= S.potions);
    if (S.boost) draw.meter(ctx, L, 116, 150, 14, S.boost.t / S.boost.max, { shield: '#ffd166', haste: '#6cc04a' }[S.boost.kind]);
    if (S.potions > 0) { const lv = Math.min(3, Math.ceil(S.potions / 2)); for (let i = 0; i < lv; i++) draw.star(ctx, L + MAX_POTIONS * 30 + 14 + i * 24, 76, 10 + Math.sin(t * 6 + i) * 1.5, '#ffd166', 2.5); }
    draw.text(ctx, String(S.score), R, 36, { size: 32 * sk, color: '#ffd166', align: 'right' });
    rainbowRow(ctx, R, t);
    if (S.hitT > 0 && S.hits >= 3 && !S.won) { ctx.globalAlpha = Math.min(1, S.hitT * 2); draw.text(ctx, S.hits + ' hits!', R, 84, { size: (26 + Math.min(14, S.hits)) * G.juice.size('hits'), color: S.hits >= 10 ? '#ff8fab' : '#fff', align: 'right' }); ctx.globalAlpha = 1; }
    const king = S.foes.find(isBoss);
    if (king && king.state !== 'poof') draw.meter(ctx, W / 2 - 170, 96, 340, 22, king.hp / king.max, FOES[king.type].color);
    // which wave: a row of dots (the crown = the boss)
    st.waves.forEach((w, i) => { const x = W / 2 - (st.waves.length - 1) * 15 + i * 30; if (w.boss) draw.star(ctx, x, 30, w.boss === true ? 11 : 8, i < S.wave ? '#06d6a0' : '#ffc93c', 3); else draw.circle(ctx, x, 30, 8, i < S.wave ? '#06d6a0' : i === S.wave && S.locked ? '#ffd166' : '#fff', 3); });
    if (S.story && S.storyT < STORY_T) storyBanner(ctx);
    if (S.intro) introCard(ctx, t);
    if (S.tut && !S.won) teachBubble(ctx, t);
    if (S.go > 0 && !S.locked && !S.won && Math.floor(t * 3) % 2 === 0) {
      draw.text(ctx, 'GO!', W - 150, 200, { size: 44, color: '#06d6a0' });
      ctx.beginPath(); ctx.moveTo(W - 60, 200); ctx.lineTo(W - 96, 174); ctx.lineTo(W - 96, 226); ctx.closePath(); ctx.fillStyle = '#06d6a0'; ctx.fill(); ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = draw.INK; ctx.stroke();
    }
  }

  // ---------------------------------------------------------------
  // Menus
  // ---------------------------------------------------------------
  const BLOB_PIC = { s5: '#06d6a0', s6: '#ff8fab', s7: '#c77dff', s8: '#ff9f1c', s10: '#ff5fa2', s11: '#4cc9f0', s13: '#7bd389', s14: '#8d99ae' };
  function stagePic(st) {
    const T = Art.THEMES[st.theme];
    const foe = st.id === 's4' ? `<circle cx="67" cy="38" r="9" fill="#fbfdff" stroke="#2b2b2b" stroke-width="3"/><circle cx="67" cy="24" r="7" fill="#fbfdff" stroke="#2b2b2b" stroke-width="3"/><path d="M60 21 Q67 10 74 21 Z" fill="#4cc9f0" stroke="#2b2b2b" stroke-width="2.5" stroke-linejoin="round"/><path d="M66 25 L60 27 L66 28 Z" fill="#ff9f43" stroke="#2b2b2b" stroke-width="1.5" stroke-linejoin="round"/>`
      : st.id === 's3' ? `<path d="M52 44 Q50 20 68 20 Q86 20 84 44 Z" fill="#c77dff" stroke="#2b2b2b" stroke-width="3" stroke-linejoin="round"/><path d="M58 22 L57 12 L63 17 L68 10 L73 17 L79 12 L78 22 Z" fill="#ffc93c" stroke="#2b2b2b" stroke-width="2.5" stroke-linejoin="round"/>`
      : st.id === 's2' ? `<rect x="60" y="32" width="14" height="14" rx="5" fill="#fff3d6" stroke="#2b2b2b" stroke-width="3"/><path d="M52 34 Q54 14 67 14 Q80 14 82 34 Q67 28 52 34 Z" fill="#ef476f" stroke="#2b2b2b" stroke-width="3" stroke-linejoin="round"/>`
      // (Dec 17: the new places) the 3 new bosses, and a baddie in the color of that place's sub-boss
      : st.id === 's9' ? `<ellipse cx="68" cy="36" rx="16" ry="12" fill="#b08968" stroke="#2b2b2b" stroke-width="3"/><path d="M58 26 L57 15 L63 20 L68 13 L73 20 L79 15 L78 26 Z" fill="#ffc93c" stroke="#2b2b2b" stroke-width="2.5" stroke-linejoin="round"/>`
      : st.id === 's12' ? `<path d="M52 44 Q48 32 58 30 Q60 20 70 22 Q80 20 82 30 Q90 34 84 44 Z" fill="#fbfdff" stroke="#2b2b2b" stroke-width="3" stroke-linejoin="round"/><path d="M60 24 L59 13 L65 18 L70 11 L75 18 L81 13 L80 24 Z" fill="#ffc93c" stroke="#2b2b2b" stroke-width="2.5" stroke-linejoin="round"/>`
      : st.id === 's15' ? `<path d="M52 46 Q50 26 68 26 Q86 26 84 46 Z" fill="#c77dff" stroke="#2b2b2b" stroke-width="3" stroke-linejoin="round"/><path d="M50 28 L86 28 L74 4 Z" fill="#7b2cbf" stroke="#2b2b2b" stroke-width="3" stroke-linejoin="round"/><circle cx="62" cy="36" r="2.5" fill="#2b2b2b"/><circle cx="74" cy="36" r="2.5" fill="#2b2b2b"/>`
      : `<path d="M54 46 Q52 26 67 26 Q82 26 80 46 Z" fill="${BLOB_PIC[st.id] || '#7bd389'}" stroke="#2b2b2b" stroke-width="3" stroke-linejoin="round"/>`;
    return `<svg viewBox="0 0 96 54"><rect width="96" height="54" rx="8" fill="${T.sky[0]}"/><path d="M0 34 Q24 14 48 34 Q72 20 96 34 V54 H0 Z" fill="${T.far}"/><rect y="40" width="96" height="14" fill="${T.path}"/><path d="M0 40 H96" stroke="#2b2b2b" stroke-width="2.5"/>` +
      `<circle cx="24" cy="26" r="9" fill="#ffd6a5" stroke="#2b2b2b" stroke-width="3"/><rect x="17" y="34" width="14" height="13" rx="5" fill="#4c8dff" stroke="#2b2b2b" stroke-width="3"/>${foe}</svg>`;
  }
  function levels(g) {
    return STAGES.map((st, i) => ({ id: st.id, name: st.name, pic: stagePic(st), locked: i > 0 && !(g.save.levels[STAGES[i - 1].id] || {}).done && !(g.save.levels[st.id] || {}).done }));      // (a place you've won stays open)
  }

  const Sv = (inner) => `<svg viewBox="0 0 80 80">${inner}</svg>`;
  const LINK = 'stroke="#2b2b2b" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
  Arcade.start({
    id: 'quest',
    looks: { kinds: ['hat', 'trail'] },   // (Nov 24, the Star Road: stars unlock hats + trails; see arcade/README.md)
    title: 'Potion Quest',
    littleSpeed: 0.85,
    trophies: [
      { id: 'first', name: 'Brave hero', how: 'Finish a stage' },
      { id: 'six', name: 'Potion pockets', how: 'Carry 6 potions' },
      { id: 'mega', name: 'Mega magic', how: 'Cast the biggest spell' },
      { id: 'sweep', name: 'Clean sweep', how: 'Hit 4 baddies with one spell' },
      { id: 'king', name: 'Bye bye, Blob King', how: 'Poof the Blob King' },
      { id: 'frosty', name: 'Snow way!', how: 'Poof the Frosty King' },
      { id: 'sub', name: 'Big boss bonker', how: 'Poof a Big Boss' },
      { id: 'stomp', name: 'No more stomps', how: 'Poof Chief Thunderstomp' },
      { id: 'cloud', name: 'Clear skies', how: 'Poof the Cloud King' },
      { id: 'grumbo', name: 'Rainbow hero', how: 'Bring back the Rainbow Potion' },
      { id: 'team', name: 'Dream team', how: 'Win a stage with every hero' },
      { id: 'hundred', name: 'Poof! Poof! Poof!', how: 'Poof 100 baddies' },
      { id: 'nobump', name: 'Not a scratch', how: 'Finish a stage without a bump', secret: true },
      { id: 'three', name: 'Three at once', how: 'Bonk 3 baddies with one swing', secret: true },
    ],
    logo: Arcade.logo({
      badge: Arcade.badges.quest,
      title: 'Potion', title2: 'Quest', colors: ['#bdefff', '#c77dff'], bg: '#7b5fd6',
      art: `<path d="M150 70 Q146 30 180 30 Q214 30 210 70 Z" fill="#7bd389" ${LINK}/><circle cx="170" cy="52" r="4" fill="#2b2b2b"/><circle cx="190" cy="52" r="4" fill="#2b2b2b"/>
            <g class="wobble"><path d="M62 40 H78 V60 Q100 72 94 98 Q70 114 46 98 Q40 72 62 60 Z" fill="#4cc9f0" ${LINK}/><rect x="58" y="30" width="24" height="12" rx="4" fill="#c68b59" ${LINK}/><circle cx="60" cy="84" r="6" fill="#fff"/></g>` }),
    film: { y: 250 }, // (the film look at the start + the end: g.filmBars in shared.js)
    view: { w: 760, h: H, flex: true, maxW: 960 },        // (a narrower screen shows a bit less of the place, not smaller heroes)
    padsClear: true,                     // no button on top of the game (Dec 16, Keith)
    background: '#3b2a7a',
    // (Dec 4, Keith's "new, catchier tunes": a brassy "bonk-bonk, HUP... HEY!" hero hook that climbs each time, then a marching chorus)
    music: { tempo: 126, root: 57, scale: 'dorian', prog: [[1, 7, 4, 1], [4, 1, 7, 5], [6, 7, 4, 5]], drums: 'march', bass: 'octaves', lead: 'brass', harmony: 'flute', pad: true, arp: true, seed: 1801,
      tune: { A: '1/2 1 5/4 8/6 r/2 | 2/2 2 4/4 9/6 r/2 | 4/2 4 6/4 11/6 r/2 | 10/4 8/2 5 8/8',
              B: '11/4 8 11/2 13 11/4 | 12/4 8 12/2 13 12/4 | 11/4 9 11/2 13 11/4 | 12/6 r/2 9/8',
              C: '6/8 8/8 | 7/8 9/8 | 6/4 8/4 6/4 4/4 | 5/8 9/8' } },
    // (Dec 4: a storybook "once up-on a TIME" flute hook that rises and answers, then a chorus that floats up over the choir)
    menuMusic: { tempo: 96, root: 57, scale: 'dorian', prog: [[1, 4, 7, 1], [4, 7, 1, 5], [6, 4, 7, 5]], drums: 'soft', bass: 'whole', lead: 'flute', harmony: 'bell', pad: 'choir', arp: true, arpSound: 'marimba', seed: 1802,
      tune: { A: '5/2 6 8/4 12/8 | 4/2 6 8/4 11/8 | 4/2 5 7/4 11/8 | 10/4 8 5/8',
              B: '8/6 11/2 13/8 | 7/6 9/2 11/8 | 8/6 10/2 12/8 | 12/4 9 9/2 7 5/4',
              C: '6/8 8/8 | 4/8 6/8 | 7/8 4/8 | 5/8 7/8' } },
    levelsTitle: 'Pick a place',
    // gentle: the Meadow is Easy, the Woods, the Castle and Frosty Peak are Normal (little kids always get Easy)
    levelDifficulty: (lv) => (lv.id === 's1' ? 'easy' : 'normal'),
    howTo: [
      { pic: Sv(`<circle cx="40" cy="30" r="14" fill="#ffd6a5" ${LINK}/><rect x="28" y="42" width="24" height="24" rx="8" fill="#4c8dff" ${LINK}/><path d="M58 54 H74 M66 46 L74 54 L66 62" fill="none" stroke="#06d6a0" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`), text: 'Walk: up, down, left, right', keys: 'Arrow keys' },
      { pic: Sv(`<ellipse cx="40" cy="70" rx="20" ry="5" fill="#2b2b2b" opacity="0.3"/><circle cx="40" cy="18" r="12" fill="#ffd6a5" ${LINK}/><rect x="29" y="29" width="22" height="20" rx="8" fill="#4c8dff" ${LINK}/><path d="M14 60 V34 M6 43 L14 34 L22 43" fill="none" stroke="#06d6a0" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`), text: 'Jump! (then attack = kick)', keys: 'C' },
      { pic: Sv(`<path d="M40 8 L47 28 L68 20 L56 38 L74 48 L53 51 L55 72 L40 57 L25 72 L27 51 L6 48 L24 38 L12 20 L33 28 Z" fill="#ffd166" ${LINK}/>`), text: 'Attack! 3 taps = a big one', keys: 'Space' },
      { pic: Sv(`<path d="M32 12 H48 V28 Q68 38 62 60 Q40 74 18 60 Q12 38 32 28 Z" fill="#4cc9f0" ${LINK}/><circle cx="30" cy="50" r="5" fill="#fff"/>`), text: 'Potions = big magic!', keys: 'X' },
      { pic: Sv(`<path d="M40 66 C6 42 18 14 40 30 C62 14 74 42 40 66 Z" fill="#ef476f" ${LINK}/>`), text: 'Apples give hearts back' },
    ],
    buttons: {
      // (Dec 16, Keith: "need up down left right controls, also jump, magic, attack buttons")
      left: [{ id: 'ArrowLeft', icon: icons.left, label: 'Left' }, { id: 'ArrowRight', icon: icons.right, label: 'Right' }, { id: 'ArrowUp', icon: icons.up, label: 'Up' }, { id: 'ArrowDown', icon: icons.down, label: 'Down' }],
      right: [{ id: 'KeyX', icon: Art.POTION_SVG, label: 'Magic' }, { id: 'KeyC', icon: icons.jump, label: 'Jump', color: '#06d6a0' }, { id: 'Space', icon: Art.BONK_SVG, label: 'Attack', color: '#ff8c42', main: true }],
      layout: { left: 'cross', right: 'fan' },
    },
    // One thumb (Nov 23, plan point 4 part 3): only the big Bonk button; the hero walks by himself and
    // the magic goes off by itself (controls()).
    oneThumb: {
      buttons: { right: [{ id: 'Space', icon: Art.BONK_SVG, label: 'Attack', color: '#ff8c42', main: true }] },
      howTo: [
        { pic: Sv(`<circle cx="40" cy="30" r="14" fill="#ffd6a5" ${LINK}/><rect x="28" y="42" width="24" height="24" rx="8" fill="#4c8dff" ${LINK}/><path d="M58 54 H74 M66 46 L74 54 L66 62" fill="none" stroke="#06d6a0" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`), text: 'Your hero walks by himself!' },
        { pic: Sv(`<path d="M40 8 L47 28 L68 20 L56 38 L74 48 L53 51 L55 72 L40 57 L25 72 L27 51 L6 48 L24 38 L12 20 L33 28 Z" fill="#ffd166" ${LINK}/>`), text: 'Tap to bonk the grumpy blobs!' },
        { pic: Sv(`<path d="M32 12 H48 V28 Q68 38 62 60 Q40 74 18 60 Q12 38 32 28 Z" fill="#4cc9f0" ${LINK}/><circle cx="30" cy="50" r="5" fill="#fff"/>`), text: 'Potions do magic by themselves' },
      ],
    },
    controlsCard: () => S.phase === 'play',
    // "Show me" (Nov 24, plan point 6 part 3): the left finger walks on the ground, the right thumb bonks
    // (and casts the magic once); demoThink above. The demo skips "Pick your hero".
    showMe: {
      secs: 9,
      keys: (g) => g.oneThumb ? ['Space'] : ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight', 'KeyC', 'KeyX', 'Space'],
      think: (g, hand, t) => demoThink(g, hand, t),
    },
    canvasMenus: true,                   // the menus are drawn by Phaser + Rex UI (Nov 20)
    levels,
    setup,
    update,
    draw: render,
  });
})();
