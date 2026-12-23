# company-directory Specification

## Purpose
Let applicants browse the companies that have open job postings, open one to see
its postings, and find people to contact there.

## Requirements

### Requirement: The directory lists companies with listed job postings
HireLoop SHALL list every company with at least one posting the Jobs page
lists now, with its name, logo, open job count and newest posting date.
Spellings that differ only in case, punctuation or an ending such as "Inc."
SHALL be one company under its most common spelling. The list SHALL be
searchable by part of the name, sortable by openings, name or newest, and
paged. A name with no
Latin letters or digits SHALL NOT be in the directory. The list MAY lag the
job postings: a change to them shows within about a minute, and a posting that
only ages out of the two weeks within an hour.

#### Scenario: Two spellings
- **WHEN** open postings name "Acme, Inc." and "ACME"
- **THEN** one company is listed with both counted

#### Scenario: A company with only old or closed postings
- **WHEN** a company's postings are all closed or older than the Jobs page's two weeks
- **THEN** it is not listed and its page is not found

#### Scenario: Searching
- **WHEN** someone searches "%"
- **THEN** only names holding a "%" match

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
