package com.vasek.app

import androidx.activity.result.ActivityResultLauncher
import androidx.health.connect.client.PermissionController
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

/** Steps for the page: it reads the last 7 days when Dingus opens or comes back, and saves them to your account from there. */
@CapacitorPlugin(name = "DingusSteps")
class StepsPlugin : Plugin() {
    private val work = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private lateinit var ask: ActivityResultLauncher<Set<String>>
    private var after: (() -> Unit)? = null // what to do once Android's permission screen closes

    override fun load() {
        ask = bridge.registerForActivityResult(PermissionController.createRequestPermissionResultContract()) { after?.also { after = null }?.invoke() }
    }

    override fun handleOnDestroy() = work.cancel()

    /** Runs away from the main thread and always answers the page. */
    private fun answer(call: PluginCall, job: suspend () -> JSObject) {
        work.launch {
            try { call.resolve(job()) } catch (e: CancellationException) { throw e } catch (e: Exception) { call.reject(e.javaClass.simpleName) }
        }
    }

    private suspend fun may(what: String) = Steps.available(context) && what in Steps.granted(context)

    private suspend fun state(): JSObject {
        val p = Steps.prefs(context)
        return JSObject().put("available", Steps.available(context)).put("onDevice", Steps.onDevice()).put("background", Steps.background(context))
            .put("on", Steps.on(context) && may(Steps.READ)).put("closed", p.getBoolean("closed", false) && may(Steps.BACKGROUND)).put("sentAt", p.getLong("sentAt", 0))
    }

    private fun permission(call: PluginCall, want: Set<String>, then: suspend () -> JSObject) {
        activity.runOnUiThread {
            if (after != null) { call.reject("busy"); return@runOnUiThread }
            after = { answer(call, then) }
            try { ask.launch(want) } catch (e: Exception) { after = null; call.reject(e.javaClass.simpleName) }
        }
    }

    @PluginMethod
    fun status(call: PluginCall) = answer(call) { state() }

    @PluginMethod
    fun turnOn(call: PluginCall) = answer2(call) {
        if (!Steps.available(context)) { call.resolve(JSObject().put("on", false)); return@answer2 }
        permission(call, if (Steps.background(context)) setOf(Steps.READ, Steps.BACKGROUND) else setOf(Steps.READ)) {
            if (may(Steps.READ)) {
                Steps.prefs(context).edit().putBoolean("on", true).commit()
                Steps.schedule(context)
            }
            state()
        }
    }

    /** Stops the hourly look and forgets the totals and the sign-in on the phone. The permission itself is taken back in Android's Health Connect settings. */
    @PluginMethod
    fun turnOff(call: PluginCall) = answer(call) { Steps.off(context); state() }

    /** "Update while Dingus is closed". On: { on: true, uid, refresh, key, project }, the page's own sign-in. Off: { on: false }. */
    @PluginMethod
    fun setClosed(call: PluginCall) = answer2(call) {
        val me = if (call.getBoolean("on", false) == true) StepsCloud.account(call.getString("uid"), call.getString("refresh"), call.getString("key"), call.getString("project")) else null
        if (me == null || !Steps.on(context) || !Steps.background(context)) { Steps.closed(context, null); call.resolve(state()); return@answer2 }
        val keep: suspend () -> JSObject = { Steps.closed(context, if (may(Steps.BACKGROUND)) me else null); state() }
        if (may(Steps.BACKGROUND) || call.getBoolean("quiet", false) == true) call.resolve(keep()) else permission(call, setOf(Steps.BACKGROUND), keep)
    }

    /** Like answer, for calls that may first have to wait for a permission. */
    private fun answer2(call: PluginCall, job: suspend () -> Unit) {
        work.launch {
            try { job() } catch (e: CancellationException) { throw e } catch (e: Exception) { call.reject(e.javaClass.simpleName) }
        }
    }

    @PluginMethod
    fun getSteps(call: PluginCall) = answer(call) {
        try { Steps.sync(context) } catch (e: CancellationException) { throw e } catch (_: Exception) { } // the last totals still go back
        val out = JSArray()
        val days = Steps.saved(context)
        for (d in days.keys()) days.optJSONObject(d)?.let { out.put(JSObject().put("date", d).put("count", it.optLong("count")).put("at", it.optLong("at"))) }
        state().put("days", out)
    }
}
