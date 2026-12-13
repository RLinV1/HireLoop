variable "region" {
  description = "AWS region for every resource."
  type        = string
  default     = "us-east-1"
}

variable "name" {
  description = "Name prefix for every resource (ECR repositories, IAM roles, the SSM parameter path)."
  type        = string
  default     = "hireloop"

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{1,30}[a-z0-9]$", var.name))
    error_message = "name must be 3 to 32 characters: lowercase letters, digits and hyphens, starting with a letter."
  }
}

variable "domain" {
  description = "Hostname of the web app, for example jobs.example.com. The API is api.<domain> and the Supabase gateway supabase.<domain>."
  type        = string

  validation {
    condition     = can(regex("^([a-z0-9]([a-z0-9-]*[a-z0-9])?\\.)+[a-z]{2,}$", var.domain))
    error_message = "domain must be a lowercase hostname such as jobs.example.com, with no scheme or path."
  }
}

variable "route53_zone_id" {
  description = "Route 53 hosted zone to create the three A records in. Empty: no records are created and the dns_records output lists them for your DNS host."
  type        = string
  default     = ""
}

variable "state_bucket_name" {
  description = "The Terraform state bucket that bootstrap/ created. The plan role may take the state lock in it."
  type        = string
}

variable "state_key" {
  description = "The state object key inside state_bucket_name. Must match backend.hcl."
  type        = string
  default     = "hireloop/terraform.tfstate"
}

variable "github_repository" {
  description = "The GitHub repository (owner/name) whose Actions may assume the deploy and plan roles. No default: a copied default would let that repository's deploys into your account."
  type        = string

  validation {
    condition     = can(regex("^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$", var.github_repository))
    error_message = "github_repository must look like owner/name."
  }
}

variable "create_github_oidc_provider" {
  description = "Create the GitHub Actions OIDC provider. Set false if the account already has one for token.actions.githubusercontent.com."
  type        = bool
  default     = true
}

variable "instance_type" {
  description = "EC2 instance type of the host."
  type        = string
  default     = "t3.medium"
}

variable "cpu_credits" {
  description = "Burstable CPU credit mode for t3/t3a/t4g types: standard (throttles at the baseline, no extra charge) or unlimited (bursts, and sustained use above the baseline is billed)."
  type        = string
  default     = "standard"

  validation {
    condition     = contains(["standard", "unlimited"], var.cpu_credits)
    error_message = "cpu_credits must be standard or unlimited."
  }
}

variable "availability_zone" {
  description = "Availability zone for the subnet, instance and data volume. Empty: the first zone in the region that offers instance_type."
  type        = string
  default     = ""
}

variable "vpc_cidr" {
  description = "CIDR block of the dedicated VPC."
  type        = string
  default     = "10.42.0.0/16"
}

variable "public_subnet_cidr" {
  description = "CIDR block of the one public subnet."
  type        = string
  default     = "10.42.1.0/24"
}

variable "root_volume_size" {
  description = "Root volume size in GB (gp3, encrypted)."
  type        = number
  default     = 20
}

variable "data_volume_size" {
  description = "Data volume size in GB (gp3, encrypted). It is mounted at /var/lib/docker and holds every Docker volume (database, uploaded files, models)."
  type        = number
  default     = 40
}

variable "data_volume_snapshot_id" {
  description = "Snapshot to build the data volume from, for a restore (README.md, \"Restore from a snapshot\"). Read only when the volume is created."
  type        = string
  default     = ""
}

variable "swap_size_gb" {
  description = "Size of a swap file on the root volume, in GB. 0 makes none."
  type        = number
  default     = 2
}

variable "compose_version" {
  description = "Docker Compose v2 release installed on the host from github.com/docker/compose (a tag such as v2.40.3)."
  type        = string
  default     = "v2.40.3"

  validation {
    condition     = can(regex("^v2\\.[0-9]+\\.[0-9]+$", var.compose_version))
    error_message = "compose_version must be a v2 release tag such as v2.40.3."
  }
}

variable "snapshot_time" {
  description = "Daily snapshot time of the data volume, HH:MM in UTC."
  type        = string
  default     = "05:00"
}

variable "snapshot_retain_count" {
  description = "How many daily snapshots of the data volume to keep."
  type        = number
  default     = 7
}

variable "ecr_force_delete" {
  description = "Let terraform destroy delete the ECR repositories even when they still hold images."
  type        = bool
  default     = false
}

variable "extra_tags" {
  description = "More tags for every resource."
  type        = map(string)
  default     = {}
}

variable "https_ingress_cidrs" {
  description = "IPv4 ranges that may reach the site over HTTPS. Anyone who can reach it can sign up, so set your own address (\"203.0.113.7/32\") to keep the instance private (README.md, \"Who can sign up\")."
  type        = list(string)
  default     = ["0.0.0.0/0"]

  validation {
    condition     = length(var.https_ingress_cidrs) > 0 && alltrue([for c in var.https_ingress_cidrs : can(cidrhost(c, 0))])
    error_message = "https_ingress_cidrs needs at least one valid IPv4 CIDR, such as \"203.0.113.7/32\"."
  }
}
