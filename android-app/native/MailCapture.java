package com.vasek.app;

import android.app.Notification;
import android.content.Context;
import android.content.res.Resources;
import android.os.Bundle;
import android.service.notification.StatusBarNotification;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Outlook and Gmail notifications that may hold a date, for the draft inbox. Each app has its own switch in Dingus's
 * Settings and both start off. BankListener, the app's one notification listener, hands them over; the rules are in MailRules.
 * Nothing goes into the calendar from here: they wait, encrypted, until Dingus opens and shows them to you.
 */
final class MailCapture {
    private MailCapture() {}

    private static final int MOST = 60, SEEN = 200;

    static boolean on(Context c, String pkg) { return MailRules.source(pkg) && DraftStore.prefs(c).getBoolean(pkg, false); }
    static boolean on(Context c) { return on(c, MailRules.OUTLOOK) || on(c, MailRules.GMAIL); }

    /** @return whether anything changed (Dingus sends its settings each time it opens) */
    static boolean set(Context c, boolean outlook, boolean gmail, boolean undated) {
        if (on(c, MailRules.OUTLOOK) == outlook && on(c, MailRules.GMAIL) == gmail && DraftStore.prefs(c).getBoolean("undated", false) == undated) return false;
        DraftStore.prefs(c).edit().putBoolean(MailRules.OUTLOOK, outlook).putBoolean(MailRules.GMAIL, gmail).putBoolean("undated", undated).commit();
        if (!outlook && !gmail) DraftStore.wipe(c);
        else synchronized (DraftStore.class) { // one switched off: forget what was waiting from it
            JSONArray a = DraftStore.get(c, "mail"), out = waiting(c);
            if (a != null && out.length() != a.length()) DraftStore.put(c, "mail", out);
        }
        return true;
    }

    /** The emails waiting, from the apps that are still switched on. Empty when they can't be read right now. */
    static JSONArray waiting(Context c) {
        JSONArray a = DraftStore.get(c, "mail"), out = new JSONArray();
        for (int i = 0; a != null && i < a.length(); i++) { JSONObject o = a.optJSONObject(i); if (o != null && on(c, o.optString("pkg"))) out.put(o); }
        return out;
    }

    /** Android 15 and later show this instead of a notification they think holds a code. */
    private static String hidden() {
        try {
            Resources r = Resources.getSystem();
            int id = r.getIdentifier("redacted_notification_message", "string", "android");
            return id == 0 ? null : r.getString(id);
        } catch (Exception e) {
            return null;
        }
    }

    private static String str(Bundle b, String k) { CharSequence s = b.getCharSequence(k); return s == null ? "" : s.toString(); }

    static void take(Context c, StatusBarNotification sbn) {
        Notification n = sbn.getNotification();
        if (n == null || MailRules.noise(n.flags) || n.extras == null) return;
        MailRules.Mail m = MailRules.keep(sbn.getPackageName(), n.flags, str(n.extras, Notification.EXTRA_TITLE), str(n.extras, Notification.EXTRA_TEXT), str(n.extras, Notification.EXTRA_BIG_TEXT), hidden(), DraftStore.prefs(c).getBoolean("undated", false));
        if (m == null) return;
        try {
            synchronized (DraftStore.class) {
                JSONArray a = DraftStore.get(c, "mail"), out = new JSONArray(), seen = DraftStore.get(c, "seen");
                if (a == null || seen == null) return; // can't be read right now: better to miss one than to replace them all
                for (int i = 0; i < a.length(); i++) if (m.key.equals(a.getJSONObject(i).optString("key"))) return;
                for (int i = 0; i < seen.length(); i++) if (m.key.equals(seen.optString(i))) return;
                out.put(new JSONObject().put("key", m.key).put("pkg", m.pkg).put("title", m.from).put("text", m.text).put("at", sbn.getPostTime()));
                for (int i = 0; i < a.length() && out.length() < MOST; i++) out.put(a.get(i));
                if (!DraftStore.put(c, "mail", out)) return;
            }
            MainActivity.nudge(); // if Dingus is running it picks this up now
        } catch (JSONException ignored) {
        }
    }

    /** Dingus has them now (keys), or you pressed Delete all (null). */
    static void clear(Context c, JSONArray keys) {
        synchronized (DraftStore.class) {
            JSONArray a = DraftStore.get(c, "mail"), left = new JSONArray(), seen = new JSONArray(), was = DraftStore.get(c, "seen");
            if (a == null || was == null) return;
            String all = keys == null ? null : "|" + join(keys) + "|";
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.optJSONObject(i);
                if (o == null) continue;
                if (all == null || all.contains("|" + o.optString("key") + "|")) seen.put(o.optString("key")); else left.put(o);
            }
            for (int i = 0; i < was.length() && seen.length() < SEEN; i++) seen.put(was.optString(i));
            if (a.length() == left.length()) return;
            DraftStore.put(c, "mail", left);
            DraftStore.put(c, "seen", seen);
        }
    }

    private static String join(JSONArray a) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < a.length(); i++) b.append(i == 0 ? "" : "|").append(a.optString(i));
        return b.toString();
    }
}
