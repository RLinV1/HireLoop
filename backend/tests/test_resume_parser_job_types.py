import pytest

from app.utils.resume_parser import parse_resume, section_of


def schools(text):
    return [(e.institution, e.degree, e.field_of_study, e.location, str(e.end_date)[:7])
            for e in parse_resume("Education\n" + text).education]


def jobs(text):
    return [(e.title, e.company_name, e.location) for e in parse_resume("Experience\n" + text).experience]


@pytest.mark.parametrize(("line", "section"), [
    ("LEGAL EXPERIENCE", "experience"),
    ("Student Teaching Experience", "experience"),
    ("Student Teaching", "experience"),
    ("Military Service", "experience"),
    ("Clinical Rotations", "experience"),
    ("Practicum", "experience"),
    ("Healthcare Experience", "experience"),
    ("Bar Admissions", "certifications"),
    ("Licensure", "certifications"),
    ("HONOURS", "awards"),
    ("Licensure & Certifications", "certifications"),
])
def test_headings_of_other_job_types(line, section):
    assert section_of(line) == section


def test_schools_written_on_one_line_keep_their_own_names():
    assert schools(
        "Ph.D. in Chemistry, Lakeside University, 2021 – 2026 (expected)\n"
        "Advisor: Dr. Ana Ruiz\n"
        "M.S. in Chemistry, Lakeside University, 2019 – 2021\n"
        "B.S. in Biology, Harbor College, Boston, MA  2015 – 2019\n"
    ) == [
        ("Lakeside University", "Ph.D.", "Chemistry", None, "2026-01"),
        ("Lakeside University", "M.S.", "Chemistry", None, "2021-01"),
        ("Harbor College", "B.S.", "Biology", "Boston, MA", "2019-01"),
    ]


def test_a_college_inside_the_university_is_no_school_of_its_own():
    assert schools(
        "Lakeside University  Albany, NY\n"
        "M.S. in Data Science, College of Engineering  May 2027\n"
        "B.S. in Mathematics, College of Arts and Sciences  May 2025\n"
    ) == [
        ("Lakeside University", "M.S.", "Data Science", "Albany, NY", "2027-05"),
        ("Lakeside University", "B.S.", "Mathematics", "Albany, NY", "2025-05"),
    ]


def test_the_school_under_its_degree():
    assert schools(
        "Master of Science in Nursing (MSN)  May 2026\n"
        "Lakeside University, Albany, NY\n"
        "GPA: 3.65\n"
        "Bachelor of Science in Nursing (BSN)  May 2023\n"
        "Harbor College, Boston, MA\n"
    ) == [
        ("Lakeside University", "Master of Science", "Nursing", "Albany, NY", "2026-05"),
        ("Harbor College", "Bachelor of Science", "Nursing", "Boston, MA", "2023-05"),
    ]


@pytest.mark.parametrize("line", [
    "Harbor College, B.S. in Business, 2022",
    "Harbor College | B.S. in Business | 2022",
    "Harbor College  Class of 2022\nB.S. in Business",
    "Harbor College\nB.S. in Business, 2022",
    "Harbor College\nB.S. in Business\nExpected 2022",
])
def test_a_graduation_year_alone(line):
    school = parse_resume("Education\n" + line + "\n").education
    assert [(e.institution, e.degree, e.field_of_study, str(e.end_date), e.year_only) for e in school] == [
        ("Harbor College", "B.S.", "Business", "2022-01-01", ["end_date"])]


def test_two_schools_with_a_year_alone():
    assert schools(
        "Lakeside University Online, M.S., Supply Chain Management, 2027 (In Progress)\n"
        "Harbor College, B.S., Business, 2022\n"
    ) == [
        ("Lakeside University Online", "M.S.", "Supply Chain Management", None, "2027-01"),
        ("Harbor College", "B.S.", "Business", None, "2022-01"),
    ]


@pytest.mark.parametrize(("line", "degree", "field"), [
    ("Juris Doctor", "Juris Doctor", None),
    ("J.D.", "J.D.", None),
    ("Doctor of Medicine (M.D.)", "Doctor of Medicine", None),
    ("Associate of Applied Science (A.A.S.), HVAC Technology", "Associate of Applied Science", "HVAC Technology"),
    ("A.A.S. in Dental Hygiene", "A.A.S.", "Dental Hygiene"),
    ("Master of Social Work (MSW)", "Master of Social Work", None),
    ("Master of Business Administration, Concentration in Finance", "Master of Business Administration", "Finance"),
])
def test_graduate_and_career_degrees(line, degree, field):
    assert schools(f"Lakeside University  Albany, NY\n{line}  May 2026\n") == [
        ("Lakeside University", degree, field, "Albany, NY", "2026-05")]


@pytest.mark.parametrize(("text", "job"), [
    ("Lifeguard, Town of Troy Pool\nSummer 2024\n• Watched a pool\n", ("Lifeguard", "Town of Troy Pool", None)),
    ("Research Assistant  Lakeside Memory Lab\nSeptember 2025 – Present  Albany, NY\n• Ran tests\n",
     ("Research Assistant", "Lakeside Memory Lab", "Albany, NY")),
    ("Graduate Research Assistant, Ruiz Lab, Lakeside University, 2021 – Present\n• Made catalysts\n",
     ("Graduate Research Assistant", "Ruiz Lab, Lakeside University", None)),
    ("Software Engineer, Backend\nJune 2024 – Present\n• Built an API\n",
     ("Software Engineer, Backend", "Software Engineer, Backend", None)),
])
def test_roles_with_their_employer_beside_them(text, job):
    assert jobs(text) == [job]


def test_a_season_after_a_bar_starts_a_role():
    assert [j[0] for j in jobs(
        "Student Teacher, Maple Elementary School, Troy, NY | Jan 2026 – May 2026\n• Taught reading\n"
        "Camp Counselor, Pine Lake Camp, Lake George, NY | Summer 2024\n• Led groups\n"
    )] == ["Student Teacher", "Camp Counselor"]


def test_a_semester_abroad_is_a_line_of_its_school():
    school, = parse_resume(
        "Education\nLakeside University  Class of 2027\nB.A. Psychology  GPA 3.8\n"
        "Study Abroad: University of Seville, Spain  Spring 2026\n").education
    assert (school.institution, school.degree, float(school.gpa), school.end_date.year) == (
        "Lakeside University", "B.A.", 3.8, 2027)
    assert school.description.startswith("Study Abroad: University of Seville")


def test_an_award_with_a_year_is_no_school():
    assert len(schools("Harbor College  Boston, MA\nB.S. in Biology  May 2024\nBest Thesis Prize, Harbor College, 2024\n")) == 1


def test_a_school_and_its_place_before_a_dash():
    assert schools("Harbor College, Boston, MA — B.A. in History (Sep 2012 – Jun 2016)\n") == [
        ("Harbor College", "B.A.", "History", "Boston, MA", "2016-06")]


def test_programs_over_their_schools_with_no_degree_word():
    assert [(e.institution, e.end_date.year) for e in parse_resume(
        "Education\nDoctor of Pharmacy (PharmD) Candidate    2027\nLakeside University College of Pharmacy, Albany, NY\n"
        "Pre-Pharmacy Studies    2021 - 2023\nHarbor College, Boston, MA\n").education
    ] == [("Lakeside University College of Pharmacy", 2027), ("Harbor College", 2023)]


def test_latin_honors_after_the_year_are_the_schools_honors():
    school, = parse_resume("Education\nB.A. in Architecture, Harbor College, 2023, summa cum laude\n").education
    assert (school.institution, school.field_of_study, school.honors, school.end_date.year) == (
        "Harbor College", "Architecture", "summa cum laude", 2023)


def test_a_date_in_brackets_starts_a_role():
    assert jobs("Social Media Intern, Bright Agency, Boston, MA (Summer 2024)\n• Grew followers\n"
                "Server, The Blue Plate, Boston, MA (2021-2024)\n• Served guests\n") == [
        ("Social Media Intern", "Bright Agency", "Boston, MA"), ("Server", "The Blue Plate", "Boston, MA")]


def test_a_graduation_date_before_the_gpa():
    assert schools("Harbor College, Boston, MA\nB.S. in Marketing\nGraduated May 2025, GPA 3.6\n") == [
        ("Harbor College", "B.S.", "Marketing", "Boston, MA", "2025-05")]


def test_a_degree_with_no_field_beside_its_school():
    assert schools("M.Arch, Lakeside University, 2026\n") == [("Lakeside University", "M.Arch", None, None, "2026-01")]


def test_a_graduation_year_before_2000():
    assert schools("Harbor College, B.A. in English, 1998\n") == [("Harbor College", "B.A.", "English", None, "1998-01")]


def test_a_season_in_a_bullets_brackets_keeps_its_words():
    role, = parse_resume("Experience\nTutor, Harbor College  May 2024\n• Ran the writing camp (Summer 2024)\n").experience
    assert role.description == "Ran the writing camp (Summer 2024)"
