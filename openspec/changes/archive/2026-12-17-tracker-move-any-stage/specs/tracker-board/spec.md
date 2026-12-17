## REMOVED Requirements

### Requirement: Dragging a card moves it to another stage
**Reason**: In Progress now takes a drop and a move no longer asks first.
**Migration**: Replaced by "A card moves to any stage at once".

## ADDED Requirements

### Requirement: A card moves to any stage at once
Dropping a card on any other column, In Progress included, SHALL save that
stage at once, with no confirmation, and keep the job's applied date, sent
resume and events. Every card SHALL also carry the stage menu with every
stage, for touch and keyboard. Each move SHALL offer Undo.

#### Scenario: A drop on Interviewing
- **WHEN** the applicant drags an applied card to Interviewing
- **THEN** it moves there, the stage is saved and Undo is offered

#### Scenario: A drop back on In Progress
- **WHEN** the applicant drags an applied card to In Progress
- **THEN** it moves there at once, with no question, and Undo is offered

#### Scenario: The stage menu
- **WHEN** the applicant picks In Progress from an applied card's stage menu
- **THEN** the card moves to In Progress and keeps its sent resume
