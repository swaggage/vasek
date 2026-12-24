package com.vasek.app;

import android.content.Context;

import androidx.activity.result.ActivityResultLauncher;
import androidx.health.connect.client.PermissionController;
import androidx.health.connect.client.permission.HealthPermission;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.util.HashSet;
import java.util.Iterator;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Steps for the page: it reads the last 7 days when Dingus opens or comes back, and saves them to your account from there. */
@CapacitorPlugin(name = "DingusSteps")
public class StepsPlugin extends Plugin {
    private final ExecutorService work = Executors.newSingleThreadExecutor();
    private ActivityResultLauncher<Set<String>> ask;
    private PluginCall waiting;

    @Override
    public void load() { ask = bridge.registerForActivityResult(PermissionController.createRequestPermissionResultContract(), got -> answered()); }

    @Override
    protected void handleOnDestroy() { work.shutdown(); }

    private void answered() {
        PluginCall call = waiting;
        waiting = null;
        Context c = getContext();
        work.execute(() -> {
            boolean ok = false;
            try { ok = Steps.granted(c).contains(HealthPermission.READ_STEPS); } catch (Exception ignored) { }
            if (ok) { Steps.prefs(c).edit().putBoolean("on", true).commit(); Steps.schedule(c); }
            if (call != null) call.resolve(new JSObject().put("on", ok));
        });
    }

    @PluginMethod
    public void status(PluginCall call) {
        Context c = getContext();
        call.resolve(new JSObject().put("available", Steps.available(c)).put("onDevice", Steps.onDevice()).put("background", Steps.background(c)).put("on", Steps.on(c)));
    }

    @PluginMethod
    public void turnOn(PluginCall call) {
        Context c = getContext();
        if (!Steps.available(c) || waiting != null) { call.resolve(new JSObject().put("on", false)); return; }
        Set<String> want = new HashSet<>();
        want.add(HealthPermission.READ_STEPS);
        if (Steps.background(c)) want.add(HealthPermission.PERMISSION_READ_HEALTH_DATA_IN_BACKGROUND);
        waiting = call;
        getActivity().runOnUiThread(() -> ask.launch(want));
    }

    /** Stops the hourly look and forgets the totals on the phone. The permission itself is taken back in Android's Health Connect settings. */
    @PluginMethod
    public void turnOff(PluginCall call) {
        Steps.off(getContext());
        call.resolve(new JSObject().put("on", false));
    }

    @PluginMethod
    public void getSteps(PluginCall call) {
        Context c = getContext();
        work.execute(() -> {
            try { Steps.sync(c); } catch (Exception ignored) { } // the last totals still go back
            JSArray out = new JSArray();
            JSONObject days = Steps.saved(c);
            for (Iterator<String> it = days.keys(); it.hasNext(); ) {
                String d = it.next();
                JSONObject o = days.optJSONObject(d);
                if (o != null) out.put(new JSObject().put("date", d).put("count", o.optLong("count")).put("at", o.optLong("at")));
            }
            call.resolve(new JSObject().put("on", Steps.on(c)).put("days", out));
        });
    }
}
