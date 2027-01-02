# profile Specification

## Purpose

How My Profile shows the user as an employer sees them and holds the
standard application answers HireLoop fills into job applications.

## Requirements

### Requirement: Application answers are edited on My Profile
My Profile SHALL show the Work Authorization, Application Answers and Voluntary Self-Identification cards, each an editable form that saves to the user's application answers. Application Info SHALL NOT show them.

#### Scenario: The user opens My Profile
- **WHEN** a signed-in user opens `/profile`
- **THEN** the Work Authorization, Application Answers and Voluntary Self-Identification cards show under Contact & Links
- **AND** the Self-Identification answers stay hidden until the user presses Show

#### Scenario: The user saves an answer
- **WHEN** the user changes Visa Sponsorship on My Profile and presses Save
- **THEN** the answer is saved and the Chrome extension fills the new answer

#### Scenario: The user opens Application Info
- **WHEN** the user opens Documents' Application Info tab
- **THEN** its menu lists Answer Bank and Files only

### Requirement: Old answer addresses forward to My Profile
The addresses `/auto-apply/info/work-authorization`, `/auto-apply/info/self-identification` and `/auto-apply/info/application-answers` SHALL forward to the matching card on `/profile`.

#### Scenario: An old bookmark
- **WHEN** the user opens `/auto-apply/info/work-authorization`
- **THEN** the browser lands on `/profile#section-work-authorization` with that card in view

### Requirement: Unsaved answer edits are guarded on My Profile
Leaving My Profile through a link while an answer card holds unsaved changes SHALL ask "Discard Your Changes?" first.

#### Scenario: A link out with an unsaved edit
- **WHEN** the user changes an answer without saving and clicks Jobs in the sidebar
- **THEN** the page asks "Discard Your Changes?" and stays until the user discards

### Requirement: Profile answer sections open collapsed
My Profile SHALL show the Work Authorization card closed, with its answered
count, and SHALL show each Application Answers group as a closed row with
its name and whether it is answered. A click SHALL open that card or group
to change its answers. Answers changed but not saved SHALL be kept when a
group is closed again.

#### Scenario: Open the profile
- **WHEN** the user opens My Profile
- **THEN** Work Authorization shows its heading and "N of M answered" with no pickers, and each Application Answers group shows as one row

#### Scenario: Fix one answer
- **WHEN** the user clicks the Start Window row and changes Earliest Start
- **THEN** the Start Window fields open, and Save sends the new date even after the row is closed again

### Requirement: Application Answers shows no School Year
The Application Answers card SHALL NOT show a School Year section, and Screener Facts SHALL be one of the card's list of groups.

#### Scenario: The user opens Application Answers
- **WHEN** a signed-in user opens `/profile`
- **THEN** Screener Facts follows Communities in the same list, and there is no School Year section

### Requirement: Application Answers asks about text messages
The Application Answers card SHALL ask whether the user agrees to text messages about their applications, with Yes and No and neither picked until the user picks one. None of These Apply SHALL NOT answer it.

#### Scenario: Save an answer
- **WHEN** the user opens Text Messages, picks No and presses Save
- **THEN** the group shows Answered, and the extension uses the No on forms

### Requirement: Application Answers has answers for one site
Application Answers SHALL list, under By Site, a row for each site with answers of its own, Workday first. Workday SHALL ask "Have you worked here before?", with No and Ask Me Each Time and neither picked until the user picks one. It SHALL ask whether to fill in the user's skills, with Yes shown until the user picks No. Showing Yes SHALL NOT save it. A link to a row SHALL open it.

#### Scenario: Save an answer for Workday
- **WHEN** the user opens Workday under By Site, picks No for skills and presses Save
- **THEN** the extension leaves Workday's Skills box alone, and other sites are filled as before

#### Scenario: Saving another answer
- **WHEN** the user has not touched the Workday row and saves a different answer
- **THEN** no Workday answer is saved

#### Scenario: Never worked at the companies they apply to
- **WHEN** the user picks No for "Have you worked here before?" and presses Save
- **THEN** HireLoop answers No to that question on Workday, except for a company in their experience

### Requirement: A resume upload shows a popup until it is read
While an uploaded resume is read, the web app SHALL show a popup with the
file's name, a loading bar and an estimated percentage that never reads 100. The rest of the page SHALL not take clicks, and
the popup SHALL close by itself when the reading ends or fails.

#### Scenario: Uploading a resume
- **WHEN** the user picks a resume file on Resumes, Experiences or a job's resume picker
- **THEN** the popup shows, the menu can't be pressed, and Escape does not close it, though after 90 seconds the popup offers Hide This

#### Scenario: The upload fails
- **WHEN** the server refuses the file
- **THEN** the popup closes and the page says why

### Requirement: A new primary resume's personal info is reviewed
After an upload on the Resumes page becomes the primary resume, the web app
SHALL open the personal info review when the resume differs from the profile.
Nothing SHALL change in the profile until the user accepts it.

#### Scenario: A newer resume replaces a deleted one
- **WHEN** the user deletes their only resume and uploads one with another phone number
- **THEN** the review opens with the current and the new number, and the profile changes only when the user presses Update Personal Info

#### Scenario: Nothing differs
- **WHEN** the uploaded primary resume says what the profile says
- **THEN** no review opens

### Requirement: Location boxes suggest cities
Onboarding's "Where do you live?", My Profile's Location, "Where You'd Like to Work" and "Where You'll Live During the Internship" SHALL suggest up to eight cities as the user types, best match first, and SHALL keep whatever is typed. Picking a place to work SHALL add it to the list.

#### Scenario: Typing a city
- **WHEN** the user types "brook"
- **THEN** "Brooklyn, NY" is the first suggestion

#### Scenario: Enter keeps the words typed
- **WHEN** the user types "Texas" in Where You'd Like to Work and presses Enter with no suggestion picked
- **THEN** "Texas" is added, not "Texas City, TX"

#### Scenario: A place not listed
- **WHEN** the user types a town the list lacks
- **THEN** the text saves as typed

### Requirement: The profile saves a phone country code and a work location
My Profile's Contact & Links SHALL offer an optional Phone Country, a searchable list of countries with their calling codes, saved as the country with its code ("Canada (+1)") or as a code alone ("+44") when only a code is typed, and an optional Work Location, free text up to 100 characters. Text that is neither SHALL be refused. The extension's profile read SHALL return both.

#### Scenario: A country that shares its code
- **WHEN** the user picks Canada as the Phone Country
- **THEN** "Canada (+1)" is saved and shown

#### Scenario: A code typed without a plus
- **WHEN** the user saves "44" as the Phone Country
- **THEN** "+44" is saved and shown

#### Scenario: Not a calling code
- **WHEN** the user saves "Atlantis" as the Phone Country
- **THEN** nothing is saved and the field says "Pick a country, or enter a code such as +44."

#### Scenario: The extension reads the profile
- **WHEN** the extension reads a profile with "+44" and "London" saved
- **THEN** the profile it gets has phone_country "+44" and work_location "London"

#### Scenario: The resume's phone has its own code
- **WHEN** the resume a form gets has "+1 212 555 0199" in its header and the profile saved "+44"
- **THEN** the extension gets that phone and no saved phone country

### Requirement: The profile card shows the primary resume's school
My Profile's identity card SHALL show the latest school on the user's primary resume, with that school's degree, class year and graduation year. It SHALL show the latest school of all resumes only when the primary resume lists no school or no resume is primary.

#### Scenario: Another resume lists a later school
- **WHEN** the primary resume lists a school ending May 2027 and another resume lists one ending May 2029
- **THEN** the card shows the school ending May 2027 and "Class of 2027"

#### Scenario: The primary resume lists no school
- **WHEN** the primary resume has no Education entry and another resume has one
- **THEN** the card shows the other resume's latest school

### Requirement: The Address answers have a city and a county
The Address group on My Profile SHALL ask for Street Address, City, ZIP or Postal Code and County. It SHALL say that an empty City uses the profile's location.

#### Scenario: Living outside the location's city
- **WHEN** the user saves City "Brooklyn" while the location is "New York, NY"
- **THEN** both are kept

### Requirement: The Address boxes suggest and narrow each other
Each Address box on My Profile SHALL suggest US values that fit what the other Address boxes hold, and picking one SHALL fill the other boxes where one value fits and empty those it rules out. When what is typed fits nothing in the other boxes, City, ZIP and County SHALL suggest from the whole country. A box SHALL keep whatever the user types.

#### Scenario: A whole ZIP
- **WHEN** the user types ZIP "11790"
- **THEN** City becomes "Stony Brook" and County becomes "Suffolk"

#### Scenario: A street in the chosen ZIP
- **WHEN** ZIP is "10118" and the user types "350 5th"
- **THEN** only addresses in 10118 are suggested, such as "350 5th Ave"

#### Scenario: Moving to another city
- **WHEN** ZIP is "11790" and the user types City "Austin" and picks Austin, TX
- **THEN** the ZIP is emptied, since it is not in Austin

### Requirement: Street suggestions can be turned off
The API SHALL send a street only to the US Census Bureau's address lookup, with the ZIP or the city and state and nothing else about the user, and only once there is a house number, part of a street name and a place. With `ADDRESS_LOOKUP=0` it SHALL send nothing.

#### Scenario: Turned off
- **WHEN** `ADDRESS_LOOKUP` is `0` and the user types a street
- **THEN** no street is suggested and nothing is sent, while ZIP, City and County still suggest

### Requirement: Screener Facts cover common screening questions
Screener Facts SHALL also ask whether the user was fired or asked to resign, would keep outside work, and was convicted of a crime, fraud included. None of These Apply SHALL answer No to each one still unanswered, and SHALL NOT change an answered one.

#### Scenario: Press it again after an update
- **WHEN** a user who answered the older facts presses None of These Apply
- **THEN** only the new, unanswered facts are set to No

### Requirement: Availability asks about hours and the current employer
Application Answers > Availability SHALL ask whether the user can work weekends, weeknights and overtime, and whether a company may contact their current employer. Each SHALL stay unanswered until the user picks, and None of These Apply SHALL NOT change them.

#### Scenario: A new user
- **WHEN** a user has not answered the weekend question
- **THEN** neither Yes nor No is selected, and no form is filled with a guess

### Requirement: Software Jobs is a section of its own
Application Answers SHALL show a Software Jobs section, apart from the general groups, with a question on experience with the tech stack of the jobs the user applies to and one on enterprise software. It SHALL show only when their Job Preferences hold a software role, they picked a kind of work they want, or they already answered one. Each SHALL stay unanswered until they pick, and None of These Apply SHALL NOT change them.

#### Scenario: A software engineer
- **WHEN** the user's Job Preferences include Software Engineer
- **THEN** Software Jobs shows under the general groups with both questions, neither answered

#### Scenario: A nurse
- **WHEN** the user's only role is Nurse and they picked no kind of work
- **THEN** Software Jobs is not shown

### Requirement: Software Jobs questions are dropdowns
Each Software Jobs question SHALL be a dropdown with Not Answered, Yes and No, showing Not Answered until the user picks. Picking Not Answered SHALL clear the saved answer.

#### Scenario: Clear an answer
- **WHEN** the user changes a saved Yes to Not Answered and saves
- **THEN** HireLoop holds no answer, and leaves that question on forms to them
