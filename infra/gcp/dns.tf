# Three hostnames point at the static IP: the web app (var.domain), the API
# (api.<domain>) and the Supabase gateway (supabase.<domain>). With a Cloud
# DNS managed zone in this project, Terraform makes the records. Without
# one, the dns_records output lists them for your DNS host.

resource "google_dns_record_set" "host" {
  for_each = local.manage_dns ? local.hostnames : {}

  managed_zone = var.dns_managed_zone
  name         = "${each.value}."
  type         = "A"
  ttl          = 300
  rrdatas      = [google_compute_address.host.address]

  depends_on = [google_project_service.this]
}
