## ADDED Requirements

### Requirement: Releases carry a signed app
Each HireLoop release SHALL attach an Android app that cannot be debugged, signed with HireLoop's own key and carrying the release's version, when the repository holds that key. Without the key the release SHALL still be made, and its run SHALL say that the app is missing.

#### Scenario: A release with the key
- **WHEN** a release is made and the signing key is set
- **THEN** `HireLoop-android.apk` is on the release and installs over the last one

#### Scenario: A release without the key
- **WHEN** no signing key is set
- **THEN** the release is made without the Android app and the run says why
