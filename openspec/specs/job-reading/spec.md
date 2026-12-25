# job-reading Specification

## Purpose

What HireLoop reads from a job posting and shows about it: its stage, its place and the years of experience it asks for.

## Requirements

### Requirement: Co-op titles are internships
A title naming "co-op", "coop" or their plurals SHALL be read as an internship.

#### Scenario: Plural
- **WHEN** a posting is titled "Software Engineering Co-ops"
- **THEN** it is kept as an internship

### Requirement: A work model is not a place
The Jobs page SHALL NOT show a stored location that is only "In-Office",
"In Person", "On-site", "Office" or "Hybrid" as the job's place. It SHALL show
it as the job's work style when the posting has none. "Remote" stays: it says
the job can be done from anywhere.

#### Scenario: In-Office
- **WHEN** a stored posting's location is "In-Office"
- **THEN** the job has no location

### Requirement: Office codes show the city
A location written as a country code, a city of that country and a site name
SHALL show the city, with its state for a US city.

#### Scenario: Abroad
- **WHEN** a location is "PL-Warsaw-Lixa C"
- **THEN** the card shows "Warsaw"

#### Scenario: Not a city of that country
- **WHEN** the middle part is not a city of the coded country
- **THEN** the location shows as written

### Requirement: Years of experience are said once
The job's page SHALL NOT add its own years line when a requirement that is not
only preferred already starts at the same number of years.

#### Scenario: A range from zero
- **WHEN** a requirement reads "0-10+ years of experience" and the minimum is 0
- **THEN** no "0+ years" line is added

### Requirement: A job's page lists similar jobs
A job's page SHALL end with up to four jobs like it, closest first, picked by
role, title and job type without a model or any AI set up. It SHALL list only
jobs the Jobs page would list, leave out postings with the same company and
title, and show at most two from one company. The section SHALL be hidden when
it has nothing to show, and SHALL NOT delay the rest of the page.

#### Scenario: Words that only say who a job is for
- **WHEN** two titles share only words such as "Intern" or "Summer 2027"
- **THEN** they do not count as alike

#### Scenario: Close jobs
- **WHEN** a visitor opens a job and other listed jobs have a close title, or the same role and a related title
- **THEN** the page lists up to four of them under "Similar Jobs"

#### Scenario: Nothing close
- **WHEN** no listed job is close enough
- **THEN** the page has no "Similar Jobs" section

#### Scenario: No AI set up
- **WHEN** the stack has no embedding model and no language model
- **THEN** the list is the same

#### Scenario: Signed in
- **WHEN** an applicant has saved or applied to a similar job, or hidden its source
- **THEN** it is not in their list, and other visitors still see it
