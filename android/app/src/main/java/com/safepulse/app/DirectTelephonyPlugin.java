package com.safepulse.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.telephony.SmsManager;
import androidx.core.app.ActivityCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;

@CapacitorPlugin(
    name = "DirectTelephony",
    permissions = {
        @Permission(strings = {Manifest.permission.SEND_SMS}, alias = "sms"),
        @Permission(strings = {Manifest.permission.CALL_PHONE}, alias = "call")
    }
)
public class DirectTelephonyPlugin extends Plugin {

    public static boolean sendSmsStatic(Context context, String phone, String message) {
        if (context == null || phone == null || phone.isEmpty() || message == null || message.isEmpty()) {
            return false;
        }
        if (ActivityCompat.checkSelfPermission(context, Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) {
            return false;
        }
        try {
            String cleanPhone = phone.replaceAll("[\\s\\-\\(\\)]", "");
            SmsManager smsManager = null;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                try {
                    smsManager = context.getSystemService(SmsManager.class);
                } catch (Exception ignored) {}
            }
            if (smsManager == null) {
                smsManager = SmsManager.getDefault();
            }

            ArrayList<String> parts = smsManager.divideMessage(message);
            if (parts.size() > 1) {
                smsManager.sendMultipartTextMessage(cleanPhone, null, parts, null, null);
            } else {
                smsManager.sendTextMessage(cleanPhone, null, message, null, null);
            }
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    public static boolean makeCallStatic(Context context, String phone) {
        if (context == null || phone == null || phone.isEmpty()) {
            return false;
        }
        if (ActivityCompat.checkSelfPermission(context, Manifest.permission.CALL_PHONE) != PackageManager.PERMISSION_GRANTED) {
            return false;
        }
        try {
            String cleanPhone = phone.replaceAll("[\\s\\-\\(\\)]", "");
            Intent callIntent = new Intent(Intent.ACTION_CALL);
            callIntent.setData(Uri.parse("tel:" + cleanPhone));
            callIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(callIntent);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    @PluginMethod
    public void requestTelephonyPermissions(PluginCall call) {
        if (getPermissionState("sms") != PermissionState.GRANTED || getPermissionState("call") != PermissionState.GRANTED) {
            requestPermissionForAliases(new String[]{"sms", "call"}, call, "telephonyPermissionsCallback");
        } else {
            JSObject ret = new JSObject();
            ret.put("sms", "granted");
            ret.put("call", "granted");
            call.resolve(ret);
        }
    }

    @PermissionCallback
    private void telephonyPermissionsCallback(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("sms", getPermissionState("sms").toString());
        ret.put("call", getPermissionState("call").toString());
        call.resolve(ret);
    }

    @PluginMethod
    public void sendDirectSms(PluginCall call) {
        String phone = call.getString("phone");
        String message = call.getString("message");

        if (phone == null || phone.isEmpty() || message == null || message.isEmpty()) {
            call.reject("Phone and message must be provided");
            return;
        }

        if (ActivityCompat.checkSelfPermission(getContext(), Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissionForAlias("sms", call, "smsPermissionCallback");
            return;
        }

        boolean ok = sendSmsStatic(getContext(), phone, message);
        if (ok) {
            String cleanPhone = phone.replaceAll("[\\s\\-\\(\\)]", "");
            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("phone", cleanPhone);
            ret.put("message", "Cellular SMS dispatched directly via SIM card");
            call.resolve(ret);
        } else {
            call.reject("Failed to send direct SIM SMS");
        }
    }

    @PluginMethod
    public void sendBroadcastSms(PluginCall call) {
        JSArray phones = call.getArray("phones");
        String message = call.getString("message");

        if (phones == null || phones.length() == 0 || message == null || message.isEmpty()) {
            call.reject("Phones array and message must be provided");
            return;
        }

        if (ActivityCompat.checkSelfPermission(getContext(), Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissionForAlias("sms", call, "broadcastSmsPermissionCallback");
            return;
        }

        int sentCount = 0;
        for (int i = 0; i < phones.length(); i++) {
            String p = phones.optString(i, "");
            if (sendSmsStatic(getContext(), p, message)) {
                sentCount++;
            }
        }

        JSObject ret = new JSObject();
        ret.put("success", sentCount > 0);
        ret.put("sentCount", sentCount);
        ret.put("total", phones.length());
        call.resolve(ret);
    }

    @PermissionCallback
    private void smsPermissionCallback(PluginCall call) {
        if (getPermissionState("sms") == PermissionState.GRANTED) {
            sendDirectSms(call);
        } else {
            call.reject("SMS permission denied by user");
        }
    }

    @PermissionCallback
    private void broadcastSmsPermissionCallback(PluginCall call) {
        if (getPermissionState("sms") == PermissionState.GRANTED) {
            sendBroadcastSms(call);
        } else {
            call.reject("SMS permission denied by user");
        }
    }

    @PluginMethod
    public void makeDirectCall(PluginCall call) {
        String phone = call.getString("phone");

        if (phone == null || phone.isEmpty()) {
            call.reject("Phone number must be provided");
            return;
        }

        if (ActivityCompat.checkSelfPermission(getContext(), Manifest.permission.CALL_PHONE) != PackageManager.PERMISSION_GRANTED) {
            requestPermissionForAlias("call", call, "callPermissionCallback");
            return;
        }

        boolean ok = makeCallStatic(getContext(), phone);
        if (ok) {
            String cleanPhone = phone.replaceAll("[\\s\\-\\(\\)]", "");
            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("phone", cleanPhone);
            call.resolve(ret);
        } else {
            call.reject("Failed to place direct cellular call");
        }
    }

    @PermissionCallback
    private void callPermissionCallback(PluginCall call) {
        if (getPermissionState("call") == PermissionState.GRANTED) {
            makeDirectCall(call);
        } else {
            call.reject("Call permission denied by user");
        }
    }
}

