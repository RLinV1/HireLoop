## ADDED Requirements

### Requirement: A SmartRecruiters form joins the job it belongs to
When a person tracks one listed job and a SmartRecruiters form of the same company and title, HireLoop SHALL keep the listed job and move the form's application to it. It SHALL do so when the form is added, and in a jobs round for a pair already tracked that nobody worked on in the last hour. With no such job, or more than one, both SHALL stay. An admin SHALL be able to restore a joined form, and it SHALL NOT be joined again.

#### Scenario: A listed job's own form is filled
- **WHEN** a person who tracks "Computer Associate - Software - Level I" at City of New York fills that company's form titled "Computer Associate (Software), Level I"
- **THEN** the Tracker shows one job, the listed one

#### Scenario: Another level
- **WHEN** the form's title says Level II
- **THEN** it is tracked as a job of its own

#### Scenario: A pair tracked before
- **WHEN** a jobs round runs an hour after the last work on either copy
- **THEN** the two applications become one on the listed job
