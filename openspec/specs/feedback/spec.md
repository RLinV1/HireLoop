# feedback Specification

## Purpose

How people tell the admins what is wrong or missing in HireLoop, and how the admins read it.

## Requirements

### Requirement: People can send feedback
A signed-in job seeker SHALL be able to send a problem, an idea or anything else in up to 2,000 characters from Send Feedback in the profile menu. The page SHALL say that admins see their name and email. One account SHALL send at most 10 a day. Deleting an account SHALL delete its feedback.

#### Scenario: Feedback is sent
- **WHEN** a person writes feedback and presses Send Feedback
- **THEN** the page thanks them and the admins can read it

#### Scenario: Nothing written
- **WHEN** a person presses Send Feedback with an empty box
- **THEN** the page asks them to write something and sends nothing

#### Scenario: Too much in one day
- **WHEN** an account sends an eleventh in one day
- **THEN** it is refused with a sentence saying to try again tomorrow

### Requirement: Admins read feedback
The Admin page SHALL have a Feedback tab that lists new feedback with its kind, text, sender and date, newest first. An admin SHALL be able to mark one done and move it back. Only admins SHALL read it.

#### Scenario: An admin marks one done
- **WHEN** an admin presses Mark Done
- **THEN** it leaves New and shows under Done

#### Scenario: Someone who is not an admin
- **WHEN** any other user asks the API for the feedback
- **THEN** the API refuses
