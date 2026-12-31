## ADDED Requirements

### Requirement: A change in Settings is saved or discarded
A switch or a pick in the website's Settings SHALL change nothing on the server until the user presses Save Changes. While one is unsaved, Settings SHALL show Save Changes and Discard. Closing Settings with unsaved changes SHALL ask whether to save them, with Save Changes, Discard and a way to keep editing. An action that asks for its own confirmation, such as Auto Apply's permission or Google sign-in, MAY act at once.

#### Scenario: Discarding a switch
- **WHEN** the user turns on New Matches and presses Discard
- **THEN** the switch goes back and nothing was sent

#### Scenario: Closing with a change
- **WHEN** the user changes a switch and closes Settings
- **THEN** "Save Your Changes?" shows, and Settings closes only after Save Changes or Discard

#### Scenario: A save that fails
- **WHEN** the user presses Save Changes and the server refuses
- **THEN** Settings stays open, says why and keeps the change
