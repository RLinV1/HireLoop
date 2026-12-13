"""
The Auto Apply emails, sent for real to a local Mailpit (GMAIL_SMTP_TEST_SERVER).
The routes the extension calls (PUT .../fill needs_you, POST .../finish
failed and submitted) run against Postgres (the `database` fixture), and
each email is read back from Mailpit's API: nothing reaches Gmail.

CI's backend job runs Mailpit as a service and sets MAILPIT_SMTP and
MAILPIT_API. Without them the Mailpit test skips; the setting's own checks
run anywhere.
"""

import asyncio
import os
import time
import uuid

import httpx
import pytest
from cryptography.fernet import Fernet
from sqlalchemy import text

from app.config import get_settings
from app.deps import get_current_account
from app.main import app
from app.schemas.auth import AccountType, AuthenticatedAccount
from app.services import gmail

MAILPIT_SMTP = os.environ.get("MAILPIT_SMTP", "")
MAILPIT_API = os.environ.get("MAILPIT_API", "")


@pytest.fixture(autouse=True)
def _clear_overrides():
    yield
    app.dependency_overrides.clear()


@pytest.mark.parametrize("value", ["smtp.gmail.com:465", "10.0.0.5:1025", "localhost", "evil.localhost:25", "localhost:x"])
def test_the_test_server_must_be_this_machine(monkeypatch, value):
    monkeypatch.setattr(get_settings(), "gmail_smtp_test_server", value)
    with pytest.raises(gmail.GmailNotConfigured):
        gmail._smtp_send("sam@gmail.com", "abcdefghijklmnop", None)


@pytest.mark.parametrize(("value", "expected"), [("localhost:1025", ("localhost", 1025)), ("[::1]:2525", ("::1", 2525)), ("", None)])
def test_the_test_server_reads_host_and_port(monkeypatch, value, expected):
    monkeypatch.setattr(get_settings(), "gmail_smtp_test_server", value)
    assert gmail._test_server() == expected


async def _seed(database, address: str) -> tuple[uuid.UUID, dict[str, uuid.UUID]]:
    """An applicant with three queued applications."""
    applicant_id = uuid.uuid4()
    jobs: dict[str, uuid.UUID] = {}
    async with database() as s:
        await s.execute(text("INSERT INTO auth.users (id) VALUES (:id)"), {"id": applicant_id})
        await s.execute(
            text("INSERT INTO applicant_profiles (id, email, full_name) VALUES (:id, :email, 'Sam')"),
            {"id": applicant_id, "email": address},
        )
        for name, title in (("needs", "Backend Intern"), ("failed", "Data Intern"), ("submitted", "Platform Intern")):
            job = await s.scalar(text(
                "INSERT INTO job_postings (id, title, status, company_name, apply_url)"
                " VALUES (gen_random_uuid(), :title, 'published', 'Acme', :url) RETURNING id"
            ), {"title": title, "url": f"https://job-boards.greenhouse.io/acme/jobs/{uuid.uuid4().int % 10**9}"})
            await s.execute(
                text("INSERT INTO job_applications (applicant_id, job_id, stage) VALUES (:a, :j, 'queued')"),
                {"a": applicant_id, "j": job},
            )
            jobs[name] = job
        await s.commit()
    return applicant_id, jobs


def _client(applicant_id: uuid.UUID, address: str) -> httpx.AsyncClient:
    app.dependency_overrides[get_current_account] = lambda: AuthenticatedAccount(
        id=applicant_id, email=address, full_name="Sam",
        account_type=AccountType.APPLICANT, onboarding_completed=True,
    )
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")


async def _inbox(address: str, want: int) -> list[dict]:
    """The messages Mailpit holds for `address`, waiting up to 10s for `want`."""
    end = time.monotonic() + 10
    async with httpx.AsyncClient(base_url=MAILPIT_API, timeout=5) as mailpit:
        while True:
            r = await mailpit.get("/api/v1/search", params={"query": f"to:{address}", "limit": 50})
            r.raise_for_status()
            found = r.json()["messages"]
            if len(found) >= want or time.monotonic() > end:
                return found
            await asyncio.sleep(0.25)


@pytest.mark.anyio
@pytest.mark.skipif(not (MAILPIT_SMTP and MAILPIT_API), reason="needs Mailpit (MAILPIT_SMTP, MAILPIT_API)")
async def test_auto_apply_emails_arrive_in_mailpit(database, monkeypatch):
    monkeypatch.setattr(get_settings(), "gmail_encryption_key", Fernet.generate_key().decode())
    monkeypatch.setattr(get_settings(), "gmail_smtp_test_server", MAILPIT_SMTP)
    address = f"sam.{uuid.uuid4().hex[:10]}@gmail.com"
    applicant_id, jobs = await _seed(database, address)
    base = f"/applicants/{applicant_id}"

    async with _client(applicant_id, address) as c:
        # Connecting logs in over SMTP (Mailpit takes any login) and sends nothing.
        r = await c.put(f"{base}/gmail/app-password", json={"address": address, "app_password": "abcd efgh ijkl mnop"})
        assert r.status_code == 200, r.text
        assert await _inbox(address, 0) == []

        # A tab that still needs the applicant: one Needs your input email, not two.
        r = await c.put(f"{base}/applications/{jobs['needs']}/fill", json={"state": "needs_you"})
        assert r.json()["stage"] == "needs_you"
        r = await c.put(f"{base}/applications/{jobs['needs']}/fill", json={"state": "needs_you"})
        assert r.json()["stage"] == "needs_you"
        # A page that couldn't be filled, and the applicant's own submit.
        r = await c.post(f"{base}/applications/{jobs['failed']}/finish", json={"outcome": "failed"})
        assert r.json()["stage"] == "needs_you", r.text  # a failed fill waits on the applicant (pipeline.OUTCOME_STAGE)
        r = await c.post(f"{base}/applications/{jobs['submitted']}/finish", json={"outcome": "submitted"})
        assert r.json()["stage"] == "applied", r.text
        # Outside the queue: the extension's own Submitted notice.
        r = await c.post(f"{base}/gmail/notify", json={"kind": "submitted", "title": "QA Intern", "company": "Globex", "link": "https://jobs.lever.co/globex/1"})
        assert r.json()["sent"] is True

        status = (await c.get(f"{base}/gmail")).json()
        assert status["last_error"] is None and status["last_sent_at"]

    got = await _inbox(address, 4)
    subjects = sorted(m["Subject"] for m in got)
    print("\n# Mailpit received:\n  " + "\n  ".join(subjects))
    assert subjects == sorted([
        "HireLoop: Needs your input: Backend Intern at Acme",
        "HireLoop: Application problem: Data Intern at Acme",
        "HireLoop: Application submitted: Platform Intern at Acme",
        "HireLoop: Application submitted: QA Intern at Globex",
    ])
    for m in got:
        assert [t["Address"] for t in m["To"]] == [address]
        assert m["From"]["Address"] == address
    async with httpx.AsyncClient(base_url=MAILPIT_API, timeout=5) as mailpit:
        body = (await mailpit.get(f"/api/v1/message/{got[0]['ID']}")).json()["Text"]
    assert "You get this because you connected Gmail" in body
