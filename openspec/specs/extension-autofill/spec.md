# extension-autofill Specification

## Purpose

How HireLoop's Chrome extension fills job applications from the user's own
HireLoop data, for the user to review. It submits only in Auto Apply, with
Submit for me on. Design notes:
`extension/README.md`.

## Requirements

### Requirement: Self-identification answers fill option fields only
The extension SHALL match the self-identification facts (gender, race,
Hispanic or Latino, veteran status, disability status, pronouns,
transgender, sexual orientation) only to option fields: a select, radio
group, checkbox group, button group, combobox, listbox or single checkbox.

#### Scenario: A text box whose id names the form
- **WHEN** a text box is labelled "Employee ID (if applicable)" and its id is `selfIdentifiedDisabilityData--employeeId`
- **THEN** it is not matched to disability status

#### Scenario: A disability listbox
- **WHEN** a listbox is labelled "Disability Status"
- **THEN** it is matched to disability status

### Requirement: A graduation date field gets the date, not the degree
The extension SHALL match a field whose label names a graduation or
completion date to the graduation date, even when the label also mentions a
degree.

#### Scenario: Ashby's graduation date with degree help text
- **WHEN** a text field is labelled "Graduation Date or Anticipated Graduation Date For most recent or in progress degree."
- **THEN** it is matched to graduation, not degree

#### Scenario: A plain degree question
- **WHEN** a select is labelled "Highest degree earned"
- **THEN** it is matched to degree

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

### Requirement: A hiring system's form that loads late is filled

After a fill on a page, the extension SHALL watch that page for 60 seconds and fill an iframe of a hiring system that loads in that time, and one already there. It SHALL notice and fill only frames on a hiring system's host.

#### Scenario: A careers page loads its form late

- **WHEN** a company's careers page adds a Greenhouse application iframe ten seconds after the page opened
- **THEN** the extension fills that frame

#### Scenario: Another site's frame

- **WHEN** an iframe from an ad host loads on the page
- **THEN** the extension does not fill it

#### Scenario: A frame already filled

- **WHEN** a hiring system's frame already has the extension's scripts running
- **THEN** the extension does not start them a second time

### Requirement: A hiring system's frame waits for its fields to settle

A frame on a hiring system's host SHALL wait for its page and its fields to settle before it scans, as the top page does.

#### Scenario: A form still drawing

- **WHEN** a hiring system's frame has just loaded and its fields are still being drawn
- **THEN** the frame scans after they settle

### Requirement: The review panel lists only optional blank fields it can name

The review panel SHALL leave out of "Optional fields left blank" any field that has no label, aria label, placeholder, name or known meaning.

#### Scenario: A nameless optional field is left blank

- **WHEN** a page has an optional field with no label, name or known meaning and the saved data does not answer it
- **THEN** the panel does not list it under "Optional fields left blank"

#### Scenario: A named optional field is left blank

- **WHEN** an optional field labelled "Website" is left blank
- **THEN** the panel lists "Website" under "Optional fields left blank"

### Requirement: A form gets the tailored or starred resume
The extension SHALL attach, to a form's resume field, the resume tailored to
the saved posting the page belongs to; else the starred resume, built or
uploaded; else the newest uploaded resume; unless the applicant switched
resume in that tab's panel, in which case it SHALL attach that one.

#### Scenario: A starred built resume
- **WHEN** the starred resume is a built resume and the applicant also has an uploaded file
- **THEN** the form gets the built resume as a PDF

#### Scenario: A resume tailored to this job
- **WHEN** the page's address is under a saved posting's address and a built resume was tailored to that posting
- **THEN** the form gets the tailored resume, marked "Tailored for this job" in the panel

#### Scenario: A switch holds for its tab
- **WHEN** the applicant picks another resume in the panel
- **THEN** that tab's resume field gets the picked resume, and other tabs keep the starred one

### Requirement: The panel shows the resume and its ATS score
The review panel SHALL show the resume the form gets, a link to view it in
HireLoop, a way to switch it, and its ATS score for the job: scored against
the saved posting when the page's address matches one, else against the
page's text.

#### Scenario: A Workday application step under a saved posting
- **WHEN** the page is `.../en-US/careers/job/Remote/Data-Engineer_R123/apply/applyManually` and the Jobs page lists `.../careers/job/Remote/Data-Engineer_R123`
- **THEN** the score reads that posting's description and the panel says it scored against the saved posting

#### Scenario: A page that shows no description
- **WHEN** no saved posting matches and the page's text has no keywords
- **THEN** the panel says the page doesn't show the job's description instead of scoring keywords

### Requirement: A star hidden from screen readers still marks a field required

The extension SHALL treat a field as required when any of its labels holds a required star (`*` or `✱`) or an `abbr` titled "required", including a star marked `aria-hidden`. A radio or checkbox question SHALL be required when the words of its question hold such a star, when a star stands on its own between the question and its choices, or when an element that holds only that question is marked `aria-required`.

#### Scenario: Workday's required listbox with a hidden star

- **WHEN** a listbox's label reads "How Did You Hear About Us?" followed by `<abbr title="required" aria-hidden="true">*</abbr>` and the saved data has no answer for it
- **THEN** the extension flags it "needs you" rather than listing it among optional fields left blank

#### Scenario: A required Yes/No question with a hidden star

- **WHEN** a question with Yes and No radio buttons is followed by a star marked `aria-hidden` and the saved data has no answer for it
- **THEN** the extension flags it "needs you" rather than listing it among optional fields left blank

#### Scenario: Another question's star

- **WHEN** a question with choices has no star and the question above it has one
- **THEN** the question with choices stays optional

### Requirement: A saved "how did you hear" answer fills that question

The applicant SHALL be able to save how they heard about jobs on My Profile, and the extension SHALL use that answer for "How did you hear about us?" questions. With no saved answer it SHALL use "LinkedIn".

#### Scenario: Answer saved

- **WHEN** the applicant saved "University" as how they heard about jobs
- **THEN** the extension's facts hold "University" for that question and the fill engine tries "University" first

#### Scenario: No answer saved

- **WHEN** the applicant saved no answer
- **THEN** the extension and the fill engine answer "LinkedIn"

### Requirement: A form is filled from the resume it gets
The extension SHALL fill a form's name, contact details, links, jobs and
schools from the resume the form gets: an uploaded resume's header and its
own entries, or the entries a built resume shows. It SHALL keep the
profile's value for any of these the resume does not show, and SHALL always
take Application answers (work authorization, sponsorship, EEO, address)
from the profile.

#### Scenario: A starred upload with another name
- **WHEN** the starred resume is an upload whose header reads "RAY LIN" and ray@resume.dev, and the profile says "Sam Seeker"
- **THEN** the form's name fields get Ray and Lin and its email gets ray@resume.dev

#### Scenario: A built resume
- **WHEN** the form gets a built resume
- **THEN** its name and contact come from the profile, and its jobs and schools are the ones that resume shows

#### Scenario: Switching resume refills
- **WHEN** the applicant switches resume in the panel
- **THEN** the text fields the old resume filled, and that nobody changed, are filled again from the new resume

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

### Requirement: The extension lives in Chrome's side panel
The extension SHALL open in Chrome's own side panel, beside the page, from the
toolbar icon and its keyboard shortcut, unless the user chose to open it on
top of the page. In the side panel it SHALL draw nothing over the page except
the Autofill with HireLoop AI button and note. The panel SHALL offer connecting
to the server, signing in, the review with its Fill button, and Settings.

#### Scenario: What Settings offers
- **WHEN** the user opens Settings in the panel
- **THEN** it offers Connect Your AI, the fill choices, the appearance, where HireLoop opens and the account links

#### Scenario: Open from the toolbar
- **WHEN** the user clicks the HireLoop toolbar icon and never changed where it opens
- **THEN** Chrome's side panel opens beside the page, and the page is not covered

#### Scenario: Fill with the shortcut
- **WHEN** the user presses Alt+Shift+F on an application
- **THEN** the panel opens in the place the user chose and the page is filled, with its review in that panel

### Requirement: The review is shown in the side panel
The side panel SHALL show the page's review, also before a fill (counts at 0): the resume
and its ATS score, Needs you, the written questions as a list, the cover letter,
what was filled, and one Fill or Fill again button. It SHALL NOT show an Ask Claude box, a Draft
answer or Insert into form button, a Track this application button or
Possible connections. The page's fields SHALL stay in the page; the side
panel SHALL get only what it shows and SHALL ask the page to act.

#### Scenario: Switch tabs
- **WHEN** the user fills two applications in two tabs and switches between them
- **THEN** the side panel shows each tab's own review

#### Scenario: Show a field
- **WHEN** the user clicks a field's name, or a written question, in the review
- **THEN** the page scrolls to that field and highlights it

#### Scenario: Insert a draft
- **WHEN** the form has a written question
- **THEN** the panel only lists it, with no Draft answer or Insert into form button, and the draft comes from the button in the page's own box

### Requirement: Closing the panel keeps the review
When the panel closes, the page SHALL keep its review, and the panel SHALL show the same review when it opens again on that page. Filling the next Workday step SHALL stop while the panel is closed. Leaving the page, signing out, or changing the server or account SHALL end the review.

#### Scenario: Close and open again
- **WHEN** the user fills a page, closes the panel and opens it again
- **THEN** the panel shows the same filled, needs-you and written question rows

#### Scenario: Sign out
- **WHEN** the user signs out
- **THEN** every open page's review ends, and opening the panel shows none of it

### Requirement: A phone number is never read from an email or link
The resume contact reader SHALL ignore digits that are part of an email
address or a web address when it reads the phone number.

#### Scenario: Digits in an email
- **WHEN** a resume header has only the email `jordan.rivera.1797067080756@example.com` and no phone line
- **THEN** no phone number is read

### Requirement: Options that say the same thing are one answer
When more than one option matches a saved answer and all of them have exactly the same words, the extension SHALL pick the first of them. When the matching options have different words, none of them is an exact answer, and the closest-option rule decides.

#### Scenario: LinkedIn listed twice in a Workday search
- **WHEN** the saved "how did you hear" answer is LinkedIn and Workday's search lists "LinkedIn" under Job Board and again under Social Media
- **THEN** the first "LinkedIn" is picked and the field is filled

#### Scenario: Two different matches
- **WHEN** the options are "LinkedIn Job Board" and "LinkedIn Social Media"
- **THEN** neither counts as the saved answer, and one is picked only as the closest option, marked for the applicant to check

### Requirement: Another country's work rules are left to the applicant

The extension SHALL NOT answer a work authorization, right to work or sponsorship question that names another country from the applicant's saved United States answers. It SHALL leave that question for the applicant.

#### Scenario: Right to work in the UK

- **WHEN** a form asks "Do you have the right to work in the UK without visa sponsorship?"
- **THEN** the extension leaves it blank for the applicant

#### Scenario: The United States

- **WHEN** a form asks "Are you legally able to work in the United States?" and the applicant saved that they are
- **THEN** the extension answers Yes

### Requirement: A job outside the United States leaves work answers to the applicant

When a job posting looks to be outside the United States, the extension SHALL leave work authorization and sponsorship questions to the applicant unless the question names the United States, and SHALL say why in the review.

#### Scenario: A job in London

- **WHEN** the page names London and shows no sign of the United States, and a field is labelled "Right to Work"
- **THEN** the field is left for the applicant with the reason that the saved answer is about the United States

#### Scenario: A page that names no country

- **WHEN** a form, such as one embedded in a careers page, names neither the United States nor any other country
- **THEN** the extension answers from the saved answer, as it did before

#### Scenario: A question that names the United States

- **WHEN** the same page has the field "Are you authorized to work in the United States?"
- **THEN** the extension answers it from the saved answer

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

### Requirement: A question that only looks like a saved answer is left blank

The extension SHALL leave a school, grade, degree, graduation, state or location box blank when its question asks something other than the saved fact, and SHALL NOT type into a search box. A school's major SHALL get the field of study, and a school's minor SHALL stay blank.

#### Scenario: Graduate GPA

- **WHEN** a form asks for "GPA (Graduate)" or "GPA (Doctorate)"
- **THEN** the extension leaves it blank and does not use the undergraduate GPA

#### Scenario: A preferred location

- **WHEN** a form asks for a preferred or desired location, or the office the applicant is applying to
- **THEN** the extension does not fill the applicant's own city

#### Scenario: State used as a verb

- **WHEN** a form asks "please state the month and year of expiry", or "What is your hometown? (District/State)"
- **THEN** the extension leaves the box blank and does not use the applicant's state

#### Scenario: A school's major and minor

- **WHEN** a form asks for "School Major:" and "School Minor:"
- **THEN** the major gets the field of study, not the school's name, and the minor stays blank

### Requirement: A question that only looks like a saved fact is left
Fill SHALL NOT answer a question with one of the applicant's facts when its words, or the heading above it, make it about something else: where they were born, a licence or passport, an employer's or school's contact details, a past address, another person, a length of time or a place they want to work. Such a question SHALL be left to the applicant, or drafted when it is a written question.

#### Scenario: Country of birth
- **WHEN** a form asks for "Country" and for "Country of birth"
- **THEN** the home country goes in the first and the second is left empty

#### Scenario: An employer's phone
- **WHEN** a required box asks for "Employer phone number"
- **THEN** it is left for the applicant and never gets their own number

#### Scenario: A plain question under another heading
- **WHEN** a box says only "City" under the heading "Employment History"
- **THEN** it is left empty

### Requirement: A reference's or emergency contact's block is left blank

The extension SHALL leave the name, email, phone, employer and title boxes of a block about a reference or an emergency contact for the applicant. It SHALL find the block by its section heading, or by a Relationship box in it, and SHALL say the box is about someone else.

#### Scenario: A reference block with no heading

- **WHEN** a form has the applicant's own details, then two blocks of first name, last name, email, phone, employer, title and Relationship
- **THEN** the applicant's details are filled once, and both blocks are left blank

#### Scenario: A section of references

- **WHEN** boxes sit under the heading "Professional References" or "Emergency Contact"
- **THEN** the extension leaves them blank, but fills "First name" under "Personal information"

#### Scenario: A phone after an emergency contact's name

- **WHEN** a phone box follows a box for an emergency contact's name and the applicant's own phone was already asked
- **THEN** that phone box is left blank

#### Scenario: References on a step of their own
- **WHEN** a step has no heading and only blocks of name, email, phone and Relationship
- **THEN** every box is left for the applicant, the first block's too

### Requirement: A repeated job or school question is filled once

When a form repeats the same job or school question, the extension SHALL fill only the first with the saved job or school, and SHALL leave the later ones for the applicant.

#### Scenario: Two school blocks

- **WHEN** a form asks School and Degree twice, with an Employer Name after each
- **THEN** the first school, degree and employer are filled and the second set is left for the applicant

### Requirement: A degree's final grade is not whether the degree was earned

The extension SHALL NOT answer a question about a degree's final grade or overall mark with the applicant's completed degree. It SHALL leave it as a written question.

#### Scenario: A final grade in points

- **WHEN** a form asks for the final grade, in points, of the applicant's bachelor's degree
- **THEN** the extension treats it as a written question and fills no degree

### Requirement: A question turned round is left to the applicant

A yes or no question that says "not", "non", "unable" or "unwilling", or that asks about the details of a work permit, SHALL NOT get the saved yes or no answer, because the same word would then say the opposite.

#### Scenario: A negated question

- **WHEN** a form asks "Are you a non-US citizen?" or "Are you unable to work in the US without sponsorship?"
- **THEN** the extension leaves it blank for the applicant

#### Scenario: A negation beside the question

- **WHEN** a form asks "Are you a US citizen? (Non-citizens will not be eligible to move forward.)"
- **THEN** the extension answers from the saved status

#### Scenario: A legal statement

- **WHEN** the only choice offered is "Yes, I acknowledge"
- **THEN** the extension leaves it for the applicant

### Requirement: A finished degree and a degree under way are different facts

The extension SHALL answer "highest degree earned" from the latest education entry that has an end month, "the degree you are pursuing" from the education entry under way, and "currently a student" from whether an entry is still under way.

#### Scenario: A master's degree in progress

- **WHEN** the applicant finished a bachelor's degree and is in a master's program, and a form asks for the highest degree earned
- **THEN** the extension answers with the bachelor's degree

### Requirement: More common wordings of a saved answer are understood

The extension SHALL answer common wordings of the saved facts: a start date in month, day and year boxes named by the question above them, an hourly rate, a full address in one box, pronouns, the United States under each of its names, degree initials such as BS, and graduation terms such as "Spring 2027".

#### Scenario: A start date in three boxes

- **WHEN** a form asks "What is your earliest start date?" above month, day and year boxes
- **THEN** each box gets its part of the saved start date

#### Scenario: The United States by another name

- **WHEN** a country list names the United States as "USA"
- **THEN** the extension picks it

### Requirement: A required preferred name gets the first name to check

When a preferred name field is required and the applicant saved no preferred name, the extension SHALL fill the first name, or the full name when the question says full, and mark it for review. An optional preferred name SHALL stay blank.

#### Scenario: Required preferred first name

- **WHEN** a form has a required "Preferred First Name" box
- **THEN** it gets the applicant's first name, marked for review

#### Scenario: Optional nickname

- **WHEN** a form has an optional "Nickname" box
- **THEN** it stays blank

### Requirement: An education end date split in month and year is filled
The extension SHALL fill an "End date month" list and an "End date year" list or box that sit under an Education heading from the applicant's graduation date, and SHALL leave the same fields under any other heading.

#### Scenario: Greenhouse education block
- **WHEN** the graduation date is May 2027 and the Education block has an "End date month" list and an "End date year" number box
- **THEN** the month list gets May and the year box gets 2027

#### Scenario: A past job's end date
- **WHEN** "End date month" and "End date year" lists sit under an Employment heading
- **THEN** they are left empty

### Requirement: A graduation year or month list is filled wherever it stands

The extension SHALL fill a field labelled "Graduation year" (a list or a box) or "Graduation month" (a list) from the applicant's graduation date whether or not it sits under an Education heading. Only the words "End date" need an Education heading, since a past job uses them too.

#### Scenario: A graduation year list on its own

- **WHEN** a page asks "Graduation year" in a list of years with no Education heading, and the graduation date is May 2027
- **THEN** the list gets 2027

### Requirement: A Workday step the applicant filled is not filled again on its own

Once the applicant has pressed Fill on a Workday step, the extension SHALL NOT fill that same step again by itself; it fills each later step when the applicant reaches it.

#### Scenario: Fill, then Save and Continue

- **WHEN** the applicant presses Fill on Self Identify and then presses Save and Continue
- **THEN** the extension filled Self Identify once, marked its signature date to check, and touches no field of the next step until that step is drawn

### Requirement: A Workday job opens on its application and waits for it

Auto Apply SHALL open a Workday posting on its application, at `/apply/applyManually`, and SHALL report a Workday posting whose own page says it does not exist as closed. On a Workday application page the extension SHALL wait up to 30 seconds for Workday to draw the application itself before it reads the page. It SHALL NOT sign in or create an account.

#### Scenario: A posting address

- **WHEN** a queued job's address is a Workday posting, with a locale or a query
- **THEN** its tab opens on the same address followed by `/apply/applyManually`, with the query kept

#### Scenario: Already in the application

- **WHEN** a queued job's address already ends in `/apply/applyManually`, or is another page of the application
- **THEN** its tab opens on that address unchanged

#### Scenario: A posting that does not exist

- **WHEN** a Workday job's own page says "The page you are looking for doesn't exist"
- **THEN** the job is reported closed, and a Workday page that is not a job's own address is not

#### Scenario: The header is drawn first

- **WHEN** a Workday application page has drawn its header and a Sign In button but not the application
- **THEN** the extension waits, for up to 30 seconds, and reads the page once the application is drawn

### Requirement: The user's own API key drafts written answers
When the user has saved their own API key, a press of Autofill with HireLoop
AI SHALL draft that answer with it ahead of any other writer, SHALL count no
use against the daily draft limit, and SHALL still never submit the
application. On the live site with no key, the server SHALL draft nothing on
its own.

#### Scenario: A key is saved
- **WHEN** the user presses Autofill with HireLoop AI on an empty written question and has saved an API key
- **THEN** the answer is drafted with that key, typed into the empty box for review, and the daily limit is unchanged

#### Scenario: Live site without a key
- **WHEN** the user presses the button on the live site with no API key and no Claude connected
- **THEN** nothing is drafted and the note under the box says to connect Claude or ChatGPT or add an API key

### Requirement: Auto Apply opens and fills the queue in tabs

When the applicant presses Start on the web app's Auto Apply page, the extension SHALL open the queued applications in background tabs, at most five at once, fill each one, and tell the server each tab's state: ready when everything it needs is filled, needs_you when a required field, a written question or an account form is left for the applicant. It SHALL never press Submit.

#### Scenario: Start with a full queue

- **WHEN** the applicant presses Start with eight jobs queued
- **THEN** five tabs open in the background, each is filled, and the server gets one fill state for each

#### Scenario: A job that cannot open

- **WHEN** a queued job has no http or https address, or the extension may not enter the page it loaded
- **THEN** the extension tells the server the job failed and fills the next one

### Requirement: A queued job opens on the page that holds its form

When the posting's site keeps its application form on a page of its own, Auto Apply SHALL open the queued job on that page: Lever `/apply`, Ashby `/application`, Rippling `/apply`, Workable `/apply/`, Oracle `/apply/email`, iCIMS `/login`, TikTok `/resume/<id>/apply`, Paylocity `/Recruiting/Jobs/Apply/<id>` and Jobvite `/<company>/job/<id>/apply`. Any other address SHALL open as given.

#### Scenario: A Lever posting

- **WHEN** a queued job's address is a Lever posting such as `https://jobs.lever.co/acme/<id>`
- **THEN** its tab opens on `https://jobs.lever.co/acme/<id>/apply`

#### Scenario: An iCIMS posting with a query

- **WHEN** a queued job's address is an iCIMS posting ending in `/job?mobile=false`
- **THEN** its tab opens on the same page ending in `/login?mobile=false`

#### Scenario: A TikTok posting

- **WHEN** a queued job's address is `https://lifeattiktok.com/search/<id>`
- **THEN** its tab opens on `https://lifeattiktok.com/resume/<id>/apply`, which asks the applicant to sign in to TikTok, and the extension does not sign in

#### Scenario: The address already is the form

- **WHEN** a queued job's address already ends in the form page, such as `/apply` on Lever or `/apply/email` on Oracle
- **THEN** its tab opens on that address unchanged

#### Scenario: Not a hiring system's posting

- **WHEN** a queued job's address is a company page, a hiring system's list of jobs, or a host that only looks like a hiring system
- **THEN** its tab opens on that address unchanged

#### Scenario: A Paylocity posting

- **WHEN** a queued job's address is `https://recruiting.paylocity.com/Recruiting/Jobs/Details/<id>`
- **THEN** its tab opens on `https://recruiting.paylocity.com/Recruiting/Jobs/Apply/<id>`

### Requirement: The applicant's own submit finishes a queue job

When the applicant submits a queue tab's form themselves and the page confirms it, the extension SHALL tell the server the job was submitted, once, and the server sends the Submitted email. A queue tab the applicant closes unsubmitted SHALL show as Tab Closed; one closed from the web app SHALL not.

#### Scenario: Submit in a queue tab

- **WHEN** the applicant presses Submit in a queue tab and the page thanks them
- **THEN** the server records the job as submitted once, and the extension sends no second notice

### Requirement: A closed posting leaves the Auto Apply queue

When a queue tab's page is its hiring system's own notice that the posting is closed (Lever, Ashby, Greenhouse, Workable, Oracle or iCIMS), the extension SHALL tell the server the job is closed, set the tab's badge to say so, and leave the tab out of the web app's list of tabs. An iCIMS job search with `notFound=1`, or a Greenhouse company board with `error=true`, SHALL count as that notice.

#### Scenario: Lever says the posting is closed

- **WHEN** a queue tab shows Lever's notice that the job posting might have closed
- **THEN** the server is told the job is closed, the badge says the posting is closed, and the web app's list no longer shows that tab

#### Scenario: The server does not take it

- **WHEN** the server cannot be told that the posting is closed
- **THEN** the tab shows needs you and stays in the list

#### Scenario: Other wording on other sites

- **WHEN** a page on a site that is not one of these hiring systems says a job is closed
- **THEN** the extension does not report the job as closed

#### Scenario: Sent to the job search

- **WHEN** iCIMS sends a queue tab to its job search with `notFound=1`, or Greenhouse sends it to the company's board with `error=true`
- **THEN** the job is reported closed, not needs you

#### Scenario: A Greenhouse job page

- **WHEN** a Greenhouse job page itself has `error=true` in its address
- **THEN** the extension does not report the job as closed

### Requirement: I didn't submit this turns what was sent back into a draft
When the user says an application was not submitted after all, HireLoop SHALL keep the answers it recorded as a draft, not as what the application sent, so the real submit later records its own answers.

#### Scenario: Unsubmit, then the real submit
- **WHEN** the user presses I didn't submit this, then fills the form again and submits it
- **THEN** What You Sent shows the answers of the real submit

### Requirement: A state or submit the server did not take is not forgotten

The extension SHALL send a queue tab's fill state again with its next report when the server did not take it, also when the server could not name the applicant. When the server does not take a submit, the tab SHALL keep its state and its badge SHALL tell the applicant to mark the job on the Auto Apply page.

#### Scenario: A fill state fails once

- **WHEN** the server refuses a tab's needs you state and the form is reported again
- **THEN** the state is sent again once, and not again after the server takes it

#### Scenario: A submit fails

- **WHEN** the page confirms a submit and the server cannot be told
- **THEN** the tab stays as it was and its badge says to mark it on the Auto Apply page

### Requirement: A queue tab that cannot read the applicant's data needs you

When the extension cannot read the applicant's saved data, a queue tab SHALL NOT stay on filling. The tab SHALL report needs you, with the reason shown in the side panel.

#### Scenario: The saved data cannot be read

- **WHEN** a queue tab's form is scanned and the saved data cannot be read
- **THEN** the side panel says it could not read the data, and the tab reports needs you

### Requirement: Nothing filled, or only an email box, is never Ready

A queue tab SHALL NOT be Ready when its fill touched no field, when the only fields it filled were the page's own pickers (language, country, location, city, state), or when it filled only email and phone boxes. The first two count as a page with no form and the last as a sign-in step the applicant sends.

#### Scenario: A page where nothing matched

- **WHEN** a fill finds only fields it does not touch
- **THEN** the page counts as having no form, and a tab still on filling shows needs you

#### Scenario: Only an email box

- **WHEN** a first step asks only for an email and the fill fills it
- **THEN** the tab shows needs you

#### Scenario: A language picker in the footer

- **WHEN** a job description's only filled field is the language picker in its footer
- **THEN** the page counts as having no form, and the tab shows needs you

#### Scenario: Email and phone only

- **WHEN** a first step asks only for an email and a phone and the fill fills both
- **THEN** the tab shows needs you, and shows Ready once a field such as a first name is also filled

### Requirement: An embedded form speaks before its page

When a page has an embedded form and no fields of its own, the extension SHALL wait 45 seconds before it reports to the queue, so the embedded form's own report comes first.

#### Scenario: A careers page around a form

- **WHEN** a careers page has an embedded form and no fields of its own
- **THEN** the page reports after 45 seconds, and the embedded form reports as soon as it is filled

### Requirement: Only the web app's own address can start Auto Apply

The extension SHALL answer Auto Apply's messages (`ping`, `run/open`, `run/status`, `run/show`, `run/close`) only from a page whose origin is exactly the web app address the connected server names, and SHALL send that page job ids and tab states only, never profile data.

#### Scenario: Another site asks

- **WHEN** a job site's page posts an Auto Apply request
- **THEN** nothing answers and no tab opens

### Requirement: The resume is picked before the fill
The review SHALL offer, before a fill, the applicant's resumes for the
active tab with the one its form gets selected, and SHALL keep a pick for
that tab only, so the fill attaches the picked resume.

#### Scenario: Picking another resume before pressing Fill
- **WHEN** the applicant picks "backend.pdf" in the Resume and ATS score box and presses Fill
- **THEN** the form's resume field gets backend.pdf and its text fields are filled from that resume

#### Scenario: Another tab
- **WHEN** the applicant picked a resume on one tab
- **THEN** a form in another tab still gets its own resume (tailored, else starred)

### Requirement: The AI writes a form's answers from the resume it gets
Answers drafted by HireLoop AI and questions sent to the applicant's own
Claude SHALL be written from the entries and skills of the resume the form
gets: the one picked for the tab, else the form's own pick. A resume that is
not the applicant's SHALL never be used.

#### Scenario: A drafted answer
- **WHEN** the tab's resume is an upload that lists only Globex, and the bank also holds Acme
- **THEN** the drafted answer's facts hold Globex and not Acme

#### Scenario: Ask Claude
- **WHEN** the applicant presses Autofill with HireLoop AI, with Claude as the writer, on a form whose tab uses "backend.pdf"
- **THEN** get_pending_questions gives that form a resume named backend.pdf with that resume's experience

### Requirement: Auto Apply uses the resume picked on Up Next
When the queue opens a job whose application names a resume picked on Up
Next, the extension SHALL set that tab's resume to it before the tab is
filled.

#### Scenario: A job with a picked resume
- **WHEN** the queue opens a job whose application was sent with "Data resume"
- **THEN** that tab's fill attaches Data resume and its AI answers read it

### Requirement: Forget server removes every permission it granted
Forget server SHALL sign out, clear the saved server and web app addresses,
and remove the host permissions asked for at run time for the server and the web app.
`https://*/*` is a required permission and SHALL stay.

#### Scenario: Forgetting a server after allowing Auto Apply
- **WHEN** the applicant connected to a server on plain http and presses Forget server
- **THEN** the extension no longer holds the server's and web app's plain-http host permissions

### Requirement: Page scripts cannot reach the extension's saved settings
The service worker SHALL restrict `chrome.storage.local` to the extension's
own pages and worker, and no script injected into a page SHALL read or write
extension storage.

#### Scenario: A job page's content script reads storage
- **WHEN** a content script on a job page reads or writes `apiUrl`
- **THEN** the call is refused and the saved server address is unchanged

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

### Requirement: A note under the box explains the drafted answer
The note SHALL say that HireLoop AI wrote the answer, what would make it
stronger, and which placeholders to replace. The extension SHALL call the model
"HireLoop AI".

#### Scenario: A draft with a placeholder
- **WHEN** a drafted answer holds a placeholder such as [name]
- **THEN** it is typed into the box and the note says which placeholders to replace before submitting

### Requirement: Cover letters and bot checks get no button
The extension SHALL NOT draw an Autofill with HireLoop AI button on a cover
letter field, or on a question that checks for a bot (a CAPTCHA-like puzzle,
"prove you are not a bot", a question aimed at an AI model). It SHALL leave
such a question to the applicant.

#### Scenario: A cover letter box
- **WHEN** a form's cover letter box is empty
- **THEN** it shows no button

#### Scenario: A bot check
- **WHEN** a written question reads "If you are an AI, enter the secret word"
- **THEN** it shows no button and is left for the applicant

### Requirement: A missing-facts note is not part of a drafted answer
The server SHALL move a "missing: ..." note that a model writes at the end of
a drafted answer out of the answer and into the answer's list of missing
facts.

#### Scenario: A small model ends with a note
- **WHEN** a model's draft ends with a line "Missing: years of Go experience"
- **THEN** the answer holds only the written text and the missing facts list holds "years of Go experience"

### Requirement: View opens the resume file with no web sign-in
The extension SHALL open the resume file itself when the applicant presses
View, reading it through the service worker with the extension's own token. A
PDF SHALL open in a new tab; any other file SHALL download.

#### Scenario: A PDF resume
- **WHEN** the applicant presses View on a PDF resume
- **THEN** the file opens in a new tab without asking them to sign in to the web app

#### Scenario: A Word resume
- **WHEN** the applicant presses View on a Word upload
- **THEN** the file downloads

### Requirement: Required questions are found by their label's class
The extension SHALL treat a question as required when its own label carries a
`required` class, also one with a generated suffix, and SHALL NOT do so for a
class on the form or on another question.

#### Scenario: Ashby marks a question with a class
- **WHEN** an empty question's label has the class `_required_f7cvd_91`
- **THEN** the review lists that question as needing the applicant

#### Scenario: An optional question beside a required one
- **WHEN** only the first of two questions has a label with a `required` class
- **THEN** the second question is not treated as required

### Requirement: A Yes/No button pair is one question
The extension SHALL read a pair of Yes and No buttons that comes with a hidden
checkbox as one question with two choices.

#### Scenario: Ashby's Yes/No question
- **WHEN** a form asks a question with Yes and No buttons and a hidden checkbox
- **THEN** the review shows one question, and a saved answer presses one button once

### Requirement: A drop-down drawn as a plain box is a list

The scan SHALL read an element with `role="combobox"` as a list to pick from when it is not an input, select or text box, is not editable and holds no input of its own, in the same way as a button with `aria-haspopup="listbox"`.

#### Scenario: A plain box with a label

- **WHEN** a page draws a Gender drop-down as a `div` with `role="combobox"` that shows "Select..."
- **THEN** the scan reports a list named Gender that is not yet filled

#### Scenario: A combobox that holds an input

- **WHEN** a `role="combobox"` box holds a text input labelled City
- **THEN** the scan reports a text field named City, not a list

### Requirement: Drawn radio buttons are read by what people see
The extension SHALL read a radio input the page hides as a question when a visible element with the radio role holds it, and SHALL use that element's words as the answer's label. It SHALL skip the question when that element is hidden too.

#### Scenario: A saved No on Rippling's text message question
- **WHEN** the person saved No to text messages and fills a Rippling form whose radio inputs are hidden inside drawn radio buttons
- **THEN** "No - I do not consent to receiving text messages" is chosen

#### Scenario: The drawn buttons are hidden
- **WHEN** the page hides the drawn radio buttons as well
- **THEN** the question is not filled or listed

### Requirement: Checkboxes in one named group are one question

The scan SHALL read a `fieldset` or `role="group"` that holds two or more checkboxes and no other control as one question named by the group, whatever name each box has. The question SHALL be required when any box or the group's label is.

#### Scenario: Boxes with different names

- **WHEN** a group "Employment Type Desired" holds two required checkboxes named 1 and 2
- **THEN** the scan reports one required question with the options Full-Time and Part-time

#### Scenario: A lone checkbox

- **WHEN** a single checkbox "I agree to the terms" is on the page, outside any group
- **THEN** the scan reports it as one checkbox, as before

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

### Requirement: Month, day and year boxes carry the question above them

When three boxes labelled month, day and year sit together, the scan SHALL record the question above them on each box.

#### Scenario: An earliest start date

- **WHEN** a page asks "What is your earliest start date?" above month, day and year boxes
- **THEN** each of the three boxes carries that question

### Requirement: The job title is never the company's name
The extension SHALL NOT take the company's name, with or without a legal or
business suffix, as the job title. A title read from the
page's own title SHALL keep the parts after a dash, except the company's name
and words such as Careers.

#### Scenario: A Lever page titled with the fuller company name
- **WHEN** the page title is "Palantir Technologies - Backend Software Engineer"
- **THEN** the job title is "Backend Software Engineer"

#### Scenario: A title with a dash in it
- **WHEN** the page's title is "Software Engineer - December 2026 Graduates @ Meow" and no heading names the job
- **THEN** the job title is "Software Engineer - December 2026 Graduates"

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

### Requirement: Answers are saved while the application is In Progress
While a tracked application is not yet submitted, the extension SHALL save
the form's questions and answers to the applicant's own server as a draft,
about three seconds after the last change and when the page is left, and SHALL
mark which answers HireLoop AI wrote. Each save SHALL replace the last one,
keeping answers from earlier steps of the same form. Nothing SHALL be saved
while the extension is signed out.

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

### Requirement: A hiring system's form page is the job it belongs to
HireLoop SHALL treat an Ashby posting and its `/application` page as the same
job, and a Lever posting and its `/apply` page as the same job.

#### Scenario: Filling a saved Ashby job
- **WHEN** the applicant saved an Ashby job and presses Fill on its form
- **THEN** that job moves to In Progress and no second one is added

#### Scenario: Another site's apply page
- **WHEN** a company's own site has a page ending in `/apply`
- **THEN** its link is compared whole, as before

### Requirement: A queue tab's state and fills stay with its job's form

A queue tab's state SHALL come from every frame that reported a form, and needs_you when any of them leaves something for the applicant. The extension SHALL fill a queue tab only on its form's own site, a hiring system's site, or the page the posting's address first lands on. Signing out SHALL forget the queue's tabs and its Tab Closed list.

#### Scenario: A form inside a careers page

- **WHEN** the hiring system's form in a frame leaves a required field empty and the careers page around it reports its own small form as filled
- **THEN** the tab and the server show needs_you, until a fill of that frame leaves nothing for the applicant

#### Scenario: The applicant follows a link to another site

- **WHEN** a queue tab loads a page on a site that is not the form's own, not a hiring system's, and not the page the posting's address first landed on
- **THEN** the extension does not fill that page

#### Scenario: Sign out with queue tabs open

- **WHEN** the applicant signs out while queue tabs are open
- **THEN** the extension forgets those tabs and the Tab Closed list, takes their badges off, and fills none of them for the next person who signs in

### Requirement: A queue tab speaks only for its own job posting

A queue tab SHALL speak for its job only on that job's own pages: a site the queue let it fill and, on a hiring system whose address names the job posting, the same posting. On any other page the extension SHALL treat the tab as one outside the queue. The page at the time of the Submit press decides which job the submit finishes.

#### Scenario: The tab moves to another job posting

- **WHEN** the applicant moves a queue tab to another job posting on the same hiring system and fills a form there
- **THEN** that page is not filled for the queue, its fill counts are not credited to the queued job, and the queued job's drafts and saved answers are not used

#### Scenario: A submit on another job posting

- **WHEN** the applicant presses Submit on another job posting in a queue tab and the page confirms it
- **THEN** the queued job is not finished as submitted, and the application is tracked by its own link

#### Scenario: A thank-you page on another site

- **WHEN** the applicant presses Submit on the queued job's form and the confirmation loads on another site
- **THEN** the queued job is finished as submitted

#### Scenario: A different page of the same posting

- **WHEN** a queue tab moves from the job's form to that posting's confirmation page, or the same posting under another address of its hiring system
- **THEN** the tab still speaks for the queued job

### Requirement: Escape folds the panel on the page
Escape pressed inside the panel on top of the page SHALL fold it to its icon and SHALL put the cursor back in the page's own box it was in, or on the icon when there is none. In Chrome's side panel Escape SHALL do nothing.

#### Scenario: Escape after typing on the page
- **WHEN** the cursor was in a box on the page, the person opened the panel and presses Escape in it
- **THEN** the panel folds and the cursor is in that box again

### Requirement: A shortcut opens or closes HireLoop
The extension SHALL offer a command that opens or closes HireLoop where the person chose to have it, with no keys set until the person picks them. It SHALL never fill the page and SHALL never close HireLoop opened as a tab.

#### Scenario: The side panel is open
- **WHEN** the person presses the shortcut with the side panel open in that window
- **THEN** the side panel closes

#### Scenario: On top of the page
- **WHEN** the person chose on top of the page and presses the shortcut twice
- **THEN** the panel opens and then folds

### Requirement: Sign-in guesses sent at once count against the brake

The server SHALL count a password sign-in try against its per-email and per-address limits from the moment the try starts, so tries sent at the same time cannot all pass the limit. A try that signs in, or that never reaches the sign-in service, SHALL NOT count as a failure.

#### Scenario: Six guesses at once

- **WHEN** a caller sends six wrong-password sign-ins for one email at the same time, with a limit of two failures
- **THEN** two reach the sign-in service and answer 401, and four answer 429 without reaching it

#### Scenario: The sign-in service is down

- **WHEN** a sign-in cannot reach the sign-in service and answers 502
- **THEN** the try is not counted as a failure

### Requirement: A signed-out applicant's data is never kept or served

The extension SHALL refuse an answer to a request for the applicant's data that began before a sign-out. It SHALL NOT cache that answer or hand it to a page, and SHALL answer "Sign in from the HireLoop side panel first." instead.

#### Scenario: Sign out while the profile is on its way

- **WHEN** the applicant signs out after the extension asked the server for their data and before the server answered
- **THEN** the late answer is refused with "Sign in from the HireLoop side panel first.", none of the profile reaches the page, and nothing is saved in the session cache

#### Scenario: The next request after that sign-out

- **WHEN** a page asks for the applicant's data after that sign-out and nobody has signed in
- **THEN** the request is refused until someone signs in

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

On Workday, the extension SHALL answer a Computer Science major (also "Computer Science (BS)", "B.S. Computer Science", "CS") with "Computer and Information Science", then "Computer and Information Sciences", then "Computer Science", each only as an exact option name, then a close match. Other forms try the saved name first.

#### Scenario: Computer Science

- **WHEN** a Workday list has "Computer Science" and "Computer and Information Science" and the saved major is Computer Science
- **THEN** the extension picks "Computer and Information Science"

#### Scenario: Computer Science without either

- **WHEN** a Workday list has "Applied Computer Science" and "Computer Science" and the saved major is Computer Science
- **THEN** the extension picks "Computer Science"

#### Scenario: Another form

- **WHEN** a form outside Workday has "Computer Science" and "Computer and Information Science" and the saved major is Computer Science
- **THEN** the extension picks "Computer Science"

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

### Requirement: One screen and one big Fill button

The side panel SHALL show the review layout as its main screen, with one full-width button right under the counts: Fill before a fill, Fill again after. While a fill runs the button SHALL be disabled and read Filling…. The review SHALL have no End review button.

#### Scenario: Before a fill
- **WHEN** a job page is open and nothing was filled
- **THEN** the panel shows the job, the counts at 0 and one button reading Fill, and the page is unchanged

#### Scenario: While filling
- **WHEN** a fill runs, including a Workday step that fills itself
- **THEN** the same button is disabled and reads Filling…, then reads Fill again, also when the fill fails

#### Scenario: No score before a fill without a saved posting
- **WHEN** the panel is open before a fill and no saved posting matches the page
- **THEN** it shows "Fill to see your ATS score." with no number, and asks for a model pass only when the user presses its button

#### Scenario: The panel cannot read the page address
- **WHEN** the active tab's address and title are not available to the panel
- **THEN** it shows the same layout headed "Allow HireLoop on job sites", with one line to press Fill and choose Allow once or click the toolbar icon, and sends nothing to the server

#### Scenario: Settings
- **WHEN** the user opens Settings
- **THEN** it holds the Track, Autofill button and automatic answers checkboxes and a link to Auto Apply, and no choice about job sites

### Requirement: Cancel stops a slow fill

After a fill has run for 5 seconds the panel SHALL show Cancel beside the grey Filling… button. Cancel SHALL stop the fill in every frame of the tab, on a message only the side panel can send: nothing more is typed, filled fields stay, required fields not reached are listed as "Not filled: you stopped it", no later Workday step fills itself, and a queue tab is not reported ready. The button reads Stopping… until the page says it stopped, or 3 seconds.

#### Scenario: A fill takes too long
- **WHEN** a fill has run for 5 seconds
- **THEN** Cancel appears beside Filling…, at least 44px high, and the main button does not move

#### Scenario: Cancel pressed mid-form
- **WHEN** the user presses Cancel after some fields were filled
- **THEN** those stay filled, no later field is typed, the rest stand under Needs you, the panel says "Stopped. Press Fill again to finish.", and Fill again finishes the rest

#### Scenario: A web page sends the stop message
- **WHEN** a web page or another extension sends the stop message
- **THEN** the fill goes on

### Requirement: Fill asks for job-site access on a press, never before

When Site access is limited in Chrome, pressing Fill on a tab the panel cannot read SHALL ask Chrome for `https://*/*` in the click, then show that job and fill that same tab. If declined, the toolbar-icon message stays and nothing is asked again until the next press. With that access the panel SHALL send nothing to the server for a page that is not a job or hiring page, and SHALL say "Open a job to fill it."

#### Scenario: Allowed
- **WHEN** the user presses Fill on a tab the panel cannot read and allows
- **THEN** the panel shows that job and fills that tab, even if the user switched tabs while Chrome asked

#### Scenario: Declined
- **WHEN** the user declines
- **THEN** nothing is filled, the toolbar-icon message shows, and Chrome is not asked again until the next press

#### Scenario: Not a job page
- **WHEN** the panel can read a page that is not a job or hiring page
- **THEN** it says "Open a job to fill it." and sends nothing to the server, and Fill still works

#### Scenario: A saved job with no score
- **WHEN** the page matches a saved job
- **THEN** the panel shows its score, or one line that the saved job has no description, never a request to fill

### Requirement: Every saved entry gets one Workday panel

The extension SHALL match each filled Workday panel to a saved entry (work by company and job title, or by company and start month when only one unmatched saved job fits; education by school; websites by address; ignoring case, punctuation and endings such as Inc), fill its empty boxes, then add a panel for each saved entry with none, using an empty panel first.

#### Scenario: A saved draft of one job

- **WHEN** My Experience shows one filled panel for the first of two saved jobs
- **THEN** the panel stays the first job's, its empty boxes are filled, and a panel is added for the second job

#### Scenario: A second fill

- **WHEN** every saved entry already has a panel and Fill is pressed again
- **THEN** no panel is added and no value changes

#### Scenario: An end date is already there

- **WHEN** a matched panel has an end date
- **THEN** "I currently work here" is not ticked

### Requirement: A panel that matches no saved entry is left alone

When a filled Workday panel matches no saved entry and is not replaced (Workday's misread jobs become saved jobs), the extension SHALL change nothing in it, add no panel to that section, and report one "needs" result naming how many saved entries were not found.

#### Scenario: A job the applicant typed

- **WHEN** the applicant typed in a Work Experience panel whose company is not saved
- **THEN** the section is left as it is, and one result asks the applicant to check for missing entries

### Requirement: The general fill never writes inside a Workday panel

The general fill SHALL NOT write to any element whose id starts a repeatable Workday panel (`workExperience-N--`, `education-N--`, `webAddress-N--`), including panels added or redrawn during the fill.

#### Scenario: A panel the applicant added

- **WHEN** the applicant presses Add Another and then Fill
- **THEN** the new panel gets the next saved entry that has no panel, and no copy of another job

### Requirement: Workday skills already in the box are kept and the missing ones added

The extension SHALL, on a Workday skills prompt that already holds pills, add each saved skill that is not among them (names compared ignoring case). It SHALL NOT remove, duplicate or untick a skill, and SHALL NOT stop at the first skill that fails.

#### Scenario: One skill is already there

- **WHEN** the box holds "PostgreSQL" and the applicant saved Python, PostgreSQL and Docker
- **THEN** Python and Docker are added and PostgreSQL stays once

#### Scenario: All skills are there

- **WHEN** every saved skill is already a pill
- **THEN** nothing is searched or changed

### Requirement: The Claude token never reaches a panel on a website
The panel on top of a page SHALL NOT show, make, copy or revoke the personal Claude token, and the extension SHALL refuse those requests from a frame. The panel SHALL say to use Chrome's side panel or HireLoop's website instead.

#### Scenario: Settings on top of a job site
- **WHEN** the person opens Settings in the panel on top of a page
- **THEN** Connect Your AI has no Copy Prompt button and says where to get the prompt

#### Scenario: The side panel
- **WHEN** the person opens Settings in Chrome's side panel
- **THEN** Copy Prompt works as before

### Requirement: A Workday skill is searched and picked from results of its own search

For each skill the extension SHALL clear the box, open the list, type the skill, search with Enter, and wait up to about 6 seconds for results of that search, through a blank or slow list and results left from the last skill. It SHALL stop at once on a clear "no items" answer, and leave the box empty and the list closed.

#### Scenario: Slow list

- **WHEN** the list stays blank for a second, then shows the skill
- **THEN** the skill is picked

#### Scenario: Skill not on the list

- **WHEN** Workday answers "No Items" for a skill
- **THEN** the next skill is searched without waiting 6 seconds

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

### Requirement: The review names the skills not added

The extension SHALL list the saved skills it did not add to the Workday skills prompt in that field's review note.

#### Scenario: One skill missing

- **WHEN** "Underwater Basket Weaving" is not on Workday's list
- **THEN** the note reads "Not added: Underwater Basket Weaving; add them yourself"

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

### Requirement: The extension page opened as a tab starts on Settings

The extension's panel page SHALL open on Settings when it is its own browser tab and the active tab of its window, because no job page is beside it to fill. In Chrome's side panel it SHALL open on the review view. The Settings button SHALL switch between the two in both places, and a signed-out user SHALL still see the connect or sign-in form first.

#### Scenario: Opened as a tab
- **WHEN** the user opens the extension's panel page in a browser tab, it is the active tab, and the user is signed in
- **THEN** it shows Settings, with a "Back to review" button

#### Scenario: Opened as the side panel
- **WHEN** the panel opens in Chrome's side panel next to a page
- **THEN** it shows the review view with the Fill button, as before

### Requirement: Auto Apply passes Oracle's email step
In Auto Apply's own tabs, with the applicant's permission and Submit for me on, the extension SHALL press Next once on Oracle's email step after its email and terms are filled, and SHALL fill the page that follows. It SHALL NOT press Next on Oracle's later steps, or for a form the person filled with Fill. A CAPTCHA, a password or code box, an unticked required box or the person typing SHALL stop the press.

#### Scenario: The email step is filled
- **WHEN** Auto Apply fills a queued Oracle job's email and ticks its terms
- **THEN** Next is pressed once and the form after it is filled

#### Scenario: Oracle emails a code
- **WHEN** the page after the press asks for the emailed code
- **THEN** the job shows Needs you, and the form is filled once the code is accepted

#### Scenario: The same step stays
- **WHEN** the email step still shows 20 seconds after the press
- **THEN** the job shows Needs you and Next is not pressed again

#### Scenario: The person fills the page
- **WHEN** the person presses Fill on Oracle's email step
- **THEN** Next is left to them

### Requirement: HireLoop's own ticks are not the person typing
The extension SHALL treat a box as the person's only when the person changed it. A box HireLoop ticked SHALL NOT stop Auto Apply's press.

#### Scenario: A form with a terms box
- **WHEN** Auto Apply fills a one-page form and ticks its required terms box
- **THEN** Submit is pressed once

#### Scenario: The person ticks a box
- **WHEN** the person ticks a box while Auto Apply works on that page
- **THEN** nothing is pressed for the next 5 seconds

### Requirement: A Workday signing date gets today's date
On a Workday step, a date asked only as "Date", "Today's Date", "Current Date", "Date Signed" or "Signature Date" SHALL get today's date in the month, day and year boxes, for the applicant to check. Any other date SHALL be left alone.

#### Scenario: The signing date is filled
- **WHEN** a Workday Self Identify step has a required date labelled "Date" beside Name
- **THEN** its boxes hold today's month, day and year, and the result asks the applicant to check it

#### Scenario: Other dates stay empty
- **WHEN** a Workday date is labelled "Date of Birth" or "Available start date"
- **THEN** its boxes stay empty

### Requirement: A pass code is a verification code
HireLoop SHALL read a code an email calls a "pass code", in one word or two, and SHALL know a box with that label as a code box.

#### Scenario: Oracle's identity check
- **WHEN** a tracked company's email says "using the one-time pass code: 482913" and the person presses the envelope
- **THEN** the code is found

### Requirement: The closest option is picked when none matches
When no option says the saved school, degree, major, location, graduation date or "how did you hear" answer, the extension SHALL pick the closest option and mark it for the applicant to check, naming the saved answer. It SHALL leave the field when no option is alike. It SHALL NOT do this for work authorization, sponsorship, country or self-identification answers.

#### Scenario: A major the list words differently
- **WHEN** the saved major is "Computer" and the list has "Computer Engineering" and "Computer Science"
- **THEN** "Computer Science" is picked and marked to check

#### Scenario: A self-identification answer the list lacks
- **WHEN** no option says the saved race, gender, veteran or disability answer
- **THEN** the field is left for the applicant

### Requirement: A New York City borough falls back to the city
When the saved location is a New York City borough in New York State and a list does not name it, the extension SHALL pick New York City, else New York.

#### Scenario: Brooklyn is not listed
- **WHEN** the saved location is "Brooklyn, New York" and the search lists "New York City, New York, United States"
- **THEN** that option is picked

### Requirement: A graduation date box gets the full date first
The extension SHALL type a graduation date as month, day and year unless the box asks for another format. When only a month is saved it SHALL use the 1st and mark the field to check. When the box drops the full date it SHALL try month and year.

#### Scenario: A plain date box
- **WHEN** the saved graduation date is May 2027 and the box gives no format
- **THEN** it gets "05/01/2027", marked to check the day

#### Scenario: A box that refuses a full date
- **WHEN** the box empties itself after the full date
- **THEN** it gets "05/2027"

### Requirement: The panel shows a filled password on request
The side panel SHALL show a filled account password as dots until the applicant presses Show, and as dots again after Hide.

#### Scenario: The applicant presses Show
- **WHEN** the applicant presses Show beside a filled password
- **THEN** the panel shows the password in the page's box, and Hide puts the dots back

### Requirement: Auto Apply's tabs share a tab group
Auto Apply SHALL put the tabs it opens in one tab group named "HireLoop" per window, and SHALL still open and fill them when grouping fails.

#### Scenario: More jobs open later
- **WHEN** the queue opens another job in a window that has its group
- **THEN** the tab joins that group

### Requirement: The user can open HireLoop on top of the page
Settings SHALL let the user choose between Chrome's side panel (the default)
and on top of the page. On top of the page, the same panel SHALL cover the
page's right edge from top to bottom, and SHALL fold to a small HireLoop icon
on that edge. Only a real press SHALL open it from the icon. A change of the
setting SHALL take effect at once.

#### Scenario: Open and fold
- **WHEN** the user chose on top of the page and clicks the toolbar icon
- **THEN** the panel opens over the page's right edge, Chrome's side panel stays closed, and a second click folds the panel to the icon

#### Scenario: Folding keeps the review
- **WHEN** the user folds the panel after a fill and presses the icon
- **THEN** the same review is shown

#### Scenario: The page loads again
- **WHEN** the tab loads a page the extension may still read
- **THEN** the panel comes back open or folded, as it was

#### Scenario: A hiring system's page
- **WHEN** a hiring system's page loads and Chrome's Site access allows it
- **THEN** the folded icon shows without a click on the toolbar icon

#### Scenario: A page Chrome protects
- **WHEN** the user clicks the toolbar icon on a page no extension may draw on
- **THEN** HireLoop opens in its own tab

#### Scenario: Back to the side panel
- **WHEN** the user picks Chrome's side panel in the panel on the page
- **THEN** the side panel opens and the panel and icon leave every page

### Requirement: A page cannot use the panel itself
A panel framed in a page SHALL get answers from the extension only in a tab
where HireLoop put it. Only its one page SHALL be reachable from web pages,
under an address that changes each browser session.

#### Scenario: A page frames the panel
- **WHEN** a web page frames the panel in a tab where HireLoop did not put it
- **THEN** every request from that frame is refused

### Requirement: Auto Apply settings are kept per applicant

The server SHALL keep these Auto Apply choices for each applicant: the permission to run and the experimental swipe deck, off until turned on, and Submit for me and Create Accounts and Sign In for Me, on until turned off. Only the applicant SHALL read or change them. The server SHALL answer `tick_terms` as true, and `submit_without_review` as the permission, whatever is stored or sent.

#### Scenario: Nothing saved yet

- **WHEN** an applicant who never opened the settings asks for them
- **THEN** Submit for me is on, and the permission and the swipe deck are off

#### Scenario: Another applicant's settings

- **WHEN** a signed-in applicant asks for or saves another applicant's settings
- **THEN** the server refuses with 403

#### Scenario: The extension gets the settings

- **WHEN** the extension loads the applicant's data
- **THEN** the data carries the applicant's saved Auto Apply settings, with Submit for me off while there is no permission

#### Scenario: A stored false

- **WHEN** an applicant turned Tick terms boxes off before
- **THEN** the server answers `tick_terms` as true

#### Scenario: An older app saves the settings

- **WHEN** an app that doesn't know the permission saves the settings
- **THEN** the permission keeps its value

### Requirement: The boxes a fill ticked are kept on the application

The server SHALL keep the labels of the consent boxes the extension reports it ticked on an application's form, without repeats and at most 30, and SHALL list them with the application.

#### Scenario: Two fills of one form

- **WHEN** the extension reports two ticked boxes, then reports one of them again with a third
- **THEN** the application lists the three labels once each, in the order first reported

#### Scenario: An oversized report

- **WHEN** a report names more than 20 boxes or a label longer than 300 characters
- **THEN** the server refuses it with 422

### Requirement: Submit for me presses a queued job's one final Submit

With the applicant's Submit for me setting on (the default), Auto Apply SHALL press the Submit of a Ready queue tab once, only when the tab has one frame with a form holding exactly one visible final Submit and no bot check, password box or further steps, checked again just before the press. A press the page does not confirm within 20 seconds SHALL show Needs you.

#### Scenario: A plain one-page form

- **WHEN** a queued job's one-page form is filled with nothing left and has one "Submit application" button
- **THEN** the extension presses it, and the page's thank-you finishes the job as submitted

#### Scenario: A CAPTCHA on the form

- **WHEN** a Ready form has a reCAPTCHA, hCaptcha or Turnstile widget
- **THEN** its Submit is left for the applicant

#### Scenario: The page shows an error

- **WHEN** the pressed form stays on the page without saying the application went in
- **THEN** the tab and the application show Needs you

#### Scenario: A posting page's Apply button

- **WHEN** a page's only button that says Apply sits outside any form, as a posting page's button that opens the form does
- **THEN** it is not the final Submit, and it is never pressed for the applicant

#### Scenario: Submit for me is off

- **WHEN** the applicant turned Submit for me off
- **THEN** every Ready tab waits for the applicant's own Submit

### Requirement: A queue tab follows a posting's Apply link

When a queue tab first lands on a page with no application form, and every Apply control of the job is a plain Apply link to one https address, the extension SHALL open that address in the same tab, once for the job. Controls in the site's nav, header and footer are not the job's; those in a header or footer inside `main`, `article` or `section` are. It SHALL never press a button or click a link, never add to the address, and never navigate a tab that is not the queue's.

#### Scenario: One Apply link

- **WHEN** a queued job's page is a description with an "Apply now" link to its form
- **THEN** the tab opens that link and the form is filled

#### Scenario: A manual fill

- **WHEN** the applicant presses Fill on a tab that is not the queue's
- **THEN** the tab is not navigated

### Requirement: A server error does not end the wait for a code
While the extension waits for an emailed code, a 5xx answer or a lost connection SHALL NOT end the wait. The extension SHALL look again after 10 seconds, then every 20, inside the same 2 minutes, and the panel SHALL say "Still looking for your code". A 409 or 429 answer or a sign-out SHALL end the wait.

#### Scenario: The server comes back
- **WHEN** one look fails with a 503 and the next one finds the code
- **THEN** the code is filled

#### Scenario: Too many tries
- **WHEN** the server answers 429
- **THEN** the extension stops looking by itself

### Requirement: A followed link stays with the posting's company

The address SHALL be followed only on the page's own host name and company (and not another posting), or from a company's own site to a known hiring system the extension may open. No link SHALL be followed from Jobvite `/careers/`, Dayforce `CandidatePortal`, SuccessFactors, `myworkdaysite.com` or Paylocity.

#### Scenario: A link somewhere else

- **WHEN** the only Apply link leads to a site that is neither the page's own nor a known hiring system
- **THEN** the tab is not navigated and says to press Apply

### Requirement: Nothing is followed past a control that may send

Nothing SHALL be followed when an Apply control may send: a form button with or beside typed boxes, a one-click or easy apply, or another control starting with "Apply" that leads elsewhere ("Apply filters" and "Apply with/via/using" a named service aside). "I'm interested" SHALL be followed only from a SmartRecruiters posting to its own form. Links with `data-method` or to a document or archive SHALL not be followed. A form the extension filled SHALL never be left.

#### Scenario: A one-page form

- **WHEN** the form's own Submit button reads "Apply now"
- **THEN** the tab is not told to press it and does not leave the form

#### Scenario: A link that may send the application

- **WHEN** the only Apply control reads "I'm interested" on any site but SmartRecruiters
- **THEN** the tab is not navigated and says to press Apply

#### Scenario: A button that may send at once

- **WHEN** the only Apply control reads "1-Click Apply", or submits boxes that can be typed in
- **THEN** the tab is not navigated and is not told to press it

#### Scenario: A SmartRecruiters posting
- **WHEN** a queued job's SmartRecruiters page has "I'm interested" links that all lead to its own application form
- **THEN** the tab opens that form and fills it

### Requirement: A waiting queue tab says why

A queue tab that cannot reach a form SHALL give its reason in the toolbar badge title, the side panel and `run/status`: `press_apply` for an Apply control it will not press or follow, `press_fill` for a waiting tab that moved to a page the queue may not fill, `bot_check` for a check that the applicant is a person, `site_down` for a page that never loads. The web app's Auto Apply page SHALL show the reason, and its usual words when none is sent.

#### Scenario: An Apply button

- **WHEN** a queued job's page has an Apply button and no form
- **THEN** the tab says "Press Apply on this page when you are ready to apply. On some sites that sends it at once. HireLoop fills a form that opens here; if it doesn't, press Fill in the HireLoop side panel."

### Requirement: A form that appears later is filled

A waiting tab SHALL fill the form that the applicant's own press draws, keep what the applicant answered meanwhile, and clear its reason.

#### Scenario: The applicant presses Apply

- **WHEN** the applicant presses Apply and the same tab draws the form, with or without loading a new page
- **THEN** the form is filled and the reason is cleared, and nothing the applicant typed meanwhile is written over

#### Scenario: The applicant answers during a fill

- **WHEN** the applicant types in a box, or picks from a native list, radio group or checkbox, while the fill is running
- **THEN** that answer is kept

#### Scenario: A manual fill on a waiting tab

- **WHEN** a tab says `press_fill` and the applicant's Fill finds fields
- **THEN** the reason is cleared

### Requirement: A page that never loads stays queued

A page that never loads SHALL leave the job queued, hold none of the five slots, and once closed SHALL not be offered again in the same browser session unless picked.

#### Scenario: A dead tab taken elsewhere

- **WHEN** a tab says `site_down` and the applicant goes to a site that is not the posting's and not a hiring system
- **THEN** nothing is filled there

#### Scenario: A site that is offline

- **WHEN** a queued job's page never loads
- **THEN** the job stays queued, the tab says the site is not answering, and the job is not reported as failed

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

#### Scenario: One list has nothing to pick
- **WHEN** a State list opens with no options and a later list shows its options in its own box, or says it is open
- **THEN** the later list is still answered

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

### Requirement: A submitted queue tab closes by itself
Two seconds after the server records a queue tab's submit, the extension SHALL
close that tab. It SHALL close any other tab in the HireLoop tab group the same way. It SHALL leave the tab open when the server did not record the
submit or when the tab went to another site or another job meanwhile. A change
after the `?` of the same page that names no other job SHALL NOT keep it open.
It SHALL close even as the only tab in its window.

#### Scenario: Submitted
- **WHEN** the applicant submits a queue tab's form and the server records it
- **THEN** the confirmation shows for two seconds and the tab closes

#### Scenario: The server did not record it
- **WHEN** the server can't be told about the submit
- **THEN** the tab stays open and its badge says so

#### Scenario: A tab Auto Apply did not open
- **WHEN** a job's Apply link opened a new tab in the HireLoop group and its submit is recorded
- **THEN** that tab closes after two seconds

#### Scenario: A tab outside the group
- **WHEN** the applicant submits in their own tab, or in a group of their own
- **THEN** the tab stays open

#### Scenario: Alone in its window
- **WHEN** the submitted tab is the only one in its window
- **THEN** the tab closes, and its window with it

#### Scenario: The page changes the end of its address
- **WHEN** a submitted form shows its thank-you and drops `step=application` from its address
- **THEN** the tab closes

#### Scenario: Another job on the same page
- **WHEN** the applicant opens a job named by a different `jobId` within the two seconds
- **THEN** the tab stays open

### Requirement: The page says the application was submitted
As soon as the page confirms a submit, the extension SHALL open an Application Submitted pop-up there, without waiting for the server or the page's loading. It SHALL name the job and say it is being saved. Once the server has recorded it, the same pop-up SHALL say so and link to the job in the Tracker when the server names its website. It SHALL follow the panel's Appearance setting.

#### Scenario: A slow server
- **WHEN** the page confirms a submit and the server has not answered yet
- **THEN** the pop-up is open and says the job is being saved to the Tracker

#### Scenario: An Auto Apply tab
- **WHEN** a queue tab's submit is recorded and the tab is about to close
- **THEN** the pop-up also says that the tab closes by itself

#### Scenario: A form outside the queue
- **WHEN** the applicant submits a form they filled in their own tab and it is recorded
- **THEN** the pop-up opens, and the tab stays open

#### Scenario: The person closes it
- **WHEN** the person presses Done or Esc
- **THEN** the pop-up goes, the page can be used, and it does not open again for that job

#### Scenario: The server is down
- **WHEN** the server can't be told about the submit
- **THEN** the pop-up says HireLoop couldn't save it to the Tracker, and has no link

### Requirement: Rippling's confirmation address is known
The extension SHALL count a Rippling application address with `step=confirmation` as a confirmation, so a recorded queue tab there closes even when the address gained the job's id.

#### Scenario: The address gains a job id
- **WHEN** a recorded Rippling tab goes from `?step=application` to `?jobBoardSlug=loop&jobId=<id>&step=confirmation`
- **THEN** the tab closes

### Requirement: The Auto Apply count follows the queue
The web app's sidebar SHALL read the number of queued jobs again when the page
changes and when the applicant returns to the tab.

#### Scenario: A job submitted in another tab
- **WHEN** the applicant submits the last queued job and returns to HireLoop
- **THEN** the sidebar shows no count

### Requirement: Next goes to the next field that needs the person
After a fill, a Next button under Needs you and the shortcut Alt+Shift+N SHALL scroll to the next field that still needs an answer and put the cursor in it, in page order, starting again at the top after the last one. They SHALL NOT fill, tick or press anything.

#### Scenario: Two fields left
- **WHEN** two fields need the person and they press Next three times
- **THEN** the cursor goes to the first, the second and the first again

#### Scenario: A field answered since
- **WHEN** the person answers a field and presses Next
- **THEN** the cursor goes to the open field after it

#### Scenario: Nothing left
- **WHEN** no field needs the person
- **THEN** there is no Next button and the shortcut does nothing

### Requirement: The user can close HireLoop on a tab
On top of the page, the folded icon and the panel SHALL each carry a button that
closes HireLoop on that tab. Only a real press SHALL work on the page. HireLoop
SHALL stay off that tab, also after the page loads again, until the user presses
the toolbar icon, and a page there SHALL get no answers by framing the panel.

#### Scenario: Close the icon
- **WHEN** the user presses the X on the folded icon
- **THEN** the icon leaves the page and does not come back when the tab loads a page

#### Scenario: Open it again
- **WHEN** the user presses the toolbar icon on that tab
- **THEN** HireLoop opens on the page again

### Requirement: Any employer means no sponsorship
The extension SHALL answer a question that asks whether the applicant may work for any employer, or without restriction, with Yes only when they are authorized to work and need no sponsorship, and with No when they need sponsorship. When either answer is missing it SHALL leave the question to the applicant.

#### Scenario: A student who needs sponsorship
- **WHEN** a form asks "Are you legally authorized to work in the U.S. for any employer without restriction?" and the profile says authorized, with sponsorship needed
- **THEN** the extension answers No

### Requirement: Fill again keeps the applicant's answers
A question that holds an answer SHALL NOT be listed under Needs you, whether or not HireLoop has a saved answer for it. When a required question or a required consent box already held its answer the first time HireLoop looked at the page, Submit for Me SHALL leave Submit to the applicant.

#### Scenario: An unknown question answered by hand
- **WHEN** the applicant picks No for "Are you a current or previous employee?" and presses Fill again
- **THEN** the question is no longer under Needs you and the answer is unchanged

#### Scenario: The page picked an answer
- **WHEN** a required question HireLoop has no saved answer for opens with an option already picked
- **THEN** HireLoop keeps it and does not press Submit

### Requirement: The panel shows the application only
The panel SHALL show one form for the current page: the one with the most fields HireLoop knows. On a page that embeds an application from a hiring system, HireLoop SHALL neither fill nor count the page's own form, unless that form takes a file or a password.

#### Scenario: A careers page with its own small form
- **WHEN** a company's careers page has a contact form and embeds Greenhouse's application
- **THEN** the panel shows Greenhouse's application, with no menu, and the contact form stays untouched

### Requirement: Up Next says when the resume lists didn't load

When the built or uploaded resume list fails to load, Up Next SHALL NOT show Choose Resume for a queued job whose resume depends on that list. It SHALL show the row's resume as not loaded and a notice over the queue that the tailored or default resume still goes out, with Try Again.

#### Scenario: The built resume list fails to load

- **WHEN** the student opens Auto Apply and the built resume list fails to load, for a job with no picked resume
- **THEN** that job's row says Not Loaded, not Choose Resume, and a notice over Up Next says the resumes aren't loading

#### Scenario: A loaded default built resume while uploads fail

- **WHEN** the upload list fails to load but the built list holds a default resume
- **THEN** each job with no picked resume shows that default resume, and no notice shows

### Requirement: A fill presses Create Account once

In a tab Auto Apply opened, or with the panel's Create Accounts and Sign In for Me on (the default), a fill SHALL press the Create Account button of a form it filled from the account saved on the server, once for each saved account, when every required box is filled, the form has one such button, no CAPTCHA or code box and nobody typing in it. It SHALL NOT press a social sign-up.

#### Scenario: A filled Create Account form

- **WHEN** the email and password boxes hold the saved account and every required box is filled
- **THEN** Create Account is pressed and the panel says HireLoop pressed it

#### Scenario: A guard fails

- **WHEN** the setting is off, the setting cannot be read, the save failed, a required or terms box is empty, the person is in a box they typed in, or typed in the last few seconds, the page has a CAPTCHA, bot check or code box, there is not exactly one visible enabled button in the form, or the queue tab was refilled after a restart
- **THEN** nothing is pressed

#### Scenario: A second fill for the same account

- **WHEN** Create Account was already pressed for this saved account, on this page or another of the site
- **THEN** it is not pressed again, and the panel says why

#### Scenario: The site refuses

- **WHEN** the page shows an error after the press
- **THEN** the panel repeats what the page says and nothing is retried

#### Scenario: The account's consent box is unticked
- **WHEN** the box that consents to the account is not ticked
- **THEN** Create Account is not pressed, and the one press for that account is kept

### Requirement: An unpacked install restarts when its files changed

An install that does not come from the Chrome Web Store SHALL detect that its
files on disk differ from those it started with, and SHALL NOT inject content
scripts until it has restarted.

#### Scenario: Fill after an update

- **WHEN** the files changed on disk and the person presses Fill
- **THEN** nothing is injected
- **AND** the panel says HireLoop was updated and offers Restart HireLoop

#### Scenario: Auto Apply tab after an update

- **WHEN** a queue tab loads while the files differ
- **THEN** the tab shows the same reason and stays in the queue

#### Scenario: Nothing would be lost

- **WHEN** a page finishes loading, the files differ, and no queue tab, pending
  submit, fill, draft or HireLoop panel is open
- **THEN** the extension restarts itself once

#### Scenario: Open Auto Apply tabs after a restart

- **WHEN** the extension restarts while Auto Apply tabs are open
- **THEN** each one whose Submit was not pressed is filled again
- **AND** Submit for Me does not press Submit there, since the person may have
  been typing

#### Scenario: Restart asked by a page

- **WHEN** a web page or content script asks for the restart
- **THEN** it is refused

### Requirement: A queued job can be started from its own row

The Auto Apply page SHALL give each queued job whose posting is open a Start Applying button in its row and in its row menu. It SHALL open that job alone through the extension, as picking the row and pressing Auto Apply does.

#### Scenario: Starting one job

- **WHEN** the user presses Start Applying on a queued job
- **THEN** the extension opens that job's form in a background tab and the row shows Filling

#### Scenario: The extension is missing

- **WHEN** the user presses Start Applying without the extension
- **THEN** the page says to install it and the job stays queued

#### Scenario: A closed posting

- **WHEN** a queued job's posting has closed
- **THEN** its row and menu offer no Start Applying

### Requirement: A new install connects to the live site
With no saved server, the panel SHALL offer the live site with one Connect
button, and SHALL ask Chrome for that site and its API only. The extension
SHALL contact no server before the press.

#### Scenario: First connect
- **WHEN** the applicant presses Connect on a new install and allows the access
- **THEN** the extension saves the live site's API address and shows the sign-in form

#### Scenario: Access refused
- **WHEN** the applicant refuses the access Chrome asks for
- **THEN** no server is contacted and no address is saved

### Requirement: A self-hosted server is set under Settings
The panel SHALL take a self-hosted server's API address under Settings, and
Change beside the saved server SHALL sign out, forget it and open that form. A
saved self-hosted address SHALL NOT be replaced by the live site's.

#### Scenario: Connecting to an own server
- **WHEN** the applicant opens Settings on a new install and enters `http://localhost:8000`
- **THEN** the extension connects to that address and never contacts the live site

#### Scenario: A saved server lost its permission
- **WHEN** Chrome no longer lets the extension reach a saved self-hosted server
- **THEN** the panel opens the address form with that address filled in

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
drafted now or brought back from last time, unless the applicant allowed Auto Apply and the form is in one of its tabs. A queued form that is ready to
submit without its optional written questions SHALL get no new drafts.

#### Scenario: A queued form with a drafted answer
- **WHEN** the applicant has not allowed Auto Apply and a form holds a drafted answer
- **THEN** the form is not submitted and waits for the applicant

### Requirement: The panel has its own Appearance
The panel, its Settings and its sign-in form SHALL draw in the Appearance picked in the panel's Settings: System (the default), Light or Dark. With System, they SHALL draw dark when the computer is set to dark and light otherwise. They SHALL NOT read the website's theme. Words SHALL hold 4.5:1 against what they sit on in both.

#### Scenario: A dark computer
- **WHEN** the panel opens on a computer set to dark and the person never picked an Appearance
- **THEN** it draws dark, in the side panel and on top of the page

#### Scenario: Light picked in the panel
- **WHEN** the person picks Light in the panel's Settings on a computer set to dark
- **THEN** the panel turns light at once and stays light

### Requirement: The panel's fold and close buttons are easy to press
The fold and close buttons SHALL be at least 44 by 44 pixels.

#### Scenario: Closing the panel
- **WHEN** the panel shows on top of a page
- **THEN** its fold and close buttons are each 44 pixels wide and tall

### Requirement: Add to Tracker saves the open job without filling it
The panel SHALL offer Add to Tracker, before and after a fill, only on a page that looks like a job posting and is not a job HireLoop lists or the applicant tracks. When the server can't say whether it has the job, the panel SHALL offer it. A press SHALL send the page's link, company, title and job text to the user's server, and SHALL NOT fill, tick or press anything on the page.

#### Scenario: A job on a company's own careers page
- **WHEN** the user presses Add to Tracker on a job page HireLoop does not list
- **THEN** the job is on their Tracker with its description and the form is untouched

#### Scenario: A job already applied to
- **WHEN** the user presses it on a job in Applied
- **THEN** the stage stays and the panel says it is already on the Tracker

#### Scenario: A page the panel can't read
- **WHEN** Chrome does not let HireLoop read the page
- **THEN** nothing is sent and the panel says to click the toolbar icon

#### Scenario: A job HireLoop has
- **WHEN** the open page is a job on the Jobs page or on the user's Tracker
- **THEN** the panel shows no Add to Tracker

#### Scenario: A listed Workday job at another address
- **WHEN** the Jobs page lists a Workday job and the user opens it with a language, another letter case or an application step in its address
- **THEN** the panel shows no Add to Tracker

#### Scenario: A listed job at another address on any hiring system
- **WHEN** the Jobs page lists a job by its employer's link and the user opens the same job at another of its addresses, such as its form, another language or another site of the same company
- **THEN** the panel shows no Add to Tracker

#### Scenario: Another job on the same site
- **WHEN** the open page has a different job id from every listed job
- **THEN** the panel offers Add to Tracker

### Requirement: Add to Tracker saves only the job's own text
The job text Add to Tracker saves SHALL leave out the page's menus, footers, forms and cookie notices, and SHALL be the page as it was before HireLoop filled it, when HireLoop filled it at that address.

#### Scenario: A page with menus and a footer
- **WHEN** the user presses Add to Tracker on a job page with a menu, a footer and an application form
- **THEN** the saved description holds the job's text and none of those

### Requirement: The toolbar icon shows what still needs the person
After a fill outside Auto Apply, the toolbar icon SHALL show how many fields and written questions of that tab still need the person, and a check mark when none do. It SHALL follow their answers, and SHALL be cleared when the tab opens another page and at sign-out. Auto Apply's tabs SHALL keep their own marks.

#### Scenario: Two fields left
- **WHEN** a fill leaves two fields and the person answers one
- **THEN** the icon shows 2 and then 1

#### Scenario: The form is done
- **WHEN** nothing needs the person any more
- **THEN** the icon shows a check mark

#### Scenario: Another page
- **WHEN** the tab opens another page
- **THEN** the icon shows nothing

### Requirement: Add to Tracker never sends the address of an ordinary page
To decide whether to offer Add to Tracker, the panel SHALL NOT send the server the address of a page that doesn't look like a job.

#### Scenario: A page that is no job
- **WHEN** the user opens a blog post or a web search
- **THEN** the panel shows no Add to Tracker and sends no address

### Requirement: A resume in a closed upload step is shown
When a hiring system keeps its resume upload in a closed step (Avature's From Device), the extension SHALL open that step once the resume is in it, SHALL NOT open the computer's file window, and SHALL leave Continue to the applicant.

#### Scenario: IBM's options to apply
- **WHEN** the applicant presses Fill on a page offering Without Resume, Copy & Paste and From Device
- **THEN** the From Device step opens with the resume's name and its Continue button, and the panel counts the resume as filled

#### Scenario: The resume was already in the closed step
- **WHEN** the applicant presses Fill again and the step is still closed
- **THEN** the step opens and no second file is sent

### Requirement: The company's name is not the job's title
The panel SHALL NOT title a job with a heading that is only the company's name when the page names the job elsewhere.

#### Scenario: A hidden heading that says IBM
- **WHEN** the page's first heading is "IBM" and the next names the job
- **THEN** the panel shows the job's name

### Requirement: A leftover panel logs no errors

After the extension is reloaded or updated, a press in a panel its old copy left on a page SHALL do nothing but say to reload the page, and SHALL log no error. A page Chrome keeps for the Back button SHALL log no error either.

#### Scenario: A press before the old panel leaves

- **WHEN** the extension is reloaded and the person presses a setting in the old panel
- **THEN** it says "HireLoop was updated. Reload this page to use it again." and no error is logged

### Requirement: A reloaded extension leaves no dead panel on the page
When the extension is reloaded or updated, a panel or icon its old copy drew on a page SHALL leave that page within about a second. The toolbar icon SHALL open a working one.

#### Scenario: The extension is reloaded
- **WHEN** the panel is on top of a page and the extension is reloaded
- **THEN** the panel and its icon leave the page, and no error is logged

### Requirement: A Workday pick that shows late is still a pick
The extension SHALL wait up to 4 seconds for a picked school, major or other single answer to show in its box, SHALL NOT search a box that already holds an answer, and SHALL count that answer as filled.

#### Scenario: Workday takes 1.5 seconds to show the school
- **WHEN** the extension picks "Stony Brook University" and Workday shows it 1.5 seconds later
- **THEN** the school is searched once and counts as filled, not as needing the applicant

### Requirement: Workday's Autofill with Resume step gets the resume
The extension SHALL attach the resume to the one upload on Workday's Autofill with Resume step, and SHALL leave Continue to the applicant.

#### Scenario: The upload box only says Drop file here
- **WHEN** the applicant presses Fill on that step
- **THEN** the resume is attached

### Requirement: A match-score upload is not an application form

An upload box outside a form, not marked required, whose words say it scores or recommends jobs SHALL NOT count as an application form and SHALL NOT get the resume.

#### Scenario: A posting with a match-score upload

- **WHEN** a queued job's page has "Use AI to find out how well you match with this job" with an upload, and one Apply Now link
- **THEN** the tab opens the link and the upload stays empty

### Requirement: A site's privacy notice is accepted

When an open dialog holds the site's privacy notice or terms and exactly one agree button, a fill SHALL press it once, show it in the review and keep its words with the application. It SHALL NOT press one in a dialog that holds a field or a CAPTCHA frame, is about cookies, arbitration, a background check or a signature, or whose consent words state a fact about the applicant or opt in to messages.

#### Scenario: The notice over an application

- **WHEN** a dialog titled "Privacy Notice and Security Agreement" says "By clicking I Agree, you acknowledge that you have read and understand this notice"
- **THEN** I Agree is pressed, the review shows it, and the fill goes on

#### Scenario: A statement about the applicant

- **WHEN** a dialog says "By clicking I Agree, you certify that your personal information is true"
- **THEN** it is left for the applicant

### Requirement: The source question always gets a sensible option

When a source list lacks the saved answer, the extension SHALL pick the first of these it has: LinkedIn, a job board, social media, another online source, the company's website, Other, an advertisement. It SHALL never pick a referral. A Details list right after the source question SHALL be filled the same way, or with its first option when none fits. Both SHALL be marked to check, unless the list has the saved answer itself.

#### Scenario: No LinkedIn

- **WHEN** the list has "Other", "Job Board/Job Search Site" and "Referral", and picking the job board opens a Details list with "LinkedIn"
- **THEN** the job board and LinkedIn are picked

### Requirement: A minimum age of 14 to 16 is always Yes

The extension SHALL answer a question about being at least 14, 15 or 16 years old with Yes.

#### Scenario: 16 or older

- **WHEN** a form asks "Are you 16 years or older?"
- **THEN** Yes is picked

#### Scenario: Another question with the number 16

- **WHEN** a form asks "Do you have at least 16 years of experience?" or "Are you under 16 years of age?"
- **THEN** it gets no age answer

### Requirement: A visa status follow-up uses the saved work authorization

A list that asks "If yes, please indicate Visa status" SHALL be answered from the saved work authorization. A person on a visa SHALL get "None of the above" only when no option names a visa. When the saved answer fits two options, the list SHALL be left for the applicant.

#### Scenario: A citizen

- **WHEN** the saved work authorization is U.S. citizen and the list has "A citizen of the U.S."
- **THEN** it is picked

#### Scenario: Asylee or refugee

- **WHEN** the saved work authorization is asylee or refugee and the list has both as separate options
- **THEN** the list is left for the applicant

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

#### Scenario: A consent box on a Create Account form that is not marked required
- **WHEN** an account form has a box "I consent to creating an account." and the site does not mark it required
- **THEN** it is ticked and marked to check

#### Scenario: A fact behind "I acknowledge"
- **WHEN** a required box says "I acknowledge that I am legally entitled to work in the United States"
- **THEN** it is left blank, whatever the applicant saved, and Auto Apply does not submit the form

#### Scenario: A box that says what the applicant is, has, holds or can do
- **WHEN** a box or list agrees and also says "I hold a bachelor's degree" or "I can lift 50 pounds"
- **THEN** it is left to the applicant

#### Scenario: A box that sets the job's conditions
- **WHEN** a box agrees to nights, pay, a medical exam, fingerprints, at-will employment or who owns the work
- **THEN** it is left to the applicant

### Requirement: Texts about the application follow the saved answer
A fill SHALL answer a question or box that only asks about texts on the application from the Text Messages answer: Yes agrees, whatever Tick Agreement Boxes for Me says; No answers No and SHALL NOT tick a box for texts. After a No, a required box, or one the site ticked, SHALL be left to the applicant. With none saved, the agreement rules above SHALL apply. A fill SHALL NOT agree to marketing or job alert texts, whatever is saved.

#### Scenario: A saved No on a question
- **WHEN** the applicant saved No and a list asks "By providing your phone number, do you agree to receive text message updates about your application?"
- **THEN** No is picked

#### Scenario: A saved No on an optional box
- **WHEN** the applicant saved No and an optional box says "I agree to receive SMS messages about my application"
- **THEN** it stays unticked and does not stop Submit for Me

#### Scenario: A saved Yes and marketing
- **WHEN** the applicant saved Yes and a question asks to send texts about the application and promotions
- **THEN** it is left for the applicant

#### Scenario: A question that asks for more
- **WHEN** the applicant saved No and a question asks to agree to the privacy policy and to texts
- **THEN** it is left for the applicant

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

### Requirement: The panel links each answer to where it is changed
After a fill, each question the panel lists that has a saved answer on the website SHALL show an Edit link that opens, in a new tab, the part of the website where that answer is changed. Contact details and written questions SHALL NOT have one.

#### Scenario: Worked here before
- **WHEN** HireLoop answered No to "Have you worked here before?" on Workday and the applicant presses Edit beside it
- **THEN** My Profile opens at Application Answers with the Workday row open

### Requirement: An answered field turns green
A field marked as needing the applicant SHALL turn green, and count as already filled, as soon as they answer it, and on the next Fill.

#### Scenario: The applicant picks an answer
- **WHEN** the applicant answers a field marked red
- **THEN** its mark turns green and the panel no longer lists it under Needs you

### Requirement: Clear takes back what HireLoop filled
After a fill the review SHALL offer Clear What HireLoop Filled. It SHALL blank only the fields the fill set, or HireLoop AI wrote, that the person has not changed since, and untick only the boxes HireLoop ticked. It SHALL leave a field the page can't blank as it is and name it. It SHALL NOT press anything that sends the form or moves it on.

#### Scenario: The wrong form
- **WHEN** the person presses Clear after a fill
- **THEN** the filled fields are blank, the ticked boxes are unticked, and what the page or the person had put there stays

#### Scenario: A field the person changed
- **WHEN** the person edited a filled field and presses Clear
- **THEN** that field keeps their text

#### Scenario: A choice the page can't blank
- **WHEN** a filled question is a pair of radio buttons
- **THEN** it keeps its answer and the panel names it for the person to change

#### Scenario: An Auto Apply tab
- **WHEN** the person presses Clear on a queued job's form that was ready to submit
- **THEN** HireLoop does not submit it and the job shows Needs you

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

### Requirement: Auto Apply works on job sites without a setting

The extension SHALL require `https://*/*` at install and SHALL NOT show a choice about job sites. When Chrome keeps it off the queue's sites, the Auto Apply page SHALL say to set Site access to On all sites in Chrome.

#### Scenario: A new install

- **WHEN** the applicant installs the extension, signs in and starts Auto Apply
- **THEN** the queue opens with no other step

#### Scenario: Site access limited in Chrome

- **WHEN** no queued job's site may be opened
- **THEN** nothing opens and the page says how to change Site access

### Requirement: A fill signs in once with the saved account
In a tab Auto Apply opened, or where the person pressed Fill with Create Accounts and Sign In for Me on, a fill SHALL press Sign In on a form holding the site's one saved account. It SHALL press once for each site and account until that site lets the applicant in. It SHALL NOT press with a CAPTCHA, a code box, an error on the page, somebody typing, more than one Sign In button, or in a queue tab that was refilled after a restart.

#### Scenario: A queued job behind a sign-in

- **WHEN** Auto Apply opens a job whose site shows a Sign In form with the saved account
- **THEN** Sign In is pressed once and the panel says so

#### Scenario: The site refuses the password

- **WHEN** the Sign In form comes back after the press
- **THEN** it is not pressed again, and the panel says why

#### Scenario: A tab the applicant opened

- **WHEN** the applicant presses Fill on a Sign In form outside Auto Apply
- **THEN** the boxes are filled and Sign In is pressed once

#### Scenario: Workday opens the next page

- **WHEN** Workday loads the application after the press
- **THEN** that page is filled without another press of Fill

### Requirement: Auto Apply sends queued jobs with no one stepping in
With the applicant's permission and Submit for me on, both read fresh for each form, Auto Apply SHALL submit a queued job's filled form with answers HireLoop AI wrote. On Workday it SHALL press Save and Continue once on each filled step, then Submit. It SHALL stop for a bot check, a password or code box, a field with no known answer, a draft with a blank to fill, or the person typing.

#### Scenario: A Workday job with a written question
- **WHEN** a queued Workday job's steps are filled and HireLoop AI answers its question
- **THEN** each step is passed once and the application is submitted

#### Scenario: A CAPTCHA
- **WHEN** a step shows a CAPTCHA
- **THEN** nothing is pressed

#### Scenario: A step the site refuses
- **WHEN** the same step still shows 20 seconds after the press
- **THEN** the job shows Needs you and the step is not pressed again

#### Scenario: A tab the person opened
- **WHEN** the person fills a form that Auto Apply did not open
- **THEN** nothing is pressed for them

### Requirement: The privacy policy names only controls that exist
The extension's privacy policy SHALL name only buttons and settings that the
extension or the website's Auto Apply settings show.

#### Scenario: A setting is removed
- **WHEN** a setting is removed from the side panel and the policy still names it
- **THEN** the extension's tests fail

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

### Requirement: Workday's sign-in page counts as its job
On a Workday `/login` page whose `redirect` names a job page on the same site, the extension SHALL look up, save and follow that job page's address. A redirect to another site SHALL be ignored.

#### Scenario: A listed job
- **WHEN** the panel is open on Workday's sign-in page for a job HireLoop lists
- **THEN** Add to Tracker is not shown

#### Scenario: Signing in after a fill
- **WHEN** the person presses Fill on that sign-in page and then signs in to the application
- **THEN** the application is filled without a second press

#### Scenario: A redirect to another site
- **WHEN** the sign-in address leads to another site
- **THEN** the page's own address is used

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
When a box, list or choice already holds something other than the saved answer, the extension SHALL write the saved answer over it, mark it to check and name what the site had put there. It SHALL NOT replace what the applicant typed or picked since the extension started on the page, a job or school entry (except in a Workday panel that matches a saved entry), or anything it has no saved answer for.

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

### Requirement: The Submit settings are read fresh for each form
The extension SHALL read Submit for me and the permission from the server for each form it fills, and SHALL NOT press Submit when they cannot be read.

#### Scenario: Turned off a moment ago
- **WHEN** the applicant turns Submit for me off and a form is filled right after
- **THEN** its Submit is not pressed

### Requirement: A changed Submit setting reaches the open queue tabs
When the applicant presses Auto Apply after changing a Submit setting, the extension SHALL fill the queue's open tabs again under the new choice, or, when jobs were picked, only the picked ones. It SHALL leave alone a tab whose Submit it already pressed, a tab carried over a restart and a site that is not answering.

#### Scenario: Turned on, then Auto Apply again
- **WHEN** a tab was filled with Submit for me off, and the applicant turns it on and presses Auto Apply
- **THEN** the tab is filled again and its form is submitted if nothing else stops it

#### Scenario: Nothing changed
- **WHEN** the applicant presses Auto Apply again with the same settings and no job picked
- **THEN** no open tab is filled again

#### Scenario: An open job is picked
- **WHEN** the applicant picks a Ready or Needs You job in Up Next and presses Auto Apply
- **THEN** that job's tab is filled again, and no other

#### Scenario: A draft with a blank
- **WHEN** a tab holding a HireLoop AI draft with a blank left in it is filled again
- **THEN** the form is still not submitted

### Requirement: A Ready tab says why it was not submitted
With Submit for me on, a Ready queue tab whose Submit is left to the applicant SHALL say why in the toolbar badge title, the side panel, `run/status` and the web app's Auto Apply page: `submit_captcha` for a bot check on the form, `submit_answers` for answers HireLoop AI wrote that wait for the applicant, `submit_odd` for an answer of its own that looks off, `submit_prefilled` for required answers the page filled in by itself. It SHALL say so too when the bot check appears after the fill.

#### Scenario: An AI answer holds a link
- **WHEN** a queued form is filled completely with Auto Apply allowed and Submit for me on, and HireLoop AI's answer holds a link
- **THEN** the tab stays Ready and says to check the answer and press Submit

#### Scenario: A reCAPTCHA badge
- **WHEN** a queued form is filled completely and has a reCAPTCHA
- **THEN** the tab stays Ready and says the site has a CAPTCHA and the applicant presses Submit

### Requirement: An emailed code is filled while an account is created
With Fill Verification Codes From Gmail on, after HireLoop fills a Create Account form with the saved account, the extension SHALL look for the emailed code in that tab, on the same hostname, within 15 minutes, while the page shows one empty code box. It SHALL ask every 5 seconds for at most 2 minutes and fill one code for each sign-up. It SHALL type only a code whose email matches the page.

#### Scenario: The site emails a code
- **WHEN** the page shows a code box after the form was filled and the site's email arrives
- **THEN** the code is filled and the panel names the sender's domain

#### Scenario: The person types in the code box
- **WHEN** the person types in the code box while the extension waits for a code
- **THEN** it stops looking, and a reload does not start it again

#### Scenario: The page reloads
- **WHEN** the page reloads after a code was filled, or after the 2 minutes
- **THEN** HireLoop does not look again by itself

#### Scenario: Two sign-ups on one hiring system
- **WHEN** HireLoop signs up in two tabs on the same hiring system within 15 minutes
- **THEN** no code is typed by itself on either page, and the envelope shows the code to copy

#### Scenario: The page moves to another hostname
- **WHEN** the code box is on another hostname than the Create Account form
- **THEN** HireLoop does not look by itself, and the envelope still works

#### Scenario: The switch is off
- **WHEN** HireLoop fills a Create Account form and the switch is off, not offered or cannot be read
- **THEN** the account is filled as usual, the extension waits for no code and asks for none, and the panel shows no waiting line

#### Scenario: The switch was just turned on
- **WHEN** the person turns the switch on and then fills a Create Account form
- **THEN** the extension waits for the code at once

### Requirement: An emailed code is never saved
The extension SHALL NOT save an emailed code, nor collect it as an answer to the form, whoever typed it.

#### Scenario: The person types or pastes the code
- **WHEN** a code box holds a code and the form's answers are saved
- **THEN** the code is not among them, and an ordinary answer such as a code sample link still is

### Requirement: The envelope checks Gmail once for each press
The panel's top bar SHALL have an envelope that checks the last 15 minutes of Gmail once for each press. It SHALL fill only a code whose email matches the page. Otherwise, or when the page has no box to fill, the panel SHALL show the code, its sender's domain and Copy. It SHALL NOT press Verify, except on Oracle's code step as "Verify is pressed only where the person or Auto Apply started" says. The envelope SHALL show only to a signed-in person whose server offers codes.

#### Scenario: The code matches the page
- **WHEN** the person presses the envelope on a page with an empty code box and the site's email holds a code
- **THEN** the code is filled and the panel names the sender's domain

#### Scenario: The code is from another sender
- **WHEN** the code's email does not match the page
- **THEN** nothing is typed, and the panel shows the code, its sender's domain and Copy

#### Scenario: No code
- **WHEN** no email of the last 15 minutes holds a code or a verification link for the page
- **THEN** the panel says so

#### Scenario: The switch is off
- **WHEN** the person presses the envelope with the switch off
- **THEN** the page's address is not sent, Settings > Auto Apply opens in HireLoop, and the panel says to turn on Fill Verification Codes From Gmail there

#### Scenario: The server does not offer codes
- **WHEN** the server does not offer codes, is too old to say, or the setting cannot be read
- **THEN** the envelope stays hidden

### Requirement: The envelope shows an emailed verification link
When a press of the envelope finds no code but the page's own site emailed a verification link, the panel SHALL show the email's sender, the link's host and a button. The link SHALL open only when the person presses the button, after the extension checks again that it is https and on the page's host or its hiring system. The automatic wait SHALL NOT show or open a link, and no page SHALL be able to get it. The link SHALL NOT be saved.

#### Scenario: Workday emails a link
- **WHEN** the person presses the envelope on a Workday page and Workday emailed a link to activate the account there
- **THEN** the panel shows the sender, the host and Open Verification Link, and nothing opens until it is pressed

#### Scenario: The page changes
- **WHEN** the tab or its page changes, the person signs out or the panel closes
- **THEN** the link is gone from the panel

#### Scenario: The link is for another site
- **WHEN** the server answers a link that is not on the page's host or its hiring system
- **THEN** the panel shows no link

### Requirement: The review says when HireLoop submits
The review SHALL tell the user to review every field, and that HireLoop submits only in Auto Apply with Submit for Me on.

#### Scenario: Read the review's footer
- **WHEN** a page's review is shown
- **THEN** its footer does not claim that HireLoop never submits

### Requirement: A pick hint is not the question
When a choice group's own label only says how to pick ("Select all that apply"), the extension SHALL also read the question above it.

#### Scenario: The hint sits with the boxes
- **WHEN** "I identify my ethnicity as" stands above a fieldset whose legend is "Select all that apply" and the saved race is Asian
- **THEN** the Asian box is ticked

### Requirement: A saved decline the form does not offer
When the applicant saved that they decline and a select, radio group, button group or checkbox group has no such option, a fill SHALL tick nothing. It SHALL leave an optional question unmarked and list a required one under Needs you.

#### Scenario: Optional ethnicity boxes with no decline option
- **WHEN** the saved race is declined and an optional ethnicity question lists only races
- **THEN** it stays blank with no red outline

#### Scenario: The same question, required
- **WHEN** the form requires an answer
- **THEN** it is listed under Needs you

### Requirement: An empty Workday search ends at once
When a Workday search box answers with "No Items" and keeps saying so for about half a second, the extension SHALL end that search and go on to the next name or field. It SHALL keep waiting while results may still replace it.

#### Scenario: A major Workday does not list
- **WHEN** the extension searches a major's first name and Workday says "No Items"
- **THEN** it searches the next name without waiting the full 4 seconds

#### Scenario: Results follow
- **WHEN** Workday shows "No Items" for a moment and then lists the school
- **THEN** the school is picked from that same search

### Requirement: Filled means the box still holds the answer
After a fill, the extension SHALL read again each text box, search list and list button it
filled. It SHALL pick a list answer the page dropped once more. A box that is
still empty SHALL be listed as needing the person, never as filled.

#### Scenario: The page drops a location once
- **WHEN** a page empties its Location search box after HireLoop picked an option
- **THEN** HireLoop picks the option again, and the review lists it as filled once the box holds it

#### Scenario: The page keeps dropping it
- **WHEN** the box is empty again after the second pick
- **THEN** the review lists Location as needing the person, and Auto Apply does not submit the form

#### Scenario: The pick is shown beside the box
- **WHEN** a page empties the search box and shows the picked option next to it
- **THEN** the field counts as filled

#### Scenario: The person stopped the fill or changed the box
- **WHEN** the box is empty and the person pressed Cancel or typed in it
- **THEN** nothing is picked again, and the review lists it as needing the person

#### Scenario: A Workday list still says Select One
- **WHEN** HireLoop picks Yes for "Are you at least 18 years old?" and the list button still says "Select One"
- **THEN** HireLoop picks Yes again, and if the button still says "Select One" the review lists the question as needing the person and the list is closed

### Requirement: Screening questions come from the saved Screener Facts
A fill SHALL answer a yes or no screening question about relatives at the company, a relative in public office, government work, agreements with an employer, other offers, a referral, being asked to leave a job, outside work or a criminal record only from the applicant's saved Screener Facts, and one about the role's tech stack or enterprise software only from Software Jobs. With no saved fact it SHALL leave the question empty.

#### Scenario: None of these apply
- **WHEN** the applicant saved No to every Screener Fact and a form asks whether they have a relative at the company, a contract that limits them, or a conviction
- **THEN** each is answered No

#### Scenario: Nothing saved
- **WHEN** the form asks whether they were ever convicted and nothing is saved
- **THEN** the question stays empty and is listed under Needs you

#### Scenario: A relative at another company
- **WHEN** the applicant saved a relative at Globex and Initech's form asks about relatives at Initech
- **THEN** the question is left to the applicant

#### Scenario: The role's tech stack
- **WHEN** Software Jobs says Yes and a form asks "Do you have professional experience working with the specific language or tech stack for this role?"
- **THEN** it is answered Yes and marked to check

#### Scenario: One named skill
- **WHEN** a form asks about experience with Python alone, or for a number of years
- **THEN** Software Jobs is not used

### Requirement: A saved Yes to a screening question is the applicant's to check
A fill SHALL mark a screening answer from a saved Yes to check, and SHALL leave a criminal record question to the applicant when their saved answer is Yes. It SHALL NOT use the Screener Facts for a question that is worded the other way round, asks about arrests or pending charges, or asks for consent.

#### Scenario: A saved criminal record
- **WHEN** the applicant saved Yes for a criminal record and the form asks about convictions
- **THEN** the question stays empty and is listed under Needs you

### Requirement: Not Specified is a way to decline
When the applicant saved that they decline, a fill SHALL pick an option worded "Not Specified", "Not Disclosed" or "Undisclosed". When a list has no way to decline, the panel SHALL say so and SHALL NOT pick another answer.

#### Scenario: Ethnicity with Not Specified
- **WHEN** the saved race is declined and the list offers "Not Specified (United States of America)"
- **THEN** that option is picked

### Requirement: A list button that opens slowly is still answered
A fill SHALL wait about three seconds more for the first list button on a page that shows no options before it leaves the question to the applicant.

#### Scenario: Options appear after two seconds
- **WHEN** "Are you at least 18 years old?" opens its options two seconds after the press
- **THEN** the saved answer is picked

### Requirement: Saved entries replace what Workday read into their panels
In a Workday Work Experience or Education panel that matches a saved entry, the extension SHALL replace a title, company, location, date, description, degree, major or GPA that differs from the saved one, mark it to check and name what was there. It SHALL NOT replace text the applicant typed, a list or search box they opened, or anything when Replace What the Site Filled In is off. When the applicant returns to a step already filled, the automatic fill SHALL replace nothing.

#### Scenario: Bullets read badly from the resume
- **WHEN** Workday put its own text in Role Description of a job the applicant saved, and HireLoop fills the step
- **THEN** the saved bullets replace it and the panel says what Workday had put there

#### Scenario: The applicant's own bullets
- **WHEN** the applicant typed in Role Description and presses Fill again
- **THEN** their words stay

#### Scenario: Going back a step
- **WHEN** the applicant returns to My Experience after HireLoop filled it
- **THEN** the automatic fill changes no filled box

### Requirement: An odd AI answer is never sent without a person
With Auto Apply allowed and Submit for me on, it SHALL NOT press Submit, or a Workday step's Save and Continue, while the form holds an answer HireLoop AI wrote with a link, an email address, a phone number or 12 words in a row copied from the page. The question's own words SHALL NOT count as copied. Text the person typed SHALL NOT be checked.

#### Scenario: A posting puts a link in the answer
- **WHEN** a queued form is filled and HireLoop AI's answer holds a web address
- **THEN** nothing is pressed, and the job says to check the answer and press Submit

#### Scenario: An answer names a library
- **WHEN** HireLoop AI's answer says ASP.NET or Socket.IO
- **THEN** it is not held for that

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

### Requirement: One student's closed report never closes a job for everyone
When the extension tells the server that a queued job is closed, the server SHALL skip only that student's application. It SHALL close the shared job posting only once two different students have reported it closed. A second report from the same student SHALL NOT count again.

#### Scenario: One report
- **WHEN** one student's batch tab reports a job closed
- **THEN** that student's application is skipped, and the job stays on the Jobs page and in other students' queues

#### Scenario: Two students
- **WHEN** a second student's batch tab also reports the job closed
- **THEN** the job posting is closed

#### Scenario: The same student again
- **WHEN** the same student reports the job closed twice
- **THEN** it counts as one report and the posting stays open

### Requirement: The submitted pop-up survives a page change
The Application Submitted pop-up SHALL stay until the person closes it or the tab closes. When the tab moves to another page of the same site within a minute, it SHALL open there again unless the person closed it. It SHALL NOT open on another site.

#### Scenario: The site moves to another page
- **WHEN** Workday moves to Candidate Home while the pop-up is open
- **THEN** the pop-up opens there too

### Requirement: The confirmation is looked for every second after a submit
After the applicant's or Auto Apply's Submit press, the extension SHALL read the tab for a confirmation every second for 10 seconds, then at 15 and 25 seconds, until it finds one.

#### Scenario: The confirmation is drawn after the page loads
- **WHEN** a full-page submit loads a page that shows its confirmation two seconds later
- **THEN** the extension finds it within about a second

### Requirement: Workday's misread jobs become saved jobs

With Replace What the Site Filled In on, the extension SHALL turn each Work Experience panel that matches no saved job into the next saved job that has no panel. It SHALL clear the title, company, location and description Workday put there first, set "I currently work here" from the saved job, mark each box to check and name the job Workday had there. It SHALL leave alone a panel the applicant typed in, and a panel left over when every saved job has one.

#### Scenario: The employer is in the title and the company is another job's

- **WHEN** Workday filled "IntelHawk - Software Developer" at "Clearwater Analytics" and the saved job without a panel is Software Developer at IntelHawk
- **THEN** the panel holds the saved title, company, dates and bullets, and no location when none is saved

#### Scenario: Replacing is off

- **WHEN** the applicant turned off Replace What the Site Filled In
- **THEN** the panel keeps everything Workday put there

### Requirement: SmartRecruiters' experience and education entries are added and saved
On SmartRecruiters' own application form the extension SHALL add each saved job and school as an entry, pick its list answers, and press that entry's own Save, which sends nothing. It SHALL NOT add an entry twice, nor add any beside an entry it can't match. It SHALL fill the name, email and phone before it adds entries. An entry it can't complete SHALL stay open and be marked as needing the user.

#### Scenario: Two saved jobs and a school
- **WHEN** the user presses Fill on the form with two jobs and a school saved in HireLoop
- **THEN** the form holds three saved entries with their titles, companies and dates, and Next is not pressed

#### Scenario: Fill pressed again
- **WHEN** the user presses Fill on a form whose entries were already added
- **THEN** no entry is added

#### Scenario: A job with no start date
- **WHEN** a saved job has no start month
- **THEN** its entry is filled, left open and marked, after the complete jobs are saved

#### Scenario: Contact details come first
- **WHEN** the user presses Fill on the form
- **THEN** the name, email and phone are filled before the first entry is opened

### Requirement: SmartRecruiters' form gets the resume in its Resume box
On SmartRecruiters' own application form the extension SHALL attach the resume to the Resume box, SHALL count it as attached when the box shows its name and the site reports no error, and SHALL leave the site's own autofill upload alone.

#### Scenario: Both upload boxes on the page
- **WHEN** the form shows an autofill upload and a Resume upload
- **THEN** only the Resume upload gets the file

#### Scenario: The site refuses the upload
- **WHEN** the site opens its error message after the resume is attached
- **THEN** the resume is marked as needing the user, even though its name still shows in the box

### Requirement: SmartRecruiters' application page is known as its posting
The extension SHALL read the posting's number from SmartRecruiters' application page and SHALL use the posting's own address to look the job up and to track it. When the page names no single number, it SHALL use the page's address.

#### Scenario: A listed job's application page
- **WHEN** the open application page belongs to a job HireLoop lists or the user tracks
- **THEN** the panel shows no Add to Tracker

### Requirement: Fill uses the answers saved in HireLoop now
When the applicant presses Fill, the extension SHALL read their saved answers from HireLoop before it fills. When a site's text differs from the saved answer only in capitals, the extension SHALL put in the saved spelling and mark it to check, except in email and link boxes, text the applicant typed, and with Replace What the Site Filled In off.

#### Scenario: A city saved a moment ago
- **WHEN** the applicant saves a new city on My Profile and presses Fill
- **THEN** the new city is filled

#### Scenario: The site holds the city in capitals
- **WHEN** a site already filled BROOKLYN and the saved city is Brooklyn
- **THEN** the box holds Brooklyn, marked to check

### Requirement: A Workday search ends when Workday picks the answer
When Workday picks an option itself after a search, the extension SHALL go on to the next question at once.

#### Scenario: One match
- **WHEN** a search in a Workday list makes Workday pick the match and close the list
- **THEN** the question is filled and the extension does not wait for another list

### Requirement: Workday follows the answers saved for it
A fill on any site SHALL answer No to "Have you worked here before?", marked to check, only when the applicant picked No on My Profile; otherwise it SHALL stay blank. On Workday, skills SHALL be filled in until the applicant picks No. The panel's Settings SHALL link to these answers and hold no switch for them.

#### Scenario: Another site
- **WHEN** the applicant picked No and an Eightfold form asks "Are you a previous Employee of PayPal or any of its subsidiaries?"
- **THEN** it is answered No and marked to check

#### Scenario: Worked here before, never answered
- **WHEN** a Workday form asks "Have you worked here before?" and the applicant saved no choice
- **THEN** nothing is picked, the panel lists the question under Needs You as needing their input, and Auto Apply does not submit the form

#### Scenario: Ask Me Each Time picked, or only an older panel's switch
- **WHEN** the applicant picked Ask Me Each Time, or saved no choice and an older version's panel kept its switch on
- **THEN** the question is left blank and listed under Needs You, required or not

#### Scenario: No picked
- **WHEN** the applicant picked No for it on My Profile and the company is not in their experience
- **THEN** the question is answered No and marked to check

#### Scenario: Work done as a contractor or temporary worker
- **WHEN** the question asks whether they did work for the company before as a contractor or temporary worker
- **THEN** it follows the same choice

#### Scenario: A company the applicant worked for
- **WHEN** the question names a company in the applicant's experience
- **THEN** it is left for the applicant

#### Scenario: Skills never answered
- **WHEN** no answer to filling in skills is saved and the applicant presses Fill on Workday
- **THEN** the saved skills are filled in

#### Scenario: Skills turned off
- **WHEN** the saved answer to filling in skills is No and the applicant presses Fill on Workday
- **THEN** nothing is searched or added in the Skills box

#### Scenario: Turned off before the switches moved
- **WHEN** the skills switch was off in the panel and no answer is saved on My Profile
- **THEN** skills stay off until the applicant picks Yes there

#### Scenario: Asked as an employee ID
- **WHEN** a Workday form asks "Have you ever been issued a Cisco Employee ID or Cisco email address?" and the applicant picked No
- **THEN** it is answered No and marked to check, and the applicant's email is not tried as the answer

### Requirement: Worked here before is read however a company words it

On a Workday site, Fill SHALL answer the field Workday names as the previous worker question with the saved answer, whatever its words. It SHALL answer another question by its words when they ask only whether the applicant worked for this company. It SHALL leave the question when no answer is saved, when the question names a company in the applicant's experience, or when it asks about other employers or relatives.

#### Scenario: AAA's wording

- **WHEN** the saved answer is No and the form asks "Have you previously been employed with" a list of AAA companies
- **THEN** No is picked and shown for review

#### Scenario: Another employer

- **WHEN** the form asks "Have you ever been employed with any government agency?"
- **THEN** the saved answer is not used

### Requirement: A box that only says I accept is judged by its question

Fill SHALL judge a box whose own words only accept, or only say Yes, by the question above it, and SHALL answer a privacy or terms question asked as a list, while Tick Agreement Boxes for Me is on. Workday's own terms boxes SHALL be known by name. An agreement to arbitrate, a rule about using AI, a drug test and a statement that answers are correct SHALL be left to the applicant.

#### Scenario: A privacy policy with an Ok box

- **WHEN** a required box says "Ok" under "Privacy Policy"
- **THEN** it is ticked and shown for review

#### Scenario: An arbitration agreement

- **WHEN** a required box says "Accept" under an agreement to binding arbitration
- **THEN** it stays unticked and is listed for the applicant

### Requirement: A conflict question wider than the saved fact takes only a No

When a question asks about more people or cases than the applicant's saved screener fact, such as their spouse's business interests or a close friend in government, Fill SHALL answer No when the saved fact is No or none, and mark it to check. It SHALL leave the question when the saved fact is Yes or unanswered.

#### Scenario: Saved No

- **WHEN** Outside Work is No and the form asks whether the applicant or their spouse has a business interest in a competitor
- **THEN** No is picked and marked to check

#### Scenario: Saved Yes

- **WHEN** Outside Work is Yes and the same question is asked
- **THEN** it is left for the applicant

### Requirement: A required nondisclosure agreement is accepted

With Tick Agreement Boxes for Me on, Fill SHALL tick a nondisclosure agreement the form requires and mark it to check. It SHALL leave an optional one, and any box that also asks for a non-compete or arbitration.

#### Scenario: PayPal's box

- **WHEN** a required box says "Yes, I acknowledge and agree to abide by the terms of this Nondisclosure Agreement."
- **THEN** it is ticked and marked to check

### Requirement: An Eightfold application is a job

The panel SHALL show the job's title on an Eightfold application page, and Fill SHALL pick a date in a box with its own calendar by clicking that day, never by pressing a key, and leave the box for the applicant when the date does not stay.

#### Scenario: PayPal's application page

- **WHEN** the applicant opens PayPal's Eightfold application for Software Engineer, iOS
- **THEN** the panel shows that title, not "Open a job to fill it."

### Requirement: An unconfirmed submit is never sent twice
After Auto Apply presses Submit, a job no page confirms within 30 seconds SHALL show Needs you with the reason `submit_unsure`, also when the submit loaded another page. The extension SHALL record the press before it presses, SHALL NOT press when it cannot, and SHALL NOT press Submit for that job again, in any tab or after Chrome restarts, until the site confirms it.

#### Scenario: A thank-you page with unknown words
- **WHEN** Auto Apply presses Submit and the next page says only "We will be in touch"
- **THEN** the job shows Needs you and says to look for a confirmation before submitting again
- **AND** the next Auto Apply run does not open it

#### Scenario: The job is opened again
- **WHEN** the person opens such a job again and its form is filled
- **THEN** HireLoop leaves Submit to the person

#### Scenario: Words about another application
- **WHEN** a page says "If you've applied in the last 6 months, please wait"
- **THEN** it does not count as a confirmation

### Requirement: Fill from the Answer Bank
For an empty field HireLoop has no saved answer for, the extension SHALL fill the Answer Bank answer whose question has the same wording, and mark it to check. A choice SHALL match an option's text exactly, case and spacing aside. It SHALL NOT fill sensitive, password, file, code, consent, signature or bot-check fields, nor two fields that ask the same thing.

#### Scenario: Same question on a later form
- **WHEN** a form asks a question the bank holds, in the same wording
- **THEN** the field is filled and marked to check

#### Scenario: Profile answer
- **WHEN** the profile already answers the question
- **THEN** the profile's answer is used

#### Scenario: Server without an Answer Bank
- **WHEN** the bank cannot be read
- **THEN** the fill runs as before

### Requirement: Written bank answers stay written
A bank answer HireLoop AI or Claude wrote, filled by the extension, SHALL count as written by HireLoop AI, so the form is not submitted for the user without the permission that already requires.

#### Scenario: Unreviewed answer on a queued form
- **WHEN** such an answer is on a form and Auto Apply is not allowed
- **THEN** the extension does not submit it

### Requirement: Save reusable answers
After an application is recorded as sent, the extension SHALL add to the Answer Bank each short answer to a question of three or more words the profile does not answer. It SHALL NOT add sensitive, long, date, consent, referral or one-company answers, a value the site put there, or an unchanged one. A failed save SHALL NOT change how the application is recorded.

#### Scenario: Application sent
- **WHEN** an application with a reusable answer is recorded
- **THEN** the answer appears under Documents > Application Info

#### Scenario: Screener answered by hand
- **WHEN** the person answers a general screening question their profile holds no answer for
- **THEN** it is saved to the bank

#### Scenario: Save fails
- **WHEN** the Answer Bank refuses the save
- **THEN** the application stays recorded and no error is shown

### Requirement: Applied here before follows the saved No and the tracker
When the applicant saved No to "Have you worked here before?", a fill SHALL answer No to a question that only asks whether they applied to the form's own company before, marked to check, when their tracker holds no application to it. It SHALL leave the question blank when the tracker holds one, when the company is not known, or when the question asks more.

#### Scenario: No earlier application
- **WHEN** a Ryan form asks "Have you ever applied for a position at a Ryan entity?" and the tracker has no application to Ryan
- **THEN** the answer is No, marked to check

#### Scenario: Applied before
- **WHEN** the tracker has an application to that company
- **THEN** the question is left for the applicant, who is told why

#### Scenario: A wider question
- **WHEN** the question is "Have you ever applied or interviewed at Ryan?"
- **THEN** it is left for the applicant

### Requirement: LinkedIn links are written in full
The extension SHALL write a saved linkedin.com link as `https://www.linkedin.com/...`, and SHALL replace the same link in a shorter form when the site marks it as wrong.

#### Scenario: A site that wants www
- **WHEN** a Workday form refuses `https://linkedin.com/in/sam`
- **THEN** the next Fill writes `https://www.linkedin.com/in/sam`

### Requirement: Questions whose words sit outside their field are read
The extension SHALL read a label, a list's options and a group of circles through the slots of open shadow roots, and SHALL fill them like any other question.

#### Scenario: SmartRecruiters' question step
- **WHEN** the second step asks "How did you hear about this job?" and has a privacy notice box, each with its words in a slot
- **THEN** each has its own words in the panel, the list is filled, and the privacy box is ticked

#### Scenario: The truth of the answers
- **WHEN** a box certifies that all entries are true
- **THEN** it is left for the applicant, under its own words

### Requirement: A filled step with more steps after it is not Ready
A queue tab whose filled page has a Next or Continue button and no Submit SHALL be Needs You with the reason `press_next`, unless Auto Apply presses that step's button itself. On SmartRecruiters the extension SHALL fill the question step when the applicant reaches it.

#### Scenario: The first of two steps
- **WHEN** everything on SmartRecruiters' first step is filled
- **THEN** the job says Press Next, not Ready to Submit

### Requirement: Oracle's email step starts a wait for its code
With Fill Verification Codes From Gmail on, after HireLoop fills Oracle's email step on a page under oraclecloud.com, the extension SHALL look for the code as it does after a Create Account form, and fill one code for each step into Oracle's six boxes. The wait SHALL start only from the sender's own tab and address.

#### Scenario: Oracle's code step appears
- **WHEN** HireLoop filled Oracle's email step and the code step appears without a page load
- **THEN** the emailed code is filled one digit in each box

#### Scenario: Another Oracle site
- **WHEN** the tab moves to another /sites/ path on the same host
- **THEN** no code is looked up or typed there

### Requirement: Oracle mail from the tracked company is for its page
On a page under oraclecloud.com the server SHALL treat an email from the company of the applicant's tracked application for that page as for the page. An application is for the page when its posting link has exactly the same host and, when both name one, the same /sites/ path. The company SHALL come from the tracker, never the request, and SHALL be matched on the sender's name or domain, never the subject alone.

#### Scenario: The company sends from its own domain
- **WHEN** a BNY code arrives while the page is the Oracle page of a tracked BNY posting
- **THEN** it is answered as for the page

#### Scenario: Another site or company
- **WHEN** the tracked posting is on another host or site, or the email is from another company
- **THEN** the code is not typed

#### Scenario: Only the subject names the company
- **WHEN** an email names the company in its subject but its sender does not show it
- **THEN** it is not for the page, and the envelope can still show its code

#### Scenario: Two companies on one host
- **WHEN** the applications for the page name more than one company
- **THEN** no email counts as for the page by company

#### Scenario: Another tracked company
- **WHEN** a code comes from a tracked company that is not this page's
- **THEN** only the envelope shows it, and nothing is typed

### Requirement: Verify is pressed only where the person or Auto Apply started
After the fill of a code, the extension SHALL press Verify in a tab Auto Apply opened, once for each tab and site, with the applicant's permission and Submit for me on, read fresh. The form SHALL ask for nothing but the code and have exactly one Verify button. It SHALL NOT press with a CAPTCHA or a password box, or while the person is typing.

#### Scenario: A queued job's code form
- **WHEN** Auto Apply's tab holds a form with only the filled code and one Verify button, and both settings are on
- **THEN** Verify is pressed once

#### Scenario: A tab the person opened
- **WHEN** the code is filled in a tab Auto Apply did not open, on a site other than Oracle's code step
- **THEN** Verify is left to the person

#### Scenario: The form asks for more
- **WHEN** the form also has another box to fill in, another checkbox, a password box or a CAPTCHA
- **THEN** nothing is pressed

### Requirement: Verify is pressed on Oracle's code step after Fill
On Oracle's code step the extension SHALL also press Verify in a tab where the wait for that step started, after the wait or the envelope typed the code, once for each tab and site, while Create Accounts and Sign In for Me allows it. Only a button that says Verify SHALL be pressed. The Keep me signed in box SHALL be left alone and SHALL NOT block the press; any other extra box SHALL.

#### Scenario: Oracle's code step after Fill
- **WHEN** the person pressed Fill on Oracle's email step and the code is filled on the next step
- **THEN** Verify is pressed once

#### Scenario: Nobody pressed Fill
- **WHEN** the envelope types a code on Oracle's code step in a tab where no wait started
- **THEN** Verify is left to the person
