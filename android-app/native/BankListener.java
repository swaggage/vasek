package com.vasek.app;

import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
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
 * Reads only notifications that look like a card payment ("£4.50 at Tesco"), keeps the amount, the shop and the
 * time on the phone, and shows "Log £4.50 at Tesco?". Nothing goes into Dingus until the user taps Log it.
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
    static final Pattern SPEND = Pattern.compile("(?i)\\b(spent|paid|payment|purchase|card|transaction|contactless|debited|apple pay|google pay|wallet)\\b");
    static final Pattern IN = Pattern.compile("(?i)\\b(received|refund|refunded|paid you|sent you|deposit|credited|incoming|salary|top ?up|topped up|cashback|interest|declined|failed)\\b");
    static final Pattern WHO = Pattern.compile("(?i)\\b(?:at|to|with)\\s+([\\p{L}0-9][^.,;!?\\n£]{1,40})");

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
    static boolean on(Context c) { return prefs(c).getBoolean("on", false); }
    static boolean allowed(Context c) { return NotificationManagerCompat.getEnabledListenerPackages(c).contains(c.getPackageName()); }

    static JSONArray list(Context c) {
        try { return new JSONArray(prefs(c).getString("caps", "[]")); } catch (Exception e) { return new JSONArray(); }
    }
    static void save(Context c, JSONArray a) { prefs(c).edit().putString("caps", a.toString()).apply(); }
    static void drop(Context c, String id) {
        JSONArray a = list(c), out = new JSONArray();
        for (int i = 0; i < a.length(); i++) { JSONObject o = a.optJSONObject(i); if (o != null && !id.equals(o.optString("id"))) out.put(o); }
        save(c, out);
        NotificationManagerCompat.from(c).cancel(("cap" + id).hashCode());
    }

    private static volatile BankListener self;

    /** Card payments switched off in Dingus: let go of the phone's notifications, so Android needn't keep Dingus running for them. */
    static void apply(Context c, boolean on) {
        try {
            if (on) { if (allowed(c)) requestRebind(new ComponentName(c, BankListener.class)); }
            else if (self != null) self.requestUnbind();
        } catch (Exception ignored) { }
    }

    @Override
    public void onListenerConnected() {
        self = this;
        if (!on(getApplicationContext())) apply(getApplicationContext(), false);
    }

    @Override
    public void onListenerDisconnected() { self = null; }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        Context c = getApplicationContext();
        try {
            if (!on(c) || sbn == null || c.getPackageName().equals(sbn.getPackageName())) return;
            Bundle ex = sbn.getNotification().extras;
            if (ex == null) return;
            CharSequence t = ex.getCharSequence("android.title"), x = ex.getCharSequence("android.text"), b = ex.getCharSequence("android.bigText");
            String title = t == null ? "" : t.toString(), body = b != null ? b.toString() : x == null ? "" : x.toString(), all = title + " \n" + body;
            boolean bank = BANKS.contains(sbn.getPackageName());
            if (!bank && !SPEND.matcher(all).find()) return;
            if (IN.matcher(all).find()) return;
            Matcher m = AMT.matcher(all);
            if (!m.find()) return;
            int p = Math.round(Float.parseFloat(m.group(1).replace(",", "")) * 100);
            if (p <= 0 || p > 500000) return;
            String who = "";
            Matcher w = WHO.matcher(all);
            if (w.find()) who = w.group(1).trim();
            else if (bank && !title.isEmpty() && !AMT.matcher(title).find()) who = title.trim();
            who = who.replaceAll("\\s+", " ").replaceAll("(?i)\\s+(on|using|with) .*$", "");
            if (who.length() > 40) who = who.substring(0, 40);
            long now = System.currentTimeMillis();
            JSONArray a = list(c);
            for (int i = 0; i < a.length(); i++) { // the same payment shown twice (banks often do)
                JSONObject o = a.optJSONObject(i);
                if (o != null && o.optInt("p") == p && o.optString("who").equalsIgnoreCase(who) && now - o.optLong("at") < 180000) return;
            }
            String id = Long.toString(now, 36);
            JSONObject o = new JSONObject().put("id", id).put("p", p).put("who", who).put("at", now).put("app", sbn.getPackageName());
            JSONArray out = new JSONArray().put(o);
            for (int i = 0; i < a.length() && out.length() < 30; i++) out.put(a.get(i));
            save(c, out);
            ask(c, id, p, who);
        } catch (Exception ignored) {
        }
    }

    private static void ask(Context c, String id, int p, String who) {
        String amt = String.format(Locale.UK, "£%.2f", p / 100.0);
        boolean ru = c.getSharedPreferences("vasek_widget", Context.MODE_PRIVATE).getString("json", "").contains("\"ru\":1");
        Intent open = new Intent(Intent.ACTION_VIEW, Uri.parse("vasek://money")).setPackage(c.getPackageName()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent pi = PendingIntent.getActivity(c, ("cap" + id).hashCode(), open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        NotificationCompat.Builder n = new NotificationCompat.Builder(c, "vasek_task")
                .setSmallIcon(R.drawable.ic_stat_vasek)
                .setContentTitle(ru ? "Записать " + amt + (who.isEmpty() ? "?" : " в " + who + "?") : "Log " + amt + (who.isEmpty() ? "?" : " at " + who + "?"))
                .setContentText(ru ? "Нажми, чтобы записать в Dingus" : "Tap to add it to your spending in Dingus")
                .setContentIntent(pi).setAutoCancel(true).setPriority(NotificationCompat.PRIORITY_DEFAULT);
        try { NotificationManagerCompat.from(c).notify(("cap" + id).hashCode(), n.build()); } catch (SecurityException ignored) { }
    }
}
