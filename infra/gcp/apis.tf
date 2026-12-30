# The Google APIs this configuration and the deploy use. They stay enabled
# on terraform destroy, since other things in the project may need them.
#
#   cloudresourcemanager: project IAM bindings
#   iamcredentials, sts:  GitHub Actions signs in with Workload Identity
#                         Federation and impersonates the deploy account
#   iap, oslogin:         gcloud compute ssh --tunnel-through-iap, with the
#                         deploy account's key in its OS Login profile

locals {
  services = toset(concat(
    [
      "artifactregistry.googleapis.com",
      "cloudresourcemanager.googleapis.com",
      "compute.googleapis.com",
      "iam.googleapis.com",
      "iamcredentials.googleapis.com",
      "iap.googleapis.com",
      "oslogin.googleapis.com",
      "secretmanager.googleapis.com",
      "sts.googleapis.com",
    ],
    local.manage_dns ? ["dns.googleapis.com"] : [],
    local.monitored ? ["logging.googleapis.com", "monitoring.googleapis.com"] : [],
  ))
}

resource "google_project_service" "this" {
  for_each = local.services

  service            = each.value
  disable_on_destroy = false
}
