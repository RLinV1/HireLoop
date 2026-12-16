## ADDED Requirements

### Requirement: A job a student added shows a logo for that student's company
When two or more students add the same link by hand and type different
companies, HireLoop SHALL NOT show one student the logo or company website
that came from another student's company. It SHALL show the logo of the
company that student typed when the job's own link gives one, and no logo
otherwise.

#### Scenario: A second student types another company for the same link
- **WHEN** one student adds a job link as one company, and a second student adds the same link as another company
- **THEN** the second student's tracker, Cover Letters page and cover letters show the logo from the job link's own site, or none, never the first student's company logo

#### Scenario: Both students type the same company
- **WHEN** two students add the same link with the same company
- **THEN** both see the logo the first add found
