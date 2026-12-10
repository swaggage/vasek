"""Tests the phone app on an Android emulator (run by GitHub after each build): opens the app, rings a test alarm and
solves its sums, rings a real alarm with the screen off and stops it, checks the wake-up was recorded, sends a reminder,
and looks for crashes. Saves screenshots and report.txt in app-check/. Usage: python smoke.py app-debug.apk"""
import json, pathlib, re, subprocess, sys, time, urllib.request
import websocket

PKG = 'com.vasek.app'
OUT = pathlib.Path('app-check'); OUT.mkdir(exist_ok=True)
REPORT = []
def log(*a):
    s = ' '.join(str(x) for x in a); print(s, flush=True); REPORT.append(s)
def adb(*a):
    return subprocess.run(['adb', *a], capture_output=True, text=True, timeout=120).stdout
def shot(name):
    data = subprocess.run(['adb', 'exec-out', 'screencap', '-p'], capture_output=True, timeout=60).stdout
    (OUT / name).write_bytes(data); log('screenshot', name, len(data) // 1024, 'KB')
def top():
    m = re.findall(r'(?:topResumedActivity|mResumedActivity|ResumedActivity)[^\n]*', adb('shell', 'dumpsys', 'activity', 'activities'))
    return m[0].strip() if m else '?'
def pages():
    pid = adb('shell', 'pidof', PKG).strip().split(' ')[0]
    if not pid: return []
    adb('forward', '--remove-all'); adb('forward', 'tcp:9222', 'localabstract:webview_devtools_remote_' + pid)
    for _ in range(15):
        try:
            return json.load(urllib.request.urlopen('http://127.0.0.1:9222/json', timeout=5))
        except Exception:
            time.sleep(1)
    return []
def ev(where, expr):
    for k in range(14):
        ps = [p for p in pages() if where in p.get('url', '')]
        if ps: break
        if k == 5 and where == 'github.io':  # the app went to the background or its page was closed: open it again
            log('  (page gone, app process:', adb('shell', 'pidof', PKG).strip() or 'none', '- reopening Vasek)')
            adb('shell', 'am', 'start', '-n', PKG + '/.MainActivity'); time.sleep(8)
        time.sleep(2)
    else:
        return 'NO PAGE (' + where + ') in ' + str([p.get('url') for p in pages()])
    ws = websocket.create_connection(ps[0]['webSocketDebuggerUrl'], timeout=60, suppress_origin=True)
    ws.send(json.dumps({'id': 1, 'method': 'Runtime.evaluate', 'params': {'expression': expr, 'awaitPromise': True, 'returnByValue': True}}))
    while True:
        try: m = json.loads(ws.recv())
        except Exception as e:  # the page closed while answering (the alarm screen closes itself once stopped)
            return 'PAGE CLOSED (' + type(e).__name__ + ')'
        if m.get('id') == 1:
            ws.close(); r = m.get('result', {})
            return r.get('result', {}).get('value', r.get('exceptionDetails', r))
def section(t): log('\n== ' + t)

apk = sys.argv[1]
section('install and open')
log(adb('install', '-r', apk).strip())
adb('shell', 'pm', 'grant', PKG, 'android.permission.POST_NOTIFICATIONS')
adb('shell', 'settings', 'put', 'system', 'screen_off_timeout', '1800000')
adb('logcat', '-c')
log(adb('shell', 'am', 'start', '-W', '-n', PKG + '/.MainActivity').strip().replace('\n', ' | '))
time.sleep(25)
shot('1_open.png'); log('on screen:', top())
log('pages:', [p.get('url') for p in pages()])
log('native app:', ev('github.io', 'String(window.Capacitor && Capacitor.isNativePlatform())'))
log('permissions:', ev('github.io', "Capacitor.nativePromise('VasekAlarm','permissions').then(r => JSON.stringify(r))"))

section('test alarm with the sums task, screen off')
log(ev('github.io', "Capacitor.nativePromise('VasekAlarm','testRing',{inSeconds:8, alarm:{label:'Smoke test', task:'math', lvl:'easy', snz:5, snzMax:2, ramp:true, vib:true}}).then(() => 'scheduled')"))
log('android alarm list:', ' / '.join(l.strip() for l in adb('shell', 'dumpsys', 'alarm').split('\n') if 'com.vasek.app.TEST' in l or ('com.vasek.app' in l and 'RTC' in l))[:500])
adb('shell', 'input', 'keyevent', 'KEYCODE_SLEEP')
rang = False
for i in range(12):
    time.sleep(4)
    if 'RingActivity' in top(): rang = True; break
log('test alarm rang:', rang, 'after about', (i + 1) * 4, 's')
time.sleep(2)
shot('2_test_ringing.png'); log('on screen:', top())
pid = adb('shell', 'pidof', PKG).strip().split(' ')[0]
if pid: log('app log:', '\n'.join(l for l in adb('logcat', '-d', '--pid=' + pid).split('\n') if any(k in l for k in ('Alarm', 'alarm', 'Ring', 'vasek', 'Exception')))[-2500:])
log('alarm screen says:', ev('ring.html', "document.body.innerText.replace(/\\n+/g,' | ')"))
log('solving:', ev('ring.html', """(async () => {
  document.getElementById('stop').click(); await new Promise(r => setTimeout(r, 400));
  for (let i = 0; i < 3; i++) {
    const q = document.querySelector('.q').textContent.replace('=', '').replace('×', '*').replace('−', '-');
    const a = String(Function('return ' + q)());
    for (const ch of a) document.querySelector('[data-k="' + ch + '"]').click();
    document.querySelector('[data-k="ok"]').click(); await new Promise(r => setTimeout(r, 250));
  }
  return 'solved: ' + document.body.innerText.replace(/\\n+/g, ' ');
})()"""))
time.sleep(8)
shot('3_after_test.png'); log('on screen:', top())
log('events after test alarm (should be none):', ev('github.io', "Capacitor.nativePromise('VasekAlarm','getEvents').then(r => JSON.stringify(r.events))"))

def ring_on_top(secs):
    for i in range(secs // 2):
        time.sleep(2)
        if 'RingActivity' in top(): return True, (i + 1) * 2
    return False, secs
def alarm_running():
    return 'AlarmService' in adb('shell', 'dumpsys', 'activity', 'services', PKG)

section('alarm while you are using the phone, Vasek open')
adb('shell', 'input', 'keyevent', 'KEYCODE_WAKEUP'); adb('shell', 'wm', 'dismiss-keyguard'); time.sleep(2)
adb('shell', 'am', 'start', '-n', PKG + '/.MainActivity'); time.sleep(4)
log(ev('github.io', "Capacitor.nativePromise('VasekAlarm','testRing',{inSeconds:6, alarm:{label:'Phone in hand', task:'none', snz:5, snzMax:2, ramp:false, vib:true}}).then(() => 'scheduled')"))
ok, t = ring_on_top(24); log('alarm screen opened by itself:', ok, 'after about', t, 's'); shot('3b_in_use.png'); log('on screen:', top())
log('stop:', ev('ring.html', "document.getElementById('stop').click(), 'tapped Stop'")); time.sleep(5)
log('still ringing after Stop:', alarm_running(), '| on screen:', top())

section('opening Vasek while an alarm rings shows the alarm screen')
adb('shell', 'input', 'keyevent', 'KEYCODE_HOME'); time.sleep(2)
log(ev('github.io', "Capacitor.nativePromise('VasekAlarm','testRing',{inSeconds:5, alarm:{label:'Back in the app', task:'none', snz:5, snzMax:2, ramp:false, vib:true}}).then(() => 'scheduled')"))
time.sleep(10); log('ringing:', alarm_running(), '| on screen before opening Vasek:', top())
adb('shell', 'am', 'start', '-n', PKG + '/.MainActivity')
ok, t = ring_on_top(12); log('alarm screen shown after opening Vasek:', ok); shot('3c_reopen.png')
log('stop:', ev('ring.html', "document.getElementById('stop').click(), 'tapped Stop'")); time.sleep(5)
log('still ringing after Stop:', alarm_running(), '| on screen:', top())

section('real alarm: rings, stopped, wake-up recorded')
log('set:', ev('github.io', """(() => { const d = new Date(Date.now() + 75000);
  return Capacitor.nativePromise('VasekAlarm','setAlarms',{alarms:[{id:'smoke1', h:d.getHours(), m:d.getMinutes(), days:[], on:true, label:'Smoke alarm', snd:'', vib:true, ramp:false, snz:10, snzMax:3, task:'none', lvl:'normal', chk:0, skip:null}]})
    .then(r => 'next ' + new Date(r.next).toTimeString().slice(0,5) + ' now ' + new Date().toTimeString().slice(0,5)); })()"""))
log('android alarm list:', ' / '.join(l.strip() for l in adb('shell', 'dumpsys', 'alarm').split('\n') if PKG in l)[:600])
adb('shell', 'input', 'keyevent', 'KEYCODE_SLEEP')
ok = False
for i in range(30):
    time.sleep(5)
    if 'RingActivity' in top(): ok = True; break
log('rang:', ok, 'after about', (i + 1) * 5, 's')
time.sleep(3)
shot('4_real_ringing.png')
log('alarm screen says:', ev('ring.html', "document.body.innerText.replace(/\\n+/g,' | ')"))
log('stop:', ev('ring.html', "document.getElementById('stop').click(), 'tapped Stop'"))
time.sleep(10)
shot('5_after_real.png'); log('on screen:', top())
log('events (want dismiss + off):', ev('github.io', "Capacitor.nativePromise('VasekAlarm','getEvents').then(r => JSON.stringify(r.events))"))

section('reminder and keep-awake')
log(ev('github.io', "Capacitor.nativePromise('VasekAlarm','setReminders',{items:[{id:'smk', at: Date.now() + 15000, title:'Smoke reminder', text:'Wind down', kind:'sleep'}]}).then(() => 'reminder set')"))
log(ev('github.io', "Capacitor.nativePromise('VasekAlarm','keepAwake',{on:true, title:'Sleep sounds', text:'Rain'}).then(() => 'keep on')"))
time.sleep(25)
notes = adb('shell', 'dumpsys', 'notification', '--noredact')
log('notifications from Vasek:', re.findall(r'(?:android\.title=String \(([^)]*)\))', notes)[:12])
log('keep-awake service running:', 'KeepAliveService' in adb('shell', 'dumpsys', 'activity', 'services', PKG))
log(ev('github.io', "Capacitor.nativePromise('VasekAlarm','keepAwake',{on:false}).then(() => 'keep off')"))
adb('shell', 'cmd', 'statusbar', 'expand-notifications'); time.sleep(2); shot('6_notifications.png'); adb('shell', 'cmd', 'statusbar', 'collapse')

section('calendar download, widget, card payments')
log(ev('github.io', "Capacitor.nativePromise('VasekAlarm','fetchText',{url:'https://raw.githubusercontent.com/swaggage/vasek/main/README.md'}).then(r => 'download: ' + r.status + ', ' + (r.text || '').length + ' characters')"))
log(ev('github.io', "Capacitor.nativePromise('VasekAlarm','setWidget',{json: JSON.stringify({d: new Date().toISOString().slice(0, 10), day: 'Smoke test', left: 2, done: 0, rows: [{t: 'Stats lecture', at: '10:00'}], alarm: 'Alarm 07:30', lo: 'Lights out 23:30'})}).then(() => 'widget data set')"))
log(ev('github.io', "Capacitor.nativePromise('VasekAlarm','setBank',{on:true}).then(r => 'card payments on, access: ' + r.bank)"))
adb('shell', 'cmd', 'notification', 'allow_listener', PKG + '/' + PKG + '.BankListener'); time.sleep(3)
log('access after allowing:', ev('github.io', "Capacitor.nativePromise('VasekAlarm','permissions').then(r => String(r.bank))"))
adb('shell', "cmd notification post -S bigtext -t 'Card payment' smoke_bank 'You paid £4.50 at Tesco Express with your card'"); time.sleep(4)
log('captured:', ev('github.io', "Capacitor.nativePromise('VasekAlarm','getCaptures').then(r => JSON.stringify(r.items))"))
adb('shell', 'cmd', 'statusbar', 'expand-notifications'); time.sleep(2); shot('7_card_payment.png'); adb('shell', 'cmd', 'statusbar', 'collapse')
log(ev('github.io', "Capacitor.nativePromise('VasekAlarm','setBank',{on:false}).then(() => 'card payments off')"))
aw = adb('shell', 'dumpsys', 'appwidget'); log('widgets registered:', 'VasekWidget' in aw, '| Day Arc widget:', 'ArcWidget' in aw)

section('icon, shortcuts, Quick Settings tile, haptics, live focus timer')
sc = adb('shell', 'dumpsys', 'shortcut', PKG)
log('app shortcuts:', sorted(set(re.findall(r'id=(add|spend|focus|alarm)\b', sc))))
log('tile service known:', 'AddTile' in adb('shell', 'dumpsys', 'package', PKG))
log('icon:', re.findall(r'(?:icon|roundIcon)=[^ \n]+', adb('shell', 'dumpsys', 'package', PKG))[:2])
log(ev('github.io', "Capacitor.nativePromise('VasekAlarm','haptic',{kind:'celebrate'}).then(() => 'haptic ok')"))
log('ring mode:', ev('github.io', "Capacitor.nativePromise('VasekAlarm','ringer').then(r => r.mode)"))
log(ev('github.io', "Capacitor.nativePromise('VasekAlarm','setWidget',{json: JSON.stringify({d: new Date().toISOString().slice(0, 10), day: 'Smoke test', left: 1, done: 0, rows: [], arc: {W: 450, LO: 1410, e: Array.from({length: 49}, (_, i) => 0.3 + 0.4 * Math.sin(i / 6)), P: [[450, 1410, 'Morning peak', 'Your sharpest hours.']], preN: 'Before your day', preT: 'x', lateN: 'Past lights out', lateT: 'y', until: 'until', marks: [600, 780]}})}).then(() => 'arc widget data sent')"))
log(ev('github.io', "Capacitor.nativePromise('VasekAlarm','keepAwake',{on:true, title:'Focus · Smoke test', text:'Break at 10:25', end: Date.now() + 25 * 60000, promote: true, url: 'vasek://focus'}).then(() => 'focus timer on')"))
time.sleep(4)
notes = adb('shell', 'dumpsys', 'notification', '--noredact')
blk = notes[notes.find('Focus · Smoke test') - 2500: notes.find('Focus · Smoke test') + 1500] if 'Focus · Smoke test' in notes else ''
log('focus notification shown:', bool(blk), '| counts down:', 'android.chronometerCountDown=Boolean (true)' in blk, '| asks for status-bar chip:', 'requestPromotedOngoing' in blk)
adb('shell', 'cmd', 'statusbar', 'expand-notifications'); time.sleep(2); shot('8_focus_timer.png'); adb('shell', 'cmd', 'statusbar', 'collapse')
log(ev('github.io', "Capacitor.nativePromise('VasekAlarm','keepAwake',{on:false}).then(() => 'focus timer off')"))
adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', 'vasek://newalarm', '-n', PKG + '/.MainActivity'); time.sleep(5)
log('shortcut "New alarm" opens:', ev('github.io', "typeof closeSheet !== 'function' ? 'not checked: the test phone is not signed in' : String(!document.querySelector('#scrim').hidden ? (document.querySelector('#shTitle') || {}).textContent : 'no sheet')"))
shot('9_new_alarm_link.png')
log(ev('github.io', "typeof closeSheet === 'function' ? (closeSheet(), 'closed') : 'skipped'"))

section('crashes')
crash = adb('logcat', '-d', '-b', 'crash')
log('crash log:', crash.strip()[:3000] or 'none')
errs = [l for l in adb('logcat', '-d').split('\n') if PKG in l and (' E ' in l or 'FATAL' in l)]
am = [l for l in adb('logcat', '-d').split('\n') if PKG in l and ('ActivityManager' in l or 'ActivityTaskManager' in l) and any(w in l for w in ('Killing', 'died', 'Force', 'finish', 'START'))]
log('activity log:', '\n'.join(am[-25:]) or 'none')
log('app errors:', '\n'.join(errs[:40]) or 'none')
(OUT / 'report.txt').write_text('\n'.join(REPORT))
