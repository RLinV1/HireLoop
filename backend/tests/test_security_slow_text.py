import base64
import io
import time
from dataclasses import replace

import pytest
from docx import Document

from app.services.gmail_codes import code_in, link_for
from app.services.gmail_reading import classify, parse
from app.services.resume_contact import read_contact
from app.services.text_extraction import (
    MAX_LINE,
    MAX_TEXT,
    _tidy_lines,
    extract_docx_text,
)
from app.utils.resume_parser import parse_resume, read_header


def _message(html: str) -> dict:
    data = base64.urlsafe_b64encode(html.encode()).decode()
    return {"id": "m1", "internalDate": "1766600000000",
            "payload": {"mimeType": "text/html", "headers": [], "body": {"data": data}}}


@pytest.mark.parametrize("pump", ["<style ", "<", "<style>", "<!--", "<a b='", "</", "<p>", "&", "a.\n"])
def test_a_hostile_email_is_read_quickly(pump):
    message = _message(pump * (300_000 // len(pump)))
    began = time.perf_counter()
    classify(parse(message))
    assert time.perf_counter() - began < 3


@pytest.mark.parametrize("pump", [
    "<a ", "<a href=https://a.icims.com/verify>", "<a>verify ", "https://", "https://a.icims.com/verify ", "verify\n", "(", "%25"])
def test_a_hostile_email_gives_up_its_links_quickly(pump):
    message = _message(pump * (300_000 // len(pump)))
    message["payload"]["headers"] = [{"name": "From", "value": "x@icims.com"}]
    began = time.perf_counter()
    email = parse(message)
    link_for([email], "a.icims.com", email.at)
    assert time.perf_counter() - began < 5


@pytest.mark.parametrize("pump", ["code: 1234 ", "1234, ", "1234.\n\n", "code is ", "verification ", "a.\n \n", " \n"])
def test_a_hostile_email_is_searched_for_a_code_quickly(pump):
    message = replace(parse(_message("")), body=pump * (50_000 // len(pump)))
    began = time.perf_counter()
    code_in(message)
    assert time.perf_counter() - began < 3


def test_a_long_list_of_numbers_is_searched_for_a_code_quickly():
    numbers = ", ".join(str(100_000 + one) for one in range(6000))
    message = replace(parse(_message("")), body=f"Your verification code is {numbers}")
    began = time.perf_counter()
    assert code_in(message) is None
    assert time.perf_counter() - began < 3


@pytest.mark.parametrize("gap", [" ", "\n", ":", "-"])
def test_a_long_run_after_a_code_phrase_is_searched_quickly(gap):
    message = replace(parse(_message("")), body="code:" + gap * 25_000 + "1234 " * 5_000)
    began = time.perf_counter()
    code_in(message)
    assert time.perf_counter() - began < 3


def test_an_email_still_reads_as_sentences():
    said = parse(_message(
        "<head><style>p{}</style></head><p>We regret to\ninform you, Sam.</p><p>Best,<br>Acme</p><script>x</script>"))
    assert said.body == "We regret to inform you, Sam.\n\nBest,\n\nAcme"


@pytest.mark.parametrize("pump", ["\u00a0", "\u2003", "GPA", "(", "-", "a."])
def test_a_hostile_resume_is_read_quickly(pump):
    pad = pump * (4000 // len(pump))
    document = Document()
    for line in ("Jane Doe", f"jane@x.com{pad}x", "EDUCATION", f"State University, Minor{pad}x  May 2024",
                 "EXPERIENCE", f"Acme Corp{pad}x  Jan 2023 - May 2024", f"Engineer{pad}(a",
                 "PROJECTS", f"Tool{pad}(a | Python{pad}x"):
        document.add_paragraph(line)
    file = io.BytesIO()
    document.save(file)
    text = extract_docx_text(file.getvalue())
    began = time.perf_counter()
    read_header(text), read_contact(text), parse_resume(text)
    assert time.perf_counter() - began < 5


def test_long_text_is_split_and_capped():
    words = "word " * 1000
    lines = _tidy_lines(words).splitlines()
    assert max(map(len, lines)) <= MAX_LINE
    assert " ".join(lines).split() == words.split()
    assert len(_tidy_lines("a line of text\n" * 20_000)) <= MAX_TEXT
    assert _tidy_lines("Acme\u00a0\u00a0\u00a0Boston, MA") == "Acme  Boston, MA"
