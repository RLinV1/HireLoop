# The whole selfhost/.env lives in this secret. Terraform creates the empty
# secret and never writes or reads a version, so the state holds no secrets.
# You add the .env as a version yourself (README.md, step 5).

resource "google_secret_manager_secret" "selfhost_env" {
  secret_id = "${var.name}-selfhost-env"

  replication {
    user_managed {
      replicas {
        location = var.region
      }
    }
  }

  depends_on = [google_project_service.this]
}
