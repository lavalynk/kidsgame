"""Makes the list of test jobs for .github/workflows/tests.yml (not a test itself: no `test_` in its name).

Prints one line, `tests=<json list>`, for $GITHUB_OUTPUT. Each job: {test, run, name, shots, part}.
A long test in PARTS is shared out over that many jobs side by side (the test reads PART="i/n", e.g. "2/4").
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

PARTS = {'test_phones': 4}        # (test_phones walks every page on 18 screen shapes: 25-40 minutes in one job)
jobs = []
for n in names:
    k = PARTS.get(n, 1)
    for r in range(1, repeat + 1):
        for i in range(1, k + 1):
            name = n + (f' {i}/{k}' if k > 1 else '') + (f' #{r}' if repeat > 1 else '')
            jobs.append({'test': n, 'run': r, 'name': name, 'shots': shots(n), 'part': f'{i}/{k}' if k > 1 else ''})
jobs = jobs[:256]
print('tests=' + json.dumps(jobs, separators=(',', ':')))
