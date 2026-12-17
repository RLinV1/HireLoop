## ADDED Requirements

### Requirement: The extension page opened as a tab starts on Settings

The extension's panel page SHALL open on Settings when it is its own browser tab and the active tab of its window, because no job page is beside it to fill. In Chrome's side panel it SHALL open on the review view. The Settings button SHALL switch between the two in both places, and a signed-out user SHALL still see the connect or sign-in form first.

#### Scenario: Opened as a tab
- **WHEN** the user opens the extension's panel page in a browser tab, it is the active tab, and the user is signed in
- **THEN** it shows Settings, with a "Back to review" button

#### Scenario: Opened as the side panel
- **WHEN** the panel opens in Chrome's side panel next to a page
- **THEN** it shows the review view with the Fill button, as before
