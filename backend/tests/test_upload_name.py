"""The name an upload is kept and shown under (stored_files.upload_name)."""

import pytest

from app.services.stored_files import NAME_MAX, upload_name


@pytest.mark.parametrize(
    "given, kept",
    [
        ("resume.pdf", "resume.pdf"),
        ("C:\\Users\\sam\\Desktop\\resume.pdf", "resume.pdf"),
        ("../../etc/resume.pdf", "resume.pdf"),
        ("res\x00um\ne.pdf", "resume.pdf"),
        ("  resume.pdf  ", "resume.pdf"),
        ("", None),
        (None, None),
        ("folder/", None),
        ("\x07\x08", None),
    ],
)
def test_an_upload_keeps_its_own_name_without_a_path(given, kept):
    assert upload_name(given) == kept


def test_a_long_name_is_cut_and_keeps_its_extension():
    name = upload_name("a" * 1000 + ".docx")
    assert len(name) == NAME_MAX
    assert name.endswith("a.docx")


def test_a_long_name_without_a_short_extension_is_just_cut():
    assert upload_name("b" * 400) == "b" * NAME_MAX
    assert upload_name("c." + "d" * 400) == ("c." + "d" * 400)[:NAME_MAX]
