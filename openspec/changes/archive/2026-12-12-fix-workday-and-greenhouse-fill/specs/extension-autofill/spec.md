## ADDED Requirements

### Requirement: Options that say the same thing are one answer
When more than one option matches a saved answer and all of them have exactly the same words, the extension SHALL pick the first of them. When the matching options have different words, it SHALL leave the question for the applicant.

#### Scenario: LinkedIn listed twice in a Workday search
- **WHEN** the saved "how did you hear" answer is LinkedIn and Workday's search lists "LinkedIn" under Job Board and again under Social Media
- **THEN** the first "LinkedIn" is picked and the field is filled

#### Scenario: Two different matches
- **WHEN** the options are "LinkedIn Job Board" and "LinkedIn Social Media"
- **THEN** neither is picked and the field is left for the applicant

### Requirement: An education end date split in month and year is filled
The extension SHALL fill an "End date month" list and an "End date year" list or box that sit under an Education heading from the applicant's graduation date, and SHALL leave the same fields under any other heading.

#### Scenario: Greenhouse education block
- **WHEN** the graduation date is May 2027 and the Education block has an "End date month" list and an "End date year" number box
- **THEN** the month list gets May and the year box gets 2027

#### Scenario: A past job's end date
- **WHEN** "End date month" and "End date year" lists sit under an Employment heading
- **THEN** they are left empty
