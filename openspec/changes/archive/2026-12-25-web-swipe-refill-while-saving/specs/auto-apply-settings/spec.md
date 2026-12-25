## ADDED Requirements

### Requirement: The Swipe deck ends only when nothing is saving
The website's Swipe deck SHALL say every match has been seen only when a refill finds nothing new and no swipe was saving during it. A refill that finds nothing new while swipes were saving SHALL read again once they land. A refill that fails SHALL say the matches aren't loading and offer Try Again.

#### Scenario: Quick swipes on a slow connection
- **WHEN** the deck refills while its last swipes are still saving and the server answers only cards already shown
- **THEN** the deck shows Finding Matches and reads again once the swipes land

#### Scenario: Every match seen
- **WHEN** a refill finds nothing new and no swipe is saving
- **THEN** the deck says You've Seen Every Match

#### Scenario: The refill fails
- **WHEN** a refill can't reach the server
- **THEN** the deck says Your Matches Aren't Loading, with Try Again
