## ADDED Requirements

### Requirement: "Did You Apply?" closes once the submit is seen
While "Did You Apply?" is open and the page is visible, the web app SHALL check whether the job is marked applied, and SHALL close the popup and say so when it is. The user SHALL still be able to answer it by hand.

#### Scenario: The extension reports the submit
- **WHEN** the popup is open and the extension marks the job applied
- **THEN** the popup closes without a press and the job shows as applied

#### Scenario: Nothing was submitted
- **WHEN** the popup is open and the job is not marked applied
- **THEN** the popup stays open
