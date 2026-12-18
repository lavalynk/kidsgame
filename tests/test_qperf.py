"""Scratch (never merged): Potion Quest frame times on a slow phone (CPU throttled) in the busiest fights."""
import json, pathlib, collections
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'quest' / 'index.html').as_uri()
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for rate in (4,):
        pg = b.new_page(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True, device_scale_factor=2)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(URL)
        prof = {'active': 'p1', 'list': [{'id': 'p1', 'name': '', 'pet': 'cat', 'color': '#ef476f', 'age': 'big'}]}
        pg.evaluate("p => { localStorage.clear(); localStorage.setItem('kidsArcade.profiles', p); }", json.dumps(prof))
        pg.add_init_script('''(() => { const o = CanvasRenderingContext2D.prototype.getImageData; window.__gid = {};
          CanvasRenderingContext2D.prototype.getImageData = function (...a) { const k = (new Error().stack || '').split('\\n').slice(2, 7).map(l => l.trim().replace(/\\?v=\\d+/, '')).join(' < ') + ' [' + this.canvas.width + 'x' + this.canvas.height + ']'; window.__gid[k] = (window.__gid[k] || 0) + 1; return o.apply(this, a); }; })()''')
        pg.reload(); pg.wait_for_timeout(1000)
        cdp = pg.context.new_cdp_session(pg)
        cdp.send('Emulation.setCPUThrottlingRate', {'rate': rate})
        for sid, nf in (('s12', False), ('s12', True), ('s15', False), ('s15', True)):
            pg.evaluate(f'document.activeElement && document.activeElement.blur(); __game.play({{ id: "{sid}", fresh: true }})'); pg.wait_for_timeout(3000)
            pg.evaluate('__questPick(2); __questWave(__questState().waves - 1); __questBot(true, 1); __questGive && __questGive(3)')
            try: pg.wait_for_function("__questState().bossType", timeout=30000)
            except Exception: pass
            pg.wait_for_timeout(1500)
            pg.evaluate(f'window.__gid = {{}}; QuestArt.noFilter = {str(nf).lower()}')
            cdp.send('Profiler.enable'); cdp.send('Profiler.start')
            d = pg.evaluate('''() => new Promise(res => { const out = []; let last = performance.now(); const t0 = last;
              const sh = []; function f(now) { out.push(now - last); const i = QuestScenery.info(); sh.push(i ? i.sharp : 0); if (now - last > 150) (window.__long = window.__long || []).push([Math.round(now - last), sh[sh.length - 2], sh[sh.length - 1], (__questState().intro || ''), __questState().phase]); last = now; if (now - t0 < 8000) requestAnimationFrame(f); else res({ dts: out, foes: __questState().foes || 0 }); }
              requestAnimationFrame(f); })''')
            p = cdp.send('Profiler.stop')['profile']
            dts = sorted(d['dts'][2:]); n = len(dts)
            avg = sum(dts) / n
            print(f"PERF rate={rate} {sid} noFilter={nf}: fps={1000/avg:.1f} p50={dts[n//2]:.1f}ms p95={dts[int(n*.95)]:.1f}ms max={dts[-1]:.1f}ms frames={n}", flush=True)
            nodes = {x['id']: x for x in p['nodes']}; self_t = collections.Counter()
            dt = p['timeDeltas']
            for sidx, s in enumerate(p['samples']):
                nd = nodes[s]['callFrame']; key = f"{nd['functionName'] or '(anon)'} {pathlib.Path(nd['url']).name}:{nd['lineNumber']+1}"
                self_t[key] += dt[sidx] if sidx < len(dt) else 0
            tot = sum(self_t.values())
            for k, v in self_t.most_common(14): print(f"  PROF {sid} {100*v/tot:5.1f}% {k}", flush=True)
            print(f"  LONG {sid} {pg.evaluate('window.__long || []')}", flush=True); pg.evaluate('window.__long = []')
            for k, v in sorted(pg.evaluate('window.__gid').items(), key=lambda kv: -kv[1])[:6]: print(f"  GID {sid} x{v} {k[:400]}", flush=True)
            pg.evaluate('__questBot(false)')
        pg.close()
    b.close()
for e in errs[:20]: print('ERR', e)
print('ERRORS', len(errs))
