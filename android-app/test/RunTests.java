package com.vasek.app;

public final class RunTests {
    public static void main(String[] a) {
        FocusUseTest.run();
        ShortScrollTest.run();
        SpotifyNowTest.run();
        PayTextTest.run();
        AlarmPlanTest.run();
        SealedTest.run();
        StepsCloudTest.run();
        IconPicksTest.run();
        System.out.println(Check.failed == 0 ? "\nALL OK (" + Check.passed + " checks)" : "\n" + Check.failed + " FAILED");
        System.exit(Check.failed == 0 ? 0 : 1);
    }
}
