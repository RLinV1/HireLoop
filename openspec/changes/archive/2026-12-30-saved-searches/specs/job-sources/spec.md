## ADDED Requirements

### Requirement: Filters can be saved under a name
The Jobs page SHALL let a signed-in applicant save the filters in use under a name of up to 60 characters, switch to a saved search from the filter row, and delete one with Undo. Saving under a name already used SHALL replace that search. An applicant SHALL keep at most 30 and SHALL see only their own. A saved value the page no longer offers SHALL be left out.

#### Scenario: Save and switch
- **WHEN** the applicant saves New York and Software Engineer as "NYC SWE", clears the filters and picks "NYC SWE"
- **THEN** the list is filtered by New York and Software Engineer again

#### Scenario: Deleted by mistake
- **WHEN** the applicant deletes a saved search and presses Undo
- **THEN** the search is back in the list
