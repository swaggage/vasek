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
    (OUT / 'report.txt').write_text('\n'.join(REPORT))  # as it goes, so a run that is cut off still leaves its report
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
for i in range(40):  # a phone that has just started has no internet yet, and Dingus needs it the first time it opens
    if 'VALIDATED' in ''.join(l for l in adb('shell', 'dumpsys', 'connectivity').split('\n') if 'NetworkAgentInfo{' in l): break
    time.sleep(3)
log('internet on the test phone after about', i * 3, 's')
log(adb('shell', 'am', 'start', '-W', '-n', PKG + '/.MainActivity').strip().replace('\n', ' | '))
time.sleep(25)
for i in range(8):
    if not any('offline.html' in p.get('url', '') for p in pages()): break
    log('Dingus says "No connection": pressing Try again'); ev('offline.html', "(document.querySelector('button').click(), 'pressed')"); time.sleep(15)
else:
    log('STOPPED: the test phone never got online, so nothing was tested'); shot('1_open.png'); sys.exit(0)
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
cap = ev('github.io', "Capacitor.nativePromise('VasekAlarm','getCaptures').then(r => JSON.stringify(r.items))"); log('captured:', cap)
adb('shell', 'cmd', 'statusbar', 'expand-notifications'); time.sleep(2); shot('7_card_payment.png'); adb('shell', 'cmd', 'statusbar', 'collapse')
adb('root'); time.sleep(4); adb('wait-for-device')
prefs = adb('shell', 'cat', f'/data/data/{PKG}/shared_prefs/vasek_bank.xml')
log('saved encrypted (no shop or amount readable):', bool(prefs) and 'Tesco' not in prefs and '450' not in prefs.split('e_caps')[0] and 'e_caps' in prefs)
cid = (re.findall(r'"id":"(\w+)"', str(cap)) or ['x'])[0]
log(adb('shell', 'am', 'broadcast', '-n', PKG + '/.AlarmReceiver', '-a', PKG + '.BLOG', '-d', 'vasek-alarm://blog/' + cid).strip().replace('\n', ' | ')); time.sleep(2)
log('after "Log it": waiting for Dingus:', ev('github.io', "Capacitor.nativePromise('VasekAlarm','getBankLog').then(r => JSON.stringify(r.items))"), '| still asking about:', ev('github.io', "Capacitor.nativePromise('VasekAlarm','getCaptures').then(r => JSON.stringify(r.items))"))
log(ev('github.io', "Capacitor.nativePromise('VasekAlarm','setBank',{on:false}).then(() => 'card payments off')"))
prefs = adb('shell', 'cat', f'/data/data/{PKG}/shared_prefs/vasek_bank.xml'); log('switched off: everything it caught is deleted:', 'e_caps' not in prefs and 'e_log' not in prefs)
aw = adb('shell', 'dumpsys', 'appwidget'); log('widgets registered:', 'VasekWidget' in aw, '| Day Arc widget:', 'ArcWidget' in aw)

def check_stop():
    section('how alarms stop: hold and swipe; a snoozed alarm changed to tap')
    adb('shell', 'am', 'start', '-n', PKG + '/.MainActivity'); time.sleep(3)
    for how in ('hold', 'swipe'):
        log(ev('github.io', "Capacitor.nativePromise('VasekAlarm','testRing',{inSeconds:5, alarm:{label:'Stop by %s', stop:'%s', task:'none', snz:5, snzMax:2, ramp:false, vib:false}}).then(() => 'scheduled')" % (how, how)))
        ok, t = ring_on_top(24); time.sleep(2); shot('17_ring_' + how + '.png')
        w, h = map(int, re.findall(r'(\d+)x(\d+)', adb('shell', 'wm', 'size'))[-1])
        box = json.loads(ev('ring.html', "JSON.stringify((r => ({x: r.x, y: r.y, w: r.width, h: r.height, s: devicePixelRatio, top: screen.height - innerHeight}))(document.querySelector('%s').getBoundingClientRect()))" % ('#stop' if how == 'hold' else '#knob')))
        x, y = int((box['x'] + box['w'] / 2) * box['s']), int((box['y'] + box['h'] / 2) * box['s'])
        off = int(ev('ring.html', "Math.round((window.screenY || 0) * devicePixelRatio)") or 0); y += off
        adb('shell', 'input', 'tap', str(x), str(y)); time.sleep(1.5); log(how + ': still ringing after a tap:', alarm_running())
        if how == 'hold': adb('shell', 'input', 'swipe', str(x), str(y), str(x + 2), str(y), '2200')
        else: adb('shell', 'input', 'swipe', str(x), str(y), str(w - 20), str(y), '500')
        time.sleep(4); log(how + ': stopped after the full ' + how + ':', not alarm_running(), '| on screen:', top())
        adb('shell', 'am', 'start', '-n', PKG + '/.MainActivity'); time.sleep(3)
try: check_stop()
except Exception as e: log("  this part of the test stopped early:", repr(e)[:300])

def check_rest():
    section('gym rest alert with the screen off; files in Downloads')
    log(ev('github.io', "Capacitor.nativePromise('VasekAlarm','restAlert',{at: Date.now() + 20000, title:'Rest over', text:'Bench press, set 2 of 3'}).then(() => 'rest set')")); t0 = time.time()
    adb('shell', 'input', 'keyevent', 'KEYCODE_SLEEP'); seen = 0
    while time.time() - t0 < 45 and not seen:
        if 'Bench press, set 2 of 3' in adb('shell', 'dumpsys', 'notification', '--noredact'): seen = time.time() - t0
        else: time.sleep(0.4)
    log('rest alert came after about', round(seen, 1), 's (want 20 to 22)')
    adb('shell', 'input', 'keyevent', 'KEYCODE_WAKEUP'); time.sleep(1); shot('18_rest.png'); adb('shell', 'wm', 'dismiss-keyguard')
    adb('shell', 'am', 'start', '-n', PKG + '/.MainActivity'); time.sleep(3)
    log('saved to Downloads:', ev('github.io', "Capacitor.nativePromise('VasekAlarm','saveFile',{name:'dingus-check.json', text:'{\"ok\":1}'}).then(() => 'saved', e => 'failed: ' + e.message)"), '|', adb('shell', 'cat', '/sdcard/Download/dingus-check.json').strip())
try: check_rest()
except Exception as e: log("  this part of the test stopped early:", repr(e)[:300])

section('icon, shortcuts, Quick Settings tile, haptics, live focus timer')
sc = adb('shell', 'dumpsys', 'shortcut', PKG)
log('app shortcuts:', sorted(set(re.findall(r'id=pick_(\w+)', sc))))
log('tile service known:', 'AddTile' in adb('shell', 'dumpsys', 'package', PKG))
log('icon:', re.findall(r'(?:icon|roundIcon)=[^ \n]+', adb('shell', 'dumpsys', 'package', PKG))[:2])
log(ev('github.io', "Capacitor.nativePromise('VasekAlarm','haptic',{kind:'celebrate'}).then(() => 'haptic ok')"))
log('ring mode:', ev('github.io', "Capacitor.nativePromise('VasekAlarm','ringer').then(r => r.mode)"))
log(ev('github.io', "Capacitor.nativePromise('VasekAlarm','setWidget',{json: JSON.stringify({d: new Date().toISOString().slice(0, 10), day: 'Smoke test', left: 1, done: 0, rows: [], arc: {W: 450, LO: 1410, e: Array.from({length: 49}, (_, i) => 0.3 + 0.4 * Math.sin(i / 6)), P: [[450, 1410, 'Morning peak', 'Your sharpest hours.']], preN: 'Before your day', preT: 'x', lateN: 'Past lights out', lateT: 'y', until: 'until', marks: [600, 780]}})}).then(() => 'arc widget data sent')"))
log(ev('github.io', "Capacitor.nativePromise('VasekAlarm','keepAwake',{on:true, title:'Focus · Smoke test', text:'Break at 10:25', end: Date.now() + 25 * 60000, promote: true, url: 'vasek://focus'}).then(() => 'focus timer on')"))
time.sleep(4)
notes = adb('shell', 'dumpsys', 'notification', '--noredact')
at = notes.find('Focus · Smoke test'); blk = notes[max(0, at - 2500): at + 1500] if 'Focus · Smoke test' in notes else ''
log('focus notification shown:', bool(blk), '| counts down:', 'android.chronometerCountDown=Boolean (true)' in blk, '| asks for status-bar chip:', 'requestPromotedOngoing' in blk)
adb('shell', 'cmd', 'statusbar', 'expand-notifications'); time.sleep(2); shot('8_focus_timer.png'); adb('shell', 'cmd', 'statusbar', 'collapse')
log(ev('github.io', "Capacitor.nativePromise('VasekAlarm','keepAwake',{on:false}).then(() => 'focus timer off')"))
adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', 'vasek://newalarm', '-n', PKG + '/.MainActivity'); time.sleep(5)
log('shortcut "New alarm" opens:', ev('github.io', "typeof closeSheet !== 'function' ? 'not checked: the test phone is not signed in' : String(!document.querySelector('#scrim').hidden ? (document.querySelector('#shTitle') || {}).textContent : 'no sheet')"))
shot('9_new_alarm_link.png')
log(ev('github.io', "typeof closeSheet === 'function' ? (closeSheet(), 'closed') : 'skipped'"))

section('the planner itself (a stand-in account, since the test phone is not signed in): Back button, reminder buttons')
MOCK = (pathlib.Path(__file__).resolve().parents[2] / 'source' / 'test' / 'mock.js')
mock_src = MOCK.read_text() if MOCK.exists() else ''
log('stand-in account:', 'found' if mock_src else 'missing ' + str(MOCK))
boot_js = """(async () => {
  if (typeof closeSheet === 'function') return 'planner already running';
  const n = new Date(), td = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0');
  window.__VASEK_START = 'home'; window.__TD = td;
  window.__SEED = { 'data/users/u123/planner': { schema: 1, settings: { habitsPrompted: td, remindLead: 0, sleep: { wake: '07:30', need: 480 } } },
    'data/users/u123/planner/tasks/t1': { title: 'Smoke task', notes: '', date: td, week: null, start: '23:59', duration: 30, repeat: null, priority: 'medium', subtasks: [], done: false, doneAt: null, doneDates: {}, overrides: {}, createdAt: 1, updatedAt: 1 } };
  (0, eval)(%s);
  const s = document.createElement('script'); s.src = 'app.js?v=smoke' + Date.now();
  await new Promise(r => { s.onload = r; s.onerror = r; document.body.appendChild(s); });
  await new Promise(r => setTimeout(r, 7000));
  return 'planner: ' + typeof closeSheet + ', view ' + (window.__vasekT ? __vasekT.S.view : '?');
})()""" % json.dumps(mock_src)
log(ev('github.io', boot_js))
time.sleep(3); shot('10_planner.png')
log('fonts:', ev('github.io', "document.fonts.ready.then(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family).filter((v, i, a) => a.indexOf(v) === i).join(', ') + ' | title in ' + getComputedStyle(document.querySelector('.ttl h1') || document.body).fontFamily.split(',')[0])"))
state = "__vasekT.S.view + (__vasekT.S.life ? '/' + __vasekT.S.life : '')"
log(ev('github.io', "window.__mark = 1; tabGo('home'); lifeGo(null); lifeGo('money'); " + state))
adb('shell', 'input', 'keyevent', '4'); time.sleep(1.5)
log('Back from Money ->', ev('github.io', state), '| on screen:', top())
adb('shell', 'input', 'keyevent', '4'); time.sleep(1.5)
log('Back from Life ->', ev('github.io', state), '| on screen:', top())
adb('shell', 'input', 'keyevent', '4'); time.sleep(1.2)
shot('11_back_toast.png')
log('first Back on Home keeps Dingus open:', 'com.vasek.app' in top(), '|', ev('github.io', "document.querySelector('#toastMsg') ? document.querySelector('#toastMsg').textContent : ''"))
adb('shell', 'input', 'keyevent', '4'); time.sleep(2)
log('second Back leaves:', 'com.vasek.app' not in top(), '|', top())
adb('shell', 'am', 'start', '-n', PKG + '/.MainActivity'); time.sleep(4)
log('opening it again carries on where you were (not restarted):', ev('github.io', "String(window.__mark === 1)"))

def ui_tap(label):
    adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml'); xml = adb('shell', 'cat', '/sdcard/ui.xml')
    m = re.search(r'text="' + re.escape(label) + r'"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', xml, re.I) or re.search(r'content-desc="' + re.escape(label) + r'"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', xml, re.I)
    if not m: return 'no "' + label + '" button on screen'
    x1, y1, x2, y2 = map(int, m.groups()); adb('shell', 'input', 'tap', str((x1 + x2) // 2), str((y1 + y2) // 2)); return 'tapped ' + label
rem = "Capacitor.nativePromise('VasekAlarm','setReminders',{items:[{id:'%s', at: Date.now() + 4000, title:'%s', text:'Starting now', kind:'task', %s acts:[['done','Done'],['snz:10','In 10 min'],['snz:60','In 1 hour']]}]}).then(() => 'reminder set')"
log(ev('github.io', "window.remindSync = () => {}; 'the planner leaves the reminder list alone during this test'"))
log(ev('github.io', rem % ('tsmkA', 'Smoke task', "ref:{k:'task', id:'t1', d: window.__TD},")))
adb('shell', 'input', 'keyevent', '3')  # Home screen: Dingus in the background
for _ in range(20):
    time.sleep(2); notes = adb('shell', 'dumpsys', 'notification', '--noredact')
    if 'Smoke task' in notes: break
at = notes.find('Smoke task'); blk = notes[max(0, at - 3000): at + 3000] if 'Smoke task' in notes else ''
log('reminder shown:', bool(blk), '| buttons:', re.findall(r'(Done|In 10 min|In 1 hour)', blk)[:3] or ('actions' in blk))
adb('shell', 'cmd', 'statusbar', 'expand-notifications'); time.sleep(2); shot('12_reminder_buttons.png')
log(ui_tap('Done')); time.sleep(4)
adb('shell', 'cmd', 'statusbar', 'collapse')
log('reminder gone after Done:', 'Smoke task' not in adb('shell', 'dumpsys', 'notification', '--noredact'))
log('task ticked off with Dingus in the background:', ev('github.io', "String(!!(__vasekT.S.tasks.get('t1') || {}).done)"), '| events left:', ev('github.io', "Capacitor.nativePromise('VasekAlarm','getEvents').then(r => JSON.stringify(r.events.filter(e => e.type === 'rdone')))"))
log(ev('github.io', rem % ('tsmkB', 'Smoke snooze', '')))
for _ in range(20):
    time.sleep(2)
    if 'Smoke snooze' in adb('shell', 'dumpsys', 'notification', '--noredact'): break
adb('shell', 'cmd', 'statusbar', 'expand-notifications'); time.sleep(2)
log(ui_tap('In 10 min')); time.sleep(3); adb('shell', 'cmd', 'statusbar', 'collapse')
al = adb('shell', 'dumpsys', 'alarm')
whens = [int(x) for x in re.findall(r'origWhen (\d+)[^\n]*\n[^\n]*com\.vasek\.app\.REMIND', al)]
now_ms = int((adb('shell', 'date', '+%s').strip() or '0')) * 1000
log('snoozed: gone now:', 'Smoke snooze' not in adb('shell', 'dumpsys', 'notification', '--noredact'), '| comes back in about', [round((w - now_ms) / 60000, 1) for w in whens][:3], 'min')

section('the alarm screen closes when the alarm is snoozed from its notification (it keeps the screen on)')
adb('shell', 'am', 'start', '-n', PKG + '/.MainActivity'); time.sleep(3)
log(ev('github.io', "Capacitor.nativePromise('VasekAlarm','testRing',{inSeconds:6, alarm:{label:'Snooze check', task:'none', snz:5, snzMax:2, ramp:false, vib:false}}).then(() => 'scheduled')"))
ok, t = ring_on_top(24); log('alarm screen opened:', ok)
adb('root'); time.sleep(4); adb('wait-for-device')  # so the test can press the notification's Snooze button directly
log(adb('shell', 'am', 'broadcast', '-n', PKG + '/.AlarmReceiver', '-a', PKG + '.SNOOZE').strip().replace('\n', ' | ')); time.sleep(4)
log('alarm screen closed after snoozing:', 'RingActivity' not in top(), '| ringing:', alarm_running(), '| on screen:', top())
shot('12b_snoozed.png')

section('round 13: phone time, Food, the shop, swipe to replan')
adb('shell', 'am', 'start', '-n', PKG + '/.MainActivity'); time.sleep(3)
log('phone time before access:', ev('github.io', "Capacitor.nativePromise('VasekAlarm','phoneTime').then(r => JSON.stringify(r))"))
adb('shell', 'appops', 'set', PKG, 'GET_USAGE_STATS', 'allow'); time.sleep(1)
log('usage access after allowing:', ev('github.io', "Capacitor.nativePromise('VasekAlarm','permissions').then(r => String(r.usage))"))
log('phone time:', ev('github.io', "Capacitor.nativePromise('VasekAlarm','phoneTime').then(r => JSON.stringify({allowed: r.allowed, error: r.error, today: r.today && {min: Math.round(r.today.ms / 60000), pickups: r.today.pickups, first: r.today.first ? new Date(r.today.first).toTimeString().slice(0, 5) : null, hours: (r.today.hours || []).length, apps: (r.today.apps || []).map(a => a.n + ' ' + Math.round(a.ms / 60000) + 'm' + (a.icon ? ' +icon' : ''))}, days: (r.days || []).map(d => d.d + ':' + Math.round(d.ms / 60000))}))"))
log('phone time page:', ev('github.io', "(lifeGo('phone'), new Promise(r => setTimeout(r, 2500))).then(() => document.querySelector('main').innerText.replace(/\\n+/g, ' | ').slice(0, 500))"))
time.sleep(1); shot('13_phone_time.png')
log('usage settings page opens:', ev('github.io', "Capacitor.nativePromise('VasekAlarm','openSettings',{what:'usage'}).then(() => 'asked')")); time.sleep(3)
log('on screen:', top()); shot('14_usage_settings.png')
adb('shell', 'am', 'start', '-n', PKG + '/.MainActivity'); time.sleep(3)
log('food page:', ev('github.io', "(lifeGo('food'), new Promise(r => setTimeout(r, 1500))).then(() => document.querySelector('main').innerText.replace(/\\n+/g, ' | ').slice(0, 300))"))
log('add a banana and a glass of water:', ev('github.io', "(foodAdd('b'), S_ = __vasekT.S, S_.fadd.q = 'banana', document.querySelector('#fa-q').value = 'banana', document.querySelector('#fa-q').dispatchEvent(new Event('input', {bubbles: true})), new Promise(r => setTimeout(r, 400))).then(() => { document.querySelector('#fa-res .fa-q').click(); document.querySelector('[data-act=fw-plus]').click(); return new Promise(r => setTimeout(r, 800)); }).then(() => JSON.stringify(__vasekT.S.fdays))"))
time.sleep(1); shot('15_food.png')
for name, url in [('search service, UK only', 'https://search.openfoodfacts.org/search?q=greek%20yogurt%20countries_tags%3A%22en%3Aunited-kingdom%22&page_size=5&langs=en&fields=product_name,brands,nutriments'), ('search service', 'https://search.openfoodfacts.org/search?q=greek%20yogurt&page_size=5&langs=en&fields=product_name,brands,nutriments'), ('older search', 'https://world.openfoodfacts.org/cgi/search.pl?search_terms=greek%20yogurt&search_simple=1&action=process&json=1&page_size=5&fields=product_name,brands,nutriments'), ('barcode', 'https://world.openfoodfacts.org/api/v2/product/5000159484695.json?fields=product_name,brands,nutriments')]:
    log('Open Food Facts ' + name + ':', ev('github.io', "Capacitor.nativePromise('VasekAlarm','fetchText',{url:%s, ua:'Dingus/1.0 (personal planner app)'}).then(r => { if (!r.text) return 'status ' + r.status; const d = JSON.parse(r.text), L = d.hits || d.products || (d.product ? [d.product] : []); return 'status ' + r.status + ', ' + L.length + ' found, first: ' + ((L[0] || {}).product_name) + ' ' + JSON.stringify(((L[0] || {}).nutriments || {})['energy-kcal_100g']); }).catch(e => 'failed: ' + e)" % json.dumps(url)))
log('Food online search in the app:', ev('github.io', "(foodAdd('s'), __vasekT.S.fadd.q = 'greek yogurt', foodAct('fa-web'), new Promise(r => setTimeout(r, 9000))).then(() => document.querySelector('#fa-res').innerText.replace(/\\n+/g, ' | ').slice(0, 300))"))
time.sleep(1); shot('16_food_online.png')
log(ev('github.io', "closeSheet(), 'closed'"))
# the barcode scanner: it opens (the emulator has no camera, so nothing can be read), Back returns to Food, and real UK products are found
def check_scan():
    log('scan button on the Food page:', ev('github.io', "(lifeGo('food'), new Promise(r => setTimeout(r, 1200))).then(() => (document.querySelector('.sc-pg') || {}).innerText || 'no button')"))
    adb('logcat', '-c'); ev('github.io', "(foodAct('sc-go'), 'started')")
    t0 = time.time()
    while True:  # the first time, Google downloads its scanner
        time.sleep(5); t = top(); st = '' if PKG not in t else str(ev('github.io', "JSON.stringify((__vasekT.S.fadd || {}).sc || null)"))
        if PKG not in t: break
        if 'fail' in st:
            log('  after', round(time.time() - t0), 's:', st)
            if time.time() - t0 > 240: break
            time.sleep(20); ev('github.io', "(foodAct('sc-go'), 'again')")
        elif time.time() - t0 > 330: break
    log('scanner after', round(time.time() - t0), 's, on screen:', t, st); shot('27_scanner.png')
    log('  Google Play services here:', ' '.join(re.findall(r'versionName=\S+', adb('shell', 'dumpsys', 'package', 'com.google.android.gms'))[:1]))
    log('  what Google logged:', '\n'.join([l for l in adb('logcat', '-d').split('\n') if re.search(r'moduleinstall|ModuleInstall|barcode_ui|CodeScanner|code_scanner|mlkit', l, re.I)][:25])[:3500] or 'nothing')
    if PKG not in t: adb('shell', 'input', 'keyevent', '4'); time.sleep(3); log('after Back:', top())
    log('Dingus says:', ev('github.io', "JSON.stringify((__vasekT.S.fadd || {}).sc || null) + ' | ' + document.querySelector('#sheet').innerText.replace(/\\n+/g, ' | ').slice(0, 260)")); shot('28_after_scan.png')
    log('camera permission asked for by Dingus:', 'android.permission.CAMERA' in adb('shell', 'dumpsys', 'package', PKG))
    found = 0; codes = ['5000157024855', '5010029013023', '5000157078773', '5000168002422', '5000328514376', '5000169061671', '5000157072900', '5010029207880', '20844752', '5449000000996']
    for c in codes:
        r = str(ev('github.io', "(foodAdd('l'), __vasekT.S.fadd.q = '%s', foodAct('fa-web'), new Promise(r => { let n = 0; const t = setInterval(() => { const A = __vasekT.S.fadd; if (A.pick || (A.sc && !A.sc.busy) || ++n > 80) { clearInterval(t); r(); } }, 500); })).then(() => { const A = __vasekT.S.fadd; return A.pick ? 'FOUND ' + A.pick.n + ', ' + A.pick.kcal + ' kcal per 100 ' + (A.pick.ml ? 'ml' : 'g') + ', serving ' + A.pick.sv + ', pack ' + (A.pick.pk || '?') : 'not found: ' + JSON.stringify(A.sc); })" % c)); found += r.startswith('FOUND'); log('  ' + c + ':', r)
        if c == codes[0]: time.sleep(1); shot('29_product.png')
        time.sleep(5)  # Open Food Facts allows 15 a minute
    log('real products found:', found, 'of', len(codes)); log(ev('github.io', "(closeSheet(), 'closed')"))
try: check_scan()
except Exception as e: log('  this part of the test stopped early:', repr(e)[:300])
log('shop:', ev('github.io', "(lifeGo('pet'), new Promise(r => setTimeout(r, 1200))).then(() => (document.querySelector('.card.shop') || {innerText: 'no shop'}).innerText.replace(/\\n+/g, ' | ').slice(0, 300))"))
log('swipe to replan offered on Home rows:', ev('github.io', "(tabGo('home'), new Promise(r => setTimeout(r, 1200))).then(() => [...document.querySelectorAll('main .row[data-id]')].map(r => r.innerText.split('\\n')[0] + ': ' + swOpts(r).map(o => o[1]).join(' / ')).join(' | ') || 'no task rows')"))

def green(name, dim=1): # is the big green balance on this picture?
    from PIL import Image
    im = Image.open(OUT / name).convert('RGB').resize((270, 600)); r, g, b = [round(c * dim) for c in (80, 227, 162)]
    return sum(abs(p[0] - r) < 30 and abs(p[1] - g) < 30 and abs(p[2] - b) < 30 for p in im.getdata()) > 1000
def check_lock():
    section('Money: encrypted on this phone, opened with the phone\'s own lock, blank in recent apps')
    adb('shell', 'am', 'start', '-n', PKG + '/.MainActivity'); time.sleep(3)
    ask = "Capacitor.nativePromise('VasekAlarm','unlock',{title:'Open Money', text:'Smoke test'}).then(r => JSON.stringify(r))"
    log('no screen lock on the phone:', ev('github.io', ask))
    log(adb('shell', 'locksettings', 'set-pin', '2468').strip())
    fire = lambda: ev('github.io', "(window.__un = 'waiting', " + ask + ".then(r => { window.__un = r; }), 'asked')")
    log(fire()); time.sleep(4); shot('19_unlock.png'); log('while it asks:', ev('github.io', 'window.__un'))
    adb('shell', 'input', 'text', '2468'); time.sleep(1); adb('shell', 'input', 'keyevent', '66'); time.sleep(3); log('after the PIN:', ev('github.io', 'window.__un'), '| on screen:', top())
    log(fire()); time.sleep(4); adb('shell', 'input', 'keyevent', '4'); time.sleep(1); adb('shell', 'input', 'keyevent', '4'); time.sleep(3); log('after Back instead:', ev('github.io', 'window.__un'))
    adb('shell', 'am', 'start', '-n', PKG + '/.MainActivity'); time.sleep(3)
    log('set up by tapping, in the phone app:', ev('github.io', """(async () => { try {
      const q = s => document.querySelector(s), until = async s => { for (let i = 0; i < 100; i++) { const e = q(s); if (e) return e; await new Promise(r => setTimeout(r, 100)); } throw new Error('no ' + s); }, saved = () => JSON.stringify(window.__data.get('data/users/u123/money') || {});
      saveMoney({ bal: { p: 84217, d: window.__TD, at: Date.now() - 1000 } }); lifeGo('money'); (await until('.lkc [data-act=lk-open]')).click(); (await until('[data-act=lk-make]')).click();
      const code = (await until('.lkcode')).innerText.replace(/\\s+/g, ''); q('[data-act=lk-saved]').click(); (await until('[data-act=lk-type]')).click();
      const box = await until('#lk-in'); box.value = code; box.dispatchEvent(new Event('input', { bubbles: true })); const before = saved().includes('84217'), t0 = performance.now(); q('[data-act=lk-go]').click();
      while (saved().includes('84217') && performance.now() - t0 < 20000) await new Promise(r => setTimeout(r, 50));
      const t = Math.round(performance.now() - t0); await new Promise(r => setTimeout(r, 1500));
      return 'readable before: ' + before + ', readable after: ' + saved().includes('84217') + ', took ' + t + ' ms, still shown: ' + /842/.test(q('main').innerText) + ', says: ' + q('#toastMsg').textContent; } catch (e) { return 'failed: ' + e.message; } })()"""))
    shot('20_money.png'); log(ev('github.io', "(mlSet('n'), render(), 'fingerprint lock on')")); time.sleep(1)
    adb('shell', 'input', 'keyevent', '187'); time.sleep(3); shot('21_recents.png'); adb('shell', 'am', 'start', '-n', PKG + '/.MainActivity'); time.sleep(3)
    log('locked:', ev('github.io', "(render(), new Promise(r => setTimeout(r, 600))).then(() => document.querySelector('main').innerText.replace(/\\n+/g, ' | ').slice(0, 200))")); time.sleep(1); shot('22_locked.png')
    log(ev('github.io', "(document.querySelector('[data-act=lk-unlock]').click(), 'tapped Open Money')")); time.sleep(4); adb('shell', 'input', 'text', '2468'); time.sleep(1); adb('shell', 'input', 'keyevent', '66'); time.sleep(3)
    ev('github.io', "(applyLook('today'), render(), 'the look before, whose green balance the pictures are checked for')"); time.sleep(2)
    log('opened with the PIN:', ev('github.io', "/842/.test(document.querySelector('main').innerText)")); shot('23_opened.png')
    # With Money open, recent apps must show a cover instead of the amounts; a list of choices inside Dingus must not
    adb('shell', 'input', 'keyevent', '187'); time.sleep(3); shot('24_recents_open.png'); log('amounts hidden in recent apps while Money is open:', not green('24_recents_open.png'), '(the check sees them on the page:', str(green('23_opened.png')) + ')')
    adb('shell', 'am', 'start', '-n', PKG + '/.MainActivity'); time.sleep(3); shot('25_back.png'); log('page back afterwards:', green('25_back.png'))
    ev('github.io', "(document.body.insertAdjacentHTML('beforeend', '<select id=smk style=\"position:fixed;z-index:9999;left:10%;top:60%;width:80%;height:90px\"><option>one<option>two</select>'), 'x')")
    w, h = map(int, re.search(r'(\d+)x(\d+)', adb('shell', 'wm', 'size')).groups()); adb('shell', 'input', 'tap', str(w // 2), str(int(h * .62))); time.sleep(2); shot('26_choices.png'); log('page still there behind a list of choices:', green('26_choices.png', .4))
    adb('shell', 'input', 'keyevent', '4'); time.sleep(1); ev('github.io', "(document.getElementById('smk').remove(), 'x')")
    log(ev('github.io', "(mlSet(''), 'lock off')"), adb('shell', 'locksettings', 'clear', '--old', '2468').strip())
try: check_lock()
except Exception as e: log("  this part of the test stopped early:", repr(e)[:300]); adb('shell', 'locksettings', 'clear', '--old', '2468')

def check_cut_off():
    section('an alarm that Android cuts off starts ringing again, and Stop still ends it')
    adb('shell', 'am', 'start', '-n', PKG + '/.MainActivity'); time.sleep(4)
    log(ev('github.io', "Capacitor.nativePromise('VasekAlarm','testRing',{inSeconds:6, alarm:{label:'Cut off', task:'none', snz:5, snzMax:2, ramp:false, vib:true}}).then(() => 'scheduled')"))
    adb('shell', 'input', 'keyevent', 'KEYCODE_SLEEP'); time.sleep(14)
    log('ringing:', alarm_running()); adb('shell', 'run-as', PKG, 'kill', '-9', *adb('shell', 'pidof', PKG).split()); time.sleep(1)
    log('ended Dingus, still ringing:', alarm_running())
    for i in range(45):
        if alarm_running(): break
        time.sleep(1)
    log('rings again:', alarm_running(), 'after about', i + 1, 's'); time.sleep(4); shot('3d_again.png'); log('on screen:', top())
    log('stop:', ev('ring.html', "document.getElementById('stop').click(), 'tapped Stop'")); time.sleep(32)
    log('ringing half a minute after Stop:', alarm_running())
try: check_cut_off()
except Exception as e: log('  this part of the test stopped early:', repr(e)[:300])

section('crashes')
log('why Android closed Dingus, newest first:', ' / '.join(re.findall(r'process=com\.vasek\.app reason=[^\n]*?(?= status)|description=[^\n]*?(?= state)', adb('shell', 'dumpsys', 'activity', 'exit-info', PKG)))[:1500] or 'never')
crash = adb('logcat', '-d', '-b', 'crash')
log('crash log:', crash.strip()[:3000] or 'none')
errs = [l for l in adb('logcat', '-d').split('\n') if PKG in l and (' E ' in l or 'FATAL' in l)]
am = [l for l in adb('logcat', '-d').split('\n') if PKG in l and ('ActivityManager' in l or 'ActivityTaskManager' in l) and any(w in l for w in ('Killing', 'died', 'Force', 'finish', 'START'))]
log('activity log:', '\n'.join(am[-25:]) or 'none')
log('app errors:', '\n'.join(errs[:40]) or 'none')

section('an alarm after a restart, before anyone unlocks the phone')  # last, because it restarts the test phone
def check_restart():
    log(adb('shell', 'locksettings', 'set-pin', '2468').strip())
    log('set:', ev('github.io', """(() => { const d = new Date(Date.now() + 240000);
      return Capacitor.nativePromise('VasekAlarm','setAlarms',{alarms:[{id:'smoke2', h:d.getHours(), m:d.getMinutes(), days:[], on:true, label:'After a restart', snd:'', vib:true, ramp:false, snz:10, snzMax:3, task:'none', lvl:'normal', chk:0, skip:null}]})
        .then(r => 'next ' + new Date(r.next).toTimeString().slice(0,5) + ' now ' + new Date().toTimeString().slice(0,5)); })()"""))
    adb('reboot'); time.sleep(20); adb('wait-for-device')
    for i in range(60):
        if adb('shell', 'getprop', 'sys.boot_completed').strip() == '1': break
        time.sleep(3)
    log('still locked since the restart:', 'RUNNING_LOCKED' in adb('shell', 'dumpsys', 'user'))
    for i in range(60):
        if 'AlarmService' in adb('shell', 'dumpsys', 'activity', 'services', PKG): break
        time.sleep(5)
    log('rings while locked:', 'AlarmService' in adb('shell', 'dumpsys', 'activity', 'services', PKG)); time.sleep(3); log('on screen:', top()); shot('27_restart.png')
    log('crash log:', adb('logcat', '-d', '-b', 'crash').strip()[:1500] or 'none')
try: check_restart()
except Exception as e: log("  this part of the test stopped early:", repr(e)[:300])
