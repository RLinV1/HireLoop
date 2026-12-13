# One EC2 instance on Amazon Linux 2023 runs the Compose stack. No key pair
# and no SSH: SSM Session Manager is the way in.

data "aws_ssm_parameter" "al2023" {
  name = "/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64"
}

resource "aws_instance" "host" {
  ami                    = data.aws_ssm_parameter.al2023.insecure_value
  instance_type          = var.instance_type
  subnet_id              = aws_subnet.public.id
  vpc_security_group_ids = [aws_security_group.host.id]
  iam_instance_profile   = aws_iam_instance_profile.host.name

  credit_specification {
    cpu_credits = var.cpu_credits
  }

  metadata_options {
    http_endpoint = "enabled"
    http_tokens   = "required"
    # 1: only the host itself gets a metadata token. A container's request
    # crosses Docker's bridge, one hop more, so its token answer is dropped
    # and it can never take the instance role (SSM parameters, KMS, ECR).
    # Nothing in a container needs the role: deploy.sh reads SSM and logs in
    # to ECR on the host. Keep it at 1 (README.md, Security).
    http_put_response_hop_limit = 1
  }

  root_block_device {
    volume_type           = "gp3"
    volume_size           = var.root_volume_size
    encrypted             = true
    delete_on_termination = true

    tags = {
      Name = "${var.name}-root"
    }
  }

  # Installs Docker, Compose and git, and mounts the data volume at
  # /var/lib/docker. It holds no secrets.
  user_data = templatefile("${path.module}/templates/user-data.sh.tftpl", {
    compose_version = var.compose_version
    data_volume_id  = replace(aws_ebs_volume.data.id, "-", "")
    swap_size_gb    = var.swap_size_gb
  })

  tags = {
    Name = var.name
    Role = "hireloop-host"
  }

  lifecycle {
    # A newer AMI or a changed bootstrap script must not replace the host.
    # Replace it on purpose with: terraform apply -replace=aws_instance.host
    ignore_changes = [ami, user_data]
  }
}

resource "aws_eip" "host" {
  domain = "vpc"

  tags = {
    Name = var.name
  }

  depends_on = [aws_internet_gateway.this]
}

resource "aws_eip_association" "host" {
  allocation_id = aws_eip.host.id
  instance_id   = aws_instance.host.id
}
