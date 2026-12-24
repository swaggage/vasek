package com.vasek.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.ext.SdkExtensions;

import androidx.health.connect.client.HealthConnectClient;
import androidx.health.connect.client.HealthConnectFeatures;
import androidx.health.connect.client.aggregate.AggregationResult;
import androidx.health.connect.client.permission.HealthPermission;
import androidx.health.connect.client.records.StepsRecord;
import androidx.health.connect.client.request.AggregateRequest;
import androidx.health.connect.client.request.ChangesTokenRequest;
import androidx.health.connect.client.response.ChangesResponse;
import androidx.health.connect.client.time.TimeRangeFilter;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;

import org.json.JSONException;
import org.json.JSONObject;

import java.time.LocalDate;
import java.util.Collections;
import java.util.Iterator;
import java.util.Set;
import java.util.concurrent.TimeUnit;

import kotlin.coroutines.EmptyCoroutineContext;
import kotlin.jvm.JvmClassMappingKt;
import kotlinx.coroutines.BuildersKt;

/**
 * Steps from Health Connect. Android itself counts them with the phone's low-power step sensor (TYPE_STEP_COUNTER) once an
 * app has been allowed to read steps, so nothing of Dingus's has to stay running. We only ever ask for daily totals.
 * Everything here waits for an answer, so never call it on the main thread.
 */
final class Steps {
    private Steps() {}

    static final int DAYS = 7;
    private static final String WORK = "dingus_steps";

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("dingus_steps", Context.MODE_PRIVATE); }
    static boolean on(Context c) { return prefs(c).getBoolean("on", false); }

    /** Health Connect is there and can be used. */
    static boolean available(Context c) { return Build.VERSION.SDK_INT >= 26 && HealthConnectClient.getSdkStatus(c) == HealthConnectClient.SDK_AVAILABLE; }

    /** The phone counts by itself: Android 14 with SDK extension 20. Without it, steps only appear if another app (Samsung Health, for example) saves them. */
    static boolean onDevice() { return Build.VERSION.SDK_INT >= 34 && SdkExtensions.getExtensionVersion(Build.VERSION_CODES.UPSIDE_DOWN_CAKE) >= 20; }

    static boolean background(Context c) {
        return available(c) && HealthConnectClient.getOrCreate(c).getFeatures().getFeatureStatus(HealthConnectFeatures.FEATURE_READ_HEALTH_DATA_IN_BACKGROUND) == HealthConnectFeatures.FEATURE_STATUS_AVAILABLE;
    }

    private interface Ask<T> { Object with(kotlin.coroutines.Continuation<? super T> k); }

    /** Health Connect only speaks Kotlin coroutines; this waits for one from Java. */
    private static <T> T await(Ask<T> a) throws InterruptedException {
        return BuildersKt.runBlocking(EmptyCoroutineContext.INSTANCE, (scope, k) -> a.with(k));
    }

    static Set<String> granted(Context c) throws InterruptedException {
        HealthConnectClient h = HealthConnectClient.getOrCreate(c);
        return await(k -> h.getPermissionController().getGrantedPermissions(k));
    }

    static JSONObject saved(Context c) {
        try { return new JSONObject(prefs(c).getString("days", "{}")); } catch (JSONException e) { return new JSONObject(); }
    }

    /**
     * Today and the 6 days before. Asks Health Connect's change list first, and adds up again only if something changed or
     * it's a new day. The totals replace the old ones for the same date, so running it twice changes nothing.
     */
    static synchronized void sync(Context c) throws InterruptedException, JSONException {
        if (!on(c) || !available(c) || !granted(c).contains(HealthPermission.READ_STEPS)) return;
        HealthConnectClient h = HealthConnectClient.getOrCreate(c);
        String token = prefs(c).getString("token", null), today = LocalDate.now().toString();
        boolean changed = token == null || !saved(c).has(today);
        while (token != null) {
            String t = token;
            ChangesResponse r;
            try { r = await(k -> h.getChanges(t, k)); } catch (IllegalArgumentException | IllegalStateException e) { token = null; changed = true; break; } // a token it no longer knows
            if (r.getChangesTokenExpired()) { token = null; changed = true; break; } // Dingus wasn't opened for 30 days
            changed |= !r.getChanges().isEmpty();
            token = r.getNextChangesToken();
            if (!r.hasMore()) break;
        }
        if (token == null) token = await(k -> h.getChangesToken(new ChangesTokenRequest(Collections.singleton(JvmClassMappingKt.getKotlinClass(StepsRecord.class)), Collections.emptySet()), k)); // before adding up, so nothing in between is missed
        if (changed) {
            JSONObject days = saved(c);
            LocalDate d0 = LocalDate.now();
            long now = System.currentTimeMillis();
            for (int i = 0; i < DAYS; i++) {
                LocalDate d = d0.minusDays(i);
                // No filter on who counted them: since June 2026 the phone's own steps carry a made-up app name, and adding up already leaves out doubles
                AggregateRequest q = new AggregateRequest(Collections.singleton(StepsRecord.COUNT_TOTAL), TimeRangeFilter.between(d.atStartOfDay(), d.plusDays(1).atStartOfDay()), Collections.emptySet());
                AggregationResult r = await(k -> h.aggregate(q, k));
                Long n = r.get(StepsRecord.COUNT_TOTAL);
                if (n == null) { if (i == 0) days.put(d.toString(), new JSONObject().put("count", 0).put("at", now)); continue; } // nothing for that day: keep what we had
                JSONObject was = days.optJSONObject(d.toString());
                if (i == 0 || was == null || was.optLong("count") != n) days.put(d.toString(), new JSONObject().put("count", n.longValue()).put("at", now));
            }
            String from = d0.minusDays(DAYS - 1).toString();
            for (Iterator<String> it = days.keys(); it.hasNext(); ) if (it.next().compareTo(from) < 0) it.remove();
            prefs(c).edit().putString("days", days.toString()).putString("token", token).commit();
        } else prefs(c).edit().putString("token", token).commit();
    }

    /** Once an hour, when the battery isn't low. Android's shortest is 15 minutes; an hour stays far from Health Connect's limit on reading in the background. */
    static void schedule(Context c) {
        PeriodicWorkRequest w = new PeriodicWorkRequest.Builder(StepsWorker.class, 1, TimeUnit.HOURS)
            .setConstraints(new Constraints.Builder().setRequiresBatteryNotLow(true).build()).build();
        WorkManager.getInstance(c).enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.KEEP, w);
    }

    static void off(Context c) {
        WorkManager.getInstance(c).cancelUniqueWork(WORK);
        prefs(c).edit().clear().commit();
    }
}
