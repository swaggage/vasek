package com.vasek.app;

import android.content.Context;

import androidx.annotation.NonNull;
import androidx.health.connect.client.permission.HealthPermission;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

/** The hourly look at today's steps while Dingus is closed. Without the background permission it does nothing, and steps update when Dingus opens. */
public class StepsWorker extends Worker {
    public StepsWorker(@NonNull Context c, @NonNull WorkerParameters p) { super(c, p); }

    @NonNull
    @Override
    public Result doWork() {
        Context c = getApplicationContext();
        try {
            if (Steps.on(c) && Steps.background(c) && Steps.granted(c).contains(HealthPermission.PERMISSION_READ_HEALTH_DATA_IN_BACKGROUND)) Steps.sync(c);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (Exception ignored) { // permission just taken away, or Health Connect busy: the next hour tries again
        }
        return Result.success();
    }
}
