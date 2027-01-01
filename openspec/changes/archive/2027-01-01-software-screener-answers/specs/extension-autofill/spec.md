## MODIFIED Requirements

### Requirement: Screening questions come from the saved Screener Facts
A fill SHALL answer a yes or no screening question about relatives at the company, a relative in public office, government work, agreements with an employer, other offers, a referral, being asked to leave a job, outside work or a criminal record only from the applicant's saved Screener Facts, and one about the role's tech stack or enterprise software only from Software Work. With no saved fact it SHALL leave the question empty.

#### Scenario: None of these apply
- **WHEN** the applicant saved No to every Screener Fact and a form asks whether they have a relative at the company, a contract that limits them, or a conviction
- **THEN** each is answered No

#### Scenario: Nothing saved
- **WHEN** the form asks whether they were ever convicted and nothing is saved
- **THEN** the question stays empty and is listed under Needs you

#### Scenario: A relative at another company
- **WHEN** the applicant saved a relative at Globex and Initech's form asks about relatives at Initech
- **THEN** the question is left to the applicant

#### Scenario: The role's tech stack
- **WHEN** Software Work says Yes and a form asks "Do you have professional experience working with the specific language or tech stack for this role?"
- **THEN** it is answered Yes and marked to check

#### Scenario: One named skill
- **WHEN** a form asks about experience with Python alone, or for a number of years
- **THEN** Software Work is not used
