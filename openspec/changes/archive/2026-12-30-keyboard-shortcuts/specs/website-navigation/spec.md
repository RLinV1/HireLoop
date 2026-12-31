## ADDED Requirements

### Requirement: Keyboard shortcuts on job lists and the Tracker
The Jobs page, search results and the Tracker SHALL move between cards with J and K, go to the search field with / and list the keys with ?. On jobs, S SHALL save, A SHALL open Apply and X SHALL mark Not Interested. They SHALL do nothing while the user types or has a menu or dialog open. The user SHALL be able to turn them off. A SHALL never queue a job.

#### Scenario: Save a job from the keyboard
- **WHEN** the user presses J to reach a job card and then S
- **THEN** the job is saved to the Tracker

#### Scenario: Typing in a field
- **WHEN** the user types the letter S in the search field
- **THEN** the letter goes in the field and no job is saved

#### Scenario: Turned off
- **WHEN** the user turns the shortcuts off in their list
- **THEN** none of the keys do anything, and the Keyboard Shortcuts button still opens the list

### Requirement: Not Interested hides a job
Not Interested on a job card SHALL take the job off the Jobs page, search and the matches, and SHALL offer Undo. A job skipped by a left swipe SHALL leave the Jobs page the same way.

#### Scenario: Not interested
- **WHEN** the user presses Not Interested on a job card
- **THEN** the card leaves the list and a message offers Undo

#### Scenario: Undo
- **WHEN** the user presses Undo
- **THEN** the job is back on the Jobs page
