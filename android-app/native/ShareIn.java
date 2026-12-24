package com.vasek.app;

import android.content.Intent;
import android.os.Bundle;

/**
 * Text shared to Dingus from another app (Share, then Dingus). Held in memory only, until the page asks for it once.
 * It's other people's text: only the two text fields are read, cut short, and any file that came with it is ignored.
 */
final class ShareIn {
    private ShareIn() {}

    private static String title = "", text = "";

    /** @param again true when Android is showing the same screen again (turned round, or opened from recent apps) */
    static synchronized boolean from(Intent i, boolean again) {
        if (i == null || !Intent.ACTION_SEND.equals(i.getAction()) || i.getType() == null || !i.getType().startsWith("text/plain")) return false;
        boolean old = again || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        String a = "", b = "";
        try {
            Bundle x = i.getExtras();
            if (x != null) { a = cut(x.getCharSequence(Intent.EXTRA_SUBJECT), 300); b = cut(x.getCharSequence(Intent.EXTRA_TEXT), 6000); }
        } catch (RuntimeException ignored) { // a broken or hostile bundle
        }
        i.setAction(Intent.ACTION_MAIN); // so the same text can't arrive twice
        i.replaceExtras(new Bundle());
        if (old || (a.isEmpty() && b.isEmpty())) return false;
        title = a;
        text = b;
        return true;
    }

    private static String cut(CharSequence s, int n) { return s == null ? "" : s.length() <= n ? s.toString().trim() : s.subSequence(0, n).toString().trim(); }

    /** { title, text }, once. */
    static synchronized String[] take() {
        String[] r = { title, text };
        title = text = "";
        return r;
    }
}
