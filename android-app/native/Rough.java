package com.vasek.app;

/** Makes a place rough: 2 decimals, about a kilometre. Enough for the weather, and not your address. */
final class Rough {
    private Rough() {}

    /** { latitude, longitude }, or null if it isn't a place on Earth. */
    static double[] place(double lat, double lon) {
        if (!(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) return null; // also false for "not a number"
        return new double[] {Math.round(lat * 100) / 100.0, Math.round(lon * 100) / 100.0};
    }
}
