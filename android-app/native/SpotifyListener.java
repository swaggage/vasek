package com.vasek.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Bundle;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;

/**
 * What's playing in Spotify, from the messages Spotify sends to apps on the same phone when "Device Broadcast Status" is
 * on in its settings. No sign-in, no internet, no account. SpotifyNow has the message names and what is still unverified.
 *
 * It has to be registered while Dingus runs: since Android 8 an app can't list messages like these in its manifest (Spotify's
 * page still shows that way). So it hears nothing while Dingus is fully closed. It is kept in memory only and never saved.
 */
final class SpotifyListener extends BroadcastReceiver {
    static final String APP = "com.spotify.music";
    private static SpotifyListener live;
    private static volatile SpotifyNow now;

    /** Listens if it's switched on, and forgets everything if it isn't. */
    static synchronized void sync(Context c) {
        Context app = c.getApplicationContext();
        boolean on = Extras.on(app, Extras.SPOTIFY);
        if (on && live == null) {
            live = new SpotifyListener();
            IntentFilter f = new IntentFilter(SpotifyNow.METADATA);
            f.addAction(SpotifyNow.PLAYBACK);
            ContextCompat.registerReceiver(app, live, f, ContextCompat.RECEIVER_EXPORTED); // they come from another app
        } else if (!on) {
            if (live != null) app.unregisterReceiver(live);
            live = null;
            now = null;
        }
    }

    @Override
    public void onReceive(Context c, Intent i) {
        try {
            Bundle b = i.getExtras();
            if (b == null || live != this) return;
            now = SpotifyNow.next(now, i.getAction(), b::get, System.currentTimeMillis());
        } catch (RuntimeException ignored) { // any app can send one of these, so a broken one must not stop Dingus
        }
    }

    static JSObject read() {
        SpotifyNow n = now;
        long t = System.currentTimeMillis();
        if (n == null || n.stale(t)) return null;
        JSObject r = new JSObject();
        if (n.track != null) r.put("track", n.track);
        if (n.artist != null) r.put("artist", n.artist);
        if (n.album != null) r.put("album", n.album);
        if (n.id != null) r.put("id", n.id);
        if (n.playing != null) r.put("playing", n.playing);
        r.put("length", n.length);
        r.put("position", n.positionAt(t));
        r.put("sent", n.sent);
        return r;
    }
}
