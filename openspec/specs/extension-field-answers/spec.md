# extension-field-answers Specification

## Purpose

Says which saved fact the extension writes into a form field and in what form, so each box gets an answer it can hold and a field is never given another field's fact.

## Requirements

### Requirement: A text answer fits its box

The extension SHALL write a saved fact into a text box only in a form the box takes: a middle initial box gets one capital letter, and a box with a maxlength gets the fact itself or a shorter form of the same fact (digits only for a phone, no leading 1 on a US phone, no https:// or www. on a link, five digits for a ZIP+4). When no form fits, it SHALL type nothing and list the box with its character limit.

#### Scenario: Middle initial

- **WHEN** the saved middle name is "alex" and the form asks for a Middle Initial
- **THEN** the box gets "A"

#### Scenario: A phone in a ten character box

- **WHEN** the saved phone is "631-555-0100" and the box's maxlength is 10
- **THEN** the box gets "6315550100"

#### Scenario: Nothing shorter fits

- **WHEN** the saved city is longer than the box's maxlength
- **THEN** the box stays empty and is listed under Needs you

#### Scenario: The limit is said

- **WHEN** the saved city is "Stony Brook" and the box's maxlength is 4
- **THEN** the box is listed with "This box takes at most 4 characters"

### Requirement: Questions about where the applicant lives now get the saved location

The extension SHALL answer a question such as "What city and state do you currently reside in?" or "What is your current location?" with the saved location, however long the question, and SHALL NOT answer one that also mentions relocation, a preference, a plan, an office, a commute or a country.

#### Scenario: A long residence question

- **WHEN** a text box asks "What city and state do you currently reside in?"
- **THEN** it gets the saved location

#### Scenario: A question about a move

- **WHEN** a box asks "What city and state do you live in, and are you willing to relocate?"
- **THEN** it does not get the saved location

### Requirement: The saved phone country picks its own row
When the profile's phone country names a country and several options of a country code list share its code, the extension SHALL pick that country's option, whatever the home country is.

#### Scenario: Canada and the United States
- **WHEN** the profile saved "Canada (+1)", the home location is in the US, and the list has "United States (+1)" and "Canada (+1)"
- **THEN** the extension picks "Canada (+1)"

### Requirement: Other website is the other link

The extension SHALL fill a box labeled Other website, Other URL, Other link or Other profile with the saved other link, and SHALL NOT fill it with the portfolio link.

#### Scenario: Lever's link boxes

- **WHEN** a form shows Portfolio URL and Other website and only a portfolio is saved
- **THEN** Portfolio URL gets the portfolio and Other website stays empty

### Requirement: A middle name comes from a three-word full name, to check

When no middle name is saved and the saved full name has three or more words, starting with the saved first name and ending with the saved last name (or with any first and last word when those are not saved), the extension SHALL fill Middle Name and Middle Initial boxes with the words between them and mark each to check. A trailing suffix such as Jr. SHALL NOT count as a name.

#### Scenario: Three words, no middle name saved

- **WHEN** the saved full name is "Sam Paul Seeker" with no middle name and the form asks for a Middle Initial
- **THEN** the box gets "P" and the review asks the applicant to check it

#### Scenario: A two-word first name

- **WHEN** the saved first name is "Mary Ann" and the full name is "Mary Ann Smith"
- **THEN** no middle name is filled

#### Scenario: A saved middle name

- **WHEN** a middle name is saved
- **THEN** it fills the box as before, with nothing to check

### Requirement: A country code box gets the phone's code, to check

The extension SHALL fill a separate phone country code box or list with the phone country saved on the profile, else the code the saved phone is written with (after + or 00), else the saved country's dial code, and mark a worked-out one to check. Where several options share the code it SHALL pick the saved country's, and it SHALL search a searchable list by the country's name first. With none, the box SHALL stay for the applicant.

#### Scenario: A US location

- **WHEN** the saved location is "Stony Brook, NY" and the form lists "Canada (+1)" and "United States (+1)"
- **THEN** "United States (+1)" is picked and the review asks the applicant to check it

#### Scenario: A number written with its code

- **WHEN** the saved phone is "+44 20 7946 0958"
- **THEN** a country code box gets "+44"

#### Scenario: Nothing says the code

- **WHEN** the phone has no code and no country is saved
- **THEN** a required country code box stays under Needs you

#### Scenario: A searchable list

- **WHEN** the saved location is in Canada and the country code list searches as the applicant types
- **THEN** "Canada" is typed first and "Canada (+1)" is picked

#### Scenario: A saved phone country

- **WHEN** the profile has a saved phone country of United Kingdom
- **THEN** a country code box gets "+44" with nothing to check

### Requirement: The phone box leaves out a code another box holds

When a country code box on the same form got the code the saved phone is written with, or the phone box is marked autocomplete="tel-national", the extension SHALL type the phone without that code. A phone box the page itself wrote the code into SHALL get the whole number.

#### Scenario: A separate code box

- **WHEN** the saved phone is "+44 20 7946 0958" and the form has a country code list and a phone box
- **THEN** the list gets United Kingdom (+44) and the phone box gets "20 7946 0958"

#### Scenario: No code box

- **WHEN** the form has only a phone box
- **THEN** it gets "+44 20 7946 0958"

### Requirement: A drafted answer fits its box
When a box's maxlength is less than a usual draft, the extension SHALL ask for an answer of at most that many characters. It SHALL cut a drafted answer still longer than the maxlength at the last whole sentence that fits, else the last whole word, and SHALL say under the box that it was shortened to fit that many characters.

#### Scenario: A short box
- **WHEN** a drafted answer has three sentences and only the first two fit the box's maxlength
- **THEN** the box gets the first two sentences, and the note under it says the answer was shortened

#### Scenario: A very small box
- **WHEN** the applicant asks for a draft in a box that takes 50 characters
- **THEN** the writer is asked for at most 50 characters

### Requirement: A question about where the applicant will work gets the work location
The extension SHALL answer a question asking where the applicant will work from with the saved work location, matching lists by that place's own state and country. With no work location saved it SHALL use the home location and mark the field to check. A question about where the applicant lives SHALL still get the home location, and a question about a preferred place, an office or a move SHALL NOT get the work location.

#### Scenario: A work location is saved
- **WHEN** the work location is "Austin, TX", the home location is "Stony Brook, NY" and the form asks "Where do you plan on working from?"
- **THEN** the box gets "Austin, TX"

#### Scenario: No work location is saved
- **WHEN** only the home location is saved
- **THEN** the box gets the home location and the panel asks the applicant to check it

#### Scenario: A list of countries
- **WHEN** the work location is "London, England, United Kingdom", the home is in the United States and the question is a list of countries
- **THEN** "United Kingdom" is picked

### Requirement: A country code box the page already set counts as holding the code
When a country code box on the phone box's form already shows the code the saved phone is written with, or the saved phone country's name with no code, the extension SHALL leave that box as it is and type the phone without the code. When it shows any other code, the phone SHALL keep its own.

#### Scenario: The page picked the same code
- **WHEN** the saved phone is "+44 20 7946 0958" and the page starts its code list at "United Kingdom (+44)"
- **THEN** the phone box gets "20 7946 0958"

#### Scenario: The page picked another code
- **WHEN** the saved phone is "+44 20 7946 0958" and the page starts its code list at "United States (+1)"
- **THEN** the phone box gets "+44 20 7946 0958"

### Requirement: Address forms use the saved city and county
The extension SHALL fill City with the saved home city, else the city of the profile's location, and County with the saved county. For a New York City borough with no saved county it SHALL use the borough's own county.

#### Scenario: Living in a borough
- **WHEN** the location is "New York, NY" and the saved City is "Brooklyn"
- **THEN** City gets "Brooklyn", County gets "Kings" and a Location question still gets "New York, NY"

#### Scenario: No city saved
- **WHEN** the location is "New York, NY" and City is empty
- **THEN** City gets "New York"

### Requirement: A phone box with another country's code gets the full number
When a phone box starts with a country code other than the saved phone's, the extension SHALL write the number with its own code.

#### Scenario: A Dutch form
- **WHEN** the box starts with "+31" and the saved phone is "631-555-0100" with code "+1"
- **THEN** the box gets "+1 631-555-0100"

### Requirement: A link carries https
The extension SHALL write a saved link with `https://`. When a site marks the applicant's own link as wrong because that is missing, it SHALL add it and mark the box to check. It SHALL NOT change any other text in the box.

#### Scenario: A portfolio link Oracle refuses
- **WHEN** Oracle's Link 2 holds the saved portfolio link without `https://` and is marked wrong
- **THEN** the box gets the link with `https://`

### Requirement: Answers a site hides from screen readers are read
The extension SHALL read the words of a choice whose label text is marked `aria-hidden`, as Oracle's are.

#### Scenario: Oracle's disability question
- **WHEN** the saved answer is no and the choices are Oracle's three
- **THEN** "No, I do not have a disability and have not had one in the past" is picked

### Requirement: Full Name on a disability form is filled to check
The extension SHALL write the applicant's name in a box labelled "Full Name" on a disability self-identification form and mark it to check, as the name signs the form. It SHALL leave a box that asks for a signature to the applicant.

#### Scenario: Full Name beside the disability question
- **WHEN** the form asks for "Full Name"
- **THEN** the saved full name is written and marked to check

### Requirement: An option that rules a fact out is never picked for it
The extension SHALL NOT pick an option for a field of study when the option
names that field only to exclude it.

#### Scenario: Non-Computer Science
- **WHEN** the saved field is "Computer Science" and the list has "Engineering (Non-Computer Science)" and "Engineering – Computer Science & Technology"
- **THEN** the second is picked

### Requirement: A government job question is the applicant's to answer
A question about working for a government or a military body that does not
mention veterans SHALL be left to the applicant, never answered from the saved
veteran status.

#### Scenario: Ever employed by a government
- **WHEN** a form asks "Have you ever been directly employed by any government or military entity?"
- **THEN** it is listed under Needs You

### Requirement: Work authorization options that also state sponsorship
When a list has more than one "Yes" for work authorization, the extension SHALL
use the saved sponsorship answer to pick one, and SHALL leave the list when none
is saved. Examples from other countries SHALL NOT stop a sponsorship question
from being answered.

#### Scenario: Two yes options
- **WHEN** the applicant is authorized, needs no sponsorship, and the list has "Yes, … do not require sponsorship" and "Yes, … will require sponsorship"
- **THEN** the first is picked

#### Scenario: No saved sponsorship answer
- **WHEN** the same list is shown and no sponsorship answer is saved
- **THEN** the list is left for the applicant

### Requirement: The panel shows what a long label asks
The panel SHALL show a long label's question instead of the text before it, and
SHALL cut a label only between words.

#### Scenario: A paragraph before the question
- **WHEN** a label opens with a paragraph and ends with "Do you currently reside within commuting distance?"
- **THEN** the panel shows that question

### Requirement: A promise about AI is the applicant's to make
The extension SHALL NOT tick a box, or answer a list, that promises how the
applicant used or will use AI, whatever Tick Agreement Boxes for Me says.

#### Scenario: Asked to limit AI on the application
- **WHEN** a box asks the applicant to agree to minimize their AI use on the application
- **THEN** it is left unticked

### Requirement: Drafts leave out follow-ups and other people's details
Automatic drafting SHALL skip a follow-up to another answer, which is drafted
only on a press. A box for another person's name, email or phone SHALL never be
drafted.

#### Scenario: If yes
- **WHEN** a form has the box "If Yes: What were your dates of employment?" and Answer Written Questions Automatically is on
- **THEN** nothing is drafted there until the applicant presses its button

#### Scenario: A referring employee's email
- **WHEN** a form asks "What is the referring employee's email address?"
- **THEN** the box gets no draft and no button

### Requirement: The LGBTQ community question is not the transgender question
A question about belonging to the LGBTQ community SHALL be left to the
applicant, never answered from the saved transgender answer.

#### Scenario: Community question
- **WHEN** a form asks "Do you consider yourself a member of the LGBTQ community?"
- **THEN** it is left unanswered

### Requirement: A degree list with a status takes the matching status
Where a list names each degree with a status, the closest option SHALL be the
applicant's own degree, still being pursued when the saved graduation is ahead
and received when it is past.

#### Scenario: A B.S. in progress
- **WHEN** the saved degree is "B.S.", graduation is ahead, and the list has "BA currently pursuing", "BS currently pursuing" and "BS received"
- **THEN** "BS currently pursuing" is picked, marked to check
