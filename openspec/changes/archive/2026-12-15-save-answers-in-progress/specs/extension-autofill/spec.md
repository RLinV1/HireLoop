## MODIFIED Requirements

### Requirement: The user's own submit is tracked as Applied
After the user fills a page with the extension, the extension SHALL watch
for the user's own press of a submit control on it, and SHALL never press
one itself. When the page then shows that the application went in, the
extension SHALL add the job to the user's applications tracker at the
Applied stage, with its company, title, posting link and the date, once
per submit, unless the user turned off "Track my applications and save my
answers".

#### Scenario: A thank-you after the user's submit
- **WHEN** the user presses "Submit application" on a filled form and the page then says "Thank you for applying"
- **THEN** the job is on the user's tracker as Applied, dated today

#### Scenario: A confirmation page loads
- **WHEN** the user's submit loads the hiring system's confirmation page (such as Greenhouse's `/confirmation`)
- **THEN** the job of the form they submitted, at the form's posting link, is tracked as Applied

#### Scenario: The submit fails
- **WHEN** the user presses Submit and the page shows an error instead of a confirmation
- **THEN** nothing is tracked

#### Scenario: Words that were already there
- **WHEN** the form page already said "application submitted" before the user pressed Submit
- **THEN** those words alone track nothing

#### Scenario: The job is already on the tracker
- **WHEN** the user submits a job they saved earlier, or one that is In Progress
- **THEN** that application moves to Applied and no second one is added

#### Scenario: Auto-track turned off
- **WHEN** the user unticked "Track my applications and save my answers" in the side panel
- **THEN** pressing Fill puts nothing on the tracker, a confirmed submit sends nothing to the server, and no answers are saved

## ADDED Requirements

### Requirement: Filling an application form tracks it as In Progress
When the applicant presses Fill on an application form (two or more real
fields, not an account or sign-in page), the extension SHALL add the job to
their tracker at the In Progress stage, once per posting link, with its
company, title and link. A saved job SHALL move to In Progress. A job in Auto
Apply's queue, or already applied or later, SHALL keep its stage.

#### Scenario: Pressing Fill on a new job
- **WHEN** the applicant presses Fill on a form for a job they do not track
- **THEN** the job is on their tracker as In Progress

#### Scenario: A saved job
- **WHEN** the applicant presses Fill on a form for a saved job
- **THEN** that application moves to In Progress and no second one is added

#### Scenario: An applied job
- **WHEN** the applicant presses Fill again on a job they applied to
- **THEN** its stage stays

#### Scenario: Fill pressed twice
- **WHEN** the applicant presses Fill twice on the same form
- **THEN** the server is told once

#### Scenario: An account page
- **WHEN** the applicant presses Fill on a create-account page
- **THEN** nothing is tracked

### Requirement: Only the extension sets In Progress
In Progress SHALL sit between Saved and Applied, and the Tracker's stage menu
SHALL NOT set it.

#### Scenario: The stage menu
- **WHEN** the applicant opens the stage menu of an applied job
- **THEN** In Progress is not one of its choices

### Requirement: Answers are saved while the application is In Progress
While a tracked application is not yet submitted, the extension SHALL save
the form's questions and answers to the applicant's own server as a draft,
about three seconds after the last change and when the page is left, and SHALL
mark which answers HireLoop AI wrote. Each save SHALL replace the last one,
keeping answers from earlier steps of the same form. Nothing SHALL be saved
when "Track my applications and save my answers" is off.

#### Scenario: The applicant never presses Submit
- **WHEN** the applicant fills a form, types an answer and closes the tab without submitting
- **THEN** the job stays In Progress and its page shows those answers under Answers So Far

#### Scenario: An answer is cleared
- **WHEN** the applicant empties a box whose answer was saved
- **THEN** the next save drops that answer

### Requirement: Saved answers come back on the next Fill
When the applicant presses Fill on a form whose job has a saved draft, the
extension SHALL put the saved typed answers back into boxes that are still
empty and ask the same question. It SHALL NOT overwrite a filled box, and
SHALL NOT put back a choice, a file or an answer to a bot-check question.

#### Scenario: Coming back to a form
- **WHEN** the applicant reopens the form and presses Fill
- **THEN** the answer they typed before is in its box again

### Requirement: The final answers are kept once the site confirms the submit
At the applicant's own press of Submit, the extension SHALL read the answers
again. When the site then confirms the submit, the extension SHALL save them
in place of the draft, naming the resume and cover letter the form took. The
application's page SHALL show them under What You Sent, as Key Information,
Files and Answers. A final copy SHALL NOT be replaced.

#### Scenario: A confirmed submit
- **WHEN** the applicant presses Submit and the page then says "Thank you for applying"
- **THEN** the job is Applied, and What You Sent shows the answers and the resume sent

#### Scenario: The submit fails
- **WHEN** the page shows an error instead of a confirmation
- **THEN** the job stays In Progress with its draft

#### Scenario: The save fails
- **WHEN** the server refuses the final answers twice
- **THEN** the job stays Applied and the toolbar icon shows `!` with the reason

### Requirement: Sensitive answers are never collected
The extension SHALL NOT collect passwords, codes, government or tax ids,
birth dates, payment fields, CAPTCHA, hidden or search fields, file contents,
blank answers or voluntary self-identification answers, and SHALL leave out a
question it is unsure about. A file field gives only its file name. Answers
SHALL go to no host but the applicant's own server.

#### Scenario: Questions never collected
- **WHEN** the form asks for a password, a date of birth, a card number, a gender and a veteran status
- **THEN** none of those questions or answers is saved

### Requirement: Continue Application reopens an In Progress form
The web app SHALL show a Continue Application button on the page of an In
Progress job, opening the job's apply link in a new tab, and SHALL show the
answers saved so far.

#### Scenario: An In Progress application
- **WHEN** the applicant opens the page of a job at In Progress
- **THEN** Continue Application opens the form in a new tab, and Answers So Far lists what was saved
