package com.vasek.app;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.view.inspector.WindowInspector;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.ImageView;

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
        registerPlugin(DraftsPlugin.class);
        registerPlugin(StepsPlugin.class);
        registerPlugin(PlacePlugin.class);
        ShareIn.from(getIntent(), savedInstanceState != null); // opened by sharing to it: the page asks for the text once it's ready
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

    /** Something was shared to Dingus while it was already running. */
    @Override
    protected void onNewIntent(Intent intent) {
        boolean shared = ShareIn.from(intent, false);
        super.onNewIntent(intent);
        setIntent(intent);
        if (shared) nudge();
    }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("vasek_ui", MODE_PRIVATE); }

    /** While Money is open behind its fingerprint lock, no picture of Dingus is kept for the recent-apps view. Before Android 13 that also stops screenshots. */
    static void recents(Activity a) {
        boolean on = prefs(a).getBoolean("private", false);
        if (Build.VERSION.SDK_INT >= 33) a.setRecentsScreenshotEnabled(!on);
        else if (on) a.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        else a.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
        if (!on && a instanceof MainActivity) ((MainActivity) a).cover(false);
    }

    private View cover;

    /** Swiping up to recent apps shows the app itself, still running, so that needs a cover too, not only a missing picture. */
    @Override
    public void onWindowFocusChanged(boolean has) {
        super.onWindowFocusChanged(has);
        cover(!has && prefs(this).getBoolean("private", false) && !ownWindow());
    }

    private void cover(boolean on) {
        if (on == (cover != null)) return;
        ViewGroup root = (ViewGroup) getWindow().getDecorView();
        if (!on) { root.removeView(cover); cover = null; return; }
        FrameLayout f = new FrameLayout(this);
        f.setBackgroundResource(R.color.vasek_bg);
        ImageView i = new ImageView(this);
        i.setImageResource(R.mipmap.ic_launcher_round);
        int d = Math.round(96 * getResources().getDisplayMetrics().density);
        f.addView(i, new FrameLayout.LayoutParams(d, d, Gravity.CENTER));
        root.addView(f, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        cover = f;
    }

    /** A date picker or a list of choices that belongs to Dingus takes the focus too, and must not blank the page behind it. */
    private boolean ownWindow() {
        if (Build.VERSION.SDK_INT < 29) return false;
        for (View v : WindowInspector.getGlobalWindowViews()) if (v != getWindow().getDecorView() && v.isShown() && v.getContext() != getApplicationContext()) return true;
        return false;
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
