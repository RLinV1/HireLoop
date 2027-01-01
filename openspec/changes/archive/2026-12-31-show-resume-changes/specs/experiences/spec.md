## ADDED Requirements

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
