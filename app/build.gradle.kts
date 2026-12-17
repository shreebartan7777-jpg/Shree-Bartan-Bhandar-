import java.util.Base64

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
}

if (file("google-services.json").exists()) {
    apply(plugin = "com.google.gms.google-services")
}

val releaseKeystorePassword = System.getenv("KEYSTORE_PASSWORD")?.takeIf { it.isNotBlank() }
val releaseKeyAlias = System.getenv("KEY_ALIAS")?.takeIf { it.isNotBlank() } ?: "shreebartan"
val releaseKeyPassword = System.getenv("KEY_PASSWORD")?.takeIf { it.isNotBlank() } ?: releaseKeystorePassword
val releaseKeystoreFile: File? = run {
    val base64 = System.getenv("KEYSTORE_BASE64")?.trim()?.takeIf { it.isNotEmpty() }
    val explicitPath = System.getenv("KEYSTORE_FILE")?.trim()?.takeIf { it.isNotEmpty() }
    when {
        explicitPath != null && file(explicitPath).exists() -> file(explicitPath)
        base64 != null -> {
            val out = layout.buildDirectory.file("signing/release-upload.jks").get().asFile
            out.parentFile?.mkdirs()
            val cleaned = base64.replace("\\s+".toRegex(), "")
            runCatching { out.writeBytes(Base64.getDecoder().decode(cleaned)) }.getOrNull()?.let { out }
        }
        file("${rootDir}/release.keystore").exists() -> file("${rootDir}/release.keystore")
        else -> null
    }
}
val hasReleaseKeystore = releaseKeystoreFile != null && releaseKeystorePassword != null

android {
    namespace = "com.shreebartan.ranjhi.app"
    compileSdk = 36

    defaultConfig {
        val resolvedVersionCode = System.getenv("APP_VERSION_CODE")?.trim()?.toIntOrNull()?.takeIf { it > 0 } ?: 51
        val resolvedVersionName = System.getenv("APP_VERSION_NAME")?.trim()?.takeIf { it.isNotBlank() } ?: "2.0.1"

        applicationId = "com.shreebartan.ranjhi.app"
        minSdk = 24
        targetSdk = 36
        versionCode = resolvedVersionCode
        versionName = resolvedVersionName

        buildConfigField("String", "API_BASE_URL", "\"https://shreebartanranjhi.cloud.run\"")
        buildConfigField("String", "APP_VERSION_DISPLAY", "\"$resolvedVersionName\"")
    }

    signingConfigs {
        create("debugConfig") {
            storeFile = file("${rootDir}/debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
        if (hasReleaseKeystore) {
            create("release") {
                storeFile = releaseKeystoreFile
                storePassword = releaseKeystorePassword
                keyAlias = releaseKeyAlias
                keyPassword = releaseKeyPassword
            }
        }
    }

    buildTypes {
        debug {
            signingConfig = signingConfigs.getByName("debugConfig")
        }
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            signingConfig = if (hasReleaseKeystore) {
                signingConfigs.getByName("release")
            } else {
                signingConfigs.getByName("debugConfig")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.activity.compose)
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.ui)
    implementation(libs.androidx.ui.graphics)
    implementation(libs.androidx.ui.tooling.preview)
    implementation(libs.androidx.material3)
    implementation(libs.androidx.material.icons.extended)
    implementation(libs.androidx.navigation.compose)
    implementation(libs.androidx.biometric)
    implementation(libs.androidx.datastore.preferences)
    implementation(libs.coil.compose)
    implementation(libs.coil.gif)
    implementation(libs.okhttp)
    implementation(libs.kotlinx.serialization.json)
    implementation(platform(libs.firebase.bom))
    implementation(libs.firebase.messaging)
    implementation(libs.firebase.firestore)
}
