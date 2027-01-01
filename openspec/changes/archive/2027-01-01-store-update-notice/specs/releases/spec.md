## MODIFIED Requirements

### Requirement: The side panel says when a newer extension is out
Each time it opens, the side panel of an extension not installed from the Chrome Web Store SHALL ask the user's own HireLoop website for the newest released version and, when it is newer than the running one, SHALL name both versions and offer Get the Update. The extension SHALL NOT contact GitHub or download anything itself.

#### Scenario: A newer version is out
- **WHEN** the panel opens on 0.19.0 and the website names 0.20.0
- **THEN** it says HireLoop 0.20.0 is out and that the user has 0.19.0, and Get the Update opens the website's Set Up the Extension page

#### Scenario: Nothing to say
- **WHEN** the version is the same or older, or the website does not answer
- **THEN** the panel shows no notice and no error

#### Scenario: The files are already updated
- **WHEN** the panel offers Restart HireLoop because the files on the computer changed
- **THEN** the notice stays hidden

#### Scenario: Installed from the Chrome Web Store
- **WHEN** Chrome updates the extension itself
- **THEN** the panel does not ask the website

## ADDED Requirements

### Requirement: The side panel tells a Chrome Web Store install about updates
When Chrome has downloaded an update and is holding it back, the side panel SHALL name both versions and offer Update Now, which restarts the extension on the new version. After an update, the panel SHALL say once which version now runs. The extension SHALL make no request of its own for this.

#### Scenario: An update is waiting
- **WHEN** Chrome holds back an update to 0.21.0 and the panel is open or opens
- **THEN** it says HireLoop 0.21.0 is ready, and Update Now restarts HireLoop

#### Scenario: Just updated
- **WHEN** the panel first opens after the version changed
- **THEN** it says HireLoop was updated to that version, and does not say it again

#### Scenario: Reloaded on the same version
- **WHEN** the extension is reloaded and its version did not change
- **THEN** the panel says nothing
