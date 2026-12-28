## ADDED Requirements

### Requirement: The extension can be downloaded from the setup page
With no Chrome Web Store address set, the extension setup page SHALL explain how to load the extension in Developer mode and SHALL link to the zip of the newest known HireLoop release on GitHub. With a store address set it SHALL link there instead.

#### Scenario: No store address
- **WHEN** a visitor presses Add to Chrome
- **THEN** the setup page opens with the Developer mode steps and Download From GitHub at the bottom

### Requirement: Home makes no claim about the extension
Home SHALL NOT show a message that the extension is installed. The extension setup page SHALL say the extension is connected only when the extension itself answers.

#### Scenario: A finished seeker opens the Extension step
- **WHEN** a seeker who finished onboarding opens the link to onboarding's Extension step
- **THEN** Home opens with no message about the extension
