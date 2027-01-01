## ADDED Requirements

### Requirement: Jobs with the same title are told apart
When an applicant tracks two or more jobs at one company with the same title, the Tracker SHALL show on each, in every view, what differs: the place, else the day it was posted, else that its posting closed, else the job ID in its apply link. It SHALL add a fact only while two of them still read alike. A job whose title no other tracked job at the company has SHALL show no such line. List View and Card View SHALL show a title in at most two lines.

#### Scenario: Two postings of one title on different days
- **WHEN** the applicant tracks two "Software Engineer" jobs at one company in one place, posted on different days
- **THEN** each shows the day it was posted

#### Scenario: Two postings alike in place and day
- **WHEN** the two jobs have the same place and posting day and are both open
- **THEN** each shows its job ID

#### Scenario: One job with a title
- **WHEN** no other tracked job at the company has the job's title
- **THEN** the job shows no extra line
