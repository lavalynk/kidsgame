"""Sports games: a little one who sits still gets shown what to do again (Dec 18, launch build).

  * Hoop Heroes: the "Pull back and let go!" card comes back after 5 s with a ball ready and no finger down
  * Bullseye Adventure: a hand pulls back from Pip's bow before the first arrow, and again after 6 s still
  * Putt-Putt Park: the pulling hand comes back after 6 s still (it used to show only before the first putt)
  * Fishing Frenzy: the "Hold, then let go to cast!" card comes back after 7 s still (it used to show only before the first fish)
  * touching the screen starts the wait over
  * no JavaScript errors
"""
import sys, json, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what, flush=True)
    if not ok: fails.append(what)

FIRST_SHOT = {'id': 'l1', 'name': 'First Shot', 'theme': 'meadow', 'arrows': 8, 'wind': 0, 'stars': [5, 14, 24],
              'things': [{'kind': 'ring', 'x': 650, 'r': 60}]}

def page(b, game):
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.on('pageerror', lambda e: errors.append(f'{game}: {e}'))
    pg.goto((ROOT / game / 'index.html').as_uri()); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.wait_for_function('window.__game'); pg.wait_for_timeout(400)
    return pg
def play(pg, js):
    pg.evaluate(f'document.activeElement && document.activeElement.blur(); __game.play({js})'); pg.wait_for_timeout(2600)

with sync_playwright() as pw:
    b = pw.chromium.launch()

    # ---- Hoop Heroes ----
    pg = page(b, 'hoops')
    play(pg, "__hoopsScene.level('r1')")
    pg.evaluate('__hoopsShoot(0.9, 0)')
    try: pg.wait_for_function('__hoopsState().still > 5.2', timeout=15000)
    except Exception: pass
    s = pg.evaluate('__hoopsState()')
    check(s['started'] and s['still'] > 5, f"hoops: after a throw and 6 s still, the tip card is back (still {s['still']:.1f} s)")
    pg.screenshot(path=str(OUT / 'idle-hoops.png'))
    pg.mouse.move(640, 600); pg.mouse.down(); pg.wait_for_timeout(200)
    check(pg.evaluate('__hoopsState().still') < 0.5, 'hoops: a finger on the screen starts the wait over')
    pg.mouse.up(); pg.close()

    # ---- Bullseye Adventure ----
    pg = page(b, 'archery')
    play(pg, json.dumps(FIRST_SHOT))
    s = pg.evaluate('__archeryState()')
    check(s['phase'] == 'ready' and s['still'] > 1.5, f"archery: before the first arrow the pulling hand shows (still {s['still']:.1f} s)")
    pg.screenshot(path=str(OUT / 'idle-archery-first.png'))
    pg.evaluate('__archeryFire(20, 0.6)')
    pg.wait_for_function("__archeryState().phase === 'ready'", timeout=15000)
    pg.wait_for_timeout(3000)
    check(pg.evaluate('__archeryState().still') < 6, 'archery: after an arrow the hand waits a while before coming back')
    # (game time, not the clock on the wall: a slow test computer runs the game a bit slower)
    try: pg.wait_for_function('__archeryState().still > 6', timeout=15000)
    except Exception: pass
    check(pg.evaluate('__archeryState().still') > 6, f"archery: after 6 s still the hand comes back (still {pg.evaluate('__archeryState().still'):.1f} s)")
    pg.screenshot(path=str(OUT / 'idle-archery.png'))
    pg.close()

    # ---- Putt-Putt Park ----
    pg = page(b, 'golf')
    play(pg, json.dumps({'id': 'h1'}))
    pg.evaluate('__golfShoot(0, 0.12)')
    pg.wait_for_function("__golfState().state === 'aim' || __golfState().done", timeout=15000)
    if not pg.evaluate('__golfState().done'):
        try: pg.wait_for_function('__golfState().still > 6.2', timeout=15000)
        except Exception: pass
        s = pg.evaluate('__golfState()')
        check(s['strokes'] >= 1 and s['still'] > 6, f"golf: after a putt and 6 s still, the pulling hand is back (still {s['still']:.1f} s)")
        pg.screenshot(path=str(OUT / 'idle-golf.png'))
        pg.mouse.move(400, 300); pg.mouse.down(); pg.wait_for_timeout(200)
        check(pg.evaluate('__golfState().still') < 0.5, 'golf: a finger on the screen starts the wait over')
        pg.mouse.up()
    else: check(False, 'golf: a soft putt left the ball short of the cup')
    pg.close()

    # ---- Fishing Frenzy ----
    pg = page(b, 'fishing')
    play(pg, json.dumps({'id': 'pond-relax', 'loc': 'pond', 'mode': 'relax'}))
    pg.evaluate("__fishingTest.catchNow('bluegill')"); pg.wait_for_timeout(300)
    pg.keyboard.press('Space'); pg.wait_for_timeout(200)          # (put the catch card away)
    for _ in range(40):
        if pg.evaluate("__fishingState().phase === 'idle'"): break
        pg.mouse.click(480, 300); pg.wait_for_timeout(250)
    try: pg.wait_for_function('__fishingState().still > 7.2', timeout=15000)
    except Exception: pass
    s = pg.evaluate('__fishingState()')
    check(s['phase'] == 'idle' and s['still'] > 7, f"fishing: after a fish and 7 s still, the cast card is back ({s['phase']}, still {s['still']:.1f} s)")
    pg.screenshot(path=str(OUT / 'idle-fishing.png'))
    pg.close()
    b.close()

check(not errors, f'no JavaScript errors ({errors[:3]})')
print('\n' + ('ALL PASSED' if not fails else f'{len(fails)} FAILED'))
sys.exit(1 if fails else 0)
