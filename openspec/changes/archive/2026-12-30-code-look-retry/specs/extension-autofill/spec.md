## ADDED Requirements

### Requirement: A server error does not end the wait for a code
While the extension waits for an emailed code, a 5xx answer or a lost connection SHALL NOT end the wait. The extension SHALL look again after 10 seconds, then every 20, inside the same 2 minutes, and the panel SHALL say "Still looking for your code". A 409 or 429 answer or a sign-out SHALL end the wait.

#### Scenario: The server comes back
- **WHEN** one look fails with a 503 and the next one finds the code
- **THEN** the code is filled

#### Scenario: Too many tries
- **WHEN** the server answers 429
- **THEN** the extension stops looking by itself
