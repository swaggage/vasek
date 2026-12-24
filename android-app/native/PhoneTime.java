package com.vasek.app;

import android.app.AppOpsManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.os.Process;
import android.util.Base64;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;

import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Phone time, like OffScreen and Opal: today's screen time, pickups, first pickup, longest break and the apps that
 * took the most time, plus the last 7 days. Worked out on the phone from Android's own usage records; nothing is sent
 * anywhere. Needs "Usage access", which the person switches on in Android's settings.
 */
final class PhoneTime {
    private PhoneTime() {}

    static boolean allowed(Context c) {
        try {
            AppOpsManager ops = c.getSystemService(AppOpsManager.class);
            if (ops == null) return false;
            int mode = Build.VERSION.SDK_INT >= 29
                    ? ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.getPackageName())
                    : ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.getPackageName());
            return mode == AppOpsManager.MODE_ALLOWED;
        } catch (Exception e) {
            return false;
        }
    }

    private static long dayStart(long t) {
        Calendar k = Calendar.getInstance();
        k.setTimeInMillis(t);
        k.set(Calendar.HOUR_OF_DAY, 0); k.set(Calendar.MINUTE, 0); k.set(Calendar.SECOND, 0); k.set(Calendar.MILLISECOND, 0);
        return k.getTimeInMillis();
    }

    private static String ymd(long t) {
        Calendar k = Calendar.getInstance();
        k.setTimeInMillis(t);
        return String.format(java.util.Locale.UK, "%04d-%02d-%02d", k.get(Calendar.YEAR), k.get(Calendar.MONTH) + 1, k.get(Calendar.DAY_OF_MONTH));
    }

    /** Apps that aren't really "using the phone": the home screen, the system bars, the lock screen. */
    private static Set<String> skip(Context c) {
        Set<String> s = new HashSet<>();
        s.add("android"); s.add("com.android.systemui");
        try {
            Intent home = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
            for (ResolveInfo r : c.getPackageManager().queryIntentActivities(home, 0)) s.add(r.activityInfo.packageName);
        } catch (Exception ignored) {}
        return s;
    }

    private static String icon(PackageManager pm, String pkg) {
        try {
            Drawable d = pm.getApplicationIcon(pkg);
            int n = 72;
            Bitmap b = Bitmap.createBitmap(n, n, Bitmap.Config.ARGB_8888);
            Canvas cv = new Canvas(b);
            d.setBounds(0, 0, n, n);
            d.draw(cv);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            b.compress(Bitmap.CompressFormat.PNG, 100, out);
            return "data:image/png;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
        } catch (Exception e) {
            return null;
        }
    }

    static JSObject read(Context c) {
        JSObject r = new JSObject();
        if (!allowed(c)) { r.put("allowed", false); return r; }
        r.put("allowed", true);
        long now = System.currentTimeMillis(), today = dayStart(now);
        Calendar kf = Calendar.getInstance(); kf.setTimeInMillis(today); kf.add(Calendar.DAY_OF_MONTH, -6);
        long from = kf.getTimeInMillis();
        Calendar k4 = Calendar.getInstance(); k4.setTimeInMillis(today); k4.set(Calendar.HOUR_OF_DAY, 4);
        long four = k4.getTimeInMillis();
        UsageStatsManager um = c.getSystemService(UsageStatsManager.class);
        if (um == null) return r;
        UsageEvents ev = um.queryEvents(from, now);
        Set<String> skip = skip(c);
        Map<String, Long> open = new HashMap<>();          // package/activity -> when it came to the front
        Map<String, Long> appToday = new HashMap<>();      // package -> ms today
        long[] dayMs = new long[7];
        int[] dayPick = new int[7];
        long[] hourMs = new long[24];
        boolean keyguardSeen = false;
        int unlocks = 0, screenOns = 0;
        long firstUnlock = 0, firstOn = 0, lastOff = 0, longest = 0, longFrom = 0, longTo = 0;
        List<long[]> ons = new ArrayList<>();
        UsageEvents.Event e = new UsageEvents.Event();
        while (ev.hasNextEvent()) {
            ev.getNextEvent(e);
            long t = e.getTimeStamp();
            int type = e.getEventType();
            String pkg = e.getPackageName();
            if (type == UsageEvents.Event.MOVE_TO_FOREGROUND) { // ACTIVITY_RESUMED
                if (pkg != null && !skip.contains(pkg)) open.put(pkg + "/" + e.getClassName(), t);
            } else if (type == UsageEvents.Event.MOVE_TO_BACKGROUND || (Build.VERSION.SDK_INT >= 29 && type == 23 /* ACTIVITY_STOPPED */)) {
                Long s = open.remove(pkg + "/" + e.getClassName());
                if (s != null) add(s, t, pkg, today, from, dayMs, hourMs, appToday);
            } else if (Build.VERSION.SDK_INT >= 28 && type == UsageEvents.Event.SCREEN_NON_INTERACTIVE) {
                for (Map.Entry<String, Long> o : open.entrySet()) add(o.getValue(), t, o.getKey().split("/")[0], today, from, dayMs, hourMs, appToday);
                open.clear();
                lastOff = t;
            } else if (Build.VERSION.SDK_INT >= 28 && type == UsageEvents.Event.SCREEN_INTERACTIVE) {
                screenOns++;
                if (t >= today) { if (firstOn == 0 && t >= four) firstOn = t; ons.add(new long[]{lastOff, t}); }
                int di = (int) Math.round((dayStart(t) - from) / 86400000.0);
                if (di >= 0 && di < 7) dayPick[di]++;
            } else if (Build.VERSION.SDK_INT >= 28 && type == UsageEvents.Event.KEYGUARD_HIDDEN) {
                keyguardSeen = true;
                if (t >= today) { unlocks++; if (firstUnlock == 0 && t >= four) firstUnlock = t; }
            }
        }
        for (Map.Entry<String, Long> o : open.entrySet()) add(o.getValue(), now, o.getKey().split("/")[0], today, from, dayMs, hourMs, appToday);
        long first = keyguardSeen && firstUnlock > 0 ? firstUnlock : firstOn;
        for (long[] g : ons) { // screen-off stretches after the first pickup of the day
            if (g[0] <= 0 || first == 0 || g[0] < first) continue;
            long len = g[1] - g[0];
            if (len > longest) { longest = len; longFrom = g[0]; longTo = g[1]; }
        }
        int pickToday = 0;
        for (long[] g : ons) if (g[1] >= today) pickToday++;
        JSObject T = new JSObject();
        T.put("ms", dayMs[6]);
        T.put("pickups", keyguardSeen ? unlocks : pickToday);
        T.put("first", first);
        T.put("longest", longest); T.put("longFrom", longFrom); T.put("longTo", longTo);
        JSArray hours = new JSArray(); for (long h : hourMs) hours.put(h);
        T.put("hours", hours);
        List<Map.Entry<String, Long>> apps = new ArrayList<>(appToday.entrySet());
        apps.sort((a, b) -> Long.compare(b.getValue(), a.getValue()));
        PackageManager pm = c.getPackageManager();
        JSArray A = new JSArray();
        for (int i = 0; i < Math.min(6, apps.size()); i++) {
            Map.Entry<String, Long> a = apps.get(i);
            if (a.getValue() < 60000) break;
            JSObject o = new JSObject();
            String label = a.getKey();
            try { ApplicationInfo ai = pm.getApplicationInfo(a.getKey(), 0); label = String.valueOf(pm.getApplicationLabel(ai)); } catch (Exception ignored) {}
            o.put("pkg", a.getKey()); o.put("n", label); o.put("ms", a.getValue());
            String ic = icon(pm, a.getKey()); if (ic != null) o.put("icon", ic);
            A.put(o);
        }
        T.put("apps", A);
        r.put("today", T);
        JSArray D = new JSArray();
        for (int i = 0; i < 7; i++) {
            JSObject o = new JSObject();
            Calendar kd = Calendar.getInstance(); kd.setTimeInMillis(from); kd.add(Calendar.DAY_OF_MONTH, i);
            o.put("d", ymd(kd.getTimeInMillis())); o.put("ms", dayMs[i]); o.put("pickups", dayPick[i]);
            D.put(o);
        }
        r.put("days", D);
        r.put("at", now);
        return r;
    }

    /**
     * Honest focus: which apps were in front between the start and the end of one focus session, and for how long. Only
     * read when asked, never saved. gaps: when the timer was paused. Dingus itself and the home screen are left out.
     */
    static JSObject session(Context c, long start, long end, List<long[]> gaps) {
        JSObject r = new JSObject();
        r.put("allowed", allowed(c));
        UsageStatsManager um = c.getSystemService(UsageStatsManager.class);
        if (!allowed(c) || um == null) return r;
        List<FocusUse.Ev> list = new ArrayList<>();
        UsageEvents ev = um.queryEvents(start - 3 * 3600000L, end); // from earlier too, for an app that was already open
        UsageEvents.Event e = new UsageEvents.Event();
        while (ev != null && ev.hasNextEvent()) {
            ev.getNextEvent(e);
            int kind;
            switch (e.getEventType()) {
                case UsageEvents.Event.MOVE_TO_FOREGROUND: kind = FocusUse.OPEN; break;   // ACTIVITY_RESUMED
                case UsageEvents.Event.MOVE_TO_BACKGROUND:                                // ACTIVITY_PAUSED
                case UsageEvents.Event.ACTIVITY_STOPPED: kind = FocusUse.CLOSE; break;
                case UsageEvents.Event.SCREEN_NON_INTERACTIVE:
                case UsageEvents.Event.DEVICE_SHUTDOWN:
                case UsageEvents.Event.DEVICE_STARTUP: kind = FocusUse.ALL_CLOSED; break;
                default: continue;
            }
            list.add(new FocusUse.Ev(e.getTimeStamp(), kind, e.getPackageName(), e.getClassName()));
        }
        Set<String> skip = skip(c);
        skip.add(c.getPackageName());
        PackageManager pm = c.getPackageManager();
        JSArray apps = new JSArray();
        for (Map.Entry<String, Long> a : FocusUse.tally(list, start, end, gaps, skip).entrySet()) {
            JSObject o = new JSObject();
            String label = a.getKey();
            try { label = String.valueOf(pm.getApplicationLabel(pm.getApplicationInfo(a.getKey(), 0))); } catch (Exception ignored) {}
            o.put("pkg", a.getKey()); o.put("n", label); o.put("ms", a.getValue());
            apps.put(o);
        }
        r.put("apps", apps);
        return r;
    }

    /** Adds a stretch of app time, split across days and (for today) hours. */
    private static void add(long s, long e, String pkg, long today, long from, long[] dayMs, long[] hourMs, Map<String, Long> appToday) {
        if (e <= s) return;
        s = Math.max(s, from);
        while (s < e) {
            long ds = dayStart(s);
            Calendar kn = Calendar.getInstance(); kn.setTimeInMillis(ds); kn.add(Calendar.DAY_OF_MONTH, 1);
            long de = kn.getTimeInMillis(), end = Math.min(e, de);
            int di = (int) Math.round((ds - from) / 86400000.0);
            if (di >= 0 && di < 7) dayMs[di] += end - s;
            if (ds == today) {
                Long was = appToday.get(pkg);
                appToday.put(pkg, (was == null ? 0 : was) + end - s);
                long hs = s;
                while (hs < end) {
                    int h = (int) ((hs - today) / 3600000L);
                    long he = Math.min(end, today + (h + 1) * 3600000L);
                    if (h >= 0 && h < 24) hourMs[h] += he - hs;
                    hs = he;
                }
            }
            s = end;
        }
    }
}
