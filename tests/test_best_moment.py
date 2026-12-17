"""The new-best moment (Dec 17, visual plan: "Trophy and personal-best moment").

Beating your own earlier record holds the finished game picture for a moment: it dims, a big star pops in on golden
light, NEW BEST! and the old record counting up to the new one; then the usual results. A first ever score is not a
beaten record (no moment), Calm motion has none. Headless tests only see it with localStorage 'kidsArcade.testBest'.
Run: python3 tests/test_best_moment.py
"""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(parents=True, exist_ok=True)
fails = []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

def play(pg):
    pg.evaluate("__game.play(__game.config.levels(__game)[0])"); pg.wait_for_timeout(700)

def finish(pg, res):
    pg.evaluate(f"__game.finish({res})")

with sync_playwright() as pw:
    b = pw.chromium.launch()
    for vw, vh in [(1280, 720), (390, 844)]:
        pg = b.new_page(viewport={'width': vw, 'height': vh})
        pg.goto((ROOT / 'hoops' / 'index.html').as_uri()); pg.evaluate("localStorage.clear(); localStorage.setItem('kidsArcade.testBest', '1')"); pg.reload()
        pg.wait_for_timeout(700); cm.to_title(pg)
        play(pg); finish(pg, "{ win: true, score: 5, stars: 1 }"); pg.wait_for_timeout(500)
        check(pg.evaluate('__game.bestInfo().shown') == 0, f'{vw}: a first ever score is no beaten record: no moment')
        cm.wait_screen(pg, 'results')
        play(pg); finish(pg, "{ win: true, score: 12, stars: 2 }"); pg.wait_for_timeout(1100)
        info = pg.evaluate('__game.bestInfo()')
        check(info['shown'] == 1 and info['last'] and info['last']['from'] == 5 and info['last']['to'] == 12,
              f'{vw}: beating 5 with 12 = the new-best moment ({info})')
        check(not pg.evaluate("ArcadeMenus.isOpen && ArcadeMenus.screen() === 'results'"), f'{vw}: the results wait for the moment')
        pg.screenshot(path=str(OUT / f'best-moment-{vw}.png'))
        cm.wait_screen(pg, 'results')
        check(pg.evaluate('__game.bestInfo().last') is None, f'{vw}: then the results come as usual')
        play(pg); finish(pg, "{ win: true, score: 7, stars: 1 }"); pg.wait_for_timeout(500)
        check(pg.evaluate('__game.bestInfo().shown') == 1, f'{vw}: a lower score: no moment')
        cm.wait_screen(pg, 'results')
        # a faster time counts too
        play(pg); finish(pg, "{ win: true, time: 40, stars: 1 }"); cm.wait_screen(pg, 'results')
        play(pg); finish(pg, "{ win: true, time: 31.5, stars: 2 }"); pg.wait_for_timeout(700)
        info = pg.evaluate('__game.bestInfo()')
        check(info['shown'] == 2 and info['last'] and info['last']['time'], f'{vw}: a faster time = the moment too ({info})')
        cm.wait_screen(pg, 'results')
        # Calm motion: none
        pg.evaluate("(() => { const d = JSON.parse(localStorage.getItem('kidsArcade.parent') || '{}'); d.motion = 'calm'; localStorage.setItem('kidsArcade.parent', JSON.stringify(d)); Arcade.calm.refresh(); })()")
        play(pg); finish(pg, "{ win: true, score: 30, stars: 3 }"); pg.wait_for_timeout(500)
        check(pg.evaluate('__game.bestInfo().shown') == 2, f'{vw}: Calm motion: no moment, just the results')
        cm.wait_screen(pg, 'results')
        pg.close()
    b.close()
print(f'{len(fails)} failed' if fails else 'ALL PASSED')
sys.exit(1 if fails else 0)
