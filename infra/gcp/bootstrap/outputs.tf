output "state_bucket_name" {
  description = "The state bucket. Put it in ../backend.hcl (bucket)."
  value       = google_storage_bucket.state.name
}

output "region" {
  description = "Location of the state bucket."
  value       = var.region
}
