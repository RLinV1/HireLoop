## ADDED Requirements

### Requirement: Auto Apply passes Oracle's email step
In Auto Apply's own tabs, with the applicant's permission and Submit for me on, the extension SHALL press Next once on Oracle's email step after its email and terms are filled, and SHALL fill the page that follows. It SHALL NOT press Next on Oracle's later steps, or for a form the person filled with Fill. A CAPTCHA, a password or code box, an unticked required box or the person typing SHALL stop the press.

#### Scenario: The email step is filled
- **WHEN** Auto Apply fills a queued Oracle job's email and ticks its terms
- **THEN** Next is pressed once and the form after it is filled

#### Scenario: Oracle emails a code
- **WHEN** the page after the press asks for the emailed code
- **THEN** the job shows Needs you, and the form is filled once the code is accepted

#### Scenario: The same step stays
- **WHEN** the email step still shows 20 seconds after the press
- **THEN** the job shows Needs you and Next is not pressed again

#### Scenario: The person fills the page
- **WHEN** the person presses Fill on Oracle's email step
- **THEN** Next is left to them

### Requirement: HireLoop's own ticks are not the person typing
The extension SHALL treat a box as the person's only when the person changed it. A box HireLoop ticked SHALL NOT stop Auto Apply's press.

#### Scenario: A form with a terms box
- **WHEN** Auto Apply fills a one-page form and ticks its required terms box
- **THEN** Submit is pressed once

#### Scenario: The person ticks a box
- **WHEN** the person ticks a box while Auto Apply works on that page
- **THEN** nothing is pressed for the next 5 seconds
