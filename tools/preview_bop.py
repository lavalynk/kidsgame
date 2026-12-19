"""Pictures of Bop's moves on the hub (Dec 19, visual plan "Bop on the Animator"): one row per move, left to right in time.

Run:  python3 tools/preview_bop.py [season]   ->  tests/out/preview_bop.png
"""
import io, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tests'))
from PIL import Image
from playwright.sync_api import sync_playwright
import cmenu

season = sys.argv[1] if len(sys.argv) > 1 else 'off'
SECS = {'hop': 0.6, 'hi': 1.5, 'tap': 1.3, 'wave': 1.3, 'dance': 2.4, 'ooh': 1.7, 'antenna': 1.9}   # (BOP_SHOTS in canvasmenu.js)
SHOTS = list(SECS)
with sync_playwright() as pw:
    pg = pw.chromium.launch().new_page(viewport={'width': 1280, 'height': 860})
    pg.add_init_script(f"localStorage.setItem('kidsArcade.testSeason', '{season}')")
    pg.goto((ROOT / 'index.html').as_uri()); cmenu.wait_screen(pg, 'hub')
    pg.wait_for_function('__hubState().mascot.pointing', timeout=30000); pg.wait_for_timeout(800)
    it = cmenu.find(pg, 'mascot')
    clip = {'x': it['x'] - 10, 'y': it['y'] - 12, 'width': it['w'] + 20, 'height': it['h'] + 20}
    rows = []
    for s in SHOTS:
        # (his clock stands still and is moved by hand, so every picture is at an exact moment of the move)
        pg.evaluate(f"ArcadeMenus.bopHold = true; ArcadeMenus.bopStep(0.6); ArcadeMenus.bopShot('{s}')"); row = []
        for i in range(8):
            pg.evaluate(f'ArcadeMenus.bopStep({SECS[s] / 8.5})'); pg.wait_for_timeout(120)
            row.append(Image.open(io.BytesIO(pg.screenshot(clip=clip))).convert('RGB'))
        rows.append(row)
w, h = rows[0][0].size
sheet = Image.new('RGB', (w * 8, h * len(rows)))
for y, row in enumerate(rows):
    for x, im in enumerate(row): sheet.paste(im, (x * w, y * h))
out = ROOT / 'tests' / 'out' / 'preview_bop.png'; out.parent.mkdir(exist_ok=True); sheet.save(out); print(out, sheet.size)
