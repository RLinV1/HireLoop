## ADDED Requirements

### Requirement: Unfinished connector registrations never lock students out
HireLoop SHALL keep accepting new Claude and ChatGPT connections when its
client list is full of clients that signed no one in. At the cap it SHALL drop
clients registered more than ten minutes ago that hold no live token and no
open sign-in, and SHALL keep every client a student connected.

#### Scenario: The list fills with registrations nobody finished
- **WHEN** the client list is full and the oldest clients never signed anyone in
- **THEN** a new registration succeeds and those clients are removed

#### Scenario: A student's connection survives
- **WHEN** the list is full and one client holds a student's live token
- **THEN** that client stays and the student's Claude keeps working
