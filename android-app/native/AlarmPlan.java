package com.vasek.app;

import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Set;

/**
 * When an alarm rings, and what becomes of one that was due while the phone was off. Only the arithmetic, with nothing
 * from Android in it, so test/run.py can check it. AlarmStore saves the answer and tells Android.
 *
 * The day an alarm was planned for is saved (Due). Without it, a one-time 07:00 alarm on a phone that was off at 07:00
 * looks exactly like a new one for tomorrow, and rings a day late.
 */
final class AlarmPlan {
    private AlarmPlan() {}

    static final long LATE = 60 * 60000L;  // due less than an hour ago: ring it now. Longer ago: say it was missed
    static final long SOON = 30000L;       // "now". Android 15 won't let an app start an alarm sound straight from "the phone has restarted", so it goes through the alarm clock
    private static final long FAR = 48 * 3600000L; // a one-time alarm is never planned further ahead than this
    private static final long SANE = 1735689600000L; // 01/01/2025: a phone that thinks it's earlier has lost its clock

    /** The day an alarm is planned for, and the time it had then. ring: when a late one rings, 0 if it isn't late. */
    static final class Due {
        final String day; final int h, m; final long ring;
        Due(String day, int h, int m, long ring) { this.day = day; this.h = h; this.m = m; this.ring = ring; }
        @Override public String toString() { return day + " " + h + ":" + m; }
    }

    /** at: when to ring (0: never). due: what to save for next time. missed: when it should have rung, if it's too late now. */
    static final class Step {
        final long at, missed; final Due due;
        Step(long at, Due due, long missed) { this.at = at; this.due = due; this.missed = missed; }
    }

    /** days: 1 = Monday ... 7 = Sunday, none = once. skip: a day it leaves out. due: what was saved the last time, or null. */
    static Step step(boolean on, int h, int m, Set<Integer> days, String skip, Due due, long now, ZoneId z) {
        if (!on) return new Step(0, null, 0);
        Step next = next(h, m, days, skip, now, z);
        if (due == null || due.h != h || due.m != m || due.day.equals(skip)) return next;
        if (now < SANE) return new Step(next.at, due, 0); // keep the plan until the clock is right again
        long t = time(due, z);
        if (t == 0 || !(days.isEmpty() || days.contains(LocalDate.parse(due.day).getDayOfWeek().getValue()))) return next;
        if (t > now) return days.isEmpty() && t - now <= FAR ? new Step(t, due, 0) : next;
        long ring = soon(t, now, due.ring);
        if (ring > 0) return new Step(ring, new Due(due.day, h, m, ring), 0);
        return days.isEmpty() ? new Step(0, null, t) : new Step(next.at, next.due, t);
    }

    private static Step next(int h, int m, Set<Integer> days, String skip, long now, ZoneId z) {
        LocalDate today = Instant.ofEpochMilli(now).atZone(z).toLocalDate();
        for (int i = 0; i < 9; i++) {
            Due d = new Due(today.plusDays(i).toString(), h, m, 0);
            long t = time(d, z);
            if (t > now && !d.day.equals(skip) && (days.isEmpty() || days.contains(today.plusDays(i).getDayOfWeek().getValue()))) return new Step(t, d, 0);
        }
        return new Step(0, null, 0);
    }

    /** 0 if what was saved makes no sense. */
    private static long time(Due d, ZoneId z) {
        try {
            return LocalDate.parse(d.day).atTime(d.h, d.m).atZone(z).toInstant().toEpochMilli();
        } catch (DateTimeException e) {
            return 0;
        }
    }

    /** Android says an alarm is due. False when that's a second call for one that has already rung (its plan is for a later day by then). */
    static boolean rings(Due due, long now, ZoneId z) { return due == null || time(due, z) <= now; }

    /** How long an alarm that began ringing at "began" may go on for, 0 if it's over. A clock that was put back starts it afresh. */
    static long left(long began, long now, long ringFor) {
        long gone = now - began;
        return gone < 0 ? ringFor : Math.max(0, ringFor - gone);
    }

    /** For something set for "at": then, or now if that was under an hour ago, or 0 if it's too late. already: the answer the last time it was asked. */
    static long soon(long at, long now, long already) {
        if (at > now) return at;
        if (now - at >= LATE) return 0;
        return already > now ? already : now + SOON;
    }
}
