import base64, pathlib, sys
sys.path.insert(0, 'tests')
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path('.').resolve()
def shot(pg, n): print('B64 ' + n, base64.b64encode(pg.screenshot(type='jpeg', quality=50)).decode())
VIEWS = [('pu', 390, 844), ('tu', 768, 1024), ('ps', 844, 390)]
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for game in ['ski', 'space', 'jungle', 'rc']:
        for tag, w, h in VIEWS:
            ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=1); pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
            pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300]))
            try:
                pg.goto((ROOT / game / 'index.html').as_uri()); pg.wait_for_timeout(300)
                pg.evaluate("localStorage.clear(); localStorage.setItem('kidsArcade.testSeen', '1')"); pg.reload(); pg.wait_for_timeout(1500)
                cm.to_title(pg); pg.wait_for_timeout(1500); shot(pg, f'{game}_{tag}_1title')
                if game == 'rc':
                    for grp in ['grp-races', 'grp-fun', 'grp-car']:
                        cm.tap(pg, grp); pg.wait_for_timeout(1200); shot(pg, f'{game}_{tag}_2{grp}')
                        cm.tap(pg, 'back'); pg.wait_for_timeout(1000)
                else:
                    cm.tap(pg, 'levels'); pg.wait_for_timeout(1500); shot(pg, f'{game}_{tag}_2levels')
                    pg.keyboard.press('Escape'); pg.wait_for_timeout(1000); cm.to_title(pg); pg.wait_for_timeout(800)
                    cm.tap(pg, 'more'); pg.wait_for_timeout(1500); shot(pg, f'{game}_{tag}_3more')
                print('OK', game, tag, pg.evaluate("ArcadeMenus.screen()"))
            except Exception as e:
                print('EXC', game, tag, str(e)[:300])
                try: shot(pg, f'{game}_{tag}_ERR')
                except Exception: pass
            for e in errs: print('ERR', game, tag, e)
            ctx.close()
    b.close()
print('DONE')
