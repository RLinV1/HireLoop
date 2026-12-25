## MODIFIED Requirements

### Requirement: The profile saves a phone country code and a work location
My Profile's Contact & Links SHALL offer an optional Phone Country, a searchable list of countries with their calling codes, saved as the country with its code ("Canada (+1)") or as a code alone ("+44") when only a code is typed, and an optional Work Location, free text up to 100 characters. Text that is neither SHALL be refused. The extension's profile read SHALL return both.

#### Scenario: A country that shares its code
- **WHEN** the user picks Canada as the Phone Country
- **THEN** "Canada (+1)" is saved and shown

#### Scenario: A code typed without a plus
- **WHEN** the user saves "44" as the Phone Country
- **THEN** "+44" is saved and shown

#### Scenario: Not a calling code
- **WHEN** the user saves "Atlantis" as the Phone Country
- **THEN** nothing is saved and the field says "Pick a country, or enter a code such as +44."

#### Scenario: The extension reads the profile
- **WHEN** the extension reads a profile with "+44" and "London" saved
- **THEN** the profile it gets has phone_country "+44" and work_location "London"

#### Scenario: The resume's phone has its own code
- **WHEN** the resume a form gets has "+1 212 555 0199" in its header and the profile saved "+44"
- **THEN** the extension gets that phone and no saved phone country
