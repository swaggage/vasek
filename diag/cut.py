"""Temporary: the forced fault from before (Google Play services ends while an alarm rings) on the test version."""
import re, subprocess, time, sys
sys.argv = ['x', '27']; src = open('diag/fonts.py').read().split("main = lambda")[0]; exec(src)
main = lambda: sh('am', 'start', '-W', '-n', PKG + '/.MainActivity')
on = lambda: 'AlarmService' in sh('dumpsys', 'activity', 'services', PKG)
def until(want, secs):
    t = time.time()
    while time.time() - t < secs:
        if on() == want: return round(time.time() - t, 1)
        time.sleep(.7)
sh('locksettings','set-pin','2468')
for n in range(2):
    say('--- try', n + 1); sh('am', 'force-stop', PKG); sh('input', 'keyevent', 'KEYCODE_WAKEUP'); time.sleep(1); sh('wm', 'dismiss-keyguard'); time.sleep(2); sh('input', 'text', '2468'); sh('input', 'keyevent', '66'); time.sleep(3); main(); time.sleep(15)
    say(ev("Capacitor.nativePromise('VasekAlarm','testRing',{inSeconds:25, alarm:{label:'t', task:'none', snz:5, snzMax:2, ramp:true, vib:true}}).then(() => 'set')")[:90])
    sh('input', 'keyevent', 'KEYCODE_HOME'); sh('input', 'keyevent', 'KEYCODE_SLEEP'); time.sleep(2); sh('kill', '-9', *pid().split())
    say('rang after', until(True, 50)); time.sleep(12); a = pid(); say('first ring on screen', re.findall(r'topResumedActivity[^\n]*', sh('dumpsys', 'activity', 'activities'))[:1], 'locked', 'mDreamingLockscreen=true' in sh('dumpsys', 'window')); say('tie', ties() or 'none', 'next clock', re.findall(r'com\.vasek\.app\.STILL', sh('dumpsys', 'alarm'))[:1])
    sh('kill', '-9', pid('com.google.android.gms.persistent')); time.sleep(2); say('ended Google Play services; Dingus', a, '->', pid() or 'none', 'ringing', on())
    say('ringing again after', until(True, 60), 's more'); time.sleep(3); say('locked', 'mDreamingLockscreen=true' in sh('dumpsys', 'window'), re.findall(r'mWakefulness=\w+', sh('dumpsys', 'power'))[:1]); say('on screen', re.findall(r'topResumedActivity[^\n]*', sh('dumpsys', 'activity', 'activities'))[:1], 'sound', len(re.findall(r'com\.vasek\.app|usage=USAGE_ALARM[^\n]*started', sh('dumpsys', 'audio'))))
    if n % 2: sh('am', 'broadcast', '-n', PKG + '/.AlarmReceiver', '-a', 'com.vasek.app.SNOOZE'); what = 'Snooze'
    else: what = 'left alone 40 s'; time.sleep(40); say('still ringing', on()); sh('am', 'broadcast', '-n', PKG + '/.AlarmReceiver', '-a', 'com.vasek.app.SNOOZE'); what = 'Snooze'
    time.sleep(4); say(what, '-> ringing', on()); time.sleep(32); say('half a minute later ringing', on(), '| STILL left in the alarm list:', 'com.vasek.app.STILL' in sh('dumpsys', 'alarm').split('Past-due')[0] and re.findall(r'[^\n]*vasek\.app\.STILL[^\n]*', sh('dumpsys', 'alarm'))[:2])
print(adb('logcat', '-d', '-b', 'crash')[-3000:] or 'no crashes')
print('\n'.join(l[:220] for l in adb('logcat', '-d', '-b', 'all').split('\n') if re.search(r'am_kill.*vasek|ForegroundServiceStartNotAllowed|Background started FGS.*vasek', l))[-5000:])
