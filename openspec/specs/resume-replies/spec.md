# resume-replies Specification

## Purpose

Show which of the resumes a user sent gets replies and interviews, without claiming that a resume caused them.

## Requirements

### Requirement: Replies are counted for each resume sent

The Resumes page SHALL list each resume sent with an applied application, with
the number of applications, replies (interviewing, offer or rejected) and
interviews. Jobs not applied to SHALL NOT count.

#### Scenario: Rejected after an interview

- **WHEN** an application with an interview or assessment event is now Rejected
- **THEN** it counts as a reply and as an interview

#### Scenario: Moved back to Applied

- **WHEN** an application with an interview event is moved back to Applied
- **THEN** it counts as neither

#### Scenario: Tailored resumes

- **WHEN** applications were sent with resumes tailored for their jobs
- **THEN** they are counted together in one row, and those deleted since by the name they were sent under

#### Scenario: Deleted or renamed resume

- **WHEN** a resume that was sent is renamed or deleted
- **THEN** its applications are still counted

#### Scenario: No stored resume

- **WHEN** an application has no stored resume
- **THEN** it is counted in a row of its own

#### Scenario: Nothing applied to

- **WHEN** the user has not applied to any job
- **THEN** the table is not shown

### Requirement: Small rows show no percentage

A row with fewer than 5 applications SHALL show counts only and say it is too
early to compare. A row with 5 or more SHALL show each count with its
percentage.

#### Scenario: Four applications

- **WHEN** a resume has 4 applications
- **THEN** no percentage is shown for it

### Requirement: The row with no resume opens its applications
The row for applications with no resume recorded SHALL link to the Tracker showing only those applications.

#### Scenario: Fill in the missing resumes
- **WHEN** the user presses No resume recorded
- **THEN** the Tracker lists the applications applied to with no resume recorded, each with a way to select one
