import re
from typing import Literal, get_args

from app.auto_apply.hosts import SYSTEM_HOSTS

JobSiteKey = Literal[
    "ashby", "bamboohr", "dayforce", "eightfold", "greenhouse", "icims", "jazzhr", "jobvite",
    "lever", "oracle", "paylocity", "pinpoint", "recruitee", "rippling", "smartrecruiters",
    "successfactors", "tiktok", "ukg", "workable", "workday", "simplify", "jobright", "company",
]
SITE_KEYS: tuple[str, ...] = get_args(JobSiteKey)
LIST_SITES = ("simplify", "jobright")
FOLDED = {"jibe": "icims"}

HOSTS = SYSTEM_HOSTS | {
    "bamboohr": ("bamboohr.com",),
    "dayforce": ("dayforcehcm.com",),
    "jazzhr": ("applytojob.com",),
    "jobright": ("jobright.ai",),
    "jobvite": ("jobvite.com",),
    "paylocity": ("paylocity.com",),
    "pinpoint": ("pinpointhq.com",),
    "recruitee": ("recruitee.com",),
    "ukg": ("ultipro.com", "ultipro.ca"),
}
HOST_SITE = {host: site for site, hosts in HOSTS.items() for host in hosts}
HOST_PATTERN = (
    r"^https?://(?:[^/?#@]*\.)?("
    + "|".join(re.escape(host) for host in HOST_SITE)
    + r")(?::[0-9]+)?(?:[/?#]|$)"
)
