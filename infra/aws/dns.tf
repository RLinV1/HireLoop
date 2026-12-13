# Three hostnames point at the Elastic IP: the web app (var.domain), the API
# (api.<domain>) and the Supabase gateway (supabase.<domain>). With a Route 53
# zone, Terraform makes the records. Without one, the dns_records output
# lists them for your DNS host.

resource "aws_route53_record" "host" {
  for_each = var.route53_zone_id == "" ? {} : local.hostnames

  zone_id = var.route53_zone_id
  name    = each.value
  type    = "A"
  ttl     = 300
  records = [aws_eip.host.public_ip]
}
