## ADDED Requirements

### Requirement: The iOS deck refills after swipes that were on their way
The deck SHALL say the applicant has seen every match only when the server had nothing new to deal and no swipe was on its way during that read. A new deck SHALL wait for the swipes on their way.

#### Scenario: Swipes faster than the server answers
- **WHEN** the applicant swipes every card on the deck before the server has taken the first swipe
- **THEN** the deck refills once the swipes land and does not say every match was seen

#### Scenario: A new filter during a swipe
- **WHEN** the applicant changes Date Posted while a swipe is on its way
- **THEN** the new deck is dealt after that swipe lands and leaves its job out
