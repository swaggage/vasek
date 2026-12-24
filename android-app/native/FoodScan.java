package com.vasek.app;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;

import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import com.google.android.gms.common.moduleinstall.InstallStatusListener;
import com.google.android.gms.common.moduleinstall.ModuleInstall;
import com.google.android.gms.common.moduleinstall.ModuleInstallClient;
import com.google.android.gms.common.moduleinstall.ModuleInstallRequest;
import com.google.android.gms.common.moduleinstall.ModuleInstallStatusUpdate;
import com.google.mlkit.common.MlKitException;
import com.google.mlkit.vision.barcode.common.Barcode;
import com.google.mlkit.vision.codescanner.GmsBarcodeScanner;
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions;
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning;

/**
 * Reads the barcode on a food packet with Google's own scanner. It opens over Dingus, uses the camera itself and hands
 * back only the number, so Dingus has no camera permission and never sees a picture.
 * Answers { code } or { why }: cancel (closed it), ready (Google has just finished setting it up: ask again),
 * setup (still being set up, or no internet to do it), play (Google Play services too old), error. note says what Google said.
 */
final class FoodScan {
    private FoodScan() { }

    static void start(final Activity a, final PluginCall call) {
        try {
            final GmsBarcodeScanner s = GmsBarcodeScanning.getClient(a, new GmsBarcodeScannerOptions.Builder()
                .setBarcodeFormats(Barcode.FORMAT_EAN_13, Barcode.FORMAT_EAN_8, Barcode.FORMAT_UPC_A).enableAutoZoom().build());
            final ModuleInstallClient m = ModuleInstall.getClient(a);
            m.areModulesAvailable(s)
                .addOnSuccessListener(r -> { if (r.areModulesAvailable()) scan(s, call); else fetch(m, s, call); })
                .addOnFailureListener(e -> scan(s, call)); // couldn't tell: let the scanner say what's wrong
        } catch (Throwable t) {
            answer(call, null, "error", said(t));
        }
    }

    private static void scan(GmsBarcodeScanner s, PluginCall call) {
        try {
            s.startScan()
                .addOnSuccessListener(b -> { String v = b == null ? null : b.getRawValue(); answer(call, v, v == null ? "error" : "", ""); })
                .addOnCanceledListener(() -> answer(call, null, "cancel", ""))
                .addOnFailureListener(e -> answer(call, null, why(e), said(e)));
        } catch (Throwable t) {
            answer(call, null, "error", said(t));
        }
    }

    private static String why(Exception e) {
        int c = e instanceof MlKitException ? ((MlKitException) e).getErrorCode() : -1;
        if (c == MlKitException.CODE_SCANNER_CANCELLED) return "cancel";
        if (c == MlKitException.UNAVAILABLE || c == MlKitException.CODE_SCANNER_UNAVAILABLE) return "setup";
        if (c == MlKitException.CODE_SCANNER_GOOGLE_PLAY_SERVICES_VERSION_TOO_OLD) return "play";
        return "error";
    }

    private static String said(Throwable t) {
        String s = t.getClass().getSimpleName() + (t instanceof MlKitException ? " " + ((MlKitException) t).getErrorCode() : "") + ": " + t.getMessage();
        return s.length() > 160 ? s.substring(0, 160) : s;
    }

    /**
     * The very first time, Google downloads its scanner (a few MB). Waits up to a minute for it. If Google won't start that
     * download when asked, the scanner is opened anyway, because opening it asks for the download in its own way.
     */
    private static void fetch(final ModuleInstallClient m, final GmsBarcodeScanner s, final PluginCall call) {
        final boolean[] told = { false };
        final InstallStatusListener[] ear = { null };
        final Answer once = why -> {
            if (told[0]) return;
            told[0] = true;
            if (ear[0] != null) m.unregisterListener(ear[0]);
            if (why.isEmpty()) scan(s, call); else answer(call, null, why, "");
        };
        ear[0] = u -> {
            int st = u.getInstallState();
            if (st == ModuleInstallStatusUpdate.InstallState.STATE_COMPLETED) once.say("ready");
            else if (st == ModuleInstallStatusUpdate.InstallState.STATE_FAILED || st == ModuleInstallStatusUpdate.InstallState.STATE_CANCELED) once.say("");
        };
        m.installModules(ModuleInstallRequest.newBuilder().addApi(s).setListener(ear[0]).build())
            .addOnSuccessListener(r -> { if (r.areModulesAlreadyInstalled()) once.say("ready"); })
            .addOnFailureListener(e -> once.say(""));
        new Handler(Looper.getMainLooper()).postDelayed(() -> once.say("setup"), 60000);
    }

    private interface Answer { void say(String why); }

    private static void answer(PluginCall call, String code, String why, String note) {
        JSObject o = new JSObject();
        if (code != null) o.put("code", code);
        o.put("why", why);
        o.put("note", note);
        call.resolve(o);
    }
}
