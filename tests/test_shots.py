import base64, pathlib, sys, json
sys.path.insert(0, 'tests')
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path('.').resolve()
def shot(pg, n): print('B64 ' + n, base64.b64encode(pg.screenshot(type='jpeg', quality=55)).decode())
FIND = """(g) => { for (let i = 0; i < 120; i++) { const d = new Date(Date.UTC(2026, 11, 1) + i * 864e5).toISOString().slice(0, 10);
  localStorage.setItem('kidsArcade.testDay', d); try { if (Arcade.daily.today().ch.game === g) return d; } catch (e) {} } return null; }"""
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for game in ('fishing', 'space', 'golf'):
        ctx = b.new_context(viewport={'width': 667, 'height': 375}, has_touch=True, is_mobile=True); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
        pg.goto((ROOT / game / 'index.html').as_uri()); pg.wait_for_timeout(300)
        pg.evaluate("localStorage.clear(); localStorage.setItem('kidsArcade.testSeen', '1')"); pg.reload(); pg.wait_for_timeout(800)
        day = pg.evaluate(FIND, game); print('DAY', game, day)
        pg.reload(); pg.wait_for_timeout(200)
        try:
            cm.to_title(pg); cm.tap(pg, 'levels'); cm.wait_screen(pg, 'levels'); pg.wait_for_timeout(900)
            shot(pg, f'{game}_levels')
            print('TOAST', game, pg.evaluate("(()=>{const t=document.querySelector('.ar-toast');return t?[t.className, JSON.stringify(t.getBoundingClientRect())]:null})()"))
            first = [i for i in cm.items(pg) if i.get('attr', '').startswith('level-')][:1]
            print('TILE', game, json.dumps(first))
        except Exception as e: print('FAIL', game, str(e)[:300])
        for e in errs: print('ERR', game, e)
        ctx.close()
    b.close()
print('DONE')
