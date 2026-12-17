"""How fast does the arcade open on a slow phone or tablet? (Dec 17, speed + offline helper)

Run:  python3 tools/loadtime.py                     (hub, RC, coloring; slow 4G + 3G; prints a table)
      python3 tools/loadtime.py --pages hub,bike --nets 3g --cpu 6

A little web server plays GitHub Pages (gzip, 10 minute browser cache) and plays a slow connection itself: every
answer waits the round trip first, and all answers together share one slow pipe. (Done in the server, not in the
browser, so the service worker's own downloads are slow too, like on a real tablet.) The browser's processor is
slowed down 4 times (a cheap tablet) with Chrome's own switch.

For each page it measures:
  first visit   a brand-new browser: how long until the first menu is drawn (ArcadeMenus.revealedAt), and how
                much came over the network
  next visit    the same browser later (the offline copy is saved by then): time + bytes
  offline       the network off: does it open, and how fast
and, once per connection, how much the offline copy downloads in the background after the first visit.
Lines starting RESULT| are easy to pick out of a CI log.
"""
import argparse, gzip, http.server, io, json, os, pathlib, sys, threading, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'tests'))
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
NETS = {   # round trip (s), bytes per second
    '4g': (0.15, 200_000),        # "slow 4G": 1.6 Mbit/s
    '3g': (0.30, 50_000),         # "3G": 400 kbit/s
    'fast': (0.02, 5_000_000),
}
TEXT = ('.html', '.js', '.css', '.json', '.webmanifest', '.txt', '.svg', '.md')

class Pipe:
    """one slow pipe shared by every answer"""
    def __init__(self): self.lock = threading.Lock(); self.free = 0.0; self.rtt = 0.0; self.rate = 1e12
    def send(self, n):
        with self.lock:
            now = time.monotonic(); start = max(now, self.free); self.free = start + n / self.rate; until = self.free
        d = until - time.monotonic()
        if d > 0: time.sleep(d)
PIPE = Pipe()
LOG = []          # (path, bytes on the wire)

class Pages(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'max-age=600')
        super().end_headers()
    def do_GET(self):
        time.sleep(PIPE.rtt)
        path = self.translate_path(self.path)
        if os.path.isdir(path): path = os.path.join(path, 'index.html')
        if not os.path.isfile(path):
            self.send_error(404); return
        body = open(path, 'rb').read()
        mtime = self.date_time_string(int(os.path.getmtime(path)))
        etag = '"%x-%x"' % (int(os.path.getmtime(path)), len(body))
        if self.headers.get('If-None-Match') == etag:
            self.send_response(304); self.send_header('ETag', etag); self.end_headers()
            LOG.append((self.path, 200)); PIPE.send(200); return
        zipped = path.endswith(TEXT) and 'gzip' in (self.headers.get('Accept-Encoding') or '')
        if zipped: body = gzip.compress(body, 6)
        self.send_response(200)
        self.send_header('Content-Type', self.guess_type(path))
        if zipped: self.send_header('Content-Encoding', 'gzip')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('ETag', etag); self.send_header('Last-Modified', mtime)
        self.end_headers()
        LOG.append((self.path, len(body) + 300))
        for i in range(0, len(body), 16384):
            chunk = body[i:i + 16384]; PIPE.send(len(chunk))
            try: self.wfile.write(chunk)
            except Exception: return

def serve():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), lambda *a, **k: Pages(*a, directory=str(ROOT), **k))
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f'http://127.0.0.1:{srv.server_address[1]}/'

ON = "try { localStorage.setItem('kidsArcade.testBoot', '1'); } catch (e) { }"

def url_of(base, p): return base + ('index.html' if p == 'hub' else p + '/index.html')

def open_page(ctx, base, p, cpu, timeout=120000):
    """open a page in this browser, return (ms until the first menu is drawn, bytes over the network, requests)"""
    pg = ctx.new_page()
    cdp = ctx.new_cdp_session(pg)
    cdp.send('Emulation.setCPUThrottlingRate', {'rate': cpu})
    n0 = len(LOG)
    t0 = time.monotonic()
    pg.goto(url_of(base, p), wait_until='commit', timeout=timeout)
    try:
        pg.wait_for_function("(window.ArcadeMenus && ArcadeMenus.revealedAt) || "
                             "(document.readyState === 'complete' && !document.documentElement.classList.contains('ar-boot') && !window.ArcadeMenus)",
                             timeout=timeout, polling=50)
        ms = pg.evaluate("(window.ArcadeMenus && ArcadeMenus.revealedAt) || Math.round(performance.now())")
    except Exception:
        ms = None
    wall = round((time.monotonic() - t0) * 1000)
    got = LOG[n0:]
    return pg, ms, wall, sum(b for _, b in got), len(got)

def wait_offline_copy(pg, timeout=600):
    """wait until the service worker has saved every file (sw.js FILES)"""
    want = len(json.loads('[' + (ROOT / 'sw.js').read_text().split('const FILES = [', 1)[1].split('];', 1)[0].replace("'", '"') + ']'))
    t0 = time.monotonic()
    while time.monotonic() - t0 < timeout:
        try:
            n = pg.evaluate("""(async () => { const r = await navigator.serviceWorker.getRegistration();
                if (!r || !r.active || r.installing || r.waiting) return -1;
                let n = 0; for (const k of await caches.keys()) n = Math.max(n, (await (await caches.open(k)).keys()).length); return n; })()""")
        except Exception:
            n = -1
        if n >= want: return round(time.monotonic() - t0, 1), n
        time.sleep(0.5)
    return None, -1

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--pages', default='hub,rc,coloring')
    ap.add_argument('--nets', default='4g,3g')
    ap.add_argument('--cpu', type=float, default=4)
    a = ap.parse_args()
    srv, base = serve()
    rows = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        for net in a.nets.split(','):
            PIPE.rtt, PIPE.rate = NETS[net]
            for p in a.pages.split(','):
                ctx = b.new_context(viewport={'width': 1024, 'height': 700}, is_mobile=False)
                ctx.add_init_script(ON)
                pg, ms, wall, by, n = open_page(ctx, base, p, a.cpu)
                rows.append((net, p, 'first visit', ms, wall, by, n))
                print(f'RESULT|{net}|{p}|first visit|{ms}|{wall}|{by}|{n}', flush=True)
                # the offline copy downloads in the background
                n0 = len(LOG)
                took, files = wait_offline_copy(pg)
                bg = sum(x for _, x in LOG[n0:])
                print(f'RESULT|{net}|{p}|offline copy|{took}s|{files} files|{bg}|{len(LOG) - n0}', flush=True)
                pg.close()
                # the next visit (a fresh tab, the browser keeps its saved copy)
                pg, ms, wall, by, n = open_page(ctx, base, p, a.cpu)
                rows.append((net, p, 'next visit', ms, wall, by, n))
                print(f'RESULT|{net}|{p}|next visit|{ms}|{wall}|{by}|{n}', flush=True)
                pg.close()
                ctx.set_offline(True)
                pg, ms, wall, by, n = open_page(ctx, base, p, a.cpu, timeout=30000)
                print(f'RESULT|{net}|{p}|offline|{ms}|{wall}|{by}|{n}', flush=True)
                ctx.close()
        b.close()
    srv.shutdown()

if __name__ == '__main__':
    main()
