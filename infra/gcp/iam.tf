# The VM's own service account: pull images from the one repository, read
# the one secret, write logs and metrics. Nothing else.

resource "google_service_account" "host" {
  account_id   = "${var.name}-host"
  display_name = "HireLoop host"
  description  = "The HireLoop VM: pulls its images, reads its .env secret"

  depends_on = [google_project_service.this]
}

resource "google_artifact_registry_repository_iam_member" "host_reader" {
  location   = google_artifact_registry_repository.this.location
  repository = google_artifact_registry_repository.this.name
  role       = "roles/artifactregistry.reader"
  member     = "serviceAccount:${google_service_account.host.email}"
}

resource "google_secret_manager_secret_iam_member" "host" {
  project   = var.project_id
  secret_id = google_secret_manager_secret.selfhost_env.secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.host.email}"
}

resource "google_project_iam_member" "host" {
  for_each = toset([
    "roles/logging.logWriter",
    "roles/monitoring.metricWriter",
  ])

  project = var.project_id
  role    = each.value
  member  = "serviceAccount:${google_service_account.host.email}"
}
