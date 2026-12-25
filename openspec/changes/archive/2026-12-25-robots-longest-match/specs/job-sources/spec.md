## ADDED Requirements

### Requirement: robots.txt is matched as RFC 9309 says

The scraper SHALL obey every group of a robots.txt that names its product token, or the `*` groups when none does. The longest matching rule SHALL win, with `Allow` winning a tie. `*` SHALL match any run of characters and a trailing `$` the end of the path. `/robots.txt` SHALL always be allowed.

#### Scenario: A wildcard Disallow

- **WHEN** a robots.txt disallows `/*/jobs` and a board's list is at `/acme/jobs`
- **THEN** the board is skipped with reason "robots.txt"

#### Scenario: A longer Allow after Disallow of everything

- **WHEN** a robots.txt has `Disallow: /` then `Allow: /jobs`
- **THEN** a list under `/jobs` is read and other paths are not
