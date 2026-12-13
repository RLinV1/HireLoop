output "region" {
  description = "AWS region."
  value       = var.region
}

output "availability_zone" {
  description = "The zone of the subnet, host and data volume. Pin it in terraform.tfvars after the first apply."
  value       = local.availability_zone
}

output "instance_id" {
  description = "The host's EC2 instance id (aws ssm start-session --target <id>)."
  value       = aws_instance.host.id
}

output "public_ip" {
  description = "The host's Elastic IP."
  value       = aws_eip.host.public_ip
}

output "app_url" {
  description = "The web app. Use it as SITE_URL in the selfhost .env."
  value       = "https://${local.app_host}"
}

output "api_url" {
  description = "The API. Use it as API_PUBLIC_URL in the selfhost .env."
  value       = "https://${local.api_host}"
}

output "supabase_url" {
  description = "The Supabase gateway. Use it as SUPABASE_PUBLIC_URL in the selfhost .env."
  value       = "https://${local.supabase_host}"
}

output "ecr_api_repository_url" {
  description = "ECR repository for the API image."
  value       = aws_ecr_repository.this["api"].repository_url
}

output "ecr_web_repository_url" {
  description = "ECR repository for the web image."
  value       = aws_ecr_repository.this["web"].repository_url
}

output "ecr_registry" {
  description = "The ECR registry host (docker login target)."
  value       = split("/", aws_ecr_repository.this["api"].repository_url)[0]
}

output "deploy_role_arn" {
  description = "IAM role GitHub Actions assumes to push images and deploy."
  value       = aws_iam_role.github_deploy.arn
}

output "plan_role_arn" {
  description = "Read-only IAM role GitHub Actions assumes for terraform plan."
  value       = aws_iam_role.github_plan.arn
}

output "ssm_env_parameter_name" {
  description = "SSM SecureString parameter that holds the whole selfhost .env. You create it (README.md)."
  value       = local.ssm_env_parameter_name
}

output "dns_records" {
  description = "A records to create at your DNS host. Empty when route53_zone_id is set."
  value = var.route53_zone_id != "" ? [] : [
    for host in values(local.hostnames) : {
      name  = host
      type  = "A"
      value = aws_eip.host.public_ip
    }
  ]
}

output "github_settings" {
  description = "GitHub Actions variables to set on the repository (Settings > Secrets and variables > Actions > Variables)."
  value = {
    AWS_REGION            = var.region
    AWS_DEPLOY_ROLE_ARN   = aws_iam_role.github_deploy.arn
    AWS_PLAN_ROLE_ARN     = aws_iam_role.github_plan.arn
    HIRELOOP_INSTANCE_ID  = aws_instance.host.id
    HIRELOOP_ECR_API      = aws_ecr_repository.this["api"].repository_url
    HIRELOOP_ECR_WEB      = aws_ecr_repository.this["web"].repository_url
    HIRELOOP_SITE_URL     = "https://${local.app_host}"
    HIRELOOP_API_URL      = "https://${local.api_host}"
    HIRELOOP_SUPABASE_URL = "https://${local.supabase_host}"
    TF_STATE_BUCKET       = var.state_bucket_name
  }
}
