## ADDED Requirements

### Requirement: A job's link out is a web address

The web app SHALL make a job's apply address, and a named fact's source, a clickable link only when it is an http or https address with no user name or password in it. Any other value SHALL show without a link.

#### Scenario: A posting whose address is not a web address

- **WHEN** a job's apply address is `javascript:alert(1)` or `data:text/html,hi`
- **THEN** its Apply Now, the job page's posting links and Tailor's Open Application button lead nowhere, and nothing runs when they are pressed
