# Outside libraries in the arcade

The arcade is plain HTML/CSS/JavaScript with no build step. These library files are copied
into the repo (so everything works offline) and loaded with a normal `<script>` tag.
Keith picked each one (Nov 20).

| File | Library | What it does here | License |
|---|---|---|---|
| `arcade/phaser.min.js` | Phaser 3.80.1 (Nov 24: the `phaser-arcade-physics.min.js` build = without the unused Matter physics) | Jungle Jump's world engine (physics bodies, collisions) + the canvas menus (`arcade/canvasmenu.js`) | MIT, see `arcade/PHASER-LICENSE.md` |
| `arcade/rexui.min.js` | Rex UI plugin (phaser3-rex-plugins 1.80.8; Nov 24: our own small build with only the 7 parts the menus use, 268 KB instead of 824 KB: `tools/make_rexui.py` + `tools/rexui/entry.mjs`) | Buttons, wrapping grids, scrolling panels and sliders for the canvas menus | MIT, see `arcade/REXUI-LICENSE` |
| `arcade/gsap.min.js` | GSAP 3.12.5 | Menus pop in and tiles bounce in one by one; buttons squish when pressed (`popIn()` and the squish in `arcade/shared.js`). Every page loads it before `shared.js`; without it menus just appear. | GSAP "no charge" standard license (free, incl. commercial): https://gsap.com/standard-license |
| `arcade/swiper.min.js` + `swiper.min.css` | Swiper 11.1.4 | The Sticker Book's fallback book (without Phaser) turns its pages with a swipe or the big arrows (`stickers/book.js` loads the file itself only then, Nov 24) | MIT, see `arcade/SWIPER-LICENSE` |
| `arcade/matter.min.js` | Matter.js 0.20.0 (Nov 27, 20-point plan #3, from npm `matter-js`, 82 KB) | Claw Catch's real physics: the plush toys roll, tumble and lean on each other, the claw's finger tips push toys aside, a grabbed toy hangs on a spring. Loaded ONLY by `claw/index.html` (`tests/test_speed.py` checks) | MIT, see `arcade/MATTER-LICENSE` |
| `arcade/tone.min.js` | Tone.js 15.1.22 (Nov 27, 20-point plan #4, from npm `tone`, the `build/Tone.js` file, 337 KB) | Piano Star's instruments: the Sampler plays the real grand piano recordings (and the keys in between), FM synths make the music box + xylophone (`piano/sound.js`). NOT in any page's script list: `piano/sound.js` fetches it after Piano Star's menu is up (`tests/test_speed.py` checks); it runs on the arcade's own audio context, so the volume knobs + mute work | MIT, see `arcade/TONE-LICENSE` |
| `piano/notes.js` (from `piano/samples/*.mp3`) | Salamander Grand Piano V3 by Alexander Holm (13 notes, via npm `@audio-samples/piano-mp3-velocity8` 1.0.5) | The real piano's sound: cut to 3.2 s, one microphone, evened out, 48 kbps (`tools/make_piano_notes.py`), stored as text so it works from the disk + offline. Fetched by `piano/sound.js` with Tone.js | CC BY 3.0, see `piano/samples/README.md` |
| `arcade/idb-keyval.min.js` | idb-keyval 6.2.1 (Nov 27, 20-point plan #5, from npm `idb-keyval`, the `dist/umd.js` file, 5 KB) | The coloring book's "My pictures" live in the browser's big storage (IndexedDB) instead of the small localStorage, so there's room for 300 pictures (was 60); old pictures move over by themselves (`coloring/gallery.js`). Loaded ONLY by `coloring/index.html` + `house/index.html` (the Art Room's wall; `tests/test_speed.py` checks) | Apache-2.0, see `arcade/IDB-KEYVAL-LICENSE` |
| `arcade/three.min.js` | three.js 0.170.0 (Dec 6, 20-point plan #10; our own small build with only the parts the bowling alley uses, 492 KB instead of about 690 KB: `tools/make_three.py` + `tools/three/entry.mjs`) | Bowling Buddies' real 3D picture: the alley, the silly pins and the ball are 3D shapes with outlines, lit like a cartoon, seen through a camera that follows the ball (`bowl/art.js` `build3D()`, `bowl/bowl.js`). The rolling and tumbling rules are our own (no physics library). Loaded ONLY by `bowl/index.html` (`tests/test_speed.py` checks); without WebGL the game draws a flat alley instead | MIT, see `arcade/THREE-LICENSE` |
| `arcade/zzfx.js` | ZzFX 1.4.0 by Frank Force (Dec 14, 20-point plan #17, from npm `zzfx`; only its sound maker `buildSamples` + `getNote`, as a plain script without its own player, 7 KB) | Every sound effect: `Arcade.sfx('coin')` plays a recipe from `arcade/sounds.js` (a few lines of ZzFX numbers each; the kit's set + each game's own set), made into samples once and played through the arcade's mixer (volume knob, mute, room reverb). Every page loads it (with sounds.js) before `shared.js`; the classic sounds stay as the fallback + the Parent corner's "Classic sounds" | MIT, see `arcade/ZZFX-LICENSE` |
| `arcade/fonts/LilitaOne.woff2` | Lilita One font | Chunky letters for logos and menu titles | SIL Open Font License, see `arcade/fonts/LilitaOne-OFL.txt` |
| `arcade/fonts/Fredoka-600.woff2` | Fredoka font (Nov 23, from npm `@fontsource/fredoka`) | Round, friendly words on tiles, buttons and menus (it looks the same on every phone, unlike the phone's own fonts) | SIL Open Font License, see `arcade/fonts/Fredoka-OFL.txt` |

Updating one: download the new version from npm (`npm pack gsap@x.y.z`), copy the same file over (Phaser + Rex UI:
change the versions at the top of `tools/make_rexui.py` and run it; three.js: the same in `tools/make_three.py`),
run `python3 tools/bump_version.py`, and run the tests.

**The glossy menu look (Nov 23)** uses parts of these that were already here rather than another library: Phaser's
particles (the floating sparkles and light bubbles), Phaser's WebGL effects `preFX.addShine` (the shine that sweeps across a
logo's name) and `preFX.addGlow` (the big Play button's glow), and Rex UI's `roundRectangleCanvas` (the panel's color
blend). See "The glossy arcade look" and "Logos" in `arcade/canvasmenu.js`.
