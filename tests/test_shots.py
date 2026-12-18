import pathlib, sys
sys.path.insert(0, 'tests')
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path('.').resolve()
pages = sorted(p.parent.name for p in ROOT.glob('*/index.html') if p.parent.name not in ('tests', 'tools', 'node_modules', 'android', 'server'))
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for tag, w, h in [('ps', 844, 390), ('tu', 768, 1024)]:
        for game in ['.'] + pages:
            ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True); pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append('PE ' + str(e)[:300]))
            pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300]))
            step = 'load'
            try:
                pg.goto((ROOT / game / 'index.html').as_uri()); pg.wait_for_timeout(300)
                pg.evaluate("localStorage.clear(); localStorage.setItem('kidsArcade.testSeen', '1')"); pg.reload(); pg.wait_for_timeout(2500)
                if pg.evaluate("!!(window.__game)"):
                    step = 'title'; cm.to_title(pg); pg.wait_for_timeout(800)
                    step = 'start'
                    try:
                        cm.tap(pg, 'start'); pg.wait_for_timeout(800); cm.into_game(pg)
                    except Exception as e:
                        pass
                    pg.wait_for_timeout(3000)
                    step = 'played'
                print('OK', tag, game, step)
            except Exception as e:
                print('EXC', tag, game, step, str(e)[:200])
            for e in errs: print('ERR', tag, game, e)
            ctx.close()
    b.close()
print('DONE')
