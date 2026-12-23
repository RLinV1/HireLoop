## MODIFIED Requirements

### Requirement: The hiring system's own resume autofill is left alone
The extension SHALL NOT attach a file to a file field whose label says it
autofills the application from a resume, or that sits in a small box saying
it autofills, or will automatically fill out, the application while the page
has another file field for the resume.

#### Scenario: Ashby's Autofill from resume box
- **WHEN** a page has an unlabelled file field in a box reading "Autofill from resume. Upload your resume here to autofill key application fields." and a file field labelled "Resume"
- **THEN** the first is not matched and nothing is attached to it, and the second gets the resume

#### Scenario: Paylocity's Apply with resume box
- **WHEN** a page has a file field in a box reading "Upload your resume and we'll automatically fill out your application" and another resume upload
- **THEN** nothing is attached to the first, and the second gets the resume

## ADDED Requirements

### Requirement: A label that says (required) marks a field required
The extension SHALL treat "(required)" in a field's or group's label as it
treats a star.

#### Scenario: Paylocity's First Name
- **WHEN** a field with no `required` attribute is labelled "First Name (required)"
- **THEN** the field is required, and a blank one is listed under Needs you

### Requirement: A long question keeps its start
When the text beside a field is long, the extension SHALL drop whole blocks
of text above the question before it shortens the question, and SHALL keep
the question's start and end when it must shorten it.

#### Scenario: A long written question
- **WHEN** the question beside a textarea is one block longer than 400 characters
- **THEN** Needs you and the written question list show it from its first word

### Requirement: A statement to certify is a consent
The extension SHALL give a statement that starts "I ..." or "By ..." and
asks the applicant to certify, agree or consent the consent reason, even when
it also names another person.

#### Scenario: Reporting harassment to a supervisor
- **WHEN** a list is labelled "I hereby certify that, if employed, I will report to my supervisor..."
- **THEN** it is left blank with the consent reason, not "About someone else"

### Requirement: A job alert box is not part of the application
The extension SHALL NOT fill or count the fields of a small box that asks to
send job alerts.

#### Scenario: SuccessFactors posting page
- **WHEN** a posting page has a "Select how often (in days) to receive an alert" box beside "Email jobs to me"
- **THEN** it is not filled, not counted and not listed

### Requirement: A location preference is not the applicant's address
The extension SHALL leave a location or city preference, and an "any other
location" list, to the applicant.

#### Scenario: Greenhouse Location Preference
- **WHEN** a required list is labelled "Location Preference"
- **THEN** it is left blank with the reason "Not in your saved data"

### Requirement: A school list is searched by the short name too
The extension SHALL search a school list by the name without a trailing
"University" when the full name finds nothing, then take the list's Other
entry, marked to check. It SHALL NOT take a college for a university of the
same name.

#### Scenario: The list words it "SUNY Stony Brook"
- **WHEN** the saved school is "Stony Brook University" and only a search for "Stony Brook" lists "SUNY Stony Brook"
- **THEN** that option is picked and marked to check

#### Scenario: A fixed list without the school
- **WHEN** a school list has no matching school and has "Other (not Listed)"
- **THEN** Other is picked and marked to check

### Requirement: A closed list is opened without waiting out its options
The extension SHALL press a combobox that still says it is closed after the
keyboard's attempt to open it, without first waiting for options that cannot
appear.

#### Scenario: Greenhouse Yes or No question
- **WHEN** a list opens only on a mouse press
- **THEN** it is pressed after one short wait and the saved answer is picked
