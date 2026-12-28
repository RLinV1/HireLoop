## ADDED Requirements

### Requirement: A leftover panel logs no errors

After the extension is reloaded or updated, a press in a panel its old copy left on a page SHALL do nothing but say to reload the page, and SHALL log no error. A page Chrome keeps for the Back button SHALL log no error either.

#### Scenario: A press before the old panel leaves

- **WHEN** the extension is reloaded and the person presses a setting in the old panel
- **THEN** it says "HireLoop was updated. Reload this page to use it again." and no error is logged
