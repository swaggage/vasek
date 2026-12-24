package com.vasek.app;

import static com.vasek.app.Check.*;

import java.util.HashMap;
import java.util.Map;

/** Spotify's "Device Broadcast Status": the messages it sends, and what Dingus makes of them. */
final class SpotifyNowTest {
    private static final long NOW = 1798128000000L;
    private static Map<String, Object> x(Object... kv) { Map<String, Object> m = new HashMap<>(); for (int i = 0; i < kv.length; i += 2) m.put((String) kv[i], kv[i + 1]); return m; }
    private static Map<String, Object> song(long sent) { return x("id", "spotify:track:abc", "artist", "Queen", "album", "Jazz", "track", "Don't Stop Me Now", "length", 209, "timeSent", sent); }
    private static SpotifyNow meta(SpotifyNow n, Map<String, Object> m, long now) { return SpotifyNow.next(n, SpotifyNow.METADATA, m::get, now); }
    private static SpotifyNow play(SpotifyNow n, Map<String, Object> m, long now) { return SpotifyNow.next(n, SpotifyNow.PLAYBACK, m::get, now); }

    static void run() {
        group("Spotify");
        same("the documented messages", "com.spotify.music.metadatachanged com.spotify.music.playbackstatechanged", SpotifyNow.METADATA + " " + SpotifyNow.PLAYBACK);
        SpotifyNow n = meta(null, song(NOW), NOW);
        same("song", "Don't Stop Me Now", n.track); same("artist", "Queen", n.artist); same("album", "Jazz", n.album); same("id", "spotify:track:abc", n.id);
        same("length in seconds, as documented", 209000L, n.length); same("not known yet whether it is playing", null, n.playing);
        n = play(n, x("playing", true, "playbackPosition", 60000, "timeSent", NOW + 1000), NOW + 1000);
        same("playing", true, n.playing); same("the song is still there", "Don't Stop Me Now", n.track);
        same("the position moves on while it plays", 70000L, n.positionAt(NOW + 11000)); same("but never past the end", 209000L, n.positionAt(NOW + 999000));
        n = play(n, x("playing", false, "playbackPosition", 90000, "timeSent", NOW + 31000), NOW + 31000);
        same("paused", false, n.playing); same("paused: the position stays put", 90000L, n.positionAt(NOW + 91000));
        same("a late message from before the pause changes nothing", false, play(n, x("playing", true, "playbackPosition", 1, "timeSent", NOW + 2000), NOW + 32000).playing);
        n = meta(n, x("id", "spotify:track:def", "artist", "ABBA", "track", "Waterloo", "length", 168, "timeSent", NOW + 40000), NOW + 40000);
        same("a new song replaces all of the old one", "Waterloo ABBA null", n.track + " " + n.artist + " " + n.album); same("and its position starts again", 0L, n.positionAt(NOW + 40000));

        SpotifyNow b = play(null, x("playing", true, "playbackPosition", 5000, "timeSent", NOW), NOW); b = meta(b, song(NOW), NOW);
        same("both messages sent together, in either order", "5000 true", b.positionAt(NOW) + " " + b.playing);
        b = meta(b, song(NOW + 20000), NOW + 20000); same("the same song announced again keeps its position", 25000L, b.positionAt(NOW + 20000));

        same("length in milliseconds, as some versions send it", 209000L, meta(null, x("track", "A", "length", 209000), NOW).length);
        same("a length sent as another kind of number", 209000L, meta(null, x("track", "A", "length", 209L), NOW).length);
        same("no length", 0L, meta(null, x("track", "A"), NOW).length); same("a nonsense length", 0L, meta(null, x("track", "A", "length", -5), NOW).length); same("a length that isn't a number", 0L, meta(null, x("track", "A", "length", "long"), NOW).length);
        same("a podcast: no artist, the show in the album field", "null Desert Island Discs", meta(null, x("track", "Ep 1", "artist", "", "album", "Desert Island Discs"), NOW).artist + " " + meta(null, x("track", "Ep 1", "artist", "", "album", "Desert Island Discs"), NOW).album);
        same("very long names are cut", 200, meta(null, x("track", new String(new char[5000]).replace('\0', 'a')), NOW).track.length());
        same("line breaks and control characters go", "a b", meta(null, x("track", "a\n\u0000 b"), NOW).track);
        same("an id that isn't Spotify's is dropped", null, meta(null, x("track", "A", "id", "javascript:alert(1)"), NOW).id);
        same("play or pause not said", null, play(null, x("playbackPosition", 5), NOW).playing); same("no time given: now", NOW, meta(null, x("track", "A"), NOW).sent);
        same("a time in the future is treated as now", NOW, meta(null, x("track", "A", "timeSent", NOW + 86400000L), NOW).sent);
        SpotifyNow old = meta(null, song(NOW), NOW); same("another message is ignored", true, SpotifyNow.next(old, "com.spotify.music.queuechanged", x()::get, NOW) == old); same("so is no message at all", true, SpotifyNow.next(old, null, x()::get, NOW) == old);

        SpotifyNow p = play(meta(null, song(NOW), NOW), x("playing", true, "playbackPosition", 0, "timeSent", NOW), NOW);
        same("the phone's clock was put back: new messages still count", "Waterloo", meta(meta(null, song(NOW), NOW), x("track", "Waterloo", "timeSent", NOW - 3600000), NOW - 3600000).track);
        same("fresh", false, p.stale(NOW + 200000)); same("the song must have ended a while ago, and nothing was heard since", true, p.stale(NOW + 209000 + 5 * 60000 + 1));
        SpotifyNow q = play(p, x("playing", false, "playbackPosition", 5000, "timeSent", NOW + 5000), NOW + 5000); same("paused for an hour is still true", false, q.stale(NOW + 3600000)); same("but not the next day", true, q.stale(NOW + 13 * 3600000L));
    }
}
