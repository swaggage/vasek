package com.vasek.app;

import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;

/**
 * Tells a swipe to the next short video from any other scrolling, using numbers alone: which items of a list are on
 * screen. Nothing from Android is in here, so test/run.py can check it, and there is deliberately no way to hand it text.
 *
 * A short-video player shows one video at a time, so when it settles its first and last visible item are the same one.
 * An ordinary feed shows several. That difference is all this goes on, because knowing more (the names of the parts of
 * the screen) would need Android's permission to read the screen, which Dingus doesn't ask for.
 *
 * NOT CHECKED on a phone yet: how TikTok, Instagram and YouTube really fill in these numbers. See test/BUILD-26.md.
 * When in doubt it leaves a swipe out rather than making one up.
 */
final class ShortScroll {
    static final long FORGET = 30 * 60000, SAME_SWIPE = 250;

    /** The three apps it knows, or null. */
    static String app(String pkg) {
        if (pkg == null) return null;
        switch (pkg) {
            case "com.zhiliaoapp.musically": case "com.ss.android.ugc.trill": return "tiktok";
            case "com.instagram.android": return "reels";
            case "com.google.android.youtube": return "shorts";
            default: return null;
        }
    }

    private final Map<String, long[]> place = new HashMap<>(); // app + kind of list -> { which video, when }
    private final Map<String, String> page = new HashMap<>();  // app -> the page it is on
    private String lastKey = "";
    private long lastAt;

    /** Something scrolled. Answers how many videos you moved: 0 for everything that isn't a swipe between videos. */
    int scrolled(String pkg, String cls, int from, int to, int count, int dx, int dy, long at) {
        if (app(pkg) == null || from < 0 || to < from || count < 2) return 0;
        if (Math.abs(dx) > Math.abs(dy)) return 0; // sideways: tabs and photo sets
        String key = pkg + "/" + cls;
        if (to - from >= 2) { place.remove(key); return 0; } // several things on screen: a feed or comments
        if (to != from) return 0; // half-way between two videos
        long[] was = place.put(key, new long[]{from, at});
        if (was == null || at - was[1] > FORGET) return 0;
        int moved = from - (int) was[0], n = moved >= 1 && moved <= 3 ? moved : moved == -1 ? 1 : 0; // a bigger jump is a refresh
        if (n == 0) return 0;
        if (!key.equals(lastKey) && lastKey.startsWith(pkg + "/") && at - lastAt < SAME_SWIPE) return 0; // one swipe, reported by two parts of the screen
        lastKey = key;
        lastAt = at;
        return n;
    }

    /** A different page of the app opened. Pop-ups (comments, share) leave the video where it was. */
    void screen(String pkg, String cls) {
        if (app(pkg) == null || cls == null || !cls.endsWith("Activity") || cls.equals(page.put(pkg, cls))) return;
        for (Iterator<String> i = place.keySet().iterator(); i.hasNext(); ) if (i.next().startsWith(pkg + "/")) i.remove();
    }

    /** Totals are saved one number per day and app: "2026-12-24:reels" -> 14. */
    static String key(String day, String app) { return day + ":" + app; }

    static boolean old(String key, String firstKept) { return key.matches("\\d{4}-\\d\\d-\\d\\d:.*") && key.substring(0, 10).compareTo(firstKept) < 0; }
}
