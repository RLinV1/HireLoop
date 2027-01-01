## ADDED Requirements

### Requirement: Worked here before is read however a company words it

On a Workday site, Fill SHALL answer the field Workday names as the previous worker question with the saved answer, whatever its words. It SHALL answer another question by its words when they ask only whether the applicant worked for this company. It SHALL leave the question when no answer is saved, when the question names a company in the applicant's experience, or when it asks about other employers or relatives.

#### Scenario: AAA's wording

- **WHEN** the saved answer is No and the form asks "Have you previously been employed with" a list of AAA companies
- **THEN** No is picked and shown for review

#### Scenario: Another employer

- **WHEN** the form asks "Have you ever been employed with any government agency?"
- **THEN** the saved answer is not used

### Requirement: A box that only says I accept is judged by its question

Fill SHALL judge a box whose own words only accept, or only say Yes, by the question above it, and SHALL answer a privacy or terms question asked as a list, while Tick Agreement Boxes for Me is on. Workday's own terms boxes SHALL be known by name. An agreement to arbitrate, a rule about using AI, a drug test and a statement that answers are correct SHALL be left to the applicant.

#### Scenario: A privacy policy with an Ok box

- **WHEN** a required box says "Ok" under "Privacy Policy"
- **THEN** it is ticked and shown for review

#### Scenario: An arbitration agreement

- **WHEN** a required box says "Accept" under an agreement to binding arbitration
- **THEN** it stays unticked and is listed for the applicant
