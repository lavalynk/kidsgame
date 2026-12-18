"""Automated test: backup and bring back (Parent corner > Device, Dec 18 launch build).

Run:  python3 tests/test_backup.py
Checks:
  * "Save a backup" downloads kids-arcade-backup-YYYY-MM-DD.json: every save, the players, the settings and
    the coloring pictures, and no test notes
  * a file that isn't a backup, a backup from a newer arcade, or a broken one: a friendly message, no grown-up
    check, and nothing on the device changes
  * a real backup asks the grown-up check first; closing it changes nothing
  * passing it brings everything back (saves, players, pictures, pictures that weren't in the backup are gone),
    the page starts again on the Device tab and says so
  * when the device runs out of room halfway, what was there before is put back
"""
import sys, pathlib, json, re, tempfile
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import cmenu as cm
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / 'parent' / 'index.html').as_uri()
fails, errors = [], []
def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

PROFILES = json.dumps({'active': 'p1', 'list': [{'id': 'p1', 'name': 'Ana', 'pet': 'cat', 'color': '#ef476f'},
                                                {'id': 'p2', 'name': 'Bo', 'pet': 'owl', 'color': '#4cc9f0'}]})
SEED = {
    'kidsArcade.profiles': PROFILES,
    'kidsArcade.v1': json.dumps({'sfx': 0.5, 'muted': False, 'games': {'bike': {'stars': 7, 'best': 3}}}),
    'kidsArcade.v1.p2': json.dumps({'games': {'golf': {'stars': 2}}}),
    'kidsColoring.v1': json.dumps({'pages': {}}),
    'kidsArcade.voice': 'off',
    'kidsArcade.testDay': '2026-12-18',
}
PIC = [{'id': 'a1', 't': 1, 'img': 'data:image/png;base64,AAAA'}]

SET_PIC = """([k, v]) => new Promise((ok) => { const r = indexedDB.open('keyval-store');
  r.onupgradeneeded = () => r.result.createObjectStore('keyval');
  r.onsuccess = () => { const db = r.result, tx = db.transaction('keyval', 'readwrite');
    if (v === null) tx.objectStore('keyval').delete(k); else tx.objectStore('keyval').put(v, k);
    tx.oncomplete = () => { db.close(); ok(true); }; }; })"""
GET_PICS = """() => new Promise((ok) => { const r = indexedDB.open('keyval-store');
  r.onupgradeneeded = () => r.result.createObjectStore('keyval');
  r.onsuccess = () => { const db = r.result, out = {}, tx = db.transaction('keyval', 'readonly'), q = tx.objectStore('keyval').openCursor();
    q.onsuccess = () => { const c = q.result; if (c) { out[c.key] = c.value; c.continue(); } };
    tx.oncomplete = () => { db.close(); ok(out); }; }; })"""
KIDS = "() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('kids')) o[k] = localStorage.getItem(k); } return o; }"

def diff(a, b):
    return sorted(k for k in set(a) | set(b) if a.get(k) != b.get(k))

def open_device(pg):
    cm.wait_screen(pg, 'parent')
    pg.wait_for_timeout(700)                              # (menus ignore taps for a moment after they open)
    cm.tap(pg, 'device'); pg.wait_for_timeout(900)

def choose(pg, path):
    with pg.expect_file_chooser(timeout=6000 * cm.SLOW) as fc:
        cm.tap_shown(pg, 'backup-load')
    fc.value.set_files(str(path))
    pg.wait_for_timeout(600)

tmp = pathlib.Path(tempfile.mkdtemp())
with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={'width': 1024, 'height': 700}, accept_downloads=True)
    ctx.add_init_script("sessionStorage.setItem('kidsArcade.picked', '1'); if (!sessionStorage.getItem('kidsArcade.parentOK')) sessionStorage.setItem('kidsArcade.parentOK', '1');")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(URL)
    pg.evaluate("(s) => { for (const k in s) localStorage.setItem(k, s[k]); }", SEED)
    pg.evaluate(SET_PIC, ['gallery:kidsColoring.v1', PIC])
    pg.evaluate("localStorage.setItem('kidsArcade.server', 'wss://example.invalid')")
    pg.reload(); open_device(pg)

    # ---- save ----
    check(cm.find(pg, 'backup-save') is not None and cm.find(pg, 'backup-load') is not None, 'Device: Save a backup + Bring back a backup buttons')
    n = pg.evaluate("Promise.race([__backup.make().then(b => Object.keys(b.local).length), new Promise(r => setTimeout(() => r(-1), 4000))])")
    check(n >= 5, f'the backup can be made ({n} saves in it)')
    try:
        with pg.expect_download(timeout=8000 * cm.SLOW) as dl:
            cm.tap_shown(pg, 'backup-save')
        d = dl.value
    except Exception as e:
        print('no download:', str(e).splitlines()[0], '| message:', pg.evaluate('__backup.msg()'), '| errors:', errors[:3],
              '| shown:', [i['attr'] for i in cm.items(pg)][-8:])
        raise
    check(re.fullmatch(r'kids-arcade-backup-\d{4}-\d\d-\d\d\.json', d.suggested_filename or '') is not None, f'the file is called kids-arcade-backup-<date>.json ({d.suggested_filename})')
    good = tmp / 'good.json'; d.save_as(str(good))
    data = json.loads(good.read_text())
    check(data.get('app') == 'kids-arcade-backup' and data.get('version') == 1, 'the file says what it is (app + version)')
    loc = data.get('local', {})
    now = pg.evaluate(KIDS)
    miss = [k for k in now if not k.startswith('kidsArcade.test') and k != 'kidsArcade.server' and loc.get(k) != now[k]]
    check(not miss and all(k in loc for k in SEED if not k.startswith('kidsArcade.test')), f'every save, the players and the settings are in it ({miss})')
    check('kidsArcade.testDay' not in loc and 'kidsArcade.server' not in loc, 'no test notes and no switchboard address in it')
    check(data.get('pictures', {}).get('gallery:kidsColoring.v1') == PIC, 'the coloring pictures are in it')
    check('Saved' in pg.evaluate('__backup.msg()'), f'it says where the file went ({pg.evaluate("__backup.msg()")!r})')

    # ---- in the Android app: the app saves the file (window.ArcadeNativeFiles), and says when it's done ----
    pg.evaluate("""window.ArcadeNativeFiles = { saveText(n, t, x) { window.__nat = [n, t, JSON.parse(x).app];
      setTimeout(() => window.__arcadeFileSaved && __arcadeFileSaved(n, true, 'Downloads'), 50); return true; } }""")
    cm.tap_shown(pg, 'backup-save'); pg.wait_for_timeout(800)
    nat = pg.evaluate('window.__nat || null')
    check(nat and re.fullmatch(r'kids-arcade-backup-\d{4}-\d\d-\d\d\.json', nat[0]) and nat[1] == 'application/json' and nat[2] == 'kids-arcade-backup',
          f'in the Android app: the app gets the name, the type and the backup ({nat})')
    check('in Downloads' in pg.evaluate('__backup.msg()'), f'...and the page says where the app saved it ({pg.evaluate("__backup.msg()")!r})')
    pg.evaluate('delete window.ArcadeNativeFiles')

    # ---- change the device, then try bad files ----
    pg.evaluate("localStorage.setItem('kidsArcade.v1', JSON.stringify({games: {}})); localStorage.removeItem('kidsArcade.v1.p2'); localStorage.setItem('kidsArcade.profiles', JSON.stringify({active: 'p1', list: [{id: 'p1', name: 'Zed', pet: 'cat', color: '#ef476f'}]}))")
    pg.evaluate(SET_PIC, ['gallery:kidsColoring.v1', None])
    pg.evaluate(SET_PIC, ['gallery:kidsColoring.v1.p3', PIC])
    pg.reload(); open_device(pg)                          # (so the page's own copy of the saves is the changed one too)
    before, pics_before = pg.evaluate(KIDS), pg.evaluate(GET_PICS)
    bads = {
        'not.json': 'hello, this is not a backup',
        'other.json': json.dumps({'app': 'something-else', 'version': 1, 'local': {}}),
        'newer.json': json.dumps(dict(data, version=99)),
        'broken.json': json.dumps(dict(data, local=dict(loc, **{'kidsArcade.v1': '{not json'}))),
        'sneaky.json': json.dumps(dict(data, local=dict(loc, **{'otherApp.key': 'x'}))),
    }
    for name, text in bads.items():
        f = tmp / name; f.write_text(text)
        choose(pg, f)
        msg = pg.evaluate('__backup.msg()')
        dk, dp = diff(pg.evaluate(KIDS), before), diff(pg.evaluate(GET_PICS), pics_before)
        check(pg.locator('[data-gate]').count() == 0 and not dk and not dp and 'Nothing was changed' in msg, f'{name}: a friendly message, no check, nothing changed ({msg!r} {dk} {dp})')
    check('newer arcade' in pg.evaluate('(t) => __backup.check(t).msg', bads['newer.json']), 'a newer backup says to update the arcade first')

    # ---- a real backup: the grown-up check first ----
    pg.evaluate("sessionStorage.removeItem('kidsArcade.parentOK')")
    choose(pg, good)
    check(pg.locator('[data-gate]').count() == 1, 'a real backup asks the grown-up check first')
    pg.click('[data-gate] [data-gate-cancel]'); pg.wait_for_timeout(400)
    dk, dp = diff(pg.evaluate(KIDS), before), diff(pg.evaluate(GET_PICS), pics_before)
    check(not dk and not dp, f'closing the check changes nothing ({dk} {dp})')

    loads = []
    pg.on('load', lambda: loads.append(pg.url.split('/')[-2:]))
    pg.on('console', lambda m: print('CONSOLE', m.text[:200], flush=True) if m.text.startswith('DIAG') else None)
    pg.add_init_script("console.log('DIAG load restored=' + sessionStorage.getItem('kidsArcade.restored') + ' at ' + location.pathname.split('/').slice(-2).join('/'))")
    choose(pg, good)
    with pg.expect_navigation(timeout=10000):
        for n in pg.evaluate('Arcade.parent.gateAnswer()'): pg.click(f'[data-gate] [data-gate-key="{n}"]'); pg.wait_for_timeout(80)
    cm.wait_screen(pg, 'parent')
    after, pics_after = pg.evaluate(KIDS), pg.evaluate(GET_PICS)
    check(all(after.get(k) == v for k, v in loc.items()), 'every save and setting from the backup is back')
    check(json.loads(after['kidsArcade.profiles'])['list'][1]['name'] == 'Bo', 'both players are back')
    check(pics_after.get('gallery:kidsColoring.v1') == PIC and 'gallery:kidsColoring.v1.p3' not in pics_after, 'the backup\'s pictures are back (and only those)')
    # (Dec 18: after the page starts again it opens Parent corner first, then moves to the Device tab and shows the
    # message a moment later; on a busy test machine that came after the look. Wait for it, up to 5 s.)
    try: pg.wait_for_function("ArcadeMenus.list().some(i => i.attr === 'backup-load') && (__backup.msg() || '').includes('backup is back')", timeout=5000)
    except Exception: pass
    pg.wait_for_timeout(1500); print('DIAG loads after restore:', loads, 'screen', pg.evaluate("ArcadeMenus.isOpen ? ArcadeMenus.screen() : ''"), flush=True)
    check(pg.evaluate("ArcadeMenus.list().some(i => i.attr === 'backup-load')"), 'the page started again on the Device tab')
    check('backup is back' in pg.evaluate('__backup.msg()'), f'it says the backup is back ({pg.evaluate("__backup.msg()")!r})')

    # ---- out of room halfway: everything that was there stays ----
    pg.evaluate("localStorage.setItem('kidsArcade.v1', JSON.stringify({games: {now: 1}}))")
    before = pg.evaluate(KIDS); pics_before = pg.evaluate(GET_PICS)
    res = pg.evaluate("""(d) => { const c = __backup.check(JSON.stringify(Object.assign({}, d, {pictures: {}})));
      const real = Storage.prototype.setItem; let n = 0;
      Storage.prototype.setItem = function (k, v) { if (k.startsWith('kids') && ++n === 3) throw new DOMException('full', 'QuotaExceededError'); return real.call(this, k, v); };
      return __backup.restore(c.data).then(() => 'ok', () => 'failed').finally(() => { Storage.prototype.setItem = real; }); }""", data)
    check(res == 'failed' and pg.evaluate(KIDS) == before and pg.evaluate(GET_PICS) == pics_before,
          f'out of room halfway: the old saves and pictures are put back ({res})')
    b.close()

check(not errors, f'no page errors ({errors[:3]})')
print(f'\n{len(fails)} FAILED' if fails else '\nALL PASSED')
sys.exit(1 if fails else 0)
