## ADDED Requirements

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

The extension SHALL fill a separate phone country code box or list with the code the saved phone number is written with (after + or 00), else the dial code of the saved country, and mark it to check. In a list where several options share the code, it SHALL pick the saved country's. With neither, the box SHALL stay for the applicant.

#### Scenario: A US location

- **WHEN** the saved location is "Stony Brook, NY" and the form lists "Canada (+1)" and "United States (+1)"
- **THEN** "United States (+1)" is picked and the review asks the applicant to check it

#### Scenario: A number written with its code

- **WHEN** the saved phone is "+44 20 7946 0958"
- **THEN** a country code box gets "+44"

#### Scenario: Nothing says the code

- **WHEN** the phone has no code and no country is saved
- **THEN** a required country code box stays under Needs you
