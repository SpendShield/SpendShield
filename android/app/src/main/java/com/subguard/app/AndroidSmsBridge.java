package com.subguard.app;

import android.Manifest;
import android.content.ContentResolver;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import org.json.JSONArray;
import org.json.JSONObject;

public class AndroidSmsBridge {
    private final MainActivity activity;

    public AndroidSmsBridge(MainActivity activity) {
        this.activity = activity;
    }

    @JavascriptInterface
    public boolean hasPermission() {
        return ContextCompat.checkSelfPermission(activity, Manifest.permission.READ_SMS) == PackageManager.PERMISSION_GRANTED;
    }

    @JavascriptInterface
    public void requestPermission() {
        if (!hasPermission()) {
            ActivityCompat.requestPermissions(activity, new String[]{
                Manifest.permission.READ_SMS,
                Manifest.permission.RECEIVE_SMS
            }, 101);
        }
    }

    @JavascriptInterface
    public String getRecentSMS(int limit) {
        JSONArray messages = new JSONArray();
        if (!hasPermission()) {
            return messages.toString();
        }

        try {
            ContentResolver cr = activity.getContentResolver();
            Uri inboxUri = Uri.parse("content://sms/inbox");
            Cursor cursor = cr.query(
                inboxUri,
                new String[]{"_id", "address", "body", "date"},
                null,
                null,
                "date DESC LIMIT " + Math.max(1, Math.min(limit, 100))
            );

            if (cursor != null && cursor.moveToFirst()) {
                do {
                    JSONObject obj = new JSONObject();
                    obj.put("id", cursor.getString(0));
                    obj.put("address", cursor.getString(1));
                    obj.put("body", cursor.getString(2));
                    obj.put("date", cursor.getLong(3));
                    messages.put(obj);
                } while (cursor.moveToNext());
                cursor.close();
            }
        } catch (Exception e) {
            e.printStackTrace();
        }

        return messages.toString();
    }
}
