package com.vasek.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;

import androidx.core.app.NotificationCompat;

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
            case Intent.ACTION_BOOT_COMPLETED:
            case Intent.ACTION_MY_PACKAGE_REPLACED:
            case Intent.ACTION_TIME_CHANGED:
            case Intent.ACTION_TIMEZONE_CHANGED:
            case "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED":
                AlarmStore.scheduleAll(c);
                AlarmStore.scheduleReminders(c);
                break;
            case AlarmStore.A_FIRE: {
                JSONObject a = AlarmStore.alarm(c, id);
                if (a != null && a.optBoolean("on")) {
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
                JSONObject a = s.optJSONObject("alarm");
                if (a != null) AlarmService.start(c, a, s.optInt("n"), "snooze");
                break;
            }
            case AlarmStore.A_TEST: {
                JSONObject a = AlarmStore.obj(c, "test");
                AlarmStore.putObj(c, "test", null);
                if (a != null) AlarmService.start(c, a, 0, "test");
                break;
            }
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
                AlarmStore.setClock(c, System.currentTimeMillis() + AlarmStore.CHECK_WINDOW, AlarmStore.upd(c, AlarmStore.A_RECHECK, "check"));
                break;
            }
            case AlarmStore.A_RECHECK: {
                JSONObject a = AlarmStore.obj(c, "check");
                AlarmStore.putObj(c, "check", null);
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
                remind(c, id);
                break;
            default:
                break;
        }
    }

    private void remind(Context c, String id) {
        JSONObject it = AlarmStore.find(AlarmStore.arr(c, "reminders"), id);
        if (it == null) return;
        boolean bed = "sleep".equals(it.optString("kind"));
        String url = bed ? (id.startsWith("lo") ? "vasek://sleepnow" : "vasek://sleep") : "vasek://open";
        NotificationCompat.Builder b = AlarmStore.note(c, bed ? AlarmStore.CH_BED : AlarmStore.CH_TASK, R.drawable.ic_stat_vasek,
                it.optString("title", "Dingus"), it.optString("text", ""))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(bed ? NotificationCompat.CATEGORY_REMINDER : NotificationCompat.CATEGORY_EVENT)
            .setAutoCancel(true)
            .setContentIntent(AlarmStore.openApp(c, url, 100 + Math.abs(id.hashCode() % 1000)));
        AlarmStore.notify(c, 5000 + Math.abs(id.hashCode() % 100000), b.build());
    }
}
