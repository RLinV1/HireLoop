## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: The phone box leaves out a code another box holds

When a country code box on the same form got the code the saved phone is written with, or the phone box is marked autocomplete="tel-national", the extension SHALL type the phone without that code. A phone box the page itself wrote the code into SHALL get the whole number.

#### Scenario: A separate code box

- **WHEN** the saved phone is "+44 20 7946 0958" and the form has a country code list and a phone box
- **THEN** the list gets United Kingdom (+44) and the phone box gets "20 7946 0958"

#### Scenario: No code box

- **WHEN** the form has only a phone box
- **THEN** it gets "+44 20 7946 0958"

### Requirement: A drafted answer fits its box

The extension SHALL cut a drafted answer longer than its box's maxlength at the last whole sentence that fits, else the last whole word.

#### Scenario: A short box

- **WHEN** a drafted answer has three sentences and only the first two fit the box's maxlength
- **THEN** the box gets the first two sentences
