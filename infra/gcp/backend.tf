# State lives in the Cloud Storage bucket that bootstrap/ creates. The
# settings are passed at init time, so no project details are committed:
#
#   terraform init -backend-config=backend.hcl
#
# backend.hcl.example shows the settings. The gcs backend locks the state
# with a lock object in the same bucket.
terraform {
  backend "gcs" {}
}
