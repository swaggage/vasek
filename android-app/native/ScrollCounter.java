package com.vasek.app;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.AccessibilityServiceInfo;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.SystemClock;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityManager;

import com.getcapacitor.JSObject;

import java.util.Calendar;
import java.util.Locale;

/**
 * Counts swipes between short videos in TikTok, Instagram Reels and YouTube Shorts (switched on by the user in Dingus's
 * Settings, then once more in Android's). It blocks nothing and shows nothing.
 *
 * From each signal it takes which app, what kind of list, and which items are on screen, and hands those numbers to
 * ShortScroll. It must never call getText, getContentDescription, getBeforeText, getSource or getRootInActiveWindow;
 * the last two wouldn't work anyway, because res/xml/scroll_counter.xml doesn't ask to see the screen. test/run.py checks.
 * All that is saved is one number per day and app, on this phone, for four weeks.
 */
public class ScrollCounter extends AccessibilityService {
    private static final String[] APPS = {"tiktok", "reels", "shorts"};
    private static volatile ScrollCounter self;
    private final ShortScroll swipes = new ShortScroll();

    @Override
    protected void onServiceConnected() {
        self = this;
        if (!Extras.on(this, Extras.SCROLL)) disableSelf();
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent e) {
        if (e == null || e.getPackageName() == null || !Extras.on(this, Extras.SCROLL)) return;
        String pkg = e.getPackageName().toString(), app = ShortScroll.app(pkg), cls = String.valueOf(e.getClassName());
        if (app == null) return;
        if (e.getEventType() == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) { swipes.screen(pkg, cls); return; }
        if (e.getEventType() != AccessibilityEvent.TYPE_VIEW_SCROLLED) return;
        int dx = Build.VERSION.SDK_INT >= 28 ? e.getScrollDeltaX() : 0, dy = Build.VERSION.SDK_INT >= 28 ? e.getScrollDeltaY() : 0;
        save(app, swipes.scrolled(pkg, cls, e.getFromIndex(), e.getToIndex(), e.getItemCount(), dx, dy, SystemClock.elapsedRealtime()));
    }

    /** n is 0 for ordinary scrolling. That is noted once a day (as "seen"), so Settings can tell "no swipes" from "no signals at all". */
    private void save(String app, int n) {
        SharedPreferences p = Extras.prefs(this);
        String day = day(0), k = ShortScroll.key(day, app), seen = k + "-seen";
        if (n == 0 && p.getBoolean(seen, false)) return;
        SharedPreferences.Editor w = p.edit();
        if (!p.getBoolean(seen, false)) {
            w.putBoolean(seen, true);
            String first = day(-28);
            for (String old : p.getAll().keySet()) if (ShortScroll.old(old, first)) w.remove(old);
        }
        if (n > 0) w.putInt(k, p.getInt(k, 0) + n);
        w.apply();
    }

    private static String day(int add) {
        Calendar k = Calendar.getInstance();
        k.add(Calendar.DAY_OF_MONTH, add);
        return String.format(Locale.UK, "%04d-%02d-%02d", k.get(Calendar.YEAR), k.get(Calendar.MONTH) + 1, k.get(Calendar.DAY_OF_MONTH));
    }

    /** Today's numbers, and which apps sent any signal at all. */
    static JSObject today(Context c) {
        SharedPreferences p = Extras.prefs(c);
        JSObject r = new JSObject(), seen = new JSObject();
        for (String a : APPS) {
            String k = ShortScroll.key(day(0), a);
            r.put(a, p.getInt(k, 0));
            seen.put(a, p.getBoolean(k + "-seen", false));
        }
        r.put("seen", seen);
        return r;
    }

    /** Is it switched on in Android's Accessibility settings? */
    static boolean allowed(Context c) {
        AccessibilityManager am = c.getSystemService(AccessibilityManager.class);
        if (am == null) return false;
        for (AccessibilityServiceInfo i : am.getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK)) {
            ServiceInfo s = i.getResolveInfo() == null ? null : i.getResolveInfo().serviceInfo;
            if (s != null && c.getPackageName().equals(s.packageName) && ScrollCounter.class.getName().equals(s.name)) return true;
        }
        return false;
    }

    /** Switched off in Dingus: off in Android's settings too, and the numbers are deleted. */
    static void stop(Context c) {
        ScrollCounter s = self;
        if (s != null) s.disableSelf();
        SharedPreferences p = Extras.prefs(c);
        SharedPreferences.Editor w = p.edit();
        for (String k : p.getAll().keySet()) if (ShortScroll.old(k, "9999-99-99")) w.remove(k);
        w.apply();
    }

    @Override
    public void onInterrupt() { }

    @Override
    public void onDestroy() {
        if (self == this) self = null;
        super.onDestroy();
    }
}
