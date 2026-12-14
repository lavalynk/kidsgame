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
  };

  // ---- loudness trims ----
  // How much quieter / louder each new sound is played, so it's as loud as the classic sound it replaces
  // (the games' volumes were tuned around those). Written by `python3 tools/listen_sfx.py <set> --trim`;
  // run it again after changing a recipe. 'kit' = the kit's set, else a game id. Missing = 1.
  // TRIMS START
  const trim = {
    kit: { click: 0.37, tick: 0.47, select: 0.63, back: 0.68, beep: 0.25, go: 0.56, jump: 0.51, land: 0.33, step: 0.2, spring: 0.6, swish: 0.11, whoosh: 0.13, boost: 0.37, coin: 1.51, star: 1.02, sparkle: 0.63, power: 0.58, unlock: 0.95, pop: 0.79, hit: 0.6, hurt: 1.04, bonk: 0.54, thud: 0.47, clang: 0.41, plink: 0.48, poof: 0.39, crash: 0.49, shoot: 0.5, zap: 0.37, splash: 0.4, win: 0.72, aww: 1.01 },
    space: { shoot: 0.61, zap: 0.33, pop: 0.47, coin: 1.38, power: 1.19, bonk: 0.56, whoosh: 0.2 },
    jungle: { jump: 0.54, coin: 0.88, whoosh: 0.18, thud: 0.58, spring: 0.58, hurt: 1.22 },
    rc: { boost: 0.65, bonk: 0.7, coin: 1.0, pop: 0.67, go: 0.51 },
    abc: { pop: 1.0, bonk: 0.69, plink: 0.32, coin: 1.08 },
  };
  // TRIMS END

  window.ArcadeSounds = { kit, games, trim, notes, ping };
})();
