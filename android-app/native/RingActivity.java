package com.vasek.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.KeyguardManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONException;
import org.json.JSONObject;

/**
 * The alarm screen. It shows over the lock screen and turns the screen on. The page itself is ring.html, which is built into
 * the app. After a restart, until the phone is first unlocked, Android can't show pages, so PlainRing stands in.
 */
public class RingActivity extends Activity {
    private boolean done;
    private WebView web;
    private JSONObject shown;
    private BroadcastReceiver onUnlock;
    private static java.lang.ref.WeakReference<RingActivity> live = new java.lang.ref.WeakReference<>(null);

    /** The alarm stopped some other way (snoozed or answered from its notification, or nobody answered for 10 minutes):
     *  close this screen. It keeps the phone's screen on, so left open it would stay lit for hours. */
    static void close() {
        RingActivity a = live.get();
        if (a == null) return;
        a.runOnUiThread(() -> {
            if (AlarmService.current == null && !a.done) a.finish();
        });
    }

    /** Another alarm has taken over from the one on this screen: start the screen again for that one. */
    static void refresh() {
        RingActivity a = live.get();
        if (a == null) return;
        a.runOnUiThread(() -> {
            if (AlarmService.current != null && AlarmService.current != a.shown) a.recreate();
        });
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        JSONObject a = AlarmService.current;
        if (a == null) {
            finish();
            return;
        }
        live = new java.lang.ref.WeakReference<>(this);
        shown = a;
        FrameLayout box = new FrameLayout(this);
        box.setBackgroundColor(0xFF2B111C);
        if (AlarmStore.unlocked(this)) page(box); else plain(box, a);
        if (Build.VERSION.SDK_INT >= 30) {
            box.setOnApplyWindowInsetsListener((v, ins) -> {
                Insets i = ins.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(box);
        if (web != null) web.loadUrl("file:///android_asset/public/ring.html");
        if (b == null && getIntent() != null && getIntent().getBooleanExtra("quick", false) && AlarmStore.taps(a)) { // b: not when the screen starts again, maybe for another alarm
            box.post(this::dismiss); // "Stop" on the notification, for an alarm that stops with a tap
        }
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, () -> { /* Back does nothing while the alarm rings */ });
        }
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void page(FrameLayout box) {
        web = new WebView(this);
        web.setBackgroundColor(0xFF2B111C);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.addJavascriptInterface(new Bridge(), "VasekRing");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return true; // the alarm screen never leaves itself
            }
        });
        box.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
    }

    /** Before the first unlock after a restart. Once it's unlocked, the usual screen takes over if the alarm is still going. */
    private void plain(FrameLayout box, JSONObject a) {
        box.addView(new PlainRing(this, a, AlarmStore.canSnooze(a, AlarmService.snoozes), this::dismiss, this::snooze, () -> {
            AlarmService.quiet(25); // long enough to type a PIN
            KeyguardManager km = getSystemService(KeyguardManager.class);
            if (km != null) km.requestDismissKeyguard(this, null);
        }), new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        onUnlock = new BroadcastReceiver() {
            @Override
            public void onReceive(Context c, Intent i) { if (!done && AlarmService.current != null) recreate(); }
        };
        registerReceiver(onUnlock, new IntentFilter(Intent.ACTION_USER_UNLOCKED));
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        // Back does nothing while the alarm rings
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        JSONObject a = AlarmService.current;
        if (a == null) finish();
        else if (a != shown) recreate(); // still here from the alarm before, perhaps waiting for your PIN
        else if (intent.getBooleanExtra("quick", false) && AlarmStore.taps(a)) dismiss();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (AlarmService.current == null && !done) finish(); // stopped from somewhere else
    }

    @Override
    protected void onDestroy() {
        if (live.get() == this) live.clear();
        if (onUnlock != null) unregisterReceiver(onUnlock);
        onUnlock = null;
        if (web != null) {
            web.removeJavascriptInterface("VasekRing");
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    private void dismiss() {
        if (done) return;
        done = true;
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); // from here the screen may go off as usual, also while it waits for your PIN
        JSONObject a = AlarmService.current;
        boolean test = a != null && "test".equals(a.optString("id"));
        AlarmStore.dismiss(getApplicationContext());
        openApp(test ? "vasek://alarm" : "vasek://woke");
    }

    private void snooze() {
        if (done) return;
        JSONObject a = AlarmService.current;
        if (a == null || !AlarmStore.canSnooze(a, AlarmService.snoozes)) return;
        done = true;
        AlarmStore.snooze(getApplicationContext());
        finish();
    }

    /** After the alarm, Dingus opens so you can log the night. If the phone is locked it asks you to unlock first. */
    private void openApp(String url) {
        final Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url), this, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        KeyguardManager km = getSystemService(KeyguardManager.class);
        if (Build.VERSION.SDK_INT >= 26 && km != null && km.isKeyguardLocked()) {
            km.requestDismissKeyguard(this, new KeyguardManager.KeyguardDismissCallback() {
                @Override
                public void onDismissSucceeded() {
                    go(i);
                }

                @Override
                public void onDismissCancelled() {
                    finish();
                }

                @Override
                public void onDismissError() {
                    finish();
                }
            });
        } else {
            go(i);
        }
    }

    private void go(Intent i) {
        try {
            startActivity(i);
        } catch (Exception ignored) {
        }
        finish();
    }

    private class Bridge {
        @JavascriptInterface
        public String info() {
            JSONObject a = AlarmService.current;
            JSONObject o = new JSONObject();
            if (a == null) return "{}";
            try {
                int n = AlarmService.snoozes, max = a.optInt("snzMax", 3);
                o.put("label", a.optString("label", ""));
                o.put("stop", a.optString("stop", ""));
                o.put("task", a.optString("task", "none"));
                o.put("ru", a.optInt("ru", 0));
                o.put("lvl", a.optString("lvl", "normal"));
                o.put("snz", a.optInt("snz", 10));
                o.put("canSnooze", AlarmStore.canSnooze(a, n));
                o.put("snzLeft", max == 0 ? -1 : Math.max(0, max - n));
            } catch (JSONException ignored) {
            }
            return o.toString();
        }

        @JavascriptInterface
        public void dismiss() {
            runOnUiThread(RingActivity.this::dismiss);
        }

        @JavascriptInterface
        public void snooze() {
            runOnUiThread(RingActivity.this::snooze);
        }

        @JavascriptInterface
        public void quiet(int seconds) {
            AlarmService.quiet(seconds);
        }

        @JavascriptInterface
        public void buzz() {
            Vibrator v = getSystemService(Vibrator.class);
            if (v == null || !v.hasVibrator()) return;
            if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(120, VibrationEffect.DEFAULT_AMPLITUDE));
            else v.vibrate(120);
        }
    }
}
