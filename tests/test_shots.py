import base64, pathlib, sys
sys.path.insert(0, 'tests')
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path('.').resolve()
def shot(pg, n): print('B64 ' + n, base64.b64encode(pg.screenshot(type='jpeg', quality=55)).decode())
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for tag, w, h, touch in [('ps', 844, 390, True), ('tw', 1024, 768, True), ('pc', 1366, 768, False)]:
        ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300]))
        pg.goto((ROOT / 'rc' / 'index.html').as_uri()); pg.wait_for_timeout(300)
        pg.evaluate("localStorage.clear(); localStorage.setItem('kidsArcade.testSeen', '1')"); pg.reload(); pg.wait_for_timeout(1500)
        cm.to_title(pg); pg.wait_for_timeout(700); cm.tap(pg, 'race'); pg.wait_for_timeout(1500); cm.into_game(pg)
        pg.wait_for_timeout(1000); pg.evaluate("__rcAuto(true)")
        for i in range(2):
            pg.wait_for_timeout(3500); shot(pg, f'rc_{tag}_{i}')
        print('HELP', tag, pg.evaluate("(()=>{const b=document.querySelector('.ar-help');return b?[b.hidden, JSON.stringify(b.getBoundingClientRect())]:null})()"))
        for e in errs: print('ERR', tag, e)
        ctx.close()
    b.close()
print('DONE')
