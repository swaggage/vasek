package com.vasek.app;

import java.util.Objects;

/** A tiny stand-in for a test library, so these tests need nothing but Java. */
final class Check {
    private Check() {}
    static int passed, failed;
    static void group(String name) { System.out.println(name); }
    static void same(String name, Object want, Object got) {
        String w = Objects.toString(want), g = Objects.toString(got);
        if (w.equals(g)) { passed++; System.out.println("  ok   " + name); }
        else { failed++; System.out.println("  FAIL " + name + "  wanted " + w + ", got " + g); }
    }
}
