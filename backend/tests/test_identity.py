"""The identity printed on cover letters and removed before a model reads."""

import datetime
from types import SimpleNamespace

import pytest

from app.services.cover_letters import framed
from app.services.identity import _of


def profile(contact_email):
    return SimpleNamespace(
        full_name="Maya Torres", email="signin@example.com", contact_email=contact_email,
        phone_number=None, linkedin_url=None, portfolio_url=None, github_url=None, other_url=None,
    )


@pytest.mark.parametrize("contact, printed", [
    ("maya@example.com", "maya@example.com"), (None, "signin@example.com"),
])
def test_a_letter_prints_the_contact_email_else_the_sign_in_one(contact, printed):
    letter = framed("Body.", _of(profile(contact)), datetime.date(2026, 12, 24))
    assert letter.startswith(f"Maya Torres\n{printed}\n")


def test_both_emails_are_removed_before_a_model_reads():
    text = _of(profile("maya@example.com")).remove("maya@example.com or signin@example.com")
    assert "example.com" not in text
