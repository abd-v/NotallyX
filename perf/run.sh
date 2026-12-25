#!/bin/bash
# Runs inside the emulator step: each build installed fresh with the same made-up journal, then measured.
PKG=com.abdulrahman.journal
OUT=$PWD/out; mkdir -p $OUT
P=$PWD/perf-branch/perf
adb shell settings put secure show_ime_with_hard_keyboard 1
adb shell settings put system screen_off_timeout 1800000
adb shell svc power stayon true
adb shell wm size > $OUT/device.txt; adb shell getprop ro.build.version.release >> $OUT/device.txt
adb push journal /data/local/tmp/journal > /dev/null; adb shell chmod -R 755 /data/local/tmp/journal
adb shell input keyevent 3; sleep 2
gfx() { adb shell dumpsys gfxinfo $PKG | grep -E "Total frames rendered|Janky frames|50th percentile|90th percentile|95th percentile|99th percentile" > "$1"; }
for L in before after; do
  adb uninstall $PKG > /dev/null 2>&1
  adb install -g $L.apk || { echo "install failed: $L"; continue; }
  adb shell "run-as $PKG sh -c 'mkdir -p files/Journal/attachments && cp /data/local/tmp/journal/Journal.md files/Journal/ && cp /data/local/tmp/journal/attachments/* files/Journal/attachments/'"
  adb shell "run-as $PKG ls -la files/Journal" > $OUT/$L-files.txt
  # the first opening (the video's first frame made, the WebView's own first start) is not counted
  adb shell am start -W -n $PKG/.MainActivity > $OUT/$L-first.txt; sleep 12
  for i in 1 2 3 4 5 6 7; do
    adb shell am force-stop $PKG; adb shell input keyevent 3; sleep 4
    adb logcat -c
    if [ $i -le 2 ]; then
      adb shell "screenrecord --time-limit 6 --size 540x1200 --bit-rate 6000000 /sdcard/rec.mp4 & sleep 1.5; am start -W -n $PKG/.MainActivity; wait" > $OUT/$L-am$i.txt
      adb pull /sdcard/rec.mp4 $OUT/$L-rec$i.mp4 > /dev/null
    else
      adb shell am start -W -n $PKG/.MainActivity > $OUT/$L-am$i.txt; sleep 6
    fi
    adb logcat -d -v time -s JournalPerf:I ActivityTaskManager:I > $OUT/$L-log$i.txt
  done
  # typing (the journal open, the keyboard up): frame times while ~200 letters are typed
  sleep 2; adb shell dumpsys gfxinfo $PKG reset > /dev/null
  for k in 1 2 3 4 5 6 7 8; do adb shell input text "made-up%swords%styped%sin%sthe%sjournal%s"; done
  sleep 1; gfx $OUT/$L-gfx-type.txt
  # scrolling (the keyboard still up, as when writing; flicks above it): six flicks down the journal and six back up
  adb shell dumpsys gfxinfo $PKG reset > /dev/null
  for k in 1 2 3 4 5 6; do adb shell input swipe 540 1250 540 350 200; sleep 0.7; done
  for k in 1 2 3 4 5 6; do adb shell input swipe 540 350 540 1250 200; sleep 0.7; done
  sleep 1; gfx $OUT/$L-gfx-scroll.txt
  # inside the page, over the WebView's debugging connection: a key's work, and the page's own timings
  PID=$(adb shell pidof $PKG | tr -d '\r')
  adb forward tcp:9222 localabstract:webview_devtools_remote_$PID
  (cd tools && timeout 120 node $P/page.mjs > $OUT/$L-page.txt 2>&1)
  adb forward --remove tcp:9222
  adb shell am force-stop $PKG
done
ls -la $OUT
