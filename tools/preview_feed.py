"""Preview sheet for Feed the Animals' art: every animal in every face + every food + the place pictures.

Run:  python3 tools/preview_feed.py      ->  tests/out/preview_feed.png
"""
import pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
HTML = """<html><body style="margin:0;background:#fff;font:12px sans-serif">
<div id="s"></div><script src="%s"></script><script>
const A = FeedArt, s = document.getElementById('s');
let h = '';
for (const a of A.ANIMALS) { h += '<div style="display:flex;align-items:center">';
  for (const f of ['idle','blink','want','chew','no']) h += '<div style="width:130px;height:130px">' + A.animalSVG(a.id, f).replace('<svg ', '<svg width="130" height="130" ') + '</div>';
  h += '<b>' + a.id + '</b></div>'; }
h += '<div style="display:flex;flex-wrap:wrap">';
for (const f of A.FOODS) h += '<div style="width:90px;height:90px">' + A.foodSVG(f.id).replace('<svg ', '<svg width="90" height="90" ') + '</div>';
h += '</div><div style="display:flex">';
for (const p of A.PLACES) h += A.placeSVG(p.id).replace('<svg ', '<svg width="240" height="180" ');
s.innerHTML = h + '</div>';
</script></body></html>""" % (ROOT / 'feed' / 'art.js').as_uri()
with sync_playwright() as pw:
    b = pw.chromium.launch(); pg = b.new_page(viewport={'width': 760, 'height': 800})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    f = OUT / 'preview_feed.html'; f.write_text(HTML); pg.goto(f.as_uri()); pg.wait_for_timeout(300)
    pg.screenshot(path=str(OUT / 'preview_feed.png'), full_page=True)
    print('errors:', errs or 'none'); print('->', OUT / 'preview_feed.png')
