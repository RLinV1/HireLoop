provider "google" {
  project = var.project_id
  region  = var.region
  zone    = var.zone

  default_labels = {
    project    = "hireloop"
    managed-by = "terraform"
  }
}

locals {
  app_host      = var.domain
  api_host      = "api.${var.domain}"
  supabase_host = "supabase.${var.domain}"

  hostnames = tomap({
    app      = local.app_host
    api      = local.api_host
    supabase = local.supabase_host
  })

  manage_dns = var.dns_managed_zone != ""

  # Firewall rules apply to instances with this network tag.
  host_tag = "${var.name}-host"

  # The data disk shows up on the VM as /dev/disk/by-id/google-<this>.
  data_device_name = "${var.name}-data"

  # Where docker pushes and pulls: REGION-docker.pkg.dev/PROJECT/REPO.
  artifact_registry = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.this.repository_id}"
}
