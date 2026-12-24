package com.vasek.app;

import android.app.Activity;
import android.os.Bundle;
import android.widget.ScrollView;
import android.widget.TextView;

/** What Dingus does with your steps. Android opens this from its own permission screen, and takes the permission away from apps that don't have it. */
public class StepsPrivacyActivity extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        int p = Math.round(24 * getResources().getDisplayMetrics().density);
        TextView t = new TextView(this);
        t.setText(R.string.steps_privacy);
        t.setTextSize(17);
        t.setTextColor(0xFFFFF6E8);
        t.setPadding(p, p, p, p);
        ScrollView s = new ScrollView(this);
        s.setFitsSystemWindows(true); // clear of the status bar and the gesture line (Android 15 draws behind both)
        s.setBackgroundResource(R.color.vasek_bg);
        s.addView(t);
        setContentView(s);
    }
}
