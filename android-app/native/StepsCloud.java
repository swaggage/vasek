package com.vasek.app;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Saves a day's steps to your Dingus account while Dingus is closed, so the laptop has them too. The page's own sign-in
 * can't be used then, so the page hands over what's needed (Account) when "Update while Dingus is closed" is switched on,
 * and StepsAccount keeps it encrypted. It writes one kind of document and reads nothing:
 * data/users/<uid>/steps/days/<date>, the same one the page writes, so sending it twice changes nothing.
 * Nothing from Android in here, so test/run.py can check it.
 */
final class StepsCloud {
    /** SIGNED_OUT: this sign-in will never work again, so forget it. LATER: try again next hour. */
    enum Result { SAVED, SIGNED_OUT, LATER }

    static final class Account {
        final String uid, refresh, key, project;
        private Account(String uid, String refresh, String key, String project) { this.uid = uid; this.refresh = refresh; this.key = key; this.project = project; }
        @Override public String toString() { return uid + "\n" + refresh + "\n" + key + "\n" + project; }
    }

    private static final Pattern DAY = Pattern.compile("\\d{4}-\\d\\d-\\d\\d");
    private static final int MOST = 64 * 1024; // the longest answer worth reading

    private final String token, database;
    private String id; // the short-lived sign-in, for this run only

    StepsCloud() { this("https://securetoken.googleapis.com/v1/token", "https://firestore.googleapis.com/v1"); }
    StepsCloud(String token, String database) { this.token = token; this.database = database; }

    /** Null unless all four look right: they become part of a web address. */
    static Account account(String uid, String refresh, String key, String project) {
        boolean good = uid != null && uid.matches("[A-Za-z0-9]{1,128}") && refresh != null && refresh.matches("[\\x21-\\x7e]{1,4096}")
            && key != null && key.matches("[A-Za-z0-9_-]{1,128}") && project != null && project.matches("[a-z0-9-]{1,64}");
        return good ? new Account(uid, refresh, key, project) : null;
    }

    static Account read(String kept) {
        String[] p = kept == null ? new String[0] : kept.split("\n", -1);
        return p.length == 4 ? account(p[0], p[1], p[2], p[3]) : null;
    }

    /** Throws IOException when there's no connection. */
    Result send(Account a, String day, long count, long at) throws IOException {
        if (!DAY.matcher(day).matches()) throw new IllegalArgumentException(day);
        if (id == null) {
            Result r = signIn(a);
            if (r != null) return r;
        }
        String doc = "{\"fields\":{\"date\":{\"stringValue\":\"" + day + "\"},\"count\":{\"integerValue\":\"" + count + "\"},\"source\":{\"stringValue\":\"health-connect\"},\"updatedAt\":{\"integerValue\":\"" + at + "\"}}}";
        HttpURLConnection h = open(database + "/projects/" + a.project + "/databases/(default)/documents/data/users/" + a.uid + "/steps/days/" + day, "application/json");
        h.setRequestProperty("X-HTTP-Method-Override", "PATCH"); // Java can't send PATCH itself; Google reads this instead
        h.setRequestProperty("Authorization", "Bearer " + id);
        return code(h, doc) / 100 == 2 ? Result.SAVED : Result.LATER;
    }

    /** Null when it worked. */
    private Result signIn(Account a) throws IOException {
        HttpURLConnection h = open(token + "?key=" + a.key, "application/x-www-form-urlencoded");
        int code = code(h, "grant_type=refresh_token&refresh_token=" + URLEncoder.encode(a.refresh, "UTF-8"));
        String s = body(h, code);
        if (code == 400 && s.matches("(?s).*(TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN|MISSING_REFRESH_TOKEN).*")) return Result.SIGNED_OUT;
        String got = field(s, "id_token"), uid = field(s, "user_id");
        if (code != 200 || got == null || uid == null) return Result.LATER;
        if (!uid.equals(a.uid)) return Result.SIGNED_OUT;
        id = got;
        return null;
    }

    private static HttpURLConnection open(String url, String type) throws IOException {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setConnectTimeout(15000);
        h.setReadTimeout(20000);
        h.setInstanceFollowRedirects(false); // never carry the sign-in somewhere else
        h.setRequestMethod("POST");
        h.setDoOutput(true);
        h.setRequestProperty("Content-Type", type);
        return h;
    }

    private static int code(HttpURLConnection h, String body) throws IOException {
        byte[] b = body.getBytes(StandardCharsets.UTF_8);
        h.setFixedLengthStreamingMode(b.length);
        try (OutputStream o = h.getOutputStream()) { o.write(b); }
        return h.getResponseCode();
    }

    private static String body(HttpURLConnection h, int code) throws IOException {
        try (InputStream in = code >= 400 ? h.getErrorStream() : h.getInputStream()) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] b = new byte[4096];
            for (int n; in != null && out.size() < MOST && (n = in.read(b)) > 0; ) out.write(b, 0, n);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    /** One plain value out of Google's small answer. */
    private static String field(String json, String name) {
        Matcher m = Pattern.compile("\"" + name + "\"\\s*:\\s*\"([^\"\\\\\\s]+)\"").matcher(json);
        return m.find() ? m.group(1) : null;
    }
}
