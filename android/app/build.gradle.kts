plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

val appVersion = Regex("\"(\\d+)\\.(\\d+)\\.(\\d+)\"")
    .find(rootProject.file("../.release-please-manifest.json").readText())!!
    .destructured.toList().map(String::toInt)
// The release key (docs/releases.md, "The Android app"). CI sets these only on
// main and in the Release workflow; with no keystore the release build is unsigned.
fun signingEnv(name: String): String? = System.getenv(name)?.takeIf { it.isNotEmpty() }
val keystore: String? = signingEnv("HIRELOOP_KEYSTORE")

android {
    namespace = "io.github.rlinv1.hireloop.android"
    compileSdk = 35

    defaultConfig {
        applicationId = "io.github.rlinv1.hireloop"
        minSdk = 26
        targetSdk = 35
        versionCode = appVersion[0] * 1_000_000 + appVersion[1] * 1_000 + appVersion[2]
        versionName = appVersion.joinToString(".")
        // The emulator tests (android/CLAUDE.md, "Emulator tests"). They read the
        // test server's address and throwaway accounts from runner arguments.
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    testOptions {
        animationsDisabled = true
    }

    signingConfigs {
        if (keystore != null) create("release") {
            storeFile = file(keystore)
            storePassword = signingEnv("HIRELOOP_KEYSTORE_PASSWORD")
            keyAlias = signingEnv("HIRELOOP_KEY_ALIAS") ?: "hireloop"
            keyPassword = signingEnv("HIRELOOP_KEY_PASSWORD") ?: signingEnv("HIRELOOP_KEYSTORE_PASSWORD")
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        compose = true
    }

    packaging {
        resources.excludes += setOf("META-INF/AL2.0", "META-INF/LGPL2.1", "META-INF/*.kotlin_module")
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
    }
}

dependencies {
    implementation(project(":core"))

    val composeBom = platform("androidx.compose:compose-bom:2025.05.01")
    implementation(composeBom)
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-core")
    implementation("androidx.activity:activity-compose:1.10.1")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.9.0")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.9.0")
    // The session's tokens are kept encrypted with a key in the Android Keystore.
    implementation("androidx.security:security-crypto:1.0.0")
    // The HireLoop tab's in-app view: saving files the website makes, on its own origin only.
    implementation("androidx.webkit:webkit:1.13.0")
    debugImplementation("androidx.compose.ui:ui-tooling")
    // The emulator tests: Compose's test rule, and Espresso Web for the HireLoop tab's page.
    debugImplementation("androidx.compose.ui:ui-test-manifest")
    androidTestImplementation(composeBom)
    androidTestImplementation("androidx.compose.ui:ui-test-junit4")
    androidTestImplementation("androidx.test:runner:1.6.2")
    androidTestImplementation("androidx.test:rules:1.6.1")
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
    androidTestImplementation("androidx.test.espresso:espresso-core:3.6.1")
    androidTestImplementation("androidx.test.espresso:espresso-web:3.6.1")
    implementation("androidx.compose.ui:ui-tooling-preview")
}
