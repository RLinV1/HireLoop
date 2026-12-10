"""
Make the varied resume set: `data/reading_set_varied/`, thirteen made-up people
in layouts and formats the other sets lack, each with its answer key. By hand,
never in CI; its output is committed.

    uv run python -m app.scripts.make_varied_set [--chrome PATH]
    uv run python -m app.scripts.reading_score --set data/reading_set_varied --offline

What it adds to the persona set:

- True two-column pages (a main column and a narrow column of Education and
  Skills on the right or the left, and a two-column header) that a reader
  walking the page top to bottom meets as interleaved lines.
- PDFs that look like exports: Word's "Save as PDF", Google Docs, and a
  designer template (icon glyphs, ALL-CAPS and letter-spaced headings,
  coloured section bars).
- Other countries' habits: a UK CV ("Personal Profile", "BSc (Hons)",
  "Sept 2019 – June 2022"), India ("B.Tech", "CGPA 8.7/10", "2019 - 2023"),
  Germany and the EU ("03/2021 – 08/2023", "2021-03 – 2023-08", "M.Sc."),
  Canada ("Toronto, ON", co-op terms), Australia ("Sydney NSW") and
  DD.MM.YYYY dates.
- Degrees the others skip: Ph.D. in X, Doctor of Philosophy, X, PhD
  Candidate, an MBA, an associate degree, a bootcamp immersive and a
  certificate.
- One Word file with a two-column table.

Chrome prints the HTML ones; python-docx writes the Word one. Every person is
made up; the emails use example.com and the phones are 555 numbers (the UK
ones are Ofcom's drama range). A key holds what a careful person would type
into a profile from the resume: "BSc (Hons)" is the degree, "2:1" and "First
Class Honours" are left out, and "CGPA 8.7/10" is a GPA of 8.7.
"""

import argparse
import calendar
import json
import subprocess
import tempfile
from pathlib import Path

from docx import Document
from docx.shared import Pt

from app.scripts.make_persona_set import contact_bits, h, key_of
from app.scripts.make_reading_set import find_chrome

OUT = Path(__file__).resolve().parents[2] / "data" / "reading_set_varied"
MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
]
RENDER_ONLY = ("gpa_text", "extra", "degstyle")


def when(value: str | None, kind: str, end: bool = False) -> str:
    """One date as the resume writes it. `kind` is the resume's date habit."""
    if not value:
        return ""
    if value == "present":
        return {"dmy": "to date", "iso": "heute"}.get(kind, "Present")
    if "-" not in value:
        return value
    year, month = value.split("-")
    name = MONTHS[int(month) - 1]
    if kind == "uk":
        return f"{'Sept' if month == '09' else name if len(name) <= 5 else name[:3]} {year}"
    if kind == "long":
        return f"{name} {year}"
    if kind == "num":
        return f"{month}/{year}"
    if kind == "iso":
        return value
    if kind == "dmy":
        day = calendar.monthrange(int(year), int(month))[1] if end else 1
        return f"{day:02d}.{month}.{year}"
    if kind == "year":
        return year
    return f"{name[:3]} {year}"


def span(e: dict, kind: str, dash: str = " – ") -> str:
    start, end = when(e.get("start"), kind), when(e.get("end"), kind, end=True)
    if e.get("expected"):
        end = f"Expected {end}"
    return f"{start}{dash}{end}" if start and end else start or end


def degree_line(e: dict) -> str:
    degree, field = e.get("degree"), e.get("field_of_study")
    style = e.get("degstyle", "in")
    if not (degree and field):
        return degree or field or ""
    if style == "cand":
        return f"{degree} Candidate, {field}"
    sep = {
        "in": f"{degree} in {field}",
        "comma": f"{degree}, {field}",
        "space": f"{degree} {field}",
        "dash": f"{degree} – {field}",
    }
    return sep[style]


PEOPLE = [
    {
        "slug": "01_uk_graduate_cv",
        "layout": "twocol_right",
        "fmt": "uk",
        "edfmt": "uk",
        "doc_title": "Curriculum Vitae",
        "headings": {"summary": "Personal Profile", "experience": "Employment History"},
        "person": {
            "name": "Oliver Hartley",
            "email": "oliver.hartley@example.com",
            "phone": "+44 7700 900555",
            "location": "Manchester, UK",
            "linkedin": "linkedin.com/in/oliverhartley",
            "github": "github.com/ohartley",
            "portfolio": None,
        },
        "summary": "Computer science graduate with a year of professional experience writing web services in C# and TypeScript.",
        "entries": [
            {
                "section": "experience",
                "title": "Junior Software Developer",
                "organization": "Mercia Digital",
                "location": "Leeds, UK",
                "start": "2022-08",
                "end": "present",
                "bullets": [
                    "Built a booking API in C# that handles 5,000 requests a day",
                    "Wrote the team's first end-to-end tests with Playwright",
                ],
            },
            {
                "section": "experience",
                "title": "Placement Student Developer",
                "organization": "Pennine Insurance",
                "location": "Manchester, UK",
                "start": "2020-07",
                "end": "2021-06",
                "bullets": [
                    "Moved a claims form from jQuery to React, cutting load time by half"
                ],
            },
            {
                "section": "education",
                "title": "University of Manchester",
                "location": "Manchester, UK",
                "degree": "BSc (Hons)",
                "field_of_study": "Computer Science",
                "degstyle": "space",
                "extra": "First Class Honours",
                "start": "2019-09",
                "end": "2022-06",
            },
        ],
        "skills": ["C#", "TypeScript", "React", "SQL", "Azure", "Git"],
    },
    {
        "slug": "02_uk_word_export",
        "layout": "word",
        "fmt": "uk",
        "edfmt": "uk",
        "doc_title": "Curriculum Vitae",
        "headings": {
            "summary": "Personal Profile",
            "experience": "Career History",
            "skills": "Key Skills",
        },
        "person": {
            "name": "Charlotte Whitby",
            "email": "c.whitby@example.com",
            "phone": "+44 7700 900556",
            "location": "London, UK",
            "linkedin": "linkedin.com/in/charlottewhitby",
            "github": None,
            "portfolio": None,
        },
        "summary": "Marketing executive with four years in B2B and charity campaigns, now looking for a content lead role.",
        "entries": [
            {
                "section": "experience",
                "title": "Marketing Executive",
                "organization": "Thames Logistics",
                "location": "London, UK",
                "start": "2021-02",
                "end": "present",
                "bullets": [
                    "Grew newsletter subscribers from 3,000 to 11,000 in 18 months",
                    "Planned three trade shows with a combined budget of £90,000",
                ],
            },
            {
                "section": "experience",
                "title": "Communications Assistant",
                "organization": "Hope Street Trust",
                "location": "Bristol, UK",
                "start": "2019-07",
                "end": "2021-01",
                "bullets": ["Wrote the annual report and 60 social posts a month"],
            },
            {
                "section": "education",
                "title": "University of Leeds",
                "location": "Leeds, UK",
                "degree": "BA (Hons)",
                "field_of_study": "English Literature",
                "degstyle": "space",
                "extra": "2:1",
                "start": "2016-09",
                "end": "2019-06",
            },
        ],
        "skills": ["Copywriting", "SEO", "Mailchimp", "Google Analytics", "Canva"],
    },
    {
        "slug": "03_india_btech_designer",
        "layout": "canva",
        "fmt": "mon",
        "edfmt": "year",
        "person": {
            "name": "Arjun Mehta",
            "email": "arjun.mehta@example.com",
            "phone": "+91 555 010 2234",
            "location": "Bengaluru, Karnataka",
            "linkedin": "linkedin.com/in/arjunmehta-dev",
            "github": "github.com/arjunm",
            "portfolio": None,
        },
        "summary": "Full-stack engineer with two years at a product company, strong in Java and React.",
        "entries": [
            {
                "section": "experience",
                "title": "Software Engineer",
                "organization": "Flipkart",
                "location": "Bengaluru, Karnataka",
                "start": "2023-07",
                "end": "present",
                "bullets": [
                    "Rebuilt the seller onboarding flow in React, raising completion from 61% to 79%",
                    "Cut checkout API latency by 35% with Redis caching",
                ],
            },
            {
                "section": "experience",
                "title": "Software Intern",
                "organization": "Zoho",
                "location": "Chennai, Tamil Nadu",
                "start": "2022-05",
                "end": "2022-07",
                "bullets": ["Added audit logs to the CRM's export module"],
            },
            {
                "section": "education",
                "title": "RV College of Engineering",
                "location": "Bengaluru, Karnataka",
                "degree": "B.Tech",
                "field_of_study": "Computer Science and Engineering",
                "degstyle": "comma",
                "gpa": 8.7,
                "gpa_text": "CGPA 8.7/10",
                "start": "2019",
                "end": "2023",
            },
        ],
        "skills": ["Java", "Spring Boot", "React", "MySQL", "Redis", "Docker"],
    },
    {
        "slug": "04_germany_msc_numeric",
        "layout": "twocol_left",
        "fmt": "num",
        "edfmt": "num",
        "person": {
            "name": "Katja Brandt",
            "email": "katja.brandt@example.com",
            "phone": "+49 555 0198 3321",
            "location": "Berlin, Germany",
            "linkedin": "linkedin.com/in/katjabrandt",
            "github": "github.com/kbrandt",
            "portfolio": None,
        },
        "entries": [
            {
                "section": "experience",
                "title": "Data Engineer",
                "organization": "Spree Mobility GmbH",
                "location": "Berlin, Germany",
                "start": "2021-03",
                "end": "2023-08",
                "bullets": [
                    "Moved 40 nightly batch jobs from cron to Airflow",
                    "Cut the warehouse bill by 22% by partitioning the event tables",
                ],
            },
            {
                "section": "experience",
                "title": "Working Student, Data",
                "organization": "Zalando SE",
                "location": "Berlin, Germany",
                "start": "2019-10",
                "end": "2021-02",
                "bullets": ["Built a returns dashboard in Looker used by 25 analysts"],
            },
            {
                "section": "education",
                "title": "Humboldt-Universität zu Berlin",
                "location": "Berlin, Germany",
                "degree": "M.Sc.",
                "field_of_study": "Computer Science",
                "degstyle": "comma",
                "start": "2018-10",
                "end": "2021-02",
            },
            {
                "section": "education",
                "title": "Universität Potsdam",
                "location": "Potsdam, Germany",
                "degree": "B.Sc.",
                "field_of_study": "Computer Science",
                "degstyle": "comma",
                "start": "2015-10",
                "end": "2018-09",
            },
        ],
        "skills": ["Python", "SQL", "Airflow", "dbt", "Snowflake", "Terraform"],
    },
    {
        "slug": "05_eu_iso_dates_gdocs",
        "layout": "gdocs",
        "fmt": "iso",
        "edfmt": "iso",
        "person": {
            "name": "Jonas Weber",
            "email": "jonas.weber@example.com",
            "phone": "+49 555 0142 7790",
            "location": "Hamburg, Germany",
            "linkedin": "linkedin.com/in/jonasweber-hh",
            "github": None,
            "portfolio": None,
        },
        "entries": [
            {
                "section": "experience",
                "title": "Embedded Software Engineer",
                "organization": "Elbe Robotics GmbH",
                "location": "Hamburg, Germany",
                "start": "2021-03",
                "end": "present",
                "bullets": [
                    "Wrote the motor control firmware for a warehouse shuttle in C++",
                    "Brought unit-test coverage of the firmware from 12% to 68%",
                ],
            },
            {
                "section": "experience",
                "title": "Intern, Firmware",
                "organization": "Siemens AG",
                "location": "Munich, Germany",
                "start": "2020-04",
                "end": "2020-09",
                "bullets": ["Ported a CAN bus driver to a new microcontroller"],
            },
            {
                "section": "education",
                "title": "Technische Universität Hamburg",
                "location": "Hamburg, Germany",
                "degree": "B.Sc.",
                "field_of_study": "Electrical Engineering",
                "degstyle": "comma",
                "start": "2017-10",
                "end": "2021-02",
            },
        ],
        "skills": ["C++", "C", "RTOS", "CAN bus", "Python", "Git"],
    },
    {
        "slug": "06_mba_dmy_dates",
        "layout": "spaced",
        "fmt": "dmy",
        "edfmt": "dmy",
        "person": {
            "name": "Maria Santos",
            "email": "maria.santos@example.com",
            "phone": "+351 555 010 442",
            "location": "Lisbon, Portugal",
            "linkedin": "linkedin.com/in/mariasantos-ops",
            "github": None,
            "portfolio": None,
        },
        "summary": "Operations manager with an MBA and eight years in retail supply chains.",
        "entries": [
            {
                "section": "experience",
                "title": "Operations Manager",
                "organization": "Atlantic Retail Group",
                "location": "Lisbon, Portugal",
                "start": "2019-02",
                "end": "present",
                "bullets": [
                    "Cut stock-outs by 30% across 42 stores by rebuilding the reorder rules",
                    "Led a team of 18 across two distribution centres",
                ],
            },
            {
                "section": "experience",
                "title": "Supply Chain Analyst",
                "organization": "Sonae",
                "location": "Porto, Portugal",
                "start": "2016-09",
                "end": "2019-01",
                "bullets": ["Forecast demand for 3,000 products in Excel and Power BI"],
            },
            {
                "section": "education",
                "title": "Nova School of Business and Economics",
                "location": "Lisbon, Portugal",
                "degree": "MBA",
                "field_of_study": "Business Administration",
                "degstyle": "comma",
                "start": "2017-09",
                "end": "2019-01",
            },
            {
                "section": "education",
                "title": "Universidade do Porto",
                "location": "Porto, Portugal",
                "degree": "Bachelor of Science",
                "field_of_study": "Industrial Engineering",
                "start": "2012-09",
                "end": "2016-07",
            },
        ],
        "skills": ["Excel", "Power BI", "SAP", "Lean Six Sigma", "SQL"],
    },
    {
        "slug": "07_canada_coop_header",
        "layout": "twocol_header",
        "fmt": "mon",
        "edfmt": "mon",
        "person": {
            "name": "Sophie Tremblay",
            "email": "sophie.tremblay@example.com",
            "phone": "(555) 340-7712",
            "location": "Toronto, ON",
            "linkedin": "linkedin.com/in/sophietremblay",
            "github": "github.com/stremblay",
            "portfolio": "sophietremblay.example.ca",
        },
        "summary": "Fourth-year engineering student with four co-op terms in software and embedded systems.",
        "entries": [
            {
                "section": "experience",
                "title": "Software Developer (Co-op)",
                "organization": "Shopify",
                "location": "Ottawa, ON",
                "start": "2025-01",
                "end": "2025-04",
                "bullets": [
                    "Added a rate limiter to the storefront API that blocked 2 million bot requests a day"
                ],
            },
            {
                "section": "experience",
                "title": "Embedded Developer (Co-op)",
                "organization": "Bombardier",
                "location": "Montreal, QC",
                "start": "2024-05",
                "end": "2024-08",
                "bullets": ["Wrote test rigs in Python for cabin pressure sensors"],
            },
            {
                "section": "experience",
                "title": "QA Analyst (Co-op)",
                "organization": "Wealthsimple",
                "location": "Toronto, ON",
                "start": "2023-05",
                "end": "2023-08",
                "bullets": ["Automated 120 regression checks in Cypress"],
            },
            {
                "section": "education",
                "title": "University of Waterloo",
                "location": "Waterloo, ON",
                "degree": "Bachelor of Applied Science",
                "field_of_study": "Mechatronics Engineering",
                "gpa": 3.8,
                "gpa_text": "GPA 3.8/4.0",
                "start": "2022-09",
                "end": "2027-04",
                "expected": True,
            },
        ],
        "skills": ["Python", "C++", "TypeScript", "Cypress", "ROS", "Git"],
    },
    {
        "slug": "08_australia_canva",
        "layout": "canva",
        "fmt": "mon",
        "edfmt": "mon",
        "tint": "#1f6f5c",
        "person": {
            "name": "Liam Nguyen",
            "email": "liam.nguyen@example.com.au",
            "phone": "+61 555 010 128",
            "location": "Sydney NSW",
            "linkedin": "linkedin.com/in/liamnguyen-fin",
            "github": None,
            "portfolio": None,
        },
        "summary": "Finance graduate working as a credit analyst, studying towards the CFA exams.",
        "entries": [
            {
                "section": "experience",
                "title": "Credit Analyst",
                "organization": "Harbour Bank",
                "location": "Sydney NSW",
                "start": "2023-02",
                "end": "present",
                "bullets": [
                    "Reviewed 60 commercial loan applications a quarter",
                    "Built the bank's covenant tracker in Excel and VBA",
                ],
            },
            {
                "section": "experience",
                "title": "Graduate Intern",
                "organization": "Westpac",
                "location": "Sydney NSW",
                "start": "2022-11",
                "end": "2023-01",
                "bullets": ["Cleaned a 200,000-row loan book for the risk team"],
            },
            {
                "section": "education",
                "title": "University of New South Wales",
                "location": "Sydney NSW",
                "degree": "Bachelor of Commerce",
                "field_of_study": "Finance",
                "start": "2019-02",
                "end": "2022-11",
            },
            {
                "section": "certifications",
                "title": "CFA Level I",
                "issuer": "CFA Institute",
            },
        ],
        "skills": ["Excel", "VBA", "Financial Modelling", "Bloomberg", "SQL"],
    },
    {
        "slug": "09_phd_materials_twocol",
        "layout": "twocol_right",
        "fmt": "long",
        "edfmt": "long",
        "person": {
            "name": "Neha Kapoor",
            "email": "neha.kapoor@example.com",
            "phone": "+61 555 010 377",
            "location": "Melbourne VIC",
            "linkedin": "linkedin.com/in/nehakapoor-phd",
            "github": None,
            "portfolio": None,
        },
        "summary": "Materials scientist who builds solid-state battery electrolytes.",
        "entries": [
            {
                "section": "experience",
                "title": "Postdoctoral Research Fellow",
                "organization": "Monash University",
                "location": "Clayton VIC",
                "start": "2024-03",
                "end": "present",
                "bullets": [
                    "Raised the ionic conductivity of a sulfide electrolyte by 40%",
                    "Supervise two PhD students",
                ],
            },
            {
                "section": "experience",
                "title": "Research Assistant",
                "organization": "CSIRO",
                "location": "Clayton VIC",
                "start": "2019-02",
                "end": "2020-02",
                "bullets": ["Ran X-ray diffraction on 300 battery samples"],
            },
            {
                "section": "education",
                "title": "University of Melbourne",
                "location": "Melbourne VIC",
                "degree": "Ph.D.",
                "field_of_study": "Materials Science",
                "degstyle": "in",
                "start": "2020-03",
                "end": "2023-12",
            },
            {
                "section": "education",
                "title": "IIT Bombay",
                "location": "Mumbai, India",
                "degree": "M.Sc.",
                "field_of_study": "Chemistry",
                "degstyle": "comma",
                "start": "2016-07",
                "end": "2018-05",
            },
        ],
        "skills": ["XRD", "SEM", "Python", "Origin", "Electrochemistry"],
    },
    {
        "slug": "10_phd_candidate_gdocs",
        "layout": "gdocs",
        "fmt": "uk",
        "edfmt": "uk",
        "person": {
            "name": "Ben Carter",
            "email": "ben.carter@example.com",
            "phone": "+44 7700 900557",
            "location": "Edinburgh, UK",
            "linkedin": "linkedin.com/in/bencarter-nlp",
            "github": "github.com/bcarter-nlp",
            "portfolio": None,
        },
        "entries": [
            {
                "section": "education",
                "title": "University of Edinburgh",
                "location": "Edinburgh, UK",
                "degree": "PhD",
                "field_of_study": "Computer Science",
                "degstyle": "cand",
                "start": "2023-09",
                "end": "2027-06",
                "expected": True,
            },
            {
                "section": "education",
                "title": "University of Bristol",
                "location": "Bristol, UK",
                "degree": "MEng",
                "field_of_study": "Computer Science",
                "degstyle": "space",
                "extra": "First Class Honours",
                "start": "2018-09",
                "end": "2022-06",
            },
            {
                "section": "experience",
                "title": "Graduate Teaching Assistant",
                "organization": "University of Edinburgh",
                "location": "Edinburgh, UK",
                "start": "2023-09",
                "end": "present",
                "bullets": [
                    "Teach two weekly tutorials of 25 students in Informatics 2"
                ],
            },
            {
                "section": "experience",
                "title": "Software Engineer",
                "organization": "Skyscanner",
                "location": "Edinburgh, UK",
                "start": "2022-07",
                "end": "2023-08",
                "bullets": [
                    "Shipped the price alert emails sent to 1.4 million travellers"
                ],
            },
        ],
        "skills": ["Python", "PyTorch", "Java", "SQL", "LaTeX"],
    },
    {
        "slug": "11_bootcamp_immersive_word",
        "layout": "word",
        "fmt": "mon",
        "edfmt": "mon",
        "person": {
            "name": "Aaliyah Brooks",
            "email": "aaliyah.brooks@example.com",
            "phone": "(555) 828-4410",
            "location": "Chicago, IL",
            "linkedin": "linkedin.com/in/aaliyahbrooks-swe",
            "github": "github.com/abrooks-dev",
            "portfolio": None,
        },
        "summary": "Former restaurant manager who completed a software engineering bootcamp in 2025.",
        "entries": [
            {
                "section": "education",
                "title": "Flatiron School",
                "location": None,
                "degree": None,
                "field_of_study": "Software Engineering Immersive",
                "start": "2025-01",
                "end": "2025-06",
            },
            {
                "section": "projects",
                "title": "ShiftSwap",
                "tools": ["React", "Rails", "PostgreSQL"],
                "bullets": [
                    "Built a shift trading app for restaurant staff with 300 beta users"
                ],
            },
            {
                "section": "experience",
                "title": "General Manager",
                "organization": "Lakeside Grill",
                "location": "Chicago, IL",
                "start": "2018-03",
                "end": "2024-12",
                "bullets": [
                    "Managed 35 staff and a $2.4M annual budget",
                    "Cut food waste 18% by tracking prep in a spreadsheet",
                ],
            },
            {
                "section": "education",
                "title": "DePaul University",
                "location": "Chicago, IL",
                "degree": "Bachelor of Arts",
                "field_of_study": "Hospitality Management",
                "start": "2012-09",
                "end": "2016-06",
            },
        ],
        "skills": ["JavaScript", "React", "Ruby on Rails", "PostgreSQL", "Git"],
    },
    {
        "slug": "12_associate_certificate_docx",
        "layout": "docx_twocol",
        "fmt": "mon",
        "edfmt": "mon",
        "person": {
            "name": "Marcus Ellis",
            "email": "marcus.ellis@example.com",
            "phone": "(555) 702-1196",
            "location": "Las Vegas, NV",
            "linkedin": "linkedin.com/in/marcusellis-web",
            "github": "github.com/mellis-web",
            "portfolio": None,
        },
        "entries": [
            {
                "section": "experience",
                "title": "Web Developer",
                "organization": "Silver State Credit Union",
                "location": "Las Vegas, NV",
                "start": "2023-03",
                "end": "present",
                "bullets": [
                    "Rebuilt the member portal's loan forms in React",
                    "Fixed 60 accessibility issues found in an audit",
                ],
            },
            {
                "section": "experience",
                "title": "IT Support Technician",
                "organization": "Clark County Library District",
                "location": "Las Vegas, NV",
                "start": "2019-06",
                "end": "2023-02",
                "bullets": ["Supported 400 public computers across 25 branches"],
            },
            {
                "section": "education",
                "title": "UCLA Extension",
                "location": "Los Angeles, CA",
                "degree": "Certificate",
                "field_of_study": "Full-Stack Web Development",
                "degstyle": "in",
                "start": "2022-09",
                "end": "2023-02",
            },
            {
                "section": "education",
                "title": "College of Southern Nevada",
                "location": "Las Vegas, NV",
                "degree": "Associate of Applied Science",
                "field_of_study": "Information Technology",
                "start": "2017-08",
                "end": "2019-05",
            },
        ],
        "skills": [
            "JavaScript",
            "React",
            "HTML",
            "CSS",
            "Windows Server",
            "Active Directory",
        ],
    },
    {
        "slug": "13_phd_comma_word",
        "layout": "word",
        "fmt": "long",
        "edfmt": "long",
        "person": {
            "name": "Wei Zhang",
            "email": "wei.zhang@example.com",
            "phone": "(604) 555-0173",
            "location": "Vancouver, BC",
            "linkedin": "linkedin.com/in/weizhang-chemeng",
            "github": None,
            "portfolio": None,
        },
        "entries": [
            {
                "section": "experience",
                "title": "Process Engineer",
                "organization": "Pacific Hydrogen Corp.",
                "location": "Burnaby, BC",
                "start": "2023-09",
                "end": "present",
                "bullets": [
                    "Scaled an electrolyzer stack from a 5 kW pilot to a 250 kW plant",
                    "Cut the stack's start-up time from 40 to 12 minutes",
                ],
            },
            {
                "section": "education",
                "title": "University of British Columbia",
                "location": "Vancouver, BC",
                "degree": "Doctor of Philosophy",
                "field_of_study": "Chemical Engineering",
                "degstyle": "comma",
                "start": "2018-09",
                "end": "2023-08",
            },
            {
                "section": "education",
                "title": "Zhejiang University",
                "location": "Hangzhou, China",
                "degree": "Bachelor of Engineering",
                "field_of_study": "Chemical Engineering",
                "start": "2014-09",
                "end": "2018-06",
            },
        ],
        "skills": ["Aspen Plus", "MATLAB", "COMSOL", "Python", "Process Control"],
    },
]

DEFAULT_HEADINGS = {
    "summary": "Summary",
    "experience": "Experience",
    "projects": "Projects",
    "education": "Education",
    "certifications": "Certifications",
    "skills": "Skills",
}
FONTS = {
    "word": "Calibri, Carlito, Arial, sans-serif",
    "gdocs": "Arial, Helvetica, sans-serif",
    "canva": "'Helvetica Neue', Arial, sans-serif",
}


def heading_text(p: dict, name: str) -> str:
    return p.get("headings", {}).get(name, DEFAULT_HEADINGS[name])


def entry_html(p: dict, e: dict, narrow: bool = False) -> str:
    kind = p["edfmt"] if e["section"] == "education" else p["fmt"]
    layout = p["layout"]
    out = []
    if e["section"] == "education":
        gpa = f" | {e['gpa_text']}" if e.get("gpa_text") else ""
        extra = f", {e['extra']}" if e.get("extra") else ""
        where = e.get("location") or ""
        deg = f"{degree_line(e)}{extra}{gpa}"
        if narrow or layout == "canva":
            out.append(
                f"<p><b>{h(e['title'])}</b></p><p><i>{h(deg)}</i></p><p>{h(where)}</p><p>{h(span(e, kind))}</p>"
            )
        else:
            out.append(
                f'<div class="row"><b>{h(e["title"])}</b><span>{h(where)}</span></div>'
            )
            out.append(
                f'<div class="row"><i>{h(deg)}</i><span>{h(span(e, kind))}</span></div>'
            )
    elif e["section"] == "projects":
        out.append(f"<p><b>{h(e['title'])}</b> | {h(', '.join(e['tools']))}</p>")
    elif e["section"] == "certifications":
        out.append(f"<p><b>{h(e['title'])}</b>, {h(e['issuer'])}</p>")
    elif layout == "gdocs":
        out.append(
            f"<p><b>{h(e['title'])}</b>, {h(e['organization'])}, {h(e['location'])}</p>"
        )
        out.append(f'<p class="m">{h(span(e, kind, " - "))}</p>')
    else:
        out.append(
            f'<div class="row"><b>{h(e["title"])}</b><span>{h(span(e, kind))}</span></div>'
        )
        out.append(
            f'<div class="row"><i>{h(e["organization"])}</i><span>{h(e["location"])}</span></div>'
        )
    if e.get("bullets"):
        out.append("<ul>" + "".join(f"<li>{h(b)}</li>" for b in e["bullets"]) + "</ul>")
    return "\n".join(out)


def block(p: dict, name: str, narrow: bool = False) -> str:
    """A whole section: heading, then its entries (or the summary or skills)."""
    if name == "summary":
        return (
            f"<h2>{heading_text(p, name)}</h2><p>{h(p['summary'])}</p>"
            if p.get("summary")
            else ""
        )
    if name == "skills":
        body = (
            "".join(f"<p>{h(s)}</p>" for s in p["skills"])
            if narrow
            else f"<p>{h(', '.join(p['skills']))}</p>"
        )
        return f"<h2>{heading_text(p, name)}</h2>{body}"
    items = [e for e in p["entries"] if e["section"] == name]
    if not items:
        return ""
    return f"<h2>{heading_text(p, name)}</h2>" + "".join(
        entry_html(p, e, narrow) for e in items
    )


def contact_html(p: dict, icons: bool = False) -> str:
    person = p["person"]
    glyphs = ["⌂", "✉", "☎", "in", "⌥", "◎"]
    bits = [
        person["location"],
        person["email"],
        person["phone"],
        person["linkedin"],
        person["github"],
        person["portfolio"],
    ]
    return "".join(
        f"<p>{f'<span class=ic>{g}</span> ' if icons else ''}{h(b)}</p>"
        for g, b in zip(glyphs, bits, strict=True)
        if b
    )


BASE_CSS = """
body { margin: 0.5in; font-size: 10.5pt; color: #111; } h1 { font-size: 21pt; margin: 0 0 4px; }
h2 { font-size: 11.5pt; margin: 14px 0 6px; } .row { display: flex; justify-content: space-between; gap: 12px; }
ul { margin: 2px 0 8px 18px; padding: 0; } p { margin: 2px 0; } .m { color: #444; } .cols { display: flex; gap: 26px; }
"""
LAYOUT_CSS = {
    "twocol_right": "body{font-family:Georgia,serif} h2{text-transform:uppercase;border-bottom:1px solid #444}",
    "twocol_left": "body{font-family:Arial,sans-serif} h2{text-transform:uppercase;color:#234;letter-spacing:1px}",
    "twocol_header": "body{font-family:Arial,sans-serif} h2{border-bottom:2px solid #234;text-transform:uppercase}",
    "word": "body{font-family:Calibri,Carlito,Arial,sans-serif;font-size:11pt} h1{font-size:22pt;color:#1f3864;font-weight:400}"
    " h2{font-size:14pt;color:#2f5496;font-weight:400;margin:16px 0 4px}",
    "gdocs": "body{font-family:Arial,sans-serif;font-size:11pt} h1{font-size:26pt;font-weight:400}"
    " h2{font-size:13pt;font-weight:700;border-bottom:1px solid #999;padding-bottom:2px}",
    "spaced": "body{font-family:Georgia,serif} h1{text-align:center;letter-spacing:6px;text-transform:uppercase}"
    " h2{letter-spacing:5px;text-transform:uppercase;font-size:10.5pt;text-align:center;border-top:1px solid #888;"
    "border-bottom:1px solid #888;padding:3px 0}",
}


def html_body(p: dict) -> tuple[str, str]:
    person = p["person"]
    layout = p["layout"]
    css = BASE_CSS + LAYOUT_CSS.get(layout, "")
    title = (
        f"<p style='text-align:center'><b>{p['doc_title']}</b></p>"
        if p.get("doc_title")
        else ""
    )
    if layout == "twocol_right":
        main = block(p, "summary") + block(p, "experience") + block(p, "projects")
        side = (
            block(p, "education", True)
            + block(p, "certifications", True)
            + block(p, "skills", True)
        )
        return css, (
            f"{title}<h1>{h(person['name'])}</h1><p>{' | '.join(h(b) for b in contact_bits(p))}</p>"
            f"<div class='cols'><div style='width:64%'>{main}</div><div style='width:36%'>{side}</div></div>"
        )
    if layout == "twocol_left":
        side = f"<h1 style='font-size:17pt'>{h(person['name'])}</h1><h2>Contact</h2>{contact_html(p)}"
        side += block(p, "education", True) + block(p, "skills", True)
        main = block(p, "summary") + block(p, "experience") + block(p, "projects")
        return (
            css,
            f"<div class='cols'><div style='width:32%'>{side}</div><div style='width:68%'>{main}</div></div>",
        )
    if layout == "twocol_header":
        head = (
            f"<div class='cols' style='justify-content:space-between'><div style='width:58%'><h1>{h(person['name'])}</h1>"
            f"<p>{h(p['summary'])}</p></div><div style='width:38%;text-align:right'>{contact_html(p)}</div></div>"
        )
        body = "".join(
            block(p, n)
            for n in ("education", "experience", "projects", "certifications", "skills")
        )
        return css, head + body
    if layout == "canva":
        tint = p.get("tint", "#2b3a67")
        css += (
            f".side{{background:{tint};color:#fff;width:31%;padding:20px 16px}} .side h2{{border:0;color:#fff;"
            f"text-transform:uppercase;letter-spacing:3px;font-size:10pt}} .side p{{color:#fff}} "
            f".main h2{{background:{tint};color:#fff;text-transform:uppercase;letter-spacing:4px;padding:4px 8px;"
            f"font-size:10.5pt}} .ic{{display:inline-block;width:16px;color:#ffd166}} body{{margin:0;"
            f"font-family:{FONTS['canva']}}} .main{{width:69%;padding:24px 22px}}"
        )
        side = (
            f"<h1 style='font-size:19pt;text-transform:uppercase;letter-spacing:2px'>{h(person['name'])}</h1>"
            f"<h2>Contact</h2>{contact_html(p, icons=True)}"
            + block(p, "education", True)
            + block(p, "skills", True)
        )
        main = (
            block(p, "summary")
            + block(p, "experience")
            + block(p, "projects")
            + block(p, "certifications")
        )
        return (
            css,
            f"<div class='cols' style='gap:0;min-height:10in'><div class='side'>{side}</div><div class='main'>{main}</div></div>",
        )
    # one column: word, gdocs, spaced
    head = f"{title}<h1>{h(person['name'])}</h1>"
    if layout == "gdocs":
        head += contact_html(p)
    else:
        head += f"<p style='text-align:center'>{' | '.join(h(b) for b in contact_bits(p))}</p>"
    order = (
        ("summary", "education", "experience", "projects", "certifications", "skills")
        if p["entries"][0]["section"] == "education"
        else (
            "summary",
            "projects",
            "education",
            "experience",
            "certifications",
            "skills",
        )
        if p["entries"][0]["section"] == "projects"
        else (
            "summary",
            "experience",
            "projects",
            "education",
            "certifications",
            "skills",
        )
    )
    return css, head + "".join(block(p, n) for n in order)


def write_html(p: dict, path: Path, chrome: str) -> None:
    css, body = html_body(p)
    doc = f"<!doctype html><html><head><meta charset='utf-8'><style>{css}</style></head><body>{body}</body></html>"
    with tempfile.TemporaryDirectory() as tmp:
        page = Path(tmp) / "resume.html"
        page.write_text(doc, encoding="utf-8")
        run = subprocess.run(
            [
                chrome,
                "--headless",
                "--no-sandbox",
                "--disable-gpu",
                "--no-pdf-header-footer",
                f"--print-to-pdf={path}",
                page.as_uri(),
            ],
            capture_output=True,
            text=True,
            check=False,
        )
        if run.returncode or not path.exists():
            raise SystemExit(f"{path.name}: Chrome failed\n{run.stderr[-2000:]}")


# --- Word, two columns in a table ---------------------------------------------


def _heading(container, text: str) -> None:
    run = container.add_paragraph().add_run(text.upper())
    run.bold = True
    run.font.size = Pt(12)


def write_docx(p: dict, path: Path) -> None:
    doc = Document()
    person = p["person"]
    run = doc.add_paragraph().add_run(person["name"])
    run.bold = True
    run.font.size = Pt(20)
    table = doc.add_table(rows=1, cols=2)
    side, main = table.rows[0].cells
    side.width, main.width = Pt(170), Pt(320)
    side.paragraphs[0].text = ""
    _heading(side, "Contact")
    for bit in contact_bits(p):
        side.add_paragraph(bit)
    _heading(side, "Education")
    for e in p["entries"]:
        if e["section"] == "education":
            side.add_paragraph().add_run(e["title"]).bold = True
            side.add_paragraph(degree_line(e))
            side.add_paragraph(e["location"])
            side.add_paragraph(span(e, p["edfmt"]))
    _heading(side, "Skills")
    for s in p["skills"]:
        side.add_paragraph(s)
    main.paragraphs[0].text = ""
    _heading(main, "Experience")
    for e in p["entries"]:
        if e["section"] == "experience":
            main.add_paragraph().add_run(e["title"]).bold = True
            main.add_paragraph(f"{e['organization']}, {e['location']}")
            main.add_paragraph(span(e, p["fmt"]))
            for b in e["bullets"]:
                main.add_paragraph(b, style="List Bullet")
    doc.save(path)


# --- Keys -----------------------------------------------------------------------


def key_for(p: dict, file: str) -> dict:
    clean = {
        **p,
        "entries": [
            {k: v for k, v in e.items() if k not in RENDER_ONLY} for e in p["entries"]
        ],
    }
    return key_of(clean, file)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[1])
    ap.add_argument(
        "--chrome", help="Chrome or Chromium to print the HTML layouts with"
    )
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    chrome = None
    for p in PEOPLE:
        if p["layout"].startswith("docx"):
            file = f"{p['slug']}.docx"
            write_docx(p, OUT / file)
        else:
            chrome = chrome or find_chrome(args.chrome)
            file = f"{p['slug']}.pdf"
            write_html(p, OUT / file, chrome)
        (OUT / f"{p['slug']}.json").write_text(
            json.dumps(key_for(p, file), indent=1, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )
        print(f"wrote {file}")


if __name__ == "__main__":
    main()
