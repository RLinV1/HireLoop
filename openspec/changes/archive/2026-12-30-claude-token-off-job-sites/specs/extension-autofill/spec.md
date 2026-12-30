## ADDED Requirements

### Requirement: The Claude token never reaches a panel on a website
The panel on top of a page SHALL NOT show, make, copy or revoke the personal Claude token, and the extension SHALL refuse those requests from a frame. The panel SHALL say to use Chrome's side panel or HireLoop's website instead.

#### Scenario: Settings on top of a job site
- **WHEN** the person opens Settings in the panel on top of a page
- **THEN** Connect Your AI has no Copy Prompt button and says where to get the prompt

#### Scenario: The side panel
- **WHEN** the person opens Settings in Chrome's side panel
- **THEN** Copy Prompt works as before
