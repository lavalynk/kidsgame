"""Scratch: tap the home screen like a kid, many rounds, and say what was tapped right before any freeze."""
import os, sys, time, json, random, threading, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
seed = int(os.environ.get('SEED', '1')); random.seed(seed)
st = {'t': time.time(), 'what': 'start'}
def step(w): st['t'] = time.time(); st['what'] = w; print('STEP', w, flush=True)
def watch():
    while True:
        time.sleep(3)
        if time.time() - st['t'] > 30:
            print('HANG', json.dumps(st['what']), flush=True); os._exit(3)
threading.Thread(target=watch, daemon=True).start()
SIZES = [(390, 844), (844, 390), (820, 1180), (1180, 820)]
with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for rnd in range(6):
        for (w, h) in SIZES:
            ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True)
            pg = ctx.new_page()
            pg.on('pageerror', lambda e: print('PAGEERROR', str(e)[:200], flush=True))
            pg.on('console', lambda m: print('CONSOLE', m.text[:160], flush=True) if m.text.startswith('BEAT') or m.type in ('error','warning') else None)
            pg.add_init_script("setInterval(() => { const t = performance.now(); if (!window.__lb || t - window.__lb > 900) { console.log('BEAT ' + Math.round(t) + ' ' + location.pathname.split('/').slice(-2).join('/') + ' vis=' + document.visibilityState); window.__lb = t; } }, 1000);")
            step(f'r{rnd} {w}x{h} load'); pg.goto((ROOT / 'index.html').as_uri()); pg.wait_for_timeout(1500)
            for k in range(12):
                x, y = random.randint(5, w - 5), random.randint(5, h - 5)
                try:
                    info = pg.evaluate("""([x,y]) => { const M = window.ArcadeMenus; let it = null;
                        try { it = M && M.isOpen ? (M.list()||[]).find(i => x>=i.x && x<=i.x+i.w && y>=i.y && y<=i.y+i.h) : null } catch(e) {}
                        const el = document.elementFromPoint(x,y);
                        return {url: location.pathname.split('/').slice(-2).join('/'), screen: M && M.isOpen ? M.screen() : '-', item: it ? (it.attr||it.label) : null,
                                el: el ? (el.tagName + '.' + (el.className||'').toString().slice(0,40) + '#' + (el.id||'')) : null} }""", [x, y])
                except Exception as e:
                    info = {'err': str(e)[:80]}
                step(f'r{rnd} {w}x{h} tap {k} at {x},{y} {json.dumps(info)}')
                pg.touchscreen.tap(x, y)
                pg.wait_for_timeout(250)
            ctx.close()
    b.close()
print('DONE probe')
