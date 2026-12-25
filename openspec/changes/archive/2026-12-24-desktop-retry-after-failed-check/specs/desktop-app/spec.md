## ADDED Requirements

### Requirement: The desktop tray tries again soon after a failed look
After a look that failed, the tray SHALL look again after 1 minute, then 2, then every 5, and SHALL go back to every ten minutes once a look works.

#### Scenario: The network comes back
- **WHEN** a look fails because the network is down and the network is back within a minute
- **THEN** the tray shows fresh counts at its next look, a minute after the failed one
