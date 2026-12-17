"""Automated test: Claw Catch with friends (20-point plan #13): two phones take turns on ONE machine.

Run:  python3 tests/test_claw_friends.py
Starts a local switchboard (server/, "npx wrangler dev", like tests/test_friends.py), opens two
"phones", meets in a room, starts the Toy Box and plays every turn (4 each) by sliding the claw
over the best toy and pressing the button. Checks:
- the same turn order on both phones, only the phone whose turn it is can drop the claw
- the watching phone draws the SAME toys (same ids, close to the same spots) from the snapshots,
  without running physics, and the snapshot fits the switchboard's 1 KB
- when the turn passes, the next phone builds its physics pile from where the toys were
- a prize shows on both phones and counts for whoever won it (their own Prize Shelf only)
- both phones agree on everyone's prizes; results list both players with one winner (or a tie)
Screenshots: tests/out/claw-friends-*.png
"""
import sys, time, socket, subprocess, pathlib, os, signal, json
from playwright.sync_api import sync_playwright
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
PORT = 8798
fails, errors = [], []

def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

wr = os.environ.get('WRANGLER', 'npx --yes wrangler@4')
srv = subprocess.Popen(f'{wr} dev --port {PORT} --ip 127.0.0.1', shell=True, cwd=ROOT / 'server',
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, preexec_fn=os.setsid)
for _ in range(120):
    try: socket.create_connection(('127.0.0.1', PORT), 1).close(); break
    except OSError: time.sleep(1)
time.sleep(2)

FR = '__clawState().friends'
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        phones = []
        for i in range(2):
            ctx = b.new_context(viewport={'width': 1280, 'height': 760})
            pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
            pg.goto((ROOT / 'claw' / 'index.html').as_uri())
            pg.evaluate(f"localStorage.clear(); localStorage.setItem('kidsArcade.server', 'ws://127.0.0.1:{PORT}')")
            pg.reload(); pg.wait_for_timeout(500)
            # two different animals, so the screenshots show whose turn it is
            pg.evaluate("Arcade.profiles.update(Arcade.profiles.active().id, %s)" % ["{pet: 'cat', color: '#ef476f'}", "{pet: 'dog', color: '#4cc9f0'}"][i])
            cm.to_title(pg)
            phones.append(pg)
        a, c = phones
        check(cm.find(a, 'friends') is not None, 'the title menu has a Friends picture button')

        # meet in a room
        cm.tap(a, 'friends'); a.wait_for_timeout(200); cm.click(a, '[data-host]')
        a.wait_for_function('Arcade.net.party.room && Arcade.net.party.room.seat != null', timeout=10000)
        code = a.evaluate('Arcade.net.party.code')
        cm.tap(c, 'friends'); c.wait_for_timeout(200); cm.click(c, '[data-joinroom]'); c.wait_for_timeout(200)
        for n in code: cm.click(c, f'[data-pic="{n}"]'); c.wait_for_timeout(80)
        a.wait_for_function("Object.keys(Arcade.net.party.peers).length === 1", timeout=8000)
        a.wait_for_timeout(300)
        check(cm.count(a, '[data-pick]') == 4, 'the room maker picks one of the 4 machines')
        a.screenshot(path=str(OUT / 'claw-friends-lobby.png'))
        cm.click(a, '[data-pick="toys"]')
        for p in phones: p.wait_for_function(f'typeof __clawState === "function" && __clawState() && {FR}', timeout=8000)
        fa, fc = a.evaluate(FR), c.evaluate(FR)
        check(fa['order'] == fc['order'] == [0, 1] and fa['turn'] == fc['turn'] == 0, f"same turn order on both phones, room maker first ({fa['order']}/{fc['order']})")
        check(a.evaluate('__clawState().machine') == c.evaluate('__clawState().machine') == 'toys', 'both phones play the Toy Box')
        a.wait_for_timeout(1500)
        fa, fc = a.evaluate(FR), c.evaluate(FR)
        check(fa['mine'] and not fc['mine'], "A's turn on A, B watches")
        check(fc['snaps'] > 5, f"B gets A's snapshots ({fc['snaps']})")
        check(0 < fa['sentLen'] < 1000, f"a snapshot fits the switchboard's 1 KB ({fa['sentLen']} bytes)")
        check(fc['physics'] == 0 and fa['physics'] == len(fa['uids']), f"only A runs the physics (A {fa['physics']}, B {fc['physics']})")
        ta = {t['id'] + str(i): t for i, t in enumerate(a.evaluate('__clawState().toys'))}
        check(sorted(fa['uids']) == sorted(fc['uids']), "B shows the same toys as A")
        sa, sc = a.evaluate('__clawState().toys'), c.evaluate('__clawState().toys')
        far = max(abs(x['x'] - y['x']) + abs(x['y'] - y['y']) for x, y in zip(sorted(sa, key=lambda t: (t['id'], t['x'])), sorted(sc, key=lambda t: (t['id'], t['x']))))
        check(far < 12, f"... in the same spots (worst {far} px apart)")
        c.screenshot(path=str(OUT / 'claw-friends-watch.png'))
        c.evaluate('__clawTest.drop()'); c.wait_for_timeout(200)
        check(c.evaluate('__clawState().phase') != 'down' and c.evaluate(FR)['done']['1'] == 0, "B can't drop the claw on A's turn")

        caught = 0
        for turn in range(8):
            me, other = (a, c) if turn % 2 == 0 else (c, a)
            seat = turn % 2
            me.wait_for_function(f'{FR}.mine && __clawState().phase === "aim"', timeout=15000)
            if turn == 1:
                fc = c.evaluate(FR)
                check(fc['physics'] > 8 and fc['physics'] == len(fc['uids']), f"B's turn: B built its physics pile from A's last snapshot ({fc['physics']} toys)")
                # (Dec 17: A drops its own pile as soon as B's first picture arrives over the network: wait for it
                # rather than looking at once)
                try: a.wait_for_function(f"{FR}.physics === 0 || {FR}.snaps > 0", timeout=5000); watching = True
                except Exception: watching = False
                check(watching, f"A watches now ({a.evaluate(FR)['physics']} toys, {a.evaluate(FR)['snaps']} pictures from B)")
            me.wait_for_function('__clawTest.moving() < 0.3', timeout=6000)
            best = me.evaluate('__clawTest.best()')
            me.evaluate(f'__clawTest.moveTo({best["x"]})'); me.wait_for_timeout(150)
            me.evaluate('__clawTest.drop()')
            me.wait_for_timeout(700)
            if turn == 0:
                cx_me, cx_o = me.evaluate('__clawState().cx'), other.evaluate('__clawState().cx')
                dr_me, dr_o = me.evaluate('__clawState().drop'), other.evaluate('__clawState().drop')
                check(abs(cx_me - cx_o) < 20 and abs(dr_me - dr_o) < 60, f"B sees A's claw going down ({cx_me:.0f},{dr_me:.0f} / {cx_o:.0f},{dr_o:.0f})")
                other.screenshot(path=str(OUT / 'claw-friends-drop.png'))
            # wait for a prize show on the watching phone (if any), then for the turn to end on both phones
            for p in phones: p.wait_for_function(f'{FR}.done["{seat}"] === {turn // 2 + 1}', timeout=20000)
        for p in phones: p.wait_for_function('ArcadeMenus.isOpen && ArcadeMenus.screen() === "results"', timeout=10000)
        a.wait_for_timeout(500)
        wa, wc = a.evaluate(FR)['won'], c.evaluate(FR)['won']
        check(wa == wc, f'both phones agree on the prizes ({wa} / {wc})')
        check(sum(len(v) for v in wa.values()) > 0, 'somebody won a prize')
        mine_a, mine_c = a.evaluate('__clawState().won'), c.evaluate('__clawState().won')
        check(mine_a == wa['0'] and mine_c == wa['1'], 'each prize counts for whoever won it')
        got_a = a.evaluate("(Arcade.store.load().games.claw || {}).data || {}").get('got', {})
        check(sum(got_a.values()) == len(wa['0']), f"A's Prize Shelf holds only A's prizes ({got_a})")
        txt = [p.evaluate("JSON.stringify(ArcadeMenus.current(), (k, v) => ['svg', 'icon', 'pic', 'logo', 'img'].includes(k) ? undefined : v)") for p in phones]
        tie = len(wa['0']) == len(wa['1'])
        check(tie and all('tie' in t.lower() for t in txt) or (not tie and (('You won' in txt[0]) != ('You won' in txt[1]))),
              f'one winner (or a tie) ({txt[0][:40]!r} / {txt[1][:40]!r})')
        check(all('again' in t and 'friends' in t.lower() for t in txt), 'results have Again + Friends')
        a.screenshot(path=str(OUT / 'claw-friends-results.png'))
        # Again: everyone starts a new round on the same machine
        cm.tap(a, 'again')
        c.wait_for_function(f'{FR} && {FR}.done["0"] === 0 && __clawState().phase !== "over"', timeout=8000)
        check(c.evaluate('__clawState().machine') == 'toys', 'Again starts both phones on the same machine')
        b.close()
finally:
    os.killpg(os.getpgid(srv.pid), signal.SIGTERM)

check(not errors, f'no JavaScript errors {errors[:3]}')
print(f'\n{len(fails)} failed' if fails else '\nALL PASSED')
sys.exit(1 if fails else 0)
