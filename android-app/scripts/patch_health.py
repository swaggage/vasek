"""Adds the step counter (Health Connect) to the Android project. NOT part of any build yet: nothing calls this file.
When boss asks for a build with steps in it, run it straight after patch_android.py (see android-app/health/README.md).
It stops without changing anything if the project's versions are too old for connect-client 1.1.0."""
import pathlib, re, shutil
here = pathlib.Path(__file__).resolve().parent.parent
root = here / 'android'; main = root / 'app' / 'src' / 'main'; pkg = main / 'java' / 'com' / 'vasek' / 'app'

# 1. Check every version first
v = (root / 'variables.gradle').read_text(); top = (root / 'build.gradle').read_text(); g = (root / 'app' / 'build.gradle').read_text()
num = lambda k: int(re.search(k + r'\s*=\s*(\d+)', v).group(1))
agp = tuple(int(x) for x in re.search(r'com\.android\.tools\.build:gradle:(\d+)\.(\d+)\.(\d+)', top).groups())
assert num('compileSdkVersion') >= 36, 'connect-client 1.1.0 needs compileSdk 36, this project has %d' % num('compileSdkVersion')
assert agp >= (8, 9, 1), 'connect-client 1.1.0 needs Android Gradle plugin 8.9.1 or newer, this project has %d.%d.%d' % agp
m = (main / 'AndroidManifest.xml').read_text(); act = (pkg / 'MainActivity.java').read_text()
assert 'StepsPlugin' not in act, 'already added'
for text, find in ((g, '\ndependencies {\n'), (m, '    <queries>\n'), (m, '    <application\n'), (m, '    </application>'), (act, '        registerPlugin(DraftsPlugin.class);\n')): assert text.count(find) == 1, 'not found once: ' + find

# 2. Health Connect needs Android 8 (API 26); Dingus otherwise starts at 7
if num('minSdkVersion') < 26: (root / 'variables.gradle').write_text(re.sub(r'(minSdkVersion\s*=\s*)\d+', r'\g<1>26', v))
(root / 'app' / 'build.gradle').write_text(g.replace('\ndependencies {\n', '''
dependencies {
    implementation 'androidx.health.connect:connect-client:1.1.0'
    implementation 'androidx.work:work-runtime:2.10.5'
''', 1))

# 3. Permissions, and the page that says what happens to your steps (Android 14 asks for the alias, older ones for the action)
m = m.replace('    <application\n', '''    <!-- steps: read only, and only the daily count -->
    <uses-permission android:name="android.permission.health.READ_STEPS" />
    <uses-permission android:name="android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND" />

    <application
''', 1).replace('    <queries>\n', '    <queries>\n        <package android:name="com.google.android.apps.healthdata" />\n', 1).replace('    </application>', '''        <activity android:name=".StepsPrivacyActivity" android:exported="true" android:label="@string/steps_privacy_title" android:theme="@style/AppTheme.NoActionBar">
            <intent-filter><action android:name="androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE" /></intent-filter>
        </activity>
        <activity-alias android:name="ViewPermissionUsageActivity" android:exported="true" android:targetActivity=".StepsPrivacyActivity"
            android:permission="android.permission.START_VIEW_PERMISSION_USAGE">
            <intent-filter>
                <action android:name="android.intent.action.VIEW_PERMISSION_USAGE" />
                <category android:name="android.intent.category.HEALTH_PERMISSIONS" />
            </intent-filter>
        </activity-alias>
    </application>''', 1)
(main / 'AndroidManifest.xml').write_text(m)

# 4. Code and words
for f in (here / 'health' / 'native').glob('*.java'): shutil.copy(f, pkg / f.name)
for f in (here / 'health' / 'res').rglob('*.xml'):
    dst = main / 'res' / f.relative_to(here / 'health' / 'res'); dst.parent.mkdir(parents=True, exist_ok=True); shutil.copy(f, dst)
(pkg / 'MainActivity.java').write_text(act.replace('        registerPlugin(DraftsPlugin.class);\n', '        registerPlugin(DraftsPlugin.class);\n        registerPlugin(StepsPlugin.class);\n', 1))
print('Step counter added')
