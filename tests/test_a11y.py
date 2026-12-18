"""Automated test: accessibility basics on every page (Dec 18, launch build).

Run from the repo folder:   python3 tests/test_a11y.py
For the hub and every game folder it checks what a store review or a screen reader looks at first:
  - the page says its language (<html lang>) and has a title;
  - it links the app manifest and a page icon (so it installs and shows a proper icon);
  - every button and link on the page that a person can see has a name (its text, aria-label or title);
  - every picture (<img>) has alt text;
and that the app manifest's icons and shortcuts point to real files.
The menus themselves are drawn on a canvas, so they are tested by their own tests (test_canvas_menus, test_menu_keys).
"""
import json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGES = ['index.html'] + sorted(str(p.relative_to(ROOT)) for p in ROOT.glob('*/index.html')
                                if p.parent.name not in ('tests', 'tools', 'docs', 'server', 'art', 'node_modules'))
fails, errors = [], []

def check(ok, what):
    print(('PASS ' if ok else 'FAIL ') + what)
    if not ok: fails.append(what)

SCAN = """() => {
  const vis = (el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('[aria-hidden="true"],[hidden]'); };
  const name = (el) => (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || '').trim()
    || [...el.querySelectorAll('svg[aria-label],img[alt]')].map(x => x.getAttribute('aria-label') || x.alt).join('').trim();
  const nameless = [...document.querySelectorAll('button, a[href], [role=button]')].filter(vis).filter(el => !name(el))
    .map(el => el.outerHTML.slice(0, 90));
  const noAlt = [...document.querySelectorAll('img')].filter(i => !i.hasAttribute('alt')).map(i => i.src.split('/').pop());
  return { lang: document.documentElement.lang, title: document.title.trim(),
           manifest: !!document.querySelector('link[rel=manifest]'), icon: !!document.querySelector('link[rel=icon]'),
           nameless, noAlt };
}"""

with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={'width': 1024, 'height': 768}, has_touch=True, reduced_motion='reduce')
    for p in PAGES:
        pg = ctx.new_page()
        pg.on('pageerror', lambda e, p=p: errors.append(f'{p}: {e}'))
        pg.goto((ROOT / p).as_uri(), wait_until='load')
        pg.wait_for_timeout(1500)
        r = pg.evaluate(SCAN)
        where = p.replace('/index.html', '') if p != 'index.html' else 'hub'
        check(r['lang'] == 'en', f'{where}: the page says its language ({r["lang"]!r})')
        check(bool(r['title']), f'{where}: the page has a title ({r["title"]!r})')
        check(r['manifest'] and r['icon'], f'{where}: links the app manifest and a page icon')
        check(not r['nameless'], f'{where}: every visible button and link has a name {r["nameless"][:3]}')
        check(not r['noAlt'], f'{where}: every picture has alt text {r["noAlt"][:3]}')
        pg.close()
    b.close()

m = json.loads((ROOT / 'manifest.webmanifest').read_text())
check(any(i.get('purpose') == 'maskable' for i in m['icons']), 'manifest: has a maskable icon (round Android launchers)')
check({'192x192', '512x512'} <= {i['sizes'] for i in m['icons']}, 'manifest: has 192 and 512 icons')
for i in m['icons'] + [ic for s in m.get('shortcuts', []) for ic in s.get('icons', [])]:
    check((ROOT / i['src']).exists(), f'manifest: icon file {i["src"]} exists')
for s in m.get('shortcuts', []):
    check((ROOT / s['url'] / 'index.html').exists(), f'manifest: shortcut {s["name"]} opens a real page')
check(not errors, f'no script errors ({errors[:2]})')
print(f'\n{len(fails)} failed' if fails else '\nALL PASSED')
sys.exit(1 if fails else 0)
