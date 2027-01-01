## ADDED Requirements

### Requirement: Grafana never starts without its password

Grafana SHALL refuse to start while `GRAFANA_PASSWORD` is empty and SHALL say to run `selfhost/supabase/generate-keys.sh` again. An empty password SHALL NOT stop the rest of the stack from starting.

#### Scenario: An old .env with monitoring on

- **WHEN** `.env` has `COMPOSE_PROFILES=observability` and no `GRAFANA_PASSWORD`
- **THEN** Grafana stops with that message, and the website, API and Supabase start

#### Scenario: Monitoring off

- **WHEN** `.env` has no `GRAFANA_PASSWORD` and no `observability` profile
- **THEN** the stack starts as before
