## ADDED Requirements

### Requirement: Auto Apply takes no Workday jobs yet
Auto Apply SHALL NOT offer, match, queue or open a job whose form is on Workday. A request to queue one SHALL be refused with the reason. The extension SHALL still fill a Workday form the person opens.

#### Scenario: A Workday job on the Jobs page
- **WHEN** the user looks at a Workday job
- **THEN** it has no Auto Apply button

#### Scenario: An app queues a Workday job
- **WHEN** a request asks to queue a Workday job
- **THEN** it is refused, saying Auto Apply doesn't take Workday jobs yet

#### Scenario: A Workday job queued before
- **WHEN** Up Next holds a Workday job queued earlier
- **THEN** its row says Apply Yourself and the extension never opens it

#### Scenario: The person fills the form
- **WHEN** the person opens a Workday form and presses Fill
- **THEN** the extension fills it as before
