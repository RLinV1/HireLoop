## ADDED Requirements

### Requirement: A website tab reloads and changes its address
The Documents and Profile tabs SHALL reload their page when the applicant pulls it down from its top and lets go, and SHALL say when to let go. They SHALL NOT reload when anything under the finger is scrolled down, is a dialog or a field, or drags by itself. When a page does not open, the tab SHALL say why and offer Try again and Change address.

#### Scenario: A pull from the top
- **WHEN** the applicant pulls a page down from its top and lets go
- **THEN** the page loads again at the same address

#### Scenario: Scrolling back up
- **WHEN** the applicant scrolls back up a long page
- **THEN** the page does not reload

#### Scenario: The website is off
- **WHEN** the website does not answer
- **THEN** the tab says why, with Try again and Change address
