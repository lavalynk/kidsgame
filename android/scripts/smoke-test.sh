#!/usr/bin/env bash
# The Android smoke test: installs the test APK on an emulator (on GitHub) and checks that
# the arcade opens full screen, works offline, the Back button goes from a game to the arcade,
# turning the phone works and saves survive closing the app.
# Pictures are printed into the log between "==PIC name==" lines (base64 PNG).
# Usage: bash smoke-test.sh path/to/app.apk
set -u
APK="$1"
HERE="$(cd "$(dirname "$0")" && pwd)"
PKG=com.lavalynk.kidsarcade.test
ACT=com.lavalynk.kidsarcade.MainActivity
FAIL=0
pass() { echo "PASS  $*"; }
fail() { echo "FAIL  $*"; FAIL=1; }
js() { node "$HERE/cdp.mjs" eval "$1"; }
pic() { adb exec-out screencap -p > "/tmp/$1.png"; echo "==PIC $1=="; base64 -w 76 "/tmp/$1.png"; echo "==END $1=="; }
start() { adb shell am start -W -n "$PKG/$ACT" >/dev/null; sleep "${1:-8}"; }
forward() {
  local sock=""
  for i in $(seq 1 20); do
    sock=$(adb shell cat /proc/net/unix | grep -o 'webview_devtools_remote_[0-9]*' | tail -1)
    [ -n "$sock" ] && break; sleep 1
  done
  adb forward --remove-all >/dev/null 2>&1
  adb forward tcp:9222 "localabstract:$sock" >/dev/null
}
path() { js "location.pathname" | tr -d '"'; }

adb wait-for-device
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put system accelerometer_rotation 0
adb shell settings put system user_rotation 0
adb install -r "$APK" | tail -1

echo "--- 1. opens with no internet"
adb shell svc wifi disable; adb shell svc data disable
start 15
forward
[ "$(path)" = "/" ] || [ "$(path)" = "/index.html" ] && pass "the arcade's main screen opened offline ($(path))" || fail "main screen didn't open (at $(path))"
TITLE=$(js "document.title"); echo "      title: $TITLE"
TILES=$(js "document.querySelectorAll('canvas').length"); [ "${TILES:-0}" -gt 0 ] 2>/dev/null && pass "the hub drew its menu ($TILES canvas)" || fail "no menu canvas on the hub"
pic hub-upright
echo "      errors while the hub loads:"; ERRS=$(node "$HERE/cdp.mjs" errors 12); echo "      $ERRS"
REAL=$(echo "$ERRS" | node -e 'const a=JSON.parse(require("fs").readFileSync(0,"utf8")||"[]");console.log(a.filter(e=>!/sw\.js|ServiceWorker|service worker/i.test(e)).length)')
[ "$REAL" = "0" ] && pass "no page errors on the hub (service-worker notes ignored: it's left out on purpose)" || fail "$REAL page error(s) on the hub"

echo "--- 2. full screen (no Android bars)"
SIZE=$(adb shell wm size | grep -o '[0-9]*x[0-9]*' | tail -1); PW=${SIZE%x*}; PH=${SIZE#*x}
VIEW=$(js "[innerWidth*devicePixelRatio, innerHeight*devicePixelRatio].map(Math.round).join('x')" | tr -d '"'); VH=${VIEW#*x}
echo "      screen $SIZE, page $VIEW"
[ $(( PH - VH )) -le 4 ] && pass "the page fills the whole screen height" || fail "the page is $(( PH - VH )) px shorter than the screen (bars showing?)"

echo "--- 3. saves are kept"
js "localStorage.setItem('android-smoke', 'kept'); 'ok'" >/dev/null

echo "--- 4. a game, then Back"
js "location.href = '/rc/index.html'; 'go'" >/dev/null; sleep 10; forward
[ "$(path)" = "/rc/index.html" ] && pass "Mini RC Racers opened" || fail "RC didn't open (at $(path))"
adb shell input tap $(( PW / 2 )) $(( PH / 2 )); sleep 2
pic rc-upright
adb shell input keyevent KEYCODE_BACK; sleep 8; forward
P=$(path); { [ "$P" = "/" ] || [ "$P" = "/index.html" ]; } && pass "Back in a game went to the arcade" || fail "Back in a game went to $P"
FOCUS=$(adb shell dumpsys window | grep -m1 mCurrentFocus); echo "      $FOCUS"
echo "$FOCUS" | grep -q "$PKG" && pass "the app stayed open" || fail "the app closed on Back in a game"

echo "--- 5. Back on the main screen sends the app to the background"
adb shell input keyevent KEYCODE_BACK; sleep 3
FOCUS=$(adb shell dumpsys window | grep -m1 mCurrentFocus); echo "      $FOCUS"
echo "$FOCUS" | grep -q "$PKG" && fail "still in front after Back on the main screen" || pass "the app went to the background"

echo "--- 6. saves after closing the app completely"
adb shell am force-stop "$PKG"; sleep 1; start 12; forward
V=$(js "localStorage.getItem('android-smoke')" | tr -d '"')
[ "$V" = "kept" ] && pass "a save survived closing the app" || fail "the save was lost ($V)"

echo "--- 7. sideways"
adb shell settings put system user_rotation 1; sleep 5; forward
W=$(js "innerWidth > innerHeight" ); [ "$W" = "true" ] && pass "the page turned sideways" || fail "the page didn't turn ($W)"
pic hub-sideways
js "location.href = '/coloring/index.html'; 'go'" >/dev/null; sleep 8
pic coloring-sideways
adb shell settings put system user_rotation 0

echo "--- 8. the page knows when the app is hidden (games pause)"
forward
js "window.__smokeHidden = []; document.addEventListener('visibilitychange', () => window.__smokeHidden.push(document.visibilityState)); 'ok'" >/dev/null
adb shell input keyevent KEYCODE_HOME; sleep 3; start 4; forward
H=$(js "(window.__smokeHidden || []).join(',')" | tr -d '"'); echo "      visibility changes: $H"
echo "$H" | grep -q hidden && pass "leaving the app tells the page it's hidden" || fail "the page never heard it was hidden"

adb shell svc wifi enable; adb shell svc data enable
echo "--- done: $([ $FAIL = 0 ] && echo 'all checks passed' || echo 'SOME CHECKS FAILED')"
exit $FAIL
