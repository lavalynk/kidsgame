"""Makes the list of test jobs for .github/workflows/tests.yml (not a test itself: no `test_` in its name).

Prints `tests=<json list>` and `count=<n>` for $GITHUB_OUTPUT. Each job: {test, run, name, shots, part, args}.
A long test in PARTS is shared out over that many jobs side by side (the test reads PART="i/n", e.g. "2/4").
  ONLY    (optional) names to run, space or comma separated; "test_" may be left off; * patterns work ("rc_*")
  REPEAT  (optional) run each chosen test this many times (1-10), to catch one that only fails sometimes
  ON_MAIN "true" on main: screenshot-only scripts (tests/test_shots*.py) are left out there
  EVENT   (Dec 17) "push" on main = only the tests this push needs (tests/ci_pick.py), counted from the last
          main run that really ran (a push that waited and was replaced is counted in the next one), plus any
          test that failed in that run, so a red test stays red until it is fixed. Every 2 hours ("schedule"),
          a run by hand with no names, and pull requests run everything.
          (HEAD_SHA, RUN_ID, REPO and GH_TOKEN come with it, to ask GitHub about the earlier runs)
Try it:  ONLY="pet hoops" REPEAT=3 python3 tests/ci_list.py
"""
import fnmatch, json, os, pathlib, subprocess, sys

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

args = {}                                    # (test -> the game folders to pass it; not there = the whole test)
why = 'a run by hand: ' + ' '.join(want) if want else 'every test'
if not want and os.environ.get('EVENT') == 'push' and os.environ.get('ON_MAIN') == 'true':
    sys.path.insert(0, str(HERE))
    import ci_pick
    base, failed = None, set()
    try:
        r = subprocess.run(['gh', 'api', f"repos/{os.environ['REPO']}/actions/workflows/tests.yml/runs?branch=main&per_page=40"],
                           capture_output=True, text=True, timeout=60)
        for run in json.loads(r.stdout).get('workflow_runs', []):
            if str(run['id']) == os.environ.get('RUN_ID') or run['event'] not in ('push', 'schedule'): continue
            if run['status'] != 'completed' or run['conclusion'] not in ('success', 'failure'): continue
            base = run['head_sha']
            if run['conclusion'] == 'failure':
                j = subprocess.run(['gh', 'api', f"repos/{os.environ['REPO']}/actions/runs/{run['id']}/jobs?per_page=100&filter=latest"],
                                   capture_output=True, text=True, timeout=60)
                for job in json.loads(j.stdout).get('jobs', []):
                    first = job['name'].split()[0] if job['name'] else ''
                    if job['conclusion'] == 'failure' and first in names: failed.add(first)
                    elif job['conclusion'] == 'failure': base = None      # (the list or lint job itself failed: test everything)
            break
    except Exception as e:
        print(f'(could not read the earlier runs: {e})', file=sys.stderr)
    if base:
        picked, why = ci_pick.pick(base, os.environ.get('HEAD_SHA', 'HEAD'), names)
        for n in failed: picked[n] = None
        if failed: why += '; failed last time: ' + ' '.join(sorted(failed))
        why = f'since {base[:7]}: ' + why
        names = [n for n in names if n in picked]
        args = {n: sorted(g) for n, g in picked.items() if g}
    else:
        why = 'no earlier finished run on main to compare with: every test'

try: repeat = int(os.environ.get('REPEAT') or 1)
except ValueError: repeat = 1
repeat = max(1, min(10, repeat))
if len(names) * repeat > 256:                 # (GitHub's most jobs in one run)
    repeat = max(1, 256 // max(1, len(names)))

# Whose code a test mostly checks (Dec 17, ~11 helpers push at once): a red job's name says who to tell, e.g.
# "test_golf · sports". From /mnt/project-files/kids-arcade-menus/who-owns-which-game.md; a test not listed says "tests".
OWNER_PREFIX = [   # (first match wins: the longer names first)
    ('test_piano_sound', 'music'), ('test_music', 'music'), ('test_sfx', 'music'), ('test_band', 'music'), ('test_tunes', 'music'),
    ('test_jukebox', 'music'), ('test_boss_music', 'music'), ('test_page_music', 'music'), ('test_rc_music', 'music'),
    ('test_bike_garage', 'bike'), ('test_space', 'original'), ('test_bike', 'original'), ('test_rc', 'original'), ('test_ski', 'original'),
    ('test_juice', 'original'), ('test_motion', 'original'), ('test_popup', 'original'), ('test_stickers', 'original'),
    ('test_golf', 'sports'), ('test_archery', 'sports'), ('test_fishing', 'sports'), ('test_hoops', 'sports'), ('test_bowl', 'sports'),
    ('test_feed', 'calm'), ('test_abc', 'calm'), ('test_piano', 'calm'), ('test_claw', 'calm'), ('test_house', 'calm'),
    ('test_pet', 'calm'), ('test_buddy', 'calm'), ('test_coloring', 'calm'), ('test_maze', 'calm'), ('test_gallery', 'calm'),
    ('test_sticker_alive', 'calm'), ('test_help', 'calm'), ('test_controls', 'calm'), ('test_showme', 'calm'),
    ('test_quest', 'quest'),
    ('test_hub', 'title-screen'), ('test_canvas_menus', 'title-screen'), ('test_rotate', 'title-screen'), ('test_boot', 'title-screen'),
    ('test_leave', 'title-screen'), ('test_phones', 'title-screen'), ('test_orientation', 'title-screen'), ('test_menu_keys', 'title-screen'),
    ('test_scroll', 'title-screen'), ('test_tapguard', 'title-screen'), ('test_hold_hear', 'title-screen'), ('test_mascot', 'title-screen'),
    ('test_parent', 'parent corner'), ('test_speed', 'speed'), ('test_offline', 'speed'), ('test_frames', 'speed'),
    ('test_playtest', 'playtester'),
    ('test_voice', 'voice'), ('test_howto_seen', 'voice'), ('test_longplay', 'speed'), ('test_jungle', 'original'),
    ('test_countdown', 'original'), ('test_best_moment', 'original'), ('test_sticker_book_fit', 'parent corner'),
    ('test_daily', 'title-screen'), ('test_seasons', 'title-screen'), ('test_previews', 'title-screen'), ('test_menu_early_taps', 'title-screen'),
]
def owner(n): return next((o for pre, o in OWNER_PREFIX if n.startswith(pre)), 'tests')

PARTS = {'test_phones': 4, 'test_pictures': 2}        # (test_phones walks every page on 18 screen shapes: 25-40 minutes in one job)
jobs = []
for n in names:
    k = 1 if n in args else PARTS.get(n, 1)
    for r in range(1, repeat + 1):
        for i in range(1, k + 1):
            name = n + f' · {owner(n)}' + (f' ({" ".join(args[n])})' if n in args else '') + (f' {i}/{k}' if k > 1 else '') + (f' #{r}' if repeat > 1 else '')
            jobs.append({'test': n, 'run': r, 'name': name, 'shots': shots(n), 'part': f'{i}/{k}' if k > 1 else '',
                         'args': ' '.join(args.get(n, []))})
jobs = jobs[:256]
print(why, file=sys.stderr)
summary = os.environ.get('GITHUB_STEP_SUMMARY')
if summary:
    with open(summary, 'a') as f: f.write(f'**{len(jobs)} test jobs.** {why}\n')
print('tests=' + json.dumps(jobs, separators=(',', ':')))
print(f'count={len(jobs)}')
