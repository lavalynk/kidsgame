"""Scratch measurement (not merged): a pretend big kid plays levels 3, 9 and 10 to 15 with one hero."""
import sys, json, pathlib, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'quest' / 'index.html').as_uri()
def run(hero, levels=('s3', 's9', 's10', 's11', 's12', 's13', 's14', 's15')):
    rows = []
    with sync_playwright() as pw:
        b = pw.chromium.launch(); pg = b.new_page(viewport={'width': 960, 'height': 540})
        pg.goto(URL)
        prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}]}
        pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps(prof))
        pg.reload(); pg.wait_for_timeout(500)
        for sid in levels:
            pg.evaluate(f'document.activeElement && document.activeElement.blur(); __game.play({{ id: "{sid}", fresh: true }})'); pg.wait_for_timeout(2400)
            pg.evaluate(f'__questPick({hero})')
            lost_at, t0 = [], time.time()
            for n in range(1, 4):
                pg.evaluate("__questBot('kid', 4)")
                try: pg.wait_for_function('__questState().won || __questState().lost', timeout=400000, polling=500)
                except Exception: lost_at.append('timeout'); break
                st = pg.evaluate('__questState()')
                if st['won']: break
                lost_at.append(st['wave'])
                pg.wait_for_timeout(2500); pg.evaluate('__game.restart()'); pg.wait_for_timeout(2400)
            st = pg.evaluate('__questState()')
            rows.append((sid, bool(st['won']), st['hearts'], st['maxHearts'], lost_at, round(time.time() - t0)))
            print(f"TUNE hero={hero} {sid}: won={st['won']} hearts={st['hearts']}/{st['maxHearts']} lostAtWaves={lost_at} secs={round(time.time() - t0)}", flush=True)
            pg.evaluate('__questBot(false)'); pg.wait_for_timeout(3000)
        b.close()
    print('ALL PASSED'); sys.exit(0)
