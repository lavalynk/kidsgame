import base64, pathlib, sys
sys.path.insert(0, 'tests')
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path('.').resolve()
def shot(pg, n): print('B64 ' + n, base64.b64encode(pg.screenshot(type='jpeg', quality=55)).decode())
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for tag, w, h in [('ps', 844, 390), ('tw', 1024, 768)]:
        ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300]))
        try:
            pg.goto((ROOT / 'space' / 'index.html').as_uri()); pg.wait_for_timeout(300)
            pg.evaluate("localStorage.clear(); localStorage.setItem('kidsArcade.testSeen', '1')"); pg.reload(); pg.wait_for_timeout(1500)
            cm.to_title(pg); pg.wait_for_timeout(700); cm.tap(pg, 'start'); pg.wait_for_timeout(800); cm.into_game(pg); pg.wait_for_timeout(1500)
            pg.evaluate("__game.play(SpaceData.ENDLESS)"); pg.wait_for_timeout(2500)
            for i in range(20):
                if pg.evaluate("ArcadeMenus.screen()") == 'results': break
                pg.evaluate("__spaceTest.bonk(); __spaceTest.step(1.5)"); pg.wait_for_timeout(200)
            pg.wait_for_timeout(3000); shot(pg, f'end_{tag}')
            print('RES', tag, pg.evaluate("ArcadeMenus.screen()"), pg.evaluate("__game.state"))
        except Exception as e:
            print('EXC', tag, str(e)[:300])
            try: shot(pg, f'end_{tag}_ERR')
            except Exception: pass
        for e in errs: print('ERR', tag, e)
        ctx.close()
    b.close()
print('DONE')
