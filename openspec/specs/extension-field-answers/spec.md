# extension-field-answers Specification

## Purpose

Says which saved fact the extension writes into a form field and in what form, so each box gets an answer it can hold and a field is never given another field's fact.

## Requirements

### Requirement: A text answer fits its box

The extension SHALL write a saved fact into a text box only in a form the box takes: a middle initial box gets one capital letter, and a box with a maxlength gets the fact itself or a shorter form of the same fact (digits only for a phone, no leading 1 on a US phone, no https:// or www. on a link, five digits for a ZIP+4). When no form fits, it SHALL type nothing and list the box for the applicant.

#### Scenario: Middle initial

- **WHEN** the saved middle name is "alex" and the form asks for a Middle Initial
- **THEN** the box gets "A"

#### Scenario: A phone in a ten character box

- **WHEN** the saved phone is "631-555-0100" and the box's maxlength is 10
- **THEN** the box gets "6315550100"

#### Scenario: Nothing shorter fits

- **WHEN** the saved city is longer than the box's maxlength
- **THEN** the box stays empty and is listed under Needs you

### Requirement: Questions about where the applicant lives now get the saved location

The extension SHALL answer a question such as "What city and state do you currently reside in?" or "What is your current location?" with the saved location, however long the question, and SHALL NOT answer one that also mentions relocation, a preference, a plan, an office, a commute or a country.

#### Scenario: A long residence question

- **WHEN** a text box asks "What city and state do you currently reside in?"
- **THEN** it gets the saved location

#### Scenario: A question about a move

- **WHEN** a box asks "What city and state do you live in, and are you willing to relocate?"
- **THEN** it does not get the saved location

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
