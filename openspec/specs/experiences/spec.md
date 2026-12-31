# experiences Specification

## Purpose
What the Experiences page shows beside the entries and skills the user saved.

## Requirements

### Requirement: Experiences lists the skills saved jobs ask for most
The Experiences page SHALL list the skills that two or more of the user's
saved jobs ask for and their experiences do not show, most asked for first,
at most 10. It SHALL read only the keywords already stored for each posting
and SHALL NOT call a model. It SHALL leave out degrees, spoken languages and
names the skills catalog does not know. The list SHALL read all of the
user's experiences whichever resume is picked, and be hidden during a search.

#### Scenario: A skill that keeps coming up
- **WHEN** 9 of the user's 14 saved jobs ask for Kubernetes and nothing in their experiences shows it
- **THEN** the list shows Kubernetes with "Asked for in 9 of 14 saved jobs"

#### Scenario: A skill the user already shows
- **WHEN** an entry says "ReactJS" and saved jobs ask for "React"
- **THEN** React is not in the list

#### Scenario: The jobs behind a number
- **WHEN** the user opens a skill in the list
- **THEN** it shows the saved jobs that ask for it, each a link to its Tracker page

### Requirement: Saved jobs with no stored skills are named, not counted
The list SHALL count only saved jobs with current stored keywords, and SHALL
say how many saved jobs have none.

#### Scenario: Some jobs are not read yet
- **WHEN** 3 of 14 saved jobs have no stored keywords, or keywords from an older description
- **THEN** each skill's count is out of 11 and the card says 3 of 14 saved jobs are not counted

#### Scenario: Nothing to say
- **WHEN** every saved job was read and no missing skill is in two of them, or there are no saved jobs
- **THEN** the card is hidden

### Requirement: A missing skill is added only by the user
The card SHALL say to add a skill only if the user has really used it, and
SHALL add one skill for one press, never several at once and never by itself.

#### Scenario: The user has used it
- **WHEN** the user presses Add to My Experiences on a skill
- **THEN** the skill joins their Skills and leaves the list

### Requirement: A company and a role on one line are told apart
When an imported job's title holds the company and the role joined by a comma, dash or bar, and exactly one side names a role, the import SHALL save them apart. A saved entry with no company SHALL be split the same way on forms and SHALL NOT be changed.

#### Scenario: A dash between them
- **WHEN** a job's title is "IntelHawk - Software Developer" and it has no company
- **THEN** a form gets the title "Software Developer" and the company "IntelHawk"

### Requirement: A resume upload says what it changed in Experiences
After an uploaded resume is read into the user's Experiences, the website SHALL
list the entries it added, updated and removed, and the skills it added and
removed. An updated entry SHALL show each changed field and bullet, before and
after. The list SHALL compare with what the upload held before when it held
anything, and otherwise with every entry the user has. It SHALL say an entry was
removed only when it left Experiences.

#### Scenario: A newer resume with new words for a job
- **WHEN** the user uploads a resume that lists a job they already have, with another location and one reworded bullet
- **THEN** the list shows that job as updated, with the location and the bullet before and after, and says the earlier version stays with the resume it came from

#### Scenario: A newer resume without an old job
- **WHEN** the user uploads a second resume that leaves out a job from the first
- **THEN** the list does not say the job was removed, because the first resume still holds it

#### Scenario: Replacing an upload
- **WHEN** the user replaces an uploaded resume with a file that leaves out a job and adds another
- **THEN** the list shows one job as removed and the other as added

#### Scenario: Nothing changed
- **WHEN** the uploaded resume says what the user's Experiences already say
- **THEN** no change is listed and the website does not say that it added anything

#### Scenario: Onboarding
- **WHEN** the user saves a checked reading during setup
- **THEN** the list opens only if the upload updated or removed something they already had
