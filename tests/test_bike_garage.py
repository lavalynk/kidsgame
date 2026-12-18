"""Automated test: Turbo Bike's Garage (Keith, Dec 17: new bikes, unlocks, abilities).

Run:  python3 tests/test_bike_garage.py
The Garage (the round Bikes button on the title) shows all 9 bikes painted for real. The 5 new ones are bought with track coins
and each has one power: Bunny Hopper jumps higher, Coin Magnet pulls coins in from every lane, Mud Monster keeps its
speed in mud, Rocket has a stronger turbo, Rainbow Star has hop + magnet + mud. Checks buying, not enough coins,
the bike staying yours after a reload, each power really working on the track, and no page errors.
Screenshots: tests/out/bike-garage-*.png
"""
import sys, json, pathlib
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

def fresh(pg, data=None):
    pg.goto((ROOT / 'bike' / 'index.html').as_uri())
    prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}]}
    save = {'games': {'bike': {'levels': {}, 'best': 0, 'unlocked': [], 'data': data or {}, 'achievements': []}}}
    pg.evaluate("([p, s]) => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); localStorage.setItem('kidsArcade.v1', s); }",
                [json.dumps(prof), json.dumps(save)])
    pg.reload(); pg.wait_for_timeout(500)
    cmenu.to_title(pg)

def saved(pg):
    return pg.evaluate("JSON.parse(localStorage.getItem('kidsArcade.v1')).games.bike")

def garage(pg):
    cmenu.tap(pg, 'garage'); cmenu.wait_screen(pg, 'garage')   # the round Bikes button on the title

def tap(pg, attr):
    assert pg.evaluate('a => ArcadeMenus.tap(a)', attr), f'no {attr} in the garage'
    pg.wait_for_timeout(200); cmenu.wait_screen(pg, 'garage')

def tile(pg, attr):
    return next((i for i in pg.evaluate('ArcadeMenus.list()') if i['attr'] == attr), None)

def race(pg, tid='t1'):
    """into the game, then a given track, ready to go"""
    cmenu.tap(pg, 'start'); cmenu.into_game(pg)
    pg.wait_for_function('typeof __bikeState === "function"')
    pg.evaluate(f"document.activeElement && document.activeElement.blur(); __game.play(__bikeTrack('{tid}'))")
    pg.wait_for_function(f"__bikeState().level === '{tid}' && __game.state === 'play'")
    pg.wait_for_function('__bikeState().countdown <= 0', timeout=8000 * cmenu.SLOW)

def robot_ride(pg, seconds=40):
    """the playtest robot rides the whole track; the highest the bike flew, coins, coins pulled in, top speed"""
    return pg.evaluate("""(sec) => {
      const S = __bikeState; __bikeKid(true, 5); let hi = 0, vmax = 0;
      for (let i = 0; i < sec * 120 && !S().finished; i++) { __bikeStep(1 / 120); const b = S().bike; if (b.air && !b.bounce && !b.loop) hi = Math.max(hi, b.h); vmax = Math.max(vmax, b.v); }
      const st = S(); __bikeKid(false);
      return { hi, vmax, coins: st.coins, pulled: st.stats.pulled || 0, hops: st.stats.hops || 0, fin: st.finished, crashes: st.stats.crashes, ride: st.ride, said: st.stats.powerSaid || '' };
    }""", seconds)

def ride_with(pg, bike, tid='t1'):
    fresh(pg, {'wallet': 0, 'bike': bike, 'owned': ['bike:' + bike] if bike != 'red' else []})
    race(pg, tid)
    return robot_ride(pg)

with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={'width': 1280, 'height': 760})
    pg.on('pageerror', lambda e: errors.append(str(e)))

    # ---- the Garage: every bike, buying, not enough coins, saved ----
    fresh(pg, {'wallet': 120})
    garage(pg)
    attrs = [i['attr'] for i in pg.evaluate('ArcadeMenus.list()')]
    check(all(f'bike-{k}' in attrs for k in ['red', 'blue', 'green', 'gold', 'bunny', 'magnet', 'monster', 'rocket', 'rainbow']), f'all 9 bikes in the Garage ({attrs})')
    check('back' in attrs and 'shop' in attrs, 'Back and Shop buttons')
    pg.screenshot(path=str(OUT / 'bike-garage.png'))
    pg.wait_for_function('window.ArcadeVoice && ArcadeVoice.said', timeout=8000)
    tap(pg, 'bike-bunny')
    d = saved(pg)['data']
    check('bike:bunny' in d.get('owned', []) and d.get('wallet') == 80 and d.get('bike') == 'bunny', f"bought Bunny Hopper for 40 and rides it (wallet {d.get('wallet')}, bike {d.get('bike')})")
    check('newbike' in saved(pg)['achievements'], 'trophy: New wheels')
    tap(pg, 'bike-rainbow')                                  # 200 coins: not enough
    d = saved(pg)['data']
    check('bike:rainbow' not in d.get('owned', []) and d.get('wallet') == 80 and d.get('bike') == 'bunny', 'not enough coins: Rainbow Star stays in the shop')
    tap(pg, 'bike-blue')                                     # a locked play-to-open bike: nothing happens
    check(saved(pg)['data'].get('bike') == 'bunny', 'a locked bike can\'t be picked')
    tap(pg, 'bike-red'); check(saved(pg)['data'].get('bike') == 'red', 'tap a bike you have = ride it')
    # (Dec 18) a tap says the bike's name and its power, or what it still needs (the voice reads it out)
    heard = pg.evaluate('ArcadeVoice.said.slice()')
    check('Bunny Hopper. Big jumps!' in heard, f'buying Bunny Hopper says "Big jumps!" ({heard})')
    check('Rainbow Star. You need 200 coins.' in heard, 'too few coins: it says how many it costs')
    check('Blue Breeze. Finish Dusty Hills.' in heard, 'a locked bike says what opens it')
    check('Red Rocket. Good at everything!' in heard, 'picking Red Rocket says what it is good at')
    tap(pg, 'bike-bunny')
    check(saved(pg)['data'].get('wallet') == 80, 'a bike you own is never bought twice')
    pg.reload(); pg.wait_for_timeout(500); cmenu.to_title(pg); garage(pg)
    t = tile(pg, 'bike-bunny')
    check(t is not None and saved(pg)['data'].get('bike') == 'bunny', 'after a reload Bunny Hopper is still yours and picked')
    cmenu.tap(pg, 'shop'); cmenu.wait_screen(pg, 'shop'); check(True, 'Garage -> Shop')

    # the Unlocks page's bike row has the new bikes too, and can buy one
    fresh(pg, {'wallet': 70})
    cmenu.open_box(pg, 'unlocks'); cmenu.tap(pg, 'unlocks'); cmenu.wait_screen(pg, 'unlocks')
    cmenu.tap_shown(pg, 'bike-magnet')
    check( 'bike:magnet' in saved(pg)['data'].get('owned', []), 'Coin Magnet bought from Prizes -> Unlocks')

    # phone sizes: the Garage fits and every bike tile can be reached
    for (w, h, tag) in [(390, 844, 'phone-up'), (844, 390, 'phone-side')]:
        pg.set_viewport_size({'width': w, 'height': h})
        fresh(pg, {'wallet': 500}); garage(pg)
        n = len([i for i in pg.evaluate('ArcadeMenus.list()') if i['attr'].startswith('bike-')])
        check(n == 9, f'{tag}: 9 bike tiles ({n})')
        pg.screenshot(path=str(OUT / f'bike-garage-{tag}.png'))
    pg.set_viewport_size({'width': 1280, 'height': 760})

    # ---- the powers, on the track (the playtest robot rides Sunny Start) ----
    red = ride_with(pg, 'red')
    check(red['fin'] and red['pulled'] == 0 and red['hops'] == 0, f"Red Rocket: no powers (pulled {red['pulled']}, hops {red['hops']})")
    bun = ride_with(pg, 'bunny')
    check(bun['ride']['power'] == 'hop' and bun['hops'] >= 2, f"Bunny Hopper hops off the ramps ({bun['hops']})")
    check(bun['said'] == 'Big jumps!' and red['said'] == '', f"a Garage bike says its power at GO ({bun['said']!r}, red {red['said']!r})")
    check(bun['hi'] > red['hi'] * 1.15, f"Bunny Hopper flies higher ({bun['hi']:.0f} vs {red['hi']:.0f})")
    check(bun['fin'] and bun['crashes'] == 0, f"Bunny Hopper still lands fine (tumbles {bun['crashes']})")
    mag = ride_with(pg, 'magnet')
    check(mag['pulled'] >= 8, f"Coin Magnet pulls coins in ({mag['pulled']})")
    check(mag['coins'] > red['coins'], f"Coin Magnet gets more coins ({mag['coins']} vs {red['coins']})")
    rk = ride_with(pg, 'rocket')
    check(rk['ride']['power'] == 'rocket', 'Rocket bike')
    rb = ride_with(pg, 'rainbow')
    check(rb['hops'] >= 2 and rb['pulled'] >= 8 and rb['ride']['mud'] == 1, f"Rainbow Star: hop + magnet + mud ({rb['hops']}, {rb['pulled']}, {rb['ride']['mud']})")

    # Rocket: a stronger turbo (held turbo on the flat start)
    def turbo_top(bike):
        fresh(pg, {'wallet': 0, 'bike': bike, 'owned': ['bike:' + bike] if bike != 'red' else []}); race(pg)
        return pg.evaluate("""() => { const S = __bikeState, inp = __game.input; let v = 0;
          for (let i = 0; i < 220; i++) { inp.down = (...ks) => ks.includes('ArrowRight') || ks.includes('Space'); __bikeStep(1 / 120); v = Math.max(v, S().bike.v); }
          return v; }""")
    vr, vk = turbo_top('red'), turbo_top('rocket')
    check(vk > vr * 1.08, f"Rocket's turbo is faster ({vk:.0f} vs {vr:.0f})")

    # Mud Monster: full speed through mud (the bike is put in a mud lane on Sunny Start)
    def mud_speed(bike):
        fresh(pg, {'wallet': 0, 'bike': bike, 'owned': ['bike:' + bike] if bike != 'red' else []}); race(pg)
        return pg.evaluate("""() => { const S = __bikeState, inp = __game.input, [lane, x0, x1] = S().mud.patches[0];
          inp.down = (...ks) => ks.includes('ArrowRight'); const b = S().bike; let v = 0, n = 0;
          b.x = x0 - 160; b.lane = b.laneF = lane; b.v = 420; b.air = false; b.h = 0; b.crash = 0;
          for (let i = 0; i < 4000 && b.x < x1; i++) { b.lane = lane; b.laneF = lane; __bikeStep(1 / 120); if (b.x > x0 + 120 && b.x < x1 && !b.air) { v += b.v; n++; } }
          return n ? v / n : 0; }""")
    mr, mm = mud_speed('red'), mud_speed('monster')
    check(mm > mr * 1.4, f"Mud Monster keeps its speed in mud ({mm:.0f} vs {mr:.0f})")

    # a picture of each new bike mid-race
    for bk in ['bunny', 'magnet', 'monster', 'rocket', 'rainbow']:
        fresh(pg, {'bike': bk, 'owned': ['bike:' + bk]}); race(pg)
        pg.keyboard.down('ArrowRight'); pg.keyboard.down('Space'); pg.wait_for_timeout(1400)
        pg.screenshot(path=str(OUT / f'bike-garage-ride-{bk}.png'))
        pg.keyboard.up('Space'); pg.keyboard.up('ArrowRight')
    b.close()

check(not errors, f'no page errors {errors[:3]}')
print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
sys.exit(1 if fails else 0)
