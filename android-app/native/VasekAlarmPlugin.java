package com.vasek.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.KeyguardManager;
import android.app.NotificationManager;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.CancellationSignal;
import android.os.Environment;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.provider.MediaStore;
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

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** What the Dingus website can ask the phone to do when it runs inside the app. */
@CapacitorPlugin(name = "VasekAlarm", permissions = {@Permission(strings = {Manifest.permission.POST_NOTIFICATIONS}, alias = "notifications")})
public class VasekAlarmPlugin extends Plugin {

    @Override
    public void load() {
        AlarmStore.channels(getContext());
        AlarmStore.scheduleAll(getContext());
        SpotifyListener.sync(getContext());
        IconShortcuts.show(getContext());
    }

    private JSObject shortcuts() {
        Context c = getContext();
        return new JSObject().put("picks", new JSONArray(IconShortcuts.picks(c))).put("all", new JSONArray(IconPicks.ALL)).put("most", IconPicks.MOST).put("ru", IconShortcuts.russian(c));
    }

    /** Long-press the Dingus icon: which shortcuts are there, and which are chosen. */
    @PluginMethod
    public void getShortcuts(PluginCall call) { call.resolve(shortcuts()); }

    /** { ru, picks }. Without picks, only the language of their names changes. */
    @PluginMethod
    public void setShortcuts(PluginCall call) {
        JSONArray in = call.getData().optJSONArray("picks");
        java.util.List<String> picks = in == null ? null : new java.util.ArrayList<>();
        for (int i = 0; in != null && i < in.length(); i++) picks.add(in.optString(i));
        IconShortcuts.choose(getContext(), picks, Boolean.TRUE.equals(call.getBoolean("ru", false)));
        call.resolve(shortcuts());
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
        r.put("reminders", AlarmStore.channelOn(c, AlarmStore.CH_TASK));
        r.put("exact", AlarmStore.exactOk(c));
        PowerManager pm = c.getSystemService(PowerManager.class);
        r.put("battery", pm == null || pm.isIgnoringBatteryOptimizations(c.getPackageName()));
        r.put("bank", BankListener.allowed(c));
        r.put("usage", PhoneTime.allowed(c));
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
        } else if ("chan".equals(what) && Build.VERSION.SDK_INT >= 26) {
            i = new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, pkg).putExtra(Settings.EXTRA_CHANNEL_ID, AlarmStore.CH_TASK);
        } else if ("fullscreen".equals(what) && Build.VERSION.SDK_INT >= 34) {
            i = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, pk);
        } else if ("exact".equals(what) && Build.VERSION.SDK_INT >= 31) {
            i = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, pk);
        } else if ("listener".equals(what)) {
            i = Build.VERSION.SDK_INT >= 30
                    ? new Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS).putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, new android.content.ComponentName(c, BankListener.class).flattenToString())
                    : new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
        } else if ("usage".equals(what)) {
            i = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
            if (Build.VERSION.SDK_INT >= 29) i.setData(pk); // straight to Dingus on most phones
        } else if ("access".equals(what)) {
            i = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
        } else if ("spotify".equals(what) && c.getPackageManager().getLaunchIntentForPackage(SpotifyListener.APP) != null) {
            i = c.getPackageManager().getLaunchIntentForPackage(SpotifyListener.APP);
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
                Intent d = ("usage".equals(what) ? new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS) : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pk)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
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
        JSONArray open = call.getData().optJSONArray("open"); // tasks and habits still to do: drop snoozes for the rest
        if (open != null) AlarmStore.keepOpenSnoozes(getContext(), open);
        AlarmStore.scheduleReminders(getContext());
        call.resolve();
    }

    @PluginMethod
    public void keepAwake(PluginCall call) {
        Context c = getContext();
        Intent i = new Intent(c, KeepAliveService.class)
            .putExtra("title", call.getString("title", "Dingus"))
            .putExtra("text", call.getString("text", "Tap to open Dingus"))
            .putExtra("end", call.getData().optLong("end", 0L)) // JS times arrive as whole numbers (Long), which getDouble() ignores
            .putExtra("promote", Boolean.TRUE.equals(call.getBoolean("promote", false)))
            .putExtra("url", call.getString("url", "vasek://open"))
            .putExtra("since", call.getData().optLong("since", 0L));
        try {
            if (Boolean.TRUE.equals(call.getBoolean("on", false))) ContextCompat.startForegroundService(c, i);
            else c.stopService(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Couldn't keep running: " + e.getMessage());
        }
    }

    /** The phone's ring mode, so Dingus's small sounds stay quiet on silent and vibrate. */
    @PluginMethod
    public void ringer(PluginCall call) {
        JSObject r = new JSObject();
        try {
            android.media.AudioManager am = (android.media.AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            int m = am == null ? android.media.AudioManager.RINGER_MODE_NORMAL : am.getRingerMode();
            r.put("mode", m == android.media.AudioManager.RINGER_MODE_SILENT ? "silent" : m == android.media.AudioManager.RINGER_MODE_VIBRATE ? "vibrate" : "normal");
        } catch (Exception e) { r.put("mode", "normal"); }
        call.resolve(r);
    }

    /** A short, crisp buzz for ticks and celebrations: the phone's own haptic "primitives" where it has them (Android 11+). */
    @PluginMethod
    public void haptic(PluginCall call) {
        String k = call.getString("kind", "tick");
        try {
            Vibrator v;
            if (Build.VERSION.SDK_INT >= 31) {
                VibratorManager vm = getContext().getSystemService(VibratorManager.class);
                v = vm == null ? null : vm.getDefaultVibrator();
            } else v = (Vibrator) getContext().getSystemService(Context.VIBRATOR_SERVICE);
            if (v == null || !v.hasVibrator()) { call.resolve(); return; }
            VibrationEffect e = null;
            if ("purr".equals(k)) { // a purr: a soft, quick rumble for about two-thirds of a second
                if (Build.VERSION.SDK_INT >= 31 && v.areAllPrimitivesSupported(VibrationEffect.Composition.PRIMITIVE_LOW_TICK)) {
                    VibrationEffect.Composition c = VibrationEffect.startComposition();
                    for (int i = 0; i < 16; i++) c.addPrimitive(VibrationEffect.Composition.PRIMITIVE_LOW_TICK, i < 3 ? 0.3f + i * 0.15f : i > 12 ? 0.9f - (i - 12) * 0.2f : 0.8f, i == 0 ? 0 : 40);
                    e = c.compose();
                } else if (Build.VERSION.SDK_INT >= 26) {
                    long[] t = new long[26]; int[] a = new int[26];
                    for (int i = 0; i < 26; i++) { t[i] = i % 2 == 0 ? 18 : 22; a[i] = i % 2 == 0 ? (v.hasAmplitudeControl() ? 70 : 255) : 0; }
                    e = VibrationEffect.createWaveform(t, a, -1);
                }
                if (e != null) { v.vibrate(e); call.resolve(); return; }
            }
            if (Build.VERSION.SDK_INT >= 30) {
                int click = VibrationEffect.Composition.PRIMITIVE_CLICK, tick = VibrationEffect.Composition.PRIMITIVE_TICK, rise = VibrationEffect.Composition.PRIMITIVE_QUICK_RISE;
                if (v.areAllPrimitivesSupported(click, tick, rise)) {
                    VibrationEffect.Composition c = VibrationEffect.startComposition();
                    if ("light".equals(k)) c.addPrimitive(tick, 0.5f);
                    else if ("done".equals(k)) { c.addPrimitive(click, 0.8f); c.addPrimitive(tick, 0.5f, 70); }
                    else if ("celebrate".equals(k)) { c.addPrimitive(rise, 0.6f); c.addPrimitive(click, 1f, 30); c.addPrimitive(tick, 0.6f, 90); c.addPrimitive(tick, 0.4f, 90); }
                    else c.addPrimitive(click, 0.85f);
                    e = c.compose();
                }
            }
            if (e == null && Build.VERSION.SDK_INT >= 29)
                e = VibrationEffect.createPredefined("light".equals(k) ? VibrationEffect.EFFECT_TICK : "celebrate".equals(k) ? VibrationEffect.EFFECT_HEAVY_CLICK : VibrationEffect.EFFECT_CLICK);
            if (e == null && Build.VERSION.SDK_INT >= 26) e = VibrationEffect.createOneShot("light".equals(k) ? 8 : 14, VibrationEffect.DEFAULT_AMPLITUDE);
            if (e != null) v.vibrate(e); else v.vibrate("light".equals(k) ? 8 : 14);
        } catch (Exception ignored) { }
        call.resolve();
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
                    h.setRequestProperty("User-Agent", call.getString("ua", "Dingus calendar"));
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
        try { ArcWidget.updateAll(c); } catch (Exception ignored) { }
        call.resolve();
    }

    @PluginMethod
    public void setBank(PluginCall call) {
        Context c = getContext();
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        BankListener.prefs(c).edit().putBoolean("on", on).apply();
        if (!on) BankStore.wipe(c);
        BankListener.apply(c, on);
        call.resolve(perms());
    }

    /** Today's phone time and the last 7 days (see PhoneTime). */
    @PluginMethod
    public void phoneTime(PluginCall call) {
        try {
            call.resolve(PhoneTime.read(getContext()));
        } catch (Exception e) {
            JSObject r = new JSObject();
            r.put("allowed", PhoneTime.allowed(getContext()));
            r.put("error", String.valueOf(e));
            call.resolve(r);
        }
    }

    /** Settings, "On this phone": three extras that are off until switched on (see Extras), and what they know so far. */
    @PluginMethod
    public void extras(PluginCall call) {
        call.resolve(Extras.read(getContext()));
    }

    @PluginMethod
    public void setExtra(PluginCall call) {
        if (!Extras.set(getContext(), call.getString("what", ""), Boolean.TRUE.equals(call.getBoolean("on", false)))) { call.reject("No such setting"); return; }
        call.resolve(Extras.read(getContext()));
    }

    /** Honest focus: time in each app from one focus session's start to its end. pauses: [{s, e}] when the timer was paused. */
    @PluginMethod
    public void focusApps(final PluginCall call) {
        final Context c = getContext();
        final long now = System.currentTimeMillis(), from = call.getData().optLong("from", 0L), to = Math.min(now, call.getData().optLong("to", 0L));
        if (!Extras.on(c, Extras.FOCUS)) { call.reject("Honest focus is off"); return; }
        if (from <= 0 || to <= from || to - from > 24 * 3600000L) { call.reject("Not one focus session"); return; }
        final java.util.List<long[]> gaps = new java.util.ArrayList<>();
        JSONArray p = call.getData().optJSONArray("pauses");
        for (int i = 0; p != null && i < p.length(); i++) {
            JSONObject g = p.optJSONObject(i);
            if (g != null) gaps.add(new long[]{g.optLong("s"), g.optLong("e")});
        }
        new Thread(() -> {
            try { call.resolve(PhoneTime.session(c, from, to, gaps)); } catch (Exception e) { call.reject("Couldn't read app times"); }
        }).start();
    }

    @PluginMethod
    public void getCaptures(PluginCall call) {
        JSObject r = new JSObject();
        try { r.put("items", new JSArray(BankStore.look(getContext(), "caps").toString())); } catch (JSONException e) { r.put("items", new JSArray()); }
        call.resolve(r);
    }

    @PluginMethod
    public void dropCapture(PluginCall call) {
        BankListener.drop(getContext(), call.getString("id", ""));
        call.resolve();
    }

    /** Payments you pressed "Log it" on, from the notification. */
    @PluginMethod
    public void getBankLog(PluginCall call) {
        JSObject r = new JSObject();
        try { r.put("items", new JSArray(BankStore.look(getContext(), "log").toString())); } catch (JSONException e) { r.put("items", new JSArray()); }
        call.resolve(r);
    }

    @PluginMethod
    public void clearBankLog(PluginCall call) {
        BankListener.logged(getContext(), call.getData().optJSONArray("ids"));
        call.resolve();
    }

    /** The gym rest timer, for when the phone is locked or you're in another app. at: when it ends (0 cancels). */
    @PluginMethod
    public void restAlert(PluginCall call) {
        AlarmStore.rest(getContext(), call.getData().optLong("at", 0L), call.getString("title", "Rest over"), call.getString("text", ""));
        call.resolve();
    }

    /** Saves a file (a backup, a calendar file) in the phone's Downloads folder. */
    @PluginMethod
    public void saveFile(final PluginCall call) {
        final String name = call.getString("name", "dingus.txt"), text = call.getString("text", "");
        if (Build.VERSION.SDK_INT < 29) { call.reject("Needs Android 10"); return; }
        new Thread(() -> {
            ContentResolver cr = getContext().getContentResolver();
            Uri u = null;
            try {
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, name.replaceAll("[\\\\/:*?\"<>|]", "-"));
                v.put(MediaStore.MediaColumns.MIME_TYPE, name.endsWith(".json") ? "application/json" : name.endsWith(".ics") ? "text/calendar" : name.endsWith(".csv") ? "text/csv" : "text/plain");
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                v.put(MediaStore.MediaColumns.IS_PENDING, 1);
                u = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (u == null) throw new java.io.IOException("no file");
                try (OutputStream o = cr.openOutputStream(u)) { o.write(text.getBytes(StandardCharsets.UTF_8)); }
                v.clear();
                v.put(MediaStore.MediaColumns.IS_PENDING, 0);
                cr.update(u, v, null, null);
                call.resolve();
            } catch (Exception e) {
                if (u != null) try { cr.delete(u, null, null); } catch (Exception ignored) { }
                call.reject("Couldn't save: " + e.getMessage());
            }
        }).start();
    }

    /** Reads the barcode on a food packet. Only the number comes back: see FoodScan. */
    @PluginMethod
    public void scanCode(final PluginCall call) {
        final Activity a = getActivity();
        if (a == null) { call.reject("Not on screen"); return; }
        a.runOnUiThread(() -> FoodScan.start(a, call));
    }

    /**
     * "Is it you?" before Money opens: fingerprint, face, or the phone's own PIN, pattern or password. Android asks and
     * answers yes or no; Dingus never sees any of it. why: 'none' when the phone has no screen lock at all.
     */
    @PluginMethod
    public void unlock(final PluginCall call) {
        final Activity a = getActivity();
        final KeyguardManager km = (KeyguardManager) getContext().getSystemService(Context.KEYGUARD_SERVICE);
        if (a == null || km == null) { call.reject("Not on screen"); return; }
        if (!km.isDeviceSecure()) { answer(call, false, "none"); return; }
        final String title = call.getString("title", "Dingus"), text = call.getString("text", "");
        if (Build.VERSION.SDK_INT < 29) { // before Android 10 the phone's own unlock screen does it
            Intent i = km.createConfirmDeviceCredentialIntent(title, text);
            if (i == null) answer(call, false, "none"); else startActivityForResult(call, i, "unlocked");
            return;
        }
        a.runOnUiThread(() -> {
            try {
                BiometricPrompt.Builder b = new BiometricPrompt.Builder(a).setTitle(title).setSubtitle(text);
                if (Build.VERSION.SDK_INT >= 30) b.setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK | BiometricManager.Authenticators.DEVICE_CREDENTIAL);
                else b.setDeviceCredentialAllowed(true);
                b.build().authenticate(new CancellationSignal(), a.getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) { answer(call, true, ""); }

                    @Override
                    public void onAuthenticationError(int code, CharSequence why) { answer(call, false, "error " + code); }
                });
            } catch (Exception e) {
                answer(call, false, "error");
            }
        });
    }

    @ActivityCallback
    private void unlocked(PluginCall call, ActivityResult r) {
        if (call != null) answer(call, r.getResultCode() == Activity.RESULT_OK, "");
    }

    private static void answer(PluginCall call, boolean ok, String why) {
        JSObject o = new JSObject();
        o.put("ok", ok);
        o.put("why", why);
        call.resolve(o);
    }

    /** While Money is locked with your fingerprint, Dingus is blank in the recent-apps view. */
    @PluginMethod
    public void setPrivate(PluginCall call) {
        final boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        MainActivity.prefs(getContext()).edit().putBoolean("private", on).apply();
        final Activity a = getActivity();
        if (a != null) a.runOnUiThread(() -> MainActivity.recents(a));
        call.resolve();
    }
}
