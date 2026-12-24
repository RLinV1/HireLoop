## MODIFIED Requirements

### Requirement: A card moves to any stage at once
Dropping a card on any other column, In Progress included, SHALL save that
stage at once, with no confirmation, and keep the job's applied date, sent
resume and events. On a touch screen every card SHALL also carry the stage menu
with every stage; elsewhere the application's own page carries it. Each move
SHALL offer Undo.

#### Scenario: A drop on Interviewing
- **WHEN** the applicant drags an applied card to Interviewing
- **THEN** it moves there, the stage is saved and Undo is offered

#### Scenario: A drop back on In Progress
- **WHEN** the applicant drags an applied card to In Progress
- **THEN** it moves there at once, with no question, and Undo is offered

#### Scenario: The stage menu
- **WHEN** the applicant, on a touch screen, picks In Progress from an applied card's stage menu
- **THEN** the card moves to In Progress and keeps its sent resume

#### Scenario: A computer with a mouse
- **WHEN** the board is open on a screen used with a mouse
- **THEN** its cards show no stage menu

## ADDED Requirements

### Requirement: The page scrolls with the pointer over the board
A vertical wheel or trackpad scroll over the board SHALL scroll the page.

#### Scenario: A column taller than the window
- **WHEN** the pointer is over a card and the applicant turns the mouse wheel
- **THEN** the page scrolls to the cards below
