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
# Which app is on screen: the resumed activity (not the focused window, which a system box can take).
front() { adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1; sleep 1; adb shell dumpsys activity activities | grep -m1 -E 'topResumedActivity|mResumedActivity'; }
# Stop with a clear line if the test phone itself (the emulator) has gone away.
alive() {
  if [ "$(adb get-state 2>/dev/null)" != "device" ]; then
    echo "FAIL  the test phone (emulator) stopped during: $1"
    echo "      (this is the GitHub emulator crashing, not a result about the app)"
    exit 1
  fi
}

adb wait-for-device
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put system accelerometer_rotation 0
adb shell settings put system user_rotation 0
adb shell wm user-rotation lock 0 >/dev/null 2>&1
# The slow emulator's own home screen sometimes shows "isn't responding"; don't let that box
# cover the app or steal the focus that the checks look at.
adb shell settings put global hide_error_dialogs 1
# Skip Android's one-time "Viewing full screen, swipe down to exit" hint so it doesn't cover the pictures.
adb shell settings put secure immersive_mode_confirmations confirmed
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
REAL=$(echo "$ERRS" | node -e 'const a=JSON.parse(require("fs").readFileSync(0,"utf8")||"[]");console.log(a.filter(e=>!/sw\.js|ServiceWorker|service worker|bad HTTP response code \(404\) was received when fetching the script/i.test(e)).length)')
[ "$REAL" = "0" ] && pass "no page errors on the hub (service-worker notes ignored: it's left out on purpose)" || fail "$REAL page error(s) on the hub"

alive "before step 2"
echo "--- 2. full screen (no Android bars)"
SIZE=$(adb shell wm size | grep -o '[0-9]*x[0-9]*' | tail -1); PW=${SIZE%x*}; PH=${SIZE#*x}
VIEW=$(js "[innerWidth*devicePixelRatio, innerHeight*devicePixelRatio].map(Math.round).join('x')" | tr -d '"'); VH=${VIEW#*x}
# Older Android WebViews keep the page out from under the camera notch (Capacitor pads it), so
# the page may be shorter by exactly the notch height. Anything more means a bar is showing.
CUT=$(adb shell dumpsys window | grep -m1 -oE 'DisplayCutout\{insets=Rect\([0-9]+, [0-9]+' | grep -oE '[0-9]+$'); CUT=${CUT:-0}
echo "      screen $SIZE, page $VIEW, camera notch $CUT px"
GAP=$(( PH - VH ))
if [ $GAP -le 4 ]; then pass "the page fills the whole screen height"
elif [ $(( GAP - CUT )) -le 4 ] && [ $(( CUT - GAP )) -le 4 ]; then pass "the page fills the screen below the camera notch (no status or navigation bar)"
else fail "the page is $GAP px shorter than the screen (notch is $CUT px; a bar is showing?)"; fi

alive "before step 3"
echo "--- 3. saves are kept"
js "localStorage.setItem('android-smoke', 'kept'); 'ok'" >/dev/null

alive "before step 4"
echo "--- 4. a game, then Back"
js "location.href = '/rc/index.html'; 'go'" >/dev/null; sleep 10; forward
[ "$(path)" = "/rc/index.html" ] && pass "Mini RC Racers opened" || fail "RC didn't open (at $(path))"
adb shell input tap $(( PW / 2 )) $(( PH / 2 )); sleep 2
pic rc-upright
adb shell input keyevent KEYCODE_BACK; sleep 8; forward
P=$(path); { [ "$P" = "/" ] || [ "$P" = "/index.html" ]; } && pass "Back in a game went to the arcade" || fail "Back in a game went to $P"
FOCUS=$(front); echo "      $FOCUS"
echo "$FOCUS" | grep -q "$PKG" && pass "the app stayed open" || fail "the app closed on Back in a game"

alive "before step 5"
echo "--- 5. Back on the main screen sends the app to the background"
adb shell input keyevent KEYCODE_BACK; sleep 3
FOCUS=$(front); echo "      $FOCUS"
echo "$FOCUS" | grep -q "$PKG" && fail "still in front after Back on the main screen" || pass "the app went to the background"

alive "before step 6"
echo "--- 6. saves after closing the app completely"
adb shell am force-stop "$PKG"; sleep 1; start 12; forward
V=$(js "localStorage.getItem('android-smoke')" | tr -d '"')
[ "$V" = "kept" ] && pass "a save survived closing the app" || fail "the save was lost ($V)"

alive "before step 7"
echo "--- 7. sideways"
adb shell settings put system user_rotation 1; adb shell wm user-rotation lock 1 >/dev/null 2>&1; sleep 6; forward
W=$(js "innerWidth > innerHeight" ); [ "$W" = "true" ] && pass "the page turned sideways" || fail "the page didn't turn ($W)"
pic hub-sideways
js "location.href = '/coloring/index.html'; 'go'" >/dev/null; sleep 8
pic coloring-sideways
adb shell settings put system user_rotation 0; adb shell wm user-rotation lock 0 >/dev/null 2>&1; sleep 3

alive "before step 8"
echo "--- 8. the page knows when the app is hidden (games pause)"
forward
js "window.__smokeHidden = []; document.addEventListener('visibilitychange', () => window.__smokeHidden.push(document.visibilityState)); 'ok'" >/dev/null
adb shell input keyevent KEYCODE_HOME; sleep 3; start 4; forward
H=$(js "(window.__smokeHidden || []).join(',')" | tr -d '"'); echo "      visibility changes: $H"
echo "$H" | grep -q hidden && pass "leaving the app tells the page it's hidden" || fail "the page never heard it was hidden"

alive "before step 9"
echo "--- 9. spoken instructions use the phone's voice"
# The web view has no speechSynthesis; the app adds window.ArcadeNativeTTS (ArcadeTtsPlugin.java).
T=$(js "typeof window.ArcadeNativeTTS" | tr -d '"')
[ "$T" = "object" ] && pass "the app's voice bridge is there" || fail "no voice bridge in the page ($T)"
for i in 1 2 3 4 5 6 7 8 9 10; do R=$(js "!!(window.ArcadeNativeTTS && ArcadeNativeTTS.ready())"); [ "$R" = "true" ] && break; sleep 1; done
if [ "$R" = "true" ]; then
  pass "the phone's text-to-speech voice is ready"
  js "window.__smokeSaid = []; window.__arcadeTTSDone0 = window.__arcadeTTSDone; window.__arcadeTTSDone = function(id){ window.__smokeSaid.push(id); if (window.__arcadeTTSDone0) window.__arcadeTTSDone0(id); }; ArcadeNativeTTS.speak('smoke1', 'Tap the green button to go!', 1, 1, 1, 'en-US'); 'ok'" >/dev/null
  for i in $(seq 1 15); do D=$(js "window.__smokeSaid.join(',')" | tr -d '"'); echo "$D" | grep -q smoke1 && break; sleep 1; done
  echo "$D" | grep -q smoke1 && pass "a short line was spoken and the page heard it finish" || fail "the page never heard the line finish"
  js "ArcadeNativeTTS.speak('smoke2', 'This is a long sentence that keeps going and going so that we can stop it part of the way through, just like the mute button does.', 1, 1, 1, 'en-US'); 'ok'" >/dev/null
  sleep 1.5; S0=$(date +%s); js "ArcadeNativeTTS.stop(); 'ok'" >/dev/null
  for i in $(seq 1 10); do D=$(js "window.__smokeSaid.join(',')" | tr -d '"'); echo "$D" | grep -q smoke2 && break; sleep 0.5; done
  echo "$D" | grep -q smoke2 && pass "stopping a long line mid-sentence works (finished within $(( $(date +%s) - S0 ))s)" || fail "a long line didn't stop when told to"
  # If arcade/voice.js uses the bridge, a game's how-to card speaks through it.
  V=$(js "!!(window.Arcade && Arcade.voice)"); echo "      arcade voice module present: $V"
else
  echo "NOTE  this emulator has no text-to-speech voice set up ($R); real phones normally do"
fi

adb shell svc wifi enable; adb shell svc data enable
echo "--- done: $([ $FAIL = 0 ] && echo 'all checks passed' || echo 'SOME CHECKS FAILED')"
exit $FAIL
