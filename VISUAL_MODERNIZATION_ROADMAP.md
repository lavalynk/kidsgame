# Visual modernization roadmap

Keith's plan from Dec 16, 2026: make the existing games look and feel professionally made. **No new games while this runs.**
Every session: take the next unticked item, change the code, test it, take before/after pictures, tick it here and write down
the numbers. An item is only ticked when it is built AND tested.

- [x] done and tested   - [~] partly done (what's left is written next to it)   - [ ] not started

**Where we are:** Phase 1 is finished. Phase 2 is started: the shared systems exist and are proven in the three test games.

| Phase | What | Status |
|---|---|---|
| 1 | Audit, speed baseline, libraries, this roadmap | [x] Dec 16 |
| 2 | Shared animation, particles, camera, game feedback | [~] built; used in Jungle Jump, Mini RC Racers, Bowling Buddies |
| 3 | Characters and artwork | [~] Jungle Jump's 5 heroes |
| 4 | Each game's graphics and physics | [~] Bowling and RC started |
| 5 | Cinematic moments and interface animation | [~] (all but Potion Quest's boss entrances) |
| 6 | Phones, graphics settings, performance | [~] graphics settings, going back up, even 30, long-play test |
| 7 | Full check and final polish | [ ] |

---

## 1. Audit (Dec 16)

### How the arcade is built
- 18 games + hub, My House, Sticker Book, Jukebox, Parent corner. Plain HTML / CSS / JavaScript, no build step, GitHub Pages, offline.
- **Drawing:** every game draws itself on a 2D canvas, with shapes made by code (no sprite sheets). Bowling Buddies is real 3D
  (three.js) copied into the same canvas. Menus are Phaser + Rex UI. The coloring book and maze are HTML / SVG.
- **Why that stays:** because the characters are drawn by code, every hat, trail, paint and color a child earned works on every
  pose. Sprite sheets would need each combination drawn again (5 heroes x 13 hats x every frame). So we animate the code
  drawings instead, with a proper animation system.
- **Physics:** Phaser Arcade Physics (Jungle Jump, Potion Quest), Matter.js (Claw Catch), our own rules everywhere else. The games are
  tuned around these with playtest robots, so replacing an engine means re-tuning a game.

### Already there (checked in the code, not to be rebuilt)
| Asked for | Already in the arcade |
|---|---|
| Squash and stretch, hit-stop, screen shake, flashes, dust, score numbers that bounce | `g.juice` in all arcade games (Nov 22-23) |
| Layered moving backgrounds, weather, day and night, floating leaves / snow / fireflies | "Living backgrounds" in bike, jungle, trail, archery, hoops, golf, rc |
| Reduced motion | Calm motion (device setting or Parent corner) |
| Slower devices | "Lite" drawing: 3 steps of sharpness, switched on by itself |
| Scenery painted once and reused | strips / layers in jungle, trail, archery, quest, bike, hoops |
| RC drifting, skid marks, podium, finish-line party; bike crowd; photo-finish slow motion | in those games |
| "Show me" demos, controls cards, one-thumb mode | the kit |
| Automatic tests | 94 test files, run on GitHub after every push |

### What was missing everywhere
- **Poses snapped.** A character went from running to jumping in one frame. Only a few characters blinked; none did anything while idle.
- **Cars and bikes were stiff:** no suspension, no rolling tires, no exhaust.
- No replays, no shared slow motion or camera moves, no phone vibration, no reflections.
- No way for a developer to see what is slow on a real device.

### Things done twice (or ten times)
| What | Where | Plan |
|---|---|---|
| Floating words ("+1", "Boop!") | 10 games each have their own | Phase 5: one `g.popup()` with one look (done Dec 16: `Arcade.draw.popup`) |
| Following camera | bike, bowl, jungle, rc, ski | Phase 2: one `g.cam` (look ahead, soft follow, edges) |
| Darker / lighter color helper | 7 files | move to `Arcade.draw` when a game is touched anyway |
| Time-of-day colors | 6 games | keep the colors per game, share the code |
| Soft shadow under things | 4 games, others have none | Phase 2: `Arcade.draw.shadow()` |
| Lettering | menus use Fredoka, the games' own numbers still use the device's Comic Sans or whatever it has | Phase 5: Fredoka everywhere (done Dec 16) |

### Mistakes found while looking (fixed on Dec 16)
- Bowling: the yellow posts flickered (two surfaces at exactly the same depth); the lane's start line and arrows were painted at the pin
  end; clouds were gray; graphics memory of an old alley was never given back.
- Jungle Jump: a raised arm covered the hero's own face; blush stuck out past the cheek.

### Weakest looking games (from the "before" pictures)
1. **Bowling Buddies** (bare beige ground): done, see below. 2. **Snowy Slopes** (an almost empty white screen, stiff skier).
3. **Space Defender** (flat backdrop). 4. **Mini RC Racers** (flat road and grass). 5. **Potion Quest** (first level's backdrop is plain).

---

## 2. Speed baseline

`python3 tools/frametime.py` = how long one picture takes to draw (ms), 1280 x 800, on the test computer. It has **no graphics card**, so
3D looks far slower here than on a real phone or tablet; use these numbers to compare before and after, not as real device speed.
60 pictures a second = 16.7 ms.

| Game | Before | Before, 4x slower computer | After (Dec 16) |
|---|---|---|---|
| bike | 7.09 | 25.36 | 7.97 |
| rc | 12.47 | 35.46 | 10.84 |
| hoops | 16.58 | 71.30 | 17.37 |
| golf | 5.60 | 22.74 | 6.26 |
| archery | 10.22 | 36.86 | 10.12 |
| jungle | 16.01 | 54.36 | 17.79 |
| trail | 9.03 | 34.09 | 8.45 |
| quest | 7.49 | 29.28 | 6.45 |
| space | 4.86 | 15.81 | 4.54 |
| abc | 4.91 | 15.96 | 4.86 |
| fishing | 8.71 | 35.94 | 9.76 |
| piano | 4.29 | 15.22 | 4.47 |
| claw | 6.79 | 27.84 | 7.56 |
| feed | 5.78 | 17.17 | 6.67 |
| bowl | 38.74 | 61.89 | 51.12 (see below) |
| ski | 2.20 | 7.48 | 2.55 |

Also before: a picture of the bowling alley took 175 (Penguin Ice: 248) drawing orders; now about 45.

**Bowling is slower on this computer, on purpose:** it has a whole world round the lane now. At each sharpness (no graphics card):
sharp 64 -> 96 ms, fast 46 -> 59, fastest 30 -> 38. A device with a graphics chip gets 4-5 times fewer orders instead. Slow devices lose the
reflections and smooth edges by themselves, and the flat alley is still there for the slowest. **To check on Keith's tablet with `?debug`**; if it's
under 50 a second there, take trees and flowers out of the "fast" setting first. The other games moved by less than the normal wobble between
two runs (about 10%).

**Targets:** 60 a second on normal devices, at least a steady 30 on old ones. No game may get more than 10% slower than "before"
without a reason written here.

Tools: `tools/frametime.py` (speed), `tools/visual_shots.py <name>` (the same moment in every game, for before / after),
`...?debug` at the end of a game's address (live numbers on a real phone), `tests/test_frames.py` (budgets).

---

## 3. Libraries

Checked on Dec 16, 2026 (versions and sizes from npm; licenses from the projects' own pages).
"Zipped" = what a phone really downloads.

| Library | Newest | License | Size (zipped) | Decision |
|---|---|---|---|---|
| **Phaser** | 4.3.0 (we have 3.80.1) | MIT | 1.45 MB (378 KB), arcade build | **Keep 3.80.1.** Runs the menus and two games' physics. Version 4 is a new renderer and bigger; our menus rely on details of 3. Look again only if something needs it. |
| **three.js** | 0.187 (we have 0.170, our own small build) | MIT | 492 KB, only Bowling | **Keep.** Best candidate for a second 3D game, not needed elsewhere. |
| **Matter.js** | 0.20.0 (we have it) | MIT | 82 KB, only Claw Catch | **Keep.** |
| **Rapier** | 0.21.0 | Apache-2.0 | 2D: 3.4 MB (1.3 MB); 3D: 4.3 MB (1.7 MB) | **No, for now.** More exact than anything we need and about three times everything else a page loads. Worth a trial only if Bowling's own pin physics can't be made good enough (Phase 4). |
| **Spine** | 4.3 | Paid editor license needed to use the runtime | 194 KB (56 KB) | **No.** Paid, and the animations have to be made by hand in its editor. |
| **Rive** | 2.60 | Runtime MIT; free plan adds a splash screen to exports (reported, not confirmed with Rive) | 0.9 MB (387 KB) | **No.** Same problem: someone has to draw and rig in an editor, and hats / paints would not fit on. |
| **DragonBones** | 5.7.4 (last release 2022) | MIT | small | **No.** Not maintained. |
| **GSAP** | 3.15.1 (we have 3.12.5) | Free, also commercial, all plugins included; not for building competing animation tools | 73 KB (28 KB) | **Keep.** Already does the HTML menus; use it for Phase 5 screen changes. |
| **PixiJS** | 8.23 | MIT | 913 KB (256 KB) | **No.** A second renderer next to Phaser. |
| **Howler.js** | 2.2.4 (2023) | MIT | 36 KB (10 KB) | **No.** For playing sound files; ours are made live by ZzFX and our own mixer, which it can't do. |
| **Tone.js** | 15.1 (we have it) | MIT | 337 KB, only Piano Star | **Keep.** |
| **Tiled** | (editor) | free, open source | nothing to ship | **Maybe, Phase 4**, if Jungle Jump levels get too detailed to write as text. The levels are text now, which the test robots read. |
| **Kenney assets** | - | CC0: free, commercial too, no credit needed | per picture | **Only as a reference.** Their look doesn't match our thick-outline characters, and mixing the two would look worse. |
| **TexturePacker** | (tool) | free basic mode, paid Pro | nothing to ship | **No.** We have no picture files to pack. Our painted-once layers do the same job. |

**Result: no new library.** The gap was not technology but that nothing connected one pose to the next. That is now our own
`arcade/motion.js` (10 KB), which works with everything children have already unlocked.

---

## 4. Shared systems (Phase 2)

| System | File | Status |
|---|---|---|
| **Characters:** poses that blend, one-time moves (wave, cheer, land), blinking, looking about, breathing, idle moves, springy ears and tails | `arcade/motion.js` `Animator` | [x] Jungle Jump |
| **Suspension:** lean, dip, jitter, landings | `arcade/motion.js` `Suspension` | [x] RC. [x] bike (Dec 17) |
| **Replays** (records positions, plays them back in slow motion) | `arcade/motion.js` `Recorder` | [x] Bowling. [x] Hoops (Dec 17, its own per-ball path). [x] Golf (Dec 17, `record`/`startReplay`/`stepReplay` in golf.js). [x] Archery (Dec 17, `noteBest`/`startReplay`/`stepReplay` in archery.js) |
| **Slow motion + camera push-in** | `g.film.slow()`, `g.film.push()`, `g.film.hud()` | [x] built, tested. [~] used: fishing's leap, Quest's boss, the archery bullseye (Dec 16) |
| **Particles:** reused instead of thrown away, at most 360 (180 on slow devices) | `Particles` in `arcade/shared.js` | [x] all games |
| **Wind lines** when really fast | `g.juice.rush()` | [x] RC. [x] bike (its own lines replaced) + ski (Dec 17) |
| **Phone vibration** on big hits (Android; iPhones don't allow it). Switch in the Parent corner | `g.juice.buzz()` | [x] every game, automatic with hit-stop and shake |
| **Diagnostics screen** with switches | `arcade/devtools.js`, only with `?debug` | [x] |
| **Shared camera** | `g.cam` | [x] bike (looks ahead at speed), ski (Dec 17). RC keeps its own (looks into bends, zooms) |
| **Contact shadows** that shrink as you jump | `Arcade.draw.shadow()` | [x] bike, ski, RC (Dec 17) |
| **Motion trails** behind fast things | `g.juice.trail()` | [x] bike (turbo + boost pads), ski (tuck + big jumps), RC (boosts) (Dec 17) |
| **Combo counter, numbers that count up** | `g.juice.count()` | [x] Space (score + combo), bike (coins), RC (Coin Rush) (Dec 17) |

Test: `tests/test_motion.py`. How to use them: `arcade/README.md`, "Characters that feel alive".

---

## 5. Game by game (Phases 3 and 4)

Ordered by how much there is to win. "Has" = already there before this plan.

### Bowling Buddies `bowl/`  [~]
- [x] Four real places (a park, a snowy valley, a pond, a disco with a glowing floor), soft skies. [x] Polished lane with reflections of ball and pins.
- [x] Slow-motion replay of the first strike, tap to skip. [x] Pins made of 2 pieces instead of ~25.
- [x] Curved shots (bend the flick) (Dec 18: `bendOf()` in bowl.js measures how far the flick bows; `roll(..., curve)` gives a steady pull + a start the other way, so the ball swings out and still gets to the pins where a straight roll would, at an angle; a ribbon on the lane shows it, `drawSwoosh()`). [x] Pin machine that really comes down and sweeps (Dec 17: `startSweep`/`stepSweep` in bowl.js, a striped bar `GL.bar` drops, pushes the fallen pins into the pit, standing pins lifted; 1.1 s). [ ] Pins: compare with Rapier on paper before any change. [x] Pins cheer when you aim (Dec 17: a bob + sway in `draw3D`, more while the finger is on the ball; off in Calm, replay and demo).

### Mini RC Racers `rc/`  [x]
- Has: drifting, skid marks, podium, finish party, living backgrounds, camera zoom.
- [x] Bodies lean and dip on springs, front wheels steer, tires roll, exhaust puffs, boost flames, torn-up grass, skid marks fade, wind lines.
- [x] Road surface: patches, tire-worn racing line, curbs with depth (Dec 17: the worn line cuts to the inside of each bend; patched bits of road; curbs throw a shadow, have a lit top and shade the road edge; worked out once per track). [x] Trees and fences with height (they sway, and shift as you pass) (Dec 17: bushes, cacti, pines, lollipops, snowmen and the soft-wall posts are drawn in layers that lean away from the middle of the screen, so they seem to stand up as you drive past; tree tops sway gently; Calm = no sway). [x] Crowd at the finish line (Dec 17: two rows of fans past the wall on both sides; they wave as cars come near and hop and cheer when a car crosses the line, everyone at your party; Calm = arms up, no hops). [x] Smoother camera that looks into the bend (Dec 17: half the look-ahead follows the road further on, and the look glides).

### Jungle Jump `jungle/`  [x]
- Has: living backgrounds, squash and stretch, 5 worlds.
- [x] Heroes: blended poses, turning round, ears and tails that follow, landing, waving, stretching, cheering, blinking and looking.
- [x] Critters on the same system (Dec 17: `critterLife()` in jungle.js: they glide round instead of flipping, hop when they turn, jump a little and watch you when you come near, breathe, and wobble like jelly when bounced on; looks only). [x] Waterfalls (Dec 17: `drawWaterfall()` in jungle.js: a far mossy cliff in the treetop world, painted once into a strip, with live water sliding down it and a little spray at the top; still in Calm motion; `__jungleScene.fall()`). [x] Vines that swing when you pass (Dec 17: `drawVines()` in jungle.js: short leafy vines under some treetops in the forest world, each a little spring that sways in the breeze and swings away when the hero brushes through; looks only, not for grabbing; `__jungleScene.vines()`). [x] Light through the leaves (Dec 17: `drawSunbeams()` in jungle.js: soft slanted beams behind the treetop levels, golden in the evening; one painted beam picture, `__jungleScene.beams()`). [x] Grass that bends under the feet (Dec 17: `drawGrass()` in jungle.js: the forest levels' grass blades are drawn live, sway a little and lean away from the hero and the critters as they walk through; `__jungleScene.grass()`).

### Snowy Slopes `ski/`  [x]
- Has: ski tracks, spins, Fluff. Very empty.
- [x] Skier on the Animator (lean, tuck, arms, landing) (Dec 17: live arms + mittens holding the poles; Down = a low tuck with the poles under the arms, Up = hands out, arms wide in the air, knees bend on landing, the inside pole taps the snow when a turn swaps sides, both arms up at the finish, arms out for Fluff's hug). [x] Snow spray from the edges, deeper tracks (Dec 17: an arc of snow to the outside of each turn and on landings; tracks are a groove with a white edge, fading at the old end). [x] Slope shading, drifts (Dec 17: soft drifts + wind streaks painted once per hill, glints that twinkle), a mountain edge, ski-lift, flags that flap (Dec 17: a bumpy snowbank along both edges; a chair lift on the right bank with towers, sagging cables, swinging chairs, some with a little skier; gate flags drawn live so they flap). [x] Wind (Dec 17: a gust every few seconds, looks only: lines rush across, snow blows off the trees, flags flap harder, chairs swing; none in Calm).

### Turbo Bike `bike/`  [x]
- Has: flips, rider poses, crowd, living backgrounds, dust.
- [x] `Suspension` on both wheels (Dec 17: the frame tips and sinks, a yellow back shock squeezes, the rider dips). [x] Rider on the Animator (Dec 17: a foot down at the start while looking about, sits and bobs, tucks low on Turbo, stands on the pegs in the air, knees soak up landings, a fist pump after a trick, both arms up at the finish). [x] Wheelies (Dec 17: a fresh Turbo press pops the front wheel up, held Turbo keeps the nose a little high, it drops back with a bounce). [x] Mud that sticks and flies (Dec 17: brown clumps fly up off the back wheel, splats build up on the tires, frame, tank and legs, a landing shakes some off, water washes it all away). [x] Crowd that jumps when you land a trick (Dec 17: fans with shirts + faces jump up, arms in the air, in a wave that starts by the bike; a perfect landing too). [x] Finish-line slow motion (Dec 17: the last few metres slow right down, the camera leans in and every fan jumps).

### Space Defender `space/`  [x]
- Has: 6 ships with flames, bosses, poofs.
- [x] Three star layers, planets with shading, nebulas (Dec 17: a far dust layer painted once per place, planets with a glow, a shadow side and a bright rim, the nearest stars streak). [x] Ship banks when moving (Dec 17). [x] Shot trails, ring explosions (Dec 17: a soft tail of fading dots behind every shot, not in lite; two rings when something pops, a big one when a boss pops; none in Calm). [x] Boss entrance (Dec 17: swoops in on a curve with an overshoot, space rushes past, lands with a thump + ring).

### Potion Quest `quest/`  [x] (Dec 16, Keith asked for it next)
- Has: Phaser physics, spells, springs on hits.
- [x] Heroes on the Animator with a skeleton (wind-up, swing, follow-through). [x] All 4 places in 7 layers. [x] Torches, lanterns, fireflies. [x] Jars + chest burst open. [x] Jump, flying kick, 3-hit combo, 4-way pad.
- [ ] Later: bosses on the Animator with their own entrance, new pictures for the big spells.

### Hoop Heroes `hoops/`  [ ]
- Has: net, on-fire glow, hall with lights.
- [x] Net as a little cloth of springs. [x] Backboard shakes (Dec 17: `netCloth`/`stepNet` in hoops.js, `tests/test_hoops.py`). [x] Ball spin with seams (Dec 17: `SEAMS` + `drawSeams()`: 4 rings on a sphere, turned by the backspin, only the near half drawn, a soft shadow on the far side; `__hoopsBallBands()`, `__hoopsSeams()`). [x] Crowd (Dec 17: `placeFans`/`drawFans` in hoops.js: kids seen from behind beside your machine, arms up + a jump on a basket, waving on fire, hands on heads on a miss; `__hoopsFans()`). [x] Replay of the last basket (Dec 17: the round's best basket after the buzzer, slow as it drops in; `bestShot`, `startReplay`/`stepReplay` in hoops.js).

### Fishing Frenzy `fishing/`  [ ]
- Has: bobbing boat, ripples, light rays.
- [x] Rod that bends with the pull, line with slack (Dec 16: `flex` spring in fishing.js: cast whip, nibble twitch, bends + bounces toward the hooked fish; loose line sways, tight line hums). [x] Fish tails that swim faster when hooked (Dec 16: each fish's own tail clock `f.tp` at `f.beat`; hooked = faster + `thrash` body swing). [x] Waves on the surface with reflections (Dec 16: `drawReflection()` = the sky picture's bottom mirrored in thin swaying bands that fade with depth; still in Calm, none on the ice sheet). [x] "Caught it!" close-up (Dec 16: `drawLeap()`: the fish leaps out in an arc toward the middle and grows, `g.film.slow` + `push`, then the card; not in Calm / Show me / Friends).

### Bullseye Adventure `archery/`  [ ]
- Has: living backgrounds, archer pulling the bow.
- [x] Bow bends, string snaps back, arrow wobbles in flight and quivers in the target (Dec 16: `twang` + `twangVib()`, `quiverOf(a)` / `a.hitAt`, follow-through hand `handB` in `drawArcher()`; `__archeryState().twang / .quiver`). [x] Slow-motion bullseye (Dec 16: `bullLookAhead()` flies a pretend copy 0.24 s ahead; a stop worth 10 = `g.film.slow(0.28, 1.05)` + `push`; not in Friends; `__archeryState().bullSlows / .film`; the score steps out of the lean with `g.film.hud(ctx)`). [x] Replay of the best arrow (Dec 17: each arrow's flight is written down (`a.rec`, pops in `a.evs`); `noteBest` keeps the best arrow worth 10 or more; after the last arrow it flies again slowly with the camera leaning in, balloons popping again, film bars, tap to skip; `wantReplay` leaves out Friends, Practice, Calm, lite, Show me and the test robot).

### Putt-Putt Park `golf/`  [ ]
- Has: sand, ice, water, living scenery.
- [x] Ball that visibly rolls, contact shadow (Dec 16: `rollBall()` turns `S.spin` by distance / radius, `drawBall()` draws the dimples that face up, round shading and a soft shadow; `__golfState().rolled / .spin`). [x] Hole-in-one close-up (Dec 17: `aceLook()` above `update()` plays the first putt ahead; when it will drop in about half a second, slow motion + the camera leans in on the cup; `__golfState().aceSlows`). [x] Water shimmer, flags in the wind (Dec 17: `drawWaterShine()` = a deep middle, a darker band inside the edge, twinkling glints; `drawFlagCloth()` = a wave running down the cloth, light + dark folds, the pole's shadow; both still in Calm motion). [x] Grass with depth (Dec 17: `courseBase()` paints the greens once per hole: the course's shadow on the ground, a rail with a lit top + dark side, a sunny-to-shady grass gradient with fine blades (frost on the snow course), the rail's shadow inside the edge, block shadows). [x] Replay of a great putt (Dec 17: the ball's path is written down while it rolls (`record`, `recEv`); a putt off a wall / bumper / crab, through a pipe or from far that drops in at par or better plays again slowly, camera leaning in, film bars, tap to skip; `wantReplay` leaves out Calm, lite, Show me, the test robot and the hole-in-one close-up).

### Treasure Trail `trail/`  [x]
- Has: living backgrounds, rafts, mushrooms.
- [x] Explorer, snakes, bats, hippos on the Animator (Dec 17: `animate()` in trail.js; the explorer's poses blend, he turns round smoothly, bends his knees on landing, balances on hippos, waves / hums when he waits, looks at what matters, cheers at camp; snakes wake up, watch and duck; hippos give way, and hold their breath before they dive; the bat's wings beat smoothly). [x] Rope and vines with swing (Dec 17: the big vine bows and shakes, its branch dips; the thin vines in the leaves are live springs you can jump through). [x] Dust in the temple light (Dec 17: each bit glows inside its beam and is stirred up when you run through; you walk through the light, pools on the path). Also the film bars + name at the start, bars closing in at camp.

### Claw Catch `claw/`  [ ]
- Has: Matter.js, toys that squish, spring grab.
- [x] Glass reflections, running lights. [x] Toys look at the claw. [x] Prize pops out of the door with a spotlight (Dec 17).

### Feed the Animals `feed/`  [ ]
- Has: 5 faces, dancing, gulping.
- [x] Animals on the Animator (Dec 17: tails wag, breathing, heads lean to the food, eyes follow it, chewing bob, a head-shake no; `feed/art.js` draws each animal in layers). [x] Swaying grass, clouds, a picnic with more to see (Dec 17: puffy clouds painted once, grass + flowers sway in front, two butterflies that land on calm animals).

### Bubble School `abc/`, Piano Star `piano/`  [ ]
- [x] Ollie the octopus on the Animator; he reacts to each answer (Dec 17: breathes, blinks, eyes follow the finger, waves, cheers, taps his chin). [x] Seaweed and light that move (Dec 17: sea painted once, light on the sand, rising bubbles). [x] Piano: keys with depth, a dancing mascot on the beat (Dec 17: Pip the note friend).

### Maze Explorer `maze/`, Coloring Book `coloring/`  [ ]
- [x] Maze friends walk instead of sliding (Dec 17: a waddle each step, turns to face the way it goes). [x] Coloring: paint that spreads out from the finger (Dec 17). Both stay calm and simple on purpose.

### Hub, My House, Sticker Book, Jukebox  [ ]
- Has: Bop, seasons, tile previews, the pet, dancing stickers.
- [x] Bop on the Animator (Dec 19: `BOP_CLIPS` / `BOP_SHOTS` in canvasmenu.js: hop with squash + stretch, an antenna on a spring, laughing, dancing, "ooh!", his own little moves; `tools/preview_bop.py`) and [x] the pet (Dec 17: `house/pet.js` draws the pet in layers, tail wag + head on a spring). [x] Bop looks at the tile you touch (Dec 16: his eyes are their own picture and slide toward a touch, the mouse or the keyboard ring). [x] Smooth change from tile to game (Dec 16: `Arcade.goTo(url)` in shared.js grows the loading cover's purple room out of the touched spot, `#ar-leave` in css/style.css; `tests/test_leave.py`).

---

## 6. Cinematic moments and interface (Phase 5)
- [x] One "film" style for every game: bars, a short look at the place, "3-2-1" that lands on the beat, always skippable with a tap, never twice in a row. (Dec 17: one shared "3, 2, 1, GO!" look, `Arcade.draw.countdown`, in Turbo Bike + Mini RC Racers; `Arcade.draw.filmIntro` adds the bars + the track's name on a plate, only on a new track, inside the countdown so nothing waits. Also Snowy Slopes (bars + the hill's name; the bars close in at the finish line or Fluff's hug), Jungle Jump (bars + the level's name at the start; at the end the bars close in and the balloon lifts off with streamers, Dec 17) and Space Defender (bars during "Get ready!"). Turbo Bike + Mini RC Racers start a new track with a short look down the road. Treasure Trail: start + camp, Dec 17. Dec 20: the last ten: Hoops, golf, archery, fishing, bowling, claw, feeding, Bubble School, Potion Quest (start + end) and Piano (end): `config.film` + `g.filmBars()` in shared.js; the first touch sends it away, never on Again.)
- [ ] Boss and character introductions (space, quest): [x] space (Dec 17: film bars, a name plate, the camera leans in; the bars close in again when a sector is cleared; quest is its own helper's). [x] Trophy and personal-best moment (Dec 17: every kit game, a "NEW BEST!" star + the number counting up before the results). [x] Replays: hoops, golf, archery (Dec 17).
- [x] Screen changes that flow (Dec 16, Keith live: the old menu fades out while the new one pops in; also short menus fit, soft scroll edges, slim scroll bar, keyboard ring). [x] One popup look (Dec 16: `Arcade.draw.popup(ctx, p, { life, size })` in shared.js; the 10 games keep their own lists and call it; `tests/test_popup.py`). [x] Fredoka in the games (Dec 16: `Arcade.draw.text()`, the page font in css/style.css, Fishing's own words). [x] Loading picture (Dec 16, Keith live: a loading cover on every page, five bouncing balls + Bop waving above them; `tools/make_boot_cover.js`).
- [x] Menus: less shine. Keith asked for "glossy" on Nov 23 and now for "not excessively glossy": keep the shapes, tone down the gradients, show him two versions first. (Dec 16: shown side by side, **Keith picked "Softer"**: `SOFT` in canvasmenu.js `gloss()` + `ballTex()`, "Glossy HTML buttons" in css/style.css, `svgGloss` shine. The old look only for comparison pictures: localStorage `kidsArcade.menuShine` = `glossy`.)

## 7. Phones and graphics settings (Phase 6)
- [x] Parent corner: Auto / Low / Medium / High / Ultra (now: Auto / Fast / Sharp; old choices must carry over).
      Low = fewest pixels, no reflections, half the sparkles. Ultra = sharpest, all extras, only ever chosen by hand.
      (Dec 22: `GFX` in arcade/parent.js: Low = lite 2 (0.7 pixels a dot, half the sparkles, no glows, no Bowling reflections),
      Medium = lite 1 (= the old "Always fast"), High = lite 0 (= the old "Always sharp"), Ultra = up to 3 pixels a dot on 3x
      screens + a third more sparkles; only Automatic moves by itself. Old saves carry over by themselves. Numbers on the test
      computer (bike, 2x screen): Low 0.70 / Medium 1.00 / High 2.00 / Ultra 2.00 pixels a dot (3.00 on a 3x screen); one burst
      of 20 sparkles = 12 (Low, Medium) / 20 (High) / 26 (Ultra). Tested in `tests/test_parent.py`.)
- [x] Auto can go back UP after a hot or busy moment (now it only goes down). (Dec 17: `watchSpeed()` in shared.js) [x] 30 a second on purpose on weak devices, evenly, instead of a wobbly 40. (Dec 17: `half` in shared.js)
- [~] Split `arcade/shared.js` (280 KB) so a page loads only what it uses. (Dec 23: the game engine `Arcade.start` (143 KB) is `arcade/kit.js` now, loaded only by the 16 arcade game pages; it borrows shared.js's helpers from `Arcade._kit`, so its code didn't change. shared.js 357 -> 216 KB (110 -> 67 KB zipped): the hub, coloring, maze, My House, Sticker Book, Jukebox and Parent corner load 43 KB less over the internet and parse 40% less script. Game pages load the same total. `tests/test_speed.py` checks it. Left, if ever worth it: the kit's songs (~45 KB) and the looks catalog only where they're used.) [x] Long-play memory test (Dec 17: `tests/test_longplay.py`, the robots play Turbo Bike, Mini RC Racers, Space Defender, Snowy Slopes and Jungle Jump round after round for a minute each, sped up; memory grew 5 to 7 MB at most and no canvases or page elements piled up. The other helpers' games can join its `GAMES` list.)
- [ ] Real devices: Keith's phone and tablet with `?debug`; write the numbers here. The test computer can't tell us heat or battery.

## 8. Full check (Phase 7)
- [x] Picture tests: compare each game's fixed scene with a saved one, so nothing breaks unseen. (Dec 24: `tests/test_pictures.py`, 48 scenes: the hub (+ an upright phone), coloring, maze, and every game's title, level 1 after 2.5 s, and 6 s of its pretend child (12 games). The page runs on Playwright's pretend clock (moved on 100 ms at a time) with a seeded Math.random, so a scene is the same frame on any computer, fast or slow; saved pictures in `tests/pictures/` (320 x 200 JPEG, 0.9 MB). Compared at 160 x 100: lone differing pixels are ignored, a patch of change over 0.2% (~50 x 50 px) fails; `--update <game>` after a change that should look different; a failure puts now / saved / where in `tests/out/pictures/sheet.jpg`.) [ ] Every game on 9 phone shapes, offline, Calm motion, friends, old saves.
- [ ] GitHub's tests: a few fail now and then on its slow computers; make those wait for the game instead of the clock.

---

## 9. Rules for every change
1. Look at the picture before and after. If it isn't clearly better, take it out.
2. Moving things must help you play: never cover what the child has to see.
3. Calm motion, slow devices, one thumb and little kids work in every new thing.
4. The rules of a game don't change because of its looks (playtest robots must still score the same).
5. Saves, unlocked hats / paints / trails, home-made tracks and mazes keep working.
6. Only original art. Anything from outside goes in `arcade/LIBRARIES.md` with its license.

## 10. Log
| Date | What | Files | Tests |
|---|---|---|---|
| Dec 16 | Phase 1: audit, baseline, libraries, this file | this file, `tools/visual_shots.py`, `docs/visual/` | - |
| Dec 16 | Phase 2, first part: `motion.js`, film, wind lines, phone buzz, reused particles, `?debug` | `arcade/motion.js`, `arcade/devtools.js`, `arcade/shared.js`, `arcade/parent.js`, `parent/parent.js` | `test_motion` (new) |
| Dec 16 | Jungle Jump heroes, RC suspension + exhaust + tires, Bowling places + reflections + replay | `jungle/jungle.js`, `rc/rc.js`, `bowl/*`, `arcade/three.min.js` | 40 test files run, all pass |
| Dec 16 | Keith live: the loading cover (no peek at the game while a page loads) | `css/style.css`, `arcade/canvasmenu.js`, every page's `<head>` | `test_boot` (new) |
| Dec 16 | Found by the tests: Bubble School's "Show me" hand gave up after missing a drifting bubble | `abc/abc.js` | `test_showme` |
| Dec 16 | Potion Quest: brawler moves + 4-way pad, new heroes, places, baddies in motion. Draw 6.2 ms (was 6.2 on the same machine) | `quest/*`, `arcade/shared.js`, `arcade/shared.css` | `test_quest`, `test_touch` + everything that plays quest |
| Dec 17 | Golf grass with depth (painted once per hole), Hoops seams on a round ball with backspin (sports helper) | `golf/golf.js`, `hoops/hoops.js` | `test_golf`, `test_hoops` (new seam checks), `test_living_scenery`, `test_frames` |
| Dec 17 | Bowling pin machine sweep bar + cheering pins (sports helper) | `bowl/bowl.js` | `test_bowl` (new sweep + cheer checks), `test_playtest` |
| Dec 17 | Hoops slow-motion replay of the round's best basket (sports helper) | `hoops/hoops.js` | `test_hoops` (new replay checks) |
| Dec 17 | Golf slow-motion replay of a great putt (sports helper) | `golf/golf.js` | `test_golf` (new replay check) |
| Dec 17 | Archery slow-motion replay of the best arrow (sports helper) | `archery/archery.js` | `test_archery` (new replay check) |
| Dec 17 | Hoop Heroes crowd of kids that cheers (sports helper) | `hoops/hoops.js` | `test_hoops` (new crowd checks) |

| Dec 17 | Bowling Buddies: the flat (no 3D / slow tablet) alley now matches each place: sky, horizon, boards, character pins, rolling ball (sports helper) | `bowl/bowl.js` | `test_bowl` |
| Dec 17 | Putt-Putt Park: the windmill bars are real windmill sails with a roof and shadow (sports helper) | `golf/golf.js` | `test_golf` |
| Dec 17 | Putt-Putt Park: snowy sunset gets a pink glow instead of a tan wash (sports helper) | `golf/golf.js`, `tests/test_golf.py` | `test_golf` |
| Dec 17 | Bowling Buddies: view.flex (up to 1300 wide), camera aspect follows the width; test_bowl's page math uses the height (sports helper) | `bowl/bowl.js`, `tests/test_bowl.py` | `test_bowl` |
| Dec 17 | Fishing Frenzy: first-cast hint is a white card with a hold-to-fill button (no more blinking to 20%) (sports helper) | `fishing/fishing.js` | `test_fishing` |
| Dec 17 | Bullseye Adventure: view.flex (up to 1300); the 960 world sits in the middle (OX), painted layers and weather reach the edges; particles, film push, pointer and Show me hand shift by OX (sports helper) | `archery/archery.js` | `test_archery`, `test_canvas_menus` |
| Dec 17 | Hoop Heroes: first-throw tip is a white card beside the ball (drawPullHint), off the net (sports helper) | `hoops/hoops.js` | `test_hoops` |
| Dec 17 | test_playtest: Fishing Challenge early-scare limit 4 -> 8 in 4 rounds (1-3 fake nibbles, one forgiven tap per fish: about one scared fish a round is by design; the guard is against 4-12 a round) (sports helper) | `tests/test_playtest.py` | `test_playtest` |
| Dec 17 | Hoops: the pull starts from the game's own up-to-down check as well as justDown, so a press seen on a busy frame isn't lost (fixed the red test_hoops mouse pull-back on run 733) (sports helper) | `hoops/hoops.js` | `test_hoops` |
| Dec 17 | Bowling results: pics 80 -> 60 + chipsBeside, so no scrolling at 844x390, 667x375, 1180x820 (playtester); test_bowl checks all three for scroller overflow (sports helper) | `bowl/bowl.js`, `tests/test_bowl.py` | `test_bowl` |
| Dec 17 | Hoops: announcer (ArcadeVoice.say, throttled, never for the robot/calm/Friends), mid-round NEW BEST!, court c5 Around the World (5 spots, lap +10, spot tab on the scoreboard); COURT_IDS frozen to c1-c4 so the Disco ball stays earned; tests/test_hoops_arcade.py (sports helper) | `hoops/hoops.js`, `tests/test_hoops_arcade.py` | `test_hoops_arcade` |
| Dec 17 | Hoops: court c6 Rack Attack (racks of 5, 5th = star ball 4 pts, full rack +5, rack tab on the scoreboard, star look = retro or rainbow); c5/c6 stars from tools/playtest.py (now knows c5, c6); trophy 'fire' renamed | `hoops/hoops.js`, `tools/playtest.py`, `tests/test_hoops_arcade.py` | `test_hoops_arcade` |
| Dec 17 | Hoops: 'daily' level Today's Shootout (refreshDaily copies one of c1-c6 by date, every other 6-day turn adds a sliding hoop at 0.85x marks; save.data.daily = { day, best, days }; first on the Courts tab, never locks c1) | `hoops/hoops.js`, `tests/test_hoops_arcade.py` | `test_hoops_arcade` |
| Dec 17 | Treasure Trail: everyone on the Animator, live vines, temple dust + light, film bars. Draw 17-21 ms before, 17.3 after on the same (slow) machine; 4x slower 49.8 -> 47.8 | `trail/trail.js`, `tools/preview_trail.py` | `test_trail_alive` (new), `test_trail_new`, `test_playtest` + everything that plays trail |

| Dec 17 | Hoops: balls globe/comet/sun/mint (15 = 3 rows of 5), trophies lap/fullrack/daily3 (ball ok: g.hasTrophy) | `hoops/hoops.js`, `tests/test_hoops_arcade.py` | `test_hoops_arcade` |
| Dec 18 | Bowling Buddies: curved shots. Over 40 rolls from all over the lane each: the ball reaches the front pin within 0.1 of a straight roll; full curves on Penguin Ice 38-40 strikes (straight 2). Also: a menu's button row that just misses one line closes up instead of wrapping (results scrolled at 667x375 on some machines) | `bowl/bowl.js`, `arcade/canvasmenu.js`, `arcade/voice.js` | `test_bowl` (new curve checks, mouse + finger) |
| Dec 18 | Launch build: hoops tip card grows on small phones; fishing pond timed goal x0.8 | hoops/hoops.js, fishing/fishing.js | test_hoops, test_fishing |
| Dec 18 | Bowling Buddies: the frame balls + score no longer peek out above the alley picker (HUD drawn only outside menus) | bowl/bowl.js | test_bowl |
| Dec 18 | Help card keys text: plain & and · (canvas menus draw text as-is, so &amp;/&middot; showed); archery + bowl HUD hidden in g.state 'title' too | golf/golf.js, hoops/hoops.js, archery/archery.js, bowl/bowl.js | test_golf, test_hoops, test_archery, test_bowl, test_help |
| Dec 18 | Idle hints: hoops still>5 tip card, golf S.waitT>6 hand, fishing still>7 cast card, archery drawPullHand (first arrow + still>6); fishing Done hit box +8/+26; bowl layerOn(): GL canvas under the 2D canvas (config.layer3D, needs shared alpha), copy kept for ar-bands | hoops, golf, fishing, archery, bowl | test_bowl, test_golf, test_hoops, test_archery, test_fishing, test_showme |
| Dec 18 | Hoops: "Time's up!" (yellow) replaces "BUZZER!"; fishing Done hit box +10/+46; bowl 3D layer verified on main (draw 0.8 ms vs copy 132 ms at 1280, 0.6 vs 56 at 844x390) | hoops/hoops.js, fishing/fishing.js | test_hoops, test_hoops_arcade, test_fishing, test_bowl |
| Dec 19 | Bop, the hub's mascot, on the Animator. Moving him costs 0.02 ms a picture; the hub still rests at 30 pictures a second | `arcade/canvasmenu.js`, `arcade/mascot.js`, `index.html` | `test_mascot` (new move checks) |
| Dec 20 | The film look in the last ten games (one piece of shared code): bars + the place's name on a new place, bars closing in at the end. Plates sit off the hoop / pins / target; claw + tracing without a plate (the sign / the letter is there), piano only at the end | `arcade/shared.js` + one line in each game | `test_film` (new) |
| Dec 23 | Phase 6: shared.js split: `Arcade.start` -> `arcade/kit.js` (game pages only); shared.js 357 -> 216 KB | `arcade/shared.js`, `arcade/kit.js` (new), the 16 game pages, `sw.js` | `test_speed` (split checks), canvas menus, home, hub, controls, Show me, film, countdown, looks, offline, offline update, sound launch; every page at 1280 + 390 wide, no errors |

Pictures: `docs/visual/2026-12-20-film.jpg` (the film look in eight games), `docs/visual/2026-12-19-bop.jpg` (Bop's moves, one row each), `docs/visual/2026-12-17-trail.jpg` (Treasure Trail before / after), `docs/visual/potion-quest.jpg`, `docs/visual/baseline-2026-12-16.jpg` (every game before), `docs/visual/2026-12-16.jpg` (before / after), `docs/visual/hero-poses.jpg`.
| Dec 24 | Phase 7: picture tests (48 fixed scenes on a pretend clock) | `tests/test_pictures.py`, `tests/pictures/`, `tests/ci_list.py`, `tests/ci_pick.py` | `test_pictures` (new) |
