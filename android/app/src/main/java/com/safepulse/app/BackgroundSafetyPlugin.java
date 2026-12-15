package com.safepulse.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.core.app.ActivityCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
    name = "BackgroundSafety",
    permissions = {
        @Permission(strings = {Manifest.permission.POST_NOTIFICATIONS}, alias = "notifications")
    }
)
public class BackgroundSafetyPlugin extends Plugin {

    private static BackgroundSafetyPlugin instance;

    @Override
    public void load() {
        super.load();
        instance = this;
    }

    public static void notifyBackgroundTrigger(String type, String source, float magnitude) {
        if (instance == null) return;
        JSObject data = new JSObject();
        data.put("type", type);
        data.put("source", source);
        data.put("magnitude", magnitude);
        data.put("timestamp", System.currentTimeMillis());
        instance.notifyListeners("backgroundEmergencyTrigger", data, true);
    }

    @PluginMethod
    public void startBackgroundGuard(PluginCall call) {
        // Request Android 13+ notification permission if needed
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ActivityCompat.checkSelfPermission(getContext(), Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                requestPermissionForAlias("notifications", call, "notificationsCallback");
                return;
            }
        }
        launchForegroundService(call);
    }

    @PermissionCallback
    private void notificationsCallback(PluginCall call) {
        launchForegroundService(call);
    }

    private void launchForegroundService(PluginCall call) {
        try {
            Context ctx = getContext();
            Intent serviceIntent = new Intent(ctx, SafetyForegroundService.class);
            serviceIntent.setAction(SafetyForegroundService.ACTION_START);
            serviceIntent.putExtra("fallEnabled", call.getBoolean("fallEnabled", true));
            serviceIntent.putExtra("shakeEnabled", call.getBoolean("shakeEnabled", true));
            serviceIntent.putExtra("autoDispatch", call.getBoolean("autoDispatch", true));
            serviceIntent.putExtra("userName", call.getString("userName", "User"));
            serviceIntent.putExtra("mainContactPhone", call.getString("mainContactPhone", ""));

            JSArray contacts = call.getArray("contactPhones");
            if (contacts != null) {
                serviceIntent.putExtra("contactsJson", contacts.toString());
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                ctx.startForegroundService(serviceIntent);
            } else {
                ctx.startService(serviceIntent);
            }

            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("running", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to start 24/7 Background Guard: " + e.getMessage());
        }
    }

    @PluginMethod
    public void stopBackgroundGuard(PluginCall call) {
        try {
            Context ctx = getContext();
            Intent stopIntent = new Intent(ctx, SafetyForegroundService.class);
            stopIntent.setAction(SafetyForegroundService.ACTION_STOP);
            ctx.startService(stopIntent);
            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("running", false);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to stop Background Guard: " + e.getMessage());
        }
    }

    @PluginMethod
    public void getBackgroundGuardStatus(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("running", SafetyForegroundService.isRunning);
        ret.put("fallEnabled", SafetyForegroundService.fallMonitoringEnabled);
        ret.put("shakeEnabled", SafetyForegroundService.shakeSosEnabled);
        ret.put("batteryOptimizationIgnored", isIgnoringBatteryOptimizations());
        call.resolve(ret);
    }

    @PluginMethod
    public void requestIgnoreBatteryOptimization(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !isIgnoringBatteryOptimizations()) {
            try {
                Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                intent.setData(Uri.parse("package:" + getContext().getPackageName()));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(intent);
            } catch (Exception e) {
                // Fallback to general battery optimization list
                try {
                    Intent fallback = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                    fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(fallback);
                } catch (Exception ignored) {}
            }
        }
        JSObject ret = new JSObject();
        ret.put("batteryOptimizationIgnored", isIgnoringBatteryOptimizations());
        call.resolve(ret);
    }

    private boolean isIgnoringBatteryOptimizations() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                return pm.isIgnoringBatteryOptimizations(getContext().getPackageName());
            }
        }
        return true;
    }
}

