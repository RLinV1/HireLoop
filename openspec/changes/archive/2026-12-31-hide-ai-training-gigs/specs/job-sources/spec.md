## ADDED Requirements

### Requirement: AI training gigs are hidden unless asked for
Every list of jobs SHALL leave out AI training gigs: postings whose title names AI training, rating or evaluating tasks, and every posting by Prolific. This covers the Jobs page, its count, Best Match, Home's matches, similar jobs, job alerts and auto apply's matches. All Filters SHALL offer Show AI Training Gigs, off by default and kept in the address. Saved and applied jobs, a job's own page and a company's own page SHALL be unaffected.

#### Scenario: The default
- **WHEN** a list carries "AI Trainer - Bosnian" and the user opens the Jobs page
- **THEN** the posting is not listed or counted

#### Scenario: Showing them
- **WHEN** the user turns Show AI Training Gigs on
- **THEN** the posting is listed and counted

#### Scenario: A real job with a similar title
- **WHEN** a posting is titled "Software Engineer - AI Training" or "Data Collection Operator - Optimus"
- **THEN** the Jobs page lists it

#### Scenario: A saved gig
- **WHEN** the user saved an AI training gig
- **THEN** it stays on their Tracker and its page opens
