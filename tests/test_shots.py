import base64, pathlib, sys
sys.path.insert(0, 'tests')
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path('.').resolve()
def shot(pg, n): print('B64 ' + n, base64.b64encode(pg.screenshot(type='jpeg', quality=55)).decode())
START = {'space': "__game.play(SpaceData.SECTORS[3])", 'jungle': "__game.play(__jungleDebug.LEVELS[2])", 'ski': "__game.play({ id: 'flags' })"}
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for game in ('space', 'jungle', 'ski'):
        for tag, w, h, touch in [('ps', 844, 390, True), ('tw', 1024, 768, True), ('tu', 768, 1024, True)]:
            ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch); pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
            pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300]))
            pg.goto((ROOT / game / 'index.html').as_uri()); pg.wait_for_timeout(300)
            pg.evaluate("localStorage.clear(); localStorage.setItem('kidsArcade.testSeen', '1')"); pg.reload(); pg.wait_for_timeout(1500)
            try:
                cm.to_title(pg); pg.wait_for_timeout(500)
                pg.evaluate(START[game]); pg.wait_for_timeout(4000)
                shot(pg, f'{game}_{tag}')
                print('HELP', game, tag, pg.evaluate("(()=>{const b=document.querySelector('.ar-help');return b?[b.hidden, getComputedStyle(b).display, JSON.stringify(b.getBoundingClientRect())]:null})()"))
            except Exception as e: print('FAIL', game, tag, str(e)[:300])
            for e in errs: print('ERR', game, tag, e)
            ctx.close()
    b.close()
print('DONE')
