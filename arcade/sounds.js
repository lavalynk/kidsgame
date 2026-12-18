// The arcade's sound effects as ZzFX recipes (Dec 14, 2026, 20-point plan #17: "nicer sound effects").
//
// Games call Arcade.sfx('coin'). The kit (arcade/shared.js, "Sound effects made with ZzFX") looks the name up
//   1. in the game's own set:  ArcadeSounds.games[<game id>].coin
//   2. else in the kit's set:  ArcadeSounds.kit.coin
//   3. else it plays the old ("classic") sound.
// A game's own named sounds (Dec 16, part 3: "more" below) bring their classic version along: ArcadeSounds.classic[<game id>].
// A grown-up can switch back to the classic sounds in the Parent corner (This device -> Sound effects).
//
// A recipe is a LIST of layers played together. A layer is either the 21 ZzFX numbers, or
// { z: [the numbers], at: seconds later, pan: -1 (left) .. 1 (right) }.
// The ZzFX numbers, in order (an empty spot = ZzFX's default):
//    0 volume  1 randomness (a tiny pitch wobble each time)  2 frequency (Hz)
//    3 attack  4 sustain  5 release (seconds: how fast it starts, how long it holds, how long it fades)
//    6 shape (0 sine, 1 triangle, 2 saw, 3 tan, 4 noise, 5 square)  7 shape curve (1 = plain; 2 = rounder/brighter)
//    8 slide (Hz per second / 500: + goes up, - goes down)  9 delta slide (the slide speeds up)
//   10 pitch jump (Hz) 11 pitch jump time (s)  12 repeat time (s: starts the pitch over, a "boing-oing-oing")
//   13 noise (rough edges)  14 modulation  15 bit crush (old-computer crunch)  16 delay (an echo, s)
//   17 sustain volume  18 decay (s)  19 tremolo (0..1, needs a repeat time)  20 filter (- = only lows under 2 x that Hz,
//                                                                                     + = only highs over 2 x that Hz)
// Design rules (ages 3-10): round and friendly (mostly sine + triangle, square only with a filter), short, no harsh
// fizz, nothing scary. A "wrong" sound is a soft cartoon boop, never a buzzer. Loudness matches the classic sounds
// (tools/listen_sfx.py prints both side by side and makes mp3s; tests/test_sfx.py checks).
//
// Musical notes used below (Hz): C4 262  E4 330  G4 392  C5 523  D5 587  E5 659  G5 784  A5 880  B5 988
//   C6 1047  D6 1175  E6 1319  G6 1568  A6 1760  C7 2093  E7 2637  G7 3136
(function () {
  'use strict';
  // a few notes played one after another: notes(list, gap, layer maker)
  const notes = (list, gap, make) => list.map((f, i) => ({ z: make(f, i), at: i * gap }));
  // little shiny ping on top of a sound (high sine, quiet)
  const ping = (f, at, vol, pan) => ({ z: [vol || 0.12, 0.02, f, 0, 0.01, 0.25], at: at || 0, pan: pan || 0 });
  // Building blocks for the games' sets (Dec 15), so a recipe reads like what you hear:
  // air = a soft rush of noise (wind, sand, snow, water); trem = it flutters that many seconds apart
  const air = (vol, f, attack, sustain, release, slide, filter, trem) =>
    [vol, 0.1, f, attack, sustain, release, 4, 1, slide || 0, 0, 0, 0, trem || 0, 0, 0, 0, 0, 1, 0, trem ? 0.5 : 0, filter];
  // knock = something hollow or wooden (a bowling pin, a log, the golf cup)
  const knock = (vol, f, release, pan) => ({ z: [vol, 0.04, f, 0, 0.004, release, 1, 1, -f / 400], pan: pan || 0 });
  // tine = thin metal or glass (a rim, a plate, an icicle): a pure tone that rings
  const tine = (vol, f, release, at) => ({ z: [vol, 0.02, f, 0, 0.005, release, 0], at: at || 0 });
  // the same layer, but that many seconds later
  const later = (L, at) => (Array.isArray(L) ? { z: L, at } : Object.assign({}, L, { at: (L.at || 0) + at }));
  // real = play these layers on a real instrument from the music (Dec 17: 'glock', 'marimba', 'xylo', 'vibes', 'harp';
  // arcade/band.js): same pitch, volume and timing; the ZzFX numbers stay as the stand-in until the recordings load
  const real = (inst, ring) => (L) => {
    const o = Array.isArray(L) ? { z: L } : Object.assign({}, L);
    return Object.assign(o, { band: inst, f: o.z[2], vol: o.z[0], ring: ring || 0.5 });
  };
  // drops = n little water drops after a splash
  const drops = (n, at, gap) => Array.from({ length: n }, (_, i) => ({ z: [0.18, 0.25, 800 + ((i * 370) % 900), 0, 0, 0.05, 0, 1, 24], at: at + i * gap, pan: i % 2 ? 0.4 : -0.4 }));

  const kit = {
    // ---- menus ----
    click:  [[0.9, 0.02, 880, 0, 0.008, 0.05, 1, 1, 0, 0, 440, 0.012], [0.15, 0, 2637, 0, 0, 0.03]],          // a wooden "tock"
    tick:   [[0.35, 0.02, 1760, 0, 0, 0.025, 1]],
    select: [[0.7, 0.02, 659, 0, 0.03, 0.08, 1, 1, 0, 0, 329, 0.045]],                                       // E5 -> B5, up
    back:   [[0.7, 0.02, 659, 0, 0.03, 0.08, 1, 1, 0, 0, -220, 0.045]],                                      // E5 -> A4, down
    beep:   [[0.45, 0.01, 880, 0.005, 0.07, 0.05, 5, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -1600]],           // soft square, filtered
    go:     [[0.35, 0, 784, 0.01, 0.25, 0.3, 5, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -1500], [0.3, 0, 988, 0.01, 0.25, 0.3, 5, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -1500],
             [0.3, 0, 1175, 0.01, 0.25, 0.3, 5, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -1500], [0.9, 0, 392, 0.01, 0.25, 0.25, 1]],   // a bright G chord
    // ---- moving ----
    jump:   [[0.9, 0.05, 260, 0.01, 0.05, 0.15, 0, 1, 4.5, 0, 0, 0, 0, 0, 0, 0, 0, 0.8], [0.35, 0.05, 520, 0.01, 0.04, 0.12, 1, 1, 9]],
    land:   [[1.4, 0.05, 130, 0, 0.02, 0.09, 0, 1, -1.2], [0.35, 0.1, 400, 0, 0, 0.06, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -700]],
    step:   [[0.25, 0.15, 500, 0, 0, 0.03, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -900]],
    spring: [[0.9, 0.05, 200, 0.005, 0.22, 0.18, 1, 1, 8, 0, 0, 0, 0.06], [0.2, 0.05, 400, 0.005, 0.2, 0.15, 0, 1, 16, 0, 0, 0, 0.06]],   // boing-oing-oing
    swish:  [[0.6, 0.1, 400, 0.06, 0.04, 0.18, 4, 1, 7, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -1800]],              // air going up
    whoosh: [[0.6, 0.1, 1600, 0.05, 0.05, 0.22, 4, 1, -5, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -1600]],             // air going down
    boost:  [[0.5, 0.05, 180, 0.04, 0.2, 0.25, 2, 1, 4, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -800], [0.3, 0.1, 300, 0.05, 0.2, 0.25, 4, 1, 8, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -600]],
    // ---- collecting ----
    coin:   [[0.8, 0.02, 1047, 0, 0.05, 0.25, 1, 1.8, 0, 0, 522, 0.06], ping(3136, 0.06, 0.08)],               // C6 -> G6, the classic pick-up
    star:   notes([1047, 1319, 1568, 2093, 2637], 0.045, (f) => [0.55, 0, f, 0, 0.02, 0.22, 1]).map(real('glock', 0.55))       // a glockenspiel run
             .concat([ping(3136, 0.16, 0.08, 0.4), ping(2637, 0.22, 0.06, -0.4)]),
    sparkle: notes([1568, 2093, 2637], 0.035, (f, i) => [0.35, 0, f, 0, 0.01, 0.18 + i * 0.03, 0]).map(real('glock', 0.45)).concat([{ z: [0.12, 0, 3136, 0.02, 0.05, 0.25, 0, 1, 0, 0, 0, 0, 0.04, 0, 0, 0, 0, 1, 0, 0.6], at: 0.1, pan: 0.3 }]),
    power:  notes([523, 659, 784, 1047, 1319, 1568], 0.04, (f) => [0.35, 0, f, 0, 0.02, 0.1, 5, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -1800])
             .concat([{ z: [0.4, 0, 2093, 0.01, 0.15, 0.3, 1, 1, 0, 0, 0, 0, 0.05, 0, 0, 0, 0, 1, 0, 0.3], at: 0.24 }]),
    unlock: notes([659, 784, 988, 1319, 1568], 0.07, (f) => [0.55, 0, f, 0, 0.03, 0.25, 1]).map(real('marimba', 0.5))       // up the marimba, then bells
             .concat(notes([2093, 2349, 2637, 3136], 0.04, (f) => [0.1, 0, f, 0, 0, 0.2]).map(real('glock', 0.4)).map((L, i) => Object.assign(L, { at: L.at + 0.3, pan: i % 2 ? 0.5 : -0.5 }))),
    // ---- bumps ----
    pop:    [[0.9, 0.05, 400, 0, 0.01, 0.06, 0, 1, 30], [0.25, 0.1, 2400, 0, 0, 0.02, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1500]],   // a bubble "blip"
    hit:    [[0.8, 0.05, 220, 0, 0.03, 0.12, 1, 1, -5], [0.6, 0.1, 700, 0, 0, 0.07, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -800]],
    hurt:   [[0.6, 0.02, 523, 0, 0.08, 0.14, 1, 1, -1.2, 0, -131, 0.1]],                                    // C5 -> G4, "oh-oh"
    bonk:   [[1.1, 0.05, 220, 0, 0.05, 0.18, 1, 1, -1.5, 0, 0, 0, 0.035], [0.3, 0.1, 900, 0, 0, 0.04, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -600]],  // a soft cartoon bwomp
    thud:   [[1.6, 0.05, 90, 0, 0.02, 0.13, 0, 1, -0.7], [0.4, 0.1, 300, 0, 0, 0.07, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -300]],
    clang:  [[0.5, 0.02, 1240, 0, 0.01, 0.3, 0], [0.25, 0.02, 1860, 0, 0, 0.2, 0], [0.12, 0.02, 2950, 0, 0, 0.12, 0], [0.2, 0.1, 3000, 0, 0, 0.025, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1600]],
    plink:  [[0.55, 0.2, 800, 0, 0, 0.08, 1, 1, -3]],                                                       // randomness 0.2 = never the same twice
    poof:   [[0.7, 0.1, 1200, 0.01, 0.05, 0.2, 4, 1, -3, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -800], [0.35, 0.05, 600, 0, 0.02, 0.1, 0, 1, 7], ping(1600, 0.08, 0.08)],
    crash:  [[0.8, 0.1, 500, 0.01, 0.1, 0.5, 4, 1, -0.6, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -350], [1.3, 0.05, 110, 0, 0.05, 0.35, 0, 1, -0.4], [0.3, 0.05, 150, 0, 0.05, 0.3, 2, 1, -0.4, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -400]],
    shoot:  [[0.5, 0.05, 1000, 0, 0.02, 0.09, 1, 1, -13]],                                                  // a little "pew"
    zap:    [[0.4, 0.05, 1400, 0, 0.02, 0.12, 2, 1, -18, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -1500]],
    splash: [[1, 0.1, 1000, 0, 0.05, 0.45, 4, 1, -1.2, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -900], [0.6, 0.05, 380, 0, 0.02, 0.2, 0, 1, -1.5]]
             .concat([0, 1, 2, 3, 4].map((i) => ({ z: [0.18, 0.3, 900 + i * 280, 0, 0, 0.05, 0, 1, 30], at: 0.08 + i * 0.05, pan: (i % 2 ? 0.4 : -0.4) }))),
    // ---- endings ----
    win:    [].concat(...[[523, 659, 784], [587, 740, 880], [659, 831, 988], [784, 988, 1175, 1568]].map((ch, i) =>
               ch.map((f) => ({ z: [0.22, 0, f, 0.005, i === 3 ? 0.5 : 0.08, i === 3 ? 0.4 : 0.06, 5, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -1700], at: i * 0.13 }))
               .concat([{ z: [0.8, 0, [262, 294, 330, 392][i], 0.005, i === 3 ? 0.5 : 0.08, i === 3 ? 0.4 : 0.06, 1], at: i * 0.13 }])))
               // (Dec 17) a real harp sweeps up under it and lands on the last chord, like a fairy-tale "ta-da"
               .concat(notes([392, 440, 494, 587, 659, 784, 880, 988, 1175, 1319, 1568], 0.035, (f) => [0.18, 0, f, 0, 0.01, 0.25, 0]).map(real('harp', 0.9))),
    aww:    [[0.5, 0, 392, 0.02, 0.2, 0.1, 1, 1, -0.1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -600], { z: [0.5, 0, 370, 0.02, 0.2, 0.1, 1, 1, -0.1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -600], at: 0.3 },
             { z: [0.5, 0, 349, 0.02, 0.35, 0.45, 1, 1, -0.25, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -600], at: 0.6 }],     // a sad little trombone, but soft
    // (Dec 18, launch build) the end of a round that wasn't a win: "Nice try!" gets a happy cue too, never a sad one (ages 3-5).
    // Three warm notes going up (G4, C5, E5) and a little sparkle: "you can do it!", smaller and calmer than the win fanfare.
    nicetry: notes([392, 523, 659], 0.14, (f, i) => [0.5, 0, f, 0.005, i === 2 ? 0.12 : 0.05, i === 2 ? 0.3 : 0.16, 1])
               .concat([ping(1047, 0.3, 0.12, 0.3), ping(1319, 0.36, 0.08, -0.3)]),
  };

  // ---- each game's own set (only the sounds that should feel different in that game) ----
  const games = {
    // Space Defender: soft space lasers, glassy pings, enemies poof into sparkles with a "bloop"
    space: {
      shoot:  [[0.4, 0.05, 1400, 0, 0.015, 0.08, 0, 1, -16], [0.12, 0.05, 2800, 0, 0, 0.05, 0, 1, -32]],
      zap:    [[0.35, 0.05, 900, 0, 0.04, 0.12, 2, 1, -6, 0, 0, 0, 0.02, 0, 0, 0, 0, 1, 0, 0, -1400]],
      pop:    [[0.8, 0.05, 300, 0, 0.02, 0.1, 0, 1, 18], ping(2093, 0.05, 0.1, 0.3), ping(2637, 0.09, 0.08, -0.3)],
      coin:   [[0.6, 0.02, 1568, 0, 0.03, 0.3, 0, 1, 0, 0, 525, 0.05], ping(4186, 0.05, 0.05)],
      power:  notes([392, 523, 659, 784, 1047, 1319], 0.045, (f) => [0.32, 0, f, 0, 0.02, 0.12, 5, 1, 0, 0, 0, 0, 0, 0, 0, 0.1, 0, 1, 0, 0, -1600])
               .concat([{ z: [0.35, 0, 1568, 0.02, 0.2, 0.3, 1, 1, 0, 0, 0, 0, 0.04, 0, 0, 0, 0, 1, 0, 0, 0.4], at: 0.27 }]),
      bonk:   [[0.9, 0.03, 330, 0, 0.04, 0.2, 0, 1, -2], [0.25, 0.03, 495, 0, 0.02, 0.18, 0, 1, -3]],   // the shield "bwong"
      whoosh: [[0.5, 0.1, 1200, 0.08, 0.05, 0.25, 4, 1, -3, 0, 0, 0, 0, 0, 0, 0, 0.05, 1, 0, 0, -1200]],
    },
    // Jungle Jump: a springy cartoon jump, marimba goodies, leafy wind
    jungle: {
      jump:   [[0.9, 0.05, 220, 0.01, 0.04, 0.16, 0, 1, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0.8], [0.3, 0.05, 440, 0.01, 0.03, 0.12, 1, 1, 10]],
      coin:   [[0.9, 0.02, 784, 0, 0, 0.18, 0, 1], { z: [0.8, 0.02, 1175, 0, 0, 0.25, 0], at: 0.07 }, { z: [0.2, 0.02, 3528, 0, 0, 0.08, 0], at: 0.07 }],   // marimba G5 -> D6
      whoosh: [[0.5, 0.1, 700, 0.08, 0.06, 0.25, 4, 1, -1.5, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -1000]],
      thud:   [[1.4, 0.05, 110, 0, 0.02, 0.12, 0, 1, -0.6], { z: [0.4, 0.05, 220, 0, 0, 0.08, 1, 1, -1], at: 0.01 }],    // woody
      spring: [[0.9, 0.05, 160, 0.005, 0.25, 0.2, 1, 1, 7, 0, 0, 0, 0.07], [0.15, 0.05, 320, 0.005, 0.2, 0.2, 0, 1, 14, 0, 0, 0, 0.07]],
      hurt:   [[0.6, 0.02, 440, 0, 0.06, 0.14, 1, 1, -1.5, 0, -110, 0.09]],
    },
    // Mini RC Racers: a little motor that revs up, rubbery bumpers, bright arcade pick-ups
    rc: {
      boost:  [[0.45, 0.05, 120, 0.03, 0.25, 0.25, 2, 1, 2.5, 0, 0, 0, 0.04, 0, 0, 0, 0, 1, 0, 0.4, -800], [0.25, 0.1, 400, 0.05, 0.2, 0.3, 4, 1, 6, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -600]],
      bonk:   [[1, 0.05, 180, 0, 0.04, 0.16, 1, 1, 1.5, 0, 0, 0, 0.04], [0.25, 0.1, 700, 0, 0, 0.04, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -600]],   // boing off a bumper
      coin:   [[0.6, 0.02, 1319, 0, 0.04, 0.2, 5, 1, 0, 0, 660, 0.05, 0, 0, 0, 0, 0, 1, 0, 0, -2500], ping(3951, 0.05, 0.06)],
      pop:    [[0.9, 0.05, 350, 0, 0.01, 0.07, 0, 1, 26], [0.25, 0.1, 2400, 0, 0, 0.02, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1500]],
      go:     [[0.35, 0, 523, 0.01, 0.25, 0.3, 5, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -1500], [0.3, 0, 659, 0.01, 0.25, 0.3, 5, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -1500],
               [0.3, 0, 784, 0.01, 0.25, 0.3, 5, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -1500], [0.3, 0, 1047, 0.01, 0.25, 0.3, 5, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -1500],
               [0.9, 0, 262, 0.01, 0.25, 0.25, 1]],
    },
    // Bubble School: real bubbles, and a wrong answer is only a soft "boop"
    abc: {
      pop:    [[1, 0.08, 500, 0, 0.005, 0.05, 0, 1, 40], [0.3, 0.1, 2800, 0, 0, 0.015, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1800]],
      bonk:   [[0.7, 0.02, 330, 0.01, 0.06, 0.14, 0, 1, -1]],
      plink:  [[0.5, 0.25, 1047, 0, 0, 0.12, 0, 1, -2]],
      coin:   [[0.7, 0.02, 1047, 0, 0, 0.2, 0], { z: [0.6, 0.02, 1568, 0, 0, 0.3, 0], at: 0.06 }],
    },
    // ---- part 2 (Dec 15): the other arcade games ----
    // Turbo Bike: a puttering little motor, rubber tires, dirt
    bike: {
      boost:  [[0.45, 0.05, 85, 0.02, 0.3, 0.22, 2, 1, 3, 0, 0, 0, 0.05, 0, 0, 0, 0, 1, 0, 0.35, -900], air(0.22, 350, 0.08, 0.2, 0.28, 5, -700)],       // vrrrOOM
      whoosh: [[0.35, 0.05, 130, 0.02, 0.12, 0.16, 2, 1, 5, 0, 0, 0, 0.045, 0, 0, 0, 0, 1, 0, 0.3, -900], air(0.5, 1300, 0.05, 0.05, 0.2, -4, -1400)],   // a quick twist of the gas
      spring: [[0.9, 0.05, 170, 0.005, 0.16, 0.2, 1, 1, 9, 0, 0, 0, 0.075], [0.2, 0.05, 340, 0.005, 0.14, 0.18, 0, 1, 17, 0, 0, 0, 0.075]],              // the jelly pad's "boi-oing"
      land:   [[1.3, 0.05, 120, 0, 0.03, 0.12, 0, 1, -1], air(0.35, 350, 0, 0.02, 0.1, 0, -500)],                                                      // tires on dirt
      crash:  [air(0.7, 420, 0.01, 0.12, 0.45, -0.5, -330), knock(1, 190, 0.14), later(knock(0.8, 150, 0.14), 0.13), later(knock(0.6, 170, 0.12), 0.25)],   // skid, clonk, clonk, clonk
      coin:   [[0.75, 0.02, 988, 0, 0.06, 0.25, 1, 1.8, 0, 0, 331, 0.07], ping(2637, 0.07, 0.08)],                                                   // B5 -> E6
      bonk:   [[1, 0.05, 200, 0, 0.05, 0.16, 1, 1, 1.2, 0, 0, 0, 0.045], air(0.2, 600, 0, 0, 0.05, 0, -600)],                                          // a wobbly tire
      hit:    [[1, 0.05, 150, 0, 0.03, 0.12, 1, 1, -2], air(0.5, 450, 0, 0.01, 0.1, 0, -600)],
    },
    // Hoop Heroes: the net, the iron rim, the backboard, a rubber ball
    hoops: {
      swish:  [air(0.5, 900, 0.015, 0.03, 0.12, 5, -1700), later(air(0.3, 1300, 0.01, 0.02, 0.12, -3, -1500), 0.09)],                                    // through the net: "fwi-ish"
      clang:  [tine(0.5, 610, 0.32), tine(0.3, 987, 0.24), tine(0.18, 1660, 0.16), tine(0.1, 2480, 0.1), knock(0.5, 240, 0.05)],                        // the rim: "dunng"
      thud:   [[1.5, 0.06, 130, 0, 0.015, 0.12, 0, 1, -1.1], [0.35, 0.06, 420, 0, 0, 0.06, 0, 1, -5]],                                               // off the backboard: "bomp"
      plink:  [[0.7, 0.2, 320, 0, 0, 0.09, 0, 1, -3], [0.2, 0.2, 900, 0, 0, 0.03, 1]],                                                              // a rubber ball bouncing
      coin:   [[0.55, 0.01, 1175, 0, 0.05, 0.3, 1], { z: [0.55, 0.01, 1568, 0, 0.05, 0.35, 1], at: 0.07 }, ping(3136, 0.08, 0.07)],                     // the scoreboard's bell
      whoosh: [air(0.5, 700, 0.05, 0.03, 0.16, 4, -1200)],                                                                                        // a ball thrown up
    },
    // Putt-Putt Park: the putter's "tock", the ball rattling into the cup, pinball bumpers
    golf: {
      hit:    [[0.7, 0.04, 820, 0.001, 0.004, 0.06, 0, 1, -2], [0.8, 0.04, 410, 0.001, 0.004, 0.07, 1, 1, -1.5]],
      coin:   [knock(0.9, 620, 0.07), later(knock(0.7, 520, 0.06), 0.09), later(knock(0.5, 560, 0.05), 0.155), later(knock(0.35, 540, 0.05), 0.2), ping(2093, 0.22, 0.12)],   // clunk, rattle-rattle
      spring: [[0.8, 0.05, 330, 0.002, 0.1, 0.18, 1, 1, 7, 0, 0, 0, 0.05], tine(0.15, 1320, 0.15)],                                                 // bumper: "boing-ding"
      splash: [[1, 0.08, 260, 0, 0.02, 0.14, 0, 1, 6], air(0.7, 800, 0.02, 0.04, 0.36, -1, -800)].concat(drops(4, 0.12, 0.05)),                          // ploop!
      swish:  [air(0.5, 500, 0.02, 0.08, 0.16, 1, -900)],                                                                                         // soft sand / snow
      whoosh: [[0.6, 0.02, 700, 0.03, 0.2, 0.2, 0, 1, -2.4, 0, 0, 0, 0, 0, 0, 0, 0.05, 1], air(0.3, 500, 0.05, 0.15, 0.25, -1, -800)],                   // down the pipe, like a slide whistle
      pop:    [[0.9, 0.05, 330, 0, 0.01, 0.07, 0, 1, 24], tine(0.1, 1980, 0.08)],
    },
    // Bullseye Adventure: the arrow in the air, bells for a hit, balloons
    archery: {
      whoosh: [air(0.5, 1300, 0.02, 0.04, 0.2, -4, -1400), [0.25, 0.04, 392, 0, 0, 0.14, 1, 1, -1]],                                                     // the arrow flies off (the game plays the string's twang itself)
      coin:   [[0.5, 0.01, 1047, 0, 0.01, 0.28, 0], { z: [0.35, 0.01, 1568, 0, 0.01, 0.28, 0], at: 0.06 }],                                              // ding! on top of the game's own "thunk"
      star:   notes([1047, 1319, 1568, 2093], 0.055, (f) => [0.5, 0, f, 0, 0.01, 0.3, 0]),                                                            // bullseye: a run of bells
      pop:    [[1, 0.08, 620, 0, 0.004, 0.045, 0, 1, -18], air(0.5, 900, 0, 0.008, 0.05, 0, -1300)],                                                   // a balloon: "pap!"
      spring: [[0.8, 0.05, 240, 0.005, 0.1, 0.16, 1, 1, 10, 0, 0, 0, 0.05], knock(0.4, 500, 0.04)],                                                     // a target pops up on its post
      power:  notes([523, 784, 1047, 1319, 1568], 0.05, (f) => [0.45, 0, f, 0, 0.01, 0.25, 1]).concat([ping(3136, 0.25, 0.08)]),                           // the golden arrow: a harp
    },
    // Treasure Trail: an explorer in the leaves, creaky vines, a bag of gold
    trail: {
      jump:   [[0.85, 0.05, 240, 0.01, 0.04, 0.14, 1, 1, 5], [0.3, 0.05, 480, 0.01, 0.03, 0.1, 0, 1, 10]],
      land:   [[1.2, 0.05, 110, 0, 0.02, 0.08, 0, 1, -1], air(0.3, 600, 0, 0.01, 0.05, 0, -700), later(air(0.15, 700, 0, 0.005, 0.04, 0, -800), 0.05)],     // boots on dry leaves
      swish:  [air(0.5, 450, 0.06, 0.05, 0.2, 4, -1200), [0.2, 0.05, 210, 0.03, 0.08, 0.12, 2, 1, 1.5, 0, 0, 0, 0.03, 0, 0, 0, 0, 1, 0, 0.4, -700]],        // swing on a vine (with a creak)
      coin:   notes([1568, 1976, 2349], 0.05, (f) => [0.4, 0.03, f, 0, 0, 0.16, 1]).concat([tine(0.12, 3322, 0.15, 0.1), tine(0.1, 3951, 0.12, 0.16)]),       // a jingling bag of gold
      spring: [[1, 0.04, 120, 0.005, 0.26, 0.2, 0, 1, 6, 0, 0, 0, 0.085], [0.3, 0.04, 240, 0.005, 0.22, 0.2, 1, 1, 12, 0, 0, 0, 0.085]],                  // a big squashy mushroom
      hurt:   [[0.6, 0.02, 440, 0, 0.07, 0.14, 1, 1, -1, 0, -110, 0.1]],
      splash: [[0.9, 0.08, 200, 0, 0.03, 0.18, 0, 1, 5], air(0.9, 700, 0.01, 0.06, 0.4, -0.8, -750)].concat(drops(5, 0.1, 0.06)),
      whoosh: [air(0.5, 600, 0.06, 0.05, 0.22, -1.4, -900)],
      bonk:   [knock(1, 260, 0.1), [0.5, 0.05, 180, 0, 0.03, 0.14, 1, 1, -1, 0, 0, 0, 0.04]],                                                            // a hollow log
    },
    // Potion Quest: a cushiony bonk stick, magic that twinkles, clay jars
    quest: {
      swish:  [air(0.55, 900, 0.02, 0.03, 0.12, 6, -1600)],
      hit:    [[1, 0.06, 260, 0, 0.02, 0.1, 0, 1, -4], air(0.35, 600, 0, 0.005, 0.06, 0, -800), [0.2, 0.06, 1040, 0, 0, 0.05, 0, 1, 8]],                    // a pillow "pomf"
      clang:  [tine(0.5, 1480, 0.22), tine(0.3, 2217, 0.16), knock(0.4, 500, 0.04)],                                                            // tink! off a shell
      coin:   [[0.6, 0.02, 880, 0, 0.02, 0.22, 0], { z: [0.6, 0.02, 1319, 0, 0.02, 0.3, 0], at: 0.06 }, ping(2637, 0.1, 0.1, 0.3)],
      crash:  [air(0.7, 420, 0.005, 0.04, 0.25, -0.6, -290), knock(1, 210, 0.12)].concat([820, 1130, 960, 1290].map((f, i) => tine(0.16, f, 0.07, 0.05 + i * 0.055))),   // a clay jar: bits tinkle down
      shoot:  [[0.5, 0.06, 480, 0, 0.02, 0.1, 0, 1, 6], air(0.35, 900, 0.005, 0.02, 0.08, 3, -1200)],                                                   // "fwip"
      zap:    notes([1319, 1760, 2349], 0.028, (f) => [0.4, 0.03, f, 0, 0.005, 0.09, 1, 1, -4]),                                                      // the wizard's twinkly spark
      power:  notes([392, 494, 587, 784, 988, 1175, 1568], 0.04, (f) => [0.4, 0, f, 0, 0.02, 0.24, 1]).concat([ping(2349, 0.28, 0.12, -0.4), ping(3136, 0.34, 0.1, 0.4)]),   // a spell: a harp sweeping up
      jump:   [[0.9, 0.06, 180, 0.005, 0.05, 0.13, 0, 1, 7], [0.2, 0.06, 360, 0.005, 0.04, 0.1, 1, 1, 14]],                                           // a jelly hop
      whoosh: [air(0.5, 800, 0.06, 0.05, 0.24, -2, -1000)],
    },
    // Fishing Frenzy: everything is a bit wet
    fishing: {
      splash: [[1, 0.08, 230, 0, 0.02, 0.16, 0, 1, 7], air(0.9, 750, 0.01, 0.05, 0.42, -0.9, -800)].concat(drops(6, 0.1, 0.055)),
      pop:    [[1, 0.08, 280, 0, 0.015, 0.08, 0, 1, 18], { z: [0.4, 0.08, 420, 0, 0.005, 0.06, 0, 1, 24], at: 0.07 }],                                   // the bobber: "bl-oop"
      whoosh: [air(0.5, 1100, 0.05, 0.05, 0.24, -3, -1200), [0.12, 0.03, 880, 0.02, 0.12, 0.2, 1, 1, -2]],                                             // the line flies out
      swish:  [air(0.55, 380, 0.05, 0.06, 0.2, 2, -800)].concat(drops(3, 0.05, 0.06)),                                                                // a fish darts off
      power:  notes([523, 659, 784, 1047], 0.055, (f) => [0.5, 0, f, 0, 0.03, 0.16, 1]).concat([ping(2093, 0.22, 0.12)]),                                // got one on the hook!
      coin:   [[0.8, 0.02, 659, 0, 0, 0.16, 0], { z: [0.8, 0.02, 988, 0, 0, 0.24, 0], at: 0.07 }, { z: [0.15, 0.02, 2964, 0, 0, 0.08, 0], at: 0.07 }],            // shells clicking: E5 -> B5
      bonk:   [[0.8, 0.04, 260, 0.01, 0.05, 0.18, 0, 1, -1.2], { z: [0.35, 0.08, 500, 0, 0, 0.05, 0, 1, 16], at: 0.12 }],                                 // "bwom ... blip"
    },
    // Feed the Animals: a picnic. The softest sounds in the arcade (the youngest kids play it)
    feed: {
      pop:    [[0.8, 0.06, 420, 0, 0.01, 0.07, 0, 1, 14]],                                                                                       // pick a snack up: "bip"
      plink:  [tine(0.5, 1047, 0.16), tine(0.1, 1568, 0.09), knock(0.4, 420, 0.04)],                                                                 // down on a plate: "tink"
      swish:  [air(0.5, 500, 0.06, 0.04, 0.18, 4, -1100)],
      whoosh: [air(0.5, 700, 0.07, 0.05, 0.22, -2, -1000)],
    },
    // Claw Catch: a metal claw, plush toys, the prize chute
    claw: {
      whoosh: [air(0.4, 600, 0.03, 0.12, 0.2, -1, -900), [0.4, 0.03, 620, 0.02, 0.14, 0.16, 0, 1, -2.2]],                                              // a toy slides down the prize chute
      thud:   [[1.4, 0.05, 110, 0, 0.02, 0.12, 0, 1, -0.8], air(0.4, 260, 0, 0.01, 0.08, 0, -350)],                                                    // into a soft pile
      pop:    [tine(0.3, 1170, 0.06), later(tine(0.4, 1560, 0.1), 0.06), [0.8, 0.05, 300, 0, 0.01, 0.07, 0, 1, 14]],                                    // "ka-chik", got it
      plink:  [[0.5, 0.1, 620, 0, 0.02, 0.12, 1, 1, -2, 0, 0, 0, 0.04], tine(0.15, 1860, 0.06)],                                                       // a wobbly grip
      swish:  [air(0.5, 450, 0.05, 0.05, 0.18, -1, -800), later(knock(0.25, 260, 0.07), 0.2)],                                                         // a new toy drops in
      power:  notes([784, 988, 1175, 1568, 1976], 0.05, (f) => [0.4, 0, f, 0, 0.02, 0.2, 1]).concat([{ z: [0.25, 0, 2349, 0.01, 0.15, 0.3, 0, 1, 0, 0, 0, 0, 0.05, 0, 0, 0, 0, 1, 0, 0.5], at: 0.25 }]),   // the lucky golden claw
      bonk:   [knock(0.9, 230, 0.1), tine(0.12, 700, 0.1)],
    },
    // Bowling Buddies: a heavy ball on a wooden lane, pins that clatter
    bowl: {
      whoosh: [[1, 0.04, 105, 0.02, 0.2, 0.35, 1, 1, 0.1, 0, 0, 0, 0.05, 0, 0, 0, 0, 1, 0, 0.35], air(0.35, 220, 0.04, 0.2, 0.35, 0, -330), knock(0.5, 170, 0.07)],                  // the ball rolls off: "rrrrum"
      clang:  [knock(1.1, 480, 0.07), air(0.3, 900, 0, 0.005, 0.04, 0, -1200)]
                .concat([610, 530, 720, 560, 660].map((f, i) => later(knock(0.75 - i * 0.11, f, 0.06, [0.4, -0.4, 0.2, -0.2, 0.5][i]), [0.03, 0.07, 0.115, 0.17, 0.24][i]))),                   // wooden pins tumbling
      thud:   [[1.4, 0.04, 95, 0, 0.03, 0.14, 0, 1, -0.4], knock(0.6, 190, 0.1), later(knock(0.3, 180, 0.08), 0.11)],                                          // plop into the gutter
      spring: [[0.9, 0.05, 200, 0.002, 0.12, 0.18, 1, 1, 6, 0, 0, 0, 0.06], [0.5, 0.05, 100, 0, 0.02, 0.12, 0]],                                                // a rubber bumper
      swish:  [air(0.45, 420, 0.06, 0.16, 0.2, 0.6, -800), later(knock(0.35, 300, 0.06), 0.26)],                                                             // the sweeper comes down
      coin:   [[0.7, 0.02, 784, 0, 0, 0.18, 1], { z: [0.7, 0.02, 1047, 0, 0, 0.28, 1], at: 0.08 }, ping(2093, 0.09, 0.08)],                                 // G5 -> C6
    },
    // Snowy Slopes: powder snow and icy little bells
    ski: {
      coin:   [tine(0.5, 2093, 0.22), later(tine(0.45, 3136, 0.26), 0.05), ping(4186, 0.1, 0.05, 0.3)],                                                     // a snowflake: a glass chime
      sparkle: [1568, 2093].map((f, i) => ({ z: [0.45, 0, f, 0, 0.01, 0.28, 0], at: i * 0.07, pan: i ? 0.3 : -0.3 })).concat([{ z: [0.1, 0, 4186, 0, 0, 0.15, 0], at: 0.1 }]),       // a gate: "ding-ding"
      jump:   [[0.85, 0.05, 250, 0.01, 0.05, 0.15, 0, 1, 5], air(0.3, 500, 0.01, 0.02, 0.1, 3, -800)],
      land:   [[1.1, 0.05, 110, 0, 0.02, 0.09, 0, 1, -0.8], air(0.45, 420, 0, 0.02, 0.1, 0, -520), later(air(0.25, 480, 0, 0.01, 0.07, 0, -600), 0.06)],         // "crrump" into the snow
      boost:  [air(0.4, 450, 0.05, 0.12, 0.35, 3, -800), [0.7, 0.03, 260, 0.03, 0.2, 0.25, 0, 1, 2.6]],                                                // up and off the ramp: "wheee"
      whoosh: [air(0.5, 700, 0.03, 0.2, 0.18, 1, -1200, 0.09)],                                                                                    // a spin: the air flutters round you
      bonk:   [[1.1, 0.05, 140, 0, 0.04, 0.16, 0, 1, -0.9], air(0.7, 380, 0.005, 0.04, 0.22, -0.3, -450), later(tine(0.12, 1568, 0.12), 0.16), later(tine(0.1, 1976, 0.12), 0.24)],   // flump ... and little stars
      plink:  [knock(0.6, 700, 0.06), air(0.2, 700, 0.01, 0.03, 0.08, 0, -900, 0.03)],                                                                 // a flag pole
      pop:    [[0.8, 0.03, 262, 0.03, 0.08, 0.14, 0, 1, 0.6], { z: [0.8, 0.03, 349, 0.03, 0.12, 0.24, 0, 1, -0.3], at: 0.15 }],                            // Fluff's hug: a warm "mm-hmm"
    },
  };

  // ---- part 3 (Dec 16): the sounds games used to make by themselves ----
  // Before, a game beeped with g.tone() in the middle of its rules. Now each of those sounds has a name here too:
  //   name: [the new recipe, the classic sound it replaces]
  // Classic sounds: T(Hz, seconds, opts) = one note, N(seconds, opts) = a bit of noise (audio.tone / audio.noise),
  // arp(notes, gap, seconds, opts) = notes one after another, K(name) = a classic sound of the kit.
  // A game can play one higher or lower: g.sfx('note', { rate: 1.06 }) (coins that climb), or softer: { vol: 0.5 }.
  const buzz = (vol, f, attack, sustain, release, shape, slide, hz, repeat, trem) =>   // a filtered saw (2) or square (5)
    [vol, 0.02, f, attack, sustain, release, shape, 1, slide || 0, 0, 0, 0, repeat || 0, 0, 0, 0, 0, 1, 0, trem || 0, -hz];
  const oops = [[0.6, 0.01, 330, 0.005, 0.06, 0.08, 0, 1, -0.3], { z: [0.6, 0.01, 262, 0.005, 0.07, 0.12, 0, 1, -0.3], at: 0.15 }];   // a soft "uh-oh"
  const more = {
    rc: {
      // the cars' special powers
      quack:   [[buzz(0.5, 600, 0.005, 0.06, 0.07, 2, -3, 1300), { z: buzz(0.5, 570, 0.005, 0.07, 0.08, 2, -3, 1300), at: 0.15 }],
                (T) => { T(620, 0.12, { type: 'square', slide: 380, vol: 0.2 }); T(580, 0.14, { type: 'square', slide: 340, vol: 0.2, delay: 0.15 }); }],
      rocket:  [[air(0.6, 450, 0.06, 0.28, 0.28, 2.4, -900), buzz(0.35, 130, 0.05, 0.28, 0.2, 2, 1.8, 800, 0.04, 0.3)],
                (T, N) => { N(0.6, { filter: 'bandpass', freq: 900, vol: 0.35 }); T(200, 0.5, { type: 'sawtooth', slide: 900, vol: 0.08 }); }],
      warble:  [[[0.5, 0, 650, 0.01, 0.34, 0.08, 0, 1, 0, 0, 250, 0.07, 0.14], [0.12, 0, 1300, 0.01, 0.34, 0.08, 0, 1, 0, 0, 500, 0.07, 0.14]],
                (T) => { for (let i = 0; i < 6; i++) T(i % 2 ? 900 : 650, 0.09, { type: 'sine', vol: 0.15, delay: i * 0.07 }); }],
      vroom:   [[buzz(0.5, 90, 0.02, 0.28, 0.18, 2, 1.3, 900, 0.04, 0.35), air(0.25, 380, 0.03, 0.15, 0.22, 3, -700)],
                (T, N) => { T(90, 0.45, { type: 'sawtooth', slide: 320, vol: 0.12 }); N(0.3, { freq: 600, vol: 0.15 }); }],
      chug:    [[0, 1, 2, 3].map((i) => ({ z: [1, 0.04, 85, 0, 0.02, 0.06, 1, 1, -0.2], at: i * 0.11 })).concat([0, 1, 2, 3].map((i) => ({ z: air(0.25, 500, 0, 0.01, 0.05, 0, -700), at: i * 0.11 }))),
                (T) => { for (let i = 0; i < 4; i++) T(70, 0.08, { type: 'square', vol: 0.18, delay: i * 0.11 }); }],
      splish:  [[air(0.6, 1100, 0, 0.02, 0.16, -1, -1500)].concat(drops(4, 0.04, 0.045)),
                (T, N) => { N(0.2, { filter: 'highpass', freq: 2500, vol: 0.2 }); T(1200, 0.12, { type: 'sine', slide: 2200, vol: 0.12, delay: 0.05 }); }],
      bong:    [[tine(0.6, 220, 0.5), tine(0.2, 440, 0.3), knock(0.4, 300, 0.05), later(tine(0.55, 165, 0.55), 0.2), later(tine(0.2, 330, 0.3), 0.2)],
                (T) => { T(220, 0.5, { type: 'triangle', vol: 0.25 }); T(165, 0.6, { type: 'triangle', vol: 0.2, delay: 0.2 }); }],
      ding:    [notes([1047, 1319, 1568], 0.06, (f) => [0.45, 0, f, 0, 0.005, 0.24, 0]).concat([ping(3136, 0.12, 0.06)]),
                (T, N, arp) => arp([1047, 1319, 1568], 0.06, 0.18, { type: 'sine', vol: 0.15 })],
      jingle:  [notes([784, 988, 1175, 988, 1319], 0.13, (f) => [0.45, 0, f, 0, 0.005, 0.22, 0]).concat(notes([2352, 2964, 3525, 2964, 3957], 0.13, (f) => [0.06, 0, f, 0, 0, 0.08, 0])),   // the ice cream van
                (T, N, arp) => arp([784, 988, 1175, 988, 1319], 0.13, 0.16, { type: 'triangle', vol: 0.13 })],
      twinkle: [[tine(0.35, 1760, 0.14), tine(0.3, 2349, 0.2, 0.05)],
                (T) => { T(1760, 0.1, { type: 'sine', vol: 0.1, delay: 0.04 }); T(2349, 0.1, { type: 'sine', vol: 0.08, delay: 0.09 }); }],
      rumble:  [[air(0.9, 170, 0.02, 0.26, 0.2, 0, -280, 0.05), buzz(0.5, 58, 0.02, 0.22, 0.18, 1, 0, 400, 0.05, 0.4)],           // off the road: bumpy grass
                (T, N) => { N(0.5, { freq: 180, vol: 0.35 }); T(55, 0.45, { type: 'sawtooth', vol: 0.12 }); }],
      // drifting
      spark:   [[[0.45, 0, 880, 0, 0.02, 0.09, 1, 1, 4], ping(1760, 0.04, 0.12)],
                (T) => T(880, 0.1, { type: 'triangle', vol: 0.12, slide: 1250 })],
      zip:     [[buzz(0.4, 300, 0.01, 0.1, 0.14, 2, 3.6, 1300), air(0.25, 700, 0.02, 0.08, 0.15, 5, -1500)],
                (T) => T(300, 0.25, { type: 'sawtooth', slide: 850, vol: 0.1 })],
      // items
      gift:    [notes([659, 880], 0.07, (f) => [0.5, 0, f, 0, 0.02, 0.14, 1]).concat([ping(1760, 0.08, 0.08)]),
                (T, N, arp) => arp([660, 880], 0.07, 0.12, { type: 'triangle', vol: 0.16 })],
      mega:    [[[0.8, 0.02, 170, 0.01, 0.28, 0.3, 1, 1, -0.28, 0, 0, 0, 0.07], air(0.3, 220, 0.05, 0.2, 0.28, 0, -400)],
                (T) => T(160, 0.6, { type: 'sawtooth', slide: 80, vol: 0.18 })],
      freeze:  [notes([1568, 1319, 1175, 988], 0.07, (f) => [0.4, 0.01, f, 0, 0.005, 0.26, 0]).concat([ping(3136, 0.05, 0.06, 0.4), ping(2637, 0.19, 0.06, -0.4)]),
                (T, N, arp) => arp([1568, 1319, 1175, 988], 0.07, 0.18, { type: 'sine', vol: 0.12 })],
      fizz:    [[air(0.6, 1100, 0.02, 0.12, 0.26, 2, -2000, 0.025), ping(2093, 0.12, 0.1, 0.3), ping(2637, 0.2, 0.08, -0.3)],
                (T, N) => N(0.4, { filter: 'highpass', freq: 1200, vol: 0.3 })],
      ghosty:  [[[0.5, 0, 500, 0.08, 0.2, 0.22, 0, 1, 1.5], [0.18, 0, 753, 0.08, 0.2, 0.22, 0, 1, 2.2]],                          // "oooOOO", two voices
                (T) => T(500, 0.5, { type: 'sine', slide: 900, vol: 0.12 })],
      popper:  [[air(0.8, 1000, 0, 0.015, 0.14, -1, -1800), knock(0.5, 300, 0.05), ping(2093, 0.06, 0.1, 0.4), ping(2637, 0.1, 0.08, -0.4), ping(2349, 0.14, 0.06)],
                (T, N) => N(0.25, { filter: 'highpass', freq: 1500, vol: 0.3 })],
      warp:    [notes([523, 659, 784, 1047], 0.05, (f) => [0.45, 0, f, 0, 0.01, 0.12, 0, 1, 6]).concat([ping(2093, 0.2, 0.08)]),
                (T, N, arp) => arp([523, 659, 784, 1047], 0.05, 0.12, { type: 'triangle', vol: 0.15 })],
      snow:    [[air(0.9, 260, 0.01, 0.06, 0.24, 0, -420), [0.8, 0.04, 110, 0, 0.03, 0.14, 0, 1, 0.3]],
                (T, N) => N(0.3, { freq: 300, vol: 0.3 })],
      boomer:  [[[0.45, 0.02, 600, 0.02, 0.24, 0.14, 1, 1, 2.8, 0, 0, 0, 0, 0, 0, 0, 0, 1], air(0.35, 600, 0.03, 0.28, 0.14, 0, -900, 0.075)],   // spinning: fwip-fwip-fwip
                (T) => T(600, 0.4, { type: 'triangle', slide: 1200, vol: 0.14 })],
      toss:    [[[0.55, 0.03, 500, 0.02, 0.1, 0.16, 0, 1, 2.6]].concat(drops(3, 0.14, 0.05)),
                (T) => T(500, 0.3, { type: 'sine', slide: 900, vol: 0.12 })],
      bee:     [[buzz(0.4, 220, 0.04, 0.32, 0.14, 2, 0.1, 1000, 0.035, 0.35), buzz(0.2, 331, 0.04, 0.32, 0.14, 2, 0.1, 1000, 0.04, 0.35)],
                (T) => T(220, 0.5, { type: 'sawtooth', vol: 0.06 })],
      whirl:   [[air(0.6, 450, 0.1, 0.22, 0.26, 1.2, -1000, 0.1)],
                (T, N) => N(0.6, { filter: 'bandpass', freq: 700, vol: 0.25 })],
      dragon:  [notes([392, 523, 659, 784], 0.1, (f) => buzz(0.4, f, 0.01, 0.07, 0.14, 5, 0, 1500)).concat([{ z: [0.4, 0, 196, 0.01, 0.3, 0.2, 1], at: 0 }]),
                (T, N, arp) => arp([392, 523, 659, 784], 0.1, 0.2, { type: 'square', vol: 0.08 })],
      swap:    [notes([880, 659, 880, 1109], 0.06, (f) => [0.5, 0, f, 0, 0.01, 0.11, 1]),
                (T, N, arp) => arp([880, 660, 880, 1100], 0.06, 0.12, { type: 'triangle', vol: 0.15 })],
      disco:   [notes([523, 659, 784, 1047, 784, 659], 0.1, (f) => buzz(0.4, f, 0.005, 0.04, 0.09, 5, 0, 1700)).concat([0, 0.2, 0.4].map((at) => ({ z: [0.9, 0, 110, 0, 0.02, 0.1, 0, 1, -1], at }))),
                (T, N, arp) => arp([523, 659, 784, 1047, 784, 659], 0.1, 0.12, { type: 'square', vol: 0.08 })],
      // races, Heart Battle, Coin Rush, Follow the Leader, ghosts
      ouch:    [[[0.7, 0.02, 520, 0, 0.06, 0.18, 0, 1, -2], [0.2, 0.02, 780, 0, 0.04, 0.14, 1, 1, -3]],
                (T) => T(520, 0.25, { type: 'triangle', slide: 260, vol: 0.18 })],
      heart:   [notes([784, 988, 1319], 0.07, (f) => [0.5, 0, f, 0, 0.02, 0.2, 0]).concat([ping(2637, 0.16, 0.08)]),
                (T, N, arp) => arp([784, 988, 1319], 0.07, 0.14, { type: 'triangle', vol: 0.16 })],
      bigcoin: [[[0.6, 0, 520, 0, 0.04, 0.1, 1, 1, 8]], (T) => T(520, 0.12, { type: 'triangle', vol: 0.2, slide: 1040 })],
      note:    [[[0.5, 0, 880, 0, 0.01, 0.12, 1], [0.14, 0, 1760, 0, 0, 0.09, 0]], (T) => T(880, 0.09, { type: 'square', vol: 0.12 })],      // coins in a row climb up
      clock:   [[knock(0.8, 660, 0.06), tine(0.25, 1320, 0.07)], (T) => T(660, 0.08, { type: 'square', vol: 0.15 })],                     // the last seconds: a wooden tick
      callout: [notes([780, 980], 0.12, (f) => [0.5, 0.01, f, 0.01, 0.04, 0.1, 1, 1, 0.5]), (T) => { T(780, 0.1, { type: 'triangle', vol: 0.15 }); T(980, 0.12, { type: 'triangle', vol: 0.15, delay: 0.12 }); }],
      tune:    [[[0.5, 0, 523, 0, 0.01, 0.24, 1], [0.15, 0, 1046, 0, 0, 0.18, 0]], (T) => T(523, 0.14, { type: 'triangle', vol: 0.18 })],
      dirt:    [[air(0.8, 260, 0, 0.02, 0.14, 0, -330), knock(0.5, 130, 0.08)], (T, N) => N(0.2, { freq: 400, vol: 0.35 })],
      starup:  [[[0.5, 0, 660, 0, 0.03, 0.16, 1, 1, 2.4], ping(1980, 0.1, 0.1), ping(2640, 0.14, 0.07)], (T) => T(660, 0.14, { type: 'triangle', vol: 0.2, slide: 990 })],
      boo:     [[[0.5, 0.01, 700, 0.06, 0.18, 0.26, 0, 1, -1.2], [0.16, 0.01, 1052, 0.06, 0.18, 0.26, 0, 1, -1.8]], (T) => T(700, 0.5, { type: 'sine', slide: 350, vol: 0.12 })],
      pass:    [[[0.5, 0.01, 880, 0.005, 0.03, 0.1, 1, 1, 4], air(0.2, 900, 0.01, 0.04, 0.1, 4, -1500)], (T) => T(880, 0.12, { type: 'triangle', vol: 0.18, slide: 1320 })],
      firework: [[[0.4, 0.08, 750, 0.01, 0.05, 0.1, 0, 1, 9], later(air(0.35, 700, 0, 0.02, 0.22, -0.6, -800), 0.14), ping(2093, 0.18, 0.06, 0.4), ping(2637, 0.23, 0.04, -0.4)],
                (T) => T(750, 0.18, { type: 'triangle', vol: 0.12, slide: 1600 })],
    },
    space: {
      blaster: [[[0.35, 0.06, 1000, 0, 0.005, 0.05, 0, 1, -16]], (T) => T(1040, 0.05, { type: 'sine', slide: 600, vol: 0.06 })],            // your ship's own "pew" (many a second)
      beam:    [[[0.3, 0.3, 800, 0, 0.01, 0.045, 0]], (T) => T(500 + Math.random() * 600, 0.05, { type: 'triangle', vol: 0.04 })],
      drone:   [[[0.3, 0.05, 1320, 0, 0.005, 0.05, 0, 1, -28]], (T) => T(1320, 0.05, { type: 'sine', slide: 500, vol: 0.05 })],              // the little helper drones
      bolt:    [[buzz(0.3, 1400, 0, 0.01, 0.06, 2, -30, 1800)], (T) => T(1400, 0.06, { type: 'square', slide: 300, vol: 0.05 })],              // chain lightning
      chip:    [[[0.5, 0.06, 520, 0, 0.004, 0.05, 1, 1, -3]], (T) => T(520, 0.05, { type: 'triangle', vol: 0.12 })],                          // a hit that isn't the last one
      puff:    [[[0.55, 0.04, 300, 0.01, 0.04, 0.08, 0, 1, 3.4]], (T) => T(300, 0.12, { type: 'sine', slide: 500, vol: 0.15 })],             // a robot blows a bubble
      drip:    [[[0.45, 0.05, 900, 0, 0.01, 0.06, 0, 1, -9]], (T) => T(900, 0.06, { type: 'sine', slide: 600, vol: 0.07 })],
      roar:    [[buzz(0.6, 110, 0.05, 0.55, 0.4, 2, -0.1, 520, 0.075, 0.45), air(0.6, 220, 0.05, 0.4, 0.45, -0.2, -330, 0.075)],              // big and rumbly, not scary
                (T, N) => { T(110, 1.2, { type: 'sawtooth', slide: 55, vol: 0.27, filter: 700, vib: 0.06, vibRate: 13 }); N(1.1, { filter: 'lowpass', freq: 600, sweep: 150, vol: 0.25 }); }],
    },
    hoops: {
      clock:   [[knock(0.8, 880, 0.05), tine(0.25, 1760, 0.07)], (T) => T(880, 0.08, { type: 'square', vol: 0.15 })],
      // time's up (Dec 18, launch build): a cheery "toot-toooot" (G4 then C5, with a soft E5 on top), not a growly arena buzzer
      buzzer:  [[[0.6, 0.01, 392, 0.01, 0.1, 0.12, 1], { z: [0.6, 0.01, 523, 0.01, 0.3, 0.3, 1], at: 0.2 }, { z: buzz(0.25, 659, 0.01, 0.3, 0.3, 5, 0, 1400), at: 0.2 }],
                (T) => { T(392, 0.2, { type: 'triangle', vol: 0.25 }); T(523, 0.55, { type: 'triangle', vol: 0.25, delay: 0.2 }); T(659, 0.55, { type: 'square', vol: 0.06, filter: 2800, delay: 0.2 }); }],
      flame:   [[air(0.7, 350, 0.08, 0.28, 0.35, 1.6, -1000), buzz(0.35, 220, 0.04, 0.3, 0.24, 2, 1.5, 900)],
                (T, N) => { N(0.8, { filter: 'bandpass', freq: 700, vol: 0.35 }); T(220, 0.6, { type: 'sawtooth', slide: 660, vol: 0.12 }); }],
      dud:     [[[0.9, 0.05, 130, 0, 0.02, 0.1, 0, 1, -0.8]], (T) => T(120, 0.12, { type: 'triangle', vol: 0.2 })],
    },
    bike: {
      hot:     [[buzz(0.4, 784, 0.005, 0.05, 0.05, 5, 0, 1700)], (T) => T(784, 0.09, { type: 'square', vol: 0.07 })],                       // "tee... tee-tee": let go of the gas
      flipped: [[[0.5, 0, 880, 0, 0.03, 0.1, 1, 1, 6], ping(1760, 0.08, 0.1)], (T) => T(880, 0.12, { type: 'triangle', slide: 1320, vol: 0.14 })],
      twirl:   [[[0.5, 0.02, 440, 0.01, 0.1, 0.12, 1, 1, 7], air(0.15, 600, 0.02, 0.08, 0.12, 4, -1300)], (T) => T(440, 0.22, { type: 'triangle', slide: 1320, vol: 0.13 })],
      twist:   [[[0.5, 0.02, 520, 0.005, 0.03, 0.07, 1, 1, 7]], (T) => T(520, 0.1, { type: 'triangle', slide: 900, vol: 0.15 })],
      yay:     [notes([523, 659, 784], 0.06, (f) => [0.45, 0, f, 0.005, 0.05, 0.16, 1]).concat([air(0.3, 800, 0.05, 0.16, 0.26, 1, -1500)]),           // a happy little crowd
                (T, N, arp) => arp([523, 659, 784], 0.06, 0.12, { type: 'triangle', vol: 0.12 })],
      note:    [[[0.5, 0, 990, 0, 0.01, 0.12, 1], [0.14, 0, 1980, 0, 0, 0.09, 0]], (T) => T(990, 0.08, { type: 'square', vol: 0.1 })],
    },
    golf: {
      tap:     [[[0.6, 0.02, 550, 0, 0.005, 0.08, 1, 1, -1], [0.15, 0.02, 1650, 0, 0, 0.03, 0]], (T) => T(550, 0.08, { type: 'triangle', vol: 0.2 })],   // a harder putt sounds higher
      crab:    [[knock(0.7, 1100, 0.04), later(knock(0.7, 1250, 0.04), 0.06)], (T) => T(880, 0.06, { type: 'square', vol: 0.12 })],           // snip-snip
      wall:    [[knock(0.8, 700, 0.06), knock(0.4, 350, 0.06)], (T) => T(700, 0.05, { type: 'triangle', vol: 0.3 })],                         // the wooden edge of the green
      icy:     [[tine(0.35, 1568, 0.16), tine(0.3, 2093, 0.22, 0.04)], (T) => T(1568, 0.12, { type: 'sine', vol: 0.1, slide: 2093 })],
    },
    archery: {
      creak:   [[[0.45, 0.04, 550, 0, 0.01, 0.05, 1, 1, 1.5], knock(0.25, 280, 0.03)], (T) => T(550, 0.05, { type: 'triangle', vol: 0.12 })],   // the bow bends
      twang:   [[[0.9, 0.02, 250, 0, 0.02, 0.24, 1, 1, -0.6, 0, 0, 0, 0.045], buzz(0.25, 500, 0, 0.01, 0.12, 2, -1.5, 1300)],
                (T) => { T(250, 0.22, { type: 'triangle', slide: 90, vol: 0.32 }); T(520, 0.08, { type: 'square', slide: 260, vol: 0.08 }); }],
      earth:   [[[1, 0.05, 130, 0, 0.02, 0.1, 0, 1, -1], air(0.4, 300, 0, 0.01, 0.07, 0, -450)], (T) => T(120, 0.12, { type: 'triangle', slide: 70, vol: 0.3 })],
      thunk:   [[knock(1.1, 190, 0.1), [0.8, 0.04, 95, 0, 0.01, 0.1, 0], air(0.25, 500, 0, 0.005, 0.04, 0, -800)],
                (T) => { T(150, 0.1, { type: 'square', slide: 80, vol: 0.28 }); T(90, 0.12, { type: 'triangle', vol: 0.3 }); }],
    },
    trail: {
      sink:    [[[0.8, 0.02, 300, 0.02, 0.26, 0.24, 0, 1, -0.7]].concat([0.12, 0.26, 0.4].map((at, i) => ({ z: [0.35, 0.05, 240 - i * 30, 0, 0.01, 0.08, 0, 1, 10], at }))),   // glub, glub, glub
                (T) => T(300, 0.6, { slide: 90, type: 'triangle', vol: 0.3 })],
    },
    fishing: {
      wait:    [[[0.5, 0.02, 520, 0.005, 0.02, 0.1, 0]], (T) => T(520, 0.08, { type: 'sine', vol: 0.15 })],
      late:    [[[0.6, 0.02, 330, 0.01, 0.08, 0.18, 0, 1, -0.6]], (T) => T(330, 0.25, { type: 'triangle', slide: 260, vol: 0.2 })],
      jig:     [[[0.5, 0.04, 620, 0, 0.01, 0.06, 0, 1, 4]], (T) => T(620, 0.06, { type: 'sine', vol: 0.15 })],
      nibble:  [[[0.55, 0.04, 700, 0, 0.01, 0.05, 0, 1, 9]], (T) => T(760, 0.05, { type: 'sine', vol: 0.18 })],                              // the bobber dips: "bip"
      bite:    [[tine(0.5, 1046, 0.22, 0.05), tine(0.2, 2092, 0.14, 0.05), tine(0.35, 1046, 0.2, 0.14)].map((L) => (L.z[1] = 0, L)),   // (no pitch wobble: two rings of one bell, never beating)
               (T) => T(1046, 0.18, { type: 'square', vol: 0.15, delay: 0.05 })],   // the little bell on the rod
      snap:    [[[0.7, 0.03, 320, 0, 0.04, 0.22, 1, 1, -0.8, 0, 0, 0, 0.05]], (T) => T(300, 0.3, { type: 'triangle', slide: 200, vol: 0.2 })],
    },
    feed: {
      nope:    [oops, (T) => { T(330, 0.13, { type: 'triangle', vol: 0.25 }); T(262, 0.16, { type: 'triangle', vol: 0.25, delay: 0.15 }); }],
      munch:   [[0, 1, 2].map((i) => ({ z: air(0.5, 420, 0, 0.012, 0.05, 0, -480), at: 0.12 + i * 0.16 })).concat([0, 1, 2].map((i) => ({ z: [0.7, 0.05, 200 + i * 20, 0, 0.01, 0.06, 1, 1, -1.5], at: 0.12 + i * 0.16 }))),
                (T) => { for (let i = 0; i < 3; i++) T(180 + i * 20, 0.07, { type: 'triangle', vol: 0.35, delay: 0.12 + i * 0.16, slide: 0.6 }); }],
    },
    claw: {
      servo:   [[buzz(0.4, 330, 0.01, 0.2, 0.1, 2, -0.6, 1100, 0.035, 0.35), knock(0.3, 300, 0.05)], (T) => { T(330, 0.12, { type: 'square', vol: 0.15 }); T(262, 0.18, { type: 'square', vol: 0.15, delay: 0.1 }); }],   // the claw's motor starts
    },
    bowl: {
      roll:    [[[1, 0.04, 90, 0.015, 0.05, 0.07, 1], air(0.15, 200, 0.015, 0.04, 0.07, 0, -330)], (T) => T(90, 0.12, { type: 'triangle', vol: 0.09 })],
      topple:  [[knock(0.8, 200, 0.07), knock(0.25, 520, 0.04)], (T) => T(190, 0.07, { type: 'triangle', vol: 0.12 })],
      clack:   [[knock(0.9, 730, 0.05), knock(0.5, 365, 0.07)], (T) => { T(730, 0.05, { type: 'square', vol: 0.16 }); T(365, 0.08, { type: 'triangle', vol: 0.14, delay: 0.01 }); }],   // pin on pin
      nope:    [oops, (T) => { T(330, 0.14, { type: 'triangle', vol: 0.2 }); T(262, 0.18, { type: 'triangle', vol: 0.2, delay: 0.15 }); }],
    },
    abc: {
      boop:    [[[0.6, 0.02, 330, 0.005, 0.02, 0.09, 0, 1, -0.6]], (T) => T(330, 0.08, { type: 'sine', vol: 0.12 })],
      hehe:    [[[0.5, 0.03, 700, 0, 0.02, 0.06, 0, 1, 6], { z: [0.5, 0.03, 840, 0, 0.02, 0.06, 0, 1, 6], at: 0.09 }], (T) => T(700, 0.08, { type: 'triangle', slide: 1000, vol: 0.2 })],   // Ollie giggles
      touch:   [[[0.5, 0.02, 523, 0, 0.01, 0.07, 0, 1, 2]], (T) => T(520, 0.06, { type: 'sine', vol: 0.1 })],
    },
    jungle: {
      bigboing: [[[0.9, 0.02, 196, 0.005, 0.14, 0.2, 0, 1, 4.2, 0, 0, 0, 0], [0.25, 0.02, 392, 0.005, 0.14, 0.18, 1, 1, 8.4, 0, 0, 0, 0.09]], (T) => T(196, 0.32, { slide: 880, type: 'sine', vol: 0.32 })],
      boing:   [[[0.7, 0.03, 300, 0.005, 0.07, 0.13, 0, 1, 3.4], [0.15, 0.03, 600, 0.005, 0.06, 0.1, 1, 1, 6.8]], (T) => T(300, 0.18, { slide: 570, type: 'sine', vol: 0.25 })],     // a bouncy cloud
      jelly:   [[[0.9, 0.04, 330, 0.005, 0.08, 0.14, 0, 1, 3.4, 0, 0, 0, 0.07], [0.2, 0.04, 660, 0.005, 0.06, 0.12, 1, 1, 7, 0, 0, 0, 0.07]], (T) => T(330, 0.2, { slide: 660, type: 'sine', vol: 0.3 })],
      bop:     [[[0.9, 0.04, 260, 0.005, 0.05, 0.12, 0, 1, 4.4], air(0.15, 600, 0, 0.01, 0.05, 0, -900)], (T) => T(260, 0.18, { slide: 620, type: 'sine', vol: 0.3 })],           // hop on a critter
    },
    piano: {
      click:   [[knock(0.7, 440, 0.05), tine(0.15, 1320, 0.06)], (T, N, arp, K) => K('click')],                                              // the lid of a wooden music box
      star:    [notes([1047, 1319, 1568, 2093], 0.07, (f) => [0.45, 0, f, 0, 0.005, 0.3, 0]).concat(notes([3141, 3957, 4704], 0.07, (f) => [0.05, 0, f, 0, 0, 0.1, 0])), (T, N, arp, K) => K('star')],
      boop:    [[[0.9, 0.02, 160, 0.01, 0.03, 0.1, 0, 1, -0.3]], (T) => T(150, 0.12, { type: 'sine', vol: 0.12, delay: 0.05 })],              // not that key: a very soft bump
    },
    // ---- pages that aren't arcade games (they call Arcade.audio.useSounds() themselves) ----
    house: {
      pop:     [[[0.8, 0.05, 440, 0, 0.01, 0.06, 0, 1, 14], knock(0.25, 600, 0.03)], (T, N, arp, K) => K('pop')],                           // pick something up
      swish:   [[air(0.5, 420, 0.05, 0.05, 0.16, 2, -900), later(knock(0.4, 240, 0.07), 0.16)], (T, N, arp, K) => K('swish')],                // into the toy box
      place:   [[[1, 0.04, 150, 0, 0.015, 0.1, 0, 1, -0.9], knock(0.6, 420, 0.05)], (T, N, arp, K) => K('click')],                           // put down on a wooden floor
      coin:    [[tine(0.4, 1319, 0.14), tine(0.5, 1760, 0.26, 0.07), { z: air(0.15, 1500, 0, 0.01, 0.05, 0, -2400), at: 0 }], (T, N, arp, K) => K('coin')],   // the shop's till: "ka-ching"
      jump:    [[[0.85, 0.05, 300, 0.005, 0.04, 0.13, 0, 1, 5], air(0.1, 500, 0, 0.01, 0.05, 0, -800)], (T, N, arp, K) => K('jump')],
      plink:   [[[0.7, 0.15, 340, 0, 0, 0.09, 0, 1, -3], [0.2, 0.15, 950, 0, 0, 0.03, 1]], (T, N, arp, K) => K('plink')],                      // the pet's rubber ball
      purr:    [[[0.6, 0.02, 130, 0.03, 0.26, 0.12, 1, 1, 0, 0, 0, 0, 0.042, 0, 0, 0, 0, 1, 0, 0.6], air(0.15, 200, 0.03, 0.24, 0.12, 0, -330, 0.042)],
                (T) => T(140, 0.35, { type: 'triangle', vol: 0.2, vib: 0.08, vibRate: 24, slide: 120 })],
      munch:   [[0, 1].map((i) => ({ z: air(0.45, 420, 0, 0.012, 0.05, 0, -480), at: i * 0.13 })).concat([0, 1].map((i) => ({ z: [0.7, 0.05, 200 + i * 30, 0, 0.01, 0.06, 1, 1, -1.5], at: i * 0.13 }))),
                (T) => { for (let i = 0; i < 2; i++) T(190 + i * 30, 0.07, { type: 'triangle', vol: 0.3, delay: i * 0.13, slide: 120 }); }],
    },
    stickers: {    // (only names of its own: the dancing stickers borrow the kit's pop, swish, star...)
      page:    [[air(0.5, 900, 0.03, 0.05, 0.14, 3, -1900), later(air(0.3, 1300, 0, 0.01, 0.07, 0, -2000), 0.17)], (T, N, arp, K) => K('swish')],   // turn a paper page: "shhf-tp"
      peel:    [[[0.6, 0.03, 500, 0, 0.02, 0.07, 0, 1, 12], air(0.3, 900, 0.02, 0.03, 0.06, 3, -1000)], (T, N, arp, K) => K('pop')],             // a sticker comes off its sheet
      empty:   [[[0.6, 0.03, 330, 0, 0.015, 0.08, 0, 1, -0.5], air(0.12, 900, 0, 0.005, 0.04, 0, -1500)], (T, N, arp, K) => K('pop')],              // not yet: a soft "bup"
    },
    coloring: {
      bloop:   [[[0.75, 0, 400, 0, 0.015, 0.11, 0, 1, 8], [0.15, 0, 800, 0, 0, 0.06, 0, 1, 12]], (T) => T(400, 0.12, { type: 'sine', vol: 0.22, slide: 860 })],     // a drop of paint
      twinkle: [notes([1047, 1319, 1568, 2093], 0.06, (f) => [0.4, 0, f, 0, 0.005, 0.22, 0]).concat([ping(3136, 0.2, 0.06)]), (T, N, arp) => arp([1047, 1319, 1568, 2093], 0.06, 0.16, { type: 'triangle', vol: 0.13 })],
      tap:     [[knock(0.6, 600, 0.06), [0.12, 0, 1800, 0, 0, 0.03, 0]], (T) => T(600, 0.08, { type: 'triangle', vol: 0.15 })],                // a crayon on the table
    },
    maze: {
      patter:  [[[0.5, 0.01, 440, 0, 0.005, 0.06, 0, 1, 1.5]], (T) => T(440, 0.08, { type: 'sine', vol: 0.07 })],                            // little feet (climbs as the trail grows)
      knock:   [[knock(1, 200, 0.09), later(knock(1, 180, 0.09), 0.14)], (T) => { T(180, 0.12, { type: 'sine', vol: 0.2 }); T(160, 0.12, { type: 'sine', vol: 0.2, delay: 0.14 }); }],   // the locked door
      key:     [[tine(0.4, 2093, 0.08), tine(0.35, 2637, 0.1, 0.05)].concat(notes([784, 988, 1319], 0.08, (f) => [0.45, 0, f, 0, 0.005, 0.22, 0])), (T, N, arp) => arp([784, 988, 1319], 0.08, 0.2, { type: 'sine', vol: 0.18 })],
      gem:     [[tine(0.45, 1175, 0.14), tine(0.5, 1568, 0.28, 0.08), ping(3136, 0.1, 0.06)], (T) => { T(1175, 0.12, { type: 'sine', vol: 0.18 }); T(1568, 0.2, { type: 'sine', vol: 0.18, delay: 0.08 }); }],
      teehee:  [notes([1047, 1319, 1175, 1568], 0.07, (f) => [0.45, 0.01, f, 0, 0.01, 0.06, 0, 1, 3]), (T, N, arp) => arp([1047, 1319, 1175, 1568], 0.07, 0.08, { type: 'sine', vol: 0.12 })],   // the cheeky treat
      tada:    [notes([523, 659, 784, 1047], 0.13, (f) => [0.5, 0, f, 0.005, 0.03, 0.28, 1]).concat([ping(2093, 0.4, 0.12), ping(3136, 0.46, 0.06)]), (T, N, arp) => arp([523, 659, 784, 1047], 0.13, 0.35, { type: 'sine', vol: 0.14 })],
      second:  [notes([659, 784, 988], 0.12, (f) => [0.5, 0, f, 0.005, 0.03, 0.25, 1]), (T, N, arp) => arp([659, 784, 988], 0.12, 0.3, { type: 'sine', vol: 0.14 })],
      tap:     [[knock(0.6, 660, 0.06), [0.12, 0, 1980, 0, 0, 0.03, 0]], (T) => T(660, 0.1, { type: 'sine', vol: 0.09 })],
      notyet:  [[[0.8, 0.02, 220, 0.005, 0.03, 0.1, 0, 1, -0.5]], (T) => T(220, 0.12, { type: 'sine', vol: 0.09 })],
      // the Maze Maker
      dig:     [[[0.6, 0.06, 340, 0, 0.005, 0.06, 1, 1, -1.5], air(0.2, 500, 0, 0.005, 0.04, 0, -800)], (T) => T(340, 0.06, { type: 'sine', vol: 0.09 })],
      fill:    [[[0.8, 0.04, 200, 0, 0.01, 0.07, 0, 1, -1], air(0.2, 300, 0, 0.005, 0.05, 0, -500)], (T) => T(200, 0.06, { type: 'sine', vol: 0.09 })],
      undo:    [[[0.5, 0, 523, 0, 0.02, 0.08, 1], { z: [0.5, 0, 392, 0, 0.02, 0.1, 1], at: 0.07 }], (T, N, arp) => arp([520, 392], 0.07, 0.09, { type: 'sine', vol: 0.09 })],
      clear:   [notes([392, 330, 262], 0.07, (f) => [0.5, 0, f, 0, 0.02, 0.09, 0]).concat([air(0.15, 600, 0.04, 0.08, 0.12, -1, -1000)]), (T, N, arp) => arp([392, 330, 262], 0.07, 0.1, { type: 'sine', vol: 0.09 })],
      dice:    [[0, 0.06, 0.13, 0.18].map((at, i) => later(knock(0.7 - i * 0.1, [760, 620, 700, 580][i], 0.05), at)), (T, N, arp) => arp([523, 659, 587, 784], 0.06, 0.1, { type: 'sine', vol: 0.09 })],   // rattle-rattle
      put:     [[[0.5, 0, 784, 0, 0.01, 0.12, 0], { z: [0.5, 0, 1047, 0, 0.01, 0.16, 0], at: 0.08 }], (T, N, arp) => arp([784, 1047], 0.08, 0.15, { type: 'sine', vol: 0.11 })],
    },
  };
  const classic = {};                                                // game -> name -> the old sound (audio.sfxClassic plays it)
  for (const g in more) {
    games[g] = games[g] || {}; classic[g] = {};
    for (const n in more[g]) { games[g][n] = more[g][n][0]; classic[g][n] = more[g][n][1]; }
  }

  // ---- a little louder on purpose ----
  // Some classic sounds (whoosh, swish, plink) were so quiet you could hardly hear them: fine for a breath of air, but
  // now they are a game's own voice (the ball rolling down the lane, the net, the arrow). Here = how many dB louder than
  // the classic one each may be. They still stay quieter than a coin (tests/test_sfx.py checks).
  const lift = {
    kit: { step: 3, swish: 3, whoosh: 3 },
    space: { whoosh: 3 }, jungle: { whoosh: 3 },
    rc: { snow: 22, dirt: 10, whirl: 12, popper: 4, fizz: 3, bee: 4, spark: 5, zip: 5 },
    bike: { whoosh: 14 },
    hoops: { swish: 16, clang: 6, whoosh: 9, plink: 4 },
    golf: { swish: 10, whoosh: 17 },
    archery: { whoosh: 12 },
    trail: { swish: 14, whoosh: 10 },
    quest: { swish: 10, whoosh: 10, zap: 8, clang: 4 },
    fishing: { whoosh: 14, swish: 12 },
    feed: { swish: 10, whoosh: 10, plink: 12 },
    claw: { whoosh: 16, swish: 10, plink: 10 },
    bowl: { whoosh: 17, swish: 14, clang: 7 },
    ski: { whoosh: 12, plink: 6 },
    house: { swish: 14, place: 8, plink: 5 }, stickers: { page: 16 },
  };

  // ---- loudness trims ----
  // How much quieter / louder each new sound is played, so it's as loud as the classic sound it replaces
  // (the games' volumes were tuned around those). Written by `python3 tools/listen_sfx.py <set> --trim`;
  // run it again after changing a recipe. 'kit' = the kit's set, else a game id. Missing = 1.
  // TRIMS START
  const trim = {
    kit: { click: 0.37, tick: 0.47, select: 0.63, back: 0.68, beep: 0.25, go: 0.56, jump: 0.51, land: 0.33, step: 0.2, spring: 0.6, swish: 0.11, whoosh: 0.13, boost: 0.37, coin: 1.51, star: 1.02, sparkle: 0.63, power: 0.58, unlock: 0.95, pop: 0.79, hit: 0.6, hurt: 1.04, bonk: 0.54, thud: 0.47, clang: 0.41, plink: 0.48, poof: 0.39, crash: 0.49, shoot: 0.5, zap: 0.37, splash: 0.4, win: 0.72, aww: 1.01, nicetry: 1.32 },
    space: { shoot: 0.65, zap: 0.34, pop: 0.48, coin: 1.38, power: 1.19, bonk: 0.56, whoosh: 0.21, blaster: 0.32, beam: 0.18, drone: 0.31, bolt: 0.36, chip: 0.46, puff: 0.39, drip: 0.27, roar: 1.57 },
    jungle: { jump: 0.52, coin: 0.86, whoosh: 0.19, thud: 0.56, spring: 0.58, hurt: 1.2, bigboing: 0.62, boing: 0.52, jelly: 0.51, bop: 0.61 },
    rc: { boost: 0.63, bonk: 0.68, coin: 1.0, pop: 0.66, go: 0.51, quack: 1.02, rocket: 0.37, warble: 0.62, vroom: 0.56, chug: 0.67, splish: 0.91, bong: 1.02, ding: 0.81, jingle: 0.71, twinkle: 0.68, rumble: 0.56, spark: 0.67, zip: 0.54, gift: 0.63, mega: 0.48, freeze: 0.72, fizz: 0.84, ghosty: 0.51, popper: 0.72, warp: 0.68, snow: 0.5, boomer: 0.58, toss: 0.42, bee: 0.53, whirl: 0.71, dragon: 0.34, swap: 0.79, disco: 0.3, ouch: 0.43, heart: 0.55, bigcoin: 0.48, note: 0.5, clock: 0.68, callout: 0.58, tune: 0.46, dirt: 0.4, starup: 0.56, boo: 0.54, pass: 0.53, firework: 0.44 },
    abc: { pop: 0.88, bonk: 0.69, plink: 0.32, coin: 1.06, boop: 0.25, hehe: 0.24, touch: 0.3 },
    bike: { boost: 0.62, whoosh: 0.5, spring: 0.64, land: 0.23, crash: 1.08, coin: 1.55, bonk: 0.67, hit: 0.47, hot: 0.16, flipped: 0.43, twirl: 0.4, twist: 0.46, yay: 0.4, note: 0.36 },
    hoops: { swish: 0.78, clang: 0.75, thud: 0.58, plink: 0.44, coin: 1.04, whoosh: 0.49, clock: 0.76, buzzer: 1.02, flame: 0.46, dud: 0.34 },
    golf: { hit: 1.06, coin: 1.93, spring: 0.91, splash: 0.45, swish: 0.44, whoosh: 0.55, pop: 0.69, tap: 0.65, crab: 0.24, wall: 0.55, icy: 0.28 },
    archery: { whoosh: 0.59, coin: 1.46, star: 0.98, pop: 1.01, spring: 0.92, power: 0.74, creak: 0.39, twang: 0.72, earth: 0.47, thunk: 0.72 },
    trail: { jump: 0.59, land: 0.38, swish: 0.53, coin: 1.97, spring: 0.42, hurt: 1.11, splash: 0.37, whoosh: 0.48, bonk: 1.19, sink: 0.77 },
    quest: { swish: 0.44, hit: 0.53, clang: 0.8, coin: 0.98, crash: 1.88, shoot: 0.35, zap: 0.72, power: 0.68, jump: 0.46, whoosh: 0.45 },
    fishing: { splash: 0.38, pop: 0.4, whoosh: 0.6, swish: 0.48, power: 0.76, coin: 0.94, bonk: 0.58, wait: 0.35, late: 0.48, jig: 0.49, nibble: 0.5, bite: 0.7, snap: 0.78 },
    feed: { pop: 0.79, plink: 0.81, swish: 0.38, whoosh: 0.42, nope: 0.68, munch: 1.2 },
    claw: { whoosh: 0.48, thud: 0.58, pop: 0.5, plink: 0.84, swish: 0.42, power: 0.86, bonk: 1.78, servo: 1.33 },
    bowl: { whoosh: 0.35, clang: 1.16, thud: 0.44, spring: 0.75, swish: 0.47, coin: 1.2, roll: 0.12, topple: 0.31, clack: 0.66, nope: 0.58 },
    ski: { coin: 1.45, sparkle: 0.75, jump: 0.43, land: 0.4, boost: 0.25, whoosh: 0.69, bonk: 0.52, plink: 1.02, pop: 0.13 },
    piano: { click: 0.52, star: 1.14, boop: 0.39 },
    house: { pop: 0.83, swish: 0.56, place: 0.33, coin: 1.5, jump: 0.53, plink: 0.5, purr: 0.97, munch: 0.95 },
    stickers: { page: 0.62, peel: 0.75, empty: 0.81 },
    coloring: { bloop: 0.57, twinkle: 0.66, tap: 0.65 },
    maze: { patter: 0.37, knock: 0.79, key: 1.06, gem: 0.87, teehee: 0.72, tada: 1.04, second: 1.01, tap: 0.62, notyet: 0.18, dig: 0.34, fill: 0.17, undo: 0.44, clear: 0.42, dice: 0.83, put: 0.58 },
  };
  // TRIMS END

  window.ArcadeSounds = { kit, games, classic, trim, lift, notes, ping };
})();
