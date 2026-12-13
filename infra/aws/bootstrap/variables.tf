variable "region" {
  description = "AWS region of the state bucket. Use the same region as the main configuration."
  type        = string
  default     = "us-east-1"
}

variable "name" {
  description = "Name prefix, used in the default bucket name."
  type        = string
  default     = "hireloop"
}

variable "bucket_name" {
  description = "State bucket name. Empty: <name>-tfstate-<account id>-<region>."
  type        = string
  default     = ""
}
