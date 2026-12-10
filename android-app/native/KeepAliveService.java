package com.vasek.app;

import android.app.Notification;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

import androidx.core.app.NotificationCompat;

/** A quiet notification that keeps Dingus running with the screen off, so sleep sounds and the focus timer carry on. */
public class KeepAliveService extends Service {
    static final int NID = 4210;
    private PowerManager.WakeLock wl;

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent in, int flags, int startId) {
        String title = in == null ? "Dingus" : in.getStringExtra("title");
        String text = in == null ? "" : in.getStringExtra("text");
        long end = in == null ? 0 : in.getLongExtra("end", 0);
        NotificationCompat.Builder b = AlarmStore.note(this, AlarmStore.CH_KEEP, R.drawable.ic_stat_vasek, title == null ? "Dingus" : title, text == null ? "" : text)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setSilent(true)
            .setContentIntent(AlarmStore.openApp(this, in != null && in.getStringExtra("url") != null ? in.getStringExtra("url") : "vasek://open", 4));
        if (end > System.currentTimeMillis()) {
            // a live countdown in the notification (and on Android 16, a chip in the status bar), without waking the app
            b.setWhen(end).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(true).setCategory(NotificationCompat.CATEGORY_PROGRESS);
        } else if (in != null && in.getLongExtra("since", 0) > 0) {
            b.setWhen(in.getLongExtra("since", 0)).setShowWhen(true).setUsesChronometer(true); // flow mode counts up
        }
        Notification n = b.build();
        if (in != null && in.getBooleanExtra("promote", false)) n.extras.putBoolean("android.requestPromotedOngoing", true); // Android 16 Live Updates
        if (Build.VERSION.SDK_INT >= 29) startForeground(NID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(NID, n);
        if (wl == null) {
            PowerManager pm = getSystemService(PowerManager.class);
            if (pm != null) {
                wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "vasek:keep");
                wl.acquire(4 * 60 * 60 * 1000L); // at most 4 hours
            }
        }
        return START_NOT_STICKY;
    }

    /** Dingus was swiped away: its sounds and timer stopped with it, so the notification goes too. */
    @Override
    public void onTaskRemoved(Intent rootIntent) {
        stopSelf();
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        if (wl != null && wl.isHeld()) wl.release();
        wl = null;
        stopForeground(Service.STOP_FOREGROUND_REMOVE);
        super.onDestroy();
    }
}
