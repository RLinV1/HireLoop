## MODIFIED Requirements

### Requirement: Filled means the box still holds the answer
After a fill, the extension SHALL read again each text box, search list and list button it
filled. It SHALL pick a list answer the page dropped once more. A box that is
still empty SHALL be listed as needing the person, never as filled.

#### Scenario: The page drops a location once
- **WHEN** a page empties its Location search box after HireLoop picked an option
- **THEN** HireLoop picks the option again, and the review lists it as filled once the box holds it

#### Scenario: The page keeps dropping it
- **WHEN** the box is empty again after the second pick
- **THEN** the review lists Location as needing the person, and Auto Apply does not submit the form

#### Scenario: The pick is shown beside the box
- **WHEN** a page empties the search box and shows the picked option next to it
- **THEN** the field counts as filled

#### Scenario: The person stopped the fill or changed the box
- **WHEN** the box is empty and the person pressed Cancel or typed in it
- **THEN** nothing is picked again, and the review lists it as needing the person

#### Scenario: A Workday list still says Select One
- **WHEN** HireLoop picks Yes for "Are you at least 18 years old?" and the list button still says "Select One"
- **THEN** HireLoop picks Yes again, and if the button still says "Select One" the review lists the question as needing the person and the list is closed
