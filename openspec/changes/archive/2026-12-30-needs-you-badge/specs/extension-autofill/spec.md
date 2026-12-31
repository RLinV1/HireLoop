## ADDED Requirements

### Requirement: The toolbar icon shows what still needs the person
After a fill outside Auto Apply, the toolbar icon SHALL show how many fields and written questions of that tab still need the person, and a check mark when none do. It SHALL follow their answers, and SHALL be cleared when the tab opens another page and at sign-out. Auto Apply's tabs SHALL keep their own marks.

#### Scenario: Two fields left
- **WHEN** a fill leaves two fields and the person answers one
- **THEN** the icon shows 2 and then 1

#### Scenario: The form is done
- **WHEN** nothing needs the person any more
- **THEN** the icon shows a check mark

#### Scenario: Another page
- **WHEN** the tab opens another page
- **THEN** the icon shows nothing
