"""Probe (scratch): Arcade button, then the phone's Back button: does the game come back alive (frames + music)?"""
import sys, pathlib, threading, http.server, functools
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
H.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8765), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for game in ['claw', 'hoops', 'bowl']:
        ctx = b.new_context(viewport={'width': 1000, 'height': 600}, has_touch=True); pg = ctx.new_page()
        pg.on('pageerror', lambda e: print('PAGE ERROR', e))
        pg.goto(f'http://127.0.0.1:8765/{game}/index.html'); pg.wait_for_timeout(1500)
        pg.mouse.click(500, 300); pg.wait_for_timeout(800)
        pg.evaluate("window.__mark = 'first'; window.__frames = 0; (function f(){ __frames++; requestAnimationFrame(f); })()")
        info = lambda: pg.evaluate("() => ({ mark: window.__mark, state: __game.state, frames: Arcade.perf.frames, track: !!(Arcade.audio.track), ctx: Arcade.audio.ctx && Arcade.audio.ctx.state })")
        print(game, 'before', info())
        pg.evaluate("Arcade.goTo('../index.html', { wait: 0 })"); pg.wait_for_timeout(1500)
        print(game, 'hub url', pg.url)
        pg.go_back(); pg.wait_for_timeout(1500)
        print(game, 'back', info())
        a = pg.evaluate("__game.ticks || performance.now()")
        pg.mouse.click(500, 300); pg.wait_for_timeout(1500)
        print(game, 'after tap', info())
        ctx.close()
    b.close()
srv.shutdown()
