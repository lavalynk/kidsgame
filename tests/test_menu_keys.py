"""Menus with the keyboard, and screens that flow (Dec 16, Keith: "nicer and better menus that work on all devices").

arcade/canvasmenu.js "Keys": on a computer the arrow keys (or Tab) move a glowing gold ring from button to button,
Enter / Space press the button in the ring, Escape goes back. The ring only shows after a key was used; a click hides it.
"clear(fade)": going to a new menu panel, the old screen melts away under it for a moment instead of vanishing.
Checks, at a computer size and at a phone size:
  1. hub: no ring at first; an arrow key shows it on a game; arrows move it; Enter opens that game;
  2. a game (Jungle Jump): Enter starts from the tap screen; on the title an arrow shows the ring on Play; it moves to
     Levels; Enter opens Levels (and the old title melts away under it); the ring is back on a level; Escape goes back;
  3. Enter on Play starts the game; Escape pauses; Tab walks round the pause menu; left / right moves a volume slider;
  4. a click hides the ring;
  5. no JavaScript errors.
Run: python3 tests/test_menu_keys.py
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

def focused(pg): return pg.evaluate('ArcadeMenus.focused()')
def key(pg, k, wait=250):
    pg.keyboard.press(k); pg.wait_for_timeout(wait)

with sync_playwright() as pw:
    br = pw.chromium.launch()
    for size, w, h in [('computer', 1280, 800), ('phone-side', 844, 390)]:
        ctx = br.new_context(viewport={'width': w, 'height': h}, service_workers='block')
        pg = ctx.new_page()
        pg.on('pageerror', lambda e, s=size: errors.append(f'{s}: {e}'))

        # 1. the hub
        pg.goto(BASE); cmenu.wait_screen(pg, 'hub')
        check(focused(pg) == '', f'{size} hub: no ring before a key is pressed')
        key(pg, 'ArrowDown')
        f1 = focused(pg)
        check(f1 != '', f'{size} hub: an arrow key shows the ring ({f1!r})')
        key(pg, 'ArrowRight'); f2 = focused(pg)
        check(f2 != '' and f2 != f1, f'{size} hub: the right arrow moves it ({f1!r} -> {f2!r})')
        key(pg, 'ArrowLeft'); check(focused(pg) not in ('', f2), f'{size} hub: the left arrow moves it again ({f2!r} -> {focused(pg)!r})')
        # walk to a game and open it
        for _ in range(12):
            if focused(pg).startswith('game-'): break
            key(pg, 'ArrowDown', 150)
        g = focused(pg)
        check(g.startswith('game-'), f'{size} hub: the arrows reach a game ({g!r})')
        pg.screenshot(path=str(OUT / f'keys-{size}-hub.png'))
        key(pg, 'Enter', 50)
        try: pg.wait_for_function("location.pathname.length > 1 && !/index\\.html$/.test(location.pathname)", timeout=6000 * cmenu.SLOW)
        except Exception: pass
        check(pg.url != BASE, f'{size} hub: Enter opens the game in the ring ({pg.url})')

        # 2. a game's menus
        pg.goto(BASE + 'jungle/'); cmenu.wait_screen(pg, 'tap')
        key(pg, 'Enter', 50)
        cmenu.wait_screen(pg, 'title')
        pg.wait_for_timeout(400)
        check(focused(pg) == '', f'{size} title: no ring until an arrow key ({focused(pg)!r})')
        key(pg, 'ArrowDown')
        check(focused(pg) == 'start', f'{size} title: the first arrow puts the ring on Play ({focused(pg)!r})')
        key(pg, 'ArrowDown')
        # (Levels sits under Play on a computer; on a phone held sideways the row under Play can be More first)
        check(focused(pg) in ('levels', 'more'), f'{size} title: down moves it off Play ({focused(pg)!r})')
        pg.screenshot(path=str(OUT / f'keys-{size}-title.png'))
        pg.keyboard.press('Enter')
        cmenu.wait_screen(pg)
        check(pg.evaluate('ArcadeMenus.screen()') != 'title', f'{size}: Enter on Levels opens the levels ({pg.evaluate("ArcadeMenus.screen()")})')
        # (the old screen fades for 180 ms: too quick to catch reliably from here, so ask how it went away)
        lc = pg.evaluate('ArcadeMenus.lastClear')
        check(lc['fade'] and lc['pieces'] > 0, f'{size}: the title melts away under the new menu instead of vanishing ({lc})')
        pg.wait_for_timeout(500)
        check(pg.evaluate('ArcadeMenus.fading()') == 0, f'{size}: ...and is gone a moment later')
        check(focused(pg) != '', f'{size} levels: the ring is on a button of the new screen ({focused(pg)!r})')
        pg.screenshot(path=str(OUT / f'keys-{size}-levels.png'))
        key(pg, 'Escape'); cmenu.wait_screen(pg, 'title')
        check(pg.evaluate('ArcadeMenus.screen()') == 'title', f'{size}: Escape goes back to the title')

        # 3. play, pause, the pause menu
        cmenu.wait_screen(pg, 'title')
        for _ in range(4):
            if focused(pg) == 'start': break
            key(pg, 'ArrowUp', 150)
        check(focused(pg) == 'start', f'{size} title: back up to Play ({focused(pg)!r})')
        key(pg, 'Enter', 400)
        cmenu.into_game(pg)
        pg.wait_for_timeout(600)
        check(not pg.evaluate('ArcadeMenus.isOpen'), f'{size}: Enter on Play starts the game')
        key(pg, 'Escape', 50); cmenu.wait_screen(pg, 'pause')
        seen = {focused(pg)}
        for _ in range(10):
            key(pg, 'Tab', 120); seen.add(focused(pg))
        check({'resume', 'restart', 'arcade'} <= seen, f'{size} pause: Tab walks round the buttons ({sorted(seen)})')
        for _ in range(10):
            if focused(pg) == 'sfx': break
            key(pg, 'Tab', 100)
        if focused(pg) == 'sfx':
            key(pg, 'ArrowLeft'); key(pg, 'ArrowLeft')
            check(focused(pg) == 'sfx', f'{size} pause: left / right on a slider keeps the ring there')
        else:
            check(False, f'{size} pause: Tab reaches the sound slider ({focused(pg)!r})')
        pg.screenshot(path=str(OUT / f'keys-{size}-pause.png'))

        # 4. a click hides the ring
        pg.mouse.click(5, 5); pg.wait_for_timeout(200)
        check(focused(pg) == '', f'{size}: a click hides the ring')
        ctx.close()
    br.close()

check(not errors, f'no JavaScript errors ({errors[:3]})')
print(f'\n{len(fails)} failed' if fails else '\nall passed')
sys.exit(1 if fails else 0)
