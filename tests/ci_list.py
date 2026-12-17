"""Makes the list of test jobs for .github/workflows/tests.yml (not a test itself: no `test_` in its name).

Prints one line, `tests=<json list>`, for $GITHUB_OUTPUT. Each job: {test, run, name, shots}.
  ONLY    (optional) names to run, space or comma separated; "test_" may be left off; * patterns work ("rc_*")
  REPEAT  (optional) run each chosen test this many times (1-10), to catch one that only fails sometimes
  ON_MAIN "true" on main: screenshot-only scripts (tests/test_shots*.py) are left out there
Try it:  ONLY="pet hoops" REPEAT=3 python3 tests/ci_list.py
"""
import fnmatch, json, os, pathlib, sys

HERE = pathlib.Path(__file__).resolve().parent
names = sorted(p.stem for p in HERE.glob('test_*.py'))
shots = lambda n: n.startswith('test_shots')
if os.environ.get('ON_MAIN') == 'true':
    names = [n for n in names if not shots(n)]

want = os.environ.get('ONLY', '').replace(',', ' ').split()
if want:
    pats = [w if w.startswith('test_') else 'test_' + w for w in want]
    pats = [p[:-3] if p.endswith('.py') else p for p in pats]
    picked = [n for n in names if any(fnmatch.fnmatchcase(n, p) for p in pats)]
    missing = [p for p in pats if not any(fnmatch.fnmatchcase(n, p) for n in names)]
    if missing:
        print('no test file matches: ' + ' '.join(missing), file=sys.stderr)
        sys.exit(1)
    names = picked

try: repeat = int(os.environ.get('REPEAT') or 1)
except ValueError: repeat = 1
repeat = max(1, min(10, repeat))
if len(names) * repeat > 256:                 # (GitHub's most jobs in one run)
    repeat = max(1, 256 // max(1, len(names)))

jobs = [{'test': n, 'run': r, 'name': n if repeat == 1 else f'{n} #{r}', 'shots': shots(n)}
        for n in names for r in range(1, repeat + 1)]
print('tests=' + json.dumps(jobs, separators=(',', ':')))
