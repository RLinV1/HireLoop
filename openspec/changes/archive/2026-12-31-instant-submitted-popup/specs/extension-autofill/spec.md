## MODIFIED Requirements

### Requirement: The page says the application was submitted
As soon as the page confirms a submit, the extension SHALL open an Application Submitted pop-up there, without waiting for the server or the page's loading. It SHALL name the job and say it is being saved. Once the server has recorded it, the same pop-up SHALL say so and link to the job in the Tracker when the server names its website. It SHALL follow the panel's Appearance setting.

#### Scenario: A slow server
- **WHEN** the page confirms a submit and the server has not answered yet
- **THEN** the pop-up is open and says the job is being saved to the Tracker

#### Scenario: An Auto Apply tab
- **WHEN** a queue tab's submit is recorded and the tab is about to close
- **THEN** the pop-up also says that the tab closes by itself

#### Scenario: A form outside the queue
- **WHEN** the applicant submits a form they filled in their own tab and it is recorded
- **THEN** the pop-up opens, and the tab stays open

#### Scenario: The person closes it
- **WHEN** the person presses Done or Esc
- **THEN** the pop-up goes, the page can be used, and it does not open again for that job

#### Scenario: The server is down
- **WHEN** the server can't be told about the submit
- **THEN** the pop-up says HireLoop couldn't save it to the Tracker, and has no link

## ADDED Requirements

### Requirement: The submitted pop-up survives a page change
The Application Submitted pop-up SHALL stay until the person closes it or the tab closes. When the tab moves to another page of the same site within a minute, it SHALL open there again unless the person closed it. It SHALL NOT open on another site.

#### Scenario: The site moves to another page
- **WHEN** Workday moves to Candidate Home while the pop-up is open
- **THEN** the pop-up opens there too

### Requirement: The confirmation is looked for every second after a submit
After the applicant's or Auto Apply's Submit press, the extension SHALL read the tab for a confirmation every second for 10 seconds, then at 15 and 25 seconds, until it finds one.

#### Scenario: The confirmation is drawn after the page loads
- **WHEN** a full-page submit loads a page that shows its confirmation two seconds later
- **THEN** the extension finds it within about a second
