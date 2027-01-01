# duplicate-jobs Specification

## Purpose

How people report copies of one job, and how admins keep one, delete the others and undo it.

## Requirements

### Requirement: Admins hear about reports

Every admin SHALL get a notification when a job is reported, which opens the Job Reports tab. An admin with an unread one SHALL NOT get another.

#### Scenario: Two reports in a row

- **WHEN** two people report jobs before an admin reads the first notification
- **THEN** that admin has one notification

### Requirement: Admins choose which job to keep
The Admin page's Job Reports tab SHALL list open reports with their reason and each job's title, company, place, site and how many people track it. For duplicates the admin SHALL select the job to keep, starting from the reporter's pick, and confirm once. The buttons SHALL name keeping, not deleting. Not Duplicates, or Mark as Reviewed for another reason, SHALL close the report and change no job.

#### Scenario: The other copy is deleted
- **WHEN** an admin selects a job, presses Keep This Job and confirms
- **THEN** the other leaves every list, people who tracked it track the kept job, and the report is settled

#### Scenario: The admin is not sure
- **WHEN** an admin presses Cancel at Are You Sure?
- **THEN** nothing changes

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

### Requirement: Several openings of one job are one card

When one board lists one job several times, with the same company, title and place, the postings SHALL stay separate jobs, and the Jobs page SHALL draw them as one card with the number of openings. The card SHALL let the person open each opening's own page, with its date and posting number, and its buttons SHALL act on the one opening it shows. Counts and Load More SHALL still count postings. An opening the person saved, applied to or marked Not Interested SHALL leave the card's count.

#### Scenario: A board lists four openings

- **WHEN** one board lists four postings with one title and one place
- **THEN** the Jobs page shows one card with 4 Openings, and each of the four opens from it

#### Scenario: The person saves the opening on the card

- **WHEN** the person saves the opening a card shows, and another opening of it is on the page
- **THEN** that other opening becomes the card, with one fewer opening

#### Scenario: Another board or another place

- **WHEN** a company lists a job with the same title on another of its boards, or in another place
- **THEN** each is its own card

### Requirement: A deleted duplicate can be restored
The Job Reports tab SHALL list deleted copies, and an admin SHALL be able to restore one for 90 days. The job SHALL come back as it was, and each person SHALL have their own applications again, with changes made since kept. A copy whose kept job was itself deleted later SHALL be restored only after that one.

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

### Requirement: People can report a job
A signed-in job seeker SHALL be able to report a job from a button on its page and from its menu on the Jobs page. They SHALL pick a reason: a duplicate, no longer open, a link that doesn't work, wrong details, a scam or misleading, or something else. A note of up to 500 characters SHALL be optional, and required for something else. A duplicate report SHALL name 1 to 10 other jobs.

#### Scenario: A duplicate is reported
- **WHEN** a person picks Duplicate of Another Job, picks the other copies and presses Send Report
- **THEN** the report is kept, they are told an admin will look at it, and both jobs stay

#### Scenario: Another reason
- **WHEN** a person picks Something Else
- **THEN** Send Report waits until they write a note

### Requirement: A report changes nothing by itself
A report SHALL change no job and no application. One account SHALL have one open report for a job and send at most 20 a day.

#### Scenario: The same job again
- **WHEN** a person reports a job they already have an open report for
- **THEN** it is refused with a sentence that says so

### Requirement: The other copy is easy to find
The duplicate search SHALL first offer the same company's jobs and jobs with the same title at any company, closest title first. A search SHALL match titles, companies and places, allow a small typo, and find a job by its pasted link. Each result SHALL show its company, place, site and posting date. It SHALL offer only jobs the person can see.

#### Scenario: The copy names the company differently
- **WHEN** a person reports a Venmo job that PayPal also lists under the same title
- **THEN** PayPal's job is offered before they type

#### Scenario: A link is pasted
- **WHEN** a person pastes the other posting's link
- **THEN** that job is the result

### Requirement: Picked Tracker rows can be reported as copies
With 2 to 11 rows picked in the Tracker, someone who is not an admin SHALL get Report Duplicates, where they pick the job to keep and may add a note. It SHALL send a report and change nothing.

#### Scenario: Two rows are reported
- **WHEN** a person picks two rows, selects the job to keep and presses Send Report
- **THEN** both applications stay, and admins see the report with that job marked as the reporter's pick

### Requirement: The kept job takes over everything
When an admin confirms, the other copies SHALL be deleted for everyone, and every application, its events, answers and documents SHALL move to the kept job. A person with both SHALL keep one application, at the further stage with both notes.

#### Scenario: One person had both
- **WHEN** a person saved one copy and applied to the other
- **THEN** they keep one application, marked applied, with both notes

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

### Requirement: Admins can close a job for everyone
An admin SHALL be able to close jobs from a job's page, from picked Tracker rows and from a report, after confirming on the first two. A closed job SHALL leave the Jobs page, its trackers SHALL keep their applications, and its open reports other than duplicate ones SHALL be settled. No later scrape or list read SHALL open it. The message SHALL offer Undo. The API SHALL refuse anyone who is not an admin.

#### Scenario: A list still names the job
- **WHEN** an admin closes a job and the next round reads a list that names it
- **THEN** the job stays closed

#### Scenario: The admin changes their mind
- **WHEN** an admin presses Undo
- **THEN** the job is open again

### Requirement: A Tracker row can be reported
With one row picked in the Tracker, a person SHALL get Report Job, with the same reasons as on the job's page.

#### Scenario: The job has closed
- **WHEN** a person picks one row, presses Report Job, picks No Longer Open and sends it
- **THEN** admins see the report and the application stays
