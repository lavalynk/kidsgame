import base64, pathlib, sys
sys.path.insert(0, 'tests')
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path('.').resolve()
def shot(pg, n): print('B64 ' + n, base64.b64encode(pg.screenshot(type='jpeg', quality=55)).decode())
def wait_res(pg, n=40):
    for i in range(n):
        if pg.evaluate("window.ArcadeMenus && ArcadeMenus.screen()") == 'results': return True
        pg.wait_for_timeout(500)
    return False
PLAN = {
 #'ski': ["__skiTest.clear(); __skiTest.goTo(__skiState().len - 700, 0)", "__skiTest.step(6)"],
 #'space': ["__spaceTest.god(true); __spaceTest.skipToPart2(); __spaceTest.clear(); __spaceTest.boss('big')", "__spaceTest.step(4); for (let i=0;i<60;i++){ __spaceTest.hurtBoss(50); __spaceTest.step(0.3);} __spaceTest.step(8)"],
 'jungle': ["__jungleBot(true, true)", ""],
}
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for game, (a1, a2) in PLAN.items():
        for tag, w, h, touch in [('ps', 844, 390, True), ('tw', 1024, 768, True)]:
            ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch); pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
            pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300]))
            try:
                pg.goto((ROOT / game / 'index.html').as_uri()); pg.wait_for_timeout(300)
                pg.evaluate("localStorage.clear(); localStorage.setItem('kidsArcade.testSeen', '1')"); pg.reload(); pg.wait_for_timeout(1500)
                cm.to_title(pg); pg.wait_for_timeout(700); cm.tap(pg, 'start'); pg.wait_for_timeout(800); cm.into_game(pg); pg.wait_for_timeout(2500)
                pg.evaluate(a1); pg.wait_for_timeout(500)
                if a2: pg.evaluate(a2)
                ok = wait_res(pg, 120 if game == 'jungle' else 40)
                pg.wait_for_timeout(2500); shot(pg, f'{game}_{tag}_res')
                print('RES', game, tag, ok, pg.evaluate("window.ArcadeMenus ? ArcadeMenus.screen() : ''"), pg.evaluate("window.__game ? __game.state : ''"))
            except Exception as e:
                print('EXC', game, tag, str(e)[:300])
                try: shot(pg, f'{game}_{tag}_ERR')
                except Exception: pass
            for e in errs: print('ERR', game, tag, e)
            ctx.close()
    b.close()
print('DONE')
