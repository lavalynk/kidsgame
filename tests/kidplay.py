"""Playtester (Dec 17): plays every page like a 3-5 year old would, at phone and tablet sizes, upright and sideways,
turning the device back and forth, and mashing the screen. Screenshot-only helper for a scratch branch: it prints
what it saw plus small JPEG screenshots as lines "B64|name|<base64>" so they can be read from the job log.
Run: python3 tests/kidplay.py [part/n] [pages...]
"""
import sys, os, json, math, random, base64, io, pathlib, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
from playwright.sync_api import sync_playwright
try:
    from PIL import Image, ImageStat
except Exception:
    Image = None
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out' / 'playtest'; OUT.mkdir(parents=True, exist_ok=True)

ALL = ['index', 'bike', 'rc', 'hoops', 'golf', 'archery', 'jungle', 'trail', 'quest', 'space', 'abc', 'coloring', 'maze',
       'fishing', 'piano', 'claw', 'feed', 'bowl', 'ski', 'stickers', 'house', 'parent', 'jukebox']
args = sys.argv[1:]
part = os.environ.get('PART') or (args.pop(0) if args and '/' in args[0] else '')
PAGES = [a for a in args if a in ALL] or [a for a in os.environ.get('PAGES','').split(',') if a in ALL] or ALL
ONLY = [o for o in os.environ.get('ONLY','').split(',') if o]
if part:
    i, n = (int(v) for v in part.split('/'))
    PAGES = PAGES[i - 1::n]
SHAPES = [('phone', 390, 844), ('tablet', 820, 1180)]
random.seed(int(os.environ.get('SEED', '7')))
findings = []
def note(page, shape, kind, what):
    findings.append({'page': page, 'shape': shape, 'kind': kind, 'what': what})
    print(f'FIND {page} {shape} [{kind}] {what}', flush=True)

AUDIO = r"""(() => {
  window.__peak = 0; window.__rmsMax = 0; window.__long = 0; window.__frames = 0; window.__worst = 0;
  let last = performance.now();
  const tick = (t) => { const d = t - last; last = t; window.__frames++; if (d > 250) window.__long++; if (d > window.__worst) window.__worst = d; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const orig = AudioNode.prototype.connect; const taps = new WeakMap();
  AudioNode.prototype.connect = function (dest, ...rest) {
    try {
      if (dest && typeof AudioDestinationNode !== 'undefined' && dest instanceof AudioDestinationNode) {
        const ctx = dest.context; let a = taps.get(ctx);
        if (!a) { a = ctx.createAnalyser(); a.fftSize = 2048; orig.call(a, dest); taps.set(ctx, a);
          const buf = new Float32Array(a.fftSize);
          setInterval(() => { a.getFloatTimeDomainData(buf); let m = 0, s = 0; for (const v of buf) { const x = Math.abs(v); if (x > m) m = x; s += v * v; }
            const r = Math.sqrt(s / buf.length); if (m > window.__peak) window.__peak = m; if (r > window.__rmsMax) window.__rmsMax = r; }, 40); }
        return orig.call(this, a, ...rest);
      }
    } catch (e) {}
    return orig.call(this, dest, ...rest);
  };
})();"""

HUD = r"""() => {
  const vw = innerWidth, vh = innerHeight;
  const vis = (el) => { const s = getComputedStyle(el); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.05) return false;
    for (let p = el; p; p = p.parentElement) { const ps = getComputedStyle(p); if (ps.display === 'none' || ps.visibility === 'hidden' || +ps.opacity < 0.05) return false; }
    const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4; };
  const sel = 'button, [role=button], .ar-corner, .ar-help, .ar-toast, .ar-chip, .ar-ichip, .ar-progress, [class*=hud], [class*=score], [class*=timer], [class*=stars]';
  const els = [...document.querySelectorAll(sel)].filter(vis).filter(el => !el.classList.contains('ar-toast') || el.classList.contains('show')).filter(el => !el.closest('[aria-hidden=true]') && !el.closest('.ar-cmenu'));
  const nm = (el) => ((el.getAttribute('aria-label') || '') + ' ' + (typeof el.className === 'string' ? el.className : el.tagName)).trim().replace(/\s+/g, ' ').slice(0, 40);
  const R = els.map(el => ({ el, r: el.getBoundingClientRect(), n: nm(el) }));
  const off = [], over = [], tiny = [];
  for (const a of R) {
    const r = a.r;
    if (r.left < -2 || r.top < -2 || r.right > vw + 2 || r.bottom > vh + 2) off.push(a.n + ' @' + [r.left, r.top, r.right, r.bottom].map(Math.round).join(','));
    if ((a.el.tagName === 'BUTTON' || a.el.getAttribute('role') === 'button') && (r.width < 36 || r.height < 36)) tiny.push(a.n + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
  }
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
    const a = R[i], b = R[j]; if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
    const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (w <= 0 || h <= 0) continue;
    const small = Math.min(a.r.width * a.r.height, b.r.width * b.r.height);
    if (w * h > 0.2 * small) over.push(a.n + ' <> ' + b.n);
  }
  const c = document.querySelector('.ar-stage canvas') || document.querySelector('canvas');
  const cr = c ? c.getBoundingClientRect() : null;
  return { off, over, tiny, n: R.length, vw, vh, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight,
    canvas: cr ? [Math.round(cr.left), Math.round(cr.top), Math.round(cr.width), Math.round(cr.height)] : null,
    state: window.__game ? __game.state : '', menu: !!(window.ArcadeMenus && ArcadeMenus.isOpen) ? ArcadeMenus.screen() : '',
    turn: [...document.querySelectorAll('.ar-rotate, .ar-turnphone, .ar-turn')].some(vis), url: location.pathname.split('/').slice(-2).join('/') };
}"""

def shot(pg, name, show=True):
    path = OUT / f'{name}.jpg'
    try:
        pg.screenshot(path=str(path), type='jpeg', quality=50, timeout=15000)
    except Exception as e:
        print(f'(no screenshot {name}: {str(e)[:80]})'); return None
    blank = None
    if Image:
        try:
            im = Image.open(path).convert('L'); st = ImageStat.Stat(im); blank = st.stddev[0] < 6
            if show:
                im2 = Image.open(path).convert('RGB'); im2.thumbnail((520, 520)); buf = io.BytesIO(); im2.save(buf, 'JPEG', quality=48)
                print(f'B64|{name}|{base64.b64encode(buf.getvalue()).decode()}', flush=True)
        except Exception as e:
            print('(pic error', e, ')')
    return blank

def into_play(pg):
    try: cm.to_title(pg)
    except Exception: pass
    for _ in range(14):
        pg.wait_for_timeout(450)
        try:
            if pg.evaluate("window.__game && __game.state") == 'play' and not pg.evaluate("ArcadeMenus.isOpen"): return True
            if pg.evaluate("window.ArcadeMenus && ArcadeMenus.isOpen"):
                its = cm.items(pg)
                t = next((i for i in its if i['attr'] in ('ok', 'start', 'race', 'go', 'hero-0', 'play') or i['attr'].startswith('level') or i['attr'].startswith('track') or i['attr'].startswith('lv')), None)
                if t and not t.get('locked') and t.get('shown', True): pg.touchscreen.tap(t['x'] + t['w'] / 2, t['y'] + t['h'] / 2)
                elif t and not t.get('locked'): pg.evaluate('(a) => ArcadeMenus.tap(a)', t['attr'])
                else: pg.keyboard.press('Enter')
        except Exception:
            pass
    try: return pg.evaluate("window.__game && __game.state") == 'play'
    except Exception: return False

def hold(pg, x, y, ms):
    cdp = pg.context.new_cdp_session(pg)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
    pg.wait_for_timeout(ms)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    cdp.detach()

def mash(pg, w, h, n, gap=60, safe=True):
    """random taps; safe=True keeps away from the top corners (home / pause) so the kid stays in the game"""
    for k in range(n):
        x = random.uniform(10, w - 10); y = random.uniform(10, h - 10)
        if safe and y < 90 and (x < 90 or x > w - 90): y += 100
        try:
            step(f'tap {k} at {int(x)},{int(y)} on {pg.url.split("/")[-2]}')
            pg.touchscreen.tap(x, y)
            if k % 9 == 4: pg.wait_for_timeout(70); pg.touchscreen.tap(x + 3, y + 2)       # a double tap
        except Exception: pass
        pg.wait_for_timeout(gap)

def scan(pg, page, shape, tag):
    try: L = pg.evaluate(HUD)
    except Exception as e:
        note(page, shape, 'stuck', f'{tag}: page did not answer ({str(e)[:60]})'); return None
    if L['sw'] > L['vw'] + 2: note(page, shape, 'layout', f'{tag}: page scrolls sideways ({L["sw"]} > {L["vw"]})')
    for o in L['off'][:4]: note(page, shape, 'cut-off', f'{tag}: {o}')
    for o in L['over'][:4]: note(page, shape, 'overlap', f'{tag}: {o}')
    for o in L['tiny'][:3]: note(page, shape, 'tiny', f'{tag}: small button {o}')
    c = L['canvas']
    if c and (c[0] < -2 or c[1] < -2 or c[0] + c[2] > L['vw'] + 2 or c[1] + c[3] > L['vh'] + 2):
        note(page, shape, 'cut-off', f'{tag}: game picture pokes off the screen {c} on {L["vw"]}x{L["vh"]}')
    return L

def audio(pg):
    try: return pg.evaluate("({peak: window.__peak || 0, rms: window.__rmsMax || 0, long: window.__long || 0, worst: Math.round(window.__worst || 0), frames: window.__frames || 0})")
    except Exception: return {}

summary = {}
import threading
_step = {'what': 'start', 't': time.time()}
def step(what):
    _step['what'] = what; _step['t'] = time.time(); print('STEP', what, flush=True)
def _watch():
    while True:
        time.sleep(5)
        if time.time() - _step['t'] > 75:
            print(f"HANG {_step['what']}: no progress for 75 s (the page may be frozen)", flush=True)
            print('SUMMARY ' + json.dumps(summary, separators=(',', ':')))
            print('FINDINGS ' + json.dumps(findings + [{'page': _step['what'], 'shape': '', 'kind': 'hang', 'what': 'no progress for 75 s'}], separators=(',', ':')), flush=True)
            os._exit(3)
threading.Thread(target=_watch, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for page in PAGES:
        url = (ROOT / 'index.html') if page == 'index' else (ROOT / page / 'index.html')
        for shape, W, H in SHAPES:
            for way, (w, h) in (('up', (W, H)), ('side', (H, W))):
                tag = f'{page}-{shape}-{way}'; errs = []
                if ONLY and f'{shape}-{way}' not in ONLY: continue
                ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=1)
                ctx.add_init_script(AUDIO)
                pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append((str(e)[:120] + ' || ' + ' | '.join(l.strip() for l in (getattr(e, 'stack', '') or '').splitlines()[1:4]))[:400]))
                route = []; pg.on('framenavigated', lambda f: route.append(f.url.split('/')[-2]) if f == pg.main_frame else None)
                pg.on('console', lambda m: errs.append('console: ' + m.text[:160]) if m.type == 'error' and 'favicon' not in m.text else None)
                t0 = time.time(); step(tag + ' load')
                try:
                    pg.goto(url.as_uri()); pg.evaluate("localStorage.clear(); sessionStorage.clear(); localStorage.setItem('kidsArcade.testControls', '1')"); pg.reload()
                    try: cm.wait_screen(pg, timeout=12000)
                    except Exception: pg.wait_for_timeout(2500)
                    load = time.time() - t0
                    if load > 9: note(page, shape, 'slow', f'{way}: first menu took {load:.1f} s to show on the test machine')
                    L = scan(pg, page, shape, f'{way} first screen')
                    shot(pg, tag + '-1menu', show=(shape == 'phone' or way == 'side'))
                    kit = pg.evaluate("!!window.__game")
                    if kit:
                        step(tag + ' into play'); ok = into_play(pg)
                        if not ok:
                            note(page, shape, 'stuck', f'{way}: could not get from the menu into play (state {pg.evaluate("window.__game && __game.state")}, menu {pg.evaluate("window.ArcadeMenus && ArcadeMenus.isOpen ? ArcadeMenus.screen() : 0")})')
                        step(tag + ' how-to card'); pg.wait_for_timeout(900)
                        H = pg.evaluate("""() => { const c = document.querySelector('.ar-controls'); if (!c) return null;
                          const vw = innerWidth, vh = innerHeight, out = [];
                          for (const e of c.querySelectorAll('*')) { const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
                            if (r.left < -2 || r.top < -2 || r.right > vw + 2 || r.bottom > vh + 2) out.push((e.className && e.className.baseVal === undefined ? e.className : e.tagName) + ' @' + [r.left, r.top, r.right, r.bottom].map(Math.round)); }
                          const b = c.querySelector('.ar-ctl-box').getBoundingClientRect();
                          const small = [...c.querySelectorAll('.ar-step > div:nth-child(2)')].map(e => parseFloat(getComputedStyle(e).fontSize)).filter(f => f < 13);
                          const btns = [...c.querySelectorAll('button, [role=button]')].filter(e => e !== c).map(e => { const r = e.getBoundingClientRect(); return (e.className || e.tagName) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height); });
                          return { off: out.slice(0, 4), box: [b.left, b.top, b.width, b.height].map(Math.round), small: small.length, btns,
                                   said: (window.ArcadeVoice && ArcadeVoice.said || []).slice(-6) }; }""")
                        if H:
                            print(f'HOWTO {tag}: box {H["box"]} buttons {H["btns"]} said {H["said"]}', flush=True)
                            for o in H['off']: note(page, shape, 'cut-off', f'{way} how-to card: {o}')
                            if H['small']: note(page, shape, 'tiny', f'{way} how-to card: {H["small"]} step labels under 13px')
                            if not H['said']: note(page, shape, 'voice', f'{way}: how-to card showed but nothing was read out')
                            shot(pg, tag + '-1howto')
                            mash(pg, w, h, 6, gap=40)             # a toddler bashes the card
                            pg.wait_for_timeout(600)
                            n = pg.evaluate("(window.ArcadeVoice && ArcadeVoice.said || []).length")
                            left = pg.evaluate("!!document.querySelector('.ar-controls')")
                            print(f'HOWTO2 {tag}: after 6 taps card still up {left}, lines asked for {n}', flush=True)
                            if left:
                                try: pg.locator('.ar-ctl-go').tap(timeout=2000)
                                except Exception: pass
                        else:
                            print(f'HOWTO {tag}: no how-to card', flush=True)
                        pg.wait_for_timeout(2500)
                        L = scan(pg, page, shape, f'{way} playing')
                        blank = shot(pg, tag + '-2play')
                        if blank: note(page, shape, 'blank', f'{way}: screen is almost one flat color while playing')
                        size0 = L and L['canvas']
                        if size0 and h > w:
                            cover = size0[2] * size0[3] / (w * h)
                            print(f'COVER {tag}: game picture uses {cover:.0%} of the screen ({size0[2]}x{size0[3]} on {w}x{h}), turn sign shown: {L["turn"]}', flush=True)
                        step(tag + ' turning')
                        pg.set_viewport_size({'width': h, 'height': w}); pg.wait_for_timeout(1800)
                        L2 = scan(pg, page, shape, f'{way}->turned playing')
                        shot(pg, tag + '-3turned')
                        pg.set_viewport_size({'width': w, 'height': h}); pg.wait_for_timeout(1800)
                        L3 = scan(pg, page, shape, f'{way}->turned->back playing')
                        if size0 and L3 and L3['canvas'] and (abs(L3['canvas'][2] - size0[2]) > 3 or abs(L3['canvas'][3] - size0[3]) > 3):
                            note(page, shape, 'rotate', f'{way}: after turning and back the game picture is {L3["canvas"][2:]} not {size0[2:]}')
                            shot(pg, tag + '-4back')
                        step(tag + ' mashing')
                        mash(pg, w, h, 30, gap=50)
                        hold(pg, w / 2, h * 0.6, 1500)
                        pg.set_viewport_size({'width': h, 'height': w}); mash(pg, h, w, 12, gap=40)
                        pg.set_viewport_size({'width': w, 'height': h}); mash(pg, w, h, 12, gap=40)
                        pg.wait_for_timeout(1500)
                        L4 = scan(pg, page, shape, f'{way} after mashing')
                        blank = shot(pg, tag + '-5mashed')
                        if blank: note(page, shape, 'blank', f'{way}: screen went one flat color after mashing')
                        A = audio(pg)
                        summary[tag] = {'audio': A, 'state': L4 and L4['state'], 'menu': L4 and L4['menu'], 'url': L4 and L4['url']}
                    else:
                        step(tag + ' mashing page')
                        mash(pg, w, h, 35, gap=60)
                        hold(pg, w / 2, h / 2, 1500)
                        pg.set_viewport_size({'width': h, 'height': w}); pg.wait_for_timeout(1500)
                        scan(pg, page, shape, f'{way}->turned')
                        shot(pg, tag + '-3turned')
                        pg.set_viewport_size({'width': w, 'height': h}); pg.wait_for_timeout(1500)
                        L4 = scan(pg, page, shape, f'{way} after mashing')
                        blank = shot(pg, tag + '-5mashed')
                        if blank: note(page, shape, 'blank', f'{way}: screen went one flat color after mashing')
                        summary[tag] = {'audio': audio(pg), 'url': L4 and L4['url'], 'menu': L4 and L4['menu']}
                except Exception as e:
                    note(page, shape, 'crash-test', f'{way}: test step failed: {str(e)[:150]}')
                    shot(pg, tag + '-x')
                for e in sorted(set(errs))[:4]:
                    note(page, shape, 'js-error', f'{way}: {e} (pages visited: {" > ".join(route)})')
                if len(set(route)) > 1: print(f'ROUTE {tag}: {" > ".join(route)}', flush=True)
                ctx.close()
        print('DONE', page, flush=True)
    b.close()

print('SUMMARY ' + json.dumps(summary, separators=(',', ':')))
print('FINDINGS ' + json.dumps(findings, separators=(',', ':')))
