# Monitoring: Google Cloud for the live site, Grafana for self-hosters

- The API measures request times by route on an internal port (`backend/app/metrics.py`).
- Self-hosters turn on Grafana, Prometheus, Loki and Alloy with `COMPOSE_PROFILES=observability`. CI starts them and checks that every dashboard panel has data.
- Terraform makes the live site's agent, uptime checks, alerts and dashboard once `alert_email` is set.

**Decided (Raymond):** the live site uses Google Cloud and never the Grafana stack; self-hosting gets the Grafana stack, off by default.

**Left:** the live site is not monitored until Raymond sets `alert_email` and applies Terraform (`infra/gcp/README.md`, "Monitoring"). The Ops Agent's settings and Google's dashboard and alert queries have not run against real data: check them after that apply.
