"""Temporary: who is tied to Google's font service, for how long, and does ending that service end Dingus (as Android does)?"""
import json, re, subprocess, sys, time, urllib.request
import websocket
PKG = 'com.vasek.app'; NEW = sys.argv[1] == '27'
def adb(*a):
    try: return subprocess.run(['adb', *a], capture_output=True, text=True, timeout=90, errors='replace').stdout
    except subprocess.TimeoutExpired: return ''
sh = lambda *a: adb('shell', *a)
pid = lambda p=PKG: sh('pidof', p).strip()
T0 = time.time(); say = lambda *a: print(f'[{time.time() - T0:6.1f}]', *a, flush=True)
def ties():
    out, on = [], False
    for l in sh('dumpsys', 'activity', 'providers').split('\n'):
        if 'ContentProviderRecord{' in l: on = 'gms' in l and 'ont' in l.split('/')[-1]; name = l.strip()[-60:]
        elif on and 'vasek' in l: out.append(re.sub(r'^.*?-> ', '', l.strip()) if '->' in l else l.strip())
    return ' ; '.join(out)
def watch(secs):
    end, last = time.time() + secs, None
    while time.time() < end:
        t = ties(); k = re.sub(r'\+\S+', '', t)
        if k != last: last = k; say('  tie to the font service:', t or 'none')
        time.sleep(1.5)
def ev(expr):
    adb('forward', '--remove-all'); adb('forward', 'tcp:9222', 'localabstract:webview_devtools_remote_' + pid())
    for _ in range(20):
        try:
            ps = [x for x in json.load(urllib.request.urlopen('http://127.0.0.1:9222/json', timeout=5)) if x.get('url', '').endswith('/vasek/')]
            if ps: break
        except Exception: pass
        time.sleep(1)
    else: return 'no page'
    ws = websocket.create_connection(ps[0]['webSocketDebuggerUrl'], timeout=30, suppress_origin=True)
    ws.send(json.dumps({'id': 1, 'method': 'Runtime.evaluate', 'params': {'expression': expr, 'awaitPromise': True, 'returnByValue': True}})); return str(json.loads(ws.recv()))[:200]
def endgms():
    a, g = pid(), pid('com.google.android.gms.persistent'); say('  tie now:', ties() or 'none', '| Dingus', a, '| ringing', 'AlarmService' in sh('dumpsys', 'activity', 'services', PKG))
    sh('kill', '-9', g); time.sleep(4); b = pid(); say('  ended Google Play services', g, '->', 'DINGUS CLOSED' if a and a.split()[0] not in b.split() else 'Dingus stayed open', a, '->', b or 'none', '| ringing', 'AlarmService' in sh('dumpsys', 'activity', 'services', PKG))
    time.sleep(12); say('  16 s later: ringing', 'AlarmService' in sh('dumpsys', 'activity', 'services', PKG), pid() or 'none')
adb('root'); time.sleep(4); adb('wait-for-device'); say('root', sh('id')[:20])
say(adb('install', '-r', 'app-debug.apk').strip().replace('\n', ' ')); sh('pm', 'grant', PKG, 'android.permission.POST_NOTIFICATIONS')
for i in range(40):
    if 'VALIDATED' in ''.join(l for l in sh('dumpsys', 'connectivity').split('\n') if 'NetworkAgentInfo{' in l): break
    time.sleep(3)
main = lambda: sh('am', 'start', '-W', '-n', PKG + '/.MainActivity')
say('A first opening'); main(); watch(100); endgms()
time.sleep(20); say('B second opening'); sh('am', 'force-stop', PKG); main(); watch(45); endgms()
if NEW:
    time.sleep(20); say('C a screen with no web page'); sh('am', 'force-stop', PKG); say(sh('am', 'start', '-W', '-n', PKG + '/.StepsPrivacyActivity').replace('\n', ' ')[:200]); watch(40); endgms()
time.sleep(20); say('D alarm starts Dingus by itself, then Google Play services ends'); sh('am', 'force-stop', PKG); main(); time.sleep(15)
say(ev("Capacitor.nativePromise('VasekAlarm','testRing',{inSeconds:25, alarm:{label:'t', task:'none', snz:5, snzMax:2, ramp:true, vib:true}}).then(() => 'set')"))
sh('input', 'keyevent', 'KEYCODE_HOME'); sh('input', 'keyevent', 'KEYCODE_SLEEP'); time.sleep(2); sh('kill', '-9', *pid().split()); say('Dingus ended:', pid() or 'none')
for i in range(40):
    time.sleep(1)
    if 'AlarmService' in sh('dumpsys', 'activity', 'services', PKG): say('ringing'); break
watch(12); endgms()
print('\n'.join(l[:240] for l in adb('logcat', '-d', '-b', 'all').split('\n') if re.search(r'am_kill.*vasek|Killing.*vasek|EmojiCompat|FontsContract|FontLookup|FontsProvider', l))[-6000:])
