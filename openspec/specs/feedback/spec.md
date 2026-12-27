# feedback Specification

## Purpose

How people tell the admins what is wrong or missing in HireLoop, and how the admins read it.

## Requirements

### Requirement: People can send feedback
A signed-in job seeker SHALL be able to send a problem, an idea or anything else in up to 2,000 characters from Send Feedback in the profile menu or on Help. The form SHALL open in a popup over the page the person is on, and SHALL say that admins see their name and email. One account SHALL send at most 10 a day. Deleting an account SHALL delete its feedback.

#### Scenario: The form opens over the page
- **WHEN** a person presses Send Feedback in the profile menu or on Help
- **THEN** the form opens in a popup and the page behind it stays

#### Scenario: The popup is closed before sending
- **WHEN** a person closes the popup with Escape or its Close button and opens it again on the same page
- **THEN** what they typed is still there

#### Scenario: Feedback is sent
- **WHEN** a person writes feedback and presses Send Feedback
- **THEN** the popup thanks them, offers Close, and the admins can read it

#### Scenario: Nothing written
- **WHEN** a person presses Send Feedback with an empty box
- **THEN** the popup asks them to write something and sends nothing

#### Scenario: Too much in one day
- **WHEN** an account sends an eleventh in one day
- **THEN** it is refused with a sentence saying to try again tomorrow

#### Scenario: An old link
- **WHEN** a signed-in person opens the old address, `/feedback`
- **THEN** Help opens with the popup over it

### Requirement: Admins read feedback
The Admin page SHALL have a Feedback tab that lists new feedback with its kind, text, sender and date, newest first. An admin SHALL be able to mark one done and move it back. Only admins SHALL read it.

#### Scenario: An admin marks one done
- **WHEN** an admin presses Mark Done
- **THEN** it leaves New and shows under Done

#### Scenario: Someone who is not an admin
- **WHEN** any other user asks the API for the feedback
- **THEN** the API refuses
