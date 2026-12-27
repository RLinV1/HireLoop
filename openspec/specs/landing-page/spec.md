# landing-page Specification

## Purpose
What a visitor sees on the public home page at `/`: how HireLoop works, shown on a loop, real reviews, and only claims the product keeps.

## Requirements

### Requirement: The hero shows how HireLoop works
The landing page's hero SHALL show one application going through Find, Tailor, Fill, Answer and Track, with an icon, a line on what the step does and an example for each step, spaced evenly round the ring. It SHALL hold still while it is pointed at, focused or off screen, and when the visitor asks for reduced motion.

#### Scenario: A visitor presses a step
- **WHEN** a visitor presses "Fill" on the loop
- **THEN** the loop moves to Fill and shows a form being filled

#### Scenario: Reduced motion
- **WHEN** a visitor who asks for reduced motion opens the page
- **THEN** the loop stays on its first step until the visitor presses another

### Requirement: Reviews are real and easy to browse
The landing page SHALL show only reviews from real people who agreed to be quoted, with a first name and a role. The row SHALL keep a review centered and move on by itself, and SHALL stand still while it is pointed at, focused, dragged or off screen, and when the visitor asks for reduced motion. A visitor SHALL be able to move through the reviews by swipe, drag, buttons or keyboard. A picture of a person SHALL be shown only if it is that reviewer's own.

#### Scenario: Next review
- **WHEN** a visitor presses "Next Review"
- **THEN** the row moves on by one review

#### Scenario: Nobody touches the row
- **WHEN** the reviews are on screen and nobody points at them
- **THEN** the row moves on by one review every few seconds

### Requirement: The page claims only what HireLoop does
The landing page SHALL NOT say that only a person can submit an application while Submit for Me can submit one. Where it says HireLoop submits, it SHALL say that this is for queued jobs, and the Extension page SHALL say that it can be turned off.

#### Scenario: The extension section
- **WHEN** a visitor reads the extension section
- **THEN** it says Auto Apply submits the queued applications it can finish

### Requirement: The four features share one row of panels
The landing page SHALL show Job Matching, Resume Builder, Auto Apply and Application Tracker as panels, one open at a time, each with a line, a picture and a link to its page. The panels SHALL open in turn by themselves, hold for about three seconds after a visitor opens one, and stand still while they have keyboard focus, are off screen, or the visitor asks for reduced motion.

#### Scenario: A visitor opens a panel
- **WHEN** a visitor presses "Auto Apply"
- **THEN** that panel opens, the others close, and the next one opens a few seconds later

### Requirement: The top bar leads to the apps and the extension
The public pages' top bar, phone menu and footer SHALL link to a Download page and to an Extension page. The Download page SHALL offer the Windows, Mac and Linux apps and SHALL say how to install the Android and iPhone apps, and that they are not in a store while that is true.

#### Scenario: A visitor wants the app
- **WHEN** a visitor presses "Download" in the top bar
- **THEN** the page shows Windows, Mac, Linux, Android and iPhone

#### Scenario: A visitor wants the extension
- **WHEN** a visitor presses "Extension" in the top bar
- **THEN** the page shows the extension filling a form and says when it submits
