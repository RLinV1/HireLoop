"""Which posting a listed link names (workit_scraper.providers.urls.posting)."""

import pytest

from workit_scraper.providers import PROVIDERS
from workit_scraper.providers.urls import POSTING_ID, posting

UUID = "f3ee1362-49aa-4edb-a99a-a9efb7bcdfbc"


@pytest.mark.parametrize("url, expected", [
    ("https://nvidia.wd5.myworkdayjobs.com/en-US/site/job/US-CA/Research_JR2032089-1",
     ("workday", "nvidia.wd5/site", "/job/US-CA/Research_JR2032089-1")),
    ("https://nvidia.wd5.myworkdayjobs.com/Site/job/US-CA/Research_JR2032089/apply/autofill?x=1",
     ("workday", "nvidia.wd5/site", "/job/US-CA/Research_JR2032089")),
    ("https://job-boards.greenhouse.io/10alabs/jobs/4567181009",
     ("greenhouse", "10alabs", "4567181009")),
    ("https://careers-haskell.icims.com/jobs/8832/job", ("icims", "careers-haskell", "8832")),
    ("https://jobs.smartrecruiters.com/LLNL/3743990017595806-metal-casting?oga=true",
     ("smartrecruiters", "LLNL", "3743990017595806")),
    ("https://apply.workable.com/ace-1/j/9ECD954974/", ("workable", "ace-1", "9ECD954974")),
    ("https://acme.applytojob.com/apply/Cqtp71SmmC/AI-Data", ("jazzhr", "acme", "Cqtp71SmmC")),
    ("https://jpmc.fa.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1001/job/210788270",
     ("oracle", "jpmc.fa/cx_1001", "210788270")),
    ("https://jobs.jobvite.com/tylertech/job/owuizfwB", ("jobvite", "tylertech", "owuizfwB")),
    ("https://acme.bamboohr.com/careers/223", ("bamboohr", "acme", "223")),
    (f"https://ats.rippling.com/acme/jobs/{UUID}", ("rippling", "acme", UUID)),
    (f"https://jobs.ashbyhq.com/kin/{UUID}/application", ("ashby", "kin", UUID)),
    (f"https://jobs.lever.co/dollskill/{UUID}", ("lever", "dollskill", UUID)),
    ("https://nvidia.wd5.myworkdayjobs.com/site", None),
    ("https://databricks.com/careers/job?gh_jid=8975456002", None),
    ("https://jobright.ai/jobs/info/68f0a1b2c3d4e5f6a7b8c9d0", None),
])
def test_a_link_names_its_posting(url, expected):
    found = posting(url)
    if found and expected:
        assert (found[0], found[1].lower(), found[2]) == (
            expected[0], expected[1].lower(), expected[2])
    else:
        assert found == expected


def test_every_system_named_is_one_the_scraper_reads():
    assert set(POSTING_ID) <= set(PROVIDERS)
