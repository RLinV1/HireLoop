locals {
  monitored = var.alert_email != ""

  uptime_checks = local.monitored ? {
    website  = { host = local.app_host, path = "/login" }
    api      = { host = local.api_host, path = "/health/db" }
    supabase = { host = local.supabase_host, path = "/auth/v1/health" }
  } : {}

  requests      = "hireloop_http_request_duration_seconds"
  memory_used   = "agent_googleapis_com:memory_percent_used{monitored_resource=\"gce_instance\",state=\"used\"}"
  disk_used     = "agent_googleapis_com:disk_percent_used{monitored_resource=\"gce_instance\",state=\"used\"}"
  cpu_used      = "agent_googleapis_com:cpu_utilization{monitored_resource=\"gce_instance\",cpu_state=\"idle\"}"
  failed_share  = "sum(increase(${local.requests}_count{status=\"5xx\"}[10m])) / sum(increase(${local.requests}_count[10m]))"
  container_log = "logName:\"containers\" AND jsonPayload.attrs.tag:\"hireloop\""

  alerts = local.monitored ? {
    slow = {
      name  = "HireLoop is slow"
      query = "histogram_quantile(0.95, sum by (le) (rate(${local.requests}_bucket[15m]))) > 5 and sum(increase(${local.requests}_count[15m])) > 20"
      help  = "The slowest 5% of API requests took over 5 seconds for 15 minutes. The HireLoop dashboard lists the slowest routes."
    }
    failing = {
      name  = "HireLoop requests are failing"
      query = "${local.failed_share} > 0.05 and sum(increase(${local.requests}_count{status=\"5xx\"}[10m])) > 3"
      help  = "Over 5% of API requests failed (5xx) in 10 minutes. Read the api container's logs on the HireLoop dashboard."
    }
    memory = {
      name  = "HireLoop server is low on memory"
      query = "avg_over_time(${local.memory_used}[10m]) > 90"
      help  = "Over 90% of the VM's memory was in use for 10 minutes."
    }
    disk = {
      name  = "HireLoop server is low on disk"
      query = "avg_over_time(${local.disk_used}[10m]) > 85"
      help  = "A disk of the VM is over 85% full."
    }
  } : {}

  charts = [
    {
      title = "Request time", unit = "s"
      series = {
        p50 = "histogram_quantile(0.5, sum by (le) (rate(${local.requests}_bucket[$${__interval}])))"
        p95 = "histogram_quantile(0.95, sum by (le) (rate(${local.requests}_bucket[$${__interval}])))"
        p99 = "histogram_quantile(0.99, sum by (le) (rate(${local.requests}_bucket[$${__interval}])))"
      }
    },
    {
      title  = "Requests by result", unit = "1/s"
      series = { "$${labels.status}" = "sum by (status) (rate(${local.requests}_count[$${__interval}]))" }
    },
    {
      title  = "Slowest routes (p95)", unit = "s"
      series = { "$${labels.method} $${labels.route}" = "topk(10, histogram_quantile(0.95, sum by (le, method, route) (rate(${local.requests}_bucket[1h]))) and sum by (method, route) (rate(${local.requests}_count[1h])) > 0)" }
    },
    {
      title  = "Failed requests (5xx)", unit = "10^2.%"
      series = { failed = local.failed_share }
    },
    {
      title  = "Server memory", unit = "%"
      series = { used = local.memory_used }
    },
    {
      title  = "Server CPU", unit = "%"
      series = { used = "100 - avg(${local.cpu_used})" }
    },
    {
      title  = "Server disk", unit = "%"
      series = { "$${labels.device}" = local.disk_used }
    },
  ]
}

resource "google_monitoring_notification_channel" "email" {
  count = local.monitored ? 1 : 0

  display_name = "HireLoop alerts"
  type         = "email"
  labels       = { email_address = var.alert_email }

  depends_on = [google_project_service.this]
}

resource "google_monitoring_uptime_check_config" "public" {
  for_each = local.uptime_checks

  display_name = "HireLoop ${each.key}"
  timeout      = "10s"
  period       = "300s"

  http_check {
    path         = each.value.path
    port         = 443
    use_ssl      = true
    validate_ssl = true
  }

  monitored_resource {
    type = "uptime_url"
    labels = {
      project_id = var.project_id
      host       = each.value.host
    }
  }

  depends_on = [google_project_service.this]
}

resource "google_monitoring_alert_policy" "down" {
  count = local.monitored ? 1 : 0

  display_name          = "HireLoop is down"
  combiner              = "OR"
  notification_channels = [google_monitoring_notification_channel.email[0].id]

  dynamic "conditions" {
    for_each = google_monitoring_uptime_check_config.public

    content {
      display_name = "${conditions.key} does not answer"

      condition_threshold {
        filter          = "resource.type = \"uptime_url\" AND metric.type = \"monitoring.googleapis.com/uptime_check/check_passed\" AND metric.labels.check_id = \"${conditions.value.uptime_check_id}\""
        comparison      = "COMPARISON_GT"
        threshold_value = 1
        duration        = "0s"

        aggregations {
          alignment_period     = "600s"
          per_series_aligner   = "ALIGN_NEXT_OLDER"
          cross_series_reducer = "REDUCE_COUNT_FALSE"
          group_by_fields      = ["resource.label.host"]
        }
      }
    }
  }

  documentation {
    mime_type = "text/markdown"
    content   = "Checks from more than one place on the internet failed. infra/gcp/README.md, \"Monitoring\", says how to look at the server."
  }
}

resource "google_monitoring_alert_policy" "health" {
  for_each = local.alerts

  display_name          = each.value.name
  combiner              = "OR"
  notification_channels = [google_monitoring_notification_channel.email[0].id]

  conditions {
    display_name = each.value.name

    condition_prometheus_query_language {
      query                     = each.value.query
      duration                  = "60s"
      evaluation_interval       = "60s"
      disable_metric_validation = true
    }
  }

  documentation {
    mime_type = "text/markdown"
    content   = each.value.help
  }
}

resource "google_monitoring_dashboard" "hireloop" {
  count = local.monitored ? 1 : 0

  dashboard_json = jsonencode({
    displayName = "HireLoop"
    gridLayout = {
      columns = "2"
      widgets = concat(
        [
          for chart in local.charts : {
            title = chart.title
            xyChart = {
              dataSets = [
                for legend, query in chart.series : {
                  plotType       = "LINE"
                  legendTemplate = legend
                  timeSeriesQuery = {
                    prometheusQuery = query
                    unitOverride    = chart.unit
                  }
                }
              ]
            }
          }
        ],
        [
          {
            title = "Logs"
            logsPanel = {
              filter        = local.container_log
              resourceNames = ["projects/${var.project_id}"]
            }
          }
        ]
      )
    }
  })

  depends_on = [google_project_service.this]
}
