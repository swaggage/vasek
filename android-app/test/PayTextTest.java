package com.vasek.app;

import static com.vasek.app.Check.*;

/** The amount and the shop in a bank's notification. */
final class PayTextTest {
    private static String read(String title, String body) { PayText x = PayText.read(title, body); return x == null ? "nothing" : x.p + " " + x.who; }

    static void run() {
        group("Card payments: the amount");
        same("£1250.00, no comma", "125000 Currys", read("Card payment", "£1250.00 at Currys"));
        same("£1,250.00, with a comma", "125000 Currys", read("Card payment", "£1,250.00 at Currys"));
        same("£1000, no pence", "100000 Currys", read("Card payment", "You paid £1000 at Currys"));
        same("£4999.99", "499999 Currys", read("Card payment", "£4999.99 at Currys"));
        same("£5000, the most it takes", "500000 Currys", read("Card payment", "£5000 at Currys"));
        same("over £5,000 is left alone, not read as something smaller", "nothing", read("Card payment", "£12500.00 at Currys"));
        same("over £5,000 with a comma too", "nothing", read("Card payment", "£12,500.00 at Currys"));
        same("£4.50", "450 Tesco", read("Card payment", "£4.50 at Tesco"));
        same("£1250.75 keeps its pence", "125075 Currys", read("Card payment", "£1250.75 at Currys"));
        same("£1,250.75", "125075 Currys", read("Card payment", "£1,250.75 at Currys"));
        same("£0.29, to the penny", "29 Tesco", read("Card payment", "£0.29 at Tesco"));
        same("£999.99", "99999 Tesco", read("Card payment", "£999.99 at Tesco"));
        same("GBP 1250.00", "125000 Currys", read("Card payment", "GBP 1250.00 at Currys"));
        same("a list after the amount isn't part of it", "1200 Tesco", read("Tesco", "£12, contactless"));
        same("£0", "nothing", read("Card payment", "£0.00 at Tesco"));
        same("no amount", "nothing", read("Card payment", "Your card is ready"));
        group("Card payments: the shop");
        same("the title is the shop", "350 Pret A Manger", read("Pret A Manger", "£3.50"));
        same("a title that is only the bank isn't", "350 ", read("Monzo", "£3.50"));
        same("words after the shop go", "350 Boots", read("Card payment", "£3.50 at Boots using Visa 1234"));
        group("Money coming in, and payments that didn't happen, are left alone");
        for (String s : new String[]{"£20.00 received from Sam", "Refund of £1250.00 from Currys", "£9.99 declined at Tesco", "Top up of £50"}) same(s, "nothing", read("Revolut", s));
    }
}
