#!/bin/bash
# Temporary: runs the first minutes of the usual check while recording Android's whole log outside the emulated phone, so nothing is lost if it shuts down.
adb logcat -G 16M
(adb logcat -b all -v threadtime > all.txt 2>/dev/null) & REC=$!
timeout 240 python3 android-app/scripts/smoke.py app-debug.apk > smoke.txt 2>&1
echo "emulator still there: $(adb shell echo yes 2>&1 | tail -1)"
adb shell dumpsys activity exit-info com.vasek.app 2>/dev/null | head -60 > exit.txt
kill $REC; pgrep -fa qemu-system | cut -c1-80; sudo dmesg | grep -iE 'qemu|oom|segfault|killed' | tail -5
