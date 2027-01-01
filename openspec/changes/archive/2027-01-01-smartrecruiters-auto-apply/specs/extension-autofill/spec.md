## MODIFIED Requirements

### Requirement: Nothing is followed past a control that may send

Nothing SHALL be followed when an Apply control may send: a form button with or beside typed boxes, a one-click or easy apply, or another control starting with "Apply" that leads elsewhere ("Apply filters" and "Apply with/via/using" a named service aside). "I'm interested" SHALL be followed only from a SmartRecruiters posting to its own form. Links with `data-method` or to a document or archive SHALL not be followed. A form the extension filled SHALL never be left.

#### Scenario: A one-page form

- **WHEN** the form's own Submit button reads "Apply now"
- **THEN** the tab is not told to press it and does not leave the form

#### Scenario: A link that may send the application

- **WHEN** the only Apply control reads "I'm interested" on any site but SmartRecruiters
- **THEN** the tab is not navigated and says to press Apply

#### Scenario: A button that may send at once

- **WHEN** the only Apply control reads "1-Click Apply", or submits boxes that can be typed in
- **THEN** the tab is not navigated and is not told to press it

#### Scenario: A SmartRecruiters posting
- **WHEN** a queued job's SmartRecruiters page has "I'm interested" links that all lead to its own application form
- **THEN** the tab opens that form and fills it

### Requirement: SmartRecruiters' experience and education entries are added and saved
On SmartRecruiters' own application form the extension SHALL add each saved job and school as an entry, pick its list answers, and press that entry's own Save, which sends nothing. It SHALL NOT add an entry twice, nor add any beside an entry it can't match. It SHALL fill the name, email and phone before it adds entries. An entry it can't complete SHALL stay open and be marked as needing the user.

#### Scenario: Two saved jobs and a school
- **WHEN** the user presses Fill on the form with two jobs and a school saved in HireLoop
- **THEN** the form holds three saved entries with their titles, companies and dates, and Next is not pressed

#### Scenario: Fill pressed again
- **WHEN** the user presses Fill on a form whose entries were already added
- **THEN** no entry is added

#### Scenario: A job with no start date
- **WHEN** a saved job has no start month
- **THEN** its entry is filled, left open and marked, after the complete jobs are saved

#### Scenario: Contact details come first
- **WHEN** the user presses Fill on the form
- **THEN** the name, email and phone are filled before the first entry is opened

### Requirement: SmartRecruiters' form gets the resume in its Resume box
On SmartRecruiters' own application form the extension SHALL attach the resume to the Resume box, SHALL count it as attached when the box shows its name and the site reports no error, and SHALL leave the site's own autofill upload alone.

#### Scenario: Both upload boxes on the page
- **WHEN** the form shows an autofill upload and a Resume upload
- **THEN** only the Resume upload gets the file

#### Scenario: The site refuses the upload
- **WHEN** the site opens its error message after the resume is attached
- **THEN** the resume is marked as needing the user, even though its name still shows in the box
