## ADDED Requirements

### Requirement: Fill uses the answers saved in HireLoop now
When the applicant presses Fill, the extension SHALL read their saved answers from HireLoop before it fills. When a site's text differs from the saved answer only in capitals, the extension SHALL put in the saved spelling and mark it to check, except in email and link boxes, text the applicant typed, and with Replace What the Site Filled In off.

#### Scenario: A city saved a moment ago
- **WHEN** the applicant saves a new city on My Profile and presses Fill
- **THEN** the new city is filled

#### Scenario: The site holds the city in capitals
- **WHEN** a site already filled BROOKLYN and the saved city is Brooklyn
- **THEN** the box holds Brooklyn, marked to check

### Requirement: A Workday search ends when Workday picks the answer
When Workday picks an option itself after a search, the extension SHALL go on to the next question at once.

#### Scenario: One match
- **WHEN** a search in a Workday list makes Workday pick the match and close the list
- **THEN** the question is filled and the extension does not wait for another list
