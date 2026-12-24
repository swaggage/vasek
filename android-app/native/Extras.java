package com.vasek.app;

import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;

import com.getcapacitor.JSObject;

/**
 * Three extras on this phone, each off until it is switched on in Dingus's Settings: honest focus, the short-video
 * counter and what's playing in Spotify. The switches live here rather than in the Dingus account because each one is
 * about this phone and its permissions. Switching one off also deletes what it kept.
 */
final class Extras {
    private Extras() {}

    static final String FOCUS = "focus", SCROLL = "scroll", SPOTIFY = "spotify";

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("dingus_extras", Context.MODE_PRIVATE); }
    static boolean on(Context c, String what) { return prefs(c).getBoolean(what, false); }

    /** False if there is no such extra. */
    static boolean set(Context c, String what, boolean on) {
        if (!FOCUS.equals(what) && !SCROLL.equals(what) && !SPOTIFY.equals(what)) return false;
        prefs(c).edit().putBoolean(what, on).apply();
        if (SCROLL.equals(what)) {
            if (!on) ScrollCounter.stop(c);
            c.getPackageManager().setComponentEnabledSetting(new ComponentName(c, ScrollCounter.class),
                on ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
        }
        if (SPOTIFY.equals(what)) SpotifyListener.sync(c);
        return true;
    }

    static JSObject read(Context c) {
        JSObject f = new JSObject(), s = new JSObject(), p = new JSObject(), r = new JSObject();
        f.put("on", on(c, FOCUS));
        f.put("allowed", PhoneTime.allowed(c));
        s.put("on", on(c, SCROLL));
        s.put("allowed", ScrollCounter.allowed(c));
        if (on(c, SCROLL)) s.put("today", ScrollCounter.today(c));
        p.put("on", on(c, SPOTIFY));
        p.put("installed", c.getPackageManager().getLaunchIntentForPackage(SpotifyListener.APP) != null);
        JSObject now = SpotifyListener.read();
        if (now != null) p.put("now", now);
        r.put(FOCUS, f);
        r.put(SCROLL, s);
        r.put(SPOTIFY, p);
        return r;
    }
}
