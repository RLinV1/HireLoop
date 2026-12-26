## ADDED Requirements

### Requirement: A quiet application gets one follow-up suggestion
Home and the Tracker SHALL suggest a follow-up for an application that has been in Applied for the chosen number of days (14 unless changed, 0 for off) and at most 90, with no event added or dated since it was sent. HireLoop SHALL send nothing for the user. A suggestion that was dismissed, or whose note was copied, SHALL NOT be made again.

#### Scenario: Two weeks without news
- **WHEN** an application was sent 14 days ago and has no event since
- **THEN** Home and the Tracker name it and offer Add Follow-Up, Write Note and Dismiss

#### Scenario: Dismissed
- **WHEN** the user presses Dismiss
- **THEN** that application is not suggested again, on any device

#### Scenario: The note
- **WHEN** the user presses Write Note
- **THEN** a short note with the job, the company, the day it was sent and the user's name opens to edit and copy, and nothing is sent

#### Scenario: Turned off
- **WHEN** the user picks Off in Settings > Notifications
- **THEN** no follow-up is suggested
