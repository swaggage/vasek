package com.vasek.app;

import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;

import androidx.core.app.NotificationCompat;

import org.json.JSONObject;

/** Plays the alarm: sound on the alarm volume (gets louder over a minute if chosen), vibration, and the full-screen alarm screen. */
public class AlarmService extends Service {
    static final int NID = 4201;

    static volatile JSONObject current;
    static volatile int snoozes;
    static volatile String why = "";
    static volatile AlarmService self;

    private final Handler h = new Handler(Looper.getMainLooper());
    private MediaPlayer mp;
    private Vibrator vib;
    private boolean vibOn, wantVib, ramp;
    private long started, quietUntil, pushed;
    private PowerManager.WakeLock wl;
    private AudioManager am;
    private AudioFocusRequest focus;

    static void start(Context c, JSONObject alarm, int n, String reason) { start(c, alarm, n, reason, 0); }

    /** began: when it first rang, if Android cut it off and this carries on from there. Otherwise 0. */
    static void start(Context c, JSONObject alarm, int n, String reason, long began) {
        Intent i = new Intent(c, AlarmService.class).putExtra("alarm", alarm.toString()).putExtra("snoozes", n).putExtra("why", reason).putExtra("began", began);
        try {
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i);
            else c.startService(i);
        } catch (Exception e) {
            // Android refused to start it (very rare for alarm clocks): at least show a notification
            NotificationCompat.Builder b = AlarmStore.note(c, AlarmStore.CH_CHECK, R.drawable.ic_stat_alarm, alarm.optString("label", "").isEmpty() ? "Alarm" : alarm.optString("label"), "Your " + AlarmStore.hhmm(System.currentTimeMillis()) + " alarm")
                .setPriority(NotificationCompat.PRIORITY_MAX).setCategory(NotificationCompat.CATEGORY_ALARM).setAutoCancel(true)
                .setContentIntent(AlarmStore.openApp(c, "vasek://alarm", 3));
            AlarmStore.notify(c, NID + 10, b.build());
        }
    }

    static void stop(Context c) {
        current = null;
        why = "";
        AlarmStore.rangOut(c);
        c.stopService(new Intent(c, AlarmService.class));
        RingActivity.close();
    }

    /** The alarm screen calls this while you do a task, so the sound goes quiet for a while. */
    static void quiet(int seconds) {
        final AlarmService s = self;
        if (s == null) return;
        s.h.post(() -> {
            s.quietUntil = System.currentTimeMillis() + Math.max(1, Math.min(60, seconds)) * 1000L;
            s.apply();
        });
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent in, int flags, int startId) {
        JSONObject a = null;
        try {
            if (in != null) a = AlarmStore.how(new JSONObject(in.getStringExtra("alarm")));
        } catch (Exception ignored) {
        }
        // Android needs the notification straight away, even if something is wrong
        Notification n = build(a == null ? new JSONObject() : a, in == null ? 0 : in.getIntExtra("snoozes", 0));
        if (Build.VERSION.SDK_INT >= 29) startForeground(NID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(NID, n);
        if (a == null) {
            stopSelf();
            return START_NOT_STICKY;
        }
        stopSound();
        h.removeCallbacksAndMessages(null);
        JSONObject was = current;
        if (self == this && was != null && !was.optString("id").equals(a.optString("id"))) AlarmStore.unanswered(getApplicationContext(), was, snoozes); // it was still ringing when this one started
        self = this;
        current = a;
        snoozes = in.getIntExtra("snoozes", 0);
        why = in.getStringExtra("why") == null ? "" : in.getStringExtra("why");
        long now = System.currentTimeMillis(), began = in.getLongExtra("began", 0);
        started = began > 0 && began <= now ? began : now;
        quietUntil = 0;
        pushed = now;
        AlarmStore.ringing(this, a, snoozes, why, started); // before the sound: from here on, Android closing Dingus can't silence it for good
        PowerManager pm = getSystemService(PowerManager.class);
        if (wl != null && wl.isHeld()) wl.release(); // the last one's lock would run out in the middle of this one
        if (pm != null) {
            wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "vasek:alarm");
            wl.acquire(AlarmStore.RING_FOR + 60000L);
        }
        play(a);
        RingActivity.refresh(); // the screen may still be showing the alarm before this one
        // While you're using the phone, Android only shows a banner for an alarm. If Dingus is open, show the alarm screen.
        if (MainActivity.visible) h.post(() -> MainActivity.showRing(this));
        h.postDelayed(() -> AlarmStore.missed(getApplicationContext()), AlarmPlan.left(started, now, AlarmStore.RING_FOR));
        return START_NOT_STICKY;
    }

    private Notification build(JSONObject a, int n) {
        String label = a.optString("label", ""), id = a.optString("id", "x");
        boolean ru = a.optInt("ru", 0) == 1, taps = AlarmStore.taps(a), chal = !"none".equals(a.optString("task", "none"));
        Intent ring = new Intent(this, RingActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_USER_ACTION);
        PendingIntent full = PendingIntent.getActivity(this, 10, ring, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        NotificationCompat.Builder b = AlarmStore.note(this, AlarmStore.CH_ALARM, R.drawable.ic_stat_alarm, label.isEmpty() ? (ru ? "Будильник" : "Alarm") : label,
                AlarmStore.hhmm(System.currentTimeMillis()) + (taps ? "" : chal ? (ru ? " · Чтобы выключить, выполни задание" : " · Do the challenge to stop it") : ru ? " · Открой, чтобы выключить" : " · Open it to stop"))
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(false)
            .setFullScreenIntent(full, true)
            .setContentIntent(full);
        if (a.length() > 0 && AlarmStore.canSnooze(a, n)) {
            b.addAction(0, (ru ? "Отложить на " : "Snooze ") + a.optInt("snz", 10) + (ru ? " мин" : " min"), AlarmStore.upd(this, AlarmStore.A_SNOOZE, id));
        }
        Intent stop = new Intent(this, RingActivity.class).putExtra("quick", true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        b.addAction(0, taps ? (ru ? "Стоп" : "Stop") : ru ? "Открыть" : "Open", PendingIntent.getActivity(this, 11, stop, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        return b.build();
    }

    private void play(JSONObject a) {
        ramp = a.optBoolean("ramp", true);
        wantVib = a.optBoolean("vib", true);
        AudioAttributes attrs = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
        am = getSystemService(AudioManager.class);
        if (am != null && Build.VERSION.SDK_INT >= 26) {
            focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT).setAudioAttributes(attrs).build();
            am.requestAudioFocus(focus);
        }
        String snd = a.optString("snd", "");
        boolean ok = false;
        if (!snd.isEmpty()) ok = load(attrs, Uri.parse(snd), 0);
        if (!ok) ok = load(attrs, null, R.raw.vasek_chime);
        if (!ok) ok = load(attrs, RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM), 0);
        if (ok) {
            mp.setLooping(true);
            float v = ramp ? 0.06f : 1f;
            mp.setVolume(v, v);
            mp.start();
        }
        if (Build.VERSION.SDK_INT >= 31) {
            VibratorManager vm = getSystemService(VibratorManager.class);
            vib = vm == null ? null : vm.getDefaultVibrator();
        } else {
            vib = getSystemService(Vibrator.class);
        }
        apply();
        h.post(tick);
    }

    private boolean load(AudioAttributes attrs, Uri uri, int raw) {
        try {
            if (mp != null) mp.release();
            mp = new MediaPlayer();
            mp.setAudioAttributes(attrs);
            if (uri != null) {
                mp.setDataSource(this, uri);
            } else {
                AssetFileDescriptor fd = getResources().openRawResourceFd(raw);
                mp.setDataSource(fd.getFileDescriptor(), fd.getStartOffset(), fd.getLength());
                fd.close();
            }
            mp.prepare();
            return true;
        } catch (Exception e) {
            if (mp != null) {
                mp.release();
                mp = null;
            }
            return false;
        }
    }

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            apply();
            long now = System.currentTimeMillis();
            if (current != null && Math.abs(now - pushed) >= AlarmStore.STILL_IN / 2) {
                pushed = now;
                AlarmStore.pushBack(AlarmService.this);
            }
            h.postDelayed(this, 500);
        }
    };

    /** Sets the volume and vibration for this moment: quiet while you do a task, otherwise rising to full. */
    private void apply() {
        long now = System.currentTimeMillis();
        boolean quiet = now < quietUntil;
        float v;
        if (quiet) v = 0f;
        else if (!ramp) v = 1f;
        else {
            float p = Math.min(1f, (now - started) / 60000f);
            v = 0.06f + 0.94f * p * p;
        }
        if (mp != null) {
            try {
                mp.setVolume(v, v);
            } catch (Exception ignored) {
            }
        }
        boolean want = wantVib && !quiet;
        if (want != vibOn && vib != null && vib.hasVibrator()) {
            vibOn = want;
            if (want) {
                long[] pattern = {0, 600, 500, 600, 1400};
                AudioAttributes va = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build();
                if (Build.VERSION.SDK_INT >= 26) vib.vibrate(VibrationEffect.createWaveform(pattern, 0), va);
                else vib.vibrate(pattern, 0, va);
            } else {
                vib.cancel();
            }
        }
    }

    private void stopSound() {
        if (mp != null) {
            try {
                mp.stop();
            } catch (Exception ignored) {
            }
            mp.release();
            mp = null;
        }
        if (vib != null) vib.cancel();
        vibOn = false;
        if (am != null && focus != null && Build.VERSION.SDK_INT >= 26) am.abandonAudioFocusRequest(focus);
        focus = null;
    }

    @Override
    public void onDestroy() {
        h.removeCallbacksAndMessages(null);
        stopSound();
        if (wl != null && wl.isHeld()) wl.release();
        wl = null;
        if (self == this) self = null;
        stopForeground(Service.STOP_FOREGROUND_REMOVE);
        super.onDestroy();
    }
}
