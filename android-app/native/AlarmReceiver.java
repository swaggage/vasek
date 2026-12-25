package com.vasek.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;

import androidx.core.app.NotificationCompat;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Android calls this when an alarm or reminder is due, after the phone restarts, and when the clock or time zone changes. */
public class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent in) {
        String act = in.getAction();
        if (act == null) return;
        Uri data = in.getData();
        String id = data == null ? null : Uri.decode(data.getLastPathSegment());
        switch (act) {
            case Intent.ACTION_LOCKED_BOOT_COMPLETED: // the phone has restarted, and nobody has unlocked it yet: only the alarms can be read
                AlarmStore.scheduleAll(c);
                AlarmStore.restoreCheck(c);
                AlarmStore.restoreRinging(c);
                break;
            case Intent.ACTION_BOOT_COMPLETED: // the first unlock after that
            case Intent.ACTION_MY_PACKAGE_REPLACED:
                AlarmStore.scheduleAll(c);
                AlarmStore.restoreCheck(c);
                AlarmStore.restoreRinging(c);
                if (!AlarmStore.unlocked(c)) break;
                for (String m : AlarmStore.missedReminders(c)) remind(c, m, true);
                AlarmStore.scheduleReminders(c);
                IconShortcuts.show(c); // an update from the time they were fixed starts with none
                break;
            case Intent.ACTION_TIME_CHANGED:
            case Intent.ACTION_TIMEZONE_CHANGED:
            case "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED":
                AlarmStore.scheduleAll(c);
                if (AlarmStore.unlocked(c)) AlarmStore.scheduleReminders(c);
                break;
            case AlarmStore.A_FIRE: {
                JSONObject a = AlarmStore.alarm(c, id);
                if (a != null && a.optBoolean("on") && AlarmStore.take(c, id)) {
                    AlarmStore.turnOffIfOnce(c, id);
                    AlarmService.start(c, a, 0, "fire");
                }
                AlarmStore.scheduleAll(c); // lines up the next one
                break;
            }
            case AlarmStore.A_SNOOZE_FIRE: {
                JSONObject s = AlarmStore.obj(c, "snoozed");
                if (s == null || id == null || !id.equals(s.optString("id"))) break;
                AlarmStore.putObj(c, "snoozed", null);
                AlarmStore.cancelNote(c, AlarmStore.N_SNOOZED);
                JSONObject a = AlarmStore.fresh(c, s.optJSONObject("alarm"));
                if (a != null) AlarmService.start(c, a, s.optInt("n"), "snooze");
                break;
            }
            case AlarmStore.A_TEST: {
                JSONObject a = AlarmStore.obj(c, "test");
                AlarmStore.putObj(c, "test", null);
                if (a != null) AlarmService.start(c, a, 0, "test");
                break;
            }
            case AlarmStore.A_STILL:
                AlarmStore.stillRinging(c);
                break;
            case AlarmStore.A_SNOOZE:
                AlarmStore.snooze(c);
                break;
            case AlarmStore.A_CHECK: {
                if (AlarmStore.obj(c, "check") == null) break;
                NotificationCompat.Builder b = AlarmStore.note(c, AlarmStore.CH_CHECK, R.drawable.ic_stat_alarm, "Are you up?",
                        "Tap “I’m up”. If you don’t, your alarm rings again in 100 seconds.")
                    .setPriority(NotificationCompat.PRIORITY_MAX)
                    .setCategory(NotificationCompat.CATEGORY_ALARM)
                    .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                    .setAutoCancel(true)
                    .setTimeoutAfter(AlarmStore.CHECK_WINDOW)
                    .setContentIntent(AlarmStore.upd(c, AlarmStore.A_UP, "check-tap"))
                    .addAction(0, "I’m up", AlarmStore.upd(c, AlarmStore.A_UP, "check"));
                AlarmStore.notify(c, AlarmStore.N_CHECK, b.build());
                AlarmStore.setCheck(c, id, System.currentTimeMillis() + AlarmStore.CHECK_WINDOW, true);
                break;
            }
            case AlarmStore.A_RECHECK: {
                JSONObject a = AlarmStore.fresh(c, AlarmStore.obj(c, "check"));
                AlarmStore.dropCheck(c);
                AlarmStore.cancelNote(c, AlarmStore.N_CHECK);
                if (a == null) break;
                try {
                    a.put("snz", 0); // no snoozing this time
                    a.put("ramp", false);
                    a.put("label", "You didn’t say you were up");
                } catch (JSONException ignored) {
                }
                AlarmService.start(c, a, 0, "recheck");
                break;
            }
            case AlarmStore.A_UP:
                AlarmStore.up(c);
                break;
            case AlarmStore.A_REMIND:
                remind(c, id, false);
                break;
            case AlarmStore.A_RDONE:
                if (id != null) AlarmStore.reminderDone(c, id);
                break;
            case AlarmStore.A_RSNOOZE:
                if (id != null) AlarmStore.reminderSnooze(c, id);
                break;
            case AlarmStore.A_RACT:
                if (id != null) AlarmStore.reminderAct(c, id);
                break;
            case AlarmStore.A_REST:
                AlarmStore.restOver(c);
                break;
            case AlarmStore.A_BLOG:
                if (id != null) BankListener.logIt(c, id);
                break;
            case AlarmStore.A_BDROP:
                if (id != null) BankListener.drop(c, id);
                break;
            default:
                break;
        }
    }

    private void remind(Context c, String id, boolean late) {
        if (id == null) return;
        JSONObject it = AlarmStore.find(AlarmStore.arr(c, "reminders"), id);
        if (it == null) it = AlarmStore.find(AlarmStore.arr(c, "rsnooze"), id); // one you snoozed
        if (it == null || AlarmStore.doneAlready(c, it)) return;
        AlarmStore.fired(c, id);
        String text = it.optString("text", "");
        if (late && it.optBoolean("timed")) text = (AlarmStore.ru(c) ? "Телефон был выключен в " : "Your phone was off at ") + AlarmStore.hhmm(it.optLong("at"));
        String key = it.optString("orig", id); // a snoozed one replaces the notification it came from
        boolean bed = "sleep".equals(it.optString("kind"));
        String url = bed ? (key.startsWith("lo") ? "vasek://sleepnow" : "vasek://sleep") : "vasek://open";
        NotificationCompat.Builder b = AlarmStore.note(c, bed ? AlarmStore.CH_BED : AlarmStore.CH_TASK, R.drawable.ic_stat_vasek,
                it.optString("title", "Dingus"), text)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(bed ? NotificationCompat.CATEGORY_REMINDER : NotificationCompat.CATEGORY_EVENT)
            .setAutoCancel(true)
            .setContentIntent(AlarmStore.openApp(c, url, 100 + Math.abs(key.hashCode() % 1000)));
        JSONArray acts = it.optJSONArray("acts"); // buttons the app asked for: Done, Snooze 10 min, Snooze 1 hour
        for (int i = 0; acts != null && i < acts.length() && i < 3; i++) {
            JSONArray a = acts.optJSONArray(i);
            if (a == null) continue;
            String what = a.optString(0), label = a.optString(1);
            if ("done".equals(what)) b.addAction(0, label, AlarmStore.upd(c, AlarmStore.A_RDONE, key));
            else if ("today".equals(what) || "drop".equals(what)) b.addAction(0, label, AlarmStore.upd(c, AlarmStore.A_RACT, what + ":" + key));
            else if (what.startsWith("snz:")) b.addAction(0, label, AlarmStore.upd(c, AlarmStore.A_RSNOOZE, what.substring(4) + ":" + key));
        }
        if (acts != null) AlarmStore.rememberShown(c, it, key);
        AlarmStore.notify(c, AlarmStore.noteId(key), b.build());
        if (!id.equals(key)) { // a snoozed one has now come back: it's done with
            JSONArray z = AlarmStore.arr(c, "rsnooze"), keep = new JSONArray();
            for (int i = 0; i < z.length(); i++) { JSONObject x = z.optJSONObject(i); if (x != null && !id.equals(x.optString("id"))) keep.put(x); }
            AlarmStore.putArr(c, "rsnooze", keep);
        }
    }
}
