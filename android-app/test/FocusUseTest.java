package com.vasek.app;

import static com.vasek.app.Check.*;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Map;

/** Honest focus: how long each app was in front between the start and the end of one focus session. Times here are in minutes. */
final class FocusUseTest {
    private static final String IG = "com.instagram.android", WA = "com.whatsapp", ME = "com.vasek.app", HOME = "com.sec.android.app.launcher";
    private static final long MIN = 60000;

    private static FocusUse.Ev open(double m, String pkg, String cls) { return new FocusUse.Ev((long) (m * MIN), FocusUse.OPEN, pkg, cls); }
    private static FocusUse.Ev close(double m, String pkg, String cls) { return new FocusUse.Ev((long) (m * MIN), FocusUse.CLOSE, pkg, cls); }
    private static FocusUse.Ev off(double m) { return new FocusUse.Ev((long) (m * MIN), FocusUse.ALL_CLOSED, null, null); }
    private static Map<String, Long> use(long from, long to, long[][] gaps, FocusUse.Ev... e) {
        List<long[]> g = new ArrayList<>();
        for (long[] x : gaps) g.add(new long[]{x[0] * MIN, x[1] * MIN});
        return FocusUse.tally(Arrays.asList(e), from * MIN, to * MIN, g, new HashSet<>(Arrays.asList(ME, HOME)));
    }
    private static final long[][] NONE = {};

    static void run() {
        group("Honest focus");
        same("an app opened and closed inside the session", "{" + IG + "=360000}", use(0, 50, NONE, open(10, IG, "Main"), close(16, IG, "Main")));
        same("an app already open when it started counts from the start", "{" + IG + "=180000}", use(10, 60, NONE, open(2, IG, "Main"), close(13, IG, "Main")));
        same("an app still open at the end counts up to the end", "{" + IG + "=300000}", use(0, 50, NONE, open(45, IG, "Main")));
        same("closed after the end: only up to the end", "{" + IG + "=300000}", use(0, 50, NONE, open(45, IG, "Main"), close(70, IG, "Main")));
        same("before and after the session is left out", "{}", use(10, 20, NONE, open(1, IG, "Main"), close(9, IG, "Main"), open(21, IG, "Main"), close(30, IG, "Main")));
        same("Dingus and the home screen are left out", "{}", use(0, 50, NONE, open(1, ME, "Main"), close(5, ME, "Main"), open(5, HOME, "H"), close(9, HOME, "H")));
        same("the screen going off stops the clock", "{" + IG + "=120000}", use(0, 50, NONE, open(10, IG, "Main"), off(12), close(40, IG, "Main")));
        same("moving between two pages of one app isn't counted twice", "{" + IG + "=600000}", use(0, 50, NONE, open(10, IG, "Feed"), open(14, IG, "Reel"), close(15, IG, "Feed"), close(20, IG, "Reel")));
        same("the same page opened twice in a row counts once", "{" + IG + "=600000}", use(0, 50, NONE, open(10, IG, "Feed"), open(12, IG, "Feed"), close(20, IG, "Feed")));
        same("two apps side by side each get their own time", "{" + IG + "=600000, " + WA + "=300000}", use(0, 50, NONE, open(10, IG, "A"), open(15, WA, "B"), close(20, IG, "A"), close(20, WA, "B")));
        same("most used first", "{" + WA + "=1200000, " + IG + "=60000}", use(0, 50, NONE, open(1, IG, "A"), close(2, IG, "A"), open(3, WA, "B"), close(23, WA, "B")));
        same("time while the timer was paused is taken off", "{" + IG + "=300000}", use(0, 50, new long[][]{{12, 17}}, open(10, IG, "A"), close(20, IG, "A")));
        same("overlapping pauses are taken off once", "{" + IG + "=300000}", use(0, 50, new long[][]{{12, 15}, {14, 17}}, open(10, IG, "A"), close(20, IG, "A")));
        same("a close with no open is ignored", "{}", use(0, 50, NONE, close(20, IG, "A")));
        same("an end before the start gives nothing", "{}", use(50, 10, NONE, open(10, IG, "A"), close(20, IG, "A")));
        same("events out of order are sorted first", "{" + IG + "=360000}", use(0, 50, NONE, close(16, IG, "Main"), open(10, IG, "Main")));
    }
}
