import re
from typing import Literal, get_args

from app.auto_apply.hosts import SYSTEM_HOSTS

JobSiteKey = Literal[
    "ashby", "bamboohr", "brassring", "dayforce", "eightfold", "greenhouse", "icims", "jazzhr", "jobvite",
    "lever", "oracle", "paylocity", "phenom", "pinpoint", "recruitee", "rippling", "smartrecruiters",
    "successfactors", "tiktok", "ukg", "workable", "workday", "company", "boards", "simplify", "speedyapply",
    "coawp", "careerkernel", "jobright", "usajobs",
]
JobSourceKey = Literal["boards", "simplify", "speedyapply", "coawp", "careerkernel", "jobright", "usajobs"]
SITE_KEYS: tuple[str, ...] = get_args(JobSiteKey)
SOURCE_KEYS: tuple[str, ...] = get_args(JobSourceKey)
FOLDED = {"jibe": "icims", "amazon": "company", "talentbrew": "company", "directapply": "company"}
# ByteDance is read by TikTok's reader and shares its auto apply hosts, but is
# not TikTok on the Jobs page.
BYTEDANCE_URL_PATTERN = r"^https?://(?:[a-z0-9-]+\.)*(?:joinbytedance\.com|jobs\.bytedance\.com)(?:[/:?#]|$)"

HOSTS = SYSTEM_HOSTS | {
    "bamboohr": ("bamboohr.com",),
    "brassring": ("sjobs.brassring.com",),
    "dayforce": ("dayforcehcm.com",),
    "jazzhr": ("applytojob.com",),
    "jobright": ("jobright.ai",),
    "jobvite": ("jobvite.com",),
    "paylocity": ("paylocity.com",),
    "pinpoint": ("pinpointhq.com",),
    "recruitee": ("recruitee.com",),
    "ukg": ("ultipro.com", "ultipro.ca"),
    "usajobs": ("usajobs.gov",),
}
HOST_SITE = {host: site for site, hosts in HOSTS.items() for host in hosts}
HOST_PATTERN = (
    r"^https?://(?:[^/?#@]*\.)?("
    + "|".join(re.escape(host) for host in HOST_SITE)
    + r")(?::[0-9]+)?(?:[/?#]|$)"
)
