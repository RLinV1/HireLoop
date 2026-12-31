## ADDED Requirements

### Requirement: Radio buttons and lists a page draws itself are filled
The extension SHALL read elements with the radio role inside one radio group as one question named by the group, SHALL read radio inputs with no name that share a container as one question, and SHALL read a button that opens a list in its own shadow root as a list. It SHALL fill each from the saved answers.

#### Scenario: ADP's Yes or No question
- **WHEN** an ADP form asks "Are you legally authorized to work in the United States?" with drawn radio buttons and the person saved Yes
- **THEN** Yes is chosen

#### Scenario: Nothing is saved
- **WHEN** a drawn question is required and has no saved answer
- **THEN** no option is chosen and the review lists it as needing the person

### Requirement: Availability and current employer questions use the saved answers
The extension SHALL answer a question that asks only about working weekends, weeknights or overtime, or about contacting the current employer, from the matching saved answer. It SHALL leave a question that joins two of them, or asks for a reason, to the person.

#### Scenario: Weekends alone
- **WHEN** the person saved Yes to weekends and a form asks "Are you available to work weekends?"
- **THEN** Yes is chosen

#### Scenario: Two things in one question
- **WHEN** a form asks "Are you available to work weekends and holidays?"
- **THEN** the saved weekend answer is not used

### Requirement: An age question that also asks about working papers
The extension SHALL answer Yes for a person who saved 18 or older when a question asks "at least 18, or if under 18, do you have working papers", and SHALL leave it to a person who saved No.

#### Scenario: Under 18
- **WHEN** the person saved No to 18 or older
- **THEN** no option is chosen and the review lists the question

### Requirement: The AI button never covers the page's own bars
The extension SHALL hide the Autofill with HireLoop AI button and its note while a fixed or sticky part of the page covers their place, and the button while its box is scrolled out of view. A box whose placeholder is a date format SHALL never get the button.

#### Scenario: A fixed footer
- **WHEN** a written question's box scrolls under a page's fixed footer
- **THEN** the button is hidden, and it shows again once the box is clear of the footer
