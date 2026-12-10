"""Signed Storage links handed to browsers (app/services/public_urls.py): a
self-hosted API signs on its internal SUPABASE_URL, and SUPABASE_PUBLIC_URL
puts the browser's address in front instead. No database, no Storage."""
import pytest

from app.config import get_settings
from app.routers import avatars
from app.services import public_urls

pytestmark = pytest.mark.anyio

SIGNED = "http://supabase:8000/storage/v1/object/sign/Avatar/a/1.webp?token=abc"


@pytest.fixture
def internal(monkeypatch):
    monkeypatch.setattr(get_settings(), "supabase_url", "http://supabase:8000")
    monkeypatch.setattr(get_settings(), "supabase_public_url", None)


def test_unset_leaves_links_alone(internal):
    assert public_urls.for_browser(SIGNED) == SIGNED


@pytest.mark.parametrize("public", ["http://localhost:54321", "http://localhost:54321/"])
def test_the_internal_prefix_becomes_the_public_one(internal, monkeypatch, public):
    monkeypatch.setattr(get_settings(), "supabase_public_url", public)
    assert public_urls.for_browser(SIGNED) == (
        "http://localhost:54321/storage/v1/object/sign/Avatar/a/1.webp?token=abc"
    )


def test_a_public_address_under_a_path_keeps_it(internal, monkeypatch):
    monkeypatch.setattr(get_settings(), "supabase_public_url", "https://example.com/supabase")
    assert public_urls.for_browser(SIGNED).startswith("https://example.com/supabase/storage/v1/")


def test_other_hosts_and_lookalikes_are_unchanged(internal, monkeypatch):
    monkeypatch.setattr(get_settings(), "supabase_public_url", "http://localhost:54321")
    for url in (
        "https://other.example/storage/v1/x?token=1",
        "http://supabase:80001/storage/v1/x?token=1",  # same prefix, another port
        None,
        "",
    ):
        assert public_urls.for_browser(url) == url


class _Bucket:
    def create_signed_url(self, path, ttl):
        return {"signedUrl": f"http://supabase:8000/storage/v1/object/sign/Avatar/{path}?token=t"}


class _Client:
    storage = None

    def __init__(self):
        self.storage = self

    def from_(self, name):
        return _Bucket()


async def test_an_avatar_link_points_at_the_public_address(internal, monkeypatch):
    monkeypatch.setattr(get_settings(), "supabase_public_url", "http://localhost:54321")
    monkeypatch.setattr(avatars, "get_supabase", _Client)
    avatars.forget()
    try:
        url = await avatars._signed_url("a/1.webp")
    finally:
        avatars.forget()
    assert url == "http://localhost:54321/storage/v1/object/sign/Avatar/a/1.webp?token=t"
