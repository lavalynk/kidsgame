"""Helpers for games whose menus are drawn by Phaser + Rex UI (arcade/canvasmenu.js, Nov 20).

ArcadeMenus.list() says what can be tapped on the open menu and where it is (CSS pixels);
these helpers tap there for real, with the mouse or a finger, like a child would.
"""

import os, pathlib

# GitHub's test machines are slow (no graphics card, 2 busy processors): wait longer there before giving up
SLOW = 3 if os.environ.get('CI') else 1

def is_canvas(pg):
    """Does this page draw its menus with Phaser? (the menu canvas exists)"""
    return pg.evaluate("!!window.ArcadeMenus && !!document.querySelector('.ar-cmenu')")

def screen(pg):
    return pg.evaluate("ArcadeMenus.isOpen ? ArcadeMenus.screen() : ''")

def wait_screen(pg, sid=None, timeout=8000):
    """Wait until a menu (or this one: 'tap', 'title', 'levels', 'results', 'pause'...) is drawn."""
    cond = f"ArcadeMenus.screen() === '{sid}'" if sid else 'true'
    # (RC, Nov 30: Back from a mode goes to its group page (Races / Fun / My Car), which counts as the main menu)
    if sid == 'rc-main': cond = "['rc-main', 'rc-races', 'rc-fun', 'rc-mine'].includes(ArcadeMenus.screen())"
    pg.wait_for_function(f"ArcadeMenus.isOpen && {cond} && ArcadeMenus.list().length > 0", timeout=timeout * SLOW)
    pg.wait_for_timeout(350)                                     # (the pop-in)

def settled(pg, timeout=8000):
    """Wait until the hub's tiles have all popped in (canvasmenu cascadeIn, Dec 17); right away on other menus."""
    pg.wait_for_function("!window.ArcadeMenus || !ArcadeMenus.cascadeInfo || ArcadeMenus.cascadeInfo.done >= ArcadeMenus.cascadeInfo.tiles",
                         timeout=timeout * SLOW)

def items(pg):
    return pg.evaluate('ArcadeMenus.list()')

# what used to be on the title menu and now sits in its Prizes box (Nov 29)
BOX = {'unlocks', 'looks', 'trophies', 'help', 'new', 'shop', 'ghost', 'book', 'tank', 'shopmenu', 'sound', 'shelf'}
# Mini RC Racers' main menu (Nov 30, Keith: "rc menu seems very busy"): Race! + 3 group pages. A test asking for an
# old main-menu tile on rc-main first opens its group page (and backs out of a group page that doesn't have it).
RC_GROUP = {'menu-cup': 'grp-races', 'menu-free': 'grp-races', 'menu-trial': 'grp-races', 'menu-ghost': 'grp-races',
            'menu-battle': 'grp-fun', 'menu-rush': 'grp-fun', 'menu-follow': 'grp-fun', 'menu-build': 'grp-fun',
            'menu-car': 'grp-car', 'looks': 'grp-car', 'items': 'grp-car', 'menu-shelf': 'grp-car', 'steer': 'grp-car', 'help': 'grp-car'}
RC_PAGES = {'rc-races', 'rc-fun', 'rc-mine'}
def _press(pg, it):
    if it.get('shown', True): pg.mouse.click(it['x'] + it['w'] / 2, it['y'] + it['h'] / 2)
    else: pg.evaluate('(a) => ArcadeMenus.tap(a)', it['attr'])
def rc_group(pg, what):
    """Asked for `what` on RC's main menu or one of its group pages: go to the page that has it. True if it moved."""
    sc = screen(pg)
    if sc not in RC_PAGES and sc != 'rc-main': return False
    if any(i['attr'] == what for i in items(pg)): return False
    if sc in RC_PAGES:                                        # (on the wrong group page: back to the main menu first)
        bk = next((i for i in items(pg) if i['attr'] == 'back'), None)
        if not bk or (what not in RC_GROUP and what not in ('race', 'grp-races', 'grp-fun', 'grp-car')): return False
        _press(pg, bk)
        try: wait_screen(pg, 'rc-main', timeout=4000)
        except Exception: return False
        pg.wait_for_timeout(250)
        if what not in RC_GROUP: return True
    grp = next((i for i in items(pg) if i['attr'] == RC_GROUP.get(what)), None)
    if not grp: return False
    _press(pg, grp)
    page = {'grp-races': 'rc-races', 'grp-fun': 'rc-fun', 'grp-car': 'rc-mine'}[grp['attr']]
    try: wait_screen(pg, page, timeout=4000)
    except Exception: return False
    pg.wait_for_timeout(250)
    return True

def find(pg, what):
    it = next((i for i in items(pg) if i['attr'] == what or i['label'] == what), None)
    if it is None and rc_group(pg, what):
        it = next((i for i in items(pg) if i['attr'] == what or i['label'] == what), None)
    if it is None and what in BOX:
        open_box(pg, what)
        it = next((i for i in items(pg) if i['attr'] == what or i['label'] == what), None)
    elif it is None and screen(pg) == 'more':                 # (the box is open, but this is on the title: back out)
        bk = next((i for i in items(pg) if i['attr'] == 'back'), None)
        if bk:
            pg.mouse.click(bk['x'] + bk['w'] / 2, bk['y'] + bk['h'] / 2)
            try: wait_screen(pg, 'title', timeout=4000)
            except Exception: pass
            it = next((i for i in items(pg) if i['attr'] == what or i['label'] == what), None)
    return it

def open_box(pg, what):
    """Nov 29 (Keith: "less crowded" title screens): Help, Trophies, Looks, New, a game's Shop... moved from the title
    menu into the Prizes box (attr 'more'). Asked for one of them on the title: open the box first."""
    if screen(pg) != 'title': return
    it = next((i for i in items(pg) if i['attr'] == 'more'), None)
    if not it or any(i['attr'] == what for i in items(pg)): return
    pg.mouse.click(it['x'] + it['w'] / 2, it['y'] + it['h'] / 2)
    try: wait_screen(pg, 'more', timeout=4000)
    except Exception: pass

def tap(pg, what, touch=False):
    """Tap a menu thing (by its attr or its word) where it is on the screen."""
    it = find(pg, what)
    assert it, f'no {what!r} on the menu ({[i["attr"] or i["label"] for i in items(pg)]})'
    x, y = it['x'] + it['w'] / 2, it['y'] + it['h'] / 2
    if touch: pg.touchscreen.tap(x, y)
    else: pg.mouse.click(x, y)
    pg.wait_for_timeout(300)

def to_title(pg):
    """From the tap-to-start screen to the picture menu."""
    wait_screen(pg)
    if screen(pg) == 'tap':
        vp = pg.viewport_size
        pg.mouse.click(vp['width'] // 2, vp['height'] // 2)
        # (the picture menu; RC opens its own main menu instead: 'rc-main')
        pg.wait_for_function("ArcadeMenus.isOpen && ['title', 'rc-main'].includes(ArcadeMenus.screen()) && ArcadeMenus.list().length > 0", timeout=8000)
        pg.wait_for_timeout(350)
        pg.wait_for_timeout(300)                                 # (past the half-second tap guard after the title tap)

def into_game(pg):
    """After Play / a level tile: get past any menu in the way (the how-to page) until the game runs."""
    for _ in range(6):
        pg.wait_for_timeout(400)
        if not pg.evaluate('ArcadeMenus.isOpen'): return
        if find(pg, 'ok'): tap(pg, 'ok')
        else: pg.keyboard.press('Enter')

# ---- old HTML selectors on canvas menus (Mini RC Racers, Nov 21) ----
# RC's menus used to be HTML buttons like <button data-menu="free">. On the canvas menus the same
# thing has attr 'menu-free' (data-back -> 'back'), so the tests can keep their old selectors.
import re as _re
def attr_of(sel):
    m = _re.fullmatch(r'\[data-([\w-]+)(?:(\^?)=["\']?([^"\'\]]*)["\']?)?\]', sel.strip())
    if not m: return None
    name, starts, val = m.groups()
    return (name, val, bool(starts))

def matches(sel):
    """Every tappable thing on the open canvas menu that the old selector meant."""
    a = attr_of(sel)
    if not a: return []
    name, val, starts = a
    out = []
    for i in items_safe():
        at = i['attr']
        if val is None: ok = at == name or at.startswith(name + '-')
        elif starts: ok = at.startswith(name + '-' + val)
        else: ok = at == name + '-' + val or (at == name and val in ('1', 'true'))
        if ok: out.append(i)
    return out

_pg = None
def items_safe():
    return _pg.evaluate('window.ArcadeMenus && ArcadeMenus.isOpen ? ArcadeMenus.list() : []') if _pg else []

def click(pg, sel, touch=False, timeout=8000):
    """Click a menu thing by its old HTML selector: on the canvas menu if one is open and has it, else the HTML."""
    global _pg; _pg = pg
    if attr_of(sel):
        for _ in range(int(timeout / 200)):
            if pg.evaluate('!!window.ArcadeMenus && ArcadeMenus.isOpen'):
                found = matches(sel)
                if not found and attr_of(sel)[1] is not None and rc_group(pg, f'{attr_of(sel)[0]}-{attr_of(sel)[1]}'): found = matches(sel)
                elif not found and attr_of(sel)[1] is None and rc_group(pg, attr_of(sel)[0]): found = matches(sel)
                if not found and screen(pg) == 'title' and find(pg, 'more'):
                    a = attr_of(sel); open_box(pg, a[1] and f'{a[0]}-{a[1]}' or a[0]); found = matches(sel)
                if found:
                    pg.wait_for_timeout(250)                     # (the pop-in)
                    it = matches(sel)[0]
                    # (something scrolled out of sight can't be tapped by a finger: tap it through the menu instead)
                    if it.get('shown', True):
                        x, y = it['x'] + it['w'] / 2, it['y'] + it['h'] / 2
                        if touch: pg.touchscreen.tap(x, y)
                        else: pg.mouse.click(x, y)
                    else:
                        pg.evaluate('(a) => ArcadeMenus.tap(a)', it['attr'])
                    pg.wait_for_timeout(300)
                    return
            elif pg.locator(sel).count():
                break
            pg.wait_for_timeout(200)
    pg.click(sel)

def count(pg, sel):
    """How many things the old selector finds: on the canvas menu, or in the HTML."""
    global _pg; _pg = pg
    if pg.evaluate('!!window.ArcadeMenus && ArcadeMenus.isOpen') and attr_of(sel):
        a = attr_of(sel)
        if not matches(sel) and a[1] is not None: rc_group(pg, f'{a[0]}-{a[1]}')    # (RC: on its group page)
        elif not matches(sel): rc_group(pg, a[0])
        return len(matches(sel))
    return pg.locator(sel).count()

def attrs(pg, prefix):
    """The attrs on the open canvas menu that start with prefix (e.g. 'track-')."""
    return [i['attr'] for i in pg.evaluate('ArcadeMenus.list()') if i['attr'].startswith(prefix)]

VIEW = "(() => { const b = ArcadeMenus.scroller.getBounds(), r = window.devicePixelRatio > 1 ? Math.min(2, devicePixelRatio) : 1; return { top: b.top / r, bottom: b.bottom / r, x: b.centerX / r }; })()"

def scroll_to(pg, what, tries=25):
    """Scroll the open canvas menu (mouse wheel, like a grown-up would) until `what` is in sight; returns it.
    (Dec 17: a list with more below shows a round 'more' arrow at its bottom middle (9c207ec). A button that has only
    just come in at the bottom sits under that arrow, and a tap on its middle lands on the arrow. So a button in the
    bottom quarter of the list is scrolled up a little more, until it's clear or the list can't go further.)"""
    for _ in range(tries):
        it = find(pg, what)
        assert it, f'no {what!r} on the menu'
        v = pg.evaluate(VIEW)
        mid = it['y'] + it['h'] / 2
        if it.get('shown', True):
            band = v['bottom'] - (v['bottom'] - v['top']) * 0.25
            if mid <= band or v['bottom'] - v['top'] < 120: return it
            pg.mouse.move(v['x'], (v['top'] + v['bottom']) / 2)
            pg.mouse.wheel(0, min(160, mid - band + 20))
            pg.wait_for_timeout(150)
            again = find(pg, what)
            if again and abs(again['y'] - it['y']) < 2: return again        # (the list is at its bottom: no arrow there)
            continue
        pg.mouse.move(v['x'], (v['top'] + v['bottom']) / 2)
        pg.mouse.wheel(0, 160 if mid > v['bottom'] else -160)
        pg.wait_for_timeout(120)
    return find(pg, what)

def tap_shown(pg, what, touch=False):
    """Scroll `what` into sight, then tap it for real."""
    scroll_to(pg, what)
    pg.wait_for_timeout(150)
    tap(pg, what, touch)

def shot(pg, path, **kw):
    """A screenshot that is only a picture, not a check (Dec 17): when the page is already changing to the next one,
    Chrome can't take it ("Unable to capture screenshot"), and that used to stop the whole test. Then skip the picture."""
    try: pg.screenshot(path=str(path), **kw); return True
    except Exception as e:
        print(f'      (no picture {pathlib.Path(str(path)).name}: {str(e).splitlines()[0][:80]})'); return False
