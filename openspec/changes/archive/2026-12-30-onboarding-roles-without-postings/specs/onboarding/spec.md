## MODIFIED Requirements

### Requirement: The role question shows every field
Onboarding's role question SHALL show roles from technology, engineering, design, finance, marketing, healthcare and education without a search, and SHALL offer Show More Roles, which adds roles from more fields on the same page. A role SHALL be shown whether or not any open posting has it. Each set SHALL list Software Engineer first where it holds it, then the roles with the most open postings. Before Show More Roles is pressed, the page SHALL fit a 1366 by 680 window without scrolling.

#### Scenario: A nursing student
- **WHEN** a new user opens the role question
- **THEN** Nurse is one of the roles shown, with no search opened

#### Scenario: A role with no posting today
- **WHEN** a new user opens the role question on a server whose open postings hold no nursing or teaching job
- **THEN** Nurse and Teacher are still among the roles shown

#### Scenario: A field in the second set
- **WHEN** the user presses Show More Roles
- **THEN** roles such as Consultant, Paralegal and Social Worker join the ones shown

#### Scenario: The example postings fit the role
- **WHEN** the user picks Nurse or Paralegal
- **THEN** the example postings beside the question name employers that hire for that role
