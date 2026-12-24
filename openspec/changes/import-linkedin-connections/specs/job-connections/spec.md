## ADDED Requirements

### Requirement: An applicant imports their own LinkedIn connections file
A signed-in applicant SHALL be able to upload the Connections.csv LinkedIn gives
them, replace it, and remove it. The file SHALL be at most 5 MB and 30,000
connections. HireLoop SHALL store each person's name, www.linkedin.com profile
address, company, position and connection date, and SHALL NOT store their email
address.

#### Scenario: A file that is not the export
- **WHEN** the applicant uploads another file over an earlier import
- **THEN** it is refused with a message naming Connections.csv and the earlier import stays

#### Scenario: Removing the import
- **WHEN** the applicant presses Remove All and confirms
- **THEN** every imported connection is deleted

### Requirement: The upload is a drop area that refuses a wrong file
The upload SHALL be a drop area that also opens the file picker by click, tap,
Enter or Space. A wrong type, a .zip, more than one file or a file over 5 MB
SHALL be refused with a message before anything is uploaded, and a file dropped
beside the area SHALL NOT be opened by the browser.

#### Scenario: Dropping LinkedIn's .zip
- **WHEN** the applicant drops the downloaded .zip on the area
- **THEN** they are told to unzip it and choose Connections.csv, and nothing is uploaded

### Requirement: Imported connections are private to the applicant
HireLoop SHALL NOT open or read LinkedIn, log the imported details or send them
to a model or another server. Another account SHALL NOT read them, and deleting
the account SHALL delete them.

#### Scenario: Another applicant
- **WHEN** a second applicant asks for connections at the same company
- **THEN** none of the first applicant's are listed

### Requirement: Possible Connections names the people the applicant knows first
Where a job's Possible Connections shows, the web app SHALL first list the
imported people whose company matches the job's company by the folded company
name (case, punctuation and endings like "Inc." ignored), at most 10 with a
count of the rest, each name linking to their profile. A near name SHALL NOT
match.

#### Scenario: The same company written two ways
- **WHEN** the job's company is "Acme" and an imported person works at "Acme, Inc."
- **THEN** that person is listed under People You Know at Acme

#### Scenario: Names that differ only in other letters
- **WHEN** the job's company is "ABC 商事" and an imported person works at "ABC 銀行"
- **THEN** that person is not listed

#### Scenario: A near name
- **WHEN** the job's company is "Acme" and an imported person works at "Acme Labs"
- **THEN** that person is not listed

### Requirement: A company page names the people the applicant knows there
A company's Possible Connections SHALL list the signed-in applicant's imported
people who work there under any spelling of the company's name, as on a job.
A signed-out visitor and another applicant SHALL get none of them.

#### Scenario: A company written two ways
- **WHEN** the company is listed as "Acme" and "ACME, Inc." and an imported person works at either
- **THEN** that person is listed on the company page

### Requirement: Possible Connections says how to import when nothing is imported
A signed-in applicant with no imported connections SHALL see one link to the
import in Possible Connections. Others SHALL NOT see it.

#### Scenario: Nothing imported
- **WHEN** an applicant with no import opens a job or company page
- **THEN** Possible Connections links to Settings > Integrations once

#### Scenario: Imported, but nobody there
- **WHEN** an applicant with an import knows no one at the company
- **THEN** no import link is shown
