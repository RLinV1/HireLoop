## ADDED Requirements

### Requirement: A signed-in applicant can follow a company
A company's page and its directory card SHALL have a button that follows the
company with one press and unfollows it with one press, and tells screen
readers which it is. The directory SHALL have a Followed filter kept in the
URL. A user SHALL see and change only their own follows.

#### Scenario: Following
- **WHEN** an applicant presses Follow
- **THEN** the button reads Following and the company is under Followed while it has open jobs

#### Scenario: Signed out
- **WHEN** someone signed out opens the directory
- **THEN** no Follow button or Followed filter is shown

### Requirement: A followed company's new job is told once
When a followed company posts a new job that fits the applicant's Job
Preferences, HireLoop SHALL add one notice to the bell, and email it when New
Matches is on. Jobs found in one run at one company SHALL share one notice. A
job SHALL NOT be told when it was open before the follow, is a relisting, is the
same job from a second source, or was already told.

#### Scenario: Three new jobs in one run
- **WHEN** a followed company posts three fitting jobs before the next run
- **THEN** one notice lists them

#### Scenario: A relisted job
- **WHEN** an old posting returns under a new link with the same title and place
- **THEN** nothing is sent

#### Scenario: The run repeats
- **WHEN** the notice step runs again
- **THEN** nothing is sent again
