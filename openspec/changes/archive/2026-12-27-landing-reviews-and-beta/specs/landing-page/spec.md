## REMOVED Requirements

### Requirement: Reviews are real and easy to browse
**Reason**: The row has no buttons and no longer moves one review at a time.
**Migration**: Replaced by "Reviews are real and glide by themselves".

## ADDED Requirements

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
