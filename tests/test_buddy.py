"""Automated test: Dot, the helper buddy (Dec 15, 20-point plan #19).

Run:  python3 tests/test_buddy.py   (about 1 minute)
Space Defender + Potion Quest, little kids: Dot comes along, shoots / bonks a little, fetches what the child missed,
pops a bubble about to hit the ship / brings an apple when hearts are low, and can't do it all the time.
Big kids: no Dot.
"""
import sys, json, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

def game(b, name, age, vp=(1280, 720)):
    pg = b.new_context(viewport={'width': vp[0], 'height': vp[1]}).new_page()
    pg.on('pageerror', lambda e: errors.append(f'{name}: {e}'))
    pg.goto((ROOT / name / 'index.html').as_uri())
    pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps({'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': age}]}))
    pg.reload(); pg.wait_for_function('window.__game'); pg.wait_for_timeout(500)
    pg.mouse.click(vp[0] // 2, vp[1] // 2); pg.wait_for_timeout(500)
    return pg

with sync_playwright() as pw:
    b = pw.chromium.launch()
    # ---------------- Space Defender ----------------
    pg = game(b, 'space', 'big'); pg.evaluate('__game.play(SpaceData.SECTORS[0])'); pg.wait_for_timeout(300)
    check(pg.evaluate('__spaceState().pal') is None, 'space, big kid: no Dot'); pg.context.close()
    pg = game(b, 'space', 'little'); pg.evaluate('__game.play(SpaceData.SECTORS[0])'); pg.wait_for_timeout(300)
    pal = lambda: pg.evaluate('__spaceState().pal')
    step = lambda s: pg.evaluate('s => __spaceTest.step(s)', s)
    step(1.5); p, s = pal(), pg.evaluate('__spaceState()')
    check(p and abs(p['x'] - s['x']) < 90 and abs(p['y'] - s['y']) < 90, f'space, little kid: Dot flies along next to the ship ({p})')
    pg.evaluate('__spaceTest.god(true); __game.save.data.autofire = false'); step(14)
    # (Dec 17: steadier. Dot only shoots when a robot is near and she isn't off fetching a present, so in a slow
    #  stretch 14 s can hold just 1 star: play on, up to 40 s, until she has shot twice; never faster than 1 per 1.5 s)
    secs = 14
    while pal()['shots'] < 2 and secs < 40: step(2); secs += 2
    n = pal()['shots']; check(2 <= n <= secs / 1.5 + 1, f'Dot shoots a little star now and then ({n} in {secs} s)')
    pg.screenshot(path=str(OUT / 'buddy_space.png'))
    # a weapon capsule the child doesn't get to
    pg.evaluate("__spaceTest.clear(); const s = __spaceTest.ship(); s.x = 120; s.y = 420; __spaceTest.pal().rest = 0; __spaceTest.give('shield'); ")
    pg.evaluate("(() => { const s = __spaceTest.ship(); s.x = 120; s.y = 420; })()")
    pg.evaluate("__spaceTest.ship().shield = 0"); 
    pg.evaluate("(() => { const s = __spaceTest.ship(); s.x = 480; s.y = 100; __spaceTest.give('shield'); s.x = 120; s.y = 440; })()")
    got = False
    for _ in range(40):
        step(0.25)
        if pg.evaluate('__spaceTest.ship().shield') > 0: got = True; break
    check(got, 'Dot brings a present the child did not get to (the shield)')
    # a bubble about to hit
    pg.evaluate("__spaceTest.god(false); __spaceTest.clear(); (() => { const s = __spaceTest.ship(), p = __spaceTest.pal(); s.shield = 0; s.inv = 0; s.x = 200; s.y = 270; p.guardT = 0; p.item = null; p.act = 'fly'; p.x = 150; p.y = 230; })()")
    g0, lives = pal()['guarded'], pg.evaluate('__spaceState().lives')
    pg.evaluate("__spaceTest.bulletsAt(330, 270)"); step(1.2)
    check(pal()['guarded'] == g0 + 1 and pg.evaluate('__spaceState().lives') == lives, 'Dot pops a bubble that was about to hit the ship')
    pg.evaluate("(() => { __spaceTest.clear(); const s = __spaceTest.ship(); s.shield = 0; s.inv = 0; s.x = 200; s.y = 270; __spaceTest.bulletsAt(300, 270); })()"); step(1.2)
    check(pal()['guarded'] == g0 + 1, '...but not the next one right away (the child has to dodge too)')
    pg.context.close()

    # ---------------- Potion Quest ----------------
    pg = game(b, 'quest', 'big'); pg.evaluate("__game.play({ id: 's1' })"); pg.wait_for_function('typeof __questPick === "function"'); pg.evaluate('__questPick(0)')
    check(pg.evaluate('__questTest.pal()') is None, 'quest, big kid: no Dot'); pg.context.close()
    pg = game(b, 'quest', 'little'); pg.evaluate("__game.play({ id: 's1' })"); pg.wait_for_function('typeof __questPick === "function"'); pg.evaluate('__questPick(0)')
    pg.wait_for_timeout(800)
    P = lambda: pg.evaluate("(() => { const p = __questTest.pal(); return { x: p.x, act: p.act, bonks: p.bonks, brought: p.brought, apples: p.apples }; })()")
    check(abs(P()['x'] - pg.evaluate('__questState().x')) < 160, 'quest, little kid: Dot flutters along behind the hero')
    pg.evaluate("__questBot('kid', 2)")
    seen = None
    for _ in range(200):
        pg.wait_for_timeout(100)
        if P()['bonks'] >= 1: seen = pg.evaluate('__questState()'); break
    check(seen is not None and seen['poofed'] >= 0, f'Dot gives a baddie a little bonk ({P()})')
    pg.screenshot(path=str(OUT / 'buddy_quest.png'))
    pg.evaluate("__questBot(false, 1)")
    # hearts low: an apple
    # (no apple yet while the hero is being bumped down: Dot waits; the apple timer is set to 0 once the hearts are low)
    pg.evaluate("(() => { const p = __questTest.pal(); p.appleT = 99; p.item = null; p.act = 'fly'; })()")
    hearts = lambda: pg.evaluate('__questState().hearts')
    # (Dec 17: steadier. A bump doesn't count while the hero is up in a jump, a spell is going or the star shield
    #  is on (the pretend kid may have just picked one up): keep bumping, up to 15 s, until the hearts are down to 2)
    for _ in range(150):
        if hearts() <= 2: break
        pg.evaluate('__questTest.ouch()'); pg.wait_for_timeout(100)
    # (Dot free at this very moment, nothing lying around to pick up)
    low = pg.evaluate("(() => { const p = __questTest.pal(); __questTest.noDrops(); Object.assign(p, { appleT: 0, item: null, foe: null, act: 'fly', cd: 9 }); return __questState().hearts; })()"); pg.wait_for_timeout(120); pg.screenshot(path=str(OUT / 'buddy_apple.png')); pg.wait_for_timeout(1800)
    # (a baddie nearby can bump the hero again right after the apple: then the hearts only stay level)
    check(1 <= low <= 2 and P()['apples'] >= 1 and hearts() >= low, f'down to 2 hearts: Dot brings an apple ({low} -> {hearts()} hearts, {P()["apples"]} apple)')
    check(pg.evaluate('__questTest.pal().appleT') > 15, '...and the next one only after a good while')
    pg.context.close(); b.close()
check(not errors, f'no JavaScript errors {errors[:3]}')
print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
sys.exit(1 if fails else 0)
