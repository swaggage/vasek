package com.vasek.app;

import android.content.Context;
import android.content.Intent;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    /** True while Dingus is on screen: an alarm then opens its alarm screen straight away instead of only a banner. */
    static volatile boolean visible;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(VasekAlarmPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onResume() {
        super.onResume();
        visible = true;
        if (AlarmService.current != null) showRing(this); // an alarm is ringing: show its Stop button, not the planner
    }

    @Override
    public void onPause() {
        visible = false;
        super.onPause();
    }

    static void showRing(Context c) {
        try {
            c.startActivity(new Intent(c, RingActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (Exception ignored) {
        }
    }
}
