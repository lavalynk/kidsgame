"""Automated test: progress is never lost when a page comes back (Parent corner + saves helper, Dec 18 launch build).

Run:  python3 tests/test_saves_safe.py
The bug it guards: a page that the browser brings back from memory (the phone's Back button, Android's back gesture)
kept the saves it had read when it first opened. The game in between had saved new stars, and the next thing the old
page saved (the hub remembers which game was tapped) wrote its old copy over them: the stars were gone.
Checks:
  * the hub comes back from memory after a game saved: tapping the next game keeps the game's new progress
  * the same with the real Back button (whether or not the browser kept the page in memory)
  * two tabs: one saves, the other then saves too: nothing of the first is lost
  * a game that holds its own record keeps the SAME record object, now with the new progress in it
  * the other player's saves are never touched
"""
import sys, json, pathlib
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
url = lambda p: (ROOT / p).as_uri()
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

# what another page does when it saves: golf level 3 done with 3 stars (written straight into the save)
OTHER_PAGE_SAVES = """() => { const s = JSON.parse(localStorage.getItem('kidsArcade.v1') || '{}'); s.games = s.games || {};
  s.games.golf = Object.assign({ levels: {}, best: 0, unlocked: [], data: {}, achievements: [] }, s.games.golf || {});
  s.games.golf.levels['3'] = { stars: 3, done: true }; s.games.golf.achievements.push('ace');
  s.stickers = { have: ['golf-1'], seen: [] }; localStorage.setItem('kidsArcade.v1', JSON.stringify(s)); }"""
SAVED = "JSON.parse(localStorage.getItem('kidsArcade.v1') || '{}')"
def golf_kept(pg):
    s = pg.evaluate(SAVED)
    g = (s.get('games') or {}).get('golf') or {}
    return (g.get('levels') or {}).get('3', {}).get('stars') == 3 and 'ace' in (g.get('achievements') or []) and 'golf-1' in ((s.get('stickers') or {}).get('have') or [])
def fresh_hub(pg):
    pg.goto(url('index.html'))
    pg.evaluate("() => { localStorage.clear(); sessionStorage.setItem('kidsArcade.picked', '1');"
                " localStorage.setItem('kidsArcade.v1.p2', JSON.stringify({ games: { bike: { levels: { '1': { stars: 2 } } } } })); }")
    pg.reload(); pg.wait_for_function("window.Arcade && Arcade.store", timeout=8000); pg.wait_for_timeout(400)
    pg.evaluate("Arcade.store.markPlayed('fishing')")     # the hub has read (and written) its copy of the saves

with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={'width': 1024, 'height': 700})
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))

    # ---- 1. the hub comes back from memory (pageshow with persisted = true) ----
    fresh_hub(pg)
    pg.evaluate(OTHER_PAGE_SAVES)
    pg.evaluate("dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))")
    pg.evaluate("Arcade.store.markPlayed('bike')")        # what the hub saves when the next game is tapped
    check(golf_kept(pg), 'the hub back from memory: the game\'s new stars, trophy and sticker are kept')
    check(pg.evaluate(SAVED)['recent'][:2] == ['bike', 'fishing'], 'and the hub\'s own save (recently played) is there too')

    # ---- 2. the tab shown again (app switched away and back) ----
    fresh_hub(pg)
    pg.evaluate(OTHER_PAGE_SAVES)
    pg.evaluate("Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange'))")
    pg.evaluate("Arcade.store.toggleFavorite('golf')")
    check(golf_kept(pg), 'the page shown again after another page saved: nothing lost')

    # ---- 3. the real Back button: hub -> golf (golf saves) -> Back -> tap the next game ----
    fresh_hub(pg)
    pg.evaluate("window.__kept = 1")
    pg.goto(url('golf/index.html')); pg.wait_for_function("window.Arcade && Arcade.store", timeout=8000); pg.wait_for_timeout(500)
    pg.evaluate("() => { const r = Arcade.store.game('golf'); r.levels['3'] = { stars: 3, done: true }; r.achievements.push('ace');"
                " const d = Arcade.store.load(); d.stickers = { have: ['golf-1'], seen: [] }; Arcade.store.save(); }")
    pg.go_back(); pg.wait_for_function("window.Arcade && Arcade.store", timeout=8000); pg.wait_for_timeout(400)
    from_memory = pg.evaluate("window.__kept === 1")
    pg.evaluate("Arcade.store.markPlayed('bike')")
    check(golf_kept(pg), f'Back to the hub ({"kept in memory" if from_memory else "loaded again"}), then the next game: golf\'s progress is kept')

    # ---- 4. two tabs ----
    fresh_hub(pg)
    pg.evaluate("window.__heard = 0; addEventListener('storage', () => { window.__heard++; })")   # (after the arcade's own listener)
    pg2 = ctx.new_page(); pg2.on('pageerror', lambda e: errors.append(str(e)))
    pg2.goto(url('golf/index.html')); pg2.wait_for_function("window.Arcade && Arcade.store", timeout=8000); pg2.wait_for_timeout(500)
    pg2.evaluate("() => { const r = Arcade.store.game('golf'); r.levels['3'] = { stars: 3, done: true }; r.achievements.push('ace');"
                 " const d = Arcade.store.load(); d.stickers = { have: ['golf-1'], seen: [] }; Arcade.store.save(); }")
    try: pg.wait_for_function("window.__heard > 0", timeout=5000 * cm.SLOW)   # (the other tab's news can be slow on CI)
    except Exception: pass
    pg.wait_for_timeout(100)
    pg.evaluate("Arcade.store.markPlayed('bike')")
    check(golf_kept(pg), 'two tabs: one saves, then the other saves: the first one\'s progress is kept')
    pg2.close()

    # ---- 5. a game holding its own record keeps the same object, with the new progress ----
    pg.goto(url('golf/index.html')); pg.wait_for_function("window.Arcade && Arcade.store", timeout=8000); pg.wait_for_timeout(400)
    pg.evaluate("() => { localStorage.setItem('kidsArcade.v1', JSON.stringify({ games: { golf: { levels: { '1': { stars: 1 } } } } })); Arcade.store.data = null; window.__rec = Arcade.store.game('golf'); }")
    pg.evaluate(OTHER_PAGE_SAVES)
    pg.evaluate("dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))")
    same = pg.evaluate("window.__rec === Arcade.store.game('golf') && window.__rec.levels['3'] && window.__rec.levels['3'].stars === 3 && window.__rec.levels['1'].stars === 1")
    check(same, 'a game\'s own record is the same object afterwards, with the new level in it')
    check(pg.evaluate("Arcade.store.game('golf') === Arcade.store.game('golf')"), 'asking for a game\'s record twice gives the same record')
    pg.evaluate("() => { window.__rec.levels['4'] = { stars: 2 }; Arcade.store.save(); }")
    s = pg.evaluate(SAVED)
    check(s['games']['golf']['levels'].get('4', {}).get('stars') == 2 and s['games']['golf']['levels'].get('3', {}).get('stars') == 3,
          'the game then saves its next level on top: both are there')

    # ---- 6b. the players list: the Parent corner adds a player, Back brings the hub back, the hub switches player ----
    fresh_hub(pg)
    pg.evaluate("Arcade.profiles.list()")
    pg.evaluate("() => { localStorage.setItem('kidsArcade.profiles', JSON.stringify({ active: 'p1', list: ["
                "{ id: 'p1', name: 'Sam', pet: 'cat', color: '#ef476f' }, { id: 'p2', name: 'Ava', pet: 'dog', color: '#118ab2' }] })); }")
    pg.evaluate("dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))")
    pg.evaluate("Arcade.profiles.use('p2')")
    prof = pg.evaluate("JSON.parse(localStorage.getItem('kidsArcade.profiles'))")
    check([p['name'] for p in prof['list']] == ['Sam', 'Ava'] and prof['active'] == 'p2', f'a player added on another page is kept when the hub switches player ({prof})')
    check(pg.evaluate("Arcade.store.load() && Arcade.store.game('bike').levels['1'].stars") == 2, 'and the switch opens that player\'s own saves')
    pg.evaluate("Arcade.profiles.use('p1')")

    # ---- 6. the other player ----
    p2 = pg.evaluate("JSON.parse(localStorage.getItem('kidsArcade.v1.p2') || 'null')")
    check(p2 is None or p2.get('games', {}).get('bike', {}).get('levels', {}).get('1', {}).get('stars') == 2, 'the other player\'s saves are untouched')
    ctx.close(); b.close()

check(not errors, f'no page errors ({errors[:3]})')
print(f'\n{len(fails)} FAILED' if fails else '\nALL PASSED')
sys.exit(1 if fails else 0)
