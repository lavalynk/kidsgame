// =====================================================================
// Offline play (the "service worker"): the browser runs this in the
// background. The first time the arcade opens, it saves a copy of every
// game on the device. After that the games open even with no internet
// (car trips, planes), straight from that copy.
//
// When a new version is pushed, tools/bump_version.py changes VERSION
// below (the same number as the ?v= on every script link) and the
// fingerprint of each file. The browser notices sw.js changed and gets
// the new version ready in the background:
//  * (Dec 17) only the files whose fingerprint changed are downloaded; the
//    others are copied over from the copy already on the device. (Before,
//    every push downloaded the whole arcade again, about 4 MB, on every tablet.)
//  * every download is checked against its fingerprint, so a GitHub Pages
//    update that is only half done never leaves a mix of old and new files;
//    a file that doesn't match is asked for again a moment later.
//  * the old copy is only thrown away once the new one is complete.
//
// Pages (the hub and each game's index.html) come from the internet FIRST
// when there is internet, and from the saved copy only when offline (Keith,
// Nov 21: the arcade opened with an OLD hub, and the new one only showed
// after going into a game and back). Scripts are saved with their ?v=, so a
// new page never gets an old script.
//
// The list of files is written by tools/make_offline.py (don't edit by hand).
// Friends races still need the internet (the switchboard); everything else works offline.
// Test: tests/test_offline.py (and tests/test_offline_update.py for new versions).
// =====================================================================
// ---- generated: start ----
const VERSION = '202612182248';
const FILES = [
  ['./', '6f573b2e4d67a4f6'],
  ['index.html', '6f573b2e4d67a4f6'],
  ['manifest.webmanifest', 'ce0940483384a159'],
  ['abc/index.html', '8f7397c79c6c11cb'],
  ['archery/index.html', 'f53e1648f65d73dd'],
  ['bike/index.html', 'f963d694e343ea1a'],
  ['bowl/index.html', '5b8fc8036637299a'],
  ['claw/index.html', 'dd38356894d5fc38'],
  ['coloring/index.html', 'eaa8724c23b2f976'],
  ['feed/index.html', 'd02d116169e52bee'],
  ['fishing/index.html', 'ac7511da649853bd'],
  ['golf/index.html', 'a15df492ac4d6986'],
  ['hoops/index.html', 'ad0b6fb4a884a5ee'],
  ['house/index.html', '0149e3e1a54ab318'],
  ['jukebox/index.html', '4c675671e53de1ea'],
  ['jungle/index.html', '167fcf4ff32a3ad5'],
  ['maze/index.html', '59e4b4108ed5d2d8'],
  ['parent/index.html', '1473b4c9fa3e4679'],
  ['piano/index.html', '7391b45bc20afd36'],
  ['quest/index.html', 'a89f1a881fd4192e'],
  ['rc/index.html', '525123eb91b647b5'],
  ['ski/index.html', 'c75f8e8d5bc8b0cf'],
  ['space/index.html', '6c723e2536106609'],
  ['stickers/index.html', '6a786e18606d0b85'],
  ['trail/index.html', '649c57a068423995'],
  ['abc/abc.js', 'd962bb4bfd327f71'],
  ['abc/trace.js', 'c773971a06c1092a'],
  ['arcade/badges.js', '47c57817ae569cd3'],
  ['arcade/band.js', 'cde69d7b751eef16'],
  ['arcade/buddy.js', '4ec9fd19ab64c6dc'],
  ['arcade/canvasmenu.js', 'a39367d4fb144095'],
  ['arcade/daily.js', '15ac74b398d566c7'],
  ['arcade/devtools.js', '5ed14584049d100d'],
  ['arcade/gsap.min.js', '28033e449a31ebcc'],
  ['arcade/idb-keyval.min.js', '1f890e0f76dbde2b'],
  ['arcade/mascot.js', 'c01e35198c9aa76a'],
  ['arcade/matter.min.js', '72d30be0f579eb02'],
  ['arcade/motion.js', 'bb07778dc6c63e06'],
  ['arcade/net.js', 'a7c7638bea455c0e'],
  ['arcade/parent.js', '77587af265b09a14'],
  ['arcade/phaser.min.js', 'e4cc569dd6827499'],
  ['arcade/previews.js', '7dc1bae0de815330'],
  ['arcade/rexui.min.js', '4af4e98eafbc8149'],
  ['arcade/shared.js', '3e275ffa903c76ad'],
  ['arcade/sounds.js', 'accec1629dea823d'],
  ['arcade/stickers.js', '31ec504b8dc076df'],
  ['arcade/swiper.min.js', '0fdfe6b6af0bae19'],
  ['arcade/three.min.js', '83d17fb919c5cf34'],
  ['arcade/tone.min.js', 'd080d2e19bb7c96c'],
  ['arcade/voice.js', '4c896bcdb916eab4'],
  ['arcade/zzfx.js', 'a1a46b11022991dd'],
  ['archery/archery.js', '90ff9a4e39f89093'],
  ['bike/bike.js', '43d70f13d1a77cfc'],
  ['bowl/art.js', 'c61b7e08d4273a03'],
  ['bowl/bowl.js', '7adeb4c90d84adbe'],
  ['claw/claw.js', '1149b6f1f299289e'],
  ['claw/prizes.js', '80e73db47e45999b'],
  ['coloring/animals.js', '74d117743a8526aa'],
  ['coloring/coloring.js', '45180f4fd817731a'],
  ['coloring/fruit.js', 'aca74cb1fd31d9e0'],
  ['coloring/gallery.js', 'ba70767cc5638566'],
  ['coloring/render.js', '519078288905434e'],
  ['coloring/things.js', 'fa77892839e57896'],
  ['feed/art.js', 'a281d9ee43c926d8'],
  ['feed/feed.js', '4d2668d8cee3ebee'],
  ['fishing/aquarium.js', '216acb70365d8cb1'],
  ['fishing/fishing.js', '5e50b913b5966c5b'],
  ['golf/golf.js', '55aa7859f0e91c98'],
  ['hoops/hoops.js', 'c5f734e06e48cb1f'],
  ['house/house.js', '4aa864ac1e0a8582'],
  ['house/pet.js', 'f9272d52b839e240'],
  ['jukebox/jukebox.js', '9314df621c051e02'],
  ['jukebox/songs.js', '472a1abbc5b0d5b3'],
  ['jungle/jungle.js', '55f0520df0fa9ae2'],
  ['maze/duo.js', '7bf254f01d186471'],
  ['maze/maze.js', '641c25d52ea5799a'],
  ['parent/parent.js', 'cb1f3a79429f5775'],
  ['piano/notes.js', '443a8dda77194a7f'],
  ['piano/piano.js', 'ce2139ddaa991719'],
  ['piano/songs.js', 'e003ca21a0da573f'],
  ['piano/sound.js', '8e271975703de2dc'],
  ['quest/art.js', '72e434fb401faad8'],
  ['quest/heroes.js', '91397609f7cacbdb'],
  ['quest/quest.js', '712a67bee30e95ab'],
  ['quest/scenery.js', '2a6ffcd0fd5b38d6'],
  ['rc/builder.js', '0e9850c9102fe037'],
  ['rc/rc.js', '6583377dd32d9e56'],
  ['ski/art.js', '75075f23fcae6213'],
  ['ski/ski.js', '131af51acec00e78'],
  ['space/art.js', '78e907e5af6660f2'],
  ['space/data.js', 'a47b0dd342cfcd97'],
  ['space/space.js', 'e79ad3ca28e296ea'],
  ['stickers/alive.js', 'aa6eac8700f0abe0'],
  ['stickers/book.js', '3113b156760746e3'],
  ['trail/trail.js', '4839df3f735c0e6c'],
  ['arcade/shared.css', '5ebe651aeb61db9f'],
  ['arcade/swiper.min.css', 'e6792bc2356c88d7'],
  ['coloring/pages.css', '606ccad4ba4761ff'],
  ['css/style.css', 'ad9a125d46588bc7'],
  ['arcade/fonts/Fredoka-600.woff2', 'b62f2898de150f01'],
  ['arcade/fonts/Fredoka-OFL.txt', '9bbd4f5f107895d5'],
  ['arcade/fonts/LilitaOne-OFL.txt', '18aabf190848725e'],
  ['arcade/fonts/LilitaOne.woff2', 'd2575d4fa3632580'],
  ['icons/apple-touch-icon.png', 'bcdf6bbc9b165794'],
  ['icons/icon-192.png', '4166868ecc3fa528'],
  ['icons/icon-48.png', '55d5aac8e4da4696'],
  ['icons/icon-512.png', 'c7284d6beef01f80'],
  ['icons/icon-96.png', '1896e64aa4331411'],
  ['icons/icon-maskable-192.png', 'd89b8d964d255b81'],
  ['icons/icon-maskable-512.png', '7234f96ad40624ff']
];
// ---- generated: end ----
const CACHE = 'kids-arcade-' + VERSION;
// scripts and styles are asked for as "rc.js?v=<VERSION>" by the pages: save them under that name
const withV = (f) => /\.(js|css)$/.test(f) ? f + '?v=' + VERSION : f;
const PRINT = new Map(FILES.map(([f, h]) => [new URL(f, self.registration.scope).pathname, h]));   // file -> fingerprint
const HDR = 'x-arcade-print';
const hex = (buf) => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const printOf = async (buf) => hex(await crypto.subtle.digest('SHA-256', buf)).slice(0, 16);
const pathOf = (u) => new URL(u, self.registration.scope).pathname.replace(/\/$/, '/index.html');
const wait = (ms) => new Promise(r => setTimeout(r, ms));
// a saved answer, with its fingerprint written on it (so the next version can tell it apart without reading it)
const stamp = (res, buf, print) => {
  const h = new Headers(res.headers); h.set(HDR, print);
  h.delete('content-encoding'); h.delete('content-length');          // (the bytes saved are already unzipped)
  return new Response(buf, { status: 200, statusText: 'OK', headers: h });
};

// download one file and check its fingerprint; once more after a moment if it doesn't match (GitHub Pages still
// updating); after that, take what the site gives (better than nothing), and say so in the console
async function download(f, want) {
  // (Dec 18) First ask the browser's own cache: the page on screen has just downloaded most of these files
  // (same address), so they cost nothing the second time. Then the internet, then once more 3 s later
  // (a half-updated web server). The fingerprint check means an old copy from any cache is never kept.
  const tries = ['default', 'reload', 'no-store'];
  for (let i = 0; i < tries.length; i++) {
    if (i === 2) await wait(3000);
    const res = await fetch(new Request(withV(f), { cache: tries[i] }));
    if (!res.ok) { if (i === 0) continue; throw new Error(f + ' ' + res.status); }
    const buf = await res.arrayBuffer(), print = await printOf(buf);
    if (print === want || i === tries.length - 1) {
      if (print !== want) console.warn('[offline] ' + f + ' does not match its fingerprint (sw.js not bumped?)');
      return stamp(res, buf, print);
    }
  }
}

// install: copy every unchanged file from the old saved copy, download the rest (a few at a time, so the game
// that's open stays quick), then take over
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // what the device already has: fingerprint + path -> answer (an older sw.js didn't write fingerprints: read those)
    const have = new Map(), byPath = new Map();
    for (const k of await caches.keys()) {
      if (!k.startsWith('kids-arcade-') || k === CACHE) continue;
      const old = await caches.open(k);
      for (const req of await old.keys()) {
        const p = pathOf(req.url);
        if (!PRINT.has(p)) continue;
        const res = await old.match(req);
        if (!res || !res.ok) continue;
        let print = res.headers.get(HDR);
        if (!print) { const buf = await res.clone().arrayBuffer(); print = await printOf(buf); }
        have.set(p + '#' + print, res); byPath.set(p, res);
      }
    }
    const todo = FILES.slice();
    const worker = async () => {
      for (let job; (job = todo.shift());) {
        const [f, want] = job, p = pathOf(f), key = withV(f);
        const kept = have.get(p + '#' + want);
        if (kept) {
          const buf = await kept.clone().arrayBuffer();
          await c.put(key, stamp(kept, buf, want)); continue;
        }
        try { await c.put(key, await download(f, want)); }
        catch (err) {
          // gone from the site, or no internet halfway: keep the old copy of that one file if there is one
          const old = byPath.get(p);
          if (old) await c.put(key, old.clone());
          else if (!navigator.onLine) throw err;          // offline: try again next time, the old version stays
        }
      }
    };
    // (Dec 18) on a slow or data-saving connection, one file at a time, so the game the child just tapped
    // gets most of the line; the offline copy still finishes, just more slowly
    const line = self.navigator.connection;
    const slow = !!line && (line.saveData || ['slow-2g', '2g', '3g'].includes(line.effectiveType));
    await Promise.all(Array.from({ length: slow ? 1 : 4 }, () => worker()));
    await self.skipWaiting();
  })());
});
// activate: throw away copies of older versions (only now that the new one is complete)
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('kids-arcade-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// every request:
//  * a page: the internet first (so the arcade always opens on the newest version), the saved copy when
//    offline or when the internet is very slow (3 s). A page from the internet replaces the saved one only when it
//    belongs to this version (its fingerprint matches), so the saved pages always fit the saved scripts.
//  * anything else: the saved copy with exactly the same name (fast, works offline); otherwise the internet
//    (saved when it's this version's file); offline and never saved under that name: any saved copy of that file
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const p = pathOf(req.url);
    const saved = async () => (await c.match(req)) || (await c.match(req, { ignoreSearch: true }))
      || (req.url.endsWith('/') ? await c.match(req.url + 'index.html') : undefined);
    const keepIfMine = async (res) => {
      const want = PRINT.get(p);
      if (!want) return;
      const v = new URL(req.url).searchParams.get('v');
      if (v && v !== VERSION) return;
      const buf = await res.clone().arrayBuffer();
      if (await printOf(buf) === want) await c.put(req.mode === 'navigate' ? req : withV(p.slice(new URL(self.registration.scope).pathname.length)), stamp(res, buf, want));
    };
    if (req.mode === 'navigate') {
      // (Dec 18) the device knows it has no internet: open the saved page straight away, no waiting
      if (self.navigator.onLine === false) {
        const s = await saved();
        if (s) return s;
      }
      try {
        const res = await Promise.race([
          fetch(req, { cache: 'no-cache' }),
          new Promise((_, no) => setTimeout(() => no(new Error('slow')), 3000)),
        ]);
        if (res.ok) { e.waitUntil(keepIfMine(res).catch(() => {})); return res; }
      } catch (err) { /* offline or slow: the saved copy below */ }
      return (await saved()) || (await c.match('./index.html')) || Response.error();
    }
    const hit = await c.match(req);
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok) e.waitUntil(keepIfMine(res).catch(() => {}));
      return res;
    } catch (err) {
      return (await saved()) || Response.error();
    }
  }));
});
