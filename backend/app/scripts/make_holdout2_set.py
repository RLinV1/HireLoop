"""
Make the second held-out resume set: `data/reading_set_holdout2/`, twelve
made-up people with answer keys, written without looking at the parser or the
other sets. By hand, never in CI.

    uv run python -m app.scripts.make_holdout2_set [--chrome PATH]

Nine PDFs (printed by headless Chrome) and three Word files (python-docx),
each in its own layout, heading style and date habit. A key holds what a
careful person would type into a profile: dates are "YYYY-MM", or "YYYY" when
only a year is written, a season is keyed as its year, and a Summary or
Profile paragraph is a "custom" entry titled with the heading as printed.
Emails use example.com; phones are 555-style or Ofcom drama numbers.
"""

import argparse
import html
import json
import shutil
import subprocess
import tempfile
from pathlib import Path

from docx import Document
from docx.enum.text import WD_TAB_ALIGNMENT
from docx.shared import Inches, Pt

OUT = Path(__file__).resolve().parents[2] / "data" / "reading_set_holdout2"
RENDER_ONLY = ("disp", "degline", "gpa_text")
H = html.escape

MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
UK = ["Jan", "Feb", "March", "April", "May", "June", "July", "Aug", "Sept", "Oct", "Nov", "Dec"]
MONP = ["Jan.", "Feb.", "Mar.", "Apr.", "May", "Jun.", "Jul.", "Aug.", "Sept.", "Oct.", "Nov.", "Dec."]


def one(v: str, p: dict) -> str:
    if v == "present":
        return p.get("now", "Present")
    if "-" not in v:
        return v
    y, m = v.split("-")
    i, s = int(m) - 1, p["ds"]
    return {
        "mon": f"{MON[i]} {y}",
        "num": f"{m}/{y}",
        "year": y,
        "long": f"{LONG[i]} {y}",
        "uk": f"{UK[i]} {y}",
        "dot": f"{m}.{y}",
        "iso": v,
        "monp": f"{MONP[i]} {y}",
    }[s]


def when(e: dict, p: dict) -> str:
    if e.get("disp"):
        return e["disp"]
    s, t = e.get("start"), e.get("end")
    a, b = one(s, p) if s else "", one(t, p) if t else ""
    return f"{a}{p.get('join', ' – ')}{b}" if a and b else a or b


def person(name, email, phone, location, linkedin=None, github=None, portfolio=None):
    links = [x for x in (linkedin, github, portfolio) if x]
    return {"name": name, "email": email, "phone": phone, "location": location, "linkedin": linkedin,
                "github": github, "portfolio": portfolio, "links": links}


def exp(title, org, loc, start, end, bullets, section="experience"):
    return {"section": section, "title": title, "organization": org, "location": loc, "start": start, "end": end, "bullets": bullets}


def edu(school, loc, degree, field, start, end, **kw):
    return dict(section="education", title=school, location=loc, degree=degree, field_of_study=field,
                start=start, end=end, **kw)


def cert(title, issuer):
    return {"section": "certifications", "title": title, "issuer": issuer}


def award(title, org, date):
    return {"section": "awards", "title": title, "organization": org, "date": date}


def summ(heading, text):
    return {"section": "custom", "title": heading, "bullets": [text]}


PEOPLE = [
    {
        "slug": "01_us_dental_hygienist", "layout": "datecol", "fmt": "pdf", "ds": "mon",
        "person": person("Dana Whitfield", "dana.whitfield@example.com", "(919) 555-0142", "Raleigh, NC",
                      linkedin="linkedin.com/in/danawhitfield"),
        "heads": {"experience": "WORK HISTORY", "education": "EDUCATION", "awards": "HONORS", "certifications": "LICENSES & CERTIFICATIONS", "skills": "SKILLS"},
        "order": ["summary", "experience", "education", "certifications", "awards", "skills"],
        "entries": [
            summ("PROFESSIONAL SUMMARY", "Licensed dental hygienist with 8 years of experience in family and periodontal practice."),
            exp("Registered Dental Hygienist", "Brightwater Family Dentistry", "Raleigh, NC", "2019-06", "present",
                ["Treat 8 to 9 patients a day, including scaling, root planing and sealants", "Trained 4 new assistants on digital X-ray safety"]),
            exp("Dental Hygienist", "Triangle Periodontal Associates", "Durham, NC", "2016-08", "2019-05",
                ["Assisted with 300+ periodontal maintenance visits per year", "Introduced a recall reminder script that raised return visits by 12%"]),
            edu("Wake Technical Community College", "Raleigh, NC", "A.A.S.", "Dental Hygiene", "2014-08", "2016-05",
                gpa="3.8", gpa_text="GPA: 3.8"),
            cert("CPR/BLS Provider", "American Heart Association"),
            cert("Local Anesthesia Certification", "North Carolina Dental Board"),
            award("Hygienist of the Year", "Brightwater Family Dentistry", "2023"),
        ],
        "skills": ["Periodontal charting", "Digital radiography", "Patient education", "Dentrix"],
    },
    {
        "slug": "02_canada_driver_dispatcher", "layout": "cofirst", "fmt": "pdf", "ds": "num", "now": "Present",
        "person": person("Luc Gagnon", "luc.gagnon@example.com", "+1 204 555 0177", "Winnipeg, MB"),
        "heads": {"experience": "Work Experience", "education": "Education", "certifications": "Licences and Certificates", "skills": "Skills"},
        "order": ["summary", "experience", "education", "certifications", "skills"],
        "entries": [
            summ("Profile", "Former long-haul driver now dispatching 35 drivers, with 10 years of road and freight experience."),
            exp("Dispatcher", "Prairie Haul Logistics", "Winnipeg, MB", "2022-07", "present",
                ["Dispatch 35 drivers across Manitoba, Saskatchewan and Ontario", "Reduced deadhead miles by 14% by re-planning weekly loads"]),
            exp("Long-Haul Truck Driver", "Prairie Haul Logistics", "Winnipeg, MB", "2017-04", "2022-06",
                ["Drove 120,000 km a year with zero preventable accidents", "Kept electronic logs and trip reports to hours-of-service rules"]),
            exp("Delivery Driver", "Red River Foods", "Winnipeg, MB", "2014-05", "2017-03",
                ["Delivered to 40 grocery stores on a fixed weekly route"]),
            edu("Red River College Polytechnic", "Winnipeg, MB", "Certificate", "Logistics and Supply Chain", "2021-09", "2022-04"),
            cert("Class 1 Commercial Driver's Licence", "Manitoba Public Insurance"),
            cert("Transportation of Dangerous Goods", "Transport Canada"),
        ],
        "skills": ["Route planning", "ELD compliance", "McLeod", "Microsoft Excel"],
    },
    {
        "slug": "03_india_event_planner", "layout": "sideright", "fmt": "pdf", "ds": "year", "now": "Present",
        "person": person("Ananya Iyer", "ananya.iyer@example.com", "+91 98555 01234", "Bengaluru, India",
                      linkedin="linkedin.com/in/ananyaiyer"),
        "heads": {"experience": "WORK EXPERIENCE", "leadership": "VOLUNTEERING", "education": "EDUCATION", "certifications": "CERTIFICATIONS", "skills": "SKILLS"},
        "order": ["summary", "experience", "leadership"], "side": ["education", "certifications", "skills"],
        "entries": [
            summ("CAREER OBJECTIVE", "Event planner with 6 years of experience running weddings and corporate events of up to 1,200 guests."),
            exp("Senior Event Manager", "Utsav Events Pvt. Ltd.", "Bengaluru, India", "2020", "present",
                ["Plan and run 40+ weddings and corporate events a year", "Negotiate with 60 vendors and keep every event within budget"]),
            exp("Event Coordinator", "Shaadi Stories", "Mumbai, India", "2017", "2020",
                ["Coordinated on-site teams of up to 30 people", "Built the checklist used for all destination weddings"]),
            exp("Volunteer Coordinator", "Bangalore Literacy Drive", "Bengaluru, India", "2018", "2019",
                ["Organised a book fair that raised funds for 12 school libraries"], section="leadership"),
            edu("Christ University", "Bengaluru, India", "BBA", "Hospitality and Event Management", "2014", "2017",
                gpa="8.4", gpa_text="CGPA 8.4/10"),
            cert("Certified Meeting Professional", "Events Industry Council"),
        ],
        "skills": ["Vendor negotiation", "Budgeting", "Guest management", "Canva"],
    },
    {
        "slug": "04_germany_math_teacher", "layout": "docx_plain", "fmt": "docx", "ds": "long", "now": "now", "join": " to ",
        "person": person("Jonas Keller", "jonas.keller@example.com", "+49 151 555 0123", "Hamburg, Germany"),
        "heads": {"experience": "Experience", "education": "Education", "awards": "Awards", "skills": "Skills"},
        "order": ["summary", "experience", "education", "awards", "skills"],
        "entries": [
            summ("Profile", "Secondary-school teacher of mathematics and physics who builds lessons around problem solving."),
            exp("Mathematics Teacher", "Gymnasium Altona", "Hamburg, Germany", "2018-03", "present",
                ["Teach mathematics to grades 8 to 12, including two Abitur courses", "Lead the school's mathematics olympiad club of 25 students"]),
            exp("Student Teacher", "Gymnasium Bergedorf", "Hamburg, Germany", "2016-02", "2018-02",
                ["Taught 12 lessons a week under a mentor teacher", "Wrote a unit on probability that the department kept"]),
            edu("Universität Hamburg", "Hamburg, Germany", "M.Ed.", "Mathematics and Physics", "2011-10", "2016-01",
                coursework=["Real Analysis", "Linear Algebra", "Didactics of Mathematics"]),
            award("Teaching Innovation Prize", "Hamburg Ministry of Education", "2022-06"),
        ],
        "skills": ["GeoGebra", "Python", "Moodle", "Differentiated instruction"],
    },
    {
        "slug": "05_uk_backend_engineer", "layout": "numbered", "fmt": "pdf", "ds": "uk", "now": "Present",
        "person": person("Callum Fraser", "callum.fraser@example.com", "+44 7700 900123", "Edinburgh, UK",
                      linkedin="linkedin.com/in/callumfraser", github="github.com/cfraser", portfolio="callumfraser.example.com"),
        "heads": {"experience": "1. Experience", "projects": "2. Projects", "education": "3. Education", "certifications": "4. Certifications", "skills": "5. Technical Skills"},
        "order": ["summary", "experience", "projects", "education", "certifications", "skills"],
        "entries": [
            summ("Personal Profile", "Backend engineer with five years building payment APIs in Go and Python."),
            exp("Backend Engineer", "Lochside Payments Ltd", "Edinburgh, UK", "2021-09", "present",
                ["Own the card-authorisation service handling 2 million requests a day", "Cut p99 latency from 480 ms to 190 ms by batching database writes"]),
            exp("Junior Software Developer", "Thistle Insurance", "Glasgow, UK", "2019-07", "2021-08",
                ["Built quote endpoints in Django used by 3 sales teams", "Wrote the integration tests that now gate every release"]),
            {"section": "projects", "title": "pgqueue", "tools": ["Go", "PostgreSQL"], "link": "github.com/cfraser/pgqueue",
                 "bullets": ["Open-source job queue backed by Postgres, with 400 GitHub stars"]},
            edu("University of Glasgow", "Glasgow, UK", "BSc (Hons)", "Computer Science", "2015-09", "2019-06"),
            cert("AWS Certified Developer - Associate", "Amazon Web Services"),
        ],
        "skills": ["Go", "Python", "PostgreSQL", "Docker", "Kubernetes", "AWS"],
    },
    {
        "slug": "06_ghana_program_manager", "layout": "docx_underline", "fmt": "docx", "ds": "long", "now": "to date",
        "person": person("Kwame Asante", "kwame.asante@example.com", "+233 20 555 0188", "Accra, Ghana",
                      linkedin="linkedin.com/in/kwameasante"),
        "heads": {"experience": "Professional Experience", "leadership": "Volunteering", "education": "Education", "awards": "Awards", "certifications": "Certifications", "skills": "Key Skills"},
        "order": ["summary", "experience", "leadership", "education", "certifications", "awards", "skills"],
        "entries": [
            summ("Summary", "Programme manager with 9 years in health and education projects across northern and southern Ghana."),
            exp("Program Manager", "Hope Gate Foundation", "Accra, Ghana", "2019-01", "present",
                ["Manage a USD 1.8 million portfolio of 6 school health projects", "Supervise 14 field staff and report quarterly to 3 donors"]),
            exp("Project Officer", "Northern Ghana Health Alliance", "Tamale, Ghana", "2015-09", "2018-12",
                ["Ran vaccination awareness campaigns in 40 communities", "Collected and cleaned survey data for 5 baseline studies"]),
            exp("Volunteer Mentor", "Girls in Tech Ghana", "Accra, Ghana", "2020-03", "present",
                ["Mentor 8 young women a year on university applications"], section="leadership"),
            edu("University of Ghana", "Accra, Ghana", "MPhil", "Development Studies", "2012-09", "2014-07"),
            edu("Kwame Nkrumah University of Science and Technology", "Kumasi, Ghana", "BA", "Sociology", "2008-08", "2012-06"),
            cert("Project Management Professional (PMP)", "Project Management Institute"),
            award("Community Impact Award", "Ghana NGO Forum", "2021-11"),
        ],
        "skills": ["Grant reporting", "Monitoring and evaluation", "Stakeholder engagement", "KoboToolbox"],
    },
    {
        "slug": "07_italy_aerospace_engineer", "layout": "smallcaps", "fmt": "pdf", "ds": "year", "now": "Present",
        "person": person("Matteo Ferraro", "matteo.ferraro@example.com", "+39 345 555 0191", "Turin, Italy",
                      linkedin="linkedin.com/in/matteoferraro"),
        "heads": {"experience": "Professional Experience", "projects": "Academic Projects", "education": "Education", "awards": "Honours", "skills": "Competencies"},
        "order": ["summary", "experience", "projects", "education", "awards", "skills"],
        "entries": [
            summ("Profile", "Structural analysis engineer for composite airframe parts, with a master's thesis on wing-box buckling."),
            exp("Structural Analysis Engineer", "Aeroplan Torino S.p.A.", "Turin, Italy", "2020", "present",
                ["Run finite-element checks on fuselage frames for two regional aircraft programmes", "Wrote the stress report template now used by 12 engineers"]),
            exp("Trainee Engineer", "Alpina Composites S.r.l.", "Cameri, Italy", "2019", "2020",
                ["Tested carbon-fibre coupons and logged results for certification"]),
            {"section": "projects", "title": "CubeSat Attitude Controller", "start": "2018", "end": "2019", "tools": ["MATLAB", "Simulink"],
                 "bullets": ["Designed a magnetorquer controller that settled in under 90 seconds in simulation"]},
            edu("Politecnico di Torino", "Turin, Italy", "M.Sc.", "Aerospace Engineering", "2017", "2019"),
            edu("Politecnico di Torino", "Turin, Italy", "B.Sc.", "Aerospace Engineering", "2014", "2017"),
            award("Best Master's Thesis in Aerospace Structures", "Politecnico di Torino", "2019"),
        ],
        "skills": ["Abaqus", "MATLAB", "CATIA", "Python", "Composite materials"],
    },
    {
        "slug": "08_australia_real_estate_agent", "layout": "pipe", "fmt": "pdf", "ds": "mon", "now": "Current",
        "person": person("Tahlia Brennan", "tahlia.brennan@example.com", "+61 400 555 012", "Brisbane, QLD",
                      linkedin="linkedin.com/in/tahliabrennan"),
        "heads": {"experience": "CAREER HISTORY", "education": "EDUCATION", "awards": "ACHIEVEMENTS", "certifications": "LICENCES", "skills": "KEY SKILLS"},
        "order": ["summary", "experience", "education", "certifications", "awards", "skills"],
        "entries": [
            summ("ABOUT ME", "Licensed sales agent known for honest advice and strong results in Brisbane's southern suburbs."),
            exp("Sales Agent", "Bayside Property Group", "Brisbane, QLD", "2020-02", "present",
                ["Sold 38 properties worth AUD 21 million in 2023", "Grew the personal buyer database from 200 to 1,100 contacts"]),
            exp("Property Manager", "Coastline Realty", "Gold Coast, QLD", "2017-03", "2020-01",
                ["Managed a rent roll of 140 properties", "Kept arrears under 1.5% for three years"]),
            edu("Griffith University", "Brisbane, QLD", "Bachelor of Business", "Marketing", "2013-02", "2016-11"),
            cert("Full Real Estate Agent Licence", "Queensland Office of Fair Trading"),
            cert("Certificate IV in Property Services", "REIQ"),
            award("Top Listing Agent", "Bayside Property Group", "2022"),
        ],
        "skills": ["Negotiation", "Appraisals", "Auction calling", "VaultRE"],
    },
    {
        "slug": "09_chile_barista_store_lead", "layout": "icons", "fmt": "pdf", "ds": "mon", "now": "Present",
        "person": person("Camila Rojas", "camila.rojas@example.com", "+56 9 5550 1234", "Santiago, Chile",
                      linkedin="linkedin.com/in/camilarojas"),
        "heads": {"experience": "Experience", "education": "Education", "awards": "Awards", "certifications": "Courses", "skills": "Skills"},
        "order": ["summary", "experience", "education", "certifications", "awards", "skills"],
        "entries": [
            summ("Profile", "Barista who became a store lead, good with busy mornings, new hires and tight stock counts."),
            exp("Store Lead", "Café Alameda", "Santiago, Chile", "2023", "present",
                ["Schedule a team of 9 baristas across two shifts", "Cut milk and pastry waste by 20% with daily counts"]),
            exp("Barista", "Café Alameda", "Santiago, Chile", "2021", "2023",
                ["Served about 250 customers a day at the morning rush", "Trained 6 new baristas on the espresso machine"]),
            exp("Barista", "Tostaduría Andes", "Valparaíso, Chile", "2019-03", "2021-01",
                ["Prepared filter and espresso drinks for a specialty roastery"]),
            edu("Universidad de Valparaíso", "Valparaíso, Chile", "Technical Degree", "Business Administration", "2017", "2019"),
            cert("Barista Foundation", "Specialty Coffee Association"),
            award("Regional Latte Art Champion", "Café Fest Chile", "2022"),
        ],
        "skills": ["Espresso", "Inventory counts", "Team scheduling", "Customer service"],
    },
    {
        "slug": "10_sweden_biostatistician", "layout": "docx_table", "fmt": "docx", "ds": "iso", "now": "ongoing",
        "person": person("Elin Lindqvist", "elin.lindqvist@example.com", "+46 70 555 01 23", "Uppsala, Sweden",
                      linkedin="linkedin.com/in/elinlindqvist", github="github.com/elindqvist"),
        "heads": {"experience": "Employment", "education": "Education", "projects": "Publications", "certifications": "Certifications", "skills": "Technical skills"},
        "order": ["summary", "experience", "education", "projects", "certifications", "skills"],
        "entries": [
            summ("Summary", "Biostatistician for clinical trials, with a focus on survival analysis and adaptive designs."),
            exp("Biostatistician", "Nordic Trials Institute", "Uppsala, Sweden", "2021-09", "present",
                ["Write statistical analysis plans for 6 phase II and III trials", "Validate all tables and figures with double programming in R"]),
            exp("Research Assistant", "Uppsala University", "Uppsala, Sweden", "2018-01", "2019-06",
                ["Cleaned and merged registry data for a cohort of 40,000 patients"]),
            edu("Uppsala University", "Uppsala, Sweden", "M.Sc.", "Biostatistics", "2017-08", "2019-06",
                coursework=["Survival Analysis", "Bayesian Inference", "Longitudinal Data Analysis"]),
            edu("Lund University", "Lund, Sweden", "B.Sc.", "Mathematics", "2014-08", "2017-06"),
            {"section": "projects", "title": "Lindqvist E, Berg M, Holm K. Joint modelling of longitudinal biomarkers and survival in early-stage trials. Statistics in Medicine. 2023.", "end": "2023"},
            {"section": "projects", "title": "Lindqvist E, Holm K. Sample size re-estimation in adaptive trials. Pharmaceutical Statistics. 2021.", "end": "2021"},
            cert("ICH-GCP Certificate", "Uppsala Clinical Research Centre"),
        ],
        "skills": ["R", "SAS", "Stan", "Python"],
    },
    {
        "slug": "11_vietnam_it_support", "layout": "table", "fmt": "pdf", "ds": "dot", "now": "Present",
        "person": person("Tran Minh Quan", "quan.tran@example.com", "+84 905 550 123", "Da Nang, Vietnam",
                      linkedin="linkedin.com/in/tranminhquan", github="github.com/mquan-it"),
        "heads": {"experience": "WORK EXPERIENCE", "education": "EDUCATION", "projects": "PROJECTS", "certifications": "CERTIFICATIONS", "skills": "SKILLS"},
        "order": ["summary", "experience", "projects", "education", "certifications", "skills"],
        "entries": [
            summ("OBJECTIVE", "IT support technician who resolves tickets fast and documents every fix."),
            exp("IT Support Technician", "Song Han Tech JSC", "Da Nang, Vietnam", "2021-06", "present",
                ["Resolve 25 helpdesk tickets a day for 300 staff", "Set up laptops with Intune, cutting new-hire setup from 3 hours to 45 minutes"]),
            exp("Helpdesk Intern", "Mekong Telecom", "Ho Chi Minh City, Vietnam", "2019-08", "2021-05",
                ["Reset accounts and fixed printer and VPN problems for 8 offices"]),
            {"section": "projects", "title": "Office Network Rebuild", "start": "2022-03", "end": "2022-05", "tools": ["Ubiquiti UniFi", "VLANs"],
                 "bullets": ["Replaced a flat network with 4 VLANs for a 60-person office"]},
            edu("Danang University of Science and Technology", "Da Nang, Vietnam", "B.Eng.", "Information Technology", "2015-09", "2019-06"),
            cert("CompTIA A+", "CompTIA"),
            cert("CCNA", "Cisco"),
            cert("Microsoft 365 Fundamentals", "Microsoft"),
        ],
        "skills": ["Windows Server", "Active Directory", "Microsoft Intune", "Networking", "Linux"],
    },
    {
        "slug": "12_egypt_journalist", "layout": "parens", "fmt": "pdf", "ds": "monp", "now": "Present",
        "person": person("Nour El-Sayed", "nour.elsayed@example.com", "+20 100 555 0123", "Cairo, Egypt",
                      linkedin="linkedin.com/in/nourelsayed", portfolio="nourelsayed.example.com"),
        "heads": {"experience": "Professional Experience", "education": "Education", "awards": "Awards and Fellowships", "certifications": "Training", "skills": "Skills"},
        "order": ["summary", "experience", "education", "awards", "certifications", "skills"],
        "entries": [
            summ("Professional Profile", "Reporter covering economy and energy, with investigative and data-driven stories."),
            exp("Senior Reporter", "Cairo Chronicle", "Cairo, Egypt", "2020-01", "present",
                ["Cover economy and energy; 3 front-page features a month", "Led a six-month investigation into fuel subsidy leakage"]),
            exp("Staff Writer", "Nile Weekly", "Alexandria, Egypt", "2016-09", "2019-12",
                ["Wrote 4 city and business stories a week", "Started the paper's weekly explainer column"]),
            edu("Cairo University", "Giza, Egypt", "B.A.", "Mass Communication", "2012-09", "2016-06"),
            award("Press Syndicate Award for Investigative Reporting", "Egyptian Press Syndicate", "2021-12"),
            award("Young Journalist Prize", "Arab Media Forum", "2018"),
            cert("Data Journalism Certificate", "Google News Initiative"),
        ],
        "skills": ["Investigative reporting", "Data journalism", "Arabic", "English", "Interviewing"],
    },
]


# --- helpers ------------------------------------------------------------------


def items(p, name):
    return [e for e in p["entries"] if e["section"] == name]


def degline(e):
    if e.get("degline"):
        return e["degline"]
    return f"{e['degree']} in {e['field_of_study']}"


def contact(p):
    x = p["person"]
    return [b for b in (x["location"], x["email"], x["phone"], x["linkedin"], x["github"], x["portfolio"]) if b]


def sections(p, names=None):
    """(name, heading, items) in the person's order; summary heading is its title."""
    out = []
    for n in names or p["order"]:
        if n == "summary":
            for e in items(p, "custom"):
                out.append((n, e["title"], [e]))
        elif n == "skills":
            out.append((n, p["heads"]["skills"], p["skills"]))
        elif items(p, n):
            out.append((n, p["heads"][n], items(p, n)))
    return out


def ul(bs):
    return "<ul>" + "".join(f"<li>{H(b)}</li>" for b in bs) + "</ul>" if bs else ""


def extras(e):
    s = ""
    if e.get("gpa_text"):
        s += f"<p>{H(e['gpa_text'])}</p>"
    if e.get("coursework"):
        s += f"<p>Relevant coursework: {H(', '.join(e['coursework']))}</p>"
    if e.get("tools"):
        s += f"<p><i>Tools: {H(', '.join(e['tools']))}</i></p>"
    if e.get("link"):
        s += f"<p>{H(e['link'])}</p>"
    return s


def simple_item(p, n, e):
    """Entries without a job's shape: certificates, awards, publications."""
    if n == "certifications":
        return f"<p><b>{H(e['title'])}</b>, {H(e['issuer'])}</p>"
    if n == "awards":
        return f"<p><b>{H(e['title'])}</b>, {H(e['organization'])} ({H(e['date'] if len(e['date']) == 4 else one(e['date'], p))})</p>"
    if n in ("custom", "summary"):
        return f"<p>{H(e['bullets'][0])}</p>"
    if n == "projects" and not e.get("bullets") and not e.get("tools"):
        return f"<p>{H(e['title'])}</p>"
    return None


def skills_html(p):
    return f"<p>{H(', '.join(p['skills']))}</p>"


def award_date(p, e):
    d = e["date"]
    return d if len(d) == 4 else one(d, p)


# --- HTML layouts -------------------------------------------------------------

BASE = "body{margin:.55in;font-size:10.5pt;color:#111} h1{font-size:22pt;margin:0 0 4px} p{margin:2px 0} ul{margin:3px 0 8px 18px;padding:0} h2{font-size:11.5pt;margin:14px 0 6px} .r{float:right} table{border-collapse:collapse;width:100%} td,th{vertical-align:top;text-align:left}"


def page(p, css, body):
    return css, body


def body_datecol(p):
    css = "body{font-family:Arial,sans-serif} h2{border-bottom:1.5px solid #234;color:#234;letter-spacing:1px} td.d{width:22%;color:#444;padding:3px 8px 6px 0} td.c{padding:3px 0 6px}"
    out = [f"<h1>{H(p['person']['name'])}</h1><p>{' &bull; '.join(H(b) for b in contact(p))}</p>"]
    for n, hd, its in sections(p):
        out.append(f"<h2>{H(hd)}</h2>")
        if n == "skills":
            out.append(skills_html(p)); continue
        rows = []
        for e in its:
            if n == "experience":
                c = f"<b>{H(e['title'])}</b><br>{H(e['organization'])}, {H(e['location'])}{ul(e['bullets'])}"; d = when(e, p)
            elif n == "education":
                c = f"<b>{H(e['title'])}</b>, {H(e['location'])}<br>{H(degline(e))}{extras(e)}"; d = when(e, p)
            elif n == "awards":
                c = f"<b>{H(e['title'])}</b><br>{H(e['organization'])}"; d = award_date(p, e)
            else:
                c = simple_item(p, n, e); d = ""
            rows.append(f"<tr><td class=d>{H(d)}</td><td class=c>{c}</td></tr>")
        out.append("<table>" + "".join(rows) + "</table>")
    return css, "".join(out)


def body_cofirst(p):
    css = "body{font-family:Georgia,serif} h2{border-bottom:1px solid #000;font-variant:small-caps;font-size:12.5pt} .row{display:flex;justify-content:space-between}"
    x = p["person"]
    out = [f"<h1 style='text-align:center'>{H(x['name'])}</h1><p style='text-align:center'>{' | '.join(H(b) for b in contact(p))}</p>"]
    for n, hd, its in sections(p):
        out.append(f"<h2>{H(hd)}</h2>")
        if n == "skills":
            out.append(skills_html(p)); continue
        for e in its:
            s = simple_item(p, n, e)
            if s:
                out.append(s)
            elif n == "education":
                out.append(f"<div class=row><b>{H(e['title'])}</b><span>{H(e['location'])}</span></div><div class=row><i>{H(degline(e))}</i><span>{H(when(e, p))}</span></div>")
            else:
                out.append(f"<div class=row><b>{H(e['organization'])}</b><span>{H(e['location'])}</span></div><div class=row><i>{H(e['title'])}</i><span>{H(when(e, p))}</span></div>{ul(e['bullets'])}")
    return css, "".join(out)


def body_sideright(p):
    css = "body{font-family:Calibri,Carlito,Arial,sans-serif;font-size:11pt} h2{text-transform:uppercase;letter-spacing:2px;color:#7a2e4d;font-size:11pt;border-bottom:2px solid #7a2e4d} .cols{display:flex;gap:24px} .side{width:34%;background:#f4eef1;padding:6px 12px} .main{width:66%} .row{display:flex;justify-content:space-between}"

    def render(names, narrow):
        out = []
        for n, hd, its in sections(p, names):
            out.append(f"<h2>{H(hd)}</h2>")
            if n == "skills":
                out.append("".join(f"<p>{H(s)}</p>" for s in p["skills"])); continue
            for e in its:
                s = simple_item(p, n, e)
                if s:
                    out.append(s)
                elif n == "education":
                    out.append(f"<p><b>{H(e['title'])}</b></p><p>{H(degline(e))}</p><p>{H(e['location'])}</p><p>{H(when(e, p))}</p>{extras(e)}")
                else:
                    out.append(f"<div class=row><b>{H(e['title'])}</b><i>{H(when(e, p))}</i></div><p>{H(e['organization'])}, {H(e['location'])}</p>{ul(e['bullets'])}")
        return "".join(out)
    x = p["person"]
    head = f"<h1>{H(x['name'])}</h1><p>{' | '.join(H(b) for b in contact(p))}</p>"
    return css, head + f"<div class=cols><div class=main>{render(p['order'], False)}</div><div class=side>{render(p['side'], True)}</div></div>"


def body_numbered(p):
    css = "body{font-family:'DejaVu Sans',Arial,sans-serif;font-size:10pt} h2{font-size:11pt;border-left:5px solid #2a6;padding-left:8px;margin-top:16px} .row{display:flex;justify-content:space-between} h1{font-size:20pt}"
    x = p["person"]
    out = [f"<h1>{H(x['name'])}</h1><p>{'<br>'.join(H(b) for b in contact(p))}</p>"]
    for n, hd, its in sections(p):
        out.append(f"<h2>{H(hd)}</h2>")
        if n == "skills":
            out.append(skills_html(p)); continue
        for e in its:
            s = simple_item(p, n, e)
            if s:
                out.append(s)
            elif n == "education":
                out.append(f"<div class=row><span><b>{H(e['title'])}</b>, {H(e['location'])}</span><span>{H(when(e, p))}</span></div><p>{H(e['degree'])} {H(e['field_of_study'])}</p>")
            elif n == "projects":
                out.append(f"<p><b>{H(e['title'])}</b> ({H(', '.join(e['tools']))}) - {H(e['link'])}</p>{ul(e['bullets'])}")
            else:
                out.append(f"<div class=row><span><b>{H(e['title'])}</b>, {H(e['organization'])}, {H(e['location'])}</span><span>{H(when(e, p))}</span></div>{ul(e['bullets'])}")
    return css, "".join(out)


def body_smallcaps(p):
    css = "body{font-family:'Times New Roman','Liberation Serif',serif;font-size:11pt} h1{text-align:center;font-weight:400;letter-spacing:3px} h2{font-variant:small-caps;font-size:14pt;font-weight:400;text-align:center;border-bottom:1px solid #666} .c{text-align:center}"
    x = p["person"]
    out = [f"<h1>{H(x['name'])}</h1><p class=c>{' &middot; '.join(H(b) for b in contact(p))}</p>"]
    for n, hd, its in sections(p):
        out.append(f"<h2>{H(hd)}</h2>")
        if n == "skills":
            out.append(skills_html(p)); continue
        for e in its:
            s = simple_item(p, n, e)
            if s:
                out.append(s)
            elif n == "education":
                out.append(f"<p><b>{H(e['title'])}</b>, {H(e['location'])}</p><p>{H(e['degree'])} in {H(e['field_of_study'])}</p><p><i>{H(when(e, p))}</i></p>")
            elif n == "projects":
                out.append(f"<p><b>{H(e['title'])}</b></p><p><i>{H(when(e, p))}</i></p>{extras(e)}{ul(e['bullets'])}")
            else:
                out.append(f"<p><b>{H(e['organization'])}</b>, {H(e['location'])}</p><p>{H(e['title'])}</p><p><i>{H(when(e, p))}</i></p>{ul(e['bullets'])}")
    return css, "".join(out)


def body_pipe(p):
    css = "body{font-family:Verdana,'DejaVu Sans',sans-serif;font-size:9.5pt} h2{background:#e8eef5;padding:3px 6px;letter-spacing:2px;font-size:10pt}"
    x = p["person"]
    out = [f"<h1 style='font-size:20pt'>{H(x['name'].upper())}</h1><p>{' | '.join(H(b) for b in contact(p))}</p>"]
    for n, hd, its in sections(p):
        out.append(f"<h2>{H(hd)}</h2>")
        if n == "skills":
            out.append(skills_html(p)); continue
        for e in its:
            s = simple_item(p, n, e)
            if s:
                out.append(s)
            elif n == "education":
                out.append(f"<p><b>{H(degline(e))}</b></p><p>{H(e['title'])} | {H(e['location'])} | {H(when(e, p))}</p>")
            else:
                out.append(f"<p><b>{H(e['title'])}</b></p><p>{H(e['organization'])} | {H(e['location'])} | {H(when(e, p))}</p>{ul(e['bullets'])}")
    return css, "".join(out)


def body_icons(p):
    css = "body{font-family:'DejaVu Sans',sans-serif;font-size:10pt} h1{font-size:24pt;color:#b3452c} h2{color:#b3452c;font-size:12pt;margin:14px 0 6px} h2 span{display:inline-block;width:20px} .m{color:#666}"
    x = p["person"]
    out = [f"<h1>{H(x['name'])}</h1><p class=m>{' &nbsp; '.join(H(b) for b in contact(p))}</p>"]
    icon = {"summary": "&#9670;", "experience": "&#9654;", "education": "&#9670;", "certifications": "&#9670;", "awards": "&#9733;", "skills": "&#9679;"}
    for n, hd, its in sections(p):
        out.append(f"<h2><span>{icon[n]}</span>{H(hd)}</h2>")
        if n == "skills":
            out.append(skills_html(p)); continue
        for e in its:
            s = simple_item(p, n, e)
            if s:
                out.append(s)
            elif n == "education":
                out.append(f"<p><b>{H(e['title'])}</b> - {H(degline(e))}, {H(e['location'])}</p><p class=m>{H(when(e, p))}</p>")
            else:
                out.append(f"<p><b>{H(e['title'])}</b> - {H(e['organization'])}, {H(e['location'])}</p><p class=m>{H(when(e, p))}</p>{ul(e['bullets'])}")
    return css, "".join(out)


def body_table(p):
    css = "body{font-family:Arial,sans-serif;font-size:10pt} h2{background:#1f4e79;color:#fff;padding:4px 8px;font-size:11pt} td,th{border:1px solid #999;padding:4px 6px} th{background:#ddd}"
    x = p["person"]
    out = [f"<h1>{H(x['name'])}</h1><p>{' | '.join(H(b) for b in contact(p))}</p>"]
    for n, hd, its in sections(p):
        out.append(f"<h2>{H(hd)}</h2>")
        if n == "skills":
            out.append(skills_html(p)); continue
        if n in ("certifications", "custom", "summary"):
            out.extend(simple_item(p, "certifications" if n == "certifications" else "custom", e) for e in its); continue
        if n == "experience":
            head, rows = "<tr><th>Period</th><th>Position and company</th></tr>", [
                f"<tr><td style='width:24%'>{H(when(e, p))}</td><td><b>{H(e['title'])}</b><br>{H(e['organization'])}, {H(e['location'])}{ul(e['bullets'])}</td></tr>" for e in its]
        elif n == "education":
            head, rows = "<tr><th>Period</th><th>School and degree</th></tr>", [
                f"<tr><td style='width:24%'>{H(when(e, p))}</td><td><b>{H(e['title'])}</b>, {H(e['location'])}<br>{H(e['degree'])}, {H(e['field_of_study'])}</td></tr>" for e in its]
        else:
            head, rows = "<tr><th>Period</th><th>Project</th></tr>", [
                f"<tr><td style='width:24%'>{H(when(e, p))}</td><td><b>{H(e['title'])}</b>{extras(e)}{ul(e['bullets'])}</td></tr>" for e in its]
        out.append("<table>" + head + "".join(rows) + "</table>")
    return css, "".join(out)


def body_parens(p):
    css = "body{font-family:Garamond,'EB Garamond','Liberation Serif',serif;font-size:11.5pt} h1{font-size:26pt;margin:0} h2{font-size:13pt;text-transform:none;border-top:2px solid #000;padding-top:3px;font-style:italic}"
    x = p["person"]
    out = [f"<h1>{H(x['name'])}</h1><p>{' / '.join(H(b) for b in contact(p))}</p>"]
    for n, hd, its in sections(p):
        out.append(f"<h2>{H(hd)}</h2>")
        if n == "skills":
            out.append(skills_html(p)); continue
        for e in its:
            s = simple_item(p, n, e)
            if s:
                out.append(s)
            elif n == "education":
                out.append(f"<p><b>{H(e['title'])}</b>, {H(e['location'])} &mdash; {H(degline(e))} ({H(when(e, p))})</p>")
            else:
                out.append(f"<p><b>{H(e['organization'])}</b>, {H(e['location'])} &mdash; <i>{H(e['title'])}</i> ({H(when(e, p))})</p>{ul(e['bullets'])}")
    return css, "".join(out)


HTML = {"datecol": body_datecol, "cofirst": body_cofirst, "sideright": body_sideright, "numbered": body_numbered, "smallcaps": body_smallcaps,
            "pipe": body_pipe, "icons": body_icons, "table": body_table, "parens": body_parens}


def write_pdf(p, path, chrome):
    css, body = HTML[p["layout"]](p)
    doc = f"<!doctype html><html><head><meta charset='utf-8'><style>{BASE}{css}</style></head><body>{body}</body></html>"
    with tempfile.TemporaryDirectory() as tmp:
        f = Path(tmp) / "r.html"
        f.write_text(doc, encoding="utf-8")
        run = subprocess.run([chrome, "--headless", "--no-sandbox", "--disable-gpu", "--no-pdf-header-footer",
                              f"--print-to-pdf={path}", f.as_uri()], capture_output=True, text=True, check=False)
        if run.returncode or not path.exists():
            raise SystemExit(f"{path.name}: Chrome failed\n{run.stderr[-1500:]}")


# --- Word ---------------------------------------------------------------------


def docx_lines(p, n, e):
    """(bold line, plain line, dates, bullets, extra lines) for one entry."""
    if n in ("experience", "leadership"):
        return e["title"], f"{e['organization']}, {e['location']}", when(e, p), e.get("bullets", []), []
    if n == "education":
        ex = [f"Relevant coursework: {', '.join(e['coursework'])}"] if e.get("coursework") else []
        return e["title"], f"{e['degree']}, {e['field_of_study']} - {e['location']}", when(e, p), [], ex
    if n == "certifications":
        return e["title"], e["issuer"], "", [], []
    if n == "awards":
        return e["title"], e["organization"], award_date(p, e), [], []
    if n == "projects":
        return e["title"], "", "", [], []
    return "", e["bullets"][0], "", [], []


def write_docx(p, path):
    doc = Document()
    style = p["layout"]
    x = p["person"]
    r = doc.add_paragraph().add_run(x["name"])
    r.bold, r.font.size = True, Pt(20)
    doc.add_paragraph(" | ".join(contact(p)))
    for n, hd, its in sections(p):
        hp = doc.add_paragraph()
        hr = hp.add_run(hd)
        hr.bold, hr.font.size = True, Pt(12)
        if style == "docx_underline":
            hr.underline = True
        elif style == "docx_plain":
            hr.text = hd.upper() if hd != "Profile" else hd
        else:
            hr.font.small_caps = True
        if n == "skills":
            doc.add_paragraph(", ".join(its)); continue
        table = None
        if style == "docx_table" and n != "summary":
            table = doc.add_table(rows=0, cols=2)
        for e in its:
            bold, plain, dates, bullets, ex = docx_lines(p, n, e)
            if table is not None:
                row = table.add_row().cells
                row[0].width, row[1].width = Inches(1.5), Inches(5)
                row[0].text = dates
                cell = row[1]
                cell.paragraphs[0].add_run(bold).bold = True
                if plain:
                    cell.add_paragraph(plain)
                for t in ex:
                    cell.add_paragraph(t)
                for b in bullets:
                    cell.add_paragraph(b, style="List Bullet")
                continue
            para = doc.add_paragraph()
            if style == "docx_underline" and dates:
                para.paragraph_format.tab_stops.add_tab_stop(Inches(6.5), WD_TAB_ALIGNMENT.RIGHT)
                para.add_run(bold).bold = True
                para.add_run(f"\t{dates}")
                if plain:
                    doc.add_paragraph(plain).runs[0].italic = True
            elif style == "docx_plain" and n != "summary":
                para.add_run(bold).bold = True
                doc.add_paragraph(" | ".join(t for t in (plain, dates) if t))
            else:
                if bold:
                    para.add_run(bold).bold = True
                    para = doc.add_paragraph()
                para.add_run(" | ".join(t for t in (plain, dates) if t))
            for t in ex:
                doc.add_paragraph(t)
            for b in bullets:
                doc.add_paragraph(b, style="List Bullet")
    doc.save(path)


# --- keys ---------------------------------------------------------------------


def key_for(p, file):
    entries = [{k: v for k, v in e.items() if k not in RENDER_ONLY} for e in p["entries"]]
    return {"file": file, "layout": p["layout"], "person": p["person"], "entries": entries, "skills": p["skills"]}


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[1])
    ap.add_argument("--chrome", help="Chrome or Chromium to print the PDFs with")
    args = ap.parse_args()
    chrome = args.chrome or shutil.which("google-chrome") or "/usr/bin/google-chrome"
    OUT.mkdir(parents=True, exist_ok=True)
    for p in PEOPLE:
        file = f"{p['slug']}.{p['fmt']}"
        if p["fmt"] == "docx":
            write_docx(p, OUT / file)
        else:
            write_pdf(p, OUT / file, chrome)
        (OUT / f"{p['slug']}.json").write_text(json.dumps(key_for(p, file), indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"wrote {file}")


if __name__ == "__main__":
    main()
