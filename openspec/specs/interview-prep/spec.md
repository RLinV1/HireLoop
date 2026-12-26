# interview-prep Specification

## Purpose

How HireLoop helps the user prepare for an interview from the job posting and their own experiences, without inventing anything about them.

## Requirements

### Requirement: An application in Interviewing has a prep tab
The application's page SHALL show an Interview Prep tab while the application is in Interviewing. When the user asks for it, the writer chosen in Settings > AI Models SHALL write likely questions based on the job's posting and questions to ask the interviewer. The tab SHALL also show the written answers the application sent. Nothing SHALL be written before the user asks.

#### Scenario: Write it
- **WHEN** the user presses Write Interview Prep
- **THEN** the tab shows likely questions, and still shows them on the next visit

#### Scenario: My Claude is the writer
- **WHEN** My Claude is picked and no API key is saved
- **THEN** the tab says what to tell Claude, and shows the prep Claude saved

#### Scenario: No description
- **WHEN** HireLoop does not have the job's description
- **THEN** the tab says it can't suggest questions

### Requirement: A suggested story is a real experience
Each story SHALL be an entry of the user's experience bank, in the bank's own words, with a link to Experiences. HireLoop SHALL drop a story that names no entry, a quote the posting does not hold, and a question that names a number or a name found in neither the posting nor the user's experiences.

#### Scenario: Nothing fits
- **WHEN** no experience answers a question
- **THEN** the question says so and suggests none

#### Scenario: An experience deleted since
- **WHEN** the user deletes an experience the prep uses
- **THEN** the prep no longer shows it
