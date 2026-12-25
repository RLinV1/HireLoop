## ADDED Requirements

### Requirement: Plain http works for a single-word home server name
The desktop app SHALL count a single-word server name, such as "nas" or "hireloop", as a private network: `http://` to it is accepted, and the name typed with no scheme gets `http://`. A single word that is only a number, or a hexadecimal one, SHALL NOT count, since it can be a public address.

#### Scenario: A home server's name
- **WHEN** the user enters "nas:3000"
- **THEN** the address becomes "http://nas:3000"

#### Scenario: A number that is a public address
- **WHEN** the user enters "http://134744072", which is 8.8.8.8
- **THEN** it is refused and `https://` is asked for
