"""Automated test: Bop's sticker calendar (Dec 15, 20-point plan #18).

Run:  python3 tests/test_bop_card.py   (about 1 minute)
* the first finished round of a day = one stamp (a 2nd round the same day, or the "Show me" demo, gives none)
* days needn't be in a row; nothing is lost; the card shows the dates
* 7 stamps = the present: a look only Bop gives, the same for every game + My House; then a new card
* stamps earned while a present waits count for the next card; after all 6 looks: coins
* every player has their own card; the looks stay a secret until you have them
* the screen fits: computer, phone upright + sideways
"""
import sys, json, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)
url = lambda p: (ROOT / p).as_uri()

def play_day(pg, day, times=1):
    pg.evaluate("([d, n]) => { localStorage.setItem('kidsArcade.testDay', d); for (let i = 0; i < n; i++) Arcade.daily.report('hoops', { win: false }); }", [day, times])
card = lambda pg: pg.evaluate('Arcade.daily.card()')
def open_card(pg):
    pg.reload(); cm.wait_screen(pg, 'hub'); cm.tap(pg, 'daily'); cm.wait_screen(pg, 'hub-daily')

with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={'width': 1280, 'height': 800}); pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(url('index.html')); pg.evaluate('localStorage.clear()'); pg.reload(); cm.wait_screen(pg, 'hub')
    check(card(pg)['n'] == 0, 'a new player: an empty card')
    play_day(pg, '2027-01-04', 3)
    check(card(pg)['n'] == 1, 'three rounds on one day = one stamp')
    pg.evaluate("localStorage.setItem('kidsArcade.testDay', '2027-01-05'); Arcade.demoOn = true; Arcade.daily.report('hoops', {}); Arcade.demoOn = false")
    check(card(pg)['n'] == 1, 'the "Show me" demo gives no stamp')
    for d in ('2027-01-06', '2027-01-15'): play_day(pg, d)
    c = card(pg); check(c['n'] == 3 and c['days'] == ['2027-01-04', '2027-01-06', '2027-01-15'], f'skipping days loses nothing ({c})')
    open_card(pg)
    s = pg.evaluate("ArcadeMenus.current().rows[1].items.map(i => [i.attr, (i.meta[0] || {}).text || '', !!i.picked])")
    check([x[1] for x in s] == ['4', '6', '15', '', '', '', ''] and s[2][2], f'the card: 7 spots, the date under each stamp, the new one lit ({s})')
    pg.screenshot(path=str(OUT / 'bop_card.png'))
    cm.tap(pg, 'stamp-0'); pg.wait_for_timeout(200)
    check(cm.screen(pg) == 'hub-daily', 'tapping a card that is not full only talks')
    check(pg.evaluate("Arcade.looks.owned('hat').length") == 0, "Bop's looks are a secret until you have them")
    for d in range(16, 20): play_day(pg, f'2027-01-{d}')
    check(card(pg)['full'], '7 stamps: the card is full')
    play_day(pg, '2027-01-20')
    open_card(pg); pg.screenshot(path=str(OUT / 'bop_card_full.png'))
    # (a game + My House this player already has a save in)
    pg.evaluate("(() => { const d = Arcade.store.load(); d.games = d.games || {}; d.games.jungle = { levels: {}, looks: { best: 0, got: [], fresh: [], hat: null, trail: null } }; d.house = d.house || { placed: {} }; Arcade.store.save(); })()")
    cm.tap(pg, 'stamp-6'); cm.wait_screen(pg, 'hub-present'); pg.wait_for_timeout(500)
    pg.screenshot(path=str(OUT / 'bop_present.png'))
    d = pg.evaluate("Arcade.store.load().bop")
    check(d['looks'] == ['antenna'] and d['opened'] == 1, f'the present: the Bop star band ({d})')
    check(card(pg)['n'] == 1 and card(pg)['days'] == ['2027-01-20'], 'the 8th stamp is already on the next card')
    cm.tap(pg, 'wear'); cm.wait_screen(pg, 'hub')
    w = pg.evaluate("[Arcade.store.load().games.jungle.looks.hat, Arcade.store.load().house.wear.hat]")
    check(w == ['antenna', 'antenna'], f'"Wear it!" puts it on in the games and My House ({w})')
    # in a game that was never played before
    pg.goto(url('feed/index.html')); cm.to_title(pg)
    check(pg.evaluate("__game.save.looks.got.includes('antenna')"), 'a game played for the first time has it too')
    cm.tap(pg, 'looks'); cm.wait_screen(pg, 'looks')
    check(cm.find(pg, 'look-antenna') and not cm.find(pg, 'look-antenna')['locked'] and not cm.find(pg, 'look-propeller'), 'the Looks screen shows it, and only it')
    cm.tap_shown(pg, 'look-antenna'); pg.wait_for_timeout(300)
    check(pg.evaluate('__game.looks.hat') == 'antenna', 'and it can be worn'); pg.screenshot(path=str(OUT / 'bop_looks.png'))
    pg.goto(url('house/index.html')); cm.wait_screen(pg, 'house'); cm.tap(pg, 'looks'); cm.wait_screen(pg, 'house-looks')
    check(cm.find(pg, 'hat-antenna')['picked'] and not cm.find(pg, 'hat-catears'), 'My House: worn there too')
    pg.goto(url('index.html')); cm.wait_screen(pg, 'hub')
    # all the presents, then coins
    got = []
    for k in range(6):
        for i in range(7): play_day(pg, f'2027-{2 + k:02d}-{i + 1:02d}')
        r = pg.evaluate("(() => { const r = Arcade.daily.openCard(); return r.look ? r.look.id : r.coins; })()"); got.append(r)
    check(got == ['confetti', 'propeller', 'clouds', 'catears', 'rainbowpaint', 5], f'one look a card, then coins ({got})')
    check(pg.evaluate('Arcade.daily.openCard()') is None, "a present can't be opened twice")
    check(pg.evaluate("Arcade.looks.BOP.every(id => Arcade.looks.find(id).bop) && Arcade.looks.roadOf('bike').every(r => !r.bop)"), 'none of them is on the Star Road')
    # each player their own card
    pg.evaluate("Arcade.profiles.add({ name: 'B', pet: 'dog', color: '#118ab2', age: 'little' })"); 
    ids = pg.evaluate("Arcade.profiles.list().map(p => p.id)")
    pg.evaluate("id => { Arcade.profiles.use(id); sessionStorage.setItem('kidsArcade.picked', '1'); }", ids[-1]); pg.reload(); cm.wait_screen(pg, 'hub')
    check(card(pg)['n'] == 0 and len(ids) == 2, 'another player has a card of their own')
    ctx.close()

    # ---- phones ----
    for name, vp in (('up', {'width': 390, 'height': 844}), ('side', {'width': 844, 'height': 390})):
        ctx = b.new_context(viewport=vp, has_touch=True, is_mobile=True); pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.goto(url('index.html')); pg.evaluate('localStorage.clear()'); pg.reload(); cm.wait_screen(pg, 'hub')
        for i in range(7): play_day(pg, f'2027-01-{i + 1:02d}')
        open_card(pg); pg.screenshot(path=str(OUT / f'bop_card_{name}.png'))
        it = [cm.find(pg, f'stamp-{i}') for i in range(7)]
        check(all(i and i['x'] >= 0 and i['x'] + i['w'] <= vp['width'] + 1 and min(i['w'], i['h']) >= 40 for i in it), f'phone {name}: all 7 spots are on the screen, big enough ({round(it[0]["w"])} x {round(it[0]["h"])})')
        cm.tap_shown(pg, 'stamp-6', touch=True); cm.wait_screen(pg, 'hub-present'); pg.wait_for_timeout(400); pg.screenshot(path=str(OUT / f'bop_present_{name}.png'))
        check(cm.find(pg, 'wear')['shown'], f'phone {name}: a finger opens the present')
        ctx.close()
    b.close()
check(not errors, f'no JavaScript errors {errors[:3]}')
print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
sys.exit(1 if fails else 0)
