#!/bin/bash
# Inside the emulator step: the cursor (tlog.mjs) in each build named in refs-touch.txt, after a second opening, filmed.
OUT=$PWD/out; mkdir -p $OUT; P=$PWD/perf-branch/perf; PKG=com.abdulrahman.journal
read -r API SIZE DPI < $P/device.txt; adb shell wm size $SIZE; adb shell wm density $DPI; sleep 4
{ echo "api $(adb shell getprop ro.build.version.sdk) size $SIZE density $DPI"; adb shell dumpsys webviewupdate | grep -i "current webview"; adb shell dumpsys package com.google.android.inputmethod.latin | grep versionName | head -1; } | tee $OUT/device.txt
adb shell settings put secure show_ime_with_hard_keyboard 1
adb shell settings put system screen_off_timeout 1800000; adb shell svc power stayon true; adb shell settings put global hide_error_dialogs 1
adb push journal /data/local/tmp/journal > /dev/null; adb shell chmod -R 755 /data/local/tmp/journal
for a in b*.apk; do
  L=$(basename $a .apk); echo "$L = $(cat $L.ref)" >> $OUT/builds.txt
  adb uninstall $PKG > /dev/null 2>&1; adb install -g $a || { echo "install failed: $L"; continue; }
  adb shell "run-as $PKG sh -c 'mkdir -p files/Journal/attachments && cp /data/local/tmp/journal/Journal.md files/Journal/ && cp /data/local/tmp/journal/attachments/* files/Journal/attachments/'"
  adb shell input keyevent 3; sleep 2; adb shell am start -W -n $PKG/.MainActivity > /dev/null; sleep 14
  adb shell input keyevent 3; sleep 3; adb shell am force-stop $PKG; sleep 2; adb logcat -c; adb shell am start -W -n $PKG/.MainActivity > /dev/null; sleep 9
  adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS > /dev/null 2>&1
  (for i in 1 2 3 4; do adb shell "screenrecord --time-limit 178 --size 632x1390 --bit-rate 1500000 /sdcard/k$i.mp4"; done) & REC=$!
  (cd tools && timeout 900 node $P/tlog.mjs $PKG $OUT $L > $OUT/$L-tlog.txt 2>&1); cut -c1-260 $OUT/$L-tlog.txt
  adb shell pkill -INT screenrecord; sleep 3; kill $REC 2>/dev/null; for i in 1 2 3 4; do adb pull /sdcard/k$i.mp4 $OUT/$L-tfilm$i.mp4 > /dev/null 2>&1; done
  adb logcat -d -v time | grep -i "ImeTracker\|chromium\|JournalQuick\|JournalPerf" | tail -400 > $OUT/$L-log.txt
  adb shell am force-stop $PKG
done
ls -la $OUT
