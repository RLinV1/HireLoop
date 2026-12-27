## MODIFIED Requirements

### Requirement: A written question's box has an Autofill with HireLoop AI button
After a fill, the extension SHALL draw an "Autofill with HireLoop AI" button
inside the top right corner of each written question's empty box. The setting
"Show Autofill with HireLoop AI on job questions" (on by default) SHALL hide
every button when off, and then nothing is drafted. Only a fill or a real press
by the applicant SHALL draft an answer, and one press drafts one. The extension
SHALL NOT replace text already in the box.

#### Scenario: A press drafts one answer
- **WHEN** the applicant presses the button in the empty box of "Why do you want to work here?" and the local model is running
- **THEN** that one answer is typed into the box, a note under it says HireLoop AI wrote it, and the other questions and the form are untouched

#### Scenario: A box with text
- **WHEN** a written question's box already holds text
- **THEN** it shows no button, and a drafted answer never replaces the text

#### Scenario: The applicant types while it writes
- **WHEN** the applicant types in the box before the answer arrives
- **THEN** their text is kept and the note says so

#### Scenario: A script clicks the button
- **WHEN** the page's own script clicks the button
- **THEN** nothing is drafted

#### Scenario: Buttons turned off
- **WHEN** the user unticked "Show Autofill with HireLoop AI on job questions"
- **THEN** no button is drawn on the page

### Requirement: The button uses the writer that can answer
A fill or a press SHALL use the applicant's own API key first, else the writer chosen in
Settings > AI Models when it can answer, else the other writer. With Claude,
the extension SHALL send the questions, poll for the answers and show "Stop
waiting" on each until its answer arrives or the applicant stops the request.

#### Scenario: Claude as the writer
- **WHEN** the writer is My Claude and Claude is connected
- **THEN** the question goes to Claude, the button reads "Stop waiting", and the answer goes into the box when Claude saves it

#### Scenario: No model running
- **WHEN** neither the local model, Claude nor an API key can answer
- **THEN** nothing is drafted and the note says HireLoop AI has no model running

#### Scenario: No drafts left today
- **WHEN** the local model is the only writer and the daily draft limit is used up
- **THEN** nothing is drafted and the note says no drafts are left today

## ADDED Requirements

### Requirement: Fill drafts every empty written question
The extension's Settings SHALL offer "Answer Written Questions Automatically",
on by default. While on, a fill SHALL draft an answer into every empty written
question that gets a button, after the applicant's saved answers are back. The
first draft that fails SHALL stop the rest and say why. While off, only a press
SHALL draft.

#### Scenario: A form with three written questions
- **WHEN** the applicant fills a form with three empty written questions and saved an API key
- **THEN** each box gets a drafted answer with a note that HireLoop AI wrote it

#### Scenario: The setting is off
- **WHEN** the applicant turned the setting off and fills a form
- **THEN** each empty box shows its button and nothing is drafted until a press

### Requirement: Claude gets a form's questions in one request
With Claude as the writer, a fill SHALL send all the form's empty written
questions (at most 40) in one request and type each answer as Claude saves it.
Leaving the page SHALL end the request.

#### Scenario: A fill with Claude as the writer
- **WHEN** the writer is My Claude and the applicant fills a form with three empty written questions
- **THEN** one request holds the three questions, and each answer is typed as Claude saves it

#### Scenario: Leaving the page
- **WHEN** the applicant leaves the page while Claude has its questions
- **THEN** Claude no longer sees them

### Requirement: An answer HireLoop AI wrote is never submitted for the applicant
Submit for me SHALL NOT submit a form that holds an answer HireLoop AI wrote,
drafted now or brought back from last time. A queued form that is ready to
submit without its optional written questions SHALL get no new drafts.

#### Scenario: A queued form with a drafted answer
- **WHEN** Submit for me is on and a queued form holds a drafted answer
- **THEN** the form is not submitted and waits for the applicant
