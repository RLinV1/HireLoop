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
