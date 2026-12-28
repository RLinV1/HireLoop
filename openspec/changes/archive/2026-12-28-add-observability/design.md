# Design

## Approaches

1. **Google Cloud for the live site, an optional Grafana stack for
   self-hosters (picked, Raymond, 2026-12-28).** The live VM has 4 GB of
   memory, and an outside check still works when the VM is down.
2. The Grafana stack everywhere. It uses the live VM's memory and goes down
   with it.
3. Grafana Cloud. It sends logs to one more company.

## One metric, read by both

`hireloop_http_request_duration_seconds`, a histogram labelled `method`,
`route` and `status` (`2xx` ... `5xx`). Its count gives requests and errors.

- `route` is the route's template (`/jobs/{job_id}`), never the path, so no id
  or token becomes a label and the number of series stays bounded. No match
  counts as `unmatched`.
- `/health` and `/health/db` are left out: probes would drown real requests.
- Streams (`text/event-stream`, `application/x-ndjson`) are left out: they stay
  open as long as the answer takes, which is not latency.
- It is served on its own port, `METRICS_PORT` (9464 in Compose), because
  everything on the API's port is public on the live site.

## Self-hosting

Alloy probes the web app, the API with its database and Supabase, reads the
machine's and the containers' numbers, scrapes the API and tails the container
logs. It writes to Prometheus (15 days) and Loki (7 days). Only Grafana has a
host port, on 127.0.0.1. Every tool's usage reporting and update check is off.
Alloy mounts the Docker socket, which is close to full control of the machine,
so it has no host port.

## The live site

- The startup script installs the Ops Agent when `alert_email` is set;
  `deploy.sh` gives it `infra/gcp/host/ops-agent.yaml`.
- Only HireLoop's own metrics and memory, disk, swap and CPU are sent, once a
  minute, since Google bills by volume.
- Only logs of containers tagged in `docker-compose.gcp.yml` are sent.
  Supabase's are not: Storage logs can carry signed links.
- `deploy.sh` empties `COMPOSE_PROFILES`, whatever the secret says.
