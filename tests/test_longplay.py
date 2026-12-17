"""Long play (Dec 17, visual plan Phase 6: "long-play memory test"): Turbo Bike, Mini RC Racers, Space Defender,
Snowy Slopes and Jungle Jump each play for a while with their pretend-child robots (round after round, partly sped up), and the page
must not keep growing: the JavaScript memory after a clean-up, the number of canvases and of page elements.
(The party confetti is its own short-lived canvas that removes itself; races here end seconds apart, so a few
can overlap. They are not counted.)
A leak here = an old phone or tablet that slows down and stutters the longer a child plays.
Run: python3 tests/test_longplay.py [bike rc space ski jungle]   (CI: about 7 minutes)
"""
import sys, pathlib, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
fails = []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what, flush=True)
    if not ok: fails.append(what)

# how each game's robot is switched on, and how to run it faster than real time for a moment
GAMES = {
    'bike': ("window.__bikeKid && __bikeKid(true, 7)", "window.__bikeStep && __bikeStep(1.5)"),
    'rc': ("window.__rcKid && __rcKid(true, 7)", "window.__rcStep && __rcStep(1.5)"),
    'space': ("window.__spaceTest && __spaceTest.god(true), __spaceTest.kid(true, 7)", "__spaceTest.step(1.5)"),
    'ski': ("0", "__skiTest.step(1.5)"),
    'jungle': ("__jungleBot(true, 3)", "0"),      # (Dec 17: the test robot runs for the balloon at 3 steps a step)
}
PLAY = 60 * min(cm.SLOW, 1.5)      # seconds of real play per game

def mem(pg):
    pg.evaluate("window.gc && (gc(), gc())")
    return pg.evaluate("""({ heap: performance.memory ? performance.memory.usedJSHeapSize : 0,
        canvases: document.querySelectorAll('canvas:not(.ar-confetti)').length, nodes: document.getElementsByTagName('*').length,
        state: __game.state })""")

want = [a for a in sys.argv[1:] if a in GAMES] or list(GAMES)
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--js-flags=--expose-gc', '--enable-precise-memory-info'])
    for game in want:
        robot, fast = GAMES[game]
        pg = b.new_page(viewport={'width': 1280, 'height': 720})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto((ROOT / game / 'index.html').as_uri()); pg.wait_for_timeout(1200)
        start = "__game.play(__game.config.levels(__game)[0])"
        pg.evaluate(start); pg.wait_for_timeout(300); pg.evaluate(robot)
        if game == 'ski': pg.keyboard.down('ArrowDown')
        rounds, base, t0 = 1, None, time.time()
        while time.time() - t0 < PLAY:
            pg.wait_for_timeout(1000)
            try: pg.evaluate(fast)
            except Exception: pass
            st = pg.evaluate("__game.state")
            if st == 'over' or st == 'menu':           # a round ended: straight into the next one
                pg.evaluate(start); pg.wait_for_timeout(300); pg.evaluate(robot); rounds += 1
            if base is None and time.time() - t0 > 12: base = mem(pg)   # (after the first pictures are made)
        end = mem(pg)
        mb = (end['heap'] - base['heap']) / 1e6
        print(f"{game}: {rounds} rounds, memory {base['heap'] / 1e6:.1f} -> {end['heap'] / 1e6:.1f} MB, "
              f"canvases {base['canvases']} -> {end['canvases']}, elements {base['nodes']} -> {end['nodes']}", flush=True)
        check(mb < 25, f'{game}: memory stays steady over {rounds} rounds (+{mb:.1f} MB)')
        check(end['canvases'] <= base['canvases'] + 2, f"{game}: no pile of canvases ({base['canvases']} -> {end['canvases']})")
        check(end['nodes'] <= base['nodes'] + 300, f"{game}: no pile of page elements ({base['nodes']} -> {end['nodes']})")
        check(not errs, f'{game}: no JavaScript errors {errs[:3]}')
        if game == 'ski': pg.keyboard.up('ArrowDown')
        pg.close()
    b.close()

print('\n' + ('ALL PASSED' if not fails else f'{len(fails)} failed'))
sys.exit(1 if fails else 0)
