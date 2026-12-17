## ADDED Requirements

### Requirement: Another country's work rules are left to the applicant

The extension SHALL NOT answer a work authorization, right to work or sponsorship question that names another country from the applicant's saved United States answers. It SHALL leave that question for the applicant.

#### Scenario: Right to work in the UK

- **WHEN** a form asks "Do you have the right to work in the UK without visa sponsorship?"
- **THEN** the extension leaves it blank for the applicant

#### Scenario: The United States

- **WHEN** a form asks "Are you legally able to work in the United States?" and the applicant saved that they are
- **THEN** the extension answers Yes

### Requirement: A job outside the United States leaves work answers to the applicant

When a job posting looks to be outside the United States, the extension SHALL leave work authorization and sponsorship questions to the applicant unless the question names the United States, and SHALL say why in the review.

#### Scenario: A job in London

- **WHEN** the page names London and shows no sign of the United States, and a field is labelled "Right to Work"
- **THEN** the field is left for the applicant with the reason that the saved answer is about the United States

#### Scenario: A page that names no country

- **WHEN** a form, such as one embedded in a careers page, names neither the United States nor any other country
- **THEN** the extension answers from the saved answer, as it did before

#### Scenario: A question that names the United States

- **WHEN** the same page has the field "Are you authorized to work in the United States?"
- **THEN** the extension answers it from the saved answer

### Requirement: Sponsorship wording keeps its meaning

The extension SHALL answer "work without sponsorship" as yes only when the applicant is authorized and needs no sponsorship, and "will you require sponsorship" as the applicant's sponsorship answer. It SHALL leave one box that asks both questions for the applicant.

#### Scenario: Without sponsorship

- **WHEN** a form asks "Can you legally work in the US without sponsorship?" and the applicant needs sponsorship
- **THEN** the extension answers No

#### Scenario: Two questions in one

- **WHEN** a form asks "Are you authorized to work in the US? Will you require sponsorship?" in one box
- **THEN** the extension leaves it for the applicant

### Requirement: A question that only looks like a saved answer is left blank

The extension SHALL leave a school, grade, degree, graduation or location box blank when its question asks something other than the saved fact, and SHALL NOT type into a search box.

#### Scenario: Graduate GPA

- **WHEN** a form asks for "GPA (Graduate)" or "GPA (Doctorate)"
- **THEN** the extension leaves it blank and does not use the undergraduate GPA

#### Scenario: A preferred location

- **WHEN** a form asks for a preferred or desired location, or the office the applicant is applying to
- **THEN** the extension does not fill the applicant's own city

### Requirement: A question turned round is left to the applicant

A yes or no question that says "not", "non", "unable" or "unwilling", or that asks about the details of a work permit, SHALL NOT get the saved yes or no answer, because the same word would then say the opposite.

#### Scenario: A negated question

- **WHEN** a form asks "Are you a non-US citizen?" or "Are you unable to work in the US without sponsorship?"
- **THEN** the extension leaves it blank for the applicant

#### Scenario: A negation beside the question

- **WHEN** a form asks "Are you a US citizen? (Non-citizens will not be eligible to move forward.)"
- **THEN** the extension answers from the saved status

#### Scenario: A legal statement

- **WHEN** the only choice offered is "Yes, I acknowledge"
- **THEN** the extension leaves it for the applicant

### Requirement: A finished degree and a degree under way are different facts

The extension SHALL answer "highest degree earned" from the latest education entry that has an end month, "the degree you are pursuing" from the education entry under way, and "currently a student" from whether an entry is still under way.

#### Scenario: A master's degree in progress

- **WHEN** the applicant finished a bachelor's degree and is in a master's program, and a form asks for the highest degree earned
- **THEN** the extension answers with the bachelor's degree

### Requirement: More common wordings of a saved answer are understood

The extension SHALL answer common wordings of the saved facts: a start date in month, day and year boxes named by the question above them, an hourly rate, a full address in one box, pronouns, the United States under each of its names, degree initials such as BS, and graduation terms such as "Spring 2027".

#### Scenario: A start date in three boxes

- **WHEN** a form asks "What is your earliest start date?" above month, day and year boxes
- **THEN** each box gets its part of the saved start date

#### Scenario: The United States by another name

- **WHEN** a country list names the United States as "USA"
- **THEN** the extension picks it

### Requirement: A required preferred name gets the first name to check

When a preferred name field is required and the applicant saved no preferred name, the extension SHALL fill the first name, or the full name when the question says full, and mark it for review. An optional preferred name SHALL stay blank.

#### Scenario: Required preferred first name

- **WHEN** a form has a required "Preferred First Name" box
- **THEN** it gets the applicant's first name, marked for review

#### Scenario: Optional nickname

- **WHEN** a form has an optional "Nickname" box
- **THEN** it stays blank
