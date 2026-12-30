variable "project_id" {
  description = "The Google Cloud project to create everything in. A project of its own for HireLoop is best (README.md, Security)."
  type        = string

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{4,28}[a-z0-9]$", var.project_id))
    error_message = "project_id must be a project ID such as my-hireloop-123: 6 to 30 lowercase letters, digits and hyphens."
  }
}

variable "region" {
  description = "Region for the subnet, static IP, Artifact Registry repository, secret and snapshots."
  type        = string
  default     = "us-central1"
}

variable "zone" {
  description = "Zone for the VM and its data disk. Must be in region."
  type        = string
  default     = "us-central1-a"
}

variable "name" {
  description = "Name prefix for every resource (VM, disk, network, repository, secret, service accounts)."
  type        = string
  default     = "hireloop"

  # Service account IDs are at most 30 characters and get "-deploy" added.
  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{1,14}[a-z0-9]$", var.name))
    error_message = "name must be 3 to 16 characters: lowercase letters, digits and hyphens, starting with a letter."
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

variable "dns_managed_zone" {
  description = "Name (not DNS name) of a Cloud DNS managed zone in this project to create the three A records in. Empty: no records are created and the dns_records output lists them for your DNS host."
  type        = string
  default     = ""
}

variable "github_repository" {
  description = "The GitHub repository (owner/name) whose Actions may sign in through Workload Identity Federation. No default: a copied default would let that repository's deploys into your project."
  type        = string

  validation {
    condition     = can(regex("^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$", var.github_repository))
    error_message = "github_repository must look like owner/name."
  }
}

variable "machine_type" {
  description = "Compute Engine machine type of the VM."
  type        = string
  default     = "e2-medium"
}

variable "subnet_cidr" {
  description = "IP range of the one subnet in the dedicated VPC."
  type        = string
  default     = "10.42.0.0/24"
}

variable "boot_disk_size" {
  description = "Boot disk size in GB (pd-balanced)."
  type        = number
  default     = 20
}

variable "data_disk_size" {
  description = "Data disk size in GB (pd-balanced). It is mounted at /var/lib/docker and holds every Docker image and volume (database, uploaded files, models)."
  type        = number
  default     = 40
}

variable "data_disk_snapshot" {
  description = "Snapshot (name or self link) to build the data disk from, for a restore (README.md, \"Restore from a snapshot\"). Read only when the disk is created."
  type        = string
  default     = ""
}

variable "swap_size_gb" {
  description = "Size of a swap file on the boot disk, in GB. 0 makes none."
  type        = number
  default     = 2
}

variable "snapshot_time" {
  description = "Daily snapshot start time of the data disk, HH:00 in UTC. Google starts the snapshot within the hour after it."
  type        = string
  default     = "05:00"

  validation {
    condition     = can(regex("^([01][0-9]|2[0-3]):00$", var.snapshot_time))
    error_message = "snapshot_time must be on the hour, such as 05:00."
  }
}

variable "snapshot_retention_days" {
  description = "How many days to keep each daily snapshot of the data disk."
  type        = number
  default     = 7
}

variable "alert_email" {
  description = "Where Google Cloud sends alerts when the site is down, slow, failing or low on memory or disk (README.md, \"Monitoring\"). Empty: no monitoring is set up."
  type        = string
  default     = ""

  validation {
    condition     = var.alert_email == "" || can(regex("^[^@[:space:]]+@[^@[:space:]]+\\.[^@[:space:]]+$", var.alert_email))
    error_message = "alert_email must be an email address, or empty."
  }
}

variable "https_source_ranges" {
  description = "IPv4 ranges that may reach the site over HTTPS. Anyone who can reach it can sign up, so set your own address (\"203.0.113.7/32\") to keep the instance private (README.md, \"Who can sign up\")."
  type        = list(string)
  default     = ["0.0.0.0/0"]

  validation {
    condition     = length(var.https_source_ranges) > 0 && alltrue([for c in var.https_source_ranges : can(cidrhost(c, 0))])
    error_message = "https_source_ranges needs at least one valid IPv4 CIDR, such as \"203.0.113.7/32\"."
  }
}
