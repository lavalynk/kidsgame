"""Scratch (not for main): Turbo Bike look-around shots."""
import sys, json, pathlib, base64
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
errs = []
def shot(pg, name):
    print(f'B64|{name}|' + base64.b64encode(pg.screenshot(type='jpeg', quality=50)).decode())
def info(pg, tag):
    print('INFO', tag, pg.evaluate("({s: ArcadeMenus.screen(), items: ArcadeMenus.list().map(i => i.attr)})"))
def fresh(pg, data=None, age='big'):
    pg.goto((ROOT / 'bike' / 'index.html').as_uri())
    prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': age}]}
    save = {'games': {'bike': {'levels': {}, 'best': 0, 'unlocked': [], 'data': data or {}, 'achievements': []}}}
    pg.evaluate("([p, s]) => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); localStorage.setItem('kidsArcade.v1', s); }", [json.dumps(prof), json.dumps(save)])
    pg.reload(); pg.wait_for_timeout(600); cm.to_title(pg)
with sync_playwright() as p:
    b = p.chromium.launch()
    for sz, (w, h) in {'side': (844, 390), 'tab': (1180, 820)}.items():
        ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True)
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        try:
            fresh(pg, {'wallet': 300}); pg.wait_for_timeout(500); info(pg, sz); shot(pg, f'title-{sz}')
            pg.evaluate("ArcadeMenus.tap('shop')") if False else None
            for scr in ['shop', 'garage']:
                fresh(pg, {'wallet': 300, 'owned': ['bike:magnet', 'pattern:hearts', 'rim:#4cc9f0'], 'bike': 'magnet', 'look': {'pattern': 'hearts', 'rim': '#4cc9f0'}}); cm.tap(pg, scr); pg.wait_for_timeout(900); info(pg, scr); shot(pg, f'{scr}-{sz}')
                if scr == 'shop':
                    cm.scroll_to(pg, 'rim-ffd166'); pg.wait_for_timeout(400); shot(pg, f'shop2-{sz}')
            fresh(pg, {'bike': 'monster', 'owned': ['bike:monster'], 'look': {'pattern': 'zigzag', 'rim': '#ffd166', 'paint': '#06d6a0'}}); cm.tap(pg, 'start'); cm.into_game(pg)
            pg.wait_for_function('__bikeState().countdown <= 0', timeout=8000)
            pg.keyboard.down('ArrowRight'); pg.wait_for_timeout(1800); shot(pg, f'race1-{sz}')
            pg.keyboard.down('Space'); pg.wait_for_timeout(1500); shot(pg, f'race2-{sz}'); pg.keyboard.up('Space')
            pg.wait_for_function('__bikeState().bike.air', timeout=15000, polling=20); pg.keyboard.press('Enter'); pg.wait_for_timeout(250); shot(pg, f'trick-{sz}')
            pg.wait_for_function('__bikeState().finished', timeout=40000, polling=200); pg.keyboard.up('ArrowRight')
            cm.wait_screen(pg, 'results'); pg.wait_for_timeout(1500); info(pg, 'results'); shot(pg, f'results-{sz}')
        except Exception as e:
            print('FAIL', sz, repr(e)[:400])
        ctx.close()
    b.close()
print('ERRORS', errs)
