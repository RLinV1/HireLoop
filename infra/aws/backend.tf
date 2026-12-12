# State lives in the S3 bucket that bootstrap/ creates. The settings are
# passed at init time, so no account details are committed:
#
#   terraform init -backend-config=backend.hcl
#
# backend.hcl.example shows the settings.
terraform {
  backend "s3" {}
}
