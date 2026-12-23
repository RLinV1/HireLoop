# 2026-12-23: Android, a session store the phone can't read

Branch `fix/android-unreadable-session-store`. Round 8 (security pass on storage and the web view).

## Found

- From Android 12, `allowBackup="false"` doesn't stop a phone-to-phone transfer. The transfer would copy `hireloop_session` (its Tink keysets are encrypted with a Keystore key that stays on the old phone), and `EncryptedSharedPreferences.create` throws on the new phone: a crash at every launch.
- The web view's settings, link handling, downloads and file saving were read again: no file or content access, no mixed content, other sites open outside the app, downloads carry cookies only for the website's own address, and file saving is limited to the website's origin and main frame. Nothing else found.

## What changed

- `res/xml/data_extraction_rules.xml`: every domain left out of cloud backups and device transfers.
- `EncryptedSessionStore.open`: on a store it can't open, clears the file and makes it again; if that fails too, deletes the Keystore master key and tries once more. The user signs in again.

## Tests

- Emulator: `SessionTest.aSessionStoreThisPhoneCantReadStartsAfreshAtSignIn` (keysets replaced with bytes this phone can't use, then launch, sign-in, and a saved session again).

## Left

- A transfer can't be run on the emulator, so the rules themselves are checked by reading only; a real phone move would show them.
