## MODIFIED Requirements

### Requirement: Application answers are edited on My Profile
My Profile SHALL show the Work Authorization, Application Answers and Voluntary Self-Identification cards, each an editable form that saves to the user's application answers. Application Info SHALL NOT show them.

#### Scenario: The user opens My Profile
- **WHEN** a signed-in user opens `/profile`
- **THEN** the Work Authorization, Application Answers and Voluntary Self-Identification cards show under Contact & Links
- **AND** the Self-Identification answers stay hidden until the user presses Show

#### Scenario: The user saves an answer
- **WHEN** the user changes Visa Sponsorship on My Profile and presses Save
- **THEN** the answer is saved and the Chrome extension fills the new answer

#### Scenario: The user opens Application Info
- **WHEN** the user opens Documents' Application Info tab
- **THEN** its menu lists Answer Bank and Files only
