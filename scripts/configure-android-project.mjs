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

  // Configure Firebase Messaging default notification channel, icon, and accent color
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

console.log('Prepared Capacitor Android assets cleanly.');
