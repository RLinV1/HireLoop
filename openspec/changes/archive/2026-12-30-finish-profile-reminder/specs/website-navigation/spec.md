## MODIFIED Requirements

### Requirement: Home shows the profile

Home SHALL show the applicant's photo, name, email, phone, location and a link, with an Edit button that opens the profile. A missing one SHALL show as a link to add it. While a phone, a location, a link, work authorization or visa sponsorship is missing, the card SHALL say Unfinished with how many are left.

#### Scenario: Editing from Home

- **WHEN** the user presses Edit on Home's profile card
- **THEN** the Profile page opens

#### Scenario: The profile can't be read

- **WHEN** the profile fails to load
- **THEN** the card says so and the rest of Home still shows

#### Scenario: Two answers are missing

- **WHEN** the profile has contact details but no work authorization or visa sponsorship answer
- **THEN** the card says Unfinished, 2 things to add, with a link to add them

## ADDED Requirements

### Requirement: Home reminds the user to finish their profile

While a phone, a location, a link, work authorization or visa sponsorship is missing, Home SHALL show a one-line reminder at its top that says the profile is unfinished, with Finish, Remind Me Later and Never Show. Remind Me Later SHALL hide it for 3 days. Never Show SHALL hide it for as long as the browser allows. Voluntary questions SHALL NOT count. An answer that could not be read SHALL NOT be called missing.

#### Scenario: A new account

- **WHEN** a user who has just signed up opens Home with no phone number saved
- **THEN** the reminder shows, and Finish opens the profile

#### Scenario: Never again

- **WHEN** the user presses Never Show, signs out and signs in on the same browser
- **THEN** the reminder stays hidden, and the profile card still says Unfinished
