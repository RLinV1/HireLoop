// HireLoop for Android: a companion to the web app and the Chrome extension.
// `core` is plain Kotlin (the API client, the swipe deck, the statistics) and
// builds anywhere with a JDK. `app` is the Android app and needs the Android
// SDK. `-Phireloop.coreOnly=true` leaves `app` out, so `core`'s tests run on a
// machine without the SDK (android/CLAUDE.md).
pluginManagement {
    repositories {
        google {
            // Only Google's own groups: everything else comes from Maven Central.
            content {
                includeGroupByRegex("androidx\\..*")
                includeGroupByRegex("com\\.android.*")
                includeGroupByRegex("com\\.google\\..*")
            }
        }
        mavenCentral()
        gradlePluginPortal()
    }
    plugins {
        id("com.android.application") version "8.10.1"
        id("org.jetbrains.kotlin.jvm") version "2.1.21"
        id("org.jetbrains.kotlin.android") version "2.1.21"
        id("org.jetbrains.kotlin.plugin.compose") version "2.1.21"
        id("org.jetbrains.kotlin.plugin.serialization") version "2.1.21"
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google {
            // Only Google's own groups: everything else comes from Maven Central.
            content {
                includeGroupByRegex("androidx\\..*")
                includeGroupByRegex("com\\.android.*")
                includeGroupByRegex("com\\.google\\..*")
            }
        }
        mavenCentral()
    }
}

rootProject.name = "hireloop-android"
include(":core")
if (providers.gradleProperty("hireloop.coreOnly").orNull != "true") {
    include(":app")
}
