package com.vasek.app;

import android.app.Activity;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONObject;

import java.util.Calendar;
import java.util.Locale;

/**
 * The alarm screen for a phone that has restarted and hasn't been unlocked yet. Android can't show web pages then, so
 * ring.html can't be used, and this one is made of plain Android parts in the same colours. Hold and Swipe both become
 * Hold here; a challenge needs the phone unlocked first, and then the usual screen takes over by itself.
 */
final class PlainRing extends LinearLayout {
    private static final int BG = 0xFF2B111C, CARD = 0xFF3A1826, INK = 0xFFFFF1E6, SOFT = 0xFFD6B9C4, SUN = 0xFFFFC23D;
    private static final long HOLD = 1500;

    private final Handler h = new Handler(Looper.getMainLooper());
    private final TextView clock, date;
    private final boolean ru;
    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            Calendar c = Calendar.getInstance();
            clock.setText(AlarmStore.hhmm(c.getTimeInMillis()));
            date.setText(String.format(ru ? new Locale("ru") : Locale.UK, "%1$tA %1$td/%1$tm", c));
            h.postDelayed(this, 1000);
        }
    };

    PlainRing(Activity a, JSONObject alarm, boolean canSnooze, Runnable stop, Runnable snooze, Runnable unlock) {
        super(a);
        ru = alarm.optInt("ru", 0) == 1;
        setOrientation(VERTICAL);
        setGravity(Gravity.CENTER_HORIZONTAL);
        setBackgroundColor(BG);
        int p = dp(22);
        setPadding(p, dp(40), p, dp(28));
        String label = alarm.optString("label", "");
        add(text(label.isEmpty() ? say("Alarm", "Будильник") : label, 18, SOFT, true), 0, 0);
        clock = text("", 76, INK, true);
        clock.setMaxLines(1);
        add(clock, 6, 0);
        date = text("", 17, SOFT, false);
        add(date, 6, 0);
        addView(new View(a), new LayoutParams(1, 0, 1)); // pushes the buttons down to the thumb
        boolean chal = !"none".equals(alarm.optString("task", "none")), taps = AlarmStore.taps(alarm);
        if (canSnooze) {
            Button z = button(say("Snooze ", "Отложить на ") + alarm.optInt("snz", 10) + say(" min", " мин"), CARD, INK, 20);
            z.setOnClickListener(v -> snooze.run());
            add(z, 0, 64);
        }
        Button s = button(chal ? say("Unlock to stop", "Разблокируй, чтобы выключить") : taps ? say("Stop", "Стоп") : say("Hold to stop", "Удерживай, чтобы выключить"), SUN, BG, 22);
        s.setOnClickListener(v -> (chal ? unlock : stop).run()); // for Hold too: a screen reader's double tap arrives as a click
        if (!chal && !taps) hold(s, stop);
        add(s, 12, 76);
        add(text(chal ? say("Your phone has restarted. Unlock it, and the challenge opens.", "Телефон перезагрузился. Разблокируй его, и откроется задание.")
            : say("Your phone has restarted, so this is the simple alarm screen.", "Телефон перезагрузился, поэтому экран будильника упрощённый."), 15, SOFT, false), 14, 0);
    }

    private String say(String en, String russian) { return ru ? russian : en; }

    private void hold(Button b, Runnable stop) {
        b.setOnTouchListener((v, e) -> {
            int k = e.getActionMasked();
            if (k == MotionEvent.ACTION_DOWN) {
                v.setPressed(true);
                v.setAlpha(.75f);
                h.postDelayed(stop, HOLD);
            } else if (k == MotionEvent.ACTION_UP || k == MotionEvent.ACTION_CANCEL) {
                v.setPressed(false);
                v.setAlpha(1);
                h.removeCallbacks(stop);
            }
            return true; // so a short press isn't a click
        });
    }

    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }

    private TextView text(String s, int size, int colour, boolean bold) {
        TextView t = new TextView(getContext());
        t.setText(s);
        t.setTextSize(size);
        t.setTextColor(colour);
        t.setGravity(Gravity.CENTER);
        t.setMaxLines(3);
        t.setEllipsize(android.text.TextUtils.TruncateAt.END);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private Button button(String s, int back, int ink, int size) {
        Button b = new Button(getContext());
        GradientDrawable d = new GradientDrawable();
        d.setCornerRadius(dp(24));
        d.setColor(ColorStateList.valueOf(back));
        b.setBackground(d);
        b.setText(s);
        b.setAllCaps(false);
        b.setTextSize(size);
        b.setTextColor(ink);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        return b;
    }

    /** top: the gap above it. least: the smallest height, in dp. */
    private void add(View v, int top, int least) {
        LayoutParams l = new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT);
        l.topMargin = dp(top);
        v.setMinimumHeight(dp(least));
        addView(v, l);
    }

    @Override
    protected void onAttachedToWindow() {
        super.onAttachedToWindow();
        tick.run();
    }

    @Override
    protected void onDetachedFromWindow() {
        h.removeCallbacksAndMessages(null);
        super.onDetachedFromWindow();
    }
}
