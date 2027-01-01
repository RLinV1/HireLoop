# observability Specification

## Purpose
Shows the people who run HireLoop whether it is healthy: request times, errors, the machine, the containers and the logs.

## Requirements

### Requirement: Request metrics

The API SHALL measure the time and result of each request by route template,
and SHALL serve the numbers only on a separate internal port.

#### Scenario: A request with an id

- **WHEN** someone opens `/jobs/123`
- **THEN** it counts under `/jobs/{job_id}`, and `123` is in no label

#### Scenario: Probes and streams

- **WHEN** a health check or a streamed answer is served
- **THEN** it is not counted

#### Scenario: From the internet

- **WHEN** someone asks the public API address for the metrics
- **THEN** the answer is 404

### Requirement: Optional monitoring for self-hosters

The Compose stack SHALL start Grafana, Prometheus, Loki and Alloy only when
`COMPOSE_PROFILES` names `observability`.

#### Scenario: Default

- **WHEN** a self-hoster starts the stack with no change to `.env`
- **THEN** no monitoring container starts

#### Scenario: Turned on

- **WHEN** `.env` has `COMPOSE_PROFILES=observability` and the stack starts
- **THEN** Grafana opens on 127.0.0.1 with a dashboard of request times, errors, stack health and logs

### Requirement: Live site monitoring in Google Cloud

With `alert_email` set, the Google Cloud setup SHALL check the public
addresses from outside and SHALL email when the site is down, slow or failing,
or low on memory or disk. A deploy SHALL never start the Grafana stack.

#### Scenario: The server is down

- **WHEN** the website, API or Supabase address stops answering
- **THEN** an email goes to `alert_email`

#### Scenario: A stray setting

- **WHEN** the live settings name the `observability` profile
- **THEN** the deploy starts no Grafana, Prometheus, Loki or Alloy container

### Requirement: Grafana never starts without its password

Grafana SHALL refuse to start while `GRAFANA_PASSWORD` is empty and SHALL say to run `selfhost/supabase/generate-keys.sh` again. An empty password SHALL NOT stop the rest of the stack from starting.

#### Scenario: An old .env with monitoring on

- **WHEN** `.env` has `COMPOSE_PROFILES=observability` and no `GRAFANA_PASSWORD`
- **THEN** Grafana stops with that message, and the website, API and Supabase start

#### Scenario: Monitoring off

- **WHEN** `.env` has no `GRAFANA_PASSWORD` and no `observability` profile
- **THEN** the stack starts as before
