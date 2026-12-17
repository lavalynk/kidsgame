"""Automated test: a new version reaches a tablet that has the old one saved, quickly and never half-done
(Dec 17, speed + offline helper; sw.js "install").

Run:  python3 tests/test_offline_update.py
A copy of the arcade is served on a local web address. Then, like a real tablet:
  1. The OLD service worker (the one before fingerprints, from git) saves its offline copy.
  2. A new version comes out where only one script changed. The new service worker must download only that script
     (and the pages, whose ?v= changed), not the whole arcade again, and copy everything else from the old copy.
     GitHub Pages is pretended to be half-updated: the first time the changed script is asked for, the OLD bytes
     come back. The service worker must notice (fingerprint) and ask again, so the saved copy is the new one.
  3. One more version with another changed script: same again (this time from fingerprints written on the files).
  4. With the network off, a game still opens and runs on the new files, and nothing is missing.
  5. No JavaScript errors.
"""
import functools, http.server, pathlib, re, shutil, subprocess, sys, tempfile, threading, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright

REPO = pathlib.Path(__file__).resolve().parent.parent
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what, flush=True)
    if not ok: fails.append(what)

TMP = pathlib.Path(tempfile.mkdtemp()) / 'site'
shutil.copytree(REPO, TMP, ignore=shutil.ignore_patterns('.git', 'art', 'docs', 'tests', 'node_modules', 'server'))
LOG, STALE = [], {}          # requests seen; path -> old bytes to give once (a half-updated site)

class Site(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        path = self.path.split('?')[0].lstrip('/')
        LOG.append(path)
        if path in STALE:
            body = STALE.pop(path)
            self.send_response(200); self.send_header('Content-Type', 'text/javascript')
            self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body); return
        super().do_GET()
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Site, directory=str(TMP)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/'

def version(): return re.search(r"const VERSION = '(\d+)'", (TMP / 'sw.js').read_text()).group(1)

def new_version(change):
    """change one script, then do what tools/bump_version.py does (new ?v= on the pages + make_offline.py)"""
    f = TMP / change
    f.write_bytes(f.read_bytes() + b'\n// a change for the update test %d\n' % time.time_ns())
    v = str(int(version()) + 1)
    pat = re.compile(r'((?:src|href)="(?!https?:)[^"]+\.(?:js|css))(?:\?v=\d+)?"')
    for p in [TMP / 'index.html'] + list(TMP.glob('*/index.html')):
        s = p.read_text(); p.write_text(pat.sub(lambda m: f'{m.group(1)}?v={v}"', s))
    subprocess.run([sys.executable, str(TMP / 'tools' / 'make_offline.py'), v], check=True, capture_output=True)
    return v

SAVED = """(async () => { const r = await navigator.serviceWorker.getRegistration();
  if (!r || !r.active || r.installing || r.waiting) return null;
  const ks = await caches.keys(); return ks; })()"""

def wait_for(pg, cache, timeout=60):
    t0 = time.time()
    while time.time() - t0 < timeout:
        try: ks = pg.evaluate(SAVED)
        except Exception: ks = None
        if ks == [cache]: return True
        time.sleep(0.25)
    print('  caches:', ks)
    return False

def files_count(): return (TMP / 'sw.js').read_text().count("\n  ['")

# phase 1: a tablet with the offline copy that the OLD service worker (before Dec 17, no fingerprints) saved: every
# file under "file?v=<VERSION>" in kids-arcade-<VERSION>. Made by hand here (git on GitHub has no old sw.js to run).
OLD_FILL = """async ([v, files]) => { const c = await caches.open('kids-arcade-' + v);
  for (const f of files) { const k = /\\.(js|css)$/.test(f) ? f + '?v=' + v : f;
    const r = await fetch(k, { cache: 'reload' }); if (r.ok) await c.put(k, r); }
  return (await c.keys()).length; }"""
with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={'width': 1024, 'height': 700})
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(BASE + 'manifest.webmanifest')          # (a page of the site that doesn't start the service worker)
    v0 = version()
    names = re.findall(r"\['([^']+)', '[0-9a-f]+'\]", (TMP / 'sw.js').read_text())
    n0 = pg.evaluate(OLD_FILL, [v0, names])
    check(n0 >= len(names) - 1, f'the old offline copy is on the tablet ({n0} files)')
    full = len(set(LOG))

    def update(change, label):
        before = (TMP / change).read_bytes()
        v = new_version(change)
        STALE[change] = before                       # GitHub Pages half-updated: the old bytes once
        LOG.clear()
        if label == 'first': pg.evaluate("navigator.serviceWorker.register('sw.js').then(() => 1)")
        else: pg.evaluate("navigator.serviceWorker.getRegistration().then(r => r.update())")
        ok = wait_for(pg, 'kids-arcade-' + v)
        check(ok, f'{label} update: the new version is saved and the old one thrown away')
        got = set(LOG)
        others = sorted(f for f in got if f != change and f != 'sw.js' and not f.endswith('index.html') and f not in ('', 'manifest.webmanifest'))
        check(not others, f'{label} update: only the changed script was downloaded again, no other script/style/font ({others[:6]})')
        check(LOG.count(change) >= 2, f'{label} update: the half-updated script was asked for again ({LOG.count(change)} times)')
        saved = pg.evaluate(f"caches.open('kids-arcade-{v}').then(c => c.match('{change}?v={v}')).then(r => r ? r.text() : '')")
        check(saved.endswith((TMP / change).read_text()[-60:]), f'{label} update: the saved {change} is the NEW one')
        n = pg.evaluate(f"caches.open('kids-arcade-{v}').then(c => c.keys()).then(k => k.length)")
        check(n >= files_count(), f'{label} update: nothing is missing from the saved copy ({n} of {files_count()} files)')
        print(f'  ({label} update downloaded {len(got)} files, the first visit {full})')
        return v

    update('arcade/zzfx.js', 'first')                # from the old service worker (no fingerprints yet)
    pg.goto(BASE + 'index.html'); pg.wait_for_timeout(1500)
    check(pg.evaluate("!!navigator.serviceWorker.controller"), 'the hub opens from the new service worker')
    update('arcade/sounds.js', 'second')             # from fingerprints written on the saved files

    # network off: a game opens on the new files
    ctx.set_offline(True)
    pg2 = ctx.new_page(); pg2.on('pageerror', lambda e: errors.append(str(e)))
    pg2.goto(BASE + 'rc/index.html'); pg2.wait_for_timeout(1500)
    ok = pg2.evaluate("!!window.Arcade && !!window.ArcadeMenus")
    check(ok, 'offline after the update: RC opens')
    missing = pg2.evaluate("""performance.getEntriesByType('resource').filter(e => /\\.(js|css)/.test(e.name) && e.responseStatus >= 400).map(e => e.name)""")
    check(not missing, f'offline after the update: every script and style was there ({missing[:3]})')
    b.close()
srv.shutdown()
check(not errors, f'no JavaScript errors {errors[:3]}')
print(f'\n{len(fails)} failed' if fails else '\nALL PASSED')
sys.exit(1 if fails else 0)
