"""Pictures of Potion Quest's art: every hero in every pose, the baddies, and the places.
Run:  python3 tools/preview_quest.py          -> tests/out/quest/heroes.png, foes.png, place-*.png
"""
import pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out' / 'quest'; OUT.mkdir(parents=True, exist_ok=True)
want = sys.argv[1:] or ['heroes', 'foes', 'places']
SHOT = "(c) => c.toDataURL('image/png').split(',')[1]"
import base64
def save(pg, js, name): (OUT / name).write_bytes(base64.b64decode(pg.evaluate('(async () => { ' + js + " return cv.toDataURL('image/png').split(',')[1]; })()"))); print(OUT / name)
CV = "const cv = document.createElement('canvas'); cv.width = %d; cv.height = %d; const c = cv.getContext('2d'); c.fillStyle = '%s'; c.fillRect(0, 0, cv.width, cv.height);"
with sync_playwright() as pw:
    b = pw.chromium.launch(); pg = b.new_page(viewport={'width': 960, 'height': 540})
    pg.on('pageerror', lambda e: print('ERROR', e))
    pg.goto((ROOT / 'quest' / 'index.html').as_uri()); pg.wait_for_timeout(700)
    if 'heroes' in want:
        save(pg, CV % (2100, 1560, '#e9dcb8') + """
          const H = QuestHeroes, cols = [['idle', .3], ['run', .2], ['run', .7], ['jump', 0], ['fall', 0], ['cast', .2], ['cheer', .25], ['nap', 0]], S = ['hurt', 'look', 'wave'];
          let row = 0; for (const kind of ['knight', 'ranger', 'wizard']) {
            let x = 0; const cell = (pose, o) => { c.save(); c.translate(90 + (x % 13) * 160, 210 + (row + Math.floor(x / 13)) * 260); c.scale(1.25, 1.25); H.hero(c, kind, 0, 0, 1, Object.assign({ pose }, o)); if (o && o.k != null) H.swoosh(c, 0, 0, 1, 90, o.k, kind, o.n); c.restore(); x++; };
            for (const [n, t] of cols) cell(H.CLIPS[n](t, { ph: t * 6.28 }), { z: n === 'jump' || n === 'fall' ? 25 : 0, cape: n === 'run' ? 1 : 0, mood: n === 'nap' ? 'nap' : n === 'cheer' ? 'cheer' : 'happy' });
            for (const n of S) cell(H.SHOTS[n].pose(.2, .3), { mood: n === 'hurt' ? 'oops' : 'happy' });
            cell(H.SHOTS.kick.pose(.4), { z: 40, mood: 'brave', n: 3, k: .4, cape: .8 }); cell(H.CLIPS.idle(0), { hat: 'crown' });
            H.COMBO[kind].forEach((n, i) => { for (const k of i === 2 ? [.08, .25, .42, .55, .8] : [.1, .25, .38, .7]) cell(H.SHOTS[n].pose(k), { mood: 'brave', k, n: i }); });
            row += 2;
          }""", 'heroes.png')
    if 'foes' in want:
        save(pg, CV % (1900, 900, '#e9dcb8') + """
          const T = ['mini', 'blob', 'bigblob', 'hopper', 'roller', 'shroom', 'flutter', 'shell', 'rocky', 'snowpal', 'king', 'snowking'], R = { mini: 16, blob: 24, bigblob: 36, hopper: 24, roller: 28, shroom: 26, flutter: 22, shell: 26, rocky: 36, snowpal: 26, king: 62, snowking: 56 };
          ['chase', 'windup', 'stun'].forEach((state, j) => { let x = 60; for (const type of T) { const r = R[type]; x += r * 1.4 + 18; c.save(); QuestArt.foe(c, { type, r, x, y: 290 + j * 290, z: type === 'flutter' ? 60 : 0, face: -1, state, t: .3, flash: 0, spin: 0, hp: 3, balls: 3 }, 1 + j * .3); c.restore(); x += r * 1.4 + 18; } });""", 'foes.png')
    if 'places' in want:
        for th in ['meadow', 'woods', 'castle', 'snow']:
            save(pg, CV % (1920, 1080, '#000') + f"""c.scale(2, 2); const S = QuestArt; S.background(c, '{th}', 500, 3, 960, 540, 330);
              QuestHeroes.hero(c, 'knight', 300, 440, 1, {{}}); QuestArt.foe(c, {{ type: 'blob', r: 24, x: 620, y: 450, face: -1, state: 'chase', t: 1, flash: 0, hp: 3 }}, 1); if (S.front) S.front(c, '{th}', 500, 3, 960, 540, 330);""", f'place-{th}.png')
    b.close()
