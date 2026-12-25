package com.vasek.app;

import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * What may be kept from an email notification, tested on a computer (no phone, no Gradle). From the main folder:
 *   javac -d /tmp/mr android-app/native/MailRules.java android-app/tests/MailRulesTest.java && java -cp /tmp/mr com.vasek.app.MailRulesTest
 */
public class MailRulesTest {
    private static int bad, n;

    private static void ok(String what, boolean good) { n++; if (!good) { bad++; System.out.println("FAIL " + what); } }

    private static List<String> list(String json, String name) { // the plain list of texts called name
        int a = json.indexOf("\"" + name + "\""), b = json.indexOf('[', a), c = json.indexOf("\n  ]", b);
        List<String> out = new ArrayList<>();
        Matcher m = Pattern.compile("\"((?:[^\"\\\\]|\\\\.)*)\"").matcher(json.substring(b, c));
        while (m.find()) {
            StringBuilder s = new StringBuilder();
            Matcher u = Pattern.compile("\\\\u([0-9a-fA-F]{4})|\\\\(.)|([^\\\\])").matcher(m.group(1));
            while (u.find()) s.append(u.group(1) != null ? String.valueOf((char) Integer.parseInt(u.group(1), 16)) : u.group(2) != null ? u.group(2) : u.group(3));
            out.add(s.toString());
        }
        return out;
    }

    private static MailRules.Mail k(String pkg, int flags, String title, String text, String big, String hidden, boolean undated) { return MailRules.keep(pkg, flags, title, text, big, hidden, undated); }
    private static MailRules.Mail mail(String title, String text, String big) { return k(MailRules.OUTLOOK, 0, title, text, big, "Sensitive notification content hidden", false); }

    public static void main(String[] args) throws Exception {
        String v = new String(Files.readAllBytes(Paths.get("source/test/deny-vectors.json")), "UTF-8");
        List<String> drop = list(v, "drop"), keep = list(v, "keep");
        ok("the shared lists were read", drop.size() > 40 && keep.size() > 15);
        for (String s : drop) { ok("refused: " + s, MailRules.secret(s)); ok("never kept: " + s, k(MailRules.GMAIL, 0, "Someone", "Hello 11/02/2027", "Hello 11/02/2027\n" + s, null, true) == null); }
        for (String s : keep) ok("kept: " + s, !MailRules.secret(s));

        MailRules.Mail m = mail("Blackboard", "Coursework 2", "Coursework 2\nDue 11/02/2027 at 23:59");
        ok("sender, subject and preview", m != null && m.from.equals("Blackboard") && m.text.equals("Coursework 2\nDue 11/02/2027 at 23:59") && m.pkg.equals("com.microsoft.office.outlook"));
        ok("the bundle's summary line", k(MailRules.OUTLOOK, 0x200, "3 new messages", "Seminar 11/02/2027", null, null, true) == null);
        ok("the summary flag with others set", k(MailRules.OUTLOOK, 0x200 | 0x10 | 0x8, "x", "Seminar 11/02/2027", null, null, true) == null);
        ok("ongoing ones, such as syncing", k(MailRules.GMAIL, 0x2, "Gmail", "Syncing 11/02/2027", null, null, true) == null && k(MailRules.GMAIL, 0x40, "Gmail", "Syncing 11/02/2027", null, null, true) == null);
        ok("ordinary flags are fine", k(MailRules.GMAIL, 0x10 | 0x8, "Sam", "Party 11/02/2027", null, null, false) != null);
        ok("hidden by Android 15 and 16", mail("Outlook", "Sensitive notification content hidden", null) == null && k(MailRules.OUTLOOK, 0, "Outlook", "Скрыто", null, "Скрыто", true) == null);
        ok("other apps, Revolut included", k("com.revolut.revolut", 0, "Tesco", "£4.50 at Tesco 11/02/2027", null, null, true) == null && k("com.google.android.gm.lite", 0, "a", "11/02/2027", null, null, true) == null && k(null, 0, "a", "11/02/2027", null, null, true) == null);
        ok("nothing like a day in it", mail("Shop", "Our winter sale", null) == null && mail("Sam", "See you on Friday", null) != null && mail("Мама", "Обед завтра", null) != null && k(MailRules.OUTLOOK, 0, "Shop", "Our winter sale", null, null, true) != null);
        ok("empty", mail(null, null, null) == null && mail("a", "  ", " \n ") == null);
        StringBuilder huge = new StringBuilder("Subject 11/02/2027\n"); for (int i = 0; i < 5000; i++) huge.append("word ");
        m = mail(huge.toString(), "x", huge.toString());
        ok("never the whole email", m != null && m.from.length() <= 60 && m.text.length() <= 120 + 1 + 240);
        ok("a code far down is still found", mail("a", "b 11/02/2027", "b 11/02/2027\n" + "word ".repeat(400) + "your OTP is 1234") == null);
        ok("a code in the sender's name", mail("Security code 1234", "Hi 11/02/2027", null) == null);
        ok("emoji aren't cut in half", !Character.isHighSurrogate(mail("a", "1" + "😀".repeat(200), null).text.split("\n")[0].charAt(118)));
        ok("invisible and backwards marks go", mail("a", "Pa\u200Brty\u202E 11/02/2027", null).text.equals("Party 11/02/2027"));
        ok("tags are only text", mail("<b>x</b>", "<img src=x onerror=alert(1)> 11/02/2027", null).text.equals("<img src=x onerror=alert(1)> 11/02/2027"));
        String a = mail("Sam", "Party  11/02/2027", null).key;
        ok("the same email again has the same key", a.equals(mail("SAM", "party 11/02/2027", null).key) && a.length() == 24);
        ok("a different one doesn't", !a.equals(mail("Sam", "Party 12/02/2027", null).key) && !a.equals(mail("Jo", "Party 11/02/2027", null).key) && !a.equals(k(MailRules.GMAIL, 0, "Sam", "Party 11/02/2027", null, null, true).key));
        long t = System.currentTimeMillis(); mail("a", "your ".repeat(20000), "код ".repeat(20000)); ok("a huge notification is quick", System.currentTimeMillis() - t < 2000);

        System.out.println(bad == 0 ? "mail rules: all " + n + " passed" : bad + " of " + n + " failed");
        System.exit(bad == 0 ? 0 : 1);
    }
}
