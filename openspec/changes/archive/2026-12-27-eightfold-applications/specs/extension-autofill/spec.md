## ADDED Requirements

### Requirement: A match-score upload is not an application form

An upload box outside a form, not marked required, whose words say it scores or recommends jobs SHALL NOT count as an application form and SHALL NOT get the resume.

#### Scenario: A posting with a match-score upload

- **WHEN** a queued job's page has "Use AI to find out how well you match with this job" with an upload, and one Apply Now link
- **THEN** the tab opens the link and the upload stays empty

### Requirement: A site's privacy notice is accepted

When an open dialog holds the site's privacy notice or terms and exactly one agree button, a fill SHALL press it once, show it in the review and keep its words with the application. It SHALL NOT press one in a dialog that holds a field or a CAPTCHA frame, is about cookies, arbitration, a background check or a signature, or whose consent words state a fact about the applicant or opt in to messages.

#### Scenario: The notice over an application

- **WHEN** a dialog titled "Privacy Notice and Security Agreement" says "By clicking I Agree, you acknowledge that you have read and understand this notice"
- **THEN** I Agree is pressed, the review shows it, and the fill goes on

#### Scenario: A statement about the applicant

- **WHEN** a dialog says "By clicking I Agree, you certify that your personal information is true"
- **THEN** it is left for the applicant

### Requirement: The source question always gets a sensible option

When a source list lacks the saved answer, the extension SHALL pick the first of these it has: LinkedIn, a job board, social media, another online source, the company's website, Other, an advertisement. It SHALL never pick a referral. A Details list right after the source question SHALL be filled the same way, or with its first option when none fits. Both SHALL be marked to check, unless the list has the saved answer itself.

#### Scenario: No LinkedIn

- **WHEN** the list has "Other", "Job Board/Job Search Site" and "Referral", and picking the job board opens a Details list with "LinkedIn"
- **THEN** the job board and LinkedIn are picked

### Requirement: A minimum age of 14 to 16 is always Yes

The extension SHALL answer a question about being at least 14, 15 or 16 years old with Yes.

#### Scenario: 16 or older

- **WHEN** a form asks "Are you 16 years or older?"
- **THEN** Yes is picked

#### Scenario: Another question with the number 16

- **WHEN** a form asks "Do you have at least 16 years of experience?" or "Are you under 16 years of age?"
- **THEN** it gets no age answer

### Requirement: A visa status follow-up uses the saved work authorization

A list that asks "If yes, please indicate Visa status" SHALL be answered from the saved work authorization. A person on a visa SHALL get "None of the above" only when no option names a visa. When the saved answer fits two options, the list SHALL be left for the applicant.

#### Scenario: A citizen

- **WHEN** the saved work authorization is U.S. citizen and the list has "A citizen of the U.S."
- **THEN** it is picked

#### Scenario: Asylee or refugee

- **WHEN** the saved work authorization is asylee or refugee and the list has both as separate options
- **THEN** the list is left for the applicant
