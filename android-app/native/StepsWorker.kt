package com.vasek.app

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import kotlinx.coroutines.CancellationException

/** The hourly look at your steps while Dingus is closed. Without the background permission it does nothing, and steps update when Dingus opens. */
class StepsWorker(c: Context, p: WorkerParameters) : CoroutineWorker(c, p) {
    override suspend fun doWork(): Result {
        val c = applicationContext
        try {
            if (Steps.on(c) && Steps.background(c) && Steps.BACKGROUND in Steps.granted(c)) {
                Steps.sync(c)
                Steps.send(c)
            }
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) { // permission just taken away, or Health Connect busy: the next hour tries again
        }
        return Result.success()
    }
}
