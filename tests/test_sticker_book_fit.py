"""Automated test: the Sticker Book shows a whole spread on every screen shape (Parent corner + sticker book helper).

Run:  python3 tests/test_sticker_book_fit.py
Checks (Dec 17, playtest: on a sideways phone the second page's stickers hid behind the buttons at the bottom):
  * on a sideways phone, a computer, a tablet both ways and an upright phone, every sticker of the open spread
    (both pages) sits fully above the arrows / home buttons, with no scrolling
  * it still holds on the next spread
Screenshots land in tests/out/.
"""
import sys, pathlib
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
url = lambda p: (ROOT / p).as_uri()
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)
SIZES = [('phone sideways', 844, 390, True), ('small phone sideways', 667, 375, True), ('computer', 1280, 800, False),
         ('tablet sideways', 1180, 820, True), ('tablet upright', 820, 1180, True), ('phone upright', 390, 844, True)]
def spread_fits(pg):
    its = cm.items(pg)
    foot = [i for i in its if i['attr'] in ('prev', 'next', 'home')]
    tiles = [i for i in its if i['attr'].startswith('sticker-') or i['attr'].startswith('game-')]
    top = min(i['y'] for i in foot) if foot else 1e9
    bad = [i['attr'] for i in tiles if not i.get('shown', True) or i['y'] + i['h'] > top + 1]
    return len(tiles) >= 5 and not bad, bad, len(tiles)
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for name, w, h, touch in SIZES:
        pg = b.new_page(viewport={'width': w, 'height': h}, is_mobile=touch, has_touch=touch)
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.goto(url('stickers/index.html'))
        pg.evaluate("() => { localStorage.clear(); sessionStorage.setItem('kidsArcade.picked', '1'); }")
        pg.reload(); cm.wait_screen(pg, 'stickers-book'); pg.wait_for_timeout(700)
        ok, bad, n = spread_fits(pg)
        check(ok, f'{name}: the whole spread shows above the buttons ({n} tiles, hidden: {bad})')
        pg.screenshot(path=str(OUT / ('book_fit_' + name.replace(' ', '_') + '.png')))
        cm.tap(pg, 'next'); pg.wait_for_timeout(700)
        ok, bad, n = spread_fits(pg)
        check(ok, f'{name}: the next spread too ({n} tiles, hidden: {bad})')
        pg.close()
    b.close()
check(not errors, f'no JavaScript errors {errors[:3]}')
print(f'\n{len(fails)} FAILED' if fails else '\nALL PASSED')
sys.exit(1 if fails else 0)
