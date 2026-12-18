"""Automated test: the privacy page (Parent corner helper, Dec 18 launch build).

Run:  python3 tests/test_privacy_page.py
Checks:
  * privacy.html opens, says the main points, and has no links, scripts or pictures from anywhere else
  * it fits a small upright phone and a tablet held sideways (no sideways scrolling, text big enough)
  * its back arrow goes to the Parent corner
  * the Parent corner's Help tab has a Privacy button that opens it
"""
import sys, pathlib, re
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
url = lambda p: (ROOT / p).as_uri()
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

html = (ROOT / 'privacy.html').read_text()
outside = [u for u in re.findall(r'(?:href|src)="([^"]+)"', html) if re.match(r'(?:[a-z]+:)?//', u)]
check(not outside, f'no links, scripts or pictures from other sites ({outside})')
check('<script' not in html, 'the page runs no scripts')
for words in ['stays on this device', 'No accounts, no ads', 'Friends button', 'Names are never sent', 'Report a problem']:
    check(words in html, f'it says: {words}')
for words in ['first name', '12 letters', 'nickname']:
    check(words not in html, f'it no longer says: {words} (names stopped going between phones on Dec 18)')

with sync_playwright() as pw:
    b = pw.chromium.launch()
    for (w, h) in [(320, 568), (1180, 820)]:
        pg = b.new_page(viewport={'width': w, 'height': h}); pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.goto(url('privacy.html'))
        sw = pg.evaluate('document.documentElement.scrollWidth')
        check(sw <= w, f'{w}x{h}: no sideways scrolling ({sw})')
        small = pg.evaluate("Math.min(...[...document.querySelectorAll('p, li')].map(e => parseFloat(getComputedStyle(e).fontSize)))")
        check(small >= 15, f'{w}x{h}: the words are at least 15px ({small})')
        pg.close()

    pg = b.new_page(viewport={'width': 1024, 'height': 700}); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(url('privacy.html'))
    pg.evaluate("sessionStorage.setItem('kidsArcade.parentOK', '1'); sessionStorage.setItem('kidsArcade.picked', '1')")
    pg.click('[data-back]'); pg.wait_for_url('**/parent/index.html', timeout=5000)
    check(pg.url.endswith('/parent/index.html'), 'the back arrow opens the Parent corner')
    cm.wait_screen(pg, 'parent')
    cm.tap(pg, 'help'); pg.wait_for_timeout(400)
    check(cm.find(pg, 'privacy') is not None, 'Help: a Privacy button')
    cm.tap_shown(pg, 'privacy'); pg.wait_for_url('**/privacy.html', timeout=5000)
    check(pg.url.endswith('/privacy.html'), 'the Privacy button opens the privacy page')
    b.close()

check(not errors, f'no page errors ({errors[:3]})')
print(f'\n{len(fails)} FAILED' if fails else '\nALL PASSED')
sys.exit(1 if fails else 0)
