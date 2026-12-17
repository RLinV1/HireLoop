## MODIFIED Requirements

### Requirement: A list named only Select or Search takes the question above it

When a list or box has no name but "Select", "Search", "Choose" or a name that only repeats its shown value ("Select One Required"), the scan SHALL name it by the question above it, and keep the old name only when no question is found. A set of checkboxes SHALL be named the same way.

#### Scenario: A list called Select

- **WHEN** a drawn list is labelled only "Select" and a question reads "I can start in June." above it
- **THEN** the scan names the list "I can start in June."

#### Scenario: A real search box

- **WHEN** a text box is labelled "Search jobs"
- **THEN** the scan keeps that name

#### Scenario: Workday's Select One Required

- **WHEN** a Workday question list is labelled "Select One Required" and sits under a legend
- **THEN** the scan names the list by that legend, and a set of checkboxes in it as well

### Requirement: Sponsorship wording keeps its meaning

The extension SHALL answer "work without sponsorship" and "permanently authorized to work" as yes only when the applicant is authorized and needs no sponsorship, and "will you require sponsorship" or "will you in the future require authorization to work" as the applicant's sponsorship answer. It SHALL leave one box that asks both questions for the applicant.

#### Scenario: Without sponsorship

- **WHEN** a form asks "Can you legally work in the US without sponsorship?" and the applicant needs sponsorship
- **THEN** the extension answers No

#### Scenario: Two questions in one

- **WHEN** a form asks "Are you authorized to work in the US? Will you require sponsorship?" in one box
- **THEN** the extension leaves it for the applicant

#### Scenario: Authorization needed in the future

- **WHEN** a form asks "Will you in the future require authorization to legally work in the United States?"
- **THEN** a US citizen gets No and a student who needs sponsorship gets Yes

#### Scenario: Permanently authorized

- **WHEN** a form asks "Are you permanently authorized to work for any employer in the United States?"
- **THEN** a US citizen gets Yes and a student who needs sponsorship gets No

#### Scenario: Need and do not need

- **WHEN** a list offers "I do not need any sponsorship" and "I do need sponsorship"
- **THEN** the extension picks the one the saved answer says, and leaves the list blank when the saved facts do not settle it

## ADDED Requirements

### Requirement: A Workday option is picked by its own text

The extension SHALL drop the words "checked" and "not checked" that Workday adds to its list options, and SHALL click the option's own text, also when the list shows an option twice.

#### Scenario: LinkedIn not checked

- **WHEN** Workday's source list shows "LinkedIn not checked" twice and the saved answer is LinkedIn
- **THEN** one LinkedIn option is picked

### Requirement: A Workday date is left once, whole

The extension SHALL type every part of a Workday date first and leave only the last box, once the page has kept the other parts.

#### Scenario: A work start date

- **WHEN** the extension fills a job's start month and year
- **THEN** Workday shows no "Invalid Date" message

### Requirement: A major is answered by its own name first

The extension SHALL try a major's exact name, then "Computer and Information Science(s)" for Computer Science, then a close match.

#### Scenario: Computer Science

- **WHEN** a list has "Applied Computer Science" and "Computer and Information Sciences" and the saved major is Computer Science
- **THEN** the extension picks "Computer and Information Sciences"

### Requirement: Phone Device Type gets Mobile to check

When a phone number is saved, the extension SHALL pick the mobile option of a Phone Device Type list and mark it to check.

#### Scenario: A saved phone number

- **WHEN** a form asks for Phone Device Type and a phone is saved
- **THEN** Mobile is picked and the review asks the applicant to check it

### Requirement: A resume counts once the page shows it

A resume SHALL count as attached once the page shows its file name, for up to about 5 seconds. A file the page already shows SHALL NOT be uploaded again.

#### Scenario: Workday empties its upload box

- **WHEN** Workday takes the file and empties its upload box
- **THEN** the resume counts as attached when its name appears, and the panel does not say the page refused it

### Requirement: 18 or older is Yes unless another answer is saved

When no answer is saved, the extension SHALL answer a question about being 18 or older with Yes and mark it to check. A saved No SHALL win.

#### Scenario: Nothing saved

- **WHEN** a form asks "Are you 18 years of age or older?" and no answer is saved
- **THEN** Yes is picked and marked to check

#### Scenario: A question that only holds the number 18

- **WHEN** a form asks "Do you have 18+ months of experience?"
- **THEN** it gets no age answer

### Requirement: A header menu is not a field

The extension SHALL NOT list a menu in the page's header or navigation as a form field, and SHALL NOT put a checkbox that is not required under Needs you.

#### Scenario: Workday's Settings button

- **WHEN** a Workday page has a Settings menu in its header
- **THEN** it is not listed as a field

### Requirement: Fill again leaves a chosen react-select value alone

The extension SHALL treat a react-select list that already shows a chosen value as filled, so a second fill does not search again or mark a right answer as wrong.

#### Scenario: A city chosen on Greenhouse

- **WHEN** Fill again runs on a form whose Location (City) already shows the picked city
- **THEN** the field is kept as it is
