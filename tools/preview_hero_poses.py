"""Every Jungle Jump hero in every pose + move (Dec 16, visual modernization): tests/out/preview_hero_poses.png.
Run: python3 tools/preview_hero_poses.py   Rows = heroes; columns = the poses, then the one-time moves halfway through."""
import pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
JS = """() => {
  const A = __jungleArt, poses = ['idle', 'run', 'jump', 'fall', 'glide', 'hurt'], shots = Object.keys(A.HERO_SHOTS), S = 150;
  const cols = poses.concat(shots, ['turning', 'half blink', 'landing blend']), cv = document.createElement('canvas'); cv.width = cols.length * S; cv.height = A.HEROES.length * S + 24;
  const c = cv.getContext('2d'); c.fillStyle = '#bfe8c4'; c.fillRect(0, 0, cv.width, cv.height); c.font = '14px sans-serif'; c.fillStyle = '#000'; cols.forEach((n, i) => c.fillText(n, i * S + 8, 16));
  A.HEROES.forEach((h, r) => cols.forEach((n, i) => {
    const an = new Arcade.motion.Animator({ clips: A.HERO_CLIPS, shots: A.HERO_SHOTS, blend: 0.1 }), st = poses.includes(n) ? n : 'idle', o = { state: st, phase: 0.9, t: 0.3 };
    an.reset(n === 'landing blend' ? 'fall' : st); if (n === 'landing blend') { an.play('idle'); an.shot('land'); }
    if (shots.includes(n)) { an.shot(n); for (let k = 0; k < 120 * A.HERO_SHOTS[n].secs * 0.45; k++) an.step(1 / 120, { ph: 0, t: 0.3 }); }
    o.pose = Object.assign({}, an.step(n === 'landing blend' ? 0.05 : 1 / 120, { ph: 0.9, t: 0.3 })); if (n === 'turning') o.turn = -0.1; if (n === 'half blink') { o.lid = 0.5; o.lookX = 1; }
    c.save(); c.translate(i * S + S / 2, (r + 1) * S + 10); c.scale(2, 2); A.drawHero(c, h, 0, 0, o); c.restore();
  }));
  return cv.toDataURL();
}"""
with sync_playwright() as pw:
    b = pw.chromium.launch(); pg = b.new_page(); pg.goto((ROOT / 'jungle' / 'index.html').as_uri()); pg.wait_for_function('window.__jungleArt')
    import base64; (OUT / 'preview_hero_poses.png').write_bytes(base64.b64decode(pg.evaluate(JS).split(',')[1])); b.close()
print('-> tests/out/preview_hero_poses.png')
