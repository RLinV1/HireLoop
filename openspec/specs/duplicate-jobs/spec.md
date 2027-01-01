# duplicate-jobs Specification

## Purpose

How people report copies of one job, and how admins keep one, delete the others and undo it.

## Requirements

### Requirement: People can report duplicate jobs

A signed-in job seeker SHALL be able to pick Report as Duplicate in a job's menu, choose 1 to 10 other jobs that are the same, and add a note of up to 500 characters. The form SHALL first offer the same company's jobs and SHALL search the jobs they can see. One account SHALL have one open report for a job and send at most 20 a day.

#### Scenario: A report is sent

- **WHEN** a person picks the other copies and presses Report
- **THEN** the report is kept and they are told an admin will look at it

#### Scenario: The same job again

- **WHEN** a person reports a job they already have an open report for
- **THEN** it is refused with a sentence that says so

### Requirement: Admins hear about reports

Every admin SHALL get a notification when duplicates are reported, which opens the Duplicates tab. An admin with an unread one SHALL NOT get another.

#### Scenario: Two reports in a row

- **WHEN** two people report jobs before an admin reads the first notification
- **THEN** that admin has one notification

### Requirement: Admins choose which job to keep

The Admin page's Duplicates tab SHALL list open reports with each job's title, company, place, site and how many people track it. The admin SHALL choose one to keep. The others SHALL be deleted for everyone, and every application, its events, answers and documents SHALL move to the kept job. A person with both SHALL keep one application, at the further stage with both notes. Not Duplicates SHALL close the report and change no job.

#### Scenario: The other copy is deleted

- **WHEN** an admin picks a job to keep and presses Delete the Other
- **THEN** the other leaves every list, people who tracked it track the kept job, and the report is settled

#### Scenario: The deleted copy is scraped again

- **WHEN** a company's board or a public list still names the deleted copy
- **THEN** it stays deleted, and its link leads to the kept job

#### Scenario: A choice that would lose the job

- **WHEN** an admin keeps a closed or hand-added job over an open listed one, or picks a company's own posting
- **THEN** it is refused with the reason and nothing changes

#### Scenario: Someone is applying to it

- **WHEN** another person started or filled an application to the copy within the last hour
- **THEN** it is refused and the admin is told to try again in an hour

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

### Requirement: A deleted duplicate can be restored

The Duplicates tab SHALL list deleted copies, and an admin SHALL be able to restore one for 90 days. The job SHALL come back as it was, and each person SHALL have their own applications again, with changes made since kept. A copy whose kept job was itself deleted later SHALL be restored only after that one.

#### Scenario: A mistake is undone

- **WHEN** an admin presses Restore
- **THEN** both jobs are listed again and a person who had applied to both has both applications

#### Scenario: Work done after the merge

- **WHEN** a person moved the joined application to another stage before the restore
- **THEN** that stage stays

### Requirement: Only admins merge and restore

The API SHALL refuse anyone who is not an admin.

#### Scenario: Someone who is not an admin

- **WHEN** any other user asks the API to merge, restore or list reports
- **THEN** the API refuses

### Requirement: A SmartRecruiters form joins the job it belongs to
When a person tracks one listed job and a SmartRecruiters form of the same company and title, HireLoop SHALL keep the listed job and move the form's application to it. It SHALL do so when the form is added, and in a jobs round for a pair already tracked that nobody worked on in the last hour. With no such job, or more than one, both SHALL stay. An admin SHALL be able to restore a joined form, and it SHALL NOT be joined again.

#### Scenario: A listed job's own form is filled
- **WHEN** a person who tracks "Computer Associate - Software - Level I" at City of New York fills that company's form titled "Computer Associate (Software), Level I"
- **THEN** the Tracker shows one job, the listed one

#### Scenario: Another level
- **WHEN** the form's title says Level II
- **THEN** it is tracked as a job of its own

#### Scenario: A pair tracked before
- **WHEN** a jobs round runs an hour after the last work on either copy
- **THEN** the two applications become one on the listed job
