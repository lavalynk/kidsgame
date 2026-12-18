import base64, pathlib, sys, json
sys.path.insert(0, 'tests')
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path('.').resolve()
def shot(pg, n): print('B64 ' + n, base64.b64encode(pg.screenshot(type='jpeg', quality=55)).decode())
OVER = '''(() => { const t = document.querySelector('.ar-toast').getBoundingClientRect(), out = [];
  for (const b of document.querySelectorAll('button, .round-btn, .ar-corner')) { const r = b.getBoundingClientRect();
    if (!r.width || !r.height || getComputedStyle(b).visibility === 'hidden') continue;
    if (r.left < t.right && r.right > t.left && r.top < t.bottom && r.bottom > t.top) out.push(b.id || b.className); }
  return { out, top: Math.round(t.top), shown: t.right > 0 }; })()'''
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for w, h in [(390, 844), (360, 740), (844, 390), (768, 1024)]:
        pg = b.new_page(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.goto((ROOT / 'coloring' / 'index.html').as_uri()); pg.wait_for_timeout(1800)
        tile = next(i for i in cm.items(pg) if i['attr'].startswith('page-'))
        cm.tap(pg, tile['attr']); pg.wait_for_timeout(1500)
        pg.evaluate("Arcade.toast('A stamp from Bop!')"); pg.wait_for_timeout(700)
        shot(pg, f'col_{w}x{h}')
        print('OVER', w, h, json.dumps(pg.evaluate(OVER)), errs)
        pg.close()
    b.close()
