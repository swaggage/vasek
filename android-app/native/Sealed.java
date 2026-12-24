package com.vasek.app;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Base64;

import javax.crypto.AEADBadTagException;
import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Text sealed with AES-256-GCM: the first 12 bytes are the IV, and it's all written as Base64. Nothing from Android in
 * here, so test/run.py can check it. PhoneKey is where the real keys come from.
 */
final class Sealed {
    private Sealed() {}

    private static final String HOW = "AES/GCM/NoPadding";
    private static final int IV = 12, TAG = 16;

    /** find: null only when there really is no key. Any trouble looking for it is thrown. */
    interface Keys {
        SecretKey find() throws Exception;
        SecretKey make() throws Exception;
    }

    /** Nothing can ever open it again, so starting afresh loses nothing. Any other exception means "not right now": leave it alone. */
    static final class Gone extends Exception {
        private static final long serialVersionUID = 1;
        Gone(String why) { super(why); }
    }

    static String open(String sealed, Keys keys) throws Exception {
        SecretKey k = keys.find();
        if (k == null) throw new Gone("no key");
        byte[] b;
        try {
            b = Base64.getDecoder().decode(sealed);
        } catch (IllegalArgumentException e) {
            throw new Gone("damaged");
        }
        if (b.length < IV + TAG) throw new Gone("damaged");
        Cipher x = Cipher.getInstance(HOW);
        x.init(Cipher.DECRYPT_MODE, k, new GCMParameterSpec(TAG * 8, b, 0, IV));
        try {
            return new String(x.doFinal(b, IV, b.length - IV), StandardCharsets.UTF_8);
        } catch (AEADBadTagException e) {
            throw new Gone("another key, or damaged");
        }
    }

    static String seal(String text, Keys keys) throws Exception {
        SecretKey k = keys.find();
        Cipher x = Cipher.getInstance(HOW);
        x.init(Cipher.ENCRYPT_MODE, k == null ? keys.make() : k);
        byte[] iv = x.getIV(), d = x.doFinal(text.getBytes(StandardCharsets.UTF_8)), out = Arrays.copyOf(iv, iv.length + d.length);
        System.arraycopy(d, 0, out, iv.length, d.length);
        return Base64.getEncoder().encodeToString(out);
    }
}
