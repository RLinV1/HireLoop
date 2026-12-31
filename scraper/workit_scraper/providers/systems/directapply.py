from __future__ import annotations

import re

from workit_scraper.providers.model import Job, Provider
from workit_scraper.providers.systems.talentbrew import _sitemap_jobs, describe_talentbrew

_DIRECTAPPLY_JOB = re.compile(
    r"<loc>\s*https://[^<]+?/jobs/view/"
    r"(?P<path>(?P<title>[^/<]+)/(?P<place>[^/<]+)/[0-9a-f]{40,})/?\s*</loc>"
)


def directapply(token: str, company: str) -> list[Job]:
    return _sitemap_jobs("directapply", token, company, _DIRECTAPPLY_JOB, _directapply_place)


def _directapply_place(slug: str) -> str:
    return re.sub(r"-([A-Z]{2})(?=-|$)", r", \1", slug).replace("-", " ")


PROVIDER = Provider(
    listing_url="https://{token}/sitemap.xml",
    read=directapply,
    apply_link=re.compile(r"//([a-z0-9.-]+)/jobs/view/[^/?#]+/[^/?#]+/[0-9a-f]{40,}", re.I),
    job_url="https://{token}/jobs/view/{job_id}/",
    describe=describe_talentbrew,
    page_title=True,
)
