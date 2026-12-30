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
