## MODIFIED Requirements

### Requirement: The user's own submit is tracked as Applied
After the user fills a page with the extension, the extension SHALL watch
for the user's own press of a submit control on it, and SHALL press one
itself only as Submit for me allows. When the page then shows that the application went in, the
extension SHALL add the job to the user's applications tracker at the
Applied stage, with its company, title, posting link and the date, once
per submit.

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

#### Scenario: Submit fails on a page whose help text mentions submitting
- **WHEN** the form page says "once you've successfully submitted your application" in its help text, the user presses Submit, and the page stays on the form with an error
- **THEN** nothing is tracked, no answers are saved and no notice is sent, however many times the tab is read again

#### Scenario: Another site's frame on the page
- **WHEN** an ad or widget from another site on the form page says "You've successfully applied" after the user pressed Submit
- **THEN** those words track nothing

#### Scenario: A thank-you after help text
- **WHEN** the form page already had such help text and, after the user's submit, it also says "Thank you for applying"
- **THEN** the job is tracked as Applied

#### Scenario: Auto-track turned off
- **WHEN** the user had turned tracking off before the setting was removed
- **THEN** the submit is tracked all the same


### Requirement: A written question's box has an Autofill with HireLoop AI button
After a fill, the extension SHALL draw an "Autofill with HireLoop AI" button
inside the top right corner of each written question's empty box. No setting hides it. Only a fill or a real press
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
- **WHEN** the user had hidden the buttons before the setting was removed
- **THEN** the buttons are drawn all the same


### Requirement: The extension follows the website's theme
The panel, its Settings and its sign-in form SHALL draw in the Appearance picked in the panel's Settings: the HireLoop website's (the default), this computer's, Light or Dark. On the website's, they SHALL use the pick made there. With System picked, or no pick, they SHALL draw dark when the computer is set to dark and light otherwise. Words SHALL hold 4.5:1 against what they sit on in both.

#### Scenario: Dark picked on the website
- **WHEN** the person picks Dark on the website on a computer set to light
- **THEN** an open panel turns dark at once, and later panels open dark

#### Scenario: A dark computer
- **WHEN** the panel opens on a computer set to dark and the person never picked a theme
- **THEN** it draws dark, in the side panel and on top of the page

#### Scenario: Light picked in the panel
- **WHEN** the person picks Light in the panel's Settings while the website is dark
- **THEN** the panel turns light at once and stays light

## REMOVED Requirements

### Requirement: Tick terms boxes ticks only terms, privacy and data-processing boxes
**Reason**: The person can now turn the ticking off, and it covers more agreements.
**Migration**: None; it stays on by default.

## ADDED Requirements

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

### Requirement: Tracking has no setting
The extension SHALL track the forms it fills and save their answers for every signed-in person, and SHALL ignore an off choice saved by an older version.

#### Scenario: Someone who had turned tracking off
- **WHEN** the extension is updated and they press Fill
- **THEN** the job goes on their tracker as In Progress

### Requirement: The resume sent is recorded without asking
When a tracked application goes in, the extension SHALL record the resume it attached with that application, even when it read no answers to save.

#### Scenario: A form with only a resume
- **WHEN** a form whose resume HireLoop attached is submitted and no answer was read
- **THEN** the Tracker shows that resume for the application

### Requirement: Workday has its own settings
On a Workday page the panel's Settings SHALL show "Answer No to Have You Worked Here Before?" and "Fill In My Skills", both on by default. The first SHALL answer No, marked to check, unless the company is in the applicant's experience. With the second off, the Skills box SHALL be left alone.

#### Scenario: Another site
- **WHEN** the open tab is not a Workday page
- **THEN** Settings shows neither

#### Scenario: A company the applicant worked for
- **WHEN** the question names a company in the applicant's experience
- **THEN** it is left for the applicant

#### Scenario: Skills turned off
- **WHEN** Fill In My Skills is off and the applicant presses Fill on Workday
- **THEN** nothing is searched or added in the Skills box

### Requirement: An answered field turns green
A field marked as needing the applicant SHALL turn green, and count as already filled, as soon as they answer it, and on the next Fill.

#### Scenario: The applicant picks an answer
- **WHEN** the applicant answers a field marked red
- **THEN** its mark turns green and the panel no longer lists it under Needs you

### Requirement: The saved disability answer covers accommodation questions
For an applicant who saved that they have no disability, a fill SHALL answer No to whether they request an accommodation, and N/A in a details box that asks for it, both marked to check. With any other answer it SHALL leave both blank.

#### Scenario: No disability saved
- **WHEN** a form asks whether the applicant requests a reasonable accommodation
- **THEN** No is picked and marked to check

#### Scenario: Essential functions
- **WHEN** a form asks whether the applicant can do the job with or without accommodation
- **THEN** it is left blank

### Requirement: An ethnic group question uses the saved race
A question about the applicant's ethnic group, background or origin SHALL be answered from the saved race answer.

#### Scenario: Ethnic group with a refusal saved
- **WHEN** the applicant saved that they decline to say
- **THEN** the list's refusal is picked

### Requirement: New York picks the New York City area
When a list of places has no option for the saved town, a fill SHALL pick its metropolitan area. A New York State town outside the city SHALL get the New York City area marked to check, and never when the town is far upstate.

#### Scenario: New York, NY
- **WHEN** "Where are you based?" lists "New York City metropolitan area" and "Other US city"
- **THEN** the New York City metropolitan area is picked
