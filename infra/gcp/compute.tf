# One Compute Engine VM on Debian 12 runs the Compose stack. Container-
# Optimized OS has no package manager for the Compose plugin, so a general
# image is used. SSH is open only to IAP, with OS Login.

data "google_compute_image" "debian" {
  family  = "debian-12"
  project = "debian-cloud"
}

resource "google_compute_instance" "host" {
  name         = var.name
  description  = "HireLoop host: the selfhost Compose stack"
  machine_type = var.machine_type
  zone         = var.zone
  tags         = [local.host_tag]

  # Lets Terraform stop the VM to change its machine type or service account.
  allow_stopping_for_update = true

  boot_disk {
    auto_delete = true

    initialize_params {
      image = data.google_compute_image.debian.self_link
      size  = var.boot_disk_size
      type  = "pd-balanced"
    }
  }

  attached_disk {
    source      = google_compute_disk.data.id
    device_name = local.data_device_name
    mode        = "READ_WRITE"
  }

  network_interface {
    subnetwork = google_compute_subnetwork.this.id

    access_config {
      nat_ip       = google_compute_address.host.address
      network_tier = "PREMIUM"
    }
  }

  service_account {
    email = google_service_account.host.email
    # The service account's IAM roles are what limit it.
    scopes = ["cloud-platform"]
  }

  shielded_instance_config {
    enable_secure_boot          = true
    enable_vtpm                 = true
    enable_integrity_monitoring = true
  }

  metadata = {
    enable-oslogin         = "TRUE"
    block-project-ssh-keys = "TRUE"

    # Runs as root on every boot. Installs Docker, the Compose plugin and
    # git, and mounts the data disk at /var/lib/docker. It holds no
    # secrets: the app's settings come from Secret Manager at deploy time.
    # A change here is applied in place and runs at the next boot.
    startup-script = templatefile("${path.module}/templates/startup.sh.tftpl", {
      data_device_name = local.data_device_name
      swap_size_gb     = var.swap_size_gb
      ops_agent        = local.monitored
    })
  }

  lifecycle {
    # A newer Debian image must not replace the VM. Replace it on purpose
    # with: terraform apply -replace=google_compute_instance.host
    ignore_changes = [boot_disk[0].initialize_params[0].image]
  }

  depends_on = [
    google_project_iam_member.host,
    google_secret_manager_secret_iam_member.host,
  ]
}
