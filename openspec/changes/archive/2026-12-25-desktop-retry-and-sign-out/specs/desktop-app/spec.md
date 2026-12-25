## MODIFIED Requirements

### Requirement: The desktop app talks only to the server its user typed

The desktop app SHALL accept an `https://` address anywhere and an `http://` address only for this computer or a private network, SHALL check that the address answers as a HireLoop website before opening it, SHALL follow no redirect in that check, and SHALL hold no sign-in token of its own: the website's cookies are kept encrypted with the system's own store where it has one. Leaving a website SHALL end its session there before its cookies are cleared.

#### Scenario: A server that redirects

- **WHEN** the address answers the check with a redirect
- **THEN** the app refuses the address and opens nothing

#### Scenario: Sign out

- **WHEN** the applicant signs out on the website
- **THEN** the website ends the session as it does in a browser, and the app holds nothing that still signs in

#### Scenario: Change Server

- **WHEN** the applicant picks Change Server
- **THEN** the app asks the website to end the session at the server, clears the website's sign-in here and asks for an address

### Requirement: The desktop tray says when its look failed

The tray SHALL keep the last counts when a look fails and SHALL say the server couldn't be reached, and when it last checked, until a look works. While looks can't reach the server it SHALL look again after 1, 2, then 5 minutes, and every ten minutes again once one works.

#### Scenario: The server stops answering

- **WHEN** a look can't reach the server
- **THEN** the menu shows the old counts and "Couldn't reach your server" with the last check's time

#### Scenario: The network comes back

- **WHEN** looks have failed to reach the server and the network comes back
- **THEN** the next look, at most 5 minutes later, clears the line without the window coming forward, and later looks are ten minutes apart
