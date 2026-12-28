'''
Turns a job title into the job_roles it names: "Software Engineer (Machine
Learning) Intern - Summer 2027" gives {"software_engineer", "ai_ml_engineer"}.
Pure: no database, no network. The import builds one RoleResolver with the
roles the database holds, so every slug it returns passes job_role_tags'
foreign key. Search runs the same resolver over what a user types
(read_query), so a job is found by the words it was tagged from.

How a title is read, start to finish (docs/search.md has the why):

1. Split into words: accents and case folded, then runs of letters and
   digits. Punctuation and brackets are gone, so only word order is left:
   "Full-Stack Engineer (AI/ML)" is `full stack engineer ai ml`.
2. Normalize word forms with WORD_FORMS, the same table the aliases go
   through: "Software Engineering" meets the alias "software engineer".
3. Walk the words left to right. At each word try the longest alias that
   could start there, then shorter ones; a match records its role and uses up
   its words. Whole words only, never substrings: "Salesforce Developer"
   holds no word "sales".
4. If an OUTRIGHT role matched, keep only those: "Technical Recruiter,
   Software Engineering" is a recruiter job.
5. No alias: a word for the job's field (FIELDS) gives the role, "Retail Team
   Member" retail_associate. Only then, since "Software Engineer, Legal" is no
   legal job. No field either: a broad word (BROAD), so a bare "Engineer" is
   general_engineer. A search (read_query) uses neither.
6. Nothing at all ("Team Member"): the import files the job under OTHER
   (categorize), so every job has a role to filter by.

Words that start no alias ("intern", "summer", "2027") are passed over, so
there is no list of them to strip.

A search finds a role by its tag or by the words that named it in a title
(read_query's said, title_pattern): the longest alias takes a title's words,
so "Embedded Software Engineer" is embedded_engineer alone, and a search for
"software" finds it by its title.

A search query (read_query) gets one more step before 2: a typed word that is
in no alias is snapped to the nearest one that is ("sofware" is "software"),
so a typo still finds its role. Titles never are: a job board's title is
spelled as posted, and a guess there would be a stored tag.

Growing the aliases: the import reports titles that resolved to nothing. Add
the phrase to the role here, and a case to tests/test_role_resolver.py first,
as with the location resolver: the aliases interact.
'''
import difflib
import re
import unicodedata
from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field

# One word, its other spellings. Applied to titles, queries and the aliases
# alike, so one entry here serves every role. A value with a space becomes
# several words ("fullstack" is "full stack").
#
# Only a person's forms, never a process: "development" and "programming" are
# not "developer" and "programmer". Mapping them tagged "Graduate Development
# Program" and "GPU Programming" as software; the processes that do name a
# role ("software development") are aliases instead.
WORD_FORMS = {
    "engineering": "engineer", "engineers": "engineer", "eng": "engineer", "engr": "engineer",
    "developers": "developer", "dev": "developer", "devs": "developer",
    "sw": "software", "hw": "hardware", "infra": "infrastructure",
    "scientists": "scientist", "analysts": "analyst", "designers": "designer",
    "managers": "manager", "mgr": "manager", "programmers": "programmer",
    "researchers": "researcher", "recruiters": "recruiter", "accountants": "accountant",
    "nurses": "nurse", "nursing": "nurse", "teachers": "teacher", "therapists": "therapist",
    "agents": "agent", "rep": "representative", "reps": "representative",
    "representatives": "representative", "associates": "associate", "technicians": "technician",
    "specialists": "specialist", "consultants": "consultant", "attorneys": "attorney",
    "clerks": "clerk", "assistants": "assistant", "advisors": "advisor", "advisers": "advisor",
    "adviser": "advisor", "internship": "intern", "internships": "intern",
    "fullstack": "full stack", "frontend": "front end", "backend": "back end",
    "cybersecurity": "cyber security",
}

# What titles and searches say for each role, beyond its own name (which is
# always an alias). Each phrase belongs to one role; RoleResolver refuses two
# roles claiming the same one. A phrase longer than another wins where both
# start, which is what keeps short ones safe: "business developer" is sales
# before "developer" is software.
#
# An OUTRIGHT role's phrases name the job, never just its field: "Software
# Engineer, Recruiting Platform" must not lose its software tag to a lone
# "recruiting".
ALIASES: dict[str, tuple[str, ...]] = {
    # engineering
    "software_engineer": (
        "software engineer", "software developer", "software",
        "developer", "programmer", "swe", "sde", "full stack", "back end", "front end",
        "web developer", "web engineer", "ui engineer", "mobile engineer", "mobile developer",
        "ios engineer", "ios developer", "android engineer", "android developer",
        "application developer", "app developer", "software development", "web development",
        "computer science", "software architect", "application architect",
    ),
    "ai_ml_engineer": (
        "machine learning", "machine learning engineer", "ml", "ml engineer", "ai ml", "ml ai",
        "ai engineer", "artificial intelligence", "deep learning", "computer vision", "nlp",
        "natural language processing", "llm", "applied ai", "generative ai", "genai", "mlops",
        "ai agent", "agentic ai", "robot learning",
    ),
    "data_engineer": (
        "data engineer", "engineer data", "data platform", "analytics engineer", "etl",
        "database engineer", "big data", "data architect",
    ),
    "infrastructure_engineer": (
        "devsecops", "wireless engineer",
        "infrastructure", "devops", "developer ops", "sre", "site reliability", "platform engineer",
        "cloud engineer", "cloud infrastructure", "systems administrator", "system administrator",
        "sysadmin", "network engineer", "database administrator", "dba", "cloud operations",
        "cloud architect", "infrastructure architect", "network architect",
    ),
    "security_engineer": (
        "security", "cyber security", "infosec", "information security", "penetration tester",
        "pentester", "appsec", "security architect", "application security", "system security officer",
        "information systems security officer", "information security officer",
    ),
    "qa_engineer": (
        "qa", "quality assurance", "sdet", "software test", "software tester",
        "software quality", "software quality engineer", "test automation", "automation test",
    ),
    "quality_engineer": (
        "quality engineer", "quality control", "supplier quality", "manufacturing quality",
        "quality inspector", "quality technician",
    ),
    "solutions_engineer": (
        "solutions engineer", "solution engineer", "forward deployed", "sales engineer",
        "customer engineer", "implementation engineer", "field application engineer",
        "field applications engineer", "fde", "solutions architect", "solution architect",
    ),
    "hardware_engineer": (
        "hardware", "asic", "fpga", "silicon", "chip", "vlsi", "rtl", "design verification",
        "ic design", "digital design", "analog design", "dsp", "rf engineer", "photonics",
        "radio frequency",
    ),
    "embedded_engineer": (
        "embedded", "firmware", "embedded software", "embedded systems", "firmware development",
    ),
    "robotics_engineer": ("robotics", "mechatronics", "robot", "autonomy engineer"),
    "electrical_engineer": ("electrical", "electronics engineer", "power systems engineer"),
    "mechanical_engineer": (
        "mechanical", "mechanical design", "turbomachinery", "thermal engineer",
        "thermal simulation", "product design engineer",
    ),
    "aerospace_engineer": (
        "aerospace", "aeronautical", "astronautical", "propulsion", "avionics", "gnc",
        "guidance navigation and controls", "guidance navigation and control", "flight test",
        "mission operations", "spacecraft", "launch engineer",
    ),
    "manufacturing_engineer": (
        "manufacturing", "process engineer", "production engineer", "tooling engineer",
    ),
    "industrial_engineer": ("industrial engineer", "industrial and systems engineer"),
    "systems_engineer": ("systems engineer", "system engineer", "systems engineering intern", "systems architect",
        "system architect"),
    "chemical_engineer": ("chemical", "materials engineer", "nuclear engineer"),
    "civil_engineer": (
        "drainage engineer", "highway engineer", "water engineer",
        "transmission line engineer", "utilities engineer", "utility designer",
        "civil", "transportation engineer", "geotechnical", "water resources engineer",
        "construction engineer", "roadway", "survey intern", "surveyor", "environmental engineer",
        "water infrastructure",
    ),
    "structural_engineer": ("structural", "structures engineer"),
    "architect": (
        "interior designer",
        "architectural", "landscape architecture", "landscape architect", "architecture designer",
        "architecture intern", "graduate of architecture",
    ),
    # data and research
    "data_scientist": (
        "data science", "applied scientist", "decision scientist", "biostatistics",
        "biostatistician", "statistician", "biometrics",
    ),
    "data_analyst": (
        "gis analyst", "digital analyst", "data coordinator",
        "analytics", "data analytics", "business intelligence", "bi analyst", "research analyst",
    ),
    "research_scientist": (
        "geologist", "geophysicist", "epidemiologist", "psychometrician",
        "research", "researcher", "research intern", "applied research", "ai scientist",
        "scientist", "chemist", "biologist", "postdoctoral", "formulation",
        "formulation developer", "medical affairs", "clinical development",
    ),
    "research_engineer": ("research software engineer", "research and development"),
    "quantitative_analyst": (
        "quant", "quantitative", "quant researcher", "quantitative researcher", "quant research",
        "quantitative research", "alpha research", "quant developer", "quantitative developer",
        "trader", "quantitative trading", "algorithmic trading",
    ),
    # product
    "product_manager": (
        "product manager", "product management", "associate product manager", "apm",
        "product owner", "product operations",
    ),
    "product_designer": (
        "product design", "ux designer", "ui designer", "ui ux", "ux ui", "ux design",
        "ux research", "ux researcher", "user research", "user experience", "interaction designer",
        "web designer",
    ),
    "graphic_designer": (
        "graphic design", "visual designer", "visual design", "brand designer", "motion designer",
        "illustrator",
    ),
    "industrial_designer": ("industrial design",),
    # business
    "business_analyst": ("business analysis", "business systems analyst"),
    "operations_analyst": (
        "business operations", "bizops", "strategy and operations", "operations analyst",
        "operations associate", "operations intern", "trading operations", "strategy analyst",
        "strategy intern", "deployment strategist", "operations coordinator",
    ),
    "project_manager": (
        "program manager", "project coordinator", "program coordinator", "program management",
        "project management", "technical program manager", "tpm",
    ),
    "supply_chain_analyst": (
        "purchaser", "material planner", "production scheduler",
        "supply chain intern", "supply chain associate", "supply chain coordinator",
        "supply chain planner", "inventory specialist", "procurement", "sourcing",
        "logistics intern", "logistics analyst", "logistics coordinator", "buyer", "purchasing",
        "demand planning", "inventory analyst",
    ),
    # finance
    "financial_analyst": (
        "finance intern", "finance analyst", "finance associate", "fp a",
        "corporate finance", "treasury analyst", "treasury intern", "financial planning",
    ),
    "investment_banking_analyst": (
        "investment banking", "investment banker", "mergers and acquisitions", "m a",
        "capital markets", "leveraged finance",
    ),
    "investment_analyst": (
        "investment intern", "investment associate", "private equity", "venture capital",
        "equity research", "asset management", "wealth management", "portfolio analyst",
        "hedge fund",
    ),
    "risk_analyst": (
        "risk intern", "risk management", "credit analyst", "credit risk", "underwriter",
        "underwriting",
    ),
    "actuary": ("actuarial", "actuarial analyst", "actuarial intern"),
    "accountant": (
        "payment posting specialist", "collections representative",
        "collection representative", "billing analyst",
        "accounting intern", "accounting associate", "accounting analyst", "staff accountant",
        "cpa", "bookkeeper", "auditor", "audit associate", "tax associate", "audit intern",
        "tax intern", "audit associate intern", "tax preparer", "tax analyst", "tax professional",
        "tax specialist", "accounts payable", "accounts receivable", "accounting clerk",
        "accounting assistant", "accounting specialist", "billing specialist",
        "billing coordinator", "collections specialist", "bookkeeping",
    ),
    "marketing_specialist": (
        "marketing coordinator", "marketing manager", "marketing associate", "marketing intern",
        "marketing analyst", "product marketing", "growth marketing", "digital marketing",
        "content marketing", "brand manager", "social media manager", "seo specialist",
        "social media intern", "social media coordinator", "social media specialist",
        "copywriter", "content writer", "media planning", "media planner", "media buyer",
        "communications intern", "communications specialist", "public relations",
        "video buyer", "developer community", "marketing representative", "marketing assistant",
        "social media", "demand gen", "demand generation", "communications associate", "communications coordinator",
    ),
    "sales_representative": (
        "account development representative", "salesperson",
        "enterprise development representative", "lead generator", "lead generators",
        "retail sales representative", "rsr", "counter sales", "commercial specialist",
        "brand expert",
        "sales rep", "sales associate", "sales intern", "sales manager", "sales specialist",
        "sales development", "sdr", "bdr", "inside sales", "account executive", "account manager",
        "business developer", "business development", "software sales", "technical sales",
        "partnerships intern", "partnerships associate", "partnership intern",
        "partnership associate", "sales partner", "sales consultant",
        "sales advisor", "sales agent", "sales executive", "sales professional", "sales assistant",
        "sales coordinator", "sales expert", "sales support", "sales trainee", "sales analyst",
        "sales lead", "sales design consultant", "field sales", "outside sales", "retail sales",
        "customer sales", "insurance sales", "service sales", "expert sales", "account representative",
        "design consultant", "account coordinator", "brand ambassador", "sales operations",
        "commission sales", "sales customer service", "appointment setter", "telemarketer",
    ),
    "recruiter": (
        "recruiting coordinator", "recruiting intern", "talent acquisition", "talent partner",
        "sourcer", "recruiting associate",
    ),
    "hr_specialist": (
        "learning and development manager", "employment specialist", "onboarding coordinator",
        "hr intern", "hr coordinator", "hr generalist", "hr associate",
        "human resources intern", "human resources assistant", "human resources coordinator",
        "people operations", "people partner", "total rewards",
        "talent scientist", "hr assistant",
    ),
    # healthcare
    "nurse": ("registered nurse", "rn", "lpn", "nurse practitioner"),
    "psychologist": ("psychology", "clinical psychologist", "school psychologist"),
    "clinician": (
        "behavior technician", "surgeon", "respiratory therapy",
        "therapist", "counselor", "physician assistant", "occupational therapist",
        "physical therapist", "physician",
    ),
    # education
    "teacher": ("teaching assistant", "teaching fellow", "tutor", "instructor", "educator",
        "teacher assistant", "paraprofessional", "professor", "lecturer", "early childhood"),
    # retail and real estate
    "store_manager": (
        "assistant store manager", "retail manager", "retail store manager", "shop manager",
        "store supervisor", "assistant manager retail", "store lead",
    ),
    "real_estate_agent": (
        "realtor", "real estate associate", "real estate salesperson", "real estate broker",
        "leasing agent", "leasing consultant", "leasing professional",
    ),
    # every other field
    "customer_service_representative": (
        "csr", "concierge", "parking ambassador", "live chat agent", "member advisor",
        "member experience representative", "member specialist",
        "at your service center associate", "inbound monitoring representative",
        "reservation manager", "branch ambassador", "valet attendant",
        "customer service", "customer services",
        "client service", "client services",
        "client support", "call center",
        "contact center", "customer advisor", "customer assistant", "customer accounts advisor",
        "customer associate", "customer representative", "guest service", "guest services",
        "guest experience", "guest advocate", "member service", "member services",
        "service representative", "service associate", "service advisor", "service agent",
        "services representative", "services associate", "service specialist", "services specialist",
        "service coordinator", "services coordinator",
        "service desk associate",
    ),
    "administrative_assistant": (
        "virtual assistant", "department assistant", "records coordinator",
        "records specialist", "workplace coordinator",
        "administrative support", "administrative specialist",
        "administrative coordinator", "admin assistant", "executive assistant", "office assistant",
        "office manager", "office administrator", "office coordinator", "office clerk",
        "receptionist", "secretary", "front desk", "data entry", "personal assistant",
        "support assistant", "operations assistant", "records clerk",
    ),
    "team_manager": (
        "management trainee", "assistant manager", "shift leader", "shift lead",
        "shift supervisor", "shift manager", "team leader", "team lead", "general manager",
        "associate manager", "manager in training", "manager trainee", "branch manager",
        "department manager", "department supervisor", "operations manager", "management associate",
        "management intern", "management development program", "operations supervisor",
        "restaurant manager", "district manager",
    ),
    "consultant": (
        "management consultant", "associate consultant", "consulting analyst",
        "strategy consultant",
    ),
    "attorney": ("lawyer", "counsel", "law clerk", "associate attorney", "judicial law clerk", "litigation associate"),
    "paralegal": (
        "legal assistant", "legal intern", "legal secretary", "legal specialist",
        "contracts administrator", "contract administrator", "law intern",
        "legal administrative assistant",
    ),
    "compliance_specialist": (
        "compliance analyst", "compliance associate", "compliance officer", "compliance intern",
        "compliance coordinator", "regulatory affairs", "regulatory compliance",
        "regulatory analyst", "regulatory intern",
    ),
    "policy_analyst": (
        "public policy", "policy intern", "government affairs",
        "government relations", "public affairs", "public administration",
    ),
    "financial_advisor": (
        "financial adviser", "financial representative", "financial services representative",
        "financial service representative", "financial consultant", "wealth advisor",
        "financial professional", "financial services professional", "financial planner",
    ),
    "bank_teller": (
        "loan specialist", "loan processor", "loan assistant", "universal associate",
        "teller", "personal banker", "personal banking associate",
        "relationship banker", "universal banker", "retail banker", "branch associate",
        "banking associate",
    ),
    "insurance_agent": (
        "insurance advisor", "insurance representative", "claims adjuster",
        "claims representative", "agent team member", "agent apprentice", "agent trainee",
    ),
    "it_support_specialist": (
        "it associate", "it end user services",
        "it support", "help desk", "helpdesk", "service desk", "service desk analyst",
        "desktop support", "technical support", "tech support", "it technician",
        "it support technician", "it specialist", "it intern", "it analyst",
        "technical support specialist", "support technician",
        "desktop technician", "it support specialist", "deskside support", "support analyst",
        "it operations", "it administrator", "data center technician", "help desk technician",
    ),
    "technician": (
        "auto technician", "automotive technician", "automotive detailer", "detailer trainee",
        "carpenter", "shipfitter", "pipe fitter", "pipefitter", "lineman", "painter",
        "foreman",
        "mechanic", "electrician", "installer", "welder", "machinist", "assembler",
        "machine operator", "production associate", "production operator",
        "plumber", "hvac", "field service", "field services",
        "parts specialist", "production worker",
    ),
    "healthcare_assistant": (
        "medical assistant",
        "patient service representative", "patient services representative",
        "patient coordinator", "patient service associate", "patient service specialist",
        "patient service coordinator", "patient care technician",
        "optical assistant", "optician", "unit secretary", "dental assistant",
        "dental office manager", "pharmacy technician", "pharmacist", "caregiver",
        "medical receptionist", "medical records", "medical secretary", "phlebotomist", "cna",
        "home health aide", "care coordinator",
        "health unit coordinator", "laboratory technician", "dispenser",
        "clinical research coordinator", "medical office assistant",
    ),
    "social_worker": (
        "social work", "clinical social work", "clinical social worker",
        "case manager", "social services", "case worker", "caseworker",
        "direct support professional", "youth counselor", "community outreach",
        "youth worker", "residential counselor",
    ),
    "writer_editor": (
        "writer", "editor", "editorial", "journalist", "reporter", "journalism",
        "technical writer", "technical writing", "proofreader",
    ),
    "media_producer": (
        "environment artist", "concept artist", "character artist", "texture artist",
        "art director", "creative producer", "stagehand",
        "video editor", "video producer", "videographer", "photographer",
        "video production", "media production", "production assistant", "animator",
        "video intern", "content creator", "production intern",
    ),
    "event_planner": (
        "event coordinator", "events coordinator", "event intern", "events intern",
        "event manager", "event specialist", "event assistant", "event planning", "events manager",
        "events assistant",
    ),
    "property_manager": (
        "community associate", "community assistant", "property administrator",
        "community manager", "assistant community manager", "assistant property manager",
        "self storage manager", "storage manager",
        "customer service self storage manager", "customer service self storage",
        "leasing manager", "facilities coordinator",
    ),
    "retail_associate": (
        "retail sales associate", "retail customer service", "retail service",
        "retail service specialist", "retail customer service associate", "retail merchandiser",
        "seasonal associate", "cashier", "merchandiser", "key holder",
        "keyholder", "beauty advisor", "beauty consultant", "stylist", "selling associate",
        "store associate", "general merchandise", "merchandise associate", "fashion associate",
        "personal shopper", "remodel associate", "overnight associate", "visual merchandiser",
        "seasonal task associate", "sales floor", "stocker", "stock associate", "sleep expert",
        "sleep expert sales", "seasonal sales associate", "experience associate", "lot associate",
        "retail sales consultant",
    ),
    "food_service_worker": (
        "hostess", "produce associate", "produce manager", "busser",
        "barista", "cook", "crew member", "restaurant crew", "restaurant team member",
        "food service", "deli", "bakery", "kitchen", "dishwasher", "bartender", "chef",
        "dairy frozen", "produce clerk", "meat cutter", "grocery clerk", "delivery driver",
        "guest service specialist", "sandwich artist",
    ),
    "warehouse_associate": (
        "delivery specialist", "material handler", "picker packer",
        "forklift", "forklift operator", "package handler",
        "distribution center", "warehouse worker", "shipping clerk", "dispatcher",
    ),
    "security_guard": ("security officer", "loss prevention", "asset protection"),
}
# Phrases that look like a role and aren't, as words to pass over: an alias
# that tags nothing. "UIUC Research Park" is a place, "Hardware-In-The-Loop" a
# kind of testing, "(Embedded Science Team)" a team name, and a bank's
# "Infrastructure M&A" or "Infrastructure Finance" a deal group.
NOT_ROLES = (
    "ai data rater", "team member", "team members",
    "research park", "hardware in the loop", "embedded science",
    "infrastructure m a", "infrastructure advisory", "infrastructure finance",
    "infrastructure investment", "infrastructure investing", "asset health", "financial aid",
    "switch architecture", "enterprise architecture", "data architecture", "software architecture",
    "system architecture", "systems architecture", "technology architecture",
    "network architecture", "security architecture", "solution architecture",
    "solutions architecture", "computer architecture", "cloud architecture",
)

FIELDS: dict[str, tuple[str, ...]] = {
    "accountant": (
        "assurance", "ar ap", "billing", "collector", "collections", "invoicing", "cash posting",
        "payment posting",
        "accounting", "payroll", "tax", "audit",
    ),
    "administrative_assistant": ("administrative", "office"),
    "consultant": ("consulting", "advisory"),
    "customer_service_representative": (
        "member", "reservation", "valet", "doorperson", "bell person",
        "ticket seller",
        "customer", "client", "guest", "support",
    ),
    "financial_analyst": (
        "credit", "budget", "retirement plan", "trading", "loan", "loans",
        "finance", "financial",
    ),
    "bank_teller": (
        "mortgage", "lending", "branch",
        "personal banking", "banker",
    ),
    "food_service_worker": (
        "produce", "bar", "concession", "arby s", "wendy s", "cheesemonger",
        "grocery", "meat", "food", "restaurant", "server", "culinary", "beverage",
    ),
    "healthcare_assistant": (
        "medicaid", "clinic", "radiology", "lvn", "optometric", "perioperative",
        "respiratory", "pathology", "behavioral", "veterinary", "pharmacokinetics",
        "healthcare", "health", "patient", "pharmacy", "medical", "clinical", "dental", "optical",
    ),
    "hr_specialist": (
        "talent", "workforce", "people and culture", "personnel", "learning and development",
        "employee benefits", "onboarding",
        "hr", "human resources", "human resource", "recruiting", "recruitment",
    ),
    "insurance_agent": (
        "insurance", "claim", "workers compensation", "reinsurance",
        "claims",
    ),
    "media_producer": (
        "audiovisual", "studio", "performing arts", "a v crew", "photo",
        "music", "film", "broadcast", "animation", "producer", "video", "media",
    ),
    "event_planner": ("event", "events", "hospitality", "catering"),
    "marketing_specialist": (
        "influencer", "campaign", "pr", "marcom", "marketer", "audience", "seo",
        "content", "ecommerce", "community engagement", "growth associate",
        "marketing", "communications",
    ),
    "operations_analyst": (
        "strategy", "strategist", "deployment specialist",
        "operations",
    ),
    "property_manager": (
        "leasing", "housing", "property",
        "property management", "self storage",
    ),
    "social_worker": (
        "outreach", "human services",
        "child care", "childcare",
    ),
    "compliance_specialist": (
        "licensing", "credentialing",
        "compliance", "regulatory",
    ),
    "paralegal": ("legal", "contracts"),
    "policy_analyst": (
        "advocacy", "political affairs",
        "policy", "legislative",
    ),
    "retail_associate": (
        "jewelry", "key carrier", "scan coordinator", "scanner", "car wash", "gas station",
        "cart associate", "pricer", "stock", "stocking", "estores",
        "retail", "store", "merchandising", "beauty", "merchandise", "clerk",
    ),
    "sales_representative": (
        "lead generation", "account management", "key accounts", "strategic accounts",
        "home theater", "revenue enablement", "showroom", "partnerships", "gtm",
        "sales", "selling",
    ),
    "supply_chain_analyst": (
        "freight", "commodity", "buying", "material analyst",
        "supply chain", "logistics", "inventory",
    ),
    "teacher": (
        "classroom", "instructional", "trainer",
        "education", "teaching", "academic",
    ),
    "technician": (
        "automotive parts", "auto body", "entry level production", "production utility", "assembly", "assembling", "welding",
        "machine trainee", "fitter", "sprinkler",
        "maintenance", "apprentice", "operator", "inspector", "repair", "installation",
    ),
    "warehouse_associate": (
        "warehouse", "shipping", "receiving", "fulfillment", "driver", "delivery",
    ),
    "software_engineer": (
        "programming", "application development", "web applications", "mobile applications",
        "middleware",
    ),
    "ai_ml_engineer": (
        "generative modeling", "super intelligence",
    ),
    "security_engineer": (
        "cyber",
    ),
    "infrastructure_engineer": (
        "network system",
    ),
    "quality_engineer": (
        "quality",
    ),
    "aerospace_engineer": (
        "aviation", "space systems", "payloads",
    ),
    "civil_engineer": (
        "land site development", "land development", "public works", "hydrology", "wastewater", "transportation",
        "traffic", "tunnel",
    ),
    "general_engineer": (
        "cad", "drafter", "drafting", "autocad", "optics", "fiber optics", "quantum",
        "photonic", "semiconductor", "electronic", "electronics", "materials science",
        "power distribution", "automation", "tooling",
    ),
    "construction_manager": (
        "construction", "estimator", "estimating", "superintendent", "site manager",
        "project controls",
    ),
    "environmental_specialist": (
        "environmental", "ehs", "eh s", "hse", "sustainability", "safety", "climate",
        "renewable energy", "clean energy", "emergency management",
    ),
    "data_scientist": (
        "statistics", "econometrics",
    ),
    "data_analyst": (
        "gis", "geographical information system", "data management", "forecasting",
        "consumer insights",
    ),
    "research_scientist": (
        "laboratory", "agronomy", "biology", "genomics", "physics",
    ),
    "product_manager": (
        "product intern", "product innovation",
    ),
    "graphic_designer": (
        "design intern", "digital visualization", "interiors", "creative",
    ),
    "investment_analyst": (
        "wealth", "investment", "investments", "secondaries",
    ),
    "investment_banking_analyst": (
        "corporate development",
    ),
    "risk_analyst": (
        "risk",
    ),
    "real_estate_agent": (
        "real estate",
    ),
    "writer_editor": (
        "copywriting", "news",
    ),
    "it_support_specialist": (
        "information technology", "it",
    ),
}

# Words that say only roughly what the work is. Read last, when a title holds
# neither an alias nor a field: "Quality Analyst" is quality, "Analyst I" a
# business analyst.
BROAD: dict[str, tuple[str, ...]] = {
    "general_engineer": (
        "engineer", "technical", "tester",
    ),
    "business_analyst": (
        "analyst", "business", "commercial",
    ),
    "team_manager": (
        "manager", "supervisor", "management", "leadership development", "person in charge",
    ),
    "administrative_assistant": (
        "coordinator", "administrator", "assistant", "clerical", "admin", "processor",
        "scheduler", "scheduling",
    ),
    "technician": (
        "technician", "tech", "equipment", "plant",
    ),
    "it_support_specialist": (
        "technology", "technologist",
    ),
    "ai_ml_engineer": (
        "ai",
    ),
    "data_analyst": (
        "data",
    ),
    "research_scientist": (
        "science", "scientific", "lab", "r d",
    ),
    "customer_service_representative": ("attendant",),
    "food_service_worker": ("host",),
    "marketing_specialist": ("brand",),
    "supply_chain_analyst": ("planner",),
    "teacher": ("admissions",),
    "graphic_designer": (
        "designer", "design",
    ),
}

# The role of a job whose title says nothing of the work (categorize).
OTHER = "other"

# Roles whose title is the job itself, with any field words only saying which
# area it serves ("Product Manager, Machine Learning Platform"). When one
# matches, the other roles the title names are dropped.
OUTRIGHT = frozenset({
    "product_manager", "product_designer", "graphic_designer", "industrial_designer",
    "project_manager", "marketing_specialist", "sales_representative", "recruiter",
    "hr_specialist", "teacher", "store_manager", "real_estate_agent",
    "customer_service_representative", "administrative_assistant", "attorney",
    "paralegal", "financial_advisor", "bank_teller", "insurance_agent",
    "healthcare_assistant", "social_worker", "event_planner", "property_manager",
    "retail_associate", "food_service_worker", "security_guard",
})

# Typo correction in read_query. Words shorter than FUZZY_MIN_LENGTH are left
# as typed: at that length nearly everything is close to something ("ml" and
# "qa", "rn" and "rtl"), and the short ones that matter are abbreviations,
# which WORD_FORMS and the aliases spell out exactly. FUZZY_CUTOFF is
# difflib's ratio: 0.8 takes "engingger" to "engineer" (0.82).
FUZZY_MIN_LENGTH = 5
FUZZY_CUTOFF = 0.8

_WORD = re.compile(r"[a-z0-9]+")


def title_pattern(said: Iterable[str]) -> str:
    '''
    a Postgres regular expression (for ~*) finding these words, in this
    order, as whole words in a title, each in any spelling WORD_FORMS gives
    it: ("software", "engineer") finds "Embedded Software Engineering" and
    "SW-Engineers". Words, not stems: the english stemmer makes "developer"
    and "development" one lexeme, which WORD_FORMS keeps apart on purpose.
    Nothing or punctuation may come between two words, so a run that is one
    word in a title ("fullstack", "frontend") is found too. Words are letters
    and digits only (raw_words), so none needs escaping
    '''
    def spellings(w: str) -> str:
        return "|".join([w, *(raw for raw, form in WORD_FORMS.items() if form == w)])
    return r"\m" + r"\W*".join(f"(?:{spellings(w)})" for w in said) + r"\M"


def raw_words(text: str) -> list[str]:
    '''
    accents and case folded, then runs of letters and digits
    '''
    folded = unicodedata.normalize("NFKD", text)
    folded = "".join(c for c in folded if not unicodedata.combining(c)).casefold()
    return _WORD.findall(folded)


def raw_word_spans(text: str) -> list[tuple[int, int]]:
    '''
    where each of raw_words' words stands in text as typed, start and end.
    Folded a character at a time, which folds the same as the whole text at
    once, so each folded character keeps the place it came from
    '''
    folded: list[str] = []
    origin: list[int] = []   # folded index -> text index
    for i, c in enumerate(text):
        f = "".join(x for x in unicodedata.normalize("NFKD", c) if not unicodedata.combining(x))
        for x in f.casefold():
            folded.append(x)
            origin.append(i)
    return [(origin[m.start()], origin[m.end() - 1] + 1) for m in _WORD.finditer("".join(folded))]


def words(text: str) -> list[str]:
    '''
    the form every title, query and alias is compared in
    '''
    return [w for raw in raw_words(text) for w in WORD_FORMS.get(raw, raw).split()]


@dataclass(frozen=True)
class QueryRoles:
    roles: frozenset[str]
    # The words of the query no role used, as typed (folded): what keyword and
    # company search look for. "swe intern stripe" leaves ("intern", "stripe").
    rest: tuple[str, ...]
    # Each role, the phrases that named it, corrected and in their word forms:
    # "sofware enginer" gives {"software_engineer": (("software", "engineer"),)}.
    # Search matches a title saying them (title_pattern) as well as the tag,
    # so a job tagged with another role for the same words ("Embedded
    # Software Engineer" is embedded_engineer) is still found.
    said: Mapping[str, tuple[tuple[str, ...], ...]] = field(default_factory=dict)


class RoleResolver:
    '''
    roles: the job_roles the database holds, slug mapped to name. Each name is
    an alias of its own role. An alias, or an OUTRIGHT entry, for a slug not
    among them is a ValueError: the import fails rather than write a tag the
    foreign key rejects.
    '''

    def __init__(
        self,
        roles: Mapping[str, str],
        aliases: Mapping[str, Iterable[str]] = ALIASES,
        outright: Iterable[str] = OUTRIGHT,
        not_roles: Iterable[str] = NOT_ROLES,
        fields: Mapping[str, Iterable[str]] = FIELDS,
        broad: Mapping[str, Iterable[str]] = BROAD,
    ):
        unknown = (set(aliases) | set(outright)) - set(roles)
        if unknown:
            raise ValueError(f"role aliases name slugs job_roles doesn't hold: {sorted(unknown)}")
        self._outright = frozenset(outright)
        self._fields, self._broad = (
            {slug: tuple(" ".join(words(w)) for w in named) for slug, named in tier.items() if slug in roles}
            for tier in (fields, broad)
        )
        self._other = frozenset({OTHER}) & set(roles)

        # words -> slug, or "" for a phrase that is no role (NOT_ROLES)
        self._phrases: dict[tuple[str, ...], str] = {}
        entries = [(slug, phrase) for slug, name in roles.items() if slug != OTHER
                   for phrase in (name, *aliases.get(slug, ()))]
        entries += [("", phrase) for phrase in not_roles]
        for slug, phrase in entries:
            key = tuple(words(phrase))
            if not key:
                raise ValueError(f"alias {phrase!r} of {slug or 'NOT_ROLES'} has no words")
            owner = self._phrases.setdefault(key, slug)
            if owner != slug:
                raise ValueError(
                    f"{' '.join(key)!r} is claimed by both {owner or 'NOT_ROLES'} "
                    f"and {slug or 'NOT_ROLES'}"
                )
        self._not_roles = tuple(" ".join(key) for key, slug in self._phrases.items() if not slug)
        self._longest = max(map(len, self._phrases), default=0)
        # what a typed word may be corrected to: any word of a phrase, or a
        # WORD_FORMS spelling, which the forms then normalize as usual
        self._known = frozenset(w for key in self._phrases for w in key) | set(WORD_FORMS)
        self._known_list = sorted(self._known)

    def _walk(self, ws: list[str]) -> list[tuple[str, range]]:
        '''
        each alias found: its role, and the positions in ws it used. A role
        dropped for an OUTRIGHT one gives its words back, so a search for
        "software recruiter" still looks for "software"
        '''
        matches: list[tuple[str, range]] = []
        i = 0
        while i < len(ws):
            for n in range(min(self._longest, len(ws) - i), 0, -1):
                slug = self._phrases.get(tuple(ws[i:i + n]))
                if slug is not None:
                    if slug:   # "" passes over a NOT_ROLES phrase, words unused
                        matches.append((slug, range(i, i + n)))
                    i += n
                    break
            else:
                i += 1
        if any(slug in self._outright for slug, _ in matches):
            matches = [m for m in matches if m[0] in self._outright]
        return matches

    def resolve(self, title: str) -> frozenset[str]:
        '''
        the roles a job title names; empty when it names none
        '''
        ws = words(title)
        if named := frozenset(slug for slug, _ in self._walk(ws)):
            return named
        text = f" {' '.join(ws)} "
        for phrase in self._not_roles:
            text = text.replace(f" {phrase} ", " | ")
        for tier in (self._fields, self._broad):
            if found := frozenset(
                slug for slug, named in tier.items() if any(f" {w} " in text for w in named)
            ):
                return found
        return frozenset()

    def categorize(self, title: str) -> frozenset[str]:
        '''
        the roles a job is filed under: those its title names, else OTHER, so
        every job has one
        '''
        return self.resolve(title) or self._other

    def _correct(self, raw: str) -> str:
        '''
        a typed word in no alias, as the nearest word that is; unchanged when
        it is known, short, or close to nothing
        '''
        if raw in self._known or len(raw) < FUZZY_MIN_LENGTH:
            return raw
        close = difflib.get_close_matches(raw, self._known_list, n=1, cutoff=FUZZY_CUTOFF)
        return close[0] if close else raw

    def read_query(self, text: str) -> QueryRoles:
        '''
        the roles a search names, and the words left for keyword search. A
        corrected word that ends up in no alias is left in rest as typed, so
        a company or keyword that happens to look like an alias word
        ("scale" is close to "sales") is still searched for
        '''
        raws = raw_words(text)
        ws: list[str] = []
        origin: list[int] = []   # ws index -> the raw word it came from
        for r, raw in enumerate(raws):
            known = self._correct(raw)
            for w in WORD_FORMS.get(known, known).split():
                ws.append(w)
                origin.append(r)
        matches = self._walk(ws)
        said: dict[str, tuple[tuple[str, ...], ...]] = {}
        for slug, span in matches:
            # a role named twice ("swe software") is two phrases, not one
            said[slug] = (*said.get(slug, ()), tuple(ws[i] for i in span))
        used_raw = {origin[i] for _, span in matches for i in span}
        return QueryRoles(
            frozenset(said),
            tuple(w for r, w in enumerate(raws) if r not in used_raw),
            said,
        )
