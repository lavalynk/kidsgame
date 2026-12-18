"""Automated test: Mini RC Racers - new cars + colors (Dec 17, Keith: "new cars or unlocks ... more colors, more abilities").

Run:  python3 tests/test_rc_cars.py
Checks:
  * My Car shows the 3 new cars (Fire Truck, Ladybug, Dragon) locked at first, with what wins them
  * tapping a locked car shows how to win it (+ how far you are) and Go! goes there
  * they unlock: a race win = Fire Truck, 2 Heart Battles = Ladybug, a Heart Battle win = Dragon (+ Neon Yellow paint)
  * Ladybug: one more heart in Heart Battle (little kids too)
  * Fire Truck: picks up a gift box from further away
  * Dragon: ROAR pushes a close car away (no heart lost, no boost for the dragon); rivals are never Ladybugs / Dragons
  * Bouncy Bunny (Coin Rush) keeps its speed off the edge; Turtle (Follow the Leader) spins out half as long
  * Paint: 14 free colors + 7 to win; a new color is saved
  * Wheels: 10 free tire colors + 3 to win (Gold = a race win, Rainbow = 3 Heart Battles, Glow = 10 laps); the race car wears them
  * The horn: a tap on the race (or H) honks; a computer car just ahead moves over (no speed for anyone),
    one honk every 1.6 s; in Heart Battle a close car swerves away
  * no JavaScript errors
Screenshots land in tests/out/ (rc-cars-*.png).
"""
import json, pathlib
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
URL = (ROOT / 'rc' / 'index.html').as_uri()
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

def open_rc(pg, age='big', data=None):
    pg.goto(URL)
    prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': age}]}
    pg.evaluate("([p, d]) => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); if (d) localStorage.setItem('kidsArcade.v1', d); }",
                [json.dumps(prof), json.dumps({'games': {'rc': {'data': data}}}) if data else None])
    pg.reload(); pg.wait_for_timeout(400)
    pg.wait_for_function("window.ArcadeMenus && ArcadeMenus.isOpen && ArcadeMenus.screen().startsWith('rc-') && ArcadeMenus.list().length > 0", timeout=8000 * cm.SLOW)

def battle(pg, arena='hb-yard'):
    pg.evaluate(f"__game.play({{ id: '{arena}' }})")
    pg.wait_for_function(f"typeof __rcStep === 'function' && __rcState().mode === 'battle' && __rcState().track === '{arena}' && __rcState().raceTime === 0", timeout=8000 * cm.SLOW)
    pg.evaluate('__rcStep(3.4)')

def car_tab(pg, tab):
    cm.wait_screen(pg, 'rc-main')
    cm.tap(pg, 'menu-car'); cm.wait_screen(pg, 'rc-car')
    if not cm.find(pg, 'tab-' + tab)['picked']: cm.tap(pg, 'tab-' + tab); pg.wait_for_timeout(500)

# everyone else far away, you in the middle, standing still
CLEAR = """() => { const [mx, my] = __rcBattle.mid, cs = __rcCars(), me = cs.find(c => c.isPlayer);
  me.x = mx; me.y = my; me.vx = me.vy = 0; me.a = 0; me.item = null; me.boost = 0;
  cs.forEach((c, i) => { if (c.isPlayer) return; c.x = mx - 900; c.y = my - 300 + i * 200; c.vx = c.vy = 0; c.ai && (c.ai.t = 99); }); }"""

with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.on('pageerror', lambda e: errors.append(str(e)))

    # ---- locked at first
    open_rc(pg)
    car_tab(pg, 'style')
    tiles = {i['attr']: i for i in cm.items(pg) if i['attr'].startswith('style-')}
    check(all(('style-' + k) in tiles and tiles['style-' + k]['locked'] for k in ['firetruck', 'ladybug', 'dragon']), 'My Car: Fire Truck, Ladybug and Dragon are there, locked')
    pg.screenshot(path=str(OUT / 'rc-cars-locked.png'))
    # ---- a locked car: "how to win it" screen, then Go! takes you there
    cm.tap_shown(pg, 'style-icecream'); cm.wait_screen(pg, 'rc-carwin')
    # (Dec 18: ArcadeMenus.texts() lists every word drawn, so right after the screen change the My Car words can still be
    # fading out while the new words are fading in; on a slow runner that read missed "Win 3 races" now and then.
    # Wait for the new words to be drawn, up to a few seconds, then check them.)
    try: pg.wait_for_function("ArcadeMenus.texts().some(t => t.text.includes('Win 3 races'))", timeout=5000)
    except Exception: pass
    words = ' '.join(t.get('text', '') for t in pg.evaluate('ArcadeMenus.texts()'))
    check('Win 3 races' in words and '0 / 3' in words, f'locked Ice Cream Van: shows "Win 3 races" + 0 / 3 ({words[:120]})')
    check(pg.evaluate("__game.save.data.style || ''") != 'icecream', 'tapping a locked car does not pick it')
    pg.screenshot(path=str(OUT / 'rc-cars-howto.png'))
    cm.tap(pg, 'go'); cm.wait_screen(pg, 'rc-tracks-free')
    check(True, 'Go! opens the race tracks')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(600)
    car_tab(pg, 'style')
    # "Try it!": one Free Drive in the locked car, then it is not yours
    cm.tap_shown(pg, 'style-icecream'); cm.wait_screen(pg, 'rc-carwin')
    cm.tap(pg, 'try')
    pg.wait_for_function("typeof __rcState === 'function' && __rcState().mode === 'drive'", timeout=8000 * cm.SLOW)
    pg.evaluate('__rcStep(3.4)')
    sty = pg.evaluate("__rcCars().find(c => c.isPlayer).style")
    check(sty == 'icecream', f'Try it!: a Free Drive in the Ice Cream Van ({sty})')
    pg.screenshot(path=str(OUT / 'rc-cars-try.png'))
    pg.evaluate("__game.config.mainMenu(__game)")                     # (back to the menus, no reload)
    car_tab(pg, 'style')
    check(cm.find(pg, 'style-classic')['picked'] and cm.find(pg, 'style-icecream')['locked'], 'after the test drive the Zoomer is still yours, the Ice Cream Van still locked')
    open_rc(pg); car_tab(pg, 'style')                                   # (a fresh page: the test drive is still running under the menu)
    cm.tap_shown(pg, 'style-bunny'); cm.wait_screen(pg, 'rc-carwin')
    cm.tap(pg, 'back'); cm.wait_screen(pg, 'rc-car')
    check(True, 'Back on the how-to screen goes back to My Car')
    cm.tap_shown(pg, 'style-bunny'); cm.wait_screen(pg, 'rc-carwin')
    cm.tap(pg, 'go'); cm.wait_screen(pg, 'rc-play-rush')
    check(True, 'the Bunny\'s Go! opens Coin Rush')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(600)
    car_tab(pg, 'style')
    cm.tap(pg, 'tab-paint'); pg.wait_for_timeout(500)
    paints = [i for i in cm.items(pg) if i['attr'].startswith('paint-') and i['attr'] != 'paint-own']
    free = [i for i in paints if not i['locked']]
    check(len(paints) == 22 and len(free) == 14, f'Paint: 22 colors (Dec 17: + Neon Orange from Paint Party), 14 free ({len(paints)}, {len(free)})')
    cm.tap_shown(pg, 'paint-teal'); pg.wait_for_timeout(500)
    check(pg.evaluate('__game.save.data.paint') == 'teal' and cm.find(pg, 'paint-teal')['picked'], 'Paint: teal saved and picked')
    pg.screenshot(path=str(OUT / 'rc-cars-paint.png'))

    # ---- unlocked
    open_rc(pg, data={'feats': {'wins': 1}, 'battles': 2, 'battleWins': 1, 'style': 'firetruck'})
    car_tab(pg, 'style')
    tiles = {i['attr']: i for i in cm.items(pg) if i['attr'].startswith('style-')}
    check(not any(tiles['style-' + k]['locked'] for k in ['firetruck', 'ladybug', 'dragon']), 'a race win + 2 battles + a battle win unlock all three')
    check(tiles['style-firetruck']['picked'], 'the Fire Truck is picked')
    cm.tap(pg, 'tab-paint'); pg.wait_for_timeout(500)
    check(not cm.find(pg, 'paint-neonyellow')['locked'], 'a Heart Battle win unlocks Neon Yellow')
    cm.tap(pg, 'tab-style'); pg.wait_for_timeout(500)
    pg.screenshot(path=str(OUT / 'rc-cars-unlocked.png'))

    # ---- Fire Truck: reach
    battle(pg)
    pg.evaluate(CLEAR)
    got = pg.evaluate("""() => { const me = __rcCars().find(c => c.isPlayer); const bx = __rcState().battle; return me.perk; }""")
    check(got == 'magnet', 'Fire Truck keeps its power in Heart Battle')
    far = pg.evaluate("""() => { const me = __rcCars().find(c => c.isPlayer);
      // put every gift box far away except one, 70 px in front (a normal car needs 34)
      const bs = __rcBattle.boxes ? __rcBattle.boxes() : null; return !!bs; }""")
    if far:
        pg.evaluate("""() => { const me = __rcCars().find(c => c.isPlayer), bs = __rcBattle.boxes();
          bs.forEach((b, i) => { b.x = me.x + 3000 + i * 80; b.y = me.y; b.t = 0; }); bs[0].x = me.x + 70; bs[0].y = me.y; bs[0].t = 0; }""")
        pg.evaluate('__rcStep(0.05)')
        check(pg.evaluate("__rcCars().find(c => c.isPlayer).item") is not None, 'Fire Truck: grabs a gift box 70 px away')

    # ---- Ladybug: hearts
    open_rc(pg, data={'battles': 2, 'style': 'ladybug'})
    battle(pg)
    hs = pg.evaluate("__rcState().battle.hearts")
    check(hs['You'] == 5 and all(v == 4 for k, v in hs.items() if k != 'You'), f'Ladybug: 5 hearts, rivals 4 ({hs})')
    styles = pg.evaluate("__rcCars().filter(c => !c.isPlayer).map(c => c.style)")
    check(not any(s in ('ladybug', 'dragon') for s in styles), f'rivals are never Ladybugs or Dragons ({styles})')
    open_rc(pg, age='little', data={'battles': 2, 'style': 'ladybug'})
    battle(pg)
    check(pg.evaluate("__rcState().battle.hearts.You") == 7, 'Ladybug, little kids: 7 hearts')

    # ---- Dragon: roar
    open_rc(pg, data={'battleWins': 1, 'style': 'dragon'})
    battle(pg)
    pg.evaluate(CLEAR)
    pg.evaluate("""() => { const [mx, my] = __rcBattle.mid, cs = __rcCars(), o = cs.find(c => !c.isPlayer), me = cs.find(c => c.isPlayer);
      o.x = mx + 150; o.y = my; o.vx = o.vy = 0; me.roarT = 0.01; }""")
    before = pg.evaluate("__rcState().battle.hearts")
    pg.evaluate('__rcStep(0.25)')
    r = pg.evaluate("""() => { const [mx, my] = __rcBattle.mid, cs = __rcCars(), o = cs.find(c => !c.isPlayer), me = cs.find(c => c.isPlayer);
      return { d: Math.hypot(o.x - me.x, o.y - me.y), roars: me.roars || 0, boost: me.boost, hearts: __rcState().battle.hearts }; }""")
    check(r['roars'] == 1 and r['d'] > 180, f'Dragon: ROAR pushes a close car away ({r["d"]:.0f} px)')
    check(r['boost'] == 0 and r['hearts'] == before, 'Dragon: no boost, no heart lost')
    pg.screenshot(path=str(OUT / 'rc-cars-roar.png'))
    pg.evaluate("""() => { const [mx, my] = __rcBattle.mid, cs = __rcCars(), o = cs.find(c => !c.isPlayer);
      o.x = mx + 150; o.y = my; o.vx = o.vy = 0; }""")
    pg.evaluate('__rcStep(1)')
    check(pg.evaluate("__rcCars().find(c => c.isPlayer).roars") == 1, 'Dragon: waits before the next ROAR')

    # ---- Bouncy Bunny + Turtle (won in Coin Rush / Follow the Leader)
    open_rc(pg)
    car_tab(pg, 'style')
    tiles = {i['attr']: i for i in cm.items(pg) if i['attr'].startswith('style-')}
    check(all(('style-' + k) in tiles and tiles['style-' + k]['locked'] for k in ['bunny', 'turtle']), 'My Car: Bouncy Bunny and Turtle are there, locked')
    open_rc(pg, data={'rushBest': {'t1': 5}, 'followBest': {'t1': 0.4}, 'style': 'bunny'})
    car_tab(pg, 'style')
    tiles = {i['attr']: i for i in cm.items(pg) if i['attr'].startswith('style-')}
    check(not tiles['style-bunny']['locked'] and not tiles['style-turtle']['locked'], 'a Coin Rush + a Follow the Leader unlock the Bunny and the Turtle')
    pg.screenshot(path=str(OUT / 'rc-cars-bunny.png'))
    pg.evaluate("__game.play({ id: 't1' })")
    pg.wait_for_function("typeof __rcStep === 'function' && __rcState().track === 't1'", timeout=8000 * cm.SLOW)
    plain, bun = pg.evaluate("[__rcWall('launch', 400), __rcWall('bounce', 400)]")
    check(bun > plain * 1.3, f'Bouncy Bunny: keeps its speed off the edge ({plain} vs {bun})')
    pg.evaluate('__rcStep(3.4)')   # (past the countdown: cars only turn once the race is on)
    sp = pg.evaluate("""() => { const out = {}; for (const perk of ['launch', 'shell']) { const me = __rcCars().find(c => c.isPlayer);
      me.perk = perk; me.spin = 1.0; __rcStep(0.55); out[perk] = me.spin; } return out; }""")
    check(sp['shell'] <= 0 < sp['launch'], f'Turtle: back out of a spin-out twice as fast ({sp})')

    # ---- Heart Patch + Shrink Ray (battle-only abilities, no boosts)
    open_rc(pg, data={})
    battle(pg)
    pg.evaluate(CLEAR)
    pg.evaluate("__rcBattle.hurt('You', 2)")
    h0 = pg.evaluate("__rcState().battle.hearts.You")
    pg.evaluate("__rcGive('patch'); __rcBattle.use()")
    check(pg.evaluate("__rcState().battle.hearts.You") == h0 + 1, f'Heart Patch: one heart back ({h0} -> {h0 + 1})')
    pg.evaluate("() => { const me = __rcCars().find(c => c.isPlayer); me.ghost = 0; }")
    pg.evaluate("__rcGive('tiny'); __rcBattle.use()")
    t = pg.evaluate("__rcCars().map(c => [c.isPlayer, c.tiny || 0])")
    check(all(v > 0 for p, v in t if not p) and all(v == 0 for p, v in t if p), f'Shrink Ray: every other car goes tiny ({t})')
    hb = pg.evaluate("__rcState().battle.hearts")
    pg.evaluate("""() => { const [mx, my] = __rcBattle.mid, cs = __rcCars(), o = cs.find(c => !c.isPlayer), me = cs.find(c => c.isPlayer);
      me.x = mx; me.y = my; me.a = 0; me.vx = 320; me.vy = 0; o.x = mx + 46; o.y = my; o.vx = o.vy = 0; o.ghost = 0; o.shield = 0;
      window.__tinyName = o.name; }""")
    pg.evaluate('__rcStep(0.2)')
    ha = pg.evaluate("__rcState().battle.hearts")
    nm = pg.evaluate("window.__tinyName")
    check(ha[nm] == hb[nm] - 1 and ha['You'] == hb['You'], f'Shrink Ray: a plain bump knocks a heart off a tiny car ({hb[nm]} -> {ha[nm]})')
    check(pg.evaluate("__rcCars().find(c => c.isPlayer).boost") == 0, 'Shrink Ray: no boost')
    pg.screenshot(path=str(OUT / 'rc-cars-tiny.png'))
    pg.evaluate('__rcStep(5)')
    check(all(v == 0 for v in pg.evaluate("__rcCars().map(c => c.tiny || 0)")), 'Shrink Ray: wears off')
    open_rc(pg, age='little', data={})
    battle(pg)
    pg.evaluate(CLEAR)
    pg.evaluate("() => { const o = __rcCars().find(c => !c.isPlayer); __rcBattle.useFor(o.name, 'tiny'); }")
    check(pg.evaluate("__rcCars().find(c => c.isPlayer).tiny || 0") == 0, 'Shrink Ray: little kids never get shrunk')

    # ---- the new cars in a race
    for st in ['firetruck', 'ladybug', 'dragon', 'bunny', 'turtle']:
        open_rc(pg, data={'feats': {'wins': 1}, 'battles': 2, 'battleWins': 1, 'rushBest': {'t1': 5}, 'followBest': {'t1': 0.4}, 'style': st})
        pg.evaluate("__game.play({ id: 't1' })")
        pg.wait_for_function("typeof __rcStep === 'function' && __rcState().track === 't1'", timeout=8000 * cm.SLOW)
        pg.evaluate('__rcStep(6)'); pg.wait_for_timeout(300)
        check(pg.evaluate('__rcState().style') == st, f'{st}: races')
    pg.screenshot(path=str(OUT / 'rc-cars-race.png'))

    # ---- wheels (Dec 17): a 4th tab
    open_rc(pg)
    car_tab(pg, 'wheels')
    wh = [i for i in cm.items(pg) if i['attr'].startswith('wheels-')]
    free = [i for i in wh if not i['locked']]
    check(len(wh) == 13 and len(free) == 10, f'Wheels: 13 colors, 10 free ({len(wh)}, {len(free)})')
    check(cm.find(pg, 'wheels-black')['picked'], 'Wheels: black to start')
    cm.tap_shown(pg, 'wheels-gold'); pg.wait_for_timeout(300)
    check(pg.evaluate('__game.save.data.wheels') in (None, 'black'), 'Wheels: a locked one can not be picked')
    cm.tap_shown(pg, 'wheels-yellow'); pg.wait_for_timeout(500)
    check(pg.evaluate('__game.save.data.wheels') == 'yellow' and cm.find(pg, 'wheels-yellow')['picked'], 'Wheels: yellow saved and picked')
    pg.screenshot(path=str(OUT / 'rc-cars-wheels.png'))
    open_rc(pg, data={'feats': {'wins': 1, 'laps': 10}, 'battles': 3, 'wheels': 'rainbow'})
    car_tab(pg, 'wheels')
    check(not any(cm.find(pg, 'wheels-' + k)['locked'] for k in ['gold', 'rainbow', 'glow']), 'Wheels: a race win, 3 Heart Battles and 10 laps unlock Gold, Rainbow and Glow')
    check(cm.find(pg, 'wheels-rainbow')['picked'], 'Wheels: Rainbow is worn')
    pg.screenshot(path=str(OUT / 'rc-cars-wheels-won.png'))
    pg.evaluate("__game.play({ id: 't1' })")
    pg.wait_for_function("typeof __rcStep === 'function' && __rcState().track === 't1'", timeout=8000 * cm.SLOW)
    pg.evaluate('__rcStep(4)'); pg.wait_for_timeout(300)
    check(pg.evaluate('__rcCars().find(c => c.isPlayer).wheels') == 'rainbow', 'Wheels: your race car wears Rainbow Wheels')
    check(pg.evaluate("__rcCars().filter(c => !c.isPlayer).every(c => !c.wheels || c.wheels === 'black')"), 'Wheels: the other racers keep black tires')
    pg.screenshot(path=str(OUT / 'rc-cars-wheels-race.png'))

    # ---- the horn (Dec 17): tap the race to honk, the car ahead moves over
    AHEAD = """() => { const cs = __rcCars(), me = cs.find(c => c.isPlayer), o = cs.find(c => !c.isPlayer);
      o.x = me.x + Math.cos(me.a) * 160; o.y = me.y + Math.sin(me.a) * 160; o.vx = me.vx; o.vy = me.vy; o.a = me.a;
      cs.forEach(c => { if (!c.isPlayer && c !== o) { c.x = me.x - Math.cos(me.a) * 900; c.y = me.y - Math.sin(me.a) * 900; } }); return o.name; }"""
    open_rc(pg)
    pg.evaluate("__game.play({ id: 't1' })")
    pg.wait_for_function("typeof __rcStep === 'function' && __rcState().track === 't1'", timeout=8000 * cm.SLOW)
    pg.evaluate('__rcStep(5)')
    name = pg.evaluate(AHEAD); pg.evaluate('__rcStep(0.02)')
    moved = pg.evaluate('__rcHorn.honk()')
    o = [a for a in pg.evaluate('__rcHorn.ai()') if a['name'] == name][0]
    check(moved >= 1 and o['makeWay'] > 0 and o['heard'] > 0, f'Horn: the car just ahead hears it and moves over ({moved})')
    check(pg.evaluate('__rcCars().find(c => c.isPlayer).boost || 0') == 0, 'Horn: no speed boost for you')
    lane0 = o['lane']
    pg.evaluate('__rcStep(1)')
    o2 = [a for a in pg.evaluate('__rcHorn.ai()') if a['name'] == name][0]
    check(abs(o2['lane'] - o['wayLane']) < abs(lane0 - o['wayLane']), f"Horn: it steers to the other side ({lane0:.2f} -> {o2['lane']:.2f}, wants {o['wayLane']})")
    pg.screenshot(path=str(OUT / 'rc-cars-horn.png'))
    # a real tap on the race picture honks; a 2nd tap right away does not (one honk every 1.6 s)
    pg.evaluate('__rcStep(2)'); n0 = pg.evaluate('__rcHorn.honks()')
    box = pg.evaluate("(() => { const r = document.querySelector('.ar-stage canvas').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.4]; })()")
    pg.mouse.click(box[0], box[1]); pg.wait_for_timeout(250)
    pg.mouse.click(box[0], box[1]); pg.wait_for_timeout(250)
    n1 = pg.evaluate('__rcHorn.honks()')
    check(n1 == n0 + 1, f'Horn: a tap honks, a 2nd tap right after waits ({n0} -> {n1})')
    # Heart Battle: a close car swerves away (and nobody gets a boost)
    open_rc(pg)
    battle(pg)
    pg.evaluate(CLEAR)
    pg.evaluate("() => { const cs = __rcCars(), me = cs.find(c => c.isPlayer), o = cs.find(c => !c.isPlayer); o.x = me.x + 150; o.y = me.y; }")
    pg.evaluate('__rcHorn.honk()')
    hb = pg.evaluate('__rcHorn.ai()')
    check(sum(1 for a in hb if a['flee'] > 0) == 1, 'Horn: in Heart Battle the close car swerves away, the far ones do not')
    pg.evaluate('__rcStep(0.5)')
    check(pg.evaluate('__rcCars().every(c => !c.boost)'), 'Horn: still no boosts in Heart Battle')

    check(not errors, 'no JavaScript errors' + (': ' + errors[0] if errors else ''))
    b.close()

print('\n' + ('ALL PASSED' if not fails else f'{len(fails)} FAILED'))
raise SystemExit(1 if fails else 0)
