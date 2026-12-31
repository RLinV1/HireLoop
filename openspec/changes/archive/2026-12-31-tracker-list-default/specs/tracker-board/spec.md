## MODIFIED Requirements

### Requirement: The Tracker has a Board View
The Tracker SHALL open on List View and offer Board View and Card View beside
it. Board View SHALL have one column per stage from In Progress to Rejected.
The search, filters and sort SHALL apply to it. A card SHALL show the job's
title in at most two lines and SHALL keep the whole title as its link's name
and tooltip. A long title that ends in parentheses SHALL show that ending on
its own second line.

#### Scenario: Opening the Tracker
- **WHEN** the applicant opens the Tracker from the sidebar
- **THEN** the applications show in List View

#### Scenario: Switching to the board
- **WHEN** the applicant picks Board View or opens `/applications?view=board`
- **THEN** each application shows as a card in its stage's column

#### Scenario: Two jobs with nearly the same title
- **WHEN** two jobs at one company differ only in the parentheses that end a long title
- **THEN** each card shows the start of its title on one line and the start of its own ending on the next

#### Scenario: A narrow screen
- **WHEN** the columns are wider than the screen
- **THEN** the board scrolls sideways inside itself and the page does not
