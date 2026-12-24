package com.vasek.app;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.content.res.Configuration;
import android.graphics.drawable.Icon;
import android.net.Uri;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

/**
 * Long-press the Dingus icon: up to four shortcuts, chosen in Settings. All are dynamic, because some launchers only show
 * two of each kind when fixed and dynamic ones are mixed. Before this they were fixed in the app (res/xml/shortcuts.xml),
 * and Android greys out home-screen copies of fixed ones that are gone. A copy of a dynamic one keeps working after it's
 * swapped for another here. Their ids start with "pick_" because the old ones, once greyed out, can't be changed.
 */
final class IconShortcuts {
    private IconShortcuts() {}

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("dingus_shortcuts", Context.MODE_PRIVATE); }

    static List<String> picks(Context c) {
        String s = prefs(c).getString("picks", null);
        return IconPicks.clean(s == null ? null : Arrays.asList(s.split(",")));
    }

    static boolean russian(Context c) { return prefs(c).getBoolean("ru", AlarmStore.ru(c)); }

    static void choose(Context c, List<String> picks, boolean ru) {
        SharedPreferences.Editor e = prefs(c).edit().putBoolean("ru", ru);
        if (picks != null) e.putString("picks", String.join(",", IconPicks.clean(picks)));
        e.commit();
        show(c);
    }

    /** Safe to call again and again. If Android says "not now", the next time Dingus opens does it. */
    static void show(Context c) {
        ShortcutManager m = c.getSystemService(ShortcutManager.class);
        if (m == null) return;
        Configuration f = new Configuration(c.getResources().getConfiguration());
        f.setLocale(Locale.forLanguageTag(russian(c) ? "ru" : "en"));
        Context words = c.createConfigurationContext(f); // in Dingus's language, which needn't be the phone's
        List<ShortcutInfo> out = new ArrayList<>();
        for (String id : picks(c)) {
            int[] r = look(id);
            out.add(new ShortcutInfo.Builder(c, "pick_" + id).setRank(out.size()).setIcon(Icon.createWithResource(c, r[0]))
                .setShortLabel(words.getString(r[1])).setLongLabel(words.getString(r[2]))
                .setIntent(new Intent(Intent.ACTION_VIEW, Uri.parse("vasek://" + IconPicks.link(id)), c, MainActivity.class)).build());
        }
        try {
            m.setDynamicShortcuts(out);
        } catch (IllegalArgumentException | IllegalStateException ignored) { // the phone is locked, or its launcher allows fewer
        }
    }

    private static int[] look(String id) {
        switch (id) {
            case "inbox": return new int[] {R.drawable.sc_inbox, R.string.sc_inbox, R.string.sc_inbox_long};
            case "weather": return new int[] {R.drawable.sc_weather, R.string.sc_weather, R.string.sc_weather_long};
            case "spend": return new int[] {R.drawable.sc_spend, R.string.sc_spend, R.string.sc_spend_long};
            case "focus": return new int[] {R.drawable.sc_focus, R.string.sc_focus, R.string.sc_focus_long};
            case "alarm": return new int[] {R.drawable.sc_alarm, R.string.sc_alarm, R.string.sc_alarm_long};
            default: return new int[] {R.drawable.sc_add, R.string.sc_add, R.string.sc_add_long};
        }
    }
}
