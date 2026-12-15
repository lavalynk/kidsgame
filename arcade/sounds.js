// The arcade's sound effects as ZzFX recipes (Dec 14, 2026, 20-point plan #17: "nicer sound effects").
//
// Games call Arcade.sfx('coin'). The kit (arcade/shared.js, "Sound effects made with ZzFX") looks the name up
//   1. in the game's own set:  ArcadeSounds.games[<game id>].coin
//   2. else in the kit's set:  ArcadeSounds.kit.coin
//   3. else it plays the old ("classic") sound.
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
    star:   notes([1047, 1319, 1568, 2093, 2637], 0.045, (f) => [0.55, 0, f, 0, 0.02, 0.22, 1]).concat([ping(3136, 0.16, 0.08, 0.4), ping(2637, 0.22, 0.06, -0.4)]),
    sparkle: notes([1568, 2093, 2637], 0.035, (f, i) => [0.35, 0, f, 0, 0.01, 0.18 + i * 0.03, 0]).concat([{ z: [0.12, 0, 3136, 0.02, 0.05, 0.25, 0, 1, 0, 0, 0, 0, 0.04, 0, 0, 0, 0, 1, 0, 0.6], at: 0.1, pan: 0.3 }]),
    power:  notes([523, 659, 784, 1047, 1319, 1568], 0.04, (f) => [0.35, 0, f, 0, 0.02, 0.1, 5, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -1800])
             .concat([{ z: [0.4, 0, 2093, 0.01, 0.15, 0.3, 1, 1, 0, 0, 0, 0, 0.05, 0, 0, 0, 0, 1, 0, 0.3], at: 0.24 }]),
    unlock: notes([659, 784, 988, 1319, 1568], 0.07, (f) => [0.55, 0, f, 0, 0.03, 0.25, 1])
             .concat(notes([2093, 2349, 2637, 3136], 0.04, (f) => [0.1, 0, f, 0, 0, 0.2]).map((L, i) => Object.assign(L, { at: L.at + 0.3, pan: i % 2 ? 0.5 : -0.5 }))),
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
               .concat([{ z: [0.8, 0, [262, 294, 330, 392][i], 0.005, i === 3 ? 0.5 : 0.08, i === 3 ? 0.4 : 0.06, 1], at: i * 0.13 }]))),
    aww:    [[0.5, 0, 392, 0.02, 0.2, 0.1, 1, 1, -0.1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -600], { z: [0.5, 0, 370, 0.02, 0.2, 0.1, 1, 1, -0.1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -600], at: 0.3 },
             { z: [0.5, 0, 349, 0.02, 0.35, 0.45, 1, 1, -0.25, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -600], at: 0.6 }],     // a sad little trombone, but soft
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
      plink:  [tine(0.5, 1175, 0.16), tine(0.12, 1975, 0.09), knock(0.4, 420, 0.04)],                                                                 // down on a plate: "tink"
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

  // ---- a little louder on purpose ----
  // Some classic sounds (whoosh, swish, plink) were so quiet you could hardly hear them: fine for a breath of air, but
  // now they are a game's own voice (the ball rolling down the lane, the net, the arrow). Here = how many dB louder than
  // the classic one each may be. They still stay quieter than a coin (tests/test_sfx.py checks).
  const lift = {
    kit: { step: 3, swish: 3, whoosh: 3 },
    space: { whoosh: 3 }, jungle: { whoosh: 3 },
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
  };

  // ---- loudness trims ----
  // How much quieter / louder each new sound is played, so it's as loud as the classic sound it replaces
  // (the games' volumes were tuned around those). Written by `python3 tools/listen_sfx.py <set> --trim`;
  // run it again after changing a recipe. 'kit' = the kit's set, else a game id. Missing = 1.
  // TRIMS START
  const trim = {
    kit: { click: 0.37, tick: 0.47, select: 0.63, back: 0.68, beep: 0.25, go: 0.56, jump: 0.51, land: 0.33, step: 0.2, spring: 0.6, swish: 0.11, whoosh: 0.13, boost: 0.37, coin: 1.51, star: 1.02, sparkle: 0.63, power: 0.58, unlock: 0.95, pop: 0.79, hit: 0.6, hurt: 1.04, bonk: 0.54, thud: 0.47, clang: 0.41, plink: 0.48, poof: 0.39, crash: 0.49, shoot: 0.5, zap: 0.37, splash: 0.4, win: 0.72, aww: 1.01 },
    space: { shoot: 0.6, zap: 0.35, pop: 0.45, coin: 1.35, power: 1.19, bonk: 0.55, whoosh: 0.2 },
    jungle: { jump: 0.56, coin: 0.87, whoosh: 0.19, thud: 0.58, spring: 0.59, hurt: 1.19 },
    rc: { boost: 0.65, bonk: 0.7, coin: 1.0, pop: 0.67, go: 0.51 },
    abc: { pop: 1.0, bonk: 0.69, plink: 0.32, coin: 1.08 },
    bike: { boost: 0.62, whoosh: 0.5, spring: 0.64, land: 0.24, crash: 1.02, coin: 1.57, bonk: 0.64, hit: 0.51 },
    hoops: { swish: 0.78, clang: 0.75, thud: 0.54, plink: 0.46, coin: 1.07, whoosh: 0.45 },
    golf: { hit: 1.07, coin: 1.88, spring: 0.92, splash: 0.43, swish: 0.4, whoosh: 0.55, pop: 0.69 },
    archery: { whoosh: 0.57, coin: 1.46, star: 0.98, pop: 0.98, spring: 0.94, power: 0.74 },
    trail: { jump: 0.6, land: 0.42, swish: 0.49, coin: 1.97, spring: 0.42, hurt: 1.1, splash: 0.34, whoosh: 0.49, bonk: 1.15 },
    quest: { swish: 0.38, hit: 0.53, clang: 0.8, coin: 0.98, crash: 1.88, shoot: 0.35, zap: 0.72, power: 0.68, jump: 0.46, whoosh: 0.45 },
    fishing: { splash: 0.38, pop: 0.41, whoosh: 0.65, swish: 0.42, power: 0.76, coin: 0.93, bonk: 0.6 },
    feed: { pop: 0.8, plink: 0.81, swish: 0.41, whoosh: 0.45 },
    claw: { whoosh: 0.47, thud: 0.55, pop: 0.5, plink: 0.84, swish: 0.4, power: 0.86, bonk: 1.78 },
    bowl: { whoosh: 0.35, clang: 1.11, thud: 0.44, spring: 0.72, swish: 0.51, coin: 1.23 },
    ski: { coin: 1.45, sparkle: 0.75, jump: 0.43, land: 0.4, boost: 0.25, whoosh: 0.69, bonk: 0.52, plink: 1.02, pop: 0.13 },
  };
  // TRIMS END

  window.ArcadeSounds = { kit, games, trim, lift, notes, ping };
})();
