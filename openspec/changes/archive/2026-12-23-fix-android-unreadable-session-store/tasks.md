## 1. Session store

- [x] 1.1 `data_extraction_rules.xml` leaves everything out of cloud backups and device transfers
- [x] 1.2 `EncryptedSessionStore` clears and remakes a store it can't open, then the Keystore key if that is the one at fault

## 2. Tests and docs

- [x] 2.1 Emulator test: a store with keys this phone can't use opens at sign-in, and signing in saves the session again
- [x] 2.2 `android/CLAUDE.md`, session note
