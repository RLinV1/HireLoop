# Utils: the resume parser

Utility modules that are not models, routers or config. Routers and services
import them; models never do. Loaded on top of `../../CLAUDE.md`.

`resume_parser.py` is a pure-function heuristic parser. It turns extracted
resume text into a `ParsedResume` (`app/models/dto.py`). No I/O, no model: regex
and string splitting only, plus `ftfy` to repair mojibake.

The parser always runs, and it stays free. Every upload is read by the model
first and by this parser behind it (see "The model reads first"). The parser's
reading is what an upload saves when the model cannot read it.

## Tests first

`tests/test_resume_parser.py` runs fixtures in `tests/fixtures/*.txt`, each the
extracted text of a real resume layout (cut to start at the first section
header, no contact details). The heuristics interact: a fix for one layout has
broken another more than once. **When a resume parses wrong, add it as a fixture
with its expected output before you touch the parser.** The tests check that a
fixed layout stays fixed. Their expected output was written to match the parser,
so they measure no accuracy. The reading score (below) does.

## Pipeline

`raw_text` goes through `_clean_text`, then `_split_sections`, then a parser per
section, into `ParsedResume`.

1. **`_clean_text`**: `ftfy.fix_text`, bullet glyphs normalized to `*`, blank
   lines collapsed, two dates side by side with no dash ("Aug 2025  Current";
   a PDF font with no dash code loses it) joined with one, a numeric month ("06/2024") turned into its name, a
   one-year range ("Jun-Aug 2026") written out in full, and a range a narrow
   column wrapped ("Sep 2021 – Expected" / "Jun 2027") joined again.
2. **`_split_sections`**: `section_of` reads each line; a header starts a
   section that runs to the next header. No headers means `parse_resume`
   returns `None`. Two headers naming one section (Experience, then Research
   Experience) are joined in resume order.
3. **Section parsers** each return a list of the matching model, or `[]`.

## Section headers (`section_of`)

- **An unknown header is not a section.** Its text joins the section above it.
  That is why the header vocabulary is wide: career-center names for each bank
  section (Employment History and Internships are Experience; Volunteer
  Experience and Affiliations are Leadership; Core Competencies and Tools are
  Skills; Papers and Patents are publications).
- **A line ending in a full stop after a letter is no heading** (`heading_form`): a
  summary that wraps onto "internship." read as the Internships heading and lost
  its last word.
- **A header is a whole line** that `SECTION_RE` matches in full: terms joined
  by "&" or "and", maybe ending in one word. A bullet line is never a header.
- **Two words side by side with no "&" are one term only when `_TERM` lists
  them** ("Leadership Activities", "Campus Leadership"). Accepting any two terms
  in a row would let body lines ("Research Tools") read as headings.
- **Formats come off first**: a colon, a rule or dash, a leading symbol or
  number, spaced letters ("E X P E R I E N C E"), a slash for "&".
- **The first term decides** (`_section_name`, `_SECTION_WORDS`): "Experience &
  Leadership" is Experience. Within a term the check order is publications,
  projects, leadership, awards, certifications, education ("Coursework" holds
  "work"), experience, skills.
- **A heading the bank has no section for is kept** (Summary, Qualifications,
  Interests, Additional Information, Other): `parse_resume` returns its lines as
  `ParsedResume.others`, and import saves a Lines custom section of that name
  (`../../../docs/custom_sections.md`). **References is the one it drops.**
  Wrapped lines join (`_plain_lines`).
- **A new header word goes into `_TERM` and `_SECTION_WORDS` together**, with a
  line in `HEADINGS` in `tests/test_resume_parser.py`, or into the learned labels
  below. `count_sections` uses `section_of` too, so a header word also changes
  which PDF extraction mode wins: run the fixtures.

### Learned headings

A heading the rules miss is looked up in `learned_headings.json`: labels a model
gave once. The rules always win. "none" keeps a line as body text; "other" makes
it a section import does not save. `app/scripts/label_resume_headings.py` asks an
OpenAI-compatible model to label the lines of
`../../data/resume_heading_candidates.txt` (50 a request; it needs its own
`GROQ_API_KEY`, so it is a maintainer tool, not part of running the app).

- **The candidates are a word list, never a resume.** A heading-shaped line on a
  resume can be a person's name or employer, and a resume must not be sent to a
  model unasked.
- **Never at upload.** The file is committed, so an upload calls no model for
  headings.
- **Review every label before committing.** A wrong label files a whole
  section's text in the wrong place (a model once put a capstone and
  conferences in Education). `test_every_learned_label_is_known_and_no_rule_names_its_heading`
  fails on an unknown label or a heading the rules have since learned.

## The header (`read_header`) and `services/header_fill.py`

`_split_sections` drops every line above the first heading. `read_header` reads
those lines, by rules alone and never by a model, so an upload can fill the
profile's empty fields.

- **Only a header near the top**: the lines above the first heading, when that
  heading is in the first `HEADER_LINES` (12) lines.
- A line splits at "|", "•", "·", a tab, a PDF gap or a spaced dash. Email,
  links and phone come out by pattern; the rest is a "City, ST" place or free
  text. The first line is the name and is skipped.
- **Phones and places are not US-only.** A phone is "+" and a country code with
  2-5 digit groups (8-15 digits), or the US forms. A PDF icon font draws "+" as
  a private-use glyph glued to the number; it is read as "+" only when 11+
  digits follow (a US number after an icon is never given a country code). A
  place outside the US is "City, Country", "City, Region" (both checked
  against `data/places.tsv` through `location_resolver.load_gazetteer`, so
  "Senior Engineer, Platform" is no place), "City, ON" (Canadian province) or
  "City NSW" (Australian state, no comma). It is kept as written.
- **A link cut at a hyphen by a line wrap** ("linkedin.com/in/x-" then "dev") is
  joined (`_join_wrapped_links`). A bare domain counts as a link on the usual
  endings and on a country ending ("name.example.ca"). A lone "in" (the LinkedIn
  icon's letters) is no free text.
- Links: linkedin.com is LinkedIn, github.com is GitHub, any other is `links`.
- **Free text is a short phrase, never a sentence** (8 words, 60 characters, no
  final full stop). "U.S. Citizen" is never taken: Application Questions owns it.
- **Upload fills only empty fields and never overwrites a value.** A different
  value is an offer the upload's note shows. The email fills `contact_email`
  unless it is the sign-in email. A link that is neither LinkedIn nor GitHub
  takes Portfolio, then Other Link, then the Additional line. Free text joins the
  Additional line (100 characters). Every value passes My Profile's own check
  first. Result: `ImportResult.header`. Tests: `tests/test_resume_header.py`.

## Entries

- **`_split_entries`** (education, experience, projects): a date-bearing non-bullet
  line is an anchor, and the non-date lines just above it are the entry's header.
  Full date ranges and `Expected` dates always anchor. A bare date ("May 2025")
  anchors only if `_is_header_line` says the line starts uppercase, so a wrapped
  line like "completing the rollout by May 2025" does not split an entry.
- **Experience layout** is detected per entry (`_parse_experience`): a bare date
  line means Title / Company / Dates above; a pipe means `Title | Company` or
  reverse (`ROLE_KEYWORDS` decides); a role keyword on the line after the date
  means Company+Date / Title+Location; a one-line `Company - Title - Dates` needs
  the role keyword on exactly one side (`_split_dash_title_company`); a
  `Title  Dates` line over a `Company  City, ST` line (Jake's template, most
  HTML and Word resumes) is Title+Date / Company+Location (`_org_below`; the
  section's entries then have no header lines above their dates); a place
  alone on a line (`Title / Company / Location / Dates` from a Word table, or
  under a `Company | Title | Dates` line) is the location; `Title, Company —
  City, ST` over a dates line splits at the comma (`_title_comma_company`,
  only with the place, so "Software Engineer, Backend" stays whole; the employer
  is the last part, so "Intern, Firmware, Siemens AG, Munich, Germany" is title
  "Intern, Firmware"); default
  is Company / Title+Date / bullets. **A date line that says the entry on its own
  has no header above it** (`_entry_in_one_line`): "Company, City  Dates" over a
  short role line, or "Treasurer, Robotics Club  Dates" (`_role_comma_org`: a role,
  then a group of two words or more, no place). Where the section's bullets carry
  no glyph, the line above such a date line is the last bullet of the entry before;
  it used to become the company. "Remote" after a comma is a location. `ROLE_KEYWORDS` holds job title words, a
  club's roles (Treasurer, Captain, Founder, Volunteer) and roles outside tech
  (Teacher, Nurse, Professor, Accountant).
- **Dates on the left** ("Aug. 2025 - Current  Title, Company"; a range, an
  Expected range or a year at a line's start after a PDF gap) are moved to the
  line's end (`_date_last`) in roles, schools, projects and awards, and the
  line holds its whole header, so the line above is the last bullet of the
  entry before (`_split_entries`). Only on those lines, `Title, Company`
  splits at the comma with no place needed (`_lead_title_company`; the role
  keyword says which side is the title). A place and the first bullet on one
  line ("Boston, MA  Built a ...") are the location and the bullet. A date
  column too narrow for "Sept. 2024 – Expected May  School" wraps the year to
  the next line; `_clean_text` puts it back.
- **`Title, Company` left of the dates** ("Machine Learning Intern, Northwind
  Analytics – Seattle, WA  Jun 2026 - Aug 2026", "Captain, Club Soccer  Dates")
  splits at the comma when the line held a place or the company is more than
  one word and has no role keyword (`_title_comma_org`); "Software Engineer,
  Backend" stays whole.
- **A role and its employer above a bare date line** also split at a PDF gap
  (`_gap_title_company`) or, when that line is the whole header, at the comma.
  Two groups after a role ("Research Assistant, Ruiz Lab, Lakeside University")
  are the employer only when the last names a school or hospital (`_role_groups`).
- **A season in brackets** ("(Summer 2024)") is a date only off a bullet's line, so
  a bullet keeps its words (`_SEASON_BRACKET_RE`).
- **Location** (`_extract_location`): "City, ST" at a line's end with a US code
  from `US_STATES`; first after a multi-space gap, then a 1-2 word city. After a
  gap a full state name, a Canadian province code or a country from `COUNTRIES`
  also works. Remote and Hybrid after a gap are a location, and so on a date
  line ("Remote | May 2026 – Aug 2026": a bar between place and dates is no
  text). A "Title — Company" line over such a date line splits like
  `_split_dash_title_company`.
  Without a gap, a two-word city whose first word follows "of" or is in
  capitals keeps that word in the name ("Institute of Technology Cambridge,
  MA", "MIT CSAIL Cambridge, MA").
  A first city word that ends an organization's name (`_ORG_END_WORDS`: College,
  Robotics, Lab, Pantry...) stays in the name too ("Eastgate College Albany, NY"),
  except a listed city ("College Station").
  **Without a gap, a one-word city before a country, a Canadian province, an
  Indian state or an Australian code also counts** ("Atlantic Retail Group Lisbon,
  Portugal", "Flipkart Bengaluru, Karnataka", "Harbour Bank Sydney NSW"; pass 3 of
  `_extract_location`): the designer-template and Google Docs exports join the
  company and its place with one space. A two-word city there stays in the name.
  Ceilings: without a gap US codes and the lists above only; a short country list; city names over two
  words ("New York City, NY") or with apostrophes ("O'Fallon") are missed.
- **Bullets** (`_bullets`): marked bullets join their PDF continuation lines; a
  line before the first marker becomes its own item. With no markers (the PDF drew
  shapes), a line that does not start lowercase after a line ending in a period
  starts a new item, and so does a line starting with a capital letter after a
  line that does not end mid-phrase (a comma, "and", "of", "to"...;
  `_MID_PHRASE_RE`): Chrome and Google Docs print an HTML list with no glyph
  and no full stops. A line starting with a digit still continues. A hyphen before a digit is a minus sign, not a marker. A
  project's line that is only its link is the project's `url`, not a bullet.
- **One word after a project's bar** ("Habit Garden | Swift") is its one tool; a
  phrase is a subtitle.
- **A project's year after its tools** ("Name | C++, Arduino  2023", or glued to the last tool, a bar
  required) is its end date, year only. **A line that is only a domain**
  ("courseplanner.example.com") is the project's `url`.
- **A narrow column wraps text over lines.** A degree begun over a line
  ("B.S. in Computer" / "Engineering; GPA:") is joined to the line that ends
  its field (`_join_wrapped_degree`); a coursework list's next line with a
  comma continues it; a word a hyphen broke at a line's end is one word
  (`_wrap_join`: "no-" / "shows", but "front-" / "and back-end" keeps its
  hyphen); and where a date stands alone on a line ("May" / "2025"), an award
  runs to the line that ends in a year (`_join_wrapped_awards`).
- **A certification's own code is no issuer** (`_is_own_code`): "GIAC Security
  Essentials, GSEC" keeps the code when the name opens with a known issuer.
- **Certifications** are one per line (a PDF gap also splits the issuer); the issuer follows the last dash
  ("... Architect – Professional – Amazon Web Services"). With no dash or gap, the
  last comma splits when what follows is a short capitalized name with no digit
  (`_comma_issuer`: "CFA Level I, CFA Institute"). Awards split the same way
  ("NSF Graduate Research Fellowship, National Science Foundation").
  **A certification's bullet and date come off first** (`_cert_date`): a dash
  bullet then a PDF gap ("-  AWS Cloud Quest ... | January 2025") once read as
  a name of "-" with the whole line as its issuer. The date is the one it was
  earned (the first of "Jan 2024 – Jan 2026"), with "Issued"/"Expires" and a
  credential ID dropped; it lands in the bank as `end_month`. A pipe line is
  "Name | Issuer"; a level after a dash ("– Associate") stays in the name. With
  no issuer written, one is filled only when the name opens with the issuer's
  own name or mark (`_CERT_ISSUERS`: "AWS ..." is Amazon Web Services), never
  guessed from a topic. A line with no letter or digit is no certification.
- **A role's organization on its own line** under "Title  Dates", where the
  section's bullets carry no glyph, is read by its shape (`_name_like`): two to
  eight words, each capitalized but "of/and/the...", no digit. A bullet is a
  sentence and has lowercase words.
- **Leadership** reuses `_parse_experience` (`ParsedResume.leadership` holds
  `Experience`). **Awards** are one per line ("Award - Issuer  Date"; a PDF gap also splits the issuer); a lone year
  is January of it.
- **Research** (a lab role) is Experience. **Publications** are Projects, one per
  citation named by the whole citation (`_parse_publications`), with its link as
  `url`.

## Dates

Checked in priority order: `Expected Month Year` (also "Expected Graduation:",
"Anticipated Grad Date"), with a start before it ("Aug 2023 – Expected May 2027",
`EXPECTED_START_RE`), then `Month Year - Month Year` (or Present, Current,
Now), then a bare `Month Year` at a line's end, treated as an end date. The day
is always 1. Present, Current and Now store as `None`. Also read: a month ending
in a period ("Aug."), "to" as a range joiner, and a season (first month as a
start, last as an end) only where a date goes (a range, after "Expected", or alone
after a PDF gap at a line's end), never inside a sentence. A date given as a year
alone is January of it and marked `year_only`.

**Numeric and unusual dates are written out first, in `_clean_text`** (varied set,
2026-12-10), so every date rule above sees "Mar 2021": "03/2021" and "03.2021"; ISO
"2021-03" and "2021-03-15"; "01.02.2019" (day.month.year, the day dropped); a
private-use glyph (U+E000-F8FF) between two dates is a dash, since a designer
template's font has none ("Jul 2023 \ue089 Present"); "to date", "till date",
"heute", "bis heute", "today" and "ongoing" after a dash or "to" are Present. Every
pattern refuses a neighbouring digit, dot or hyphen, so "Python 3.10" and a phone
number stay. A narrow date column that wraps the end of a range after the line's own
text ("... | GPA  Sep 2022 – Expected Apr" / "3.8/4.0  2027") is joined back
(`_TAIL_RANGE_WRAP_RE`). Tests: `tests/test_resume_parser_varied_dates.py`.

## Education

- **A degree said only by its level is no degree name** (`is_degree_level`:
  "Bachelor's", "Doctorate"). Intake asks once which one.
- **The degree keeps its full name** ("Bachelor of Science", up to three
  capitalized words after "of") and an abbreviation keeps its last period
  ("B.S."). **`DEGREE_RE` ends in `(?!\w)`, never `\b`**, since no word boundary
  falls between "." and a following space, and abbreviated degrees lost their
  period. Read the degree with each "City, ST" out of the way.
- **Degrees read beyond "B.S."**: "(Hons)" stays in the degree ("BSc (Hons)";
  the honors line after the field is no field), "B.Tech"/"M.Tech", "Doctor of
  Philosophy" (or "Doctor of X", up to two words), "Certificate in X" (only
  with "in"; a bare "Certificate" is no degree) and "PhD Candidate, X"
  (`Candidate` and `Student` after a degree are skipped, not the field).
  Tests: `tests/test_resume_parser_degrees.py`, fixtures in
  `tests/fixtures/varied_degrees/`.
- **A school with no degree word** (a bootcamp: "Hack Reactor" over "Software
  Engineering Immersive") takes the first line that is not the school, a place,
  a date, a GPA, a bullet or a label as its field of study (`_program_name`).
- **A wrapped field is joined** when the line above ends in "and", "of", "&" or
  "for" ("B.Tech, Computer Science and" / "Engineering | CGPA 8.7/10"), or the
  next line opens with "and" ("... in Electrical Engineering" / "and Computer
  Science"). When a sidebar column put the dates on the degree line first
  ("... in Engineering  Sep 2017 – May 2021" / "Science"), the wrapped end goes
  in before the dates: an "and" phrase, or one capitalized word that is the
  entry's last line. A one-word wrap anywhere else is not joined.
- **The field after the degree** in every common form (`DEGREE_FIELD_RE`:
  "B.S. in X", "B.S., X", "B.S. Computer Science"). A date after a degree is no
  field. A specialization (`SPECIALIZATION_RE`), a minor (`MINOR_RE`) and honors
  after the major (`DEGREE_HONOR_RE`) stay in the field of study. The field ends
  at a PDF gap or "GPA". A gap beside "&", "and", "of" or "in" is no column
  break (`_JOINING_GAP_RE`): a Word PDF left one in a major, which lost its end.
- **A degree and its school on one line** ("Ph.D. in Chemistry, Lakeside
  University, 2021 – 2026") name the school by its comma field
  (`_school_beside_degree`), and that line starts its entry. A "College of ..."
  or "School of ..." field is part of the school above, not a school.
- **A degree line over its school** (`_school_under`) is a layout of the whole
  section: only when the first entry has it does a school line stay with the
  dates above it.
- **A graduation year alone** ("Harbor College, B.S., 2022", "Class of 2027") is
  written out as "Expected 2022" before entries split (`_year_expected`), and
  marked `year_only`. Never on an award's line: "Best Thesis, Harbor College
  (2019)" became a school.
- **Test a school's line with `_names_degree`, not `DEGREE_RE`**: the "MA" of
  "Harbor College, Boston, MA" is a master's degree to the regex.
- **Latin honors** go to `honors` when the field of study does not hold them. A
  "Study Abroad" line is a line of its school, never an entry.
- **"Dean's List" between bars** on a school's line is its honors (`_DEANS_LIST_RE`).
- **Coursework can follow the GPA on its line** (`_COURSEWORK_AFTER_RE`): a
  label with a colon after a "|", a ";" or a gap, up to the next "|".
- **The GPA is the cumulative one** (`gpa_matches`). A major's GPA stays a line of
  its own. `GPA_RE` reads the scale too.
- **A school's name a narrow column wrapped** ("University of New South" /
  "Wales") is one name: the school's first line with no place or date, a line of one
  or two capitalized words, then a degree line (`_join_wrapped_school`).
- **A school's entry starts at its name**: the lines above its dates run
  back to the nearest line naming a school (`_split_entries(school_first=True)`),
  so a degree wrapped over two lines keeps its school.
- **The school's place comes off its name** (`Education.location`). A dated
  degree line with no school under a school's entry takes that school's name. A
  school named on its own date line keeps its name (`_school_on_date_line`). A
  school keeps its start date. A dash-field line ("School - B.S. CS - May 2028 -
  GPA 3.7") takes every field before the first degree, date or GPA as the school.
- A long course list wraps mid-name: a line after a 60-character course line that
  does not end in a full stop continues it. A wrapped label ("Honors:") starts its
  own line (`_EDUCATION_LABEL_RE`).

## Projects and skills

- **Undated projects** split in `_split_undated_projects`: where bullets carry
  markers, a plain line is a new project when it holds a "|" or opens a new
  sentence after a finished bullet.
- **With no bullet markers a "Name | tools" line still opens a project**
  (`_split_undated_projects`; an HTML export has no glyphs and no full
  stops), and a dated "Name | tools  Dates" line holds its whole header, so the
  line above it stays the last bullet of the entry before (`_header_start`).
- **A project's date line names it** (`_split_entries(named_on_date_line=True)`):
  "Name | Subtitle  Dates" starts its entry, so the line above (the last bullet of
  the project before) is no header. With no bullet glyphs, a plain line holding a
  "|" starts the next undated project. A "Tech Stack:" line is tools even with one
  tool.
- **A project's year alone** after a PDF gap ("Name | Course Project  2023") is its
  end date, marked year only. **A line that is only a domain**
  ("courseplanner.example.com", `_BARE_LINK_RE`) is the project's `url`.
- **A project's tools** follow the last "|" as a comma list, sit in parentheses,
  or stand on their own line (`is_tools_line`: three short comma items or more, no
  full stop). They go to `Project.technologies`, which import saves as the
  project's `tools` (`bank_import._tools`: each clipped to 60 characters, once,
  at most 30, in the resume's spelling) and also adds as ungrouped skills. One
  phrase after the bar is a subtitle (the project's Context); with a subtitle and
  a list, only the list is tools (`split_tools`). A role's tools work the same way
  (`Experience.technologies`).
- **Skills a reading keeps** (`bank_import.skill_pairs`, both readings) are only
  those the skills catalog knows (`services/skill_catalog.py`, `data/skills.txt`):
  tools, languages, frameworks and hard skills with their spellings. Soft skills,
  qualifications and vague phrases are left out. The resume's spelling is kept,
  once per catalog skill. A real skill the catalog lacks is left out too: add its
  line to `data/skills.txt`.
- **Spoken languages are a Languages section, never skills**
  (`bank_import.with_languages`, `languages_entry`). The catalog keeps its
  "Spoken languages" lines so a posting's "Spanish" still matches as a keyword.
  A list splits one language a line; a sentence stays whole.
- **A skills line that ends in a comma** continues on the next line and keeps its
  group. **A skills list splits** at commas, semicolons, bars and bullets, never
  inside brackets (`_skill_items`); a short label before a spaced dash is the
  group.

## Clean-up

- A run of spaces inside a bullet is a PDF gap and becomes one space.
- `fix_symbols` runs on both readings: a ring after a number is a degree sign,
  `∼` becomes `~`. More glyphs count as bullets (`_BULLET_GLYPHS_RE`), but not
  "■" or "❖", which also mark headings.
- **Both readings end in `bank_import.tidy_drafts`**: a "|" spaced on both sides,
  each field's text where it belongs (`_split_fields`), and an entry the reading
  holds twice kept once.
- **`_split_fields` gives back a field another field's text was copied into**: a
  US place or country at the end of an organization or school title goes to the
  location; a role and its group on one title split at the comma (the side whose
  last word is a role is the title; "Software Engineer, Backend" at Google must
  not become "Backend, Google"); a project's subtitle becomes its Context; a
  title loses a sentence's full stop; a degree that repeats the major loses the
  repeat.

## Known ceilings

- Section headers must be standalone lines. Inline bold headers do not split.
- Entry boundaries depend on dates; a dateless entry merges into the previous one
  (except in Projects).
- A company line with no place, under a `Title  Dates` line, in a section
  whose bullets carry no glyph reads as a bullet unless it is title-case
  (`_name_like`); "Acme" alone (one word) or "Lakeside labs" still reads as one.
- Plain mode loses PDF gaps, so a sidebar resume's "Institute of Technology
  Cambridge, MA" keeps "Technology" with the place.
- `_is_header_line` needs an uppercase start, or a name such as "iBright" with a
  place after a gap (`_LOWERCASE_NAME_RE`). "eBay" with no place on its line is
  missed as the second or later entry: "iOS app ..." can open a wrapped bullet.
- Three columns, or a sidebar with no heading of its own, read across the page as before
  (`pdf_columns.by_columns` splits two columns only).
- No OCR: scanned images give no text.
- A PDF edited in a PDF editor reads out of order in plain mode (edited lines sit
  at the end of the content stream). Signs: an empty label or "•" line and lines
  ending in `\xa0`. Add the resume as a fixture first.

## The model reads first

Every upload is read by the model first, with this parser behind it
(`../../../docs/adr/0006-ai-reads-every-upload-with-the-parser-behind-it.md`).
`services/bank_import.py`'s `read_resume` sends the stored `raw_text` and the
`ModelReading` schema through `LLM.complete_json`, the seam that removes identity
data from every message. `services/resume_reading.py` decides whether a use is
left and counts it. The model comes from `get_reading_llm`
(`services/models.py`): the `SCOUT_*` chain with resume reading's own model
from Settings > AI Models first (any OpenAI-compatible endpoint,
`../../../scout/CLAUDE.md`).

- **This parser's reading is saved** when the user has no AI reading left today
  (`AI_PARSING_CAP`, 25 a day by default), the model fails, runs past its wait, answers in the
  wrong shape, or keeps no entry the text backs. **Each model in the chain gets
  `MODEL_TRY_SECONDS` (10) and the whole reading `MODEL_WAIT_SECONDS` (20)**, so a
  stalled model gives way to the next, not to the parser. **A long resume gets more
  time** (`extra_seconds`): 3.5 s per thousand characters sent per model, at least
  10 s and at most 30 s, and the whole reading the same time more (at most 40 s).
  **`RESUME_MODEL_WAIT_SCALE`** (setting, at most 30) multiplies every one of
  these waits: a local Ollama on a CPU needs minutes, and at 1 each of its
  readings ran out of time and saved the parser's. Unset, it is
  `LOCAL_WAIT_SCALE` (12) when the reading's first model is the stack's
  Ollama (`local_models.first_is_ollama`) and 1 otherwise, so Local AI reads
  with no setting. A 1 counts as unset, since the first `.env.example` wrote
  it into people's `.env`. qwen3.5:4b on a 4-core CPU took 54 s to over 60 s on a
  one-page resume (2026-12-12), so 6 lost one reading in two.
- **The model's reading is checked, never trusted.** `ModelReading` is loose so
  one odd field does not drop the reply (a `null` list is an empty one); each entry
  then passes the entry schema on its own (`model_drafts`), which clips text, drops
  an entry with no title and drops dates that do not fit. A reply that is not JSON
  or misses the shape raises `InvalidReply` and counts no use.
- **Every field must be on the resume** (`_backed`). A title, organization,
  location, degree, field, honor, bullet, course or skill the model wrote stays
  only when the resume backs it: every number in it is on the resume, every word of
  a field of three words or fewer (common words aside), three in four of a longer
  one. A date whose year is not on the resume takes the entry's dates; a GPA not on
  it goes with its scale; an entry whose title goes is dropped. **A degree must
  appear word for word** (`_degree_key`). **"Expected" is a school's word**
  (`_says_expected`). **"Present" stays only where the resume says Present,
  Current or Now near the title** (`_says_present`). An organization that only
  repeats the title is left out.
- **It never sees links or the contact block.** URLs reach the model as `[link]`;
  the model schema has no `link` field, and `with_links` gives a model project the
  link of this parser's project with its title. When the first known heading is in
  the first 12 lines, the model gets the text from it on (`_from_first_heading`).
- **A field the seam put a placeholder in takes the resume's own words.** The seam
  removes every part of the user's name even where it is a common word.
  `with_text_names` matches the field against the resume's text with each
  "[name]" as one word and uses the one part it fits; `with_own_wording` replaces
  a bullet holding a placeholder with the matching bullet of this parser's reading.
  A field with no match is dropped, never saved with "[name]".
- **The model reads extra sections too**: any section the six do not hold goes in
  `custom` (its heading and lines), and `checked_drafts` makes each a Lines section.
  A section whose heading names a fixed one is dropped in code (`_fixed_heading`).
  A parser section of the same heading adds nothing (`_same_heading`).
- **What the model loses, the parser's reading puts back** (`with_parsers_reading`,
  entry by entry, the model's reading as the base):
  - A year alone is January of it and marked `year_only` (`_years_only`).
  - Each parser entry is matched to the model's entry for the same thing (`_twin`:
    two words or more of title and organization shared, three in four of the
    shorter). **A twin is the same kind and the same role** (`_KINDS`,
    `_one_role`): a role never twins a school or an award.
  - **No twin: the entry is added whole**, unless the model's reading already holds
    it (`_already_said`). **A twin: the parser fills only empty fields**
    (`_fill_blanks`: dates, award date, location, link, degree, field, GPA,
    courses, and each bullet the model lacks, except a tools-only line, a line
    that repeats an entry's name, or an entry header). **The model's value wins
    wherever both have one, and the title and organization are never filled.**
  - Skills are both readings'; the model's groups win.
  - A title ending in `[link]` keeps the rest. Tools come out of titles
    (`with_tools_split`). A project's tools must be on the resume. An award's giver
    is its organization (`with_award_givers`). The model reads NFKC text, so a
    ligature is not copied into a field.
  - Nothing marks a field for the user to check; the preview says once to look the
    reading over.
- Either reading goes into the experience bank through `services/bank.py`'s
  `import_upload`. Nothing keeps the reading itself.

## Text extraction (`app/services/text_extraction.py`, not here)

Extraction runs on the file bytes before the parser. It returns `str | None`;
errors are logged and return `None`, so extraction failure never blocks an upload.

- **`extract_pdf_text`** uses pypdf in two modes: layout (glyph positions) and
  plain (content-stream order). It picks the winner by comparing section header
  counts, with a median-words-per-line guard against fragmented output.
- **Two columns are read one after the other** (`services/pdf_columns.py`).
  Layout mode reads straight across, so a sidebar's lines joined the main
  column's ("Mercia Digital   Leeds, UK   SKILLS") and plain mode, which kept
  the columns apart, lost the gap that tells a location from a name. `by_columns`
  finds the gutter in the layout text itself: the widest run of grid columns that
  at most a quarter of the lines cross, narrowed to the columns the fewest cross
  (a right-aligned date reaches into the rest). It splits only when four lines
  hold text on both sides, each side holds four lines and a section heading, and
  the right column starts at one edge (a bullet's indent aside). A date column
  or right-aligned dates fail the heading test, so a one-column page is
  untouched. The left column's lines come first, then the right's; a line that
  crosses the gutter (the name and contact line) stays where it was. Two
  repairs follow only on a split page: a date range the narrow date column
  wrapped goes back on one line ("Sep 2021 – Expected" over "Jun 2027" in the
  same column), and a school name that is plainly cut ("University of New
  South" over "Wales"; "Humboldt-Universität zu" over "Berlin") is joined.
  Plain mode is not split. A page whose gutter differs from the next page's is
  split on its own.
- **A visible gap between two words is a space** (`services/pdf_spaces.py`).
  `gapped_words` walks each page's runs and finds chains of whole words a gap of
  `GAP_EM` (0.08 em) or more separates; `restore_spaces` splits a glued token only
  when it is exactly some of those words in order. It only adds spaces. No space
  goes before closing punctuation or after an opening bracket. A lone letter is
  never split off, nor a hyphen attached to a word, nor two numbers. Ceilings:
  text in a Form XObject is not walked.
- **A gap inside a number is no space** (`_IN_NUMBER_RE`): a Word PDF drew
  "3.45/4.00" as "3." and "45/4.00", and the reading saved a GPA of 3.0.
- **`join_split_words` is the reverse fix**: layout mode can split a word's glyph
  runs ("i mproving"), so a run of pieces is joined when plain mode holds it as one
  word. Letters only, plus a few listed shapes (closing mark, hyphen, apostrophe,
  a number at a hyphen).
- **Plain mode is joined too**: it splits a word at a kerning pair ("T utor",
  "F alls"), and `join_split_words(plain, layout)` joins what layout mode holds
  whole.
- **`repair_codes`** puts back characters a Word PDF stores under the wrong code
  (Calibri glyph numbers as rare letters; shifted punctuation; C1-control and
  Wingdings bullets), each only on a text with enough of the table's codes. Match
  the PDF's code point, not one that looks alike.
- **`_drop_hidden_text`** drops text drawn invisible (render mode 3) beside visible
  text, only when the page also shows 200 characters or more, since a scanned
  page's OCR text is invisible too and is all it has. Sideways section labels are
  not fixed.
- **Plain mode wins** when it shows more headings and its median line holds 3
  words or more, or 2 and it shows two more headings: a sidebar of one-word
  skills lines pulled the median to 2 and the whole resume read as nothing.
- **`extract_docx_text`** uses python-docx, in document order, restores bullet
  markers Word stores as numbering, and deduplicates merged table cells. The
  first page's **header part** comes first (`_docx_header_lines`): many Word
  templates put the name, email and phone there, and without it an upload
  filled no contact details.
- A change to extraction or the text hash makes stored `text_hash` values stale; a
  re-upload then gets through the duplicate check once.

## The reading score

`uv run python -m app.scripts.reading_score` reads every resume in
`data/reading_set/` the way an upload does and scores three readings against each
resume's answer key, field by field: this parser alone, the model alone (after the
check against the text), and the combined reading an upload saves.
`data/reading_set_hard/` is a harder made-up set (`--set data/reading_set_hard`);
`data/reading_set_personas/` is eight working people (a senior engineer, a
nurse, a PhD, a bootcamp graduate...) in layouts the others lack (a sidebar, a
Google Docs export, Word page headers, Word tables) with their contact details;
`data/reading_set_varied/` is thirteen more: true two-column pages, Word, Google Docs
and designer-template PDF exports, UK, India, Germany, Canada and Australia formats
(numeric, ISO and DD.MM.YYYY dates, "BSc (Hons)", "B.Tech" with CGPA), Ph.D., MBA,
associate and bootcamp degrees, one Word two-column table. Rules-only offline score at
its first run: 205/355 fields (57.7%), 35/47 entries, header 57/78. Scores since are in
the newest `docs/sessions/` note.
`make_reading_set`, `make_hard_reading_set`, `make_persona_set` and `make_varied_set`
build them.
**Held-out sets measure real accuracy; the four above were tuned against and
overstate it** (all at 100% while unseen resumes scored about 62%).
`data/reading_set_heldout/` (20 resumes, `make_heldout_set_a`/`_b`) and
`data/reading_set_holdout2/` (12, `make_holdout2_set`) were written by agents
that never read this parser: other careers (nurse, electrician, pharmacist,
store manager...), other countries, and layouts the others lack. The held-out
set was tuned against on 2026-12-11 (61.9% to 90.9%); **`reading_set_holdout2`
was not, and must stay untuned**: score it before and after a change, never
fix a miss it shows in a way that fits only that resume. When it has been
tuned against too, make a new blind set (an agent that may not open this
parser) and say so in the session note.

A key whose `person` gives a place or links is also scored on the **header**
(`read_header`: email, phone, place, LinkedIn, GitHub, other site), the rules
alone, since the model never sees it. Run it by hand, never in
CI, before and after a change to this parser, the merge or the prompt, and before
changing the model. It asks the model, so it needs `SCOUT_*` set.

- **One field is one unit** (a title, organization, location, start, end, degree,
  major, GPA, link, issuer, award date, each bullet, course and tool). A missing
  entry loses all its units. A field the key leaves out must be empty. Text is
  compared after folding case, spaces, dashes, quotes and a bullet's last period,
  and nothing more. Entries pair by the words of title and organization. Skills
  count only when the catalog knows them.
- **The model's replies are cached** in `backend/.reading_cache/` (git-ignored),
  keyed by the prompt, the model and the call's arguments (the wait among them). A
  rerun asks the model only for what changed, so a parser change scores for free.
  `--fresh` asks again; `--offline` asks nothing.
- **A failed AI reading names its reason** (`Reading.reason`): ran past its wait,
  no entry the text backs, wrong shape, no model answered, or no saved reply under
  `--offline`. An upload does not retry, so each failure is an upload that saved
  this parser's reading.
- `data/reading_scores.json` is the committed record of scoring runs (totals
  only), which `GET /admin/resume-reading` shows as `accuracy`. Update it by hand
  with a new run's totals.
