## ADDED Requirements

### Requirement: An empty Swipe deck looks again
When the website's Swipe deck has no card left, it SHALL look for new matches each time its tab comes back to the front, also after a look that failed. When it says every match has been seen, it SHALL offer Check Again.

#### Scenario: Back to the tab
- **WHEN** the deck says You've Seen Every Match, a new match is posted and the applicant comes back to the tab
- **THEN** the new match shows with no reload

#### Scenario: Check Again
- **WHEN** the applicant presses Check Again
- **THEN** the deck looks for new matches at once
