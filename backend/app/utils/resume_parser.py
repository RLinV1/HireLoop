import itertools
import json
import re
from dataclasses import dataclass
from datetime import date
from pathlib import Path

import ftfy  # fix broken unicode

from app.models.dto import (
    Award,
    Certification,
    Education,
    Experience,
    OtherSection,
    ParsedResume,
    Project,
    Skill,
)

# Constants
MONTH_MAP = {
    "jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5, "jun": 6,
    "jul": 7, "aug": 8, "sep": 9, "oct": 10, "nov": 11, "dec": 12,
}

# "Aug. 2024" as well as "Aug 2024": Jake's template, and so HireLoop's own
# PDFs, end a short month in a period, and without it a re-uploaded HireLoop
# resume read "Acme Corp Aug." as the company and January as the month
MONTH = r'(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?'

YEAR = r'(\d{4})'

# REGEX
DATE_RANGE_RE = re.compile(
    rf'(?:({MONTH})\s+)?{YEAR}\s*(?:[–\-—]|\bto\b)\s*(Present|Current|Now|(?:({MONTH})\s+)?{YEAR})',
    re.IGNORECASE,
)
# "Expected May 2027", "Expected Graduation: May 2027", "Anticipated Grad Date May 2027"
EXPECTED_RE = re.compile(
    rf'(?:Expected|Anticipated)(?:\s+(?:Graduation|Grad\.?)(?:\s+Date)?)?\s*:?\s*(?:({MONTH})\s+{YEAR}|((?:19|20)\d{{2}})(?!\d))',
    re.IGNORECASE,
)
# "Aug 2022 – Expected May 2026": a start before an Expected end. Before,
# the Expected end alone was read and the school lost its start date.
EXPECTED_START_RE = re.compile(
    rf'(?:({MONTH})\s+)?{YEAR}\s*(?:[–\-—]|\bto\b)\s*(?=(?:Expected|Anticipated)\b)',
    re.IGNORECASE,
)
# Bare "Month Year" ending a line or a "|" field — no range, no "Expected"
BARE_DATE_RE = re.compile(rf'({MONTH})\s+{YEAR}\s*(?=\||$|\)\s*$|,\s*GPA\b)', re.IGNORECASE | re.MULTILINE)
# "Jun-Aug 2026": two months, one year. Whole month names only, so
# "Marketing - May 2026" is no range.
_MONTH_NAME = (r'(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|'
               r'Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?')
_SAME_YEAR_RANGE_RE = re.compile(rf'\b({_MONTH_NAME})\s*[–\-—]\s*({_MONTH_NAME})\s+(\d{{4}})\b', re.IGNORECASE)
# " - " between fields: "Company - Title - Dates" on one line
DASH_FIELDS_RE = re.compile(r'\s+[–—-]\s+')
# "Minor in Writing & Rhetoric", "Minor: Mathematics", ending at a field's end
MINOR_RE = re.compile(r'\bMinors?\s*(?:in\b|:)\s*(.+?)(?=\s{2,}|\s*\||\s*;|\s+[–—-]\s|\s*\bGPA\b|\n|$)', re.IGNORECASE)

# Section headings, from career-center guides (KAN-348). One term is one
# section's name; a heading is terms joined by "&" or "and", and may end in
# any one word ("Skills & Abilities"). The first term decides the section
# (`_section_name`). A heading the parser does not know is no section: its
# text joins the section above it, which made a lab and a paper read as
# schools.
_PREFIX = (
    r'(?:Work|Professional|Research|Relevant|Related|Career\s+Related|Additional|Other|'
    r'Internship|Technical|Engineering|Industry|Teaching|Clinical|Freelance|Academic|'
    r'Volunteer|Leadership|Management|Software|Previous|Selected|Legal|Student\s+Teaching|Field|'
    r'Healthcare|Medical|Nursing|Military|Business|Sales|Customer\s+Service|Hospitality|Accounting|Finance)'
)
_TERM = (
    r'(?:'
    # jobs and lab roles
    rf'(?:{_PREFIX}\s+(?:&|and)\s+)?(?:{_PREFIX}\s+)?Experiences?|'
    r'Internships?|Employment(?:\s+History)?|(?:Work|Career)\s+History|Professional\s+Background|Research|'
    r'Academic\s+(?:Appointments|Positions)|'
    r'(?:Clinical|Nursing|Medical)\s+Rotations?|Clinicals|Practicums?|Student\s+Teaching|Military\s+Service|'
    # papers, which import keeps as projects
    r'(?:(?:Research|Selected)\s+)?Publications?|Papers|(?:Conference\s+)?Presentations|Patents|'
    # clubs, activities and volunteering; "Leadership Activities" has no "&"
    # between its words, and was no heading until KAN-263
    r'(?:(?:Campus|Student|Community)\s+)?Leadership'
    r'(?:\s+(?:Activities|Roles?|Positions?|Involvement))?|'
    r'Extracurricular\s+Activities|Extracurriculars|'
    r'(?:Campus|Community|Athletic)\s+Involvement|Involvement|Activities|'
    r'Volunteer(?:ing|\s+Work)?|Community\s+(?:Service|Engagement)|'
    r'(?:Professional\s+)?(?:Affiliations|Memberships)|(?:Student\s+)?Organizations|Athletics|'
    r'Education|Educational\s+(?:Background|Qualifications)|Academic\s+(?:Background|Qualifications)|'
    r'(?:Professional\s+)?Training|(?:Relevant\s+)?Coursework|Relevant\s+Courses|'
    r'(?:(?:Personal|Academic|Technical|Engineering|University|Course|Related\s+Course|'
    r'Selected|Side|Research|Software|Independent|Class)\s+)?Projects?|Portfolio|Hackathons|'
    r'(?:Technical\s+|Core\s+)?Skills(?:\s+Summary)?|Technologies|Technical\s+Proficiencies|'
    r'(?:Core\s+)?Competencies|(?:Programming\s+)?Languages|Tools|'
    r'(?:Professional\s+)?Certifications?|Certificates|Licen[cs]es|Licensure|Bar\s+Admissions?|'
    r'Awards?|Honou?rs?|Achievements|Scholarships|Recognition|Grants?|Fellowships|'
    # found but not saved
    r'(?:Professional\s+)?Summary|Summary\s+of\s+Qualifications|Qualifications|'
    r'(?:Career\s+)?Objective|Profile|About\s+Me|Interests|Hobbies|'
    r'Additional\s+Information|References|Other'
    r')'
)
SECTION_RE = re.compile(rf'{_TERM}(?:\s+(?:&|and)\s+{_TERM})*(?:\s+(?:&|and)\s+\w+)?', re.IGNORECASE)
# "Modules:" (the UK) and "Units:" (Kenya, Australia) list courses too
COURSEWORK_RE = re.compile(r'(?:Relevant\s+|Key\s+|Core\s+)?(?:Coursework|Courses|Modules)\b|Units(?=\s*:)', re.IGNORECASE)
# "E X P E R I E N C E": one letter at a time, words two spaces apart
_SPACED_RE = re.compile(r'[A-Za-z](?: [A-Za-z&])+(?:\s{2,}[A-Za-z](?: [A-Za-z&])+)*')

# "GPA: 3.81/4.00" gives the scale too
GPA_RE = re.compile(r'GPA[:\s]*(\d+(?:\.\d+)?)(?:\s*/\s*(\d+(?:\.\d+)?))?', re.IGNORECASE)
# "Major GPA: 3.95/4.00", "GPA: 3.95/4.00 (Major)": the major's GPA alone
_MAJOR_BEFORE_RE = re.compile(r"\b(?:major|in-major|departmental|department)(?:'s)?[\s-]*$", re.IGNORECASE)
_MAJOR_AFTER_RE = re.compile(r"\s*\(\s*(?:in\s+)?(?:the\s+)?major\s*\)", re.IGNORECASE)


def gpa_matches(text: str) -> list[tuple[re.Match[str], str | None]]:
    """Each GPA in `text`, with its line as written when it is a major's GPA
    ("Major GPA: 3.95/4.00"), else None. The entry's GPA is the cumulative
    one, which a form's "GPA" asks for; a major's stays a line of its own and
    never fills it. The first GPA found filled it until KAN-813, so "Major
    GPA: 3.95 | Cumulative GPA: 3.72" saved 3.95 and lost the other."""
    out: list[tuple[re.Match[str], str | None]] = []
    for m in GPA_RE.finditer(text):
        label = _MAJOR_BEFORE_RE.search(text, max(0, m.start() - 20), m.start())
        after = _MAJOR_AFTER_RE.match(text, m.end())
        if label or after:
            start, end = label.start() if label else m.start(), after.end() if after else m.end()
            out.append((m, " ".join(text[start:end].split())))
        else:
            out.append((m, None))
    return out


def major_gpas(text: str) -> list[str]:
    """The major GPAs in `text`, each as written."""
    return [line for _, line in gpa_matches(text) if line]


# Honors a degree carries, written after the major: "Computer Science,
# Honors", "..., magna cum laude"
DEGREE_HONOR_RE = re.compile(
    r"(?:with\s+)?(?:(?:highest|high)\s+)?hono(?:u)?rs(?:\s+program)?|(?:(?:summa|magna)\s+)?cum\s+laude",
    re.IGNORECASE,
)
_HONOR_AFTER_FIELD_RE = re.compile(rf",\s*({DEGREE_HONOR_RE.pattern})\b(?!\s*:)", re.IGNORECASE)


# A degree said only by its level ("Bachelor's", "a master's degree"): it
# names no subject (Bachelor of Science, of Arts), so no resume prints it as
# the degree. The Apply import leaves such a degree empty, and intake asks
# which one it is (KAN-812).
_DEGREE_LEVEL_RE = re.compile(
    r"(?:an?\s+)?(?:bachelor|master|associate|doctorate|doctoral|undergraduate|graduate)(?:'s|’s|s)?(?:\s+degree)?",
    re.IGNORECASE,
)


def is_degree_level(text: str | None) -> bool:
    """Whether a degree names only its level ("Bachelor's", "a master's
    degree", "Doctorate"), not the degree ("Bachelor of Science", "B.S.")."""
    if not text:
        return False
    return _DEGREE_LEVEL_RE.fullmatch(" ".join(text.split()).rstrip(".")) is not None


# "BSc (Hons)": the UK's mark stays in the degree's name
_HONS = r'(?:\s*\(Hons\.?\))?'
# "Doctor of Philosophy", or one subject word or two ("Doctor of Physical Therapy")
_DOCTOR_OF = r'Doctor\s+of\s+(?:Philosophy|(?-i:[A-Z][A-Za-z]*(?:\s+[A-Z][A-Za-z]*)?))'
# "Certificate in Web Development" is a degree line; a bare "Certificate" is not
_CERTIFICATE = r'(?:(?:Graduate|Professional)\s+)?Certificate(?=\s+in\s)'

# Degrees outside the US: India's and Pakistan's B.E., the UK's B.Ed. and
# LL.B., B.Pharm., B.Com.; and the words other countries use (a Diploma,
# Licenciatura, Licence, Bacharelado, Laurea). "B.E." needs its dots, or "be"
# would count (held-out set, 2026-12-11)
_WORLD_ABBR = r'B\.E\.|B\.?Ed\.?|M\.?Ed\.?|B\.?Com\.?|M\.?Com\.?|LL\.?B\.?|LL\.?M\.?|B\.?Pharm\.?|Pharm\.?D\.?|B\.?Arch\.?|M\.?Arch\.?|M\.?P\.?H\.?|B\.?S\.?N\.?|M\.?S\.?N\.?'
_CAREER_ABBR = (r'J\.?D\.?|M\.D\.|D\.?N\.?P\.?|D\.?D\.?S\.?|D\.?V\.?M\.?|Ed\.?D\.?|A\.?A\.?S\.?|'
                r'M\.?S\.?W\.?|M\.?P\.?A\.?|M\.?Acc\.?')
_WORLD_WORDS = r'(?:Postgraduate\s+|Graduate\s+|Advanced\s+)?Diploma|Licenciatura|Licence|Bacharelado|Laurea'

DEGREE_RE = re.compile(
    # A.A./A.S. need the dot, or the word "as" would count as a degree
    r'\b((?:' + _CAREER_ABBR + r'|B\.?S\.?|B\.?A\.?|M\.?S\.?|M\.?A\.?|A\.A\.?|A\.S\.?|Ph\.?D\.?|'
    r'B\.?Sc\.?|M\.?Sc\.?|B\.?Eng\.?|M\.?Eng\.?|B\.?B\.?A\.?|M\.?B\.?A\.?|B\.?F\.?A\.?|M\.?F\.?A\.?|'
    r'B\.?Tech\.?|M\.?Tech\.?|' + _WORLD_ABBR + r'|Juris\s+Doctor|' + _WORLD_WORDS + '|' + _DOCTOR_OF + r'|' + _CERTIFICATE + r'|'
    # the whole "Bachelor of Science" or "Bachelor of Computer Science", not
    # just "Bachelor": up to three capitalized words after "of", case
    # sensitive inside, so "in" ends it
    r"(?:Bachelor|Master|Associate)(?:'?s)?(?:\s+of\s+(?-i:[A-Z][A-Za-z]*(?:\s+[A-Z][A-Za-z]*){0,2}))?|"
    r'Doctorate|(?:High\s+School\s+)?Diploma|GED)' + _HONS + r')'
    # not \b: after "B.S." the next character is a space, and a word
    # boundary cannot fall between "." and a space, so the match backed up
    # to "B.S" and every abbreviated degree lost its last period
    r'(?!\w)',
    re.IGNORECASE,
)
INSTITUTION_RE = re.compile(r'\b(?:University|College|School|Institute|Academy)\b', re.IGNORECASE)
DEGREE_FIELD_RE = re.compile(
    r'\b(?:(?P<abbr>' + _CAREER_ABBR + r'|B\.?S\.?|B\.?A\.?|M\.?S\.?|M\.?A\.?|A\.A\.?|A\.S\.?|Ph\.?D\.?|B\.?Sc\.?|M\.?Sc\.?|'
    r'B\.?Eng\.?|M\.?Eng\.?|B\.?B\.?A\.?|M\.?B\.?A\.?|B\.?F\.?A\.?|M\.?F\.?A\.?|B\.?Tech\.?|M\.?Tech\.?|'
    + _WORLD_ABBR + r')(?!\w)|' + _WORLD_WORDS + r'|'
    r"(?:Bachelor|Master|Associate)(?:'?s)?(?:\s+of\s+(?-i:[A-Z][A-Za-z]*(?:\s+[A-Z][A-Za-z]*){0,2}))?|"
    r'Doctor\s+of\s+Philosophy|' + _CERTIFICATE + r')'
    r'(?:\s+of\s+(?-i:[A-Z][A-Za-z]*(?:\s+[A-Z][A-Za-z]*){0,2}))?(?:\s+degree)?' + _HONS + r'(?:\s*\((?-i:[A-Z][A-Za-z.]{1,6})\))?' +
    # "PhD Candidate, Computer Science": the candidate is no field
    r'(?:\s+(?:Candidate|Student))?'
    # "B.S. in X", "B.S., X", "Bachelor's in X", and after an abbreviation
    # the field with nothing between: "B.S. Computer Science"
    # "Licenciatura en X", "Bacharelado em X": Spanish and Portuguese say "in" so
    r'(?:\s+(?:in|en|em)\s+|,\s*|(?(abbr)\s+(?=[A-Z])|(?!)))(?P<field>[^|;,\n]+)',
    re.IGNORECASE,
)
# "Specialization in AI/ML", "Concentration: Finance": kept after the major,
# as a minor is
SPECIALIZATION_RE = re.compile(
    r'\b(Specialization|Concentration|Emphasis)\s*(?:in\b|:)\s*(.+?)(?=\s{2,}|\s*\||\s*;|\s+[–—-]\s|\s*\bGPA\b|\n|$)',
    re.IGNORECASE,
)
# catch bullet points; a hyphen before a digit is a minus sign ("-20%"), not one
BULLET_RE = re.compile(r'^\s*(?:[•▪●◦·]|-(?!\d))\s*')
URL_RE = re.compile(r'https?://\S+|github\.com/\S+', re.IGNORECASE)
# a line that is only a domain and path: "courseplanner.example.com"
_BARE_LINK_RE = re.compile(r'(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|org|net|io|dev|app|ai|edu|me|co)(?:/\S*)?', re.IGNORECASE)

# ponytail: keyword list — add words as real resumes expose gaps
ROLE_KEYWORDS = re.compile(
    r'\b(?:Engineer|Developer|Intern|Co-?op|Manager|Director|Analyst|Designer|Architect|'
    r'Researcher|Fellow|Assistant|Associate|Lead|Senior|Junior|'
    r'Coordinator|Specialist|Consultant|Administrator|Scientist|'
    r'Officer|President|Head|Chief|Technician|Scribe|Support|'
    r'Advisor|Tutor|Representative|Operator|Strategist|'
    # a club's roles: "Chess Club – Treasurer" splits as "Company - Title"
    r'Treasurer|Secretary|Captain|Chair|Chairperson|Founder|Co-Founder|Mentor|'
    r'Volunteer|Organizer|Ambassador|Editor|Coach|Instructor|'
    # roles outside tech: "Roosevelt High School | Science Teacher" put the
    # school in the title (persona set, 2026-12-10)
    r'Teacher|Professor|Lecturer|Nurse|Accountant|Recruiter|Programmer|Writer|Paralegal|'
    r'Pharmacist|Therapist|Clerk|Cashier|Supervisor|Agent|Planner|Producer|Co-op|'
    # trades, care, law, the forces and the shop floor: "Team Leader, Van Dijk
    # Warenhuis" and "Electrical Apprentice, Bahari Power" kept their
    # employer in the title (held-out set, 2026-12-11)
    r'Leader|Apprentice|Trainee|Executive|Worker|Handler|Controller|Scholar|Postdoc|'
    r'Electrician|Mechanic|Inspector|Auditor|Owner|Lieutenant|Commander|Sergeant|'
    r'(?-i:Server)(?=\s*(?:[,|]|$))|Lifeguard|Bartender|Waiter|Waitress|Babysitter|Nanny|Caregiver|Aide|Driver|Stylist|'
    r'Referee|Dispatcher|Phlebotomist|Hygienist|Dietitian|Extern|Broker|Medic|'
    r'Receptionist|Bookkeeper|Attorney|Lawyer|Counsel|Physician|Midwife|Paramedic|'
    r'Librarian|Merchandiser|Barista|Chef|Cook|Foreman|Superintendent|Estimator|'
    r'Surveyor|Machinist|Welder|Plumber|Carpenter|Teller|Underwriter|Actuary|Economist|'
    r'Counsellor|Counselor|Psychologist|Interpreter|Translator|Journalist|Trainer|Educator|Generalist)\b',
    re.IGNORECASE,
)

# US state/territory codes for location detection (US only for now)
US_STATES = {
    "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
    "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
    "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
    "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
    "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY",
    "DC", "PR", "GU", "VI", "AS", "MP",
}
# Places written out after a PDF gap: "Stony Brook, New York", "Toronto, ON",
# "Incheon, South Korea". Only after the gap, where a right-aligned place
# sits; without one these words could be part of a name.
US_STATE_NAMES = {
    "Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado", "Connecticut", "Delaware",
    "Florida", "Georgia", "Hawaii", "Idaho", "Illinois", "Indiana", "Iowa", "Kansas", "Kentucky",
    "Louisiana", "Maine", "Maryland", "Massachusetts", "Michigan", "Minnesota", "Mississippi",
    "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire", "New Jersey", "New Mexico",
    "New York", "North Carolina", "North Dakota", "Ohio", "Oklahoma", "Oregon", "Pennsylvania",
    "Rhode Island", "South Carolina", "South Dakota", "Tennessee", "Texas", "Utah", "Vermont",
    "Virginia", "Washington", "West Virginia", "Wisconsin", "Wyoming", "Puerto Rico",
    "District of Columbia",
}
CA_PROVINCES = {"AB", "BC", "MB", "NB", "NL", "NS", "NT", "NU", "ON", "PE", "QC", "SK", "YT"}
COUNTRIES = {
    "USA", "United States", "Canada", "Mexico", "Brazil", "Argentina", "Chile", "Colombia", "Peru",
    "United Kingdom", "UK", "England", "Scotland", "Ireland", "France", "Germany", "Spain", "Portugal",
    "Italy", "Netherlands", "Belgium", "Switzerland", "Austria", "Denmark", "Sweden", "Norway",
    "Finland", "Poland", "Greece", "Turkey", "Israel", "United Arab Emirates", "UAE", "Saudi Arabia",
    "Qatar", "Egypt", "Nigeria", "Ghana", "Kenya", "South Africa", "India", "Pakistan", "Bangladesh",
    "Sri Lanka", "Nepal", "China", "Hong Kong", "Taiwan", "Japan", "South Korea", "Korea",
    "Singapore", "Malaysia", "Indonesia", "Philippines", "Thailand", "Vietnam", "Australia",
    "New Zealand",
}
# A place that is a city and a country at once ("Tuas Port Services, Singapore")
_CITY_STATES = r'Singapore|Hong Kong|Monaco|Luxembourg|Macau|Macao'
# Where a place has no PDF gap before it ("Atlantic Retail Group Lisbon,
# Portugal", "Flipkart Bengaluru, Karnataka", "Harbour Bank Sydney NSW"),
# `_extract_location` reads a one-word city only before one of these
INDIAN_STATES = {
    "Andhra Pradesh", "Assam", "Bihar", "Delhi", "Goa", "Gujarat", "Haryana", "Karnataka", "Kerala",
    "Madhya Pradesh", "Maharashtra", "Odisha", "Punjab", "Rajasthan", "Tamil Nadu", "Telangana",
    "Uttar Pradesh", "West Bengal",
}
AU_STATES = {"NSW", "VIC", "QLD", "SA", "TAS", "ACT", "NT"}
_PLACE_TAIL = "|".join(sorted(
    (re.escape(n) for n in INDIAN_STATES | COUNTRIES | CA_PROVINCES), key=len, reverse=True))
_GAPLESS_PLACE_RE = re.compile(
    rf"(?:^|\s)([A-Z][\w.'’-]*,\s*(?:{_PLACE_TAIL})|[A-Z][\w.'’-]*\s+(?:{'|'.join(sorted(AU_STATES))}))\s*$")
# City is 1-2 words (caps-initial, may contain periods/hyphens), then ", ST"
LOCATION_RE = re.compile(r'([A-Z][\w.\-]*(?:\s+[A-Z][\w.\-]*){0,1},\s*([A-Z]{2}))\s*$')

def parse_resume(raw_text: str) -> ParsedResume | None:
    """
    Split resume into sections and parse each section
    individually with specific parsers
    """
    text = _clean_text(raw_text)
    headings: dict[str, str] = {}
    sections = _split_sections(text, headings)
    if not sections:
        return None
    return ParsedResume(
        education=_parse_education(sections.get("education", "")),
        experience=_parse_experience(sections.get("experience", "")),
        skills=_parse_skills(sections.get("skills", "")),
        # the bank has no Publications section: a paper is a project (KAN-348)
        projects=_parse_projects(sections.get("projects", ""))
        + _parse_publications(sections.get("publications", "")),
        certifications=_parse_certifications(sections.get("certifications", "")),
        # club roles read like jobs: organization, role, dates, bullets
        leadership=_parse_experience(sections.get("leadership", "")),
        awards=_parse_awards(sections.get("awards", "")),
        others=[
            OtherSection(heading=display_heading(headings[name]), lines=lines)
            for name, body in sections.items()
            if name not in _READ and not name.startswith(_NOT_KEPT) and (lines := _plain_lines(body))
        ],
    )


# The sections parse_resume reads into the bank's own sections; any other
# heading is kept as it stands (KAN-498), but "References" ("available upon
# request"), which says nothing about the student
_READ = {"education", "experience", "skills", "projects", "publications", "certifications", "leadership", "awards"}
_NOT_KEPT = "reference"
# Words a heading keeps in lower case once it is put in title case
# The last word of an organization's name: with no PDF gap, "Eastgate College
# Albany, NY" must not read "College Albany" as the city. A city that starts
# with one of these ("College Station") is listed in _ORG_CITIES.
_ORG_END_WORDS = {
    "college", "university", "institute", "school", "academy", "lab", "labs", "laboratory", "center", "centre",
    "robotics", "logistics", "systems", "analytics", "technologies", "solutions", "services", "health",
    "healthcare", "hospital", "clinic", "bank", "capital", "partners", "group", "company", "corporation",
    "corp", "inc", "llc", "ltd", "foundation", "pantry", "club", "society", "association", "agency",
    "studio", "studios", "software", "energy", "pumps", "motors", "airlines", "pharmaceuticals",
    "department", "office", "network", "networks", "consulting", "media", "design", "industries", "works",
}
_ORG_CITIES = {"college station", "university park", "center valley", "school house"}
_SMALL_WORDS = {"of", "and", "&", "in", "the", "for", "to", "a", "an", "on"}


def display_heading(heading: str) -> str:
    """A heading as a section's name: "INTERESTS" and "interests" read as
    "Interests", "SUMMARY OF QUALIFICATIONS" as "Summary of Qualifications";
    one in mixed case keeps the resume's own."""
    if heading != heading.upper() and heading != heading.lower():
        return heading
    words = heading.lower().split()
    return " ".join(w if i and w in _SMALL_WORDS else w[:1].upper() + w[1:] for i, w in enumerate(words))


# A line at least this long filled the column, so the next one continues it
_FULL_LINE = 70


def _plain_lines(text: str) -> list[str]:
    """A section with no shape of its own as lines (KAN-498). With bullet
    markers, as `_bullets` reads them. Without, each line is its own unless
    it continues the one above: it starts in lower case, or the line above
    ends in a comma or filled the column, as a wrapped summary does. So a
    paragraph reads as one line and a list of interests as several."""
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    if any(BULLET_RE.match(ln) for ln in lines):
        return (_bullets(lines) or "").splitlines()
    parts: list[str] = []
    above = ""
    for line in lines:
        wrapped = len(above) >= _FULL_LINE and not above.endswith((".", "!", "?"))
        if parts and (line[0].islower() or above.endswith(",") or wrapped):
            parts[-1] += " " + line
        else:
            parts.append(line)
        above = line
    return [re.sub(r"\s{2,}", " ", p) for p in parts]

def count_sections(text: str) -> int:
    """How many section headers sit on lines of their own — the extractor
    uses this to tell which PDF extraction mode kept the structure intact."""
    return sum(1 for line in text.splitlines() if section_of(line))


def section_of(line: str) -> str | None:
    """The section a heading line names ("experience", or the heading itself
    for a section import does not save), or None for a body line. The rules
    decide first; a heading they miss is looked up in the learned labels."""
    s = heading_form(line)
    if not s:
        return None
    if SECTION_RE.fullmatch(s):
        return _section_name(s)
    label = LEARNED.get(learned_key(s))
    if label is None or label == "none":
        return None
    # a section import does not save keeps its own name, as with the rules
    return learned_key(s) if label == "other" else label


def heading_form(line: str) -> str:
    """A line as a heading reads once its format is off, or "" for a bullet."""
    s = line.strip()
    # a bullet is a body line, whatever it says
    if not s or s.startswith("•"):
        return ""
    # a sentence's last word ("... a summer software" / "internship.") is no heading
    if re.search(r"[A-Za-z]\.$", s):
        return ""
    if _SPACED_RE.fullmatch(s):
        s = " ".join(word.replace(" ", "") for word in re.split(r"\s{2,}", s))
    elif _UNEVEN_SPACED_RE.fullmatch(s) and re.search(r"(?:^|\s)[B-Z](?=\s)|\b[A-Z]{1,2} [A-Z]{1,2} ", s):
        s = _unspaced_heading(s)
    # "Education:", "EXPERIENCE ____", "— Experience —", "■ Experience", "01 Experience"
    s = re.sub(r"^[^A-Za-z]+|[^A-Za-z]+$", "", s)
    # "Honors / Awards" is "Honors & Awards"
    return re.sub(r"\s*/\s*", " & ", s)


# "P ROFESSIONAL  BA C K G R O U N D", "T ECHNICAL SK I L L S": a letter-spaced
# or small-caps heading as a PDF's text comes out, with gaps inside words and
# not always two between them. Only capitals, spaces and "&".
_UNEVEN_SPACED_RE = re.compile(r'[A-Z&]+(?: {1,3}[A-Z&]+){1,30}')


def _unspaced_heading(s: str) -> str:
    """An unevenly spaced capital line as the heading it spells, when its
    letters split into a heading in at most three words ("TECHNICALSKILLS" is
    "TECHNICAL SKILLS"); else the line with its gaps closed word by word."""
    letters = re.sub(r"\s", "", s)
    if len(letters) <= 40:
        if SECTION_RE.fullmatch(letters):
            return letters
        for i in range(2, len(letters) - 1):
            if SECTION_RE.fullmatch(f"{letters[:i]} {letters[i:]}"):
                return f"{letters[:i]} {letters[i:]}"
        for i in range(2, len(letters) - 3):
            for j in range(i + 2, len(letters) - 1):
                three = f"{letters[:i]} {letters[i:j]} {letters[j:]}"
                if SECTION_RE.fullmatch(three):
                    return three
    return " ".join(word.replace(" ", "") for word in re.split(r"\s{2,}", s))


def learned_key(heading: str) -> str:
    return " ".join(heading.casefold().split())


# Headings no rule names, labeled once by a model from a reviewed word list
# (app/scripts/label_resume_headings.py, the scraper's learned headings for
# resumes). A committed file, never a call at upload: ADR 0003 keeps the
# model off a resume the student has not asked it to read.
LEARNED_PATH = Path(__file__).with_name("learned_headings.json")
# the sections import reads, "other" for one it does not save, "none" for no heading
LEARNED_LABELS = (
    "education", "experience", "leadership", "awards", "skills", "projects",
    "certifications", "publications", "other", "none",
)


def _load_learned() -> dict[str, str]:
    if not LEARNED_PATH.exists():
        return {}
    labels = json.loads(LEARNED_PATH.read_text(encoding="utf-8")).get("labels", {})
    return {learned_key(heading): label for heading, label in labels.items() if label in LEARNED_LABELS}


LEARNED = _load_learned()


def fix_symbols(text: str) -> str:
    """Characters a PDF's math or symbol fonts put in a resume's text, as
    the resume means them; the model's reading gets the same text
    (`bank_import.read_resume`). A ring after a number is a degree sign:
    LaTeX's "$^\\circ$" reads as "◦", which became a bullet, so "2.75° to
    1.01°" printed "2.75 • to 1.01 •". U+223C TILDE OPERATOR, which resume
    fonts often lack ("∼120ms"), is a tilde, set apart from the word before
    it, since math spacing put the gap there that text extraction drops
    ("to∼40 ms" read "to~40 ms")."""
    text = re.sub(r'(?<=\d)\s?[◦∘º˚](?![\w])', '°', text)
    text = text.replace('∼', '~')
    return re.sub(r'(?<=[A-Za-z])~(?=\d)', ' ~', text)


# A season where a date goes: in a range ("Spring 2024 – Present"), after
# "Expected", or alone after a PDF gap at a line's end ("Dean's List  Fall
# 2023"). Never inside a sentence: "in Fall 2026, picked 13 of 101" stays.
_SEASON = r'(Spring|Summer|Fall|Autumn|Winter)'
_SEASON_START_RE = re.compile(rf'\b{_SEASON}\s+(\d{{4}})(?=\s*(?:[–\-—]|\bto\b))', re.IGNORECASE)
_SEASON_END_RE = re.compile(
    rf'((?:[–\-—]|\bto\b|\bExpected|\bAnticipated|\|)\s*|\s{{2,}}|^\s*){_SEASON}\s+(\d{{4}})(?=\s*(?:\||$))',
    re.IGNORECASE | re.MULTILINE,
)
_SEASON_BRACKET_RE = re.compile(
    rf'^((?![ \t]*[•-])[^\n]*\([ \t]*){_SEASON}\s+(\d{{4}})(?=[ \t]*\)[ \t]*$)', re.IGNORECASE | re.MULTILINE)
# A season's month: its first as a start, its last as an end (a spring
# graduation is in May). The bank holds months, so the season's word goes.
_SEASON_STARTS = {"spring": "Jan", "summer": "Jun", "fall": "Sep", "autumn": "Sep", "winter": "Dec"}
_SEASON_ENDS = {"spring": "May", "summer": "Aug", "fall": "Dec", "autumn": "Dec", "winter": "Feb"}
# "06/2024": a month and year in numbers
_NUMERIC_MONTH_RE = re.compile(r'\b(0?[1-9]|1[0-2])/(\d{4})\b')
# "2021/04": year first, as Japan and China write it
_YEAR_SLASH_MONTH_RE = re.compile(r'(?<![\d/])((?:19|20)\d{2})/(0?[1-9]|1[0-2])(?![\d/])')
# "since 2021", "since March 2022": a start with no end is a role held today
_SINCE_RE = re.compile(rf'\bsince\s+((?:{MONTH}\s+)?(?:19|20)\d{{2}})\b(?=\s*\)?\s*$)', re.IGNORECASE | re.MULTILINE)
# "01.02.2019" (day.month.year), "2021-03" and "2021-03-15" (ISO), "03.2021":
# a numeric date is its month and year; the day is dropped, as everywhere
_DMY_DATE_RE = re.compile(r'(?<![\d.])(0?[1-9]|[12]\d|3[01])\.(0?[1-9]|1[0-2])\.((?:19|20)\d{2})(?![\d.])')
_ISO_MONTH_RE = re.compile(r'(?<![\d-])((?:19|20)\d{2})-(0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?(?![\d-])')
_DOT_MONTH_RE = re.compile(r'(?<![\d.])(0[1-9]|1[0-2])\.((?:19|20)\d{2})(?![\d.])')
# "– to date", "– heute": today, said as the end of a range
_TO_DATE_RE = re.compile(
    r'((?:[–\-—]|\bto\b)[ \t]*)(?:to date|till date|until date|bis heute|heute|today|ongoing)\b',
    re.IGNORECASE)
_PUA_DASH_RE = re.compile(r'(?<=[\d)])[ \t]*[\ue000-\uf8ff][ \t]*(?=(?:[A-Za-z]{3,9}\.?\s+)?\d{4}|Present|Current|Now)')
_MONTHS = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")
# Bullet glyphs from Word's and Docs' symbol fonts (U+F0B7 is Word's
# Symbol-font bullet). Not "■" or "❖", which also mark section headings.
_BULLET_GLYPHS_RE = re.compile(r'[▪●◦·➢►▸➤✓✔\uf0b7\uf0a7\uf076\uf0d8]')


_WORD_GAP_RE = re.compile(r'(?<=\S) +(?=\S)')


def _single_spaced(text: str) -> str:
    gaps = _WORD_GAP_RE.findall(text)
    if sum(len(gap) > 1 for gap in gaps) * 2 <= len(gaps):
        return text
    return _WORD_GAP_RE.sub(lambda m: " " * max(1, len(m[0]) - 1), text)


def _clean_text(text: str) -> str:
    # use library to clean up text
    text = _single_spaced(ftfy.fix_text(text))
    # before the bullets: a ring after a number is a degree sign
    text = fix_symbols(text)
    text = _BULLET_GLYPHS_RE.sub('•', text)
    # "* Built a ..." (a plain-text resume's bullet)
    text = re.sub(r'^(\s*)\*\s+', r'\1• ', text, flags=re.MULTILINE)
    # "– Run a warehouse", "> Grew revenue": a dash or arrow as the bullet
    # glyph. Not the end of a wrapped range ("– Present", "– Jun 2026"); before,
    # a role's bullets ran into one line (held-out set, 2026-12-11)
    text = _DASH_BULLET_RE.sub(r'\1• ', text)
    # a private-use glyph between two dates is the dash a designer template's
    # font draws with no code of its own
    text = _PUA_DASH_RE.sub(' – ', text)
    # the same fonts' other glyphs: a hyphen inside a word ("FZ-LLC"), and a
    # bracket before a range ("UAE (March 2022 – Present)"), which is dropped
    text = re.sub(r'(?<=[A-Za-z])[\ue000-\uf8ff](?=[A-Za-z])', '-', text)
    text = re.sub(rf'[\ue000-\uf8ff](?=(?:{MONTH}\s+)?(?:19|20)\d{{2}})', '', text, flags=re.IGNORECASE)
    text = re.sub(r'(?<=\d{4})[\ue000-\uf8ff]', '', text)
    text = _DMY_DATE_RE.sub(lambda m: f"{_MONTHS[int(m[2]) - 1]} {m[3]}", text)
    text = _ISO_MONTH_RE.sub(lambda m: f"{_MONTHS[int(m[2]) - 1]} {m[1]}", text)
    text = _NUMERIC_MONTH_RE.sub(lambda m: f"{_MONTHS[int(m[1]) - 1]} {m[2]}", text)
    text = _YEAR_SLASH_MONTH_RE.sub(lambda m: f"{_MONTHS[int(m[2]) - 1]} {m[1]}", text)
    text = _SINCE_RE.sub(r'\1 – Present', text)
    text = _DOT_MONTH_RE.sub(lambda m: f"{_MONTHS[int(m[1]) - 1]} {m[2]}", text)
    text = _TO_DATE_RE.sub(r'\1Present', text)
    text = _SEASON_START_RE.sub(lambda m: f"{_SEASON_STARTS[m[1].lower()]} {m[2]}", text)
    text = _SEASON_END_RE.sub(lambda m: f"{m[1]}{_SEASON_ENDS[m[2].lower()]} {m[3]}", text)
    text = _SEASON_BRACKET_RE.sub(lambda m: f"{m[1]}{_SEASON_ENDS[m[2].lower()]} {m[3]}", text)
    # "Jun-Aug 2026" is "Jun 2026 - Aug 2026": a range in one year names it
    # once, and only "Aug 2026" was read, as the end
    text = _SAME_YEAR_RANGE_RE.sub(r'\1 \3 - \2 \3', text)
    # A range a narrow column wrapped ("Sep 2021 – Expected" / "Jun 2026",
    # "Sep 2017 – May" / "2021") is one line again (persona set, 2026-12-10)
    text = _WRAPPED_RANGE_RE.sub(r'\1 \2', text)
    # "Aug 2025  Current": a PDF font with no code for the dash drops it, and
    # two dates side by side are a range (made-up set, 2026-12-10)
    text = _DASHLESS_RANGE_RE.sub(r'\1 – ', text)
    # a narrow date column wraps the year of "Sept. 2024 – Expected May  School"
    # onto the next line: "2028  B.S. in ..."
    text = _DATE_COLUMN_WRAP_RE.sub(r'\1 \3\2\n', text)
    # the same column wraps the end of a range after the line's own text:
    # "... | GPA  Sep 2022 – Expected Apr" / "3.8/4.0  2027" (varied set)
    text = _TAIL_RANGE_WRAP_RE.sub(r'\1 \3  \2 \4', text)
    text = re.sub(r'\n{3,}', '\n\n', text)
    return text.strip()


_DASH_BULLET_RE = re.compile(
    rf'^([ \t]*)[–—>»][ \t]+(?=[A-Za-z])(?!(?:Present|Current|Now|Expected|Today|{MONTH}\s*\d{{4}})\b)',
    re.IGNORECASE | re.MULTILINE)
_DASHLESS_RANGE_RE = re.compile(
    rf'\b({MONTH}\s+\d{{4}})[ \t]+(?=(?:{MONTH}\s+\d{{4}}|Present|Current)\b)', re.IGNORECASE)

_DATE_COLUMN_WRAP_RE = re.compile(
    rf'^([ \t]*{MONTH}\s+\d{{4}}\s*[–\-—]\s*(?:(?:Expected|Anticipated)\s+)?{MONTH})([ \t]{{2,}}\S[^\n]*)\n(\d{{4}})[ \t]+(?=\S)',
    re.IGNORECASE | re.MULTILINE)

_TAIL_RANGE_WRAP_RE = re.compile(
    rf'^([^\n]*?)[ \t]{{2,}}({MONTH}\s+\d{{4}}\s*[–\-—]\s*(?:(?:Expected|Anticipated)\s+)?{MONTH})[ \t]*\n'
    rf'([^\n]*?)[ \t]{{2,}}(\d{{4}})[ \t]*$',
    re.IGNORECASE | re.MULTILINE)

_WRAPPED_RANGE_RE = re.compile(
    rf'({MONTH}\s+\d{{4}}\s*(?:[–\-—]|\bto\b)\s*(?:(?:Expected|Anticipated)|{MONTH})?)[ \t]*\n[ \t]*'
    rf'((?:{MONTH}\s+)?\d{{4}}|Present|Current)\b',
    re.IGNORECASE)


# Split sections so each category is parsed individually by its own parser
def _split_sections(text: str, headings: dict[str, str] | None = None) -> dict[str, str]:
    """Each section's text by its name. `headings`, when given, gets each
    name's heading as the resume first wrote it, format off."""
    sections: dict[str, list[str]] = {}             # store text based on sections
    lines: list[str] | None = None                  # text before the first header goes
    for line in text.splitlines():
        name = section_of(line)
        if name:
            if headings is not None:
                headings.setdefault(name, heading_form(line))
            # two headers can name one section (Experience, Research Experience):
            # keep both, or the second replaces the first
            lines = sections.setdefault(name, [])
            # the school's parser finds its courses by this label, and its
            # colon carries the list on the next line onto it
            if COURSEWORK_RE.match(heading_form(line)):
                lines.append(heading_form(line) + ":")
        elif lines is not None:
            lines.append(line)
    return {name: "\n".join(body).strip() for name, body in sections.items()}


# Which section a heading's first term names, checked in this order: each
# word comes before a later one it shares a heading with ("Research
# Projects" are projects, "Leadership Experience" is no job, "Coursework"
# holds "work")
_SECTION_WORDS = [
    ("publications", ("publication", "paper", "presentation", "patent")),
    ("projects", ("project", "portfolio", "hackathon")),
    ("leadership", ("leadership", "activit", "extracurricular", "involvement", "volunteer",
                    "community", "affiliation", "membership", "organization", "athletic")),
    ("awards", ("award", "honor", "honour", "achievement", "scholarship", "recognition", "grant", "fellowship")),
    ("certifications", ("certif", "license", "licence", "licensure", "bar admission")),
    ("education", ("education", "coursework", "course", "training", "academic background",
                   "academic qualification")),
    # a lab role reads like a job: organization, role, dates, bullets
    ("experience", ("experience", "internship", "employment", "work", "background", "research",
                    "career history", "appointment", "academic position", "rotation", "clinicals", "practicum",
                    "student teaching", "military service")),
    ("skills", ("skill", "technolog", "proficienc", "competenc", "language", "tool")),
]


def _section_name(heading: str) -> str:
    # the first part decides: "Experience & Leadership" is Experience
    first = re.split(r"\s+(?:&|and)\s+", heading.lower())[0]
    for name, words in _SECTION_WORDS:
        if any(w in first for w in words):
            return name
    # a section import does not save keeps its own name ("hobbies")
    return " ".join(heading.lower().split())


def _month_to_int(month_str: str) -> int:
    return MONTH_MAP.get(month_str[:3].lower(), 1)


def _to_date(year: str, month: str | None) -> date | None:
    return date(int(year), _month_to_int(month) if month else 1, 1)


def _parse_date_range(text: str) -> tuple[date | None, date | None]:
    m = EXPECTED_RE.search(text)
    if m:
        s = EXPECTED_START_RE.search(text[:m.end()])
        return (_to_date(s.group(2), s.group(1)) if s else None), _to_date(m.group(2) or m.group(3), m.group(1))
    m = DATE_RANGE_RE.search(text)
    if not m:
        # Bare "Month Year" with no range — treat as end date only
        b = BARE_DATE_RE.search(text)
        if b:
            return None, _to_date(b.group(2), b.group(1))
        return None, None
    start = _to_date(m.group(2), m.group(1))
    # keep present as null
    if m.group(3).lower() in ("present", "current", "now"):
        return start, None
    return start, _to_date(m.group(5), m.group(4))


def _years_only(text: str) -> list[str]:
    """Which dates `_parse_date_range` reads from `text` name a year alone,
    as "start_date" and "end_date" (KAN-808): "2019 – 2023" reads as
    January of each, which a resume printed as "Jan. 2019"."""
    m = EXPECTED_RE.search(text)
    if m:
        s = EXPECTED_START_RE.search(text[:m.end()])
        return (["start_date"] if s and not s.group(1) else []) + ([] if m.group(1) else ["end_date"])
    m = DATE_RANGE_RE.search(text)
    if not m:
        b = BARE_DATE_RE.search(text)
        return ["end_date"] if b and not b.group(1) else []
    years = [] if m.group(1) else ["start_date"]
    if m.group(3).lower() not in ("present", "current", "now") and not m.group(4):
        years.append("end_date")
    return years


def _extract_location(text: str) -> tuple[str | None, str]:
    """Extract 'City, ST' from the end of a line. Returns (location, remainder).
    Tries multi-space separator first (common in PDF extraction), then falls
    back to regex-only matching at the end of the line."""
    # Pass 1: multi-space separator (PDF extraction preserves these).
    # City words are single-space separated so the match starts at the last gap.
    ms = re.search(r"\s{2,}([\w.'’-]+(?: [\w.'’-]+)*,\s*([A-Z][A-Za-z]*(?: (?:of )?[A-Z][A-Za-z]*)*))\s*$", text)
    if ms and (ms.group(2) in US_STATES or ms.group(2) in US_STATE_NAMES
               or ms.group(2) in CA_PROVINCES or ms.group(2) in COUNTRIES or ms.group(2) in INDIAN_STATES):
        location = ms.group(1).strip()
        remainder = text[:ms.start()].strip().rstrip(",|–—-").strip()
        return location, remainder
    # a city-state is its own place: "Pacific Link Logistics, Singapore"
    ms = re.search(rf'(?:\s{{2,}}|,\s*)({_CITY_STATES})\s*$', text)
    if ms:
        return ms.group(1), text[:ms.start()].strip().rstrip(",|–—-").strip()
    # "Remote" after a PDF gap is the location too
    ms = re.search(r'(?:\s{2,}|,\s*)(Remote|Hybrid)\s*$', text, re.IGNORECASE)
    if ms:
        return ms.group(1), text[:ms.start()].strip().rstrip(",|–—-").strip()
    # Pass 2: constrained end-of-line match (1-2 word city). Without a gap
    # (plain-mode PDF text), "Institute of Technology Cambridge, MA" and "MIT
    # CSAIL Cambridge, MA" keep their last word: a city word after "of" or
    # in capitals is the name's.
    m = LOCATION_RE.search(text)
    if m and m.group(2) in US_STATES:
        start = m.start()
        first, _, rest = m.group(1).partition(" ")
        before = text[:start].split()
        if rest and "," in rest and (
                (before and before[-1].lower() in _SMALL_WORDS) or (first.isupper() and len(first) > 1)
                or (before and first.lower() in _ORG_END_WORDS
                    and m.group(1).lower().split(",")[0] not in _ORG_CITIES)):
            start += len(first) + 1
        location = text[start:].strip()
        remainder = text[:start].strip().rstrip(",|–—-").strip()
        return location, remainder
    # Pass 3: no gap, a one-word city before a country, province or Indian
    # state, or "Sydney NSW"
    m = _GAPLESS_PLACE_RE.search(text)
    if m:
        start = m.start(1)
        # "Abu Dhabi, UAE", "Be'er Sheva, Israel": a two-word city the
        # gazetteer knows keeps its first word (held-out set, 2026-12-11)
        two = re.search(r"([A-ZÀ-Ý][\w'’-]*)\s+$", text[:start])
        if two and "," in m.group(1) and _known_city(f"{two.group(1)} {m.group(1).split(',')[0]}"):
            start = two.start(1)
        return text[start:].strip(), text[:start].strip().rstrip(",|–—-").strip()
    # Pass 4: "Van Dijk Warenhuis, Rotterdam": a city alone after an
    # organization, when the gazetteer knows it as a city of 100,000 or more.
    # Not after a role ("Software Engineer, Mobile" keeps its team).
    m = re.search(r",\s*([A-ZÀ-Ý][\w'’-]+(?: [A-ZÀ-Ý][\w'’-]+)?)\s*$", text)
    if m:
        before = text[:m.start()].rsplit(",", 1)[-1]
        if before.strip() and not ROLE_KEYWORDS.search(before) and _big_city(m.group(1)):
            return m.group(1), text[:m.start()].strip().rstrip(",|–—-").strip()
    return None, text


def _known_city(name: str) -> bool:
    from app.services.location_resolver import load_gazetteer, normalize
    return bool(load_gazetteer().cities.get(normalize(name), ([], []))[0])


def _big_city(name: str) -> bool:
    from app.services.location_resolver import load_gazetteer, normalize
    own = load_gazetteer().cities.get(normalize(name), ([], []))[0]
    return any(c.population >= 100_000 for c in own)


_LOWERCASE_NAME_RE = re.compile(r"[a-z][A-Z]\S*(?: \S+)*\s{2,}[A-Z]")


def _is_header_line(line: str) -> bool:
    """A header line (company/org name) starts with an uppercase letter.
    Bullet continuations from PDF line-wrapping start lowercase."""
    stripped = line.strip()
    if not stripped or BULLET_RE.match(stripped):
        return False
    return stripped[0].isupper() or bool(
        _LOWERCASE_NAME_RE.match(stripped) and all(_extract_location(stripped)))


def _names_degree(line: str) -> bool:
    return bool(DEGREE_RE.search(re.sub(r",\s*[A-Z]{2}\b", ",", line)))


def _has_date(line: str) -> bool:
    return bool(DATE_RANGE_RE.search(line) or EXPECTED_RE.search(line) or BARE_DATE_RE.search(line))


def _strip_dates(line: str) -> str:
    # also drops a "|" left dangling where the dates were ("Title | May 2024")
    # and the brackets around them ("Kraków, Poland  (Mar 2021 – Present)")
    line = BARE_DATE_RE.sub("", DATE_RANGE_RE.sub("", line))
    line = re.sub(r'\s*\(\s*\)', '', line)
    if "(" not in line:  # its opening bracket was a glyph with no code
        line = re.sub(r'\s*\)\s*$', '', line)
    line = re.sub(r',(?:\s*,)+', ',', line)
    return line.strip().rstrip(",|–—-").strip()


_LEAD_RANGE = (rf'(?:{MONTH}\s+)?\d{{4}}\s*(?:[–\-—]|\bto\b)\s*(?:(?:Expected|Anticipated)\s+)?'
               rf'(?:Present|Current|Now|(?:{MONTH}\s+)?\d{{4}})')
_LEAD_DATE_RE = re.compile(rf'^\s*({_LEAD_RANGE})\s+(?=\S)', re.IGNORECASE)
# "2023  Budget Buddy | React": a year, a PDF gap, then a project's name and tools
_LEAD_YEAR_RE = re.compile(r'^\s*((?:19|20)\d{2})[ \t]{2,}(?=\S.*\|)')
# "Boston, MA  Built a service...": the place and the first bullet share a line
_PLACE_TEXT_RE = re.compile(r"^([A-Z][\w.'’-]*(?: [A-Z][\w.'’-]*)?,\s*([A-Z]{2}))[ \t]{2,}(?=[A-Z])")


def _date_last(line: str) -> tuple[str, bool]:
    """A line that opens with its dates ("Aug 2025 - Current  Peer Tutor,
    Academic Success Center", a layout with the dates on the left) written
    the way every other layout has it, dates last; and whether it did open
    with them (made-up set, 2026-12-10)."""
    m = _LEAD_DATE_RE.match(line)
    rest = line[m.end():].strip() if m else ""
    if not rest or _has_date(rest) or _place_alone(rest):
        return line, False
    return f"{rest}  {m.group(1)}", True


def split_tools(text: str) -> tuple[str, list[str]]:
    """"Name | C++, Python": a list after the last bar is the tools, and the
    name keeps what comes before it ("Robot | Club| C++, Go" keeps "Robot |
    Club"). A single phrase there is a subtitle ("HireLoop | Recruiting
    Platform") and stays in the name."""
    head, bar, tools = text.rpartition("|")
    if bar and "," in re.sub(r'\(.*?\)', '', tools) and not URL_RE.search(tools):
        return head.strip(), [t.strip() for t in tools.split(",") if t.strip()]
    return text, []


def _title_comma_company(text: str) -> tuple[str, str] | None:
    """"Clinical Nurse, Riverside Hospital — Columbus, OH": a role, a comma
    and its employer on a line that ends in a place (Google Docs layouts).
    The place is required, so "Software Engineer, Backend" stays one title."""
    place, rest = _extract_location(text.strip())
    parts = [p.strip() for p in rest.split(",")]
    if not place or len(parts) < 2 or not all(parts):
        return None
    # the employer is the last part; "Intern, Firmware, Siemens AG" has a
    # title of two parts
    title = ", ".join(parts[:-1])
    if ROLE_KEYWORDS.search(title) and not ROLE_KEYWORDS.search(parts[-1]):
        return title, parts[-1]
    return None


_GROUP_END_RE = re.compile(r"(?:University|College|School|Institute|Academy|Hospital)\b[^,]*$", re.IGNORECASE)


def _role_groups(text: str) -> tuple[str, str] | None:
    head, _, rest = text.partition(",")
    rest = rest.strip()
    if ("," in rest and ROLE_KEYWORDS.search(head) and not ROLE_KEYWORDS.search(rest)
            and _GROUP_END_RE.search(rest)):
        return head.strip(), rest
    return None


def _gap_title_company(text: str) -> tuple[str, str] | None:
    parts = re.split(r"\s{2,}", text.strip())
    if len(parts) != 2:
        return None
    roles = [bool(ROLE_KEYWORDS.search(p)) for p in parts]
    if roles == [True, False]:
        return parts[0], parts[1]
    if roles == [False, True]:
        return parts[1], parts[0]
    return None


def _title_comma_org(text: str, placed: bool) -> tuple[str, str] | None:
    """"Captain, Club Soccer" or "Machine Learning Intern, Northwind Analytics –
    Seattle, WA" left of the dates: a role, a comma and an organization. The
    organization is more than one word, or the line held a place, so
    "Software Engineer, Backend" stays one title."""
    parts = [p.strip() for p in text.split(",", 1)]
    if len(parts) != 2 or not all(parts) or "," in parts[1] or not parts[1][0].isupper():
        return None
    if ROLE_KEYWORDS.search(parts[0]) and not ROLE_KEYWORDS.search(parts[1]) and (placed or len(parts[1].split()) > 1):
        return parts[0], parts[1]
    return None


def _lead_title_company(text: str) -> tuple[str, str] | None:
    """"Peer Tutor, Academic Success Center" after dates on the left: the side
    with the role keyword is the title. Only a line that opened with its
    dates, so "Software Engineer, Backend" elsewhere stays whole."""
    parts = [p.strip() for p in text.split(",", 1)]
    if len(parts) != 2 or not all(parts):
        return None
    roles = [bool(ROLE_KEYWORDS.search(p)) for p in parts]
    if roles == [True, False]:
        return parts[0], parts[1]
    if roles == [False, True]:
        return parts[1], parts[0]
    return None


def _split_title_company(text: str) -> tuple[str, str] | None:
    """'Title | Company' or 'Company | Title' — the role keyword decides
    which side is the title; with no keyword on either side, title first."""
    parts = [p.strip() for p in text.split("|")]
    if len(parts) != 2 or not all(parts):
        return None
    if ROLE_KEYWORDS.search(parts[1]) and not ROLE_KEYWORDS.search(parts[0]):
        return parts[1], parts[0]
    return parts[0], parts[1]


_TOOLS_LABEL_RE = re.compile(r'^(?:tech(?:nologies|nology)?(?:\s+stack)?|stack|tools|built\s+with)\s*:\s*', re.IGNORECASE)


def tool_items(text: str) -> list[str]:
    """A tools line's tools: its comma list, less a "Tech Stack:" label, never
    split inside parentheses ("Supabase (PostgreSQL), Gemini API")."""
    rest = _TOOLS_LABEL_RE.sub("", text.strip())
    return [t.strip() for t in re.split(r',(?![^()]*\))', rest) if t.strip()]


def is_tools_line(text: str) -> bool:
    """A line that only lists tools: three or more short comma items ("Next.js,
    TypeScript, Tailwind CSS"), none over four words, and no full stop at the
    end. A bullet's sentence fails on its longer clauses."""
    items = tool_items(text)
    # a "Tech Stack:" label says it: one tool is enough ("Tech Stack: Swift")
    if _TOOLS_LABEL_RE.match(text.strip()) and items and not text.rstrip().endswith("."):
        return all(len(t) <= 40 and len(t.split()) <= 4 for t in items)
    return (len(items) >= 3 and not text.rstrip().endswith(".")
            and all(len(t) <= 40 and len(t.split()) <= 4 for t in items))


def _split_dash_title_company(text: str) -> tuple[str, str] | None:
    """'Company - Title' or 'Title - Company' left of an entry's dates. Only
    when the role keyword is on one side alone: "Software Engineer -
    Backend" names no company, and stays one title."""
    parts = DASH_FIELDS_RE.split(text.strip())
    if len(parts) != 2 or not all(parts):
        return None
    roles = [bool(ROLE_KEYWORDS.search(p)) for p in parts]
    if roles == [True, False]:
        return parts[0], parts[1]
    if roles == [False, True]:
        return parts[1], parts[0]
    return None


def _is_bare_date_line(line: str) -> bool:
    """Only dates, plus maybe a location — the entry's title and company sit
    on the lines above it rather than beside the date."""
    return not _extract_location(_strip_dates(line))[1]


def _place_alone(line: str) -> bool:
    """A line that is only a place ("Portland, OR")."""
    place, rest = _extract_location(line.strip())
    return bool(place) and not rest


def _header_start(lines: list[str], anchor: int) -> int:
    """First line of the entry whose date line is lines[anchor]. Usually one
    header line (company/org); two when the date line is bare (Title /
    Company / Dates). PDF extraction wraps long bullets into continuation
    lines that lack a bullet marker — looking further back risks pulling
    those fragments in as the company name."""
    start = anchor
    # "Name | C++, Python  Jan 2025 - Apr 2025" holds the whole header: the
    # line above is the last bullet of the entry before, not a header
    if split_tools(_strip_dates(lines[anchor]))[1]:
        return anchor
    # a place alone above a bare date line is part of the header
    # (Title / Company / Location / Dates)
    if (anchor > 1 and _is_bare_date_line(lines[anchor])
            and _place_alone(lines[anchor - 1])):
        anchor -= 1
        start = anchor
    # a dated line above is its own entry, not this one's header
    if anchor > 0 and _is_header_line(lines[anchor - 1]) and not _has_date(lines[anchor - 1]):
        start -= 1
        # a "Title | Company" line already holds both
        if (_is_bare_date_line(lines[anchor]) and start > 0
                and not _split_title_company(lines[start])
                and not _title_comma_company(lines[start])
                and _is_header_line(lines[start - 1])
                and not lines[start - 1].rstrip().endswith(".")):
            start -= 1
    return start


def _org_below(date_line: str, below: str, markers: bool) -> bool:
    """Whether `below` is the organization line of a "Title  Dates" /
    "Company  Location" entry (Jake's template and most HTML and Word
    resumes). Before, the company line became the first bullet and the next
    entry's last bullet its company (persona set, 2026-12-10). The line holds
    no date and is no bullet; it ends in a place after a gap, or, where the
    section marks its bullets, it is any short unmarked line. A role on the
    line below and none on the date line is the other layout ("Company
    Dates" / "Title  Location")."""
    below = below.strip()
    title = _extract_location(_strip_dates(date_line))[1]
    if not below or not title or BULLET_RE.match(below) or _has_date(below) or below.endswith("."):
        return False
    if ROLE_KEYWORDS.search(below) and not ROLE_KEYWORDS.search(title):
        return False
    place, rest = _extract_location(below)
    if place and rest:
        return True
    # "Mombasa, Kenya" alone under "Title, Company  Dates" is the role's place
    if place:
        return False
    return (markers and len(below) <= 60 and _is_header_line(below)) or (not markers and _name_like(below))


_NAME_SMALL_WORDS = {"of", "and", "the", "for", "in", "at", "on", "&", "de", "la", "to"}


def _name_like(line: str) -> bool:
    """An organization's name as a line of its own where no glyph marks the
    bullets ("National Society of Black Engineers"): two to eight words, each
    capitalized but the small ones, no digit and no full stop. A bullet is a
    sentence and has lowercase words ("Organized a career fair")."""
    words = line.split()
    return (2 <= len(words) <= 8 and not re.search(r"\d", line)
            and all(w[0].isupper() or w.lower() in _NAME_SMALL_WORDS for w in words))


def _role_comma_org(text: str) -> tuple[str, str] | None:
    """"Treasurer, Robotics Club": a role, a comma and a group of two words or
    more, with no place (a club or office on a "Title, Group  Dates" line). One
    word after the comma ("Software Engineer, Backend") is a team, not a
    group: the title stays whole."""
    head, comma, rest = text.strip().partition(",")
    rest = rest.strip()
    if not comma or "," in rest or len(rest.split()) < 2 or _extract_location(rest)[0]:
        return None
    if ROLE_KEYWORDS.search(head) and not ROLE_KEYWORDS.search(rest):
        return head.strip(), rest
    return None


def _entry_in_one_line(lines: list[str], anchor: int) -> bool:
    """Whether the date line says what the entry is on its own, so the line
    above it is the last bullet of the entry before and no header. Where a
    section's bullets carry no glyph, that last bullet read as the company
    (hard set, 2026-12-10). Two layouts: "Company  Dates" over a short role
    line ("Peer Tutor"), and "Role, Group  Dates"."""
    text = _extract_location(_strip_dates(lines[anchor]))[1]
    if not text:
        return False
    # "Legal Assistant — Étude Maître Garnier, Villeurbanne  Sept 2017 – Aug
    # 2020": the line names role and employer; the sentence above is the
    # last of the role before (held-out set, 2026-12-11)
    if _role_comma_org(text) or _split_dash_title_company(text):
        return True
    below = lines[anchor + 1].strip() if anchor + 1 < len(lines) else ""
    return bool(below and not BULLET_RE.match(below) and not _has_date(below) and not below.endswith(".")
                and len(below.split()) <= 8
                and ROLE_KEYWORDS.search(below) and not ROLE_KEYWORDS.search(text))


def _org_above_gutter(lines: list[str], anchor: int) -> bool:
    """Whether the line above a dates-left line ("Aug 2012 to Apr 2017
    Warehouse Supervisor") is its company's line: "Company, Place", no
    bullet, no date, no full stop, after a bullet or a dated line or nothing.
    Before, it joined the last bullet of the role above (held-out set)."""
    if anchor == 0:
        return False
    above = lines[anchor - 1].strip()
    if BULLET_RE.match(above) or _has_date(above) or above.endswith(".") or not _is_header_line(above):
        return False
    place, rest = _extract_location(above)
    if not (place and rest):
        return False
    return anchor == 1 or bool(BULLET_RE.match(lines[anchor - 2].strip())) or _has_date(lines[anchor - 2])


def _split_entries(text: str, org_below: bool = False, school_first: bool = False,
                   named_on_date_line: bool = False) -> list[list[str]]:
    """
    Split a section into entries. Each date-bearing non-bullet line anchors an entry.
    Non-bullet, non-date lines immediately before a date line are that entry's header.
    With `org_below` (roles), a section whose entries put the organization
    under the "Title  Dates" line has no header lines above its anchors.
    """
    lines = [ln for ln in text.splitlines() if ln.strip()]
    if not lines:
        return []

    # Find indices of date-bearing lines.
    # Full date ranges (Jan 2024 - Dec 2024) are always anchors.
    # Bare dates (May 2025) need the header check — PDF continuation
    # lines like "completing the rollout by May 2025" are NOT anchors.
    anchors: list[int] = []
    for i, ln in enumerate(lines):
        if BULLET_RE.match(ln):
            continue
        if (DATE_RANGE_RE.search(ln) or EXPECTED_RE.search(ln)
                or (BARE_DATE_RE.search(ln) and _is_header_line(ln))):
            anchors.append(i)

    if not anchors:
        # No dates found — return everything as one entry
        return [lines]

    markers = any(BULLET_RE.match(ln) for ln in lines)
    below_first = org_below and any(
        a + 1 < len(lines) and _org_below(lines[a], lines[a + 1], markers)
        and all(_extract_location(lines[a + 1].strip()))
        for a in anchors)
    school_below = school_first and anchors[0] == 0 and len(lines) > 1 and _names_degree(lines[0]) and _school_under(lines[0], lines[1])

    def start_of(anchor: int) -> int:
        if _date_last(lines[anchor])[1] and not below_first and _org_above_gutter(lines, anchor):
            # "Jurong Cold Storage Pte Ltd, Singapore" over "Aug 2012 to Apr
            # 2017  Warehouse Supervisor": a dates-left layout's company line
            return anchor - 1
        if (below_first or _date_last(lines[anchor])[1]
                or (org_below and anchor > 0 and _entry_in_one_line(lines, anchor))
                or (named_on_date_line and not _is_bare_date_line(lines[anchor]))):
            return anchor
        if school_first and (_school_beside_degree(lines[anchor])
                             or (school_below and _school_under(lines[anchor], (lines + [""])[anchor + 1]))):
            return anchor
        start = _header_start(lines, anchor)
        if school_first:
            # A school's lines above its dates run back to its name: a
            # narrow column wraps the degree over two lines, and the school
            # went to the entry before (persona set, 2026-12-10)
            for i in range(anchor - 1, max(start - 3, 0) - 1, -1):
                if i < start and (_has_date(lines[i]) or BULLET_RE.match(lines[i])):
                    break
                if INSTITUTION_RE.search(lines[i]) and not _names_degree(lines[i]):
                    return min(start, i)
        return start

    entries: list[list[str]] = []
    for ai, anchor in enumerate(anchors):
        # everything before the first anchor is its header
        header_start = 0 if ai == 0 else start_of(anchor)
        # Content: everything after this anchor up to the next entry's header
        if ai + 1 < len(anchors):
            content_end = start_of(anchors[ai + 1])
        else:
            content_end = len(lines)

        entries.append(lines[header_start:content_end])

    return entries


# A line that ends mid-phrase: the next line continues it
_MID_PHRASE_RE = re.compile(
    r'(?:[,;:&/(–—-]|\b(?:and|or|of|to|the|a|an|in|on|for|with|by|from|at|as|into|than|that|via|per|across))\s*$',
    re.IGNORECASE)


def _wrap_join(prev: str, nxt: str) -> str:
    """A wrapped line joined to the one before: a word a hyphen broke at the
    line's end ("cut no-" / "shows", "Human-" / "Computer") is one word again,
    unless a conjunction follows ("front-" / "and back-end")."""
    if re.search(r'[A-Za-z]-$', prev) and re.match(r'[A-Za-z]', nxt) and not re.match(r'(?:and|or|to)\b', nxt):
        return prev + nxt
    return prev + " " + nxt


def _bullets(lines: list[str]) -> str | None:
    """Join bullet lines and their PDF-wrapped continuations."""
    # Some PDFs draw bullets as shapes, so no marker reaches the text. Then a
    # line that opens a new sentence after a full stop starts a new item: any
    # line not starting lowercase, so "-20% churn" or "3 launches" counts.
    # Bullets with no full stop (Chrome and Google Docs PDFs of an HTML list)
    # split too: a line opening with a capital letter, after a line that
    # does not end mid-phrase, starts an item. Before, a role's bullets ran
    # together into one (persona set, 2026-12-10). A line opening with a
    # number still continues ("... leading to a" / "17% increase").
    has_markers = any(BULLET_RE.match(ln.strip()) for ln in lines if ln.strip())
    parts: list[str] = []
    above = ""
    for ln in lines:
        stripped = ln.strip()
        if not stripped:
            continue
        new_item = parts and (
            (parts[-1].endswith(".") and not stripped[0].islower())
            or (stripped[0].isupper() and not _MID_PHRASE_RE.search(above)))
        above = stripped
        if BULLET_RE.match(stripped):
            parts.append(BULLET_RE.sub("", stripped).strip())
        elif not has_markers and (not parts or new_item):
            parts.append(stripped)
        elif parts:
            # Continuation of previous bullet (PDF line wrap)
            parts[-1] = _wrap_join(parts[-1], stripped)
        else:
            # Text before the first marker has nothing to continue: keep it
            parts.append(stripped)
    # a run of spaces inside a line is a PDF gap (after a bold phrase), not wording
    return "\n".join(re.sub(r'\s{2,}', ' ', p) for p in parts) if parts else None


# A label that starts a new line of a school's text inside a wrapped one:
# "..., Artificial Intelligence Honors: Dean's List"
_EDUCATION_LABEL_RE = re.compile(r'\s+(?=(?:Honors|Awards|Activities|Achievements|Distinctions)\s*:)')

_JOINING_GAP_RE = re.compile(r'(?:(?<=\s&)|(?<=\sand)|(?<=\s(?:of|in)))\s{2,}(?=\S)|\s{2,}(?=(?:&|and|of|in)\s)')
_DEANS_LIST_RE = re.compile(r"\|\s*(Dean[’']?s\s+List\b[^|\n]{0,30}?)\s*(?:\||$)", re.IGNORECASE | re.MULTILINE)
_COURSEWORK_AFTER_RE = re.compile(rf'(?:\s*[|;]\s*|\s{{2,}})((?:{COURSEWORK_RE.pattern})\s*:[^|]*)', re.IGNORECASE)


def _school_on_date_line(lines: list[str]) -> bool:
    """An entry whose date line names its school ("Lakeside Global
    Campus  February 2026 – June 2026") while the lines above it name no
    school or degree: those lines are the school before's, wrapped or left
    over ("…, Artificial" / "Intelligence Honors: Dean's List")."""
    anchor = next((i for i, ln in enumerate(lines) if _has_date(ln)), 0)
    if anchor == 0:
        return False
    above = lines[:anchor]
    if any(INSTITUTION_RE.search(ln) or DEGREE_RE.search(ln) for ln in above):
        return False
    name = _strip_dates(EXPECTED_RE.sub("", lines[anchor].split("|")[0]))
    return bool(name) and not DEGREE_RE.search(name) and not GPA_RE.search(name)


_DEGREE_WRAP_NEXT_RE = re.compile(r"[A-Z][\w&' -]*?(?:;|\s+C?GPA\b)")
# "B.Tech, Computer Science and" / "Engineering | CGPA 8.7/10": a field that
# stops on "and" or "of" goes on, and its end may be a bar
_DEGREE_WRAP_DANGLING_RE = re.compile(r"\b(?:and|of|&|for)$", re.IGNORECASE)
_DEGREE_WRAP_AND_RE = re.compile(r"(?:and|&)\s+[A-Z][\w&' -]*")
_DEGREE_WRAP_BAR_RE = re.compile(r"[A-Z][\w&' -]*?\s*\|")


def _join_wrapped_degree(lines: list[str]) -> list[str]:
    """A narrow column wraps "B.S. in Computer" / "Engineering; GPA:": the
    degree line with a field begun and no ";" or GPA yet, over a line that
    ends the field at one, is one line."""
    out: list[str] = []
    for ln in lines:
        prev = out[-1] if out else ""
        nxt = ln.strip()
        field_begun = bool(prev and DEGREE_RE.search(prev) and re.search(r'\bin\s+\w+', prev))
        dangling = bool(prev and DEGREE_FIELD_RE.search(prev) and _DEGREE_WRAP_DANGLING_RE.search(prev.strip()))
        # "... in Electrical Engineering" / "and Computer Science": the field's
        # second half opens with a connective
        and_next = bool(field_begun and _DEGREE_WRAP_AND_RE.fullmatch(nxt))
        # "... in Engineering  Sep 2017 – May 2021" / "Science": a sidebar
        # column puts the dates on the degree line before the field's wrapped
        # end, a connective phrase or one last word ending the entry (persona
        # set, 2026-12-10); the end goes in before the dates
        dated = re.match(r'(.*?\S)(\s{2,}.*)$', prev) if field_begun and _has_date(prev) else None
        if (dated and not _has_date(dated.group(1)) and not _has_date(ln)
                and (_DEGREE_WRAP_AND_RE.fullmatch(nxt)
                     or (ln is lines[-1] and re.fullmatch(r"[A-Z][a-z]+", nxt)))):
            out[-1] = f"{dated.group(1)} {nxt}{dated.group(2)}"
            continue
        if ((and_next or field_begun and _DEGREE_WRAP_NEXT_RE.match(nxt) or dangling and
                (_DEGREE_WRAP_NEXT_RE.match(nxt) or _DEGREE_WRAP_BAR_RE.match(nxt)))
                and not re.search(r';|GPA|\|', prev) and not _has_date(prev) and not _has_date(ln)):
            out[-1] = f"{prev} {nxt}"
        else:
            out.append(ln)
    return out


_SCHOOL_WRAP_RE = re.compile(r"[A-Z][\w'’-]*(?: [A-Z][\w'’-]*)?")


def _join_wrapped_school(lines: list[str]) -> list[str]:
    """A narrow column wraps a school's name ("University of New South" /
    "Wales"): a school's first line with no place or date, over a line of one
    or two capitalized words with no comma, over a degree line, is one name
    (varied set, 2026-12-10)."""
    if (len(lines) > 2 and INSTITUTION_RE.search(lines[0]) and not DEGREE_RE.search(lines[0])
            and not _has_date(lines[0]) and not _extract_location(lines[0])[0]
            and _SCHOOL_WRAP_RE.fullmatch(lines[1].strip()) and not DEGREE_RE.search(lines[1])
            and not INSTITUTION_RE.search(lines[1]) and DEGREE_RE.search(lines[2])):
        return [f"{lines[0].strip()} {lines[1].strip()}", *lines[2:]]
    return lines


_PROGRAM_SKIP_RE = re.compile(r"[:@]|\b(?:GPA|Dean|Honou?rs?|Cum\s+Laude|Scholarship|Coursework|Courses|Minor)\b", re.IGNORECASE)


def _program_name(lines: list[str], school: str) -> str | None:
    """A school entry with no degree word: the program's name ("Software
    Engineering Immersive" at a bootcamp) is the line that is not the school,
    a place, a date, a GPA or a label. It stands in for the field of study."""
    for ln in lines:
        text = _strip_dates(EXPECTED_RE.sub("", EXPECTED_START_RE.sub("", ln))).split("|")[0].strip()
        text = re.split(r"\s{2,}", text)[0].strip()
        if (not text or school.casefold() in text.casefold() or text.casefold() in school.casefold()
                or _place_alone(text) or BULLET_RE.match(text) or _PROGRAM_SKIP_RE.search(text)
                or not text[0].isupper() or len(text.split()) > 6 or text.endswith(".")):
            continue
        return text
    return None


_COLLEGE_PART_RE = re.compile(r"(?:College|School)\s+of\b", re.IGNORECASE)
_LATIN_HONOR_RE = re.compile(r"\b(?:(?:summa|magna)\s+)?cum\s+laude\b", re.IGNORECASE)
_LONE_YEAR_RE = re.compile(
    r"(?:(?:,\s*|\s{2,}|\s*\|\s*|\s+[–—-]\s+|\s*\(|^\s*)(?:(?:Class\s+of|Graduated:?)\s+)?|\s+Class\s+of\s+)"
    r"((?:19|20)\d{2})\)?(?:\s*\((?:In\s+Progress|Expected|Anticipated)\)|,\s*(?:summa\s+|magna\s+)?cum\s+laude)?\s*$",
    re.IGNORECASE,
)
_NO_SCHOOL_YEAR_RE = re.compile(r"\b(?:Awards?|Prizes?|Scholarships?|Thesis|Dean|Fellowships?|Medal)\b", re.IGNORECASE)
_STUDY_ABROAD_RE = re.compile(r"\s*(?:Study|Semester|Year)\s+Abroad\b", re.IGNORECASE)


def _year_expected(line: str) -> str:
    if _STUDY_ABROAD_RE.match(line):
        return f"• {line.strip()}"
    if _has_date(line) or BULLET_RE.match(line) or _NO_SCHOOL_YEAR_RE.search(line):
        return line
    m = _LONE_YEAR_RE.search(line)
    if not m or not (m.start() == 0 or DEGREE_RE.search(line) or INSTITUTION_RE.search(line)):
        return line
    latin = _LATIN_HONOR_RE.search(line, m.end(1))
    return f"{line[:m.start()]}{', ' + latin[0] if latin else ''}  Expected {m.group(1)}"


def _school_beside_degree(line: str) -> str | None:
    undated = _strip_dates(EXPECTED_RE.sub("", EXPECTED_START_RE.sub("", line)))
    if not DEGREE_RE.search(undated) or len(DASH_FIELDS_RE.split(undated)) > 2:
        return None
    text = _extract_location(undated)[1]
    return next((p.strip() for p in re.split(r",|\s{2,}|\s+[–—-]\s+", text)
                 if INSTITUTION_RE.search(p) and not DEGREE_RE.search(p) and not _COLLEGE_PART_RE.match(p.strip())), None)


def _school_line(line: str) -> bool:
    return bool(INSTITUTION_RE.search(line) and not _names_degree(line) and not BULLET_RE.match(line)
                and not _COLLEGE_PART_RE.match(line.strip()) and ":" not in line and not _has_date(line))


def _school_under(line: str, below: str) -> bool:
    return bool(_has_date(line) and not _is_bare_date_line(line) and not INSTITUTION_RE.search(line)
                and _school_line(below))


def _parse_education(text: str) -> list[Education]:
    if not text.strip():
        return []
    entries = [_join_wrapped_school(_join_wrapped_degree([_date_last(ln)[0] for ln in entry]))
               for entry in _split_entries("\n".join(map(_year_expected, text.splitlines())), school_first=True)]
    # A school named on its own date line: the lines above it go back to
    # the school before. Before, they became this school's name, and the
    # school's own name was lost (a real resume, 2026-11-12).
    for i in range(1, len(entries)):
        if entries[i] and _school_on_date_line(entries[i]):
            anchor = next(j for j, ln in enumerate(entries[i]) if _has_date(ln))
            entries[i - 1] = entries[i - 1] + entries[i][:anchor]
            entries[i] = entries[i][anchor:]
    results: list[Education] = []
    for lines in entries:
        if not lines:
            continue
        lines = [_JOINING_GAP_RE.sub(" ", ln) for ln in lines]
        first = lines[0]
        all_text = "\n".join(lines)

        # Institution: usually the first field, but "Degree / School / Dates"
        # and "Degree | Dates | School" put it later — prefer a header line or
        # "|" field naming a school, not a degree
        anchor = next((i for i, ln in enumerate(lines)
                       if _has_date(ln)), 0)
        fields = [f.strip() for ln in lines[:anchor + 1] for f in ln.split("|")]
        named = next((f for f in fields if INSTITUTION_RE.search(f) and not _names_degree(f)), None)
        if named is None:
            named = _school_beside_degree(lines[anchor])
        if named is None and anchor + 1 < len(lines) and _school_under(lines[anchor], lines[anchor + 1]):
            named = lines[anchor + 1].strip()
            fields.append(named)
        inst_field = named or first.split("|")[0]
        inst = _strip_dates(EXPECTED_RE.sub("", EXPECTED_START_RE.sub("", inst_field))) or inst_field.strip()
        # The school's place: after a gap or as its own "|" field. It stayed
        # in the name ("Stony Brook University Stony Brook, NY"), or was lost
        location, rest = _extract_location(inst)
        if location:
            inst = rest
        else:
            location = next((loc for f in fields
                             for loc, left in [_extract_location("  " + _strip_dates(f))] if loc and not left), None)
            if location is None and _school_beside_degree(lines[anchor]):
                location = next((loc for f in DASH_FIELDS_RE.split(_strip_dates(EXPECTED_RE.sub("", lines[anchor])))
                                 if (loc := _extract_location(f)[0])), None)
        # A second degree at the school above ("M.S. ...  Expected May 2028"
        # / "B.S. ...  Expected May 2027" under one name): the same school.
        # Before, the degree line became a school of its own.
        if named is None and DEGREE_RE.search(inst) and results:
            inst, location = results[-1].institution, location or results[-1].location
        # "School - B.S. Computer Science - May 2028 - GPA 3.7" on one line:
        # the school is the dash fields before the degree, so "University of
        # Wisconsin - Madison - B.S." keeps "Madison"
        dash_fields = DASH_FIELDS_RE.split(first)
        if "|" not in first and len(dash_fields) > 2 and DEGREE_RE.search(inst):
            school = list(itertools.takewhile(
                lambda f: not (DEGREE_RE.search(f) or _has_date(f) or GPA_RE.search(f)), dash_fields))
            inst = " - ".join(school).strip() or inst

        # Dates: the start too, which was dropped, so "Aug 2023 - May 2027"
        # printed "May 2027" alone
        start, end = _parse_date_range(all_text)
        years = _years_only(all_text)
        if end is None:
            # "... - May 2028 - GPA 3.7": a dash field, not a line's end
            dated = next((f.strip() for f in dash_fields if _parse_date_range(f.strip())[1]), None)
            if dated is not None:
                end = _parse_date_range(dated)[1]
                years = [y for y in years if y != "end_date"] + [y for y in _years_only(dated) if y == "end_date"]

        # GPA: the cumulative one; a major's stays a line, as written
        gpas = gpa_matches(all_text)
        gpa_m = next((m for m, major in gpas if major is None), None)
        gpa = float(gpa_m.group(1)) if gpa_m else None
        gpa_scale = float(gpa_m.group(2)) if gpa_m and gpa_m.group(2) else None

        # Degree, read with each "City, ST" out of the way: "Boston, MA"
        # read as a master's degree
        degree_text = re.sub(r',\s*[A-Z]{2}\b', ',', all_text)
        deg_m = DEGREE_RE.search(degree_text)
        degree = deg_m.group(1) if deg_m else None

        # Field of study: look for "Major(s):" or ": <field>" pattern, or text after degree
        field = None
        for ln in lines[1:]:
            # "Major:", "Majors:", "Majors (B.S.):"
            m = re.search(r'Majors?\s*(?:\([^)]*\))?\s*:\s*(.*?)(?:GPA|$)', ln, re.IGNORECASE)
            if m and m.group(1).strip():
                field = re.sub(r'\s*;.*', '', m.group(1).strip())
                break
        if field is None:
            # "B.S. in Computer Science", "Bachelor of Science in X", "B.S., X"
            m = DEGREE_FIELD_RE.search(degree_text)
            if m and m.group("field").strip():
                # "Computer Science  GPA: 3.81/4.00": the field ends at a PDF gap or the GPA
                field = re.split(r'\s{2,}|\s*\bGPA\b', m.group("field").strip(), flags=re.IGNORECASE)[0].strip()
                # nor a date: "B.S. Expected May 2027" names no field
                field = _strip_dates(EXPECTED_RE.sub("", field)) or None
                # "Computer Science, Honors", "..., magna cum laude": the comma
                # ended the field, and the honors were dropped (KAN-813)
                field = field and re.sub(r"^(?:Specialization|Concentration|Emphasis)\s+in\s+", "", field, flags=re.IGNORECASE)
                if field and (short := re.search(r"\s*\(([A-Z][A-Za-z.]{1,6})\)$", field)) and DEGREE_RE.fullmatch(short[1]):
                    field = field[:short.start()]
                if field and (honor := _HONOR_AFTER_FIELD_RE.match(degree_text, m.end("field"))):
                    field = f"{field}, {honor.group(1)}"
        if field == inst:
            field = None
        # "Hack Reactor / Software Engineering Immersive": a program with no
        # degree word names what was studied
        if degree is None and field is None:
            field = _program_name(lines, inst)
        # "B.S. in Computer Science | Minor in Writing & Rhetoric": the minor goes
        # after the major, since an entry has no field of its own for it, and it
        # was dropped
        minor = MINOR_RE.search(all_text)
        if field and minor and "minor" not in field.lower():
            field = f"{field}, minor in {minor.group(1).strip()}"
        # a specialization the same way: "Computer Science, specialization in
        # AI/ML" (the comma ended the field, and it was dropped)
        special = SPECIALIZATION_RE.search(all_text)
        if field and special and special.group(1).lower() not in field.lower() and special.group(2).strip().lower() != field.lower():
            field = f"{field}, {special.group(1).lower()} in {special.group(2).strip()}"

        # Description: coursework + other non-header lines
        desc_parts: list[str] = []
        for ln in lines[1:]:
            stripped = ln.strip()
            if COURSEWORK_RE.match(stripped):
                desc_parts.append(stripped)
            elif BULLET_RE.match(stripped):
                desc_parts.append(BULLET_RE.sub("", stripped).strip())
            elif beside := _COURSEWORK_AFTER_RE.search(stripped):
                desc_parts.append(beside.group(1).strip())
            elif desc_parts and (desc_parts[-1].endswith((",", ":")) or stripped[0].islower()
                                 or (COURSEWORK_RE.match(desc_parts[-1]) and len(desc_parts[-1]) >= 60
                                     and not desc_parts[-1].endswith("."))
                                 # a narrow column wraps a short course list too
                                 or (COURSEWORK_RE.match(desc_parts[-1]) and "," in stripped
                                     and ":" not in stripped and not desc_parts[-1].endswith("."))):
                # a PDF-wrapped coursework or bullet line, or the list
                # under a "Relevant Coursework:" heading; a long course list
                # wraps mid-name ("…, Artificial" / "Intelligence")
                desc_parts[-1] = _wrap_join(desc_parts[-1], stripped)
        # "Honors:" wrapped onto a course list's last line starts its own line
        desc_parts = [part for d in desc_parts for part in _EDUCATION_LABEL_RE.split(d)]
        # A major's GPA from anywhere in the entry is a line of its own
        desc_parts += [line for _, line in gpas
                       if line and not any(line.casefold() in " ".join(d.split()).casefold() for d in desc_parts)]
        desc = "\n".join(re.sub(r'\s{2,}', ' ', d) for d in desc_parts) if desc_parts else None

        deans, latin = _DEANS_LIST_RE.search(all_text), _LATIN_HONOR_RE.search(all_text)
        honors = [" ".join(h.split()) for h in (deans and deans[1], latin and latin[0])
                  if h and h.casefold() not in f"{field} {desc}".casefold()]
        results.append(Education(
            institution=inst, degree=degree, field_of_study=field, location=location,
            gpa=gpa, gpa_scale=gpa_scale,
            honors=", ".join(honors) or None,
            start_date=start, end_date=end, year_only=years, description=desc,
        ))
    return results


def _parse_experience(text: str) -> list[Experience]:
    if not text.strip():
        return []
    entries = _split_entries(text, org_below=True)
    markers = any(BULLET_RE.match(ln.strip()) for ln in text.splitlines() if ln.strip())
    results: list[Experience] = []
    for lines in entries:
        if not lines:
            continue

        # Find the line with the date range
        date_idx = None
        for i, ln in enumerate(lines):
            if (DATE_RANGE_RE.search(ln) or BARE_DATE_RE.search(ln)) and not BULLET_RE.match(ln):
                date_idx = i
                break
        if date_idx is None:
            continue

        date_line, dates_left = _date_last(lines[date_idx])
        start, end = _parse_date_range(date_line)
        years = _years_only(date_line)

        # Detect layout: if the line AFTER the date has a role keyword,
        # then date_line = company, next line = title + location.
        # Otherwise: line above = company, date_line = title.
        next_idx = date_idx + 1
        next_line = lines[next_idx].strip() if next_idx < len(lines) else ""
        # a dated line below is the next entry, not this one's title ("HR
        # Assistant, Wawel Logistics  (Jun 2018 – Feb 2021)", one role a line)
        title_below = bool(next_line
                           and not BULLET_RE.match(next_line)
                           and not _has_date(next_line)
                           and ROLE_KEYWORDS.search(next_line))
        # "Remote | May 2026 – Aug 2026": a bar between the place and the
        # dates is no text of its own
        date_location, date_rest = _extract_location(_strip_dates(date_line).strip().strip("|").strip())
        if not date_location and re.fullmatch(r'(?i)remote|hybrid', date_rest):
            date_location, date_rest = date_rest, ""

        if not date_rest and date_idx > 0:
            bullet_start = date_idx + 1
            above_location, above = _extract_location(lines[date_idx - 1].strip())
            if _place_alone(lines[date_idx - 1]) and date_idx > 1:
                # Title / Company / Location / Dates (a Word table's cells,
                # one a line): the place has a line of its own. Before, the
                # company became the title and the role was lost.
                date_location = date_location or above_location
                date_idx -= 1
                above_location, above = _extract_location(lines[date_idx - 1].strip())
            two_above = lines[date_idx - 2].strip() if date_idx > 1 else above
            pair = (_split_title_company(above) or _split_dash_title_company(above) or _gap_title_company(above)
                    or (_title_comma_org(above, False) if date_idx == 1 else None))
            if (comma := _title_comma_company(lines[date_idx - 1])) and not pair:
                pair, above_location = comma, _extract_location(lines[date_idx - 1].strip())[0]
            if pair:
                # Layout: Title | Company [| Location] / [Location |] Dates / bullets
                title, company = pair
                date_location = date_location or above_location
            else:
                # Layout: Title / Company / Dates+Location / bullets
                title, company = two_above, above
                # Company / Title order instead: the role keyword gives it away
                if ROLE_KEYWORDS.search(above) and not ROLE_KEYWORDS.search(two_above):
                    title, company = above, two_above
                # "Company  City, ST" over the dates: the company's place
                date_location = date_location or above_location
            location = date_location
        elif _split_title_company(date_rest):
            # Layout: Title | Company  Location | Dates / bullets
            title, company = _split_title_company(date_rest)
            location = date_location
            bullet_start = date_idx + 1
        elif date_idx == 0 and (pair := _split_dash_title_company(date_rest)):
            # Layout: Company - Title - Dates on one line / bullets. Before,
            # the whole "Company - Title" was the title, and a second such
            # entry took the first one's company.
            title, company = pair
            location = date_location
            bullet_start = date_idx + 1
        elif (date_idx == 0 and date_rest and not _org_below(date_line, next_line, markers)
                and (pair := _title_comma_org(date_rest, bool(date_location)))):
            # Layout: Title, Company [– Place]  Dates / bullets (Latex, compact)
            title, company = pair
            location = date_location
            bullet_start = date_idx + 1
        elif (date_idx == 0 and (pair := _role_comma_org(date_rest) or _role_groups(date_rest.rstrip(", ")))
                and not title_below):
            # Layout: Role, Group  Dates / bullets (a club's office)
            title, company = pair
            location = date_location
            bullet_start = date_idx + 1
        elif date_idx == 0 and date_rest and _org_below(date_line, next_line, markers):
            # Layout: Title  Dates / Company  Location / bullets
            title = date_rest
            location, company = _extract_location(next_line)
            location = location or date_location
            bullet_start = next_idx + 1
        elif dates_left and date_idx == 0 and (pair := _lead_title_company(date_rest)):
            # Layout: Dates  Title, Company / [Place  first bullet]
            title, company = pair
            location = date_location
            bullet_start = date_idx + 1
        elif title_below:
            # Layout: Company+Date / Title+Location / bullets
            company = BARE_DATE_RE.sub("", DATE_RANGE_RE.sub("", date_line)).strip().rstrip(",").rstrip("–—-").strip()
            # "Torrent Pumps, Milwaukee, WI  Jun 2024 – Aug 2024": the place is the company's
            company_place, company = _extract_location(company)
            location, title = _extract_location(next_line)
            location = location or company_place
            title = title.strip() or next_line.strip()
            bullet_start = next_idx + 1
        else:
            # Layout: Company / Title+Date / bullets  (or single-line)
            title = _strip_dates(date_line).rstrip(",").rstrip("–—-").strip()
            title = re.sub(r'\s*[;,]?\s*\(.*?\)\s*$', '', title).strip()
            if not title:
                title = date_line.strip()

            company = ""
            location = None
            header = lines[date_idx - 1].strip() if date_idx > 0 else ""
            if header:
                location, company = _extract_location(header)
                # "Clinical Pharmacist" / "Rand Central Hospital, Johannesburg,
                # South Africa (Feb 2018 – Present)": the role is above and the
                # organization holds the dates. The role keyword gives it away
                # (held-out set, 2026-12-11)
                if (company and ROLE_KEYWORDS.search(company) and not ROLE_KEYWORDS.search(title)
                        and not _title_comma_company(header) and not _split_title_company(header)):
                    org_place, org = _extract_location(title)
                    title, company = company, org
                    location = location or org_place
            if date_idx == 0:
                cleaned = DATE_RANGE_RE.sub("", date_line).strip()
                location, company = _extract_location(cleaned)
                if results and ROLE_KEYWORDS.search(company):
                    # A second role at the previous company, listed with no
                    # company line of its own
                    title = company.rstrip(", ")
                    company = results[-1].company_name
                    # and its place, when the line gave none
                    location = location or results[-1].location
                elif not title or title == company:
                    title = company
            bullet_start = date_idx + 1

        # "Boston, MA  Built a ...": the place shares a line with the first bullet
        if bullet_start < len(lines) and not location and (pm := _PLACE_TEXT_RE.match(lines[bullet_start].strip())):
            location = pm.group(1)
            lines[bullet_start] = lines[bullet_start].strip()[pm.end():]

        # A place on its own line under the entry's header ("Company | Title
        # | Dates" / "Portland, OR"): the entry's location, not a bullet
        if bullet_start < len(lines) and not location and _place_alone(lines[bullet_start]):
            location = _extract_location(lines[bullet_start].strip())[0]
            bullet_start += 1

        # "Role| C++, Python": the role is the title, the tools its skills
        title, technologies = split_tools(title)
        if not company:
            company = title

        desc = _bullets(lines[bullet_start:])

        results.append(Experience(
            company_name=company, title=title, location=location,
            start_date=start, end_date=end, year_only=years, description=desc, technologies=technologies,
        ))
    return results


def _skill_items(text: str) -> list[str]:
    """The names in a skills list: split at commas, semicolons, bars and
    bullets, never inside brackets, and a name with a list in brackets is
    the name and each item ("React (Next.js, Redux)" is three). Split at
    commas alone, "Python | Java | C++" and "Python; Java" read as one
    unknown name each, and "React (Next.js" and "Redux)" both fell out."""
    items, current, depth = [], [], 0
    for ch in text:
        if ch in "([":
            depth += 1
        elif ch in ")]" and depth:
            depth -= 1
        if depth == 0 and ch in ",;|•":
            items.append("".join(current))
            current = []
        else:
            current.append(ch)
    items.append("".join(current))
    names: list[str] = []
    for item in (i.strip() for i in items):
        listed = re.fullmatch(r'(.*?)\s*\((.*[,;].*)\)', item)
        if listed:
            names += [listed[1].strip(), *(x.strip() for x in re.split(r'[,;]', listed[2]))]
        else:
            names.append(item)
    return [n for n in names if n]


# "Languages – Python, Java": a short label before a spaced dash, then a list
_DASH_LABEL_RE = re.compile(r'^([A-Za-z][A-Za-z &/+]{1,30}?)\s+[–—-]\s+(.*[,;|].*)$')


def _parse_skills(text: str) -> list[Skill]:
    if not text.strip():
        return []
    results: list[Skill] = []
    category: str | None = None
    wrapped = False  # the line above ended in a comma: this line continues its list
    for line in text.splitlines():
        line = line.strip()
        if not line:
            continue
        dashed = None if ":" in line else _DASH_LABEL_RE.match(BULLET_RE.sub("", line).strip())
        if ":" in line or dashed or (wrapped and category):
            if ":" in line:
                category, rest = line.split(":", 1)
                category = BULLET_RE.sub("", category).strip()
            elif dashed:
                category, rest = dashed[1].strip(), dashed[2]
            else:
                rest = line
            wrapped = line.endswith(",")
            for name in _skill_items(rest):
                results.append(Skill(skill_name=name, category=category))
        else:
            category, wrapped = None, False
            line = BULLET_RE.sub("", line).strip()
            # two-column skill lists put several bullets on one line
            for name in _skill_items(line):
                results.append(Skill(skill_name=name))
    return results


# "| C++, Arduino  2023" or "| MongoDB2023" (a gap with no space): a year closing a project's line after its tools
_BAR_YEAR_RE = re.compile(r'(?:(?<=[A-Za-z)+#])|(?<=\w)\s+)((?:19|20)\d{2})$')
# a line that is only a domain: "courseplanner.example.com", "me.dev/app"
_BARE_LINK_RE = re.compile(r'(?:[\w-]+\.)+(?:com|org|net|io|dev|app|ai|co|edu|me|xyz|page)(?:/\S*)?', re.IGNORECASE)


def _parse_projects(text: str) -> list[Project]:
    if not text.strip():
        return []
    entries = [part for entry in _split_entries(text, named_on_date_line=True)
               for part in _split_undated_projects(entry)]
    results: list[Project] = []
    for lines in entries:
        if not lines:
            continue

        # First line has project name + optional tech parens + date
        first = _date_last(lines[0])[0]
        if ym := _LEAD_YEAR_RE.match(first):
            first = f"{first[ym.end():].strip()}  {ym.group(1)}"
        lines = [first, *lines[1:]]
        start, end = _parse_date_range(first)
        years = _years_only(first)
        # "Course Planner | Course Project  2023": a year alone after a PDF gap
        # is the project's year (January of it, marked year only)
        if not start and not end and (ym := re.search(r'\s{2,}((?:19|20)\d{2})\s*$', first)):
            end, years = date(int(ym.group(1)), 1, 1), ["end_date"]
            first = first[:ym.start()]
        name = BARE_DATE_RE.sub("", DATE_RANGE_RE.sub("", first)).strip().rstrip(",").rstrip("–—-").strip()
        # "Name | C++, Arduino  2023": a year alone after the tools is its end
        # (made-up set, 2026-12-10); a name like "Hackathon 2023" has no bar
        year_m = _BAR_YEAR_RE.search(name)
        if year_m and "|" in name and not (start or end):
            end, years = date(int(year_m.group(1)), 1, 1), ["end_date"]
            name = name[:year_m.start()].rstrip()
        technologies: list[str] = []
        name, technologies = split_tools(name)
        # "Habit Garden | Swift": one word after the bar is one tool, not a
        # subtitle (a subtitle is a phrase)
        if not technologies and (one := re.fullmatch(r'(.+?)\s*\|\s*([A-Za-z][\w.+#-]{0,24})', name)):
            name, technologies = one.group(1), [one.group(2)]
        # "Name (C++, Python)"
        paren = re.search(r'\s*\((.*?)\)\s*$', name)
        if paren:
            if "," in paren.group(1):
                technologies = technologies or [t.strip() for t in paren.group(1).split(",") if t.strip()]
            name = name[:paren.start()].strip()
        name = re.sub(r'\s{2,}', ' ', name)
        if not name:
            name = first.strip()

        # URL from any line
        url = None
        for ln in lines:
            url_m = URL_RE.search(ln)
            if url_m:
                url = url_m.group(0)
                break
        if not url:
            url = next((ln.strip() for ln in lines[1:] if _BARE_LINK_RE.fullmatch(ln.strip())), None)

        # a line that is only the link is the url above, not a bullet
        body = [ln for ln in lines[1:]
                if not URL_RE.fullmatch(ln.strip()) and not _BARE_LINK_RE.fullmatch(ln.strip())]
        # "Next.js, TypeScript, FastAPI" on its own line under the name is the
        # project's tools, as after a "|": before the first bullet, it was saved
        # as one, and its tools never reached the skills
        while body and not BULLET_RE.match(body[0].strip()) and is_tools_line(body[0]):
            technologies = technologies or tool_items(body[0])
            body = body[1:]
        desc = _bullets(body)

        results.append(Project(
            project_name=name, url=url, technologies=technologies,
            start_date=start, end_date=end, year_only=years, description=desc,
        ))
    return results


# "Habit Garden | Swift": a short name, one bar, a short phrase or one tool
_PROJECT_BAR_RE = re.compile(r'(?:\d{4}\s+)?[^|.]{2,50}\s\|\s[^|.,]{1,40}')


def _split_undated_projects(lines: list[str]) -> list[list[str]]:
    """Undated projects give `_split_entries` no date to split on, so one
    entry can hold several. Where bullets carry markers, a plain line is a
    new project's name when it holds a "|" ("Robot | C++, Python") or opens
    a new sentence after a finished bullet; a PDF-wrapped bullet line does
    neither."""
    if not any(BULLET_RE.match(ln) for ln in lines):
        # no markers: "Name | C++, Python" still opens a project (HTML export)
        out = []
        for i, ln in enumerate(lines):
            if (out and i > 0 and (_is_header_line(ln) or _LEAD_YEAR_RE.match(ln)) and len(ln) <= 90
                    and (split_tools(_strip_dates(ln))[1]
                         or (_PROJECT_BAR_RE.fullmatch(_strip_dates(ln)) and not ln.rstrip().endswith(".")))):
                out.append([ln])
            elif out:
                out[-1].append(ln)
            else:
                out.append([ln])
        return out
    marked = True
    out: list[list[str]] = []
    for i, ln in enumerate(lines):
        starts = i > 0 and not BULLET_RE.match(ln) and _is_header_line(ln) and (
            "|" in ln or (marked and lines[i - 1].rstrip().endswith(".")))
        if starts and out and (any(BULLET_RE.match(x) for x in out[-1]) or (not marked and len(out[-1]) > 1)):
            out.append([ln])
        elif out:
            out[-1].append(ln)
        else:
            out.append([ln])
    return out


# A citation's year: "(2025)" or "2025." anywhere in it
CITATION_YEAR_RE = re.compile(r'\b((?:19|20)\d{2})\b')


def _parse_publications(text: str) -> list[Project]:
    """One project per citation, named by the whole citation: no rule tells
    a paper's title from its authors. `_bullets` joins a citation's
    PDF-wrapped lines; its link becomes the project's url, its year the end."""
    results: list[Project] = []
    for item in (_bullets(text.splitlines()) or "").splitlines():
        url_m = URL_RE.search(item)
        name = URL_RE.sub("", item).strip().rstrip(",").strip()
        _, when = _parse_date_range(name)
        years = [y for y in _years_only(name) if y == "end_date"]
        year = CITATION_YEAR_RE.search(name)
        if when is None and year:
            when, years = date(int(year.group(1)), 1, 1), ["end_date"]
        # "Paper, Venue  May 2025": the month is the end, not the name
        name = _strip_dates(name) or name
        if name:
            results.append(Project(project_name=name, url=url_m.group(0) if url_m else None, end_date=when,
                                   year_only=years))
    return results


def _comma_issuer(text: str) -> tuple[str, str | None]:
    """"CFA Level I, CFA Institute": a name and its issuer joined by a comma
    and nothing else. Split at the last comma when the issuer is a short
    capitalized name with no digit ("Certified Scrum Master, 2023" has none)."""
    name, comma, issuer = text.rpartition(",")
    issuer = issuer.strip()
    # "Council for the Regulation of Engineering in Nigeria": a long body's
    # name has small words; its capitalized words stay few (held-out set)
    big = [w for w in issuer.split() if w.lower() not in _SMALL_WORDS]
    if comma and name.strip() and issuer[:1].isupper() and len(big) <= 6 and not re.search(r"\d", issuer):
        return name.strip(), issuer
    return _paren_issuer(text)


def _paren_issuer(text: str) -> tuple[str, str | None]:
    """"TOEIC (ETS)", "Dangerous Goods Handling (SCAL Academy)": the issuer in
    brackets at the end. Not the name's own initials ("Project Management
    Professional (PMP)") and nothing with a digit (a year, a score)."""
    m = re.fullmatch(r"(.+?)\s*\(([A-Z][^()\d]*)\)", text.strip())
    if not m:
        return text, None
    name, inside = m.group(1).strip(), m.group(2).strip()
    initials = "".join(w[0] for w in re.findall(r"[A-Za-z][\w'-]*", name) if w[0].isupper())
    if inside.replace(".", "").replace(" ", "").upper() in (initials.upper(), name.upper()):
        return text, None
    return name, inside


# The issuer a certification's name opens with, when the line names none:
# "AWS Cloud Quest: Cloud Practitioner" is Amazon Web Services'. Only a name
# that starts with the issuer's own name or mark, never a guess from a topic.
_CERT_ISSUERS = (
    (r"AWS|Amazon Web Services", "Amazon Web Services"),
    (r"Microsoft|Azure", "Microsoft"),
    (r"Google Cloud", "Google Cloud"),
    (r"Google", "Google"),
    (r"CompTIA", "CompTIA"),
    (r"Cisco", "Cisco"),
    (r"Oracle", "Oracle"),
    (r"Salesforce", "Salesforce"),
    (r"HubSpot", "HubSpot"),
    (r"IBM", "IBM"),
    (r"Red Hat", "Red Hat"),
    (r"Meta", "Meta"),
    (r"GIAC", "GIAC"),
)
_CERT_ISSUER_RES = [(re.compile(rf"(?:{lead})\b"), issuer) for lead, issuer in _CERT_ISSUERS]
# A level after a dash is part of the name ("AWS Certified Developer –
# Associate"), not its issuer
_CERT_LEVELS = {"associate", "professional", "specialty", "foundational", "practitioner", "expert",
                "fundamentals", "foundation", "advanced", "intermediate", "beginner"}
# The words around a date: "Issued Feb 2024", "Expires: 2026", "Credential ID 8F3K2"
_CERT_DATE_WORDS_RE = re.compile(
    r"[,|–—-]?\s*\b(?:issued|earned|obtained|completed|awarded|certified|expires?|expiry|expiration|"
    r"valid\s+(?:until|through|thru))\b\s*(?:on|in)?\s*:?\s*$", re.IGNORECASE)
_CERT_ID_RE = re.compile(r"[,|–—-]?\s*\b(?:credential|license|licence|certificate)\s*(?:id|no\.?|number|#)\s*:?\s*\S+",
                         re.IGNORECASE)


def _cert_date(line: str) -> tuple[str, date | None, list[str]]:
    """A certification line less its date, the date it was earned, and
    ["date"] when that is a year alone. Of a range ("Jan 2024 – Jan 2026",
    issued then expires) the first date is the one it was earned."""
    start, end = _parse_date_range(line)
    years = _years_only(line)
    when, field = (start, "start_date") if start else (end, "end_date")
    rest = _strip_dates(line)
    # "CompTIA Security+ (2024)", "Certified Scrum Master  2023": a year alone
    rest = re.sub(r'\s*\(((?:19|20)\d{2})\)\s*$', r' \1', rest)
    if year := YEAR_ONLY_RE.search(rest):
        if when is None:
            when, years, field = date(int(year.group(1)), 1, 1), ["end_date"], "end_date"
        rest = rest[:year.start()]
    for _ in range(2):  # "Issued Jan 2024, Expires Jan 2026" leaves both words
        rest = _CERT_DATE_WORDS_RE.sub("", rest.strip().rstrip(",|–—-").strip())
    return rest.strip().rstrip(",|–—-").strip(), when, ["date"] if when and field in years else []


def _is_own_code(name: str, code: str) -> bool:
    return bool(re.fullmatch(r"[A-Z]{3,6}", code)) and any(
        lead.match(name) and not lead.match(code) for lead, _ in _CERT_ISSUER_RES)


def _parse_certifications(text: str) -> list[Certification]:
    """One certification per line: "Name – Issuer", "Name | Issuer | Date",
    "Name, Issuer, Year", "Name (Issuer)"; the issuer and the date are
    optional. A bullet or a separator is never the name."""
    results: list[Certification] = []
    for line in text.splitlines():
        line = re.sub(r'^[–—*|]\s+', '', BULLET_RE.sub("", line.strip())).strip()
        line = _CERT_ID_RE.sub("", line).strip()
        if not line:
            continue
        line, when, years = _cert_date(line)
        if "|" in line:
            # "Name | Issuer": the name first, the issuer next
            parts = [p.strip() for p in line.split("|") if p.strip(" –—-")]
            parts = parts[:2]
        else:
            # Split on em-dash, en-dash, or " - ". The issuer is the last part:
            # "AWS Certified Solutions Architect – Professional – Amazon Web
            # Services" keeps "Professional" in its name.
            parts = [p.strip() for p in re.split(r'\s*[–—]\s*|\s+-\s+', line) if p.strip()]
            if len(parts) == 1:
                # a PDF gap between the name and its issuer: the dash was lost
                parts = re.split(r'\s{2,}', parts[0], maxsplit=1)
            if len(parts) == 1:
                whole = parts[0]
                parts = [p for p in _comma_issuer(whole) if p]
                if len(parts) > 1 and _is_own_code(*parts):
                    parts = [whole]
            if len(parts) > 1 and parts[-1].lower() in _CERT_LEVELS:
                parts = [" – ".join(parts)]
            if len(parts) > 2:
                parts = [" – ".join(parts[:-1]), parts[-1]]
        if not parts or not re.search(r'[A-Za-z0-9]', parts[0]):
            continue
        cert_name = parts[0]
        issuer = parts[1] if len(parts) > 1 else None
        if issuer is None:
            issuer = next((name for lead, name in _CERT_ISSUER_RES if lead.match(cert_name)), None)
        results.append(Certification(cert_name=cert_name, issuer=issuer, date=when, year_only=years))
    return results


# A year alone ends an award line ("Merit Scholarship  2024")
YEAR_ONLY_RE = re.compile(r'(?<![\d–\-])\b(\d{4})\s*$')


_LONE_DATE_RE = re.compile(rf'(?:{_MONTH_NAME}|(?:19|20)\d{{2}})', re.IGNORECASE)


def _join_wrapped_awards(lines: list[str]) -> list[str]:
    """A narrow column wraps each award over lines and wraps its date alone
    ("May" / "2025"). A date on a line of its own shows it; then an award
    runs to the line that ends in a year."""
    lines = [ln.strip() for ln in lines if ln.strip()]
    if not any(_LONE_DATE_RE.fullmatch(ln) for ln in lines):
        return lines
    out: list[str] = []
    open_item = False
    for ln in lines:
        if open_item:
            out[-1] = _wrap_join(out[-1], ln)
        else:
            out.append(ln)
        open_item = not re.search(r'(?<!\d)(?:19|20)\d{2}$', out[-1])
    return out


def _parse_awards(text: str) -> list[Award]:
    """One award per line: "Award – Issuer  Date" or "Award | Issuer | Date";
    the issuer and the date are optional."""
    results: list[Award] = []
    for line in _join_wrapped_awards(text.splitlines()):
        line = BULLET_RE.sub("", line.strip()).strip()
        if not line:
            continue
        # "2025  Dean's List – College": a year or month on the left, after a PDF gap
        if lead := re.match(rf'((?:{MONTH}\s+)?(?:19|20)\d{{2}})[ \t]{{2,}}(?=\S)', line):
            line = f"{line[lead.end():]}  {lead.group(1)}"
        _, when = _parse_date_range(line)
        years = ["date"] if "end_date" in _years_only(line) else []
        rest = _strip_dates(line)
        # "President's Club | Distribuidora Aztlán (2014)": the year in brackets
        rest = re.sub(r'\s*\(((?:19|20)\d{2})\)\s*$', r' \1', rest)
        year = YEAR_ONLY_RE.search(rest)
        if when is None and year:
            when, years = date(int(year.group(1)), 1, 1), ["date"]
        if year:
            rest = rest[:year.start()].strip().rstrip(",|–—-").strip()
        parts = [p.strip() for p in re.split(r'\s*[|–—]\s*|\s+-\s+|\s{2,}', rest, maxsplit=1)]
        if len(parts) == 1 and parts[0]:
            parts = [p or "" for p in _comma_issuer(parts[0])]
        if parts[0]:
            results.append(Award(title=parts[0], issuer=parts[1] if len(parts) > 1 and parts[1] else None, date=when,
                                 year_only=years))
    return results


# --- The header (KAN-436) ---------------------------------------------------
#
# The lines above the first heading: the name, the contact details, and
# whatever else a student put there ("Secret Clearance", "Open to
# relocation"). Read by these rules alone, never by a model (ADR 0007, "The
# contact block stays home"), for upload to fill the profile's empty fields
# (`services/header_fill.py`).

# The header is the contact block: a heading further down than this means
# the resume opens with text that is no header
HEADER_LINES = 12
_HEADER_EMAIL_RE = re.compile(r'(?:mailto:)?([\w.+-]+@[\w-]+(?:\.[\w-]+)+)', re.IGNORECASE)
# A link: a scheme or "www.", or a host with a path, or a bare host on a
# site's usual ending ("janedoe.dev"); the email went first, so no "@" is left
_HEADER_URL_RE = re.compile(
    r'(?:https?://|www\.)[^\s|,;]+'
    r'|(?<![\w@.])[\w-]+(?:\.[\w-]+)*\.[A-Za-z]{2,}/[^\s|,;]*'
    r'|(?<![\w@.])[\w-]+(?:\.[\w-]+)*\.(?:com|dev|io|me|net|org|edu|co|ai|app|site|tech|xyz|page|info'
    # a country ending, for a portfolio on one ("sophietremblay.example.ca")
    r'|uk|ca|au|de|fr|nl|se|es|ie|nz|sg|pt|ch|dk|fi|pl|jp|kr|cn|za|mx|br|in)\b(?!\.\w)',
    re.IGNORECASE,
)
# A phone: "+" and a country code with two to five groups of digits (8 to 15
# digits in all, checked by the caller), or ten digits in the US groups
_HEADER_PHONE_RE = re.compile(
    r'(?<![\w+])(?:\+\d{1,3}(?:[\s.-]?\(?\d{1,5}\)?){2,5}(?!\w)'
    r'|(?:\+\d{1,3}[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}(?!\w))')
# A PDF icon font draws "+" as a private-use glyph glued to a long number
_HEADER_GLYPH_PLUS_RE = re.compile(r'[\ue000-\uf8ff](?=(?:\d[\s.-]?){11})')
# A place outside the US: "City, Country", "City, Region", "City, ON" (a
# Canadian province) or "City NSW" (an Australian state); the second part
# must be one the gazetteer (data/places.tsv) knows
_HEADER_WORLD_PLACE_RE = re.compile(
    r"([A-ZÀ-Ý][\w.'’\-]*(?:\s+[A-ZÀ-Ý][\w.'’\-]*){0,3}?)(,\s*|\s+)([A-ZÀ-Ý][\w.'’\- ]*)")
_CA_PROVINCES = frozenset({"ON", "BC", "AB", "QC", "MB", "SK", "NS", "NB", "NL", "PE", "YT", "NU"})
_AU_STATES = frozenset({"NSW", "VIC", "QLD", "TAS", "ACT"})
# "City, ST" or "City, ST 11790", the whole piece; a street before it is
# taken off first, since an address is never kept
_HEADER_PLACE_RE = re.compile(
    r"([A-Z][A-Za-z.'\-]*(?:\s+[A-Z][A-Za-z.'\-]*){0,3}),\s*([A-Z]{2})(?:\s+\d{5}(?:-\d{4})?)?$")
_HEADER_STREET_RE = re.compile(r'^\d+\s+[\w .\'-]+?,\s*(?=[A-Z])')
# How the pieces of a contact line are set apart
_HEADER_SPLIT_RE = re.compile(r'\s*[|•·◆♦⋄✉☎]\s*|;\s+|\t|\s{2,}|\s+[–—/]\s+')
# A label before a value ("Email: ...", "LinkedIn: ...")
_HEADER_LABEL_RE = re.compile(
    r'^(?:e-?mail|phone|tel|mobile|cell|linkedin|github|portfolio|website|web|address|location|links?)\s*:\s*',
    re.IGNORECASE,
)
# "U.S. Citizen" belongs to Application Questions, which prints it itself
_HEADER_CITIZEN_RE = re.compile(r'^u\.?\s?s\.?\s+citizen(?:ship)?$', re.IGNORECASE)
# Free text kept for the Additional line: a short phrase, never a sentence
_HEADER_TEXT_WORDS = 8
_HEADER_TEXT_CHARS = 60


@dataclass(frozen=True)
class HeaderReading:
    """What a resume's header holds, by the parser's rules (`read_header`).
    `links` are the links that are neither LinkedIn nor GitHub, in order;
    `text` is the free text left once the name and every contact detail
    are taken out, a phrase per item."""

    email: str | None = None
    phone: str | None = None
    location: str | None = None
    linkedin: str | None = None
    github: str | None = None
    links: tuple[str, ...] = ()
    text: tuple[str, ...] = ()


def header_lines(raw_text: str) -> list[str]:
    """The lines above the first heading, when it is in the first
    HEADER_LINES lines; none when no heading is there."""
    lines = [ln.strip() for ln in _clean_text(raw_text).splitlines() if ln.strip()]
    for at, line in enumerate(lines[:HEADER_LINES + 1]):
        if section_of(line):
            return lines[:at]
    return []


def _world_place(piece: str) -> str | None:
    """A place the US rule skipped, when its last part is a province, a
    state, or a country or region the gazetteer knows."""
    if re.fullmatch(_CITY_STATES, piece.strip()):
        return piece.strip()
    m = _HEADER_WORLD_PLACE_RE.fullmatch(piece)
    if not m:
        return None
    last = m.group(3).strip()
    if m.group(2).strip():  # "City, Last"
        if last in _CA_PROVINCES or last in _AU_STATES:
            return piece
        from app.services.location_resolver import load_gazetteer, normalize
        gaz = load_gazetteer()
        key = normalize(last)
        return piece if key in gaz.countries or key in gaz.regions else None
    return piece if last in _AU_STATES else None


def _join_wrapped_links(lines: list[str]) -> list[str]:
    """A link cut at a hyphen by a line wrap ("linkedin.com/in/arjunmehta-"
    then "dev") is joined to its tail."""
    out: list[str] = []
    for line in lines:
        if out and out[-1].endswith("-") and re.fullmatch(r'[\w.]+', line) and not section_of(line) \
                and (m := list(_HEADER_URL_RE.finditer(out[-1]))) and m[-1].end() == len(out[-1]):
            out[-1] += line
        else:
            out.append(line)
    return out


def _link(url: str) -> str:
    url = url.rstrip(".)")
    return url if re.match(r'https?://', url, re.IGNORECASE) else f"https://{url}"


def _phrase(piece: str) -> str | None:
    """A piece of free text worth keeping: short, no sentence, no
    citizenship (Application Questions prints it)."""
    piece = piece.strip(" ,;:-–—|()[]")
    words = piece.split()
    # a lone "in" is the LinkedIn icon's letters, drawn as text
    if not words or not re.search(r'[A-Za-z]', piece) or _HEADER_CITIZEN_RE.match(piece) or piece == "in":
        return None
    # "Authorized to work in the U.S." ends in an abbreviation, not a sentence
    ends = piece.endswith(("!", "?")) or (piece.endswith(".") and not re.search(r'\b(?:[A-Za-z]\.){1,3}$', piece))
    sentence = ends and len(words) >= 3
    if sentence or len(words) > _HEADER_TEXT_WORDS or len(piece) > _HEADER_TEXT_CHARS:
        return None
    return piece


def read_header(raw_text: str) -> HeaderReading:
    """The resume's header read by rules: the first email and phone, a
    "City, ST" place, the LinkedIn and GitHub links, the other links, and
    the short phrases left (a clearance, "Open to relocation"). The first
    line is the name and is skipped unless it holds a contact detail; a
    sentence (an objective written above the first heading) is never kept."""
    found: dict[str, str] = {}
    links: list[str] = []
    text: list[str] = []
    for at, line in enumerate(_join_wrapped_links(header_lines(raw_text))):
        line = _HEADER_GLYPH_PLUS_RE.sub("+", line)
        # A line that reads as a sentence is an objective or a summary
        if len(line.split()) > 2 * _HEADER_TEXT_WORDS and not _HEADER_SPLIT_RE.search(line):
            continue
        name_line = at == 0
        for piece in _HEADER_SPLIT_RE.split(line):
            piece = _HEADER_LABEL_RE.sub("", piece.strip())
            for match in _HEADER_EMAIL_RE.finditer(piece):
                found.setdefault("email", match.group(1))
                name_line = False
            piece = _HEADER_EMAIL_RE.sub(" ", piece)
            for match in _HEADER_URL_RE.finditer(piece):
                url = _link(match.group(0))
                host = re.sub(r'^https?://(?:www\.)?', "", url, flags=re.IGNORECASE).lower()
                kind = "linkedin" if host.startswith("linkedin.com") else (
                    "github" if host.startswith("github.com") else None)
                if kind and kind not in found:
                    found[kind] = url
                elif url not in links:
                    links.append(url)
                name_line = False
            piece = _HEADER_URL_RE.sub(" ", piece)
            for match in _HEADER_PHONE_RE.finditer(piece):
                if 8 <= len(re.sub(r'\D', '', match.group(0))) <= 15:
                    found.setdefault("phone", match.group(0).strip())
                    name_line = False
            piece = " ".join(_HEADER_PHONE_RE.sub(" ", piece).split())
            place = _HEADER_PLACE_RE.fullmatch(_HEADER_STREET_RE.sub("", piece))
            if place and place.group(2) in US_STATES:
                found.setdefault("location", f"{place.group(1)}, {place.group(2)}")
                continue
            if world := _world_place(piece):
                found.setdefault("location", world)
                continue
            if name_line or _HEADER_STREET_RE.match(piece):
                continue
            if (phrase := _phrase(piece)) and phrase not in text:
                text.append(phrase)
    return HeaderReading(
        email=found.get("email"), phone=found.get("phone"), location=found.get("location"),
        linkedin=found.get("linkedin"), github=found.get("github"),
        links=tuple(links), text=tuple(text),
    )
