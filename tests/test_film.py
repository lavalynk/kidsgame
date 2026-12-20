"""The film look in the ten games without a countdown (Dec 20, visual plan, Phase 5: `config.film` + `g.filmBars()` in shared.js).

A NEW place opens with dark bars and its name on a plate; the first touch sends them away at once (and the touch still
counts for the game); "Again" has no film; when the round is over the bars close in; Show me, Friends and Calm motion.
Run: python3 tests/test_film.py [games...]
"""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(parents=True, exist_ok=True)
GAMES = sys.argv[1:] or ['hoops', 'golf', 'archery', 'fishing', 'bowl', 'claw', 'feed', 'abc', 'piano', 'quest']
NO_NAME = {'claw'}       # (the machine's own sign says it)
QUEST = "window.__questPick && __questPick(0)"   # (Potion Quest: pick a hero first; the film waits for it)
NO_START = {'piano'}     # (the song's name is always on top, and the bars would dim the keys' letters)
fails = []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what, flush=True)
    if not ok: fails.append(what)

PLAY = """(i) => { const l = __game.config.levels(__game).filter(x => !x.locked && !x.noStart && !x.practice); __game.play(l[i] || l[0]); return (l[i] || l[0]).name; }"""
info = lambda pg: pg.evaluate("({ ...__game.filmInfo(), t: __game.time, state: __game.state, naming: __game.filmNaming() })")
def until(pg, js, secs=12):
    try: pg.wait_for_function(js, timeout=secs * 1000 * cm.SLOW, polling=30); return True
    except Exception: return False

with sync_playwright() as pw:
    b = pw.chromium.launch()
    for g in GAMES:
        pg = b.new_page(viewport={'width': 844, 'height': 390})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto((ROOT / g / 'index.html').as_uri()); until(pg, "window.__game && window.ArcadeMenus && ArcadeMenus.isOpen")
        pg.evaluate("""() => { window.__seen = []; const D = Arcade.draw, old = D.filmIntro; D.filmIntro = function (c, W, H, t, after, o) { const r = old.apply(this, arguments);
            if (r) __seen.push({ t, after, name: o && o.name, st: __game.state }); return r; }; }""")
        name = pg.evaluate(PLAY, 0).split('. ')[-1]
        if g == 'quest':
            pg.wait_for_timeout(2600); check(not pg.evaluate('__seen.length'), 'quest: no film over "Pick your hero"'); pg.evaluate(QUEST)
        if g in NO_START:
            until(pg, "__game.time > 0.8"); check(not pg.evaluate("__seen.length"), f'{g}: no bars at the start (they would cover the keys)')
        else:
            ok = until(pg, "__seen.some(s => s.t > 0.8)"); st = info(pg)
            pg.screenshot(path=str(OUT / f'film-{g}.png'))
            check(ok and (st['name'] == ('' if g in NO_NAME else name)), f"{g}: a new place opens like a film, with its name ({st['name']!r})")
            until(pg, "__game.filmInfo().on === false")
            last = pg.evaluate("Math.max(...__seen.map(s => s.t))")
            check(last < 2.6, f'{g}: gone by itself after {last:.1f} s')
            # the same place again: straight in
            pg.evaluate("__seen.length = 0"); pg.evaluate(PLAY, 0); pg.evaluate(QUEST); until(pg, "__game.time > 0.6")
            check(not pg.evaluate("__seen.length"), f'{g}: the same place again has no film')
            # with friends the other phones don't wait for a film
            pg.evaluate("""() => { __seen.length = 0; const l = __game.config.levels(__game).filter(x => !x.locked && !x.noStart && !x.practice);
                __game.play({ ...l[0], id: 'fr-none' }); }""") if g in ('feed', 'claw') else None
            if g in ('feed', 'claw'): pg.wait_for_timeout(300); check(not pg.evaluate("__seen.length"), f'{g}: no film with friends')
        # the end: the bars close in and stay until the results
        if pg.evaluate("__game.state") != 'play' or g in ('feed', 'claw'): pg.evaluate(PLAY, 0)
        until(pg, "__game.time > 0.3")
        pg.evaluate("__seen.length = 0; __game.finish({ win: true, stars: 2, score: 5, delay: 900 })")
        ok = until(pg, "__seen.some(s => s.st === 'over' && s.t > 0.5)")
        check(ok, f'{g}: the bars close in when the round is over')
        pg.screenshot(path=str(OUT / f'film-{g}-end.png'))
        cm.wait_screen(pg, 'results')
        check(not errs, f'{g}: no errors {errs[:2]}')
        pg.close()

    # a touch sends it away, and the touch still plays the game (bowling: press + flick during the film)
    if not sys.argv[1:] or 'bowl' in GAMES:
        pg = b.new_page(viewport={'width': 1100, 'height': 620})
        pg.goto((ROOT / 'bowl' / 'index.html').as_uri()); until(pg, "window.__game && window.ArcadeMenus && ArcadeMenus.isOpen")
        pg.evaluate(PLAY, 0); until(pg, "__game.time > 0.3")
        pg.mouse.move(550, 480); pg.mouse.down()
        ok = until(pg, "__game.filmInfo().until < 1.4")
        for i in range(8): pg.mouse.move(550, 480 - i * 35); pg.wait_for_timeout(12)
        pg.mouse.up()
        rolled = until(pg, "__bowlState().state !== 'aim'", 4)
        check(ok and rolled, f'bowl: a finger sends the film away and still rolls the ball ({info(pg)["until"]:.2f})')
        pg.close()
    # Calm motion: the plate and the bars just stand there, then they're gone
    pg = b.new_page(viewport={'width': 844, 'height': 390}, reduced_motion='reduce')
    pg.goto((ROOT / 'golf' / 'index.html').as_uri()); until(pg, "window.__game && window.ArcadeMenus && ArcadeMenus.isOpen")
    pg.evaluate(PLAY, 0); until(pg, "__game.time > 0.2")
    check(pg.evaluate("__game.filmInfo().showing") == 'start', 'calm: the film look is there at once, without sliding')
    check(until(pg, "__game.filmInfo().on === false"), 'calm: and it goes away')
    b.close()
print('\n' + ('ALL GOOD' if not fails else f'{len(fails)} FAILED: ' + '; '.join(fails)))
sys.exit(1 if fails else 0)
