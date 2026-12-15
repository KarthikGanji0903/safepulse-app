package com.safepulse.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import androidx.core.app.NotificationCompat;
import java.util.ArrayList;
import org.json.JSONArray;

public class SafetyForegroundService extends Service implements SensorEventListener {

    public static final String CHANNEL_ID = "safepulse_guard_channel";
    public static final String ALERT_CHANNEL_ID = "safepulse_emergency_alert_channel";
    public static final int FOREGROUND_NOTIFICATION_ID = 4001;
    public static final int EMERGENCY_NOTIFICATION_ID = 4002;

    public static final String ACTION_START = "com.safepulse.app.ACTION_START_GUARD";
    public static final String ACTION_STOP = "com.safepulse.app.ACTION_STOP_GUARD";
    public static final String ACTION_TRIGGER_SOS = "com.safepulse.app.ACTION_TRIGGER_SOS";

    public static volatile boolean isRunning = false;
    public static volatile boolean fallMonitoringEnabled = true;
    public static volatile boolean shakeSosEnabled = true;

    private PowerManager.WakeLock wakeLock;
    private SensorManager sensorManager;
    private Sensor accelerometer;

    private final ArrayList<String> contactPhones = new ArrayList<>();
    private String mainContactPhone = "";
    private String userName = "User";
    private boolean autoDispatchInBackground = true;

    // Motion heuristics (matching SensorFallDetector.js + 3x Shake-to-SOS)
    private long recentFreeFallTime = 0L;
    private long lastEmergencyTime = 0L;
    private int shakeCount = 0;
    private long firstShakeTime = 0L;
    private long lastShakePeakTime = 0L;

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannels();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            stopSelfAndCleanup();
            return START_NOT_STICKY;
        }

        if (intent != null && ACTION_TRIGGER_SOS.equals(intent.getAction())) {
            handleNativeEmergencyTrigger("MANUAL_SOS", "Lockscreen Quick SOS Button", 1.0f);
            return START_STICKY;
        }

        if (intent != null) {
            fallMonitoringEnabled = intent.getBooleanExtra("fallEnabled", true);
            shakeSosEnabled = intent.getBooleanExtra("shakeEnabled", true);
            autoDispatchInBackground = intent.getBooleanExtra("autoDispatch", true);
            String mPhone = intent.getStringExtra("mainContactPhone");
            if (mPhone != null) mainContactPhone = mPhone;
            String uName = intent.getStringExtra("userName");
            if (uName != null && !uName.isEmpty()) userName = uName;

            String contactsJson = intent.getStringExtra("contactsJson");
            if (contactsJson != null && !contactsJson.isEmpty()) {
                contactPhones.clear();
                try {
                    JSONArray arr = new JSONArray(contactsJson);
                    for (int i = 0; i < arr.length(); i++) {
                        String p = arr.optString(i, "").trim();
                        if (!p.isEmpty()) contactPhones.add(p);
                    }
                } catch (Exception ignored) {}
            }
        }

        startForegroundNotification();
        acquireWakeLock();
        registerAccelerometer();
        isRunning = true;

        return START_STICKY;
    }

    private void createNotificationChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager == null) return;

            NotificationChannel guardChannel = new NotificationChannel(
                CHANNEL_ID,
                "SafePulse 24/7 Background Guard",
                NotificationManager.IMPORTANCE_LOW
            );
            guardChannel.setDescription("Keeps Fall Detection & Shake-to-SOS active even when the phone screen is locked.");
            manager.createNotificationChannel(guardChannel);

            NotificationChannel alertChannel = new NotificationChannel(
                ALERT_CHANNEL_ID,
                "SafePulse Emergency SOS Alerts",
                NotificationManager.IMPORTANCE_HIGH
            );
            alertChannel.setDescription("Critical emergency alerts triggered while screen is locked.");
            alertChannel.enableVibration(true);
            manager.createNotificationChannel(alertChannel);
        }
    }

    private void startForegroundNotification() {
        Intent openAppIntent = new Intent(this, MainActivity.class);
        openAppIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);

        int pendingFlags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
            ? PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            : PendingIntent.FLAG_UPDATE_CURRENT;

        PendingIntent openPendingIntent = PendingIntent.getActivity(this, 0, openAppIntent, pendingFlags);

        Intent sosIntent = new Intent(this, SafetyForegroundService.class);
        sosIntent.setAction(ACTION_TRIGGER_SOS);
        PendingIntent sosPendingIntent = PendingIntent.getService(this, 1, sosIntent, pendingFlags);

        Intent stopIntent = new Intent(this, SafetyForegroundService.class);
        stopIntent.setAction(ACTION_STOP);
        PendingIntent stopPendingIntent = PendingIntent.getService(this, 2, stopIntent, pendingFlags);

        Notification notification = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("SafePulse 24/7 Guard Active")
            .setContentText("Fall Detection & 3x Shake-to-SOS protecting you (even when locked)")
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(openPendingIntent)
            .addAction(android.R.drawable.ic_dialog_alert, "SOS NOW", sosPendingIntent)
            .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Stop", stopPendingIntent)
            .build();

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            int serviceTypes = ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                serviceTypes |= ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC;
            }
            startForeground(FOREGROUND_NOTIFICATION_ID, notification, serviceTypes);
        } else {
            startForeground(FOREGROUND_NOTIFICATION_ID, notification);
        }
    }

    private void acquireWakeLock() {
        try {
            if (wakeLock == null) {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "SafePulse::BackgroundSafetyWakeLock");
                    wakeLock.setReferenceCounted(false);
                }
            }
            if (wakeLock != null && !wakeLock.isHeld()) {
                wakeLock.acquire();
            }
        } catch (Exception ignored) {}
    }

    private void registerAccelerometer() {
        try {
            if (sensorManager == null) {
                sensorManager = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
            }
            if (sensorManager != null && accelerometer == null) {
                accelerometer = sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
                if (accelerometer != null) {
                    sensorManager.registerListener(this, accelerometer, SensorManager.SENSOR_DELAY_GAME);
                }
            }
        } catch (Exception ignored) {}
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (event == null || event.sensor.getType() != Sensor.TYPE_ACCELEROMETER) return;

        float x = event.values[0];
        float y = event.values[1];
        float z = event.values[2];
        double magnitude = Math.sqrt(x * x + y * y + z * z);
        long now = System.currentTimeMillis();

        // Cooldown 15 seconds between triggers
        if (now - lastEmergencyTime < 15000) return;

        // 1. Free-Fall + Impact Detection (even when screen locked)
        if (fallMonitoringEnabled) {
            if (magnitude < 4.2) {
                recentFreeFallTime = now;
            }
            boolean postFreeFallImpact = (now - recentFreeFallTime < 800) && magnitude > 22.0;
            boolean severeImpact = magnitude > 27.5;
            if (postFreeFallImpact || severeImpact) {
                lastEmergencyTime = now;
                recentFreeFallTime = 0;
                handleNativeEmergencyTrigger("FALL", "Background Motion Sensor (Screen-Locked Fall Detected)", (float) magnitude);
                return;
            }
        }

        // 2. 3x Shake-to-SOS Panic Gesture (pocket-friendly trigger)
        if (shakeSosEnabled) {
            if (magnitude > 21.5 && (now - lastShakePeakTime > 220)) {
                lastShakePeakTime = now;
                if (shakeCount == 0 || (now - firstShakeTime > 2200)) {
                    firstShakeTime = now;
                    shakeCount = 1;
                } else {
                    shakeCount++;
                }

                if (shakeCount >= 3) {
                    shakeCount = 0;
                    lastEmergencyTime = now;
                    handleNativeEmergencyTrigger("MANUAL_SOS", "Background 3x Shake-to-SOS Gesture", (float) magnitude);
                }
            }
        }
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {
        // Not needed
    }

    private void handleNativeEmergencyTrigger(String type, String source, float magnitude) {
        vibrateEmergencyPattern();

        // Bring app to foreground / notify JS layer
        Intent launchIntent = new Intent(this, MainActivity.class);
        launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        launchIntent.putExtra("emergency_type", type);
        launchIntent.putExtra("emergency_source", source);
        try {
            startActivity(launchIntent);
        } catch (Exception ignored) {}

        showEmergencyAlertNotification(source);
        BackgroundSafetyPlugin.notifyBackgroundTrigger(type, source, magnitude);

        // If configured for immediate background SIM dispatch, fire SIM SMS + main call if WebView is asleep
        if (autoDispatchInBackground && "MANUAL_SOS".equals(type)) {
            String msg = "🚨 EMERGENCY SOS ALERT (" + userName + ")!\nTrigger: " + source + "\nSent automatically by SafePulse 24/7 Guard. Please check immediately!";
            for (String phone : contactPhones) {
                DirectTelephonyPlugin.sendSmsStatic(this, phone, msg);
            }
            if (mainContactPhone != null && !mainContactPhone.isEmpty()) {
                DirectTelephonyPlugin.makeCallStatic(this, mainContactPhone);
            }
        }
    }

    private void showEmergencyAlertNotification(String source) {
        NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;

        Intent openAppIntent = new Intent(this, MainActivity.class);
        openAppIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int pendingFlags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
            ? PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            : PendingIntent.FLAG_UPDATE_CURRENT;
        PendingIntent fullScreenIntent = PendingIntent.getActivity(this, 99, openAppIntent, pendingFlags);

        Notification alertNotif = new NotificationCompat.Builder(this, ALERT_CHANNEL_ID)
            .setContentTitle("🚨 SAFEPULSE EMERGENCY DETECTED!")
            .setContentText(source + " — Starting emergency dispatch")
            .setSmallIcon(android.R.drawable.ic_dialog_alert)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setFullScreenIntent(fullScreenIntent, true)
            .setAutoCancel(true)
            .build();

        manager.notify(EMERGENCY_NOTIFICATION_ID, alertNotif);
    }

    private void vibrateEmergencyPattern() {
        try {
            Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (v != null && v.hasVibrator()) {
                long[] pattern = {0, 400, 200, 400, 200, 600};
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    v.vibrate(VibrationEffect.createWaveform(pattern, -1));
                } else {
                    v.vibrate(pattern, -1);
                }
            }
        } catch (Exception ignored) {}
    }

    private void stopSelfAndCleanup() {
        isRunning = false;
        try {
            if (sensorManager != null) {
                sensorManager.unregisterListener(this);
                accelerometer = null;
            }
        } catch (Exception ignored) {}
        try {
            if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.release();
            }
        } catch (Exception ignored) {}
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
        stopSelf();
    }

    @Override
    public void onDestroy() {
        isRunning = false;
        try {
            if (sensorManager != null) sensorManager.unregisterListener(this);
            if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        } catch (Exception ignored) {}
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}

