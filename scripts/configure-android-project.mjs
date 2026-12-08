import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const androidDir = path.join(rootDir, 'android');

if (!fs.existsSync(androidDir)) {
  console.error('Error: android/ directory not found. Run "npx cap add android" first.');
  process.exit(1);
}

const rawVersionCode = String(process.env.ANDROID_VERSION_CODE || '1').trim();
const versionCode = /^\d+$/.test(rawVersionCode) && Number(rawVersionCode) > 0
  ? Number(rawVersionCode)
  : 1;

const rawVersionName = String(process.env.ANDROID_VERSION_NAME || '1.0.0').trim();
const versionName = /^[0-9A-Za-z._-]{1,32}$/.test(rawVersionName)
  ? rawVersionName
  : '1.0.0';

// 1. Patch AndroidManifest.xml with required permissions, HTTPS-only traffic, and Android 11+ <queries>
const manifestPath = path.join(
  androidDir,
  'app',
  'src',
  'main',
  'AndroidManifest.xml'
);

if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf-8');

  const requiredPermissions = [
    'android.permission.INTERNET',
    'android.permission.ACCESS_NETWORK_STATE',
    'android.permission.ACCESS_COARSE_LOCATION',
    'android.permission.ACCESS_FINE_LOCATION',
    'android.permission.POST_NOTIFICATIONS',
    'android.permission.VIBRATE',
    'android.permission.WAKE_LOCK',
    'android.permission.USE_BIOMETRIC',
    'android.permission.USE_FINGERPRINT',
  ];

  const missingPermTags = requiredPermissions
    .filter((perm) => !manifest.includes(perm))
    .map((perm) => `    <uses-permission android:name="${perm}" />`);

  if (missingPermTags.length > 0) {
    manifest = manifest.replace(
      '</manifest>',
      `${missingPermTags.join('\n')}\n</manifest>`
    );
  }

  // Enforce strict HTTPS traffic (no cleartext HTTP)
  if (!manifest.includes('android:usesCleartextTraffic')) {
    manifest = manifest.replace(
      '<application',
      '<application\n        android:usesCleartextTraffic="false"'
    );
  } else {
    manifest = manifest.replace(
      /android:usesCleartextTraffic="(?:true|false)"/,
      'android:usesCleartextTraffic="false"'
    );
  }

  // Allow Android 11+ external intents for WhatsApp (https://wa.me), Phone dialer (tel:), and Mail
  if (!manifest.includes('<queries>')) {
    const queriesBlock = `
    <queries>
        <intent>
            <action android:name="android.intent.action.VIEW" />
            <data android:scheme="https" />
        </intent>
        <intent>
            <action android:name="android.intent.action.DIAL" />
            <data android:scheme="tel" />
        </intent>
        <intent>
            <action android:name="android.intent.action.VIEW" />
            <data android:scheme="tel" />
        </intent>
        <package android:name="com.whatsapp" />
        <package android:name="com.whatsapp.w4b" />
    </queries>
`;
    manifest = manifest.replace('</manifest>', `${queriesBlock}</manifest>`);
  }

  // Ensure xmlns:tools is present on <manifest> so we can replace Capacitor's default MessagingService cleanly
  if (!manifest.includes('xmlns:tools=')) {
    manifest = manifest.replace(
      'xmlns:android="http://schemas.android.com/apk/res/android"',
      'xmlns:android="http://schemas.android.com/apk/res/android"\n    xmlns:tools="http://schemas.android.com/tools"'
    );
  }

  // Configure Firebase Messaging default notification channel, icon, accent color, and custom SbbFirebaseMessagingService
  if (!manifest.includes('com.google.firebase.messaging.default_notification_channel_id')) {
    const fcmMetaBlock = `
        <meta-data
            android:name="com.google.firebase.messaging.default_notification_channel_id"
            android:value="shree_bartan_alerts" />
        <meta-data
            android:name="com.google.firebase.messaging.default_notification_icon"
            android:resource="@drawable/ic_stat_sbb" />
        <meta-data
            android:name="com.google.firebase.messaging.default_notification_color"
            android:resource="@color/colorPrimary" />

        <service
            android:name="com.capacitorjs.plugins.pushnotifications.MessagingService"
            tools:node="remove" />

        <service
            android:name=".SbbFirebaseMessagingService"
            android:exported="false">
            <intent-filter android:priority="1000">
                <action android:name="com.google.firebase.MESSAGING_EVENT" />
            </intent-filter>
        </service>
    </application>`;
    manifest = manifest.replace('</application>', fcmMetaBlock);
  }

  fs.writeFileSync(manifestPath, manifest, 'utf-8');
  console.log('Updated AndroidManifest.xml');
}

// 2. Patch android/app/build.gradle with versionCode, versionName, and env-based release signingConfig
const appGradlePath = path.join(androidDir, 'app', 'build.gradle');
if (fs.existsSync(appGradlePath)) {
  let gradle = fs.readFileSync(appGradlePath, 'utf-8');

  gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);
  gradle = gradle.replace(
    /versionName\s+"[^"]*"/,
    `versionName "${versionName}"`
  );

  if (!gradle.includes('signingConfigs {')) {
    const signingBlock = `    signingConfigs {
        release {
            def ksFile = System.getenv("SBB_KEYSTORE_FILE")
            if (ksFile != null && !ksFile.trim().isEmpty()) {
                storeFile file(ksFile)
                storePassword System.getenv("SBB_KEYSTORE_PASSWORD")
                keyAlias System.getenv("SBB_KEY_ALIAS") ?: "shreebartan"
                keyPassword System.getenv("SBB_KEY_PASSWORD") ?: System.getenv("SBB_KEYSTORE_PASSWORD")
            }
        }
    }

    buildTypes {`;

    gradle = gradle.replace('    buildTypes {', signingBlock);
  }

  if (!gradle.includes('signingConfig signingConfigs.release')) {
    gradle = gradle.replace(
      /buildTypes\s*\{\s*release\s*\{/,
      `buildTypes {\n        release {\n            signingConfig signingConfigs.release`
    );
  }

  if (!gradle.includes('com.google.firebase:firebase-messaging:')) {
    gradle = gradle.replace(
      'dependencies {',
      `dependencies {\n    implementation "com.google.firebase:firebase-messaging:24.1.0"`
    );
  }

  if (!gradle.includes('androidx.biometric:biometric:')) {
    gradle = gradle.replace(
      'dependencies {',
      `dependencies {\n    implementation "androidx.biometric:biometric:1.1.0"`
    );
  }

  fs.writeFileSync(appGradlePath, gradle, 'utf-8');
  console.log(
    `Updated android/app/build.gradle (versionCode=${versionCode}, versionName=${versionName})`
  );
}

// 3. Set brand maroon colors for Android splash & system bars to prevent white launch flash
const valuesDir = path.join(androidDir, 'app', 'src', 'main', 'res', 'values');
const colorsPath = path.join(valuesDir, 'colors.xml');
const icBgPath = path.join(valuesDir, 'ic_launcher_background.xml');
fs.mkdirSync(valuesDir, {recursive: true});
const colorsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="colorPrimary">#6B1426</color>
    <color name="colorPrimaryDark">#550A1F</color>
    <color name="colorAccent">#D97706</color>
</resources>
`;
fs.writeFileSync(colorsPath, colorsXml, 'utf-8');
const icBgXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#550A1F</color>
</resources>
`;
fs.writeFileSync(icBgPath, icBgXml, 'utf-8');

const stylesPath = path.join(valuesDir, 'styles.xml');
const stylesXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme" parent="Theme.AppCompat.Light.DarkActionBar">
        <item name="colorPrimary">@color/colorPrimary</item>
        <item name="colorPrimaryDark">@color/colorPrimaryDark</item>
        <item name="colorAccent">@color/colorAccent</item>
    </style>

    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.Light.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:background">@null</item>
        <item name="android:windowBackground">@color/colorPrimary</item>
        <item name="android:statusBarColor">@color/colorPrimary</item>
        <item name="android:windowLightStatusBar">false</item>
    </style>

    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="android:background">@drawable/splash</item>
    </style>
</resources>
`;
fs.writeFileSync(stylesPath, stylesXml, 'utf-8');

// Monochrome white notification status-bar icon (Android 12-15 compliant)
const drawableDir = path.join(androidDir, 'app', 'src', 'main', 'res', 'drawable');
fs.mkdirSync(drawableDir, {recursive: true});
const notifIconXml = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M12,22c1.1,0 2,-0.9 2,-2h-4c0,1.1 0.9,2 2,2zM18,16v-5c0,-3.07 -1.63,-5.64 -4.5,-6.32V4c0,-0.83 -0.67,-1.5 -1.5,-1.5s-1.5,0.67 -1.5,1.5v0.68C7.64,5.36 6,7.92 6,11v5l-2,2v1h16v-1l-2,-2z" />
</vector>
`;
fs.writeFileSync(path.join(drawableDir, 'ic_stat_sbb.xml'), notifIconXml, 'utf-8');
console.log('Updated res/values/colors.xml, ic_launcher_background.xml, styles.xml, and drawable/ic_stat_sbb.xml');

// 4. Prepare source icon/splash PNGs in assets/ for @capacitor/assets generation
// Use single icon.png (avoid unpaired icon-foreground.png without icon-background.png)
const assetsDir = path.join(rootDir, 'assets');
fs.mkdirSync(assetsDir, {recursive: true});

const icon512 = path.join(rootDir, 'public', 'sbb-icon-512.png');

if (fs.existsSync(icon512)) {
  fs.copyFileSync(icon512, path.join(assetsDir, 'icon.png'));
  fs.copyFileSync(icon512, path.join(assetsDir, 'splash.png'));
  fs.copyFileSync(icon512, path.join(assetsDir, 'splash-dark.png'));
}

// 5. Post-assets safeguard: ensure adaptive icon XML never references a missing @mipmap/ic_launcher_background
const resDir = path.join(androidDir, 'app', 'src', 'main', 'res');
const hasMipmapBg = fs.existsSync(
  path.join(resDir, 'mipmap-mdpi', 'ic_launcher_background.png')
);
const anyDpiDir = path.join(resDir, 'mipmap-anydpi-v26');
if (!hasMipmapBg && fs.existsSync(anyDpiDir)) {
  for (const xmlName of ['ic_launcher.xml', 'ic_launcher_round.xml']) {
    const xmlPath = path.join(anyDpiDir, xmlName);
    if (fs.existsSync(xmlPath)) {
      const xml = fs.readFileSync(xmlPath, 'utf-8');
      if (xml.includes('@mipmap/ic_launcher_background')) {
        fs.writeFileSync(
          xmlPath,
          xml.replace(
            /@mipmap\/ic_launcher_background/g,
            '@color/ic_launcher_background'
          ),
          'utf-8'
        );
        console.log(`Fixed ${xmlName} background reference to @color/ic_launcher_background`);
      }
    }
  }
}

// 6. Generate native Android notification classes (BigPictureStyle image, total-close FCM receiver, topic subscription)
const javaPkgDir = path.join(
  androidDir,
  'app',
  'src',
  'main',
  'java',
  'com',
  'shreebartan',
  'ranjhi',
  'app'
);
fs.mkdirSync(javaPkgDir, {recursive: true});

const sbbNotificationHelperJava = String.raw`package com.shreebartan.ranjhi.app;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.Map;

public final class SbbNotificationHelper {

    public static final String CHANNEL_ID = "shree_bartan_alerts";
    private static final int MAX_IMAGE_BYTES = 4 * 1024 * 1024;
    private static final long DEDUPE_WINDOW_MS = 12_000L;
    private static final LinkedHashMap<String, Long> RECENT_NOTIFS = new LinkedHashMap<>();

    private SbbNotificationHelper() {}

    public static void ensureChannel(Context ctx) {
        if (ctx == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            return;
        }
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) {
            return;
        }
        NotificationChannel existing = nm.getNotificationChannel(CHANNEL_ID);
        if (existing != null) {
            return;
        }
        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID,
            "\u0936\u094d\u0930\u0940 \u092c\u0930\u094d\u0924\u0928 \u092d\u0902\u0921\u093e\u0930 \u0905\u0932\u0930\u094d\u091f",
            NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription(
            "\u0916\u093e\u0924\u093e \u092c\u0939\u0940 \u090f\u0902\u091f\u094d\u0930\u0940, \u092c\u0915\u093e\u092f\u093e \u0905\u0928\u0941\u0938\u094d\u092e\u093e\u0930\u0915 \u0914\u0930 \u0928\u090f \u092c\u0930\u094d\u0924\u0928 \u0911\u092b\u0930"
        );
        channel.enableVibration(true);
        channel.enableLights(true);
        channel.setLightColor(Color.parseColor("#6B1426"));
        channel.setLockscreenVisibility(NotificationCompat.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(channel);
    }

    public static boolean hasNotificationPermission(Context ctx) {
        if (ctx == null) {
            return false;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS)
                == PackageManager.PERMISSION_GRANTED;
        }
        return true;
    }

    private static synchronized boolean isRecentDuplicate(String dedupeKey) {
        long now = System.currentTimeMillis();
        Iterator<Map.Entry<String, Long>> it = RECENT_NOTIFS.entrySet().iterator();
        while (it.hasNext()) {
            Map.Entry<String, Long> entry = it.next();
            if (now - entry.getValue() > DEDUPE_WINDOW_MS) {
                it.remove();
            }
        }
        if (RECENT_NOTIFS.containsKey(dedupeKey)) {
            return true;
        }
        RECENT_NOTIFS.put(dedupeKey, now);
        return false;
    }

    public static String normalizeHttpsImageUrl(String rawUrl) {
        if (rawUrl == null) {
            return null;
        }
        String trimmed = rawUrl.trim();
        if (trimmed.isEmpty()) {
            return null;
        }
        if (trimmed.startsWith("http://res.cloudinary.com/")) {
            trimmed = "https://" + trimmed.substring("http://".length());
        }
        if (!trimmed.startsWith("https://")) {
            return null;
        }
        return trimmed;
    }

    public static Bitmap downloadBitmap(String rawUrl) {
        String safeUrl = normalizeHttpsImageUrl(rawUrl);
        if (safeUrl == null) {
            return null;
        }
        HttpURLConnection conn = null;
        try {
            URL url = new URL(safeUrl);
            conn = (HttpURLConnection) url.openConnection();
            conn.setInstanceFollowRedirects(true);
            conn.setConnectTimeout(5000);
            conn.setReadTimeout(7000);
            conn.setRequestMethod("GET");
            conn.setRequestProperty("Accept", "image/*");
            int code = conn.getResponseCode();
            if (code < 200 || code >= 300) {
                return null;
            }
            byte[] bytes;
            try (InputStream in = conn.getInputStream();
                 ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] buf = new byte[8192];
                int total = 0;
                int read;
                while ((read = in.read(buf)) != -1) {
                    total += read;
                    if (total > MAX_IMAGE_BYTES) {
                        return null;
                    }
                    out.write(buf, 0, read);
                }
                bytes = out.toByteArray();
            }
            if (bytes.length == 0) {
                return null;
            }

            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(bytes, 0, bytes.length, bounds);
            if (bounds.outWidth <= 0 || bounds.outHeight <= 0) {
                return null;
            }

            int sampleSize = 1;
            int maxDim = Math.max(bounds.outWidth, bounds.outHeight);
            while (maxDim / sampleSize > 1024) {
                sampleSize *= 2;
            }

            BitmapFactory.Options decodeOpts = new BitmapFactory.Options();
            decodeOpts.inSampleSize = sampleSize;
            return BitmapFactory.decodeByteArray(bytes, 0, bytes.length, decodeOpts);
        } catch (Exception ignored) {
            return null;
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    public static boolean showRichNotification(
        Context ctx,
        String title,
        String body,
        String imageUrl,
        String tag,
        Map<String, String> extras
    ) {
        if (ctx == null || !hasNotificationPermission(ctx)) {
            return false;
        }
        ensureChannel(ctx);

        String safeTitle = (title != null && !title.trim().isEmpty())
            ? title.trim()
            : "\u0936\u094d\u0930\u0940 \u092c\u0930\u094d\u0924\u0928 \u092d\u0902\u0921\u093e\u0930";
        String safeBody = (body != null && !body.trim().isEmpty())
            ? body.trim()
            : "\u0906\u092a\u0915\u0947 \u0916\u093e\u0924\u0947 \u092f\u093e \u0915\u0948\u091f\u0932\u0949\u0917 \u092e\u0947\u0902 \u0928\u092f\u093e \u0905\u092a\u0921\u0947\u091f \u0906\u092f\u093e \u0939\u0948\u0964";

        String prodId = extras != null ? extras.get("productId") : null;
        String dedupeKey = (prodId != null && !prodId.isEmpty() && !"0".equals(prodId))
            ? "prod:" + prodId
            : (safeTitle.toLowerCase() + "|" + safeBody.toLowerCase());
        if (isRecentDuplicate(dedupeKey)) {
            return true;
        }

        int notifId = computeStableNotificationId(tag, dedupeKey);
        String msgId = (tag != null && !tag.trim().isEmpty()) ? tag.trim() : ("sbb-" + notifId);

        Intent launchIntent = new Intent(ctx, MainActivity.class);
        launchIntent.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        launchIntent.putExtra("sbb_notif_tap", true);
        launchIntent.putExtra("sbb_msg_id", msgId);
        if (extras != null) {
            for (Map.Entry<String, String> entry : extras.entrySet()) {
                if (entry.getKey() != null && entry.getValue() != null) {
                    launchIntent.putExtra(entry.getKey(), entry.getValue());
                }
            }
        }
        String safeImage = normalizeHttpsImageUrl(imageUrl);
        if (safeImage != null) {
            launchIntent.putExtra("imageUrl", safeImage);
        }

        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pendingIntent = PendingIntent.getActivity(ctx, notifId, launchIntent, piFlags);

        Bitmap bitmap = downloadBitmap(safeImage);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_sbb)
            .setColor(Color.parseColor("#6B1426"))
            .setContentTitle(safeTitle)
            .setContentText(safeBody)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(pendingIntent);

        if (bitmap != null) {
            builder
                .setLargeIcon(bitmap)
                .setStyle(
                    new NotificationCompat.BigPictureStyle()
                        .bigPicture(bitmap)
                        .bigLargeIcon((Bitmap) null)
                        .setBigContentTitle(safeTitle)
                        .setSummaryText(safeBody)
                );
        } else {
            builder.setStyle(new NotificationCompat.BigTextStyle().bigText(safeBody));
        }

        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) {
            return false;
        }
        nm.notify(notifId, builder.build());
        return true;
    }

    private static int computeStableNotificationId(String tag, String fallback) {
        String key = (tag != null && !tag.trim().isEmpty()) ? tag.trim() : fallback;
        int hash = key != null ? key.hashCode() : (int) System.currentTimeMillis();
        int positive = Math.abs(hash == Integer.MIN_VALUE ? 1 : hash) % 1_900_000_000;
        return positive > 0 ? positive : 1;
    }
}
`;

const sbbFirebaseMessagingServiceJava = String.raw`package com.shreebartan.ranjhi.app;

import android.app.ActivityManager;
import android.content.Context;
import android.net.Uri;
import androidx.annotation.NonNull;
import com.capacitorjs.plugins.pushnotifications.PushNotificationsPlugin;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class SbbFirebaseMessagingService extends FirebaseMessagingService {

    @Override
    public void onNewToken(@NonNull String token) {
        super.onNewToken(token);
        PushNotificationsPlugin.onNewToken(token);
        try {
            FirebaseMessaging.getInstance().subscribeToTopic("all_customers");
        } catch (Exception ignored) {
            // Non-fatal if Firebase is not initialized
        }
    }

    @Override
    public void onMessageReceived(@NonNull RemoteMessage remoteMessage) {
        super.onMessageReceived(remoteMessage);

        if (isAppInForeground(getApplicationContext())) {
            PushNotificationsPlugin.sendRemoteMessage(remoteMessage);
            return;
        }

        Map<String, String> data = new HashMap<>();
        if (remoteMessage.getData() != null) {
            data.putAll(remoteMessage.getData());
        }

        RemoteMessage.Notification notif = remoteMessage.getNotification();
        String title = firstNonEmpty(
            notif != null ? notif.getTitle() : null,
            data.get("title"),
            data.get("productName"),
            data.get("storeName")
        );
        String body = firstNonEmpty(
            notif != null ? notif.getBody() : null,
            data.get("body"),
            data.get("message"),
            data.get("itemDescription")
        );

        Uri notifImgUri = notif != null ? notif.getImageUrl() : null;
        String imageUrl = firstNonEmpty(
            notifImgUri != null ? notifImgUri.toString() : null,
            data.get("imageUrl"),
            data.get("image_url"),
            data.get("image"),
            data.get("picture"),
            data.get("thumbnail")
        );

        String tag = firstNonEmpty(
            remoteMessage.getMessageId(),
            data.get("id"),
            data.get("notificationId"),
            data.get("tag")
        );

        SbbNotificationHelper.showRichNotification(
            getApplicationContext(),
            title,
            body,
            imageUrl,
            tag,
            data
        );
    }

    private static String firstNonEmpty(String... values) {
        if (values == null) {
            return null;
        }
        for (String v : values) {
            if (v != null && !v.trim().isEmpty()) {
                return v.trim();
            }
        }
        return null;
    }

    private static boolean isAppInForeground(Context ctx) {
        try {
            ActivityManager am = (ActivityManager) ctx.getSystemService(Context.ACTIVITY_SERVICE);
            if (am == null) {
                return false;
            }
            List<ActivityManager.RunningAppProcessInfo> procs = am.getRunningAppProcesses();
            if (procs == null) {
                return false;
            }
            String pkg = ctx.getPackageName();
            for (ActivityManager.RunningAppProcessInfo proc : procs) {
                if (
                    proc.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND &&
                    pkg.equals(proc.processName)
                ) {
                    return true;
                }
            }
        } catch (Exception ignored) {
            return false;
        }
        return false;
    }
}
`;

const sbbPushHelperPluginJava = String.raw`package com.shreebartan.ranjhi.app;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.firebase.messaging.FirebaseMessaging;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;

@CapacitorPlugin(name = "SbbPushHelper")
public class SbbPushHelperPlugin extends Plugin {

    private static final Pattern TOPIC_PATTERN = Pattern.compile("^[a-zA-Z0-9-_.~%]{1,120}$");
    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();
    private JSObject initialActionPayload = null;

    @Override
    public void load() {
        super.load();
        SbbNotificationHelper.ensureChannel(getContext());
        captureLaunchIntent(getActivity() != null ? getActivity().getIntent() : null, false);
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        captureLaunchIntent(intent, true);
    }

    private void captureLaunchIntent(Intent intent, boolean isWarmNewIntent) {
        if (intent == null) {
            return;
        }
        Bundle extras = intent.getExtras();
        if (extras == null) {
            return;
        }
        boolean isSbbTap = extras.getBoolean("sbb_notif_tap", false);
        boolean isFcmColdTap = !isWarmNewIntent && extras.containsKey("google.message_id");
        if (!isSbbTap && !isFcmColdTap) {
            return;
        }
        JSObject fcmData = new JSObject();
        String targetUrl = "";
        for (String key : extras.keySet()) {
            if ("sbb_notif_tap".equals(key)) {
                continue;
            }
            Object val = extras.get(key);
            if (val != null) {
                String strVal = String.valueOf(val);
                if ("url".equals(key)) {
                    targetUrl = strVal;
                }
                fcmData.put(key, strVal);
            }
        }
        JSObject payload = new JSObject();
        payload.put("hasAction", true);
        payload.put("url", targetUrl.isEmpty() ? "/#ledger" : targetUrl);
        payload.put("fcmData", fcmData);
        if (isSbbTap) {
            intent.removeExtra("sbb_notif_tap");
        }
        if (isWarmNewIntent) {
            notifyListeners("sbbNotificationTapped", payload, true);
        } else {
            initialActionPayload = payload;
        }
    }

    @PluginMethod
    public void getInitialNotificationAction(PluginCall call) {
        if (initialActionPayload != null) {
            JSObject out = initialActionPayload;
            initialActionPayload = null;
            call.resolve(out);
            return;
        }
        JSObject empty = new JSObject();
        empty.put("hasAction", false);
        call.resolve(empty);
    }

    @PluginMethod
    public void showRichNotification(PluginCall call) {
        final String title = call.getString("title", "");
        final String body = call.getString("body", "");
        final String imageUrl = call.getString("imageUrl", null);
        final String tag = call.getString("tag", null);
        final String url = call.getString("url", "/#ledger");
        final JSObject fcmObj = call.getObject("fcmData");

        final Map<String, String> extras = new HashMap<>();
        if (url != null && !url.isEmpty()) {
            extras.put("url", url);
        }
        if (fcmObj != null) {
            Iterator<String> keys = fcmObj.keys();
            while (keys.hasNext()) {
                String key = keys.next();
                String val = fcmObj.getString(key);
                if (val != null && !val.isEmpty()) {
                    extras.put(key, val);
                }
            }
        }

        EXECUTOR.execute(() -> {
            boolean shown = SbbNotificationHelper.showRichNotification(
                getContext(),
                title,
                body,
                imageUrl,
                tag,
                extras
            );
            JSObject res = new JSObject();
            res.put("shown", shown);
            call.resolve(res);
        });
    }

    @PluginMethod
    public void subscribeTopic(PluginCall call) {
        String topic = call.getString("topic", "");
        if (topic == null || !TOPIC_PATTERN.matcher(topic).matches()) {
            JSObject res = new JSObject();
            res.put("ok", false);
            call.resolve(res);
            return;
        }
        try {
            FirebaseMessaging
                .getInstance()
                .subscribeToTopic(topic)
                .addOnCompleteListener(task -> {
                    JSObject res = new JSObject();
                    res.put("ok", task.isSuccessful());
                    call.resolve(res);
                });
        } catch (Exception ignored) {
            JSObject res = new JSObject();
            res.put("ok", false);
            call.resolve(res);
        }
    }

    @PluginMethod
    public void unsubscribeTopic(PluginCall call) {
        String topic = call.getString("topic", "");
        if (topic == null || !TOPIC_PATTERN.matcher(topic).matches()) {
            JSObject res = new JSObject();
            res.put("ok", false);
            call.resolve(res);
            return;
        }
        try {
            FirebaseMessaging
                .getInstance()
                .unsubscribeFromTopic(topic)
                .addOnCompleteListener(task -> {
                    JSObject res = new JSObject();
                    res.put("ok", task.isSuccessful());
                    call.resolve(res);
                });
        } catch (Exception ignored) {
            JSObject res = new JSObject();
            res.put("ok", false);
            call.resolve(res);
        }
    }
}
`;

const sbbBiometricPluginJava = String.raw`package com.shreebartan.ranjhi.app;

import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.FragmentActivity;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.concurrent.Executor;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(name = "SbbBiometric")
public class SbbBiometricPlugin extends Plugin {

    private static final int AUTHENTICATORS =
        BiometricManager.Authenticators.BIOMETRIC_WEAK |
        BiometricManager.Authenticators.DEVICE_CREDENTIAL;

    @PluginMethod
    public void isAvailable(PluginCall call) {
        try {
            BiometricManager bm = BiometricManager.from(getContext());
            int bioStatus = bm.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK);
            int combinedStatus = bm.canAuthenticate(AUTHENTICATORS);
            boolean hasBiometric = bioStatus == BiometricManager.BIOMETRIC_SUCCESS;
            boolean available = hasBiometric || combinedStatus == BiometricManager.BIOMETRIC_SUCCESS;

            JSObject res = new JSObject();
            res.put("available", available);
            res.put("hasBiometric", hasBiometric);
            res.put("statusCode", combinedStatus);
            call.resolve(res);
        } catch (Exception ignored) {
            JSObject res = new JSObject();
            res.put("available", false);
            res.put("hasBiometric", false);
            res.put("statusCode", -1);
            call.resolve(res);
        }
    }

    @PluginMethod
    public void authenticate(PluginCall call) {
        if (!(getActivity() instanceof FragmentActivity)) {
            JSObject res = new JSObject();
            res.put("verified", false);
            res.put("unsupported", true);
            call.resolve(res);
            return;
        }

        final FragmentActivity activity = (FragmentActivity) getActivity();
        final String title = call.getString(
            "title",
            "\u0936\u094d\u0930\u0940 \u092c\u0930\u094d\u0924\u0928 \u092d\u0902\u0921\u093e\u0930"
        );
        final String subtitle = call.getString(
            "subtitle",
            "\u0906\u0917\u0947 \u092c\u0922\u093c\u0928\u0947 \u0915\u0947 \u0932\u093f\u090f \u092b\u093c\u093f\u0902\u0917\u0930\u092a\u094d\u0930\u093f\u0902\u091f \u0932\u0917\u093e\u090f\u0902"
        );
        final String description = call.getString("description", "");

        activity.runOnUiThread(() -> {
            final AtomicBoolean resolved = new AtomicBoolean(false);
            try {
                BiometricManager bm = BiometricManager.from(activity);
                int status = bm.canAuthenticate(AUTHENTICATORS);
                if (status != BiometricManager.BIOMETRIC_SUCCESS) {
                    if (resolved.compareAndSet(false, true)) {
                        JSObject res = new JSObject();
                        res.put("verified", false);
                        res.put("unsupported", true);
                        res.put("errorCode", status);
                        call.resolve(res);
                    }
                    return;
                }

                Executor executor = ContextCompat.getMainExecutor(activity);
                BiometricPrompt prompt = new BiometricPrompt(
                    activity,
                    executor,
                    new BiometricPrompt.AuthenticationCallback() {
                        @Override
                        public void onAuthenticationSucceeded(
                            @NonNull BiometricPrompt.AuthenticationResult result
                        ) {
                            super.onAuthenticationSucceeded(result);
                            if (resolved.compareAndSet(false, true)) {
                                JSObject res = new JSObject();
                                res.put("verified", true);
                                call.resolve(res);
                            }
                        }

                        @Override
                        public void onAuthenticationError(
                            int errorCode,
                            @NonNull CharSequence errString
                        ) {
                            super.onAuthenticationError(errorCode, errString);
                            if (resolved.compareAndSet(false, true)) {
                                boolean cancelled =
                                    errorCode == BiometricPrompt.ERROR_USER_CANCELED ||
                                    errorCode == BiometricPrompt.ERROR_NEGATIVE_BUTTON ||
                                    errorCode == BiometricPrompt.ERROR_CANCELED;
                                JSObject res = new JSObject();
                                res.put("verified", false);
                                res.put("cancelled", cancelled);
                                res.put("errorCode", errorCode);
                                res.put("errorMessage", errString != null ? errString.toString() : "");
                                call.resolve(res);
                            }
                        }

                        @Override
                        public void onAuthenticationFailed() {
                            super.onAuthenticationFailed();
                            // Keep prompt active so customer can retry finger placement
                        }
                    }
                );

                BiometricPrompt.PromptInfo.Builder builder = new BiometricPrompt.PromptInfo.Builder()
                    .setTitle(title != null && !title.trim().isEmpty() ? title.trim() : "\u0936\u094d\u0930\u0940 \u092c\u0930\u094d\u0924\u0928 \u092d\u0902\u0921\u093e\u0930")
                    .setAllowedAuthenticators(AUTHENTICATORS)
                    .setConfirmationRequired(false);

                if (subtitle != null && !subtitle.trim().isEmpty()) {
                    builder.setSubtitle(subtitle.trim());
                }
                if (description != null && !description.trim().isEmpty()) {
                    builder.setDescription(description.trim());
                }

                prompt.authenticate(builder.build());
            } catch (Exception ex) {
                if (resolved.compareAndSet(false, true)) {
                    JSObject res = new JSObject();
                    res.put("verified", false);
                    res.put("errorMessage", ex.getMessage() != null ? ex.getMessage() : "");
                    call.resolve(res);
                }
            }
        });
    }
}
`;

const mainActivityJava = String.raw`package com.shreebartan.ranjhi.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SbbPushHelperPlugin.class);
        registerPlugin(SbbBiometricPlugin.class);
        SbbNotificationHelper.ensureChannel(this);
        super.onCreate(savedInstanceState);
    }
}
`;

fs.writeFileSync(
  path.join(javaPkgDir, 'SbbNotificationHelper.java'),
  sbbNotificationHelperJava,
  'utf-8'
);
fs.writeFileSync(
  path.join(javaPkgDir, 'SbbFirebaseMessagingService.java'),
  sbbFirebaseMessagingServiceJava,
  'utf-8'
);
fs.writeFileSync(
  path.join(javaPkgDir, 'SbbPushHelperPlugin.java'),
  sbbPushHelperPluginJava,
  'utf-8'
);
fs.writeFileSync(
  path.join(javaPkgDir, 'SbbBiometricPlugin.java'),
  sbbBiometricPluginJava,
  'utf-8'
);
fs.writeFileSync(
  path.join(javaPkgDir, 'MainActivity.java'),
  mainActivityJava,
  'utf-8'
);
console.log('Generated native Android push, BigPicture, and Biometric Java classes cleanly.');

console.log('Prepared Capacitor Android assets cleanly.');
