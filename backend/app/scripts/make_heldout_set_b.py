"""
Make half of the held-out resume set: ten made-up people (files 11_ to 20_) in
`data/reading_set_heldout/`, each with an answer key. By hand, never in CI.

    uv run python -m app.scripts.make_heldout_set_b [--chrome PATH]

These resumes were written without looking at the reader, to measure it on
text it was never tuned on. They cover: a left colour sidebar, a LaTeX-style
one-pager (small caps, location under the date), a functional resume (skills
first, short work history), a centred header with two contact lines, ALL CAPS
headings with rules, Title Case headings with colons, location on the title
line and dates on the company line, education first, an entry with no
bullets, a long career with condensed old roles, an academic CV with
publications, and two Word files (tab-stop dates; headings in a table).
Dates: "September 2019 - Present", "2019/09 - 2021/12", "06.2018 - 11.2020",
"2015 - 2017", "since 2021", "Fall 2019". Countries: US, Japan, Poland,
Kenya, the Netherlands, the UAE, Spain, Scotland, Pakistan, Israel.

Chrome prints the HTML ones; python-docx writes the Word ones. Everyone is
made up: emails use example.com, phones are 555 or drama-range numbers. A key
holds what a careful person would type into a profile from the resume; a
field the resume does not state is left out.
"""

import argparse
import html
import json
import shutil
import subprocess
import tempfile
from pathlib import Path

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_TAB_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor

OUT = Path(__file__).resolve().parents[2] / "data" / "reading_set_heldout"
MONTHS = ["January", "February", "March", "April", "May", "June", "July",
          "August", "September", "October", "November", "December"]
ORDER = ("section", "title", "organization", "location", "degree", "field_of_study",
         "gpa", "issuer", "date", "start", "end", "link", "bullets", "coursework", "tools")


def h(s) -> str:
    return html.escape(str(s))


def find_chrome(given: str | None) -> str:
    found = given or shutil.which("google-chrome") or shutil.which("chromium")
    if not found:
        raise SystemExit("No Chrome found: pass --chrome with its path")
    return found


def E(section: str, title: str, **kw) -> dict:
    d = {"section": section, "title": title, **kw}
    return {k: d[k] for k in ORDER if d.get(k) not in (None, "", [])}


def when(value: str | None, kind: str, end: bool = False) -> str:
    if not value:
        return ""
    if value == "present":
        return {"lower": "present", "dot": "present"}.get(kind, "Present")
    if "-" not in value:
        return value
    year, month = value.split("-")
    name = MONTHS[int(month) - 1]
    return {
        "long": f"{name} {year}",
        "mon": f"{name[:3]} {year}",
        "sept": f"{'Sept' if month == '09' else name if len(name) <= 5 else name[:3]} {year}",
        "slash": f"{year}/{month}",
        "dot": f"{month}.{year}",
        "num": f"{month}/{year}",
        "lower": f"{name[:3]} {year}",
    }[kind]


def span(e: dict, kind: str, dash: str = " – ") -> str:
    a, b = when(e.get("start"), kind), when(e.get("end"), kind, True)
    return f"{a}{dash}{b}" if a and b else a or b


def person(name, email, phone, location, linkedin=None, github=None, portfolio=None) -> dict:
    return {"name": name, "email": email, "phone": phone, "location": location,
            "linkedin": linkedin, "github": github, "portfolio": portfolio}


def of(p: dict, section: str) -> list[dict]:
    return [e for e in p["entries"] if e["section"] == section]


def degree_text(e: dict, style: str = "in") -> str:
    d, f = e.get("degree"), e.get("field_of_study")
    if d and f:
        return {"in": f"{d} in {f}", "comma": f"{d}, {f}", "space": f"{d} {f}"}[style]
    return d or f or ""


def bullets_html(e: dict) -> str:
    return "<ul>" + "".join(f"<li>{h(b)}</li>" for b in e["bullets"]) + "</ul>" if e.get("bullets") else ""


# --- the people -----------------------------------------------------------------

PEOPLE: list[dict] = []

# 11: product manager, US, sidebar
PEOPLE.append({
    "slug": "11_us_pm_sidebar", "layout": "sidebar_colour", "kind": "html", "fmt": "long", "dash": " - ",
    "person": person("Dana Whitfield", "dana.whitfield@example.com", "(512) 555-0147", "Austin, TX",
                     "linkedin.com/in/danawhitfield", None, "danawhitfield.example.com"),
    "summary": "Product manager with eight years in health and workflow software. I turn messy customer problems into small, shippable bets.",
    "entries": [
        E("experience", "Senior Product Manager", organization="Brightline Health", location="Austin, TX",
          start="2022-04", end="present", bullets=[
              "Own the scheduling roadmap for 1,200 clinics and a team of 9 engineers",
              "Launched self-serve rescheduling, cutting front-desk calls by 31%",
              "Run quarterly planning with Sales, Support and Compliance"]),
        E("experience", "Product Manager", organization="Cartwheel Software", location="Denver, CO",
          start="2019-08", end="2022-03", bullets=[
              "Shipped the usage-based billing module that reached $4M ARR in its first year",
              "Interviewed 60+ customers to reshape the onboarding flow"]),
        E("experience", "Associate Product Manager", organization="Cartwheel Software", location="Denver, CO",
          start="2017-07", end="2019-07", bullets=[
              "Wrote specs and acceptance tests for the mobile app rebuild",
              "Set up the first A/B testing process for the growth team"]),
        E("experience", "Business Analyst", organization="Hollis & Pike Consulting", location="Chicago, IL",
          start="2015-06", end="2017-06", bullets=[
              "Built pricing models for retail and logistics clients"]),
        E("education", "University of Illinois Urbana-Champaign", location="Champaign, IL", degree="B.S.",
          field_of_study="Industrial Engineering", gpa="3.62", start="2011-08", end="2015-05"),
        E("certifications", "Certified Scrum Product Owner", issuer="Scrum Alliance"),
    ],
    "skills": ["Roadmapping", "SQL", "Figma", "A/B testing", "Jira", "Amplitude", "Stakeholder management"],
})

# 12: data analyst, Japan, LaTeX-like
PEOPLE.append({
    "slug": "12_japan_analyst_latex", "layout": "latex_smallcaps", "kind": "html", "fmt": "slash", "dash": " -- ",
    "person": person("Haruto Nakamura", "haruto.nakamura@example.com", "+81 90 5555 0142", "Tokyo, Japan",
                     None, "github.com/hnakamura-data", None),
    "entries": [
        E("experience", "Data Analyst", organization="Sakura Commerce K.K.", location="Tokyo, Japan",
          start="2021-04", end="present", bullets=[
              "Built weekly demand forecasts in Python for 14,000 SKUs",
              "Replaced 30 manual Excel reports with Metabase dashboards",
              "Taught SQL to 12 colleagues in the merchandising team"]),
        E("experience", "Junior Data Analyst", organization="Sakura Commerce K.K.", location="Tokyo, Japan",
          start="2019-04", end="2021-03", bullets=[
              "Cleaned and joined sales and returns data for monthly reviews",
              "Found a duplicate-order bug that had inflated revenue by 1.8%"]),
        E("experience", "Data Science Intern", organization="Hoshino Logistics Co., Ltd.", location="Yokohama, Japan",
          start="2018-08", end="2018-09", bullets=["Modelled truck idle time from GPS logs"]),
        E("education", "Kita-Kanto University", location="Saitama, Japan", degree="Bachelor of Engineering",
          field_of_study="Information Science", start="2015-04", end="2019-03",
          coursework=["Statistics", "Linear Algebra", "Database Systems", "Machine Learning"]),
        E("projects", "Typhoon Delay Predictor", start="2020-06", end="2020-11",
          tools=["Python", "scikit-learn", "BigQuery"],
          bullets=["Predicted rail delays from weather data with 0.84 AUC"]),
        E("certifications", "AWS Certified Cloud Practitioner", issuer="Amazon Web Services"),
        E("certifications", "JLPT N1", issuer="Japan Foundation"),
    ],
    "skills": ["Python", "SQL", "Pandas", "Tableau", "BigQuery", "Excel"],
})

# 13: HR generalist, Poland, functional
PEOPLE.append({
    "slug": "13_poland_hr_functional", "layout": "functional", "kind": "html", "fmt": "dot", "dash": " – ",
    "person": person("Agnieszka Kowalczyk", "agnieszka.kowalczyk@example.com", "+48 555 014 227",
                     "Kraków, Poland", "linkedin.com/in/akowalczyk-hr"),
    "summary": "HR generalist with six years in logistics and food production. Calm in disputes, exact with paperwork.",
    "competencies": [
        ("Recruitment", "Ran full-cycle hiring for warehouse and office roles: job ads, screening calls, interviews and offers. Filled 140 positions in two years."),
        ("Employee relations", "Handled disciplinary meetings, absence reviews and exit interviews. Wrote the first staff handbook for a 300-person site."),
        ("HR administration", "Kept contracts, leave records and payroll inputs accurate under Polish Labour Code rules."),
    ],
    "entries": [
        E("experience", "HR Generalist", organization="Tatra Foods S.A.", location="Kraków, Poland", start="2021-03", end="present"),
        E("experience", "HR Assistant", organization="Wawel Logistics Sp. z o.o.", location="Kraków, Poland", start="2018-06", end="2021-02"),
        E("experience", "Recruitment Intern", organization="Orlik Staffing", location="Wrocław, Poland", start="2017-07", end="2017-09"),
        E("education", "Jagiellonian University", location="Kraków, Poland", degree="M.A.",
          field_of_study="Work and Organisational Psychology", start="2013", end="2018"),
        E("certifications", "Labour Law for HR Specialists", issuer="SGH Warsaw School of Economics"),
    ],
    "skills": ["Recruitment", "Payroll administration", "Labour law", "Onboarding", "HR reporting", "Excel", "Conflict resolution"],
})

# 14: electrician apprentice, Kenya, centred header, ALL CAPS rules
PEOPLE.append({
    "slug": "14_kenya_electrician_caps", "layout": "centered_caps_rules", "kind": "html", "fmt": "mon", "dash": " – ",
    "person": person("Kevin Mutua", "kevin.mutua@example.com", "+254 555 014 882", "Mombasa, Kenya"),
    "entries": [
        E("experience", "Electrical Apprentice", organization="Bahari Power Contractors Ltd", location="Mombasa, Kenya",
          start="2022-02", end="present", bullets=[
              "Install conduit, sockets and distribution boards on commercial sites",
              "Test circuits with a multimeter and insulation tester before handover",
              "Assisted on a 40 kW rooftop solar installation"]),
        E("experience", "Industrial Attachment Trainee", organization="Pwani Electric Supply Co.", location="Mombasa, Kenya",
          start="2021-05", end="2021-08", bullets=["Read single-line diagrams and helped fault-find on street lighting"]),
        E("education", "Coast Technical Institute", location="Mombasa, Kenya", degree="Diploma",
          field_of_study="Electrical and Electronic Engineering", start="2019", end="2021",
          coursework=["Circuit Theory", "Electrical Installation", "Machines", "Power Systems"]),
        E("certifications", "NITA Grade III Electrical Installation", issuer="National Industrial Training Authority"),
        E("certifications", "First Aid Certificate", issuer="Kenya Red Cross Society"),
    ],
    "skills": ["Conduit wiring", "Circuit testing", "Blueprint reading", "Solar PV installation", "Safety compliance"],
})

# 15: store manager, Netherlands, Word with tab stops, long career
PEOPLE.append({
    "slug": "15_nl_store_manager_tabs", "layout": "docx_tabstops", "kind": "docx", "fmt": "year", "dash": " – ",
    "person": person("Sanne de Vries", "sanne.devries@example.com", "+31 6 555 01234", "Utrecht, Netherlands",
                     "linkedin.com/in/sannedevries-retail"),
    "entries": [
        E("experience", "Store Manager", organization="Bloemhof Home & Living", location="Utrecht",
          start="2021", end="present", bullets=[
              "Lead a team of 34 and a store with annual sales of EUR 6.2 million",
              "Raised customer satisfaction from 7.9 to 8.7 in two years",
              "Cut stock losses by 18% with weekly cycle counts",
              "Coach three assistant managers"]),
        E("experience", "Assistant Store Manager", organization="Bloemhof Home & Living", location="Amersfoort",
          start="2018", end="2021", bullets=["Built the staff rota for 22 people", "Ran the 2019 store refit with no closing days"]),
        E("experience", "Department Manager", organization="Van Dijk Warenhuis", location="Rotterdam",
          start="2015", end="2018", bullets=["Managed the kitchenware department and a team of 8", "Won regional sales contest in 2017"]),
        E("experience", "Team Leader", organization="Van Dijk Warenhuis", location="Rotterdam", start="2012", end="2015"),
        E("experience", "Sales Associate", organization="Albers Supermarkten", location="Delft", start="2009", end="2012"),
        E("experience", "Cashier", organization="Albers Supermarkten", location="Delft", start="2007", end="2009"),
        E("experience", "Stock Assistant", organization="Kruidenier Smit", location="Delft", start="2005", end="2007"),
        E("education", "Hogeschool Rotterdam", location="Rotterdam, Netherlands", degree="Bachelor of Business Administration",
          field_of_study="Retail Management", start="2008", end="2012"),
    ],
    "skills": ["Team leadership", "Inventory management", "Scheduling", "Visual merchandising", "Customer service", "P&L management"],
})

# 16: UX researcher, UAE, Title Case headings with colon, career changer
PEOPLE.append({
    "slug": "16_uae_ux_colon", "layout": "titlecase_colon", "kind": "html", "fmt": "long", "dash": " – ",
    "person": person("Layla Haddad", "layla.haddad@example.com", "+971 55 555 0173", "Dubai, UAE",
                     "linkedin.com/in/laylahaddad-ux", None, "laylahaddad.example.com"),
    "summary": "Former English teacher turned UX researcher. I run interviews and diary studies and write findings people act on.",
    "entries": [
        E("experience", "UX Researcher", organization="Najm Fintech FZ-LLC", location="Dubai, UAE",
          start="2022-03", end="present", bullets=[
              "Run 3 to 5 generative studies a quarter for the payments app",
              "Built a research repository used by 25 designers and PMs",
              "Cut usability test turnaround from 3 weeks to 6 days"]),
        E("experience", "UX Research Associate", organization="Desert Rose Studio", location="Abu Dhabi, UAE",
          start="2021-09", end="2022-02", bullets=["Recruited and moderated 20 sessions in Arabic and English"]),
        E("experience", "Secondary School Teacher", organization="Al Noor International School", location="Sharjah, UAE",
          start="2014-08", end="2021-06", bullets=["Taught English literature to grades 9 to 12", "Led the school's student feedback council"]),
        E("education", "American University of Sharjah", location="Sharjah, UAE", degree="Bachelor of Arts",
          field_of_study="English Literature", start="2010-09", end="2014-06"),
        E("projects", "Metro Wayfinding Diary Study", start="2022-03", end="2022-05", tools=["Dovetail", "Miro", "Figma"],
          bullets=["Followed 14 commuters for two weeks and mapped 9 pain points"]),
        E("certifications", "Google UX Design Professional Certificate", issuer="Coursera"),
    ],
    "skills": ["User interviews", "Diary studies", "Usability testing", "Survey design", "Affinity mapping", "Dovetail", "Figma"],
})

# 17: financial analyst CFA, Spain, education first, location on title line
PEOPLE.append({
    "slug": "17_spain_finance_edufirst", "layout": "edu_first_loc_on_title", "kind": "html", "fmt": "mon", "dash": " – ",
    "person": person("Javier Morales Ferrer", "javier.morales@example.com", "+34 655 555 014", "Madrid, Spain",
                     "linkedin.com/in/javiermoralesferrer"),
    "entries": [
        E("education", "Universidad Mediterránea de Economía", location="Valencia, Spain", degree="Master",
          field_of_study="Quantitative Finance", start="2016-09", end="2017-06"),
        E("education", "Universidad Mediterránea de Economía", location="Valencia, Spain", degree="B.A.",
          field_of_study="Business Administration", gpa="8.4", start="2012-09", end="2016-06"),
        E("experience", "Senior Financial Analyst", organization="Iberia Capital Partners", location="Madrid, Spain",
          start="2022-01", end="present", bullets=[
              "Value mid-cap European industrials with DCF and comparable models",
              "Cover 14 stocks and present to the investment committee each month",
              "Automated the quarterly earnings model update in Python"]),
        E("experience", "Financial Analyst", organization="Banco Meridiano", location="Madrid, Spain",
          start="2018-09", end="2021-12", bullets=[
              "Prepared credit reviews for 60 corporate clients",
              "Reduced reporting close from 9 days to 5"]),
        E("experience", "Audit Associate", organization="Lorente & Asociados Auditores", location="Barcelona, Spain",
          start="2017-09", end="2018-08", bullets=["Audited accounts for SMEs in retail and manufacturing"]),
        E("certifications", "Chartered Financial Analyst (CFA) Charter", issuer="CFA Institute"),
        E("awards", "Top Graduate of the Class of 2016", organization="Universidad Mediterránea de Economía", date="2016-06"),
    ],
    "skills": ["Financial modelling", "Valuation", "Bloomberg", "Excel", "Python", "Credit analysis"],
})

# 18: social worker, Scotland, Word with headings in a table
PEOPLE.append({
    "slug": "18_scotland_social_worker_table", "layout": "docx_heading_table", "kind": "docx", "fmt": "sept", "dash": " – ",
    "person": person("Fiona MacLeod", "fiona.macleod@example.com", "+44 7700 900123", "Glasgow, Scotland"),
    "entries": [
        E("experience", "Social Worker, Children and Families", organization="Glasgow City Health and Social Care Partnership",
          location="Glasgow, Scotland", start="2019-08", end="present", bullets=[
              "Carry a caseload of 18 children and write court reports",
              "Lead child protection case conferences with schools, police and health visitors",
              "Mentor two newly qualified social workers"]),
        E("experience", "Support Worker", organization="Cairn Housing Association", location="Paisley, Scotland",
          start="2016-06", end="2019-07", bullets=["Supported 11 young people moving into their first tenancy"]),
        E("leadership", "Volunteer Coordinator", organization="Strathclyde Students' Union Volunteering Society",
          location="Glasgow, Scotland", start="2017-09", end="2018-06", bullets=["Placed 60 student volunteers with local charities"]),
        E("education", "University of Strathclyde", location="Glasgow, Scotland", degree="BA (Hons)",
          field_of_study="Social Work", start="2015-09", end="2019-06"),
        E("certifications", "Registered Social Worker", issuer="Scottish Social Services Council"),
    ],
    "skills": ["Risk assessment", "Child protection", "Case recording", "Motivational interviewing", "Multi-agency working"],
})

# 19: veteran to civilian operations, Pakistan, heading bars, an entry with no bullets
PEOPLE.append({
    "slug": "19_pakistan_veteran_ops_bars", "layout": "heading_bars", "kind": "html", "fmt": "year", "dash": " - ",
    "person": person("Usman Tariq", "usman.tariq@example.com", "+92 300 555 0142", "Lahore, Pakistan",
                     "linkedin.com/in/usmantariq-logistics"),
    "summary": "Army logistics officer moving into civilian operations. Seven years running supply convoys and depots for 600 people.",
    "entries": [
        E("experience", "Operations Coordinator", organization="Indus Freight Services (Pvt) Ltd", location="Lahore, Pakistan",
          start="2022", end="present", bullets=[
              "Plan daily dispatch for 85 trucks across Punjab",
              "Cut late deliveries from 14% to 6% with a route review",
              "Train 20 drivers on safety and load checks"]),
        E("experience", "Logistics Officer (Captain)", organization="Army Service Corps, Pakistan Army", location="Rawalpindi, Pakistan",
          start="2017", end="2021", bullets=[
              "Managed a depot holding 4,000 stock lines with zero audit findings",
              "Led a 40-vehicle supply convoy during flood relief",
              "Supervised 120 staff"]),
        E("experience", "Platoon Commander (Lieutenant)", organization="Army Service Corps, Pakistan Army", location="Quetta, Pakistan",
          start="2013", end="2017"),
        E("education", "Margalla University of Engineering", location="Islamabad, Pakistan", degree="B.E.",
          field_of_study="Mechanical Engineering", start="2009", end="2013"),
        E("certifications", "Project Management Professional (PMP)", issuer="Project Management Institute"),
        E("certifications", "Certified in Planning and Inventory Management (CPIM)", issuer="ASCM"),
        E("awards", "Commander's Commendation", organization="Army Service Corps", date="2019"),
    ],
    "skills": ["Supply chain", "Fleet management", "Inventory control", "Team leadership", "Route planning", "Excel"],
})

# 20: academic, Israel, publications
PEOPLE.append({
    "slug": "20_israel_academic_pubs", "layout": "academic_cv", "kind": "html", "fmt": "lower", "dash": " – ",
    "person": person("Dr. Noa Ben-David", "noa.bendavid@example.com", "+972 50 555 0166", "Haifa, Israel",
                     None, None, "noabendavid.example.org"),
    "headings": {"experience": "Academic Appointments", "custom": "Selected Publications",
                 "awards": "Grants and Awards", "education": "Education"},
    "entries": [
        E("experience", "Senior Lecturer", organization="Carmel Institute of Technology", location="Haifa, Israel",
          start="2021", end="present", bullets=[
              "Lead a group of 6 doctoral students on water reuse and photocatalysis",
              "Teach Environmental Chemistry and Process Design"]),
        E("experience", "Visiting Scholar", organization="Lakeshore University", location="Ann Arbor, MI",
          start="2019", end="2019", season="Fall"),
        E("experience", "Postdoctoral Fellow", organization="Carmel Institute of Technology", location="Haifa, Israel",
          start="2016", end="2019", bullets=["Designed a pilot greywater reactor now used on two kibbutzim"]),
        E("education", "Negev Valley University", location="Be'er Sheva, Israel", degree="Ph.D.",
          field_of_study="Environmental Engineering", start="2012", end="2016"),
        E("education", "Negev Valley University", location="Be'er Sheva, Israel", degree="M.Sc.",
          field_of_study="Environmental Engineering", start="2010", end="2012"),
        E("education", "Galilee College of Science", location="Safed, Israel", degree="B.Sc.",
          field_of_study="Chemical Engineering", start="2007", end="2010"),
        E("awards", "Early Career Research Grant", organization="Israel Water Research Fund", date="2022"),
        E("projects", "Ben-David, N., Katz, R. (2021). Photocatalytic removal of pharmaceutical residues from greywater. Water Research Letters, 12(3), 214-229.", end="2021"),
        E("projects", "Ben-David, N. (2019). Scaling a membrane reactor for small communities. Journal of Environmental Process Design, 7(1), 33-48.", end="2019"),
        E("projects", "Katz, R., Ben-David, N., Aziz, M. (2017). Sunlight-driven oxidation of antibiotics in treated wastewater. Chemosphere Reports, 4, 101-112.", end="2017"),
    ],
    "skills": ["Water treatment", "Photocatalysis", "Grant writing", "Python", "MATLAB", "Teaching"],
})


# --- HTML pages ----------------------------------------------------------------


def contact_list(p: dict) -> list[str]:
    q = p["person"]
    return [x for x in (q["location"], q["email"], q["phone"], q["linkedin"], q["github"], q["portfolio"]) if x]


def row(left: str, right: str = "", cls: str = "") -> str:
    return f'<div class="row {cls}"><span class="l">{left}</span><span class="r">{right}</span></div>'


def page_sidebar(p: dict) -> tuple[str, str]:
    css = """
    @page{size:Letter;margin:0} body{margin:0;font-family:'Open Sans','DejaVu Sans',sans-serif;font-size:9.6pt;color:#222}
    .wrap{display:flex;min-height:11in} .side{width:2.55in;background:#1f4e5f;color:#fff;padding:.5in .25in}
    .main{flex:1;padding:.5in .4in} h1{font-size:19pt;line-height:1.1;margin:0 0 14px}
    .side h2{font-size:9.5pt;letter-spacing:2px;text-transform:uppercase;color:#9fd8e6;margin:18px 0 6px;border-bottom:1px solid #4f8294;padding-bottom:3px}
    .main h2{font-size:12pt;color:#1f4e5f;margin:16px 0 6px} .side p{margin:2px 0;overflow-wrap:anywhere}
    .job{margin-bottom:10px} .job .t{font-weight:700;font-size:10.5pt} .job .m{color:#555} ul{margin:3px 0 0 16px;padding:0} li{margin:2px 0}
    """
    q = p["person"]
    side = f"<h1>{h(q['name'])}</h1><h2>Contact</h2>" + "".join(f"<p>{h(c)}</p>" for c in contact_list(p))
    side += "<h2>Skills</h2>" + "".join(f"<p>{h(s)}</p>" for s in p["skills"])
    side += "<h2>Education</h2>"
    for e in of(p, "education"):
        side += (f"<p><b>{h(e['title'])}</b></p><p>{h(degree_text(e, 'comma'))}</p><p>{h(e['location'])}</p>"
                 f"<p>{h(span(e, p['fmt'], p['dash']))}</p><p>GPA: {h(e['gpa'])}/4.0</p>")
    main = f"<h2>Profile</h2><p>{h(p['summary'])}</p><h2>Experience</h2>"
    for e in of(p, "experience"):
        main += (f"<div class='job'><div class='t'>{h(e['title'])}</div>"
                 f"<div class='m'>{h(e['organization'])}, {h(e['location'])}</div>"
                 f"<div class='m'>{h(span(e, p['fmt'], p['dash']))}</div>{bullets_html(e)}</div>")
    main += "<h2>Certifications</h2>" + "".join(
        f"<p>{h(e['title'])} - {h(e['issuer'])}</p>" for e in of(p, "certifications"))
    return css, f"<div class='wrap'><div class='side'>{side}</div><div class='main'>{main}</div></div>"


def page_latex(p: dict) -> tuple[str, str]:
    css = """
    @page{size:Letter;margin:0} body{margin:.5in .6in;font-family:'Latin Modern Roman','CMU Serif','Times New Roman',serif;font-size:10pt;color:#000}
    h1{font-variant:small-caps;text-align:center;font-size:24pt;font-weight:400;margin:0}
    .c{text-align:center;margin:2px 0 4px} h2{font-variant:small-caps;font-size:12.5pt;font-weight:400;margin:10px 0 4px;border-bottom:.6pt solid #000;letter-spacing:.5px}
    .row{display:flex;justify-content:space-between} ul{margin:2px 0 4px 16px;padding:0} li{margin:1px 0} .e{margin-bottom:5px}
    """
    q = p["person"]
    body = f"<h1>{h(q['name'])}</h1><div class='c'>{' &nbsp;|&nbsp; '.join(h(c) for c in contact_list(p))}</div>"
    body += "<h2>Education</h2>"
    for e in of(p, "education"):
        body += (f"<div class='e'>{row('<b>' + h(e['title']) + '</b>', h(span(e, p['fmt'], ' - ')))}"
                 f"{row('<i>' + h(degree_text(e, 'comma')) + '</i>', '<i>' + h(e['location']) + '</i>')}"
                 f"<div>Relevant coursework: {h(', '.join(e['coursework']))}</div></div>")
    body += "<h2>Experience</h2>"
    for e in of(p, "experience"):
        body += (f"<div class='e'>{row('<b>' + h(e['organization']) + '</b>', h(span(e, p['fmt'], ' - ')))}"
                 f"{row('<i>' + h(e['title']) + '</i>', '<i>' + h(e['location']) + '</i>')}{bullets_html(e)}</div>")
    body += "<h2>Projects</h2>"
    for e in of(p, "projects"):
        body += (f"<div class='e'>{row('<b>' + h(e['title']) + '</b> | <i>' + h(', '.join(e['tools'])) + '</i>', h(span(e, p['fmt'], ' - ')))}"
                 f"{bullets_html(e)}</div>")
    body += "<h2>Certifications</h2>" + "".join(f"<div>{h(e['title'])}, {h(e['issuer'])}</div>" for e in of(p, "certifications"))
    body += f"<h2>Technical Skills</h2><div>{h(', '.join(p['skills']))}</div>"
    return css, body


def page_functional(p: dict) -> tuple[str, str]:
    css = """
    @page{size:A4;margin:0} body{margin:.6in .7in;font-family:'Lato','DejaVu Sans',Arial,sans-serif;font-size:10pt;color:#222}
    h1{font-size:22pt;margin:0;color:#7a2e4f} h2{font-size:10.5pt;letter-spacing:3px;text-transform:uppercase;color:#7a2e4f;
    border-left:5px solid #7a2e4f;padding-left:8px;margin:18px 0 6px} p{margin:3px 0} .k{margin:5px 0}
    .hist{margin:3px 0} .tags span{display:inline-block;background:#f1e4ea;padding:2px 8px;margin:2px 3px 2px 0;border-radius:3px}
    """
    q = p["person"]
    body = f"<h1>{h(q['name'])}</h1><p>{' · '.join(h(c) for c in contact_list(p))}</p>"
    body += f"<h2>Professional profile</h2><p>{h(p['summary'])}</p><h2>Core competencies</h2>"
    for label, text in p["competencies"]:
        body += f"<div class='k'><b>{h(label)}.</b> {h(text)}</div>"
    body += "<h2>Key skills</h2><div class='tags'>" + "".join(f"<span>{h(s)}</span>" for s in p["skills"]) + "</div>"
    body += "<h2>Work history</h2>"
    for e in of(p, "experience"):
        body += (f"<p class='hist'><b>{h(e['title'])}</b>, {h(e['organization'])}, {h(e['location'])}"
                 f" &nbsp;({h(span(e, p['fmt'], p['dash']))})</p>")
    body += "<h2>Education and training</h2>"
    for e in of(p, "education"):
        body += (f"<p><b>{h(e['title'])}</b>, {h(e['location'])}<br>{h(degree_text(e, 'comma'))}, {h(span(e, 'year'))}</p>")
    body += "".join(f"<p>{h(e['title'])}, {h(e['issuer'])}</p>" for e in of(p, "certifications"))
    return css, body


def page_centered_caps(p: dict) -> tuple[str, str]:
    css = """
    @page{size:A4;margin:0} body{margin:.55in .7in;font-family:Arial,'Liberation Sans',sans-serif;font-size:10pt;color:#111}
    h1{text-align:center;font-size:24pt;margin:0 0 4px;letter-spacing:1px} .c{text-align:center;margin:1px 0}
    h2{font-size:11pt;text-transform:uppercase;letter-spacing:1px;border-bottom:2px solid #111;margin:16px 0 6px;padding-bottom:2px}
    .row{display:flex;justify-content:space-between} ul{margin:3px 0 6px 18px;padding:0} p{margin:2px 0}
    """
    q = p["person"]
    body = (f"<h1>{h(q['name'])}</h1><div class='c'>{h(q['location'])} &bull; {h(q['phone'])}</div>"
            f"<div class='c'>{h(q['email'])}</div>")
    body += "<h2>Work Experience</h2>"
    for e in of(p, "experience"):
        body += (row(f"<b>{h(e['title'])}</b>, {h(e['organization'])}", h(span(e, p['fmt'], p['dash'])))
                 + f"<p><i>{h(e['location'])}</i></p>{bullets_html(e)}")
    body += "<h2>Education</h2>"
    for e in of(p, "education"):
        body += (row(f"<b>{h(e['title'])}</b>, {h(e['location'])}", h(span(e, 'year', ' - ')))
                 + f"<p>{h(degree_text(e, 'comma'))}</p><p>Units: {h(', '.join(e['coursework']))}</p>")
    body += "<h2>Licences and Certificates</h2>" + "".join(
        f"<p>{h(e['title'])} ({h(e['issuer'])})</p>" for e in of(p, "certifications"))
    body += f"<h2>Skills</h2><p>{h(' | '.join(p['skills']))}</p>"
    return css, body


def page_colon(p: dict) -> tuple[str, str]:
    css = """
    @page{size:A4;margin:0} body{margin:.55in .65in;font-family:'Source Sans Pro','Helvetica Neue',Helvetica,Arial,sans-serif;font-size:10.3pt;color:#1b1b1b}
    .head{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #c0392b;padding-bottom:8px}
    h1{font-size:25pt;margin:0;color:#c0392b} .head .r{text-align:right;font-size:9.5pt} .head .r div{margin:1px 0}
    h2{font-size:12.5pt;margin:15px 0 5px;color:#333} .t{font-weight:700} p{margin:2px 0} ul{margin:3px 0 7px 18px;padding:0}
    """
    q = p["person"]
    body = (f"<div class='head'><h1>{h(q['name'])}</h1><div class='r'>"
            + "".join(f"<div>{h(c)}</div>" for c in contact_list(p)) + "</div></div>")
    body += f"<h2>Summary:</h2><p>{h(p['summary'])}</p><h2>Experience:</h2>"
    for e in of(p, "experience"):
        body += (f"<p><span class='t'>{h(e['title'])}</span></p>"
                 f"<p><i>{h(e['organization'])}, {h(e['location'])}</i> ({h(span(e, p['fmt'], p['dash']))})</p>{bullets_html(e)}")
    body += "<h2>Projects:</h2>"
    for e in of(p, "projects"):
        body += f"<p><span class='t'>{h(e['title'])}</span> ({h(span(e, p['fmt'], p['dash']))})</p><p>Tools: {h(', '.join(e['tools']))}</p>{bullets_html(e)}"
    body += "<h2>Education:</h2>"
    for e in of(p, "education"):
        body += (f"<p><span class='t'>{h(e['title'])}</span>, {h(e['location'])}</p>"
                 f"<p>{h(degree_text(e, 'comma'))} ({h(span(e, p['fmt'], p['dash']))})</p>")
    body += "<h2>Certifications:</h2>" + "".join(f"<p>{h(e['title'])}, {h(e['issuer'])}</p>" for e in of(p, "certifications"))
    body += f"<h2>Skills:</h2><p>{h(', '.join(p['skills']))}</p>"
    return css, body


def page_edu_first(p: dict) -> tuple[str, str]:
    css = """
    @page{size:A4;margin:0} body{margin:.6in .75in;font-family:Georgia,'DejaVu Serif',serif;font-size:10pt;color:#1a1a1a}
    h1{font-size:22pt;margin:0;font-weight:400;letter-spacing:.5px} .c{border-top:1px solid #777;border-bottom:1px solid #777;margin:6px 0 4px;padding:3px 0;font-size:9.3pt}
    h2{font-size:10.5pt;font-weight:700;color:#0b3c5d;margin:14px 0 5px} .row{display:flex;justify-content:space-between} ul{margin:2px 0 7px 18px;padding:0} p{margin:2px 0}
    """
    q = p["person"]
    body = f"<h1>{h(q['name'])}</h1><div class='c'>{' &nbsp;/&nbsp; '.join(h(c) for c in contact_list(p))}</div><h2>Education</h2>"
    for e in of(p, "education"):
        body += (row(f"<b>{h(e['title'])}</b>", h(e['location'])) +
                 row(f"<i>{h(degree_text(e, 'space'))}{' (GPA ' + h(e['gpa']) + '/10)' if e.get('gpa') else ''}</i>", h(span(e, p['fmt'], p['dash']))))
    body += "<h2>Professional Experience</h2>"
    for e in of(p, "experience"):
        body += (row(f"<b>{h(e['title'])}</b>", h(e['location'])) +
                 row(f"<i>{h(e['organization'])}</i>", h(span(e, p['fmt'], p['dash']))) + bullets_html(e))
    body += "<h2>Certifications</h2>" + "".join(f"<p>{h(e['title'])}, {h(e['issuer'])}</p>" for e in of(p, "certifications"))
    body += "<h2>Awards</h2>" + "".join(
        f"<p>{h(e['title'])}, {h(e['organization'])}, {h(when(e['date'], 'long'))}</p>" for e in of(p, "awards"))
    body += f"<h2>Skills</h2><p>{h(', '.join(p['skills']))}</p>"
    return css, body


def page_bars(p: dict) -> tuple[str, str]:
    css = """
    @page{size:A4;margin:0} body{margin:.5in .6in;font-family:Verdana,'DejaVu Sans',sans-serif;font-size:9.4pt;color:#222}
    h1{font-size:22pt;margin:0;color:#2d5016} .c{margin:3px 0 6px;color:#444}
    h2{background:#2d5016;color:#fff;font-size:10pt;padding:3px 8px;margin:14px 0 6px;letter-spacing:1px}
    .row{display:flex;justify-content:space-between} ul{margin:3px 0 6px 18px;padding:0} p{margin:2px 0} .e{margin-bottom:7px}
    """
    q = p["person"]
    body = f"<h1>{h(q['name'])}</h1><div class='c'>{' | '.join(h(c) for c in contact_list(p))}</div>"
    body += f"<h2>OBJECTIVE</h2><p>{h(p['summary'])}</p><h2>EXPERIENCE</h2>"
    for e in of(p, "experience"):
        body += (f"<div class='e'>{row('<b>' + h(e['title']) + '</b>', h(span(e, p['fmt'], p['dash'])))}"
                 f"<div>{h(e['organization'])}, {h(e['location'])}</div>{bullets_html(e)}</div>")
    body += "<h2>EDUCATION</h2>"
    for e in of(p, "education"):
        body += row(f"<b>{h(e['title'])}</b>, {h(e['location'])}", h(span(e, p['fmt'], p['dash']))) + f"<div>{h(degree_text(e, 'comma'))}</div>"
    body += "<h2>CERTIFICATIONS AND AWARDS</h2>" + "".join(f"<p>{h(e['title'])}, {h(e['issuer'])}</p>" for e in of(p, "certifications"))
    body += "".join(f"<p>{h(e['title'])}, {h(e['organization'])}, {h(e['date'])}</p>" for e in of(p, "awards"))
    body += f"<h2>SKILLS</h2><p>{h(' • '.join(p['skills']))}</p>"
    return css, body


def page_academic(p: dict) -> tuple[str, str]:
    css = """
    @page{size:A4;margin:0} body{margin:.65in .8in;font-family:'Times New Roman','Liberation Serif',serif;font-size:11pt;color:#000}
    h1{font-size:20pt;margin:0;text-align:center;font-weight:700} .c{text-align:center;margin:3px 0 8px;font-size:10pt}
    h2{font-size:12.5pt;margin:14px 0 4px;border-bottom:.8pt solid #000} .row{display:flex;justify-content:space-between}
    ul{margin:2px 0 6px 20px;padding:0} p{margin:2px 0} .pub{margin:5px 0 5px 22px;text-indent:-22px}
    """
    q = p["person"]
    hd = p["headings"]
    body = f"<h1>{h(q['name'])}</h1><div class='c'>{h(q['location'])}; {h(q['email'])}; {h(q['phone'])}; {h(q['portfolio'])}</div>"
    body += f"<h2>{hd['education']}</h2>"
    for e in of(p, "education"):
        body += row(f"<b>{h(degree_text(e, 'comma'))}</b>, {h(e['title'])}, {h(e['location'])}", h(span(e, 'year')))
    body += f"<h2>{hd['experience']}</h2>"
    for e in of(p, "experience"):
        dates = span(e, p["fmt"], p["dash"]) if len(e["start"]) > 4 else span(e, "year", p["dash"])
        if e.get("season"):  # a season is keyed as its year: no month is written
            dates = f"{e['season']} {e['start']}"
        body += (row(f"<b>{h(e['title'])}</b>", h(dates)) + f"<div><i>{h(e['organization'])}, {h(e['location'])}</i></div>" + bullets_html(e))
    body += f"<h2>{hd['awards']}</h2>" + "".join(
        f"<div class='row'><span>{h(e['title'])}, {h(e['organization'])}</span><span>{h(e['date'])}</span></div>" for e in of(p, "awards"))
    body += f"<h2>{hd['custom']}</h2>" + "".join(f"<div class='pub'>{h(e['title'])}</div>" for e in of(p, "projects"))
    body += f"<h2>Skills</h2><p>{h(', '.join(p['skills']))}</p>"
    return css, body


PAGES = {
    "sidebar_colour": page_sidebar, "latex_smallcaps": page_latex, "functional": page_functional,
    "centered_caps_rules": page_centered_caps, "titlecase_colon": page_colon,
    "edu_first_loc_on_title": page_edu_first, "heading_bars": page_bars, "academic_cv": page_academic,
}


def write_pdf(p: dict, path: Path, chrome: str) -> None:
    css, body = PAGES[p["layout"]](p)
    doc = f"<!doctype html><html><head><meta charset='utf-8'><style>{css}</style></head><body>{body}</body></html>"
    with tempfile.TemporaryDirectory() as tmp:
        page = Path(tmp) / "resume.html"
        page.write_text(doc, encoding="utf-8")
        run = subprocess.run([chrome, "--headless", "--no-sandbox", "--disable-gpu", "--no-pdf-header-footer",
                              f"--print-to-pdf={path}", page.as_uri()], capture_output=True, text=True, check=False)
        if run.returncode or not path.exists():
            raise SystemExit(f"{path.name}: Chrome failed\n{run.stderr[-2000:]}")


# --- Word ------------------------------------------------------------------------


def tab_line(doc_or_cell, left: str, right: str, bold: bool = False, italic: bool = False, width: float = 6.5):
    para = doc_or_cell.add_paragraph()
    para.paragraph_format.tab_stops.add_tab_stop(Inches(width), WD_TAB_ALIGNMENT.RIGHT)
    para.paragraph_format.space_after = Pt(0)
    run = para.add_run(left)
    run.bold, run.italic = bold, italic
    r2 = para.add_run(f"\t{right}")
    r2.italic = italic
    return para


def bullet(container, text: str) -> None:
    para = container.add_paragraph(text, style="List Bullet")
    para.paragraph_format.space_after = Pt(0)


def rule(para) -> None:
    ppr = para._p.get_or_add_pPr()
    border = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    for k, v in (("w:val", "single"), ("w:sz", "6"), ("w:space", "1"), ("w:color", "7F7F7F")):
        bottom.set(qn(k), v)
    border.append(bottom)
    ppr.append(border)


def write_docx_tabs(p: dict, path: Path) -> None:
    doc = Document()
    sec = doc.sections[0]
    sec.left_margin = sec.right_margin = Inches(1)
    sec.top_margin = sec.bottom_margin = Inches(0.8)
    doc.styles["Normal"].font.name = "Calibri"
    doc.styles["Normal"].font.size = Pt(10.5)
    q = p["person"]
    r = doc.add_paragraph().add_run(q["name"])
    r.bold, r.font.size = True, Pt(22)
    r.font.color.rgb = RGBColor(0x2E, 0x4A, 0x62)
    doc.add_paragraph(" | ".join(contact_list(p)))

    def heading(text):
        para = doc.add_paragraph()
        para.paragraph_format.space_before = Pt(10)
        run = para.add_run(text)
        run.bold, run.font.size = True, Pt(12.5)
        run.font.color.rgb = RGBColor(0x2E, 0x4A, 0x62)
        rule(para)

    heading("Work Experience")
    for e in of(p, "experience"):
        dates = "since 2021" if e["end"] == "present" else span(e, "year")
        if e.get("bullets"):
            tab_line(doc, e["title"], dates, bold=True)
            doc.add_paragraph(f"{e['organization']}, {e['location']}").runs[0].italic = True
            for b in e["bullets"]:
                bullet(doc, b)
        else:
            tab_line(doc, f"{e['title']}, {e['organization']}, {e['location']}", dates)
    heading("Education")
    for e in of(p, "education"):
        tab_line(doc, e["title"], span(e, "year"), bold=True)
        doc.add_paragraph(f"{degree_text(e, 'comma')}, {e['location']}")
    heading("Skills")
    doc.add_paragraph(", ".join(p["skills"]))
    doc.save(path)


def no_borders_table(doc, rows: int, cols: int):
    table = doc.add_table(rows=rows, cols=cols)
    table.alignment = WD_TABLE_ALIGNMENT.LEFT
    table.autofit = False
    return table


def write_docx_table(p: dict, path: Path) -> None:
    doc = Document()
    sec = doc.sections[0]
    sec.left_margin = sec.right_margin = Inches(0.9)
    doc.styles["Normal"].font.name = "Cambria"
    doc.styles["Normal"].font.size = Pt(10.5)
    q = p["person"]
    r = doc.add_paragraph().add_run(q["name"].upper())
    r.bold, r.font.size = True, Pt(20)
    doc.add_paragraph(" • ".join(contact_list(p)))
    blocks: list[tuple[str, list[dict] | list[str]]] = [
        ("Experience", of(p, "experience")), ("Leadership", of(p, "leadership")),
        ("Education", of(p, "education")), ("Registration", of(p, "certifications")), ("Skills", p["skills"])]
    table = no_borders_table(doc, len(blocks), 2)
    for (name, items), row_ in zip(blocks, table.rows, strict=True):
        left, right = row_.cells
        left.width, right.width = Inches(1.4), Inches(5.3)
        run = left.paragraphs[0].add_run(name)
        run.bold, run.font.size = True, Pt(12)
        run.font.color.rgb = RGBColor(0x7B, 0x2D, 0x26)
        first = True
        for it in items:
            if isinstance(it, str):
                right.paragraphs[0].text = ", ".join(items)  # type: ignore[arg-type]
                break
            para = right.paragraphs[0] if first else right.add_paragraph()
            first = False
            para.paragraph_format.space_before = Pt(6)
            if it["section"] in ("experience", "leadership"):
                para.add_run(it["title"]).bold = True
                right.add_paragraph(f"{it['organization']}, {it['location']}")
                right.add_paragraph(span(it, p["fmt"], p["dash"])).runs[0].italic = True
                for b in it.get("bullets", []):
                    bullet(right, b)
            elif it["section"] == "education":
                para.add_run(it["title"]).bold = True
                right.add_paragraph(f"{degree_text(it, 'space')}, {it['location']}")
                right.add_paragraph(span(it, p["fmt"], p["dash"])).runs[0].italic = True
            else:
                para.add_run(f"{it['title']}, {it['issuer']}")
    doc.save(path)


# --- keys ------------------------------------------------------------------------


def key_of(p: dict, file: str) -> dict:
    q = p["person"]
    links = [v for v in (q["linkedin"], q["github"], q["portfolio"]) if v]
    return {"file": file, "layout": p["layout"], "person": {**q, "links": links},
            "entries": [{k: v for k, v in e.items() if k != "season"} for e in p["entries"]], "skills": p["skills"]}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[1])
    ap.add_argument("--chrome", help="Chrome or Chromium to print the HTML layouts with")
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    chrome = None
    for p in PEOPLE:
        if p["kind"] == "docx":
            file = f"{p['slug']}.docx"
            (write_docx_tabs if p["layout"] == "docx_tabstops" else write_docx_table)(p, OUT / file)
        else:
            chrome = chrome or find_chrome(args.chrome)
            file = f"{p['slug']}.pdf"
            write_pdf(p, OUT / file, chrome)
        (OUT / f"{p['slug']}.json").write_text(
            json.dumps(key_of(p, file), indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"wrote {file}")


if __name__ == "__main__":
    main()
