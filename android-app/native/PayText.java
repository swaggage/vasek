package com.vasek.app;

import java.math.BigDecimal;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * How much and which shop, from the words of a bank's notification. Nothing from Android in here, so test/run.py can check
 * it. BankListener decides which apps' notifications get this far.
 */
final class PayText {
    static final Pattern AMT = Pattern.compile("(?:£|GBP\\s?)\\s?((?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d{1,2})?)");
    private static final Pattern NAME = Pattern.compile("(?i)\\b(payment|purchase|card|transaction|contactless|wallet|revolut|monzo|starling|barclays|hsbc|lloyds|halifax|natwest|santander|nationwide|chase|curve)\\b"); // a title like this isn't a shop
    private static final Pattern IN = Pattern.compile("(?i)\\b(received|refund|refunded|paid you|sent you|deposit|credited|incoming|salary|top ?up|topped up|cashback|interest|declined|failed)\\b");
    private static final Pattern WHO = Pattern.compile("(?i)\\b(?:at|to|with)\\s+([\\p{L}0-9][^.,;!?\\n£]{1,40})");
    private static final int MOST = 500000; // £5,000: anything bigger isn't a card payment

    final int p;      // pence
    final String who; // the shop, or ""

    private PayText(int p, String who) { this.p = p; this.who = who; }

    /** Null when it isn't a payment going out, or there's no amount in it. */
    static PayText read(String title, String body) {
        String all = title + " \n" + body;
        if (IN.matcher(all).find()) return null;
        Matcher m = AMT.matcher(all);
        if (!m.find()) return null;
        BigDecimal pence = new BigDecimal(m.group(1).replace(",", "")).movePointRight(2);
        if (pence.signum() <= 0 || pence.compareTo(BigDecimal.valueOf(MOST)) > 0) return null;
        return new PayText(pence.intValue(), shop(title, all));
    }

    private static String shop(String title, String all) {
        String who = "";
        Matcher w = WHO.matcher(all);
        if (w.find()) who = w.group(1).trim();
        else if (!title.isEmpty() && !AMT.matcher(title).find() && !NAME.matcher(title).find()) who = title.trim();
        who = who.replaceAll("\\s+", " ").replaceAll("(?i)\\s+(on|using|with) .*$", "");
        who = who.replaceAll("[^\\p{L}\\p{N}&'’.\\- ]", "").trim(); // no emoji
        return who.length() > 40 ? who.substring(0, 40) : who;
    }
}
