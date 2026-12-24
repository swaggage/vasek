package com.vasek.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Context;
import android.location.Location;
import android.location.LocationManager;
import android.os.Build;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

import androidx.core.content.ContextCompat;
import androidx.core.location.LocationManagerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * "Where I am" for the weather. Only Android's rough location, only while Dingus is open, rounded before the page gets it,
 * and never kept here. Android's question appears only for { ask: true }, which the page sends only when it's tapped.
 * Answers { state: "ok", lat, lon }, or { state: "denied" | "off" | "none" } and the page uses your town instead.
 */
@CapacitorPlugin(name = "DingusPlace", permissions = {@Permission(strings = {Manifest.permission.ACCESS_COARSE_LOCATION}, alias = "place")})
public class PlacePlugin extends Plugin {
    private static final long RECENT = 30 * 60000L, WAIT = 15000;

    @PluginMethod
    public void here(PluginCall call) {
        if (getPermissionState("place") == PermissionState.GRANTED) find(call);
        else if (Boolean.TRUE.equals(call.getBoolean("ask", false))) requestPermissionForAlias("place", call, "asked");
        else say(call, "denied");
    }

    @PermissionCallback
    private void asked(PluginCall call) {
        if (getPermissionState("place") == PermissionState.GRANTED) find(call);
        else say(call, "denied");
    }

    private static void say(PluginCall call, String state) { call.resolve(new JSObject().put("state", state)); }

    private static void found(PluginCall call, Location l) {
        double[] p = l == null ? null : Rough.place(l.getLatitude(), l.getLongitude());
        if (p == null) say(call, "none");
        else call.resolve(new JSObject().put("state", "ok").put("lat", p[0]).put("lon", p[1]));
    }

    @SuppressLint("MissingPermission") // checked just above
    private void find(PluginCall call) {
        Context c = getContext();
        LocationManager m = c.getSystemService(LocationManager.class);
        if (m == null || !LocationManagerCompat.isLocationEnabled(m)) { say(call, "off"); return; }
        try {
            String how = null;
            for (String p : new String[] {Build.VERSION.SDK_INT >= 31 ? LocationManager.FUSED_PROVIDER : null, LocationManager.NETWORK_PROVIDER}) {
                if (p == null || !m.getAllProviders().contains(p) || !m.isProviderEnabled(p)) continue;
                if (how == null) how = p;
                Location l = m.getLastKnownLocation(p); // what the phone already knows costs no battery
                if (l != null && (SystemClock.elapsedRealtimeNanos() - l.getElapsedRealtimeNanos()) / 1000000 < RECENT) { found(call, l); return; }
            }
            if (how == null) { say(call, "off"); return; }
            CancellationSignal stop = new CancellationSignal();
            Handler h = new Handler(Looper.getMainLooper());
            boolean[] done = {false}; // only touched on the main thread
            Runnable late = () -> { if (done[0]) return; done[0] = true; stop.cancel(); say(call, "none"); };
            h.postDelayed(late, WAIT);
            LocationManagerCompat.getCurrentLocation(m, how, stop, ContextCompat.getMainExecutor(c), l -> { if (done[0]) return; done[0] = true; h.removeCallbacks(late); found(call, l); });
        } catch (SecurityException e) { // taken away a moment ago
            say(call, "denied");
        }
    }
}
