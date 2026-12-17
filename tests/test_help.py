"""The how-to pictures show once, then live behind a ? button (Keith, Dec 17: "it only needs to show it once,
maybe instead of doing it when you play a game, make it a button that you can push for help somewhere like a ?
button"). For every kit game: the first Play shows the controls card; the ? under pause is there while a round
plays (and not over the menus); tapping it brings the card back over the frozen game; one tap and it goes on;
playing again (after a reload) starts straight away with no card.
Run: python3 tests/test_help.py   (or: python3 tests/test_help.py claw feed)
"""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

GAMES = ['bike', 'rc', 'hoops', 'golf', 'archery', 'jungle', 'trail', 'quest', 'space', 'abc', 'fishing', 'piano', 'claw', 'feed', 'bowl', 'ski']
only = sys.argv[1:]
if only: GAMES = [g for g in GAMES if g in only]
state = "__game.state"
VIS = "(() => { const b = document.querySelector('.ar-help'); if (!b || b.hidden) return false; const r = b.getBoundingClientRect(); return r.width > 40 && r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth; })()"
APART = "(() => { const a = document.querySelector('.ar-help').getBoundingClientRect(), p = document.querySelector('.ar-pause').getBoundingClientRect(); return a.top >= p.bottom || a.bottom <= p.top || a.left >= p.right || a.right <= p.left; })()"

def play(pg, game):
    if game == 'rc':
        cm.wait_screen(pg, 'rc-main')                           # (Dec 17: RC opens straight on its main menu, no tap screen)
        cm.click(pg, '[data-menu=free]'); pg.wait_for_timeout(400)
        cm.click(pg, '[data-track]'); pg.wait_for_timeout(500)
    elif cm.is_canvas(pg):
        cm.to_title(pg); pg.wait_for_timeout(600); cm.tap(pg, 'start')
    else:
        pg.mouse.click(500, 300); pg.wait_for_timeout(800)
        for _ in range(4):
            if pg.evaluate(state) == 'play': break
            start = pg.locator('[data-start]:visible, .ar-btn.big:visible').first
            if start.count(): start.evaluate('b => b.click()')
            else: pg.keyboard.press('Enter')
            pg.wait_for_timeout(700)
    pg.wait_for_timeout(500)
    if game == 'quest': pg.evaluate('__questPick(0)'); pg.wait_for_timeout(300)

with sync_playwright() as pw:
    b = pw.chromium.launch()
    for game in GAMES:
        ctx = b.new_context(viewport={'width': 1000, 'height': 600}, has_touch=True); pg = ctx.new_page()
        pg.on('pageerror', lambda e, gm=game: errors.append(f'{gm}: {e}'))
        pg.goto((ROOT / game / 'index.html').as_uri())
        pg.evaluate("localStorage.clear(); localStorage.setItem('kidsArcade.testControls', '1')"); pg.reload(); pg.wait_for_timeout(800)
        check(not pg.evaluate(VIS), f'{game}: no ? over the title / menus')
        play(pg, game)
        check(pg.evaluate(state) == 'play' and pg.locator('.ar-controls').count() == 1, f'{game}: the first Play shows the how-to card')
        pg.touchscreen.tap(500, 300); pg.wait_for_timeout(500)
        check(pg.locator('.ar-controls').count() == 0, f'{game}: one tap closes it')
        check(pg.evaluate(VIS), f'{game}: the ? help button is there while playing')
        check(pg.evaluate(APART), f'{game}: the ? sits apart from the pause button')
        r = pg.evaluate("(() => { const r = document.querySelector('.ar-help').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()")
        pg.touchscreen.tap(r[0], r[1]); pg.wait_for_timeout(400)          # (a real tap on it: nothing may cover it)
        t0 = pg.evaluate('__game.time')
        check(pg.locator('.ar-controls').count() == 1, f'{game}: the ? brings the how-to card back')
        pg.wait_for_timeout(600)
        check(pg.evaluate('__game.time') == t0, f'{game}: the game waits while it is up')
        pg.touchscreen.tap(500, 300); pg.wait_for_timeout(600)
        check(pg.locator('.ar-controls').count() == 0 and pg.evaluate('__game.time') > t0 and pg.evaluate(state) == 'play', f'{game}: one tap and the game goes on')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
        check(pg.evaluate(state) == 'paused' and not pg.evaluate(VIS), f'{game}: no ? over the pause menu')
        # come back another time: no card, straight into the game
        pg.reload(); pg.wait_for_timeout(800)
        play(pg, game)
        check(pg.evaluate(state) == 'play' and pg.locator('.ar-controls').count() == 0, f'{game}: playing again starts straight away (no card)')
        ctx.close()
    # (Dec 17 playtest) a phone held upright: the big "turn me" picture shows and the card waits behind nothing;
    # turned sideways, the card pops up (and the ? hides while it's up, so the card's speaker button never sits on it)
    for game in [x for x in ['fishing', 'abc', 'piano'] if x in GAMES]:
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True); pg = ctx.new_page()
        pg.on('pageerror', lambda e, gm=game: errors.append(f'{gm} (phone): {e}'))
        pg.goto((ROOT / game / 'index.html').as_uri())
        pg.evaluate("localStorage.clear(); localStorage.setItem('kidsArcade.testControls', '1')"); pg.reload(); pg.wait_for_timeout(800)
        play(pg, game); pg.wait_for_timeout(600)
        turn = pg.evaluate("document.body.classList.contains('ar-turnshow')")
        check(pg.evaluate(state) == 'play' and turn and pg.locator('.ar-controls').count() == 0, f'{game} (phone upright): the turn picture shows, the card waits')
        pg.set_viewport_size({'width': 844, 'height': 390}); pg.wait_for_timeout(900)
        check(pg.locator('.ar-controls').count() == 1 and not pg.evaluate("document.body.classList.contains('ar-turnshow')"), f'{game} (turned sideways): now the card pops up')
        check(not pg.evaluate(VIS), f'{game} (turned sideways): no ? under the card')
        pg.touchscreen.tap(422, 200); pg.wait_for_timeout(500)
        check(pg.locator('.ar-controls').count() == 0 and pg.evaluate(VIS), f'{game} (turned sideways): one tap closes it, the ? is back')
        ctx.close()
    b.close()
print('ERRORS', errors)
if errors: fails.append('page errors')
print(f'{len(fails)} failed' if fails else 'ALL PASS')
sys.exit(1 if fails else 0)
