# landing-page Specification

## Purpose
What a visitor sees on the public home page at `/`: how HireLoop works, shown on a loop, real reviews, and only claims the product keeps.

## Requirements

### Requirement: The hero shows how HireLoop works
The landing page's hero SHALL show one application going through Match, Tailor, Fill and Track, with an icon and an example for each step. It SHALL hold still while it is pointed at, focused or off screen, and when the visitor asks for reduced motion.

#### Scenario: A visitor presses a step
- **WHEN** a visitor presses "Fill" on the loop
- **THEN** the loop moves to Fill and shows a form being filled

#### Scenario: Reduced motion
- **WHEN** a visitor who asks for reduced motion opens the page
- **THEN** the loop stays on its first step until the visitor presses another

### Requirement: Reviews are real and easy to browse
The landing page SHALL show only reviews from real people who agreed to be quoted, with a first name and a role. A visitor SHALL be able to move through them by swipe, drag, buttons or keyboard, and the row SHALL NOT move by itself.

#### Scenario: Next review
- **WHEN** a visitor presses "Next Review"
- **THEN** the row moves on by one review

### Requirement: The page claims only what HireLoop does
The landing page SHALL NOT say that only a person can submit an application while Submit for Me can submit one.

#### Scenario: The extension section
- **WHEN** a visitor reads the extension section
- **THEN** it says to check the form and then submit
