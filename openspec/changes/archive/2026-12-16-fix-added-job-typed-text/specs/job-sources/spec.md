## ADDED Requirements

### Requirement: A job a student added shows each student their own text
When two or more students add the same link by hand, HireLoop SHALL keep one
job posting for it and SHALL show and use, for each student, the company and
title that student typed, never another student's, everywhere that student
sees or uses the job: the tracker, the Written Answers and Cover Letters
pages, saved answers, AI drafts, Gmail notices, cover letters, possible
connections and company briefs.

#### Scenario: A second student adds the same link
- **WHEN** one student adds a job by link with one company and title, and a second student then adds the same link with their own
- **THEN** the second student's notices, drafts, answers pages, letters and connections name the second student's company and title

#### Scenario: The feed lists the job later
- **WHEN** the feed import starts listing the job a student added
- **THEN** every student sees the feed's company and title
