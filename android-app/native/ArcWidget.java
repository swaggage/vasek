package com.vasek.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BlurMaskFilter;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.DashPathEffect;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;

/**
 * The Day Arc on the home screen: your energy for today as hills, with the sun at the current time.
 * The app sends the curve and the phase names when it syncs; the sun's place and the phase shown are worked out
 * here each time the widget is drawn: every 5 minutes while the phone is awake (the sun moves about a dot in that time),
 * at the minute a new phase starts, and whenever the app updates it.
 */
public class ArcWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) draw(c, m, id);
        tick(c); // also after the phone restarts, which clears timers
    }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) {
        draw(c, m, id);
    }

    static final String A_TICK = "com.vasek.app.ARC_TICK";

    @Override
    public void onReceive(Context c, Intent i) {
        if (A_TICK.equals(i.getAction())) {
            updateAll(c);
            if (Calendar.getInstance().get(Calendar.MINUTE) == 0) VasekWidget.updateAll(c); // the Today widget: new day / hour
            return;
        }
        super.onReceive(c, i);
    }

    @Override
    public void onEnabled(Context c) { tick(c); }

    @Override
    public void onDisabled(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am != null) am.cancel(tickIntent(c));
    }

    static void updateAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, ArcWidget.class));
        if (ids != null) for (int id : ids) draw(c, m, id);
        if (ids != null && ids.length > 0) tick(c);
    }

    private static PendingIntent tickIntent(Context c) {
        return PendingIntent.getBroadcast(c, 46, new Intent(c, ArcWidget.class).setAction(A_TICK), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** The next time the picture changes: the next 5 minutes on the clock, or sooner if a phase starts or ends before that. */
    private static long nextDraw(Context c) {
        long minute = System.currentTimeMillis() / 60000;
        int step = 5 - Calendar.getInstance().get(Calendar.MINUTE) % 5;
        try {
            JSONObject a = new JSONObject(c.getSharedPreferences("vasek_widget", Context.MODE_PRIVATE).getString("json", "{}")).optJSONObject("arc");
            if (a != null) {
                Calendar k = Calendar.getInstance();
                int now = k.get(Calendar.HOUR_OF_DAY) * 60 + k.get(Calendar.MINUTE);
                step = sooner(step, now, a.optInt("W", 450));
                step = sooner(step, now, a.optInt("LO", 1410));
                JSONArray p = a.optJSONArray("P");
                for (int i = 0; p != null && i < p.length(); i++) {
                    JSONArray q = p.optJSONArray(i);
                    if (q != null) step = sooner(sooner(step, now, q.optInt(0)), now, q.optInt(1));
                }
            }
        } catch (Exception ignored) { }
        return (minute + step) * 60000 + 300;
    }

    private static int sooner(int step, int now, int at) {
        int in = (((at - now) % 1440) + 1440) % 1440;
        return in > 0 && in < step ? in : step;
    }

    /** Redraw then. RTC (not RTC_WAKEUP): while the screen is off it waits, costing no battery,
     *  and runs the moment the phone wakes, so the widget is right whenever you can see it. */
    static void tick(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am == null) return;
        long next = nextDraw(c);
        PendingIntent pi = tickIntent(c);
        try {
            if (AlarmStore.exactOk(c)) am.setExact(AlarmManager.RTC, next, pi);
            else am.set(AlarmManager.RTC, next, pi);
        } catch (SecurityException e) {
            am.set(AlarmManager.RTC, next, pi);
        }
    }

    private static void draw(Context c, AppWidgetManager m, int id) {
        try {
            Bundle o = m.getAppWidgetOptions(id);
            float dp = c.getResources().getDisplayMetrics().density;
            int wDp = clamp(o == null ? 300 : o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 300), 160, 640);
            int hDp = clamp(o == null ? 150 : o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 150), 80, 420);
            float sc = dp;
            if (wDp * hDp * dp * dp > 1_400_000) sc = (float) Math.sqrt(1_400_000.0 / (wDp * hDp)); // keep the picture small enough to send
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.arc_widget);
            v.setImageViewBitmap(R.id.aw_img, render(c, wDp, hDp, sc));
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("vasek://open")).setPackage(c.getPackageName()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            v.setOnClickPendingIntent(R.id.aw_root, PendingIntent.getActivity(c, 44, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
            m.updateAppWidget(id, v);
        } catch (Exception ignored) { }
    }

    private static int clamp(int x, int a, int b) { return Math.max(a, Math.min(b, x)); }
    private static String clock(int m) { m = ((m % 1440) + 1440) % 1440; return String.format(java.util.Locale.UK, "%02d:%02d", m / 60, m % 60); }
    private static int sky(int m) {
        int h = (((m % 1440) + 1440) % 1440) / 60;
        return h >= 5 && h < 10 ? 0xFFFF9A4D : h >= 10 && h < 17 ? 0xFFFFC23D : h >= 17 && h < 21 ? 0xFFFF6F8E : 0xFF8F9BFF;
    }
    private static int alpha(int col, int a) { return (col & 0x00FFFFFF) | (a << 24); }
    private static String fit(Paint p, String s, float max) {
        if (p.measureText(s) <= max) return s;
        while (s.length() > 1 && p.measureText(s + "…") > max) s = s.substring(0, s.length() - 1);
        return s.trim() + "…";
    }

    static Bitmap render(Context c, int wDp, int hDp, float d) {
        int W = Math.round(wDp * d), H = Math.round(hDp * d);
        Bitmap bm = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(bm);
        JSONObject all;
        try { all = new JSONObject(c.getSharedPreferences("vasek_widget", Context.MODE_PRIVATE).getString("json", "{}")); } catch (Exception e) { all = new JSONObject(); }
        JSONObject a = all.optJSONObject("arc");
        Calendar cal = Calendar.getInstance();
        int now = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE);
        boolean ru = all.optInt("ru") == 1;
        int skyc = sky(now);

        // the card: garnet with the sky's colour glowing from the top
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        RectF card = new RectF(0, 0, W, H);
        p.setShader(new LinearGradient(0, 0, 0, H, new int[]{blend(skyc, 0xFF3A1726, 0.26f), 0xFF3A1726, 0xFF2B111C}, new float[]{0f, 0.55f, 1f}, Shader.TileMode.CLAMP));
        cv.drawRoundRect(card, 22 * d, 22 * d, p);
        p.setShader(null);

        float pad = 14 * d;
        Paint tp = new Paint(Paint.ANTI_ALIAS_FLAG);
        tp.setColor(0xFFFFF3EC); tp.setTextSize(17 * d); tp.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        if (a == null) {
            cv.drawText(ru ? "Открой Dingus" : "Open Dingus", pad, pad + 17 * d, tp);
            tp.setTypeface(Typeface.DEFAULT); tp.setTextSize(13 * d); tp.setColor(0xFFE8C9C0);
            cv.drawText(ru ? "Дуга дня появится здесь" : "Your Day Arc will show here", pad, pad + 38 * d, tp);
            return bm;
        }
        int Wm = a.optInt("W", 450), LO = a.optInt("LO", 1410);
        int n = now; if (n < Wm - 180 && n + 1440 <= LO + 300) n += 1440;
        String name, tip, until = "";
        if (n < Wm) { name = a.optString("preN"); tip = a.optString("preT"); until = a.optString("until") + " " + clock(Wm); }
        else if (n >= LO) { name = a.optString("lateN"); tip = a.optString("lateT"); }
        else {
            name = ""; tip = "";
            JSONArray P = a.optJSONArray("P");
            for (int i = 0; P != null && i < P.length(); i++) {
                JSONArray q = P.optJSONArray(i); if (q == null) continue;
                if (n >= q.optInt(0) && n < q.optInt(1)) { name = q.optString(2); tip = q.optString(3); until = a.optString("until") + " " + clock(q.optInt(1)); break; }
            }
        }
        // heading: the phase, and until when
        cv.drawText(fit(tp, name, W - 2 * pad), pad, pad + 16 * d, tp);
        float nameW = tp.measureText(name);
        Paint up = new Paint(Paint.ANTI_ALIAS_FLAG); up.setTextSize(12.5f * d); up.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD)); up.setColor(blend(skyc, 0xFFFFF3EC, 0.4f));
        if (!until.isEmpty() && pad + nameW + 10 * d + up.measureText(until) < W - pad) cv.drawText(until, pad + nameW + 8 * d, pad + 16 * d, up);

        // the chart area
        boolean showTip = H > 130 * d;
        float x0 = pad + 2 * d, x1 = W - pad - 2 * d, top = pad + 30 * d, base = H - pad - (showTip ? 34 : 16) * d;
        if (base - top < 30 * d) top = base - 30 * d;
        float span = Math.max(60, LO - Wm), ah = base - top, hh = ah * 0.62f;
        float pn = Math.max(0, Math.min(1, (n - Wm) / span));
        // dotted sky arc
        Path arc = new Path();
        for (int i = 0; i <= 48; i++) { float t = i / 48f, x = x0 + (x1 - x0) * t, y = base - ah * (float) Math.sin(Math.PI * t); if (i == 0) arc.moveTo(x, y); else arc.lineTo(x, y); }
        Paint ap = new Paint(Paint.ANTI_ALIAS_FLAG); ap.setStyle(Paint.Style.STROKE); ap.setStrokeWidth(1.4f * d); ap.setStrokeCap(Paint.Cap.ROUND);
        ap.setColor(alpha(skyc, 150)); ap.setPathEffect(new DashPathEffect(new float[]{0.6f * d, 4.2f * d}, 0));
        cv.drawPath(arc, ap);
        // energy hills
        JSONArray E = a.optJSONArray("e");
        int k = E == null ? 0 : E.length();
        Path hill = new Path(), fill = new Path();
        for (int i = 0; i < k; i++) { float t = k == 1 ? 0 : i / (float) (k - 1), x = x0 + (x1 - x0) * t, y = base - (float) E.optDouble(i, 0.3) * hh; if (i == 0) { hill.moveTo(x, y); fill.moveTo(x, base); fill.lineTo(x, y); } else { hill.lineTo(x, y); fill.lineTo(x, y); } }
        fill.lineTo(x1, base); fill.close();
        Paint fp = new Paint(Paint.ANTI_ALIAS_FLAG);
        fp.setShader(new LinearGradient(0, base - hh, 0, base, alpha(skyc, 60), alpha(skyc, 0), Shader.TileMode.CLAMP));
        cv.drawPath(fill, fp);
        float nx = x0 + (x1 - x0) * pn;
        cv.save(); cv.clipRect(0, 0, nx, H);
        fp.setShader(new LinearGradient(0, base - hh, 0, base, alpha(skyc, 150), alpha(skyc, 0), Shader.TileMode.CLAMP));
        cv.drawPath(fill, fp); cv.restore();
        Paint hp = new Paint(Paint.ANTI_ALIAS_FLAG); hp.setStyle(Paint.Style.STROKE); hp.setStrokeWidth(1.9f * d); hp.setColor(skyc); hp.setStrokeJoin(Paint.Join.ROUND);
        cv.drawPath(hill, hp);
        Paint bp = new Paint(Paint.ANTI_ALIAS_FLAG); bp.setColor(0x33FFF3EC); bp.setStrokeWidth(d);
        cv.drawLine(x0, base + 0.5f * d, x1, base + 0.5f * d, bp);
        // tasks and events with a time: little marks on the ground
        JSONArray M = a.optJSONArray("marks");
        Paint mp = new Paint(Paint.ANTI_ALIAS_FLAG); mp.setColor(0xB3FFF3EC);
        for (int i = 0; M != null && i < M.length(); i++) {
            float t = (M.optInt(i) - Wm) / span; if (t < 0 || t > 1) continue;
            float x = x0 + (x1 - x0) * t; cv.drawRoundRect(new RectF(x - 1.5f * d, base + 4 * d, x + 1.5f * d, base + 11 * d), 1.5f * d, 1.5f * d, mp);
        }
        // the sun (or the moon) at the current time
        float sx = nx, sy = base - ah * (float) Math.sin(Math.PI * pn);
        if (n >= Wm && n < LO) {
            Paint lp = new Paint(Paint.ANTI_ALIAS_FLAG); lp.setColor(alpha(skyc, 190)); lp.setStrokeWidth(1.2f * d); lp.setPathEffect(new DashPathEffect(new float[]{2 * d, 3 * d}, 0));
            cv.drawLine(sx, sy + 12 * d, sx, base, lp);
            int ki = k > 1 ? Math.round(pn * (k - 1)) : 0;
            float hy = base - (float) (E == null ? 0.3 : E.optDouble(ki, 0.3)) * hh;
            Paint dp2 = new Paint(Paint.ANTI_ALIAS_FLAG); dp2.setColor(0xFF3A1726); cv.drawCircle(sx, hy, 5.2f * d, dp2); dp2.setColor(0xFFFFF3EC); cv.drawCircle(sx, hy, 3.4f * d, dp2);
        }
        Paint gp = new Paint(Paint.ANTI_ALIAS_FLAG); gp.setColor(alpha(skyc, 110)); gp.setMaskFilter(new BlurMaskFilter(9 * d, BlurMaskFilter.Blur.NORMAL));
        cv.drawCircle(sx, sy, 11 * d, gp);
        boolean night = (now / 60 >= 21 || now / 60 < 5);
        if (night) {
            Path moon = new Path(); moon.addCircle(sx, sy, 8.5f * d, Path.Direction.CW);
            Path cut = new Path(); cut.addCircle(sx - 4.5f * d, sy - 2 * d, 7.5f * d, Path.Direction.CW);
            moon.op(cut, Path.Op.DIFFERENCE);
            Paint mo = new Paint(Paint.ANTI_ALIAS_FLAG); mo.setColor(0xFFECEAFF); cv.drawPath(moon, mo);
        } else {
            Paint sp = new Paint(Paint.ANTI_ALIAS_FLAG);
            sp.setShader(new RadialGradient(sx - 2 * d, sy - 2.5f * d, 10 * d, new int[]{0xFFFFF6DA, skyc}, new float[]{0f, 0.7f}, Shader.TileMode.CLAMP));
            cv.drawCircle(sx, sy, 8.5f * d, sp);
        }
        // get-up and lights-out times, and the tip
        Paint lb = new Paint(Paint.ANTI_ALIAS_FLAG); lb.setColor(0xFFC39C8E); lb.setTextSize(10.5f * d); lb.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        cv.drawText(clock(Wm), x0, base + 15 * d + (M != null && M.length() > 0 ? 3 * d : 0), lb);
        lb.setTextAlign(Paint.Align.RIGHT); cv.drawText(clock(LO), x1, base + 15 * d + (M != null && M.length() > 0 ? 3 * d : 0), lb);
        if (showTip) {
            Paint ip = new Paint(Paint.ANTI_ALIAS_FLAG); ip.setColor(0xFFE8C9C0); ip.setTextSize(12.5f * d);
            cv.drawText(fit(ip, tip, W - 2 * pad), pad, H - pad + 1 * d, ip);
        }
        return bm;
    }

    private static int blend(int a, int b, float t) { // t of a over b
        int r = Math.round(Color.red(a) * t + Color.red(b) * (1 - t)), g = Math.round(Color.green(a) * t + Color.green(b) * (1 - t)), bl = Math.round(Color.blue(a) * t + Color.blue(b) * (1 - t));
        return Color.rgb(r, g, bl);
    }
}
