""""Show me" how to play (Nov 24, new plan point 6). The first time a player starts a game, the real game plays itself
for a few seconds while a see-through hand does the moves (pulls the ball, the bow, putts, taps the right bubble;
part 2: two hands press the on-screen buttons at once in Turbo Bike, Jungle Jump, Treasure Trail, Fishing Frenzy;
part 3: Mini RC Racers, Potion Quest (the left finger walks), Space Defender (one finger slides the ship);
part 4: Piano Star (the glowing keys; both hands in a two-hands song; a little tune in Free Play)),
then "Your turn!" and the round starts fresh. Nothing the demo does is saved. The Help and Pause screens have a
Show me button, a tap or a key skips it, and the 2nd time it doesn't come by itself.
Screenshots in tests/out/showme/.  Run: python3 tests/test_showme.py   (or: python3 tests/test_showme.py hoops golf)
"""
import sys, pathlib, json
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out' / 'showme'; OUT.mkdir(parents=True, exist_ok=True)
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

# each game: its state hook + "did the demo do something?" (scored / putted / answered)
GAMES = {
    'hoops':   ('__hoopsState()',   lambda s: s['score'] > 0),
    'golf':    ('__golfState()',    lambda s: s['strokes'] > 0),
    'archery': ('__archeryState()', lambda s: s['shots'] > 0),
    'abc':     ('__abcState()',     lambda s: s['score'] > 0),
    # part 2 (Nov 24): the button games, two hands at once
    'bike':    ('__bikeState()',    lambda s: s['bike']['x'] > 700),
    'jungle':  ('__jungleState()',  lambda s: s['x'] > 600),
    'trail':   ('__trailState()',   lambda s: s['room'] > 0 or s['x'] > 400),
    'fishing': ('__fishingState()', lambda s: s['phase'] in ('reeling', 'caught') or s['caught'] > 0),
    # part 3 (Nov 24): RC (gas + gift on the right, steering on the left), Potion Quest (the left finger walks,
    # the right thumb bonks + casts), Space Defender (one finger slides: the ship flies and fires)
    'rc':      ('__rcState()',      lambda s: s['player']['progress'] > 700),
    'quest':   ('__questState()',   lambda s: s['poofed'] > 0 or s['x'] > 600),
    'space':   ('__spaceState()',   lambda s: s['score'] > 0 or abs(s['y'] - 270) > 60),
    # part 4 (Nov 24): Piano Star (the hand taps the glowing keys; two-hands songs + Free Play below)
    'piano':   ('__pianoState()',   lambda s: s['idx'] > 0 or s['freeCount'] > 0),
    # (Nov 29: Feed the Animals: the hand drags the wanted food into a mouth)
    'feed':    ('__feedState()',    lambda s: s['fed'] > 0),
    # (Dec 6: Bowling Buddies: the hand flicks the ball up the lane)
    'bowl':    ('__bowlState()',    lambda s: s['pinsDown'] > 0 or s['state'] != 'aim'),
    # (Dec 15: Snowy Slopes: the hand leans left + right)
    'ski':     ('__skiState()',     lambda s: abs(s['you']['x']) > 30 or s['hops'] > 0),
}
TWO_HANDS = {'bike': True, 'jungle': True, 'trail': False, 'fishing': False, 'rc': True, 'quest': True}   # True = both thumbs press at the same moment
FREE_LEFT = {'quest'}          # (the walking finger may go a little past the middle of the screen)

RC_MAIN = {'rc-main'} | cm.RC_PAGES          # (RC's main menu + its 3 pages, Nov 30)
def is_rc(pg): return pg.evaluate("location.pathname").endswith('rc/index.html')
def to_help(pg):
    """The Help screen (RC: on its own main menu)."""
    if is_rc(pg) and cm.screen(pg) not in RC_MAIN: cm.tap(pg, 'start'); cm.wait_screen(pg, 'rc-main')
    cm.tap(pg, 'help'); cm.wait_screen(pg, 'help')

def play(pg, touch=False):
    """Press Play on the title screen (RC: its own main menu, then Free Play -> the first track)."""
    if cm.screen(pg) not in RC_MAIN: cm.tap(pg, 'start', touch=touch)
    if is_rc(pg):
        cm.wait_screen(pg, 'rc-main'); cm.tap(pg, 'menu-free', touch=touch)
        cm.wait_screen(pg, 'rc-tracks-free'); cm.tap(pg, 'track-t1', touch=touch)
only = sys.argv[1:]
names = [g for g in GAMES if not only or g in only]
SAVES = "JSON.stringify(Object.keys(localStorage).filter(k => !/showme|parent/.test(k)).sort().map(k => [k, localStorage.getItem(k)]))"

def open_game(b, game, flag=True, vp=(1000, 600), mobile=False):
    ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, has_touch=True, is_mobile=mobile)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e, gm=game: errors.append(f'{gm}: {e}'))
    pg.goto((ROOT / game / 'index.html').as_uri())
    pg.evaluate("localStorage.clear()" + ("; localStorage.setItem('kidsArcade.testShowMe', '1')" if flag else ''))
    pg.reload(); pg.wait_for_timeout(800)
    cm.to_title(pg); pg.wait_for_timeout(500)
    return ctx, pg

def demo(pg): return pg.evaluate('__showMe()')

with sync_playwright() as pw:
    b = pw.chromium.launch()
    for game in names:
        hook, did = GAMES[game]
        ctx, pg = open_game(b, game)
        saves = pg.evaluate(SAVES)
        play(pg); pg.wait_for_timeout(300)
        d = demo(pg)
        check(d['on'] and pg.locator('.ar-controls').count() == 0, f'{game}: the first Play starts "Show me" (no controls card)')
        # watch it: the hand moves and presses, the game really plays
        spots, pressed, acted, shot = set(), False, False, False
        lefts, both, bad = 0, False, set()
        def note(d):
            if d['left']: spots.add((round(d['left']['x']), round(d['left']['y'])))
            if d['left'] and d['left']['pressing']:
                note.lefts += 1; note.both = note.both or bool(d['hand'] and d['hand']['pressing'])
                l = d['left']
                if not (0 <= l['x'] <= pg.viewport_size['width'] / 2) and game not in FREE_LEFT: bad.add(f'{game}: the left hand stays on the left ({l})')
            if d['hand']:
                spots.add((round(d['hand']['x']), round(d['hand']['y'])))
                note.pressed = note.pressed or d['hand']['pressing']
                h = d['hand']; vw = pg.viewport_size
                if not (0 <= h['x'] <= vw['width'] and 0 <= h['y'] <= vw['height']): bad.add(f'{game}: the hand stays on the screen ({h})')
        note.lefts, note.both, note.pressed = 0, False, False
        # (Dec 17) the page itself writes down where the hands are on every frame, so a slow look from here
        # (a screenshot can take a second or more on the test computers) can't miss the hand's moves
        pg.evaluate("""(() => { window.__demoLog = []; const rec = () => { const d = __showMe();
            if (!d.on || d.ending || __demoLog.length > 20000) return;
            __demoLog.push({ hand: d.hand, left: d.left }); requestAnimationFrame(rec); }; rec(); })()""")
        for i in range(100):
            d = demo(pg)
            if not d['on'] or d['ending']: break
            note(d)
            acted = acted or did(pg.evaluate(hook))
            if d['hand'] and d['hand']['pressing'] and not shot: pg.screenshot(path=str(OUT / f'{game}.png')); shot = True
            pg.wait_for_timeout(110)
        for d in pg.evaluate('window.__demoLog || []'): note(d)
        lefts, both, pressed = note.lefts, note.both, note.pressed
        for what in sorted(bad)[:3]: check(False, what)
        check(len(spots) > (1 if game in TWO_HANDS else 3) and pressed, f'{game}: the see-through hand moves and presses ({len(spots)} spots)')
        check(acted, f'{game}: the game really plays in the demo ({game} did something)')
        if game in TWO_HANDS:
            check(lefts > 0, f'{game}: the left hand presses the left buttons too')
            if TWO_HANDS[game]: check(both, f'{game}: both hands press at the same moment (hold + tap)')
        pg.wait_for_function('__showMe().ending', timeout=12000)
        check(pg.locator('.ar-demo.done .ar-demo-turn').is_visible(), f'{game}: "Your turn!" shows at the end')
        pg.screenshot(path=str(OUT / f'{game}_turn.png'))
        t0 = pg.evaluate('__game.time'); pg.wait_for_timeout(400)
        check(pg.evaluate('__game.time') == t0 or not demo(pg)['on'], f'{game}: the game waits while "Your turn!" shows')
        pg.wait_for_function('!__showMe().on', timeout=5000); pg.wait_for_timeout(200)
        s = pg.evaluate(hook)
        check(pg.evaluate('__game.state') == 'play' and pg.evaluate('__game.time') < 1.5 and not did(s),
              f'{game}: then the round starts fresh')
        check(pg.locator('.ar-demo').count() == 0 and not pg.evaluate('__game.demo'), f'{game}: the hand is gone')
        check(pg.evaluate(SAVES) == saves, f'{game}: nothing the demo did was saved')
        check(demo(pg)['seen'], f'{game}: remembered as seen (for this player)')
        # Pause -> Show me; a tap skips it
        pg.keyboard.press('Escape'); cm.wait_screen(pg, 'pause')
        check(cm.find(pg, 'showme') is not None, f'{game}: the Pause screen has a Show me button')
        cm.tap(pg, 'showme'); pg.wait_for_timeout(700)
        check(demo(pg)['on'] and not pg.evaluate('ArcadeMenus.isOpen'), f'{game}: Show me (pause) plays the demo')
        pg.touchscreen.tap(500, 300); pg.wait_for_timeout(150)
        check(demo(pg)['ending'], f'{game}: a tap skips to "Your turn!"')
        pg.wait_for_function('!__showMe().on', timeout=3000)
        check(pg.evaluate('__game.state') == 'play', f'{game}: and the game goes')
        # a key skips it too, and isn't a game key
        pg.evaluate('__game.showMe()'); pg.wait_for_timeout(300)
        pg.keyboard.press('Space'); pg.wait_for_timeout(100)
        check(demo(pg)['ending'], f'{game}: a key skips it too')
        pg.wait_for_function('!__showMe().on', timeout=3000)
        # 2nd time: no demo by itself; the Help screen has Show me
        pg.reload(); pg.wait_for_timeout(800); cm.to_title(pg); pg.wait_for_timeout(400)
        to_help(pg)
        check(cm.find(pg, 'showme') is not None, f'{game}: the Help screen has a Show me button')
        cm.tap(pg, 'ok'); cm.wait_screen(pg)
        play(pg); pg.wait_for_timeout(400)
        check(not demo(pg)['on'] and pg.evaluate('__game.state') == 'play', f'{game}: the 2nd time Play goes straight in')
        ctx.close()
        # Help -> Show me, on a fresh player
        ctx, pg = open_game(b, game, flag=False)
        to_help(pg); cm.tap(pg, 'showme'); pg.wait_for_timeout(600)
        check(demo(pg)['on'] and pg.evaluate('__game.state') == 'play', f'{game}: Show me (help) plays the demo')
        ctx.close()
    # one thumb (little kids): only the right hand, on the one big button; the game still plays
    for game in [x for x in names if x in TWO_HANDS]:
        hook, did = GAMES[game]
        ctx = b.new_context(viewport={'width': 800, 'height': 400}, has_touch=True, is_mobile=True)
        pg = ctx.new_page()
        pg.on('pageerror', lambda e, gm=game: errors.append(f'{gm} (one thumb): {e}'))
        pg.goto((ROOT / game / 'index.html').as_uri())
        pg.evaluate("""localStorage.clear(); localStorage.setItem('kidsArcade.testShowMe', '1');
          localStorage.setItem('kidsArcade.profiles', JSON.stringify({active: 'p1', list: [{id: 'p1', name: '', pet: 'cat', color: '#ef476f', thumb: true}]}))""")
        pg.reload(); pg.wait_for_timeout(800); cm.to_title(pg); pg.wait_for_timeout(400)
        play(pg, touch=True); pg.wait_for_timeout(300)
        if pg.evaluate("document.body.classList.contains('ar-turnshow')"): pg.click('.ar-turnok')
        acted, lefty, pressed = False, False, False
        for i in range(110):
            d = demo(pg)
            if not d['on'] or d['ending']: break
            lefty = lefty or bool(d['left'])
            pressed = pressed or bool(d['hand'] and d['hand']['pressing'])
            acted = acted or did(pg.evaluate(hook))
            pg.wait_for_timeout(100)
        check(pg.evaluate('__game.oneThumb') and pressed and not lefty, f'{game} (one thumb): only the right hand, and it presses')
        check(acted, f'{game} (one thumb): the game really plays in the demo')
        pg.screenshot(path=str(OUT / f'{game}_thumb.png'))
        ctx.close()
    # a computer without touch: key pictures, the left hand's on the left, the right hand's on the right
    if not only or 'bike' in only:
        ctx = b.new_context(viewport={'width': 1000, 'height': 600})
        pg = ctx.new_page()
        pg.goto((ROOT / 'bike' / 'index.html').as_uri())
        pg.evaluate("localStorage.clear(); localStorage.setItem('kidsArcade.testShowMe', '1')")
        pg.reload(); pg.wait_for_timeout(800); cm.to_title(pg); pg.wait_for_timeout(400)
        cm.tap(pg, 'start'); pg.wait_for_timeout(2600)
        caps = pg.evaluate("[...document.querySelectorAll('.ar-keycap')].map(e => { const r = e.getBoundingClientRect(); return [e.dataset.key, r.left, r.right, r.bottom]; })")
        side = {k: (l + r) / 2 for k, l, r, bt in caps}
        check(len(caps) == 4 and side['ArrowUp'] < 500 and side['ArrowDown'] < 500 and side['Space'] > 500 and side['ArrowRight'] > 500,
              f'computer: key pictures for both hands, on their sides ({caps})')
        check(all(0 <= l and r <= 1000 and bt <= 600 for k, l, r, bt in caps), 'computer: the key pictures fit on the screen')
        pg.screenshot(path=str(OUT / 'bike_keys.png'))
        ctx.close()
    # Piano Star: a two-hands song = the left hand taps the left-hand notes too; Free Play = a little tune
    if not only or 'piano' in only:
        ctx, pg = open_game(b, 'piano')
        for lv, want in [("{id: 'h-buns'}", 'h-buns'), ("{id: 'free', free: true}", 'free')]:
            pg.evaluate(f'__game.showMe({lv})'); pg.wait_for_timeout(200)
            lefts, rights, played = set(), set(), 0
            for i in range(90):
                d = demo(pg)
                if not d['on'] or d['ending']: break
                if d['left'] and d['left']['pressing']: lefts.add(round(d['left']['x']))
                if d['hand'] and d['hand']['pressing']: rights.add(round(d['hand']['x']))
                s = pg.evaluate('__pianoState()')
                played = max(played, s['idx'] if want != 'free' else s['freeCount'])
                if i == 30: pg.screenshot(path=str(OUT / f'piano_{want}.png'))
                pg.wait_for_timeout(90)
            if want == 'free':
                check(played >= 6 and rights and not lefts, f'piano free play: the hand plays a little tune ({played} notes)')
            else:
                check(played >= 5 and lefts and rights and min(lefts) < min(rights),
                      f'piano two hands: the left hand plays the low notes, the right hand the high ones ({played} steps, L {sorted(lefts)[:3]}, R {sorted(rights)[:3]})')
            pg.wait_for_function('!__showMe().on', timeout=6000); pg.wait_for_timeout(200)
            s = pg.evaluate('__pianoState()')
            check(s['song'] == want and s['idx'] == 0 and s['freeCount'] == 0, f'piano {want}: then it starts fresh, nothing counted')
        ctx.close()
    # robots (headless tests) never get it by themselves
    ctx, pg = open_game(b, 'hoops', flag=False)
    cm.tap(pg, 'start'); pg.wait_for_timeout(400)
    check(not demo(pg)['on'], 'headless tests without the flag: no demo by itself')
    ctx.close()
    # a phone held sideways: the hand + "Your turn!" fit
    if not only or 'hoops' in only:
        ctx, pg = open_game(b, 'hoops', vp=(740, 360), mobile=True)
        cm.tap(pg, 'start', touch=True); pg.wait_for_timeout(1800)
        pg.screenshot(path=str(OUT / 'phone.png'))
        h = demo(pg)['hand']
        check(h is not None and 0 <= h['x'] <= 740 and 0 <= h['y'] <= 360, f'phone: the hand is on the screen ({h})')
        pg.wait_for_function('__showMe().ending', timeout=12000)
        box = pg.evaluate("(() => { const r = document.querySelector('.ar-demo-turn').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })()")
        check(box[0] >= 0 and box[1] >= 0 and box[2] <= 740 and box[3] <= 360, f'phone: "Your turn!" fits ({box})')
        pg.screenshot(path=str(OUT / 'phone_turn.png'))
        ctx.close()
    b.close()
if errors: print('JS errors:', errors[:5])
print(f'{len(fails)} failed' if fails else 'ALL PASSED')
sys.exit(1 if fails or errors else 0)
