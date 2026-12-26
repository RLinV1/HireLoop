## ADDED Requirements

### Requirement: Long messages fold on the Admin page
The Waitlist and Feedback tabs SHALL show each message on one line. A message that does not fit SHALL offer Show Full Message, which opens all of it in place, and Show Less, which folds it again.

#### Scenario: A long message
- **WHEN** an admin presses Show Full Message
- **THEN** the whole message shows with its line breaks, and the button says Show Less

#### Scenario: A short message
- **WHEN** a message fits on its line
- **THEN** it has no button
