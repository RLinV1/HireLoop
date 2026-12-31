## MODIFIED Requirements

### Requirement: The deck's cards show the company's logo from the user's server

A card SHALL show the company's logo when the user's HireLoop server keeps an icon for the company's website, and the company's first letter otherwise. The app SHALL fetch logos only from the user's own server, without the session's token, and SHALL ask again after a minute for a logo whose load failed.

#### Scenario: A company the server has an icon for

- **WHEN** the top card's company has a website whose icon the server keeps
- **THEN** the card shows that icon in place of the company's letter

#### Scenario: A company with no icon

- **WHEN** the company has no website, or the server has no icon for it
- **THEN** the card shows the company's first letter

#### Scenario: A short drop in the connection

- **WHEN** a logo's request fails because the connection dropped, and a card for that company shows more than a minute later
- **THEN** the app asks for the logo again
