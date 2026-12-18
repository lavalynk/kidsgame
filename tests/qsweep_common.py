"""Scratch measurement (never merged): a pretend child plays Potion Quest levels in play order with one hero,
keeping the treasures it picks, and every page error is printed. Prints SWEEP lines."""
import sys, json, pathlib, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'quest' / 'index.html').as_uri()
ORDER = ['s1', 's2', 's3', 's5', 's6', 's4', 's7', 's8', 's9', 's10', 's11', 's12', 's13', 's14', 's15']
GEAR_FOR = {'knight': ['goldsword', 'boots', 'heart'], 'ranger': ['sunbow', 'triple', 'heart'], 'wizard': ['comet', 'twin', 'heart']}
HEROES = ['knight', 'ranger', 'wizard']
def run(hero, age, half):
    levels = ORDER[:8] if half == 0 else ORDER[8:]
    errs = []
    with sync_playwright() as pw:
        b = pw.chromium.launch(); pg = b.new_page(viewport={'width': 960, 'height': 540})
        pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
        pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
        pg.goto(URL)
        prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': age}]}
        pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps(prof))
        if half == 1:      # two big bosses beaten already: two treasures
            gear = {HEROES[hero]: GEAR_FOR[HEROES[hero]][:2]}
            pg.evaluate("g => { const s = JSON.parse(localStorage.getItem('kidsArcade.v1') || '{}'); s.games = s.games || {}; s.games.quest = { levels: {}, achievements: {}, data: { gear: g } }; localStorage.setItem('kidsArcade.v1', JSON.stringify(s)); }", gear)
        pg.reload(); pg.wait_for_timeout(500)
        for sid in levels:
            pg.evaluate(f'document.activeElement && document.activeElement.blur(); __game.play({{ id: "{sid}", fresh: true }})'); pg.wait_for_timeout(2400)
            pg.evaluate(f'__questPick({hero})')
            lost_at, t0 = [], time.time()
            for n in range(1, 5):
                pg.evaluate("__questBot('kid', 4)")
                try: pg.wait_for_function('__questState().won || __questState().lost || __questState().phase === "treasure"', timeout=600000, polling=500)
                except Exception: lost_at.append('timeout'); break
                st = pg.evaluate('__questState()')
                if st['won'] or st['phase'] == 'treasure': break
                lost_at.append(st['wave'])
                pg.wait_for_timeout(2500); pg.evaluate('__game.restart()'); pg.wait_for_timeout(2400)
            st = pg.evaluate('__questState()')
            print(f"SWEEP hero={HEROES[hero]} age={age} {sid}: won={st['won'] or st['phase']=='treasure'} hearts={st['hearts']}/{st['maxHearts']} lostAtWaves={lost_at} gear={st['gear']} secs={round(time.time() - t0)} errors={len(errs)}", flush=True)
            pg.wait_for_timeout(4000)
            st = pg.evaluate('__questState()'); print(f"   after: phase={st['phase']} got={st['got']} offer={st['offer']}", flush=True)
            pg.evaluate('__questBot(false)'); pg.wait_for_timeout(1500)
        b.close()
    for e in errs[:40]: print('ERR', e)
    print('ERRORS', len(errs)); sys.exit(0)
