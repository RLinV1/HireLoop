output "project_id" {
  description = "The Google Cloud project."
  value       = var.project_id
}

output "region" {
  description = "Region of the subnet, static IP, repository, secret and snapshots."
  value       = var.region
}

output "zone" {
  description = "Zone of the VM and its data disk."
  value       = var.zone
}

output "instance_name" {
  description = "The VM's name (gcloud compute ssh <name> --zone <zone> --tunnel-through-iap)."
  value       = google_compute_instance.host.name
}

output "external_ip" {
  description = "The VM's static external IP."
  value       = google_compute_address.host.address
}

output "app_url" {
  description = "The web app. Use it as SITE_URL in the selfhost .env."
  value       = "https://${local.app_host}"
}

output "api_url" {
  description = "The API. Use it as API_PUBLIC_URL in the selfhost .env."
  value       = "https://${local.api_host}"
}

output "supabase_url" {
  description = "The Supabase gateway. Use it as SUPABASE_PUBLIC_URL in the selfhost .env."
  value       = "https://${local.supabase_host}"
}

output "artifact_registry" {
  description = "The Docker repository: images are <this>/api and <this>/web."
  value       = local.artifact_registry
}

output "secret_name" {
  description = "Secret Manager secret that holds the whole selfhost .env. You add its versions (README.md)."
  value       = google_secret_manager_secret.selfhost_env.secret_id
}

output "dashboard_url" {
  description = "The monitoring dashboards. Empty without alert_email."
  value       = local.monitored ? "https://console.cloud.google.com/monitoring/dashboards?project=${var.project_id}" : ""
}

output "dns_records" {
  description = "A records to create at your DNS host. Empty when dns_managed_zone is set."
  value = local.manage_dns ? [] : [
    for host in values(local.hostnames) : {
      name  = host
      type  = "A"
      value = google_compute_address.host.address
    }
  ]
}

output "github_settings" {
  description = "GitHub Actions variables to set on the repository (Settings > Secrets and variables > Actions > Variables)."
  value = {
    GCP_PROJECT_ID                 = var.project_id
    GCP_REGION                     = var.region
    GCP_ZONE                       = var.zone
    GCP_WORKLOAD_IDENTITY_PROVIDER = google_iam_workload_identity_pool_provider.github.name
    GCP_DEPLOY_SERVICE_ACCOUNT     = google_service_account.github_deploy.email
    GCP_INSTANCE_NAME              = google_compute_instance.host.name
    GCP_ARTIFACT_REGISTRY          = local.artifact_registry
    HIRELOOP_SITE_URL              = "https://${local.app_host}"
    HIRELOOP_API_URL               = "https://${local.api_host}"
    HIRELOOP_SUPABASE_URL          = "https://${local.supabase_host}"
  }
}
