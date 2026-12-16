// =====================================================================
// The developer's diagnostics screen (Dec 16, 2026, visual modernization). NOT for players: it only loads when a game's
// address ends in ?debug (for example .../kidsgame/rc/index.html?debug), see the end of "On-screen touch buttons" in shared.js.
//
// Shows, twice a second: pictures a second (now / average / the slowest 1%), how long one picture + one game step takes,
// how many drawing orders a picture needs, sparkles and other bits flying about, physics bodies, sharpness (lite), memory,
// and how much was loaded. The graph = the last 120 pictures (green line = 60 a second, red = 30).
// The switches turn one effect off at a time: if the numbers get better, that effect is the slow one.
// A game can add its own lines with config.debug = (g) => ({ 'cars': 4 }).  Press ` or the DEV badge to fold it up.
// Test hook: __devtools() = the numbers.
// =====================================================================
(function () {
  'use strict';
  const g = window.__game; if (!g || !Arcade.perf) return;
  const cv = document.querySelector('.ar-stage canvas'), ctx = cv.getContext('2d');
  // ---- count the drawing orders (only while this screen is open: the counting itself costs a little) ----
  let calls = 0, callsShown = 0;
  for (const m of ['fill', 'stroke', 'drawImage', 'fillRect', 'strokeRect', 'fillText', 'strokeText', 'clip']) { const o = ctx[m]; ctx[m] = function () { calls++; return o.apply(this, arguments); }; }
  // ---- switches ----
  const P = Arcade.Particles.prototype, burst = P.burst, off = {};
  const SW = {
    sparkles: (on) => { P.burst = on ? burst : function () {}; },
    camera: (on) => { const f = g.film, j = g.juice; if (!f._p) { f._p = f.push; f._s = f.slow; j._sh = j.shake; j._r = j.rush; } f.push = on ? f._p : () => {}; f.slow = on ? f._s : () => {}; j.shake = on ? j._sh : () => {}; j.rush = on ? j._r : () => {}; },
    sharp: (on) => g.setLite(on ? 0 : 2),
  };
  const box = document.createElement('div');
  box.id = 'ar-dev'; box.setAttribute('data-dev', '1');
  box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99;font:12px/1.45 ui-monospace,Menlo,Consolas,monospace;color:#d7ffe0;background:rgba(10,14,24,.86);border-radius:10px;padding:8px 10px;min-width:230px;pointer-events:none;white-space:pre';
  box.innerHTML = '<b style="cursor:pointer;pointer-events:auto">DEV</b><div data-b><canvas width="240" height="44" style="display:block;margin:4px 0"></canvas><div data-t></div><div data-s style="margin-top:6px"></div></div>';
  document.body.appendChild(box);
  const body = box.querySelector('[data-b]'), txt = box.querySelector('[data-t]'), gr = box.querySelector('canvas').getContext('2d');
  for (const k in SW) {
    const b = document.createElement('button'); b.textContent = k + ' on'; b.dataset.sw = k;
    b.style.cssText = 'font:inherit;margin-right:5px;border-radius:6px;border:1px solid #5d7; background:#143; color:#d7ffe0;padding:3px 7px;cursor:pointer;pointer-events:auto';
    b.onclick = (e) => { e.stopPropagation(); off[k] = !off[k]; SW[k](!off[k]); b.textContent = k + (off[k] ? ' OFF' : ' on'); b.style.background = off[k] ? '#632' : '#143'; b.blur(); };
    box.querySelector('[data-s]').appendChild(b);
  }
  const fold = () => { body.hidden = !body.hidden; };
  box.querySelector('b').onclick = fold;
  addEventListener('keydown', (e) => { if (e.code === 'Backquote') fold(); });
  // ---- measuring ----
  const times = []; let last = performance.now(), frames = 0, sum = 0, now = {};
  let loaded = { n: 0, kb: 0 };
  const files = () => { const L = performance.getEntriesByType('resource'); loaded = { n: L.length, kb: Math.round(L.reduce((a, r) => a + (r.decodedBodySize || 0), 0) / 1024) }; };
  Arcade.perf.reset();
  (function tick(t) {
    requestAnimationFrame(tick);
    const ms = t - last; last = t; if (ms > 0 && ms < 1000) { times.push(ms); sum += ms; frames++; if (times.length > 600) times.shift(); }
    callsShown = calls || callsShown; calls = 0;
  })(last);
  setInterval(() => {
    if (!times.length) return;
    const L = times.slice(-60), s = times.slice().sort((a, b) => b - a), c = Arcade.perf.cost(); files();
    const w = window.__clawState && __clawState() && __clawState().bodies;
    now = { fps: +(1000 * L.length / L.reduce((a, b) => a + b, 0)).toFixed(1), avg: +(1000 * frames / sum).toFixed(1), low: +(1000 / s[Math.floor(s.length * 0.01)]).toFixed(1),
      draw: +(c.draw || 0).toFixed(2), worst: +(c.worst || 0).toFixed(1), step: +(c.step || 0).toFixed(3), calls: callsShown, bits: g.particles.list.length, reused: Arcade.Particles.bin.length,
      bodies: typeof w === 'number' ? w : null, lite: g.lite(), px: cv.width + ' x ' + cv.height, film: g.film.info().rate, mem: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, files: loaded.n, kb: loaded.kb, state: g.state };
    Arcade.perf.reset();
    if (body.hidden) return;
    let extra = ''; try { const d = g.config && g.config.debug && g.config.debug(g); for (const k in d || {}) extra += `\n${k.padEnd(10)} ${d[k]}`; } catch (e) { extra = '\n' + e.message; }
    const hint = now.draw > 14 ? 'drawing is the slow part' : now.step * 2 > 8 ? 'the game rules are the slow part' : now.fps < 50 ? 'something else (the browser painting)' : 'fine';
    txt.textContent = `fps        ${now.fps}  (avg ${now.avg}, low ${now.low})\npicture    ${now.draw} ms  (worst ${now.worst})\ngame step  ${now.step} ms\norders     ${now.calls} a picture\nbits       ${now.bits}  (${now.reused} waiting to be reused)\n` +
      (now.bodies != null ? `bodies     ${now.bodies}\n` : '') + `sharpness  ${['sharp', 'fast', 'fastest'][now.lite]}  ${now.px}\nmemory     ${now.mem == null ? '?' : now.mem + ' MB'}\nloaded     ${now.files} files, ${now.kb} KB\nslow spot  ${hint}${extra}`;
    gr.fillStyle = '#0c1120'; gr.fillRect(0, 0, 240, 44);
    times.slice(-120).forEach((m, i) => { const h = Math.min(44, m); gr.fillStyle = m < 20 ? '#5fe08a' : m < 36 ? '#ffd166' : '#ff5f7e'; gr.fillRect(i * 2, 44 - h, 2, h); });
    gr.fillStyle = 'rgba(95,224,138,.6)'; gr.fillRect(0, 44 - 16.7, 240, 1); gr.fillStyle = 'rgba(255,95,126,.6)'; gr.fillRect(0, 44 - 33.3, 240, 1);
  }, 500);
  window.__devtools = () => Object.assign({ open: !body.hidden, off: Object.assign({}, off) }, now);
})();
