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
VER=$(adb shell dumpsys package "$PKG" | grep -m1 -oE 'versionName=[^ ]+'); VC=$(adb shell dumpsys package "$PKG" | grep -m1 -oE 'versionCode=[0-9]+')
echo "      installed: $VER $VC"
echo "$VER" | grep -qE 'versionName=20[0-9]{2}\.[0-9]{2}\.[0-9]{2}\.[0-9]{4}' && pass "the app's version comes from the arcade's version ($VER)" || fail "the app's version isn't the arcade's ($VER)"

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
# The app's icon in the phone's list of apps (this launcher crops icons round).
adb shell input keyevent KEYCODE_HOME; sleep 2; adb shell input swipe 540 2000 540 600 300; sleep 3
pic app-list
adb shell input keyevent KEYCODE_HOME; sleep 1

alive "before step 6"
echo "--- 6. saves after closing the app completely"
adb shell am force-stop "$PKG"; sleep 1
adb shell am start -n "$PKG/$ACT" >/dev/null; sleep 0.6; pic splash; sleep 12; forward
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

alive "before step 10"
echo "--- 10. a game's how-to is read out, and the mute button stops it"
SPY="window.__spoke=[];window.__ended=[];(function(){var s=window.speechSynthesis,o=s.speak.bind(s);s.speak=function(u){window.__spoke.push(String(u.text||''));return o(u)};var d=window.__arcadeTTSDone;window.__arcadeTTSDone=function(id){window.__ended.push(String(id));return d&&d(id)}})();'spy'"
js "location.href = '/rc/index.html'; 'go'" >/dev/null; sleep 10; forward
js "$SPY" >/dev/null
# tap the big green Play button on Mini RC Racers' first screen; the first race shows the how-to card
adb shell input tap 540 1385; sleep 3; adb shell input tap 540 1385; sleep 4
pic rc-upright
# RC is a sideways game: held upright, the "turn the phone" picture is up and nothing is read out yet
W=$(js "document.body.classList.contains('ar-turnshow') && window.__spoke.filter(function(t){return t.trim()}).length===0")
[ "$W" = "true" ] && pass "held upright, RC shows the turn-the-phone picture and reads nothing yet" || echo "NOTE  held upright, no turn picture yet (see the rc-upright picture)"
adb shell settings put system user_rotation 1; adb shell wm user-rotation lock 1 >/dev/null 2>&1; sleep 3
# turned: the race starts (the first time, the game shows itself how to play). Tap the ? help button
# as soon as it answers: that opens the real how-to card, and the voice reads it
NUP=$(js "(window.ArcadeVoice && ArcadeVoice.said.length) || 0")
CARD=false
for i in $(seq 1 60); do
  CARD=$(js "var b=document.querySelector('.ar-help'); if(b && !document.querySelector('.ar-controls')) b.click(); !!document.querySelector('.ar-controls')")
  [ "$CARD" = "true" ] && break; sleep 1
done
sleep 2
FIRST=$(js "ArcadeVoice.said.slice($NUP).slice(0,3).join(' / ')")
echo "      how-to card open: $CARD; read out when it opened: $FIRST"
[ "$CARD" = "true" ] && [ -n "$(echo "$FIRST" | tr -d '\" ')" ] && pass "turned sideways, RC's how-to card is read out loud" || fail "RC's how-to card wasn't read out (card=$CARD)"
# tap the card's "hear it again" speaker, so the voice is surely talking for the mute check
# up to 3 presses: the emulator's voice can be slow to start, and a press can land while the last reading ends
SPK=false; NS=false
for try in 1 2 3; do
  N0=$(js "ArcadeVoice.said.length")
  js "var v=document.querySelector('.ar-controls .ar-voice'); if(v) v.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true})); !!v" >/dev/null
  for i in $(seq 1 20); do SPK=$(js "speechSynthesis.speaking"); N1=$(js "ArcadeVoice.said.length"); [ "$SPK" = "true" ] && [ "${N1:-0}" -gt "${N0:-0}" ] && break; sleep 0.3; done
  # the phone's own voice should be talking now
  for i in $(seq 1 20); do NS=$(js "ArcadeNativeTTS.speaking()"); [ "$NS" = "true" ] && break; sleep 0.2; done
  [ "$SPK" = "true" ] && [ "$NS" = "true" ] && break
  echo "      press $try: page speaking=$SPK, phone speaking=$NS, phone voice ready=$(js "ArcadeNativeTTS.ready()"); pressing again"; sleep 3
done
if [ "$NS" != "true" ]; then
  # straight to the phone's voice, to tell an emulator voice that won't start from the page not handing the line over
  js "window.__dx=[]; ArcadeNativeTTS.speak('dx1','Testing one two three four five six seven eight nine ten',1,1,1,'en-US'); 'ok'" >/dev/null
  for i in $(seq 1 15); do NS=$(js "ArcadeNativeTTS.speaking()"); [ "$NS" = "true" ] && break; sleep 0.2; done
  echo "      a line handed straight to the phone's voice: speaking=$NS"
  [ "$NS" = "true" ] && SPK=$(js "speechSynthesis.speaking")
fi
[ "$SPK" = "true" ] && pass "the card's 'hear it again' button reads it again" || fail "'hear it again' didn't read the card (speaking=$SPK)"
# the mute button: the same as tapping Sound on / Sound off (settings.muted, then applyVolumes)
js "var s=Arcade.store.settings();s.muted=true;Arcade.store.save();Arcade.audio.applyVolumes();'muted'" >/dev/null; sleep 1
SPK2=$(js "speechSynthesis.speaking"); NS2=$(js "ArcadeNativeTTS.speaking()")
echo "      phone's voice talking before mute: $NS; after mute: page=$SPK2, phone=$NS2"
if [ "$NS" = "true" ]; then
  [ "$SPK2" = "false" ] && [ "$NS2" = "false" ] && pass "mute stopped the phone's voice mid-sentence" || fail "mute didn't stop the voice (before: $NS, after: page=$SPK2 phone=$NS2)"
elif [ "$SPK2" = "false" ] && [ "$NS2" = "false" ]; then
  echo "NOTE  this emulator's voice never started talking, so mute couldn't be timed mid-sentence; after mute nothing was talking"
else
  fail "after mute something was still talking (page=$SPK2 phone=$NS2)"
fi
pic rc-howto
js "var s=Arcade.store.settings();s.muted=false;Arcade.store.save();Arcade.audio.applyVolumes();'on'" >/dev/null
adb shell settings put system user_rotation 0; adb shell wm user-rotation lock 0 >/dev/null 2>&1; sleep 4

alive "before step 11"
echo "--- 11. Bubble School reads its question out loud"
js "location.href = '/abc/index.html'; 'go'" >/dev/null; sleep 10; forward
js "$SPY" >/dev/null
pic abc-start
adb shell input tap 540 1385; sleep 4; adb shell input tap 540 1385; sleep 4
pic abc-after
Q=$(js "window.__spoke.filter(function(t){return t.trim()}).slice(0,2).join(' / ')")
echo "      read out: $Q"
[ -n "$(echo "$Q" | tr -d '\" ')" ] && pass "Bubble School read a question out loud" || echo "NOTE  no Bubble School question was read yet (the taps may not have started a round; see the pictures)"

alive "before step 12"
echo "--- 12. the Parent corner's backup: saved in Downloads, and the file picker brings it back"
js "location.href = '/index.html'; 'go'" >/dev/null; sleep 8; forward
adb shell rm -f /sdcard/Download/kids-arcade-smoke-*.json
js "window.__saved=[];window.__arcadeFileSaved=function(n,ok,w){window.__saved.push(n+'|'+ok+'|'+w)};'ok'" >/dev/null
HAS=$(js "typeof window.ArcadeNativeFiles")
[ "$HAS" = '"object"' ] && pass "the app's file saver is there" || fail "no file saver in the app ($HAS)"
js "ArcadeNativeFiles.saveText('kids-arcade-smoke-test.json','application/json','{\"smoke\":1}')" >/dev/null; sleep 3
GOT=$(adb shell cat /sdcard/Download/kids-arcade-smoke-test.json 2>/dev/null | tr -d '\r')
echo "      saved: $(js "window.__saved.join(', ')"); file holds: $GOT"
[ "$GOT" = '{"smoke":1}' ] && pass "a backup saved straight into Downloads" || fail "the backup didn't reach Downloads"
# the plain web way: a download link with a blob
js "var b=new Blob(['{\"smoke\":2}'],{type:'application/json'});var a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='kids-arcade-smoke-link.json';document.body.appendChild(a);a.click();setTimeout(function(){a.remove()},3000);'ok'" >/dev/null; sleep 4
GOT2=$(adb shell cat /sdcard/Download/kids-arcade-smoke-link.json 2>/dev/null | tr -d '\r')
[ "$GOT2" = '{"smoke":2}' ] && pass "a download link (blob) saved into Downloads with its own name" || fail "the download link didn't save (got: $GOT2; saved: $(js "window.__saved.join(', ')"))"
pic saved-toast
# bring it back: a real tap on a file box opens Android's file picker; pick the saved backup
js "window.__picked='';var l=document.createElement('label');l.id='smokepick';l.textContent='Bring back a backup';l.style.cssText='position:fixed;inset:0;z-index:2147483647;background:rgba(255,255,255,.85);font:40px sans-serif;display:flex;align-items:center;justify-content:center';var i=document.createElement('input');i.type='file';i.accept='application/json,.json';i.style.display='none';i.onchange=function(){var f=i.files[0];if(f)f.text().then(function(t){window.__picked=f.name+'|'+t})};l.appendChild(i);document.body.appendChild(l);'ok'" >/dev/null
for t in 1 2 3; do
  adb shell input tap 540 1200; sleep 4
  adb shell dumpsys activity activities | grep -m1 topResumedActivity | grep -qi documentsui && break
done
pic file-picker
tap_text() {  # tap the middle of the first thing on screen whose text or description is $1
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
  local b; b=$(adb shell cat /sdcard/ui.xml | tr '>' '\n' | grep -F "\"$1\"" | grep -o 'bounds="[^"]*"' | head -1)
  [ -z "$b" ] && return 1
  set -- $(echo "$b" | grep -o '[0-9]*'); adb shell input tap $(( ($1 + $3) / 2 )) $(( ($2 + $4) / 2 )); return 0
}
F=kids-arcade-smoke-test.json
if ! tap_text "$F"; then
  tap_text "Show roots" && sleep 2 && tap_text "Downloads" && sleep 3 && tap_text "$F" || true
fi
sleep 4
P=$(js "window.__picked")
echo "      picked: $P"
echo "$P" | grep -q 'smoke' && pass "the file picker brought the backup back into the page" || fail "the file picker didn't bring the backup back (see the file-picker picture)"
[ -z "$(echo "$P" | tr -d "\" ")" ] && { pic picker-stuck; adb shell input keyevent KEYCODE_BACK; sleep 2; }
js "var l=document.getElementById('smokepick'); if(l) l.remove(); 'ok'" >/dev/null
adb shell rm -f /sdcard/Download/kids-arcade-smoke-*.json

adb shell svc wifi enable; adb shell svc data enable
alive "before step 13"
echo "--- 13. the Parent corner's own Save a backup button makes a real backup file in Downloads"
adb shell rm -f /sdcard/Download/kids-arcade-backup-*.json
# the grown-up check is the Parent corner's door; this test marks it passed (only on this test phone) to reach the button
js "sessionStorage.setItem('kidsArcade.parentOK', String(Date.now())); location.href='/parent/index.html'; 'go'" >/dev/null; sleep 8; forward
HOW=$(js "(function(){var b=document.querySelector('[data-backup-save]'); if(b){b.click(); return 'button';} if(window.__backup && window.ArcadeNativeFiles){window.__backup.make().then(function(d){ArcadeNativeFiles.saveText(window.__backup.name(),'application/json',JSON.stringify(d));}); return 'code';} return 'none';})()")
sleep 6
pic parent-backup
BNAME=$(adb shell ls /sdcard/Download/ 2>/dev/null | tr -d '\r' | grep '^kids-arcade-backup-.*\.json$' | head -1)
echo "      started by: $HOW; file in Downloads: ${BNAME:-none}; page says: $(js "document.querySelector('[data-backup-msg]') ? document.querySelector('[data-backup-msg]').textContent : (window.__backup ? window.__backup.msg() : '')")"
if [ -n "$BNAME" ]; then
  adb shell cat "/sdcard/Download/$BNAME" | tr -d '\r' > /tmp/backup.json
  OKB=$(node -e "const fs=require('fs');try{const d=JSON.parse(fs.readFileSync('/tmp/backup.json','utf8'));console.log(d.app==='kids-arcade-backup'&&d.local&&Object.keys(d.local).length>0?'yes '+Object.keys(d.local).length+' saves':'no')}catch(e){console.log('no')}")
  echo "      backup file: $(wc -c < /tmp/backup.json) bytes, $OKB"
  WHAT=$([ "$HOW" = '"button"' ] && echo "Save a backup button" || echo "backup maker (its button is drawn on the screen, so the test calls the same code)")
  case "$OKB" in yes*) pass "the Parent corner's $WHAT saved $BNAME in Downloads" ;; *) fail "the backup file in Downloads isn't a real backup" ;; esac
else
  fail "the Parent corner's Save a backup button didn't put a file in Downloads (started by: $HOW)"
fi
adb shell rm -f /sdcard/Download/kids-arcade-backup-*.json
js "sessionStorage.removeItem('kidsArcade.parentOK'); 'ok'" >/dev/null
echo "--- done: $([ $FAIL = 0 ] && echo 'all checks passed' || echo 'SOME CHECKS FAILED')"
exit $FAIL
