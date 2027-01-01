## ADDED Requirements

### Requirement: Internships pushed off Jobright's short lists are kept
Each of Jobright's internship lists names only its newest 100 jobs. Each `jobs` round SHALL also read the versions of those lists published since the last round, and two weeks of them while few are stored. An internship SHALL NOT close because newer ones pushed it off its list. A version that cannot be read SHALL NOT stop the round or close a job.

#### Scenario: A busy field between two rounds
- **WHEN** the engineering list adds 150 internships between two rounds
- **THEN** the Jobs page lists all 150 after the next round

#### Scenario: Pushed off the list
- **WHEN** a stored internship is no longer among its list's newest 100
- **THEN** it stays open

#### Scenario: A version cannot be read
- **WHEN** GitHub refuses one past version
- **THEN** the jobs of the other versions are added and no job closes for it

## MODIFIED Requirements

### Requirement: Only a whole list read closes its postings

A list posting SHALL close (`gone_from_board`) only when its list was read whole
and no longer names it. A list that failed or listed nothing SHALL close none.
A Jobright internship SHALL NOT close for leaving its list until it is 120 days old.
A board feed's import SHALL NOT close a list posting.

#### Scenario: A list fails to load
- **WHEN** Jobright's file cannot be read in a round
- **THEN** every open Jobright posting stays open
