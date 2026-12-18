import base64, pathlib, sys
sys.path.insert(0, 'tests')
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path('.').resolve()
def shot(pg, n): print('B64 ' + n, base64.b64encode(pg.screenshot(type='jpeg', quality=55)).decode())
def wait_res(pg, n=60):
    for i in range(n):
        if pg.evaluate("window.ArcadeMenus && ArcadeMenus.screen()") == 'results': return True
        pg.wait_for_timeout(500)
    return False
START = {'space': "__game.play(SpaceData.SECTORS[0])", 'jungle': "__game.play(__jungleDebug.LEVELS[0])", 'ski': "__game.play({ id: 'bunny' })", 'rc': "__game.play({ id: 't1' })"}
FIN = {'space': "__spaceTest.god(true); __spaceTest.skipToPart2(); __spaceTest.clear(); __spaceTest.boss('big'); __spaceTest.step(4); for (let i=0;i<60;i++){ __spaceTest.hurtBoss(50); __spaceTest.step(0.3);} __spaceTest.step(8)",
       'jungle': "__jungleBot(true, true)", 'ski': "__skiTest.clear(); __skiTest.goTo(__skiState().len - 700, 0); __skiTest.step(6)",
       'rc': "__rcAuto(true); __rcStep(240)"}
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for game in ('space', 'jungle', 'ski', 'rc'):
        for tag, w, h in [('s', 667, 375), ('u', 375, 667)]:
            ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True); pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
            pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300]))
            try:
                pg.goto((ROOT / game / 'index.html').as_uri()); pg.wait_for_timeout(300)
                pg.evaluate("localStorage.clear(); localStorage.setItem('kidsArcade.testSeen', '1')"); pg.reload(); pg.wait_for_timeout(1200)
                if game == 'rc': cm.wait_screen(pg, 'rc-main')
                else: cm.to_title(pg)
                pg.wait_for_timeout(400); shot(pg, f'{game}_{tag}_0title')
                pg.evaluate(START[game]); pg.wait_for_timeout(3000)
                pg.keyboard.press('Escape'); pg.wait_for_timeout(1200); shot(pg, f'{game}_{tag}_1pause')
                print('PAUSE', game, tag, pg.evaluate("window.ArcadeMenus ? ArcadeMenus.screen() : ''"))
                pg.keyboard.press('Escape'); pg.wait_for_timeout(1200)
                pg.evaluate(FIN[game]); ok = wait_res(pg, 120 if game == 'jungle' else 40)
                pg.wait_for_timeout(2200); shot(pg, f'{game}_{tag}_2res')
                print('RES', game, tag, ok)
                items = [i for i in cm.items(pg) if i.get('attr')]
                off = [i['attr'] for i in items if i.get('shown', True) and (i['x'] < -2 or i['x'] + i['w'] > w + 2 or i['y'] < -2 or i['y'] + i['h'] > h + 2)]
                print('OFF', game, tag, off)
            except Exception as e:
                print('EXC', game, tag, str(e)[:300])
                try: shot(pg, f'{game}_{tag}_ERR')
                except Exception: pass
            for e in errs: print('ERR', game, tag, e)
            ctx.close()
    b.close()
print('DONE')
