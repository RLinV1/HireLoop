## ADDED Requirements

### Requirement: Rules the apps work out are checked with the same examples

The Android app's, the iPhone app's and the website's tests SHALL run the examples in `shared/parity-cases.json` for every rule each of them works out itself.

#### Scenario: One app falls behind

- **WHEN** an example changes and an app still gives the old answer
- **THEN** that app's tests fail
