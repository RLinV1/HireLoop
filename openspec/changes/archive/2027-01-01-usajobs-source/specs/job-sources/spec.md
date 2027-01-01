## ADDED Requirements

### Requirement: USAJOBS only with a stack's own key

Each `jobs` round SHALL read USAJOBS' search API for the Pathways students and recent
graduates hiring paths only when the stack sets both `USAJOBS_API_KEY` and
`USAJOBS_EMAIL`, and SHALL add each federal job from the last two weeks with `source`
`usajobs` and its own usajobs.gov page as the link. The live site SHALL NOT read USAJOBS,
whatever is set. Every request SHALL pass the robots.txt check, and a key or email that
could break a request header SHALL NOT be sent.

#### Scenario: No key

- **WHEN** a stack sets no `USAJOBS_API_KEY`
- **THEN** nothing is sent to USAJOBS and no job has `source` `usajobs`

#### Scenario: A stack's own key

- **WHEN** a self-hosted stack sets its own key and email, and USAJOBS lists a Pathways internship posted this week
- **THEN** the Jobs page lists it as an internship with the agency as the company, `source` `usajobs` and the pay it states

#### Scenario: The live site

- **WHEN** the live site's environment holds a USAJOBS key
- **THEN** USAJOBS is not read
