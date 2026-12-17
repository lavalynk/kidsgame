"""Screenshots-only style run (sports helper): frame cost + a CPU profile of where drawing time goes, for my games."""
import sys, pathlib, collections
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'tools'))
from playwright.sync_api import sync_playwright
import cmenu as cm
import frametime as ft
ROOT = pathlib.Path(__file__).resolve().parent.parent
def profile(pw, game, slow=4, size={'width': 1280, 'height': 800}):
    b = pw.chromium.launch(); pg = b.new_page(viewport=size)
    pg.goto((ROOT / game / 'index.html').as_uri()); pg.evaluate("localStorage.clear()"); pg.reload()
    cm.to_title(pg); cm.tap(pg, 'start'); cm.into_game(pg)
    pg.wait_for_function("__game.state === 'play'", timeout=10000)
    bot = ft.BOTS.get(game)
    if bot: pg.evaluate(f'(() => {{ {bot}; }})()')
    pg.evaluate('__game.setLite && __game.setLite(0)')
    cdp = pg.context.new_cdp_session(pg)
    cdp.send('Emulation.setCPUThrottlingRate', {'rate': slow})
    pg.wait_for_timeout(800)
    pg.evaluate('Arcade.perf.flush = true; Arcade.perf.reset()')
    cdp.send('Profiler.enable'); cdp.send('Profiler.setSamplingInterval', {'interval': 200}); cdp.send('Profiler.start')
    pg.wait_for_timeout(4000)
    prof = cdp.send('Profiler.stop')['profile']
    c = pg.evaluate('Object.assign(Arcade.perf.cost(), { lite: __game.lite() })')
    b.close()
    nodes = {n['id']: n for n in prof['nodes']}
    dts = prof['timeDeltas']; cnt = collections.Counter()
    for sid, dt in zip(prof['samples'], dts): cnt[sid] += dt
    self_t = collections.Counter(); total = sum(dts)
    for nid, t in cnt.items():
        cf = nodes[nid]['callFrame']; key = f"{cf['functionName'] or '(anon)'} {pathlib.Path(cf['url']).name}:{cf['lineNumber']+1}"
        self_t[key] += t
    print(f'== {game} x{slow}: {c}')
    for k, t in self_t.most_common(22): print(f'   {100*t/total:5.1f}%  {k}')
with sync_playwright() as pw:
    for g in sys.argv[1:] or ['hoops', 'bowl', 'fishing', 'archery', 'golf']:
        try: profile(pw, g)
        except Exception as e: print('FAILED', g, str(e)[:200])
