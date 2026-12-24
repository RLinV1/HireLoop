## ADDED Requirements

### Requirement: A website's icon is shown at its largest size
The API SHALL keep the largest icon it finds among a website's first few, measured in pixels, and SHALL serve only the largest size inside an ICO file. An icon under 40 pixels, or a tiny one blown up to a larger size, SHALL count as none, so the company's initials show.

#### Scenario: An ICO of several sizes
- **WHEN** a website's `favicon.ico` holds 16 and 256 pixel images
- **THEN** the job card draws the 256 pixel one

#### Scenario: Only a tiny icon
- **WHEN** the largest icon a website offers is 16 pixels wide
- **THEN** the card shows the company's initials

#### Scenario: A tiny icon blown up
- **WHEN** a website's 256 pixel icon is a 16 pixel one with every pixel enlarged
- **THEN** another icon of the site is used, or the company's initials
