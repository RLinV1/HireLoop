# Add observability

## Why

Nobody can see how healthy HireLoop is: the API keeps no request times or
access log, and the live site has no dashboards, alerts or outside checks.
Raymond asked for p95 and stack health on the live site through Google Cloud,
and an optional Grafana stack that self-hosters switch on in `.env`.

## What Changes

- The API measures each route's request time and result, on an internal port.
- Self-hosting: `COMPOSE_PROFILES=observability` in `selfhost/.env` starts
  Grafana, Prometheus, Loki and Alloy with a ready-made dashboard. Off by default.
- The live site on Google Cloud: the Ops Agent, a dashboard, uptime checks and
  email alerts, made by Terraform when `alert_email` is set. The Grafana stack
  never starts there.

## Impact

`backend/` (one new dependency, `prometheus-client`), `selfhost/`,
`infra/gcp/`, CI's Compose stack job and docs. No migration, no change to any
API route. The Google Cloud part starts only after a `terraform apply`.
