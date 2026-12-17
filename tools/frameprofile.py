"""Where does a game spend its time while drawing? (Dec 17, speed helper: frame rate on slow tablets)

Run:  python3 tools/frameprofile.py hoops rc         (default: hoops rc jungle claw bowl)
      python3 tools/frameprofile.py --slow 4 hoops   (pretend an older tablet, default 4)

Starts each game like tools/frametime.py (first level, pretend child playing), then records Chrome's own profiler for
4 seconds and prints the functions that took the most time (their own time, without what they call), with file and
line, plus how much went to the browser's own painting work ("(program)", "(garbage collector)").
"""
import sys, pathlib, collections
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'tests'))
from playwright.sync_api import sync_playwright
import cmenu as cm
import frametime as ft

def profile(pw, game, slow, size, secs=4, top=18):
    b = pw.chromium.launch()
    pg = b.new_page(viewport=size)
    pg.goto((ft.ROOT / game / 'index.html').as_uri())
    pg.evaluate("localStorage.clear()"); pg.reload()
    cm.to_title(pg)
    if game == 'rc':
        cm.click(pg, '[data-menu=free]'); pg.wait_for_timeout(400)
        cm.tap(pg, cm.attrs(pg, 'track-')[0])
    else:
        cm.tap(pg, 'start')
    cm.into_game(pg)
    pg.wait_for_function("__game.state === 'play'", timeout=10000)
    bot = ft.BOTS.get(game)
    if bot:
        try: pg.evaluate(f'(() => {{ {bot}; }})()')
        except Exception: pass
    cdp = pg.context.new_cdp_session(pg)
    cdp.send('Emulation.setCPUThrottlingRate', {'rate': slow})
    pg.wait_for_timeout(1500)
    pg.evaluate('Arcade.perf.reset()')
    cdp.send('Profiler.enable'); cdp.send('Profiler.setSamplingInterval', {'interval': 500})
    cdp.send('Profiler.start')
    pg.wait_for_timeout(secs * 1000)
    prof = cdp.send('Profiler.stop')['profile']
    cost = pg.evaluate('Object.assign(Arcade.perf.cost(), { lite: __game.lite() })')
    b.close()
    nodes = {n['id']: n for n in prof['nodes']}
    dt = collections.Counter()
    times = prof.get('timeDeltas', [])
    for sid, d in zip(prof.get('samples', []), times):
        dt[sid] += d
    selft = collections.Counter()
    for nid, us in dt.items():
        f = nodes[nid]['callFrame']
        url = f['url'].rsplit('/', 2)
        where = ('/'.join(url[-2:]) if f['url'] else '') + (f':{f["lineNumber"] + 1}' if f['url'] else '')
        selft[(f['functionName'] or '(anonymous)', where)] += us
    total = sum(selft.values()) or 1
    print(f'\n== {game} (x{slow:g}): draw {cost["draw"]:.1f} ms, worst {cost["worst"]:.1f}, {cost["draws"]} pictures, lite {cost["lite"]}', flush=True)
    for (name, where), us in selft.most_common(top):
        print(f'PROF|{game}|{100 * us / total:5.1f}%|{name}|{where}', flush=True)

if __name__ == '__main__':
    args = sys.argv[1:]
    slow = 4.0
    if '--slow' in args: i = args.index('--slow'); slow = float(args[i + 1]); del args[i:i + 2]
    games = args or ['hoops', 'rc', 'jungle', 'claw', 'bowl']
    with sync_playwright() as pw:
        for g in games:
            try: profile(pw, g, slow, {'width': 1024, 'height': 768})
            except Exception as e: print(f'{g}: failed {str(e)[:120]}', flush=True)
