## ADDED Requirements

### Requirement: Address forms use the saved city and county
The extension SHALL fill City with the saved home city, else the city of the profile's location, and County with the saved county. For a New York City borough with no saved county it SHALL use the borough's own county.

#### Scenario: Living in a borough
- **WHEN** the location is "New York, NY" and the saved City is "Brooklyn"
- **THEN** City gets "Brooklyn", County gets "Kings" and a Location question still gets "New York, NY"

#### Scenario: No city saved
- **WHEN** the location is "New York, NY" and City is empty
- **THEN** City gets "New York"

### Requirement: A phone box with another country's code gets the full number
When a phone box starts with a country code other than the saved phone's, the extension SHALL write the number with its own code.

#### Scenario: A Dutch form
- **WHEN** the box starts with "+31" and the saved phone is "631-555-0100" with code "+1"
- **THEN** the box gets "+1 631-555-0100"

### Requirement: A link carries https
The extension SHALL write a saved link with `https://`. When a site marks the applicant's own link as wrong because that is missing, it SHALL add it and mark the box to check. It SHALL NOT change any other text in the box.

#### Scenario: A portfolio link Oracle refuses
- **WHEN** Oracle's Link 2 holds the saved portfolio link without `https://` and is marked wrong
- **THEN** the box gets the link with `https://`

### Requirement: Answers a site hides from screen readers are read
The extension SHALL read the words of a choice whose label text is marked `aria-hidden`, as Oracle's are.

#### Scenario: Oracle's disability question
- **WHEN** the saved answer is no and the choices are Oracle's three
- **THEN** "No, I do not have a disability and have not had one in the past" is picked

### Requirement: Full Name on a disability form is filled to check
The extension SHALL write the applicant's name in a box labelled "Full Name" on a disability self-identification form and mark it to check, as the name signs the form. It SHALL leave a box that asks for a signature to the applicant.

#### Scenario: Full Name beside the disability question
- **WHEN** the form asks for "Full Name"
- **THEN** the saved full name is written and marked to check
