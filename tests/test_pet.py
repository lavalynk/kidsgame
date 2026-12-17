"""Automated test: the pet in My House (Dec 8, 20-point plan #11).

Run:  python3 tests/test_pet.py
Taps the canvas menus for real (tests/cmenu.py) and drives the clock with localStorage kidsArcade.testDay.
Checks:
  * no pet yet: the house's `pet` tile opens the picker (screen house-pick: 6 pets pet-<kind>, 4 colors col-<n>)
  * picking one: it's saved (kind + color), lives in every room (layer 'buddy') and runs in to say hello
  * same day again: no second hello; the next day: hello again, days together goes up, today's hearts start empty
  * in the room: a tap = a pat (hearts), a drag carries it somewhere else
  * the pet's screen (house-pet): food flies into the bowl and gets eaten, the ball is thrown + fetched,
    rubbing the pet = pats; all 3 hearts = a happy day = +1 house coin, only once a day
  * a toy won in Claw Catch shows up as a toy to play with
  * picking another pet keeps the days together; nothing ever goes down
  * desktop + phone upright; no JavaScript errors
Screenshots land in tests/out/.
"""
import sys, pathlib, json
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from cmenu import wait_screen, find, tap, items, SLOW
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
HOUSE = (ROOT / 'house' / 'index.html').as_uri()
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)
P = lambda pg: pg.evaluate('__housePet()')
attrs = lambda pg: [i['attr'] for i in items(pg)]

def open_house(pg, day):
    pg.goto(HOUSE)
    pg.evaluate(f"localStorage.setItem('kidsArcade.testDay', '{day}')")
    pg.reload()
    pg.wait_for_function("window.__houseState && __houseState().screen === 'house' && __houseState().loaded && ArcadeMenus.list().length > 0", timeout=8000 * SLOW)
    pg.wait_for_timeout(700)

def stage_click(pg, x, y, touch=False):
    """Click (or on a phone: tap with a finger) the pet's stage at canvas pixels x, y."""
    st = find(pg, 'stage'); k = st['w'] / 1280
    (pg.touchscreen.tap if touch else pg.mouse.click)(st['x'] + x * k, st['y'] + y * k)

def room_point(pg, x, y):
    r = find(pg, 'room'); k = r['w'] / 800
    return r['x'] + x * k, r['y'] + y * k

with sync_playwright() as pw:
    b = pw.chromium.launch()
    for name, vp in [('desktop', {'width': 1280, 'height': 800}), ('phone', {'width': 412, 'height': 860})]:
        ctx = b.new_context(viewport=vp, has_touch=name == 'phone')
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: errors.append(name + ': ' + str(e)))
        pg.on('console', lambda m: m.type == 'error' and errors.append(name + ': ' + m.text))
        print(f'--- {name} ---')
        open_house(pg, '2026-12-08')
        check('pet' in attrs(pg) and P(pg)['pet'] is None, 'no pet yet: a pet tile on the house screen')
        check(P(pg)['hellos'] == 0, 'no pet: nobody says hello')

        # ---- the picker ----
        tap(pg, 'pet'); wait_screen(pg, 'house-pick')
        a = attrs(pg)
        check(all(f'pet-{k}' in a for k in ['puppy', 'kitty', 'bunny', 'piggy', 'turtle', 'duck']), 'the picker shows 6 pets')
        check(all(f'col-{i}' in a for i in range(4)), '4 colors to pick')
        tap(pg, 'pet-bunny'); pg.wait_for_timeout(400); tap(pg, 'col-2'); pg.wait_for_timeout(400)
        pg.screenshot(path=str(OUT / f'pet_picker_{name}.png'))
        tap(pg, 'ok'); wait_screen(pg, 'house'); pg.wait_for_timeout(300)
        s = P(pg)
        col = pg.evaluate("HousePet.petById('bunny').colors[2]")
        check(s['pet'] and s['pet']['kind'] == 'bunny' and s['pet']['color'] == col, 'the bunny in color 3 is saved')
        check(s['hellos'] == 1 and s['room'] and s['room']['act'] in ('run', 'hop', 'happy'), 'it runs in to say hello')
        check('buddy' in pg.evaluate('__houseState().layers'), 'the pet is a layer in the room')
        pg.wait_for_timeout(2600)
        pg.screenshot(path=str(OUT / f'pet_room_{name}.png'))
        for rm in ['garden', 'garage', 'art', 'bedroom']:
            tap(pg, 'room-' + rm); pg.wait_for_timeout(350)
            check('buddy' in pg.evaluate('__houseState().layers'), f'the pet is in the {rm} too')
        pg.wait_for_timeout(1500)

        # ---- in the room: a tap = a pat, a drag = carry it ----
        r = P(pg)['room']
        pats0 = P(pg)['today']['pats']
        pg.mouse.click(*room_point(pg, r['x'], r['foot'] - 50)); pg.wait_for_timeout(300)
        check(P(pg)['today']['pats'] == pats0 + 1, 'tapping the pet in the room pats it')
        check(pg.evaluate('__houseState().bits') > 0, 'hearts float up')
        pg.wait_for_timeout(1300)
        r = P(pg)['room']
        x0 = r['x']; to = 200 if x0 > 400 else 620
        sx, sy = room_point(pg, x0, r['foot'] - 50)
        ex, ey = room_point(pg, to, r['foot'] - 50)
        pg.mouse.move(sx, sy); pg.mouse.down()
        for i in range(1, 11): pg.mouse.move(sx + (ex - sx) * i / 10, sy + (ey - sy) * i / 10); pg.wait_for_timeout(20)
        pg.mouse.up(); pg.wait_for_timeout(200)
        check(abs(P(pg)['room']['x'] - to) < 40, f'dragging carries the pet ({x0:.0f} -> {P(pg)["room"]["x"]:.0f})')

        # ---- same day: no new hello; next day: hello again ----
        open_house(pg, '2026-12-08')
        check(P(pg)['hellos'] == 0 and P(pg)['pet']['days'] == 1, 'same day again: no second hello')
        # (a Claw Catch toy for later)
        pg.evaluate("""() => { const d = Arcade.store.load(); d.games = d.games || {}; d.games.claw = d.games.claw || { data: {} };
            d.games.claw.data = d.games.claw.data || {}; d.games.claw.data.got = { [ClawPrizes.LIST[0].id]: 1 }; Arcade.store.save(); }""")
        open_house(pg, '2026-12-09')
        s = P(pg)
        check(s['hellos'] == 1 and s['pet']['days'] == 2, 'the next day it says hello again (days together = 2)')
        check(s['today']['pats'] == 0 and s['today']['fed'] == 0, "a new day: today's hearts start empty")
        check(s['pet']['pats'] >= 1, 'nothing goes down: the pats so far are still counted')
        bonus0, coins0 = s['bonus'], s['coins']

        # ---- the pet's screen ----
        pg.wait_for_timeout(2500)
        tap(pg, 'pet'); wait_screen(pg, 'house-pet')
        a = attrs(pg)
        foods = pg.evaluate("HousePet.petById('bunny').foods")
        check(all('food-' + f in a for f in foods), f'3 foods: {foods}')
        prize = pg.evaluate('ClawPrizes.LIST[0].id')
        check('toy-ball' in a and 'toy-' + prize in a, 'the ball + the toy won in Claw Catch')
        pg.screenshot(path=str(OUT / f'pet_screen_{name}.png'))
        tap(pg, 'food-' + foods[0]); pg.wait_for_timeout(250)
        check(P(pg)['stage']['food'] is not None, 'the food flies into the bowl')
        pg.wait_for_function("__housePet().stage.food && __housePet().stage.food.inBowl", timeout=10000 * SLOW)
        pg.wait_for_function("__housePet().stage.act === 'eat'", timeout=10000 * SLOW)
        pg.wait_for_timeout(600)
        pg.screenshot(path=str(OUT / f'pet_eating_{name}.png'))
        pg.wait_for_function("__housePet().today.fed === 1", timeout=10000 * SLOW)
        check(True, 'it eats it: fed')
        pg.wait_for_function("__housePet().stage.act === 'idle' || __housePet().stage.act === 'sit'", timeout=12000 * SLOW)
        # play with the claw toy
        tap(pg, 'toy-' + prize); pg.wait_for_timeout(300)
        check(P(pg)['stage']['toy'] and P(pg)['stage']['toy']['id'] == prize, 'the toy is thrown in')
        pg.wait_for_function("__housePet().stage.carrying", timeout=8000 * SLOW)
        pg.screenshot(path=str(OUT / f'pet_fetch_{name}.png'))
        check(True, 'the pet catches it and carries it')
        pg.wait_for_function("__housePet().today.play === 1", timeout=8000 * SLOW)
        check(True, 'it brings it back: played')
        check(P(pg)['bonus'] == bonus0, 'no coin yet (2 hearts of 3)')
        pg.wait_for_timeout(1200)
        # rub the pet = pats
        s = P(pg)['stage']; st = find(pg, 'stage'); k = st['w'] / 1280
        px, py = st['x'] + s['petAt'][0] * k, st['y'] + s['petAt'][1] * k
        if name == 'phone':          # (a phone: real finger taps, 3 pats)
            for i in range(3): pg.touchscreen.tap(px + (i - 1) * 20, py); pg.wait_for_timeout(250)
        else:                        # (a computer: rub it with the mouse)
            pg.mouse.move(px - 40, py); pg.mouse.down()
            for i in range(24): pg.mouse.move(px + (40 if i % 2 else -40), py + (i % 3) * 6); pg.wait_for_timeout(25)
            pg.mouse.up()
        pg.wait_for_timeout(500)
        s = P(pg)
        check(s['today']['pats'] >= 3, f'rubbing the pet = pats ({s["today"]["pats"]})')
        check(s['today']['happy'] and s['bonus'] == bonus0 + 1 and s['coins'] == coins0 + 1, 'all 3 hearts: a happy day, +1 house coin')
        pg.wait_for_timeout(900)
        pg.screenshot(path=str(OUT / f'pet_happy_{name}.png'))
        # more of everything: still only one coin today
        pg.wait_for_function("__housePet().stage.act === 'idle' || __housePet().stage.act === 'sit'", timeout=12000 * SLOW)
        tap(pg, 'food-' + foods[2]); pg.wait_for_function("__housePet().today.fed === 2", timeout=8000 * SLOW)
        check(P(pg)['bonus'] == bonus0 + 1, 'only one happy-day coin a day')
        # tap the floor: it trots there
        pg.wait_for_function("__housePet().stage.act === 'idle' || __housePet().stage.act === 'sit'", timeout=12000 * SLOW)
        x = P(pg)['stage']['x']; tx = 300 if x > 420 else 540
        stage_click(pg, tx * 2, 345 * 2, name == 'phone')
        # (Dec 17: wait for it to get there instead of a fixed 2.5 s: on GitHub's slow test machines the big desktop
        #  stage draws few pictures a second, and the pet's clock runs slower than the real one, so it was still on its way)
        try: pg.wait_for_function(f"Math.abs(__housePet().stage.x - {tx}) < 20", timeout=4000 * SLOW); arrived = True
        except Exception: arrived = False
        check(arrived, f"tapping the floor: the pet trots there ({P(pg)['stage']['x']:.0f} -> {tx})")

        # ---- another pet keeps the days ----
        tap(pg, 'swap'); wait_screen(pg, 'house-pick')
        tap(pg, 'pet-turtle'); pg.wait_for_timeout(300); tap(pg, 'ok'); wait_screen(pg, 'house-pet')
        s = P(pg)
        check(s['pet']['kind'] == 'turtle' and s['pet']['days'] == 2 and s['pet']['snacks'] == 2, 'a new pet keeps the days together + snacks')
        tap(pg, 'back'); wait_screen(pg, 'house')
        ctx.close()
    b.close()

print('JS errors:', errors or 'none')
if errors: fails.append('JavaScript errors')
print('FAILED: ' + ', '.join(fails) if fails else 'ALL PASSED')
sys.exit(1 if fails else 0)
