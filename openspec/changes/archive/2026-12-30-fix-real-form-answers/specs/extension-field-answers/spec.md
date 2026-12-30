## ADDED Requirements

### Requirement: An option that rules a fact out is never picked for it
The extension SHALL NOT pick an option for a field of study when the option
names that field only to exclude it.

#### Scenario: Non-Computer Science
- **WHEN** the saved field is "Computer Science" and the list has "Engineering (Non-Computer Science)" and "Engineering – Computer Science & Technology"
- **THEN** the second is picked

### Requirement: A government job question is the applicant's to answer
A question about working for a government or a military body that does not
mention veterans SHALL be left to the applicant, never answered from the saved
veteran status.

#### Scenario: Ever employed by a government
- **WHEN** a form asks "Have you ever been directly employed by any government or military entity?"
- **THEN** it is listed under Needs You

### Requirement: Work authorization options that also state sponsorship
When a list has more than one "Yes" for work authorization, the extension SHALL
use the saved sponsorship answer to pick one, and SHALL leave the list when none
is saved. Examples from other countries SHALL NOT stop a sponsorship question
from being answered.

#### Scenario: Two yes options
- **WHEN** the applicant is authorized, needs no sponsorship, and the list has "Yes, … do not require sponsorship" and "Yes, … will require sponsorship"
- **THEN** the first is picked

#### Scenario: No saved sponsorship answer
- **WHEN** the same list is shown and no sponsorship answer is saved
- **THEN** the list is left for the applicant

### Requirement: The panel shows what a long label asks
The panel SHALL show a long label's question instead of the text before it, and
SHALL cut a label only between words.

#### Scenario: A paragraph before the question
- **WHEN** a label opens with a paragraph and ends with "Do you currently reside within commuting distance?"
- **THEN** the panel shows that question

### Requirement: A promise about AI is the applicant's to make
The extension SHALL NOT tick a box, or answer a list, that promises how the
applicant used or will use AI, whatever Tick Agreement Boxes for Me says.

#### Scenario: Asked to limit AI on the application
- **WHEN** a box asks the applicant to agree to minimize their AI use on the application
- **THEN** it is left unticked

### Requirement: Drafts leave out follow-ups and other people's details
Automatic drafting SHALL skip a follow-up to another answer, which is drafted
only on a press. A box for another person's name, email or phone SHALL never be
drafted.

#### Scenario: If yes
- **WHEN** a form has the box "If Yes: What were your dates of employment?" and Answer Written Questions Automatically is on
- **THEN** nothing is drafted there until the applicant presses its button

#### Scenario: A referring employee's email
- **WHEN** a form asks "What is the referring employee's email address?"
- **THEN** the box gets no draft and no button

### Requirement: The LGBTQ community question is not the transgender question
A question about belonging to the LGBTQ community SHALL be left to the
applicant, never answered from the saved transgender answer.

#### Scenario: Community question
- **WHEN** a form asks "Do you consider yourself a member of the LGBTQ community?"
- **THEN** it is left unanswered

### Requirement: A degree list with a status takes the matching status
Where a list names each degree with a status, the closest option SHALL be the
applicant's own degree, still being pursued when the saved graduation is ahead
and received when it is past.

#### Scenario: A B.S. in progress
- **WHEN** the saved degree is "B.S.", graduation is ahead, and the list has "BA currently pursuing", "BS currently pursuing" and "BS received"
- **THEN** "BS currently pursuing" is picked, marked to check
