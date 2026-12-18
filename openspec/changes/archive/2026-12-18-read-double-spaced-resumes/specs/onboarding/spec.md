## ADDED Requirements

### Requirement: A resume with two spaces between words is read whole
When more than half of the gaps between a resume's words are two spaces or more, the resume reader SHALL treat a two-space gap as one space, and SHALL still treat a wider gap as a column break.

#### Scenario: A major in a double-spaced PDF
- **WHEN** a PDF's text reads "Honors  B.S.  in  Computer  Science" with two spaces between all words
- **THEN** the degree is "B.S." and the major is "Computer Science"

#### Scenario: A date column in a double-spaced PDF
- **WHEN** the same PDF has three spaces between a job title and its dates
- **THEN** the dates are read as dates and are not part of the title
