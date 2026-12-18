"""Scratch only (sports helper, launch build): every sports game on phone + tablet, both ways.
Title -> real Play -> playing -> results. Pictures + errors + anything cut off."""
import pathlib, base64, json, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
def emit(pg, name):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=60)).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)
BEST_ARCH = """() => { let best = null;
  for (let a = -5; a <= 70; a += 2) for (let p = 0.3; p <= 1.001; p += 0.1) {
    const pts = __archerySim(a, p).reduce((n, e) => n + e.points, 0);
    if (!best || pts > best[2]) best = [a, p, pts]; }
  __archeryFire(best[0], best[1]); return best; }"""
def finish(pg, game):
    for k in range(400):
        if pg.evaluate("ArcadeMenus.isOpen && ArcadeMenus.screen() === 'results'"): return True
        if game == 'golf':
            st = pg.evaluate('__golfState()')
            if st.get('state') == 'rest' or st.get('state') == 'aim': pg.evaluate('__golfBot()')
            pg.wait_for_timeout(400)
        elif game == 'archery':
            st = pg.evaluate('__archeryState()')
            if st.get('phase') in ('aim', 'ready'): pg.evaluate(BEST_ARCH)
            pg.wait_for_timeout(500)
        elif game == 'bowl':
            if pg.evaluate('__bowlState().state') == 'aim': pg.evaluate('__bowlTest.rollNow(9, 0.01, 0.12)')
            pg.wait_for_timeout(250)
        elif game == 'hoops':
            pg.evaluate('__hoopsEnd()'); pg.wait_for_timeout(600)
        elif game == 'fishing':
            if k == 0: pg.evaluate('__fishingBot(true)')
            pg.wait_for_timeout(500)
            if k == 120: return False
    return False

prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}]}
FIRST = {'golf': 'level-h1', 'archery': 'level-l1', 'fishing': 'level-pond-timed', 'hoops': 'level-r1', 'bowl': 'level-sunny'}
with sync_playwright() as pw:
    br = pw.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    for game in ['golf', 'archery', 'fishing', 'hoops', 'bowl']:
        ctx = br.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True, device_scale_factor=1)
        pg = ctx.new_page(); errs = []; log = []
        pg.on('pageerror', lambda e: errs.append('ERR ' + str(e)[:200]))
        pg.on('console', lambda m: errs.append('CON ' + m.text[:200]) if m.type == 'error' else None)
        try:
            pg.goto((ROOT / game / 'index.html').as_uri())
            pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps(prof))
            pg.reload(); pg.wait_for_timeout(1200); cm.to_title(pg)
            cm.tap(pg, 'levels'); pg.wait_for_timeout(700); cm.tap(pg, FIRST[game]); cm.into_game(pg); pg.wait_for_timeout(2500)
            log.append(('start', pg.evaluate('__game.state')))
            # pause + resume
            if cm.find(pg, 'pause') or True:
                pg.keyboard.press('Escape'); pg.wait_for_timeout(700)
                log.append(('paused', pg.evaluate('__game.state'), pg.evaluate('ArcadeMenus.isOpen && ArcadeMenus.screen()'), [i['attr'] for i in cm.items(pg)][:8]))
                emit(pg, game + '-pause')
                for k in ('resume', 'play', 'continue', 'back'):
                    if cm.find(pg, k): cm.tap(pg, k); break
                else: pg.keyboard.press('Escape')
                pg.wait_for_timeout(900); log.append(('resumed', pg.evaluate('__game.state')))
            if game == 'fishing': pg.evaluate('__fishingStep ? __fishingStep(200) : 0')
            ok = finish(pg, game); log.append(('results1', ok, [i['attr'] for i in cm.items(pg)] if ok else None))
            pg.wait_for_timeout(1200)
            if ok and cm.find(pg, 'again'):
                cm.tap(pg, 'again'); cm.into_game(pg); pg.wait_for_timeout(2500); log.append(('again', pg.evaluate('__game.state')))
                emit(pg, game + '-again')
                if game == 'fishing': pg.evaluate('__fishingStep(200)')
                ok = finish(pg, game); pg.wait_for_timeout(1200); log.append(('results2', ok, [i['attr'] for i in cm.items(pg)] if ok else None))
            if ok and cm.find(pg, 'next'):
                cm.tap(pg, 'next'); cm.into_game(pg); pg.wait_for_timeout(2500); log.append(('next', pg.evaluate('__game.state'), pg.evaluate('__game.level && __game.level.id')))
                emit(pg, game + '-next')
        except Exception as e:
            log.append(('EXC', str(e)[:250])); emit(pg, game + '-x')
        print('REPORT', game, log, errs[:5], flush=True)
        ctx.close()
