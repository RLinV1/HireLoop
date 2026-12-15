## MODIFIED Requirements

### Requirement: Students narrow the window by Date Posted

Date Posted SHALL offer the past 24 hours, 3 days, week and 2 weeks, and the
API SHALL refuse a `posted_within` outside 1 to 14 days. Each choice SHALL
date a posting as the window does, by its employer date, else by when the
stack first imported it, so each choice lists the number of jobs its count
shows.

#### Scenario: Past 24 hours
- **WHEN** a student picks Past 24 Hours
- **THEN** the list shows only postings dated in the last day

#### Scenario: A posting with no date
- **WHEN** a posting has no employer date and was first imported today
- **THEN** Past 24 Hours lists it and counts it

#### Scenario: An older link
- **WHEN** a link asks for `posted_within=30`
- **THEN** the page reads it as no Date Posted filter, and the API answers 422
