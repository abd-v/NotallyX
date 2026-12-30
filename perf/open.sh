#!/bin/bash
# Inside the emulator step: how each build named in perf/refs-open.txt opens, filmed (phone 1.18.1 on): the usual opening
# (nothing kept yet), the quick opening, the quick opening after Enter at the end of a section, coming back after Android
# closed the app in the background (the usual opening again), and a new day. Films, screenshots and logs in out/.
OUT=$PWD/out; mkdir -p $OUT; P=$PWD/perf-branch/perf; PKG=com.abdulrahman.journal
adb shell settings put secure show_ime_with_hard_keyboard 1
adb shell settings put system screen_off_timeout 1800000
adb shell svc power stayon true
adb shell settings put global hide_error_dialogs 1
adb push journal /data/local/tmp/journal > /dev/null; adb shell chmod -R 755 /data/local/tmp/journal
ev() { (cd tools && timeout 90 node $P/ev.mjs $PKG "$1") >> $OUT/$L-ev.txt 2>&1; }
shot() { adb exec-out screencap -p > $OUT/$L-$1.png 2>/dev/null; }
cold() { adb logcat -d -v time -s JournalQuick:I >> $OUT/$L-quicklog.txt; adb shell "run-as $PKG ls -la files/quick" >> $OUT/$L-quicklog.txt 2>&1; adb shell am force-stop $PKG; adb shell input keyevent 3; sleep 3; adb logcat -c; }
film() { # film <name> <seconds> <command to open>
  adb shell "screenrecord --time-limit $2 --size 540x1200 --bit-rate 8000000 /sdcard/f.mp4" & local REC=$!; sleep 1.2
  eval "$3"; sleep $(( $2 - 1 ))
  wait $REC; adb pull /sdcard/f.mp4 $OUT/$L-$1.mp4 > /dev/null 2>&1
  adb logcat -d -v time -s JournalPerf:I JournalQuick:I > $OUT/$L-$1-log.txt
}
START="adb shell am start -n $PKG/.MainActivity > /dev/null"
for a in b*.apk; do
  L=$(basename $a .apk); echo "$L = $(cat $L.ref)" >> $OUT/builds.txt
  adb uninstall $PKG > /dev/null 2>&1; adb install -g $a || { echo "install failed: $L"; continue; }
  adb shell "run-as $PKG sh -c 'mkdir -p files/Journal/attachments && cp /data/local/tmp/journal/Journal.md files/Journal/ && cp /data/local/tmp/journal/attachments/* files/Journal/attachments/'"
  # (U) the very first opening: nothing kept, the usual opening
  cold; film U 14 "$START"; shot U-end
  sleep 6   # (1.19.0: the page's picture is taken in a pause, the keyboard up)
  adb shell input keyevent 3; sleep 3
  # (Q) the quick opening
  cold; film Q 13 "$START"; shot Q-end
  # (T) typed in the page (made-up words), a pause, left: opened again
  sleep 3; adb shell input text "made%sup%swords"; sleep 7; shot T-before
  adb shell input keyevent 3; sleep 3
  cold; film T 13 "$START"; shot T-end
  # (E) Enter at the end of today's last section, then left: opened again
  ev "const v=J.view,s=v.state.doc.toString(),i=s.indexOf('### {o} Reading'),nx=s.indexOf('\n\n## ',i);v.focus();v.dispatch({changes:{from:nx,insert:'\n'},selection:{anchor:nx+1},userEvent:'input.type'});await new Promise(r=>setTimeout(r,1200));return {at:nx,line:v.state.doc.lineAt(nx+1).number}"
  sleep 6; shot E-before
  adb shell input keyevent 3; sleep 3
  cold; film E 13 "$START"; shot E-end
  # (R) left, Android closes the app in the background, then opened again from its icon (the activity comes back from its state)
  adb shell input keyevent 3; sleep 3; adb shell am kill $PKG; sleep 2; adb logcat -c
  film R 14 "$START"; shot R-end
  # (N) a new day: today's entry taken out (made-up journal), then left and opened again
  ev "const v=J.view,s=v.state.doc.toString(),d=new Date(),t=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),a=s.indexOf('## '+t),b=s.indexOf('\n## ',a+3);if(a<0)return 'no today';v.dispatch({changes:{from:a,to:b+1}});await new Promise(r=>setTimeout(r,1500));if(window.saveNow)await saveNow();return {a,b}"
  adb shell input keyevent 3; sleep 4
  cold; film N 13 "$START"; shot N-end
  adb shell input keyevent 3; sleep 2
  adb shell "run-as $PKG sh -c 'cat shared_prefs/timings.xml 2>/dev/null'" > $OUT/$L-timings.xml
  adb shell am force-stop $PKG
done
ls -la $OUT
