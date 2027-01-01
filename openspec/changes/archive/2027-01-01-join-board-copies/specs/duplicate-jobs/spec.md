## ADDED Requirements

### Requirement: Copies on two of a company's boards join by themselves

After each round's board reads, two open postings from company job boards SHALL become one job when they share a posting number on one site, or when they are on two boards of one company with the same title, the same place and dates within 3 days. Two posting numbers on one Workday site SHALL stay two jobs, and a group where one board holds two of the postings SHALL stay whole. The kept job SHALL be the one with a description, else the one stored first.

#### Scenario: A campus board lists the main board's job

- **WHEN** a company's main board and campus board list one internship with the same title and office
- **THEN** the Jobs page shows it once, and people who tracked the copy track the kept job

#### Scenario: Several openings on one board

- **WHEN** one board lists four postings with one title and place
- **THEN** all four stay

### Requirement: A join by the board copies pass can be undone

A join SHALL work as an admin's merge with no admin, so applications move, the copy stays closed on later reads and an admin can restore it from the Duplicates tab. A pair an admin restored, or marked Not Duplicates, SHALL NOT be joined again.

#### Scenario: An admin restores a join

- **WHEN** an admin restores a copy the pass joined
- **THEN** both jobs stay listed after later rounds
