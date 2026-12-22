## ADDED Requirements

### Requirement: A Jobvite title holds no page markup

The scraper SHALL store a Jobvite posting's title and location as text, without
the HTML around them.

#### Scenario: A list-style board

- **WHEN** a Jobvite board's job link holds separate title and location blocks
- **THEN** the title is the title block's text and the location is the location block's
