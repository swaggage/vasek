package com.vasek.app;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    /** True while Dingus is on screen: an alarm then opens its alarm screen straight away instead of only a banner. */
    static volatile boolean visible;
    private static java.lang.ref.WeakReference<MainActivity> live = new java.lang.ref.WeakReference<>(null);

    /** Something changed outside the page (Done pressed on a reminder): if Dingus is running, let it pick that up now. */
    static void nudge() {
        MainActivity a = live.get();
        if (a == null || a.bridge == null) return;
        a.runOnUiThread(() -> {
            try { a.bridge.getWebView().evaluateJavascript("window.dingusEvents && dingusEvents()", null); } catch (Exception ignored) { }
        });
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(VasekAlarmPlugin.class);
        super.onCreate(savedInstanceState);
        live = new java.lang.ref.WeakReference<>(this);
        recents(this);
        // Back: ask the page first (close a sheet, go back a page, then Home). Only when it says there's nowhere left
        // to go does Dingus go to the background. Added after the plugins, so it runs instead of their handler.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() { back(); }
        });
    }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("vasek_ui", MODE_PRIVATE); }

    /** With the fingerprint lock on Money, the recent-apps view shows Dingus blank. Before Android 13 that also stops screenshots. */
    static void recents(Activity a) {
        boolean on = prefs(a).getBoolean("private", false);
        if (Build.VERSION.SDK_INT >= 33) a.setRecentsScreenshotEnabled(!on);
        else if (on) a.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        else a.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
    }

    private void back() {
        WebView w = bridge == null ? null : bridge.getWebView();
        if (w == null) { moveTaskToBack(true); return; }
        try {
            w.evaluateJavascript("(function(){try{return typeof dingusBack==='function'?String(dingusBack()):'none'}catch(e){return 'none'}})()", r -> {
                if (r == null || r.contains("exit") || r.contains("none")) moveTaskToBack(true);
            });
        } catch (Exception e) {
            moveTaskToBack(true);
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        visible = true;
        if (AlarmService.current != null) showRing(this); // an alarm is ringing: show its Stop button, not the planner
    }

    @Override
    public void onDestroy() {
        if (live.get() == this) live.clear();
        super.onDestroy();
    }

    @Override
    public void onPause() {
        visible = false;
        super.onPause();
    }

    static void showRing(Context c) {
        try {
            c.startActivity(new Intent(c, RingActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (Exception ignored) {
        }
    }
}
