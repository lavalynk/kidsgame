"""Automated test: stickers come alive (Dec 11, 20-point plan #14).

Run:  python3 tests/test_sticker_alive.py
Checks:
  * every sticker (all 80) has a dance, a sound and its bits (stickers/alive.js MOVES), and every sound plays
  * tapping a sticker you have opens it big on a moving stage: it dances (the picture really moves) + plays its sound
  * tapping the sticker again, the "dance again" button and Space dance again; closing stops the stage
  * the sticker of the day: a round button at the top of the book (+ the star on its page tile); the same one all day,
    saved per player, a different one on another day, never the same two days running; opens with a party (2 dances)
  * no stickers yet: the sticker of the day is one to find (how to get it + Play)
  * Calm motion: only a small hop
  * a phone held upright: the stage + buttons fit, the button is big enough
Screenshots land in tests/out/.
"""
import sys, pathlib
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
URL = (ROOT / 'stickers' / 'index.html').as_uri()
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

HAVE = ['bike-1', 'piano-3', 'feed-3', 'rc-0', 'maze-3', 'jungle-2']
def setup(pg, have=HAVE, day='2026-12-11', extra=''):
    pg.goto(URL)
    pg.evaluate(f"""localStorage.clear();
      localStorage.setItem('kidsArcade.v1', JSON.stringify({{stickers: {{have: {have!r}, seen: {have!r}}}}}));
      localStorage.setItem('kidsArcade.testDay', '{day}'); {extra}""")
    pg.reload(); cm.wait_screen(pg, 'stickers-book'); pg.wait_for_timeout(300)

# how much of the stage canvas is painted, and a small fingerprint of where
STAGE = """(() => { const st = StickerAlive.last; if (!st) return null; const c = st.canvas, x = c.getContext('2d');
  const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0, sx = 0, sy = 0;
  for (let i = 3; i < d.length; i += 16) if (d[i] > 200) { n++; const p = (i - 3) / 4; sx += p % c.width; sy += Math.floor(p / c.width); }
  let sig = []; for (let i = 0; i < d.length; i += 4 * 97) sig.push(d[i] >> 4);
  return { n, cx: n ? sx / n : 0, cy: n ? sy / n : 0, w: c.width, sticker: st.sticker, running: st.running(), sig }; })()"""

with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={'width': 1280, 'height': 760})
    pg.on('pageerror', lambda e: errors.append(str(e)))
    setup(pg)

    # ---- every sticker has its moves, every sound plays ----
    r = pg.evaluate("""(() => { const A = StickerAlive, bad = [];
      for (const s of Arcade.stickers.list) { const m = A.MOVES[s.id];
        if (!m || !A.DANCES[m[0]] || !A.SOUNDS[m[1]] || !m[2]) bad.push(s.id); }
      const broke = []; for (const [k, f] of Object.entries(A.SOUNDS)) { try { f(); } catch (e) { broke.push(k + ': ' + e); } }
      const ds = []; for (const [k, f] of Object.entries(A.DANCES)) for (const p of [0, 0.3, 0.7, 0.999]) {
        const q = f(p); for (const v of Object.values(q)) if (typeof v === 'number' && !isFinite(v)) ds.push(k); }
      return { n: Arcade.stickers.list.length, moves: Object.keys(A.MOVES).length, bad, broke, ds,
        sounds: new Set(Object.values(A.MOVES).map(m => m[1])).size }; })()""")
    check(r['n'] == 80 and not r['bad'], f"every one of the {r['n']} stickers has a dance + sound + bits ({r['bad']})")
    check(not r['broke'], f"every sound plays ({r['broke']})")
    check(not r['ds'], 'every dance gives real numbers')
    check(r['sounds'] >= 50, f"lots of different sounds ({r['sounds']})")

    # ---- the sticker of the day ----
    t = cm.find(pg, 'today')
    today = pg.evaluate('__stickerAlive().today')
    check(t is not None and t['badge'] and t['say'] == 'Sticker of the day', f'the book has the sticker of the day button with a star ({t})')
    check(today in HAVE, f'it is one of your stickers ({today})')
    check(t and t['w'] >= 70, f"it's big enough to tap ({t and t['w']:.0f}px)")
    pg.screenshot(path=str(OUT / 'alive-book.png'))
    pg.evaluate(f'__bookShow("{today}")'); cm.wait_screen(pg, 'stickers-book'); pg.wait_for_timeout(200)
    tile = cm.find(pg, 'sticker-' + today)
    check(tile and tile['badge'], 'its own tile on its page has the star too')
    others = [i for i in cm.items(pg) if i['attr'].startswith('sticker-') and i['attr'] != 'sticker-' + today and i['badge']]
    check(not others, 'no other sticker has the star')
    pg.reload(); cm.wait_screen(pg, 'stickers-book')
    check(pg.evaluate('__stickerAlive().today') == today, 'the same sticker all day (after a reload)')
    saved = pg.evaluate("JSON.parse(localStorage.getItem('kidsArcade.v1')).stickers.today")
    check(saved and saved['id'] == today and saved['day'] == '2026-12-11', f'kept in the player\'s save ({saved})')
    days = []
    for d in ['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16']:
        pg.evaluate(f"localStorage.setItem('kidsArcade.testDay', '{d}')"); pg.reload(); cm.wait_screen(pg, 'stickers-book')
        days.append(pg.evaluate('__stickerAlive().today'))
    seq = [today] + days
    check(all(seq[i] != seq[i + 1] for i in range(len(seq) - 1)) and len(set(seq)) >= 3 and set(seq) <= set(HAVE),
          f'other days, other stickers (never the same two days running): {seq}')
    pg.evaluate("localStorage.setItem('kidsArcade.testDay', '2026-12-11')"); pg.reload(); cm.wait_screen(pg, 'stickers-book')

    # ---- it opens with a party ----
    cm.tap(pg, 'today'); cm.wait_screen(pg, 'stickers-one'); pg.wait_for_timeout(500)
    a = pg.evaluate('__stickerAlive()')
    check(a['dances'] == 1 and a['last']['party'] and a['last']['id'] == today and a['sounds'] == 1,
          f"the sticker of the day dances with a party + makes its sound ({a['last']}, {a['lastSound']})")
    pg.screenshot(path=str(OUT / 'alive-today.png'))
    cm.tap(pg, 'close'); cm.wait_screen(pg, 'stickers-book')

    # ---- tap a sticker: it dances (really moves) and makes its sound ----
    pg.evaluate('__bookShow("bike-1")'); cm.wait_screen(pg, 'stickers-book')
    cm.tap(pg, 'sticker-bike-1'); cm.wait_screen(pg, 'stickers-one')
    check(cm.find(pg, 'dancer') and cm.find(pg, 'dance') and cm.find(pg, 'close') and not cm.find(pg, 'play'),
          'a sticker you have: the stage, Close + Dance again (no Play)')
    pg.wait_for_timeout(350)
    a = pg.evaluate('__stickerAlive()')
    check(a['dances'] == 2 and a['last'] == {'id': 'bike-1', 'dance': 'spin', 'party': False} and a['lastSound'] == 'vroom',
          f"the wheel spins and goes vroom ({a['last']}, {a['lastSound']})")
    shots = []
    for i in range(6):
        shots.append(pg.evaluate(STAGE)); pg.wait_for_timeout(90)
    check(all(s['n'] > 400 for s in shots), f"the sticker is drawn on the stage ({[s['n'] for s in shots]})")
    moved = max(sum(1 for a, c in zip(s['sig'], shots[0]['sig']) if a != c) / len(s['sig']) for s in shots)
    check(moved > 0.03, f'the picture moves while it dances ({moved:.0%} of the stage changed)')
    pg.screenshot(path=str(OUT / 'alive-spin.png'))
    pg.wait_for_timeout(1500)
    n0 = pg.evaluate('__stickerAlive().dances')
    cm.tap(pg, 'dancer'); pg.wait_for_timeout(120)
    check(pg.evaluate('__stickerAlive().dances') == n0 + 1, 'tapping the sticker dances again')
    cm.tap(pg, 'dance'); pg.wait_for_timeout(120)
    check(pg.evaluate('__stickerAlive().dances') == n0 + 2, 'the Dance again button too')
    pg.keyboard.press('Space'); pg.wait_for_timeout(120)
    check(pg.evaluate('__stickerAlive().dances') == n0 + 3, 'and Space')
    check(cm.find(pg, 'dance')['say'] == 'Dance again', 'hold to hear: "Dance again"')
    # different stickers, different moves
    for sid, dance, snd in [('feed-3', 'wiggle', 'oink'), ('maze-3', 'shake', 'buzz'), ('jungle-2', 'swing', 'chime')]:
        cm.tap(pg, 'close'); cm.wait_screen(pg, 'stickers-book')
        pg.evaluate(f'__bookShow("{sid}")'); cm.wait_screen(pg, 'stickers-book')
        cm.tap(pg, 'sticker-' + sid); cm.wait_screen(pg, 'stickers-one'); pg.wait_for_timeout(400)
        a = pg.evaluate('__stickerAlive()')
        check(a['last']['dance'] == dance and a['lastSound'] == snd, f"{sid}: {dance} + {snd} ({a['last']['dance']}, {a['lastSound']})")
    pg.screenshot(path=str(OUT / 'alive-swing.png'))
    cm.tap(pg, 'close'); cm.wait_screen(pg, 'stickers-book'); pg.wait_for_timeout(200)
    check(not pg.evaluate('StickerAlive.last.running()'), 'closing stops the stage')
    # a sticker you don't have still shows how to get it (no stage)
    pg.evaluate('__bookShow("space-1")'); cm.wait_screen(pg, 'stickers-book')
    cm.tap(pg, 'sticker-space-1'); cm.wait_screen(pg, 'stickers-one')
    check(cm.find(pg, 'play') and not cm.find(pg, 'dancer'), "a sticker you don't have: how to get it + Play, no dancing")

    # ---- no stickers yet: the sticker of the day is one to find ----
    setup(pg, have=[])
    tid = pg.evaluate('__stickerAlive().today')
    check(tid and tid.endswith('-0'), f'no stickers yet: a "play once" sticker to find ({tid})')
    cm.tap(pg, 'today'); cm.wait_screen(pg, 'stickers-one')
    check(cm.find(pg, 'play') and not cm.find(pg, 'dancer'), 'it shows how to get it + a Play button')
    pg.close()

    # ---- Calm motion: a small hop only ----
    ctx = b.new_context(viewport={'width': 1280, 'height': 760}, reduced_motion='reduce')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    setup(pg)
    pg.evaluate('__bookShow("bike-1")'); cm.wait_screen(pg, 'stickers-book')
    cm.tap(pg, 'sticker-bike-1'); cm.wait_screen(pg, 'stickers-one'); pg.wait_for_timeout(400)
    a = pg.evaluate('__stickerAlive()')
    check(a['last']['dance'] == 'hop' and a['lastSound'] == 'vroom', f"Calm motion: just a little hop (still its sound) ({a['last']})")
    ctx.close()

    # ---- a phone held upright ----
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    setup(pg)
    t = cm.find(pg, 'today')
    check(t and t['w'] >= 64, f"phone: the sticker of the day button is big enough ({t and round(t['w'])}px)")
    pg.screenshot(path=str(OUT / 'alive-phone-book.png'))
    cm.tap(pg, 'today'); cm.wait_screen(pg, 'stickers-one'); pg.wait_for_timeout(600)
    its = {i['attr']: i for i in cm.items(pg)}
    ok = all(k in its and its[k]['shown'] and its[k]['y'] + its[k]['h'] <= 844 for k in ['dancer', 'close', 'dance'])
    check(ok and its['dancer']['w'] >= 260, f"phone: the stage + buttons fit ({its.get('dancer', {}).get('w')})")
    pg.screenshot(path=str(OUT / 'alive-phone.png'))
    ctx.close()
    b.close()

check(not errors, f'no JavaScript errors ({errors[:3]})')
print('\n' + ('ALL PASSED' if not fails else f'{len(fails)} FAILED'))
sys.exit(1 if fails else 0)
