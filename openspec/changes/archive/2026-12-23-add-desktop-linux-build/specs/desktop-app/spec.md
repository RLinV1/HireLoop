## ADDED Requirements

### Requirement: The desktop app ships for Linux

The desktop app SHALL be packaged for Linux on x64 as an AppImage and a .deb, with the same screens and rules as on macOS and Windows. On Linux it SHALL keep the session encrypted with the desktop's keyring (a Secret Service such as GNOME Keyring, or KWallet) and SHALL keep it in memory only when no keyring is available. Open at Login SHALL use the desktop's autostart folder.

#### Scenario: Installed from the .deb with a keyring

- **WHEN** the applicant installs the .deb on a desktop with GNOME Keyring and starts HireLoop
- **THEN** the app starts with Chromium's sandbox on and keeps the session in the keyring

#### Scenario: No keyring

- **WHEN** the Linux desktop offers no keyring
- **THEN** the session lasts until the app quits, and the sign-in screen says so

#### Scenario: Open at Login on Linux

- **WHEN** the applicant turns on Open at Login in the tray menu of the installed app
- **THEN** an autostart entry that starts HireLoop is written to the desktop's autostart folder, and turning it off removes it
