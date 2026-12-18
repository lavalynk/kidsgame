# Kids Arcade: store listing kit

Everything needed to fill in a Google Play (or other app store) listing. Written Dec 18, launch build.
Files in this folder: `icon-512.png` (512 x 512, 32-bit PNG, the store icon) and
`feature-graphic-1024x500.png` (the banner Google Play shows at the top of the listing).

Before publishing: search the store for "Kids Arcade". Several apps already use similar names, so a
small twist (for example "Kids Arcade: 18 Games") may be needed. The app's own name on the home screen
stays "Kids Arcade" (manifest.webmanifest).

## App name
Kids Arcade

## Short description (Google Play limit: 80 characters)
18 friendly games for kids: racing, sports, coloring, music and more. No ads.

(76 characters)

## Full description (Google Play limit: 4000 characters)

Kids Arcade is a bright, friendly game room with 18 games made for young kids. The games can read their
instructions out loud, so children who can't read yet can still play on their own.

No ads. No in-app purchases. No accounts. Nothing is sent anywhere: stickers, trophies and progress stay
on your device. Once installed, the whole arcade works without internet, so it's ready for car rides,
planes and waiting rooms.

RACE AND ZOOM
- Turbo Bike: race your dirt bike over big jumps. Don't overheat!
- Mini RC Racers: zoom around twisty tracks against three racers.
- Snowy Slopes: ski down the mountain, zig-zag past trees and race Fluff the snow buddy.

SPORTS
- Hoop Heroes: pull back, shoot, catch fire and beat your rival.
- Putt-Putt Park: mini golf. Pull back, let go and roll it into the cup.
- Bullseye Adventure: aim and pop the targets and balloons.
- Fishing Frenzy: cast, wait for a nibble and reel in rare fish.
- Bowling Buddies: flick the ball and knock over silly penguin and duck pins in 3D.

ADVENTURE
- Jungle Jump: glide with a leaf, roll and bounce through four worlds.
- Treasure Trail: swing on vines, hop on hippos and find hidden treasure.
- Potion Quest: pick a hero, bonk the grumpy blobs and cast big potion magic.
- Space Defender: 10 sectors, 20 weapons and big bosses.

LEARN AND CREATE
- Bubble School: pop the right bubble for counting, letters and easy math.
- Magic Coloring Book: fill pictures, paint with brushes and add stickers.
- Maze Explorer: guide a friend through shape mazes to a treat.
- Piano Star: read the music and play songs note by note.

CALM AND CUTE
- Claw Catch: slide the claw, press the button and win plush prizes.
- Feed the Animals: give each hungry animal the snack it wants.

MORE TO ENJOY
- Sticker book and trophy shelf that fill up as kids play
- A house to decorate and a jukebox of the arcade's music
- Little kid mode for gentler games, big kid mode for more challenge
- Works on phones and tablets, sideways or upright
- Parent corner behind a grown-up check: sound and music volume, bedtime and play-time limits,
  read-aloud, one-thumb controls, calmer motion and a fast mode for older tablets

## Category and audience
- Category: Games > Educational (or Casual). Tags: kids, family, arcade, learning.
- Target audience (Play's "Target audience and content"): ages 5 and under, and 6 to 8.
  This puts the app under Google Play's Families policy: no ads (true), no data collection (true).
- Content rating questionnaire: no violence beyond cartoon bonks and "space" shooting at shapes,
  no blood, no scary content, no user chat, no sharing, no purchases, no gambling.

## Data safety form (Google Play)
- Data collected: none. Data shared: none.
- The app stores progress, stickers and settings only on the device (browser storage).
- No accounts, no sign-in, no analytics, no ads SDK, no network requests after install
  (the only network use is downloading the app's own files and updates from its own site).
- Permissions: none needed. (The games use on-device speech for read-aloud and an optional short
  vibration on some phones. No microphone, camera or location.)
- Privacy policy: Google Play requires a link even when nothing is collected. The Parent corner owns the
  saves/privacy page; use its web address once it is live.

## Screenshots to take
Google Play needs at least 2 phone screenshots; tablet screenshots let the app show up as "designed
for tablets". Take them on the live arcade, launched from the home screen (no browser bar).

Phone (1080 x 1920 or 1920 x 1080; sideways is best for the games):
1. The hub with the game boxes and Bop the mascot (upright).
2. Mini RC Racers mid-race.
3. Potion Quest with a hero casting magic.
4. Magic Coloring Book with a half-filled picture.
5. Hoop Heroes "on fire".
6. Sticker book or trophy shelf, nicely filled.
7. Bubble School (shows learning).
8. Bowling Buddies (shows 3D).

7-inch tablet (1200 x 1920 or sideways) and 10-inch tablet (1600 x 2560 or sideways):
1. The hub, sideways.
2. Turbo Bike mid-jump.
3. Jungle Jump.
4. Magic Coloring Book.

Tips: turn the music icon on so the screen looks "alive", pick moments with sparkles, and avoid the
pause menu or a half-finished loading screen.

## Other store assets
- Store icon: `docs/store/icon-512.png`.
- Feature graphic: `docs/store/feature-graphic-1024x500.png`.
- App icons for the Android build: `icons/icon-192.png`, `icons/icon-512.png`,
  `icons/icon-maskable-192.png`, `icons/icon-maskable-512.png` (maskable = safe for round and
  squircle launcher shapes).
- Splash screen: Android builds it from the manifest's `background_color` (#150e38), the icon and
  the name, which matches the arcade's purple loading cover.

## For the Android wrapper (reuse, don't copy)
- Start address: `https://lavalynk.github.io/kidsgame/index.html` (manifest `start_url`, `scope ./`).
- Manifest: `manifest.webmanifest` (name, colors, icons, fullscreen display, any orientation,
  shortcuts to four games).
- Offline: `sw.js` already caches every file and updates only what changed, so the app works offline
  inside a Trusted Web Activity with nothing extra.
- Theme color #2a1e66, background color #150e38.
