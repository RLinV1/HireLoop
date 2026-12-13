provider "aws" {
  region = var.region

  default_tags {
    tags = merge(var.extra_tags, {
      Project   = "hireloop"
      ManagedBy = "terraform"
    })
  }
}

data "aws_caller_identity" "current" {}

data "aws_partition" "current" {}

locals {
  account_id = data.aws_caller_identity.current.account_id
  partition  = data.aws_partition.current.partition

  app_host      = var.domain
  api_host      = "api.${var.domain}"
  supabase_host = "supabase.${var.domain}"

  hostnames = tomap({
    app      = local.app_host
    api      = local.api_host
    supabase = local.supabase_host
  })

  # You store the whole selfhost/.env here yourself (README.md).
  # Terraform never writes or reads its value.
  ssm_env_parameter_name = "/${var.name}/selfhost-env"
  ssm_parameter_prefix   = "arn:${local.partition}:ssm:${var.region}:${local.account_id}:parameter/${var.name}"
}
