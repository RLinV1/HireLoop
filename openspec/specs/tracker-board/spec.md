# tracker-board Specification

## Purpose

Show the applicant's tracked applications as a board with one column per stage,
and let them move an application between stages by dragging its card.

## Requirements

### Requirement: The Tracker has a Board View
The Tracker SHALL offer Board View beside List View and Card View, with one
column per stage from In Progress to Rejected. The search, filters and sort
SHALL apply to it, and List View SHALL stay the default.

#### Scenario: Switching to the board
- **WHEN** the applicant picks Board View
- **THEN** each application shows as a card in its stage's column

#### Scenario: A narrow screen
- **WHEN** the columns are wider than the screen
- **THEN** the board scrolls sideways inside itself and the page does not

### Requirement: A move that can't be saved goes back
When a move can't be saved, the board SHALL put the card back in its column
and SHALL say the stage was not changed.

#### Scenario: The connection drops
- **WHEN** the save does not reach the server
- **THEN** the card is back in its old column and a message says why

### Requirement: In Progress holds every job not applied to yet
The Tracker SHALL show a saved job, a form started with the extension and a
job in Auto Apply as In Progress, and SHALL have no Saved stage. Only a saved
or started job SHALL offer Remove.

#### Scenario: Saving a job
- **WHEN** the applicant saves a job on the Jobs page
- **THEN** the Tracker shows it in In Progress

#### Scenario: A job in Auto Apply
- **WHEN** the applicant queues a job for Auto Apply
- **THEN** the Tracker shows it in In Progress until it is applied to

#### Scenario: An old link to Saved
- **WHEN** the applicant opens `/applications?stage=saved`
- **THEN** the In Progress jobs show

### Requirement: Dragging a card moves it to another stage
Dropping a card on Applied, Interviewing, Offer or Rejected SHALL save that
stage. In Progress SHALL NOT take a drop. Every card SHALL also carry the
stage menu, for touch and keyboard.

#### Scenario: A drop on Interviewing
- **WHEN** the applicant drags an applied card to Interviewing
- **THEN** it moves there, the stage is saved and Undo is offered

#### Scenario: A drop on In Progress
- **WHEN** the applicant drags a card over In Progress
- **THEN** the column says it can't be dropped there and nothing changes

#### Scenario: A move with no way back
- **WHEN** the applicant drags an in progress card to another stage
- **THEN** the board asks first, and Cancel changes nothing

### Requirement: A job with no description is not called closed

The application page's Overview tab SHALL say the posting has closed only when the tracker knows it closed. A job that has no description and was never known closed SHALL say HireLoop doesn't have its description and link to the posting.

#### Scenario: Tracked job with no description

- **WHEN** the user opens the application of a job the extension tracked, whose posting is open
- **THEN** the Overview tab says HireLoop doesn't have the description, with a link to open the posting, and the header status is Open

#### Scenario: Closed posting

- **WHEN** the tracker marks the posting closed
- **THEN** the Overview tab says the posting has closed
