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
VIEWS = [(844, 390), (390, 844), (1180, 820), (820, 1180)]
GAMES = ['golf', 'archery', 'fishing', 'hoops', 'bowl']
only = [a for a in sys.argv[1:] if a in GAMES] or GAMES
prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'little'}]}
report = []
with sync_playwright() as pw:
    br = pw.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    for game in only:
        for vw, vh in VIEWS:
            tag = f'{game}-{vw}x{vh}'
            ctx = br.new_context(viewport={'width': vw, 'height': vh}, has_touch=True, is_mobile=True, device_scale_factor=1)
            pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append('ERR ' + str(e)[:200]))
            pg.on('console', lambda m: errs.append('CON ' + m.text[:200]) if m.type == 'error' else None)
            try:
                pg.goto((ROOT / game / 'index.html').as_uri())
                pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps(prof))
                pg.reload(); pg.wait_for_timeout(1200)
                cm.to_title(pg); pg.wait_for_timeout(300); emit(pg, tag + '-a-title')
                hid = [i.get('attr') for i in cm.items(pg) if not i['shown']]
                cm.tap(pg, cm.items(pg)[0]['attr']); pg.wait_for_timeout(700)
                if pg.evaluate("ArcadeMenus.isOpen && ArcadeMenus.screen() === 'levels'"):
                    emit(pg, tag + '-b-levels')
                    lv = [i['attr'] for i in cm.items(pg) if i['attr'].startswith('level-') or i['attr'].startswith('lv')]
                    print(tag, 'LEVEL ITEMS', [i['attr'] for i in cm.items(pg)][:12])
                    first = next((i['attr'] for i in cm.items(pg) if i['attr'] not in ('back', 'help') and not i['attr'].startswith('tab')), None)
                    if first: cm.tap(pg, first)
                cm.into_game(pg); pg.wait_for_timeout(2600); emit(pg, tag + '-c-play')
                ok = finish(pg, game); pg.wait_for_timeout(1500)
                over = pg.evaluate('!!(window.ArcadeMenus && ArcadeMenus.scroller && ArcadeMenus.scroller.isOverflow)')
                rhid = [i.get('label') or i.get('attr') for i in cm.items(pg) if not i['shown']] if ok else []
                emit(pg, tag + '-d-end')
                report.append((tag, 'results' if ok else 'NO RESULTS', 'title hidden %s' % hid, 'results scroll %s hidden %s' % (over, rhid), errs[:4]))
            except Exception as e:
                report.append((tag, 'EXC ' + str(e)[:200], errs[:4]))
                try: emit(pg, tag + '-x-fail')
                except Exception: pass
            ctx.close()
for r in report: print('REPORT', *r)
