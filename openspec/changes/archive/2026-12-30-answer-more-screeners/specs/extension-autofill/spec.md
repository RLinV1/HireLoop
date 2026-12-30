## ADDED Requirements

### Requirement: Screening questions come from the saved Screener Facts
A fill SHALL answer a yes or no screening question about relatives at the company, a relative in public office, government work, agreements with an employer, other offers, a referral, being asked to leave a job, outside work or a criminal record only from the applicant's saved Screener Facts. With no saved fact it SHALL leave the question empty.

#### Scenario: None of these apply
- **WHEN** the applicant saved No to every Screener Fact and a form asks whether they have a relative at the company, a contract that limits them, or a conviction
- **THEN** each is answered No

#### Scenario: Nothing saved
- **WHEN** the form asks whether they were ever convicted and nothing is saved
- **THEN** the question stays empty and is listed under Needs you

#### Scenario: A relative at another company
- **WHEN** the applicant saved a relative at Globex and Initech's form asks about relatives at Initech
- **THEN** the question is left to the applicant

### Requirement: A saved Yes to a screening question is the applicant's to check
A fill SHALL mark a screening answer from a saved Yes to check, and SHALL leave a criminal record question to the applicant when their saved answer is Yes. It SHALL NOT use the Screener Facts for a question that is worded the other way round, asks about arrests or pending charges, or asks for consent.

#### Scenario: A saved criminal record
- **WHEN** the applicant saved Yes for a criminal record and the form asks about convictions
- **THEN** the question stays empty and is listed under Needs you

### Requirement: Not Specified is a way to decline
When the applicant saved that they decline, a fill SHALL pick an option worded "Not Specified", "Not Disclosed" or "Undisclosed". When a list has no way to decline, the panel SHALL say so and SHALL NOT pick another answer.

#### Scenario: Ethnicity with Not Specified
- **WHEN** the saved race is declined and the list offers "Not Specified (United States of America)"
- **THEN** that option is picked

### Requirement: A list button that opens slowly is still answered
A fill SHALL wait about three seconds more for the first list button on a page that shows no options before it leaves the question to the applicant.

#### Scenario: Options appear after two seconds
- **WHEN** "Are you at least 18 years old?" opens its options two seconds after the press
- **THEN** the saved answer is picked
