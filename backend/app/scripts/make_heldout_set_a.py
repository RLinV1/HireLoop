"""
Make half of the held-out resume set: `data/reading_set_heldout/`, files 01 to
10, ten made-up people the parser was never tuned on, each with its answer
key. By hand, never in CI; its output is committed.

    uv run python -m app.scripts.make_heldout_set_a [--chrome PATH]

What it covers: a CPA, a primary teacher, a staff nurse, a warehouse
supervisor, a civil engineer, a graphic designer, a lab-science student, a
paralegal, a field sales rep and a pharmacist, from the US, Ireland, the
Philippines, Singapore, Nigeria, Brazil, New Zealand, France, Mexico and
South Africa. Layouts: dates right-aligned on the title line, company line
first, one pipe line, a left date gutter, dates on their own line, dates in
parentheses, sentence paragraphs with no bullet glyph, and two Word files (a
pipe-line one and a table one). Unusual headings ("Work History",
"Professional Background", "Academic Qualifications", "Technical
Proficiencies", "Volunteering"), promotions under one company, Projects,
Certifications and Awards sections, and many date habits ("Jan. 2020 –
Present", "2018–2021", "03/2019 - Current", "May 2017 to Aug 2019",
"2020 — now", "Summer 2022").

Every layout and every word here is original. Emails use example.com and
phones are 555 numbers. A key holds what a careful person would type into a
profile from the resume: a field the resume does not state is left out, and
"Summer 2022" is the year 2022 (the resume writes no months).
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

OUT = Path(__file__).resolve().parents[2] / "data" / "reading_set_heldout"
RENDER_ONLY = ("dates_text", "gpa_text", "degree_text")
AP = ["Jan.", "Feb.", "Mar.", "Apr.", "May", "June", "July", "Aug.", "Sept.", "Oct.", "Nov.", "Dec."]
ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def h(s) -> str:
    return html.escape(str(s))


def E(section: str, title: str, **kw) -> dict:
    return {"section": section, "title": title, **kw}


def one(v: str | None, style: str, now: str) -> str:
    if not v:
        return ""
    if v == "present":
        return now
    if len(v) == 4:
        return v
    year, month = v.split("-")
    i = int(month) - 1
    if style == "num":
        return f"{month}/{year}"
    return f"{AP[i] if style == 'ap' else ABBR[i]} {year}"


def span(e: dict, p: dict, sep: str | None = None, style: str | None = None, now: str | None = None) -> str:
    if e.get("dates_text"):
        return e["dates_text"]
    style, now, sep = style or p["fmt"], now or p["now"], sep or p["sep"]
    a, b = one(e.get("start"), style, now), one(e.get("end"), style, now)
    return f"{a}{sep}{b}" if a and b else a or b


def deg(e: dict) -> str:
    if e.get("degree_text"):
        return e["degree_text"]
    d, f = e.get("degree"), e.get("field_of_study")
    return f"{d} in {f}" if d and f else d or f or ""


def items(p: dict, section: str) -> list[dict]:
    return [e for e in p["entries"] if e["section"] == section]


def contact(p: dict, sep: str = " | ") -> str:
    q = p["person"]
    bits = (q["location"], q["email"], q["phone"], q["linkedin"], q["github"], q["portfolio"])
    return sep.join(h(b) for b in bits if b)


def person(name, email, phone, location, linkedin=None, github=None, portfolio=None) -> dict:
    return {"name": name, "email": email, "phone": phone, "location": location,
            "linkedin": linkedin, "github": github, "portfolio": portfolio}


def ul(bullets: list[str], glyph: str | None) -> str:
    if not bullets:
        return ""
    if glyph is None:
        return "".join(f"<p class='para'>{h(b)}</p>" for b in bullets)
    return "<ul class='g'>" + "".join(f"<li data-g='{h(glyph)}'>{h(b)}</li>" for b in bullets) + "</ul>"


# --- The ten people -------------------------------------------------------------

PEOPLE = [
    {
        "slug": "01_us_cpa_right_dates", "layout": "right_dates", "fmt": "ap", "now": "Present", "sep": " – ",
        "person": person("Rebecca Lindqvist", "rebecca.lindqvist@example.com", "(614) 555-0142",
                         "Columbus, OH", linkedin="linkedin.com/in/rlindqvist"),
        "summary": "CPA with eight years in manufacturing and public accounting. Close the books on time, "
                   "explain the variances and keep auditors happy.",
        "entries": [
            E("experience", "Senior Accountant", organization="Brightwell Manufacturing", location="Columbus, OH",
              start="2020-01", end="present", bullets=[
                  "Own the month-end close for three plants and finish it in 5 working days",
                  "Rebuilt the fixed-asset schedule in NetSuite, removing $1.2M of stale assets",
                  "Train two staff accountants and review their reconciliations",
              ]),
            E("experience", "Staff Accountant", organization="Hartman & Pike LLP", location="Columbus, OH",
              start="2016-08", end="2019-12", bullets=[
                  "Prepared 60+ corporate and partnership returns each busy season",
                  "Worked on audit fieldwork for four mid-size clients",
              ]),
            E("experience", "Accounting Intern", organization="State Auditor's Office", location="Columbus, OH",
              start="2015-06", end="2015-08", bullets=["Tested payroll samples for a county audit"]),
            E("education", "The Ohio State University", location="Columbus, OH", degree="B.S.",
              field_of_study="Accounting", gpa="3.7", start="2012-08", end="2016-05", gpa_text="GPA: 3.7"),
            E("certifications", "Certified Public Accountant (CPA)", issuer="Ohio Accountancy Board"),
            E("certifications", "QuickBooks ProAdvisor", issuer="Intuit"),
        ],
        "skills": ["NetSuite", "Excel", "QuickBooks", "SAP", "GAAP"],
    },
    {
        "slug": "02_ireland_teacher_company_first", "layout": "company_first", "fmt": "abbr", "now": "Present",
        "sep": "–",
        "person": person("Aoife Brennan", "aoife.brennan@example.com", "+353 85 555 0127", "Cork, Ireland"),
        "entries": [
            E("experience", "Class Teacher, 4th Class", organization="Scoil Mhuire National School",
              location="Ballincollig, Co. Cork", start="2021", end="present", bullets=[
                  "Teach a class of 28 pupils across the full primary curriculum",
                  "Lead the school's Green Schools committee",
                  "Run a weekly Irish conversation club for 3rd and 4th class",
              ]),
            E("experience", "Substitute Teacher", organization="St. Joseph's Primary School",
              location="Mallow, Co. Cork", start="2018", end="2021", bullets=[
                  "Covered classes from junior infants to 6th class",
                  "Taught learning-support groups during two long-term absences",
              ]),
            E("experience", "Student Teacher (Placement)", organization="Gaelscoil Charraig Uí Leighin",
              location="Cork, Ireland", start="2016", end="2017",
              bullets=["Planned and taught lessons through Irish for 1st class"]),
            E("education", "Maynooth University", location="Maynooth, Ireland", degree="Postgraduate Diploma",
              field_of_study="Special Educational Needs", start="2019", end="2020",
              degree_text="Postgraduate Diploma, Special Educational Needs"),
            E("education", "University College Cork", location="Cork, Ireland", degree="B.Ed.",
              field_of_study="Primary Teaching", start="2013", end="2017",
              degree_text="B.Ed., Primary Teaching"),
        ],
        "skills": ["Google Classroom", "Seesaw", "Differentiated Instruction", "Classroom Management"],
        "headings": {"experience": "Professional Background", "education": "Academic Qualifications",
                     "skills": "Key Skills"},
    },
    {
        "slug": "03_philippines_nurse_pipe_docx", "layout": "docx_pipe", "fmt": "num", "now": "Current",
        "sep": " - ",
        "person": person("Maria Cristina Santos", "mc.santos@example.com", "+63 917 555 0183",
                         "Quezon City, Philippines", linkedin="linkedin.com/in/mcsantos-rn"),
        "entries": [
            E("experience", "Staff Nurse (Medical-Surgical Ward)", organization="Bayanihan General Hospital",
              start="2019-03", end="present", bullets=[
                  "Care for 8 to 10 post-operative patients per shift",
                  "Give IV medications and monitor vital signs and drains",
                  "Precept new nurses during their first 12 weeks",
              ]),
            E("experience", "Staff Nurse", organization="Laguna Community Hospital",
              start="2016-06", end="2019-02", bullets=[
                  "Worked rotating shifts in the emergency room",
                  "Triaged an average of 40 patients a night",
              ]),
            E("education", "Far Eastern Metro University", degree="Bachelor of Science",
              field_of_study="Nursing", start="2012-06", end="2016-03",
              degree_text="Bachelor of Science in Nursing"),
            E("certifications", "Registered Nurse (RN) License", issuer="Professional Regulation Commission"),
            E("certifications", "Basic Life Support (BLS)", issuer="American Heart Association"),
        ],
        "skills": ["Patient Assessment", "IV Therapy", "Wound Care", "Electronic Medical Records"],
        "headings": {"experience": "WORK HISTORY", "education": "EDUCATION", "certifications": "CERTIFICATIONS",
                     "skills": "SKILLS"},
    },
    {
        "slug": "04_singapore_logistics_gutter", "layout": "gutter", "fmt": "abbr", "now": "Present",
        "sep": " to ",
        "person": person("Ravi Chandran", "ravi.chandran@example.com", "+65 5555 0178", "Singapore"),
        "entries": [
            E("experience", "Warehouse Operations Manager", organization="Sentosa Freight Services Pte Ltd",
              location="Singapore", start="2021-06", end="present", bullets=[
                  "Run a 120,000 sq ft warehouse with 45 staff on two shifts",
                  "Cut pick errors from 1.8% to 0.4% with scan-to-confirm",
              ]),
            E("experience", "Senior Warehouse Supervisor", organization="Sentosa Freight Services Pte Ltd",
              location="Singapore", start="2017-05", end="2021-05", bullets=[
                  "Managed inbound and outbound for four retail clients",
                  "Introduced weekly cycle counts that held stock accuracy above 99%",
              ]),
            E("experience", "Warehouse Supervisor", organization="Jurong Cold Storage Pte Ltd",
              location="Singapore", start="2012-08", end="2017-04", bullets=[
                  "Supervised 18 handlers in a chilled and frozen facility",
                  "Kept the site at zero lost-time injuries for three years",
              ]),
            E("experience", "Inventory Controller", organization="Pacific Link Logistics", location="Singapore",
              start="2009-02", end="2012-07", bullets=["Reconciled stock records for 6,000 SKUs"]),
            E("experience", "Cargo Handler", organization="Changi Air Cargo Handling", location="Singapore",
              start="2005-03", end="2009-01", bullets=["Loaded and checked air freight against manifests"]),
            E("experience", "Forklift Operator", organization="Tuas Port Services", location="Singapore",
              start="2002-07", end="2005-02", bullets=["Moved containers and pallets in the yard"]),
            E("education", "Lion City Polytechnic", location="Singapore", degree="Diploma",
              field_of_study="Supply Chain Management", start="2010", end="2012",
              degree_text="Diploma in Supply Chain Management (part-time)"),
            E("education", "Institute of Technical Education", location="Singapore", degree="Nitec",
              field_of_study="Logistics", start="2000", end="2002", degree_text="Nitec in Logistics"),
            E("certifications", "bizSAFE Level 3", issuer="Workplace Safety and Health Council"),
            E("certifications", "Dangerous Goods Handling", issuer="SCAL Academy"),
        ],
        "skills": ["SAP", "Microsoft Excel", "Warehouse Management Systems", "Forklift Operation"],
        "headings": {"experience": "Work History", "education": "Education", "certifications": "Certifications",
                     "skills": "Technical Proficiencies"},
    },
    {
        "slug": "05_nigeria_civil_engineer_table_docx", "layout": "docx_table", "fmt": "year", "now": "now",
        "sep": " — ",
        "person": person("Chinedu Okafor", "chinedu.okafor@example.com", "+234 805 555 0166",
                         "Lagos, Nigeria", linkedin="linkedin.com/in/chinedu-okafor-eng"),
        "entries": [
            E("experience", "Project Engineer", organization="Niger Delta Construction Ltd",
              location="Lagos, Nigeria", start="2020", end="present", bullets=[
                  "Deliver roads and drainage packages worth up to NGN 3 billion",
                  "Supervise 3 site engineers and 40 workers",
              ]),
            E("experience", "Site Engineer", organization="Abuja Roads & Bridges Nig. Ltd",
              location="Abuja, Nigeria", start="2017", end="2020", bullets=[
                  "Set out and inspected earthworks and concrete for 14 km of urban road",
                  "Prepared monthly valuations for the client's quantity surveyor",
              ]),
            E("experience", "Graduate Engineer", organization="Eko Structural Consultants",
              location="Lagos, Nigeria", start="2015", end="2017",
              bullets=["Designed reinforced concrete slabs and beams in STAAD.Pro"]),
            E("education", "University of Lagos", location="Lagos, Nigeria", degree="B.Eng.",
              field_of_study="Civil Engineering", start="2010", end="2015",
              degree_text="B.Eng. Civil Engineering"),
            E("projects", "Lekki-Epe Drainage Rehabilitation", start="2019", end="2020",
              tools=["AutoCAD", "Civil 3D"],
              bullets=["Redesigned 6 km of storm drains to cut flooding at three junctions"]),
            E("projects", "Ikorodu Link Bridge Design", start="2016", end="2017", tools=["STAAD.Pro", "AutoCAD"],
              bullets=["Designed a 30 m single-span bridge for a state tender"]),
            E("certifications", "Registered Engineer",
              issuer="Council for the Regulation of Engineering in Nigeria"),
            E("certifications", "Project Management Professional (PMP)", issuer="Project Management Institute"),
        ],
        "skills": ["AutoCAD", "Civil 3D", "Primavera P6", "STAAD.Pro", "MS Project"],
        "headings": {"experience": "Experience", "education": "Education", "projects": "Projects",
                     "certifications": "Certifications", "skills": "Technical Skills"},
    },
    {
        "slug": "06_brazil_designer_pipe", "layout": "pipe", "fmt": "abbr", "now": "Present", "sep": " – ",
        "person": person("Camila Rocha Almeida", "camila.rocha@example.com", "+55 11 95555-0142",
                         "São Paulo, Brazil", linkedin="linkedin.com/in/camilarochadesign",
                         portfolio="camilarocha.example.com"),
        "summary": "Brand and packaging designer with ten years in agencies and studios. I turn rough briefs "
                   "into identities that survive the shelf.",
        "entries": [
            E("experience", "Designer Gráfico Sênior", organization="Agência Pixel Verde", start="2019-03",
              end="present", bullets=[
                  "Lead design on 12 brand identity projects a year",
                  "Mentor three junior designers and run the weekly critique",
              ]),
            E("experience", "Designer Gráfico Pleno", organization="Estúdio Cobalto", start="2016-02",
              end="2019-02", bullets=[
                  "Designed packaging for food and cosmetics clients",
                  "Cut print-proof rounds from four to two with a preflight checklist",
              ]),
            E("experience", "Estagiária de Design", organization="Editora Horizonte", start="2014-08",
              end="2015-12", bullets=["Laid out book covers and magazine spreads"]),
            E("education", "Universidade Federal do Vale Verde", degree="Bacharelado",
              field_of_study="Design Gráfico", start="2010", end="2014",
              degree_text="Bacharelado em Design Gráfico"),
            E("projects", "Café Serra Azul Rebrand", tools=["Illustrator", "Photoshop"]),
            E("projects", "Bienal do Livro Poster Series", tools=["InDesign", "Procreate"]),
            E("awards", "Gold Award, Packaging Design", organization="ADG Brasil", date="2021"),
            E("awards", "Silver Award, Brand Identity", organization="Clube de Criação", date="2018"),
        ],
        "skills": ["Adobe Illustrator", "Photoshop", "InDesign", "Figma", "Branding"],
        "headings": {"experience": "Experience", "education": "Education", "projects": "Selected Projects",
                     "awards": "Awards", "skills": "Tools"},
    },
    {
        "slug": "07_newzealand_lab_student_date_below", "layout": "date_below", "fmt": "abbr", "now": "Present",
        "sep": " – ",
        "person": person("Isla Thompson", "isla.thompson@example.com", "+64 21 555 0190", "Dunedin, New Zealand",
                         linkedin="linkedin.com/in/islathompson-bio"),
        "entries": [
            E("education", "University of Otago", location="Dunedin, New Zealand", degree="B.Sc.",
              field_of_study="Biochemistry", start="2021-02", end="2024-11",
              dates_text="Feb 2021 – Nov 2024 (expected)", degree_text="B.Sc. in Biochemistry",
              coursework=["Molecular Biology", "Enzymology", "Genetics", "Biostatistics"]),
            E("experience", "Summer Research Student", organization="Department of Biochemistry, University of Otago",
              location="Dunedin, New Zealand", start="2022", end="2022", dates_text="Summer 2022", bullets=[
                  "Purified recombinant proteins with Ni-NTA columns",
                  "Ran SDS-PAGE gels and wrote up results for the lab group meeting",
              ]),
            E("experience", "Laboratory Assistant (Casual)", organization="Southern Diagnostics Ltd",
              location="Dunedin, New Zealand", start="2023-03", end="present", bullets=[
                  "Prepare buffers and media and log reagent stock",
                  "Process around 60 patient samples a week under supervision",
              ]),
            E("projects", "Enzyme Kinetics of Lactate Dehydrogenase", start="2023-07", end="2023-11",
              tools=["HPLC", "SDS-PAGE"],
              bullets=["Measured Km and Vmax across five pH values", "Presented the poster at the department symposium"]),
            E("awards", "Otago Summer Research Scholarship", organization="University of Otago", date="2022"),
            E("awards", "Dean's List", organization="University of Otago", date="2023"),
        ],
        "skills": ["PCR", "HPLC", "Western Blot", "R", "Microsoft Excel"],
        "headings": {"education": "Education", "experience": "Experience", "projects": "Projects",
                     "awards": "Awards", "skills": "Laboratory Skills"},
    },
    {
        "slug": "08_france_paralegal_paragraphs", "layout": "paragraphs", "fmt": "ap", "now": "today",
        "sep": " – ",
        "person": person("Camille Fournier", "camille.fournier@example.com", "+33 6 12 55 01 78",
                         "Lyon, France", linkedin="linkedin.com/in/camille-fournier-legal"),
        "summary": "Bilingual French and English paralegal in corporate and employment law. Careful with "
                   "deadlines, files and clients.",
        "entries": [
            E("experience", "Paralegal", organization="Cabinet Laurent & Associés", location="Lyon, France",
              start="2020-09", end="present", bullets=[
                  "Draft shareholder agreements and board minutes for 30 small companies.",
                  "Keep the court calendar for four partners and chase every filing deadline.",
                  "Prepare English summaries of French contracts for foreign clients.",
              ]),
            E("experience", "Legal Assistant", organization="Étude Maître Garnier", location="Villeurbanne, France",
              start="2017-09", end="2020-08", bullets=[
                  "Opened and closed 200 client files a year in the case system.",
                  "Prepared bundles for employment tribunal hearings.",
              ]),
            E("experience", "Legal Intern", organization="Étude Maître Garnier", location="Villeurbanne, France",
              start="2017-01", end="2017-06", bullets=["Researched case law for a property dispute."]),
            E("education", "Université du Rhône", location="Lyon, France", degree="Master 2",
              field_of_study="Droit des affaires", start="2015", end="2017",
              degree_text="Master 2, Droit des affaires"),
            E("education", "Université du Rhône", location="Lyon, France", degree="Licence",
              field_of_study="Droit", start="2012", end="2015", degree_text="Licence, Droit"),
            E("certifications", "TOEIC", issuer="ETS"),
        ],
        "skills": ["Legal Research", "Contract Drafting", "Case Management", "Microsoft Office"],
        "headings": {"summary": "Profile", "experience": "Professional Experience", "education": "Education",
                     "certifications": "Certifications", "skills": "Skills"},
    },
    {
        "slug": "09_mexico_sales_rep_company_bar", "layout": "company_bar", "fmt": "abbr", "now": "Present",
        "sep": " - ",
        "person": person("Jorge Alberto Mendoza", "jorge.mendoza@example.com", "+52 81 5555 0134",
                         "Monterrey, Mexico", linkedin="linkedin.com/in/jorgemendoza-ventas"),
        "entries": [
            E("experience", "Senior Sales Representative", organization="Ventas del Norte S.A. de C.V.",
              location="Monterrey, Mexico", start="2021-08", end="present", bullets=[
                  "Manage 85 retail accounts across Nuevo León and Tamaulipas",
                  "Grew territory revenue 31% in 2022",
              ]),
            E("experience", "Territory Sales Representative", organization="Grupo Alimentos Sierra",
              location="Saltillo, Mexico", start="2016-03", end="2021-07", bullets=[
                  "Opened 40 new supermarket accounts in Coahuila",
                  "Held a 96% quota attainment average over five years",
              ]),
            E("experience", "Sales Representative", organization="Distribuidora Aztlán",
              location="Monterrey, Mexico", start="2012-01", end="2016-02",
              bullets=["Sold industrial cleaning supplies to hotels and factories"]),
            E("experience", "Account Executive", organization="Telecom Regio", location="Monterrey, Mexico",
              start="2008-06", end="2011-12", bullets=["Closed business phone and internet contracts for small firms"]),
            E("experience", "Sales Advisor", organization="Muebles Cumbre", location="Guadalajara, Mexico",
              start="2005-02", end="2008-05", bullets=["Advised walk-in customers and closed furniture orders"]),
            E("experience", "Sales Trainee", organization="Casa Comercial Lupita", location="Monterrey, Mexico",
              start="2003-10", end="2005-01", bullets=["Learned stock, pricing and till work on the shop floor"]),
            E("education", "Universidad Regiomontana del Norte", location="Monterrey, Mexico",
              degree="Licenciatura", field_of_study="Administración de Empresas", start="1999", end="2003",
              degree_text="Licenciatura en Administración de Empresas"),
            E("awards", "Top Sales Representative of the Year", organization="Grupo Alimentos Sierra", date="2019"),
            E("awards", "President's Club", organization="Distribuidora Aztlán", date="2014"),
        ],
        "skills": ["Salesforce", "CRM", "Negotiation", "Key Account Management", "Excel"],
        "headings": {"experience": "Career History", "education": "Education", "awards": "Awards",
                     "skills": "Skills"},
    },
    {
        "slug": "10_southafrica_pharmacist_parens", "layout": "parens", "fmt": "abbr", "now": "to date",
        "sep": " – ",
        "person": person("Thandiwe Nkosi", "thandiwe.nkosi@example.com", "+27 82 555 0145",
                         "Johannesburg, South Africa", linkedin="linkedin.com/in/thandiwenkosi-pharm"),
        "entries": [
            E("experience", "Clinical Pharmacist", organization="Rand Central Hospital",
              location="Johannesburg, South Africa", start="2018-02", end="present", bullets=[
                  "Review medication charts on two medical wards daily",
                  "Cut antibiotic prescribing errors by a third with a ward-round checklist",
              ]),
            E("experience", "Community Pharmacist", organization="Greenleaf Pharmacy",
              location="Pretoria, South Africa", start="2015-01", end="2018-01", bullets=[
                  "Dispensed around 150 scripts a day and counselled patients on chronic medicines",
                  "Ran the pharmacy's blood pressure and glucose screening days",
              ]),
            E("experience", "Community Service Pharmacist", organization="Tembisa Provincial Hospital",
              location="Tembisa, South Africa", start="2014-01", end="2014-12",
              bullets=["Managed the outpatient dispensary and the ARV stock"]),
            E("education", "University of the Highveld", location="Johannesburg, South Africa",
              degree="B.Pharm.", start="2009", end="2012", degree_text="Bachelor of Pharmacy (B.Pharm.)"),
            E("leadership", "Volunteer Pharmacist", organization="Soweto Mobile Health Clinic",
              start="2016", end="2019", bullets=["Screened and counselled patients at monthly outreach clinics"]),
            E("leadership", "Treasurer", organization="Young Pharmacists Group", start="2017", end="2018",
              bullets=["Kept the books for a 200-member group"]),
            E("certifications", "Registered Pharmacist", issuer="South African Pharmacy Council"),
            E("certifications", "Basic Life Support", issuer="Resuscitation Council of Southern Africa"),
        ],
        "skills": ["Dispensing", "Clinical Pharmacy", "Pharmacovigilance", "Medication Reconciliation", "Excel"],
        "headings": {"experience": "Experience", "education": "Education", "leadership": "Volunteering",
                     "certifications": "Certifications", "skills": "Technical Proficiencies"},
    },
]

DEFAULT_HEADINGS = {
    "summary": "Summary", "experience": "Experience", "education": "Education", "projects": "Projects",
    "awards": "Awards", "certifications": "Certifications", "leadership": "Leadership", "skills": "Skills",
}


def head(p: dict, name: str) -> str:
    return p.get("headings", {}).get(name, DEFAULT_HEADINGS[name])


# --- HTML layouts (printed by Chrome) -------------------------------------------

BASE = """
@page { margin: 0.55in; }
body { margin: 0; font-size: 10.5pt; line-height: 1.32; color: #1a1a1a; }
p { margin: 1px 0; } .para { margin: 3px 0; }
ul.g { list-style: none; margin: 2px 0 7px 6px; padding: 0; }
ul.g li { position: relative; padding-left: 15px; margin: 1px 0; }
ul.g li::before { content: attr(data-g); position: absolute; left: 0; }
.row { display: flex; justify-content: space-between; gap: 14px; }
"""


def sections_in_order(p: dict, order: list[str]) -> list[str]:
    out = []
    for name in order:
        if name == "summary" and p.get("summary"):
            out.append(("summary", None))
        elif name == "skills":
            out.append(("skills", None))
        elif items(p, name):
            out.append((name, items(p, name)))
    return out


def sec(p: dict, name: str, body: str) -> str:
    return f"<h2>{h(head(p, name))}</h2>{body}"


def skills_p(p: dict) -> str:
    return f"<p>{h(', '.join(p['skills']))}</p>"


def r_right_dates(p: dict) -> tuple[str, str]:
    css = """body{font-family:'Liberation Sans',Arial,sans-serif}
    h1{font-size:23pt;margin:0 0 2px;font-weight:700;letter-spacing:.5px}
    h2{font-size:11pt;text-transform:uppercase;border-bottom:1.5px solid #333;margin:13px 0 5px;padding-bottom:1px}
    .sub{font-style:italic;margin-bottom:2px}"""
    q = p["person"]
    out = [f"<h1>{h(q['name'])}</h1><p>{contact(p, ' &bull; ')}</p>"]
    out.append(sec(p, "summary", f"<p>{h(p['summary'])}</p>"))
    body = ""
    for e in items(p, "experience"):
        body += f"<div class='row'><b>{h(e['title'])}</b><span>{h(span(e, p))}</span></div>"
        body += f"<p class='sub'>{h(e['organization'])}, {h(e['location'])}</p>" + ul(e["bullets"], "•")
    out.append(sec(p, "experience", body))
    body = ""
    for e in items(p, "education"):
        body += f"<div class='row'><b>{h(e['title'])}</b><span>{h(e['location'])}</span></div>"
        body += f"<div class='row'><span>{h(deg(e))}, {h(e['gpa_text'])}</span><span>{h(span(e, p))}</span></div>"
    out.append(sec(p, "education", body))
    out.append(sec(p, "certifications", "".join(
        f"<p>{h(e['title'])} &mdash; {h(e['issuer'])}</p>" for e in items(p, "certifications"))))
    out.append(sec(p, "skills", skills_p(p)))
    return css, "".join(out)


def r_company_first(p: dict) -> tuple[str, str]:
    css = """body{font-family:'Liberation Serif',Georgia,serif;font-size:11pt}
    h1{font-size:25pt;margin:0;font-weight:400}
    h2{font-size:12.5pt;color:#1d4a3a;margin:15px 0 5px;font-variant:small-caps;letter-spacing:1px}
    .sub{font-style:italic}"""
    q = p["person"]
    out = [f"<h1>{h(q['name'])}</h1><p>{contact(p, ' &middot; ')}</p>"]
    body = ""
    for e in items(p, "experience"):
        body += f"<div class='row'><b>{h(e['organization'])}</b><span>{h(e['location'])}</span></div>"
        body += f"<div class='row sub'><span>{h(e['title'])}</span><span>{h(span(e, p))}</span></div>"
        body += ul(e["bullets"], "•")
    out.append(sec(p, "experience", body))
    body = ""
    for e in items(p, "education"):
        body += f"<div class='row'><b>{h(e['title'])}</b><span>{h(e['location'])}</span></div>"
        body += f"<div class='row sub'><span>{h(deg(e))}</span><span>{h(span(e, p))}</span></div>"
    out.append(sec(p, "education", body))
    out.append(sec(p, "skills", skills_p(p)))
    return css, "".join(out)


def r_gutter(p: dict) -> tuple[str, str]:
    css = """body{font-family:Verdana,'DejaVu Sans',sans-serif;font-size:9.5pt}
    h1{font-size:20pt;margin:0 0 3px;color:#12355b}
    h2{font-size:10pt;text-transform:uppercase;color:#12355b;margin:13px 0 5px;
       border-bottom:1px solid #12355b}
    .g2{display:grid;grid-template-columns:1.55in 1fr;column-gap:12px;margin:3px 0}
    .d{color:#444}"""
    q = p["person"]
    out = [f"<h1>{h(q['name'])}</h1><p>{contact(p, ' / ')}</p>"]
    body, last = "", None
    for e in items(p, "experience"):
        if e["organization"] != last:
            body += f"<div class='g2'><span></span><b>{h(e['organization'])}, {h(e['location'])}</b></div>"
            last = e["organization"]
        body += f"<div class='g2'><span class='d'>{h(span(e, p))}</span><div><i>{h(e['title'])}</i>"
        body += ul(e["bullets"], "–") + "</div></div>"
    out.append(sec(p, "experience", body))
    body = ""
    for e in items(p, "education"):
        body += (f"<div class='g2'><span class='d'>{h(span(e, p))}</span><div><b>{h(e['title'])}</b>, "
                 f"{h(e['location'])}<br>{h(deg(e))}</div></div>")
    out.append(sec(p, "education", body))
    out.append(sec(p, "certifications", "".join(
        f"<div class='g2'><span></span><span>{h(e['title'])} ({h(e['issuer'])})</span></div>"
        for e in items(p, "certifications"))))
    out.append(sec(p, "skills", skills_p(p)))
    return css, "".join(out)


def r_pipe(p: dict) -> tuple[str, str]:
    css = """body{font-family:'DejaVu Sans',Verdana,sans-serif;font-size:9.5pt}
    h1{font-size:26pt;margin:0;color:#c2410c;font-weight:300}
    h2{font-size:10.5pt;margin:13px 0 4px;color:#c2410c;letter-spacing:1px}
    .t{margin-top:6px}"""
    q = p["person"]
    out = [f"<h1>{h(q['name'])}</h1><p>{contact(p, '  ·  ')}</p>"]
    out.append(sec(p, "summary", f"<p>{h(p['summary'])}</p>"))
    body = ""
    for e in items(p, "experience"):
        body += f"<p class='t'><b>{h(e['title'])}</b> | {h(e['organization'])} | {h(span(e, p))}</p>"
        body += ul(e["bullets"], "•")
    out.append(sec(p, "experience", body))
    out.append(sec(p, "education", "".join(
        f"<p><b>{h(deg(e))}</b> | {h(e['title'])} | {h(span(e, p))}</p>" for e in items(p, "education"))))
    out.append(sec(p, "projects", "".join(
        f"<p><b>{h(e['title'])}</b> | Tools: {h(', '.join(e['tools']))}</p>" for e in items(p, "projects"))))
    out.append(sec(p, "awards", "".join(
        f"<p>{h(e['title'])} | {h(e['organization'])} | {h(e['date'])}</p>" for e in items(p, "awards"))))
    out.append(sec(p, "skills", skills_p(p)))
    return css, "".join(out)


def r_date_below(p: dict) -> tuple[str, str]:
    css = """body{font-family:Georgia,'DejaVu Serif',serif;font-size:10pt}
    h1{font-size:22pt;margin:0;letter-spacing:1px}
    h2{font-size:11pt;margin:14px 0 5px;color:#fff;background:#3b5b45;padding:2px 8px}
    .org{font-style:italic}.dt{color:#555;font-size:9.5pt;margin-bottom:2px}.blk{margin-bottom:7px}"""
    q = p["person"]
    out = [f"<h1>{h(q['name'])}</h1><p>{contact(p, ' | ')}</p>"]
    body = ""
    for e in items(p, "education"):
        body += (f"<div class='blk'><p><b>{h(e['title'])}</b>, {h(e['location'])}</p><p>{h(deg(e))}</p>"
                 f"<p class='dt'>{h(span(e, p))}</p><p>Coursework: {h(', '.join(e['coursework']))}</p></div>")
    out.append(sec(p, "education", body))
    body = ""
    for e in items(p, "experience"):
        body += (f"<div class='blk'><p><b>{h(e['title'])}</b></p><p class='org'>{h(e['organization'])}, "
                 f"{h(e['location'])}</p><p class='dt'>{h(span(e, p))}</p>{ul(e['bullets'], '▪')}</div>")
    out.append(sec(p, "experience", body))
    body = ""
    for e in items(p, "projects"):
        body += (f"<div class='blk'><p><b>{h(e['title'])}</b></p><p class='dt'>{h(span(e, p))}</p>"
                 f"<p>Tools: {h(', '.join(e['tools']))}</p>{ul(e['bullets'], '▪')}</div>")
    out.append(sec(p, "projects", body))
    out.append(sec(p, "awards", "".join(
        f"<p>{h(e['title'])}, {h(e['organization'])}, {h(e['date'])}</p>" for e in items(p, "awards"))))
    out.append(sec(p, "skills", skills_p(p)))
    return css, "".join(out)


def r_paragraphs(p: dict) -> tuple[str, str]:
    css = """body{font-family:'Liberation Sans',Arial,sans-serif;font-size:10.5pt}
    h1{font-size:24pt;margin:0;color:#7a1f3d}
    h2{font-size:11.5pt;margin:14px 0 5px;color:#7a1f3d;border-left:4px solid #7a1f3d;padding-left:7px}
    .para{margin:3px 0 3px 0}.blk{margin-bottom:8px}"""
    q = p["person"]
    out = [f"<h1>{h(q['name'])}</h1><p>{contact(p, ' · ')}</p>"]
    out.append(sec(p, "summary", f"<p>{h(p['summary'])}</p>"))
    body = ""
    for e in items(p, "experience"):
        body += (f"<div class='blk'><div class='row'><span><b>{h(e['title'])}</b> &mdash; {h(e['organization'])}, "
                 f"{h(e['location'])}</span><span>{h(span(e, p))}</span></div>{ul(e['bullets'], None)}</div>")
    out.append(sec(p, "experience", body))
    body = ""
    for e in items(p, "education"):
        body += (f"<div class='row'><span><b>{h(e['title'])}</b>, {h(e['location'])} &mdash; {h(deg(e))}</span>"
                 f"<span>{h(span(e, p))}</span></div>")
    out.append(sec(p, "education", body))
    out.append(sec(p, "certifications", "".join(
        f"<p>{h(e['title'])} ({h(e['issuer'])})</p>" for e in items(p, "certifications"))))
    out.append(sec(p, "skills", skills_p(p)))
    return css, "".join(out)


def r_company_bar(p: dict) -> tuple[str, str]:
    css = """body{font-family:'DejaVu Sans',Verdana,sans-serif;font-size:9.5pt}
    h1{font-size:22pt;margin:0;text-transform:uppercase}
    h2{font-size:10.5pt;margin:14px 0 4px;text-transform:uppercase;border-top:2px solid #111;
       padding-top:3px}
    .bar{background:#eee;padding:2px 6px;margin-top:7px}.t{margin:2px 6px 0}"""
    q = p["person"]
    out = [f"<h1>{h(q['name'])}</h1><p>{contact(p, ' | ')}</p>"]
    body = ""
    for e in items(p, "experience"):
        body += f"<div class='bar row'><b>{h(e['organization'])}</b><span>{h(e['location'])}</span></div>"
        body += f"<div class='t row'><b><i>{h(e['title'])}</i></b><span>{h(span(e, p))}</span></div>"
        body += ul(e["bullets"], ">")
    out.append(sec(p, "experience", body))
    body = ""
    for e in items(p, "education"):
        body += f"<div class='bar row'><b>{h(e['title'])}</b><span>{h(e['location'])}</span></div>"
        body += f"<div class='t row'><i>{h(deg(e))}</i><span>{h(span(e, p))}</span></div>"
    out.append(sec(p, "education", body))
    out.append(sec(p, "awards", "".join(
        f"<p>{h(e['title'])} - {h(e['organization'])} ({h(e['date'])})</p>" for e in items(p, "awards"))))
    out.append(sec(p, "skills", skills_p(p)))
    return css, "".join(out)


def r_parens(p: dict) -> tuple[str, str]:
    css = """body{font-family:Georgia,'DejaVu Serif',serif;font-size:10.5pt}
    h1{font-size:24pt;margin:0;text-align:center}.c{text-align:center}
    h2{font-size:11pt;text-align:center;text-transform:uppercase;letter-spacing:1px;margin:15px 0 5px;
       border-bottom:1px dotted #555}
    .blk{margin-bottom:7px}"""
    q = p["person"]
    out = [f"<h1>{h(q['name'])}</h1><p class='c'>{contact(p, ' • ')}</p>"]

    def block(e: dict, where: str) -> str:
        return (f"<div class='blk'><p><b>{h(e['title'])}</b></p><p>{where} ({h(span(e, p))})</p>"
                f"{ul(e.get('bullets', []), '•')}</div>")

    for name in ("experience", "education", "leadership"):
        body = ""
        for e in items(p, name):
            if name == "education":
                body += (f"<div class='blk'><p><b>{h(e['title'])}</b></p><p>{h(deg(e))}, {h(e['location'])} "
                         f"({h(span(e, p))})</p></div>")
            elif e.get("location"):
                body += block(e, f"{h(e['organization'])}, {h(e['location'])}")
            else:
                body += block(e, h(e["organization"]))
        out.append(sec(p, name, body))
        if name == "education":
            out.append(sec(p, "certifications", "".join(
                f"<p>{h(e['title'])}, {h(e['issuer'])}</p>" for e in items(p, "certifications"))))
    out.append(sec(p, "skills", skills_p(p)))
    return css, "".join(out)


HTML_LAYOUTS = {
    "right_dates": r_right_dates, "company_first": r_company_first, "gutter": r_gutter, "pipe": r_pipe,
    "date_below": r_date_below, "paragraphs": r_paragraphs, "company_bar": r_company_bar, "parens": r_parens,
}


def write_pdf(p: dict, path: Path, chrome: str) -> None:
    css, body = HTML_LAYOUTS[p["layout"]](p)
    doc = (f"<!doctype html><html><head><meta charset='utf-8'><style>{BASE}{css}</style></head>"
           f"<body>{body}</body></html>")
    with tempfile.TemporaryDirectory() as tmp:
        page = Path(tmp) / "resume.html"
        page.write_text(doc, encoding="utf-8")
        run = subprocess.run(
            [chrome, "--headless", "--no-sandbox", "--disable-gpu", "--no-pdf-header-footer",
             f"--print-to-pdf={path}", page.as_uri()],
            capture_output=True, text=True, check=False)
        if run.returncode or not path.exists():
            raise SystemExit(f"{path.name}: Chrome failed\n{run.stderr[-2000:]}")


# --- Word files ---------------------------------------------------------------------


def bold(doc, text: str, size: int = 11):
    para = doc.add_paragraph()
    run = para.add_run(text)
    run.bold = True
    run.font.size = Pt(size)
    return para


def write_docx_pipe(p: dict, path: Path) -> None:
    doc = Document()
    q = p["person"]
    bold(doc, q["name"], 20)
    doc.add_paragraph(" | ".join(b for b in (q["location"], q["email"], q["phone"], q["linkedin"]) if b))

    def heading(name: str) -> None:
        bold(doc, head(p, name), 12)

    heading("experience")
    for e in items(p, "experience"):
        doc.add_paragraph(f"{e['title']} | {e['organization']} | {span(e, p)}").runs[0].bold = True
        for b in e["bullets"]:
            doc.add_paragraph(b, style="List Bullet")
    heading("education")
    for e in items(p, "education"):
        doc.add_paragraph(f"{deg(e)} | {e['title']} | {span(e, p)}").runs[0].bold = True
    heading("certifications")
    for e in items(p, "certifications"):
        doc.add_paragraph(f"{e['title']} - {e['issuer']}")
    heading("skills")
    doc.add_paragraph(", ".join(p["skills"]))
    doc.save(path)


def write_docx_table(p: dict, path: Path) -> None:
    doc = Document()
    q = p["person"]
    bold(doc, q["name"], 22)
    doc.add_paragraph("  |  ".join(b for b in (q["location"], q["email"], q["phone"], q["linkedin"]) if b))
    table = doc.add_table(rows=0, cols=2)
    table.autofit = False

    def row(name: str):
        cells = table.add_row().cells
        cells[0].width, cells[1].width = Inches(1.3), Inches(5.4)
        run = cells[0].paragraphs[0].add_run(head(p, name).upper())
        run.bold = True
        run.font.size = Pt(10)
        return cells[1]

    def titled(cell, left: str, right: str, first: bool) -> None:
        para = cell.paragraphs[0] if first else cell.add_paragraph()
        para.paragraph_format.tab_stops.add_tab_stop(Inches(5.2), WD_TAB_ALIGNMENT.RIGHT)
        para.add_run(left).bold = True
        para.add_run(f"\t{right}")

    cell = row("experience")
    for i, e in enumerate(items(p, "experience")):
        titled(cell, e["title"], span(e, p), i == 0)
        cell.add_paragraph(f"{e['organization']}, {e['location']}")
        for b in e["bullets"]:
            cell.add_paragraph(b, style="List Bullet")
    cell = row("education")
    for i, e in enumerate(items(p, "education")):
        titled(cell, e["title"], span(e, p), i == 0)
        cell.add_paragraph(f"{e['location']}")
        cell.add_paragraph(deg(e))
    cell = row("projects")
    for i, e in enumerate(items(p, "projects")):
        titled(cell, e["title"], span(e, p), i == 0)
        cell.add_paragraph(f"Tools: {', '.join(e['tools'])}")
        for b in e["bullets"]:
            cell.add_paragraph(b, style="List Bullet")
    cell = row("certifications")
    for i, e in enumerate(items(p, "certifications")):
        para = cell.paragraphs[0] if i == 0 else cell.add_paragraph()
        para.add_run(f"{e['title']}, {e['issuer']}")
    cell = row("skills")
    cell.paragraphs[0].add_run(", ".join(p["skills"]))
    doc.save(path)


# --- Keys ------------------------------------------------------------------------------


def key_for(p: dict, file: str) -> dict:
    q = p["person"]
    entries = []
    for e in p["entries"]:
        entries.append({k: v for k, v in e.items() if k not in RENDER_ONLY and v not in (None, "", [])})
    return {
        "file": file,
        "layout": p["layout"],
        "person": {**q, "links": [v for v in (q["linkedin"], q["github"], q["portfolio"]) if v]},
        "entries": entries,
        "skills": p["skills"],
    }


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[1])
    ap.add_argument("--chrome", help="Chrome or Chromium to print the PDFs with")
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    chrome = None
    for p in PEOPLE:
        if p["layout"] == "docx_pipe":
            file = f"{p['slug']}.docx"
            write_docx_pipe(p, OUT / file)
        elif p["layout"] == "docx_table":
            file = f"{p['slug']}.docx"
            write_docx_table(p, OUT / file)
        else:
            chrome = chrome or find_chrome(args.chrome)
            file = f"{p['slug']}.pdf"
            write_pdf(p, OUT / file, chrome)
        (OUT / f"{p['slug']}.json").write_text(
            json.dumps(key_for(p, file), indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"wrote {file}")


if __name__ == "__main__":
    main()
