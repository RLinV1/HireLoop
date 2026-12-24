## MODIFIED Requirements

### Requirement: The hiring system's own resume autofill is left alone
The extension SHALL NOT attach a file to a file field whose label says it
autofills the application from a resume, or that sits in a small box saying
it autofills, or will automatically fill out, the application while another
file field on the page is named for the resume or CV and is not itself
labelled as an autofill.

#### Scenario: Ashby's Autofill from resume box
- **WHEN** a page has an unlabelled file field in a box reading "Autofill from resume. Upload your resume here to autofill key application fields." and a file field labelled "Resume"
- **THEN** the first is not matched and nothing is attached to it, and the second gets the resume

#### Scenario: Paylocity's Apply with resume box
- **WHEN** a page has a file field in a box reading "Upload your resume and we'll automatically fill out your application" and another resume upload
- **THEN** nothing is attached to the first, and the second gets the resume

#### Scenario: The only resume box says it fills the form
- **WHEN** the page's only resume upload says it will automatically populate the form, and the other upload is for a cover letter
- **THEN** the resume is attached to the resume upload

#### Scenario: The autofill box and the resume box both name the resume
- **WHEN** a field is labelled "Autofill from resume" and another "Resume" says it will populate the applicant's details
- **THEN** the second gets the resume and the first gets nothing

## ADDED Requirements

### Requirement: A placeholder is not an answer
The extension SHALL treat "Select", "Choose one", "Please choose" and the
like shown by a list as no answer.

#### Scenario: Placeholder wording
- **WHEN** a required list shows "Select an option"
- **THEN** it is filled, not counted as kept

### Requirement: A label that says (required) marks a field required
The extension SHALL treat "(required)" in a field's or group's label as it
treats a star.

#### Scenario: Paylocity's First Name
- **WHEN** a field with no `required` attribute is labelled "First Name (required)"
- **THEN** the field is required, and a blank one is listed under Needs you

### Requirement: A long question keeps its start
When the text beside a field is long, the extension SHALL keep it from the
last block that has words and ends with a question mark or a required mark,
or with none from the first block holding either, and drop the blocks above.
A note saying what the star means is not a required mark. Text over 1500
characters keeps its first and last 600.


#### Scenario: A footnote under a question
- **WHEN** a footnote starting "*" or help with its own "?" stands under a question ending "?*" or "?"
- **THEN** the question is kept and no other answer is given to it

#### Scenario: Help text under a question
- **WHEN** a required question ending "?*" is followed by a help paragraph of 400 characters
- **THEN** the question and its required mark are kept

#### Scenario: A question under an introduction that asks another question
- **WHEN** a long introduction asking about sponsorship stands above "Are you legally authorized to work in the United States?*"
- **THEN** the field's label is that question alone

#### Scenario: Fields marked * are required
- **WHEN** an optional box sits under a note saying what the star means
- **THEN** it is not required

### Requirement: A statement to certify is a consent
The extension SHALL give a statement that starts "I ..." or "By ..." and
asks the applicant to certify, agree or consent the consent reason, even when
it also names another person.

#### Scenario: Reporting harassment to a supervisor
- **WHEN** a list is labelled "I hereby certify that, if employed, I will report to my supervisor..."
- **THEN** it is left blank with the consent reason, not "About someone else"

### Requirement: A job alert box is not part of the application
The extension SHALL NOT fill or count a field of a small box that speaks of
job alerts or of emailing jobs when the field's own label mentions alerts, or
it is an optional box, not a list, in a form with no Next, Continue or Apply
button. It SHALL keep them when the form holds a file, password, checkbox,
long text, name or phone field, or the box holds a name or phone field. Text
of lists and options does not count.


#### Scenario: SuccessFactors posting page
- **WHEN** a posting page has a "Select how often (in days) to receive an alert" box beside "Email jobs to me"
- **THEN** it is not filled, not counted and not listed

#### Scenario: A short first step that mentions job alerts
- **WHEN** a form asks name, email and phone and says "Sign up for job alerts"
- **THEN** its fields are filled

#### Scenario: An email-only first step
- **WHEN** a form asks only a required email and says "Create a job alert"
- **THEN** the email field is listed

#### Scenario: A list offering "Job Alert"
- **WHEN** "How did you hear about us?" offers "Job Alert"
- **THEN** every field of the step is scanned

### Requirement: A location preference is not the applicant's address
The extension SHALL NOT answer a location or city preference, or an "any
other location" list, with the applicant's address. A written question of
this kind is drafted as a question; any other is left to the applicant. A
relocation question is matched as before.

#### Scenario: Greenhouse Location Preference
- **WHEN** a required list is labelled "Location Preference"
- **THEN** it is left blank with the reason "Not in your saved data"

#### Scenario: A written preference
- **WHEN** a box asks "What are your location preferences?*"
- **THEN** it is treated as a written question

### Requirement: A school is picked only under its own name
The extension SHALL search a school list by the name without a trailing
"University" when the full name finds nothing. It SHALL pick only the saved
name, that name with its initials in brackets, or with system words (SUNY,
State University of New York, "at"), the last marked to check. It SHALL take
the list's Other entry only after the list answers a search, and never when a
listed name contains the saved one.


#### Scenario: The list words it "SUNY Stony Brook"
- **WHEN** the saved school is "Stony Brook University" and only a search for "Stony Brook" lists "SUNY Stony Brook"
- **THEN** that option is picked and marked to check

#### Scenario: Another university answers the short search
- **WHEN** the saved school is "Miami University" and a search for "Miami" lists "University of Miami"
- **THEN** nothing is picked and the field needs the applicant

#### Scenario: A search that never listed anything
- **WHEN** the typed searches list no options
- **THEN** Other is not picked

#### Scenario: Campuses and Other
- **WHEN** the saved school is "University of Maryland" and the list has two of its campuses and Other
- **THEN** nothing is picked

#### Scenario: Options from before the search
- **WHEN** a list shows "Other" before the search and the saved school a moment after it
- **THEN** the saved school is picked

### Requirement: A closed react-select is opened without waiting out its options
For a react-select list that still says it is closed after the keyboard's
attempt to open it, the extension SHALL press it after one short wait. Every
other list keeps the full wait.

#### Scenario: Greenhouse Yes or No question
- **WHEN** a react-select list opens only on a mouse press
- **THEN** it is pressed after one short wait and the saved answer is picked

### Requirement: Another control's options are never picked
The extension SHALL NOT pick an option that another control names as its own
(aria-controls, aria-owns, aria-activedescendant); a list's own active option
and a field's own arrow do not count. It SHALL take no option it cannot tie
to the field while a field says its list is closed and another shown list
control says open, or after a list failed to open, or opened again, in the
same fill.


#### Scenario: A late list on controls that never say they are open
- **WHEN** a list opens too late for its own question and the controls have no aria-expanded
- **THEN** no other question takes it and those left are listed under Needs you

#### Scenario: A list left open by the control before
- **WHEN** a field's own list is empty and the only options shown belong to another control
- **THEN** none of them is clicked

#### Scenario: A shared list that opens late
- **WHEN** the list of the question before opens after the extension moved on
- **THEN** none of its options is picked for the next question

### Requirement: "(required)" is not part of the question
The extension SHALL match a label without its "(required)".

#### Scenario: Address (required)
- **WHEN** a box is labelled "Address (required)"
- **THEN** it gets the saved street address
