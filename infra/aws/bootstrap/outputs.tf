output "state_bucket_name" {
  description = "The state bucket. Put it in ../backend.hcl (bucket) and ../terraform.tfvars (state_bucket_name)."
  value       = aws_s3_bucket.state.bucket
}

output "region" {
  description = "Region of the state bucket."
  value       = var.region
}
