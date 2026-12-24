from io import BytesIO

import pytest

from app.services.header_links import HeaderLink, with_header_links
from app.services.text_extraction import extract_docx_text, extract_pdf_text
from app.utils.resume_parser import read_header

LINKEDIN = HeaderLink("https://www.linkedin.com/in/jordan-blake/", 700)
GITHUB = HeaderLink("https://github.com/jordanblake", 700)
SITE = HeaderLink("https://jordanblake.example.com", 700)
RESUME = "Jordan Blake\nDenver, CO | jordan@example.com | {}\nEducation\nExample State University"


def read(contact, *links):
    return read_header(with_header_links(RESUME.format(contact), list(links)))


def test_words_that_are_links_become_their_addresses():
    header = read("LinkedIn | GitHub | Portfolio", LINKEDIN, GITHUB, SITE)
    assert header.linkedin == "https://www.linkedin.com/in/jordan-blake"
    assert header.github == "https://github.com/jordanblake"
    assert header.links == ("https://jordanblake.example.com",)
    assert header.text == ()


def test_links_on_a_name_or_an_icon_join_the_contact_line():
    header = read("Jordan's page", LINKEDIN, GITHUB)
    assert header.linkedin == "https://www.linkedin.com/in/jordan-blake"
    assert header.github == "https://github.com/jordanblake"
    assert header.email == "jordan@example.com"


def test_an_address_already_typed_out_is_left_alone():
    text = RESUME.format("linkedin.com/in/jordan-blake | github.com/jordanblake")
    assert with_header_links(text, [LINKEDIN, GITHUB]) == text


@pytest.mark.parametrize("uri", [
    "https://github.com/jordanblake/course-planner",
    "https://www.linkedin.com/company/example-labs",
    "javascript:alert(1)",
    "file:///etc/passwd",
    "https://github.com/jordan blake|x",
    "http://[broken",
])
def test_a_link_that_is_no_profile_is_left_out(uri):
    text = RESUME.format("LinkedIn")
    assert with_header_links(text, [HeaderLink(uri, 700)]) == text


def test_a_site_away_from_the_contact_line_is_left_out():
    header = read("LinkedIn | Portfolio", LINKEDIN, HeaderLink("https://employer.example.com", 500))
    assert header.links == ()


def _pdf(links):
    from pypdf import PdfReader, PdfWriter
    from pypdf.annotations import Link

    from tests.test_text_extraction import _pdf as page

    writer = PdfWriter(clone_from=PdfReader(BytesIO(page(
        b"BT /F1 11 Tf 72 740 Td (Jordan Blake) Tj 0 -14 Td (jordan@example.com | LinkedIn | GitHub) Tj "
        b"0 -14 Td (Education) Tj 0 -14 Td (Example State University, BS Computer Science) Tj ET"
    ))))
    for uri, y in links:
        writer.add_annotation(0, Link(rect=(200, y, 260, y + 12), url=uri))
    out = BytesIO()
    writer.write(out)
    return out.getvalue()


def test_a_pdf_gives_the_links_behind_its_words():
    data = _pdf([("https://www.linkedin.com/in/jordan-blake", 724), ("https://github.com/jordanblake", 724)])
    header = read_header(extract_pdf_text(data))
    assert (header.linkedin, header.github) == (
        "https://www.linkedin.com/in/jordan-blake", "https://github.com/jordanblake")


def test_a_pdf_link_far_down_the_page_is_no_contact_link():
    assert read_header(extract_pdf_text(_pdf([("https://github.com/employer", 200)]))).github is None


def test_a_word_file_gives_the_links_behind_its_words():
    from docx import Document
    from docx.opc.constants import RELATIONSHIP_TYPE
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn

    doc = Document()
    doc.add_paragraph("Jordan Blake")
    line = doc.add_paragraph("jordan@example.com | ")
    link = OxmlElement("w:hyperlink")
    link.set(qn("r:id"), doc.part.relate_to(
        "https://www.linkedin.com/in/jordan-blake", RELATIONSHIP_TYPE.HYPERLINK, is_external=True))
    run, words = OxmlElement("w:r"), OxmlElement("w:t")
    words.text = "LinkedIn"
    run.append(words)
    link.append(run)
    line._p.append(link)
    doc.add_paragraph("Education")
    doc.add_paragraph("Example State University")
    out = BytesIO()
    doc.save(out)
    assert read_header(extract_docx_text(out.getvalue())).linkedin == "https://www.linkedin.com/in/jordan-blake"
