import smtplib

import pytest

from app.config import get_settings
from app.services import waitlist_email

pytestmark = pytest.mark.anyio


class FakeServer:
    tls = True
    refuse = None

    def __init__(self, *args, **kwargs):
        self.calls = ["connect"]
        FakeServer.last = self

    def __enter__(self):
        return self

    def __exit__(self, *_):
        return False

    def ehlo(self):
        pass

    def has_extn(self, name):
        return self.tls and name == "starttls"

    def starttls(self, context):
        self.calls.append("starttls")

    def login(self, user, password):
        self.calls.append("login")

    def send_message(self, message):
        if self.refuse:
            raise self.refuse
        self.calls.append("send")
        self.message = message


@pytest.fixture
def server(monkeypatch):
    monkeypatch.setattr(smtplib, "SMTP", FakeServer)
    monkeypatch.setattr(smtplib, "SMTP_SSL", FakeServer)
    monkeypatch.setattr(FakeServer, "tls", True)
    monkeypatch.setattr(FakeServer, "refuse", None)
    FakeServer.last = None
    for name, value in {
        "smtp_host": "smtp.example.com", "smtp_port": 587, "smtp_user": "mailer", "smtp_pass": "x",
        "smtp_admin_email": "noreply@example.com", "smtp_sender_name": "HireLoop", "web_url": "https://jobs.example.com/",
    }.items():
        monkeypatch.setattr(get_settings(), name, value)
    return FakeServer


async def test_the_email_links_to_sign_up_over_tls(server):
    assert await waitlist_email.send_approval_email("nina@example.com") is True
    assert server.last.calls == ["connect", "starttls", "login", "send"]
    message = server.last.message
    assert message["To"] == "nina@example.com"
    assert message["From"] == "HireLoop <noreply@example.com>"
    assert "https://jobs.example.com/signup" in message.get_body(("plain",)).get_content()


async def test_the_password_is_never_sent_without_tls(server, monkeypatch):
    monkeypatch.setattr(server, "tls", False)
    assert await waitlist_email.send_approval_email("nina@example.com") is False
    assert server.last.calls == ["connect"]


async def test_a_local_mail_catcher_needs_no_login(server, monkeypatch):
    monkeypatch.setattr(server, "tls", False)
    monkeypatch.setattr(get_settings(), "smtp_user", "")
    assert await waitlist_email.send_approval_email("nina@example.com") is True
    assert server.last.calls == ["connect", "send"]


async def test_no_mail_server_sends_nothing(server, monkeypatch):
    monkeypatch.setattr(get_settings(), "smtp_host", "")
    assert await waitlist_email.send_approval_email("nina@example.com") is False
    assert server.last is None


@pytest.mark.parametrize("error", [smtplib.SMTPRecipientsRefused({}), OSError("no route")])
async def test_a_refused_email_answers_false(server, monkeypatch, error):
    monkeypatch.setattr(server, "refuse", error)
    assert await waitlist_email.send_approval_email("nina@example.com") is False


async def test_the_confirm_email_carries_its_token(server):
    assert await waitlist_email.send_confirm_email("nina@example.com", "abc_123") is True
    body = server.last.message.get_body(("plain",)).get_content()
    assert "https://jobs.example.com/waitlist?token=abc_123" in body
    assert "nina@example.com" not in body
