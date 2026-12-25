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
or newest, and paged. Its page links SHALL be numbered, SHALL always include the
first and last page, and SHALL mark the current one.

#### Scenario: Searching
- **WHEN** someone searches "%"
- **THEN** only names holding a "%" match

#### Scenario: Jumping to the last page
- **WHEN** someone is on page 1 of 35
- **THEN** the links read 1 2 3 4 5 … 35 and pressing 35 opens the last page

#### Scenario: In the middle
- **WHEN** someone is on page 18 of 35
- **THEN** the links read 1 … 16 17 18 19 20 … 35 with 18 marked as the current page

#### Scenario: A page past the end
- **WHEN** someone opens page 99 of 35
- **THEN** page 35 opens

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

### Requirement: A signed-in applicant can follow a company
A company's page and its directory card SHALL have a button that follows the
company with one press and unfollows it with one press, and tells screen
readers which it is. The directory SHALL have a Followed filter kept in the
URL. A user SHALL see and change only their own follows.

#### Scenario: Following
- **WHEN** an applicant presses Follow
- **THEN** the button reads Following and the company is under Followed while it has open jobs

#### Scenario: Signed out
- **WHEN** someone signed out opens the directory
- **THEN** no Follow button or Followed filter is shown

### Requirement: A followed company's new job is told once
When a followed company posts a new job that fits the applicant's Job
Preferences, HireLoop SHALL add one notice to the bell, and email it when New
Matches is on. Jobs found in one run at one company SHALL share one notice. A
job that does not fit yet SHALL be checked again while it is on the Jobs page.

#### Scenario: Three new jobs in one run
- **WHEN** a followed company posts three fitting jobs before the next run
- **THEN** one notice lists them

### Requirement: A followed company's job is not told as new when it is not
HireLoop SHALL NOT tell a job that was open before the follow, was already
told, or has a copy (same company, title and place) that was open before the
follow or was told. A job with no posting date SHALL wait for its page to be
read, and SHALL stay silent when it then has none and came with its board's
first read or from no board.

#### Scenario: A relisted job
- **WHEN** an old posting returns under a new link with the same title and place
- **THEN** nothing is sent

#### Scenario: The run repeats
- **WHEN** the notice step runs again
- **THEN** nothing is sent again

#### Scenario: Facts that arrive later
- **WHEN** a job fits only once its page has been read, rounds after it was found
- **THEN** it is told once, on the next run

#### Scenario: A board copy replaces a list copy
- **WHEN** a list's job is found on its board before anyone was told of it
- **THEN** the user hears once, about the open posting

#### Scenario: Preferences change
- **WHEN** the user changes Job Preferences so a job posted since the follow now fits
- **THEN** they are told about it

### Requirement: An applicant can hide a company
A signed-in applicant SHALL be able to hide a company in one press, from a job's menu or the company's page, with an Undo. While it is hidden, its jobs SHALL NOT show on the Jobs page, in search, top matches, Swipe, the daily digest or Auto Apply's matches, under any spelling of its name. Its own page SHALL still list them and say it is hidden. Saved jobs and applications SHALL stay in the Tracker.

#### Scenario: Hide and undo
- **WHEN** the applicant presses Hide This Company in a job's menu, then Undo
- **THEN** the company's jobs leave the list at once, and come back

#### Scenario: A saved job at a hidden company
- **WHEN** the applicant hides a company they saved a job at
- **THEN** the saved job stays in the Tracker

#### Scenario: Show Again
- **WHEN** the applicant presses Show Again beside the company in Settings > Job Preferences
- **THEN** its jobs are listed again
