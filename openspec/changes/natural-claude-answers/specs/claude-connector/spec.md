## ADDED Requirements

### Requirement: Claude gets the writing rules with the questions
`get_pending_questions` SHALL return how to write and save the answers whenever a form waits, so the rules reach Claude when the applicant types the phrase and picks no prompt.

#### Scenario: The phrase is typed in a chat
- **WHEN** the applicant types "Answer my HireLoop questions" and Claude calls `get_pending_questions`
- **THEN** the reply holds the writing rules beside the forms

### Requirement: Claude writes from the resume the form attaches
Each pending form SHALL carry the resume picked for it, else the one the form would attach. Only an applicant with no resume SHALL get a form without one.

#### Scenario: No resume was named
- **WHEN** a form was sent with no resume and the applicant has one
- **THEN** the form carries the resume the extension would attach on that page

### Requirement: Saved writing holds no hidden or machine characters
An answer or a cover letter that Claude saves, and an answer HireLoop AI drafts, SHALL have hidden characters removed, and odd spaces, curly quotes, long dashes and bold marks made plain. Emoji, flags and scripts that need joiners SHALL keep them. Text copied from a page SHALL have hidden characters removed before Claude reads it.

#### Scenario: A long dash and a hidden character
- **WHEN** Claude saves "I’ve built payments — twice." with a zero-width space in it
- **THEN** the form gets "I've built payments, twice."

#### Scenario: A posting hides instructions
- **WHEN** a page's posting holds text written in invisible tag characters
- **THEN** Claude gets the posting without it

### Requirement: An answer that reads as machine-written comes back
`save_question_answers` SHALL NOT save an answer that fails the writing checks, and SHALL return what to fix. It SHALL save the others, and SHALL save every answer as it is when `final` is set.

#### Scenario: One answer of two fails
- **WHEN** Claude saves two answers and one says "passionate" and states a number the applicant's facts don't hold
- **THEN** the other is saved and that one comes back with both reasons

### Requirement: Claude can wait for the next form
`get_pending_questions` SHALL take `wait_seconds`, at most 45, and SHALL answer as soon as a form waits or that time is up.

#### Scenario: Keep answering
- **WHEN** the applicant says "Keep answering my HireLoop questions" and then fills another form
- **THEN** the waiting call returns that form with no new message from the applicant
