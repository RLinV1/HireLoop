## ADDED Requirements

### Requirement: A hiring system's form that loads late is filled

After a fill on a page, the extension SHALL watch that page for 60 seconds and fill an iframe of a hiring system that loads in that time, and one already there. It SHALL notice and fill only frames on a hiring system's host.

#### Scenario: A careers page loads its form late

- **WHEN** a company's careers page adds a Greenhouse application iframe ten seconds after the page opened
- **THEN** the extension fills that frame

#### Scenario: Another site's frame

- **WHEN** an iframe from an ad host loads on the page
- **THEN** the extension does not fill it

#### Scenario: A frame already filled

- **WHEN** a hiring system's frame already has the extension's scripts running
- **THEN** the extension does not start them a second time

### Requirement: A hiring system's frame waits for its fields to settle

A frame on a hiring system's host SHALL wait for its page and its fields to settle before it scans, as the top page does.

#### Scenario: A form still drawing

- **WHEN** a hiring system's frame has just loaded and its fields are still being drawn
- **THEN** the frame scans after they settle
