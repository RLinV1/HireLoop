import datetime
import uuid
from types import SimpleNamespace

import httpx
import pytest

from app.services import sign_ins

pytestmark = pytest.mark.anyio

AT = datetime.datetime(2026, 12, 25, tzinfo=datetime.UTC)


def _supabase(monkeypatch, list_users):
    fake = SimpleNamespace(auth=SimpleNamespace(admin=SimpleNamespace(list_users=list_users)))
    monkeypatch.setattr(sign_ins, "get_supabase", lambda: fake)


async def test_only_the_asked_accounts_come_back_from_every_page(monkeypatch):
    wanted = uuid.uuid4()
    other = SimpleNamespace(id=str(uuid.uuid4()), app_metadata={}, last_sign_in_at=AT)
    user = SimpleNamespace(id=str(wanted), app_metadata={"providers": ["google"]}, last_sign_in_at=AT)
    monkeypatch.setattr(sign_ins, "PAGE_SIZE", 1)
    _supabase(monkeypatch, lambda page, per_page: [[other], [user], []][page - 1])

    assert await sign_ins.last_sign_ins([wanted]) == {wanted: sign_ins.SignIn(AT, ["google"])}


async def test_an_unreachable_auth_service_leaves_the_times_out(monkeypatch):
    def down(page, per_page):
        raise httpx.ConnectError("down")

    _supabase(monkeypatch, down)

    assert await sign_ins.last_sign_ins([uuid.uuid4()]) == {}
