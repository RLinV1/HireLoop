## ADDED Requirements

### Requirement: A quick flick swipes the card
A quick flick of at least 32 points SHALL swipe the top card before the drag passes the threshold, by the website's rule. A quick pull back SHALL keep the card.

#### Scenario: A short, quick flick
- **WHEN** the user flicks a card quickly to the right and lets go
- **THEN** the job joins the queue

### Requirement: The card states experience and visa
The card SHALL show the years of experience, level and visa support the posting states, in the website's words, and SHALL leave out what it does not state.

#### Scenario: A posting that sponsors visas
- **WHEN** a posting asks for 3 years and sponsors visas
- **THEN** the card reads "3+ yrs exp" and "Sponsors Visas"
