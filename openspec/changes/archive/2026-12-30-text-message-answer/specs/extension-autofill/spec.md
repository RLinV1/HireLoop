## ADDED Requirements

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
