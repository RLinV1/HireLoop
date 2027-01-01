## ADDED Requirements

### Requirement: CI builds a release app that cannot be debugged
Every Android CI run SHALL build the release app and SHALL fail when Android could debug it. On `main`, when the repository holds the signing key, the run SHALL sign it with that key and keep it as the run's artifact. A pull request SHALL never receive the key, and without it the run SHALL pass with the release build unsigned and say why.

#### Scenario: A pull request
- **WHEN** a pull request changes `android/`
- **THEN** the release build is made unsigned, checked, and the run says only `main` gets the key

#### Scenario: A push to main with the key
- **WHEN** a change to `android/` reaches `main` and the signing key is set
- **THEN** the run keeps `hireloop-android-release`, a signed app that cannot be debugged

#### Scenario: A push to main without the key
- **WHEN** no signing key is set
- **THEN** the run passes, keeps only the debug APK and says the key is missing
