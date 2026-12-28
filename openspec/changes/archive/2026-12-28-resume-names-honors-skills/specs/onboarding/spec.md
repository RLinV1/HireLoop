## ADDED Requirements

### Requirement: Names, honors and skills are read as the resume writes them
The resume reader SHALL start a new job at a company name with a lowercase first letter and a capital second one when a place follows it after a gap. It SHALL save "Dean's List" between bars on a school's line as the school's honors. It SHALL keep a certification's own code in its name when the name opens with a known issuer.

#### Scenario: A company that starts lowercase
- **WHEN** the line "iBright Consulting  Brooklyn, NY" follows the last bullet of another job
- **THEN** iBright Consulting is its own job, and the bullet above does not hold its name

#### Scenario: Dean's List on the degree line
- **WHEN** a school's line reads "B.S. in Economics | GPA: 3.45 | Dean's List 4x | May 2027"
- **THEN** the school's honors are "Dean's List 4x"

#### Scenario: A certification with its code
- **WHEN** a certification reads "GIAC Security Essentials, GSEC"
- **THEN** its name keeps "GSEC" and its issuer is GIAC

#### Scenario: A full stop typed for a comma
- **WHEN** a skills list holds "MongoDB. Visual Studio"
- **THEN** MongoDB and Visual Studio are two skills
