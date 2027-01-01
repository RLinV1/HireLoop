## ADDED Requirements

### Requirement: The hero has a moving background
The home page's first section SHALL stand on a light grey ground. On a window wide enough to hold them, example job postings SHALL float slowly at different depths on both sides of the loop, behind the page's words and controls. None SHALL pass under the headline. They SHALL be hidden from screen readers.

#### Scenario: A wide window
- **WHEN** a visitor opens the home page in Chrome, 1280px wide or more, with motion allowed
- **THEN** the job postings drift on both sides of the loop and lean with the mouse

#### Scenario: A phone
- **WHEN** the visitor opens it on a phone
- **THEN** the grey ground shows without the job postings, and their logos are not loaded

#### Scenario: No 3D
- **WHEN** the visitor asks for reduced motion, or the browser is Safari's engine
- **THEN** the job postings stand still in the same places
