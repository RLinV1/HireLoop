## ADDED Requirements

### Requirement: The Android website tabs survive a crashed page renderer

When the Documents or Profile tab's web page renderer crashes or Android ends it to free memory, the app SHALL stay open, drop that tab's view and open the tab's page again in a new view.

#### Scenario: Android reclaims the renderer

- **WHEN** the renderer of the Documents tab's web view is gone
- **THEN** the app stays open and the Documents tab shows its page again

### Requirement: Being sent to Android sign-in clears the saved session

Whenever the app goes back to sign-in (Sign out, a 401 from `/auth/me`, an account that isn't an applicant's), it SHALL clear the saved session's tokens, so the next launch opens at sign-in.

#### Scenario: A 401 from the account read after a refresh that worked

- **WHEN** the app's refresh succeeds but `/auth/me` still answers 401
- **THEN** the app shows sign-in, and closing and opening it again shows sign-in, not the old account
