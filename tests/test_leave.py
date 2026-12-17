"""Automated test: leaving a page through the purple room (Dec 16, visual plan "Smooth change from tile to game").

Run from the repo folder:   python3 tests/test_leave.py
Checks:
  * tapping a game on the hub: a purple circle (#ar-leave, the loading cover's colors) grows out of the tapped spot until
    it covers the screen, then the game's page opens
  * a game's home button goes back to the hub the same way (the circle starts where the finger was)
  * Calm motion: no circle, the page still changes
  * coming back with the browser's Back button: no purple cover left over the hub
Screenshots: tests/out/leave-*.png
"""
import functools, http.server, pathlib, sys, threading
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import cmenu

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what, flush=True)
    if not ok: fails.append(what)

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/'

LEAVE = '''() => { const d = document.getElementById('ar-leave'); if (!d) return null;
  const r = d.getBoundingClientRect(), cs = getComputedStyle(d);
  return { on: d.classList.contains('on'), x: parseFloat(d.style.getPropertyValue('--x')), y: parseFloat(d.style.getPropertyValue('--y')),
           clip: cs.clipPath, w: r.width, h: r.height, z: +cs.zIndex }; }'''

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={'width': 1280, 'height': 800}, service_workers='block')
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))

    # 1. hub -> a game
    pg.goto(BASE); cmenu.wait_screen(pg, 'hub')
    check(pg.evaluate("typeof Arcade.goTo") == 'function', 'Arcade.goTo is there')
    it = cmenu.find(pg, 'game-jungle')
    assert it, 'no Jungle tile'
    cmenu.scroll_to(pg, 'game-jungle'); pg.wait_for_timeout(200)
    it = cmenu.find(pg, 'game-jungle')
    cx, cy = it['x'] + it['w'] / 2, it['y'] + it['h'] / 2
    pg.mouse.click(cx, cy)
    pg.wait_for_timeout(40)
    lv = pg.evaluate(LEAVE)
    check(lv is not None and lv['on'], f'tapping a game: the purple circle starts ({lv})')
    check(lv and abs(lv['x'] - cx) < 4 and abs(lv['y'] - cy) < 4, f'it grows out of the tapped tile ({lv and (lv["x"], lv["y"])} vs {round(cx), round(cy)})')
    check(lv and lv['w'] >= 1280 and lv['h'] >= 800 and lv['z'] > 1000, 'it covers the whole screen, on top of the menu')
    pg.wait_for_timeout(200)
    cmenu.shot(pg, OUT / 'leave-hub.png')       # (mid-change: may be skipped)
    pg.wait_for_url('**/jungle/index.html', timeout=8000)
    check('/jungle/' in pg.url, f'then the game opens ({pg.url})')
    cmenu.wait_screen(pg)
    check(pg.evaluate(LEAVE) is None, 'the game page has no circle of its own')

    # 2. the browser's Back button: nothing purple left over the hub
    pg.go_back(); cmenu.wait_screen(pg, 'hub'); pg.wait_for_timeout(500)
    lv = pg.evaluate(LEAVE)
    check(lv is None, f'Back to the hub: no purple cover left ({lv})')

    # 3. a game's home button -> the hub
    pg.goto(BASE + 'jungle/'); cmenu.to_title(pg)
    cmenu.tap(pg, 'start'); pg.wait_for_timeout(1200); cmenu.into_game(pg); pg.wait_for_timeout(600)
    pg.keyboard.press('Escape'); cmenu.wait_screen(pg, 'pause')
    home = cmenu.find(pg, 'arcade')
    if home:
        hx, hy = home['x'] + home['w'] / 2, home['y'] + home['h'] / 2
        pg.mouse.click(hx, hy); pg.wait_for_timeout(40)
        lv = pg.evaluate(LEAVE)
        check(lv is not None and abs(lv['x'] - hx) < 4, f'a game\'s home button: the circle grows from it ({lv})')
        pg.wait_for_url(lambda u: '/jungle' not in u, timeout=8000)
        cmenu.wait_screen(pg, 'hub')
        check(True, 'and the hub opens')
    else:
        check(False, f'a home button on Jungle Jump\'s pause menu ({[i["attr"] for i in cmenu.items(pg)]})')
    ctx.close()

    # 4. Calm motion: no circle, still goes
    ctx = br.new_context(viewport={'width': 1280, 'height': 800}, service_workers='block', reduced_motion='reduce')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(BASE); cmenu.wait_screen(pg, 'hub')
    pg.evaluate("ArcadeMenus.tap('game-jungle')"); pg.wait_for_timeout(60)
    check(pg.evaluate(LEAVE) is None, 'Calm motion: no circle')
    pg.wait_for_url('**/jungle/index.html', timeout=8000)
    check('/jungle/' in pg.url, 'Calm motion: the game still opens')
    ctx.close()
    br.close()

check(not errors, f'no JavaScript errors ({errors[:3]})')
print('\nAll passed' if not fails else f'\n{len(fails)} FAILED')
sys.exit(1 if fails else 0)
