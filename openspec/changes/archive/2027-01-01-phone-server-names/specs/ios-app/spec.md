## MODIFIED Requirements

### Requirement: Plain http works for a single-word home server name
The app SHALL count a single-word server name, such as "nas", "hireloop", "fdnas" or "my_server", as a private network: `http://` to it is accepted, and the name typed with no scheme gets `http://`. A single word that is only a number, or a hexadecimal one, SHALL NOT count, since it can be a public address. The IPv6 private ranges SHALL count only for an IPv6 address, so a name that starts with "fc" or "fd" is read as a name.

#### Scenario: A home server's name
- **WHEN** the user enters "nas:8000"
- **THEN** the address becomes "http://nas:8000"

#### Scenario: A number that is a public address
- **WHEN** the user enters "http://134744072", which is 8.8.8.8
- **THEN** it is refused and `https://` is asked for

#### Scenario: A name that starts with fd
- **WHEN** the user enters "http://fdnas:8000"
- **THEN** the address is accepted as "http://fdnas:8000"
