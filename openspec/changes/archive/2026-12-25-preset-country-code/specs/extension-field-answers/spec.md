## ADDED Requirements

### Requirement: A country code box the page already set counts as holding the code
When a country code box on the phone box's form already shows the code the saved phone is written with, or the saved phone country's name with no code, the extension SHALL leave that box as it is and type the phone without the code. When it shows any other code, the phone SHALL keep its own.

#### Scenario: The page picked the same code
- **WHEN** the saved phone is "+44 20 7946 0958" and the page starts its code list at "United Kingdom (+44)"
- **THEN** the phone box gets "20 7946 0958"

#### Scenario: The page picked another code
- **WHEN** the saved phone is "+44 20 7946 0958" and the page starts its code list at "United States (+1)"
- **THEN** the phone box gets "+44 20 7946 0958"
