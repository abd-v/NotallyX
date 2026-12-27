#!/bin/bash
# Inside the emulator step: the quick opening (phone 1.18.0) for each build named in perf/refs-quick.txt, with the same
# made-up journal: (A) opened from cold and typed into at once, then after the page took over; (B) typed into and left before
# the page took over, opened again; (C) five cold openings timed (logcat JournalPerf); (D) filmed again (1.18.1: with the
# bars' pictures kept). Screenshots, films of (A) and (D), logs.
OUT=$PWD/out; mkdir -p $OUT; P=$PWD/perf-branch/perf; PKG=com.abdulrahman.journal
adb shell settings put secure show_ime_with_hard_keyboard 1
adb shell settings put system screen_off_timeout 1800000
adb shell svc power stayon true
adb shell settings put global hide_error_dialogs 1
adb push journal /data/local/tmp/journal > /dev/null; adb shell chmod -R 755 /data/local/tmp/journal
look() { (cd tools && timeout 120 node $P/quick.mjs $PKG "$@") >> $OUT/$L-quick.txt 2>&1; }
shot() { adb exec-out screencap -p > $OUT/$L-$1.png 2>/dev/null; }
prefs() { adb shell "run-as $PKG sh -c 'cat shared_prefs/quick.xml 2>/dev/null'" > $OUT/$L-$1.xml; }
cold() { adb shell am force-stop $PKG; adb shell input keyevent 3; sleep 3; adb logcat -c; }
for a in b*.apk; do
  L=$(basename $a .apk); echo "$L = $(cat $L.ref)" >> $OUT/builds.txt
  adb uninstall $PKG > /dev/null 2>&1; adb install -g $a || { echo "install failed: $L"; continue; }
  adb shell "run-as $PKG sh -c 'mkdir -p files/Journal/attachments && cp /data/local/tmp/journal/Journal.md files/Journal/ && cp /data/local/tmp/journal/attachments/* files/Journal/attachments/'"
  # the first opening (nothing kept yet: the usual one), then left: what the next opening shows is kept
  adb shell input keyevent 3; sleep 2; adb shell am start -W -n $PKG/.MainActivity > /dev/null; sleep 14
  adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS > /dev/null 2>&1
  adb shell input keyevent 3; sleep 3; prefs prefs0
  # (A) from cold, typed into at once
  cold
  adb shell "screenrecord --time-limit 16 --size 540x1200 --bit-rate 6000000 /sdcard/q.mp4" & REC=$!; sleep 1.2
  adb shell am start -n $PKG/.MainActivity > /dev/null; sleep 0.6
  adb shell input text "quick%stest%sone"; sleep 2; shot A2-typed
  # typed into again once the page has taken over (1.18.0; 1.17.0 has no handover: after 12 s)
  for i in $(seq 1 24); do adb logcat -d -s JournalPerf:I | grep -q " handover " && break; sleep 0.5; done; sleep 1; shot A3-later
  adb shell input text "%stwo"; sleep 1.5; shot A4-after
  adb logcat -d -v time -s JournalPerf:I JournalQuick:I ImeTracker:I > $OUT/$L-A-log.txt
  wait $REC; adb pull /sdcard/q.mp4 $OUT/$L-A.mp4 > /dev/null 2>&1
  look A "quick test one two" "quick test one"
  # (B) typed into, left and the app killed at once (maybe before the page took over or saved); opened again
  adb shell input keyevent 3; sleep 3; cold
  adb shell am start -n $PKG/.MainActivity > /dev/null; sleep 2.5; adb shell input text "kept%sacross"; sleep 0.3
  adb shell input keyevent 3; sleep 0.15; adb shell am force-stop $PKG
  prefs B-left; adb logcat -d -v time -s JournalPerf:I JournalQuick:I > $OUT/$L-B1-log.txt
  cold; adb shell am start -W -n $PKG/.MainActivity > /dev/null; sleep 10; shot B2-again
  adb logcat -d -v time -s JournalPerf:I > $OUT/$L-B2-log.txt
  look B "kept across" "quick test one two"
  adb shell input keyevent 3; sleep 3; prefs B-after
  # (C) five cold openings, timed
  for i in 1 2 3 4 5; do cold; adb shell am start -W -n $PKG/.MainActivity > $OUT/$L-C$i-am.txt; sleep 8; adb logcat -d -v time -s JournalPerf:I JournalQuick:I > $OUT/$L-C$i-log.txt; adb shell input keyevent 3; sleep 2; done
  # (D) 1.18.1: filmed again from cold once the page has taken over before (the bars' pictures kept), typed into at once
  adb shell "run-as $PKG sh -c 'ls -la files/quick 2>/dev/null'" > $OUT/$L-D-files.txt
  for n in top bottom; do adb exec-out "run-as $PKG cat files/quick/$n.png" > $OUT/$L-D-bar-$n.png 2>/dev/null; done
  cold
  adb shell "screenrecord --time-limit 12 --size 540x1200 --bit-rate 6000000 /sdcard/d.mp4" & REC=$!; sleep 1.2
  adb shell am start -n $PKG/.MainActivity > /dev/null; sleep 0.8
  adb shell input text "dee"; sleep 1
  for i in $(seq 1 20); do adb logcat -d -s JournalPerf:I | grep -q " handover " && break; sleep 0.5; done; sleep 1.5; shot D3-later
  adb logcat -d -v time -s JournalPerf:I JournalQuick:I > $OUT/$L-D-log.txt
  wait $REC; adb pull /sdcard/d.mp4 $OUT/$L-D.mp4 > /dev/null 2>&1
  adb shell input keyevent 3; sleep 2
  # each opening's steps as the app keeps them (Settings › Opening times: the page's own marks too)
  adb shell "run-as $PKG sh -c 'cat shared_prefs/timings.xml 2>/dev/null'" > $OUT/$L-timings.xml
  adb shell am force-stop $PKG
done
ls -la $OUT
