"""Automated test: Hoop Heroes, the arcade extras (Dec 17, Keith: "the best arcade basketball shooter ever").

Run:  python3 tests/test_hoops_arcade.py
  * the announcer: a friendly voice calls out the first basket, "on fire", and a new best while you play
    (it goes through the how-to voice, arcade/voice.js, so ArcadeVoice.said hears it); never for the playtest robot
  * Around the World (challenge court c5): the hoop stands at 5 spots; 2 baskets (Easy: 1) move it to the next
    spot, all the way across = a lap (+10, "Around the world!") and back the other way; the court picker shows it
  * Rack Attack (challenge court c6): racks of 5 balls, the 5th is a star ball worth 4; all 5 in = FULL RACK, +5;
    a miss spoils the rack; the scoreboard tab shows the rack (in = green)
  * Today's Shootout: one of the six courts each day (some days the hoop slides too), always open, first on the
    Courts tab; today's best is saved apart and starts again at 0 the next day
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
    check('level-c6' in attrs, f'the Challenges tab has Rack Attack ({[a for a in attrs if a.startswith("level-c")]})')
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
    pg.wait_for_timeout(800)
    check(pg.evaluate("__game.hasTrophy('lap')") and pg.evaluate("__hoopsBallOpen('globe')"), 'a lap: the Around the world trophy and the Globe ball')

    # Easy (a little kid): 1 basket a spot
    fresh(pg, 'little')
    play(pg, 'c5')
    basket(pg); pg.evaluate('__hoopsStep(1.5)')
    w = pg.evaluate('__hoopsCourt().world')
    check(w['need'] == 1 and w['spot'] == 1, f'little kids: 1 basket moves the hoop ({w})')

    # ---- Rack Attack ----
    fresh(pg)
    play(pg, 'c6')
    rk = pg.evaluate('__hoopsCourt().rack')
    check(rk and rk['marks'] == [0] * 5 and not rk['starNext'], f'a fresh rack of 5 ({rk})')
    s0 = pg.evaluate('__hoopsState().score')
    ok = [basket(pg) for _ in range(4)]
    rk = pg.evaluate('__hoopsCourt().rack')
    check(all(ok) and rk['starNext'] and rk['marks'] == [2, 2, 2, 2, 0], f'4 in: the 5th ball is the star ball ({ok}, {rk})')
    pg.screenshot(path=str(OUT / 'hoops-arcade-rack.png'))
    basket(pg)
    rk = pg.evaluate('__hoopsCourt().rack'); st = pg.evaluate('__hoopsState()'); said = pg.evaluate('__hoopsSaid()')
    check(rk['full'] == 1 and rk['stars'] == 1, f'all 5 in: a full rack ({rk})')
    check(st['score'] - s0 == 4 * 2 + 4 + 5, f'4 x 2 + the star ball 4 + the full rack 5 = 17 ({s0} -> {st["score"]})')
    check('Full rack!' in said, f'the announcer: "Full rack!" ({said})')
    check(rk['n'] == 1 and not rk['starNext'], f'then a new rack ({rk})')
    # rack 2: one miss spoils it (the star ball still counts 4)
    pg.evaluate('__hoopsShoot(0.15, 0)')
    pg.evaluate('__hoopsStep(3)')
    for _ in range(4): basket(pg)
    rk = pg.evaluate('__hoopsCourt().rack'); st2 = pg.evaluate('__hoopsState()')
    check(rk['full'] == 1 and rk['stars'] == 2, f'a miss in the rack: no full rack bonus ({rk})')
    check(st2['score'] - st['score'] == 3 * 2 + 4, f'3 x 2 + the star ball 4 = 10 ({st["score"]} -> {st2["score"]})')
    pg.evaluate('__hoopsEnd()')
    cm.wait_screen(pg, 'results', 15000); pg.wait_for_timeout(500)
    pg.screenshot(path=str(OUT / 'hoops-arcade-rack-results.png'))
    pg.wait_for_timeout(800)
    check(pg.evaluate("__game.hasTrophy('fullrack')") and pg.evaluate("__hoopsBallOpen('comet')"), 'a full rack: the Full rack trophy and the Star ball')
    check(not pg.evaluate("__hoopsBallOpen('sun')") and not pg.evaluate("__hoopsBallOpen('mint')"), 'the other new balls are still locked')

    # ---- Today's Shootout ----
    fresh(pg)
    days = [pg.evaluate(f'__hoopsDaily({i})') for i in range(12)]
    bases = {d['base'] for d in days}
    check(bases == {'c1', 'c2', 'c3', 'c4', 'c5', 'c6'}, f'12 days in a row use all six courts ({sorted(bases)})')
    check(any(d['slide'] for d in days) and not any(d['slide'] and d['court'] == 'world' for d in days), f"some days the hoop slides too (never on Around the World) ({[(d['base'], d['slide']) for d in days]})")
    check(len({d['day'] for d in days}) == 12, 'every day is a new day')
    d0 = pg.evaluate('__hoopsDaily(0)')
    check(d0 == pg.evaluate('__hoopsDaily(0)'), 'the same court all day')
    cm.to_title(pg)
    cm.tap(pg, 'levels'); cm.wait_screen(pg, 'levels'); pg.wait_for_timeout(400)
    if cm.find(pg, 'tab-1'): cm.tap(pg, 'tab-1'); pg.wait_for_timeout(500)
    its = cm.items(pg); attrs = [i['attr'] for i in its]
    court_attrs = [a for a in attrs if a.startswith('level-')]
    dl = next((i for i in its if i['attr'] == 'level-daily'), None)
    check(court_attrs[:1] == ['level-daily'] and dl and not dl.get('locked'), f"Today's Shootout comes first on the Courts tab and is open ({court_attrs})")
    c1 = next((i for i in its if i['attr'] == 'level-c1'), None)
    check(c1 and not c1.get('locked'), 'Golden Balls is still open on a fresh save')
    play(pg, 'daily')
    st = pg.evaluate('__hoopsCourt()')
    check(st['court'] == d0['court'], f"today's court is really played ({st['court']} vs {d0['court']})")
    for _ in range(3): basket(pg)
    sc = pg.evaluate('__hoopsState().score')
    pg.evaluate('__hoopsEnd()')
    cm.wait_screen(pg, 'results', 15000); pg.wait_for_timeout(400)
    pg.screenshot(path=str(OUT / 'hoops-arcade-daily-results.png'))
    dd = pg.evaluate('__hoopsDaily()')
    check(sc > 0 and dd['best'] == sc and dd['saved']['days'] == 1, f"today's best is saved ({sc}, {dd})")
    d1 = pg.evaluate('__hoopsDaily(1)')
    check(d1['best'] == 0 and d1['day'] != dd['day'], f'the next day starts again at 0 ({d1})')
    play(pg, 'daily'); basket(pg)
    pg.evaluate('__hoopsEnd()'); cm.wait_screen(pg, 'results', 15000)
    d1 = pg.evaluate('__hoopsDaily()')
    check(d1['saved']['days'] == 2 and d1['best'] > 0, f'a second day played ({d1})')
    check(not pg.evaluate("__game.hasTrophy('daily3')"), 'no "every day" trophy after 2 days')
    pg.evaluate('__hoopsDaily(2)')
    play(pg, 'daily'); basket(pg)
    pg.evaluate('__hoopsEnd()'); cm.wait_screen(pg, 'results', 15000); pg.wait_for_timeout(800)
    check(pg.evaluate("__game.hasTrophy('daily3')") and pg.evaluate("__hoopsBallOpen('sun')"), 'a third day: the Every day a hoop trophy and the Sunshine ball')
    pg.evaluate('__hoopsDaily(0)')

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
