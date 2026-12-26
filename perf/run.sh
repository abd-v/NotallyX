#!/bin/bash
# Runs inside the emulator step. Both builds are installed side by side ("before" under its own id) with the same made-up
# journal, and opened cold in turns (before, after, after, before, …) so that the emulator's drift falls on both alike.
OUT=$PWD/out; mkdir -p $OUT
P=$PWD/perf-branch/perf
declare -A PKG=([before]=com.abdulrahman.journal.before [after]=com.abdulrahman.journal)
adb shell settings put secure show_ime_with_hard_keyboard 1
adb shell settings put system screen_off_timeout 1800000
adb shell svc power stayon true
adb shell wm size > $OUT/device.txt; adb shell getprop ro.build.version.release >> $OUT/device.txt; adb shell nproc >> $OUT/device.txt
adb push journal /data/local/tmp/journal > /dev/null; adb shell chmod -R 755 /data/local/tmp/journal
for L in before after; do
  K=${PKG[$L]}
  adb install -g $L.apk || echo "install failed: $L"
  adb shell "run-as $K sh -c 'mkdir -p files/Journal/attachments && cp /data/local/tmp/journal/Journal.md files/Journal/ && cp /data/local/tmp/journal/attachments/* files/Journal/attachments/'"
  adb shell "run-as $K ls -la files/Journal" > $OUT/$L-files.txt
  # the first opening (the video's first frame made, the WebView's own first start) is not counted
  adb shell input keyevent 3; sleep 2; adb shell am start -W -n $K/com.abdulrahman.journal.MainActivity > $OUT/$L-first.txt; sleep 14
  adb shell am force-stop $K
done
open_cold() { # $1 label, $2 round, $3 film?
  local L=$1 i=$2 K=${PKG[$1]}
  adb shell am force-stop com.abdulrahman.journal; adb shell am force-stop com.abdulrahman.journal.before; adb shell input keyevent 3; sleep 4
  adb logcat -c
  if [ "$3" = film ]; then
    adb shell "screenrecord --time-limit 8 --size 540x1200 --bit-rate 6000000 /sdcard/rec.mp4 & sleep 1.5; am start -W -n $K/com.abdulrahman.journal.MainActivity; wait" > $OUT/$L-am$i.txt
    adb pull /sdcard/rec.mp4 $OUT/$L-rec$i.mp4 > /dev/null
  else
    adb shell am start -W -n $K/com.abdulrahman.journal.MainActivity > $OUT/$L-am$i.txt; sleep 9
  fi
  adb logcat -d -v time -s JournalPerf:I ActivityTaskManager:I > $OUT/$L-log$i.txt
}
open_cold before 1 film; open_cold after 1 film
for i in 2 3 4 5 6 7 8 9 10 11; do
  if [ $((i % 2)) = 0 ]; then open_cold after $i; open_cold before $i; else open_cold before $i; open_cold after $i; fi
done
for L in before after; do
  K=${PKG[$L]}
  adb shell am force-stop com.abdulrahman.journal; adb shell am force-stop com.abdulrahman.journal.before; sleep 2
  adb shell am start -W -n $K/com.abdulrahman.journal.MainActivity > /dev/null; sleep 9
  # typing (the keyboard up): frame times while ~200 letters are typed (software drawing on this emulator: slow for both)
  adb shell dumpsys gfxinfo $K reset > /dev/null
  for k in 1 2 3 4 5 6 7 8; do adb shell input text "made-up%swords%styped%sin%sthe%sjournal%s"; done
  sleep 1; adb shell dumpsys gfxinfo $K | grep -E "Total frames rendered|Janky frames|50th percentile|90th percentile|95th percentile|99th percentile" > $OUT/$L-gfx-type.txt
  adb shell dumpsys gfxinfo $K reset > /dev/null
  for k in 1 2 3 4 5 6; do adb shell input swipe 540 1250 540 350 200; sleep 0.7; done
  for k in 1 2 3 4 5 6; do adb shell input swipe 540 350 540 1250 200; sleep 0.7; done
  sleep 1; adb shell dumpsys gfxinfo $K | grep -E "Total frames rendered|Janky frames|50th percentile|90th percentile|95th percentile|99th percentile" > $OUT/$L-gfx-scroll.txt
  # inside the page, over the WebView's debugging connection
  PID=$(adb shell pidof $K | tr -d '\r')
  adb forward tcp:9222 localabstract:webview_devtools_remote_$PID
  (cd tools && timeout 120 node $P/page.mjs > $OUT/$L-page.txt 2>&1)
  adb forward --remove tcp:9222
done
adb shell am force-stop com.abdulrahman.journal; adb shell am force-stop com.abdulrahman.journal.before
ls -la $OUT
