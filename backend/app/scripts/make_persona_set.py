"""
Make the persona resume set: `data/reading_set_personas/`, eight made-up
people with full contact headers, each printed in a layout the other sets
lack, with its answer key. By hand, never in CI; its output is committed.

    uv run python -m app.scripts.make_persona_set [--chrome PATH]
    uv run python -m app.scripts.reading_score --set data/reading_set_personas --offline

The other sets are students in student layouts, and their keys hold no
place or profile links. These are people the browser extension fills
applications for: a senior engineer, a nurse moving into health tech, an
international master's student, a PhD researcher, a marketing manager, a
mechanical engineer, a bootcamp graduate and a new graduate. Each key's
`person` holds what the resume's header says (name, email, phone, place,
LinkedIn, GitHub, other site), which `reading_score` scores as the header,
and the extension's run (`extension/test/browser/personas.mjs`) fills job
forms from what an upload of each one saves.

Layouts: Chrome prints the HTML ones (a centered header with a bar, a
sidebar of contact and skills, a Google Docs export with one detail a line,
a senior CV with two roles at one company); python-docx writes the Word ones
(contact details in the page header, a two-column table, numbered bullets
and "Company | Title | Dates" lines). Every person is made up; the emails
use example.com and the phones 555.
"""

import argparse
import html
import json
import subprocess
import tempfile
from pathlib import Path

from docx import Document
from docx.enum.text import WD_TAB_ALIGNMENT
from docx.shared import Inches, Pt

from app.scripts.make_reading_set import find_chrome

OUT = Path(__file__).resolve().parents[2] / "data" / "reading_set_personas"
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September",
          "October", "November", "December"]


def when(value: str | None, short: bool = True) -> str:
    if value in (None, ""):
        return ""
    if value == "present":
        return "Present"
    if "-" not in value:
        return value
    year, month = value.split("-")
    name = MONTHS[int(month) - 1]
    return f"{name[:3] if short else name} {year}"


def span(e: dict, short: bool = True, dash: str = " – ") -> str:
    end = when(e.get("end"), short)
    if e.get("expected"):
        end = f"Expected {end}"
    start = when(e.get("start"), short)
    return f"{start}{dash}{end}" if start and end else start or end


PERSONAS = [
    {
        "slug": "01_senior_engineer", "layout": "html_senior",
        "person": {"name": "Marcus Bell", "email": "marcus.bell@example.com", "phone": "(555) 201-4477",
                   "location": "Austin, TX", "linkedin": "linkedin.com/in/marcusbell-dev",
                   "github": "github.com/mbell", "portfolio": None},
        "summary": "Backend engineer with nine years building payment and data platforms in Go and Python.",
        "entries": [
            {"section": "experience", "title": "Staff Software Engineer", "organization": "Northwind Payments",
             "location": "Austin, TX", "start": "2022-03", "end": "present",
             "bullets": ["Led a team of six that moved card authorization to Go, cutting p99 latency from 480 ms to 120 ms",
                         "Designed the ledger service that now records 30 million transactions a day"]},
            {"section": "experience", "title": "Senior Software Engineer", "organization": "Northwind Payments",
             "location": "Austin, TX", "start": "2019-06", "end": "2022-02",
             "bullets": ["Built the fraud rules engine in Python and Kafka, saving $2.1M a year in chargebacks"]},
            {"section": "experience", "title": "Software Engineer", "organization": "Blue Harbor Analytics",
             "location": "Denver, CO", "start": "2016-07", "end": "2019-05",
             "bullets": ["Wrote ETL pipelines in Airflow that loaded 4 TB a day into Redshift",
                         "Mentored four new engineers through their first year"]},
            {"section": "education", "title": "University of Colorado Boulder", "location": "Boulder, CO",
             "degree": "Bachelor of Science", "field_of_study": "Computer Science", "start": "2012-08", "end": "2016-05"},
            {"section": "certifications", "title": "AWS Certified Solutions Architect – Professional",
             "issuer": "Amazon Web Services"},
        ],
        "skills": ["Go", "Python", "Kafka", "PostgreSQL", "Kubernetes", "AWS", "Terraform", "Airflow"],
    },
    {
        "slug": "02_nurse_career_change", "layout": "html_gdocs",
        "person": {"name": "Elena Petrova", "email": "elena.petrova@example.com", "phone": "555-310-8821",
                   "location": "Columbus, OH", "linkedin": "linkedin.com/in/elenapetrova-rn",
                   "github": None, "portfolio": "elenapetrova.example.com"},
        "summary": "Registered nurse moving into health informatics, with three years of Epic training and SQL reporting.",
        "entries": [
            {"section": "experience", "title": "Clinical Informatics Nurse", "organization": "Riverside Methodist Hospital",
             "location": "Columbus, OH", "start": "2023-01", "end": "present",
             "bullets": ["Trained 140 nurses on the Epic medication workflow during the 2023 upgrade",
                         "Wrote SQL reports that cut missed vitals documentation by 35%"]},
            {"section": "experience", "title": "Registered Nurse", "organization": "Mount Carmel East",
             "location": "Columbus, OH", "start": "2018-06", "end": "2022-12",
             "bullets": ["Cared for 5 to 6 patients a shift on a 32-bed medical-surgical unit",
                         "Served as charge nurse two shifts a week"]},
            {"section": "education", "title": "The Ohio State University", "location": "Columbus, OH",
             "degree": "Master of Science", "field_of_study": "Health Informatics", "start": "2024-08", "end": "2027-05",
             "expected": True},
            {"section": "education", "title": "Ohio University", "location": "Athens, OH",
             "degree": "Bachelor of Science", "field_of_study": "Nursing", "start": "2014-08", "end": "2018-05"},
            {"section": "certifications", "title": "Epic Inpatient Clinical Documentation", "issuer": "Epic Systems"},
        ],
        "skills": ["SQL", "Tableau", "Epic", "Excel"],
    },
    {
        "slug": "03_international_masters", "layout": "html_classic",
        "person": {"name": "Priya Natarajan", "email": "priya.n@example.com", "phone": "+1 555 402 1290",
                   "location": "Pittsburgh, PA", "linkedin": "linkedin.com/in/priya-natarajan",
                   "github": "github.com/priyan", "portfolio": None},
        "entries": [
            {"section": "education", "title": "Carnegie Mellon University", "location": "Pittsburgh, PA",
             "degree": "Master of Science", "field_of_study": "Data Science", "gpa": 3.86,
             "start": "2025-08", "end": "2027-05", "expected": True},
            {"section": "education", "title": "Anna University", "location": "Chennai, India",
             "degree": "Bachelor of Engineering", "field_of_study": "Computer Science", "start": "2018-07", "end": "2022-05"},
            {"section": "experience", "title": "Data Analyst", "organization": "Infosys",
             "location": "Bengaluru, India", "start": "2022-07", "end": "2025-06",
             "bullets": ["Built Power BI dashboards that 200 sales managers used each week",
                         "Automated a monthly forecast in Python, saving 30 hours of manual work a month"]},
            {"section": "experience", "title": "Machine Learning Intern", "organization": "Freshworks",
             "location": "Chennai, India", "start": "2021-05", "end": "2021-08",
             "bullets": ["Trained a ticket classifier in scikit-learn with 91% accuracy"]},
            {"section": "projects", "title": "Transit Delay Predictor",
             "bullets": ["Predicted bus delays from 2 years of Port Authority data with gradient boosting"]},
        ],
        "skills": ["Python", "SQL", "Power BI", "scikit-learn", "pandas", "Spark"],
    },
    {
        "slug": "04_phd_researcher", "layout": "html_sidebar",
        "person": {"name": "Aisha Rahman", "email": "aisha.rahman@example.com", "phone": "(555) 617-2203",
                   "location": "Cambridge, MA", "linkedin": "linkedin.com/in/aisharahman",
                   "github": "github.com/arahman-ml", "portfolio": "aisharahman.example.org"},
        "entries": [
            {"section": "education", "title": "Massachusetts Institute of Technology", "location": "Cambridge, MA",
             "degree": "Doctor of Philosophy", "field_of_study": "Electrical Engineering and Computer Science",
             "start": "2021-09", "end": "2027-06", "expected": True},
            {"section": "education", "title": "University of Toronto", "location": "Toronto, ON",
             "degree": "Bachelor of Applied Science", "field_of_study": "Engineering Science",
             "start": "2017-09", "end": "2021-05"},
            {"section": "experience", "title": "Research Assistant", "organization": "MIT CSAIL",
             "location": "Cambridge, MA", "start": "2021-09", "end": "present",
             "bullets": ["Built a sparse attention method that halves memory use for long-context transformers",
                         "Released the code, which has 1,200 GitHub stars"]},
            {"section": "experience", "title": "Research Intern", "organization": "Google DeepMind",
             "location": "London, UK", "start": "2024-06", "end": "2024-09",
             "bullets": ["Evaluated retrieval-augmented models on 12 question-answering benchmarks"]},
            {"section": "awards", "title": "NSF Graduate Research Fellowship", "organization": "National Science Foundation",
             "date": "2022"},
        ],
        "skills": ["Python", "PyTorch", "JAX", "CUDA", "C++"],
    },
    {
        "slug": "05_marketing_manager", "layout": "docx_header",
        "person": {"name": "Hannah Kim", "email": "hannah.kim@example.com", "phone": "(555) 212-7788",
                   "location": "Brooklyn, NY", "linkedin": "linkedin.com/in/hannahkim-marketing",
                   "github": None, "portfolio": None},
        "entries": [
            {"section": "experience", "title": "Marketing Manager", "organization": "Bloom & Co.",
             "location": "New York, NY", "start": "2021-04", "end": "present",
             "bullets": ["Grew email revenue 48% in a year by rebuilding lifecycle campaigns in HubSpot",
                         "Managed a $1.2M paid social budget across Meta and TikTok"]},
            {"section": "experience", "title": "Marketing Associate", "organization": "Greenleaf Foods",
             "location": "Hoboken, NJ", "start": "2018-08", "end": "2021-03",
             "bullets": ["Ran 40 product launches with sales and design teams"]},
            {"section": "education", "title": "New York University", "location": "New York, NY",
             "degree": "Bachelor of Arts", "field_of_study": "Communications", "start": "2014-09", "end": "2018-05"},
            {"section": "certifications", "title": "Google Ads Search Certification", "issuer": "Google"},
        ],
        "skills": ["HubSpot", "Google Analytics", "SEO", "Figma", "Excel"],
    },
    {
        "slug": "06_mechanical_engineer", "layout": "docx_table",
        "person": {"name": "Luis Hernández", "email": "luis.hernandez@example.com", "phone": "(555) 480-3316",
                   "location": "Phoenix, AZ", "linkedin": "linkedin.com/in/luis-hernandez-pe",
                   "github": None, "portfolio": None},
        "entries": [
            {"section": "experience", "title": "Mechanical Engineer II", "organization": "Desert Sun Solar",
             "location": "Phoenix, AZ", "start": "2022-01", "end": "present",
             "bullets": ["Designed tracker brackets in SolidWorks that cut steel use 12% per row",
                         "Ran FEA in ANSYS for wind loads up to 130 mph"]},
            {"section": "experience", "title": "Mechanical Engineer", "organization": "Honeywell Aerospace",
             "location": "Tempe, AZ", "start": "2019-06", "end": "2021-12",
             "bullets": ["Owned drawings and tolerance stacks for three valve assemblies"]},
            {"section": "education", "title": "Arizona State University", "location": "Tempe, AZ",
             "degree": "Bachelor of Science", "field_of_study": "Mechanical Engineering", "gpa": 3.52,
             "start": "2015-08", "end": "2019-05"},
            {"section": "certifications", "title": "Professional Engineer (PE)", "issuer": "Arizona Board of Technical Registration"},
        ],
        "skills": ["SolidWorks", "ANSYS", "MATLAB", "AutoCAD", "GD&T"],
    },
    {
        "slug": "07_bootcamp_grad", "layout": "docx_pipes",
        "person": {"name": "Tom O'Brien", "email": "tom.obrien@example.com", "phone": "555.733.0192",
                   "location": "Portland, OR", "linkedin": "linkedin.com/in/tomobrien-dev",
                   "github": "github.com/tobrien", "portfolio": "tomobrien.example.dev"},
        "entries": [
            {"section": "projects", "title": "PantryPal", "tools": ["React", "Node.js", "PostgreSQL"],
             "bullets": ["Built a meal planner that suggests recipes from what is in your pantry",
                         "Deployed on Render with GitHub Actions running 85 tests on each push"]},
            {"section": "projects", "title": "Gradebook Lite", "tools": ["TypeScript", "Express"],
             "bullets": ["Wrote a gradebook for teachers that imports Google Classroom rosters"]},
            {"section": "experience", "title": "Science Teacher", "organization": "Roosevelt High School",
             "location": "Portland, OR", "start": "2016-08", "end": "2024-06",
             "bullets": ["Taught chemistry and physics to 150 students a year",
                         "Built the school's first robotics elective"]},
            {"section": "education", "title": "Hack Reactor", "location": None,
             "degree": None, "field_of_study": "Software Engineering Immersive", "start": "2024-08", "end": "2024-11"},
            {"section": "education", "title": "Portland State University", "location": "Portland, OR",
             "degree": "Bachelor of Science", "field_of_study": "Chemistry", "start": "2011-09", "end": "2015-06"},
        ],
        "skills": ["JavaScript", "TypeScript", "React", "Node.js", "PostgreSQL", "Git"],
    },
    {
        "slug": "08_new_grad", "layout": "html_classic",
        "person": {"name": "Daniel Okafor", "email": "dokafor@example.com", "phone": "(555) 919-6604",
                   "location": "Raleigh, NC", "linkedin": "linkedin.com/in/daniel-okafor",
                   "github": "github.com/dokafor", "portfolio": None},
        "entries": [
            {"section": "education", "title": "North Carolina State University", "location": "Raleigh, NC",
             "degree": "B.S.", "field_of_study": "Computer Science", "gpa": 3.71,
             "start": "2023-08", "end": "2027-05", "expected": True},
            {"section": "experience", "title": "Software Engineering Intern", "organization": "SAS Institute",
             "location": "Cary, NC", "start": "2025-05", "end": "2025-08",
             "bullets": ["Added streaming export to a Java reporting service used by 300 customers",
                         "Cut the service's cold start from 40 s to 9 s"]},
            {"section": "experience", "title": "Undergraduate Teaching Assistant", "organization": "NC State Computer Science",
             "location": "Raleigh, NC", "start": "2024-01", "end": "2025-05",
             "bullets": ["Held office hours for 90 students in Data Structures"]},
            {"section": "projects", "title": "WolfBus", "tools": ["Kotlin", "Firebase"],
             "bullets": ["Built a campus bus tracker app with 2,000 monthly users"]},
            {"section": "leadership", "title": "President", "organization": "National Society of Black Engineers",
             "start": "2024-08", "end": "present",
             "bullets": ["Organized a career fair with 25 employers"]},
        ],
        "skills": ["Java", "Python", "Kotlin", "Firebase", "SQL", "Git"],
    },
]

HEADINGS = {"experience": "Experience", "education": "Education", "projects": "Projects",
            "leadership": "Leadership", "awards": "Awards", "certifications": "Certifications"}
ORDER = ("experience", "projects", "education", "leadership", "awards", "certifications")


def contact_bits(p: dict) -> list[str]:
    person = p["person"]
    return [v for v in (person["location"], person["email"], person["phone"], person["linkedin"],
                        person["github"], person["portfolio"]) if v]


def degree_line(e: dict) -> str:
    degree, field = e.get("degree"), e.get("field_of_study")
    if degree and field:
        return f"{degree} in {field}"
    return degree or field or ""


def sections(p: dict, order=ORDER) -> list[tuple[str, list[dict]]]:
    out = []
    for name in order:
        items = [e for e in p["entries"] if e["section"] == name]
        if items:
            out.append((name, items))
    return out


# --- HTML layouts (printed by Chrome) ----------------------------------------

CSS = """
body { font-family: Arial, Helvetica, sans-serif; font-size: 10.5pt; margin: 0.5in; color: #111; }
h1 { font-size: 20pt; margin: 0; } h2 { font-size: 11.5pt; text-transform: uppercase; border-bottom: 1px solid #444;
margin: 14px 0 6px; } .row { display: flex; justify-content: space-between; } ul { margin: 2px 0 8px 18px; padding: 0; }
p { margin: 2px 0; } .muted { color: #333; }
"""


def h(s) -> str:
    return html.escape(str(s))


def html_entry(e: dict, style: str) -> str:
    out = []
    sec = e["section"]
    if sec == "education":
        out.append(f'<div class="row"><b>{h(e["title"])}</b><span>{h(e.get("location") or "")}</span></div>')
        gpa = f', GPA {e["gpa"]:.2f}' if e.get("gpa") else ""
        out.append(f'<div class="row"><i>{h(degree_line(e))}{gpa}</i><span>{h(span(e))}</span></div>')
    elif sec == "projects":
        tools = f' | {", ".join(e["tools"])}' if e.get("tools") else ""
        out.append(f'<p><b>{h(e["title"])}</b>{h(tools)}</p>')
    elif sec == "awards":
        out.append(f'<p><b>{h(e["title"])}</b>, {h(e["organization"])}  {h(e["date"])}</p>')
    elif sec == "certifications":
        out.append(f'<p>{h(e["title"])} – {h(e["issuer"])}</p>')
    elif style == "gdocs":
        out.append(f'<p><b>{h(e["title"])}</b>, {h(e["organization"])} — {h(e.get("location") or "")}</p>')
        out.append(f'<p class="muted">{h(span(e, short=False, dash=" to "))}</p>')
    else:
        out.append(f'<div class="row"><b>{h(e["title"])}</b><span>{h(span(e))}</span></div>')
        org = e.get("organization") or ""
        out.append(f'<div class="row"><i>{h(org)}</i><span>{h(e.get("location") or "")}</span></div>')
    if e.get("bullets"):
        out.append("<ul>" + "".join(f"<li>{h(b)}</li>" for b in e["bullets"]) + "</ul>")
    return "\n".join(out)


def html_body(p: dict) -> str:
    person = p["person"]
    layout = p["layout"]
    parts = []
    if layout == "html_gdocs":
        parts.append(f"<h1>{h(person['name'])}</h1>")
        parts += [f"<p>{h(b)}</p>" for b in contact_bits(p)]
    elif layout == "html_sidebar":
        side = [f"<h1 style='font-size:17pt'>{h(person['name'])}</h1>", "<h2>Contact</h2>"]
        side += [f"<p>{h(b)}</p>" for b in contact_bits(p)]
        side += ["<h2>Skills</h2>"] + [f"<p>{h(s)}</p>" for s in p["skills"]]
        main = []
        for name, items in sections(p, ("education", "experience", "awards")):
            main.append(f"<h2>{HEADINGS[name]}</h2>")
            main += [html_entry(e, "plain") for e in items]
        return (f"<div style='display:flex;gap:24px'><div style='width:30%'>{''.join(side)}</div>"
                f"<div style='width:70%'>{''.join(main)}</div></div>")
    else:
        parts.append(f"<h1 style='text-align:center'>{h(person['name'])}</h1>")
        parts.append(f"<p style='text-align:center'>{' | '.join(h(b) for b in contact_bits(p))}</p>")
    if p.get("summary"):
        parts.append("<h2>Summary</h2>" + f"<p>{h(p['summary'])}</p>")
    order = ("education", "experience", "projects", "leadership", "awards", "certifications") \
        if p["entries"][0]["section"] == "education" else ORDER
    for name, items in sections(p, order):
        heading = "Professional Experience" if (name == "experience" and layout == "html_senior") else HEADINGS[name]
        parts.append(f"<h2>{heading}</h2>")
        parts += [html_entry(e, "gdocs" if layout == "html_gdocs" else "plain") for e in items]
    parts.append("<h2>Skills</h2><p>" + h(", ".join(p["skills"])) + "</p>")
    return "\n".join(parts)


def write_html(p: dict, path: Path, chrome: str) -> None:
    doc = f"<!doctype html><html><head><meta charset='utf-8'><style>{CSS}</style></head><body>{html_body(p)}</body></html>"
    with tempfile.TemporaryDirectory() as tmp:
        page = Path(tmp) / "resume.html"
        page.write_text(doc, encoding="utf-8")
        run = subprocess.run([chrome, "--headless", "--no-sandbox", "--disable-gpu", "--no-pdf-header-footer",
                              f"--print-to-pdf={path}", page.as_uri()], capture_output=True, text=True, check=False)
        if run.returncode or not path.exists():
            raise SystemExit(f"{path.name}: Chrome failed\n{run.stderr[-2000:]}")


# --- Word layouts -------------------------------------------------------------


def _heading(doc, text: str) -> None:
    para = doc.add_paragraph()
    run = para.add_run(text.upper())
    run.bold = True
    run.font.size = Pt(12)


def _bullets(doc, bullets: list[str], numbered: bool = False) -> None:
    for b in bullets:
        doc.add_paragraph(b, style="List Number" if numbered else "List Bullet")


def _tab_line(doc, left: str, right: str, bold: bool = True) -> None:
    para = doc.add_paragraph()
    para.paragraph_format.tab_stops.add_tab_stop(Inches(6.5), WD_TAB_ALIGNMENT.RIGHT)
    run = para.add_run(left)
    run.bold = bold
    para.add_run(f"\t{right}")


def write_docx(p: dict, path: Path) -> None:
    doc = Document()
    person = p["person"]
    layout = p["layout"]
    if layout == "docx_header":
        # Name and contact details in the page header, as many Word templates put them
        header = doc.sections[0].header
        name = header.paragraphs[0]
        r = name.add_run(person["name"])
        r.bold = True
        r.font.size = Pt(18)
        header.add_paragraph("  •  ".join(contact_bits(p)))
    else:
        r = doc.add_paragraph().add_run(person["name"])
        r.bold = True
        r.font.size = Pt(18)
        doc.add_paragraph(" | ".join(contact_bits(p)))
    for name, items in sections(p):
        _heading(doc, HEADINGS[name])
        if layout == "docx_table" and name in ("experience", "education"):
            table = doc.add_table(rows=0, cols=2)
            for e in items:
                left, right = table.add_row().cells
                if name == "education":
                    gpa = f", GPA {e['gpa']:.2f}" if e.get("gpa") else ""
                    left.text = f"{e['title']}\n{degree_line(e)}{gpa}"
                    right.text = f"{e.get('location') or ''}\n{span(e)}"
                else:
                    left.text = f"{e['title']}\n{e['organization']}"
                    right.text = f"{e.get('location') or ''}\n{span(e)}"
                if e.get("bullets"):
                    cell = table.add_row().cells
                    merged = cell[0].merge(cell[1])
                    merged.text = ""
                    for i, b in enumerate(e["bullets"]):
                        para = merged.paragraphs[0] if i == 0 else merged.add_paragraph()
                        para.text = f"• {b}"
            continue
        for e in items:
            sec = e["section"]
            if sec == "education":
                gpa = f", GPA {e['gpa']:.2f}" if e.get("gpa") else ""
                where = f", {e['location']}" if e.get("location") else ""
                _tab_line(doc, f"{e['title']}{where}", span(e))
                doc.add_paragraph(f"{degree_line(e)}{gpa}")
            elif sec == "projects":
                tools = f" | {', '.join(e['tools'])}" if e.get("tools") else ""
                para = doc.add_paragraph()
                para.add_run(e["title"]).bold = True
                para.add_run(tools)
                _bullets(doc, e["bullets"], numbered=layout == "docx_pipes")
            elif sec == "certifications":
                doc.add_paragraph(f"{e['title']} – {e['issuer']}")
            elif layout == "docx_pipes":
                para = doc.add_paragraph()
                para.add_run(f"{e['organization']} | {e['title']} | {span(e)}").bold = True
                if e.get("location"):
                    doc.add_paragraph(e["location"])
                _bullets(doc, e["bullets"], numbered=True)
            else:
                _tab_line(doc, e["title"], span(e))
                _tab_line(doc, e["organization"], e.get("location") or "", bold=False)
                _bullets(doc, e["bullets"])
    _heading(doc, "Skills")
    doc.add_paragraph(", ".join(p["skills"]))
    doc.save(path)


# --- Keys -----------------------------------------------------------------------


def key_of(p: dict, file: str) -> dict:
    person = p["person"]
    links = [v for v in (person["linkedin"], person["github"], person["portfolio"]) if v]
    entries = []
    for e in p["entries"]:
        e = {k: v for k, v in e.items() if v not in (None, "", [])}
        entries.append(e)
    return {
        "file": file,
        "layout": p["layout"],
        "person": {**person, "links": links},
        "entries": entries,
        "skills": p["skills"],
    }


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[1])
    ap.add_argument("--chrome", help="Chrome or Chromium to print the HTML layouts with")
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    chrome = None
    for p in PERSONAS:
        if p["layout"].startswith("docx"):
            file = f"{p['slug']}.docx"
            write_docx(p, OUT / file)
        else:
            chrome = chrome or find_chrome(args.chrome)
            file = f"{p['slug']}.pdf"
            write_html(p, OUT / file, chrome)
        (OUT / f"{p['slug']}.json").write_text(json.dumps(key_of(p, file), indent=1, ensure_ascii=False) + "\n",
                                                encoding="utf-8")
        print(f"wrote {file}")


if __name__ == "__main__":
    main()
