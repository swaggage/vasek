# Checklist: alarms after a restart, steps, location and icon shortcuts

For the first phone build made after these are merged (the one after build 26). Nothing here has run on a real phone or been through Gradle
yet: the code was compiled against the real Android 16, AndroidX and Capacitor classes, and the arithmetic is tested. Written 24/12/2026.

## Before building (Claude does this)

1. Only when the owner asks for a build. Merging to `main` anything in `android-app/` starts one by itself.
2. `python3 android-app/test/run.py` ends with ALL OK, and so does `python3 test/phonegaps.py` in `source/`.
3. `python3 build.py && python3 build_pwa.py`, then copy `source/pwa/` to the repo root. The branch leaves this out on purpose.
4. This build is the first with Kotlin and Health Connect. If Gradle stops, look at step 0 and the Kotlin lines in `scripts/patch_android.py` first.
5. After the build, look at the `app-check` branch: its last part restarts the test phone and says whether the alarm rang while locked.

## On the phone

### 1. Alarms (10 minutes, do these first)
- [ ] An alarm two minutes from now rings as before, with its usual screen.
- [ ] Set an alarm five minutes from now. Restart the phone and **don't unlock it**. It rings, with a plain screen, and Stop works.
- [ ] The same again with Snooze: it rings again later, still locked.
- [ ] Set an alarm, switch the phone off, wait until five minutes after it, switch on. It rings about 30 seconds after the phone is up.
- [ ] Set two alarms one minute apart and let the first ring. The second takes over, and a notification mentions the first.

### 2. Steps
- [ ] Settings, Extras on this phone, **Count my steps**. Android's screen asks about steps only. Its privacy link opens "Dingus and your steps".
- [ ] The Steps number is close to Samsung Health's.
- [ ] Switch on **Update while Dingus is closed**. Close Dingus, walk, and leave the phone for two hours. On the laptop, Steps goes up.
- [ ] Back in Settings it says "Last sent while closed" with a time. If it still says "Nothing sent yet" after a few hours, tell Claude.
- [ ] After a day: Android Settings, Battery. Dingus isn't using noticeably more.

### 3. Weather where you are
- [ ] **Weather where I am** asks for approximate location, and only after your tap.
- [ ] Home says "Where I am". With the phone's Location off, after 45 minutes it goes back to your Day Dial town.

### 4. Icon shortcuts
- [ ] Hold the Dingus icon: four shortcuts, the ones chosen in Settings. Change one there and hold the icon again.
- [ ] Each opens the right page. A copy dragged to the home screen before this build is grey; a new one isn't.

## What is not known until this is done

| Question | If it goes wrong |
| --- | --- |
| Does Google accept the sign-in from the phone app itself? If the Firebase key was limited to the website in Google's console, it won't. | "Nothing sent yet" stays. Steps still update when Dingus opens |
| Does Samsung let the hourly look run on time? It can hold back apps that aren't opened much. | Longer gaps. Allow Dingus unrestricted battery use, as for alarms |
| Does this A54 count steps by itself, or only through Samsung Health? | 0 steps. In Samsung Health: Settings, Health Connect, switch on sharing steps |
