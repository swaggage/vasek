package com.vasek.app;

import android.app.Notification;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

import androidx.core.app.NotificationCompat;

/** A quiet notification that keeps Vasek running with the screen off, so sleep sounds and the focus timer carry on. */
public class KeepAliveService extends Service {
    static final int NID = 4210;
    private PowerManager.WakeLock wl;

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent in, int flags, int startId) {
        String title = in == null ? "Vasek" : in.getStringExtra("title");
        String text = in == null ? "" : in.getStringExtra("text");
        Notification n = AlarmStore.note(this, AlarmStore.CH_KEEP, R.drawable.ic_stat_vasek, title == null ? "Vasek" : title, text == null ? "" : text)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setSilent(true)
            .setContentIntent(AlarmStore.openApp(this, "vasek://open", 4))
            .build();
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

    /** Vasek was swiped away: its sounds and timer stopped with it, so the notification goes too. */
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
