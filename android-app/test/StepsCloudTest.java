package com.vasek.app;

import static com.vasek.app.Check.*;

import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/** Sending a day's steps while Dingus is closed, against a stand-in for Google on this computer. No internet is used. */
final class StepsCloudTest {
    private static final List<String> asked = new ArrayList<>();
    private static int tokenCode = 200, saveCode = 200;
    private static String tokenBody = "{\n  \"access_token\": \"no\",\n  \"id_token\": \"ey.J-a_1\",\n  \"refresh_token\": \"r1\",\n  \"user_id\": \"Uid123\"\n}";

    private static String send(StepsCloud c, StepsCloud.Account a) { try { return c.send(a, "2026-12-24", 6789, 1798128000000L).toString(); } catch (IOException e) { return "OFFLINE"; } }

    static void run() {
        group("Steps: sent while Dingus is closed");
        HttpServer s;
        try {
            s = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        } catch (IOException e) { same("a local server", "", e.toString()); return; }
        s.createContext("/", x -> {
            String auth = x.getRequestHeaders().getFirst("Authorization"), body = new String(x.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            String how = x.getRequestHeaders().getFirst("X-HTTP-Method-Override");
            asked.add(x.getRequestMethod() + (how == null ? "" : ">" + how) + " " + x.getRequestURI() + " " + (auth == null ? "-" : auth) + " " + body);
            boolean token = x.getRequestURI().getPath().endsWith("/token");
            byte[] out = (token ? tokenBody : "{}").getBytes(StandardCharsets.UTF_8);
            x.sendResponseHeaders(token ? tokenCode : saveCode, out.length); x.getResponseBody().write(out); x.close();
        });
        s.start();
        String at = "http://127.0.0.1:" + s.getAddress().getPort();
        StepsCloud c = new StepsCloud(at + "/token", at + "/v1");
        StepsCloud.Account me = StepsCloud.account("Uid123", "r1+/=", "key_1", "vasek-1");

        same("saved", "SAVED", send(c, me));
        same("signs in with what the page handed over", "POST /token?key=key_1 - grant_type=refresh_token&refresh_token=r1%2B%2F%3D", asked.get(0));
        same("writes one day, in your own account", "POST>PATCH /v1/projects/vasek-1/databases/(default)/documents/data/users/Uid123/steps/days/2026-12-24 Bearer ey.J-a_1 "
            + "{\"fields\":{\"date\":{\"stringValue\":\"2026-12-24\"},\"count\":{\"integerValue\":\"6789\"},\"source\":{\"stringValue\":\"health-connect\"},\"updatedAt\":{\"integerValue\":\"1798128000000\"}}}", asked.get(1));
        asked.clear(); send(c, me); same("a second day in the same run doesn't sign in again", 1, asked.size());

        c = new StepsCloud(at + "/token", at + "/v1"); tokenCode = 400; tokenBody = "{\"error\":{\"message\":\"TOKEN_EXPIRED\"}}"; asked.clear();
        same("the sign-in no longer works: forget it", "SIGNED_OUT", send(c, me)); same("and nothing is written", 1, asked.size());
        tokenBody = "{\"error\":{\"message\":\"API_KEY_SERVICE_BLOCKED\"}}"; tokenCode = 403; same("Google refuses the key: keep the sign-in, try later", "LATER", send(c, me));
        tokenCode = 429; same("too many requests: later", "LATER", send(c, me)); tokenCode = 503; same("Google is down: later", "LATER", send(c, me));
        tokenCode = 200; tokenBody = "<html>hotel Wi-Fi</html>"; same("a Wi-Fi sign-in page instead of an answer: later", "LATER", send(c, me));
        tokenBody = "{\"id_token\":\"t\",\"user_id\":\"SomeoneElse\"}"; same("a sign-in for another account writes nothing", "SIGNED_OUT", send(c, me));
        tokenBody = "{\"id_token\":\"t\",\"user_id\":\"Uid123\"}"; saveCode = 403; same("the database refuses: later", "LATER", send(new StepsCloud(at + "/token", at + "/v1"), me)); saveCode = 200;
        s.stop(0);
        same("offline", "OFFLINE", send(new StepsCloud(at + "/token", at + "/v1"), me));

        group("Steps: only a sensible account is kept");
        same("a normal one", true, me != null);
        same("a name that reaches outside your own account", null, StepsCloud.account("a/../b", "r", "k", "p"));
        same("a project that isn't one", null, StepsCloud.account("a", "r", "k", "evil.com/x"));
        same("no sign-in", null, StepsCloud.account("a", "", "k", "p")); same("nothing at all", null, StepsCloud.account(null, null, null, null));
        same("kept as text, and read back", "Uid123 r1+/= key_1 vasek-1", StepsCloud.read(me.toString()).toString().replace('\n', ' '));
        same("damaged text", null, StepsCloud.read("x"));
        boolean threw = false; try { c.send(me, "2026-12-24/../../x", 1, 1); } catch (IllegalArgumentException e) { threw = true; } catch (IOException e) { threw = false; }
        same("a day that isn't one is never sent", true, threw);
    }
}
