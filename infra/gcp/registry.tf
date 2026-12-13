# One Docker repository for the images CI builds: <registry>/api and
# <registry>/web. A version is an image digest; each keeps its 20 newest.

resource "google_artifact_registry_repository" "this" {
  location      = var.region
  repository_id = var.name
  description   = "HireLoop images built by the Deploy (Google Cloud) workflow"
  format        = "DOCKER"

  cleanup_policy_dry_run = false

  # Artifact Registry deletes what a DELETE policy matches unless a KEEP
  # policy matches it too, so together these keep the 20 newest versions of
  # each image and delete the rest.
  cleanup_policies {
    id     = "delete-old-versions"
    action = "DELETE"

    condition {
      tag_state = "ANY"
    }
  }

  cleanup_policies {
    id     = "keep-20-newest"
    action = "KEEP"

    most_recent_versions {
      keep_count = 20
    }
  }

  depends_on = [google_project_service.this]
}
