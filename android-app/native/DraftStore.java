package com.vasek.app;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;

/**
 * Emails waiting for Dingus to open, encrypted (Sealed) with their own key in Android's Keystore. Kept apart from
 * BankStore on purpose, so nothing done here can touch card payments.
 * "mail": what's waiting. "seen": keys of the last ones handed over, so a repeated notification doesn't bring them back.
 */
final class DraftStore {
    private DraftStore() {}

    private static final PhoneKey KEY = new PhoneKey("dingus_drafts");

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("dingus_drafts", Context.MODE_PRIVATE); }

    /** Null when it can't be read right now. Then never put() that list: it would replace everything in it. */
    static synchronized JSONArray get(Context c, String list) {
        try {
            String s = prefs(c).getString("e_" + list, null);
            return s == null ? new JSONArray() : new JSONArray(Sealed.open(s, KEY));
        } catch (Sealed.Gone | JSONException e) {
            return new JSONArray(); // the key was cleared, so nothing can open it again: start again
        } catch (Exception e) {
            return null;
        }
    }

    /** False when it couldn't be encrypted. Nothing is ever written unencrypted instead. */
    static synchronized boolean put(Context c, String list, JSONArray a) {
        try {
            return prefs(c).edit().putString("e_" + list, Sealed.seal(a.toString(), KEY)).commit();
        } catch (Exception e) {
            return false;
        }
    }

    /** Both switches off: what was waiting and the key both go. */
    static synchronized void wipe(Context c) {
        prefs(c).edit().remove("e_mail").remove("e_seen").commit();
        KEY.delete();
    }
}
