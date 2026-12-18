"""Automated test: Potion Quest (the walk-along adventure).

Run:  python3 tests/test_quest.py
Checks:
  * title = a picture; 15 places in the picker (only the Meadow open); "Pick your hero" shows 3 heroes
  * tapping a hero card picks it; touching the ground walks the hero there; Space bonks; a jar gives a potion
  * the magic button uses every potion for one spell (more potions = a bigger spell) and hits the baddies
  * the game's own bot wins the Meadow with the Knight, the Woods with the Ranger and the Castle (with the
    Blob King) with the Wizard: so every hero and every baddie really works
  * Frosty Peak (Nov 22): a snowman's snowball shows its lane first, then rolls; it bumps a hero who stands in it,
    a bonk breaks it; the Frosty King loses a snowball every third (3 -> 2 -> 1); the bot beats him with the Knight
  * pressing Next after a win keeps the same hero and the potions
  * out of hearts = "Nice try!", and "Again" starts at the SAME wave (not the beginning)
  * a little kid gets more hearts and bonks without pressing anything
  * phone held sideways: the game fits, with Left / Right / Up / Down + Jump, Attack and Magic buttons; no JavaScript errors
  * Nov 20: the game runs on Phaser 3 (the hero, the baddies and the pickups are Phaser bodies), the menus are drawn by Phaser
  * Dec 16 (the brawler moves): the arrows walk 4 ways + diagonally, C jumps (a snowball rolls by underneath), jump + attack =
    the flying kick, landing on a head = boing, 3 taps = a combo whose last swing sends a baddie flying into the others
  * Dec 17: the Ranger shoots arrows at baddies far away and swings a sword at close ones; holding Attack and letting go =
    a power shot (Knight star wave, Ranger power arrow, Wizard big comet); the spells: Knight star shield, Ranger quick
    feet, Wizard ice, MEGA magic brings a friend (lion / owl / dragon) who bonks baddies
Screenshots land in tests/out/ (quest-*.png).
"""
import sys, json, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm                      # (the menus are drawn by Phaser + Rex UI since Nov 20)
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
URL = (ROOT / 'quest' / 'index.html').as_uri()
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)
ST = lambda pg: pg.evaluate('__questState()')

def fresh(pg, little=False):
    pg.goto(URL)
    prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'little' if little else 'big'}]}
    pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps(prof))
    pg.reload(); pg.wait_for_timeout(500)
def play(pg, sid):
    pg.evaluate(f'document.activeElement && document.activeElement.blur(); __game.play({{ id: "{sid}" }})'); pg.wait_for_timeout(2400)
def view(pg):
    """Turn game coordinates (960 x 540) into page coordinates."""
    b = pg.locator('canvas').first.bounding_box()
    return lambda x, y: (b['x'] + x * b['width'] / 960, b['y'] + y * b['height'] / 540)
def bot_stage(pg, sid, hero, tries=3):
    """The bot plays a stage (3x speed). If it runs out of hearts it carries on from that wave. Returns (state, tries used)."""
    pg.evaluate(f'document.activeElement && document.activeElement.blur(); __game.play({{ id: "{sid}", fresh: true }})'); pg.wait_for_timeout(2400)   # (fresh = pick a hero again)
    pg.evaluate(f'__questPick({hero})')
    for n in range(1, tries + 1):
        pg.evaluate('__questBot(true, 3)')
        pg.wait_for_function('__questState().won || __questState().lost', timeout=150000)
        st = ST(pg)
        if st['won']: return st, n
        pg.wait_for_timeout(2500); pg.evaluate('__game.restart()'); pg.wait_for_timeout(2400)
    return ST(pg), tries

with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.on('pageerror', lambda e: errors.append(str(e)))
    fresh(pg)

    # ---- title, picker, pick your hero ----
    cm.wait_screen(pg)
    check(cm.screen(pg) == 'title' and cm.items(pg)[0]['attr'] == 'start', 'one start screen: the title menu with a big Play first (drawn by Phaser)')
    pg.screenshot(path=str(OUT / 'quest-title.png'))
    cm.to_title(pg); cm.tap(pg, 'levels'); cm.wait_screen(pg, 'levels')
    tiles = [i for i in cm.items(pg) if i['attr'].startswith('level-')]
    check(len(tiles) == 15 and sum(1 for t in tiles if t['locked']) == 14, f'picker: 15 places, only the Meadow open ({len(tiles)})')
    pg.screenshot(path=str(OUT / 'quest-menu.png'))
    play(pg, 's1')
    check(ST(pg)['phase'] == 'pick', 'a stage starts with "Pick your hero"')
    eng = pg.evaluate('__questTest.engine()')
    check(eng['ready'] and eng['phaser'].startswith('3.'), f"the game runs on Phaser {eng['phaser']}")
    pg.screenshot(path=str(OUT / 'quest-pick.png'))
    at = view(pg)
    pg.mouse.click(*at(480, 300)); pg.wait_for_timeout(300)              # the middle card
    s = ST(pg)
    check(s['phase'] == 'play' and s['hero'] == 'ranger', f"tapping the middle card picks the Ranger ({s['hero']})")
    check(pg.evaluate("JSON.parse(localStorage.getItem('kidsArcade.v1')).games.quest.data.hero") == 'ranger', 'the hero is remembered')

    # ---- walking, bonking, a jar, a potion ----
    pg.mouse.move(*at(330, 400)); pg.mouse.down(); pg.wait_for_timeout(1300); pg.mouse.up()
    s2 = ST(pg)
    check(s2['x'] > s['x'] + 100 and abs(s2['y'] - 400) < 12, f"touch the ground: the hero walks there ({s['x']},{s['y']} -> {s2['x']},{s2['y']})")
    pg.keyboard.press('Space'); pg.wait_for_timeout(500)                 # the first jar is right there (x 380)
    pg.keyboard.down('ArrowRight'); pg.wait_for_timeout(500); pg.keyboard.up('ArrowRight'); pg.wait_for_timeout(300)
    check(ST(pg)['potions'] == 1, f"bonk the jar, walk over the potion: 1 potion ({ST(pg)['potions']})")
    eng = pg.evaluate('__questTest.engine()')
    check(eng['bodies'] >= 1, f"the hero is a Phaser body ({eng})")

    # ---- the brawler moves (Dec 16) ----
    play(pg, 's1'); pg.evaluate('__questPick(1); __questWave(1)'); pg.wait_for_timeout(300)
    for keys, dx, dy in [(['ArrowUp'], 0, -1), (['ArrowDown'], 0, 1), (['ArrowLeft'], -1, 0), (['ArrowRight'], 1, 0), (['ArrowRight', 'ArrowUp'], 1, -1)]:
        a = ST(pg)
        for k in keys: pg.keyboard.down(k)
        pg.wait_for_timeout(160)
        run = ST(pg)['pose']
        for k in keys: pg.keyboard.up(k)
        z = ST(pg); gx, gy = z['x'] - a['x'], z['y'] - a['y']
        check((gx * dx > 10 if dx else abs(gx) < 3) and (gy * dy > 8 if dy else abs(gy) < 3) and run == 'run', f"{' + '.join(keys)}: walks that way ({gx}, {gy})")
    pg.evaluate("window.__zs = []; window.__zi = setInterval(() => { const s = __questState(); __zs.push([s.z, s.swing, s.pose]); }, 16)")
    pg.keyboard.press('c'); pg.wait_for_timeout(1000)
    zs = pg.evaluate('__zs.splice(0)')
    check(90 < max(q[0] for q in zs) < 150 and zs[-1][0] == 0 and {'jump', 'fall'} <= {q[2] for q in zs}, f"C = jump: up {max(q[0] for q in zs)}, then back on the ground")
    s0 = ST(pg)
    pg.evaluate(f"__questTest.foe('hopper', {s0['x'] + 90}, {s0['y']})")
    pg.keyboard.down('ArrowRight'); pg.keyboard.press('c'); pg.wait_for_timeout(170); pg.keyboard.press('Space'); pg.wait_for_timeout(700); pg.keyboard.up('ArrowRight')
    zs = pg.evaluate('__zs.splice(0)'); s1 = ST(pg)
    check(any(q[1] == 3 for q in zs) and s1['kicks'] == 1 and s1['hits'] >= 1, f"jump, then attack = the flying kick, and it hits ({s1['hits']})")
    play(pg, 's1'); pg.evaluate('__questPick(1); __questWave(1)'); pg.wait_for_timeout(300)
    s0 = ST(pg); pg.evaluate(f"__questTest.foe('rocky', {s0['x'] + 60}, {s0['y']}); __questTest.foe('bigblob', {s0['x'] + 210}, {s0['y']})")
    pg.evaluate("window.__sw = new Set(); window.__zi = setInterval(() => __sw.add(__questState().swing), 10)")
    for _ in range(3): pg.keyboard.press('Space'); pg.wait_for_timeout(260)
    sw = pg.evaluate('[...__sw]')
    if not {0, 1, 2} <= set(sw):                                         # (a busy test machine can miss the first swing: try the 3 taps once more)
        pg.wait_for_timeout(900); pg.evaluate('__sw.clear()')
        for _ in range(3): pg.keyboard.press('Space'); pg.wait_for_timeout(260)
        sw = pg.evaluate('[...__sw]')
    check({0, 1, 2} <= set(sw), f"3 taps = three different swings ({sorted(sw)})")
    pg.wait_for_timeout(700)
    s0 = ST(pg); pg.keyboard.down('ArrowRight'); pg.keyboard.press('c'); pg.wait_for_timeout(120); pg.keyboard.up('ArrowRight'); pg.wait_for_timeout(700)
    for _ in range(3):                                                   # (the combo can send every baddie flying: then put one right under the hero and jump again)
        if ST(pg)['boings'] >= 1: break
        pg.wait_for_function('__questState().z === 0', timeout=3000)
        s1 = ST(pg); pg.evaluate(f"__questTest.only('none'); __questTest.foe('bigblob', {s1['x'] + 10}, {s1['y']}); __questTest.calm()")      # (a dizzy blob right under the hero: it can't bump first)
        pg.wait_for_timeout(100); pg.keyboard.press('c'); pg.wait_for_timeout(900)
    check(ST(pg)['boings'] >= 1, 'landing on a head: boing!')
    play(pg, 's1'); pg.evaluate('__questPick(1); __questWave(1)'); pg.wait_for_timeout(300)
    s0 = ST(pg); pg.evaluate(f"__questTest.foe('bigblob', {s0['x'] + 60}, {s0['y']}); __questTest.foe('bigblob', {s0['x'] + 200}, {s0['y']})")
    for _ in range(3): pg.keyboard.press('Space'); pg.wait_for_timeout(270)
    pg.wait_for_timeout(100); pg.screenshot(path=str(OUT / 'quest-combo.png')); pg.wait_for_timeout(700)
    s1 = ST(pg)
    check(s1['flew'] >= 1, f"the third swing sends a baddie flying ({s1['flew']}, {s1['hits']} hits)")
    play(pg, 's1'); pg.evaluate('__questPick(1)'); pg.wait_for_timeout(200)

    # ---- magic ----
    pg.evaluate('__questGive(5); __questWave(0); __questBot(true, 1)')
    pg.wait_for_function('__questState().locked && __questState().foes >= 2', timeout=20000)
    pg.evaluate('__questBot(false)')
    before = ST(pg)
    eng = pg.evaluate('__questTest.engine()')
    check(eng['foes'] >= 2, f"the baddies are Phaser bodies ({eng['foes']} in the world)")
    # Phaser keeps them apart: no two baddies on the ground in the same spot
    pg.wait_for_timeout(1500)
    apart = pg.evaluate("""(() => { const z = __questTest.spots(); let ok = true;
      for (let i = 0; i < z.length; i++) for (let j = i + 1; j < z.length; j++) if (Math.abs(z[i].x - z[j].x) < 6 && Math.abs(z[i].y - z[j].y) < 4) ok = false; return ok; })()""")
    check(apart, 'baddies never stand in the same spot')
    before = ST(pg)
    pg.keyboard.press('KeyX'); pg.wait_for_timeout(700)
    pg.screenshot(path=str(OUT / 'quest-magic.png'))
    pg.wait_for_timeout(1300)
    after = ST(pg)
    check(after['potions'] == 0 and after['spell'] == 3, f"magic: 5 potions = the biggest spell, and they are all used ({after['spell']})")
    check(after['poofed'] >= before['poofed'] + 2, f"magic: the baddies on the screen poof ({before['foes']} -> {after['foes']})")
    check(after['friend'] == 'owl' and after['boost'] == 'haste', f"MEGA magic with the Ranger: an owl friend comes to help + quick feet ({after['friend']}, {after['boost']})")
    pg.wait_for_timeout(2500)
    check(ST(pg)['friendHits'] >= 1 or ST(pg)['foes'] == 0, f"the owl friend bonks baddies ({ST(pg)['friendHits']})")

    # ---- Dec 17: the Ranger's bow (far) + sword (close), held Attack = a power shot, the spells' after-effects ----
    play(pg, 's1'); pg.evaluate('__questPick(1); __questWave(1); __questTest.noJars()'); pg.wait_for_timeout(300)
    s0 = ST(pg); pg.evaluate(f"__questTest.foe('rocky', {s0['x'] + 420}, {s0['y']})")
    pg.keyboard.press('Space'); pg.wait_for_timeout(60)
    s1 = ST(pg)
    check(s1['arrows'] == 1 and s1['tool'] == 'bow' and s1['swing'] == -1, f"Ranger, baddie far away: Attack shoots an arrow ({s1['arrows']} arrows, {s1['tool']})")
    pg.wait_for_timeout(700)
    check(ST(pg)['hits'] >= 1, 'the arrow flies over and hits')
    pg.evaluate('__questWave(1)'); pg.wait_for_timeout(200)
    s0 = ST(pg); pg.evaluate(f"__questTest.foe('rocky', {s0['x'] + 60}, {s0['y']})")
    pg.evaluate("window.__sw = new Set(); clearInterval(window.__zi); window.__zi = setInterval(() => __sw.add(__questState().swing + ':' + __questState().tool), 10)")
    pg.keyboard.press('Space'); pg.wait_for_timeout(250)
    sw = pg.evaluate('[...__sw]')
    check('0:sword' in sw and ST(pg)['arrows'] == s1['arrows'], f"Ranger, baddie close: Attack swings the sword ({sw})")
    pg.screenshot(path=str(OUT / 'quest-ranger-sword.png'))
    for hero, kind in [(0, 'wave'), (1, 'power'), (2, 'comet')]:
        play(pg, 's1'); pg.evaluate(f'__questPick({hero}); __questWave(1); __questTest.noJars()'); pg.wait_for_timeout(300)
        s0 = ST(pg); pg.evaluate(f"__questTest.foe('rocky', {s0['x'] + 330}, {s0['y']})")
        pg.keyboard.down('Space'); pg.wait_for_timeout(1400)
        full = ST(pg)['charge']
        if hero == 1: pg.screenshot(path=str(OUT / 'quest-bow-aim.png'))
        pg.keyboard.up('Space'); pg.wait_for_timeout(50)
        s1 = ST(pg); pg.wait_for_timeout(900)
        check(full >= 0.7 and s1['charged'] == 1 and kind in s1['shots'] and ST(pg)['hits'] >= 1, f"{['Knight', 'Ranger', 'Wizard'][hero]}: hold Attack, let go = a power shot ({kind}) that hits (charge {full}, {s1['shots']})")
    play(pg, 's1'); pg.evaluate('__questPick(0); __questWave(1); __questGive(2)'); pg.wait_for_timeout(300)
    pg.keyboard.press('KeyX'); pg.wait_for_timeout(1300)
    k = ST(pg); pg.evaluate('__questTest.ouch()'); pg.wait_for_timeout(100)
    check(k['boost'] == 'shield' and ST(pg)['hearts'] == k['hearts'], f"the Knight's magic: a star shield, a bump does nothing ({k['boost']}, {k['hearts']} -> {ST(pg)['hearts']} hearts)")
    play(pg, 's1'); pg.evaluate('__questPick(2); __questWave(1); __questGive(2)'); pg.wait_for_timeout(300)
    s0 = ST(pg); pg.evaluate(f"__questTest.foe('king', {s0['x'] + 300}, {s0['y']})")
    pg.keyboard.press('KeyX'); pg.wait_for_timeout(1150)
    check(ST(pg)['frozen'] >= 1, f"the Wizard's magic freezes whoever is left ({ST(pg)['frozen']} frozen)")
    pg.screenshot(path=str(OUT / 'quest-frozen.png'))
    pg.evaluate('clearInterval(window.__zi)')

    # ---- Dec 17: after a boss, pick a treasure (it stays with that hero) ----
    play(pg, 's3'); pg.evaluate('__questPick(0); __questTest.win()'); pg.wait_for_timeout(3000)
    t = ST(pg)
    check(t['phase'] == 'treasure' and t['offer'] == ['goldsword', 'boots', 'heart'], f"after a boss: pick 1 of 3 treasures ({t['phase']}, {t['offer']})")
    pg.screenshot(path=str(OUT / 'quest-treasure.png'))
    pg.keyboard.press('Space'); pg.wait_for_timeout(400)
    t = ST(pg)
    check('goldsword' in t['gear'] and t['got'] == 'goldsword', f"Space takes the treasure: the Golden Sword of Destruction ({t['gear']})")
    cm.wait_screen(pg, 'results')
    play(pg, 's1'); pg.evaluate('__questPick(0); __questWave(1)'); pg.wait_for_timeout(300)
    s0 = ST(pg); base = s0['maxHearts']; pg.evaluate(f"__questTest.foe('rocky', {s0['x'] + 300}, {s0['y']})")
    seen = []
    for _ in range(3): pg.keyboard.press('Space'); pg.wait_for_timeout(260); seen += ST(pg)['shots']
    for _ in range(10):                                                  # (the big 3rd swing lands a moment later on a slow computer)
        if 'wave' in seen: break
        pg.wait_for_timeout(120); seen += ST(pg)['shots']
    check('wave' in seen, f"the Golden Sword: the third swing shoots a star wave ({seen})")
    play(pg, 's3'); pg.evaluate('__questPick(0); __questTest.win()'); pg.wait_for_timeout(3000)
    check(ST(pg)['offer'] == ['boots', 'heart', 'bigsword'], f"the next boss offers the next 3 ({ST(pg)['offer']})")
    pg.keyboard.press('ArrowRight'); pg.keyboard.press('Space'); pg.wait_for_timeout(400)
    cm.wait_screen(pg, 'results')
    play(pg, 's1'); pg.evaluate('__questPick(0)'); pg.wait_for_timeout(200)
    t = ST(pg)
    check(t['gear'] == ['goldsword', 'heart'] and t['maxHearts'] == base + 1, f"the Crystal Heart: one more heart for the Knight ({t['gear']}, {t['maxHearts']} hearts)")

    # ---- Dec 17: 100 kinds of baddies (10 baddies x 10 looks) ----
    play(pg, 's1'); pg.evaluate('__questPick(0); __questWave(1); __questTest.noJars()'); pg.wait_for_timeout(300)
    f0 = ST(pg)['found']; s0 = ST(pg)
    for base, kind in enumerate(['blob', 'mini', 'bigblob', 'hopper', 'roller', 'shroom', 'flutter', 'shell', 'rocky', 'snowpal']):
        pg.evaluate(f"__questTest.foe('{kind}', {s0['x'] + 120 + (base % 5) * 120}, {400 + (base // 5) * 70}, {base % 10})")
    pg.wait_for_timeout(250)
    k = ST(pg)
    check(sorted(k['kinds']) == [b * 10 + b for b in range(10)], f"every baddie comes in looks: 10 kinds on the screen ({sorted(k['kinds'])})")
    seen = pg.evaluate("JSON.parse(localStorage.getItem('kidsArcade.v1')).games.quest.data.seen || []")
    check(all(n in seen for n in range(0, 100, 11)) and k['found'] > f0, f"meeting a new kind counts it as found ({f0} -> {k['found']} of 100)")
    pg.screenshot(path=str(OUT / 'quest-kinds.png'))
    play(pg, 's1'); pg.evaluate('__questPick(0); __questWave(0); __questBot(true, 2)')
    pg.wait_for_function('__questState().foes >= 3', timeout=20000)
    looks = {q % 10 for q in ST(pg)['kinds']}
    check(max(looks) <= 2, f"the first place only shows the first looks ({sorted(looks)})")
    pg.evaluate('__questBot(false)')

    # ---- the bot wins every stage, one hero each ----
    for sid, hero, name in [('s1', 0, 'Knight'), ('s2', 1, 'Ranger'), ('s3', 2, 'Wizard'), ('s4', 0, 'Knight')]:
        st, n = bot_stage(pg, sid, hero)
        check(st['won'] and st['hero'] == ['knight', 'ranger', 'wizard'][hero], f"{sid}: the bot wins with the {name} ({st['poofed']} poofs, {st['hearts']}/{st['maxHearts']} hearts, try {n})")
        pg.wait_for_timeout(3600)
        if sid == 's1':
            pg.screenshot(path=str(OUT / 'quest-win.png'))
            # "Next" keeps your hero and your potions (no "Pick your hero" in between)
            cm.wait_screen(pg, 'results'); cm.tap(pg, 'next'); pg.wait_for_timeout(2600)
            nx = ST(pg)
            check(nx['stage'] == 's2' and nx['phase'] == 'play' and nx['hero'] == 'knight' and nx['potions'] == st['potions'],
                  f"Next: the Knight and the {st['potions']} potions carry on into the Woods ({nx['hero']}, {nx['potions']})")
    save = pg.evaluate("JSON.parse(localStorage.getItem('kidsArcade.v1')).games.quest")
    check(all(save['levels'].get(k, {}).get('done') for k in ['s1', 's2', 's3', 's4']), 'all 4 stages saved as done')
    check('king' in save['achievements'] and 'team' in save['achievements'] and 'frosty' in save['achievements'],
          f"trophies: the Blob King + the Frosty King + every hero won ({save['achievements']})")

    # ---- Frosty Peak: snowballs + the Frosty King ----
    play(pg, 's4'); pg.evaluate('__questPick(0); __questWave(0); __questBot(true, 1)')
    pg.wait_for_function('__questState().balls.length > 0', timeout=75000)   # (the bot sometimes poofs the first snowmen before they throw)
    pg.evaluate("__questBot(false); __questTest.only('snowpal')")      # (only the snowmen stay, so other bumps don't end the stage first)
    b0 = ST(pg)['balls'][0]
    check(not b0['rolling'], f"a snowman's snowball waits first (its blue lane shows where it will roll)")
    pg.screenshot(path=str(OUT / 'quest-snow.png'))
    # just stand there: the snowman lines up with the hero's row and its snowball rolls in and bumps the hero
    hit = "__questState().ballHits >= 1 || __questState().lost"
    try: pg.wait_for_function(hit, timeout=45000)
    except Exception:                                                    # (now and then every snowman wanders off screen: bring one back on the hero's row)
        s1 = ST(pg); pg.evaluate(f"__questTest.foe('snowpal', {s1['x'] + 260}, {s1['y']})")
        try: pg.wait_for_function(hit, timeout=40000)
        except Exception: pass
    check(ST(pg)['ballHits'] >= 1, 'standing in the lane: the snowball rolls in and bumps the hero (one heart)')
    pg.evaluate('__game.restart()'); pg.wait_for_timeout(2400); pg.evaluate('__questPick(0)')
    # the bot steps out of the lanes and bonks the snowballs: a whole wave with balls, try 3 times
    pg.evaluate('__questBot(true, 1)')
    pg.wait_for_function('__questState().wave >= 1 || __questState().lost', timeout=90000)
    check(ST(pg)['wave'] >= 1, 'the bot clears the first snowy wave (dodging the lanes)')
    pg.evaluate('__questWave(5); __questBot(true, 1)')
    pg.wait_for_function("__questState().bossType == 'snowking'", timeout=30000)
    check(ST(pg)['intro'] == 'The Frosty King!', f"a boss arrives with its name card ({ST(pg)['intro']!r})")
    pg.wait_for_timeout(2500); pg.evaluate('__questBot(false)')
    check(ST(pg)['intro'] == '', 'the name card goes away by itself')
    k = [ST(pg)['bossBalls']]
    pg.evaluate('__questTest.hurtBoss(__questState().boss - 15)'); pg.wait_for_timeout(300); k.append(ST(pg)['bossBalls'])
    pg.evaluate('__questTest.hurtBoss(__questState().boss - 6)'); pg.wait_for_timeout(300); k.append(ST(pg)['bossBalls'])
    check(k == [3, 2, 1], f"the Frosty King gets shorter: 3 -> 2 -> 1 snowballs ({k})")
    pg.screenshot(path=str(OUT / 'quest-frosty-king.png'))

    # ---- Dec 17: levels 4 to 15, the story line, sub-bosses and the 3 new bosses ----
    order = pg.evaluate('__questTest.order()')
    check(order[:6] == ['s1', 's2', 's3', 's5', 's6', 's4'] and len(order) == 15, f'15 places in order, Frosty Peak 6th ({order})')
    play(pg, 's5'); pg.evaluate('__questPick(1)'); pg.wait_for_timeout(600)
    s = ST(pg)
    check(s['story'].startswith('Brr') and s['jars'] >= 8, f"a new place starts with its story line and has jars ({s['story']!r}, {s['jars']} jars)")
    pg.screenshot(path=str(OUT / 'quest-story.png'))
    try: pg.wait_for_function("(window.ArcadeVoice && ArcadeVoice.said || []).some(s => s.startsWith('Brr'))", timeout=6000)
    except Exception: pass
    check(pg.evaluate("(window.ArcadeVoice && ArcadeVoice.said || []).some(s => s.startsWith('Brr'))"), "the story line is said out loud too (little kids can't read yet)")
    for sid, boss, big in [('s5', 'bigroller', False), ('s9', 'stomper', True), ('s12', 'cloudking', True), ('s15', 'grumbo', True)]:
        was = pg.evaluate(f"!!((JSON.parse(localStorage.getItem('kidsArcade.v1') || '{{}}').games || {{}}).quest || {{levels: {{}}}}).levels['{sid}']?.done")
        play(pg, sid); pg.evaluate(f'__questPick(0); __questWave(__questState().waves - 1); __questBot(true, 1)')
        pg.wait_for_function(f"__questState().bossType == '{boss}'", timeout=30000)
        d0 = ST(pg)['drops5']
        pg.wait_for_timeout(1500); pg.screenshot(path=str(OUT / f'quest-{boss}.png'))
        pg.evaluate('__questTest.hurtBoss(Math.max(0, __questState().boss - 3))')
        pg.wait_for_function("__questState().won || __questState().lost || __questState().phase == 'treasure'", timeout=90000)
        s = ST(pg)
        check(s['won'] or s['phase'] == 'treasure', f"{sid}: the bot beats {boss} ({s['hearts']} hearts left)")
        want = d0 + (1 if big and not was else 0)
        check(s['drops5'] == want and 0 <= want <= 5, f"{sid}: the rainbow drop counter at the top goes {d0} -> {s['drops5']} (want {want})")
        if sid == 's9': pg.screenshot(path=str(OUT / 'quest-rainbow-drops.png'))
        pg.wait_for_timeout(4000)                                        # (the bot takes the first treasure by itself)
        if big and not ST(pg)['got']:                                    # (Grumbo's Tower waits a little longer: the happy ending)
            try: pg.wait_for_function('__questState().got', timeout=8000)
            except Exception: pass
        check(bool(ST(pg)['got']) == big, f"{sid}: {'a treasure to pick' if big else 'no treasure'} after {boss} ({ST(pg)['got']})")
        if sid == 's15':                                                 # (Dec 18) the happy ending scene, then the results
            pg.evaluate('__questBot(false)')
            try: pg.wait_for_function('__questState().ending >= 6', timeout=20000)
            except Exception: pass
            e = ST(pg)
            check(e['phase'] == 'ending' and e['ending'] >= 6, f"Grumbo's Tower: the happy ending: the rainbow comes back, The End! ({e['phase']}, {e['ending']}s)")
            pg.screenshot(path=str(OUT / 'quest-ending.png'))
            pg.keyboard.press('Space')
        cm.wait_screen(pg, 'results')
    res = {'lines': ST(pg)['endLines']}
    check(ST(pg)['happy'], "Grumbo's Tower: at the end of the story Grumbo is happy again")
    ach = pg.evaluate("JSON.parse(localStorage.getItem('kidsArcade.v1')).games.quest.achievements")
    check(all(a in ach for a in ['sub', 'stomp', 'cloud', 'grumbo']), f'trophies for a Big Boss, Chief Thunderstomp, the Cloud King and Grumbo ({ach})')
    check('Rainbow Potion' in ' '.join(res.get('lines') or []), f"Grumbo's Tower: the Rainbow Potion is back ({res.get('lines')})")

    # ---- older Safari (no canvas color filter): the new monster colors still show ----
    tint = pg.evaluate('''(() => {
      const paint = (hue) => { const c = document.createElement('canvas'); c.width = c.height = 160; const x = c.getContext('2d');
        QuestArt.foe(x, { x: 80, y: 140, r: 36, type: 'blob', state: 'chase', face: 1, t: 0, hue }, 0);
        return x.getImageData(0, 0, 160, 160).data; };
      const was = QuestArt.noFilter; QuestArt.noFilter = true; const plain = paint(0), turned = paint(140); QuestArt.noFilter = was;
      let diff = 0; for (let i = 0; i < plain.length; i += 4) diff += Math.abs(plain[i] - turned[i]) + Math.abs(plain[i + 1] - turned[i + 1]) + Math.abs(plain[i + 2] - turned[i + 2]);
      const after = (() => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = '#ff0000'; return c.fillStyle; })();
      return { diff, red: QuestArt.hueTurn('#ff0000', 120), after };
    })()''')
    check(tint['diff'] > 100000 and tint['red'].startswith('rgb(0,'), f"without the canvas color filter a new kind still gets its own color ({tint})")

    # ---- saves (Dec 17): the wave you got to is kept; "Welcome back!" = keep going, or start the place over ----
    play(pg, 's2'); pg.evaluate('__questPick(0); __questWave(0); __questBot(true, 3)')
    pg.wait_for_function('__questState().wave >= 1 || __questState().lost', timeout=90000)
    pg.evaluate('__questBot(false)')
    spot = pg.evaluate("JSON.parse(localStorage.getItem('kidsArcade.v1')).games.quest.data.spot")
    check(bool(spot) and spot['level'] == 's2' and spot['wave'] >= 1, f'saves: the wave you got to is kept on the device ({spot})')
    pg.reload(); pg.wait_for_timeout(1500)                               # (like closing the browser and coming back)
    play(pg, 's2'); s = ST(pg)
    check(s['phase'] == 'back', f"coming back to that place: Welcome back! (keep going or start over) ({s['phase']})")
    pg.screenshot(path=str(OUT / 'quest-welcome-back.png'))
    pg.evaluate('__questBack(0)'); pg.wait_for_timeout(300); s = ST(pg)
    check(s['phase'] == 'play' and spot and s['wave'] == spot['wave'] and s['hero'] == spot['hero'],
          f"Keep going: the same wave with the same hero ({s['phase']}, wave {s['wave']}, {s['hero']})")
    play(pg, 's2'); pg.evaluate('__questBack(1)'); pg.wait_for_timeout(200); s = ST(pg)
    spot2 = pg.evaluate("JSON.parse(localStorage.getItem('kidsArcade.v1')).games.quest.data.spot")
    check(s['phase'] == 'pick' and s['wave'] == 0 and not spot2, f"Start over: pick a hero, from the start ({s['phase']}, wave {s['wave']}, {spot2})")
    pg.keyboard.press('Space'); pg.wait_for_timeout(300); s = ST(pg)                 # (no test hook: the keys pick the hero shown)
    check(s['phase'] == 'play' and s['hero'] == spot['hero'], f"Pick your hero with Space: the hero picked last time ({s['phase']}, {s['hero']})")
    play(pg, 's2'); pg.wait_for_timeout(200)
    # (Dec 17, Keith: "Add it") Start fresh, for grown-ups: the number check first; Close keeps everything, passing it wipes Potion Quest
    saved = lambda: pg.evaluate("JSON.parse(localStorage.getItem('kidsArcade.v1')).games.quest")
    before = saved(); at = view(pg); fb = pg.evaluate('__questFreshButton()')
    pg.mouse.click(*at(fb['x'], fb['y'])); pg.wait_for_timeout(500)
    check(pg.locator('[data-gate]').count() == 1, 'Start fresh (grown-ups): tapping it asks the grown-up number check first')
    pg.screenshot(path=str(OUT / 'quest-start-fresh.png'))
    pg.click('[data-gate-cancel]'); pg.wait_for_timeout(500)
    check(saved()['levels'] == before['levels'] and ST(pg)['phase'] == 'pick', 'Start fresh: closing the number check keeps every place')
    pg.mouse.click(*at(fb['x'], fb['y'])); pg.wait_for_timeout(500)
    words = pg.inner_text('[data-gate-words]').replace(' ', '').split(',')
    for w in words: pg.keyboard.press(str(['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'].index(w)))
    pg.wait_for_timeout(1500); after = saved()
    check(len(before['levels']) >= 3 and not after['levels'] and not after['data'] and after['achievements'] == before['achievements'],
          f"Start fresh: after the check every place, hero and treasure is gone, trophies stay ({len(before['levels'])} places -> {len(after['levels'])})")
    check(pg.locator('[data-gate]').count() == 0, 'Start fresh: back to the places, with Potion Quest from the start')

    # ---- (Dec 18, launch build) a scrambled save from an older version is tidied up and never breaks the game ----
    pg.evaluate('''() => { const s = JSON.parse(localStorage.getItem('kidsArcade.v1')); s.games.quest.data = { hero: 'dragon', gear: { knight: ['nope', 'goldsword', 'goldsword'], cat: ['x'] },
      seen: [1, 1, 'x', 500], spot: { level: 's99', wave: 2, hero: 'knight' }, carry: { next: 's2', hero: 'ghost', potions: 3 }, won: 5 }; localStorage.setItem('kidsArcade.v1', JSON.stringify(s)); }''')
    pg.reload(); pg.wait_for_timeout(1500)
    play(pg, 's2'); pg.wait_for_timeout(300); s = ST(pg)
    check(s['phase'] == 'pick', f"scrambled save: the place starts at Pick your hero ({s['phase']})")
    pg.keyboard.press('Space'); pg.wait_for_timeout(300); s = ST(pg)
    d = saved()['data']
    check(s['phase'] == 'play' and s['hero'] == 'knight' and s['gear'] == ['goldsword'], f"scrambled save: Space picks a hero and plays, the real treasure stays ({s['phase']}, {s['hero']}, {s['gear']})")
    check(d.get('gear') == {'knight': ['goldsword']} and d.get('seen') == [1] and not d.get('spot') and not d.get('carry') and d.get('won') == {},
          f"scrambled save: only what this version knows is kept ({d})")

    # ---- (Dec 18, launch build) the very first play of the Meadow shows (and says) walk, bonk, jump ----
    pg.evaluate("() => { const s = JSON.parse(localStorage.getItem('kidsArcade.v1')); delete s.games.quest.data.qtaught; localStorage.setItem('kidsArcade.v1', JSON.stringify(s)); }")
    pg.reload(); pg.wait_for_timeout(1500)
    play(pg, 's1'); pg.evaluate('__questPick(1)')
    try: pg.wait_for_function("__questState().teach == 'walk'", timeout=9000)
    except Exception: pass
    check(ST(pg)['teach'] == 'walk', f"first time in the Meadow: after the story, a bubble shows how to walk ({ST(pg)['teach']!r})")
    pg.screenshot(path=str(OUT / 'quest-teach-walk.png'))
    pg.keyboard.down('ArrowRight'); pg.wait_for_timeout(900); pg.keyboard.up('ArrowRight'); pg.wait_for_timeout(200)
    check(ST(pg)['teach'] != 'walk', 'walking a little: the walk bubble goes (the next one waits for the baddies)')
    check(pg.evaluate("(window.ArcadeVoice && ArcadeVoice.said || []).includes('Walk this way!')"), 'the walk tip is said out loud too')

    # ---- out of hearts: "Nice try!", and Again starts at the same wave ----
    play(pg, 's2'); pg.evaluate('__questPick(0); __questWave(2)')
    pg.evaluate('__questBot(true, 1)'); pg.wait_for_function('__questState().locked', timeout=20000); pg.evaluate('__questBot(false)')
    pg.screenshot(path=str(OUT / 'quest-fight.png'))
    pg.wait_for_function('__questState().lost', timeout=90000)             # (just standing there)
    pg.wait_for_timeout(2600)
    cm.wait_screen(pg, 'results')
    res = pg.evaluate('ArcadeMenus.current().result')
    check(res and not res['win'] and 'again' in [i['attr'] for i in cm.items(pg)], 'no hearts left: a gentle "Nice try!" with Again')
    pg.evaluate('__game.restart()'); pg.wait_for_timeout(2400)
    s = ST(pg)
    check(s['phase'] == 'play' and s['wave'] == 2 and s['hearts'] == s['maxHearts'] and s['x'] > 1000, f"Again: back at wave 3 with full hearts (wave {s['wave'] + 1}, x {s['x']})")

    # ---- a little kid ----
    big = s['maxHearts']
    fresh(pg, little=True); play(pg, 's1'); pg.evaluate('__questPick(0)')
    lit = ST(pg)
    check(lit['maxHearts'] > big, f"little kid: more hearts ({lit['maxHearts']} > {big})")
    at = view(pg)
    pg.mouse.move(*at(900, 440)); pg.mouse.down()                        # one finger held on the right: walk right
    pg.wait_for_function('__questState().poofed >= 1 || __questState().lost', timeout=60000)
    pg.mouse.up()
    check(ST(pg)['poofed'] >= 1, 'little kid: one finger held to walk right, the hero bonks by itself and poofs a blob')

    # ---- phone held sideways ----
    ph = b.new_page(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
    ph.on('pageerror', lambda e: errors.append('phone: ' + str(e)))
    fresh(ph); play(ph, 's1'); ph.evaluate('__questPick(2)'); ph.wait_for_timeout(400)
    box = ph.locator('canvas').first.bounding_box()
    btns = ph.evaluate("[...document.querySelectorAll('button')].filter(b => ['Attack', 'Magic', 'Jump', 'Left', 'Right', 'Up', 'Down'].includes(b.getAttribute('aria-label')) && b.getBoundingClientRect().width > 0).map(b => Math.round(b.getBoundingClientRect().width))")
    check(box['x'] >= 0 and box['x'] + box['width'] <= 845 and box['y'] + box['height'] <= 391, f"phone sideways: the game fits ({round(box['width'])} x {round(box['height'])})")
    check(len(btns) == 7 and min(btns) >= 60, f'phone: big Left / Right / Up / Down + Jump, Attack, Magic buttons ({btns})')
    ph.screenshot(path=str(OUT / 'quest-phone.png'))

    check(not errors, f'no JavaScript errors ({errors})')
    b.close()

print(f'\n{len(fails)} failed' if fails else '\nALL PASSED')
sys.exit(1 if fails else 0)
