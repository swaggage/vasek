"""Tests the phone app's own arithmetic (see PURE below) with plain Java: no Android, no Gradle, no phone build.
These files must stay free of Android imports. It also holds the
short-video counter to its promise (it can't read the screen, and it only hears from three apps), and checks what alarms need after a restart.
Usage: python3 android-app/test/run.py (needs Java 17 or newer)"""
import pathlib, re, subprocess, sys, tempfile
here = pathlib.Path(__file__).resolve().parent
PURE = ['FocusUse', 'ShortScroll', 'SpotifyNow', 'PayText', 'AlarmPlan', 'Sealed']
files = [here.parent / 'native' / (n + '.java') for n in PURE] + sorted(here.glob('*.java'))
app = here.parent
code = lambda n: re.sub(r'/\*.*?\*/|//[^\n]*', '', (app / 'native' / (n + '.java')).read_text(), flags=re.S)  # without the comments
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
    ('what an alarm needs is stored where it can be read then', all('"%s"' % k in early for k in ('alarms', 'due', 'snoozed', 'check', 'events'))),
    ('the names of your tasks are not', 'remind' not in early and 'rshown' not in early and 'rsnooze' not in early),
]
for title, L in (('What the short-video counter may see', checks), ('Alarms after a restart', restart)):
    print(title)
    for name, good in L: print(('  ok   ' if good else '  FAIL ') + name)
if not all(good for _, good in checks + restart): sys.exit(1)
with tempfile.TemporaryDirectory() as out:
    if subprocess.run(['javac', '-Xlint:all', '--release', '17', '-d', out, *map(str, files)]).returncode: sys.exit(1)
    sys.exit(subprocess.run(['java', '-cp', out, 'com.vasek.app.RunTests']).returncode)
