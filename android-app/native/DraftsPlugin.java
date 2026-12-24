package com.vasek.app;

import android.app.StatusBarManager;
import android.content.ComponentName;
import android.content.Context;
import android.graphics.drawable.Icon;
import android.os.Build;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONException;

/** The draft inbox's side of the phone app: email switches, what was caught, text shared in, and the Quick Settings button. */
@CapacitorPlugin(name = "DingusDrafts")
public class DraftsPlugin extends Plugin {
    @PluginMethod
    public void setMail(PluginCall call) {
        Context c = getContext();
        if (MailCapture.set(c, call.getBoolean("outlook", false), call.getBoolean("gmail", false), call.getBoolean("undated", false)))
            BankListener.apply(c, BankListener.on(c));
        call.resolve();
    }

    @PluginMethod
    public void getDrafts(PluginCall call) {
        JSObject r = new JSObject();
        try { r.put("items", new JSArray(DraftStore.get(getContext(), "mail").toString())); } catch (JSONException e) { r.put("items", new JSArray()); }
        call.resolve(r);
    }

    @PluginMethod
    public void clearDrafts(PluginCall call) {
        JSArray keys = call.getArray("keys");
        if (Boolean.TRUE.equals(call.getBoolean("all", false))) MailCapture.clear(getContext(), null);
        else if (keys != null) MailCapture.clear(getContext(), keys);
        call.resolve();
    }

    @PluginMethod
    public void takeShare(PluginCall call) {
        String[] s = ShareIn.take();
        call.resolve(new JSObject().put("title", s[0]).put("text", s[1]));
    }

    /** Android 13 on: asks "Add this to Quick Settings?" in one tap. Before that it has to be dragged in by hand. */
    @PluginMethod
    public void addTile(PluginCall call) {
        Context c = getContext();
        if (Build.VERSION.SDK_INT < 33) { call.resolve(new JSObject().put("ok", false)); return; }
        StatusBarManager m = c.getSystemService(StatusBarManager.class);
        if (m == null) { call.resolve(new JSObject().put("ok", false)); return; }
        m.requestAddTileService(new ComponentName(c, AddTile.class), c.getString(R.string.tile_label), Icon.createWithResource(c, R.drawable.ic_tile_add), c.getMainExecutor(),
            r -> call.resolve(new JSObject().put("ok", r == StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ADDED || r == StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ALREADY_ADDED)));
    }
}
