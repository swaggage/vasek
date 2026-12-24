package com.vasek.app

import android.content.Context
import android.content.SharedPreferences
import android.os.Build
import android.os.ext.SdkExtensions
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.HealthConnectFeatures
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ChangesTokenRequest
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequest
import androidx.work.WorkManager
import java.io.IOException
import java.time.LocalDate
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import org.json.JSONException
import org.json.JSONObject

/**
 * Steps from Health Connect. Android itself counts them with the phone's low-power step sensor (TYPE_STEP_COUNTER) once an
 * app has been allowed to read steps, so nothing of Dingus's has to stay running. We only ever ask for daily totals.
 */
internal object Steps {
    const val DAYS = 7
    const val BACKGROUND = HealthPermission.PERMISSION_READ_HEALTH_DATA_IN_BACKGROUND
    val READ = HealthPermission.getReadPermission(StepsRecord::class)
    private const val WORK = "dingus_steps"
    private val one = Mutex() // the page and the hourly look must not both be at it

    fun prefs(c: Context): SharedPreferences = c.getSharedPreferences("dingus_steps", Context.MODE_PRIVATE)
    fun on(c: Context) = prefs(c).getBoolean("on", false)

    /** Health Connect is there and can be used. */
    fun available(c: Context) = HealthConnectClient.getSdkStatus(c) == HealthConnectClient.SDK_AVAILABLE

    /** The phone counts by itself: Android 14 with SDK extension 20. Without it, steps only appear if another app (Samsung Health, for example) saves them. */
    fun onDevice() = Build.VERSION.SDK_INT >= 34 && SdkExtensions.getExtensionVersion(Build.VERSION_CODES.UPSIDE_DOWN_CAKE) >= 20

    /** This phone's Health Connect can be read while Dingus is closed, if you allow it. */
    fun background(c: Context) = available(c) &&
        HealthConnectClient.getOrCreate(c).features.getFeatureStatus(HealthConnectFeatures.FEATURE_READ_HEALTH_DATA_IN_BACKGROUND) == HealthConnectFeatures.FEATURE_STATUS_AVAILABLE

    suspend fun granted(c: Context): Set<String> = HealthConnectClient.getOrCreate(c).permissionController.getGrantedPermissions()

    fun saved(c: Context): JSONObject = map(c, "days")
    private fun map(c: Context, name: String) = try { JSONObject(prefs(c).getString(name, null) ?: "{}") } catch (_: JSONException) { JSONObject() }

    /**
     * Today and the 6 days before. Asks Health Connect's change list first, and adds up again only if something changed or
     * it's a new day. The totals replace the old ones for the same date, so running it twice changes nothing.
     */
    suspend fun sync(c: Context) = one.withLock {
        if (!on(c) || !available(c) || READ !in granted(c)) return@withLock
        val h = HealthConnectClient.getOrCreate(c)
        val today = LocalDate.now()
        val days = saved(c)
        var token = prefs(c).getString("token", null)
        var changed = token == null || !days.has(today.toString())
        while (token != null) {
            val r = try { h.getChanges(token) } catch (_: IllegalArgumentException) { null } catch (_: IllegalStateException) { null } // a token it no longer knows
            if (r == null || r.changesTokenExpired) { token = null; changed = true; break } // Dingus wasn't opened for 30 days
            if (r.changes.isNotEmpty()) changed = true
            token = r.nextChangesToken
            if (!r.hasMore) break
        }
        if (token == null) token = h.getChangesToken(ChangesTokenRequest(setOf(StepsRecord::class))) // before adding up, so nothing in between is missed
        if (changed) {
            val now = System.currentTimeMillis()
            for (i in 0 until DAYS) {
                val d = today.minusDays(i.toLong())
                val was = days.optJSONObject(d.toString())
                // No filter on who counted them: since June 2026 the phone's own steps carry a made-up app name, and adding up already leaves out doubles
                val n = h.aggregate(AggregateRequest(setOf(StepsRecord.COUNT_TOTAL), TimeRangeFilter.between(d.atStartOfDay(), d.plusDays(1).atStartOfDay())))[StepsRecord.COUNT_TOTAL]
                    ?: if (i == 0) 0L else continue // nothing for that day: keep what we had
                if (i == 0 || was == null || was.optLong("count") != n) days.put(d.toString(), JSONObject().put("count", n).put("at", now))
            }
            recent(days, today)
            prefs(c).edit().putString("days", days.toString()).putString("token", token).commit()
        } else prefs(c).edit().putString("token", token).commit()
    }

    /** Sends the totals your account doesn't have yet, while Dingus is closed. Only if you switched that on. Offline, or if Google says no, the next hour tries again. */
    suspend fun send(c: Context) = one.withLock {
        if (!on(c) || !prefs(c).getBoolean("closed", false)) return@withLock
        val me = StepsAccount.get(c) ?: return@withLock
        val days = saved(c)
        val sent = map(c, "sent")
        val cloud = StepsCloud()
        for (d in days.keys().asSequence().toList().sortedDescending()) {
            val x = days.getJSONObject(d)
            if (sent.optLong(d, -1) == x.optLong("count")) continue
            when (try { withContext(Dispatchers.IO) { cloud.send(me, d, x.optLong("count"), x.optLong("at")) } } catch (_: IOException) { StepsCloud.Result.LATER }) {
                StepsCloud.Result.SAVED -> sent.put(d, x.optLong("count"))
                StepsCloud.Result.SIGNED_OUT -> { StepsAccount.forget(c); return@withLock } // the page hands over a new one when Dingus next opens
                else -> return@withLock
            }
            recent(sent, LocalDate.now())
            prefs(c).edit().putString("sent", sent.toString()).putLong("sentAt", System.currentTimeMillis()).commit()
        }
    }

    private fun recent(days: JSONObject, today: LocalDate) {
        val from = today.minusDays(DAYS - 1L).toString()
        for (d in days.keys().asSequence().toList()) if (d < from) days.remove(d)
    }

    /** Once an hour, when the battery isn't low. Android's shortest is 15 minutes; an hour stays far from Health Connect's limit on reading in the background. */
    fun schedule(c: Context) {
        val w = PeriodicWorkRequest.Builder(StepsWorker::class.java, 1, TimeUnit.HOURS)
            .setConstraints(Constraints.Builder().setRequiresBatteryNotLow(true).build()).build()
        WorkManager.getInstance(c).enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.KEEP, w)
    }

    /** "Update while Dingus is closed": keeps the sign-in it needs, or throws it away. False if it couldn't be kept safely. */
    suspend fun closed(c: Context, me: StepsCloud.Account?): Boolean {
        val kept = me != null && StepsAccount.put(c, me)
        if (!kept) StepsAccount.forget(c) // straight away, even if something is being sent
        one.withLock { prefs(c).edit().putBoolean("closed", kept).apply { if (!kept) remove("sent").remove("sentAt") }.commit() }
        return kept
    }

    suspend fun off(c: Context) {
        WorkManager.getInstance(c).cancelUniqueWork(WORK)
        StepsAccount.forget(c)
        one.withLock { prefs(c).edit().clear().commit() } // after anything still running, or it would write the totals back
    }
}
