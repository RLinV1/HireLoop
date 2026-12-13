## ADDED Requirements

### Requirement: Forget server removes every permission it granted
Forget server SHALL sign out, clear the saved server and web app addresses,
and remove the host permissions for the server, the web app and Auto Apply's
`https://*/*`.

#### Scenario: Forgetting a server after allowing Auto Apply
- **WHEN** the applicant allowed Auto Apply and presses Forget server
- **THEN** the extension no longer holds `https://*/*` or the server's and web app's host permissions

### Requirement: Page scripts cannot reach the extension's saved settings
The service worker SHALL restrict `chrome.storage.local` to the extension's
own pages and worker, and no script injected into a page SHALL read or write
extension storage.

#### Scenario: A job page's content script reads storage
- **WHEN** a content script on a job page reads or writes `apiUrl`
- **THEN** the call is refused and the saved server address is unchanged
