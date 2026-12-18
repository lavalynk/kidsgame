"""Scratch only (speed helper, Dec 18): every page and game on a pretend slow tablet (processor 4x slower).
Prints: time to the first menu, menu frames a second, and in play: frames a second, draw ms, lite level."""
import sys, json, pathlib, time, functools, http.server, threading
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'tools'))
from playwright.sync_api import sync_playwright
import cmenu as cm, frametime
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'max-age=600'); super().end_headers()
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/'
pages = ['hub'] + sorted(p.parent.name for p in ROOT.glob('*/index.html') if p.parent.name not in ('tests', 'art', 'tools', 'docs', 'server', 'android', 'node_modules'))
FPS = "() => new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else r(n / 2); }; requestAnimationFrame(f); })"
res = {}
with sync_playwright() as pw:
    br = pw.chromium.launch()
    print(f'{"page":10} {"menu s":>7} {"menu fps":>8} {"long tasks":>10}', flush=True)
    for name in pages:
        ctx = br.new_context(viewport={'width': 1280, 'height': 800}, service_workers='block')
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:80]))
        cdp = ctx.new_cdp_session(pg); cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
        pg.add_init_script("window.__lt = []; new PerformanceObserver(l => l.getEntries().forEach(e => __lt.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true });")
        t0 = time.time()
        pg.goto(BASE if name == 'hub' else BASE + name + '/')
        try:
            pg.wait_for_function("(window.ArcadeMenus && ArcadeMenus.isOpen && ArcadeMenus.list().length > 0) || (window.__mazeState && __mazeState())", timeout=30000)
            took = time.time() - t0
        except Exception: took = 99
        pg.wait_for_timeout(1500)
        fps = pg.evaluate(FPS)
        lt = sorted(pg.evaluate('__lt'), reverse=True)[:4]
        res[name] = {'menu_s': round(took, 2), 'menu_fps': fps, 'long': lt, 'errors': errs[:2]}
        print(f'{name:10} {took:7.2f} {fps:8.0f} {str(lt):>10} {errs[:1] or ""}', flush=True)
        ctx.close()
    print(f'\n{"game":10} {"draw ms":>8} {"worst":>7} {"step":>6} {"pictures/5s":>11} lite', flush=True)
    for g in frametime.GAMES:
        try: c = frametime.measure(pw, g, 4, {'width': 1280, 'height': 800})
        except Exception as e: print(f'{g:10} failed {str(e)[:90]}', flush=True); continue
        res['play-' + g] = c
        print(f'{g:10} {c["draw"]:8.1f} {c["worst"]:7.1f} {c["step"]:6.2f} {c["draws"]:11d} {c["lite"]} {c["errors"] or ""}', flush=True)
(OUT / 'lowend.json').write_text(json.dumps(res, indent=1))
