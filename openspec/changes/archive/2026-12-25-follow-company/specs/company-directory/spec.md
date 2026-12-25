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
job that does not fit yet SHALL be checked again while it is on the Jobs page.

#### Scenario: Three new jobs in one run
- **WHEN** a followed company posts three fitting jobs before the next run
- **THEN** one notice lists them

### Requirement: A followed company's job is not told as new when it is not
HireLoop SHALL NOT tell a job that was open before the follow, was already
told, or has a copy (same company, title and place) that was open before the
follow or was told. A job with no posting date SHALL wait for its page to be
read, and SHALL stay silent when it then has none and came with its board's
first read or from no board.

#### Scenario: A relisted job
- **WHEN** an old posting returns under a new link with the same title and place
- **THEN** nothing is sent

#### Scenario: The run repeats
- **WHEN** the notice step runs again
- **THEN** nothing is sent again

#### Scenario: Facts that arrive later
- **WHEN** a job fits only once its page has been read, rounds after it was found
- **THEN** it is told once, on the next run

#### Scenario: A board copy replaces a list copy
- **WHEN** a list's job is found on its board before anyone was told of it
- **THEN** the user hears once, about the open posting

#### Scenario: Preferences change
- **WHEN** the user changes Job Preferences so a job posted since the follow now fits
- **THEN** they are told about it
