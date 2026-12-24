package com.vasek.app;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;

/**
 * Card payments waiting on the phone, encrypted (Sealed) with a key that lives in Android's Keystore and can't leave the
 * phone. Two lists: "caps", payments not answered yet, and "log", ones you said to log that Dingus hasn't picked up.
 */
final class BankStore {
    private BankStore() {}

    private static final PhoneKey KEY = new PhoneKey("dingus_bank");

    /** Null when it can't be read right now. Then never put() that list: it would replace every payment in it. */
    static synchronized JSONArray get(Context c, String list) {
        SharedPreferences p = BankListener.prefs(c);
        try {
            if ("caps".equals(list) && p.contains("caps")) { // saved unencrypted by phone apps from before 24/12/2026
                JSONArray old = new JSONArray(p.getString("caps", "[]"));
                if (put(c, "caps", old)) p.edit().remove("caps").commit();
                return old;
            }
            String s = p.getString("e_" + list, null);
            return s == null ? new JSONArray() : new JSONArray(Sealed.open(s, KEY));
        } catch (Sealed.Gone | JSONException e) {
            return new JSONArray(); // the key was cleared, so nothing can open it again: start again
        } catch (Exception e) {
            return null;
        }
    }

    /** Only for showing: empty when it can't be read right now. */
    static JSONArray look(Context c, String list) {
        JSONArray a = get(c, list);
        return a == null ? new JSONArray() : a;
    }

    /** False when it couldn't be encrypted. Nothing is ever written unencrypted instead. */
    static synchronized boolean put(Context c, String list, JSONArray a) {
        try {
            return BankListener.prefs(c).edit().putString("e_" + list, Sealed.seal(a.toString(), KEY)).commit();
        } catch (Exception e) {
            return false;
        }
    }

    /** Switched off: the payments and the key both go. */
    static synchronized void wipe(Context c) {
        BankListener.prefs(c).edit().remove("caps").remove("e_caps").remove("e_log").commit();
        KEY.delete();
    }
}
