"""Automated test: break time (Parent corner, Dec 18 launch build).

Run:  python3 tests/test_break_time.py
Checks:
  * off at first; the Parent corner's player tab has Off / Every 15 / 30 / 45 / 60 min buttons (break-<minutes>)
  * after 15 minutes of play in a row (with "Every 15 min"), a calm "Time for a break!" screen covers the game,
    not a moment before; the game is paused; it comes back if the page is opened again
  * its grown-ups button asks the grown-up check; closing the check keeps the screen; passing it lets them play
    and starts a new run
  * 5 minutes away from the arcade counts as the break; Off means no break screen however long they play
  * the other player isn't affected; calm motion keeps the picture still; it fits a small phone both ways
"""
import json, pathlib, sys
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
url = lambda p: (ROOT / p).as_uri()
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

TWO = json.dumps({'active': 'p1', 'list': [
    {'id': 'p1', 'name': 'Sam', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'},
    {'id': 'p2', 'name': 'Ava', 'pet': 'dog', 'color': '#118ab2', 'age': 'little'}]})
GAME = 'maze/index.html'
wall_up = lambda pg: pg.locator('[data-break]').count() == 1
gate_up = lambda pg: pg.locator('[data-gate]').count() == 1
def ticks(pg, n): pg.evaluate(f"for (let i = 0; i < {n}; i++) Arcade.parent._tick()")
def run(pg, who='p1'): return pg.evaluate(f"Arcade.parent.runSec('{who}')")
def to_game(pg, page=GAME):
    pg.goto(url(page))
    try: pg.wait_for_function("!!(window.Arcade && Arcade.parent && Arcade.parent._tick)", timeout=15000 * cm.SLOW, polling=200)   # (timer polling: this page may hold back animation frames)
    except Exception:
        print('game page not ready:', pg.url, pg.evaluate("[typeof window.Arcade, window.Arcade && typeof Arcade.parent, window.Arcade && Arcade.parent && Object.keys(Arcade.parent).length]"), errors[:3])
        raise
    pg.wait_for_timeout(300)

with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={'width': 1024, 'height': 700})
    ctx.add_init_script("sessionStorage.setItem('kidsArcade.picked', '1'); if (!sessionStorage.getItem('kidsArcade.parentOK')) sessionStorage.setItem('kidsArcade.parentOK', '1');")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.set_default_navigation_timeout(30000 * cm.SLOW)
    pg.goto(url('index.html'))
    pg.evaluate("(p) => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", TWO)

    # ---- the Parent corner ----
    pg.goto(url('parent/index.html')); cm.wait_screen(pg, 'parent'); pg.wait_for_timeout(700)
    check(pg.evaluate("Arcade.parent.breakMin('p1')") == 0, 'break time is off at first')
    got = [a for a in ['break-0', 'break-15', 'break-30', 'break-45', 'break-60'] if cm.find(pg, a)]
    check(len(got) == 5, f'the player tab has Off / Every 15 / 30 / 45 / 60 min ({got})')
    cm.tap_shown(pg, 'break-15')
    check(pg.evaluate("Arcade.parent.breakMin('p1')") == 15 and pg.evaluate("Arcade.parent.breakMin('p2')") == 0, 'tapping Every 15 min sets it for this player only')

    # ---- 15 minutes of play in a row ----
    to_game(pg)
    pg.evaluate("(() => { const d = Arcade.parent.load(); d.run = {}; Arcade.parent.save(d); })()")
    pg.evaluate("for (let i = 0; i < 400 && Arcade.parent.runSec() < 895; i++) Arcade.parent._tick()")   # up to 14 min 55 s
    check(not wall_up(pg), f'14 min 55 s of play: no break screen yet ({run(pg)} s)')
    ticks(pg, 1)
    check(wall_up(pg), f'15 minutes of play in a row: "Time for a break!" covers the game ({run(pg)} s)')
    check('Time for a break!' in pg.inner_text('[data-break]'), 'it says "Time for a break!"')
    check(pg.locator('[data-break] .pa-breathe svg').count() == 1, 'with the calm breathing cloud picture')
    t = run(pg); ticks(pg, 12)
    check(run(pg) == t, 'while the screen is up, no more play time is added to the run')
    to_game(pg)
    check(wall_up(pg), 'opening the game again: the break screen is still there')

    # ---- the grown-ups button ----
    pg.click('[data-break] [data-grown]'); pg.wait_for_timeout(300)
    check(gate_up(pg), 'its grown-ups button asks the grown-up check')
    pg.click('[data-gate] [data-gate-cancel]'); pg.wait_for_timeout(400)
    check(wall_up(pg) and not gate_up(pg), 'closing the check keeps the break screen')
    pg.click('[data-break] [data-grown]'); pg.wait_for_timeout(300)
    for n in pg.evaluate('Arcade.parent.gateAnswer()'): pg.click(f'[data-gate] [data-gate-key="{n}"]'); pg.wait_for_timeout(80)
    pg.wait_for_timeout(600)
    check(not wall_up(pg) and run(pg) == 0, f'passing it: back to playing, a new run starts ({run(pg)} s)')
    ticks(pg, 170)
    check(not wall_up(pg), 'the next 14 minutes: no break screen')

    # ---- 5 minutes away is a break ----
    ticks(pg, 10)
    check(wall_up(pg), 'another 15 minutes: the break screen again')
    pg.evaluate("(() => { const d = Arcade.parent.load(); d.run.p1.last = Date.now() - 6 * 60 * 1000; Arcade.parent.save(d); })()")
    to_game(pg)
    check(not wall_up(pg) and run(pg) == 0, '6 minutes away from the arcade counted as the break: playing again')

    # ---- the other player; Off ----
    pg.evaluate("(() => { const p = JSON.parse(localStorage.getItem('kidsArcade.profiles')); p.active = 'p2'; localStorage.setItem('kidsArcade.profiles', JSON.stringify(p)); })()")
    to_game(pg); ticks(pg, 400)
    check(not wall_up(pg), 'player 2 (no break time) plays 33 minutes: no break screen')
    pg.evaluate("(() => { const p = JSON.parse(localStorage.getItem('kidsArcade.profiles')); p.active = 'p1'; localStorage.setItem('kidsArcade.profiles', JSON.stringify(p)); })()")
    pg.evaluate("Arcade.parent.setBreak('p1', 0)")
    to_game(pg); ticks(pg, 400)
    check(not wall_up(pg), 'break time Off: no break screen however long they play')

    # ---- calm motion; small phones ----
    pg.evaluate("Arcade.parent.setBreak('p1', 30); Arcade.parent.setMotion('calm')")
    to_game(pg); ticks(pg, 360)
    check(wall_up(pg) and pg.locator('[data-break].pa-still').count() == 1, 'calm motion: the break picture stays still')
    pg.evaluate("Arcade.parent.setMotion('auto')")
    for (w, h) in [(320, 568), (568, 320)]:
        pg.set_viewport_size({'width': w, 'height': h}); to_game(pg); pg.wait_for_timeout(300)
        sw = pg.evaluate("document.querySelector('[data-break]').scrollWidth")
        pg.locator('[data-break] [data-grown]').scroll_into_view_if_needed()
        bb = pg.locator('[data-break] [data-grown]').bounding_box()
        check(wall_up(pg) and sw <= w and bb and bb['y'] >= 0 and bb['y'] + bb['height'] <= h + 1 and bb['x'] >= 0 and bb['x'] + bb['width'] <= w + 1,
              f'{w}x{h}: the break screen fits and its grown-ups button can be reached ({sw}, {bb})')
        cm.shot(pg, ROOT / 'tests' / 'out' / f'break_{w}x{h}.png') if (ROOT / 'tests' / 'out').exists() else None
    b.close()

check(not errors, f'no page errors ({errors[:3]})')
print(f'\n{len(fails)} FAILED' if fails else '\nALL PASSED')
sys.exit(1 if fails else 0)
