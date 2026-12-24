package com.vasek.app;

import android.content.Context;
import android.content.SharedPreferences;

/**
 * The sign-in StepsWorker needs to save your steps while Dingus is closed. It's only here while "Update while Dingus is
 * closed" is on, sealed with a key that can't leave the phone, and can't be read before the first unlock after a restart.
 * If it can't be sealed, nothing is kept.
 */
final class StepsAccount {
    private StepsAccount() {}

    private static final PhoneKey KEY = new PhoneKey("dingus_steps_account");

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("dingus_steps_account", Context.MODE_PRIVATE); }

    static synchronized boolean put(Context c, StepsCloud.Account a) {
        try {
            return prefs(c).edit().putString("sealed", Sealed.seal(a.toString(), KEY)).commit();
        } catch (Exception e) {
            return false;
        }
    }

    /** Null if there is none, or if it can't be read right now. */
    static synchronized StepsCloud.Account get(Context c) {
        String s = prefs(c).getString("sealed", null);
        if (s == null) return null;
        try {
            return StepsCloud.read(Sealed.open(s, KEY));
        } catch (Sealed.Gone e) {
            forget(c);
            return null;
        } catch (Exception e) {
            return null;
        }
    }

    static synchronized void forget(Context c) {
        prefs(c).edit().clear().commit();
        KEY.delete();
    }
}
