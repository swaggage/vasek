package com.vasek.app;

import java.util.function.Function;

/**
 * What Spotify says is playing, put together from its "Device Broadcast Status" messages. Nothing from Android is in
 * here, so test/run.py can check it. SpotifyListener receives the messages.
 *
 * From Spotify's own page (marked Beta), read on 24/12/2026:
 * https://developer.spotify.com/documentation/android/guides/android-media-notifications/
 *   com.spotify.music.metadatachanged       id, artist, album, track (text), length (whole number, seconds)
 *   com.spotify.music.playbackstatechanged  playing (yes/no), playbackPosition (whole number, milliseconds)
 *   com.spotify.music.queuechanged          nothing in it, so Dingus doesn't listen for it
 *   all of them                             timeSent (when it was sent)
 *
 * NOT VERIFIED, so handled either way (check with test/BUILD-26.md):
 *   - length: the page says seconds; it may arrive in milliseconds. 20,000 or more is read as milliseconds.
 *   - podcasts: one user report says the show's name comes in album, artist is empty and there is no length.
 *   - whether Spotify still repeats its last message to an app that starts listening later ("sticky", says the page).
 * Any app can send a message with these names, so everything here is treated as untrusted text: cleaned and cut short.
 */
final class SpotifyNow {
    static final String METADATA = "com.spotify.music.metadatachanged", PLAYBACK = "com.spotify.music.playbackstatechanged";
    private static final int LONGEST = 200;
    private static final long HOUR = 3600000;

    String id, artist, album, track;
    long length;      // ms, 0 when not known
    Boolean playing;  // null when not known
    long sent;        // when the latest message was sent
    private long pos, posAt, sentMeta, sentPlay;

    private SpotifyNow() {}

    /** What is known after one more message. Returns the same object when the message says nothing new. */
    static SpotifyNow next(SpotifyNow was, String action, Function<String, Object> extra, long now) {
        boolean meta = METADATA.equals(action);
        if (!meta && !PLAYBACK.equals(action)) return was;
        long sent = number(extra.apply("timeSent"), now);
        if (sent <= 0 || sent > now) sent = now;
        long last = was == null ? 0 : meta ? was.sentMeta : was.sentPlay;
        if (sent < last && last <= now) return was; // overtaken by a newer one (last > now: the phone's clock was put back)
        SpotifyNow n = new SpotifyNow();
        if (was != null) {
            n.id = was.id; n.artist = was.artist; n.album = was.album; n.track = was.track; n.length = was.length;
            n.playing = was.playing; n.pos = was.pos; n.posAt = was.posAt; n.sentMeta = was.sentMeta; n.sentPlay = was.sentPlay;
        }
        if (meta) {
            String id = text(extra.apply("id"));
            n.id = id != null && id.startsWith("spotify:") ? id : null;
            n.artist = text(extra.apply("artist")); n.album = text(extra.apply("album")); n.track = text(extra.apply("track"));
            long len = Math.max(0, number(extra.apply("length"), 0));
            n.length = len >= 20000 ? len : len * 1000;
            boolean same = was != null && n.id != null && n.id.equals(was.id);
            if (!same && n.sentPlay < sent) { n.pos = 0; n.posAt = sent; }
            n.sentMeta = sent;
        } else {
            Object p = extra.apply("playing");
            n.playing = p instanceof Boolean ? (Boolean) p : null;
            n.pos = Math.max(0, number(extra.apply("playbackPosition"), 0));
            n.posAt = sent;
            n.sentPlay = sent;
        }
        n.sent = sent;
        return n;
    }

    long positionAt(long now) {
        long p = Boolean.TRUE.equals(playing) ? pos + Math.max(0, now - posAt) : pos;
        return length > 0 ? Math.min(p, length) : p;
    }

    /** Too old to call "now": the song must have ended and nothing was heard since, or it has been quiet for half a day. */
    boolean stale(long now) {
        if (!Boolean.TRUE.equals(playing)) return now - sent > 12 * HOUR;
        return length > 0 ? now - posAt > length - pos + 5 * 60000 : now - sent > 3 * HOUR;
    }

    private static long number(Object o, long or) { return o instanceof Number ? ((Number) o).longValue() : or; }

    private static String text(Object o) {
        if (!(o instanceof String)) return null;
        String s = ((String) o).replaceAll("[\\p{Cc}\\u202A-\\u202E\\u2066-\\u2069]+", " ").replaceAll("\\s+", " ").trim();
        if (s.length() > LONGEST) s = s.substring(0, Character.isHighSurrogate(s.charAt(LONGEST - 1)) ? LONGEST - 1 : LONGEST);
        return s.isEmpty() ? null : s;
    }
}
