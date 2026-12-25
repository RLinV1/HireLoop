## ADDED Requirements

### Requirement: The Android app looks again when it comes back to the front

When the Android app comes back to the front, an empty deck with no load or swipe on its way SHALL load matches again, and the Auto Apply tab, when it is showing, SHALL read its statistics and switches again. Cards still on the deck SHALL stay as they are.

#### Scenario: Back after seeing every match

- **WHEN** the applicant saw every match, leaves the app, and opens it again later
- **THEN** the deck asks the server for matches without a press of Check again

#### Scenario: Back with cards on the deck

- **WHEN** the applicant leaves the app with cards on the deck and opens it again
- **THEN** the same cards are shown and no new deck is dealt

### Requirement: The Android empty deck says why its load failed

When a load of matches fails, the Android empty deck SHALL show the reason until a load works, after the snackbar that said it has gone.

#### Scenario: No signal

- **WHEN** the deck can't reach the server and the snackbar goes
- **THEN** the empty deck says "Couldn't load your matches." with the reason, and Check again

### Requirement: The Android deck refills after swipes that were on their way

A refill that read the server while a swipe was still on its way SHALL NOT mark the deck as having seen every match; the deck SHALL refill again when the swipe lands. A refill asked for while another filled the deck SHALL NOT read the server.

#### Scenario: Swiping faster than the server answers

- **WHEN** the applicant swipes every card before the server has taken the swipes, and the server lists only those jobs until it does
- **THEN** the deck shows a spinner, not "You've seen every match for now.", and deals the next matches once the swipes land
