# Categories, specialties and stage

Which postings the shortlist keeps, how a title gets its categories and
specialties, and why. Reached from `../CLAUDE.md`, "Filter changes need a real
title". The code is `workit_scraper/shortlist.py`; every case in
`tests/test_shortlist.py` was seen on a live board.

## The stage decides; the field only files

HireLoop keeps every early-career posting from the last two weeks
(`shortlist.recent`), whatever the field. The stage words
are the filter, and the field files the posting.

- Fields once held off are categories: `law`, `consulting`, `support`, `arts`,
  `policy`, `education`, in the same places in `CATEGORIES` so a title files where
  it used to be dropped.
- A title naming no field ("Engineering Intern", "Summer Intern") is `other`. So is
  the old never list (`OUTSIDE_FIELDS`: trades, operators, technicians, drafters,
  medicine, a hotel's kitchen and front desk). It is checked first, so "Robotics
  Data Operator Intern" is `other`, never `hardware`.
- "trainee" (`NEW_GRAD`) and "rotational program" (`PROGRAM`, so a program's
  manager stays dropped) are stage words. A word joins the stage words only when
  every live title it matched was early career.
- "Level I", "Associate" and "Analyst" are **not** stage words: many are entry
  level, many ask for experience, and "UK&I" matched "I". Instead, a title with no
  stage word is kept when its description states 0 or 1 years
  (`classify_with_description`, with `details.min_years` as the authority and
  `EARLY_EXPERIENCE` as fallback). That works only where the list sends
  descriptions (Ashby, Lever, Recruitee, Pinpoint, TikTok, Jibe); widening it to the other
  systems needs a page read per posting (`coverage.md`).
- "Fellow" and "resident" matched only coaching jobs.
- **Cost:** a board with any kept posting is read every run, and each newly kept
  posting's page is read once. The first run after widening the net counts newly
  kept roles on already-read boards as "new today" once.
- The backend ignores these categories (it tags from the title with its own role
  list), so a loose category costs only the scraper page's chips. Its role filter
  finds a new field's jobs only once `job_roles` has aliases for it.

## The stage (`stage`)

- A bank's or fund's "Summer Analyst" (both words) and a working student
  ("Working Student", "Werkstudent", "Student Worker") are internships.
- **A manager or a lead is senior** unless the title says the person is junior or
  a student ("Junior Account Manager", "Sales Partner Manager Intern").
- **Who a role recruits is not its stage** (`AUDIENCE`): "University Recruiter" is
  a recruiter. A recruiter is kept only when the title says the person is junior
  or a student (`Stage.personal`). A year after "campus recruitment" makes it a
  program's name.
- **Where a role is, is not its stage** (`PLACE`): "Retail Sales Associate,
  University Village".
- `SENIOR` beats the stage.

## Categories: the first discipline the title names

The categories are `software`, `data_ai`, `hardware`, `quant`, `product`,
`engineering` (civil, mechanical, manufacturing, aerospace and every other degree
outside software and hardware), `business`, `finance`, `marketing`, `sales`, `hr`,
`design`, plus the six above and `other`. `CATEGORY_TAGS` is their order on the
page. **`CATEGORIES` is first match wins, and the order is the decision:**

1. **Job names first**, whatever they are about: a recruiter (`HR`), law, selling
   (`SALES`), a designer (`DESIGN`), program or project management and business
   analysis (`PROJECTS`, business). "Campus Recruiter, Machine Learning" recruits.
2. **Technical disciplines, most specific first:** `QUANT`, `PRODUCT`, data and AI
   (ML outranks what it runs on), `EMBEDDED` (hardware, ahead of software),
   `SOFTWARE`'s own words, consulting, `SECURITY_IT` (software), `SUPPORT` (after
   IT, so a help desk is IT; ahead of hardware), `SUPPLY` (business; ahead of
   hardware), `HARDWARE_JOB`, `ENGINEERING`, then the rest of `HARDWARE`.
   Engineering ranks ahead of hardware (a thermal simulation engineer, an
   electrical engineer for buildings) and behind software ("Software Engineering
   Intern, 3D & Manufacturing Applications" writes software).
3. **Business disciplines:** `PARTNERS`, support and compliance, `FINANCE`,
   `MARKETING`, `BUSINESS`, then arts, policy and teaching.
4. **Modifiers, which only name a job nothing else does:** software's generic words
   ("web", "platform", a language), robotics (hardware), "AI" (data), "trading"
   (quant), engineering named by what it does ("Systems Engineer"), and business's
   "operations", "strategy", "analyst", never on an engineer's or scientist's title.

**A second category only for engineering jobs that are two at once** (`SECOND`): an
ML, AI or data engineer is data and software; a firmware or embedded engineer is
hardware and software; a quant developer is quant and software. A research
engineer, data scientist or analyst is one category. Weak words never add one.

**Specialties** (`SPECIALTIES`) are named in the title within a category the role
has, zero or more: software has `software/security`; data and AI has `ml`,
`data_science`, `analytics`, `data_engineering`; engineering has `civil`,
`mechanical`, `manufacturing`, `aerospace`.

## Decisions that look wrong but are not

- Firmware and embedded are hardware (and software too). Data engineers and data
  analysts are data, not software. Forward deployed engineers are software.
- Solutions engineers sell. Product designers are design. "Trading Operations" is
  business.
- A bare "Product Intern" and "Product Engineer" are dropped: software at one
  company, consumer goods at the next.
- **`engineer` alone is not a signal**; do not reinstate it.
- Known accepted misses: a "Systems Engineer" at a trading firm is an IT job read
  as engineering; a bare "Electrical Engineer Summer Intern" at an MEP firm reads
  as hardware; "AI Data Rater" reads as data.
- Each false positive found in review became a test (a "Privacy and Civil
  Liberties Software Engineer", a "Junior Video Buyer", a "Water Infrastructure
  Engineering Intern"). Add the next one the same way.
