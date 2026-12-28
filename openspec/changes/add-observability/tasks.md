## 1. API metrics

- [ ] 1.1 Failing tests for the labels, the exclusions, a crash and the port (`backend/tests/test_metrics.py`)
- [ ] 1.2 `app/metrics.py`, `Settings.metrics_port`, wired in `app/main.py`

## 2. Self-hosting

- [ ] 2.1 `observability` profile: Alloy, Prometheus, Loki, Grafana, memory limits, no phone home
- [ ] 2.2 Grafana data sources and dashboard; password from `generate-keys.sh`
- [ ] 2.3 `selfhost/observability_test.py`, run by CI's Compose stack job

## 3. Google Cloud

- [ ] 3.1 Ops Agent install and config, metrics port on 127.0.0.1, log tags
- [ ] 3.2 Uptime checks, alerts and dashboard behind `alert_email`
- [ ] 3.3 The Grafana stack stays off on a deploy

## 4. Finish

- [ ] 4.1 Docs, no-phone-home list, session note
- [ ] 4.2 Lint, tests, review
