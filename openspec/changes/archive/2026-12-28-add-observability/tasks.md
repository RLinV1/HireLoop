## 1. API metrics

- [x] 1.1 Failing tests for the labels, the exclusions, a crash and the port (`backend/tests/test_metrics.py`)
- [x] 1.2 `app/metrics.py`, `Settings.metrics_port`, wired in `app/main.py`

## 2. Self-hosting

- [x] 2.1 `observability` profile: Alloy, Prometheus, Loki, Grafana, memory limits, no phone home
- [x] 2.2 Grafana data sources and dashboard; password from `generate-keys.sh`
- [x] 2.3 `selfhost/observability_test.py`, run by CI's Compose stack job

## 3. Google Cloud

- [x] 3.1 Ops Agent install and config, metrics port on 127.0.0.1, log tags
- [x] 3.2 Uptime checks, alerts and dashboard behind `alert_email`
- [x] 3.3 The Grafana stack stays off on a deploy

## 4. Finish

- [x] 4.1 Docs, no-phone-home list, session note
- [x] 4.2 Lint, tests, review
