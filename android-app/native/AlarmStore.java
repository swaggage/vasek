package com.vasek.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.UserManager;

import androidx.core.app.NotificationCompat;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Calendar;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Everything about alarms that lives on the phone: the saved list, when each one rings next, and what happened (for the app to read). When it rings is worked out in AlarmPlan. */
final class AlarmStore {
    private AlarmStore() {}

    static final String CH_ALARM = "vasek_alarm";
    static final String CH_CHECK = "vasek_check";
    static final String CH_TASK = "vasek_task";
    static final String CH_BED = "vasek_bed";
    static final String CH_KEEP = "vasek_keep";
    static final String CH_SNOOZE = "vasek_snooze";
    static final String CH_REST = "dingus_rest";
    static final String CH_PAY = "dingus_pay";

    static final String A_FIRE = "com.vasek.app.FIRE";
    static final String A_SNOOZE_FIRE = "com.vasek.app.SNOOZE_FIRE";
    static final String A_TEST = "com.vasek.app.TEST";
    static final String A_STILL = "com.vasek.app.STILL";      // an alarm should be ringing now: is it?
    static final String A_SNOOZE = "com.vasek.app.SNOOZE";
    static final String A_CHECK = "com.vasek.app.CHECK";
    static final String A_RECHECK = "com.vasek.app.RECHECK";
    static final String A_UP = "com.vasek.app.UP";
    static final String A_REMIND = "com.vasek.app.REMIND";
    static final String A_RDONE = "com.vasek.app.RDONE";      // "Done" on a task or habit reminder
    static final String A_RSNOOZE = "com.vasek.app.RSNOOZE";  // "Snooze" on a task or habit reminder

    static final String A_RACT = "com.vasek.app.RACT";        // "Move to today" or "Drop it" on yesterday's task
    static final String A_REST = "com.vasek.app.REST";        // a gym rest is over
    static final String A_BLOG = "com.vasek.app.BLOG";        // "Log it" on a card payment
    static final String A_BDROP = "com.vasek.app.BDROP";      // "Not this" on a card payment

    static final int N_CHECK = 4202;
    static final int N_SNOOZED = 4203;
    static final int N_REST = 4204;
    static final int N_MISSED = 4300; // to 4389

    static final long RING_FOR = 10 * 60 * 1000L; // stop ringing after 10 minutes with no answer
    static final long STILL_IN = 20000L;          // a ringing alarm that Android cuts off starts again within this long
    static final long CHECK_WINDOW = 100 * 1000L; // "Are you up?" waits this long before ringing again

    /** What an alarm needs to ring. Kept where the phone can read it after a restart, before anyone has unlocked it (Direct Boot). */
    private static final Set<String> EARLY = new HashSet<>(Arrays.asList("alarms", "scheduled", "due", "snoozed", "check", "checkat", "test", "events", "ringing"));

    /** Everything else (reminders, with the names of your tasks) stays in the ordinary storage, which only opens after the first unlock. */
    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("vasek_alarms", Context.MODE_PRIVATE);
    }

    static boolean unlocked(Context c) {
        UserManager u = c.getSystemService(UserManager.class);
        return u == null || u.isUserUnlocked();
    }

    private static SharedPreferences prefs(Context c, String key) { return EARLY.contains(key) ? early(c) : prefs(c); }

    private static synchronized SharedPreferences early(Context c) {
        SharedPreferences e = c.createDeviceProtectedStorageContext().getSharedPreferences("dingus_alarms_early", Context.MODE_PRIVATE);
        if (e.getBoolean("moved", false) || !unlocked(c)) return e;
        SharedPreferences old = prefs(c); // phone apps up to build 26 kept everything together: move the alarms over, once
        SharedPreferences.Editor to = e.edit(), from = old.edit();
        for (String k : EARLY) {
            Object v = old.getAll().get(k);
            if (v instanceof String) to.putString(k, (String) v);
            else if (v instanceof Set) to.putStringSet(k, new HashSet<>(old.getStringSet(k, new HashSet<>())));
            from.remove(k);
        }
        if (to.putBoolean("moved", true).commit()) from.commit();
        return e;
    }

    static JSONArray arr(Context c, String key) {
        try {
            return new JSONArray(prefs(c, key).getString(key, "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    static void putArr(Context c, String key, JSONArray a) {
        prefs(c, key).edit().putString(key, a.toString()).commit();
    }

    static JSONObject obj(Context c, String key) {
        String s = prefs(c, key).getString(key, null);
        if (s == null) return null;
        try {
            return new JSONObject(s);
        } catch (JSONException e) {
            return null;
        }
    }

    static void putObj(Context c, String key, JSONObject o) {
        if (o == null) prefs(c, key).edit().remove(key).commit();
        else prefs(c, key).edit().putString(key, o.toString()).commit();
    }

    static JSONObject find(JSONArray a, String id) {
        if (a == null || id == null) return null;
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o != null && id.equals(o.optString("id"))) return o;
        }
        return null;
    }

    static JSONObject alarm(Context c, String id) {
        return find(arr(c, "alarms"), id);
    }

    /** Dingus is in Russian (the website says so with the widget's text). */
    static boolean ru(Context c) {
        return unlocked(c) && c.getSharedPreferences("vasek_widget", Context.MODE_PRIVATE).getString("json", "").contains("\"ru\":1");
    }

    /* ---------- how an alarm stops: tap, hold, swipe or a challenge ---------- */

    /** The answer for the day it rings: "we" holds the weekend's when it differs. Only a challenge has a task. */
    static JSONObject how(JSONObject a) {
        JSONObject we = a.optJSONObject("we");
        int d = Calendar.getInstance().get(Calendar.DAY_OF_WEEK);
        try {
            if (we != null && (d == Calendar.SATURDAY || d == Calendar.SUNDAY)) {
                for (String k : new String[]{"stop", "task", "lvl"}) if (we.has(k)) a.put(k, we.get(k));
            }
            String stop = a.optString("stop", "");
            if (!stop.isEmpty() && !"chal".equals(stop)) a.put("task", "none");
        } catch (JSONException ignored) {
        }
        return a;
    }

    /** Before ringing again (after a snooze, or the wake-up check): how it stops may have been changed since. */
    static JSONObject fresh(Context c, JSONObject a) {
        JSONObject now = a == null ? null : alarm(c, a.optString("id"));
        if (now == null) return a;
        try {
            for (String k : new String[]{"stop", "task", "lvl", "we"}) { if (now.has(k)) a.put(k, now.get(k)); else a.remove(k); }
        } catch (JSONException ignored) {
        }
        return a;
    }

    static boolean taps(JSONObject a) {
        String stop = a.optString("stop", "");
        return "none".equals(a.optString("task", "none")) && (stop.isEmpty() || "tap".equals(stop));
    }

    static boolean repeats(JSONObject a) {
        JSONArray d = a.optJSONArray("days");
        return d != null && d.length() > 0;
    }

    static String ymd(Calendar c) {
        return String.format(Locale.UK, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }

    static String hhmm(long ms) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(ms);
        return String.format(Locale.UK, "%02d:%02d", c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE));
    }

    /** When this alarm rings, given the day it was planned for (see AlarmPlan). Days are 1 = Monday ... 7 = Sunday, none = once. */
    private static AlarmPlan.Step plan(JSONObject a, AlarmPlan.Due due, long now) {
        Set<Integer> days = new HashSet<>();
        JSONArray d = a.optJSONArray("days");
        if (d != null) for (int i = 0; i < d.length(); i++) days.add(d.optInt(i));
        return AlarmPlan.step(a.optBoolean("on"), a.optInt("h", 7), a.optInt("m", 0), days, a.optString("skip", ""), due, now, ZoneId.systemDefault());
    }

    private static AlarmPlan.Due due(JSONObject all, String id) {
        JSONObject o = all == null ? null : all.optJSONObject(id);
        return o == null ? null : new AlarmPlan.Due(o.optString("d"), o.optInt("h"), o.optInt("m"), o.optLong("r"));
    }

    /** Android says this alarm is due. False if it has already rung: the same call can come twice when the clock changes. */
    static synchronized boolean take(Context c, String id) {
        JSONObject all = obj(c, "due");
        if (!AlarmPlan.rings(due(all, id), System.currentTimeMillis(), ZoneId.systemDefault())) return false;
        if (all != null) { all.remove(id); putObj(c, "due", all); }
        return true;
    }

    /* ---------- scheduling with Android ---------- */

    static PendingIntent pi(Context c, String action, String id, int flags) {
        Intent i = new Intent(c, AlarmReceiver.class)
            .setAction(action)
            .setData(Uri.parse("vasek-alarm://" + action.substring(action.lastIndexOf('.') + 1).toLowerCase(Locale.UK) + "/" + Uri.encode(id == null ? "x" : id)));
        return PendingIntent.getBroadcast(c, 0, i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    static PendingIntent upd(Context c, String action, String id) {
        return pi(c, action, id, PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static PendingIntent openApp(Context c, String url, int code) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url), c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, code, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static boolean exactOk(Context c) {
        if (Build.VERSION.SDK_INT < 31) return true;
        AlarmManager am = c.getSystemService(AlarmManager.class);
        return am != null && am.canScheduleExactAlarms();
    }

    /** An alarm clock: rings at the exact minute, wakes the phone, and shows the clock icon in the status bar. */
    static void setClock(Context c, long at, PendingIntent op) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am == null) return;
        try {
            if (!exactOk(c)) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, op);
                return;
            }
            am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, openApp(c, "vasek://alarm", 1)), op);
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, op);
        }
    }

    /** An exact timer with no clock icon (reminders, the wake-up check). */
    static void setQuiet(Context c, long at, PendingIntent op) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am == null) return;
        try {
            if (exactOk(c)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, op);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, op);
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, op);
        }
    }

    static void cancel(Context c, String action, String id) {
        PendingIntent p = pi(c, action, id, PendingIntent.FLAG_NO_CREATE);
        if (p == null) return;
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am != null) am.cancel(p);
        p.cancel();
    }

    /**
     * Puts every alarm that is on into Android's alarm list, and takes out ones that were removed. One that was due while the
     * phone was off rings now if that was under an hour ago; otherwise a notification says it was missed. Returns the soonest.
     */
    static synchronized long scheduleAll(Context c) {
        JSONArray list = arr(c, "alarms");
        JSONObject due = obj(c, "due"), plans = new JSONObject();
        long now = System.currentTimeMillis(), soonest = 0;
        Set<String> want = new HashSet<>();
        for (int i = 0; i < list.length(); i++) {
            JSONObject a = list.optJSONObject(i);
            if (a == null) continue;
            String id = a.optString("id");
            AlarmPlan.Step s = plan(a, due(due, id), now);
            if (s.due != null) {
                try {
                    plans.put(id, new JSONObject().put("d", s.due.day).put("h", s.due.h).put("m", s.due.m).put("r", s.due.ring));
                } catch (JSONException ignored) {
                }
            }
            if (s.at > 0) {
                setClock(c, s.at, upd(c, A_FIRE, id));
                want.add(id);
                if (soonest == 0 || s.at < soonest) soonest = s.at;
            }
            if (s.missed > 0) {
                event(c, "missed", id, 0);
                turnOffIfOnce(c, id);
                sayMissed(c, a, s.missed);
            }
        }
        putObj(c, "due", plans);
        SharedPreferences e = prefs(c, "scheduled");
        for (String old : new HashSet<>(e.getStringSet("scheduled", new HashSet<>()))) {
            if (!want.contains(old)) cancel(c, A_FIRE, old);
        }
        e.edit().putStringSet("scheduled", want).commit();
        JSONObject s = obj(c, "snoozed");
        if (s != null) {
            long until = s.optLong("until"), at = AlarmPlan.soon(until, now, s.optLong("ring"));
            if (at > 0) {
                setClock(c, at, upd(c, A_SNOOZE_FIRE, s.optString("id")));
                if (at != until) {
                    try {
                        putObj(c, "snoozed", s.put("ring", at));
                    } catch (JSONException ignored) {
                    }
                }
            } else {
                putObj(c, "snoozed", null);
                cancelNote(c, N_SNOOZED);
                JSONObject a = s.optJSONObject("alarm");
                if (a != null && !"test".equals(s.optString("id"))) {
                    event(c, "missed", s.optString("id"), s.optInt("n"));
                    sayMissed(c, a, until);
                }
            }
        }
        return soonest;
    }

    private static void sayMissed(Context c, JSONObject a, long at) {
        boolean ru = a.optInt("ru", 0) == 1;
        Calendar k = Calendar.getInstance();
        k.setTimeInMillis(at);
        String when = hhmm(at) + (ymd(k).equals(ymd(Calendar.getInstance())) ? "" : String.format(Locale.UK, " (%02d/%02d)", k.get(Calendar.DAY_OF_MONTH), k.get(Calendar.MONTH) + 1)), label = a.optString("label", "");
        notify(c, N_MISSED + Math.abs(a.optString("id").hashCode() % 90), note(c, CH_TASK, R.drawable.ic_stat_alarm, ru ? "Пропущен будильник на " + when : "You missed your " + when + " alarm",
            (label.isEmpty() ? "" : label + ". ") + (ru ? "Телефон был выключен или Dingus был остановлен." : "Your phone was off, or Dingus had been stopped."))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setContentIntent(openApp(c, "vasek://alarm", 4)).build());
    }

    /* ---------- an alarm Android cuts off ---------- */

    /**
     * Android can close Dingus in the middle of an alarm (Google Play services restarting is enough), and doesn't start it
     * again. So while one rings, it is written down here, and an alarm clock is always set for a few seconds ahead.
     * AlarmService keeps pushing that one back. If it ever goes off, the ringing has died, and stillRinging starts it again.
     */
    static void ringing(Context c, JSONObject a, int n, String why, long began) {
        try {
            putObj(c, "ringing", new JSONObject().put("alarm", a).put("n", n).put("why", why).put("began", began));
        } catch (JSONException ignored) {
        }
        pushBack(c);
    }

    static void pushBack(Context c) { setClock(c, System.currentTimeMillis() + STILL_IN, upd(c, A_STILL, "ring")); }

    /** Stopped, snoozed, or nobody answered. */
    static void rangOut(Context c) {
        cancel(c, A_STILL, "ring");
        putObj(c, "ringing", null);
    }

    static void stillRinging(Context c) {
        JSONObject r = obj(c, "ringing"), a = r == null ? null : r.optJSONObject("alarm");
        if (a == null || AlarmService.self != null) return;
        long began = r.optLong("began");
        if (AlarmPlan.left(began, System.currentTimeMillis(), RING_FOR) > 0) {
            AlarmService.start(c, a, r.optInt("n"), r.optString("why"), began);
        } else {
            rangOut(c);
            unanswered(c, a, r.optInt("n"));
        }
    }

    /** After a restart, or an update of the phone app, Android has forgotten the alarm clock above. */
    static void restoreRinging(Context c) {
        if (obj(c, "ringing") != null && AlarmService.self == null) setClock(c, System.currentTimeMillis() + AlarmPlan.SOON, upd(c, A_STILL, "ring"));
    }

    /* ---------- "Are you up?" ---------- */

    /** ring: false for the question itself, true for ringing again because nobody answered it. The time is saved, so a restart can't lose it. */
    static void setCheck(Context c, String id, long at, boolean ring) {
        try {
            putObj(c, "checkat", new JSONObject().put("id", id).put("at", at).put("ring", ring));
        } catch (JSONException ignored) {
        }
        if (ring) setClock(c, at, upd(c, A_RECHECK, "check"));
        else setQuiet(c, at, upd(c, A_CHECK, id));
    }

    /** After a restart Android has forgotten it. */
    static synchronized void restoreCheck(Context c) {
        JSONObject k = obj(c, "checkat");
        if (k == null || obj(c, "check") == null) return;
        long at = AlarmPlan.soon(k.optLong("at"), System.currentTimeMillis(), 0);
        if (at > 0) setCheck(c, k.optString("id"), at, k.optBoolean("ring"));
        else dropCheck(c);
    }

    static void dropCheck(Context c) {
        putObj(c, "check", null);
        putObj(c, "checkat", null);
    }

    static synchronized void scheduleReminders(Context c) {
        JSONArray items = arr(c, "reminders"), snz = arr(c, "rsnooze"), keepSnz = new JSONArray();
        long now = System.currentTimeMillis();
        Set<String> want = new HashSet<>();
        for (int i = 0; i < items.length(); i++) {
            JSONObject it = items.optJSONObject(i);
            if (it == null) continue;
            long at = it.optLong("at");
            String id = it.optString("id");
            if (at > now && !id.isEmpty()) {
                setQuiet(c, at, upd(c, A_REMIND, id));
                want.add(id);
            }
        }
        for (int i = 0; i < snz.length(); i++) { // reminders you snoozed from the notification
            JSONObject it = snz.optJSONObject(i);
            if (it == null) continue;
            long at = it.optLong("at");
            String id = it.optString("id");
            if (at > now - 6 * 3600000L && !id.isEmpty()) { // a snooze missed while the phone was off still comes, late
                setQuiet(c, Math.max(at, now + 2000), upd(c, A_REMIND, id));
                want.add(id); keepSnz.put(it);
            }
        }
        putArr(c, "rsnooze", keepSnz);
        if (!prefs(c).contains("rsince")) prefs(c).edit().putLong("rsince", now).commit(); // missed reminders count from here on
        for (String old : new HashSet<>(prefs(c).getStringSet("rscheduled", new HashSet<>()))) {
            if (!want.contains(old)) cancel(c, A_REMIND, old);
        }
        prefs(c).edit().putStringSet("rscheduled", want).commit();
    }

    /* ---------- the buttons on a reminder: Done and Snooze, without opening Dingus ---------- */

    static int noteId(String key) { return 5000 + Math.abs(key.hashCode() % 100000); }

    static String refKey(JSONObject it) {
        JSONObject r = it == null ? null : it.optJSONObject("ref");
        return r == null ? "" : r.optString("k") + "|" + r.optString("id") + "|" + r.optString("d");
    }

    /** Reminders that came while the phone was off (at most the last 12 hours, newest 5): shown once it's back on. */
    static synchronized List<String> missedReminders(Context c) {
        long now = System.currentTimeMillis(), from = Math.max(now - 12 * 3600000L, prefs(c).getLong("rsince", now));
        Set<String> fired = new HashSet<>(prefs(c).getStringSet("rfired", new HashSet<>()));
        JSONArray items = arr(c, "reminders");
        List<String> out = new ArrayList<>();
        for (int i = 0; i < items.length(); i++) {
            JSONObject it = items.optJSONObject(i);
            if (it == null || "sleep".equals(it.optString("kind"))) continue;
            long at = it.optLong("at");
            if (at <= now && at > from && !fired.contains(it.optString("id"))) out.add(it.optString("id"));
        }
        return out.size() > 5 ? out.subList(out.size() - 5, out.size()) : out;
    }

    static synchronized void fired(Context c, String id) {
        Set<String> f = new HashSet<>();
        JSONArray items = arr(c, "reminders");
        for (String x : prefs(c).getStringSet("rfired", new HashSet<>())) if (find(items, x) != null) f.add(x); // only ones still on the list matter
        f.add(id);
        prefs(c).edit().putStringSet("rfired", f).commit();
    }

    /** Remembers a reminder once it has been shown, so its buttons still work after the app has replaced the list. */
    static synchronized void rememberShown(Context c, JSONObject it, String key) {
        JSONArray a = arr(c, "rshown"), keep = new JSONArray();
        for (int i = 0; i < a.length(); i++) { JSONObject x = a.optJSONObject(i); if (x != null && !key.equals(x.optString("key"))) keep.put(x); }
        try { JSONObject x = new JSONObject(it.toString()); x.put("key", key); keep.put(x); } catch (JSONException ignored) { }
        while (keep.length() > 40) keep.remove(0);
        putArr(c, "rshown", keep);
    }

    static JSONObject shown(Context c, String key) {
        JSONArray a = arr(c, "rshown");
        for (int i = a.length() - 1; i >= 0; i--) { JSONObject x = a.optJSONObject(i); if (x != null && key.equals(x.optString("key"))) return x; }
        return null;
    }

    /** True when Done was already pressed for the same task or habit on the same day (and the app hasn't caught up yet). */
    static boolean doneAlready(Context c, JSONObject it) {
        String k = refKey(it);
        if (k.isEmpty()) return false;
        JSONArray a = arr(c, "events");
        for (int i = 0; i < a.length(); i++) {
            JSONObject e = a.optJSONObject(i);
            if (e != null && ("rdone".equals(e.optString("type")) || "ract".equals(e.optString("type"))) && k.equals(e.optString("k") + "|" + e.optString("ref") + "|" + e.optString("d"))) return true;
        }
        return false;
    }

    static synchronized void dropSnoozes(Context c, String key) {
        JSONArray a = arr(c, "rsnooze"), keep = new JSONArray();
        for (int i = 0; i < a.length(); i++) {
            JSONObject x = a.optJSONObject(i);
            if (x == null) continue;
            if (key.equals(x.optString("orig"))) cancel(c, A_REMIND, x.optString("id")); else keep.put(x);
        }
        putArr(c, "rsnooze", keep);
    }

    /** Done: the notification goes, and the app ticks it off (straight away if it's running, otherwise when it next opens). */
    static synchronized void reminderDone(Context c, String key) { answer(c, key, "rdone", null); }

    /** Move to today, or Drop it, on yesterday's task ("today:<key>" or "drop:<key>"). The app offers Undo when it next opens. */
    static synchronized void reminderAct(Context c, String arg) {
        int cut = arg.indexOf(':');
        if (cut > 0) answer(c, arg.substring(cut + 1), "ract", arg.substring(0, cut));
    }

    private static void answer(Context c, String key, String type, String what) {
        cancelNote(c, noteId(key));
        dropSnoozes(c, key);
        JSONObject it = shown(c, key);
        JSONObject r = it == null ? null : it.optJSONObject("ref");
        if (r == null) return;
        try {
            JSONObject e = new JSONObject();
            e.put("type", type); if (what != null) e.put("a", what); e.put("id", key); e.put("at", System.currentTimeMillis()); e.put("snoozes", 0);
            e.put("k", r.optString("k")); e.put("ref", r.optString("id")); e.put("d", r.optString("d"));
            JSONArray a = arr(c, "events"); a.put(e);
            while (a.length() > 200) a.remove(0);
            putArr(c, "events", a);
        } catch (JSONException ignored) { }
        MainActivity.nudge();
    }

    /** Snooze: the notification goes and comes back in a few minutes. */
    static synchronized void reminderSnooze(Context c, String arg) {
        int cut = arg.indexOf(':');
        if (cut < 1) return;
        int mins; try { mins = Integer.parseInt(arg.substring(0, cut)); } catch (NumberFormatException e) { return; }
        String key = arg.substring(cut + 1);
        cancelNote(c, noteId(key));
        JSONObject it = shown(c, key);
        if (it == null) return;
        dropSnoozes(c, key);
        try {
            JSONObject z = new JSONObject(it.toString());
            long at = System.currentTimeMillis() + Math.max(1, Math.min(24 * 60, mins)) * 60000L;
            z.put("id", "z" + key); z.put("orig", key); z.put("at", at); z.remove("key");
            JSONArray a = arr(c, "rsnooze"); a.put(z); putArr(c, "rsnooze", a);
            setQuiet(c, at, upd(c, A_REMIND, "z" + key));
        } catch (JSONException ignored) { }
    }

    /** The app sends which tasks and habits are still to do; a snoozed reminder for anything ticked off since is dropped. */
    static synchronized void keepOpenSnoozes(Context c, JSONArray open) {
        Set<String> ok = new HashSet<>();
        for (int i = 0; open != null && i < open.length(); i++) ok.add(open.optString(i));
        JSONArray a = arr(c, "rsnooze"), keep = new JSONArray();
        for (int i = 0; i < a.length(); i++) {
            JSONObject x = a.optJSONObject(i);
            if (x == null) continue;
            String k = refKey(x);
            if (k.isEmpty() || ok.contains(k)) keep.put(x); else cancel(c, A_REMIND, x.optString("id"));
        }
        putArr(c, "rsnooze", keep);
    }

    /* ---------- what happened, for the app to pick up ---------- */

    static synchronized void event(Context c, String type, String id, int snoozes) {
        try {
            JSONObject e = new JSONObject();
            e.put("type", type);
            e.put("id", id);
            e.put("at", System.currentTimeMillis());
            e.put("snoozes", snoozes);
            JSONArray a = arr(c, "events");
            a.put(e);
            while (a.length() > 200) a.remove(0);
            putArr(c, "events", a);
        } catch (JSONException ignored) {
        }
    }

    static synchronized void clearEvents(Context c, long upTo) {
        JSONArray a = arr(c, "events"), keep = new JSONArray();
        for (int i = 0; i < a.length(); i++) {
            JSONObject e = a.optJSONObject(i);
            if (e != null && e.optLong("at") > upTo) keep.put(e);
        }
        putArr(c, "events", keep);
    }

    static boolean offPending(Context c, String id) {
        JSONArray a = arr(c, "events");
        for (int i = 0; i < a.length(); i++) {
            JSONObject e = a.optJSONObject(i);
            if (e != null && "off".equals(e.optString("type")) && id.equals(e.optString("id"))) return true;
        }
        return false;
    }

    /** A one-off alarm turns itself off once it has rung, like Google Clock. */
    static synchronized void turnOffIfOnce(Context c, String id) {
        JSONArray list = arr(c, "alarms");
        JSONObject a = find(list, id);
        if (a == null || repeats(a) || !a.optBoolean("on")) return;
        try {
            a.put("on", false);
        } catch (JSONException ignored) {
        }
        putArr(c, "alarms", list);
        event(c, "off", id, 0);
    }

    /* ---------- notifications ---------- */

    static void channels(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        List<NotificationChannel> L = new ArrayList<>();
        NotificationChannel al = new NotificationChannel(CH_ALARM, "Alarms", NotificationManager.IMPORTANCE_HIGH);
        al.setDescription("Shows when an alarm is ringing. Dingus plays the sound itself.");
        al.setSound(null, null);
        al.enableVibration(false);
        al.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        L.add(al);
        NotificationChannel ck = new NotificationChannel(CH_CHECK, "Are you up? checks", NotificationManager.IMPORTANCE_HIGH);
        ck.setDescription("The wake-up check a few minutes after you stop an alarm.");
        ck.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION),
            new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        ck.enableVibration(true);
        ck.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        L.add(ck);
        NotificationChannel sn = new NotificationChannel(CH_SNOOZE, "Snoozed alarms", NotificationManager.IMPORTANCE_LOW);
        sn.setDescription("Shows while an alarm is snoozed, with a button to say you're up.");
        sn.setShowBadge(false);
        L.add(sn);
        NotificationChannel tk = new NotificationChannel(CH_TASK, "Task reminders", NotificationManager.IMPORTANCE_HIGH);
        tk.setDescription("Before a task with a time starts.");
        L.add(tk);
        NotificationChannel bd = new NotificationChannel(CH_BED, "Bedtime reminders", NotificationManager.IMPORTANCE_HIGH);
        bd.setDescription("Wind-down and lights-out reminders.");
        L.add(bd);
        NotificationChannel rs = new NotificationChannel(CH_REST, "Gym rest timer", NotificationManager.IMPORTANCE_HIGH);
        rs.setDescription("When your rest between sets is over and Dingus isn't on screen.");
        rs.enableVibration(true);
        rs.setVibrationPattern(new long[]{0, 250, 120, 250, 120, 400});
        rs.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        L.add(rs);
        NotificationChannel py = new NotificationChannel(CH_PAY, "Card payments to log", NotificationManager.IMPORTANCE_DEFAULT);
        py.setDescription("Asks \"Log £4.50 at Tesco?\" after a payment, if you switched that on.");
        py.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        L.add(py);
        NotificationChannel kp = new NotificationChannel(CH_KEEP, "Sounds and focus timer", NotificationManager.IMPORTANCE_LOW);
        kp.setDescription("Keeps sleep sounds and the focus timer going with the screen off.");
        kp.setShowBadge(false);
        L.add(kp);
        nm.createNotificationChannels(L);
    }

    static void notify(Context c, int id, Notification n) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        try {
            nm.notify(id, n);
        } catch (SecurityException ignored) { // notifications not allowed
        }
    }

    static void cancelNote(Context c, int id) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm != null) nm.cancel(id);
    }

    static NotificationCompat.Builder note(Context c, String channel, int icon, String title, String text) {
        channels(c);
        return new NotificationCompat.Builder(c, channel)
            .setSmallIcon(icon)
            .setColor(0xFFFFC23D)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text));
    }

    static boolean canSnooze(JSONObject a, int n) {
        int snz = a.optInt("snz", 10), max = a.optInt("snzMax", 3);
        return snz > 0 && (max == 0 || n < max);
    }

    /* ---------- the gym rest timer ---------- */

    /** Rings once at "at" unless Dingus is on screen then (it makes its own sound). 0 cancels it. */
    static synchronized void rest(Context c, long at, String title, String text) {
        cancel(c, A_REST, "rest");
        cancelNote(c, N_REST);
        putObj(c, "rest", null);
        if (at <= System.currentTimeMillis()) return;
        try {
            putObj(c, "rest", new JSONObject().put("at", at).put("title", title).put("text", text));
        } catch (JSONException ignored) {
        }
        setQuiet(c, at, upd(c, A_REST, "rest"));
    }

    static void restOver(Context c) {
        JSONObject r = obj(c, "rest");
        putObj(c, "rest", null);
        if (r == null || MainActivity.visible || System.currentTimeMillis() - r.optLong("at") > 10 * 60000L) return;
        notify(c, N_REST, note(c, CH_REST, R.drawable.ic_stat_vasek, r.optString("title", "Rest over"), r.optString("text", ""))
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setDefaults(Notification.DEFAULT_ALL)
            .setAutoCancel(true)
            .setTimeoutAfter(5 * 60000L)
            .setContentIntent(openApp(c, "vasek://gym", 6)).build());
    }

    static boolean channelOn(Context c, String id) {
        if (Build.VERSION.SDK_INT < 26) return true;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel ch = nm == null ? null : nm.getNotificationChannel(id);
        return ch == null || ch.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    /* ---------- answering an alarm ---------- */

    /** Stop: records the wake-up time, starts the "Are you up?" timer if set, and lines up the next alarm. */
    static void dismiss(Context c) {
        JSONObject a = AlarmService.current;
        int n = AlarmService.snoozes;
        String why = AlarmService.why;
        AlarmService.stop(c);
        if (a == null) return;
        String id = a.optString("id");
        putObj(c, "snoozed", null);
        cancel(c, A_SNOOZE_FIRE, id);
        cancelNote(c, N_SNOOZED);
        if ("test".equals(id)) return;
        if (!"recheck".equals(why)) {
            event(c, "dismiss", id, n);
            int chk = a.optInt("chk", 0);
            if (chk > 0) {
                putObj(c, "check", a);
                setCheck(c, id, System.currentTimeMillis() + chk * 60000L, false);
            }
        }
        scheduleAll(c);
    }

    static void snooze(Context c) {
        JSONObject a = AlarmService.current;
        int n = AlarmService.snoozes;
        if (a == null) {
            AlarmService.stop(c);
            return;
        }
        if (!canSnooze(a, n)) return; // the alarm screen hides Snooze when none are left
        AlarmService.stop(c);
        String id = a.optString("id");
        long until = System.currentTimeMillis() + a.optInt("snz", 10) * 60000L;
        try {
            JSONObject s = new JSONObject();
            s.put("id", id);
            s.put("until", until);
            s.put("n", n + 1);
            s.put("alarm", a);
            putObj(c, "snoozed", s);
        } catch (JSONException ignored) {
        }
        setClock(c, until, upd(c, A_SNOOZE_FIRE, id));
        if (!"test".equals(id)) event(c, "snooze", id, n + 1);
        String label = a.optString("label", "");
        NotificationCompat.Builder b = note(c, CH_SNOOZE, R.drawable.ic_stat_alarm, "Snoozed until " + hhmm(until),
            (label.isEmpty() ? "" : label + ". ") + "Up already? Tap “I’m up” to stop it and log your wake-up time.")
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setContentIntent(openApp(c, "vasek://alarm", 2))
            .addAction(0, "I’m up", upd(c, A_UP, "snoozed"));
        notify(c, N_SNOOZED, b.build());
    }

    /** "I'm up" from the snooze or wake-up check notification. */
    static void up(Context c) {
        cancel(c, A_RECHECK, "check");
        cancel(c, A_CHECK, "check");
        JSONObject chk = obj(c, "check");
        if (chk != null) cancel(c, A_CHECK, chk.optString("id"));
        dropCheck(c);
        cancelNote(c, N_CHECK);
        JSONObject s = obj(c, "snoozed");
        if (s != null) {
            String id = s.optString("id");
            cancel(c, A_SNOOZE_FIRE, id);
            putObj(c, "snoozed", null);
            if (!"test".equals(id)) event(c, "dismiss", id, s.optInt("n"));
            JSONObject a = s.optJSONObject("alarm");
            if (a != null && a.optInt("chk", 0) > 0 && !"test".equals(id)) {
                putObj(c, "check", a);
                setCheck(c, id, System.currentTimeMillis() + a.optInt("chk", 0) * 60000L, false);
            }
        }
        cancelNote(c, N_SNOOZED);
        scheduleAll(c);
    }

    static void missed(Context c) {
        JSONObject a = AlarmService.current;
        AlarmService.stop(c);
        if (a == null) return;
        unanswered(c, a, AlarmService.snoozes);
        scheduleAll(c);
    }

    /** Nobody stopped or snoozed it: it rang for 10 minutes, or another alarm took over. */
    static void unanswered(Context c, JSONObject a, int n) {
        if (!"test".equals(a.optString("id"))) event(c, "missed", a.optString("id"), n);
    }
}
