"""Temporary: opens an already built Dingus on the emulator several times and says when and why Android closes it."""
import json, re, subprocess, sys, time, urllib.request
import websocket
PKG = 'com.vasek.app'; apk, alarm = sys.argv[1], sys.argv[2] == 'alarm'
def adb(*a):
    try: return subprocess.run(['adb', *a], capture_output=True, text=True, timeout=120, errors='replace').stdout
    except subprocess.TimeoutExpired: return ''
pid = lambda: adb('shell', 'pidof', PKG).strip()
T0 = time.time(); say = lambda *a: print(f'[{time.time() - T0:6.1f}]', *a, flush=True)
def ev(where, expr):
    p = pid().split(' ')[0]; adb('forward', '--remove-all'); adb('forward', 'tcp:9222', 'localabstract:webview_devtools_remote_' + p)
    for _ in range(12):
        try:
            ps = [x for x in json.load(urllib.request.urlopen('http://127.0.0.1:9222/json', timeout=5)) if where in x.get('url', '')]
            if ps: break
        except Exception: pass
        time.sleep(1)
    else: return 'no page'
    ws = websocket.create_connection(ps[0]['webSocketDebuggerUrl'], timeout=30, suppress_origin=True)
    ws.send(json.dumps({'id': 1, 'method': 'Runtime.evaluate', 'params': {'expression': expr, 'awaitPromise': True, 'returnByValue': True}}))
    try: return json.loads(ws.recv()).get('result', {}).get('result', {}).get('value')
    except Exception as e: return type(e).__name__
say(adb('install', '-r', apk).strip().replace('\n', ' ')); adb('shell', 'pm', 'grant', PKG, 'android.permission.POST_NOTIFICATIONS'); adb('logcat', '-G', '16M')
adb('shell', 'settings', 'put', 'system', 'screen_off_timeout', '1800000')
for i in range(40):
    if 'VALIDATED' in ''.join(l for l in adb('shell', 'dumpsys', 'connectivity').split('\n') if 'NetworkAgentInfo{' in l): break
    time.sleep(3)
say('memory', adb('shell', 'head', '-3', '/proc/meminfo').replace('\n', ' ')); say('webview', re.findall(r'Current WebView package[^\n]*', adb('shell', 'dumpsys', 'webviewupdate')))
for n in range(4):
    say('--- open', n + 1); adb('shell', 'am', 'force-stop', PKG); adb('logcat', '-c'); adb('shell', 'am', 'start', '-W', '-n', PKG + '/.MainActivity'); p = pid(); start = time.time(); rung = False
    while time.time() - start < 130:
        if alarm and not rung and time.time() - start > 28:
            rung = True; say('test alarm', ev('github.io', "Capacitor.nativePromise('VasekAlarm','testRing',{inSeconds:6, alarm:{label:'t', task:'none', snz:5, snzMax:2, ramp:true, vib:true}}).then(() => 'set')")); time.sleep(10)
            say('stop', ev('ring.html', "document.getElementById('stop').click(), 'tapped'"))
        q = pid()
        if q != p:
            say(f'CLOSED {time.time() - start:.0f} s after opening: {p} -> {q or "none"}'); time.sleep(2)
            L = adb('logcat', '-d', '-b', 'main,system,crash,events').split('\n'); K = [l for l in L if re.search(r'FATAL|DEBUG  :|am_kill|am_crash|am_proc_died|am_wtf|lowmemory|lmkd|Killing|killed|has died|Render process|crashed|AndroidRuntime|WebViewFactory|installPackage|Force stopping|ForegroundService|WM-|ANR in', l)]
            print('\n'.join(x[:300] for x in K[-70:])); print('LAST LINES'); print('\n'.join(x[:220] for x in L if p and f' {p.split()[0]} ' in x)[-6000:]); break
        time.sleep(2)
    else: say('still open after 130 s')
    print(adb('shell', 'dumpsys', 'activity', 'exit-info', PKG)[:3500])
