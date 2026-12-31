## ADDED Requirements

### Requirement: An application's page has a tab for each part
An application's page SHALL show tabs between the job's header and the content: Progress, Events, Answers, Interview Prep while interviewing, Job Description and Connections. Progress SHALL open first. Each tab SHALL have its own address and open without a new page load.

#### Scenario: A tab is opened
- **WHEN** the user presses Events
- **THEN** the whole timeline shows, with the events to add and delete

#### Scenario: The tab is shared
- **WHEN** the user reloads the page on Answers
- **THEN** Answers is still open

### Requirement: Progress shows the other tabs in short
Progress SHALL show where the application stands in one short line with its stage menu, then the notes, then the latest events, how many answers and which files were sent, and up to three connections. Each SHALL have View All, which opens its tab. The links that find people SHALL be on Connections only.

#### Scenario: More than fits
- **WHEN** an application has five connections
- **THEN** Progress shows three and says 2 more, and View All opens Connections

#### Scenario: Nobody known yet
- **WHEN** HireLoop knows nobody at the company but has links that find people
- **THEN** Progress says so and points to Connections

## MODIFIED Requirements

### Requirement: A job with no description is not called closed

The application page's Job Description tab SHALL say the posting has closed only when the tracker knows it closed. A job that has no description and was never known closed SHALL say HireLoop doesn't have its description and link to the posting.

#### Scenario: Tracked job with no description

- **WHEN** the user opens the application of a job the extension tracked, whose posting is open
- **THEN** the Job Description tab says HireLoop doesn't have the description, with a link to open the posting, and the header status is Open

#### Scenario: Closed posting

- **WHEN** the tracker marks the posting closed
- **THEN** the Job Description tab says the posting has closed
