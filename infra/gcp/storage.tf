# The data disk holds /var/lib/docker, so every Docker image and volume of
# the stack (Postgres, uploaded files, Ollama models) lives on it. It is a
# resource of its own, so it outlives the VM, and a snapshot schedule copies
# it every day.

resource "google_compute_disk" "data" {
  name        = "${var.name}-data"
  description = "HireLoop data: /var/lib/docker on the host"
  type        = "pd-balanced"
  zone        = var.zone
  size        = var.data_disk_size
  snapshot    = var.data_disk_snapshot != "" ? var.data_disk_snapshot : null

  labels = {
    backup = var.name
  }

  # A last snapshot before the disk is deleted (terraform destroy, or a
  # restore that replaces it), like final_snapshot on AWS. It is named
  # <name>-data-final-YYYYMMDD-HHMMSS and stays until you delete it.
  create_snapshot_before_destroy        = true
  create_snapshot_before_destroy_prefix = "${var.name}-data-final"

  lifecycle {
    # snapshot only matters when the disk is made. A later change must
    # never replace the disk by itself; a restore is an explicit -replace.
    ignore_changes = [snapshot]
  }

  depends_on = [google_project_service.this]
}

resource "google_compute_resource_policy" "data_snapshots" {
  name        = "${var.name}-data-daily"
  description = "Daily snapshots of the HireLoop data disk"
  region      = var.region

  snapshot_schedule_policy {
    schedule {
      daily_schedule {
        days_in_cycle = 1
        start_time    = var.snapshot_time
      }
    }

    retention_policy {
      max_retention_days = var.snapshot_retention_days
      # Snapshots stay when the disk is deleted (terraform destroy, or a
      # restore that replaces the disk), until you delete them.
      on_source_disk_delete = "KEEP_AUTO_SNAPSHOTS"
    }

    snapshot_properties {
      storage_locations = [var.region]
      guest_flush       = false

      labels = {
        project = "hireloop"
        backup  = var.name
      }
    }
  }

  depends_on = [google_project_service.this]
}

resource "google_compute_disk_resource_policy_attachment" "data" {
  name = google_compute_resource_policy.data_snapshots.name
  disk = google_compute_disk.data.name
  zone = var.zone
}
