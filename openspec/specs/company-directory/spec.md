# company-directory Specification

## Purpose
Let applicants browse the companies that have open job postings, open one to see
its postings, and find people to contact there.

## Requirements

### Requirement: The directory lists companies with listed job postings
HireLoop SHALL list every company with at least one posting the Jobs page
lists now, with its name, logo, open job count and newest posting date.
Spellings that differ only in case, punctuation or an ending such as "Inc."
SHALL be one company under its most common spelling. A name with no
Latin letters or digits SHALL NOT be in the directory.

#### Scenario: Two spellings
- **WHEN** open postings name "Acme, Inc." and "ACME"
- **THEN** one company is listed with both counted

#### Scenario: A company with only old or closed postings
- **WHEN** a company's postings are all closed or older than the Jobs page's two weeks
- **THEN** it is not listed and its page is not found

### Requirement: The directory can be searched, sorted and paged
The list SHALL be searchable by part of the name, sortable by openings, name
or newest, and paged.

#### Scenario: Searching
- **WHEN** someone searches "%"
- **THEN** only names holding a "%" match

### Requirement: The directory keeps up with the job postings
The list MAY lag the job postings. A change to them SHALL show within about a
minute, and a posting that only ages out of the two weeks within an hour.

#### Scenario: A posting ages out
- **WHEN** a company's only posting passes two weeks and nothing else changes
- **THEN** the company leaves the list within an hour

### Requirement: A company page shows its openings and connections
A company's page SHALL show its name, logo, website link when known, open job
count, its openings as the Jobs page draws them (same filters, paging, save
and apply), and Possible Connections. Only signed-in seekers reach it, as the
Jobs page.

#### Scenario: A saved job
- **WHEN** a signed-in applicant saved one of the company's jobs
- **THEN** it is not in the openings, as on the Jobs page

#### Scenario: From a job page
- **WHEN** a job's company has listed postings
- **THEN** the company name on the job page links to its company page

### Requirement: Company cards fit a phone
The Companies page SHALL keep every card inside the page's margins at phone width and shorten a name too long to fit.

#### Scenario: A long company name on a phone
- **WHEN** a company's name is wider than a phone's screen
- **THEN** the name is cut short and every card ends at the page's right margin

### Requirement: A company's job filters sit in a row
A company's page SHALL lay its job filters side by side, wrapping onto another line only when the page is too narrow for them.

#### Scenario: Filters on a desktop
- **WHEN** a person opens a company's page on a desktop
- **THEN** Location, Role, Workplace and Job Type are on one line
