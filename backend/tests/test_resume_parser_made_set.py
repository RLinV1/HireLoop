"""Layouts the made-up reading set (`data/reading_set/`) exposed, one fixture each.

Same idea as `test_resume_parser.py`, kept apart so its table stays short:
each fixture is a made-up resume's extracted text, and the expected output is
what its answer key says (not what the parser first gave).
"""

from pathlib import Path

import pytest

from app.utils.resume_parser import parse_resume

FIXTURES = Path(__file__).parent / "fixtures" / "made_set"

# experience and leadership: (organization, title, location, start, end, bullet_count)
# projects: (name, technologies, start, end, url)
# education: (institution, degree, field_of_study, gpa, start, end, location)
# awards: (title, issuer, date)
EXPECTED = {
    # Word: "Title — Company" over "Place | Dates"
    "docx_title_dash_company_place_bar.txt": {
        "experience": [
            ("Fernway", "Product Design Intern", "Remote", "2026-05-01", "2026-08-01", 2),
            ("Quillstack", "Backend Engineer Intern", "San Francisco, CA", "2025-05-01", "2025-08-01", 2),
        ],
    },
    # Latex: the dash between two dates is lost in extraction ("Aug 2025  Current"),
    # and a project's year follows its tools
    "latex_dates_dash_lost.txt": {
        "education": [
            (
                "University of Cedar Falls",
                "B.A.",
                "Cognitive Science",
                3.86,
                None,
                "2028-05-01",
                "Cedar Falls, IA",
            ),
        ],
        "experience": [
            (
                "Systems and Networks Lab",
                "Undergraduate Researcher",
                "Albany, NY",
                "2025-08-01",
                None,
                2,
            ),
            (
                "Stratus Bank",
                "Cloud Infrastructure Intern",
                "Charlotte, NC",
                "2024-06-01",
                "2024-08-01",
                2,
            ),
            (
                "Brightline Health",
                "Frontend Developer Intern",
                "New York, NY",
                "2023-05-01",
                "2023-08-01",
                3,
            ),
        ],
        "projects": [
            ("Study Room Finder", ["Kotlin", "Firebase"], None, None, None),
            (
                "Line Following Robot",
                ["C++", "Arduino"],
                "2025-01-01",
                "2025-04-01",
                None,
            ),
            (
                "Course Planner",
                ["TypeScript", "Next.js", "PostgreSQL"],
                None,
                "2023-01-01",
                "courseplanner.example.com",
            ),
        ],
        "leadership": [("Robotics Club", "Treasurer", None, "2024-09-01", None, 1)],
        "awards": [("Best Design Award", "Product Design Society", "2024-01-01")],
    },
    # HTML export, no bullet glyphs or full stops: "Name | tools" lines start the projects
    "projects_bar_tools_no_bullets.txt": {
        "education": [
            (
                "Harbor City University",
                "B.S.",
                "Computer Engineering",
                3.42,
                "2023-08-01",
                "2027-05-01",
                "Baltimore, MD",
            ),
        ],
        "experience": [
            ("Academic Success Center", "Peer Tutor", None, "2025-08-01", None, 2),
            (
                "Granite Peak Capital",
                "Financial Analyst Intern",
                "Denver, CO",
                "2024-05-01",
                "2024-08-01",
                2,
            ),
        ],
        "projects": [
            (
                "Course Planner",
                ["TypeScript", "Next.js", "PostgreSQL"],
                None,
                None,
                "courseplanner.example.com",
            ),
            ("Study Room Finder", ["Kotlin", "Firebase"], None, None, None),
            ("Portfolio Optimizer", ["Python", "NumPy"], None, "2023-01-01", None),
        ],
        "leadership": [("Robotics Club", "Treasurer", None, "2024-09-01", None, 1)],
    },
    # a dated project's name line is no continuation of the bullet above it
    "projects_dated_bar_no_bullets.txt": {
        "projects": [
            (
                "Wind Turbine Blade Study",
                ["MATLAB", "SolidWorks"],
                "2025-01-01",
                "2025-04-01",
                None,
            ),
            (
                "Study Room Finder",
                ["Kotlin", "Firebase"],
                "2025-01-01",
                "2025-04-01",
                None,
            ),
        ],
    },
    # Plain-mode text has no PDF gap, so "Eastgate College Albany, NY" must not
    # read "College Albany" as the city
    "company_place_no_gap.txt": {
        "education": [
            (
                "Eastgate College",
                "Bachelor of Science",
                "Computer Science",
                3.71,
                "2023-08-01",
                "2027-05-01",
                "Albany, NY",
            ),
        ],
        "experience": [
            (
                "Acme Robotics",
                "Software Engineering Intern",
                "Boston, MA",
                "2026-05-01",
                "2026-08-01",
                2,
            ),
            (
                "Systems and Networks Lab",
                "Undergraduate Researcher",
                "Albany, NY",
                "2025-05-01",
                "2025-08-01",
                2,
            ),
            (
                "Bluefin Logistics",
                "Data Engineering Intern",
                "Miami, FL",
                "2024-06-01",
                "2024-08-01",
                1,
            ),
        ],
        "leadership": [
            (
                "Harbor Food Pantry",
                "Volunteer Coordinator",
                "Baltimore, MD",
                "2024-09-01",
                None,
                1,
            )
        ],
    },
    # Dates on the left: "Aug. 2025 - Current  Title, Company", a place before the
    # first bullet, a year before a project's name and before an award
    "dates_left_title_comma_company.txt": {
        "education": [
            (
                "University of Cedar Falls",
                "Bachelor of Science",
                "Computer Engineering",
                None,
                "2023-08-01",
                "2027-05-01",
                "Cedar Falls, IA",
            ),
        ],
        "experience": [
            ("Academic Success Center", "Peer Tutor", None, "2025-08-01", None, 2),
            (
                "Stratus Bank",
                "Cloud Infrastructure Intern",
                "Charlotte, NC",
                "2024-06-01",
                "2024-08-01",
                2,
            ),
            (
                "Acme Robotics",
                "Software Engineering Intern",
                "Boston, MA",
                "2023-05-01",
                "2023-08-01",
                2,
            ),
        ],
        "projects": [
            ("Election Data Explorer", ["R", "SQL"], "2025-01-01", "2025-04-01", None),
            ("Line Following Robot", ["C++", "Arduino"], None, None, None),
            (
                "Budget Buddy",
                ["React", "Firebase"],
                None,
                "2023-01-01",
                "github.com/lahmadi/budget-buddy",
            ),
        ],
        "leadership": [
            (
                "Harbor Food Pantry",
                "Volunteer Coordinator",
                "Baltimore, MD",
                "2024-09-01",
                None,
                1,
            )
        ],
        "awards": [
            ("National Merit Finalist", None, "2025-01-01"),
            ("Merit Scholarship", "University of Cedar Falls", "2025-05-01"),
        ],
    },
    # the date column is narrow: "Sept. 2024 - Expected May" / "2028  B.S. in ..."
    "dates_left_wrapped_date_column.txt": {
        "education": [
            (
                "Westbrook University",
                "B.S.",
                "Computer Science",
                None,
                "2024-09-01",
                "2028-05-01",
                "Austin, TX",
            ),
        ],
        "experience": [
            ("Academic Success Center", "Peer Tutor", None, "2025-08-01", None, 2),
            (
                "Torrent Pumps",
                "Mechanical Engineering Co-op",
                "Milwaukee, WI",
                "2024-06-01",
                "2024-08-01",
                2,
            ),
        ],
        "projects": [
            (
                "Campus Transit Map",
                ["JavaScript", "Node.js", "MongoDB"],
                "2025-01-01",
                "2025-04-01",
                None,
            ),
            ("Habit Garden", ["Swift"], None, None, None),
            ("Wind Turbine Blade Study", ["MATLAB", "SolidWorks"], None, None, None),
        ],
        "leadership": [
            (
                "Harbor Food Pantry",
                "Volunteer Coordinator",
                "Baltimore, MD",
                "2024-09-01",
                None,
                1,
            )
        ],
        "awards": [
            ("Dean's List", "Westbrook University", "2025-01-01"),
            ("Merit Scholarship", "Westbrook University", "2025-01-01"),
        ],
    },
    # Latex: "Title, Company – City, ST  Dates", and "Captain, Club Soccer  Dates" with no place
    "title_comma_org_dates_right.txt": {
        "education": [
            (
                "Riverside State University",
                "Bachelor of Arts",
                "Cognitive Science",
                None,
                "2023-09-01",
                "2027-05-01",
                "Riverside, CA",
            ),
        ],
        "experience": [
            (
                "Northwind Analytics",
                "Machine Learning Intern",
                "Seattle, WA",
                "2026-06-01",
                "2026-08-01",
                2,
            ),
            (
                "Pocketwise",
                "iOS Developer Intern",
                "Los Angeles, CA",
                "2025-05-01",
                "2025-08-01",
                2,
            ),
        ],
        "projects": [
            (
                "Campus Transit Map",
                ["JavaScript", "Node.js", "MongoDB"],
                "2025-01-01",
                "2025-04-01",
                None,
            ),
            (
                "Portfolio Optimizer",
                ["Python", "NumPy"],
                "2025-01-01",
                "2025-04-01",
                None,
            ),
            ("Habit Garden", ["Swift"], None, None, None),
        ],
        "leadership": [
            ("First-Gen Scholars Program", "Mentor", None, "2024-09-01", None, 1),
            ("Club Soccer", "Captain", None, "2024-09-01", None, 1),
        ],
        "certifications": [("Google Data Analytics Certificate", "Google")],
    },
    # A sidebar column: the degree, the coursework and each award wrap over lines
    "narrow_column_wraps.txt": {
        "education": [
            (
                "Eastgate College",
                "B.S.",
                "Computer Engineering",
                3.8,
                None,
                "2028-05-01",
                "Albany, NY",
            ),
        ],
        "awards": [
            ("Undergraduate Research Award", "College of Engineering", "2024-01-01"),
            ("Dean's List", "Eastgate College", "2025-05-01"),
        ],
        "education_text": [
            "Relevant Coursework: Econometrics, Computer Architecture, Algorithms, Human-Computer Interaction"
        ],
    },
    # the same column: a date range over three lines, and a hyphen at a line's end
    "narrow_column_wraps_range.txt": {
        "education": [
            (
                "Eastgate College",
                "Bachelor of Science",
                "Computer Science",
                3.71,
                "2023-08-01",
                "2027-05-01",
                "Albany, NY",
            ),
        ],
        "leadership": [
            (
                "Harbor Food Pantry",
                "Volunteer Coordinator",
                "Baltimore, MD",
                "2024-09-01",
                None,
                1,
            )
        ],
        "awards": [
            ("Dean's List", "Eastgate College", "2024-01-01"),
            ("Undergraduate Research Award", "College of Engineering", "2024-12-01"),
        ],
        "bullets": [
            "Scheduled 60 volunteers a month and set up a sign-up sheet that cut no-shows in half"
        ],
    },
    # Chrome prints the right-aligned year with no space after the last tool
    "projects_year_glued.txt": {
        "projects": [
            (
                "Campus Transit Map",
                ["JavaScript", "Node.js", "MongoDB"],
                None,
                "2023-01-01",
                None,
            ),
            ("Line Following Robot", ["C++", "Arduino"], None, "2024-01-01", None),
        ],
    },
}


def _iso(d):
    return d.isoformat() if d else None


def _bullet_count(description):
    return len(description.splitlines()) if description else 0


@pytest.mark.parametrize("fixture", EXPECTED)
def test_parses_made_set_fixture(fixture):
    expected = EXPECTED[fixture]
    parsed = parse_resume((FIXTURES / fixture).read_text(encoding="utf-8"))
    if "education" in expected:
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
    for name in ("experience", "leadership"):
        if name in expected:
            assert [
                (
                    e.company_name,
                    e.title,
                    e.location,
                    _iso(e.start_date),
                    _iso(e.end_date),
                    _bullet_count(e.description),
                )
                for e in getattr(parsed, name)
            ] == expected[name]
    if "projects" in expected:
        assert [
            (
                p.project_name,
                p.technologies,
                _iso(p.start_date),
                _iso(p.end_date),
                p.url,
            )
            for p in parsed.projects
        ] == expected["projects"]
    if "education_text" in expected:
        assert [e.description for e in parsed.education] == expected["education_text"]
    if "bullets" in expected:
        assert [
            b for e in parsed.leadership for b in e.description.splitlines()
        ] == expected["bullets"]
    if "certifications" in expected:
        assert [(c.cert_name, c.issuer) for c in parsed.certifications] == expected[
            "certifications"
        ]
    if "awards" in expected:
        assert [(a.title, a.issuer, _iso(a.date)) for a in parsed.awards] == expected[
            "awards"
        ]


def test_every_made_set_fixture_has_expectations():
    assert {p.name for p in FIXTURES.glob("*.txt")} == set(EXPECTED)
