#!/bin/bash
# Inside the emulator step: how each build named in perf/refs-open.txt opens, filmed from the tap (phone 1.18.1 on), in every
# way it can open (2026-12-30, user: "Simulate it yourself and ensure its fixed"):
#   U the very first opening (nothing kept)      Q opened again after leaving (app closed)    W back from the background (seconds)
#   A back from the background after 15+ min     T typed, a pause, left, opened again         F typed and left at once, opened again
#   E Enter at the end of a section, left        K left with the keyboard down, scrolled      R Android closed it in the background
#   N a new day                                  P (last) the first opening after updating the first build to the second
# Films, screenshots and logs in out/. The journal is made up (perf/make_journal.py): a year of days, three colour sections a
# day, pictures, a video and a voice note.
OUT=$PWD/out; mkdir -p $OUT; P=$PWD/perf-branch/perf; PKG=com.abdulrahman.journal
# the phone it stands for (device.txt: Android API, screen, density); which WebView it has is written down: 1.22.0 was only ever
# tried on API 34's WebView 113, where the editor takes its text another way than on any phone with WebView 126 or later
read -r API SIZE DPI < $P/device.txt; adb shell wm size $SIZE; adb shell wm density $DPI; sleep 4
{ echo "api $(adb shell getprop ro.build.version.sdk) size $SIZE density $DPI"; adb shell dumpsys webviewupdate | grep -i "current webview"; } | tee $OUT/device.txt
adb shell settings put secure show_ime_with_hard_keyboard 1
adb shell settings put system screen_off_timeout 1800000
adb shell svc power stayon true
adb shell settings put global hide_error_dialogs 1
adb push journal /data/local/tmp/journal > /dev/null; adb shell chmod -R 755 /data/local/tmp/journal
ev() { (cd tools && timeout 90 node $P/ev.mjs $PKG "$1") >> $OUT/$L-ev.txt 2>&1; }
shot() { adb exec-out screencap -p > $OUT/$L-$1.png 2>/dev/null; }
qlog() { adb logcat -d -v time -s JournalQuick:I >> $OUT/$L-quicklog.txt; adb shell "run-as $PKG ls -la files/quick" >> $OUT/$L-quicklog.txt 2>&1; }
cold() { qlog; adb shell am force-stop $PKG; adb shell input keyevent 3; sleep 3; adb logcat -c; }
home() { adb shell input keyevent 3; sleep 3; }
film() { # film <name> <seconds> <command to open>
  echo "== $L $1" >> $OUT/$L-quicklog.txt
  [ "$3" = "$START" ] && [ -n "$ICON" ] && drawer
  adb shell "screenrecord --time-limit $2 --size 568x1250 --bit-rate 10000000 /sdcard/f.mp4" & local REC=$!; sleep 1.2
  eval "$3"; sleep $(( $2 - 1 ))
  wait $REC; adb pull /sdcard/f.mp4 $OUT/$L-$1.mp4 > /dev/null 2>&1
  adb logcat -d -v time -s JournalPerf:I JournalQuick:I > $OUT/$L-$1-log.txt
  # 2027-01-01: why an opening ended at the home screen (1.24.0's first build: T, E and P2): Android's crash buffer and the errors
  adb logcat -d -v time -b crash > $OUT/$L-$1-crash.txt 2>&1; [ -s $OUT/$L-$1-crash.txt ] || rm -f $OUT/$L-$1-crash.txt
  adb logcat -d -v time '*:E' | grep -v -E 'JournalPerf|JournalQuick' | tail -150 > $OUT/$L-$1-err.txt 2>&1
  adb logcat -d -v time -s ActivityManager:I ActivityTaskManager:I WindowManager:W chromium:I cr_AwContents:I | tail -120 > $OUT/$L-$1-am.txt 2>&1
}
# opened as a finger does: the app drawer up before the film, then a tap on Journal's icon in it ("am start" has another
# animation); where the icon is, is read off the screen once. Not found: am start
W=${SIZE%x*}; H=${SIZE#*x}; ICON=""
drawer() { adb shell input keyevent 3; sleep 1; adb shell input swipe $((W/2)) $((H*80/100)) $((W/2)) $((H*20/100)) 220; sleep 2; }
findicon() { drawer; adb shell uiautomator dump /sdcard/u.xml > /dev/null 2>&1; ICON=$(adb shell cat /sdcard/u.xml | tr '>' '\n' | grep -i 'text="Journal"' | head -1 | sed -n 's/.*bounds="\[\([0-9]*\),\([0-9]*\)\]\[\([0-9]*\),\([0-9]*\)\]".*/\1 \2 \3 \4/p' | awk '{print int(($1+$3)/2), int(($2+$4)/2)}'); echo "icon at: $ICON" | tee -a $OUT/device.txt; }
START='if [ -n "$ICON" ]; then adb shell input tap $ICON; else adb shell am start -n $PKG/.MainActivity > /dev/null; fi'
seed() { adb shell "run-as $PKG sh -c 'mkdir -p files/Journal/attachments && cp /data/local/tmp/journal/Journal.md files/Journal/ && cp /data/local/tmp/journal/attachments/* files/Journal/attachments/'"; }
typed() { adb shell input text "made%sup%swords"; }
# phone 1.25.0's themes: perf/open-theme.txt names one (dark, sepia, black) to film the openings in; kept as the app keeps a pick
# (1.26.0: a second word is the darkness, -2..2: "night 2")
TH=$(awk 'NR==1{print $1}' $P/open-theme.txt 2>/dev/null); DK=$(awk 'NR==1{print $2}' $P/open-theme.txt 2>/dev/null); echo "theme: ${TH:-paper} ${DK:-0}" | tee -a $OUT/device.txt
setth() { [ -z "$TH" ] && return; printf '<?xml version="1.0" encoding="utf-8" standalone="yes" ?>\n<map>\n    <string name="name">%s</string>\n%b</map>\n' "$TH" "${DK:+    <int name=\"dark\" value=\"$DK\" />\n}" > theme.xml
  adb push theme.xml /data/local/tmp/theme.xml > /dev/null; adb shell chmod 644 /data/local/tmp/theme.xml
  adb shell "run-as $PKG sh -c 'mkdir -p shared_prefs && cp /data/local/tmp/theme.xml shared_prefs/theme.xml'"; }
for a in b*.apk; do
  L=$(basename $a .apk); echo "$L = $(cat $L.ref)" >> $OUT/builds.txt
  [ "$a" = b1.apk ] && [ -f b2.apk ] && continue    # the older build is only there to be updated over (P)
  adb uninstall $PKG > /dev/null 2>&1; adb install -g $a || { echo "install failed: $L"; continue; }
  seed; setth
  findicon; cold; film U 14 "$START"; shot U-end
  sleep 6; home                                     # (the page's picture is taken in a pause, the keyboard up)
  cold; film Q 13 "$START"; shot Q-end
  # the keyboard down and up again with Journal open: Back, then a tap on a line low on the page
  sleep 3; film B 5 "adb shell input keyevent 4"; film V 6 "adb shell input tap $((W/3)) $((H*74/100))"; shot V-end; film B2 5 "adb shell input keyevent 4"
  adb shell input tap $((W/3)) $((H*30/100)); sleep 5; home; adb logcat -c
  film W 9 "$START"; shot W-end                     # back from the background after a few seconds
  sleep 3; home
  adb shell am kill $PKG; sleep 2; adb logcat -c; film S 13 "$START"; shot S-end   # Android ended it in the background, opened from the icon
  sleep 5; home
  ev "AWAY.at=Date.now()-20*60e3;return AWAY.at"     # as if it had been 20 minutes away
  adb logcat -c; film A 10 "$START"; shot A-end
  sleep 3; typed; sleep 7; shot T-before; home
  cold; film T 13 "$START"; shot T-end
  sleep 4; typed; adb shell input keyevent 3; sleep 3  # typed and left at once
  cold; film F 13 "$START"; shot F-end
  ev "const v=J.view,s=v.state.doc.toString(),i=s.indexOf('### {o} Reading'),nx=s.indexOf('\n\n## ',i);v.focus();v.dispatch({changes:{from:nx,insert:'\n'},selection:{anchor:nx+1},userEvent:'input.type'});await new Promise(r=>setTimeout(r,1200));return {at:nx,line:v.state.doc.lineAt(nx+1).number}"
  sleep 6; shot E-before; home
  cold; film E 13 "$START"; shot E-end
  sleep 4; adb shell input keyevent 4; sleep 2        # the keyboard down (Back), a scroll up, left
  adb shell input swipe 500 900 500 1500 400; sleep 3; shot K-before; home
  cold; film K 13 "$START"; shot K-end
  sleep 4; home; adb shell am kill $PKG; sleep 2; adb logcat -c
  film R 14 "$START"; shot R-end
  ev "const v=J.view,s=v.state.doc.toString(),d=new Date(),t=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),a=s.indexOf('## '+t),b=s.indexOf('\n## ',a+3);if(a<0)return 'no today';v.dispatch({changes:{from:a,to:b+1}});await new Promise(r=>setTimeout(r,1500));if(window.saveNow)await saveNow();return {a,b}"
  home
  cold; film N 13 "$START"; shot N-end
  home
  adb shell "run-as $PKG sh -c 'cat shared_prefs/timings.xml 2>/dev/null'" > $OUT/$L-timings.xml
  qlog; adb shell am force-stop $PKG
done
# (P) the first opening after an update: the first build used (typed, a pause, left), then the second installed over it
if [ -f b1.apk ] && [ -f b2.apk ]; then
  L=p; adb uninstall $PKG > /dev/null 2>&1; adb install -g b1.apk; seed
  cold; adb shell am start -n $PKG/.MainActivity > /dev/null; sleep 12; typed; sleep 8; home
  adb shell am force-stop $PKG; adb install -r -g b2.apk; setth; adb shell input keyevent 3; sleep 3; adb logcat -c
  film P 14 "$START"; shot P-end
  sleep 4; typed; sleep 8; home
  cold; film P2 13 "$START"; shot P2-end
  qlog
fi
ls -la $OUT
