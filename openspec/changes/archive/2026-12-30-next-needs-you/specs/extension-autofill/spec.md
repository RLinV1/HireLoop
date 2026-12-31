## ADDED Requirements

### Requirement: Next goes to the next field that needs the person
After a fill, a Next button under Needs you and the shortcut Alt+Shift+N SHALL scroll to the next field that still needs an answer and put the cursor in it, in page order, starting again at the top after the last one. They SHALL NOT fill, tick or press anything.

#### Scenario: Two fields left
- **WHEN** two fields need the person and they press Next three times
- **THEN** the cursor goes to the first, the second and the first again

#### Scenario: A field answered since
- **WHEN** the person answers a field and presses Next
- **THEN** the cursor goes to the open field after it

#### Scenario: Nothing left
- **WHEN** no field needs the person
- **THEN** there is no Next button and the shortcut does nothing
