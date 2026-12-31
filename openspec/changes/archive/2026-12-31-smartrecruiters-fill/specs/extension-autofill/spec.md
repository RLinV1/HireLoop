## ADDED Requirements

### Requirement: SmartRecruiters' experience and education entries are added and saved
On SmartRecruiters' own application form the extension SHALL add each saved job and school as an entry, pick its list answers, and press that entry's own Save, which sends nothing. It SHALL NOT add an entry twice, nor add any beside an entry it can't match. An entry it can't complete SHALL stay open and be marked as needing the user.

#### Scenario: Two saved jobs and a school
- **WHEN** the user presses Fill on the form with two jobs and a school saved in HireLoop
- **THEN** the form holds three saved entries with their titles, companies and dates, and Next is not pressed

#### Scenario: Fill pressed again
- **WHEN** the user presses Fill on a form whose entries were already added
- **THEN** no entry is added

#### Scenario: A job with no start date
- **WHEN** a saved job has no start month
- **THEN** its entry is filled, left open and marked, after the complete jobs are saved

### Requirement: SmartRecruiters' form gets the resume in its Resume box
On SmartRecruiters' own application form the extension SHALL attach the resume to the Resume box, SHALL count it as attached when the box shows its name, and SHALL leave the site's own autofill upload alone.

#### Scenario: Both upload boxes on the page
- **WHEN** the form shows an autofill upload and a Resume upload
- **THEN** only the Resume upload gets the file

### Requirement: SmartRecruiters' application page is known as its posting
The extension SHALL read the posting's number from SmartRecruiters' application page and SHALL use the posting's own address to look the job up and to track it. When the page names no single number, it SHALL use the page's address.

#### Scenario: A listed job's application page
- **WHEN** the open application page belongs to a job HireLoop lists or the user tracks
- **THEN** the panel shows no Add to Tracker
