# One-time setup: the Cloud Storage bucket that holds the main
# configuration's Terraform state. This configuration keeps its own state
# locally (terraform.tfstate in this folder, git-ignored). Run it once per
# project; see ../README.md.

terraform {
  required_version = ">= 1.10"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 8.12"
    }
  }
}

provider "google" {
  project = var.project_id
  region  = var.region

  default_labels = {
    project    = "hireloop"
    managed-by = "terraform"
  }
}

locals {
  # Bucket names are global, so the default carries the project ID.
  bucket_name = var.bucket_name != "" ? var.bucket_name : "${var.project_id}-${var.name}-tfstate"
}

resource "google_project_service" "storage" {
  service            = "storage.googleapis.com"
  disable_on_destroy = false
}

resource "google_storage_bucket" "state" {
  name     = local.bucket_name
  location = var.region

  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"

  versioning {
    enabled = true
  }

  # Old state versions are kept for 90 days, then removed. The newest
  # version of each object is never touched.
  lifecycle_rule {
    condition {
      days_since_noncurrent_time = 90
      with_state                 = "ARCHIVED"
    }

    action {
      type = "Delete"
    }
  }

  lifecycle {
    prevent_destroy = true
  }

  depends_on = [google_project_service.storage]
}
