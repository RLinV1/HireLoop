## ADDED Requirements

### Requirement: A drop-down drawn as a plain box is a list

The scan SHALL read an element with `role="combobox"` as a list to pick from when it is not an input, select or text box, is not editable and holds no input of its own, in the same way as a button with `aria-haspopup="listbox"`.

#### Scenario: A plain box with a label

- **WHEN** a page draws a Gender drop-down as a `div` with `role="combobox"` that shows "Select..."
- **THEN** the scan reports a list named Gender that is not yet filled

#### Scenario: A combobox that holds an input

- **WHEN** a `role="combobox"` box holds a text input labelled City
- **THEN** the scan reports a text field named City, not a list

### Requirement: Checkboxes in one named group are one question

The scan SHALL read a `fieldset` or `role="group"` that holds two or more checkboxes and no other control as one question named by the group, whatever name each box has. The question SHALL be required when any box or the group's label is.

#### Scenario: Boxes with different names

- **WHEN** a group "Employment Type Desired" holds two required checkboxes named 1 and 2
- **THEN** the scan reports one required question with the options Full-Time and Part-time

#### Scenario: A lone checkbox

- **WHEN** a single checkbox "I agree to the terms" is on the page, outside any group
- **THEN** the scan reports it as one checkbox, as before

### Requirement: A list named only Select or Search takes the question above it

When a list or box has no name but "Select", "Search" or "Choose", the scan SHALL name it by the question above it, and keep the old name only when no question is found.

#### Scenario: A list called Select

- **WHEN** a drawn list is labelled only "Select" and a question reads "I can start in June." above it
- **THEN** the scan names the list "I can start in June."

#### Scenario: A real search box

- **WHEN** a text box is labelled "Search jobs"
- **THEN** the scan keeps that name

### Requirement: Month, day and year boxes carry the question above them

When three boxes labelled month, day and year sit together, the scan SHALL record the question above them on each box.

#### Scenario: An earliest start date

- **WHEN** a page asks "What is your earliest start date?" above month, day and year boxes
- **THEN** each of the three boxes carries that question
