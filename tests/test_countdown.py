"""The race start "3, 2, 1, GO!" (Dec 17, visual plan: one countdown look, `Arcade.draw.countdown()` in shared.js)
and the film look around it (`Arcade.draw.filmIntro()`: bars + the track's name, only on a new track).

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
    intro = {'on': False, 'names': set(), 'offAfter': False}
    cams = []
    hook = HOOK[game]
    pg.evaluate("__game.play(__game.config.levels(__game)[0])")
    if game == 'bike':
        pg.wait_for_timeout(150)
        st = pg.evaluate("({ ais: __bikeState().ais, me: { x: __bikeState().bike.x, lane: __bikeState().bike.lane } })")
        xs = {a['lane']: a['x'] for a in st['ais']}; xs[st['me']['lane']] = st['me']['x']
        ok = all(abs(xs[l] - xs[l + 1]) >= 30 for l in range(3) if l in xs and l + 1 in xs)
        check(ok and max(xs.values()) == xs[st['me']['lane']], f'bike: a staggered start grid, you at the front ({xs})')
    for i in range(int(5.5 * 10 * cm.SLOW)):
        st = pg.evaluate(f"(() => {{ try {{ const s = {hook}(); return [s.lastCount || '', s.intro || {{}}, s.camX != null ? s.camX : ((s.intro || {{}}).off || 0)]; }} catch (e) {{ return ['', {{}}, 0]; }} }})()")
        w, it, cx = st[0], st[1], st[2]
        cams.append((w, cx))
        if it.get('on'): intro['on'] = True
        if it.get('on') and it.get('name'): intro['names'].add(it['name'])
        if seen and seen[-1] == 'GO!' and not w: intro['offAfter'] = not it.get('on')
        if w and (not seen or seen[-1] != w):
            seen.append(w)
            if shots: pg.screenshot(path=str(OUT / f'countdown-{game}-{w.strip("!")}.png'))
        if seen and seen[-1] == 'GO!' and not w: seen.append('-'); break
        pg.wait_for_timeout(100)
    watch.intro = intro; watch.cams = cams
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
            it = watch.intro
            check(it['on'] and it['offAfter'], f'{game} {vw}: film bars show during the countdown and are gone after GO! ({it})')
            check(len(it['names']) == 1, f'{game} {vw}: the track name shows on the first race ({it})')
            if True:
                c = watch.cams; early = max([x for w, x in c[:6]] or [0]); at1 = [x for w, x in c if w == '1']
                check(it.get('peek') is not False and early > (500 if game == 'bike' else 250) and at1 and max(at1) < (40 if game == 'bike' else 160), f'{game} {vw}: a new track starts with a look down the road, back at you by "1" (early {early}, at 1 {at1[:3]})')
            if vw == 1280:
                pg.wait_for_timeout(500)
                seen2 = watch(pg, game, False)
                check(seen2 and watch.intro['on'] and not watch.intro['names'], f'{game}: the same track again = bars but no name plate ({watch.intro})')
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
    # Snowy Slopes + Space Defender: the same film bars at the start (ski: + the hill's name on a new hill)
    for game, hook in [('ski', "__skiState().film"), ('space', "({ on: __spaceState().scene.startFilm })")]:
        pg = b.new_page(viewport={'width': 1280, 'height': 720})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto((ROOT / game / 'index.html').as_uri()); pg.wait_for_timeout(800)
        pg.evaluate("__game.play(__game.config.levels(__game)[0])")
        ons, names, off = False, set(), False
        for i in range(int(40 * cm.SLOW)):
            f = pg.evaluate(f"(() => {{ try {{ return {hook}; }} catch (e) {{ return {{}}; }} }})()") or {}
            if f.get('on'): ons = True
            if f.get('name'): names.add(f['name'])
            if ons and not f.get('on'): off = True; break
            pg.wait_for_timeout(100)
        check(ons and off, f'{game}: film bars at the start, gone once playing')
        if game == 'ski': check(len(names) == 1, f'ski: the hill name shows ({names})')
        check(not errs, f'{game}: no JavaScript errors {errs}')
        pg.close()
    b.close()

print('\n' + ('ALL PASSED' if not fails else f'{len(fails)} failed'))
sys.exit(1 if fails else 0)
