## Why

The extension left the terms box on a job site's Create Account page unticked,
for example Boeing's Workday privacy notice. The user decided that terms,
privacy and data-processing boxes are always ticked, with no setting.

## What Changes

- Every fill ticks those boxes, on Create Account and Sign In forms too.
- The Tick Terms Boxes switch is removed from the website and the apps. The
  API answers `tick_terms: true` whatever is stored.
- A box that states a fact about the applicant and an opt-in stay unticked, as
  does "keep me signed in". A box the person unticked stays unticked.

## Capabilities

### New Capabilities

### Modified Capabilities

- `extension-autofill`: terms boxes are always ticked.
- `auto-apply-settings`: the switch is removed.
- `android-app`, `ios-app`: the switch is removed.

## Impact

Extension, backend schema, website, Android and iOS. No migration.
