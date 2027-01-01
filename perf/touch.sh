#!/bin/bash
# Inside the emulator step: each build installed in turn with the same made-up journal, opened, and touched (touch.mjs).
OUT=$PWD/out; mkdir -p $OUT; P=$PWD/perf-branch/perf; PKG=com.abdulrahman.journal
# the phone it stands for (device.txt: Android API, screen, density); which WebView it has is written down: 1.22.0 was only ever
# tried on API 34's WebView 113, where the editor takes its text another way than on any phone with WebView 126 or later
read -r API SIZE DPI < $P/device.txt; adb shell wm size $SIZE; adb shell wm density $DPI; sleep 4
{ echo "api $(adb shell getprop ro.build.version.sdk) size $SIZE density $DPI"; adb shell dumpsys webviewupdate | grep -i "current webview"; } | tee $OUT/device.txt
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
  # phone 1.21.0 has another bar and a sheet: its own checks (ctl21.mjs), with the whole run filmed in pieces of 3 minutes
  if [ -f $L.new ]; then
    (for i in 1 2 3; do adb shell "screenrecord --time-limit 175 --size 436x960 --bit-rate 800000 /sdcard/c$i.mp4"; done) & REC=$!
    (cd tools && timeout 700 node $P/ctl21.mjs $PKG $OUT $L > $OUT/$L-ctl21.txt 2>&1); cat $OUT/$L-ctl21.txt | cut -c1-300
    adb shell pkill -INT screenrecord; sleep 3; kill $REC 2>/dev/null; for i in 1 2 3; do adb pull /sdcard/c$i.mp4 $OUT/$L-film$i.mp4 > /dev/null 2>&1; done
  else
  (cd tools && timeout 600 node $P/touch.mjs $PKG $OUT $L > $OUT/$L-touch.txt 2>&1)
  fi
  adb shell am force-stop $PKG
done
ls -la $OUT
