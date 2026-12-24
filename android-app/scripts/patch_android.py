"""Turns the blank Capacitor Android project (made by `npx cap add android`) into the Vasek app.
Runs on GitHub's build computers, after `cap add` and `cap sync`, before Gradle builds the APK."""
import os, pathlib, re, shutil, sys
here = pathlib.Path(__file__).resolve().parent.parent  # android-app/
app = here / 'android' / 'app'
main = app / 'src' / 'main'
assert main.exists(), 'run `npx cap add android` first'

# 0. The project must be new enough for Health Connect 1.1.0 (steps) and Kotlin 2.3.0: stop here, with the reason, rather than halfway through a build
root = here / 'android'; variables, top = root / 'variables.gradle', root / 'build.gradle'
v, t = variables.read_text(), top.read_text()
num = lambda k: int(re.search(k + r'\s*=\s*(\d+)', v).group(1))
agp = tuple(int(x) for x in re.search(r'com\.android\.tools\.build:gradle:(\d+)\.(\d+)\.(\d+)', t).groups())
assert num('compileSdkVersion') >= 36, 'connect-client 1.1.0 needs compileSdk 36, this project has %d' % num('compileSdkVersion')
assert (8, 9, 1) <= agp < (9, 0, 0), 'connect-client 1.1.0 needs Android Gradle plugin 8.9.1 or newer, and version 9 brings its own Kotlin (then drop the plugin below). This project has %d.%d.%d' % agp
if num('minSdkVersion') < 26: variables.write_text(re.sub(r'(minSdkVersion\s*=\s*)\d+', r'\g<1>26', v))  # Health Connect needs Android 8
line = "        classpath 'com.android.tools.build:gradle:%d.%d.%d'\n" % agp
assert t.count(line) == 1, 'Android Gradle plugin line not found'
top.write_text(t.replace(line, line + "        classpath 'org.jetbrains.kotlin:kotlin-gradle-plugin:2.3.0'\n", 1))

# 1. Java and Kotlin code
pkg = main / 'java' / 'com' / 'vasek' / 'app'
pkg.mkdir(parents=True, exist_ok=True)
for f in (here / 'native').iterdir():
    if f.suffix in ('.java', '.kt'): shutil.copy(f, pkg / f.name)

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
    implementation 'androidx.health.connect:connect-client:1.1.0'
    implementation 'androidx.work:work-runtime:2.10.5'
    implementation 'org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.2'
''', 1)
# Kotlin, for the step counter. The same Java version as the rest (capacitor.build.gradle), or Gradle stops
assert s.count("apply plugin: 'com.android.application'\n") == 1, 'application plugin line not found'
s = s.replace("apply plugin: 'com.android.application'\n", '''apply plugin: 'com.android.application'
apply plugin: 'org.jetbrains.kotlin.android'

kotlin {
    compilerOptions { jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_21 }
}
''', 1)
g.write_text(s)
print('Patched', g)

# 4. checks
for need in ['AlarmService.java', 'RingActivity.java', 'VasekAlarmPlugin.java', 'MainActivity.java', 'Steps.kt']:
    assert (pkg / need).exists(), need
assert (main / 'assets' / 'public' / 'ring.html').exists(), 'ring.html missing: run cap sync first'
assert (main / 'res' / 'raw' / 'vasek_chime.wav').exists()
java = root / 'app' / 'capacitor.build.gradle'
assert not java.exists() or 'VERSION_21' in java.read_text(), 'Capacitor no longer uses Java 21: change jvmTarget above to match'
print('Vasek Android project ready')
