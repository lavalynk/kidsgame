"""Scratch only (speed helper, Dec 18): where the time goes in the slowest games on a pretend slow tablet (CPU x4).
For each game: start it like tools/frametime.py, record a CPU profile for 4 s of play, print the top functions by own time."""
import sys, pathlib, collections
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'tools'))
from playwright.sync_api import sync_playwright
import cmenu as cm, frametime
ROOT = pathlib.Path(__file__).resolve().parent.parent
GAMES = sys.argv[1:] or ['bowl', 'hoops', 'jungle', 'rc', 'claw', 'fishing']
with sync_playwright() as pw:
    for g in GAMES:
        b = pw.chromium.launch(); pg = b.new_page(viewport={'width': 1280, 'height': 800})
        try:
            pg.goto((ROOT / g / 'index.html').as_uri()); pg.evaluate("localStorage.clear()"); pg.reload()
            cm.to_title(pg)
            if g == 'rc': cm.click(pg, '[data-menu=free]'); pg.wait_for_timeout(400); cm.tap(pg, cm.attrs(pg, 'track-')[0])
            else: cm.tap(pg, 'start')
            cm.into_game(pg); pg.wait_for_function("__game.state === 'play'", timeout=10000)
            bot = frametime.BOTS.get(g)
            if bot: pg.evaluate(f'(() => {{ {bot}; }})()')
            cdp = pg.context.new_cdp_session(pg); cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
            pg.wait_for_timeout(1500)
            cdp.send('Profiler.enable'); cdp.send('Profiler.setSamplingInterval', {'interval': 500}); cdp.send('Profiler.start')
            pg.wait_for_timeout(4000)
            prof = cdp.send('Profiler.stop')['profile']
            nodes = {n['id']: n for n in prof['nodes']}
            dt = collections.Counter()
            deltas = prof['timeDeltas']; total = sum(deltas)
            for sid, d in zip(prof['samples'], deltas):
                cf = nodes[sid]['callFrame']
                url = cf['url'].rsplit('/', 1)[-1].split('?')[0]
                dt[(cf['functionName'] or '(anon)', url, cf['lineNumber'] + 1)] += d
            lite = pg.evaluate('__game.lite()')
            print(f'\n== {g} (lite {lite}) top own time of {total/1e6:.1f} s', flush=True)
            for (fn, url, line), d in dt.most_common(14):
                print(f'  {100*d/total:5.1f}%  {fn[:34]:34} {url}:{line}', flush=True)
        except Exception as e: print(g, 'failed', str(e)[:120])
        b.close()
