"""Automated test: Friends games on two phones (through a local switchboard): RC, Hoops, Bike, Bubble School, Fishing, Archery.

Run:  python3 tests/test_friends.py
Starts a local copy of the switchboard (server/, with "npx wrangler dev"), opens two
"phones", makes a room on one, types the 3 pictures on the other, starts a race, drives
both cars on autopilot and checks each phone sees the other's car and both get results.
Needs Node (npx downloads wrangler the first time). Screenshots land in tests/out/.
"""
import sys, time, socket, subprocess, pathlib, os, signal
from playwright.sync_api import sync_playwright
import cmenu as cm          # (canvas menus: tests/cmenu.py)
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'tests' / 'out'; OUT.mkdir(exist_ok=True)
PORT = 8799
fails, errors = [], []
def players(p):
    """How many animals the lobby shows (the canvas lobby's second row: everyone in the room)."""
    if cm.is_canvas(p) and p.evaluate('ArcadeMenus.isOpen'): return p.evaluate('ArcadeMenus.current().rows[1].items.length')
    return p.locator('[data-players] .av').count()

def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

# the title menu's Friends button: an HTML button, or (games with canvas menus, tests/cmenu.py) a picture on the canvas
def to_menu(p):
    if cm.is_canvas(p): cm.to_title(p)
    else: p.mouse.click(640, 380); p.wait_for_timeout(700)
def has_friends(p):
    return cm.find(p, 'friends') is not None if cm.is_canvas(p) else p.locator('[data-friends]').count() == 1
def results_text(p, timeout=8000):
    """The results screen's words: the HTML panel, or (canvas menus) the open screen's description."""
    if cm.is_canvas(p):
        p.wait_for_function("ArcadeMenus.isOpen && ArcadeMenus.screen() === 'results'", timeout=timeout); p.wait_for_timeout(400)
        return p.evaluate("JSON.stringify(ArcadeMenus.current(), (k, v) => ['svg', 'icon', 'pic', 'logo', 'img'].includes(k) ? undefined : v)")
    p.wait_for_selector('.ar-results', timeout=timeout); p.wait_for_timeout(400)
    return p.locator('.ar-results').inner_text()
def press_friends(p):
    if cm.is_canvas(p): cm.tap(p, 'friends')
    else: p.click('[data-friends]')

# ---- start the switchboard locally ----
wr = os.environ.get('WRANGLER', 'npx --yes wrangler@4')
srv = subprocess.Popen(f'{wr} dev --port {PORT} --ip 127.0.0.1', shell=True, cwd=ROOT / 'server',
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, preexec_fn=os.setsid)
for _ in range(120):
    try: socket.create_connection(('127.0.0.1', PORT), 1).close(); break
    except OSError: time.sleep(1)
time.sleep(2)

try:
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        phones = []
        for i in range(2):
            ctx = b.new_context(viewport={'width': 1280, 'height': 760})
            # (privacy, Dec 18) remember every message this phone sends, to check no child's name goes out
            ctx.add_init_script("(() => { window.__sentMsgs = []; const s = WebSocket.prototype.send; WebSocket.prototype.send = function (d) { try { window.__sentMsgs.push(String(d)); } catch (e) {} return s.call(this, d); }; })()")
            pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
            pg.goto((ROOT / 'rc' / 'index.html').as_uri())
            pg.evaluate(f"localStorage.clear(); localStorage.setItem('kidsArcade.server', 'ws://127.0.0.1:{PORT}')")
            pg.evaluate("localStorage.setItem('kidsArcade.profiles', JSON.stringify({ active: 'p1', list: [{ id: 'p1', name: 'Zelda" + str(i) + "', pet: 'cat', color: '#ef476f' }] }))")
            pg.reload(); pg.wait_for_timeout(400)
            pg.wait_for_function("window.ArcadeMenus && ArcadeMenus.isOpen && ArcadeMenus.list().length > 0", timeout=8000)   # (Dec 17: straight to the main menu)
            cm.click(pg, '[data-menu=free]'); pg.wait_for_timeout(300)
            phones.append(pg)
        a, c = phones
        check(cm.count(a, '[data-kind=friends]') == 1, 'Free Play has a Friends button (switchboard set)')

        # phone A makes a room
        cm.click(a, '[data-kind=friends]'); a.wait_for_timeout(200)
        cm.click(a, '[data-host]'); a.wait_for_function('__rcRoom() && __rcRoom().seat === 0', timeout=10000)
        code = a.evaluate('__rcRoom().code')
        check(len(code) == 3, f'A made a room with 3 pictures {code}')
        a.screenshot(path=str(OUT / 'friends-lobby-host.png'))

        # phone B taps the same 3 pictures
        cm.click(c, '[data-kind=friends]'); c.wait_for_timeout(200)
        cm.click(c, '[data-joinroom]'); c.wait_for_timeout(200)
        for n in code: cm.click(c, f'[data-pic="{n}"]'); c.wait_for_timeout(80)
        c.wait_for_function('__rcRoom() && __rcRoom().seat === 1', timeout=10000)
        a.wait_for_function('__rcRoom().peers === 1', timeout=5000); c.wait_for_function('__rcRoom().peers === 1', timeout=5000)
        a.wait_for_timeout(300)
        check(players(a) == 2 and players(c) == 2, 'both lobbies show 2 players')
        check(cm.count(c, '[data-track]') == 0 and cm.count(a, '[data-track]') == 10, 'only the room maker picks the track')
        c.screenshot(path=str(OUT / 'friends-lobby-guest.png'))

        # A picks a track: both phones start it
        cm.click(a, '[data-track="fr-t1"]')
        c.wait_for_function('typeof __rcState === "function" && __rcState().mode === "friends"', timeout=5000)
        check(a.evaluate('__rcState().mode') == 'friends' and c.evaluate('__rcState().track') == 't1', 'both phones start the same race')
        check(len(a.evaluate('__rcState().racers')) == 1, 'no computer racers in a friends race')
        # privacy (Dec 18): the 'me' message has the animal + color, never the child's name
        sent = a.evaluate('__sentMsgs') + c.evaluate('__sentMsgs')
        mes = [m for m in sent if '"t":"me"' in m]
        check(len(mes) > 0 and not any('Zelda' in m or '"name"' in m for m in sent), f"no child's name is ever sent to other phones ({len(sent)} messages, {len(mes)} 'me')")

        # race on autopilot, a bit at a time on each phone (so messages flow between steps)
        for p in phones: p.evaluate('__rcAuto(true)')
        seen = False
        for i in range(200):
            for p in phones: p.evaluate('__rcStep(0.5)')
            a.wait_for_timeout(30)
            if i == 12:
                fa = a.evaluate('__rcFriends()')
                seen = len(fa['cars']) == 1 and fa['cars'][0]['p'] > 0
                a.screenshot(path=str(OUT / 'friends-race.png'))
            if i == 14:
                # items reach the other phone: honey lands on B's track, a bubble flies on B's screen
                check(a.evaluate('__rcState().boxes') > 0, 'friends races have gift boxes')
                h0 = c.evaluate("__rcHaz().filter(h => h.kind === 'honey').length")
                a.evaluate("__rcAuto(false); __rcGive('honey'); __rcExtras.use()"); a.evaluate('__rcStep(0.05)')
                # (Dec 18: the message can take longer than 400 ms on a busy test machine; wait for it, up to 4 s)
                try: c.wait_for_function(f"__rcHaz().filter(h => h.kind === 'honey').length > {h0}", timeout=4000)
                except Exception: pass
                c.evaluate('__rcStep(0.02)')
                check(c.evaluate("__rcHaz().filter(h => h.kind === 'honey').length") >= h0 + 1, "A's honey appears on B's track")
                # (Dec 18: B's race keeps running while we wait for the message, so a short-lived bubble could come and
                # go between two looks. Watch B's screen every frame from before A throws, and count any bubble seen.)
                watch = "window.__bubSeen = 0; (function look() { try { window.__bubSeen = Math.max(window.__bubSeen, __rcBubbles().length); } catch (e) {} requestAnimationFrame(look); })()"
                for p in phones: p.evaluate(watch)
                # (Dec 18: a quick Space press could fall between two frames and be missed; use the same useItem the Space key calls)
                a.evaluate("__rcGive('bubble'); __rcExtras.use()"); a.evaluate('__rcStep(0.02)')
                try: c.wait_for_function('window.__bubSeen >= 1', timeout=5000)    # (the message can take a moment)
                except Exception: pass
                check(c.evaluate('window.__bubSeen') >= 1, f"A's bubble flies on B's screen too (A threw {a.evaluate('window.__bubSeen')})")
                a.evaluate("__rcGive('popper')"); a.keyboard.press('Space'); a.evaluate('__rcStep(0.02); __rcAuto(true)')
                c.wait_for_timeout(300)
                c.screenshot(path=str(OUT / 'friends-items.png'))
                # gentle bump: put B's car right on top of A's (as A's phone sees it): A slides out a little
                # (B drives itself and may be jumping / on a cloud / a ghost just now: on A's phone it's a plain car for this check)
                bump = a.evaluate('''(() => { __rcAuto(false); const p = __rcCars().find(c => c.isPlayer), f = __rcFriendCars()[0];
                  Object.assign(f, { air: 0, phaseT: 0, cloud: 0, finished: false, shield: 0, star: 0, h: p.h || 0 });
                  p.x = f.x - 10; p.y = f.y; p.vx = 150; p.vy = 0; p.bumpCool = 0; p.shield = 0; p.star = 0; p.ghost = 0; p.phaseT = 0; p.air = 0; p.cloud = 0;
                  const x0 = p.x; __rcStep(1 / 120); const r = [x0, p.x, p.vx]; __rcAuto(true); return r; })()''')
                check(bump[1] < bump[0] and bump[2] < 150, f'gentle bump: my car slides back from a friend and slows ({bump})')
            if a.evaluate('__rcState().over') and c.evaluate('__rcState().over'): break
        check(seen, "A sees B's car moving on the track")
        check(a.evaluate('__rcState().over') and c.evaluate('__rcState().over'), 'both phones finish the race')
        a.wait_for_timeout(900)
        rows = results_text(a)
        check('1st' in rows and '2nd' in rows, 'results list both players in order')
        a.screenshot(path=str(OUT / 'friends-results.png'))

        # Again: any phone restarts the race for everyone
        results_text(c); cm.tap(c, 'again')
        a.wait_for_function('__rcState().over === false && __rcState().countdown > 0', timeout=5000)
        check(True, 'Again on one phone restarts the race on both')

        # ---- a home-made track (rc/builder.js) travels to the other phone (Nov 19) ----
        for p in phones: p.evaluate('__game.menu()'); p.wait_for_timeout(300)
        a.evaluate('''(() => { const d = Arcade.store.game('rc').data;
          d.myTracks = [{ pts: [[1500, 3000], [3000, 3100], [4500, 3000], [5250, 2300], [5000, 1200], [4100, 800], [3000, 1350], [1900, 800], [1000, 1200], [750, 2300]],
            theme: 'candy', bridge: false, L: 12000, ok: true, laps: 2, weather: 'rain', hw: 124,
            things: [{ k: 'bumper', f: 0.3, lat: 0.5 }, { k: 'gift', f: 0.5, lat: 0 }, { k: 'oil', f: 0.7, lat: -0.5 }] }];
          Arcade.store.save(); })()''')
        cm.click(a, '[data-menu=free]'); a.wait_for_timeout(200); cm.click(a, '[data-kind=friends]'); a.wait_for_timeout(300)
        check(cm.count(a, '[data-track="fr-my0"]') == 1, 'the room maker can pick one of their own tracks')
        cm.click(a, '[data-track="fr-my0"]')
        c.wait_for_function('typeof __rcState === "function" && __rcState().mode === "friends" && __rcState().track.startsWith("mf-")', timeout=5000)
        sa, sc = a.evaluate('__rcState()'), c.evaluate('__rcState()')
        same = sa['track'] == sc['track'] and sa['L'] == sc['L'] and sc['laps'] == 2 and sc['weather'] == 'rain'
        check(same and c.evaluate('__rcExtras.bumpers().length') == 1 and sc['boxes'] == 3, f"B races A's home-made track: same road, laps, weather and things ({sc['track']}, laps {sc['laps']}, {sc['weather']}, boxes {sc['boxes']})")
        c.screenshot(path=str(OUT / 'friends-mytrack.png'))
        # ---- Hoops head-to-head (the shared Friends lobby in arcade/net.js) ----
        for p in phones:
            p.goto((ROOT / 'hoops' / 'index.html').as_uri()); p.wait_for_timeout(500)
            to_menu(p)
        check(has_friends(a), 'Hoops title menu has a Friends picture button')
        press_friends(a); a.wait_for_timeout(200); cm.click(a, '[data-host]')
        a.wait_for_function('Arcade.net.party.room && Arcade.net.party.room.seat === 0', timeout=10000)
        code = a.evaluate('Arcade.net.party.code')
        press_friends(c); c.wait_for_timeout(200); cm.click(c, '[data-joinroom]'); c.wait_for_timeout(200)
        for n in code: cm.click(c, f'[data-pic="{n}"]'); c.wait_for_timeout(80)
        a.wait_for_function("Object.keys(Arcade.net.party.peers).length === 1", timeout=8000)
        a.wait_for_timeout(300)
        check(cm.count(a, '[data-pick]') == 2 and cm.count(c, '[data-pick]') == 0, 'Hoops: room maker picks 30 or 60 seconds')
        cm.click(a, '[data-pick="s30"]')
        c.wait_for_function('typeof __hoopsState === "function" && __hoopsState().level === "fr-s30"', timeout=5000)
        check(a.evaluate('__hoopsState().level') == 'fr-s30', 'Hoops: both phones start the 30-second game')
        st = [p.evaluate('__hoopsState()') for p in phones]
        check(all(x['countdown'] > 2 and not x['started'] for x in st), 'Hoops: both phones count down 3, 2, 1')
        a.wait_for_timeout(300); a.screenshot(path=str(OUT / 'friends-hoops-countdown.png'))
        a.wait_for_function('__hoopsState().started', timeout=6000); c.wait_for_function('__hoopsState().started', timeout=6000)
        ta, tc = a.evaluate('__hoopsState().timeLeft'), c.evaluate('__hoopsState().timeLeft')
        check(abs(ta - tc) < 1, f'Hoops: after GO both clocks run together ({ta:.1f} / {tc:.1f})')
        for _ in range(4):
            a.evaluate('__hoopsShoot(__hoopsPerfect(), 0)'); a.wait_for_timeout(1300)
        sa = a.evaluate('__hoopsState().score')
        c.wait_for_timeout(600)
        check(sa > 0 and c.evaluate('__hoopsState().rival') == sa, f"Hoops: B's scoreboard shows A's score ({sa})")
        c.screenshot(path=str(OUT / 'friends-hoops.png'))
        for p in phones: p.evaluate('__hoopsEnd()')
        a.wait_for_function('__hoopsState().over', timeout=5000); a.wait_for_timeout(2600)
        res = results_text(a)
        check('You won' in res or 'tie' in res.lower(), 'Hoops: results for the winner')
        a.screenshot(path=str(OUT / 'friends-hoops-results.png'))
        # ---- shared helper: open a game on both phones and meet in a Friends room ----
        def meet(game):
            for p in phones:
                p.goto((ROOT / game / 'index.html').as_uri()); p.wait_for_timeout(500)
                to_menu(p)
            check(has_friends(a), f'{game}: title menu has a Friends picture button')
            press_friends(a); a.wait_for_timeout(200); cm.click(a, '[data-host]')
            a.wait_for_function('Arcade.net.party.room && Arcade.net.party.room.seat != null', timeout=10000)
            code = a.evaluate('Arcade.net.party.code')
            press_friends(c); c.wait_for_timeout(200); cm.click(c, '[data-joinroom]'); c.wait_for_timeout(200)
            for n in code: cm.click(c, f'[data-pic="{n}"]'); c.wait_for_timeout(80)
            a.wait_for_function("Object.keys(Arcade.net.party.peers).length === 1", timeout=8000)
            a.wait_for_timeout(300)

        # ---- Turbo Bike race ----
        meet('bike')
        check(cm.count(a, '[data-pick]') == 10, 'bike: the room maker picks one of the 10 tracks')
        cm.click(a, '[data-pick="t1"]')
        c.wait_for_function('typeof __bikeState === "function" && __bikeState().countdown > 0', timeout=5000)
        check(c.evaluate('__bikeState().countdown') > 2, 'bike: both phones count down 3, 2, 1')
        for p in phones: p.keyboard.down('ArrowRight')
        a.wait_for_timeout(5500)
        fr = a.evaluate('__bikeState().friends')
        check(len(fr) == 1 and fr[0]['x'] > 400, f"bike: A sees B's rider moving ({fr})")
        a.screenshot(path=str(OUT / 'friends-bike.png'))
        for p in phones: p.keyboard.up('ArrowRight')
        c.evaluate('(() => { const s = __bikeState(); s.bike.x = s.finishX - 5; })()'); c.wait_for_timeout(500)
        a.evaluate('(() => { const s = __bikeState(); s.bike.x = s.finishX - 5; })()')
        res = results_text(a)
        check('1.' in res and '2.' in res, 'bike: results list both riders in order')
        a.screenshot(path=str(OUT / 'friends-bike-results.png'))
        # ---- Turbo Bike on the room maker's OWN track (Keith's bike plan #8, Nov 21): its pieces go in the start message ----
        mine = {'theme': 'candy', 'pieces': ['flat', 'boost', 'jelly', 'loop', 'splash', 'flat']}
        a.evaluate('c => __bikeBuild.set(c)', mine)
        a.evaluate("ArcadeMenus.tap('friends')"); a.wait_for_timeout(600)
        picks = cm.attrs(a, 'pick-')
        check(len(picks) == 11 and any(x.startswith('pick-my~candy~') for x in picks), f'bike: the room maker\'s own track is a choice too ({picks[-1:]})')
        a.evaluate('a => ArcadeMenus.tap(a)', next(x for x in picks if x.startswith('pick-my~')))
        c.wait_for_function('typeof __bikeState === "function" && __bikeState().level === "fr-my"', timeout=8000)
        sa, sc = a.evaluate('__bikeState()'), c.evaluate('__bikeState()')
        check(sc['pieces'] == mine['pieces'] and sc['theme'] == 'candy' and sc['finishX'] == sa['finishX'],
              f"bike: the friend's phone rides the very same home-made track ({sc['pieces']}, {sc['theme']})")
        for p in phones: p.wait_for_function('__bikeState().countdown <= 0', timeout=8000)
        for p in phones: p.keyboard.down('ArrowRight')
        a.wait_for_timeout(1500)
        c.screenshot(path=str(OUT / 'friends-bike-mytrack.png'))
        for p in phones: p.keyboard.up('ArrowRight')
        c.evaluate('(() => { const s = __bikeState(); s.bike.x = s.finishX - 5; })()'); c.wait_for_timeout(500)
        a.evaluate('(() => { const s = __bikeState(); s.bike.x = s.finishX - 5; })()')
        res = results_text(a)
        check('1.' in res and '2.' in res, 'bike (own track): results list both riders')

        # ---- Bubble School quiz race ----
        meet('abc')
        check(cm.count(a, '[data-pick]') == 8, 'abc: the room maker picks one of 8 topics (Colors + Shapes too, Nov 24)')
        cm.click(a, '[data-pick^="l3~"]')
        c.wait_for_function('typeof __abcState === "function" && __abcState().level === "fr-l3"', timeout=5000)
        a.wait_for_timeout(600)
        qa, qc = a.evaluate('__abcState()'), c.evaluate('__abcState()')
        check(qa['answer'] == qc['answer'] and qa['choices'] == qc['choices'], f"abc: both phones get the same question ({qa['answer']})")
        a.evaluate('__abcTap(__abcState().answer)')
        c.wait_for_function('__abcState().q === 2', timeout=5000)
        check(True, "abc: when A gets it, B's question moves on too")
        c.screenshot(path=str(OUT / 'friends-abc.png'))
        a.wait_for_function('__abcState().q === 2', timeout=5000); c.wait_for_timeout(300)
        c.evaluate('__abcTap(__abcState().answer)')
        a.wait_for_function('__abcState().q === 3', timeout=5000)
        for i in range(3, 11):
            a.wait_for_function(f'__abcState().q === {i}', timeout=6000); a.wait_for_timeout(200)
            a.evaluate('__abcTap(__abcState().answer)')
        res = results_text(a)
        check('9' in res and '1' in res, 'abc: results show the stars (9 and 1)')
        a.screenshot(path=str(OUT / 'friends-abc-results.png'))

        # ---- Fishing together: the rarest fish wins ----
        meet('fishing')
        check(cm.count(a, '[data-pick]') == 4, 'fishing: the room maker picks one of the 4 places (Moonlight Bay too)')
        cm.click(a, '[data-pick="pier"]')
        c.wait_for_function('typeof __fishingState === "function" && __fishingState().friends && __fishingState().loc === "pier"', timeout=5000)
        check(c.evaluate('__fishingState().countdown') > 2, 'fishing: both phones count down 3, 2, 1')
        a.wait_for_timeout(300); a.screenshot(path=str(OUT / 'friends-fishing-countdown.png'))
        a.wait_for_function('__fishingState().countdown <= 0', timeout=6000); c.wait_for_function('__fishingState().countdown <= 0', timeout=6000)
        ta, tc = a.evaluate('__fishingState().timeLeft'), c.evaluate('__fishingState().timeLeft')
        check(abs(ta - tc) < 1, f'fishing: both clocks run together ({ta:.1f} / {tc:.1f})')
        a.evaluate("__fishingTest.catchNow('tuna')")      # A: a rare fish (3 stars)
        c.evaluate("__fishingTest.catchNow('golden')")    # B: a golden fish (4 stars)
        a.wait_for_timeout(600)
        fb = a.evaluate('Object.values(__fishingState().friendBest)')
        check(len(fb) == 1 and fb[0]['sp'] == 'golden', f"fishing: A knows B's best fish ({fb})")
        a.wait_for_timeout(1200); a.screenshot(path=str(OUT / 'friends-fishing.png'))
        for p in phones: p.evaluate('__fishingTest.setTime(0)')
        ra, rc_ = results_text(a, 12000), results_text(c, 12000)
        check('Rarest fish' in rc_ and 'Great fishing' in ra, f'fishing: the golden fish wins ({ra[:40]!r} / {rc_[:40]!r})')
        # (canvas menus, Nov 21: the list is one picture with the places 1 and 2 written in it)
        check(('1.' in ra and '2.' in ra) or ('>1</text>' in ra and '>2</text>' in ra), 'fishing: results list both players')
        a.screenshot(path=str(OUT / 'friends-fishing-results.png'))
        # ---- Archery: take turns on one target ----
        meet('archery')
        check(cm.count(a, '[data-pick]') == 4, 'archery: the room maker picks one of the 4 places (Autumn Woods since Nov 24)')
        cm.click(a, '[data-pick="beach"]')
        c.wait_for_function('typeof __archeryState === "function" && __archeryState().friends && __archeryState().level === "fr-beach"', timeout=5000)
        fa, fc = a.evaluate('__archeryState().friends'), c.evaluate('__archeryState().friends')
        check(fa['order'] == fc['order'] == [0, 1] and fa['turn'] == fc['turn'] == 0, f"archery: same turn order on both phones, room maker first ({fa['order']}/{fc['order']})")
        a.wait_for_timeout(2200); a.screenshot(path=str(OUT / 'friends-archery-turn.png'))
        c.screenshot(path=str(OUT / 'friends-archery-wait.png'))
        # find a shot that hits something (the guide's own physics), on the shooter's phone
        AIM = """(() => { let best = null;
            for (let ang = 0; ang <= 60; ang += 3) for (let p = 0.3; p <= 1.001; p += 0.05) {
              const pts = __archerySim(ang, p).reduce((n, e) => n + e.points, 0);
              if (!best || pts > best[2]) best = [ang, p, pts]; }
            __archeryFire(best[0], best[1]); return best; })()"""
        # B aims for the (moving) target itself: the arrow must stick in the same ring on both phones
        AIM_RING = """(() => { let best = null;
            for (let ang = 0; ang <= 60; ang += 1) for (let p = 0.3; p <= 1.001; p += 0.02) {
              const ev = __archerySim(ang, p); const last = ev[ev.length - 1];
              if (last.kind === 'ring' && (!best || last.points > best[2])) best = [ang, p, last.points]; }
            __archeryFire(best[0], best[1]); return best; })()"""
        c.evaluate("__archeryFire(30, 0.8)")   # not B's turn: nothing happens
        c.wait_for_timeout(300)
        check(c.evaluate('__archeryState().friends.shots[1]') == 0, "archery: B can't shoot on A's turn")
        for i in range(10):
            p, q = (a, c) if i % 2 == 0 else (c, a)
            try: p.wait_for_function(f'__archeryState().friends.turn === {i % 2} && __archeryState().phase === "ready"', timeout=8000)
            except Exception:
                print('DEBUG', i, a.evaluate('JSON.stringify(Object.assign(__archeryState(), {targets: 0}))'), c.evaluate('JSON.stringify(Object.assign(__archeryState(), {targets: 0}))')); raise
            shot = p.evaluate(AIM if i % 2 == 0 else AIM_RING)
            q.wait_for_function(f'__archeryState().friends.shots[{i % 2}] === {i // 2 + 1}', timeout=8000)
            if i == 0:
                a.wait_for_timeout(250); c.screenshot(path=str(OUT / 'friends-archery-replay.png'))
            p.wait_for_function('__archeryState().phase !== "fly"', timeout=8000); q.wait_for_function('__archeryState().phase !== "fly"', timeout=8000)
            if i == 0:
                aa = [x for x in a.evaluate('__archeryState().arrows')]; cc = c.evaluate('__archeryState().arrows')
                check(len(aa) == len(cc) == 1 and abs(aa[0]['x'] - cc[0]['x']) <= 2 and abs(aa[0]['y'] - cc[0]['y']) <= 2,
                      f"archery: A's arrow lands in the same spot on B's phone ({aa} / {cc})")
            if i == 1:
                aa, cc = a.evaluate('__archeryState().arrows')[1], c.evaluate('__archeryState().arrows')[1]
                check(aa['state'] == cc['state'] == 'stuck' and aa['on'] == cc['on'] == 0 and aa['points'] == cc['points'] > 0,
                      f"archery: B's arrow sticks in the moving target on both phones ({aa} / {cc})")
        a.wait_for_timeout(600)
        sa, sc = a.evaluate('__archeryState().friends.scores'), c.evaluate('__archeryState().friends.scores')
        check(sa == sc and sum(sa.values()) > 0, f'archery: both phones agree on the points ({sa} / {sc})')
        a.screenshot(path=str(OUT / 'friends-archery.png'))
        ra, rc_ = results_text(a, 10000), results_text(c, 10000)
        check('1.' in ra and '2.' in ra and '1.' in rc_, 'archery: results list both players')
        check(('You won' in ra) != ('You won' in rc_) or ('tie' in ra.lower() and 'tie' in rc_.lower()), f'archery: one winner (or a tie) ({ra[:30]!r} / {rc_[:30]!r})')
        a.screenshot(path=str(OUT / 'friends-archery-results.png'))
        b.close()
finally:
    os.killpg(os.getpgid(srv.pid), signal.SIGTERM)

check(not errors, f'no JavaScript errors {errors[:3]}')
print(f'\n{len(fails)} failed' if fails else '\nALL PASSED')
sys.exit(1 if fails else 0)
