package com.vasek.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import org.json.JSONArray;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Card payments waiting on the phone, encrypted (AES-256-GCM) with a key that lives in Android's Keystore and can't leave
 * the phone. Two lists: "caps", payments not answered yet, and "log", ones you said to log that Dingus hasn't picked up.
 */
final class BankStore {
    private BankStore() {}

    private static final String ALIAS = "dingus_bank", KS = "AndroidKeyStore";

    private static SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance(KS);
        ks.load(null);
        SecretKey k = (SecretKey) ks.getKey(ALIAS, null);
        if (k != null) return k;
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KS);
        g.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
        return g.generateKey();
    }

    static synchronized JSONArray get(Context c, String list) {
        SharedPreferences p = BankListener.prefs(c);
        try {
            if ("caps".equals(list) && p.contains("caps")) { // saved unencrypted by phone apps from before 24/12/2026
                JSONArray old = new JSONArray(p.getString("caps", "[]"));
                put(c, "caps", old);
                p.edit().remove("caps").commit();
                return old;
            }
            String s = p.getString("e_" + list, null);
            if (s == null) return new JSONArray();
            byte[] b = Base64.decode(s, Base64.NO_WRAP);
            Cipher x = Cipher.getInstance("AES/GCM/NoPadding");
            x.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, b, 0, 12));
            return new JSONArray(new String(x.doFinal(b, 12, b.length - 12), StandardCharsets.UTF_8));
        } catch (Exception e) {
            return new JSONArray(); // unreadable (for example the key was cleared): start again
        }
    }

    /** False when it couldn't be encrypted. Nothing is ever written unencrypted instead. */
    static synchronized boolean put(Context c, String list, JSONArray a) {
        try {
            Cipher x = Cipher.getInstance("AES/GCM/NoPadding");
            x.init(Cipher.ENCRYPT_MODE, key());
            byte[] iv = x.getIV(), d = x.doFinal(a.toString().getBytes(StandardCharsets.UTF_8)), out = new byte[iv.length + d.length];
            System.arraycopy(iv, 0, out, 0, iv.length);
            System.arraycopy(d, 0, out, iv.length, d.length);
            return BankListener.prefs(c).edit().putString("e_" + list, Base64.encodeToString(out, Base64.NO_WRAP)).commit();
        } catch (Exception e) {
            return false;
        }
    }

    /** Switched off: the payments and the key both go. */
    static synchronized void wipe(Context c) {
        BankListener.prefs(c).edit().remove("caps").remove("e_caps").remove("e_log").commit();
        try {
            KeyStore ks = KeyStore.getInstance(KS);
            ks.load(null);
            ks.deleteEntry(ALIAS);
        } catch (Exception ignored) {
        }
    }
}
