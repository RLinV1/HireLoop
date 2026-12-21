import uuid
from pathlib import Path

import pytest

from app.models.bank import Bank_Custom_Section, Bank_Entry, Bank_Skill
from app.services import resume_conversion
from app.services.bank import Bank, Entry, for_upload
from app.services.text_extraction import UploadRejected


def test_a_resume_uses_its_imports_plus_shared_entries_and_skills():
    first, second, built = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    shared = Entry(Bank_Entry(resume_id=None), [])
    from_first = Entry(Bank_Entry(resume_id=first), [])
    from_second = Entry(Bank_Entry(resume_id=second), [])
    bank = Bank(
        entries=[shared, from_first, from_second],
        skills=[
            Bank_Skill(name="Shared"),
            Bank_Skill(name="First", resume_id=first),
            Bank_Skill(name="Second", resume_id=second),
            Bank_Skill(name="Built only", built_resume_id=built),
        ],
        sections=[
            Bank_Custom_Section(name="Shared"),
            Bank_Custom_Section(name="First", resume_id=first),
            Bank_Custom_Section(name="Second", resume_id=second),
        ],
    )
    assert for_upload(bank, first).entries == [shared, from_first]
    assert for_upload(bank, second).entries == [shared, from_second]
    assert [s.name for s in for_upload(bank, first).skills] == ["Shared", "First"]
    assert [s.name for s in for_upload(bank, second).sections] == ["Shared", "Second"]
    assert for_upload(bank, uuid.uuid4()).entries == [shared]
    assert bank.entries == [shared, from_first, from_second]


def test_word_renderer_uses_private_files_and_returns_pdf_bytes(monkeypatch):
    captured = []
    monkeypatch.setattr(resume_conversion.shutil, "which", lambda _: "soffice")

    def run(command, *, cwd, env, timeout, **_):
        assert timeout == 30
        assert "DATABASE_URL" not in env
        assert command[-4:-1] == ["pdf:writer_pdf_Export", "--outdir", str(cwd)]
        assert Path(command[-1]).read_bytes() == b"word input"
        assert (cwd / "profile" / "user" / "registrymodifications.xcu").exists()
        captured.append(cwd)
        (cwd / "resume.pdf").write_bytes(b"%PDF-1.7\n")

    monkeypatch.setattr(resume_conversion.subprocess, "run", run)
    assert resume_conversion._render(b"word input") == b"%PDF-1.7\n"
    assert not captured[0].exists()


def test_missing_word_renderer_is_reported_as_unavailable(monkeypatch):
    monkeypatch.setattr(resume_conversion.shutil, "which", lambda _: None)
    with pytest.raises(UploadRejected, match="conversion is unavailable") as error:
        resume_conversion._render(b"word input")
    assert error.value.status == 503
