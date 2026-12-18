import base64, pathlib, sys, json
sys.path.insert(0, 'tests')
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path('.').resolve()
def shot(pg, n):
    print('B64 ' + n, base64.b64encode(pg.screenshot(type='jpeg', quality=50)).decode())
GAMES = sys.argv[1].split(',') if len(sys.argv) > 1 else ['space', 'ski', 'jungle', 'rc']
VPS = [('pu', 390, 844, True), ('ps', 844, 390, True), ('tw', 1024, 768, True), ('tu', 768, 1024, True), ('pc', 1366, 768, False)]
AUTO = {'jungle': "__jungleBot && __jungleBot(true, false)", 'rc': "__rcAuto(true)", 'space': "__spaceTest && __spaceTest.kid && __spaceTest.kid(true, 3)",
        'ski': ""}
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for game in GAMES:
        for tag, w, h, touch in VPS:
            ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch and w < 900)
            pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e)[:300]))
            pg.on('console', lambda m: m.type == 'error' and errs.append('CONSOLE ' + m.text[:300]))
            try:
                pg.goto((ROOT / game / 'index.html').as_uri()); pg.wait_for_timeout(300)
                pg.evaluate("localStorage.clear(); localStorage.setItem('kidsArcade.testSeen', '1')"); pg.reload(); pg.wait_for_timeout(1800)
                n = f'{game}_{tag}'
                shot(pg, n + '_0start')
                cm.to_title(pg); pg.wait_for_timeout(900); shot(pg, n + '_1title')
                if game == 'rc':
                    cm.tap(pg, 'race'); pg.wait_for_timeout(1500)
                else:
                    if cm.find(pg, 'levels'):
                        cm.tap(pg, 'levels'); pg.wait_for_timeout(1000); shot(pg, n + '_2levels'); cm.tap(pg, 'back'); pg.wait_for_timeout(700)
                    cm.tap(pg, 'start'); pg.wait_for_timeout(800); shot(pg, n + '_3after_play'); cm.into_game(pg)
                pg.wait_for_timeout(1500)
                if AUTO[game]: pg.evaluate(AUTO[game])
                for i in range(3):
                    pg.wait_for_timeout(2500); shot(pg, f'{n}_4play{i}')
                pg.keyboard.press('Escape'); pg.wait_for_timeout(900); shot(pg, n + '_5pause')
                print('SCREEN', n, pg.evaluate("window.ArcadeMenus ? ArcadeMenus.screen() : ''"), pg.evaluate("window.__game ? __game.state : ''"))
            except Exception as e:
                print('EXC', game, tag, str(e)[:300])
                try: shot(pg, f'{game}_{tag}_ERR')
                except Exception: pass
            for e in errs: print('ERR', game, tag, e)
            ctx.close()
    b.close()
