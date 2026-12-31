## ADDED Requirements

### Requirement: Swipe shows its shape while matches load
The Swipe page SHALL show a placeholder in its card's shape until the matches arrive, and SHALL say to a screen reader that matches are loading.

#### Scenario: Slow match scoring
- **WHEN** a student opens Swipe and the matches are still being scored
- **THEN** the page shows the placeholder at once, and the first match replaces it
