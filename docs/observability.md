# Monitoring

How to see whether HireLoop is healthy: request times (p50, p95, p99), errors,
the machine, each container and the logs. The live site uses Google Cloud. A
self-hosted stack can switch on its own Grafana.

## Self-hosting: Grafana, Prometheus and Loki

Off by default. To turn it on, set this in `selfhost/.env` and start the stack
as usual:

```
COMPOSE_PROFILES=observability
```

```sh
sh selfhost/supabase/generate-keys.sh
docker compose -f selfhost/docker-compose.yml up -d
```

The first line adds `GRAFANA_PASSWORD` to `.env` if it is missing. Open
http://localhost:3001 (`GRAFANA_HOST_PORT`) and sign in as `admin` with that
password. The password counts only at Grafana's first start.

Grafana refuses to start while `GRAFANA_PASSWORD` is empty, because it would
otherwise take `admin` as the password. An `.env` made before
`GRAFANA_PASSWORD` existed has none: run `sh selfhost/supabase/generate-keys.sh`
again (it keeps every value already set), then start the stack again.
`docker compose -f selfhost/docker-compose.yml logs grafana` shows the same
words. The rest of the stack starts either way.

To turn it off, empty `COMPOSE_PROFILES` and remove the running containers:

```sh
docker compose -f selfhost/docker-compose.yml --profile observability rm -sf alloy prometheus loki grafana
```

| Service | What it does | Keeps |
|---|---|---|
| `alloy` | Probes the website, API, database and Supabase; reads the API's, machine's and containers' numbers; collects the logs | |
| `prometheus` | Stores the numbers | 15 days, at most 2 GB |
| `loki` | Stores the logs | 7 days |
| `grafana` | The HireLoop dashboard | |

- Together they may use up to 1.7 GB of memory (`mem_limit`).
- Only Grafana has a host port, on 127.0.0.1. Logs can hold personal details,
  so never publish it without a password and HTTPS.
- Alloy reads the Docker socket and the machine's files. That is close to full
  control of the machine, so never give it a host port.
- Newer Docker keeps images in containerd, so the container numbers also need
  its socket (`containerd_host` in `selfhost/observability/config.alloy`).
  Without it every container panel is empty and nothing logs an error.
  Never set `containerd_namespace` to `moby`: containerd then claims the
  containers before Docker does, and the panels show ids instead of names.
- On Docker Desktop, "machine" means Docker's own virtual machine.
- There are no alerts here.

## The live site: Google Cloud

Set `alert_email` in `infra/gcp/terraform.tfvars` and apply. Setup, prices and
where to look: `infra/gcp/README.md`, "Monitoring". `deploy.sh` empties
`COMPOSE_PROFILES`, so the Grafana stack never starts there.

## Rules for the metrics

`backend/app/metrics.py` keeps one histogram,
`hireloop_http_request_duration_seconds`, labelled `method`, `route` and
`status`.

- **A label is never a path, an id or anything a user typed.** `route` is the
  route's template. An id would leak into the numbers and make a new series for
  each visitor, which Google bills.
- Health probes are not counted: they would hide slow requests in p95.
- Streams (`text/event-stream`, `application/x-ndjson`) are not counted: they
  stay open as long as the answer takes.
- **The numbers have their own port** (`METRICS_PORT`, 9464 in Compose, off
  when unset). Never add a `/metrics` route: the live site publishes the whole
  API port.
- A new dashboard panel must have data on a fresh stack:
  `selfhost/observability_test.py` runs every panel's query in CI.
- Only containers with the `tag` log option in `docker-compose.gcp.yml` send
  logs to Google Cloud. Leave Supabase's out: Storage logs can carry signed
  links to people's files.
