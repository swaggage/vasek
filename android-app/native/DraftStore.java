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
 * Emails waiting for Dingus to open, encrypted (AES-256-GCM) with their own key in Android's Keystore. Kept apart from
 * BankStore on purpose, so nothing done here can touch card payments.
 * "mail": what's waiting. "seen": keys of the last ones handed over, so a repeated notification doesn't bring them back.
 */
final class DraftStore {
    private DraftStore() {}

    private static final String ALIAS = "dingus_drafts", KS = "AndroidKeyStore";

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("dingus_drafts", Context.MODE_PRIVATE); }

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
        try {
            String s = prefs(c).getString("e_" + list, null);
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
            return prefs(c).edit().putString("e_" + list, Base64.encodeToString(out, Base64.NO_WRAP)).commit();
        } catch (Exception e) {
            return false;
        }
    }

    /** Both switches off: what was waiting and the key both go. */
    static synchronized void wipe(Context c) {
        prefs(c).edit().remove("e_mail").remove("e_seen").commit();
        try {
            KeyStore ks = KeyStore.getInstance(KS);
            ks.load(null);
            ks.deleteEntry(ALIAS);
        } catch (Exception ignored) {
        }
    }
}
