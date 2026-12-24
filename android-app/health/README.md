# The step counter: ready, but in no build yet

Nothing here is used by `patch_android.py` or by the build on GitHub. It is kept apart because it raises the oldest Android that
Dingus runs on and brings in new libraries, and neither has been through a real Gradle build.

## What the project has, and what `connect-client` 1.1.0 needs

| | Dingus today | Needed | |
| --- | --- | --- | --- |
| Capacitor | 8.6.3 (template of `@capacitor/android`) | any | fine |
| `compileSdk` | 36 | 36 | fine |
| `targetSdk` | 36 | any | fine |
| Android Gradle plugin | 8.13.0 | 8.9.1 or newer | fine |
| Java | 21 | 17 or newer | fine |
| **`minSdk`** | **24 (Android 7)** | **26 (Android 8)** | **the one conflict** |
| Kotlin | none, all Java | a Kotlin library | `Steps.await()` waits for its answers from Java, so no Kotlin plugin is needed |

So no Gradle upgrade is needed. Raising `minSdk` only shuts out phones on Android 7; the owner's Galaxy A54 came with 13.

## What `scripts/patch_health.py` changes

Run after `patch_android.py`. It checks the versions above first and stops without touching anything if one is too old.

```diff
 variables.gradle
-    minSdkVersion = 24
+    minSdkVersion = 26
 app/build.gradle
 dependencies {
+    implementation 'androidx.health.connect:connect-client:1.1.0'
+    implementation 'androidx.work:work-runtime:2.10.5'
 AndroidManifest.xml
+    android.permission.health.READ_STEPS
+    android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND
+    <queries> com.google.android.apps.healthdata (Health Connect before Android 14)
+    StepsPrivacyActivity, with ACTION_SHOW_PERMISSIONS_RATIONALE
+    ViewPermissionUsageActivity, with VIEW_PERMISSION_USAGE and HEALTH_PERMISSIONS (Android 14 and newer)
 MainActivity.java
         registerPlugin(DraftsPlugin.class);
+        registerPlugin(StepsPlugin.class);
```

It also copies `native/*.java` and `res/` from this folder.

## How to switch it on, when a build with steps is wanted

1. In `.github/workflows/android.yml`, add `python scripts/patch_health.py` on the line after `python scripts/patch_android.py`.
2. Merge. That starts a build, so only when the owner has asked for one.
3. On the phone: Dingus, Steps, "Count my steps". The website part is already there and hides itself until the phone app has it.

If Gradle complains about two copies of a Kotlin class, that is the first place to look: this has only been checked with `javac`.

## How it works

- Android counts by itself with the low-power `TYPE_STEP_COUNTER` sensor once an app is allowed `READ_STEPS`. That needs Android 14
  or newer with SDK extension 20 (`Steps.onDevice()`). Dingus has no service of its own running for it. Without that extension,
  steps only appear if another app, such as Samsung Health, saves them to Health Connect.
- Only daily totals are asked for: `aggregate()` with `StepsRecord.COUNT_TOTAL`, and no filter on which app counted. Since June 2026
  the phone's own steps come under a made-up package name, so a filter for `android` would find nothing. Adding up also leaves out doubles.
- It reads when Dingus opens or comes back, and once an hour with WorkManager when the battery isn't low. The hourly read needs
  `FEATURE_READ_HEALTH_DATA_IN_BACKGROUND` and its own permission; without either, steps update when Dingus opens.
- The change list is asked first, and the totals are added up only if something changed or it's a new day. Each total replaces the one
  for the same date, on the phone and in `steps/days/<yyyy-mm-dd>`, so running it twice changes nothing.
- The hourly read keeps the totals **on the phone**. They reach the laptop when Dingus is next open on the phone, because the sign-in
  lives in the page. Sending them while it's closed would need a second sign-in inside the Java code, so it was left out.
- An app can read back 30 days from when it was first allowed, no further. Dingus asks for 7 days, so it never needs
  `READ_HEALTH_DATA_HISTORY`.
- Android 16 takes health permissions away from an app without a page saying what it does with them. That is `StepsPrivacyActivity`:
  it opens offline, in English or Russian.
