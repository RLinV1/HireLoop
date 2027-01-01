"""USAJOBS as a list (app/scraper/lists.py): read only with the stack's own key
and email, and never on the live site, whose one key would be shared."""

import datetime as dt
import re

import pytest

from app.config import get_settings
from app.scraper import lists as job_lists
from app.services.job_sites import HOST_PATTERN, HOST_SITE, SITE_KEYS, SOURCE_KEYS


@pytest.mark.parametrize(("hosted", "key", "email", "expected"), [
    (False, "k3y", "me@example.com", ("k3y", "me@example.com")),
    (False, " k3y ", " me@example.com ", ("k3y", "me@example.com")),
    (False, None, "me@example.com", None),
    (False, "k3y", None, None),
    (False, "", "", None),
    (False, "   ", "me@example.com", None),
    (True, "k3y", "me@example.com", None),
])
def test_only_a_self_hosted_stack_with_its_own_key_reads_usajobs(monkeypatch, hosted, key, email, expected):
    settings = get_settings()
    monkeypatch.setattr(settings, "hireloop_hosted", hosted)
    monkeypatch.setattr(settings, "usajobs_api_key", key)
    monkeypatch.setattr(settings, "usajobs_email", email)
    assert job_lists.usajobs_credentials() == expected


def test_each_round_passes_the_key_to_the_reader(monkeypatch):
    seen = {}

    def read(**kwargs):
        seen.update(kwargs)
        return "read"

    since = dt.datetime(2026, 12, 31, tzinfo=dt.UTC)
    monkeypatch.setattr(job_lists.lists, "read", read)
    monkeypatch.setattr(job_lists, "usajobs_credentials", lambda: ("k3y", "me@example.com"))
    assert job_lists.round_read(since)() == "read"
    assert seen == {"since": since, "usajobs": ("k3y", "me@example.com")}


def test_usajobs_is_a_source_and_its_own_job_site():
    assert "usajobs" in SOURCE_KEYS and "usajobs" in SITE_KEYS
    assert "usajobs" in job_lists.ORDER
    assert job_lists.ORDER.index("usajobs") < job_lists.ORDER.index("jobright")
    found = re.match(HOST_PATTERN, "https://www.usajobs.gov/job/812345600")
    assert found and HOST_SITE[found[1]] == "usajobs"
