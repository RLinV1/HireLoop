# 2027-01-01: The signed Android build in CI

Issue 594, after #672 (which signs the app for each release).

- The Android app workflow now checks every release build with `android/scripts/check-release-apk.sh`: Android can't debug it, it still holds `app-contract.json`, and a signed one is not signed with Android's debug key. The debug APK is checked too, to prove the check sees the flag. The Release workflow runs the same script.
- On `main` (push or Run workflow), once `ANDROID_KEYSTORE_BASE64` is set, the workflow signs the release build and keeps it as the **hireloop-android-release** artifact. Pull requests and other branches never get the key or its passwords, since their code runs with them; they build the release unsigned and the run says so. Without the key, `main` passes with a notice.
- The key's alias and key password can come from the optional `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD` secrets; without them the alias is `hireloop` and the key password is the keystore's, as before.
- No new Action. The key is written to the runner's temp folder with mode 600 and removed after the build, even when it fails.
- Keep rules: unchanged. The app has no `addJavascriptInterface` (the website's file saving uses a web message listener), class names are kept (`-dontobfuscate`), and kotlinx.serialization ships its own R8 rules.

Left: Raymond makes the key and adds the secrets (`docs/releases.md`, "The Android app"), runs the Android app workflow on `main`, and tries the signed app on a phone. The emulator tests still run the debug build, so only a phone shows a shrinking bug at run time. The issue stays open until then.
