"""The race start "3, 2, 1, GO!" (Dec 17, visual plan: one countdown look, `Arcade.draw.countdown()` in shared.js).

Turbo Bike and Mini RC Racers both draw their start with it: each number pops in with a ring of its color, "GO!"
bursts and fades. Plays the start of a real race in each (watching what it drew, `lastCount`), takes pictures at each
number, and checks Calm motion still shows plain numbers.
Run: python3 tests/test_countdown.py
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

HOOK = {'bike': '__bikeState', 'rc': '__rcState'}

def watch(pg, game, shots):
    seen, errs = [], []
    hook = HOOK[game]
    pg.evaluate("__game.play(__game.config.levels(__game)[0])")
    for i in range(int(5.5 * 10 * cm.SLOW)):
        w = pg.evaluate(f"(() => {{ try {{ return {hook}().lastCount || ''; }} catch (e) {{ return ''; }} }})()")
        if w and (not seen or seen[-1] != w):
            seen.append(w)
            if shots: pg.screenshot(path=str(OUT / f'countdown-{game}-{w.strip("!")}.png'))
        if seen and seen[-1] == 'GO!' and not w: seen.append('-'); break
        pg.wait_for_timeout(100)
    return seen

with sync_playwright() as pw:
    b = pw.chromium.launch()
    for game in ['bike', 'rc']:
        for vw, vh in [(1280, 720), (844, 390)]:
            pg = b.new_page(viewport={'width': vw, 'height': vh})
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.goto((ROOT / game / 'index.html').as_uri()); pg.wait_for_timeout(800)
            seen = watch(pg, game, vw == 1280)
            want = ['3', '2', '1', 'GO!']
            check([s for s in seen if s in want] == want, f'{game} {vw}: the start counts 3, 2, 1, GO! ({seen})')
            check(seen and seen[-1] == '-', f'{game} {vw}: "GO!" fades away by itself ({seen})')
            check(not errs, f'{game} {vw}: no JavaScript errors {errs}')
            pg.close()
        # Calm motion: plain numbers, same order
        pg = b.new_page(viewport={'width': 1280, 'height': 720})
        pg.goto((ROOT / game / 'index.html').as_uri())
        pg.evaluate("localStorage.setItem('kidsArcade.parent', JSON.stringify({ motion: 'calm' }))"); pg.reload(); pg.wait_for_timeout(800)
        check(pg.evaluate('Arcade.calm()'), f'{game}: Calm motion is on')
        seen = watch(pg, game, False)
        check([s for s in seen if s in ['3', '2', '1', 'GO!']] == ['3', '2', '1', 'GO!'], f'{game}: Calm motion still counts ({seen})')
        pg.close()
    b.close()

print('\n' + ('ALL PASSED' if not fails else f'{len(fails)} failed'))
sys.exit(1 if fails else 0)
