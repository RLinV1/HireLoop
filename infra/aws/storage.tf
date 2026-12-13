# The data volume holds /var/lib/docker, so every Docker volume of the stack
# (Postgres, uploaded files, Ollama models) lives on it. It outlives the
# instance, and Data Lifecycle Manager snapshots it every day.

resource "aws_ebs_volume" "data" {
  availability_zone = local.availability_zone
  size              = var.data_volume_size
  type              = "gp3"
  encrypted         = true
  snapshot_id       = var.data_volume_snapshot_id != "" ? var.data_volume_snapshot_id : null

  # terraform destroy takes one last snapshot before it deletes the volume.
  final_snapshot = true

  tags = {
    Name   = "${var.name}-data"
    Backup = var.name
  }

  lifecycle {
    # snapshot_id only matters when the volume is made. A later change must
    # never replace the volume by itself; a restore is an explicit -replace.
    ignore_changes = [snapshot_id]
  }
}

resource "aws_volume_attachment" "data" {
  device_name = "/dev/sdf"
  volume_id   = aws_ebs_volume.data.id
  instance_id = aws_instance.host.id

  # Stop the instance before detaching, so the filesystem is clean.
  stop_instance_before_detaching = true
}

# Daily snapshots of every volume tagged Backup = var.name.

data "aws_iam_policy_document" "dlm_assume" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["dlm.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "dlm" {
  name               = "${var.name}-dlm"
  description        = "Data Lifecycle Manager: daily snapshots of the HireLoop data volume"
  assume_role_policy = data.aws_iam_policy_document.dlm_assume.json
}

resource "aws_iam_role_policy_attachment" "dlm" {
  role       = aws_iam_role.dlm.name
  policy_arn = "arn:${local.partition}:iam::aws:policy/service-role/AWSDataLifecycleManagerServiceRole"
}

resource "aws_dlm_lifecycle_policy" "data" {
  description        = "${var.name} daily data volume snapshots"
  execution_role_arn = aws_iam_role.dlm.arn
  state              = "ENABLED"

  policy_details {
    resource_types = ["VOLUME"]

    target_tags = {
      Backup = var.name
    }

    schedule {
      name      = "daily"
      copy_tags = true

      create_rule {
        interval      = 24
        interval_unit = "HOURS"
        times         = [var.snapshot_time]
      }

      retain_rule {
        count = var.snapshot_retain_count
      }

      tags_to_add = {
        SnapshotCreator = "dlm"
      }
    }
  }

  depends_on = [aws_iam_role_policy_attachment.dlm]
}
