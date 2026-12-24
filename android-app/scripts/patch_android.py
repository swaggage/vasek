"""Turns the blank Capacitor Android project (made by `npx cap add android`) into the Vasek app.
Runs on GitHub's build computers, after `cap add` and `cap sync`, before Gradle builds the APK."""
import os, pathlib, re, shutil, sys
here = pathlib.Path(__file__).resolve().parent.parent  # android-app/
app = here / 'android' / 'app'
main = app / 'src' / 'main'
assert main.exists(), 'run `npx cap add android` first'

# 1. Java code
pkg = main / 'java' / 'com' / 'vasek' / 'app'
pkg.mkdir(parents=True, exist_ok=True)
for f in (here / 'native').glob('*.java'):
    shutil.copy(f, pkg / f.name)

# 2. Manifest, pictures, sound, colours, styles
shutil.copy(here / 'AndroidManifest.xml', main / 'AndroidManifest.xml')
for f in (here / 'res').rglob('*'):
    if f.is_file():
        dst = main / 'res' / f.relative_to(here / 'res')
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(f, dst)
for old in ['drawable-v24/ic_launcher_foreground.xml']:  # template's placeholder art
    p = main / 'res' / old
    if p.exists(): p.unlink()

# 3. build.gradle: version number, signing, no lint stop on release
g = app / 'build.gradle'
s = g.read_text()
s = re.sub(r'namespace = "[^"]+"', 'namespace = "com.vasek.app"', s, count=1)
s = re.sub(r'applicationId "[^"]+"', 'applicationId "com.vasek.app"', s, count=1)
s = re.sub(r'versionCode \d+', 'versionCode ((System.getenv("VASEK_BUILD") ?: "1") as Integer)', s, count=1)
s = re.sub(r'versionName "[^"]*"', 'versionName "1." + (System.getenv("VASEK_BUILD") ?: "0")', s, count=1)
sign = '''
    signingConfigs {
        release {
            storeFile file(System.getenv("VASEK_KEYSTORE") ?: "missing.p12")
            storePassword System.getenv("VASEK_KS_PASS") ?: ""
            keyAlias "vasek"
            keyPassword System.getenv("VASEK_KS_PASS") ?: ""
            storeType "pkcs12"
        }
    }
    lint {
        checkReleaseBuilds false
        abortOnError false
    }
    buildTypes {'''
assert s.count('    buildTypes {') == 1, 'buildTypes block not found'
s = s.replace('    buildTypes {', sign, 1)
s = re.sub(r'(release \{\s*\n\s*minifyEnabled false)', r'\1\n            signingConfig signingConfigs.release', s, count=1)
assert 'signingConfig signingConfigs.release' in s, 'release block not found'
# Google's code scanner, for food barcodes (free; the scanner itself lives in Google Play services, so the app hardly grows)
assert s.count('\ndependencies {\n') == 1, 'dependencies block not found'
s = s.replace('\ndependencies {\n', '''
dependencies {
    implementation 'com.google.android.gms:play-services-code-scanner:16.1.0'
    implementation 'com.google.android.gms:play-services-base:18.11.1'
''', 1)
g.write_text(s)
print('Patched', g)

# 4. checks
for need in ['AlarmService.java', 'RingActivity.java', 'VasekAlarmPlugin.java', 'MainActivity.java']:
    assert (pkg / need).exists(), need
assert (main / 'assets' / 'public' / 'ring.html').exists(), 'ring.html missing: run cap sync first'
assert (main / 'res' / 'raw' / 'vasek_chime.wav').exists()
print('Vasek Android project ready')
