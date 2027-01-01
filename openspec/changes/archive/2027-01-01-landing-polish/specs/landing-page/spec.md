## MODIFIED Requirements

### Requirement: The four features share one row of panels
The landing page SHALL show Job Matching, Resume Builder, Auto Apply and Application Tracker as panels, one open at a time, each with a line, a picture and a link to its page. The panels SHALL open in turn by themselves, hold for about three seconds after a visitor opens one, and stand still while they have keyboard focus, are off screen, or the visitor asks for reduced motion. A panel's picture SHALL play its step once each time the panel opens, finished within about two seconds.

#### Scenario: A visitor opens a panel
- **WHEN** a visitor presses "Auto Apply"
- **THEN** that panel opens, the others close, and the next one opens a few seconds later

#### Scenario: A panel plays its step
- **WHEN** the Auto Apply panel opens
- **THEN** the form's fields fill in one after another, then stay filled

#### Scenario: A visitor asks for reduced motion
- **WHEN** a visitor who asks for reduced motion opens a panel
- **THEN** its picture shows the finished step at once
