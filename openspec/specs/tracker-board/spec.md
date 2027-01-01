# tracker-board Specification

## Purpose

Show the applicant's tracked applications as a board with one column per stage,
and let them move an application between stages by dragging its card.

## Requirements

### Requirement: The Tracker has a Board View
The Tracker SHALL open on List View and offer Board View and Card View beside
it. Board View SHALL have one column per stage from In Progress to Rejected.
The search, filters and sort SHALL apply to it. A card SHALL show the job's
title in at most two lines and SHALL keep the whole title as its link's name
and tooltip. A long title that ends in parentheses SHALL show that ending on
its own second line.

#### Scenario: Opening the Tracker
- **WHEN** the applicant opens the Tracker from the sidebar
- **THEN** the applications show in List View

#### Scenario: Switching to the board
- **WHEN** the applicant picks Board View or opens `/applications?view=board`
- **THEN** each application shows as a card in its stage's column

#### Scenario: Two jobs with nearly the same title
- **WHEN** two jobs at one company differ only in the parentheses that end a long title
- **THEN** each card shows the start of its title on one line and the start of its own ending on the next

#### Scenario: A narrow screen
- **WHEN** the columns are wider than the screen
- **THEN** the board scrolls sideways inside itself and the page does not

### Requirement: A move that can't be saved goes back
When a move can't be saved, the board SHALL put the card back in its column
and SHALL say the stage was not changed.

#### Scenario: The connection drops
- **WHEN** the save does not reach the server
- **THEN** the card is back in its old column and a message says why

### Requirement: In Progress holds every job not applied to yet
The Tracker SHALL show a saved job, a form started with the extension and a
job in Auto Apply as In Progress, and SHALL have no Saved stage.

#### Scenario: Saving a job
- **WHEN** the applicant saves a job on the Jobs page
- **THEN** the Tracker shows it in In Progress

#### Scenario: A job in Auto Apply
- **WHEN** the applicant queues a job for Auto Apply
- **THEN** the Tracker shows it in In Progress until it is applied to

#### Scenario: An old link to Saved
- **WHEN** the applicant opens `/applications?stage=saved`
- **THEN** the In Progress jobs show

### Requirement: Applications are selected and deleted together
Board View and List View SHALL let the applicant select applications, and Board View SHALL select every shown application in a column with one press. The selection SHALL offer Status and Delete at every stage. Delete SHALL ask first, then remove the applications with their events and answers, and SHALL keep the resumes sent. HireLoop SHALL NOT offer a deleted job that was applied to as a match or queue it in a batch.

#### Scenario: Selecting a column
- **WHEN** the applicant presses the box in the Applied column's header
- **THEN** every shown card in Applied is selected and no other is

#### Scenario: Deleting an application
- **WHEN** the applicant selects an applied job, presses Delete and confirms
- **THEN** it leaves the Tracker, and the resume sent stays in Documents

#### Scenario: Never applying twice
- **WHEN** a deleted job the applicant had applied to is still open and fits them
- **THEN** Swipe and Start Auto Apply leave it out, and the applicant can still queue it by hand

### Requirement: A card moves to any stage at once
Dropping a card on any other column, In Progress included, SHALL save that
stage at once, with no confirmation, and keep the job's applied date, sent
resume and events. On a touch screen every card SHALL also carry the stage menu
with every stage; elsewhere the application's own page carries it. Each move
SHALL offer Undo.

#### Scenario: A drop on Interviewing
- **WHEN** the applicant drags an applied card to Interviewing
- **THEN** it moves there, the stage is saved and Undo is offered

#### Scenario: A drop back on In Progress
- **WHEN** the applicant drags an applied card to In Progress
- **THEN** it moves there at once, with no question, and Undo is offered

#### Scenario: The stage menu
- **WHEN** the applicant, on a touch screen, picks In Progress from an applied card's stage menu
- **THEN** the card moves to In Progress and keeps its sent resume

#### Scenario: A computer with a mouse
- **WHEN** the board is open on a screen used with a mouse
- **THEN** its cards show no stage menu

### Requirement: An application's page has a tab for each part
An application's page SHALL show tabs between the job's header and the content: Progress, Events, Answers, Interview Prep while interviewing, Job Description and Connections. Progress SHALL open first. Each tab SHALL have its own address and open without a new page load.

#### Scenario: A tab is opened
- **WHEN** the user presses Events
- **THEN** the whole timeline shows, with the events to add and delete

#### Scenario: The tab is shared
- **WHEN** the user reloads the page on Answers
- **THEN** Answers is still open

### Requirement: Progress shows the other tabs in short
Progress SHALL show where the application stands in one short line with its stage menu, then the notes, then the latest events, how many answers and which files were sent, and up to three connections. Each SHALL have View All, which opens its tab. The links that find people SHALL be on Connections only.

#### Scenario: More than fits
- **WHEN** an application has five connections
- **THEN** Progress shows three and says 2 more, and View All opens Connections

#### Scenario: Nobody known yet
- **WHEN** HireLoop knows nobody at the company but has links that find people
- **THEN** Progress says so and points to Connections

### Requirement: A job with no description is not called closed

The application page's Job Description tab SHALL say the posting has closed only when the tracker knows it closed. A job that has no description and was never known closed SHALL say HireLoop doesn't have its description and link to the posting.

#### Scenario: Tracked job with no description

- **WHEN** the user opens the application of a job the extension tracked, whose posting is open
- **THEN** the Job Description tab says HireLoop doesn't have the description, with a link to open the posting, and the header status is Open

#### Scenario: Closed posting

- **WHEN** the tracker marks the posting closed
- **THEN** the Job Description tab says the posting has closed

### Requirement: "Did You Apply?" closes once the submit is seen
While "Did You Apply?" is open and the page is visible, the web app SHALL check whether the job is marked applied, and SHALL close the popup and say so when it is. The user SHALL still be able to answer it by hand.

#### Scenario: The extension reports the submit
- **WHEN** the popup is open and the extension marks the job applied
- **THEN** the popup closes without a press and the job shows as applied

#### Scenario: Nothing was submitted
- **WHEN** the popup is open and the job is not marked applied
- **THEN** the popup stays open

### Requirement: The page scrolls with the pointer over the board
A vertical wheel or trackpad scroll over the board SHALL scroll the page.

#### Scenario: A column taller than the window
- **WHEN** the pointer is over a card and the applicant turns the mouse wheel
- **THEN** the page scrolls to the cards below

### Requirement: A meeting link is only a web address

An event's Join Meeting link SHALL be drawn only when its stored address is http or https.

#### Scenario: A stored meeting address that is not a web one

- **WHEN** an event's meeting address reads `javascript:alert(1)`
- **THEN** the application's page and the Calendar show the event with no Join Meeting link

### Requirement: The Tracker exports the shown applications as CSV
The Tracker SHALL offer Export CSV, which downloads `hireloop-applications-YYYY-MM-DD.csv` with the columns Company, Title, Location, Stage, Saved, Applied, Link, Resume Sent and Notes for the applications the search and filters show, in the layout's order. The file SHALL be UTF-8 with a byte order mark, with CRLF rows and RFC 4180 quoting. Dates SHALL be YYYY-MM-DD in the viewer's time zone. Link SHALL hold only the employer's http or https link of an open posting.

#### Scenario: Export a filtered list
- **WHEN** the user filters the Tracker and presses Export CSV
- **THEN** the file holds only the shown applications, in the order shown

#### Scenario: A cell that looks like a formula
- **WHEN** a cell starts with =, +, -, @, a tab or a carriage return
- **THEN** it is written with a leading single quote

#### Scenario: Nothing shown
- **WHEN** no application is shown
- **THEN** Export CSV is disabled and its accessible name says no applications are shown

### Requirement: Apply Now puts the job in progress

The web app SHALL put a job In Progress on the signed-in applicant's Tracker when they press Apply Now, Apply Manually or Tailor's link to the application. It SHALL never move back a job that is past saved.

#### Scenario: Applying to a new job

- **WHEN** the applicant presses Apply Now on a job that is not on their Tracker, or is saved
- **THEN** the posting opens in a new tab and the job is In Progress on the Tracker

#### Scenario: A job further on

- **WHEN** the job is queued, applied or later
- **THEN** pressing Apply Now leaves its stage as it is

#### Scenario: The question stays open

- **WHEN** the applicant presses Apply Now on a card in the Jobs list
- **THEN** the card stays while Did You Apply? is open, and leaves the list when it closes

### Requirement: A quiet application gets one follow-up suggestion
Home and the Tracker SHALL suggest a follow-up for an application that has been in Applied for the chosen number of days (14 unless changed, 0 for off) and at most 90, with no event added or dated since it was sent. HireLoop SHALL send nothing for the user. A suggestion that was dismissed, or whose note was copied, SHALL NOT be made again.

#### Scenario: Two weeks without news
- **WHEN** an application was sent 14 days ago and has no event since
- **THEN** Home and the Tracker name it and offer Add Follow-Up, Write Note and Dismiss

#### Scenario: Dismissed
- **WHEN** the user presses Dismiss
- **THEN** that application is not suggested again, on any device

#### Scenario: The note
- **WHEN** the user presses Write Note
- **THEN** a short note with the job, the company, the day it was sent and the user's name opens to edit and copy, and nothing is sent

#### Scenario: Turned off
- **WHEN** the user picks Off in Settings > Notifications
- **THEN** no follow-up is suggested

### Requirement: A job is added by its link
The Tracker SHALL offer Add Job, which takes a job's link, title and company and an optional description of at most 60,000 characters, and puts the job on the user's Tracker. HireLoop SHALL NOT open the link. A job already on the Tracker SHALL keep its stage and SHALL NOT be added twice.

#### Scenario: A job HireLoop does not list
- **WHEN** the user adds a link HireLoop does not list
- **THEN** the job shows in In Progress with the company and title they typed, and on no other user's Tracker or Jobs page

#### Scenario: A job already tracked
- **WHEN** the user adds the link of a job they applied to
- **THEN** it stays in Applied and HireLoop says it is already on the Tracker

### Requirement: An added job's description belongs to the user who sent it
HireLoop SHALL keep the description on the sender's own application as plain text and SHALL NOT show it to another user or use it in another user's AI prompts. A description sent again SHALL replace the user's own; an add without one SHALL keep it. A posting that has its own description SHALL keep using that one.

#### Scenario: Two users add the same link
- **WHEN** one user adds a link with a description and another adds the same link without one
- **THEN** the second user sees no description

#### Scenario: Reading it back
- **WHEN** the user opens the application of an added job with a description
- **THEN** the Overview tab shows it as plain text, with any HTML in it shown as typed

### Requirement: An added job can be tailored to and scored
A job the user added SHALL offer Tailor My Resume until they apply, and the ATS Score. Both SHALL read the title, company and description that user sent, and SHALL NOT read or share another user's. Keywords read from it SHALL be kept for that user only. Its job page link SHALL open the user's application.

#### Scenario: Tailoring to an added job
- **WHEN** a user presses Tailor My Resume on a job they added with a description
- **THEN** the keywords come from their description and the tailored resume names the company and title they typed

#### Scenario: Two users added the same link
- **WHEN** another user added the same link with a different title and description
- **THEN** neither user's tailoring, score or resume card shows the other's text

#### Scenario: The job was removed from the Tracker
- **WHEN** a user removes an added job they tailored a resume to
- **THEN** the resume stays and its card names no job

### Requirement: The resume sent can be selected later
For a job applied to, the Tracker SHALL let the user select the resume they sent, or change the one recorded, from the resumes they have or a new upload. The stage and the applied date SHALL NOT change. Nothing SHALL be picked at first when no resume is recorded.

#### Scenario: No resume recorded
- **WHEN** an application in Applied has no resume recorded and the user selects one and saves
- **THEN** the application names that resume, and its stage and applied date stay

#### Scenario: The wrong resume
- **WHEN** the user presses Change Resume on the application's page and saves another resume
- **THEN** the page shows the new one, dated the day they applied

#### Scenario: A job not applied to
- **WHEN** a job is In Progress
- **THEN** no resume can be selected for it

### Requirement: An application links back to its site
The Tracker's list, its cards and the page of a job applied to SHALL link to the job's application site in a new tab, for an http or https address only. A closed posting SHALL keep its link.

#### Scenario: Open the application again
- **WHEN** the user presses Open on an application
- **THEN** the job's application site opens in a new tab

### Requirement: A connected extension answers for the applicant
When the HireLoop extension is installed and signed in, Apply Now, Apply Manually and Tailor's Open Application SHALL NOT ask "Did You Apply?". The job SHALL go In Progress, and the page SHALL say so when the extension marks it applied. The applicant SHALL still be able to mark it by hand.

#### Scenario: Apply Now with the extension
- **WHEN** an applicant whose extension is signed in presses Apply Now
- **THEN** the posting opens, the job is In Progress and no popup asks anything

#### Scenario: No extension
- **WHEN** the extension is missing or signed out
- **THEN** "Did You Apply?" opens behind the posting as before

### Requirement: Application changes made elsewhere show without a reload
While a signed-in page is visible, the website SHALL read the person's application stages again when the tab is shown and at least every 15 seconds, and SHALL update the job lists and the pages that show applications. A failed read SHALL change nothing, and an answer asked for before the person's own change SHALL NOT undo that change.

#### Scenario: The extension submits a queued job
- **WHEN** the Jobs page shows a job as Queued, the extension submits it in another tab, and the person comes back
- **THEN** the job leaves the Jobs page without a reload

#### Scenario: The Tracker is open beside it
- **WHEN** the Tracker is visible in one window while a job is submitted in another
- **THEN** the job shows as Applied within about 15 seconds

#### Scenario: The server can't be reached
- **WHEN** the read fails
- **THEN** every job keeps the stage it shows

### Requirement: Offers are compared side by side
The website SHALL show every application at Offer side by side, soonest day to answer first, with the base pay for each year or hour, bonus, location, start date, day to answer by and notes the applicant typed. The Tracker SHALL link to it while there is an offer. The next day to answer by SHALL show on Home, on the application's timeline and in the Calendar, only while the application is at Offer. Only the applicant SHALL see what they typed.

#### Scenario: Two offers
- **WHEN** two applications are at Offer and the applicant opens Compare Offers
- **THEN** both show side by side with the same fields in the same order

#### Scenario: The day to answer is near
- **WHEN** an offer has a day to answer by that has not passed
- **THEN** Home names the employer and the day

#### Scenario: The offer is turned down
- **WHEN** the applicant moves the application to Rejected
- **THEN** its day to answer by leaves Home, the timeline and the Calendar

### Requirement: Notes on an application
An application's page SHALL have a Notes box for up to 5,000 characters of plain text, saved while the person types and when they leave the box. A save that fails SHALL say so and keep the text, with Try Again. Only the applicant SHALL see the notes. Deleting the application SHALL delete them.

#### Scenario: Write a note
- **WHEN** the person types in Notes and stops
- **THEN** the note is saved with no button to press, and it is there when they come back

#### Scenario: The save fails
- **WHEN** the server cannot be reached
- **THEN** the text stays in the box and the page offers Try Again

### Requirement: Applications can be imported from a CSV
The Tracker SHALL import a CSV of up to 500 rows. It SHALL match the company, title, link, stage and applied date columns, let the person change the match, and show each row before adding any. A row with no company, title or web link, one already on the Tracker and one listed twice SHALL be left out with the reason. An application past saved SHALL keep its stage. The file SHALL be read in the browser only.

#### Scenario: Import from another tracker
- **WHEN** the person picks a CSV whose columns are Company Name, Job Title, Job URL, Status and Applied Date, and confirms
- **THEN** each row with a link is on the Tracker at its stage with its applied date

#### Scenario: The same file again
- **WHEN** the person imports a file they already imported
- **THEN** its rows are shown as already on the Tracker and nothing changes

#### Scenario: The daily limit is reached
- **WHEN** the import passes the day's limit part way
- **THEN** it stops, says how many rows were not tried, and the same file can be imported again later

### Requirement: Selected applications change in one request
Status and Delete on a selection SHALL send the selected applications together, up to 200 in a request, and SHALL say how many could not be changed. The others SHALL still change.

#### Scenario: Fifty rows move
- **WHEN** the applicant selects 50 applications and picks Interviewing
- **THEN** one request moves them

#### Scenario: One row is gone
- **WHEN** one of the selected applications no longer exists
- **THEN** the others move, and the message says one could not be moved

### Requirement: Tracker events and emails come in pages
The API SHALL answer an applicant's tracker events and emails newest first, 50 at a time unless asked for fewer or up to 100, and SHALL take the last one read to answer the next page. It SHALL answer the number of emails and of unread emails apart from the page. The Tracker SHALL still show every event. The Inbox SHALL show Load More while there are more emails.

#### Scenario: A long history
- **WHEN** an applicant has more than 100 events on the Tracker
- **THEN** each answer holds at most 100 and the Tracker shows all of them

#### Scenario: More emails than one page
- **WHEN** the Inbox holds more emails than it shows
- **THEN** Load More adds the next 50 and the unread count covers all of them

### Requirement: Admins merge picked jobs

With 2 to 11 applications picked in the Tracker, an admin SHALL have Merge Duplicates, which asks which job to keep and deletes the others for everyone, as the Admin page does. Other users SHALL NOT see it.

#### Scenario: Two copies are merged

- **WHEN** an admin picks two rows, presses Merge Duplicates and chooses one
- **THEN** the Tracker shows one application, for the chosen job

### Requirement: Not Interested on a saved job can be undone
When the user presses Not Interested on a job they saved, the website SHALL say that the job also leaves the Tracker, and Undo SHALL save the job again. Undo SHALL keep everything the job held on the Tracker: its notes, Apply By, offer and events. Undo on a skipped job SHALL delete its application only when the application holds nothing of the user's.

#### Scenario: Undo on a saved job
- **WHEN** the user presses Not Interested on a saved job, then Undo
- **THEN** the job is saved again and shows on the Tracker

#### Scenario: Undo keeps the job's notes
- **WHEN** the user presses Not Interested on a saved job that has notes, an Apply By date or an offer, then Undo
- **THEN** the job is saved again with the same notes, Apply By date and offer

#### Scenario: Undo on a job that was never saved
- **WHEN** the user presses Not Interested on a job they never saved, then Undo
- **THEN** the job has no application again and can show in the matches

### Requirement: Jobs with the same title are told apart
When an applicant tracks two or more jobs at one company with the same title, the Tracker SHALL show on each, in every view, what differs: the place, else the day it was posted, else that its posting closed, else the job ID in its apply link. It SHALL add a fact only while two of them still read alike. A job whose title no other tracked job at the company has SHALL show no such line. List View and Card View SHALL show a title in at most two lines.

#### Scenario: Two postings of one title on different days
- **WHEN** the applicant tracks two "Software Engineer" jobs at one company in one place, posted on different days
- **THEN** each shows the day it was posted

#### Scenario: Two postings alike in place and day
- **WHEN** the two jobs have the same place and posting day and are both open
- **THEN** each shows its job ID

#### Scenario: One job with a title
- **WHEN** no other tracked job at the company has the job's title
- **THEN** the job shows no extra line
