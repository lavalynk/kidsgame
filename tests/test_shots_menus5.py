"""Scratch only: every sports game's Levels and Prizes pages on small phones and a tablet."""
import pathlib, base64, json, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
def emit(pg, name):
    s = base64.b64encode(pg.screenshot(type='jpeg', quality=60)).decode()
    for i in range(0, len(s), 60000): print(f'B64|{name}|{i//60000}|{s[i:i+60000]}', flush=True)
def check(pg, tag):
    its = cm.items(pg)
    over = pg.evaluate('!!(ArcadeMenus.scroller && ArcadeMenus.scroller.isOverflow)')
    small = [i['attr'] for i in its if i['shown'] and (i['w'] < 36 or i['h'] < 36)]
    print('REPORT', tag, ArcadeMenus_screen(pg), 'items', len(its), 'scrolls', over, 'tiny', small[:6])
def ArcadeMenus_screen(pg): return pg.evaluate('ArcadeMenus.screen()')
prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}]}
with sync_playwright() as pw:
    br = pw.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    for game in ['archery', 'golf', 'hoops']:
        for vw, vh in ((667, 375),):
            ctx = br.new_context(viewport={'width': vw, 'height': vh}, has_touch=True, is_mobile=True, device_scale_factor=1)
            pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            tag = f'{game}-{vw}'
            try:
                pg.goto((ROOT / game / 'index.html').as_uri())
                pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps(prof))
                pg.reload(); pg.wait_for_timeout(1000); cm.to_title(pg)
                print('TITLE', tag, [i['attr'] for i in cm.items(pg)])
                for k in ('more',):
                    pass
                for k in ('more',):
                    cm.to_title(pg) if ArcadeMenus_screen(pg) != 'title' else None
                    if cm.find(pg, k):
                        cm.tap(pg, k); pg.wait_for_timeout(900); emit(pg, f'{tag}-{k}'); check(pg, f'{tag}-{k}')
                        its = [i['attr'] for i in cm.items(pg)]
                        print('ITEMS', tag, k, its[:30])
                        # open each tab / box page once
                        for t in [a for a in its if a.startswith('tab-')][1:3]:
                            cm.tap(pg, t); pg.wait_for_timeout(700); emit(pg, f'{tag}-{k}-{t}'); check(pg, f'{tag}-{k}-{t}')
                        if k != 'levels':
                            for t in [a for a in its if a not in ('back', 'close', 'ok') and not a.startswith('tab')][:8]:
                                if not cm.find(pg, t): cm.tap(pg, 'more'); pg.wait_for_timeout(700)
                                cm.tap(pg, t); pg.wait_for_timeout(900); emit(pg, f'{tag}-{k}-{t}'); check(pg, f'{tag}-{k}-{t}')
                                if cm.find(pg, 'back'): cm.tap(pg, 'back'); pg.wait_for_timeout(500)
                                elif cm.find(pg, 'close'): cm.tap(pg, 'close'); pg.wait_for_timeout(500)
                                else: pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
                        if cm.find(pg, 'back'): cm.tap(pg, 'back'); pg.wait_for_timeout(600)
            except Exception as e:
                print('REPORT', tag, 'EXC', str(e)[:200]); emit(pg, f'{tag}-x')
            print('ERRS', tag, errs); ctx.close()
