package com.vasek.app;

import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Card payments from bank notifications (switched on by the user in Dingus's Settings).
 * Reads notifications from the banking and wallet apps below and no others. From a card payment ("£4.50 at Tesco") it
 * keeps the amount, the shop and the time, encrypted on the phone (BankStore), and asks "Log £4.50 at Tesco?". Nothing
 * goes into Dingus until the user taps Log it, which works straight from the notification.
 * It's the app's only notification listener, so it also passes Outlook and Gmail to MailCapture when those are switched on.
 */
public class BankListener extends NotificationListenerService {
    static final String PREFS = "vasek_bank";
    static final Set<String> BANKS = new HashSet<>(Arrays.asList(
            "co.uk.getmondo", "com.starlingbank.android", "com.revolut.revolut", "com.barclays.android.barclaysmobilebanking",
            "uk.co.hsbc.hsbcukmobilebanking", "com.grppl.android.shell.CMBlloydsTSB73", "com.grppl.android.shell.halifax",
            "com.grppl.android.shell.BOS", "com.rbs.mobile.android.natwest", "com.rbs.mobile.android.rbs", "uk.co.santander.santanderUK",
            "co.uk.Nationwide.Mobile", "com.firstdirect.bankingonthego", "uk.co.tsb.newmobilebank", "uk.co.metrobankonline.mobile.android.production",
            "com.google.android.apps.walletnfcrel", "com.samsung.android.spay", "com.imaginecurve.curve.prd", "com.monese.monese.live", "com.chase.intl"));
    static final Pattern AMT = Pattern.compile("(?:£|GBP\\s?)\\s?(\\d{1,3}(?:,\\d{3})*(?:\\.\\d{1,2})?)");
    static final Pattern NAME = Pattern.compile("(?i)\\b(payment|purchase|card|transaction|contactless|wallet|revolut|monzo|starling|barclays|hsbc|lloyds|halifax|natwest|santander|nationwide|chase|curve)\\b"); // a title like this isn't a shop
    static final Pattern IN = Pattern.compile("(?i)\\b(received|refund|refunded|paid you|sent you|deposit|credited|incoming|salary|top ?up|topped up|cashback|interest|declined|failed)\\b");
    static final Pattern WHO = Pattern.compile("(?i)\\b(?:at|to|with)\\s+([\\p{L}0-9][^.,;!?\\n£]{1,40})");

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
    static boolean on(Context c) { return prefs(c).getBoolean("on", false); }
    static boolean allowed(Context c) { return NotificationManagerCompat.getEnabledListenerPackages(c).contains(c.getPackageName()); }

    static JSONArray list(Context c) { return BankStore.get(c, "caps"); }
    private static JSONArray without(JSONArray a, String id) {
        JSONArray out = new JSONArray();
        for (int i = 0; i < a.length(); i++) { JSONObject o = a.optJSONObject(i); if (o != null && !id.equals(o.optString("id"))) out.put(o); }
        return out;
    }
    static int note(String id) { return ("cap" + id).hashCode(); }

    /** "Not this" on the notification, or answered inside Dingus. */
    static void drop(Context c, String id) {
        synchronized (BankStore.class) { BankStore.put(c, "caps", without(list(c), id)); }
        NotificationManagerCompat.from(c).cancel(note(id));
    }

    /** "Log it" on the notification: moves the payment to the list Dingus adds to your spending (now if it's running, otherwise when it next opens). */
    static void logIt(Context c, String id) {
        JSONObject o;
        synchronized (BankStore.class) {
            JSONArray a = list(c);
            o = AlarmStore.find(a, id);
            if (o == null) { NotificationManagerCompat.from(c).cancel(note(id)); return; } // answered already
            if (!BankStore.put(c, "log", without(BankStore.get(c, "log"), id).put(o))) return;
            BankStore.put(c, "caps", without(a, id));
        }
        boolean ru = AlarmStore.ru(c);
        String amt = amount(o.optInt("p")), who = o.optString("who");
        NotificationCompat.Builder n = new NotificationCompat.Builder(c, AlarmStore.CH_PAY).setSmallIcon(R.drawable.ic_stat_vasek).setColor(0xFFFFC23D)
            .setContentTitle(ru ? "Записано: " + amt + (who.isEmpty() ? "" : ", " + who) : "Logged " + amt + (who.isEmpty() ? "" : " at " + who))
            .setOnlyAlertOnce(true).setSilent(true).setAutoCancel(true).setTimeoutAfter(5000)
            .setContentIntent(AlarmStore.openApp(c, "vasek://money", 5));
        AlarmStore.notify(c, note(id), n.build());
        MainActivity.nudge();
    }

    /** What "Log it" has collected; Dingus says which ones it has saved. */
    static void logged(Context c, JSONArray ids) {
        synchronized (BankStore.class) {
            JSONArray a = BankStore.get(c, "log");
            for (int i = 0; ids != null && i < ids.length(); i++) a = without(a, ids.optString(i));
            BankStore.put(c, "log", a);
        }
    }
    static String amount(int p) { return String.format(Locale.UK, "£%.2f", p / 100.0); }

    /** The banking and wallet apps above. The phone-app test on GitHub uses a test build, where Android's own shell may stand in for one. */
    static boolean bank(Context c, String pkg) {
        return BANKS.contains(pkg) || ("com.android.shell".equals(pkg) && (c.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);
    }

    private static volatile BankListener self;

    /** Card payments and email drafts both switched off in Dingus: let go of the phone's notifications, so Android needn't keep Dingus running for them. */
    static void apply(Context c, boolean on) {
        try {
            if (on || MailCapture.on(c)) { if (allowed(c)) requestRebind(new ComponentName(c, BankListener.class)); }
            else if (self != null) self.requestUnbind();
        } catch (Exception ignored) { }
    }

    @Override
    public void onListenerConnected() {
        self = this;
        if (!on(getApplicationContext())) apply(getApplicationContext(), false); // stays if email drafts need it
    }

    @Override
    public void onListenerDisconnected() {
        self = null;
        Context c = getApplicationContext();
        if (on(c) || MailCapture.on(c)) apply(c, true); // Android let go of it while something is still switched on: ask to be connected again
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        Context c = getApplicationContext();
        if (sbn != null && MailCapture.on(c, sbn.getPackageName())) { // Outlook or Gmail, switched on for the draft inbox
            try { MailCapture.take(c, sbn); } catch (Exception ignored) { }
            return;
        }
        try {
            if (sbn == null || !bank(c, sbn.getPackageName()) || !on(c)) return; // any other app: not even looked at
            Bundle ex = sbn.getNotification().extras;
            if (ex == null) return;
            CharSequence t = ex.getCharSequence("android.title"), x = ex.getCharSequence("android.text"), b = ex.getCharSequence("android.bigText");
            String title = t == null ? "" : t.toString(), body = b != null ? b.toString() : x == null ? "" : x.toString(), all = title + " \n" + body;
            if (IN.matcher(all).find()) return;
            Matcher m = AMT.matcher(all);
            if (!m.find()) return;
            int p = Math.round(Float.parseFloat(m.group(1).replace(",", "")) * 100);
            if (p <= 0 || p > 500000) return;
            String who = "";
            Matcher w = WHO.matcher(all);
            if (w.find()) who = w.group(1).trim();
            else if (!title.isEmpty() && !AMT.matcher(title).find() && !NAME.matcher(title).find()) who = title.trim();
            who = who.replaceAll("\\s+", " ").replaceAll("(?i)\\s+(on|using|with) .*$", "");
            who = who.replaceAll("[^\\p{L}\\p{N}&'’.\\- ]", "").trim(); // no emoji
            if (who.length() > 40) who = who.substring(0, 40);
            long now = System.currentTimeMillis();
            String id = Long.toString(now, 36), app = sbn.getPackageName();
            synchronized (BankStore.class) {
                JSONArray a = list(c), l = BankStore.get(c, "log");
                if (twice(a, p, who, app, now) || twice(l, p, who, app, now)) return;
                JSONArray out = new JSONArray().put(new JSONObject().put("id", id).put("p", p).put("who", who).put("at", now).put("app", app));
                for (int i = 0; i < a.length() && out.length() < 30; i++) out.put(a.get(i));
                if (!BankStore.put(c, "caps", out)) return;
            }
            ask(c, id, p, who);
        } catch (Exception ignored) {
        }
    }

    /** The same payment shown twice within 3 minutes: a bank updating its notification, or the bank and Google Wallet both telling you. */
    private static boolean twice(JSONArray a, int p, String who, String app, long now) {
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o != null && o.optInt("p") == p && now - o.optLong("at") < 180000 && (o.optString("who").equalsIgnoreCase(who) || !app.equals(o.optString("app")))) return true;
        }
        return false;
    }

    private static void ask(Context c, String id, int p, String who) {
        String amt = amount(p);
        boolean ru = AlarmStore.ru(c);
        AlarmStore.channels(c);
        NotificationCompat.Builder n = new NotificationCompat.Builder(c, AlarmStore.CH_PAY)
                .setSmallIcon(R.drawable.ic_stat_vasek).setColor(0xFFFFC23D)
                .setContentTitle(ru ? "Записать " + amt + (who.isEmpty() ? "?" : " в " + who + "?") : "Log " + amt + (who.isEmpty() ? "?" : " at " + who + "?"))
                .setContentText(ru ? "Одно нажатие добавит это в расходы" : "One tap adds it to your spending")
                .setVisibility(NotificationCompat.VISIBILITY_PRIVATE) // hidden on the lock screen if your phone hides sensitive notifications
                .setContentIntent(AlarmStore.openApp(c, "vasek://money", 5)).setAutoCancel(true).setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .addAction(0, ru ? "Записать" : "Log it", AlarmStore.upd(c, AlarmStore.A_BLOG, id))
                .addAction(0, ru ? "Не надо" : "Not this", AlarmStore.upd(c, AlarmStore.A_BDROP, id));
        AlarmStore.notify(c, note(id), n.build());
    }
}
