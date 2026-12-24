package com.vasek.app;

import static com.vasek.app.Check.*;

import java.security.KeyStoreException;
import java.util.Base64;

import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;

/** What's kept encrypted on the phone: "can't read it right now" must never be taken for "there's nothing there". */
final class SealedTest {
    private static final class Ring implements Sealed.Keys {
        SecretKey key; boolean busy;
        @Override public SecretKey find() throws Exception { if (busy) throw new KeyStoreException("busy"); return key; }
        @Override public SecretKey make() throws Exception { if (busy) throw new KeyStoreException("busy"); KeyGenerator g = KeyGenerator.getInstance("AES"); g.init(256); return key = g.generateKey(); }
    }
    private static String open(String s, Ring r) { try { return Sealed.open(s, r); } catch (Sealed.Gone e) { return "gone"; } catch (Exception e) { return "not now"; } }

    static void run() {
        group("Card payments kept on the phone");
        try {
            Ring r = new Ring();
            String text = "[{\"p\":450,\"who\":\"Café £\"}]", s = Sealed.seal(text, r);
            same("sealed, then opened", text, open(s, r));
            same("nothing readable in between", false, new String(Base64.getDecoder().decode(s), "ISO-8859-1").contains("450"));
            same("sealed twice, never the same", false, s.equals(Sealed.seal(text, r)));
            r.busy = true;
            same("the phone's key store is busy: not now, so nothing may be replaced", "not now", open(s, r));
            boolean threw = false; try { Sealed.seal(text, r); } catch (Exception e) { threw = true; }
            same("and nothing is sealed with another key", true, threw);
            r.busy = false;
            same("a moment later it's all still there", text, open(s, r));
            SecretKey k = r.key;
            r.key = null; same("the key was really deleted: gone for good", "gone", open(s, r));
            r.make(); same("a new key can't open it: gone", "gone", open(s, r));
            r.key = k; byte[] b = Base64.getDecoder().decode(s); b[b.length - 1] ^= 1;
            same("changed on the way: gone", "gone", open(Base64.getEncoder().encodeToString(b), r));
            same("not even Base64: gone", "gone", open("£££", r)); same("cut short: gone", "gone", open("AAAA", r));
        } catch (Exception e) {
            same("no errors", "", e.toString());
        }
    }
}
