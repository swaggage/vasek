package com.vasek.app;

import static com.vasek.app.Check.*;

/** The short-video counter: numbers in, swipes out. There is no text anywhere in it. */
final class ShortScrollTest {
    private static final String TT = "com.zhiliaoapp.musically", IG = "com.instagram.android", YT = "com.google.android.youtube";
    private static final String PAGER = "androidx.viewpager.widget.ViewPager", LIST = "androidx.recyclerview.widget.RecyclerView";
    private ShortScroll s = new ShortScroll();
    private long t = 1000000;

    /** One "something scrolled" signal: the first and last visible item, how many there are, and the direction it moved. */
    private int sc(String pkg, String cls, int from, int to, int n, int dx, int dy) { t += 400; return s.scrolled(pkg, cls, from, to, n, dx, dy, t); }
    private void fresh() { s = new ShortScroll(); }

    static void run() { new ShortScrollTest().all(); }

    private void all() {
        group("Short-video counter");
        same("TikTok", "tiktok", ShortScroll.app(TT)); same("TikTok, Asia", "tiktok", ShortScroll.app("com.ss.android.ugc.trill"));
        same("Reels", "reels", ShortScroll.app(IG)); same("Shorts", "shorts", ShortScroll.app(YT));
        same("any other app isn't one", null, ShortScroll.app("com.whatsapp")); same("nor is nothing", null, ShortScroll.app(null));

        same("the first signal only says where you are", 0, sc(TT, PAGER, 4, 4, 20, 0, 0));
        same("the next video counts", 1, sc(TT, PAGER, 5, 5, 20, 0, 1800));
        same("more signals from the same swipe don't", 0, sc(TT, PAGER, 5, 5, 20, 0, 300));
        same("going back one counts too: it's a swipe", 1, sc(TT, PAGER, 4, 4, 20, 0, -1800));

        fresh(); sc(YT, LIST, 2, 2, 30, 0, 0);
        same("half-way between two videos: not yet", 0, sc(YT, LIST, 2, 3, 30, 0, 0)); same("landed on the next one", 1, sc(YT, LIST, 3, 3, 30, 0, 0));
        sc(YT, LIST, 3, 4, 30, 0, 0); same("let go and slid back: no swipe", 0, sc(YT, LIST, 3, 3, 30, 0, 0));

        fresh(); sc(IG, PAGER, 0, 0, 9, 0, 0);
        same("three fast swipes that arrive as one signal", 3, sc(IG, PAGER, 3, 3, 12, 0, 5000));
        same("a jump to the top is a refresh, not swipes", 0, sc(IG, PAGER, 0, 0, 10, 0, 0));
        same("and counting carries on from there", 1, sc(IG, PAGER, 1, 1, 10, 0, 1800));
        same("a leap forward isn't swiping either", 0, sc(IG, PAGER, 40, 40, 60, 0, 1800));

        fresh(); int n = 0;
        for (int i = 0; i < 30; i++) n += sc(IG, LIST, i, i + 2, 90, 0, 700);
        same("scrolling an ordinary feed counts nothing", 0, n);
        sc(IG, LIST, 30, 30, 90, 0, 700); sc(IG, LIST, 30, 33, 90, 0, 700);
        same("even when one tall post fills the screen for a moment", 0, sc(IG, LIST, 31, 31, 90, 0, 700));

        fresh(); sc(TT, PAGER, 0, 0, 3, 0, 0);
        same("sideways swipes (tabs, photo sets) don't count", 0, sc(TT, PAGER, 1, 1, 3, 1080, 0));
        same("and don't upset the place it had", 1, sc(TT, PAGER, 1, 1, 3, 0, 1800));

        fresh(); sc(TT, PAGER, 6, 6, 20, 0, 0); sc(TT, LIST, 0, 8, 200, 0, 500); sc(TT, LIST, 5, 13, 200, 0, 500);
        same("reading comments doesn't lose the place", 1, sc(TT, PAGER, 7, 7, 20, 0, 1800));

        fresh(); sc(IG, PAGER, 3, 3, 9, 0, 0); s.screen(IG, "com.instagram.modal.ModalActivity");
        same("a new screen starts again", 0, sc(IG, PAGER, 4, 4, 9, 0, 0));
        s.screen(IG, "android.app.Dialog"); same("a pop-up over the video doesn't", 1, sc(IG, PAGER, 5, 5, 9, 0, 1800));

        fresh(); sc(TT, PAGER, 6, 6, 20, 0, 0); sc(TT, LIST, 6, 6, 20, 0, 0); int both = sc(TT, PAGER, 7, 7, 20, 0, 1800); t -= 350; both += sc(TT, LIST, 7, 7, 20, 0, 1800);
        same("two parts of the screen reporting one swipe count it once", 1, both);

        fresh(); sc(TT, PAGER, 3, 3, 9, 0, 0); t += 31 * 60000;
        same("half an hour later it starts again", 0, sc(TT, PAGER, 4, 4, 9, 0, 0));

        fresh(); sc(TT, PAGER, 3, 3, 9, 0, 0);
        same("another app's scrolling is never counted", 0, sc("com.whatsapp", PAGER, 4, 4, 9, 0, 1800));
        same("no place given: nothing to go on", 0, sc(TT, PAGER, -1, -1, 0, 0, 1800)); same("a single page can't be swiped", 0, sc(TT, PAGER, 0, 0, 1, 0, 1800));

        group("Its daily totals");
        same("a key", "2026-12-24:reels", ShortScroll.key("2026-12-24", "reels"));
        same("the oldest day still kept", false, ShortScroll.old("2026-11-26:reels", "2026-11-26")); same("a day before that", true, ShortScroll.old("2026-11-25:shorts", "2026-11-26"));
        same("anything else saved there stays", false, ShortScroll.old("on", "2026-11-26"));
    }
}
