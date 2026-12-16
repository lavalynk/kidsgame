"""Before / after pictures of every game while playing (Dec 16, visual modernization, phase 1).

Run:  python3 tools/visual_shots.py before            (every game -> tests/out/visual/before/<game>.png + sheet.jpg)
      python3 tools/visual_shots.py after rc bowl     (just these)
Each game starts its first level and a pretend child plays for a few seconds (the same robot + the same seed every time,
see BOTS in tools/frametime.py), so two runs show about the same moment and can be laid side by side.
"""
import sys, pathlib
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent)); sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'tests'))
import cmenu as cm
from frametime import BOTS
ROOT = pathlib.Path(__file__).resolve().parent.parent
label = sys.argv[1] if len(sys.argv) > 1 else 'now'
games = sys.argv[2:] or list(BOTS)
OUT = ROOT / 'tests' / 'out' / 'visual' / label; OUT.mkdir(parents=True, exist_ok=True)
SECS = {'rc': 7, 'bike': 7, 'claw': 3, 'bowl': 2.2, 'ski': 4}

def shoot(b, game):
    pg = b.new_page(viewport={'width': 1280, 'height': 760}, device_scale_factor=1)
    errors = []; pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto((ROOT / game / 'index.html').as_uri()); pg.evaluate('localStorage.clear()'); pg.reload()
    cm.to_title(pg)
    if game == 'rc':
        cm.click(pg, '[data-menu=free]'); pg.wait_for_timeout(400); cm.tap(pg, cm.attrs(pg, 'track-')[0])
    else: cm.tap(pg, 'start')
    cm.into_game(pg); pg.wait_for_function("__game.state === 'play'", timeout=15000)
    if BOTS.get(game):
        try: pg.evaluate(f'(() => {{ {BOTS[game]}; }})()')
        except Exception as e: print(game, 'no bot', str(e)[:70])
    pg.wait_for_timeout(int(SECS.get(game, 5) * 1000))
    pg.screenshot(path=str(OUT / f'{game}.png')); pg.close()
    print(game, 'ok' if not errors else errors[:2], flush=True)

def sheet():
    pics = [OUT / f'{g}.png' for g in BOTS if (OUT / f'{g}.png').exists()]
    w, h = 480, 285; S = Image.new('RGB', (w * 4, h * ((len(pics) + 3) // 4)), '#222')
    for i, p in enumerate(pics):
        im = Image.open(p).convert('RGB').resize((w, h)); ImageDraw.Draw(im).text((60, 6), p.stem, fill='#fff', stroke_width=2, stroke_fill='#000'); S.paste(im, (i % 4 * w, i // 4 * h))
    S.save(OUT / 'sheet.jpg', quality=82)

if __name__ == '__main__':
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        for g in games: shoot(b, g)
        b.close()
    sheet(); print('->', OUT / 'sheet.jpg')
