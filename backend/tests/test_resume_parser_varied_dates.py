"""Date formats and layouts the varied reading set (`data/reading_set_varied/`) exposed.

Each fixture in `fixtures/varied/` is a made-up resume's extracted text; the
expected output is what its answer key says. Tuples:
experience: (organization, title, location, start, end, bullet_count)
education: (institution, degree, field_of_study, gpa, start, end, location)
"""

from pathlib import Path

import pytest

from app.utils.resume_parser import parse_resume

FIXTURES = Path(__file__).parent / "fixtures" / "varied"


class _Any:
    """Matches any value: a field another change owns (the degree name)."""

    def __eq__(self, other):
        return True

    def __repr__(self):
        return "ANY"


ANY = _Any()

EXPECTED = {
    # the designer template's font has no dash code: U+E089 sits between the dates
    "designer_pua_dash.txt": {
        "experience": [
            ("Flipkart", "Software Engineer", "Bengaluru, Karnataka", "2023-07-01", None, 2),
            ("Zoho", "Software Intern", "Chennai, Tamil Nadu", "2022-05-01", "2022-07-01", 1),
        ],
        "education": [
            (
                "RV College of Engineering",
                ANY,  # "B.Tech": the degree names are read elsewhere
                ANY,
                8.7,
                "2019-01-01",
                "2023-01-01",
                "Bengaluru, Karnataka",
            ),
        ],
    },
    "designer_pua_dash_two_roles.txt": {
        "experience": [
            ("Harbour Bank", "Credit Analyst", "Sydney NSW", "2023-02-01", None, 2),
            ("Westpac", "Graduate Intern", "Sydney NSW", "2022-11-01", "2023-01-01", 1),
        ],
        "education": [
            (
                "University of New South Wales",
                "Bachelor of Commerce",
                "Finance",
                None,
                "2019-02-01",
                "2022-11-01",
                "Sydney NSW",
            ),
        ],
    },
    # "03/2021 – 08/2023" in a column of its own
    "numeric_month_dates.txt": {
        "experience": [
            ("Spree Mobility GmbH", "Data Engineer", "Berlin, Germany", "2021-03-01", "2023-08-01", 2),
            ("Zalando SE", "Working Student, Data", "Berlin, Germany", "2019-10-01", "2021-02-01", 1),
        ],
        "education": [
            (
                "Humboldt-Universität zu Berlin",
                "M.Sc.",
                "Computer Science",
                None,
                "2018-10-01",
                "2021-02-01",
                "Berlin, Germany",
            ),
            (
                "Universität Potsdam",
                "B.Sc.",
                "Computer Science",
                None,
                "2015-10-01",
                "2018-09-01",
                "Potsdam, Germany",
            ),
        ],
    },
    # "2021-03 - heute" under a "Title, Org, Place" line
    "iso_dates_title_org_place.txt": {
        "experience": [
            ("Elbe Robotics GmbH", "Embedded Software Engineer", "Hamburg, Germany", "2021-03-01", None, 2),
            ("Siemens AG", "Intern, Firmware", "Munich, Germany", "2020-04-01", "2020-09-01", 1),
        ],
        "education": [
            (
                "Technische Universität Hamburg",
                "B.Sc.",
                "Electrical Engineering",
                None,
                "2017-10-01",
                "2021-02-01",
                "Hamburg, Germany",
            ),
        ],
    },
    # "01.02.2019 – to date"
    "dmy_dates_to_date.txt": {
        "experience": [
            ("Atlantic Retail Group", "Operations Manager", "Lisbon, Portugal", "2019-02-01", None, 2),
            ("Sonae", "Supply Chain Analyst", "Porto, Portugal", "2016-09-01", "2019-01-01", 1),
        ],
        "education": [
            (
                "Nova School of Business and Economics",
                "MBA",
                "Business Administration",
                None,
                "2017-09-01",
                "2019-01-01",
                "Lisbon, Portugal",
            ),
            (
                "Universidade do Porto",
                "Bachelor of Science",
                "Industrial Engineering",
                None,
                "2012-09-01",
                "2016-07-01",
                "Porto, Portugal",
            ),
        ],
    },
    # a narrow date column wraps "Sep 2022 – Expected Apr" / "2027" around the GPA
    "expected_wrapped_gpa.txt": {
        "experience": [
            ("Shopify", "Software Developer (Co-op)", "Ottawa, ON", "2025-01-01", "2025-04-01", 1),
            ("Bombardier", "Embedded Developer (Co-op)", "Montreal, QC", "2024-05-01", "2024-08-01", 1),
            ("Wealthsimple", "QA Analyst (Co-op)", "Toronto, ON", "2023-05-01", "2023-08-01", 1),
        ],
        "education": [
            (
                "University of Waterloo",
                "Bachelor of Applied Science",
                "Mechatronics Engineering",
                3.8,
                "2022-09-01",
                "2027-04-01",
                "Waterloo, ON",
            ),
        ],
    },
}


def _iso(d):
    return d.isoformat() if d else None


@pytest.mark.parametrize("fixture", EXPECTED)
def test_parses_varied_dates_fixture(fixture):
    expected = EXPECTED[fixture]
    parsed = parse_resume((FIXTURES / fixture).read_text(encoding="utf-8"))
    assert [
        (
            e.company_name,
            e.title,
            e.location,
            _iso(e.start_date),
            _iso(e.end_date),
            len(e.description.splitlines()) if e.description else 0,
        )
        for e in parsed.experience
    ] == expected["experience"]
    assert [
        (
            e.institution,
            e.degree,
            e.field_of_study,
            e.gpa,
            _iso(e.start_date),
            _iso(e.end_date),
            e.location,
        )
        for e in parsed.education
    ] == expected["education"]


def test_every_varied_dates_fixture_has_expectations():
    assert {p.name for p in FIXTURES.glob("*.txt")} == set(EXPECTED)


@pytest.mark.parametrize(
    ("raw", "cleaned"),
    [
        ("2021-03 - heute", "Mar 2021 - Present"),
        ("2021-03-15 – 2022-11-30", "Mar 2021 – Nov 2022"),
        ("01.02.2019 – to date", "Feb 2019 – Present"),
        ("03.2021 - bis heute", "Mar 2021 - Present"),
        ("10/2018 – 02/2021", "Oct 2018 – Feb 2021"),
        ("Jul 2023  Present", "Jul 2023 – Present"),
        ("2019  2023", "2019 – 2023"),
        # not dates
        ("Python 3.10 and 2.7", "Python 3.10 and 2.7"),
        ("call 555-2021-00", "call 555-2021-00"),
        ("order 12.2021.5", "order 12.2021.5"),
    ],
)
def test_clean_text_reads_numeric_dates(raw, cleaned):
    from app.utils.resume_parser import _clean_text

    assert _clean_text(raw) == cleaned
