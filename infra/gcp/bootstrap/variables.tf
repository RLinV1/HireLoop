variable "project_id" {
  description = "The Google Cloud project. Use the same project as the main configuration."
  type        = string
}

variable "region" {
  description = "Location of the state bucket. Use the same region as the main configuration."
  type        = string
  default     = "us-central1"
}

variable "name" {
  description = "Name prefix, used in the default bucket name."
  type        = string
  default     = "hireloop"
}

variable "bucket_name" {
  description = "State bucket name. Empty: <project_id>-<name>-tfstate."
  type        = string
  default     = ""
}
