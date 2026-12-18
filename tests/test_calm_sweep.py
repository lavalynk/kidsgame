"""Scratch sweep (calm games, Dec 18 launch build): every calm game in 4 screen shapes: errors, things off screen, scrolling."""
import sys, pathlib, json
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
fails = []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)
KIT = ['abc', 'piano', 'claw', 'feed']
DOM = ['house', 'stickers', 'coloring', 'maze']
GAMES = [g for g in KIT + DOM if not sys.argv[1:] or g in sys.argv[1:]]
VPS = [('phone-side', 844, 390), ('phone-up', 390, 844), ('tab-side', 1180, 820), ('tab-up', 820, 1180), ('small-side', 667, 375)]
OVER = "(() => { const s = window.ArcadeMenus && ArcadeMenus.scroller; return s ? (s.isOverflow ? Math.round(-s.bottomChildOY) : 0) : -1; })()"
OFF = """(() => { const out = [];
  for (const el of document.querySelectorAll('button, [role=button], a.round-btn, .round-btn, input, select')) {
    const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('[hidden]')) continue;
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    let p = el.parentElement, clip = false;
    while (p && p !== document.body) { const s = getComputedStyle(p); if (/(auto|scroll|hidden)/.test(s.overflow + s.overflowX + s.overflowY)) { clip = true; break; } p = p.parentElement; }
    if (clip) continue;
    if (r.left < -2 || r.top < -2 || r.right > innerWidth + 2 || r.bottom > innerHeight + 2)
      out.push((el.id || el.className || el.tagName) + ' ' + (el.getAttribute('aria-label') || el.textContent.trim().slice(0, 16)) + ` @${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  const sw = document.documentElement.scrollWidth, sh = document.documentElement.scrollHeight;
  if (sw > innerWidth + 2) out.push('page scrolls sideways ' + sw);
  if (sh > innerHeight + 2 && getComputedStyle(document.body).overflowY !== 'auto') out.push('page taller ' + sh);
  return out; })()"""
SMALL = """(() => { const out = [];
  for (const el of document.querySelectorAll('button, [role=button], .round-btn')) {
    const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('[hidden]')) continue;
    const r = el.getBoundingClientRect(); if (r.width < 2) continue;
    if (r.width < 40 || r.height < 40) out.push((el.id || el.className || el.tagName) + ' ' + (el.getAttribute('aria-label') || el.textContent.trim().slice(0, 14)) + ` ${Math.round(r.width)}x${Math.round(r.height)}`);
  } return out.slice(0, 8); })()"""

with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for game in GAMES:
        for vn, w, h in VPS:
            errs = []
            c = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True); pg = c.new_page()
            pg.on('pageerror', lambda e: errs.append('pageerror ' + str(e)[:160]))
            pg.on('console', lambda m: errs.append('console ' + m.text[:160]) if m.type == 'error' else None)
            pg.on('requestfailed', lambda r: errs.append('reqfail ' + r.url[-80:]))
            pg.goto((ROOT / game / 'index.html').as_uri())
            pg.evaluate("localStorage.clear(); sessionStorage.setItem('ar-upright','1')"); pg.reload(); pg.wait_for_timeout(1800)
            tag = f'{game} {vn}'
            if game in KIT:
                try:
                    cm.to_title(pg); pg.wait_for_timeout(700)
                    o = pg.evaluate(OVER); check(o <= 0, f'{tag}: title fits (over {o})')
                    cm.tap(pg, 'start'); pg.wait_for_timeout(1500)
                    if cm.is_canvas(pg) and cm.screen(pg) and cm.screen(pg) != 'none':
                        print(f'   {tag}: after start the screen is {cm.screen(pg)}', json.dumps([i.get("attr") if isinstance(i, dict) else str(i) for i in (cm.items(pg) or [])][:10]))
                        o = pg.evaluate(OVER); check(o <= 0, f'{tag}: {cm.screen(pg)} fits (over {o})')
                    pg.touchscreen.tap(w / 2, h / 2); pg.wait_for_timeout(1500)
                    st = pg.evaluate("window.__game ? __game.state : 'nogame'")
                    check(st == 'play', f'{tag}: playing after start ({st})')
                    off = pg.evaluate(OFF); check(not off, f'{tag}: playing: nothing off screen {off[:5]}')
                except Exception as e:
                    check(False, f'{tag}: flow broke {str(e)[:200]}')
            else:
                off = pg.evaluate(OFF); check(not off, f'{tag}: first screen: nothing off screen {off[:6]}')
                sm = pg.evaluate(SMALL)
                if sm: print(f'   {tag}: small buttons {sm}')
            pg.wait_for_timeout(1500)
            check(not errs, f'{tag}: no errors {errs[:4]}')
            c.close()
    b.close()
print(f'\n{len(fails)} failed' if fails else '\nALL PASSED')
