## Why

From Android 12, `allowBackup="false"` doesn't stop a phone-to-phone
transfer. Moving to a new phone would copy the app's encrypted session file,
but not the Keystore key that opens it, and opening that file throws, so
the app would crash at every launch until its data was cleared. A damaged
file does the same.

## What Changes

- Backup rules (`dataExtractionRules`) leave everything of the app's out of
  cloud backups and phone-to-phone transfers: the session, the website's
  cookies, the settings.
- A session store the phone can't open is cleared and made again, so the
  app opens at sign-in instead of crashing.

## Capabilities

### Modified Capabilities

- `android-app`: a saved session the phone can't read starts the app at
  sign-in.

## Impact

- `android/` only (the manifest, a new `res/xml` file, `Storage.kt`, an
  emulator test, docs).
