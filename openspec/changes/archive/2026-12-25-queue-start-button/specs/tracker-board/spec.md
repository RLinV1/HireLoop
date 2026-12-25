## ADDED Requirements

### Requirement: Apply Now puts the job in progress

The web app SHALL put a job In Progress on the signed-in applicant's Tracker when they press Apply Now, Apply Manually or Tailor's link to the application. It SHALL never move back a job that is past saved.

#### Scenario: Applying to a new job

- **WHEN** the applicant presses Apply Now on a job that is not on their Tracker, or is saved
- **THEN** the posting opens in a new tab and the job is In Progress on the Tracker

#### Scenario: A job further on

- **WHEN** the job is queued, applied or later
- **THEN** pressing Apply Now leaves its stage as it is

#### Scenario: The question stays open

- **WHEN** the applicant presses Apply Now on a card in the Jobs list
- **THEN** the card stays while Did You Apply? is open, and leaves the list when it closes
