## ADDED Requirements

### Requirement: An applicant can hide a company
A signed-in applicant SHALL be able to hide a company in one press, from a job's menu or the company's page, with an Undo. While it is hidden, its jobs SHALL NOT show on the Jobs page, in search, top matches, Swipe, the daily digest or Auto Apply's matches, under any spelling of its name. Its own page SHALL still list them and say it is hidden. Saved jobs and applications SHALL stay in the Tracker.

#### Scenario: Hide and undo
- **WHEN** the applicant presses Hide This Company in a job's menu, then Undo
- **THEN** the company's jobs leave the list at once, and come back

#### Scenario: A saved job at a hidden company
- **WHEN** the applicant hides a company they saved a job at
- **THEN** the saved job stays in the Tracker

#### Scenario: Show Again
- **WHEN** the applicant presses Show Again beside the company in Settings > Job Preferences
- **THEN** its jobs are listed again
