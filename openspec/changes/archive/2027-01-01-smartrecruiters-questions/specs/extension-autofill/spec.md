## ADDED Requirements

### Requirement: Questions whose words sit outside their field are read
The extension SHALL read a label, a list's options and a group of circles through the slots of open shadow roots, and SHALL fill them like any other question.

#### Scenario: SmartRecruiters' question step
- **WHEN** the second step asks "How did you hear about this job?" and has a privacy notice box, each with its words in a slot
- **THEN** each has its own words in the panel, the list is filled, and the privacy box is ticked

#### Scenario: The truth of the answers
- **WHEN** a box certifies that all entries are true
- **THEN** it is left for the applicant, under its own words

### Requirement: A filled step with more steps after it is not Ready
A queue tab whose filled page has a Next or Continue button and no Submit SHALL be Needs You with the reason `press_next`, unless Auto Apply presses that step's button itself. On SmartRecruiters the extension SHALL fill the question step when the applicant reaches it.

#### Scenario: The first of two steps
- **WHEN** everything on SmartRecruiters' first step is filled
- **THEN** the job says Press Next, not Ready to Submit
