package com.vasek.app;

import static com.vasek.app.Check.*;

import java.util.Arrays;
import java.util.List;

/** Which shortcuts a long press on the Dingus icon shows. */
final class IconPicksTest {
    private static String pick(String... ids) { return String.join(" ", IconPicks.clean(ids == null ? null : Arrays.asList(ids))); }

    static void run() {
        group("Icon shortcuts");
        same("never chosen: the four it came with", "add inbox weather alarm", pick((String[]) null));
        same("your four, always in the same order", "add inbox spend focus", pick("focus", "spend", "inbox", "add"));
        same("Android shows four, so a fifth is left out", "add inbox weather spend", pick("add", "inbox", "weather", "spend", "focus", "alarm"));
        same("twice is once", "focus", pick("focus", "focus"));
        same("something a newer or older Dingus calls differently", "weather", pick("weather", "horoscope", ""));
        same("none at all is allowed", "", pick());
        for (String id : IconPicks.ALL) same("opens a page Dingus knows: " + id, true, List.of("add", "inbox", "weather", "spend", "focus", "newalarm").contains(IconPicks.link(id)));

        group("Where I am: rounded on the phone, before the page sees it");
        same("to about a kilometre", "51.51 -0.13", say(51.507351, -0.127758));
        same("the far side of the world", "-41.29 174.78", say(-41.28664, 174.77557));
        same("not a place", "none", say(Double.NaN, 3)); same("off the map", "none", say(91, 0)); same("nor sideways", "none", say(0, 181));
    }

    private static String say(double lat, double lon) { double[] p = Rough.place(lat, lon); return p == null ? "none" : p[0] + " " + p[1]; }
}
