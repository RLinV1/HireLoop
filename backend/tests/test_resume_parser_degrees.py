"""Degrees, fields, certifications, awards and leadership roles the varied and
persona reading sets exposed, one fixture each (`fixtures/varied_degrees/`).

Same idea as `test_resume_parser_made_set.py`: each fixture is the extracted
text of a made-up resume's section, and the expectation is what the set's
answer key says, not what the parser first gave.
"""

from pathlib import Path

import pytest

from app.services.bank_import import read
from app.utils.resume_parser import parse_resume

FIXTURES = Path(__file__).parent / "fixtures" / "varied_degrees"

# (institution, degree, field_of_study, gpa, gpa_scale)
EDUCATION = {
    # a sidebar column put the dates on the degree line, and the field's
    # wrapped end ("and Computer Science", a lone "Science") under it
    "field_wrapped_after_dates.txt": [
        ("Massachusetts Institute of Technology", "Doctor of Philosophy", "Electrical Engineering and Computer Science", None, None),
        ("University of Toronto", "Bachelor of Applied Science", "Engineering Science", None, None),
    ],
    # "(Hons)" belongs to the degree; the honors after the field are no field
    "uk_bsc_hons_wrapped.txt": [("University of Manchester", "BSc (Hons)", "Computer Science", None, None)],
    "uk_ba_hons_same_line.txt": [("University of Leeds", "BA (Hons)", "English Literature", None, None)],
    # a field wrapped over two lines after "B.Tech, ..."; CGPA is the GPA
    "india_btech_cgpa.txt": [
        ("RV College of Engineering", "B.Tech", "Computer Science and Engineering", 8.7, 10.0),
    ],
    # "PhD Candidate" is a PhD; "Candidate" is no field
    "phd_candidate_comma.txt": [
        ("University of Edinburgh", "PhD", "Computer Science", None, None),
        ("University of Bristol", "MEng", "Computer Science", None, None),
    ],
    "doctor_of_philosophy_comma.txt": [
        ("University of British Columbia", "Doctor of Philosophy", "Chemical Engineering", None, None),
        ("Zhejiang University", "Bachelor of Engineering", "Chemical Engineering", None, None),
    ],
    "certificate_in_field.txt": [
        ("UCLA Extension", "Certificate", "Full-Stack Web Development", None, None),
        ("College of Southern Nevada", "Associate of Applied Science", "Information Technology", None, None),
    ],
    # a field wrapped at "and": its second half opens the next line
    "degree_field_wrapped_and.txt": [
        (
            "Massachusetts Institute of Technology",
            "Doctor of Philosophy",
            "Electrical Engineering and Computer Science",
            None,
            None,
        ),
    ],
    # a program name and no degree word: the program is the field of study
    "bootcamp_program_name.txt": [
        ("Flatiron School", None, "Software Engineering Immersive", None, None),
        ("DePaul University", "Bachelor of Arts", "Hospitality Management", None, None),
    ],
    "bootcamp_program_below_school.txt": [
        ("Hack Reactor", None, "Software Engineering Immersive", None, None),
        ("Portland State University", "Bachelor of Science", "Chemistry", None, None),
    ],
}

# (cert_name, issuer)
CERTIFICATIONS = {
    "certification_issuer_comma.txt": [
        ("CFA Level I", "CFA Institute"),
        ("AWS Certified Cloud Practitioner", "Amazon Web Services"),
    ],
}

# (title, issuer, year)
AWARDS = {
    "award_title_org_year.txt": [
        ("NSF Graduate Research Fellowship", "National Science Foundation", 2022),
        ("Best Paper Award", "NeurIPS Workshop", 2021),
    ],
}

# (title, organization, bullets)
LEADERSHIP = {
    "leadership_title_org_below.txt": [
        ("President", "National Society of Black Engineers", ["Organized a career fair with 25 employers"]),
    ],
}


def _read(name: str):
    parsed = parse_resume((FIXTURES / name).read_text())
    assert parsed is not None
    return parsed


@pytest.mark.parametrize("name", EDUCATION)
def test_education(name):
    got = [(e.institution, e.degree, e.field_of_study, e.gpa, e.gpa_scale) for e in _read(name).education]
    assert got == EDUCATION[name]


@pytest.mark.parametrize("name", CERTIFICATIONS)
def test_certifications(name):
    assert [(c.cert_name, c.issuer) for c in _read(name).certifications] == CERTIFICATIONS[name]


@pytest.mark.parametrize("name", AWARDS)
def test_awards(name):
    got = [(a.title, a.issuer, a.date.year if a.date else None) for a in _read(name).awards]
    assert got == AWARDS[name]


@pytest.mark.parametrize("name", LEADERSHIP)
def test_leadership(name):
    got = [
        (e.title, e.company_name, [b for b in (e.description or "").split("\n") if b])
        for e in _read(name).leadership
    ]
    assert got == LEADERSHIP[name]


DOUBLE_SPACED = """Sam  Seeker
631-555-0100  |  sam@example.com

Education

Stony  Brook  University |  Stony  Brook,  NY
Honors  B.S.  in  Computer  Science  |  GPA:  3.88  |  Dean's  List  6x  |  Expected  May  2027
Courses:  Algorithms,  Graph  Theory,  Data  Structures

Experience

Software  Engineer  Intern   May  2025  –  Aug  2025
Acme  Corp   New  York,  NY
•  Built  a  search  service  in  Python
"""


def test_a_pdf_with_two_spaces_between_all_words_keeps_the_whole_major():
    school = parse_resume(DOUBLE_SPACED).education[0]
    assert school.degree == "B.S."
    assert school.field_of_study == "Computer Science"


def test_a_pdf_with_two_spaces_between_all_words_keeps_its_wider_column_gaps():
    role = parse_resume(DOUBLE_SPACED).experience[0]
    assert role.start_date is not None
    assert "May" not in role.title


UNEVEN_GAPS = """Sam Rivera
sam@example.com

EDUCATION
Lakeside State University  Albany, NY
B.S. in Communication, Concentration in  Media &  Digital Culture Studies  May 2027
GPA: 3.45/4.00  | Relevant Coursework  : Film History, Media Law | Dean's List
"""


def test_a_gap_beside_a_joining_word_does_not_end_the_major():
    school = parse_resume(UNEVEN_GAPS).education[0]
    assert school.field_of_study == "Communication, concentration in Media & Digital Culture Studies"
    assert school.end_date is not None


@pytest.mark.parametrize("line", [
    "GPA: 3.45/4.00  | Relevant Coursework  : Film History, Media Law | Dean's List",
    "GPA: 3.45/4.00; Coursework: Film History, Media Law",
    "GPA: 3.45/4.00  Courses: Film History, Media Law",
])
def test_coursework_after_the_gpa_on_its_line_is_read(line):
    text = UNEVEN_GAPS.replace(UNEVEN_GAPS.splitlines()[-1], line)
    school = next(e for e in read(text)[0] if e.section.value == "education")
    assert school.coursework == ["Film History", "Media Law"]
    assert (float(school.gpa), float(school.gpa_scale)) == (3.45, 4.0)


def test_a_place_code_before_the_date_gap_stays_out_of_the_major():
    text = "EDUCATION\nLakeside State University  Bloomington, IN  May 2027\nB.S. in Economics  Honors College\n"
    assert parse_resume(text).education[0].field_of_study == "Economics"
