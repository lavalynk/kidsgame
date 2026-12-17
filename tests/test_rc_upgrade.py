"""Automated test: Mini RC Racers - item upgrades (Keith, Nov 30: "if you get another item while holding an item, it
upgrades the rarity of the item you have. once you have rare, it doesn't do anything").

Run:  python3 tests/test_rc_upgrade.py
Checks:
  * common -> a random uncommon item, uncommon -> a random rare one, rare + special items stay as they are
  * in a real race: driving through a gift box while holding a common item makes it uncommon, then rare, then nothing
  * the same in Heart Battle
  * no JavaScript errors
"""
import sys, pathlib
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'rc' / 'index.html').as_uri()
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

RARITY = "(it) => __rcItems.upgrade(it)"

def through_box(pg):
    """Put your car on a gift box that's ready and let one step of the race run."""
    pg.wait_for_function('__rcItems.toBox()', timeout=8000)
    pg.evaluate('__rcStep(0.02)')
    return pg.evaluate('__rcItems.item()')

with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(URL); pg.evaluate('localStorage.clear()'); pg.reload(); cm.to_title(pg)
    pg.evaluate("__game.play({ id: 't1' })"); pg.wait_for_function("typeof __rcItems === 'object' && __rcState().track === 't1'")
    pg.evaluate('__rcStep(4)')                                   # (past the countdown)

    # ---- the rule ----
    for start, want in [('boost', 'uncommon'), ('bubble', 'uncommon'), ('honey', 'rare'), ('magnet', 'rare')]:
        r = pg.evaluate(RARITY, start)
        check(r['ok'] and r['rarity'] == want, f'{start} goes up to a {want} item ({r["item"]})')
    for start in ['star', 'warp', 'mega']:
        r = pg.evaluate(RARITY, start)
        check(not r['ok'] and r['item'] == start, f'{start} stays {start} (rare / special: nothing happens)')
    got = {pg.evaluate(RARITY, 'boost')['item'] for _ in range(60)}
    check(len(got) >= 4, f'the upgrade is random ({sorted(got)})')

    # ---- in a real race ----
    pg.evaluate("__rcItems.item('boost')")
    it1 = through_box(pg)
    pg.evaluate('__rcStep(3.2)')                                 # (the boxes come back)
    it2 = through_box(pg)
    pg.evaluate('__rcStep(3.2)')
    it3 = through_box(pg)
    rar = [pg.evaluate('(i) => __rcItems.rarity(i)', i) for i in (it1, it2, it3)]
    check(pg.evaluate('__rcItems.upgrades()') == 2, f'two gift boxes = two upgrades ({pg.evaluate("__rcItems.upgrades()")})')
    check(rar == ['uncommon', 'rare', 'rare'] and it3 == it2, f'race: boost -> {it1} ({rar[0]}) -> {it2} ({rar[1]}), then a 3rd box changes nothing ({it3})')
    pg.screenshot(path=str(ROOT / 'tests' / 'out' / 'rc-upgrade.png'))

    # ---- Heart Battle ----
    pg.evaluate("__game.play({ id: 'hb-yard' })"); pg.wait_for_function("__rcState().mode === 'battle'")
    pg.evaluate('__rcStep(4)')
    pg.evaluate("__rcItems.item('bubble')")
    it = through_box(pg)
    check(pg.evaluate('(i) => __rcItems.rarity(i)', it) == 'uncommon', f'Heart Battle: bubble goes up a step ({it})')
    b.close()

check(not errors, f'no JavaScript errors {errors[:3]}')
print('\nALL PASSED' if not fails else f'\n{len(fails)} FAILED')
sys.exit(1 if fails else 0)
