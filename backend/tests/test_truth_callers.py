from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from app.auto_apply import answer_bank, review, written

pytestmark = pytest.mark.anyio

SAID = "I worked with three teams."


async def test_the_answer_bank_does_not_check_spelled_numbers(monkeypatch):
    monkeypatch.setattr(written, "bank_sources", lambda _bank: [])
    monkeypatch.setattr(written, "bank_facts", lambda _bank: ["Worked with teams"])
    monkeypatch.setattr(answer_bank, "fetch_profile_facts", AsyncMock(return_value=[]))
    monkeypatch.setattr(answer_bank, "fetch_saved_answers", AsyncMock(return_value=[]))
    kept = [answer_bank.Kept(question="Teams?", answer=text, review=True)
            for text in (SAID, "I worked with 3 teams.")]

    assert await answer_bank._unsupported(None, uuid4(), None, kept, mine=[]) == [False, True]


async def test_a_saved_written_answer_does_not_check_spelled_numbers(monkeypatch):
    question = SimpleNamespace(kind=None, label="Teams?", max_length=None, answer=None)
    for name, value in {
        "open_application": None, "fetch_written": [], "_check_material": ((), (), ()),
        "_named_facts": {}, "save_written": None, "_own_facts": ["Worked with teams"],
        "fetch_posting_text": ("Acme", None, None),
    }.items():
        monkeypatch.setattr(written, name, AsyncMock(return_value=value))
    monkeypatch.setattr(written, "fetch_written", AsyncMock(return_value=[SimpleNamespace(name="q", **vars(question))]))
    monkeypatch.setattr(written.checks, "problems", lambda *_: [])
    monkeypatch.setattr(written.saved_bank, "keep", AsyncMock())
    flag = AsyncMock()
    monkeypatch.setattr(review, "flag_claims", flag)

    await written.save_answers(AsyncMock(), uuid4(), uuid4(), {"q": SAID}, by="student")

    assert flag.await_args.args[3] == {"q": (SAID, [])}
