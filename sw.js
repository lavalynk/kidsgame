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
const VERSION = '202612170520';
const FILES = [
  ['./', 'bc5576dcc19b69dd'],
  ['index.html', 'bc5576dcc19b69dd'],
  ['manifest.webmanifest', '37468fcb29f2b37c'],
  ['abc/index.html', '9427387be8ecb8b2'],
  ['archery/index.html', 'd9fe3418d9fde88c'],
  ['bike/index.html', '2c32bc81a18f7076'],
  ['bowl/index.html', 'efdb47a917a93487'],
  ['claw/index.html', '5f583152e6c57403'],
  ['coloring/index.html', 'a1ee4d0df7da5f5b'],
  ['feed/index.html', '29ae40c057338e16'],
  ['fishing/index.html', '608a54b80bb054e6'],
  ['golf/index.html', '6e99220936013483'],
  ['hoops/index.html', '44bea90fecd4f892'],
  ['house/index.html', '7df1f86d136d105d'],
  ['jukebox/index.html', '730327f0d620f3eb'],
  ['jungle/index.html', '6c28b233a8e8e172'],
  ['maze/index.html', '422645c689486f2b'],
  ['parent/index.html', '77e6ad8d4f4dc115'],
  ['piano/index.html', 'ea57378a98b90cf3'],
  ['quest/index.html', '13e5989a1d7ac34d'],
  ['rc/index.html', 'aca96721a6ff9452'],
  ['ski/index.html', 'fb53f86a90af907b'],
  ['space/index.html', 'd5dda2c789367b92'],
  ['stickers/index.html', '76d20dacebb37e1b'],
  ['trail/index.html', '0c6dc5dcea00be81'],
  ['abc/abc.js', 'e5b69e6c533c3c5d'],
  ['abc/trace.js', 'c773971a06c1092a'],
  ['arcade/badges.js', '47c57817ae569cd3'],
  ['arcade/band.js', '3c5d2581c8be7277'],
  ['arcade/buddy.js', '4ec9fd19ab64c6dc'],
  ['arcade/canvasmenu.js', '59f8fdf4a1423bf2'],
  ['arcade/daily.js', '15ac74b398d566c7'],
  ['arcade/devtools.js', '5ed14584049d100d'],
  ['arcade/gsap.min.js', '28033e449a31ebcc'],
  ['arcade/idb-keyval.min.js', '1f890e0f76dbde2b'],
  ['arcade/mascot.js', 'c01e35198c9aa76a'],
  ['arcade/matter.min.js', '72d30be0f579eb02'],
  ['arcade/motion.js', 'bb07778dc6c63e06'],
  ['arcade/net.js', 'ee9496f839e2f15a'],
  ['arcade/parent.js', '77587af265b09a14'],
  ['arcade/phaser.min.js', 'e4cc569dd6827499'],
  ['arcade/previews.js', '7dc1bae0de815330'],
  ['arcade/rexui.min.js', '4af4e98eafbc8149'],
  ['arcade/shared.js', 'e0b78bc959db0c0d'],
  ['arcade/sounds.js', 'f0427dfacd01ed17'],
  ['arcade/stickers.js', '31ec504b8dc076df'],
  ['arcade/swiper.min.js', '0fdfe6b6af0bae19'],
  ['arcade/three.min.js', '83d17fb919c5cf34'],
  ['arcade/tone.min.js', 'd080d2e19bb7c96c'],
  ['arcade/voice.js', 'dd99e63fe9150c15'],
  ['arcade/zzfx.js', 'a1a46b11022991dd'],
  ['archery/archery.js', '78d75f3337f42b63'],
  ['bike/bike.js', '8e799b05e18a2396'],
  ['bowl/art.js', 'c61b7e08d4273a03'],
  ['bowl/bowl.js', 'ecffbd823813a03d'],
  ['claw/claw.js', '1115fb9215dbaa6a'],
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
  ['fishing/fishing.js', 'a0508fa426876baf'],
  ['golf/golf.js', '3a66b1e20ca33031'],
  ['hoops/hoops.js', 'c24d0b0ab713160d'],
  ['house/house.js', '3651a3253af8fbbd'],
  ['house/pet.js', 'f9272d52b839e240'],
  ['jukebox/jukebox.js', '972d78d90a809c14'],
  ['jukebox/songs.js', '472a1abbc5b0d5b3'],
  ['jungle/jungle.js', 'f8bb8e005858d3d5'],
  ['maze/duo.js', '7bf254f01d186471'],
  ['maze/maze.js', 'ac2fd572de68ae0c'],
  ['parent/parent.js', 'aef2dc177262f55f'],
  ['piano/notes.js', '443a8dda77194a7f'],
  ['piano/piano.js', 'ce2139ddaa991719'],
  ['piano/songs.js', 'e003ca21a0da573f'],
  ['piano/sound.js', '8e271975703de2dc'],
  ['quest/art.js', '6d99033e101bf4c9'],
  ['quest/heroes.js', '91397609f7cacbdb'],
  ['quest/quest.js', '0ebd43db84461545'],
  ['quest/scenery.js', '558821930ddb7817'],
  ['rc/builder.js', '0e9850c9102fe037'],
  ['rc/rc.js', '62b6249e86ab4337'],
  ['ski/art.js', '75075f23fcae6213'],
  ['ski/ski.js', '4ed64fc7756d7794'],
  ['space/art.js', '78e907e5af6660f2'],
  ['space/data.js', 'a47b0dd342cfcd97'],
  ['space/space.js', '5dd50c3f6dbf1b2b'],
  ['stickers/alive.js', 'aa6eac8700f0abe0'],
  ['stickers/book.js', '9fa9c4b99a64de34'],
  ['trail/trail.js', 'e057d15aed56a51e'],
  ['arcade/shared.css', '8c90fc8496159f31'],
  ['arcade/swiper.min.css', 'e6792bc2356c88d7'],
  ['coloring/pages.css', '606ccad4ba4761ff'],
  ['css/style.css', 'dadb4583f763b0d7'],
  ['arcade/fonts/Fredoka-600.woff2', 'b62f2898de150f01'],
  ['arcade/fonts/Fredoka-OFL.txt', '9bbd4f5f107895d5'],
  ['arcade/fonts/LilitaOne-OFL.txt', '18aabf190848725e'],
  ['arcade/fonts/LilitaOne.woff2', 'd2575d4fa3632580'],
  ['icons/apple-touch-icon.png', '1121bf5ebef9efb8'],
  ['icons/icon-192.png', 'b10b3ac24d955cdf'],
  ['icons/icon-512.png', 'aeb26eb575066b62'],
  ['icons/icon-maskable-512.png', 'b6ec7554b2dcb75b']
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
  for (let i = 0; i < 2; i++) {
    const res = await fetch(new Request(withV(f), { cache: i ? 'no-store' : 'reload' }));
    if (!res.ok) throw new Error(f + ' ' + res.status);
    const buf = await res.arrayBuffer(), print = await printOf(buf);
    if (print === want || i === 1) {
      if (print !== want) console.warn('[offline] ' + f + ' does not match its fingerprint (sw.js not bumped?)');
      return stamp(res, buf, print);
    }
    await wait(3000);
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
    await Promise.all([worker(), worker(), worker(), worker()]);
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
