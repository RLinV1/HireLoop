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

### Requirement: The page claims only what HireLoop does
The landing page SHALL NOT say that only a person can submit an application while Submit for Me can submit one. Where it says HireLoop submits, it SHALL say that this is for queued jobs, and the Extension page SHALL say that it can be turned off.

#### Scenario: The extension section
- **WHEN** a visitor reads the extension section
- **THEN** it says Auto Apply submits the queued applications it can finish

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

### Requirement: The top bar leads to the apps and the extension
The public pages' top bar, phone menu and footer SHALL link to a Download page and to an Extension page. The Download page SHALL offer the Windows, Mac and Linux apps and SHALL say how to install the Android and iPhone apps, and that they are not in a store while that is true.

#### Scenario: A visitor wants the app
- **WHEN** a visitor presses "Download" in the top bar
- **THEN** the page shows Windows, Mac, Linux, Android and iPhone

#### Scenario: A visitor wants the extension
- **WHEN** a visitor presses "Extension" in the top bar
- **THEN** the page shows the extension filling a form and says when it submits

### Requirement: Reviews are real and glide by themselves
The landing page SHALL show only reviews from real people who agreed to be quoted, with a first name and a role. The row SHALL glide by itself without stopping, SHALL loop without a jump, and SHALL have no left or right buttons. It SHALL pause while it is pointed at, tapped or has keyboard focus. When the visitor asks for reduced motion it SHALL stand still and SHALL scroll by hand. A picture of a person SHALL be shown only if it is that reviewer's own.

#### Scenario: Nobody touches the row
- **WHEN** the reviews are on screen and nobody points at them
- **THEN** the row glides on without stopping, and the first review follows the last

#### Scenario: Reading a review
- **WHEN** a visitor points at the row
- **THEN** it pauses, and goes on when they leave

#### Scenario: Reviews with reduced motion
- **WHEN** a visitor who asks for reduced motion opens the page
- **THEN** the row stands still, shows each review once and scrolls by hand

### Requirement: The self-hosting section offers the hosted beta
On an invite-only HireLoop the self-hosting section SHALL say that HireLoop can also be tried on the website, that this is a limited beta, and SHALL offer Join the Waitlist. Where anyone may sign up, it SHALL say nothing about a beta.

#### Scenario: The live site
- **WHEN** a visitor reads the self-hosting section of an invite-only HireLoop
- **THEN** it says the website is in limited beta and shows Join the Waitlist

#### Scenario: Someone's own copy
- **WHEN** a visitor reads it on a HireLoop open to everyone
- **THEN** it shows only how to run HireLoop

### Requirement: The home page lists the hiring systems tested
The landing page SHALL name, in a compact row directly above the reviews, the hiring systems the extension was tested on with real job postings, and apart from them the ones still being tested. A system SHALL move to the first list only after a real posting's form was filled.

#### Scenario: A visitor looks for a system
- **WHEN** a visitor reads the section above the reviews
- **THEN** Workday is listed as tested and Rippling as still being tested

### Requirement: Headings keep their words apart
The landing page's headings SHALL show a clear gap between words, and SHALL
fit the screen without sideways scrolling from 360px wide up.

#### Scenario: A small phone
- **WHEN** a visitor opens the home page on a screen 360px wide
- **THEN** the hero's heading wraps inside the screen and the page does not scroll sideways

#### Scenario: A laptop
- **WHEN** a visitor opens the home page on a screen 1024px wide
- **THEN** the hero's heading fits on one line inside the page's column

### Requirement: The 3D figures never slow or break the page
The landing page SHALL draw the hero's ring, the self-hosting server and the closing rings in 3D only after the page has loaded, and only while each is on screen in a visible tab. On a device that draws them too slowly, in Safari's engine, without WebGL, or when the visitor asks for reduced motion, it SHALL show the flat pictures instead, with the same words and controls.

#### Scenario: A figure off screen
- **WHEN** a visitor scrolls the hero's ring off the screen
- **THEN** the ring stops drawing until it is back on screen

#### Scenario: An iPhone or iPad
- **WHEN** a visitor opens the page on an iPhone or iPad, or in Safari on a Mac
- **THEN** no 3D code loads, the flat ring shows, and pressing a step still works

#### Scenario: No 3D support
- **WHEN** a visitor's browser has no WebGL
- **THEN** the page shows the flat ring, and pressing a step still works

#### Scenario: Asking for reduced motion
- **WHEN** a visitor who asks for reduced motion opens the page
- **THEN** no 3D code loads and the flat pictures show

#### Scenario: A phone saving power
- **WHEN** a phone limits pages to 30 frames a second
- **THEN** the 3D figures stay

### Requirement: The hero has a moving background
The home page's first section SHALL stand on a light grey ground. On a window wide enough to hold them, example job postings SHALL float slowly at different depths on both sides of the loop, behind the page's words and controls. None SHALL pass under the headline. They SHALL be hidden from screen readers.

#### Scenario: A wide window
- **WHEN** a visitor opens the home page in Chrome, 1280px wide or more, with motion allowed
- **THEN** the job postings drift on both sides of the loop and lean with the mouse

#### Scenario: A phone
- **WHEN** the visitor opens it on a phone
- **THEN** the grey ground shows without the job postings, and their logos are not loaded

#### Scenario: No 3D
- **WHEN** the visitor asks for reduced motion, or the browser is Safari's engine
- **THEN** the job postings stand still in the same places
