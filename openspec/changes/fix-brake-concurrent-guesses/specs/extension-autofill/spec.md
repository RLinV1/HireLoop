## ADDED Requirements

### Requirement: Sign-in guesses sent at once count against the brake

The server SHALL count a password sign-in try against its per-email and per-address limits from the moment the try starts, so tries sent at the same time cannot all pass the limit. A try that signs in, or that never reaches the sign-in service, SHALL NOT count as a failure.

#### Scenario: Six guesses at once

- **WHEN** a caller sends six wrong-password sign-ins for one email at the same time, with a limit of two failures
- **THEN** two reach the sign-in service and answer 401, and four answer 429 without reaching it

#### Scenario: The sign-in service is down

- **WHEN** a sign-in cannot reach the sign-in service and answers 502
- **THEN** the try is not counted as a failure
