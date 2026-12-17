"""Automated test: Hoop Heroes, the arcade extras (Dec 17, Keith: "the best arcade basketball shooter ever").

Run:  python3 tests/test_hoops_arcade.py
  * the announcer: a friendly voice calls out the first basket, "on fire", and a new best while you play
    (it goes through the how-to voice, arcade/voice.js, so ArcadeVoice.said hears it); never for the playtest robot
  * Around the World (challenge court c5): the hoop stands at 5 spots; 2 baskets (Easy: 1) move it to the next
    spot, all the way across = a lap (+10, "Around the world!") and back the other way; the court picker shows it
  * the Court star trophy + the Disco ball still only need the first four courts
  * no JavaScript errors; screenshots in tests/out/hoops-arcade-*.png
"""
import sys, pathlib, json
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

def fresh(pg, age='big'):
    pg.goto((ROOT / 'hoops' / 'index.html').as_uri())
    prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': age}]}
    pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps(prof))
    pg.reload(); pg.wait_for_function('window.__game && window.__hoopsScene', timeout=10000)

def play(pg, lid):
    pg.evaluate(f"document.activeElement && document.activeElement.blur(); __game.play(__hoopsScene.level('{lid}'))")
    pg.wait_for_function(f"typeof __hoopsState === 'function' && __hoopsState().level === '{lid}' && __hoopsState().ready", timeout=10000)

def basket(pg):
    """a perfect shot at where the hoop is now, then fast-forward until the next ball is in your hands"""
    made = pg.evaluate('__hoopsState().made')
    pg.evaluate('__hoopsAimNow()')
    for _ in range(40):
        pg.evaluate('__hoopsStep(0.2)')
        st = pg.evaluate('__hoopsState()')
        if st['ready'] and st['flying'] == 0 and st['made'] >= made: break
    return pg.evaluate('__hoopsState().made') > made

with sync_playwright() as pw:
    b = pw.chromium.launch(); pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.on('pageerror', lambda e: errors.append(str(e)))

    # ---- the announcer ----
    fresh(pg)
    play(pg, 'free')
    pg.evaluate('ArcadeVoice.said.length = 0')
    ok = [basket(pg) for _ in range(3)]
    said = pg.evaluate('__hoopsSaid()')
    heard = pg.evaluate('ArcadeVoice.said.slice()')
    check(all(ok), f'3 perfect shots go in ({ok})')
    check(said[:1] == ['Nice shot!'] and "You're on fire!" in said, f'the announcer calls the first basket and "on fire" ({said})')
    check('Nice shot!' in heard and "You're on fire!" in heard, f'... out loud, with the how-to voice ({heard})')
    check(len(said) <= 3, f'... and not after every basket ({len(said)} calls for 3 baskets)')
    pg.evaluate('__hoopsEnd()')
    cm.wait_screen(pg, 'results', 15000)
    best = pg.evaluate("JSON.parse(localStorage.getItem('kidsArcade.v1')).games.hoops.levels.free.score")
    play(pg, 'free')
    for _ in range(4):
        basket(pg)
        if pg.evaluate('__hoopsState().score') > best: break
    said = pg.evaluate('__hoopsSaid()')
    check('New best score!' in said, f'beating your best while you play: "New best score!" (best {best}, now {pg.evaluate("__hoopsState().score")}, {said})')
    # the playtest robot plays in silence
    pg.evaluate('__hoopsKid(true, 5)'); pg.evaluate('ArcadeVoice.said.length = 0')
    play(pg, 'free'); pg.evaluate('__hoopsKid(true, 5)')
    pg.evaluate('__hoopsStep(12)')
    check(pg.evaluate('__hoopsSaid().length') == 0 and pg.evaluate('__hoopsState().made') > 0, f"the playtest robot's baskets get no calls ({pg.evaluate('__hoopsSaid()')})")
    pg.evaluate('__hoopsKid(false)')

    # ---- Around the World ----
    fresh(pg)
    cm.to_title(pg)
    cm.tap(pg, 'levels'); cm.wait_screen(pg, 'levels'); pg.wait_for_timeout(400)
    if cm.find(pg, 'tab-1'): cm.tap(pg, 'tab-1'); pg.wait_for_timeout(500)
    attrs = [i['attr'] for i in cm.items(pg)]
    check('level-c5' in attrs, f'the Challenges tab has Around the World ({[a for a in attrs if a.startswith("level-c")]})')
    play(pg, 'c5')
    w = pg.evaluate('__hoopsCourt().world')
    check(w and w['spot'] == 0 and w['need'] == 2 and abs(w['x'] + 0.5) < 0.01, f'it starts at the left spot, 2 baskets a spot on Normal ({w})')
    for _ in range(2): basket(pg)
    pg.evaluate('__hoopsStep(1.5)')
    w = pg.evaluate('__hoopsCourt().world')
    check(w['spot'] == 1 and abs(w['x'] + 0.26) < 0.05, f'2 baskets: the hoop moves to the next spot ({w})')
    pg.screenshot(path=str(OUT / 'hoops-arcade-world.png'))
    s0 = pg.evaluate('__hoopsState().score')
    for i in range(8):
        basket(pg); pg.evaluate('__hoopsStep(1.0)')
        if pg.evaluate('__hoopsCourt().world.laps'): break
    w = pg.evaluate('__hoopsCourt().world'); st = pg.evaluate('__hoopsState()')
    check(w['laps'] == 1 and w['spot'] == 3, f'all the way across: a lap, and the hoop heads back ({w})')
    check(st['score'] - s0 >= 10 + 2 * (st['made'] - 2), f"a lap is worth +10 ({s0} -> {st['score']}, {st['made']} made)")
    check('Around the world!' in pg.evaluate('__hoopsSaid()'), f"the announcer: \"Around the world!\" ({pg.evaluate('__hoopsSaid()')})")
    check(not st['bonus'] and abs(pg.evaluate('__hoopsCourt().z') - 3.0) < 0.3, 'no 3-point bonus here (the hoop stays at its spot)')
    pg.evaluate('__hoopsEnd()')
    cm.wait_screen(pg, 'results', 15000); pg.wait_for_timeout(500)
    pg.screenshot(path=str(OUT / 'hoops-arcade-world-results.png'))
    rec = pg.evaluate("JSON.parse(localStorage.getItem('kidsArcade.v1')).games.hoops.levels.c5")
    check(rec and rec.get('score', 0) == st['score'], f'results: the score is saved ({rec})')

    # Easy (a little kid): 1 basket a spot
    fresh(pg, 'little')
    play(pg, 'c5')
    basket(pg); pg.evaluate('__hoopsStep(1.5)')
    w = pg.evaluate('__hoopsCourt().world')
    check(w['need'] == 1 and w['spot'] == 1, f'little kids: 1 basket moves the hoop ({w})')

    # the first four courts still earn the Disco ball (a new court doesn't take it away)
    fresh(pg)
    pg.evaluate("""() => { const d = JSON.parse(localStorage.getItem('kidsArcade.v1') || '{}'); d.games = d.games || {}; d.games.hoops = d.games.hoops || { levels: {} };
        d.games.hoops.levels = Object.assign(d.games.hoops.levels || {}, { c1: { done: true, stars: 1 }, c2: { done: true, stars: 1 }, c3: { done: true, stars: 1 }, c4: { done: true, stars: 1 } });
        localStorage.setItem('kidsArcade.v1', JSON.stringify(d)); }""")
    pg.reload(); pg.wait_for_function('window.__game && window.__hoopsScene', timeout=10000)
    play(pg, 'free')
    disco = pg.evaluate("__hoopsBallOpen('disco')")
    check(disco, f'a star on the first four courts still opens the Disco ball, Around the World or not ({disco})')
    b.close()

check(not errors, f'no JavaScript errors ({errors[:3]})')
print(f'\n{len(fails)} failed' if fails else '\nALL PASSED')
sys.exit(1 if fails or errors else 0)
