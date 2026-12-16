# tracker-board Specification

## Purpose

Show the applicant's tracked applications as a board with one column per stage,
and let them move an application between stages by dragging its card.

## Requirements

### Requirement: The Tracker has a Board View
The Tracker SHALL offer Board View beside List View and Card View, with one
column per stage from Saved to Rejected. The search, filters and sort SHALL
apply to it, and List View SHALL stay the default.

#### Scenario: Switching to the board
- **WHEN** the applicant picks Board View
- **THEN** each application shows as a card in its stage's column

#### Scenario: A narrow screen
- **WHEN** the columns are wider than the screen
- **THEN** the board scrolls sideways inside itself and the page does not

### Requirement: Dragging a card changes its stage
Dropping a card on Applied, Interviewing, Offer or Rejected SHALL save that
stage. Saved and In Progress SHALL NOT take a drop. Every card SHALL also
carry the stage menu, for touch and keyboard.

#### Scenario: A drop on Interviewing
- **WHEN** the applicant drags an applied card to Interviewing
- **THEN** it moves there, the stage is saved and Undo is offered

#### Scenario: A drop on Saved
- **WHEN** the applicant drags a card over Saved
- **THEN** the column says it can't be dropped there and nothing changes

#### Scenario: A move with no way back
- **WHEN** the applicant drags a saved or in progress card to another stage
- **THEN** the board asks first, and Cancel changes nothing

### Requirement: A move that can't be saved goes back
When a move can't be saved, the board SHALL put the card back in its column
and SHALL say the stage was not changed.

#### Scenario: The connection drops
- **WHEN** the save does not reach the server
- **THEN** the card is back in its old column and a message says why
