## MODIFIED Requirements

### Requirement: A saved "how did you hear" answer fills that question

The applicant SHALL be able to save how they heard about jobs on My Profile, and the extension SHALL use that answer for "How did you hear about us?" questions. With no saved answer it SHALL use "LinkedIn".

#### Scenario: Answer saved

- **WHEN** the applicant saved "University" as how they heard about jobs
- **THEN** the extension's facts hold "University" for that question and the fill engine tries "University" first

#### Scenario: No answer saved

- **WHEN** the applicant saved no answer
- **THEN** the extension and the fill engine answer "LinkedIn"

### Requirement: Options that say the same thing are one answer
When more than one option matches a saved answer and all of them have exactly the same words, the extension SHALL pick the first of them. When the matching options have different words, none of them is an exact answer, and the closest-option rule decides.

#### Scenario: LinkedIn listed twice in a Workday search
- **WHEN** the saved "how did you hear" answer is LinkedIn and Workday's search lists "LinkedIn" under Job Board and again under Social Media
- **THEN** the first "LinkedIn" is picked and the field is filled

#### Scenario: Two different matches
- **WHEN** the options are "LinkedIn Job Board" and "LinkedIn Social Media"
- **THEN** neither counts as the saved answer, and one is picked only as the closest option, marked for the applicant to check

## ADDED Requirements

### Requirement: The closest option is picked when none matches
When no option says the saved school, degree, major, location, graduation date or "how did you hear" answer, the extension SHALL pick the closest option and mark it for the applicant to check, naming the saved answer. It SHALL leave the field when no option is alike. It SHALL NOT do this for work authorization, sponsorship, country or self-identification answers.

#### Scenario: A major the list words differently
- **WHEN** the saved major is "Computer" and the list has "Computer Engineering" and "Computer Science"
- **THEN** "Computer Science" is picked and marked to check

#### Scenario: A self-identification answer the list lacks
- **WHEN** no option says the saved race, gender, veteran or disability answer
- **THEN** the field is left for the applicant

### Requirement: A New York City borough falls back to the city
When the saved location is a New York City borough in New York State and a list does not name it, the extension SHALL pick New York City, else New York.

#### Scenario: Brooklyn is not listed
- **WHEN** the saved location is "Brooklyn, New York" and the search lists "New York City, New York, United States"
- **THEN** that option is picked

### Requirement: A graduation date box gets the full date first
The extension SHALL type a graduation date as month, day and year unless the box asks for another format. When only a month is saved it SHALL use the 1st and mark the field to check. When the box drops the full date it SHALL try month and year.

#### Scenario: A plain date box
- **WHEN** the saved graduation date is May 2027 and the box gives no format
- **THEN** it gets "05/01/2027", marked to check the day

#### Scenario: A box that refuses a full date
- **WHEN** the box empties itself after the full date
- **THEN** it gets "05/2027"

### Requirement: The panel shows a filled password on request
The side panel SHALL show a filled account password as dots until the applicant presses Show, and as dots again after Hide.

#### Scenario: The applicant presses Show
- **WHEN** the applicant presses Show beside a filled password
- **THEN** the panel shows the password in the page's box, and Hide puts the dots back

### Requirement: Auto Apply's tabs share a tab group
Auto Apply SHALL put the tabs it opens in one tab group named "HireLoop" per window, and SHALL still open and fill them when grouping fails.

#### Scenario: More jobs open later
- **WHEN** the queue opens another job in a window that has its group
- **THEN** the tab joins that group
