"""Preview: every tracing letter + number (abc/trace.js), stroke by stroke.

Run:  python3 tools/preview_trace.py   ->  tests/out/preview_trace.png
Each stroke has its own color, a green dot where it starts and an arrow where it ends.
"""
import pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
HTML = """<canvas id=c width=1500 height=780></canvas><script src='%s'></script><script>
const c = document.getElementById('c'), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1500, 780);
const cols = ['#ef476f', '#118ab2', '#06d6a0', '#ff8c42'];
const all = (AbcTrace.LETTERS + AbcTrace.NUMBERS).split('');
all.forEach((ch, i) => {
  const ox = 20 + (i %% 12) * 122, oy = 20 + Math.floor(i / 12) * 250, k = 1.4;
  x.strokeStyle = '#ddd'; x.lineWidth = 1; x.strokeRect(ox, oy, 100 * k, 140 * k);
  AbcTrace.glyph(ch).strokes.forEach((s, j) => {
    x.strokeStyle = cols[j]; x.lineWidth = 7; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath();
    s.pts.forEach((p, n) => n ? x.lineTo(ox + p[0] * k, oy + p[1] * k) : x.moveTo(ox + p[0] * k, oy + p[1] * k)); x.stroke();
    const p0 = s.pts[0], pe = s.pts[s.pts.length - 1], pb = s.pts[Math.max(0, s.pts.length - 4)];
    x.fillStyle = '#2b9348'; x.beginPath(); x.arc(ox + p0[0] * k, oy + p0[1] * k, 7, 0, 7); x.fill();
    x.fillStyle = '#000'; x.font = 'bold 12px sans-serif'; x.fillText(j + 1, ox + p0[0] * k - 4, oy + p0[1] * k + 4);
    const a = Math.atan2(pe[1] - pb[1], pe[0] - pb[0]);
    x.save(); x.translate(ox + pe[0] * k, oy + pe[1] * k); x.rotate(a); x.fillStyle = cols[j];
    x.beginPath(); x.moveTo(8, 0); x.lineTo(-8, -8); x.lineTo(-8, 8); x.fill(); x.restore();
  });
});
</script>"""
with sync_playwright() as pw:
    b = pw.chromium.launch(); pg = b.new_page(viewport={'width': 1500, 'height': 780})
    f = OUT / 'preview_trace.html'; f.write_text(HTML % (ROOT / 'abc' / 'trace.js').as_uri())
    pg.goto(f.as_uri()); pg.wait_for_timeout(200)
    pg.screenshot(path=str(OUT / 'preview_trace.png')); b.close()
print('tests/out/preview_trace.png')
