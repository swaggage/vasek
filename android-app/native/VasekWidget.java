package com.vasek.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** The home-screen widget: today's tasks and events, the next alarm, and a button to add something. */
public class VasekWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) m.updateAppWidget(id, views(c));
    }

    static void updateAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, VasekWidget.class));
        if (ids != null && ids.length > 0) for (int id : ids) m.updateAppWidget(id, views(c));
    }

    private static PendingIntent link(Context c, String url, int code) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url)).setPackage(c.getPackageName()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(c, code, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static RemoteViews views(Context c) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.vasek_widget);
        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.UK).format(new Date());
        JSONObject d;
        try { d = new JSONObject(c.getSharedPreferences("vasek_widget", Context.MODE_PRIVATE).getString("json", "{}")); } catch (Exception e) { d = new JSONObject(); }
        boolean ru = d.optInt("ru") == 1, fresh = today.equals(d.optString("d"));
        v.setTextViewText(R.id.w_day, fresh ? d.optString("day") : (ru ? "Сегодня" : "Today"));
        StringBuilder rows = new StringBuilder();
        if (!fresh) rows.append(ru ? "Открой Dingus, чтобы обновить" : "Open Dingus to update");
        else {
            JSONArray L = d.optJSONArray("rows");
            for (int i = 0; L != null && i < L.length() && i < 6; i++) {
                JSONObject r = L.optJSONObject(i);
                if (r == null) continue;
                if (rows.length() > 0) rows.append('\n');
                String at = r.optString("at");
                rows.append(at.isEmpty() ? "•  " : at + "  ").append(r.optString("t"));
            }
            if (rows.length() == 0) rows.append(d.optInt("done") > 0 ? (ru ? "Всё на сегодня сделано" : "All done for today") : (ru ? "На сегодня ничего. Нажми +" : "Nothing planned yet. Tap +"));
        }
        v.setTextViewText(R.id.w_rows, rows.toString());
        int left = d.optInt("left");
        String sub = fresh ? (ru ? "Осталось: " + left : left + (left == 1 ? " thing to do" : " things to do")) : "";
        String al = d.optString("alarm"), lo = d.optString("lo");
        if (ru) { al = al.replace("Alarm", "Будильник"); lo = lo.replace("Lights out", "Отбой"); }
        v.setTextViewText(R.id.w_sub, sub);
        v.setTextViewText(R.id.w_alarm, (al + (al.isEmpty() || lo.isEmpty() ? "" : "  ·  ") + lo).trim());
        v.setOnClickPendingIntent(R.id.w_root, link(c, "vasek://open", 41));
        v.setOnClickPendingIntent(R.id.w_add, link(c, "vasek://add", 42));
        v.setOnClickPendingIntent(R.id.w_alarm, link(c, "vasek://sleep", 43));
        return v;
    }
}
