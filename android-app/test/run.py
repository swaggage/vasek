"""Tests the phone app's own arithmetic (see PURE below) with plain Java: no Android, no Gradle, no phone build.
These files must stay free of Android imports. It also holds the
short-video counter to its promise (it can't read the screen, and it only hears from three apps), and checks what alarms need after a restart.
Usage: python3 android-app/test/run.py (needs Java 17 or newer)"""
import pathlib, re, subprocess, sys, tempfile
here = pathlib.Path(__file__).resolve().parent
PURE = ['FocusUse', 'ShortScroll', 'SpotifyNow', 'PayText', 'AlarmPlan', 'Sealed', 'StepsCloud', 'IconPicks', 'Rough']
files = [here.parent / 'native' / (n + '.java') for n in PURE] + sorted(here.glob('*.java'))
app = here.parent
code = lambda n: re.sub(r'/\*.*?\*/|//[^\n]*', '', (app / 'native' / (n + '.java')).read_text(), flags=re.S)  # without the comments
kt = lambda n: re.sub(r'/\*.*?\*/|//[^\n]*', '', (app / 'native' / (n + '.kt')).read_text(), flags=re.S)
cfg, manifest = (app / 'res/xml/scroll_counter.xml').read_text(), (app / 'AndroidManifest.xml').read_text()
service = re.search(r'<service android:name="\.ScrollCounter".*?</service>', manifest, re.S).group(0)
attr = lambda n: re.search(r'android:%s="([^"]*)"' % n, cfg).group(1)
checks = [
    ('the arithmetic has nothing from Android in it', not any('import android' in code(n) for n in PURE)),
    ('the counter never reads text or the screen', not re.search(r'getText|getContentDescription|getBeforeText|getSource|getRootInActiveWindow|getWindows|getParcelableData|AccessibilityNodeInfo', code('ScrollCounter'))),
    ('and Android would refuse it', attr('canRetrieveWindowContent') == 'false'),
    ('it hears two kinds of signal', attr('accessibilityEventTypes') == 'typeViewScrolled|typeWindowStateChanged'),
    ('from the same apps it counts, and no others', sorted(attr('packageNames').split(',')) == sorted(re.findall(r'case "(com\.[^"]+)"', code('ShortScroll')))),
    ('it is off until switched on in Dingus', 'android:enabled="false"' in service and 'BIND_ACCESSIBILITY_SERVICE' in service),
]
part = lambda tag, name: re.search(r'<%s\s[^>]*android:name="\.%s".*?(?:/>|</%s>)' % (tag, name, tag), manifest, re.S).group(0)
early = re.search(r'EARLY = new HashSet<>\(Arrays.asList\((.*?)\)\)', code('AlarmStore'), re.S).group(1)
restart = [
    ('Android wakes Dingus after a restart, before the first unlock', 'android.intent.action.LOCKED_BOOT_COMPLETED' in part('receiver', 'AlarmReceiver')),
    ('and the alarm, its sound and its screen may run then', all('android:directBootAware="true"' in part(t, n) for t, n in (('receiver', 'AlarmReceiver'), ('service', 'AlarmService'), ('activity', 'RingActivity')))),
    ('what an alarm needs is stored where it can be read then', all('"%s"' % k in early for k in ('alarms', 'due', 'snoozed', 'check', 'events', 'ringing'))),
    ('the names of your tasks are not', 'remind' not in early and 'rshown' not in early and 'rsnooze' not in early),
]
ring = code('AlarmService')
restart += [
    ('a ringing alarm is written down before its sound starts, so Android closing Dingus can\'t silence it for good', 0 < ring.find('AlarmStore.ringing(') < ring.find('play(a);')),
    ('and crossed out when it is stopped', 'AlarmStore.rangOut(c)' in ring.split('static void stop(')[1].split('static void quiet')[0]),
]
alias = re.search(r'<activity-alias.*?</activity-alias>', manifest, re.S); alias = alias.group(0) if alias else ''
why = part('activity', 'StepsPrivacyActivity') if '.StepsPrivacyActivity"' in manifest else ''
asks = set(re.findall(r'<uses-permission[^>]*android:name="([^"]+)"', manifest))
health = [
    ('asks to read steps, and nothing else about your health', {a for a in asks if '.health.' in a} == {'android.permission.health.READ_STEPS', 'android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND'}),
    ('Android 14 and newer (16 takes the permission away without it) finds the page that says why', all(x in alias for x in ('android:exported="true"', 'android:targetActivity=".StepsPrivacyActivity"', 'android:permission="android.permission.START_VIEW_PERMISSION_USAGE"', 'android.intent.action.VIEW_PERMISSION_USAGE', 'android.intent.category.HEALTH_PERMISSIONS'))),
    ('and so does Health Connect on Android 13 and older', 'android:exported="true"' in why and 'androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE' in why),
    ('the page is there in English and Russian, and says steps can be sent while Dingus is closed', all(w in (app / f).read_text() for f, w in (('res/values/steps.xml', 'Update while Dingus is closed'), ('res/values-ru/steps.xml', 'Обновлять, когда Dingus закрыт')))),
    ('any app or phone that counted is included', 'dataOrigin' not in kt('Steps') and 'COUNT_TOTAL' in kt('Steps')),
    ('the sign-in for it is never stored where it can be read before the first unlock', 'DeviceProtected' not in code('StepsAccount') and 'Sealed.seal' in code('StepsAccount')),
]
place = [
    ('only the rough location, only while Dingus is open', {a for a in asks if 'LOCATION' in a} == {'android.permission.ACCESS_COARSE_LOCATION'}),
    ('no shortcuts left that Dingus can\'t change', 'android.app.shortcuts' not in manifest),
]
for title, L in (('What the short-video counter may see', checks), ('Alarms after a restart', restart), ('Steps from Health Connect', health), ('Weather where you are, and the icon shortcuts', place)):
    print(title)
    for name, good in L: print(('  ok   ' if good else '  FAIL ') + name)
if not all(good for _, good in checks + restart + health + place): sys.exit(1)
with tempfile.TemporaryDirectory() as out:
    if subprocess.run(['javac', '-Xlint:all', '--release', '17', '-d', out, *map(str, files)]).returncode: sys.exit(1)
    sys.exit(subprocess.run(['java', '-cp', out, 'com.vasek.app.RunTests']).returncode)
