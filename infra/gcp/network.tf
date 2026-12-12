# A small dedicated VPC with one subnet. No Cloud NAT: the VM has its own
# static external address. A custom VPC denies all inbound traffic unless a
# rule allows it, and allows all outbound traffic.

resource "google_compute_network" "this" {
  name                    = var.name
  description             = "HireLoop host network"
  auto_create_subnetworks = false

  depends_on = [google_project_service.this]
}

resource "google_compute_subnetwork" "this" {
  name                     = "${var.name}-${var.region}"
  network                  = google_compute_network.this.id
  region                   = var.region
  ip_cidr_range            = var.subnet_cidr
  private_ip_google_access = true
}

# HTTP and HTTPS from anywhere. Only the `edge` container (Caddy) listens on
# them.
resource "google_compute_firewall" "web" {
  name          = "${var.name}-allow-web"
  description   = "HireLoop host: HTTP (redirects, certificate checks) and HTTPS"
  network       = google_compute_network.this.name
  direction     = "INGRESS"
  source_ranges = ["0.0.0.0/0"]
  target_tags   = [local.host_tag]

  allow {
    protocol = "tcp"
    ports    = ["80", "443"]
  }
}

# SSH only from Identity-Aware Proxy's TCP forwarding range, so the only way
# in is `gcloud compute ssh --tunnel-through-iap` by someone with IAM access
# (README.md, "Reaching the VM").
resource "google_compute_firewall" "iap_ssh" {
  name          = "${var.name}-allow-iap-ssh"
  description   = "HireLoop host: SSH from IAP TCP forwarding only"
  network       = google_compute_network.this.name
  direction     = "INGRESS"
  source_ranges = ["35.235.240.0/20"]
  target_tags   = [local.host_tag]

  allow {
    protocol = "tcp"
    ports    = ["22"]
  }
}

resource "google_compute_address" "host" {
  name         = var.name
  description  = "HireLoop host's static external IP"
  region       = var.region
  address_type = "EXTERNAL"
  network_tier = "PREMIUM"

  depends_on = [google_project_service.this]
}
