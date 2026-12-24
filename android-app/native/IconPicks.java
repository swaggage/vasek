package com.vasek.app;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.List;

/** Which shortcuts a long press on the Dingus icon shows. Nothing from Android in here, so test/run.py can check it. */
final class IconPicks {
    private IconPicks() {}

    /** Launchers show four at most. */
    static final int MOST = 4;
    /** Every one there is, in the order they're shown. */
    static final List<String> ALL = Arrays.asList("add", "inbox", "weather", "spend", "focus", "alarm");
    private static final List<String> FIRST = Arrays.asList("add", "inbox", "weather", "alarm");

    /** What to show for these picks. null: never chosen. */
    static List<String> clean(Collection<String> picks) {
        List<String> out = new ArrayList<>();
        for (String id : ALL) if (out.size() < MOST && (picks == null ? FIRST : picks).contains(id)) out.add(id);
        return out;
    }

    /** The vasek:// link it opens (handleUrl in sleep.js). */
    static String link(String id) { return "alarm".equals(id) ? "newalarm" : id; } // vasek://alarm opens Sleep instead
}
