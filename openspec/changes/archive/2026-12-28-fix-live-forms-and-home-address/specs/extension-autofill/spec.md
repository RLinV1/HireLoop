## MODIFIED Requirements

### Requirement: A Workday skill option matches by name

The extension SHALL pick an option whose name is the skill, or the skill followed by bracketed notes ("Python (Programming Language)"), else the same product's other spelling: with "Apache" before it, with ".js" after it, by its bracketed short name, or with other spaces and punctuation. It SHALL NOT pick a name that only contains the skill's letters, such as "JavaScript" for "Java" or "C++" for "C".

#### Scenario: Bracketed note

- **WHEN** the list offers "Docker Swarm" and "Docker (Software)" for "Docker"
- **THEN** "Docker (Software)" is picked

#### Scenario: A fuller name

- **WHEN** the list offers "Cassandra DataStax" and "Apache Cassandra" for "Cassandra"
- **THEN** "Apache Cassandra" is picked

#### Scenario: Only a longer name

- **WHEN** the list offers only "Redis Labs" for "Redis"
- **THEN** "Redis Labs" is picked and the review says it is the closest match, to check

### Requirement: A skill Workday does not list takes the closest option
When no Workday option is the skill, the extension SHALL pick the shortest option that starts or ends with the skill as whole words, for a skill of three letters or more, and mark the box to check, naming both.

#### Scenario: Only a longer name is offered
- **WHEN** the saved skill is "Tableau" and Workday offers "Tableau Software"
- **THEN** "Tableau Software" is picked and marked to check

### Requirement: Fill accepts agreements for the applicant
With "Tick Agreement Boxes for Me" on (the default), a fill SHALL tick a box, or answer Yes or I Agree in a list, that only accepts terms, a privacy policy or data processing, is a required agreement, or allows contact about this application. It SHALL cover application and sign-up forms, and SHALL show each one to check. It SHALL NOT accept a statement of fact, a refusal, marketing, a job alert, a background check or an arbitration agreement.

#### Scenario: Terms that name a company called Partners
- **WHEN** a box says "I accept the Terms and Conditions for submitting an application with Cerity Partners."
- **THEN** it is ticked and listed for the application

#### Scenario: Texts about the application
- **WHEN** a question asks for consent to receive texts about the applicant's job application, with one box "I agree"
- **THEN** the box is ticked and marked to check

#### Scenario: Agreement to the text above
- **WHEN** a list says "I have read and understand and I agree to the above" with Yes and No
- **THEN** Yes is picked and marked to check

#### Scenario: A certify box
- **WHEN** a required box says "I certify that my answers are true"
- **THEN** it is left for the applicant

#### Scenario: A box the person unticked
- **WHEN** the person unticks a box HireLoop ticked and presses Fill again
- **THEN** it stays unticked

#### Scenario: A bare I agree with nothing about terms
- **WHEN** a box says only "I agree" and the words around it are not about terms, privacy or the application
- **THEN** it is left for the applicant

#### Scenario: The setting is off
- **WHEN** the person turned the setting off and presses Fill
- **THEN** no agreement is accepted, and no notice's I Agree is pressed

#### Scenario: Read, understood and accepted
- **WHEN** a box says "I certify that I have read, fully understand and accept all terms of the foregoing statement"
- **THEN** it is ticked and marked to check

#### Scenario: The accuracy of answers
- **WHEN** a box says "By checking this box you agree to the accuracy of the following 2 questions"
- **THEN** it is left for the applicant

### Requirement: The resume goes only into a resume upload
The extension SHALL attach the resume only to an upload whose label, nearby question or heading names a resume or CV, or that names nothing. It SHALL leave any other upload empty. Of several uploads that name nothing, only one SHALL get the resume. An optional upload that names no document SHALL NOT be listed at all.

#### Scenario: A transcript upload on Workday
- **WHEN** an upload's label is "Select files" and the question beside it asks for a transcript
- **THEN** the resume is not attached
- **AND** the upload is reported as needing the applicant, with the question

#### Scenario: The Resume/CV upload
- **WHEN** an upload sits under the heading or question "Resume/CV"
- **THEN** the resume is attached

#### Scenario: Two uploads on one form
- **WHEN** a form has a "Resume" upload and then a "Transcript" upload
- **THEN** the resume goes only into the first

#### Scenario: A spare attachment box
- **WHEN** an optional upload says only "Drop attachment here Or Upload Attachment"
- **THEN** it stays empty and neither it nor its hidden twin is listed

## ADDED Requirements

### Requirement: A picked list answer stays picked
The extension SHALL send Escape to a list only while the list is open. After a fill, an Oracle list that lost its answer SHALL be listed as needing the applicant, never as filled.

#### Scenario: Oracle's country
- **WHEN** the extension picks "United States" in Oracle's Country list and goes on to the next list
- **THEN** Country still says "United States"

#### Scenario: The site drops the answer
- **WHEN** an Oracle list is empty again after the fill
- **THEN** the panel lists it under Needs you

### Requirement: Oracle's address is filled as a whole
After it picks Oracle's country, the extension SHALL wait up to about 3 seconds for the address boxes and fill them. It SHALL pick a city, county or postal code by its own name and the city, county and state named with it, and SHALL leave the box when two places fit equally.

#### Scenario: Two cities with one name
- **WHEN** the applicant lives in Portland, OR and the list offers "Portland, Cumberland, ME" and "Portland, Multnomah, OR"
- **THEN** the one in Oregon is picked

#### Scenario: The site's county differs
- **WHEN** Oracle shows County "New York" and the applicant's county is Kings
- **THEN** the panel lists County under Needs you and names both

### Requirement: A title beside a name is not a job title
The extension SHALL leave a list labelled only "Title" alone on a form that asks for the last name.

#### Scenario: Oracle's Title list
- **WHEN** a form has Last Name and an optional Title list
- **THEN** Title stays empty and is not listed as needing the applicant

### Requirement: A Workday application fills on after its page loads again
When Workday loads the page again between steps of the application the extension is following, the extension SHALL start on the new step by itself. It SHALL NOT do so for another application or after the applicant stopped the fill.

#### Scenario: The page reloads after Save and Continue
- **WHEN** the applicant filled a Workday step and the next step comes with a new page load
- **THEN** that step fills by itself

### Requirement: A list that needs a real press is opened
When a closed list button ignores a plain click, the extension SHALL press it as a mouse would, and SHALL treat the hidden select behind it as the same question.

#### Scenario: BambooHR's State list
- **WHEN** the State button opens only for a mouse press
- **THEN** the list opens and the saved state is picked

### Requirement: Unnamed licenses a site made are removed
On an Oracle form, a fill SHALL remove each license the site read from the resume without a name and marks as wrong, and SHALL list that to check. It SHALL NOT remove a named license or any other entry. When it cannot, it SHALL list them under Needs you.

#### Scenario: Two unnamed licenses
- **WHEN** Oracle shows "Unnamed License" twice and one named license
- **THEN** the unnamed ones are removed, the named one stays, and the panel says "Removed 2"

### Requirement: Saved answers replace a site's guesses
When a box, list or choice already holds something other than the saved answer, the extension SHALL write the saved answer over it, mark it to check and name what the site had put there. It SHALL NOT replace what the applicant typed or picked since the extension started on the page, a job or school entry, or anything it has no saved answer for.

#### Scenario: A site reads the resume wrongly
- **WHEN** a site's resume importer writes the wrong first name
- **THEN** the saved first name replaces it and the panel says what was there

#### Scenario: The applicant's own words
- **WHEN** the applicant types a different last name and presses Fill again
- **THEN** their words stay

#### Scenario: A second job
- **WHEN** a job entry the site made holds another company
- **THEN** it stays as it is

### Requirement: Replacing a site's guesses has a switch
Settings SHALL have a "Replace What the Site Filled In" switch, on by default. Off, the site's answers stay.

#### Scenario: Replacing is turned off
- **WHEN** the applicant turns off "Replace What the Site Filled In" and presses Fill
- **THEN** every box that already holds an answer keeps it

### Requirement: A guess that comes after the fill is put right
When a site changes a filled box just after the fill, the extension SHALL put the saved answer back, unless the applicant typed there.

#### Scenario: A slow importer
- **WHEN** a site writes its own first name a second after the fill
- **THEN** the saved first name is put back
