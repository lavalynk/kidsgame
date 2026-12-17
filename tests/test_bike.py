"""Automated test: Turbo Bike (tricks, coins, computer riders, gentle crashes, little-kid help).

Run:  python3 tests/test_bike.py
A bot rides Sunny Start holding the gas, does tricks off the jumps (Up / Down in the air),
and checks the computer riders race too, coins get collected, and the results show a place.
Then a "little kid" rides with no tilting at all and never tumbles. Screenshots in tests/out/.
"""
import sys, json, pathlib
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu      # (Nov 21: Turbo Bike's menus are drawn with Phaser + Rex UI)
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

def start(pg, little=False):
    pg.goto((ROOT / 'bike' / 'index.html').as_uri())
    prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'little' if little else 'big'}]}
    pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps(prof))
    pg.reload(); pg.wait_for_timeout(500)
    cmenu.to_title(pg)
    cmenu.tap(pg, 'start'); cmenu.into_game(pg)
    pg.wait_for_function('typeof __bikeState === "function"')

with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={'width': 1280, 'height': 760})
    pg.on('pageerror', lambda e: errors.append(str(e)))
    start(pg)
    st = pg.evaluate('__bikeState()')
    check(len(st['ais']) == 3, f"3 computer riders ({len(st['ais'])})")
    check(st['coinCount'] > 15, f"coins on the track ({st['coinCount']})")
    pg.wait_for_function('__bikeState().countdown <= 0', timeout=6000)
    pg.keyboard.down('ArrowRight')
    tricks_tried, shot = 0, False
    for i in range(400):
        s = pg.evaluate('({ air: __bikeState().bike.air, fin: __bikeState().finished, x: __bikeState().bike.x })')
        if s['fin']: break
        if s['air'] and tricks_tried < 6:
            pg.keyboard.press('ArrowUp' if tricks_tried % 2 == 0 else 'ArrowDown'); tricks_tried += 1
            pg.wait_for_timeout(60)
            if not shot and pg.evaluate('!!__bikeState().bike.trick'):
                pg.screenshot(path=str(OUT / 'bike-trick.png')); shot = True
        pg.wait_for_timeout(50)
    pg.keyboard.up('ArrowRight')
    st = pg.evaluate('__bikeState()')
    check(st['finished'], 'the bot finishes the race')
    check(shot, 'a trick pose shows in the air')
    check(st['coins'] > 0, f"coins collected ({st['coins']})")
    check(st['stats'].get('tricks', 0) >= 1, f"tricks landed ({st['stats'].get('tricks', 0)})")
    check(max(a['x'] for a in st['ais']) > 1500, f"computer riders race along ({[a['x'] for a in st['ais']]})")
    cmenu.wait_screen(pg, 'results'); pg.wait_for_timeout(300)
    res = json.dumps(pg.evaluate('ArcadeMenus.current().rows'))
    check(any(p in res for p in ['1st', '2nd', '3rd', '4th']), 'results show your place')
    pg.screenshot(path=str(OUT / 'bike-results.png'))

    # Up on the way up a ramp = a trick at take-off (not a lane change), and it lands fine
    start(pg)
    pg.wait_for_function('__bikeState().countdown <= 0', timeout=6000)
    pg.keyboard.down('ArrowRight')
    pg.wait_for_function('__bikeState().bike.angle > 0.2 && !__bikeState().bike.air', timeout=15000, polling=10)
    lane = pg.evaluate('__bikeState().bike.lane')
    pg.keyboard.press('ArrowUp')
    pg.wait_for_function('!!__bikeState().bike.trick', timeout=3000, polling=10)
    check(pg.evaluate('__bikeState().bike.lane') == lane, 'Up on a ramp: saved for a trick at take-off, no lane change')
    pg.wait_for_function('!__bikeState().bike.air', timeout=4000, polling=10)
    st = pg.evaluate('__bikeState()')
    check(st['stats'].get('tricks', 0) == 1 and st['stats']['crashes'] == 0, f"that trick lands (tricks {st['stats'].get('tricks', 0)}, tumbles {st['stats']['crashes']})")
    pg.keyboard.up('ArrowRight')

    # mid-race picture (computer riders, coins, speed lines)
    start(pg)
    pg.wait_for_function('__bikeState().countdown <= 0', timeout=6000)
    pg.keyboard.down('ArrowRight'); pg.keyboard.down('Space'); pg.wait_for_timeout(2500)
    pg.screenshot(path=str(OUT / 'bike-race.png'))
    st = pg.evaluate('__bikeState()')
    pg.keyboard.up('Space'); pg.keyboard.up('ArrowRight')
    check(st['rushes'] > 0, f"flying along on Turbo: the kit's wind lines rush past ({st['rushes']} steps)")
    tr = pg.evaluate('__game.juice.info().trail'); check(tr > 0, f"and a motion trail streams from the back wheel ({tr} spots)")
    sxs = st['bike']['x'] - st['camX']
    check(st['bike']['v'] > 400 and 160 <= sxs < 270, f"at speed the camera looks ahead: the bike rides further left ({sxs:.0f} px from the left, was 300)")

    # little kid: the bike rides itself, lands flat and never overheats
    start(pg, little=True)
    pg.wait_for_function('__bikeState().countdown <= 0', timeout=6000)
    pg.keyboard.down('Space')
    for _ in range(300):
        if pg.evaluate('__bikeState().finished'): break
        pg.wait_for_timeout(60)
    pg.keyboard.up('Space')
    st = pg.evaluate('__bikeState()')
    check(st['finished'] and st['stats']['crashes'] == 0, f"little kid: finished with no tumbles ({st['stats']['crashes']})")
    check(not st['stats'].get('hot'), 'little kid: holding turbo the whole way never overheats')
    b.close()

check(not errors, f'no JavaScript errors {errors[:3]}')
print(f'\n{len(fails)} failed' if fails else '\nALL PASSED')
sys.exit(1 if fails else 0)
