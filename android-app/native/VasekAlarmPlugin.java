package com.vasek.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import androidx.activity.result.ActivityResult;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** What the Vasek website can ask the phone to do when it runs inside the app. */
@CapacitorPlugin(name = "VasekAlarm", permissions = {@Permission(strings = {Manifest.permission.POST_NOTIFICATIONS}, alias = "notifications")})
public class VasekAlarmPlugin extends Plugin {

    @Override
    public void load() {
        AlarmStore.channels(getContext());
        AlarmStore.scheduleAll(getContext());
    }

    @PluginMethod
    public void setAlarms(PluginCall call) {
        Context c = getContext();
        JSONArray in = call.getData().optJSONArray("alarms");
        if (in == null) {
            call.reject("No alarms list");
            return;
        }
        JSONArray old = AlarmStore.arr(c, "alarms"), clean = new JSONArray();
        try {
            for (int i = 0; i < in.length(); i++) {
                JSONObject a = in.optJSONObject(i);
                if (a == null || a.optString("id").isEmpty()) continue;
                JSONObject was = AlarmStore.find(old, a.optString("id"));
                // A one-off alarm that has just rung stays off until the app has caught up
                if (was != null && !was.optBoolean("on") && a.optBoolean("on") && !AlarmStore.repeats(a)
                    && was.optInt("h") == a.optInt("h") && was.optInt("m") == a.optInt("m") && AlarmStore.offPending(c, a.optString("id"))) {
                    a.put("on", false);
                }
                clean.put(a);
            }
        } catch (JSONException e) {
            call.reject("Bad alarm");
            return;
        }
        AlarmStore.putArr(c, "alarms", clean);
        JSONObject s = AlarmStore.obj(c, "snoozed");
        if (s != null) { // a snoozed alarm that was deleted, or a repeating one turned off, stops snoozing
            JSONObject a = AlarmStore.find(clean, s.optString("id"));
            if (!"test".equals(s.optString("id")) && (a == null || (AlarmStore.repeats(a) && !a.optBoolean("on")))) {
                AlarmStore.cancel(c, AlarmStore.A_SNOOZE_FIRE, s.optString("id"));
                AlarmStore.putObj(c, "snoozed", null);
                AlarmStore.cancelNote(c, AlarmStore.N_SNOOZED);
            }
        }
        long next = AlarmStore.scheduleAll(c);
        JSObject r = new JSObject();
        r.put("next", next);
        call.resolve(r);
    }

    @PluginMethod
    public void getEvents(PluginCall call) {
        JSObject r = new JSObject();
        r.put("events", AlarmStore.arr(getContext(), "events"));
        JSONObject s = AlarmStore.obj(getContext(), "snoozed");
        if (s != null) r.put("snoozedUntil", s.optLong("until"));
        call.resolve(r);
    }

    @PluginMethod
    public void clearEvents(PluginCall call) {
        AlarmStore.clearEvents(getContext(), call.getData().optLong("upTo", Long.MAX_VALUE));
        call.resolve();
    }

    private JSObject perms() {
        Context c = getContext();
        JSObject r = new JSObject();
        String n;
        if (NotificationManagerCompat.from(c).areNotificationsEnabled()) n = "granted";
        else if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") == PermissionState.PROMPT) n = "prompt";
        else n = "denied";
        r.put("notifications", n);
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        r.put("fullScreen", Build.VERSION.SDK_INT < 34 || (nm != null && nm.canUseFullScreenIntent()));
        r.put("exact", AlarmStore.exactOk(c));
        PowerManager pm = c.getSystemService(PowerManager.class);
        r.put("battery", pm == null || pm.isIgnoringBatteryOptimizations(c.getPackageName()));
        r.put("bank", BankListener.allowed(c));
        return r;
    }

    @PluginMethod
    public void permissions(PluginCall call) {
        call.resolve(perms());
    }

    @PluginMethod
    public void requestNotifications(PluginCall call) {
        if (NotificationManagerCompat.from(getContext()).areNotificationsEnabled()) {
            call.resolve(perms());
        } else if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") == PermissionState.PROMPT) {
            requestPermissionForAlias("notifications", call, "notifDone");
        } else {
            open("notif");
            call.resolve(perms());
        }
    }

    @PermissionCallback
    private void notifDone(PluginCall call) {
        call.resolve(perms());
    }

    private void open(String what) {
        Context c = getContext();
        String pkg = c.getPackageName();
        Uri pk = Uri.parse("package:" + pkg);
        Intent i;
        if ("notif".equals(what) && Build.VERSION.SDK_INT >= 26) {
            i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, pkg);
        } else if ("fullscreen".equals(what) && Build.VERSION.SDK_INT >= 34) {
            i = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, pk);
        } else if ("exact".equals(what) && Build.VERSION.SDK_INT >= 31) {
            i = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, pk);
        } else if ("listener".equals(what)) {
            i = Build.VERSION.SDK_INT >= 30
                    ? new Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS).putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, new android.content.ComponentName(c, BankListener.class).flattenToString())
                    : new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
        } else if ("battery".equals(what)) {
            i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, pk);
        } else {
            i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pk);
        }
        Activity act = getActivity();
        try {
            if (act != null) act.startActivity(i);
            else c.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (Exception e) {
            try {
                Intent d = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pk).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                c.startActivity(d);
            } catch (Exception ignored) {
            }
        }
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        open(call.getString("what", ""));
        call.resolve();
    }

    @PluginMethod
    public void pickSound(PluginCall call) {
        Intent i = new Intent(RingtoneManager.ACTION_RINGTONE_PICKER);
        i.putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_ALARM);
        i.putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true);
        i.putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false);
        i.putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, "Alarm sound");
        String cur = call.getString("uri", "");
        i.putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, cur == null || cur.isEmpty() ? null : Uri.parse(cur));
        startActivityForResult(call, i, "soundPicked");
    }

    @ActivityCallback
    private void soundPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject r = new JSObject();
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.resolve(r); // closed without choosing
            return;
        }
        @SuppressWarnings("deprecation")
        Uri u = result.getData().getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI);
        if (u == null) {
            r.put("uri", "");
        } else {
            String name = "Phone sound";
            try {
                Ringtone rt = RingtoneManager.getRingtone(getContext(), u);
                if (rt != null) name = rt.getTitle(getContext());
            } catch (Exception ignored) {
            }
            r.put("uri", u.toString());
            r.put("name", name);
        }
        call.resolve(r);
    }

    @PluginMethod
    public void testRing(PluginCall call) {
        Context c = getContext();
        JSObject a = call.getObject("alarm", new JSObject());
        a.put("id", "test");
        AlarmStore.putObj(c, "test", a);
        long at = System.currentTimeMillis() + Math.max(3, call.getData().optInt("inSeconds", 8)) * 1000L;
        AlarmStore.setClock(c, at, AlarmStore.upd(c, AlarmStore.A_TEST, "test"));
        call.resolve();
    }

    @PluginMethod
    public void setReminders(PluginCall call) {
        JSONArray items = call.getData().optJSONArray("items");
        AlarmStore.putArr(getContext(), "reminders", items == null ? new JSONArray() : items);
        AlarmStore.scheduleReminders(getContext());
        call.resolve();
    }

    @PluginMethod
    public void keepAwake(PluginCall call) {
        Context c = getContext();
        Intent i = new Intent(c, KeepAliveService.class)
            .putExtra("title", call.getString("title", "Vasek"))
            .putExtra("text", call.getString("text", "Tap to open Vasek"));
        try {
            if (Boolean.TRUE.equals(call.getBoolean("on", false))) ContextCompat.startForegroundService(c, i);
            else c.stopService(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Couldn't keep running: " + e.getMessage());
        }
    }

    @PluginMethod
    public void openUrl(PluginCall call) {
        String url = call.getString("url", "");
        if (url == null || !url.startsWith("https://")) {
            call.reject("Only web links");
            return;
        }
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE);
            Activity act = getActivity();
            if (act != null) act.startActivity(i);
            else getContext().startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            call.resolve();
        } catch (Exception e) {
            call.reject("No browser found");
        }
    }

    @PluginMethod
    public void nextAlarm(PluginCall call) {
        JSObject r = new JSObject();
        AlarmManager am = getContext().getSystemService(AlarmManager.class);
        AlarmManager.AlarmClockInfo info = am == null ? null : am.getNextAlarmClock();
        r.put("at", info == null ? 0 : info.getTriggerTime());
        call.resolve(r);
    }

    /** Downloads a calendar (.ics) for the website, which isn't allowed to read other sites' files itself. */
    @PluginMethod
    public void fetchText(PluginCall call) {
        String url = call.getString("url", "");
        if (url == null || !url.startsWith("https://")) {
            call.reject("Only https links");
            return;
        }
        new Thread(() -> {
            java.net.HttpURLConnection h = null;
            try {
                String u = url;
                int code = 0;
                for (int hop = 0; hop < 5; hop++) {
                    h = (java.net.HttpURLConnection) new java.net.URL(u).openConnection();
                    h.setConnectTimeout(15000); h.setReadTimeout(20000); h.setInstanceFollowRedirects(false);
                    h.setRequestProperty("User-Agent", "Vasek calendar");
                    code = h.getResponseCode();
                    if (code >= 300 && code < 400 && h.getHeaderField("Location") != null) {
                        String next = new java.net.URL(new java.net.URL(u), h.getHeaderField("Location")).toString();
                        h.disconnect();
                        if (!next.startsWith("https://")) throw new Exception("The link moved to a page that isn't secure");
                        u = next;
                        continue;
                    }
                    break;
                }
                JSObject r = new JSObject();
                r.put("status", code);
                if (code >= 200 && code < 300) {
                    java.io.InputStream in = h.getInputStream();
                    java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
                    byte[] buf = new byte[16384];
                    int n, total = 0;
                    while ((n = in.read(buf)) > 0) {
                        total += n;
                        if (total > 8 * 1024 * 1024) throw new Exception("That calendar is too big");
                        out.write(buf, 0, n);
                    }
                    in.close();
                    r.put("text", out.toString("UTF-8"));
                }
                call.resolve(r);
            } catch (Exception e) {
                call.reject(e.getMessage() == null ? "Couldn't download it" : e.getMessage());
            } finally {
                if (h != null) h.disconnect();
            }
        }).start();
    }

    @PluginMethod
    public void setWidget(PluginCall call) {
        Context c = getContext();
        c.getSharedPreferences("vasek_widget", Context.MODE_PRIVATE).edit().putString("json", call.getString("json", "{}")).apply();
        try { VasekWidget.updateAll(c); } catch (Exception ignored) { }
        call.resolve();
    }

    @PluginMethod
    public void setBank(PluginCall call) {
        Context c = getContext();
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        BankListener.prefs(c).edit().putBoolean("on", on).apply();
        if (!on) BankListener.save(c, new JSONArray());
        call.resolve(perms());
    }

    @PluginMethod
    public void getCaptures(PluginCall call) {
        JSObject r = new JSObject();
        try { r.put("items", new JSArray(BankListener.list(getContext()).toString())); } catch (JSONException e) { r.put("items", new JSArray()); }
        call.resolve(r);
    }

    @PluginMethod
    public void dropCapture(PluginCall call) {
        BankListener.drop(getContext(), call.getString("id", ""));
        call.resolve();
    }
}
