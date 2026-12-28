## ADDED Requirements

### Requirement: The extension can be downloaded from the setup page
With no Chrome Web Store address set, the extension setup page SHALL explain how to load the extension in Developer mode and SHALL link to the zip of the newest known HireLoop release on GitHub. With a store address set it SHALL link there instead.

#### Scenario: No store address
- **WHEN** a visitor presses Add to Chrome
- **THEN** the setup page opens with the Developer mode steps and Download From GitHub at the bottom

### Requirement: The extension is called connected only when it answers
Home SHALL ask the extension before it says that it is connected, and SHALL offer the setup page when it does not answer.

#### Scenario: The extension is not in this browser
- **WHEN** a seeker who finished onboarding opens the link to onboarding's Extension step
- **THEN** Home says HireLoop can't see the extension and offers Set It Up
