# GitHub Actions signs in to Google Cloud with Workload Identity Federation,
# so no service account key is stored in GitHub. The pool trusts GitHub's
# OIDC tokens from var.github_repository only. Only jobs that run in that
# repository's `production` environment may act as the deploy service
# account, which can push images and SSH to the VM through IAP.

locals {
  github_oidc_issuer = "https://token.actions.githubusercontent.com"
}

resource "google_iam_workload_identity_pool" "github" {
  workload_identity_pool_id = "${var.name}-github"
  display_name              = "GitHub Actions"
  description               = "GitHub Actions of ${var.github_repository}"

  depends_on = [google_project_service.this]
}

resource "google_iam_workload_identity_pool_provider" "github" {
  workload_identity_pool_id          = google_iam_workload_identity_pool.github.workload_identity_pool_id
  workload_identity_pool_provider_id = "github"
  display_name                       = "GitHub OIDC"
  description                        = "Tokens of GitHub Actions jobs in ${var.github_repository}"

  attribute_mapping = {
    "google.subject"        = "assertion.sub"
    "attribute.repository"  = "assertion.repository"
    "attribute.environment" = "assertion.environment"
    "attribute.ref"         = "assertion.ref"
  }

  # Tokens from any other repository are refused at the token exchange.
  attribute_condition = "assertion.repository == \"${var.github_repository}\""

  oidc {
    issuer_uri = local.github_oidc_issuer
  }
}

# ---------------------------------------------------------------------------
# Deploy service account
# ---------------------------------------------------------------------------

resource "google_service_account" "github_deploy" {
  account_id   = "${var.name}-deploy"
  display_name = "HireLoop deploy (GitHub Actions)"
  description  = "GitHub Actions, production environment: pushes images and deploys to the HireLoop VM"

  depends_on = [google_project_service.this]
}

locals {
  github_deploy_member = "serviceAccount:${google_service_account.github_deploy.email}"
}

# Only tokens whose `environment` claim is `production` may impersonate it.
# The provider's attribute_condition already limits them to the repository.
resource "google_service_account_iam_member" "github_deploy_wif" {
  service_account_id = google_service_account.github_deploy.name
  role               = "roles/iam.workloadIdentityUser"
  member             = "principalSet://iam.googleapis.com/${google_iam_workload_identity_pool.github.name}/attribute.environment/production"
}

resource "google_artifact_registry_repository_iam_member" "github_deploy_writer" {
  location   = google_artifact_registry_repository.this.location
  repository = google_artifact_registry_repository.this.name
  role       = "roles/artifactregistry.writer"
  member     = local.github_deploy_member
}

# Find the VM (gcloud compute ssh reads the instance and the project).
resource "google_project_iam_member" "github_deploy_viewer" {
  project = var.project_id
  role    = "roles/compute.viewer"
  member  = local.github_deploy_member
}

# SSH with sudo, on this VM only, through OS Login.
resource "google_compute_instance_iam_member" "github_deploy_os_admin_login" {
  project       = var.project_id
  zone          = google_compute_instance.host.zone
  instance_name = google_compute_instance.host.name
  role          = "roles/compute.osAdminLogin"
  member        = local.github_deploy_member
}

# Open an IAP TCP tunnel to this VM only.
resource "google_iap_tunnel_instance_iam_member" "github_deploy" {
  project  = var.project_id
  zone     = google_compute_instance.host.zone
  instance = google_compute_instance.host.name
  role     = "roles/iap.tunnelResourceAccessor"
  member   = local.github_deploy_member
}

# OS Login on a VM that runs as a service account needs actAs on that
# service account.
resource "google_service_account_iam_member" "github_deploy_act_as_host" {
  service_account_id = google_service_account.host.name
  role               = "roles/iam.serviceAccountUser"
  member             = local.github_deploy_member
}
