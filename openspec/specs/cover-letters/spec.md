# cover-letters Specification

## Purpose
Write cover letters with AI, and show the student any claim in a letter that their own facts do not hold before they send it.

## Requirements

### Requirement: A local letter is checked against the applicant's facts

HireLoop SHALL check the body of a letter its local model writes for numbers,
names, dates and outcomes that the applicant's own facts do not hold, and SHALL
ask the model at most once more, naming them.

#### Scenario: An invented number

- **WHEN** the resume says 50 weekly users and the body says "five thousand"
- **THEN** the model is asked again to remove "five thousand"
- **AND** the body with fewer claims at a usable length is kept

#### Scenario: The second ask fails

- **WHEN** the model does not answer the second ask
- **THEN** the first letter is kept

### Requirement: A letter shows the claims still in it

A ready letter the local model wrote SHALL carry each unsupported claim with
its sentence, and the letter's screen SHALL show them under "Check these before
you send it".

#### Scenario: The applicant edits a claim out

- **WHEN** the applicant saves a text without the claim
- **THEN** the notice no longer lists it

#### Scenario: A letter with no linked posting

- **WHEN** the letter has no posting to read
- **THEN** numbers and names are listed only from sentences about the
  applicant's own work

### Requirement: The model makes no promises for the applicant

The letter prompt SHALL forbid stating availability, office days, a start date
or work authorization, and saying the applicant has graduated unless the facts
say so.

#### Scenario: Writing a letter

- **WHEN** the local model is asked for a letter
- **THEN** its instructions carry these rules

### Requirement: A letter can be written for any job in progress
Write a Cover Letter SHALL offer the jobs the user saved, queued for auto apply, started or applied to.

#### Scenario: A job in the Auto Apply queue
- **WHEN** the user's only job is queued for auto apply or needs their input
- **THEN** the dialog lists it

### Requirement: A letter prints the contact email
A cover letter's contact line SHALL show the profile's contact email, and the sign-in email only when the profile has none.

#### Scenario: The resume holds another email
- **WHEN** an uploaded resume filled the contact email and the user writes a cover letter
- **THEN** the letter shows that email, not the sign-in one

### Requirement: A downloaded letter looks finished
A letter's PDF SHALL have 1 inch margins, and a letter with HireLoop's header SHALL show the applicant's name in bold above the contact line.

#### Scenario: A long letter
- **WHEN** a letter does not fit one page at 1 inch margins
- **THEN** narrower margins are tried before a second page is used

#### Scenario: A letter the applicant pasted
- **WHEN** a letter has no HireLoop header
- **THEN** no line of it is made bold

### Requirement: Typed letters have a cap that holds under load
HireLoop SHALL keep at most 200 cover letters a user typed or pasted and refuse one more with a message to delete one first. The cap, and the cap on uploaded letters, SHALL hold when requests are sent at the same time. Making two letters the default at the same time SHALL leave exactly one default.

#### Scenario: Past the cap
- **WHEN** a user with 200 typed letters saves another
- **THEN** HireLoop refuses it and says to delete one first

#### Scenario: Two defaults at once
- **WHEN** two letters are made the default at the same moment
- **THEN** both requests succeed and one letter is the default
