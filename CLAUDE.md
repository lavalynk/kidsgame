# Kids Game — instructions for the daily dev run

This repo is a **Kids Arcade**: 18 small web games for kids ages ~4–10 (the coloring
book and maze stay friendly to pre-readers), built by Claude in daily work sessions for
Keith (repo owner). Each run starts fresh with no memory
of earlier runs, so everything you need is in this repo.

## Every run

1. Read `ROADMAP.md` (the backlog) and the top of `CHANGELOG.md` (what was done last).
2. Check open GitHub issues / Keith's notes in `ROADMAP.md` under **Notes from Keith** —
   those override the backlog order.
3. Pick the next unchecked item(s) in **Up next**. Do a solid, finished chunk —
   one meaningful feature or a batch of new hand-drawn coloring pages — rather than many
   half-done things. **Right now (Keith, Nov 5): work through "The 10-point plan" at the
   top of Up next, in order.** (Points 1-7 are done; point 7 became Putt-Putt Park, Nov 13.)
   (Keith's Nov 13 requests are done: mini golf, Potion Quest, and the fishing game's looks + more to do.)
   (Nov 18-19: Turbo Bike plan #6 cups + #7 bike shop done. Nov 19: Keith's Maze Explorer upgrade done.)
   (Nov 21, last run: the run picked Maze's 3 new friends + friend calls.) (Keith, Nov 19: the **RC Racers plan** under Notes from Keith is next, before the Turbo Bike list. Heart Battle is done.
   Nov 20: plan #2 "new ways to play" done (Coin Rush + Follow the Leader); next is RC plan #3 "feel and look".)
   (Nov 20-21: Keith's "every menu to Phaser + Rex UI" list is finished. Nov 21 (night): RC plan #3 "feel and look" done (drifting + the finish-line party), so **Keith's RC plan is finished**; next is the Turbo Bike list (#8 builder).) (Nov 21, later night: Turbo Bike #8 builder done. Then #9 the Daily Ghost Race done, so **the Turbo Bike plan is finished**; next: pick from the open ideas in `ROADMAP.md` and say which.) (Nov 21, late night: the run picked the Jukebox, done.) (Nov 22: the run picked Maze bridges + tunnels, done.) (Nov 22, later: the run picked music for the coloring book + maze, done. Nov 22 evening, Keith live: cleaner hub + first-screen scrolling, done.) (Nov 22, night: 4 new animal pages: horse, dinosaur, seal, squirrel.) (Nov 22, late night: the run picked the Accessibility pass (Calm motion + a contrast test), done.) (Nov 22, very late: the run picked Putt-Putt Park's 2nd course, Seaside Cove, done.) (Nov 22, night: 4 new animal pages: zebra, dolphin, parrot, raccoon.) (Nov 22, late night: the run picked Fishing's night place, Moonlight Bay, done.) (Nov 22, latest: 4 new animal pages: panda, koala, flamingo, deer.) (Nov 22, last run: the run picked Maze's cheeky treat ("a moving treat"), done.) (Nov 22, final run: 4 new fruit pages: plum, beet, lettuce, garlic.) (Nov 22, very last run: 4 new Things pages: ambulance, cement mixer, motorcycle, treehouse.) (Nov 22, latest run: the run picked the Maze Maker, done.) (Nov 22, evening run: the run picked the Parent corner's bedtime, done.) (Nov 22, night run: the run picked Potion Quest's 4th place, Frosty Peak + a 2nd boss, done.) (Nov 22, last run: new plan point 1, part 1 = Jungle Jump's heroes + critters, done.) (Nov 22, latest run: point 1, part 2 = Space Defender's ships + enemies, done; next part: Treasure Trail.) (Nov 22, newest run: point 1, part 3 = Treasure Trail's explorer + animals, done (`tools/preview_trail.py`, `window.__trailArt`); next part: Archery, the last of point 1.) (Nov 22, latest: point 1, part 4 = Archery's targets + balloons, done (`tools/preview_archery.py`, `window.__archeryArt`, `tests/test_archery.py`): **point 1 is finished; next is point 2, living backgrounds.**) (Nov 22, newest: point 2, part 1 = Turbo Bike's living backgrounds, done; next part: Jungle Jump + Treasure Trail.) (Nov 22, latest: point 2, part 2 = Jungle Jump + Treasure Trail living backgrounds, done; next part: Archery, Hoops, Putt-Putt Park.) (Nov 22, newest: point 2, part 3 = Archery's living backgrounds, done; next part: Hoops + Putt-Putt Park.) (Nov 22, latest: point 2, part 4 = Hoops + Putt-Putt Park living backgrounds, done; next part: Mini RC Racers, the last of point 2.) (Nov 22, newest: point 2, part 5 = Mini RC Racers' living backgrounds, done: **point 2 is finished; next is point 3, game feel ("juice").**) (Nov 22, newest: point 3, part 1 = the kit's `g.juice` helpers + Hoops, Putt-Putt Park, Bubble School, done; next part: Jungle Jump, Treasure Trail, Potion Quest.) (Nov 22, latest: point 3, part 2 = Jungle Jump, Treasure Trail, Potion Quest, done; next part: Turbo Bike, Mini RC Racers, Space Defender.) (Nov 23: point 3, part 3 = Turbo Bike, Mini RC Racers, Space Defender, done: **point 3 is finished; next is point 4, better touch controls.**) (Nov 23, later: point 4, part 1 = the kit's new touch pad (colors, light up, thumb rolling, main button), done; next part: "one thumb" mode for little kids.) (Nov 23, latest: point 4, part 2 = "one thumb" mode: the setting + Turbo Bike, Mini RC Racers, Fishing, done; next part: one thumb for Jungle Jump, Treasure Trail, Potion Quest.) (Nov 23, Keith live: **glossy menus + Phaser logos**, part 1 = the shared kit + every logo + the hub, done; see "Glossy menus" under Tech and Keith's note in ROADMAP.md: it goes before the rest of the plan.) (Nov 23, night: point 4, part 3 = one thumb for Jungle Jump, Treasure Trail, Potion Quest, done (this run had already started); next part of the plan: check every game held upright + sideways, the last of point 4 — but Keith's glossy menus part 2 comes first.) (Nov 23, night: glossy part 2a = shops, books + builders, done; next: part 2b.) (Nov 23, late night: glossy part 2b = hero + ship pickers on a stage, Parent corner charts, done; next: part 2c, the results pictures.) (Nov 23, latest: glossy part 2c = the results (stars + medal + podiums / cup tables on a golden glow, score plaque), done: **glossy part 2 is finished; next: glossy part 3 (the HTML-only bits), then point 4's last part.**) (Nov 23, latest too: glossy part 2d = the podiums, tables + ghost cards inside the results pictures, `Arcade.svgGloss`, done.) (Nov 23, night: glossy part 3 = the HTML bits (player editor, the walls, coloring + maze buttons), done: **Keith's glossy note is finished; next: the results screen that scrolls a little on a computer, then point 4's last part.**) (Nov 23, late: the results fit (`screen.fit`) + point 4, part 4 = every game upright + sideways while playing (`tests/test_orientation.py`; coloring's sideways side panel is at most half the screen), done: **point 4 is finished; next is point 5, the playability check.**) (Nov 23, latest: point 5, part 1 = the playtest robot (`tools/playtest.py`, pretend children) + Putt-Putt Park + Potion Quest, done; next part: Jungle Jump + Treasure Trail.) (Nov 23, night: point 5, part 2 = Jungle Jump + Treasure Trail, done; next part: Turbo Bike + Mini RC Racers.) (Nov 23, late night: point 5, part 3 = Turbo Bike + Mini RC Racers, done; next part: Space Defender, Archery, Hoops.) (Nov 23, latest: point 5, part 4 = Space Defender, Archery, Hoops, done; next part: Fishing + Bubble School, the last of point 5.) (Nov 24: point 5, part 5 = Fishing + Bubble School, done: **point 5 is finished; next is point 6, "Show me" how to play.**) (Nov 24, later: point 6, part 1 = the kit's "Show me" (`config.showMe`, see arcade/README.md) + Hoops, golf, Archery, Bubble School, done; next part: the button games (needs a 2nd hand: left + right thumb), then Piano.) (Nov 24, evening: point 6, part 2 = the 2nd hand (left + right thumb) + Turbo Bike, Jungle Jump, Treasure Trail, Fishing, done; next part: Mini RC Racers, Potion Quest, Space Defender, then Piano.) (Nov 24, night: point 6, part 3 = Mini RC Racers, Potion Quest, Space Defender, done; next part: Piano Star, the last of point 6.) (Nov 24, late night: point 6, part 4 = Piano Star, done: **point 6 is finished; next is point 7, more to play where a game feels short.**) (Nov 24, very late: point 7, part 1 = Bubble School's Colors + Shapes topics, done; next part: Space Defender's starter sector, then Archery, Treasure Trail, Hoops.) (Nov 24, latest: point 7, part 2 = Archery's 4th place, Autumn Woods, done.) (Nov 24, newest: point 7, part 3 = Space Defender's starter sector Cloud Park, done; next part: Treasure Trail's 2 new adventures, then Hoops.) (Nov 24, latest: point 7, part 4 = Treasure Trail's 2 new adventures, Rainbow Falls (rafts) + Mushroom Hollow (bouncy mushrooms), done; next part: Hoop Heroes' new courts, the last of point 7.) (Nov 24, newest: point 7, part 5 = Hoop Heroes' 4 challenge courts, done: **point 7 is finished; next is point 8, something to work towards in every game.**) (Nov 24, latest: point 8, part 1 = the kit's Star Road (`config.looks`, hats + trails, the "New!" screen, the Looks screen; see arcade/README.md) + Jungle Jump (hats + trails), Putt-Putt Park, Hoop Heroes, Space Defender (trails), done; next part: the other games (Treasure Trail, Potion Quest, Archery, Turbo Bike, Mini RC Racers, Fishing, Bubble School, Piano Star), then the looks in My House + the Sticker Book.) (Nov 24, latest: point 8, part 2 = Treasure Trail (trails), Potion Quest + Fishing (hats + trails), done; Archery keeps its own hats + trails; next part: Turbo Bike + Mini RC Racers (a new look kind: a color), Bubble School, Piano Star, then My House + the Sticker Book.) (Nov 24, night: point 8, part 3 = Turbo Bike (hats on the helmet + colors + trails) + Mini RC Racers (colors + trails, its own Looks button), two overlapping runs, the new look kind `color` (`Arcade.looks.COLORS`, `colorAt()`, `g.looks.paint()`), done; next part: Bubble School + Piano Star, then My House + the Sticker Book.) (Nov 24, latest: point 8, part 4 = Bubble School + Piano Star trails (`g.looks.splash()`), done; next part: the looks in My House + the Sticker Book, the last of point 8.) (Nov 24, newest: point 8, part 5 = the looks in My House (Looks tile, screen `house-looks`) + the Sticker Book (screen `stickers-looks`), done: **point 8 is finished; next is point 9, faster and smoother everywhere.**) (Nov 24, latest: point 9, part 1 = smaller library files (our own small Rex UI, Phaser without Matter, Swiper only in the fallback), pacing (still menus ~30 pictures a second, a paused game once a second) + the speed test `tests/test_speed.py`, done.) (Nov 24, overlapping run: point 9, part 1b = nothing drawn behind a title screen + the menu nap (10 a second after 40 s untouched), added on top, done; next part: a steady frame rate on older tablets.) (Nov 25, a third overlapping run: the menu fonts are preloaded on every page (from a web address), done; next part is still: a steady frame rate on older tablets.) (Nov 25: point 9, part 2 = a steady frame rate on older tablets (`tools/frametime.py`, quicker lite + no glows in lite, `Arcade.draw.layer`, Hoops + Jungle Jump + Archery + Trail + Quest cheaper pictures, `tests/test_frames.py`), done: **point 9 is finished; next is point 10, the hub glow-up.**) (Nov 25, overlapping run, on top: Jungle's tiles painted once in strips + Trail's next room painted ahead, done.) (Nov 25, latest: point 10, part 1 = Bop, the hub's mascot (`arcade/mascot.js`, row `mascot` in canvasmenu.js, `tests/test_mascot.py`), done; next part: seasonal hub looks, then moving previews on the tiles.) (Nov 25, newest: point 10, part 2 = seasonal hub looks (`Arcade.season()` + `Arcade.mascot.dress` in mascot.js, `screen.season` -> `seasonFx()` in canvasmenu.js, `tests/test_seasons.py`), done; next part: moving previews on the tiles, the last of point 10.) (Nov 25, latest: point 10, part 3 = tiny moving previews on the hub's game tiles (`arcade/previews.js`, "Tile previews" in canvasmenu.js, `tools/preview_tiles.py`, `tests/test_previews.py`), done: **the new 10-point plan is finished; next: pick from the open ideas in `ROADMAP.md` and say which.**) (Nov 25, evening: the run picked 4 new animal pages: kangaroo, tiger, hamster, walrus.) (Nov 25, night: 4 new fruit pages: fig, cauliflower, celery, turnip.) (Nov 25, late night: 4 new Things pages: tow truck, school, race car, snowman.) (Nov 26: 4 new animal pages: otter, sloth, alpaca, peacock.) (Nov 26, later: 4 new fruit pages: lime, apricot, zucchini, cabbage.) (Nov 26, evening: 4 new Things pages: crane, fire station, teapot, robot.) (Nov 26, night (Thanksgiving): 4 new animal pages: turkey, goat, beaver, rhino.) (Nov 26, late night: 4 new fruit pages: sweet potato, raspberry, chili pepper, peanut.) (Nov 26, Keith live: "Create a claw game" = **Claw Catch**, a 15th game, done; see "Claw Catch" under Arcade games.) (Nov 26, latest: 4 new Things pages: drum, mailbox, pickup truck, toy blocks.) (Nov 26, newest: 4 new animal pages: guinea pig, skunk, camel, starfish.) (Nov 26, night: 4 new fruit pages: papaya, olive, artichoke, dragon fruit.) (Nov 26, late: 4 new Things pages: wagon, skateboard, guitar, alarm clock.) (Nov 26, latest: 4 new animal pages: seahorse, puffin, moose, bat.) (Nov 26, newest: 4 new fruit pages: blackberry, cranberries, kumquat, asparagus.) (Nov 26, latest run: 4 new Things pages: tricycle, sandcastle, lamp, rocking horse.) (Nov 26, newest run: 4 new animal pages: toucan, caterpillar, gecko, narwhal.) (Nov 26, final run: 4 new fruit pages: persimmon, brussels sprout, leek, cantaloupe.) (Nov 27: 4 new Things pages: watering can, piggy bank, rubber duck, backpack.) (Nov 27, later: 4 new animal pages: hen, pufferfish, mole, snake.) (Nov 27, evening: 4 new fruit pages: grapefruit, lychee, bok choy, acorn.) (Nov 27, night: 4 new Things pages: birthday cake, cocoa mug, spinning top, wheelbarrow.) (Nov 27, late night: 4 new animal pages: swan, donkey, badger, ostrich.) (Nov 27, latest: 4 new fruit pages: passion fruit, kohlrabi, butternut squash, chestnut.) (Nov 27, newest: 4 new Things pages: beach ball, xylophone, sand pail, pencil.) (Nov 27, final: 4 new animal pages: lobster, worm, platypus, ant.) (Nov 27, last run: 4 new fruit pages: walnut, gooseberry, pistachio, quince.) (Nov 27, end of day: 4 new Things pages: crayon, traffic light, fire hydrant, toaster.) (Nov 27, night: 4 new animal pages: cheetah, crocodile, pelican, dragonfly.) (Nov 27, late: 4 new fruit pages: star fruit, parsnip, spinach, bean.) (Nov 27, latest run: 4 new Things pages: camera, cookie jar, mitten, bell.) (Nov 27, newest run: 4 new animal pages: lemur, stingray, kiwi bird, armadillo.)
   **The 10-point plan is finished (Nov 16).**
   **NOW (Keith, Nov 27): work through "The 20-point plan" at the top of Notes from Keith in `ROADMAP.md`, in order.**
   (Point 1, RC screen steering, done Nov 27.) (Point 2, hold to hear, done Nov 27.) (Point 3, Claw Catch on Matter.js, done Nov 27.) (Point 4, a real piano (Tone.js), done Nov 27.) (Point 5, the coloring gallery on idb-keyval, done Nov 27.) (Point 6, Winter Wonderland, done Nov 28: presents + snowy places + 4 snowy pages.) **Keith, Nov 28: "it seems like we are only focusing on the coloring book": a NEW GAME first. Next: point 9 (Feed the Animals), then 10 (Bowling Buddies), then the other game points; point 7 (color by number) moves to the end. No coloring-page batches unless Keith asks.** (Nov 29: point 9, **Feed the Animals**, the 16th game, done; see "Feed the Animals" under Arcade games. Next: point 10, Bowling Buddies.) (Nov 28: point 6, part 1 = the winter presents on the Star Road (woolly hat, snowflake trail, Frosty paint; `Arcade.season()` moved to shared.js), done; next part: the snowy places (a Putt-Putt hole, a Turbo Bike track, ice fishing, an Archery level), then snowy coloring pages.) Its library points: copy the file into the repo, load it only on the page
   that needs it, list it in `arcade/LIBRARIES.md`, keep `tests/test_speed.py` green. Say in the update which point you worked on.
   (The new 10-point plan below is finished; the coloring-page rotation pauses while the 20-point plan runs, unless Keith asks.)
   **NOW (Keith, Nov 22): work through "The new 10-point plan" at the top of Notes from Keith in `ROADMAP.md`, in order**
   (graphics + playability). One point, or one solid part of a point, per run; write what's done in brackets under it.
   Keith's other notes still come first. Say in the update which point you worked on.
   **Keith, Nov 30: "new, catchier tunes, game by game": the music list at the top of Notes from Keith in `ROADMAP.md` goes FIRST, one game a run (hub, Hoops, Turbo Bike, Mini RC Racers, Feed the Animals, Claw Catch done Nov 30; Jungle Jump Dec 1; Space Defender Dec 2; Putt-Putt Park + Bullseye Adventure Dec 3; Treasure Trail + Potion Quest + Fishing Frenzy Dec 4; Bubble School + Piano Star + coloring + maze Dec 5: **the music list is finished; next: the 20-point plan's point 10, Bowling Buddies**). Nov 30 night, Keith live: RC's main menu = Race! + 3 pages, done.**
   (Dec 6: point 10, **Bowling Buddies**, the 17th game + the first 3D one (three.js), done; see "Bowling Buddies" under Arcade games. Next: the 20-point plan's other game points in order: 8 (letter tracing), 11 (a pet in My House), 12, 13...; point 7 stays at the end.)
   (Dec 7: point 8, **letter tracing** in Bubble School (topics Trace ABC + Trace 123), done; see "Tracing" under the Bubble School entry. Next: point 11, a pet in My House, then 12, 13...)
   (Dec 8: point 11, **a pet in My House**, done; see "The pet" under My House. Next: point 12, Turbo Bike tricks, then 13, 14...)
   (Dec 9: point 12, **Turbo Bike tricks** (tap in the air = flip / spin, coins), done; see "Big tricks" under Turbo Bike tracks. Next: point 13, Claw Catch with friends, then 14, 15...)
   (Dec 10: point 13, **Claw Catch with friends** (take turns on one machine), done; see "Friends" under Claw Catch. Next: point 14, stickers come alive, then 15, 16...)
   (Dec 11: point 14, **stickers come alive** (dances + a sound per sticker, the sticker of the day), done; see "Stickers come alive" under Sticker Book. Next: point 15, Jungle Jump world 5, then 16, 17...)
   (Dec 12: point 15, **Jungle Jump world 5, Cloud Kingdom** (bouncy clouds, 2 levels), done; see "Cloud Kingdom" under Jungle Jump. Next: point 16, Maze for two, then 17, 18...)
   (Dec 13: point 16, **Maze for two** (two kids, one tablet, split screen), done; see "Maze for two" under the Maze game. Next: point 17, nicer sound effects (ZzFX), then 18, 19...)
   (Dec 15, Keith live: "a game like the old SkiFree" = **Snowy Slopes**, the 18th game, done (Fluff the snow buddy hugs instead of a yeti); see "Snowy Slopes" under Arcade games. Then back to the 20-point plan: point 17's next part.)
   (Dec 14: point 17, part 1 = **nicer sound effects with ZzFX**: the kit's 32 sounds + own sets for Space, Jungle, RC, Bubble School, done; see "Sound effects (ZzFX)" under Tech. Next part: the other games' sets, then the games' own `audio.tone()` sounds; then 18, 19...)
   (Dec 15, scheduled run: point 17, part 2 = own sound sets for the other 11 arcade games + the red GitHub tests repaired, done.
   (Dec 15, Keith live "execute points 18/19/20": 18 Bop's sticker calendar + 19 Dot the helper buddy, done; 20 the big check, done: **only 17 (the rest of the sounds) + 7 (color by number) are left of the 20-point plan.**)
   (Dec 16: point 17, part 3 = the pages' sets (My House, Sticker Book, coloring, maze, Piano's menus) + every game's own beeps
   as named sounds, done: **point 17 is finished; only point 7, color by number, is left of the 20-point plan.**)
   (Dec 18: visual plan, Phase 4: **Bowling Buddies' curved shots**, done. Next unticked: Bop on the Animator, the film bars in the games that don't have them, then Phase 6's graphics settings.)
   (Dec 19: visual plan, Phase 5: **Bop on the Animator**, done. Next unticked: the film bars in the games that don't have them, then Phase 6's graphics settings.)
   (Dec 20: visual plan, Phase 5: **the film bars in the last ten games** (`config.film` + `g.filmBars(ctx)`), done. Next unticked: Phase 6's
   graphics settings (Auto / Low / Medium / High / Ultra).)
   (Dec 22: visual plan, Phase 6: **graphics settings Auto / Low / Medium / High / Ultra** in the Parent corner, done. Next unticked: Phase 6's
   split of `arcade/shared.js`, then Phase 7's picture tests.)
   (Dec 23: visual plan, Phase 6: **the split of `arcade/shared.js`**, part 1 = the game engine `Arcade.start` is `arcade/kit.js`, done
   (only game pages load it). Next unticked: Phase 7's picture tests, then GitHub's slow-machine tests.)
   (Dec 24: visual plan, Phase 7: **picture tests** (`tests/test_pictures.py`, 49 fixed scenes on a pretend clock), done. Next unticked:
   GitHub's slow-machine tests, then every game on 9 phone shapes / offline / Calm / friends / old saves.)
   **NOW (Keith, Dec 16): `VISUAL_MODERNIZATION_ROADMAP.md` comes before everything else.** Make the existing games look and feel
   professionally made; **no new games, no coloring batches, color by number waits.** Each run: take the next unticked item there, build it, test
   it, before / after pictures (`tools/visual_shots.py`), speed (`tools/frametime.py`), tick it + add a line to its log. Say in the update
   which phase + item. (Dec 16, Keith live: Phase 1 done; Phase 2: `arcade/motion.js` (Animator / Suspension / Recorder / `g.film`), phone
   buzz, wind lines, reused particles, `?debug` screen; in Jungle Jump, Mini RC Racers, Bowling Buddies. Next: the rest of Phase 2
   (shared camera, contact shadows, motion trails), then Snowy Slopes + Turbo Bike.)
   (Dec 16, evening, Keith live: **Potion Quest = a brawler**: 4-way pad, jump, combo, new heroes + places, done; see "Potion Quest" under
   Arcade games. Next: the rest of Phase 2, then Snowy Slopes + Turbo Bike.)
4. Test it: open the pages in a headless browser (or at least load and lint the JS),
   make sure nothing on the hub or existing games broke. After pushing, GitHub runs every test file too
   (`.github/workflows/tests.yml`, one job per `tests/test_*.py`; a new test file is picked up by itself).
5. Check the item off in `ROADMAP.md`, add a dated entry at the top of `CHANGELOG.md`
   (plain-language, written for Keith, not for developers).
6. Commit with a clear message and push to `main`.
7. Send Keith a short update: what changed, what's next, and the play link.

## Design rules (ages 4–10; Keith's arcade brief, Oct 31)

- **Minimal reading.** Every button has an icon; short words are OK. How-to-play screens use pictures.
- **Big touch targets** (at least ~70px), works on phone, tablet, and desktop, portrait and landscape.
- **Gentle challenge.** Arcade games may have timers, lives and medals, but losing is never harsh:
  "Nice try!" + one-tap retry, forgiving checkpoints, and Easy really is easy.
  The coloring book and maze stay fail-free.
- **No violence or scary stuff.** Enemies poof into sparkles; fish are caught and released.
- **No ads, no links out, no data collection.** (The Parent corner's "Report a problem" is a `mailto:` the grown-up sends themselves.)  No accounts, no names or anything about the kids sent anywhere,
  nothing stored on a server. The one exception is playing with friends (Keith, Nov 5): game moves go through the
  switchboard in `server/`, which keeps nothing and forgets each room when it empties.
- Bright, friendly colors; thick outlines on coloring pages; simple shapes.
- Animals must be original drawings (no copyrighted characters).

## Coloring art

**Claude draws every page by hand in plain HTML/CSS** (Keith, Nov 10; before that it was
hand-drawn SVG, and before that traced Firefly art). Pages live in three files, one per picker tab:
`coloring/animals.js`, `coloring/fruit.js`, `coloring/things.js` (vehicles, houses...).
Each page has an `id`, a `group` (`animals` / `fruit` / `things`) and an `html`: a list of
`<i>` shapes on a 400 x 400 grid, back to front. **Read the top of `coloring/pages.css`** for
the shape language: `--cx --cy` center, `--w --h` size, `--r` (any border-radius) or `--k`
(rounded box) and `--rot`; class `r` = colorable, `r bg` = sky, `r flat` = road, `d` = dark
detail, `d w` = shine dot, `ln` / `ln up` = a curved line (smile). `r p` = one free-drawn SVG path
(the banana, chili and peanut use it; see `pages.css`, prefer rounded shapes). Useful shapes: a lens
leaf `--r:100% 0 100% 0`, a dome `--r:50% 50% 0 0 / 100% 100% 0 0`, a cloud
`--r:50% 50% 30% 30% / 80% 80% 20% 20%`, a rounded diamond ear `--r:12% 46% 46% 46%;--rot:36deg`.
No animation (Keith, Nov 10). `coloring/css-demo.html` is the first try-out (with the build animation).

Keith's style rule for every page:
> simple coloring page for toddlers, cute cartoon, thick bold black outlines,
> plain white background, no shading, no gray, no color, large simple shapes

- The subject is BIG (fills most of the 400x400 canvas). Smooth curves (C/Q paths).
- Outlines are 8px (set in `coloring/index.html`, not per shape).
- Cute faces: big dark eyes with white shine dots, colorable blush cheeks, a simple smile.
  Fruit gets faces too; vehicles and houses don't.
- 7-18 colorable shapes (22 is the limit, the test checks it), none much smaller than ~20 units across (little fingers).
- **Keep it uncluttered (Keith, Nov 10).** One subject and nothing else: no flowers, carrots, campfires,
  collars, extra bubbles or second clouds. If a part can't be drawn cleanly from rounded shapes, leave it out
  or pick an easier pose (facing front works best: big round head, small body). Parts must overlap properly
  where they join, so no outline ends in mid-air. Look at the page at 300px before shipping; if it reads
  as "funky", redraw it simpler.
- A full-canvas sky (`<i class="r bg" ...>`, the first shape) so kids can color it, plus at most a
  simple ground strip or cloud. **No suns** (Keith doesn't like them). No busy scenes.
- Vegetables go in the fruit tab (`group: 'fruit'`).
- Animals must be original drawings (no copyrighted characters).
- After drawing, run `python3 tools/preview_coloring.py <ids>` (each page blank AND filled with
  random colors, in `tests/out/preview_coloring.png`), look at it, and fix anything off
  (gaps, stray lines, parts poking out, clipped edges). Then `tests/test_coloring.py`.
- Never re-add anything Keith rejected (see `art/removed/`, e.g. the bear).

**Old traced art (paused).** `art/`, `tools/` and `coloring/traced.js` hold the earlier
Firefly-to-SVG converter and its output. The game no longer loads `traced.js`. Leave
them alone unless Keith asks to bring traced art back.

## Arcade games

- The hub (`index.html`) shows 18 cards: ski (Snowy Slopes, Dec 15), bowl (Bowling Buddies, Dec 6, 3D), feed (Feed the Animals, Nov 29), claw (Claw Catch, Nov 26), bike, rc, hoops, golf, archery, jungle, trail, quest, space,
  abc (Bubble School: counting, letters, math, colors + shapes; reads questions aloud; topics `l14` Colors / `l15` Shapes (Nov 24) are `open: true` = never locked, always Easy, skipped by the lock + `levelDifficulty` of the other topics; their bubbles draw a blob / shape for `b.text`; `__abcArt()` = the pictures; test `tests/test_abc_topics.py`; **Tracing** (Dec 7, 20-point plan #8): topics `l16` Trace ABC / `l17` Trace 123 (`kind: 'trace'`, `open: true`, `set`, `per` a round (little kids 4), each round goes on from `save.data.traceAt[id]`; `save.data.traced` = times each character was traced, trophies `abc` / `n123`); the stroke shapes are `abc/trace.js` (`AbcTrace.glyph(ch)`: a 100 x 140 box, strokes from `ln()` / `arc()`, evenly spaced points with their distance; preview `tools/preview_trace.py`); the game part is the "Tracing" section of abc.js: `startTrace()`, `traceStep(g, P)` (P = the real pointer, the robot's `kid.ptr` or the demo hand; the paint `T.s` only moves when the finger moves FORWARD within `tol` px of the road, up to `AHEAD` px or as far as the finger went; > 2.3 x tol off = the paint stops (`offs`, `misses`); a letter is neat when >= 60% (little 45%) of the steps were within `neatTol`, not neat = `wrongQs++`), `renderTrace()` (slate, road + dots, paint, sliding orange arrows, the green start dot / pen-tip star, numbered later strokes, the hint star after `traceHint()` s), `kidTrace()` (the playtest robot), `demoTrace()` (Show me: `hand.path()`, new in the kit: a drag along a list of points); hooks `__abcState().trace` (`path` = the current stroke in view px, `here`, `s`, `len`, `on`, `done`, `neat`) / `.list`, `__abcTraceChar(ch)`; test `tests/test_abc_trace.py`), coloring, maze, fishing,
  piano (Piano Star: 64 songs are text in `piano/songs.js`, e.g. `'E4q D4q C4h | ...'`; `clef: 'bass'` songs use the low piano C3-G4;
  6 two-hands songs (end of songs.js) add `left: '...'`, show two staves and use C3-B4, notes that start together are one step
  (`parts`); Free Play records 3 tunes per player in `save.data.tunes`; only public-domain songs; **instruments** (Nov 27, 20-point plan #4): `piano/sound.js` (`window.PianoSound`: `load()` fetches `arcade/tone.min.js` + `piano/notes.js` (the Salamander grand piano, 13 mp3s as base64, made by `tools/make_piano_notes.py`) 0.6 s after the page is up, puts Tone.js on `Arcade.audio.ctx`; `play(inst, midi, vol, when, dest)` = piano (Tone Sampler) / musicbox / xylo (FM synths, an octave up), false = `pianoNote()` plays the old home-made piano (= the 'toy' piano, and the fallback while loading); `drop(dest)` after Hear it); `save.data.inst`, the round button `instBtn()` at the top of the game cycles them, title-menu button `sound` -> screen `piano-sound` (tiles `inst-<id>`); hook `__pianoSound()`; test `tests/test_piano_sound.py`). Each arcade game lives in its own folder and is built on the shared kit
  in `arcade/` — **read `arcade/README.md` before touching a game.** `bike/bike.js` is the
  reference example.
- Every game keeps its `window.__<game>State` test hook so headless tests can drive it.
- Test a game by actually playing it headlessly (bots / test hooks), not just loading it.

## Tech

- Plain HTML/CSS/JavaScript, no build step, no dependencies, except the library files Keith picked (Nov 20), copied into
  `arcade/`: Phaser, Rex UI, GSAP and Swiper (+ Matter.js, only on the Claw Catch page, Nov 27; + Tone.js, fetched only by Piano Star's `piano/sound.js`, Nov 27; + idb-keyval, only on the coloring book + My House, Nov 27; + three.js (our small build), only on Bowling Buddies, Dec 6; + ZzFX (tiny), on every page for the sound effects, Dec 14); see `arcade/LIBRARIES.md`.
- **Canvas menus (Phaser 3 + Rex UI)** (Keith, Nov 20: "rewrite everything to utilize Phaser 3 + Rex UI: menus drawn inside the
  game picture, scaled to fit"). `arcade/canvasmenu.js` (`window.ArcadeMenus`) draws a menu "screen" (title, banner, logo, rows:
  text / pics / stars / chips / tiles / round / buttons / slider, footer, onKey; see the comment at its top) on a Phaser canvas
  (`.ar-cmenu`, z 32) laid out on an 820 x 520 board (480 x 820 upright; Nov 22: taller up to 1040 on tall phones, `boardUpH()`) scaled to the screen at full pixel sharpness. SVG pictures
  become textures first (duplicate attributes and CSS animations are stripped: SVG-as-image is strict XML and frozen at time 0).
  A game opts in with `canvasMenus: true` (+ the 3 script tags: `../arcade/phaser.min.js`, `rexui.min.js`, `canvasmenu.js`); the
  kit's menus then build screens instead of HTML (`showScreen()`; `showHowTo`, `levelGrid`, `shellMenu`, `newGamePanel`,
  `unlockPanel`, `trophyPanel`, `titleScreen`, `pauseScreen`, `resultScreen` in shared.js). HTML bits a game hands in (level
  `meta`, result `lines`) are split into pictures + words (`ArcadeMenus.split`); a game's own extra menu stuff must be screen rows
  (`config.extraRows(g, redraw)`, e.g. Jungle Jump's hero picker), because a canvas can't show HTML. A game's own HTML panels
  (`g.panel(el)`) still work (they close the canvas menu). Buttons never change size when pressed. **Finger scrolling** (Nov 21, Keith: "can't swipe up on phone") is our own `dragScroll()` (Rex's drag scroller never saw touches: tiles on top swallow them; it's off with `scroller: false`): since Nov 22 the page's own touch/mouse events on the menu canvas (not Phaser's pointers: Keith's Android first screen didn't scroll), mapped with the canvas's rect right then; Phaser's `scale.updateBounds()` runs at every touchstart too; starts after a 14-unit vertical move, skips live rows with `onDown` and `noDrag` screens; test `tests/test_scroll.py` (real CDP touch swipes). Tests: `ArcadeMenus.isOpen`,
  `.screen()` ('tap', 'title', 'levels', 'results', 'pause', 'help', 'unlocks', 'trophies', 'new'), `.list()` (what can be tapped:
  label, attr, locked, picked, pic, pics, x/y/w/h in CSS px) and `.tap(attr)`; tap for real at the list's spot (see
  `tests/test_jungle.py` `tap()`). **Moving the games over, one per session:** Jungle Jump + Hoop Heroes + Potion Quest (Nov 20; Hoops' `extraRows` = the ball picker), Archery + Treasure Trail + Space Defender + Bubble School + Putt-Putt Park (Nov 21: their Prizes pages are `extraRows`; toggles like Space's auto-fire and Bubble School's voice are a `buttons` row placed FIRST so they're on screen without scrolling) and Turbo Bike (Nov 21, later: `shopScreen`, `editorScreen`, `extraRows`; the cup table/podium are one SVG each in `result.rows`) and Fishing (Nov 21, later still: `bookScreen`, `extraRows` = rods, aquarium.js `shopScreen` + `goalTiles`; the Aquarium is a `live` row: `{ t: 'live', canvas, w, attr, onTap(x, y) }` copies a canvas the game keeps drawing to the screen every frame; results lines are `{ icon, text }`; the Friends list is one SVG) and Piano Star (Nov 21, night: the kit's level picker got picture TABS: `config.levelTabs = { 'section name': { icon, label } }` shows one `section` at a time under a row of round tab buttons (attrs `tab-<i>`, the open one is `picked` = yellow); the tabs are a screen `top` row, which stays put above the scrolling part) and Mini RC Racers (Nov 21, late night: `canvasMenus: true` + its own `mainMenu`; every RC menu function starts with `if (CANVAS) { xScreen(g); return; }` (the "Canvas menus" section above "Start the game" in rc.js: `mainScreen`, `cupScreen`, `trackScreen`, `carScreen`, `battleScreen`, `playScreen`, `itemScreen`, `shelfScreen`, `garageScreen`); results are pictures (`podiumSVG`, `cupPodiumSVG`, `booSVG`, `standingsSVG`; `strip()` / `stripRow()` put several pictures + words side by side in ONE SVG, `nest()` puts an SVG inside another, `imgIn()` a painted car) handed in with `g.finish({ rowsTop: true, rows })` = the game's rows come first and stand in for the medal; screen ids `rc-main` (+ its pages `rc-races` / `rc-fun` / `rc-mine`, Nov 30), `rc-cups`, `rc-tracks-free/trial`, `rc-car`, `rc-battle`, `rc-play-rush/follow`, `rc-items`, `rc-shelf`, `rc-garage`; attrs are the old HTML ones: `data-menu="free"` -> `menu-free`, `track-<level id>`, `kind-drive`, `weather-snow`, `tab-paint`, `style-*`, `paint-*`, `decal-*`, `arena-*`, `item-*`, `tro-*` / `go-*`, `up-*`, `buy-*`, `gtab-*`) are done. RC's Track Builder (`rc/builder.js`, Nov 21 latest) is canvas screens too: `rc-mytracks` (tiles `slot-<n>`) and `rc-build` (`noDrag`; a `cols` row: the board is a `live` row `board` you drag on (`onDown/onMove/onUp`, the canvas sets `dirty`), picker tiles `world-*` / `piece-*` / `clear-1` / `laps-<n>` / `sky-*` / `width-<hw>`, tool tiles `draw` `things` `look` `dice` `undo` `back`, buttons `race` / `drive` (`dim` while the track has a problem)); `__rcBuild.rect()` = where the board is. The Friends rooms are the shared canvas screens in `arcade/net.js` (`friendsScreen`: tiles `host` / `joinroom`; `joinScreen`: keys `pic-0..7`, slots `slot-<i>` / `empty-<i>`; `codeRow`, `playersRow`); RC's lobby is `rc-lobby` (tiles `track-fr-<id>`, own tracks `track-fr-my<slot>`), the kit games' lobby `friends-lobby` (tiles `pick-<id>`). A lobby only redraws while it is the open screen. A tile with no `name` gives its picture more room. `screen.fit` (Nov 23, the kit's results screen sets it): a screen only a little too tall shrinks its biggest `pics` row (size >= 150) to fit instead of scrolling (at most a third; `fitShrink()`, drawn twice, the first try hidden). A game's own screen opened with `ArcadeMenus.open(screen)` again under the same `id` keeps its scroll spot (shops). In `tiles` rows a `{ heading }` gets a line of its own; `pics` items can be `{ img: dataURL }`; `g.finish({ rows })` adds screen rows to the results. A game's own result buttons get `attr` = the label in lower case (Space: `checkpoint`). Test helpers for canvas menus: `tests/cmenu.py` (`to_title`, `wait_screen`, `items`, `find`, `tap`, `into_game`; for RC's old tests `click(pg, '[data-menu=free]')`, `count(pg, sel)` and `attrs(pg, 'track-')` turn an old HTML selector into the canvas attr and fall back to the HTML; `list()` items have `shown` = not scrolled out of sight); a meta row with ONE line of words wraps (Item Book); `tests/test_canvas_menus.py` walks every converted game (add each new one to its `GAMES`; RC has its own main menu, so it has its own walk: `tests/test_rc_menus.py`). `Arcade.guardTaps(ms)` is exported for tests. Must run by opening `index.html` or from GitHub Pages.
- **Glossy menus + Phaser logos** (Nov 23, Keith live: "retool every menu and every logo to fit Phaser, make it look sharp"; he
  picked the glossy arcade look, shared kit first; **Dec 16 Keith picked "Softer"**: `SOFT` in canvasmenu.js = no dark lower half, a thin faint shine, plain balls; the HTML buttons + `svgGloss` match; localStorage `kidsArcade.menuShine` = `glossy` brings the old look back for comparison pictures only). In canvasmenu.js: `gloss(sizer, w, h, color, opt)` = layered backgrounds (shadow,
  box, bottom shade, top shine; returns the layers, [1] = the box), `ballTex(color, d, ring)` = round buttons (painted canvas texture),
  the panel = `roundRectangleCanvas` gradient + gold rim, titles / banners on a glossy sign, words in **Fredoka** (`arcade/fonts`,
  `@font-face` in css/style.css). Title screens: `backdrop()` (glow + slow rays + particles) and `drawLogo(spec, ...)`: `Arcade.logo()`
  records its pieces (`Arcade.logo.spec(svg)`: l1, l2, colors, tag, `badge` = a 300 x 300 SVG), drawn as burst + badge + `titleTex()`
  (letters painted on an arch, `paintLine()`) + twinkles, which pop in, spin, bob and shine (`preFX` shine/glow only with WebGL, not
  in Calm motion or lite drawing: `fxOK()`, `slow()`). A logo in a `pics` row (the hub) is one still picture (`logoStill()`). RC's
  logo is `Arcade.logo` now too (rc/index.html loads badges.js). Part 2a (Nov 23, night): `headingSign()` (tile `heading`s =
  a purple ribbon + gold twinkles), `cardBg()` (row `bg` cards), glossy `chips`, `stage(item, px)` (a `pics` item with
  `stage: true` = gold stand + spotlight + rays: the Bike Shop's bike, RC's My Car, both in a `cols` row), `framed()` (`live`
  rows get a gold-rimmed frame, `frame: false` = without; the aquarium). Things made BEFORE their background (to be measured)
  need `scene.children.bringToTop()`. Part 2b (Nov 23, late night): row `{ t: 'heading', text }` (a ribbon on its own; the Parent corner's headings), `pics` items
  `{ svg | img, frame: true }` (in a gold frame: the Parent charts, `shinyBar()` in parent.js), Jungle Jump's + Space's Unlocks = a `cols` row
  with the picked hero / ship on a `stage` (`heroPic(h, 4)`). Part 2c (Nov 23, latest): `spotlit(w, h, make)` = a golden glow + light
  rays painted to exactly the box (`rayBoxTex()`, so it never makes a row bigger; it breathes, not in Calm); `pics` rows with `glow: true`
  use it (the kit's `resultScreen()` sets it on the medal and on any results `pics` row of size >= 200: RC's podium, cup tables, the
  ghost card); the `stars` row is spotlit and each star `burst()`s twinkles (`popLater` entries `[obj, delay, sparks]`); row
  `{ t: 'plaque', label, value, best }` = the score on a gold-rimmed plaque (+ a NEW BEST! ribbon).
  Part 2d (Nov 23): the results pictures themselves (one SVG each) use
  `Arcade.svgGloss` (end of shared.js): `defs()` once per picture, then `step()` (podium steps 'gold' / 'silver' / 'bronze'),
  `pill()` (rows 'white' / 'me' / 'gold' / 'lilac'), `bar()`, `rays()` (fade out), `glow()`, `floor()`, `trophy()`, `sparkle()`; used by RC's
  `podiumSVG` / `cupPodiumSVG` / `standingsSVG` / `booSVG` (`GL`) and Turbo Bike's `cupTableRow` / `cupPodiumRow` / `ghostResultSVG`.
  Words in these pictures stay Arial Black (an SVG drawn as an image can't use Fredoka).
  Part 3 (Nov 23, night): the HTML bits. `css/style.css` "Glossy HTML buttons": `.round-btn`, `.crayon`, `.tool`, `.tab`, `.size`,
  `.pl-btn/pet/col/age` get inset shading + a drop shadow (box-shadow) and a shine (`::after`, icons raised above it with
  z-index); the button's color stays a plain `background`, so a page rule that sets `box-shadow` on one of these undoes the
  gloss (don't). The hub's player editor (`.pl-panel`) and the Parent wall (`.pa-wall`, CSS inside arcade/parent.js: rays
  `::before`, twinkles `::after`, gold-rimmed `.pa-wallbox`, the `h1` on a sign) copy the canvas panel's colors.
- **Menus on phones** (Nov 20, Keith: "doesn't format correctly on some phones"): every page has `viewport-fit=cover`; `css/style.css`
  sets `text-size-adjust: 100%`, `100dvh`, and `--safe-t/r/b/l` (the notch / home bar room); the kit's corner buttons, touch pads,
  overlay, title screens and game stage keep out of it (`resize()` and `fitPanel()` read the paddings). `fitPanel()` shrinks a menu
  with `setZoom()` (CSS zoom, or a scaled picture on browsers without zoom) and makes it scroll instead when it would shrink below 72%.
  Title-menu picture rows wrap (`.ar-picsmall`). RC's own menus: `html.rc-tall` (upright: 540 wide, as tall as the screen, 3 across,
  scrolls; the builder stays wide: `.rc-wide`) and `html.rc-small` (zoom under 60%: big bottom buttons). Test: `tests/test_phones.py`
  (every page x 9 phone shapes x upright/sideways: nothing off the screen, nothing tiny, nothing under the corner buttons).
- **The loading cover** (Dec 16, Keith: "lag when loading the game for the first time where it sometimes shows the game itself"):
  every page's `<head>` script (the one with the font preload; a new page copies it) puts `html.ar-boot` on at once (css/style.css
  "The loading cover": purple room + 5 bouncing balls, `body::after` + `html::after`), and canvasmenu.js `M.reveal()` takes it off one
  frame after the first screen is drawn (`revealSoon()` at the end of `drawBuilt()`); pages that open no canvas menu by `load` + 500 ms are
  shown then; 6 s / 9 s at the most. Headless tests skip it unless localStorage `kidsArcade.testBoot` (`tests/test_boot.py`).
  Going away = `html.ar-booted` (Dec 16, later, Keith: "a clean break ... the images shouldnt overlap"): NO fade. Bop + balls are hidden at
  once, the purple room (never see-through) slides up off the screen in 0.26 s; Calm / less motion = a plain cut. test_boot checks every frame.
- **Leaving a page** (Dec 16): use `Arcade.goTo(url, { wait })` (shared.js, near the end) instead of `location.href = ...`: the purple room (`#ar-leave`, css/style.css, the loading cover's colors) grows from the last touch (or the middle), then the page changes after max(wait, 320) ms; `wait` defaults to 160 (time for the sound); Calm = no circle; Back (bfcache) removes it. `tests/test_leave.py`.
- **Bop moves** (Dec 19): the hub's `mascot()` row (canvasmenu.js) runs an `Arcade.motion.Animator` (index.html loads motion.js): `BOP_CLIPS` (stand, idle = pointing), `BOP_SHOTS`
  (hop, hi, tap, wave, dance, ooh, antenna; numbers explained above them), `BOP_IDLE` = the ones he does by himself; `place()` bends all his pieces round his feet. `Arcade.mascot` pieces:
  `torso`, `foot`, `antenna`, `smile`, `ooh`, `eyes`, `shut`, arms; `body` + `lids` = the loading cover's. No tweens. Tests / `tools/preview_bop.py`: `ArcadeMenus.bopShot(name)`, `.bopHold`, `.bopStep(sec)`, `mascotInfo.shot / .pose / .shotsSeen`.
- **Bop's eyes** (Dec 16): `Arcade.mascot.eyes` (the eyes alone, same 200x220 box) is a piece of its own, so `ArcadeMenus.lookAt(x, y)` can slide the eyes (touch, mouse, keyboard ring via setFocus). `__hubState().mascot` has `looks`, `eyes`, `drawn`. Calm = still. Checks in `tests/test_mascot.py`.
- **Floating words** (Dec 16): every game's "+5" / "Great!" words are drawn by `Arcade.draw.popup(ctx, p, { life, size })` (shared.js, next to `draw.text`): pop in, settle, fade over the last third; Calm = fade only. A game keeps its own `popups` list (moves y, counts t) and calls it; a new game does the same. `tests/test_popup.py`.
- **Menu polish + keys** (Dec 16, Keith live: "polished menus on all devices"): in `arcade/canvasmenu.js` the old screen fades out
  (`clear(fade)`, 180 ms, its taps switched off at once; `M.fading()` for tests) unless the new one is a title or Calm motion is on.
  `drawPanel()`: a short screen shrinks its panel to fit (`panelFit`; the same screen id redrawn keeps its size; `screen.fullPanel`
  keeps the full height), an upright phone's panel starts under the corner buttons (`cornerBottom()`), the top shine is a fading
  texture (`shineTex`), a list that scrolls gets soft edges in the panel's colors (`edgeFades()` / `edgeTick()`), slim scroll bar.
  A row of logo tiles with no stars/medals yet drops the room kept for them (`bareTiles`). **Keys** ("Keys" section): arrows / Tab
  move a gold ring (`focusables()`, `stepFocus()`, `mainHit()`), Enter/Space press, left/right move a focused slider, other keys go
  to `screen.onKey`; a pointer hides the ring. The kit no longer calls preventDefault on arrows/Space while a canvas menu is open
  (Phaser ignores keys that are already prevented). Hooks `M.focused()`, `M.key(code, shift)`. Test `tests/test_menu_keys.py`.
- **Loading cover picture**: Bop + the five balls, one SVG per variant inside css/style.css; regenerate with `node tools/make_boot_cover.js`
  after changing Bop (arcade/mascot.js), never by hand.
- **Home button + controls card** (Nov 20, Keith): the corner home button (`.ar-back`, z 36) sits above every menu (HTML overlay
  z 30, canvas menu z 32) so it always works (test `tests/test_home.py`). Every kit game shows the **controls card** (`showControls()`
  in shared.js: the first `config.controlsSteps || 4` how-to pictures) each time a round starts; the game is frozen until a tap/key.
  Not on Start over (`startLevel(lv, true)`) or Friends levels (`fr-`). A game can delay it with `controlsCard: (g) => false` and
  call `g.showControls()` later (Potion Quest: after "Pick your hero"). Headless tests skip it (`navigator.webdriver`) unless
  localStorage `kidsArcade.testControls` is set (`tests/test_controls.py`).
- **`arcade/kit.js` = `Arcade.start`** (Dec 23, visual plan Phase 6): the game engine (loop, canvas, input, pads, menus, results,
  Show me, Star Road screens...) moved out of shared.js unchanged. A game page loads `../arcade/kit.js` RIGHT AFTER shared.js (a new
  game page must too); pages that aren't games don't. kit.js borrows shared.js's helpers from `Arcade._kit` (built at the end of
  shared.js): a new outer helper that start() needs must be added to BOTH the `_kit` list there and the `const { ... } = Arcade._kit`
  line at the top of kit.js. When this file says "shared.js" about anything inside `start()` (Show me, the Star Road screens,
  `finish()`, `showControls()`, `config.film`...), it is in kit.js now. `tests/test_speed.py` checks who loads it.
- **Speed + battery** (Nov 24, new plan point 9): `arcade/rexui.min.js` is OUR small build (`tools/make_rexui.py`, entry
  `tools/rexui/entry.mjs`: only roundRectangle, roundRectangleCanvas, sizer, fixWidthSizer, overlapSizer, scrollablePanel,
  slider; a menu that needs another Rex part must add its Factory import there and rebuild) and `phaser.min.js` is Phaser's
  arcade-physics build (no Matter). Swiper is loaded by `stickers/book.js` only for the fallback book. **Pacing** (canvasmenu.js
  "Pacing"): the menu draws every frame only while `busy()` (a screen just built, a finger down, a wheel / glide, a `live` row),
  else at most ~30 a second (`fps: { limit }` + `game.loop._limitRate`); `ArcadeMenus.pacing()`. The kit loop (shared.js, end of
  `frame()`): a `paused` game is drawn once a second (at once after `resize()` / a state change: `redrawNow`), `menu` / `over`
  30 a second, under a title screen (`ArcadeMenus.covers()`) not at all, `play` + "Show me" every frame. **The nap** (Nov 24, later
  run, in "Pacing"): no touch / key / mouse move for `ArcadeMenus.napAfter` (40 s) = 10 a second (`ArcadeMenus.napping`, `poke()`). Counters `Arcade.perf` (`draws`, `menuFrames`). Test `tests/test_speed.py`
  (library sizes, every page's first menu in time, the pacing, the font preload). **Font preload** (Nov 25): each page with canvas
  menus has an inline `<script>` right after the css/style.css link that writes 2 `<link rel="preload" as="font" crossorigin>`
  tags, only when `location.protocol` is http(s) (from the disk a font preload is a CORS error); a new page copies it. Also (Nov 24): kit results with `rowsTop` (RC's podium) put NEW BEST! + the chips on one line (`cols`). Kit results (Dec 17): with a `medal` (no `rowsTop`) the medal and the stars (+ NEW BEST! or the score plaque) are ONE `cols` row: medal left, stars right, so a sideways phone / tablet shows the place + coins without scrolling (Turbo Bike); upright they stack as before. A results button row wider than ~760 board units (`btnW()`: Space's Checkpoint row, Piano's 5 buttons) keeps the word only on the `big` button; the others are pictures (`say` = the old label, same `attr`).
  Part 2 (Nov 24, night): a steady frame rate on older tablets. The game canvas is opaque (`alpha: false`: draw the whole
  picture; Dec 18: `alpha: !!config.layer3D`, only Bowling sets it, its 3D canvas sits under the game canvas); `Arcade.perf.cost()` / `.reset()` / `.flush` time a game's drawing, `tools/frametime.py` prints a table per game;
  lite drawing after 2.5 s of slow play in a row (`watchSpeed()`), and lite ignores `shadowBlur` on the game canvas (`g.glows()`);
  `Arcade.draw.layer()` / `.band()` copy only a still layer's painted rows (archery far/land, trail mid/ground, quest strips).
  Hoops: each machine's cage painted once (`cageFor()`, hook `__hoopsScene.cages()`), neon tubes in the hall, `glowDot()`
  sprites for bulbs / LEDs, only the hall front's two bands copied. Jungle: the sky painted once (`skyFor()`), strips at the
  screen's sharpness. Test `tests/test_frames.py` (lite timing, glows, `draw.layer`, a drawing budget per game). See arcade/README.md.
  On top (Nov 25, overlapping run): Jungle's tiles are painted once in strips (`drawTilesFast()` / `paintStrip()`, `STRIP` 8 tiles,
  `drawTiles(..., 'still' | 'live')`: jelly blocks stay live; a changed tile must call `forgetStrips(c)`; `__jungleScene.strips()` /
  `.stripsOff()`), cached `crystal()` pictures; Trail's `artSteps()` (a generator: far / mid / ground) + `buildAhead()` paints the next
  room one layer a picture (`__trailTest.art()`). Both in `tests/test_speed.py`. (Words cached as little pictures were measured
  slower in Chrome: not worth it.)
- **Menu speed** (Nov 30, Keith: "lag when pushing buttons in the garage"): canvasmenu.js `whenReady()` makes textures after
  `img.decode()` (an SVG's `onload` often waited ~115 ms; decode ~2 ms). `picJobs(screen)` = every picture a screen needs;
  `ArcadeMenus.prepare(screen)` loads them without drawing, and while `ArcadeMenus.dry` is on `open()` only prepares.
  The kit's `getReady()` (shared.js, above `titleScreen()`) runs the next menus (title menu + levels, or `config.mainMenu`) dry
  while the tap-to-start screen waits (`ArcadeMenus.prepared` counts); a game may add `config.getReady(g)`. `ArcadeMenus.lastBuild`
  = { id, pics, draw } ms of the last screen. `screen.fit` now shrinks the TALLEST picture row, up to 3 tries.
- **Spoken how-to** (Dec 17, Keith: kids can't read): `arcade/voice.js` (`window.ArcadeVoice`), loaded by shared.js by itself
  (right after `ROOT`, same ?v=). `showControls()` calls `ArcadeVoice.howTo({ game, steps, touch, thumb, card })`, `closeControls()` calls
  `ArcadeVoice.stop()`. Words: the `LINES` table in voice.js, key `'<game id>|<step text>'` (string, or `{ say, keys }` for a computer);
  a step not in it is read tidied, so **when you change a how-to step's text, add its line** (`tests/test_voice.py` checks every card step
  has one). Picks the warmest local voice (`pickVoice`), a speaker button `.ar-voice` on the card says it again, other speech waits while
  it talks (Bubble School's question), music ducks via `Arcade.audio.duck(k)`. Setting: localStorage `kidsArcade.voice` = 'off' (Parent
  corner Device tab, `voice-on` / `voice-off`). Tests: `ArcadeVoice.said`, `.known(game, text)`.
- **Hold to hear** (Nov 27, 20-point plan #2): "Hold to hear" in canvasmenu.js, inside `tappable()`: a finger held `M.hearMs`
  (650 ms) without moving makes the thing say `spoken(it)` (= `it.say`, else its `label` / `name`, else the `SAY` table by attr; an
  id like 'bed-red' is read 'red bed'; locked adds "Not yet!"; `say: ''` = silent) with `M.say()` (speechSynthesis, quiet when muted);
  the lift after that doesn't tap. Not on `hold` buttons, `live` rows or sliders. A new picture-only button should get a `say`.
  Parent corner: `hear-on` / `hear-off` (`kidsArcade.parent.hear`, `Arcade.parent.hearOn()` / `setHear()`). Tests: `M.heard`, `list()`
  items have `say`; `tests/test_hold_hear.py`. While it talks a speech bubble (`SPEAK_PIC`, `speakBubble()`, depth 1000, preloaded in
  `build()`, faded by a setTimeout: tween `delay`s run short in the paced loop) pops up on the button; `M.bubbles` counts them.
- **Winter Wonderland** (Nov 28, 20-point plan #6): `Arcade.winter()` (shared.js, next to `season()`) = December - February;
  headless tests only see winter with localStorage `kidsArcade.testSeason` / `kidsArcade.testDay`. The snowy places are NOT in each
  game's main lists (counts, cups, unlocks and difficulty stay the same) and are added by `levels()` only in winter: golf `WINTER`
  holes w1-w3 (course `snow`, tab Snow; hole keys `ice` = ovals where the ball glides; bumpers drawn as snowmen, sand as drifts;
  hook `__golfWinter`), bike `WINTER_TRACK` w1 (theme `winter`, piece `drift` = a snowy `splash` (`splashIsSnow()`), deco `xmas`),
  fishing levels `frozen-relax/timed` (loc 'ice' + `frozen`: `ICE_HOLES`, `drawIceSheet()`, `castTarget()` snaps to a hole;
  `noStart`), archery `WINTER_LEVEL` w1 (kind `snowman`: the hat is the target, `drawSnowman()`, `hatsOff`; `noStart`).
  Presents (part 1): see `tests/test_winter_looks.py`. Test `tests/test_winter_places.py`.
- **Calm motion** (Nov 22, accessibility pass): `Arcade.calm()` (top of shared.js) = the device asks for less motion OR the Parent
  corner's This device -> Motion is Calm (`motion: 'calm'` in `kidsArcade.parent`, `Arcade.parent.setMotion()`; buttons `motion-auto` /
  `motion-calm`). Calm: `html.ar-calm` (css/style.css stops every CSS animation + transition), no GSAP pop-ins, no confetti, canvas menus
  skip pop-ins / hopping badges / pulsing big buttons / floating logos (`calm()` in canvasmenu.js), and games multiply screen shake by
  `Arcade.shakeK()` (0 when calm: space, quest, bike). A new game with a camera shake must do the same. `ArcadeMenus.texts()` lists the
  words on a canvas menu (color, outline, where); `tests/test_calm.py` checks each one's contrast against a screenshot.
- **"Show me"** (Nov 24, new plan point 6): `config.showMe = { secs, think(g, hand, t), moves }` (shared.js "Show me" section, above
  `startLevel()`): the first Play per player (`kidsArcade.showme`, `wantDemo()`) runs the real game with a see-through hand (`.ar-demo`,
  z 34; `hand.drag/tap/key/busy`, view coords; keys go to the visible pad button or a key picture `.ar-keycap`), then "Your turn!"
  and `startLevel(lv, true)`. While `g.demo` / `Arcade.demoOn`: `store.save()`, toasts, unlock / achieve, daily and `finish()` do
  nothing, and the save is put back (`restoreInto()`). Buttons `showme` on the Help + Pause screens; `g.showMe()`, hook `__showMe()`;
  headless tests only with localStorage `kidsArcade.testShowMe`. Done: hoops, golf, archery, abc. Test: `tests/test_showme.py`.
  Part 2 (Nov 24, evening): TWO hands (`demo.R` / `demo.L`, the left one mirrored, `.ar-hand.left`): a key goes to the hand on
  its pad's side (`keySide()`: one-thumb pads when those show; on a computer arrows = L, the rest R; the key pictures sit in two
  `.ar-demo-keyset`s), taps + drags are R's; each hand works through its own list. `hand.busy(side)`, `hand.holding(id)`,
  `hand.release(id)`, `hand.done()` (end now); a hand already resting on a button presses at once; `moves` / `keys` can be
  `(g) => [...]` and a move's `key` a function. `g.demo` is already true during `setup()` (bike: 1.2 s countdown). Games: bike
  (moves + `think` lanes, `demoLane`), jungle / trail / fishing (`demoThink()` in each; fishing's fish come fast while `g.demo`).
  `__showMe().left` = the left hand.
  Part 3 (Nov 24, night): rc (`demoThink()` above `thumbItem()`: right = Gas / the gift (the demo gets one at "Go!"; countdown 1.4 s),
  left = steering toward the road ahead; `showMe.sides = { ArrowUp: 'R' }` = which hand a key is on a computer), quest (`demoThink()`
  above `alive()`: no hero picker while `g.demo`, 2 potions; `hand.drag(..., 'L')` = the left finger walks, right = Bonk / Magic),
  space (`demoThink()` above `kidThink()`: relative drags behind the ship; intro 0.6 s). `hand.drag` takes a 7th arg `side`.
  A `buttons` row that misses one line by a few pixels closes its gaps (12 -> 5 at the least, Dec 18) instead of wrapping.
  Canvas menus drop keys queued while asleep (`M.open`) and a closed menu has no key listener (the Escape that paused RC used to
  reach the old track screen's onKey).
  Part 4 (Nov 24, late night): piano (`demoThink()` above "Pressing a key": taps the glowing key (`keySpot(k)`); two-hands songs:
  `hand.tap(x, y, 'L')` for the left-hand note ~0.22 s after the right one (one pointer in the game); Free Play: `DEMO_TUNE`).
- **The Star Road** (Nov 24, new plan point 8): `config.looks = { kinds: ['hat', 'trail'] }` (shared.js "The Star Road": the
  catalog `Arcade.looks` = `HATS` / `TRAILS` as SVG, `drawHat(ctx, id, x, y, headW, tilt)` draws a hat from a cached picture;
  inside `start()`: `starRoad()` (8 looks, first at 2 stars, steps <= 8, all by 3/4 of the stars), `checkLooks()` (at start + in
  `finish()`; `save.looks = { best, got, fresh, hat, trail }`, `best` never goes down; nothing during the demo), `looksScreen()`
  (screen `looks`: a `cols` row Hats | Trails, tiles `look-<id>`, picked = worn, locked = stars needed), `newLookScreen()` (screen
  `newlook`, buttons `wear` / `ok`, then the results; headless tests only with localStorage `kidsArcade.testLooks`). Title menu button `looks` (round `badge` = NEW), chips "stars/next" on the
  title + results. In a game: `g.looks.hat`, `g.looks.trail(x, y, { to, on, key, always, angle, speed, scale })`, `info()`. New
  Particles shapes `heart`, `bubble`. Games: jungle (hat in `drawHero` `o.hat`), golf, hoops, space (trails); part 2: trail (trails only), quest
  (`Art.hero` `o.hat` replaces the hero's own hat; trail bits in `lookFx`, world space), fishing (hat in `drawAngler()`, trail on the lure);
  archery keeps its own older hats + arrow trails. Test `tests/test_looks.py`.
  Part 3 (Nov 24, night): bike (`drawBike` opt `hat`; trail from the back wheel, screen-space `always` + `angle`), rc (trail in
  `driftTick()` = your car only, to `fx`; RC has its own main menu, so the kit gives `g.looks.screen(back)` / `.fresh()` / `.next()` /
  `.stars()`; button `looks` on `rc-main`). Test `tests/test_looks_more.py`.
  Part 3b (Nov 24, night): a 3rd look kind `color` (`looks.COLORS`: bubblegum / ocean / sunset / galaxy (`twinkle`),
  `Arcade.looks.colorAt(id, t)` glides between a look's `colors`; `g.looks.paint(t)` = the color to paint with or null,
  `g.looks.colorId`, `g.looks.takeOff(kind)` (the Bike Shop + RC's My Car paint picks call it), headings `looks.NAMES`; 3 kinds =
  narrower Looks columns): bike (`kinds: ['hat', 'color', 'trail']`, paint in render + the progress dot) and rc (`['color', 'trail']`;
  the update tick sets `player.color` + drops `player.fx`, drawCar paints `c.isPlayer` with it, Galaxy twinkles). Test `tests/test_looks.py`.
  Part 4 (Nov 24, latest): the tapping games: `g.looks.splash(x, y, { to, count, angle, spread, speed, scale })` = a one-off puff
  of the worn trail's bits. abc (trail follows the finger / mouse, `key: 'finger'`; a puff in `tapAt()`; the right bubble bursts
  into it in `tapBubble()`), piano (`press()` + tune playback: the trail sparkles up out of the key; not in Listen). Test
  `tests/test_looks_tap.py`.
  **Winter presents** (Nov 28, 20-point plan #6 part 1): `winter: true` looks at index 4 of HATS / TRAILS / COLORS (woolly, snowflakes,
  frost), never on the Star Road; in winter (`Arcade.season()`, shared.js now; mascot.js no longer has it) `finish()` -> `checkLooks(true)`
  gives them (`looks.giftsFor()`, `winterNow()` = false in headless tests unless `kidsArcade.testDay` / `testSeason`); the Looks screen /
  Sticker Book (`giftsOf(game)`) / My House show them while winter or once got. See arcade/README.md. Test `tests/test_winter_looks.py`.
  Part 5 (Nov 24, newest): looks OUTSIDE the games. `Arcade.looks.GAMES` (game -> kinds; must match each game's `config.looks.kinds`,
  the test checks; archery isn't in it), `roadOf(game)`, `gotIn(game)` (= `games[game].looks.got`, filled in when the game runs
  `checkLooks()`), `owned(kind)` (earned in any game), `puff(particles, trailId, x, y, o)`. My House: nav tile `looks` -> screen
  `house-looks` (tiles `hat-<id>` / `trail-<id>`, footer `back`), saved as `house.wear = { hat, trail }` (`myWear()` only returns
  looks the player has); `animalBody(p, hat)` + `hatOn()`; the trail puffs on a hop (`trailPuff()`, `rparts` drawn over the room) and
  follows a dragged animal (`dragTrail()`); Friends' `hm.who` carries `hat` / `trail`. Sticker Book: footer button `looks` -> screen
  `stickers-looks` (tiles `lgame-<id>` = play, `look-<game>-<id>`, footer `back` / `home`) and `stickers-look` (`close`, `play`);
  hook `__bookLooks()`. `__houseState()` has `wear`, `puffs`, `bits`. Test `tests/test_looks_book.py`.
- **Characters that move** (Dec 16, visual modernization): `arcade/motion.js` (after shared.js on every kit page; a new page needs the tag);
  how to use it: arcade/README.md "Characters that feel alive". Jungle: `heroPose(state, ph, t)` = the numbers, `animateHero()` each step ->
  `hero.pose` / `hero.turn`, `drawHero` opts `pose` / `turn` / `lid` / `lookX`; hooks `__jungleState().hero`, `__heroShot(name)`. Critters (Dec 17): `critterLife(cr, dt)` (from `critterTouches()`) sets `cr.face` (glides to `dir`), `turnT`, `surp`, `sees`, `look` (`CRITTER_SEE`); drawCritter draws them (+ breathing, jelly `squish`); looks only. Sunbeams: `drawSunbeams()` (forest world, not twilight; `BEAMS`, one painted `beamPic` per color), `__jungleScene.beams()`. Grass: `drawGrass()` (forest only, called after `drawWind()`; blades on top of '#' tiles, live, lean away from the hero + critters; the strips no longer paint tufts), `__jungleScene.grass()`. Vines: `drawVines()` (forest, under an 'L' with air below, about 2 of 3; `vineState` springs pushed by the hero's box + `p.vx`, cleared in `setup()`, reset when out of sight), `__jungleScene.vines()`. Waterfall: `drawWaterfall()` (forest, between strips f1 and f2; `FALL` = where in its 1700-wide strip; cliff = strip 'fw', water live on top), `__jungleScene.fall()`. RC: `carLife()`
  (only looks, never the driving) -> `c.live`, `drawCarShape` opts `spin` / `steer` / `lean` (a new car style calls `up()` after its wheels);
  skids have a 5th number = when. Bowl: states + 'replay' (`wantReplay`, `S.rep`), `bake()` / `copyOf()` / `GL.mirror` (reflections; off in lite),
  `__bowlTest.gpu()`. Test `tests/test_motion.py`. Jungle's level start (Dec 17): `film` / `FILM_T` + `D.filmIntro` in render (not after "Nice try!", not in Show me; name only on a new level), `__jungleState().film`; the level-clear moment (`winAt` = now() in `win()`, render lifts the balloon + puffs into `g.particles` on the real clock because the kit stops steps once a round is over; `cleared` / `clearPuffs`). Diagnostics: `arcade/devtools.js`, only with `?debug`.
- **Game feel / juice** (Nov 22, new plan point 3): every kit game has `g.juice` (`makeJuice()` in shared.js, above the
  drawing helpers): `squash(key).hit(a)` springs (`.apply(ctx, x, footY)`, `.sx/.sy`), `dust`, `sparkle`, `poof` (shapes `puff` +
  `ring` in Particles; `to:` a game's own Particles), `stop(sec)` (the loop skips game steps: a tiny pause), `flash`, `shake` (the
  kit translates the picture in `drawFrame()`), `pop(key)` + `size(key)` (numbers that boing); new sfx sparkle / poof / clang /
  thud / plink. Calm motion: squash x0.35, no flash / shake, fewer bits. `__game.juice.info()` counts each use. See "Game feel"
  in arcade/README.md. Done: Hoops, golf, abc, jungle (hero = `squash('hero')` -> `p.sx/sy`, `dust(g, ...)`), trail (`gref`,
  `puff()` / `landed()`), quest (`squash(who)` springs per hero / foe drawn by `squashed()` in render, `feetDust()`; `S.shake` is gone,
  use `G.juice.shake`; hook `__questTest.ouch()`), bike (`squash('bike')` drawn round the wheels in render; a tumble = `juice.shake`, the
  old `shake` is only the top-speed rumble; `pop('coins')` / `pop('heat')`), rc (`squashCar(g, c, a)` sets `c.sq`; drawCar scales the car's
  own frame by `(sq.sy, sq.sx)` so it squashes along the way it points; world bits go `to: fx`; pops `lap` / `item` / `stars` / `rush` /
  `hearts`), space (`e.sq` / `boss.sq` = a spring per enemy / boss, drawn in render; `squash('ship')`; pops `score` / `lives` / `combo` /
  `weapon`; its own `shake` stays for roars). Every arcade game has it now. Test: `tests/test_juice.py`.
- **Bouncy menus** (GSAP, Nov 20): every page loads `arcade/gsap.min.js` before shared.js. The kit's `show()` calls `popIn(panel)`
  (`Arcade.popIn`, also the hub's game boxes): the panel pops, then `POP_KIDS` (tiles, menu pictures, buttons) bounce in one by one;
  pressing any `SQUISH` element squishes what's INSIDE it + `.ar-pressed` (never scale the button itself: taps near its edge would miss, Keith Nov 20). Off when the device asks for less motion (tests that measure layout right after a menu
  opens use Playwright `reduced_motion='reduce'`, like test_hub.py). The **Sticker Book** is a canvas menu (Nov 21, "Canvas menus" section at the end of
  `stickers/book.js`): screen `stickers-book` (`tab` = the spread; top = count chips + page dots; each game page is a row with
  `bg` = a colored card: tile `game-<id>` (tap = play) + tiles `sticker-<id>` (new = `picked`, not yet = `color` + hint `meta`);
  footer `prev` / `home` / `next`; `onSwipe` + arrow keys turn pages; 2 pages a spread, the Surprise page alone) and
  `stickers-one` (one sticker big; `close`, `play`). The Swiper book is only the fallback without Phaser. `__bookShow(id)` opens
  a sticker's spread, `__bookState()` (`spread`, `spreads`, `canvas`). Canvas-menu bits added for it: `screen.top` can be a list
  of rows, any row can have `bg` (a colored card), tile `color`, `screen.onSwipe(dir)`; dim buttons use Rex's local alpha.
  **Resizes** (Nov 21, Keith's Android "RC menu isn't working"): `refit()` in canvasmenu.js waits 120 ms, never redraws while a
  finger is down (`fingers`; Android's browser bar resizes the page mid-tap) or when the size didn't change, and `fit()` calls
  `game.scale.refresh()` after setting the canvas's CSS size (otherwise Phaser maps taps with the wrong scale). Test: the
  "android" part at the end of `tests/test_rc_menus.py` (a resize between touchStart and touchEnd).
- Maze game: `maze/index.html` + `maze/maze.js` (mazes are generated, not drawn; the
  shapes, themes, sizes per difficulty and friend/treat pairs are lists in `maze.js`;
  key/door/gems are placed by `placeExtras()`; **bridges** (Nov 22, `bridgeCount()`, from level 3): a bridge cell is two spots,
  `"x,y"` = over and `"x,y,u"` = under (`isUnder`, `cellOf`, `resolve(from, k)` picks over/under for a finger; `makeMaze()` joins
  each side pair through the bridge first, so both are always used; `drawBridge()`, `overTrailEl`, hero class `under`)). **Cheeky treat** (Nov 22): `isChase(lv)` (level >= 4, every 3rd), `chaseHops()` (1 little/Easy, 2 Normal, 3 Challenge), `maybeHop()` after every step moves `goal` 3-5 steps away (never bridge/start/key/locked), `#goal.cheeky`; state `chase`, `hopsLeft`. Progress saves under `kidsMaze.v1`.
  **Maze Maker** (Nov 22, "The Maze Maker" section near the end of maze.js): the map's footer button `make` opens screen `maze-mine`
  (tiles `made-0..2`, footer `back`); a tile opens the maker (`openMaker(slot)`, `body.making`: the top bar hides, `#makerBar` buttons
  `#mk-dig/erase/friend/treat/gem` + `#mk-back/undo/dice/paint/clear/play`). Dragging digs `mk.links` ('x,y|x,y'); saved in
  `saved.made[slot] = { n, p, s, g, gems, t }`. `playMine()` plays it (`made = { slot, t }`, `body.playmine`: `#editBtn` replaces
  `#shuffle`, `curShape()` = `MINE_SHAPE`, `curTheme()`); a made maze never changes stars / done / top. Hooks `__mazeMaker`
  (`state()`, `spot(k)` = screen px, `saved()`). Test: `tests/test_maze_maker.py`.
  Nov 19 upgrade: 8 shapes, 7 `FRIENDS` (each has `need` = mazes finished before it can be picked; Nov 21, last run: 10 friends,
  + penguin / frog / owl at 15 / 18 / 21, and each has `call` = its own notes, `friendCall()`, played on pick + win), a 5th theme
  `cave` (`dark: true`: on Normal/Challenge for big kids an SVG mask hides the maze except where the lantern has been,
  `light()`), the "stuck?" sparkle (`resetIdle()`, 15 s / 9 s for little kids), and the **map** (`openMap()`: friend picker
  incl. dice = take turns (`saved.buddy`), the difficulty dots, one stone per maze up to `saved.top`; tap = replay).
  The map is a canvas menu (Nov 21: `openMap()` builds screen `maze-map`: tiles `buddy-mix` / `buddy-<id>`, stones `level-<i>`,
  footer buttons `back` / `diff`; `screen.scrollTo` opens it at the current stone). Non-kit pages using canvas menus load the
  3 script tags themselves and get `.ar-cmenu` from `css/style.css`; they set `ArcadeMenus.lockIcon` if they use `locked` tiles.
  Test hooks `__mazeState()`, `__mazeTest.route/step`. Test: `tests/test_maze.py` (taps the map with `tests/cmenu.py`).
  **Maze for two** (Dec 13, 20-point plan #16): `maze/duo.js` (loaded after maze.js, uses its globals: `makeMaze` with
  `noBridges`, `route`, `center`, `place`, FRIENDS, sounds; `window.MazeDuo` = { ICON, picker, start, stop, on }). Map tile `two`
  (in the buddies row) -> screen `maze-two` (a `cols` row, tiles `p0-<friend>` / `p1-<friend>`, footer `back` / `go`;
  `saved.two`). `#duo` (body.duo) = two `.duo-half`s with an SVG each (`#duo0` / `#duo1`), everything in a `world` g that is
  `rotate(180 50 50)` for player 0 while upright (`layout()`, on resize; pointers use `world.getScreenCTM()`), the middle
  buttons `#duoBack` / `#duoAgain`. Each half has its own pointer (`p.drag.id`), so two fingers work at once. `arrive()` =
  place 1 / 2 + a cup (`.duo-badge`), the other gets the sparkle help after 3 s; both = `#duo.both`, `saved.duo++`, daily win.
  N: little 6, easy 7, normal 8, challenge 9; roomy shapes only, way >= 1.6 N. maze.js ignores its keys + idle help while
  `duoNow()`. Keys W A S D / arrows in screen directions. Hook `__mazeDuo` (state / route(i) / spot(i, k) / step(i, k)).
  Test `tests/test_maze_duo.py` (CDP two-finger touches).
- **Music for coloring + maze** (Nov 22, off by default): `Arcade.pageMusic(btn, SONG, isOn, setOn)` (end of shared.js) makes a
  page's `#musicBtn` an on/off switch (saved as `saved.music` in the page's own save), plays the song after the first touch, pauses on
  a hidden tab, and overrides `applyVolumes` while on (like the Jukebox: plays with the hub music off, muted still wins). Returns
  `{ toggle, icon, isOn, on, mood, stinger }`. Songs: `COLORING_SONG` (coloring.js; the picker's footer has a `music` button too)
  and `MAZE_SONG` (maze.js; `musicMood()` muffles it in dark caves). Both are in `tools/make_jukebox.py`'s GAMES. Hook `__pageMusic()`.
- **Magic crayons** (Nov 21): the wand button (`#magicBox`, `saved.magic`) opens a 3rd crayon box. Each is listed in
  `ColorArt.MAGIC` (render.js: `grad` = a blend, `tile` = a 40 x 40 repeating picture, `main` = the plain color for brush
  lines / stickers / the size dots). A part's color is saved as `'~<name>'` (e.g. `~dots-pink`); `setFill()` keeps it in
  `data-f` and puts `ColorArt.magicCSS()` in `--fill` (+ `--fillp: url(#mg-<name>)` for the banana's SVG path, the page has
  hidden `<defs>`); `pageSVG()` adds `magicDefs()`. Fills make a "bloop" (`pop()`), magic ones twinkle (`twinkle()`).
  `css/style.css` styles the kit's `.ar-toast` for pages without arcade/shared.css (coloring, maze). Glossy since Dec 17 ("Glossy news" in both files: gold rim, `::after` shine, the icon pops in with `ar-toastpop`): change both together. On a short sideways screen (max-height 500) shared.css makes it smaller (132 px wide) so it fits left of a results box.
- Coloring tools (fill, brush, eraser, stickers), undo/redo, auto-save and the gallery live
  in `coloring/coloring.js` (saved under `kidsColoring.v1`). The picker and "Done!" are canvas menus (Nov 21, "Canvas menus"
  section near the end of coloring.js): screen `coloring-pick` (top row tabs `tab-animals/fruit/things/gallery`, tiles
  `page-<id>` / `art-<n>`, footer `home` + in My pictures `remove` (then tap a picture twice)) and `coloring-done` (`hang`, `ok`);
  the HTML picker / `#done` are only the fallback without Phaser. Test hook `__coloringMenus()`. Stickers are a list in `coloring/render.js`
  (`$C` = the color a child can change with the fill tool; a placed sticker saves it as `c`). Coloring the last
  part (the sky doesn't count) pops up "Done!" (`celebrate()`): hang it on the wall (= save to My pictures) or keep coloring.
- **My pictures in IndexedDB** (Nov 27, 20-point plan #5): `coloring/gallery.js` (`window.ColorGallery`, on top of `arcade/idb-keyval.min.js`;
  loaded by coloring + house): `load(saveKey)` (Promise; moves an old localStorage `gallery` over, deleting it only after `set()`
  worked), `save(saveKey, list)`, `mode` 'idb' / 'local' (no IndexedDB = the old localStorage way, max 60), `MAX` 300; IndexedDB key
  `gallery:<coloring save key>`. coloring.js: `persist()` leaves `gallery` out of localStorage once `galleryReady` (big storage) and
  saves the list only when it changed; until the load answers the old list shows (and a picture hung up meanwhile is merged).
  My House: `myGallery` (loaded at start, then `redraw()` if in the Art Room). `Arcade.profiles.remove()` deletes the key with plain
  IndexedDB (`forgetPictures()`). Hooks `__coloringMenus()` (`storage`, `ready`, `moved`, `ids`), `__houseState().pictures`. Test `tests/test_gallery.py`.
- `coloring/render.js` (`ColorArt.pageSVG(page, state)`) draws a page + its colors as SVG; My House uses it for the
  Art Room's picture wall (the 6 newest pictures in My pictures). The test checks it draws every page.
- Coloring pages are HTML/CSS shapes in `coloring/animals.js`, `fruit.js`, `things.js`, styled by
  `coloring/pages.css`. Each colorable shape has `class="r"` and takes its color from `--fill`;
  brush lines and stickers go on a see-through SVG (`.art-layer`) on top. Saves are `v: 2`
  (fills from older SVG-era saves are skipped).
- **Players**: `Arcade.profiles` (top of `arcade/shared.js`) holds the players. Every save key gets
  the player's id added (`kidsArcade.v1.p2`; player 1 keeps the plain names). Any new save must use
  `Arcade.profiles.key('name')`. Each player has an age preset (`Arcade.profiles.age()`: `little` 3-5 / `big` 6+);
  little kids always get Easy and games add help via `g.little` (see `arcade/README.md`). Favorites are `Arcade.store.isFavorite/toggleFavorite`; the hub's "play again" row is `Arcade.store.recent()/markPlayed(id)`.
- **No hub tabs** (Keith, Nov 22: "categories can go away"): the hub shows every game in `GAMES` (top of `index.html`) in one list, hearted ones first (`shownGames()`).
- **The hub is a canvas menu** (Nov 21, "Canvas hub" section near the end of `index.html`; the HTML hub is only the fallback
  without Phaser, hidden by `body.cm`): screen `hub` (no tabs since Nov 22; rows = logo, Daily Surprise tiles `daily-say` /
  `daily-go` (`daily-game` once done) / `daily-prize`, play-again `recent-clock` + `recent-<id>` (All tab), game tiles
  `game-<id>` (Nov 23, Keith: "work on the logos, no titles under them": `logo: true` tiles = `logoTile()` in canvasmenu.js, the game's badge as a shiny app icon (`iconPic()` in index.html), no name, stars / medals / heart on a white pill under it; `label` keeps the name for tests), buttons `grownups` (goes to `parent/`, whose door asks for the 3-second hold) + `addhome`; the bar `who` `daily`
  `book` `house` `juke` is ALWAYS the footer (Nov 22, Keith: "way too much on it": no play-again row any more, tabs are one row of
  pictures without words (round row `size`), small logo, hidden on a sideways phone). **Hearts**: `hearts` in `hub-players` turns on heart
  mode, then a game tile toggles its heart (`picked` = hearted), the yellow `hearts` button on top of the hub = done. Screen `hub-players`:
  tiles `player-<id>`, `add`, the player's switches `music` / `age` / `hearts`, buttons `edit` / `close`. The player editor stays an HTML box (`#players`, it has a name to type); the canvas menu closes while it's
  open. `__hubState()` adds `canvas`, `screen`, `hearting`, `nav` ({fresh, coins}), `mascot`. **Bop** (Nov 25, plan point 10): the hub's top row is `{ t: 'mascot', logo, parts: Arcade.mascot, bubble, hello, attr: 'mascot' }` (`mascot()` in canvasmenu.js: pieces pinned in one overlapSizer, moved by `place()` from a `pose`; hello = hop + wave, then the right arm points at the bubble = today's `D.gift(done)`; tap = `dailyScreen()`; hello once a visit (`bopSaidHi`); not in heart mode / on a sideways phone; Calm = just pointing). **Seasons** (Nov 25): the hub screen has `season: Arcade.season()` (by month; tests: localStorage `kidsArcade.testSeason` = a season or 'off', or `kidsArcade.testDay`): `seasonFx()` in canvasmenu.js = falling snow / leaves / petals / rising bubbles (particles with a `deathZone` inside the panel, moved just above the panel's background with `scene.children.moveAbove(o, topShine)` so they stay behind the tiles; none in Calm / lite) + a still rim decoration (winter snow cap `snowCap()`, else corner clusters `ss-c-<season>`); the mascot row's `dress` = `Arcade.mascot.dress[season]` (a 200 x 220 piece over the body). `ArcadeMenus.seasonInfo`, `__hubState().season`; test `tests/test_seasons.py`. His art: `arcade/mascot.js` (body 200 x 220, `lids`, `armL` / `armR`, `bubble(svg)`). `ArcadeMenus.mascotInfo` = { waves, blinks, pointing, bubble }. NOTE: the menu's paced loop gives Phaser's `scene.time` no time, so timers in canvas menus must be tweens (`every()` in mascot()), not `time.addEvent`. Test `tests/test_mascot.py`. **Tile previews** (Nov 25, plan point 10 part 3): each hub game tile item has `preview` = `Arcade.previews.build(id)` (`arcade/previews.js`: parts cut out of the game's badge text (`cut: [from, to]`, `wrap`, `pivot`, `at(t)` = moves; every part must be at rest at t = 0 and 1) + `over` = `iconPic('')`; none in heart mode); canvasmenu.js "Tile previews": `previewAdd()` from `logoTile()`, ONE tile at a time in turn (`previewNext()`, `M.previewGap` / `M.previewFirst`), only tiles in sight, painted on a canvas texture `pv-<id>-<px>` by `paintPreview()` (`M.paintPreview`) that stands in for the icon, then back; not in Calm / lite / nap / finger down; pictures loaded only at its turn. `ArcadeMenus.previewInfo`, `.previewTiles()`. A badge edit must keep each preview's `cut` strings (the test notices). Canvas menus ignore taps whose DOM target
  isn't the menu canvas (`onCanvas()` in canvasmenu.js), so HTML boxes on top (editor, "All done" wall) never press what's under them.
- **Shared countdown** (Dec 17, visual plan): `Arcade.draw.countdown(ctx, x, y, left, { size, after })` (shared.js, above `shadow`) draws
  3 / 2 / 1 / GO! (pop, ring, glow; Calm = plain) and returns the word drawn; `after` = seconds since GO (it shows until 0.8). Used by bike
  (`lastCount` in `__bikeState()`) and rc (under the traffic light, `__rcState().lastCount`). `Arcade.draw.filmIntro(ctx, W, H, t, after,
  { name, until })` = the bars + a name plate around it (drawn under the HUD; `intro: { on, name }` in both hooks; the name only when the
  level id differs from the last race, `introLast`). Bike's computer riders start `START_STAGGER` px behind per lane away from yours.
  Test `tests/test_countdown.py`. Also ski (`S.film`, `FILM_T` 1.8 s from the hill's start, name only on a new hill; `__skiState().film`) and space (`startFilm`, bars during the intro, no name: the banner shows it; `__spaceState().scene.startFilm`); checked in tests/test_countdown.py. Bike's look down the road: `PEEK` 900 px, `peekAt(t)` (hold `PEEK_HOLD`, glide back over `PEEK_BACK`), only with the name plate and not in Calm (`__bikeState().intro.peek`). RC the same (`PEEK` 700 along `T.main`, `peekCam()` after `follow()` in the countdown; not in battle; `__rcState().intro.peek/.off`).
- **The film look everywhere** (Dec 20, visual plan): `config.film = { y, name(lv), start }` + one `g.filmBars(ctx)` call before the score (shared.js, above `g.juice =`):
  a NEW level (`film.last`) = bars + name plate from the game's first picture, gone after 1.9 s or at the first touch / key; state 'over' = the bars close in.
  Not on Again / Show me / `fr-`. `g.filmNaming()`, `g.filmShut()` (replays with their own bars), hook `__game.filmInfo()`. Hoops, golf, archery, fishing, bowl, claw (no
  name: its sign), feed, abc (tracing: no name), quest (after the hero picker), piano (`start: false`). The others call `filmIntro` themselves. Test `tests/test_film.py`.
- **New best moment** (Dec 17, visual plan): shared.js after `finish()`: `bestMoment(result, newBest, before)` (only on canvas-menu
  games, not in Calm, not when `config.bestMoment === false`; a time needs a win and an old time, a score an old score > 0; headless
  tests only with localStorage `kidsArcade.testBest`) sets `bestMo`, `drawBest()` draws it over the game (from `drawFrame()`), and
  the results wait `BEST_MS` (1.7 s) longer. `g.bestInfo()` = { shown, last }. Test `tests/test_best_moment.py`.
- **Space boss entrances** (Dec 17, visual plan): `startBoss()` sets `intro = { t, dur, kind, name }` (not in Calm / demo, then the old
  `banner` is used); `drawIntro()` (after `g.film.hud(ctx)`, before the score) = film bars + the name plate; the landing calls
  `g.film.push()`. Hook `__spaceState().scene.intro / .intros / .film`; test_space checks it.
- **Shared camera** (Dec 17): `g.cam` (`makeCam()` in shared.js, above `makeJuice`): `g.cam.follow(dt, x, y, { vx, vy, lead, max, soft,
  leadSoft, hold, box })` = soft follow (exp, the same at any frame rate) + a gliding look-ahead + edges; `reset(x, y)`; Calm = half the look-ahead.
  Bike's `follow(g, dt)` (lead 0.4 s of the speed over 260, max 130, held in a loop; `__bikeState().camX`), ski's `moveCamera()` (x only).
  RC keeps its own `follow()`. Tests: test_motion, test_bike.
- **News toasts** (Dec 17): `Arcade.toast()` (shared.js) in a kit game (`start()` adds `body.ar-kitgame`) slides in at the LEFT below the home
  button and the games' score rows (150 px down), smaller (shared.css "In a game"), so it never covers a game's words in the top middle; pages without the kit (hub, coloring, maze)
  keep it top middle. `.ar-toast` is `pointer-events: none` everywhere. Checked in `tests/test_stickers.py`.
- **Sound effects (ZzFX)** (Dec 14, 20-point plan #17): `arcade/zzfx.js` (ZzFX 1.4.0's `buildSamples` only, plain script, no
  AudioContext of its own) + `arcade/sounds.js` (`ArcadeSounds.kit` / `.games[<id>]` = recipes: lists of ZzFX layers, the numbers
  explained at its top; `.trim` = loudness trims) are loaded by EVERY page before shared.js (a new page copies the 2 tags).
  `audio.sfx(name, opts)` (shared.js "Sound effects made with ZzFX"): the game's set (`useSounds(config.id)` in `start()`) -> the
  kit's -> `sfxClassic(name)` (the old oscillator sounds). Samples made once (`zzCache`, `zzWarm()`), played through `sfxGain`.
  Parent corner `sounds-new` / `sounds-classic` (`Arcade.parent.soundsStyle()`). After changing a recipe: `python3 tools/listen_sfx.py
  <kit|game> --trim` (matches the classic loudness; also mp3s in tests/out/sfx/). `tools/sounds.html` = side by side for Keith.
  `audio.renderSfx(name, style, game)` records one (tests). Test `tests/test_sfx.py`. Sets: every arcade game but piano / coloring / maze
  (Dec 15: part 2 added bike, hoops, golf, archery, trail, quest, fishing, feed, claw, bowl, ski). Building blocks at the top of
  sounds.js (part 3, Dec 16: a game never beeps with `g.tone()`: its own sounds are in `more` there, `name: [recipe, classic version]` ->
  `ArcadeSounds.classic[game][name]`, played with `g.sfx(name, { rate, vol })`; the maze calls `sound(name, opts)`; test_sfx checks): `air()` (noise rush), `knock()` (wood), `tine()` (metal / glass), `drops()`, `later(L, sec)`. `ArcadeSounds.lift[set][name]` =
  dB a sound may be louder than its classic one (the classic whoosh / swish were nearly silent); the trim tool adds it, the test
  checks it stays quieter than a coin. A new game: add its set + its name in `tools/sounds.html`, then `--trim`.
  **Real instruments in sound effects** (Dec 17): `real('glock' | 'marimba' | 'xylo' | 'vibes', ring)` in sounds.js turns layers into
  `{ band, f, vol, ring, z }`: `audio.bandSfx()` plays that note from arcade/band.js (loudness `BAND_SFX`, test_band checks), the ZzFX `z`
  until the recordings load and with "Classic sounds". The kit's star, sparkle and unlock use it.
- **Music**: songs are recipes with hand-written tunes (`tune: { A, B, C }`, `prog: [verse, chorus, bridge]`);
  see the comment above `songs:` in `arcade/shared.js` and the Music section of `arcade/README.md`.
  Games steer it with `g.music.mood({...})` and `g.music.stinger(name)`. Every new song needs a tune.
  **Nicer sound** (Nov 29, Keith: "nicer music", he picked "better sound"): `makeRoom()` = a real room (pre-delay, early bounces,
  a tail that darkens, different L/R); `musicBus()` adds an EQ chain (rumble cut, less boom, presence, softer fizz) and `bus.wide`
  = a stereo chorus (2 wobbling delays, L + R) that pads / leads / arps send to (`WIDE` in `voice()`); pads + bass go through
  `pumpOf(dest)`, which every kick dips (the "pump"); warmer `pad` (3 saws + a low sine), `bass` filter stays more open, snare sizzle,
  3-slap claps. `isLite()` (lite drawing or Parent "Fast") skips the chorus sends, the pad's extra voices and the sizzle (CPU).
  Keep a new instrument cheap: no per-note panners or waveshapers (measured ~15% each). `tick()` plans `AHEAD` (0.6 s) of music (Nov 30, Keith: music paused on taps);
  after a longer stall it skips the missed steps quietly (`_skip` makes `voice()` do nothing). Listen: `python3 tools/listen_music.py
  <name> arcade-1 rc-2` (mp3s + numbers in tests/out/music/). Test `tests/test_music_sound.py`.
  **Real instruments** (Dec 17, Keith: "can we upgrade the music somehow?"): `arcade/band.js` = recordings of a marimba, glockenspiel,
  xylophone, vibraphone and drums from VCSL (CC0), one mp3 as text, made by `tools/make_band.py <VCSL checkout>` (never edit by hand).
  `audio.loadBand()` loads it 1.2 s after the first `play()` (not in any page's script list); `voice()` then plays a recording for the
  kinds in `BAND_KINDS` (`bandNote()`), the home-made sound otherwise (still loading, failed, Parent "Classic sounds"). Loudness next to
  the old sounds is `BAND_GAIN` (measured by `tests/test_band.py`, which prints a table). Song instruments `glock` / `xylo` / `vibes` (kinds
  `lead-glock` / `lead-xylo` / `lead-vibes`) fall back to bell / marimba / pluck. `kalimba` (thumb piano, also `arpSound: 'kalimba'`:
  coloring, maze, feeding menu) falls back to pluck; its tines are hand-tuned, so make_band.py takes their sounding note per file and
  filters out the other tines ringing along underneath. `ocarina` (Dec 17) plays every `lead-flute` (and `lead-ocarina`): held notes LOOP
  (make_band.py LOOPED: index rows get [loop start, loop end], a cross-faded steady middle; bandNote sets src.loop) with a playbackRate vibrato. `harp` (folk harp, `lead-harp` / `arpSound: 'harp'`) falls back to pluck; the kit's
  `win` fanfare has a harp sweep under it (`real('harp')`, tests/test_band.py keeps it 3-15 dB under the fanfare).
  **Pile-ups** (Dec 17): `audio.sfx()` softens a sound when the same one started in the last 0.15 s (x0.8 each, down to
  0.4) and when more than 3 sounds started then (sqrt(3/n), down to 0.5) — `audio.pileUp(name)`. Bowling's strike is
  also softer at its call sites; tests/test_sfx_pileup.py keeps a strike's loudest moment near the win fanfare.
  **Boss music** (Dec 17): `audio.songs.boss` (a bouncy brass + kazoo march, fun not scary); `g.music.boss(true[, song])`
  switches a level to it (the old song fades, the 'boss' stinger plays over its intro), `g.music.boss(false)` goes back.
  Resume keeps it; a new level starts on the level's song. Potion Quest uses it for its 5 big bosses (`boss: true` waves,
  not the sub-bosses); a boss at the end of a place ends on the boss song. tests/test_boss_music.py.
  `audio.duck(k)` (0 normal .. 1 quietest, glides ~0.2 s) turns down only the music, on top of the music volume: for a voice talking over it
  (arcade/voice.js). It's the `talk` gains in `musicBus()`; the level is kept and applied to a bus made later. Leaving a page with `Arcade.goTo()` fades the music out with the purple room.
- **Space Defender** is three files: `space/data.js` (sectors, mini/big bosses, songs), `space/art.js`
  (every drawing: your ship `drawShip()` (Nov 22), enemies, bosses, the Chimera, weapon icons; `part()` = fill + shade + shine + outline;
  `tools/preview_space.py` shows ships + enemies; the menus' ship pictures are `shipSVG()` in space.js) and `space/space.js` (rules, the 20 WEAPONS list,
  boss ATTACKS, the Chimera phases). `__game.play(SpaceData.SECTORS[i])` starts a sector in tests.
  **Cloud Park** (Nov 24, plan point 7): `SpaceData.STARTER` (id `s0`, `starter: true`, theme `puff`, song `cloud`) is NOT in
  `SECTORS` (so nothing that counts the 10 sectors changes); `levels()` puts it first, never locked, `noStart` for big kids (Play
  skips it once they've played). `setup()` softens `K` for it; a bump in `updateEnemies()` pops the robot instead of a bonk. Its
  bosses `MINIS.babyBob` (acc `propeller`) + `BIGS.cloudy` (`ART.BIG.cloudy`) use the gentle ATTACKS `lazy` + `drizzle` (bullet
  kind `drop`); Endless skips them. Trophy `cloud`. Hook `__spaceTest.bobber()`. Test `tests/test_space_starter.py`. Menu backdrop (Dec 17): with no sector, render calls `drawMenuSpace()` (real clock, still in Calm); hook `__spaceMenuBg()`. (Dec 17) A won sector closes with film bars: `endAt` (set in `winSector()`, the Chimera's a second early), drawn on the real clock in render, `__spaceState().scene.endFilm`.
- **Picture tests** (Dec 24, visual plan Phase 7): `tests/test_pictures.py` = `SCENES` (hub, hub-phone, coloring, maze, `<game>-title`,
  `<game>-play` = level 1 after 2.5 s untouched, `<game>-robot` = 6 s of the `ROBOTS` pretend child) shot on Playwright's pretend clock
  (`page.clock.pause_at`, then `run_for(100)` steps: the same frames on a fast or slow computer), seeded `Math.random` (`__seed(7)` right
  before `__game.play(level 1)`), season off; compared with `tests/pictures/<scene>.jpg` at 160 x 100, lone pixels ignored (3 x 3 erode),
  patches > 0.2% or single pixels > 3% fail. **A change that SHOULD look different: look at `tests/out/pictures/sheet.jpg`, then
  `python3 tests/test_pictures.py --update <game>` and commit the new pictures.** A new game: add it to `GAMES` (+ `ROBOTS`). ~6 min; 2 jobs on GitHub.
- **Tests on GitHub's slow machines**: `cmenu.SLOW` (3 when the `CI` variable is set) stretches waits; speed budgets x2 there. Run a test
  like GitHub does with `CI=1 python3 tests/test_x.py`. Check the Actions page each run: a test that's red every time is a real one.
- **The big check** (Dec 15, 20-point plan #20): `tests/test_big_check.py` = every new thing (`SCENES`) on 5 screens + Calm + lite, contact sheets in
  tests/out/big/: add a scene for each new game / mode and LOOK at its sheet. `tools/playtest.py` `NEW_KIDS` = pretend children for ski / bowl / claw /
  feed (hooks `__clawTest.step`, `__feedTest.step/give`). Ski: `FLUFF_PUFFS` (Fluff stops to puff when close). Bowl: `tooSlow3D()` = the flat alley when lite 2
  is still slower than ~20 pictures a second for 3 s (`__bowlState().flat`).
- Automated tests live in `tests/`: `test_big_check.py` (~8 min), `test_pictures.py` (~6 min: every game's fixed scenes next to saved pictures), `test_film.py` (the film look at the start + end of ten games), `test_bop_card.py` (Bop's sticker calendar), `test_buddy.py` (Dot), `test_players.py`, `test_hub.py`, `test_mascot.py` (Bop, the hub's mascot), `test_seasons.py` (the hub's seasons), `test_previews.py` (the hub tiles' tiny moving previews), `test_abc.py`, `test_abc_topics.py` (Colors + Shapes), `test_abc_trace.py` (Bubble School's tracing: real mouse + finger traces, every letter + number, lifting, wandering off, backwards, rounds, little kids, Show me), `test_tapguard.py`, `test_tunes.py`,
  `test_music.py` (~2 min), `test_rc_music.py`, `test_space.py` (~5 min), `test_space_starter.py` (Cloud Park, the starter sector), `test_trail_alive.py` (Treasure Trail's characters, vines, temple dust, film bars), `test_trail_new.py` (Rainbow Falls + Mushroom Hollow: the raft, the bouncy mushrooms, one thumb, pretend kids), `test_age.py`, `test_piano.py`, `test_rc.py`, `test_rc_ghost.py`, `test_rc_build.py`, `test_rc_battle.py` (~2 min), `test_rc_modes.py` (~3 min), `test_rc_menus.py` (~3 min), `test_canvas_menus.py`, `test_home.py`, `test_controls.py` (~2 min), `test_phones.py` (~15 min: run a few pages with `python3 tests/test_phones.py rc jungle`), `test_rc_extras.py`, `test_rc_items.py`, `test_rc_upgrade.py` (item upgrades), `test_rc_cars.py` (RC's Fire Truck, Ladybug, Dragon, 21 paints, Heart Patch + Shrink Ray), `test_rc_feel.py` (drifting, the finish-line party, the podium), `test_rc_steer.py` (RC's screen steering), `test_hold_hear.py` (hold a menu button to hear its name), `test_piano_sound.py` (Piano Star's instruments: the real piano, music box, xylophone), `test_jungle.py` (~8 min; world 5's bouncy clouds too), `test_parent.py`, `test_stickers.py`, `test_sticker_alive.py` (stickers dance + make their sound, the sticker of the day), `test_friends.py`, `test_offline.py`, `test_bike.py`, `test_bike_tracks.py` (~4 min), `test_bike_cup.py` (~2 min), `test_bike_shop.py`, `test_bike_build.py`, `test_bike_ghost.py`, `test_bike_tricks.py` (flips + spins: real taps, coins, Easy never fails, Normal "Almost!", Challenge tumble, the hint, Show me), `test_scroll.py`, `test_daily.py`, `test_house.py`, `test_golf.py`, `test_maze.py`, `test_maze_maker.py`, `test_maze_duo.py` (Maze for two: two real fingers at once, upright + sideways, keys, cups, help), `test_quest.py` (~3 min), `test_fishing.py` (~2 min), `test_jukebox.py`, `test_page_music.py` (coloring + maze music), `test_calm.py` (Calm motion + every menu word readable), `test_archery.py` (pops balloons, hits every kind of target), `test_bike_scenery.py` (Turbo Bike's living backgrounds), `test_living_scenery.py` (Jungle Jump, Treasure Trail, Archery, Hoops + golf living backgrounds), `test_rc_scenery.py` (RC's living backgrounds), `test_juice.py` (game feel: the kit's g.juice + Hoops, golf, Bubble School, Jungle Jump, Treasure Trail, Potion Quest, Turbo Bike, Mini RC Racers, Space Defender), `test_touch.py` (the touch pad: real finger touches in the 6 games with buttons, phone / upright / tablet), `test_one_thumb.py` (one-thumb mode: the setting, the buttons, the games helping), `test_orientation.py` (~10 min: every game + coloring + maze while playing, on 5 phone / tablet shapes, turned mid-game; `python3 tests/test_orientation.py rc coloring` runs a few), `test_playtest.py` (~12 min: the playtest robot's fixes: easy golf holes ~par for pretend kids, the Blob King's ring shows in his wind-up, a pretend kid beats Castle Bridge, Jungle/Trail/Bike/RC fixes, archery's last-shot dots, hoops leading a sliding hoop, 2 laser beams in Space, fishing's Challenge stars + pale-green reel edges, Bubble School's see-through tried bubbles + glowing hint), `test_showme.py` ("Show me": the hand's demo in hoops / golf / archery / abc + two hands in bike / jungle / trail / fishing / rc / quest + space's sliding finger + piano (two-hands songs, Free Play) (one thumb too, key pictures on a computer), skip, Help + Pause buttons, nothing saved), `test_hoops_courts.py` (Hoop Heroes' challenge courts: tabs, golden balls, up + down, near + far, hot shots, unlocks), `test_looks.py` (the Star Road: looks unlock with stars, the Looks + "New!" screens, hats + trails in the games), `test_looks_more.py` (Star Road part 3: Turbo Bike's helmet hats + trail, RC's Looks button + trail), `test_looks_tap.py` (Star Road part 4: Bubble School's finger trail + Piano Star's key sparkles), `test_looks_book.py` (Star Road part 5: the looks in My House + the Sticker Book), `test_winter_looks.py` (Winter Wonderland part 1: the winter presents: woolly hat, snowflake trail, Frosty paint), `test_speed.py` (point 9: small library files, every page opens in time, still menus + paused games aren't busy), `test_frames.py` (point 9 part 2: lite drawing after a few slow seconds, no glows while lite, `draw.layer`, every game's drawing within a budget), `test_hoops.py` (the ball after a shot: through the net, falls, bounces, rolls; never jumps or leaves the cage), `test_coloring.py` (every coloring page: shapes, edges, tap-to-fill, tools, old saves), `test_gallery.py` (My pictures in IndexedDB: moving old ones over, 300 pictures, My House, removing a player, no IndexedDB), `test_winter_places.py` (Winter Wonderland's snowy places: golf, bike, fishing, archery), `test_claw.py` (Claw Catch: grabbing, slips, the lucky claw, one thumb, the Prize Shelf, prizes in My House), `test_claw_friends.py` (Claw Catch with friends: two phones take turns on one machine, the same pile on both, prizes for the winner, results), `test_bowl.py` (Bowling Buddies: real mouse + finger flicks, keys, a whole game, bumpers, the gutter, pins knocking pins, little kids' tap, one thumb, no WebGL, Show me), `test_pet.py` (the pet in My House: picking, the daily hello, pats, carrying, feeding, fetching, the happy-day coin, phone taps), `test_feed.py` (Feed the Animals: real drags, wrong snacks, tap-tap, the hint, the party, little kids, Show me, a phone finger), `test_sfx.py` (the ZzFX sound effects: every recipe, as loud as the classic ones, game sets, the Parent corner's Classic switch), `test_longplay.py` (long play: the robots play bike / rc / space / ski round after round; memory, canvases + page elements must stay steady; add a game to its `GAMES`), `test_ski.py` (Snowy Slopes: keys + a real finger, tumbles, hops, ramps + spins, gates, Fluff's chase + hug, beating him, one thumb skis a whole hill, a phone). Run them all before pushing; screenshots land in `tests/out/`.
- **Sticker Book**: `arcade/stickers.js` (loaded after shared.js on every page) lists all 84 stickers (4 per game, 4 arcade, 8 surprise), draws them and
  works out which ones a player has from their saves (`Arcade.stickers.check()` runs after every finish/trophy).
  The book page is `stickers/`. Every new game must be added to its GAMES list (4 stickers each).
  **Stickers come alive** (Dec 11, 20-point plan #14): `stickers/alive.js` (`window.StickerAlive`, loaded by stickers/index.html before
  book.js): `MOVES` = every sticker id -> [dance, sound, bits] (**a new game's 4 stickers need 4 lines**, the test checks), `DANCES`
  (hop / wiggle / spin (pivot mid) / jelly / float / shake / swing (pivot top) / flip: p 0..1 -> x, y, rot, sx, sy), `SOUNDS` (recipes on
  `Arcade.audio.tone/noise`), `stage(s, { party })` = a 480 px canvas (`live` row `dancer` in screen `stickers-one`, tap = `dance()`,
  footer button `dance`; `stop()` on close; Calm = a small hop), `today()` = the sticker of the day (`stickers.today = { day, id }` in the
  player's save, from `Arcade.daily._day()` so tests use `kidsArcade.testDay`; none owned = a `k: 0` sticker to find); book.js
  `topRow()` = the count chips + round button `today` (badge `StickerAlive.STAR`, also on that sticker's tile). Hooks `__stickerAlive()`,
  `StickerAlive.last` (the newest stage). Test `tests/test_sticker_alive.py`.
- **Daily Surprise**: `arcade/daily.js` (loaded after stickers.js on every page) picks one challenge a day from the date
  (big kids: win / 3 stars / collect / play 3 games; little kids: gentler ones). The kit's `finish()` reports every round;
  counting challenges need `Arcade.daily.add(game, 'coins'|'fish', n)` in the game; maze + coloring call `Arcade.daily.report()`.
  Done = 2 house coins (`houseBonus`) + the next of 8 Surprise stickers. On the canvas hub (Keith, Nov 21: no big row) today's game tile
  has a bouncing present (tile `badge`, canvasmenu.js) and the bar's present `daily` opens screen `hub-daily` (`dailyScreen()` in index.html);
  `renderDaily()` is the HTML fallback.
  Tests pretend a day with localStorage `kidsArcade.testDay` (`tests/test_daily.py`).
- **Bop's sticker calendar** (Dec 15, 20-point plan #18): in `arcade/daily.js` ("Bop's sticker calendar"): `report()` calls `stamp()` = one stamp a
  day (saved `bop: { day, n, opened, seen, days, looks }`), `Arcade.daily.card()` / `.openCard()` / `.seenCard()` / `.stampPic(i)` / `.spotPic(i)`.
  index.html: `dailyScreen()`'s 2nd row (tiles `stamp-0..6`), a full card -> `presentScreen()` (screen `hub-present`, `wear` / `ok`); Bop's bubble + the
  bar's "!" show a new stamp. The presents = looks with `bop: true` at the END of HATS / TRAILS / COLORS (shared.js; the first 4 are the
  Star Road), order in `Arcade.looks.BOP`; `bopGot()`, `bopFor(kinds)`, `shows(x, have)` (should a list of all looks show it), `wearAll(id)`; each
  game's `checkLooks()` adds them to its own `got`. Test `tests/test_bop_card.py`.
- **Dot, the helper buddy** (Dec 15, 20-point plan #19): little kids only. `arcade/buddy.js` (`Arcade.buddy.draw()`, loaded by space + quest); the
  rules are in each game's "Dot, the helper buddy" section (`PAL` = the timings, `newPal()`, `updatePal()`; state `pal` / `S.pal`: act fly / fetch /
  carry / guard / dart). Hooks `__spaceState().pal`, `__spaceTest.pal()`, `__questTest.pal()`. Test `tests/test_buddy.py`.
- **Friends (several phones)**: `server/` is a Cloudflare Worker (one Durable Object per room, relays JSON
  messages, stores nothing; see `server/README.md`). **No names between phones** (Dec 18, launch privacy): `me` / `hm.who` carry the animal + color only; `net.js`'s
  `onmessage` deletes `name` from `me` messages and `who` objects (older clients); show friends by `Arcade.profiles.avatar()`, never a name
  (`tests/test_friends.py` records every sent message and checks no name goes out). `arcade/net.js` is the client: 3-picture room codes, picker,
  `Arcade.net.join(code)`. Its `SERVER` is Keith's deployed switchboard (wss://kids-arcade.lavalynk.workers.dev); redeploy with `cd server; npx wrangler deploy`.
  RC has a Friends race (`mode === 'friends'`, levels `fr-<track>`; items that reach other cars are sent with `tell()`
  and handled in `friendItem()`: each phone only ever changes its own car). Test: `tests/test_friends.py` (runs a local switchboard).
  Other kit games use the shared lobby `Arcade.net.party.menu(g, { choices, onStart, onBack })` and set `config.friends(g)`
  (the title menu then shows a Friends picture button). Hoops (`fr-s30`/`fr-s60`, `{t:'score'}`), Bike (`fr-<track>`,
  positions as `{t:'move'}`, own lane per seat) and Bubble School (`fr-<topic>`, pick = `topic~seed` so every phone gets the
  same questions; first right answer sends `{t:'move', q}` and everyone moves on) and Fishing (`fr-<place>`, 90 s, every catch
  sends `{t:'score', sp, cm, n}` = my best fish; rarest fish wins, then biggest) and Archery (`fr-<place>`, taking turns, 5 arrows each; the shooter sends `{t:'move', a, p, c}`
  = angle, power, level clock and every phone fires the same arrow; `{t:'score', s}` after it lands) do this. A game page needs `arcade/net.js` in its `<script>` list.
- **Hub reload** (Nov 23, Keith: "it opens, then reloads"): on `controllerchange` the hub only reloads when its own `?v=` (shared.js's address) differs from `VERSION` in sw.js (fetched fresh), i.e. when the page on screen really is old.
- **App + offline**: `manifest.webmanifest` (full screen, icons in `icons/`) and `sw.js` (service worker: saves every
  file on the device, works offline; Nov 21: pages are network-first (3 s, then the saved copy) so a new version shows at once; scripts/styles are cached as `file?v=<VERSION>` (VERSION = the ?v= from bump_version.py), exact match first, any version only when offline). `tools/bump_version.py` also runs `tools/make_offline.py`, which writes
  the file list + a new VERSION into `sw.js`, so a pushed update reaches installed phones. New pages/folders get picked up
  automatically (`*/index.html`, `*/*.js`, `*/*.css`); anything else a page needs must be added in `make_offline.py`.
  Test: `tests/test_offline.py`.
  **Updates + speed** (Dec 17, speed helper): `make_offline.py` lists each file with a fingerprint (`['a.js', '<16 hex of sha256>']`).
  sw.js install copies every file whose fingerprint is unchanged from the old saved copy (header `x-arcade-print`; an old
  copy without it is hashed) and downloads only changed files, checks each download's fingerprint (once more after 3 s
  if it doesn't match = GitHub Pages half-updated; then takes it with a console warning), keeps an old copy of a file
  that's gone, and only then deletes the old cache. A page or script from the internet is saved only if it is THIS
  version's (fingerprint), so saved pages always fit saved scripts. shared.js registers the worker after the loading
  cover is gone + an idle moment (not at load: its download slowed the first menu). Test `tests/test_offline_update.py`.
  Measure load time on a slow line: `python3 tools/loadtime.py` (gzip + slow-pipe server, CPU x4; first visit, next
  visit, offline). Dec 17 numbers (CI, CPU x4): hub first visit 4.6 s on slow 4G / 14.5 s on 3G (0.66 MB), next visit
  1.4-1.8 s, offline 1.2 s.
- **Jukebox** (Nov 21, late night): `jukebox/` (hub bar button `juke`). `jukebox/songs.js` = every song recipe copied out of the
  games by `tools/make_jukebox.py` (bump_version.py runs it; never edit songs.js by hand; `test_jukebox` checks it's fresh; a game's
  new song file must be added to its `GAMES` list). One canvas screen `jukebox`: top = the stage (a `live` row `stage`: the player's
  avatar dances to `beatNow()`, bars from an AnalyserNode on `musicGain`) + pads `pad-boom/clap/ding/tada` (played on the next 16th,
  `onBeat()`); mix buttons `mix-slow/fast/high/party/water` (= `Arcade.audio.setMood`; sideways they're in the round footer with
  `home` / `stop` / `dice`, upright a tiles row); song tiles `song-<game>-<n>`. It overrides `applyVolumes` so a player's music-off
  switch doesn't silence it (muted still does). Hooks `__jukebox()`, `__jukeboxPad(kind)` (returns the play time). Test: `tests/test_jukebox.py`.
- **My House**: `house/` (room drawings + shop in `house/house.js`). Since Nov 21 it's ONE canvas screen `house` ("The canvas page"
  section in house.js; the HTML is only the fallback): `top` = tiles `home`, `room-<id>`, `friends`, `coins` + the room (a `live` row
  `room`, our own canvas `rcv`, drawn layer by layer from `roomLayers()`: each layer an SVG image cut to its size (`layerPic`, via
  `ArcadeMenus.svgURL`), so drags / hops / the "try" wiggle just move a picture; `layerAt()` = the top-most layer with a colored pixel
  under the finger); spot tiles `spot-<id>`, shop tiles `none` / `item-<id>` / `back`. Friends screens `house-friends`, `house-join`,
  `house-room` (tiles `visit-<seat>`, buttons `leave` / `close`); visiting adds tiles `friend` / `gohome`. Hooks: `__houseState()`
  (`screen`, `layers`, `loaded`, `dragging`, `away`, `hopping`), `__houseSVG()` (the open room as one SVG). Coins = 3 + trophies in all games + `houseBonus` - spent, saved as `house`.
  4 rooms (`ROOMS`: bedroom `SPOTS`, `GARDEN`, `GARAGE`, `ART`; spot ids differ per room: `bed`, `g-tree`, `c-door`, `a-frame`), one `placed` map,
  `pos[spot] = [dx, dy]` for things dragged elsewhere (also `me:<room>` and `car`); dropping a thing on the toy box or off the room's edge puts it away (`putAway()`, `placed[spot] = ''`). The garage car is a picture RC saves
  (`games.rc.data.garagePic`, see `rememberCar()` in rc.js). Friends can visit (arcade/net.js); the switchboard only passes
  1 KB messages, so a house goes as `hm` + one `hr` per room + the car in `car` slices. Test: `tests/test_house.py`.
  Games can add house coins with `Arcade.store.load().houseBonus++` (Turbo Bike: 1 per 25 track coins).
  **The pet** (Dec 8, 20-point plan #11): `house/pet.js` (`window.HousePet`, loaded after `feed/art.js`: the pets ARE Feed the
  Animals' animals (`PETS`: puppy kitty bunny piggy turtle duck, 4 `colors` each, swapped into `FeedArt.animalSVG()` by `svg()`;
  `foods` = the animal's 2 favorites + `extra`; FeedArt got a face 'happy'); `Brain` = a queue of acts (`walk` / `run` (to may be a
  function, `until`), `sit` / `happy` / `eat` / `play` (d), `hop` (n), `call`), wanders + `idea()` when idle, `look()` = face, bob,
  tilt, squash; `draw(ctx, pet, brain, x, footY, size)` (+ `brain.carry` = a toy in its mouth); `stage(o)` = the pet screen's live
  canvas (640 x 380: bowl, rug, `feed(id)`, `play(id)` (ball or a claw prize), pats by tap / rub, today's 3 badges drawn in the
  corner from `o.today()`)). house.js "The pet": saved `house.pet = { kind, color, since, last, days, today: { day, fed, pats, play,
  happy }, snacks, pats, plays }`; nothing ever goes down; fed + 3 pats + played = `happy` = `houseBonus++` once a day. In the rooms
  it's the layer `buddy` (last in every room's `layers`), drawn by `drawPet()` from `petBrain` (not a picture: `PET_LAYER`),
  hit-tested as a box; tap = `patRoomPet()`, drag = carry (`cdrag.pet`); `petIdea()` = play at the room's `PET_TOYS` spot or sit by
  your animal; `petHello()` once a day (`last`). Screens `house-pick` (tiles `pet-<kind>`, `col-<n>`, buttons `back` / `ok`) and
  `house-pet` (live row `stage`, tiles `food-<id>` (badge star = favorite), `toy-ball` / `toy-<prize>`, buttons `back` / `swap`);
  nav tile `pet` (badge paw until today's happy day). Friends: `hm.who.pt = [kind, color no.]` -> `who.buddy` (`petOK()`; NOT
  `who.pet`, that's the avatar's animal). The top row has 9 tiles: `gap: 6` (new tiles-row option in canvasmenu.js) keeps them on
  one line. Hook `__housePet()`. Test `tests/test_pet.py`.
- **Mini RC Racers extras** (`rc/rc.js`, Nov 15): the main menu (Nov 30, Keith: "very busy") = a big round `race` button (`nextRace()`: the first free-race
  track not done, else the fewest stars) + 3 tiles `grp-races` / `grp-fun` / `grp-car` that open `groupScreen()` pages `rc-races` (menu-cup/free/trial/ghost),
  `rc-fun` (menu-battle/rush/follow/build), `rc-mine` (menu-car, looks, items, menu-shelf + round `steer` / `help`); `rcGroup` remembers
  the open page so a mode's Back returns there. `tests/cmenu.py` `rc_group()` opens the right page for an old attr (find / click / count),
  and `wait_screen(pg, 'rc-main')` also accepts the 3 pages. (Heart Battle added Nov 19, Coin Rush + Follow Nov 20.) **Ghost Race** = the Daily Ghost Race
  (`mode === 'daily'`, levels `dg-<track>`): `dailyTrack(g)` picks the track from the date (same clock as the Daily Surprise,
  so tests use `kidsArcade.testDay`), 2 laps against Boo, a see-through ghost car. `makeBoo()` works out his whole race at
  the start (centerline, speed from `vlim`, `BOO_PACE` big/little, `BOO_TUNE` per track) and `booAt(t)` plays it back.
  First win of the day: `booWins++` + 1 house coin. 10 wins unlock the **secret Ghost Car** (Keith, Nov 15: `STYLES` entry with
  `secret: true` = no tile or hint until won; perk `phase` = passes through cars, oil, puddles, honey, bubbles, movers, creeks,
  and gift boxes (so no items); always maxed engine + tires; never given to rivals, see `RIVAL_STYLES`). **Trophies** = the shelf (`shelfMenu`, `trophySVG`): 4 big trophies +
  1 per track, all worked out from the saves. Test: `tests/test_rc_ghost.py`.
  **Build** (Nov 16) = the Track Builder in `rc/builder.js` (loaded before rc.js; rc.js makes it with `builder()` and hands it
  THEMES, spline, makePath...). 3 tracks per player in `data.myTracks` (`{pts, theme, bridge, L}`, dots on a 6000 x 3820 board).
  `check(pts)` = the road may not come too close to itself or bend too tightly (red rings, Race says no); ONE clean
  crossing becomes a bridge. `def(g, slot)` turns a slot into a TRACKS-like def (`custom: true`, id changes with the shape);
  levels `my-<slot>` (Race, mode 'free') and `myd-<slot>` (Drive). Home-made wins don't count for paints/trophies.
  Nov 19: modes in the builder (`mode`: road / things / look; the row under the board changes). A track can have
  `things: [{k, f, lat}]` (`THINGS`: gift, boost, ramp, bumper, oil, puddle, critter; max 16; no list = the race places
  things itself; the first tap in Things mode starts from those) applied by `applyThings()` in rc.js; plus `laps`,
  `weather`, `hw` (`WIDTHS` 76/96/124; `check(pts, hw)`). `defFrom(t, slot)`; Friends: the host's slots are lobby tiles
  `fr-my<slot>`, the track goes in the start message as `mt` (`pack()` / `unpack()`, ids `mf-...`, `sharedTrack` in rc.js).
  Test hook `__rcBuild.state()`. Test: `tests/test_rc_build.py`.
  **How to win a car** (Dec 17, later still): in My Car (`carScreen`) a tap on a locked car opens `carWinScreen(g, st)` = screen
  `rc-carwin` (the mode's picture -> the car, its `need` words, a chip `x / n` where `winWay()` lists a count (`prog`), footer `go`
  (sets `rcGroup`, opens the mode) + `back` = My Car). A new car needs a line in `winWay()` (else it goes to Free Play).
  **Try it!** (Dec 17): footer button `try` on `rc-carwin` sets `tryCar = { id, level: 'fd-' + TRACKS[0].id }` and plays that Free Drive; `setup()` sets `tryNow` only for that level, `pickedStyle()` returns the tried car while `tryNow`; both are cleared in mainMenu / mainScreen / carScreen. Nothing is saved.
  **Wheels** (Dec 17, evening): `WHEELS` (next to PAINTS; `fx` gold / rainbow / glow, `ok` = won) + `pickedWheels(g)`, saved `data.wheels`; `drawCarShape` opt `wheels`, `carImg(style, color, decal, size, wheels)` (every picture of YOUR car passes `pickedWheels(g).id`, rivals never), `c.wheels` on your car + friends' cars (`car.wheels` in the Friends 'me' message). My Car tab `wheels` (tiles `wheels-<id>` show `wheelImg(wh)` = a big tire), NEW badge via `carNews().wheels` / `data.wheelsSeen`.
  **The horn** (Dec 17, night): `HORN` / `HORN_SOUND` (style -> [sound, rate, twice]) / `hornTick()` / `honk()` above `aiControl()`: a canvas tap (`g.input.pointer.justDown`, the pads are their own elements) or H, every `HORN.wait` s. Not a boost. Races: computer cars up to `HORN.reach` ahead within `HORN.side` x hw of you get `ai.makeWay` / `ai.wayLane` (the other side; aiControl uses it before the hazard dodge); Heart Battle: cars within `HORN.battle` get `ai.flee` (battleAI swerves away, the ring + bumpers still win). `c.heardHorn` = the "!" drawn over the car. How-to step `HORN_PIC`. Hook `__rcHorn` (honk / honks / ai()). Test in `tests/test_rc_cars.py`.
  **Bouncy Bunny + Turtle** (Dec 17, later): STYLES `bunny` (perk `bounce`: walls() reflects 1.6 with no 0.85 slowdown, arenaWalls() 1.8,
  `c.boings`; won by any `rushBest`) and `turtle` (perk `shell`: the spin countdown runs x2; won by any `followBest`); both `mine: true` and in
  `BATTLE_PERKS`. Hook `__rcWall(perk, vn)` = the speed after a wall bounce. Test `tests/test_rc_cars.py`.
  **Sandy Bay** (Dec 17): a 4th entry in `ARENAS` (`hb-beach`, fence `shell`, `road` = its own floor color (a def's `road` overrides the theme's), `spin` = the bumpers roll round the middle at that many rad/s in `battleTick()` (each bumper keeps its start angle `a0`); `ball: true` bumpers are drawn as beach balls). test_rc_battle checks they move and the others don't. Arena stickers: `DECALS` entries with `arena` (no `price`) are owned once `battleWon[arena]` (`ownsDecal()`), the Grand Prix garage sells only `SHOP_DECALS`; hook `__rcDecals()` (during a race).
  **Heart Battle** (Nov 19, Keith: a battle royale with hearts, NOT Mario Kart balloons) = `mode === 'battle'`, levels `hb-<arena>`
  (`ARENAS`: yard / snow / candy). The arena is a "track" whose centerline is a small circle with a huge `hw`, so the road is
  one disc and `drawWorld` just works (no start line). Everything else is in the "Heart Battle" section above `update()`:
  **New cars + paints (Dec 17, Keith: "new cars or unlocks, more colors, more abilities"):** `STYLES` Fire Truck (perk `magnet`:
  `reachOf(c, r)` x2.6 for gift boxes, hearts, coins; unlock = a race win), Ladybug (`heart`: +1 heart in Heart Battle; 2 battles played)
  and Dragon (`roar`: `roarTick()` after each `collide()`, every `ROAR.every` s pushes cars within `ROAR.r` away, never in Friends; a
  battle win). `mine: true` = never a rival's car (`RIVAL_STYLES`). 21 `PAINTS` (14 free; Neon Yellow = a battle win, Neon Purple = Boo
  beaten 3 times). `battleFinish()` toasts a newly unlocked car / paint. Drawn in `drawCarShape` (branches before ghostcar). Test
  Battle-only items (Dec 17) `patch` (Heart Patch: +1 heart, full = a 3 s shield) and `tiny` (Shrink Ray: every other car not shielded /
  starred / mega gets `c.tiny = TINY_T`; never the player when `g.little`; tiny = x0.85 speed, drawn x0.55, smaller bump reach, `bashes()`
  is false, and any bump from a big car knocks a heart off it in `battleBump()`). Hook `__rcBattle.useFor(name, item)`.
  `tests/test_rc_cars.py`.
  **No boosts in battle (Dec 17, Keith):** `BATTLE_ODDS` has no `boost` / `trio`, `battleTick()` zeroes `c.boost` every step, a drift in the
  arena only cheers (`driftTick()`), star / spring / swap give no speed there; heart knocks come from the battle-only item `bash` (Bumper Car,
  `c.bash` 5 s, pink ring in drawCar, not in BOOK_ITEMS): `battleBump()` knocks a heart when the bumper has `bash`, `star` or `mega`.
  `battleStart()` (4 cars round the middle, `BATTLE` numbers, `BATTLE_ODDS`, only `BATTLE_PERKS` (speed, tank, grass, magnet, heart, roar) keep their power),
  `battleTick()` (its own loop after the countdown), `hurt()` / `knockOut()` (blinking = `c.ghost`), `battleAI()`,
  `battleBubbles()`, `battleItem()` (bubble / honey / popper), `battleBump()` (called from `collide()`: a boosting car
  knocks a heart off), the shrinking `ring`, `bumpers`, `heartPick`. Results = `battleOrder()` + `raceHTML`. First win per
  arena = 1 house coin. Test hooks `__rcState().battle`, `__rcBattle`. Test: `tests/test_rc_battle.py`.
  **Paint Party** (Dec 17, RC agent; Keith: "Figure out how to make the game better ... More colors"): levels `pp-<arena>` play in the Heart Battle arenas
  (`mode === 'battle'` + `painting`; `def` = the `hb-` arena). The "Paint Party" section above "Coin Rush": `PAINT` numbers (60 s),
  `paintStart()` (a grid of `PAINT.cell` cells, 255 = off the floor; hearts 0, so `hurt()` does nothing; rival colors too close
  to yours get swapped), `paintAt()` (each car paints a line under it every step), gift boxes = `paintSplat()` (never an item),
  `paintClock()`, `paintOrder()` (a tie goes to you), `paintPick()` (the computer cars' aim), `drawPaintFloor()` / `drawPaintHUD()`,
  `paintFinish()` (saves `paintParties`, `paintBest`, `paintWins`, `paintWon`, `paintCoin`; paint `neonorange` = 1 win). The ring
  never shrinks. Menu: Fun page tile `menu-paint` -> screen `rc-paint` (tiles `party-<arena>`). Hook `__rcState().paint`
  (left, splats, share by name, colors, order). Test `tests/test_rc_paint.py`.
  **Coin Rush + Follow the Leader** (Nov 20): the section of that name above `update()`. Coin Rush = `mode === 'rush'`, levels
  `cr-<track>`: `rushStart()` lays out `rush.coins` (kind coin / big / clock), `rushTick()` picks up + runs the clock,
  `RUSH_GOLD` per track (silver 60%, bronze 30%; little kids 90 s, x1.5), `data.rushBest`, first gold per track = 1 house coin.
  Follow the Leader = `mode === 'follow'`, levels `fl-<track>`: Pip is a planned drive (`planRun()`, shared with Boo; `planAt()`)
  with his own clock `lead.t` that slows when you're far behind (`FOLLOW.wait`, at most `patience` s), drops notes, 2 laps;
  `followStars()` from the part of the notes caught; `data.followBest`. Both: just you, sunny, no gift boxes, laps 99, never a
  race win. Track picker `playMenu(g, kind)`. Test hooks `__rcState().rush/.follow`, `__rcRush()`, `__rcFollow`; with `__rcAuto`
  the player follows Pip (`followPilot`). Test: `tests/test_rc_modes.py`.
  **Clear of the ? button** (Dec 18): `helpRoom(g, right)` (above `drawHUD`) measures the kit's `.ar-help` button twice a second; the place (and the ghost race's place) moves left when the button would cover it (tablets).
  **Screen steering** (Nov 27, Keith; 20-point plan #1): `screenSteer(g, c, steer)` above "Show me" (`SCREEN`: flip / settle):
  with `data.screenSteer` on, Left / Right swap while the car points down the screen (`c.ssDown`, with a sideways band that keeps the
  last meaning) and a press held until the car points to that side holds it straight across (`c.ssWant` / `c.ssStart`). Used in both
  manual-control branches + `demoThink()`. The main menu's footer is a `round` row (Items, Looks, `steer` (picked = on), Help, Arcade).
  Hook `__rcSteer(a, steer, state)`. Test: `tests/test_rc_steer.py`.
  **Drifting + the finish-line party** (Nov 21, RC plan #3): `DRIFT` + `driftTick()` (after `drive()`; only YOUR car, called from
  both manual-control branches: races and Heart Battle): a full fast turn for `DRIFT.wait` s starts a drift (`c.drift.on`: less grip,
  a tighter turn, the car picture yaws), sparks level up at `DRIFT.lv`, letting go gives `DRIFT.boost[lv-1]`. `partyTick()` /
  `drawParty()` (above `collide()`): crossing the line 1st-3rd in free / cup / daily / friends = fireworks; 1st also donuts (the
  finished-player ctl), camera zoom, happy rivals, `endTimer` 3.2. `podiumSVG()` is bigger with bunting / confetti / a crown, and race
  results pass `starsRow: false` (a kit result option: the stars still count, no stars row). Hooks `__rcState().drift` / `.party`.
  Test: `tests/test_rc_feel.py`.
  **Living backgrounds** (Nov 22, new plan point 2, part 5): the "Living backgrounds" section above `drawWorld()`: `groundTile(id)`
  paints a `TILE` (320) texture once per theme (things near an edge are drawn again across it with `wrap()` so it joins up),
  `drawGround()` fills the view with it as a pattern (beach + sky patterns slide); `drawCloudShadows()` (one blob picture),
  `drawTimeWash()` (a track's `time`: t4 sunset, t5 dawn, t9 evening, `TIMES`), `drawFloaters()` (`FLOATERS` per theme, screen
  space); `drawDecor()` reads `scNow` (lava bubbles + smoke, swim rings, balloons, flowers). Everything uses `scT(g)` (0 in Calm
  motion; floaters hide). Hook `__rcScene` (tracks / time / tiles / draw(ctx, t, noTime)), preview `tools/preview_rc_scenery.py`,
  test `tests/test_rc_scenery.py`.
  **Camera** (Dec 17, visual plan): `follow()` looks half along your speed, half at the road `pointAt(T.main, s + lead)` further on (not in Heart Battle / on the shortcut / off-road); the look glides (`camLook`, `__rcState().look`). Test in `tests/test_rc_feel.py`.
  **Crowd** (Dec 17, visual plan): `T.crowd` (built in `buildTrack()`, both sides of the start line past the wall, skipped where `far()` < 22; decor on a fan is removed), `drawCrowd(ctx, g, vis)` after the decor; `hypeCrowd(c, sec)` from `onLap()`, `crowdJoy()` = 1 while hyped / `party`, 0.5 while a car is near the line; `__rcState().crowd`. Test in `tests/test_rc_feel.py`.
  **Road wear** (Dec 17, visual plan): `T.wornPath` (the centerline moved to the inside of bends, from the smoothed bend amount) + `T.patches` (none near a bridge / crossing), both in `buildTrack()`; drawn after the road with the curb's edge shade; curbs get a shadow + lit top. `__rcState().road`.
  **Height** (Dec 17, visual plan): `lean(x, y, h)` (above `drawDecor()`) = how far a part `h` up shifts away from the view's middle (`viewX` / `viewY`, set in `drawWorld()`), capped at `HEIGHT_MAX` 26; `sway(d, amt)` (0 in Calm); `footShade()`. Bushes, cacti, pines, lollipops, snowmen + soft-wall posts are drawn base first, then lifted layers. Hook `__rcScene.lean(dx, dy, h)`.
  **Tidier menus** (Dec 17): `rc-main`'s 3 tiles are one row sideways too (w 100); the group tile `grp-car` and page `rc-mine` are
  called Garage (the tile inside is still My Car, `menu-car`); `carNews(g)` = cars / paints won but not yet seen (`data.carsSeen` /
  `paintsSeen`, filled with what you have the first time; marked seen when that tab of `rc-car` opens) -> NEW badges on `grp-car`,
  `menu-car`, the tab and the tile; `starsOf(g, show)` = star meta on Free Play / Time Trial; Free Play upright: `top` = 2 round rows.
  **Item upgrades** (Nov 30, Keith): `upgradeItem(c)` / `upgradeShow()` above `useItem()`: YOUR car through a gift box while holding an
  item = a random item of `NEXT_RARITY` (common -> uncommon -> rare; rare / special stay), races + Heart Battle. Hooks `__rcItems.upgrade(it)`,
  `.rarity(it)`, `.item(it)`, `.toBox()`, `.upgrades()`. Test: `tests/test_rc_upgrade.py`.
  **Cooler items + obstacles** (Nov 19, later): `snowball` (Giant Snowball, rolls + grows), `boomerang` (loops out and back),
  `blaster` (Triple Bubble = 3 `bubble`s via `quietItem`) in `ITEM_ODDS` / `BATTLE_ODDS` (each race row adds up to 100; Friends
  races turn them into bubbles: `SHOT_ITEMS`). Snowballs + boomerangs are `shots` (`throwShot`, `updateShots`, `shotHit`:
  race = wobble/spin, battle = a heart). `TRACK_BUMPERS` puts bouncy bumpers (the arena ones, `bounceBumpers`, `drawBumper`)
  on t2/t4/t6/t7/t10 at lat +-0.5 hw; the AI dodges them like hazards; they pop bubbles. Every theme has a mover now
  (`MOVER` map; `moveMover` + `drawMover`). Test: `tests/test_rc_extras.py`.
  **Item Book + specials** (Nov 19, Keith): `itemBook(g)` (Items button in the main menu's bottom row) shows `BOOK_ITEMS` (24)
  + `SPECIALS` (6: mega / freeze / fireworks / dragon / swap / disco, each with `need` + `ok(g)`); `data.itemsSeen` counts YOUR items (`sawItem()` in
  `giveItem()`), `data.specials` = unlocked ones (`checkSpecials()` toasts). `maybeSpecial()` swaps 6% of your gifts for an
  unlocked special (never rivals; Friends only Mega Car). Effects: `c.mega` (bigger, heavier, safe), `c.frozen` (slow +
  slippery), firework `shots` (one per car, `target`).
  The 12 newer items (Keith: "30 items total") are all in `newItem()`: things on the ground (pogo pad, bubble trap, glitter,
  balloon splash) are `traps` (`updateTraps` / `drawTraps`, races + battle); balloon / bee / whirl / dragon are `shots`;
  `c.grippy` (Monster Wheels), `c.trioLeft` (Turbo Trio), `c.disco`. Old odds were scaled x0.75 to make room (`NEW_ODDS`).
  Test hooks `__rcItems.roll(n, rival)`, `__rcExtras.traps()`. Test: `tests/test_rc_items.py`.
- **Results chips, not sentences** (Dec 18): Jungle's results lines are `goodieChip()` (the world's goodie painted on a canvas, wrapped as an SVG `<image>`) + `chestChip()` (grey until found); Space's weapon chip is `weaponChip()` the same way (a canvas menu can't draw an `<img>` tag), Endless = loops + combo chips.
- **Jungle Jump** (`jungle/jungle.js`) runs on **Phaser 3** (Keith, Nov 20; `arcade/phaser.min.js`, 3.80.1, MIT) and its menus are
  canvas menus (`canvasMenus: true`, `extraRows` = the hero picker). Phaser runs HEADLESS: it is only the world engine (Arcade Physics
  bodies for the ground, boulders, thin platforms, moving platforms, critters, the hero, and overlap sensors for goodies, chests,
  lanterns, springs, thorns and the balloon: "THE PHASER ENGINE" section, `bootPhaser()`, `buildPhaser(world)`, `stepWorld()`).
  The kit still does menus, music, saves and the game loop: every kit step = one `world.singleStep()` (fps 120, `forceX`),
  and Phaser's own loop is stopped and its scene asleep (otherwise the world moves twice per step!). The hero's feel stays ours
  (`stepHero()` / `runJumpGlide()` set the speed, Phaser moves), and all drawing stays our hand-drawn canvas art (crisp, no blur).
  The test robot still plans with the old pretend physics (`stepPlayer`, same rules; `__jungleTest.steps(n, inp)` runs real steps
  to compare). 10 levels = 5 worlds x 2 (Nov 16: Treetop Trail, Glow Cave, Windy Peak, Jelly Hills; Dec 12: world 5).
  **Cloud Kingdom** (Dec 12, 20-point plan #15): world `sky` = levels `sky` (Cloud Kingdom) + `sky2` (Rainbow Castle, `time:
  'sunset'`, an updraft up the castle wall), opens after Candy Land. Map letter `@` = a **bouncy cloud**: one-way like `=` (`THIN`,
  Phaser `eng.thin`), `cloudLand(p, impact, held, ev)` (shared by `stepWorld` + `stepPlayer`): jump held as you land = super bounce
  `PHYS.cloudHoldV` (~6.5 tiles), else a landing faster than `cloudMin` bounces back at `cloudKeep` (short-hop gravity, so the
  bounces shrink until you stand); a jump FROM a cloud = `cloudJumpV`. `p.cb` / `p.cbBig` count bounces (`__jungleState()`
  `cloudBounces` / `superBounces`); event `ev.cloud` (sound, squish `world.bounce`, "Super bounce!" the first 3 times, trophy
  `cloud`; trophy `sky` = finish Cloud Kingdom). Clouds are drawn LIVE (`cloudRun()`, one shape per run, with a sleepy face that
  says "o" when bounced), not in the strips. In the sky world: `#` = cloud ground (white bumps), `=` = rainbow bridges, `h`/`v` =
  drifting clouds, critter = a cloud lamb, goodies = rainbow drops, decor = little rainbows, `skyCastle()` in the background.
  Robot: moves `jump: 'bounce'` (held until one super bounce, then only while rising; tried only when `cloudsNear()`) and
  `wind: true` walk-back-into-the-wind moves (only when `windBehind()`). A cloud bounce counts as "landed safe" in the one-thumb
  pretend falls (`landSafe()` / `glideSafe()`). Head bumps (Dec 12): only when Phaser really stopped the hero going up
  (`p.vy > -1`): touching a block's SIDE used to cut jumps short.
  **Living backgrounds** (Nov 22, plan point 2): a level's `time` ('evening' / 'dawn' / 'twilight', `TIMES`) changes the sky,
  clouds and washes the painted strips (`layer()` caches one per time); `drawFloaters()` (leaves / fireflies / glow dots / snow /
  bubbles) and twilight `drawStars()`; `sceneClock()` stands still in Calm motion and floaters hide. `SC` = the scene being drawn.
  Hook `__jungleScene` (draw / levels / cached / canvas), preview `tools/preview_jungle_scenery.py`, test `tests/test_living_scenery.py`.
  Characters (Nov 22 redraw): `drawHero()` (big head `HX/HY` on a small body `BY`, per-animal parts) and `drawCritter(ctx, cr, t, kind)`
  (ladybug / firefly / snow puff / gumdrop / cloud lamb, one per world); `window.__jungleArt` + `tools/preview_jungle.py` show them all.
  Maps are text (one letter per tile; `L` leafy treetop, `t` trunk (picture only), `u` wind: hold jump to rise, `@` bouncy cloud).
  Finishing a world's 1st level unlocks its 2nd level and the next world. Each level's difficulty is its `diff` in `LEVELS`
  (`config.levelDifficulty`, Dec 12: before that the kit worked it out from the position in the list). Never rename a level id (saves). Menu backdrop (Dec 17): with no `world`, render draws `drawBackground()` of `LEVELS[0]` drifting; `__jungleScene.menuBg()`. Test hooks: `__jungleState()`,
  `__jungleBot(on, fast, route)` (a greedy robot; `ROUTES` in `tests/test_jungle.py` must follow map edits).
  In tests go through the menu before pressing Space (the title screen listens for it).
- **Parent corner** (Nov 16): `arcade/parent.js` (loaded after daily.js on EVERY page; a new page needs the script tag) counts
  play time per player / game / day in localStorage `kidsArcade.parent` (`{limit, extra, bed, late, time, gfx, slow, motion}`, 14 days kept),
  shows the "All done for today!" wall when a player's daily limit is used up (pauses the kit game, eats keys; a grown-up
  holds 3 s for 15 more minutes) and offers `Arcade.parent.holdButton(label, onDone)`. The page is `parent/` (`parent/parent.js`;
  reading is fine there, it's for grown-ups): the hub's Grown-ups button sets sessionStorage `kidsArcade.parentOK`, otherwise
  the page shows its own hold button first. `REPORT_EMAIL` (top of parent.js) is empty on purpose until Keith picks an address.
  **Bedtime** (Nov 22): `bed[player]` = minutes after midnight (1170 = 7:30 pm), until `WAKE` (6 am); `isBedtime()`, `bedtime()`
  (+ tonight's `late` = `{night, min}`, `stayUp()` gives 15 min from now), `night()` (before 6 am = yesterday). The wall then is
  `[data-bedtime]` (sleepy star) instead of `[data-timeup]`; Parent corner buttons `bed-<min>` / `late`. Tests pretend a time
  with localStorage `kidsArcade.testTime` = '19:45'.
  Tests drive the clock with `Arcade.parent._tick()` / `.add(sec, game, player)`. Test: `tests/test_parent.py`.
  The page is a canvas menu (Nov 21, "The canvas page" in parent/parent.js; the HTML cards are only the fallback): screen
  `parent-door` (button `hold`: a canvas HOLD button, `{ hold: 3000 }` in a buttons row, `ArcadeMenus.holding` = how full) and
  `parent` (top = round tabs `kid-<id>` / `device` / `help`; kid rows: chips, two SVG charts (`weekSVG`, `gamesSVG`), buttons
  `limit-<min>`, `more`, `music`, slider `musicvol`; device: `mute`, slider `sfx`, `gfx-auto/low/medium/high/ultra`; help: `report`, `clear`
  (tap twice); footer `home`). Hooks `__parentView(id)` (what a kid's tab shows), `__parentReport()` (the mailto link).
  `tests/cmenu.py` `tap_shown(pg, attr)` scrolls the menu with the mouse wheel until the thing is in sight, then taps it.
- **Lite drawing** (Nov 16, in the kit's `start()`): slow frames for a while -> the canvas is drawn with fewer pixels
  (`lite` 1, then 2) + fewer particles, and `Arcade.parent.markSlow()` remembers it. The Parent corner's Drawing quality
  (`gfx`: auto / low / medium / high / ultra, Dec 22) overrides: `GFX` in arcade/parent.js = the lite level each starts at (low 2, medium 1,
  high + ultra 0; only auto moves by itself); `Arcade.parent.liteStart()` / `.gfx()` / `.setGfx(v)` / `.ultra()`; old saves 'fast' = medium,
  'sharp' = high (`gfxName()` in `load()`). Ultra = up to 3 pixels a dot (`ultra` in the kit's `resize()`) + `Particles.rich` (x1.3 sparkles,
  MAX x1.5); `g.liteInfo().ultra / .gfx`. `g.lite()` / `g.setLite(n)` for tests. Games need do nothing. Test: the drawing-quality part of `tests/test_parent.py`.
  **Back up** (Dec 17): `watchSpeed()` ignores the first 1.5 s of play (`warm`), and goes one lite level back up after 6 s of quick frames with room to spare (`perf.work` = step + draw ms, averaged); slow again within 15 s = stays lite on that page (`upLock`, also after `g.setLite`). 20 s sharp = `Arcade.parent.markFast()` clears the slow mark. `g.liteInfo()`, `g.liteTest` (tests); test in `tests/test_frames.py`. **Even 30**: still slow (> 22 ms a frame for 3 s) at lite 2 = `half`: frame() skips a refresh when < 30 ms went by (fixed steps keep the speed); 8 s of small work = full speed again, once (`halfOut`; coming back = `halfLock`). `g.liteTest.half(on)`.
- **Turbo Bike tracks** (`bike/bike.js`, Nov 17): 10 `TRACKS`, each a list of `PIECES` names + a `theme` (`THEMES`) + `par`
  + `diff` (the game's `levelDifficulty`, so adding a track never changes the old ones; never change an id). The 5 newer
  places each have a `special`: `splash` (water across the track), `jelly` (bounce pads, always land fine), `lights`
  (theme `dark`: `drawNight()` cuts lamp + headlight holes in a dark layer), `loop` (`rideLoop()` takes the bike round by
  itself, also the computer riders), `lift` (moving ramps, height x `liftK()` on the race clock). Test: `tests/test_bike_tracks.py`.
  **Living backgrounds** (Nov 22, new plan point 2): the "Living backgrounds" section above `drawBg()`: `PAINT[theme].far/mid/near`
  paint 3 strips (`STRIPS`: top y + parallax speed + haze) ONCE into hidden canvases (`sceneFor()` / `paintScene()`, repainted only
  when the place, time or sharpness changes); each strip is `LOOP` (1440) wide and must join up with itself (use `ridge()` /
  `peaks()` / `mesas()` and `wrap(x, fn)` for things near an edge; the test checks the seam). Live and cheap: `drawClouds()`,
  `drawFloaters()` (`FLOATERS` per theme, worked out from the clock), `drawSmoke()`. A track's `time` ('evening' / 'dawn', `TIMES`)
  changes the sky + tints the strips. Calm motion: the scenery clock stops and floaters hide. Hook `__bikeScene` (draw / info /
  time / canvases); preview `tools/preview_bike_scenery.py`; test `tests/test_bike_scenery.py`.
  **The crowd + the finish** (Dec 17, visual plan): `hypeCrowd(secs, screenX)` (next to `cheer()`, real seconds) makes the grandstand fans (shirt + head, `FAN_SKIN`) jump with arms up in a wave from that x (`fanJump()`); trick landings 1.6 s (combo 2.4), a perfect landing 1.0 s. Just before `T.finish` (within `b.v * 0.3`, not Friends) `finSlow` = `g.film.slow(0.32, 0.95)` + `g.film.push(...)` + a 9 s cheer; render calls `g.film.hud(ctx)` before the HUD. Hook `__bikeState().crowd` (`up` = fans up last frame, `on`), `.slowmo`, `.film`. Test in `tests/test_bike_tricks.py`.
  **The rider moves** (Dec 17, visual plan): `RIDER` clips (wait / ride / tuck / air = hip, shoulder, head, knee, foot numbers) + `RIDER_SHOTS` (land / pump / cheer: `cy` = crouch, `arm` 1 = fist up, 2 = both) on an `Arcade.motion.Animator` in `riderTick()` (also during the countdown; `riderAfter()` keeps the finish cheer going in render once the state is 'over'); drawBike opt `rider` (player only; tricks still blend on top). Hook `__bikeState().rider` (now, shot, `shotsSeen`). Test: the rider part of `tests/test_bike_tricks.py`.
  **Mud that sticks** (Dec 17, visual plan): `mudTick()` (called after the ground step) / `shakeMud()` (every landing) / `washMud()` (into water) next to `cheer()`; `b.dirt` 0..1 (`MUD` = grow / dry / shake numbers), drawn by `drawMud()` from `MUD_SPOTS` (each spot shows past its `at`; tire spots turn with the wheel) via `drawBike` opt `mud` (player only). Looks only. Hooks `__bikeState().dirt` / `.mud` (splats, washes, patches, water). Test: the mud part of `tests/test_bike_tricks.py`.
  **Big tricks** (Dec 9, 20-point plan #12): in the air a tap on the game picture (`tapTrick` = `pointer.justDown`, or F / Enter)
  starts `startTrick(g, 'tap')` = 'flip' / 'spin' in turn (`b.nextSpin`); a tap on / just before a ramp queues it (`b.queued.kind
  'tap'`). `b.trick.p` 0..1 at `BIG_TRICK[kind]` s; Easy / little / one thumb hurry it with `timeToLand(b)` so it always finishes,
  Normal up to 1.8x (a tap with < 0.22 s left is ignored), Challenge never. Landing: `kinds` landed -> `TRICK_COINS` via
  `gainCoins(g, n)` (shared with track coins: wallet, daily, house coins), `stats.flips/spins/trickCoins`; cut short = Normal
  "Almost!" (`stats.almost`, wobble), Challenge tumble (`where` ':trick'). `drawBike` turns the bike (flip = rotate round its middle,
  spin = squeeze sideways), poses `flip` (tuck) / `spin`; `drawTapHint()` while `save.data.bigTricks < 3`. Trophies `flipper`,
  `spinner`, `combo`. Show me's left hand taps on a ramp approach (`demoFlip`); the robot taps with `__bikeKid(on, seed, true)`.
  Hooks `__bikeTrick(kind)`, `__bikeState().trick / .hints`. Test `tests/test_bike_tricks.py`.
  **Cups** (Nov 18): `CUPS` (`mini` = t1, t2, t7; `big` = all 10, open after one Mini Cup). The cup tiles at the end of `levels()`
  are made by `cupRace(g, key)` = the NEXT race's track with `id: key, cup: key, track, raceNo` (so the kit keeps one record per cup).
  Progress in `data.cups[key]` (`{active, race, points, last}`), `cupFinish()` gives `CUP_POINTS` and shows the table / podium.
  `data.cupsDone`, `cupBest`, `cupWins` (first win = house coins). Test: `tests/test_bike_cup.py`.
  **Bike Shop** (Nov 19): title-menu button (`menuExtras`) -> `openShop(g)`. `shopData(g)` = `data.wallet` (every track coin;
  old saves start at `coinsAll`), `data.up` ({engine, cool, tires}: 0-3, `UPGRADES`), `data.look` ({paint, flames, sticker}),
  `data.owned`. `myBike(g)` = picked bike + upgrades + looks (that's `bikeDef` in a race); `drawBike` opts `flames`, `sticker`
  (`drawSticker()`). Test: `tests/test_bike_shop.py`.
  **Garage** (Dec 17, Keith: "new bikes, unlocks, more abilities"): the round **Bikes** button on the title (`config.titleExtras`,
  attr `garage`) -> `openGarage(g)`, screen `garage`: the picked bike on a stage + 9 tiles `bike-<id>`. 5 bikes cost track coins
  (`b.cost`, owned = `data.owned` has `'bike:<id>'`, `getBike()` buys + picks) and each has one `power` (`hasPower()`):
  `hop` Bunny Hopper (take-offs `vy * HOP_K + HOP_UP`), `magnet` Coin Magnet (`collectCoins` pulls coins within `MAGNET_REACH`,
  `stats.pulled`), `mud` Mud Monster (`bikeDef.mud = 1`: no mud or water slow-down), `rocket` (turbo `ROCKET_K` faster),
  `rainbow` = hop + magnet + mud. Looks: `drawBike` opts `kind` (ears, magnet, knobby tires, rocket flame) + `pattern`
  (`drawPattern`: rainbow, stripes, dots, checks, stars). The same tiles are in Prizes -> Unlocks (`extraRows`). Trophies
  `newbike`, `allbikes`. `__bikeState().ride.kind/.power`. Test: `tests/test_bike_garage.py`.
  **More looks** (Dec 17): 16 `PAINTS`; `PATTERNS` on the tank (`look.pattern`, owned `'pattern:<id>'`, 20 coins, trophy
  `patterns`) and colored wheel hubs `RIMS` (`look.rim`, owned `'rim:<color>'`, 10 coins; `drawBike` opt `rim`). Shop tiles
  `pattern-<id>`, `rim-<color without #>`; tap yours again to take it off. `__bikeState().ride.pattern/.rim`.
  **Launch polish** (Dec 18): a Garage tap says `sayBike()` = name + `POWER_WORDS[powerOf(b)]`, or the coins / `b.need`
  still missing (`ArcadeVoice.say`, so only with the voice on). Results chips are pictures (`CLOCK_ICON` time, `GOAL_ICON`
  medal time when there's no medal, `LAND_ICON` perfect landings) so the row fits a sideways phone. `trackPic()` adds
  `THEME_MARK` (cactus, pines, volcano...) when a track has no `special`. The cup's last results use `starsRow: false`.
  **Helping hands** (Dec 18): `helpTick()` each frame. First ride on t1 (`data.rodeOnce` not set, not little / one thumb):
  no Gas 1 s after GO = `showHand()` (a page element `.bike-help-hand` over `.ar-pad button[data-key="ArrowRight"]`)
  + "Hold the green button to go!"; first big air says the flip tip once (`data.toldFlip`). 8 s with no input = the hand
  again. 20 s trying (or 3 tumbles) without 250 px progress = "Here's a push!" to `flatSpot()` (never when idle, never in
  Friends). `__bikeState().help` {hand, said, nudges, idle, pushGround}. Test: `tests/test_bike_help.py` (also 48 px buttons).
  **Builder** (Nov 21, night, plan #8): screen `build`: top buttons `add` / `remove` / `dice` (`diceTrack()`), a `cols` row =
  the track's boxes `piece-<i>` (picked = the box a piece goes in) + every piece `put-<name>` (`BUILD_PIECES`), places `theme-*`,
  `race`. 4-12 boxes (`MIN_BOXES` / `MAX_BOXES`), saved in `data.custom` on every change. Piece `boost` / `boost2` = boost pads
  (`boostAt()`, `b.zoom`; AIs too). Friends: the room maker's track is the lobby choice `my~<theme>~<letters>` (`packTrack()` /
  `unpackTrack()`; letters = places in `PIECE_KEYS` = `Object.keys(PIECES)`: only ever add pieces at the END), level `fr-my`.
  Hooks `__bikeBuild` (pack / unpack / dice / set), `__bikeState().level/.pieces/.theme`. Test: `tests/test_bike_build.py`.
  **Daily Ghost Race** (Nov 21, plan #9): "The Daily Ghost Race" section after the cups. `ghostTrack(little)` = the track from the
  date (same clock as the Daily Surprise: `kidsArcade.testDay`; big kids all 10 jumping 3 a day, little kids `LITTLE_GHOST`), level
  `ghostLevel(g)` = `dg-<track>` (`daily: true`, `noStart`, section 'Ghost Race', also the title menu's Ghost button `ghost`).
  Wisp = a computer rider (`stepRider()`, shared with Zip / Moxie / Bolt, no rubber band) whose whole ride `planWisp()` works out
  at the start (`simRider(skill)`, searched until he finishes at par x `GHOST_PACE`); `wispAt(t)` plays it back, `drawWisp()`
  (drawBike opt `ghost`). `ghostFinish()`: `data.ghostDay` / `ghostWins` / `ghostDays` (newest 30), first win a day = 1 house
  coin, trophies `ghost` + secret `ghostweek`; results = `ghostResultSVG()` (row kind 'ghost'). Hooks `__bikeGhost`
  (track / sim / play), `__bikeState().wisp`. Test: `tests/test_bike_ghost.py`.
  **Menu backdrop** (Dec 17): with no race (`!T`) render draws `drawBg()` (last place, else meadow) drifting + a ground strip; `__bikeScene.menuBg()`.
- **Treasure Trail** (`trail/trail.js`): `ADVENTURES` (rooms left to right) + `THEMES`; each room's still art is painted once
  (`buildArt()`: `cvFar` / `cvMid` / `cvGround`). **Living backgrounds** (Nov 22): "Living backgrounds" section above `drawBackground()`:
  `drawFloaters()` per theme (river butterflies + leaves, deep leaves + mist, temple dust; dusk fireflies), `drawBeams()` (temple),
  `drawSkyBits()` (stars); Sunset Swamp gets later room by room (`duskK()` = room / last room, `NIGHT` colors). Calm motion: clock
  stands still, no floaters. Hook `__trailScene.draw(ctx, adv, room, t, n, bgOnly)`, preview `tools/preview_trail_scenery.py`.
  **Rainbow Falls + Mushroom Hollow** (Nov 24, plan point 7): adventures `falls` / `shroom` (after `dusk`; themes with `falls: true` =
  rainbow + cliffs with waterfalls (`FALLS`, streaks in `drawFloaters()` use `farOff`) / `shrooms: true` = `bigShroom()` instead of tree
  trunks, glowing spores). Two new room types: `raft` (`R.rafts`, `raftAt(r, t)` = {x, vx, dock -1/0/1}, a pure function of time like
  the hippos: waits `diff.raftWait` at each bank, floats at `diff.raftSpeed`; `raftUnder()`, `groundAt()` counts it; standing on it
  carries you; the "fence" clamps you onto it while an end isn't touching a bank; one thumb waits for `dock === -1` and ignores taps
  there) and `bounce` (`R.shrooms`, caps at `SHROOM_TOP`, `shroomAt()`, landing = `BOUNCE_V` up, `m.boing`; `jumpGood()` counts a cap
  as a landing). Trophies `raft`, `bounce`, `rainbow`. Hooks `__trailTest.raftAt/onRaft/boings`. Test `tests/test_trail_new.py`.
- **Treasure Trail's characters** (Dec 17, visual plan): the section "CHARACTERS THAT MOVE" in trail.js. `animate(dt)` runs after every `step()` (and on
  the real clock once you reach camp, `animateEnd()`); it only READS the rules (`p`, `room`), never changes them. Explorer: `EX_CLIPS` / `EX_SHOTS` (poses
  f1 f2 b1 b2 = legs, a1 a2 c1 c2 = arms) on an Animator + `ex` (turn, look, hat, pack, scarf, `hang` = the body on the vine, `ox oy rot` = the jump
  onto / off the vine melting away, `sink`); `drawExplorer(..., menu = true)` = a still pose. Animals get their life the first time: `snakeLife()` (idle =
  asleep / watch / duck, shots peek / hiss), `hippoLife()` (idle / carry / breath (cheeks full = about to dive) / dip), `batLife()`. Vines: `vineTick()` (bend, rip, dip),
  `vinePoint()`; thin ones = `cvMid.hangers` (placed while painting the room, drawn live by `drawHangers()`, pushed in `hangerTick()`). Temple: `dustAt()` /
  `stirDust()`, `drawBeams(ctx, t, k)` behind + in front, `drawPools()`. Film: `film`, `endAt`. Hook `__trailLife()`; `tools/preview_trail.py` shows every pose;
  test `tests/test_trail_alive.py`.
- **Archery's springy bow** (Dec 16, visual plan): `shoot()` sets `twang = { t, p, n }`; `drawArcher()` bends the bow with the pull, the string overshoots (`twangVib()`) while the pulling hand (`handB`) follows through; flying arrows wobble (`a.age`), a stuck arrow quivers round its tip (`quiverOf(a)`, `a.hitAt`). None of it in Calm. Hooks `__archeryState().twang / .quiver`; checked in `tests/test_archery.py`.
- **Archery slow-motion bullseye** (Dec 16, visual plan): `bullLookAhead()` (above `settle()`) flies a pretend copy of your arrow 0.24 s
- **Golf hole-in-one close-up** (Dec 17, visual plan): `aceLook(g, h, o)` (above `update()`, called at the start of the `roll` branch) runs `step()` on a copy of the ball on stroke 1 near the cup; a 'cup' within 60 steps (0.5 s) = `g.film.slow` + `g.film.push` at the cup's screen spot (`zoomK(S.box, g.W)`); `S.aceLooked`, `__golfState().aceSlows`. Render calls `g.film.hud(ctx)` before the score.
- **Golf ponds + flags** (Dec 17, visual plan): `drawWaterShine(ctx, s, st)` (glints + the deep band, clipped to the pond) and `drawFlagCloth(ctx, color, st)` (drawn at the pole's foot) sit above `drawBall()` in golf.js; `st` = the scenery clock (still in Calm).
- **Space deeper space** (Dec 17, visual plan): `paintDust(theme)` in space.js (after `makeBackground()`: soft blobs + specks painted once into a `DUST_W` canvas that loops; none for `deco: 'nebula'`), drawn first in `drawBackground()`; `drawPlanet()` adds a halo, a shadow side and a rim (`hexA()`); art.js `drawShip` opt `bank` squeezes the ship from the side. Hook `__spaceState().scene`. Also `shotTrail()` (fading dots behind shots, `TRAIL_COL` per kind, off in lite) and `ringBurst(g, x, y, r, color)` (two ring particles when an enemy / boss pops; none in Calm); `scene.trails` / `.rings` count them. Boss entrance: `boss.enter = { t, dur, x0, y0 }` (set in `startBoss()`, eased with an overshoot in the boss update), `warp` (0..1, stars rush + stretch, none in Calm); `__spaceTest.boss(kind)`, `scene.warp / .entrances / .enter`.
- **Bike suspension** (Dec 17, visual plan): `suspension(b, dt)` above `drawBike()` in bike.js (`b.sus` = an `Arcade.motion.Suspension`; speeding up -> pitch, slope changes + bumps + `b.susKick` (set on landing, bigger after more air) -> heave); `drawBike` opt `sus` tips + sinks the frame about the back hub and draws the yellow back shock; not while crashed. Wheelies: `wheelie(g, b, dt, turbo)` next to `suspension()` (b.wh / b.whV, a spring; a fresh Turbo press on the ground kicks it), drawBike opt `wheelie` tips the bike round the back wheel; `__bikeState().wheelies / .wh`.
- **Hoops spring net + board shake** (Dec 17, visual plan): above `drawRim()` in hoops.js: `netCloth(n)` (NET_K 16 x NET_ROWS 3 knots on `net.k`), `stepNet(n, dt, balls)` (springs + neighbours; a 'drop' ball bulges it; also the neighbours' `nb.net`), `whipNet()` (basket), `shiverNet()` (rim / board hit); `net.kick` = the backboard shake (drawMachine, 0 in Calm). Hook `__hoopsState().netCloth / .boardKick`.
  ahead; a stop worth 10 = `g.film.slow` + `g.film.push` (not in Friends; `__archeryState().bullSlows / .film`). Games call `g.film.hud(ctx)`
  before their score so it doesn't lean with the camera (archery, fishing, quest). Test `tests/test_archery.py` + `tests/test_motion.py`.
- **Archery living backgrounds** (Nov 22, plan point 2): "Living backgrounds" section in archery.js: `paintScene()` paints
  `sky` / `far` / `land` once per place + time + hills + sharpness (`sceneFor()`, `scenes`); live bits between them (`drawSails`,
  `drawBoat`, `drawWaves`, `drawBirds`, `drawSmoke`, swaying `tree` / `palm`, nodding `flower`) and `drawAir()` floaters are worked
  out from `scT()` (= 0 in Calm motion; floaters hide). Level `time`: `TIMES` evening / sunset / dawn (l3, l6, l8). Hook
  `__archeryScene` (draw / levels / cached / level(id)), preview `tools/preview_archery_scenery.py`, test `tests/test_living_scenery.py`.
  **Autumn Woods** (Nov 24, plan point 7): the 4th place (`THEMES.autumn`, levels l10-l12 + `fr-autumn`; `leaf()`, `pumpkin()`,
  `barn()`, `autumnTree()`, falling leaves in `drawAir()`). Ring targets can `swing: {top, len, amp, speed}` (a pendulum in
  `posOf()`, drawn by `drawSwing()`, no post under it in `probe()`). Every level has `diff` (`config.levelDifficulty`), so new
  levels never shift the old ones' difficulty.
- **Hoop Heroes challenge courts** (Nov 24, plan point 7): `LEVELS` c1-c4 have `court` ('gold' every 3rd ball = 5 points,
  `goldNow()`; 'updown' = `rimAt(t)` sets `RIM_H` (now a `let`, `BASE_RIM` 2.3); 'zoom' = `hoopZAt(t)`, far than `ZOOM_3` = 3 points,
  `threeNow()`, no bonus; 'hot' = starts on fire, fire baskets 3, relights at 2 in a row), `section: 'Challenges'` (rivals get
  'Rivals' in `levels()`; `config.levelTabs`), no rival (`solo()`), stars from `L.stars` (Easy x0.8). Each court opens after a star
  on the one before. `aimFor(t0)` = the perfect pull + aim at where the hoop WILL be (shoot's assist, demo, kid). Every level has
  `diff` (`config.levelDifficulty`). Trophies `golden`, `courts`; ball `disco`. Hooks `__hoopsCourt()`, `__hoopsAimAhead()`
  (`__hoopsAimNow()` still aims at the hoop as it is now). Test `tests/test_hoops_courts.py`.
- **Hoops + golf living backgrounds** (Nov 22, plan point 2, part 4): each game's "Living backgrounds" section. Hoops: a level's
  `sky` (NOT `time`: that's the clock's seconds) = day / sunset / evening / night (`TIMES`), the two windows (`windowRects()`), the hall
  painted once into `back` + `front` (`hallFor()` / `paintHall()`), live `drawWindowSky()` + `drawShow()` (spotlights; level `show`
  'finals' = confetti, 'disco'); the neighbors' veil starts at y 140. Golf: a hole's `time` (h8/b8 sunset, h9/b9 evening), `sceneInfo()`,
  `sceneBase()` (ground + still deco painted once; flowers + palms are live), `drawScenery()` (under the course), `drawAir()` (cloud
  shadows, butterflies / bird shadows / gulls, the time wash, fireflies; over the course, under the score). Both use `scT()` (0 in Calm
  motion). Hooks `__hoopsScene` (levels / draw / cached / level(id)), `__golfScene` (levels / draw / cached); previews
  `tools/preview_hoops_scenery.py`, `tools/preview_golf_scenery.py`; test `tests/test_living_scenery.py`.
- **Claw Catch** (`claw/`, Nov 26, Keith live: "Create a claw game"; he picked prizes for a shelf + My House, and kid-fair
  grabbing): **real physics since Nov 27 (20-point plan #3): Matter.js** (`arcade/matter.min.js`, only claw/index.html loads it;
  "The toy pile, on REAL physics" in claw.js: `newWorld()` = floor + glass + chute wall + left chute side + 2 static finger-tip
  bodies moved with `setPosition(..., true)` each step (`tipAt(side)`); each toy `t.body` (circle, radius r x `BODY` 0.88); collision
  kinds `setKind(t, 'pile' | 'free' | 'held')` (free = the fingers pass through it: the aimed toy `S.target` (also static until grabbed,
  `aimAt()`), a toy that just slipped (back to pile once clear of the tips), chute toys; held = no walls, so it floats over the chute wall);
  a grab = `S.w.spring` (a Matter Constraint from the claw: stiffness 0.5 firm / 0.07 wobble; removed by `letGo()`); `S.oL / S.oR` =
  how open each finger is (`fingerShut()` stops it at the toy's side); the squish is only drawn (`t.sq` spring, scaled from the toy's
  bottom) and toys get a gentle sit-up torque. The hold (`HOLD`) is decided from `S.aimed` = where the child aimed at Drop. Hooks
  `__clawState().engine/.bodies/.fingers/.spring/.squishes/.tips`, `__clawTest.moving()` (wait for it < 0.3 before aiming in a test)
  / `.toy(i)`.) `claw/prizes.js` (`window.ClawPrizes`: `MACHINES` (4: toys / sea / sweets / space = the levels), `LIST` = 24 plush toys as
  SVG (100 x 100, body circle r 34 at 50,56; 5 + 1 `rare` golden one per machine), `svg(id, gray)`, `won(save)`) is loaded by the game AND
  My House. `claw/claw.js`: the pile = balls with simple physics (`physics()`, `fillPile()` settles 13 toys at setup, `refill()` drops a new
  one after each prize); the claw's `phase`: aim -> down -> close -> up -> carry -> release -> home (-> `nextTry()` / `finishRound()`).
  How it holds only depends on how near the MIDDLE of the toy it comes down (`HOLD`: firm / wobble / slips via `slipAt`); `LUCKY_AFTER`
  misses in a row = the golden lucky claw (holds anything). Easy + little kids: a still claw eases onto the toy under it; one thumb:
  the claw slides by itself (`S.auto`), Drop only. The big red button is drawn on the machine (`BTN`, tappable) + the kit's pad.
  Levels' difficulty: `levelDifficulty` (toys Easy, sea + sweets Normal, space Challenge). Saved: `data.got = { toyId: n }`, `data.total`.
  Prize Shelf = screen `shelf` (title menu button `shelf`, tiles `prize-<id>`). My House: the bedroom's `toy` spot also has items `prize-<id>`
  (`price: 0` + `prize`: never bought, only listed once won, `hasPrize()`; no prizes yet = a locked `prize-none` tile). Hooks `__clawState()`, `__clawTest`
  (`moveTo`, `drop`, `best`, `under`, `btn`, `shelf`). Test `tests/test_claw.py`.
  **Friends** (Dec 10, 20-point plan #13; the "Friends" section above "Drawing" in claw.js): levels `fr-<machine>` (`FR_LEVELS`,
  `lv.machine`, always 'normal'), `FR_TRIES` (4) turns each, one drop a turn; `activeSeat()` = fewest turns done (ties: seat
  order), `myTurn()`. Only the active phone runs Matter.js: it sends `snapshot()` (`{t:'move', k:'s', p, c:[cx, drop, oL, oR,
  sway], l, h, w, o, toys:[[uid, P.LIST index, r, x, y, rot*100, chute]]}`, ~400 bytes, every `SNAP_EVERY` 0.1 s); watchers
  `showSnap()` (their own bodies cleared: `clearToys()`; toys become plain pictures that glide in `friendsTick()`); a turn ends
  in `endTurn()` (from `nextTry()`, waits for `S.refill`) = `{t:'done', n, snap}`; the next phone `adopt(snap)`s it into new
  bodies (toys keep their `uid`, `S.uid` counter). `{t:'score', id}` = a prize (`friendPrize()`: shown with the winner's face, saved
  only on the winner's phone). Each player's lucky claw is kept in `F.myLucky` / `F.myMisses`. Aim clock `FR_AIM` 20 s for all.
  Drawing: `drawFriends()` (faces left of the machine, the face on the carriage, the big face at a new turn), results
  `standingsSVG()` (`rowsTop`, `starsRow: false`). Trophy `pals`. Hook `__clawState().friends` (`order`, `turn`, `done`, `won`,
  `snaps`, `sentLen`, `mine`, `uids`, `physics` = toys with a body). Test `tests/test_claw_friends.py` (local switchboard).
- **Bowling Buddies** (`bowl/`, Dec 6, 20-point plan #10: the first REAL 3D game): three.js (`arcade/three.min.js`, our own
  small build: `tools/make_three.py` + `tools/three/entry.mjs`, add a part there if the game needs more of three.js) draws into its
  own WebGL canvas (`startGL()`, `sceneFor(place)`, `placePins()`, `draw3D()`), which is copied into the kit's game picture every
  frame, so menus / particles / trails / pads work as usual; without WebGL (`glFailed`) `drawFlat()` draws the same alley flat with
  our own `toScreen(x, y, z)` (the same camera; also used for particles, the trail and the hint). `bowl/art.js` (`window.BowlArt`):
  `PLACES` (sunny / ice (`friction` 0.55) / pond / disco = the levels; `pins` = which pin kinds), flat SVGs `pinSVG(kind)` ('pin' /
  'penguin' / 'duck'), `ballSVG`, `placeSVG`, and `build3D(THREE)` -> `makePin(kind)` (parts + an ink outline = the shape pushed out
  along its normals, drawn BackSide: `hull()`), `makeBall(R)` (painted texture so it shows rolling), `makeShadow`, `makeAlley(p, L)`
  (lane texture, gutters, walls, the arch with bulbs + a big dancing pin, each place's far things, `userData.bumpers`). An SVG must
  never have an attribute twice (`OW(w)` / `CIW(w)`): the hub + stickers show it as an image and it wouldn't draw. Rules in bowl.js
  are our own physics on the floor (x left/right, z down the lane, y up; `L` = lane numbers, `HEAD_Z` the front pin): `stepBall()`
  (the Easy/Normal helper `HELP` curves it towards the pins; bumpers (`bumpersOn()` = Easy) bounce, else `gutter`), each pin =
  circles on the floor (`circles(p)`: foot + middle + top when it leans), `knock()` makes it lean (`tilt`, `tiltV`, `dir`), a small
  lean springs back (a wobble), past `FALL` it topples and lies; `pinsHitPins()` passes the bump on; side walls `KICK_X`; out =
  'gutter' / 'pit'. States: aim -> roll -> settle -> show (banner: strike / spare / pins / gutter / miss) -> sweep -> next roll.
  Input `aimInput()`: slide sideways = move the ball, flick up = roll (speed from the flick, angle from its sideways part; uses the
  kit's `startX/startY` so a very quick flick still counts); Left/Right + Space; little kids / one thumb: a tap rolls straight; one
  thumb = the ball glides by itself. Scoring: pins + 5 a strike + 3 a spare; `FRAMES` 3 Easy / 5; Easy = 6 pins (`rack(6)`), else 10.
  Stars from the part of all pins knocked. Looks: `['color', 'trail']` (the ball's paint, a trail behind it). Saved `data.pins`,
  `strikes`, `spares`, `games`. Hooks `__bowlState()` (`gl`, `screenBall`, `lastRoll`...), `__bowlTest` (`roll`, `rollNow` = a whole
  roll at once, `step(sec)`, `noGL()`). Test `tests/test_bowl.py`.
  **Curved shots** (Dec 18, visual plan): the swipe keeps its spots since the lowest point (`S.swipe.pts`); `bendOf(pts)` = -1..1 (how far the
  middle bows off the straight line; `BEND` from / full = the dead zone, the first 12 px up are left out because they may be the
  slide sideways). `roll(g, speed, angle, curve)`: `b.pull` = a steady sideways pull until `HEAD_Z` (a bumper, the gutter or the first pin ends
  it) + a start the other way, so it lands where a straight roll would; `b.out` = how far it swings (Easy / Normal: kept on the lane).
  `S.path` + `drawSwoosh()` = the ribbon; `S.hintBent` = the bent hint hand until `save.data.curves` is 3; trophy `curve`. Hooks
  `__bowlTest.roll(speed, angle, x, curve)` / `.rollNow(...)` / `.bendOf(pts)`, `__bowlState().path / .swoosh / .hintBent`, `lastRoll.curve / .out`.
- **Snowy Slopes** (`ski/`, Dec 15, Keith live: "a game like the old SkiFree"; he picked a friendly snow buddy instead of the
  yeti): `ski/art.js` (`window.SkiArt`: every picture is an SVG: `THINGS` (tree, rock, stump, snowman, mogul (`low`), ramp
  (`ramp`), flagL/flagR (+ `g` = green once passed), flake; each `w`, `h`, `foot` = where it stands, `hit` = its radius on the
  snow, `tall`), `SKIER_BODY(coat)` (the skis + poles are drawn live), `FLUFF_BODY(mouth)` ('smile' / 'open' / 'o'; his feet + arms
  live), `PLACES` (bunny / woods / flags / peak = the levels: `len`, snow colors, `night`), `placeSVG`, `skierSVG`, `fluffSVG`,
  `thingImg()` etc. = images made once). `ski/ski.js`: the slope = x (0 = middle, `HALF` 640 each way, woods beyond) and y down
  the hill; `makeCourse(place, md)` (seeded `RECIPE` per hill x `BUSY[md]`; gates first, edge trees, ramps (same on every
  difficulty), the rest, snowflake lines, one high `air` flake after each ramp; sorted by y). You: heading `h` -1..1 (`TURN` rad),
  speed towards `SPEED[md]` x (0.3 + 0.7 cos) (Down = tuck x1.2, Up = brake); `steer()` = keys, a held finger (towards it), a quick
  tap = `jump()`; Easy / little / one thumb: `danger()` nudges you away; one thumb: `autoPilot()` (next flake / gate). `hits()`:
  flakes, ramps (big jump, tap in the air = spin `SPIN_T`; Challenge: landing mid-spin = tumble), moguls (a little bounce),
  the rest = `tumble()` unless high enough (`tall` needs z > 70), flags just wobble; gates counted when you pass their y.
  Fluff (`chase()`; Dec 18: x `gateEase()` = 0.65% slower per gate, at most 10%, `__skiState().fluff.ease`): wakes at `chaseAt` (55% / Easy 62%), runs at `SPEED x FLUFF_K[md]` straight at you, hurries back when off
  the top, hops over things; < 34 px = `hugged()` -> `endRun()` (win: true, "Tag! Nice try!"); `crossFinish()` at len - 260.
  Results (Dec 17): a small pics row (60) + `chipsBeside: true` (a kit result option: the game's last `pics` row and the chips
  share one `cols` line, stacked on an upright phone) so a sideways phone / tablet shows it all.
  Stars: 1 + half the flakes (gates on Flag Run) + finished. Menu backdrop (Dec 18): `paintMenuBack()` paints sky, mountains, pines and the slope once into `menuBack` (null = a picture not loaded yet, tries again next frame); `drawMenuSlope()` adds the falling snow (not in Calm). Camera: you at `YOU_Y` 205 from the top. Looks hat + trail (world
  `fx`). Hooks `__skiState()`, `__skiTest` (step, goTo(y, x), things(kind), gates, jump, danger, clear, makeCourse). Test
  `tests/test_ski.py`; (Dec 17) `endAt` = when the finish / hug began, the film bars close in on the real clock in render (the game stops stepping after `g.finish()`), `__skiState().endFilm`. Before any run, render draws `drawMenuSlope()` (snow, pines, a snowman) as the picture behind the menus. Visual (Dec 17): snow spray in `move()` (`sprays`), `slopeTile(P)` (a 480 tile painted once per hill: drifts + streaks, `tiles`) + `drawSlope()` (glints, not in Calm / lite), `drawTracks()` = a groove that fades; `__skiState().sprays / .glints / .tiles`.
  **The mountain** (Dec 17, visual plan; section "The mountain" above `drawFinish()`): `bankStrip()` (a snowbank strip painted once per place, mirrored for the right edge), `drawLift()` (`LIFT_X` on the right bank; the right-hand woods stand back `LIFT_ROOM`; towers every `TOWER_GAP`, `cableH(y)` = the sag; drawn after everything), `drawFlag()` (gate flags drawn live, they flap), `windTick()` / `drawWind()` (`S.wind`: gusts, looks only). `sceneT()` = 0 in Calm. Hooks `__skiState().scene`, `__skiTest.gust(dir)`.
  **The skier moves** (Dec 17, visual plan): "The skier moves" section in ski.js: clips `SKIER` (ride / tuck / brake / air / hug) + `SKIER_SHOTS` (land, plantL / plantR = a pole plant when the turn swaps sides, cheer from `crossFinish()`) on `Arcade.motion.Animator`; `skierTick(dt)` at the end of `update()` -> `S.you.pose`; `drawYou()` draws the poles, the body (squashed by the crouch `c` + `dc` from the boots), then live sleeves + mittens from `hand(s)`. Only looks. Hook `__skiState().skier` (`now`, `shot`, `pose`, `shotsSeen`); checks in `tests/test_ski.py`.
  **Wind lines** (Dec 17, visual plan): bike + ski call the kit's `g.juice.rush(amount, angle)` every step while really fast (bike: speed > 520 or a boost pad, its old `lines` are gone; ski: v / SPEED > 1.04 or a big ramp jump, angle = the way you ski); counted in `__bikeState().rushes` / `__skiState().rushes`, checked in test_bike / test_ski.
  **Contact shadows** (Dec 17, visual plan): `Arcade.draw.shadow(ctx, x, y, w, { up, ry, dark, tint, fall })` (shared.js, next to `meter()`) = a soft oval on the ground that shrinks + fades as `up` (height) grows (`fall` = how fast; flat in lite); `Arcade.draw.shadows` counts them. Bike (under the player's bike), ski (skier: long, blue, down-right; Fluff), RC (`drawCar`, from `c.air` + lift). Checked in test_motion.
  **Motion trails** (Dec 17, visual plan): `g.juice.trail(key, { life })` (makeJuice in shared.js; key = a name or an object) `.add(x, y, on)` every step, `.draw(ctx, { color, width, alpha, glow })` where it belongs (same space as x, y; under the thing); fades over `life` (0.28 s, half in Calm), one line in lite; `info().trail` / `.trails` count spots. Bike `trail('bike')` (turbo > 560 or a boost pad), ski `trail('you', { life: 0.1 })` (tuck / big jump), RC `trail(c)` in `drive()` (boost), drawn under the cars. Checked in test_motion, test_bike, test_ski, test_rc_feel.
  **Counting numbers** (Dec 17, visual plan): `g.juice.count(key, value)` returns the number to draw: it rolls up to a new value in about a third of a second (down = at once); `info().count` = how many rises. Space (score, combo), bike (coins), RC (Coin Rush). Checked in test_motion.
- **Feed the Animals** (`feed/`, Nov 29, 20-point plan #9: a game for the youngest, no reading, no losing): `feed/art.js`
  (`window.FeedArt`: `ANIMALS` (12, each `foods` = its 2 wishes, `mouth` = [x, y] in its 200 x 200 box, `top` = head top for hats,
  `voice`), `FOODS` (13, 100 x 100 SVG, no faces), `PLACES` (4 = the levels: farm / jungle / woods / pond, 3 animals each + `extra`
  foods + colors), `animalSVG(id, face)` (faces idle / blink / want / chew / no, all built from shared parts), `foodSVG(id)`,
  `placeSVG(id)`; preview `tools/preview_feed.py`). `feed/feed.js`: animals stand at `FOOT`, a speech bubble shows `an.wish =
  { food, n, left }` (n 2 = "two, please", Challenge only), the picnic blanket's `S.slots` always hold every wished food
  (`ensureTray()`, `spareFood()`); drag = `S.drag` -> `letGo()` -> a gulp in `S.fly` -> `offer()` (right = chew + dance + a
  heart, wrong = `an.no` head shake, the food flies `back()`); tap a food = `S.sel`, then tap an animal = it flies over; a tap
  on an animal = `tickle()`. Hint glow after `HINT` s (little kids 3). `S.fed >= S.goal` -> `startParty()` -> `finishRound()`
  (no score; stars from `S.oops`; the results show the fed animals). `mode(g)` = Easy for little kids (2 animals, 3 slots,
  drops anywhere on the animal count). Background painted once (`paintBg()`: sky, `props()`, `pond()`, blanket + plates).
  Hats on every animal (`Arcade.looks.drawHat` in `drawAnimal()`), trail behind the dragged food. `levelDifficulty`: farm +
  jungle Easy, woods Normal, pond Challenge. Saved: `data.snacks`, `data.fed[animal]`. Hooks `__feedState()`, `__feedTest`
  (`route(i)`, `wrong(i)`, `feed(i)`, `images()`). Test `tests/test_feed.py`.
- **Putt-Putt Park** (`golf/golf.js`, mini golf, Nov 13): the 9 holes are a list (`HOLES`: greens as corner lists, tee, cup, par, and
  bumpers / sand / water / slopes / spinner / slider / pipes). Nov 22: a 2nd course, **Seaside Cove** (`BEACH`: holes `b1`-`b9`, adds
  `crabs` (moving bumpers, `crabPos()`), `bridges` (rects where water doesn't count: `wet()`), `castles` (blocks drawn as sandcastles));
  `COURSES` (section + `look` colors + course tile id `course` / `course2`), `courseOf(id)`; the picker has `levelTabs` Park / Beach;
  the beach opens after park hole 3 (`beachOpen`). All ball movement is one function, `step()`; the aiming dots and the
  test bot run the same function on a pretend ball (`sim()`). Test hooks: `__golfState()`, `__golfShoot(angle, power)`, `__golfBot()`. The ball rolls (Dec 16): `rollBall()` keeps a 3 x 3 turn `S.spin` (turned by distance / radius each picture), `drawBall(..., spin)` draws the `DIMPLES` that face up + shading + a soft shadow; `__golfState().rolled`.
  A new daily challenge list must keep "never the same game two days in a row" (`tests/test_daily.py`; the list is walked 7 at a time).
- **Potion Quest, the brawler** (Dec 16, Keith): `quest/heroes.js` (`QuestHeroes`: a skeleton hero; `CLIPS` / `SHOTS` = poses as numbers, feet
  by `knee()`, `COMBO` = each hero's 3 swings, `swoosh()`), `quest/scenery.js` (`QuestScenery`: `PAINT` = 6 layers per theme painted ONCE at
  exactly the canvas's pixels (`layers()`, repainted when `canvas.width` changes), `tile()` copies whole pixels + only visible rows; live
  bits in `background()` / `front()`), `art.js` = baddies, jars, spells. quest.js: `SWING[n]` (0-2 combo, 3 = flying kick), `h.n` / `h.chain`,
  `JUMP`, `startJump()` / `updateJump()` (head boing), `launch()` / `updateFlying()` (foe state `fly`, `ko` = poofs on landing), `shatter()`,
  `animateHero()`. `hurtHero()` does nothing while `h.z > JUMP.clear`. Keys: arrows / WASD, Space / Z / J attack, C / K / Shift jump, X / L magic.
  Hooks `__questState().z/.swing/.hits/.flew/.kicks/.boings/.pose`, `__questTest.foe(type, x, y)`. Preview `tools/preview_quest.py`.
  Dec 17 (Keith): Ranger `bow: true` = `shootArrow()` when nothing is in reach (`heroTool()` 'bow' / 'sword', heroes.js draws `o.tool`/`o.pull`);
  held Attack (`controls().hold`, `h.charge` >= `CHARGE`) = `powerShot()` (wave / power / comet, `S.shots`, `updateShots()`, `boom()`);
  `SPELLS` + `afterSpell()`: `S.boost` shield / haste, wizard `f.frozen`, level 3 `S.friend` (`updateFriend()`, `Art.friend`). Hooks
  `.arrows/.charged/.charge/.shots/.tool/.friend/.friendHits/.boost/.frozen`. Plan for 15 levels / 100 monsters / boss upgrades: the
  Potion Quest helper's notes in /mnt/project-files/.task-notes/.
  Treasures (Dec 17): `GEAR` / `GEAR_FOR` (offered in that order), saved in `save.data.gear[heroId]`; `has(id)` in the rules;
  after a stage with a boss wave `finish()` -> `startTreasure()` = phase 'treasure' (`drawTreasure`, `Art.gear`); bots take the first.
  100 kinds (Dec 17): `KIND_BASES` x `LOOKS` (kind = base * 10 + look; `dress()` sets `f.kind/.hue/.acc/.quick`, saved in
  `save.data.seen`; art.js `dressUp()` + `ctx.filter` hue). Behaviour checks use `f.act` (= `FOES[type].like || type`), never `f.type`, so a
  new foe can move like an old one. 15 levels (Dec 17): s5..s15 after s4 in the file; the array is re-ordered (s5, s6 before s4 = play order
  s1 s2 s3 s5 s6 s4 s7..s15); ids never change. `autoJars()` fills `jars` when a stage has none. `story` = the banner (`storyBanner()`,
  Grumbo). `boss: true` = big boss (treasure + rainbow drop, `DROPS`), `boss: 'sub'` = sub-boss (FOES `sub: true`). New themes in
  scenery.js are `base` + `tint` (a CSS filter over a base theme). Hooks `.story/.jars/.endLines/.kinds/.found`, `__questTest.order()`.
- **Buttons never on the game** (Dec 16, Keith): `config.padsClear: true` in all 6 button games (a new one must set it): shared.js `padRoom()` gives
  the buttons room beside (`g.padSide` 'side', body.ar-padside) or below ('below') the picture, sets `--b`. Beside, pads are `lr` / `col` / `tri` / `solo`
  (classes from makePads, CSS at the end of shared.css). `view.flex` + `maxW: 960` (bike, rc, jungle, quest): `W` is a `let` = `g.W` (800-960), so place
  HUD things from `W`, never at a fixed x on the right; without touch buttons W is always 960. Checked in `tests/test_orientation.py`.
- **4-way pad + fan** (Dec 16): `config.buttons.layout = { left: 'cross', right: 'fan' }` (shared.js `crossAt()`; shared.css, `--b` = size): cross = the 4
  arrows in a diamond, a thumb between two holds both; fan = [top, beside, main].
- **Potion Quest** (`quest/`, Nov 13; Keith's "game like Golden Axe"): `quest/art.js` = the drawings, `quest/quest.js` = the rules.
  Nov 20: runs on **Phaser 3** like Jungle Jump ("THE PHASER ENGINE" in quest.js: headless Arcade Physics; the hero, baddies on
  the ground (one group that collides with itself) and pickups (overlap -> `pickUp()`) are zones; the rules still set where
  everyone wants to go and `stepWorld()` turns that into speeds, `world.singleStep()`, reads back) + canvas menus.
  Test hooks `__questTest.engine()/spots()/win()`.
  Lists at the top of quest.js: `HEROES` (knight / ranger / wizard), `FOES` (blob, mini, bigblob, hopper, roller, shroom, flutter, shell, rocky, king,
  snowpal, snowking; a foe with `boss: 'name'` is a boss: `isBoss()`, the boss bar, the intro words) and `STAGES` (waves = where the screen stops +
  who comes; jars; optional `win` = the results title). **Frosty Peak** (Nov 22, `s4`, theme `snow`): snowmen roll **snowballs** (`S.balls`,
  `throwBall()` / `updateBalls()` / `breakBall()`; a ball first `wait`s while `Art.snowLane()` shows its blue lane; bonks, sparks and spells break
  them, the bot steps out of lanes); the 2nd boss, the Frosty King (`snowking`: walks in, rolls volleys, slides away "Wheee!" when you're close,
  puffs out after 2 volleys, calls helpers twice, `f.balls` 3 -> 2 -> 1 = one snowball pops off every third). Hooks `__questState().balls /
  .bossType / .bossBalls`, `__questTest.hurtBoss(n)`. Walk by touching the ground, Space = bonk, X = magic (uses all potions).
  Out of hearts restarts at the same wave (`resume`); Next keeps the hero + potions (`carry`). Backgrounds are painted once
  into hidden canvases (`layers()` in art.js) because drawing them every frame was laggy: keep new scenery in those strips. Test hooks: `__questState()`, `__questPick(i)`, `__questBot(on, speed)`,
  `__questWave(n)`, `__questGive(n)`. Original characters only: never copy Golden Axe's names or looks.
- **Fishing's springy rod** (Dec 16, visual plan): `flex` in fishing.js (`flexStep()` from `update()`, `flexKick(v)` on cast / nibble / bite; `rodTip()` adds `flex.dx/dy * flex.x`); `drawLine()` sways a loose line and hums a tight one (> 0.7). Calm = no spring, no sway. `__fishingState().flex` = { x, v, want, kicks }; test_fishing checks the bend. Tails: `f.tp` (tail clock) runs at `f.beat` (1 calm, 1.5 curious, 2.2+ hooked); drawFish opts `tail` (the phase) + `thrash` (body swing); `fish[].beat` in the state hook. Reflections: `drawReflection()` (inside drawWater's clip, `REFLECT` depth / band / alpha), `__fishingState().reflectBands` counts bands drawn. The catch leap: `landFish()` starts `card.t` at -`LEAP` (0.75 s) with `card.leap`, `drawLeap()` (from drawCard) flies the fish up to the card's spot, `cardPops()` = the stars when the card appears; state hook `leaps` / `leaping`.
- **Fishing Frenzy** (`fishing/`): `fishing.js` = rules + drawings (the still parts of each place are painted once into hidden
  canvases, `layers()`; the pond angler sits in a bobbing rowboat, `boatBob()`). `aquarium.js` (loaded first, `window.FishExtras`)
  = the "more to do" from Nov 13: shells per catch, the Shell Shop (`BAITS`, `DECOR`), My Aquarium (an animated canvas: tap a
  fish = its name, tap the water = food) and 8 `GOALS` per place (one at a time, a picture at the top while fishing). The game
  hands it `window.FishGame` (fish list, `drawFish`...). Test hooks: `__fishingState()`, `__fishingTest`, `__fishingBot(on)`
  (plays by itself), `__fishTank()`. **Moonlight Bay** (Nov 22, `LOCS.night`, `night: true`, need 14 kinds): night fish have `glow`
  (a soft halo in `drawFish()`), `extra: 'lantern'`; `drawNightSky()`, `drawJetty()`, hat `nightcap`; goals in aquarium.js `GOALS.night`. The title menu's extra picture buttons (Book, Tank, Shop) use the kit's `menuExtras`. Canvas menus (Nov 21): screen ids `book`, `shop`, `tank`; tile attrs `rod-*`, `bait-*`, `decor-*`, `goal-<place>-<i>`, `fish-*`.
- **Touch pad** (Nov 23, new plan point 4, part 1): the kit's on-screen buttons (`config.buttons`, shared.js "On-screen touch
  buttons"): left pad = moving, right pad = doing; `main: true` = the biggest button, last in the list (outside edge); `color` (default
  by key: `PAD_COLORS`) = a tint at rest, lit up + glowing while held (`.down`). The PAD takes the touches (buttons are
  `pointer-events: none`): `padAt()` finds the nearest button, a thumb can roll from one to the next, several fingers each hold
  their own (`padHeld`, `padCount`). Hook `__pads()` (keys + every button's spot / lit / color). Test: `tests/test_touch.py`.
- **One thumb** (Nov 23, new plan point 4, part 2): `Arcade.profiles.oneThumb(p)` = the player's `thumb` (true / false) or, when
  not set, little kids. Switch `thumb` in the hub's `hub-players`; Parent corner buttons `thumb-auto/one/all`. A game opts in with
  `config.oneThumb = { buttons, stack, howTo }` (a 2nd pad set, class `thumb`; `body.ar-thumb` shows it instead of the `full` set) and
  helps more while `g.oneThumb`: Turbo Bike (lanes only, Up over Down; rides itself, lands flat), Mini RC Racers (Left + Right; drives
  itself with the little-kid steering help, gifts go off by themselves: `thumbItem()`), Fishing (Cast only; `lureHelper()` finds the
  nearest fish, early taps never scare, green x1.2), and (Nov 23, part 3) Jungle Jump (Jump only: `thumbControl()` walks right,
  stops where `safeAt()` says no (gap / thorns) and in wind, auto-rolls into boulders + critters, rides a wind to the top then
  glides off when `glideSafe()` (a pretend glide) lands safely, `p.thumbBack` = walk back into a wind before a too-high wall),
  Treasure Trail (Jump only: `thumbWalk()` waits at ponds / snakes / quicksand, fetches the tunnel treasure; at a vine pond a tap
  waits for `willGrab()`, on the vine a tap lets go when `landsFar()`; both use the pretend `flight()`) and Potion Quest (Bonk
  only: `controls()` walks with `botControls()`' moves, its magic too; a finger on the ground / arrow keys still win). Every
  game with buttons has it now. `__pads().thumb`, pads have `kind` + `shown`. Test: `tests/test_one_thumb.py`.
- **Phones** get `html.ar-phone` (set in shared.js): every page keeps a 5% border (Keith: use 90% of the phone).
  Upright, the kit covers wide games with a big "turn me" picture while playing (`ar-turnshow`; the game waits);
  a small button plays upright anyway (on-screen buttons then stack 2 across).
- Title screens and title menus are pictures only (big Play button, round icon buttons): no reading needed.
  **Title menu = Play + at most 3** (Keith, Nov 29: "less crowded"): `levels`, `more` (the Prizes box, `boxScreen()` /
  `boxItems()` in shared.js: unlocks, looks, trophies, a game's `menuExtras`, help, new + the chips) and `friends`. No Arcade
  button (the corner home does it). `tests/cmenu.py` `find`/`tap` open the box by themselves for those attrs (`BOX`).
  Dec 17: a game may add ONE more round button right after Levels with `config.titleExtras(g) = [{ icon, label, attr, onClick(g), say }]`
  (only the first item is used; HTML fallback gets `data-<attr>`; games without it are unchanged). See arcade/README.md.
- **News notes** (Dec 18): the kit's `toast()` (shared.js) remembers the menu screen it came on (`menuNow()`, tap + title count as one) and slides away when that screen changes (`watchToast()`; notes from playing stay while results open); on a screen under 520 px tall a note that comes while screen `levels` is open is held (`toastHeld`) until the picker closes. Test: end of `tests/test_daily.py`.
- **News notes on other pages** (Dec 18): outside kit games `toast()` calls `clearOfButtons()`: the note moves down below any visible HTML button it would cover (canvas-menu buttons aren't seen). Test: end of `tests/test_daily.py`.
- **Pause button** (Dec 18): the kit's loop shows `.ar-pause` only while playing, or paused with no menu up (`CM.isOpen` / the HTML overlay); test_home checks it's hidden on the pause menu.
- **Forgiving taps** (Nov 29, Keith: "had to hit the home button 5 times"): top of shared.js; buttons have `touch-action: none`
  (css/style.css) and never move when pressed; the home button is z 46 (above the "turn me" picture). Test `tests/test_taps.py`.
- **Hoops' aim dots** = `flightPath()` (the real flight via `helped()`, the same numbers `shoot()` uses); hook `__hoopsGuide`.
- **Playtest robot** (Nov 23, plan point 5): `python3 tools/playtest.py [game] [runs] [big|little] [stage]` plays a game many
  times as a pretend child and prints a table (also `tests/out/playtest_<game>.json`). Golf: `__golfPlaytest(id, little, runs, seed)`
  (all pretend putts with `sim()`: `kidHole()`, `KID` wobble, `cupFor()`); Potion Quest: `__questBot('kid', speed)` (`kidControls()`),
  `__questState().waveBumps / .waveT / .king`; Jungle Jump: `__jungleBot('kid', fast, route, seed)` (`kidPlan()` = big kids, sloppy
  moves; `kidThumb()` = little kids' one-thumb taps fed into `thumbControl(g, fake)`), `__jungleState().ouches` (each fall / bump);
  Treasure Trail: `__trailBot(on, seed, fast)` (`kidPlay()`: walks with `thumbWalk()`, jumps a moment late), `__trailState().ouches`.
  Turbo Bike: `__bikeKid(on, seed)` + `__bikeStep(sec)` + `__bikeKidReport()` (`kidThink()` / `kidPad` in bike.js, `__bikeTrack(id)` = a
  level for `g.play`; `stats.where` = 'piece:tumble/hot/wobble', `T.spans`, `pieceAt(x)`); Mini RC Racers: `__rcKid(on, seed, idle)` + `__rcStep`
  + `__rcKidReport()` (`kidThink()` in rc.js; counts off-road / stuck seconds, `c.wallBumps`, `c.lifts`, mix-ups). Fixes from it (Nov 23): bike
  air tilt on Easy / Normal ignores a button held since take-off (`b.held`) and hands-off jumps never tumble (`b.handsOff`), heat warning
  (steam + beeps from 0.78), overheated = `putter` (>= 90 on hills), one thumb `b.autoTurbo`; RC one thumb / little kids steer for the middle
  of the road ahead (`aimAt()`) and ease off for bends up to 180 ahead, a wrong-way press near the edge loses to the helper, `c.lostT` lifts a
  car that's been out on the grass 4 s (3 little).
  Archery: `__archeryKid(on, seed)` + `__archeryStep` + `__archeryKidReport()` (`kidThink()` / `bestShot()`: tries lots of pulls with
  `simulate(..., frozen)` = things held still, how a child without the full guide aims); `lastPath` = the last flight as faint dots on
  Normal / Challenge. Hoops: `__hoopsKid` + `__hoopsStep` + `__hoopsKidReport()` (rival dice `rivalRnd()` while the robot plays, so rounds
  repeat); the aim help leads a sliding hoop (`flightTime()`, `hoopXAt()`); High Score `goals`. Space: `__spaceTest.kid(on, seed)` /
  `.kidReport()` (`kidThink()` / `dangerAt()` / `noticed()` above "Drawing" in space.js; `hitShip(g, why)` names what bumped the ship).
  Fishing (Nov 24): `__fishingKid(on, seed)` + `__fishingStep` + `__fishingKidReport()` (`kidThink()` above `FishGame`: the child
  only "presses" Space / Up / Down via `kid.space` / `kid.depth`; `nibBobs` counts the nibble bobs it reacts to); fixes: early taps
  forgiven per fish `g.pick(all, 2, 1)` (`hooked.forgave` is a count), `NEAR` = the pale-green edges that reel at half speed,
  Challenge Frenzy stars x0.9; `__fishingTest.nearGreen()`. Bubble School: `__abcKid` + `__abcStep` + `__abcKidReport()`
  (`kidThink()` / `KNOW` above "Drawing" in abc.js; `kr()` is mulberry32), `__abcLevel(id)`, `__abcTapAt(x, y)` (taps go through
  `tapAt()`); a tried wrong bubble (`b.tried`) is see-through and no new miss, `b.hint` = the glow after 2 (Easy) / 3 (Normal)
  wrong tries, stars = `starsFor(g)` from `wrongQs` (questions with a wrong try), bubbles with `grow <= 0.3` can't be tapped.
  Jungle one-thumb safety (Nov 23): `landSafe(dir, held)` steers in the air, `rollSafe()`, goodie `MAGNET`; memos use
  `Math.abs(clock - at)` (the clock restarts at 0 on a new go). Add a game to its `GAMES` when its part of point 5 is done.
- `tools/` holds the Python art converters (only needed by the dev runs, not the game).
- **Before every commit run `python3 tools/bump_version.py`** — it adds a fresh `?v=` to the
  script/CSS links so browsers load the new code instead of an old cached copy.
- Keep code simple and commented — Keith is learning from it.
