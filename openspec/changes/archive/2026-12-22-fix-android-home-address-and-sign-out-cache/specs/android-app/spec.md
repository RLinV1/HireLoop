## MODIFIED Requirements

### Requirement: The app talks only to the server its user typed

The app SHALL accept an `https://` address anywhere and an `http://` address only on a private network, SHALL check that the address answers as a HireLoop API before sending a password, and SHALL follow no redirect. An address typed with no scheme SHALL get `http://` on a private network and `https://` anywhere else.

#### Scenario: Plain http to a public address

- **WHEN** the applicant enters `http://api.example.com`
- **THEN** the app refuses it and asks for `https://`

#### Scenario: A home address with no scheme

- **WHEN** the applicant enters `192.168.1.20:8000`
- **THEN** the app uses `http://192.168.1.20:8000`

## ADDED Requirements

### Requirement: Sign out leaves nothing of the website behind

Sign out SHALL clear the HireLoop tab's cookies, web storage and cached pages, and end its in-app view.

#### Scenario: Signing in again after Sign out

- **WHEN** the applicant signed in to the website in the HireLoop tab, signs out of the app and signs in again
- **THEN** the HireLoop tab shows the website's sign-in page
