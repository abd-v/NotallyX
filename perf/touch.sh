#!/bin/bash
# Inside the emulator step: each build installed in turn with the same made-up journal, opened, and touched (touch.mjs).
OUT=$PWD/out; mkdir -p $OUT; P=$PWD/perf-branch/perf; PKG=com.abdulrahman.journal
adb shell settings put secure show_ime_with_hard_keyboard 1
adb shell settings put system screen_off_timeout 1800000
adb shell svc power stayon true
adb shell settings put global hide_error_dialogs 1   # no "isn't responding" dialogs over the app (they take taps)
adb push journal /data/local/tmp/journal > /dev/null; adb shell chmod -R 755 /data/local/tmp/journal
for a in b*.apk; do
  L=$(basename $a .apk); echo "$L = $(cat $L.ref)" >> $OUT/builds.txt
  adb uninstall $PKG > /dev/null 2>&1; adb install -g $a || { echo "install failed: $L"; continue; }
  adb shell "run-as $PKG sh -c 'mkdir -p files/Journal/attachments && cp /data/local/tmp/journal/Journal.md files/Journal/ && cp /data/local/tmp/journal/attachments/* files/Journal/attachments/'"
  adb shell input keyevent 3; sleep 2; adb shell am start -W -n $PKG/.MainActivity > /dev/null; sleep 14
  # left with Home first (1.18.0 keeps what its quick opening shows), so the opening the checks use is the quick one there
  adb shell input keyevent 3; sleep 3
  adb shell am force-stop $PKG; sleep 2; adb shell am start -W -n $PKG/.MainActivity > /dev/null; sleep 10
  for i in 1 2 3 4 5; do adb shell pidof $PKG > /dev/null && break; echo "not running yet ($i)"; adb shell am start -W -n $PKG/.MainActivity > /dev/null; sleep 10; done
  adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS > /dev/null 2>&1
  (cd tools && timeout 600 node $P/touch.mjs $PKG $OUT $L > $OUT/$L-touch.txt 2>&1)
  adb shell am force-stop $PKG
done
ls -la $OUT
