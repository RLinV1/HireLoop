## ADDED Requirements

### Requirement: A school's major and coursework are read in full
The resume reader SHALL read a major past a wide gap beside "&", "and", "of" or "in". It SHALL read labelled coursework that follows a GPA on the same line.

#### Scenario: A gap inside the major
- **WHEN** a resume's text reads "Concentration in  Media &  Digital Culture Studies  May 2027" with two-space gaps
- **THEN** the major includes "Media & Digital Culture Studies" and not the date

#### Scenario: Coursework beside the GPA
- **WHEN** a school's line reads "GPA: 3.45/4.00 | Relevant Coursework: Film History, Media Law"
- **THEN** the reading shows the GPA and the two courses
