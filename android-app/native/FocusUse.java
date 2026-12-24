package com.vasek.app;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Honest focus: how long each app was in front during one focus session. Only the arithmetic, with nothing from Android
 * in it, so test/run.py can check it. PhoneTime.session() feeds it Android's own usage records.
 */
final class FocusUse {
    private FocusUse() {}

    static final int OPEN = 1, CLOSE = 2, ALL_CLOSED = 3; // ALL_CLOSED: the screen went off, or the phone was switched off

    static final class Ev {
        final long t; final int kind; final String pkg, cls;
        Ev(long t, int kind, String pkg, String cls) { this.t = t; this.kind = kind; this.pkg = pkg; this.cls = cls; }
    }

    /**
     * Milliseconds in front for each app between start and end, most used first. An app counts while any of its pages is
     * open, so two pages overlapping isn't twice the time. gaps are [from, to] stretches when the timer was paused.
     * Give it events from a while before the start too: an app that was already open only shows up there.
     */
    static Map<String, Long> tally(List<Ev> events, long start, long end, List<long[]> gaps, Set<String> skip) {
        List<long[]> windows = windows(start, end, gaps);
        List<Ev> list = new ArrayList<>(events);
        list.sort((a, b) -> Long.compare(a.t, b.t));
        Map<String, Set<String>> pages = new HashMap<>(); // app -> its pages that are open
        Map<String, Long> since = new HashMap<>(), sum = new HashMap<>();
        for (Ev e : list) {
            if (e.kind == ALL_CLOSED) {
                for (Map.Entry<String, Long> o : since.entrySet()) add(sum, o.getKey(), o.getValue(), e.t, windows);
                pages.clear();
                since.clear();
            } else if (e.pkg == null || skip.contains(e.pkg)) {
                continue;
            } else if (e.kind == OPEN) {
                pages.computeIfAbsent(e.pkg, k -> new HashSet<>()).add(e.cls);
                since.putIfAbsent(e.pkg, e.t);
            } else if (e.kind == CLOSE) {
                Set<String> p = pages.get(e.pkg);
                if (p == null || !p.remove(e.cls) || !p.isEmpty()) continue;
                pages.remove(e.pkg);
                add(sum, e.pkg, since.remove(e.pkg), e.t, windows);
            }
        }
        for (Map.Entry<String, Long> o : since.entrySet()) add(sum, o.getKey(), o.getValue(), end, windows);
        List<Map.Entry<String, Long>> apps = new ArrayList<>(sum.entrySet());
        apps.sort((a, b) -> a.getValue().equals(b.getValue()) ? a.getKey().compareTo(b.getKey()) : Long.compare(b.getValue(), a.getValue()));
        Map<String, Long> out = new LinkedHashMap<>();
        for (Map.Entry<String, Long> a : apps) out.put(a.getKey(), a.getValue());
        return out;
    }

    /** The session with its pauses cut out. */
    private static List<long[]> windows(long start, long end, Collection<long[]> gaps) {
        List<long[]> cut = new ArrayList<>(gaps), out = new ArrayList<>();
        cut.sort((a, b) -> Long.compare(a[0], b[0]));
        long at = start;
        for (long[] g : cut) {
            if (g[1] <= g[0]) continue;
            if (g[0] > at) out.add(new long[]{at, Math.min(g[0], end)});
            at = Math.max(at, g[1]);
        }
        out.add(new long[]{at, end});
        return out;
    }

    private static void add(Map<String, Long> sum, String pkg, long from, long to, List<long[]> windows) {
        long ms = 0;
        for (long[] w : windows) ms += Math.max(0, Math.min(to, w[1]) - Math.max(from, w[0]));
        if (ms > 0) sum.merge(pkg, ms, Long::sum);
    }
}
