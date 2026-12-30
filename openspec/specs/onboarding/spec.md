# onboarding Specification

## Purpose

How onboarding shows a new user what HireLoop read from their resume, so they can check and fix it before saving.

## Requirements

### Requirement: The resume reading starts collapsed
Onboarding's "Check what HireLoop found" step SHALL show each entry it read
from the resume closed, with its title, dates, place and any missing-detail
badges, and SHALL open an entry's details and bullets when the user clicks
it. Each entry SHALL keep its pencil to edit it.

#### Scenario: A resume with several jobs
- **WHEN** the user uploads a resume with four jobs and the reading shows
- **THEN** each job shows as one closed row in the Work Experience card, with no bullets showing

#### Scenario: Open an entry to fix it
- **WHEN** the user clicks a closed entry
- **THEN** its details and bullets show, and the pencil opens the editor for it

### Requirement: An uploaded resume keeps a clean name and bounded fields

The server SHALL keep an uploaded resume's file name without a folder path or control characters, at most 255 characters with its extension kept. It SHALL refuse with 422, before the file is read or stored, an upload that removes more than 500 skills or one skill longer than 200 characters.

#### Scenario: A browser sends the folder path

- **WHEN** a student uploads a resume whose name arrives as `C:\Users\sam\resume.pdf`
- **THEN** the resume is kept and shown as `resume.pdf`

#### Scenario: Too many removed skills

- **WHEN** an upload names 501 removed skills
- **THEN** the server answers 422 and keeps no resume and no file

### Requirement: A place is never read as an organization's name
When a reading of a resume gives an entry the same text as its organization
and its location, HireLoop SHALL keep it as the location only.

#### Scenario: A school with its city
- **WHEN** the model reads "North Carolina State University" with "Raleigh, NC" as both organization and location
- **THEN** the school is saved with that name and location and no organization

### Requirement: A resume with two spaces between words is read whole
When more than half of the gaps between a resume's words are two spaces or more, the resume reader SHALL treat a two-space gap as one space, and SHALL still treat a wider gap as a column break.

#### Scenario: A major in a double-spaced PDF
- **WHEN** a PDF's text reads "Honors  B.S.  in  Computer  Science" with two spaces between all words
- **THEN** the degree is "B.S." and the major is "Computer Science"

#### Scenario: A date column in a double-spaced PDF
- **WHEN** the same PDF has three spaces between a job title and its dates
- **THEN** the dates are read as dates and are not part of the title

### Requirement: A school's major and coursework are read in full
The resume reader SHALL read a major past a wide gap beside "&", "and", "of" or "in". It SHALL read labelled coursework that follows a GPA on the same line.

#### Scenario: A gap inside the major
- **WHEN** a resume's text reads "Concentration in  Media &  Digital Culture Studies  May 2027" with two-space gaps
- **THEN** the major includes "Media & Digital Culture Studies" and not the date

#### Scenario: Coursework beside the GPA
- **WHEN** a school's line reads "GPA: 3.45/4.00 | Relevant Coursework: Film History, Media Law"
- **THEN** the reading shows the GPA and the two courses

### Requirement: Names, honors and skills are read as the resume writes them
The resume reader SHALL start a new job at a company name with a lowercase first letter and a capital second one when a place follows it after a gap. It SHALL save "Dean's List" between bars on a school's line as the school's honors. It SHALL keep a certification's own code in its name when the name opens with a known issuer.

#### Scenario: A company that starts lowercase
- **WHEN** the line "iBright Consulting  Brooklyn, NY" follows the last bullet of another job
- **THEN** iBright Consulting is its own job, and the bullet above does not hold its name

#### Scenario: Dean's List on the degree line
- **WHEN** a school's line reads "B.S. in Economics | GPA: 3.45 | Dean's List 4x | May 2027"
- **THEN** the school's honors are "Dean's List 4x"

#### Scenario: A certification with its code
- **WHEN** a certification reads "GIAC Security Essentials, GSEC"
- **THEN** its name keeps "GSEC" and its issuer is GIAC

#### Scenario: A full stop typed for a comma
- **WHEN** a skills list holds "MongoDB. Visual Studio"
- **THEN** MongoDB and Visual Studio are two skills

### Requirement: An uploaded resume fills empty contact details
After onboarding saves a resume, HireLoop SHALL save its contact email, phone, location and links on the profile where the profile holds none, and show them in the steps that ask. It SHALL NOT replace a value already there. A link behind a word or an icon in the header SHALL be read as if its address were printed.

#### Scenario: A resume with a header
- **WHEN** a new user uploads a resume whose header has a phone, a city, a LinkedIn and a GitHub link
- **THEN** the profile holds all four and the steps show them filled in

#### Scenario: Links behind words
- **WHEN** a PDF or Word resume's header prints "LinkedIn | GitHub" as links
- **THEN** the profile holds both addresses

#### Scenario: A link lower down
- **WHEN** a project below the first heading links to a GitHub repository
- **THEN** it is not taken as the user's GitHub

#### Scenario: A value the user gave
- **WHEN** the profile already has a location
- **THEN** it stays

### Requirement: Onboarding answers survive a reload
Onboarding SHALL keep the job preferences picked so far, and the questions left open with Not Sure Yet, for the browser tab until they are saved or the user signs out. It SHALL NOT keep work permission or sponsorship answers in the browser. The location and link boxes SHALL start with what the profile holds, and one the user empties SHALL be cleared there.

#### Scenario: A reload halfway
- **WHEN** the user picks Software Engineer, continues, and reloads the page
- **THEN** the same question is open and Software Engineer is still picked

#### Scenario: Another person signs in
- **WHEN** a user signs out halfway and someone else signs up in the same tab
- **THEN** onboarding opens blank

#### Scenario: A reload after the resume filled the profile
- **WHEN** an uploaded resume filled the location and links and the user reloads
- **THEN** the boxes show them

### Requirement: Onboarding does not ask again for a saved resume

When the account already holds an uploaded resume or a built resume not tailored to a job, onboarding's resume step SHALL show the newest of them in place of "Do you have a resume?", and SHALL offer Replace Resume, which opens the upload.

#### Scenario: A reload after saving a resume

- **WHEN** the user saves a resume on the resume step and reloads the page
- **THEN** the step shows that resume and does not ask whether they have one

#### Scenario: Replace the saved resume

- **WHEN** the user presses Replace Resume on the resume step
- **THEN** the upload opens, and the saved resume stays until they save another

#### Scenario: A reload before saving

- **WHEN** the user answers Yes, I have one and reloads before saving a resume
- **THEN** the step opens on the upload, for the same account in the same tab

### Requirement: An upload stays the file the user chose
When the user saves an uploaded resume in onboarding, HireLoop SHALL keep that file and its reading, SHALL NOT make an editable copy of it, and SHALL go on to the next question without opening the resume editor.

#### Scenario: Save an uploaded resume
- **WHEN** the user uploads a resume, checks what HireLoop found and saves it
- **THEN** the work permission question opens, and Documents lists only the uploaded resume

#### Scenario: Go back to the resume step
- **WHEN** the user goes back to the resume step after saving an upload
- **THEN** the step shows the uploaded file

#### Scenario: Build one instead
- **WHEN** the user has no resume and asks HireLoop to build one
- **THEN** the new resume opens in the editor

### Requirement: Onboarding needs to know where the user lives
Onboarding SHALL NOT continue past "Where do you live?" or finish while the location is empty, and SHALL say what is missing.

#### Scenario: An empty location
- **WHEN** the location box is empty
- **THEN** Continue is off and the page asks for a city and state

#### Scenario: The last page opened by its address
- **WHEN** the user opens the links page directly with no location saved and presses Find Jobs
- **THEN** the location question opens with a message

### Requirement: Each contact page keeps its own question
After a resume fills in contact details during setup, the location page and the links page SHALL each show their own question as the heading.

#### Scenario: The links page after a resume is read
- **WHEN** a user has uploaded a resume during setup and reaches the page with the LinkedIn, GitHub and website boxes
- **THEN** its heading is "Where can employers see your work?"

### Requirement: The role question shows every field
Onboarding's role question SHALL show roles from technology, engineering, design, finance, marketing, healthcare and education without a search, and SHALL offer Show More Roles, which adds roles from more fields on the same page. A role SHALL be shown whether or not any open posting has it. Each set SHALL list Software Engineer first where it holds it, then the roles with the most open postings. Before Show More Roles is pressed, the page SHALL fit a 1366 by 680 window without scrolling.

#### Scenario: A nursing student
- **WHEN** a new user opens the role question
- **THEN** Nurse is one of the roles shown, with no search opened

#### Scenario: A role with no posting today
- **WHEN** a new user opens the role question on a server whose open postings hold no nursing or teaching job
- **THEN** Nurse and Teacher are still among the roles shown

#### Scenario: A field in the second set
- **WHEN** the user presses Show More Roles
- **THEN** roles such as Consultant, Paralegal and Social Worker join the ones shown

#### Scenario: The example postings fit the role
- **WHEN** the user picks Nurse or Paralegal
- **THEN** the example postings beside the question name employers that hire for that role

### Requirement: A GPA drawn with a gap is read whole
The resume reading SHALL read a GPA and its scale as written when the PDF sets the parts of the number slightly apart.

#### Scenario: The decimals sit apart
- **WHEN** the user uploads a PDF that draws "GPA: 3.45/4.00" with a small gap after "3."
- **THEN** the reading shows a GPA of 3.45 out of 4.00

### Requirement: Resumes of graduates and other job types keep their schools and jobs
The resume reader SHALL read the section headings of fields outside tech as their own sections. It SHALL give each degree its own school when the two share a line or the degree is above the school. It SHALL read a graduation year with no month as the school's end date.

#### Scenario: Legal experience after education
- **WHEN** a "LEGAL EXPERIENCE" section follows the schools
- **THEN** its entries are jobs, and none is saved as a school

#### Scenario: Two degrees, each on one line
- **WHEN** a resume lists "Ph.D. in Chemistry, Lakeside University, 2021 – 2026" and "B.S. in Biology, Harbor College, 2015 – 2019"
- **THEN** each school keeps its own name, degree, field and dates

#### Scenario: A degree above its school
- **WHEN** "Bachelor of Science in Nursing (BSN)  May 2026" is above "Lakeside University, Albany, NY"
- **THEN** the school is Lakeside University in Albany, NY and the field of study is Nursing

#### Scenario: A year alone
- **WHEN** a school's line ends in "2022" or "Class of 2022"
- **THEN** the school ends in 2022, marked as a year with no month

### Requirement: The extension can be downloaded from the setup page
With no Chrome Web Store address set, the extension setup page SHALL explain how to load the extension in Developer mode and SHALL link to the zip of the newest known HireLoop release on GitHub. With a store address set it SHALL link there instead.

#### Scenario: No store address
- **WHEN** a visitor presses Add to Chrome
- **THEN** the setup page opens with the Developer mode steps and Download From GitHub at the bottom

### Requirement: Home makes no claim about the extension
Home SHALL NOT show a message that the extension is installed. The extension setup page SHALL say the extension is connected only when the extension itself answers.

#### Scenario: A finished seeker opens the Extension step
- **WHEN** a seeker who finished onboarding opens the link to onboarding's Extension step
- **THEN** Home opens with no message about the extension
