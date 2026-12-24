"""Which tests does this push need? (used by tests/ci_list.py; not a test itself: no `test_` in its name)

Dec 17 (Keith: "Do we have to run the complete test every time? I think it is slowing us down."):
a push to main runs only the tests for what it changed, and everything when shared code changes.

  pick(base, head, names) -> ({test name: game folders or None}, why)   names = every tests/test_*.py stem
    (None = the whole test. A set of folders = a test in GAME_ARGS that walks every game: it gets just these
     games on its command line, e.g. `python3 tests/test_orientation.py golf`)
    * shared code (arcade/, css/, the hub's index.html, sw.js, icons/, art/, the manifest, the test harness
      tests/cmenu.py + tests/ci_*.py, .github/): every test
    * a game's folder (golf/, rc/, coloring/ ...): every test that names that folder ('golf', "golf/index.html",
      ROOT / 'golf' ...) or starts with test_<folder>
    * a changed tests/test_x.py: that test
    * anything else (tools/make_jukebox.py, ...): the tests that mention its file name
    * notes (*.md, docs/) and version bumps (only the ?v=... numbers or sw.js's VERSION changed): nothing
Try it on your own computer:  python3 tests/ci_pick.py HEAD~3 HEAD
"""
import pathlib, re, subprocess, sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
SHARED_DIRS = ('arcade/', 'css/', 'icons/', 'art/', '.github/')
SHARED_FILES = {'index.html', 'sw.js', 'manifest.webmanifest', 'tests/cmenu.py', 'tests/ci_list.py', 'tests/ci_pick.py'}
QUIET_DIRS = ('docs/',)
# tests that walk many games and take game folder names on their command line to do just those
GAME_ARGS = {'test_canvas_menus', 'test_controls', 'test_help', 'test_orientation', 'test_phones', 'test_rotate',
             'test_showme', 'test_speed', 'test_touch', 'test_pictures'}
VER = re.compile(r"(\?v=|VERSION = ')\d{8,14}")


def git(*a):
    return subprocess.run(['git', *a], cwd=ROOT, capture_output=True, text=True)


def blob(rev, path):
    r = git('show', f'{rev}:{path}')
    return r.stdout if r.returncode == 0 else None


def only_version(base, head, path):
    """True when the file changed only in its version numbers (tools/bump_version.py)."""
    a, b = blob(base, path), blob(head, path)
    return a is not None and b is not None and VER.sub(r'\g<1>0', a) == VER.sub(r'\g<1>0', b)


def game_dirs():
    return {p.parent.name for p in ROOT.glob('*/index.html')} - {'tests', 'docs', 'tools', 'server'}


def pick(base, head, names):
    every = {n: None for n in names}
    if git('merge-base', '--is-ancestor', base, head).returncode != 0:
        return every, f'{base[:7]} is not an earlier commit of {head[:7]}: every test'
    r = git('diff', '--name-only', base, head)
    if r.returncode != 0:
        return every, 'could not list the changed files: every test'
    changed = [f for f in r.stdout.split() if f]
    games = game_dirs()
    src = {n: (HERE / f'{n}.py').read_text(errors='replace') for n in names if (HERE / f'{n}.py').exists()}
    want, why = {}, []          # (test -> None = all of it, or the set of game folders to pass it)
    def add(n, game=None):
        if game is None or n not in GAME_ARGS: want[n] = None
        elif n not in want: want[n] = {game}
        elif want[n] is not None: want[n].add(game)
    for f in changed:
        if f.endswith('.md') or f.startswith(QUIET_DIRS):
            continue
        if f.endswith(('.html', '.js')) and only_version(base, head, f):
            continue
        if f in SHARED_FILES or f.startswith(SHARED_DIRS):
            return every, f'shared code changed ({f}): every test'
        top = f.split('/')[0]
        if f.startswith('tests/'):
            stem = pathlib.Path(f).stem
            if stem in src:
                add(stem); why.append(f)
            elif f.endswith('.py'):          # (a helper module the tests import: every test, to be safe)
                return every, f'a test helper changed ({f}): every test'
            continue                         # (pictures, tests/out ...)
        if '/' in f and top in games:
            pat = re.compile(r"""['"/]""" + re.escape(top) + r"""['"/]""")
            hit = [n for n, s in src.items() if n.startswith('test_' + top) or pat.search(s)]
            for n in hit: add(n, top)
            why.append(f'{top}/ ({len(hit)})')
            continue
        base_name = pathlib.Path(f).name
        hit = [n for n, s in src.items() if base_name in s]
        for n in hit: add(n)
        why.append(f'{f} ({len(hit)})')
    return dict(sorted(want.items())), ('changed: ' + ', '.join(sorted(set(why)))) if why else 'nothing to test (notes or a version bump)'


if __name__ == '__main__':
    names = sorted(p.stem for p in HERE.glob('test_*.py') if not p.stem.startswith('test_shots'))
    picked, why = pick(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'HEAD', names)
    print(why)
    print(f'{len(picked)} of {len(names)} tests: ' + ' '.join(n + (' [' + ' '.join(sorted(g)) + ']' if g else '') for n, g in picked.items()))
