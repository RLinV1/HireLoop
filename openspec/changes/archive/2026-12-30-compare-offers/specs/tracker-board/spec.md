## ADDED Requirements

### Requirement: Offers are compared side by side
The website SHALL show every application at Offer side by side, soonest day to answer first, with the base pay for each year or hour, bonus, location, start date, day to answer by and notes the applicant typed. The Tracker SHALL link to it while there is an offer. The next day to answer by SHALL show on Home, on the application's timeline and in the Calendar, only while the application is at Offer. Only the applicant SHALL see what they typed.

#### Scenario: Two offers
- **WHEN** two applications are at Offer and the applicant opens Compare Offers
- **THEN** both show side by side with the same fields in the same order

#### Scenario: The day to answer is near
- **WHEN** an offer has a day to answer by that has not passed
- **THEN** Home names the employer and the day

#### Scenario: The offer is turned down
- **WHEN** the applicant moves the application to Rejected
- **THEN** its day to answer by leaves Home, the timeline and the Calendar
