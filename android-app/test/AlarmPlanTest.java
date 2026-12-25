package com.vasek.app;

import static com.vasek.app.Check.*;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/** When an alarm rings, and what happens to one that was due while the phone was off. 24/12/2026 is a Thursday. */
final class AlarmPlanTest {
    private static final ZoneId UK = ZoneId.of("Europe/London");
    private static final Set<Integer> ONCE = new HashSet<>(), WEEKDAYS = new HashSet<>(Arrays.asList(1, 2, 3, 4, 5));
    private static long t(String s) { return LocalDateTime.parse(s).atZone(UK).toInstant().toEpochMilli(); }
    private static String say(long ms) { return ms == 0 ? "never" : LocalDateTime.ofInstant(java.time.Instant.ofEpochMilli(ms), UK).toString(); }
    private static AlarmPlan.Step step(int h, int m, Set<Integer> days, String skip, AlarmPlan.Due due, String now) { return AlarmPlan.step(true, h, m, days, skip, due, t(now), UK); }
    private static AlarmPlan.Due due(String day, int h, int m) { return new AlarmPlan.Due(day, h, m, 0); }
    private static String say(AlarmPlan.Step s) { return say(s.at) + (s.missed > 0 ? ", missed " + say(s.missed) : ""); }

    static void run() {
        group("Alarms: the next time");
        same("once, later today", "2026-12-24T07:00", say(step(7, 0, ONCE, "", null, "2026-12-24T06:00")));
        same("once, already gone today", "2026-12-25T07:00", say(step(7, 0, ONCE, "", null, "2026-12-24T08:00")));
        same("weekdays, on a Friday evening", "2026-12-28T07:00", say(step(7, 0, WEEKDAYS, "", null, "2026-12-25T20:00")));
        same("a skipped day", "2026-12-28T07:00", say(step(7, 0, WEEKDAYS, "2026-12-25", null, "2026-12-24T20:00")));
        same("only on the skipped day: a week later", "2027-01-01T07:00", say(step(7, 0, new HashSet<>(Arrays.asList(5)), "2026-12-25", null, "2026-12-24T20:00")));
        same("switched off", "never", say(AlarmPlan.step(false, 7, 0, ONCE, "", due("2026-12-25", 7, 0), t("2026-12-24T06:00"), UK)));
        same("in the hour the clocks jump over", "2027-03-28T02:30", say(step(1, 30, ONCE, "", null, "2027-03-27T20:00")));
        AlarmPlan.Step first = step(1, 30, ONCE, "", null, "2026-10-24T20:00");
        same("in the hour the clocks repeat, it rings the first time", t("2026-10-25T00:30") + 3600000L, first.at);
        same("the day is remembered", "2026-12-25 7:0", step(7, 0, ONCE, "", null, "2026-12-24T08:00").due.toString());

        group("Alarms: due while the phone was off");
        same("once, 20 minutes ago: rings now", "2026-12-25T07:20:30", say(step(7, 0, ONCE, "", due("2026-12-25", 7, 0), "2026-12-25T07:20")));
        same("and it isn't a day late", "2026-12-25 7:0", step(7, 0, ONCE, "", due("2026-12-25", 7, 0), "2026-12-25T07:20").due.toString());
        same("59 minutes ago: still rings", "2026-12-25T07:59:30", say(step(7, 0, ONCE, "", due("2026-12-25", 7, 0), "2026-12-25T07:59")));
        same("an hour ago: missed, and never rings", "never, missed 2026-12-25T07:00", say(step(7, 0, ONCE, "", due("2026-12-25", 7, 0), "2026-12-25T08:00")));
        same("three days ago", "never, missed 2026-12-25T07:00", say(step(7, 0, ONCE, "", due("2026-12-25", 7, 0), "2026-12-28T06:00")));
        same("a weekday one, 10 minutes ago", "2026-12-25T07:10:30", say(step(7, 0, WEEKDAYS, "", due("2026-12-25", 7, 0), "2026-12-25T07:10")));
        same("a weekday one, hours ago: missed, and the next is lined up", "2026-12-28T07:00, missed 2026-12-25T07:00", say(step(7, 0, WEEKDAYS, "", due("2026-12-25", 7, 0), "2026-12-25T12:00")));
        AlarmPlan.Step late = step(7, 0, ONCE, "", due("2026-12-25", 7, 0), "2026-12-25T07:20");
        same("asked again 10 seconds later, it isn't pushed further away", "2026-12-25T07:20:30", say(step(7, 0, ONCE, "", late.due, "2026-12-25T07:20:10")));
        same("asked again after that moment passed without ringing", "2026-12-25T07:22:30", say(step(7, 0, ONCE, "", late.due, "2026-12-25T07:22")));
        same("changed to 08:00 meanwhile: only the new time counts", "2026-12-25T08:00", say(step(8, 0, ONCE, "", due("2026-12-25", 7, 0), "2026-12-25T07:20")));
        same("a skipped morning isn't a missed one", "2026-12-28T07:00", say(step(7, 0, WEEKDAYS, "2026-12-25", due("2026-12-25", 7, 0), "2026-12-25T07:20")));
        same("a day taken out of the week isn't a missed one", "2026-12-28T07:00", say(step(7, 0, new HashSet<>(Arrays.asList(1)), "", due("2026-12-25", 7, 0), "2026-12-25T07:20")));

        group("Alarms: the phone's clock is wrong");
        same("starting in 1970 doesn't touch the plan", "2026-12-25 7:0", AlarmPlan.step(true, 7, 0, ONCE, "", due("2026-12-25", 7, 0), 60000, UK).due.toString());
        same("planned while the clock was years ahead: planned again", "2026-12-25T07:00", say(step(7, 0, ONCE, "", due("2030-01-01", 7, 0), "2026-12-24T20:00")));

        group("Alarms: a call that comes twice");
        same("the planned one rings", true, AlarmPlan.rings(due("2026-12-25", 7, 0), t("2026-12-25T07:00"), UK));
        same("a copy, once tomorrow's is lined up, doesn't", false, AlarmPlan.rings(due("2026-12-26", 7, 0), t("2026-12-25T07:00:05"), UK));
        same("one set by an older phone app rings", true, AlarmPlan.rings(null, t("2026-12-25T07:00"), UK));
        same("a broken saved day rings rather than staying silent", true, AlarmPlan.rings(due("oops", 7, 0), t("2026-12-25T07:00"), UK));
        same("and is planned again", "2026-12-25T07:00", say(step(7, 0, ONCE, "", due("oops", 7, 0), "2026-12-24T20:00")));

        group("Alarms: one that Android cuts off while it rings");
        same("goes on for what was left of its 10 minutes", 9 * 60000L, AlarmPlan.left(t("2026-12-25T07:00"), t("2026-12-25T07:01"), 600000));
        same("not after them", 0L, AlarmPlan.left(t("2026-12-25T07:00"), t("2026-12-25T07:10"), 600000));
        same("nor the next day", 0L, AlarmPlan.left(t("2026-12-25T07:00"), t("2026-12-26T07:00"), 600000));
        same("a clock put back meanwhile doesn't make it ring for an hour", 600000L, AlarmPlan.left(t("2026-12-25T07:00"), t("2026-12-25T06:01"), 600000));

        group("A snooze, or an “Are you up?”, that ran out while the phone was off");
        long at = t("2026-12-25T07:10");
        same("still to come: as it was", "2026-12-25T07:10", say(AlarmPlan.soon(at, t("2026-12-25T07:05"), 0)));
        same("a few minutes ago: now", "2026-12-25T07:15:30", say(AlarmPlan.soon(at, t("2026-12-25T07:15"), 0)));
        same("not pushed further by a second look", "2026-12-25T07:15:30", say(AlarmPlan.soon(at, t("2026-12-25T07:15:20"), t("2026-12-25T07:15:30"))));
        same("over an hour ago: too late", "never", say(AlarmPlan.soon(at, t("2026-12-25T08:10"), 0)));
    }
}
