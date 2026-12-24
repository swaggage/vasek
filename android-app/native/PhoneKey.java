package com.vasek.app;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;

import java.security.KeyStore;

import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;

/** A key that lives in Android's Keystore and can't leave the phone, one for each name. */
final class PhoneKey implements Sealed.Keys {
    private static final String KS = "AndroidKeyStore";
    private final String name;

    PhoneKey(String name) { this.name = name; }

    private static KeyStore store() throws Exception {
        KeyStore ks = KeyStore.getInstance(KS);
        ks.load(null);
        return ks;
    }

    /** getKey answers null only when there is no such key; if the Keystore is busy or broken it throws. (containsAlias says "no" for both, so it's no use here.) */
    @Override
    public SecretKey find() throws Exception { return (SecretKey) store().getKey(name, null); }

    @Override
    public SecretKey make() throws Exception {
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KS);
        g.init(new KeyGenParameterSpec.Builder(name, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
        return g.generateKey();
    }

    void delete() {
        try { store().deleteEntry(name); } catch (Exception ignored) { }
    }
}
