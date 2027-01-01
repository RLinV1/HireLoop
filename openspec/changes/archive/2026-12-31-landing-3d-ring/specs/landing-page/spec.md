## ADDED Requirements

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
