## MODIFIED Requirements

### Requirement: The hiring system's own resume autofill is left alone
The extension SHALL NOT attach a file to a file field whose label says it
autofills the application from a resume, or that sits in a small box saying
it autofills, or will automatically fill out, the application while another
file field on the page is named for the resume or CV.

#### Scenario: Ashby's Autofill from resume box
- **WHEN** a page has an unlabelled file field in a box reading "Autofill from resume. Upload your resume here to autofill key application fields." and a file field labelled "Resume"
- **THEN** the first is not matched and nothing is attached to it, and the second gets the resume

#### Scenario: Paylocity's Apply with resume box
- **WHEN** a page has a file field in a box reading "Upload your resume and we'll automatically fill out your application" and another resume upload
- **THEN** nothing is attached to the first, and the second gets the resume

#### Scenario: The only resume box says it fills the form
- **WHEN** the page's only resume upload says it will automatically populate the form, and the other upload is for a cover letter
- **THEN** the resume is attached to the resume upload

## ADDED Requirements

### Requirement: A label that says (required) marks a field required
The extension SHALL treat "(required)" in a field's or group's label as it
treats a star.

#### Scenario: Paylocity's First Name
- **WHEN** a field with no `required` attribute is labelled "First Name (required)"
- **THEN** the field is required, and a blank one is listed under Needs you

### Requirement: A long question keeps its start
When the text beside a field is long, the extension SHALL drop whole blocks
of text above the question before it shortens anything. It SHALL NOT drop a
block holding a question mark or a required mark, nor what follows it. Text
over 1500 characters keeps its first and last 600.

#### Scenario: Help text under a question
- **WHEN** a required question ending "?*" is followed by a help paragraph of 400 characters
- **THEN** the question and its required mark are kept

### Requirement: A statement to certify is a consent
The extension SHALL give a statement that starts "I ..." or "By ..." and
asks the applicant to certify, agree or consent the consent reason, even when
it also names another person.

#### Scenario: Reporting harassment to a supervisor
- **WHEN** a list is labelled "I hereby certify that, if employed, I will report to my supervisor..."
- **THEN** it is left blank with the consent reason, not "About someone else"

### Requirement: A job alert box is not part of the application
The extension SHALL NOT fill or count the fields of a small box that speaks of
job alerts or of emailing jobs, unless its form also holds a file, password,
checkbox, long text, name or phone field.

#### Scenario: SuccessFactors posting page
- **WHEN** a posting page has a "Select how often (in days) to receive an alert" box beside "Email jobs to me"
- **THEN** it is not filled, not counted and not listed

#### Scenario: A short first step that mentions job alerts
- **WHEN** a form asks name, email and phone and says "Sign up for job alerts"
- **THEN** its fields are filled

### Requirement: A location preference is not the applicant's address
The extension SHALL leave a location or city preference, and an "any other
location" list, to the applicant. A written question and a relocation
question are matched as before.

#### Scenario: Greenhouse Location Preference
- **WHEN** a required list is labelled "Location Preference"
- **THEN** it is left blank with the reason "Not in your saved data"

### Requirement: A school is picked only under its own name
The extension SHALL search a school list by the name without a trailing
"University" when the full name finds nothing. It SHALL pick only the saved
name, or that name with system words (SUNY, State University of New York,
"at"), the last two marked to check, and never a name that adds a campus or
place or changes the word order. It SHALL take the list's Other entry only
after a search that listed options.

#### Scenario: The list words it "SUNY Stony Brook"
- **WHEN** the saved school is "Stony Brook University" and only a search for "Stony Brook" lists "SUNY Stony Brook"
- **THEN** that option is picked and marked to check

#### Scenario: Another university answers the short search
- **WHEN** the saved school is "Miami University" and a search for "Miami" lists "University of Miami"
- **THEN** nothing is picked and the field needs the applicant

#### Scenario: A search that never listed anything
- **WHEN** the typed searches list no options
- **THEN** Other is not picked

### Requirement: A closed react-select is opened without waiting out its options
For a react-select list that still says it is closed after the keyboard's
attempt to open it, the extension SHALL press it after one short wait. Every
other list keeps the full wait.

#### Scenario: Greenhouse Yes or No question
- **WHEN** a react-select list opens only on a mouse press
- **THEN** it is pressed after one short wait and the saved answer is picked

### Requirement: Another control's options are never picked
The extension SHALL NOT pick an option that another control names as its own
through aria-controls, aria-owns or aria-activedescendant.

#### Scenario: A list left open by the control before
- **WHEN** a field's own list is empty and the only options shown belong to another control
- **THEN** none of them is clicked

### Requirement: "(required)" is not part of the question
The extension SHALL match a label without its "(required)".

#### Scenario: Address (required)
- **WHEN** a box is labelled "Address (required)"
- **THEN** it gets the saved street address
