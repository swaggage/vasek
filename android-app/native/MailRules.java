package com.vasek.app;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * What may be kept from an email notification. Nothing from Android in here, so tests/MailRulesTest.java runs without a phone.
 * The refusal list is the same as the website's (source/src/drafts-core.js); both are tested against source/test/deny-vectors.json.
 */
final class MailRules {
    private MailRules() {}

    static final String OUTLOOK = "com.microsoft.office.outlook", GMAIL = "com.google.android.gm";
    static final int GROUP_SUMMARY = 0x200, ONGOING = 0x2, SERVICE = 0x40; // Notification.FLAG_GROUP_SUMMARY, FLAG_ONGOING_EVENT, FLAG_FOREGROUND_SERVICE
    static final int FROM = 60, SUBJECT = 120, PREVIEW = 240;
    private static final int LOOK = 4000; // characters read when checking for codes; more than any notification shows

    private static final Pattern HIDDEN = Pattern.compile("[\\u00AD\\u034F\\u061C\\u115F\\u1160\\u17B4\\u17B5\\u180B-\\u180E\\u200B-\\u200F\\u202A-\\u202E\\u2060-\\u206F\\uFE00-\\uFE0F\\uFEFF]");
    private static final Pattern[] DENY = compile(
        "\\botps?\\b",
        "\\bone[- ]?time[- ](?:pass(?:word|code)?|code|pin|security|link)",
        "\\b(?:verification|verify|security|authentication|authenticator|authori[sz]ation|auth|log[- ]?in|sign[- ]?in|sign[- ]?on|access|confirmation|activation|recovery|backup|reset|unlock|(?:4|5|6|7|8|four|five|six|seven|eight)[- ]digit)[- ](?:pass)?codes?\\b",
        "\\b2fa\\b|\\bmfa\\b|\\b(?:two|2|multi)[- ]?(?:factor|step)\\b",
        "\\b(?:magic|log[- ]?in|sign[- ]?in|verification|password)[- ]links?\\b|\\blink to (?:log|sign)[- ]?in\\b",
        "\\bpassword[- ]?(?:reset|change|recovery|expir)|\\b(?:reset|change|recover|forgot|forgotten|update)(?:ting|ing)? (?:your |my |the |a )?password|\\bnew password\\b",
        "\\b(?:bank|card|debit|credit|your|security|sim|atm)[- ](?:card )?pin\\b|\\bpin (?:code|number|is|reminder)\\b|\\bpin:",
        "\\b(?:your|use|enter|this) (?:[\\w'’-]+ ){0,3}(?:pass)?code\\b|\\bcode(?: is)?:? ?\\d{3}[- ]?\\d{1,5}\\b|\\b[a-z]-\\d{4,8}\\b",
        "\\b\\d{3}[- ]?\\d{1,5} is your\\b|\\b\\d{3}[- ]?\\d{1,5} to (?:verify|sign|log|confirm|continue)\\b",
        "одноразов|двухфакторн|двухэтапн|пин[- ]?код|проверочн\\S* код|защитн\\S* код|секретн\\S* код|(?:ваш|твой|введи|введите) код",
        "код\\S* (?:подтверждения|безопасности|доступа|для входа|входа|авторизации|активации|восстановления|проверки)|код:? ?\\d{4,8}",
        "(?:сброс|восстанов|смен|измен)\\S* (?:\\S+ )?парол|нов\\S+ парол|забыл\\S* парол|ссылк\\S+ для (?:входа|авторизации)",
        "\\bpass(?:word|phrase)s?(?: is| was)?\\b ?[:=]|\\bpassword is\\b|\\b(?:temporary|temp|initial|default|your|one[- ]?off) pass(?:word|phrase)\\b|\\bpasscode(?: is)?:? ?\\d|\\bpin(?: is)?:? ?\\d{4,8}\\b|\\bsort code\\b",
        "парол\\S* ?[:=]|(?:временн|ваш|твой)\\S* парол|(?:^| )пин:? ?\\d{4,8}"
    );
    /** Only a hint, so emails with nothing like a day in them aren't stored while they wait. Dingus works out the real date. */
    private static final Pattern DAY = Pattern.compile("\\d|\\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\\b|\\b(?:today|tonight|tomorrow)\\b|сегодня|завтра|понедельник|вторник|сред[ауы]|четверг|пятниц|суббот|воскресен");

    private static Pattern[] compile(String... s) {
        Pattern[] p = new Pattern[s.length];
        for (int i = 0; i < s.length; i++) p[i] = Pattern.compile(s[i]);
        return p;
    }

    static String plainer(String s) {
        return Normalizer.normalize(HIDDEN.matcher(s == null ? "" : s).replaceAll(""), Normalizer.Form.NFKC).toLowerCase(Locale.ROOT).replace('ё', 'е')
            .replaceAll("[\\u2010-\\u2015\\u2212]", "-").replaceAll("[\\s\\u00A0]+", " ");
    }

    /** A code, a password, a sign-in link or a bank PIN: never kept, whoever sent it. */
    static boolean secret(String s) {
        String t = plainer(s);
        for (Pattern p : DENY) if (p.matcher(t).find()) return true;
        return false;
    }

    static boolean source(String pkg) { return OUTLOOK.equals(pkg) || GMAIL.equals(pkg); }

    /** Android's "3 new messages" line for a bundle, and notifications that only say something is running. */
    static boolean noise(int flags) { return (flags & (GROUP_SUMMARY | ONGOING | SERVICE)) != 0; }

    private static String line(String s, int n) {
        String t = HIDDEN.matcher(s == null ? "" : s).replaceAll("").replaceAll("[\\p{Cntrl}\\s]+", " ").trim();
        return t.length() <= n ? t : t.substring(0, Character.isHighSurrogate(t.charAt(n - 1)) ? n - 1 : n).trim();
    }

    /** One email, cut down to what Dingus shows you. */
    static final class Mail {
        final String key, pkg, from, text; // text: the subject, then a new line and up to 240 characters

        Mail(String key, String pkg, String from, String text) { this.key = key; this.pkg = pkg; this.from = from; this.text = text; }
    }

    /**
     * @param title  who it's from (Gmail and Outlook both put that in the title)
     * @param text   the short text, usually the subject
     * @param big    the opened-up text: subject, then the first lines
     * @param hidden Android's own words for a notification it has hidden from other apps (Android 15 on), or null
     * @param undated also keep emails with nothing like a day in them
     * @return null when it must not be kept
     */
    static Mail keep(String pkg, int flags, String title, String text, String big, String hidden, boolean undated) {
        if (!source(pkg) || noise(flags)) return null;
        String all = big != null && !big.trim().isEmpty() ? big : text == null ? "" : text;
        if (all.trim().isEmpty()) return null;
        if (hidden != null && !hidden.trim().isEmpty() && (hidden.equals(text) || hidden.equals(big) || hidden.equals(title))) return null;
        String look = (title == null ? "" : title) + " \n " + (text == null ? "" : text) + " \n " + all;
        if (look.length() > LOOK) look = look.substring(0, LOOK);
        if (secret(look)) return null;
        String s = all.trim();
        int nl = s.indexOf('\n');
        String subject = line(nl < 0 ? s : s.substring(0, nl), SUBJECT), rest = nl < 0 ? "" : line(s.substring(nl + 1), PREVIEW);
        if (nl < 0 && s.length() > SUBJECT) rest = line(s.substring(SUBJECT), PREVIEW);
        if (subject.isEmpty()) return null;
        String kept = rest.isEmpty() ? subject : subject + "\n" + rest, from = line(title, FROM);
        if (!undated && !DAY.matcher(plainer(kept)).find()) return null;
        return new Mail(key(pkg, from, kept), pkg, from, kept);
    }

    /** The same email shown again (Android repeats and re-bundles notifications) gets the same key. */
    static String key(String pkg, String from, String text) {
        try {
            byte[] h = MessageDigest.getInstance("SHA-256").digest((pkg + "\n" + plainer(from).trim() + "\n" + plainer(text).trim()).getBytes(StandardCharsets.UTF_8));
            StringBuilder b = new StringBuilder();
            for (int i = 0; i < 12; i++) b.append(String.format(Locale.ROOT, "%02x", h[i]));
            return b.toString();
        } catch (Exception e) {
            return pkg + "|" + (from + text).hashCode();
        }
    }
}
