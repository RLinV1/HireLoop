## ADDED Requirements

### Requirement: A saved session this phone can't read starts at sign-in

The app SHALL leave its data out of cloud backups and phone-to-phone transfers. When the saved session can't be decrypted on this phone, the app SHALL clear it and open at sign-in, and signing in SHALL save a new session.

#### Scenario: A session copied from another phone

- **WHEN** the app's saved session holds keys this phone's Keystore can't open
- **THEN** the app opens at sign-in instead of crashing, and signing in keeps the user signed in from then on
