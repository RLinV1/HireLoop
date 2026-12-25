## ADDED Requirements

### Requirement: An unpacked install restarts when its files changed

An install that does not come from the Chrome Web Store SHALL detect that its
files on disk differ from those it started with, and SHALL NOT inject content
scripts until it has restarted.

#### Scenario: Fill after an update

- **WHEN** the files changed on disk and the person presses Fill
- **THEN** nothing is injected
- **AND** the panel says HireLoop was updated and offers Restart HireLoop

#### Scenario: Auto Apply tab after an update

- **WHEN** a queue tab loads while the files differ
- **THEN** the tab shows the same reason and stays in the queue

#### Scenario: Nothing would be lost

- **WHEN** a page finishes loading, the files differ, and no queue tab, pending
  submit, fill, draft or HireLoop panel is open
- **THEN** the extension restarts itself once

#### Scenario: Restart asked by a page

- **WHEN** a web page or content script asks for the restart
- **THEN** it is refused
